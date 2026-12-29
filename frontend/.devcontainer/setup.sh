#!/usr/bin/env bash
set -euo pipefail

USER_NAME="$(id -un)"

# The old Dockerfile-based container ran as root and may have left node_modules
# root-owned. Only fix it when needed so rebuilds skip the sudo call.
if [ -d node_modules ] && [ "$(stat -c '%U' node_modules)" != "$USER_NAME" ]; then
  sudo chown -R "$USER_NAME:$USER_NAME" node_modules
fi

npm ci
