import { ensureOk, extractErrorDetail, fetchJsonWithTimeout, formatFetchError } from "./api/client";
import {
  BirthDataInput,
  BikramSambatDate,
  ChatMessage,
  ChartData,
  CompatibilityReport,
  DevanagariNomenclature,
  GregorianDate,
  MuhurthaReport,
  PanchangaData,
  PlaceResult,
  RAGAnswer,
  SearchReference,
  ValidationResult,
  TimezoneOffsetInfo,
  TransitReport,
  SadeSatiScanReport,
  TransitWindowReport,
  YogaResult,
  DomainPrediction,
  RemediesReport,
  VarshaphalInput,
  VarshaphalReport,
  KalsarpReport,
  SpecialLagnasReport,
  KalsarpInput,
  SpecialLagnasInput,
  ChakraReport,
  ChakraInput,
  RashiFalReport,
  RashiFalInput,
  ChartInsight,
  RagLibraryData,
} from "./types";

import { normalizeChartData } from "./chartData";
import { getTenantHeaders } from "./tenant";
import type { AuthUser, UsageStatus } from "./authHelpers";

const AUTH_TOKEN_KEY = "nakshatra_auth_token";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {}
}

export function buildApiHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    ...getTenantHeaders(),
    ...extra,
  };
  const token = getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export const getApiBaseUrl = (): string => {
  if (typeof window !== "undefined") {
    if ((window as unknown as { __NAKSHATRA_API_URL__?: string }).__NAKSHATRA_API_URL__) {
      return (window as unknown as { __NAKSHATRA_API_URL__: string }).__NAKSHATRA_API_URL__!;
    }
    return "/api/py";
  }
  return process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8004";
};

export async function checkApiHealth(customUrl?: string): Promise<{ status: string; url: string }> {
  const urlsToTry = customUrl ? [customUrl] : [
    "/api/py",
    "http://127.0.0.1:8004",
    "http://localhost:8004",
    "http://127.0.0.1:8000",
  ];

  for (const url of urlsToTry) {
    try {
      const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        if (typeof window !== "undefined") {
          (window as unknown as { __NAKSHATRA_API_URL__: string }).__NAKSHATRA_API_URL__ = url;
        }
        return { status: "connected", url };
      }
    } catch {
      // try next
    }
  }
  return { status: "offline", url: getApiBaseUrl() };
}

export async function fetchChart(input: BirthDataInput): Promise<ChartData> {
  const baseUrl = getApiBaseUrl();
  // Chart calculation is the slowest endpoint; allow a full minute so a
  // slow backend becomes a retryable error, not an eternal skeleton.
  const json = await fetchJsonWithTimeout<{ data: ChartData }>(`${baseUrl}/chart`, {
    method: "POST",
    timeoutMs: 60_000,
    label: "chart",
    body: JSON.stringify({
      year: input.year,
      month: input.month,
      day: input.day,
      hour: input.hour,
      minute: input.minute,
      second: input.second ?? 0,
      latitude: input.latitude,
      longitude: input.longitude,
      timezone: input.timezone,
      place_name: input.place_name,
      ayanamsa: input.ayanamsa || "jhora_lahiri",
      house_system: input.house_system || "WholeSign",
      birth_time_known: input.birth_time_known,
      birth_time_confidence: input.birth_time_confidence,
    }),
  });

  return normalizeChartData(json.data);
}

export async function fetchSadeSatiScan(
  natal: BirthDataInput,
  yearsBack: number = 10,
  yearsForward: number = 10
): Promise<SadeSatiScanReport> {
  const baseUrl = getApiBaseUrl();
  try {
    const json = await fetchJsonWithTimeout<{ data: SadeSatiScanReport }>(
      `${baseUrl}/transits/sade-sati-scan`,
      {
        method: "POST",
        timeoutMs: 60_000,
        body: JSON.stringify({
          year: natal.year,
          month: natal.month,
          day: natal.day,
          hour: natal.hour,
          minute: natal.minute,
          second: natal.second ?? 0,
          latitude: natal.latitude,
          longitude: natal.longitude,
          timezone: natal.timezone,
          place_name: natal.place_name,
          ayanamsa: natal.ayanamsa || "jhora_lahiri",
          house_system: natal.house_system || "WholeSign",
          years_back: yearsBack,
          years_forward: yearsForward,
        }),
      }
    );
    return json.data;
  } catch (err) {
    throw new Error(formatFetchError(err, "Sade Sati scan"));
  }
}

export async function fetchTransitWindow(
  natal: BirthDataInput,
  days: number = 180
): Promise<TransitWindowReport> {
  const baseUrl = getApiBaseUrl();
  try {
    const json = await fetchJsonWithTimeout<{ data: TransitWindowReport }>(
      `${baseUrl}/transits/window`,
      {
        method: "POST",
        timeoutMs: 60_000,
        body: JSON.stringify({
          year: natal.year,
          month: natal.month,
          day: natal.day,
          hour: natal.hour,
          minute: natal.minute,
          second: natal.second ?? 0,
          latitude: natal.latitude,
          longitude: natal.longitude,
          timezone: natal.timezone,
          place_name: natal.place_name,
          ayanamsa: natal.ayanamsa || "jhora_lahiri",
          house_system: natal.house_system || "WholeSign",
          days,
        }),
      }
    );
    return json.data;
  } catch (err) {
    throw new Error(formatFetchError(err, "Transit window scan"));
  }
}

