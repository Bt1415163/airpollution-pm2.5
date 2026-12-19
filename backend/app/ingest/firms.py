"""NASA FIRMS VIIRS Near Real-Time hotspot CSV ingestion."""

from __future__ import annotations

import csv
import io
import logging
from datetime import datetime, timezone
from typing import Any

import httpx
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.config import get_settings
from app.ingest.http_client import build_ssl_verify, request_with_retry
from app.ingest.validation import is_valid_coord, parse_firms_utc_datetime, parse_optional_float
from app.models import Hotspot, IngestionRun

logger = logging.getLogger(__name__)

FIRMS_AREA_CSV_BASE = "https://firms.modaps.eosdis.nasa.gov/api/area/csv"


def parse_firms_csv(csv_text: str, source_name: str) -> tuple[list[dict[str, Any]], int]:
    rows: list[dict[str, Any]] = []
    skipped = 0
    if not csv_text or not csv_text.strip():
        return rows, skipped
    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    for rec in reader:
        try:
            lat = parse_optional_float(rec.get("latitude"))
            lon = parse_optional_float(rec.get("longitude"))
            if not is_valid_coord(lat, lon):
                skipped += 1
                continue
            acq_date, acq_time, acquired_at = parse_firms_utc_datetime(
                rec.get("acq_date", ""), rec.get("acq_time", "")
            )
            conf = str(rec.get("confidence") or "n").strip().lower()[:10]
            sat = str(rec.get("satellite") or source_name).strip()[:16]
            inst = str(rec.get("instrument") or "VIIRS").strip()[:16]
            frp = parse_optional_float(rec.get("frp"))
            rows.append(
                {
                    "acq_date": acq_date,
                    "acq_time": acq_time,
                    "acquired_at": acquired_at,
                    "lat": round(float(lat), 5),  # type: ignore[arg-type]
                    "lon": round(float(lon), 5),  # type: ignore[arg-type]
                    "confidence": conf,
                    "frp": frp,
                    "satellite": sat,
                    "instrument": inst,
                    "source": source_name,
                }
            )
        except Exception:
            skipped += 1
    return rows, skipped


async def ingest_firms_hotspots(
    db: Session,
    day_range: int = 2,
    client: httpx.AsyncClient | None = None,
) -> IngestionRun:
    settings = get_settings()
    started = datetime.now(timezone.utc)
    if not settings.nasa_firms_map_key.strip():
        run = IngestionRun(
            source="firms",
            started_at=started,
            finished_at=started,
            status="skipped",
            rows_written=0,
            error_message="ยังไม่ได้ตั้งค่า NASA_FIRMS_MAP_KEY ในไฟล์ .env",
        )
        db.add(run)
        db.commit()
        return run

    run = IngestionRun(source="firms", started_at=started, status="running", rows_written=0)
    db.add(run)
    db.commit()
    db.refresh(run)

    owns_client = client is None
    clamped_days = max(1, min(5, day_range))
    try:
        if owns_client:
            client = httpx.AsyncClient(
                timeout=httpx.Timeout(connect=10.0, read=30.0, write=10.0, pool=10.0),
                verify=build_ssl_verify(True, ""),
            )
        assert client is not None

        total_written = 0
        total_skipped = 0
        errors: list[str] = []
        for src in settings.firms_source_list:
            url = f"{FIRMS_AREA_CSV_BASE}/{settings.nasa_firms_map_key.strip()}/{src}/{settings.nasa_firms_bbox.strip()}/{clamped_days}"
            try:
                resp = await request_with_retry(client, "GET", url)
                parsed, skipped = parse_firms_csv(resp.text, source_name=src)
                total_skipped += skipped
                for item in parsed:
                    stmt = pg_insert(Hotspot).values(**item)
                    stmt = stmt.on_conflict_do_update(
                        constraint="uq_hotspots_acq_point_sat",
                        set_={
                            "confidence": stmt.excluded.confidence,
                            "frp": stmt.excluded.frp,
                            "acquired_at": stmt.excluded.acquired_at,
                        },
                    )
                    db.execute(stmt)
                    total_written += 1
                db.commit()
            except Exception as exc:
                db.rollback()
                # Never include full URL (contains MAP_KEY) in error messages!
                errors.append(f"{src}: {type(exc).__name__}")
                logger.warning("FIRMS fetch failed for %s: %s", src, type(exc).__name__)

        run_obj = db.get(IngestionRun, run.id)
        if run_obj:
            run_obj.finished_at = datetime.now(timezone.utc)
            run_obj.rows_written = total_written
            run_obj.rows_skipped = total_skipped
            if not errors:
                run_obj.status = "success"
            elif total_written > 0:
                run_obj.status = "partial"
                run_obj.error_message = "; ".join(errors)
            else:
                run_obj.status = "failed"
                run_obj.error_message = "; ".join(errors)
            db.commit()
            return run_obj
        return run
    finally:
        if owns_client and client is not None:
            await client.aclose()
