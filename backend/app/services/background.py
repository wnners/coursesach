import logging
import socket
from datetime import datetime, timezone
from urllib.parse import urlparse

from firebase_admin import firestore
from flask import current_app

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


def _redis_available():
    parsed = urlparse(current_app.config["CELERY_BROKER_URL"])
    host = parsed.hostname or "localhost"
    port = parsed.port or 6379
    try:
        socket.create_connection((host, port), timeout=1).close()
        return True
    except OSError:
        return False


def broadcast_product_async(product_id):
    if not _redis_available():
        logger.info("product broadcast skipped: redis is unavailable")
        return False
    from ..tasks.notify import broadcast_product_task

    try:
        broadcast_product_task.delay(product_id)
        return True
    except Exception as error:
        logger.warning("product broadcast skipped: %s", error)
        return False
