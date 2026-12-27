"""Mero Nakshatra daily life planner: deterministic day score, month grid and goal periods.

Every number returned here traces to computed Gochar transits, Moon nakshatra and
tithi, Vimshottari dasha, or panchanga. Nothing is random and nothing is invented.

DAY SCORE FORMULA (total 100 points)
------------------------------------
1. moon_house (max 25): Moon's transit house counted from the natal Moon.
   25 points for houses 1, 2, 3, 6, 7, 10, 11 (classical favourable Gochar from Moon),
   12 points for houses 4, 5, 9, and 0 points for house 8 (Chandrashtama) and house 12.
   20 points or more is positive, 10 to 19 is neutral, below 10 is negative.
2. tithi (max 20): within-paksha tithi number n = ((tithi_index - 1) % 15) + 1.
   Purna {5, 10, 15} = 20, Jaya {3, 8, 13} = 18, Nanda {1, 6, 11} = 16,
   Bhadra {2, 7, 12} = 15, Rikta {4, 9, 14} = 5.
3. dasha (max 20): Mahadasha lord's transit in a favourable Gochar house from the
   natal Moon = 14 points, else 2. Antardasha lord favourable = 6 points, else 1.
   The sum is clamped to 20.
4. contacts (max 25): starts at 12.
   Jupiter: +5 if in FAVORABLE_GOCHAR_HOUSES["Jupiter"], +3 if its transit sign
   equals the natal Moon sign or the Lagna sign.
   Venus: +2 if its house from Moon is in {1, 2, 4, 5, 7, 9, 10, 11}.
   Mercury: +1 for the same house set.
   Saturn: -6 if its house from Moon is in {1, 2, 12} (Sade Sati houses) or {4, 8}
   (Kantaka and Ashtama).
   Rahu and Ketu: -3 each if its house from Moon is in {1, 7} or its transit sign
   equals the natal Moon sign or the Lagna sign.
   The sum is clamped to 0..25. 17 or more is positive, 12 to 16 neutral, below 12 negative.
5. vara (max 10): the weekday lord's transit house from the natal Moon is a
   favourable Gochar house for that lord = 10 points, else 4.

Score = sum of the five factors (0..100). Bands: 70 or more is "high",
45 to 69 is "steady", below 45 is "careful".

GOAL CATEGORY TO HOUSE MAPPING
------------------------------
career: [10], money: [2, 11], relationship: [7], health: [1, 6], study: [4, 5],
family: [4], other: [1, 9] (self and general fortune).

GOAL DAY STRENGTH (total 100)
-----------------------------
- house_lord_transit (40): any house lord of the category transits a favourable
  Gochar house from the natal Moon.
- dasha (35 or 20): a house lord is the running Mahadasha lord = 35, else a house
  lord is the running Antardasha lord = 20.
- benefic_support (max 25): transit Jupiter in a category house counted from the
  Lagna = 15, plus Venus or Mercury in a category house counted from the Lagna = 10.
A day is supportive when strength is 40 or more (at least one strong supporting
factor). Consecutive supportive days are merged into one period. All dates are real
computed dates.
"""

from __future__ import annotations

import threading
import time
from collections import OrderedDict
from datetime import date as date_cls
from datetime import datetime, timedelta
from typing import Any, Literal
from zoneinfo import ZoneInfo

from pydantic import BaseModel

from nakshatra.calendar_bs import ad_to_bs
from nakshatra.core import (
    Ayanamsa,
    BirthData,
    ChartData,
    DashaPeriod,
    HouseSystem,
    calculate_chart,
)
from nakshatra.muhurtha import (
    GULIKA_OCTANTS,
    RAHU_KALAM_OCTANTS,
    YAMAGANDA_OCTANTS,
    MuhurthaReport,
    calculate_muhurtha,
)
from nakshatra.panchanga import VARA_LORDS, PanchangaData, calculate_panchanga
from nakshatra.transits import (
    FAVORABLE_GOCHAR_HOUSES,
    TransitPlanet,
    TransitReport,
    calculate_transits,
)

# ---------------------------------------------------------------------------
# Name maps (English -> Nepali)
# ---------------------------------------------------------------------------

SIGN_NE: dict[str, str] = {
    "Aries": "मेष",
    "Taurus": "वृष",
    "Gemini": "मिथुन",
    "Cancer": "कर्क",
    "Leo": "सिंह",
    "Virgo": "कन्या",
    "Libra": "तुला",
    "Scorpio": "वृश्चिक",
    "Sagittarius": "धनु",
    "Capricorn": "मकर",
    "Aquarius": "कुम्भ",
    "Pisces": "मीन",
}

PLANET_NE: dict[str, str] = {
    "Sun": "सूर्य",
    "Moon": "चन्द्र",
    "Mars": "मङ्गल",
    "Mercury": "बुध",
    "Jupiter": "गुरु",
    "Venus": "शुक्र",
    "Saturn": "शनि",
    "Rahu": "राहु",
    "Ketu": "केतु",
}

WEEKDAY_EN: list[str] = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
]
WEEKDAY_NE: list[str] = [
    "आइतबार",
    "सोमबार",
    "मङ्गलबार",
    "बुधबार",
    "बिहीबार",
    "शुक्रबार",
    "शनिबार",
]

NAKSHATRA_NE_LIST: list[str] = [
    "अश्विनी",
    "भरणी",
    "कृत्तिका",
    "रोहिणी",
    "मृगशिरा",
    "आर्द्रा",
    "पुनर्वसु",
    "पुष्य",
    "आश्लेषा",
    "मघा",
    "पूर्वफाल्गुनी",
    "उत्तरफाल्गुनी",
    "हस्त",
    "चित्रा",
    "स्वाती",
    "विशाखा",
    "अनुराधा",
    "ज्येष्ठा",
    "मूल",
    "पूर्वाषाढा",
    "उत्तराषाढा",
    "श्रवण",
    "धनिष्ठा",
    "शतभिषा",
    "पूर्वभाद्रपदा",
    "उत्तरभाद्रपदा",
    "रेवती",
]

TITHI_NE_LIST: list[str] = [
    "शुक्ल प्रतिपदा",
    "शुक्ल द्वितीया",
    "शुक्ल तृतीया",
    "शुक्ल चतुर्थी",
    "शुक्ल पञ्चमी",
    "शुक्ल षष्ठी",
    "शुक्ल सप्तमी",
    "शुक्ल अष्टमी",
    "शुक्ल नवमी",
    "शुक्ल दशमी",
    "शुक्ल एकादशी",
    "शुक्ल द्वादशी",
    "शुक्ल त्रयोदशी",
    "शुक्ल चतुर्दशी",
    "पूर्णिमा",
    "कृष्ण प्रतिपदा",
    "कृष्ण द्वितीया",
    "कृष्ण तृतीया",
    "कृष्ण चतुर्थी",
    "कृष्ण पञ्चमी",
    "कृष्ण षष्ठी",
    "कृष्ण सप्तमी",
    "कृष्ण अष्टमी",
    "कृष्ण नवमी",
    "कृष्ण दशमी",
    "कृष्ण एकादशी",
    "कृष्ण द्वादशी",
    "कृष्ण त्रयोदशी",
    "कृष्ण चतुर्दशी",
    "औंसी",
]

_ORD_EN = [
    "0th", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th",
]
_ORD_NE = [
    "०", "पहिलो", "दोस्रो", "तेस्रो", "चौथो", "पाँचौँ", "छैटौँ", "सातौँ", "आठौँ", "नवौँ", "दशौँ",
    "एघारौँ", "बाह्रौँ",
]

MOON_HOUSE_SUPPORTIVE = {1, 2, 3, 6, 7, 10, 11}
MOON_HOUSE_MIXED = {4, 5, 9}
SATURN_DIFFICULT_HOUSES = {1, 2, 12, 4, 8}
NODE_DIFFICULT_HOUSES = {1, 7}
BENEFIC_HOUSES = {1, 2, 4, 5, 7, 9, 10, 11}

TITHI_CLASS_POINTS: dict[str, int] = {
    "Purna": 20,
    "Jaya": 18,
    "Nanda": 16,
    "Bhadra": 15,
    "Rikta": 5,
}

GOAL_HOUSE_MAP: dict[str, list[int]] = {
    "career": [10],
    "money": [2, 11],
    "relationship": [7],
    "health": [1, 6],
    "study": [4, 5],
    "family": [4],
    "other": [1, 9],
}

GoalCategory = Literal["career", "money", "relationship", "health", "study", "family", "other"]

_BAND_HIGH = 70
_BAND_STEADY = 45
_GOAL_SUPPORTIVE_MIN = 40


# ---------------------------------------------------------------------------
# Pydantic models
# ---------------------------------------------------------------------------


class BsDateInfo(BaseModel):
    year: int
    month: int
    month_name_en: str
    month_name_ne: str
    day: int
    formatted: str
    formatted_ne: str


