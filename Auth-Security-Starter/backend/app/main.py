from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import select, text

from app.api.routes_admin import router as admin_router
from app.api.routes_auth import router as auth_router
from app.api.routes_security import router as security_router
from app.api.routes_system import router as system_router
from app.core.config import get_settings
from app.core.security import utcnow
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import Tenant
from app.services.rbac_service import ensure_default_rbac

logger = logging.getLogger("athe.app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    if not settings.is_production:
        Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if not settings.tenant_mode_enabled:
            tenant = db.scalar(select(Tenant).where(Tenant.slug == "default"))
            if tenant is None:
                now = utcnow()
                tenant = Tenant(name="Default Tenant", slug="default", is_active=True, created_at=now, updated_at=now)
                db.add(tenant)
                db.flush()
            ensure_default_rbac(db, tenant_id=tenant.id)
            db.commit()
    finally:
        db.close()
    yield


settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    lifespan=lifespan,
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.trusted_hosts_list)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-CSRF-Token", "X-Requested-With"],
)


@app.middleware("http")
async def security_headers_and_body_limit(request: Request, call_next):
    settings = get_settings()
    max_bytes = settings.max_request_body_bytes
    content_length = request.headers.get("content-length")
    if content_length and content_length.isdigit() and int(content_length) > max_bytes:
        return JSONResponse(status_code=413, content={"detail": "Request body too large"})

    if request.method in {"POST", "PUT", "PATCH"}:
        received = 0
        body_chunks: list[bytes] = []
        more_body = True
        while more_body:
            message = await request.receive()
            if message["type"] == "http.disconnect":
                return JSONResponse(status_code=400, content={"detail": "Client disconnected"})
            if message["type"] != "http.request":
                async def passthrough_receive():
                    return message

                request._receive = passthrough_receive
                response = await call_next(request)
                return _apply_security_headers(request, response, settings)

            chunk = message.get("body", b"")
            received += len(chunk)
            if received > max_bytes:
                return JSONResponse(status_code=413, content={"detail": "Request body too large"})
            body_chunks.append(chunk)
            more_body = bool(message.get("more_body", False))

        body = b"".join(body_chunks)
        body_sent = False

        async def replay_receive():
            nonlocal body_sent
            if body_sent:
                return {"type": "http.request", "body": b"", "more_body": False}
            body_sent = True
            return {"type": "http.request", "body": body, "more_body": False}

        request._receive = replay_receive
        # Keep Starlette Request cache consistent for downstream consumers.
        request._body = body  # type: ignore[attr-defined]
        request._stream_consumed = False  # type: ignore[attr-defined]

    response = await call_next(request)
    return _apply_security_headers(request, response, settings)


def _apply_security_headers(request: Request, response, settings):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Cache-Control"] = "no-store"
    if settings.refresh_token_cookie_secure:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    path = request.url.path
    if path not in {"/docs", "/openapi.json", "/redoc"}:
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
    return response


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={"detail": "Validation error", "errors": [{"loc": list(e["loc"]), "msg": e["msg"]} for e in exc.errors()]},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/health/ready")
def health_ready():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
    finally:
        db.close()
    if settings.is_production:
        from app.core.startup_health import check_redis_ready

        try:
            check_redis_ready(settings)
        except Exception:
            raise HTTPException(status_code=503, detail="Redis unavailable")
    return {"status": "ready"}


prefix = settings.api_v1_prefix
app.include_router(auth_router, prefix=prefix)
app.include_router(security_router, prefix=prefix)
app.include_router(admin_router, prefix=prefix)
app.include_router(system_router, prefix=prefix)
