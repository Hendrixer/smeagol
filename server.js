// Zero-dependency local HTTP server for Sméagol Stream Avatar & Overlays
// Run: node server.js (serves http://127.0.0.1:8788 by default)
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = parseInt(process.env.PORT || '8788', 10);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.mjs':  'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.svg':  'image/svg+xml',
  '.wasm': 'application/wasm'
};

const sseClients = new Set();
let sbConnected = false;

function broadcastSSE(eventName, obj) {
  const dataStr = JSON.stringify(obj);
  for (const client of sseClients) {
    try { client.write(`event: ${eventName}\ndata: ${dataStr}\n\n`); } catch (_) { sseClients.delete(client); }
  }
}

// ── Optional Streamer.bot WebSocket Bridge (ws://127.0.0.1:8080/) ──────────
function mapStreamerBotEvent(src, type, d) {
  if (!d) return;
  if (src === 'Twitch') {
    if (type === 'Follow') {
      broadcastSSE('alert', { type: 'follow', user: d.user_name || d.userName || 'VIEWER', detail: 'NEW TWITCH FOLLOWER' });
    } else if (type === 'Sub') {
      const tier = d.sub_tier ? `TIER ${String(d.sub_tier).replace(/000$/, '')}` : 'SUBSCRIBER';
      broadcastSSE('alert', { type: 'sub', user: d.user?.name || d.userName || 'VIEWER', detail: `NEW ${tier} SUB`, message: d.message?.message || d.rawInput || '' });
    } else if (type === 'ReSub') {
      const m = d.cumulativeMonths || d.months || 1;
      broadcastSSE('alert', { type: 'sub', user: d.user?.name || d.userName || 'VIEWER', detail: `RESUB · ${m} MONTHS`, message: d.message?.message || d.rawInput || '' });
    } else if (type === 'GiftSub') {
      const gifter = d.user?.name || d.userName || 'ANONYMOUS';
      const rec = d.recipient?.name || d.recipientUserName || 'A VIEWER';
      broadcastSSE('alert', { type: 'gift', user: gifter, detail: `GIFTED A SUB TO ${rec}` });
    } else if (type === 'GiftBomb') {
      const cnt = d.gifts || d.total || 1;
      broadcastSSE('alert', { type: 'gift', user: d.user?.name || d.userName || 'ANONYMOUS', detail: `GIFTED ${cnt} SUBSCRIPTIONS` });
    } else if (type === 'Cheer') {
      const bits = d.bits || d.message?.bits || 0;
      broadcastSSE('alert', { type: 'bits', user: d.user?.name || d.userName || 'VIEWER', detail: `${bits} BITS`, message: d.message?.message || '' });
    } else if (type === 'Raid') {
      const viewers = d.viewers || 1;
      broadcastSSE('alert', { type: 'raid', user: d.from_broadcaster_user_name || d.userName || 'RAIDER', detail: `RAIDING WITH ${viewers} VIEWERS` });
    }
  }
  if (src === 'YouTube') {
    if (type === 'NewSubscriber') {
      broadcastSSE('alert', { type: 'yt_sub', user: d.user?.name || d.username || 'VIEWER', detail: 'NEW YOUTUBE SUBSCRIBER' });
    } else if (type === 'NewSponsor' || type === 'MemberMileStone') {
      broadcastSSE('alert', { type: 'sub', user: d.user?.name || d.username || 'VIEWER', detail: `YT ${d.levelName || 'MEMBER'}`, message: d.message || '' });
    } else if (type === 'MembershipGift') {
      broadcastSSE('alert', { type: 'gift', user: d.user?.name || d.username || 'VIEWER', detail: `GIFTED ${d.count || 1} YT MEMBERSHIPS` });
    } else if (type === 'SuperChat' || type === 'SuperSticker') {
      broadcastSSE('alert', { type: 'superchat', user: d.user?.name || d.username || 'VIEWER', detail: `${d.amount || ''} SUPER CHAT`.trim(), message: d.message || '' });
    } else if (type === 'Message') {
      const badges = [];
      if (d.user?.isOwner) badges.push('broadcaster');
      if (d.user?.isModerator) badges.push('moderator');
      if (d.user?.isSponsor) badges.push('subscriber');
      broadcastSSE('yt_chat', {
        id: d.eventId || d.id || String(Date.now()),
        author: d.user?.name || d.username || 'YouTube',
        text: d.message || '',
        badges
      });
    }
  }
}

