"""Coordinate initial backfill of historical PM2.5 readings (Air4Thai history -> OpenAQ v3 fallback)."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

import httpx
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.config import get_settings
from app.ingest.air4thai import fetch_air4thai_station_history
from app.ingest.http_client import build_ssl_verify
from app.ingest.openaq import backfill_openaq_pm25
from app.models import IngestionRun, PM25Reading, Station
from app.services.stations import station_cache

logger = logging.getLogger(__name__)


async def backfill_pm25_history(db: Session, days: int = 7) -> dict[str, object]:
    settings = get_settings()
    started = datetime.now(timezone.utc)
    end_date = started.astimezone(settings.tz).date()
    start_date = end_date - timedelta(days=max(1, min(30, days)))

    run = IngestionRun(source="air4thai_history", started_at=started, status="running", rows_written=0)
    db.add(run)
    db.commit()
    db.refresh(run)

    stations = (
        db.execute(
            select(Station).where(Station.source == "air4thai", Station.is_active.is_(True))
        )
        .scalars()
        .all()
    )
    verify = build_ssl_verify(settings.air4thai_verify_ssl, settings.air4thai_ca_bundle)
    written = 0
    failed_stations = 0
    anomalies_total = 0

    if stations:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(connect=10.0, read=20.0, write=10.0, pool=10.0),
            verify=verify,
            follow_redirects=True,
        ) as client:
            for st in stations:
                try:
                    rows, anom = await fetch_air4thai_station_history(client, st.station_code, start_date, end_date)
                    anomalies_total += anom
                    for r in rows:
                        stmt = pg_insert(PM25Reading).values(
                            station_id=st.id,
                            observed_at=r["observed_at"],
                            pm25=r["pm25"],
                            pm10=r["pm10"],
                            reading_type=r["reading_type"],
                            source="air4thai",
                            fetched_at=datetime.now(timezone.utc),
                        )
                        stmt = stmt.on_conflict_do_update(
                            constraint="uq_pm25_station_obs_src",
                            set_={
                                "pm25": stmt.excluded.pm25,
                                "pm10": stmt.excluded.pm10,
                                "fetched_at": stmt.excluded.fetched_at,
                            },
                        )
                        db.execute(stmt)
                        written += 1
                    db.commit()
                except Exception as exc:
                    db.rollback()
                    failed_stations += 1
                    logger.warning("Air4Thai history failed for %s: %s", st.station_code, type(exc).__name__)
    else:
        run.error_message = "ยังไม่มีสถานี Air4Thai ในระบบ กรุณารัน ingestion air4thai ก่อน"

    run_obj = db.get(IngestionRun, run.id)
    if run_obj:
        run_obj.finished_at = datetime.now(timezone.utc)
        run_obj.rows_written = written
        run_obj.meta = {
            "stations_total": len(stations),
            "stations_failed": failed_stations,
            "anomalies_dropped": anomalies_total,
            "days": days,
        }
        if not stations:
            run_obj.status = "skipped"
        elif failed_stations == 0:
            run_obj.status = "success"
        elif written > 0:
            run_obj.status = "partial"
        else:
            run_obj.status = "failed"
        db.commit()

    openaq_status = "not_needed"
    if written == 0:
        oaq_run = await backfill_openaq_pm25(db, days=days)
        openaq_status = oaq_run.status

    station_cache.invalidate()
    return {
        "air4thai_history_rows": written,
        "air4thai_failed_stations": failed_stations,
        "openaq_fallback_status": openaq_status,
    }
