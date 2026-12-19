"""Strict data validation helpers for ingested air quality, weather, and hotspot readings."""

from __future__ import annotations

import math
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

MISSING_TOKENS = {"", "-", "--", "n/a", "na", "null", "none", "-1", "-999", "-9999"}


def parse_pollutant_value(raw: object, max_valid: float = 1000.0) -> tuple[float | None, str | None]:
    """Parse a pollutant measurement into (value_or_none, drop_reason_or_none).

    - Missing sentinel tokens (-1, -999, '', '-') return (None, 'missing')
    - Out-of-range (< 0 or > max_valid) return (None, 'out_of_range')
    """
    if raw is None:
        return None, "missing"
    s = str(raw).strip()
    if s.lower() in MISSING_TOKENS:
        return None, "missing"
    try:
        val = float(s)
    except ValueError:
        return None, "parse_error"
    if not math.isfinite(val):
        return None, "invalid_number"
    if val in (-1.0, -999.0, -9999.0):
        return None, "missing"
    if val < 0.0 or val > max_valid:
        return None, "out_of_range"
    return val, None


def parse_optional_float(raw: object) -> float | None:
    if raw is None:
        return None
    s = str(raw).strip()
    if s.lower() in MISSING_TOKENS:
        return None
    try:
        val = float(s)
        return val if math.isfinite(val) else None
    except ValueError:
        return None


def parse_optional_int(raw: object) -> int | None:
    val = parse_optional_float(raw)
    if val is None or val < 0:
        return None
    return int(round(val))


def parse_thai_datetime_to_utc(date_str: str | None, time_str: str | None, tz: ZoneInfo) -> datetime | None:
    if not date_str or not time_str:
        return None
    d_clean = str(date_str).strip()
    t_clean = str(time_str).strip()
    if len(t_clean) == 5 and ":" in t_clean:
        t_clean = f"{t_clean}:00"
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M"):
        try:
            naive = datetime.strptime(f"{d_clean} {t_clean}", fmt)
            return naive.replace(tzinfo=tz).astimezone(timezone.utc)
        except ValueError:
            continue
    return None


def parse_firms_utc_datetime(acq_date_str: str, acq_time_raw: object) -> tuple[date, str, datetime]:
    d = date.fromisoformat(str(acq_date_str).strip())
    t_digits = "".join(ch for ch in str(acq_time_raw).strip() if ch.isdigit()).zfill(4)
    if len(t_digits) != 4:
        raise ValueError(f"Invalid FIRMS acq_time: {acq_time_raw}")
    hh = int(t_digits[:2])
    mm = int(t_digits[2:])
    if not (0 <= hh <= 23 and 0 <= mm <= 59):
        raise ValueError(f"Out-of-range FIRMS acq_time: {t_digits}")
    dt_utc = datetime(d.year, d.month, d.day, hh, mm, tzinfo=timezone.utc)
    return d, t_digits, dt_utc


def is_valid_coord(lat: float | None, lon: float | None) -> bool:
    if lat is None or lon is None:
        return False
    return -90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0
