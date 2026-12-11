import hmac
import re
from functools import wraps

from flask import current_app, g, jsonify, session
from werkzeug.security import check_password_hash, generate_password_hash

from .db import server_ts
from .extensions import db
from .validation import ApiError

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_RE = re.compile(r"^\+?\d{10,15}$")


def _iso(value):
    return value.isoformat() if hasattr(value, "isoformat") else value


def normalize_phone(phone):
    phone = (phone or "").strip().replace(" ", "").replace("-", "")
    if phone and not PHONE_RE.match(phone):
        raise ApiError("некорректный телефон")
    return phone


def is_admin():
    return session.get("role") == "admin"


def is_authenticated():
    return bool(session.get("uid"))


def current_user():
    if not is_authenticated():
        return None
    return {
        "uid": session.get("uid"),
        "email": session.get("email"),
        "name": session.get("name"),
        "phone": session.get("phone"),
        "role": session.get("role", "client"),
        "provider": session.get("provider", "password"),
        "createdAt": session.get("createdAt"),
    }


def start_session(user):
    session.clear()
    session["uid"] = user["uid"]
    session["email"] = user.get("email")
    session["name"] = user.get("name")
    session["phone"] = user.get("phone")
    session["role"] = user.get("role", "client")
    session["provider"] = user.get("provider", "password")
    session["createdAt"] = user.get("createdAt")
    session.permanent = True


def end_session():
    session.clear()


def admin_credentials(username, password):
    expected_user = str(current_app.config["LOCAL_ADMIN_USER"])
    expected_password = str(current_app.config["LOCAL_ADMIN_PASSWORD"])
    if not username or not password:
        return False
    return hmac.compare_digest(username.strip(), expected_user) and hmac.compare_digest(
        password, expected_password
    )


def admin_session():
    return {
        "uid": "admin",
        "email": current_app.config["LOCAL_ADMIN_USER"],
        "name": "Администратор",
        "phone": "",
        "role": "admin",
        "provider": "local",
        "createdAt": None,
    }


def _user_from_doc(email, data):
    return {
        "uid": email.lower(),
        "email": email.lower(),
        "name": data.get("name") or email,
        "phone": data.get("phone") or "",
        "role": data.get("role", "client"),
        "provider": data.get("provider", "password"),
        "createdAt": _iso(data.get("createdAt")),
    }


def find_user(email):
    if not email:
        return None
    snapshot = db.collection("users").document(email.lower()).get()
    if not snapshot.exists:
        return None
    return _user_from_doc(email, snapshot.to_dict() or {})


def verify_password(email, password):
    snapshot = db.collection("users").document((email or "").lower()).get()
    if not snapshot.exists:
        return None
    data = snapshot.to_dict() or {}
    password_hash = data.get("passwordHash")
    if not password_hash or not check_password_hash(password_hash, password):
        return None
    return _user_from_doc(email, data)


def register_user(name, email, password, phone=""):
    email = (email or "").strip().lower()
    name = (name or "").strip()
    if not EMAIL_RE.match(email):
        raise ApiError("некорректный email")
    if len(password or "") < 6:
        raise ApiError("пароль должен быть не короче 6 символов")
    if not name:
        raise ApiError("укажите имя")
    reference = db.collection("users").document(email)
    if reference.get().exists:
        raise ApiError("пользователь с таким email уже существует", 409)
    reference.set(
        {
            "email": email,
            "name": name,
            "phone": normalize_phone(phone),
            "role": "client",
            "provider": "password",
            "passwordHash": generate_password_hash(password),
            "createdAt": server_ts(),
            "updatedAt": server_ts(),
        }
    )
    return find_user(email)


def update_profile(email, name, phone):
    email = (email or "").strip().lower()
    name = (name or "").strip()
    if not name:
        raise ApiError("укажите имя")
    reference = db.collection("users").document(email)
    if not reference.get().exists:
        raise ApiError("пользователь не найден", 404)
    reference.update(
        {
            "name": name,
            "phone": normalize_phone(phone),
            "updatedAt": server_ts(),
        }
    )
    return find_user(email)


def change_password(email, current_password, new_password):
    if len(new_password or "") < 6:
        raise ApiError("новый пароль должен быть не короче 6 символов")
    reference = db.collection("users").document((email or "").lower())
    snapshot = reference.get()
    if not snapshot.exists:
        raise ApiError("пользователь не найден", 404)
    data = snapshot.to_dict() or {}
    password_hash = data.get("passwordHash")
    if not password_hash:
        raise ApiError("у этого аккаунта нет пароля", 400)
    if not check_password_hash(password_hash, current_password or ""):
        raise ApiError("текущий пароль неверен", 400)
    reference.update(
        {
            "passwordHash": generate_password_hash(new_password),
            "updatedAt": server_ts(),
        }
    )


def google_user(email, name):
    email = (email or "").strip().lower()
    if not email:
        raise ApiError("google не вернул email", 400)
    reference = db.collection("users").document(email)
    snapshot = reference.get()
    if snapshot.exists:
        data = snapshot.to_dict() or {}
        update = {"provider": "google", "updatedAt": server_ts()}
        if name and not data.get("name"):
            update["name"] = name
        reference.update(update)
        return _user_from_doc(email, {**data, **update})
    reference.set(
        {
            "email": email,
            "name": name or email,
            "role": "client",
            "provider": "google",
            "createdAt": server_ts(),
            "updatedAt": server_ts(),
        }
    )
    return find_user(email)


def require_auth(handler):
    @wraps(handler)
    def wrapper(*args, **kwargs):
        user = current_user()
        if not user:
            return jsonify(error="unauthorized"), 401
        g.user = user
        return handler(*args, **kwargs)

    return wrapper


def require_admin(handler):
    @wraps(handler)
    def wrapper(*args, **kwargs):
        if not is_admin():
            return jsonify(error="unauthorized"), 401
        g.user = current_user()
        return handler(*args, **kwargs)

    return wrapper
