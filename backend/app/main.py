"""FastAPI application entrypoint, security middleware, APScheduler lifespan, and static serving."""

from __future__ import annotations

from contextlib import asynccontextmanager
from urllib.parse import urlparse

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import FRONTEND_DIR, get_settings
from app.exceptions import error_response, register_exception_handlers
from app.logging_config import configure_logging
from app.routers import admin, areas, auth, bootstrap, config_public, dashboard, health, search
from app.scheduler import start_scheduler, stop_scheduler

STATE_CHANGING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    configure_logging(settings.log_level)
    settings.validate_runtime_security()
    start_scheduler()
    yield
    stop_scheduler()


def create_app() -> FastAPI:
    settings = get_settings()
    is_prod = settings.app_env.lower() == "production"

    app = FastAPI(
        title="ระบบตรวจ พยากรณ์ และแจ้งเตือนฝุ่น PM2.5 ประเทศไทย",
        version=settings.app_version,
        lifespan=lifespan,
        docs_url=None if is_prod else "/docs",
        redoc_url=None if is_prod else "/redoc",
    )

    register_exception_handlers(app)

    # CORS (never allow * with credentials)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )

    @app.middleware("http")
    async def security_and_csrf_middleware(request: Request, call_next):
        cfg = get_settings()
        # CSRF origin validation for state-changing API calls
        if (
            request.method in STATE_CHANGING_METHODS
            and request.url.path.startswith("/api/")
            and not cfg.testing
        ):
            origin = request.headers.get("origin")
            referer = request.headers.get("referer")
            allowed = set(cfg.allowed_origin_list)
            candidate = origin
            if not candidate and referer:
                parsed = urlparse(referer)
                candidate = f"{parsed.scheme}://{parsed.netloc}" if parsed.scheme and parsed.netloc else None
            if candidate and candidate not in allowed:
                return error_response(403, "CSRF_REJECTED", "คำขอถูกปฏิเสธเนื่องจากแหล่งที่มา (Origin) ไม่ได้รับอนุญาต")

        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(self), camera=(), microphone=()"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' https://unpkg.com https://cdn.jsdelivr.net; "
            "style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com; "
            "font-src 'self' https://fonts.gstatic.com data:; "
            "img-src 'self' data: https://*.tile.openstreetmap.org; "
            "connect-src 'self'; "
            "frame-ancestors 'none';"
        )
        return response

    # Register API routers
    app.include_router(health.router)
    app.include_router(config_public.router)
    app.include_router(auth.router)
    app.include_router(bootstrap.router)
    app.include_router(dashboard.router)
    app.include_router(search.router)
    app.include_router(areas.router)
    app.include_router(admin.router)

    # Serve frontend static files (3 pages only)
    if FRONTEND_DIR.exists():
        app.mount("/css", StaticFiles(directory=str(FRONTEND_DIR / "css")), name="css")
        app.mount("/js", StaticFiles(directory=str(FRONTEND_DIR / "js")), name="js")
        app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIR / "assets")), name="assets")

        @app.get("/", include_in_schema=False)
        @app.get("/index.html", include_in_schema=False)
        def serve_index():
            return FileResponse(str(FRONTEND_DIR / "index.html"))

        @app.get("/loading.html", include_in_schema=False)
        def serve_loading():
            return FileResponse(str(FRONTEND_DIR / "loading.html"))

        @app.get("/app.html", include_in_schema=False)
        def serve_app():
            return FileResponse(str(FRONTEND_DIR / "app.html"))

    return app


app = create_app()
