"""Manual live smoke test for external APIs (NOT run by pytest).

Run from backend/:
    python scripts/smoke_test_apis.py
"""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import httpx

from app.config import get_settings
from app.ingest.air4thai import AIR4THAI_HISTORY_URL, AIR4THAI_LATEST_URL
from app.ingest.firms import FIRMS_AREA_CSV_BASE
from app.ingest.http_client import build_ssl_verify
from app.ingest.open_meteo import AIR_QUALITY_URL, FORECAST_URL, HOURLY_VARS
from app.services.geocode import GEOCODING_URL


async def main() -> None:
    settings = get_settings()
    verify = build_ssl_verify(settings.air4thai_verify_ssl, settings.air4thai_ca_bundle)

    print("=== 1) Air4Thai Latest ===")
    try:
        async with httpx.AsyncClient(timeout=15.0, verify=verify, follow_redirects=True) as c:
            r = await c.get(AIR4THAI_LATEST_URL)
            print("Status:", r.status_code)
            data = r.json()
            sts = data.get("stations", [])
            print("Stations:", len(sts))
            if sts:
                print("Sample:", json.dumps(sts[0], ensure_ascii=False)[:350])
                sid = sts[0].get("stationID")
                print("\n=== 2) Air4Thai History ===")
                rh = await c.get(
                    AIR4THAI_HISTORY_URL,
                    params={"stationID": sid, "param": "PM25,PM10", "type": "hr", "sdate": "2026-12-18", "edate": "2026-12-19", "stime": "00", "etime": "23"},
                )
                print("Status:", rh.status_code, "Snippet:", rh.text[:250])
    except Exception as e:
        print("Air4Thai ERROR:", type(e).__name__, e)

    print("\n=== 3) Open-Meteo Forecast ===")
    try:
        async with httpx.AsyncClient(timeout=15.0) as c:
            r = await c.get(
                FORECAST_URL,
                params={
                    "latitude": "13.7563",
                    "longitude": "100.5018",
                    "hourly": HOURLY_VARS,
                    "wind_speed_unit": "kmh",
                    "timezone": "Asia/Bangkok",
                    "forecast_days": 4,
                },
            )
            print("Status:", r.status_code)
            blh = (r.json().get("hourly") or {}).get("boundary_layer_height") or []
            print("BLH non-null:", sum(x is not None for x in blh), "/", len(blh))
    except Exception as e:
        print("Open-Meteo Forecast ERROR:", type(e).__name__, e)

    print("\n=== 4) Open-Meteo Air Quality & Geocoding ===")
    try:
        async with httpx.AsyncClient(timeout=15.0) as c:
            aq = await c.get(AIR_QUALITY_URL, params={"latitude": "13.7563", "longitude": "100.5018", "hourly": "pm2_5", "timezone": "Asia/Bangkok", "forecast_days": 4})
            geo = await c.get(GEOCODING_URL, params={"name": "เชียงใหม่", "countryCode": "TH", "language": "th", "count": 3, "format": "json"})
            print("AQ Status:", aq.status_code, "| Geo Status:", geo.status_code, "| Geo hits:", len(geo.json().get("results", [])))
    except Exception as e:
        print("Open-Meteo AQ/Geo ERROR:", type(e).__name__, e)

    print("\n=== 5) NASA FIRMS ===")
    if not settings.nasa_firms_map_key.strip():
        print("SKIPPED (NASA_FIRMS_MAP_KEY not set in backend/.env)")
    else:
        try:
            url = f"{FIRMS_AREA_CSV_BASE}/{settings.nasa_firms_map_key.strip()}/VIIRS_SNPP_NRT/{settings.nasa_firms_bbox}/1"
            async with httpx.AsyncClient(timeout=20.0) as c:
                r = await c.get(url)
                lines = r.text.strip().splitlines()
                print("Status:", r.status_code, "| CSV lines:", len(lines), "| Header:", lines[0] if lines else "")
        except Exception as e:
            print("FIRMS ERROR:", type(e).__name__)


if __name__ == "__main__":
    asyncio.run(main())
