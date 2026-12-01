"""
tests/test_budget_routes.py
---------------------------
Integration tests for POST /api/budget/plan using Flask's test client.
No network calls are made — the services run against in-memory data.
"""

import sys
from pathlib import Path

import pytest

# Make the backend package importable
sys.path.insert(0, str(Path(__file__).parent.parent))

from backend.app import create_app


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture()
def client():
    """Create a Flask test client with testing mode enabled."""
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as c:
        yield c


# Minimal valid two-component payload reused across tests
VALID_BODY = {
    "budget": 100.0,
    "components": [
        {
            "component_id": "vampire_cape",
            "options": [
                {"title": "Budget Cape",  "price": 12.99, "similarity_score": 0.70,
                 "currency": "USD", "store": "Meesho"},
                {"title": "Premium Cape", "price": 24.50, "similarity_score": 0.95,
                 "currency": "USD", "store": "Amazon"},
            ],
        },
        {
            "component_id": "vampire_top",
            "options": [
                {"title": "Gothic Shirt", "price": 18.00, "similarity_score": 0.85,
                 "currency": "USD", "store": "Amazon"},
            ],
        },
    ],
}


# ---------------------------------------------------------------------------
# Happy-path tests
# ---------------------------------------------------------------------------

class TestPlanSuccess:

    def test_returns_200(self, client):
        res = client.post("/api/budget/plan", json=VALID_BODY)
        assert res.status_code == 200

    def test_response_has_required_keys(self, client):
        res = client.post("/api/budget/plan", json=VALID_BODY)
        body = res.get_json()
        assert {"total_cost", "within_budget", "outfit", "alternatives"}.issubset(body)

    def test_within_budget_true_for_generous_budget(self, client):
        res = client.post("/api/budget/plan", json=VALID_BODY)
        body = res.get_json()
        assert body["within_budget"] is True

    def test_outfit_has_one_entry_per_component(self, client):
        res = client.post("/api/budget/plan", json=VALID_BODY)
        body = res.get_json()
        outfit_ids = {o["component_id"] for o in body["outfit"]}
        assert outfit_ids == {"vampire_cape", "vampire_top"}

    def test_total_cost_matches_outfit_prices(self, client):
        res = client.post("/api/budget/plan", json=VALID_BODY)
        body = res.get_json()
        expected = round(sum(o["price"] for o in body["outfit"]), 2)
        assert body["total_cost"] == expected

    def test_highest_similarity_chosen_within_budget(self, client):
        """With a large enough budget both Premium Cape and Gothic Shirt should be chosen."""
        res = client.post("/api/budget/plan", json=VALID_BODY)
        body = res.get_json()
        cape_choice = next(o for o in body["outfit"] if o["component_id"] == "vampire_cape")
        assert cape_choice["title"] == "Premium Cape"

    def test_within_budget_false_when_over(self, client):
        """With budget $5, nothing fits — expect within_budget false and cheapest fallback."""
        body = {
            "budget": 5.0,
            "components": [
                {
                    "component_id": "hat",
                    "options": [{"title": "Pricey Hat", "price": 30.0,
                                 "similarity_score": 0.9, "currency": "USD", "store": "Amazon"}],
                }
            ],
        }
        res = client.post("/api/budget/plan", json=body)
        data = res.get_json()
        assert res.status_code == 200
        assert data["within_budget"] is False
        assert data["outfit"][0]["title"] == "Pricey Hat"

    def test_zero_budget_free_option_accepted(self, client):
        body = {
            "budget": 0.0,
            "components": [
                {
                    "component_id": "badge",
                    "options": [{"title": "Free Badge", "price": 0.0,
                                 "similarity_score": 0.5, "currency": "USD", "store": "Amazon"}],
                }
            ],
        }
        res = client.post("/api/budget/plan", json=body)
        data = res.get_json()
        assert res.status_code == 200
        assert data["within_budget"] is True
        assert data["total_cost"] == 0.0

    def test_exact_budget_boundary_accepted(self, client):
        body = {
            "budget": 20.0,
            "components": [
                {
                    "component_id": "cape",
                    "options": [{"title": "Cape", "price": 20.0,
                                 "similarity_score": 0.8, "currency": "USD", "store": "Amazon"}],
                }
            ],
        }
        res = client.post("/api/budget/plan", json=body)
        data = res.get_json()
        assert res.status_code == 200
        assert data["within_budget"] is True


