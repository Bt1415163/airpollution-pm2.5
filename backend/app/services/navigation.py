"""Safe navigation link builders (Google Maps & OpenStreetMap)."""

from __future__ import annotations

from app.schemas import NavigationLinks


def build_navigation_links(
    target_lat: float,
    target_lon: float,
    station_lat: float | None = None,
    station_lon: float | None = None,
) -> NavigationLinks:
    t_lat, t_lon = f"{float(target_lat):.6f}", f"{float(target_lon):.6f}"
    loc_gm = f"https://www.google.com/maps/dir/?api=1&destination={t_lat},{t_lon}"
    loc_osm = f"https://www.openstreetmap.org/directions?route=;{t_lat},{t_lon}"
    st_gm = None
    st_osm = None
    if station_lat is not None and station_lon is not None:
        s_lat, s_lon = f"{float(station_lat):.6f}", f"{float(station_lon):.6f}"
        st_gm = f"https://www.google.com/maps/dir/?api=1&destination={s_lat},{s_lon}"
        st_osm = f"https://www.openstreetmap.org/directions?route=;{s_lat},{s_lon}"
    return NavigationLinks(
        to_location_google_maps=loc_gm,
        to_location_osm=loc_osm,
        to_station_google_maps=st_gm,
        to_station_osm=st_osm,
    )
