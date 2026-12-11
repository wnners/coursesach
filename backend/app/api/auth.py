import secrets
from urllib.parse import urlencode

import httpx
from flask import Blueprint, current_app, jsonify, redirect, request, session

from ..auth import (
    admin_credentials,
    admin_session,
    current_user,
    end_session,
    google_user,
    register_user,
    start_session,
    verify_password,
)
from ..validation import ApiError, payload, required

bp = Blueprint("auth", __name__, url_prefix="/api")

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"


def _user_payload(user):
    return {
        "uid": user["uid"],
        "email": user.get("email"),
        "name": user.get("name"),
        "phone": user.get("phone"),
        "role": user.get("role", "client"),
        "provider": user.get("provider", "password"),
        "createdAt": user.get("createdAt"),
        "admin": user.get("role") == "admin",
    }


def _session_response(user):
    return jsonify(**_user_payload(user))


def _google_configured():
    return bool(current_app.config["GOOGLE_CLIENT_ID"] and current_app.config["GOOGLE_CLIENT_SECRET"])


def _google_redirect_uri():
    configured = current_app.config["GOOGLE_REDIRECT_URI"]
    if configured:
        return configured
    return current_app.config["APP_URL"].rstrip("/") + "/api/auth/google/callback"


@bp.post("/auth/login")
def login():
    data = required(payload(), ["username", "password"])
    username = data["username"].strip()
    if admin_credentials(username, data["password"]):
        user = admin_session()
        start_session(user)
        return _session_response(user)
    user = verify_password(username, data["password"])
    if not user:
        raise ApiError("неверный логин или пароль", 401)
    start_session(user)
    return _session_response(user)


@bp.post("/auth/register")
def register():
    data = required(payload(), ["name", "email", "password"])
    user = register_user(data["name"], data["email"], data["password"], data.get("phone") or "")
    start_session(user)
    return _session_response(user), 201


@bp.post("/auth/logout")
def logout():
    end_session()
    return jsonify(ok=True)


@bp.get("/me")
def me():
    user = current_user()
    if not user:
        return jsonify(authenticated=False, admin=False), 200
    return jsonify(**_user_payload(user), authenticated=True)


@bp.get("/auth/providers")
def providers():
    return jsonify(password=True, google=_google_configured())


@bp.get("/auth/google/start")
def google_start():
    if not _google_configured():
        raise ApiError("Google-вход не настроен: добавьте GOOGLE_CLIENT_ID и GOOGLE_CLIENT_SECRET", 503)
    state = secrets.token_urlsafe(24)
    session["oauth_state"] = state
    params = {
        "client_id": current_app.config["GOOGLE_CLIENT_ID"],
        "redirect_uri": _google_redirect_uri(),
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "prompt": "select_account",
    }
    return redirect(f"{GOOGLE_AUTH_URL}?{urlencode(params)}")


@bp.get("/auth/google/callback")
def google_callback():
    app_url = current_app.config["APP_URL"].rstrip("/")
    if request.args.get("error"):
        return redirect(f"{app_url}/login?error=google")
    state = request.args.get("state")
    expected = session.pop("oauth_state", None)
    if not state or not expected or state != expected:
        raise ApiError("invalid oauth state", 400)
    code = request.args.get("code")
    if not code:
        return redirect(f"{app_url}/login?error=google")

    try:
        token_response = httpx.post(
            GOOGLE_TOKEN_URL,
            data={
                "code": code,
                "client_id": current_app.config["GOOGLE_CLIENT_ID"],
                "client_secret": current_app.config["GOOGLE_CLIENT_SECRET"],
                "redirect_uri": _google_redirect_uri(),
                "grant_type": "authorization_code",
            },
            timeout=20,
        ).json()
        access_token = token_response.get("access_token")
        if not access_token:
            raise ApiError("google token exchange failed", 400)
        profile = httpx.get(
            GOOGLE_USERINFO_URL,
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=20,
        ).json()
    except (httpx.HTTPError, ValueError):
        return redirect(f"{app_url}/login?error=google")

    user = google_user(profile.get("email"), profile.get("name"))
    start_session(user)
    return redirect(app_url)
