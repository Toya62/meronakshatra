"""Tests for the deterministic chart opening reading (POST /chart/insight)."""

from __future__ import annotations

import re

import pytest
from fastapi.testclient import TestClient

from nakshatra.api import app
from nakshatra.core import Ayanamsa, BirthData, HouseSystem
from nakshatra.engine import default_engine
from nakshatra.insight import build_chart_insight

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

SECOND_BIRTH = dict(
    year=1988,
    month=11,
    day=2,
    hour=7,
    minute=10,
    second=0,
    latitude=27.7172,
    longitude=85.3240,
    timezone="Asia/Kathmandu",
    place_name="Kathmandu",
)


@pytest.fixture(scope="module")
def client() -> TestClient:
    return TestClient(app)


def _pune_insight():
    birth = BirthData(**PUNE_BIRTH)
    chart = default_engine.natal_chart(
        birth,
        ayanamsa=Ayanamsa.JHORA_LAHIRI,
        house_system=HouseSystem.WHOLE_SIGN,
    )
    return build_chart_insight(chart)


class TestChartInsightFrozen:
    def test_pune_chart_facts_frozen(self):
        insight = _pune_insight()
        assert insight.lagna == "Leo"
        assert insight.lagna_ne == "सिंह"
        assert insight.lagna_lord == "Sun"
        assert insight.moon_nakshatra == "Uttara Ashadha"
        assert insight.moon_nakshatra_ne == "उत्तराषाढा"
        assert insight.moon_pada == 2
        assert insight.moon_sign == "Capricorn"
        assert insight.moon_sign_ne == "मकर"
        assert insight.sun_sign == "Taurus"
        assert insight.sun_sign_ne == "वृष"

    def test_pune_dasha_frozen(self):
        dasha = _pune_insight().dasha
        # Dasha lords arrive as node aliases ("North Node"); the reading uses Rahu.
        assert dasha.mahadasha == "Rahu"
        assert dasha.mahadasha_ne == "राहु"
        assert dasha.antardasha == "Moon"
        assert dasha.antardasha_ne == "चन्द्र"
        assert dasha.md_end == "2029-01-04"
        assert dasha.ad_end == "2027-12-17"

    def test_pune_headline_and_chapter_frozen(self):
        insight = _pune_insight()
        assert insight.headline_en == (
            "A Leo Lagna, Uttara Ashadha Moon: warm authority that grows steadier with time."
        )
        assert insight.headline_ne == "सिंह लग्न, उत्तराषाढा चन्द्र: न्यानो अधिकार, जो समयसँगै अझ स्थिर हुन्छ।"
        assert insight.chapter_en == (
            "Your current chapter is Rahu Mahadasha with Moon Antardasha: ambition, unusual "
            "openings and new territory, expressed through feelings, home and public connection."
        )
        assert "राहु महादशा" in insight.chapter_ne
        assert "चन्द्र अन्तर्दशा" in insight.chapter_ne

    def test_pune_signature_yoga_frozen(self):
        yoga = _pune_insight().signature_yoga
        assert yoga is not None
        assert yoga.name_en == "Maha Dhana Yoga (2nd & 11th Lords Conjunction)"
        assert yoga.name_ne == "महा धन योग"
        assert "steady earning capacity" in yoga.note_en
        assert "महा धन योग" in yoga.note_ne

    def test_pune_signals(self):
        insight = _pune_insight()
        assert [s.key for s in insight.signals] == ["lagna", "moon_nakshatra", "sun", "dasha"]
        by_key = {s.key: s for s in insight.signals}
        assert by_key["lagna"].value_en == "Leo"
        assert by_key["lagna"].value_ne == "सिंह"
        assert by_key["lagna"].note_en == "Lagna lord Sun in the 10th house"
        assert by_key["lagna"].note_ne == "लग्नेश सूर्य दशौँ भावमा"
        assert by_key["moon_nakshatra"].value_en == "Uttara Ashadha, pada 2"
        assert by_key["moon_nakshatra"].value_ne == "उत्तराषाढा, पद २"
        assert by_key["sun"].value_en == "Taurus, 10th house"
        assert by_key["sun"].value_ne == "वृष, दशौँ भाव"
        assert by_key["dasha"].value_en == "Rahu / Moon"
        assert by_key["dasha"].value_ne == "राहु / चन्द्र"
        assert by_key["dasha"].note_en == "Mahadasha to 2029-01-04; Antardasha to 2027-12-17."

    def test_all_en_and_ne_fields_are_filled(self):
        insight = _pune_insight()
        for field in (
            "headline_en", "headline_ne", "hook_en", "hook_ne", "chapter_en", "chapter_ne",
            "ask_en", "ask_ne", "lagna_ne", "moon_nakshatra_ne", "moon_sign_ne", "sun_sign_ne",
            "basis_en", "basis_ne",
        ):
            value = getattr(insight, field)
            assert isinstance(value, str) and value.strip(), field
        for signal in insight.signals:
            for field in ("label_en", "label_ne", "value_en", "value_ne", "note_en", "note_ne"):
                assert getattr(signal, field).strip(), (signal.key, field)

    def test_hook_has_three_sentences_and_no_invented_dates(self):
        insight = _pune_insight()
        assert len(re.findall(r"[.!?](?:\s|$)", insight.hook_en)) == 3
        assert insight.hook_ne.count("।") == 3
        assert len(insight.hook_en) > 120
        assert len(insight.hook_ne) > 120
        assert insight.hook_en.count(".") >= 3
        # No ISO dates, month-year guesses, or transit claims in the hook.
        for text in (insight.hook_en, insight.hook_ne):
            assert not re.search(r"\b\d{4}-\d{2}-\d{2}\b", text)
            assert not re.search(r"\b(19|20)\d{2}\b", text)
        lowered = insight.hook_en.lower()
        for word in ("transit", "gochar", "sade sati", "eclipse", "retrograde"):
            assert word not in lowered
        assert (
            "Leo rises with you shine best when you lead with generosity, and your Lagna lord "
            "Sun sits in the 10th house"
        ) in insight.hook_en
        assert "Uttara Ashadha pada 2 in Capricorn" in insight.hook_en

    def test_ask_question_uses_chart_and_dasha(self):
        insight = _pune_insight()
        assert "Leo Lagna" in insight.ask_en
        assert "Uttara Ashadha Moon" in insight.ask_en
        assert "Rahu Mahadasha and Moon Antardasha" in insight.ask_en
        assert "सिंह लग्न" in insight.ask_ne
        assert "राहु महादशा" in insight.ask_ne

    def test_basis_mentions_computed_sources(self):
        insight = _pune_insight()
        assert "Swiss Ephemeris" in insight.basis_en
        assert "Vimshottari dasha" in insight.basis_en
        assert "स्वीस एफिमरिस" in insight.basis_ne


