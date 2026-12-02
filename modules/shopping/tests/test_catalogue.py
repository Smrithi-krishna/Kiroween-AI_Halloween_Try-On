"""
Tests for the costume catalogue backend.
Run from modules/shopping:  python -m pytest tests -v
"""

import json
import os
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.app import create_app  # noqa: E402
from backend.services import catalogue_service as svc  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
TRYON_PUBLIC = ROOT.parent / "tryon" / "frontend" / "public"
TRYON_IDS = {"annabelle", "nun", "horror_nurse", "samara", "pennywise", "m3gan", "vampire", "haunted_bride"}


@pytest.fixture()
def client():
    return create_app().test_client()


def _costumes():
    return json.load(open(ROOT / "assets" / "catalogue.json", encoding="utf-8"))["costumes"]


# ── Data integrity ────────────────────────────────────────────────────────────

def test_every_costume_has_required_fields():
    ids = set()
    for c in _costumes():
        for key in ("id", "name", "aesthetic", "description", "components", "highlights"):
            assert c.get(key), f"{c.get('id')} missing {key}"
        assert c["id"] not in ids
        ids.add(c["id"])
        comp_ids = [comp["id"] for comp in c["components"]]
        assert len(comp_ids) == len(set(comp_ids))
        for comp in c["components"]:
            assert comp["name"] and comp["type"] and comp["search_keywords"]


def test_original_person_2a_costumes_are_preserved():
    ids = {c["id"] for c in _costumes()}
    assert {"vampire", "witch", "ghost", "skeleton", "pumpkin_knight",
            "dark_fairy", "candy_witch", "eldritch_mage"} <= ids


def test_images_exist_on_disk():
    for c in _costumes():
        if c["image"]:
            assert (TRYON_PUBLIC / c["image"].lstrip("/")).is_file(), c["image"]


def test_tryon_ids_match_tryon_module():
    linked = {c["tryon_id"] for c in _costumes() if c["tryon_id"]}
    assert linked == TRYON_IDS


# ── GET /api/shopping/catalogue (original grouped contract) ───────────────────

def test_catalogue_is_grouped_by_aesthetic_in_display_order(client):
    res = client.get("/api/shopping/catalogue")
    assert res.status_code == 200
    data = res.get_json()
    assert list(data)[:4] == ["gothic", "horror", "fantasy", "cute"]
    assert sum(len(v) for v in data.values()) == len(_costumes())
    for aesthetic, items in data.items():
        assert all(c["aesthetic"] == aesthetic for c in items)


def test_catalogue_accepts_filters(client):
    data = client.get("/api/shopping/catalogue?aesthetic=gothic").get_json()
    assert list(data) == ["gothic"]


# ── GET /api/shopping/costumes ────────────────────────────────────────────────

def test_costumes_list_with_facets(client):
    body = client.get("/api/shopping/costumes").get_json()
    assert body["count"] == len(body["costumes"]) == len(_costumes())
    f = body["facets"]
    assert f["total"] == len(_costumes())
    assert {a["id"] for a in f["aesthetics"]} == {"gothic", "horror", "fantasy", "cute"}
    assert f["tryon_available"] == len(TRYON_IDS)
    assert {t["id"] for t in f["component_types"]} >= {"hat", "cape", "top", "mask", "accessory", "dress", "wig"}


@pytest.mark.parametrize("query,expected", [
    ("vampire", {"vampire"}),
    ("RED BALLOON", {"pennywise"}),
    ("braided wig", {"annabelle"}),
    ("witch hat", {"witch", "candy_witch"}),
])
def test_search_matches_names_descriptions_and_components(client, query, expected):
    body = client.get("/api/shopping/costumes", query_string={"q": query}).get_json()
    assert {c["id"] for c in body["costumes"]} == expected


def test_filters_combine(client):
    body = client.get("/api/shopping/costumes?aesthetic=horror&type=wig&tryon=1").get_json()
    ids = {c["id"] for c in body["costumes"]}
    assert ids == {"annabelle", "samara", "pennywise"}
    for c in body["costumes"]:
        assert c["aesthetic"] == "horror" and c["tryon_id"]
        assert "wig" in {comp["type"] for comp in c["components"]}


def test_no_matches_returns_empty_list(client):
    body = client.get("/api/shopping/costumes?q=astronaut").get_json()
    assert body["costumes"] == [] and body["count"] == 0


@pytest.mark.parametrize("qs", ["q=" + "x" * 101, "aesthetic=<script>", "type=a b"])
def test_invalid_filters_are_rejected(client, qs):
    res = client.get(f"/api/shopping/costumes?{qs}")
    assert res.status_code == 400
    assert "error" in res.get_json()


# ── GET /api/shopping/costumes/<id> ──────────────────────────────────────────

def test_costume_detail(client):
    res = client.get("/api/shopping/costumes/annabelle")
    assert res.status_code == 200
    c = res.get_json()
    assert c["name"] == "Annabelle Inspired"
    assert c["tryon_id"] == "annabelle"
    assert [comp["id"] for comp in c["components"]][0] == "annabelle_dress"


def test_costume_detail_not_found(client):
    res = client.get("/api/shopping/costumes/no_such_costume")
    assert res.status_code == 404
    assert "not found" in res.get_json()["error"]


def test_costume_detail_rejects_bad_id(client):
    assert client.get("/api/shopping/costumes/bad%20id").status_code == 400


def test_unknown_endpoint_is_json_404(client):
    res = client.get("/api/shopping/nope")
    assert res.status_code == 404 and res.get_json()["error"]


def test_catalogue_unavailable_returns_500(client, monkeypatch, tmp_path):
    bad = tmp_path / "broken.json"
    bad.write_text("{not json", encoding="utf-8")
    monkeypatch.setenv("CATALOGUE_PATH", str(bad))
    res = client.get("/api/shopping/costumes")
    assert res.status_code == 500
    assert "unavailable" in res.get_json()["error"]


def test_handoff_shape_is_accepted_by_product_discovery():
    """A catalogue entry must pass Person 2B's request validation unchanged."""
    sys.path.insert(0, str(ROOT / "products" / "backend"))
    from routes.products import CostumeIn  # noqa: E402

    for c in _costumes():
        model = CostumeIn.model_validate(c)
        assert model.costume_id == c["id"]
        assert [comp.id for comp in model.components] == [comp["id"] for comp in c["components"]]
