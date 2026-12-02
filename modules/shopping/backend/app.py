"""
backend/app.py
--------------
Flask entry point for the costume catalogue (Person 2A). Port 5002, matching
frontend/vite.config.js. Same layout as modules/budget/backend/app.py.

Usage (from modules/shopping):
    python -m backend.app
    CATALOGUE_PORT=5010 python -m backend.app
"""

import logging
import os

from flask import Flask, jsonify
from flask_cors import CORS

from backend.routes.catalogue import catalogue_bp

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s  %(message)s",
)
logger = logging.getLogger(__name__)


def create_app() -> Flask:
    app = Flask(__name__)
    app.json.sort_keys = False  # keep catalogue field order

    allowed_origins = os.environ.get("CORS_ORIGINS", "*")
    CORS(app, resources={r"/api/*": {"origins": allowed_origins}})

    app.register_blueprint(catalogue_bp, url_prefix="/api/shopping")

    @app.route("/api/shopping/health")
    def health():
        return jsonify({"status": "ok"}), 200

    @app.errorhandler(404)
    def not_found(_exc):
        return jsonify({"error": "Endpoint not found."}), 404

    @app.errorhandler(405)
    def method_not_allowed(_exc):
        return jsonify({"error": "Method not allowed."}), 405

    @app.errorhandler(500)
    def internal_error(_exc):
        logger.exception("Unhandled server error")
        return jsonify({"error": "An unexpected server error occurred."}), 500

    return app


if __name__ == "__main__":
    port = int(os.environ.get("CATALOGUE_PORT", 5002))
    create_app().run(host="127.0.0.1", port=port, debug=os.environ.get("FLASK_DEBUG") == "1")
