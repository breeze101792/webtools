#!/usr/bin/env bash
set -euo pipefail

HOSTNAME="$(hostname)"
VENV=".venv_${HOSTNAME}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

cd "$ROOT"

if [ ! -d "$VENV" ]; then
  python3 -m venv "$VENV"
fi

# shellcheck disable=SC1091
source "$VENV/bin/activate"

pip install -q -r backend/requirements.txt

export HOST="${HOST:-0.0.0.0}"
export PORT="${PORT:-8001}"
export DEBUG="${DEBUG:-0}"

if [ "$DEBUG" = "1" ]; then
  exec python -c "from backend.app import create_app; app = create_app(); app.run(host='$HOST', port=$PORT, debug=True)"
fi

exec waitress-serve --host "$HOST" --port "$PORT" --call backend.app:create_app
