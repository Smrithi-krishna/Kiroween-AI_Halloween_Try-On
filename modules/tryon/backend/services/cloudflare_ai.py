"""
Cloudflare Workers AI client for costume transformation.

Model: @cf/black-forest-labs/flux-2-klein-9b  (FLUX.2 [klein] 9B)
  Replaces @cf/runwayml/stable-diffusion-v1-5-inpainting, deprecated 2026-11-20.

Request (REST API, multipart/form-data — required by this model even for text-only):
  POST https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/{model}
  Authorization: Bearer {api_token}
  Fields:
    prompt          (required) edit instruction
    input_image_0   binary — the user's photo
    input_image_1   binary — the costume reference image (e.g. annabelle.jpg)
    width, height   output size, 256–1920 (default 1024 x 768)
    seed            optional
  Up to 4 input images; each must be smaller than 512 x 512.
  Steps are fixed at 4 (distilled model) and cannot be set.

Response: {"result": {"image": "<base64>"}, "success": true, ...}
  The model's output schema is {"image": "<base64 string>"}; the REST API wraps
  it in the standard Cloudflare envelope.

Pricing (Workers AI pricing page):
  1363.64 Neurons for the first output megapixel
  181.82  Neurons per subsequent output megapixel
  181.82  Neurons per input-image megapixel
  Workers Free includes 10,000 Neurons/day (resets 00:00 UTC).

Free-plan safety:
  - Every call reserves its estimated Neuron cost in services.neuron_budget first
    and is refused locally if it would exceed the daily 10,000 Neuron limit.
  - Calls go straight to Workers AI. No AI Gateway, so unified billing or prepaid
    credits are never used.
  - No fallback model, retry or paid route exists. Any failure is surfaced as-is.

Docs:
  https://developers.cloudflare.com/workers-ai/models/flux-2-klein-9b/
  https://developers.cloudflare.com/changelog/post/2026-01-28-flux-2-klein-9b-workers-ai/
  https://developers.cloudflare.com/workers-ai/platform/pricing/
  https://developers.cloudflare.com/workers-ai/platform/errors/
"""

from __future__ import annotations

import base64
import binascii
import io
import math
import os

import httpx
from PIL import Image

from services import neuron_budget

MODEL = "@cf/black-forest-labs/flux-2-klein-9b"
CF_API_BASE = "https://api.cloudflare.com/client/v4/accounts"

# Inputs must be smaller than 512x512 — keep the longest side at 511 px.
MAX_INPUT_SIDE = 511
# Output: longest side 1024, never more than 1 MP so only the "first MP" rate applies.
OUTPUT_LONG_SIDE = 1024
OUTPUT_MAX_PIXELS = 1024 * 1024
OUTPUT_MIN_SIDE = 256
OUTPUT_MULTIPLE = 16

# Neuron rates from the Workers AI pricing page.
NEURONS_FIRST_OUTPUT_MP = 1363.64
NEURONS_PER_EXTRA_OUTPUT_MP = 181.82
NEURONS_PER_INPUT_MP = 181.82
MEGAPIXEL = 1024 * 1024

REQUEST_TIMEOUT_S = 120.0

# Cloudflare internal error codes (Workers AI errors reference).
ERR_ACCOUNT_LIMITED = 3036     # daily free allocation of 10,000 Neurons used up
ERR_OUT_OF_CAPACITY = 3040     # capacity temporarily exceeded
ERR_REQUIRES_PAID = 5035       # model requires Workers Paid plan
ERR_MODEL_AGREEMENT = 5016     # model terms not accepted
ERR_MODEL_DEPRECATED = 5028
ERR_NO_SUCH_MODEL = 5007
ERR_INVALID_MODEL_ID = 3042
ERR_REQUEST_TOO_LARGE = 3006


class CloudflareAIError(Exception):
    """Raised when the Cloudflare request cannot produce an image."""

    def __init__(self, message: str, status_code: int = 500):
        super().__init__(message)
        self.status_code = status_code


QUOTA_MESSAGE = (
    "The free daily Cloudflare Workers AI allowance (10,000 Neurons) is used up. "
    "It resets at 00:00 UTC. This app only uses the Workers Free plan and has no "
    "paid fallback, so nothing was billed."
)


def _get_credentials() -> tuple[str, str]:
    account_id = os.getenv("CF_ACCOUNT_ID", "").strip()
    api_token = os.getenv("CF_API_TOKEN", "").strip()
    if not account_id or not api_token:
        raise CloudflareAIError(
            "Cloudflare credentials are not configured. "
            "Set CF_ACCOUNT_ID and CF_API_TOKEN environment variables.",
            status_code=503,
        )
    return account_id, api_token


# ── Image preparation ─────────────────────────────────────────────────────────

