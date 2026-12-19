"""Admin-only monitoring, raw data inspection, safe CSV export, and evaluation endpoints."""

from __future__ import annotations

import csv
import io
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from typing import Any, Iterator

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, func, select, text
from sqlalchemy.orm import Session

from app.auth import require_admin
from app.config import get_settings, load_risk_config
from app.db import get_db
from app.exceptions import AppError
from app.models import (
    Hotspot,
    IngestionRun,
    PM25Reading,
    RiskScore,
    Station,
    User,
    WeatherForecast,
)
from app.services.evaluation import ActualDayRecord, PredictionRecord, evaluate_predictions

router = APIRouter(prefix="/api/admin", tags=["admin"])

EXPORT_ALLOWLIST = {"pm25_readings", "risk_scores"}
_CSV_DANGEROUS_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _sanitize_csv_cell(value: Any) -> Any:
    if value is None:
        return ""
    if isinstance(value, str) and value.startswith(_CSV_DANGEROUS_PREFIXES):
        return f"'{value}"
    return value


@router.get("/stats")
def admin_stats(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    settings = get_settings()
    fresh_cutoff = datetime.now(timezone.utc) - timedelta(hours=settings.station_max_age_hours)

    stations_total = db.execute(select(func.count(Station.id))).scalar_one()
    stations_active = db.execute(select(func.count(Station.id)).where(Station.is_active.is_(True))).scalar_one()
    stations_fresh = db.execute(
        select(func.count(Station.id)).where(
            Station.is_active.is_(True), Station.last_observed_at >= fresh_cutoff
        )
    ).scalar_one()

    readings_count = db.execute(select(func.count(PM25Reading.id))).scalar_one()
    weather_count = db.execute(select(func.count(WeatherForecast.id))).scalar_one()
    hotspots_count = db.execute(select(func.count(Hotspot.id))).scalar_one()
    risk_count = db.execute(select(func.count(RiskScore.id))).scalar_one()
    users_count = db.execute(select(func.count(User.id))).scalar_one()

    db_size_bytes: int | None = None
    try:
        db_size_bytes = int(db.execute(text("SELECT pg_database_size(current_database())")).scalar_one())
    except Exception:
        db_size_bytes = None

    return {
        "stations": {
            "total": int(stations_total),
            "active": int(stations_active),
            "fresh_6h": int(stations_fresh),
        },
        "counts": {
            "pm25_readings": int(readings_count),
            "weather_forecasts": int(weather_count),
            "hotspots": int(hotspots_count),
            "risk_scores": int(risk_count),
            "users": int(users_count),
        },
        "db_size_bytes": db_size_bytes,
        "free_tier_limit_bytes": 500 * 1024 * 1024,
    }


@router.get("/ingestion-runs")
def admin_ingestion_runs(
    source: str | None = Query(default=None),
    status: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    stmt = select(IngestionRun).order_by(desc(IngestionRun.started_at)).limit(limit)
    if source:
        stmt = stmt.where(IngestionRun.source == source)
    if status:
        stmt = stmt.where(IngestionRun.status == status)
    rows = db.execute(stmt).scalars().all()
    return [
        {
            "id": r.id,
            "source": r.source,
            "started_at": r.started_at.isoformat(),
            "finished_at": r.finished_at.isoformat() if r.finished_at else None,
            "status": r.status,
            "rows_written": r.rows_written,
            "rows_skipped": r.rows_skipped,
            "error_message": r.error_message,
            "meta": r.meta,
        }
        for r in rows
    ]


@router.get("/readings")
def admin_readings(
    station_id: int | None = Query(default=None),
    from_date: date | None = Query(default=None, alias="from"),
    to_date: date | None = Query(default=None, alias="to"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(PM25Reading, Station.station_code, Station.name_th).join(
        Station, Station.id == PM25Reading.station_id
    )
    count_stmt = select(func.count(PM25Reading.id))

    if station_id is not None:
        stmt = stmt.where(PM25Reading.station_id == station_id)
        count_stmt = count_stmt.where(PM25Reading.station_id == station_id)
    if from_date is not None:
        dt_from = datetime(from_date.year, from_date.month, from_date.day, tzinfo=timezone.utc)
        stmt = stmt.where(PM25Reading.observed_at >= dt_from)
        count_stmt = count_stmt.where(PM25Reading.observed_at >= dt_from)
    if to_date is not None:
        dt_to = datetime(to_date.year, to_date.month, to_date.day, 23, 59, 59, tzinfo=timezone.utc)
        stmt = stmt.where(PM25Reading.observed_at <= dt_to)
        count_stmt = count_stmt.where(PM25Reading.observed_at <= dt_to)

    total = int(db.execute(count_stmt).scalar_one())
    rows = db.execute(
        stmt.order_by(desc(PM25Reading.observed_at)).offset((page - 1) * page_size).limit(page_size)
    ).all()

    items = [
        {
            "id": rd.id,
            "station_id": rd.station_id,
            "station_code": code,
            "station_name": name,
            "observed_at": rd.observed_at.isoformat(),
            "pm25": rd.pm25,
            "pm10": rd.pm10,
            "aqi": rd.aqi,
            "reading_type": rd.reading_type,
            "source": rd.source,
        }
        for rd, code, name in rows
    ]
    return {"items": items, "total": total, "page": page, "page_size": page_size}


@router.get("/export/{table}.csv")
def export_csv(
    table: str,
    from_date: date | None = Query(default=None, alias="from"),
    to_date: date | None = Query(default=None, alias="to"),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    if table not in EXPORT_ALLOWLIST:
        raise AppError(404, "NOT_FOUND", "ไม่พบตารางที่อนุญาตให้ส่งออก (รองรับ pm25_readings และ risk_scores)")

    def _stream() -> Iterator[bytes]:
        buf = io.StringIO()
        writer = csv.writer(buf)
        yield "\ufeff".encode("utf-8")  # UTF-8 BOM for Thai Excel compatibility

        if table == "pm25_readings":
            writer.writerow(["id", "station_id", "station_code", "observed_at", "pm25", "pm10", "aqi", "reading_type", "source"])
            yield buf.getvalue().encode("utf-8")
            buf.seek(0)
            buf.truncate(0)

            stmt = select(PM25Reading, Station.station_code).join(Station, Station.id == PM25Reading.station_id)
            if from_date:
                stmt = stmt.where(PM25Reading.observed_at >= datetime(from_date.year, from_date.month, from_date.day, tzinfo=timezone.utc))
            if to_date:
                stmt = stmt.where(PM25Reading.observed_at <= datetime(to_date.year, to_date.month, to_date.day, 23, 59, 59, tzinfo=timezone.utc))
            for rd, code in db.execute(stmt.order_by(desc(PM25Reading.observed_at)).limit(50000)).all():
                writer.writerow([
                    rd.id,
                    rd.station_id,
                    _sanitize_csv_cell(code),
                    rd.observed_at.isoformat(),
                    rd.pm25 if rd.pm25 is not None else "",
                    rd.pm10 if rd.pm10 is not None else "",
                    rd.aqi if rd.aqi is not None else "",
                    _sanitize_csv_cell(rd.reading_type),
                    _sanitize_csv_cell(rd.source),
                ])
                yield buf.getvalue().encode("utf-8")
                buf.seek(0)
                buf.truncate(0)
        else:
            writer.writerow(["id", "area_id", "lat_rounded", "lon_rounded", "computed_at", "target_date", "horizon_days", "score", "level_key", "confidence_pct", "config_version", "model_version"])
            yield buf.getvalue().encode("utf-8")
            buf.seek(0)
            buf.truncate(0)

            stmt = select(RiskScore)
            if from_date:
                stmt = stmt.where(RiskScore.target_date >= from_date)
            if to_date:
                stmt = stmt.where(RiskScore.target_date <= to_date)
            for rs in db.execute(stmt.order_by(desc(RiskScore.target_date)).limit(50000)).scalars().all():
                writer.writerow([
                    rs.id,
                    rs.area_id if rs.area_id is not None else "",
                    rs.lat_rounded,
                    rs.lon_rounded,
                    rs.computed_at.isoformat(),
                    rs.target_date.isoformat(),
                    rs.horizon_days,
                    rs.score,
                    _sanitize_csv_cell(rs.level_key),
                    rs.confidence_pct,
                    _sanitize_csv_cell(rs.config_version),
                    _sanitize_csv_cell(rs.model_version),
                ])
                yield buf.getvalue().encode("utf-8")
                buf.seek(0)
                buf.truncate(0)

    filename = f"{table}.csv"
    return StreamingResponse(
        _stream(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/evaluation")
def admin_evaluation(
    from_date: date | None = Query(default=None, alias="from"),
    to_date: date | None = Query(default=None, alias="to"),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    settings = get_settings()
    rc = load_risk_config()
    eval_cfg = rc["evaluation"]

    p_stmt = select(RiskScore).where(RiskScore.area_id.is_not(None), RiskScore.horizon_days.in_([1, 2, 3]))
    if from_date:
        p_stmt = p_stmt.where(RiskScore.target_date >= from_date)
    if to_date:
        p_stmt = p_stmt.where(RiskScore.target_date <= to_date)
    pred_rows = db.execute(p_stmt).scalars().all()

    predictions = [
        PredictionRecord(
            area_id=int(r.area_id),  # type: ignore[arg-type]
            target_date=r.target_date,
            horizon_days=int(r.horizon_days),
            score=float(r.score),
            computed_at=r.computed_at,
        )
        for r in pred_rows
    ]

    # Build actual daily area averages (area_id, thai_date) -> avg of station hourly readings
    rd_stmt = (
        select(Station.area_id, PM25Reading.observed_at, PM25Reading.pm25)
        .join(Station, Station.id == PM25Reading.station_id)
        .where(Station.area_id.is_not(None), PM25Reading.pm25.is_not(None))
    )
    if from_date:
        rd_stmt = rd_stmt.where(
            PM25Reading.observed_at >= datetime(from_date.year, from_date.month, from_date.day, tzinfo=timezone.utc) - timedelta(days=5)
        )
    buckets: dict[tuple[int, date], dict[int, list[float]]] = defaultdict(lambda: defaultdict(list))
    for area_id, obs_at, pm25 in db.execute(rd_stmt).all():
        obs = obs_at if obs_at.tzinfo else obs_at.replace(tzinfo=timezone.utc)
        local_dt = obs.astimezone(settings.tz)
        buckets[(int(area_id), local_dt.date())][local_dt.hour].append(float(pm25))

    actuals = [
        ActualDayRecord(
            area_id=area_id,
            day=day,
            avg_pm25=sum(sum(vs) / len(vs) for vs in hrs.values()) / len(hrs) if hrs else None,
            hours_available=len(hrs),
        )
        for (area_id, day), hrs in buckets.items()
    ]

    return evaluate_predictions(
        predictions=predictions,
        actuals=actuals,
        tz=settings.tz,
        pm25_exceedance_gt=float(eval_cfg["pm25_exceedance_gt"]),
        risk_threshold_gte=float(eval_cfg["risk_threshold_gte"]),
        min_daily_hours=settings.min_daily_hours,
        min_samples_reliable=int(eval_cfg["min_samples_reliable"]),
    )
