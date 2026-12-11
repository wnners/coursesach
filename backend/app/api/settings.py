from flask import Blueprint, g, jsonify

from ..auth import require_admin
from ..db import audit, db, get_doc, server_ts
from ..validation import ApiError, payload, required

bp = Blueprint("settings", __name__, url_prefix="/api/admin/settings")


@bp.get("/valuation")
@require_admin
def get_valuation():
    return jsonify(value=get_doc("settings", "valuation") or {})


@bp.patch("/valuation")
@require_admin
def update_valuation():
    data = required(payload(), ["value"])
    if not isinstance(data["value"], dict):
        raise ApiError("value must be an object")
    db.collection("settings").document("valuation").set(
        {"value": data["value"], "updatedAt": server_ts()}
    )
    audit("update", "settings", "valuation", data, g.user)
    return jsonify(ok=True)


@bp.get("/searches")
@require_admin
def get_searches():
    document = get_doc("settings", "searches") or {}
    return jsonify(value=document.get("value") or [])


@bp.patch("/searches")
@require_admin
def update_searches():
    data = required(payload(), ["value"])
    if not isinstance(data["value"], list):
        raise ApiError("value must be an array")
    db.collection("settings").document("searches").set(
        {"value": data["value"], "updatedAt": server_ts()}
    )
    audit("update", "settings", "searches", data, g.user)
    return jsonify(ok=True)
