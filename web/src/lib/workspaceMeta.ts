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
    nameEn: "Planner",
    nameNe: "दैनिक योजना",
    titleEn: "Your day, planned from your chart",
    titleNe: "तपाईंको दिन, कुण्डलीबाट योजना",
    descEn: "Today's score, best windows, transits and panchanga from your chart. Nepali Patro, Panchanga, Muhurta and Rashi Fal stay one tap away.",
    descNe: "तपाईंको कुण्डलीबाट आजको अंक, राम्रो समय, गोचर र पञ्चाङ्ग। नेपाली पात्रो, पञ्चाङ्ग, मुहूर्त र राशिफल एकै ठाउँमा।",
    tabs: [
      {
        id: "planner",
        labelEn: "Planner",
        labelNe: "दैनिक योजना",
        descEn: "Day score with factor breakdown, focus line, top transits, best and avoid windows, and the panchanga strip.",
        descNe: "कारणसहित दिनको अंक, आजको केन्द्र, मुख्य गोचर, राम्रो र ध्यान दिनुपर्ने समय तथा पञ्चाङ्ग।",
      },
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
  calendar: {
    id: "calendar",
    index: "02",
    nameEn: "Calendar",
    nameNe: "पात्रो",
    titleEn: "A month of days, scored",
    titleNe: "महिनाभरका दिन, अंकसहित",
    descEn: "Month grid shaded by your daily score, with dasha changes and Saturn, Jupiter, Rahu and Ketu ingresses. Tap a day for its full planner.",
    descNe: "दैनिक अंक अनुसार छाया गरिएको महिनाको ग्रिड, दशा परिवर्तन र शनि, गुरु, राहु तथा केतुको प्रवेशसहित। कुनै दिन थिचेर पूरा योजना हेर्नुहोस्।",
    tabs: [
      {
        id: "month",
        labelEn: "Month view",
        labelNe: "महिना दृश्य",
        descEn: "Daily score grid with legend, event marks and a day detail panel.",
        descNe: "संकेत, घटना चिन्ह र दिनको विवरणसहित दैनिक अंकको ग्रिड।",
      },
    ],
  },
  goals: {
    id: "goals",
    index: "03",
    nameEn: "Goals",
    nameNe: "लक्ष्य",
    titleEn: "Plan with the sky, not against it",
    titleNe: "आकाशसँग मिलेर योजना",
    descEn: "Keep your goals and see the supportive periods in the next 90 days from house-lord transits and your running dasha.",
    descNe: "आफ्ना लक्ष्य राख्नुहोस् र भावेशको गोचर तथा चालु दशाबाट आगामी ९० दिनका सहयोगी समय हेर्नुहोस्।",
    tabs: [
      {
        id: "list",
        labelEn: "Goals",
        labelNe: "लक्ष्य",
        descEn: "Create goals by category and open the period timeline for each one.",
        descNe: "वर्ग अनुसार लक्ष्य बनाउनुहोस् र प्रत्येकको समयरेखा खोल्नुहोस्।",
      },
    ],
  },
  checkin: {
    id: "checkin",
    index: "04",
    nameEn: "Check-in",
    nameNe: "दैनिक टिपोट",
    titleEn: "How today felt, beside the score",
    titleNe: "आज कस्तो लाग्यो, अंकसँगै",
    descEn: "One-tap mood and energy, a short note, and 30 days of check-ins next to your computed daily score.",
    descNe: "एक थापमा मनोदशा र ऊर्जा, छोटो टिप्पणी र गणना गरिएको दैनिक अंकसँगै ३० दिनको टिपोट।",
    tabs: [
      {
        id: "log",
        labelEn: "Check-in",
        labelNe: "दैनिक टिपोट",
        descEn: "Today's check-in form and the 30-day score history.",
        descNe: "आजको टिपोट फारम र ३० दिनको अंक इतिहास।",
      },
    ],
  },
  kundali: {
    id: "kundali",
    index: "05",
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
    index: "06",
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
    index: "07",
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
    index: "08",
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
  "calendar",
  "goals",
  "checkin",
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
