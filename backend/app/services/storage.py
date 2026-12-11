from io import BytesIO
from pathlib import Path
from uuid import uuid4

from flask import current_app
from PIL import Image, UnidentifiedImageError

from ..validation import ApiError

ALLOWED_FOLDERS = {"products", "purchases", "trade_ins", "catalog", "listings", "gallery"}
MAX_SIDE = 1600


def upload_root():
    root = Path(current_app.config["UPLOAD_DIR"])
    root.mkdir(parents=True, exist_ok=True)
    return root


def public_url(path):
    base = current_app.config["PUBLIC_BASE_URL"].rstrip("/")
    return f"{base}/uploads/{path}"


def upload_image(file_storage, folder):
    if folder not in ALLOWED_FOLDERS:
        raise ApiError("unknown storage folder")
    if not file_storage or not file_storage.filename:
        raise ApiError("file is required")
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


def delete_image(path):
    if not path:
        return
    target = (upload_root() / path).resolve()
    root = upload_root().resolve()
    if root not in target.parents:
        return
    try:
        target.unlink()
    except FileNotFoundError:
        pass
