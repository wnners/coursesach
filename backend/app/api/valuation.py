from flask import Blueprint, g, jsonify

from ..auth import require_admin
from ..db import audit, get_doc
from ..services import price_import

bp = Blueprint("valuation", __name__, url_prefix="/api/admin")


@bp.post("/valuation/import")
@require_admin
def import_valuation():
    result = price_import.apply(price_import.load_file())
    audit("import", "valuation", None, result, g.user)
    return jsonify(result)


@bp.get("/valuation/import/status")
@require_admin
def import_status():
    settings = get_doc("settings", "valuation") or {}
    return jsonify(configured=bool(settings.get("value")))
