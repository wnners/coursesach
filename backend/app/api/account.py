from flask import Blueprint, g, jsonify, session
from google.cloud import firestore

from ..auth import change_password, require_auth, update_profile
from ..db import audit, db, doc_json, server_ts
from ..validation import ApiError, payload, required

bp = Blueprint("account", __name__, url_prefix="/api/account")

PRIVATE_FIELDS = ("costPrice", "purchaseId")


def public_product(snapshot):
    if not snapshot.exists:
        return None
    item = doc_json(snapshot)
    return {key: value for key, value in item.items() if key not in PRIVATE_FIELDS}


@bp.patch("/profile")
@require_auth
def save_profile():
    if g.user["role"] == "admin":
        raise ApiError("профиль администратора задаётся в backend/.env", 400)
    data = required(payload(), ["name"])
    user = update_profile(g.user["email"], data["name"], data.get("phone") or "")
    session["name"] = user.get("name")
    session["phone"] = user.get("phone")
    audit("update", "profile", g.user["uid"], {"name": user.get("name")}, g.user)
    return jsonify(name=user.get("name"), phone=user.get("phone"))


@bp.post("/password")
@require_auth
def save_password():
    if g.user["role"] == "admin":
        raise ApiError("пароль администратора задаётся в backend/.env", 400)
    data = required(payload(), ["currentPassword", "newPassword"])
    change_password(g.user["email"], data["currentPassword"], data["newPassword"])
    audit("update", "password", g.user["uid"], None, g.user)
    return jsonify(ok=True)


@bp.get("/bookings")
@require_auth
def my_bookings():
    items = []
    for snapshot in db.collection("bookings").where("userId", "==", g.user["uid"]).stream():
        booking = doc_json(snapshot)
        product = db.collection("products").document(booking.get("productId", "")).get()
        booking["product"] = public_product(product)
        items.append(booking)
    items.sort(key=lambda item: item.get("createdAt") or "", reverse=True)
    return jsonify(items=items)


@bp.post("/bookings/<booking_id>/cancel")
@require_auth
def cancel_booking(booking_id):
    booking_ref = db.collection("bookings").document(booking_id)
    booking_snapshot = booking_ref.get()
    if not booking_snapshot.exists:
        raise ApiError("бронь не найдена", 404)
    booking = booking_snapshot.to_dict() or {}
    if booking.get("userId") != g.user["uid"]:
        raise ApiError("forbidden", 403)
    if booking.get("status") not in ("pending", "confirmed"):
        raise ApiError("эту бронь уже нельзя отменить", 400)

    transaction = db.transaction()

    @firestore.transactional
    def run(transaction):
        current = booking_ref.get(transaction=transaction)
        if not current.exists:
            raise ApiError("бронь не найдена", 404)
        data = current.to_dict() or {}
        if data.get("userId") != g.user["uid"]:
            raise ApiError("forbidden", 403)
        if data.get("status") not in ("pending", "confirmed"):
            raise ApiError("эту бронь уже нельзя отменить", 400)
        product_ref = db.collection("products").document(data.get("productId", ""))
        product = product_ref.get(transaction=transaction)
        transaction.update(booking_ref, {"status": "cancelled", "updatedAt": server_ts()})
        if product.exists and (product.to_dict() or {}).get("status") == "reserved":
            transaction.update(product_ref, {"status": "available", "updatedAt": server_ts()})

    run(transaction)
    audit("cancel", "booking", booking_id, None, g.user)
    return jsonify(ok=True)


@bp.get("/requests")
@require_auth
def my_requests():
    items = [
        doc_json(snapshot)
        for snapshot in db.collection("trade_ins").where("userId", "==", g.user["uid"]).stream()
    ]
    items.sort(key=lambda item: item.get("createdAt") or "", reverse=True)
    return jsonify(items=items)
