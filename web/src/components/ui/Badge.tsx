import React from "react";
import { cx } from "./cx";

export type BadgeTone = "neutral" | "gold" | "accent" | "success" | "warning" | "danger" | "info";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

/** Small read-only label. Text always carries the meaning, colour only supports it. */
export const Badge: React.FC<BadgeProps> = ({ tone = "neutral", className, children, ...rest }) => (
  <span className={cx("ui-badge", `ui-badge--${tone}`, className)} {...rest}>
    {children}
  </span>
);
