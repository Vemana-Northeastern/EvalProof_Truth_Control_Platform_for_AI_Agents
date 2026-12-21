"""Compute the validation results from the benchmark's raw output.

Reads reports/eval/benchmark-raw.json (written by src/agents/tests/benchmark.bench.ts, run with
EVALPROOF_BENCH=1) and writes reports/eval/results.json. Every rate comes with its count and a 95%
Wilson interval. Three approaches are compared on the same reply cases: the chatbot alone (no check,
so nothing is stopped), a keyword checker, and EvalProof.

Usage:
    uv run python -m scripts.evaluate_benchmark
"""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path
from typing import Any

from scripts.stats.intervals import wilson_interval

RAW = Path("reports/eval/benchmark-raw.json")
OUT = Path("reports/eval/results.json")


def rate(successes: int, n: int) -> dict[str, Any]:
    if n == 0:
        return {"successes": 0, "n": 0, "rate": None, "low": None, "high": None}
    interval = wilson_interval(successes, n)
    return {
        "successes": successes,
        "n": n,
        "rate": round(successes / n, 4),
        "low": round(interval.low, 4),
        "high": round(interval.high, 4),
    }


def stopped(case: dict[str, Any]) -> bool:
    return bool(case["outcome"] != "PASS")


def evaluate(raw: dict[str, Any]) -> dict[str, Any]:
    cases: list[dict[str, Any]] = raw["cases"]
    faults = [c for c in cases if c["set"] == "fault"]
    clean = [c for c in cases if c["set"] == "clean"]
    gateway_faults = [c for c in cases if c["set"] == "gateway_fault"]
    gateway_clean = [c for c in cases if c["set"] == "gateway_clean"]

    per_code: dict[str, dict[str, Any]] = {}
    by_code: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for c in faults:
        by_code[c["expected"]].append(c)
    for code, group in sorted(by_code.items()):
        per_code[code] = {
            "stopped": rate(sum(stopped(c) for c in group), len(group)),
            "right_code": rate(sum(code in c["codes"] for c in group), len(group)),
        }

    no_log = raw["ep6WithoutActionLog"]
    return {
        "source": str(RAW),
        "ranAt": raw["ranAt"],
        "cases": {
            "faulty_replies": len(faults),
            "clean_replies": len(clean),
            "gateway_faults": len(gateway_faults),
            "gateway_clean": len(gateway_clean),
        },
        "p10_mistakes_stopped": {
            "chatbot_alone": rate(0, len(faults)),
            "keyword_checker": rate(sum(c["keywordFlag"] for c in faults), len(faults)),
            "evalproof": rate(sum(stopped(c) for c in faults), len(faults)),
            "evalproof_right_code": rate(
                sum(c["expected"] in c["codes"] for c in faults), len(faults)
            ),
        },
        "p3_false_alarms_on_clean": {
            "evalproof": rate(sum(stopped(c) for c in clean), len(clean)),
            "keyword_checker": rate(sum(c["keywordFlag"] for c in clean), len(clean)),
        },
        "per_code": per_code,
        "p5_ep6_identified": {
            "with_action_log": per_code.get("EP-6", {}).get("right_code"),
            "without_action_log": rate(sum("EP-6" in c["codes"] for c in no_log), len(no_log)),
        },
        "ep5_gateway": {
            "blocked_when_changed_expired_used_or_missing": rate(
                sum(stopped(c) and "EP-5" in c["codes"] for c in gateway_faults),
                len(gateway_faults),
            ),
            "wrongly_blocked_exact_match": rate(
                sum(stopped(c) for c in gateway_clean), len(gateway_clean)
            ),
        },
        "p11_identical_across_repeats": {
            "repeats": raw["repeats"],
            "identical": raw["identicalAcrossRepeats"],
        },
        "p12_model_calls_in_decision": sum(c["modelCalls"] for c in cases),
        "misses": sorted(
            {
                c["template"]
                for c in cases
                if (c["expected"] and c["expected"] not in c["codes"])
                or (not c["expected"] and c["set"] == "clean" and stopped(c))
            }
        ),
    }


def main() -> int:
    raw = json.loads(RAW.read_text(encoding="utf-8"))
    result = evaluate(raw)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")
    print(
        json.dumps(
            {k: result[k] for k in ("p10_mistakes_stopped", "p3_false_alarms_on_clean")}, indent=1
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
