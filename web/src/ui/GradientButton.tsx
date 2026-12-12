"use client";

import React from "react";

export interface GradientButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "subtle";
}

export const GradientButton: React.FC<GradientButtonProps> = ({
  variant = "default",
  children,
  style,
  className = "",
  ...props
}) => {
  const isDefault = variant === "default";
  return (
    <button
      className={`btn-primary transition-smooth ${className}`.trim()}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "8px",
        minHeight: "40px",
        padding: "8px 16px",
        borderRadius: "10px",
        fontWeight: 600,
        fontSize: "0.875rem",
        cursor: "pointer",
        background: isDefault
          ? "linear-gradient(135deg, var(--gold-primary, #C9A24A), var(--gold-vivid, #E5C158))"
          : "linear-gradient(135deg, rgba(201, 162, 74, 0.18), rgba(47, 125, 126, 0.14))",
        color: isDefault ? "#0B1D2C" : "var(--gold-bright)",
        border: isDefault ? "none" : "1px solid rgba(201, 162, 74, 0.35)",
        ...style,
      }}
      {...props}
    >
      {children}
    </button>
  );
};
