"""SQLAlchemy 2.x ORM models for Supabase PostgreSQL (9 tables)."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Double,
    ForeignKey,
    Identity,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class Area(Base):
    __tablename__ = "areas"
    __table_args__ = (
        UniqueConstraint("level", "code", name="uq_areas_level_code"),
        Index("ix_areas_level_parent", "level", "parent_id"),
        Index("ix_areas_name_th", "name_th"),
        Index("ix_areas_name_en", "name_en"),
        CheckConstraint(
            "level IN ('country','region','province','district')",
            name="ck_areas_level",
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    level: Mapped[str] = mapped_column(String(16), nullable=False)
    parent_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("areas.id", ondelete="SET NULL"), nullable=True
    )
    code: Mapped[str] = mapped_column(String(32), nullable=False)
    name_th: Mapped[str] = mapped_column(String(120), nullable=False)
    name_en: Mapped[str | None] = mapped_column(String(120), nullable=True)
    lat: Mapped[float] = mapped_column(Double, nullable=False)
    lon: Mapped[float] = mapped_column(Double, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    stations: Mapped[list["Station"]] = relationship(back_populates="area")


class Station(Base):
    __tablename__ = "stations"
    __table_args__ = (
        UniqueConstraint("source", "station_code", name="uq_stations_source_code"),
        Index("ix_stations_active_observed", "is_active", "last_observed_at"),
        Index("ix_stations_area_id", "area_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    station_code: Mapped[str] = mapped_column(String(64), nullable=False)
    name_th: Mapped[str] = mapped_column(String(200), nullable=False)
    name_en: Mapped[str | None] = mapped_column(String(200), nullable=True)
    lat: Mapped[float] = mapped_column(Double, nullable=False)
    lon: Mapped[float] = mapped_column(Double, nullable=False)
    province_name: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    district_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    area_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("areas.id", ondelete="SET NULL"), nullable=True
    )
    source: Mapped[str] = mapped_column(String(32), nullable=False)
    external_meta: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="true")
    last_observed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    area: Mapped[Area | None] = relationship(back_populates="stations")
    readings: Mapped[list["PM25Reading"]] = relationship(
        back_populates="station", cascade="all, delete-orphan"
    )


class PM25Reading(Base):
    __tablename__ = "pm25_readings"
    __table_args__ = (
        UniqueConstraint("station_id", "observed_at", "source", name="uq_pm25_station_obs_src"),
        Index("ix_pm25_station_observed_desc", "station_id", "observed_at"),
        Index("ix_pm25_observed_at", "observed_at"),
        CheckConstraint("pm25 IS NULL OR (pm25 >= 0 AND pm25 <= 1000)", name="ck_pm25_range"),
        CheckConstraint("pm10 IS NULL OR (pm10 >= 0 AND pm10 <= 1000)", name="ck_pm10_range"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    station_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("stations.id", ondelete="CASCADE"), nullable=False
    )
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    pm25: Mapped[float | None] = mapped_column(Double, nullable=True)
    pm10: Mapped[float | None] = mapped_column(Double, nullable=True)
    aqi: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reading_type: Mapped[str] = mapped_column(String(24), nullable=False, default="unknown")
    source: Mapped[str] = mapped_column(String(32), nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    station: Mapped[Station] = relationship(back_populates="readings")


class WeatherForecast(Base):
    __tablename__ = "weather_forecasts"
    __table_args__ = (
        UniqueConstraint(
            "lat", "lon", "fetched_at", "forecast_for", "source",
            name="uq_weather_point_fetch_for_src",
        ),
        Index("ix_weather_area_for_fetch", "area_id", "forecast_for", "fetched_at"),
        Index("ix_weather_fetched_at", "fetched_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    area_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("areas.id", ondelete="SET NULL"), nullable=True
    )
    lat: Mapped[float] = mapped_column(Double, nullable=False)
    lon: Mapped[float] = mapped_column(Double, nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    forecast_for: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    wind_speed_kmh: Mapped[float | None] = mapped_column(Double, nullable=True)
    wind_dir_deg: Mapped[float | None] = mapped_column(Double, nullable=True)
    precip_prob_pct: Mapped[float | None] = mapped_column(Double, nullable=True)
    precip_mm: Mapped[float | None] = mapped_column(Double, nullable=True)
    humidity_pct: Mapped[float | None] = mapped_column(Double, nullable=True)
    temp_c: Mapped[float | None] = mapped_column(Double, nullable=True)
    pressure_hpa: Mapped[float | None] = mapped_column(Double, nullable=True)
    boundary_layer_height_m: Mapped[float | None] = mapped_column(Double, nullable=True)
    pm25_forecast_compare: Mapped[float | None] = mapped_column(Double, nullable=True)
    source: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class WeatherDailySummary(Base):
    __tablename__ = "weather_daily_summaries"
    __table_args__ = (
        UniqueConstraint("area_id", "summary_date", name="uq_weather_daily_area_date"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    area_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("areas.id", ondelete="CASCADE"), nullable=False
    )
    summary_date: Mapped[date] = mapped_column(Date, nullable=False)
    avg_wind_speed_kmh: Mapped[float | None] = mapped_column(Double, nullable=True)
    dominant_wind_dir_deg: Mapped[float | None] = mapped_column(Double, nullable=True)
    max_precip_prob_pct: Mapped[float | None] = mapped_column(Double, nullable=True)
    sum_precip_mm: Mapped[float | None] = mapped_column(Double, nullable=True)
    min_blh_m: Mapped[float | None] = mapped_column(Double, nullable=True)
    avg_blh_m: Mapped[float | None] = mapped_column(Double, nullable=True)
    avg_humidity_pct: Mapped[float | None] = mapped_column(Double, nullable=True)
    avg_temp_c: Mapped[float | None] = mapped_column(Double, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class Hotspot(Base):
    __tablename__ = "hotspots"
    __table_args__ = (
        UniqueConstraint(
            "acq_date", "acq_time", "lat", "lon", "satellite",
            name="uq_hotspots_acq_point_sat",
        ),
        Index("ix_hotspots_acquired_at", "acquired_at"),
        Index("ix_hotspots_date_coords", "acq_date", "lat", "lon"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    acq_date: Mapped[date] = mapped_column(Date, nullable=False)
    acq_time: Mapped[str] = mapped_column(String(4), nullable=False)
    acquired_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    lat: Mapped[float] = mapped_column(Double, nullable=False)
    lon: Mapped[float] = mapped_column(Double, nullable=False)
    confidence: Mapped[str] = mapped_column(String(10), nullable=False, default="n")
    frp: Mapped[float | None] = mapped_column(Double, nullable=True)
    satellite: Mapped[str] = mapped_column(String(16), nullable=False)
    instrument: Mapped[str] = mapped_column(String(16), nullable=False, default="VIIRS")
    source: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class RiskScore(Base):
    __tablename__ = "risk_scores"
    __table_args__ = (
        Index("ix_risk_area_target_horizon_comp", "area_id", "target_date", "horizon_days", "computed_at"),
        Index("ix_risk_target_horizon", "target_date", "horizon_days"),
        CheckConstraint("horizon_days >= 0 AND horizon_days <= 3", name="ck_risk_horizon_max3"),
        CheckConstraint("score >= 0 AND score <= 100", name="ck_risk_score_range"),
        CheckConstraint(
            "level_key IN ('low','moderate','high','very_high')",
            name="ck_risk_level_key",
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    area_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("areas.id", ondelete="SET NULL"), nullable=True
    )
    lat_rounded: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    lon_rounded: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    target_date: Mapped[date] = mapped_column(Date, nullable=False)
    horizon_days: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    level_key: Mapped[str] = mapped_column(String(16), nullable=False)
    confidence_pct: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    breakdown: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    causes: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, nullable=False)
    config_version: Mapped[str] = mapped_column(String(32), nullable=False)
    model_version: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("role IN ('user','admin')", name="ck_users_role"),
        CheckConstraint(
            "user_group IN ('general','child','elderly','pregnant','respiratory_heart')",
            name="ck_users_group",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, server_default=func.gen_random_uuid()
    )
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    display_name: Mapped[str] = mapped_column(String(80), nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False, default="user", server_default="user")
    user_group: Mapped[str] = mapped_column(String(32), nullable=False, default="general", server_default="general")
    consent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    privacy_policy_version: Mapped[str] = mapped_column(String(16), nullable=False)
    last_area_lat: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    last_area_lon: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    last_location_source: Mapped[str | None] = mapped_column(String(16), nullable=True)
    failed_login_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    token_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1, server_default="1")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class IngestionRun(Base):
    __tablename__ = "ingestion_runs"
    __table_args__ = (
        Index("ix_ingestion_runs_source_started", "source", "started_at"),
        Index("ix_ingestion_runs_status", "status"),
        CheckConstraint(
            "status IN ('running','success','partial','failed','skipped')",
            name="ck_ingestion_runs_status",
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    source: Mapped[str] = mapped_column(String(32), nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False)
    rows_written: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    rows_skipped: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
