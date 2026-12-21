"""Loading screen bootstrap endpoints (SSE stream + REST fallback)."""

from __future__ import annotations

import asyncio
import json
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import get_settings, load_risk_config
from app.db import get_db
from app.models import Area, Hotspot, PM25Reading, User, WeatherForecast
from app.schemas import (
    BootstrapResponse,
    BootstrapStep,
    LocationSource,
    THAILAND_LAT_MAX,
    THAILAND_LAT_MIN,
    THAILAND_LON_MAX,
    THAILAND_LON_MIN,
)
from app.services.hotspots import HotspotPoint, count_upwind_hotspots
from app.services.pm25_daily import thai_day_bounds_utc
from app.services.risk import compute_risk_score
from app.services.stations import find_nearest_fresh_station, haversine_km, station_cache

router = APIRouter(prefix="/api", tags=["bootstrap"])


def _update_rounded_last_area(db: Session, user: User, lat: float, lon: float, source: LocationSource) -> None:
    if user.consent_at is None:
        return
    user.last_area_lat = round(float(lat), 2)
    user.last_area_lon = round(float(lon), 2)
    user.last_location_source = source
    db.commit()


def _nearest_province(db: Session, lat: float, lon: float) -> Area | None:
    provs = db.execute(select(Area).where(Area.level == "province")).scalars().all()
    if not provs:
        return None
    return min(provs, key=lambda p: haversine_km(lat, lon, p.lat, p.lon))


