/**
 * Plain-language guide data for the clickable Kundali.
 *
 * Written for a reader who knows no astrology: each house gets a life
 * theme, one everyday sentence and a few keywords; each graha gets one
 * line saying what it stands for. English and Nepali.
 */

export interface HouseGuide {
  titleEn: string;
  titleNe: string;
  descEn: string;
  descNe: string;
  keywordsEn: string[];
  keywordsNe: string[];
}

export const HOUSE_GUIDE: Record<number, HouseGuide> = {
  1: {
    titleEn: "Self and Identity",
    titleNe: "आफू र पहिचान",
    descEn: "You: your body, health, personality and how the world first sees you.",
    descNe: "तपाईं आफैँ: शरीर, स्वास्थ्य, व्यक्तित्व र संसारले पहिलो पटक कसरी देख्छ।",
    keywordsEn: ["Body", "Personality", "Health", "Vitality"],
    keywordsNe: ["शरीर", "व्यक्तित्व", "स्वास्थ्य", "ऊर्जा"],
  },
  2: {
    titleEn: "Wealth and Family",
    titleNe: "धन र परिवार",
    descEn: "Money you earn and keep, your family, your speech and what you value.",
    descNe: "कमाएर राख्ने धन, परिवार, बोली र तपाईंले मूल्य दिने कुरा।",
    keywordsEn: ["Money", "Family", "Speech", "Values"],
    keywordsNe: ["धन", "परिवार", "बोली", "मूल्य"],
  },
  3: {
    titleEn: "Courage and Communication",
    titleNe: "साहस र सञ्चार",
    descEn: "Your effort and initiative, siblings, writing, skills and short travel.",
    descNe: "प्रयास र पहल, दाजुभाइ-दिदीबहिनी, लेखन, सीप र छोटा यात्रा।",
    keywordsEn: ["Effort", "Siblings", "Skills", "Writing"],
    keywordsNe: ["प्रयास", "दाजुभाइ", "सीप", "लेखन"],
  },
  4: {
    titleEn: "Home and Peace of Mind",
    titleNe: "घर र मनको शान्ति",
    descEn: "Home, mother, property, vehicles and your inner sense of comfort.",
    descNe: "घर, आमा, सम्पत्ति, सवारी र भित्री आरामको अनुभूति।",
    keywordsEn: ["Home", "Mother", "Property", "Comfort"],
    keywordsNe: ["घर", "आमा", "सम्पत्ति", "आराम"],
  },
  5: {
    titleEn: "Creativity and Children",
    titleNe: "सिर्जना र सन्तान",
    descEn: "Children, romance, intelligence, learning and what you create for joy.",
    descNe: "सन्तान, प्रेम, बुद्धि, सिकाइ र खुसीका लागि सिर्जना गर्ने कुरा।",
    keywordsEn: ["Children", "Romance", "Intelligence", "Creativity"],
    keywordsNe: ["सन्तान", "प्रेम", "बुद्धि", "सिर्जना"],
  },
  6: {
    titleEn: "Daily Life and Health",
    titleNe: "दैनिक जीवन र स्वास्थ्य",
    descEn: "Work routine, health habits, debts, competition and problems you overcome.",
    descNe: "कामको दिनचर्या, स्वास्थ्य बानी, ऋण, प्रतिस्पर्धा र जित्ने समस्या।",
    keywordsEn: ["Routine", "Health", "Debt", "Competition"],
    keywordsNe: ["दिनचर्या", "स्वास्थ्य", "ऋण", "प्रतिस्पर्धा"],
  },
  7: {
    titleEn: "Partnership and Marriage",
    titleNe: "साझेदारी र विवाह",
    descEn: "Marriage, business partners and one-to-one relationships of every kind.",
    descNe: "विवाह, व्यापारिक साझेदार र सबै प्रकारका एक-एक सम्बन्ध।",
    keywordsEn: ["Marriage", "Partners", "Contracts", "Public"],
    keywordsNe: ["विवाह", "साझेदार", "सम्झौता", "जनता"],
  },
  8: {
    titleEn: "Transformation and the Hidden",
    titleNe: "परिवर्तन र लुकेका कुरा",
    descEn: "Sudden change, shared money, secrets, research and deep inner shifts.",
    descNe: "अचानक परिवर्तन, साझा धन, गोप्य कुरा, अनुसन्धान र गहिरो भित्री बदलाव।",
    keywordsEn: ["Change", "Secrets", "Shared money", "Research"],
    keywordsNe: ["परिवर्तन", "गोप्य", "साझा धन", "अनुसन्धान"],
  },
  9: {
    titleEn: "Luck and Higher Learning",
    titleNe: "भाग्य र उच्च शिक्षा",
    descEn: "Fortune, teachers and mentors, father, philosophy and long-distance travel.",
    descNe: "भाग्य, गुरु र मार्गदर्शक, बुबा, दर्शन र लामा यात्रा।",
    keywordsEn: ["Luck", "Teachers", "Father", "Philosophy"],
    keywordsNe: ["भाग्य", "गुरु", "बुबा", "दर्शन"],
  },
  10: {
    titleEn: "Career and Public Life",
    titleNe: "करियर र सार्वजनिक जीवन",
    descEn: "Your work in the world, reputation, authority and life direction.",
    descNe: "संसारमा तपाईंको काम, प्रतिष्ठा, अधिकार र जीवनको दिशा।",
    keywordsEn: ["Career", "Reputation", "Authority", "Direction"],
    keywordsNe: ["करियर", "प्रतिष्ठा", "अधिकार", "दिशा"],
  },
  11: {
    titleEn: "Gains and Community",
    titleNe: "लाभ र समुदाय",
    descEn: "Income and gains, friends, networks and hopes that come true.",
    descNe: "आम्दानी र लाभ, साथीहरू, सञ्जाल र पूरा हुने आशाहरू।",
    keywordsEn: ["Gains", "Friends", "Networks", "Hopes"],
    keywordsNe: ["लाभ", "साथी", "सञ्जाल", "आशा"],
  },
  12: {
    titleEn: "Rest, Foreign Lands and Release",
    titleNe: "विश्राम, विदेश र मुक्ति",
    descEn: "Sleep and rest, expenses, foreign places, solitude and letting go.",
    descNe: "निद्रा र विश्राम, खर्च, विदेशी ठाउँ, एकान्त र छोड्ने कला।",
    keywordsEn: ["Rest", "Expenses", "Foreign", "Solitude"],
    keywordsNe: ["विश्राम", "खर्च", "विदेश", "एकान्त"],
  },
};

