#!/usr/bin/env bash
# finish.sh <project> [version-label]  -> mix + mux out/silent.mp4 (or out/silent.part_*.mp4) with audio/mix.wav into out/<name>.mp4,
# verifies audible audio and duration. With a label (e.g. v2) also copies the result to out/versions/<label>/.
set -euo pipefail
P="$(cd "${1:?usage: finish.sh <project> [label]}" && pwd)"; ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NAME=$(node -e 'try{console.log(JSON.parse(require("fs").readFileSync(process.argv[1])).name||"")}catch{}' "$P/project.json"); NAME="${NAME:-$(basename "$P")}"
"$ROOT/scripts/mix.sh" "$P"
cd "$P/out"
HAVEPARTS=0; ls silent.part_*.mp4 >/dev/null 2>&1 && HAVEPARTS=1
if [ ! -f silent.mp4 ] || { [ "$HAVEPARTS" = 1 ] && [ -n "$(find . -maxdepth 1 -name 'silent.part_*.mp4' -newer silent.mp4)" ]; }; then
  ls silent.part_*.mp4 >/dev/null 2>&1 || { echo "FINISH ERROR: no out/silent.mp4 or out/silent.part_*.mp4 (run render.mjs)"; exit 1; }
  for p in $(ls silent.part_*.mp4 | sort); do echo "file '$PWD/$p'"; done > parts.txt
  ffmpeg -v error -y -f concat -safe 0 -i parts.txt -c copy silent.mp4
fi
ffmpeg -v error -y -i silent.mp4 -i "$P/audio/mix.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$NAME.mp4"
VD=$(ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "$NAME.mp4" | head -1)
AD=$(ffprobe -v error -select_streams a:0 -show_entries stream=duration -of csv=p=0 "$NAME.mp4" | head -1)
LV=$(ffmpeg -hide_banner -i "$NAME.mp4" -af volumedetect -vn -f null - 2>&1 | grep -E "mean_volume|max_volume" | sed 's/.*\] //' | tr '\n' ' ')
MEAN=$(echo "$LV" | awk '{for(i=1;i<=NF;i++) if($i=="mean_volume:") print $(i+1)}')
OKA=$(awk -v m="${MEAN:--99}" 'BEGIN{print (m>-45)?1:0}')
OKD=$(awk -v v="$VD" -v a="$AD" 'BEGIN{d=v-a;if(d<0)d=-d;print (d<0.7)?1:0}')
[ -n "$1" ] && [ -n "${2:-}" ] && { mkdir -p "versions/$2"; cp "$NAME.mp4" "versions/$2/"; }
echo "FINISH out/$NAME.mp4 video ${VD}s audio ${AD}s, $LV audible=$OKA durationmatch=$OKD"
[ "$OKA" = 1 ] && [ "$OKD" = 1 ] || { echo "FINISH WARNING: check audio/duration"; exit 1; }
