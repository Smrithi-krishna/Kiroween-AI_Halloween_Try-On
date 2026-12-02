"""
Product discovery and price comparison for costume components.

Layers
------
1. Providers (``ProductProvider``) return candidate products, each with one or
   more merchant offers. Only ``MockProductProvider`` exists today. No verified
   free product API returns INR costume listings, so every mock product, price
   and link is labelled as sample data and never presented as a live listing.
2. The service functions (``search_costume`` / ``search_component``) are
   provider-independent. They score relevance, sort, build per-merchant price
   comparisons and find cheaper alternatives. A future live provider only has
   to implement ``find_candidates``.

Mock links point to the merchant's public *search* page for the product title
(``link_type = "merchant_search"``), not to a specific product listing.
"""

from __future__ import annotations

import hashlib
import os
import re
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Iterable, Literal
from urllib.parse import quote, quote_plus

Currency = Literal["INR"]
SortOrder = Literal["relevance", "price_asc", "price_desc"]
SORT_ORDERS: tuple[str, ...] = ("relevance", "price_asc", "price_desc")

CURRENCY: Currency = "INR"
MIN_RELEVANCE = 0.3               # products below this are not listed as matches
ALTERNATIVE_MIN_RELEVANCE = 0.45  # cheaper alternatives must be genuine substitutes

MOCK_DISCLAIMER = (
    "Sample data for demonstration only. Product names, prices and merchant "
    "availability are illustrative and are not live listings. Links open the "
    "merchant's search page, not a specific product."
)


# ═════════════════════════════════════════════════════════════════════════════
# Data shapes
# ═════════════════════════════════════════════════════════════════════════════

@dataclass(frozen=True)
class ComponentQuery:
    """One costume component to find products for (from Person 2A's catalogue)."""
    id: str
    name: str
    type: str = "other"
    search_keywords: tuple[str, ...] = ()
    aesthetic: str = ""


@dataclass(frozen=True)
class Offer:
    merchant: str
    price_inr: int
    url: str
    link_type: str = "merchant_search"      # "merchant_search" | "product_page"
    is_live_listing: bool = False


@dataclass(frozen=True)
class CandidateProduct:
    product_id: str
    title: str
    component_type: str
    tags: tuple[str, ...]
    offers: tuple[Offer, ...]
    image_url: str | None = None
    is_mock: bool = True


@dataclass
class RankedProduct:
    product: CandidateProduct
    relevance: float
    offers: list[Offer] = field(default_factory=list)   # sorted cheapest first

    @property
    def best_offer(self) -> Offer:
        return self.offers[0]

    @property
    def best_price(self) -> int:
        return self.offers[0].price_inr


# ═════════════════════════════════════════════════════════════════════════════
# Providers
# ═════════════════════════════════════════════════════════════════════════════

class ProviderConfigError(RuntimeError):
    """Raised when PRODUCT_PROVIDER names a provider that does not exist."""


class ProductProvider(ABC):
    """Interface for product sources. Implement ``find_candidates`` to add a live API."""

    name: str = "base"
    is_live: bool = False
    disclaimer: str | None = None

    @abstractmethod
    def find_candidates(self, query: ComponentQuery) -> list[CandidateProduct]:
        """Return candidate products (with offers) that may match the component."""


# ── Mock provider ────────────────────────────────────────────────────────────

MERCHANTS: dict[str, dict] = {
    "Amazon.in": {"factor": 1.00, "search": "https://www.amazon.in/s?k={q}"},
    "Flipkart":  {"factor": 0.95, "search": "https://www.flipkart.com/search?q={q}"},
    "Myntra":    {"factor": 1.08, "search": "https://www.myntra.com/{slug}?rawQuery={q}"},
    "Meesho":    {"factor": 0.82, "search": "https://www.meesho.com/search?q={q}"},
    "AJIO":      {"factor": 1.05, "search": "https://www.ajio.com/search/?text={q}"},
}

