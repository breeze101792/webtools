import mimetypes
import os

from flask import Blueprint, render_template, request, send_file

from ... import auth, config, db
from ..icons import icon_url
from ...util import PathError, err, is_within, ok, root_token, safe_path
from . import NAME, SLUG

bp = Blueprint("html_render", __name__, url_prefix=f"/apps/{SLUG}")

TOOL_DENIED = "Tool is not available"
UNKNOWN_MIME = "application/octet-stream"
DEFAULT_SETTINGS = {"root": None, "last_tool": None, "folders": [], "tabs": []}
FOLDER_ENTRY_KEYS = {"path", "name", "icon"}
SETTINGS_KEYS = {"root", "last_tool", "folders", "tabs"}


def _folder_name(path, name=None):
    text = name.strip() if isinstance(name, str) else ""
    if text:
        return text[: config.MAX_FOLDER_NAME_LEN]
    return os.path.basename(path.rstrip(os.sep)) or path


def _folder_icon(icon):
    if isinstance(icon, str) and icon in config.FOLDER_ICONS:
        return icon
    return None


def _saved_folder(entry):
    if isinstance(entry, str):
        path, name, icon = entry, None, None
    elif isinstance(entry, dict):
        path, name, icon = entry.get("path"), entry.get("name"), entry.get("icon")
    else:
        return None
    if not isinstance(path, str) or not path:
        return None
    if name is not None and not isinstance(name, str):
        return None
    return {
        "path": path,
        "name": _folder_name(path, name),
        "icon": _folder_icon(icon),
    }


def _saved_tabs(raw_tabs, folders, root):
    saved = {folder["path"] for folder in folders}
    tabs = []
    if isinstance(raw_tabs, list):
        for path in raw_tabs:
            if not isinstance(path, str) or path not in saved or path in tabs:
                continue
            tabs.append(path)
    if root is not None and root in saved and root not in tabs:
        tabs.append(root)
    return tabs


def _settings():
    raw = db.get_app_settings(SLUG, DEFAULT_SETTINGS)
    root = raw.get("root") if isinstance(raw.get("root"), str) else None
    last_tool = raw.get("last_tool") if isinstance(raw.get("last_tool"), str) else None
    folders = []
    if isinstance(raw.get("folders"), list):
        for entry in raw["folders"]:
            folder = _saved_folder(entry)
            if folder is None:
                continue
            if any(saved["path"] == folder["path"] for saved in folders):
                continue
            folders.append(folder)
    return {
        "root": root,
        "last_tool": last_tool,
        "folders": folders,
        "tabs": _saved_tabs(raw.get("tabs"), folders, root),
    }


def _settings_with_token():
    settings = _settings()
    token = root_token(settings["root"]) if settings["root"] else None
    return {
        "root": settings["root"],
        "last_tool": settings["last_tool"],
        "folders": settings["folders"],
        "tabs": settings["tabs"],
        "token": token,
    }


def _valid_relative(rel):
    if not rel or os.path.isabs(rel):
        return False
    return ".." not in rel.replace("\\", "/").split("/")


def _scan(root):
    entries = []
    real_root = os.path.realpath(root)
    for dirpath, dirnames, filenames in os.walk(root, followlinks=False):
        dirnames[:] = sorted(name for name in dirnames if not name.startswith("."))
        kept = []
        for name in dirnames:
            full = os.path.join(dirpath, name)
            if os.path.islink(full) and not is_within(os.path.realpath(full), real_root):
                continue
            kept.append(name)
        dirnames[:] = kept

        for name in sorted(filenames):
            if name.startswith("."):
                continue
            if os.path.splitext(name)[1].lower() not in config.HTML_EXTENSIONS:
                continue
            full = os.path.join(dirpath, name)
            if os.path.islink(full) and not is_within(os.path.realpath(full), real_root):
                continue
            if len(entries) >= config.MAX_TOOL_ENTRIES:
                return entries, True
            try:
                stat = os.stat(full)
            except OSError:
                continue
            entries.append(
                {
                    "rel": os.path.relpath(full, root).replace(os.sep, "/"),
                    "name": name,
                    "size": stat.st_size,
                    "mtime": int(stat.st_mtime),
                }
            )

    entries.sort(key=lambda item: item["rel"])
    return entries, False


@bp.get("", strict_slashes=False)
@auth.login_required
def page():
    return render_template(
        "apps/html_render.html",
        app_name=NAME,
        app_slug=SLUG,
        app_icon=icon_url(SLUG),
        skeleton_rows=config.SKELETON_ROWS,
        max_saved_folders=config.MAX_SAVED_FOLDERS,
        max_folder_name_len=config.MAX_FOLDER_NAME_LEN,
    )


@bp.get("/api/roots")
@auth.login_required
def roots():
    items = [
        {"path": root, "name": os.path.basename(root) or root}
        for root in config.allowed_roots()
    ]
    return ok({"roots": items})


