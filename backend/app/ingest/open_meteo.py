"""Open-Meteo Forecast API and Air Quality API batch ingestion.

Stores 4 representative local hours per day (00:00, 06:00, 12:00, 18:00 Asia/Bangkok)
across forecast_days=4 (day 0..3) to fit comfortably within Supabase Free Tier (500 MB).
Air Quality PM2.5 forecast is stored strictly in pm25_forecast_compare for evaluation only.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.config import get_settings
from app.ingest.http_client import build_ssl_verify, request_with_retry
from app.ingest.validation import parse_optional_float
from app.models import Area, IngestionRun, WeatherForecast

logger = logging.getLogger(__name__)

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
HOURLY_VARS = (
    "wind_speed_10m,wind_direction_10m,precipitation_probability,precipitation,"
    "relative_humidity_2m,temperature_2m,pressure_msl,boundary_layer_height"
)
REPRESENTATIVE_LOCAL_HOURS = {0, 6, 12, 18}
BATCH_SIZE = 20


def _normalize_batch_response(data: Any) -> list[dict[str, Any]]:
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        return [data]
    return []


def parse_open_meteo_batch(
    areas: list[Area],
    forecast_payload: Any,
    aq_payload: Any | None,
    fetched_at_utc: datetime,
    rep_hours: set[int] = REPRESENTATIVE_LOCAL_HOURS,
) -> list[dict[str, Any]]:
    settings = get_settings()
    f_list = _normalize_batch_response(forecast_payload)
    aq_list = _normalize_batch_response(aq_payload) if aq_payload is not None else []
    rows: list[dict[str, Any]] = []

    for idx, area in enumerate(areas):
        if idx >= len(f_list):
            break
        f_hourly = f_list[idx].get("hourly") or {}
        times = f_hourly.get("time") or []

        # Map AQ forecast PM2.5 by local ISO timestamp string (comparison only!)
        aq_pm25_by_time: dict[str, float | None] = {}
        if idx < len(aq_list):
            aq_h = aq_list[idx].get("hourly") or {}
            aq_times = aq_h.get("time") or []
            aq_vals = aq_h.get("pm2_5") or []
            for ti, t_str in enumerate(aq_times):
                if ti < len(aq_vals):
                    aq_pm25_by_time[str(t_str)] = parse_optional_float(aq_vals[ti])

        def _get(arr_name: str, i: int) -> float | None:
            arr = f_hourly.get(arr_name) or []
            return parse_optional_float(arr[i]) if i < len(arr) else None

        for i, t_str in enumerate(times):
            try:
                local_dt = datetime.fromisoformat(str(t_str)).replace(tzinfo=settings.tz)
            except ValueError:
                continue
            if local_dt.hour not in rep_hours:
                continue
            rows.append(
                {
                    "area_id": area.id,
                    "lat": round(area.lat, 4),
                    "lon": round(area.lon, 4),
                    "fetched_at": fetched_at_utc,
                    "forecast_for": local_dt.astimezone(timezone.utc),
                    "wind_speed_kmh": _get("wind_speed_10m", i),
                    "wind_dir_deg": _get("wind_direction_10m", i),
                    "precip_prob_pct": _get("precipitation_probability", i),
                    "precip_mm": _get("precipitation", i),
                    "humidity_pct": _get("relative_humidity_2m", i),
                    "temp_c": _get("temperature_2m", i),
                    "pressure_hpa": _get("pressure_msl", i),
                    "boundary_layer_height_m": _get("boundary_layer_height", i),
                    "pm25_forecast_compare": aq_pm25_by_time.get(str(t_str)),
                    "source": "open_meteo",
                }
            )
    return rows


async def ingest_open_meteo_provinces(db: Session, client: httpx.AsyncClient | None = None) -> IngestionRun:
    settings = get_settings()
    started = datetime.now(timezone.utc)
    fetched_at = started.replace(minute=0 if started.minute < 30 else 30, second=0, microsecond=0)
    run = IngestionRun(source="open_meteo", started_at=started, status="running", rows_written=0)
    db.add(run)
    db.commit()
    db.refresh(run)

    owns_client = client is None
    verify = build_ssl_verify(True, "")
    try:
        provinces = db.execute(select(Area).where(Area.level == "province").order_by(Area.code)).scalars().all()
        if not provinces:
            run.finished_at = datetime.now(timezone.utc)
            run.status = "skipped"
            run.error_message = "ยังไม่มีข้อมูลจังหวัดในตาราง areas กรุณารัน python -m app.cli seed ก่อน"
            db.commit()
            return run

        if owns_client:
            client = httpx.AsyncClient(
                timeout=httpx.Timeout(connect=10.0, read=30.0, write=10.0, pool=10.0),
                verify=verify,
            )
        assert client is not None

        total_written = 0
        aq_warnings = 0
        for start in range(0, len(provinces), BATCH_SIZE):
            batch = provinces[start : start + BATCH_SIZE]
            lats = ",".join(f"{a.lat:.4f}" for a in batch)
            lons = ",".join(f"{a.lon:.4f}" for a in batch)

            f_resp = await request_with_retry(
                client,
                "GET",
                FORECAST_URL,
                params={
                    "latitude": lats,
                    "longitude": lons,
                    "hourly": HOURLY_VARS,
                    "wind_speed_unit": "kmh",
                    "timezone": settings.timezone,
                    "forecast_days": 4,
                },
            )
            f_data = f_resp.json()

            aq_data: Any | None = None
            try:
                aq_resp = await request_with_retry(
                    client,
                    "GET",
                    AIR_QUALITY_URL,
                    params={
                        "latitude": lats,
                        "longitude": lons,
                        "hourly": "pm2_5,pm10",
                        "timezone": settings.timezone,
                        "forecast_days": 4,
                    },
                    max_retries=2,
                )
                aq_data = aq_resp.json()
            except Exception as exc:
                aq_warnings += 1
                logger.warning("Open-Meteo AQ batch failed (continuing with weather only): %s", type(exc).__name__)

            rows = parse_open_meteo_batch(batch, f_data, aq_data, fetched_at_utc=fetched_at)
            for row in rows:
                stmt = pg_insert(WeatherForecast).values(**row)
                stmt = stmt.on_conflict_do_update(
                    constraint="uq_weather_point_fetch_for_src",
                    set_={
                        "wind_speed_kmh": stmt.excluded.wind_speed_kmh,
                        "wind_dir_deg": stmt.excluded.wind_dir_deg,
                        "precip_prob_pct": stmt.excluded.precip_prob_pct,
                        "precip_mm": stmt.excluded.precip_mm,
                        "humidity_pct": stmt.excluded.humidity_pct,
                        "temp_c": stmt.excluded.temp_c,
                        "pressure_hpa": stmt.excluded.pressure_hpa,
                        "boundary_layer_height_m": stmt.excluded.boundary_layer_height_m,
                        "pm25_forecast_compare": stmt.excluded.pm25_forecast_compare,
                    },
                )
                db.execute(stmt)
                total_written += 1
            db.commit()

        run.finished_at = datetime.now(timezone.utc)
        run.status = "success" if aq_warnings == 0 else "partial"
        run.rows_written = total_written
        run.meta = {"provinces": len(provinces), "aq_batches_failed": aq_warnings}
        db.commit()
        return run
    except Exception as exc:
        db.rollback()
        err = f"{type(exc).__name__}: {exc}"
        logger.warning("Open-Meteo ingest failed: %s", err)
        run_obj = db.get(IngestionRun, run.id)
        if run_obj:
            run_obj.finished_at = datetime.now(timezone.utc)
            run_obj.status = "failed"
            run_obj.error_message = err[:2000]
            db.commit()
            return run_obj
        raise
    finally:
        if owns_client and client is not None:
            await client.aclose()
