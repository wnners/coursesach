import hashlib
import hmac

from flask import Blueprint, Response, abort, current_app, jsonify, request

from ..auth import require_admin
from ..db import db, get_doc, server_ts
from ..services import telegram, whatsapp
from ..services.valuation import estimate
from ..validation import ApiError

bp = Blueprint("bot", __name__, url_prefix="/api/bot")

CONDITIONS = {"ideal", "good", "fair"}
DAMAGE_STEPS = {
    "0": None,
    "1": "light_scratches",
    "2": "deep_scratches",
    "3": "cracked",
}
BODY_STEPS = {
    "0": None,
    "1": "scuffs",
    "2": "dents",
    "3": "cracked_back",
}


def session(key):
    return get_doc("bot_sessions", key) or {}


def save_session(key, data):
    db.collection("bot_sessions").document(key).set({**data, "updatedAt": server_ts()})


def clear_session(key):
    db.collection("bot_sessions").document(key).delete()


def start_price(key, reply):
    save_session(key, {"step": "model", "data": {}})
    reply("Введите бренд и модель, например: Apple iPhone 13")


def price_step(key, text, current, reply):
    step = current.get("step")
    data = current.get("data") or {}
    text = text.strip()
    if step == "model":
        parts = text.split(maxsplit=1)
        if len(parts) < 2:
            reply("Нужны бренд и модель. Например: Samsung Galaxy S22")
            return
        data["brand"], data["model"] = parts[0], parts[1]
        save_session(key, {"step": "storage", "data": data})
        reply("Укажите память в ГБ, например: 128")
    elif step == "storage":
        data["storage"] = text.replace("GB", "").replace("ГБ", "").strip()
        save_session(key, {"step": "condition", "data": data})
        reply("Состояние: ideal / good / fair")
    elif step == "condition":
        value = text.lower()
        if value not in CONDITIONS:
            reply("Введите одно из: ideal, good, fair")
            return
        data["condition"] = value
        save_session(key, {"step": "battery", "data": data})
        reply("Износ аккумулятора в процентах (например: 87)")
    elif step == "battery":
        try:
            data["batteryHealth"] = float(text.replace("%", ""))
        except ValueError:
            reply("Введите число, например 87")
            return
        save_session(key, {"step": "screen", "data": data})
        reply("Экран: 0 - без повреждений, 1 - лёгкие царапины, 2 - глубокие царапины, 3 - разбит")
    elif step == "screen":
        if text not in DAMAGE_STEPS:
            reply("Введите 0, 1, 2 или 3")
            return
        data["screenDamage"] = DAMAGE_STEPS[text] or "none"
        save_session(key, {"step": "body", "data": data})
        reply("Корпус: 0 - без повреждений, 1 - потёртости, 2 - вмятины, 3 - разбита задняя крышка")
    elif step == "body":
        if text not in BODY_STEPS:
            reply("Введите 0, 1, 2 или 3")
            return
        data["bodyDamage"] = BODY_STEPS[text] or "none"
        data["waterDamage"] = False
        data["functional"] = True
        try:
            result = estimate(data)
        except ApiError as error:
            reply(f"Не удалось оценить: {error.message}")
            clear_session(key)
            return
        reply(
            f"Предварительная оценка: от {result['rangeLow']} до {result['rangeHigh']} "
            f"{result['currency']}. Финальную цену подтвердим после осмотра."
        )
        clear_session(key)


def subscribe(chat_id, username):
    db.collection("bot_users").document(str(chat_id)).set(
        {
            "chatId": chat_id,
            "username": username or "",
            "subscribed": True,
            "updatedAt": server_ts(),
        },
        merge=True,
    )


def handle_telegram(message):
    chat_id = (message.get("chat") or {}).get("id")
    text = (message.get("text") or "").strip()
    username = (message.get("from") or {}).get("username")
    if not chat_id or not text:
        return
    key = str(chat_id)
    reply = lambda content: telegram.send(chat_id, content)

    if text.startswith("/start"):
        clear_session(key)
        subscribe(chat_id, username)
        link = telegram.invite_link()
        message_text = "Готово. Я буду присылать новые устройства и выгодные предложения."
        if link:
            message_text += f'\n\nДоступ в канал: <a href="{link}">войти</a>'
        message_text += "\n\nОценить свой телефон: /price\nОтписаться: /stop"
        reply(message_text)
        return
    if text.startswith("/stop"):
        db.collection("bot_users").document(key).set(
            {"subscribed": False, "updatedAt": server_ts()}, merge=True
        )
        reply("Вы отписались от рассылки.")
        return
    if text.startswith("/price"):
        clear_session(key)
        start_price(key, reply)
        return

    current = session(key)
    if current.get("step"):
        price_step(key, text, current, reply)


def handle_whatsapp(sender, text):
    key = f"wa_{sender}"
    reply = lambda content: whatsapp.send(sender, content)
    command = text.strip().lower()
    if command in ("price", "/price", "оценить", "trade-in", "tradein"):
        clear_session(key)
        start_price(key, reply)
        return
    current = session(key)
    if current.get("step"):
        price_step(key, text, current, reply)
    else:
        reply("Чтобы оценить телефон, отправьте слово PRICE.")


def verify_signature(raw):
    secret = current_app.config["WHATSAPP_APP_SECRET"]
    if not secret:
        return True
    signature = request.headers.get("X-Hub-Signature-256", "")
    expected = "sha256=" + hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
    return hmac.compare_digest(signature, expected)


@bp.post("/telegram/<secret>")
def telegram_webhook(secret):
    expected = current_app.config["TELEGRAM_WEBHOOK_SECRET"]
    if expected and secret != expected:
        abort(403)
    update = request.get_json(silent=True) or {}
    message = update.get("message") or update.get("edited_message")
    if message:
        handle_telegram(message)
    return jsonify(ok=True)


@bp.get("/telegram/health")
@require_admin
def telegram_health():
    return jsonify(
        enabled=telegram.enabled(),
        subscribers=len(telegram.subscribers()) if telegram.enabled() else 0,
        whatsapp=whatsapp.enabled(),
    )


@bp.get("/whatsapp")
def whatsapp_verify():
    mode = request.args.get("hub.mode")
    token = request.args.get("hub.verify_token")
    challenge = request.args.get("hub.challenge", "")
    expected = current_app.config["WHATSAPP_VERIFY_TOKEN"]
    if expected and mode == "subscribe" and token == expected:
        return Response(challenge, mimetype="text/plain")
    abort(403)


@bp.post("/whatsapp")
def whatsapp_webhook():
    raw = request.get_data()
    if not verify_signature(raw):
        abort(403)
    data = request.get_json(silent=True) or {}
    for entry in data.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value") or {}
            for message in value.get("messages", []):
                sender = message.get("from")
                text = (message.get("text") or {}).get("body", "")
                if sender and text:
                    handle_whatsapp(sender, text)
    return jsonify(ok=True)