class WeekdayInfo(BaseModel):
    index: int
    en: str
    ne: str
    lord: str
    lord_ne: str


class ScoreFactor(BaseModel):
    key: str
    title_en: str
    title_ne: str
    points: int
    max_points: int
    polarity: Literal["positive", "neutral", "negative"]
    detail_en: str
    detail_ne: str


class FocusLine(BaseModel):
    en: str
    ne: str


class TransitHighlight(BaseModel):
    planet: str
    planet_ne: str
    sign: str
    sign_ne: str
    house_from_moon: int
    house_from_lagna: int
    favorable: bool
    text_en: str
    text_ne: str


class PlanWindow(BaseModel):
    id: str
    label_en: str
    label_ne: str
    start: str
    end: str
    basis_en: str
    basis_ne: str


class PanchangaSummary(BaseModel):
    tithi_en: str
    tithi_ne: str
    paksha: str
    tithi_lord: str
    tithi_lord_ne: str
    nakshatra_en: str
    nakshatra_ne: str
    pada: int
    nakshatra_lord: str
    nakshatra_lord_ne: str
    yoga_en: str
    yoga_ne: str
    karana_en: str
    karana_ne: str
    vara_en: str
    vara_ne: str
    vara_lord: str
    vara_lord_ne: str
    sunrise: str | None
    sunset: str | None


class DashaSummary(BaseModel):
    mahadasha: str
    mahadasha_ne: str
    antardasha: str
    antardasha_ne: str
    md_start: str
    md_end: str
    ad_start: str
    ad_end: str


class MoonSummary(BaseModel):
    sign: str
    sign_ne: str
    nakshatra_en: str
    nakshatra_ne: str
    pada: int
    house: int
    house_from_moon: int


class PlannerDay(BaseModel):
    date: str
    bs_date: BsDateInfo
    weekday: WeekdayInfo
    score: int
    band: Literal["high", "steady", "careful"]
    factors: list[ScoreFactor]
    focus: FocusLine
    transits: list[TransitHighlight]
    best_windows: list[PlanWindow]
    avoid_windows: list[PlanWindow]
    panchanga: PanchangaSummary
    dasha: DashaSummary
    moon: MoonSummary
    notes: list[str]
    notes_ne: list[str]


class MonthDay(BaseModel):
    date: str
    day: int
    weekday_index: int
    weekday_en: str
    weekday_ne: str
    score: int
    band: Literal["high", "steady", "careful"]
    tithi_en: str
    tithi_ne: str
    nakshatra_en: str
    nakshatra_ne: str
    pada: int
    moon_sign: str
    moon_sign_ne: str
    house_from_moon: int
    bs_day: int
    bs_month_name_en: str
    bs_month_name_ne: str
    bs_formatted: str
    bs_formatted_ne: str


class MonthEvent(BaseModel):
    date: str
    kind: Literal["dasha", "ingress"]
    title_en: str
    title_ne: str
    level: Literal["mahadasha", "antardasha"] | None = None
    lord: str | None = None
    lord_ne: str | None = None
    sign_from: str | None = None
    sign_from_ne: str | None = None
    sign_to: str | None = None
    sign_to_ne: str | None = None


class PlannerMonth(BaseModel):
    year: int
    month: int
    days_in_month: int
    days: list[MonthDay]
    events: list[MonthEvent]


class GoalReason(BaseModel):
    key: str
    text_en: str
    text_ne: str


class GoalPeriod(BaseModel):
    start: str
    end: str
    days: int
    strength: int
    label_en: str
    label_ne: str
    reasons: list[GoalReason]


class GoalPeriods(BaseModel):
    category: GoalCategory
    houses: list[int]
    house_lords: list[str]
    house_lords_ne: list[str]
    start_date: str
    end_date: str
    days: int
    periods: list[GoalPeriod]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def clean_planet(name: str) -> str:
    """Map node aliases to the names used across transit and dasha data."""
    if name == "North Node":
        return "Rahu"
    if name == "South Node":
        return "Ketu"
    return name


def _planet_ne(name: str) -> str:
    cleaned = clean_planet(name)
    return PLANET_NE.get(cleaned, cleaned)


def _sign_ne(sign: str | None) -> str | None:
    if sign is None:
        return None
    return SIGN_NE.get(sign, sign)


def _nakshatra_ne(name: str) -> str:
    from nakshatra.core import NAKSHATRAS

    for index, (en_name, _) in enumerate(NAKSHATRAS):
        if en_name == name:
            return NAKSHATRA_NE_LIST[index]
    return name


def _tithi_ne(index: int, fallback: str) -> str:
    if 1 <= index <= 30:
        return TITHI_NE_LIST[index - 1]
    return fallback


def _ord(n: int) -> str:
    if 0 <= n < len(_ORD_EN):
        return _ORD_EN[n]
    return f"{n}th"


def _ord_ne(n: int) -> str:
    if 0 <= n < len(_ORD_NE):
        return _ORD_NE[n]
    return str(n)


def _parse_iso_date(value: str, label: str = "date") -> date_cls:
    try:
        return date_cls.fromisoformat(value.strip())
    except (ValueError, AttributeError) as exc:
        raise ValueError(f"Invalid {label}: {value!r}. Use YYYY-MM-DD.") from exc


def _today_in_tz(tz_name: str) -> date_cls:
    return datetime.now(ZoneInfo(tz_name)).date()


def _hhmm(value: str) -> str:
    """Trim an 'HH:MM:SS' clock string to 'HH:MM'."""
    parts = value.split(":")
    if len(parts) >= 2:
        return f"{parts[0].zfill(2)}:{parts[1].zfill(2)}"
    return value


def _to_minutes(value: str) -> int:
    parts = value.split(":")
    h = int(parts[0])
    m = int(parts[1]) if len(parts) > 1 else 0
    return h * 60 + m


def _overlaps(start: int, end: int, other_start: int, other_end: int) -> bool:
    return start < other_end and other_start < end


def _dasha_dt(value: str) -> datetime:
    return datetime.strptime(value[:19], "%Y-%m-%d %H:%M:%S")


def _find_running_dasha(
    dashas: Any, when: datetime
) -> tuple[DashaPeriod, DashaPeriod]:
    """Walk the nested Vimshottari tree (Mahadasha -> Antardasha) for a naive local time."""
    when_naive = when.replace(tzinfo=None)
    for md in dashas.mahadashas:
        md_start = _dasha_dt(md.start)
        md_end = _dasha_dt(md.end)
        if md_start <= when_naive < md_end:
            subs = md.subs or []
            for ad in subs:
                if _dasha_dt(ad.start) <= when_naive < _dasha_dt(ad.end):
                    return md, ad
            if subs:
                return md, subs[0]
            return md, DashaPeriod(lord=md.lord, start=md.start, end=md.end, level=2)
    first = dashas.mahadashas[0]
    subs = first.subs or []
    ad = subs[0] if subs else DashaPeriod(lord=first.lord, start=first.start, end=first.end, level=2)
    return first, ad


# ---------------------------------------------------------------------------
# Chart cache
# ---------------------------------------------------------------------------

_CHART_CACHE_MAX = 64
_chart_cache: OrderedDict[tuple[Any, ...], ChartData] = OrderedDict()
_chart_cache_lock = threading.Lock()


def _birth_cache_key(
    birth: BirthData, ayanamsa: Ayanamsa, house_system: HouseSystem
) -> tuple[Any, ...]:
    return (
        birth.year,
        birth.month,
        birth.day,
        birth.hour,
        birth.minute,
        birth.second,
        birth.latitude,
        birth.longitude,
        birth.timezone,
        birth.place_name,
        ayanamsa.value,
        house_system.value,
    )


def get_planner_chart(
    birth: BirthData,
    ayanamsa: Ayanamsa = Ayanamsa.JHORA_LAHIRI,
    house_system: HouseSystem = HouseSystem.WHOLE_SIGN,
) -> ChartData:
    """Cast the chart once per birth profile and reuse it (LRU, 64 entries)."""
    key = _birth_cache_key(birth, ayanamsa, house_system)
    with _chart_cache_lock:
        cached = _chart_cache.get(key)
        if cached is not None:
            _chart_cache.move_to_end(key)
            return cached
    chart = calculate_chart(
        birth=birth,
        ayanamsa=ayanamsa,
        house_system=house_system,
        include_dashas=True,
        include_vargas=False,
        include_ashtakavarga=False,
        include_shadbala=False,
        include_upagrahas=False,
        include_transits=False,
        include_panchanga=False,
        include_yogas=False,
    )
    with _chart_cache_lock:
        _chart_cache[key] = chart
        _chart_cache.move_to_end(key)
        while len(_chart_cache) > _CHART_CACHE_MAX:
            _chart_cache.popitem(last=False)
    return chart


