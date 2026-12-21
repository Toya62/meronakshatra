"""Audit tests for the education, children, and foreign_travel life-area domains."""

from __future__ import annotations

import pytest

from nakshatra.core import BirthData, calculate_chart
from nakshatra.predictor import (
    DomainCategory,
    DomainPrediction,
    evaluate_all_domains,
    evaluate_children,
    evaluate_domain,
    evaluate_education,
    evaluate_foreign_travel,
    get_house_lord,
)


@pytest.fixture(scope="module")
def audit_chart():
    """Deterministic anonymised chart: 15 May 1990, 14:30, New York."""
    birth = BirthData(
        year=1990,
        month=5,
        day=15,
        hour=14,
        minute=30,
        latitude=40.7128,
        longitude=-74.0060,
        timezone="America/New_York",
        place_name="New York, NY",
    )
    return calculate_chart(birth)


@pytest.mark.parametrize(
    "domain_name,evaluator,expected_houses,expected_karakas",
    [
        ("education", evaluate_education, [4, 5, 9, 2], ["Mercury", "Jupiter"]),
        ("children", evaluate_children, [5, 9, 2, 11], ["Jupiter"]),
        ("foreign_travel", evaluate_foreign_travel, [9, 12, 3, 7], ["Rahu", "Saturn"]),
    ],
)
def test_new_domain_returns_complete_prediction(
    audit_chart,
    domain_name: str,
    evaluator,
    expected_houses: list[int],
    expected_karakas: list[str],
):
    transits = audit_chart.get_transits()
    pred = evaluator(audit_chart, transits=transits)
    assert isinstance(pred, DomainPrediction)
    assert pred.domain == DomainCategory(domain_name)
    assert pred.primary_houses == expected_houses
    for house in expected_houses:
        assert house in pred.primary_houses
    assert pred.karakas == expected_karakas
    assert isinstance(pred.score, int)

    # Basis: every primary lord must be the actual lord of one of the primary houses.
    actual_lords = {
        get_house_lord(audit_chart, h) for h in expected_houses if get_house_lord(audit_chart, h)
    }
    assert set(pred.primary_lords) <= actual_lords

    # Timing and narrative fields must be populated.
    assert pred.promise_summary
    assert pred.varga_confirmation
    assert pred.dasha_timing
    assert "Mahadasha" in pred.dasha_timing
    assert pred.active_transits
    assert pred.active_yogas is not None
    assert len(pred.classical_citations) >= 2
    assert len(pred.remedies) >= 2
    assert pred.key_verdict


def test_education_uses_d24_and_d9_evidence(audit_chart):
    pred = evaluate_education(audit_chart)
    assert "D24 Siddhamsha" in pred.varga_confirmation


def test_children_uses_d7_evidence(audit_chart):
    pred = evaluate_children(audit_chart)
    assert "D7 Saptamsha" in pred.varga_confirmation


def test_all_eight_domains_evaluated(audit_chart):
    preds = evaluate_all_domains(audit_chart)
    assert set(preds) == {
        "career",
        "relationship",
        "wealth",
        "spiritual_dharma",
        "health",
        "education",
        "children",
        "foreign_travel",
    }


def test_unknown_domain_is_rejected(audit_chart):
    with pytest.raises(ValueError, match="valid DomainCategory|Unsupported prediction domain"):
        evaluate_domain("lottery_winnings", audit_chart)


def test_domains_have_no_gemstone_remedies(audit_chart):
    forbidden = ("gemstone", "ruby", "coral", "emerald", "sapphire", "pearl", "diamond", "topaz")
    for pred in evaluate_all_domains(audit_chart).values():
        joined = " ".join(pred.remedies).lower()
        for word in forbidden:
            assert word not in joined, f"{pred.domain} recommends a gemstone: {word}"


def test_health_financial_and_family_safety_wording(audit_chart):
    preds = evaluate_all_domains(audit_chart)
    assert "not a medical diagnosis" in preds["health"].key_verdict.lower()
    assert "not financial advice" in preds["wealth"].key_verdict.lower()
    assert "not medical advice" in preds["children"].key_verdict.lower()
    # No fear-selling or fatalistic language in the new domains.
    for key in ("education", "children", "foreign_travel"):
        verdict = preds[key].key_verdict.lower()
        for word in ("doomed", "ruined", "certain death", "guaranteed"):
            assert word not in verdict
