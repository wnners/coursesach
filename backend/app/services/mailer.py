import logging
import smtplib
import threading
from email.message import EmailMessage

from flask import current_app

logger = logging.getLogger(__name__)


def _send(host, port, use_tls, username, password, sender, recipient, subject, body):
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = sender
    message["To"] = recipient
    message.set_content(body)
    try:
        with smtplib.SMTP(host, port, timeout=20) as smtp:
            if use_tls:
                smtp.starttls()
            if username and password:
                smtp.login(username, password)
            smtp.send_message(message)
    except Exception as error:
        logger.warning("email notification failed: %s", error)


def notify_admin(subject, body):
    host = current_app.config["SMTP_HOST"]
    recipient = current_app.config["NOTIFY_EMAIL"]
    if not host or not recipient:
        logger.info("email notification skipped: SMTP is not configured")
        return False
    sender = current_app.config["SMTP_FROM"] or current_app.config["SMTP_USER"] or recipient
    thread = threading.Thread(
        target=_send,
        args=(
            host,
            current_app.config["SMTP_PORT"],
            current_app.config["SMTP_USE_TLS"],
            current_app.config["SMTP_USER"],
            current_app.config["SMTP_PASSWORD"],
            sender,
            recipient,
            subject,
            body,
        ),
        daemon=True,
    )
    thread.start()
    return True