export async function fetchTransits(
  natal: BirthDataInput,
  transitDate?: string
): Promise<TransitReport> {
  const baseUrl = getApiBaseUrl();
  const body: Record<string, unknown> = {
    year: natal.year,
    month: natal.month,
    day: natal.day,
    hour: natal.hour,
    minute: natal.minute,
    second: natal.second ?? 0,
    latitude: natal.latitude,
    longitude: natal.longitude,
    timezone: natal.timezone,
  };

  if (transitDate) {
    body.transit_date = transitDate;
  }

  try {
    const json = await fetchJsonWithTimeout<{ data: TransitReport }>(`${baseUrl}/transits`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    return json.data;
  } catch (err) {
    throw new Error(formatFetchError(err, "transits"));
  }
}

export async function fetchPanchanga(
  dateStr: string,
  timeStr: string,
  latitude: number,
  longitude: number,
  timezone: string
): Promise<PanchangaData> {
  const baseUrl = getApiBaseUrl();
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);

  try {
    const json = await fetchJsonWithTimeout<{ data: PanchangaData }>(`${baseUrl}/panchanga`, {
      method: "POST",
      body: JSON.stringify({
        year,
        month,
        day,
        hour,
        minute,
        second: 0,
        latitude,
        longitude,
        timezone,
      }),
    });
    return json.data;
  } catch (err) {
    throw new Error(formatFetchError(err, "panchanga"));
  }
}

export async function fetchYogas(input: BirthDataInput): Promise<YogaResult[]> {
  const baseUrl = getApiBaseUrl();
  try {
    const json = await fetchJsonWithTimeout<{ data: YogaResult[] }>(`${baseUrl}/yogas`, {
      method: "POST",
      body: JSON.stringify(input),
    });
    return json.data;
  } catch (err) {
    throw new Error(formatFetchError(err, "yogas"));
  }
}

export async function askConsultation(
  question: string,
  birth?: BirthDataInput,
  topK: number = 4,
  language: string = "en",
  uiMode: "markdown" | "openui" = "markdown",
  chatHistory?: ChatMessage[],
  sessionId?: string,
  plannerContext?: string | null
): Promise<{ answer: RAGAnswer; references: SearchReference[]; notice?: AINotice }> {
  const baseUrl = getApiBaseUrl();
  const body: Record<string, unknown> = {
    question,
    top_k: topK,
    index_dir: "index",
    language,
    ui_mode: uiMode,
  };

  if (birth) {
    body.birth = {
      year: birth.year,
      month: birth.month,
      day: birth.day,
      hour: birth.hour,
      minute: birth.minute,
      second: birth.second ?? 0,
      latitude: birth.latitude,
      longitude: birth.longitude,
      timezone: birth.timezone,
      place_name: birth.place_name,
      ayanamsa: birth.ayanamsa || "jhora_lahiri",
      house_system: birth.house_system || "WholeSign",
    };
  }

  if (chatHistory && chatHistory.length > 0) {
    body.chat_history = chatHistory;
  }

  if (sessionId) {
    body.session_id = sessionId;
  }

  if (plannerContext && plannerContext.trim()) {
    body.planner_context = plannerContext.trim();
  }

  const res = await fetch(`${baseUrl}/rag/ask`, {
    method: "POST",
    headers: buildApiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error("Scripture library not loaded");
    }
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(extractErrorDetail(err, "Consultation query failed"));
  }

  const json = await res.json();
  return {
    answer: json.data,
    references: json.references || [],
    notice: normalizeConsultNotice(json.notice ?? json.meta?.notice ?? json.meta?.ai_notice),
  };
}

export interface AINotice {
  code?: string;
  message: string;
}

export function normalizeConsultNotice(raw: unknown): AINotice | undefined {
  if (!raw) return undefined;
  if (typeof raw === "string" && raw.trim()) return { code: "ai_notice", message: raw.trim() };
  if (typeof raw === "object") {
    const rec = raw as { code?: unknown; message?: unknown; detail?: unknown };
    const message =
      typeof rec.message === "string" && rec.message.trim()
        ? rec.message.trim()
        : typeof rec.detail === "string" && rec.detail.trim()
        ? rec.detail.trim()
        : "";
    if (message) {
      return { code: typeof rec.code === "string" ? rec.code : undefined, message };
    }
  }
  return undefined;
}

/**
 * Process one SSE `data:` JSON payload. Exported so the terminal-event logic
 * can be unit-tested without a network stream.
 * Returns true when the event is terminal (`done` or `error`).
 */
