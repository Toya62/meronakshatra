"""Deterministic opening reading for the chart screen.

Every line is built from the computed Swiss Ephemeris chart: the Lagna and its
lord, the Moon nakshatra and pada, the Sun, the running Vimshottari dasha and
the detected classical yogas. Nothing here guesses transits, dates or events.
The text is original and bilingual (English and Nepali).
"""

from __future__ import annotations

from datetime import date
from typing import Any

from pydantic import BaseModel, Field

from nakshatra.core import NAKSHATRAS, ChartData, PlanetPosition
from nakshatra.planner import NAKSHATRA_NE_LIST, PLANET_NE, SIGN_NE, clean_planet
from nakshatra.yogas import YogaResult

# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------


class InsightDasha(BaseModel):
    """Currently running Mahadasha and Antardasha with their real end dates."""

    mahadasha: str
    mahadasha_ne: str
    antardasha: str
    antardasha_ne: str
    md_end: str = ""
    ad_end: str = ""


class InsightSignal(BaseModel):
    """One chart fact shown as a small signal chip."""

    key: str
    label_en: str
    label_ne: str
    value_en: str
    value_ne: str
    note_en: str
    note_ne: str


class InsightYoga(BaseModel):
    """The strongest formed classical yoga for this chart."""

    name_en: str
    name_ne: str
    note_en: str
    note_ne: str


class ChartInsight(BaseModel):
    """Short chart-grounded reading shown when a reader opens their chart."""

    headline_en: str
    headline_ne: str
    hook_en: str
    hook_ne: str
    chapter_en: str
    chapter_ne: str
    ask_en: str
    ask_ne: str
    lagna: str
    lagna_ne: str
    lagna_lord: str
    moon_nakshatra: str
    moon_nakshatra_ne: str
    moon_pada: int = Field(ge=0, le=4)
    moon_sign: str
    moon_sign_ne: str
    sun_sign: str
    sun_sign_ne: str
    dasha: InsightDasha
    signals: list[InsightSignal] = Field(min_length=4, max_length=4)
    signature_yoga: InsightYoga | None = None
    basis_en: str
    basis_ne: str


class ChartInsightResponse(BaseModel):
    """API envelope for POST /chart/insight."""

    success: bool = True
    data: ChartInsight
    meta: dict[str, Any] = Field(default_factory=dict)


# ---------------------------------------------------------------------------
# Bilingual copy maps
# ---------------------------------------------------------------------------

# Lagna: (headline phrase, plain description). English and Nepali.
LAGNA_EN: dict[str, tuple[str, str]] = {
    "Aries": ("a bold start others remember", "you meet life head-on and set the pace"),
    "Taurus": ("steady taste that makes good things last", "you build comfort and trust slowly and well"),
    "Gemini": ("quick curiosity that links people and ideas", "you learn fast and connect what others keep apart"),
    "Cancer": ("a protective heart that reads the room", "you feel the weather of a place before anyone speaks"),
    "Leo": ("warm authority that grows steadier with time", "you shine best when you lead with generosity"),
    "Virgo": ("a precise eye that turns care into craft", "you notice the small detail that makes a thing work"),
    "Libra": ("a fair mind that makes harmony feel natural", "you weigh every side and bring people to the table"),
    "Scorpio": ("a deep focus that transforms what it touches", "you go past the surface and stay loyal to what you find"),
    "Sagittarius": ("a seeking spirit that turns belief into direction", "you aim at a bigger horizon and pull others along"),
    "Capricorn": ("quiet endurance that climbs one true step at a time", "you carry responsibility early and build things that last"),
    "Aquarius": ("an original mind that thinks ahead for the group", "you see the pattern others miss and stand by your own view"),
    "Pisces": ("a gentle imagination that connects what others divide", "you feel the whole picture and heal what is unspoken"),
}

