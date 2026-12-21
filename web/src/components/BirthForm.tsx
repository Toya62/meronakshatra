"use client";

import React, { useState, useEffect, useRef } from "react";
import { BirthDataInput, BirthTimeConfidence, BikramSambatDate, PlaceResult, TimezoneOffsetInfo } from "@/lib/types";
import { searchPlaces, fetchTimezoneOffset } from "@/lib/api";
import { MapPin, Calendar, Clock, Settings, Check, Globe, Compass, Sliders, Shuffle, AlertTriangle, RotateCcw, ShieldCheck } from "lucide-react";
import { DEFAULT_LOCATION } from "@/config/defaults";
import { getCalendarSystem, setCalendarSystem, convertAdToBs, convertBsToAd, CalendarSystem } from "@/lib/calendar";
import { useLanguage } from "@/context/LanguageContext";
import { getRandomBirthData } from "@/lib/randomBirth";
import {
  validateBirthData,
  checkHistoricalTzWarning,
  detectCalendarEdgeWarning,
} from "@/lib/birthValidation";

export const NEPALI_MONTHS = [
  { index: 1, name_en: "Baishakh", name_ne: "वैशाख" },
  { index: 2, name_en: "Jestha", name_ne: "जेठ" },
  { index: 3, name_en: "Ashadh", name_ne: "असार" },
  { index: 4, name_en: "Shrawan", name_ne: "साउन" },
  { index: 5, name_en: "Bhadra", name_ne: "भदौ" },
  { index: 6, name_en: "Ashwin", name_ne: "असोज" },
  { index: 7, name_en: "Kartik", name_ne: "कात्तिक" },
  { index: 8, name_en: "Mangsir", name_ne: "मंसिर" },
  { index: 9, name_en: "Poush", name_ne: "पुस" },
  { index: 10, name_en: "Magh", name_ne: "माघ" },
  { index: 11, name_en: "Falgun", name_ne: "फागुन" },
  { index: 12, name_en: "Chaitra", name_ne: "चैत" },
];

interface Props {
  initialData?: BirthDataInput;
  onSubmit: (data: BirthDataInput) => void;
  onLoadSample?: () => void;
  onCancel?: () => void;
  loading?: boolean;
}

const PRESETS = [
  { name: "Kathmandu, Nepal", lat: 27.7172, lon: 85.3240, tz: "Asia/Kathmandu" },
  { name: "Ujjain, India", lat: 23.1765, lon: 75.7885, tz: "Asia/Kolkata" },
  { name: "Varanasi, India", lat: 25.3176, lon: 82.9739, tz: "Asia/Kolkata" },
  { name: "New Delhi, India", lat: 28.6139, lon: 77.2090, tz: "Asia/Kolkata" },
  { name: "Yangon, Myanmar", lat: 16.8661, lon: 96.1951, tz: "Asia/Yangon" },
  { name: "London, UK", lat: 51.5074, lon: -0.1278, tz: "Europe/London" },
  { name: "New York, USA", lat: 40.7128, lon: -74.0060, tz: "America/New_York" },
  { name: "Tokyo, Japan", lat: 35.6762, lon: 139.6503, tz: "Asia/Tokyo" },
];

