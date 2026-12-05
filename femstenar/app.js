/* Fem stenar — gonggi för barn 4–7 år.
   Svep upp en sten, plocka de stenar som ligger på bordet och fånga den fallande stenen.
   Ingen förlust: en missad sten studsar tillbaka och kastet görs om. */
'use strict';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 2);
let W = 0, H = 0, LAY = {};

const COL = {
  ink: '#3f3126', dim: '#7c6a56', cream: '#fff8ec',
  wood1: '#c98a4f', wood2: '#9a6231', wood3: '#7a4a22',
  wall1: '#f8ecd8', wall2: '#efdcc0',
  rim: '#f0d9b5'
};

const STONE_COLS = ['#e06d6d', '#5aa9dd', '#efc04a', '#7fc47c', '#b98ad6'];
const SND = ['Ett', 'Två', 'Tre'];

const G = {
  mode: 'intro',      // intro | spel | fest
  level: 0, per: 1, phase: 'redo', // redo | flyg | bom | klar
  stones: [], need: 0, pickedThis: 0, slotNext: 0,
  stars: 0, fest: 0, t: 0, idle: 0, bomT: 0, klarT: 0,
  hintPulse: 0, flyStone: null, confetti: [], caught: 0, lastHint: -99
};

let audioCtx = null;
function unlockAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}
function tone(f, dur, vol, type, slide) {
  if (!audioCtx) return;
  try {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, audioCtx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(60, slide), audioCtx.currentTime + dur);
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(vol || 0.16, audioCtx.currentTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur + 0.03);
  } catch (e) {}
}
function say(text, nu) {
  if (window.__rost && window.__rost(text, !!nu)) return;
}
function pling() { tone(880, 0.16, 0.14, 'sine', 1320); setTimeout(() => tone(1320, 0.2, 0.1, 'sine'), 70); }
function knuff() { tone(320, 0.12, 0.12, 'triangle', 220); }
function studs() { tone(180, 0.18, 0.1, 'sine', 110); }

