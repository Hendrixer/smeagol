# Sméagol Overlay Pack

Cave-stone, pallid-bone and Precious-gold stream graphics that match the Sméagol avatar. Run `node server.js` (or `Launch-Smeagol-Avatar.bat`) and add these as OBS **Browser Sources**:

| Overlay | URL | OBS size |
|---|---|---|
| Starting Soon | `http://127.0.0.1:8788/overlays/starting-soon.html?name=YOURNAME&mins=5` | 1920×1080 (or 3840×2160) |
| Be Right Back | `http://127.0.0.1:8788/overlays/be-right-back.html?name=YOURNAME` | 1920×1080 (or 3840×2160) |
| Alerts | `http://127.0.0.1:8788/overlays/alerts.html` | 1920×1080, full canvas (transparent) |
| Chat | `http://127.0.0.1:8788/overlays/chat.html?channel=YOUR_TWITCH_NAME` | ~440×760 (transparent) |

All four follow the avatar's art style: `?style=pixel` or `?style=cartoon`. If you leave it off, they use whichever style the avatar last used (pixel if it never ran).

## Parameters

**Starting Soon / BRB:** `?name=` (plate hanging from the ceiling) · `?sub=` (line under the title) · `?title=` · `?mins=` (countdown; Starting Soon defaults to 5, BRB to 0 = hidden) · `?until=19:30` (counts down to a clock time, so it survives a source refresh) · `?fps=30` (half the GPU cost) · `?px=640` (pixel buffer width).

**Alerts:** `?test=follow|yt_sub|sub|gift|bits|superchat|raid|all` · `?hold=1` (freeze an alert on screen) · `?sound=0` (mute) · `?vol=0.5` · `?pos=top|left|right` · `?y=40` · `?scale=` · `?bg=1` (preview backdrop only).
Fire a live alert: `POST /api/alert` with `{"type":"sub","user":"Name","detail":"TIER 1 SUB","message":"..."}`, or open `GET /api/alert?type=raid&user=Name&detail=RAIDING%20WITH%2042%20VIEWERS`.

**Chat:** `?channel=` (anonymous Twitch read, no login) · `?fade=25` (seconds; `0` keeps messages up) · `?max=16` · `?demo=1` · `?emotes=0` · `?usercolors=1` · `?scale=2` (for a 4K canvas) · `?bg=1`.
YouTube chat arrives as `yt_chat` events from `/api/events`. Send one with `POST /api/yt_chat` `{"id","author","text","badges":[]}`.

`preview/` holds the verification collages for both styles.
