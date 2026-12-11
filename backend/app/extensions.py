import base64
import binascii
import json
import logging
import os
from pathlib import Path

import firebase_admin
from firebase_admin import credentials, firestore

logger = logging.getLogger(__name__)

_firestore = None

SECRET_DIR = Path("/etc/secrets")
SECRET_NAMES = ("serviceAccountKey.json", "firebase-key.json", "key.json")


def _secret_candidates(configured_path):
    candidates = []
    if configured_path:
        candidates.append(Path(configured_path))
    if SECRET_DIR.is_dir():
        candidates.append(SECRET_DIR / "serviceAccountKey.json")
        for name in SECRET_NAMES:
            candidates.append(SECRET_DIR / name)
    base_dir = Path(__file__).resolve().parent.parent
    for name in SECRET_NAMES:
        candidates.append(base_dir / name)
    seen = set()
    result = []
    for candidate in candidates:
        key = str(candidate)
        if key not in seen:
            seen.add(key)
            result.append(candidate)
    return result


def _parse_credential_env(raw):
    raw = raw.strip().strip('"').strip("'")
    try:
        return json.loads(raw)
    except ValueError:
        pass
    try:
        decoded = base64.b64decode(raw, validate=True).decode("utf-8")
        return json.loads(decoded)
    except (binascii.Error, ValueError, UnicodeDecodeError):
        raise ValueError("not valid JSON or base64 JSON")


def _load_credential(app):
    raw_json = (os.getenv("FIREBASE_CREDENTIALS_JSON") or "").strip()
    if raw_json:
        try:
            return credentials.Certificate(_parse_credential_env(raw_json)), "env:FIREBASE_CREDENTIALS_JSON"
        except ValueError as error:
            logger.warning("FIREBASE_CREDENTIALS_JSON is invalid: %s", error)
    for candidate in _secret_candidates(app.config.get("FIREBASE_CREDENTIALS_PATH")):
        if candidate.is_file():
            try:
                return credentials.Certificate(str(candidate)), str(candidate)
            except Exception as error:
                logger.warning("cannot read credentials at %s: %s", candidate, error)
    if os.getenv("FIRESTORE_EMULATOR_HOST"):
        return credentials.AnonymousCredentials(), "emulator"
    return credentials.ApplicationDefault(), "application-default"


class FirestoreProxy:
    def __getattr__(self, name):
        if _firestore is None:
            raise RuntimeError("firebase is not configured")
        return getattr(_firestore, name)


db = FirestoreProxy()


def is_ready():
    return _firestore is not None


def init_firebase(app):
    global _firestore
    try:
        if firebase_admin._apps:
            firebase_app = firebase_admin.get_app()
        else:
            credential, source = _load_credential(app)
            options = {}
            project_id = app.config["FIREBASE_PROJECT_ID"] or os.getenv("GOOGLE_CLOUD_PROJECT", "")
            if project_id:
                options["projectId"] = project_id
            firebase_app = firebase_admin.initialize_app(credential, options)
            logger.info("firebase credentials loaded from %s", source)
        _firestore = firestore.client(firebase_app)
        app.extensions["firebase"] = firebase_app
    except Exception as error:
        logger.warning("firebase is not configured: %s", error)