# (slug, title, tags, base price in INR). Tags describe the item for relevance scoring.
_T = tuple[str, str, tuple[str, ...], int]
MOCK_CATALOGUE: dict[str, list[_T]] = {
    "cape": [
        ("satin-vampire-cape", "Satin Vampire Cape with High Collar",
         ("vampire", "dracula", "gothic", "black", "satin", "cape", "collar", "red", "lining"), 1299),
        ("velvet-dracula-cape", "Velvet Dracula Cape, Red Lined",
         ("dracula", "vampire", "gothic", "velvet", "cape", "red", "lining", "victorian"), 1899),
        ("budget-party-cape", "Black Polyester Party Cape",
         ("black", "cape", "party", "vampire", "basic"), 449),
        ("hooded-witch-cloak", "Hooded Velvet Witch Cloak",
         ("witch", "cloak", "hooded", "velvet", "black", "gothic", "robe"), 1499),
        ("tattered-reaper-robe", "Tattered Grim Reaper Robe",
         ("reaper", "robe", "cloak", "hooded", "black", "tattered", "horror", "skeleton"), 999),
        ("pumpkin-knight-cape", "Orange Knight Cape with Leaf Clasp",
         ("knight", "cape", "orange", "pumpkin", "fantasy", "clasp"), 899),
        ("sheer-fairy-cape", "Sheer Dark Fairy Wing Cape",
         ("fairy", "cape", "sheer", "wings", "gothic", "purple", "dark"), 1099),
        ("starry-mage-cloak", "Starry Night Mage Cloak",
         ("mage", "wizard", "cloak", "stars", "fantasy", "hooded", "purple", "eldritch"), 1599),
    ],
    "hat": [
        ("classic-witch-hat", "Classic Pointed Witch Hat with Buckle",
         ("witch", "hat", "pointed", "black", "buckle", "gothic"), 399),
        ("wide-brim-witch-hat", "Wide Brim Velvet Witch Hat",
         ("witch", "hat", "velvet", "wide", "brim", "pointed", "gothic"), 749),
        ("budget-witch-hat", "Felt Witch Hat, Kids & Adults",
         ("witch", "hat", "felt", "pointed", "basic"), 249),
        ("candy-witch-hat", "Striped Candy Witch Hat",
         ("witch", "hat", "candy", "striped", "pink", "cute", "pointed"), 549),
        ("pumpkin-helmet-hat", "Pumpkin Knight Helmet Hat",
         ("pumpkin", "knight", "helmet", "hat", "orange", "fantasy"), 999),
        ("fairy-thorn-crown", "Dark Fairy Thorn Crown",
         ("fairy", "crown", "headpiece", "thorn", "gothic", "dark", "hat"), 649),
        ("mage-wizard-hood", "Mage Wizard Hat with Runes",
         ("mage", "wizard", "hat", "runes", "fantasy", "eldritch", "pointed"), 699),
    ],
    "top": [
        ("ruffled-vampire-shirt", "Victorian Ruffled Vampire Shirt",
         ("vampire", "shirt", "ruffled", "victorian", "gothic", "white", "dracula", "top"), 1199),
        ("gothic-lace-blouse", "Gothic Lace Jabot Blouse",
         ("gothic", "lace", "blouse", "victorian", "vampire", "black", "top", "ruffled"), 1499),
        ("ghost-shroud-top", "White Tattered Ghost Shroud",
         ("ghost", "shroud", "white", "tattered", "robe", "ethereal", "horror", "top"), 799),
        ("skeleton-print-tee", "Glow-in-the-Dark Skeleton Print T-Shirt",
         ("skeleton", "print", "tshirt", "glow", "bones", "horror", "top", "reaper"), 499),
        ("knight-tunic", "Pumpkin Knight Tunic with Belt",
         ("knight", "tunic", "pumpkin", "orange", "fantasy", "belt", "top"), 1299),
        ("fairy-corset-top", "Dark Fairy Corset Top",
         ("fairy", "corset", "gothic", "dark", "purple", "top", "lace"), 1399),
        ("candy-striped-top", "Candy Witch Striped Top",
         ("candy", "witch", "striped", "pink", "cute", "top"), 649),
        ("mage-robe-top", "Eldritch Mage Robe Top",
         ("mage", "robe", "eldritch", "fantasy", "runes", "purple", "top"), 1199),
    ],
    "mask": [
        ("sheer-ghost-veil", "Sheer White Ghost Face Veil",
         ("ghost", "veil", "sheer", "white", "face", "mask", "ethereal"), 299),
        ("latex-ghost-mask", "Latex Screaming Ghost Mask",
         ("ghost", "mask", "latex", "face", "horror", "white"), 699),
        ("skull-face-mask", "Half Skull Face Mask",
         ("skull", "skeleton", "mask", "face", "bones", "horror", "reaper"), 449),
        ("full-skull-mask", "Full Head Skull Mask, Latex",
         ("skull", "skeleton", "mask", "latex", "horror", "reaper", "bones"), 1199),
        ("masquerade-mask", "Black Lace Masquerade Mask",
         ("masquerade", "mask", "lace", "black", "gothic", "eye"), 249),
        ("face-paint-kit", "Halloween Face Paint Kit, 8 Colours",
         ("face", "paint", "makeup", "skeleton", "ghost", "kit", "mask"), 349),
    ],
    "accessory": [
        ("vampire-fangs", "Custom-Fit Vampire Fangs",
         ("vampire", "fangs", "teeth", "dracula", "accessory"), 199),
        ("dracula-medallion", "Gothic Dracula Medallion Necklace",
         ("dracula", "medallion", "necklace", "vampire", "gothic", "red", "accessory", "brooch"), 349),
        ("vampire-kit", "Vampire Accessory Kit: Fangs, Blood & Medallion",
         ("vampire", "kit", "fangs", "medallion", "blood", "accessory", "dracula"), 499),
        ("witch-broom-prop", "Straw Witch Broom Prop",
         ("witch", "broom", "prop", "straw", "accessory"), 449),
        ("witch-amulet", "Crescent Moon Witch Amulet",
         ("witch", "amulet", "necklace", "moon", "gothic", "accessory"), 299),
        ("spell-book-prop", "Spell Book Prop with Clasp",
         ("spell", "book", "prop", "witch", "mage", "accessory"), 599),
        ("ghost-chain-prop", "Plastic Haunted Chain Prop",
         ("ghost", "chain", "prop", "haunted", "spirit", "accessory"), 249),
        ("reaper-scythe", "Collapsible Grim Reaper Scythe",
         ("reaper", "scythe", "skeleton", "prop", "horror", "accessory"), 699),
        ("pumpkin-sword", "Foam Pumpkin Knight Sword",
         ("knight", "sword", "pumpkin", "foam", "fantasy", "accessory", "prop"), 549),
        ("fairy-wand", "Dark Fairy Wand with Crystal",
         ("fairy", "wand", "crystal", "gothic", "dark", "accessory", "prop"), 349),
        ("lollipop-prop", "Giant Swirl Lollipop Prop",
         ("candy", "lollipop", "prop", "cute", "witch", "accessory"), 199),
        ("mage-staff", "Eldritch Mage Staff with Orb",
         ("mage", "staff", "orb", "eldritch", "fantasy", "accessory", "prop"), 899),
    ],
    "dress": [
        ("vintage-doll-dress", "Vintage Cream Doll Dress with Red Ribbons",
         ("doll", "dress", "vintage", "cream", "white", "red", "ribbon", "lace", "horror", "antique"), 1599),
        ("gothic-maxi-dress", "Gothic Velvet Maxi Dress",
         ("gothic", "dress", "velvet", "black", "vampire", "maxi"), 1899),
        ("torn-bridal-gown", "Distressed Ghost Bride Gown",
         ("bride", "bridal", "gown", "dress", "white", "torn", "tattered", "ghost", "haunted", "wedding"), 2199),
        ("budget-bride-dress", "White Lace Bride Costume Dress",
         ("bride", "bridal", "dress", "white", "lace", "wedding", "ghost"), 1199),
        ("nun-habit", "Black Nun Habit Robe",
         ("nun", "habit", "robe", "dress", "black", "white", "horror"), 1299),
        ("nun-habit-basic", "Nun Costume Dress, Polyester",
         ("nun", "habit", "dress", "black", "basic"), 799),
        ("vintage-nurse-dress", "Distressed Vintage Nurse Uniform",
         ("nurse", "uniform", "dress", "vintage", "distressed", "horror", "white"), 1399),
        ("nurse-costume-basic", "Nurse Costume Dress",
         ("nurse", "uniform", "dress", "white", "basic"), 699),
        ("white-nightgown", "Aged White Cotton Nightgown",
         ("nightgown", "white", "dress", "aged", "ghost", "girl", "long"), 999),
        ("cream-bow-dress", "Cream Doll Dress with Large Bow",
         ("doll", "dress", "cream", "bow", "vintage", "collar"), 1499),
    ],
    "wig": [
        ("braided-blonde-wig", "Blonde Braided Doll Wig with Bangs",
         ("wig", "blonde", "braids", "braided", "doll", "bangs"), 899),
        ("long-black-wig", "Long Straight Black Wig",
         ("wig", "black", "long", "straight", "ghost", "witch", "girl"), 699),
        ("orange-clown-wig", "Curly Orange Clown Wig",
         ("wig", "orange", "clown", "curly"), 549),
        ("strawberry-blonde-wig", "Straight Strawberry-Blonde Doll Wig",
         ("wig", "strawberry", "blonde", "straight", "doll"), 799),
    ],
}

