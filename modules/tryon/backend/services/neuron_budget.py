"""
Local daily Neuron budget for Cloudflare Workers AI (Free plan only).

Cloudflare's Workers Free plan includes 10,000 Neurons per day and resets at
00:00 UTC. On the Free plan, requests beyond that fail with error 3036; on the
Paid plan they would be billed. This module makes the backend refuse a request
*before* it is sent if the estimated cost would push the day's usage past the
limit, so the app never relies on Cloudflare to stop it and never generates
billable usage even if the account were upgraded by mistake.

Usage is persisted to a small JSON file so restarts don't reset the counter.
The lock is process-local: run the backend with a single worker process.

Environment variables:
  NEURON_DAILY_LIMIT  Optional. Lowers the daily cap. Values above 10,000 are
                      clamped to 10,000; the cap can never be raised.
  NEURON_USAGE_FILE   Optional. Path of the usage ledger
                      (default: backend/.neuron_usage.json locally,
                      /tmp/.neuron_usage.json on Vercel).
"""

from __future__ import annotations

import json
import os
import threading
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

# Cloudflare Workers Free plan allocation. Hard ceiling — never configurable upwards.
FREE_TIER_DAILY_NEURONS = 10_000

_DEFAULT_USAGE_FILE = Path(__file__).resolve().parent.parent / ".neuron_usage.json"
_SERVERLESS_USAGE_DIR = Path("/tmp")
_lock = threading.Lock()


class NeuronQuotaExceeded(Exception):
    """Raised when a request would exceed the free daily Neuron allocation."""

    def __init__(self, message: str, used: float, limit: int, requested: float):
        super().__init__(message)
        self.used = used
        self.limit = limit
        self.requested = requested


def _utc_today() -> str:
    return datetime.now(timezone.utc).date().isoformat()


def daily_limit() -> int:
    """Effective daily cap: NEURON_DAILY_LIMIT if set and lower, else 10,000."""
    raw = os.getenv("NEURON_DAILY_LIMIT", "").strip()
    if not raw:
        return FREE_TIER_DAILY_NEURONS
    try:
        value = int(float(raw))
    except ValueError:
        return FREE_TIER_DAILY_NEURONS
    return max(0, min(value, FREE_TIER_DAILY_NEURONS))


def _usage_path() -> Path:
    raw = os.getenv("NEURON_USAGE_FILE", "").strip()
    if os.getenv("VERCEL", "").strip().lower() in {"1", "true", "yes"} or os.getenv("VERCEL_ENV", "").strip():
        # Vercel's project directory is read-only. Preserve a configured
        # filename where possible, but always place runtime state in /tmp.
        filename = Path(raw).name if raw else _DEFAULT_USAGE_FILE.name
        return _SERVERLESS_USAGE_DIR / filename
    return Path(raw) if raw else _DEFAULT_USAGE_FILE


def _read(path: Path) -> dict:
    today = _utc_today()
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError, OSError):
        data = {}
    if not isinstance(data, dict):
        data = {}
    if data.get("date") != today:
        # New UTC day (or no/corrupt ledger) — start fresh.
        return {"date": today, "neurons_used": 0.0, "requests": 0, "exhausted": False}
    data.setdefault("neurons_used", 0.0)
    data.setdefault("requests", 0)
    data.setdefault("exhausted", False)
    return data


def _write(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
    os.replace(tmp, path)  # atomic on the same filesystem


@dataclass(frozen=True)
class Reservation:
    date: str
    neurons: float


def status() -> dict:
    """Current usage snapshot (safe to expose via the health endpoint)."""
    limit = daily_limit()
    with _lock:
        data = _read(_usage_path())
    used = limit if data["exhausted"] else data["neurons_used"]
    return {
        "date_utc": data["date"],
        "neurons_used": round(min(used, limit), 2),
        "neurons_limit": limit,
        "neurons_remaining": round(max(0.0, limit - used), 2),
        "requests_today": data["requests"],
        "resets_at": "00:00 UTC",
    }


def reserve(neurons: float) -> Reservation:
    """
    Reserve `neurons` from today's budget before calling Cloudflare.
    Raises NeuronQuotaExceeded if the reservation would exceed the limit.
    """
    limit = daily_limit()
    path = _usage_path()
    with _lock:
        data = _read(path)
        used = float(limit) if data["exhausted"] else float(data["neurons_used"])
        if used + neurons > limit:
            raise NeuronQuotaExceeded(
                "The free daily Workers AI allowance is used up "
                f"({used:,.0f} of {limit:,} Neurons used; this edit needs about "
                f"{neurons:,.0f}). It resets at 00:00 UTC. Paid usage is disabled "
                "for this app, so nothing was sent to Cloudflare and nothing was billed.",
                used=used, limit=limit, requested=neurons,
            )
        data["neurons_used"] = used + neurons
        data["requests"] += 1
        _write(path, data)
        return Reservation(date=data["date"], neurons=neurons)


def release(reservation: Reservation) -> None:
    """Give back a reservation for a request Cloudflare did not run."""
    path = _usage_path()
    with _lock:
        data = _read(path)
        if data["date"] != reservation.date or data["exhausted"]:
            return
        data["neurons_used"] = max(0.0, float(data["neurons_used"]) - reservation.neurons)
        data["requests"] = max(0, int(data["requests"]) - 1)
        _write(path, data)


def mark_exhausted() -> None:
    """Cloudflare reported the free allocation is gone — block until the UTC reset."""
    path = _usage_path()
    with _lock:
        data = _read(path)
        data["exhausted"] = True
        _write(path, data)
