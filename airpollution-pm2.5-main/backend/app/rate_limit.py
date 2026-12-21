"""In-memory sliding-window rate limiter (single-process MVP)."""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from fastapi import Request

from app.exceptions import AppError


class SlidingWindowRateLimiter:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, limit: int, window_seconds: int = 60) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            dq = self._hits[key]
            while dq and dq[0] <= cutoff:
                dq.popleft()
            if len(dq) >= limit:
                retry_after = max(1, int(dq[0] + window_seconds - now))
                return False, retry_after
            dq.append(now)
            # Periodic light cleanup when dict grows
            if len(self._hits) > 5000:
                stale = [k for k, v in self._hits.items() if not v or v[-1] <= cutoff]
                for k in stale:
                    del self._hits[k]
            return True, 0

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


rate_limiter = SlidingWindowRateLimiter()


def get_client_ip(request: Request) -> str:
    # Do not blindly trust X-Forwarded-For unless behind a configured reverse proxy
    return request.client.host if request.client else "unknown"


def enforce_rate_limit(request: Request, bucket: str, limit: int, window_seconds: int = 60) -> None:
    ip = get_client_ip(request)
    allowed, retry_after = rate_limiter.check(f"{bucket}:{ip}", limit=limit, window_seconds=window_seconds)
    if not allowed:
        raise AppError(
            429,
            "RATE_LIMITED",
            f"มีการร้องขอบ่อยเกินไป กรุณารอประมาณ {retry_after} วินาทีแล้วลองใหม่อีกครั้ง",
        )
