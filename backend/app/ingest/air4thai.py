"""Air4Thai (Pollution Control Department) station, latest reading, and history ingestion.

Verified real-time endpoint:
    https://air4thai.pcd.go.th/services/getNewAQI_JSON.php

# TODO: ตรวจสอบกับผลจริง 1 ครั้ง (เมื่อ TLS intermediate CA พร้อม) ว่า:
# 1) AQILast.PM25.value เป็นค่ารายชั่วโมงหรือค่าเฉลี่ยเคลื่อนที่ 24 ชม.
# 2) https://air4thai.pcd.go.th/webV2/history/api/data.php ยังเปิดใช้งานและส่ง JSON ฟิลด์ใดบ้าง
#    (ปัจจุบันเก็บ reading_type="unknown" ไว้จนกว่าจะยืนยันกับข้อมูลจริง)
"""

from __future__ import annotations

import logging
import re
from datetime import date, datetime, timezone
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.config import get_settings, load_province_aliases
from app.ingest.http_client import build_ssl_verify, request_with_retry
from app.ingest.validation import (
    is_valid_coord,
    parse_optional_float,
    parse_optional_int,
    parse_pollutant_value,
    parse_thai_datetime_to_utc,
)
from app.models import Area, IngestionRun, PM25Reading, Station
from app.services.stations import station_cache

logger = logging.getLogger(__name__)

AIR4THAI_LATEST_URL = "https://air4thai.pcd.go.th/services/getNewAQI_JSON.php"
AIR4THAI_HISTORY_URL = "https://air4thai.pcd.go.th/webV2/history/api/data.php"


def _normalize_province_text(text: str) -> str:
    t = (text or "").strip().lower()
    t = re.sub(r"^(จังหวัด|จ\.)\s*", "", t)
    t = re.sub(r"\s+", " ", t)
    return t


def _extract_province_name(area_th: str) -> str:
    if not area_th:
        return ""
    tokens = [tok.strip() for tok in area_th.replace(",", " ").split() if tok.strip()]
    for tok in reversed(tokens):
        if tok.startswith("จ."):
            return tok[2:].strip()
        if "กรุงเทพ" in tok or tok in ("กทม.", "กทม"):
            return "กรุงเทพมหานคร"
    if tokens:
        return tokens[-1].strip()
    return ""


def _build_province_lookup(db: Session) -> tuple[dict[str, int], dict[str, int]]:
    provinces = db.execute(select(Area).where(Area.level == "province")).scalars().all()
    by_code: dict[str, int] = {p.code: p.id for p in provinces}
    by_name: dict[str, int] = {}
    for p in provinces:
        by_name[_normalize_province_text(p.name_th)] = p.id
        if p.name_en:
            by_name[_normalize_province_text(p.name_en)] = p.id
    for alias, code in load_province_aliases().items():
        if code in by_code:
            by_name[_normalize_province_text(alias)] = by_code[code]
    return by_code, by_name


def _match_province_area_id(province_text: str, area_th: str, by_name: dict[str, int]) -> int | None:
    norm = _normalize_province_text(province_text)
    if norm in by_name:
        return by_name[norm]
    full_norm = _normalize_province_text(area_th)
    # Longest match first to avoid short substrings matching incorrectly
    for name in sorted(by_name.keys(), key=len, reverse=True):
        if name and name in full_norm:
            return by_name[name]
    return None


def parse_air4thai_latest_payload(payload: dict[str, Any]) -> tuple[list[dict[str, Any]], int]:
    """Parse getNewAQI_JSON.php payload into normalized station+reading dicts and dropped count."""
    settings = get_settings()
    rows: list[dict[str, Any]] = []
    anomalies_dropped = 0
    for s in payload.get("stations", []):
        station_code = str(s.get("stationID") or "").strip()
        if not station_code:
            continue
        lat = parse_optional_float(s.get("lat"))
        lon = parse_optional_float(s.get("long") if "long" in s else s.get("lon"))
        if not is_valid_coord(lat, lon):
            anomalies_dropped += 1
            continue

        area_th = str(s.get("areaTH") or "").strip()
        prov_name = _extract_province_name(area_th)
        aqi_last = s.get("AQILast") or {}
        obs_utc = parse_thai_datetime_to_utc(aqi_last.get("date"), aqi_last.get("time"), settings.tz)

        pm25_block = aqi_last.get("PM25") or {}
        pm10_block = aqi_last.get("PM10") or {}
        pm25_val, pm25_reason = parse_pollutant_value(pm25_block.get("value"))
        pm10_val, pm10_reason = parse_pollutant_value(pm10_block.get("value"))
        if pm25_reason == "out_of_range":
            anomalies_dropped += 1
        if pm10_reason == "out_of_range":
            anomalies_dropped += 1

        aqi_val = parse_optional_int(pm25_block.get("aqi"))
        if aqi_val is None:
            overall_aqi = aqi_last.get("AQI") or {}
            aqi_val = parse_optional_int(overall_aqi.get("aqi"))

        rows.append(
            {
                "station_code": station_code,
                "name_th": str(s.get("nameTH") or station_code).strip(),
                "name_en": str(s.get("nameEN") or "").strip() or None,
                "area_th": area_th,
                "province_name": prov_name,
                "lat": float(lat),  # type: ignore[arg-type]
                "lon": float(lon),  # type: ignore[arg-type]
                "observed_at": obs_utc,
                "pm25": pm25_val,
                "pm10": pm10_val,
                "aqi": aqi_val,
                "reading_type": "unknown",
            }
        )
    return rows, anomalies_dropped


