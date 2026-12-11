#!/usr/bin/env bash
# Cuts the silent homepage preview loop from the demo track (needs ffmpeg).
# The track is 150 BPM (Essentia); 9.6 s = 6 bars starting on a beat, so the loop repeats in time.
set -euo pipefail

SRC=public/audio/alex-morgan-future-bass-drop.mp3
OUT=public/audio/preview-loop.mp3
START=153.7
DURATION=9.6

ffmpeg -v error -y -ss "$START" -t "$DURATION" -i "$SRC" -ac 2 -ar 44100 -c:a libmp3lame -b:a 96k "$OUT"
echo "$OUT: $(du -k "$OUT" | cut -f1) KB"
