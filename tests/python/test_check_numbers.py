"""Tests for scripts.gates.check_numbers: every result-like number needs a matching source."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from scripts.gates.check_numbers import check_text, resolve_pointer, value_matches


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    (tmp_path / "reports").mkdir()
    record = {"ep1": {"caught": 41, "n": 50, "recall": 0.82, "pair": [41, 50]}, "clean_n": 120}
    (tmp_path / "reports" / "eval.json").write_text(json.dumps(record), encoding="utf-8")
    return tmp_path


def problems(text: str, repo: Path) -> list[str]:
    return [p.reason for p in check_text("DOC.md", text, repo)]


def test_number_without_footnote_fails(repo: Path) -> None:
    assert problems("It caught 41 cases.", repo) == ["number has no source footnote"]


def test_matching_source_passes(repo: Path) -> None:
    text = "It caught 41 cases[^a].\n\n[^a]: source: reports/eval.json#/ep1/caught\n"
    assert problems(text, repo) == []


def test_mismatched_value_fails(repo: Path) -> None:
    text = "It caught 45 cases[^a].\n\n[^a]: source: reports/eval.json#/ep1/caught\n"
    assert problems(text, repo) == ["text does not match record value 41"]


def test_percent_matches_fraction_record_at_shown_precision(repo: Path) -> None:
    text = "Recall was 82.0%[^r].\n\n[^r]: source: reports/eval.json#/ep1/recall\n"
    assert problems(text, repo) == []


def test_fraction_needs_pair_record(repo: Path) -> None:
    good = "Caught 41/50[^f].\n\n[^f]: source: reports/eval.json#/ep1/pair\n"
    bad = "Caught 40/50[^f].\n\n[^f]: source: reports/eval.json#/ep1/pair\n"
    assert problems(good, repo) == []
    assert problems(bad, repo) == ["text does not match record value [41, 50]"]


def test_judgment_label_is_accepted(repo: Path) -> None:
    text = "About 3 runs[^j] were needed.\n\n[^j]: judgment: author's estimate, not measured\n"
    assert problems(text, repo) == []


def test_undefined_footnote_fails(repo: Path) -> None:
    assert problems("n = 120[^missing]", repo) == ["footnote [^missing] is not defined"]


def test_missing_record_file_fails(repo: Path) -> None:
    text = "n = 120[^a]\n\n[^a]: source: reports/nope.json#/clean_n\n"
    assert problems(text, repo) == ["source file not found: reports/nope.json"]


def test_source_outside_repository_fails(repo: Path) -> None:
    text = "n = 120[^a]\n\n[^a]: source: ../secret.json#/x\n"
    assert problems(text, repo)[0].startswith("source is outside the repository")


def test_code_headings_dates_and_versions_are_ignored(repo: Path) -> None:
    text = (
        "# Step 12 of 34\n"
        "Released 2026-12-20 as version 0.2, on Node 24.\n"
        "Run `pytest -k 41/50` and see ```inline```.\n"
        "```\nCaught 99 cases\n```\n"
    )
    assert problems(text, repo) == []


def test_resolve_pointer_escapes() -> None:
    assert resolve_pointer({"a/b": {"~c": 1}}, "/a~1b/~0c") == 1
    with pytest.raises(KeyError):
        resolve_pointer({"a": [1]}, "/a/3")


def test_booleans_are_not_numbers() -> None:
    assert value_matches("1 cases", "count", True) is False


def test_hyphenated_identifiers_are_not_counts(repo: Path) -> None:
    text = "Most EP-1 false alarms come from offers. The EP-6 test set is built by hand.\n"
    assert check_text("doc.md", text, repo) == []


def test_version_in_a_metadata_table_is_ignored(repo: Path) -> None:
    text = "| **Version** | 0.1 |\n| Version: | 0.3 |\n"
    assert check_text("doc.md", text, repo) == []


def test_plain_decimal_in_a_table_is_still_checked(repo: Path) -> None:
    assert len(check_text("doc.md", "| **Rate** | 0.4 |\n", repo)) == 1
