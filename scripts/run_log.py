"""Append one entry to RUN_LOG.md for every run of a pipeline, check or evaluation.

Each entry records what ran, when, the commit it ran on, the outcome, and a short summary. The
log is
append-only: entries are never edited or removed by this module.

Usage as a command:
    python -m scripts.run_log --command "ethics gate" --status PASS --summary "11 checks passed"
"""

from __future__ import annotations

import argparse
import subprocess
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path

HEADER = """# RUN_LOG.md

One entry per run, appended automatically by `scripts/run_log.py`. Entries are never edited.
Each entry names the command, the commit it ran on, the outcome, and where its full output is
stored.

"""

VALID_STATUSES = frozenset({"PASS", "FAIL", "ERROR", "INCOMPLETE"})


@dataclass(frozen=True)
class RunEntry:
    command: str
    status: str
    started_at: datetime
    finished_at: datetime
    commit: str | None
    summary: str
    details: Mapping[str, str] = field(default_factory=dict)
    output_path: str | None = None

    def __post_init__(self) -> None:
        if self.status not in VALID_STATUSES:
            raise ValueError(f"status must be one of {sorted(VALID_STATUSES)}, got {self.status!r}")
        if not self.command.strip():
            raise ValueError("command must not be empty")
        if self.finished_at < self.started_at:
            raise ValueError("finished_at is earlier than started_at")

    def to_markdown(self) -> str:
        lines = [
            f"## {self.started_at.strftime('%Y-%m-%d %H:%M:%S')} UTC: {self.command}",
            "",
            f"- **Status:** {self.status}",
            f"- **Commit:** {self.commit or 'not in a git repository'}",
            f"- **Started / finished (UTC):** {_iso(self.started_at)} / {_iso(self.finished_at)}",
            f"- **Summary:** {self.summary}",
        ]
        lines.extend(f"- **{key}:** {value}" for key, value in self.details.items())
        if self.output_path:
            lines.append(f"- **Full output:** `{self.output_path}`")
        return "\n".join(lines) + "\n\n"


def _iso(moment: datetime) -> str:
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def current_commit(repo: Path) -> str | None:
    """Return the short commit hash with a '+dirty' suffix when there are uncommitted changes."""
    try:
        head = subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"],  # noqa: S607
            cwd=repo,
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
        dirty = subprocess.run(
            ["git", "status", "--porcelain"],  # noqa: S607
            cwd=repo,
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return None
    return f"{head}+dirty" if dirty else head


def append_entry(log_path: Path, entry: RunEntry) -> None:
    """Append `entry` to the log, creating the file with its header if needed."""
    if not log_path.exists():
        log_path.write_text(HEADER, encoding="utf-8")
    with log_path.open("a", encoding="utf-8") as handle:
        handle.write(entry.to_markdown())


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Append an entry to RUN_LOG.md")
    parser.add_argument("--command", required=True)
    parser.add_argument("--status", required=True, choices=sorted(VALID_STATUSES))
    parser.add_argument("--summary", required=True)
    parser.add_argument("--output-path")
    parser.add_argument("--repo", default=".")
    args = parser.parse_args(argv)
    repo = Path(args.repo).resolve()
    now = datetime.now(UTC)
    append_entry(
        repo / "RUN_LOG.md",
        RunEntry(
            command=args.command,
            status=args.status,
            started_at=now,
            finished_at=now,
            commit=current_commit(repo),
            summary=args.summary,
            output_path=args.output_path,
        ),
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
