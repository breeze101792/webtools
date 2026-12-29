import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent

DATA_DIR_ENV = "WEBTOOLS_DATA_DIR"
ALLOWED_ROOTS_ENV = "WEBTOOLS_ALLOWED_ROOTS"
SECRET_KEY_ENV = "WEBTOOLS_SECRET_KEY"

DEFAULT_DATA_DIR = PROJECT_ROOT / "data"
DEFAULT_ROOT = "~"

USERS_FILE = "users.json"
SETTINGS_FILE = "settings.json"
SECRET_KEY_FILE = "secret_key"

APP_VERSION = "0.2.0"
MAX_REQUEST_BYTES = 1024 * 1024
STATIC_CACHE_CONTROL = "no-cache"

MAX_TOOL_ENTRIES = 2000
MAX_SAVED_FOLDERS = 50
MAX_FOLDER_NAME_LEN = 40
MAX_TOOL_BYTES = 64 * 1024 * 1024
MIN_PASSWORD_LENGTH = 8
MAX_PASSWORD_LENGTH = 1024
MAX_USERNAME_LEN = 64
MAX_BRAND_LEN = 40
MAX_LAYOUT_GROUPS = 12
MAX_GROUP_NAME_LEN = 40
MAX_GROUP_ID_LEN = 64
ROOT_TOKEN_LEN = 16
SKELETON_ROWS = 3

HTML_EXTENSIONS = frozenset({".html", ".htm"})
FOLDER_ICONS = (
    "code",
    "chip",
    "book",
    "chart",
    "doc",
    "image",
    "folder",
    "star",
    "terminal",
    "gear",
    "waveform",
    "bug",
    "home",
    "clock",
    "wrench",
    "database",
    "calendar",
    "camera",
    "cloud",
    "flask",
    "globe",
    "key",
    "layers",
    "link",
    "lock",
    "mail",
    "music",
    "puzzle",
    "rocket",
    "search",
    "shield",
    "video",
)

PORTAL_CSP = (
    "default-src 'self'; style-src 'self'; script-src 'self'; "
    "frame-ancestors 'none'"
)


def data_dir():
    return Path(os.environ.get(DATA_DIR_ENV, str(DEFAULT_DATA_DIR))).expanduser()


def _expand_roots(entries):
    roots = []
    for entry in entries:
        entry = entry.strip()
        if not entry:
            continue
        resolved = os.path.realpath(os.path.expanduser(entry))
        if resolved not in roots:
            roots.append(resolved)
    return roots


def allowed_roots():
    raw = os.environ.get(ALLOWED_ROOTS_ENV, "").strip()
    entries = raw.split(os.pathsep) if raw else [DEFAULT_ROOT]
    return _expand_roots(entries)
