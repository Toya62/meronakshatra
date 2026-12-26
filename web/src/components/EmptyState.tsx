"use client";

import React from "react";
import { LucideIcon, Sparkles } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

interface Props {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<Props> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div
      className="card empty-state-card"
      style={{
        padding: "var(--space-12) var(--space-6)",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "var(--space-3)",
        maxWidth: "600px",
        margin: "0 auto",
        width: "100%",
      }}
    >
      <div
        style={{
          position: "relative",
          width: "60px",
          height: "60px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--accent)",
          marginBottom: "var(--space-2)",
        }}
        aria-hidden="true"
      >
        <span
          style={{
            position: "absolute",
            inset: "6px",
            border: "1px solid var(--accent-border)",
            background: "var(--accent-dim)",
            borderRadius: "8px",
            transform: "rotate(45deg)",
          }}
        />
        <Icon size={24} strokeWidth={1.75} style={{ position: "relative", zIndex: 1 }} />
      </div>

      <h2 className="serif-section" style={{ fontSize: "var(--type-heading)", fontWeight: 700, color: "var(--text-high)" }}>
        {title}
      </h2>

      <p style={{ fontSize: "var(--type-body)", color: "var(--text-mid)", maxWidth: "420px", lineHeight: 1.55 }}>
        {description}
      </p>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="btn-primary"
          style={{ marginTop: "var(--space-2)" }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

/**
 * One shared empty state for tabs that need a birth chart. It keeps the
 * message and the single "Cast a chart" button in the same place on every
 * tab that requires a chart.
 */
export const ChartRequiredState: React.FC<{
  onCreateChart?: () => void;
  description?: string;
}> = ({ onCreateChart, description }) => {
  const { lang } = useLanguage();
  const isNe = lang === "ne";
  return (
    <div className="chart-required-state">
      <EmptyState
        icon={Sparkles}
        title={isNe ? "पहिले कुण्डली बनाउनुहोस्" : "Cast your chart first"}
        description={
          description ??
          (isNe
            ? "जन्म मिति, समय र स्थान एक पटक भर्नुहोस्। यो ट्याबले त्यही कुण्डली प्रयोग गर्छ।"
            : "Enter your birth date, time and place once. This tab uses that chart.")
        }
        actionLabel={onCreateChart ? (isNe ? "कुण्डली बनाउनुहोस्" : "Cast a chart") : undefined}
        onAction={onCreateChart}
      />
    </div>
  );
};
