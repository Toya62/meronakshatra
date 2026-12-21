import { BirthDataInput } from "./types";
import { DEFAULT_AYANAMSA, DEFAULT_HOUSE_SYSTEM } from "@/config/defaults";
import { placeFromBirthData } from "./place";

/**
 * Neutral birth input used before any chart is cast. No place, coordinates
 * or timezone are preselected, so the form can never silently cast a chart
 * for a default city.
 */
export const EMPTY_BIRTH_DATA: BirthDataInput = {
  year: 2000,
  month: 1,
  day: 1,
  hour: 12,
  minute: 0,
  second: 0,
  latitude: 0,
  longitude: 0,
  timezone: "",
  place_name: "",
  ayanamsa: DEFAULT_AYANAMSA || "jhora_lahiri",
  house_system: DEFAULT_HOUSE_SYSTEM || "WholeSign",
};

/**
 * Fixed example profile for the landing preview and the "Cast sample chart"
 * action. It is never copied into a user-facing place field.
 */
export const SAMPLE_BIRTH_DATA: BirthDataInput = {
  year: 1990,
  month: 5,
  day: 15,
  hour: 14,
  minute: 30,
  second: 0,
  latitude: 18.5204,
  longitude: 73.8567,
  timezone: "Asia/Kolkata",
  place_name: "Pune, Maharashtra, India",
  ayanamsa: DEFAULT_AYANAMSA || "jhora_lahiri",
  house_system: DEFAULT_HOUSE_SYSTEM || "WholeSign",
};

export const SAMPLE_PLACE = placeFromBirthData(SAMPLE_BIRTH_DATA)!;

/**
 * Check if a given birth data matches the specific personal DOB (May 22, 1997 / Palpa)
 * so it is purged from local storage and never restored.
 */
export function isPersonalDob(data: Partial<BirthDataInput> | null | undefined): boolean {
  if (!data) return false;
  if (data.year === 1997 && data.month === 5 && data.day === 22) return true;
  if (data.place_name && data.place_name.toLowerCase().includes("palpa")) return true;
  return false;
}
