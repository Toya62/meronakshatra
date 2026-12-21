import { getTenantHeaders } from "../tenant.ts";

const AUTH_TOKEN_KEY = "nakshatra_auth_token";
export const DEFAULT_TIMEOUT_MS = 20_000;

function uiLanguage(): "en" | "ne" {
  if (typeof document !== "undefined" && document.documentElement.lang === "ne") return "ne";
  return "en";
}

/**
 * Localize known API errors that the backend returns in English (for example
 * the rate-limit 429 detail) so the Nepali UI never shows mixed language.
 */
export function localizeApiError(message: string): string {
  if (uiLanguage() !== "ne") return message;
  const lower = message.toLowerCase();
  if (lower.includes("too many requests") || lower.includes("rate limit") || lower.includes("too many attempts")) {
    return "धेरै अनुरोध भयो। कृपया केही बेर पछि फेरि प्रयास गर्नुहोस्।";
  }
  return message;
}

/** Throw the backend error detail (localized when known) for a non-OK response. */
export async function ensureOk(res: Response, label: string): Promise<void> {
  if (res.ok) return;
  const body = await res.json().catch(() => ({}));
  const fallback =
    res.status === 429
      ? "Too many requests. Please slow down."
      : `${label} failed (${res.status})`;
  throw new Error(localizeApiError(extractErrorDetail(body, fallback)));
}

/**
 * Turn any backend error payload into a plain, readable string.
 * FastAPI validation errors return `detail` as a list of objects, which would
 * otherwise render as "[object Object]" in the UI.
 */
export function extractErrorDetail(body: unknown, fallback: string): string {
  const detail = (body as { detail?: unknown; message?: unknown; error?: unknown } | null)?.detail
    ?? (body as { message?: unknown } | null)?.message
    ?? (body as { error?: unknown } | null)?.error;
  if (typeof detail === "string" && detail.trim()) return localizeApiError(detail.trim());
  if (Array.isArray(detail)) {
    const parts = detail
      .map((item) => {
        if (typeof item === "string") return item;
        const rec = item as { msg?: unknown; message?: unknown; loc?: unknown } | null;
        const msg = typeof rec?.msg === "string" ? rec.msg : typeof rec?.message === "string" ? rec.message : "";
        const loc = Array.isArray(rec?.loc) ? rec.loc.filter((p) => p !== "body").join(".") : "";
        if (msg && loc) return `${loc}: ${msg}`;
        return msg || "";
      })
      .filter(Boolean);
    if (parts.length > 0) return localizeApiError(parts.join("; "));
  }
  if (detail && typeof detail === "object") {
    const rec = detail as { msg?: unknown; message?: unknown };
    if (typeof rec.msg === "string") return localizeApiError(rec.msg);
    if (typeof rec.message === "string") return localizeApiError(rec.message);
  }
  return localizeApiError(fallback);
}

export function formatFetchError(err: unknown, label: string): string {
  if (err instanceof Error) {
    if (err.name === "TimeoutError" || /timed out/i.test(err.message)) {
      return uiLanguage() === "ne"
        ? "अनुरोधको समय सकियो। फेरि प्रयास गर्नुहोस्।"
        : `${label} request timed out. Please try again.`;
    }
    return localizeApiError(err.message || `Failed to load ${label}`);
  }
  return `Failed to load ${label}`;
}

export function getClientHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...getTenantHeaders(),
    ...extra,
  };
  if (typeof window !== "undefined") {
    try {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
    } catch {}
  }
  return headers;
}

export async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit & { timeoutMs?: number; label?: string } = {},
): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, label = "Data", signal, headers, ...rest } = init;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  try {
    const res = await fetch(url, {
      ...rest,
      headers: getClientHeaders((headers as Record<string, string>) || {}),
      signal: combinedSignal,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(extractErrorDetail(body, `${label} failed (${res.status})`));
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError" && !timeoutSignal.aborted) {
      throw err;
    }
    throw new Error(formatFetchError(err, label));
  }
}
