#!/usr/bin/env bash
# One-time (idempotent) setup: checks tools, npm install, Python venv with Piper, voices.
# Usage: scripts/setup.sh [--lang de,sv,da]     (Norwegian, US and UK English are always installed)
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
EXTRA=""; [ "${1:-}" = "--lang" ] && EXTRA="${2:-}"
ok(){ echo "ok   $*"; }; bad(){ echo "FAIL $*"; FAIL=1; }; FAIL=0

# 1. tools
V=$(node -v 2>/dev/null | sed 's/v//;s/\..*//'); [ -n "$V" ] && [ "$V" -ge 20 ] && ok "node $(node -v)" || bad "node 20+ missing (brew install node)"
command -v ffmpeg >/dev/null && ok "ffmpeg $(ffmpeg -version | head -1 | awk '{print $3}')" || bad "ffmpeg missing (brew install ffmpeg)"
# Chrome
CHROME="${CHROME:-}"
if [ -z "$CHROME" ]; then
  for c in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "/Applications/Chromium.app/Contents/MacOS/Chromium" \
           "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"; do
    [ -x "$c" ] && CHROME="$c" && break
  done
fi
[ -n "$CHROME" ] && [ -x "$CHROME" ] && ok "CHROME=$CHROME" || bad "Chrome not found (install Google Chrome or set CHROME=/path)"
# Python: Piper needs onnxruntime wheels, prefer 3.12/3.11/3.13 over very new releases
PY=""
for p in python3.12 python3.11 python3.13 python3.10 python3; do command -v $p >/dev/null && { PY=$(command -v $p); break; }; done
[ -n "$PY" ] && ok "python $($PY -V 2>&1 | awk '{print $2}')" || bad "python3 missing (brew install python@3.12)"
[ "$FAIL" = 1 ] && { echo "setup stopped: fix the lines above"; exit 1; }

# 2. npm
if [ -d node_modules/playwright-core ] && [ -d node_modules/@fontsource/montserrat ] && [ -d node_modules/mammoth ]; then ok "npm packages"
else npm install --no-audit --no-fund --silent >/tmp/instruks-npm.log 2>&1 && ok "npm install" || { bad "npm install failed (see /tmp/instruks-npm.log)"; exit 1; }; fi

# 3. venv + piper
if [ -x .venv/bin/python ] && .venv/bin/python -c "import piper" 2>/dev/null; then ok "piper-tts"
else
  [ -x .venv/bin/python ] || "$PY" -m venv .venv
  .venv/bin/python -m pip install -q --disable-pip-version-check piper-tts >/tmp/instruks-pip.log 2>&1 \
    && .venv/bin/python -c "import piper" 2>/dev/null && ok "piper-tts installed" || { bad "piper-tts install failed (see /tmp/instruks-pip.log; try python3.12)"; exit 1; }
fi

# 4. voices (huggingface rhasspy/piper-voices)
mkdir -p voices
get_voice(){ # name e.g. no_NO-talesyntese-medium
  local n="$1" loc spk q lang base
  loc="${n%%-*}"; rest="${n#*-}"; spk="${rest%-*}"; q="${rest##*-}"; lang="${loc%%_*}"
  base="https://huggingface.co/rhasspy/piper-voices/resolve/main/$lang/$loc/$spk/$q/$n"
  if [ -s "voices/$n.onnx" ] && [ -s "voices/$n.onnx.json" ]; then ok "voice $n"; return; fi
  curl -fsSL "$base.onnx.json" -o "voices/$n.onnx.json.part" && curl -fsSL "$base.onnx" -o "voices/$n.onnx.part" \
    && mv "voices/$n.onnx.json.part" "voices/$n.onnx.json" && mv "voices/$n.onnx.part" "voices/$n.onnx" \
    && ok "voice $n downloaded" || { rm -f voices/$n.*.part voices/$n.onnx.part; bad "voice $n download failed"; }
}
get_voice no_NO-talesyntese-medium
get_voice en_US-lessac-medium
get_voice en_GB-alan-medium
for l in $(echo "$EXTRA" | tr ',' ' '); do
  case "$l" in de) get_voice de_DE-thorsten-medium;; sv) get_voice sv_SE-nst-medium;; da) get_voice da_DK-talesyntese-medium;; "") ;; *) echo "skip unknown language $l";; esac
done

[ "$FAIL" = 1 ] && { echo "setup finished with errors"; exit 1; }
echo "SETUP OK"