LAGNA_NE: dict[str, tuple[str, str]] = {
    "Aries": ("साहसी सुरुवात, जो अरूको सम्झनामा रहन्छ", "तपाईं जीवनको सामना सिधै गर्नुहुन्छ र गति तय गर्नुहुन्छ"),
    "Taurus": ("स्थिर रुचि, जसले असल कुरालाई टिकाउ बनाउँछ", "तपाईं आराम र विश्वासलाई बिस्तारै र राम्रोसँग बनाउनुहुन्छ"),
    "Gemini": ("चाँडो जिज्ञासा, जसले मानिस र विचार जोड्छ", "तपाईं छिटो सिक्नुहुन्छ र अरूले अलग राखेका कुरा जोड्नुहुन्छ"),
    "Cancer": ("रक्षात्मक मन, जसले कोठाको भाव पढ्छ", "कसैले बोल्नुअघि नै तपाईं ठाउँको मूड बुझ्नुहुन्छ"),
    "Leo": ("न्यानो अधिकार, जो समयसँगै अझ स्थिर हुन्छ", "उदारताका साथ नेतृत्व गर्दा तपाईं सबैभन्दा राम्रो चम्कनुहुन्छ"),
    "Virgo": ("सूक्ष्म दृष्टि, जसले हेरचाहलाई सीप बनाउँछ", "कुनै कुरा राम्रोसँग चल्ने सानो विवरण तपाईंले भेट्टाउनुहुन्छ"),
    "Libra": ("निष्पक्ष मन, जसले सामञ्जस्य स्वाभाविक बनाउँछ", "तपाईं हरेक पक्ष तौलनुहुन्छ र मानिसलाई एउटै टेबलमा ल्याउनुहुन्छ"),
    "Scorpio": ("गहिरो एकाग्रता, जसले छोएको कुरा रूपान्तरण गर्छ", "तपाईं सतहभन्दा तल पुग्नुहुन्छ र भेटेको कुरामा वफादार रहनुहुन्छ"),
    "Sagittarius": ("खोजी मन, जसले विश्वासलाई दिशा बनाउँछ", "तपाईं ठूलो क्षितिज लक्ष्य राख्नुहुन्छ र अरूलाई पनि साथमा तान्नुहुन्छ"),
    "Capricorn": ("शान्त धैर्य, जसले एक-एक सही कदमले माथि पुर्‍याउँछ", "तपाईंले सानै उमेरमा जिम्मेवारी बोक्नुहुन्छ र टिकाउ कुरा बनाउनुहुन्छ"),
    "Aquarius": ("मौलिक मन, जसले समूहको लागि अगाडि सोच्छ", "अरूले नदेखेको ढाँचा तपाईं देख्नुहुन्छ र आफ्नो दृष्टिमा अडिग रहनुहुन्छ"),
    "Pisces": ("कोमल कल्पना, जसले अरूले छुट्याएको कुरा जोड्छ", "तपाईं पूरै चित्र महसुस गर्नुहुन्छ र नभनिएको पीडा निको पार्नुहुन्छ"),
}

HOUSE_THEME_EN: dict[int, str] = {
    1: "self, health and presence",
    2: "money, family and speech",
    3: "courage, skills and communication",
    4: "home, mother and inner peace",
    5: "creativity, learning and children",
    6: "routine, service and overcoming obstacles",
    7: "partnership, marriage and public dealing",
    8: "change, research and shared resources",
    9: "fortune, teachers and higher learning",
    10: "career, reputation and public life",
    11: "gains, friends and long-term wishes",
    12: "rest, foreign places and letting go",
}

HOUSE_THEME_NE: dict[int, str] = {
    1: "आफू, स्वास्थ्य र उपस्थितिमा",
    2: "धन, परिवार र बोलीमा",
    3: "साहस, सीप र सञ्चारमा",
    4: "घर, आमा र भित्री शान्तिमा",
    5: "सिर्जना, सिकाइ र सन्तानमा",
    6: "दिनचर्या, सेवा र अवरोध पार गर्ने काममा",
    7: "साझेदारी, विवाह र सार्वजनिक व्यवहारमा",
    8: "परिवर्तन, अनुसन्धान र साझा स्रोतमा",
    9: "भाग्य, गुरु र उच्च शिक्षामा",
    10: "करियर, प्रतिष्ठा र सार्वजनिक जीवनमा",
    11: "लाभ, मित्र र दीर्घकालीन इच्छामा",
    12: "विश्राम, विदेश र छोड्ने कलामा",
}

HOUSE_ORD_NE: dict[int, str] = {
    1: "पहिलो",
    2: "दोस्रो",
    3: "तेस्रो",
    4: "चौथो",
    5: "पाँचौँ",
    6: "छैटौँ",
    7: "सातौँ",
    8: "आठौँ",
    9: "नवौँ",
    10: "दशौँ",
    11: "एघारौँ",
    12: "बाह्रौँ",
}

# 27 nakshatras in the same order as nakshatra.core.NAKSHATRAS.
NAKSHATRA_GIFT_EN: dict[str, str] = {
    "Ashwini": "you move first and bring others along",
    "Bharani": "you carry creative fire and a strong sense of what is worth holding",
    "Krittika": "you cut through confusion with a sharp, protective honesty",
    "Rohini": "you make things grow and give them a beautiful, lasting shape",
    "Mrigashira": "your curiosity keeps searching until it finds the gentle answer",
    "Ardra": "you meet storms head-on and come out clearer",
    "Punarvasu": "you have a gift for renewal and returning to what is good",
    "Pushya": "you nurture others with steady care and quiet discipline",
    "Ashlesha": "you read what is unspoken and hold deep focus",
    "Magha": "you carry ancestral pride and a natural sense of place",
    "Purva Phalguni": "you bring play, warmth and generous style into the room",
    "Uttara Phalguni": "you turn goodwill into steady, dependable partnership",
    "Hasta": "your hands are skilled and your humour lightens heavy work",
    "Chitra": "you design life with an eye for craft and brilliant detail",
    "Swati": "you find your own direction and trade ideas with ease",
    "Vishakha": "you aim high and gather strength through focused determination",
    "Anuradha": "you build loyal bonds and keep going with quiet devotion",
    "Jyeshtha": "you protect what matters and carry responsibility with courage",
    "Mula": "you go to the root and are not afraid to begin again",
    "Purva Ashadha": "you speak with conviction and lift others with your belief",
    "Uttara Ashadha": "you win through integrity and steady, unhurried effort",
    "Shravana": "you listen closely and learn what others only hear",
    "Dhanishta": "you have rhythm, ambition and a feel for lasting value",
    "Shatabhisha": "you heal and solve what is hidden with a calm, original mind",
    "Purva Bhadrapada": "you carry intensity with vision and a spark for transformation",
    "Uttara Bhadrapada": "you bring patience, depth and a calm that steadies others",
    "Revati": "you guide others gently and protect the ones who are still growing",
}

