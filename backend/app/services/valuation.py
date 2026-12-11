import math

from flask import current_app

from ..db import get_doc
from ..extensions import db
from ..validation import ApiError

DEFAULT_SETTINGS = {
    "modelVersion": 2,
    "minFloorPrice": 15000,
    "lowerRatio": 0.95,
    "conditions": {
        "ideal": 1.0,
        "good": 0.95,
        "fair": 0.89,
    },
    "screenDamage": {
        "none": 1.0,
        "light_scratches": 0.95,
        "deep_scratches": 0.88,
        "cracked": 0.6,
    },
    "bodyDamage": {
        "none": 1.0,
        "scuffs": 0.97,
        "dents": 0.9,
        "cracked_back": 0.78,
    },
    "waterDamage": 0.5,
    "hasIssues": 0.65,
    "batteryDeductions": [
        {"min": 93, "max": 100, "multiplier": 1.0},
        {"min": 85, "max": 92, "multiplier": 0.95},
        {"min": 80, "max": 84, "multiplier": 0.9},
        {"min": 0, "max": 79, "multiplier": 0.83},
    ],
}


def settings_doc():
    stored = (get_doc("settings", "valuation") or {}).get("value") or {}
    return {**DEFAULT_SETTINGS, **stored}


def battery_factor(health, deduction):
    try:
        health = float(health)
    except (TypeError, ValueError):
        raise ApiError("batteryHealth must be a number")
    health = max(0.0, min(100.0, health))
    for band in deduction:
        if band["min"] <= health <= band["max"]:
            return float(band["multiplier"])
    return 1.0


def find_model(brand, model):
    if not brand or not model:
        raise ApiError("brand and model are required")
    for snapshot in db.collection("valuation_models").stream():
        data = snapshot.to_dict() or {}
        brand_matches = (data.get("brand") or "").lower() == brand.lower()
        model_matches = (data.get("model") or "").lower() == model.lower()
        if brand_matches and model_matches and data.get("active", True):
            return {"id": snapshot.id, **data}
    return None


def floor_ki(value):
    return int(math.floor(float(value) / 1000.0) * 1000)


def compute(base_price, device, config):
    condition = device.get("condition") or "good"
    if condition not in config["conditions"]:
        raise ApiError("unknown condition")

    screen = device.get("screenDamage") or "none"
    body = device.get("bodyDamage") or "none"
    if screen not in config["screenDamage"]:
        raise ApiError("unknown screenDamage")
    if body not in config["bodyDamage"]:
        raise ApiError("unknown bodyDamage")

    factors = {
        "condition": config["conditions"][condition],
        "battery": battery_factor(device.get("batteryHealth", 100), config["batteryDeductions"]),
        "screen": config["screenDamage"][screen],
        "body": config["bodyDamage"][body],
    }
    if device.get("waterDamage"):
        factors["waterDamage"] = config["waterDamage"]
    if device.get("functional") is False:
        factors["functional"] = config["hasIssues"]

    total = float(base_price)
    for value in factors.values():
        total *= value

    lower_ratio = float(config.get("lowerRatio", 0.95))
    floor_price = float(config.get("minFloorPrice", 15000))
    estimate_value = max(floor_price, total)
    lower = max(floor_price, estimate_value * lower_ratio)

    return {
        "estimate": floor_ki(estimate_value),
        "rangeLow": floor_ki(lower),
        "rangeHigh": floor_ki(estimate_value),
        "basePrice": base_price,
        "modelVersion": config.get("modelVersion", DEFAULT_SETTINGS["modelVersion"]),
        "factors": {key: round(value, 4) for key, value in factors.items()},
        "device": device,
    }


def estimate(device):
    config = settings_doc()
    model = find_model(device.get("brand"), device.get("model"))
    if not model:
        raise ApiError("модель не настроена в прайсе оценки", 422)
    storage = str(device.get("storage") or "")
    base_price = (model.get("prices") or {}).get(storage)
    if not base_price:
        raise ApiError("для этой памяти не задана базовая цена", 422)
    result = compute(base_price, device, config)
    result["currency"] = current_app.config["CURRENCY"]
    return result
