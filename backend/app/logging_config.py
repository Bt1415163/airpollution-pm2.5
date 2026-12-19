"""Logging configuration with secret and coordinate redaction (PDPA 2562)."""

from __future__ import annotations

import logging
import re
from typing import Pattern

_REDACTION_PATTERNS: list[tuple[Pattern[str], str]] = [
    (re.compile(r"([?&](?:lat|lon|latitude|longitude)=)[^&\s\"]+", re.IGNORECASE), r"\1**REDACTED**"),
    (re.compile(r"((?:password|passwd|pwd|secret|token|jwt|api[_-]?key|map[_-]?key|cookie|set-cookie|authorization)[\"']?\s*[:=]\s*[\"']?)[^\"&\s,;}\]]+", re.IGNORECASE), r"\1**REDACTED**"),
    (re.compile(r"(postgresql(?:\+\w+)?://[^:\s]+:)[^@\s]+(@)", re.IGNORECASE), r"\1**REDACTED**\2"),
    (re.compile(r"(/api/area/csv/)[^/\s]+(/)", re.IGNORECASE), r"\1**REDACTED**\2"),
]


def redact_sensitive_text(text: str) -> str:
    result = text
    for pattern, repl in _REDACTION_PATTERNS:
        result = pattern.sub(repl, result)
    return result


class SensitiveDataFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        try:
            rendered = record.getMessage()
        except Exception:
            rendered = str(record.msg)
        redacted = redact_sensitive_text(rendered)
        if redacted != rendered:
            record.msg = redacted
            record.args = ()
        return True


def configure_logging(level: str = "INFO") -> None:
    log_level = getattr(logging, level.upper(), logging.INFO)
    redactor = SensitiveDataFilter()

    root = logging.getLogger()
    root.setLevel(log_level)
    if not root.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(
            logging.Formatter("%(asctime)s | %(levelname)s | %(name)s | %(message)s")
        )
        root.addHandler(handler)

    for handler in root.handlers:
        handler.addFilter(redactor)

    for logger_name in ("uvicorn", "uvicorn.error", "uvicorn.access", "httpx", "apscheduler"):
        lg = logging.getLogger(logger_name)
        lg.addFilter(redactor)
        for h in lg.handlers:
            h.addFilter(redactor)
