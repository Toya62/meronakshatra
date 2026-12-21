"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { MapPin, Search, X } from "lucide-react";
import type { PlaceResult } from "@/lib/types";
import { searchPlaces } from "@/lib/api";
import { formatCoordinates } from "@/lib/place";

type SearchStatus = "idle" | "searching" | "done" | "empty" | "error";

const RECENT_PLACES_KEY = "nakshatra_recent_places";
const MAX_RECENT_PLACES = 5;
const SLOW_SEARCH_MS = 6000;

function isValidPlace(value: unknown): value is PlaceResult {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.name === "string" &&
    p.name.trim().length > 0 &&
    typeof p.latitude === "number" &&
    Number.isFinite(p.latitude) &&
    typeof p.longitude === "number" &&
    Number.isFinite(p.longitude) &&
    typeof p.timezone === "string" &&
    p.timezone.trim().length > 0
  );
}

function readRecentPlaces(): PlaceResult[] {
  try {
    const raw = localStorage.getItem(RECENT_PLACES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidPlace).slice(0, MAX_RECENT_PLACES);
  } catch {
    return [];
  }
}

function samePlace(a: PlaceResult, b: PlaceResult): boolean {
  return (
    a.name === b.name &&
    Math.abs(a.latitude - b.latitude) < 1e-6 &&
    Math.abs(a.longitude - b.longitude) < 1e-6 &&
    a.timezone === b.timezone
  );
}

interface Props {
  value: PlaceResult | null;
  onChange: (place: PlaceResult | null) => void;
  /** Called with the raw text in the box, including unselected text. */
  onQueryChange?: (query: string) => void;
  label: string;
  placeholder: string;
  lang: "en" | "ne";
  inputId?: string;
  compact?: boolean;
  /** Hide the selected-place summary when the parent renders its own. */
  showSummary?: boolean;
  error?: string | null;
}

/**
 * Single place search field with autocomplete. It starts empty, never
 * preselects a city, and shows the full name, coordinates and timezone of the
 * selected place so the user can verify it before casting.
 */
