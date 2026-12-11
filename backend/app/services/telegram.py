import logging
import time

import httpx
from flask import current_app

from ..db import doc_json
from ..extensions import db

logger = logging.getLogger(__name__)


def enabled():
    return bool(current_app.config["TELEGRAM_BOT_TOKEN"])


def call(method, **payload):
    token = current_app.config["TELEGRAM_BOT_TOKEN"]
    if not token:
        logger.warning("telegram token is not configured")
        return None
    url = f"https://api.telegram.org/bot{token}/{method}"
    try:
        response = httpx.post(url, json=payload, timeout=20)
        data = response.json()
        if not data.get("ok"):
            logger.warning("telegram %s failed: %s", method, data)
            return None
        return data.get("result")
    except httpx.HTTPError as error:
        logger.warning("telegram request failed: %s", error)
        return None


def send(chat_id, text, reply_markup=None):
    payload = {"chat_id": chat_id, "text": text, "parse_mode": "HTML", "disable_web_page_preview": True}
    if reply_markup:
        payload["reply_markup"] = reply_markup
    return call("sendMessage", **payload)


def send_photo(chat_id, photo_url, caption):
    return call(
        "sendPhoto",
        chat_id=chat_id,
        photo=photo_url,
        caption=caption,
        parse_mode="HTML",
    )


def notify_admin(text):
    chat_id = current_app.config["TELEGRAM_ADMIN_CHAT_ID"]
    if chat_id:
        return send(chat_id, text)


def subscribers():
    return [
        doc_json(snapshot)
        for snapshot in db.collection("bot_users").where("subscribed", "==", True).stream()
    ]


def broadcast(text, photo_url=None):
    sent = 0
    for subscriber in subscribers():
        if photo_url:
            result = send_photo(subscriber["id"], photo_url, text)
        else:
            result = send(subscriber["id"], text)
        if result:
            sent += 1
    return sent


def invite_link():
    channel = current_app.config["TELEGRAM_CHANNEL_ID"]
    if not channel:
        return current_app.config["TELEGRAM_CHANNEL_URL"]
    result = call(
        "createChatInviteLink",
        chat_id=channel,
        member_limit=1,
        expire_date=int(time.time()) + current_app.config["TELEGRAM_INVITE_TTL"],
    )
    return (result or {}).get("invite_link") or current_app.config["TELEGRAM_CHANNEL_URL"]
