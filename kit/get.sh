#!/usr/bin/env bash
# Installs Retro Player straight from GitHub:
#   curl -fsSL https://raw.githubusercontent.com/Nightflare83/RetroPlayer/main/kit/get.sh | bash
# What it takes is the newest version that passed GitHub's own check (builds/latest.txt names it), never half-finished
# work. RETROPLAYER_BRANCH picks a branch instead.
set -euo pipefail
main() {
	local repo="Nightflare83/RetroPlayer" ref="" name="" v="" tmp
	if [[ -n "${RETROPLAYER_BRANCH:-}" ]]; then ref="refs/heads/$RETROPLAYER_BRANCH"; name="$RETROPLAYER_BRANCH"
	else
		read -r ref v < <(curl -fsSL --max-time 15 "https://raw.githubusercontent.com/$repo/builds/latest.txt" 2>/dev/null) || true
		if [[ "$ref" =~ ^[0-9a-f]{40}$ ]]; then name="$v"; else ref="refs/heads/main"; name="newest"; fi
	fi
	tmp="$(mktemp -d)"; trap "rm -rf '$tmp'" EXIT
	echo "Downloading Retro Player ($name) from GitHub"
	curl -fsSL "https://codeload.github.com/$repo/tar.gz/$ref" | tar -xz -C "$tmp" --strip-components 1 ||
		{ echo "error: the download did not finish. Nothing was changed. Check the internet connection and try again." >&2; exit 1; }
	bash "$tmp/kit/install.sh" "$@"
}
main "$@"
