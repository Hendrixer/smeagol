# Sméagol Stream Avatar — Agent Instructions

This repository is a complete, zero-dependency streaming kit:
- **Live webcam + mic tracked Sméagol / Gollum avatar** (`index.html`, Retro Pixel + Crisp Cartoon modes, autonomous split-personality eye twitches & frowns)
- **Matching cave-themed OBS overlays** (`overlays/starting-soon.html`, `overlays/be-right-back.html`, `overlays/alerts.html`, `overlays/chat.html`)
- **Profile pictures & channel banners** (`assets/pfps/`, `assets/banners/`)
- **Local HTTP + SSE + Streamer.bot bridge server** (`server.js`, port `8788`)
- **OBS WebSocket v5 helper** (`scripts/obs.ps1`)

## Skills (Read Before Acting)
Always load the matching skill before starting work:
1. **Setting up OBS scenes, audio routing, hardware, and overlays for the user:**
   Read `.agents/skills/obs-stream-setup/SKILL.md`
2. **Customizing how Sméagol looks, moves, twitches, or changes moods:**
   Read `.agents/skills/customize-smeagol-avatar/SKILL.md`

## Core Guardrails
- **NEVER restart, close, or modify OBS while the user is actively streaming or recording.** Ask first if unsure.
- **Ask the user to complete manual prerequisites** before trying to automate OBS: installing/updating OBS Studio, installing Node.js 18+, enabling OBS WebSocket Server (`Tools → WebSocket Server Settings`), and sharing the WebSocket password (or granting permission to read it locally).
- **Never commit personal secrets** (OBS WebSocket passwords, Twitch stream keys, YouTube stream keys) into git.
- **Verify visually** whenever editing `index.html` or `overlays/*.html` (use headless Edge/Chrome screenshots in `?demo=1` mode — see `.agents/skills/customize-smeagol-avatar/SKILL.md`).
