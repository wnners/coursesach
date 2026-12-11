from flask import Blueprint, jsonify

from ..auth import require_admin
from ..db import db, doc_json

bp = Blueprint("logs", __name__, url_prefix="/api/admin")


@bp.get("/logs")
@require_admin
def list_logs():
    items = [doc_json(snapshot) for snapshot in db.collection("logs").stream()]
    items.sort(key=lambda item: item.get("createdAt") or "", reverse=True)
    return jsonify(items=items[:300])
