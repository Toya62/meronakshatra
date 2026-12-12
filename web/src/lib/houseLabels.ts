// Plain-English (and Nepali) life-area label for each bhava, H1 to H12.
// Soulstar pattern: beginners read the house by its life area first,
// professionals toggle the labels off. Shared by the home hero and the
// Kundali workspace so the wording never drifts between screens.
export const HOUSE_LABELS_EN = [
  "Self",
  "Wealth",
  "Communication",
  "Home",
  "Creativity",
  "Daily Life",
  "Partnership",
  "Transformation",
  "Luck",
  "Career",
  "Community",
  "Foreign Lands",
] as const;

export const HOUSE_LABELS_NE = [
  "आफू",
  "धन",
  "सञ्चार",
  "घर",
  "सिर्जना",
  "दैनिक जीवन",
  "साझेदारी",
  "रूपान्तरण",
  "भाग्य",
  "पेशा",
  "समुदाय",
  "विदेश",
] as const;

export function houseLabels(isNe: boolean): readonly string[] {
  return isNe ? HOUSE_LABELS_NE : HOUSE_LABELS_EN;
}
