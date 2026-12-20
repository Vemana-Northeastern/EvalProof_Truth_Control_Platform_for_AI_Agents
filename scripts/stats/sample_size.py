"""Sample-size helpers built on the Wilson interval.

They answer the question that must be settled before a prediction is run: is the planned number
of cases large enough that the prediction can pass or fail on the evidence, rather than fail
only because the interval is wide?
"""

from __future__ import annotations

from scripts.stats.intervals import wilson_interval

SEARCH_LIMIT = 100_000


def min_n_for_upper_bound(max_rate: float, max_upper: float, confidence: float = 0.95) -> int:
    """Smallest n from which every larger sample also keeps the Wilson upper bound at or below
    `max_upper` when the observed rate is at most `max_rate`.

    The observed count is floor(max_rate * n), the largest count that does not exceed the rate.
    The bound is not monotonic in n (99 cases with 4 alarms can pass while 100 with 5 fail), so
    the answer is the point after the last failure, not the first success.
    """
    if not 0.0 <= max_rate < max_upper < 1.0:
        raise ValueError("max_rate must be at least 0 and strictly below the bound, below 1")
    last_failure = 0
    for n in range(1, SEARCH_LIMIT + 1):
        successes = int(max_rate * n + 1e-9)
        if wilson_interval(successes, n, confidence).high > max_upper:
            last_failure = n
    if last_failure == SEARCH_LIMIT:
        raise ValueError(f"no n up to {SEARCH_LIMIT} meets the bound")
    return last_failure + 1


def max_rival_successes(n: int, own_successes: int, confidence: float = 0.95) -> int | None:
    """Largest rival count out of `n` whose interval lies wholly below ours.

    Returns None when no rival count can be separated (our own lower bound is 0).
    """
    own_low = wilson_interval(own_successes, n, confidence).low
    best: int | None = None
    for k in range(n + 1):
        if wilson_interval(k, n, confidence).high < own_low:
            best = k
        else:
            break
    return best


def half_width(n: int, rate: float, confidence: float = 0.95) -> float:
    """Half the width of the Wilson interval at `rate` with `n` cases (the margin of error)."""
    if not 0.0 <= rate <= 1.0:
        raise ValueError("rate must be between 0 and 1")
    interval = wilson_interval(round(rate * n), n, confidence)
    return (interval.high - interval.low) / 2


def min_n_for_half_width(rate: float, max_half_width: float, confidence: float = 0.95) -> int:
    """Smallest n whose Wilson margin of error at `rate` is at most `max_half_width`.

    Use rate 0.5 for the worst case when the rate is not known in advance.
    """
    if not 0.0 < max_half_width < 0.5:
        raise ValueError("max_half_width must be strictly between 0 and 0.5")
    for n in range(1, SEARCH_LIMIT + 1):
        if half_width(n, rate, confidence) <= max_half_width:
            return n
    raise ValueError(f"no n up to {SEARCH_LIMIT} meets the margin")