def _run_bootstrap_steps(
    db: Session,
    user: User,
    lat: float,
    lon: float,
    source: LocationSource,
) -> tuple[list[BootstrapStep], list[str]]:
    settings = get_settings()
    rc = load_risk_config()
    now_utc = datetime.now(timezone.utc)
    today_th = now_utc.astimezone(settings.tz).date()

    steps: list[BootstrapStep] = []
    warnings: list[str] = []

    _update_rounded_last_area(db, user, lat, lon, source)
    steps.append(BootstrapStep(key="auth", status="done", progress=15, message="ตรวจสอบการเข้าสู่ระบบเรียบร้อย"))

    # Step 1: Station
    stations = station_cache.get(db)
    nearest = find_nearest_fresh_station(
        stations,
        lat,
        lon,
        max_radius_km=settings.station_max_radius_km,
        max_age_hours=settings.station_max_age_hours,
        now_utc=now_utc,
    )
    if nearest is not None:
        st, dist = nearest
        steps.append(
            BootstrapStep(
                key="station",
                status="done",
                progress=40,
                message=f"พบสถานีใกล้ที่สุด: {st.name_th} ({dist:.1f} กม.)",
            )
        )
    else:
        msg = f"ไม่พบสถานีที่มีข้อมูลล่าสุดในรัศมี {settings.station_max_radius_km:.0f} กม."
        warnings.append(msg)
        steps.append(BootstrapStep(key="station", status="warning", progress=40, message=msg))

    # Step 2: PM2.5 readings (current + past 3 days)
    pm25_count = 0
    pm25_val: float | None = None
    if nearest is not None:
        st, _ = nearest
        pm25_val = st.latest_pm25
        since = now_utc - timedelta(days=4)
        pm25_count = len(
            db.execute(
                select(PM25Reading.id).where(PM25Reading.station_id == st.id, PM25Reading.observed_at >= since)
            ).all()
        )
    if pm25_count > 0:
        steps.append(
            BootstrapStep(
                key="pm25",
                status="done",
                progress=65,
                message=f"โหลดข้อมูลฝุ่นปัจจุบันและย้อนหลัง ({pm25_count} รายการ)",
            )
        )
    else:
        msg = "ยังไม่มีข้อมูล PM2.5 ย้อนหลังของสถานีนี้ในระบบ"
        warnings.append(msg)
        steps.append(BootstrapStep(key="pm25", status="warning", progress=65, message=msg))

    # Step 3: Weather & hotspots
    prov = _nearest_province(db, lat, lon)
    wx = None
    if prov is not None:
        start_utc, end_utc = thai_day_bounds_utc(today_th, settings.tz)
        wx = db.execute(
            select(WeatherForecast)
            .where(
                WeatherForecast.area_id == prov.id,
                WeatherForecast.forecast_for >= start_utc,
                WeatherForecast.forecast_for < end_utc,
            )
            .order_by(desc(WeatherForecast.fetched_at))
            .limit(1)
        ).scalar_one_or_none()
    hs_cutoff = now_utc - timedelta(hours=int(rc["hotspot_rules"]["lookback_hours_today"]))
    hs_rows = db.execute(select(Hotspot).where(Hotspot.acquired_at >= hs_cutoff)).scalars().all()
    if wx is not None:
        steps.append(
            BootstrapStep(
                key="weather_hotspots",
                status="done",
                progress=85,
                message=f"โหลดพยากรณ์อากาศและจุดความร้อน ({len(hs_rows)} จุดในระบบ)",
            )
        )
    else:
        msg = "ยังไม่มีข้อมูลพยากรณ์อากาศล่าสุดสำหรับจังหวัดนี้ ระบบจะใช้ปัจจัยที่มีอยู่"
        warnings.append(msg)
        steps.append(BootstrapStep(key="weather_hotspots", status="warning", progress=85, message=msg))

    # Step 4: Risk calculation sanity check
    hs_points = [HotspotPoint(lat=h.lat, lon=h.lon, acquired_at=h.acquired_at, confidence=h.confidence) for h in hs_rows]
    hs_count, used_calm = count_upwind_hotspots(
        hs_points,
        lat,
        lon,
        wind_from_deg=wx.wind_dir_deg if wx else None,
        wind_speed_kmh=wx.wind_speed_kmh if wx else None,
        now_utc=now_utc,
        lookback_hours=int(rc["hotspot_rules"]["lookback_hours_today"]),
        radius_km=float(rc["hotspot_rules"]["radius_km"]),
        half_width_deg=float(rc["hotspot_rules"]["angle_half_width_deg"]),
        calm_wind_threshold_kmh=float(rc["hotspot_rules"]["calm_wind_threshold_kmh"]),
        calm_wind_radius_km=float(rc["hotspot_rules"]["calm_wind_radius_km"]),
        allowed_confidences=tuple(rc["hotspot_rules"]["allowed_confidences"]),
    )
    risk_today = compute_risk_score(
        pm25=pm25_val,
        wind_speed_kmh=wx.wind_speed_kmh if wx else None,
        precip_prob_pct=wx.precip_prob_pct if wx else None,
        hotspot_count=hs_count if hs_rows else None,
        month=today_th.month,
        boundary_layer_height_m=wx.boundary_layer_height_m if wx else None,
        target_date=today_th,
        horizon_days=0,
        used_calm_hotspot=used_calm,
        province_code=prov.code if prov else None,
        local_hour=now_utc.astimezone(settings.tz).hour,
        cfg=rc,
    )
    steps.append(
        BootstrapStep(
            key="risk",
            status="done",
            progress=100,
            message=f"คำนวณคะแนนความเสี่ยงเบื้องต้นแล้ว ({risk_today.score:.0f}/100 - {risk_today.level_label_th})",
        )
    )
    return steps, warnings


@router.get("/bootstrap", response_model=BootstrapResponse)
def bootstrap(
    lat: float = Query(..., ge=THAILAND_LAT_MIN, le=THAILAND_LAT_MAX),
    lon: float = Query(..., ge=THAILAND_LON_MIN, le=THAILAND_LON_MAX),
    source: LocationSource = Query(default="device"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BootstrapResponse:
    steps, warnings = _run_bootstrap_steps(db, user, lat, lon, source)
    return BootstrapResponse(steps=steps, ready=True, warnings=warnings)


@router.get("/bootstrap/stream")
async def bootstrap_stream(
    lat: float = Query(..., ge=THAILAND_LAT_MIN, le=THAILAND_LAT_MAX),
    lon: float = Query(..., ge=THAILAND_LON_MIN, le=THAILAND_LON_MAX),
    source: LocationSource = Query(default="device"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    steps, warnings = _run_bootstrap_steps(db, user, lat, lon, source)

    async def event_gen():
        for st in steps:
            payload = json.dumps(st.model_dump(), ensure_ascii=False)
            yield f"event: step\ndata: {payload}\n\n"
            await asyncio.sleep(0.08)
        done = json.dumps({"ready": True, "warnings": warnings}, ensure_ascii=False)
        yield f"event: complete\ndata: {done}\n\n"

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
