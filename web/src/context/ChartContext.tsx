"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { BirthDataInput, ChartData, getBirthKey } from "@/lib/types";
import { fetchChart } from "@/lib/api";
import {
  CHART_CACHE_VERSION,
  CHART_CACHE_VERSION_KEY,
  isCachedChartFresh,
  normalizeChartData,
} from "@/lib/chartData";
import { EMPTY_BIRTH_DATA, SAMPLE_BIRTH_DATA, isPersonalDob } from "@/lib/sampleBirth";
import { decodeChartHash } from "@/lib/chartShare";

const SAMPLE_CACHE_KEY = "nakshatra_sample_chart";
const SAMPLE_CACHE_VERSION_KEY = "nakshatra_sample_chart_version";

/** Reveal the app once the saved-chart restore decision is made. */
function clearRestoreFlag(): void {
  if (typeof document !== "undefined") {
    document.documentElement.removeAttribute("data-restore");
  }
}

interface ChartContextValue {
  birthData: BirthDataInput;
  chartData: ChartData | null;
  sampleChart: ChartData | null;
  loadingChart: boolean;
  chartError: string | null;
  setBirthData: React.Dispatch<React.SetStateAction<BirthDataInput>>;
  setChartData: React.Dispatch<React.SetStateAction<ChartData | null>>;
  calculateChart: (data: BirthDataInput) => Promise<ChartData | null>;
}

const ChartContext = createContext<ChartContextValue | null>(null);

