"""Async httpx helper with timeouts, exponential backoff retries, and safe SSL configuration."""

from __future__ import annotations

import asyncio
import logging
import random
from typing import Any

import certifi
import httpx

logger = logging.getLogger(__name__)

RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}


def build_ssl_verify(verify_ssl: bool = True, ca_bundle: str = "") -> bool | str:
    if not verify_ssl:
        logger.warning("SSL verification explicitly disabled via config — use only for controlled local diagnostics!")
        return False
    if ca_bundle and ca_bundle.strip():
        return ca_bundle.strip()
    return certifi.where()


async def request_with_retry(
    client: httpx.AsyncClient,
    method: str,
    url: str,
    *,
    params: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
    max_retries: int = 3,
    base_delay: float = 0.8,
) -> httpx.Response:
    last_exc: Exception | None = None
    for attempt in range(1, max_retries + 1):
        try:
            resp = await client.request(method, url, params=params, headers=headers)
            if resp.status_code in RETRYABLE_STATUS_CODES and attempt < max_retries:
                delay = base_delay * (2 ** (attempt - 1)) + random.uniform(0.05, 0.3)
                logger.warning("HTTP %s from %s (attempt %d/%d), retrying in %.2fs", resp.status_code, url.split("?")[0], attempt, max_retries, delay)
                await asyncio.sleep(delay)
                continue
            resp.raise_for_status()
            return resp
        except (httpx.TimeoutException, httpx.TransportError) as exc:
            last_exc = exc
            if attempt >= max_retries:
                raise
            delay = base_delay * (2 ** (attempt - 1)) + random.uniform(0.05, 0.3)
            logger.warning("Network error %s on %s (attempt %d/%d), retrying in %.2fs", type(exc).__name__, url.split("?")[0], attempt, max_retries, delay)
            await asyncio.sleep(delay)
    if last_exc is not None:
        raise last_exc
    raise RuntimeError("request_with_retry exhausted without response")
