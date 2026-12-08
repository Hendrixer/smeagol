---
name: customize-smeagol-avatar
description: Technical guide for coding agents to safely modify the Sméagol / Gollum avatar's appearance, proportions, colors, accessories, pixelation, moods, and autonomous twitches in index.html.
---

# Customizing the Sméagol Avatar (`index.html`)

The entire Sméagol avatar is a single self-contained file: `index.html`.
Both **Retro Pixel** and **Crisp Cartoon** modes share the exact same 2.5D layered vector renderer (`drawScene`), so any visual change you make automatically updates **both** styles!

## 1. Architecture Map of `index.html`

Use these exact landmarks to jump straight to what you want to change:

| Section | Key Symbols | What It Controls |
|---|---|---|
| **Config & URL Params** | `opt`, `MOOD_NAMES` | Defaults (`style`, `px`, `mind`, `bg`, `mirror`, `fps`, `pose`, `mood`, `settle`). |
| **Color Palette** | `PAL`, `SKG`, `QPAL` | Skin tones (cave-pallid olive/grey), eye iris blues, bruised bags, yellowed teeth, ink outline color, and the retro pixel quantizer palette (`QPAL`). |
| **3D/2.5D Head Surface Mesh** | `PROF`, `polarSeg`, `SM_*`, `headPath` | Stacked elliptical head cross-sections (`PROF.A` = crown → temple → cheekbone → sunken cheek → chin) traced as a continuous surface mesh with eye/brow wrapping. |
| **Springs & Drivers** | `SP`, `TKS`, `updateDrivers` | Head yaw/pitch/roll spring stiffness, MediaPipe blendshape smoothing, recenter neutral calibration (`nbs`). |
| **Idle Detector** | `IDLE`, `updateIdle` | Estimates `IDLE.v` (`0..1`) from low voice energy & low head movement over ~2.5s. |
| **Mood State Machine** | `MOOD_CFG`, `MD`, `PAR` | Timing (`4–9s` holds), blend speeds, and per-mood expression targets for `smeagol`, `gollum`, `paranoid`, and `precious`. |
| **Crazy Eye Twitch** | `TW`, `updateTwitch` | Random 3.5–10s one-eye micro-spasms (2–4 rapid pulses), additive on top of live blinks/gaze. |
| **Expression Composer** | `compose` | Combines live tracking base + `mood × blend` + additive eye twitch into final render state `F`. |
| **Secondary Motion** | `HAIR`, `EARS` | 9 greasy spring-physics hair strands + drooping ear-tip flop physics. |
| **Layered Renderer** | `drawScene`, `drawBody`, `drawEar`, `drawHair`, `drawHead`, `drawSocket`, `drawEye`, `drawBrow`, `drawMouth`, `drawNose`, `drawCave` | Back-to-front painter's order for the entire character. |
| **Pixelation Pass** | `render` (offscreen `px` canvas + `QPAL` quantizer + 1px ink outline) | Renders `drawScene` into an offscreen buffer (`opt.px`, default `192`), applies subtle palette quantization & clean alpha-thresholded 1px dark outline, then blits nearest-neighbor with zero edge fringe. |
| **Live Tracking & Mic** | `startCamera`, `detect`, `startMic`, `readMic` | MediaPipe FaceLandmarker (`0.10.21`), 4s camera auto-retry, 180 Hz–3.4 kHz voice bandpass, GATE/GAIN sliders. |

---

## 2. Common Customization Recipes

### A. Changing Colors (Skin, Eyes, Teeth, Lighting)
- Edit `PAL` and `SKG` near line 185.
- **Important:** `QPAL` (the retro pixel quantizer palette right below `SKG`) is built from `PAL` and `SKG` — if you add a brand-new accent color (e.g., a red beanie, purple glow, or green eyes), **add its RGB values to `QPAL`** so Retro Pixel mode doesn't snap your new color to olive-grey!

### B. Adjusting Proportions (Head, Ears, Eyes, Cheekbones, Chin)
- **Head shape:** Edit `PROF.A` (each entry defines height `y`, horizontal radius `rx`, front/back depth `rz`).
  - **CRITICAL INVARIANT:** Keep the upper-skull → temple → cheekbone width tapering smoothly (never dip sharply inward at temple height `y ≈ 0.10`, or you will create a pinched notch). Keep the gaunt hollow *below* the cheekbones!
- **Eyes:** Edit eye placement/size in `drawEye` / `drawSocket`. Because `headPath()` automatically wraps the skull silhouette around the live eye & brow bounds, changing eye size will stay cleanly inside the head as long as you keep the eye geometry helper in sync with `headPath`.
- **Ears & Hair:** Edit `drawEar` (shape/droop) and the hair strand definitions (`HAIR` / `drawHair`).

### C. Adding Hats, Glasses, Scarves, or Props
- Draw them inside `drawScene(g, L, t)` in the right Z-layer:
  - Behind head (hood/cape/back rim): right after `drawBody`, before `drawHead`.
  - On face (glasses, scar, ring necklace): after `drawNose` / `drawMouth`.
  - On top of crown (hat, crown, headphones): after `drawHair(g, true)` so it sits cleanly over the skull and tracks head `yaw`/`pitch`/`roll` via the same projection helper (`P3` / `pt`).
- Remember to add any new prop colors to `QPAL` so Retro Pixel mode renders them vibrantly!

### D. Tuning Autonomous Twitches & Moods
- **Mood personality:** Edit `MOOD_CFG` (`smeagol`, `gollum`, `paranoid`, `precious`) to adjust pupil size, brow furrow, eye widen/squint, frown/sneer strength, or pitch hunch.
- **Twitch frequency & intensity:** Edit the min/max interval (`rand(3.5, 10)`) and pulse strength in the `crazy eye twitch` section.
- **Idle vs. Active blend:** In `compose()`, `AUTO` mode currently blends moods at `0.55` when active and `1.0` when idle. Lower `0.55` (e.g. `0.30`) if the user wants moods subtler while talking, or raise it for more chaos.

---

## 3. Mandatory Visual Verification Workflow (No Webcam Needed!)

Whenever you change the art, proportions, or expressions, **verify visually in headless Edge** using the built-in preview URL params:

- `?demo=1` — skips webcam
- `?hud=0` — hides HUD
- `?style=pixel` or `?style=cartoon`
- `?bg=cave` or `?bg=clear`
- `?mood=smeagol|gollum|paranoid|precious` — jumps straight to full mood
- `?pose=yaw,pitch,roll` — freezes head angle in degrees (e.g. `?pose=25,0,-12`)
- `?talk=1` — opens mouth for speech/teeth check
- `?twitch=1` — forces eye twitch
- `?settle=2` — advances springs 2 seconds before the first frame so headless screenshots show settled hair/ears/pose!

Example PowerShell headless Edge capture (with `node server.js` running on `8788`):
```powershell
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" `
  --headless=new --disable-gpu --window-size=800,800 --virtual-time-budget=3000 `
  --screenshot="$env:TEMP\smeagol_check.png" `
  "http://127.0.0.1:8788/?demo=1&hud=0&bg=cave&style=cartoon&mood=paranoid&pose=25,0,-12&settle=2"
```

Always check at least:
1. Straight-on `smeagol` in **both** `pixel` and `cartoon` modes
2. `paranoid` + `gollum` + `precious&talk=1`
3. Head turns (`pose=25,0,-12` and `pose=-25,0,12`) to verify zero temple pinching, zero eye clipping, and clean transparent edges in `?bg=clear`.
