# Copy-Paste Prompt for Your Coding Agent

Clone this repo, open it in your coding agent (Claude Code, Codex, Cursor, Antigravity, etc.), and paste the prompt below!

---

> Hey! I just cloned this `smeagol-avatar` repo and want you to set up my OBS streaming setup with this Sméagol avatar, tracking, and scenes.
>
> Please read `AGENTS.md` and `.agents/skills/obs-stream-setup/SKILL.md` first, then walk me through it step by step:
> 1. Tell me clearly what I need to install or turn on manually first (Node.js 18+, latest OBS Studio, OBS WebSocket Server enabled + password, etc.) before you connect to OBS.
> 2. Ask me a few quick questions about my setup (my channel name, Retro Pixel vs Crisp Cartoon default, my monitor/mic/camera, whether I want a clean Start Menu shortcut, and whether I use optional extras like an Elgato Stream Deck or Streamer.bot — skip any optional extras I don't use!).
> 3. Start the local server, create all 5 OBS scenes (`Starting Soon`, `Be Right Back`, `Just Chatting`, `Game Only`, `Game + Cam`) + clean audio routing (`_Audio Sources`), wire up the avatar & overlays, and create my one-click launcher + Start Menu shortcut with `--enable-media-stream`.
> 4. If I later want to tweak how Sméagol looks, moves, or twitches, use `.agents/skills/customize-smeagol-avatar/SKILL.md`.

---

## Want to Customize Sméagol Later?
Just tell your agent:
> Read `.agents/skills/customize-smeagol-avatar/SKILL.md` and help me tweak Sméagol's look (for example: change his eye color, add a hat, adjust how often his eye twitches, or tweak his Gollum frown).
