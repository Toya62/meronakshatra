"""Backend tests for the daily life planner (Today, Calendar, Goals).

Fixed chart: born 1990-05-15 14:30 in Pune (18.5204 N, 73.8567 E, Asia/Kolkata),
ayanamsa jhora_lahiri, WholeSign. All expected numbers below were computed once
from the deterministic engine (Swiss Ephemeris + Vimshottari dasha) and frozen.
"""

from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

import nakshatra.api as api_module
from nakshatra.ai.service import RAGService
from nakshatra.ai.synthesize import Answer, BaseSynthesizer, build_prompt
from nakshatra.api import app
from nakshatra.core import BirthData
from nakshatra.planner import (
    GOAL_HOUSE_MAP,
    build_day_plan,
    build_goal_periods,
    build_month_plan,
)

PUNE_BIRTH = dict(
    year=1990,
    month=5,
    day=15,
    hour=14,
    minute=30,
    second=0,
    latitude=18.5204,
    longitude=73.8567,
    timezone="Asia/Kolkata",
    place_name="Pune",
)

HHMM = re.compile(r"^\d{2}:\d{2}$")


@pytest.fixture(scope="module")
def client() -> TestClient:
    return TestClient(app)


def _minutes(value: str) -> int:
    h, m = value.split(":")
    return int(h) * 60 + int(m)


def _overlap(a_start: str, a_end: str, b_start: str, b_end: str) -> bool:
    return _minutes(a_start) < _minutes(b_end) and _minutes(b_start) < _minutes(a_end)


# ---------------------------------------------------------------------------
# Day endpoint
# ---------------------------------------------------------------------------


