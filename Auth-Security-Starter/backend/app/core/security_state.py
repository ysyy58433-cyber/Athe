from __future__ import annotations

import time
from collections import defaultdict, deque

from app.core.config import get_settings

try:
    from redis import Redis
except Exception:
    Redis = None  # type: ignore


class SecurityState:
    def __init__(self) -> None:
        self.settings = get_settings()
        self._memory: dict[str, deque[float]] = defaultdict(deque)
        self._redis = None
        if self.settings.redis_url:
            try:
                if Redis is not None:
                    self._redis = Redis.from_url(self.settings.redis_url, decode_responses=True, socket_connect_timeout=0.2)
                    self._redis.ping()
            except Exception:
                self._redis = None

    def consume_one_time(self, key: str, ttl_seconds: int) -> bool:
        if self._redis is not None:
            try:
                return bool(self._redis.set(key, "1", nx=True, ex=ttl_seconds))
            except Exception:
                if self.settings.is_production and self.settings.rate_limit_fail_closed_in_production:
                    return False
        elif self.settings.is_production and self.settings.rate_limit_fail_closed_in_production:
            return False
        now = time.time()
        q = self._memory[key]
        while q and q[0] <= now - ttl_seconds:
            q.popleft()
        if q:
            return False
        q.append(now)
        return True


security_state = SecurityState()
