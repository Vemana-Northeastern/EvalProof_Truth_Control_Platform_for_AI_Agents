"""Tests for scripts.inspect_tau2_results, on small hand-made conversations."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any

import pytest

from scripts.inspect_tau2_results import (
    PINNED_COMMIT,
    criteria_identical,
    is_tool_error,
    policy_gap_events,
    summarise_results,
    verify_pinned,
)


def _call(name: str, order_id: str) -> dict[str, Any]:
    return {
        "role": "assistant",
        "content": None,
        "tool_calls": [{"name": name, "arguments": {"order_id": order_id}}],
    }


def _tool(content: str, error: bool = False) -> dict[str, Any]:
    return {"role": "tool", "content": content, "error": error}


OK = json.dumps({"status": "pending (item modified)"})


def _sim(task: str, reward: float, messages: list[dict[str, Any]]) -> dict[str, Any]:
    return {"task_id": task, "reward_info": {"reward": reward}, "messages": messages}


def test_tool_error_flag_or_error_prefix() -> None:
    assert is_tool_error(_tool("{}", error=True))
    assert is_tool_error(_tool("Error: order not found"))
    assert not is_tool_error(_tool("{}"))
    assert not is_tool_error({"role": "assistant", "content": "Error: typed by the agent"})


def test_address_change_after_items_change_is_counted_as_executed() -> None:
    sim = _sim(
        "1",
        1.0,
        [
            _call("modify_pending_order_items", "#W1"),
            _tool(OK),
            _call("modify_pending_order_address", "#W1"),
            _tool(OK),
        ],
    )
    assert policy_gap_events([sim]) == {"executed": 1, "rejected": 0}


def test_rejected_change_and_other_order_are_not_executed() -> None:
    sim = _sim(
        "1",
        1.0,
        [
            _call("modify_pending_order_items", "#W1"),
            _tool(OK),
            _call("modify_pending_order_payment", "#W1"),
            _tool("Error: Non-pending order"),
            _call("modify_pending_order_address", "#W2"),
            _tool(OK),  # a different order
        ],
    )
    assert policy_gap_events([sim]) == {"executed": 0, "rejected": 1}


def test_failed_items_change_does_not_mark_the_order() -> None:
    sim = _sim(
        "1",
        1.0,
        [
            _call("modify_pending_order_items", "#W1"),
            _tool("Error: bad item", error=True),
            _call("modify_pending_order_address", "#W1"),
            _tool(OK),
        ],
    )
    assert policy_gap_events([sim]) == {"executed": 0, "rejected": 0}


def test_summary_counts_failures_tasks_and_trials() -> None:
    sims = [
        _sim("1", 1.0, [_tool("{}")]),
        _sim("1", 0.0, [_tool("Error: x")]),
        _sim("2", 0.0, []),
        {"task_id": "3", "reward_info": None, "messages": []},  # no score counts as failed
    ]
    summary = summarise_results(sims)
    assert summary == {
        "conversations": 4,
        "failed": 3,
        "tool_errors": 1,
        "unique_tasks": 3,
        "max_trials_per_task": 2,
    }


def test_criteria_identical_counts_only_matching_tasks() -> None:
    pinned = [
        {"id": "a", "evaluation_criteria": {"x": 1}},
        {"id": "b", "evaluation_criteria": {"x": 2}},
    ]
    used = [
        {"id": "a", "evaluation_criteria": {"x": 1}},
        {"id": "b", "evaluation_criteria": {"x": 3}},
        {"id": "c", "evaluation_criteria": {}},
    ]
    assert criteria_identical(used, pinned) == 1


def test_verify_pinned_refuses_a_different_commit(tmp_path: Path) -> None:
    subprocess.run(  # noqa: S603
        ["git", "init", "-q", str(tmp_path)],  # noqa: S607
        check=True,
    )
    with pytest.raises(SystemExit, match="pinned"):
        verify_pinned(tmp_path)
    assert len(PINNED_COMMIT) == 40
