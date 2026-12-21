"""Authentication and PDPA account management endpoints."""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import (
    clear_session_cookie,
    create_access_token,
    decode_access_token,
    get_current_user,
    hash_password,
    password_needs_rehash,
    set_session_cookie,
    to_public_user,
    verify_password,
)
from app.config import get_settings
from app.db import get_db
from app.exceptions import AppError
from app.models import User
from app.rate_limit import enforce_rate_limit
from app.schemas import DeleteAccountRequest, LoginRequest, SignupRequest, UserEnvelope

router = APIRouter(prefix="/api/auth", tags=["auth"])

GENERIC_INVALID_CREDS_MSG = "อีเมลหรือรหัสผ่านไม่ถูกต้อง หากยังไม่มีบัญชี กรุณาสมัครสมาชิก"


@router.post("/signup", response_model=UserEnvelope, status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest, request: Request, response: Response, db: Session = Depends(get_db)) -> UserEnvelope:
    settings = get_settings()
    enforce_rate_limit(request, "auth_signup", limit=settings.login_rate_limit_per_min, window_seconds=60)

    if payload.consent_location is not True:
        raise AppError(
            422,
            "CONSENT_REQUIRED",
            "กรุณายินยอมให้ระบบใช้ตำแหน่งของอุปกรณ์เพื่อแสดงค่าฝุ่นในพื้นที่ของคุณก่อนสมัครสมาชิก",
        )

    existing = db.execute(select(User).where(User.email == payload.email)).scalar_one_or_none()
    if existing is not None:
        raise AppError(409, "EMAIL_EXISTS", "อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบหรือใช้อีเมลอื่น")

    now = datetime.now(timezone.utc)
    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        display_name=payload.display_name,
        role="user",
        user_group=payload.user_group,
        consent_at=now,
        privacy_policy_version=settings.privacy_policy_version,
        failed_login_attempts=0,
        token_version=1,
        last_login_at=now,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AppError(409, "EMAIL_EXISTS", "อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบหรือใช้อีเมลอื่น") from exc
    db.refresh(user)

    token = create_access_token(user)
    set_session_cookie(response, token)
    return UserEnvelope(user=to_public_user(user))


@router.post("/login", response_model=UserEnvelope)
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)) -> UserEnvelope:
    settings = get_settings()
    enforce_rate_limit(request, "auth_login", limit=settings.login_rate_limit_per_min, window_seconds=60)

    user = db.execute(select(User).where(User.email == payload.email)).scalar_one_or_none()
    now = datetime.now(timezone.utc)

    if user is None:
        # Constant-ish delay? Verify dummy hash avoided for simplicity; generic message prevents enumeration
        raise AppError(401, "INVALID_CREDENTIALS", GENERIC_INVALID_CREDS_MSG)

    if user.locked_until is not None and user.locked_until > now:
        remaining_sec = max(1, int((user.locked_until - now).total_seconds()))
        mins = max(1, math.ceil(remaining_sec / 60))
        raise AppError(
            423,
            "ACCOUNT_LOCKED",
            f"บัญชีถูกล็อกชั่วคราวเนื่องจากเข้าสู่ระบบผิดหลายครั้ง กรุณารอประมาณ {mins} นาทีแล้วลองใหม่",
        )

    if not verify_password(user.password_hash, payload.password):
        attempts = int(user.failed_login_attempts or 0) + 1
        user.failed_login_attempts = attempts
        if attempts >= settings.login_max_failed_attempts:
            user.locked_until = now + timedelta(minutes=settings.login_lockout_minutes)
            user.failed_login_attempts = 0
            db.commit()
            raise AppError(
                423,
                "ACCOUNT_LOCKED",
                f"เข้าสู่ระบบผิดครบ {settings.login_max_failed_attempts} ครั้ง บัญชีถูกล็อกชั่วคราว {settings.login_lockout_minutes} นาที",
            )
        db.commit()
        raise AppError(401, "INVALID_CREDENTIALS", GENERIC_INVALID_CREDS_MSG)

    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = now
    if password_needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)
    db.commit()
    db.refresh(user)

    token = create_access_token(user)
    set_session_cookie(response, token)
    return UserEnvelope(user=to_public_user(user))


@router.post("/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)) -> dict[str, str]:
    settings = get_settings()
    token = request.cookies.get(settings.cookie_name)
    if token:
        try:
            payload = decode_access_token(token)
            import uuid

            user_id = uuid.UUID(str(payload.get("sub")))
            user = db.execute(select(User).where(User.id == user_id)).scalar_one_or_none()
            if user is not None:
                user.token_version = int(user.token_version) + 1
                db.commit()
        except Exception:
            # Always clear cookie cleanly even if token was already expired/invalid
            db.rollback()
    clear_session_cookie(response)
    return {"status": "logged_out"}


@router.get("/me", response_model=UserEnvelope)
def me(user: User = Depends(get_current_user)) -> UserEnvelope:
    return UserEnvelope(user=to_public_user(user))


@router.delete("/me")
def delete_me(
    payload: DeleteAccountRequest,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    if not verify_password(user.password_hash, payload.password):
        raise AppError(401, "INVALID_CREDENTIALS", "รหัสผ่านไม่ถูกต้อง ไม่สามารถลบบัญชีได้")
    db.delete(user)
    db.commit()
    clear_session_cookie(response)
    return {"status": "deleted"}
