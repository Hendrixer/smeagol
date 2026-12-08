# Copy-Paste Prompt for Your Coding Agent

Clone this repo, open it in your coding agent (Claude Code, Codex, Cursor, Antigravity, etc.), and paste the prompt below!

---

> Hey! I just cloned this `smeagol-avatar` repo and want you to set up my entire OBS streaming setup with this Sméagol avatar and overlays.
>
> Please read `AGENTS.md` and `.agents/skills/obs-stream-setup/SKILL.md` first, then walk me through it step by step:
> 1. Check my prerequisites first (Node.js, latest OBS Studio, OBS WebSocket Server enabled + password, and latest Elgato Stream Deck app running if I have a Stream Deck) and tell me anything I need to install or turn on before you connect to OBS.
> 2. Ask me a few quick questions about my setup (my Twitch/YouTube channel name, whether I want Retro Pixel or Crisp Cartoon as my default avatar style, my monitor/mic/camera, my Stream Deck model if any, and whether I use Streamer.bot for alerts).
> 3. Start the local server, create all 5 OBS scenes (`Starting Soon`, `Be Right Back`, `Just Chatting`, `Game Only`, `Game + Cam`) + clean audio routing (`_Audio Sources`), wire up the avatar, overlays, and Stream Deck buttons, and set up my one-click launcher with `--enable-media-stream`.
> 4. If I later want to tweak how Sméagol looks, moves, or twitches, use `.agents/skills/customize-smeagol-avatar/SKILL.md`.

---

## Want to Customize Sméagol Later?
Just tell your agent:
> Read `.agents/skills/customize-smeagol-avatar/SKILL.md` and help me tweak Sméagol's look (for example: change his eye color, add a hat, adjust how often his eye twitches, or tweak his Gollum frown).
