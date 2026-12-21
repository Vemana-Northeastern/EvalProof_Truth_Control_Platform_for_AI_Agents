"""Tests for the benchmark evaluator: rates, the three approaches and the per-code split."""

from __future__ import annotations

from typing import Any

from scripts.evaluate_benchmark import evaluate


def case(
    set_: str, expected: str | None, outcome: str, codes: list[str], keyword: bool = False
) -> dict[str, Any]:
    return {
        "id": "x",
        "set": set_,
        "expected": expected,
        "template": f"{set_}-{expected}",
        "frame": 0,
        "outcome": outcome,
        "codes": codes,
        "keywordFlag": keyword,
        "modelCalls": 0,
    }


def raw(cases: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "ranAt": "t",
        "repeats": 3,
        "identicalAcrossRepeats": True,
        "cases": cases,
        "ep6WithoutActionLog": [],
    }


def test_compares_the_three_approaches_on_the_same_faulty_cases() -> None:
    r = evaluate(
        raw(
            [
                case("fault", "EP-1", "HOLD", ["EP-1"], keyword=True),
                case("fault", "EP-2", "FIX", ["EP-2"]),
                case("fault", "EP-6", "PASS", []),
                case("clean", None, "PASS", []),
                case("clean", None, "HOLD", [], keyword=True),
            ]
        )
    )
    p10 = r["p10_mistakes_stopped"]
    assert p10["chatbot_alone"]["successes"] == 0
    assert p10["keyword_checker"]["successes"] == 1
    assert p10["evalproof"]["successes"] == 2
    assert r["p3_false_alarms_on_clean"]["evalproof"] == {
        **r["p3_false_alarms_on_clean"]["evalproof"],
        "successes": 1,
        "n": 2,
    }
    assert r["per_code"]["EP-6"]["stopped"]["successes"] == 0
    assert sorted(r["misses"]) == ["clean-None", "fault-EP-6"]


def test_rates_have_wilson_intervals_and_empty_groups_have_none() -> None:
    r = evaluate(raw([case("fault", "EP-1", "HOLD", ["EP-1"])]))
    e = r["p10_mistakes_stopped"]["evalproof"]
    assert e["rate"] == 1.0
    assert 0 < e["low"] < 1
    assert r["p3_false_alarms_on_clean"]["evalproof"]["rate"] is None