def _moon_planet(chart: ChartData) -> Any:
    for planet in chart.planets:
        if planet.name == "Moon":
            return planet
    raise ValueError("Natal chart has no Moon placement")


def _transit_map(report: TransitReport) -> dict[str, TransitPlanet]:
    return {p.name: p for p in report.planets}


# ---------------------------------------------------------------------------
# Day score
# ---------------------------------------------------------------------------


def _tithi_class(tithi_index: int) -> tuple[str, int]:
    n = ((tithi_index - 1) % 15) + 1
    if n in (5, 10, 15):
        return "Purna", TITHI_CLASS_POINTS["Purna"]
    if n in (3, 8, 13):
        return "Jaya", TITHI_CLASS_POINTS["Jaya"]
    if n in (1, 6, 11):
        return "Nanda", TITHI_CLASS_POINTS["Nanda"]
    if n in (2, 7, 12):
        return "Bhadra", TITHI_CLASS_POINTS["Bhadra"]
    return "Rikta", TITHI_CLASS_POINTS["Rikta"]


_TITHI_CLASS_PLAIN_EN: dict[str, str] = {
    "Purna": "a full tithi, good for most work",
    "Jaya": "a victory tithi, good for decisive work",
    "Nanda": "a joy tithi, good for happy and social work",
    "Bhadra": "a supportive tithi, good for steady work",
    "Rikta": "a winding-down tithi, avoid new starts",
}
_TITHI_CLASS_PLAIN_NE: dict[str, str] = {
    "Purna": "पूर्ण तिथि, धेरै कामका लागि राम्रो",
    "Jaya": "विजय तिथि, निर्णायक कामका लागि राम्रो",
    "Nanda": "आनन्द तिथि, खुसी र सामाजिक कामका लागि राम्रो",
    "Bhadra": "शुभ तिथि, स्थिर कामका लागि राम्रो",
    "Rikta": "रिक्त तिथि, नयाँ काम सुरु नगर्नुहोस्",
}


def _factor_moon_house(
    moon_tp: TransitPlanet, moon_sign: str, lagna_sign: str
) -> ScoreFactor:
    h = moon_tp.house_from_moon
    if h in MOON_HOUSE_SUPPORTIVE:
        points = 25
        polarity = "positive"
        plain_en = "a supportive house for steady progress"
        plain_ne = "स्थिर प्रगतिका लागि सहयोगी भाव"
    elif h in MOON_HOUSE_MIXED:
        points = 12
        polarity = "neutral"
        plain_en = "a mixed house that needs balance"
        plain_ne = "सन्तुलन चाहिने मिश्रित भाव"
    elif h == 8:
        points = 0
        polarity = "negative"
        plain_en = "Chandrashtama, a demanding house for the mind"
        plain_ne = "चन्द्राष्टम, मनका लागि कठिन भाव"
    else:
        points = 0
        polarity = "negative"
        plain_en = "a demanding house that asks for care"
        plain_ne = "सावधानी माग्ने कठिन भाव"
    return ScoreFactor(
        key="moon_house",
        title_en="Moon's house from your Moon",
        title_ne="चन्द्रबाट चन्द्रको भाव",
        points=points,
        max_points=25,
        polarity=polarity,  # type: ignore[arg-type]
        detail_en=(
            f"The Moon transits {moon_tp.sign} ({_nakshatra_ne(moon_tp.nakshatra)} in Nepali), "
            f"the {_ord(h)} house from your natal Moon in {moon_sign} and the "
            f"{_ord(moon_tp.house_from_lagna)} house from your Lagna in {lagna_sign}. "
            f"This is {plain_en}."
        ),
        detail_ne=(
            f"चन्द्र {SIGN_NE.get(moon_tp.sign, moon_tp.sign)} राशिमा छ, तपाईंको जन्म चन्द्र "
            f"{SIGN_NE.get(moon_sign, moon_sign)}बाट {_ord_ne(h)} भाव र लग्न "
            f"{SIGN_NE.get(lagna_sign, lagna_sign)}बाट {_ord_ne(moon_tp.house_from_lagna)} भावमा। "
            f"यो {plain_ne} हो।"
        ),
    )


def _factor_tithi(panchanga: PanchangaData) -> ScoreFactor:
    tithi = panchanga.tithi
    cls, points = _tithi_class(tithi.index)
    polarity: Literal["positive", "neutral", "negative"]
    if points >= 16:
        polarity = "positive"
    elif points >= 12:
        polarity = "neutral"
    else:
        polarity = "negative"
    tithi_ne = _tithi_ne(tithi.index, tithi.name)
    return ScoreFactor(
        key="tithi",
        title_en="Tithi quality",
        title_ne="तिथिको गुण",
        points=points,
        max_points=20,
        polarity=polarity,
        detail_en=(
            f"{tithi.name} ({tithi.paksha} paksha, lord {tithi.lord}) is {cls}: "
            f"{_TITHI_CLASS_PLAIN_EN[cls]}."
        ),
        detail_ne=(
            f"{tithi_ne} ({tithi.paksha} पक्ष, स्वामी {_planet_ne(tithi.lord)}) {cls} तिथि हो: "
            f"{_TITHI_CLASS_PLAIN_NE[cls]}।"
        ),
    )


def _factor_dasha(
    tp_map: dict[str, TransitPlanet], md_lord: str, ad_lord: str
) -> ScoreFactor:
    md_clean = clean_planet(md_lord)
    ad_clean = clean_planet(ad_lord)
    md_tp = tp_map.get(md_clean)
    ad_tp = tp_map.get(ad_clean)
    md_house = md_tp.house_from_moon if md_tp else 0
    ad_house = ad_tp.house_from_moon if ad_tp else 0
    md_fav = bool(md_tp and md_house in FAVORABLE_GOCHAR_HOUSES.get(md_clean, []))
    ad_fav = bool(ad_tp and ad_house in FAVORABLE_GOCHAR_HOUSES.get(ad_clean, []))
    points = min(20, (14 if md_fav else 2) + (6 if ad_fav else 1))
    polarity: Literal["positive", "neutral", "negative"]
    if points >= 15:
        polarity = "positive"
    elif points >= 10:
        polarity = "neutral"
    else:
        polarity = "negative"
    md_en = "favourable" if md_fav else "not favourable"
    ad_en = "favourable" if ad_fav else "not favourable"
    md_ne_word = "शुभ" if md_fav else "प्रतिकूल"
    ad_ne_word = "शुभ" if ad_fav else "प्रतिकूल"
    return ScoreFactor(
        key="dasha",
        title_en="Dasha lords in transit",
        title_ne="दशा स्वामीको गोचर",
        points=points,
        max_points=20,
        polarity=polarity,
        detail_en=(
            f"Mahadasha lord {md_clean} transits the {_ord(md_house)} house from your Moon "
            f"({md_en} Gochar, +{14 if md_fav else 2}). Antardasha lord {ad_clean} transits "
            f"the {_ord(ad_house)} house from your Moon ({ad_en} Gochar, +{6 if ad_fav else 1})."
        ),
        detail_ne=(
            f"महादशा स्वामी {_planet_ne(md_clean)} चन्द्रबाट {_ord_ne(md_house)} भावमा {md_ne_word} "
            f"गोचरमा छन् (+{14 if md_fav else 2})। अन्तर्दशा स्वामी {_planet_ne(ad_clean)} "
            f"चन्द्रबाट {_ord_ne(ad_house)} भावमा {ad_ne_word} गोचरमा छन् (+{6 if ad_fav else 1})।"
        ),
    )


