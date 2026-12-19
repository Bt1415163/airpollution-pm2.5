"""Optional Inverse Distance Weighting (IDW) PM2.5 estimation."""

from __future__ import annotations

from app.services.levels import round_pm25
from app.services.stations import CachedStation


def estimate_pm25_idw(
    nearby_stations: list[tuple[CachedStation, float]],
    power: float = 2.0,
    min_stations: int = 2,
    min_distance_km: float = 0.5,
) -> float | None:
    """Estimate PM2.5 using IDW from at least min_stations fresh nearby stations."""
    valid = [(st, d) for st, d in nearby_stations if st.latest_pm25 is not None]
    if len(valid) < min_stations:
        return None
    weighted_sum = 0.0
    weight_total = 0.0
    for st, dist in valid:
        w = 1.0 / (max(dist, min_distance_km) ** power)
        weighted_sum += w * float(st.latest_pm25)  # type: ignore[arg-type]
        weight_total += w
    if weight_total <= 0.0:
        return None
    return round_pm25(weighted_sum / weight_total, 1)
