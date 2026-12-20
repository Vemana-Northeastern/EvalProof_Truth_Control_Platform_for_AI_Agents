"""Tests for scripts.run_log."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from scripts.run_log import HEADER, RunEntry, append_entry

START = datetime(2026, 12, 20, 14, 0, 0, tzinfo=UTC)


def entry(**overrides: object) -> RunEntry:
    values: dict[str, object] = {
        "command": "ethics gate",
        "status": "PASS",
        "started_at": START,
        "finished_at": START + timedelta(seconds=3),
        "commit": "abc1234",
        "summary": "10 passed, 0 failed, 0 not run",
    }
    values.update(overrides)
    return RunEntry(**values)  # type: ignore[arg-type]


def test_creates_log_with_header_and_appends(tmp_path: Path) -> None:
    log = tmp_path / "RUN_LOG.md"
    append_entry(log, entry())
    append_entry(log, entry(status="FAIL", summary="1 failed"))
    text = log.read_text(encoding="utf-8")
    assert text.startswith(HEADER)
    assert text.count("## 2026-12-20 14:00:00 UTC: ethics gate") == 2
    assert "- **Status:** FAIL" in text


def test_existing_entries_are_never_rewritten(tmp_path: Path) -> None:
    log = tmp_path / "RUN_LOG.md"
    append_entry(log, entry())
    before = log.read_text(encoding="utf-8")
    append_entry(log, entry(command="evaluation"))
    assert log.read_text(encoding="utf-8").startswith(before)


@pytest.mark.parametrize(
    "overrides",
    [
        {"status": "OK"},
        {"command": "  "},
        {"finished_at": START - timedelta(seconds=1)},
    ],
)
def test_rejects_invalid_entries(overrides: dict[str, object]) -> None:
    with pytest.raises(ValueError):
        entry(**overrides)