def _factor_contacts(
    tp_map: dict[str, TransitPlanet], moon_sign: str, lagna_sign: str
) -> ScoreFactor:
    points = 12
    en_parts: list[str] = []
    ne_parts: list[str] = []
    targets = {moon_sign, lagna_sign}

    jup = tp_map.get("Jupiter")
    if jup:
        if jup.house_from_moon in FAVORABLE_GOCHAR_HOUSES["Jupiter"]:
            points += 5
            en_parts.append("Jupiter is in a favourable house from your Moon (+5)")
            ne_parts.append("गुरु चन्द्रबाट शुभ भावमा छन् (+5)")
        if jup.sign in targets:
            points += 3
            en_parts.append(
                f"Jupiter touches your natal Moon or Lagna sign ({jup.sign}) (+3)"
            )
            ne_parts.append(
                f"गुरु तपाईंको जन्म चन्द्र वा लग्न राशि {SIGN_NE.get(jup.sign, jup.sign)}मा छन् (+3)"
            )
        if not (jup.house_from_moon in FAVORABLE_GOCHAR_HOUSES["Jupiter"] or jup.sign in targets):
            en_parts.append("Jupiter makes no strong contact to your Moon or Lagna today (0)")
            ne_parts.append("गुरुले आज चन्द्र वा लग्नसँग बलियो सम्पर्क बनाएको छैन (0)")
    venus = tp_map.get("Venus")
    if venus:
        if venus.house_from_moon in BENEFIC_HOUSES:
            points += 2
            en_parts.append(
                f"Venus is in the {_ord(venus.house_from_moon)} house from your Moon (+2)"
            )
            ne_parts.append(f"शुक्र चन्द्रबाट {_ord_ne(venus.house_from_moon)} भावमा छ (+2)")
        else:
            en_parts.append(
                f"Venus is in the {_ord(venus.house_from_moon)} house from your Moon (0)"
            )
            ne_parts.append(f"शुक्र चन्द्रबाट {_ord_ne(venus.house_from_moon)} भावमा छ (0)")
    mercury = tp_map.get("Mercury")
    if mercury:
        if mercury.house_from_moon in BENEFIC_HOUSES:
            points += 1
            en_parts.append(
                f"Mercury is in the {_ord(mercury.house_from_moon)} house from your Moon (+1)"
            )
            ne_parts.append(f"बुध चन्द्रबाट {_ord_ne(mercury.house_from_moon)} भावमा छ (+1)")
        else:
            en_parts.append(
                f"Mercury is in the {_ord(mercury.house_from_moon)} house from your Moon (0)"
            )
            ne_parts.append(f"बुध चन्द्रबाट {_ord_ne(mercury.house_from_moon)} भावमा छ (0)")
    saturn = tp_map.get("Saturn")
    if saturn:
        if saturn.house_from_moon in SATURN_DIFFICULT_HOUSES:
            points -= 6
            en_parts.append(
                f"Saturn is in the {_ord(saturn.house_from_moon)} house from your Moon, a heavy "
                f"Sade Sati or Kantaka position (-6)"
            )
            ne_parts.append(
                f"शनि चन्द्रबाट {_ord_ne(saturn.house_from_moon)} भावमा छन्, यो साढेसाती वा कण्टक स्थिति हो (-6)"
            )
        else:
            en_parts.append(
                f"Saturn is in the {_ord(saturn.house_from_moon)} house from your Moon (0)"
            )
            ne_parts.append(f"शनि चन्द्रबाट {_ord_ne(saturn.house_from_moon)} भावमा छन् (0)")
    for node_name in ("Rahu", "Ketu"):
        node = tp_map.get(node_name)
        if not node:
            continue
        if node.house_from_moon in NODE_DIFFICULT_HOUSES or node.sign in targets:
            points -= 3
            en_parts.append(
                f"{node_name} is in the {_ord(node.house_from_moon)} house from your Moon or on "
                f"your natal Moon or Lagna sign (-3)"
            )
            ne_parts.append(
                f"{_planet_ne(node_name)} चन्द्रबाट {_ord_ne(node.house_from_moon)} भावमा वा जन्म "
                f"चन्द्र वा लग्न राशिमा छ (-3)"
            )
        else:
            en_parts.append(
                f"{node_name} is in the {_ord(node.house_from_moon)} house from your Moon (0)"
            )
            ne_parts.append(
                f"{_planet_ne(node_name)} चन्द्रबाट {_ord_ne(node.house_from_moon)} भावमा छ (0)"
            )
    points = max(0, min(25, points))
    polarity: Literal["positive", "neutral", "negative"]
    if points >= 17:
        polarity = "positive"
    elif points >= 12:
        polarity = "neutral"
    else:
        polarity = "negative"
    return ScoreFactor(
        key="contacts",
        title_en="Benefic and malefic contacts",
        title_ne="शुभ र अशुभ ग्रह सम्पर्क",
        points=points,
        max_points=25,
        polarity=polarity,
        detail_en="Contacts counted from the natal Moon and Lagna signs: " + "; ".join(en_parts) + ".",
        detail_ne="जन्म चन्द्र र लग्न राशिबाट गणना गरिएका सम्पर्क: " + "; ".join(ne_parts) + "।",
    )


def _factor_vara(
    weekday_index: int, tp_map: dict[str, TransitPlanet]
) -> ScoreFactor:
    lord = VARA_LORDS[weekday_index]
    tp = tp_map.get(lord)
    house = tp.house_from_moon if tp else 0
    fav = bool(tp and house in FAVORABLE_GOCHAR_HOUSES.get(lord, []))
    points = 10 if fav else 4
    polarity: Literal["positive", "neutral", "negative"] = "positive" if fav else "neutral"
    return ScoreFactor(
        key="vara",
        title_en="Weekday lord in transit",
        title_ne="वारेशको गोचर",
        points=points,
        max_points=10,
        polarity=polarity,
        detail_en=(
            f"{WEEKDAY_EN[weekday_index]} is ruled by {lord}. {lord} transits the {_ord(house)} "
            f"house from your Moon, which is {'a favourable' if fav else 'not a favourable'} "
            f"Gochar house for {lord}."
        ),
        detail_ne=(
            f"{WEEKDAY_NE[weekday_index]}को स्वामी {_planet_ne(lord)} हो। {_planet_ne(lord)} "
            f"चन्द्रबाट {_ord_ne(house)} भावमा छन्, जुन {_planet_ne(lord)}का लागि "
            f"{'शुभ' if fav else 'प्रतिकूल'} गोचर भाव हो।"
        ),
    )


def _score_band(score: int) -> Literal["high", "steady", "careful"]:
    if score >= _BAND_HIGH:
        return "high"
    if score >= _BAND_STEADY:
        return "steady"
    return "careful"


def compute_day_factors(
    chart: ChartData,
    panchanga: PanchangaData,
    tp_map: dict[str, TransitPlanet],
    md_lord: str,
    ad_lord: str,
) -> tuple[int, Literal["high", "steady", "careful"], list[ScoreFactor]]:
    """Shared day score used by the day endpoint and the month grid."""
    moon = _moon_planet(chart)
    lagna_sign = chart.ascendant.sign
    moon_tp = tp_map["Moon"]
    weekday_index = panchanga.vara.index
    factors = [
        _factor_moon_house(moon_tp, moon.sign, lagna_sign),
        _factor_tithi(panchanga),
        _factor_dasha(tp_map, md_lord, ad_lord),
        _factor_contacts(tp_map, moon.sign, lagna_sign),
        _factor_vara(weekday_index, tp_map),
    ]
    score = sum(f.points for f in factors)
    return score, _score_band(score), factors


# ---------------------------------------------------------------------------
# Focus line (deterministic templates, no AI)
# ---------------------------------------------------------------------------

_FOCUS_EN: dict[tuple[str, str], str] = {
    ("high", "moon_house"): "The Moon supports steady progress today. Start the work that matters most.",
    ("high", "tithi"): "The tithi is favourable today. Use the day for planned work and clear decisions.",
    ("high", "dasha"): "Your dasha lords are in a supportive transit. This is a good day to act on a long-term plan.",
    ("high", "contacts"): "Benefic planets support your chart today. Reach out, ask, and move your main task forward.",
    ("high", "vara"): "The weekday lord is well placed. Use the day for steady work and clear commitments.",
    ("high", ""): "The day's sky is supportive. Move your main task forward in the best window.",
    ("steady", "moon_house"): "The Moon gives mixed support today. Do routine work and leave risky starts for a stronger day.",
    ("steady", "tithi"): "The tithi is steady today. Keep to planned tasks and skip unnecessary risks.",
    ("steady", "dasha"): "The dasha lords give steady support. Work on what is already in progress.",
    ("steady", "contacts"): "The sky is mixed today. Keep plans simple and check details before you commit.",
    ("steady", "vara"): "The weekday lord gives steady support. Finish open tasks before you start new ones.",
    ("steady", ""): "The day is steady. Keep to routine work and use the best windows for what matters.",
    ("careful", "moon_house"): "The Moon is in a demanding house today. Keep the day light and avoid new starts.",
    ("careful", "tithi"): "The tithi is winding down. Finish open tasks and avoid new starts.",
    ("careful", "dasha"): "The dasha lords are in a weak transit. Slow down and protect your energy today.",
    ("careful", "contacts"): "Planetary contacts are tense today. Keep decisions small and check details twice.",
    ("careful", "vara"): "The weekday lord is not well placed. Keep a low profile and avoid big commitments.",
    ("careful", ""): "The day is demanding. Keep the plan simple and use the avoid windows with care.",
}