# Extra items for the try-on costumes added to the catalogue (nun, nurse, clown, bride, dolls).
MOCK_CATALOGUE["hat"] += [
    ("nun-veil", "Nun Veil with White Coif",
     ("nun", "veil", "coif", "headpiece", "black", "white", "hat"), 449),
    ("vintage-nurse-cap", "Vintage Nurse Cap",
     ("nurse", "cap", "hat", "vintage", "white"), 249),
    ("torn-lace-veil", "Torn Lace Bridal Veil",
     ("veil", "lace", "bridal", "bride", "torn", "ghost", "white", "hat"), 599),
]
MOCK_CATALOGUE["mask"] += [
    ("bandage-face-wrap", "Gauze Bandage Face Wrap",
     ("bandage", "gauze", "face", "wrap", "mummy", "mask", "horror"), 199),
    ("white-face-paint", "White Face Paint Cream",
     ("white", "face", "paint", "pale", "ghost", "clown", "makeup", "mask"), 249),
    ("demon-makeup-kit", "Demon & Corpse SFX Makeup Kit",
     ("demon", "corpse", "face", "makeup", "horror", "pale", "sfx", "mask"), 599),
    ("porcelain-doll-makeup", "Porcelain Doll Makeup Kit",
     ("porcelain", "doll", "makeup", "face", "paint", "kit", "mask"), 449),
]
MOCK_CATALOGUE["accessory"] += [
    ("red-ribbon-bows", "Red Satin Ribbon Hair Bows, Pair",
     ("red", "ribbon", "bows", "hair", "satin", "accessory"), 149),
    ("rosary-necklace", "Wooden Rosary Necklace",
     ("rosary", "necklace", "cross", "beads", "accessory", "prop"), 199),
    ("prop-syringe", "Prop Syringe with Bandage Roll",
     ("syringe", "prop", "fake", "medical", "bandages", "accessory"), 249),
    ("red-balloon", "Red Latex Balloon with Ribbon",
     ("red", "balloon", "prop", "accessory"), 99),
    ("oversized-hair-bow", "Oversized Black Hair Bow",
     ("hair", "bow", "oversized", "big", "doll", "accessory"), 199),
    ("dead-flower-bouquet", "Black Rose Dead-Flower Bouquet",
     ("dead", "flower", "bouquet", "black", "rose", "dried", "accessory", "prop"), 399),
    ("fairy-lantern", "Gothic Fairy Lantern Prop",
     ("fairy", "lantern", "prop", "gothic", "accessory", "glow"), 499),
]
MOCK_CATALOGUE["top"] += [
    ("ruffled-clown-suit", "Vintage Ruffled Clown Suit",
     ("clown", "suit", "ruffled", "collar", "vintage", "costume", "top"), 1799),
    ("clown-collar-top", "Clown Ruffle Collar Top",
     ("clown", "collar", "ruffled", "top"), 799),
]

