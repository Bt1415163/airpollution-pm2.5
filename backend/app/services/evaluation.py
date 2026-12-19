"""Leakage-free forecast evaluation (confusion matrix, accuracy, precision, recall, F1 & persistence baseline)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Iterable
from zoneinfo import ZoneInfo

from app.services.pm25_daily import thai_day_bounds_utc


@dataclass(frozen=True)
class PredictionRecord:
    area_id: int
    target_date: date
    horizon_days: int
    score: float
    computed_at: datetime


@dataclass(frozen=True)
class ActualDayRecord:
    area_id: int
    day: date
    avg_pm25: float | None
    hours_available: int


def _safe_div(num: float, den: float) -> float | None:
    if den <= 0:
        return None
    return round(num / den, 4)


def _compute_metrics(pairs: list[tuple[bool, bool]]) -> dict[str, object]:
    """Compute metrics from (predicted_exceeds, actual_exceeds) boolean pairs."""
    tp = sum(1 for p, a in pairs if p and a)
    fp = sum(1 for p, a in pairs if p and not a)
    tn = sum(1 for p, a in pairs if not p and not a)
    fn = sum(1 for p, a in pairs if not p and a)
    n = len(pairs)
    acc = _safe_div(tp + tn, n)
    prec = _safe_div(tp, tp + fp)
    rec = _safe_div(tp, tp + fn)
    f1 = (
        round(2.0 * prec * rec / (prec + rec), 4)
        if (prec is not None and rec is not None and (prec + rec) > 0)
        else None
    )
    return {
        "n": n,
        "confusion_matrix": {"tp": tp, "fp": fp, "tn": tn, "fn": fn},
        "accuracy": acc,
        "precision": prec,
        "recall": rec,
        "f1": f1,
    }


def evaluate_predictions(
    predictions: Iterable[PredictionRecord],
    actuals: Iterable[ActualDayRecord],
    tz: ZoneInfo,
    pm25_exceedance_gt: float = 37.5,
    risk_threshold_gte: float = 61.0,
    min_daily_hours: int = 18,
    min_samples_reliable: int = 30,
) -> dict[str, object]:
    """Evaluate horizons 1, 2, 3 with strict leakage guard (computed_at < target_date 00:00 BKK)."""
    actual_map: dict[tuple[int, date], ActualDayRecord] = {
        (a.area_id, a.day): a for a in actuals
    }

    # Select latest strictly pre-target prediction per (area_id, target_date, horizon_days)
    selected: dict[tuple[int, date, int], PredictionRecord] = {}
    for pred in predictions:
        if pred.horizon_days not in (1, 2, 3):
            continue
        comp = pred.computed_at if pred.computed_at.tzinfo else pred.computed_at.replace(tzinfo=timezone.utc)
        target_start_utc, _ = thai_day_bounds_utc(pred.target_date, tz)
        if comp >= target_start_utc:
            # Data leakage protection: skip predictions made on/after target day started
            continue
        key = (pred.area_id, pred.target_date, pred.horizon_days)
        prev = selected.get(key)
        if prev is None or comp > prev.computed_at:
            selected[key] = PredictionRecord(
                area_id=pred.area_id,
                target_date=pred.target_date,
                horizon_days=pred.horizon_days,
                score=pred.score,
                computed_at=comp,
            )

    horizons_out: dict[str, object] = {}
    for h in (1, 2, 3):
        model_pairs: list[tuple[bool, bool]] = []
        baseline_pairs: list[tuple[bool, bool]] = []
        excluded_incomplete = 0

        for (area_id, target_date, horizon), pred in selected.items():
            if horizon != h:
                continue
            act = actual_map.get((area_id, target_date))
            if act is None or act.hours_available < min_daily_hours or act.avg_pm25 is None:
                excluded_incomplete += 1
                continue
            actual_exc = act.avg_pm25 > pm25_exceedance_gt
            pred_exc = pred.score >= risk_threshold_gte
            model_pairs.append((pred_exc, actual_exc))

            # Persistence baseline: "target_date equals issue_date (target_date - h)"
            base_act = actual_map.get((area_id, target_date - timedelta(days=h)))
            if base_act is not None and base_act.hours_available >= min_daily_hours and base_act.avg_pm25 is not None:
                baseline_pairs.append((base_act.avg_pm25 > pm25_exceedance_gt, actual_exc))

        metrics = _compute_metrics(model_pairs)
        base_metrics = _compute_metrics(baseline_pairs)
        sufficient = int(metrics["n"]) >= min_samples_reliable  # type: ignore[arg-type]
        horizons_out[str(h)] = {
            "horizon_days": h,
            "excluded_incomplete_count": excluded_incomplete,
            "sufficient_data": sufficient,
            "warning": None
            if sufficient
            else f"ข้อมูลยังไม่เพียงพอสำหรับการประเมินที่เชื่อถือได้ (ต้องการอย่างน้อย {min_samples_reliable} ตัวอย่าง แต่มี {metrics['n']})",
            "model": metrics,
            "baseline_persistence": base_metrics,
        }

    return {
        "pm25_exceedance_gt": pm25_exceedance_gt,
        "risk_threshold_gte": risk_threshold_gte,
        "min_daily_hours": min_daily_hours,
        "min_samples_reliable": min_samples_reliable,
        "horizons": horizons_out,
    }