_FOCUS_NE: dict[tuple[str, str], str] = {
    ("high", "moon_house"): "चन्द्रले आज स्थिर प्रगतिलाई साथ दिन्छ। सबैभन्दा महत्त्वपूर्ण काम सुरु गर्नुहोस्।",
    ("high", "tithi"): "आजको तिथि शुभ छ। योजना बनाएका काम र स्पष्ट निर्णयका लागि दिनको उपयोग गर्नुहोस्।",
    ("high", "dasha"): "दशा स्वामीहरू शुभ गोचरमा छन्। दीर्घकालीन योजनाको काम आज अघि बढाउनुहोस्।",
    ("high", "contacts"): "आज शुभ ग्रहहरूले कुण्डलीलाई साथ दिएका छन्। सम्पर्क गर्नुहोस्, सोध्नुहोस् र मुख्य काम अघि बढाउनुहोस्।",
    ("high", "vara"): "वारेशको स्थिति राम्रो छ। स्थिर काम र स्पष्ट प्रतिबद्धताका लागि दिनको उपयोग गर्नुहोस्।",
    ("high", ""): "आजको आकाश सहयोगी छ। उत्तम समयमा मुख्य काम अघि बढाउनुहोस्।",
    ("steady", "moon_house"): "चन्द्रको साथ आज मिश्रित छ। नियमित काम गर्नुहोस् र जोखिमपूर्ण सुरुवात बलियो दिनका लागि छोड्नुहोस्।",
    ("steady", "tithi"): "आजको तिथि सामान्य छ। योजना बनाएका काममा अडिग रहनुहोस् र अनावश्यक जोखिम लिनु पर्दैन।",
    ("steady", "dasha"): "दशा स्वामीहरूले स्थिर साथ दिएका छन्। पहिले नै सुरु भएका काममा निरन्तरता दिनुहोस्।",
    ("steady", "contacts"): "आजको आकाश मिश्रित छ। योजना सरल राख्नुहोस् र प्रतिबद्ध हुनु अघि विवरण जाँच्नुहोस्।",
    ("steady", "vara"): "वारेशले स्थिर साथ दिएको छ। नयाँ काम सुरु गर्नु अघि अधुरा काम पूरा गर्नुहोस्।",
    ("steady", ""): "दिन सामान्य छ। नियमित काममा अडिग रहनुहोस् र महत्त्वपूर्ण कामका लागि उत्तम समय प्रयोग गर्नुहोस्।",
    ("careful", "moon_house"): "चन्द्र आज कठिन भावमा छ। दिन हल्का राख्नुहोस् र नयाँ काम सुरु नगर्नुहोस्।",
    ("careful", "tithi"): "तिथि क्षीण हुँदै छ। अधुरा काम पूरा गर्नुहोस् र नयाँ काम सुरु नगर्नुहोस्।",
    ("careful", "dasha"): "दशा स्वामीहरू कमजोर गोचरमा छन्। आज गति कम गर्नुहोस् र आफ्नो ऊर्जा जोगाउनुहोस्।",
    ("careful", "contacts"): "आज ग्रह सम्पर्क तनावपूर्ण छ। निर्णय साना राख्नुहोस् र विवरण दुई पटक जाँच्नुहोस्।",
    ("careful", "vara"): "वारेशको स्थिति कमजोर छ। कम चर्चामा रहनुहोस् र ठूला प्रतिबद्धताबाट बच्नुहोस्।",
    ("careful", ""): "दिन कठिन छ। योजना सरल राख्नुहोस् र बच्नुपर्ने समयको सावधानी अपनाउनुहोस्।",
}


def _focus_line(
    band: str, factors: list[ScoreFactor]
) -> FocusLine:
    if band == "careful":
        weakest = min(factors, key=lambda f: f.points - f.max_points)
        key = weakest.key
    else:
        positives = [f for f in factors if f.polarity == "positive"]
        pool = positives if positives else factors
        key = max(pool, key=lambda f: f.points).key
    en = _FOCUS_EN.get((band, key)) or _FOCUS_EN[(band, "")]
    ne = _FOCUS_NE.get((band, key)) or _FOCUS_NE[(band, "")]
    return FocusLine(en=en, ne=ne)


# ---------------------------------------------------------------------------
# Top 3 transits
# ---------------------------------------------------------------------------

_PLANET_PLAIN_EN: dict[str, str] = {
    "Jupiter": "growth, learning and support from teachers and elders",
    "Saturn": "discipline, patience and steady work",
    "Rahu": "sudden change and strong ambition",
    "Ketu": "detachment and quiet reflection",
    "Mars": "energy, courage and possible friction",
    "Venus": "relationships, comfort and creative work",
    "Mercury": "communication, trade and study",
    "Sun": "authority, visibility and duty",
    "Moon": "rest and emotional care",
}
_PLANET_PLAIN_NE: dict[str, str] = {
    "Jupiter": "वृद्धि, ज्ञान र गुरु तथा वरिष्ठको सहयोग",
    "Saturn": "अनुशासन, धैर्य र स्थिर काम",
    "Rahu": "अचानक परिवर्तन र तीव्र महत्त्वाकांक्षा",
    "Ketu": "वैराग्य र शान्त चिन्तन",
    "Mars": "ऊर्जा, साहस र सम्भावित टकराव",
    "Venus": "सम्बन्ध, सुख र सिर्जनात्मक काम",
    "Mercury": "सञ्चार, व्यापार र अध्ययन",
    "Sun": "अधिकार, चर्चा र कर्तव्य",
    "Moon": "आराम र भावनात्मक हेरचाह",
}
_TIE_ORDER = ["Jupiter", "Saturn", "Rahu", "Ketu", "Mars", "Venus", "Mercury", "Sun", "Moon"]


def _transit_weights(
    tp_map: dict[str, TransitPlanet], moon_sign: str, lagna_sign: str
) -> dict[str, int]:
    weights: dict[str, int] = {}
    for name, tp in tp_map.items():
        h = tp.house_from_moon
        if name == "Jupiter":
            weights[name] = 5 if tp.is_favorable_gochar else 2
        elif name == "Saturn":
            weights[name] = 5 if h in (1, 2, 4, 8, 12) else 2
        elif name in ("Rahu", "Ketu"):
            weights[name] = 4 if (h in NODE_DIFFICULT_HOUSES or tp.sign in (moon_sign, lagna_sign)) else 1
        elif name == "Mars":
            weights[name] = 3 if h in (1, 4, 7, 8, 12) else 1
        elif name == "Venus":
            weights[name] = 3 if tp.is_favorable_gochar else 1
        elif name == "Mercury":
            weights[name] = 2 if tp.is_favorable_gochar else 1
        elif name == "Sun":
            weights[name] = 3 if h in (1, 4, 7, 8, 12) else 1
        elif name == "Moon":
            weights[name] = 4 if h == 8 else 0
    return weights


def _top_transits(
    tp_map: dict[str, TransitPlanet], moon_sign: str, lagna_sign: str
) -> list[TransitHighlight]:
    weights = _transit_weights(tp_map, moon_sign, lagna_sign)
    order = {name: i for i, name in enumerate(_TIE_ORDER)}
    ranked = sorted(
        (name for name, w in weights.items() if w > 0),
        key=lambda n: (-weights[n], order.get(n, 99)),
    )
    out: list[TransitHighlight] = []
    for name in ranked[:3]:
        tp = tp_map[name]
        plain_en = _PLANET_PLAIN_EN.get(name, "steady effort")
        plain_ne = _PLANET_PLAIN_NE.get(name, "स्थिर प्रयास")
        if name == "Moon" and tp.house_from_moon == 8:
            stance_en = "This is Chandrashtama, a demanding position. Keep plans light and rest well."
            stance_ne = "यो चन्द्राष्टम हो, कठिन स्थिति। योजना हल्का राख्नुहोस् र आराम गर्नुहोस्।"
        elif tp.is_favorable_gochar:
            stance_en = f"This is a supportive position for {plain_en}."
            stance_ne = f"यो {plain_ne}का लागि सहयोगी स्थिति हो।"
        else:
            stance_en = f"This position asks for care. Go slow with {plain_en}."
            stance_ne = f"यो स्थितिले सावधानी माग्छ। {plain_ne}मा गति कम राख्नुहोस्।"
        sign_ne = SIGN_NE.get(tp.sign, tp.sign)
        out.append(
            TransitHighlight(
                planet=name,
                planet_ne=_planet_ne(name),
                sign=tp.sign,
                sign_ne=sign_ne,
                house_from_moon=tp.house_from_moon,
                house_from_lagna=tp.house_from_lagna,
                favorable=tp.is_favorable_gochar,
                text_en=(
                    f"{name} transits {tp.sign}, the {_ord(tp.house_from_moon)} house from your "
                    f"Moon and the {_ord(tp.house_from_lagna)} house from your Lagna. {stance_en}"
                ),
                text_ne=(
                    f"{_planet_ne(name)} {sign_ne} राशिमा छ, तपाईंको चन्द्रबाट "
                    f"{_ord_ne(tp.house_from_moon)} भाव र लग्नबाट {_ord_ne(tp.house_from_lagna)} भावमा। "
                    f"{stance_ne}"
                ),
            )
        )
    return out


# ---------------------------------------------------------------------------
# Best and avoid windows
# ---------------------------------------------------------------------------

