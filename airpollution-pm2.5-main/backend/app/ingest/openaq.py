"""OpenAQ v3 API fallback ingestion for historical PM2.5 data (optional, requires OPENAQ_API_KEY)."""

from __future__ import annotations

import logging
from datetime import date, datetime, time, timedelta, timezone
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.config import get_settings
from app.ingest.http_client import build_ssl_verify, request_with_retry
from app.ingest.validation import is_valid_coord, parse_optional_float, parse_pollutant_value
from app.models import IngestionRun, PM25Reading, Station

logger = logging.getLogger(__name__)

OPENAQ_BASE = "https://api.openaq.org/v3"
THAILAND_BBOX = "97.0,5.0,106.0,21.0"


def _headers(api_key: str) -> dict[str, str]:
    return {"X-API-Key": api_key.strip(), "Accept": "application/json"}


def parse_openaq_locations(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Extract monitoring locations that expose a pm25 sensor id."""
    out: list[dict[str, Any]] = []
    for loc in payload.get("results", []):
        coords = loc.get("coordinates") or {}
        lat = parse_optional_float(coords.get("latitude"))
        lon = parse_optional_float(coords.get("longitude"))
        if not is_valid_coord(lat, lon):
            continue
        pm25_sensor_id: int | None = None
        for sensor in loc.get("sensors", []):
            param = sensor.get("parameter") or {}
            if str(param.get("name", "")).lower() == "pm25":
                pm25_sensor_id = int(sensor["id"])
                break
        if pm25_sensor_id is None:
            continue
        out.append(
            {
                "location_id": str(loc.get("id")),
                "name": str(loc.get("name") or f"OpenAQ {loc.get('id')}").strip(),
                "lat": float(lat),  # type: ignore[arg-type]
                "lon": float(lon),  # type: ignore[arg-type]
                "sensor_id": pm25_sensor_id,
            }
        )
    return out


def parse_openaq_hourly_measurements(payload: dict[str, Any]) -> tuple[list[dict[str, Any]], int]:
    """Parse /v3/sensors/{id}/measurements/hourly results into normalized readings."""
    rows: list[dict[str, Any]] = []
    anomalies = 0
    for item in payload.get("results", []):
        period = item.get("period") or {}
        dt_from = (period.get("datetimeFrom") or {}).get("utc")
        if not dt_from:
            continue
        try:
            obs_utc = datetime.fromisoformat(str(dt_from).replace("Z", "+00:00")).astimezone(timezone.utc)
        except ValueError:
            continue
        val, reason = parse_pollutant_value(item.get("value"))
        if reason == "out_of_range":
            anomalies += 1
            continue
        if val is None:
            continue
        rows.append(
            {
                "observed_at": obs_utc,
                "pm25": val,
                "reading_type": "hourly",
            }
        )
    return rows, anomalies


async def backfill_openaq_pm25(
    db: Session,
    days: int = 7,
    max_locations: int = 20,
    client: httpx.AsyncClient | None = None,
) -> IngestionRun:
    settings = get_settings()
    started = datetime.now(timezone.utc)
    if not settings.openaq_api_key.strip():
        run = IngestionRun(
            source="openaq",
            started_at=started,
            finished_at=started,
            status="skipped",
            rows_written=0,
            error_message="ยังไม่ได้ตั้งค่า OPENAQ_API_KEY ในไฟล์ .env (ข้าม fallback OpenAQ v3)",
        )
        db.add(run)
        db.commit()
        return run

    run = IngestionRun(source="openaq", started_at=started, status="running", rows_written=0)
    db.add(run)
    db.commit()
    db.refresh(run)

    owns_client = client is None
    headers = _headers(settings.openaq_api_key)
    dt_to = datetime.now(timezone.utc)
    dt_from = dt_to - timedelta(days=max(1, min(30, days)))

    try:
        if owns_client:
            client = httpx.AsyncClient(
                timeout=httpx.Timeout(connect=10.0, read=25.0, write=10.0, pool=10.0),
                verify=build_ssl_verify(True, ""),
            )
        assert client is not None

        loc_resp = await request_with_retry(
            client,
            "GET",
            f"{OPENAQ_BASE}/locations",
            params={"bbox": THAILAND_BBOX, "parameters_id": 2, "limit": max_locations},
            headers=headers,
        )
        locations = parse_openaq_locations(loc_resp.json())
        written = 0
        anomalies_total = 0

        for loc in locations:
            st_stmt = pg_insert(Station).values(
                station_code=f"oaq_{loc['location_id']}",
                name_th=loc["name"],
                name_en=loc["name"],
                lat=loc["lat"],
                lon=loc["lon"],
                province_name="",
                source="openaq",
                external_meta={"openaq_location_id": loc["location_id"], "pm25_sensor_id": loc["sensor_id"]},
                is_active=True,
            )
            st_stmt = st_stmt.on_conflict_do_update(
                constraint="uq_stations_source_code",
                set_={
                    "name_th": st_stmt.excluded.name_th,
                    "lat": st_stmt.excluded.lat,
                    "lon": st_stmt.excluded.lon,
                    "external_meta": st_stmt.excluded.external_meta,
                    "updated_at": datetime.now(timezone.utc),
                },
            ).returning(Station.id)
            station_id = int(db.execute(st_stmt).scalar_one())

            m_resp = await request_with_retry(
                client,
                "GET",
                f"{OPENAQ_BASE}/sensors/{loc['sensor_id']}/measurements/hourly",
                params={
                    "datetime_from": dt_from.strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "datetime_to": dt_to.strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "limit": 200,
                },
                headers=headers,
                max_retries=2,
            )
            parsed, anom = parse_openaq_hourly_measurements(m_resp.json())
            anomalies_total += anom
            for r in parsed:
                rd_stmt = pg_insert(PM25Reading).values(
                    station_id=station_id,
                    observed_at=r["observed_at"],
                    pm25=r["pm25"],
                    reading_type=r["reading_type"],
                    source="openaq",
                    fetched_at=datetime.now(timezone.utc),
                )
                rd_stmt = rd_stmt.on_conflict_do_update(
                    constraint="uq_pm25_station_obs_src",
                    set_={"pm25": rd_stmt.excluded.pm25, "fetched_at": rd_stmt.excluded.fetched_at},
                )
                db.execute(rd_stmt)
                written += 1
            db.commit()

        run_obj = db.get(IngestionRun, run.id)
        if run_obj:
            run_obj.finished_at = datetime.now(timezone.utc)
            run_obj.status = "success" if anomalies_total == 0 else "partial"
            run_obj.rows_written = written
            run_obj.meta = {"locations": len(locations), "anomalies_dropped": anomalies_total}
            db.commit()
            return run_obj
        return run
    except Exception as exc:
        db.rollback()
        err = f"{type(exc).__name__}"
        logger.warning("OpenAQ v3 backfill failed: %s", err)
        run_obj = db.get(IngestionRun, run.id)
        if run_obj:
            run_obj.finished_at = datetime.now(timezone.utc)
            run_obj.status = "failed"
            run_obj.error_message = f"OpenAQ v3 error: {err}"
            db.commit()
            return run_obj
        raise
    finally:
        if owns_client and client is not None:
            await client.aclose()
