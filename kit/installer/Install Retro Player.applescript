-- Install Retro Player: the installer app (kit/build-installer.sh builds it). It carries the kit in
-- Contents/Resources/retroplayer and runs kit/install.sh or kit/uninstall.sh as you.
on run
	set payload to (POSIX path of (path to me)) & "Contents/Resources/retroplayer"
	set env to "export PATH=$HOME/.spicetify:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.homebrew/bin:$PATH; "
	set ver to do shell script "cat " & quoted form of (payload & "/kit/VERSION")
	set choice to button returned of (display dialog "Retro Player " & ver & " - a cassette deck, Walkman and tuner that play Spotify." & return & return & "Install puts Retro Player into Spotify. Spotify closes and reopens during the install, which takes about half a minute." with title "Retro Player" buttons {"Uninstall", "Cancel", "Install"} default button "Install" cancel button "Cancel")
	if choice is "Uninstall" then
		try
			do shell script env & "bash " & quoted form of (payload & "/kit/uninstall.sh") & " 2>&1"
			display dialog "Retro Player is removed from Spotify. Your other Spicetify extensions are untouched." with title "Retro Player" buttons {"OK"} default button "OK"
		on error msg
			display dialog "The uninstall did not finish:" & return & return & (my tail(msg)) with title "Retro Player" buttons {"OK"} default button "OK" with icon stop
		end try
		return
	end if
	set hasSpotify to do shell script "[ -d /Applications/Spotify.app ] || [ -d \"$HOME/Applications/Spotify.app\" ] && echo yes || echo no"
	if hasSpotify is "no" then
		display dialog "Retro Player lives inside Spotify, and Spotify is not on this Mac yet." & return & return & "Install Spotify from spotify.com, open it and log in once, then open this installer again." with title "Retro Player" buttons {"OK"} default button "OK" with icon caution
		return
	end if
	set hasSpicetify to do shell script env & "command -v spicetify >/dev/null 2>&1 && echo yes || echo no"
	if hasSpicetify is "no" then
		display dialog "Retro Player needs Spicetify, which lets Spotify run extensions." & return & return & "Install it by pasting this into Terminal, then open this installer again:" & return & return & "curl -fsSL https://raw.githubusercontent.com/spicetify/cli/main/install.sh | sh" with title "Retro Player" buttons {"OK"} default button "OK" with icon caution
		return
	end if
	display notification "Installing - Spotify will close and reopen." with title "Retro Player"
	try
		do shell script env & "bash " & quoted form of (payload & "/kit/install.sh") & " 2>&1"
	on error msg
		display dialog "The install did not finish:" & return & return & (my tail(msg)) with title "Retro Player" buttons {"OK"} default button "OK" with icon stop
		return
	end try
	display dialog "Retro Player " & ver & " is installed." & return & return & "In Spotify, click the cassette icon in the top bar to open it." & return & return & "In Terminal, \"retroplayer\" shows what else it can do: update, apply after a Spotify update, revert to version 2, uninstall." with title "Retro Player" buttons {"OK"} default button "OK"
end run

-- the last lines of a long shell output
on tail(t)
	set n to count paragraphs of t
	if n > 12 then
		set out to ""
		repeat with i from (n - 11) to n
			set out to out & paragraph i of t & return
		end repeat
		return out
	end if
	return t
end tail