def _build_windows(
    muhurtha: MuhurthaReport, weekday_index: int
) -> tuple[list[PlanWindow], list[PlanWindow]]:
    """Best and avoid windows from the computed muhurtha report (horas, Rahu Kalam, etc.)."""
    oct_words_en = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"]
    oct_words_ne = ["", "पहिलो", "दोस्रो", "तेस्रो", "चौथो", "पाँचौँ", "छैटौँ", "सातौँ", "आठौँ"]
    wd_en = WEEKDAY_EN[weekday_index]
    wd_ne = WEEKDAY_NE[weekday_index]

    rahu_oct = RAHU_KALAM_OCTANTS[weekday_index]
    yama_oct = YAMAGANDA_OCTANTS[weekday_index]
    guli_oct = GULIKA_OCTANTS[weekday_index]

    avoid_windows: list[PlanWindow] = []

    def _add_clock_avoid(
        wid: str,
        label_en: str,
        label_ne: str,
        start_raw: str,
        end_raw: str,
        octant: int,
        name_en: str,
        name_ne: str,
    ) -> None:
        avoid_windows.append(
            PlanWindow(
                id=wid,
                label_en=label_en,
                label_ne=label_ne,
                start=_hhmm(start_raw),
                end=_hhmm(end_raw),
                basis_en=(
                    f"{name_en} is the {oct_words_en[octant]} part of {wd_en} daylight, "
                    "counted from sunrise to sunset."
                ),
                basis_ne=(
                    f"{name_ne} {wd_ne}को दिनको प्रकाशको {oct_words_ne[octant]} भाग हो, "
                    "सूर्योदयदेखि सूर्यास्तसम्म गणना गरिन्छ।"
                ),
            )
        )

    _add_clock_avoid(
        "rahu",
        "Rahu Kalam",
        "राहु काल",
        muhurtha.rahu_kalam.start_time,
        muhurtha.rahu_kalam.end_time,
        rahu_oct,
        "Rahu Kalam",
        "राहु काल",
    )
    _add_clock_avoid(
        "yamaganda",
        "Yamaganda",
        "यमगण्ड",
        muhurtha.yamaganda.start_time,
        muhurtha.yamaganda.end_time,
        yama_oct,
        "Yamaganda",
        "यमगण्ड",
    )
    _add_clock_avoid(
        "gulika",
        "Gulika Kalam",
        "गुलिक काल",
        muhurtha.gulika_kalam.start_time,
        muhurtha.gulika_kalam.end_time,
        guli_oct,
        "Gulika Kalam",
        "गुलिक काल",
    )
    for idx, dur in enumerate(muhurtha.durmuhurtha, start=1):
        num = dur.name.split("#")[-1].strip() if "#" in dur.name else str(idx)
        try:
            muh_num = int(num)
        except ValueError:
            muh_num = idx
        avoid_windows.append(
            PlanWindow(
                id=f"durmuhurtha-{muh_num}",
                label_en="Durmuhurtha",
                label_ne="दुर्मुहूर्त",
                start=_hhmm(dur.start_time),
                end=_hhmm(dur.end_time),
                basis_en=(
                    f"Durmuhurtha is the {_ord(muh_num)} of the 15 equal daytime "
                    f"muhurthas on {wd_en}."
                ),
                basis_ne=(
                    f"दुर्मुहूर्त {wd_ne}को दिनलाई बराबर १५ भागमा बाँड्दा "
                    f"{_ord_ne(muh_num)} मुहूर्त हो।"
                ),
            )
        )
    avoid_windows.sort(key=lambda w: (_to_minutes(w.start), _to_minutes(w.end)))

    avoid_minutes = [(_to_minutes(w.start), _to_minutes(w.end)) for w in avoid_windows]

    best: list[PlanWindow] = []
    brahma = muhurtha.brahma_muhurtha
    best.append(
        PlanWindow(
            id="brahma",
            label_en="Brahma Muhurtha",
            label_ne="ब्रह्म मुहूर्त",
            start=_hhmm(brahma.start_time),
            end=_hhmm(brahma.end_time),
            basis_en="Pre-dawn window from 96 to 48 minutes before sunrise. Classical time for study and meditation.",
            basis_ne="सूर्योदय हुनुभन्दा ९६ देखि ४८ मिनेट अघिको प्रभातकालीन समय। अध्ययन र ध्यानका लागि शास्त्रीय समय।",
        )
    )
    if weekday_index != 3:
        abhijit = muhurtha.abhijit_muhurtha
        ab_start = _to_minutes(abhijit.start_time)
        ab_end = _to_minutes(abhijit.end_time)
        if not any(_overlaps(ab_start, ab_end, a_s, a_e) for a_s, a_e in avoid_minutes):
            best.append(
                PlanWindow(
                    id="abhijit",
                    label_en="Abhijit Muhurtha",
                    label_ne="अभिजित मुहूर्त",
                    start=_hhmm(abhijit.start_time),
                    end=_hhmm(abhijit.end_time),
                    basis_en=(
                        "The 8th of the 15 equal daytime muhurthas, around local noon. "
                        "Auspicious on this weekday and clear of avoid windows today."
                    ),
                    basis_ne=(
                        "दिनलाई बराबर १५ भागमा बाँड्दा आठौँ मुहूर्त, स्थानीय मध्याह्नको आसपास। "
                        "यो वारका लागि शुभ र आज बच्नुपर्ने समयबाट मुक्त।"
                    ),
                )
            )

    chosen_hora: Any = None
    for lord in ("Jupiter", "Venus", "Mercury", "Moon"):
        for hora in muhurtha.day_horas:
            if hora.ruling_planet != lord or hora.nature != "Benefic":
                continue
            hs = _to_minutes(hora.start_time)
            he = _to_minutes(hora.end_time)
            if any(_overlaps(hs, he, a_s, a_e) for a_s, a_e in avoid_minutes):
                continue
            chosen_hora = hora
            break
        if chosen_hora is not None:
            break
    if chosen_hora is not None:
        lord = chosen_hora.ruling_planet
        best.append(
            PlanWindow(
                id=f"hora-{lord.lower()}",
                label_en=f"{lord} hora",
                label_ne=f"{_planet_ne(lord)} होरा",
                start=_hhmm(chosen_hora.start_time),
                end=_hhmm(chosen_hora.end_time),
                basis_en=(
                    f"{lord} is a benefic planet. This hora is one of the 12 equal daylight horas "
                    "counted from sunrise, and it does not overlap any avoid window today."
                ),
                basis_ne=(
                    f"{_planet_ne(lord)} शुभ ग्रह हो। यो होरा सूर्योदयदेखि गणना गरिएका १२ दिनको "
                    "होरामध्ये एक हो, र आज कुनै बच्नुपर्ने समयसँग ओभरल्याप हुँदैन।"
                ),
            )
        )
    best.sort(key=lambda w: (_to_minutes(w.start), _to_minutes(w.end)))
    return best, avoid_windows


# ---------------------------------------------------------------------------
# Day builder
# ---------------------------------------------------------------------------


def _bs_info(d: date_cls) -> BsDateInfo:
    bs = ad_to_bs(d.year, d.month, d.day)
    return BsDateInfo(
        year=bs.year,
        month=bs.month,
        month_name_en=bs.month_name_en,
        month_name_ne=bs.month_name_ne,
        day=bs.day,
        formatted=bs.formatted,
        formatted_ne=bs.formatted_ne,
    )


