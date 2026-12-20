"""Check that each planned case count can actually test its prediction.

Reads scripts/config/sample_size.toml and writes reports/sanity/sample_size.json. The report
separates the planning inputs (judgment) from what is computed from them, and states, for every
prediction, whether the planned count and the backup floor are large enough.

    uv run python -m scripts.plan_sample_size
"""

from __future__ import annotations

import argparse
import json
import tomllib
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from scripts.stats.intervals import wilson_interval
from scripts.stats.sample_size import (
    half_width,
    max_rival_successes,
    min_n_for_half_width,
    min_n_for_upper_bound,
)

REPO = Path(__file__).resolve().parent.parent
DEFAULT_CONFIG = REPO / "scripts" / "config" / "sample_size.toml"
DEFAULT_OUTPUT = REPO / "reports" / "sanity" / "sample_size.json"


def _p2(cfg: dict[str, Any], conf: float) -> dict[str, Any]:
    scenarios = []
    for n in (cfg["planned_n"], cfg["minimum_n"]):
        for recall in cfg["assumed_own_recalls"]:
            own = round(recall * n)
            ceiling = max_rival_successes(n, own, conf)
            scenarios.append(
                {
                    "n": n,
                    "assumed_own_recall": recall,
                    "judge_max_successes": ceiling,
                    "judge_max_recall": None if ceiling is None else round(ceiling / n, 4),
                }
            )
    return {"inputs": cfg, "scenarios": scenarios}


def _p3(cfg: dict[str, Any], conf: float) -> dict[str, Any]:
    needed = min_n_for_upper_bound(cfg["max_rate"], cfg["max_upper"], conf)
    return {
        "inputs": cfg,
        "minimum_n": needed,
        "planned_meets_minimum": cfg["planned_n"] >= needed,
        "headroom_cases": cfg["planned_n"] - needed,
    }


def _p5(cfg: dict[str, Any], conf: float) -> dict[str, Any]:
    out: dict[str, Any] = {"inputs": cfg}
    for key in ("planned_n", "minimum_n"):
        out[f"margin_at_{key}"] = round(half_width(cfg[key], cfg["expected_recall"], conf), 4)
    return out


def _p7(cfg: dict[str, Any], conf: float) -> dict[str, Any]:
    max_margin = cfg["gap_points"] / 100 / 2
    needed = min_n_for_half_width(cfg["worst_case_rate"], max_margin, conf)
    return {
        "inputs": cfg,
        "max_margin": max_margin,
        "n_for_max_margin": needed,
        "planned_meets_margin": cfg["planned_n"] >= needed,
        "margin_at_planned_n": round(half_width(cfg["planned_n"], cfg["worst_case_rate"], conf), 4),
        "margin_at_minimum_n": round(half_width(cfg["minimum_n"], cfg["worst_case_rate"], conf), 4),
    }


def _p10(cfg: dict[str, Any], conf: float) -> dict[str, Any]:
    out: dict[str, Any] = {"inputs": cfg}
    for key in ("planned_n", "minimum_n"):
        n = cfg[key]
        low = wilson_interval(round(cfg["expected_recall"] * n), n, conf).low
        out[f"lower_at_{key}"] = round(low, 4)
        out[f"{key}_meets_lower"] = low >= cfg["min_lower"]
    return out


def build_report(config: dict[str, Any]) -> dict[str, Any]:
    conf = float(config["confidence"])
    return {
        "confidence": conf,
        "note": "inputs are planning judgments; every other value is computed from them",
        "p2": _p2(config["p2_separation"], conf),
        "p3": _p3(config["p3_false_alarms"], conf),
        "p4": {"inputs": config["p4_breakdown"]},
        "p5": _p5(config["p5_hidden_failures"], conf),
        "p7": _p7(config["p7_outside"], conf),
        "p9": {"inputs": config["p9_property"]},
        "p10": _p10(config["p10_chatbot_mistakes"], conf),
        "p11": {"inputs": config["p11_consistency"]},
    }


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args(argv)
    report = build_report(tomllib.loads(args.config.read_text(encoding="utf-8")))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
