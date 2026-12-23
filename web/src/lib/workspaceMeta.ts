import type { WorkspaceId } from "./workspaceRouting";

export interface WorkspaceTabMeta {
  id: string;
  labelEn: string;
  labelNe: string;
  descEn: string;
  descNe: string;
}

export interface WorkspaceMeta {
  id: WorkspaceId;
  index: string;
  nameEn: string;
  nameNe: string;
  titleEn: string;
  titleNe: string;
  descEn: string;
  descNe: string;
  tabs: WorkspaceTabMeta[];
}

/**
 * Single source of truth for workspace titles, tab names and short blurbs.
 * The command palette, the workspace hero header and tests all read this
 * table, so a new tab only needs one entry here plus its view.
 */
export const WORKSPACE_META: Record<WorkspaceId, WorkspaceMeta> = {
  today: {
    id: "today",
    index: "01",
    nameEn: "Today",
    nameNe: "आज",
    titleEn: "Today's sky and almanac",
    titleNe: "आजको आकाश र पात्रो",
    descEn: "The daily panchanga, the Nepali Patro, auspicious windows and your personal rashifal.",
    descNe: "दैनिक पञ्चाङ्ग, नेपाली पात्रो, शुभ समय र तपाईंको व्यक्तिगत राशिफल।",
    tabs: [
      {
        id: "patro",
        labelEn: "Nepali Patro",
        labelNe: "नेपाली पात्रो",
        descEn: "Month grid in AD and Bikram Sambat. Tap any day to read its panchanga.",
        descNe: "AD र विक्रम सम्बतमा महिनाको पात्रो। कुनै दिन थिचेर त्यसको पञ्चाङ्ग हेर्नुहोस्।",
      },
      {
        id: "panchanga",
        labelEn: "Daily Panchanga",
        labelNe: "दैनिक पञ्चाङ्ग",
        descEn: "Tithi, vara, nakshatra, yoga and karana for the chosen day and place.",
        descNe: "छानिएको दिन र स्थानका लागि तिथि, वार, नक्षत्र, योग र करण।",
      },
      {
        id: "muhurtha",
        labelEn: "Muhurta & Hora",
        labelNe: "मुहूर्त र होरा",
        descEn: "Find clean windows for a new beginning, and check the current hora and choghadiya.",
        descNe: "नयाँ कामको लागि शुभ समय खोज्नुहोस् र हालको होरा तथा चौघडिया हेर्नुहोस्।",
      },
      {
        id: "rashi-fal",
        labelEn: "Rashi Fal",
        labelNe: "दैनिक राशिफल",
        descEn: "Daily, monthly and yearly reading from your Moon sign and current transits.",
        descNe: "चन्द्र राशि र हालको गोचरबाट दैनिक, मासिक र वार्षिक फलादेश।",
      },
    ],
  },
  kundali: {
    id: "kundali",
    index: "02",
    nameEn: "Kundali",
    nameNe: "कुण्डली",
    titleEn: "The birth chart, in full",
    titleNe: "जन्म कुण्डली, पूर्ण रूपमा",
    descEn: "Swiss Ephemeris calculations: vargas, strength, dashas, yogas and the printable Cheena.",
    descNe: "स्विस एफेमेरिस गणना: वर्ग, बल, दशा, योग र प्रिन्टयोग्य चिना।",
    tabs: [
      {
        id: "overview",
        labelEn: "Chart & Grahas",
        labelNe: "चार्ट र ग्रह",
        descEn: "D1 and comparison varga side by side, with graha placements, aspects and the planet table.",
        descNe: "D1 र तुलनात्मक वर्ग छेउछाउमा, ग्रह स्थिति, दृष्टि र ग्रह तालिकासहित।",
      },
      {
        id: "shadbala",
        labelEn: "Shadbala",
        labelNe: "षड्बल",
        descEn: "Six-fold planetary strength: Sthana, Dig, Kala, Cheshta, Naisargika and Drik bala.",
        descNe: "ग्रहको छ प्रकारको बल: स्थान, दिग्, काल, चेष्टा, नैसर्गिक र दृग्बल।",
      },
      {
        id: "bhava-chalit",
        labelEn: "Bhava Chalit",
        labelNe: "भाव चलित",
        descEn: "House cusps from the Sripati bhava chalit, with each planet's shifted house.",
        descNe: "श्रीपति भाव चलित अनुसार भाव कस्प र प्रत्येक ग्रहको सरेको भाव।",
      },
      {
        id: "kp",
        labelEn: "KP Sub-Lords",
        labelNe: "के.पी. (KP)",
        descEn: "Krishnamurti Paddhati sub-lords, house cusps and planetary significators.",
        descNe: "कृष्णमूर्ति पद्धतिका उपस्वामी, भाव कस्प र ग्रहका कारकत्व।",
      },
      {
        id: "ashtakavarga",
        labelEn: "Ashtakavarga",
        labelNe: "अष्टकवर्ग",
        descEn: "Bhinnashtakavarga and Sarvashtakavarga bindu scores across all twelve houses.",
        descNe: "बारह भावमा भिन्नाष्टकवर्ग र सर्वाष्टकवर्गको बिन्दु अंक।",
      },
      {
        id: "yogas",
        labelEn: "Yogas",
        labelNe: "योगहरू",
        descEn: "Classical planetary combinations found in the natal chart, with their meaning.",
        descNe: "जन्म कुण्डलीमा भेटिएका शास्त्रीय ग्रह योग र तिनको अर्थ।",
      },
      {
        id: "special-lagnas",
        labelEn: "Special Lagnas",
        labelNe: "विशेष लग्न",
        descEn: "Vishesha lagnas such as Hora, Ghati, Bhava, Vighati and Varnada.",
        descNe: "होरा, घटी, भाव, विघटी र वर्णदा जस्ता विशेष लग्नहरू।",
      },
      {
        id: "chakra",
        labelEn: "Chakras",
        labelNe: "चक्र",
        descEn: "Surya, Chandra and Nakshatra chakra placements for the chart.",
        descNe: "कुण्डली अनुसार सूर्य, चन्द्र र नक्षत्र चक्र स्थिति।",
      },
      {
        id: "varshaphal",
        labelEn: "Varshaphal",
        labelNe: "वर्षफल",
        descEn: "Annual solar-return chart for the running year, with Muntha and the year lord.",
        descNe: "चालु वर्षको वार्षिक सूर्य-प्रवेश कुण्डली, मुन्था र वर्षेशसहित।",
      },
      {
        id: "cheena",
        labelEn: "Cheena (PDF)",
        labelNe: "चिना (PDF)",
        descEn: "A print-ready Janma Patrika sheet to save as PDF and keep.",
        descNe: "PDF का रूपमा सुरक्षित गर्न मिल्ने प्रिन्टयोग्य जन्म पत्रिका।",
      },
    ],
  },
  timing: {
    id: "timing",
    index: "03",
    nameEn: "Timing",
    nameNe: "समय",
    titleEn: "Time, dasha and transits",
    titleNe: "समय, दशा र गोचर",
    descEn: "Read what is running now, when it changes, and how the sky meets your natal chart.",
    descNe: "अहिले के चलिरहेको छ, कहिले बदलिन्छ र आकाशले तपाईंको कुण्डलीसँग कसरी भेट्छ।",
    tabs: [
      {
        id: "dasha",
        labelEn: "Timing",
        labelNe: "दशा",
        descEn: "Vimshottari, Yogini and Tribhagi dashas with a clickable 120-year life timeline.",
        descNe: "विंशोत्तरी, योगिनी र त्रिभागी दशा, थिच्न मिल्ने १२० वर्षे जीवन समयरेखासहित।",
      },
      {
        id: "transits",
        labelEn: "Gochar & Sade Sati",
        labelNe: "गोचर र साढेसाती",
        descEn: "Live gochar positions, dated Sade Sati windows and the 30-day transit scanner.",
        descNe: "हालको गोचर स्थिति, मितिसहित साढेसाती अवधि र ३० दिने गोचर स्क्यानर।",
      },
    ],
  },
  milan: {
    id: "milan",
    index: "04",
    nameEn: "Match",
    nameNe: "मिलान",
    titleEn: "Matching and dosha checks",
    titleNe: "मिलान र दोष जाँच",
    descEn: "Compare two charts for marriage, then scan the active chart for the major doshas.",
    descNe: "विवाहका लागि दुई कुण्डली तुलना गर्नुहोस्, त्यसपछि मुख्य दोषहरू जाँच्नुहोस्।",
    tabs: [
      {
        id: "compatibility",
        labelEn: "Kundali Milan (Ashtakoota)",
        labelNe: "कुण्डली मिलान (अष्टकूट)",
        descEn: "36-point Ashtakoota score with each koota explained and a placement-checked Kuja dosha.",
        descNe: "३६ गुण अष्टकूट स्कोर, प्रत्येक कूटको व्याख्या र स्थिति-जाँचिएको कुज दोषसहित।",
      },
      {
        id: "doshas",
        labelEn: "Dosha Center",
        labelNe: "दोष विश्लेषण केन्द्र",
        descEn: "Mangalik dosha, Shani Sade Sati and Kalsarpa findings for the active chart.",
        descNe: "सक्रिय कुण्डलीको माङ्गलिक दोष, शनि साढेसाती र कालसर्प निष्कर्ष।",
      },
      {
        id: "kalsarp",
        labelEn: "Kalsarpa Analysis",
        labelNe: "कालसर्प योग",
        descEn: "Rahu–Ketu axis check with the Kalsarpa type and every graha's status.",
        descNe: "राहु–केतु अक्ष जाँच, कालसर्प प्रकार र हरेक ग्रहको स्थिति।",
      },
    ],
  },
  consult: {
    id: "consult",
    index: "05",
    nameEn: "Consult",
    nameNe: "परामर्श",
    titleEn: "Guided reading and remedies",
    titleNe: "मार्गदर्शन र उपाय",
    descEn: "Ask a question grounded in scripture and your chart, or find a traditional remedy.",
    descNe: "शास्त्र र तपाईंको कुण्डलीमा आधारित प्रश्न सोध्नुहोस्, वा पारम्परिक उपाय खोज्नुहोस्।",
    tabs: [
      {
        id: "ask",
        labelEn: "AI Consultation",
        labelNe: "AI ज्योतिष परामर्श",
        descEn: "Ask about career, relationships, health or timing. Answers cite your placements and dashas.",
        descNe: "करियर, सम्बन्ध, स्वास्थ्य वा समयबारे सोध्नुहोस्। उत्तरले तपाईंको स्थिति र दशा उद्धृत गर्छ।",
      },
      {
        id: "remedies",
        labelEn: "Remedies & Upayas",
        labelNe: "उपाय र लाल किताब",
        descEn: "Classical and Lal Kitab upayas, with a dated 43-day remedy plan for the active dasha.",
        descNe: "शास्त्रीय र लाल किताब उपाय, सक्रिय दशाका लागि मितिसहित ४३ दिने उपाय योजना।",
      },
      {
        id: "sapana-fal",
        labelEn: "Sapana Fal",
        labelNe: "सपना फल",
        descEn: "Look up a dream symbol and read its traditional meaning and tone.",
        descNe: "सपनामा देखिएको संकेत खोज्नुहोस् र त्यसको पारम्परिक अर्थ पढ्नुहोस्।",
      },
    ],
  },
};

export const WORKSPACE_ORDER: WorkspaceId[] = [
  "today",
  "kundali",
  "timing",
  "milan",
  "consult",
];

export function getWorkspaceMeta(workspace: WorkspaceId): WorkspaceMeta {
  return WORKSPACE_META[workspace];
}

export function getWorkspaceTabMeta(
  workspace: WorkspaceId,
  subTab: string,
): WorkspaceTabMeta | undefined {
  return WORKSPACE_META[workspace].tabs.find((tab) => tab.id === subTab);
}
