"""Confidence intervals for proportions.

Every rate EvalProof reports (catch rate per mistake type, false-alarm rate) is published with
its count and a Wilson score interval, which behaves sensibly for small n and for rates near
0 or 1. Zero observed failures is reported as an upper bound, never as "no failures".
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from statistics import NormalDist


@dataclass(frozen=True)
class Interval:
    """A proportion with its count, sample size and two-sided interval."""

    successes: int
    n: int
    low: float
    high: float
    confidence: float

    @property
    def point(self) -> float:
        return self.successes / self.n


def wilson_interval(successes: int, n: int, confidence: float = 0.95) -> Interval:
    """Return the Wilson score interval for `successes` out of `n`.

    Raises ValueError for impossible inputs instead of returning a misleading number.
    """
    if n <= 0:
        raise ValueError("n must be positive: a rate over zero cases is undefined, not zero")
    if successes < 0 or successes > n:
        raise ValueError(f"successes must be between 0 and n ({n}), got {successes}")
    if not 0.0 < confidence < 1.0:
        raise ValueError("confidence must be strictly between 0 and 1")

    z = NormalDist().inv_cdf(1.0 - (1.0 - confidence) / 2.0)
    p = successes / n
    denom = 1.0 + z * z / n
    centre = (p + z * z / (2.0 * n)) / denom
    half = (z / denom) * math.sqrt(p * (1.0 - p) / n + z * z / (4.0 * n * n))
    low = max(0.0, centre - half)
    high = min(1.0, centre + half)
    if successes == 0:
        low = 0.0
    if successes == n:
        high = 1.0
    return Interval(successes=successes, n=n, low=low, high=high, confidence=confidence)
