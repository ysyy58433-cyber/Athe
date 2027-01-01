from __future__ import annotations

import time

from redis import Redis

from app.core.config import Settings


def check_redis_ready(settings: Settings, *, retries: int = 1, delay: float = 0.0) -> None:
    client = Redis.from_url(settings.redis_url, socket_connect_timeout=2, socket_timeout=2)
    last_error: Exception | None = None
    for attempt in range(retries):
        try:
            client.ping()
            return
        except Exception as exc:
            last_error = exc
            if attempt + 1 < retries:
                time.sleep(delay)
    raise RuntimeError(f"Redis connectivity check failed: {type(last_error).__name__}")
