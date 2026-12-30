# DESIGN.md - Mero Nakshatra

Apple-clean discipline, Nakshatra identity. Do not copy Apple logos, imagery, copy, or exact trade dress. Borrow calm spacing, precision and restraint. Keep the observatory character: serif display, warm neutrals, saffron/terracotta accent, D1 chart as imagery.

## Overview
Serious professional Vedic astrology for consumers and astrologers, English and Nepali. Quiet, editorial, trustworthy. Data first, decoration last. One clear task per screen.

## Colors
Light: background #FBF7F0, surface #FFFFFF, text #1D1A16, secondary #6B6259, hairline #E3D9CC, accent #C2410C, accent soft #FFF1E6.
Dark: background #0B0908, surface #171310, elevated #211B16, text #F5EFE6, secondary #B8AA99, hairline #332A22, accent #F59E0B.
Accent for primary action, selected day, key timing only. Status needs text or icon cue, never colour alone. No purple gradient, no glow orbs, no starfield noise behind data, orange disc stays gone.

## Typography
Serif display for headings, system sans for UI and data. Devanagari gets extra line-height, test real Nepali strings.
Display 40/44, H1 32/38, H2 24/30, H3 19/25, body 16/26, small 14/21, caption 12/17 AA minimum.
Tabular numerals for dates, degrees, dasha periods, scores. Eyebrow labels only where they earn their place. No em dashes. Copy guard stays green.

## Layout
Max content 1120px. 8pt rhythm: 4, 8, 12, 16, 24, 32, 48, 64.
Planner, Calendar, Goals, Check-in, Kundali each distinct. Signed-out planner shows labelled Sample preview, not four identical empty cards or a void.
No preset places anywhere: one clean autocomplete, empty by default, name, coordinates, timezone shown.
Mobile 390px: header essentials only, clear bottom nav, tap targets 44px+, chart labels legible, birth card light not box-heavy.

## Elevation and Shapes
Flat hairline surfaces. Shadow only sheets, menus, dialogs. Radius 14 cards, 10 inputs/buttons, pills only for real status or selected filters.
D1 diamond motif as imagery. No planet glyphs, star or arrow symbols, emoji, stock imagery. One labelled line-icon family.

## Components
Sign in must be clearly visible in light and dark. Go Pro strong but not louder than the task.
Buttons: filled accent primary, quiet secondary. Inputs large with label above and helper below.
Chart and panchanga loading uses skeletons matching layout, never blank beige box or LOADING SAMPLE CHART as final state.
Sample data always labelled Sample. Timing claims need real transit, Moon or dasha basis. Deterministic astrology free, AI quota unchanged, silent AI failures visible.

## Motion
150-250ms subtle transitions, skeletons, single active nav, reduced-motion respected. No decorative motion over data.

## Do's and Don'ts
Do: prove desktop and 390px, light and dark, English and Nepali, real clicks through planner, calendar, goals, check-in, kundali, console and overflow checks, full CI on exact head.
Do: protect serif identity, warm palette, chart imagery, serious professional copy.
Don't: generic SaaS blue, purple gradient, glow, icon soup, duplicate sub-nav, crowded header, low-contrast muted text, personal data hardcoded, merge to main without Ramu word because main deploys production.
