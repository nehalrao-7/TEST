#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null; then
  echo "Install Node.js LTS from https://nodejs.org and try again."
  read -r wait_for_enter
  exit 1
fi
node server/index.js