async def ingest_air4thai_latest(db: Session, client: httpx.AsyncClient | None = None) -> IngestionRun:
    settings = get_settings()
    started = datetime.now(timezone.utc)
    run = IngestionRun(source="air4thai", started_at=started, status="running", rows_written=0, rows_skipped=0)
    db.add(run)
    db.commit()
    db.refresh(run)

    owns_client = client is None
    verify = build_ssl_verify(settings.air4thai_verify_ssl, settings.air4thai_ca_bundle)
    try:
        if owns_client:
            client = httpx.AsyncClient(
                timeout=httpx.Timeout(connect=10.0, read=25.0, write=10.0, pool=10.0),
                verify=verify,
                follow_redirects=True,
            )
        assert client is not None
        resp = await request_with_retry(client, "GET", AIR4THAI_LATEST_URL)
        payload = resp.json()
        parsed, anomalies = parse_air4thai_latest_payload(payload)

        _, by_name = _build_province_lookup(db)
        written = 0
        skipped = 0
        now_utc = datetime.now(timezone.utc)

        for item in parsed:
            area_id = _match_province_area_id(item["province_name"], item["area_th"], by_name)
            st_stmt = pg_insert(Station).values(
                station_code=item["station_code"],
                name_th=item["name_th"],
                name_en=item["name_en"],
                lat=item["lat"],
                lon=item["lon"],
                province_name=item["province_name"],
                area_id=area_id,
                source="air4thai",
                is_active=True,
                last_observed_at=item["observed_at"] if item["pm25"] is not None else None,
            )
            st_stmt = st_stmt.on_conflict_do_update(
                constraint="uq_stations_source_code",
                set_={
                    "name_th": st_stmt.excluded.name_th,
                    "name_en": st_stmt.excluded.name_en,
                    "lat": st_stmt.excluded.lat,
                    "lon": st_stmt.excluded.lon,
                    "province_name": st_stmt.excluded.province_name,
                    "area_id": st_stmt.excluded.area_id,
                    "is_active": True,
                    "updated_at": now_utc,
                },
            ).returning(Station.id)
            station_id = int(db.execute(st_stmt).scalar_one())

            if item["observed_at"] is None or (item["pm25"] is None and item["pm10"] is None):
                skipped += 1
                continue

            rd_stmt = pg_insert(PM25Reading).values(
                station_id=station_id,
                observed_at=item["observed_at"],
                pm25=item["pm25"],
                pm10=item["pm10"],
                aqi=item["aqi"],
                reading_type=item["reading_type"],
                source="air4thai",
                fetched_at=now_utc,
            )
            rd_stmt = rd_stmt.on_conflict_do_update(
                constraint="uq_pm25_station_obs_src",
                set_={
                    "pm25": rd_stmt.excluded.pm25,
                    "pm10": rd_stmt.excluded.pm10,
                    "aqi": rd_stmt.excluded.aqi,
                    "fetched_at": rd_stmt.excluded.fetched_at,
                },
            )
            db.execute(rd_stmt)
            if item["pm25"] is not None:
                st_obj = db.get(Station, station_id)
                if st_obj is not None and (
                    st_obj.last_observed_at is None or item["observed_at"] > st_obj.last_observed_at
                ):
                    st_obj.last_observed_at = item["observed_at"]
            written += 1

        run.finished_at = datetime.now(timezone.utc)
        run.status = "success" if anomalies == 0 else "partial"
        run.rows_written = written
        run.rows_skipped = skipped
        run.meta = {"stations_parsed": len(parsed), "anomalies_dropped": anomalies}
        db.commit()
        station_cache.invalidate()
        return run
    except Exception as exc:
        db.rollback()
        err = f"{type(exc).__name__}: {exc}"
        logger.warning("Air4Thai latest ingest failed: %s", err)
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


def parse_air4thai_history_payload(payload: dict[str, Any]) -> tuple[list[dict[str, Any]], int]:
    """Parse Air4Thai webV2/history/api/data.php response format (# TODO: verify live schema)."""
    settings = get_settings()
    rows: list[dict[str, Any]] = []
    anomalies = 0
    stations_block = payload.get("stations") or []
    for st in stations_block:
        for entry in st.get("data") or []:
            dt_raw = entry.get("DATETIMEDATA") or entry.get("datetime")
            if not dt_raw:
                continue
            parts = str(dt_raw).strip().split()
            d_part = parts[0]
            t_part = parts[1] if len(parts) > 1 else "00:00"
            obs_utc = parse_thai_datetime_to_utc(d_part, t_part, settings.tz)
            if obs_utc is None:
                continue
            pm25_val, r25 = parse_pollutant_value(entry.get("PM25"))
            pm10_val, r10 = parse_pollutant_value(entry.get("PM10"))
            if r25 == "out_of_range":
                anomalies += 1
            if r10 == "out_of_range":
                anomalies += 1
            if pm25_val is None and pm10_val is None:
                continue
            rows.append(
                {
                    "observed_at": obs_utc,
                    "pm25": pm25_val,
                    "pm10": pm10_val,
                    "reading_type": "hourly",
                }
            )
    return rows, anomalies


async def fetch_air4thai_station_history(
    client: httpx.AsyncClient,
    station_code: str,
    start_date: date,
    end_date: date,
) -> tuple[list[dict[str, Any]], int]:
    params = {
        "stationID": station_code,
        "param": "PM25,PM10",
        "type": "hr",
        "sdate": start_date.isoformat(),
        "edate": end_date.isoformat(),
        "stime": "00",
        "etime": "23",
    }
    resp = await request_with_retry(client, "GET", AIR4THAI_HISTORY_URL, params=params, max_retries=2)
    payload = resp.json()
    return parse_air4thai_history_payload(payload)
