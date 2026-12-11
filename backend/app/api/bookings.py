from datetime import datetime, timedelta, timezone

from flask import Blueprint, g, jsonify, request
from google.cloud import firestore

from ..auth import current_user, require_admin
from ..db import audit, db, doc_json, server_ts
from ..services import telegram
from ..validation import ApiError, payload, required

bp = Blueprint("bookings", __name__, url_prefix="/api")

STATUSES = {"pending", "confirmed", "cancelled", "expired"}
RESERVATION_HOURS = 24


@bp.post("/bookings")
def create_booking():
    data = required(payload(), ["productId", "name", "phone"])
    claims = current_user()
    product_ref = db.collection("products").document(data["productId"])
    booking_ref = db.collection("bookings").document()
    expires_at = datetime.now(timezone.utc) + timedelta(hours=RESERVATION_HOURS)
    booking = {
        "productId": data["productId"],
        "userId": (claims or {}).get("uid"),
        "name": data["name"],
        "phone": data["phone"],
        "comment": data.get("comment") or "",
        "status": "pending",
        "expiresAt": expires_at,
        "createdAt": server_ts(),
    }

    transaction = db.transaction()

    @firestore.transactional
    def reserve(transaction):
        snapshot = product_ref.get(transaction=transaction)
        if not snapshot.exists:
            raise ApiError("product not found", 404)
        product = snapshot.to_dict() or {}
        if product.get("status") != "available":
            raise ApiError("устройство уже забронировано или продано", 409)
        transaction.update(product_ref, {"status": "reserved", "updatedAt": server_ts()})
        transaction.set(booking_ref, booking)

    reserve(transaction)
    audit("create", "booking", booking_ref.id, booking, claims)
    telegram.notify_admin(
        f"<b>Новая бронь</b>\n{booking['name']} · {booking['phone']}\n"
        f"{product_ref.get().to_dict().get('brand', '')} "
        f"{product_ref.get().to_dict().get('model', '')}\nID: {booking_ref.id}"
    )
    return jsonify(id=booking_ref.id, expiresAt=expires_at.isoformat()), 201


@bp.get("/admin/bookings")
@require_admin
def admin_bookings():
    status = request.args.get("status")
    query = db.collection("bookings")
    if status:
        if status not in STATUSES:
            raise ApiError("unknown status")
        query = query.where("status", "==", status)
    items = [doc_json(snapshot) for snapshot in query.stream()]
    items.sort(key=lambda item: item.get("createdAt") or "", reverse=True)
    return jsonify(items=items)


@bp.patch("/admin/bookings/<booking_id>")
@require_admin
def update_booking(booking_id):
    data = required(payload(), ["status"])
    if data["status"] not in STATUSES:
        raise ApiError("unknown status")
    reference = db.collection("bookings").document(booking_id)
    snapshot = reference.get()
    if not snapshot.exists:
        raise ApiError("booking not found", 404)
    booking = snapshot.to_dict() or {}
    reference.update({"status": data["status"], "updatedAt": server_ts()})
    if data["status"] in ("cancelled", "expired"):
        product_ref = db.collection("products").document(booking["productId"])
        product = product_ref.get()
        if product.exists and (product.to_dict() or {}).get("status") == "reserved":
            product_ref.update({"status": "available", "updatedAt": server_ts()})
    audit("update", "booking", booking_id, data, g.user)
    return jsonify(ok=True)
