import logging

from ..db import db, get_doc, server_ts
from ..services import telegram
from .celery_app import app_context, celery

logger = logging.getLogger(__name__)


def broadcast_product(product_id):
    product = get_doc("products", product_id)
    if not product or product.get("status") != "available":
        return {"sent": 0}
    title = f"{product.get('brand', '')} {product.get('model', '')} {product.get('storage', '')}".strip()
    price = product.get("price") or 0
    text = (
        f"<b>Новое устройство</b>\n{title}\n"
        f"Цена: {price} {product.get('currency', 'KZT')}\n"
        f"ID: {product_id}"
    )
    image = product.get("images") or [{}]
    photo = (image[0] or {}).get("url") if image else None
    sent = telegram.broadcast(text, photo)
    logger.info("product %s broadcast to %s subscribers", product_id, sent)
    return {"sent": sent}


@celery.task
def broadcast_product_task(product_id):
    with app_context():
        return broadcast_product(product_id)