def build_day_plan(
    birth: BirthData,
    *,
    date_str: str | None = None,
    ayanamsa: Ayanamsa = Ayanamsa.JHORA_LAHIRI,
    house_system: HouseSystem = HouseSystem.WHOLE_SIGN,
) -> PlannerDay:
    """Compute the full planner day for one date (local noon at the birth place)."""
    day = _parse_iso_date(date_str) if date_str else _today_in_tz(birth.timezone)
    tz = ZoneInfo(birth.timezone)
    noon = datetime(day.year, day.month, day.day, 12, 0, tzinfo=tz)

    chart = get_planner_chart(birth, ayanamsa, house_system)
    if chart.dashas is None:
        raise ValueError("Dasha data is not available for this chart.")
    md, ad = _find_running_dasha(chart.dashas, noon)
    md_lord = clean_planet(md.lord)
    ad_lord = clean_planet(ad.lord)

    panchanga = calculate_panchanga(noon, birth.latitude, birth.longitude, birth.timezone, ayanamsa=ayanamsa)
    transit_report = calculate_transits(chart, transit_date=noon)
    tp_map = _transit_map(transit_report)

    score, band, factors = compute_day_factors(chart, panchanga, tp_map, md_lord, ad_lord)
    moon = _moon_planet(chart)
    moon_tp = tp_map["Moon"]
    weekday_index = panchanga.vara.index

    notes: list[str] = []
    notes_ne: list[str] = []
    try:
        muhurtha = calculate_muhurtha(noon, birth.latitude, birth.longitude, birth.timezone, ayanamsa=ayanamsa)
        best_windows, avoid_windows = _build_windows(muhurtha, weekday_index)
    except ValueError:
        best_windows = []
        avoid_windows = []
        notes.append(
            "No sunrise or sunset at this place on this date, so hora and muhurtha windows are not available."
        )
        notes_ne.append(
            "यो स्थानमा यो मितिमा सूर्योदय वा सूर्यास्त हुँदैन, त्यसैले होरा र मुहूर्त समय उपलब्ध छैनन्।"
        )

    weekday_info = WeekdayInfo(
        index=weekday_index,
        en=WEEKDAY_EN[weekday_index],
        ne=WEEKDAY_NE[weekday_index],
        lord=VARA_LORDS[weekday_index],
        lord_ne=_planet_ne(VARA_LORDS[weekday_index]),
    )

    return PlannerDay(
        date=day.isoformat(),
        bs_date=_bs_info(day),
        weekday=weekday_info,
        score=score,
        band=band,
        factors=factors,
        focus=_focus_line(band, factors),
        transits=_top_transits(tp_map, moon.sign, chart.ascendant.sign),
        best_windows=best_windows,
        avoid_windows=avoid_windows,
        panchanga=PanchangaSummary(
            tithi_en=panchanga.tithi.name,
            tithi_ne=_tithi_ne(panchanga.tithi.index, panchanga.tithi.name),
            paksha=panchanga.tithi.paksha,
            tithi_lord=panchanga.tithi.lord,
            tithi_lord_ne=_planet_ne(panchanga.tithi.lord),
            nakshatra_en=panchanga.nakshatra.name,
            nakshatra_ne=_nakshatra_ne(panchanga.nakshatra.name),
            pada=panchanga.nakshatra.pada,
            nakshatra_lord=panchanga.nakshatra.lord,
            nakshatra_lord_ne=_planet_ne(panchanga.nakshatra.lord),
            yoga_en=panchanga.yoga.name,
            yoga_ne=panchanga.yoga.name,
            karana_en=panchanga.karana.name,
            karana_ne=panchanga.karana.name,
            vara_en=WEEKDAY_EN[weekday_index],
            vara_ne=WEEKDAY_NE[weekday_index],
            vara_lord=VARA_LORDS[weekday_index],
            vara_lord_ne=_planet_ne(VARA_LORDS[weekday_index]),
            sunrise=panchanga.sunrise_time,
            sunset=panchanga.sunset_time,
        ),
        dasha=DashaSummary(
            mahadasha=md_lord,
            mahadasha_ne=_planet_ne(md_lord),
            antardasha=ad_lord,
            antardasha_ne=_planet_ne(ad_lord),
            md_start=md.start[:10],
            md_end=md.end[:10],
            ad_start=ad.start[:10],
            ad_end=ad.end[:10],
        ),
        moon=MoonSummary(
            sign=moon_tp.sign,
            sign_ne=SIGN_NE.get(moon_tp.sign, moon_tp.sign),
            nakshatra_en=panchanga.nakshatra.name,
            nakshatra_ne=_nakshatra_ne(panchanga.nakshatra.name),
            pada=panchanga.nakshatra.pada,
            house=moon_tp.house_from_lagna,
            house_from_moon=moon_tp.house_from_moon,
        ),
        notes=notes,
        notes_ne=notes_ne,
    )


# ---------------------------------------------------------------------------
# Month builder
# ---------------------------------------------------------------------------

_INGRESS_PLANETS = ("Saturn", "Jupiter", "Rahu", "Ketu")


def _month_dasha_events(chart: ChartData, year: int, month: int) -> list[MonthEvent]:
    if chart.dashas is None:
        return []
    prefix = f"{year:04d}-{month:02d}"
    events: list[MonthEvent] = []
    for md in chart.dashas.mahadashas:
        md_lord = clean_planet(md.lord)
        if md.start[:7] == prefix:
            events.append(
                MonthEvent(
                    date=md.start[:10],
                    kind="dasha",
                    title_en=f"Mahadasha changes to {md_lord}",
                    title_ne=f"महादशा {_planet_ne(md_lord)}मा बदलिन्छ",
                    level="mahadasha",
                    lord=md_lord,
                    lord_ne=_planet_ne(md_lord),
                )
            )
        for sub in md.subs or []:
            if sub.start[:7] == prefix:
                ad_lord = clean_planet(sub.lord)
                events.append(
                    MonthEvent(
                        date=sub.start[:10],
                        kind="dasha",
                        title_en=f"Antardasha changes to {ad_lord} in {md_lord} Mahadasha",
                        title_ne=f"{_planet_ne(md_lord)} महादशाभित्र अन्तर्दशा {_planet_ne(ad_lord)}मा बदलिन्छ",
                        level="antardasha",
                        lord=ad_lord,
                        lord_ne=_planet_ne(ad_lord),
                    )
                )
    return events


def build_month_plan(
    birth: BirthData,
    *,
    year: int,
    month: int,
    ayanamsa: Ayanamsa = Ayanamsa.JHORA_LAHIRI,
    house_system: HouseSystem = HouseSystem.WHOLE_SIGN,
) -> PlannerMonth:
    """Compute daily scores, tithi, nakshatra, dasha changes and ingresses for one month."""
    from calendar import monthrange

    if not 1 <= month <= 12:
        raise ValueError("Month must be between 1 and 12.")
    tz = ZoneInfo(birth.timezone)
    days_in_month = monthrange(year, month)[1]
    chart = get_planner_chart(birth, ayanamsa, house_system)
    if chart.dashas is None:
        raise ValueError("Dasha data is not available for this chart.")

    days: list[MonthDay] = []
    events: list[MonthEvent] = []

    first_day = date_cls(year, month, 1)
    # Sign at local noon on the day before the month, to catch an ingress on day 1.
    prev_noon = datetime(first_day.year, first_day.month, first_day.day, 12, 0, tzinfo=tz) - timedelta(days=1)
    prev_tp_map = _transit_map(calculate_transits(chart, transit_date=prev_noon))
    prev_signs = {name: prev_tp_map[name].sign for name in _INGRESS_PLANETS}
    last_transit_day = prev_noon.date()

    for day_num in range(1, days_in_month + 1):
        day = date_cls(year, month, day_num)
        noon = datetime(day.year, day.month, day.day, 12, 0, tzinfo=tz)
        panchanga = calculate_panchanga(
            noon, birth.latitude, birth.longitude, birth.timezone, ayanamsa=ayanamsa
        )
        transit_report = calculate_transits(chart, transit_date=noon)
        tp_map = _transit_map(transit_report)
        md, ad = _find_running_dasha(chart.dashas, noon)
        md_lord = clean_planet(md.lord)
        ad_lord = clean_planet(ad.lord)
        score, band, _factors = compute_day_factors(chart, panchanga, tp_map, md_lord, ad_lord)
        moon_tp = tp_map["Moon"]
        weekday_index = panchanga.vara.index
        bs = _bs_info(day)
        days.append(
            MonthDay(
                date=day.isoformat(),
                day=day_num,
                weekday_index=weekday_index,
                weekday_en=WEEKDAY_EN[weekday_index],
                weekday_ne=WEEKDAY_NE[weekday_index],
                score=score,
                band=band,
                tithi_en=panchanga.tithi.name,
                tithi_ne=_tithi_ne(panchanga.tithi.index, panchanga.tithi.name),
                nakshatra_en=panchanga.nakshatra.name,
                nakshatra_ne=_nakshatra_ne(panchanga.nakshatra.name),
                pada=panchanga.nakshatra.pada,
                moon_sign=moon_tp.sign,
                moon_sign_ne=SIGN_NE.get(moon_tp.sign, moon_tp.sign),
                house_from_moon=moon_tp.house_from_moon,
                bs_day=bs.day,
                bs_month_name_en=bs.month_name_en,
                bs_month_name_ne=bs.month_name_ne,
                bs_formatted=bs.formatted,
                bs_formatted_ne=bs.formatted_ne,
            )
        )
        # Ingresses: compare each slow planet's sign with the previous day's noon.
        gap_days = (day - last_transit_day).days
        if gap_days > 1:
            # Defensive: should not happen because days are consecutive.
            prev_tp_map = _transit_map(
                calculate_transits(
                    chart,
                    transit_date=datetime(day.year, day.month, day.day, 12, 0, tzinfo=tz)
                    - timedelta(days=1),
                )
            )
            prev_signs = {name: prev_tp_map[name].sign for name in _INGRESS_PLANETS}
        for planet in _INGRESS_PLANETS:
            new_sign = tp_map[planet].sign
            old_sign = prev_signs[planet]
            if new_sign != old_sign:
                events.append(
                    MonthEvent(
                        date=day.isoformat(),
                        kind="ingress",
                        title_en=f"{planet} enters {new_sign} from {old_sign}",
                        title_ne=f"{_planet_ne(planet)} {SIGN_NE.get(old_sign, old_sign)}बाट {SIGN_NE.get(new_sign, new_sign)}मा प्रवेश गर्छ",
                        sign_from=old_sign,
                        sign_from_ne=SIGN_NE.get(old_sign, old_sign),
                        sign_to=new_sign,
                        sign_to_ne=SIGN_NE.get(new_sign, new_sign),
                    )
                )
            prev_signs[planet] = new_sign
        last_transit_day = day

    events.extend(_month_dasha_events(chart, year, month))
    events.sort(key=lambda e: (e.date, 0 if e.kind == "dasha" else 1, e.title_en))

    return PlannerMonth(
        year=year,
        month=month,
        days_in_month=days_in_month,
        days=days,
        events=events,
    )


