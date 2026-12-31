from __future__ import annotations

import re

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import utcnow
from app.models.auth import Tenant, User
from app.schemas.auth import RegisterIn
from app.services.rbac_service import ensure_default_rbac


def normalize_email(email: str) -> str:
    return email.strip().lower()


def slugify(name: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "-", name.strip().lower()).strip("-")
    return s or "organization"


def default_tenant_name(email: str) -> str:
    domain = email.split("@")[-1]
    base = re.sub(r"[^a-z0-9]", "", domain.split(".")[0].lower()) or "organization"
    return f"{base.capitalize()} Organization"


def get_or_create_default_tenant(db: Session, *, name: str | None = None) -> Tenant:
    tenant = db.scalar(select(Tenant).where(Tenant.slug == "default"))
    if tenant:
        return tenant
    now = utcnow()
    tenant = Tenant(name=name or "Default Tenant", slug="default", is_active=True, settings_json="{}", created_at=now, updated_at=now)
    db.add(tenant)
    db.flush()
    ensure_default_rbac(db, tenant_id=tenant.id)
    return tenant


def resolve_tenant_for_registration(db: Session, payload: RegisterIn) -> Tenant:
    settings = get_settings()
    if not settings.tenant_mode_enabled:
        return get_or_create_default_tenant(db)
    name = payload.tenant_name or default_tenant_name(normalize_email(payload.email))
    slug_base = slugify(name)
    slug = slug_base
    i = 1
    while db.scalar(select(Tenant).where(Tenant.slug == slug)) is not None:
        i += 1
        slug = f"{slug_base}-{i}"
    now = utcnow()
    tenant = Tenant(name=name, slug=slug, is_active=True, settings_json="{}", created_at=now, updated_at=now)
    db.add(tenant)
    db.flush()
    ensure_default_rbac(db, tenant_id=tenant.id)
    return tenant


def resolve_tenant_for_login(db: Session, *, email: str, tenant_id: str | None) -> Tenant:
    if get_settings().tenant_mode_enabled:
        if tenant_id:
            tenant = db.get(Tenant, tenant_id)
            if not tenant or not tenant.is_active:
                raise HTTPException(status_code=400, detail="Invalid tenant")
            return tenant
        matches = list(db.scalars(select(User).where(User.email == normalize_email(email))).all())
        if len(matches) == 1:
            tenant = db.get(Tenant, matches[0].tenant_id)
            if tenant:
                return tenant
        raise HTTPException(status_code=400, detail="tenant_id is required when TENANT_MODE=enabled")
    return get_or_create_default_tenant(db)
