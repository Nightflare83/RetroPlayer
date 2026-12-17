#!/usr/bin/env bash
# Installs Retro Player straight from GitHub:
#   curl -fsSL https://raw.githubusercontent.com/Nightflare83/RetroPlayer/main/kit/get.sh | bash
# RETROPLAYER_BRANCH picks another branch.
set -euo pipefail
BRANCH="${RETROPLAYER_BRANCH:-main}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
echo "Downloading Retro Player ($BRANCH) from GitHub"
curl -fsSL "https://codeload.github.com/Nightflare83/RetroPlayer/tar.gz/refs/heads/$BRANCH" | tar -xz -C "$TMP" --strip-components 1
bash "$TMP/kit/install.sh" "$@"