export function dispatchConsultStreamEvent(
  payload: unknown,
  handlers: StreamHandlers
): boolean {
  if (!payload || typeof payload !== "object") return false;
  const parsed = payload as {
    type?: string;
    token?: string;
    error?: string;
    code?: string;
    message?: string;
    detail?: string;
  };
  if (parsed.type === "init") {
    handlers.onInit?.(parsed as unknown as { model: string; references: SearchReference[] });
    return false;
  }
  if (parsed.type === "token") {
    if (typeof parsed.token === "string") handlers.onToken?.(parsed.token);
    return false;
  }
  if (parsed.type === "notice") {
    const notice = normalizeConsultNotice(parsed);
    if (notice) handlers.onNotice?.(notice);
    return false;
  }
  if (parsed.type === "done") {
    handlers.onDone?.(
      parsed as unknown as {
        citations: RAGAnswer["citations"];
        model: string;
        validation?: ValidationResult | null;
        cleaned_answer?: string;
      }
    );
    return true;
  }
  if (parsed.type === "error") {
    handlers.onError?.(
      parsed.error || parsed.message || parsed.detail || "The AI service returned an error. Please retry."
    );
    return true;
  }
  return false;
}

export interface StreamHandlers {
  onInit?: (data: { model: string; references: SearchReference[] }) => void;
  onToken?: (token: string) => void;
  onNotice?: (notice: AINotice) => void;
  onDone?: (data: {
    citations: RAGAnswer["citations"];
    model: string;
    validation?: ValidationResult | null;
    cleaned_answer?: string;
  }) => void;
  onError?: (err: string) => void;
}

export async function askConsultationStream(
  question: string,
  handlers: StreamHandlers,
  birth?: BirthDataInput,
  topK: number = 4,
  signal?: AbortSignal,
  language: string = "en",
  uiMode: "markdown" | "openui" = "markdown",
  chatHistory?: ChatMessage[],
  sessionId?: string,
  plannerContext?: string | null
): Promise<void> {
  const baseUrl = getApiBaseUrl();
  const body: Record<string, unknown> = {
    question,
    top_k: topK,
    index_dir: "index",
    language,
    ui_mode: uiMode,
  };
  if (sessionId) {
    body.session_id = sessionId;
  }

  if (plannerContext && plannerContext.trim()) {
    body.planner_context = plannerContext.trim();
  }

  if (birth) {
    body.birth = {
      year: birth.year,
      month: birth.month,
      day: birth.day,
      hour: birth.hour,
      minute: birth.minute,
      second: birth.second ?? 0,
      latitude: birth.latitude,
      longitude: birth.longitude,
      timezone: birth.timezone,
      place_name: birth.place_name,
      ayanamsa: birth.ayanamsa || "jhora_lahiri",
      house_system: birth.house_system || "WholeSign",
    };
  }

  if (chatHistory && chatHistory.length > 0) {
    body.chat_history = chatHistory;
  }

  const res = await fetch(`${baseUrl}/rag/ask/stream`, {
    method: "POST",
    headers: buildApiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error("Scripture library not loaded");
    }
    const errBody = await res.json().catch(() => ({ detail: res.statusText }));
    const msg = extractErrorDetail(
      errBody,
      res.status === 429
        ? "Daily AI consultation limit reached. Please try again later."
        : "Streaming consultation failed"
    );
    const err = new Error(msg) as Error & { status?: number; code?: string };
    err.status = res.status;
    if (errBody && typeof (errBody as { code?: unknown }).code === "string") {
      err.code = (errBody as { code: string }).code;
    }
    throw err;
  }

  if (!res.body) {
    throw new Error("No response body returned for stream");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let sawTerminal = false;

  const processFrame = (block: string) => {
    const trimmed = block.trim();
    if (!trimmed) return;
    // A frame may contain multiple `data:` lines; join them per SSE rules.
    const dataLines = trimmed
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart());
    if (dataLines.length === 0) return;
    const jsonStr = dataLines.join("\n");
    try {
      const parsed = JSON.parse(jsonStr);
      if (dispatchConsultStreamEvent(parsed, handlers)) sawTerminal = true;
    } catch {
      // ignore parse errors on partial frames
    }
  };

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => {});
        break;
      }
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split("\n\n");
      buffer = blocks.pop() || "";
      for (const block of blocks) processFrame(block);
    }

    if (!signal?.aborted) {
      // Flush the decoder and any final frame that arrived without a trailing blank line.
      buffer += decoder.decode();
      const tail = buffer.trim();
      if (tail) {
        for (const block of buffer.split("\n\n")) processFrame(block);
      }
      if (!sawTerminal) {
        handlers.onError?.(
          "The consultation ended before a complete answer arrived. Please retry."
        );
      }
    }
  } catch (err: unknown) {
    if ((err as Error)?.name === "AbortError" || signal?.aborted) {
      return;
    }
    throw err;
  }
}

