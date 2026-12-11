import logging
import re

import httpx
from flask import current_app

logger = logging.getLogger(__name__)


def enabled():
    return bool(current_app.config["WHATSAPP_TOKEN"] and current_app.config["WHATSAPP_PHONE_NUMBER_ID"])


def send(to, text):
    if not enabled():
        logger.warning("whatsapp is not configured")
        return None
    url = (
        "https://graph.facebook.com/v20.0/"
        f"{current_app.config['WHATSAPP_PHONE_NUMBER_ID']}/messages"
    )
    plain = re.sub(r"<[^>]+>", "", text)
    payload = {
        "messaging_product": "whatsapp",
        "to": to,
        "type": "text",
        "text": {"body": plain},
    }
    try:
        response = httpx.post(
            url,
            headers={"Authorization": f"Bearer {current_app.config['WHATSAPP_TOKEN']}"},
            json=payload,
            timeout=20,
        )
        return response.json()
    except httpx.HTTPError as error:
        logger.warning("whatsapp request failed: %s", error)
        return None
