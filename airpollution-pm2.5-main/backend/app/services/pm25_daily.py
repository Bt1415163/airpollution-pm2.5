"""Daily 24h PM2.5 averages (yesterday, 2 days ago, 3 days ago in Asia/Bangkok) and 72h series."""

from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, time, timedelta, timezone
from typing import Iterable
from zoneinfo import ZoneInfo

from app.schemas import HourlyPoint, PastDayItem
from app.services.levels import classify_pm25, get_advice, get_no_data_level, round_pm25

THAI_MONTHS_SHORT = [
    "", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
    "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
]


def format_thai_date(d: date) -> str:
    be_year = d.year + 543
    return f"{d.day} {THAI_MONTHS_SHORT[d.month]} {be_year}"


def thai_day_bounds_utc(target_date: date, tz: ZoneInfo) -> tuple[datetime, datetime]:
    start_local = datetime.combine(target_date, time.min, tzinfo=tz)
    end_local = start_local + timedelta(days=1)
    return start_local.astimezone(timezone.utc), end_local.astimezone(timezone.utc)


def compute_past_3_days(
    readings: Iterable[tuple[datetime, float | None]],
    now_utc: datetime,
    tz: ZoneInfo,
    min_daily_hours: int = 18,
    user_group: str = "general",
) -> list[PastDayItem]:
    """Compute yesterday, 2 days ago, and 3 days ago daily stats in Asia/Bangkok.

    Multiple readings within the same local hour are averaged first so every hour has equal weight.
    """
    today_local = now_utc.astimezone(tz).date()
    target_labels = [
        (today_local - timedelta(days=1), "เมื่อวาน"),
        (today_local - timedelta(days=2), "2 วันก่อน"),
        (today_local - timedelta(days=3), "3 วันก่อน"),
    ]

    by_day_hour: dict[date, dict[int, list[float]]] = defaultdict(lambda: defaultdict(list))
    for obs_at, pm25 in readings:
        if pm25 is None:
            continue
        obs = obs_at if obs_at.tzinfo is not None else obs_at.replace(tzinfo=timezone.utc)
        local_dt = obs.astimezone(tz)
        by_day_hour[local_dt.date()][local_dt.hour].append(float(pm25))

    items: list[PastDayItem] = []
    for d, label in target_labels:
        hour_buckets = by_day_hour.get(d, {})
        hourly_avgs = [sum(vals) / len(vals) for vals in hour_buckets.values() if vals]
        hours_avail = len(hourly_avgs)
        raw_min = round_pm25(min(hourly_avgs), 1) if hourly_avgs else None
        raw_max = round_pm25(max(hourly_avgs), 1) if hourly_avgs else None

        if hours_avail == 0:
            items.append(
                PastDayItem(
                    date=d,
                    date_th=format_thai_date(d),
                    label=label,
                    avg_pm25=None,
                    min_pm25=None,
                    max_pm25=None,
                    hours_available=0,
                    hours_required=min_daily_hours,
                    is_complete=False,
                    status_label="ไม่มีข้อมูล",
                    level=get_no_data_level(),
                    advice_ref={
                        "do_short": "ไม่มีข้อมูลเพียงพอสำหรับสรุปคำแนะนำในวันนี้",
                        "caution_short": "ตรวจสอบข้อมูลจากสถานีใกล้เคียงอื่น",
                    },
                )
            )
            continue

        if hours_avail < min_daily_hours:
            items.append(
                PastDayItem(
                    date=d,
                    date_th=format_thai_date(d),
                    label=label,
                    avg_pm25=None,
                    min_pm25=raw_min,
                    max_pm25=raw_max,
                    hours_available=hours_avail,
                    hours_required=min_daily_hours,
                    is_complete=False,
                    status_label=f"ข้อมูลไม่ครบ (มี {hours_avail}/24 ชม.)",
                    level=get_no_data_level(),
                    advice_ref={
                        "do_short": f"มีข้อมูลเพียง {hours_avail}/24 ชม. (ต่ำกว่าเกณฑ์ขั้นต่ำ {min_daily_hours} ชม.) จึงไม่แสดงค่าเฉลี่ยรายวัน",
                        "caution_short": "โปรดดูค่าสูงสุด–ต่ำสุดที่บันทึกได้ควบคู่กับการติดตามค่าปัจจุบัน",
                    },
                )
            )
            continue

        avg_val = round_pm25(sum(hourly_avgs) / hours_avail, 1)
        lvl = classify_pm25(avg_val)
        adv = get_advice(lvl.key, user_group=user_group)
        items.append(
            PastDayItem(
                date=d,
                date_th=format_thai_date(d),
                label=label,
                avg_pm25=avg_val,
                min_pm25=raw_min,
                max_pm25=raw_max,
                hours_available=hours_avail,
                hours_required=min_daily_hours,
                is_complete=True,
                status_label=f"มีข้อมูล {hours_avail}/24 ชม.",
                level=lvl,
                advice_ref={
                    "do_short": adv.do[0] if adv.do else "",
                    "caution_short": adv.cautions[0] if adv.cautions else "",
                },
            )
        )
    return items


def build_hourly_72h_series(
    readings: Iterable[tuple[datetime, float | None]],
    now_utc: datetime,
) -> list[HourlyPoint]:
    """Build exactly 72 hourly UTC slots ending at current hour floor; missing hours remain null."""
    end_hour = now_utc.replace(minute=0, second=0, microsecond=0)
    buckets: dict[datetime, list[float]] = defaultdict(list)
    for obs_at, pm25 in readings:
        if pm25 is None:
            continue
        obs = obs_at if obs_at.tzinfo is not None else obs_at.replace(tzinfo=timezone.utc)
        slot = obs.astimezone(timezone.utc).replace(minute=0, second=0, microsecond=0)
        buckets[slot].append(float(pm25))

    series: list[HourlyPoint] = []
    for offset in range(71, -1, -1):
        slot = end_hour - timedelta(hours=offset)
        vals = buckets.get(slot)
        if vals:
            avg_v = round_pm25(sum(vals) / len(vals), 1)
            series.append(
                HourlyPoint(
                    observed_at=slot,
                    pm25=avg_v,
                    level_key=classify_pm25(avg_v).key,
                )
            )
        else:
            series.append(HourlyPoint(observed_at=slot, pm25=None, level_key=None))
    return series
