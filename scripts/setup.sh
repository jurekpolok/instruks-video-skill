#!/usr/bin/env bash
# One-time (idempotent) setup: checks tools, npm install, Python venv with Piper, voices.
# Usage: scripts/setup.sh [--langs de,nl,fr,es,it,pt,pl,sv,da,fi | --langs all] [--test]
#   Norwegian, US and UK English are always installed; --lang is accepted as alias of --langs.
#   --test synthesises one sentence per installed extra voice to prove it works.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
EXTRA=""; TEST=0
while [ $# -gt 0 ]; do case "$1" in --lang|--langs) EXTRA="${2:-}"; shift 2;; --test) TEST=1; shift;; *) echo "unknown option $1"; exit 2;; esac; done
ALL="de nl fr es it pt pl sv da fi"; [ "$EXTRA" = "all" ] && EXTRA="${ALL// /,}"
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
PY="${PYTHON:-}"
[ -n "$PY" ] || for p in python3.12 python3.11 python3.13 python3.10 python3; do command -v $p >/dev/null && { PY=$(command -v $p); break; }; done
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
vname_of(){ node -e 'const d=require(process.argv[1]).langs;const v=d[process.argv[2]];if(!v){process.exit(1)};console.log((v.alias?d[v.alias]:v).voice)' "$ROOT/scripts/voices.json" "$1"; }
for l in $(echo "$EXTRA" | tr ',' ' '); do
  case " $ALL " in *" $l "*) n=$(vname_of "$l") && get_voice "$n";; *) echo "skip unknown language $l (known: ${ALL})";; esac
done
if [ "$FAIL" = 0 ]; then
  INST=$(ls voices/*.onnx 2>/dev/null | sed 's#voices/##;s#\.onnx##' | tr '\n' ' ')
  LANGS=$(node -e 'const d=require(process.argv[1]).langs;const have=new Set(process.argv.slice(2));console.log(Object.entries(d).filter(([k,v])=>!v.alias&&have.has(v.voice)).map(([k])=>k).join(","))' "$ROOT/scripts/voices.json" $INST)
  echo "VOICES installed: $INST"; echo "LANGUAGES available: $LANGS"
fi
if [ "$TEST" = 1 ] && [ "$FAIL" = 0 ]; then
  for l in $(echo "$EXTRA" | tr ',' ' '); do
    n=$(vname_of "$l") || continue; [ -s "voices/$n.onnx" ] || continue
    .venv/bin/python -W ignore - "$n" "$(node -e 'const d=require(process.argv[1]).langs;console.log(d[process.argv[2]].test)' "$ROOT/scripts/voices.json" "$l")" <<'PY' && ok "test voice $n" || bad "test voice $n"
import sys, wave, os
from piper import PiperVoice
n, text = sys.argv[1], sys.argv[2]; v = PiperVoice.load(f'voices/{n}.onnx'); out = '/tmp/instruks-voice-test.wav'
with wave.open(out, 'wb') as w:
    first = True
    for c in v.synthesize(text):
        if first: w.setnchannels(c.sample_channels); w.setsampwidth(c.sample_width); w.setframerate(c.sample_rate); first = False
        w.writeframes(c.audio_int16_bytes)
assert os.path.getsize(out) > 20000
PY
  done
fi

[ "$FAIL" = 1 ] && { echo "setup finished with errors"; exit 1; }
echo "SETUP OK"
