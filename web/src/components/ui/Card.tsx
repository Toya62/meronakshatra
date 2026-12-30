import React from "react";
import { cx } from "./cx";

export type CardTone = "default" | "subtle" | "gold";
export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: "div" | "section" | "article" | "aside";
  padding?: CardPadding;
  tone?: CardTone;
}

/** Flat surface with a hairline border. Shadows stay on menus and sheets. */
export const Card: React.FC<CardProps> = ({
  as = "div",
  padding = "md",
  tone = "default",
  className,
  children,
  ...rest
}) => {
  const Tag = as as React.ElementType;
  return (
    <Tag
      className={cx(
        "ui-card",
        `ui-card--pad-${padding}`,
        tone !== "default" && `ui-card--${tone}`,
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
};
