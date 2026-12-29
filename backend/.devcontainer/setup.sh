#!/usr/bin/env bash
set -euo pipefail

USER_NAME="$(id -un)"

# The old Dockerfile-based container ran as root and may have left .venv
# root-owned. Only fix it when needed so rebuilds skip the sudo call.
if [ -d .venv ] && [ "$(stat -c '%U' .venv)" != "$USER_NAME" ]; then
  sudo chown -R "$USER_NAME:$USER_NAME" .venv
fi

uv sync

# The database volume survives rebuilds. Both commands are safe to repeat, and
# sample data is only added while the admin user has no episodes.
uv run python manage.py migrate --noinput
uv run python manage.py seed_sample_data || echo "Sample data was not created."