export async function fetchCompatibility(
  bride: BirthDataInput,
  groom: BirthDataInput,
  brideName?: string,
  groomName?: string
): Promise<CompatibilityReport> {
  const baseUrl = getApiBaseUrl();
  try {
    const json = await fetchJsonWithTimeout<{ data: CompatibilityReport }>(`${baseUrl}/match/compatibility`, {
      method: "POST",
      body: JSON.stringify({
        bride: {
          year: bride.year,
          month: bride.month,
          day: bride.day,
          hour: bride.hour,
          minute: bride.minute,
          second: bride.second ?? 0,
          latitude: bride.latitude,
          longitude: bride.longitude,
          timezone: bride.timezone,
          place_name: bride.place_name,
          ayanamsa: bride.ayanamsa || "jhora_lahiri",
          house_system: bride.house_system || "WholeSign",
        },
        groom: {
          year: groom.year,
          month: groom.month,
          day: groom.day,
          hour: groom.hour,
          minute: groom.minute,
          second: groom.second ?? 0,
          latitude: groom.latitude,
          longitude: groom.longitude,
          timezone: groom.timezone,
          place_name: groom.place_name,
          ayanamsa: groom.ayanamsa || "jhora_lahiri",
          house_system: groom.house_system || "WholeSign",
        },
        bride_name: brideName,
        groom_name: groomName,
      }),
    });
    return json.data;
  } catch (err) {
    throw new Error(formatFetchError(err, "compatibility"));
  }
}

export async function fetchMuhurtha(input: BirthDataInput): Promise<MuhurthaReport> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/muhurtha`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      year: input.year,
      month: input.month,
      day: input.day,
      hour: input.hour,
      minute: input.minute,
      second: input.second ?? 0,
      latitude: input.latitude,
      longitude: input.longitude,
      timezone: input.timezone,
      ayanamsa: input.ayanamsa || "jhora_lahiri",
    }),
  });
  await ensureOk(res, "Muhurtha");
  const json = await res.json();
  return json.data;
}

export async function searchPlaces(query: string, limit: number = 8): Promise<PlaceResult[]> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/geocode/search?q=${encodeURIComponent(query)}&limit=${limit}`);
  await ensureOk(res, "Place search");
  return res.json();
}

export async function fetchTimezoneOffset(
  timezone: string,
  year: number,
  month: number,
  day: number,
  hour: number = 12,
  minute: number = 0
): Promise<TimezoneOffsetInfo | null> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}/geocode/timezone?tz=${encodeURIComponent(timezone)}&year=${year}&month=${month}&day=${day}&hour=${hour}&minute=${minute}`;
  const res = await fetch(url);
  if (!res.ok) {
    return null;
  }
  return res.json();
}

export async function fetchBikramSambat(
  year: number,
  month: number,
  day: number
): Promise<BikramSambatDate | null> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/calendar/bs?year=${year}&month=${month}&day=${day}`);
  if (!res.ok) return null;
  return res.json();
}

export async function fetchBsMonth(
  year: number,
  month: number
): Promise<BikramSambatDate[]> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/calendar/bs/month?year=${year}&month=${month}`);
  if (!res.ok) return [];
  return res.json();
}

export async function fetchGregorianDate(
  year: number,
  month: number,
  day: number
): Promise<GregorianDate | null> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/calendar/ad?year=${year}&month=${month}&day=${day}`);
  if (!res.ok) return null;
  return res.json();
}

