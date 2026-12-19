"""Dashboard, advice, and PM2.5 levels endpoints."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import get_settings, load_advice_config, load_levels_config, load_risk_config
from app.db import get_db
from app.exceptions import AppError
from app.models import Area, Hotspot, IngestionRun, PM25Reading, User, WeatherForecast
from app.schemas import (
    AlertInfo,
    CurrentPM25Info,
    DashboardLocation,
    DashboardResponse,
    LocationSource,
    NearestStationInfo,
    RiskItem,
    SourceStatus,
    THAILAND_LAT_MAX,
    THAILAND_LAT_MIN,
    THAILAND_LON_MAX,
    THAILAND_LON_MIN,
)
from app.services.hotspots import HotspotPoint, count_upwind_hotspots
from app.services.idw import estimate_pm25_idw
from app.services.levels import (
    classify_pm25,
    get_advice,
    get_level_by_key,
    get_no_data_level,
    list_all_levels_with_advice,
)
from app.services.navigation import build_navigation_links
from app.services.pm25_daily import build_hourly_72h_series, compute_past_3_days, thai_day_bounds_utc
from app.services.risk import compute_risk_score, evaluate_alert
from app.services.stations import find_nearby_fresh_stations, haversine_km, station_cache

router = APIRouter(prefix="/api", tags=["dashboard"])


def _latest_weather_for_day(db: Session, area_id: int, target_date, tz) -> WeatherForecast | None:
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


def _load_source_statuses(db: Session) -> list[SourceStatus]:
    catalog = [
        ("air4thai", "Air4Thai (กรมควบคุมมลพิษ)", "ข้อมูลเปิดภาครัฐ"),
        ("open_meteo", "Open-Meteo (Forecast & Air Quality)", "CC BY 4.0 (Non-Commercial)"),
        ("firms", "NASA FIRMS (VIIRS NRT Hotspots)", "NASA Open Data"),
        ("openaq", "OpenAQ v3 (Fallback ย้อนหลัง)", "OpenAQ Terms"),
    ]
    out: list[SourceStatus] = []
    for key, name, lic in catalog:
        last_run = db.execute(
            select(IngestionRun)
            .where(IngestionRun.source == key)
            .order_by(desc(IngestionRun.started_at))
            .limit(1)
        ).scalar_one_or_none()
        out.append(
            SourceStatus(
                key=key,
                name=name,
                last_updated=last_run.finished_at or last_run.started_at if last_run else None,
                status=last_run.status if last_run else "not_run_yet",
                license=lic,
            )
        )
    return out


@router.get("/dashboard", response_model=DashboardResponse)
def get_dashboard(
    lat: float = Query(..., ge=THAILAND_LAT_MIN, le=THAILAND_LAT_MAX),
    lon: float = Query(..., ge=THAILAND_LON_MIN, le=THAILAND_LON_MAX),
    forecast_days: int = Query(default=3, ge=0),
    location_source: LocationSource = Query(default="device"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardResponse:
    settings = get_settings()
    if forecast_days > settings.max_forecast_days:
        raise AppError(
            422,
            "FORECAST_HORIZON_EXCEEDED",
            f"ระบบรองรับการพยากรณ์ล่วงหน้าได้ไม่เกิน {settings.max_forecast_days} วันเท่านั้น",
        )

    rc = load_risk_config()
    now_utc = datetime.now(timezone.utc)
    today_th = now_utc.astimezone(settings.tz).date()
    warnings: list[str] = []

    # Nearest province for label & weather
    provinces = db.execute(select(Area).where(Area.level == "province")).scalars().all()
    nearest_prov = min(provinces, key=lambda p: haversine_km(lat, lon, p.lat, p.lon)) if provinces else None

    stations = station_cache.get(db)
    nearby = find_nearby_fresh_stations(
        stations,
        lat,
        lon,
        max_radius_km=settings.station_max_radius_km,
        max_age_hours=settings.station_max_age_hours,
        now_utc=now_utc,
    )

    nearest_info: NearestStationInfo | None = None
    current_pm25: float | None = None
    current_pm10: float | None = None
    current_obs: datetime | None = None
    current_reading_type = "unknown"
    current_type: str = "no_data"
    current_reason: str | None = None

    if nearby:
        st, dist = nearby[0]
        nearest_info = NearestStationInfo(
            id=st.id,
            station_code=st.station_code,
            name_th=st.name_th,
            province_name=st.province_name,
            lat=st.lat,
            lon=st.lon,
            distance_km=dist,
            source=st.source,
            observed_at=st.last_observed_at,
            pm25=st.latest_pm25,
        )
        current_pm25 = st.latest_pm25
        current_pm10 = st.latest_pm10
        current_obs = st.last_observed_at
        current_reading_type = st.latest_reading_type
        current_type = "measured"
    elif settings.enable_idw_fallback:
        idw_candidates = find_nearby_fresh_stations(
            stations,
            lat,
            lon,
            max_radius_km=settings.idw_radius_km,
            max_age_hours=settings.station_max_age_hours,
            now_utc=now_utc,
        )
        est = estimate_pm25_idw(idw_candidates)
        if est is not None:
            current_pm25 = est
            current_type = "estimated"
            current_reading_type = "idw"
            warnings.append(f"ไม่มีสถานีในรัศมี {settings.station_max_radius_km:.0f} กม. จึงแสดงค่าประมาณ (IDW) จากสถานีรอบข้าง")
        else:
            current_reason = f"ไม่มีสถานีที่มีข้อมูลล่าสุดในรัศมี {settings.station_max_radius_km:.0f} กม."
            warnings.append(current_reason)
    else:
        current_reason = f"ไม่มีสถานีที่มีข้อมูลล่าสุดในรัศมี {settings.station_max_radius_km:.0f} กม."
        warnings.append(current_reason)

    current_level = classify_pm25(current_pm25) if current_pm25 is not None else get_no_data_level()

    # Past 3 days + 72h series from nearest station
    reading_pairs: list[tuple[datetime, float | None]] = []
    if nearest_info is not None:
        since_utc = now_utc - timedelta(days=4, hours=6)
        rd_rows = db.execute(
            select(PM25Reading.observed_at, PM25Reading.pm25)
            .where(PM25Reading.station_id == nearest_info.id, PM25Reading.observed_at >= since_utc)
            .order_by(PM25Reading.observed_at)
        ).all()
        reading_pairs = [(r[0], r[1]) for r in rd_rows]

    past_days = compute_past_3_days(
        reading_pairs,
        now_utc=now_utc,
        tz=settings.tz,
        min_daily_hours=settings.min_daily_hours,
        user_group=user.user_group,
    )
    hourly_72h = build_hourly_72h_series(reading_pairs, now_utc=now_utc)

    # Risk: today (horizon 0) + forecast (horizon 1..forecast_days)
    hs_rules = rc["hotspot_rules"]
    hs_cutoff = now_utc - timedelta(hours=int(hs_rules["lookback_hours_forecast"]))
    hs_rows = db.execute(select(Hotspot).where(Hotspot.acquired_at >= hs_cutoff)).scalars().all()
    hs_points = [
        HotspotPoint(lat=h.lat, lon=h.lon, acquired_at=h.acquired_at, confidence=h.confidence)
        for h in hs_rows
    ]
    if not hs_rows and not settings.nasa_firms_map_key.strip():
        warnings.append("ยังไม่ได้ตั้งค่า NASA_FIRMS_MAP_KEY จึงยังไม่นำจุดความร้อนมาร่วมคำนวณ")

    weather_missing_warned = False

    def _build_risk(h: int) -> RiskItem:
        nonlocal weather_missing_warned
        t_date = today_th + timedelta(days=h)
        wx = _latest_weather_for_day(db, nearest_prov.id, t_date, settings.tz) if nearest_prov else None
        if wx is None and not weather_missing_warned:
            weather_missing_warned = True
            warnings.append("ยังไม่มีข้อมูลพยากรณ์อากาศล่าสุด ระบบปรับน้ำหนักจากปัจจัยที่มีและลดความมั่นใจลง")
        lookback = int(hs_rules["lookback_hours_today"] if h == 0 else hs_rules["lookback_hours_forecast"])
        hs_count, used_calm = count_upwind_hotspots(
            hs_points,
            lat,
            lon,
            wind_from_deg=wx.wind_dir_deg if wx else None,
            wind_speed_kmh=wx.wind_speed_kmh if wx else None,
            now_utc=now_utc,
            lookback_hours=lookback,
            radius_km=float(hs_rules["radius_km"]),
            half_width_deg=float(hs_rules["angle_half_width_deg"]),
            calm_wind_threshold_kmh=float(hs_rules["calm_wind_threshold_kmh"]),
            calm_wind_radius_km=float(hs_rules["calm_wind_radius_km"]),
            allowed_confidences=tuple(hs_rules["allowed_confidences"]),
        )
        return compute_risk_score(
            pm25=current_pm25,
            wind_speed_kmh=wx.wind_speed_kmh if wx else None,
            precip_prob_pct=wx.precip_prob_pct if wx else None,
            hotspot_count=hs_count if hs_rows else None,
            month=t_date.month,
            boundary_layer_height_m=wx.boundary_layer_height_m if wx else None,
            target_date=t_date,
            horizon_days=h,
            used_calm_hotspot=used_calm,
            province_code=nearest_prov.code if nearest_prov else None,
            local_hour=now_utc.astimezone(settings.tz).hour if h == 0 else 12,
            cfg=rc,
        )

    today_risk = _build_risk(0)
    forecast_items = [_build_risk(h) for h in range(1, forecast_days + 1)]

    advice = get_advice(current_level.key, user_group=user.user_group)
    should_alert, alert_reason = evaluate_alert(current_level.key, forecast_items, cfg=rc)
    nav = build_navigation_links(
        lat,
        lon,
        station_lat=nearest_info.lat if nearest_info else None,
        station_lon=nearest_info.lon if nearest_info else None,
    )

    loc_label = f"จังหวัด{nearest_prov.name_th}" if nearest_prov else f"พิกัด {lat:.4f}, {lon:.4f}"
    if nearest_prov and nearest_prov.name_th == "กรุงเทพมหานคร":
        loc_label = "กรุงเทพมหานคร"

    return DashboardResponse(
        location=DashboardLocation(
            lat=lat,
            lon=lon,
            label=loc_label,
            province_code=nearest_prov.code if nearest_prov else None,
            province_name_th=nearest_prov.name_th if nearest_prov else None,
            location_source=location_source,
        ),
        nearest_station=nearest_info,
        current=CurrentPM25Info(
            pm25=current_pm25,
            pm10=current_pm10,
            observed_at=current_obs,
            reading_type=current_reading_type,
            type=current_type,  # type: ignore[arg-type]
            level=current_level,
            reason=current_reason,
        ),
        past_days=past_days,
        hourly_72h=hourly_72h,
        today_risk=today_risk,
        forecast=forecast_items,
        advice=advice,
        alert=AlertInfo(should_alert=should_alert, reason=alert_reason),
        navigation=nav,
        sources=_load_source_statuses(db),
        warnings=warnings,
    )


@router.get("/advice")
def advice_endpoint(
    pm25: float | None = Query(default=None, ge=0.0, le=1000.0),
    level_key: str | None = Query(default=None),
    group: str | None = Query(default=None),
    user: User = Depends(get_current_user),
) -> dict[str, Any]:
    target_group = group or user.user_group
    if level_key:
        lvl = get_level_by_key(level_key)
    elif pm25 is not None:
        lvl = classify_pm25(pm25)
    else:
        raise AppError(422, "VALIDATION_ERROR", "กรุณาระบุค่า pm25 หรือ level_key")
    adv = get_advice(lvl.key, target_group)
    return {
        "level": lvl.model_dump(),
        "advice": adv.model_dump(),
        "sources": load_advice_config().get("sources", []),
    }


@router.get("/levels")
def levels_endpoint(
    group: str | None = Query(default=None),
    user: User = Depends(get_current_user),
) -> dict[str, Any]:
    cfg = load_levels_config()
    target_group = group or user.user_group
    return {
        "source_title": cfg["source_title"],
        "source_gazette": cfg["source_gazette"],
        "source_url": cfg["source_url"],
        "levels": list_all_levels_with_advice(target_group),
        "no_data": cfg["no_data"],
    }
