import logging
import os

import firebase_admin
from firebase_admin import credentials, firestore

logger = logging.getLogger(__name__)

_firestore = None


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
            path = app.config["FIREBASE_CREDENTIALS_PATH"]
            if path:
                credential = credentials.Certificate(path)
            elif os.getenv("FIRESTORE_EMULATOR_HOST"):
                credential = credentials.AnonymousCredentials()
            else:
                credential = credentials.ApplicationDefault()
            options = {}
            if app.config["FIREBASE_PROJECT_ID"]:
                options["projectId"] = app.config["FIREBASE_PROJECT_ID"]
            firebase_app = firebase_admin.initialize_app(credential, options)
        _firestore = firestore.client(firebase_app)
        app.extensions["firebase"] = firebase_app
    except Exception as error:
        logger.warning("firebase is not configured: %s", error)
