"""
catalogue_service.py
--------------------
Loads the costume catalogue (assets/catalogue.json) and provides search,
filtering, grouping and lookup.

Costume schema (see catalogue.json):
    id, name, aesthetic, description, image (path or null), tryon_id (or null),
    highlights [str], components [{id, name, type, search_keywords}]
"""

import json
import logging
import os
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

_DEFAULT_PATH = Path(__file__).resolve().parents[2] / "assets" / "catalogue.json"

# Display order used by the frontend; unknown aesthetics are appended.
AESTHETIC_ORDER = ["gothic", "horror", "fantasy", "cute"]


def catalogue_path() -> Path:
    override = os.environ.get("CATALOGUE_PATH", "").strip()
    return Path(override) if override else _DEFAULT_PATH


@lru_cache(maxsize=4)
def _load(path_str: str, mtime: float) -> tuple[dict, ...]:
    with open(path_str, "r", encoding="utf-8") as f:
        data = json.load(f)
    costumes = data.get("costumes", [])
    if not isinstance(costumes, list):
        raise ValueError("catalogue.json: 'costumes' must be a list")
    return tuple(costumes)


def load_costumes() -> list[dict[str, Any]]:
    """All costumes. Re-reads the file when it changes on disk."""
    path = catalogue_path()
    return [dict(c) for c in _load(str(path), path.stat().st_mtime)]


def _search_text(costume: dict) -> str:
    parts = [costume.get("name", ""), costume.get("aesthetic", ""), costume.get("description", "")]
    parts += costume.get("highlights", [])
    for comp in costume.get("components", []):
        parts += [comp.get("name", ""), comp.get("type", "")]
        parts += comp.get("search_keywords", [])
    return " ".join(parts).lower()


def filter_costumes(
    costumes: list[dict],
    q: str = "",
    aesthetic: str = "",
    component_type: str = "",
    tryon_only: bool = False,
) -> list[dict]:
    """
    Case-insensitive filtering. Every word in `q` must appear somewhere in the
    costume's name, aesthetic, description, highlights or components.
    """
    words = [w for w in re.split(r"\s+", (q or "").strip().lower()) if w]
    aesthetic = (aesthetic or "").strip().lower()
    component_type = (component_type or "").strip().lower()

    out = []
    for c in costumes:
        if aesthetic and c.get("aesthetic", "").lower() != aesthetic:
            continue
        if component_type and component_type not in {
            comp.get("type", "").lower() for comp in c.get("components", [])
        }:
            continue
        if tryon_only and not c.get("tryon_id"):
            continue
        if words:
            text = _search_text(c)
            if not all(w in text for w in words):
                continue
        out.append(c)
    return out


def ordered_aesthetics(costumes: list[dict]) -> list[str]:
    present = {c.get("aesthetic", "") for c in costumes if c.get("aesthetic")}
    return [a for a in AESTHETIC_ORDER if a in present] + sorted(present - set(AESTHETIC_ORDER))


def group_by_aesthetic(costumes: list[dict]) -> dict[str, list[dict]]:
    """{aesthetic: [costume, ...]} in display order (Person 2A's original contract)."""
    grouped: dict[str, list[dict]] = {a: [] for a in ordered_aesthetics(costumes)}
    for c in costumes:
        grouped.setdefault(c.get("aesthetic", "other"), []).append(c)
    return grouped


def facets(costumes: list[dict]) -> dict[str, Any]:
    """Counts used to build the filter UI (computed over the full catalogue)."""
    aesthetic_counts: dict[str, int] = {}
    type_counts: dict[str, int] = {}
    for c in costumes:
        aesthetic_counts[c.get("aesthetic", "")] = aesthetic_counts.get(c.get("aesthetic", ""), 0) + 1
        for t in {comp.get("type", "") for comp in c.get("components", [])}:
            type_counts[t] = type_counts.get(t, 0) + 1
    return {
        "aesthetics": [{"id": a, "count": aesthetic_counts[a]} for a in ordered_aesthetics(costumes)],
        "component_types": [{"id": t, "count": n} for t, n in sorted(type_counts.items())],
        "tryon_available": sum(1 for c in costumes if c.get("tryon_id")),
        "total": len(costumes),
    }


def get_costume(costume_id: str) -> dict | None:
    return next((c for c in load_costumes() if c.get("id") == costume_id), None)
