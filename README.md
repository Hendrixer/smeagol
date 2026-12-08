# Sméagol / Gollum Stream Avatar

A zero-dependency, browser-based live webcam + microphone tracked **Sméagol / Gollum** VTuber / stream avatar for OBS Studio, with both **Retro Pixel** (crisp, not overly blocky) and **Hand-Drawn Cartoon** modes plus an autonomous **Sméagol ↔ Gollum split-personality engine** (random crazy eye twitches, frowns, paranoid glances, and manic stares that blend naturally with live face tracking).

## What's Included
- **Live Tracked Avatar (`index.html`):** Retro Pixel + Crisp Cartoon modes with MediaPipe webcam tracking, voice-filtered mic mouth tracking, and autonomous Sméagol ↔ Gollum eye twitches & frowns.
- **Matching OBS Overlays (`overlays/`):** `starting-soon.html`, `be-right-back.html`, `alerts.html`, and `chat.html` (all support `?style=pixel|cartoon`).
- **Profile Pictures & Channel Banners (`assets/`):** 3 circular-crop-ready `1024×1024` PFPs (`assets/pfps/`) + YouTube banner, Twitch profile banner, and Twitch offline screen (`assets/banners/`).
- **Turnkey Coding Agent Setup (`AGENT_SETUP_PROMPT.md` + `.agents/skills/`):** Open this repo in any coding agent (Claude Code, Codex, Cursor, Antigravity, etc.) and paste the prompt in [`AGENT_SETUP_PROMPT.md`](AGENT_SETUP_PROMPT.md) to automatically wire up OBS scenes, audio routing, and a clean Start Menu launcher — with optional Stream Deck & Streamer.bot support if you use them.

## Features
- **Live Face Tracking (MediaPipe FaceLandmarker):** Head yaw, pitch, roll, 2.5D parallax ears/nose/cheeks, eye gaze, independent left/right blinks, brow movement, and spring-physics wispy hair.
- **Voice-Reactive Mouth (Web Audio API):** 180 Hz – 3.4 kHz voice bandpass filter with live **Noise Gate** and **Gain** sliders so keyboard clicks and fan hum don't trigger his mouth.
- **Dual Art Styles (Live Toggle):**
  - **Retro Pixel (`P` / `?style=pixel`):** Crisp high-bit retro pixelation (`192px` default, adjustable) so every eye glint, crooked tooth, and pointed ear stays unmistakably Sméagol.
  - **Crisp Cartoon (`P` / `?style=cartoon`):** High-DPI hand-illustrated cel-shaded vector look with bold ink outlines.
- **Autonomous "Split Personality" Mind (`AUTO` / `IDLE` / `OFF`):**
  - **Random Crazy Eye Twitches:** Additive asymmetrical eyelid spasms & pupil darts that fire unpredictably without interrupting your face tracking.
  - **Mood Shifts:** Smoothly drifts between **Sméagol** (meek, huge watery eyes), **Gollum** (deep V-brow frown & snarl), **Paranoid** (side-eye squint), and **Precious** (wide manic stare + pinpoint pupils).

## Quick Start

### 1. Run Locally
Requires [Node.js](https://nodejs.org/) (v18+). No `npm install` needed — zero dependencies!

- **Windows:** Double-click `Launch-Smeagol-Avatar.bat`
- **Terminal:**
  ```bash
  node server.js
  ```
Open `http://127.0.0.1:8788/` in Chrome/Edge to test your webcam, mic, and settings.

### 2. Add to OBS Studio
> **Important:** Launch OBS with `--enable-media-stream` in your OBS shortcut target (e.g. `"C:\Program Files\obs-studio\bin\64bit\obs64.exe" --enable-media-stream`) so OBS Browser Sources can access your webcam & microphone.

1. Add a **Browser Source** in OBS.
2. Set **URL** to one of:
   - Retro Pixel (transparent, no HUD): `http://127.0.0.1:8788/?style=pixel&hud=0`
   - Crisp Cartoon (transparent, no HUD): `http://127.0.0.1:8788/?style=cartoon&hud=0`
3. Set Width/Height to `1080 × 1080` (or `1280 × 1280`) and check **Refresh browser when scene becomes active** (optional).
4. To tweak camera/mic/gate/style inside OBS, right-click the Browser Source → **Interact** → press **`H`** to open the HUD, then press **`H`** again to hide it.

## Hotkeys & URL Parameters

| Key | Action |
|---|---|
| `H` | Show / Hide HUD |
| `P` | Toggle **Retro Pixel** / **Crisp Cartoon** |
| `R` | Recenter head tracking |
| `M` | Mirror camera |
| `B` | Toggle Transparent / Cave background |
| `V` | Toggle Microphone on/off |
| `T` | Trigger crazy eye twitch on cue |
| `1` / `2` / `3` / `4` | Force mood: Sméagol / Gollum Frown / Paranoid / Precious |
| `Space` | Hold to talk (in Demo mode) |

**URL Params:**
- `?style=pixel` or `?style=cartoon`
- `?px=192` (pixel resolution in Retro Pixel mode, e.g. `160`, `192`, `240`)
- `?mind=auto` | `idle` | `off`
- `?hud=0` (hide HUD for OBS)
- `?bg=clear` | `cave`
- `?demo=1` (mouse-track demo mode without webcam)
- `?gate=-42&gain=2.0` (mic noise gate dB & gain multiplier)
