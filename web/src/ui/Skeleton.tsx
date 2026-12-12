"use client";

import React from "react";

export interface SkeletonProps {
  variant?: "text" | "circular" | "rectangular";
  width?: string | number;
  height?: string | number;
  className?: string;
  style?: React.CSSProperties;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  variant = "text",
  width = "100%",
  height,
  className = "",
  style,
}) => {
  const defaultHeight = variant === "text" ? "14px" : variant === "circular" ? "40px" : "80px";
  const borderRadius =
    variant === "circular" ? "9999px" : variant === "text" ? "6px" : "12px";

  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer ${className}`.trim()}
      style={{
        width,
        height: height ?? defaultHeight,
        borderRadius,
        ...style,
      }}
    />
  );
};

export const SkeletonCard: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <div className="card" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
    <Skeleton variant="text" width="45%" height="18px" />
    {Array.from({ length: lines }).map((_, idx) => (
      <Skeleton key={idx} variant="text" width={idx === lines - 1 ? "70%" : "100%"} />
    ))}
  </div>
);
