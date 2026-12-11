import asyncio
import json

import click
from flask.cli import with_appcontext

from .db import db, get_doc, server_ts
from .services import price_import
from .services.parsers import get_parser


def register_cli(app):
    @app.cli.command("init-settings")
    @with_appcontext
    def init_settings():
        if not get_doc("settings", "valuation"):
            db.collection("settings").document("valuation").set(
                {"value": {}, "updatedAt": server_ts()}
            )
        if not get_doc("settings", "searches"):
            db.collection("settings").document("searches").set(
                {"value": [], "updatedAt": server_ts()}
            )
        click.echo("settings initialized")

    @app.cli.command("import-valuation")
    @click.option("--file", "file_path", default=None)
    @with_appcontext
    def import_valuation(file_path):
        result = price_import.apply(price_import.load_file(file_path))
        click.echo(
            f"valuation imported: {result['created']} created, {result['updated']} updated"
        )

    @app.cli.command("parse-once")
    @click.option("--url", multiple=True)
    @click.option("--pages", default=2)
    @with_appcontext
    def parse_once(url, pages):
        from flask import current_app

        urls = list(url) or current_app.config["OLX_SEARCH_URLS"]
        if not urls:
            click.echo("no urls: pass --url or set OLX_SEARCH_URLS")
            return
        parser = get_parser("olx")
        for target in urls:
            listings = asyncio.run(parser.search(target, pages))
            click.echo(json.dumps(listings, ensure_ascii=False, indent=2))
