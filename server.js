// Zero-dependency local HTTP server for Sméagol Stream Avatar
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
function broadcastSSE(eventName, obj) {
  const dataStr = JSON.stringify(obj);
  for (const client of sseClients) {
    try { client.write(`event: ${eventName}\ndata: ${dataStr}\n\n`); } catch (_) { sseClients.delete(client); }
  }
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  const urlObj = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const pathname = urlObj.pathname;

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
  console.log(`  OBS Overlay (Pixel):   http://127.0.0.1:${PORT}/?style=pixel&hud=0`);
  console.log(`  OBS Overlay (Cartoon): http://127.0.0.1:${PORT}/?style=cartoon&hud=0`);
  console.log(`  Demo Mode:             http://127.0.0.1:${PORT}/?demo=1`);
});
