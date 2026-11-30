"""
Tests for the FLUX.2 [klein] 9B Cloudflare client and the free-tier Neuron budget.
Run with:  python -m pytest modules/tryon/tests/ -v

No real Cloudflare calls: requests go to an httpx.MockTransport.
"""

import asyncio
import base64
import io
import os
import re
import sys
from unittest.mock import AsyncMock, patch

import httpx
import pytest
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from services import cloudflare_ai, neuron_budget  # noqa: E402
from services.cloudflare_ai import (  # noqa: E402
    MODEL,
    CloudflareAIError,
    estimate_neurons,
    output_size_for,
    transform_image,
)
from services.costume_prompts import reference_image_path  # noqa: E402


# ── Helpers ───────────────────────────────────────────────────────────────────

def _jpeg(w=800, h=600, color=(128, 64, 32)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (w, h), color).save(buf, format="JPEG")
    return buf.getvalue()


def _ok_response(_request=None) -> httpx.Response:
    img = io.BytesIO()
    Image.new("RGB", (1024, 768), (200, 20, 20)).save(img, format="JPEG")
    return httpx.Response(
        200,
        json={
            "result": {"image": base64.b64encode(img.getvalue()).decode()},
            "success": True,
            "errors": [],
            "messages": [],
        },
    )


def _cf_error(status: int, code: int, message: str) -> httpx.Response:
    return httpx.Response(
        status,
        json={"result": None, "success": False, "errors": [{"code": code, "message": message}], "messages": []},
    )


def _parse_multipart(request: httpx.Request) -> dict[str, bytes]:
    """Return {field_name: raw_bytes} for a multipart/form-data request (binary-safe)."""
    body = request.read()
    boundary = request.headers["content-type"].split("boundary=", 1)[1].strip('"').encode()
    fields = {}
    for part in body.split(b"--" + boundary)[1:-1]:  # skip preamble and closing "--"
        headers, _, content = part[2:].partition(b"\r\n\r\n")  # drop leading CRLF
        name = re.search(rb'name="([^"]+)"', headers).group(1).decode()
        fields[name] = content[:-2]  # drop trailing CRLF before the next boundary
    return fields


class Recorder:
    """MockTransport handler that records requests and returns a canned response."""

    def __init__(self, responder):
        self.responder = responder
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        return self.responder(request)

    @property
    def transport(self):
        return httpx.MockTransport(self)


def _run(recorder: Recorder, **kwargs) -> bytes:
    kwargs.setdefault("image_bytes", _jpeg())
    kwargs.setdefault("prompt", "Annabelle haunted doll")
    kwargs.setdefault("negative_prompt", "cartoon")
    return asyncio.run(transform_image(transport=recorder.transport, **kwargs))


@pytest.fixture(autouse=True)
def _isolated_env(tmp_path, monkeypatch):
    monkeypatch.setenv("CF_ACCOUNT_ID", "test-account")
    monkeypatch.setenv("CF_API_TOKEN", "test-token")
    monkeypatch.setenv("NEURON_USAGE_FILE", str(tmp_path / "usage.json"))
    monkeypatch.delenv("NEURON_DAILY_LIMIT", raising=False)


# ── Request shape ─────────────────────────────────────────────────────────────

def test_request_is_multipart_with_photo_and_reference():
    reference = reference_image_path("annabelle").read_bytes()
    rec = Recorder(_ok_response)

    result = _run(rec, reference_bytes=reference)

    assert len(rec.requests) == 1
    req = rec.requests[0]
    assert req.method == "POST"
    assert str(req.url) == (
        "https://api.cloudflare.com/client/v4/accounts/test-account/ai/run/"
        "@cf/black-forest-labs/flux-2-klein-9b"
    )
    assert req.headers["authorization"] == "Bearer test-token"
    assert req.headers["content-type"].startswith("multipart/form-data; boundary=")

    fields = _parse_multipart(req)
    assert {"prompt", "input_image_0", "input_image_1", "width", "height"} <= set(fields)
    # SD-era parameters must not be sent to FLUX.2 [klein]
    for removed in ("image_b64", "mask_b64", "strength", "num_steps", "negative_prompt"):
        assert removed not in fields

    prompt = fields["prompt"].decode()
    assert "image 0" in prompt and "image 1" in prompt
    assert "Annabelle haunted doll" in prompt
    assert "Avoid: cartoon" in prompt

    # Every input image must be smaller than 512x512
    for name in ("input_image_0", "input_image_1"):
        w, h = Image.open(io.BytesIO(fields[name])).size
        assert w < 512 and h < 512, f"{name} is {w}x{h}"

    # 800x600 photo -> output keeps 4:3, longest side 1024, multiples of 16
    assert (int(fields["width"]), int(fields["height"])) == (1024, 768)

    # Response is decoded from base64 and returned as PNG
    assert result[:8] == b"\x89PNG\r\n\x1a\n"
    assert Image.open(io.BytesIO(result)).size == (1024, 768)


def test_without_reference_sends_only_photo():
    rec = Recorder(_ok_response)
    _run(rec, reference_bytes=None)
    fields = _parse_multipart(rec.requests[0])
    assert "input_image_0" in fields
    assert "input_image_1" not in fields


def test_route_sends_annabelle_reference_image():
    from fastapi.testclient import TestClient
    from main import app

    fake_png = _ok_response().content  # any bytes; route only base64-encodes
    mock = AsyncMock(return_value=fake_png)
    with patch("routes.transform.transform_image", new=mock):
        res = TestClient(app).post(
            "/api/transform",
            files={"photo": ("me.jpg", _jpeg(), "image/jpeg")},
            data={"costume_id": "annabelle"},
        )
    assert res.status_code == 200
    sent_ref = mock.await_args.kwargs["reference_bytes"]
    assert sent_ref == reference_image_path("annabelle").read_bytes()


