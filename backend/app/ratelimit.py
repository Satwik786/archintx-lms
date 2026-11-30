"""Tiny in-memory login throttle (per email + client IP).

Good enough for a single-process demo. For several workers/instances use a shared
store (Redis) instead; the interface below stays the same.
"""
import time
from collections import defaultdict

from .errors import AppError

MAX_FAILURES = 5
WINDOW_SECONDS = 15 * 60
_failures: dict[str, list[float]] = defaultdict(list)


def _recent(key: str) -> list[float]:
    cutoff = time.time() - WINDOW_SECONDS
    _failures[key] = [t for t in _failures[key] if t > cutoff]
    return _failures[key]


def check(key: str) -> None:
    if len(_recent(key)) >= MAX_FAILURES:
        raise AppError(429, "too_many_attempts", "Too many failed sign-in attempts. Please wait 15 minutes and try again.")


def record_failure(key: str) -> None:
    _recent(key).append(time.time())


def clear(key: str | None = None) -> None:
    _failures.pop(key, None) if key else _failures.clear()
