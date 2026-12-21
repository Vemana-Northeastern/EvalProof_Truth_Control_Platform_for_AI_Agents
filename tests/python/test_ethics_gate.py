"""Tests for scripts.gates.ethics_gate. Each test plants one problem in a throwaway git
repository and
checks that the gate catches it; a clean repository must pass."""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

import pytest

from scripts.gates.ethics_gate import FAIL, NOT_RUN, PASS, gate_passed, run_gate

REAL_CONFIG = Path(__file__).resolve().parents[2] / "scripts" / "config" / "gate.toml"
NOREPLY = "12345+tester@users.noreply.github.com"
needs_gitleaks = pytest.mark.skipif(
    shutil.which("gitleaks") is None, reason="gitleaks not installed"
)


def git(repo: Path, *args: str, email: str = NOREPLY) -> None:
    env = {
        "GIT_AUTHOR_NAME": "tester",
        "GIT_AUTHOR_EMAIL": email,
        "GIT_COMMITTER_NAME": "tester",
        "GIT_COMMITTER_EMAIL": email,
        "PATH": "/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin",
        "HOME": str(repo),
    }
    subprocess.run(  # noqa: S603
        ["git", *args],  # noqa: S607
        cwd=repo,
        check=True,
        capture_output=True,
        env=env,
    )


def make_repo(tmp_path: Path, files: dict[str, str], email: str = NOREPLY) -> Path:
    repo = tmp_path / "repo"
    repo.mkdir(parents=True)
    git(repo, "init", "-q", "-b", "main")
    (repo / ".gitignore").write_text("data/private/\n.env\n", encoding="utf-8")
    (repo / "README.md").write_text("# Project\n\nIn development.\n", encoding="utf-8")
    for name, content in files.items():
        path = repo / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
    git(repo, "add", "-A", email=email)
    git(repo, "commit", "-q", "-m", "test", email=email)
    return repo


def status_of(repo: Path, check_id: str, release: bool = False) -> str:
    report = run_gate(repo, REAL_CONFIG, release=release)
    return next(r.status for r in report.results if r.id == check_id)


@needs_gitleaks
def test_clean_repository_passes(tmp_path: Path) -> None:
    repo = make_repo(tmp_path, {"src/app.ts": "export const x = 1;\n"})
    report = run_gate(repo, REAL_CONFIG)
    assert gate_passed(report), [r for r in report.results if r.status != PASS]


@needs_gitleaks
def test_planted_secret_is_caught_in_files_and_history(tmp_path: Path) -> None:
    # Built at runtime so this test file does not itself contain a secret-shaped string.
    fake_key = "AKIA" + "QZ7WXK4M" + "NB2TR5LP"
    repo = make_repo(tmp_path, {"src/config.ts": f'export const awsKey = "{fake_key}";\n'})
    assert status_of(repo, "P1") == FAIL
    assert status_of(repo, "P2") == FAIL


def test_tracked_ignored_file_is_caught(tmp_path: Path) -> None:
    repo = make_repo(tmp_path, {})
    (repo / "data" / "private").mkdir(parents=True)
    (repo / "data" / "private" / "people.csv").write_text("x\n", encoding="utf-8")
    git(repo, "add", "-f", "data/private/people.csv")
    git(repo, "commit", "-q", "-m", "force-add private file")
    assert status_of(repo, "P3") == FAIL


def test_personal_email_is_caught_but_example_domain_is_allowed(tmp_path: Path) -> None:
    personal = "someone" + "@" + "gmail.com"
    assert status_of(make_repo(tmp_path / "a", {"notes.md": f"contact {personal}\n"}), "P4") == FAIL
    allowed = "customer@example.com"
    assert status_of(make_repo(tmp_path / "b", {"notes.md": f"contact {allowed}\n"}), "P4") == PASS


