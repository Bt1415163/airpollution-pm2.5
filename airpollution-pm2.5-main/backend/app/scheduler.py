"""APScheduler jobs (single-process AsyncIOScheduler in Asia/Bangkok)."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.config import get_settings, load_risk_config
from app.db import session_scope
from app.ingest.air4thai import ingest_air4thai_latest
from app.ingest.firms import ingest_firms_hotspots
from app.ingest.open_meteo import ingest_open_meteo_provinces
from app.models import Area, Hotspot, IngestionRun, RiskScore, WeatherForecast
from app.services.hotspots import HotspotPoint, count_upwind_hotspots
from app.services.pm25_daily import thai_day_bounds_utc
from app.services.risk import compute_risk_score
from app.services.stations import find_nearest_fresh_station, load_active_stations
from app.services.weather_retention import prune_old_weather_forecasts

logger = logging.getLogger(__name__)

_scheduler: AsyncIOScheduler | None = None


def _get_latest_weather_for_day(db: Session, area_id: int, target_date, tz) -> WeatherForecast | None:
    start_utc, end_utc = thai_day_bounds_utc(target_date, tz)
    stmt = (
        select(WeatherForecast)
        .where(
            WeatherForecast.area_id == area_id,
            WeatherForecast.forecast_for >= start_utc,
            WeatherForecast.forecast_for < end_utc,
        )
        .order_by(desc(WeatherForecast.fetched_at), WeatherForecast.forecast_for)
        .limit(1)
    )
    return db.execute(stmt).scalar_one_or_none()


def compute_daily_risk_for_all_provinces(db: Session, now_utc: datetime | None = None) -> IngestionRun:
    settings = get_settings()
    rc = load_risk_config()
    hs_rules = rc["hotspot_rules"]
    started = now_utc or datetime.now(timezone.utc)
    today_th = started.astimezone(settings.tz).date()

    run = IngestionRun(source="risk_compute", started_at=started, status="running", rows_written=0)
    db.add(run)
    db.commit()
    db.refresh(run)

    try:
        provinces = db.execute(select(Area).where(Area.level == "province").order_by(Area.code)).scalars().all()
        stations = load_active_stations(db)
        cutoff = started - timedelta(hours=int(hs_rules["lookback_hours_forecast"]))
        hs_rows = db.execute(select(Hotspot).where(Hotspot.acquired_at >= cutoff)).scalars().all()
        hs_points = [
            HotspotPoint(lat=h.lat, lon=h.lon, acquired_at=h.acquired_at, confidence=h.confidence)
            for h in hs_rows
        ]

        written = 0
        for prov in provinces:
            nearest = find_nearest_fresh_station(
                stations,
                prov.lat,
                prov.lon,
                max_radius_km=settings.station_max_radius_km,
                max_age_hours=settings.station_max_age_hours,
                now_utc=started,
            )
            pm25_val = nearest[0].latest_pm25 if nearest else None

            for h in range(0, settings.max_forecast_days + 1):
                t_date = today_th + timedelta(days=h)
                wx = _get_latest_weather_for_day(db, prov.id, t_date, settings.tz)
                lookback = int(hs_rules["lookback_hours_today"] if h == 0 else hs_rules["lookback_hours_forecast"])
                hs_count, used_calm = count_upwind_hotspots(
                    hs_points,
                    prov.lat,
                    prov.lon,
                    wind_from_deg=wx.wind_dir_deg if wx else None,
                    wind_speed_kmh=wx.wind_speed_kmh if wx else None,
                    now_utc=started,
                    lookback_hours=lookback,
                    radius_km=float(hs_rules["radius_km"]),
                    half_width_deg=float(hs_rules["angle_half_width_deg"]),
                    calm_wind_threshold_kmh=float(hs_rules["calm_wind_threshold_kmh"]),
                    calm_wind_radius_km=float(hs_rules["calm_wind_radius_km"]),
                    allowed_confidences=tuple(hs_rules["allowed_confidences"]),
                )
                item = compute_risk_score(
                    pm25=pm25_val,
                    wind_speed_kmh=wx.wind_speed_kmh if wx else None,
                    precip_prob_pct=wx.precip_prob_pct if wx else None,
                    hotspot_count=hs_count if hs_points else 0,
                    month=t_date.month,
                    boundary_layer_height_m=wx.boundary_layer_height_m if wx else None,
                    target_date=t_date,
                    horizon_days=h,
                    used_calm_hotspot=used_calm,
                    province_code=prov.code,
                    local_hour=started.astimezone(settings.tz).hour if h == 0 else 12,
                    cfg=rc,
                )
                db.add(
                    RiskScore(
                        area_id=prov.id,
                        lat_rounded=round(prov.lat, 2),
                        lon_rounded=round(prov.lon, 2),
                        computed_at=started,
                        target_date=t_date,
                        horizon_days=h,
                        score=item.score,
                        level_key=item.level_key,
                        confidence_pct=item.confidence_pct,
                        breakdown=item.breakdown,
                        causes=[c.model_dump() for c in item.causes],
                        config_version=rc["config_version"],
                        model_version=rc["model_version"],
                    )
                )
                written += 1
        db.commit()

        run_obj = db.get(IngestionRun, run.id)
        if run_obj:
            run_obj.finished_at = datetime.now(timezone.utc)
            run_obj.status = "success"
            run_obj.rows_written = written
            db.commit()
            return run_obj
        return run
    except Exception as exc:
        db.rollback()
        run_obj = db.get(IngestionRun, run.id)
        if run_obj:
            run_obj.finished_at = datetime.now(timezone.utc)
            run_obj.status = "failed"
            run_obj.error_message = f"{type(exc).__name__}: {exc}"[:2000]
            db.commit()
            return run_obj
        raise


async def _job_air4thai() -> None:
    logger.info("Scheduled job start: ingest_air4thai")
    with session_scope() as db:
        await ingest_air4thai_latest(db)


async def _job_open_meteo() -> None:
    logger.info("Scheduled job start: ingest_open_meteo")
    with session_scope() as db:
        await ingest_open_meteo_provinces(db)


async def _job_firms() -> None:
    logger.info("Scheduled job start: ingest_firms")
    with session_scope() as db:
        await ingest_firms_hotspots(db, day_range=2)


def _job_compute_risk() -> None:
    logger.info("Scheduled job start: compute_daily_risk")
    with session_scope() as db:
        compute_daily_risk_for_all_provinces(db)


def _job_prune_weather() -> None:
    settings = get_settings()
    logger.info("Scheduled job start: prune_weather")
    with session_scope() as db:
        prune_old_weather_forecasts(db, retention_days=settings.weather_retention_days, tz=settings.tz)


def start_scheduler() -> AsyncIOScheduler | None:
    global _scheduler
    settings = get_settings()
    if not settings.enable_scheduler:
        logger.info("APScheduler disabled via ENABLE_SCHEDULER=false")
        return None
    if _scheduler is not None and _scheduler.running:
        return _scheduler

    tz = settings.tz
    sched = AsyncIOScheduler(timezone=tz)
    common = {"max_instances": 1, "coalesce": True, "misfire_grace_time": 300, "replace_existing": True}

    sched.add_job(_job_air4thai, CronTrigger(minute=5, timezone=tz), id="ingest_air4thai", **common)
    sched.add_job(_job_open_meteo, CronTrigger(hour="0,6,12,18", minute=30, timezone=tz), id="ingest_open_meteo", **common)
    sched.add_job(_job_firms, CronTrigger(hour="1,4,7,10,13,16,19,22", minute=15, timezone=tz), id="ingest_firms", **common)
    sched.add_job(_job_compute_risk, CronTrigger(hour=0, minute=15, timezone=tz), id="compute_daily_risk", **common)
    sched.add_job(_job_prune_weather, CronTrigger(hour=3, minute=30, timezone=tz), id="prune_weather", **common)

    sched.start()
    _scheduler = sched
    logger.info("APScheduler started with 5 jobs (timezone=%s)", settings.timezone)
    return sched


def stop_scheduler() -> None:
    global _scheduler
    if _scheduler is not None and _scheduler.running:
        _scheduler.shutdown(wait=False)
        logger.info("APScheduler stopped")
    _scheduler = None