class TestPlannerDay:
    def test_day_2026_12_27_frozen(self, client: TestClient):
        r = client.post("/planner/day", json={**PUNE_BIRTH, "date": "2026-12-27"})
        assert r.status_code == 200
        body = r.json()
        assert body["success"] is True
        d = body["data"]

        # Date header: AD + BS, weekday, panchanga, dasha.
        assert d["date"] == "2026-12-27"
        assert d["bs_date"]["formatted"] == "2083 Poush 12"
        assert d["bs_date"]["formatted_ne"] == "२०८३ पुस १२"
        assert d["weekday"] == {
            "index": 0,
            "en": "Sunday",
            "ne": "आइतबार",
            "lord": "Sun",
            "lord_ne": "सूर्य",
        }
        assert d["panchanga"]["tithi_en"] == "Krishna Chaturthi"
        assert d["panchanga"]["tithi_ne"] == "कृष्ण चतुर्थी"
        assert d["panchanga"]["nakshatra_en"] == "Ashlesha"
        assert d["panchanga"]["nakshatra_ne"] == "आश्लेषा"
        assert d["panchanga"]["pada"] == 3
        assert d["panchanga"]["yoga_en"] == "Vishkambha"
        assert d["panchanga"]["karana_en"] == "Balava"
        assert d["panchanga"]["sunrise"] == "07:05:48"
        assert d["panchanga"]["sunset"] == "18:05:15"
        assert d["dasha"]["mahadasha"] == "Rahu"
        assert d["dasha"]["antardasha"] == "Moon"
        assert d["dasha"]["md_start"] == "2011-01-04"
        assert d["dasha"]["md_end"] == "2029-01-04"
        assert d["dasha"]["ad_start"] == "2026-06-17"
        assert d["dasha"]["ad_end"] == "2027-12-17"
        assert d["moon"]["sign"] == "Cancer"
        assert d["moon"]["sign_ne"] == "कर्क"
        assert d["moon"]["house_from_moon"] == 7
        assert d["moon"]["house"] == 12

        # Score and factor breakdown.
        assert d["score"] == 53
        assert d["band"] == "steady"
        assert body["meta"]["score"] == 53
        points = {f["key"]: f["points"] for f in d["factors"]}
        assert points == {"moon_house": 25, "tithi": 5, "dasha": 8, "contacts": 11, "vara": 4}
        assert [f["max_points"] for f in d["factors"]] == [25, 20, 20, 25, 10]
        assert sum(points.values()) == d["score"]
        for f in d["factors"]:
            assert 0 <= f["points"] <= f["max_points"]
            assert f["title_en"] and f["title_ne"]
            assert f["detail_en"] and f["detail_ne"]
        polarity = {f["key"]: f["polarity"] for f in d["factors"]}
        assert polarity == {
            "moon_house": "positive",
            "tithi": "negative",
            "dasha": "negative",
            "contacts": "negative",
            "vara": "neutral",
        }

        # Focus line: deterministic template, both languages.
        assert d["focus"]["en"] == (
            "The Moon gives mixed support today. Do routine work and leave risky starts "
            "for a stronger day."
        )
        assert d["focus"]["ne"].startswith("चन्द्रको साथ आज मिश्रित छ।")

        # Top 3 transits.
        assert [(t["planet"], t["sign"], t["house_from_moon"], t["house_from_lagna"]) for t in d["transits"]] == [
            ("Rahu", "Capricorn", 1, 6),
            ("Ketu", "Cancer", 7, 12),
            ("Mars", "Leo", 8, 1),
        ]
        for t in d["transits"]:
            assert t["planet_ne"] and t["sign_ne"] and t["text_en"] and t["text_ne"]

        # Best windows: Brahma Muhurtha and the first clean Jupiter hora.
        assert [(w["id"], w["start"], w["end"]) for w in d["best_windows"]] == [
            ("brahma", "05:29", "06:17"),
            ("hora-jupiter", "11:40", "12:35"),
        ]
        # Avoid windows: Yamaganda, Gulika, Durmuhurtha 14, Rahu Kalam on Sunday.
        assert [(w["id"], w["start"], w["end"]) for w in d["avoid_windows"]] == [
            ("yamaganda", "12:35", "13:57"),
            ("gulika", "15:20", "16:42"),
            ("durmuhurtha-14", "16:37", "17:21"),
            ("rahu", "16:42", "18:05"),
        ]
        for w in d["best_windows"] + d["avoid_windows"]:
            assert HHMM.match(w["start"]) and HHMM.match(w["end"])
            assert _minutes(w["start"]) < _minutes(w["end"])
            assert w["label_en"] and w["label_ne"] and w["basis_en"] and w["basis_ne"]
        assert d["notes"] == [] and d["notes_ne"] == []

    def test_best_windows_never_overlap_avoid_windows(self, client: TestClient):
        for day in ("2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"):
            d = client.post("/planner/day", json={**PUNE_BIRTH, "date": day}).json()["data"]
            for best in d["best_windows"]:
                for avoid in d["avoid_windows"]:
                    assert not _overlap(best["start"], best["end"], avoid["start"], avoid["end"]), (
                        day, best["id"], avoid["id"]
                    )

    def test_rahu_kalam_changes_with_weekday(self, client: TestClient):
        # Sunday Rahu Kalam is the 8th daylight part (late afternoon).
        sun = client.post("/planner/day", json={**PUNE_BIRTH, "date": "2026-12-27"}).json()["data"]
        # Monday Rahu Kalam is the 2nd daylight part (morning).
        mon = client.post("/planner/day", json={**PUNE_BIRTH, "date": "2026-12-28"}).json()["data"]
        sun_rahu = next(w for w in sun["avoid_windows"] if w["id"] == "rahu")
        mon_rahu = next(w for w in mon["avoid_windows"] if w["id"] == "rahu")
        assert (sun_rahu["start"], sun_rahu["end"]) == ("16:42", "18:05")
        assert (mon_rahu["start"], mon_rahu["end"]) == ("08:28", "09:51")
        assert "8th part of Sunday daylight" in sun_rahu["basis_en"]
        assert "2nd part of Monday daylight" in mon_rahu["basis_en"]
        assert "सोमबार" in mon_rahu["basis_ne"]

    def test_abhijit_absent_on_wednesday_and_present_on_thursday(self, client: TestClient):
        wed = client.post("/planner/day", json={**PUNE_BIRTH, "date": "2026-12-30"}).json()["data"]
        thu = client.post("/planner/day", json={**PUNE_BIRTH, "date": "2026-12-31"}).json()["data"]
        assert wed["weekday"]["en"] == "Wednesday"
        assert "abhijit" not in [w["id"] for w in wed["best_windows"]]
        assert thu["weekday"]["en"] == "Thursday"
        abhijit = next(w for w in thu["best_windows"] if w["id"] == "abhijit")
        assert (abhijit["start"], abhijit["end"]) == ("12:15", "12:59")
        # Brahma Muhurtha and a clean benefic hora are still present.
        assert {"brahma", "hora-mercury"} <= {w["id"] for w in thu["best_windows"]}

    def test_day_is_deterministic(self, client: TestClient):
        first = client.post("/planner/day", json={**PUNE_BIRTH, "date": "2026-12-27"}).json()["data"]
        second = client.post("/planner/day", json={**PUNE_BIRTH, "date": "2026-12-27"}).json()["data"]
        assert first == second

    def test_polar_latitude_returns_plain_notes(self, client: TestClient):
        r = client.post(
            "/planner/day",
            json={
                **PUNE_BIRTH,
                "latitude": 78.22,
                "longitude": 15.65,
                "timezone": "Arctic/Longyearbyen",
                "place_name": "Longyearbyen",
                "date": "2026-06-21",
            },
        )
        assert r.status_code == 200
        d = r.json()["data"]
        assert d["panchanga"]["sunrise"] is None
        assert d["best_windows"] == []
        assert d["avoid_windows"] == []
        assert d["notes"] and "No sunrise or sunset" in d["notes"][0]
        assert d["notes_ne"] and d["notes_ne"][0]
        assert 0 <= d["score"] <= 100

    def test_invalid_date_returns_400(self, client: TestClient):
        r = client.post("/planner/day", json={**PUNE_BIRTH, "date": "2026-13-40"})
        assert r.status_code == 400
        r = client.post("/planner/day", json={**PUNE_BIRTH, "date": "not-a-date"})
        assert r.status_code == 400


