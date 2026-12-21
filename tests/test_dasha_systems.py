"""Tests for Yogini and Tribhagi Dasha systems."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from nakshatra.api import app
from nakshatra.dasha_systems import calculate_tribhagi_dasha, calculate_yogini_dasha


def test_yogini_dasha_ashwini_starts_bhramari():
    # Moon at 0.0 deg = start of Ashwini (nak_idx=0 -> Bhramari, 4 years)
    birth = datetime(1995, 5, 15, 10, 30, 0, tzinfo=timezone.utc)
    res = calculate_yogini_dasha(moon_lon=0.0, birth_dt=birth, cycles=2)
    assert res["system"] == "Yogini"
    assert res["total_cycle_years"] == 36
    maha = res["mahadashas"]
    assert len(maha) == 16  # 8 * 2 cycles
    assert maha[0]["yogini"] == "Bhramari"
    assert maha[0]["lord"] == "Mars"
    assert abs(maha[0]["duration_years"] - 4.0) < 0.01
    # Next is Bhadrika (Mercury, 5 years)
    assert maha[1]["yogini"] == "Bhadrika"
    assert maha[1]["lord"] == "Mercury"
    # Antardashas of first mahadasha sum to 8 and start with Bhramari
    assert len(maha[0]["subs"]) == 8
    assert maha[0]["subs"][0]["yogini"] == "Bhramari"


def test_yogini_dasha_balance_at_midpoint():
    # Moon halfway through Ardra (nak_idx=5, 66.6667..80.0 deg -> Mangala 1 year)
    nak_span = 360.0 / 27.0
    moon_lon = 5.5 * nak_span
    birth = datetime(2000, 1, 1, 0, 0, 0, tzinfo=timezone.utc)
    res = calculate_yogini_dasha(moon_lon=moon_lon, birth_dt=birth, cycles=1)
    first = res["mahadashas"][0]
    assert first["yogini"] == "Mangala"
    assert abs(first["duration_years"] - 0.5) < 0.02


def test_tribhagi_dasha_third_scale_three_cycles():
    """Classical Tribhagi: every Vimshottari period is 1/3, a cycle is 40
    years and the default run is 3 cycles = 120 years (27 Mahadashas)."""
    birth = datetime(1995, 5, 15, 10, 30, 0, tzinfo=timezone.utc)
    bal = calculate_tribhagi_dasha(moon_lon=0.0, birth_dt=birth, mode="balanced")
    assert bal["system"] == "Tribhagi"
    assert bal["mode"] == "balanced"
    assert abs(bal["total_cycle_years"] - 40.0) < 0.01
    assert len(bal["mahadashas"]) == 27
    assert bal["mahadashas"][0]["lord"] == "Ketu"
    assert abs(bal["mahadashas"][0]["duration_years"] - (7.0 / 3.0)) < 0.02
    # 27 * 40/9 average = 120 years from birth to the last period's end.
    from datetime import datetime as dt

    last_end = dt.strptime(bal["mahadashas"][-1]["end"], "%Y-%m-%d %H:%M:%S")
    first_start = dt.strptime(bal["mahadashas"][0]["start"], "%Y-%m-%d %H:%M:%S")
    assert abs((last_end - first_start).days / 365.25 - 120.0) < 0.1

    # Both legacy mode names now use the same classical 1/3 scale.
    unbal = calculate_tribhagi_dasha(moon_lon=0.0, birth_dt=birth, mode="unbalanced")
    assert unbal["mode"] == "unbalanced"
    assert abs(unbal["total_cycle_years"] - 40.0) < 0.01
    assert len(unbal["mahadashas"]) == 27
    assert abs(unbal["mahadashas"][0]["duration_years"] - (7.0 / 3.0)) < 0.02


def test_extended_dashas_endpoint():
    client = TestClient(app)
    resp = client.post(
        "/dashas/extended",
        json={
            "year": 1995,
            "month": 5,
            "day": 15,
            "hour": 10,
            "minute": 30,
            "second": 0,
            "latitude": 27.7172,
            "longitude": 85.3240,
            "timezone": "Asia/Kathmandu",
        },
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert "yogini" in data
    assert "tribhagi_balanced" in data
    assert "tribhagi_unbalanced" in data
    assert len(data["yogini"]["mahadashas"]) >= 8


def test_extended_dashas_current_period_uses_birth_timezone(monkeypatch):
    """The current-period pointer must compare birth-local wall time with the
    birth place's local now, not with UTC now (which is 5h45m behind Nepal)."""
    import nakshatra.api as api_module

    client = TestClient(app)
    payload = {
        "year": 1995,
        "month": 5,
        "day": 15,
        "hour": 10,
        "minute": 30,
        "second": 0,
        "latitude": 27.7172,
        "longitude": 85.3240,
        "timezone": "Asia/Kathmandu",
    }
    base = client.post("/dashas/extended", json=payload).json()["data"]
    ad2 = base["yogini"]["mahadashas"][0]["subs"][1]
    # One minute after the second Yogini Antardasha starts locally. UTC now
    # is still 5h44m earlier, i.e. inside the first Antardasha.
    local_now = datetime.strptime(ad2["start"], "%Y-%m-%d %H:%M:%S") + timedelta(minutes=1)
    local_now = local_now.replace(tzinfo=ZoneInfo("Asia/Kathmandu"))

    class FrozenDatetime(datetime):
        @classmethod
        def now(cls, tz=None):
            return local_now.astimezone(tz) if tz else local_now.replace(tzinfo=None)

    monkeypatch.setattr(api_module, "datetime", FrozenDatetime)
    resp = client.post("/dashas/extended", json=payload)
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["yogini"]["current_ad"]["start"] == ad2["start"]
    assert data["yogini"]["current_ad"]["lord"] == ad2["lord"]
    fixed_local = local_now.replace(tzinfo=None).strftime("%Y-%m-%d %H:%M:%S")
    for key in ("yogini", "tribhagi_balanced"):
        cur = data[key]["current_ad"]
        assert cur["start"] <= fixed_local < cur["end"]
