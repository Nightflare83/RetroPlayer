# Retro Player

Spotify on the Mac, played by a machine: four hi-fi makers that never existed, each with a cassette deck, a large
set, a small portable and a slim strip. The keys travel, the tape winds, the needles swing. It is a window of its own, exactly the
player's shape, any size, above your other windows.

![The four decks: Ozaki, Vectonic, Lohr and Technix](docs/players.jpg)

## Before you start

> **Unofficial.** Not made, endorsed or supported by Spotify. It works through Spicetify, which modifies Spotify's app;
> Spotify's User Guidelines forbid that and allow accounts to be suspended or closed. Some features use Spotify addresses
> not meant for outside software and may stop working. Use at your own risk. All machine and tape brands shown are fictional.

You need:
- a Mac with macOS 13 or newer, Apple or Intel chip, and about 400 MB of room
- Spotify from [spotify.com/download](https://www.spotify.com/download), opened once and logged in. Some keys (choosing any song, for one) need Premium
- [Spicetify](https://spicetify.app), a free tool that lets Spotify run add-ons. If it is missing, the installer offers to get it

It is free of charge.

## Install

1. Download [Install Retro Player.zip](https://github.com/Nightflare83/RetroPlayer/raw/builds/Install%20Retro%20Player.zip) and open it.
2. Open **Install Retro Player**. macOS will say that it can't check who made it, because the installer isn't signed with a
   paid Apple certificate. Click **Done**, then open **System Settings > Privacy & Security**, scroll down and click **Open Anyway**.
3. Click **Install**. Spotify closes and reopens. It takes about a minute.

Rather use Terminal? This does the same:

```
curl -fsSL https://raw.githubusercontent.com/Nightflare83/RetroPlayer/main/kit/get.sh | bash
```

## Using it

- Open it with the cassette icon at the top of Spotify, or like any app: **Retro Player**, in Launchpad or Spotlight.
- It works like the real thing: play, stop, wind (hold the key), eject to choose another tape (your playlists).
- **S**, **M** and **L** are three different machines of the same maker. **–** shrinks it to a slim strip, **✕** puts it away; Spotify plays on.
- **•••** opens the settings: maker, colour, tape, sounds, 3D, size.
- It starts by itself when you log in and waits out of sight. To stop that: System Settings > General > Login Items.

## Gone after a Spotify update?

Spotify updates throw add-ons out. Open **Terminal** and paste:

```
~/.local/bin/retroplayer apply
```

If it says that Spotify is newer than Spicetify knows, your Spotify works as before; try again in a few days.
For a new version of Retro Player: `~/.local/bin/retroplayer update`

## Removing it

Open **Install Retro Player** again and click **Uninstall**, or paste `~/.local/bin/retroplayer uninstall`.
The player, its app and its settings on disk go; Spotify, Spicetify and your other add-ons stay.

## Privacy

Retro Player has no account, no statistics and no server of its own. It talks to Spotify, through your own Spotify login, and to
GitHub when you install, update or check its status. On your Mac it keeps your settings, a small technical log, and copies of album
covers and player pictures, which can show song titles. Uninstalling removes the app's files.

## Help

[Open an issue](https://github.com/Nightflare83/RetroPlayer/issues) and paste what `~/.local/bin/retroplayer report` prints. It holds no names and no songs.

Whose work it stands on (Electron, the fonts): [THIRD_PARTY.txt](THIRD_PARTY.txt). How it is built: [docs/inside.md](docs/inside.md).
