"""Rolling z-score anomaly detection for stock movements.

For each movement (processed in chronological order) we compare its
``quantity_change`` against the mean and standard deviation of the *previous*
``window`` movements. If the absolute z-score meets or exceeds ``threshold``,
the movement is flagged as anomalous.

Why this approach:
- It is simple, transparent, and easy to explain to a non-technical team.
- Using a trailing window makes it adapt to a product whose "normal" pattern
  drifts over time (e.g. seasonal demand) instead of comparing against the
  whole history at once.
- It only looks at *past* data for each point, mirroring how alerting would
  work in production (you can't use the future to judge the present).

Known limitations (documented in the README):
- Cold start: the first ``min_periods`` movements can never be flagged.
- Assumes movements are roughly normally distributed within the window; a
  genuinely bimodal pattern (regular big restocks + small sales) can produce
  false positives.
- Standard deviation of zero (all identical values) disables detection for
  that window by design, to avoid dividing by zero / flagging noise.
- Sensitive to window size and threshold; these are tunable, not universal.
"""

from dataclasses import dataclass
from statistics import fmean, pstdev

from app.models import Movement

DEFAULT_WINDOW = 20
DEFAULT_MIN_PERIODS = 5
DEFAULT_THRESHOLD = 3.0


@dataclass
class AnomalyResult:
    movement: Movement
    z_score: float
    window_mean: float
    window_std: float


def detect_anomalies(
    movements: list[Movement],
    window: int = DEFAULT_WINDOW,
    min_periods: int = DEFAULT_MIN_PERIODS,
    threshold: float = DEFAULT_THRESHOLD,
) -> list[AnomalyResult]:
    """Return movements whose quantity_change is a rolling z-score outlier.

    Args:
        movements: Movements for a single product (any order; sorted here).
        window: Number of preceding movements used as the baseline.
        min_periods: Minimum baseline size before a point can be scored.
        threshold: Absolute z-score at/above which a point is flagged.
    """
    ordered = sorted(movements, key=lambda m: m.occurred_at)
    anomalies: list[AnomalyResult] = []

    for i, movement in enumerate(ordered):
        baseline = ordered[max(0, i - window) : i]
        if len(baseline) < min_periods:
            continue

        values = [m.quantity_change for m in baseline]
        mean = fmean(values)
        std = pstdev(values)
        if std == 0:
            continue

        z = (movement.quantity_change - mean) / std
        if abs(z) >= threshold:
            anomalies.append(
                AnomalyResult(
                    movement=movement,
                    z_score=round(z, 3),
                    window_mean=round(mean, 3),
                    window_std=round(std, 3),
                )
            )

    return anomalies
