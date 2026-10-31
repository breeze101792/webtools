import os
import platform
import shutil
import socket

from flask import Blueprint, render_template

from ... import auth, config
from ...util import ok
from ..icons import icon_url
from . import NAME, SLUG

bp = Blueprint("host_info", __name__, url_prefix=f"/apps/{SLUG}")

UPTIME_FILE = "/proc/uptime"


def _uptime_seconds():
    try:
        with open(UPTIME_FILE, encoding="utf-8") as handle:
            return int(float(handle.read().split()[0]))
    except (OSError, ValueError, IndexError):
        return None


def _load_average():
    try:
        return round(os.getloadavg()[0], 2)
    except OSError:
        return None


def _info():
    usage = shutil.disk_usage(str(config.data_dir()))
    return {
        "hostname": socket.gethostname(),
        "platform": platform.platform(),
        "kernel": platform.release(),
        "python": platform.python_version(),
        "cpu_count": os.cpu_count(),
        "uptime_seconds": _uptime_seconds(),
        "load_1m": _load_average(),
        "disk": {
            "total": usage.total,
            "used": usage.used,
            "free": usage.free,
        },
    }


@bp.get("", strict_slashes=False)
@auth.login_required
def page():
    return render_template(
        "apps/host_info.html",
        app_name=NAME,
        app_slug=SLUG,
        app_icon=icon_url(SLUG),
    )


@bp.get("/api/info")
@auth.login_required
def info():
    return ok(_info())
