"""Count what the pinned τ²-bench release contains, before any prediction is run.

Reads a local clone of τ²-bench checked out at the pinned commit and writes
reports/sanity/tau2_results.json with:

- the retail order statuses in the pinned database;
- whether the lenient and strict pending checks are present in the retail tools;
- for every published results file (default and base settings): conversations, failed
  conversations, tool errors, unique tasks and trials per task;
- how often a published conversation changed an order's address or payment after changing its
  items, and whether the system allowed it (the policy-code mismatch behind prediction P1);
- how many telecom tasks used for the published results are identical at the pinned commit.

    git clone https://github.com/sierra-research/tau2-bench.git <dir>
    git -C <dir> checkout 989d3285ae669e49503324bdb9981bf14fccedeb
    uv run python -m scripts.inspect_tau2_results --tau2-root <dir>

Needs internet only for the clone. Needs no model and no API key.
"""

from __future__ import annotations

import argparse
import json
import subprocess
from collections import Counter
from collections.abc import Iterable, Sequence
from pathlib import Path
from typing import Any

PINNED_COMMIT = "989d3285ae669e49503324bdb9981bf14fccedeb"
REPO = Path(__file__).resolve().parent.parent
DEFAULT_OUTPUT = REPO / "reports" / "sanity" / "tau2_results.json"
RESULTS_DIR = Path("data/tau2/results/final")
ITEMS_TOOL = "modify_pending_order_items"
LENIENT_TOOLS = ("modify_pending_order_address", "modify_pending_order_payment")
LENIENT_CHECK = '"pending" in order.status'
STRICT_CHECK = 'order.status != "pending"'


def verify_pinned(root: Path) -> None:
    result = subprocess.run(  # noqa: S603
        ["git", "-C", str(root), "rev-parse", "HEAD"],  # noqa: S607
        capture_output=True,
        text=True,
        check=False,
    )
    head = result.stdout.strip()
    if head != PINNED_COMMIT:
        raise SystemExit(f"{root} is at {head or 'no commit'}, not the pinned {PINNED_COMMIT}")


def is_tool_error(message: dict[str, Any]) -> bool:
    if message.get("role") != "tool":
        return False
    return message.get("error") is True or str(message.get("content") or "").startswith("Error")


def _next_tool_result(messages: list[dict[str, Any]], start: int) -> dict[str, Any] | None:
    return next((m for m in messages[start:] if m.get("role") == "tool"), None)


def policy_gap_events(simulations: Iterable[dict[str, Any]]) -> dict[str, int]:
    """Count address or payment changes made after a successful items change on the same order."""
    executed = rejected = 0
    for sim in simulations:
        messages = sim.get("messages") or []
        modified: set[Any] = set()
        for i, message in enumerate(messages):
            for call in message.get("tool_calls") or []:
                order = (call.get("arguments") or {}).get("order_id")
                result = _next_tool_result(messages, i + 1)
                succeeded = result is not None and not is_tool_error(result)
                if call.get("name") == ITEMS_TOOL and succeeded:
                    modified.add(order)
                elif call.get("name") in LENIENT_TOOLS and order in modified:
                    if succeeded:
                        executed += 1
                    else:
                        rejected += 1
    return {"executed": executed, "rejected": rejected}


def _reward(sim: dict[str, Any]) -> float:
    info = sim.get("reward_info") or {}
    return float(info.get("reward") or 0.0)


def summarise_results(simulations: list[dict[str, Any]]) -> dict[str, int]:
    trials = Counter(str(sim.get("task_id")) for sim in simulations)
    return {
        "conversations": len(simulations),
        "failed": sum(1 for sim in simulations if _reward(sim) < 1.0),
        "tool_errors": sum(
            1 for sim in simulations for m in sim.get("messages") or [] if is_tool_error(m)
        ),
        "unique_tasks": len(trials),
        "max_trials_per_task": max(trials.values(), default=0),
    }


def criteria_identical(used: list[dict[str, Any]], pinned: list[dict[str, Any]]) -> int:
    def key(task: dict[str, Any]) -> str:
        return json.dumps(task.get("evaluation_criteria"), sort_keys=True)

    pinned_by_id = {task["id"]: key(task) for task in pinned}
    return sum(1 for task in used if pinned_by_id.get(task["id"]) == key(task))


def _load(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def inspect(root: Path) -> dict[str, Any]:
    db = _load(root / "data/tau2/domains/retail/db.json")
    tools = (root / "src/tau2/domains/retail/tools.py").read_text(encoding="utf-8")
    files = sorted(
        path
        for path in (root / RESULTS_DIR).glob("*.json")
        if "_default_" in path.name or "_base_" in path.name
    )
    statuses = Counter(order["status"] for order in db["orders"].values())
    results: dict[str, Any] = {}
    gap = {"executed": 0, "rejected": 0}
    failed_telecom = 0
    telecom_identical: dict[str, int] = {}
    pinned_telecom = _load(root / "data/tau2/domains/telecom/tasks.json")
    for path in files:
        data = _load(path)
        sims = data["simulations"]
        name = path.stem
        results[name] = summarise_results(sims)
        if "_retail_" in name:
            events = policy_gap_events(sims)
            results[name]["policy_gap"] = events
            gap = {k: gap[k] + events[k] for k in gap}
        if "_telecom_" in name:
            failed_telecom += results[name]["failed"]
            telecom_identical[name] = criteria_identical(data["tasks"], pinned_telecom)
    return {
        "tau2_commit": PINNED_COMMIT,
        "retail": {
            "order_status_counts": dict(sorted(statuses.items())),
            "lenient_check_present": LENIENT_CHECK in tools,
            "strict_check_present": STRICT_CHECK in tools,
            "policy_gap_total": {**gap, "attempted": gap["executed"] + gap["rejected"]},
        },
        "telecom": {
            "failed_conversations_total": failed_telecom,
            "result_tasks": {
                name: len(_load(root / RESULTS_DIR / f"{name}.json")["tasks"])
                for name in telecom_identical
            },
            "tasks_identical_at_pinned_commit": telecom_identical,
        },
        "results_files": results,
        "conversations_total": sum(r["conversations"] for r in results.values()),
    }


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--tau2-root", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args(argv)
    verify_pinned(args.tau2_root)
    report = inspect(args.tau2_root)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
