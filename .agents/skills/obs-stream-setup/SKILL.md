---
name: obs-stream-setup
description: Step-by-step runbook for setting up OBS Studio, WebSockets, audio routing, scenes, overlays, and the Sméagol live avatar on a new streamer's Windows PC.
---

# OBS Stream Setup Skill (Sméagol Avatar Kit)

Use this skill whenever a user asks you to set up their OBS scenes, audio, avatar, or overlays from this repository.

> **Scope & Priority:** Your core job is getting the **Sméagol avatar, webcam/mic tracking, OBS scenes, clean audio routing, and a one-click launcher** working smoothly. **Elgato Stream Deck** and **Streamer.bot** are 100% optional — if the user doesn't use them, skip those sections cleanly without nagging.

## Phase 1 — Manual User Checklist & Quick Questions (Do This First!)

Before automating anything in OBS, check what's already installed (`node -v`, OBS path) and give the user a clear, short checklist of anything **they** need to install or toggle manually:

1. **Manual Prerequisites (Only ask for what's missing):**
   - **Node.js 18+ LTS:** Required to run `server.js` (`https://nodejs.org/`).
   - **Latest OBS Studio (31.x / 33.x+):** Required so OBS's built-in browser engine supports MediaPipe WebGL/WASM face tracking (`https://obsproject.com/`).
   - **OBS WebSocket Server Enabled:** Ask the user to open OBS → **Tools → WebSocket Server Settings** → check **Enable WebSocket server** (port `4455`) + **Enable Authentication** → click **Show Connect Info** and paste the **Server Password** (or grant permission to read `%APPDATA%\obs-studio\plugin_config\obs-websocket\config.json`).
   - **OBS Stream Account (Manual):** Remind them to connect Twitch/YouTube in **OBS Settings → Stream** themselves (note: OBS greys out Stream/Output settings whenever Streaming, Recording, or Replay Buffer is active).
   - **CRITICAL:** Ask *"Are you currently live streaming or recording?"* — **never** restart OBS or change Output/Stream settings while live.
2. **Quick Preferences (Ask in 1 Short Message — Everything Marked Optional Can Be Skipped):**
   - **Channel / Streamer Name** (for `Starting Soon`, `Be Right Back`, and Twitch `?channel=` on `overlays/chat.html`).
   - **Default Avatar Style:** Retro Pixel (`?style=pixel`, default) or Crisp Cartoon (`?style=cartoon`).
   - **Autonomous Mind Mode:** `AUTO` (twitches anytime + moods blend gently while talking and fully when idle), `IDLE` (only when quiet/still), or `OFF` (pure tracking).
   - **Desktop / Start Menu Shortcut Preference:** Would they like a clean **Start Menu shortcut** (keeps their Desktop clean) or a Desktop shortcut?
   - **Optional — Elgato Stream Deck:** *"Do you use an Elgato Stream Deck? (If not, we'll skip it!)"* — If yes, ask them to install/update the **latest Elgato Stream Deck app** (`https://www.elgato.com/downloads`), plug it in, and keep it running.
   - **Optional — Streamer.bot:** *"Do you use Streamer.bot for live alerts / YouTube chat? (Optional — Twitch chat works without it!)"* — If not, skip Streamer.bot completely.

---

## Phase 2 — Hardware & OBS Discovery

1. Connect to OBS WebSocket using `scripts/obs.ps1`:
   ```powershell
   . .\scripts\obs.ps1
   $ws = Connect-ObsWebSocket -Password "<PASSWORD>"
   Invoke-ObsRequest -Socket $ws -RequestType "GetVersion"
   Invoke-ObsRequest -Socket $ws -RequestType "GetVideoSettings"
   Invoke-ObsRequest -Socket $ws -RequestType "GetSceneList"
   ```
2. Detect the user's **canvas resolution** (`baseWidth` × `baseHeight`, usually `1920×1080` or `3840×2160`) and scale every scene item cleanly to match it!
3. Detect their **primary monitor**, **webcam**, and **microphone** — never hardcode another machine's device IDs.

---

## Phase 3 — Start Local Server & Verify Avatar

1. Start `server.js` detached (on Windows, spawn via `Invoke-CimMethod -ClassName Win32_Process -MethodName Create` so it doesn't die when the shell exits!):
   ```powershell
   Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
     CommandLine = "node `"$PWD\server.js`""
     CurrentDirectory = "$PWD"
   }
   ```
2. Verify `http://127.0.0.1:8788/api/status` returns `{"ok":true,...}`.
3. Have the user open `http://127.0.0.1:8788/` in Chrome/Edge first to confirm their webcam & mic permissions, pick their preferred mic, dial in the **GATE** and **GAIN** sliders, and press **`R`** to recenter.

---

## Phase 4 — Configure OBS Scenes & Audio Routing

Build this clean 5-scene + nested-audio architecture via `scripts/obs.ps1`:

### 1. Audio Hygiene (Zero Echo / Clean Multi-Track)
- Disable global **Desktop Audio** (`Settings → Audio → Desktop Audio: Disabled`) so Discord/browser audio doesn't leak unconditionally.
- Create a nested scene called **`_Audio Sources`** containing:
  - `Game Audio` (`wasapi_process_output_capture` or application audio capture, unmuted)
  - `Discord Audio` (`wasapi_process_output_capture` targeting `Discord.exe`, muted by default so the user opts in)
  - `Browser / Music Audio` (`wasapi_process_output_capture` targeting `chrome.exe` / their browser, muted by default)
- Add `_Audio Sources` as a nested scene inside `Just Chatting`, `Game Only`, and `Game + Cam`.
- Set **Mic/Aux** to the user's real microphone and recommend 3 filters: **Noise Suppression (RNNoise)**, **Compressor (3:1, -18 dB)**, and **Limiter (-3 dB)**.

### 2. The 5 Core Scenes (Scale to Canvas `W × H`)
1. **`Starting Soon`**
   - Browser Source: `http://127.0.0.1:8788/overlays/starting-soon.html?name=<NAME>&mins=5` (`1920×1080`, stretched to canvas)
2. **`Be Right Back`**
   - Browser Source: `http://127.0.0.1:8788/overlays/be-right-back.html?name=<NAME>` (`1920×1080`, stretched to canvas)
3. **`Just Chatting`**
   - `_Audio Sources` (nested)
   - `Sméagol Avatar` Browser Source: `http://127.0.0.1:8788/?style=<pixel|cartoon>&bg=cave&hud=0` (centered large)
   - `Chat Overlay` Browser Source: `http://127.0.0.1:8788/overlays/chat.html?channel=<TWITCH_NAME>` (side column)
   - `Alerts Overlay` Browser Source: `http://127.0.0.1:8788/overlays/alerts.html` (upper-center, `1200×400`)
4. **`Game Only`**
   - `_Audio Sources` (nested)
   - `Display Capture (Fallback)` (`monitor_capture`, WGC) — **HDR Trap:** keep `force_sdr: false` on HDR monitors or colors will wash out!
   - `Game Capture` (`game_capture`, capture any fullscreen application) — on HDR monitors set `rgb10a2_space: "2100pq"`.
   - `Alerts Overlay` Browser Source (`http://127.0.0.1:8788/overlays/alerts.html`)
5. **`Game + Cam`**
   - `_Audio Sources` (nested)
   - `Display Capture (Fallback)` + `Game Capture`
   - `Sméagol Avatar` Browser Source: `http://127.0.0.1:8788/?style=<pixel|cartoon>&bg=clear&hud=0` (transparent, `1080×1080` scaled to lower-right corner ~28–32% of screen height)
   - `Alerts Overlay` Browser Source

---

## Phase 5 — One-Click Launcher, Start Menu Shortcut & OBS Gotchas

1. **`--enable-media-stream` Launcher + Windows Start Menu Shortcut (Keep Desktop Clean!):**
   - OBS Browser Sources CANNOT access webcam or microphone unless OBS is launched with `--enable-media-stream`.
   - Create a one-click `Launch-Smeagol-Stream.bat` in the repo root that starts `server.js` (minimized/detached if not already running on port `8788`) AND launches:
     `"C:\Program Files\obs-studio\bin\64bit\obs64.exe" --enable-media-stream`
   - **Do NOT clutter the user's Desktop** unless they explicitly asked for a Desktop icon. Instead, create a Windows Start Menu shortcut at:
     `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Smeagol OBS.lnk`
     pointing to `Launch-Smeagol-Stream.bat` (with OBS's icon `obs64.exe,0`).
   - **Windows 11 Start Menu Note (Tell the User!):** New Start Menu shortcuts don't automatically appear in the top "Pinned" grid on Windows 11. Tell the user how to find and pin it:
     - Click the **Start** button (especially helpful if they disable the Windows key for gaming!) → scroll down to **All** (or search **`Smeagol OBS`**) → right-click **`Smeagol OBS`** → **Pin to Start** or **Pin to taskbar**.
2. **Webcam Lock (`NotReadableError` / Cam Busy):**
   - Windows DirectShow only allows ONE app/source to own a webcam at a time.
   - Make sure the user does NOT have an active OBS `Video Capture Device` (`dshow_input`) or an open Chrome tab holding their webcam while OBS's `Sméagol Avatar` Browser Source is running.
   - Tip: In OBS, check **"Shutdown source when not visible"** ONLY if they don't mind a 1s reload on scene switch; better yet, reuse the **exact same** `Sméagol Avatar` Browser Source (Add Existing) across `Just Chatting` and `Game + Cam` (or keep a single shared source) so the camera never drops between scenes!
3. **Interacting with the Avatar HUD inside OBS:**
   - Right-click the `Sméagol Avatar` Browser Source → **Interact** → press **`H`** to open the HUD (even when `?hud=0` is in the URL!), select camera/mic, tune GATE/GAIN, press **`R`** to recenter, then press **`H`** again to hide.
4. **Greyed-out Stream / Output Settings:**
   - OBS locks **Settings → Stream** and **Settings → Output** while Streaming, Recording, or Replay Buffer is active. Tell the user to stop those first before editing stream keys or encoder settings.
5. **Replay Buffer (Recommended over Full Recording):**
   - Suggest enabling a 2-minute **Replay Buffer** (`Settings → Output → Replay Buffer`) so they can clip funny Sméagol moments without filling their SSD with 50 GB VODs.

---

## Phase 6 — Optional Add-Ons (Skip Anything the User Doesn't Use!)

### A. Elgato Stream Deck (Skip if User Doesn't Have One)
If the user said they don't use a Stream Deck, **skip this completely** — they can control scenes with OBS hotkeys and trigger moods/twitches/recenter from `http://127.0.0.1:8788/control`.

If the user DOES have an Elgato Stream Deck and confirmed the latest Stream Deck app is installed & running:

1. **Recommended 15-Key Layout (adapt for Mini/XL):**
   - **Row 1 (Scenes & Broadcast):** `JUST CHAT` | `GAME ONLY` | `GAME+CAM` | `STREAM` (Start/Stop) | `CLIP 2M` (Save Replay Buffer)
   - **Row 2 (Audio & Chaos):** `MIC` (Mute) | `GAME` (Mute) | `DISCORD` (Mute) | `BROWSER` (Mute) | `TWITCH!` (`POST http://127.0.0.1:8788/api/mood?set=twitch`)
   - **Row 3 (Breaks & Avatar):** `STARTING` | `BRB` | `CENTER` (`POST http://127.0.0.1:8788/api/recenter`) | `GOLLUM` (`POST http://127.0.0.1:8788/api/mood?set=gollum`) | `AUTO MIND` (`POST http://127.0.0.1:8788/api/mood?set=auto`)
2. **Two Ways to Wire It Up:**
   - **Option A (Custom Local Plugin — Best Live State Feedback):** Create a local HTML/JS plugin in `%APPDATA%\Elgato\StreamDeck\Plugins\com.local.smeagolcontrol.sdPlugin\` that connects directly to OBS WebSocket v5 (`ws://127.0.0.1:4455`) and `http://127.0.0.1:8788/api/...` with custom cave-themed 144×144 icons.
     - **CRITICAL GOTCHA:** Stream Deck's embedded Chromium/QtWebEngine disables `crypto.subtle` on `file://` origins — you **MUST** include a tiny pure-JS SHA-256 function for OBS WebSocket v5 auth!
     - Never commit the user's OBS WebSocket password into git; keep the generated plugin strictly in `%APPDATA%\Elgato\StreamDeck\Plugins\`.
     - Restart the Stream Deck app after writing the `.sdPlugin` folder so it loads cleanly.
   - **Option B (Stock Elgato OBS Plugin):** Use Elgato's official OBS Studio plugin for scenes/audio/replay buffer, and add **System → Website** (or API/hotkey) buttons for `POST /api/recenter`, `POST /api/mood?set=twitch`, and `POST /api/mood?set=gollum`.

### B. Streamer.bot Alerts Bridge (Skip if User Doesn't Use Streamer.bot)
- `server.js` automatically listens for Streamer.bot's local WebSocket server (`ws://127.0.0.1:8080/`) and forwards Twitch/YouTube alerts to `overlays/alerts.html` and YouTube chat to `overlays/chat.html`.
- If the user does **not** use Streamer.bot, **skip this completely** — `server.js` handles its absence silently, Twitch chat in `overlays/chat.html?channel=<TWITCH_NAME>` works directly with zero bot required, and they can still test `overlays/alerts.html` anytime from `http://127.0.0.1:8788/control` or wire any other alert tool to `POST http://127.0.0.1:8788/api/alert`.

---

## Phase 7 — Final Verification
- Test each scene switch via OBS WebSocket (`SetCurrentProgramScene`).
- Fire a test alert via `POST http://127.0.0.1:8788/api/alert` and confirm it animates cleanly on `Alerts Overlay`.
- Point the user to `http://127.0.0.1:8788/control` for one-click alert/mood testing, and to `assets/pfps/` and `assets/banners/` for uploading their Twitch/YouTube profile pictures and banners.
