import base64
import os
from pathlib import Path

from flask import Flask, Response, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from .config import BASE_DIR, Config
from .extensions import db as firestore_db
from .extensions import init_firebase, is_ready
from .logging_setup import configure_logging
from .validation import ApiError


def create_app(config_object=Config):
    app = Flask(__name__)
    app.config.from_object(config_object)
    app.config["PERMANENT_SESSION_LIFETIME"] = 60 * 60 * 24 * 30
    upload_dir = Path(app.config["UPLOAD_DIR"])
    if not upload_dir.is_absolute():
        upload_dir = BASE_DIR / upload_dir
    upload_dir.mkdir(parents=True, exist_ok=True)
    app.config["UPLOAD_DIR"] = str(upload_dir)
    configure_logging(app)
    CORS(app, origins=app.config["CORS_ORIGINS"], supports_credentials=True)
    init_firebase(app)

    from .api import register_blueprints
    from .cli import register_cli

    register_blueprints(app)
    register_cli(app)

    @app.get("/api/health")
    def health():
        return jsonify(
            status="ok",
            currency=app.config["CURRENCY"],
            firebase=is_ready(),
        )

    @app.get("/uploads/<path:filename>")
    def uploaded_file(filename):
        return send_from_directory(app.config["UPLOAD_DIR"], filename)

    @app.get("/api/media/<media_id>")
    def media_file(media_id):
        snapshot = firestore_db.collection("media").document(media_id).get()
        if not snapshot.exists:
            return jsonify(error="not found"), 404
        data = snapshot.to_dict() or {}
        try:
            raw = base64.b64decode(data.get("data", ""))
        except ValueError:
            return jsonify(error="not found"), 404
        response = Response(raw, mimetype=data.get("contentType", "image/webp"))
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return response

    dist_dir = Path(os.getenv("FRONTEND_DIST_DIR", BASE_DIR.parent / "dist"))
    index_file = dist_dir / "index.html"

    @app.get("/", defaults={"path": ""})
    @app.get("/<path:path>")
    def serve_frontend(path):
        if path.startswith("api/") or path.startswith("uploads/"):
            return jsonify(error="not found"), 404
        if path and (dist_dir / path).is_file():
            return send_from_directory(dist_dir, path)
        if index_file.is_file():
            return send_from_directory(dist_dir, "index.html")
        return jsonify(error="frontend build not found", hints="run npm run build"), 404

    @app.errorhandler(ApiError)
    def handle_api_error(error):
        return jsonify(error=error.message), error.status

    @app.errorhandler(HTTPException)
    def handle_http_error(error):
        return jsonify(error=error.description), error.code

    @app.errorhandler(Exception)
    def handle_unexpected(error):
        app.logger.exception(error)
        return jsonify(error="internal server error"), 500

    return app
