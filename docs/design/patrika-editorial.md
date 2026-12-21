# Patrika Editorial — Nakshatra's UI template

**Template:** Editorial Grid / Magazine (adapted from the `editorial-grid-magazine`
style in `.agents/skills/ui-ux-pro-max`), merged with a data-dense workspace.

**Why this template:** Nakshatra is a reference tool — a patrika, a table of
positions, a daily almanac. It is not a SaaS funnel. An editorial grid gives
the page a masthead, a dateline, numbered sections and hairline rules, so the
chart and the numbers are the subject instead of decorative cards.

## Direction

- **Light ("patrika paper"):** handmade paper `#f4eee1`, ink `#1e1914`,
  sindoor vermilion accent `#a33a2a`, brass borders.
- **Dark ("lamp-lit charcoal"):** `#15120f`, warm ink `#f4ede1`, saffron
  accent `#e5a253`.
- **Type:** Marcellus for mastheads and section titles, IBM Plex Sans for UI
  copy, JetBrains Mono for data and labels, Noto Sans Devanagari for Nepali.
- **Rules:** 1px rules and a ruled index grid replace shadows, glows and pills.
  Corners are 4–8px. No gradient text, no sparkles, no card carousel, no
  auto-touring animation.
- **Landing order:** masthead + birth form → sample D1 chart + today's
  panchanga → numbered workspace index → method → dark Pro band → FAQ.
- **Workspaces:** keep dense tables and chart controls; shared tokens make
  them read as the same paper. The North Indian chart uses the same palette
  (`--chart-*`, `--graha-*`).

## Where it lives

- `web/src/app/layout.tsx` — fonts, theme variables, metadata.
- `web/src/app/globals.css` — legacy base layer.
- `web/src/app/patrika.css` — the system layer, loaded after `globals.css`.
- `web/src/components/LandingHome.tsx`, `Navbar.tsx`, `BirthForm.tsx`,
  `NorthIndianChart.tsx` — template markup and chart palette hooks.

## Rules for new UI

1. Use the tokens in `patrika.css`; do not add new hex colors.
2. Prefer a rule, a numbered label or spacing over a new card.
3. One primary action per section (vermilion in light, saffron in dark).
4. Keep labels in mono uppercase, body copy in Plex Sans, titles in Marcellus.
5. Check 1440, 1024, 768 and 390 widths in both themes; no horizontal scroll.
