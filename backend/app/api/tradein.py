import random

from flask import Blueprint, g, jsonify, request

from ..auth import current_user, require_admin
from ..db import audit, db, doc_json, server_ts
from ..services import mailer, telegram
from ..services.valuation import estimate
from ..validation import ApiError, payload, required

bp = Blueprint("tradein", __name__, url_prefix="/api")

STATUSES = {"new", "evaluated", "accepted", "rejected", "converted"}


@bp.get("/tradein/models")
def models():
    items = [doc_json(snapshot) for snapshot in db.collection("valuation_models").stream()]
    items = [item for item in items if item.get("active", True)]
    items.sort(key=lambda item: (item.get("brand", ""), item.get("model", "")))
    return jsonify(items=items)


@bp.post("/tradein/estimate")
def tradein_estimate():
    result = estimate(payload())
    return jsonify(result)


@bp.post("/tradein/requests")
def create_request():
    data = required(payload(), ["brand", "model", "storage", "phone"])
    device = {
        key: data.get(key)
        for key in (
            "brand",
            "model",
            "storage",
            "condition",
            "batteryHealth",
            "screenDamage",
            "bodyDamage",
            "waterDamage",
            "functional",
        )
    }
    result = estimate(device)
    user = current_user()
    code = f"{random.randint(100000, 999999)}"
    record = {
        "code": code,
        "userId": user["uid"] if user else None,
        "email": user["email"] if user else None,
        "device": device,
        "estimate": result["estimate"],
        "rangeLow": result["rangeLow"],
        "rangeHigh": result["rangeHigh"],
        "factors": result["factors"],
        "basePrice": result["basePrice"],
        "modelVersion": result["modelVersion"],
        "name": data.get("name") or "",
        "phone": data["phone"],
        "comment": data.get("comment") or "",
        "status": "new",
        "createdAt": server_ts(),
    }
    reference = db.collection("trade_ins").add(record)[1]
    audit("create", "trade_in", reference.id, record, None)
    title = f"{data['brand']} {data['model']} {data['storage']}"
    telegram.notify_admin(
        f"<b>Заявка Trade-In №{code}</b>\n{title}\n"
        f"Оценка: {result['estimate']} {result['currency']}\n"
        f"{record['name']} · {record['phone']}"
    )
    mailer.notify_admin(
        f"Заявка Trade-In №{code}",
        "\n".join(
            [
                f"Заявка №{code}",
                f"Устройство: {title}",
                f"Состояние: {device.get('condition')}",
                f"АКБ: {device.get('batteryHealth')}%",
                f"Оценка: от {result['rangeLow']} до {result['rangeHigh']} {result['currency']}",
                f"Клиент: {record['name'] or '—'}",
                f"Телефон: {record['phone']}",
                f"Комментарий: {record['comment'] or '—'}",
            ]
        ),
    )
    return jsonify(id=reference.id, code=code, estimate=result["estimate"]), 201


@bp.get("/admin/tradein")
@require_admin
def admin_requests():
    status = request.args.get("status")
    query = db.collection("trade_ins")
    if status:
        if status not in STATUSES:
            raise ApiError("unknown status")
        query = query.where("status", "==", status)
    items = [doc_json(snapshot) for snapshot in query.stream()]
    items.sort(key=lambda item: item.get("createdAt") or "", reverse=True)
    return jsonify(items=items)


@bp.patch("/admin/tradein/<request_id>")
@require_admin
def update_request(request_id):
    data = required(payload(), ["status"])
    if data["status"] not in STATUSES:
        raise ApiError("unknown status")
    reference = db.collection("trade_ins").document(request_id)
    if not reference.get().exists:
        raise ApiError("request not found", 404)
    update = {"status": data["status"], "updatedAt": server_ts()}
    if "finalPrice" in data:
        update["finalPrice"] = data["finalPrice"]
    reference.update(update)
    audit("update", "trade_in", request_id, update, g.user)
    return jsonify(ok=True)


@bp.get("/admin/valuation-models")
@require_admin
def admin_models():
    return jsonify(items=[doc_json(snapshot) for snapshot in db.collection("valuation_models").stream()])


@bp.post("/admin/valuation-models")
@require_admin
def create_model():
    data = required(payload(), ["brand", "model", "prices"])
    record = {
        "brand": data["brand"],
        "model": data["model"],
        "prices": {str(key): float(value) for key, value in data["prices"].items()},
        "active": data.get("active", True),
        "createdAt": server_ts(),
        "updatedAt": server_ts(),
    }
    reference = db.collection("valuation_models").add(record)[1]
    audit("create", "valuation_model", reference.id, record, g.user)
    return jsonify(id=reference.id), 201


@bp.patch("/admin/valuation-models/<model_id>")
@require_admin
def update_model(model_id):
    data = payload()
    reference = db.collection("valuation_models").document(model_id)
    if not reference.get().exists:
        raise ApiError("model not found", 404)
    update = {"updatedAt": server_ts()}
    for field in ("brand", "model", "active"):
        if field in data:
            update[field] = data[field]
    if "prices" in data:
        update["prices"] = {str(key): float(value) for key, value in data["prices"].items()}
    reference.update(update)
    audit("update", "valuation_model", model_id, update, g.user)
    return jsonify(ok=True)


@bp.delete("/admin/valuation-models/<model_id>")
@require_admin
def delete_model(model_id):
    db.collection("valuation_models").document(model_id).delete()
    audit("delete", "valuation_model", model_id, None, g.user)
    return jsonify(ok=True)



