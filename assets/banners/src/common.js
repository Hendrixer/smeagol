// Shared Misty-Mountain-cave painting kit for the Sméagol channel banners.
// Everything is procedural Canvas2D except the Sméagol sprites, which are rendered straight from
// ../../index.html (cartoon style, transparent bg) by build.ps1 so the character matches the live avatar exactly.
'use strict';
const C = {
  obs: '#080c09', stone: '#162019', stoneHi: '#25322a', bone: '#d8d5c2', ice: '#7ec8e3', gold: '#e8b84b',
  goldHot: '#ffe39a', goldDeep: '#8a5d14', ink: '#030504',
};
const TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgba = (h, a) => { const c = hex(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }

// ── fractal value noise → Float32Array field (0..1)
function noiseField(w, h, seed, scale, oct, ridged) {
  const R = rng(seed), P = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) P[i] = R();
  const vn = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const i00 = ((yi & 255) << 8) | (xi & 255), i10 = ((yi & 255) << 8) | ((xi + 1) & 255);
    const i01 = (((yi + 1) & 255) << 8) | (xi & 255), i11 = (((yi + 1) & 255) << 8) | ((xi + 1) & 255);
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = P[i00], b = P[i10], c = P[i01], d = P[i11];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const F = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let f = 0, amp = 0.5, fr = 1 / scale, norm = 0;
    for (let o = 0; o < oct; o++) {
      let n = vn(x * fr + o * 17.3, y * fr * 1.0 + o * 9.1);
      if (ridged) n = 1 - Math.abs(2 * n - 1);
      f += amp * n; norm += amp; amp *= 0.5; fr *= 2.03;
    }
    F[y * w + x] = f / norm;
  }
  return F;
}

