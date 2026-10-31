import os

from flask import Blueprint

from .. import config
from ..apps import APPS
from ..util import ok

bp = Blueprint("health", __name__)


@bp.get("/healthz")
def healthz():
    directory = config.data_dir()
    writable = directory.is_dir() and os.access(directory, os.W_OK)
    return ok(
        {
            "status": "ok" if writable else "degraded",
            "version": config.APP_VERSION,
            "apps": len(APPS),
            "data_writable": writable,
        }
    )
