#!/usr/bin/env bash
# Builds the extension into Raycast's local extensions folder on this Mac and asks Raycast to load it.
set -euo pipefail
cd "$(dirname "$0")"
[ -x node_modules/.bin/ray ] || npm ci
# The first time, Raycast only learns about the command from a short `npm run dev` session.
dir="$HOME/.config/raycast/extensions/everything-box"
./node_modules/.bin/ray build -e dist -o "$dir"
if pgrep -x Raycast >/dev/null; then
  cwd="$(node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$PWD")"
  open -g -b com.raycast.macos "raycast://cli/everything-box/build-refresh?cwd=${cwd}&info="
fi
echo "Installed to $dir"
