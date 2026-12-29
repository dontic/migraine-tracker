#!/bin/sh
set -e

echo "Migrating..."
python manage.py migrate --no-input

echo "Starting server..."
exec gunicorn core.wsgi:application \
    --bind 0.0.0.0:8000 \
    --workers 2 \
    --threads 4 \
    --forwarded-allow-ips="*"
