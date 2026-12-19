"""PM2.5 classification (PCD 2566) and Thai health advice lookup."""

from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from app.config import load_advice_config, load_levels_config
from app.schemas import AdviceBlock, LevelInfo


def round_pm25(value: float, decimals: int = 1) -> float:
    quant = Decimal("1").scaleb(-decimals)
    return float(Decimal(str(value)).quantize(quant, rounding=ROUND_HALF_UP))


def _to_level_info(raw: dict[str, Any]) -> LevelInfo:
    return LevelInfo(
        key=raw["key"],
        label_th=raw["label_th"],
        aqi_range=raw.get("aqi_range"),
        color_name=raw["color_name"],
        bg_hex=raw["bg_hex"],
        text_hex=raw["text_hex"],
        map_fill_hex=raw.get("map_fill_hex", raw["bg_hex"]),
        icon=raw["icon"],
    )


def get_no_data_level() -> LevelInfo:
    cfg = load_levels_config()
    return _to_level_info(cfg["no_data"])


def get_level_by_key(level_key: str) -> LevelInfo:
    cfg = load_levels_config()
    for item in cfg["levels"]:
        if item["key"] == level_key:
            return _to_level_info(item)
    return get_no_data_level()


def classify_pm25(pm25: float | None) -> LevelInfo:
    """Classify PM2.5 using continuous PCD 2566 thresholds after rounding to 1 decimal."""
    if pm25 is None or pm25 < 0:
        return get_no_data_level()
    cfg = load_levels_config()
    val = round_pm25(pm25, int(cfg.get("rounding_decimals", 1)))
    for item in cfg["levels"]:
        min_inc = item.get("min_inclusive")
        min_exc = item.get("min_exclusive")
        max_inc = item.get("max_inclusive")
        low_ok = (min_inc is None or val >= min_inc) and (min_exc is None or val > min_exc)
        high_ok = max_inc is None or val <= max_inc
        if low_ok and high_ok:
            return _to_level_info(item)
    return _to_level_info(cfg["levels"][-1])


def get_advice(level_key: str, user_group: str = "general") -> AdviceBlock:
    cfg = load_advice_config()
    groups = cfg["groups"]
    group_key = user_group if user_group in groups else "general"
    group_label = groups[group_key]
    disclaimer = cfg["disclaimer"]

    level_map = cfg["advice"].get(level_key)
    if not level_map:
        return AdviceBlock(
            group=group_key,
            group_label_th=group_label,
            do=["ยังไม่มีข้อมูลฝุ่นเพียงพอสำหรับพื้นที่นี้ กรุณาตรวจสอบอีกครั้งภายหลัง"],
            cautions=["หากพบหมอกควันหรือมีอาการระคายเคืองทางเดินหายใจ ควรหลีกเลี่ยงกิจกรรมกลางแจ้ง"],
            prepare=["ติดตามประกาศคุณภาพอากาศจาก Air4Thai และเตรียมหน้ากากป้องกันฝุ่นไว้ใกล้ตัว"],
            disclaimer=disclaimer,
        )

    entry = level_map.get(group_key) or level_map["general"]
    return AdviceBlock(
        group=group_key,
        group_label_th=group_label,
        do=list(entry["do"]),
        cautions=list(entry["cautions"]),
        prepare=list(entry["prepare"]),
        disclaimer=disclaimer,
    )


def list_all_levels_with_advice(user_group: str = "general") -> list[dict[str, Any]]:
    cfg = load_levels_config()
    result: list[dict[str, Any]] = []
    for item in cfg["levels"]:
        info = _to_level_info(item)
        adv = get_advice(info.key, user_group)
        lo = item.get("min_inclusive") if item.get("min_inclusive") is not None else item.get("min_exclusive")
        hi = item.get("max_inclusive")
        if item.get("min_exclusive") is not None and hi is not None:
            range_text = f"{lo + 0.1:.1f}–{hi:.1f}"
        elif hi is not None:
            range_text = f"{lo:.1f}–{hi:.1f}"
        else:
            range_text = f"> {lo:.1f}"
        result.append(
            {
                "level": info.model_dump(),
                "pm25_range": range_text,
                "dust_density": item.get("dust_density", 0.3),
                "advice": adv.model_dump(),
            }
        )
    return result
