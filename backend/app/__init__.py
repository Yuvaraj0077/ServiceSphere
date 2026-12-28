import os
from flask import Flask, jsonify, send_from_directory
from config import Config
from app.extensions import cors, db


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    db.init_app(app)
    cors.init_app(
        app,
        resources={
            r"/api/*": {"origins": app.config["CORS_ORIGINS"]},
            r"/uploads/*": {"origins": app.config["CORS_ORIGINS"]},
        },
        supports_credentials=False,
    )

    from app.routes.auth_routes import auth_bp
    from app.routes.device_routes import device_bp
    from app.routes.ticket_routes import ticket_bp
    from app.routes.inventory_routes import inventory_bp
    from app.routes.billing_routes import billing_bp
    from app.routes.ai_routes import ai_bp
    from app.routes.notification_routes import notification_bp
    from app.routes.analytics_routes import analytics_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(device_bp)
    app.register_blueprint(ticket_bp)
    app.register_blueprint(inventory_bp)
    app.register_blueprint(billing_bp)
    app.register_blueprint(ai_bp)
    app.register_blueprint(notification_bp)
    app.register_blueprint(analytics_bp)

    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify({"status": "ok", "service": "ServiceSphere API"})

    @app.route("/uploads/<path:filename>", methods=["GET"])
    def serve_upload(filename):
        return send_from_directory(app.config["UPLOAD_FOLDER"], filename)

    @app.errorhandler(413)
    def file_too_large(_err):
        return jsonify({"error": "Uploaded file exceeds the maximum allowed size (10 MB)."}), 413

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Requested resource not found."}), 404

    @app.errorhandler(405)
    def method_not_allowed(_err):
        return jsonify({"error": "Method not allowed for this endpoint."}), 405

    @app.errorhandler(500)
    def internal_error(_err):
        db.session.rollback()
        return jsonify({"error": "An internal server error occurred. Please try again."}), 500

    with app.app_context():
        db.create_all()
        _ensure_location_columns(db)
        if app.config.get("SEED_DEMO_DATA", False):
            from app.seed import seed_database

            seed_database()

    return app


def _ensure_location_columns(database):
    """Add location columns idempotently to existing SQLite or PostgreSQL tables."""
    from sqlalchemy import inspect, text

    migrations = {
        "users": [
            ("latitude", "DOUBLE PRECISION", "REAL"),
            ("longitude", "DOUBLE PRECISION", "REAL"),
        ],
        "shop_settings": [
            ("latitude", "DOUBLE PRECISION", "REAL"),
            ("longitude", "DOUBLE PRECISION", "REAL"),
        ],
        "repair_tickets": [
            ("service_address", "TEXT DEFAULT ''", "TEXT DEFAULT ''"),
            ("latitude", "DOUBLE PRECISION", "REAL"),
            ("longitude", "DOUBLE PRECISION", "REAL"),
            ("location_source", "VARCHAR(20) DEFAULT ''", "TEXT DEFAULT ''"),
            ("pickup_otp", "VARCHAR(10) DEFAULT ''", "TEXT DEFAULT ''"),
            ("pickup_verified_at", "TIMESTAMPTZ", "DATETIME"),
        ],
    }

    dialect = database.engine.dialect.name
    inspector = inspect(database.engine)
    existing_tables = set(inspector.get_table_names())

    with database.engine.begin() as conn:
        for table, cols in migrations.items():
            if table not in existing_tables:
                continue
            existing_cols = {c["name"] for c in inspector.get_columns(table)}
            for col_name, pg_type, sqlite_type in cols:
                if col_name in existing_cols:
                    continue
                col_type = pg_type if dialect == "postgresql" else sqlite_type
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_type}"))