/* ---------- layout ---------- */
function layout() {
  W = Math.max(300, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
  const land = W > H;
  const tableTop = land ? H * 0.17 : H * 0.30;
  const tableBot = land ? H * 0.93 : H * 0.95;
  const range = tableBot - tableTop;
  const R = Math.max(24, Math.min(W, H) * 0.052);
  LAY = {
    land, tableTop, tableBot, range, R,
    tableL: W * 0.02, tableR: W * 0.98,
    cx: W * (land ? 0.50 : 0.50),
    cy: tableTop + range * (land ? 0.55 : 0.42),
    sx: W * (land ? 0.30 : 0.31),
    sy: range * (land ? 0.22 : 0.15),
    bx: land ? W * 0.83 : W * 0.50,
    by: land ? tableBot - range * 0.09 : tableBot - H * 0.055,
    bowlR: R * 2.2,
    kx: W * (land ? 0.13 : 0.16),
    kfeet: tableTop + (land ? H * 0.015 : H * 0.012),
    ksize: Math.min(W, H) * (land ? 0.20 : 0.21),
    hintY: land ? tableBot - range * 0.13 : tableBot - H * 0.21,
    hintX: land ? W * 0.17 : W * 0.5
  };
  if (G.stones.length) placeraOm();
}

const SPOTS = [[-0.92, -0.30], [-0.10, -0.86], [0.92, -0.24], [-0.48, 0.62], [0.52, 0.66]];
function stoneSpot(i) {
  const p = SPOTS[i % SPOTS.length];
  return { x: LAY.cx + p[0] * LAY.sx, y: LAY.cy + p[1] * LAY.sy };
}

function placeraOm() {
  // Efter rotation: hem-positioner räknas om, stenar i skålen får ny plats.
  G.stones.forEach((s, i) => {
    if (s.inBowl) { const p = bowlSlot(s.slot); s.x = p.x; s.y = p.y; }
    else if (!s.fly && !s.pick) { const p = stoneSpot(i); s.hx = p.x; s.hy = p.y; s.x = p.x; s.y = p.y; }
  });
  if (G.flyStone && G.flyStone.fly) {
    const f = G.flyStone.fly;
    f.startY = LAY.tableTop + LAY.range * (LAY.land ? 0.62 : 0.55);
  }
}

function bowlSlot(n) {
  const rs = LAY.R * 0.38;
  const sp = rs * 2.02;
  return { x: LAY.bx - 2 * sp + n * sp, y: LAY.by - LAY.R * 0.02 };
}

/* ---------- spel ---------- */
function nyRunda(level) {
  G.level = level;
  G.per = [1, 2, 3][level] || 1;
  G.phase = 'redo'; G.need = 0; G.pickedThis = 0; G.slotNext = 0;
  G.flyStone = null; G.idle = 0; G.bomT = 0; G.klarT = 0; G.levelSagd = false;
  G.stones = [];
  for (let i = 0; i < 5; i++) {
    const p = stoneSpot(i);
    G.stones.push({
      x: p.x, y: p.y, hx: p.x, hy: p.y, r: LAY.R,
      ang: (i * 1.9) % 6.283, seed: i * 17 + 5,
      col: STONE_COLS[i], inBowl: false, slot: -1, pick: null, fly: null, wob: 0
    });
  }
  const namn = ['', 'Ta två stenar!', 'Ta tre stenar!'][level];
  if (namn) say(namn);
}

function tableCount() {
  return G.stones.filter(s => !s.inBowl && !s.fly && !s.pick).length;
}
function bowlCount() {
  return G.stones.filter(s => s.inBowl).length;
}

function doToss() {
  if (G.mode !== 'spel' && G.mode !== 'fest') return;
  if (G.phase !== 'redo' && G.phase !== 'bom') return;
  const s = G.stones.find(o => !o.inBowl && !o.fly && !o.pick);
  if (!s) return;
  G.bomT = 0;
  const per = G.mode === 'fest' ? 0 : G.per;
  const rest = G.stones.filter(o => !o.inBowl && !o.fly && !o.pick && o !== s).length;
  G.need = Math.min(per, rest);
  G.pickedThis = 0;
  const T = Math.max(2.2, 1.9 + 0.85 * G.need) * (G.mode === 'fest' ? 1.0 : 1);
  const J = Math.min(H * 0.40, 330);
  s.fly = {
    x: s.x, y: s.y, startY: s.y, vx: (Math.random() - 0.5) * 40,
    vy: -4 * J / T, g: 8 * J / (T * T), t: 0, T: T
  };
  G.flyStone = s;
  G.phase = 'flyg';
  G.idle = 0;
  tone(300, 0.22, 0.1, 'triangle', 640);
  if (G.need === 0) setTimeout(() => { if (G.phase === 'flyg') say('Fånga stenen!'); }, 400);
}

function tapStone(s) {
  if (G.mode === 'fest') {
    if (G.phase === 'redo' || G.phase === 'bom') {
      // fri lek: tryck på en sten = kasta den
      doTossFrom(s);
    }
    return;
  }
  if (G.phase === 'redo') {
    if (G.t - G.lastHint > 3) { G.lastHint = G.t; say('Svep upp en sten och fånga den igen!'); }
    knuff(); s.wob = 1;
    return;
  }
  if (G.phase !== 'flyg') return;
  if (s.inBowl || s.fly || s.pick) return;
  if (G.pickedThis >= G.need) { s.wob = 1; knuff(); return; }
  s.pick = { x0: s.x, y0: s.y, t: 0 };
  s.slot = G.slotNext++;
  G.pickedThis++;
  G.idle = 0;
  const n = G.pickedThis;
  tone(520 + n * 120, 0.12, 0.13, 'sine', 760 + n * 120);
  if (SND[n - 1]) say(SND[n - 1]);
  if (G.pickedThis >= G.need) setTimeout(() => { if (G.phase === 'flyg') say('Fånga stenen!'); }, 260);
}

function doTossFrom(s) {
  // fest: kasta en bestämd sten
  if (G.phase !== 'redo' && G.phase !== 'bom') return;
  if (s.inBowl || s.fly || s.pick) return;
  const T = 2.0, J = Math.min(H * 0.40, 330);
  s.fly = { x: s.x, y: s.y, startY: s.y, vx: (Math.random() - 0.5) * 40, vy: -4 * J / T, g: 8 * J / (T * T), t: 0, T: T };
  G.flyStone = s; G.phase = 'flyg'; G.need = 0; G.pickedThis = 0;
  tone(300, 0.22, 0.1, 'triangle', 640);
}

function tryCatch() {
  const s = G.flyStone;
  if (!s || !s.fly || G.phase !== 'flyg') return false;
  if (G.mode !== 'fest' && G.pickedThis < G.need) {
    s.wob = 1; knuff();
    if (G.t - G.lastHint > 2) { G.lastHint = G.t; say('Ta stenen som ligger på bordet.'); }
    return false;
  }
  const fx = s.fly.x, fy = s.fly.y;
  s.fly = null;
  G.flyStone = null;
  pling();
  if (G.mode === 'fest') {
    G.caught++;
    const p = stoneSpot(G.caught % 5);
    s.x = p.x; s.y = p.y; s.hx = p.x; s.hy = p.y;
    G.phase = 'redo';
    if (G.caught % 3 === 0) say('Snyggt fångat!');
    G.stars = Math.min(3, G.stars);
    return true;
  }
  s.inBowl = true;
  s.slot = G.slotNext++;
  s.x = fx; s.y = fy;
  s.pick = { x0: fx, y0: fy, t: 0 };
  G.phase = 'klar';
  G.klarT = 0;
  return true;
}

function levelKlart() {
  G.phase = 'klar';
  G.stars = Math.max(G.stars, G.level + 1);
  tone(660, 0.16, 0.14); setTimeout(() => tone(880, 0.16, 0.14), 120); setTimeout(() => tone(1320, 0.3, 0.13), 250);
  if (G.level < 2) say('Alla fem i skålen!');
}

function tillFest() {
  G.mode = 'fest';
  G.fest = 0;
  G.phase = 'redo';
  G.flyStone = null;
  G.stones.forEach((s, i) => {
    s.inBowl = false; s.pick = null; s.fly = null; s.slot = -1;
    const p = stoneSpot(i); s.x = p.x; s.y = p.y; s.hx = p.x; s.hy = p.y;
  });
  G.confetti = [];
  for (let i = 0; i < 70; i++) {
    G.confetti.push({
      x: Math.random() * W, y: -Math.random() * H * 0.8,
      vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 140,
      r: 3 + Math.random() * 5, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 6,
      col: STONE_COLS[i % STONE_COLS.length]
    });
  }
  say('Nu är det fest!');
}

function tillIntro() {
  G.mode = 'intro'; G.stars = 0; G.level = 0; G.confetti = []; G.caught = 0;
  G.phase = 'redo';
  G.stones = [];
  for (let i = 0; i < 5; i++) {
    const p = stoneSpot(i);
    G.stones.push({ x: p.x, y: p.y, hx: p.x, hy: p.y, r: LAY.R, ang: (i * 1.9) % 6.283, seed: i * 17 + 5, col: STONE_COLS[i], inBowl: false, slot: -1, pick: null, fly: null, wob: 0 });
  }
}

/* ---------- uppdatering ---------- */
function update(dt) {
  G.t += dt;
  G.idle += dt;
  G.stones.forEach(s => {
    if (s.wob > 0) s.wob = Math.max(0, s.wob - dt * 4);
    if (s.pick) {
      s.pick.t += dt / 0.34;
      if (s.pick.t >= 1) {
        s.pick = null; s.inBowl = true;
        if (G.mode !== 'fest') {
          const p = bowlSlot(s.slot);
          s.x = p.x; s.y = p.y;
        }
      } else {
        const p = bowlSlot(s.slot >= 0 ? s.slot : 0);
        const k = s.pick.t < 0.5 ? s.pick.t / 0.5 : 1;
        s.x = s.pick.x0 + (p.x - s.pick.x0) * k;
        s.y = s.pick.y0 + (p.y - s.pick.y0) * k - Math.sin(k * Math.PI) * LAY.R * 2.2;
      }
    }
    if (s.fly) {
      const f = s.fly;
      f.t += dt;
      f.vy += f.g * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y >= f.startY && f.vy > 0 && f.t > 0.25) {
        // missad fångst: studsa tillbaka
        s.fly = null; s.x = Math.max(LAY.tableL + s.r, Math.min(LAY.tableR - s.r, f.x));
        s.y = f.startY; s.hx = s.x; s.hy = s.y;
        G.flyStone = null;
        G.phase = 'bom'; G.bomT = 0;
        studs();
        if (G.mode !== 'fest') say('Nästan! Prova igen.');
      }
    }
  });

  if (G.phase === 'bom') {
    G.bomT += dt;
    if (G.bomT > 1.5) { G.phase = 'redo'; doToss(); }
  }
  if (G.phase === 'klar') {
    G.klarT += dt;
    if (G.mode === 'spel') {
      if (bowlCount() >= 5) {
        if (!G.levelSagd) { G.levelSagd = true; levelKlart(); }
        if (G.klarT > 2.6) {
          G.klarT = 0; G.levelSagd = false;
          if (G.level < 2) nyRunda(G.level + 1);
          else tillFest();
        }
      } else if (G.klarT > 0.9) {
        G.phase = 'redo'; G.idle = 0;
      }
    } else {
      G.phase = 'redo';
    }
  }
  if (G.mode === 'spel' && G.phase === 'redo' && G.idle > 5) {
    if (G.t - G.lastHint > 7) { G.lastHint = G.t; say('Svep upp en sten och fånga den igen!'); }
  }
  G.confetti.forEach(c => {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.y > H + 20) { c.y = -20; c.x = Math.random() * W; }
  });
}

