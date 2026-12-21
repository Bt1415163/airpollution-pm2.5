"""Seed areas table (country -> 6 TMD regions -> 77 provinces) idempotently."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.config import load_provinces_geojson, load_regions_config
from app.models import Area


def seed_areas(db: Session) -> dict[str, int]:
    """Upsert Thailand, 6 regions, and 77 provinces using centroids from simplified GeoJSON."""
    regions_cfg = load_regions_config()
    geojson = load_provinces_geojson()

    centroids: dict[str, tuple[float, float]] = {}
    for feat in geojson.get("features", []):
        props = feat.get("properties") or {}
        code = props.get("adm1_code")
        if code:
            centroids[code] = (float(props["centroid_lat"]), float(props["centroid_lon"]))

    # 1. Country
    c_stmt = pg_insert(Area).values(
        level="country",
        parent_id=None,
        code="TH",
        name_th="ประเทศไทย",
        name_en="Thailand",
        lat=13.7563,
        lon=100.5018,
    )
    c_stmt = c_stmt.on_conflict_do_update(
        constraint="uq_areas_level_code",
        set_={"name_th": c_stmt.excluded.name_th, "name_en": c_stmt.excluded.name_en},
    ).returning(Area.id)
    country_id = int(db.execute(c_stmt).scalar_one())

    # 2. Regions
    region_ids: dict[str, int] = {}
    for reg in regions_cfg["regions"]:
        r_stmt = pg_insert(Area).values(
            level="region",
            parent_id=country_id,
            code=reg["code"],
            name_th=reg["name_th"],
            name_en=reg["name_en"],
            lat=float(reg["lat"]),
            lon=float(reg["lon"]),
        )
        r_stmt = r_stmt.on_conflict_do_update(
            constraint="uq_areas_level_code",
            set_={
                "parent_id": r_stmt.excluded.parent_id,
                "name_th": r_stmt.excluded.name_th,
                "name_en": r_stmt.excluded.name_en,
                "lat": r_stmt.excluded.lat,
                "lon": r_stmt.excluded.lon,
            },
        ).returning(Area.id)
        region_ids[reg["code"]] = int(db.execute(r_stmt).scalar_one())

    # 3. Provinces (77)
    prov_count = 0
    for prov in regions_cfg["provinces"]:
        lat, lon = centroids.get(prov["code"], (13.7563, 100.5018))
        p_stmt = pg_insert(Area).values(
            level="province",
            parent_id=region_ids[prov["region"]],
            code=prov["code"],
            name_th=prov["name_th"],
            name_en=prov["name_en"],
            lat=lat,
            lon=lon,
        )
        p_stmt = p_stmt.on_conflict_do_update(
            constraint="uq_areas_level_code",
            set_={
                "parent_id": p_stmt.excluded.parent_id,
                "name_th": p_stmt.excluded.name_th,
                "name_en": p_stmt.excluded.name_en,
                "lat": p_stmt.excluded.lat,
                "lon": p_stmt.excluded.lon,
            },
        )
        db.execute(p_stmt)
        prov_count += 1

    db.commit()
    total = db.execute(select(Area)).scalars().all()
    return {
        "country": 1,
        "regions": len(region_ids),
        "provinces": prov_count,
        "total_areas_in_db": len(total),
    }
