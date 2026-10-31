import logging
import os
import secrets
import time

from flask import Flask, g, jsonify, request

from . import config, db
from .apps import APPS
from .blueprints.auth import bp as auth_bp
from .blueprints.health import bp as health_bp
from .blueprints.pages import bp as pages_bp
from .blueprints.portal import bp as portal_bp
from .util import PathError, wants_json

SECRET_KEY_BYTES = 32


def _load_secret(directory):
    override = os.environ.get(config.SECRET_KEY_ENV)
    if override:
        return override

    path = os.path.join(str(directory), config.SECRET_KEY_FILE)
    if os.path.exists(path):
        with open(path, encoding="utf-8") as handle:
            value = handle.read().strip()
        if value:
            return value

    value = secrets.token_hex(SECRET_KEY_BYTES)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        handle.write(value)
    return value


def create_app(data_dir=None):
    if data_dir is not None:
        os.environ[config.DATA_DIR_ENV] = str(data_dir)

    directory = config.data_dir()
    directory.mkdir(parents=True, exist_ok=True)

    app = Flask(
        __name__,
        template_folder="../frontend/templates",
        static_folder="../frontend/static",
        static_url_path="/static",
    )
    app.secret_key = _load_secret(directory)
    app.config.update(
        SESSION_COOKIE_NAME="webtools_session",
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=False,
        MAX_CONTENT_LENGTH=config.MAX_REQUEST_BYTES,
    )
    app.logger.setLevel(logging.INFO)

    app.register_blueprint(pages_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(portal_bp)
    app.register_blueprint(health_bp)
    for entry in APPS:
        app.register_blueprint(entry.blueprint)

    @app.context_processor
    def _brand():
        return {"brand": db.get_portal_settings()["title"]}

    @app.before_request
    def _request_start():
        g.request_started = time.monotonic()
        app.config["SESSION_COOKIE_SECURE"] = request.is_secure

    @app.after_request
    def _portal_headers(response):
        if request.path.startswith("/static/"):
            response.headers["Cache-Control"] = config.STATIC_CACHE_CONTROL

        started = getattr(g, "request_started", None)
        if started is not None and not request.path.startswith("/static/"):
            duration_ms = (time.monotonic() - started) * 1000
            app.logger.info(
                "%s %s %s %.1fms",
                request.method,
                request.path,
                response.status_code,
                duration_ms,
            )

        if wants_json(request.path):
            return response
        response.headers["Content-Security-Policy"] = config.PORTAL_CSP
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    @app.errorhandler(PathError)
    def _path_error(error):
        return jsonify({"ok": False, "error": error.message}), error.status

    def _error_response(status, message):
        if wants_json(request.path):
            return jsonify({"ok": False, "error": message}), status
        return message, status

    for status, message in (
        (404, "Not found"),
        (405, "Method not allowed"),
        (413, "Request is too large"),
    ):
        app.register_error_handler(
            status, lambda _error, s=status, m=message: _error_response(s, m)
        )

    @app.errorhandler(500)
    def _server_error(error):
        app.logger.error("Unhandled error on %s", request.path)
        return _error_response(500, "Internal server error")

    @app.errorhandler(Exception)
    def _unhandled(error):
        app.logger.exception("Unhandled error on %s", request.path)
        return _error_response(500, "Internal server error")

    return app
