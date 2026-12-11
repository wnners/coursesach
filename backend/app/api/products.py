import logging

from flask import Blueprint, g, jsonify, request

from ..auth import require_admin
from ..db import audit, db, doc_json, server_ts
from ..services.storage import delete_image
from ..validation import ApiError, number, payload, required

bp = Blueprint("products", __name__, url_prefix="/api")

logger = logging.getLogger(__name__)

STATUSES = {"available", "reserved", "sold", "hidden"}
PRIVATE_FIELDS = ("costPrice", "purchaseId")


def public_item(item):
    return {key: value for key, value in item.items() if key not in PRIVATE_FIELDS}


def filtered(items, args):
    brand = (args.get("brand") or "").lower()
    model = (args.get("model") or "").lower()
    storage = (args.get("storage") or "").lower()
    condition = (args.get("condition") or "").lower()
    search = (args.get("search") or "").lower()
    min_price = args.get("minPrice")
    max_price = args.get("maxPrice")

    result = []
    for item in items:
        if brand and item.get("brand", "").lower() != brand:
            continue
        if model and item.get("model", "").lower() != model:
            continue
        if storage and str(item.get("storage", "")).lower() != storage:
            continue
        if condition and item.get("condition", "").lower() != condition:
            continue
        if search and search not in f"{item.get('brand', '')} {item.get('model', '')}".lower():
            continue
        price = item.get("price") or 0
        if min_price and price < float(min_price):
            continue
        if max_price and price > float(max_price):
            continue
        result.append(item)
    return result


def products_listing(default_status, private=False):
    status = request.args.get("status", default_status)
    query = db.collection("products")
    if status != "all":
        if status not in STATUSES:
            raise ApiError("unknown status")
        query = query.where("status", "==", status)
    items = [doc_json(snapshot) for snapshot in query.stream()]
    items = filtered(items, request.args)
    items.sort(key=lambda item: item.get("createdAt") or "", reverse=True)
    if not private:
        items = [public_item(item) for item in items]
    limit = min(int(request.args.get("limit", 120)), 500)
    return jsonify(items=items[:limit], total=len(items))


@bp.get("/products")
def list_public_products():
    return products_listing("available")


@bp.get("/gallery")
def gallery():
    items = [doc_json(snapshot) for snapshot in db.collection("products").where("status", "==", "sold").stream()]
    items.sort(key=lambda item: item.get("updatedAt") or item.get("createdAt") or "", reverse=True)
    return jsonify(items=[public_item(item) for item in items])


@bp.get("/products/<product_id>")
def get_product(product_id):
    snapshot = db.collection("products").document(product_id).get()
    if not snapshot.exists:
        raise ApiError("product not found", 404)
    item = doc_json(snapshot)
    if item.get("status") == "hidden":
        raise ApiError("product not found", 404)
    return jsonify(public_item(item))


@bp.get("/admin/products")
@require_admin
def admin_products():
    return products_listing("all", private=True)


@bp.get("/admin/products/<product_id>")
@require_admin
def admin_product(product_id):
    snapshot = db.collection("products").document(product_id).get()
    if not snapshot.exists:
        raise ApiError("product not found", 404)
    return jsonify(doc_json(snapshot))


@bp.post("/admin/products")
@require_admin
def create_product():
    data = required(payload(), ["brand", "model", "storage", "price"])
    record = {
        "sku": data.get("sku") or "",
        "brand": data["brand"],
        "model": data["model"],
        "storage": str(data["storage"]),
        "color": data.get("color") or "",
        "condition": data.get("condition") or "good",
        "batteryHealth": data.get("batteryHealth"),
        "price": number(data["price"], "price", minimum=0),
        "costPrice": number(data.get("costPrice"), "costPrice", default=0, minimum=0),
        "currency": data.get("currency") or "KZT",
        "description": data.get("description") or "",
        "specs": data.get("specs") or {},
        "images": data.get("images") or [],
        "likes": 0,
        "status": data.get("status") if data.get("status") in STATUSES else "available",
        "purchaseId": data.get("purchaseId"),
        "createdAt": server_ts(),
        "updatedAt": server_ts(),
    }
    reference = db.collection("products").add(record)[1]
    audit("create", "product", reference.id, record, g.user)
    if record["status"] == "available":
        notify_new_product(reference.id, record)
    return jsonify(id=reference.id), 201


@bp.patch("/admin/products/<product_id>")
@require_admin
def update_product(product_id):
    data = payload()
    reference = db.collection("products").document(product_id)
    snapshot = reference.get()
    if not snapshot.exists:
        raise ApiError("product not found", 404)
    current = snapshot.to_dict() or {}
    update = {"updatedAt": server_ts()}
    for field in ("sku", "brand", "model", "color", "condition", "description", "purchaseId", "sku"):
        if field in data:
            update[field] = data[field]
    if "storage" in data:
        update["storage"] = str(data["storage"])
    if "price" in data:
        update["price"] = number(data["price"], "price", minimum=0)
    if "costPrice" in data:
        update["costPrice"] = number(data["costPrice"], "costPrice", default=0, minimum=0)
    if "batteryHealth" in data:
        update["batteryHealth"] = data["batteryHealth"]
    if "images" in data:
        update["images"] = data["images"]
    if "specs" in data:
        update["specs"] = data["specs"]
    if "status" in data:
        if data["status"] not in STATUSES:
            raise ApiError("unknown status")
        update["status"] = data["status"]
    reference.update(update)
    audit("update", "product", product_id, update, g.user)
    if update.get("status") == "available" and current.get("status") != "available":
        notify_new_product(product_id, {**current, **update})
    return jsonify(ok=True)


@bp.delete("/admin/products/<product_id>")
@require_admin
def remove_product(product_id):
    reference = db.collection("products").document(product_id)
    snapshot = reference.get()
    if not snapshot.exists:
        raise ApiError("product not found", 404)
    for image in (snapshot.to_dict() or {}).get("images") or []:
        if isinstance(image, dict):
            delete_image(image.get("path"))
    reference.delete()
    audit("delete", "product", product_id, None, g.user)
    return jsonify(ok=True)


def notify_new_product(product_id, record):
    from ..services.background import broadcast_product_async

    broadcast_product_async(product_id)