/* ---------- ritning ---------- */
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(str, x, y, size, col, align, weight) {
  ctx.font = (weight || 'bold') + ' ' + size + 'px ui-rounded, "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col || COL.ink;
  ctx.fillText(str, x, y);
}
function measure(str, size, weight) {
  ctx.font = (weight || 'bold') + ' ' + size + 'px ui-rounded, "Trebuchet MS", system-ui, sans-serif';
  return ctx.measureText(str).width;
}

function drawBakgrund() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COL.wall1);
  g.addColorStop(1, COL.wall2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // tapetränder
  ctx.fillStyle = 'rgba(200,170,130,0.16)';
  const step = Math.max(46, W / 12);
  for (let x = step * 0.5; x < W; x += step) ctx.fillRect(x, 0, step * 0.22, LAY.tableTop + 40);
}

function drawBord() {
  const y0 = LAY.tableTop, y1 = LAY.tableBot;
  // bordsskiva
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, COL.wood1);
  g.addColorStop(0.55, COL.wood2);
  g.addColorStop(1, COL.wood3);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(LAY.tableL, y0);
  ctx.lineTo(LAY.tableR, y0);
  ctx.lineTo(LAY.tableR, y1 - 18);
  ctx.quadraticCurveTo(LAY.tableR, y1, LAY.tableR - 20, y1);
  ctx.lineTo(LAY.tableL + 20, y1);
  ctx.quadraticCurveTo(LAY.tableL, y1, LAY.tableL, y1 - 18);
  ctx.closePath();
  ctx.fill();
  // bakkant
  ctx.fillStyle = 'rgba(255,235,205,0.35)';
  ctx.fillRect(LAY.tableL, y0, LAY.tableR - LAY.tableL, 4);
  // träådring
  ctx.strokeStyle = 'rgba(90,50,20,0.16)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 7; i++) {
    const y = y0 + (y1 - y0) * (i / 7);
    ctx.beginPath();
    for (let x = LAY.tableL; x <= LAY.tableR; x += 24) {
      const yy = y + Math.sin(x * 0.012 + i) * 3;
      if (x === LAY.tableL) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

function drawKotten() {
  const s = LAY.ksize;
  const wave = 0.5 + 0.5 * Math.sin(G.t * 2.4);
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = 'rgba(70,40,20,0.18)';
  ctx.beginPath();
  ctx.ellipse(LAY.kx, LAY.kfeet + 2, s * 0.22, s * 0.05, 0, 0, 6.283);
  ctx.fill();
  ctx.restore();
  if (window.KOTTEN) KOTTEN.drawAtFeet(ctx, LAY.kx, LAY.kfeet, s, { wave: wave * 0.7 });
}

function drawSten(s, x, y, r, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  const n = 8;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const rr2 = r * (0.90 + 0.11 * Math.sin(k * 2.3 + s.seed));
    const px = Math.cos(a) * rr2, py = Math.sin(a) * rr2 * 0.92;
    if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = s.col;
  ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.10);
  ctx.strokeStyle = 'rgba(60,35,20,0.35)';
  ctx.stroke();
  // glans
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, -r * 0.32, r * 0.30, r * 0.17, -0.6, 0, 6.283);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
  ctx.restore();
}