export async function fetchNomenclature(): Promise<DevanagariNomenclature | null> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/calendar/nomenclature`);
  if (!res.ok) return null;
  return res.json();
}

export async function fetchPredictions(
  input: BirthDataInput,
  domain?: string,
  includeTransits: boolean = true
): Promise<Record<string, DomainPrediction>> {
  const baseUrl = getApiBaseUrl();
  const json = await fetchJsonWithTimeout<{ data: Record<string, DomainPrediction> }>(
    `${baseUrl}/predict`,
    {
      method: "POST",
      label: "Predictions",
      body: JSON.stringify({
        year: input.year,
        month: input.month,
        day: input.day,
        hour: input.hour,
        minute: input.minute,
        second: input.second || 0,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        place_name: input.place_name,
        ayanamsa: input.ayanamsa || "jhora_lahiri",
        house_system: input.house_system || "WholeSign",
        domain: domain || null,
        include_transits: includeTransits,
      }),
    }
  );
  return json.data;
}

export async function fetchRemedies(
  input: BirthDataInput,
  includeTransits: boolean = true
): Promise<RemediesReport> {
  const baseUrl = getApiBaseUrl();
  try {
    const json = await fetchJsonWithTimeout<{ data: RemediesReport }>(`${baseUrl}/remedies`, {
      method: "POST",
      body: JSON.stringify({
        year: input.year,
        month: input.month,
        day: input.day,
        hour: input.hour,
        minute: input.minute,
        second: input.second || 0,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        place_name: input.place_name,
        ayanamsa: input.ayanamsa || "jhora_lahiri",
        house_system: input.house_system || "WholeSign",
        include_transits: includeTransits,
      }),
    });
    return json.data;
  } catch (err) {
    throw new Error(formatFetchError(err, "remedies"));
  }
}

export async function fetchVarshaphal(
  input: VarshaphalInput
): Promise<VarshaphalReport> {
  const baseUrl = getApiBaseUrl();
  try {
    const json = await fetchJsonWithTimeout<{ data: VarshaphalReport }>(`${baseUrl}/varshaphal`, {
      method: "POST",
      body: JSON.stringify({
        year: input.year,
        month: input.month,
        day: input.day,
        hour: input.hour,
        minute: input.minute,
        second: input.second || 0,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        place_name: input.place_name,
        target_year: input.target_year ?? null,
        ayanamsa: input.ayanamsa || "jhora_lahiri",
        house_system: input.house_system || "WholeSign",
      }),
    });
    return json.data;
  } catch (err) {
    throw new Error(formatFetchError(err, "varshaphal"));
  }
}

export async function fetchKalsarp(
  input: KalsarpInput
): Promise<KalsarpReport> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/kalsarp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      year: input.year,
      month: input.month,
      day: input.day,
      hour: input.hour,
      minute: input.minute,
      second: input.second || 0,
      latitude: input.latitude,
      longitude: input.longitude,
      timezone: input.timezone,
      place_name: input.place_name,
      ayanamsa: input.ayanamsa || "jhora_lahiri",
      house_system: input.house_system || "WholeSign",
    }),
  });
  await ensureOk(res, "Kalsarp");
  const json = await res.json();
  return json.data;
}

export async function fetchSpecialLagnas(
  input: SpecialLagnasInput
): Promise<SpecialLagnasReport> {
  const baseUrl = getApiBaseUrl();
  try {
    const json = await fetchJsonWithTimeout<{ data: SpecialLagnasReport }>(`${baseUrl}/special-lagnas`, {
      method: "POST",
      body: JSON.stringify({
        year: input.year,
        month: input.month,
        day: input.day,
        hour: input.hour,
        minute: input.minute,
        second: input.second || 0,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        place_name: input.place_name,
        ayanamsa: input.ayanamsa || "jhora_lahiri",
        house_system: input.house_system || "WholeSign",
      }),
    });
    return json.data;
  } catch (err) {
    throw new Error(formatFetchError(err, "special lagnas"));
  }
}

export async function fetchChakra(
  input: ChakraInput
): Promise<ChakraReport> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/chakra`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      year: input.year,
      month: input.month,
      day: input.day,
      hour: input.hour,
      minute: input.minute,
      second: input.second || 0,
      latitude: input.latitude,
      longitude: input.longitude,
      timezone: input.timezone,
      place_name: input.place_name,
      ayanamsa: input.ayanamsa || "jhora_lahiri",
      house_system: input.house_system || "WholeSign",
    }),
  });
  await ensureOk(res, "Chakra");
  const json = await res.json();
  return json.data;
}

export async function fetchRashiFal(
  input: RashiFalInput
): Promise<RashiFalReport> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/rashi-fal`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      year: input.year,
      month: input.month,
      day: input.day,
      hour: input.hour,
      minute: input.minute,
      second: input.second || 0,
      latitude: input.latitude,
      longitude: input.longitude,
      timezone: input.timezone,
      place_name: input.place_name,
      period: input.period || "daily",
      reference_date: input.reference_date ?? null,
      ayanamsa: input.ayanamsa || "jhora_lahiri",
      house_system: input.house_system || "WholeSign",
    }),
  });
  await ensureOk(res, "Rashi Fal");
  const json = await res.json();
  return json.data;
}

export interface ExtendedDashaPeriod {
  yogini?: string;
  lord: string;
  start: string;
  end: string;
  duration_years: number;
  level: number;
  subs?: ExtendedDashaPeriod[];
}

export interface ExtendedDashaSystem {
  system: "Yogini" | "Tribhagi";
  mode?: "balanced" | "unbalanced";
  total_cycle_years: number;
  starting_yogini?: string;
  current_md?: ExtendedDashaPeriod | null;
  current_ad?: ExtendedDashaPeriod | null;
  current_pd?: ExtendedDashaPeriod | null;
  mahadashas: ExtendedDashaPeriod[];
}

export interface ExtendedDashasReport {
  yogini: ExtendedDashaSystem;
  tribhagi_balanced: ExtendedDashaSystem;
  tribhagi_unbalanced: ExtendedDashaSystem;
}

export async function fetchExtendedDashas(
  input: BirthDataInput
): Promise<ExtendedDashasReport> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/dashas/extended`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      year: input.year,
      month: input.month,
      day: input.day,
      hour: input.hour,
      minute: input.minute,
      second: input.second || 0,
      latitude: input.latitude,
      longitude: input.longitude,
      timezone: input.timezone,
      place_name: input.place_name,
      ayanamsa: input.ayanamsa || "jhora_lahiri",
      house_system: input.house_system || "WholeSign",
    }),
  });
  await ensureOk(res, "Extended dashas");
  const json = await res.json();
  return json.data;
}

