# Shared by the Retro Player kit (install.sh, uninstall.sh, the retroplayer command). Bash.

find_spotify() {
	SPOTIFY_APP=""
	for a in "/Applications/Spotify.app" "$HOME/Applications/Spotify.app"; do [[ -d "$a" ]] && SPOTIFY_APP="$a" && return 0; done
	return 1
}

find_spicetify() {
	SPICETIFY="$(command -v spicetify 2>/dev/null || true)"
	for s in "$HOME/.spicetify/spicetify" /opt/homebrew/bin/spicetify /usr/local/bin/spicetify "$HOME/.homebrew/bin/spicetify"; do
		[[ -z "$SPICETIFY" && -x "$s" ]] && SPICETIFY="$s"
	done
	[[ -n "$SPICETIFY" ]]
}

# Spicetify's lists look like:  extensions = a.js|b.js   (edited in place, keeping everything else)
list_has() {   # list_has INI key value
	perl -ne 'BEGIN{($k,$v)=splice(@ARGV,0,2)} if (/^\Q$k\E[ \t]*=[ \t]*(.*?)[ \t]*\r?$/) { for (split /\|/, $1) { s/^\s+|\s+$//g; $f=1 if $_ eq $v } } END { exit($f ? 0 : 1) }' "$2" "$3" "$1"
}
list_add() {   # list_add INI key value
	if grep -Eq "^$2[[:space:]]*=" "$1"; then
		perl -i -pe 'BEGIN{($k,$v)=splice(@ARGV,0,2)} if (/^(\Q$k\E[ \t]*=[ \t]*)(.*?)[ \t]*(\r?)$/) { my ($h,$l,$cr)=($1,$2,$3); my @a=grep {length} map { my $x=$_; $x=~s/^\s+|\s+$//g; $x } split /\|/, $l; push @a,$v unless grep {$_ eq $v} @a; $_=$h.join("|",@a).$cr."\n"; }' "$2" "$3" "$1"
	elif [[ -n "${SPICETIFY:-}" ]]; then
		"$SPICETIFY" config "$2" "$3" >/dev/null
	fi
}
list_remove() {   # list_remove INI key value
	perl -i -pe 'BEGIN{($k,$v)=splice(@ARGV,0,2)} if (/^(\Q$k\E[ \t]*=[ \t]*)(.*?)[ \t]*(\r?)$/) { my ($h,$l,$cr)=($1,$2,$3); my @a=grep {length && $_ ne $v} map { my $x=$_; $x=~s/^\s+|\s+$//g; $x } split /\|/, $l; $_=$h.join("|",@a).$cr."\n"; }' "$2" "$3" "$1"
}

quit_spotify() {
	osascript -e 'quit app "Spotify"' >/dev/null 2>&1 || true
	for _ in {1..40}; do pgrep -x Spotify >/dev/null || return 0; sleep 0.5; done
}
open_spotify() { sleep 1; open -a "${SPOTIFY_APP:-Spotify}" 2>/dev/null || true; }

# Apply Spicetify with Spotify closed, then reopen it. After a Spotify update Spicetify's saved copy of
# Spotify is out of date and plain "apply" fails: it is saved again ("backup apply"), or, if an old copy is
# in the way, restored first ("restore backup apply").
spice_apply() {
	find_spotify || true
	find_spicetify || { echo "Spicetify was not found"; return 1; }
	quit_spotify
	if "$SPICETIFY" apply -n; then open_spotify; return 0; fi
	echo "Spotify has changed since Spicetify last saved it (usually a Spotify update): saving it again"
	if "$SPICETIFY" backup apply -n; then open_spotify; return 0; fi
	if "$SPICETIFY" restore backup apply -n; then open_spotify; return 0; fi
	open_spotify
	return 1
}