function drawSkal() {
  const bx = LAY.bx, by = LAY.by, rx = LAY.bowlR, ry = LAY.R * 0.72;
  // bakre kant + insida
  ctx.beginPath();
  ctx.ellipse(bx, by, rx, ry, 0, 0, 6.283);
  ctx.fillStyle = '#6b4322';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(bx, by - ry * 0.10, rx * 0.88, ry * 0.78, 0, 0, 6.283);
  ctx.fillStyle = '#8a5a2f';
  ctx.fill();
}

function drawSkalFram() {
  const bx = LAY.bx, by = LAY.by, rx = LAY.bowlR, ry = LAY.R * 0.72;
  ctx.beginPath();
  ctx.ellipse(bx, by, rx, ry, 0, 0.05, Math.PI - 0.05);
  ctx.strokeStyle = COL.rim;
  ctx.lineWidth = Math.max(7, LAY.R * 0.30);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(bx, by, rx + LAY.R * 0.14, ry + LAY.R * 0.12, 0, 0.05, Math.PI - 0.05);
  ctx.strokeStyle = 'rgba(90,55,25,0.35)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawStjarna(x, y, r, fylld, alfa) {
  ctx.save();
  ctx.globalAlpha = alfa === undefined ? 1 : alfa;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fylld ? '#f6c445' : 'rgba(255,248,236,0.55)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = fylld ? '#c8912a' : 'rgba(120,95,60,0.45)';
  ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  const s = Math.max(13, Math.min(W, H) * 0.026);
  // nivåpill
  const label = G.mode === 'fest' ? 'Fri lek' : ['Ta en sten', 'Ta två stenar', 'Ta tre stenar'][G.level];
  const w = measure(label, s) + s * 2.0;
  const py = s * 1.5;
  ctx.fillStyle = 'rgba(255,248,236,0.94)';
  rr(W / 2 - w / 2, py - s * 0.95, w, s * 1.9, s * 0.95);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,115,70,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  text(label, W / 2, py + 1, s, COL.ink);

  // stjärnor uppe till höger
  const r = s * 0.62;
  for (let i = 0; i < 3; i++) {
    drawStjarna(W - s * 1.2 - (2 - i) * (r * 2.5), py, r, i < G.stars, 1);
  }
  // antal i skålen som prickar
  if (G.mode === 'spel') {
    const n = bowlCount();
    const dr = s * 0.22;
    const x0 = Math.max(s * 1.3, 84 + dr);   // till höger om Kottens hörn (80 × 80)
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x0 + i * dr * 2.8, py, dr, 0, 6.283);
      ctx.fillStyle = i < n ? '#e06d6d' : 'rgba(120,95,60,0.22)';
      ctx.fill();
    }
  }
}