class TestChartInsightEdges:
    def test_missing_dasha_data_is_reported_plainly(self):
        birth = BirthData(**PUNE_BIRTH)
        chart = default_engine.natal_chart(
            birth,
            ayanamsa=Ayanamsa.JHORA_LAHIRI,
            house_system=HouseSystem.WHOLE_SIGN,
        )
        chart = chart.model_copy(update={"dashas": None})
        insight = build_chart_insight(chart)
        assert insight.dasha.mahadasha == "Not available"
        assert insight.dasha.antardasha == "Not available"
        assert insight.dasha.md_end == ""
        assert "not available" in insight.chapter_en.lower()
        assert insight.signals[3].value_en == "Not available"
        assert insight.headline_en.startswith("A Leo Lagna")

    def test_different_chart_gives_different_reading(self):
        pune = _pune_insight()
        birth = BirthData(**SECOND_BIRTH)
        chart = default_engine.natal_chart(
            birth,
            ayanamsa=Ayanamsa.JHORA_LAHIRI,
            house_system=HouseSystem.WHOLE_SIGN,
        )
        other = build_chart_insight(chart)
        assert other.headline_en != pune.headline_en
        assert other.hook_en != pune.hook_en
        assert other.lagna == "Libra"


class TestChartInsightEndpoint:
    def test_endpoint_returns_reading(self, client: TestClient):
        r = client.post("/chart/insight", json=PUNE_BIRTH)
        assert r.status_code == 200
        body = r.json()
        assert body["success"] is True
        data = body["data"]
        assert data["headline_en"] == (
            "A Leo Lagna, Uttara Ashadha Moon: warm authority that grows steadier with time."
        )
        assert data["lagna_lord"] == "Sun"
        assert data["dasha"]["mahadasha"] == "Rahu"
        assert len(data["signals"]) == 4
        assert data["signature_yoga"]["name_ne"] == "महा धन योग"
        assert data["basis_ne"]
        assert body["meta"]["ayanamsa"] == "jhora_lahiri"
        assert body["meta"]["source"] == "swiss_ephemeris_chart"

    def test_endpoint_rejects_invalid_birth_data(self, client: TestClient):
        bad = dict(PUNE_BIRTH, month=13)
        r = client.post("/chart/insight", json=bad)
        assert r.status_code == 422
