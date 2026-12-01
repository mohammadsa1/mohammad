#!/usr/bin/env bash
# Render the reel: frames (Playwright) + SFX (numpy) -> ai_google_slides_reel.mp4
set -euo pipefail
cd "$(dirname "$0")"
W=${WORK:-./_build}; mkdir -p "$W/frames"
export NODE_PATH=${NODE_PATH:-$(npm root -g)}
node render.js --cues "$W/cues.json"
N=906; J=${JOBS:-4}
for i in $(seq 0 $((J-1))); do node render.js "$W/frames" $((i*N/J)) $(((i+1)*N/J)) & done; wait
python3 sfx.py "$W/cues.json" "$W/sfx_raw.wav"
ffmpeg -loglevel error -y -i "$W/sfx_raw.wav" -af "loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 "$W/sfx.wav"
ffmpeg -loglevel error -y -framerate 30 -i "$W/frames/%05d.png" -i "$W/sfx.wav" \
  -map 0:v -map 1:a -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -profile:v high \
  -c:a aac -b:a 256k -t 30.2 -movflags +faststart ai_google_slides_reel.mp4
echo "done: ai_google_slides_reel.mp4"
