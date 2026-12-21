import { z } from "zod";
import type { BirthDataInput } from "./types.ts";

export const VALID_AYANAMSAS = [
  "jhora_lahiri",
  "lahiri",
  "raman",
  "krishnamurti",
  "tropical",
] as const;

export const VALID_HOUSE_SYSTEMS = ["WholeSign", "Placidus", "Equal"] as const;

export const AYANAMSA_LABELS: Record<string, string> = {
  jhora_lahiri: "JHora Lahiri",
  lahiri: "True Lahiri",
  raman: "B.V. Raman",
  krishnamurti: "KP (Krishnamurti)",
  tropical: "Sayana (Tropical)",
};

export const HOUSE_SYSTEM_LABELS: Record<string, string> = {
  WholeSign: "Whole Sign",
  Placidus: "Placidus",
  Equal: "Equal House",
};

export function isValidIanaTimeZone(tz: string): boolean {
  if (!tz || !tz.trim()) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

export const birthDataSchema = z
  .object({
    year: z.number().int().min(1000, "Year must be 1000 or later").max(2100, "Year must be 2100 or earlier"),
    month: z.number().int().min(1, "Month must be 1–12").max(12, "Month must be 1–12"),
    day: z.number().int().min(1, "Day must be 1–31").max(31, "Day must be 1–31"),
    hour: z.number().int().min(0, "Hour must be 0–23").max(23, "Hour must be 0–23"),
    minute: z.number().int().min(0, "Minute must be 0–59").max(59, "Minute must be 0–59"),
    second: z.number().int().min(0).max(59).optional().default(0),
    latitude: z
      .number()
      .finite("Latitude must be a valid number")
      .min(-90, "Latitude must be between -90° and 90°")
      .max(90, "Latitude must be between -90° and 90°"),
    longitude: z
      .number()
      .finite("Longitude must be a valid number")
      .min(-180, "Longitude must be between -180° and 180°")
      .max(180, "Longitude must be between -180° and 180°"),
    timezone: z
      .string()
      .trim()
      .min(1, "Timezone is required")
      .refine(isValidIanaTimeZone, "Invalid IANA timezone identifier (e.g. Asia/Kathmandu)"),
    place_name: z.string().optional(),
    ayanamsa: z.enum(VALID_AYANAMSAS).default("jhora_lahiri"),
    house_system: z.enum(VALID_HOUSE_SYSTEMS).default("WholeSign"),
    birth_time_known: z.boolean().optional(),
    birth_time_confidence: z.enum(["exact", "approximate", "unknown"]).optional().default("exact"),
  })
  .refine(
    (data) => {
      const dt = new Date(Date.UTC(data.year, data.month - 1, data.day));
      return (
        dt.getUTCFullYear() === data.year &&
        dt.getUTCMonth() === data.month - 1 &&
        dt.getUTCDate() === data.day
      );
    },
    { message: "Invalid calendar date for the selected month/year" },
  );

export function validateBirthData(input: unknown): {
  success: true;
  data: BirthDataInput;
} | {
  success: false;
  error: string;
} {
  const parsed = birthDataSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { success: false, error: first?.message || "Invalid birth parameters" };
  }
  return { success: true, data: parsed.data };
}

export interface HistoricalTzWarning {
  shouldVerify: boolean;
  reason: string;
}

export function checkHistoricalTzWarning(
  year: number,
  month: number,
  timezone: string,
  isDst?: boolean,
): HistoricalTzWarning {
  if (isDst) {
    return {
      shouldVerify: true,
      reason: "Daylight Saving Time active — confirm local clock observed DST on this date.",
    };
  }
  if (year < 1986 && timezone === "Asia/Kathmandu") {
    return {
      shouldVerify: true,
      reason: "Pre-1986 Nepal time used UTC+05:30 / LMT before adopting UTC+05:45.",
    };
  }
  if (
    year < 2000 &&
    (timezone.startsWith("Australia/") ||
      timezone.startsWith("America/") ||
      timezone.startsWith("Europe/"))
  ) {
    return {
      shouldVerify: true,
      reason: "Historical DST rules varied by state/year before 2000.",
    };
  }
  if (
    (month === 3 || month === 4 || month === 9 || month === 10 || month === 11) &&
    (timezone.startsWith("Australia/") ||
      timezone.startsWith("America/") ||
      timezone.startsWith("Europe/"))
  ) {
    return {
      shouldVerify: true,
      reason: "Date falls in a seasonal DST transition month.",
    };
  }
  return { shouldVerify: false, reason: "" };
}

export function formatProvenanceStamp(
  ayanamsa?: string,
  houseSystem?: string,
): string {
  const ay = AYANAMSA_LABELS[ayanamsa || "jhora_lahiri"] || ayanamsa || "JHora Lahiri";
  const hs = HOUSE_SYSTEM_LABELS[houseSystem || "WholeSign"] || houseSystem || "Whole Sign";
  return `${ay} · ${hs} · Swiss Ephemeris`;
}

export function detectCalendarEdgeWarning(params: {
  calendarSystem: "gregorian" | "bikram";
  adYear: number;
  adMonth: number;
  adDay: number;
  bsYear: number;
  bsMonth: number;
  bsDay: number;
  conversionFailed?: boolean;
}): string | null {
  const { calendarSystem, adYear, adMonth, adDay, bsYear, bsDay, conversionFailed } = params;
  if (conversionFailed) {
    return "BS/AD mapping unavailable for this date — verify month length (29–32 days) or year range (1970–2100 BS).";
  }
  if (calendarSystem === "bikram" && (bsYear < 1970 || bsYear > 2100)) {
    return "Bikram Sambat table is verified for 1970–2100 BS; dates outside this range may be approximate.";
  }
  if (calendarSystem === "bikram" && bsDay >= 31) {
    return "Day 31–32 edge date: only certain BS months have 31 or 32 days. Verify AD preview matches.";
  }
  if (adMonth === 2 && adDay === 29) {
    const isLeap = (adYear % 4 === 0 && adYear % 100 !== 0) || adYear % 400 === 0;
    return isLeap
      ? "Leap day (Feb 29): verify BS equivalent carefully."
      : `${adYear} is not a leap year — Feb 29 is invalid.`;
  }
  return null;
}
