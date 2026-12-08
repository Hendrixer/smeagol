/*
  CAVE SCENE ENGINE · shared by starting-soon.html and be-right-back.html
  Misty-mountain cave rendered on three stacked canvases inside a 1920×1080 "stage":
    #bg  static   stone wall, hollow / recesses, stalactites, stalagmites   (drawn once per resize)
    #fx  dynamic  glow, Sméagol eyes or the Precious ring, drips, pool reflections, ripples, motes
    #fg  static   foreground rocks + vignette
  PIXEL mode renders every layer into a small buffer (default 640×360) that CSS upscales with
  image-rendering:pixelated (crisp high-bit look, almost free on the GPU). CARTOON mode renders at
  native device resolution (crisp vector at 1080p and 4K).
  Static geometry is generated from a seeded RNG, so every resize / reload looks identical.
*/
(function () {
  'use strict';
  const SW = 1920, SH = 1080, TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  function mulberry(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function polyPath(c, pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); }
  function smoothPath(c, pts) {
    const n = pts.length; c.beginPath();
    const p0 = pts[n - 1], p1 = pts[0]; c.moveTo((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    c.closePath();
  }

  function CaveScene(o) {
    const stage = o.stage;
    const PIXEL = !!o.pixel;
    const MODE = o.mode === 'brb' ? 'brb' : 'soon';
    const FPS = clamp(Number(o.fps) || 60, 10, 144);
    const POOL = 905;                                   // waterline (stage px)
    const bg = document.getElementById('bg'), fx = document.getElementById('fx'), fg = document.getElementById('fg');
    const bx = bg.getContext('2d'), x = fx.getContext('2d'), gx = fg.getContext('2d');
    const R = mulberry(o.seed || 20031217);
    const rnd = (a, b) => a + (b - a) * R();
    const lr = (a, b) => a + (b - a) * Math.random();     // live (non-deterministic) randomness
    if (PIXEL) document.documentElement.classList.add('pixel');

    // ── static geometry (stage coordinates) ───────────────────────────────
    const EX = 960, EY = 300;                            // Sméagol's eyes (soon)
    const RING = { x: 960, y: 779 };                     // the Precious (brb)
    const RECESS = { x: 352, y: 468 };                   // distant tunnel with tiny eyes (brb)
    const TONES = ['#1a251d', '#121a14', '#1f2b22', '#0e140f', '#223026', '#162019'];

    const blobs = [];
    for (let i = 0; i < 170; i++) {
      const cx = rnd(-40, SW + 40), cy = rnd(-20, POOL), rx = rnd(28, 130), ry = rx * rnd(0.35, 0.75), n = 6 + ((R() * 4) | 0);
      const pts = []; for (let j = 0; j < n; j++) { const a = (j / n) * TAU + rnd(-0.25, 0.25), r = 1 + rnd(-0.3, 0.3); pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]); }
      blobs.push({ pts, tone: TONES[(R() * TONES.length) | 0], a: rnd(0.18, 0.48) });
    }
    const cracks = [];
    for (let i = 0; i < 22; i++) {
      let px = rnd(-120, SW), py = rnd(90, POOL - 30); const pts = [[px, py]];
      const n = 5 + ((R() * 6) | 0); for (let j = 0; j < n; j++) { px += rnd(26, 90); py += rnd(-14, 14); pts.push([px, py]); }
      cracks.push(pts);
    }
    function blobPts(cx, cy, rx, ry, n, jit) {
      const pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, r = 1 + rnd(-jit, jit); pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r * (Math.sin(a) > 0 ? 0.86 : 1)]); }
      return pts;
    }
    const hollow = MODE === 'soon' ? blobPts(EX, EY + 6, 345, 182, 28, 0.1) : null;
    const hollowCore = MODE === 'soon' ? blobPts(EX, EY + 4, 270, 128, 22, 0.08) : null;
    const recess = MODE === 'brb' ? blobPts(RECESS.x, RECESS.y, 118, 82, 20, 0.14) : null;
    const recess2 = MODE === 'brb' ? blobPts(1588, 430, 74, 54, 16, 0.16) : null;

    function wallPts(side) {
      const pts = [[side < 0 ? -10 : SW + 10, -10]];
      for (let y = 0; y <= SH + 60; y += 54) {
        const base = 120 + 70 * Math.sin(y * 0.009 + (side < 0 ? 0.6 : 2.2)) + (y > 700 ? (y - 700) * 0.35 : 0);
        const w = base + rnd(-26, 26);
        pts.push([side < 0 ? w : SW - w, y]);
      }
      pts.push([side < 0 ? -10 : SW + 10, SH + 60]);
      return pts;
    }
    const wallL = wallPts(-1), wallR = wallPts(1);

    const ceiling = [[-10, -10]]; for (let xx = 0; xx <= SW + 40; xx += 40) ceiling.push([xx, 26 + rnd(0, 46)]); ceiling.push([SW + 10, -10]);

    function makeSpikes(n, front) {
      const out = [];
      for (let i = 0; i < n; i++) {
        const sx = front ? lerp(-30, SW + 30, (i + rnd(0.1, 0.9)) / n) : rnd(-20, SW + 20);
        const ef = Math.abs(sx - SW / 2) / (SW / 2);
        let len = front ? rnd(40, 105) + Math.pow(ef, 1.6) * rnd(90, 290) : rnd(30, 130) + ef * rnd(0, 90);
        if (MODE === 'soon' && Math.abs(sx - EX) < 360) len = Math.min(len, front ? 120 : 95);
        if (MODE === 'brb' && Math.abs(sx - SW / 2) < 520) len = Math.min(len, front ? 150 : 110);
        const w = (front ? rnd(44, 112) : rnd(22, 62)) * (0.75 + ef * 0.5);
        out.push({ x: sx, y0: rnd(10, 44), w, len, bend: rnd(-0.18, 0.18) * w, front, drip: R() < 0.45 });
      }
      return out;
    }
    const spikesBack = makeSpikes(40, false), spikesFront = makeSpikes(19, true);
    const tips = spikesFront.concat(spikesBack.filter(s => s.len > 70)).map(s => ({ x: s.x + s.bend, y: s.y0 + s.len }))
      .filter(t => t.x > 260 && t.x < SW - 260);

    const mites = [];
    for (let i = 0; i < 18; i++) {
      const mx = rnd(0, SW); if (Math.abs(mx - SW / 2) < (MODE === 'brb' ? 300 : 280)) continue;
      const ef = Math.abs(mx - SW / 2) / (SW / 2);
      mites.push({ x: mx, w: rnd(46, 130), h: rnd(26, 90) + ef * rnd(30, 150), bend: rnd(-12, 12) });
    }
    const shore = [[-10, POOL]]; for (let xx = 0; xx <= SW + 30; xx += 30) shore.push([xx, POOL - rnd(4, 26)]); shore.push([SW + 10, POOL]);
    const pedestal = MODE === 'brb' ? [[828, POOL], [842, 872], [868, 846], [910, 836], [1010, 834], [1056, 846], [1082, 874], [1094, POOL]] : null;

    const fgL = [[-10, SH + 10], [-10, 806], [70, 842], [150, 900], [230, 952], [330, 1010], [420, 1048], [470, SH + 10]];
    const fgR = [[SW + 10, SH + 10], [SW + 10, 780], [1840, 820], [1760, 890], [1680, 950], [1590, 1012], [1500, 1052], [1440, SH + 10]];
    const fgSpikes = [{ x: 60, w: 210, len: 330, bend: 30 }, { x: 210, w: 120, len: 210, bend: -10 }, { x: 1860, w: 230, len: 360, bend: -34 }, { x: 1712, w: 110, len: 190, bend: 8 }];

    const shimmer = [];
    for (let i = 0; i < 46; i++) shimmer.push({ x: Math.random() * SW, y: POOL + 10 + Math.random() * (SH - POOL - 14), len: lr(18, 90), sp: lr(0.4, 1.4), ph: lr(0, TAU), vx: lr(-6, 6) });

    // ── canvas sizing / stage fit ─────────────────────────────────────────
    let k = 1, cw = SW, ch = SH, eyeC = null, eyeX = null;
    const EW = 660, EH = 360;                           // eye layer box (stage px)
    function fit() {
      const s = Math.min(innerWidth / SW, innerHeight / SH);
      stage.style.transform = `translate(${Math.round((innerWidth - SW * s) / 2)}px, ${Math.round((innerHeight - SH * s) / 2)}px) scale(${s})`;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (PIXEL) { cw = clamp(Number(o.px) || 640, 320, 1280); ch = Math.round(cw * SH / SW); }
      else { cw = Math.max(320, Math.round(SW * s * dpr)); ch = Math.round(cw * SH / SW); }
      k = cw / SW;
      for (const c of [bg, fx, fg]) { c.width = cw; c.height = ch; }
      if (MODE === 'soon') { eyeC = document.createElement('canvas'); eyeC.width = Math.ceil(EW * k); eyeC.height = Math.ceil(EH * k); eyeX = eyeC.getContext('2d'); }
      renderBg(); renderFg(); makeSprites();
    }
    const lw = px => Math.max(px, 1 / k);              // never thinner than one device pixel

    // ── static: background ────────────────────────────────────────────────
    function spike(c, s, dark, mid, lit, up) {
      const dir = up ? -1 : 1, y0 = up ? POOL + 4 : s.y0, tipY = y0 + dir * (up ? s.h : s.len), tipX = s.x + s.bend;
      const half = s.w / 2;
      c.beginPath();
      c.moveTo(s.x - half, y0);
      c.quadraticCurveTo(s.x - half * 0.38 + s.bend * 0.4, lerp(y0, tipY, 0.62), tipX, tipY);
      c.quadraticCurveTo(s.x + half * 0.38 + s.bend * 0.4, lerp(y0, tipY, 0.62), s.x + half, y0);
      c.closePath();
      const litLeft = s.x > SW / 2;                     // light comes from the centre of the cave
      const g = c.createLinearGradient(s.x - half, 0, s.x + half, 0);
      g.addColorStop(0, litLeft ? lit : dark); g.addColorStop(0.5, mid); g.addColorStop(1, litLeft ? dark : lit);
      c.fillStyle = g; c.fill();
      c.strokeStyle = 'rgba(3,5,4,.55)'; c.lineWidth = lw(2); c.stroke();
    }
    function renderBg() {
      const c = bx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch); c.setTransform(k, 0, 0, k, 0, 0);
      let g = c.createLinearGradient(0, 0, 0, SH);
      g.addColorStop(0, '#090e0a'); g.addColorStop(0.42, '#121b15'); g.addColorStop(0.78, '#0e1510'); g.addColorStop(1, '#080c09');
      c.fillStyle = g; c.fillRect(0, 0, SW, SH);
      g = c.createRadialGradient(SW / 2, 470, 40, SW / 2, 470, 980);
      g.addColorStop(0, MODE === 'soon' ? 'rgba(52,78,72,.42)' : 'rgba(78,74,48,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, SW, SH);
      for (const b of blobs) { polyPath(c, b.pts); c.globalAlpha = b.a; c.fillStyle = b.tone; c.fill(); }
      c.globalAlpha = 1;
      for (const b of blobs) if (b.a > 0.4) { c.beginPath(); c.moveTo(b.pts[0][0], b.pts[0][1]); for (let i = 1; i < b.pts.length / 2; i++) c.lineTo(b.pts[i][0], b.pts[i][1]); c.strokeStyle = 'rgba(216,213,194,.035)'; c.lineWidth = lw(2); c.stroke(); }
      for (const p of cracks) {
        c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
        c.strokeStyle = 'rgba(0,0,0,.42)'; c.lineWidth = lw(2.4); c.stroke();
        c.save(); c.translate(0, 2.5); c.strokeStyle = 'rgba(216,213,194,.04)'; c.lineWidth = lw(1.2); c.stroke(); c.restore();
      }
      if (MODE === 'soon') {
        // the hollow Sméagol peers out of: nested shadow rings read as depth (stepped bands in pixel mode)
        for (let i = 0; i < 6; i++) {
          const sc = 1.22 - i * 0.09;
          c.save(); c.translate(EX, EY + 6); c.scale(sc, sc * (1 + i * 0.02)); c.translate(-EX, -(EY + 6));
          smoothPath(c, hollow); c.fillStyle = `rgba(0,1,0,${0.11 + i * 0.04})`; c.fill(); c.restore();
        }
        g = c.createRadialGradient(EX, EY, 20, EX, EY + 6, 300);
        g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.beginPath(); c.ellipse(EX, EY + 6, 330, 190, 0, 0, TAU); c.fill();
        // ledge under the hollow, lit from the eyes above
        c.beginPath(); c.moveTo(EX - 300, EY + 168); c.quadraticCurveTo(EX, EY + 222, EX + 310, EY + 162);
        c.strokeStyle = 'rgba(126,200,227,.07)'; c.lineWidth = lw(6); c.stroke();
        c.beginPath(); c.moveTo(EX - 220, EY + 186); c.quadraticCurveTo(EX, EY + 226, EX + 230, EY + 182);
        c.strokeStyle = 'rgba(188,232,247,.08)'; c.lineWidth = lw(2); c.stroke();
      } else {
        for (const [pts, cx, cy, r] of [[recess, RECESS.x, RECESS.y, 120], [recess2, 1588, 430, 76]]) {
          for (let i = 0; i < 6; i++) {
            const sc = 1.3 - i * 0.1;
            c.save(); c.translate(cx, cy); c.scale(sc, sc); c.translate(-cx, -cy);
            smoothPath(c, pts); c.fillStyle = `rgba(0,1,0,${0.12 + i * 0.06})`; c.fill(); c.restore();
          }
          g = c.createRadialGradient(cx, cy, 4, cx, cy, r);
          g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
          c.beginPath(); c.moveTo(cx - r * 0.85, cy + r * 0.62); c.quadraticCurveTo(cx, cy + r * 0.9, cx + r * 0.85, cy + r * 0.58);
          c.strokeStyle = 'rgba(232,184,75,.06)'; c.lineWidth = lw(3); c.stroke();
        }
      }
      // side walls
      for (const [pts, side] of [[wallL, -1], [wallR, 1]]) {
        polyPath(c, pts);
        g = side < 0 ? c.createLinearGradient(0, 0, 360, 0) : c.createLinearGradient(SW, 0, SW - 360, 0);
        g.addColorStop(0, '#030504'); g.addColorStop(1, '#0c130e');
        c.fillStyle = g; c.fill();
        c.beginPath(); pts.slice(1, -1).forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
        c.strokeStyle = MODE === 'soon' ? 'rgba(126,200,227,.06)' : 'rgba(232,184,75,.05)'; c.lineWidth = lw(3); c.stroke();
      }
      // ceiling + stalactites
      polyPath(c, ceiling); c.fillStyle = '#060a07'; c.fill();
      for (const s of spikesBack) spike(c, s, '#090e0a', '#111a14', '#1b261e', false);
      for (const s of spikesFront) spike(c, s, '#0a0f0b', '#172119', '#2a3a2f', false);
      for (const s of spikesFront.concat(spikesBack)) if (s.drip && s.len > 60) {
        c.beginPath(); c.ellipse(s.x + s.bend, s.y0 + s.len + 3, 2.6, 4, 0, 0, TAU);
        c.fillStyle = 'rgba(188,232,247,.42)'; c.fill();
      }
      // shore, stalagmites, pedestal
      polyPath(c, shore); c.fillStyle = '#0a100c'; c.fill();
      for (const s of mites) spike(c, s, '#080d09', '#131c16', '#223026', true);
      if (pedestal) {
        polyPath(c, pedestal);
        g = c.createLinearGradient(0, 834, 0, POOL); g.addColorStop(0, '#2b3a2f'); g.addColorStop(0.2, '#18221b'); g.addColorStop(1, '#0a0f0b');
        c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(3,5,4,.7)'; c.lineWidth = lw(2.5); c.stroke();
        c.beginPath(); c.moveTo(872, 846); c.lineTo(910, 838); c.lineTo(1010, 836); c.lineTo(1052, 846);
        c.strokeStyle = 'rgba(255,217,120,.22)'; c.lineWidth = lw(2); c.stroke();
      }
      c.fillStyle = '#05090a'; c.fillRect(0, POOL, SW, SH - POOL);
    }

    // ── static: foreground + vignette ─────────────────────────────────────
    function renderFg() {
      const c = gx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch); c.setTransform(k, 0, 0, k, 0, 0);
      for (const s of fgSpikes) {
        const half = s.w / 2; c.beginPath(); c.moveTo(s.x - half, -10);
        c.quadraticCurveTo(s.x - half * 0.35 + s.bend * 0.4, s.len * 0.62, s.x + s.bend, s.len);
        c.quadraticCurveTo(s.x + half * 0.35 + s.bend * 0.4, s.len * 0.62, s.x + half, -10); c.closePath();
        c.fillStyle = '#030504'; c.fill(); c.strokeStyle = 'rgba(154,163,146,.06)'; c.lineWidth = lw(2); c.stroke();
      }
      for (const pts of [fgL, fgR]) {
        polyPath(c, pts); c.fillStyle = '#030504'; c.fill();
        c.beginPath(); pts.slice(1, -1).forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
        c.strokeStyle = 'rgba(154,163,146,.09)'; c.lineWidth = lw(2.5); c.stroke();
      }
      const g = c.createRadialGradient(SW / 2, SH * 0.48, 420, SW / 2, SH * 0.5, 1240);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.72)');
      c.fillStyle = g; c.fillRect(0, 0, SW, SH);
    }

    // soft glow dot sprite (cartoon motes)
    let dotIce = null, dotWarm = null;
    function makeSprites() {
      const mk = (r, g, b) => { const s = document.createElement('canvas'); s.width = s.height = 32; const c = s.getContext('2d');
        const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(0.25, `rgba(${r},${g},${b},.55)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        c.fillStyle = gr; c.fillRect(0, 0, 32, 32); return s; };
      dotIce = mk(200, 232, 236); dotWarm = mk(255, 196, 112);
    }

    // ── dynamic state ─────────────────────────────────────────────────────
    const motes = [];
    const NM = clamp(Number(o.motes) || (MODE === 'brb' ? 84 : 72), 0, 300);
    for (let i = 0; i < NM; i++) motes.push(newMote(true));
    function newMote(anywhere) {
      const warm = MODE === 'brb' ? Math.random() < 0.62 : Math.random() < 0.08;
      const z = Math.random();
      return { x: Math.random() * SW, y: anywhere ? Math.random() * SH : SH + 10, z, warm,
        vy: -(4 + z * 16) * (warm && MODE === 'brb' ? 1.25 : 1), sway: lr(6, 30), sf: lr(0.15, 0.6), ph: lr(0, TAU),
        r: 0.8 + z * 2.4, a: lr(0.25, 0.85), tw: lr(0.6, 2.2) };
    }
    const drops = [], ripples = [], splash = [];
    let nextDrip = 1.5;
    const eye = { blink: 0, gx: 0, gy: 0, tgx: 0, tgy: 0, pupil: 1, tPupil: 1, sqL: 0, sqR: 0, brow: 0, tBrow: 0, hx: 0, hy: 0, thx: 0, thy: 0, wide: 0, tWide: 0 };
    let blinkT = -9, nextBlink = 1.4, pendingDouble = false, act = null, nextAct = 3.2;
    const fish = { on: false, t0: 0, x: 0, dir: 1 }; let nextFish = 5;
    const peek = { on: false, t0: 0, dur: 5.2 }; let nextPeek = 9;
    let glintT = -9, nextGlint = 1.2;

    function updateEyes(t, dt) {
      if (t >= nextBlink) { blinkT = t; if (!pendingDouble && Math.random() < 0.22) { pendingDouble = true; nextBlink = t + 0.3; } else { pendingDouble = false; nextBlink = t + lr(2.2, 5.8); } }
      const bp = (t - blinkT) / 0.22;
      eye.blink = bp < 0 || bp > 1 ? 0 : bp < 0.35 ? smooth(bp / 0.35) : bp < 0.5 ? 1 : 1 - smooth((bp - 0.5) / 0.5);
      let sqL = 0, sqR = 0;
      eye.thx = 0; eye.thy = 0; eye.tBrow = 0; eye.tPupil = 1; eye.tWide = 0;
      let tgx = Math.sin(t * 0.37) * 0.12, tgy = Math.sin(t * 0.23 + 1) * 0.06;
      if (!act && t >= nextAct) {
        const r = Math.random();
        act = { type: r < 0.36 ? 'paranoid' : r < 0.6 ? 'dart' : r < 0.82 ? 'twitch' : 'stare', t0: t, side: Math.random() < 0.5 ? -1 : 1,
          darts: [[lr(-1, 1), lr(-0.6, 0.6)], [lr(-1, 1), lr(-0.6, 0.6)], [lr(-1, 1), lr(-0.6, 0.6)]] };
        act.dur = { paranoid: 2.7, dart: 1.5, twitch: 0.95, stare: 1.9 }[act.type];
      }
      if (act) {
        const u = t - act.t0, s = act.side;
        if (act.type === 'paranoid') {
          if (u < 1.0) { tgx = -0.95 * s; tgy = 0.12; eye.thx = -16 * s; sqL = sqR = 0.22; eye.tBrow = 0.55; }
          else if (u < 1.9) { tgx = 0.95 * s; tgy = 0.1; eye.thx = 16 * s; sqL = sqR = 0.3; eye.tBrow = 0.7; }
          else { tgx = 0; eye.thx = 0; }
        } else if (act.type === 'dart') {
          const d = act.darts[Math.min(2, Math.floor(u / 0.42))]; tgx = d[0]; tgy = d[1]; eye.thx = d[0] * 6;
        } else if (act.type === 'twitch') {
          const env = Math.exp(-u * 3.2), spas = Math.abs(Math.sin(u * 38)) * env;
          if (s < 0) sqL = 0.62 * spas; else sqR = 0.62 * spas;
          eye.tBrow = 0.9 * env; eye.thx = lr(-2.5, 2.5) * env; eye.thy = lr(-1.5, 1.5) * env; tgx = s * 0.18;
        } else if (act.type === 'stare') {
          eye.tPupil = 0.52; eye.tWide = 1; eye.tBrow = -0.6; tgy = -0.08; tgx = 0;
        }
        if (u >= act.dur) { act = null; nextAct = t + lr(2.2, 5.5); }
      }
      eye.tgx = tgx; eye.tgy = tgy;
      const f = n => 1 - Math.exp(-dt * n);
      eye.gx += (eye.tgx - eye.gx) * f(16); eye.gy += (eye.tgy - eye.gy) * f(16);
      eye.hx += (eye.thx - eye.hx) * f(7); eye.hy += (eye.thy - eye.hy) * f(7);
      eye.brow += (eye.tBrow - eye.brow) * f(9); eye.pupil += (eye.tPupil - eye.pupil) * f(6);
      eye.wide += (eye.tWide - eye.wide) * f(8);
      eye.sqL += (sqL - eye.sqL) * f(30); eye.sqR += (sqR - eye.sqR) * f(30);
    }

    function drawEye(c, cx, cy, rx, ry, side, st) {
      c.save(); c.translate(cx, cy); c.rotate(side * 0.1);
      let g = c.createRadialGradient(0, 4, rx * 0.8, 0, 4, rx * 1.45);
      g.addColorStop(0, 'rgba(0,1,0,.9)'); g.addColorStop(1, 'rgba(0,1,0,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(0, 4, rx * 1.45, ry * 1.45, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU);
      c.save(); c.clip();
      g = c.createRadialGradient(-rx * 0.2, -ry * 0.25, rx * 0.08, 0, 0, rx * 1.05);
      g.addColorStop(0, '#eef9fc'); g.addColorStop(0.55, '#bde2ef'); g.addColorStop(1, '#5d93a8');
      c.fillStyle = g; c.fillRect(-rx, -ry, rx * 2, ry * 2);
      const ir = ry * 0.64, ix = st.gx * rx * 0.36, iy = st.gy * ry * 0.3 + ry * 0.05;
      g = c.createRadialGradient(ix, iy, ir * 0.12, ix, iy, ir);
      g.addColorStop(0, '#d8f3fb'); g.addColorStop(0.42, '#7ec8e3'); g.addColorStop(0.84, '#3b84a2'); g.addColorStop(1, '#173f50');
      c.beginPath(); c.arc(ix, iy, ir, 0, TAU); c.fillStyle = g; c.fill();
      c.beginPath(); c.arc(ix + st.gx * ir * 0.08, iy, ir * 0.34 * st.pupil, 0, TAU); c.fillStyle = '#030505'; c.fill();
      c.fillStyle = 'rgba(255,255,255,.96)'; c.beginPath(); c.arc(ix - ir * 0.38, iy - ir * 0.4, ir * 0.21, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(ix + ir * 0.34, iy + ir * 0.36, ir * 0.09, 0, TAU); c.fill();
      g = c.createLinearGradient(0, -ry, 0, -ry * 0.15); g.addColorStop(0, 'rgba(6,16,20,.6)'); g.addColorStop(1, 'rgba(6,16,20,0)');
      c.fillStyle = g; c.fillRect(-rx, -ry, rx * 2, ry);
      // upper lid (droops in the middle — heavy, watery Sméagol lids)
      const ly = -ry + 2 * ry * st.lid, sag = ry * 0.3 * (1 - st.lid * 0.7), fr = (st.frown || 0) * ry * 0.42 * (1 - st.lid);
      const yR = ly - ry * 0.12 + (side < 0 ? fr : -fr * 0.3), yL = ly - ry * 0.12 + (side > 0 ? fr : -fr * 0.3);
      g = c.createLinearGradient(0, -ry, 0, ly); g.addColorStop(0, '#0d140f'); g.addColorStop(1, '#1d2a22');
      c.beginPath(); c.moveTo(-rx - 4, -ry - 4); c.lineTo(rx + 4, -ry - 4); c.lineTo(rx + 4, yR);
      c.quadraticCurveTo(0, ly + sag, -rx - 4, yL); c.closePath(); c.fillStyle = g; c.fill();
      c.beginPath(); c.moveTo(rx + 4, yR); c.quadraticCurveTo(0, ly + sag, -rx - 4, yL);
      c.strokeStyle = '#040605'; c.lineWidth = lw(ry * 0.1); c.stroke();
      // lower lid
      const by = ry - 2 * ry * st.lower;
      c.beginPath(); c.moveTo(-rx - 4, ry + 4); c.lineTo(rx + 4, ry + 4); c.lineTo(rx + 4, by + ry * 0.1);
      c.quadraticCurveTo(0, by - ry * 0.14, -rx - 4, by + ry * 0.1); c.closePath(); c.fillStyle = '#16211a'; c.fill();
      c.restore();
      c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.strokeStyle = 'rgba(2,4,3,.9)'; c.lineWidth = lw(Math.max(1.5, rx * 0.035)); c.stroke();
      c.restore();
    }

    function drawEyes(c, t) {
      const ex = EX + eye.hx, ey = EY + eye.hy, sep = 128, rx = 80, ry = 67;
      // faint head form lit by its own eyes
      let g = c.createRadialGradient(ex, ey + 30, 40, ex, ey + 50, 330);
      g.addColorStop(0, 'rgba(46,68,60,.38)'); g.addColorStop(0.6, 'rgba(26,40,34,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(ex, ey + 40, 320, 190, 0, 0, TAU); c.fill();
      // brow ridges: soft skin catching the eye-glow from below (frown drags it down & inward)
      for (const side of [-1, 1]) {
        const cx = ex + side * sep - side * eye.brow * 10, cy = ey - ry * 1.18 + eye.brow * ry * 0.16 - eye.wide * 8;
        g = c.createRadialGradient(cx, cy, 4, cx, cy, rx * 1.1);
        g.addColorStop(0, 'rgba(70,100,92,.30)'); g.addColorStop(1, 'rgba(70,100,92,0)');
        c.fillStyle = g; c.beginPath(); c.ellipse(cx, cy, rx * 1.1, ry * 0.55, side * (0.12 + eye.brow * 0.22), 0, TAU); c.fill();
      }
      const base = 0.17 - eye.wide * 0.12;
      for (const side of [-1, 1]) {
        const sq = side < 0 ? eye.sqL : eye.sqR;
        const lid = clamp(Math.max(base + (1 - base) * eye.blink, base + sq * 0.55) + eye.brow * 0.06, 0, 1);
        drawEye(c, ex + side * sep, ey, rx * (1 + eye.wide * 0.04), ry * (1 + eye.wide * 0.06), side,
          { lid, lower: 0.07 + sq * 0.36, gx: eye.gx, gy: eye.gy, pupil: eye.pupil, frown: Math.max(0, eye.brow) });
      }
    }

    function drawRing(c, t) {
      const { x: rx0, y: ry0 } = RING, pulse = 0.85 + 0.15 * Math.sin(t * 1.4);
      c.save(); c.globalCompositeOperation = 'lighter';
      let g = c.createRadialGradient(rx0, ry0 + 20, 4, rx0, ry0 + 20, 280);
      g.addColorStop(0, `rgba(255,217,120,${0.34 * pulse})`); g.addColorStop(0.35, `rgba(232,184,75,${0.12 * pulse})`); g.addColorStop(1, 'rgba(232,184,75,0)');
      c.fillStyle = g; c.fillRect(rx0 - 290, ry0 - 270, 580, 580);
      c.restore();
      // contact shadow on the stone
      c.beginPath(); c.ellipse(rx0 + 6, 838, 48, 7, 0, 0, TAU); c.fillStyle = 'rgba(0,0,0,.55)'; c.fill();
      c.save(); c.translate(rx0, ry0); c.rotate(-0.16);
      const ox = 37, oy = 53, band = 12.5;
      // far (inner) side of the band, darker
      c.beginPath(); c.ellipse(4, 0, ox - band * 0.3, oy - band * 0.25, 0, 0, TAU); c.strokeStyle = '#6b4b14'; c.lineWidth = lw(band * 0.9); c.stroke();
      g = c.createLinearGradient(-ox, -oy, ox, oy);
      g.addColorStop(0, '#fff0b8'); g.addColorStop(0.22, '#ffd978'); g.addColorStop(0.55, '#e8b84b'); g.addColorStop(0.82, '#9a6f22'); g.addColorStop(1, '#5e420f');
      c.beginPath(); c.ellipse(0, 0, ox, oy, 0, 0, TAU); c.strokeStyle = g; c.lineWidth = lw(band); c.stroke();
      c.beginPath(); c.ellipse(0, 0, ox + band / 2, oy + band / 2, 0, 0, TAU); c.strokeStyle = 'rgba(40,26,4,.7)'; c.lineWidth = lw(1.6); c.stroke();
      // travelling highlight
      const a0 = -2.4 + Math.sin(t * 0.5) * 0.35;
      c.beginPath(); c.ellipse(0, 0, ox - 1, oy - 1, 0, a0, a0 + 1.1); c.strokeStyle = 'rgba(255,248,220,.85)'; c.lineWidth = lw(2.6); c.lineCap = 'round'; c.stroke();
      c.restore();
      // glint star
      const gu = (t - glintT) / 0.9;
      if (t >= nextGlint) { glintT = t; nextGlint = t + lr(2.6, 4.6); }
      if (gu >= 0 && gu <= 1) {
        const s = Math.sin(gu * Math.PI), gx2 = rx0 - 24, gy2 = ry0 - 40;
        c.save(); c.globalCompositeOperation = 'lighter'; c.translate(gx2, gy2); c.rotate(gu * 0.8);
        c.fillStyle = `rgba(255,246,214,${0.95 * s})`;
        const L = 26 * s, Wd = 2.6 * s + 0.6;
        c.beginPath(); c.moveTo(0, -L); c.lineTo(Wd, -Wd); c.lineTo(L, 0); c.lineTo(Wd, Wd); c.lineTo(0, L); c.lineTo(-Wd, Wd); c.lineTo(-L, 0); c.lineTo(-Wd, -Wd); c.closePath(); c.fill();
        c.restore();
      }
    }

    function drawPeek(c, t) {
      if (!peek.on && t >= nextPeek) { peek.on = true; peek.t0 = t; }
      if (!peek.on) return;
      const u = t - peek.t0, a = smooth(u / 0.9) * (1 - smooth((u - peek.dur + 0.9) / 0.9));
      if (u > peek.dur) { peek.on = false; nextPeek = t + lr(14, 26); return; }
      const bl = Math.abs(u - 2.4) < 0.12 ? 1 - Math.abs(u - 2.4) / 0.12 : 0, look = u > 3 ? (u < 3.9 ? -0.8 : 0.3) : 0.2;
      c.save(); c.globalAlpha = a;
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(RECESS.x, RECESS.y, 2, RECESS.x, RECESS.y, 70); g.addColorStop(0, 'rgba(126,200,227,.16)'); g.addColorStop(1, 'rgba(126,200,227,0)');
      c.fillStyle = g; c.fillRect(RECESS.x - 80, RECESS.y - 80, 160, 160);
      c.globalCompositeOperation = 'source-over';
      for (const s of [-1, 1]) drawEye(c, RECESS.x + s * 19, RECESS.y, 12, 10, s, { lid: 0.2 + 0.8 * bl, lower: 0.08, gx: look, gy: 0.1, pupil: 1 });
      c.restore();
    }

    function updateFish(t) {
      if (!fish.on && t >= nextFish) {
        fish.on = true; fish.t0 = t; fish.dir = Math.random() < 0.5 ? -1 : 1;
        fish.x = Math.random() < 0.5 ? lr(560, 780) : lr(1140, 1360); fish.y = POOL + lr(40, 110); fish.splashed = false;
        ripples.push({ x: fish.x, y: fish.y, t0: t, big: true }); burst(fish.x, fish.y, 7);
      }
      if (fish.on && t - fish.t0 > 0.95) {
        fish.on = false; nextFish = t + lr(8, 15);
        const ex2 = fish.x + fish.dir * 130; ripples.push({ x: ex2, y: fish.y, t0: t, big: true }); burst(ex2, fish.y, 9);
      }
    }
    function drawFish(c, t) {
      if (!fish.on) return;
      const u = (t - fish.t0) / 0.95, px = fish.x + fish.dir * 130 * u, py = fish.y - Math.sin(u * Math.PI) * 120;
      const ang = Math.atan2(-Math.cos(u * Math.PI) * 120 * Math.PI, fish.dir * 130);
      c.save(); c.translate(px, py); c.rotate(ang * (fish.dir < 0 ? 1 : 1)); if (fish.dir < 0) c.scale(-1, 1);
      c.beginPath(); c.ellipse(0, 0, 20, 7.5, 0, 0, TAU);
      c.moveTo(-16, 0); c.lineTo(-30, -9); c.lineTo(-27, 0); c.lineTo(-30, 9); c.closePath();
      c.fillStyle = '#0c1612'; c.fill(); c.strokeStyle = 'rgba(188,232,247,.55)'; c.lineWidth = lw(1.6); c.stroke();
      c.beginPath(); c.arc(11, -2, 1.6, 0, TAU); c.fillStyle = 'rgba(188,232,247,.9)'; c.fill();
      c.restore();
    }
    function burst(bx0, by0, n) { for (let i = 0; i < n; i++) splash.push({ x: bx0, y: by0, vx: lr(-70, 70), vy: lr(-220, -90), t: 0 }); }

    // ── pool ──────────────────────────────────────────────────────────────
    function drawPool(t) {
      const c = x, py = Math.round(POOL * k), step = PIXEL ? 1 : Math.max(2, Math.round(2.5 * k));
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = '#04080a'; c.fillRect(0, py, cw, ch - py);
      // wavy mirrored wall
      c.globalAlpha = 0.4;
      for (let y = py; y < ch; y += step) {
        const d = (y - py) / k, src = (POOL - 4 - d * 1.5) * k;
        const dx = Math.sin(t * 1.3 + d * 0.11) * (1.5 + d * 0.035) * 3 * k;
        c.drawImage(bg, 0, src, cw, step * 1.5, Math.round(dx), y, cw, step);
      }
      // the eyes, squashed and wobbling in the water
      if (eyeC && MODE === 'soon') {
        const sq = 0.3, top = POOL + 26, rh = EH * sq;
        c.globalAlpha = 0.4;
        const ew = eyeC.width, eh = eyeC.height, dx0 = (EX - EW / 2) * k;
        for (let yy = 0; yy < rh * k; yy += step) {
          const srcY = eh - (yy / sq) - step / sq; if (srcY < 0) break;
          const dx = Math.sin(t * 1.9 + yy / k * 0.22) * 5 * k;
          c.drawImage(eyeC, 0, srcY, ew, step / sq, Math.round(dx0 + dx), Math.round(top * k + yy), ew, step);
        }
      }
      c.globalAlpha = 1;
      c.setTransform(k, 0, 0, k, 0, 0);
      let g = c.createLinearGradient(0, POOL, 0, SH); g.addColorStop(0, 'rgba(6,18,18,.32)'); g.addColorStop(1, 'rgba(2,6,6,.78)');
      c.fillStyle = g; c.fillRect(0, POOL, SW, SH - POOL);
      if (MODE === 'brb') {  // warm reflection column of the ring
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 14; i++) {
          const yy = POOL + 10 + i * 11, w = (60 - i * 3) * (0.7 + 0.3 * Math.sin(t * 2.2 + i * 1.7)), xo = Math.sin(t * 1.6 + i * 0.9) * 8;
          c.fillStyle = `rgba(255,205,110,${0.16 * (1 - i / 14)})`; c.fillRect(RING.x - w / 2 + xo, yy, w, 2.4);
        }
        c.globalCompositeOperation = 'source-over';
      }
      for (const s of shimmer) {
        s.x += s.vx / FPS; if (s.x < -100) s.x = SW + 50; if (s.x > SW + 100) s.x = -50;
        const a = 0.05 + 0.08 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
        c.fillStyle = MODE === 'soon' ? `rgba(188,232,247,${a})` : `rgba(230,214,170,${a})`;
        c.fillRect(s.x, s.y, s.len, lw(2));
      }
      c.fillStyle = MODE === 'soon' ? 'rgba(188,232,247,.14)' : 'rgba(255,217,120,.12)'; c.fillRect(0, POOL, SW, lw(2));
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i], u = (t - r.t0) / (r.big ? 1.8 : 1.4);
        if (u >= 1) { ripples.splice(i, 1); continue; }
        const rad = (r.big ? 70 : 46) * Math.sqrt(u) + 2;
        for (let j = 0; j < 2; j++) {
          const rr = rad * (1 - j * 0.42); if (rr <= 1) continue;
          c.beginPath(); c.ellipse(r.x, r.y, rr, rr * 0.26, 0, 0, TAU);
          c.strokeStyle = `rgba(188,232,247,${0.45 * (1 - u) * (1 - j * 0.4)})`; c.lineWidth = lw(1.8); c.stroke();
        }
      }
    }

    // ── main loop ─────────────────────────────────────────────────────────
    let last = performance.now(), acc = 0, t = 0;
    const frameMs = 1000 / FPS;
    function frame(now) {
      requestAnimationFrame(frame);
      const el = now - last; if (el < frameMs - 2) return;
      last = now; const dt = Math.min(0.1, el / 1000); t += dt;
      if (MODE === 'soon') updateEyes(t, dt); else updateFish(t);
      const c = x;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch); c.setTransform(k, 0, 0, k, 0, 0);
      if (MODE === 'soon') {
        const glow = (0.86 + 0.14 * Math.sin(t * 1.25)) * (1 - eye.blink * 0.55);
        c.globalCompositeOperation = 'lighter';
        let g = c.createRadialGradient(EX, EY, 20, EX, EY + 20, 520);
        g.addColorStop(0, `rgba(126,200,227,${0.13 * glow})`); g.addColorStop(1, 'rgba(126,200,227,0)');
        c.fillStyle = g; c.fillRect(EX - 540, EY - 420, 1080, 900);
        for (const s of [-1, 1]) {
          g = c.createRadialGradient(EX + eye.hx + s * 128, EY, 10, EX + eye.hx + s * 128, EY, 220);
          g.addColorStop(0, `rgba(188,232,247,${0.22 * glow})`); g.addColorStop(1, 'rgba(126,200,227,0)');
          c.fillStyle = g; c.fillRect(EX + s * 128 - 230, EY - 230, 460, 460);
        }
        c.globalCompositeOperation = 'source-over';
        // eyes onto their own layer (reused for the pool reflection)
        eyeX.setTransform(1, 0, 0, 1, 0, 0); eyeX.clearRect(0, 0, eyeC.width, eyeC.height);
        eyeX.setTransform(k, 0, 0, k, -(EX - EW / 2) * k, -(EY - EH / 2) * k);
        drawEyes(eyeX, t);
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(eyeC, Math.round((EX - EW / 2) * k), Math.round((EY - EH / 2) * k)); c.setTransform(k, 0, 0, k, 0, 0);
      } else {
        drawPeek(c, t);
        drawRing(c, t);
      }
      // drips
      if (t >= nextDrip && tips.length) {
        const tp = tips[(Math.random() * tips.length) | 0];
        drops.push({ x: tp.x, y: tp.y + 4, vy: 0, ty: POOL + lr(14, SH - POOL - 40) });
        nextDrip = t + lr(1.4, 3.6);
      }
      drawPool(t);
      c.setTransform(k, 0, 0, k, 0, 0);
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]; d.vy += 1500 * dt; d.y += d.vy * dt;
        if (d.y >= d.ty) { ripples.push({ x: d.x, y: d.ty, t0: t }); drops.splice(i, 1); continue; }
        c.fillStyle = 'rgba(188,232,247,.7)'; c.fillRect(d.x - lw(1.5), d.y - 7, lw(3), 9);
      }
      if (MODE === 'brb') {
        drawFish(c, t);
        for (let i = splash.length - 1; i >= 0; i--) {
          const p = splash[i]; p.t += dt; p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.t > 0.7) { splash.splice(i, 1); continue; }
          c.fillStyle = `rgba(188,232,247,${0.8 * (1 - p.t / 0.7)})`; c.fillRect(p.x, p.y, lw(3), lw(3));
        }
      }
      // motes
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i]; m.y += m.vy * dt; const mx = m.x + Math.sin(t * m.sf + m.ph) * m.sway;
        if (m.y < -20) { motes[i] = newMote(false); continue; }
        const a = m.a * (0.45 + 0.55 * Math.sin(t * m.tw + m.ph * 3)) * (m.y > POOL ? 0.5 : 1);
        if (a <= 0.02) continue;
        if (PIXEL) {
          c.setTransform(1, 0, 0, 1, 0, 0);
          c.fillStyle = m.warm ? `rgba(255,${190 + (m.z * 40) | 0},110,${a})` : `rgba(206,226,214,${a})`;
          const sz = m.r > 2.2 ? 2 : 1; c.fillRect(Math.round(mx * k), Math.round(m.y * k), sz, sz);
          c.setTransform(k, 0, 0, k, 0, 0);
        } else {
          c.globalAlpha = a; const s = m.r * 5;
          c.drawImage(m.warm ? dotWarm : dotIce, mx - s / 2, m.y - s / 2, s, s);
        }
      }
      c.globalAlpha = 1;
    }

    fit();
    let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(fit, 120); });
    requestAnimationFrame(frame);
    return { stageW: SW, stageH: SH };
  }

  // ── page glue shared by the fullscreen screens: style pick, copy, name plate, countdown ──
  function CavePage(cfg) {
    const q = new URLSearchParams(location.search);
    let saved = null; try { saved = JSON.parse(localStorage.getItem('smeagol.style')); } catch (_) {}
    const ok = v => v === 'pixel' || v === 'cartoon';
    const style = ok(q.get('style')) ? q.get('style') : ok(saved) ? saved : 'pixel';
    if (style === 'pixel') document.documentElement.classList.add('pixel');
    const $ = id => document.getElementById(id);
    const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    if (q.get('title')) $('title').textContent = q.get('title').toUpperCase();
    const sub = (q.get('sub') || cfg.sub).toUpperCase(), m = sub.match(/^(.*?)(\.{3}|…)$/);
    $('sub').innerHTML = m ? esc(m[1]) + '<span class="dot">.</span><span class="dot">.</span><span class="dot">.</span>' : esc(sub);
    const name = (q.get('name') || '').trim();
    if (name) { $('nameText').textContent = name.toUpperCase(); $('name').classList.remove('hidden'); }
    // countdown: ?mins=N (0 hides) or ?until=HH:MM
    const minsRaw = q.get('mins'), mins = minsRaw === null ? cfg.mins : Math.max(0, parseFloat(minsRaw) || 0);
    let end = null;
    const until = (q.get('until') || '').match(/^(\d{1,2}):(\d{2})$/);
    if (until) { const d = new Date(); d.setHours(+until[1], +until[2], 0, 0); if (d.getTime() < Date.now() - 6 * 3600e3) d.setDate(d.getDate() + 1); end = d.getTime(); }
    else if (mins > 0) end = Date.now() + mins * 60000;
    $('tlbl').textContent = cfg.label;
    if (end === null) $('timer').classList.add('hidden');
    else {
      const dg = $('digits'); let lastTxt = '';
      const tick = () => {
        const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        if (left <= 0) {
          if (lastTxt !== 'done') { lastTxt = 'done'; $('tlbl').textContent = cfg.doneLabel; dg.className = 'digits done'; dg.textContent = cfg.doneText; }
          return;
        }
        const h = Math.floor(left / 3600), mm = Math.floor((left % 3600) / 60), ss = left % 60;
        const txt = (h ? h + ':' + String(mm).padStart(2, '0') : String(mm).padStart(2, '0')) + ':' + String(ss).padStart(2, '0');
        if (txt !== lastTxt) { lastTxt = txt; dg.innerHTML = [...txt].map(ch => (ch === ':' ? '<span class="colon">:</span>' : `<span>${ch}</span>`)).join(''); }
      };
      tick(); setInterval(tick, 250);
    }
    // occasional light sweep across the headline (class toggle, so nothing repaints while idle)
    const ttl = $('title');
    setInterval(() => { ttl.classList.remove('shine'); void ttl.offsetWidth; ttl.classList.add('shine'); }, 9000);
    ttl.addEventListener('animationend', () => ttl.classList.remove('shine'));
    return CaveScene({ stage: $('stage'), mode: cfg.mode, pixel: style === 'pixel', fps: q.get('fps'), px: q.get('px'), motes: q.get('motes') });
  }
  window.CaveScene = CaveScene;
  window.CavePage = CavePage;
})();
