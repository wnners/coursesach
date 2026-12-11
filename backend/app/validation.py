from flask import jsonify, request


class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message = message
        self.status = status


def payload():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("invalid json body")
    return data


def required(data, fields):
    missing = [field for field in fields if data.get(field) in (None, "")]
    if missing:
        raise ApiError(f"missing fields: {', '.join(missing)}")
    return data


def number(value, field, default=None, minimum=None):
    if value in (None, ""):
        if default is None:
            raise ApiError(f"missing fields: {field}")
        return default
    try:
        result = float(value)
    except (TypeError, ValueError):
        raise ApiError(f"{field} must be a number")
    if minimum is not None and result < minimum:
        raise ApiError(f"{field} must be >= {minimum}")
    return result
