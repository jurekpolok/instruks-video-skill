#!/usr/bin/env bash
# mix.sh <project>  -> audio/mix.wav : voice (audio/vo.wav) only, loudnorm -14 LUFS, 48 kHz stereo (no music).
set -euo pipefail
P="$(cd "${1:?usage: mix.sh <project>}" && pwd)"
[ -f "$P/audio/vo.wav" ] || { echo "MIX ERROR: audio/vo.wav missing (run voice.py)"; exit 1; }
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$P/audio/vo.wav")
ffmpeg -v error -y -i "$P/audio/vo.wav" -af "loudnorm=I=-14:TP=-1.5:LRA=9" -ar 48000 -ac 2 "$P/audio/mix.wav"
echo "MIX voice only, ${D}s"
