const CORNER_HOUSES = new Set([2, 3, 5, 6, 8, 9, 11, 12]);

export interface NorthIndianPillLayout {
  cols: 1 | 2;
  pillW: number;
  pillH: number;
  stepY: number;
  colOffsetX: number;
}

export interface SouthIndianCellLayout {
  cols: 1 | 2;
  pillW: number;
  pillH: number;
  stepY: number;
  startY: number;
  colGap: number;
}

export function isCornerHouse(house: number): boolean {
  return CORNER_HOUSES.has(house);
}

export function getNorthIndianPillLayout(
  house: number,
  count: number,
  hasDegree: boolean = true
): NorthIndianPillLayout {
  if (count <= 3) {
    return {
      cols: 1,
      pillW: hasDegree ? 108 : 72,
      pillH: 27,
      stepY: 30,
      colOffsetX: 0,
    };
  }

  if (isCornerHouse(house)) {
    return {
      cols: 2,
      pillW: 66,
      pillH: 21,
      stepY: 23,
      colOffsetX: 35,
    };
  }

  return {
    cols: 2,
    pillW: 88,
    pillH: 23,
    stepY: 25,
    colOffsetX: 44,
  };
}

export interface NorthIndianTokenLayout {
  dense: boolean;
  fontSize: number;
  stepY: number;
  colOffsetX: number;
  pillH: number;
  showDegrees: boolean;
}

/**
 * Token (planet pill) geometry for one North Indian chamber.
 * Triangulated corner chambers are narrower, so dense stelliums there use a
 * tighter column offset and font size to stay inside the house polygon and
 * clear of the rashi number.
 */
export function getNorthIndianTokenLayout(
  house: number,
  count: number,
  varga: string = "D1"
): NorthIndianTokenLayout {
  const corner = isCornerHouse(house);
  const tightSide = corner && (house === 3 || house === 5 || house === 9 || house === 11);
  if (count <= 2) {
    return {
      dense: false,
      // Sized so a token stays at 10px or larger when the 520 unit chart is
      // drawn about 350px wide on a phone. The tight-side value stays inside
      // the 94px corner budget (see the layout test).
      fontSize: tightSide ? 15.5 : corner ? 16.5 : varga === "D1" ? 17.5 : 18.5,
      stepY: corner ? 30 : 31,
      colOffsetX: 0,
      pillH: corner ? 25 : 26,
      showDegrees: varga === "D1",
    };
  }
  const veryDense = count >= 6;
  return {
    dense: true,
    fontSize: veryDense ? 13 : corner ? 14 : 15.5,
    stepY: veryDense ? 18 : corner ? 21 : 23,
    colOffsetX: corner ? 22 : 38,
    pillH: veryDense ? 17 : corner ? 20 : 21,
    showDegrees: false,
  };
}

export interface NorthIndianTokenText {
  label: string;
  retro?: boolean;
  /** Dignity word shown in the pill, e.g. "Exalted". Omit when it will not fit. */
  dignity?: string;
  degree?: string;
}

/** Estimate the rendered width of one planet token (pill) in SVG units. */
export function estimateNorthIndianTokenWidth(
  fontSize: number,
  parts: NorthIndianTokenText
): number {
  let width = fontSize * 0.72;
  width += parts.label.length * fontSize * 0.66;
  if (parts.retro) width += fontSize * 0.74;
  if (parts.dignity) width += parts.dignity.length * fontSize * 0.52 + fontSize * 0.3;
  if (parts.degree) width += parts.degree.length * fontSize * 0.58 + fontSize * 0.22;
  return Math.ceil(width);
}

export function getSouthIndianCellLayout(
  count: number,
  cellSize: number
): SouthIndianCellLayout {
  const startY = 34;
  if (count <= 4) {
    return {
      cols: 1,
      pillW: Math.max(40, cellSize - 12),
      pillH: 16,
      stepY: 18,
      startY,
      colGap: 0,
    };
  }

  const colGap = 4;
  const pillW = Math.max(36, Math.floor((cellSize - 12 - colGap) / 2));
  return {
    cols: 2,
    pillW,
    pillH: 16,
    stepY: 18,
    startY,
    colGap,
  };
}
