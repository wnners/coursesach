import base64
import json
import logging
import os
from io import BytesIO
from pathlib import Path
from uuid import uuid4

import httpx
from flask import current_app
from PIL import Image, UnidentifiedImageError

from ..validation import ApiError

logger = logging.getLogger(__name__)

ALLOWED_FOLDERS = {"products", "purchases", "trade_ins", "catalog", "listings", "gallery"}
MAX_SIDE = 1600


def upload_root():
    root = Path(current_app.config["UPLOAD_DIR"])
    root.mkdir(parents=True, exist_ok=True)
    return root


def public_url(path):
    base = current_app.config["PUBLIC_BASE_URL"].rstrip("/")
    return f"{base}/uploads/{path}"


def cloudinary_configured():
    return all(
        current_app.config.get(key)
        for key in ("CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET")
    )


def _cloudinary_upload(file_storage, folder):
    cloud = current_app.config["CLOUDINARY_CLOUD_NAME"]
    api_key = current_app.config["CLOUDINARY_API_KEY"]
    api_secret = current_app.config["CLOUDINARY_API_SECRET"]
    form = {"upload_preset": "", "folder": folder}
    files = {"file": (file_storage.filename, file_storage.read())}
    try:
        response = httpx.post(
            f"https://api.cloudinary.com/v1_1/{cloud}/image/upload",
            data={key: value for key, value in form.items() if value},
            files=files,
            auth=(api_key, api_secret),
            timeout=60,
        )
        data = response.json()
    except (httpx.HTTPError, ValueError) as error:
        raise ApiError(f"cloudinary upload failed: {error}", 502)
    if not data.get("secure_url"):
        raise ApiError(f"cloudinary error: {data.get('error', {}).get('message', 'unknown')}", 502)
    return {
        "path": data.get("public_id") or "",
        "url": data["secure_url"],
        "width": data.get("width"),
        "height": data.get("height"),
    }


def _cloudinary_delete(public_id):
    cloud = current_app.config["CLOUDINARY_CLOUD_NAME"]
    api_key = current_app.config["CLOUDINARY_API_KEY"]
    api_secret = current_app.config["CLOUDINARY_API_SECRET"]
    try:
        httpx.post(
            f"https://api.cloudinary.com/v1_1/{cloud}/image/destroy",
            data={"public_id": public_id},
            auth=(api_key, api_secret),
            timeout=30,
        )
    except httpx.HTTPError as error:
        logger.warning("cloudinary delete failed: %s", error)


def _local_upload(file_storage, folder):
    try:
        image = Image.open(BytesIO(file_storage.read()))
        image.thumbnail((MAX_SIDE, MAX_SIDE))
        if image.mode != "RGB":
            image = image.convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise ApiError("unsupported image file")

    buffer = BytesIO()
    image.save(buffer, format="WEBP", quality=82, method=4)

    relative = f"{folder}/{uuid4().hex}.webp"
    target = upload_root() / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(buffer.getvalue())

    return {"path": relative, "url": public_url(relative), "width": image.width, "height": image.height}


def upload_image(file_storage, folder):
    if folder not in ALLOWED_FOLDERS:
        raise ApiError("unknown storage folder")
    if not file_storage or not file_storage.filename:
        raise ApiError("file is required")
    if cloudinary_configured():
        return _cloudinary_upload(file_storage, folder)
    return _local_upload(file_storage, folder)


def delete_image(path):
    if not path:
        return
    if cloudinary_configured() and "/" in path:
        _cloudinary_delete(path)
        return
    target = (upload_root() / path).resolve()
    root = upload_root().resolve()
    if root not in target.parents:
        return
    try:
        target.unlink()
    except FileNotFoundError:
        pass
