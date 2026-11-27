"""
backend/app.py
--------------
Flask application entry point for the budget module.

Starts on port 5003.  All budget routes are served under /api/budget.
CORS is enabled for all origins in development; tighten origins= for production.

Usage
~~~~~
    # Development
    py backend/app.py

    # Production (via gunicorn)
    gunicorn -w 4 -b 0.0.0.0:5003 "backend.app:create_app()"
"""

import logging
import os

from flask import Flask, jsonify
from flask_cors import CORS

from backend.routes.budget import budget_bp

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s  %(message)s",
)
logger = logging.getLogger(__name__)


def create_app() -> Flask:
    """
    Application factory.

    Registers the budget Blueprint and enables CORS.
    Returns the configured Flask app without starting the server — suitable
    for use with gunicorn or in tests.
    """
    app = Flask(__name__)

    # ── CORS ──────────────────────────────────────────────────────────────
    # Allow all origins in development.  Set CORS_ORIGINS env var to restrict:
    #   CORS_ORIGINS="http://localhost:3002" py backend/app.py
    allowed_origins = os.environ.get("CORS_ORIGINS", "*")
    CORS(app, resources={r"/api/*": {"origins": allowed_origins}})

    # ── Blueprints ────────────────────────────────────────────────────────
    app.register_blueprint(budget_bp, url_prefix="/api/budget")

    # ── Global error handlers ─────────────────────────────────────────────
    @app.errorhandler(404)
    def not_found(exc):
        return jsonify({"error": "Endpoint not found."}), 404

    @app.errorhandler(405)
    def method_not_allowed(exc):
        return jsonify({"error": "Method not allowed."}), 405

    @app.errorhandler(500)
    def internal_error(exc):
        logger.exception("Unhandled server error")
        return jsonify({"error": "An unexpected server error occurred."}), 500

    logger.info("Budget app created. Blueprint mounted at /api/budget")
    return app


# ── Dev server entry point ────────────────────────────────────────────────────

if __name__ == "__main__":
    port = int(os.environ.get("BUDGET_PORT", 5003))
    app  = create_app()
    logger.info("Starting budget backend on port %d", port)
    app.run(host="0.0.0.0", port=port, debug=True)