def test_connection_strings_and_package_specs_are_not_emails(tmp_path: Path) -> None:
    files = {
        "config.ts": 'const url = "postgresql://app' + "@" + '127.0.0.1:5433/db";\n',
        "package.json": '{"packageManager": "pnpm' + "@" + '9.15.9"}\n',
    }
    assert status_of(make_repo(tmp_path, files), "P4") == PASS


def test_api_key_read_is_caught(tmp_path: Path) -> None:
    line = "const k = process.env." + "ANTHROPIC_" + "API_KEY;\n"
    assert status_of(make_repo(tmp_path, {"src/model.ts": line}), "P5") == FAIL


def test_non_noreply_author_is_caught(tmp_path: Path) -> None:
    repo = make_repo(tmp_path, {}, email="dev" + "@" + "university.edu")
    assert status_of(repo, "P6") == FAIL


def test_unsourced_number_in_claim_document_is_caught(tmp_path: Path) -> None:
    repo = make_repo(tmp_path, {"CASE_STUDY.md": "We caught 97% of mistakes.\n"})
    assert status_of(repo, "H1") == FAIL


def test_placeholder_in_published_doc_is_caught(tmp_path: Path) -> None:
    repo = make_repo(tmp_path, {"docs/GUIDE.md": "Install steps: [ASK ME]\n"})
    assert status_of(repo, "H2") == FAIL


def test_overclaim_is_caught_but_negation_is_allowed(tmp_path: Path) -> None:
    bad = make_repo(tmp_path / "a", {"CASE_STUDY.md": "The ledger is tamper-proof.\n"})
    good = make_repo(
        tmp_path / "b", {"CASE_STUDY.md": "The ledger is tamper-evident, not tamper-proof.\n"}
    )
    assert status_of(bad, "H3") == FAIL
    assert status_of(good, "H3") == PASS


def test_attestation_rules(tmp_path: Path) -> None:
    missing = make_repo(tmp_path / "a", {})
    assert status_of(missing, "H4") == NOT_RUN
    assert status_of(missing, "H4", release=True) == FAIL
    ai = make_repo(tmp_path / "b", {"ATTESTATION.md": "Signed: Claude\n"})
    assert status_of(ai, "H4", release=True) == FAIL
    unsigned = make_repo(tmp_path / "c", {"ATTESTATION.md": "Signed: UNSIGNED\n"})
    assert status_of(unsigned, "H4", release=True) == FAIL
    human = make_repo(tmp_path / "d", {"ATTESTATION.md": "Signed: Project author, 2026-12-20\n"})
    assert status_of(human, "H4", release=True) == PASS


def test_not_run_never_counts_as_pass(tmp_path: Path) -> None:
    repo = make_repo(tmp_path, {})
    report = run_gate(repo, REAL_CONFIG, release=True)
    assert not gate_passed(report)


def test_api_key_read_through_an_env_object_is_caught(tmp_path: Path) -> None:
    # Reading the key from an `env` parameter is still reading it (found when the live-app
    # clients were added).
    line = "const k = env." + "ANTHROPIC_" + "API_KEY;\n"
    assert status_of(make_repo(tmp_path, {"src/agents/src/other.ts": line}), "P5") == FAIL


def test_documented_exception_passes_but_is_reported(tmp_path: Path) -> None:
    line = "const k = env." + "ANTHROPIC_" + "API_KEY;\n"
    repo = make_repo(tmp_path, {"src/agents/src/models/anthropic-api.ts": line})
    report = run_gate(repo, REAL_CONFIG)
    result = next(r for r in report.results if r.id == "P5")
    assert result.status == PASS
    assert any("documented exception" in d for d in result.details)


def test_exception_covers_only_the_listed_files(tmp_path: Path) -> None:
    line = "const k = process.env." + "ANTHROPIC_" + "API_KEY;\n"
    repo = make_repo(
        tmp_path,
        {"src/agents/src/models/anthropic-api.ts": line, "src/agents/src/sneaky.ts": line},
    )
    assert status_of(repo, "P5") == FAIL