TYPE_ALIASES = {
    "cloak": "cape", "robe": "cape",
    "shirt": "top", "blouse": "top", "tunic": "top", "tshirt": "top",
    "headwear": "hat", "headpiece": "hat", "crown": "hat", "helmet": "hat",
    "veil": "mask", "makeup": "mask", "face": "mask",
    "accessories": "accessory", "prop": "accessory", "jewellery": "accessory",
    "gown": "dress", "hair": "wig",
}


def normalise_type(component_type: str) -> str:
    t = (component_type or "other").strip().lower()
    return TYPE_ALIASES.get(t, t)


def _unit(key: str) -> float:
    """Deterministic value in [0, 1) derived from a string."""
    return int(hashlib.sha256(key.encode("utf-8")).hexdigest()[:8], 16) / 0x1_0000_0000


def _retail_price(value: float) -> int:
    """Round to a typical Indian retail price ending in 9 (e.g. 799)."""
    return max(49, int(round(value / 10.0)) * 10 - 1)


def _search_url(merchant: str, title: str) -> str:
    template = MERCHANTS[merchant]["search"]
    slug = quote(re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-"))
    return template.format(q=quote_plus(title), slug=slug)


class MockProductProvider(ProductProvider):
    """Deterministic, clearly labelled sample products priced in INR."""

    name = "mock"
    is_live = False
    disclaimer = MOCK_DISCLAIMER

    def __init__(self, catalogue: dict[str, list[_T]] | None = None):
        self._catalogue = catalogue or MOCK_CATALOGUE
        self._cache: dict[str, CandidateProduct] = {}

    def _build(self, component_type: str, item: _T) -> CandidateProduct:
        slug, title, tags, base = item
        product_id = f"{component_type}-{slug}"
        if product_id in self._cache:
            return self._cache[product_id]

        merchants = sorted(MERCHANTS, key=lambda m: _unit(f"{product_id}|order|{m}"))
        count = 2 + int(_unit(f"{product_id}|count") * 3)          # 2–4 merchants
        offers = []
        for merchant in merchants[:count]:
            jitter = 0.94 + 0.12 * _unit(f"{product_id}|price|{merchant}")
            price = _retail_price(base * MERCHANTS[merchant]["factor"] * jitter)
            offers.append(Offer(
                merchant=merchant,
                price_inr=price,
                url=_search_url(merchant, title),
                link_type="merchant_search",
                is_live_listing=False,
            ))
        product = CandidateProduct(
            product_id=product_id,
            title=title,
            component_type=component_type,
            tags=tags,
            offers=tuple(offers),
            image_url=None,          # frontend shows a labelled illustration
            is_mock=True,
        )
        self._cache[product_id] = product
        return product

    def find_candidates(self, query: ComponentQuery) -> list[CandidateProduct]:
        ctype = normalise_type(query.type)
        if ctype in self._catalogue:
            pools: Iterable[tuple[str, list[_T]]] = [(ctype, self._catalogue[ctype])]
        else:
            # Unknown type: search every category and let relevance decide.
            pools = self._catalogue.items()
        return [self._build(t, item) for t, items in pools for item in items]


_PROVIDERS: dict[str, type[ProductProvider]] = {
    "mock": MockProductProvider,
}


def get_provider(name: str | None = None) -> ProductProvider:
    """Return the configured provider (PRODUCT_PROVIDER env var, default 'mock')."""
    key = (name or os.getenv("PRODUCT_PROVIDER", "mock")).strip().lower() or "mock"
    if key not in _PROVIDERS:
        raise ProviderConfigError(
            f"Unknown PRODUCT_PROVIDER '{key}'. Available: {', '.join(sorted(_PROVIDERS))}."
        )
    return _PROVIDERS[key]()


# ═════════════════════════════════════════════════════════════════════════════
# Relevance
# ═════════════════════════════════════════════════════════════════════════════

_STOPWORDS = {
    "a", "an", "and", "the", "for", "with", "of", "in", "on", "to",
    "halloween", "costume", "outfit", "adult", "adults", "kids", "set",
}


def _tokens(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", text.lower())
    out = set()
    for w in words:
        if w in _STOPWORDS or len(w) < 2:
            continue
        out.add(w)
        if len(w) > 3 and w.endswith("s"):
            out.add(w[:-1])          # naive singular: "fangs" -> "fang"
    return out


def score_relevance(query: ComponentQuery, product: CandidateProduct) -> float:
    """
    Weighted token overlap between the component and the product, in [0, 1].
    Name and keyword terms weigh 1.0, the costume aesthetic 0.5, and a matching
    component type adds a 0.1 bonus.
    """
    weights: dict[str, float] = {}
    for text in (query.name, *query.search_keywords):
        for t in _tokens(text):
            weights[t] = 1.0
    for t in _tokens(query.aesthetic):
        weights.setdefault(t, 0.5)
    weights.pop(normalise_type(query.type), None)   # the type itself is the bonus below
    if not weights:
        return 0.0

    product_tokens = _tokens(product.title) | {t for tag in product.tags for t in _tokens(tag)}
    matched = sum(w for t, w in weights.items() if t in product_tokens)
    score = matched / sum(weights.values())
    if normalise_type(query.type) == product.component_type:
        score += 0.1
    return round(min(1.0, score), 3)


# ═════════════════════════════════════════════════════════════════════════════
# Search, sorting, comparison, alternatives
# ═════════════════════════════════════════════════════════════════════════════

def _sort(products: list[RankedProduct], sort: str) -> list[RankedProduct]:
    if sort == "price_asc":
        return sorted(products, key=lambda p: (p.best_price, -p.relevance, p.product.title))
    if sort == "price_desc":
        return sorted(products, key=lambda p: (-p.best_price, -p.relevance, p.product.title))
    return sorted(products, key=lambda p: (-p.relevance, p.best_price, p.product.title))


def _offer_dict(offer: Offer, cheapest: int) -> dict:
    return {
        "merchant": offer.merchant,
        "price_inr": offer.price_inr,
        "difference_from_lowest_inr": offer.price_inr - cheapest,
        "is_lowest": offer.price_inr == cheapest,
        "url": offer.url,
        "link_type": offer.link_type,
        "is_live_listing": offer.is_live_listing,
    }


def _product_dict(ranked: RankedProduct) -> dict:
    p = ranked.product
    low, high = ranked.offers[0].price_inr, ranked.offers[-1].price_inr
    return {
        "product_id": p.product_id,
        "title": p.title,
        "component_type": p.component_type,
        "image_url": p.image_url,
        "relevance": ranked.relevance,
        "currency": CURRENCY,
        "best_price_inr": low,
        "best_merchant": ranked.best_offer.merchant,
        "best_url": ranked.best_offer.url,
        "is_mock": p.is_mock,
        "price_comparison": {
            "lowest_price_inr": low,
            "highest_price_inr": high,
            "price_spread_inr": high - low,
            "merchant_count": len(ranked.offers),
            "offers": [_offer_dict(o, low) for o in ranked.offers],
        },
    }


def _alternatives(primary: RankedProduct, pool: list[RankedProduct], limit: int) -> list[dict]:
    """Cheaper products that still match the component, cheapest first."""
    cheaper = [
        p for p in pool
        if p.product.product_id != primary.product.product_id
        and p.best_price < primary.best_price
        and p.relevance >= ALTERNATIVE_MIN_RELEVANCE
    ]
    cheaper.sort(key=lambda p: (p.best_price, -p.relevance))
    out = []
    for alt in cheaper[:limit]:
        diff = primary.best_price - alt.best_price
        out.append({
            **_product_dict(alt),
            "compared_to_product_id": primary.product.product_id,
            "price_difference_inr": diff,
            "savings_percent": round(100.0 * diff / primary.best_price, 1),
        })
    return out


def _merchant_summary(pool: list[RankedProduct]) -> list[dict]:
    """Lowest price each merchant offers for this component, cheapest merchant first."""
    best: dict[str, dict] = {}
    for p in pool:
        for o in p.offers:
            cur = best.get(o.merchant)
            if cur is None or o.price_inr < cur["lowest_price_inr"]:
                best[o.merchant] = {
                    "merchant": o.merchant,
                    "lowest_price_inr": o.price_inr,
                    "product_id": p.product.product_id,
                    "product_title": p.product.title,
                    "url": o.url,
                }
            best[o.merchant]["listing_count"] = best[o.merchant].get("listing_count", 0) + 1
    return sorted(best.values(), key=lambda m: (m["lowest_price_inr"], m["merchant"]))


def search_component(
    query: ComponentQuery,
    provider: ProductProvider,
    sort: str = "relevance",
    max_results: int = 6,
    alternatives_limit: int = 3,
) -> dict:
    """Find, rank and compare products for one costume component."""
    if sort not in SORT_ORDERS:
        raise ValueError(f"sort must be one of {', '.join(SORT_ORDERS)}")

    ranked: list[RankedProduct] = []
    for candidate in provider.find_candidates(query):
        if not candidate.offers:
            continue
        relevance = score_relevance(query, candidate)
        if relevance < MIN_RELEVANCE:
            continue
        offers = sorted(candidate.offers, key=lambda o: (o.price_inr, o.merchant))
        ranked.append(RankedProduct(product=candidate, relevance=relevance, offers=offers))

    by_relevance = _sort(ranked, "relevance")
    pool = by_relevance[: max(max_results, 1) * 2]      # keep alternatives close to the query
    primary = by_relevance[0] if by_relevance else None
    listed = _sort(by_relevance[:max_results], sort)

    return {
        "component_id": query.id,
        "component_name": query.name,
        "component_type": normalise_type(query.type),
        "result_count": len(listed),
        "recommended_product_id": primary.product.product_id if primary else None,
        "products": [_product_dict(p) for p in listed],
        "alternatives": _alternatives(primary, pool, alternatives_limit) if primary else [],
        "merchant_comparison": _merchant_summary(pool),
        "message": None if listed else f"No matching products found for '{query.name}'.",
    }


def search_costume(
    costume: dict,
    provider: ProductProvider | None = None,
    sort: str = "relevance",
    max_results: int = 6,
    alternatives_limit: int = 3,
) -> dict:
    """
    Search products for every component of a costume.

    ``costume`` uses Person 2A's fields: costume_id, name, aesthetic and
    components [{id, name, type, search_keywords}].
    """
    provider = provider or get_provider()
    aesthetic = costume.get("aesthetic", "")
    results = []
    for comp in costume["components"]:
        query = ComponentQuery(
            id=comp["id"],
            name=comp["name"],
            type=comp.get("type") or "other",
            search_keywords=tuple(comp.get("search_keywords") or ()),
            aesthetic=aesthetic,
        )
        results.append(search_component(query, provider, sort, max_results, alternatives_limit))

    def _price_of(component: dict, product_id: str | None) -> int:
        for p in component["products"]:
            if p["product_id"] == product_id:
                return p["best_price_inr"]
        return 0

    recommended_total = sum(_price_of(c, c["recommended_product_id"]) for c in results)
    # Cheapest total uses each component's cheapest qualified alternative, if any,
    # so the savings figure matches what the Alternatives section offers.
    cheapest_total = sum(
        _price_of(c, c["recommended_product_id"])
        - max((a["price_difference_inr"] for a in c["alternatives"]), default=0)
        for c in results
    )

    return {
        "costume_id": costume["costume_id"],
        "name": costume["name"],
        "aesthetic": aesthetic,
        "currency": CURRENCY,
        "sort": sort,
        "data_source": provider.name,
        "is_live": provider.is_live,
        "disclaimer": provider.disclaimer,
        "components": results,
        "summary": {
            "component_count": len(results),
            "components_with_matches": sum(1 for c in results if c["products"]),
            "recommended_total_inr": recommended_total,
            "cheapest_alternative_total_inr": cheapest_total,
            "potential_savings_inr": recommended_total - cheapest_total,
        },
        # Ready for Person 3's POST /api/budget/plan ("components" field).
        # Only close substitutes are offered (the recommended product plus products at
        # the alternative threshold): the optimiser may pick any option, including the
        # cheapest one when nothing fits the budget, so loose matches must not be sent.
        "budget_handoff": [
            {
                "component_id": c["component_id"],
                "options": [
                    {
                        "title": p["title"],
                        "price": p["best_price_inr"],
                        "similarity_score": p["relevance"],
                        "currency": CURRENCY,
                        "store": p["best_merchant"],
                        "image": p["image_url"] or "",
                        "url": p["best_url"],
                        "is_mock": p["is_mock"],
                    }
                    for p in c["products"]
                    if p["product_id"] == c["recommended_product_id"]
                    or p["relevance"] >= ALTERNATIVE_MIN_RELEVANCE
                ],
            }
            for c in results if c["products"]
        ],
    }
