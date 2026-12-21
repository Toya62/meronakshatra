"""Golden regression tests from the 2026-12-21 astrologer audit.

All birth data is anonymised synthetic data (fixed dates, cities and times).
Expected values come from classical formulae / standard reference tables, not
from the engine itself.
"""

from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

from nakshatra.additional_lagnas import _arudha_house, calculate_special_lagnas
from nakshatra.compatibility import (
    calculate_nadi,
    calculate_vashya,
    calculate_yoni,
    evaluate_chart_kuja_dosha,
)
from nakshatra.core import BirthData, calculate_chart
from nakshatra.dasha_systems import calculate_tribhagi_dasha
from nakshatra.kalsarp import analyze_kalsarp
from nakshatra.panchanga import calculate_panchanga
from nakshatra.remedies import calculate_remedies


def _delhi_1990():
    return calculate_chart(
        BirthData(
            year=1990,
            month=1,
            day=1,
            hour=12,
            minute=0,
            second=0,
            latitude=28.6139,
            longitude=77.2090,
            timezone="Asia/Kolkata",
        )
    )


def _kathmandu_1990():
    return calculate_chart(
        BirthData(
            year=1990,
            month=5,
            day=15,
            hour=14,
            minute=30,
            second=0,
            latitude=27.7172,
            longitude=85.3240,
            timezone="Asia/Kathmandu",
        )
    )


def test_golden_fixed_karana_indices():
    """Karana 58/59/60 are Shakuni/Chatushpada/Naga (not 57/58/59)."""
    cases = [
        (datetime(2026, 1, 17, 12, 0), 58, "Shakuni"),
        (datetime(2026, 1, 18, 12, 0), 59, "Chatushpada"),
        (datetime(2026, 1,18, 13, 0), 60, "Naga"),
    ]
    for local_dt, expected_index, expected_name in cases:
        p = calculate_panchanga(
            local_dt.replace(tzinfo=ZoneInfo("Asia/Kolkata")),
            28.6139,
            77.2090,
            "Asia/Kolkata",
        )
        assert p.karana.index == expected_index
        assert p.karana.name == expected_name


def test_golden_yoni_and_vashya_matrices():
    # Yoni: Ashwini (Horse) + Krittika (Sheep) neutral 2; + Rohini (Snake) friendly 3;
    # Rohini (Snake) + Hasta (Buffalo) unfriendly 1; + Ashlesha (Cat) enemy 0 (Cat-Snake? no:
    # Snake-Mongoose is enemy, Cat-Rat is enemy) - check an enemy pair directly.
    assert calculate_yoni("Ashwini", "Krittika").obtained_score == 2.0
    assert calculate_yoni("Ashwini", "Rohini").obtained_score == 3.0
    assert calculate_yoni("Rohini", "Hasta").obtained_score == 1.0
    assert calculate_yoni("Rohini", "Uttara Ashadha").obtained_score == 0.0  # Snake-Mongoose

    # Vashya 5x5 matrix
    assert calculate_vashya("Aries", "Leo").obtained_score == 0.0
    assert calculate_vashya("Aries", "Cancer").obtained_score == 1.0
    assert calculate_vashya("Aries", "Gemini").obtained_score == 1.0
    assert calculate_vashya("Taurus", "Gemini").obtained_score == 1.0


def test_golden_special_lagnas():
    delhi = _delhi_1990()
    d = {lagna.name: lagna for lagna in calculate_special_lagnas(delhi).lagnas}
    assert d["Arudha Lagna"].sign == "Gemini"  # lord Jupiter in 4th -> 4th from Lagna
    assert d["Indu Lagna"].sign == "Cancer"  # Mars 6 + Venus 12 = 18 -> 6 from Moon
    assert d["Karakamsha Lagna"].sign == "Libra"  # AK Saturn 21.93 Sagittarius -> D9 Libra
    # 338.93° sidereal is Pisces 8.93° (the audit note mislabelled it Aries).
    assert d["Sri Lagna"].sign == "Pisces"
    assert abs(d["Sri Lagna"].degree_in_sign - 8.93) < 0.05

    kathmandu = _kathmandu_1990()
    k = {lagna.name: lagna for lagna in calculate_special_lagnas(kathmandu).lagnas}
    assert k["Indu Lagna"].sign == "Leo"
    assert k["Bhrigu Lagna"].sign == "Cancer"
    assert abs(k["Bhrigu Lagna"].degree_in_sign - 9.71) < 0.05
    assert k["Sri Lagna"].sign == "Capricorn"
    assert abs(k["Sri Lagna"].degree_in_sign - 23.84) < 0.05

    # Arudha exception: provisional pada in 7th from bhava -> 4th from bhava.
    assert _arudha_house(1, 4) == 4
    assert _arudha_house(1, 10) == 4
    assert _arudha_house(1, 1) == 10


def test_golden_kalsarp_reverse_hemisphere():
    chart = calculate_chart(
        BirthData(
            year=1985,
            month=2,
            day=15,
            hour=12,
            minute=0,
            second=0,
            latitude=28.6139,
            longitude=77.2090,
            timezone="Asia/Kolkata",
        )
    )
    report = analyze_kalsarp(chart)
    assert report.classification == "Purna"
    assert report.has_kalsarp is True
    assert report.planets_within_axis == 0  # all seven in the Ketu→Rahu half
    assert "Ketu→Rahu" in report.summary

    # Delhi 1990 splits 2/5 across the axis -> Ardh
    ardh = analyze_kalsarp(_delhi_1990())
    assert ardh.classification == "Ardh"
    assert ardh.has_kalsarp is True


def test_golden_kuja_friendly_signs_and_nadi_exemption():
    # Kathmandu 1990: Mars in Aquarius is neutral for Mars, so it must not be
    # listed as a friendly-sign cancellation (Jupiter's 9th aspect still cancels).
    kuja = evaluate_chart_kuja_dosha(_kathmandu_1990())
    assert all("Aquarius" not in c for c in kuja.cancellations)

    # Nadi exemption is a pair rule: Rohini alone does not cancel with Krittika
    # (both Antya), while Rohini + Revati (both Antya, both listed) does.
    assert calculate_nadi("Rohini", "Krittika").obtained_score == 0.0
    assert calculate_nadi("Rohini", "Revati").obtained_score == 8.0


def test_golden_tribhagi_is_third_scale_and_three_cycles():
    birth = datetime(1990, 5, 15, 14, 30, 0, tzinfo=ZoneInfo("Asia/Kathmandu"))
    res = calculate_tribhagi_dasha(moon_lon=271.781, birth_dt=birth)
    assert res["total_cycle_years"] == 40.0
    assert len(res["mahadashas"]) == 27
    # Moon in Uttara Ashadha -> Sun Mahadasha, 6/3 = 2 years scaled by the
    # unexpired 61.64% of the nakshatra -> ~1.233 years.
    assert res["mahadashas"][0]["lord"] == "Sun"
    assert abs(res["mahadashas"][0]["duration_years"] - 1.233) < 0.02


def test_golden_remedies_do_not_push_gemstones():
    report = calculate_remedies(_delhi_1990())
    assert report.afflicted_planets
    for remedy in report.afflicted_planets:
        assert remedy.parashari.gemstone.startswith("Not prescribed")
        assert remedy.parashari.substitute_gem.startswith("Not prescribed")
    guidelines = " ".join(report.general_guidelines).lower()
    assert "gemstones are not prescribed" in guidelines
    assert "not replace medical" in guidelines
