from celery import Celery
from celery.schedules import crontab

from .. import create_app
from ..config import Config

celery = Celery(
    "shop",
    broker=Config.CELERY_BROKER_URL,
    backend=Config.CELERY_RESULT_BACKEND,
    include=["app.tasks.parser", "app.tasks.notify"],
)

celery.conf.timezone = "Asia/Almaty"
celery.conf.task_publish_retry = False
celery.conf.broker_connection_retry_on_startup = False
celery.conf.broker_connection_timeout = 2
celery.conf.broker_transport_options = {
    "max_retries": 1,
    "interval_start": 0,
    "interval_step": 0.2,
    "interval_max": 0.2,
    "socket_connect_timeout": 2,
    "socket_timeout": 2,
}
celery.conf.result_backend_transport_options = {
    "retry_policy": {
        "max_retries": 1,
        "interval_start": 0,
        "interval_step": 0.2,
        "interval_max": 0.2,
    }
}
celery.conf.beat_schedule = {
    "parse-listings": {
        "task": "app.tasks.parser.run_parser_task",
        "schedule": float(Config.PARSER_INTERVAL_SECONDS),
    },
    "expire-bookings": {
        "task": "app.tasks.parser.expire_bookings_task",
        "schedule": crontab(minute="*/10"),
    },
}

_flask_app = None


def app_context():
    global _flask_app
    if _flask_app is None:
        _flask_app = create_app()
    return _flask_app.app_context()
