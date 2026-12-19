#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# Apply migrations to the configured Render database before accepting traffic.
python manage.py migrate --noinput
if [ -d ../frontend/public/themes ]; then
  python manage.py sync_themes --directory ../frontend/public/themes
else
  echo 'Theme manifests unavailable. Set the Render root directory to the repository root to enable theme synchronization.' >&2
fi

exec daphne -b 0.0.0.0 -p "${PORT:-8000}" config.asgi:application