NAKSHATRA_GIFT_NE: dict[str, str] = {
    "Ashwini": "तपाईं पहिले कदम चाल्नुहुन्छ र अरूलाई साथमा लैजानुहुन्छ",
    "Bharani": "तपाईंभित्र सिर्जनशील आगो र मूल्यवान कुरा सम्हाल्ने बल छ",
    "Krittika": "तपाईं स्पष्ट र रक्षात्मक इमानदारीले भ्रम काट्नुहुन्छ",
    "Rohini": "तपाईं कुराहरू हुर्काउनुहुन्छ र तिनलाई सुन्दर, टिकाउ रूप दिनुहुन्छ",
    "Mrigashira": "तपाईंको जिज्ञासा कोमल उत्तर नभेटेसम्म खोजिरहन्छ",
    "Ardra": "तपाईं आँधीको सामना गर्नुहुन्छ र अझ स्पष्ट भएर निस्कनुहुन्छ",
    "Punarvasu": "तपाईंमा नवीकरण र असल कुरामा फर्किने वरदान छ",
    "Pushya": "तपाईं स्थिर हेरचाह र शान्त अनुशासनले अरूको पालनपोषण गर्नुहुन्छ",
    "Ashlesha": "तपाईं नभनिएका कुरा पढ्नुहुन्छ र गहिरो एकाग्रता राख्नुहुन्छ",
    "Magha": "तपाईंसँग पुर्खाको गौरव र आफ्नो स्थानको स्वाभाविक बोध छ",
    "Purva Phalguni": "तपाईं कोठामा खेल, न्यानोपन र उदार शैली ल्याउनुहुन्छ",
    "Uttara Phalguni": "तपाईं सद्भावलाई स्थिर र भरपर्दो साझेदारीमा बदल्नुहुन्छ",
    "Hasta": "तपाईंका हात सिपालु छन् र हँसिलोपनले गह्रौं काम हल्का बनाउँछ",
    "Chitra": "तपाईं सीप र चम्किलो विवरणप्रति आँखा राखेर जीवन सजाउनुहुन्छ",
    "Swati": "तपाईं आफ्नै दिशा भेट्टाउनुहुन्छ र विचारको कारोबार सजिलै गर्नुहुन्छ",
    "Vishakha": "तपाईं उच्च लक्ष्य राख्नुहुन्छ र एकाग्र सङ्कल्पले बल जम्मा गर्नुहुन्छ",
    "Anuradha": "तपाईं वफादार सम्बन्ध बनाउनुहुन्छ र शान्त समर्पणले अगाडि बढ्नुहुन्छ",
    "Jyeshtha": "तपाईं महत्त्वपूर्ण कुराको रक्षा गर्नुहुन्छ र साहसका साथ जिम्मेवारी बोक्नुहुन्छ",
    "Mula": "तपाईं जरासम्म पुग्नुहुन्छ र फेरि सुरु गर्न डराउनुहुन्न",
    "Purva Ashadha": "तपाईं दृढताका साथ बोल्नुहुन्छ र आफ्नो विश्वासले अरूलाई उठाउनुहुन्छ",
    "Uttara Ashadha": "तपाईं इमानदारी र स्थिर, हतार नगरी गरिने प्रयासले जित्नुहुन्छ",
    "Shravana": "तपाईं ध्यान दिएर सुन्नुहुन्छ र अरूले मात्र सुनेका कुराबाट सिक्नुहुन्छ",
    "Dhanishta": "तपाईंसँग लय, महत्त्वाकाङ्क्षा र टिकाउ मूल्यको बोध छ",
    "Shatabhisha": "तपाईं शान्त र मौलिक दिमागले लुकेका कुरा निको पार्नुहुन्छ र समाधान गर्नुहुन्छ",
    "Purva Bhadrapada": "तपाईं तीव्रतालाई दूरदृष्टि र रूपान्तरणको चिनगारीसहित बोक्नुहुन्छ",
    "Uttara Bhadrapada": "तपाईं धैर्य, गहिराइ र अरूलाई स्थिर बनाउने शान्ति ल्याउनुहुन्छ",
    "Revati": "तपाईं अरूलाई कोमलतासाथ मार्गदर्शन गर्नुहुन्छ र हुर्किरहेकालाई जोगाउनुहुन्छ",
}

