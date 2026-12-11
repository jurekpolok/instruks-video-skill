#!/usr/bin/env bash
# scripts/new-project.sh <name> [parent-dir]   -> <parent>/<name>/ with project.json (style and lang are null: ASK the user)
set -euo pipefail
N="${1:?usage: new-project.sh <name> [parent-dir]}"; P="${2:-$PWD}/$N"
[ -e "$P/project.json" ] && { echo "exists: $P"; exit 0; }
mkdir -p "$P"/{images,audio,out/versions,review}
cat > "$P/project.json" <<JSON
{
  "name": "$N",
  "style": null,
  "styles": ["flat-vector", "sticker", "blueprint", "tech-line", "paper-cutout"],
  "lang": null,
  "pace": null,
  "voice": {"engine": "piper", "voice": null, "speed": 1.0},
  "resolution": [1920, 1080],
  "fps": 30
}
JSON
D="$(cd "$(dirname "$0")" && pwd)"
echo "created $P  (next: node $D/set.mjs $P lang=nb style=sticker pace=normal voice.engine=piper)"
