from __future__ import annotations

import time
from collections import defaultdict, deque
from dataclasses import dataclass

from fastapi import HTTPException, Request, status

from app.core.config import get_settings

try:
    from redis import Redis
except Exception:  # pragma: no cover
    Redis = None  # type: ignore


@dataclass
class RateLimitResult:
    allowed: bool
    remaining: int


class RateLimiter:
    def __init__(self) -> None:
        self.settings = get_settings()
        self._memory: dict[str, deque[float]] = defaultdict(deque)
        self._redis = None
        if self.settings.redis_url:
            try:
                if Redis is not None:
                    self._redis = Redis.from_url(self.settings.redis_url, decode_responses=True)
                    self._redis.ping()
            except Exception:
                self._redis = None

    def _check_memory(self, key: str, limit: int, window_seconds: int) -> RateLimitResult:
        now = time.time()
        q = self._memory[key]
        cutoff = now - window_seconds
        while q and q[0] < cutoff:
            q.popleft()
        if len(q) >= limit:
            return RateLimitResult(False, 0)
        q.append(now)
        return RateLimitResult(True, max(0, limit - len(q)))

    def _check_redis(self, key: str, limit: int, window_seconds: int) -> RateLimitResult:
        assert self._redis is not None
        now = int(time.time())
        bucket = f"rl:{key}:{now // window_seconds}"
        pipe = self._redis.pipeline()
        pipe.incr(bucket)
        pipe.expire(bucket, window_seconds + 5)
        count, _ = pipe.execute()
        count = int(count)
        if count > limit:
            return RateLimitResult(False, 0)
        return RateLimitResult(True, max(0, limit - count))

    def check(self, key: str, limit: int, window_seconds: int = 60) -> RateLimitResult:
        if not self.settings.rate_limit_enabled:
            return RateLimitResult(True, limit)
        if self._redis is not None:
            try:
                return self._check_redis(key, limit, window_seconds)
            except Exception:
                if self.settings.is_production and self.settings.rate_limit_fail_closed_in_production:
                    return RateLimitResult(False, 0)
                return self._check_memory(key, limit, window_seconds)
        if self.settings.is_production and self.settings.rate_limit_fail_closed_in_production:
            # No redis in production => fail closed by default.
            return RateLimitResult(False, 0)
        return self._check_memory(key, limit, window_seconds)


rate_limiter = RateLimiter()


def enforce_rate_limit(request: Request, *, scope: str, limit: int, window_seconds: int = 60) -> None:
    ip = request.client.host if request.client else "unknown"
    key = f"{scope}:{ip}"
    res = rate_limiter.check(key, limit=limit, window_seconds=window_seconds)
    if not res.allowed:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Rate limit exceeded")