# ---------------------------------------------------------------------------
# Month endpoint
# ---------------------------------------------------------------------------

EXPECTED_DEC_SCORES = [
    40, 33, 54, 50, 73, 73, 60, 69, 71, 34,
    37, 73, 60, 75, 60, 65, 67, 54, 75, 47,
    46, 48, 50, 64, 63, 72, 53, 38, 34, 45, 48,
]


class TestPlannerMonth:
    def test_month_2026_12_frozen(self, client: TestClient):
        r = client.post("/planner/month", json={**PUNE_BIRTH, "target_year": 2026, "target_month": 12})
        assert r.status_code == 200
        body = r.json()
        m = body["data"]
        assert m["year"] == 2026 and m["month"] == 12 and m["days_in_month"] == 31
        assert len(m["days"]) == 31
        scores = [d["score"] for d in m["days"]]
        assert scores == EXPECTED_DEC_SCORES
        assert sum(scores) == 1731
        for d in m["days"]:
            assert 0 <= d["score"] <= 100
            expected_band = "high" if d["score"] >= 70 else "steady" if d["score"] >= 45 else "careful"
            assert d["band"] == expected_band
            assert d["tithi_en"] and d["tithi_ne"]
            assert d["nakshatra_en"] and d["nakshatra_ne"]
            assert d["moon_sign"] and d["moon_sign_ne"]
            assert d["bs_day"] >= 1 and d["bs_month_name_en"] and d["bs_formatted_ne"]
        # Frozen spots on fixed dates.
        by_day = {d["day"]: d for d in m["days"]}
        assert by_day[27]["date"] == "2026-12-27"
        assert by_day[27]["score"] == 53
        assert by_day[27]["weekday_en"] == "Sunday"
        assert by_day[27]["tithi_en"] == "Krishna Chaturthi"
        assert by_day[27]["nakshatra_en"] == "Ashlesha"
        assert by_day[27]["bs_formatted"] == "2083 Poush 12"
        assert by_day[1]["score"] == 40
        assert by_day[31]["score"] == 48
        bands = {d["band"] for d in m["days"]}
        assert bands == {"high", "steady", "careful"}

    def test_month_events_ingress_and_dasha(self, client: TestClient):
        m = client.post("/planner/month", json={**PUNE_BIRTH, "target_year": 2026, "target_month": 12}).json()["data"]
        events = m["events"]
        ingress = {(e["date"], e["title_en"]) for e in events if e["kind"] == "ingress"}
        assert ingress == {
            ("2026-12-06", "Ketu enters Cancer from Leo"),
            ("2026-12-06", "Rahu enters Capricorn from Aquarius"),
        }
        for e in events:
            if e["kind"] == "ingress":
                assert e["sign_from"] and e["sign_to"] and e["sign_from_ne"] and e["sign_to_ne"]
                assert e["title_ne"]

    def test_month_marks_dasha_changes(self, client: TestClient):
        # For this chart the Rahu Mahadasha runs 2011-01-04 to 2029-01-04.
        # Its first antardasha (Jupiter) also starts 2029-01-04, in January 2029.
        m = client.post("/planner/month", json={**PUNE_BIRTH, "target_year": 2029, "target_month": 1}).json()["data"]
        dasha_events = [e for e in m["events"] if e["kind"] == "dasha"]
        dates = {e["date"] for e in dasha_events}
        assert "2029-01-04" in dates
        md_events = [e for e in dasha_events if e["level"] == "mahadasha"]
        assert any(e["lord"] == "Jupiter" and e["date"] == "2029-01-04" for e in md_events)
        ad_events = [e for e in dasha_events if e["level"] == "antardasha"]
        assert any(e["lord"] == "Jupiter" and e["date"] == "2029-01-04" for e in ad_events)
        assert any(e["title_en"] == "Mahadasha changes to Jupiter" for e in md_events)
        for e in dasha_events:
            assert e["lord"] and e["lord_ne"] and e["title_en"] and e["title_ne"]

    def test_month_is_deterministic_and_fast(self, client: TestClient):
        r1 = client.post("/planner/month", json={**PUNE_BIRTH, "target_year": 2026, "target_month": 12})
        r2 = client.post("/planner/month", json={**PUNE_BIRTH, "target_year": 2026, "target_month": 12})
        assert r1.json()["data"] == r2.json()["data"]
        ms = r2.json()["meta"]["compute_ms"]
        print(f"planner month compute_ms={ms}")
        assert ms < 5000

    def test_invalid_month_returns_422(self, client: TestClient):
        assert client.post("/planner/month", json={**PUNE_BIRTH, "target_year": 2026, "target_month": 13}).status_code == 422
        assert client.post("/planner/month", json={**PUNE_BIRTH, "target_year": 1800, "target_month": 1}).status_code == 422


