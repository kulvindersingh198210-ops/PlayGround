// Procedural canvas artwork — ground inlays, sky textures, glow sprites.
import * as THREE from 'three';

const TAU = Math.PI * 2;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makeGlowTexture() {
  const c = makeCanvas(128, 128);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.62)');
  g.addColorStop(0.52, 'rgba(255,255,255,0.2)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.05)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeCloudTexture(seed = 1) {
  const S = 256;
  const c = makeCanvas(S, S);
  const x = c.getContext('2d');
  const rnd = seeded(seed);
  x.clearRect(0, 0, S, S);
  for (let i = 0; i < 14; i++) {
    const px = S * (0.28 + rnd() * 0.44);
    const py = S * (0.32 + rnd() * 0.36);
    const r = S * (0.12 + rnd() * 0.2);
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(255,255,255,${0.16 + rnd() * 0.16})`);
    g.addColorStop(0.5, `rgba(255,255,255,${0.05 + rnd() * 0.06})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makePlanetTexture() {
  const W = 512; const H = 256;
  const c = makeCanvas(W, H);
  const x = c.getContext('2d');
  const rnd = seeded(77);
  const base = x.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#6c6ad8');
  base.addColorStop(0.3, '#a98be6');
  base.addColorStop(0.52, '#f1a7c4');
  base.addColorStop(0.7, '#edb08e');
  base.addColorStop(0.88, '#8c6fd0');
  base.addColorStop(1, '#443887');
  x.fillStyle = base;
  x.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) {
    const y = rnd() * H;
    const h = 2 + rnd() * 11;
    const colors = ['rgba(255,236,214,0.22)', 'rgba(255,255,255,0.12)', 'rgba(76,48,140,0.24)', 'rgba(255,166,154,0.2)', 'rgba(102,96,213,0.28)'];
    x.fillStyle = colors[Math.floor(rnd() * colors.length)];
    x.beginPath();
    const amp = 2 + rnd() * 4;
    const ph = rnd() * TAU;
    x.moveTo(0, y + Math.sin(ph) * amp);
    for (let px = 0; px <= W; px += 16) x.lineTo(px, y + Math.sin(px * 0.021 + ph) * amp + Math.sin(px * 0.007 + ph * 2) * amp * 0.5);
    x.lineTo(W, y + h);
    for (let px = W; px >= 0; px -= 16) x.lineTo(px, y + h + Math.sin(px * 0.021 + ph) * amp);
    x.closePath();
    x.fill();
  }
  // a storm swirl
  x.save();
  x.translate(W * 0.64, H * 0.58);
  x.rotate(-0.2);
  x.fillStyle = 'rgba(255,230,205,0.32)';
  x.beginPath(); x.ellipse(0, 0, 28, 11, 0, 0, TAU); x.fill();
  x.fillStyle = 'rgba(128,84,180,0.3)';
  x.beginPath(); x.ellipse(4, 1, 16, 6, 0, 0, TAU); x.fill();
  x.restore();
  // soft night-side shading
  const shade = x.createLinearGradient(0, 0, W, 0);
  shade.addColorStop(0, 'rgba(8,9,32,0.5)');
  shade.addColorStop(0.28, 'rgba(8,9,32,0.06)');
  shade.addColorStop(0.68, 'rgba(8,9,32,0.12)');
  shade.addColorStop(1, 'rgba(8,9,32,0.6)');
  x.fillStyle = shade;
  x.fillRect(0, 0, W, H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

export function makeGroundTextures() {
  const S = 1024;
  const C = S / 2;
  const R = S * 0.488;
  const c = makeCanvas(S, S);
  const e = makeCanvas(S, S);
  const x = c.getContext('2d');
  const ex = e.getContext('2d');
  const rnd = seeded(31415);

  // ── diffuse: deep teal stone ──────────────────────────────────
  const bg = x.createRadialGradient(C * 0.82, C * 0.78, S * 0.01, C, C, R * 1.04);
  bg.addColorStop(0, '#1c4a54');
  bg.addColorStop(0.34, '#143744');
  bg.addColorStop(0.67, '#0d2539');
  bg.addColorStop(0.9, '#0a1a31');
  bg.addColorStop(1, '#071327');
  x.fillStyle = bg;
  x.fillRect(0, 0, S, S);

  // cloudy stone tonal patches
  for (let i = 0; i < 34; i++) {
    const a = rnd() * TAU; const r = Math.sqrt(rnd()) * R * 0.94;
    const px = C + Math.cos(a) * r; const py = C + Math.sin(a) * r;
    const rad = 50 + rnd() * 150;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    const palette = ['rgba(48,130,128,0.10)', 'rgba(26,40,96,0.13)', 'rgba(108,88,180,0.07)', 'rgba(255,174,120,0.045)', 'rgba(0,6,20,0.15)'];
    const col = palette[Math.floor(rnd() * palette.length)];
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, rad, 0, TAU); x.fill();
  }

  const ringRadii = [0.235, 0.38, 0.525, 0.665, 0.785, 0.915];
  const sectors = 16;

  // inlaid stone tiles (alternating half-step pattern)
  for (let s = 0; s < sectors; s++) {
    const a0 = (s / sectors) * TAU + 0.04;
    const a1 = ((s + 1) / sectors) * TAU - 0.04;
    for (let r = 1; r < ringRadii.length - 1; r++) {
      if ((s + r) % 2 === 0) {
        x.beginPath();
        x.arc(C, C, R * ringRadii[r + 1] - 4, a0, a1);
        x.arc(C, C, R * ringRadii[r] + 4, a1, a0, true);
        x.closePath();
        x.fillStyle = r % 2 === 0 ? 'rgba(255,255,255,0.024)' : 'rgba(2,8,24,0.085)';
        x.fill();
      }
    }
  }

  // cracks & engravings
  x.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const a = rnd() * TAU; const r = R * (0.45 + rnd() * 0.48);
    let px = C + Math.cos(a) * r; let py = C + Math.sin(a) * r;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 4; k++) {
      px += (rnd() - 0.5) * 28; py += (rnd() - 0.5) * 28;
      x.lineTo(px, py);
    }
    x.strokeStyle = 'rgba(2,8,22,0.35)';
    x.lineWidth = 1 + rnd() * 1.6;
    x.stroke();
  }

  // perimeter shadow
  x.beginPath(); x.arc(C, C, R * 0.985, 0, TAU); x.strokeStyle = 'rgba(5,12,34,0.75)'; x.lineWidth = 14; x.stroke();
  x.beginPath(); x.arc(C, C, R * 0.94, 0, TAU); x.strokeStyle = 'rgba(8,18,42,0.55)'; x.lineWidth = 5; x.stroke();

  function ring(ctx, r, width, color, dash) {
    ctx.save();
    ctx.beginPath(); ctx.arc(C, C, R * r, 0, TAU);
    ctx.lineWidth = width; ctx.strokeStyle = color;
    if (dash) ctx.setLineDash(dash);
    ctx.stroke();
    ctx.restore();
  }

  // metal & glow inlays (diffuse)
  ring(x, 0.915, 9, 'rgba(255,198,122,0.72)');
  ring(x, 0.891, 2, 'rgba(255,236,198,0.55)');
  ring(x, 0.944, 3, 'rgba(99,233,248,0.5)');
  ring(x, 0.785, 4.5, 'rgba(255,196,120,0.58)');
  ring(x, 0.665, 2.2, 'rgba(108,236,248,0.42)');
  ring(x, 0.525, 4.5, 'rgba(255,197,122,0.56)');
  ring(x, 0.38, 2.4, 'rgba(115,238,250,0.45)');
  ring(x, 0.235, 5, 'rgba(255,204,132,0.78)');
  ring(x, 0.212, 2, 'rgba(255,238,206,0.5)');

  // radial seams
  for (let s = 0; s < sectors; s++) {
    const a = (s / sectors) * TAU;
    x.beginPath();
    x.moveTo(C + Math.cos(a) * R * 0.235, C + Math.sin(a) * R * 0.235);
    x.lineTo(C + Math.cos(a) * R * 0.785, C + Math.sin(a) * R * 0.785);
    x.strokeStyle = 'rgba(255,205,140,0.2)';
    x.lineWidth = 2;
    x.stroke();
    // tiny gem near rim
    const ax = C + Math.cos(a + 0.09) * R * 0.86;
    const ay = C + Math.sin(a + 0.09) * R * 0.86;
    x.save(); x.translate(ax, ay); x.rotate(a + Math.PI / 4);
    x.fillStyle = s % 2 ? 'rgba(255,212,140,0.85)' : 'rgba(118,238,250,0.85)';
    x.fillRect(-3.2, -3.2, 6.4, 6.4);
    x.restore();
  }

  // rune band (32 marks)
  for (let i = 0; i < 32; i++) {
    if (i % 4 === 0) continue;
    const a = (i / 32) * TAU + TAU / 64;
    const px = C + Math.cos(a) * R * 0.86; const py = C + Math.sin(a) * R * 0.86;
    x.save(); x.translate(px, py); x.rotate(a);
    x.strokeStyle = i % 2 ? 'rgba(116,238,250,0.72)' : 'rgba(255,207,138,0.8)';
    x.lineWidth = 2.4; x.lineJoin = 'round';
    const type = i % 4;
    x.beginPath();
    if (type === 1) { x.moveTo(-3, 6); x.lineTo(4, 0); x.lineTo(-3, -6); x.lineTo(-6, 0); x.closePath(); }
    else if (type === 2) { x.moveTo(0, -7); x.lineTo(4, 5); x.lineTo(-4, 5); x.closePath(); }
    else { x.arc(0, 0, 4.5, 0.4, 5.2); x.moveTo(0, -8); x.lineTo(0, -3); }
    x.stroke();
    x.restore();
  }

  // outer compass ticks (minor)
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU;
    const r0 = R * 0.925; const r1 = R * (i % 4 === 0 ? 0.963 : 0.947);
    x.beginPath();
    x.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0);
    x.lineTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1);
    x.strokeStyle = 'rgba(255,206,140,0.28)'; x.lineWidth = i % 4 === 0 ? 2.5 : 1.5; x.stroke();
  }

  // cardinal medallions
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const px = C + Math.cos(a) * R * 0.585; const py = C + Math.sin(a) * R * 0.585;
    x.save(); x.translate(px, py); x.rotate(a);
    x.beginPath(); x.arc(0, 0, 23, 0, TAU); x.fillStyle = 'rgba(5,16,38,0.6)'; x.fill();
    x.strokeStyle = 'rgba(255,209,140,0.75)'; x.lineWidth = 3; x.stroke();
    x.beginPath(); x.arc(0, 0, 12, 0, TAU); x.strokeStyle = 'rgba(113,239,251,0.8)'; x.lineWidth = 2.5; x.stroke();
    x.fillStyle = 'rgba(255,222,166,0.85)'; x.beginPath(); x.arc(0, 0, 4, 0, TAU); x.fill();
    for (let k = 0; k < 4; k++) {
      x.rotate(Math.PI / 2);
      x.fillStyle = 'rgba(115,240,252,0.7)';
      x.fillRect(-2, -33, 4, 8);
    }
    x.restore();
  }

  // ── central sun-star medallion ────────────────────────────────
  const med = x.createRadialGradient(C, C, 0, C, C, R * 0.235);
  med.addColorStop(0, 'rgba(40,84,102,0.95)');
  med.addColorStop(0.7, 'rgba(13,34,60,0.95)');
  med.addColorStop(1, 'rgba(7,20,44,0.9)');
  x.beginPath(); x.arc(C, C, R * 0.212, 0, TAU); x.fillStyle = med; x.fill();

  // 16-point faint star
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const len = R * (i % 2 === 0 ? 0.19 : 0.115);
    const wid = i % 2 === 0 ? 0.036 : 0.022;
    x.beginPath();
    x.moveTo(C + Math.cos(a) * len, C + Math.sin(a) * len);
    x.lineTo(C + Math.cos(a + Math.PI / 2) * R * wid, C + Math.sin(a + Math.PI / 2) * R * wid);
    x.lineTo(C + Math.cos(a + Math.PI) * R * 0.028, C + Math.sin(a + Math.PI) * R * 0.028);
    x.lineTo(C + Math.cos(a - Math.PI / 2) * R * wid, C + Math.sin(a - Math.PI / 2) * R * wid);
    x.closePath();
    const grad = x.createLinearGradient(C, C, C + Math.cos(a) * len, C + Math.sin(a) * len);
    if (i % 2 === 0) { grad.addColorStop(0, 'rgba(255,240,208,0.92)'); grad.addColorStop(0.55, 'rgba(255,195,120,0.8)'); grad.addColorStop(1, 'rgba(255,160,110,0.25)'); }
    else { grad.addColorStop(0, 'rgba(160,244,255,0.8)'); grad.addColorStop(1, 'rgba(90,210,240,0.12)'); }
    x.fillStyle = grad; x.fill();
    x.strokeStyle = 'rgba(255,247,230,0.22)'; x.lineWidth = 1.2; x.stroke();
  }
  x.beginPath(); x.arc(C, C, R * 0.078, 0, TAU); x.fillStyle = 'rgba(6,16,40,0.95)'; x.fill();
  x.strokeStyle = 'rgba(255,206,136,0.9)'; x.lineWidth = 4; x.stroke();
  x.beginPath(); x.arc(C, C, R * 0.047, 0, TAU); x.strokeStyle = 'rgba(113,240,252,0.85)'; x.lineWidth = 2.4; x.stroke();
  // tiny center diamond
  x.save(); x.translate(C, C); x.rotate(Math.PI / 4);
  x.fillStyle = 'rgba(255,233,198,0.95)'; x.fillRect(-9, -9, 18, 18);
  x.restore();

  // noisy stone speckle
  for (let i = 0; i < 1900; i++) {
    const a = rnd() * TAU; const r = Math.sqrt(rnd()) * R * 0.98;
    const px = C + Math.cos(a) * r; const py = C + Math.sin(a) * r;
    const s = 0.6 + rnd() * 1.7;
    x.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${0.02 + rnd() * 0.05})` : `rgba(0,5,18,${0.08 + rnd() * 0.16})`;
    x.fillRect(px, py, s, s);
  }

  // ── emissive map ──────────────────────────────────────────────
  ex.fillStyle = '#000';
  ex.fillRect(0, 0, S, S);
  ex.lineCap = 'round';
  function glowLine(r, width, color, blur = 9) {
    ex.save();
    ex.beginPath(); ex.arc(C, C, R * r, 0, TAU);
    ex.lineWidth = width; ex.strokeStyle = color;
    ex.shadowColor = color; ex.shadowBlur = blur;
    ex.stroke(); ex.restore();
  }
  glowLine(0.944, 2.2, 'rgba(94,230,250,0.56)', 10);
  glowLine(0.915, 3.2, 'rgba(255,193,108,0.5)', 8);
  glowLine(0.785, 2.2, 'rgba(255,182,104,0.44)', 8);
  glowLine(0.665, 1.8, 'rgba(94,230,250,0.36)', 7);
  glowLine(0.525, 2.2, 'rgba(255,185,110,0.42)', 7);
  glowLine(0.38, 1.8, 'rgba(94,230,250,0.34)', 7);
  glowLine(0.235, 2.8, 'rgba(94,230,250,0.55)', 10);
  glowLine(0.212, 1.6, 'rgba(255,196,120,0.44)', 7);

  for (let i = 0; i < 32; i++) {
    if (i % 4 === 3 || i % 4 === 0) continue;
    const a = (i / 32) * TAU + TAU / 64;
    const px = C + Math.cos(a) * R * 0.86; const py = C + Math.sin(a) * R * 0.86;
    ex.save(); ex.translate(px, py); ex.rotate(a);
    ex.strokeStyle = i % 2 ? 'rgba(94,230,250,0.72)' : 'rgba(255,188,108,0.72)';
    ex.shadowColor = ex.strokeStyle; ex.shadowBlur = 6;
    ex.lineWidth = 2.6; ex.beginPath();
    const type = i % 4;
    if (type === 1) { ex.moveTo(-3, 6); ex.lineTo(4, 0); ex.lineTo(-3, -6); ex.lineTo(-6, 0); ex.closePath(); }
    else { ex.moveTo(0, -7); ex.lineTo(4, 5); ex.lineTo(-4, 5); ex.closePath(); }
    ex.stroke(); ex.restore();
  }
  for (let s = 0; s < sectors; s++) {
    const a = (s / sectors) * TAU + 0.09;
    ex.save();
    ex.translate(C + Math.cos(a) * R * 0.86, C + Math.sin(a) * R * 0.86);
    ex.rotate(a + Math.PI / 4);
    ex.fillStyle = s % 2 ? 'rgba(255,196,116,0.9)' : 'rgba(100,234,250,0.9)';
    ex.shadowColor = ex.fillStyle; ex.shadowBlur = 9;
    ex.fillRect(-3.4, -3.4, 6.8, 6.8);
    ex.restore();
  }
  // outer ticks glow
  for (let i = 0; i < 64; i += 4) {
    const a = (i / 64) * TAU;
    ex.beginPath();
    ex.moveTo(C + Math.cos(a) * R * 0.925, C + Math.sin(a) * R * 0.925);
    ex.lineTo(C + Math.cos(a) * R * 0.957, C + Math.sin(a) * R * 0.957);
    ex.strokeStyle = 'rgba(255,200,124,0.6)'; ex.lineWidth = 2.4; ex.stroke();
  }
  // star & medallion glow
  for (let i = 0; i < 16; i += 2) {
    const a = (i / 16) * TAU;
    ex.beginPath();
    ex.moveTo(C + Math.cos(a) * R * 0.18, C + Math.sin(a) * R * 0.18);
    ex.lineTo(C, C);
    ex.strokeStyle = i % 4 === 0 ? 'rgba(255,206,136,0.65)' : 'rgba(94,230,250,0.6)';
    ex.lineWidth = 2; ex.shadowColor = ex.strokeStyle; ex.shadowBlur = 8; ex.stroke();
  }
  glowLine(0.078, 2.4, 'rgba(255,196,120,0.85)', 12);
  glowLine(0.047, 2, 'rgba(94,230,250,0.85)', 12);
  // cardinal medallions
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const px = C + Math.cos(a) * R * 0.585; const py = C + Math.sin(a) * R * 0.585;
    ex.beginPath(); ex.arc(px, py, 23, 0, TAU);
    ex.strokeStyle = 'rgba(255,190,112,0.7)'; ex.lineWidth = 3; ex.shadowColor = 'rgba(255,180,100,0.8)'; ex.shadowBlur = 8; ex.stroke();
    ex.beginPath(); ex.arc(px, py, 12, 0, TAU);
    ex.strokeStyle = 'rgba(94,230,250,0.8)'; ex.shadowColor = 'rgba(94,230,250,0.9)'; ex.stroke();
    ex.beginPath(); ex.arc(px, py, 4, 0, TAU); ex.fillStyle = 'rgba(255,238,214,0.95)'; ex.fill();
    ex.shadowBlur = 0;
  }
  // soft center pool
  const eg = ex.createRadialGradient(C, C, 0, C, C, R * 0.2);
  eg.addColorStop(0, 'rgba(255,186,116,0.32)');
  eg.addColorStop(0.45, 'rgba(94,230,250,0.1)');
  eg.addColorStop(1, 'rgba(0,0,0,0)');
  ex.fillStyle = eg; ex.beginPath(); ex.arc(C, C, R * 0.2, 0, TAU); ex.fill();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(e);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}
