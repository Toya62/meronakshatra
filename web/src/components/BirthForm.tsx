"use client";

import React, { useState, useEffect } from "react";
import { BirthDataInput, BirthTimeConfidence, BikramSambatDate, PlaceResult, TimezoneOffsetInfo } from "@/lib/types";
import { fetchTimezoneOffset } from "@/lib/api";
import { MapPin, Calendar, Clock, Settings, Compass, Sliders, AlertTriangle, ShieldCheck, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { getCalendarSystem, setCalendarSystem, convertAdToBs, convertBsToAd, CalendarSystem } from "@/lib/calendar";
import { useLanguage } from "@/context/LanguageContext";
import { PlacePicker } from "@/components/PlacePicker";
import { placeFromBirthData, formatCoordinates } from "@/lib/place";
import {
  validateBirthData,
  checkHistoricalTzWarning,
  detectCalendarEdgeWarning,
  isValidIanaTimeZone,
  HOUSE_SYSTEM_LABELS,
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

// IANA names and UTC offsets are language-neutral; no country names are
// shown so the list reads the same in English and Nepali.
const COMMON_TIMEZONES = [
  { value: "Asia/Kathmandu", offset: "UTC+05:45" },
  { value: "Asia/Kolkata", offset: "UTC+05:30" },
  { value: "Asia/Dhaka", offset: "UTC+06:00" },
  { value: "Asia/Yangon", offset: "UTC+06:30" },
  { value: "Asia/Bangkok", offset: "UTC+07:00" },
  { value: "Asia/Singapore", offset: "UTC+08:00" },
  { value: "Asia/Hong_Kong", offset: "UTC+08:00" },
  { value: "Asia/Tokyo", offset: "UTC+09:00" },
  { value: "Asia/Dubai", offset: "UTC+04:00" },
  { value: "Europe/London", offset: "UTC+00:00" },
  { value: "Europe/Paris", offset: "UTC+01:00" },
  { value: "Europe/Berlin", offset: "UTC+01:00" },
  { value: "America/New_York", offset: "UTC-05:00" },
  { value: "America/Chicago", offset: "UTC-06:00" },
  { value: "America/Denver", offset: "UTC-07:00" },
  { value: "America/Los_Angeles", offset: "UTC-08:00" },
  { value: "Australia/Sydney", offset: "UTC+10:00" },
  { value: "UTC", offset: "UTC+00:00" },
];

function localizeValidationError(message: string, isNe: boolean): string {
  if (!isNe) return message;
  const map: Record<string, string> = {
    "Year must be 1000 or later": "जन्म वर्ष १००० वा त्यसपछिको हुनुपर्छ।",
    "Year must be 2100 or earlier": "जन्म वर्ष २१०० वा त्यसअघिको हुनुपर्छ।",
    "Month must be 1–12": "महिना १ देखि १२ सम्म हुनुपर्छ।",
    "Day must be 1–31": "गते १ देखि ३१ सम्म हुनुपर्छ।",
    "Hour must be 0–23": "घण्टा ० देखि २३ सम्म हुनुपर्छ।",
    "Minute must be 0–59": "मिनेट ० देखि ५९ सम्म हुनुपर्छ।",
    "Latitude must be a valid number": "अक्षांश मान्य सङ्ख्या हुनुपर्छ।",
    "Latitude must be between -90° and 90°": "अक्षांश −९०° देखि ९०° बीच हुनुपर्छ।",
    "Longitude must be a valid number": "देशान्तर मान्य सङ्ख्या हुनुपर्छ।",
    "Longitude must be between -180° and 180°": "देशान्तर −१८०° देखि १८०° बीच हुनुपर्छ।",
    "Timezone is required": "समय क्षेत्र आवश्यक छ।",
    "Invalid birth parameters": "जन्म विवरण मान्य छैन। मिति, समय र स्थान जाँच्नुहोस्।",
  };
  if (message.startsWith("Invalid calendar date")) {
    return "छानिएको महिना र वर्षमा यो मिति मान्य छैन।";
  }
  if (message.startsWith("Invalid IANA timezone")) {
    return "समय क्षेत्र मान्य छैन। जस्तै: Asia/Kolkata।";
  }
  return map[message] || "जन्म विवरण मान्य छैन। मिति, समय र स्थान जाँच्नुहोस्।";
}

export const BirthForm: React.FC<Props> = ({ initialData, onSubmit, onLoadSample, onCancel, loading }) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const L = (en: string, ne: string) => (isNe ? ne : en);

  const initialPlace = placeFromBirthData(initialData);
  // Store values as editable strings so users can clear inputs without getting trapped on "0"
  const [year, setYear] = useState(String(initialData?.year ?? 2000));
  const [month, setMonth] = useState(String(initialData?.month ?? 1));
  const [day, setDay] = useState(String(initialData?.day ?? 1));
  const [hour, setHour] = useState(String(initialData?.hour ?? 12));
  const [minute, setMinute] = useState(String(initialData?.minute ?? 0));
  const [second, setSecond] = useState(String(initialData?.second ?? 0));

  // The place field starts empty unless a real chart's place is supplied.
  const [selectedPlace, setSelectedPlace] = useState<PlaceResult | null>(initialPlace);
  const [placeText, setPlaceText] = useState(initialPlace?.name ?? "");
  const [lat, setLat] = useState(initialPlace ? String(initialPlace.latitude) : "");
  const [lon, setLon] = useState(initialPlace ? String(initialPlace.longitude) : "");
  const [tz, setTz] = useState(initialPlace ? initialPlace.timezone : "");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualEdited, setManualEdited] = useState(false);
  const [birthTimeUnknown, setBirthTimeUnknown] = useState(initialData?.birth_time_known === false);
  const [tzInfo, setTzInfo] = useState<TimezoneOffsetInfo | null>(null);
  const [tzVerified, setTzVerified] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Three-step flow: 1 = date, 2 = time, 3 = place and settings.
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [maxStep, setMaxStep] = useState<1 | 2 | 3>(1);
  const [advancing, setAdvancing] = useState(false);

  const [ayanamsa, setAyanamsa] = useState(initialData?.ayanamsa || "jhora_lahiri");
  const [houseSystem, setHouseSystem] = useState(initialData?.house_system || "WholeSign");
  const [confidence, setConfidence] = useState<BirthTimeConfidence>(
    initialData?.birth_time_confidence || "exact"
  );
  const [conversionFailed, setConversionFailed] = useState(false);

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

  // Sync internal state when initialData prop changes (for example when a
  // saved chart loads after mount).
  useEffect(() => {
    if (!initialData) return;
    setYear(String(initialData.year));
    setMonth(String(initialData.month));
    setDay(String(initialData.day));
    setHour(String(initialData.hour));
    setMinute(String(initialData.minute));
    setSecond(String(initialData.second ?? 0));
    const nextPlace = placeFromBirthData(initialData);
    setSelectedPlace(nextPlace);
    setPlaceText(nextPlace?.name ?? "");
    setLat(nextPlace ? String(nextPlace.latitude) : "");
    setLon(nextPlace ? String(nextPlace.longitude) : "");
    setTz(nextPlace ? nextPlace.timezone : "");
    setManualOpen(false);
    setManualEdited(false);
    setTzVerified(false);
    setFormError(null);
    setBirthTimeUnknown(initialData.birth_time_known === false);
    if (initialData.ayanamsa) setAyanamsa(initialData.ayanamsa);
    if (initialData.house_system) setHouseSystem(initialData.house_system);
    if (initialData.birth_time_confidence) setConfidence(initialData.birth_time_confidence);
  }, [initialData]);

  // Auto-resolve timezone offset whenever date, time or timezone changes.
  useEffect(() => {
    setTzVerified(false);
    if (!tz || !isValidIanaTimeZone(tz)) {
      setTzInfo(null);
      return;
    }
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
          if (active) setTzInfo(info);
        })
        .catch(() => {
          if (active) setTzInfo(null);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [tz, year, month, day, hour, minute]);

  const handleUseNow = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    setYear(String(y));
    setMonth(String(m));
    setDay(String(d));
    setHour(String(now.getHours()));
    setMinute(String(now.getMinutes()));
    setSecond(String(now.getSeconds()));
    setConfidence("exact");
    setBirthTimeUnknown(false);
    setFormError(null);
    convertAdToBs(y, m, d).then((res) => {
      if (res) {
        setBsYear(String(res.year));
        setBsMonth(String(res.month));
        setBsDay(String(res.day));
      }
    });
  };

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
      setManualEdited(true);
      setFormError(null);
    }
  };
  const handleLonChange = (val: string) => {
    if (/^-?[0-9]*\.?[0-9]*$/.test(val)) {
      setLon(val);
      setManualEdited(true);
      setFormError(null);
    }
  };
  const handleTzChange = (val: string) => {
    setTz(val);
    setManualEdited(true);
    setTzVerified(false);
    setFormError(null);
  };

  const handlePlaceSelect = (place: PlaceResult | null) => {
    setSelectedPlace(place);
    setManualEdited(false);
    setFormError(null);
    if (place) {
      setPlaceText(place.name);
      setLat(String(place.latitude));
      setLon(String(place.longitude));
      setTz(place.timezone);
      setTzVerified(false);
    } else {
      setPlaceText("");
      setLat("");
      setLon("");
      setTz("");
      setTzInfo(null);
      setManualOpen(false);
    }
  };

  const goToStep = (target: 1 | 2 | 3) => {
    if (target > step || advancing || loading) return;
    setFormError(null);
    setStep(target);
  };

  const goBack = () => {
    if (advancing || loading) return;
    setFormError(null);
    setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3) : prev));
  };

  // Validate only the fields of the current step before moving forward.
  const goNext = async () => {
    if (advancing || loading) return;
    setFormError(null);

    if (step === 1) {
      if (calendarSystem === "bikram") {
        const by = parseInt(bsYear, 10);
        const bm = parseInt(bsMonth, 10);
        const bd = parseInt(bsDay, 10);
        if (isNaN(by) || isNaN(bm) || isNaN(bd) || by < 1970 || by > 2100 || bm < 1 || bm > 12 || bd < 1 || bd > 32) {
          setFormError(L(
            "Enter a valid Bikram Sambat date (BS 1970-2100).",
            "मान्य विक्रम संवत् मिति लेख्नुहोस् (वि.सं. १९७०–२१००)।"
          ));
          return;
        }
        setAdvancing(true);
        try {
          const ad = await convertBsToAd(by, bm, bd);
          if (!ad) {
            setFormError(L(
              "This Bikram Sambat date is not valid. Check the month and day.",
              "यो विक्रम संवत् मिति मान्य छैन। महिना र गते जाँच्नुहोस्।"
            ));
            return;
          }
          setYear(String(ad.year));
          setMonth(String(ad.month));
          setDay(String(ad.day));
        } finally {
          setAdvancing(false);
        }
      } else {
        const y = parseInt(year, 10);
        const m = parseInt(month, 10);
        const d = parseInt(day, 10);
        let dateError: string | null = null;
        if (isNaN(y) || y < 1000) dateError = "Year must be 1000 or later";
        else if (y > 2100) dateError = "Year must be 2100 or earlier";
        else if (isNaN(m) || m < 1 || m > 12) dateError = "Month must be 1–12";
        else if (isNaN(d) || d < 1 || d > 31) dateError = "Day must be 1–31";
        else {
          const probe = new Date(y, m - 1, d);
          if (probe.getFullYear() !== y || probe.getMonth() !== m - 1 || probe.getDate() !== d) {
            dateError = "Invalid calendar date";
          }
        }
        if (dateError) {
          setFormError(localizeValidationError(dateError, isNe));
          return;
        }
      }
      setMaxStep((prev) => (prev < 2 ? 2 : prev));
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!(birthTimeUnknown || confidence === "unknown")) {
        const h = hour.trim() === "" ? NaN : parseInt(hour, 10);
        const min = minute.trim() === "" ? NaN : parseInt(minute, 10);
        const s = second.trim() === "" ? 0 : parseInt(second, 10);
        if (isNaN(h) || h < 0 || h > 23) {
          setFormError(L("Enter the birth hour from 0 to 23.", "जन्म घण्टा ० देखि २३ सम्म लेख्नुहोस्।"));
          return;
        }
        if (isNaN(min) || min < 0 || min > 59) {
          setFormError(L("Enter the birth minute from 0 to 59.", "जन्म मिनेट ० देखि ५९ सम्म लेख्नुहोस्।"));
          return;
        }
        if (isNaN(s) || s < 0 || s > 59) {
          setFormError(L("Enter the birth second from 0 to 59.", "जन्म सेकेन्ड ० देखि ५९ सम्म लेख्नुहोस्।"));
          return;
        }
      }
      setMaxStep((prev) => (prev < 3 ? 3 : prev));
      setStep(3);
    }
  };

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

    const trimmedPlace = placeText.trim();
    if (!trimmedPlace) {
      setFormError(
        L(
          "Enter a birthplace or select one from the search list.",
          "जन्म स्थान लेख्नुहोस् वा खोज सूचीबाट छान्नुहोस्।"
        )
      );
      document.getElementById("birth-place-search")?.focus();
      return;
    }

    const locationConfirmed = Boolean(selectedPlace && !manualEdited) || manualEdited;
    if (!locationConfirmed) {
      setFormError(
        L(
          "Select a birthplace from the search list, or enter latitude, longitude and timezone manually.",
          "खोज सूचीबाट जन्म स्थान छान्नुहोस्, वा अक्षांश, देशान्तर र समय क्षेत्र आफैँ भर्नुहोस्।"
        )
      );
      return;
    }

    if (lat.trim() === "" || lon.trim() === "" || tz.trim() === "") {
      setFormError(
        L(
          "Enter latitude, longitude and timezone, or select a birthplace from the search list.",
          "अक्षांश, देशान्तर र समय क्षेत्र भर्नुहोस्, वा खोज सूचीबाट जन्म स्थान छान्नुहोस्।"
        )
      );
      setManualOpen(true);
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
        L(
          "Latitude and longitude must be valid (not 0, 0). Select another place or enter coordinates manually.",
          "अक्षांश र देशान्तर मान्य हुनुपर्छ (०, ० हुँदैन)। अर्को स्थान छान्नुहोस् वा आफैँ भर्नुहोस्।"
        )
      );
      setManualOpen(true);
      return;
    }

    if (!isValidIanaTimeZone(tz)) {
      setFormError(
        L(
          "Enter a valid IANA timezone, such as Asia/Kolkata.",
          "मान्य समय क्षेत्र लेख्नुहोस्, जस्तै: Asia/Kolkata।"
        )
      );
      setManualOpen(true);
      return;
    }

    const y = parseInt(currentY, 10);
    const m = parseInt(currentM, 10);
    const d = parseInt(currentD, 10);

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
      timezone: tz.trim(),
      place_name: trimmedPlace,
      ayanamsa,
      house_system: houseSystem,
      birth_time_known: !isUnknown,
      birth_time_confidence: isUnknown ? "unknown" : confidence,
    });

    if (!validation.success) {
      setFormError(localizeValidationError(validation.error, isNe));
      // If the failing field belongs to an earlier step, move the user there.
      if (/year|month|day|calendar date/i.test(validation.error)) {
        setStep(1);
      } else if (/hour|minute|second/i.test(validation.error)) {
        setStep(2);
      }
      return;
    }

    onSubmit(validation.data);
  };

  // Enter inside an earlier step moves to the next step instead of submitting.
  const handleFormSubmit = (e: React.FormEvent) => {
    if (step < 3) {
      e.preventDefault();
      void goNext();
      return;
    }
    void handleSubmit(e);
  };

  const ayanamsaLabel =
    ({
      jhora_lahiri: "JHora Lahiri",
      lahiri: "True Lahiri",
      raman: "B.V. Raman",
      krishnamurti: "KP (Krishnamurti)",
      tropical: "Sayana (Tropical)",
    } as Record<string, string>)[ayanamsa] || ayanamsa;

  const houseSystemLabel =
    houseSystem === "WholeSign"
      ? L("Whole Sign", "पूर्ण राशि")
      : houseSystem === "Equal"
        ? L("Equal House", "समान भाव")
        : houseSystem === "Placidus"
          ? "Placidus"
          : HOUSE_SYSTEM_LABELS[houseSystem] || houseSystem;
  const confidenceLabels: Record<BirthTimeConfidence, string> = {
    exact: L("Exact", "ठ्याक्कै"),
    approximate: L("Approx.", "अनुमानित"),
    unknown: L("Unknown", "अज्ञात"),
  };

  const latitudeNum = Number(lat);
  const longitudeNum = Number(lon);
  const hasManualCoords = lat.trim() !== "" && lon.trim() !== "" && tz.trim() !== "";
  const showSelectedPlace =
    (Boolean(selectedPlace) && !manualEdited) || (manualEdited && hasManualCoords);
  const tzCheckYear = parseInt(year, 10);
  const hist = tz && isValidIanaTimeZone(tz)
    ? checkHistoricalTzWarning(
        Number.isNaN(tzCheckYear) ? 2000 : tzCheckYear,
        parseInt(month, 10) || 1,
        tz,
        tzInfo?.is_dst,
      )
    : { shouldVerify: false, reason: "" };

  const edgeWarning = (() => {
    const raw = detectCalendarEdgeWarning({
      calendarSystem,
      adYear: parseInt(year, 10) || 0,
      adMonth: parseInt(month, 10) || 0,
      adDay: parseInt(day, 10) || 0,
      bsYear: parseInt(bsYear, 10) || 0,
      bsMonth: parseInt(bsMonth, 10) || 0,
      bsDay: parseInt(bsDay, 10) || 0,
      conversionFailed,
    });
    if (!raw || !isNe) return raw;
    if (raw.startsWith("BS/AD mapping")) {
      return "यो मितिको वि.सं./ई.सं. रूपान्तरण उपलब्ध छैन: महिनाको दिन (२९–३२) वा वर्ष (वि.सं. १९७०–२१००) जाँच्नुहोस्।";
    }
    if (raw.startsWith("Bikram Sambat table")) {
      return "वि.सं. तालिका १९७०–२१०० का लागि प्रमाणित छ; यस बाहेकका मिति अनुमानित हुन सक्छन्।";
    }
    if (raw.startsWith("Day 31")) {
      return "३१–३२ गतेको सीमा मिति: केही वि.सं. महिनामा मात्र ३१ वा ३२ दिन हुन्छन्। ई.सं. रूपान्तरण मिलाएर जाँच्नुहोस्।";
    }
    if (raw.startsWith("Leap day")) {
      return "फेब्रुअरी २९ (अधिक वर्ष): वि.सं. मिति ध्यानपूर्वक जाँच्नुहोस्।";
    }
    if (raw.includes("is not a leap year")) {
      return `${num(year)} अधिक वर्ष होइन: फेब्रुअरी २९ मान्य छैन।`;
    }
    return raw;
  })();

  return (
    <form onSubmit={handleFormSubmit} className="card birth-form-card" noValidate>
      <div className="birth-form-head">
        <h3>{t.birthForm.title}</h3>
        <button
          type="button"
          onClick={handleUseNow}
          className="chip birth-now-btn"
          title={L("Set the birth date and time to now", "जन्म मिति र समय अहिलेको राख्नुहोस्")}
          aria-label={L("Use current date and time", "अहिलेको मिति र समय राख्नुहोस्")}
        >
          <Clock size={13} aria-hidden="true" />
          <span>{t.birthForm.useCurrentTime}</span>
        </button>
      </div>

      {/* Step indicator: date -> time -> place */}
      <ol className="birth-stepper" aria-label={L("Birth details steps", "जन्म विवरणका चरणहरू")}>
        {([
          { id: 1 as const, label: L("Date", "मिति") },
          { id: 2 as const, label: L("Time", "समय") },
          { id: 3 as const, label: L("Place", "स्थान") },
        ]).map(({ id, label }) => {
          const done = id < step;
          const active = id === step;
          return (
            <li key={id} className={`birth-stepper-item${active ? " is-active" : ""}${done ? " is-done" : ""}`}>
              <button
                type="button"
                onClick={() => goToStep(id)}
                disabled={id > maxStep || id > step}
                aria-current={active ? "step" : undefined}
                aria-label={L(`Step ${id} of 3: ${label}`, `चरण ${num(id)} / ३: ${label}`)}
                className="birth-stepper-btn"
              >
                <span className="birth-stepper-num" aria-hidden="true">
                  {done ? <Check size={13} /> : num(id)}
                </span>
                <span className="birth-stepper-label">
                  <span className="birth-stepper-kicker">{L("Step", "चरण")} {num(id)}</span>
                  <span className="birth-stepper-text">{label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {formError && (
        <div
          role="alert"
          style={{
            marginBottom: "var(--space-2)",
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

      <div className="birth-form-grid birth-form-step">
        {step === 1 && (
        <div className="birth-step-panel">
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
                aria-pressed={calendarSystem === "gregorian"}
                style={{ fontSize: "12px", padding: "2px 8px", height: "auto", lineHeight: "18px" }}
              >
                {L("AD", "ई.सं.")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalendarSystemState("bikram");
                  setCalendarSystem("bikram");
                  window.dispatchEvent(new CustomEvent("calendarSystemChanged", { detail: "bikram" }));
                }}
                className={`chip${calendarSystem === "bikram" ? " active" : ""}`}
                aria-pressed={calendarSystem === "bikram"}
                style={{ fontSize: "12px", padding: "2px 8px", height: "auto", lineHeight: "18px" }}
              >
                {L("BS", "वि.सं.")}
              </button>
            </div>
          </div>

          {calendarSystem === "gregorian" ? (
            <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: "var(--space-1)" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>{L("YYYY", "वर्ष")}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={year}
                  onChange={(e) => handleYearChange(e.target.value)}
                  onBlur={handleYearBlur}
                  placeholder="YYYY"
                  aria-label={L("Birth year", "जन्म वर्ष")}
                  className="tabular-nums"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  required
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>{L("MM", "महिना")}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={month}
                  onChange={(e) => handleMonthChange(e.target.value)}
                  onBlur={handleMonthBlur}
                  placeholder="MM"
                  aria-label={L("Birth month", "जन्म महिना")}
                  className="tabular-nums"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  required
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>{L("DD", "गते")}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={day}
                  onChange={(e) => handleDayChange(e.target.value)}
                  onBlur={handleDayBlur}
                  placeholder="DD"
                  aria-label={L("Birth day", "जन्म गते")}
                  className="tabular-nums"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  required
                />
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 2fr 1fr", gap: "var(--space-1)" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>{L("YYYY", "वर्ष")}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={bsYear}
                  onChange={(e) => handleBsYearChange(e.target.value)}
                  onBlur={handleBsYearBlur}
                  placeholder="YYYY"
                  aria-label={L("Bikram Sambat birth year", "विक्रम संवत् जन्म वर्ष")}
                  className="tabular-nums"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  required
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>{L("MM", "महिना")}</span>
                <select
                  value={bsMonth}
                  onChange={(e) => handleBsMonthChange(e.target.value)}
                  style={{ padding: "var(--space-2)", background: "var(--surface-raised)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", color: "var(--text-high)", fontSize: "var(--type-body)" }}
                  aria-label={L("Bikram Sambat birth month", "विक्रम संवत् जन्म महिना")}
                >
                  {NEPALI_MONTHS.map((m) => (
                    <option key={m.index} value={String(m.index)}>
                      {m.index < 10 ? `0${m.index}` : m.index} - {isNe ? `${m.name_ne} (${m.name_en})` : m.name_en}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>{L("DD", "गते")}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={bsDay}
                  onChange={(e) => handleBsDayChange(e.target.value)}
                  onBlur={handleBsDayBlur}
                  placeholder="DD"
                  aria-label={L("Bikram Sambat birth day", "विक्रम संवत् जन्म गते")}
                  className="tabular-nums"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  required
                />
              </div>
            </div>
          )}

          {/* Dual Calendar Conversion Preview + Edge/Leap Warning */}
          {(() => {
            const adFormatted = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")} ${L("AD", "ई.सं.")}`;
            const bsFormatted = isNe
              ? bsDateInfo?.formatted_ne || bsDateInfo?.formatted || `${bsYear}-${String(bsMonth).padStart(2, "0")}-${String(bsDay).padStart(2, "0")} वि.सं.`
              : bsDateInfo?.formatted || `${bsYear}-${String(bsMonth).padStart(2, "0")}-${String(bsDay).padStart(2, "0")} BS`;

            return (
              <div style={{ marginTop: "var(--space-1)", display: "flex", flexDirection: "column", gap: "4px" }}>
                <div style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "flex", alignItems: "center", gap: "var(--space-1)" }}>
                  {calendarSystem === "bikram" ? (
                    <span className="tabular-nums">
                      {bsYear}-{String(bsMonth).padStart(2, "0")}-{String(bsDay).padStart(2, "0")} {L("BS", "वि.सं.")} →{" "}
                      <strong style={{ color: "var(--gold-bright)" }}>{adFormatted}</strong>
                    </span>
                  ) : (
                    bsDateInfo && (
                      <span className="tabular-nums">
                        {adFormatted} →{" "}
                        <strong style={{ color: "var(--gold-bright)" }}>{bsFormatted}</strong>
                      </span>
                    )
                  )}
                </div>
                {edgeWarning && (
                  <div
                    role="alert"
                    style={{
                      fontSize: "11px",
                      color: "var(--amber)",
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
        </div>
        )}

        {step === 2 && (
        <div className="birth-step-panel">
        {/* Time */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--space-1)", gap: "8px", flexWrap: "wrap" }}>
            <label style={{ fontSize: "var(--type-label)", color: "var(--text-mid)", display: "flex", alignItems: "center", gap: "var(--space-1)", margin: 0 }}>
              <Clock size={13} aria-hidden="true" /> {t.birthForm.tob}
            </label>
            <div
              role="group"
              aria-label={L("Birth time confidence", "जन्म समयको निश्चितता")}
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
                    style={{ fontSize: "11px", padding: "1px 7px", height: "auto", lineHeight: "18px" }}
                    aria-pressed={active}
                    title={
                      level === "exact"
                        ? L("Birth time is exact", "जन्म समय ठ्याक्कै थाहा छ")
                        : level === "approximate"
                          ? L("Birth time is approximate", "जन्म समय अनुमानित हो")
                          : L("Birth time is unknown; 12:00 noon is used", "जन्म समय अज्ञात छ; दिउँसो १२:०० प्रयोग हुन्छ")
                    }
                  >
                    {confidenceLabels[level]}
                  </button>
                );
              })}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "var(--space-1)" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>{L("HH", "घण्टा")}</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={(birthTimeUnknown || confidence === "unknown") ? "12" : hour}
                onChange={(e) => handleHourChange(e.target.value)}
                onBlur={handleHourBlur}
                placeholder="HH"
                aria-label={L("Birth hour", "जन्म घण्टा")}
                className="tabular-nums"
                style={{ fontVariantNumeric: "tabular-nums" }}
                disabled={birthTimeUnknown || confidence === "unknown"}
                required={!birthTimeUnknown && confidence !== "unknown"}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>{L("MM", "मिनेट")}</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={(birthTimeUnknown || confidence === "unknown") ? "00" : minute}
                onChange={(e) => handleMinuteChange(e.target.value)}
                onBlur={handleMinuteBlur}
                placeholder="MM"
                aria-label={L("Birth minute", "जन्म मिनेट")}
                className="tabular-nums"
                style={{ fontVariantNumeric: "tabular-nums" }}
                disabled={birthTimeUnknown || confidence === "unknown"}
                required={!birthTimeUnknown && confidence !== "unknown"}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-low)" }}>{L("SS", "सेकेन्ड")}</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={(birthTimeUnknown || confidence === "unknown") ? "00" : second}
                onChange={(e) => handleSecondChange(e.target.value)}
                onBlur={handleSecondBlur}
                placeholder="SS"
                aria-label={L("Birth second", "जन्म सेकेन्ड")}
                className="tabular-nums"
                style={{ fontVariantNumeric: "tabular-nums" }}
                disabled={birthTimeUnknown || confidence === "unknown"}
              />
            </div>
          </div>
          <label className="birth-unknown-toggle" htmlFor="birth-time-unknown">
            <input
              id="birth-time-unknown"
              type="checkbox"
              checked={birthTimeUnknown || confidence === "unknown"}
              onChange={(e) => {
                const checked = e.target.checked;
                setConfidence(checked ? "unknown" : confidence === "unknown" ? "exact" : confidence);
                handleUnknownTimeToggle(checked);
                setFormError(null);
              }}
            />
            <span>{L("I do not know my birth time", "मलाई मेरो जन्म समय थाहा छैन")}</span>
          </label>
          {(birthTimeUnknown || confidence === "unknown") && (
            <p
              role="status"
              style={{
                marginTop: "var(--space-1-5)",
                fontSize: "var(--type-micro)",
                lineHeight: 1.45,
                color: "var(--gold-bright)",
                margin: "6px 0 0",
              }}
            >
              {L(
                "12:00 noon is used as a neutral time. Your Moon sign, Nakshatra and Dasha stay reliable, but the Lagna and house positions may shift. Check them carefully.",
                "दिउँसो १२:०० बजे तटस्थ समय प्रयोग गरिन्छ। चन्द्र राशि, नक्षत्र र दशा भरपर्दा रहन्छन्, तर लग्न र भाव सर्न सक्छन्: कृपया ध्यान दिएर जाँच्नुहोस्।"
              )}
            </p>
          )}
        </div>
        </div>
        )}

        {step === 3 && (
        <div className="birth-field-place birth-step-panel">
        {/* Place search */}
          <PlacePicker
            inputId="birth-place-search"
            value={selectedPlace}
            onChange={handlePlaceSelect}
            onQueryChange={setPlaceText}
            label={t.birthForm.place}
            placeholder={t.birthForm.placeSearchPlaceholder}
            lang={lang}
            showSummary={false}
            error={formError}
          />
        </div>
        )}
      </div>

      {step === 3 && (
      <>
      {/* Verified birthplace summary / unresolved hint */}
      <div className="birth-place-panel">
        {showSelectedPlace ? (
          <div className="birth-place-summary" role="status" aria-live="polite">
            <div className="birth-place-summary-main">
              <div className="birth-place-summary-title">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>
                  {manualEdited
                    ? L("Birthplace and coordinates entered manually", "जन्म स्थान र निर्देशांक आफैँ भरिएको")
                    : L("Selected birthplace", "छानिएको जन्म स्थान")}
                </span>
              </div>
              <strong className="birth-place-name">{placeText.trim()}</strong>
              <div className="birth-place-meta">
                <span className="tabular-nums">
                  {Number.isFinite(latitudeNum) && Number.isFinite(longitudeNum)
                    ? formatCoordinates(latitudeNum, longitudeNum)
                    : L("Coordinates not set", "निर्देशांक भरिएको छैन")}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{tz || L("Timezone not set", "समय क्षेत्र भरिएको छैन")}</span>
                {tzInfo && (
                  <span className={`badge ${tzInfo.is_dst ? "badge-amber" : "badge-cyan"} tabular-nums`} style={{ fontSize: "0.74rem" }}>
                    UTC{tzInfo.utc_offset_str}
                    {/[A-Za-z]/.test(tzInfo.tz_abbreviation) ? ` · ${tzInfo.tz_abbreviation}` : ""}
                    {tzInfo.is_dst ? " (DST)" : ""}
                  </span>
                )}
                {hist.shouldVerify && (
                  tzVerified ? (
                    <span className="badge badge-emerald" style={{ fontSize: "0.72rem", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                      <ShieldCheck size={12} aria-hidden="true" />
                      {L("Offset verified", "समयान्तर जाँचिएको")}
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
                        color: "var(--amber)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <AlertTriangle size={11} aria-hidden="true" />
                      {L("Verify historical offset", "ऐतिहासिक समयान्तर जाँच्नुहोस्")}
                    </button>
                  )
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setManualOpen((v) => !v)}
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
              aria-expanded={manualOpen}
              aria-controls="birth-manual-coords"
            >
              <Sliders size={12} aria-hidden="true" />
              {manualOpen
                ? L("Hide coordinates and timezone", "अक्षांश, देशान्तर र समय क्षेत्र लुकाउनुहोस्")
                : L("Edit coordinates and timezone", "अक्षांश, देशान्तर र समय क्षेत्र सम्पादन")}
            </button>
          </div>
        ) : placeText.trim() ? (
          <div className="birth-place-hint is-warning" role="status">
            <AlertTriangle size={14} aria-hidden="true" />
            <span>
              {L(
                "Select a birthplace from the search list, or edit coordinates and timezone manually.",
                "खोज सूचीबाट जन्म स्थान छान्नुहोस्, वा अक्षांश, देशान्तर र समय क्षेत्र आफैँ सम्पादन गर्नुहोस्।"
              )}
            </span>
            <button
              type="button"
              onClick={() => setManualOpen((v) => !v)}
              className="btn-ghost"
              aria-expanded={manualOpen}
              aria-controls="birth-manual-coords"
              style={{ fontSize: "0.78rem", padding: "4px 8px", color: "var(--gold-vivid)", display: "inline-flex", alignItems: "center", gap: "4px" }}
            >
              <Sliders size={12} aria-hidden="true" />
              {manualOpen
                ? L("Hide coordinates and timezone", "अक्षांश, देशान्तर र समय क्षेत्र लुकाउनुहोस्")
                : L("Edit manually", "आफैँ भर्नुहोस्")}
            </button>
          </div>
        ) : (
          <div className="birth-place-hint" role="status">
            <MapPin size={14} aria-hidden="true" />
            <span>
              {L(
                "No birthplace selected. Search for a city or town and pick a result.",
                "अझै जन्म स्थान छानिएको छैन। सहर वा बस्ती खोजेर नतिजा छान्नुहोस्।"
              )}
            </span>
          </div>
        )}
      </div>

      {/* Manual Coordinates & Timezone Drawer */}
      {manualOpen && (
        <div
          id="birth-manual-coords"
          style={{
            marginTop: "var(--space-1)",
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
            <label htmlFor="birth-latitude" style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "block", marginBottom: "4px", fontWeight: 600 }}>
              {L("Latitude (decimal degrees)", "अक्षांश (दशमलव अंश)")}
            </label>
            <input
              id="birth-latitude"
              type="text"
              inputMode="decimal"
              value={lat}
              onChange={(e) => handleLatChange(e.target.value)}
              placeholder={L("Decimal degrees", "दशमलव अंश")}
              style={{ width: "100%" }}
            />
          </div>

          <div>
            <label htmlFor="birth-longitude" style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "block", marginBottom: "4px", fontWeight: 600 }}>
              {L("Longitude (decimal degrees)", "देशान्तर (दशमलव अंश)")}
            </label>
            <input
              id="birth-longitude"
              type="text"
              inputMode="decimal"
              value={lon}
              onChange={(e) => handleLonChange(e.target.value)}
              placeholder={L("Decimal degrees", "दशमलव अंश")}
              style={{ width: "100%" }}
            />
          </div>

          <div>
            <label htmlFor="birth-timezone-preset" style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "block", marginBottom: "4px", fontWeight: 600 }}>
              {L("Timezone", "समय क्षेत्र")}
            </label>
            <select
              id="birth-timezone-preset"
              value={COMMON_TIMEZONES.some((item) => item.value === tz) ? tz : tz ? "custom" : ""}
              onChange={(e) => {
                if (e.target.value && e.target.value !== "custom") {
                  handleTzChange(e.target.value);
                }
              }}
              style={{ width: "100%" }}
            >
              <option value="" disabled>
                {L("Select a timezone", "समय क्षेत्र छान्नुहोस्")}
              </option>
              {COMMON_TIMEZONES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.value} ({item.offset})
                </option>
              ))}
              {tz && !COMMON_TIMEZONES.some((item) => item.value === tz) && (
                <option value="custom">{L("Custom", "अनुकूल")}: {tz}</option>
              )}
            </select>
          </div>

          <div>
            <label htmlFor="birth-timezone-custom" style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "block", marginBottom: "4px", fontWeight: 600 }}>
              {L("Or type an IANA timezone", "वा IANA समय क्षेत्र लेख्नुहोस्")}
            </label>
            <input
              id="birth-timezone-custom"
              type="text"
              value={tz}
              onChange={(e) => handleTzChange(e.target.value)}
              placeholder={L("e.g. Asia/Kolkata", "जस्तै: Asia/Kolkata")}
              style={{ width: "100%", fontFamily: "var(--font-mono)" }}
            />
          </div>
        </div>
      )}

        <details className="birth-advanced">
          <summary>
            <span className="birth-advanced-label">
              <Settings size={14} aria-hidden="true" />
              {L("Calculation settings", "गणना सेटिङ")}
            </span>
            <span className="birth-advanced-current">
              {ayanamsaLabel} · {houseSystemLabel}
            </span>
          </summary>
          <div className="birth-advanced-body">
            <label htmlFor="birth-ayanamsa">{L("Ayanamsa", "अयनांश")}</label>
            <select
              id="birth-ayanamsa"
              value={ayanamsa}
              onChange={(e) => setAyanamsa(e.target.value)}
              aria-label={L("Ayanamsa calculation system", "अयनांश गणना प्रणाली")}
            >
              <option value="jhora_lahiri">JHora Lahiri (Calibrated)</option>
              <option value="lahiri">True Lahiri (Chitrapaksha)</option>
              <option value="raman">B.V. Raman</option>
              <option value="krishnamurti">KP (Krishnamurti)</option>
              <option value="tropical">{L("Sayana (Tropical)", "सायन (उष्णकटिबन्धीय)")}</option>
            </select>
            <label htmlFor="birth-house-system">{L("House system", "भाव प्रणाली")}</label>
            <select
              id="birth-house-system"
              value={houseSystem}
              onChange={(e) => setHouseSystem(e.target.value)}
              aria-label={L("House division system", "भाव विभाजन प्रणाली")}
            >
              <option value="WholeSign">{L("Whole Sign (default)", "पूर्ण राशि (मानक)")}</option>
              <option value="Placidus">Placidus</option>
              <option value="Equal">{L("Equal House", "समान भाव")}</option>
            </select>
          </div>
        </details>
      </>
      )}

      <div className="birth-form-actions">
        <div className="birth-form-buttons">
          {step > 1 && (
            <button
              type="button"
              onClick={goBack}
              disabled={loading || advancing}
              className="btn-ghost birth-back-btn"
            >
              <ChevronLeft size={15} aria-hidden="true" />
              {L("Back", "पछाडि")}
            </button>
          )}
          {onLoadSample && (
            <button
              type="button"
              disabled={loading}
              onClick={onLoadSample}
              className="btn-secondary"
              title={L("Cast the built-in sample chart", "निर्मित नमूना कुण्डली गणना गर्नुहोस्")}
            >
              {L("Cast sample chart", "नमूना कुण्डली गणना गर्नुहोस्")}
            </button>
          )}
          {onCancel && (
            <button type="button" onClick={onCancel} className="btn-ghost">
              {L("Cancel", "रद्द गर्नुहोस्")}
            </button>
          )}
          <span className="birth-form-buttons-spacer" aria-hidden="true" />
          {step < 3 ? (
            <button
              type="button"
              onClick={() => { void goNext(); }}
              disabled={loading || advancing}
              className="btn-primary birth-next-btn"
            >
              {advancing ? t.common.calculating : L("Next", "अर्को")}
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              aria-label={L("Cast birth chart", "जन्म कुण्डली गणना गर्नुहोस्")}
            >
              <Compass size={16} aria-hidden="true" />
              {loading ? t.common.calculating : t.birthForm.calculateBtn}
            </button>
          )}
        </div>
      </div>
    </form>
  );
};