# ---------------------------------------------------------------------------
# Goal periods
# ---------------------------------------------------------------------------


class TestPlannerGoals:
    @pytest.mark.parametrize(
        ("category", "houses"),
        [
            ("career", [10]),
            ("money", [2, 11]),
            ("relationship", [7]),
            ("health", [1, 6]),
            ("study", [4, 5]),
            ("family", [4]),
            ("other", [1, 9]),
        ],
    )
    def test_category_house_mapping(self, client: TestClient, category: str, houses: list[int]):
        r = client.post(
            "/planner/goal-periods",
            json={**PUNE_BIRTH, "category": category, "start_date": "2027-01-01", "days": 90},
        )
        assert r.status_code == 200
        g = r.json()["data"]
        assert g["category"] == category
        assert g["houses"] == houses
        assert g["start_date"] == "2027-01-01"
        assert g["end_date"] == "2027-03-31"
        assert g["days"] == 90
        assert len(g["house_lords"]) == len(houses)
        assert len(g["house_lords_ne"]) == len(houses)

    def test_career_periods_frozen(self, client: TestClient):
        r = client.post(
            "/planner/goal-periods",
            json={**PUNE_BIRTH, "category": "career", "start_date": "2027-01-01", "days": 90},
        )
        g = r.json()["data"]
        assert g["house_lords"] == ["Venus"]
        assert g["house_lords_ne"] == ["शुक्र"]
        assert len(g["periods"]) == 1
        p = g["periods"][0]
        assert (p["start"], p["end"], p["days"], p["strength"]) == (
            "2027-01-02", "2027-03-31", 89, 40
        )
        assert p["label_en"] == "House lord in a supportive transit"
        assert p["label_ne"] == "भावेश शुभ गोचरमा"
        assert [r["key"] for r in p["reasons"]] == ["house_lord_transit"]
        assert "Venus" in p["reasons"][0]["text_en"]
        assert "शुक्र" in p["reasons"][0]["text_ne"]

    def test_health_and_study_periods_frozen(self, client: TestClient):
        health = client.post(
            "/planner/goal-periods",
            json={**PUNE_BIRTH, "category": "health", "start_date": "2027-01-01", "days": 90},
        ).json()["data"]
        assert health["house_lords"] == ["Sun", "Saturn"]
        assert [(p["start"], p["end"], p["days"], p["strength"]) for p in health["periods"]] == [
            ("2027-01-01", "2027-03-31", 90, 49)
        ]
        assert [r["key"] for r in health["periods"][0]["reasons"]] == [
            "house_lord_transit", "benefic_support"
        ]

        study = client.post(
            "/planner/goal-periods",
            json={**PUNE_BIRTH, "category": "study", "start_date": "2027-01-01", "days": 90},
        ).json()["data"]
        assert study["house_lords"] == ["Mars", "Jupiter"]
        assert [(p["start"], p["end"], p["days"], p["strength"]) for p in study["periods"]] == [
            ("2027-01-25", "2027-03-31", 66, 45)
        ]

    def test_periods_are_sorted_non_overlapping_and_in_range(self, client: TestClient):
        start = date(2027, 1, 1)
        end = start + timedelta(days=89)
        for category in GOAL_HOUSE_MAP:
            g = client.post(
                "/planner/goal-periods",
                json={**PUNE_BIRTH, "category": category, "start_date": "2027-01-01", "days": 90},
            ).json()["data"]
            prev_end: date | None = None
            for p in g["periods"]:
                p_start = date.fromisoformat(p["start"])
                p_end = date.fromisoformat(p["end"])
                assert start <= p_start <= p_end <= end
                assert p["days"] == (p_end - p_start).days + 1
                assert 40 <= p["strength"] <= 100
                assert p["label_en"] and p["label_ne"] and p["reasons"]
                if prev_end is not None:
                    assert p_start > prev_end
                prev_end = p_end

    def test_goal_days_override_and_validation(self, client: TestClient):
        r = client.post(
            "/planner/goal-periods",
            json={**PUNE_BIRTH, "category": "career", "start_date": "2027-01-01", "days": 30},
        )
        assert r.status_code == 200
        assert r.json()["data"]["end_date"] == "2027-01-30"
        assert (
            client.post("/planner/goal-periods", json={**PUNE_BIRTH, "category": "unknown"}).status_code
            == 422
        )
        assert (
            client.post(
                "/planner/goal-periods", json={**PUNE_BIRTH, "category": "career", "days": 500}
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/planner/goal-periods",
                json={**PUNE_BIRTH, "category": "career", "start_date": "01-01-2027"},
            ).status_code
            == 400
        )


