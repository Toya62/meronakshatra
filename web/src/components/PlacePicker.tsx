"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { MapPin, Search, X } from "lucide-react";
import type { PlaceResult } from "@/lib/types";
import { searchPlaces } from "@/lib/api";
import { formatCoordinates } from "@/lib/place";

type SearchStatus = "idle" | "searching" | "done" | "empty" | "error";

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
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);
  const lastValueRef = useRef<PlaceResult | null>(value);
  const listId = useId();
  const generatedId = useId();
  const fieldId = inputId || `place-search-${generatedId.replace(/:/g, "")}`;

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
    };
  }, []);

  const updateQuery = (next: string) => {
    setQuery(next);
    onQueryChange?.(next);
    if (timerRef.current) clearTimeout(timerRef.current);
    const seq = ++seqRef.current;
    const trimmed = next.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setStatus("idle");
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    setStatus("searching");
    setOpen(true);
    setActiveIndex(-1);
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
      }
    }, 220);
  };

  const handleInput = (next: string) => {
    // Any edit after a selection makes the place unresolved until the user
    // picks a suggestion again.
    lastValueRef.current = null;
    if (value) onChange(null);
    updateQuery(next);
  };

  const handleClear = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    seqRef.current += 1;
    lastValueRef.current = null;
    setQuery("");
    onQueryChange?.("");
    onChange(null);
    setSuggestions([]);
    setStatus("idle");
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const selectPlace = (place: PlaceResult) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    seqRef.current += 1;
    lastValueRef.current = place;
    setQuery(place.name);
    onQueryChange?.(place.name);
    onChange(place);
    setSuggestions([]);
    setStatus("idle");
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

  const showMenu = open && query.trim().length >= 2;
  const activeOptionId =
    showMenu && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined;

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
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => handleInput(event.target.value)}
          onFocus={() => {
            if (suggestions.length > 0 || status === "error") setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="place-picker-input"
        />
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
        <div className="place-picker-menu" id={listId} role="listbox" aria-label={isNe ? "स्थान सुझावहरू" : "Place suggestions"}>
          {status === "searching" && (
            <div className="place-picker-status" role="status">
              {isNe ? "स्थान खोजिँदैछ..." : "Searching places..."}
            </div>
          )}
          {status === "empty" && (
            <div className="place-picker-status" role="status">
              {isNe
                ? "यो नामको स्थान भेटिएन। हिज्जे जाँच्नुहोस् वा अक्षांश/देशान्तर आफैँ भर्नुहोस्।"
                : "No place found. Check the spelling, or enter coordinates manually."}
            </div>
          )}
          {status === "error" && (
            <div className="place-picker-status is-error" role="alert">
              {isNe
                ? "स्थान खोज उपलब्ध छैन। सम्पर्क जाँच्नुहोस् वा अक्षांश/देशान्तर आफैँ भर्नुहोस्।"
                : "Place search is unavailable. Check your connection, or enter coordinates manually."}
            </div>
          )}
          {status === "done" &&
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
