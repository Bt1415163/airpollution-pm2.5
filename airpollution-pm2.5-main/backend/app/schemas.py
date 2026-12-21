"""Pydantic v2 request and response schemas (shared API contract)."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

UserGroup = Literal["general", "child", "elderly", "pregnant", "respiratory_heart"]
UserRole = Literal["user", "admin"]
LocationSource = Literal["device", "manual"]

THAILAND_LAT_MIN = 5.0
THAILAND_LAT_MAX = 21.0
THAILAND_LON_MIN = 97.0
THAILAND_LON_MAX = 106.0


def validate_thailand_coords(lat: float, lon: float) -> tuple[float, float]:
    if not (THAILAND_LAT_MIN <= lat <= THAILAND_LAT_MAX and THAILAND_LON_MIN <= lon <= THAILAND_LON_MAX):
        raise ValueError("พิกัดอยู่นอกขอบเขตประเทศไทยที่ระบบรองรับ")
    return float(lat), float(lon)


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetail


class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=2, max_length=80)
    user_group: UserGroup = "general"
    consent_location: bool

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()

    @field_validator("display_name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("ชื่อที่แสดงต้องมีอย่างน้อย 2 ตัวอักษร")
        return cleaned


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()


class DeleteAccountRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class UserPublic(BaseModel):
    id: str
    email: str
    display_name: str
    role: UserRole
    user_group: UserGroup
    consent_at: datetime
    privacy_policy_version: str


class UserEnvelope(BaseModel):
    user: UserPublic


class PublicConfigResponse(BaseModel):
    require_location: bool
    allow_manual_location_fallback: bool
    max_forecast_days: int
    min_daily_hours: int
    station_max_age_hours: int
    station_max_radius_km: float
    privacy_policy_version: str
    medical_disclaimer: str


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    db: Literal["ok", "error"]
    version: str
    time_utc: datetime


class BootstrapStep(BaseModel):
    key: str
    status: Literal["running", "done", "warning", "failed"]
    progress: int = 0
    message: str


class BootstrapResponse(BaseModel):
    steps: list[BootstrapStep]
    ready: bool
    warnings: list[str] = Field(default_factory=list)


class LevelInfo(BaseModel):
    key: str
    label_th: str
    aqi_range: str | None = None
    color_name: str
    bg_hex: str
    text_hex: str
    map_fill_hex: str | None = None
    icon: str


class AdviceBlock(BaseModel):
    group: str
    group_label_th: str
    do: list[str]
    cautions: list[str]
    prepare: list[str]
    disclaimer: str


class PastDayItem(BaseModel):
    date: date
    date_th: str
    label: str
    avg_pm25: float | None
    min_pm25: float | None
    max_pm25: float | None
    hours_available: int
    hours_required: int
    is_complete: bool
    status_label: str
    level: LevelInfo
    advice_ref: dict[str, str]


class HourlyPoint(BaseModel):
    observed_at: datetime
    pm25: float | None
    level_key: str | None


class RiskCause(BaseModel):
    code: str
    label_th: str
    is_estimate: bool = True


class RiskItem(BaseModel):
    date: date
    date_th: str
    horizon_days: int
    label: str
    score: float
    level_key: str
    level_label_th: str
    bg_hex: str
    text_hex: str
    confidence_pct: float
    confidence_label_th: str
    causes: list[RiskCause]
    breakdown: dict[str, Any]


class DashboardLocation(BaseModel):
    lat: float
    lon: float
    label: str
    province_code: str | None = None
    province_name_th: str | None = None
    location_source: LocationSource = "device"


class NearestStationInfo(BaseModel):
    id: int
    station_code: str
    name_th: str
    province_name: str
    lat: float
    lon: float
    distance_km: float
    source: str
    observed_at: datetime | None = None
    pm25: float | None = None


class CurrentPM25Info(BaseModel):
    pm25: float | None
    pm10: float | None = None
    observed_at: datetime | None = None
    reading_type: str = "unknown"
    type: Literal["measured", "estimated", "no_data"]
    level: LevelInfo
    reason: str | None = None


class SourceStatus(BaseModel):
    key: str
    name: str
    last_updated: datetime | None = None
    status: str
    license: str | None = None


class AlertInfo(BaseModel):
    should_alert: bool
    reason: str | None = None


class NavigationLinks(BaseModel):
    to_location_google_maps: str
    to_location_osm: str
    to_station_google_maps: str | None = None
    to_station_osm: str | None = None


class DashboardResponse(BaseModel):
    location: DashboardLocation
    nearest_station: NearestStationInfo | None
    current: CurrentPM25Info
    past_days: list[PastDayItem]
    hourly_72h: list[HourlyPoint]
    today_risk: RiskItem | None
    forecast: list[RiskItem]
    advice: AdviceBlock
    alert: AlertInfo
    navigation: NavigationLinks
    sources: list[SourceStatus]
    warnings: list[str]


class SearchResultItem(BaseModel):
    name: str
    subtitle: str | None = None
    type: Literal["province", "district", "region", "geocode"]
    lat: float
    lon: float
    area_id: int | None = None


class AreaItem(BaseModel):
    id: int
    level: str
    parent_id: int | None
    code: str
    name_th: str
    name_en: str | None
    lat: float
    lon: float