# ---------------------------------------------------------------------------
# Shared formula sanity (pure module level)
# ---------------------------------------------------------------------------


def test_module_constants_match_documented_formula():
    assert GOAL_HOUSE_MAP == {
        "career": [10],
        "money": [2, 11],
        "relationship": [7],
        "health": [1, 6],
        "study": [4, 5],
        "family": [4],
        "other": [1, 9],
    }
    birth = BirthData(**PUNE_BIRTH)
    day = build_day_plan(birth, date_str="2026-12-27")
    month = build_month_plan(birth, year=2026, month=12)
    # The month grid and the day endpoint agree on the same date.
    assert next(d for d in month.days if d.day == 27).score == day.score
    goal = build_goal_periods(birth, category="career", start_date="2027-01-01", days=90)
    assert goal.periods and goal.periods[0].start == "2027-01-02"


# ---------------------------------------------------------------------------
# AI planner context
# ---------------------------------------------------------------------------


class _CapturingSynthesizer(BaseSynthesizer):
    def __init__(self) -> None:
        self.prompts: list[str] = []
        self.contexts: list[dict | None] = []

    def synthesize(self, question, results, birth_context=None, language="en"):
        self.prompts.append(build_prompt(question, results, birth_context=birth_context, language=language))
        self.contexts.append(birth_context)
        return Answer(question=question, answer="Stub answer.", model="capture")


