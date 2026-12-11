import asyncio
import logging
from datetime import datetime, timezone

from flask import current_app

from ..db import db, get_doc, server_ts
from ..services import telegram
from ..services.background import expire_stale_bookings
from ..services.parsers import get_parser
from .celery_app import app_context, celery

logger = logging.getLogger(__name__)


def _searches():
    stored = (get_doc("settings", "searches") or {}).get("value") or []
    configured = [
        {"name": item.get("name") or item.get("url"), "platform": item.get("platform", "olx"), "url": item["url"]}
        for item in stored
        if item.get("url") and item.get("enabled", True)
    ]
    if configured:
        return configured
    urls = current_app.config.get("OLX_SEARCH_URLS") or []
    return [{"name": url, "platform": "olx", "url": url} for url in urls]


def _models():
    items = []
    for snapshot in db.collection("valuation_models").stream():
        data = snapshot.to_dict() or {}
        if data.get("active", True):
            items.append({"id": snapshot.id, **data})
    return items


def _match(listing, models):
    title = (listing.get("title") or "").lower()
    for model in models:
        brand = (model.get("brand") or "").lower()
        name = (model.get("model") or "").lower()
        if brand and name and brand in title and name in title:
            prices = [float(value) for value in (model.get("prices") or {}).values() if value]
            if not prices:
                continue
            market_price = sorted(prices)[len(prices) // 2]
            discount = (market_price - listing["price"]) / market_price
            return market_price, round(discount, 4), f"{model['brand']} {model['model']}"
    return None, None, None


def _save(listing, models):
    doc_id = f"{listing['source']}_{listing['olxId']}"
    reference = db.collection("listings").document(doc_id)
    if reference.get().exists:
        return None
    market_price, discount, matched_model = _match(listing, models)
    record = {
        **listing,
        "marketPrice": market_price,
        "discount": discount,
        "matchedModel": matched_model,
        "status": "new",
        "parsedAt": server_ts(),
        "createdAt": server_ts(),
    }
    reference.set(record)
    return {**record, "id": doc_id}


def run_parser():
    run_ref = db.collection("parse_runs").document()
    run_ref.set(
        {
            "status": "running",
            "startedAt": server_ts(),
            "startedAtIso": datetime.now(timezone.utc).isoformat(),
        }
    )
    found = 0
    created = 0
    deals = []
    errors = []
    try:
        models = _models()
        for search in _searches():
            try:
                parser = get_parser(search.get("platform", "olx"))
                listings = asyncio.run(parser.search(search["url"], current_app.config["PARSER_MAX_PAGES"]))
                found += len(listings)
                for listing in listings:
                    saved = _save(listing, models)
                    if not saved:
                        continue
                    created += 1
                    if (saved.get("discount") or 0) >= current_app.config["PARSER_MIN_DISCOUNT"]:
                        deals.append(saved)
            except Exception as error:
                logger.exception("parser failed for %s", search.get("url"))
                errors.append(f"{search.get('name')}: {error}")
    finally:
        run_ref.update(
            {
                "status": "done" if not errors else "partial",
                "finishedAt": server_ts(),
                "found": found,
                "created": created,
                "errors": errors,
            }
        )
    if deals:
        lines = [
            f"<b>{item.get('matchedModel')}</b> · {item['price']} KZT · -{int(item['discount'] * 100)}%\n{item['url']}"
            for item in sorted(deals, key=lambda deal: deal["discount"], reverse=True)[:10]
        ]
        telegram.notify_admin("<b>Выгодные предложения</b>\n\n" + "\n\n".join(lines))
    return {"found": found, "created": created, "deals": len(deals), "errors": errors}


@celery.task
def run_parser_task():
    with app_context():
        return run_parser()


@celery.task
def expire_bookings_task():
    with app_context():
        expired = expire_stale_bookings()
        if expired:
            logger.info("expired %s bookings", expired)
        return {"expired": expired}
