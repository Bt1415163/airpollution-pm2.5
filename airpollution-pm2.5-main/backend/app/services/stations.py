"""Haversine distance and nearest fresh monitoring station lookup with TTL cache."""

from __future__ import annotations

import math
import threading
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import PM25Reading, Station

EARTH_RADIUS_KM = 6371.0


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Return great-circle distance in kilometers between two WGS84 points."""
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp * 0.5) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl * 0.5) ** 2
    return 2.0 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))


@dataclass(frozen=True)
class CachedStation:
    id: int
    station_code: str
    name_th: str
    province_name: str
    area_id: int | None
    lat: float
    lon: float
    source: str
    is_active: bool
    last_observed_at: datetime | None
    latest_pm25: float | None
    latest_pm10: float | None
    latest_reading_type: str


class StationCache:
    def __init__(self, ttl_seconds: int = 300) -> None:
        self._ttl = ttl_seconds
        self._lock = threading.Lock()
        self._loaded_at: float = 0.0
        self._items: list[CachedStation] = []

    def invalidate(self) -> None:
        with self._lock:
            self._loaded_at = 0.0
            self._items = []

    def get(self, db: Session) -> list[CachedStation]:
        now = time.monotonic()
        with self._lock:
            if self._items and (now - self._loaded_at) < self._ttl:
                return self._items
        items = load_active_stations(db)
        with self._lock:
            self._items = items
            self._loaded_at = now
        return items


station_cache = StationCache(ttl_seconds=300)


def load_active_stations(db: Session) -> list[CachedStation]:
    """Load active stations along with each station's latest non-null PM2.5 reading."""
    sub = (
        select(
            PM25Reading.station_id,
            func.max(PM25Reading.observed_at).label("max_obs"),
        )
        .where(PM25Reading.pm25.is_not(None))
        .group_by(PM25Reading.station_id)
        .subquery()
    )
    stmt = (
        select(Station, PM25Reading)
        .outerjoin(sub, sub.c.station_id == Station.id)
        .outerjoin(
            PM25Reading,
            (PM25Reading.station_id == Station.id) & (PM25Reading.observed_at == sub.c.max_obs),
        )
        .where(Station.is_active.is_(True))
    )
    rows = db.execute(stmt).all()
    seen: dict[int, CachedStation] = {}
    for st, rd in rows:
        seen[st.id] = CachedStation(
            id=st.id,
            station_code=st.station_code,
            name_th=st.name_th,
            province_name=st.province_name,
            area_id=st.area_id,
            lat=st.lat,
            lon=st.lon,
            source=st.source,
            is_active=st.is_active,
            last_observed_at=rd.observed_at if rd else st.last_observed_at,
            latest_pm25=rd.pm25 if rd else None,
            latest_pm10=rd.pm10 if rd else None,
            latest_reading_type=rd.reading_type if rd else "unknown",
        )
    return list(seen.values())


def find_nearby_fresh_stations(
    stations: list[CachedStation],
    lat: float,
    lon: float,
    max_radius_km: float = 50.0,
    max_age_hours: int = 6,
    now_utc: datetime | None = None,
) -> list[tuple[CachedStation, float]]:
    """Return active stations with non-null PM2.5 observed within max_age_hours and max_radius_km, sorted by distance."""
    now = now_utc or datetime.now(timezone.utc)
    cutoff = now - timedelta(hours=max_age_hours)
    candidates: list[tuple[CachedStation, float]] = []
    for st in stations:
        if not st.is_active:
            continue
        if st.latest_pm25 is None or st.last_observed_at is None:
            continue
        obs = st.last_observed_at
        if obs.tzinfo is None:
            obs = obs.replace(tzinfo=timezone.utc)
        if obs < cutoff:
            continue
        dist = haversine_km(lat, lon, st.lat, st.lon)
        if dist <= max_radius_km:
            candidates.append((st, round(dist, 2)))
    candidates.sort(key=lambda pair: pair[1])
    return candidates


def find_nearest_fresh_station(
    stations: list[CachedStation],
    lat: float,
    lon: float,
    max_radius_km: float = 50.0,
    max_age_hours: int = 6,
    now_utc: datetime | None = None,
) -> tuple[CachedStation, float] | None:
    hits = find_nearby_fresh_stations(
        stations, lat, lon, max_radius_km=max_radius_km, max_age_hours=max_age_hours, now_utc=now_utc
    )
    return hits[0] if hits else None