def test_build_prompt_includes_planner_context_and_no_invention_rule():
    planner = "Day 2026-12-27 score 53. Factors: moon_house 25, tithi 5."
    ctx = {
        "planets": [{"name": "Moon", "house": 6}],
        "house_system": "WholeSign",
        "planner_context": planner,
    }
    prompt = build_prompt("How is today for me?", [], birth_context=ctx)
    assert "PLANNER CONTEXT (COMPUTED, GROUND TRUTH): " + planner in prompt
    assert "Never invent transits, scores, windows or dates" in prompt
    assert "Cite the factors you use" in prompt
    # The planner block must not be duplicated inside the compact chart JSON.
    assert prompt.count(planner) == 1


@pytest.fixture()
def mini_corpus(tmp_path):
    work_dir = tmp_path / "corpus" / "bphs"
    work_dir.mkdir(parents=True)
    (work_dir / "meta.json").write_text(
        json.dumps({"work": "BPHS", "translator": "R. Santhanam", "license": "public domain"}),
        encoding="utf-8",
    )
    (work_dir / "bphs.txt").write_text(
        "Chapter 1, Verse 1: The Sun in the first house gives career success.\n",
        encoding="utf-8",
    )
    return tmp_path / "corpus"


def test_rag_ask_passes_planner_context_to_synthesizer(mini_corpus, tmp_path, monkeypatch):
    capturing = _CapturingSynthesizer()
    monkeypatch.setattr(
        api_module,
        "_rag_service",
        RAGService(synthesizer=capturing),
    )
    client = TestClient(app)
    index_dir = tmp_path / "index"
    ingest = client.post(
        "/rag/ingest",
        json={"corpus_dir": str(mini_corpus), "index_dir": str(index_dir)},
    )
    assert ingest.status_code == 200
    planner = "Day 2026-12-27 score 53, band steady. Best windows: 05:29-06:17 Brahma Muhurtha."
    r = client.post(
        "/rag/ask",
        json={
            "question": "Is today good for signing a contract?",
            "index_dir": str(index_dir),
            "birth": PUNE_BIRTH,
            "planner_context": planner,
        },
    )
    assert r.status_code == 200
    assert len(capturing.prompts) == 1
    assert "PLANNER CONTEXT (COMPUTED, GROUND TRUTH): " + planner in capturing.prompts[0]
    assert "Never invent transits, scores, windows or dates" in capturing.prompts[0]
    ctx = capturing.contexts[0]
    assert ctx is not None and ctx.get("planner_context") == planner
    # The chart itself is unchanged: planner_context never overrides chart fields.
    assert ctx.get("ascendant", {}).get("sign") == "Leo"


def test_day_and_month_use_same_scoring_engine():
    birth = BirthData(**PUNE_BIRTH)
    tz = ZoneInfo("Asia/Kolkata")
    day = date(2026, 12, 27)
    noon = datetime(day.year, day.month, day.day, 12, 0, tzinfo=tz)
    plan = build_day_plan(birth, date_str="2026-12-27")
    assert plan.date == noon.date().isoformat()
    assert plan.score == sum(f.points for f in plan.factors)
