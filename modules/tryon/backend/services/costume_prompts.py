"""
Costume-specific transformation prompts for Cloudflare Workers AI.

Used with @cf/black-forest-labs/flux-2-klein-9b multi-reference editing:
the user's photo is input_image_0 and the costume reference image
(REFERENCE_IMAGES below) is input_image_1. services.cloudflare_ai wraps
`prompt` in an edit instruction and folds `negative_prompt` into it, because
FLUX.2 has no separate negative-prompt field.

`strength` was an img2img setting for the old Stable Diffusion model. FLUX.2
[klein] has no strength parameter, so it is no longer sent; it is kept so the
costume config shape stays stable.

The prompts preserve the subject's identity while transforming makeup,
hairstyle, clothing and accessories.
"""

import os
from pathlib import Path

COSTUME_PROMPTS: dict[str, dict] = {
    "annabelle": {
        "prompt": (
            "portrait of the same person as Annabelle haunted doll, "
            "pale porcelain skin makeup, rosy doll cheeks, dark kohl eyes, "
            "auburn braided hair with red ribbons, vintage white lace dress, "
            "horror doll aesthetic, cinematic lighting, photorealistic, "
            "face identity preserved, detailed"
        ),
        "negative_prompt": (
            "cartoon, anime, different person, blurry, deformed face, "
            "extra limbs, mutation, ugly, text, watermark"
        ),
        "strength": 0.60,
    },
    "nun": {
        "prompt": (
            "portrait of the same person as the demon nun Valak, "
            "ashen gray skin, hollow dark eye sockets, black and white nun habit, "
            "dark gothic veil, supernatural horror, dramatic shadows, "
            "face identity preserved, photorealistic, cinematic"
        ),
        "negative_prompt": (
            "cartoon, anime, different person, blurry, deformed, "
            "extra limbs, text, watermark"
        ),
        "strength": 0.65,
    },
    "horror_nurse": {
        "prompt": (
            "portrait of the same person as a haunted horror nurse, "
            "pale skin with dark shadows, distressed vintage nurse uniform, "
            "medical bandages, blood stains, psychological horror aesthetic, "
            "face identity preserved, photorealistic, moody lighting"
        ),
        "negative_prompt": (
            "cartoon, anime, different person, blurry, deformed, "
            "extra limbs, text, watermark"
        ),
        "strength": 0.60,
    },
    "samara": {
        "prompt": (
            "portrait of the same person as Samara the cursed ghost girl, "
            "pale complexion, long black hair covering part of the face, "
            "aged white dress, dark sunken eyes, ghostly supernatural look, "
            "face identity preserved, photorealistic, horror atmosphere"
        ),
        "negative_prompt": (
            "cartoon, anime, different person, blurry, deformed, "
            "extra limbs, text, watermark"
        ),
        "strength": 0.65,
    },
    "pennywise": {
        "prompt": (
            "portrait of the same person as Pennywise the horror clown, "
            "white face paint base, dramatic dark eye makeup, red painted smile, "
            "vintage theatrical clown costume with ruffles, "
            "face identity preserved, photorealistic, horror carnival lighting"
        ),
        "negative_prompt": (
            "cartoon, anime, different person, blurry, deformed, "
            "extra limbs, text, watermark"
        ),
        "strength": 0.65,
    },
    "m3gan": {
        "prompt": (
            "portrait of the same person as M3GAN possessed AI doll, "
            "flawless porcelain doll-like skin, defined doll eyes, "
            "vintage cream dress with bow, styled straight hair, "
            "uncanny valley expression, face identity preserved, photorealistic"
        ),
        "negative_prompt": (
            "cartoon, anime, different person, blurry, deformed, "
            "extra limbs, text, watermark"
        ),
        "strength": 0.60,
    },
    "vampire": {
        "prompt": (
            "portrait of the same person as a gothic vampire, "
            "pale skin, dark red lips, smoky dramatic eye makeup, "
            "black and burgundy gothic clothing, velvet cape, choker necklace, "
            "elegant dark hairstyle, face identity preserved, photorealistic"
        ),
        "negative_prompt": (
            "cartoon, anime, different person, blurry, deformed, "
            "fangs outside mouth, extra limbs, text, watermark"
        ),
        "strength": 0.60,
    },
    "haunted_bride": {
        "prompt": (
            "portrait of the same person as a haunted ghost bride, "
            "pale skin, smoky dark eyes, torn distressed vintage wedding gown, "
            "tattered veil, antique jewellery, ghostly ethereal atmosphere, "
            "face identity preserved, photorealistic, dramatic lighting"
        ),
        "negative_prompt": (
            "cartoon, anime, different person, blurry, deformed, "
            "extra limbs, text, watermark"
        ),
        "strength": 0.60,
    },
}

# Fallback for any costume ID not explicitly listed
DEFAULT_PROMPT = {
    "prompt": (
        "portrait of the same person in a dramatic horror costume, "
        "horror makeup, dark aesthetic, face identity preserved, photorealistic"
    ),
    "negative_prompt": (
        "cartoon, anime, different person, blurry, deformed, "
        "extra limbs, text, watermark"
    ),
    "strength": 0.60,
}

# Convenience set for validation — must match the keys in COSTUME_PROMPTS
VALID_COSTUME_IDS = set(COSTUME_PROMPTS.keys())


def get_costume_config(costume_id: str) -> dict:
    """Return prompt config for the given costume ID, or the default."""
    return COSTUME_PROMPTS.get(costume_id, DEFAULT_PROMPT)


# ── Costume reference images (sent as input_image_1) ──────────────────────────
# Same files the frontend shows in the costume gallery.
REFERENCE_IMAGES: dict[str, str] = {
    "annabelle":     "annabelle.jpg",
    "nun":           "demon-nun.jpg",
    "horror_nurse":  "haunted-nurse.jpg",
    "samara":        "cursed-ghost.jpg",
    "pennywise":     "creepy-clown.jpg",
    "m3gan":         "possessed-doll.jpg",
    "vampire":       "gothic-vampire.jpg",
    "haunted_bride": "haunted-bride.jpg",
}

# backend/services → tryon/frontend/public/costumes (override with COSTUME_IMAGES_DIR)
_DEFAULT_REFERENCE_DIR = (
    Path(__file__).resolve().parents[2] / "frontend" / "public" / "costumes"
)


def reference_image_path(costume_id: str) -> Path | None:
    """Path to the costume's reference image, or None if the costume has none."""
    filename = REFERENCE_IMAGES.get(costume_id)
    if not filename:
        return None
    base = os.getenv("COSTUME_IMAGES_DIR", "").strip()
    return (Path(base) if base else _DEFAULT_REFERENCE_DIR) / filename
