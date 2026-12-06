#!/bin/bash
# Play Nig-Pet locally (Vite dev server on 127.0.0.1:5194)
cd "$(dirname "$(readlink -f "$0")")" || exit 1
NODE_BIN=$(ls -d "$HOME"/.config/nvm/versions/node/*/bin 2>/dev/null | sort | tail -1); [ -n "$NODE_BIN" ] && export PATH="$NODE_BIN:$PATH"
echo "Nig-Pet on branch: $(git branch --show-current)  ($(git log -1 --format='%h %s' 2>/dev/null))"
[ -d node_modules ] || npm install --no-audit --no-fund
if ! ss -ltn | grep -q ':5194 '; then npx --no-install vite --port 5194 --strictPort --host 127.0.0.1 & SRV=$!; sleep 4; fi
xdg-open http://127.0.0.1:5194/ >/dev/null 2>&1
echo "Serving at http://127.0.0.1:5194/  - close this window to stop."
[ -n "$SRV" ] && wait $SRV || read -p "Press Enter to close"