export const ChartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [birthData, setBirthData] = useState<BirthDataInput>(EMPTY_BIRTH_DATA);
  const [chartData, setChartData] = useState<ChartData | null>(null);
  const [sampleChart, setSampleChart] = useState<ChartData | null>(null);
  const [loadingChart, setLoadingChart] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);

  const calculateChart = useCallback(
    async (data: BirthDataInput): Promise<ChartData | null> => {
      const oldKey = getBirthKey(birthData);
      const newKey = getBirthKey(data);
      if (oldKey !== newKey) {
        try {
          localStorage.removeItem("nakshatra_consultation_messages");
          localStorage.setItem("nakshatra_consult_chart_key", newKey);
        } catch {}
      }

      setBirthData(data);
      setLoadingChart(true);
      setChartError(null);
      try {
        const chart = await fetchChart(data);
        setChartData(chart);
        try {
          localStorage.setItem("nakshatra_birth_data", JSON.stringify(data));
          localStorage.setItem("nakshatra_chart_data", JSON.stringify(chart));
          localStorage.setItem(CHART_CACHE_VERSION_KEY, String(CHART_CACHE_VERSION));
          const rawRecent = localStorage.getItem("nakshatra_recent_charts");
          const prevRecent: BirthDataInput[] = rawRecent ? JSON.parse(rawRecent) : [];
          const nextRecent = [
            data,
            ...prevRecent.filter((item) => getBirthKey(item) !== newKey),
          ].slice(0, 5);
          localStorage.setItem("nakshatra_recent_charts", JSON.stringify(nextRecent));
        } catch {}
        return chart;
      } catch (e: unknown) {
        setChartError((e as Error).message);
        return null;
      } finally {
        setLoadingChart(false);
      }
    },
    [birthData],
  );

  useEffect(() => {
    let savedBirth: BirthDataInput | null = null;
    let hasCachedChart = false;
    try {
      const sharedBirth = typeof window !== "undefined" ? decodeChartHash(window.location.hash) : null;
      if (sharedBirth) {
        savedBirth = sharedBirth;
        setBirthData(sharedBirth);
      } else {
        const savedBirthRaw = localStorage.getItem("nakshatra_birth_data");
        if (savedBirthRaw) {
          const parsedBirth = JSON.parse(savedBirthRaw);
          if (
            parsedBirth &&
            parsedBirth.year &&
            parsedBirth.place_name &&
            parsedBirth.timezone &&
            !isPersonalDob(parsedBirth)
          ) {
            savedBirth = parsedBirth;
            setBirthData(parsedBirth);
          } else {
            localStorage.removeItem("nakshatra_birth_data");
            localStorage.removeItem("nakshatra_chart_data");
            localStorage.removeItem(CHART_CACHE_VERSION_KEY);
          }
        }
      }

      const savedChart = !sharedBirth ? localStorage.getItem("nakshatra_chart_data") : null;
      if (savedChart && savedBirth) {
        const parsedChart = JSON.parse(savedChart);
        const cachedVersion = localStorage.getItem(CHART_CACHE_VERSION_KEY);
        const normalized = parsedChart && parsedChart.planets ? normalizeChartData(parsedChart) : null;
        if (normalized && isCachedChartFresh(normalized, cachedVersion)) {
          setChartData(normalized);
          hasCachedChart = true;
        } else {
          // Stale cache (older payload or a dasha tree without antardasha
          // sub-periods): drop it and cast a fresh chart below.
          localStorage.removeItem("nakshatra_chart_data");
          localStorage.removeItem(CHART_CACHE_VERSION_KEY);
        }
      }
    } catch {}

    if (hasCachedChart) {
      clearRestoreFlag();
      return;
    }

    if (savedBirth) {
      setLoadingChart(true);
      setChartError(null);
      fetchChart(savedBirth)
        .then((chart) => {
          setChartData(chart);
          try {
            localStorage.setItem("nakshatra_birth_data", JSON.stringify(savedBirth));
            localStorage.setItem("nakshatra_chart_data", JSON.stringify(chart));
            localStorage.setItem(CHART_CACHE_VERSION_KEY, String(CHART_CACHE_VERSION));
          } catch {}
        })
        .catch((e: unknown) => {
          setChartError((e as Error).message);
        })
        .finally(() => {
          setLoadingChart(false);
          clearRestoreFlag();
        });
    } else {
      // No saved chart: keep birthData empty so the form has no preselected
      // city, and reuse or fetch the fixed sample chart for the landing preview.
      setBirthData(EMPTY_BIRTH_DATA);
      let cachedSample: ChartData | null = null;
      try {
        const rawSample = localStorage.getItem(SAMPLE_CACHE_KEY);
        const sampleVersion = localStorage.getItem(SAMPLE_CACHE_VERSION_KEY);
        if (rawSample) {
          const parsedSample = JSON.parse(rawSample);
          const normalizedSample =
            parsedSample && parsedSample.planets ? normalizeChartData(parsedSample) : null;
          if (normalizedSample && isCachedChartFresh(normalizedSample, sampleVersion)) {
            cachedSample = normalizedSample;
          }
        }
      } catch {}
      if (cachedSample) {
        setSampleChart(cachedSample);
        clearRestoreFlag();
        return;
      }
      // The landing view is final for this visitor, so reveal it now; the
      // sample chart fills its reserved slot when it arrives.
      clearRestoreFlag();
      fetchChart(SAMPLE_BIRTH_DATA)
        .then((chart) => {
          setSampleChart(chart);
          try {
            localStorage.setItem(SAMPLE_CACHE_KEY, JSON.stringify(chart));
            localStorage.setItem(SAMPLE_CACHE_VERSION_KEY, String(CHART_CACHE_VERSION));
          } catch {}
        })
        .catch(() => {});
    }
  }, []);

  return (
    <ChartContext.Provider
      value={{
        birthData,
        chartData,
        sampleChart,
        loadingChart,
        chartError,
        setBirthData,
        setChartData,
        calculateChart,
      }}
    >
      {children}
    </ChartContext.Provider>
  );
};

export function useChart(): ChartContextValue {
  const ctx = useContext(ChartContext);
  if (!ctx) {
    throw new Error("useChart must be used within a ChartProvider");
  }
  return ctx;
}