const COMMON_TIMEZONES = [
  { value: "Asia/Yangon", label: "Asia/Yangon (UTC +06:30) • Myanmar / Burma" },
  { value: "Asia/Kathmandu", label: "Asia/Kathmandu (UTC +05:45) • Nepal" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata (UTC +05:30) • India, Sri Lanka" },
  { value: "Asia/Dhaka", label: "Asia/Dhaka (UTC +06:00) • Bangladesh" },
  { value: "Asia/Bangkok", label: "Asia/Bangkok (UTC +07:00) • Thailand, Vietnam, Cambodia" },
  { value: "Asia/Singapore", label: "Asia/Singapore (UTC +08:00) • Singapore, Malaysia" },
  { value: "Asia/Hong_Kong", label: "Asia/Hong_Kong (UTC +08:00) • Hong Kong" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (UTC +09:00) • Japan" },
  { value: "Asia/Dubai", label: "Asia/Dubai (UTC +04:00) • UAE, Gulf" },
  { value: "Europe/London", label: "Europe/London (UTC +00:00) • UK" },
  { value: "Europe/Paris", label: "Europe/Paris (UTC +01:00) • France, Germany" },
  { value: "Europe/Berlin", label: "Europe/Berlin (UTC +01:00) • Central Europe" },
  { value: "America/New_York", label: "America/New_York (UTC -05:00) • US Eastern" },
  { value: "America/Chicago", label: "America/Chicago (UTC -06:00) • US Central" },
  { value: "America/Denver", label: "America/Denver (UTC -07:00) • US Mountain" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles (UTC -08:00) • US Pacific" },
  { value: "Australia/Sydney", label: "Australia/Sydney (UTC +10:00) • Australia" },
  { value: "UTC", label: "UTC (UTC +00:00) • Universal Time" },
];

export const BirthForm: React.FC<Props> = ({ initialData, onSubmit, onLoadSample, onCancel, loading }) => {
  const { t, lang } = useLanguage();
  // Store values as editable strings so users can clear inputs without getting trapped on "0"
  const [year, setYear] = useState(String(initialData?.year ?? 2000));
  const [month, setMonth] = useState(String(initialData?.month ?? 1));
  const [day, setDay] = useState(String(initialData?.day ?? 1));
  const [hour, setHour] = useState(String(initialData?.hour ?? 12));
  const [minute, setMinute] = useState(String(initialData?.minute ?? 0));
  const [second, setSecond] = useState(String(initialData?.second ?? 0));

  const [lat, setLat] = useState(String(initialData?.latitude ?? (DEFAULT_LOCATION.lat || 27.7172)));
  const [lon, setLon] = useState(String(initialData?.longitude ?? (DEFAULT_LOCATION.lon || 85.3240)));
  const [tz, setTz] = useState(initialData?.timezone || DEFAULT_LOCATION.tz || "Asia/Kathmandu");
  const [place, setPlace] = useState(initialData?.place_name || DEFAULT_LOCATION.place || "Kathmandu, Nepal");
  const [placeResolved, setPlaceResolved] = useState(true);
  const [birthTimeUnknown, setBirthTimeUnknown] = useState(initialData?.birth_time_known === false);

  const [ayanamsa, setAyanamsa] = useState(initialData?.ayanamsa || "jhora_lahiri");
  const [houseSystem, setHouseSystem] = useState(initialData?.house_system || "WholeSign");
  const [confidence, setConfidence] = useState<BirthTimeConfidence>(initialData?.birth_time_confidence || "exact");
  const [tzVerified, setTzVerified] = useState(false);
  const [conversionFailed, setConversionFailed] = useState(false);

  interface FormSnapshot {
    year: string;
    month: string;
    day: string;
    hour: string;
    minute: string;
    second: string;
    lat: string;
    lon: string;
    tz: string;
    place: string;
    query: string;
    ayanamsa: string;
    houseSystem: string;
    confidence: BirthTimeConfidence;
    label: string;
  }
  const [undoSnapshot, setUndoSnapshot] = useState<FormSnapshot | null>(null);

  // Calendar System state (Gregorian AD or Bikram Sambat BS)
  const [calendarSystem, setCalendarSystemState] = useState<CalendarSystem>("gregorian");
  const [bsYear, setBsYear] = useState("2056");
  const [bsMonth, setBsMonth] = useState("9");
  const [bsDay, setBsDay] = useState("17");
  const [bsDateInfo, setBsDateInfo] = useState<BikramSambatDate | null>(null);

  // Sync calendar system on mount and on custom event
  useEffect(() => {
    setCalendarSystemState(getCalendarSystem());
    const handleCalChange = (e: Event) => {
      const customEvent = e as CustomEvent<CalendarSystem>;
      if (customEvent.detail) {
        setCalendarSystemState(customEvent.detail);
      }
    };
    window.addEventListener("calendarSystemChanged", handleCalChange);
    return () => window.removeEventListener("calendarSystemChanged", handleCalChange);
  }, []);

  // Sync AD -> BS date conversion
  useEffect(() => {
    let active = true;
    const y = parseInt(year, 10);
    const m = parseInt(month, 10);
    const d = parseInt(day, 10);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d) && y >= 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      convertAdToBs(y, m, d).then((res) => {
        if (!active) return;
        if (res) {
          setBsDateInfo(res);
          setConversionFailed(false);
          if (calendarSystem === "gregorian") {
            setBsYear(String(res.year));
            setBsMonth(String(res.month));
            setBsDay(String(res.day));
          }
        } else {
          setConversionFailed(true);
        }
      });
    } else if (calendarSystem === "gregorian") {
      setConversionFailed(true);
    }
    return () => {
      active = false;
    };
  }, [year, month, day, calendarSystem]);

  const syncBsToAd = async (yStr: string, mStr: string, dStr: string) => {
    const y = parseInt(yStr, 10);
    const m = parseInt(mStr, 10);
    const d = parseInt(dStr, 10);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d) && y >= 1970 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 32) {
      const ad = await convertBsToAd(y, m, d);
      if (ad) {
        setConversionFailed(false);
        setYear(String(ad.year));
        setMonth(String(ad.month));
        setDay(String(ad.day));
      } else {
        setConversionFailed(true);
      }
    } else {
      setConversionFailed(true);
    }
  };

  const handleBsYearChange = (val: string) => {
    const cleaned = val.replace(/[^0-9]/g, "").slice(0, 4);
    setBsYear(cleaned);
    syncBsToAd(cleaned, bsMonth, bsDay);
  };

  const handleBsYearBlur = () => {
    if (!bsYear) {
      setBsYear("2054");
      syncBsToAd("2054", bsMonth, bsDay);
      return;
    }
    const y = parseInt(bsYear, 10);
    if (y < 1970) {
      setBsYear("1970");
      syncBsToAd("1970", bsMonth, bsDay);
    } else if (y > 2100) {
      setBsYear("2100");
      syncBsToAd("2100", bsMonth, bsDay);
    }
  };

  const handleBsMonthChange = (val: string) => {
    setBsMonth(val);
    syncBsToAd(bsYear, val, bsDay);
  };

  const handleBsDayChange = (val: string) => {
    const cleaned = val.replace(/[^0-9]/g, "").slice(0, 2);
    setBsDay(cleaned);
    syncBsToAd(bsYear, bsMonth, cleaned);
  };

  const handleBsDayBlur = () => {
    if (!bsDay) {
      setBsDay("1");
      syncBsToAd(bsYear, bsMonth, "1");
      return;
    }
    const d = parseInt(bsDay, 10);
    if (d < 1) {
      setBsDay("1");
      syncBsToAd(bsYear, bsMonth, "1");
    } else if (d > 32) {
      setBsDay("32");
      syncBsToAd(bsYear, bsMonth, "32");
    }
  };

  // Geocoding live search state
  const [query, setQuery] = useState(place);
  const [suggestions, setSuggestions] = useState<PlaceResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showManualCoords, setShowManualCoords] = useState(false);
  const [tzInfo, setTzInfo] = useState<TimezoneOffsetInfo | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Sync internal state when initialData prop changes
  useEffect(() => {
    if (!initialData) return;
    setYear(String(initialData.year));
    setMonth(String(initialData.month));
    setDay(String(initialData.day));
    setHour(String(initialData.hour));
    setMinute(String(initialData.minute));
    setSecond(String(initialData.second ?? 0));
    setLat(String(initialData.latitude));
    setLon(String(initialData.longitude));
    setTz(initialData.timezone);
    setPlace(initialData.place_name || "");
    setQuery(initialData.place_name || "");
    setPlaceResolved(true);
    setBirthTimeUnknown(initialData.birth_time_known === false);
    if (initialData.ayanamsa) setAyanamsa(initialData.ayanamsa);
    if (initialData.house_system) setHouseSystem(initialData.house_system);
    if (initialData.birth_time_confidence) setConfidence(initialData.birth_time_confidence);
  }, [initialData]);

  // Auto-resolve timezone offset whenever date or timezone changes (debounced)
  useEffect(() => {
    setTzVerified(false);
    let active = true;
    const y = parseInt(year, 10);
    const m = parseInt(month, 10);
    const d = parseInt(day, 10);
    const h = parseInt(hour, 10);
    const min = parseInt(minute, 10);

    if (isNaN(y) || isNaN(m) || isNaN(d) || y <= 1000 || m < 1 || m > 12 || d < 1 || d > 31) {
      return;
    }
    const timer = setTimeout(() => {
      fetchTimezoneOffset(tz, y, m, d, isNaN(h) ? 0 : h, isNaN(min) ? 0 : min)
        .then((info) => {
          if (active && info) setTzInfo(info);
        })
        .catch(() => {});
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [tz, year, month, day, hour, minute]);

  // Handlers for date / time fields allowing free clearing & typing
  const handleYearChange = (val: string) => {
    setYear(val.replace(/[^0-9]/g, "").slice(0, 4));
  };
  const handleYearBlur = () => {
    if (!year) {
      setYear("2000");
      return;
    }
    const y = parseInt(year, 10);
    if (y < 1000) setYear("2000");
    else if (y > 2100) setYear("2100");
  };

  const saveUndoSnapshot = (label: string) => {
    setUndoSnapshot({
      year,
      month,
      day,
      hour,
      minute,
      second,
      lat,
      lon,
      tz,
      place,
      query,
      ayanamsa,
      houseSystem,
      confidence,
      label,
    });
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    setYear(undoSnapshot.year);
    setMonth(undoSnapshot.month);
    setDay(undoSnapshot.day);
    setHour(undoSnapshot.hour);
    setMinute(undoSnapshot.minute);
    setSecond(undoSnapshot.second);
    setLat(undoSnapshot.lat);
    setLon(undoSnapshot.lon);
    setTz(undoSnapshot.tz);
    setPlace(undoSnapshot.place);
    setQuery(undoSnapshot.query);
    setAyanamsa(undoSnapshot.ayanamsa);
    setHouseSystem(undoSnapshot.houseSystem);
    setConfidence(undoSnapshot.confidence);
    setUndoSnapshot(null);
  };

  const handleRandomize = () => {
    saveUndoSnapshot("Random");
    const rand = getRandomBirthData();
    setYear(String(rand.year));
    setMonth(String(rand.month));
    setDay(String(rand.day));
    setHour(String(rand.hour));
    setMinute(String(rand.minute));
    setSecond(String(rand.second ?? 0));
    setLat(String(rand.latitude));
    setLon(String(rand.longitude));
    setTz(rand.timezone);
    setPlace(rand.place_name || "");
    setQuery(rand.place_name || "");
    setPlaceResolved(true);
    setBirthTimeUnknown(false);
    setFormError(null);
    if (rand.ayanamsa) setAyanamsa(rand.ayanamsa);
    if (rand.house_system) setHouseSystem(rand.house_system);
  };

  const handleUnknownTimeToggle = (checked: boolean) => {
    setBirthTimeUnknown(checked);
    if (checked) {
      setHour("12");
      setMinute("0");
      setSecond("0");
    }
  };

  const handleMonthChange = (val: string) => {
    setMonth(val.replace(/[^0-9]/g, "").slice(0, 2));
  };
  const handleMonthBlur = () => {
    if (!month) {
      setMonth("1");
      return;
    }
    const m = parseInt(month, 10);
    if (m < 1) setMonth("1");
    else if (m > 12) setMonth("12");
  };

  const handleDayChange = (val: string) => {
    setDay(val.replace(/[^0-9]/g, "").slice(0, 2));
  };
  const handleDayBlur = () => {
    if (!day) {
      setDay("1");
      return;
    }
    const d = parseInt(day, 10);
    if (d < 1) setDay("1");
    else if (d > 31) setDay("31");
  };

  const handleHourChange = (val: string) => {
    setHour(val.replace(/[^0-9]/g, "").slice(0, 2));
  };
  const handleHourBlur = () => {
    if (!hour) {
      setHour("0");
      return;
    }
    const h = parseInt(hour, 10);
    if (h < 0) setHour("0");
    else if (h > 23) setHour("23");
  };

  const handleMinuteChange = (val: string) => {
    setMinute(val.replace(/[^0-9]/g, "").slice(0, 2));
  };
  const handleMinuteBlur = () => {
    if (!minute) {
      setMinute("0");
      return;
    }
    const min = parseInt(minute, 10);
    if (min < 0) setMinute("0");
    else if (min > 59) setMinute("59");
  };

  const handleSecondChange = (val: string) => {
    setSecond(val.replace(/[^0-9]/g, "").slice(0, 2));
  };
  const handleSecondBlur = () => {
    if (!second) {
      setSecond("0");
      return;
    }
    const s = parseInt(second, 10);
    if (s < 0) setSecond("0");
    else if (s > 59) setSecond("59");
  };

  const handleLatChange = (val: string) => {
    if (/^-?[0-9]*\.?[0-9]*$/.test(val)) {
      setLat(val);
      setPlaceResolved(true);
      setFormError(null);
    }
  };
  const handleLatBlur = () => {
    if (lat === "" || lat === "-") setLat("0");
  };

  const handleLonChange = (val: string) => {
    if (/^-?[0-9]*\.?[0-9]*$/.test(val)) {
      setLon(val);
      setPlaceResolved(true);
      setFormError(null);
    }
  };
  const handleLonBlur = () => {
    if (lon === "" || lon === "-") setLon("0");
  };

  // Handle location search debouncing
  const handlePlaceChange = (val: string) => {
    setQuery(val);
    setPlace(val);
    setPlaceResolved(false);
    setFormError(null);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    if (!val.trim()) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const results = await searchPlaces(val, 6);
        setSuggestions(results);
        setShowSuggestions(results.length > 0);
      } catch {
        setSuggestions([]);
      }
    }, 200);
  };

  const handleSelectPlace = (p: PlaceResult) => {
    setPlace(p.name);
    setQuery(p.name);
    setLat(String(p.latitude));
    setLon(String(p.longitude));
    setTz(p.timezone);
    setPlaceResolved(true);
    setFormError(null);
    setShowSuggestions(false);
  };

  const handlePreset = (p: typeof PRESETS[0]) => {
    saveUndoSnapshot(p.name.split(",")[0]);
    setLat(String(p.lat));
    setLon(String(p.lon));
    setTz(p.tz);
    setPlace(p.name);
    setQuery(p.name);
    setPlaceResolved(true);
    setFormError(null);
    setShowSuggestions(false);
  };

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    let currentY = year;
    let currentM = month;
    let currentD = day;

    if (calendarSystem === "bikram") {
      const by = parseInt(bsYear, 10);
      const bm = parseInt(bsMonth, 10);
      const bd = parseInt(bsDay, 10);
      if (!isNaN(by) && !isNaN(bm) && !isNaN(bd) && by >= 1970 && by <= 2100 && bm >= 1 && bm <= 12 && bd >= 1 && bd <= 32) {
        const ad = await convertBsToAd(by, bm, bd);
        if (ad) {
          currentY = String(ad.year);
          currentM = String(ad.month);
          currentD = String(ad.day);
          setYear(currentY);
          setMonth(currentM);
          setDay(currentD);
        }
      }
    }

    const y = parseInt(currentY, 10);
    const m = parseInt(currentM, 10);
    const d = parseInt(currentD, 10);
    if (!placeResolved) {
      setFormError(
        lang === "ne"
          ? "स्थान सूचीबाट एउटा विकल्प छान्नुहोस्, वा अक्षांश/देशान्तर आफैँ सम्पादन गर्नुहोस्।"
          : "Select a place from the suggestions, or edit the latitude and longitude manually."
      );
      return;
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lon);
    if (
      Number.isNaN(latitude) ||
      Number.isNaN(longitude) ||
      (latitude === 0 && longitude === 0) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      setFormError(
        lang === "ne"
          ? "अक्षांश र देशान्तर मान्य हुनुपर्छ (०,० हुँदैन)। अर्को स्थान छान्नुहोस् वा आफैँ भर्नुहोस्।"
          : "Latitude and longitude must be valid (not 0, 0). Select another place or enter coordinates manually."
      );
      return;
    }

    const isUnknown = birthTimeUnknown || confidence === "unknown";
    const h = isUnknown ? 12 : parseInt(hour, 10);
    const min = isUnknown ? 0 : parseInt(minute, 10);
    const s = isUnknown ? 0 : (second.trim() === "" ? 0 : parseInt(second, 10));

    const validation = validateBirthData({
      year: y,
      month: m,
      day: d,
      hour: isNaN(h) ? -1 : h,
      minute: isNaN(min) ? -1 : min,
      second: isNaN(s) ? -1 : s,
      latitude,
      longitude,
      timezone: tz,
      place_name: place,
      ayanamsa,
      house_system: houseSystem,
      birth_time_known: !isUnknown,
      birth_time_confidence: isUnknown ? "unknown" : confidence,
    });

    if (!validation.success) {
      setFormError(validation.error);
      return;
    }

    onSubmit(validation.data);
  };

  const ayanamsaLabel =
    ({
      jhora_lahiri: "JHora Lahiri",
      lahiri: "True Lahiri",
      raman: "B.V. Raman",
      krishnamurti: "KP",
      tropical: "Sayana",
    } as Record<string, string>)[ayanamsa] || ayanamsa;

  return (
    <form onSubmit={handleSubmit} className="card birth-form-card">
      <div className="birth-form-head">
        <h3>{t.birthForm.title}</h3>
      </div>

      {/* Preset quick buttons & Randomizer */}
      <div className="birth-form-presets" role="group" aria-label={lang === "ne" ? "द्रुत प्रिसेट" : "Quick presets"}>
          <button
            type="button"
            onClick={() => {
              saveUndoSnapshot(lang === "ne" ? "अहिले" : "Now");
              const now = new Date();
              setYear(String(now.getFullYear()));
              setMonth(String(now.getMonth() + 1));
              setDay(String(now.getDate()));
              setHour(String(now.getHours()));
              setMinute(String(now.getMinutes()));
              setSecond(String(now.getSeconds()));
            }}
            className="chip"
            style={{
              borderColor: "var(--border-subtle)",
              display: "inline-flex",
              alignItems: "center",
              gap: "var(--space-1)",
              fontWeight: 600,
            }}
            title="Use current date and time"
          >
            <Clock size={12} aria-hidden="true" />
            {lang === "ne" ? "अहिले" : "Now"}
          </button>
          <button
            type="button"
            onClick={handleRandomize}
            className="chip"
            style={{
              borderColor: "var(--gold-border)",
              color: "var(--gold-bright)",
              display: "inline-flex",
              alignItems: "center",
              gap: "var(--space-1)",
              fontWeight: 600,
            }}
            title="Generate random birth data"
          >
            <Shuffle size={12} aria-hidden="true" />
            Random
          </button>
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => handlePreset(p)}
              className={`chip${place === p.name ? " active" : ""}`}
              aria-label={`Preset location ${p.name.split(",")[0]}`}
            >
              {p.name.split(",")[0]}
            </button>
          ))}
      </div>

      {undoSnapshot && (
        <div
          role="status"
          style={{
            marginBottom: "var(--space-3)",
            padding: "var(--space-2) var(--space-3)",
            borderRadius: "var(--radius-sm)",
            background: "var(--bg-subtle)",
            border: "1px solid var(--gold-border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--space-2)",
            fontSize: "var(--type-small)",
          }}
        >
          <span style={{ color: "var(--text-mid)" }}>
            Applied preset: <strong style={{ color: "var(--text-high)" }}>{undoSnapshot.label}</strong>
          </span>
          <button
            type="button"
            onClick={handleUndo}
            className="native-btn native-btn-accent"
            style={{ padding: "3px 10px", fontSize: "var(--type-micro)" }}
          >
            <RotateCcw size={12} aria-hidden="true" />
            <span>Undo last parameter change</span>
          </button>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          style={{
            marginBottom: "var(--space-3)",
            padding: "var(--space-2) var(--space-3)",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--rose)",
            color: "var(--rose)",
            fontSize: "var(--type-small)",
          }}
        >
          {formError}
        </div>
      )}

      <div className="birth-form-grid">
        {/* Date */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--space-1)" }}>
            <label style={{ fontSize: "var(--type-label)", color: "var(--text-mid)", display: "flex", alignItems: "center", gap: "var(--space-1)", margin: 0 }}>
              <Calendar size={13} aria-hidden="true" />
              {calendarSystem === "bikram" ? t.birthForm.bsDateLabel : t.birthForm.dob}
            </label>
            <div style={{ display: "flex", gap: "2px", background: "var(--surface-sunken)", padding: "2px", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)" }}>
              <button
                type="button"
                onClick={() => {
                  setCalendarSystemState("gregorian");
                  setCalendarSystem("gregorian");
                  window.dispatchEvent(new CustomEvent("calendarSystemChanged", { detail: "gregorian" }));
                }}
                className={`chip${calendarSystem === "gregorian" ? " active" : ""}`}
                style={{ fontSize: "12px", padding: "2px 8px", height: "auto", lineHeight: "18px" }}
              >
                AD
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalendarSystemState("bikram");
                  setCalendarSystem("bikram");
                  window.dispatchEvent(new CustomEvent("calendarSystemChanged", { detail: "bikram" }));
                }}
                className={`chip${calendarSystem === "bikram" ? " active" : ""}`}
                style={{ fontSize: "12px", padding: "2px 8px", height: "auto", lineHeight: "18px" }}
              >
                BS (वि.सं.)
              </button>
            </div>
          </div>

          {calendarSystem === "gregorian" ? (
            <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: "var(--space-1)" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>YYYY</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={year}
                  onChange={(e) => handleYearChange(e.target.value)}
                  onBlur={handleYearBlur}
                  placeholder="YYYY"
                  aria-label="Birth year"
                  className="tabular-nums"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  required
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>MM</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={month}
                  onChange={(e) => handleMonthChange(e.target.value)}
                  onBlur={handleMonthBlur}
                  placeholder="MM"
                  aria-label="Birth month"
                  className="tabular-nums"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  required
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>DD</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={day}
                  onChange={(e) => handleDayChange(e.target.value)}
                  onBlur={handleDayBlur}
                  placeholder="DD"
                  aria-label="Birth day"
                  className="tabular-nums"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  required
                />
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 2fr 1fr", gap: "var(--space-1)" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>YYYY (वर्ष)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={bsYear}
                  onChange={(e) => handleBsYearChange(e.target.value)}
                  onBlur={handleBsYearBlur}
                  placeholder="YYYY"
                  aria-label="Bikram Sambat birth year"
                  className="tabular-nums"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  required
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>MM (महिना)</span>
                <select
                  value={bsMonth}
                  onChange={(e) => handleBsMonthChange(e.target.value)}
                  style={{ padding: "var(--space-2)", background: "var(--surface-raised)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", color: "var(--text-high)", fontSize: "var(--type-body)" }}
                  aria-label="Bikram Sambat birth month"
                >
                  {NEPALI_MONTHS.map((m) => (
                    <option key={m.index} value={String(m.index)}>
                      {m.index < 10 ? `0${m.index}` : m.index} - {m.name_ne} ({m.name_en})
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>DD (गते)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={bsDay}
                  onChange={(e) => handleBsDayChange(e.target.value)}
                  onBlur={handleBsDayBlur}
                  placeholder="DD"
                  aria-label="Bikram Sambat birth gate/day"
                  className="tabular-nums"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  required
                />
              </div>
            </div>
          )}

          {/* Dual Calendar Conversion Preview + Edge/Leap Warning */}
          {(() => {
            const adY = parseInt(year, 10) || 0;
            const adM = parseInt(month, 10) || 0;
            const adD = parseInt(day, 10) || 0;
            const bsY = parseInt(bsYear, 10) || 0;
            const bsM = parseInt(bsMonth, 10) || 0;
            const bsD = parseInt(bsDay, 10) || 0;
            const edgeWarning = detectCalendarEdgeWarning({
              calendarSystem,
              adYear: adY,
              adMonth: adM,
              adDay: adD,
              bsYear: bsY,
              bsMonth: bsM,
              bsDay: bsD,
              conversionFailed,
            });
            const adFormatted = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")} AD`;
            const bsFormatted = bsDateInfo?.formatted_ne || bsDateInfo?.formatted || `${bsYear}-${String(bsMonth).padStart(2, "0")}-${String(bsDay).padStart(2, "0")} BS`;

            return (
              <div style={{ marginTop: "var(--space-1)", display: "flex", flexDirection: "column", gap: "4px" }}>
                <div style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "flex", alignItems: "center", gap: "var(--space-1)" }}>
                  {calendarSystem === "bikram" ? (
                    <span className="tabular-nums">
                      {bsYear}-{String(bsMonth).padStart(2, "0")}-{String(bsDay).padStart(2, "0")} BS →{" "}
                      <strong style={{ color: "var(--gold-bright)" }}>{adFormatted}</strong>
                    </span>
                  ) : (
                    bsDateInfo && (
                      <span className="tabular-nums">
                        {adFormatted} →{" "}
                        <strong style={{ color: "var(--gold-bright)" }}>{bsFormatted} BS</strong>
                      </span>
                    )
                  )}
                </div>
                {edgeWarning && (
                  <div
                    role="alert"
                    style={{
                      fontSize: "11px",
                      color: "#d97706",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      lineHeight: 1.35,
                    }}
                  >
                    <AlertTriangle size={12} aria-hidden="true" style={{ flexShrink: 0 }} />
                    <span>{edgeWarning}</span>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Time */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--space-1)" }}>
            <label style={{ fontSize: "var(--type-label)", color: "var(--text-mid)", display: "flex", alignItems: "center", gap: "var(--space-1)", margin: 0 }}>
              <Clock size={13} aria-hidden="true" /> {t.birthForm.tob}
            </label>
            <div
              role="group"
              aria-label="Birth time confidence"
              style={{ display: "flex", gap: "2px", background: "var(--surface-sunken)", padding: "2px", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)" }}
            >
              {(["exact", "approximate", "unknown"] as const).map((level) => {
                const active = (birthTimeUnknown ? "unknown" : confidence) === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => {
                      setConfidence(level);
                      handleUnknownTimeToggle(level === "unknown");
                    }}
                    className={`chip${active ? " active" : ""}`}
                    style={{ fontSize: "10px", padding: "1px 6px", height: "auto", lineHeight: "16px", textTransform: "capitalize" }}
                    aria-pressed={active}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "var(--space-1)" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>HH</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={(birthTimeUnknown || confidence === "unknown") ? "12" : hour}
                onChange={(e) => handleHourChange(e.target.value)}
                onBlur={handleHourBlur}
                placeholder="HH"
                aria-label="Birth hour"
                className="tabular-nums"
                style={{ fontVariantNumeric: "tabular-nums" }}
                disabled={birthTimeUnknown || confidence === "unknown"}
                required={!birthTimeUnknown && confidence !== "unknown"}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>MM</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={(birthTimeUnknown || confidence === "unknown") ? "00" : minute}
                onChange={(e) => handleMinuteChange(e.target.value)}
                onBlur={handleMinuteBlur}
                placeholder="MM"
                aria-label="Birth minute"
                className="tabular-nums"
                style={{ fontVariantNumeric: "tabular-nums" }}
                disabled={birthTimeUnknown || confidence === "unknown"}
                required={!birthTimeUnknown && confidence !== "unknown"}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>SS</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={(birthTimeUnknown || confidence === "unknown") ? "00" : second}
                onChange={(e) => handleSecondChange(e.target.value)}
                onBlur={handleSecondBlur}
                placeholder="SS"
                aria-label="Birth second"
                className="tabular-nums"
                style={{ fontVariantNumeric: "tabular-nums" }}
                disabled={birthTimeUnknown || confidence === "unknown"}
              />
            </div>
          </div>
          {(birthTimeUnknown || confidence === "unknown") && (
            <p
              role="status"
              style={{
                marginTop: "var(--space-1-5)",
                fontSize: "var(--type-micro)",
                lineHeight: 1.45,
                color: "var(--gold-bright)",
                margin: 0,
              }}
            >
              {lang === "ne"
                ? "हामी दिउँसो १२:०० बजे प्रयोग गर्नेछौँ। राशि, नक्षत्र र दशा भरपर्दा रहन्छन्, तर लग्न र भाव सर्न सक्छन् — कुण्डली नजिकबाट जाँच्नुहोस्।"
                : "We use 12:00 noon as a neutral placeholder. Your Rashi, Nakshatra and Dasha stay reliable, but the Lagna and house positions may shift — check them carefully."}
            </p>
          )}
        </div>

        {/* Place Search Autocomplete */}
        <div ref={dropdownRef} className="birth-field-place">
          <label style={{ fontSize: "var(--type-label)", color: "var(--text-mid)", display: "flex", alignItems: "center", gap: "var(--space-1)", marginBottom: "var(--space-1)" }}>
            <MapPin size={13} aria-hidden="true" /> {t.birthForm.place}
          </label>
          <div style={{ position: "relative" }}>
            <input
              type="text"
              value={query}
              onChange={(e) => handlePlaceChange(e.target.value)}
              onFocus={() => {
                if (suggestions.length > 0) setShowSuggestions(true);
              }}
              placeholder={t.birthForm.placeSearchPlaceholder}
              aria-label="Place of birth search"
              style={{ width: "100%", paddingRight: "32px" }}
            />
            <Globe size={14} color="var(--gold-vivid)" style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none", opacity: 0.8 }} aria-hidden="true" />
          </div>

          {/* Autocomplete Suggestions Menu */}
          {showSuggestions && suggestions.length > 0 && (
            <div
              className="card"
              style={{
                position: "absolute",
                top: "100%",
                left: 0,
                right: 0,
                marginTop: "4px",
                zIndex: 50,
                maxHeight: "240px",
                overflowY: "auto",
                background: "var(--bg-elevated, var(--bg-card))",
                border: "1px solid var(--gold-border)",
                boxShadow: "var(--card-shadow-hover)",
                padding: "var(--space-1)",
              }}
            >
              {suggestions.map((p, idx) => (
                <div
                  key={`${p.name}-${idx}`}
                  onClick={() => handleSelectPlace(p)}
                  style={{
                    padding: "var(--space-2) var(--space-3)",
                    cursor: "pointer",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "var(--type-body)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    transition: "background 0.15s ease",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--gold-dim)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: "var(--text-high)" }}>
                      {p.city}, <span style={{ color: "var(--text-mid)" }}>{p.country}</span>
                    </div>
                    <div style={{ fontSize: "var(--type-micro)", color: "var(--gold-vivid)", display: "flex", gap: "var(--space-2)", marginTop: "2px" }}>
                      <span>{p.latitude >= 0 ? `${p.latitude.toFixed(2)}°N` : `${Math.abs(p.latitude).toFixed(2)}°S`}, {p.longitude >= 0 ? `${p.longitude.toFixed(2)}°E` : `${Math.abs(p.longitude).toFixed(2)}°W`}</span>
                      <span>•</span>
                      <span>{p.timezone}</span>
                    </div>
                  </div>
                  {place === p.name && <Check size={14} color="var(--gold-vivid)" />}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Resolved Location & Timezone Summary Bar */}
      <div
        style={{
          marginTop: "var(--space-3)",
          padding: "var(--space-2-5) var(--space-3)",
          background: "var(--bg-subtle)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "var(--radius-md)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "var(--space-2)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <Compass size={14} color="var(--gold-vivid)" aria-hidden="true" />
            <span style={{ fontSize: "0.86rem", fontWeight: 600, color: "var(--text-high)" }}>
              {place || (lang === "ne" ? "आफ्नै स्थान" : "Custom Location")}
            </span>
            {!placeResolved && (
              <span className="badge badge-amber" style={{ fontSize: "0.72rem" }}>
                {lang === "ne" ? "सूचीबाट छानिएको छैन" : "Not selected from list"}
              </span>
            )}
          </div>
          <span style={{ color: "var(--border-subtle)" }}>•</span>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.82rem", color: "var(--text-mid)" }}>
            {(() => {
              const numLat = parseFloat(lat) || 0;
              const numLon = parseFloat(lon) || 0;
              return `${numLat >= 0 ? `${numLat.toFixed(4)}°N` : `${Math.abs(numLat).toFixed(4)}°S`}, ${numLon >= 0 ? `${numLon.toFixed(4)}°E` : `${Math.abs(numLon).toFixed(4)}°W`}`;
            })()}
          </span>
          <span style={{ color: "var(--border-subtle)" }}>•</span>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.82rem", color: "var(--gold-bright)", fontWeight: 600 }}>
            {tz}
          </span>
          {tzInfo && (
            <span className={`badge ${tzInfo.is_dst ? "badge-amber" : "badge-cyan"} tabular-nums`} style={{ fontSize: "0.74rem" }}>
              UTC{tzInfo.utc_offset_str} · {tzInfo.tz_abbreviation} {tzInfo.is_dst ? "(DST)" : ""}
            </span>
          )}
          {(() => {
            const hist = checkHistoricalTzWarning(
              parseInt(year, 10) || 2000,
              parseInt(month, 10) || 1,
              tz,
              tzInfo?.is_dst,
            );
            if (!hist.shouldVerify) return null;
            return tzVerified ? (
              <span className="badge badge-emerald" style={{ fontSize: "0.72rem", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <ShieldCheck size={12} aria-hidden="true" />
                Offset verified
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setTzVerified(true)}
                className="chip"
                title={hist.reason}
                style={{
                  fontSize: "0.72rem",
                  padding: "2px 8px",
                  borderColor: "rgba(217, 119, 6, 0.45)",
                  color: "#d97706",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <AlertTriangle size={11} aria-hidden="true" />
                Verify historical offset
              </button>
            );
          })()}
        </div>

        <button
          type="button"
          onClick={() => setShowManualCoords(!showManualCoords)}
          className="btn-ghost"
          style={{
            fontSize: "0.78rem",
            padding: "4px 8px",
            color: "var(--gold-vivid)",
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            cursor: "pointer",
          }}
          aria-expanded={showManualCoords}
        >
          <Sliders size={12} aria-hidden="true" />
          {showManualCoords ? "Hide Coordinates & Timezone" : "Edit Coordinates / Timezone"}
        </button>
      </div>

      {/* Manual Coordinates & Timezone Drawer */}
      {showManualCoords && (
        <div
          style={{
            marginTop: "var(--space-2)",
            padding: "var(--space-3) var(--space-4)",
            background: "var(--bg-card)",
            border: "1px dashed var(--gold-border)",
            borderRadius: "var(--radius-md)",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "var(--space-3)",
            alignItems: "flex-end",
          }}
        >
          <div>
            <label style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "block", marginBottom: "4px", fontWeight: 600 }}>
              Latitude (Decimal °)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={lat}
              onChange={(e) => handleLatChange(e.target.value)}
              onBlur={handleLatBlur}
              placeholder="e.g. 16.8661"
              required
              style={{ width: "100%" }}
            />
          </div>

          <div>
            <label style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "block", marginBottom: "4px", fontWeight: 600 }}>
              Longitude (Decimal °)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={lon}
              onChange={(e) => handleLonChange(e.target.value)}
              onBlur={handleLonBlur}
              placeholder="e.g. 96.1951"
              required
              style={{ width: "100%" }}
            />
          </div>

          <div>
            <label style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "block", marginBottom: "4px", fontWeight: 600 }}>
              Timezone (Standard Preset)
            </label>
            <select
              value={COMMON_TIMEZONES.some(t => t.value === tz) ? tz : "custom"}
              onChange={(e) => {
                if (e.target.value !== "custom") {
                  setTz(e.target.value);
                }
              }}
              style={{ width: "100%" }}
            >
              {COMMON_TIMEZONES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
              {!COMMON_TIMEZONES.some(t => t.value === tz) && (
                <option value="custom">Custom: {tz}</option>
              )}
            </select>
          </div>

          <div>
            <label style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "block", marginBottom: "4px", fontWeight: 600 }}>
              Custom IANA Timezone String
            </label>
            <input
              type="text"
              value={tz}
              onChange={(e) => setTz(e.target.value)}
              placeholder="e.g. Asia/Yangon"
              required
              style={{ width: "100%", fontFamily: "var(--font-mono)" }}
            />
          </div>
        </div>
      )}

      <div className="birth-form-actions">
        <details className="birth-advanced">
          <summary>
            <span className="birth-advanced-label">
              <Settings size={14} aria-hidden="true" />
              {lang === "ne" ? "गणना सेटिङ" : "Calculation settings"}
            </span>
            <span className="birth-advanced-current">
              {ayanamsaLabel} · {houseSystem}
            </span>
          </summary>
          <div className="birth-advanced-body">
            <label htmlFor="birth-ayanamsa">Ayanamsa</label>
            <select
              id="birth-ayanamsa"
              value={ayanamsa}
              onChange={(e) => setAyanamsa(e.target.value)}
              aria-label="Ayanamsa calculation system"
            >
              <option value="jhora_lahiri">JHora Lahiri (Calibrated)</option>
              <option value="lahiri">True Lahiri (Chitrapaksha)</option>
              <option value="raman">B.V. Raman</option>
              <option value="krishnamurti">KP (Krishnamurti)</option>
              <option value="tropical">Sayana (Tropical)</option>
            </select>
            <label htmlFor="birth-house-system">House system</label>
            <select
              id="birth-house-system"
              value={houseSystem}
              onChange={(e) => setHouseSystem(e.target.value)}
              aria-label="House division system"
            >
              <option value="WholeSign">Whole Sign (Vedic Default)</option>
              <option value="Placidus">Placidus</option>
              <option value="Equal">Equal House</option>
            </select>
          </div>
        </details>

        <div className="birth-form-buttons">
          {onLoadSample && (
            <button
              type="button"
              disabled={loading}
              onClick={onLoadSample}
              className="btn-secondary"
            >
              {lang === "ne" ? "नमूना कुण्डली" : "Load sample"}
            </button>
          )}
          {onCancel && (
            <button type="button" onClick={onCancel} className="btn-ghost">
              {lang === "ne" ? "रद्द गर्नुहोस्" : "Cancel"}
            </button>
          )}
          <button type="submit" disabled={loading} className="btn-primary" aria-label="Calculate birth chart">
            <Compass size={16} aria-hidden="true" />
            {loading ? t.common.calculating : t.birthForm.calculateBtn}
          </button>
        </div>
      </div>
    </form>
  );
};
