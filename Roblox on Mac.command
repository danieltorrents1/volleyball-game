#!/bin/sh
# Double-click this file on a Mac: it writes the game as a file for Roblox Studio and opens it there.
cd "$(dirname "$0")" || exit 1
PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
export PATH
if ! command -v node >/dev/null 2>&1 && [ -s "$HOME/.nvm/nvm.sh" ]; then
  . "$HOME/.nvm/nvm.sh"
fi
if ! command -v node >/dev/null 2>&1; then
  printf '\n  This runs on Node.js, and this computer does not have it yet. It is free.\n'
  printf '  Get it from https://nodejs.org, install it, and double-click "Roblox on Mac" again.\n'
elif ! node tools/roblox/evening.mjs "$@"; then
  printf '\n  Something went wrong. The lines above say what: an AI can mend it if you show them to it.\n'
fi
if [ -t 0 ]; then
  printf '\n  Press Return to close this. '
  read -r _
fi
