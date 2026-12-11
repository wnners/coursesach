from datetime import datetime, timezone

from flask import Blueprint, g, jsonify, request

from ..auth import require_admin
from ..db import audit, db, doc_json, get_doc, server_ts
from ..validation import ApiError, number, payload, required

bp = Blueprint("inventory", __name__, url_prefix="/api/admin")

COLLECTIONS = ("purchases", "sales", "expenses")


def _today():
    return datetime.now(timezone.utc).date().isoformat()


def _sum(values):
    return round(sum(float(value or 0) for value in values), 2)


def _purchase_cost(purchase):
    expenses = purchase.get("expenses") or {}
    return float(purchase.get("buyPrice") or 0) + _sum(expenses.values())


@bp.get("/purchases")
@require_admin
def list_purchases():
    items = [doc_json(snapshot) for snapshot in db.collection("purchases").stream()]
    items.sort(key=lambda item: item.get("date") or "", reverse=True)
    return jsonify(items=items)


@bp.post("/purchases")
@require_admin
def create_purchase():
    data = required(payload(), ["brand", "model", "buyPrice"])
    record = {
        "date": data.get("date") or _today(),
        "brand": data["brand"],
        "model": data["model"],
        "storage": str(data.get("storage") or ""),
        "color": data.get("color") or "",
        "imei": data.get("imei") or "",
        "condition": data.get("condition") or "",
        "batteryHealth": data.get("batteryHealth"),
        "buyPrice": number(data["buyPrice"], "buyPrice", minimum=0),
        "expenses": data.get("expenses") or {},
        "source": data.get("source") or "olx",
        "seller": data.get("seller") or {},
        "photos": data.get("photos") or [],
        "notes": data.get("notes") or "",
        "createdAt": server_ts(),
    }
    reference = db.collection("purchases").add(record)[1]
    audit("create", "purchase", reference.id, record, g.user)
    return jsonify(id=reference.id), 201


@bp.patch("/purchases/<purchase_id>")
@require_admin
def update_purchase(purchase_id):
    data = payload()
    reference = db.collection("purchases").document(purchase_id)
    if not reference.get().exists:
        raise ApiError("purchase not found", 404)
    allowed = {"date", "brand", "model", "storage", "color", "imei", "condition", "batteryHealth", "expenses", "source", "seller", "photos", "notes"}
    update = {key: value for key, value in data.items() if key in allowed}
    if "buyPrice" in data:
        update["buyPrice"] = number(data["buyPrice"], "buyPrice", minimum=0)
    reference.update({**update, "updatedAt": server_ts()})
    audit("update", "purchase", purchase_id, update, g.user)
    return jsonify(ok=True)


@bp.delete("/purchases/<purchase_id>")
@require_admin
def delete_purchase(purchase_id):
    db.collection("purchases").document(purchase_id).delete()
    audit("delete", "purchase", purchase_id, None, g.user)
    return jsonify(ok=True)


@bp.get("/sales")
@require_admin
def list_sales():
    items = [doc_json(snapshot) for snapshot in db.collection("sales").stream()]
    items.sort(key=lambda item: item.get("date") or "", reverse=True)
    return jsonify(items=items)


@bp.post("/sales")
@require_admin
def create_sale():
    data = required(payload(), ["sellPrice"])
    product = get_doc("products", data["productId"]) if data.get("productId") else None
    purchase = get_doc("purchases", product.get("purchaseId")) if product and product.get("purchaseId") else None
    if purchase:
        cost = _purchase_cost(purchase)
    elif product:
        cost = number(product.get("costPrice"), "costPrice", default=0)
    else:
        cost = number(data.get("costPrice"), "costPrice", default=0)
    extra = _sum((data.get("extraExpenses") or {}).values()) if isinstance(data.get("extraExpenses"), dict) else 0
    sell_price = number(data["sellPrice"], "sellPrice", minimum=0)
    record = {
        "date": data.get("date") or _today(),
        "productId": data.get("productId"),
        "purchaseId": purchase.get("id") if purchase else None,
        "brand": data.get("brand") or (product or {}).get("brand", ""),
        "model": data.get("model") or (product or {}).get("model", ""),
        "storage": str(data.get("storage") or (product or {}).get("storage") or ""),
        "buyer": data.get("buyer") or {},
        "paymentMethod": data.get("paymentMethod") or "",
        "sellPrice": sell_price,
        "extraExpenses": data.get("extraExpenses") or {},
        "cost": cost,
        "profit": round(sell_price - cost - extra, 2),
        "createdAt": server_ts(),
    }
    reference = db.collection("sales").add(record)[1]
    if product:
        db.collection("products").document(product["id"]).update({"status": "sold", "updatedAt": server_ts()})
    audit("create", "sale", reference.id, record, g.user)
    return jsonify(id=reference.id, profit=record["profit"]), 201


@bp.delete("/sales/<sale_id>")
@require_admin
def delete_sale(sale_id):
    db.collection("sales").document(sale_id).delete()
    audit("delete", "sale", sale_id, None, g.user)
    return jsonify(ok=True)


@bp.get("/expenses")
@require_admin
def list_expenses():
    items = [doc_json(snapshot) for snapshot in db.collection("expenses").stream()]
    items.sort(key=lambda item: item.get("date") or "", reverse=True)
    return jsonify(items=items)


@bp.post("/expenses")
@require_admin
def create_expense():
    data = required(payload(), ["category", "amount"])
    record = {
        "date": data.get("date") or _today(),
        "category": data["category"],
        "amount": number(data["amount"], "amount", minimum=0),
        "comment": data.get("comment") or "",
        "linkedType": data.get("linkedType"),
        "linkedId": data.get("linkedId"),
        "createdAt": server_ts(),
    }
    reference = db.collection("expenses").add(record)[1]
    audit("create", "expense", reference.id, record, g.user)
    return jsonify(id=reference.id), 201


@bp.delete("/expenses/<expense_id>")
@require_admin
def delete_expense(expense_id):
    db.collection("expenses").document(expense_id).delete()
    audit("delete", "expense", expense_id, None, g.user)
    return jsonify(ok=True)


@bp.get("/finance/summary")
@require_admin
def finance_summary():
    sales = [doc_json(snapshot) for snapshot in db.collection("sales").stream()]
    purchases = [doc_json(snapshot) for snapshot in db.collection("purchases").stream()]
    expenses = [doc_json(snapshot) for snapshot in db.collection("expenses").stream()]
    products = [doc_json(snapshot) for snapshot in db.collection("products").stream()]

    revenue = _sum(sale.get("sellPrice") for sale in sales)
    purchase_cost = _sum(_purchase_cost(item) for item in purchases)
    operational = _sum(item.get("amount") for item in expenses)
    profit = _sum(sale.get("profit") for sale in sales) - operational
    statuses = {}
    for product in products:
        statuses[product.get("status", "unknown")] = statuses.get(product.get("status", "unknown"), 0) + 1

    return jsonify(
        revenue=revenue,
        purchaseCost=purchase_cost,
        operationalExpenses=operational,
        profit=round(profit, 2),
        salesCount=len(sales),
        purchasesCount=len(purchases),
        productsCount=len(products),
        statuses=statuses,
        currency="KZT",
    )
