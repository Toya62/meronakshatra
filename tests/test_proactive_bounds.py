"""Bounds tests for proactive alert snapshots and remedy plans."""

from __future__ import annotations

import json
import time

from nakshatra.ai import proactive


def _reset_state(monkeypatch, tmp_path):
    monkeypatch.setattr(proactive, "_LAST_ALERT_SNAPSHOT", {})
    monkeypatch.setattr(proactive, "_REMEDY_PLANS", {})
    monkeypatch.setattr(proactive, "_SNAPSHOTS_LOADED", False)
    monkeypatch.setattr(proactive, "_LAST_SNAPSHOT_WRITE", 0.0)
    path = tmp_path / "snapshots.json"
    monkeypatch.setenv("NAKSHATRA_ALERT_SNAPSHOTS", str(path))
    return path


def _snapshot(md: str = "Venus") -> dict[str, object]:
    return {
        "md_lord": md,
        "ad_lord": "Moon",
        "saturn_sign": "Aries",
        "sade_sati_active": False,
        "ignored": "x" * 1000,
    }


def test_alert_snapshot_keys_are_truncated_and_fields_filtered(monkeypatch, tmp_path):
    _reset_state(monkeypatch, tmp_path)
    long_session = "s" * 1000
    long_hash = "h" * 1000
    assert proactive.acknowledge_alerts(long_session, long_hash, _snapshot()) is True

    ((stored_sid, stored_hash), stored_snapshot) = next(
        iter(proactive._LAST_ALERT_SNAPSHOT.items())
    )
    assert stored_sid == "default:" + "s" * 128
    assert stored_hash == "h" * 128
    assert set(stored_snapshot) == set(proactive._SNAPSHOT_FIELDS)

    # The saved file is bounded and reloads under the same capped keys.
    path = tmp_path / "snapshots.json"
    raw = json.loads(path.read_text(encoding="utf-8"))
    assert len(raw) == 1
    monkeypatch.setattr(proactive, "_LAST_ALERT_SNAPSHOT", {})
    monkeypatch.setattr(proactive, "_SNAPSHOTS_LOADED", False)
    proactive._load_snapshots()
    assert (stored_sid, stored_hash) in proactive._LAST_ALERT_SNAPSHOT


def test_alert_snapshots_evict_oldest_at_cap(monkeypatch, tmp_path):
    _reset_state(monkeypatch, tmp_path)
    monkeypatch.setattr(proactive, "_MAX_ALERT_SNAPSHOTS", 3)
    for i in range(5):
        proactive.acknowledge_alerts(f"session-{i}", "hash", _snapshot(f"Lord-{i}"))

    keys = list(proactive._LAST_ALERT_SNAPSHOT)
    assert len(keys) == 3
    assert [key[0] for key in keys] == [
        "default:session-2",
        "default:session-3",
        "default:session-4",
    ]


def test_alert_snapshot_writes_are_throttled(monkeypatch, tmp_path):
    _reset_state(monkeypatch, tmp_path)
    path = tmp_path / "snapshots.json"
    proactive.acknowledge_alerts("session-1", "hash", _snapshot())
    first_mtime = path.stat().st_mtime_ns
    time.sleep(0.01)
    # Non-forced writes inside the throttle window are skipped: store a
    # baseline through the internal helper and save without force.
    proactive._store_snapshot(("default:session-2", "hash"), _snapshot("Mars"))
    proactive._save_snapshots()
    assert path.stat().st_mtime_ns == first_mtime
    # A forced write (acknowledge) persists immediately.
    proactive.acknowledge_alerts("session-2", "hash", _snapshot("Mars"))
    assert path.stat().st_mtime_ns > first_mtime


def test_load_caps_snapshot_file_entries(monkeypatch, tmp_path):
    path = _reset_state(monkeypatch, tmp_path)
    big = {f"default:s{i}|hash": _snapshot() for i in range(10)}
    path.write_text(json.dumps(big), encoding="utf-8")
    monkeypatch.setattr(proactive, "_MAX_ALERT_SNAPSHOTS", 3)
    proactive._load_snapshots()
    assert len(proactive._LAST_ALERT_SNAPSHOT) == 3
    assert ("default:s9", "hash") in proactive._LAST_ALERT_SNAPSHOT


def test_remedy_plans_are_capped_and_keys_truncated(monkeypatch, tmp_path):
    _reset_state(monkeypatch, tmp_path)
    monkeypatch.setattr(proactive, "_MAX_REMEDY_PLANS", 3)
    for i in range(5):
        proactive.save_remedy_plan(f"s{i}", "hash", {"n": i})

    assert list(proactive._REMEDY_PLANS) == [
        ("default:s2", "hash"),
        ("default:s3", "hash"),
        ("default:s4", "hash"),
    ]
    assert proactive.get_remedy_plan("s4", "hash") == {"n": 4}
    assert proactive.get_remedy_plan("s0", "hash") is None

    proactive.save_remedy_plan("x" * 500, "h" * 500, {"ok": True})
    key = list(proactive._REMEDY_PLANS)[-1]
    assert key == ("default:" + "x" * 128, "h" * 128)
    assert proactive.get_remedy_plan("x" * 500, "h" * 500) == {"ok": True}