# ---------------------------------------------------------------------------
# Goal periods
# ---------------------------------------------------------------------------

_GOAL_REASON_LABEL_EN: dict[str, str] = {
    "house_lord_transit": "House lord in a supportive transit",
    "dasha_md": "Mahadasha lord rules your goal house",
    "dasha_ad": "Antardasha lord rules your goal house",
    "benefic_support": "Benefic planet supports your goal house",
}
_GOAL_REASON_LABEL_NE: dict[str, str] = {
    "house_lord_transit": "भावेश शुभ गोचरमा",
    "dasha_md": "महादशा स्वामी तपाईंको लक्ष्य भावका स्वामी हुन्",
    "dasha_ad": "अन्तर्दशा स्वामी तपाईंको लक्ष्य भावका स्वामी हुन्",
    "benefic_support": "शुभ ग्रहले तपाईंको लक्ष्य भावलाई साथ दिन्छ",
}
_GOAL_REASON_WEIGHT: dict[str, int] = {
    "house_lord_transit": 40,
    "dasha_md": 35,
    "benefic_support": 25,
    "dasha_ad": 20,
}


def _goal_day_eval(
    chart: ChartData,
    tp_map: dict[str, TransitPlanet],
    md_lord: str,
    ad_lord: str,
    houses: list[int],
) -> tuple[int, list[tuple[str, str, str]]]:
    """Return (strength, reasons) for one day. Each reason is (key, text_en, text_ne)."""
    lords: list[tuple[int, str]] = []
    for h in houses:
        lord = clean_planet(chart.houses[h - 1].sign_lord)
        lords.append((h, lord))
    reasons: list[tuple[str, str, str, int]] = []

    for h, lord in lords:
        tp = tp_map.get(lord)
        if tp is not None and tp.house_from_moon in FAVORABLE_GOCHAR_HOUSES.get(lord, []):
            reasons.append(
                (
                    "house_lord_transit",
                    f"{lord}, lord of your {_ord(h)} house, is transiting the {_ord(tp.house_from_moon)} "
                    f"house from your Moon, a supportive Gochar house.",
                    f"तपाईंको {_ord_ne(h)} भावका स्वामी {_planet_ne(lord)} चन्द्रबाट "
                    f"{_ord_ne(tp.house_from_moon)} भावमा शुभ गोचरमा छन्।",
                    40,
                )
            )
            break

    for h, lord in lords:
        if lord == md_lord:
            reasons.append(
                (
                    "dasha_md",
                    f"{lord}, lord of your {_ord(h)} house, is the running Mahadasha lord.",
                    f"तपाईंको {_ord_ne(h)} भावका स्वामी {_planet_ne(lord)} हाल महादशामा छन्।",
                    35,
                )
            )
            break
    else:
        for h, lord in lords:
            if lord == ad_lord:
                reasons.append(
                    (
                        "dasha_ad",
                        f"{lord}, lord of your {_ord(h)} house, is the running Antardasha lord.",
                        f"तपाईंको {_ord_ne(h)} भावका स्वामी {_planet_ne(lord)} हाल अन्तर्दशामा छन्।",
                        20,
                    )
                )
                break

    jup = tp_map.get("Jupiter")
    if jup is not None and jup.house_from_lagna in houses:
        reasons.append(
            (
                "benefic_support",
                f"Jupiter transits the {_ord(jup.house_from_lagna)} house from your Lagna, a house linked to your goal.",
                f"गुरु लग्नबाट {_ord_ne(jup.house_from_lagna)} भावमा छन्, जुन तपाईंको लक्ष्यसँग जोडिएको भाव हो।",
                15,
            )
        )
    for benefic in ("Venus", "Mercury"):
        b = tp_map.get(benefic)
        if b is not None and b.house_from_lagna in houses:
            reasons.append(
                (
                    "benefic_support",
                    f"{benefic} transits the {_ord(b.house_from_lagna)} house from your Lagna, a house linked to your goal.",
                    f"{_planet_ne(benefic)} लग्नबाट {_ord_ne(b.house_from_lagna)} भावमा छ, जुन तपाईंको लक्ष्यसँग जोडिएको भाव हो।",
                    10,
                )
            )
            break

    # Merge duplicate keys, summing benefit, capped by the factor ceilings.
    strength = 0
    seen: set[str] = set()
    unique: list[tuple[str, str, str]] = []
    for key, text_en, text_ne, pts in reasons:
        if key == "benefic_support":
            if key in seen:
                # A second benefic support adds to the same 25 point factor.
                strength += pts
                continue
            seen.add(key)
            unique.append((key, text_en, text_ne))
            strength += pts
        else:
            if key in seen:
                continue
            seen.add(key)
            unique.append((key, text_en, text_ne))
            strength += pts
    return max(0, min(100, strength)), unique


def build_goal_periods(
    birth: BirthData,
    *,
    category: GoalCategory,
    start_date: str | None = None,
    days: int = 90,
    ayanamsa: Ayanamsa = Ayanamsa.JHORA_LAHIRI,
    house_system: HouseSystem = HouseSystem.WHOLE_SIGN,
) -> GoalPeriods:
    """Find supportive periods for a goal category in the next N days (computed, never invented)."""
    if category not in GOAL_HOUSE_MAP:
        raise ValueError(f"Unknown category: {category!r}.")
    if not 1 <= days <= 180:
        raise ValueError("days must be between 1 and 180.")
    start = _parse_iso_date(start_date, "start_date") if start_date else _today_in_tz(birth.timezone)
    end = start + timedelta(days=days - 1)
    houses = GOAL_HOUSE_MAP[category]
    tz = ZoneInfo(birth.timezone)
    chart = get_planner_chart(birth, ayanamsa, house_system)
    if chart.dashas is None:
        raise ValueError("Dasha data is not available for this chart.")

    house_lords = [clean_planet(chart.houses[h - 1].sign_lord) for h in houses]
    house_lords_ne = [_planet_ne(lord) for lord in house_lords]

    daily: list[tuple[date_cls, int, list[tuple[str, str, str]]]] = []
    for offset in range(days):
        day = start + timedelta(days=offset)
        noon = datetime(day.year, day.month, day.day, 12, 0, tzinfo=tz)
        tp_map = _transit_map(calculate_transits(chart, transit_date=noon))
        md, ad = _find_running_dasha(chart.dashas, noon)
        strength, reasons = _goal_day_eval(
            chart, tp_map, clean_planet(md.lord), clean_planet(ad.lord), houses
        )
        daily.append((day, strength, reasons))

    periods: list[GoalPeriod] = []
    run: list[tuple[date_cls, int, list[tuple[str, str, str]]]] = []

    def _flush() -> None:
        if not run:
            return
        first = run[0]
        avg = round(sum(item[1] for item in run) / len(run))
        reason_map: dict[str, tuple[str, str]] = {}
        for _day, _s, reasons in run:
            for key, text_en, text_ne in reasons:
                if key not in reason_map:
                    reason_map[key] = (text_en, text_ne)
        ordered_keys = sorted(reason_map, key=lambda k: -_GOAL_REASON_WEIGHT.get(k, 0))
        dominant = ordered_keys[0] if ordered_keys else ""
        periods.append(
            GoalPeriod(
                start=first[0].isoformat(),
                end=run[-1][0].isoformat(),
                days=len(run),
                strength=avg,
                label_en=_GOAL_REASON_LABEL_EN.get(dominant, "Supportive period"),
                label_ne=_GOAL_REASON_LABEL_NE.get(dominant, "सहयोगी अवधि"),
                reasons=[
                    GoalReason(key=k, text_en=reason_map[k][0], text_ne=reason_map[k][1])
                    for k in ordered_keys
                ],
            )
        )
        run.clear()

    for item in daily:
        if item[1] >= _GOAL_SUPPORTIVE_MIN:
            run.append(item)
        else:
            _flush()
    _flush()

    return GoalPeriods(
        category=category,
        houses=houses,
        house_lords=house_lords,
        house_lords_ne=house_lords_ne,
        start_date=start.isoformat(),
        end_date=end.isoformat(),
        days=days,
        periods=periods,
    )


def perf_ms(start_perf: float) -> float:
    """Elapsed milliseconds since a time.perf_counter() reading."""
    return round((time.perf_counter() - start_perf) * 1000.0, 1)
