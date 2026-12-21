"""Tests for scripts.stats.sample_size."""

from __future__ import annotations

import pytest
from hypothesis import given
from hypothesis import strategies as st

from scripts.stats.intervals import wilson_interval
from scripts.stats.sample_size import (
    half_width,
    max_rival_successes,
    min_n_for_half_width,
    min_n_for_upper_bound,
)


def test_zero_observed_needs_35_cases_for_a_ten_percent_bound() -> None:
    # With no false alarms, 34 cases still leave an upper bound above 10%; 35 do not.
    assert min_n_for_upper_bound(max_rate=0.0, max_upper=0.10) == 35
    assert wilson_interval(0, 34).high > 0.10


def test_five_percent_observed_needs_more_cases_than_zero_observed() -> None:
    assert min_n_for_upper_bound(0.05, 0.10) > min_n_for_upper_bound(0.0, 0.10)


@given(st.sampled_from([0.0, 0.01, 0.02, 0.03, 0.05]))
def test_returned_n_actually_meets_the_bound(rate: float) -> None:
    n = min_n_for_upper_bound(rate, 0.10)
    for m in range(n, n + 300):
        assert wilson_interval(int(rate * m + 1e-9), m).high <= 0.10


def test_non_monotonic_region_is_not_reported_as_enough() -> None:
    # 4 of 99 passes but 5 of 100 fails, so 99 must not be returned.
    assert wilson_interval(4, 99).high <= 0.10 < wilson_interval(5, 100).high
    assert min_n_for_upper_bound(0.05, 0.10) > 100


def test_impossible_bound_is_refused() -> None:
    with pytest.raises(ValueError, match="below the bound"):
        min_n_for_upper_bound(0.10, 0.10)


def test_rival_ceiling_gives_non_overlapping_intervals() -> None:
    k = max_rival_successes(n=100, own_successes=95)
    assert k is not None
    own = wilson_interval(95, 100)
    assert wilson_interval(k, 100).high < own.low
    assert wilson_interval(k + 1, 100).high >= own.low


def test_no_rival_ceiling_when_own_result_is_weak() -> None:
    # At 1 of 5 the own interval reaches 0, so no rival result can sit wholly below it.
    assert max_rival_successes(n=5, own_successes=1) is None


def test_half_width_shrinks_with_more_cases() -> None:
    assert half_width(400, 0.8) < half_width(200, 0.8) < half_width(100, 0.8)


def test_half_width_rejects_rate_outside_zero_one() -> None:
    with pytest.raises(ValueError):
        half_width(100, 1.5)


def test_worst_case_margin_of_five_points_needs_about_385_cases() -> None:
    n = min_n_for_half_width(0.5, 0.05)
    assert 370 <= n <= 400
    assert half_width(n, 0.5) <= 0.05 < half_width(n - 1, 0.5)
