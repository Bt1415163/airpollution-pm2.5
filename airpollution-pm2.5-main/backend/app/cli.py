"""CLI management commands for setup and maintenance.

Usage from backend/:
    python -m app.cli check_db
    python -m app.cli seed
    python -m app.cli ingest_latest
    python -m app.cli backfill --days 7
    python -m app.cli compute_risk
    python -m app.cli prune_weather
    python -m app.cli create_admin
"""

from __future__ import annotations

import argparse
import asyncio
import getpass
import sys
from datetime import datetime, timezone

from sqlalchemy import select, text

from app.auth import hash_password
from app.config import get_settings
from app.db import check_db_health, session_scope
from app.ingest.air4thai import ingest_air4thai_latest
from app.ingest.backfill import backfill_pm25_history
from app.ingest.firms import ingest_firms_hotspots
from app.ingest.open_meteo import ingest_open_meteo_provinces
from app.ingest.seed_areas import seed_areas
from app.models import User
from app.scheduler import compute_daily_risk_for_all_provinces
from app.services.weather_retention import prune_old_weather_forecasts


def cmd_check_db(_args: argparse.Namespace) -> None:
    ok = check_db_health()
    if not ok:
        print("ERROR: Cannot connect to Supabase PostgreSQL. Check DATABASE_URL and SSL settings.")
        sys.exit(1)
    with session_scope() as db:
        rows = db.execute(
            text(
                "SELECT tablename, rowsecurity FROM pg_tables "
                "WHERE schemaname = 'public' ORDER BY tablename"
            )
        ).all()
    print("Database connection: OK")
    print(f"Tables found ({len(rows)}):")
    for name, rls in rows:
        print(f"  - {name:<26} RLS={'ENABLED' if rls else 'DISABLED!'}")


def cmd_seed(_args: argparse.Namespace) -> None:
    with session_scope() as db:
        summary = seed_areas(db)
    print("Seeded areas:", summary)


def cmd_ingest_latest(_args: argparse.Namespace) -> None:
    async def _run() -> None:
        with session_scope() as db:
            r1 = await ingest_air4thai_latest(db)
            print("air4thai:", r1.status, f"rows={r1.rows_written}", f"err={r1.error_message}")
            r2 = await ingest_open_meteo_provinces(db)
            print("open_meteo:", r2.status, f"rows={r2.rows_written}", f"err={r2.error_message}")
            r3 = await ingest_firms_hotspots(db, day_range=2)
            print("firms:", r3.status, f"rows={r3.rows_written}", f"err={r3.error_message}")

    asyncio.run(_run())


def cmd_backfill(args: argparse.Namespace) -> None:
    async def _run() -> None:
        with session_scope() as db:
            res = await backfill_pm25_history(db, days=args.days)
            print("Backfill result:", res)

    asyncio.run(_run())


def cmd_compute_risk(_args: argparse.Namespace) -> None:
    with session_scope() as db:
        run = compute_daily_risk_for_all_provinces(db)
    print("risk_compute:", run.status, f"rows={run.rows_written}", f"err={run.error_message}")


def cmd_prune_weather(_args: argparse.Namespace) -> None:
    settings = get_settings()
    with session_scope() as db:
        summaries, deleted = prune_old_weather_forecasts(
            db, retention_days=settings.weather_retention_days, tz=settings.tz
        )
    print(f"Pruned weather forecasts: summaries_upserted={summaries}, raw_rows_deleted={deleted}")


def cmd_create_admin(_args: argparse.Namespace) -> None:
    settings = get_settings()
    email = input("Admin email: ").strip().lower()
    if "@" not in email:
        print("Invalid email.")
        sys.exit(1)
    display_name = input("Display name [ผู้ดูแลระบบ]: ").strip() or "ผู้ดูแลระบบ"
    pw = getpass.getpass("Password (min 12 chars): ")
    if len(pw) < 12:
        print("Admin password must be at least 12 characters.")
        sys.exit(1)
    pw2 = getpass.getpass("Confirm password: ")
    if pw != pw2:
        print("Passwords do not match.")
        sys.exit(1)

    with session_scope() as db:
        existing = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
        if existing is not None:
            print(f"User {email} already exists.")
            sys.exit(1)
        now = datetime.now(timezone.utc)
        user = User(
            email=email,
            password_hash=hash_password(pw),
            display_name=display_name,
            role="admin",
            user_group="general",
            consent_at=now,
            privacy_policy_version=settings.privacy_policy_version,
            token_version=1,
        )
        db.add(user)
    print(f"Created admin account: {email}")


def main() -> None:
    parser = argparse.ArgumentParser(description="PM2.5 Thailand CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("check_db").set_defaults(func=cmd_check_db)
    sub.add_parser("seed").set_defaults(func=cmd_seed)
    sub.add_parser("ingest_latest").set_defaults(func=cmd_ingest_latest)
    p_bf = sub.add_parser("backfill")
    p_bf.add_argument("--days", type=int, default=7)
    p_bf.set_defaults(func=cmd_backfill)
    sub.add_parser("compute_risk").set_defaults(func=cmd_compute_risk)
    sub.add_parser("prune_weather").set_defaults(func=cmd_prune_weather)
    sub.add_parser("create_admin").set_defaults(func=cmd_create_admin)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
