"""Initial schema (9 tables) and Supabase Row Level Security lockdown.

Revision ID: 0001_initial_schema_and_rls
Revises:
Create Date: 2026-12-19
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema_and_rls"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

APP_TABLES = [
    "areas",
    "stations",
    "pm25_readings",
    "weather_forecasts",
    "weather_daily_summaries",
    "hotspots",
    "risk_scores",
    "users",
    "ingestion_runs",
]


def _lock_down_table_for_supabase(table_name: str) -> None:
    """Enable RLS with zero policies and revoke access from Supabase API roles if present."""
    op.execute(sa.text(f'ALTER TABLE public."{table_name}" ENABLE ROW LEVEL SECURITY;'))
    op.execute(
        sa.text(
            f"""
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                    REVOKE ALL ON TABLE public."{table_name}" FROM anon;
                END IF;
                IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
                    REVOKE ALL ON TABLE public."{table_name}" FROM authenticated;
                END IF;
            END $$;
            """
        )
    )


def upgrade() -> None:
    op.execute(sa.text("CREATE EXTENSION IF NOT EXISTS pgcrypto;"))

    op.create_table(
        "areas",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), primary_key=True),
        sa.Column("level", sa.String(16), nullable=False),
        sa.Column("parent_id", sa.BigInteger(), sa.ForeignKey("areas.id", ondelete="SET NULL"), nullable=True),
        sa.Column("code", sa.String(32), nullable=False),
        sa.Column("name_th", sa.String(120), nullable=False),
        sa.Column("name_en", sa.String(120), nullable=True),
        sa.Column("lat", sa.Double(), nullable=False),
        sa.Column("lon", sa.Double(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("level", "code", name="uq_areas_level_code"),
        sa.CheckConstraint("level IN ('country','region','province','district')", name="ck_areas_level"),
    )
    op.create_index("ix_areas_level_parent", "areas", ["level", "parent_id"])
    op.create_index("ix_areas_name_th", "areas", ["name_th"])
    op.create_index("ix_areas_name_en", "areas", ["name_en"])

    op.create_table(
        "stations",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), primary_key=True),
        sa.Column("station_code", sa.String(64), nullable=False),
        sa.Column("name_th", sa.String(200), nullable=False),
        sa.Column("name_en", sa.String(200), nullable=True),
        sa.Column("lat", sa.Double(), nullable=False),
        sa.Column("lon", sa.Double(), nullable=False),
        sa.Column("province_name", sa.String(120), nullable=False, server_default=""),
        sa.Column("district_name", sa.String(120), nullable=True),
        sa.Column("area_id", sa.BigInteger(), sa.ForeignKey("areas.id", ondelete="SET NULL"), nullable=True),
        sa.Column("source", sa.String(32), nullable=False),
        sa.Column("external_meta", postgresql.JSONB(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("last_observed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("source", "station_code", name="uq_stations_source_code"),
    )
    op.create_index("ix_stations_active_observed", "stations", ["is_active", "last_observed_at"])
    op.create_index("ix_stations_area_id", "stations", ["area_id"])

    op.create_table(
        "pm25_readings",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), primary_key=True),
        sa.Column("station_id", sa.BigInteger(), sa.ForeignKey("stations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("observed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("pm25", sa.Double(), nullable=True),
        sa.Column("pm10", sa.Double(), nullable=True),
        sa.Column("aqi", sa.Integer(), nullable=True),
        sa.Column("reading_type", sa.String(24), nullable=False, server_default="unknown"),
        sa.Column("source", sa.String(32), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("station_id", "observed_at", "source", name="uq_pm25_station_obs_src"),
        sa.CheckConstraint("pm25 IS NULL OR (pm25 >= 0 AND pm25 <= 1000)", name="ck_pm25_range"),
        sa.CheckConstraint("pm10 IS NULL OR (pm10 >= 0 AND pm10 <= 1000)", name="ck_pm10_range"),
    )
    op.create_index("ix_pm25_station_observed_desc", "pm25_readings", ["station_id", "observed_at"])
    op.create_index("ix_pm25_observed_at", "pm25_readings", ["observed_at"])

    op.create_table(
        "weather_forecasts",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), primary_key=True),
        sa.Column("area_id", sa.BigInteger(), sa.ForeignKey("areas.id", ondelete="SET NULL"), nullable=True),
        sa.Column("lat", sa.Double(), nullable=False),
        sa.Column("lon", sa.Double(), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("forecast_for", sa.DateTime(timezone=True), nullable=False),
        sa.Column("wind_speed_kmh", sa.Double(), nullable=True),
        sa.Column("wind_dir_deg", sa.Double(), nullable=True),
        sa.Column("precip_prob_pct", sa.Double(), nullable=True),
        sa.Column("precip_mm", sa.Double(), nullable=True),
        sa.Column("humidity_pct", sa.Double(), nullable=True),
        sa.Column("temp_c", sa.Double(), nullable=True),
        sa.Column("pressure_hpa", sa.Double(), nullable=True),
        sa.Column("boundary_layer_height_m", sa.Double(), nullable=True),
        sa.Column("pm25_forecast_compare", sa.Double(), nullable=True),
        sa.Column("source", sa.String(32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint(
            "lat", "lon", "fetched_at", "forecast_for", "source", name="uq_weather_point_fetch_for_src"
        ),
    )
    op.create_index("ix_weather_area_for_fetch", "weather_forecasts", ["area_id", "forecast_for", "fetched_at"])
    op.create_index("ix_weather_fetched_at", "weather_forecasts", ["fetched_at"])

    op.create_table(
        "weather_daily_summaries",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), primary_key=True),
        sa.Column("area_id", sa.BigInteger(), sa.ForeignKey("areas.id", ondelete="CASCADE"), nullable=False),
        sa.Column("summary_date", sa.Date(), nullable=False),
        sa.Column("avg_wind_speed_kmh", sa.Double(), nullable=True),
        sa.Column("dominant_wind_dir_deg", sa.Double(), nullable=True),
        sa.Column("max_precip_prob_pct", sa.Double(), nullable=True),
        sa.Column("sum_precip_mm", sa.Double(), nullable=True),
        sa.Column("min_blh_m", sa.Double(), nullable=True),
        sa.Column("avg_blh_m", sa.Double(), nullable=True),
        sa.Column("avg_humidity_pct", sa.Double(), nullable=True),
        sa.Column("avg_temp_c", sa.Double(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("area_id", "summary_date", name="uq_weather_daily_area_date"),
    )

    op.create_table(
        "hotspots",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), primary_key=True),
        sa.Column("acq_date", sa.Date(), nullable=False),
        sa.Column("acq_time", sa.String(4), nullable=False),
        sa.Column("acquired_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("lat", sa.Double(), nullable=False),
        sa.Column("lon", sa.Double(), nullable=False),
        sa.Column("confidence", sa.String(10), nullable=False, server_default="n"),
        sa.Column("frp", sa.Double(), nullable=True),
        sa.Column("satellite", sa.String(16), nullable=False),
        sa.Column("instrument", sa.String(16), nullable=False, server_default="VIIRS"),
        sa.Column("source", sa.String(32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("acq_date", "acq_time", "lat", "lon", "satellite", name="uq_hotspots_acq_point_sat"),
    )
    op.create_index("ix_hotspots_acquired_at", "hotspots", ["acquired_at"])
    op.create_index("ix_hotspots_date_coords", "hotspots", ["acq_date", "lat", "lon"])

    op.create_table(
        "risk_scores",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), primary_key=True),
        sa.Column("area_id", sa.BigInteger(), sa.ForeignKey("areas.id", ondelete="SET NULL"), nullable=True),
        sa.Column("lat_rounded", sa.Numeric(5, 2), nullable=False),
        sa.Column("lon_rounded", sa.Numeric(5, 2), nullable=False),
        sa.Column("computed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("target_date", sa.Date(), nullable=False),
        sa.Column("horizon_days", sa.SmallInteger(), nullable=False),
        sa.Column("score", sa.Numeric(5, 2), nullable=False),
        sa.Column("level_key", sa.String(16), nullable=False),
        sa.Column("confidence_pct", sa.Numeric(5, 2), nullable=False),
        sa.Column("breakdown", postgresql.JSONB(), nullable=False),
        sa.Column("causes", postgresql.JSONB(), nullable=False),
        sa.Column("config_version", sa.String(32), nullable=False),
        sa.Column("model_version", sa.String(32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("horizon_days >= 0 AND horizon_days <= 3", name="ck_risk_horizon_max3"),
        sa.CheckConstraint("score >= 0 AND score <= 100", name="ck_risk_score_range"),
        sa.CheckConstraint("level_key IN ('low','moderate','high','very_high')", name="ck_risk_level_key"),
    )
    op.create_index(
        "ix_risk_area_target_horizon_comp", "risk_scores", ["area_id", "target_date", "horizon_days", "computed_at"]
    )
    op.create_index("ix_risk_target_horizon", "risk_scores", ["target_date", "horizon_days"])

    op.create_table(
        "users",
        sa.Column(
            "id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")
        ),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("display_name", sa.String(80), nullable=False),
        sa.Column("role", sa.String(16), nullable=False, server_default="user"),
        sa.Column("user_group", sa.String(32), nullable=False, server_default="general"),
        sa.Column("consent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("privacy_policy_version", sa.String(16), nullable=False),
        sa.Column("last_area_lat", sa.Numeric(5, 2), nullable=True),
        sa.Column("last_area_lon", sa.Numeric(5, 2), nullable=True),
        sa.Column("last_location_source", sa.String(16), nullable=True),
        sa.Column("failed_login_attempts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("locked_until", sa.DateTime(timezone=True), nullable=True),
        sa.Column("token_version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("role IN ('user','admin')", name="ck_users_role"),
        sa.CheckConstraint(
            "user_group IN ('general','child','elderly','pregnant','respiratory_heart')",
            name="ck_users_group",
        ),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "ingestion_runs",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), primary_key=True),
        sa.Column("source", sa.String(32), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("rows_written", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rows_skipped", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("meta", postgresql.JSONB(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint(
            "status IN ('running','success','partial','failed','skipped')",
            name="ck_ingestion_runs_status",
        ),
    )
    op.create_index("ix_ingestion_runs_source_started", "ingestion_runs", ["source", "started_at"])
    op.create_index("ix_ingestion_runs_status", "ingestion_runs", ["status"])

    # Enable RLS and revoke public roles on ALL tables including alembic_version
    for tbl in [*APP_TABLES, "alembic_version"]:
        _lock_down_table_for_supabase(tbl)


def downgrade() -> None:
    for tbl in [
        "ingestion_runs",
        "users",
        "risk_scores",
        "hotspots",
        "weather_daily_summaries",
        "weather_forecasts",
        "pm25_readings",
        "stations",
        "areas",
    ]:
        op.drop_table(tbl)
