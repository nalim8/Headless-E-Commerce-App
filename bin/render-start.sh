#!/usr/bin/env bash
# Start command for the Render web service (see render.yaml).
# The free plan has no pre-deploy step, so setup runs here on every start;
# each step is idempotent.
set -euo pipefail

python manage.py migrate --noinput
python manage.py ensure_superuser
python manage.py seed_demo --if-empty

# Trust X-Forwarded-* from Render's proxy (the app only gets traffic through it).
# Passed via env: a literal * argument gets glob-expanded by Windows launchers.
export FORWARDED_ALLOW_IPS="${FORWARDED_ALLOW_IPS:-*}"

exec uvicorn api.main:app \
  --host 0.0.0.0 \
  --port "${PORT:-10000}" \
  --workers "${WEB_CONCURRENCY:-1}" \
  --proxy-headers