export interface DoshaCenterReport {
  mangalik: {
    is_manglik: boolean;
    severity: string;
    score: number;
    afflicted_houses_lagna: number[];
    afflicted_houses_moon: number[];
    afflicted_houses_venus: number[];
    cancellations: string[];
    is_cancelled: boolean;
  };
  sade_sati: {
    natal_moon_sign: string;
    transit_saturn_sign: string;
    sade_sati_active: boolean;
    dhaiya_active: boolean;
    phase: string;
    house_from_moon: number;
  };
  kalsarp: {
    has_kalsarp: boolean;
    classification?: string;
    kalsarp_type?: string | null;
    rahu_house?: number;
    ketu_house?: number;
    description?: string;
  };
}

export async function fetchDoshas(
  input: BirthDataInput
): Promise<DoshaCenterReport> {
  const baseUrl = getApiBaseUrl();
  try {
    const json = await fetchJsonWithTimeout<{ data: DoshaCenterReport }>(`${baseUrl}/doshas`, {
      method: "POST",
      body: JSON.stringify({
        year: input.year,
        month: input.month,
        day: input.day,
        hour: input.hour,
        minute: input.minute,
        second: input.second || 0,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        place_name: input.place_name,
        ayanamsa: input.ayanamsa || "jhora_lahiri",
        house_system: input.house_system || "WholeSign",
      }),
    });
    return json.data;
  } catch (err) {
    throw new Error(formatFetchError(err, "dosha analysis"));
  }
}

export interface SapanaEntry {
  id: string;
  category: string;
  polarity: "auspicious" | "cautionary" | "mixed";
  title_en: string;
  title_ne: string;
  keywords: string[];
  meaning_en: string;
  meaning_ne: string;
  source: string;
}

export async function fetchSapanaFal(
  query: string = "",
  category: string = "all"
): Promise<SapanaEntry[]> {
  const baseUrl = getApiBaseUrl();
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (category && category !== "all") params.set("category", category);
  const res = await fetch(`${baseUrl}/sapana-fal?${params.toString()}`);
  await ensureOk(res, "Sapana Fal");
  const json = await res.json();
  return json.data || [];
}

export interface ProactiveAlert {
  kind: string;
  title: string;
  detail: string;
}

export async function fetchProactiveAlerts(
  birth: BirthDataInput,
  sessionId?: string
): Promise<ProactiveAlert[]> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/ai/alerts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      birth: {
        year: birth.year,
        month: birth.month,
        day: birth.day,
        hour: birth.hour,
        minute: birth.minute,
        second: birth.second ?? 0,
        latitude: birth.latitude,
        longitude: birth.longitude,
        timezone: birth.timezone,
        place_name: birth.place_name,
        ayanamsa: birth.ayanamsa || "jhora_lahiri",
        house_system: birth.house_system || "WholeSign",
      },
      session_id: sessionId,
    }),
  });
  if (!res.ok) return [];
  const json = await res.json();
  return json.data?.alerts || [];
}

export interface ProactiveAlertsData {
  alerts: ProactiveAlert[];
  snapshot: Record<string, unknown>;
  baseline_known: boolean;
  chart_hash: string;
}

export async function fetchProactiveAlertsFull(
  birth: BirthDataInput,
  sessionId?: string
): Promise<ProactiveAlertsData> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/ai/alerts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      birth: {
        year: birth.year,
        month: birth.month,
        day: birth.day,
        hour: birth.hour,
        minute: birth.minute,
        second: birth.second ?? 0,
        latitude: birth.latitude,
        longitude: birth.longitude,
        timezone: birth.timezone,
        place_name: birth.place_name,
        ayanamsa: birth.ayanamsa || "jhora_lahiri",
        house_system: birth.house_system || "WholeSign",
      },
      session_id: sessionId,
    }),
  });
  if (!res.ok) return { alerts: [], snapshot: {}, baseline_known: false, chart_hash: "default" };
  const json = await res.json();
  return {
    alerts: json.data?.alerts || [],
    snapshot: json.data?.snapshot || {},
    baseline_known: Boolean(json.data?.baseline_known),
    chart_hash: json.data?.chart_hash || "default",
  };
}

export async function acknowledgeAlerts(
  sessionId: string,
  chartHash: string,
  snapshot: Record<string, unknown>
): Promise<boolean> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/ai/alerts/acknowledge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId, chart_hash: chartHash, snapshot }),
  });
  if (!res.ok) return false;
  const json = await res.json();
  return Boolean(json.success);
}

export interface RemedyPlanStep {
  planet: string;
  house: number;
  severity: string;
  action: string;
  seva: string;
  savdhani: string;
  frequency: string;
  duration_days: number;
  start_date: string;
  end_date: string;
  dasha_window_end: string;
}

export interface RemedyPlan {
  active_dasha: string;
  start_date: string;
  end_date: string;
  duration_days: number;
  steps: RemedyPlanStep[];
  explanation: string;
  explanation_source: "llm" | "template";
  message: string;
}

