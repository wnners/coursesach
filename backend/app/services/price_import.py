import json

from google.cloud.firestore_v1 import SERVER_TIMESTAMP

from ..config import BASE_DIR
from ..db import server_ts
from ..extensions import db
from ..services.valuation import DEFAULT_SETTINGS
from ..validation import ApiError

VALUATION_FILE = BASE_DIR / "data" / "valuation.json"


def load_file(path=None):
    try:
        with open(path or VALUATION_FILE, encoding="utf-8") as file:
            return json.load(file)
    except (OSError, ValueError) as error:
        raise ApiError(f"не удалось прочитать прайс: {error}", 500)


def apply(data):
    base_prices = data.get("basePrices") or {}
    multipliers = data.get("multipliers") or {}
    valuation = {
        **DEFAULT_SETTINGS,
        "conditions": multipliers.get("condition") or DEFAULT_SETTINGS["conditions"],
        "screenDamage": multipliers.get("screenDamage") or DEFAULT_SETTINGS["screenDamage"],
        "bodyDamage": multipliers.get("bodyDamage") or DEFAULT_SETTINGS["bodyDamage"],
        "waterDamage": multipliers.get("waterDamage", DEFAULT_SETTINGS["waterDamage"]),
        "hasIssues": multipliers.get("hasIssues", DEFAULT_SETTINGS["hasIssues"]),
        "batteryDeductions": data.get("batteryDeductions") or DEFAULT_SETTINGS["batteryDeductions"],
        "minFloorPrice": data.get("minFloorPrice", DEFAULT_SETTINGS["minFloorPrice"]),
    }
    db.collection("settings").document("valuation").set({"value": valuation, "updatedAt": server_ts()})

    existing = {
        f"{(item.get('brand') or '').lower()}|{(item.get('model') or '').lower()}": snapshot.id
        for snapshot in db.collection("valuation_models").stream()
        for item in [(snapshot.to_dict() or {})]
    }

    created = 0
    updated = 0
    for model_name, prices in base_prices.items():
        if model_name.lower().startswith("iphone"):
            brand, model = "Apple", model_name
        else:
            brand, _, model = model_name.partition(" ")
        key = f"{brand.lower()}|{model.lower()}"
        payload = {
            "brand": brand,
            "model": model,
            "prices": {str(size): float(price) for size, price in prices.items()},
            "active": True,
            "updatedAt": server_ts(),
        }
        if key in existing:
            db.collection("valuation_models").document(existing[key]).update(payload)
            updated += 1
        else:
            payload["createdAt"] = SERVER_TIMESTAMP
            db.collection("valuation_models").add(payload)
            created += 1

    return {"created": created, "updated": updated, "total": created + updated}
