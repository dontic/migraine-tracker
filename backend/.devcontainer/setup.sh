#!/usr/bin/env bash
set -euo pipefail

USER_NAME="$(id -un)"

# The old Dockerfile-based container ran as root and may have left .venv
# root-owned. Only fix it when needed so rebuilds skip the sudo call.
if [ -d .venv ] && [ "$(stat -c '%U' .venv)" != "$USER_NAME" ]; then
  sudo chown -R "$USER_NAME:$USER_NAME" .venv
fi

uv sync