function birthBody(birth: BirthDataInput): Record<string, unknown> {
  return {
    year: birth.year,
    month: birth.month,
    day: birth.day,
    hour: birth.hour,
    minute: birth.minute,
    second: birth.second ?? 0,
    latitude: birth.latitude,
    longitude: birth.longitude,
    timezone: birth.timezone,
    place_name: birth.place_name,
    ayanamsa: birth.ayanamsa || "jhora_lahiri",
    house_system: birth.house_system || "WholeSign",
  };
}

export async function fetchRemedyPlan(
  birth: BirthDataInput,
  sessionId?: string
): Promise<RemedyPlan> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/ai/remedy-plan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ birth: birthBody(birth), session_id: sessionId }),
  });
  await ensureOk(res, "Remedy plan");
  const json = await res.json();
  return json.data;
}

export async function fetchSavedRemedyPlan(
  birth: BirthDataInput,
  sessionId: string
): Promise<RemedyPlan | null> {
  const baseUrl = getApiBaseUrl();
  const q = new URLSearchParams({
    session_id: sessionId,
    year: String(birth.year),
    month: String(birth.month),
    day: String(birth.day),
    hour: String(birth.hour),
    minute: String(birth.minute),
    latitude: String(birth.latitude),
    longitude: String(birth.longitude),
    timezone: birth.timezone,
  });
  const res = await fetch(`${baseUrl}/ai/remedy-plan?${q.toString()}`);
  if (!res.ok) return null;
  const json = await res.json();
  return json.success ? json.data : null;
}

export interface MuhurthaWindow {
  date: string;
  time: string;
  score: number;
  base_score: number;
  verdict: string;
  tara_bala: string;
  tara_favourable: boolean | null;
  event_suitable: boolean | null;
  abhijit_window: string;
  rahu_kalam: string;
  explanation: string;
}

export interface MuhurthaFinderResult {
  event_type: string;
  start_date: string;
  days_evaluated: number;
  windows_evaluated: number;
  top_windows: MuhurthaWindow[];
  trade_off_explanation: string;
  explanation_source: "llm" | "template";
}

export async function fetchMuhurthaFinder(
  eventType: string,
  startDate: string,
  days: number,
  birth: BirthDataInput
): Promise<MuhurthaFinderResult> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/ai/muhurtha-finder`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event_type: eventType,
      start_date: startDate,
      days,
      birth: birthBody(birth),
    }),
  });
  await ensureOk(res, "Muhurtha finder");
  const json = await res.json();
  return json.data;
}

export interface CompatibilityExplanation {
  total_score: number;
  max_score: number;
  percentage: number;
  verdict: string;
  summary: string;
  matched_kootas: string[];
  mismatched_kootas: string[];
  ai_explanation: string;
  explanation_source: "llm" | "template";
}

export async function fetchCompatibilityExplain(
  bride: BirthDataInput,
  groom: BirthDataInput,
  brideName?: string,
  groomName?: string
): Promise<CompatibilityExplanation> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/ai/compatibility-explain`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bride: birthBody(bride),
      groom: birthBody(groom),
      bride_name: brideName,
      groom_name: groomName,
    }),
  });
  await ensureOk(res, "Compatibility explanation");
  const json = await res.json();
  return json.data;
}

export interface AuthResponsePayload {
  access_token: string;
  user: AuthUser;
  usage: UsageStatus;
}

export interface AuthMePayload {
  user: AuthUser | null;
  usage: UsageStatus;
  tenant: { tenant_id: string; display_name: string };
}

export async function fetchAuthMe(): Promise<AuthMePayload> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/auth/me`, {
    headers: buildApiHeaders(),
  });
  if (!res.ok) {
    throw new Error("Failed to fetch auth state");
  }
  return res.json();
}

export async function registerUser(
  email: string,
  password: string,
  name: string = "",
): Promise<AuthResponsePayload> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/auth/register`, {
    method: "POST",
    headers: buildApiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ email, password, name }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Registration failed");
  }
  return data;
}

export async function loginUser(
  email: string,
  password: string,
): Promise<AuthResponsePayload> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: buildApiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Invalid email or password");
  }
  return data;
}

export async function loginWithGoogle(idToken: string): Promise<AuthResponsePayload> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/auth/google`, {
    method: "POST",
    headers: buildApiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ id_token: idToken }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Google sign-in failed");
  }
  return data;
}

export async function createCheckoutSession(): Promise<string> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/billing/checkout`, {
    method: "POST",
    headers: buildApiHeaders({ "Content-Type": "application/json" }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Unable to start checkout");
  }
  return String(data.checkout_url || "");
}

export interface SavedChartItem {
  id: string;
  label: string;
  birth: BirthDataInput;
  created_at: string;
}

export async function fetchSavedCharts(): Promise<SavedChartItem[]> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/auth/charts`, {
    headers: buildApiHeaders(),
  });
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data.charts) ? data.charts : [];
}

export async function saveUserChart(
  label: string,
  birth: BirthDataInput,
): Promise<SavedChartItem> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/auth/charts`, {
    method: "POST",
    headers: buildApiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ label, birth }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Unable to save chart");
  }
  return data;
}