def test_every_costume_has_a_reference_image_on_disk():
    from services.costume_prompts import VALID_COSTUME_IDS

    for cid in VALID_COSTUME_IDS:
        path = reference_image_path(cid)
        assert path is not None and path.is_file(), f"missing reference for {cid}: {path}"


def test_output_size_rules():
    for w, h in [(800, 600), (600, 800), (511, 383), (4000, 1000), (300, 2000)]:
        ow, oh = output_size_for(w, h)
        assert ow % 16 == 0 and oh % 16 == 0
        assert 256 <= ow <= 1920 and 256 <= oh <= 1920
        assert ow * oh <= 1024 * 1024
        assert max(ow, oh) <= 1024


# ── Neuron estimate and budget ────────────────────────────────────────────────

def test_estimate_matches_published_rates():
    # First output MP (1363.64) + two inputs rounded up to 1 MP each (2 x 181.82)
    assert estimate_neurons((1024, 768), [(511, 383), (436, 511)]) == pytest.approx(1727.28)
    assert estimate_neurons((1024, 1024), [(511, 511)]) == pytest.approx(1545.46)


def test_daily_limit_cannot_exceed_free_allocation(monkeypatch):
    monkeypatch.setenv("NEURON_DAILY_LIMIT", "50000")
    assert neuron_budget.daily_limit() == 10_000
    monkeypatch.setenv("NEURON_DAILY_LIMIT", "3000")
    assert neuron_budget.daily_limit() == 3000
    monkeypatch.setenv("NEURON_DAILY_LIMIT", "not-a-number")
    assert neuron_budget.daily_limit() == 10_000


def test_budget_blocks_request_before_it_is_sent():
    rec = Recorder(_ok_response)
    reference = reference_image_path("annabelle").read_bytes()

    # 1727.28 Neurons each: 5 fit in 10,000, the 6th would exceed it.
    for _ in range(5):
        _run(rec, reference_bytes=reference)
    assert len(rec.requests) == 5

    with pytest.raises(CloudflareAIError) as exc:
        _run(rec, reference_bytes=reference)
    assert exc.value.status_code == 429
    assert "nothing was sent" in str(exc.value)
    assert len(rec.requests) == 5  # the 6th call never reached Cloudflare

    status = neuron_budget.status()
    assert status["neurons_limit"] == 10_000
    assert status["neurons_used"] <= 10_000
    assert status["requests_today"] == 5


def test_cloudflare_3036_is_reported_as_quota_and_blocks_further_calls():
    rec = Recorder(lambda r: _cf_error(
        429, 3036,
        "You have used up your daily free allocation of 10,000 neurons. "
        "Please upgrade to Cloudflare's Workers Paid plan if you would like to continue usage.",
    ))

    with pytest.raises(CloudflareAIError) as exc:
        _run(rec)
    assert exc.value.status_code == 429
    assert "10,000 Neurons" in str(exc.value)
    assert "nothing was billed" in str(exc.value)

    # Ledger is now marked exhausted; the next call is refused locally.
    with pytest.raises(CloudflareAIError) as exc2:
        _run(rec)
    assert exc2.value.status_code == 429
    assert len(rec.requests) == 1
    assert neuron_budget.status()["neurons_remaining"] == 0


def test_capacity_error_releases_the_reservation():
    rec = Recorder(lambda r: _cf_error(429, 3040, "Capacity temporarily exceeded, please try again."))
    with pytest.raises(CloudflareAIError) as exc:
        _run(rec)
    assert exc.value.status_code == 503
    assert neuron_budget.status()["neurons_used"] == 0


def test_paid_plan_error_has_no_fallback():
    rec = Recorder(lambda r: _cf_error(403, 5035, "This model requires a Workers Paid plan."))
    with pytest.raises(CloudflareAIError) as exc:
        _run(rec)
    assert exc.value.status_code == 403
    assert len(rec.requests) == 1  # no retry, no other model
    assert MODEL in str(rec.requests[0].url)


def test_auth_error_maps_to_401_and_releases():
    rec = Recorder(lambda r: _cf_error(401, 10000, "Authentication error"))
    with pytest.raises(CloudflareAIError) as exc:
        _run(rec)
    assert exc.value.status_code == 401
    assert neuron_budget.status()["neurons_used"] == 0


def test_missing_credentials_sends_nothing(monkeypatch):
    monkeypatch.delenv("CF_ACCOUNT_ID")
    rec = Recorder(_ok_response)
    with pytest.raises(CloudflareAIError) as exc:
        _run(rec)
    assert exc.value.status_code == 503
    assert rec.requests == []


def test_response_without_image_is_an_error():
    rec = Recorder(lambda r: httpx.Response(200, json={"result": {}, "success": True}))
    with pytest.raises(CloudflareAIError) as exc:
        _run(rec)
    assert exc.value.status_code == 502


def test_no_paid_routes_in_client_source():
    """Guard against someone adding AI Gateway / unified billing or a fallback model."""
    src = open(cloudflare_ai.__file__, encoding="utf-8").read()
    code = src.split('"""', 2)[2]  # everything after the module docstring
    assert "gateway.ai.cloudflare.com" not in code
    assert "runwayml" not in code and "stable-diffusion" not in code
    assert code.count('MODEL = "') == 1
    assert cloudflare_ai.MODEL == "@cf/black-forest-labs/flux-2-klein-9b"
