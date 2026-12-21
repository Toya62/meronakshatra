import type { BirthDataInput } from "./types.ts";
import { validateBirthData } from "./birthValidation.ts";

const HASH_PREFIX = "#chart=";

export function encodeChartHash(birth: BirthDataInput): string {
  const params = new URLSearchParams({
    y: String(birth.year),
    m: String(birth.month),
    d: String(birth.day),
    h: String(birth.hour),
    min: String(birth.minute),
    s: String(birth.second ?? 0),
    lat: String(birth.latitude),
    lon: String(birth.longitude),
    tz: birth.timezone,
    ay: birth.ayanamsa || "jhora_lahiri",
    hs: birth.house_system || "WholeSign",
  });
  if (birth.place_name) params.set("place", birth.place_name);
  if (birth.birth_time_known === false) params.set("known", "0");
  if (birth.birth_time_confidence && birth.birth_time_confidence !== "exact") {
    params.set("conf", birth.birth_time_confidence);
  }
  return `${HASH_PREFIX}${params.toString()}`;
}

export function decodeChartHash(hash: string): BirthDataInput | null {
  if (!hash || !hash.startsWith(HASH_PREFIX)) return null;
  const params = new URLSearchParams(hash.slice(HASH_PREFIX.length));
  const y = Number(params.get("y"));
  const m = Number(params.get("m"));
  const d = Number(params.get("d"));
  const h = Number(params.get("h"));
  const min = Number(params.get("min"));
  const s = Number(params.get("s") ?? "0");
  const lat = Number(params.get("lat"));
  const lon = Number(params.get("lon"));
  const tz = params.get("tz") || "";

  const knownParam = params.get("known");
  const confParam = params.get("conf");
  const confidence =
    confParam === "approximate" || confParam === "unknown"
      ? confParam
      : knownParam === "0"
        ? "unknown"
        : "exact";

  const res = validateBirthData({
    year: y,
    month: m,
    day: d,
    hour: h,
    minute: min,
    second: s,
    latitude: lat,
    longitude: lon,
    timezone: tz,
    place_name: params.get("place") || undefined,
    ayanamsa: params.get("ay") || "jhora_lahiri",
    house_system: params.get("hs") || "WholeSign",
    birth_time_known: knownParam === "0" ? false : true,
    birth_time_confidence: confidence,
  });

  return res.success ? res.data : null;
}
