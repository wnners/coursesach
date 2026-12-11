from flask import Blueprint, g, jsonify, request

from ..auth import require_admin
from ..db import audit, db, doc_json, server_ts
from ..validation import ApiError, payload, required

bp = Blueprint("listings", __name__, url_prefix="/api/admin")

STATUSES = {"new", "interesting", "ignored", "contacted"}


@bp.get("/listings")
@require_admin
def list_listings():
    status = request.args.get("status")
    query = db.collection("listings")
    if status:
        if status not in STATUSES:
            raise ApiError("unknown status")
        query = query.where("status", "==", status)
    items = [doc_json(snapshot) for snapshot in query.stream()]
    items.sort(key=lambda item: item.get("parsedAt") or "", reverse=True)
    return jsonify(items=items[:300])


@bp.patch("/listings/<listing_id>")
@require_admin
def update_listing(listing_id):
    data = required(payload(), ["status"])
    if data["status"] not in STATUSES:
        raise ApiError("unknown status")
    reference = db.collection("listings").document(listing_id)
    if not reference.get().exists:
        raise ApiError("listing not found", 404)
    reference.update({"status": data["status"], "updatedAt": server_ts()})
    audit("update", "listing", listing_id, data, g.user)
    return jsonify(ok=True)


@bp.post("/parser/run")
@require_admin
def trigger_parser():
    from ..tasks.parser import run_parser, run_parser_task

    try:
        task = run_parser_task.delay()
        return jsonify(taskId=task.id, queued=True), 202
    except Exception:
        result = run_parser()
        return jsonify(taskId="inline", queued=False, **result), 200


@bp.get("/parser/runs")
@require_admin
def parser_runs():
    items = [doc_json(snapshot) for snapshot in db.collection("parse_runs").stream()]
    items.sort(key=lambda item: item.get("startedAt") or "", reverse=True)
    return jsonify(items=items[:50])
