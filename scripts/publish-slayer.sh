#!/usr/bin/env bash
# Put the app on slayer.studio/words-edge: build it for that folder and copy the build into the
# Slayer site's public/words-edge, where its own build picks it up as static files.
#
#   bash scripts/publish-slayer.sh [path to the slayer-site repo]
#
# The path defaults to where the site lives in ~/Documents/Work (or $SLAYER_SITE). Nothing is
# committed or pushed: review the change in the Slayer repo, commit it there, and ship it from there.
set -euo pipefail
cd "$(dirname "$0")/.."

site="${1:-${SLAYER_SITE:-$HOME/Documents/Work/Slayer.studio/Digital/26_10_Website/1_Design/slayer-site}}"
[ -d "$site/public" ] || { echo "publish-slayer: no Slayer site at $site" >&2; exit 1; }

out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
echo "publish-slayer: building for /words-edge/"
WE_BASE=/words-edge/ npx vite build --outDir "$out" --emptyOutDir >/dev/null

[ -f "$out/index.html" ] || { echo "publish-slayer: the build wrote no index.html" >&2; exit 1; }
mkdir -p "$site/public/words-edge"
rsync -a --delete "$out"/ "$site/public/words-edge"/

sha="$(git rev-parse --short HEAD)$([ -z "$(git status --porcelain)" ] || echo '+changes')"
echo "$sha" > "$site/public/words-edge/VERSION"
echo "publish-slayer: $sha is in $site/public/words-edge ($(du -sh "$site/public/words-edge" | cut -f1))"
