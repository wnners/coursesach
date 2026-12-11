from flask import Blueprint, g, jsonify, request

from ..auth import require_admin
from ..db import audit
from ..services.storage import upload_image
from ..validation import ApiError

bp = Blueprint("uploads", __name__, url_prefix="/api/admin")


@bp.post("/uploads")
@require_admin
def upload():
    folder = request.args.get("folder") or request.form.get("folder") or "products"
    files = request.files.getlist("file")
    if not files:
        raise ApiError("file is required")
    images = [upload_image(file, folder) for file in files]
    audit("upload", folder, None, {"paths": [image["path"] for image in images]}, g.user)
    return jsonify(images=images), 201