# Dasha lord chapter themes.
DASHA_THEME_EN: dict[str, str] = {
    "Sun": "visibility, purpose and leadership",
    "Moon": "feelings, home and public connection",
    "Mars": "courage, effort and decisive action",
    "Mercury": "learning, communication and trade",
    "Jupiter": "growth, guidance and opportunity",
    "Venus": "relationships, comfort and creative work",
    "Saturn": "discipline, patience and long-term building",
    "Rahu": "ambition, unusual openings and new territory",
    "Ketu": "release, research and inner focus",
}

DASHA_THEME_NE: dict[str, str] = {
    "Sun": "दृश्यता, उद्देश्य र नेतृत्व",
    "Moon": "भावना, घर र जनसम्पर्क",
    "Mars": "साहस, प्रयास र निर्णायक कदम",
    "Mercury": "सिकाइ, सञ्चार र व्यापार",
    "Jupiter": "वृद्धि, मार्गदर्शन र अवसर",
    "Venus": "सम्बन्ध, आराम र सिर्जनशील काम",
    "Saturn": "अनुशासन, धैर्य र दीर्घकालीन निर्माण",
    "Rahu": "महत्त्वाकाङ्क्षा, असामान्य अवसर र नयाँ क्षेत्र",
    "Ketu": "वैराग्य, अनुसन्धान र भित्री एकाग्रता",
}

# Yoga name snippets in Nepali, checked in order (most specific first).
YOGA_NE_NAMES: list[tuple[str, str]] = [
    ("Maha Dhana", "महा धन योग"),
    ("Dhana Yoga", "धन योग"),
    ("Kendra-Trikona Raja", "केन्द्र-त्रिकोण राज योग"),
    ("Neechabhanga", "नीचभङ्ग राज योग"),
    ("Gaja Kesari", "गजकेसरी योग"),
    ("Ruchaka", "रुचक योग"),
    ("Bhadra", "भद्र योग"),
    ("Hamsa", "हंस योग"),
    ("Malavya", "मालव्य योग"),
    ("Sasa", "शश योग"),
    ("Budhaditya", "बुधादित्य योग"),
    ("Chandra Mangala", "चन्द्र मङ्गल योग"),
    ("Sunapha", "सुनफा योग"),
    ("Anapha", "अनफा योग"),
    ("Dhurdhura", "दुरुधरा योग"),
    ("Ubhayachari", "उभयचरी योग"),
    ("Vesi", "वेशी योग"),
    ("Vasi", "वासी योग"),
    ("Harsha", "हर्ष योग"),
    ("Sarala", "सरल योग"),
    ("Vimala", "विमल योग"),
    ("Amala", "अमल योग"),
    ("Kemadruma Bhanga", "केमद्रुम भङ्ग योग"),
    ("Kemadruma", "केमद्रुम योग"),
    ("Parivartana", "परिवर्तन योग"),
    ("Chandradhi", "चन्द्राधि योग"),
]

YOGA_CATEGORY_NE: dict[str, str] = {
    "Raja Yoga": "राज योग",
    "Dhana Yoga": "धन योग",
    "Pancha Mahapurusha": "पञ्च महापुरुष योग",
    "Gaja Kesari": "गजकेसरी योग",
    "Neechabhanga Raja Yoga": "नीचभङ्ग राज योग",
    "Kemadruma & Bhanga": "केमद्रुम योग",
    "Chandra (Lunar) Yoga": "चन्द्र योग",
    "Surya (Solar) Yoga": "सूर्य योग",
    "Viparita Raja Yoga": "विपरीत राज योग",
    "Parivartana Yoga": "परिवर्तन योग",
}

# Yoga family: (short effect EN, short effect NE, priority).
YOGA_FAMILIES: tuple[tuple[str, str, str, int], ...] = (
    ("dhana", "steady earning capacity and resource-building", "स्थिर कमाइ र स्रोत निर्माणको क्षमता", 100),
    ("raja", "leadership and rising responsibility", "नेतृत्व र बढ्दो जिम्मेवारी", 95),
    ("neechabhanga", "a rough start that matures into strength", "कठिन सुरुवात जो परिपक्व भएर बल बन्छ", 90),
    ("mahapurusha", "a strong natural presence and self-made dignity", "बलियो स्वाभाविक उपस्थिति र स्वनिर्मित गरिमा", 90),
    ("gaja", "reputation that grows through wisdom and persistence", "बुद्धि र धैर्यबाट बढ्ने प्रतिष्ठा", 85),
    ("surya", "confidence and clarity of purpose", "आत्मविश्वास र उद्देश्यको स्पष्टता", 60),
    ("chandra", "emotional balance and inner resourcefulness", "भावनात्मक सन्तुलन र भित्री स्रोतशक्ति", 55),
    ("viparita", "the ability to turn a difficult placement into quiet gains", "कठिन स्थितिलाई शान्त लाभमा बदल्ने क्षमता", 50),
)

NUM_NE = str.maketrans("0123456789", "०१२३४५६७८९")

