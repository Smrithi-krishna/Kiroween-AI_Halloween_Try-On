"""
Product discovery routes.

POST /api/products/search
    Body: a costume from Person 2A's catalogue
        {
          "costume_id": "vampire",          # "id" is accepted as an alias
          "name": "Vampire Lord",
          "aesthetic": "gothic",
          "components": [
            {"id": "vampire_cape", "name": "Vampire Cape", "type": "cape",
             "search_keywords": ["vampire cape", "dracula cape"]}
          ]
        }
    Query: sort=relevance|price_asc|price_desc, max_results=1..20, alternatives_limit=0..5
    200: component-wise products, price comparison, alternatives, summary, budget_handoff
    422: {"error": "...", "details": [...]}   invalid input
    503: {"error": "..."}                      provider misconfigured

GET /api/products/samples
    Sample costumes in Person 2A's format, for running this module standalone.
"""

from __future__ import annotations

import re
from typing import Annotated, Literal

from fastapi import APIRouter, Query
from fastapi.responses import JSONResponse
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

from services.product_search import ProviderConfigError, get_provider, search_costume

router = APIRouter(prefix="/products", tags=["products"])

_ID_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9_-]*$"


def _clean_text(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def _rename_alias(data, canonical: str, alias: str):
    """Accept `alias` as an alternative key for `canonical` (canonical wins)."""
    if isinstance(data, dict) and canonical not in data and alias in data:
        data = {**data, canonical: data[alias]}
    return data


class ComponentIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(..., min_length=1, max_length=64, pattern=_ID_PATTERN)
    name: str = Field(..., min_length=1, max_length=120)
    type: str = Field("other", min_length=1, max_length=30)
    search_keywords: list[str] = Field(default_factory=list, max_length=10)

    @model_validator(mode="before")
    @classmethod
    def _accept_component_id(cls, data):
        return _rename_alias(data, "id", "component_id")

    @field_validator("name", mode="before")
    @classmethod
    def _strip_name(cls, v):
        return _clean_text(v) if isinstance(v, str) else v

    @field_validator("type", mode="before")
    @classmethod
    def _normalise_type(cls, v):
        if v is None:
            return "other"
        return _clean_text(v).lower() if isinstance(v, str) else v

    @field_validator("search_keywords")
    @classmethod
    def _clean_keywords(cls, v: list[str]) -> list[str]:
        cleaned = []
        for kw in v:
            kw = _clean_text(kw)
            if not kw:
                continue
            if len(kw) > 60:
                raise ValueError("each search keyword must be at most 60 characters")
            cleaned.append(kw)
        return cleaned


class CostumeIn(BaseModel):
    """Costume data from Person 2A. Extra catalogue fields are ignored."""
    model_config = ConfigDict(extra="ignore")

    costume_id: str = Field(..., min_length=1, max_length=64, pattern=_ID_PATTERN)
    name: str = Field(..., min_length=1, max_length=120)
    aesthetic: str = Field(..., min_length=1, max_length=40)
    components: list[ComponentIn] = Field(..., min_length=1, max_length=20)

    @model_validator(mode="before")
    @classmethod
    def _accept_catalogue_id(cls, data):
        # Person 2A's catalogue.json uses "id" for the costume.
        return _rename_alias(data, "costume_id", "id")

    @field_validator("name", "aesthetic", mode="before")
    @classmethod
    def _strip(cls, v):
        return _clean_text(v) if isinstance(v, str) else v

    @field_validator("aesthetic")
    @classmethod
    def _lower(cls, v: str) -> str:
        return v.lower()

    @model_validator(mode="after")
    def _unique_component_ids(self):
        seen, dupes = set(), set()
        for c in self.components:
            (dupes if c.id in seen else seen).add(c.id)
        if dupes:
            raise ValueError(f"duplicate component ids: {', '.join(sorted(dupes))}")
        return self


@router.post("/search")
def search_products(
    costume: CostumeIn,
    sort: Annotated[Literal["relevance", "price_asc", "price_desc"], Query()] = "relevance",
    max_results: Annotated[int, Query(ge=1, le=20)] = 6,
    alternatives_limit: Annotated[int, Query(ge=0, le=5)] = 3,
):
    try:
        provider = get_provider()
    except ProviderConfigError as exc:
        return JSONResponse(status_code=503, content={"error": str(exc)})

    return search_costume(
        costume.model_dump(),
        provider=provider,
        sort=sort,
        max_results=max_results,
        alternatives_limit=alternatives_limit,
    )


# Sample input in Person 2A's catalogue format (subset of modules/shopping/assets/catalogue.json).
SAMPLE_COSTUMES = [
    {
        "costume_id": "vampire",
        "name": "Vampire Lord",
        "aesthetic": "gothic",
        "components": [
            {"id": "vampire_cape", "name": "Vampire Cape", "type": "cape",
             "search_keywords": ["vampire cape", "dracula cape", "black satin cape", "gothic cape"]},
            {"id": "vampire_top", "name": "Vampire Dress Shirt", "type": "top",
             "search_keywords": ["vampire shirt", "dracula costume top", "gothic ruffled shirt", "victorian vampire top"]},
            {"id": "vampire_accessory", "name": "Vampire Fangs & Medallion", "type": "accessory",
             "search_keywords": ["vampire fangs", "dracula medallion", "gothic brooch", "vampire accessory kit"]},
        ],
    },
    {
        "costume_id": "witch",
        "name": "Shadow Witch",
        "aesthetic": "gothic",
        "components": [
            {"id": "witch_hat", "name": "Witch Hat", "type": "hat",
             "search_keywords": ["witch hat", "halloween witch hat", "pointed black hat", "gothic witch hat"]},
            {"id": "witch_cape", "name": "Witch Cloak", "type": "cape",
             "search_keywords": ["witch cloak", "black witch cape", "halloween witch robe", "gothic cloak"]},
            {"id": "witch_accessory", "name": "Witch Broom & Amulet", "type": "accessory",
             "search_keywords": ["witch broom prop", "witch amulet", "halloween witch accessory", "spell book prop"]},
        ],
    },
    {
        "costume_id": "ghost",
        "name": "Ethereal Ghost",
        "aesthetic": "horror",
        "components": [
            {"id": "ghost_mask", "name": "Ghost Face Veil", "type": "mask",
             "search_keywords": ["ghost veil", "ghost face mask", "white sheer mask", "halloween ghost mask"]},
            {"id": "ghost_top", "name": "Ghostly Shroud", "type": "top",
             "search_keywords": ["ghost costume shroud", "white tattered robe", "ghost outfit", "ethereal white costume top"]},
            {"id": "ghost_accessory", "name": "Ghostly Chain", "type": "accessory",
             "search_keywords": ["ghost chain prop", "haunted chain accessory", "ghost costume accessory", "spirit chain"]},
        ],
    },
    {
        "costume_id": "pumpkin_knight",
        "name": "Pumpkin Knight",
        "aesthetic": "fantasy",
        "components": [
            {"id": "pumpkin_knight_hat", "name": "Pumpkin Helm", "type": "hat",
             "search_keywords": ["pumpkin helmet", "jack o lantern helm", "halloween knight hat", "carved pumpkin headpiece"]},
            {"id": "pumpkin_knight_top", "name": "Knight Armour Tabard", "type": "top",
             "search_keywords": ["knight costume top", "halloween armour shirt", "pumpkin knight costume", "fantasy armour tabard"]},
            {"id": "pumpkin_knight_cape", "name": "Autumn Battle Cape", "type": "cape",
             "search_keywords": ["orange knight cape", "autumn fantasy cape", "pumpkin knight cloak", "halloween fantasy cape"]},
            {"id": "pumpkin_knight_accessory", "name": "Enchanted Sword Prop", "type": "accessory",
             "search_keywords": ["fantasy sword prop", "halloween knight sword", "pumpkin knight weapon", "foam sword prop"]},
        ],
    },
]


@router.get("/samples")
def sample_costumes():
    return {
        "note": "Sample costumes in Person 2A's catalogue format, for standalone use.",
        "costumes": SAMPLE_COSTUMES,
    }
