"""Simplify geoBoundaries Thailand ADM1 GeoJSON and enrich with Thai names & centroids.

Run from backend/:
    python scripts/prepare_geojson.py
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
RAW_PATH = ROOT / "scripts" / "raw_geo" / "geoBoundaries-THA-ADM1_simplified.geojson"
REGIONS_PATH = ROOT / "app" / "data" / "regions.json"
OUT_PATH = ROOT / "app" / "data" / "thailand_provinces.geojson"


def _round_and_dedup_ring(ring: list[list[float]], decimals: int = 3, min_step: float = 0.008) -> list[list[float]]:
    out: list[list[float]] = []
    for pt in ring:
        x, y = round(float(pt[0]), decimals), round(float(pt[1]), decimals)
        if not out:
            out.append([x, y])
        else:
            dx = x - out[-1][0]
            dy = y - out[-1][1]
            if math.hypot(dx, dy) >= min_step:
                out.append([x, y])
    if len(out) >= 3 and out[0] != out[-1]:
        out.append(out[0][:])
    return out


def _simplify_geometry(geom: dict[str, Any], decimals: int = 3, min_step: float = 0.01) -> dict[str, Any]:
    gtype = geom.get("type")
    coords = geom.get("coordinates", [])
    if gtype == "Polygon":
        new_rings = []
        for idx, ring in enumerate(coords):
            sr = _round_and_dedup_ring(ring, decimals=decimals, min_step=min_step)
            if len(sr) >= 4:
                new_rings.append(sr)
            elif idx == 0:
                new_rings.append(_round_and_dedup_ring(ring, decimals=decimals, min_step=0.0))
        return {"type": "Polygon", "coordinates": new_rings}
    if gtype == "MultiPolygon":
        new_polys = []
        for poly in coords:
            new_rings = []
            for idx, ring in enumerate(poly):
                sr = _round_and_dedup_ring(ring, decimals=decimals, min_step=min_step)
                if len(sr) >= 4:
                    new_rings.append(sr)
                elif idx == 0 and len(ring) >= 4:
                    # Keep small islands only if they cover visible area
                    xs = [p[0] for p in ring]
                    ys = [p[1] for p in ring]
                    if (max(xs) - min(xs)) >= 0.015 or (max(ys) - min(ys)) >= 0.015:
                        new_rings.append(_round_and_dedup_ring(ring, decimals=decimals, min_step=0.0))
            if new_rings:
                new_polys.append(new_rings)
        if not new_polys:
            return geom
        return {"type": "MultiPolygon", "coordinates": new_polys}
    return geom


def _ring_area_centroid(ring: list[list[float]]) -> tuple[float, float, float]:
    area2 = 0.0
    cx = 0.0
    cy = 0.0
    for i in range(len(ring) - 1):
        x0, y0 = ring[i][0], ring[i][1]
        x1, y1 = ring[i + 1][0], ring[i + 1][1]
        cross = x0 * y1 - x1 * y0
        area2 += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    if abs(area2) < 1e-12:
        xs = [p[0] for p in ring]
        ys = [p[1] for p in ring]
        return 0.0, sum(xs) / len(xs), sum(ys) / len(ys)
    return abs(area2) * 0.5, cx / (3.0 * area2), cy / (3.0 * area2)


def _feature_centroid(geom: dict[str, Any]) -> tuple[float, float]:
    gtype = geom.get("type")
    coords = geom.get("coordinates", [])
    best_area = -1.0
    best_xy = (13.75, 100.50)
    polys = [coords] if gtype == "Polygon" else coords
    for poly in polys:
        if not poly:
            continue
        area, cx, cy = _ring_area_centroid(poly[0])
        if area > best_area:
            best_area = area
            best_xy = (cy, cx)  # lat, lon
    return round(best_xy[0], 4), round(best_xy[1], 4)


def main() -> None:
    if not RAW_PATH.exists():
        raise FileNotFoundError(f"Missing raw GeoJSON at {RAW_PATH}")
    raw = json.loads(RAW_PATH.read_text(encoding="utf-8"))
    regions_data = json.loads(REGIONS_PATH.read_text(encoding="utf-8"))
    by_iso = {p["iso"]: p for p in regions_data["provinces"]}

    out_features = []
    seen_codes: set[str] = set()
    for feat in raw["features"]:
        props = feat.get("properties", {})
        iso = props.get("shapeISO", "").strip()
        if iso not in by_iso:
            raise ValueError(f"Unknown shapeISO in GeoJSON: {iso} ({props.get('shapeName')})")
        meta = by_iso[iso]
        seen_codes.add(meta["code"])
        simp_geom = _simplify_geometry(feat["geometry"], decimals=3, min_step=0.015)
        lat, lon = _feature_centroid(simp_geom)
        out_features.append(
            {
                "type": "Feature",
                "properties": {
                    "adm1_code": meta["code"],
                    "iso": iso,
                    "name_th": meta["name_th"],
                    "name_en": meta["name_en"],
                    "region_code": meta["region"],
                    "centroid_lat": lat,
                    "centroid_lon": lon,
                },
                "geometry": simp_geom,
            }
        )

    out_features.sort(key=lambda f: f["properties"]["adm1_code"])
    missing = set(p["code"] for p in regions_data["provinces"]) - seen_codes
    if missing:
        raise ValueError(f"Missing provinces in GeoJSON: {sorted(missing)}")

    fc = {
        "type": "FeatureCollection",
        "name": "thailand_provinces_adm1",
        "attribution": "geoBoundaries (https://www.geoboundaries.org/), ODbL 1.0",
        "features": out_features,
    }
    OUT_PATH.write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_PATH.stat().st_size / 1024.0
    print(f"Wrote {len(out_features)} provinces to {OUT_PATH} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
