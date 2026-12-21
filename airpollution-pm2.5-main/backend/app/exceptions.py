"""Standardized JSON error responses."""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError, SQLAlchemyError


class AppError(Exception):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def error_response(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message}},
    )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        return error_response(exc.status_code, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        first_msg = "ข้อมูลที่ส่งมาไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง"
        code = "VALIDATION_ERROR"
        for err in exc.errors():
            loc = ".".join(str(x) for x in err.get("loc", []))
            if "forecast_days" in loc:
                code = "FORECAST_HORIZON_EXCEEDED"
                first_msg = "ระบบรองรับการพยากรณ์ล่วงหน้าได้ไม่เกิน 3 วันเท่านั้น"
                break
            if any(k in loc for k in ("lat", "lon")):
                code = "INVALID_COORDINATES"
                first_msg = "พิกัดอยู่นอกขอบเขตประเทศไทยที่ระบบรองรับ (ละติจูด 5.0–21.0, ลองจิจูด 97.0–106.0)"
                break
            if "consent_location" in loc:
                code = "CONSENT_REQUIRED"
                first_msg = "กรุณายินยอมให้ระบบใช้ตำแหน่งของอุปกรณ์ก่อนสมัครสมาชิก"
                break
            if "password" in loc:
                first_msg = "รหัสผ่านต้องมีความยาว 8–128 ตัวอักษร"
                break
            if "email" in loc:
                first_msg = "รูปแบบอีเมลไม่ถูกต้อง"
                break
        return error_response(422, code, first_msg)

    @app.exception_handler(OperationalError)
    async def handle_db_operational(_request: Request, _exc: OperationalError) -> JSONResponse:
        return error_response(
            503,
            "DATABASE_UNAVAILABLE",
            "ไม่สามารถเชื่อมต่อฐานข้อมูลได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง",
        )

    @app.exception_handler(SQLAlchemyError)
    async def handle_db_error(_request: Request, _exc: SQLAlchemyError) -> JSONResponse:
        return error_response(
            500,
            "DATABASE_ERROR",
            "เกิดข้อผิดพลาดในการเข้าถึงฐานข้อมูล กรุณาลองใหม่อีกครั้ง",
        )

    @app.exception_handler(Exception)
    async def handle_unexpected(_request: Request, _exc: Exception) -> JSONResponse:
        return error_response(
            500,
            "INTERNAL_ERROR",
            "เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง",
        )
