"use client";

import React from "react";

export interface DashboardShellProps {
  title: string;
  subtitle?: string;
  rightActions?: React.ReactNode;
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  title,
  subtitle,
  rightActions,
  children,
}) => (
  <section style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
    <header
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: "16px",
        flexWrap: "wrap",
      }}
    >
      <div>
        <h2
          className="serif-display"
          style={{
            fontSize: "clamp(1.5rem, 2.5vw, 2.25rem)",
            fontWeight: 600,
            lineHeight: 1.2,
            color: "var(--text-high)",
          }}
        >
          {title}
        </h2>
        {subtitle && (
          <p style={{ marginTop: "6px", color: "var(--text-mid)", fontSize: "0.9375rem", lineHeight: 1.6 }}>
            {subtitle}
          </p>
        )}
      </div>
      {rightActions && <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>{rightActions}</div>}
    </header>
    <div style={{ display: "grid", gap: "24px" }}>{children}</div>
  </section>
);