function drawHint() {
  if (G.mode !== 'spel' || G.phase !== 'redo') return;
  const s = Math.max(14, Math.min(W, H) * 0.028);
  const pulse = 0.5 + 0.5 * Math.sin(G.t * 3.4);
  const x = LAY.hintX, y = LAY.hintY;
  ctx.save();
  ctx.globalAlpha = 0.75 + 0.25 * pulse;
  const w = measure('Svep upp!', s) + s * 2.4;
  ctx.fillStyle = 'rgba(255,248,236,0.92)';
  rr(x - w / 2, y - s * 1.5, w, s * 3.0, s * 1.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,115,70,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  text('Svep upp!', x + s * 0.35, y, s, COL.ink);
  // pil
  const ax = x - w / 2 + s * 0.95, ay = y + Math.sin(G.t * 4) * s * 0.18;
  ctx.beginPath();
  ctx.moveTo(ax, ay + s * 0.55);
  ctx.lineTo(ax, ay - s * 0.55);
  ctx.lineWidth = s * 0.28; ctx.strokeStyle = '#c06a2f'; ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ax - s * 0.42, ay - s * 0.18);
  ctx.lineTo(ax, ay - s * 0.62);
  ctx.lineTo(ax + s * 0.42, ay - s * 0.18);
  ctx.stroke();
  ctx.restore();
}

