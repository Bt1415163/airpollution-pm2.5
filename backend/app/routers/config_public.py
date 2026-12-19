"""Public non-sensitive frontend configuration endpoint."""

from __future__ import annotations

from fastapi import APIRouter

from app.config import get_settings, load_advice_config
from app.schemas import PublicConfigResponse

router = APIRouter(prefix="/api/config", tags=["config"])


@router.get("/public", response_model=PublicConfigResponse)
def get_public_config() -> PublicConfigResponse:
    settings = get_settings()
    advice = load_advice_config()
    return PublicConfigResponse(
        require_location=settings.require_location,
        allow_manual_location_fallback=settings.allow_manual_location_fallback,
        max_forecast_days=settings.max_forecast_days,
        min_daily_hours=settings.min_daily_hours,
        station_max_age_hours=settings.station_max_age_hours,
        station_max_radius_km=settings.station_max_radius_km,
        privacy_policy_version=settings.privacy_policy_version,
        medical_disclaimer=advice["disclaimer"],
    )
