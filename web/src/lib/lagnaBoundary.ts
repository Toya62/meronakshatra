import type { BirthDataInput, ChartData } from "./types.ts";

export const ZODIAC_ORDER = [
  "Aries",
  "Taurus",
  "Gemini",
  "Cancer",
  "Leo",
  "Virgo",
  "Libra",
  "Scorpio",
  "Sagittarius",
  "Capricorn",
  "Aquarius",
  "Pisces",
] as const;

export interface SignTraitProfile {
  lord: string;
  temperament: string;
  careerFocus: string;
  temperamentNe?: string;
  careerFocusNe?: string;
}

export const SIGN_PROFILES: Record<string, SignTraitProfile> = {
  Aries: { lord: "Mars", temperament: "Fast-moving, pioneering, direct under pressure", careerFocus: "Independent leadership, engineering, competitive roles", temperamentNe: "छिटो निर्णय गर्ने, अग्रणी, दबाबमा सोझो", careerFocusNe: "स्वतन्त्र नेतृत्व, इन्जिनियरिङ, प्रतिस्पर्धात्मक भूमिका" },
  Taurus: { lord: "Venus", temperament: "Steady, sensory, security-oriented, deliberate", careerFocus: "Finance, design, tangible assets, hospitality", temperamentNe: "स्थिर, इन्द्रियजन्य सुखप्रति आकर्षित, सुरक्षा केन्द्रित, संयमित", careerFocusNe: "वित्त, डिजाइन, भौतिक सम्पत्ति, आतिथ्य" },
  Gemini: { lord: "Mercury", temperament: "Curious, verbal, adaptable, analytical", careerFocus: "Media, trade, software, teaching, writing", temperamentNe: "जिज्ञासु, वाक्पटु, लचिलो, विश्लेषणात्मक", careerFocusNe: "सञ्चारमाध्यम, व्यापार, सफ्टवेयर, शिक्षण, लेखन" },
  Cancer: { lord: "Moon", temperament: "Protective, intuitive, home and family anchored", careerFocus: "Care, real estate, public service, nourishment", temperamentNe: "रक्षात्मक, सहज ज्ञानयुक्त, घर र परिवार केन्द्रित", careerFocusNe: "हेरचाह, घरजग्गा, सार्वजनिक सेवा, पोषण" },
  Leo: { lord: "Sun", temperament: "Dignified, expressive, pride in craft and authority", careerFocus: "Executive governance, stage, creative direction", temperamentNe: "गरिमापूर्ण, अभिव्यक्तिपूर्ण, सीपमा गर्व, अधिकारप्रति सजग", careerFocusNe: "कार्यकारी शासन, मञ्च, रचनात्मक निर्देशन" },
  Virgo: { lord: "Mercury", temperament: "Detail-driven, service-oriented, methodical problem solver", careerFocus: "Analysis, healthcare, law, systems, editing", temperamentNe: "विस्तृत केन्द्रित, सेवाभावी, विधिपूर्वक समस्या समाधान गर्ने", careerFocusNe: "विश्लेषण, स्वास्थ्यसेवा, कानुन, प्रणाली, सम्पादन" },
  Libra: { lord: "Venus", temperament: "Diplomatic, partnership-focused, harmony-seeking", careerFocus: "Law, negotiation, design, client advisory", temperamentNe: "कूटनीतिक, साझेदारी केन्द्रित, सद्भाव खोज्ने", careerFocusNe: "कानुन, वार्ता, डिजाइन, ग्राहक परामर्श" },
  Scorpio: { lord: "Mars", temperament: "Intense, private, investigative, resilient", careerFocus: "Research, surgery, crisis management, deep finance", temperamentNe: "तीव्र, एकान्तप्रिय, अनुसन्धानमुखी, दृढ", careerFocusNe: "अनुसन्धान, शल्यचिकित्सा, संकट व्यवस्थापन, गहिरो वित्त" },
  Sagittarius: { lord: "Jupiter", temperament: "Principled, philosophical, optimistic, restless to learn", careerFocus: "Higher education, advisory, publishing, travel", temperamentNe: "सिद्धान्तनिष्ठ, दार्शनिक, आशावादी, सिक्ने हतार", careerFocusNe: "उच्च शिक्षा, परामर्श, प्रकाशन, यात्रा" },
  Capricorn: { lord: "Saturn", temperament: "Disciplined, pragmatic, long-horizon builder", careerFocus: "Institutions, operations, administration, real assets", temperamentNe: "अनुशासित, व्यावहारिक, दीर्घकालीन निर्माता", careerFocusNe: "संस्था, सञ्चालन, प्रशासन, भौतिक सम्पत्ति" },
  Aquarius: { lord: "Saturn", temperament: "Systems-minded, detached, community or reform oriented", careerFocus: "Technology, networks, research, social architecture", temperamentNe: "प्रणालीमुखी, अलिप्त, समुदाय वा सुधार केन्द्रित", careerFocusNe: "प्रविधि, सञ्जाल, अनुसन्धान, सामाजिक संरचना" },
  Pisces: { lord: "Jupiter", temperament: "Empathetic, imaginative, contemplative, porous boundaries", careerFocus: "Healing, arts, spiritual guidance, behind-the-scenes strategy", temperamentNe: "समानुभूतिपूर्ण, कल्पनाशील, चिन्तनशील, खुला सीमा भएको", careerFocusNe: "उपचार, कला, आध्यात्मिक मार्गदर्शन, पर्दापछाडिको रणनीति" },
};

