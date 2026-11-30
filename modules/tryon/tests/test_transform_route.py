"""
Tests for the /api/transform route.
Run with:  pytest modules/tryon/tests/ -v

These tests do NOT call the real Cloudflare API; they mock the AI client.
"""

import io
import base64
import pytest
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient
from PIL import Image

# Add backend to the import path
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from main import app

client = TestClient(app)


def _make_jpeg_bytes(w: int = 64, h: int = 64) -> bytes:
    """Create a minimal valid JPEG in memory."""
    img = Image.new("RGB", (w, h), color=(128, 64, 32))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def _make_fake_result_png() -> bytes:
    """Create a minimal valid PNG to simulate AI output."""
    img = Image.new("RGB", (512, 512), color=(180, 20, 20))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


# ── Health check ────────────────────────────────────────────────────────────

def test_health_unconfigured():
    """Health endpoint reports Cloudflare not configured without env vars."""
    with patch.dict(os.environ, {}, clear=False):
        os.environ.pop("CF_ACCOUNT_ID", None)
        os.environ.pop("CF_API_TOKEN", None)
        res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"
    assert res.json()["cloudflare_configured"] is False


# ── Input validation ─────────────────────────────────────────────────────────

def test_transform_missing_photo():
    res = client.post("/api/transform", data={"costume_id": "vampire"})
    assert res.status_code == 422  # FastAPI validation error


def test_transform_missing_costume():
    jpeg = _make_jpeg_bytes()
    res = client.post(
        "/api/transform",
        files={"photo": ("test.jpg", jpeg, "image/jpeg")},
        # no costume_id
    )
    assert res.status_code == 422


def test_transform_unknown_costume():
    jpeg = _make_jpeg_bytes()
    res = client.post(
        "/api/transform",
        files={"photo": ("test.jpg", jpeg, "image/jpeg")},
        data={"costume_id": "not_a_real_costume"},
    )
    assert res.status_code == 400
    assert "Unknown costume" in res.json()["detail"]


def test_transform_unsupported_mime():
    res = client.post(
        "/api/transform",
        files={"photo": ("test.gif", b"GIF89a", "image/gif")},
        data={"costume_id": "vampire"},
    )
    assert res.status_code == 422
    assert "Unsupported" in res.json()["detail"]


# ── Successful transformation (mocked) ──────────────────────────────────────

@pytest.mark.asyncio
async def test_transform_success():
    fake_png = _make_fake_result_png()

    with patch(
        "routes.transform.transform_image",
        new=AsyncMock(return_value=fake_png),
    ):
        jpeg = _make_jpeg_bytes()
        res = client.post(
            "/api/transform",
            files={"photo": ("me.jpg", jpeg, "image/jpeg")},
            data={"costume_id": "annabelle"},
        )

    assert res.status_code == 200
    body = res.json()
    assert "image" in body
    # Verify the returned value is valid base64 and decodes to the fake PNG
    decoded = base64.b64decode(body["image"])
    assert decoded == fake_png


# ── Cloudflare error propagation ─────────────────────────────────────────────

@pytest.mark.asyncio
async def test_transform_quota_exhausted():
    from services.cloudflare_ai import CloudflareAIError

    with patch(
        "routes.transform.transform_image",
        new=AsyncMock(side_effect=CloudflareAIError("quota exhausted", 429)),
    ):
        jpeg = _make_jpeg_bytes()
        res = client.post(
            "/api/transform",
            files={"photo": ("me.jpg", jpeg, "image/jpeg")},
            data={"costume_id": "vampire"},
        )

    assert res.status_code == 429
    assert "quota" in res.json()["error"].lower()


@pytest.mark.asyncio
async def test_transform_unconfigured_credentials():
    from services.cloudflare_ai import CloudflareAIError

    with patch(
        "routes.transform.transform_image",
        new=AsyncMock(side_effect=CloudflareAIError("not configured", 503)),
    ):
        jpeg = _make_jpeg_bytes()
        res = client.post(
            "/api/transform",
            files={"photo": ("me.jpg", jpeg, "image/jpeg")},
            data={"costume_id": "nun"},
        )

    assert res.status_code == 503


# ── Costume prompts ───────────────────────────────────────────────────────────

def test_all_costume_prompts_defined():
    from services.costume_prompts import COSTUME_PROMPTS, VALID_COSTUME_IDS

    for cid in VALID_COSTUME_IDS:
        cfg = COSTUME_PROMPTS.get(cid)
        assert cfg is not None, f"No prompt entry for costume '{cid}'"
        assert "prompt" in cfg
        assert "negative_prompt" in cfg
        assert 0 < cfg.get("strength", 0.5) <= 1.0
