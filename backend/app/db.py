from datetime import date, datetime

from google.cloud.firestore_v1 import SERVER_TIMESTAMP

from .extensions import db


def server_ts():
    return SERVER_TIMESTAMP


def to_json(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, dict):
        return {key: to_json(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [to_json(item) for item in value]
    return value


def doc_json(snapshot):
    return {"id": snapshot.id, **to_json(snapshot.to_dict() or {})}


def get_doc(collection, doc_id):
    snapshot = db.collection(collection).document(doc_id).get()
    return doc_json(snapshot) if snapshot.exists else None


def list_docs(collection, limit=200):
    return [doc_json(item) for item in db.collection(collection).limit(limit).stream()]


def audit(action, entity, entity_id=None, payload=None, user=None):
    record = {
        "action": action,
        "entity": entity,
        "entityId": entity_id,
        "payload": to_json(payload or {}),
        "userId": (user or {}).get("uid"),
        "email": (user or {}).get("email"),
        "createdAt": SERVER_TIMESTAMP,
    }
    db.collection("logs").add(record)
