"""
backend/routes/catalogue.py
---------------------------
Flask Blueprint for the costume catalogue (Person 2A), mounted at /api/shopping.

Endpoints
~~~~~~~~~
    GET /api/shopping/catalogue
        Costumes grouped by aesthetic: { "gothic": [...], "horror": [...], ... }
        (the contract the original frontend's fetchCatalogue() expects).
        Optional filters: q, aesthetic, type, tryon=1

    GET /api/shopping/costumes
        { "costumes": [...], "count": n, "facets": {...} }  with the same filters.

    GET /api/shopping/costumes/<costume_id>
        One costume, or 404 { "error": ... }

Product search and price comparison are handled by Person 2B's module
(modules/shopping/products, POST /api/products/search), which receives the
selected costume's components.
"""

import logging
import re

from flask import Blueprint, jsonify, request

from backend.services.catalogue_service import (
    facets,
    filter_costumes,
    get_costume,
    group_by_aesthetic,
    load_costumes,
)

logger = logging.getLogger(__name__)

catalogue_bp = Blueprint("catalogue", __name__)

_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
_MAX_QUERY = 100


def _bad_request(message: str):
    return jsonify({"error": message}), 400


def _read_filters():
    """Parse and validate the shared query-string filters."""
    q = request.args.get("q", "")
    if len(q) > _MAX_QUERY:
        return None, _bad_request(f"'q' must be at most {_MAX_QUERY} characters.")
    aesthetic = request.args.get("aesthetic", "")
    component_type = request.args.get("type", "")
    for name, value in (("aesthetic", aesthetic), ("type", component_type)):
        if value and not _ID_RE.match(value):
            return None, _bad_request(f"'{name}' contains invalid characters.")
    tryon = request.args.get("tryon", "").lower() in ("1", "true", "yes")
    return dict(q=q, aesthetic=aesthetic, component_type=component_type, tryon_only=tryon), None


def _catalogue_or_error():
    try:
        return load_costumes(), None
    except (OSError, ValueError) as exc:
        logger.exception("Could not load catalogue")
        return None, (jsonify({"error": f"Costume catalogue is unavailable: {exc}"}), 500)


@catalogue_bp.route("/catalogue", methods=["GET"])
def catalogue():
    filters, err = _read_filters()
    if err:
        return err
    costumes, err = _catalogue_or_error()
    if err:
        return err
    return jsonify(group_by_aesthetic(filter_costumes(costumes, **filters))), 200


@catalogue_bp.route("/costumes", methods=["GET"])
def list_costumes():
    filters, err = _read_filters()
    if err:
        return err
    costumes, err = _catalogue_or_error()
    if err:
        return err
    matched = filter_costumes(costumes, **filters)
    return jsonify({"costumes": matched, "count": len(matched), "facets": facets(costumes)}), 200


@catalogue_bp.route("/costumes/<costume_id>", methods=["GET"])
def costume_detail(costume_id: str):
    if not _ID_RE.match(costume_id):
        return _bad_request("Invalid costume id.")
    try:
        costume = get_costume(costume_id)
    except (OSError, ValueError) as exc:
        return jsonify({"error": f"Costume catalogue is unavailable: {exc}"}), 500
    if costume is None:
        return jsonify({"error": f"Costume '{costume_id}' not found."}), 404
    return jsonify(costume), 200
