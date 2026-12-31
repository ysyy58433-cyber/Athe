from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.api.routes_admin import router as admin_router
from app.api.routes_auth import router as auth_router
from app.api.routes_security import router as security_router
from app.core.config import get_settings
from app.core.security import utcnow
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import Tenant
from app.services.rbac_service import ensure_default_rbac


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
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
app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {"status": "ok"}


api = FastAPI(title=settings.app_name + " API")
api.include_router(auth_router)
api.include_router(security_router)
api.include_router(admin_router)
app.mount(settings.api_v1_prefix, api)
