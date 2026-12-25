#!/bin/sh
# Starts London Simulator on Linux, on a Mac, and on Android in Termux. Options are passed on: ./play.sh --port 4000
cd "$(dirname "$0")" || exit 1

# Leaves the message on the screen when the window would close by itself.
stay() {
  if [ -t 0 ]; then
    printf '\n  Press Return to close this. '
    read -r _
  fi
  exit 1
}

if [ ! -f server.js ]; then
  printf '\n  The rest of the game is missing. Unpack the whole download, then start this from the new folder.\n'
  stay
fi

# A double click does not always bring along the places where a terminal looks for programs.
PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
export PATH
if ! command -v node >/dev/null 2>&1 && [ -s "$HOME/.nvm/nvm.sh" ]; then
  . "$HOME/.nvm/nvm.sh"
fi

if ! command -v node >/dev/null 2>&1; then
  printf '\n  London Simulator runs on Node.js, and this computer does not have it yet. It is free.\n\n'
  if command -v termux-setup-storage >/dev/null 2>&1; then
    printf '  Type this, press Return, and start the game again:  pkg install nodejs-lts\n'
  else
    printf '  1. Go to https://nodejs.org and download it for this computer.\n'
    printf '  2. Open the download and install it.\n'
    printf '  3. Start the game again.\n'
  fi
  stay
fi

# Android puts apps to sleep when the screen goes dark. This keeps Termux awake while it hosts.
if command -v termux-wake-lock >/dev/null 2>&1; then
  termux-wake-lock
fi

if ! node server.js --open "$@"; then
  printf '\n  The game has stopped because something went wrong. The lines above say what.\n'
  stay
fi
