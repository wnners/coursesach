import base64
import logging
import os
from io import BytesIO
from pathlib import Path
from uuid import uuid4

import httpx
from flask import current_app
from PIL import Image, UnidentifiedImageError

from ..db import server_ts
from ..extensions import db
from ..validation import ApiError

logger = logging.getLogger(__name__)

ALLOWED_FOLDERS = {"products", "purchases", "trade_ins", "catalog", "listings", "gallery"}
MAX_SIDE = 1600
MAX_MEDIA_BYTES = 700_000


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


def storage_backend():
    if cloudinary_configured():
        return "cloudinary"
    configured = (current_app.config.get("STORAGE_BACKEND") or "").strip().lower()
    if configured in ("cloudinary", "firestore", "local"):
        return configured
    if os.getenv("RENDER") or os.getenv("RENDER_EXTERNAL_URL"):
        return "firestore"
    return "local"


def _encode(image, quality):
    buffer = BytesIO()
    image.save(buffer, format="WEBP", quality=quality, method=4)
    return buffer.getvalue(), image.width, image.height


def _prepare_webp(file_storage):
    try:
        image = Image.open(BytesIO(file_storage.read()))
        image.thumbnail((MAX_SIDE, MAX_SIDE))
        if image.mode != "RGB":
            image = image.convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise ApiError("unsupported image file")

    data, width, height = _encode(image, 82)
    quality = 82
    while len(data) > MAX_MEDIA_BYTES and quality > 45:
        quality -= 8
        data, width, height = _encode(image, quality)
    if len(data) > MAX_MEDIA_BYTES:
        resized = image.copy()
        resized.thumbnail((1024, 1024))
        data, width, height = _encode(resized, 72)
    return data, width, height


def _cloudinary_upload(file_storage, folder):
    cloud = current_app.config["CLOUDINARY_CLOUD_NAME"]
    api_key = current_app.config["CLOUDINARY_API_KEY"]
    api_secret = current_app.config["CLOUDINARY_API_SECRET"]
    data, width, height = _prepare_webp(file_storage)
    try:
        response = httpx.post(
            f"https://api.cloudinary.com/v1_1/{cloud}/image/upload",
            data={"folder": folder},
            files={"file": ("image.webp", data, "image/webp")},
            auth=(api_key, api_secret),
            timeout=60,
        )
        payload = response.json()
    except (httpx.HTTPError, ValueError) as error:
        raise ApiError(f"cloudinary upload failed: {error}", 502)
    if not payload.get("secure_url"):
        raise ApiError(
            f"cloudinary error: {payload.get('error', {}).get('message', 'unknown')}",
            502,
        )
    return {
        "path": payload.get("public_id") or "",
        "url": payload["secure_url"],
        "width": payload.get("width") or width,
        "height": payload.get("height") or height,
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
    data, width, height = _prepare_webp(file_storage)
    relative = f"{folder}/{uuid4().hex}.webp"
    target = upload_root() / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    return {"path": relative, "url": public_url(relative), "width": width, "height": height}


def _firestore_upload(file_storage, folder):
    data, width, height = _prepare_webp(file_storage)
    reference = db.collection("media").document()
    reference.set(
        {
            "data": base64.b64encode(data).decode("ascii"),
            "contentType": "image/webp",
            "folder": folder,
            "width": width,
            "height": height,
            "createdAt": server_ts(),
        }
    )
    return {
        "path": f"media/{reference.id}",
        "url": f"/api/media/{reference.id}",
        "width": width,
        "height": height,
    }


def upload_image(file_storage, folder):
    if folder not in ALLOWED_FOLDERS:
        raise ApiError("unknown storage folder")
    if not file_storage or not file_storage.filename:
        raise ApiError("file is required")
    backend = storage_backend()
    if backend == "cloudinary":
        return _cloudinary_upload(file_storage, folder)
    if backend == "firestore":
        return _firestore_upload(file_storage, folder)
    return _local_upload(file_storage, folder)


def delete_image(path):
    if not path:
        return
    if path.startswith("media/"):
        media_id = path.split("/", 1)[1]
        if media_id:
            db.collection("media").document(media_id).delete()
        return
    if storage_backend() == "cloudinary":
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
    except PermissionError:
        logger.warning("cannot delete image file: %s", target)
