"""Number-provenance check for published documents.

Every result-like number in a claim document must carry a footnote that says where it comes from:

    The checker caught 41 of 50 planted invented actions[^ep1-caught].

    [^ep1-caught]: source: reports/eval/heldout.json#/ep1/caught

or, for a value that is an opinion rather than a measurement:

    [^effort]: judgment: author's estimate, not measured

For a `source:` footnote the check opens the committed record, follows the JSON Pointer (RFC
6901), and
fails unless the value equals the number written in the text (at the precision shown). A
fraction such
as `41/50` must point to a two-item list or to an object with `successes` and `n`.

What counts as "result-like": percentages, fractions, decimals between 0 and 1, `n = ...`, and
integers
followed by a counted noun (cases, tests, findings, claims, ...). Dates, versions, section
numbers and
code are ignored. Numbers inside code spans and fenced code blocks are ignored.

Known limit: a number phrased in a way these patterns do not recognise is not checked. The patterns
are listed below so that limit is inspectable.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import Any

COUNTED_NOUNS = (
    "cases",
    "case",
    "tests",
    "test",
    "findings",
    "finding",
    "claims",
    "claim",
    "replies",
    "reply",
    "conversations",
    "conversation",
    "errors",
    "false alarms",
    "records",
    "rows",
    "runs",
    "labels",
    "attempts",
    "faults",
)

_NUMBER = r"\d+(?:\.\d+)?"
# Not part of a word, a decimal, or an identifier such as EP-1 (a letter followed by a hyphen).
_START = r"(?<![\w.])(?<![A-Za-z]-)"
PATTERNS: dict[str, re.Pattern[str]] = {
    "percent": re.compile(rf"{_START}{_NUMBER}\s?%"),
    "fraction": re.compile(r"(?<![\w./-])\d+\s?/\s?\d+(?![\w/.-])"),
    "n_equals": re.compile(r"\bn\s?=\s?\d+"),
    "unit_decimal": re.compile(rf"{_START}0\.\d+(?![\w.])"),
    "count": re.compile(rf"{_START}{_NUMBER}\s+(?:{'|'.join(COUNTED_NOUNS)})\b", re.IGNORECASE),
}

FOOTNOTE_REF = re.compile(r"^\s*\[\^([\w.-]+)\]")
FOOTNOTE_DEF = re.compile(r"^\[\^([\w.-]+)\]:\s*(source|judgment):\s*(.+?)\s*$", re.IGNORECASE)
FENCE = re.compile(r"^\s*(```|~~~)")
CODE_SPAN = re.compile(r"`[^`]*`")
LINK_TARGET = re.compile(r"\]\([^)]*\)")
# "version 0.2", "v0.2", and a metadata table row such as "| **Version** | 0.2 |".
VERSION_PREFIX = re.compile(r"\b(?:version\b|v)[\s*|:]*$", re.IGNORECASE)


@dataclass(frozen=True)
class Problem:
    path: str
    line: int
    text: str
    reason: str

    def __str__(self) -> str:
        return f"{self.path}:{self.line}: {self.reason}: {self.text!r}"


@dataclass(frozen=True)
class Footnote:
    kind: str  # "source" or "judgment"
    target: str


def _mask(line: str) -> str:
    """Blank out code spans and link targets so numbers inside them are ignored, keeping offsets."""

    def blank(match: re.Match[str]) -> str:
        return " " * len(match.group(0))

    return LINK_TARGET.sub(blank, CODE_SPAN.sub(blank, line))


def parse_footnotes(lines: list[str]) -> dict[str, Footnote]:
    notes: dict[str, Footnote] = {}
    for line in lines:
        match = FOOTNOTE_DEF.match(line)
        if match:
            notes[match.group(1)] = Footnote(kind=match.group(2).lower(), target=match.group(3))
    return notes


def resolve_pointer(document: Any, pointer: str) -> Any:
    """Follow an RFC 6901 JSON Pointer. Raises KeyError when the path does not exist."""
    if pointer in ("", "/"):
        return document
    if not pointer.startswith("/"):
        raise KeyError(f"pointer must start with '/': {pointer}")
    current = document
    for raw in pointer[1:].split("/"):
        token = raw.replace("~1", "/").replace("~0", "~")
        if isinstance(current, list):
            if not token.isdigit() or int(token) >= len(current):
                raise KeyError(f"no index {token}")
            current = current[int(token)]
        elif isinstance(current, dict):
            if token not in current:
                raise KeyError(f"no key {token}")
            current = current[token]
        else:
            raise KeyError(f"cannot descend into {type(current).__name__} at {token}")
    return current


def _shown_precision(text: str) -> int:
    match = re.search(r"\.(\d+)", text)
    return len(match.group(1)) if match else 0


def _round(value: Decimal, places: int) -> Decimal:
    return value.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP)


def value_matches(written: str, kind: str, recorded: Any) -> bool:
    """Compare the number written in the text with the recorded value, at the precision shown."""
    if kind == "fraction":
        left, right = (int(part) for part in re.split(r"\s?/\s?", written.strip()))
        if isinstance(recorded, list) and len(recorded) == 2:
            return [left, right] == [int(recorded[0]), int(recorded[1])]
        if isinstance(recorded, dict) and {"successes", "n"} <= recorded.keys():
            return left == int(recorded["successes"]) and right == int(recorded["n"])
        return False
    match = re.search(_NUMBER, written)
    if match is None or isinstance(recorded, bool) or not isinstance(recorded, int | float):
        return False
    shown = Decimal(match.group(0))
    places = _shown_precision(match.group(0))
    value = Decimal(str(recorded))
    if kind == "percent" and value <= 1:
        value *= 100
    return _round(value, places) == shown


def check_text(path: str, text: str, repo: Path) -> list[Problem]:
    lines = text.splitlines()
    notes = parse_footnotes(lines)
    problems: list[Problem] = []
    in_fence = False
    for number, line in enumerate(lines, start=1):
        if FENCE.match(line):
            in_fence = not in_fence
            continue
        if in_fence or FOOTNOTE_DEF.match(line) or line.lstrip().startswith("#"):
            continue
        masked = _mask(line)
        seen: set[tuple[int, int]] = set()
        for kind, pattern in PATTERNS.items():
            for match in pattern.finditer(masked):
                span = (match.start(), match.end())
                if any(s <= span[0] < e for s, e in seen):
                    continue
                seen.add(span)
                written = match.group(0)
                if kind == "unit_decimal" and VERSION_PREFIX.search(masked[: match.start()]):
                    continue
                ref = FOOTNOTE_REF.match(line[match.end() :])
                if ref is None:
                    problems.append(Problem(path, number, written, "number has no source footnote"))
                    continue
                note = notes.get(ref.group(1))
                if note is None:
                    problems.append(
                        Problem(path, number, written, f"footnote [^{ref.group(1)}] is not defined")
                    )
                    continue
                if note.kind == "judgment":
                    continue
                problems.extend(_check_source(path, number, written, kind, note, repo))
    return problems


def _check_source(
    path: str, line: int, written: str, kind: str, note: Footnote, repo: Path
) -> list[Problem]:
    file_part, _, pointer = note.target.partition("#")
    record_path = (repo / file_part).resolve()
    if repo.resolve() not in record_path.parents:
        return [Problem(path, line, written, f"source is outside the repository: {file_part}")]
    if not record_path.is_file():
        return [Problem(path, line, written, f"source file not found: {file_part}")]
    try:
        document = json.loads(record_path.read_text(encoding="utf-8"))
        recorded = resolve_pointer(document, pointer)
    except (json.JSONDecodeError, KeyError) as error:
        return [Problem(path, line, written, f"cannot read {note.target}: {error}")]
    if not value_matches(written, kind, recorded):
        return [Problem(path, line, written, f"text does not match record value {recorded!r}")]
    return []


def check_files(paths: list[Path], repo: Path) -> list[Problem]:
    problems: list[Problem] = []
    for file_path in paths:
        if file_path.is_file():
            relative = str(file_path.resolve().relative_to(repo.resolve()))
            problems.extend(check_text(relative, file_path.read_text(encoding="utf-8"), repo))
    return problems
