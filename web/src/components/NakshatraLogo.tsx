"use client";

import React, { useId } from "react";

interface Props {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Nakshatra logo: one four-point star inside a Kundali frame.
 * The frame is the North Indian chart square with its inner diamond.
 * No crescent, no orbit, no planet glyphs, so it stays readable at
 * favicon and header sizes in light and dark themes.
 */
export const NakshatraLogo: React.FC<Props> = ({ size = 38, className, style }) => {
  const uid = useId().replace(/:/g, "");
  const goldId = `nk-gold-${uid}`;
  const compact = size <= 24;

  return (
    <div
      className={className}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: `${Math.max(6, Math.round(size * 0.24))}px`,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--bg-input)",
        border: "1px solid var(--gold-border)",
        flexShrink: 0,
        position: "relative",
        overflow: "hidden",
        ...style,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 256 256"
        width={size - 4}
        height={size - 4}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ display: "block" }}
      >
        <defs>
          <linearGradient id={goldId} x1="36" y1="36" x2="220" y2="220" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--gold-primary, #9A5B13)" />
            <stop offset="100%" stopColor="var(--gold-primary, #7D4810)" />
          </linearGradient>
        </defs>
        {/* Kundali frame: outer square and inner diamond */}
        <rect
          x="36"
          y="36"
          width="184"
          height="184"
          stroke={`url(#${goldId})`}
          strokeWidth={compact ? 11 : 8}
        />
        <polygon
          points="128,36 220,128 128,220 36,128"
          stroke={`url(#${goldId})`}
          strokeWidth={compact ? 8 : 6}
          strokeLinejoin="round"
        />
        {/* Single star at the centre of the frame */}
        <polygon
          points="128,84 139,117 172,128 139,139 128,172 117,139 84,128 117,117"
          fill={`url(#${goldId})`}
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
