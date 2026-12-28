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

    with app.app_context():
        db.create_all()
        if app.config.get("SEED_DEMO_DATA", True):
            from app.seed import seed_database

            seed_database()

    return app
