import logging
from datetime import datetime, timezone

from firebase_admin import firestore

from ..db import db

logger = logging.getLogger(__name__)


def expire_stale_bookings():
    now = datetime.now(timezone.utc)
    expired = 0
    for snapshot in db.collection("bookings").where("status", "==", "pending").stream():
        data = snapshot.to_dict() or {}
        expires_at = data.get("expiresAt")
        if not isinstance(expires_at, datetime):
            continue
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at >= now:
            continue
        snapshot.reference.update({"status": "expired", "updatedAt": firestore.SERVER_TIMESTAMP})
        product_ref = db.collection("products").document(data.get("productId", ""))
        product = product_ref.get()
        if product.exists and (product.to_dict() or {}).get("status") == "reserved":
            product_ref.update({"status": "available", "updatedAt": firestore.SERVER_TIMESTAMP})
        expired += 1
    return expired


def broadcast_product_async(product_id):
    from ..tasks.notify import broadcast_product_task

    try:
        broadcast_product_task.delay(product_id)
        return True
    except Exception as error:
        logger.warning("product broadcast skipped: %s", error)
        return False
