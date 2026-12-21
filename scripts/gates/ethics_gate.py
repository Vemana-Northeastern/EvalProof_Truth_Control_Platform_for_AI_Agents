"""Ethics gate: privacy and honesty checks that must pass before any evaluation or release run.

Privacy
  P1  Secret scan of the working tree (gitleaks).
  P2  Secret scan of the full git history (gitleaks).
  P3  No tracked file matches .gitignore (nothing private forced into git).
  P4  No personal email addresses in tracked text files.
  P5  No source code reads an API-key environment variable, except the documented live-app files.
  P6  Every commit author and committer email is a noreply address.

Honesty
  H1  Every result-like number in claim documents traces to a committed record or is labelled a
  judgment.
  H2  No unfinished placeholders in published documents.
  H3  No overclaiming phrases in claim documents.
  H4  The attestation exists and is signed by a person, not by an AI (required with --release).

Each check reports PASS, FAIL or NOT RUN with a reason. NOT RUN is never counted as PASS: the
gate passes
only when every required check passes. The gate prints only names and locations, never secret
values.

Usage:
    uv run python -m scripts.gates.ethics_gate            # development run
    uv run python -m scripts.gates.ethics_gate --release  # also requires a human-signed attestation
    uv run python -m scripts.gates.ethics_gate --record   # also saves JSON to reports/ethics_gate/
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import os
import re
import shutil
import subprocess
import tomllib
from collections.abc import Callable, Sequence
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from scripts.gates.check_numbers import check_files
from scripts.run_log import RunEntry, append_entry, current_commit

PASS, FAIL, NOT_RUN = "PASS", "FAIL", "NOT RUN"
# The last label must be alphabetic (a real top-level domain), so connection strings such as
# user@127.0.0.1 and package specs such as tool@9.15.9 are not mistaken for email addresses.
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@((?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,})\b")
# Assembled so this file does not itself match the pattern it searches for.
_KEY = "API" + "_KEY"
KEY_READ = re.compile(
    # `env.X` and `env["X"]` catch a key read through an env object or parameter, not only
    # through process.env.
    r"(\benv(?:\.|\[\s*['\"])\w*"
    + _KEY
    + r"|process\.env(?:\.|\[\s*['\"])\w*"
    + _KEY
    + r"|os\.environ(?:\.get\(|\[)\s*['\"]\w*"
    + _KEY
    + r"|os\.getenv\(\s*['\"]\w*"
    + _KEY
    + r"|Deno\.env\.get\(\s*['\"]\w*"
    + _KEY
    + r")"
)
NEGATION = re.compile(r"\b(not|never|no|isn't|is not|without)\b", re.IGNORECASE)
SIGNATURE = re.compile(r"^\s*\**signed( by)?\**\s*:?\s*\**\s*(.*)$", re.IGNORECASE | re.MULTILINE)


@dataclass
class CheckResult:
    id: str
    name: str
    status: str
    details: list[str] = field(default_factory=list)


@dataclass
class GateReport:
    started_at: str
    finished_at: str
    commit: str | None
    release: bool
    results: list[CheckResult]
    environment_notes: list[str]


def _run(cmd: list[str], cwd: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, check=False)  # noqa: S603


def tracked_files(repo: Path) -> list[str]:
    out = _run(["git", "ls-files", "-z"], repo)
    if out.returncode != 0:
        raise RuntimeError(out.stderr.strip() or "git ls-files failed")
    return [name for name in out.stdout.split("\0") if name]


def _skipped(name: str, globs: Sequence[str]) -> bool:
    return any(fnmatch.fnmatch(name, pattern) for pattern in globs)


def _read_text(path: Path) -> str | None:
    try:
        return path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        return None


# ───────────────────────────── privacy checks ─────────────────────────────


def check_gitleaks(repo: Path, history: bool) -> CheckResult:
    check_id, name = (
        ("P2", "Secret scan of git history") if history else ("P1", "Secret scan of files")
    )
    binary = shutil.which("gitleaks")
    if binary is None:
        return CheckResult(check_id, name, NOT_RUN, ["gitleaks is not installed"])
    mode = ["git", str(repo)] if history else ["dir", str(repo)]
    out = _run([binary, *mode, "--no-banner", "--redact", "--exit-code", "1"], repo)
    if out.returncode == 0:
        return CheckResult(check_id, name, PASS)
    if out.returncode == 1:
        lines = [
            ln for ln in (out.stdout + out.stderr).splitlines() if "Finding" in ln or "File" in ln
        ]
        return CheckResult(
            check_id, name, FAIL, lines[:20] or ["gitleaks reported leaks (values redacted)"]
        )
    return CheckResult(check_id, name, NOT_RUN, [f"gitleaks failed to run: exit {out.returncode}"])


def check_tracked_ignored(repo: Path) -> CheckResult:
    out = _run(["git", "ls-files", "-ci", "--exclude-standard"], repo)
    if out.returncode != 0:
        return CheckResult(
            "P3", "No tracked file matches .gitignore", NOT_RUN, [out.stderr.strip()]
        )
    files = [ln for ln in out.stdout.splitlines() if ln]
    status = FAIL if files else PASS
    return CheckResult("P3", "No tracked file matches .gitignore", status, files)


def check_emails(repo: Path, files: list[str], cfg: dict[str, Any]) -> CheckResult:
    allowed_domains = {d.lower() for d in cfg["allowed_email_domains"]}
    allowed = {e.lower() for e in cfg.get("allowed_emails", [])}
    found: list[str] = []
    for name in files:
        if _skipped(name, cfg["skip_globs"]):
            continue
        text = _read_text(repo / name)
        if text is None:
            continue
        for number, line in enumerate(text.splitlines(), start=1):
            for match in EMAIL.finditer(line):
                address, domain = match.group(0).lower(), match.group(1).lower()
                if address in allowed or any(
                    domain == d or domain.endswith("." + d) for d in allowed_domains
                ):
                    continue
                found.append(f"{name}:{number}: address with domain {domain}")
    return CheckResult("P4", "No personal email addresses", FAIL if found else PASS, found[:50])


def check_key_reads(repo: Path, files: list[str], cfg: dict[str, Any]) -> CheckResult:
    roots = tuple(f"{root}/" for root in cfg["source_roots"])
    found: list[str] = []
    excepted: list[str] = []
    for name in files:
        if not name.startswith(roots) or _skipped(name, cfg["skip_globs"]):
            continue
        text = _read_text(repo / name)
        if text is None:
            continue
        allowed = name in cfg.get("key_read_exceptions", [])
        for number, line in enumerate(text.splitlines(), start=1):
            if KEY_READ.search(line):
                if allowed:
                    excepted.append(f"{name}:{number}: documented exception (live app only)")
                else:
                    found.append(f"{name}:{number}")
    return CheckResult(
        "P5", "No code reads an API-key variable", FAIL if found else PASS, found + excepted
    )


def check_author_emails(repo: Path, cfg: dict[str, Any]) -> CheckResult:
    out = _run(["git", "log", "--all", "--format=%ae%n%ce"], repo)
    if out.returncode != 0:
        return CheckResult("P6", "Commit emails are noreply", NOT_RUN, [out.stderr.strip()])
    suffixes = tuple(cfg["allowed_author_suffixes"])
    bad = sorted({e for e in out.stdout.split() if e and not e.endswith(suffixes)})
    masked = [f"{e.split('@')[0][:2]}…@{e.split('@')[-1]}" for e in bad]
    return CheckResult("P6", "Commit emails are noreply", FAIL if bad else PASS, masked)


# ───────────────────────────── honesty checks ─────────────────────────────


def _existing(repo: Path, names: Sequence[str]) -> list[Path]:
    return [repo / n for n in names if (repo / n).is_file()]


def check_number_provenance(repo: Path, docs: dict[str, Any]) -> CheckResult:
    paths = _existing(repo, docs["claims"])
    problems = check_files(paths, repo)
    details = [str(p) for p in problems]
    if not paths:
        details = ["no claim documents exist yet; nothing to check"]
    return CheckResult("H1", "Numbers trace to records", FAIL if problems else PASS, details)


def published_files(repo: Path, globs: Sequence[str], files: list[str]) -> list[str]:
    return [f for f in files if any(fnmatch.fnmatch(f, g) for g in globs)]


def check_placeholders(
    repo: Path, files: list[str], docs: dict[str, Any], words: list[str]
) -> CheckResult:
    found: list[str] = []
    for name in published_files(repo, docs["published_globs"], files):
        text = _read_text(repo / name) or ""
        for number, line in enumerate(text.splitlines(), start=1):
            for word in words:
                pattern = re.escape(word) if not word.isalpha() else rf"\b{re.escape(word)}\b"
                if re.search(pattern, line, flags=0 if word.isupper() else re.IGNORECASE):
                    found.append(f"{name}:{number}: {word}")
    return CheckResult("H2", "No unfinished placeholders", FAIL if found else PASS, found)


def check_overclaims(repo: Path, docs: dict[str, Any], phrases: list[str]) -> CheckResult:
    found: list[str] = []
    for path in _existing(repo, docs["claims"]):
        for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
            lowered = line.lower()
            for phrase in phrases:
                index = lowered.find(phrase)
                if index >= 0 and not NEGATION.search(lowered[:index]):
                    found.append(f"{path.relative_to(repo)}:{number}: {phrase}")
    return CheckResult("H3", "No overclaiming phrases", FAIL if found else PASS, found)


def check_attestation(repo: Path, ai_signers: list[str], release: bool) -> CheckResult:
    path = repo / "ATTESTATION.md"
    name = "Attestation signed by a person"
    if not path.is_file():
        status = FAIL if release else NOT_RUN
        return CheckResult("H4", name, status, ["ATTESTATION.md does not exist yet"])
    matches = SIGNATURE.findall(path.read_text(encoding="utf-8"))
    signer = next((m[1].strip().strip("*_ ") for m in matches if m[1].strip().strip("*_ ")), "")
    if not signer or signer.upper().startswith("UNSIGNED"):
        return CheckResult(
            "H4", name, FAIL if release else NOT_RUN, ["attestation is not signed yet"]
        )
    if any(ai in signer.lower() for ai in ai_signers):
        return CheckResult("H4", name, FAIL, ["attestation is signed by an AI name"])
    return CheckResult("H4", name, PASS)


# ───────────────────────────── running the gate ─────────────────────────────


def environment_notes() -> list[str]:
    """Report (by name only) model-key variables that would change how `claude -p` authenticates."""
    names = sorted(k for k in os.environ if k.endswith(_KEY))
    return [
        f"{n} is set in this shell; claude -p would use it instead of the Northeastern login"
        for n in names
    ]


def run_gate(repo: Path, config_path: Path, release: bool = False) -> GateReport:
    started = datetime.now(UTC)
    cfg = tomllib.loads(config_path.read_text(encoding="utf-8"))
    files = tracked_files(repo)
    privacy, docs, honesty = cfg["privacy"], cfg["documents"], cfg["honesty"]
    checks: list[Callable[[], CheckResult]] = [
        lambda: check_gitleaks(repo, history=False),
        lambda: check_gitleaks(repo, history=True),
        lambda: check_tracked_ignored(repo),
        lambda: check_emails(repo, files, privacy),
        lambda: check_key_reads(repo, files, privacy),
        lambda: check_author_emails(repo, privacy),
        lambda: check_number_provenance(repo, docs),
        lambda: check_placeholders(repo, files, docs, honesty["placeholders"]),
        lambda: check_overclaims(repo, docs, honesty["overclaims"]),
        lambda: check_attestation(repo, honesty["ai_signers"], release),
    ]
    results = [check() for check in checks]
    return GateReport(
        started_at=started.isoformat(),
        finished_at=datetime.now(UTC).isoformat(),
        commit=current_commit(repo),
        release=release,
        results=results,
        environment_notes=environment_notes(),
    )


def required(report: GateReport) -> list[CheckResult]:
    return [r for r in report.results if report.release or r.id != "H4"]


def gate_passed(report: GateReport) -> bool:
    return all(r.status == PASS for r in required(report))


def render(report: GateReport) -> str:
    lines = ["EvalProof ethics gate", f"commit: {report.commit}", ""]
    for r in report.results:
        optional = "" if report.release or r.id != "H4" else " (not required outside --release)"
        lines.append(f"[{r.status:>7}] {r.id} {r.name}{optional}")
        lines.extend(f"          - {d}" for d in r.details)
    for note in report.environment_notes:
        lines.append(f"[   NOTE] {note}")
    passed = gate_passed(report)
    lines += ["", f"ETHICS GATE: {'PASS' if passed else 'FAIL'}"]
    return "\n".join(lines)


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run the EvalProof ethics gate")
    parser.add_argument("--repo", default=".")
    parser.add_argument("--config", default="scripts/config/gate.toml")
    parser.add_argument("--release", action="store_true", help="also require a signed attestation")
    parser.add_argument("--record", action="store_true", help="save JSON to reports/ethics_gate/")
    parser.add_argument("--no-log", action="store_true", help="do not append to RUN_LOG.md")
    args = parser.parse_args(argv)
    repo = Path(args.repo).resolve()
    started = datetime.now(UTC)
    report = run_gate(repo, repo / args.config, release=args.release)
    print(render(report))
    passed = gate_passed(report)
    output_path = None
    if args.record:
        out_dir = repo / "reports" / "ethics_gate"
        out_dir.mkdir(parents=True, exist_ok=True)
        out_file = out_dir / f"gate-{started.strftime('%Y%m%dT%H%M%SZ')}.json"
        payload = asdict(report) | {"passed": passed}
        out_file.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        output_path = str(out_file.relative_to(repo))
    if not args.no_log:
        counts = {s: sum(r.status == s for r in report.results) for s in (PASS, FAIL, NOT_RUN)}
        append_entry(
            repo / "RUN_LOG.md",
            RunEntry(
                command="ethics gate" + (" --release" if args.release else ""),
                status="PASS" if passed else "FAIL",
                started_at=started,
                finished_at=datetime.now(UTC),
                commit=report.commit,
                summary=f"{counts[PASS]} passed, {counts[FAIL]} failed, {counts[NOT_RUN]} not run",
                output_path=output_path,
            ),
        )
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
