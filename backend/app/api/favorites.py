import time

from flask import Blueprint, g, jsonify
from google.api_core.exceptions import Aborted
from google.cloud import firestore

from ..auth import require_auth
from ..db import db, doc_json, server_ts
from ..validation import ApiError

bp = Blueprint("favorites", __name__, url_prefix="/api/favorites")

PRIVATE_FIELDS = ("costPrice", "purchaseId")


def public_product(snapshot):
    item = doc_json(snapshot)
    return {key: value for key, value in item.items() if key not in PRIVATE_FIELDS}


@bp.get("/ids")
@require_auth
def favorite_ids():
    ids = [
        (snapshot.to_dict() or {}).get("productId")
        for snapshot in db.collection("favorites").where("userId", "==", g.user["uid"]).stream()
    ]
    return jsonify(ids=[item for item in ids if item])


@bp.get("")
@require_auth
def favorite_list():
    items = []
    for snapshot in db.collection("favorites").where("userId", "==", g.user["uid"]).stream():
        data = snapshot.to_dict() or {}
        product = db.collection("products").document(data.get("productId", "")).get()
        if product.exists and (product.to_dict() or {}).get("status") != "hidden":
            items.append(public_product(product))
    return jsonify(items=items)


@bp.post("/<product_id>/toggle")
@require_auth
def toggle(product_id):
    favorite_ref = db.collection("favorites").document(f"{g.user['uid']}_{product_id}")
    product_ref = db.collection("products").document(product_id)

    @firestore.transactional
    def run(transaction):
        product_snapshot = product_ref.get(transaction=transaction)
        if not product_snapshot.exists:
            raise ApiError("product not found", 404)
        product = product_snapshot.to_dict() or {}
        likes = int(product.get("likes") or 0)
        favorite_snapshot = favorite_ref.get(transaction=transaction)
        if favorite_snapshot.exists:
            transaction.delete(favorite_ref)
            likes = max(0, likes - 1)
            liked = False
        else:
            transaction.set(
                favorite_ref,
                {
                    "userId": g.user["uid"],
                    "productId": product_id,
                    "createdAt": server_ts(),
                },
            )
            likes += 1
            liked = True
        transaction.update(product_ref, {"likes": likes, "updatedAt": server_ts()})
        return liked, likes

    last_error = None
    for attempt in range(5):
        try:
            liked, likes = run(db.transaction())
            return jsonify(liked=liked, likes=likes)
        except Aborted as error:
            last_error = error
            time.sleep(0.1 * (attempt + 1))
    raise last_error