def prepare_input_image(image_bytes: bytes) -> tuple[bytes, tuple[int, int]]:
    """
    Convert an image to RGB JPEG with its longest side at most MAX_INPUT_SIDE,
    as required by the model. Returns (jpeg_bytes, (width, height)).
    """
    img = Image.open(io.BytesIO(image_bytes))
    img = img.convert("RGB")
    w, h = img.size
    scale = min(1.0, MAX_INPUT_SIDE / max(w, h))
    if scale < 1.0:
        img = img.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=92)
    return buf.getvalue(), img.size


def output_size_for(width: int, height: int) -> tuple[int, int]:
    """
    Match the photo's aspect ratio: longest side 1024, both sides multiples of 16,
    within the model's 256–1920 range and never above 1 MP.
    """
    long_side, short_side = max(width, height), min(width, height)
    # Round to the nearest multiple of 16 (not down), so the aspect ratio stays as close
    # as possible. The result can't exceed 1024, since short_side <= long_side and 1024 % 16 == 0.
    exact_short = short_side * OUTPUT_LONG_SIDE / long_side
    short_out = round(exact_short / OUTPUT_MULTIPLE) * OUTPUT_MULTIPLE
    short_out = max(OUTPUT_MIN_SIDE, short_out)
    w, h = (OUTPUT_LONG_SIDE, short_out) if width >= height else (short_out, OUTPUT_LONG_SIDE)
    # Long side is 1024 and short side <= 1024, so w*h never exceeds OUTPUT_MAX_PIXELS.
    return w, h


def estimate_neurons(output_size: tuple[int, int], input_sizes: list[tuple[int, int]]) -> float:
    """
    Conservative Neuron estimate for one request.

    Output: the first megapixel is charged in full even for smaller images, plus
    181.82 per additional MP. Inputs: each input image is rounded up to a whole MP
    so the local budget can only over-count, never under-count.
    """
    out_mp = (output_size[0] * output_size[1]) / MEGAPIXEL
    cost = NEURONS_FIRST_OUTPUT_MP + max(0.0, out_mp - 1.0) * NEURONS_PER_EXTRA_OUTPUT_MP
    for w, h in input_sizes:
        cost += max(1, math.ceil((w * h) / MEGAPIXEL)) * NEURONS_PER_INPUT_MP
    return round(cost, 2)


def build_edit_prompt(costume_prompt: str, negative_prompt: str, has_reference: bool) -> str:
    """Turn a costume prompt into a FLUX.2 multi-reference edit instruction."""
    if has_reference:
        lead = (
            "Edit image 0. Image 0 is a photo of a real person; image 1 is the costume "
            "reference. Restyle the person in image 0 with the makeup, hairstyle, outfit "
            "and accessories shown in image 1. Keep the person's face, identity, "
            "expression, pose, framing and background from image 0. "
        )
    else:
        lead = (
            "Edit image 0. Keep the person's face, identity, expression, pose, framing "
            "and background. "
        )
    # FLUX.2 has no negative_prompt field; fold the exclusions into the instruction.
    avoid = f" Avoid: {negative_prompt}." if negative_prompt else ""
    return f"{lead}Target look: {costume_prompt}.{avoid}"


# ── Response handling ─────────────────────────────────────────────────────────

def _cf_error(response: httpx.Response) -> tuple[int | None, str]:
    """Extract (internal_code, message) from a Cloudflare error response."""
    try:
        body = response.json()
    except ValueError:
        return None, (response.text or f"HTTP {response.status_code}").strip()
    errors = body.get("errors") or []
    if errors and isinstance(errors[0], dict):
        code = errors[0].get("code")
        try:
            code = int(code) if code is not None else None
        except (TypeError, ValueError):
            code = None
        return code, str(errors[0].get("message", body))
    return None, str(body.get("error") or body)


def _extract_image(response: httpx.Response) -> bytes:
    """Decode the base64 image from the model response and re-encode it as PNG."""
    content_type = response.headers.get("content-type", "")
    if content_type.startswith("image/"):
        raw = response.content  # defensive: binary body
    else:
        try:
            body = response.json()
        except ValueError:
            raise CloudflareAIError("Cloudflare returned a response that is not JSON.", 502)
        if body.get("success") is False:
            _, msg = _cf_error(response)
            raise CloudflareAIError(f"Cloudflare AI error: {msg}", 502)
        result = body.get("result", body)
        b64 = result.get("image") if isinstance(result, dict) else None
        if not b64 or not isinstance(b64, str):
            raise CloudflareAIError("Cloudflare returned no image in the response.", 502)
        if b64.startswith("data:"):
            b64 = b64.split(",", 1)[-1]
        try:
            raw = base64.b64decode(b64, validate=False)
        except (binascii.Error, ValueError):
            raise CloudflareAIError("Cloudflare returned an image that is not valid base64.", 502)

    # Re-encode as PNG: validates the bytes and matches the frontend's data:image/png URL.
    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()
    except Exception:
        raise CloudflareAIError("Cloudflare returned data that is not a valid image.", 502)


