#!/bin/sh
# Record the 2-player demo video: Player 1 hosts, Player 2 joins, one find each, then Player 1
# double-taps an empty tile and both players get the game-over ad.
#
# Needs uv (to run shot-scraper) and ffmpeg. Both players connect through the public PeerJS
# server, so it needs an internet connection. Writes zoodoku-divorce-ad.mp4 (or the path given)
# in the repo root; video files are gitignored.
#
#   video/record.sh [output.mp4]
set -e
cd "$(dirname "$0")/.."
out=${1:-zoodoku-divorce-ad.mp4}

uvx shot-scraper install >/dev/null   # headless Chromium for shot-scraper (no-op once installed)
uvx shot-scraper video video/storyboard.yml --mp4 --log-console --timeout 120000 2>&1 | grep -E '^(T |Scene|Video|MP4)' || true
test -s video/raw.mp4

# drop the first 0.8s, where the Settings card flashes before Player 1 opens "Race a friend"
ffmpeg -v error -y -ss 0.8 -i video/raw.mp4 -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart -an "$out"
rm -f video/raw.webm video/raw.mp4
echo "Wrote $out"