// ── mottled wet cave-stone texture canvas (obsidian → damp stone, faint mineral veins)
function stoneTexture(w, h, seed, o = {}) {
  const k = o.res || 2, tw = Math.ceil(w / k), th = Math.ceil(h / k);
  const N = noiseField(tw, th, seed, o.scale || 180 / k, 6, false);
  const V = noiseField(tw, th, seed + 7, o.veinScale || 260 / k, 4, true);
  const c = mk(tw, th), g = c.getContext('2d'), id = g.createImageData(tw, th), d = id.data;
  const A = hex(o.dark || C.obs), B = hex(o.light || C.stone), H = hex(o.hi || '#33443a'), I = hex(C.ice);
  const R = rng(seed + 3);
  for (let i = 0, p = 0; i < tw * th; i++, p += 4) {
    let n = N[i]; n = clamp((n - 0.28) / 0.5, 0, 1); n = n * n * (3 - 2 * n);
    let r = lerp(A[0], B[0], n), gg = lerp(A[1], B[1], n), b = lerp(A[2], B[2], n);
    const hi = Math.pow(clamp((N[i] - 0.62) / 0.2, 0, 1), 2) * 0.55;
    r = lerp(r, H[0], hi); gg = lerp(gg, H[1], hi); b = lerp(b, H[2], hi);
    const v = Math.pow(clamp((V[i] - 0.93) / 0.07, 0, 1), 2) * (o.veins || 0.22);
    r = lerp(r, I[0], v); gg = lerp(gg, I[1], v); b = lerp(b, I[2], v);
    const gr = (R() - 0.5) * 6;
    d[p] = clamp(r + gr, 0, 255); d[p + 1] = clamp(gg + gr, 0, 255); d[p + 2] = clamp(b + gr, 0, 255); d[p + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  if (k === 1) return c;
  const out = mk(w, h), og = out.getContext('2d');
  og.imageSmoothingQuality = 'high'; og.drawImage(c, 0, 0, w, h);
  return out;
}

// fine film grain over the whole frame (keeps big gradients from banding on upload compression)
function grain(g, w, h, seed, amt) {
  const c = mk(w, h), x = c.getContext('2d'), id = x.createImageData(w, h), d = id.data, R = rng(seed);
  for (let p = 0; p < d.length; p += 4) { const v = R() * 255; d[p] = d[p + 1] = d[p + 2] = v; d[p + 3] = 255; }
  x.putImageData(id, 0, 0);
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = amt; g.drawImage(c, 0, 0); g.restore();
}

// smooth closed/open path through points (Catmull-Rom → bezier)
function crPath(g, pts, closed) {
  const n = pts.length; if (n < 2) return;
  const P = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  g.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) g.closePath();
}

// ── stalactite: tapered dripping limestone fang, lit from one side, wet sheen, glowing drip
function stalactite(g, x, top, len, wid, seed, o = {}) {
  const R = rng(seed), n = 28, L = [], Rt = [], ld = o.lightDir === undefined ? -1 : o.lightDir;
  const lean = (R() - 0.5) * wid * 0.7, p1 = R() * 6, p2 = R() * 6, p3 = R() * 6, ex = 0.75 + R() * 0.35;
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = top + len * t;
    const hw = wid / 2 * Math.pow(1 - t, ex) * (1 + 0.13 * Math.sin(t * 8 + p1) + 0.06 * Math.sin(t * 21 + p3)) + (t > 0.97 ? 0 : 0.6);
    const cx = x + lean * t * t + Math.sin(t * 4.5 + p2) * wid * 0.06;
    L.push([cx - hw * (1 + 0.07 * Math.sin(t * 15 + p2)), y]); Rt.push([cx + hw * (1 + 0.07 * Math.sin(t * 13 + p1)), y]);
  }
  const tip = [x + lean, top + len + wid * 0.02];
  const path = new Path2D();
  path.moveTo(L[0][0], top - 40);
  for (const p of L) path.lineTo(p[0], p[1]);
  path.quadraticCurveTo(tip[0], tip[1] + wid * 0.04, Rt[n][0], Rt[n][1]);
  for (let i = n; i >= 0; i--) path.lineTo(Rt[i][0], Rt[i][1]);
  path.lineTo(Rt[0][0], top - 40); path.closePath();
  const fog = o.fog || 0;
  const lit = o.lit || '#34463d', mid = o.mid || '#121a15', dk = o.dark || '#040605';
  const gr = g.createLinearGradient(x - wid / 2 * ld, 0, x + wid / 2 * ld, 0);
  gr.addColorStop(0, lit); gr.addColorStop(0.22, mid); gr.addColorStop(0.7, dk); gr.addColorStop(1, dk);
  g.save();
  g.fillStyle = gr; g.fill(path);
  g.clip(path);
  if (o.tex) { g.globalAlpha = 0.35; g.globalCompositeOperation = 'overlay'; g.drawImage(o.tex, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  // growth rings
  for (let i = 0; i < 9; i++) {
    const t = 0.08 + R() * 0.8, y = top + len * t, hw = wid * Math.pow(1 - t, ex) * 0.6;
    g.strokeStyle = R() < 0.5 ? 'rgba(0,0,0,0.28)' : 'rgba(170,200,190,0.06)'; g.lineWidth = Math.max(1, wid * 0.012);
    g.beginPath(); g.ellipse(x + lean * t * t, y, hw, hw * 0.16, 0, 0.1, Math.PI - 0.1); g.stroke();
  }
  // wet sheen streak along lit side
  g.strokeStyle = rgba(C.bone, 0.10 * (1 - fog)); g.lineWidth = Math.max(1, wid * 0.03);
  g.beginPath(); for (let i = 0; i <= n - 3; i++) { const a = ld < 0 ? L[i] : Rt[i], b = ld < 0 ? Rt[i] : L[i]; const p = [lerp(a[0], b[0], 0.2), a[1]]; i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke();
  // vertical gradient: ceiling shadow at the root + optional atmospheric fog
  const vg = g.createLinearGradient(0, top, 0, top + len);
  vg.addColorStop(0, 'rgba(3,5,4,0.85)'); vg.addColorStop(0.25, 'rgba(3,5,4,0.0)'); vg.addColorStop(1, 'rgba(3,5,4,0)');
  g.fillStyle = vg; g.fillRect(x - wid * 2, top - 50, wid * 4, len + 100);
  if (fog) { g.fillStyle = o.fogColor || rgba('#1d2a25', fog); g.fillRect(x - wid * 2, top - 50, wid * 4, len + 100); }
  g.restore();
  // icy rim light on the lit edge
  g.save();
  g.strokeStyle = rgba(o.rimColor || C.ice, (o.rim === undefined ? 0.38 : o.rim) * (1 - fog)); g.lineWidth = Math.max(1, wid * 0.018);
  g.beginPath(); const E = ld < 0 ? L : Rt; for (let i = 3; i <= n; i++) { i === 3 ? g.moveTo(E[i][0], E[i][1]) : g.lineTo(E[i][0], E[i][1]); } g.stroke();
  g.restore();
  if (o.drip !== false && len > 60) drip(g, tip[0], tip[1] + wid * 0.05, Math.max(2.5, wid * 0.045) * (o.dripScale || 1), (1 - fog));
  return tip;
}
function drip(g, x, y, r, a) {
  g.save();
  const gl = g.createRadialGradient(x, y, 0, x, y, r * 7);
  gl.addColorStop(0, rgba(C.ice, 0.45 * a)); gl.addColorStop(1, rgba(C.ice, 0));
  g.globalCompositeOperation = 'lighter'; g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 7, 0, TAU); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = rgba('#cdeef8', 0.9 * a);
  g.beginPath(); g.moveTo(x, y - r * 1.8); g.bezierCurveTo(x + r * 0.2, y - r * 0.9, x + r, y - r * 0.2, x + r, y + r * 0.3);
  g.arc(x, y + r * 0.3, r, 0, Math.PI); g.bezierCurveTo(x - r, y - r * 0.2, x - r * 0.2, y - r * 0.9, x, y - r * 1.8); g.fill();
  g.fillStyle = `rgba(255,255,255,${0.95 * a})`; g.beginPath(); g.arc(x - r * 0.35, y + r * 0.05, r * 0.28, 0, TAU); g.fill();
  g.restore();
}

// ── ceiling mass: dark rock band with a wavy, lumpy lower edge
function ceiling(g, w, y0, amp, seed, tex, o = {}) {
  const R = rng(seed), pts = [[-60, -60]], steps = Math.ceil(w / 60);
  const ph = [R() * 6, R() * 6, R() * 6];
  for (let i = 0; i <= steps; i++) {
    const x = i / steps * (w + 120) - 60;
    const y = y0 + amp * (0.5 * Math.sin(x / w * 7 + ph[0]) + 0.3 * Math.sin(x / w * 17 + ph[1]) + 0.2 * Math.sin(x / w * 41 + ph[2])) + (o.bias ? o.bias(x) : 0);
    pts.push([x, y]);
  }
  pts.push([w + 60, -60]);
  const p = new Path2D(); crPath(p, pts, true);
  g.save();
  const gr = g.createLinearGradient(0, 0, 0, y0 + amp);
  gr.addColorStop(0, '#020302'); gr.addColorStop(0.7, o.edge || '#0b100d'); gr.addColorStop(1, o.edge2 || '#141d18');
  g.fillStyle = gr; g.fill(p); g.clip(p);
  if (tex) { g.globalAlpha = o.texAlpha || 0.5; g.globalCompositeOperation = 'overlay'; g.drawImage(tex, 0, 0); }
  g.restore();
  g.save(); g.strokeStyle = rgba(C.ice, o.rim || 0.12); g.lineWidth = 2;
  g.beginPath(); crPath(g, pts.slice(1, -1), false); g.stroke(); g.restore();
  return pts;
}

// subdivide + jitter a polyline so smooth control outlines read as broken stone
function rough(pts, amp, seed, sub, closed) {
  const R = rng(seed), out = [], n = pts.length, last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const k = Math.max(1, Math.round(l / (sub || 40)));
    for (let j = 0; j < k; j++) { const t = j / k, jit = j === 0 ? 0 : (R() - 0.5) * 2 * amp * (0.4 + R() * 0.6);
      out.push([a[0] + dx * t - dy / l * jit, a[1] + dy * t + dx / l * jit]); }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
// ── rock mass / boulder from a rough outline; texture clipped in, rim light on the lit edge
function rock(g, pts, o = {}) {
  if (o.rough) { pts = rough(pts, o.rough, o.seed || 1, o.sub || 34, true); if (o.rimPts) o.rimPts = rough(o.rimPts, o.rough * 0.9, o.seed || 1, o.sub || 34, false); }
  const p = new Path2D(); if (o.rough) { p.moveTo(pts[0][0], pts[0][1]); for (const q of pts) p.lineTo(q[0], q[1]); p.closePath(); } else crPath(p, pts, true);
  g.save();
  const b = o.box || [0, 0, 1, 1];
  const gr = g.createLinearGradient(b[0], b[1], b[2], b[3]);
  gr.addColorStop(0, o.lit || '#1f2b25'); gr.addColorStop(0.45, o.mid || '#0d130f'); gr.addColorStop(1, o.dark || '#030504');
  g.fillStyle = gr; g.fill(p);
  g.clip(p);
  if (o.tex) { g.globalAlpha = o.texAlpha || 0.55; g.globalCompositeOperation = 'overlay'; g.drawImage(o.tex, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  if (o.facets) {   // cracks, chipped facets, wet flecks
    const R = rng(o.facets), bx = o.bounds || [0, 0, g.canvas.width, g.canvas.height];
    for (let i = 0; i < (o.nf || 26); i++) {
      const x = lerp(bx[0], bx[2], R()), y = lerp(bx[1], bx[3], R()), sz = (o.fs || 60) * (0.4 + R());
      g.fillStyle = R() < 0.5 ? `rgba(0,0,0,${0.18 + R() * 0.2})` : rgba(o.flk || '#8fb0a4', 0.05 + R() * 0.06);
      g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x + (R() - 0.3) * sz, y + (R() - 0.5) * sz * 0.55); g.closePath(); g.fill();
    }
    g.lineCap = 'round';
    for (let i = 0; i < (o.nc || 10); i++) {
      let x = lerp(bx[0], bx[2], R()), y = lerp(bx[1], bx[3], R());
      g.strokeStyle = `rgba(0,0,0,${0.35 + R() * 0.3})`; g.lineWidth = 1 + R() * 1.6; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (R() - 0.5) * 40; y += R() * 22; g.lineTo(x, y); } g.stroke();
      g.strokeStyle = rgba(o.flk || '#8fb0a4', 0.08); g.lineWidth = 1; g.stroke();
    }
  }
  if (o.shade) o.shade(g);
  g.restore();
  if (o.rimPts) {
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [col, a, lw] of (o.rims || [[C.ice, 0.32, 2.2]])) {
      g.strokeStyle = rgba(col, a); g.lineWidth = lw; g.beginPath(); crPath(g, o.rimPts, false); g.stroke();
    }
    g.restore();
  }
  return p;
}
function jag(x0, y0, x1, y1, n, amp, seed) {   // jittered polyline between two points
  const R = rng(seed), out = [];
  for (let i = 0; i <= n; i++) { const t = i / n; const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1; const j = (i === 0 || i === n) ? 0 : (R() - 0.5) * 2 * amp; out.push([lerp(x0, x1, t) + nx / l * j, lerp(y0, y1, t) + ny / l * j]); }
  return out;
}

// ── soft mist band (many big low-alpha blobs, screen-blended)
function mist(g, x0, x1, y, hgt, seed, a, col) {
  const R = rng(seed), n = Math.ceil((x1 - x0) / 70);
  g.save(); g.globalCompositeOperation = 'screen';
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, R()), yy = y + (R() - 0.5) * hgt, r = hgt * (0.6 + R() * 1.1), sx = 2.2 + R() * 2.5;
    g.save(); g.translate(x, yy); g.scale(sx, 1);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, rgba(col || '#8fb2a8', a * (0.5 + R() * 0.5))); gr.addColorStop(1, rgba(col || '#8fb2a8', 0));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore();
  }
  g.restore();
}
function glow(g, x, y, r, col, a, op) {
  g.save(); g.globalCompositeOperation = op || 'lighter';
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(col, a)); gr.addColorStop(0.35, rgba(col, a * 0.35)); gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore();
}
function motes(g, n, box, seed, o = {}) {
  const R = rng(seed);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const x = lerp(box[0], box[2], R()), y = lerp(box[1], box[3], R()), r = (o.r || 2) * (0.4 + R() * R() * 1.6);
    const col = R() < (o.goldFrac || 0) ? C.gold : (o.col || '#a9d6e2'), a = (o.a || 0.5) * (0.25 + R() * 0.75);
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 4); gr.addColorStop(0, rgba(col, a)); gr.addColorStop(0.3, rgba(col, a * 0.4)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 4, 0, TAU); g.fill();
  }
  g.restore();
}
// diagonal shaft of cold light falling through a crack
function shaft(g, x, y, w0, w1, len, ang, a, col) {
  g.save(); g.translate(x, y); g.rotate(ang); g.globalCompositeOperation = 'screen';
  const gr = g.createLinearGradient(0, 0, 0, len);
  gr.addColorStop(0, rgba(col || C.ice, a)); gr.addColorStop(0.6, rgba(col || C.ice, a * 0.35)); gr.addColorStop(1, rgba(col || C.ice, 0));
  g.fillStyle = gr; g.filter = `blur(${Math.round(w0 * 0.25)}px)`;
  g.beginPath(); g.moveTo(-w0 / 2, 0); g.lineTo(w0 / 2, 0); g.lineTo(w1 / 2, len); g.lineTo(-w1 / 2, len); g.closePath(); g.fill();
  g.restore();
}