function connectStreamerBot() {
  if (typeof WebSocket === 'undefined') return;
  let ws;
  try { ws = new WebSocket('ws://127.0.0.1:8080/'); } catch (_) { setTimeout(connectStreamerBot, 8000); return; }
  ws.addEventListener('open', () => {
    sbConnected = true;
    try {
      ws.send(JSON.stringify({
        request: 'Subscribe', id: 'smeagol-bridge',
        events: {
          Twitch: ['Follow', 'Sub', 'ReSub', 'GiftSub', 'GiftBomb', 'Cheer', 'Raid'],
          YouTube: ['Message', 'SuperChat', 'SuperSticker', 'NewSponsor', 'MemberMileStone', 'MembershipGift', 'NewSubscriber']
        }
      }));
    } catch (_) {}
  });
  ws.addEventListener('message', (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg && msg.event && msg.data) mapStreamerBotEvent(msg.event.source, msg.event.type, msg.data);
    } catch (_) {}
  });
  ws.addEventListener('close', () => { sbConnected = false; setTimeout(connectStreamerBot, 6000); });
  ws.addEventListener('error', () => { try { ws.close(); } catch (_) {} });
}
connectStreamerBot();

const CONTROL_HTML = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Sméagol Stream Control</title>
<style>
  body{background:#080c09;color:#d8d5c2;font-family:'Cascadia Mono','Consolas',monospace;padding:32px;line-height:1.65;max-width:760px}
  h1{color:#e8b84b;font-size:20px;letter-spacing:.12em;margin:0 0 18px}
  .card{background:#0d130f;border:1px solid #223026;padding:16px 20px;margin:14px 0}
  .dim{color:#8b9684;font-size:12px;margin-top:6px}
  a{color:#7ec8e3;text-decoration:none;border-bottom:1px solid #2c4a55}
  a:hover{color:#e8b84b;border-color:#e8b84b}
  button{background:#162019;color:#d8d5c2;border:1px solid #324638;padding:6px 11px;margin:6px 6px 0 0;font-family:inherit;font-size:12px;cursor:pointer}
  button:hover{border-color:#e8b84b;color:#e8b84b}
  code{background:#121b15;padding:2px 6px;color:#e8b84b;font-size:12px}
</style></head><body>
<h1>SMÉAGOL // STREAM CONTROL &amp; OVERLAYS</h1>
<div class="card">
  <strong>Live Avatar</strong><br>
  <a href="/?style=pixel">Retro Pixel (Interactive)</a> &nbsp;|&nbsp;
  <a href="/?style=cartoon">Crisp Cartoon (Interactive)</a> &nbsp;|&nbsp;
  <a href="/?demo=1">Demo Mode (Mouse Track)</a>
  <div class="dim">OBS Browser Source URL: <code>http://127.0.0.1:${PORT}/?style=pixel&amp;hud=0</code></div>
  <div>
    <button onclick="post('/api/recenter')">Recenter</button>
    <button onclick="post('/api/mood?set=twitch')">Crazy Eye Twitch</button>
    <button onclick="post('/api/mood?set=smeagol')">Sméagol</button>
    <button onclick="post('/api/mood?set=gollum')">Gollum Frown</button>
    <button onclick="post('/api/mood?set=paranoid')">Paranoid</button>
    <button onclick="post('/api/mood?set=precious')">Precious</button>
    <button onclick="post('/api/mood?set=auto')">Auto Mind</button>
  </div>
</div>
<div class="card">
  <strong>Scene Overlays</strong><br>
  <a href="/overlays/starting-soon.html">Starting Soon</a> &nbsp;|&nbsp;
  <a href="/overlays/be-right-back.html">Be Right Back</a> &nbsp;|&nbsp;
  <a href="/overlays/alerts.html">Alerts Overlay</a> &nbsp;|&nbsp;
  <a href="/overlays/chat.html?demo=1">Chat Overlay (Demo)</a>
</div>
<div class="card">
  <strong>Test Stream Alerts</strong><br>
  <button onclick="alertTest('follow','FRODO_B','NEW TWITCH FOLLOWER')">Test Follow</button>
  <button onclick="alertTest('sub','GANDALF_GRAY','TIER 1 SUB · MONTH 3','My precious stream!')">Test Sub</button>
  <button onclick="alertTest('gift','BILBO_B','GIFTED 5 SUBS')">Test Gift</button>
  <button onclick="alertTest('bits','SAMWISE','500 BITS','Boil em mash em stick em in a stew')">Test Bits</button>
  <button onclick="alertTest('raid','ARAGORN','RAIDING WITH 42 VIEWERS')">Test Raid</button>
  <div class="dim">Streamer.bot POST endpoint: <code>http://127.0.0.1:${PORT}/api/alert</code> &nbsp;|&nbsp; OBS Alerts URL: <code>http://127.0.0.1:${PORT}/overlays/alerts.html</code></div>
</div>
<script>
function post(u){ fetch(u,{method:'POST'}); }
function alertTest(type,user,detail,message){
  fetch('/api/alert',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type,user,detail,message})});
}
</script>
</body></html>`;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  const urlObj = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const pathname = urlObj.pathname;

  if (pathname === '/control') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(CONTROL_HTML);
  }

  if (pathname === '/api/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, sseClients: sseClients.size, streamerBot: sbConnected }));
  }

  if (pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    });
    res.write(': connected\n\n');
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  if (pathname === '/api/recenter' && req.method === 'POST') {
    broadcastSSE('recenter', { ts: Date.now() });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true }));
  }

  if (pathname === '/api/mood' && req.method === 'POST') {
    const mood = urlObj.searchParams.get('set') || 'twitch';
    broadcastSSE('mood', { mood, ts: Date.now() });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, mood }));
  }

  if (pathname === '/api/gain' && req.method === 'POST') {
    const delta = parseFloat(urlObj.searchParams.get('delta') || '0');
    broadcastSSE('gain', { delta, ts: Date.now() });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, delta }));
  }

  if (pathname === '/api/alert' && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 65536) req.destroy(); });
    req.on('end', () => {
      try {
        const obj = JSON.parse(body || '{}');
        broadcastSSE('alert', obj);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }));
      }
    });
    return;
  }

  // Overlay pack extras (POST /api/alert is handled above):
  //   GET  /api/alert?type=&user=&detail=&message=   → SSE `alert`   (handy for Stream Deck / browser tests)
  //   POST /api/yt_chat { id, author, text, badges[] } or GET ?author=&text=   → SSE `yt_chat` (chat.html)
  if ((pathname === '/api/alert' && req.method === 'GET') || pathname === '/api/yt_chat') {
    const eventName = pathname === '/api/alert' ? 'alert' : 'yt_chat';
    const finish = (payload) => {
      broadcastSSE(eventName, payload);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, clients: sseClients.size }));
    };
    if (req.method === 'GET') {
      const p = Object.fromEntries(urlObj.searchParams);
      return finish(eventName === 'alert' ? { type: p.type || 'follow', user: p.user || 'VIEWER', detail: p.detail || '', message: p.message || '' }
                                          : { id: String(Date.now()), author: p.author || 'YouTube', text: p.text || '', badges: [] });
    }
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 16384) req.destroy(); });
    req.on('end', () => {
      let payload = {};
      try { payload = JSON.parse(body || '{}'); } catch (_) { res.writeHead(400); return res.end('Bad JSON'); }
      finish(payload);
    });
    return;
  }

  let rel = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(ROOT, rel));
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); return res.end('Forbidden'); }

  fs.stat(filePath, (err, stat) => {
    if (err) { res.writeHead(404); return res.end('Not Found'); }
    const target = stat.isDirectory() ? path.join(filePath, 'index.html') : filePath;
    fs.readFile(target, (err2, data) => {
      if (err2) { res.writeHead(404); return res.end('Not Found'); }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Sméagol Stream Avatar running at http://127.0.0.1:${PORT}`);
  console.log(`  Control Panel:         http://127.0.0.1:${PORT}/control`);
  console.log(`  OBS Avatar (Pixel):    http://127.0.0.1:${PORT}/?style=pixel&hud=0`);
  console.log(`  OBS Avatar (Cartoon):  http://127.0.0.1:${PORT}/?style=cartoon&hud=0`);
  console.log(`  OBS Alerts:            http://127.0.0.1:${PORT}/overlays/alerts.html`);
});
