"""Place search combining local areas DB and Open-Meteo Geocoding API (cached 1h)."""

from __future__ import annotations

import logging
import threading
import time
from typing import Any

import httpx
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models import Area
from app.schemas import SearchResultItem, THAILAND_LAT_MAX, THAILAND_LAT_MIN, THAILAND_LON_MAX, THAILAND_LON_MIN

logger = logging.getLogger(__name__)

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"


class _TTLCache:
    def __init__(self, ttl_seconds: int = 3600) -> None:
        self._ttl = ttl_seconds
        self._lock = threading.Lock()
        self._store: dict[str, tuple[float, list[SearchResultItem]]] = {}

    def get(self, key: str) -> list[SearchResultItem] | None:
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry and (now - entry[0]) < self._ttl:
                return entry[1]
            if entry:
                del self._store[key]
            return None

    def set(self, key: str, value: list[SearchResultItem]) -> None:
        with self._lock:
            if len(self._store) > 500:
                self._store.clear()
            self._store[key] = (time.monotonic(), value)


_geo_cache = _TTLCache(ttl_seconds=3600)


async def fetch_open_meteo_geocode(query: str, count: int = 6) -> list[SearchResultItem]:
    norm = query.strip().lower()
    cached = _geo_cache.get(norm)
    if cached is not None:
        return cached

    params = {
        "name": query.strip(),
        "countryCode": "TH",
        "language": "th",
        "count": min(max(count, 1), 10),
        "format": "json",
    }
    items: list[SearchResultItem] = []
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(connect=5.0, read=8.0, write=5.0, pool=5.0)) as client:
            resp = await client.get(GEOCODING_URL, params=params)
            resp.raise_for_status()
            data: dict[str, Any] = resp.json()
            for r in data.get("results", []):
                lat = r.get("latitude")
                lon = r.get("longitude")
                if lat is None or lon is None:
                    continue
                if not (THAILAND_LAT_MIN <= float(lat) <= THAILAND_LAT_MAX and THAILAND_LON_MIN <= float(lon) <= THAILAND_LON_MAX):
                    continue
                subtitle_parts = [p for p in (r.get("admin1"), r.get("admin2")) if p]
                items.append(
                    SearchResultItem(
                        name=str(r.get("name", "")),
                        subtitle=", ".join(subtitle_parts) if subtitle_parts else "ประเทศไทย",
                        type="geocode",
                        lat=float(lat),
                        lon=float(lon),
                        area_id=None,
                    )
                )
        _geo_cache.set(norm, items)
    except Exception as exc:
        logger.warning("Open-Meteo geocoding failed: %s", type(exc).__name__)
    return items


async def search_places(db: Session, query: str, limit: int = 10) -> list[SearchResultItem]:
    q = query.strip()
    if len(q) < 2:
        return []

    like_pat = f"%{q}%"
    stmt = (
        select(Area)
        .where(
            Area.level.in_(["province", "district", "region"]),
            or_(Area.name_th.ilike(like_pat), Area.name_en.ilike(like_pat)),
        )
        .limit(limit * 2)
    )
    rows = db.execute(stmt).scalars().all()
    ql = q.lower()
    rows_sorted = sorted(
        rows,
        key=lambda a: (
            0 if a.name_th.lower().startswith(ql) or (a.name_en or "").lower().startswith(ql) else 1,
            0 if a.level == "province" else (1 if a.level == "district" else 2),
            a.name_th,
        ),
    )

    results: list[SearchResultItem] = []
    seen_names: set[str] = set()
    for a in rows_sorted[:limit]:
        key = f"{a.level}:{a.name_th.lower()}"
        if key in seen_names:
            continue
        seen_names.add(key)
        sub = "ภูมิภาค" if a.level == "region" else ("จังหวัด" if a.level == "province" else "อำเภอ/เขต")
        if a.name_en:
            sub = f"{sub} • {a.name_en}"
        results.append(
            SearchResultItem(
                name=a.name_th,
                subtitle=sub,
                type=a.level,  # type: ignore[arg-type]
                lat=a.lat,
                lon=a.lon,
                area_id=a.id,
            )
        )

    if len(results) < limit:
        geo_items = await fetch_open_meteo_geocode(q, count=limit - len(results))
        for item in geo_items:
            if item.name.lower() not in {r.name.lower() for r in results}:
                results.append(item)
            if len(results) >= limit:
                break

    return results[:limit]