DIGNITY_NE: dict[str, str] = {
    "exalted": "उच्च",
    "own sign": "स्वराशि",
    "debilitated": "नीच",
    "neutral": "सम",
    "friendly": "मैत्रीपूर्ण",
    "enemy": "शत्रु",
    "combust": "अस्त",
    "retrograde": "वक्री",
}


# ---------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------


def _ordinal(number: int) -> str:
    if 11 <= (number % 100) <= 13:
        return f"{number}th"
    suffix = {1: "st", 2: "nd", 3: "rd"}.get(number % 10, "th")
    return f"{number}{suffix}"


def _num_ne(number: int) -> str:
    return str(number).translate(NUM_NE)


def _nakshatra_ne(name: str) -> str:
    for index, (en_name, _lord) in enumerate(NAKSHATRAS):
        if en_name == name:
            return NAKSHATRA_NE_LIST[index]
    return name


def _planet_ne(name: str) -> str:
    cleaned = clean_planet(name)
    return PLANET_NE.get(cleaned, cleaned)


def _sign_ne(sign: str) -> str:
    return SIGN_NE.get(sign, sign)


def _find_planet(chart: ChartData, name: str) -> PlanetPosition | None:
    wanted = name.lower()
    for body in [*chart.planets, chart.rahu, chart.ketu, chart.ascendant]:
        if body is not None and body.name.lower() == wanted:
            return body
    aliases = {
        "rahu": ("north node",),
        "ketu": ("south node",),
        "north node": ("rahu",),
        "south node": ("ketu",),
    }
    for alias in aliases.get(wanted, ()):
        for body in [*chart.planets, chart.rahu, chart.ketu]:
            if body is not None and body.name.lower() == alias:
                return body
    return None


def _coerce_yoga(raw: Any) -> YogaResult | None:
    if isinstance(raw, YogaResult):
        return raw
    if isinstance(raw, dict):
        try:
            return YogaResult.model_validate(raw)
        except Exception:
            return None
    return None


def _yoga_family(yoga: YogaResult) -> tuple[str, str, str, int]:
    """Return (family key, effect EN, effect NE, priority) for a yoga."""
    name = yoga.name.lower()
    category = yoga.category.value if hasattr(yoga.category, "value") else str(yoga.category)
    if "dhana" in name or category == "Dhana Yoga":
        family = "dhana"
    elif "neechabhanga" in name:
        family = "neechabhanga"
    elif "raja" in name or category == "Raja Yoga":
        family = "raja"
    elif category == "Pancha Mahapurusha":
        family = "mahapurusha"
    elif "gaja" in name or category == "Gaja Kesari":
        family = "gaja"
    elif category == "Surya (Solar) Yoga":
        family = "surya"
    elif category == "Chandra (Lunar) Yoga":
        family = "chandra"
    elif category == "Viparita Raja Yoga":
        family = "viparita"
    else:
        family = "other"
    for key, effect_en, effect_ne, priority in YOGA_FAMILIES:
        if key == family:
            return family, effect_en, effect_ne, priority
    return family, "a distinctive classical strength", "एक विशिष्ट शास्त्रीय बल", 20


def _strength_rank(strength: str) -> int:
    lowered = strength.lower()
    if "strong" in lowered:
        return 3
    if "moderate" in lowered:
        return 2
    if "mild" in lowered:
        return 1
    return 0


def _select_signature_yoga(chart: ChartData) -> YogaResult | None:
    """Pick the strongest formed, uncancelled yoga by classical family."""
    try:
        raw_yogas = chart.get_yogas()
    except Exception:
        return None
    best: YogaResult | None = None
    best_key: tuple[int, int, int] | None = None
    for index, raw in enumerate(raw_yogas or []):
        yoga = _coerce_yoga(raw)
        if yoga is None or not yoga.is_formed:
            continue
        if yoga.strength.lower() in ("cancelled", "canceled"):
            continue
        _family, _en, _ne, priority = _yoga_family(yoga)
        key = (priority, _strength_rank(yoga.strength), -index)
        if best_key is None or key > best_key:
            best = yoga
            best_key = key
    return best


def _yoga_ne(yoga: YogaResult) -> str:
    name = yoga.name
    for snippet, nepali in YOGA_NE_NAMES:
        if snippet.lower() in name.lower():
            return nepali
    category = yoga.category.value if hasattr(yoga.category, "value") else str(yoga.category)
    return YOGA_CATEGORY_NE.get(category, "शुभ योग")


def _lagna_line_en(
    lagna: str, lagna_desc: str, lord: str, lord_house: int | None
) -> str:
    if lord_house is not None and 1 <= lord_house <= 12:
        theme = HOUSE_THEME_EN[lord_house]
        return (
            f"{lagna} rises with {lagna_desc}, and your Lagna lord {lord} sits in the "
            f"{_ordinal(lord_house)} house, turning that energy toward {theme}."
        )
    return f"{lagna} rises with {lagna_desc}, and your Lagna lord is {lord}."