export const PLANET_GUIDE: Record<string, { en: string; ne: string }> = {
  Sun: {
    en: "Soul, confidence and authority. Where the Sun sits, you want to shine and be recognised.",
    ne: "आत्मा, आत्मविश्वास र अधिकार। सूर्य भएको ठाउँमा तपाईं चम्किन र चिनिन चाहनुहुन्छ।",
  },
  Moon: {
    en: "Mind and feelings. The Moon shows what you need to feel safe and at home.",
    ne: "मन र भावना। चन्द्रमाले तपाईंलाई सुरक्षित र घरजस्तो महसुस गर्न के चाहिन्छ देखाउँछ।",
  },
  Mars: {
    en: "Energy, courage and drive. Mars shows where you fight, compete and take action.",
    ne: "ऊर्जा, साहस र जोश। मङ्गलले कहाँ लड्ने, प्रतिस्पर्धा गर्ने र कदम चाल्ने देखाउँछ।",
  },
  Mercury: {
    en: "Thinking and communication. Mercury shows how you learn, speak and do business.",
    ne: "सोच र सञ्चार। बुधले कसरी सिक्ने, बोल्ने र व्यापार गर्ने देखाउँछ।",
  },
  Jupiter: {
    en: "Wisdom, growth and luck. Jupiter expands and protects whatever it touches.",
    ne: "ज्ञान, वृद्धि र भाग्य। बृहस्पतिले छोएको कुरा बढाउँछ र रक्षा गर्छ।",
  },
  Venus: {
    en: "Love, beauty and comfort. Venus shows what you enjoy and who you are drawn to.",
    ne: "प्रेम, सौन्दर्य र आराम। शुक्रले के मन पर्छ र कोतिर आकर्षित हुनुहुन्छ देखाउँछ।",
  },
  Saturn: {
    en: "Discipline, patience and duty. Saturn slows things down so they are built to last.",
    ne: "अनुशासन, धैर्य र कर्तव्य। शनिले कुरा ढिलो गर्छ ताकि टिकाउ बनोस्।",
  },
  Rahu: {
    en: "Ambition and the unfamiliar. Rahu pulls you toward new experiences and big desires.",
    ne: "महत्त्वाकाङ्क्षा र अपरिचित कुरा। राहुले नयाँ अनुभव र ठूला इच्छातिर तान्छ।",
  },
  Ketu: {
    en: "Detachment and intuition. Ketu shows where you let go and look inward.",
    ne: "वैराग्य र अन्तर्ज्ञान। केतुले कहाँ छोड्ने र भित्र हेर्ने देखाउँछ।",
  },
  "North Node": {
    en: "Ambition and the unfamiliar. Rahu pulls you toward new experiences and big desires.",
    ne: "महत्त्वाकाङ्क्षा र अपरिचित कुरा। राहुले नयाँ अनुभव र ठूला इच्छातिर तान्छ।",
  },
  "South Node": {
    en: "Detachment and intuition. Ketu shows where you let go and look inward.",
    ne: "वैराग्य र अन्तर्ज्ञान। केतुले कहाँ छोड्ने र भित्र हेर्ने देखाउँछ।",
  },
};