export const PlacePicker: React.FC<Props> = ({
  value,
  onChange,
  onQueryChange,
  label,
  placeholder,
  lang,
  inputId,
  compact = false,
  showSummary = true,
  error,
}) => {
  const isNe = lang === "ne";
  const [query, setQuery] = useState(value?.name ?? "");
  const [suggestions, setSuggestions] = useState<PlaceResult[]>([]);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [slow, setSlow] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentPlaces, setRecentPlaces] = useState<PlaceResult[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);
  const lastQueryRef = useRef("");
  const lastValueRef = useRef<PlaceResult | null>(value);
  const listId = useId();
  const generatedId = useId();
  const fieldId = inputId || `place-search-${generatedId.replace(/:/g, "")}`;

  useEffect(() => {
    setRecentPlaces(readRecentPlaces());
  }, []);

  // Reflect an externally supplied place (for example a saved chart) in the
  // input, and clear the text when the parent clears a previously set place.
  useEffect(() => {
    if (value) {
      lastValueRef.current = value;
      setQuery(value.name);
    } else if (lastValueRef.current) {
      lastValueRef.current = null;
      setQuery("");
    }
  }, [value]);

  useEffect(() => {
    const onDocMouseDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    };
  }, []);

  const clearSearchTimers = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (slowTimerRef.current) {
      clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }
  }, []);

  const rememberPlace = useCallback((place: PlaceResult) => {
    setRecentPlaces((prev) => {
      const next = [place, ...prev.filter((item) => !samePlace(item, place))].slice(0, MAX_RECENT_PLACES);
      try {
        localStorage.setItem(RECENT_PLACES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const removeRecentPlace = (place: PlaceResult) => {
    setRecentPlaces((prev) => {
      const next = prev.filter((item) => !samePlace(item, place));
      try {
        if (next.length === 0) localStorage.removeItem(RECENT_PLACES_KEY);
        else localStorage.setItem(RECENT_PLACES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearRecentPlaces = () => {
    setRecentPlaces([]);
    try {
      localStorage.removeItem(RECENT_PLACES_KEY);
    } catch {}
    inputRef.current?.focus();
  };

  const scheduleSearch = useCallback(
    (trimmed: string, delayMs: number) => {
      clearSearchTimers();
      const seq = ++seqRef.current;
      lastQueryRef.current = trimmed;
      setStatus("searching");
      setSlow(false);
      setOpen(true);
      setActiveIndex(-1);
      slowTimerRef.current = setTimeout(() => {
        if (seq === seqRef.current) setSlow(true);
      }, SLOW_SEARCH_MS);
      timerRef.current = setTimeout(async () => {
        try {
          const results = await searchPlaces(trimmed, 6);
          if (seq !== seqRef.current) return;
          setSuggestions(results);
          setStatus(results.length > 0 ? "done" : "empty");
          setOpen(true);
        } catch {
          if (seq !== seqRef.current) return;
          setSuggestions([]);
          setStatus("error");
          setOpen(true);
        } finally {
          if (seq === seqRef.current) {
            setSlow(false);
            if (slowTimerRef.current) {
              clearTimeout(slowTimerRef.current);
              slowTimerRef.current = null;
            }
          }
        }
      }, delayMs);
    },
    [clearSearchTimers]
  );

  const retrySearch = () => {
    const trimmed = (lastQueryRef.current || query).trim();
    if (trimmed.length < 2) return;
    scheduleSearch(trimmed, 0);
  };

  const updateQuery = (next: string) => {
    setQuery(next);
    onQueryChange?.(next);
    clearSearchTimers();
    setSlow(false);
    const trimmed = next.trim();
    if (trimmed.length < 2) {
      seqRef.current += 1;
      setSuggestions([]);
      setStatus("idle");
      setActiveIndex(-1);
      setOpen(recentPlaces.length > 0);
      return;
    }
    scheduleSearch(trimmed, 220);
  };

  const handleInput = (next: string) => {
    // Any edit after a selection makes the place unresolved until the user
    // picks a suggestion again.
    lastValueRef.current = null;
    if (value) onChange(null);
    updateQuery(next);
  };

  const handleClear = () => {
    clearSearchTimers();
    seqRef.current += 1;
    lastValueRef.current = null;
    setQuery("");
    onQueryChange?.("");
    onChange(null);
    setSuggestions([]);
    setStatus("idle");
    setSlow(false);
    setOpen(recentPlaces.length > 0);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const selectPlace = (place: PlaceResult) => {
    clearSearchTimers();
    seqRef.current += 1;
    lastValueRef.current = place;
    setQuery(place.name);
    onQueryChange?.(place.name);
    onChange(place);
    rememberPlace(place);
    setSuggestions([]);
    setStatus("idle");
    setSlow(false);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (event.key === "ArrowDown") {
      if (!open && suggestions.length > 0) {
        setOpen(true);
        return;
      }
      if (suggestions.length > 0) {
        event.preventDefault();
        setActiveIndex((idx) => (idx + 1) % suggestions.length);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      if (suggestions.length > 0) {
        event.preventDefault();
        setActiveIndex((idx) => (idx <= 0 ? suggestions.length - 1 : idx - 1));
      }
      return;
    }
    if (event.key === "Enter" && open && activeIndex >= 0 && suggestions[activeIndex]) {
      event.preventDefault();
      selectPlace(suggestions[activeIndex]);
    }
  };

  const queryReady = query.trim().length >= 2;
  const showRecentMenu = open && !queryReady && recentPlaces.length > 0;
  const showSearchMenu = open && queryReady;
  const showMenu = showSearchMenu || showRecentMenu;
  const activeOptionId =
    showSearchMenu && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined;

  return (
    <div className={`place-picker${compact ? " is-compact" : ""}`} ref={rootRef}>
      <label className="place-picker-label" htmlFor={fieldId}>
        <MapPin size={13} aria-hidden="true" />
        {label}
      </label>
      <div className="place-picker-input-wrap">
        <Search size={15} className="place-picker-search-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          id={fieldId}
          type="text"
          role="combobox"
          aria-expanded={showMenu}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-busy={status === "searching"}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => handleInput(event.target.value)}
          onFocus={() => {
            if (suggestions.length > 0 || status === "error") setOpen(true);
            else if (!queryReady && recentPlaces.length > 0) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="place-picker-input"
        />
        {status === "searching" && (
          <span className="place-picker-spinner" aria-hidden="true" />
        )}
        {query ? (
          <button
            type="button"
            onClick={handleClear}
            className="place-picker-clear"
            aria-label={isNe ? "स्थान खोज खाली गर्नुहोस्" : "Clear place search"}
            title={isNe ? "स्थान खोज खाली गर्नुहोस्" : "Clear place search"}
          >
            <X size={14} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {showMenu && (
        <div
          className="place-picker-menu"
          id={listId}
          role={showSearchMenu ? "listbox" : "group"}
          aria-label={isNe ? "स्थान सुझावहरू" : "Place suggestions"}
          aria-busy={status === "searching"}
        >
          {showRecentMenu && (
            <div className="place-picker-recent">
              <div className="place-picker-recent-head">
                <span>{isNe ? "हालै छानिएका स्थानहरू" : "Recent places"}</span>
                <button
                  type="button"
                  onClick={clearRecentPlaces}
                  className="place-picker-recent-clear"
                >
                  {isNe ? "सबै हटाउनुहोस्" : "Clear all"}
                </button>
              </div>
              {recentPlaces.map((place) => (
                <div
                  key={`${place.name}-${place.latitude}-${place.longitude}`}
                  className="place-picker-recent-row"
                >
                  <button
                    type="button"
                    className="place-picker-option place-picker-recent-option"
                    onClick={() => selectPlace(place)}
                  >
                    <span className="place-picker-option-name">{place.name}</span>
                    <span className="place-picker-option-meta">
                      {formatCoordinates(place.latitude, place.longitude)} · {place.timezone}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="place-picker-recent-remove"
                    onClick={() => removeRecentPlace(place)}
                    aria-label={
                      isNe
                        ? `${place.name} हालैका स्थानबाट हटाउनुहोस्`
                        : `Remove ${place.name} from recent places`
                    }
                    title={isNe ? "हटाउनुहोस्" : "Remove"}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {showSearchMenu && status === "searching" && (
            <div className="place-picker-status place-picker-status-loading" role="status">
              <span className="place-picker-spinner place-picker-spinner-inline" aria-hidden="true" />
              <span>
                {slow
                  ? isNe
                    ? "स्थान खोज सामान्यभन्दा ढिलो भइरहेको छ..."
                    : "Place search is taking longer than usual..."
                  : isNe
                    ? "स्थान खोजिँदैछ..."
                    : "Searching places..."}
              </span>
              {slow && (
                <button type="button" onClick={retrySearch} className="place-picker-retry">
                  {isNe ? "फेरि प्रयास गर्नुहोस्" : "Try again"}
                </button>
              )}
            </div>
          )}
          {showSearchMenu && status === "empty" && (
            <div className="place-picker-status" role="status">
              {isNe
                ? "यो नामको स्थान भेटिएन। हिज्जे जाँच्नुहोस् वा अक्षांश/देशान्तर आफैँ भर्नुहोस्।"
                : "No place found. Check the spelling, or enter coordinates manually."}
            </div>
          )}
          {showSearchMenu && status === "error" && (
            <div className="place-picker-status is-error" role="alert">
              <span>
                {isNe
                  ? "स्थान खोज उपलब्ध छैन। सम्पर्क जाँच्नुहोस् वा अक्षांश/देशान्तर आफैँ भर्नुहोस्।"
                  : "Place search is unavailable. Check your connection, or enter coordinates manually."}
              </span>
              <button type="button" onClick={retrySearch} className="place-picker-retry">
                {isNe ? "फेरि प्रयास गर्नुहोस्" : "Try again"}
              </button>
            </div>
          )}
          {showSearchMenu &&
            status === "done" &&
            suggestions.map((place, index) => (
              <button
                key={`${place.name}-${place.latitude}-${place.longitude}-${index}`}
                id={`${listId}-option-${index}`}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                className={`place-picker-option${index === activeIndex ? " is-active" : ""}`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectPlace(place)}
              >
                <span className="place-picker-option-name">{place.name}</span>
                <span className="place-picker-option-meta">
                  {formatCoordinates(place.latitude, place.longitude)} · {place.timezone}
                </span>
              </button>
            ))}
        </div>
      )}

      {showSummary && value && (
        <div className="place-picker-selected" role="status" aria-live="polite">
          <div className="place-picker-selected-head">
            <span className="place-picker-selected-label">
              {isNe ? "छानिएको जन्म स्थान" : "Selected birthplace"}
            </span>
            <span className="place-picker-selected-badge">{isNe ? "जाँचिएको" : "Verified"}</span>
          </div>
          <strong className="place-picker-selected-name">{value.name}</strong>
          <div className="place-picker-selected-meta">
            <span>{formatCoordinates(value.latitude, value.longitude)}</span>
            <span aria-hidden="true">·</span>
            <span>{value.timezone}</span>
          </div>
        </div>
      )}
    </div>
  );
};
