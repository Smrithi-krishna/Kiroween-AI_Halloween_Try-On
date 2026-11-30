"""
POST /api/transform

Accepts a multipart form with:
  - photo  (UploadFile) — the user's photo
  - costume_id (str)    — which costume to apply

The photo is sent to Cloudflare as input_image_0 and the costume's reference
image (e.g. annabelle.jpg) as input_image_1 for multi-reference editing.

Returns:
  - 200 application/json { "image": "<base64 PNG>" }
  - 429 application/json { "error": "..." } when the free daily Neuron allowance is used up
  - 4xx/5xx application/json { "error": "<message>" }
"""

import base64
from fastapi import APIRouter, File, Form, UploadFile, HTTPException
from fastapi.responses import JSONResponse

from services.cloudflare_ai import transform_image, CloudflareAIError
from services.costume_prompts import get_costume_config, reference_image_path
from utils.image_helpers import validate_image

router = APIRouter()

VALID_COSTUME_IDS = {
    "annabelle", "nun", "horror_nurse", "samara",
    "pennywise", "m3gan", "vampire", "haunted_bride",
}


@router.post("/transform")
async def transform(
    photo: UploadFile = File(..., description="User photo (JPEG/PNG/WebP, max 10 MB)"),
    costume_id: str = Form(..., description="Costume identifier"),
):
    # ── Validate costume ID ────────────────────────────────────────────────
    costume_id = costume_id.strip().lower()
    if costume_id not in VALID_COSTUME_IDS:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown costume '{costume_id}'. "
                   f"Valid options: {', '.join(sorted(VALID_COSTUME_IDS))}",
        )

    # ── Read and validate the uploaded image ──────────────────────────────
    try:
        image_bytes = await photo.read()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read uploaded file: {exc}")

    content_type = photo.content_type or "application/octet-stream"
    error = validate_image(image_bytes, content_type)
    if error:
        raise HTTPException(status_code=422, detail=error)

    # ── Build the costume prompt and load its reference image ──────────────
    config = get_costume_config(costume_id)

    reference_bytes = None
    ref_path = reference_image_path(costume_id)
    if ref_path is not None:
        try:
            reference_bytes = ref_path.read_bytes()
        except OSError:
            return JSONResponse(
                status_code=500,
                content={"error": f"Costume reference image is missing on the server: {ref_path.name}"},
            )

    # ── Call Cloudflare Workers AI (FLUX.2 [klein] 9B multi-reference edit) ─
    try:
        result_bytes = await transform_image(
            image_bytes=image_bytes,
            prompt=config["prompt"],
            negative_prompt=config["negative_prompt"],
            reference_bytes=reference_bytes,
        )
    except CloudflareAIError as exc:
        status = exc.status_code
        return JSONResponse(
            status_code=status,
            content={"error": str(exc)},
        )

    # ── Return the generated image as base64 ──────────────────────────────
    result_b64 = base64.b64encode(result_bytes).decode("utf-8")
    return {"image": result_b64}
