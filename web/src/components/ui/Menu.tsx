"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { cx } from "./cx";
import { Button } from "./Button";

export interface MenuProps {
  label: string;
  trigger: React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  className?: string;
  panelClassName?: string;
  triggerClassName?: string;
  triggerTitle?: string;
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Dropdown menu with outside-click close, Escape close, focus return and
 * arrow-key movement. The trigger is a Button; the panel holds MenuItem rows
 * and may also hold a small form or select for chart actions.
 */
export const Menu: React.FC<MenuProps> = ({
  label,
  trigger,
  children,
  className,
  panelClassName,
  triggerClassName,
  triggerTitle,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        window.requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    const timer = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handlePanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (items.length === 0) return;
    event.preventDefault();
    const activeIdx = items.indexOf(document.activeElement as HTMLElement);
    let nextIdx = 0;
    if (event.key === "ArrowDown") nextIdx = activeIdx < 0 ? 0 : (activeIdx + 1) % items.length;
    else if (event.key === "ArrowUp") nextIdx = activeIdx < 0 ? items.length - 1 : (activeIdx - 1 + items.length) % items.length;
    else if (event.key === "End") nextIdx = items.length - 1;
    items[nextIdx]?.focus();
  };

  return (
    <div className={cx("ui-menu", className)} ref={wrapRef}>
      <Button
        ref={triggerRef}
        variant="secondary"
        size="sm"
        className={cx("ui-menu-trigger", triggerClassName)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        title={triggerTitle ?? label}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {trigger}
      </Button>
      {open && (
        <div
          ref={panelRef}
          id={menuId}
          role="menu"
          aria-label={label}
          className={cx("ui-menu-panel", panelClassName)}
          onKeyDown={handlePanelKeyDown}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
};

export interface MenuItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: React.ReactNode;
  danger?: boolean;
}

export const MenuItem: React.FC<MenuItemProps> = ({ icon, danger, className, children, type = "button", ...rest }) => (
  <button type={type} role="menuitem" className={cx("ui-menu-item", danger && "is-danger", className)} {...rest}>
    {icon && (
      <span className="ui-menu-item-icon" aria-hidden="true">
        {icon}
      </span>
    )}
    <span className="ui-menu-item-label">{children}</span>
  </button>
);

export const MenuLabel: React.FC<{ children: React.ReactNode; id?: string }> = ({ children, id }) => (
  <div className="ui-menu-label" id={id} role="presentation">
    {children}
  </div>
);

export const MenuSeparator: React.FC = () => <div className="ui-menu-sep" role="separator" />;
