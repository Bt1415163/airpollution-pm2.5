"""Areas hierarchy, Thailand province GeoJSON choropleth, and nearest station APIs."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import get_settings, load_provinces_geojson
from app.db import get_db
from app.models import Area, User
from app.schemas import (
    AreaItem,
    NearestStationInfo,
    THAILAND_LAT_MAX,
    THAILAND_LAT_MIN,
    THAILAND_LON_MAX,
    THAILAND_LON_MIN,
)
from app.services.levels import classify_pm25, get_no_data_level, round_pm25
from app.services.stations import find_nearest_fresh_station, station_cache

router = APIRouter(prefix="/api", tags=["areas"])


@router.get("/areas", response_model=list[AreaItem])
def list_areas(
    level: str = Query(..., pattern="^(country|region|province|district)$"),
    parent_id: int | None = Query(default=None),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AreaItem]:
    stmt = select(Area).where(Area.level == level)
    if parent_id is not None:
        stmt = stmt.where(Area.parent_id == parent_id)
    stmt = stmt.order_by(Area.name_th)
    rows = db.execute(stmt).scalars().all()
    return [
        AreaItem(
            id=a.id,
            level=a.level,
            parent_id=a.parent_id,
            code=a.code,
            name_th=a.name_th,
            name_en=a.name_en,
            lat=a.lat,
            lon=a.lon,
        )
        for a in rows
    ]


@router.get("/stations/nearest", response_model=NearestStationInfo | None)
def nearest_station(
    lat: float = Query(..., ge=THAILAND_LAT_MIN, le=THAILAND_LAT_MAX),
    lon: float = Query(..., ge=THAILAND_LON_MIN, le=THAILAND_LON_MAX),
    radius_km: float | None = Query(default=None, gt=0.0, le=300.0),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NearestStationInfo | None:
    settings = get_settings()
    stations = station_cache.get(db)
    hit = find_nearest_fresh_station(
        stations,
        lat,
        lon,
        max_radius_km=radius_km or settings.station_max_radius_km,
        max_age_hours=settings.station_max_age_hours,
    )
    if hit is None:
        return None
    st, dist = hit
    return NearestStationInfo(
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


@router.get("/geo/provinces")
def geo_provinces(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    settings = get_settings()
    base_fc = load_provinces_geojson()
    stations = station_cache.get(db)
    cutoff = datetime.now(timezone.utc) - timedelta(hours=settings.station_max_age_hours)

    provinces = db.execute(select(Area).where(Area.level == "province")).scalars().all()
    area_id_to_code = {p.id: p.code for p in provinces}

    values_by_code: dict[str, list[float]] = defaultdict(list)
    latest_obs_by_code: dict[str, datetime] = {}
    total_stations_by_code: dict[str, int] = defaultdict(int)

    for st in stations:
        if st.area_id is None:
            continue
        code = area_id_to_code.get(st.area_id)
        if not code:
            continue
        total_stations_by_code[code] += 1
        if st.latest_pm25 is not None and st.last_observed_at is not None:
            obs = st.last_observed_at if st.last_observed_at.tzinfo else st.last_observed_at.replace(tzinfo=timezone.utc)
            if obs >= cutoff:
                values_by_code[code].append(st.latest_pm25)
                prev = latest_obs_by_code.get(code)
                if prev is None or obs > prev:
                    latest_obs_by_code[code] = obs

    no_data = get_no_data_level()
    features: list[dict[str, Any]] = []
    for feat in base_fc.get("features", []):
        props = dict(feat.get("properties") or {})
        code = props.get("adm1_code", "")
        vals = values_by_code.get(code, [])
        if vals:
            avg_v = round_pm25(sum(vals) / len(vals), 1)
            lvl = classify_pm25(avg_v)
            props.update(
                {
                    "pm25_avg": avg_v,
                    "pm25_min": round_pm25(min(vals), 1),
                    "pm25_max": round_pm25(max(vals), 1),
                    "station_count": total_stations_by_code.get(code, 0),
                    "fresh_station_count": len(vals),
                    "observed_at": latest_obs_by_code[code].isoformat(),
                    "level_key": lvl.key,
                    "level_label_th": lvl.label_th,
                    "color_name": lvl.color_name,
                    "bg_hex": lvl.bg_hex,
                    "map_fill_hex": lvl.map_fill_hex or lvl.bg_hex,
                    "status": "measured",
                }
            )
        else:
            props.update(
                {
                    "pm25_avg": None,
                    "pm25_min": None,
                    "pm25_max": None,
                    "station_count": total_stations_by_code.get(code, 0),
                    "fresh_station_count": 0,
                    "observed_at": None,
                    "level_key": no_data.key,
                    "level_label_th": no_data.label_th,
                    "color_name": no_data.color_name,
                    "bg_hex": no_data.bg_hex,
                    "map_fill_hex": no_data.map_fill_hex or "#94A3B8",
                    "status": "no_data",
                }
            )
        features.append({"type": "Feature", "properties": props, "geometry": feat["geometry"]})

    return {
        "type": "FeatureCollection",
        "attribution": base_fc.get("attribution", ""),
        "features": features,
    }