function drawSpel() {
  drawBakgrund();
  drawKotten();
  drawBord();
  drawSkal();
  // stenar i skålen
  G.stones.forEach(s => { if (s.inBowl && !s.pick) drawSten(s, s.x, s.y, s.r * 0.38, s.ang); });
  drawSkalFram();
  // skuggor + stenar på bordet
  G.stones.forEach(s => {
    if ((s.inBowl && !s.pick) || s.fly) return;
    if (!s.pick) {
      ctx.fillStyle = 'rgba(70,40,15,0.22)';
      ctx.beginPath();
      ctx.ellipse(s.x + s.r * 0.10, s.y + s.r * 0.42, s.r * 0.92, s.r * 0.34, 0, 0, 6.283);
      ctx.fill();
    }
    const wob = s.wob > 0 ? Math.sin(G.t * 40) * s.wob * 5 : 0;
    drawSten(s, s.x + wob, s.y, s.r, s.ang);
  });
  // flygande sten
  const f = G.flyStone;
  if (f && f.fly) {
    const fl = f.fly;
    const h = Math.max(0, fl.startY - fl.y);
    ctx.fillStyle = 'rgba(70,40,15,' + Math.max(0.05, 0.22 - h / (H * 3)) + ')';
    ctx.beginPath();
    ctx.ellipse(fl.x, fl.startY + f.r * 0.42, f.r * (1 - Math.min(0.5, h / (H * 2))), f.r * 0.3, 0, 0, 6.283);
    ctx.fill();
    // svans
    ctx.save();
    ctx.globalAlpha = 0.35;
    for (let i = 1; i <= 4; i++) {
      const ty = fl.y + (fl.vy) * 0.012 * i;
      ctx.beginPath();
      ctx.arc(fl.x - fl.vx * 0.012 * i, ty, f.r * (1 - i * 0.16), 0, 6.283);
      ctx.fillStyle = f.col;
      ctx.fill();
    }
    ctx.restore();
    if (G.mode === 'spel' && G.pickedThis >= G.need) {
      const pu = 0.5 + 0.5 * Math.sin(G.t * 8);
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, f.r * (1.55 + pu * 0.16), 0, 6.283);
      ctx.strokeStyle = 'rgba(246,196,69,' + (0.55 + pu * 0.45) + ')';
      ctx.lineWidth = Math.max(4, f.r * 0.16);
      ctx.stroke();
    }
    drawSten(f, fl.x, fl.y, f.r, f.ang + fl.t * 3);
  }
  drawHUD();
  drawHint();
  if (G.phase === 'klar' && G.mode === 'spel' && bowlCount() >= 5) drawKlarRuta();
}

function drawKlarRuta() {
  const s = Math.max(18, Math.min(W, H) * 0.045);
  const w = Math.min(W * 0.72, s * 12), h = s * 3.6;
  const x = W / 2 - w / 2, y = H * 0.40 - h / 2;
  ctx.save();
  ctx.globalAlpha = Math.min(1, G.klarT * 2);
  ctx.fillStyle = 'rgba(255,248,236,0.97)';
  rr(x, y, w, h, s * 1.2); ctx.fill();
  ctx.strokeStyle = 'rgba(150,115,70,0.4)'; ctx.lineWidth = 3; ctx.stroke();
  text('Alla fem i skålen!', W / 2, y + h * 0.40, s * 0.78, COL.ink);
  const rad = s * 0.95;
  const cy = y + h - rad - s * 0.35;
  ctx.beginPath(); ctx.arc(W / 2, cy, rad, 0, 6.283);
  ctx.fillStyle = '#7fc47c'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W / 2 - rad * 0.34, cy + rad * 0.02);
  ctx.lineTo(W / 2 - rad * 0.08, cy + rad * 0.30);
  ctx.lineTo(W / 2 + rad * 0.38, cy - rad * 0.28);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = rad * 0.22; ctx.lineCap = 'round'; ctx.stroke();
  ctx.restore();
}

