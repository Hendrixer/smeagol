---
name: obs-stream-setup
description: Step-by-step runbook for setting up OBS Studio, WebSockets, audio routing, scenes, overlays, and the Sméagol live avatar on a new streamer's Windows PC.
---

# OBS Stream Setup Skill (Sméagol Avatar Kit)

Use this skill whenever a user asks you to set up their OBS scenes, audio, avatar, or overlays from this repository.

## Phase 1 — Interactive Pre-Flight Checklist (Ask the User First!)

Before running OBS automation, check what's installed and ask the user to complete any missing prerequisites:

1. **Check Node.js (`node -v`):**
   - Must be **Node.js 18+** (built-in `WebSocket` is used for the optional Streamer.bot bridge). If missing, ask the user to install Node.js LTS from `https://nodejs.org/`.
2. **Check OBS Studio version:**
   - Ask the user to make sure they are running the **latest OBS Studio** (31.x / 33.x+ from `https://obsproject.com/`). Older OBS builds have outdated CEF browser engines that break MediaPipe WebGL/WASM tracking.
   - **CRITICAL:** Ask *"Are you currently live streaming or recording?"* — **never** restart OBS or change Output/Stream settings while live.
3. **Enable OBS WebSocket Server (Ask User to Do This in OBS):**
   Tell the user:
   > In OBS Studio, go to **Tools → WebSocket Server Settings**:
   > 1. Check **Enable WebSocket server** (default port `4455`).
   > 2. Check **Enable Authentication** (recommended).
   > 3. Click **Show Connect Info** and paste the **Server Password** here (or tell me it's okay for me to read `%APPDATA%\obs-studio\plugin_config\obs-websocket\config.json` directly).
4. **Check Elgato Stream Deck (if the user has one):**
   - Ask the user if they have a **Stream Deck** (and which size: Mini 6-key, MK.2 15-key, XL 32-key, or Plus).
   - If yes, ask them to **install/update to the latest Elgato Stream Deck app** (`https://www.elgato.com/downloads`), plug in their Stream Deck, and **make sure the Stream Deck app is running** before wiring up buttons.
5. **Quick Preferences (Ask in 1 Short Message):**
   - **Channel / Streamer Name** (for `Starting Soon`, `Be Right Back`, and `?channel=` on `overlays/chat.html`).
   - **Preferred Avatar Style:** Retro Pixel (`?style=pixel`, default) or Crisp Cartoon (`?style=cartoon`).
   - **Preferred Mind Mode:** `AUTO` (subtle twitches/moods anytime + full when idle), `IDLE` (only when quiet/still), or `OFF` (pure tracking).
   - **Alerts Source:** Do they use **Streamer.bot** (already bridged on `ws://127.0.0.1:8080/`), or just Twitch/YouTube built-in chat for now?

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

## Phase 5 — CRITICAL OBS Gotchas (Avoid These Traps!)

1. **`--enable-media-stream` is REQUIRED:**
   - OBS Browser Sources CANNOT access webcam or microphone unless OBS is launched with `--enable-media-stream`.
   - Create a convenient launcher `.bat` / Start Menu shortcut that starts `server.js` AND launches:
     `"C:\Program Files\obs-studio\bin\64bit\obs64.exe" --enable-media-stream`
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

## Phase 6 — Elgato Stream Deck Setup (Optional)

If the user has an Elgato Stream Deck and confirmed the latest Stream Deck app is installed & running:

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

---

## Phase 7 — Final Verification
- Test each scene switch via OBS WebSocket (`SetCurrentProgramScene`).
- Fire a test alert via `POST http://127.0.0.1:8788/api/alert` and confirm it animates cleanly on `Alerts Overlay`.
- Point the user to `http://127.0.0.1:8788/control` for one-click alert/mood testing, and to `assets/pfps/` and `assets/banners/` for uploading their Twitch/YouTube profile pictures and banners.
