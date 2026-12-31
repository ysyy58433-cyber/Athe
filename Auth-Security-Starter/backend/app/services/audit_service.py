from __future__ import annotations

import json
from typing import Any

from fastapi import Request
from sqlalchemy.orm import Session

from app.core.security import utcnow
from app.models.auth import AuditLog


def audit(
    db: Session,
    *,
    action: str,
    tenant_id: str | None = None,
    actor_user_id: str | None = None,
    target_user_id: str | None = None,
    request: Request | None = None,
    metadata: dict[str, Any] | None = None,
) -> None:
    ip = ""
    ua = ""
    if request is not None:
        ip = request.client.host if request.client else ""
        ua = (request.headers.get("user-agent") or "")[:512]
    db.add(
        AuditLog(
            tenant_id=tenant_id,
            actor_user_id=actor_user_id,
            target_user_id=target_user_id,
            action=action,
            ip_address=ip,
            user_agent=ua,
            metadata_json=json.dumps(metadata or {}, ensure_ascii=False),
            created_at=utcnow(),
        )
    )
