"""Search router (local areas DB + Open-Meteo Geocoding API)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db import get_db
from app.models import User
from app.rate_limit import enforce_rate_limit
from app.schemas import SearchResultItem
from app.services.geocode import search_places

router = APIRouter(prefix="/api", tags=["search"])


@router.get("/search", response_model=list[SearchResultItem])
async def search(
    request: Request,
    q: str = Query(..., min_length=2, max_length=100),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SearchResultItem]:
    enforce_rate_limit(request, "search", limit=30, window_seconds=60)
    return await search_places(db, q, limit=10)