export async function deleteUserChart(chartId: string): Promise<void> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/auth/charts/${encodeURIComponent(chartId)}`, {
    method: "DELETE",
    headers: buildApiHeaders(),
  });
  if (!res.ok) {
    throw new Error("Unable to delete chart");
  }
}

export interface FeedbackPayload {
  message_id: string;
  rating: "up" | "down";
  model?: string | null;
  comment?: string | null;
}

export async function submitFeedback(payload: FeedbackPayload): Promise<void> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/feedback`, {
    method: "POST",
    headers: buildApiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error("Unable to save feedback");
  }
}

export async function removeFeedback(messageId: string): Promise<void> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/feedback/${encodeURIComponent(messageId)}`, {
    method: "DELETE",
    headers: buildApiHeaders(),
  });
  if (!res.ok) {
    throw new Error("Unable to remove feedback");
  }
}

export async function requestPasswordReset(email: string): Promise<string> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/auth/password/forgot`, {
    method: "POST",
    headers: buildApiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ email }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Unable to send the reset email");
  }
  return String(data.message || "If an account exists for that email, a reset link is on its way.");
}

export async function resetPassword(token: string, newPassword: string): Promise<string> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/auth/password/reset`, {
    method: "POST",
    headers: buildApiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ token, new_password: newPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Unable to reset the password");
  }
  return String(data.message || "Password updated. You can sign in now.");
}

export interface AdminOverview {
  users_total: number;
  users_free: number;
  users_pro: number;
  ai_calls_today: number;
  feedback: { up: number; down: number };
}

export interface AdminUser {
  id: string;
  tenant_id: string;
  email: string;
  name: string;
  tier: "free" | "pro";
  provider: string;
  role: string;
  created_at: string;
  used_today: number;
}

export interface AdminFeedbackItem {
  message_id: string;
  tenant_id: string;
  user_id: string | null;
  user_email: string | null;
  rating: "up" | "down";
  model: string | null;
  comment: string | null;
  created_at: string;
}

async function adminRequest<T>(path: string, adminKey: string, init?: RequestInit): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      ...(init?.headers || {}),
      "X-Admin-Key": adminKey,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `Admin request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchAdminOverview(adminKey: string): Promise<AdminOverview> {
  return adminRequest<AdminOverview>("/admin/overview", adminKey);
}

export async function fetchAdminUsers(adminKey: string): Promise<AdminUser[]> {
  const data = await adminRequest<{ users: AdminUser[] }>("/admin/users", adminKey);
  return Array.isArray(data.users) ? data.users : [];
}

export async function fetchAdminFeedback(adminKey: string): Promise<{ feedback: AdminFeedbackItem[]; counts: { up: number; down: number } }> {
  const data = await adminRequest<{ feedback: AdminFeedbackItem[]; counts: { up: number; down: number } }>("/admin/feedback", adminKey);
  return {
    feedback: Array.isArray(data.feedback) ? data.feedback : [],
    counts: data.counts || { up: 0, down: 0 },
  };
}

export async function adminSetUserTier(
  adminKey: string,
  userId: string,
  tenantId: string,
  tier: "free" | "pro",
): Promise<void> {
  await adminRequest(`/admin/users/${encodeURIComponent(userId)}/tier`, adminKey, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tier, tenant_id: tenantId }),
  });
}

export async function adminSetUserRole(
  adminKey: string,
  userId: string,
  tenantId: string,
  role: "client" | "astrologer",
): Promise<void> {
  await adminRequest(`/admin/users/${encodeURIComponent(userId)}/role`, adminKey, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role, tenant_id: tenantId }),
  });
}

/** Short deterministic opening reading computed from the natal chart. */
export async function fetchChartInsight(
  input: BirthDataInput,
  signal?: AbortSignal,
): Promise<ChartInsight> {
  const res = await fetchJsonWithTimeout<{ success: boolean; data: ChartInsight }>(
    `${getApiBaseUrl()}/chart/insight`,
    {
      method: "POST",
      headers: buildApiHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        year: input.year,
        month: input.month,
        day: input.day,
        hour: input.hour,
        minute: input.minute,
        second: input.second ?? 0,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        place_name: input.place_name,
        ayanamsa: input.ayanamsa || "jhora_lahiri",
        house_system: input.house_system || "WholeSign",
      }),
      timeoutMs: 30000,
      label: "Chart insight",
      signal,
    },
  );
  return res.data;
}

/** Classical works available in the AI scripture library. */
export async function fetchRagLibrary(signal?: AbortSignal): Promise<RagLibraryData> {
  const res = await fetchJsonWithTimeout<{ success: boolean; data: RagLibraryData }>(
    `${getApiBaseUrl()}/rag/library`,
    {
      method: "GET",
      headers: buildApiHeaders(),
      timeoutMs: 15000,
      label: "Scripture library",
      signal,
    },
  );
  return res.data;
}