export interface LagnaBoundaryInfo {
  currentSign: string;
  adjacentSign: string;
  degreeInSign: number;
  distanceDeg: number;
  direction: "early" | "late";
  shiftMinutes: number;
}

export function detectLagnaBoundary(
  sign: string,
  degreeInSign: number,
  thresholdDeg: number = 2.0,
): LagnaBoundaryInfo | null {
  const idx = ZODIAC_ORDER.indexOf(sign as (typeof ZODIAC_ORDER)[number]);
  if (idx === -1 || !Number.isFinite(degreeInSign)) {
    return null;
  }
  if (degreeInSign < thresholdDeg) {
    const prevIdx = (idx + 11) % 12;
    return {
      currentSign: sign,
      adjacentSign: ZODIAC_ORDER[prevIdx],
      degreeInSign,
      distanceDeg: Number(degreeInSign.toFixed(2)),
      direction: "early",
      shiftMinutes: -8,
    };
  }
  if (degreeInSign > 30 - thresholdDeg) {
    const nextIdx = (idx + 1) % 12;
    return {
      currentSign: sign,
      adjacentSign: ZODIAC_ORDER[nextIdx],
      degreeInSign,
      distanceDeg: Number((30 - degreeInSign).toFixed(2)),
      direction: "late",
      shiftMinutes: 8,
    };
  }
  return null;
}

export function shiftBirthMinutes(
  birth: BirthDataInput,
  deltaMinutes: number,
): BirthDataInput {
  const dt = new Date(
    Date.UTC(birth.year, birth.month - 1, birth.day, birth.hour, birth.minute + deltaMinutes),
  );
  return {
    ...birth,
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
    hour: dt.getUTCHours(),
    minute: dt.getUTCMinutes(),
  };
}

export type BoundaryKind = "Sign" | "Nakshatra" | "Navamsha";

export interface CuspBoundaryAlert {
  body: string;
  boundaryType: BoundaryKind;
  distanceDeg: number;
  degreeInSign: number;
  sign: string;
}

function distanceToGrid(longitude: number, stepDeg: number): number {
  const norm = ((longitude % 360) + 360) % 360;
  const rem = norm % stepDeg;
  return Math.min(rem, stepDeg - rem);
}

export function detectCuspBoundaries(
  chartData: Partial<Pick<ChartData, "ascendant" | "planets" | "rahu" | "ketu">> | null | undefined,
  thresholdDeg: number = 0.5,
): CuspBoundaryAlert[] {
  if (!chartData) return [];

  const bodies: Array<{ body: string; longitude: number; degreeInSign: number; sign: string }> = [];
  if (chartData.ascendant) {
    bodies.push({
      body: "Lagna",
      longitude: chartData.ascendant.longitude,
      degreeInSign: chartData.ascendant.degree_in_sign,
      sign: chartData.ascendant.sign,
    });
  }
  for (const p of chartData.planets || []) {
    bodies.push({
      body: p.name,
      longitude: p.longitude,
      degreeInSign: p.degree_in_sign,
      sign: p.sign,
    });
  }
  for (const node of [chartData.rahu, chartData.ketu]) {
    if (node) {
      bodies.push({
        body: node.name,
        longitude: node.longitude,
        degreeInSign: node.degree_in_sign,
        sign: node.sign,
      });
    }
  }

  const alerts: CuspBoundaryAlert[] = [];
  const grids: Array<{ kind: BoundaryKind; step: number }> = [
    { kind: "Sign", step: 30 },
    { kind: "Nakshatra", step: 40 / 3 },
    { kind: "Navamsha", step: 10 / 3 },
  ];

  for (const b of bodies) {
    if (!Number.isFinite(b.longitude)) continue;
    for (const g of grids) {
      const dist = distanceToGrid(b.longitude, g.step);
      if (dist < thresholdDeg) {
        alerts.push({
          body: b.body,
          boundaryType: g.kind,
          distanceDeg: Number(dist.toFixed(2)),
          degreeInSign: b.degreeInSign,
          sign: b.sign,
        });
        break;
      }
    }
  }

  return alerts;
}
