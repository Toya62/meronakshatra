"use client";

import React from "react";

interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

/** Kundali: North Indian chart frame (square and inner diamond) */
export const KundaliIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <rect x="3" y="3" width="18" height="18" rx="1.5" stroke="currentColor" />
    <polygon points="12,3 21,12 12,21 3,12" stroke="currentColor" strokeLinejoin="round" />
  </svg>
);

/** Gochar (transits): one orbit around a centre point */
export const GocharIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <circle cx="12" cy="12" r="3" stroke="currentColor" />
    <ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-25 12 12)" stroke="currentColor" />
    <circle cx="19.5" cy="7.5" r="1.6" fill="currentColor" />
  </svg>
);

/** Dasha: nested periods on a timeline (Mahadasha, Antardasha, Pratyantardasha) */
export const DashaIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="15" y2="12" />
    <line x1="4" y1="18" x2="10" y2="18" />
    <circle cx="4" cy="6" r="1.6" fill="currentColor" />
    <circle cx="4" cy="12" r="1.6" fill="currentColor" />
    <circle cx="4" cy="18" r="1.6" fill="currentColor" />
  </svg>
);

/** Panchanga / Today: calendar page */
export const PanchangaIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" />
    <line x1="3" y1="10" x2="21" y2="10" />
    <line x1="8" y1="3" x2="8" y2="7" />
    <line x1="16" y1="3" x2="16" y2="7" />
    <circle cx="8" cy="14" r="1.2" fill="currentColor" />
    <circle cx="12" cy="14" r="1.2" fill="currentColor" />
    <circle cx="16" cy="14" r="1.2" fill="currentColor" />
    <circle cx="8" cy="17.5" r="1.2" fill="currentColor" />
    <circle cx="12" cy="17.5" r="1.2" fill="currentColor" />
  </svg>
);

/** Today: same calendar mark as Panchanga */
export const TodayIcon = PanchangaIcon;

/** Milan: two Kundali charts side by side */
export const MatchingIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <rect x="3" y="6" width="12" height="12" rx="1.5" stroke="currentColor" />
    <rect x="9" y="6" width="12" height="12" rx="1.5" stroke="currentColor" />
    <polygon points="9,6 15,12 9,18 3,12" stroke="currentColor" strokeLinejoin="round" />
  </svg>
);

/** Muhurtha & Horas */
export const MuhurthaIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <circle cx="12" cy="12" r="9.5" stroke="currentColor" />
    <line x1="12" y1="2.5" x2="12" y2="4.5" />
    <line x1="21.5" y1="12" x2="19.5" y2="12" />
    <line x1="12" y1="21.5" x2="12" y2="19.5" />
    <line x1="2.5" y1="12" x2="4.5" y2="12" />
    <circle cx="12" cy="12" r="3" fill="currentColor" />
    <line x1="12" y1="6" x2="12" y2="18" strokeDasharray="1 3" />
    <line x1="6" y1="12" x2="18" y2="12" strokeDasharray="1 3" />
    <line x1="12" y1="12" x2="15.5" y2="8.5" strokeWidth="1.85" />
  </svg>
);

/** Remedies: one leaf inside a diamond frame */
export const RemediesIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <polygon points="12,3 21,12 12,21 3,12" stroke="currentColor" strokeLinejoin="round" />
    <path d="M12 8c-1.8 2-1.8 6 0 8 1.8-2 1.8-6 0-8z" stroke="currentColor" strokeLinejoin="round" />
  </svg>
);

/** Consultation: message with text lines */
export const ConsultationIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-5 4V5a1 1 0 0 1 1-1z" stroke="currentColor" strokeLinejoin="round" />
    <line x1="8" y1="9" x2="16" y2="9" />
    <line x1="8" y1="13" x2="13" y2="13" />
  </svg>
);

/** Varshaphal / Barsha Fal */
export const VarshaphalIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <circle cx="12" cy="12" r="3.5" stroke="currentColor" />
    <path d="M12 2 v3 M12 19 v3 M4.93 4.93 l2.12 2.12 M16.95 16.95 l2.12 2.12 M2 12 h3 M19 12 h3 M4.93 19.07 l2.12 -2.12 M16.95 7.05 l2.12 -2.12" stroke="currentColor" />
  </svg>
);

/** Kalsarp: Rahu to Ketu axis */
export const KalsarpIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M5 19c7 0 7-14 14-14" stroke="currentColor" />
    <circle cx="5" cy="19" r="1.8" fill="currentColor" />
    <circle cx="19" cy="5" r="1.8" fill="currentColor" />
  </svg>
);

/** Special Lagnas */
export const SpecialLagnasIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <circle cx="12" cy="12" r="7" stroke="currentColor" />
    <path d="M12 5 v2 M12 17 v2 M5 12 h2 M17 12 h2" stroke="currentColor" />
    <path d="M6.34 6.34 l1.41 1.41 M16.24 16.24 l1.41 1.41 M6.34 17.66 l1.41 -1.41 M16.24 7.76 l1.41 -1.41" stroke="currentColor" />
    <circle cx="12" cy="12" r="1" fill="currentColor" />
  </svg>
);

/** Chakra Systems */
export const ChakraIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <circle cx="12" cy="12" r="9" stroke="currentColor" />
    <circle cx="12" cy="12" r="5" stroke="currentColor" strokeDasharray="4 4" />
    <path d="M12 3 v2 M12 19 v2 M3 12 h2 M19 12 h2" stroke="currentColor" />
    <circle cx="12" cy="12" r="1" fill="currentColor" />
  </svg>
);

/** Rashi Fal: diamond frame with centre point */
export const RashiFalIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <polygon points="12,3 21,12 12,21 3,12" stroke="currentColor" strokeLinejoin="round" />
    <circle cx="12" cy="12" r="2.4" stroke="currentColor" />
    <circle cx="12" cy="12" r="0.9" fill="currentColor" />
  </svg>
);

/** Planner: a rising sun over a horizon line (the day ahead) */
export const PlannerIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <line x1="3" y1="18" x2="21" y2="18" />
    <path d="M7 18a5 5 0 0 1 10 0" />
    <line x1="12" y1="4" x2="12" y2="7" />
    <line x1="5.2" y1="7.1" x2="7.2" y2="9" />
    <line x1="18.8" y1="7.1" x2="16.8" y2="9" />
    <line x1="9" y1="21" x2="15" y2="21" />
  </svg>
);

/** Calendar: month grid of cells */
export const CalendarMonthIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <line x1="3" y1="10" x2="21" y2="10" />
    <line x1="8" y1="3" x2="8" y2="7" />
    <line x1="16" y1="3" x2="16" y2="7" />
    <rect x="7" y="13" width="3" height="3" rx="0.6" />
    <rect x="14" y="13" width="3" height="3" rx="0.6" />
  </svg>
);

/** Goals: a target with two rings and a centre dot */
export const GoalsIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    <line x1="12" y1="12" x2="20" y2="4" />
  </svg>
);

/** Check-in: a small page with a check mark */
export const CheckinIcon: React.FC<IconProps> = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <rect x="4" y="3" width="16" height="18" rx="2" />
    <path d="M8 12.2l2.6 2.6L16 9.4" />
    <line x1="8" y1="7" x2="12" y2="7" />
  </svg>
);
