def register_blueprints(app):
    from . import account, auth, bookings, bot, favorites, inventory, listings, logs, products, settings, tradein, uploads, valuation

    for module in (account, auth, products, uploads, bookings, tradein, inventory, listings, favorites, logs, settings, valuation, bot):
        app.register_blueprint(module.bp)