# ---------------------------------------------------------------------------
# Input validation — 400 errors
# ---------------------------------------------------------------------------

class TestPlanValidation:

    def _post(self, client, body):
        return client.post("/api/budget/plan", json=body)

    def test_missing_budget_returns_400(self, client):
        res = self._post(client, {"components": [
            {"component_id": "hat", "options": [{"price": 5, "similarity_score": 0.5}]}
        ]})
        assert res.status_code == 400
        assert "budget" in res.get_json()["error"].lower()

    def test_negative_budget_returns_400(self, client):
        body = dict(VALID_BODY, budget=-10)
        res = self._post(client, body)
        assert res.status_code == 400
        assert "non-negative" in res.get_json()["error"]

    def test_non_numeric_budget_returns_400(self, client):
        body = dict(VALID_BODY, budget="a lot")
        res = self._post(client, body)
        assert res.status_code == 400

    def test_missing_components_returns_400(self, client):
        res = self._post(client, {"budget": 50})
        assert res.status_code == 400
        assert "components" in res.get_json()["error"].lower()

    def test_empty_components_returns_400(self, client):
        res = self._post(client, {"budget": 50, "components": []})
        assert res.status_code == 400

    def test_component_missing_id_returns_400(self, client):
        res = self._post(client, {
            "budget": 50,
            "components": [{"options": [{"price": 5, "similarity_score": 0.5}]}],
        })
        assert res.status_code == 400
        assert "component_id" in res.get_json()["error"]

    def test_component_missing_options_returns_400(self, client):
        res = self._post(client, {
            "budget": 50,
            "components": [{"component_id": "hat"}],
        })
        assert res.status_code == 400

    def test_component_empty_options_returns_400(self, client):
        res = self._post(client, {
            "budget": 50,
            "components": [{"component_id": "hat", "options": []}],
        })
        assert res.status_code == 400

    def test_option_missing_price_returns_400(self, client):
        res = self._post(client, {
            "budget": 50,
            "components": [
                {"component_id": "hat", "options": [{"similarity_score": 0.5}]}
            ],
        })
        assert res.status_code == 400
        assert "price" in res.get_json()["error"]

    def test_option_missing_score_returns_400(self, client):
        res = self._post(client, {
            "budget": 50,
            "components": [
                {"component_id": "hat", "options": [{"price": 10}]}
            ],
        })
        assert res.status_code == 400
        assert "similarity_score" in res.get_json()["error"]

    def test_option_negative_price_returns_400(self, client):
        res = self._post(client, {
            "budget": 50,
            "components": [
                {"component_id": "hat", "options": [{"price": -5, "similarity_score": 0.5}]}
            ],
        })
        assert res.status_code == 400

    def test_option_score_out_of_range_returns_400(self, client):
        res = self._post(client, {
            "budget": 50,
            "components": [
                {"component_id": "hat", "options": [{"price": 5, "similarity_score": 1.5}]}
            ],
        })
        assert res.status_code == 400

    def test_no_json_body_returns_400(self, client):
        res = client.post("/api/budget/plan", data="not json",
                          content_type="text/plain")
        assert res.status_code == 400

    def test_owned_items_not_list_returns_400(self, client):
        body = dict(VALID_BODY, owned_items="black dress")
        res = self._post(client, body)
        assert res.status_code == 400


# ---------------------------------------------------------------------------
# Global error handlers
# ---------------------------------------------------------------------------

class TestErrorHandlers:

    def test_404_returns_json_error(self, client):
        res = client.get("/api/budget/nonexistent")
        assert res.status_code == 404
        assert "error" in res.get_json()

    def test_405_returns_json_error(self, client):
        res = client.get("/api/budget/plan")  # GET instead of POST
        assert res.status_code == 405
        assert "error" in res.get_json()
