"""Authentication, Argon2id password hashing, JWT cookie session & role guards.

Isolated so auth can be swapped to Supabase Auth in a future version without changing routers.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.exceptions import AppError
from app.models import User
from app.schemas import UserPublic

_ph = PasswordHasher()


def hash_password(password: str) -> str:
    return _ph.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _ph.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError, Exception):
        return False


def password_needs_rehash(password_hash: str) -> bool:
    try:
        return _ph.check_needs_rehash(password_hash)
    except Exception:
        return False


def create_access_token(user: User) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    exp = now + timedelta(hours=settings.jwt_expire_hours)
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "tv": int(user.token_version),
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm="HS256")


def decode_access_token(token: str) -> dict:
    settings = get_settings()
    try:
        return jwt.decode(token, settings.jwt_secret_key, algorithms=["HS256"])
    except jwt.PyJWTError as exc:
        raise AppError(401, "UNAUTHORIZED", "เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่") from exc


def set_session_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.cookie_name,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
        max_age=settings.jwt_expire_hours * 3600,
    )


def clear_session_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        key=settings.cookie_name,
        path="/",
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
    )


def to_public_user(user: User) -> UserPublic:
    return UserPublic(
        id=str(user.id),
        email=user.email,
        display_name=user.display_name,
        role=user.role,  # type: ignore[arg-type]
        user_group=user.user_group,  # type: ignore[arg-type]
        consent_at=user.consent_at,
        privacy_policy_version=user.privacy_policy_version,
    )


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    settings = get_settings()
    token = request.cookies.get(settings.cookie_name)
    if not token:
        raise AppError(401, "UNAUTHORIZED", "กรุณาเข้าสู่ระบบก่อนใช้งาน")
    payload = decode_access_token(token)
    sub = payload.get("sub")
    tv = payload.get("tv")
    if not sub or tv is None:
        raise AppError(401, "UNAUTHORIZED", "เซสชันไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่")
    try:
        user_uuid = uuid.UUID(str(sub))
    except ValueError as exc:
        raise AppError(401, "UNAUTHORIZED", "เซสชันไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่") from exc

    user = db.execute(select(User).where(User.id == user_uuid)).scalar_one_or_none()
    if user is None or int(user.token_version) != int(tv):
        raise AppError(401, "UNAUTHORIZED", "เซสชันหมดอายุหรือถูกยกเลิก กรุณาเข้าสู่ระบบใหม่")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise AppError(403, "FORBIDDEN", "คุณไม่มีสิทธิ์เข้าถึงส่วนของผู้ดูแลระบบ")
    return user
