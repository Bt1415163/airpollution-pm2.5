"""Summarize and prune old weather_forecasts rows to protect Supabase 500 MB Free Tier."""

from __future__ import annotations

import math
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.models import IngestionRun, WeatherDailySummary, WeatherForecast


def _circular_mean_deg(angles: list[float]) -> float | None:
    if not angles:
        return None
    sin_sum = sum(math.sin(math.radians(a)) for a in angles)
    cos_sum = sum(math.cos(math.radians(a)) for a in angles)
    if abs(sin_sum) < 1e-9 and abs(cos_sum) < 1e-9:
        return None
    return round((math.degrees(math.atan2(sin_sum, cos_sum)) + 360.0) % 360.0, 1)


def _avg(vals: list[float]) -> float | None:
    return round(sum(vals) / len(vals), 2) if vals else None


def prune_old_weather_forecasts(
    db: Session,
    retention_days: int,
    tz: ZoneInfo,
    now_utc: datetime | None = None,
) -> tuple[int, int]:
    """Aggregate rows older than retention_days into weather_daily_summaries, then delete raw rows.

    Returns (summaries_upserted, raw_rows_deleted).
    """
    started = datetime.now(timezone.utc)
    ref = now_utc or started
    cutoff_utc = ref - timedelta(days=retention_days)

    run = IngestionRun(source="weather_prune", started_at=started, status="running", rows_written=0)
    db.add(run)
    db.commit()

    try:
        old_rows = db.execute(
            select(WeatherForecast).where(WeatherForecast.fetched_at < cutoff_utc)
        ).scalars().all()

        grouped: dict[tuple[int, date], list[WeatherForecast]] = defaultdict(list)
        for row in old_rows:
            if row.area_id is None:
                continue
            d = row.forecast_for.astimezone(tz).date()
            grouped[(row.area_id, d)].append(row)

        summaries_count = 0
        for (area_id, summary_date), rows in grouped.items():
            winds = [r.wind_speed_kmh for r in rows if r.wind_speed_kmh is not None]
            dirs = [r.wind_dir_deg for r in rows if r.wind_dir_deg is not None]
            pprobs = [r.precip_prob_pct for r in rows if r.precip_prob_pct is not None]
            pmms = [r.precip_mm for r in rows if r.precip_mm is not None]
            blhs = [r.boundary_layer_height_m for r in rows if r.boundary_layer_height_m is not None]
            hums = [r.humidity_pct for r in rows if r.humidity_pct is not None]
            temps = [r.temp_c for r in rows if r.temp_c is not None]

            stmt = pg_insert(WeatherDailySummary).values(
                area_id=area_id,
                summary_date=summary_date,
                avg_wind_speed_kmh=_avg(winds),
                dominant_wind_dir_deg=_circular_mean_deg(dirs),
                max_precip_prob_pct=max(pprobs) if pprobs else None,
                sum_precip_mm=round(sum(pmms), 2) if pmms else None,
                min_blh_m=min(blhs) if blhs else None,
                avg_blh_m=_avg(blhs),
                avg_humidity_pct=_avg(hums),
                avg_temp_c=_avg(temps),
            )
            stmt = stmt.on_conflict_do_update(
                constraint="uq_weather_daily_area_date",
                set_={
                    "avg_wind_speed_kmh": stmt.excluded.avg_wind_speed_kmh,
                    "dominant_wind_dir_deg": stmt.excluded.dominant_wind_dir_deg,
                    "max_precip_prob_pct": stmt.excluded.max_precip_prob_pct,
                    "sum_precip_mm": stmt.excluded.sum_precip_mm,
                    "min_blh_m": stmt.excluded.min_blh_m,
                    "avg_blh_m": stmt.excluded.avg_blh_m,
                    "avg_humidity_pct": stmt.excluded.avg_humidity_pct,
                    "avg_temp_c": stmt.excluded.avg_temp_c,
                },
            )
            db.execute(stmt)
            summaries_count += 1

        del_result = db.execute(
            delete(WeatherForecast).where(WeatherForecast.fetched_at < cutoff_utc)
        )
        deleted_count = int(del_result.rowcount or 0)

        run.finished_at = datetime.now(timezone.utc)
        run.status = "success"
        run.rows_written = summaries_count
        run.meta = {"deleted_raw_rows": deleted_count, "retention_days": retention_days}
        db.commit()
        return summaries_count, deleted_count
    except Exception as exc:
        db.rollback()
        run_fail = IngestionRun(
            source="weather_prune",
            started_at=started,
            finished_at=datetime.now(timezone.utc),
            status="failed",
            rows_written=0,
            error_message=f"{type(exc).__name__}: {exc}",
        )
        db.add(run_fail)
        db.commit()
        raise
