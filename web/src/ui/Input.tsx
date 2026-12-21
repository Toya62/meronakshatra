"use client";

import React from "react";

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  variant?: "light" | "dark" | "accent";
  size?: "sm" | "md" | "lg";
}

const SIZE_STYLES: Record<NonNullable<InputProps["size"]>, React.CSSProperties> = {
  sm: { height: "34px", padding: "0 10px", fontSize: "0.8125rem" },
  md: { height: "40px", padding: "0 12px", fontSize: "0.875rem" },
  lg: { height: "46px", padding: "0 14px", fontSize: "0.9375rem" },
};

const VARIANT_STYLES: Record<NonNullable<InputProps["variant"]>, React.CSSProperties> = {
  light: {
    background: "var(--bg-base)",
    border: "1px solid var(--border-subtle)",
    color: "var(--text-high)",
  },
  dark: {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border-subtle)",
    color: "var(--text-high)",
  },
  accent: {
    background: "rgba(11, 29, 44, 0.72)",
    border: "1px solid rgba(201, 162, 74, 0.35)",
    color: "#F8FAFC",
  },
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ variant = "dark", size = "md", style, className = "", ...props }, ref) => (
    <input
      ref={ref}
      className={`transition-smooth ${className}`.trim()}
      style={{
        width: "100%",
        borderRadius: "10px",
        outline: "none",
        ...VARIANT_STYLES[variant],
        ...SIZE_STYLES[size],
        ...style,
      }}
      {...props}
    />
  )
);

Input.displayName = "Input";