def _lagna_line_ne(
    lagna: str, lagna_desc: str, lord: str, lord_house: int | None
) -> str:
    lagna_ne = _sign_ne(lagna)
    lord_ne = _planet_ne(lord)
    if lord_house is not None and 1 <= lord_house <= 12:
        theme = HOUSE_THEME_NE[lord_house]
        ord_ne = HOUSE_ORD_NE[lord_house]
        return (
            f"{lagna_ne} लग्नमा {lagna_desc}, र लग्नेश {lord_ne} {ord_ne} भावमा छन्, "
            f"जसले त्यो ऊर्जालाई {theme} मोड्छ।"
        )
    return f"{lagna_ne} लग्नमा {lagna_desc}, र लग्नेश {lord_ne} हुन्।"


# ---------------------------------------------------------------------------
# Main builder
# ---------------------------------------------------------------------------


def build_chart_insight(chart: ChartData, as_of: date | None = None) -> ChartInsight:
    """Build the opening chart reading from computed chart facts only.

    ``as_of`` is accepted for callers that pass a reading date. The running
    dasha comes from the chart itself (``chart.dashas.current_md/current_ad``),
    so the output does not depend on the wall clock.
    """
    _ = as_of
    asc = chart.ascendant
    lagna = asc.sign or ""
    lagna_lord = asc.sign_lord or ""
    moon = _find_planet(chart, "Moon")
    sun = _find_planet(chart, "Sun")
    moon_nakshatra = (moon.nakshatra if moon and moon.nakshatra else "") or ""
    if not moon_nakshatra and chart.dashas is not None:
        moon_nakshatra = chart.dashas.birth_nakshatra or ""
    moon_pada = int(moon.pada) if moon and moon.pada else 0
    moon_sign = moon.sign if moon else ""
    sun_sign = sun.sign if sun else ""
    sun_house = sun.house if sun else None
    moon_sign_ne = _sign_ne(moon_sign) if moon_sign else ""
    sun_sign_ne = _sign_ne(sun_sign) if sun_sign else ""
    lagna_ne = _sign_ne(lagna) if lagna else ""
    moon_nakshatra_ne = _nakshatra_ne(moon_nakshatra) if moon_nakshatra else ""

    # Dasha facts.
    dashas = chart.dashas
    md_raw = dashas.current_md.lord if dashas and dashas.current_md else ""
    ad_raw = dashas.current_ad.lord if dashas and dashas.current_ad else ""
    md = clean_planet(md_raw) if md_raw else ""
    ad = clean_planet(ad_raw) if ad_raw else ""
    md_end = (dashas.current_md.end or "")[:10] if dashas and dashas.current_md else ""
    ad_end = (dashas.current_ad.end or "")[:10] if dashas and dashas.current_ad else ""
    dasha = InsightDasha(
        mahadasha=md or "Not available",
        mahadasha_ne=_planet_ne(md) if md else "उपलब्ध छैन",
        antardasha=ad or "Not available",
        antardasha_ne=_planet_ne(ad) if ad else "उपलब्ध छैन",
        md_end=md_end,
        ad_end=ad_end,
    )

    # Lagna profile.
    phrase_en, lagna_desc_en = LAGNA_EN.get(
        lagna, ("a chart with its own quiet rhythm", "you carry a steady presence")
    )
    phrase_ne, lagna_desc_ne = LAGNA_NE.get(
        lagna, ("आफ्नै शान्त लय भएको कुण्डली", "तपाईं स्थिर उपस्थिति बोक्नुहुन्छ")
    )
    lord_body = _find_planet(chart, lagna_lord) if lagna_lord else None
    lord_house = lord_body.house if lord_body else None

    # Headline: Lagna + Moon nakshatra + a memorable lagna phrase.
    if moon_nakshatra:
        headline_en = f"A {lagna} Lagna, {moon_nakshatra} Moon: {phrase_en}."
        headline_ne = f"{lagna_ne} लग्न, {moon_nakshatra_ne} चन्द्र: {phrase_ne}।"
    else:
        headline_en = f"A {lagna} Lagna: {phrase_en}."
        headline_ne = f"{lagna_ne} लग्न: {phrase_ne}।"

    # Hook sentence 1: Lagna and Lagna lord placement.
    lagna_sentence_en = _lagna_line_en(lagna, lagna_desc_en, lagna_lord or "the Lagna lord", lord_house)
    lagna_sentence_ne = _lagna_line_ne(lagna, lagna_desc_ne, lagna_lord or "लग्नेश", lord_house)

    # Hook sentence 2: Moon nakshatra and pada.
    if moon_nakshatra and moon_sign:
        gift_en = NAKSHATRA_GIFT_EN.get(moon_nakshatra, "your instinct for timing runs deep")
        gift_ne = NAKSHATRA_GIFT_NE.get(moon_nakshatra, "तपाईंको समय बुझ्ने सहज बोध गहिरो छ")
        moon_sentence_en = (
            f"The Moon rests in {moon_nakshatra} pada {moon_pada} in {moon_sign}, so {gift_en}."
        )
        moon_sentence_ne = (
            f"चन्द्रमा {moon_sign_ne} राशिको {moon_nakshatra_ne} नक्षत्र, पद {_num_ne(moon_pada)} मा छ, "
            f"त्यसैले {gift_ne}।"
        )
    else:
        moon_sentence_en = "The Moon placement is not available in this chart."
        moon_sentence_ne = "यो कुण्डलीमा चन्द्रको स्थिति उपलब्ध छैन।"

    # Hook sentence 3 and signature yoga: strongest classical yoga, else Sun.
    signature = _select_signature_yoga(chart)
    signature_yoga: InsightYoga | None = None
    if signature is not None:
        _family, effect_en, effect_ne, _priority = _yoga_family(signature)
        yoga_ne = _yoga_ne(signature)
        signature_yoga = InsightYoga(
            name_en=signature.name,
            name_ne=yoga_ne,
            note_en=(
                f"{signature.name} is formed in your chart, a classical signature of {effect_en}."
            ),
            note_ne=f"{yoga_ne} तपाईंको कुण्डलीमा बनेको छ, जुन {effect_ne}को शास्त्रीय सङ्केत हो।",
        )
        third_en = f"Your chart also carries {signature.name}, a classical signature of {effect_en}."
        third_ne = f"तपाईंको कुण्डलीमा {yoga_ne} पनि छ, जुन {effect_ne}को शास्त्रीय सङ्केत हो।"
    elif sun is not None and 1 <= sun.house <= 12:
        theme_en = HOUSE_THEME_EN[sun.house]
        theme_ne = HOUSE_THEME_NE[sun.house]
        third_en = (
            f"With the Sun in {sun_sign} in the {_ordinal(sun.house)} house, your sense of "
            f"purpose grows through {theme_en}."
        )
        third_ne = (
            f"सूर्य {sun_sign_ne} राशिमा {HOUSE_ORD_NE[sun.house]} भावमा छ, त्यसैले तपाईंको "
            f"उद्देश्यको बोध {theme_ne} बलियो हुन्छ।"
        )
    else:
        third_en = "Read the Sun and Lagna together to see where your purpose grows."
        third_ne = "तपाईंको उद्देश्य कहाँ बलियो हुन्छ हेर्न सूर्य र लग्नलाई सँगै पढ्नुहोस्।"

    hook_en = " ".join([lagna_sentence_en, moon_sentence_en, third_en])
    hook_ne = " ".join([lagna_sentence_ne, moon_sentence_ne, third_ne])

    # Current chapter from the running dasha lords.
    if md and ad:
        md_theme_en = DASHA_THEME_EN.get(md, "a distinct phase of growth")
        ad_theme_en = DASHA_THEME_EN.get(ad, "its own quiet emphasis")
        md_theme_ne = DASHA_THEME_NE.get(md, "वृद्धिको छुट्टै चरण")
        ad_theme_ne = DASHA_THEME_NE.get(ad, "आफ्नै शान्त जोड")
        chapter_en = (
            f"Your current chapter is {md} Mahadasha with {ad} Antardasha: {md_theme_en}, "
            f"expressed through {ad_theme_en}."
        )
        chapter_ne = (
            f"हालको अध्याय {_planet_ne(md)} महादशा र {_planet_ne(ad)} अन्तर्दशाको हो: "
            f"{md_theme_ne}, जुन {ad_theme_ne}मार्फत व्यक्त हुन्छ।"
        )
        ask_en = (
            f"How do my {lagna} Lagna and {moon_nakshatra or 'Moon'} Moon shape the next year "
            f"under {md} Mahadasha and {ad} Antardasha?"
        )
        ask_ne = (
            f"मेरो {lagna_ne} लग्न र {moon_nakshatra_ne or 'चन्द्र'} चन्द्रले {_planet_ne(md)} महादशा "
            f"र {_planet_ne(ad)} अन्तर्दशामा आउँदो वर्ष कसरी आकार दिन्छ?"
        )
        dasha_value_en = f"{md} / {ad}"
        dasha_value_ne = f"{_planet_ne(md)} / {_planet_ne(ad)}"
        dasha_note_en = f"Mahadasha to {md_end}; Antardasha to {ad_end}."
        dasha_note_ne = (
            f"महादशा {md_end} सम्म; अन्तर्दशा {ad_end} सम्म।"
        )
    else:
        chapter_en = "Dasha data is not available in this chart."
        chapter_ne = "यो कुण्डलीमा दशाको विवरण उपलब्ध छैन।"
        ask_en = f"How do my {lagna} Lagna and {moon_nakshatra or 'Moon'} Moon shape my chart?"
        ask_ne = f"मेरो {lagna_ne} लग्न र {moon_nakshatra_ne or 'चन्द्र'} चन्द्रले मेरो कुण्डलीलाई कसरी आकार दिन्छ?"
        dasha_value_en = "Not available"
        dasha_value_ne = "उपलब्ध छैन"
        dasha_note_en = "Dasha data is not available in this chart."
        dasha_note_ne = "यो कुण्डलीमा दशाको विवरण उपलब्ध छैन।"

    # Signals: four chart facts with labels, values and notes in both languages.
    lord_house_text_en = (
        f"Lagna lord {lagna_lord} in the {_ordinal(lord_house)} house"
        if lord_house is not None and 1 <= lord_house <= 12
        else f"Lagna lord {lagna_lord}"
    )
    lord_house_text_ne = (
        f"लग्नेश {_planet_ne(lagna_lord)} {HOUSE_ORD_NE[lord_house]} भावमा"
        if lord_house is not None and 1 <= lord_house <= 12
        else f"लग्नेश {_planet_ne(lagna_lord)}"
    )
    moon_value_en = (
        f"{moon_nakshatra}, pada {moon_pada}" if moon_nakshatra else "Not available"
    )
    moon_value_ne = (
        f"{moon_nakshatra_ne}, पद {_num_ne(moon_pada)}" if moon_nakshatra else "उपलब्ध छैन"
    )
    moon_note_en = (
        f"Moon in {moon_sign}, {_ordinal(moon.house)} house"
        if moon is not None and 1 <= moon.house <= 12
        else "Moon house not available"
    )
    moon_note_ne = (
        f"चन्द्रमा {moon_sign_ne} राशि, {HOUSE_ORD_NE[moon.house]} भावमा"
        if moon is not None and 1 <= moon.house <= 12
        else "चन्द्र भाव उपलब्ध छैन"
    )
    sun_value_en = (
        f"{sun_sign}, {_ordinal(sun_house)} house"
        if sun is not None and sun_house is not None and 1 <= sun_house <= 12
        else "Not available"
    )
    sun_value_ne = (
        f"{sun_sign_ne}, {HOUSE_ORD_NE[sun_house]} भाव"
        if sun is not None and sun_house is not None and 1 <= sun_house <= 12
        else "उपलब्ध छैन"
    )
    sun_dignity = (sun.dignity or "").replace("_", " ").strip() if sun else ""
    sun_dignity_ne = DIGNITY_NE.get(sun_dignity, sun_dignity)
    sun_note_en = (
        f"Sun in {sun_sign} with {sun_dignity} dignity"
        if sun_dignity and sun_sign
        else "Sun placement from your natal chart"
    )
    sun_note_ne = (
        f"सूर्य {sun_sign_ne} राशिमा, {sun_dignity_ne} अवस्थामा"
        if sun_dignity and sun_sign
        else "जन्म कुण्डलीअनुसार सूर्यको स्थिति"
    )

    signals = [
        InsightSignal(
            key="lagna",
            label_en="Lagna",
            label_ne="लग्न",
            value_en=lagna or "Not available",
            value_ne=lagna_ne or "उपलब्ध छैन",
            note_en=lord_house_text_en,
            note_ne=lord_house_text_ne,
        ),
        InsightSignal(
            key="moon_nakshatra",
            label_en="Moon nakshatra",
            label_ne="चन्द्र नक्षत्र",
            value_en=moon_value_en,
            value_ne=moon_value_ne,
            note_en=moon_note_en,
            note_ne=moon_note_ne,
        ),
        InsightSignal(
            key="sun",
            label_en="Sun",
            label_ne="सूर्य",
            value_en=sun_value_en,
            value_ne=sun_value_ne,
            note_en=sun_note_en,
            note_ne=sun_note_ne,
        ),
        InsightSignal(
            key="dasha",
            label_en="Current dasha",
            label_ne="हालको दशा",
            value_en=dasha_value_en,
            value_ne=dasha_value_ne,
            note_en=dasha_note_en,
            note_ne=dasha_note_ne,
        ),
    ]

    return ChartInsight(
        headline_en=headline_en,
        headline_ne=headline_ne,
        hook_en=hook_en,
        hook_ne=hook_ne,
        chapter_en=chapter_en,
        chapter_ne=chapter_ne,
        ask_en=ask_en,
        ask_ne=ask_ne,
        lagna=lagna,
        lagna_ne=lagna_ne,
        lagna_lord=lagna_lord,
        moon_nakshatra=moon_nakshatra,
        moon_nakshatra_ne=moon_nakshatra_ne,
        moon_pada=moon_pada if 0 <= moon_pada <= 4 else 0,
        moon_sign=moon_sign,
        moon_sign_ne=moon_sign_ne,
        sun_sign=sun_sign,
        sun_sign_ne=sun_sign_ne,
        dasha=dasha,
        signals=signals,
        signature_yoga=signature_yoga,
        basis_en=(
            "Computed from your Swiss Ephemeris birth chart, Vimshottari dasha and "
            "detected classical yogas. No transits or future events are guessed here."
        ),
        basis_ne=(
            "तपाईंको स्वीस एफिमरिस जन्म कुण्डली, विंशोत्तरी दशा र पहिचान भएका शास्त्रीय "
            "योगबाट गणना गरिएको। यहाँ गोचर वा भविष्यका घटना अनुमान गरिएको छैन।"
        ),
    )