function drawIntro() {
  drawBakgrund();
  drawKotten();
  drawBord();
  G.stones.forEach(s => {
    ctx.fillStyle = 'rgba(70,40,15,0.22)';
    ctx.beginPath(); ctx.ellipse(s.x + s.r * 0.10, s.y + s.r * 0.42, s.r * 0.92, s.r * 0.34, 0, 0, 6.283); ctx.fill();
    drawSten(s, s.x, s.y, s.r, s.ang);
  });
  const s = Math.max(20, Math.min(W, H) * 0.058);
  text('Fem stenar', W / 2, H * 0.12, s * 1.5, COL.ink);
  text('Svep upp – plocka – fånga', W / 2, H * 0.12 + s * 1.6, s * 0.62, COL.dim, 'center', '600');
  // stor rund startknapp
  const r = Math.min(W, H) * 0.10;
  const cx = W / 2, cy = H * 0.77;
  const pu = 1 + 0.035 * Math.sin(G.t * 6.2);
  ctx.save();
  ctx.shadowColor = 'rgba(60,30,10,0.30)';
  ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.beginPath(); ctx.arc(cx, cy, r * pu, 0, 6.283);
  ctx.fillStyle = '#e07a3c'; ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.28, cy - r * 0.38);
  ctx.lineTo(cx + r * 0.42, cy);
  ctx.lineTo(cx - r * 0.28, cy + r * 0.38);
  ctx.closePath();
  ctx.fillStyle = '#fff8ec'; ctx.fill();
  text('SPELA', cx, cy + r * 1.35, s * 0.62, COL.ink);
  G.startBtn = { x: cx, y: cy, r: r * 1.15 };
}

function drawFest() {
  drawBakgrund();
  drawKotten();
  drawBord();
  drawSkal();
  G.stones.forEach(s => { if (s.inBowl && !s.pick) drawSten(s, s.x, s.y, s.r * 0.38, s.ang); });
  drawSkalFram();
  G.stones.forEach(s => {
    if (s.inBowl || s.fly) return;
    if (!s.pick) {
      ctx.fillStyle = 'rgba(70,40,15,0.22)';
      ctx.beginPath(); ctx.ellipse(s.x + s.r * 0.10, s.y + s.r * 0.42, s.r * 0.92, s.r * 0.34, 0, 0, 6.283); ctx.fill();
    }
    const wob = s.wob > 0 ? Math.sin(G.t * 40) * s.wob * 5 : 0;
    drawSten(s, s.x + wob, s.y, s.r, s.ang);
  });
  const f = G.flyStone;
  if (f && f.fly) {
    const fl = f.fly;
    ctx.fillStyle = 'rgba(70,40,15,0.16)';
    ctx.beginPath(); ctx.ellipse(fl.x, fl.startY + f.r * 0.42, f.r * 0.8, f.r * 0.28, 0, 0, 6.283); ctx.fill();
    drawSten(f, fl.x, fl.y, f.r, f.ang + fl.t * 3);
  }
  G.confetti.forEach(c => {
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.col;
    ctx.fillRect(-c.r, -c.r * 0.6, c.r * 2, c.r * 1.2);
    ctx.restore();
  });
  const s = Math.max(16, Math.min(W, H) * 0.04);
  const w = measure('Bra jobbat!', s * 1.1) + s * 2;
  ctx.fillStyle = 'rgba(255,248,236,0.95)';
  rr(W / 2 - w / 2, H * 0.075 - s, w, s * 2, s);
  ctx.fill();
  text('Bra jobbat!', W / 2, H * 0.075, s * 1.1, COL.ink);
  // igen-knapp nere till vänster
  const r = Math.min(W, H) * 0.085;
  const cx = Math.max(r + 18, W * 0.13), cy = LAY.tableBot - r - s * 1.6;
  const pu = 1 + 0.035 * Math.sin(G.t * 6.2);
  ctx.save();
  ctx.shadowColor = 'rgba(60,30,10,0.30)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r * pu, 0, 6.283);
  ctx.fillStyle = '#7fc47c'; ctx.fill();
  ctx.restore();
  // cirkelpil
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.46, -0.6, 4.2);
  ctx.strokeStyle = '#fff8ec'; ctx.lineWidth = r * 0.17; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath();
  const ax = cx + Math.cos(-0.6) * r * 0.46, ay = cy + Math.sin(-0.6) * r * 0.46;
  ctx.moveTo(ax - r * 0.16, ay - r * 0.20);
  ctx.lineTo(ax + r * 0.06, ay + r * 0.10);
  ctx.lineTo(ax - r * 0.28, ay + r * 0.14);
  ctx.closePath(); ctx.fillStyle = '#fff8ec'; ctx.fill();
  text('En gång till', cx, cy + r * 1.42, s * 0.62, COL.ink);
  G.igenBtn = { x: cx, y: cy, r: r * 1.2 };
}