export const SIGN_LORDS: Record<string, string> = {
  Aries: "Mars",
  Taurus: "Venus",
  Gemini: "Mercury",
  Cancer: "Moon",
  Leo: "Sun",
  Virgo: "Mercury",
  Libra: "Venus",
  Scorpio: "Mars",
  Sagittarius: "Jupiter",
  Capricorn: "Saturn",
  Aquarius: "Saturn",
  Pisces: "Jupiter",
};

export const ZODIAC_ORDER = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
];

/**
 * One-line plain-language meanings for the technical words an astrologer
 * or a first-time reader meets in the chart views. English and Nepali.
 */
export const KEY_TERMS: Record<string, { en: string; ne: string }> = {
  Lagna: {
    en: "Lagna (Ascendant): the zodiac sign rising on the eastern horizon at your birth. It is house 1 and sets the layout of the whole chart.",
    ne: "लग्न: जन्मको समयमा पूर्वी क्षितिजमा उदाएको राशि। यो पहिलो भाव हो र यसले सारा कुण्डलीको ढाँचा तय गर्छ।",
  },
  Dasha: {
    en: "Dasha: a timeline of planetary periods. Each planet rules a span of years, and the running period shows which themes are active now.",
    ne: "दशा: ग्रहहरूले पालैपालो शासन गर्ने वर्षहरूको समयरेखा। अहिले चलेको दशाले कुन विषय सक्रिय छ भनेर देखाउँछ।",
  },
  Yoga: {
    en: "Yoga: a named combination of planets or houses that classical texts say brings a particular result.",
    ne: "योग: शास्त्रमा भएका ग्रह वा भावको विशेष मेल, जसले निश्चित फल दिन्छ भनिन्छ।",
  },
  Dosha: {
    en: "Dosha: a pattern classical texts treat as a caution. Most doshas have cancellation rules and none is a curse.",
    ne: "दोष: शास्त्रले सतर्कता दिने ग्रह विन्यास। धेरै दोषका रद्द हुने नियम छन् र कुनै पनि श्राप होइन।",
  },
  Nakshatra: {
    en: "Nakshatra: one of 27 lunar mansions. Your birth star, taken from the Moon, sets the starting point of your Dasha.",
    ne: "नक्षत्र: २७ ताराहरूमध्ये जन्म चन्द्रमाले ओगटेको तारा। यही ताराले दशाको सुरुवात तय गर्छ।",
  },
  "Sade Sati": {
    en: "Sade Sati: the roughly seven-and-a-half-year cycle when Saturn passes the 12th, 1st and 2nd houses from your Moon. A time of change and maturity, not a curse.",
    ne: "साढे साती: शनि चन्द्रमाबाट १२, १ र २ नम्बर भाव हुँदै जाने करिब साढे सात वर्षको चक्र। परिवर्तन र परिपक्वताको समय, श्राप होइन।",
  },
  "Mangal Dosha": {
    en: "Mangal Dosha: Mars in houses 1, 4, 7, 8 or 10 from Lagna, Moon or Venus. Common, and classical rules can cancel it.",
    ne: "मङ्गल दोष: लग्न, चन्द्र वा शुक्रबाट मङ्गल १, ४, ७, ८ वा १० नम्बर भावमा हुनु। धेरैमा हुन्छ र शास्त्रीय नियमले रद्द गर्न सक्छ।",
  },
  Ashtakoota: {
    en: "Ashtakoota: the 36-point marriage matching system that compares the Moon and Nakshatra of two charts.",
    ne: "अष्टकूट: दुई कुण्डलीको चन्द्र र नक्षत्र तुलना गरी मिलान गर्ने ३६ अङ्कको परम्परागत विधि।",
  },
};
