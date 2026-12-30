-- Install Retro Player: the installer app (kit/build-installer.sh builds it). It carries the kit in
-- Contents/Resources/retroplayer and runs kit/install.sh or kit/uninstall.sh as you.
on run
	set payload to (POSIX path of (path to me)) & "Contents/Resources/retroplayer"
	set env to "export PATH=$HOME/.spicetify:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.homebrew/bin:$PATH; "
	set ver to do shell script "cat " & quoted form of (payload & "/kit/VERSION")
	set choice to button returned of (display dialog "Retro Player " & ver & ": cassette decks, portables and tuners that play Spotify." & return & return & "Unofficial: not made or supported by Spotify. It works through Spicetify, which modifies Spotify's app. Spotify's rules forbid that and allow accounts to be suspended or closed. Use at your own risk." & return & return & "Spotify closes and reopens during the install. It takes about a minute." with title "Retro Player" buttons {"Uninstall", "Cancel", "Install"} default button "Install" cancel button "Cancel")
	if choice is "Uninstall" then
		try
			do shell script env & "bash " & quoted form of (payload & "/kit/uninstall.sh") & " 2>&1"
			display dialog "Retro Player is removed, its app too. Spotify, Spicetify and your other add-ons are untouched." with title "Retro Player" buttons {"OK"} default button "OK"
		on error msg
			display dialog "The uninstall did not finish. What went wrong:" & return & return & (my tail(msg)) & return & return & "Help: github.com/Nightflare83/RetroPlayer/issues" with title "Retro Player" buttons {"OK"} default button "OK" with icon stop
		end try
		return
	end if
	set hasSpotify to do shell script "[ -d /Applications/Spotify.app ] || [ -d \"$HOME/Applications/Spotify.app\" ] && echo yes || echo no"
	if hasSpotify is "no" then
		display dialog "Retro Player lives inside Spotify, and Spotify is not on this Mac yet." & return & return & "Install Spotify from spotify.com, open it and log in once, then open this installer again." with title "Retro Player" buttons {"OK"} default button "OK" with icon caution
		return
	end if
	set extra to ""
	set hasSpicetify to do shell script env & "command -v spicetify >/dev/null 2>&1 && echo yes || echo no"
	if hasSpicetify is "no" then
		set answer to button returned of (display dialog "Retro Player needs Spicetify, a free tool that lets Spotify run add-ons. It is not on this Mac yet." & return & return & "Install it too? It comes from its makers' own page (github.com/spicetify)." with title "Retro Player" buttons {"Cancel", "Install both"} default button "Install both" cancel button "Cancel")
		set extra to " --with-spicetify"
	end if
	display notification "Installing - Spotify will close and reopen." with title "Retro Player"
	try
		do shell script env & "bash " & quoted form of (payload & "/kit/install.sh") & extra & " 2>&1"
	on error msg
		display dialog "The install did not finish. Your Spotify works as before. What went wrong:" & return & return & (my tail(msg)) & return & return & "Help: github.com/Nightflare83/RetroPlayer/issues" with title "Retro Player" buttons {"OK"} default button "OK" with icon stop
		return
	end try
	display dialog "Retro Player " & ver & " is installed." & return & return & "In Spotify, click the cassette icon in the top bar, or open the app Retro Player." & return & return & "It starts by itself when you log in, and waits out of sight." & return & return & "Gone after a Spotify update? Open this installer again and click Install." with title "Retro Player" buttons {"OK"} default button "OK"
end run

-- the last lines of a long shell output
on tail(t)
	set n to count paragraphs of t
	if n > 6 then
		set out to ""
		repeat with i from (n - 5) to n
			set out to out & paragraph i of t & return
		end repeat
		return out
	end if
	return t
end tail
