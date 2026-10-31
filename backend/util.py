import hashlib
import json
import os
import tempfile

from flask import jsonify

from . import config

JSON_MARKERS = ("/api/", "/tool/", "/healthz")


def wants_json(path):
    return any(marker in path for marker in JSON_MARKERS)


class PathError(Exception):
    def __init__(self, message, status=403, code="invalid"):
        super().__init__(message)
        self.message = message
        self.status = status
        self.code = code


def ok(data=None):
    return jsonify({"ok": True, "data": {} if data is None else data})


def err(message, status):
    return jsonify({"ok": False, "error": message}), status


def atomic_write_json(path, payload):
    path = os.fspath(path)
    directory = os.path.dirname(path) or "."
    fd, tmp_path = tempfile.mkstemp(dir=directory, prefix=".tmp-", suffix=".json")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(payload, handle, indent=2)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_path, path)
    except BaseException:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)
        raise


def is_within(child, parent):
    if child == parent:
        return True
    try:
        return os.path.commonpath([child, parent]) == parent
    except ValueError:
        return False


def match_allowed_root(path):
    for root in config.allowed_roots():
        if is_within(path, root):
            return root
    return None


def _reject_relative_parts(path):
    for part in path.replace("\\", "/").split("/"):
        if part == "..":
            raise PathError("Path is not allowed", 403, "traversal")
        if part.startswith(".") and part not in ("", "."):
            raise PathError("Path is not allowed", 403, "dot_component")


def safe_path(path, base=None):
    if not isinstance(path, str) or not path:
        raise PathError("Invalid path", 400, "invalid")

    if base is not None:
        if os.path.isabs(path):
            raise PathError("Path must be relative", 403, "traversal")
        _reject_relative_parts(path)
        candidate = os.path.join(base, path)
    else:
        candidate = os.path.expanduser(path)

    lexical = os.path.abspath(candidate)
    if match_allowed_root(lexical) is None:
        raise PathError("Path is outside the allowed roots", 403, "outside_root")

    if base is None:
        return lexical

    resolved = os.path.realpath(lexical)
    if not is_within(resolved, os.path.realpath(base)):
        raise PathError("Path is outside the tool folder", 403, "outside_base")
    return resolved


def root_token(root):
    if not root:
        return None
    digest = hashlib.sha256(os.path.realpath(root).encode("utf-8")).hexdigest()
    return digest[: config.ROOT_TOKEN_LEN]
