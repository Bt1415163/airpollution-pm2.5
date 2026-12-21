"""Transparent weighted PM2.5 risk score calculator (0-100) and if-then cause estimator."""

from __future__ import annotations

from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from app.config import load_risk_config
from app.schemas import RiskCause, RiskItem
from app.services.pm25_daily import format_thai_date


def _round_int_half_up(value: float) -> int:
    return int(Decimal(str(value)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def _score_pm25(pm25: float | None, rules: list[dict[str, Any]]) -> float | None:
    if pm25 is None or pm25 < 0:
        return None
    val = float(Decimal(str(pm25)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))
    for r in rules:
        mx = r["max_inclusive"]
        if mx is None or val <= float(mx):
            return float(r["score"])
    return float(rules[-1]["score"])


def _score_wind(speed_kmh: float | None, rule: dict[str, Any]) -> float | None:
    if speed_kmh is None or speed_kmh < 0:
        return None
    s = rule["scores"]
    if speed_kmh < float(rule["low_lt"]):
        return float(s["low"])
    if speed_kmh < float(rule["mid_lt"]):
        return float(s["mid"])
    if speed_kmh <= float(rule["high_le"]):
        return float(s["high"])
    return float(s["very_high"])


def _score_precip(prob_pct: float | None, rule: dict[str, Any]) -> float | None:
    if prob_pct is None or prob_pct < 0:
        return None
    s = rule["scores"]
    if prob_pct < float(rule["low_lt"]):
        return float(s["low"])
    if prob_pct <= float(rule["mid_le"]):
        return float(s["mid"])
    return float(s["high"])


def _score_hotspots(count: int | None, rules: list[dict[str, Any]]) -> float | None:
    if count is None or count < 0:
        return None
    for r in rules:
        mx = r["max_inclusive"]
        if mx is None or count <= int(mx):
            return float(r["score"])
    return float(rules[-1]["score"])


def _score_season(month: int | None, mapping: dict[str, Any]) -> float | None:
    if month is None or not (1 <= month <= 12):
        return None
    return float(mapping[str(month)])


def _score_blh(height_m: float | None, rule: dict[str, Any]) -> float | None:
    if height_m is None or height_m < 0:
        return None
    s = rule["scores"]
    if height_m < float(rule["low_lt"]):
        return float(s["low"])
    if height_m <= float(rule["mid_le"]):
        return float(s["mid"])
    return float(s["high"])


def _classify_risk_level(score: float, levels: list[dict[str, Any]]) -> dict[str, Any]:
    rounded = _round_int_half_up(score)
    for lvl in levels:
        if rounded <= int(lvl["max_inclusive"]):
            return lvl
    return levels[-1]


def _estimate_causes(
    *,
    month: int | None,
    wind_speed_kmh: float | None,
    precip_prob_pct: float | None,
    hotspot_count: int | None,
    used_calm_hotspot: bool,
    blh_m: float | None,
    province_code: str | None,
    local_hour: int | None,
    causes_cfg: dict[str, Any],
) -> list[RiskCause]:
    out: list[RiskCause] = []
    if hotspot_count is not None and hotspot_count >= int(causes_cfg["hotspot_threshold"]):
        if used_calm_hotspot:
            out.append(
                RiskCause(
                    code="nearby_hotspots",
                    label_th=f"พบจุดความร้อนใกล้เคียง {hotspot_count} จุด (ลมนิ่ง ทิศทางไม่ชัดเจน — เป็นการประเมิน)",
                )
            )
        else:
            out.append(
                RiskCause(
                    code="upwind_hotspots",
                    label_th=f"พบจุดความร้อนต้นลม {hotspot_count} จุด อาจมีควันจากการเผาลอยเข้ามา (เป็นการประเมิน)",
                )
            )
    if (
        wind_speed_kmh is not None
        and blh_m is not None
        and wind_speed_kmh < float(causes_cfg["stagnant_wind_lt_kmh"])
        and blh_m < float(causes_cfg["low_blh_lt_m"])
    ):
        out.append(
            RiskCause(
                code="stagnant_air",
                label_th="ลมนิ่งและชั้นบรรยากาศผสมต่ำ ทำให้ฝุ่นระบายยากและสะสมตัว (เป็นการประเมิน)",
            )
        )
    if (
        month is not None
        and month in set(int(m) for m in causes_cfg["dust_season_months"])
        and precip_prob_pct is not None
        and precip_prob_pct < float(causes_cfg["dry_precip_lt_pct"])
    ):
        out.append(
            RiskCause(
                code="dust_season_dry",
                label_th="อยู่ในช่วงฤดูฝุ่น (ธ.ค.–เม.ย.) และโอกาสฝนต่ำ ไม่มีฝนช่วยชะล้าง (เป็นการประเมิน)",
            )
        )
    if (
        province_code in set(causes_cfg.get("urban_province_codes", []))
        and local_hour is not None
        and any(start <= local_hour <= end for start, end in causes_cfg.get("rush_hours_bkk", []))
    ):
        out.append(
            RiskCause(
                code="urban_traffic",
                label_th="ช่วงเวลาเร่งด่วนในเขตเมือง/ถนนหนาแน่น อาจมีฝุ่นจากการจราจรเพิ่ม (เป็นการประเมิน)",
            )
        )
    return out


def compute_risk_score(
    *,
    pm25: float | None,
    wind_speed_kmh: float | None,
    precip_prob_pct: float | None,
    hotspot_count: int | None,
    month: int | None,
    boundary_layer_height_m: float | None,
    target_date: date,
    horizon_days: int,
    used_calm_hotspot: bool = False,
    province_code: str | None = None,
    local_hour: int | None = None,
    cfg: dict[str, Any] | None = None,
) -> RiskItem:
    """Compute weighted risk score (0-100) with dynamic weight renormalization for missing factors."""
    if horizon_days < 0 or horizon_days > 3:
        raise ValueError("horizon_days must be between 0 and 3")

    rc = cfg or load_risk_config()
    weights = rc["weights"]
    th = rc["thresholds"]

    factor_scores: dict[str, float | None] = {
        "pm25": _score_pm25(pm25, th["pm25"]),
        "wind_speed": _score_wind(wind_speed_kmh, th["wind_speed_kmh"]),
        "precip_prob": _score_precip(precip_prob_pct, th["precip_prob_pct"]),
        "hotspots_upwind": _score_hotspots(hotspot_count, th["hotspots_upwind"]),
        "season": _score_season(month, th["season_by_month"]),
        "boundary_layer_height": _score_blh(boundary_layer_height_m, th["boundary_layer_height_m"]),
    }

    raw_inputs: dict[str, Any] = {
        "pm25": pm25,
        "wind_speed": wind_speed_kmh,
        "precip_prob": precip_prob_pct,
        "hotspots_upwind": hotspot_count,
        "season": month,
        "boundary_layer_height": boundary_layer_height_m,
    }

    total_possible_w = sum(float(v) for v in weights.values())
    available_w = sum(float(weights[k]) for k, v in factor_scores.items() if v is not None)

    if available_w <= 0.0:
        final_score = 0.0
    else:
        final_score = sum(
            (float(weights[k]) / available_w) * float(v)
            for k, v in factor_scores.items()
            if v is not None
        )
    final_score = round(final_score, 2)

    avail_ratio = (available_w / total_possible_w) if total_possible_w > 0 else 0.0
    decay_map = rc["confidence"]["horizon_decay"]
    decay = float(decay_map.get(str(horizon_days), 0.5))
    penalty = float(rc["confidence"].get("calm_wind_penalty", 0.0)) if used_calm_hotspot else 0.0
    conf_pct = round(max(0.0, min(100.0, avail_ratio * max(0.1, decay - penalty) * 100.0)), 1)

    conf_labels = rc["confidence"]["labels"]
    if conf_pct >= float(conf_labels["high_gte"]):
        conf_label = "สูง"
    elif conf_pct >= float(conf_labels["moderate_gte"]):
        conf_label = "ปานกลาง"
    else:
        conf_label = "ต่ำ"

    level = _classify_risk_level(final_score, rc["levels"])
    breakdown: dict[str, Any] = {}
    for k, w in weights.items():
        sc = factor_scores[k]
        norm_w = (float(w) / available_w) if (sc is not None and available_w > 0) else 0.0
        breakdown[k] = {
            "raw": raw_inputs[k],
            "factor_score": sc,
            "base_weight": float(w),
            "effective_weight": round(norm_w, 4),
            "contribution": round(norm_w * sc, 2) if sc is not None else None,
        }
    if used_calm_hotspot:
        breakdown["hotspot_note"] = "ลมนิ่งหรือไม่มีทิศลม — นับจุดความร้อนรอบทิศในรัศมีใกล้"

    causes = _estimate_causes(
        month=month,
        wind_speed_kmh=wind_speed_kmh,
        precip_prob_pct=precip_prob_pct,
        hotspot_count=hotspot_count,
        used_calm_hotspot=used_calm_hotspot,
        blh_m=boundary_layer_height_m,
        province_code=province_code,
        local_hour=local_hour,
        causes_cfg=rc["causes"],
    )

    label_map = {0: "วันนี้", 1: "พรุ่งนี้", 2: "อีก 2 วัน", 3: "อีก 3 วัน"}
    return RiskItem(
        date=target_date,
        date_th=format_thai_date(target_date),
        horizon_days=horizon_days,
        label=label_map[horizon_days],
        score=final_score,
        level_key=level["key"],
        level_label_th=level["label_th"],
        bg_hex=level["bg_hex"],
        text_hex=level["text_hex"],
        confidence_pct=conf_pct,
        confidence_label_th=conf_label,
        causes=causes,
        breakdown=breakdown,
    )


def evaluate_alert(pm25_level_key: str, forecast_items: list[RiskItem], cfg: dict[str, Any] | None = None) -> tuple[bool, str | None]:
    rc = cfg or load_risk_config()
    alert_cfg = rc["alert_rules"]
    reasons: list[str] = []
    if pm25_level_key in set(alert_cfg["pm25_level_keys"]):
        reasons.append("ค่าฝุ่นปัจจุบันอยู่ในระดับเริ่มมีผลกระทบต่อสุขภาพขึ้นไป (สีส้ม/แดง)")
    risk_thr = float(alert_cfg["risk_score_gte"])
    high_days = [f for f in forecast_items if f.score >= risk_thr]
    if high_days:
        top = max(high_days, key=lambda x: x.score)
        reasons.append(f"ความเสี่ยงล่วงหน้า ({top.label}) สูงถึง {top.score:.0f}/100 ({top.level_label_th})")
    if reasons:
        return True, " • ".join(reasons)
    return False, None
