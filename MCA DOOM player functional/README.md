# MCA DOOM 🎤💀

A desktop music player for crate diggers. Built with Electron.

## Setup

```bash
cd mca-doom
npm install
npm start
```

## Features

- **Library Scanner** — Point it at your music folders, it reads ID3 tags + album art
- **Playback** — Full transport: play/pause, next/prev, shuffle, repeat (off/all/one)
- **Album View** — Browse by album with artwork grid
- **Artist View** — Browse by artist (grid or list)
- **Playlists** — Create playlists, add tracks via right-click
- **Queue** — Play Next / Add to Queue via context menu
- **Search** — Filter tracks, albums, artists in real-time
- **Progress Seeking** — Click anywhere on the progress bar
- **Volume Control** — Slider + mute toggle
- **Keyboard Shortcuts** — Space (play/pause), Ctrl+→ (next), Ctrl+← (prev)
- **Persistent Library** — Your library and playlists save between sessions

## Supported Formats

MP3, FLAC, WAV, OGG, M4A, AAC, WMA, OPUS, AIFF, APE, WavPack

## Architecture

```
main.js      → Node.js: file scanning, metadata parsing, persistence
preload.js   → Secure bridge (contextBridge)
index.html   → Full UI + audio playback engine (Web Audio / HTML5 Audio)
```

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| Space | Play / Pause |
| Ctrl + → | Next Track |
| Ctrl + ← | Previous Track |

## License

MIT
