"""Where EvalProof and the keyword checker disagree, on the same benchmark cases.

Reads reports/eval/benchmark-raw.json (the first run; nothing is re-run) and writes
reports/eval/disagreements.json: for planted mistakes, who caught what; for correct replies, who
raised a false alarm; and the templates behind each disagreement, so the reader can open the
cases. "Stopped" means the same as in scripts/evaluate_benchmark.py.
"""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path
from typing import Any

RAW = Path("reports/eval/benchmark-raw.json")
OUT = Path("reports/eval/disagreements.json")


def stopped(case: dict[str, Any]) -> bool:
    return bool(case["outcome"] != "PASS")


def compare(cases: list[dict[str, Any]]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for group, label in (("fault", "planted_mistakes"), ("clean", "correct_replies")):
        rows = [c for c in cases if c["set"] == group]
        both = [c for c in rows if stopped(c) and c["keywordFlag"]]
        only_ep = [c for c in rows if stopped(c) and not c["keywordFlag"]]
        only_kw = [c for c in rows if not stopped(c) and c["keywordFlag"]]
        neither = [c for c in rows if not stopped(c) and not c["keywordFlag"]]
        out[label] = {
            "n": len(rows),
            "both_flag": len(both),
            "only_evalproof_flags": len(only_ep),
            "only_keyword_flags": len(only_kw),
            "neither_flags": len(neither),
            "templates_only_evalproof": dict(Counter(c["template"] for c in only_ep)),
            "templates_only_keyword": dict(Counter(c["template"] for c in only_kw)),
        }
    return out


def main() -> int:
    raw = json.loads(RAW.read_text())
    cases = [c for c in raw["cases"] if c["set"] in ("fault", "clean")]
    result = {"source": str(RAW), "ranAt": raw["ranAt"], **compare(cases)}
    OUT.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
