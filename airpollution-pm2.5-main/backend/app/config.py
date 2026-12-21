"""Application settings and JSON configuration loaders."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
DATA_DIR = Path(__file__).resolve().parent / "data"
FRONTEND_DIR = PROJECT_ROOT / "frontend"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_env: str = "development"
    app_host: str = "127.0.0.1"
    app_port: int = 8000
    app_version: str = "1.0.0"
    log_level: str = "INFO"
    timezone: str = "Asia/Bangkok"

    cors_origins: str = "http://localhost:8000,http://127.0.0.1:8000"
    allowed_origins: str = "http://localhost:8000,http://127.0.0.1:8000"

    jwt_secret_key: str = "DEV_ONLY_INSECURE_SECRET_PLEASE_CHANGE_IN_ENV_32BYTES"
    jwt_expire_hours: int = Field(default=24, ge=1, le=168)
    cookie_secure: bool = False
    cookie_name: str = "pm25_session"
    login_rate_limit_per_min: int = Field(default=5, ge=1, le=120)
    login_max_failed_attempts: int = Field(default=5, ge=3, le=20)
    login_lockout_minutes: int = Field(default=15, ge=1, le=120)
    privacy_policy_version: str = "2026-01"

    require_location: bool = True
    allow_manual_location_fallback: bool = False

    database_url: str = ""
    db_pool_size: int = Field(default=3, ge=1, le=20)
    db_max_overflow: int = Field(default=2, ge=0, le=20)
    db_use_null_pool: bool = False
    test_database_url: str = ""

    max_forecast_days: int = Field(default=3, ge=1, le=3)
    min_daily_hours: int = Field(default=18, ge=1, le=24)
    station_max_age_hours: int = Field(default=6, ge=1, le=48)
    station_max_radius_km: float = Field(default=50.0, gt=0.0, le=300.0)
    enable_idw_fallback: bool = False
    idw_radius_km: float = Field(default=75.0, gt=0.0, le=300.0)
    weather_retention_days: int = Field(default=60, ge=7, le=365)

    air4thai_verify_ssl: bool = True
    air4thai_ca_bundle: str = ""
    nasa_firms_map_key: str = ""
    nasa_firms_sources: str = "VIIRS_SNPP_NRT,VIIRS_NOAA20_NRT"
    nasa_firms_bbox: str = "95,4,108,23"
    openaq_api_key: str = ""
    enable_scheduler: bool = True

    testing: bool = False

    @field_validator("timezone")
    @classmethod
    def _check_timezone(cls, v: str) -> str:
        ZoneInfo(v)
        return v

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.timezone)

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def allowed_origin_list(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def firms_source_list(self) -> list[str]:
        return [s.strip() for s in self.nasa_firms_sources.split(",") if s.strip()]

    def validate_runtime_security(self) -> None:
        if self.app_env.lower() == "production":
            if len(self.jwt_secret_key.encode("utf-8")) < 32 or "CHANGE_ME" in self.jwt_secret_key or "DEV_ONLY" in self.jwt_secret_key:
                raise RuntimeError("JWT_SECRET_KEY must be set to at least 32 random bytes in production.")
            if not self.cookie_secure:
                raise RuntimeError("COOKIE_SECURE must be true in production (HTTPS).")
            if not self.database_url:
                raise RuntimeError("DATABASE_URL must be configured in production.")


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


def _read_json(filename: str) -> dict[str, Any]:
    path = DATA_DIR / filename
    return json.loads(path.read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def load_levels_config() -> dict[str, Any]:
    return _read_json("levels.json")


@lru_cache(maxsize=1)
def load_advice_config() -> dict[str, Any]:
    return _read_json("advice_th.json")


@lru_cache(maxsize=1)
def load_risk_config() -> dict[str, Any]:
    return _read_json("risk_config.json")


@lru_cache(maxsize=1)
def load_regions_config() -> dict[str, Any]:
    return _read_json("regions.json")


@lru_cache(maxsize=1)
def load_province_aliases() -> dict[str, str]:
    return _read_json("province_aliases.json")


@lru_cache(maxsize=1)
def load_provinces_geojson() -> dict[str, Any]:
    return _read_json("thailand_provinces.geojson")