function draw() {
  try {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (G.mode === 'intro') drawIntro();
    else if (G.mode === 'fest') drawFest();
    else drawSpel();
  } catch (e) {
    (window.__errs = window.__errs || []).push(String(e && e.message));
  }
}

/* ---------- inmatning ---------- */
let ptr = null;
function pos(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function hitSten(p) {
  let best = null, bd = 1e9;
  G.stones.forEach(s => {
    if (s.inBowl || s.pick) return;
    const x = s.fly ? s.fly.x : s.x, y = s.fly ? s.fly.y : s.y;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < s.r * 2.0 && d < bd) { bd = d; best = s; }
  });
  return best;
}

cv.addEventListener('pointerdown', (e) => {
  unlockAudio();
  e.preventDefault();
  const p = pos(e);
  ptr = { x0: p.x, y0: p.y, x: p.x, y: p.y, t0: performance.now(), swiped: false };
  if (G.mode === 'intro') {
    if (G.startBtn && Math.hypot(p.x - G.startBtn.x, p.y - G.startBtn.y) < G.startBtn.r) {
      G.mode = 'spel'; G.stars = 0;
      nyRunda(0);
      say('Svep upp en sten och fånga den igen!');
    }
    return;
  }
  if (G.mode === 'fest') {
    if (G.igenBtn && Math.hypot(p.x - G.igenBtn.x, p.y - G.igenBtn.y) < G.igenBtn.r) {
      G.mode = 'spel'; G.stars = 0; G.caught = 0;
      nyRunda(0);
      return;
    }
    const s = hitSten(p);
    if (s && s.fly) tryCatch();
    else if (s) tapStone(s);
    return;
  }
  if (G.phase === 'flyg') {
    const f = G.flyStone;
    if (f && f.fly) {
      const d = Math.hypot(p.x - f.fly.x, p.y - f.fly.y);
      if (d < Math.max(70, f.r * 2.2)) { tryCatch(); return; }
    }
    const s = hitSten(p);
    if (s) { tapStone(s); return; }
    return;
  }
  if (G.phase === 'redo' || G.phase === 'bom') {
    const s = hitSten(p);
    if (s) tapStone(s);
  }
}, { passive: false });

cv.addEventListener('pointermove', (e) => {
  if (!ptr || ptr.swiped) return;
  const p = pos(e);
  ptr.x = p.x; ptr.y = p.y;
  if (G.phase === 'redo' || G.phase === 'bom') {
    if (ptr.y0 - p.y > Math.max(40, H * 0.06)) {
      ptr.swiped = true;
      doToss();
    }
  }
}, { passive: true });

cv.addEventListener('pointerup', (e) => { ptr = null; }, { passive: true });
cv.addEventListener('pointercancel', () => { ptr = null; }, { passive: true });

window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 250));

/* ---------- loop ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

layout();
tillIntro();
requestAnimationFrame(frame);

/* ---------- testkrok ---------- */
window.__fs = {
  state: () => ({
    mode: G.mode, level: G.level, phase: G.phase, need: G.need, picked: G.pickedThis,
    bowl: bowlCount(), stars: G.stars, caught: G.caught,
    fly: G.flyStone && G.flyStone.fly ? { x: Math.round(G.flyStone.fly.x), y: Math.round(G.flyStone.fly.y), vy: Math.round(G.flyStone.fly.vy) } : null,
    stenar: G.stones.map(s => ({ x: Math.round(s.x), y: Math.round(s.y), inBowl: !!s.inBowl, fly: !!s.fly }))
  }),
  start: () => { G.mode = 'spel'; G.stars = 0; nyRunda(0); },
  level: (n) => { G.mode = 'spel'; G.stars = n; nyRunda(n); },
  tick: (n) => { for (let i = 0; i < (n || 30); i++) update(0.033); return G.phase; },
  toss: () => doToss(),
  pick: (i) => {
    const lista = G.stones.filter(o => !o.inBowl && !o.fly && !o.pick);
    const s = lista[i || 0];
    if (s) tapStone(s);
    return !!s;
  },
  catchFly: () => tryCatch(),
  fest: () => tillFest(),
  layout: () => layout(),
  rects: () => ({ W, H, R: LAY.R, tableTop: LAY.tableTop, tableBot: LAY.tableBot, bowl: { x: LAY.bx, y: LAY.by }, kotten: { x: LAY.kx, y: LAY.kfeet, s: LAY.ksize } })
};
