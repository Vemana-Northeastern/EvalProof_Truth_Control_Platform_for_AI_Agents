"""Tests for scripts.plan_sample_size."""

from __future__ import annotations

import json
import tomllib
from pathlib import Path

from scripts.plan_sample_size import DEFAULT_CONFIG, build_report, main


def _config() -> dict[str, object]:
    return tomllib.loads(DEFAULT_CONFIG.read_text(encoding="utf-8"))


def test_committed_plan_meets_every_minimum() -> None:
    report = build_report(_config())
    assert report["p3"]["planned_meets_minimum"] is True
    assert report["p7"]["planned_meets_margin"] is True
    assert report["p10"]["planned_n_meets_lower"] is True
    assert report["p10"]["minimum_n_meets_lower"] is True


def test_p2_has_a_judge_ceiling_in_every_scenario() -> None:
    # If any scenario had no ceiling, P2 could never show a gap at that size.
    for scenario in build_report(_config())["p2"]["scenarios"]:
        assert scenario["judge_max_successes"] is not None


def test_backup_floor_gives_a_wider_margin_than_the_plan() -> None:
    p7 = build_report(_config())["p7"]
    assert p7["margin_at_minimum_n"] > p7["margin_at_planned_n"]


def test_too_small_clean_set_is_reported_as_not_meeting_the_minimum() -> None:
    config = _config()
    config["p3_false_alarms"] = {**config["p3_false_alarms"], "planned_n": 40}  # type: ignore[dict-item]
    assert build_report(config)["p3"]["planned_meets_minimum"] is False


def test_cli_writes_json(tmp_path: Path) -> None:
    out = tmp_path / "nested" / "plan.json"
    assert main(["--output", str(out)]) == 0
    assert json.loads(out.read_text(encoding="utf-8"))["confidence"] == 0.95
