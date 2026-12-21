import { isIP } from "node:net";

type HeaderSource = { get(name: string): string | null };

function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let value = raw.trim();
  if (!value) return null;
  if (value.startsWith("[")) {
    const end = value.indexOf("]");
    if (end < 0) return null;
    value = value.slice(1, end);
  } else if (value.includes(".") && value.split(":").length === 2) {
    const host = value.slice(0, value.lastIndexOf(":"));
    if (/^\d+$/.test(value.slice(value.lastIndexOf(":") + 1))) value = host;
  }
  return isIP(value) ? value : null;
}

/**
 * Pick the client IP to forward to the backend.
 *
 * The front proxy appends the address it observed to the right of
 * X-Forwarded-For, so only the right-most entry is trustworthy. Never forward
 * the raw header: earlier entries are supplied by the caller and can be
 * rotated to bypass rate limits and guest quotas.
 */
export function resolveForwardedClientIp(headers: HeaderSource): string | null {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const last = forwarded.split(",").pop();
    return normalizeIp(last);
  }
  return normalizeIp(headers.get("x-real-ip"));
}
