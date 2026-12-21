"""Tests for scripts.stats.intervals."""

from __future__ import annotations

import pytest
from hypothesis import given
from hypothesis import strategies as st

from scripts.stats.intervals import wilson_interval


def test_known_value_half() -> None:
    # 50 of 100 at 95%: reference value from the Wilson formula, about 0.4038 to 0.5962.
    interval = wilson_interval(50, 100)
    assert interval.low == pytest.approx(0.4038, abs=1e-4)
    assert interval.high == pytest.approx(0.5962, abs=1e-4)


def test_zero_successes_gives_upper_bound_not_zero() -> None:
    interval = wilson_interval(0, 50)
    assert interval.low == 0.0
    assert interval.high > 0.0  # zero observed is not proof of zero


def test_all_successes_reaches_one() -> None:
    interval = wilson_interval(30, 30)
    assert interval.high == 1.0
    assert interval.low < 1.0


@pytest.mark.parametrize(("successes", "n"), [(1, 0), (-1, 10), (11, 10)])
def test_rejects_impossible_inputs(successes: int, n: int) -> None:
    with pytest.raises(ValueError):
        wilson_interval(successes, n)


@given(
    st.integers(min_value=1, max_value=5000).flatmap(
        lambda n: st.tuples(st.integers(min_value=0, max_value=n), st.just(n))
    )
)
def test_interval_contains_point_and_stays_in_unit_range(pair: tuple[int, int]) -> None:
    successes, n = pair
    interval = wilson_interval(successes, n)
    assert 0.0 <= interval.low <= interval.point <= interval.high <= 1.0


def test_wider_confidence_gives_wider_interval() -> None:
    narrow = wilson_interval(20, 80, confidence=0.90)
    wide = wilson_interval(20, 80, confidence=0.99)
    assert wide.low < narrow.low
    assert wide.high > narrow.high