@bp.get("/api/folder")
@auth.login_required
def folder():
    path = request.args.get("path")
    if not isinstance(path, str) or not path.strip():
        return err("A folder path is required", 400)

    resolved = safe_path(path.strip())
    if not os.path.isdir(resolved):
        status = 404
        message = "Folder does not exist" if not os.path.exists(resolved) else "Not a directory"
        return err(message, status)

    tools, truncated = _scan(resolved)
    return ok(
        {
            "root": resolved,
            "token": root_token(resolved),
            "tools": tools,
            "truncated": truncated,
        }
    )


@bp.get("/api/settings")
@auth.login_required
def get_settings():
    return ok(_settings_with_token())


@bp.put("/api/settings")
@auth.login_required
def put_settings():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return err("Invalid request body", 400)

    unknown = set(payload) - SETTINGS_KEYS
    if unknown:
        return err("Unknown field", 400)

    changes = {}
    current = _settings()
    if "root" in payload:
        root = payload["root"]
        if root is None:
            changes["root"] = None
            changes["last_tool"] = None
        elif not isinstance(root, str) or not root.strip():
            return err("Invalid root", 400)
        else:
            resolved = safe_path(root.strip())
            if not os.path.isdir(resolved):
                return err("Root is not a directory", 400)
            changes["root"] = resolved

    if "folders" in payload:
        folders = payload["folders"]
        if not isinstance(folders, list) or len(folders) > config.MAX_SAVED_FOLDERS:
            return err("Invalid folder list", 400)
        saved = []
        for entry in folders:
            if isinstance(entry, str):
                path, name, icon = entry.strip(), None, None
            elif isinstance(entry, dict) and set(entry) <= FOLDER_ENTRY_KEYS:
                path, name = entry.get("path"), entry.get("name")
                icon = entry.get("icon")
                if not isinstance(path, str):
                    return err("Invalid folder", 400)
                path = path.strip()
                if name is not None and (
                    not isinstance(name, str)
                    or len(name.strip()) > config.MAX_FOLDER_NAME_LEN
                ):
                    return err("Invalid folder nickname", 400)
                if icon is not None and icon not in config.FOLDER_ICONS:
                    return err("Invalid folder", 400)
            else:
                return err("Invalid folder", 400)
            if not path:
                return err("Invalid folder", 400)
            resolved = safe_path(path)
            if not os.path.exists(resolved):
                return err("Folder does not exist", 400)
            if not os.path.isdir(resolved):
                return err("Not a directory", 400)
            if any(item["path"] == resolved for item in saved):
                continue
            saved.append(
                {"path": resolved, "name": _folder_name(resolved, name), "icon": icon}
            )
        changes["folders"] = saved

    if "tabs" in payload:
        tabs = payload["tabs"]
        if not isinstance(tabs, list) or len(tabs) > config.MAX_SAVED_FOLDERS:
            return err("Invalid tab list", 400)
        saved_paths = [
            folder["path"] for folder in changes.get("folders", current["folders"])
        ]
        cleaned = []
        for entry in tabs:
            if not isinstance(entry, str) or not entry.strip():
                return err("Invalid tab", 400)
            resolved = safe_path(entry.strip())
            if resolved not in saved_paths:
                return err("Tab is not a saved folder", 400)
            if resolved not in cleaned:
                cleaned.append(resolved)
        changes["tabs"] = cleaned
    elif "folders" in changes:
        saved_paths = [folder["path"] for folder in changes["folders"]]
        changes["tabs"] = [path for path in current["tabs"] if path in saved_paths]

    if "last_tool" in payload:
        rel = payload["last_tool"]
        if rel is None:
            changes["last_tool"] = None
        elif not isinstance(rel, str) or not _valid_relative(rel):
            return err("Invalid tool path", 400)
        else:
            changes["last_tool"] = rel

    tabs = changes.get("tabs", current["tabs"])
    root = changes["root"] if "root" in changes else current["root"]
    saved_paths = [
        folder["path"] for folder in changes.get("folders", current["folders"])
    ]
    if root is not None and root in saved_paths and root not in tabs:
        tabs = [*tabs, root]
    changes["tabs"] = tabs

    db.update_app_settings(SLUG, changes)
    return ok(_settings_with_token())


@bp.get("/tool/<token>/<path:rel>")
@auth.login_required
def serve_tool(token, rel):
    settings = _settings()
    root = settings["root"]
    if not root:
        return err("No folder configured", 404)
    if token != root_token(root):
        return err(TOOL_DENIED, 404)

    try:
        resolved = safe_path(rel, base=root)
    except PathError as exc:
        if exc.code in ("outside_root", "outside_base"):
            return err(exc.message, 403)
        return err("Tool not found", 404)

    if not os.path.isfile(resolved):
        return err("Tool not found", 404)

    try:
        size = os.path.getsize(resolved)
    except OSError:
        return err("Tool not found", 404)
    if size > config.MAX_TOOL_BYTES:
        return err("Tool is too large", 413)

    content_type, _encoding = mimetypes.guess_type(resolved)
    response = send_file(
        resolved,
        mimetype=content_type or UNKNOWN_MIME,
        conditional=False,
        max_age=0,
    )
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    return response
