"""
backend/routes/budget.py
------------------------
Flask Blueprint for the budget module.

Endpoints
~~~~~~~~~
    POST /api/budget/plan

        Request body (JSON):
            {
                "budget":      <number>,          -- required, >= 0
                "components":  [                  -- required, non-empty
                    {
                        "component_id": <str>,    -- required
                        "options": [              -- required, non-empty
                            {
                                "title":            <str>,
                                "price":            <number>,   -- required
                                "similarity_score": <number>,   -- required, 0-1
                                "currency":         <str>,
                                "store":            <str>,
                                "image":            <str>,
                                "url":              <str>
                            },
                            ...
                        ]
                    },
                    ...
                ],
                "products":    [...],             -- optional, used by alternatives
                "costumes":    [...],             -- optional, used by alternatives
                "owned_items": [<str>, ...]       -- optional, e.g. ["black dress"]
            }

        Success response 200:
            {
                "total_cost":    <number>,
                "within_budget": <bool>,
                "outfit":        [{component_id, title, price, ...}, ...],
                "alternatives":  [{...}, ...]
            }

        Error responses:
            400  { "error": "<message>" }   -- bad input
            500  { "error": "<message>" }   -- unexpected server error
"""

import logging

from flask import Blueprint, jsonify, request

from backend.services.alternatives import (
    recreate_with_owned,
    suggest_alternative_costumes,
)
from backend.services.optimizer import optimise_outfit

logger = logging.getLogger(__name__)

# Blueprint registered at /api/budget in app.py
budget_bp = Blueprint("budget", __name__)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _bad_request(message: str):
    """Return a 400 JSON error response."""
    return jsonify({"error": message}), 400


def _server_error(message: str):
    """Return a 500 JSON error response."""
    return jsonify({"error": message}), 500


def _validate_plan_body(body: dict) -> str | None:
    """
    Validate the POST /plan request body.

    Returns an error string if invalid, or None if the body is acceptable.
    """
    # ── budget ────────────────────────────────────────────────────────────
    if "budget" not in body:
        return "Missing required field: 'budget'."
    try:
        budget = float(body["budget"])
    except (TypeError, ValueError):
        return "'budget' must be a number."
    if budget < 0:
        return "'budget' must be non-negative."

    # ── components ────────────────────────────────────────────────────────
    components = body.get("components")
    if components is None:
        return "Missing required field: 'components'."
    if not isinstance(components, list):
        return "'components' must be a list."
    if len(components) == 0:
        return "'components' must not be empty."

    for idx, comp in enumerate(components):
        if not isinstance(comp, dict):
            return f"'components[{idx}]' must be an object."
        if "component_id" not in comp:
            return f"'components[{idx}]' is missing required field 'component_id'."

        options = comp.get("options")
        if options is None:
            return f"'components[{idx}]' is missing required field 'options'."
        if not isinstance(options, list):
            return f"'components[{idx}].options' must be a list."
        if len(options) == 0:
            cid = comp.get("component_id", idx)
            return f"'components[{idx}]' ('{cid}') has no options — at least one is required."

        for oidx, opt in enumerate(options):
            if not isinstance(opt, dict):
                return f"'components[{idx}].options[{oidx}]' must be an object."
            if "price" not in opt:
                return (
                    f"'components[{idx}].options[{oidx}]' is missing required field 'price'."
                )
            if "similarity_score" not in opt:
                return (
                    f"'components[{idx}].options[{oidx}]' is missing required field "
                    f"'similarity_score'."
                )
            try:
                price = float(opt["price"])
                if price < 0:
                    raise ValueError
            except (TypeError, ValueError):
                return (
                    f"'components[{idx}].options[{oidx}].price' must be a non-negative number."
                )
            try:
                score = float(opt["similarity_score"])
                if not (0.0 <= score <= 1.0):
                    raise ValueError
            except (TypeError, ValueError):
                return (
                    f"'components[{idx}].options[{oidx}].similarity_score' must be a "
                    f"number between 0 and 1."
                )

    # ── optional fields: type-check only ─────────────────────────────────
    if "owned_items" in body and not isinstance(body["owned_items"], list):
        return "'owned_items' must be a list of strings."

    if "products" in body and not isinstance(body["products"], list):
        return "'products' must be a list."

    if "costumes" in body and not isinstance(body["costumes"], list):
        return "'costumes' must be a list."

    return None  # all good


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@budget_bp.route("/plan", methods=["POST"])
def plan():
    """
    POST /api/budget/plan

    Core budget planning endpoint.  Runs the DP optimiser to pick the
    highest-similarity outfit within budget, then optionally enriches the
    response with:
      - owned-item analysis (if 'owned_items' is supplied)
      - alternative costume suggestions (if 'costumes' and 'products' are supplied)
    """
    # ── Parse JSON ────────────────────────────────────────────────────────
    body = request.get_json(silent=True)
    if body is None:
        return _bad_request("Request body must be valid JSON with Content-Type: application/json.")

    # ── Validate ──────────────────────────────────────────────────────────
    error_msg = _validate_plan_body(body)
    if error_msg:
        return _bad_request(error_msg)

    budget     = float(body["budget"])
    components = body["components"]
    owned_items = [str(item) for item in body.get("owned_items", [])]
    products    = body.get("products", [])
    costumes    = body.get("costumes", [])

    # ── Run optimiser ─────────────────────────────────────────────────────
    try:
        result = optimise_outfit(budget, components)
    except ValueError as exc:
        # Surface validation errors from the service layer
        logger.warning("optimise_outfit validation error: %s", exc)
        return _bad_request(str(exc))
    except Exception as exc:
        logger.exception("Unexpected error in optimise_outfit")
        return _server_error(f"Optimiser failed: {exc}")

    # ── Owned-item analysis (optional) ───────────────────────────────────
    # If the caller supplies owned_items AND at least one costume in the
    # costumes list matches the first chosen outfit component, run the
    # owned-item reducer.  Otherwise skip gracefully.
    owned_analysis = None
    if owned_items and costumes:
        # Try to find the costume that the components belong to.
        # We use the component_id prefix convention (e.g. "vampire_cape" → "vampire").
        # Callers can also pass a "costume_id" at the top level as an explicit hint.
        costume_id_hint = body.get("costume_id")
        target_costume = None

        if costume_id_hint:
            target_costume = next(
                (c for c in costumes if c.get("id") == costume_id_hint), None
            )

        if target_costume:
            try:
                owned_analysis = recreate_with_owned(target_costume, owned_items)
            except (ValueError, Exception) as exc:
                # Non-fatal: log and continue without owned analysis
                logger.warning("recreate_with_owned failed: %s", exc)

    # ── Alternative costume suggestions (optional) ────────────────────────
    alternative_costumes = []
    if costumes and products:
        costume_id_hint = body.get("costume_id")
        if costume_id_hint:
            try:
                alternative_costumes = suggest_alternative_costumes(
                    budget, costumes, products, costume_id_hint
                )
            except (ValueError, Exception) as exc:
                logger.warning("suggest_alternative_costumes failed: %s", exc)

    # ── Build response ────────────────────────────────────────────────────
    response = {
        "total_cost":    result["total_cost"],
        "within_budget": result["within_budget"],
        "outfit":        result["outfit"],
        "alternatives":  result["alternatives"],  # swap-level alternatives from optimizer
    }

    # Attach optional enrichments only when present, to keep the response lean
    if owned_analysis is not None:
        response["owned_analysis"] = owned_analysis

    if alternative_costumes:
        response["alternative_costumes"] = alternative_costumes

    return jsonify(response), 200
