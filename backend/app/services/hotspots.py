"""Upwind hotspot counting using Haversine distance and meteorological wind direction.

Open-Meteo wind_direction_10m is the direction the wind blows FROM (e.g., 270° = from West).
A hotspot is upwind if bearing(point -> hotspot) is within ±half_width_deg of wind_from_deg.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Iterable

from app.services.stations import haversine_km


@dataclass(frozen=True)
class HotspotPoint:
    lat: float
    lon: float
    acquired_at: datetime
    confidence: str


def initial_bearing_deg(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Return initial compass bearing in [0, 360) from point 1 to point 2."""
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dl = math.radians(lon2 - lon1)
    y = math.sin(dl) * math.cos(p2)
    x = math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)
    return (math.degrees(math.atan2(y, x)) + 360.0) % 360.0


def angular_diff_deg(a: float, b: float) -> float:
    """Smallest angular difference between two compass bearings in [0, 180]."""
    return abs(((a - b + 180.0) % 360.0) - 180.0)


def count_upwind_hotspots(
    hotspots: Iterable[HotspotPoint],
    lat: float,
    lon: float,
    wind_from_deg: float | None,
    wind_speed_kmh: float | None,
    now_utc: datetime | None = None,
    lookback_hours: int = 24,
    radius_km: float = 100.0,
    half_width_deg: float = 45.0,
    calm_wind_threshold_kmh: float = 2.0,
    calm_wind_radius_km: float = 50.0,
    allowed_confidences: tuple[str, ...] = ("n", "h"),
) -> tuple[int, bool]:
    """Return (count, used_calm_fallback).

    When wind is calm (< calm_wind_threshold_kmh) or wind direction is missing,
    count omnidirectionally within calm_wind_radius_km and set used_calm_fallback=True.
    """
    ref = now_utc or datetime.now(timezone.utc)
    cutoff = ref - timedelta(hours=lookback_hours)
    allowed = {c.lower() for c in allowed_confidences}

    is_calm = (
        wind_from_deg is None
        or wind_speed_kmh is None
        or wind_speed_kmh < calm_wind_threshold_kmh
    )
    eff_radius = calm_wind_radius_km if is_calm else radius_km

    count = 0
    for hs in hotspots:
        acq = hs.acquired_at if hs.acquired_at.tzinfo is not None else hs.acquired_at.replace(tzinfo=timezone.utc)
        if acq < cutoff:
            continue
        conf = (hs.confidence or "").strip().lower()
        if allowed and conf not in allowed:
            # Handle MODIS numeric confidence if ever ingested (>= 50 mapped as acceptable)
            if conf.isdigit() and int(conf) >= 50:
                pass
            else:
                continue
        dist = haversine_km(lat, lon, hs.lat, hs.lon)
        if dist > eff_radius:
            continue
        if is_calm:
            count += 1
        else:
            brg = initial_bearing_deg(lat, lon, hs.lat, hs.lon)
            if angular_diff_deg(brg, float(wind_from_deg)) <= half_width_deg:
                count += 1
    return count, is_calm