// ── the Precious: gold torus in perspective, hot specular, star glint, warm halo
function ring(g, x, y, r, o = {}) {
  const tilt = o.tilt === undefined ? 0.36 : o.tilt, rot = o.rot || 0, th = r * (o.thick || 0.26), A = o.alpha === undefined ? 1 : o.alpha;
  g.save(); g.globalAlpha = A;
  if (o.halo !== false) {
    glow(g, x, y, r * (o.haloR || 5.5), C.gold, 0.30 * (o.haloA || 1));
    glow(g, x, y, r * 2.2, '#ffd36b', 0.28 * (o.haloA || 1));
  }
  g.translate(x, y); g.rotate(rot);
  const ry = r * tilt;
  // back half (upper arc): darker, inner face
  const back = g.createLinearGradient(0, -ry - th, 0, -ry + th);
  back.addColorStop(0, '#6b4710'); back.addColorStop(0.5, '#b98a2c'); back.addColorStop(1, '#4a300a');
  g.lineCap = 'butt';
  g.strokeStyle = back; g.lineWidth = th * 0.92;
  g.beginPath(); g.ellipse(0, 0, r, ry, 0, Math.PI, TAU); g.stroke();
  // inner shadow inside the band
  g.strokeStyle = 'rgba(40,24,4,0.55)'; g.lineWidth = th * 0.25;
  g.beginPath(); g.ellipse(0, th * 0.12, r - th * 0.35, ry - th * 0.2, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  // front half (lower arc): bright outer face
  const front = g.createLinearGradient(0, ry - th * 0.7, 0, ry + th * 0.9);
  front.addColorStop(0, '#fff2bf'); front.addColorStop(0.25, C.goldHot); front.addColorStop(0.55, C.gold); front.addColorStop(0.85, '#9a6a18'); front.addColorStop(1, '#5a3a0c');
  g.strokeStyle = front; g.lineWidth = th;
  g.beginPath(); g.ellipse(0, 0, r, ry, 0, -0.02, Math.PI + 0.02); g.stroke();
  // side shading so the band reads as round metal
  const side = g.createLinearGradient(-r - th, 0, r + th, 0);
  side.addColorStop(0, 'rgba(60,35,5,0.55)'); side.addColorStop(0.18, 'rgba(60,35,5,0)'); side.addColorStop(0.75, 'rgba(255,240,190,0)'); side.addColorStop(0.92, 'rgba(255,240,190,0.35)'); side.addColorStop(1, 'rgba(60,35,5,0.4)');
  g.strokeStyle = side; g.lineWidth = th;
  g.beginPath(); g.ellipse(0, 0, r, ry, 0, 0, TAU); g.stroke();
  // crisp specular streaks
  g.strokeStyle = 'rgba(255,252,235,0.95)'; g.lineWidth = Math.max(1.2, th * 0.14); g.lineCap = 'round';
  g.beginPath(); g.ellipse(0, -th * 0.18, r, ry, 0, Math.PI * 0.18, Math.PI * 0.42); g.stroke();
  g.strokeStyle = 'rgba(255,248,220,0.55)'; g.lineWidth = Math.max(1, th * 0.09);
  g.beginPath(); g.ellipse(0, -th * 0.1, r * 0.99, ry, 0, Math.PI * 0.62, Math.PI * 0.8); g.stroke();
  g.strokeStyle = 'rgba(255,230,160,0.45)'; g.beginPath(); g.ellipse(0, th * 0.1, r - th * 0.42, ry - th * 0.3, 0, Math.PI * 1.25, Math.PI * 1.6); g.stroke();
  // faint inscription shimmer on the outer face (abstract glyph flecks, no real script)
  if (o.inscription) {
    const R = rng(77); g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const t = Math.PI * (0.08 + 0.84 * i / 25), px = Math.cos(t) * r, py = Math.sin(t) * ry + th * 0.05, s = th * 0.18;
      g.strokeStyle = `rgba(255,${120 + R() * 60 | 0},40,${0.35 + R() * 0.3})`; g.lineWidth = Math.max(0.8, th * 0.05);
      g.beginPath(); g.moveTo(px - s * 0.6, py - s * (R() - 0.5)); g.quadraticCurveTo(px, py - s * (0.4 + R() * 0.6), px + s * 0.6, py + s * (R() - 0.5)); g.stroke();
    }
  }
  g.restore();
  if (o.glint !== false) star(g, x + r * (o.glintX || 0.58), y + ry * (o.glintY || 0.62), r * (o.glintR || 1.1), o.glintA || 0.95);
}
function star(g, x, y, s, a) {
  g.save(); g.globalCompositeOperation = 'lighter';
  glow(g, x, y, s * 0.45, '#fff4cf', 0.8 * a);
  for (const [ang, len, wd] of [[0, 1, 0.05], [Math.PI / 2, 0.8, 0.05], [Math.PI / 4, 0.38, 0.03], [-Math.PI / 4, 0.38, 0.03]]) {
    g.save(); g.translate(x, y); g.rotate(ang);
    const gr = g.createLinearGradient(-s * len, 0, s * len, 0);
    gr.addColorStop(0, 'rgba(255,236,170,0)'); gr.addColorStop(0.5, `rgba(255,250,230,${a})`); gr.addColorStop(1, 'rgba(255,236,170,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(-s * len, 0); g.quadraticCurveTo(0, -s * wd, s * len, 0); g.quadraticCurveTo(0, s * wd, -s * len, 0); g.fill();
    g.restore();
  }
  g.restore();
}

// ── underground pool: rippled mirror of everything above the waterline + depth tint + ripple rings
function water(g, w, h, yl, seed, o = {}) {
  const src = mk(w, yl); src.getContext('2d').drawImage(g.canvas, 0, 0);
  const R = rng(seed), depth = h - yl, ph = R() * 6, amp = o.amp || 7;
  g.save();
  g.fillStyle = o.base || '#030605'; g.fillRect(0, yl, w, depth);
  for (let i = 0; i < depth; i++) {
    const t = i / depth, sy = yl - 1 - i * (o.stretch || 1.0);
    if (sy < 0) break;
    const dx = Math.sin(i * 0.11 + ph) * amp * (0.25 + t * 1.6) + Math.sin(i * 0.033 + ph * 2) * amp * 1.4 * t;
    g.globalAlpha = (o.refl || 0.62) * Math.pow(1 - t, 0.9);
    g.drawImage(src, 0, sy, w, 1, dx, yl + i, w, 1);
  }
  g.globalAlpha = 1;
  const tg = g.createLinearGradient(0, yl, 0, h);
  tg.addColorStop(0, 'rgba(6,16,15,0.18)'); tg.addColorStop(0.5, 'rgba(4,10,9,0.55)'); tg.addColorStop(1, 'rgba(2,4,4,0.92)');
  g.fillStyle = tg; g.fillRect(0, yl, w, depth);
  // horizontal glints
  g.globalCompositeOperation = 'screen';
  for (let i = 0; i < (o.glints || 160); i++) {
    const t = Math.pow(R(), 1.6), y = yl + 3 + t * depth * 0.9, x = R() * w, len = 20 + R() * 160 * (1 - t * 0.6);
    g.strokeStyle = rgba(R() < 0.18 ? '#c9b27a' : '#9fd2e2', (0.05 + R() * 0.12) * (1 - t)); g.lineWidth = 1 + R() * 1.2 * (1 - t);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y); g.stroke();
  }
  // ripple rings from falling drips
  for (const rp of (o.ripples || [])) {
    for (let k = 0; k < 4; k++) {
      const rr = rp.r * (0.35 + k * 0.28);
      g.strokeStyle = rgba('#a9dcea', (rp.a || 0.35) * (1 - k * 0.22)); g.lineWidth = 1.6 - k * 0.25;
      g.beginPath(); g.ellipse(rp.x, rp.y, rr, rr * 0.16, 0, 0, TAU); g.stroke();
    }
  }
  g.restore();
  // waterline: a crisp thin sheen
  g.save(); const wl = g.createLinearGradient(0, 0, w, 0);
  wl.addColorStop(0, 'rgba(126,200,227,0)'); wl.addColorStop(0.5, 'rgba(126,200,227,0.22)'); wl.addColorStop(1, 'rgba(126,200,227,0)');
  g.fillStyle = wl; g.fillRect(0, yl - 1, w, 2); g.restore();
}