def _classify_error(response: httpx.Response) -> tuple[CloudflareAIError, bool]:
    """
    Map a failed Cloudflare response to (error, release_reservation).
    release_reservation is True only when Cloudflare clearly did not run the model.
    """
    status = response.status_code
    code, msg = _cf_error(response)

    if code == ERR_ACCOUNT_LIMITED or (status == 429 and code != ERR_OUT_OF_CAPACITY):
        neuron_budget.mark_exhausted()
        return CloudflareAIError(QUOTA_MESSAGE, 429), False
    if code == ERR_OUT_OF_CAPACITY:
        return CloudflareAIError(
            "Cloudflare Workers AI is temporarily at capacity. Please try again in a minute.",
            503,
        ), True
    if code == ERR_REQUIRES_PAID:
        return CloudflareAIError(
            "Cloudflare reports this model needs the Workers Paid plan. This app only uses "
            "the free plan, so the request was not retried or billed.",
            403,
        ), True
    if code == ERR_MODEL_AGREEMENT:
        return CloudflareAIError(
            f"The Cloudflare account has not accepted the terms for {MODEL}: {msg}", 403
        ), True
    if code in (ERR_MODEL_DEPRECATED, ERR_NO_SUCH_MODEL, ERR_INVALID_MODEL_ID):
        return CloudflareAIError(f"The model {MODEL} is not available: {msg}", 502), True
    if code == ERR_REQUEST_TOO_LARGE or status == 413:
        return CloudflareAIError("The image is too large for Cloudflare Workers AI.", 413), True
    if status in (401, 403):
        return CloudflareAIError(
            "Cloudflare API authentication failed. Check that CF_ACCOUNT_ID and "
            "CF_API_TOKEN are correct and the token has Workers AI permission.",
            401,
        ), True
    if 400 <= status < 500:
        return CloudflareAIError(f"Cloudflare rejected the request: {msg}", 502), True
    # 5xx: the model may have run, so keep the reservation (conservative).
    return CloudflareAIError(f"Cloudflare AI returned an error: {msg}", 502), False


# ── Main entry point ──────────────────────────────────────────────────────────

async def transform_image(
    image_bytes: bytes,
    prompt: str,
    negative_prompt: str = "",
    reference_bytes: bytes | None = None,
    seed: int | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> bytes:
    """
    Edit the user's photo with FLUX.2 [klein] 9B, using the costume reference
    image as a second input when provided. Returns PNG bytes.
    Raises CloudflareAIError (quota errors use status 429).

    `transport` exists for tests (httpx.MockTransport); leave it None in production.
    """
    account_id, api_token = _get_credentials()

    try:
        photo_jpeg, photo_size = prepare_input_image(image_bytes)
    except Exception:
        raise CloudflareAIError("The uploaded photo could not be decoded.", 422)

    files: dict[str, tuple[str, bytes, str]] = {
        "input_image_0": ("photo.jpg", photo_jpeg, "image/jpeg"),
    }
    input_sizes = [photo_size]

    if reference_bytes:
        try:
            ref_jpeg, ref_size = prepare_input_image(reference_bytes)
        except Exception:
            raise CloudflareAIError("The costume reference image could not be decoded.", 500)
        files["input_image_1"] = ("reference.jpg", ref_jpeg, "image/jpeg")
        input_sizes.append(ref_size)

    width, height = output_size_for(*photo_size)
    data = {
        "prompt": build_edit_prompt(prompt, negative_prompt, has_reference=bool(reference_bytes)),
        "width": str(width),
        "height": str(height),
    }
    if seed is not None:
        data["seed"] = str(seed)

    # Enforce the free daily allocation before anything leaves this process.
    estimate = estimate_neurons((width, height), input_sizes)
    try:
        reservation = neuron_budget.reserve(estimate)
    except neuron_budget.NeuronQuotaExceeded as exc:
        raise CloudflareAIError(str(exc), 429)

    url = f"{CF_API_BASE}/{account_id}/ai/run/{MODEL}"
    # No Content-Type header: httpx sets multipart/form-data with the boundary.
    headers = {"Authorization": f"Bearer {api_token}"}

    try:
        async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_S, transport=transport) as client:
            response = await client.post(url, data=data, files=files, headers=headers)
    except httpx.TimeoutException:
        # The model may still have run; keep the reservation.
        raise CloudflareAIError(
            "The Cloudflare AI request timed out after 120 seconds. Try again shortly.", 504
        )
    except httpx.RequestError as exc:
        neuron_budget.release(reservation)
        raise CloudflareAIError(f"Network error reaching Cloudflare: {exc}", 502)

    if response.status_code != 200:
        error, release = _classify_error(response)
        if release:
            neuron_budget.release(reservation)
        raise error

    return _extract_image(response)
