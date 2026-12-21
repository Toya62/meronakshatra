import type { BirthDataInput, PlaceResult } from "./types.ts";
import { isValidIanaTimeZone } from "./birthValidation.ts";

/** Format latitude/longitude as degrees with hemisphere letters. */
export function formatCoordinates(latitude: number, longitude: number): string {
  const lat = Number.isFinite(latitude) ? latitude : 0;
  const lon = Number.isFinite(longitude) ? longitude : 0;
  const latPart = `${Math.abs(lat).toFixed(4)}°${lat >= 0 ? "N" : "S"}`;
  const lonPart = `${Math.abs(lon).toFixed(4)}°${lon >= 0 ? "E" : "W"}`;
  return `${latPart}, ${lonPart}`;
}

/**
 * Build a selectable place from loose location parts (for example props from
 * an active chart). Returns null when the location is incomplete or invalid.
 */
export function placeFromParts(
  latitude?: number | null,
  longitude?: number | null,
  timezone?: string | null,
  name?: string | null,
): PlaceResult | null {
  if (latitude === undefined || latitude === null || longitude === undefined || longitude === null) return null;
  if (!timezone || !isValidIanaTimeZone(timezone)) return null;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude === 0 && longitude === 0) return null;
  const label = (name || "").trim();
  const parts = label.split(",").map((part) => part.trim()).filter(Boolean);
  return {
    name: label || formatCoordinates(latitude, longitude),
    city: parts[0] || "",
    country: parts.length > 1 ? parts[parts.length - 1] : "",
    latitude,
    longitude,
    timezone,
  };
}

/**
 * Rebuild a selectable place from birth data. Returns null when the birth
 * data has no resolved place, so callers never show a partial location.
 */
export function placeFromBirthData(data: BirthDataInput | null | undefined): PlaceResult | null {
  if (!data || !data.place_name || !data.timezone) return null;
  if (!Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)) return null;
  if (data.latitude === 0 && data.longitude === 0) return null;
  const parts = data.place_name.split(",").map((part) => part.trim()).filter(Boolean);
  return {
    name: data.place_name,
    city: parts[0] || data.place_name,
    country: parts.length > 1 ? parts[parts.length - 1] : "",
    latitude: data.latitude,
    longitude: data.longitude,
    timezone: data.timezone,
  };
}