// ── Sméagol sprite lit into the scene.
// sprite px units = the 1600×1600 render from index.html. eyes: [[x,y,r],...] in sprite px.
function litSmeagol(img, s, o = {}) {
  const w = img.width * s, h = img.height * s;
  const c = mk(w, h), g = c.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  g.globalCompositeOperation = 'source-atop';
  // cold ambient grade (pulls the pallid skin into the cave's blue-green air)
  g.fillStyle = o.grade || 'rgba(20,40,40,0.22)'; g.fillRect(0, 0, w, h);
  // key light tint (e.g. warm gold from the ring)
  if (o.key) { const k = o.key, gr = g.createRadialGradient(k.x * s, k.y * s, 0, k.x * s, k.y * s, k.r * s);
    gr.addColorStop(0, rgba(k.col, k.a)); gr.addColorStop(1, rgba(k.col, 0)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  // falloff into darkness
  const sh = o.shade || { x: 800, y: 620, r0: 300, r1: 900, a0: 0.15, a1: 0.85 };
  const sg = g.createRadialGradient(sh.x * s, sh.y * s, sh.r0 * s, sh.x * s, sh.y * s, sh.r1 * s);
  sg.addColorStop(0, `rgba(4,7,6,${sh.a0})`); sg.addColorStop(1, `rgba(4,7,6,${sh.a1})`);
  g.fillStyle = sg; g.fillRect(0, 0, w, h);
  if (o.side) { const sd = o.side, lg = g.createLinearGradient(sd.x0 * s, 0, sd.x1 * s, 0);
    lg.addColorStop(0, 'rgba(3,5,4,0)'); lg.addColorStop(1, `rgba(3,5,4,${sd.a})`); g.fillStyle = lg; g.fillRect(0, 0, w, h); }
  // restore the eyes so they burn out of the shadow
  if (o.eyes) {
    const e = mk(w, h), eg = e.getContext('2d');
    eg.imageSmoothingQuality = 'high'; eg.drawImage(img, 0, 0, w, h);
    eg.globalCompositeOperation = 'source-atop'; eg.fillStyle = 'rgba(160,220,240,0.06)'; eg.fillRect(0, 0, w, h);
    const m = mk(w, h), mg = m.getContext('2d');
    for (const [ex, ey, er] of o.eyes) {
      const gr = mg.createRadialGradient(ex * s, ey * s, er * s * 0.7, ex * s, ey * s, er * s * 1.15);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      mg.fillStyle = gr; mg.beginPath(); mg.arc(ex * s, ey * s, er * s * 1.2, 0, TAU); mg.fill();
    }
    eg.globalCompositeOperation = 'destination-in'; eg.drawImage(m, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = o.eyeRestore || 0.9; g.drawImage(e, 0, 0); g.globalAlpha = 1;
  }
  // rim light (thin icy edge on one side): offset alpha trick
  if (o.rim) {
    const r = o.rim, rc = mk(w, h), rg = rc.getContext('2d');
    rg.drawImage(img, 0, 0, w, h); rg.globalCompositeOperation = 'source-in'; rg.fillStyle = rgba(r.col || C.ice, 1); rg.fillRect(0, 0, w, h);
    rg.globalCompositeOperation = 'destination-out'; rg.drawImage(img, r.dx * s, r.dy * s, w, h);
    if (r.mask) { rg.globalCompositeOperation = 'destination-in'; const mg2 = rg.createLinearGradient(r.mask[0] * s, r.mask[1] * s, r.mask[2] * s, r.mask[3] * s); mg2.addColorStop(0, 'rgba(0,0,0,1)'); mg2.addColorStop(1, 'rgba(0,0,0,0)'); rg.fillStyle = mg2; rg.fillRect(0, 0, w, h); }
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = r.a || 0.5; g.drawImage(rc, 0, 0); g.globalAlpha = 1;
  }
  // body dissolves into the dark below
  if (o.fade) {
    g.globalCompositeOperation = 'destination-in';
    const fg = g.createLinearGradient(0, o.fade[0] * s, 0, o.fade[1] * s);
    fg.addColorStop(0, 'rgba(0,0,0,1)'); fg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = fg; g.fillRect(0, 0, w, h);
  }
  g.globalCompositeOperation = 'source-over';
  return c;
}
function eyeGlow(g, pts, s, ox, oy, a) {
  for (const [ex, ey, er] of pts) {
    glow(g, ox + ex * s, oy + ey * s, er * s * 2.6, C.ice, 0.16 * a);
    glow(g, ox + ex * s, oy + ey * s, er * s * 1.3, '#bfe8f5', 0.10 * a);
  }
}
function vignette(g, w, h, cx, cy, r0, r1, a) {
  const vg = g.createRadialGradient(cx, cy, r0, cx, cy, r1);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(1,2,1,${a})`);
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
}
async function boot(fn) {
  try { await document.fonts.ready; await fn(); document.title = 'READY'; }
  catch (e) { document.title = 'ERROR ' + e; console.error(e); }
}

// ── chiselled pale-stone lettering: extruded depth, bevelled face, gritty stone texture, soft drop shadow
function engraveText(g, text, x, y, o) {
  const size = o.size, pad = size, tw = Math.ceil(size * text.length * 1.1 + pad * 2), th = Math.ceil(size * 2.2);
  const c = mk(tw, th), cg = c.getContext('2d'), cx = tw / 2, by = th * 0.68;
  const setF = q => { q.font = `${o.weight || 700} ${size}px ${o.family}`; q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.letterSpacing = (o.spacing || 0) + 'px'; };
  setF(cg);
  // extrusion (depth cut into the stone)
  const depth = o.depth || Math.round(size * 0.045);
  for (let i = depth; i >= 1; i--) { cg.fillStyle = i === depth ? '#010201' : `rgb(${14 + i},${18 + i},${15 + i})`; cg.fillText(text, cx, by + i); }
  // face
  const f = mk(tw, th), fg = f.getContext('2d'); setF(fg);
  const fgr = fg.createLinearGradient(0, by - size * 0.75, 0, by + size * 0.05);
  (o.face || [[0, '#f4f1e2'], [0.45, C.bone], [1, '#9c9a86']]).forEach(([t, col]) => fgr.addColorStop(t, col));
  fg.fillStyle = fgr; fg.fillText(text, cx, by);
  fg.globalCompositeOperation = 'source-atop';
  if (o.tex) {   // gritty stone, masked to the glyphs first so the multiply can't leak outside them
    const t = mk(tw, th), tg = t.getContext('2d'); tg.drawImage(o.tex, -(o.texX || 0), -(o.texY || 0));
    tg.globalCompositeOperation = 'source-over'; tg.fillStyle = 'rgba(255,255,255,0.45)'; tg.fillRect(0, 0, tw, th);
    tg.globalCompositeOperation = 'destination-in'; tg.drawImage(f, 0, 0);
    fg.globalCompositeOperation = 'multiply'; fg.globalAlpha = 0.55; fg.drawImage(t, 0, 0); fg.globalAlpha = 1; fg.globalCompositeOperation = 'source-atop';
  }
  // bevel: bright upper edge, dark lower edge (stroke clipped to the glyph interior)
  const bev = fg.createLinearGradient(0, by - size * 0.75, 0, by);
  bev.addColorStop(0, 'rgba(255,255,250,0.95)'); bev.addColorStop(0.5, 'rgba(255,255,250,0.15)'); bev.addColorStop(0.55, 'rgba(40,36,26,0.25)'); bev.addColorStop(1, 'rgba(30,26,18,0.85)');
  fg.strokeStyle = bev; fg.lineWidth = Math.max(2, size * 0.03); fg.strokeText(text, cx, by);
  // inner chisel groove (thin centre line, reads as V-cut)
  if (o.groove) { fg.strokeStyle = rgba(o.groove, 0.35); fg.lineWidth = Math.max(1, size * 0.008); fg.strokeText(text, cx, by - size * 0.004); }
  cg.drawImage(f, 0, 0);
  // place
  g.save();
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = size * 0.45; g.globalAlpha = 0.55; g.drawImage(c, x - cx, y - by); g.globalAlpha = 1; }
  g.shadowColor = 'rgba(0,0,0,0.95)'; g.shadowBlur = size * 0.22; g.shadowOffsetY = size * 0.05;
  g.drawImage(c, x - cx, y - by);
  g.restore();
}
