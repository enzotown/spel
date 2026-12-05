/* Kendama — kula i kopp. Det japanska lekspelet (けん玉) för barn 4–7 år.
   Kulan hänger i ett snöre från kendaman och vilar på bordet. Barnet sveper upp
   kulan, följer den med blicken och flyttar kendaman så att koppen står under
   kulan när den faller ner. Fyra steg: stor kopp, stor kopp med sidvind,
   liten kopp, spetsen — sedan fest där allt får göras hur många gånger som helst.

   Tränar: öga–hand-koordination, att följa ett föremål i rörelse, uppskatta
   kraft (hur hårt svepet är) och tålamod. Ingen förlust, ingen klocka, ingen läsning.
   Lgr22: matematik (rörelse, bana, läge), motorik, språk.
   Innehållet är AI-skrivet när spelet byggdes; inget skickas någonstans när barnet spelar. */

'use strict';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');

const COL = {
  ink: '#43382f', dim: '#8a7c68', cream: '#fffaf3',
  wall: '#f3e3c6', wallD: '#e6d0ad', wallL: '#fbf1de',
  wood: '#d9a35f', woodD: '#a8722f', woodL: '#f0cf9a', woodDD: '#7d4f1e',
  table: '#c98f52', tableD: '#a06f39', tableL: '#e5b478',
  mint: '#7bcbb6', mintD: '#4fae94', coral: '#ef8064', coralD: '#c9553f',
  blue: '#6fb3d6', blueD: '#3d7f9c',
  star: '#f7c948', starD: '#dfa616', dark: '#3b2f2a',
  string: '#f6ecd6', stringD: '#c9b48c'
};

const ROST = {
  start: 'Kula i koppen!',
  dra: 'Svep upp kulan och fånga den i koppen!',
  kort: 'Svep längre!',
  nastan: 'Nästan! Prova igen.',
  ratt: 'Rätt i koppen!',
  hint: 'Titta på den streckade linjen.',
  alla: 'Alla fyra klara!',
  fest: 'Nu får du leka hur mycket du vill!',
  bra: 'Bra jobbat!',
  igen: 'En gång till!'
};

const GRAV = 1600;            /* px/s² */
const V0_MIN = 900, V0_SPANN = 330;

/* fyra steg: koppen blir mindre, vinden tar kulan åt sidan, sist spetsen */
const NIVÅER = [
  { ko: 1.00, drift: 0, spets: false, rop: 'Stor kopp!' },
  { ko: 1.00, drift: 150, spets: false, rop: 'Nu blåser kulan åt sidan!' },
  { ko: 0.62, drift: -165, spets: false, rop: 'Lilla koppen!' },
  { ko: 0.00, drift: 110, spets: true, rop: 'Nu gäller spetsen!' }
];
const ANTAL = NIVÅER.length;

/* ---------------- tillstånd ---------------- */
let W = 0, H = 0, DPR = 1, T0 = performance.now();
const L = {};
const G = {
  screen: 'intro', fas: 'spel', t: 0,
  runda: 0, klar: 0, misses: 0, hint: false,
  ken: { x: 0 },
  ball: { x: 0, y: 0, vx: 0, vy: 0, state: 'vila' },
  drag: null, hits: [], conf: [], gnistor: [], timers: [],
  rundaToken: 0, spetsGlod: 0, koppGlod: 0, senMiss: 0
};
window.__errs = [];

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, k) { return a + (b - a) * k; }
function later(sec, fn) { G.timers.push({ at: G.t + sec, fn: fn }); }

/* ---------------- canvas och layout ---------------- */
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  W = Math.max(300, window.innerWidth || 300);
  H = Math.max(300, window.innerHeight || 300);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  layout();
  placeraEfterLayout();
}

function layout() {
  L.portrait = H >= W;
  L.topBar = Math.max(78, H * 0.145);
  L.pad = clamp(W * 0.035, 10, 28);
  L.tableY = H - clamp(H * 0.12, 76, 140);
  L.kenH = clamp(Math.min(W, H) * 0.30, 130, 250);
  L.kenTop = L.tableY - L.kenH;
  L.baseCupR = clamp(Math.min(W, H) * 0.072, 30, 56);
  L.ballR = clamp(Math.min(W, H) * 0.032, 13, 28);
  L.kenW = clamp(L.baseCupR * 0.52, 22, 40);
  L.hangOff = L.ballR * 2.0;
  L.kottenS = clamp(Math.min(W, H) * 0.135, 50, 108);
  L.kottenX = L.kottenS * 0.50 + 6;
  L.kottenY = H - 4;
  L.trackMin = Math.max(L.pad + L.baseCupR, L.kottenX + L.kottenS * 0.62);
  L.trackMax = W - L.pad - L.hangOff - L.ballR - 4;
  L.starR = clamp(L.topBar * 0.15, 9, 17);
  L.helpR = clamp(L.topBar * 0.24, 16, 24);
  L.helpX = W - L.pad * 0.5 - L.helpR;
  L.helpY = L.topBar * 0.5;
}

function cupR() {
  if (G.screen === 'fest') return L.baseCupR * 0.95;
  const n = NIVÅER[clamp(G.runda, 0, ANTAL - 1)];
  if (n.spets) return L.ballR * 0.86;      /* för smal för kulan: bara spetsen gäller */
  return L.baseCupR * n.ko;
}
/* var kulan ska landa och hur nära den måste vara */
function mal() {
  if (G.screen === 'fest') return { plan: L.kenTop, tol: cupR() * 0.95, spets: false };
  const n = niva();
  return { plan: n.spets ? spikeTipY() : L.kenTop, tol: n.spets ? L.ballR * 1.05 : cupR() * 0.94, spets: n.spets };
}
function spikeH() { return Math.max(14, cupR() * 0.80); }
function spikeTipY() { return L.kenTop - spikeH(); }

/* Kulan vilar på bordet snett till höger om kendaman, som på riktigt. */
function viloplats() {
  return { x: G.ken.x + L.hangOff, y: L.tableY - L.ballR };
}

function placeraEfterLayout() {
  if (!G.ken.x) G.ken.x = (L.trackMin + L.trackMax) / 2;
  G.ken.x = clamp(G.ken.x, L.trackMin, L.trackMax);
  G.drag = null;
  const b = G.ball;
  if (b.state === 'vila' || b.state === 'tillbaka' || b.state === 'studs') {
    b.state = 'vila'; b.vx = 0; b.vy = 0;
    const p = viloplats(); b.x = p.x; b.y = p.y;
  } else if (b.state === 'fångad') {
    b.x = G.ken.x; b.y = L.kenTop + cupR() * 0.22;
  } else {
    /* i luften: låt den fortsätta men håll den innanför skärmen */
    b.x = clamp(b.x, L.pad, W - L.pad);
  }
}

/* ---------------- text och former ---------------- */
function setFont(fs) {
  ctx.font = 'bold ' + fs.toFixed(1) + 'px ui-rounded, "Trebuchet MS", system-ui, sans-serif';
}
function text(str, x, y, fs, col, align) {
  setFont(fs);
  ctx.fillStyle = col;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function fitFont(str, fs, maxW, min) {
  setFont(fs);
  while (ctx.measureText(str).width > maxW && fs > min) { fs -= 1; setFont(fs); }
  return fs;
}
function el(x, y, rx, ry, fill) {
  ctx.beginPath(); ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}
function rr(x, y, w, h, r, fill) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function tri(a, b, c, fill) {
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function starPath(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.46 : r;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/* ---------------- ljud ---------------- */
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume().catch(function () {});
  return actx;
}
function tone(freq, dur, type, vol, delay, slideTo) {
  const a = actx; if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.05, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const SND = {
  knapp: function () { tone(520, 0.06, 'sine', 0.026); },
  lyft: function () { tone(600, 0.05, 'sine', 0.020); },
  svep: function () { tone(260, 0.18, 'triangle', 0.026, 0, 720); },
  klack: function () { tone(240, 0.05, 'square', 0.020); tone(160, 0.07, 'triangle', 0.024, 0.01); },
  ratt: function () { tone(784, 0.09, 'triangle', 0.040); tone(1174, 0.13, 'triangle', 0.030, 0.06); },
  fel: function () { tone(210, 0.10, 'sine', 0.026); tone(165, 0.12, 'sine', 0.020, 0.06); },
  studs: function () { tone(150, 0.07, 'triangle', 0.024, 0, 110); },
  stjarna: function () { [880, 1174, 1568].forEach(function (f, i) { tone(f, 0.18, 'triangle', 0.035, i * 0.07); }); },
  win: function () { [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) { tone(f, 0.30, 'triangle', 0.05, i * 0.10); }); }
};

/* ---------------- röst ---------------- */
function speak(str, now) {
  if (!str) return;
  if (window.__rost && window.__rost(str, now)) return;
}

/* ---------------- partiklar ---------------- */
function gnistor(x, y, n, farg) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 170;
    G.gnistor.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, liv: 0.7, col: farg || COL.star });
  }
}
function konfetti(x, y, n) {
  const farg = [COL.star, COL.coral, COL.mint, COL.blue, COL.cream];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 90 + Math.random() * 260;
    G.conf.push({
      x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120,
      a: Math.random() * 6, va: (Math.random() - 0.5) * 9,
      s: 6 + Math.random() * 8, liv: 1.5 + Math.random(), col: farg[i % farg.length]
    });
  }
}

/* ---------------- spel ---------------- */
function niva() { return NIVÅER[clamp(G.runda, 0, ANTAL - 1)]; }

function nyRunda() {
  const n = niva();
  G.fas = 'spel';
  G.misses = 0; G.hint = false; G.koppGlod = 0; G.spetsGlod = 0;
  G.ball.state = 'vila'; G.ball.vx = 0; G.ball.vy = 0;
  const p = viloplats(); G.ball.x = p.x; G.ball.y = p.y;
  G.ken.x = clamp(G.ken.x, L.trackMin, L.trackMax);
  speak(n.rop, true);
}

function nyttSpel() {
  G.screen = 'spel'; G.fas = 'spel';
  G.runda = 0; G.klar = 0; G.misses = 0; G.hint = false;
  G.conf = []; G.gnistor = []; G.timers = []; G.drag = null;
  G.rundaToken++;
  G.ken.x = (L.trackMin + L.trackMax) / 2;
  G.t = (performance.now() - T0) / 1000;
  G.ball.state = 'vila';
  const p = viloplats(); G.ball.x = p.x; G.ball.y = p.y;
  speak(ROST.start, true);
  later(1.7, function () { if (G.screen === 'spel' && G.fas === 'spel') speak(ROST.dra, true); });
}

function fest() {
  G.screen = 'fest'; G.fas = 'fest';
  G.runda = ANTAL - 1;
  G.misses = 0; G.hint = false;
  G.ball.state = 'vila';
  const p = viloplats(); G.ball.x = p.x; G.ball.y = p.y;
  konfetti(W / 2, H * 0.4, 70);
  SND.win();
  speak(ROST.alla, true);
  later(2.6, function () { if (G.screen === 'fest') speak(ROST.fest, true); });
}

/* ---- svepet: kraft och riktning ---- */
function svepLangd(dx, dy) { return Math.max(0, -dy); }

function kasta(len, dx) {
  const f = clamp((len - 26) / 170, 0, 1);
  const v0 = V0_MIN + f * V0_SPANN;
  const dirx = clamp(dx / Math.max(len, 1), -0.6, 0.6);
  const b = G.ball;
  b.vx = dirx * 420 + niva().drift;
  b.vy = -v0;
  b.state = 'fly';
  b.tappad = false; b.topp = b.y;
  SND.svep();
  if (G.hint) G.hint = false;
}

function fangad(x) {
  const b = G.ball;
  b.state = 'fångad';
  b.vx = 0; b.vy = 0;
  b.x = G.ken.x;
  b.y = L.kenTop + cupR() * 0.22;
  SND.ratt();
  gnistor(b.x, L.kenTop, 12, COL.star);
  speak(ROST.ratt, true);

  if (G.screen === 'fest') {
    konfetti(b.x, L.kenTop, 26);
    later(0.9, function () {
      if (G.screen !== 'fest') return;
      const p = viloplats();
      b.state = 'tillbaka'; b.ret = 0; b.x0 = b.x; b.y0 = b.y;
      b.hx = p.x; b.hy = p.y;
    });
    return;
  }

  G.fas = 'klar';
  G.klar++;
  const sista = G.klar >= ANTAL;
  G.rundaToken++;
  const token = G.rundaToken;
  later(1.5, function () {
    if (token !== G.rundaToken) return;
    if (G.screen !== 'spel') return;
    if (sista) { fest(); return; }
    G.runda++;
    nyRunda();
    SND.knapp();
  });
}

function tappad() {
  const b = G.ball;
  if (b.tappad) return;
  b.tappad = true;
  G.misses++;
  G.senMiss = G.t;
  SND.fel();
  if (G.misses >= 2 && !G.hint) {
    G.hint = true;
    later(0.9, function () { if (G.screen === 'spel') speak(ROST.hint, true); });
  } else {
    speak(ROST.nastan, true);
  }
}

/* ---- fysik ---- */
function stegBall(dt) {
  const b = G.ball;
  if (b.state === 'vila' || b.state === 'fångad') return;

  if (b.state === 'tillbaka') {
    b.ret = (b.ret || 0) + dt;
    const k = clamp(b.ret / 0.42, 0, 1);
    const e = 1 - Math.pow(1 - k, 2.4);
    const p = viloplats();
    b.x = lerp(b.x0, p.x, e);
    b.y = lerp(b.y0, p.y, e) - Math.sin(k * Math.PI) * L.ballR * 1.4;
    if (k >= 1) { b.state = 'vila'; b.x = p.x; b.y = p.y; }
    return;
  }

  if (b.state === 'studs') {
    b.vy += GRAV * dt;
    b.y += b.vy * dt;
    b.x += b.vx * dt;
    b.vx *= Math.exp(-2.4 * dt);
    if (b.y + L.ballR >= L.tableY) {
      b.y = L.tableY - L.ballR;
      if (Math.abs(b.vy) > 150) { b.vy = -b.vy * 0.40; SND.studs(); }
      else {
        b.vy = 0; b.vx = 0;
        b.state = 'tillbaka'; b.ret = 0;
        b.x0 = b.x; b.y0 = b.y;
      }
    }
    return;
  }

  /* flygande */
  const prevBot = b.y + L.ballR;
  b.vy += GRAV * dt;
  b.y += b.vy * dt;
  b.x += b.vx * dt;
  b.x = clamp(b.x, L.pad + L.ballR * 0.5, W - L.pad - L.ballR * 0.5);
  const bot = b.y + L.ballR;
  if (b.vy < 0) b.topp = Math.min(b.topp == null ? b.y : b.topp, b.y);

  const m = mal();

  /* träffar koppen eller spetsen på väg ner? */
  if (b.vy > 0) {
    if (prevBot < m.plan && bot >= m.plan) {
      const k = (m.plan - prevBot) / Math.max(0.0001, bot - prevBot);
      const xAt = b.x - b.vx * dt * (1 - k);
      if (Math.abs(xAt - G.ken.x) <= m.tol) { fangad(xAt); return; }
      if (G.screen !== 'fest') tappad();
    }
    /* svepte för svagt: kulan når aldrig upp till koppen */
    if (G.screen !== 'fest' && !b.tappad && b.vy > 0 && b.y > m.plan &&
      (b.topp == null || b.topp > m.plan - L.ballR * 0.6)) {
      b.tappad = true;
      G.misses++;
      SND.fel();
      speak(ROST.kort, true);
      if (G.misses >= 2 && !G.hint) {
        G.hint = true;
        later(1.1, function () { if (G.screen === 'spel') speak(ROST.hint, true); });
      }
    }
  }

  /* ner på bordet */
  if (b.y + L.ballR >= L.tableY) {
    b.y = L.tableY - L.ballR;
    if (Math.abs(b.vy) > 150) { b.vy = -b.vy * 0.40; SND.studs(); }
    else { b.vy = 0; b.state = 'studs'; b.vy = 60; }
  }
}

/* ---------------- rita: rummet ---------------- */
function drawRum() {
  const g = ctx.createLinearGradient(0, 0, 0, L.tableY);
  g.addColorStop(0, COL.wallL); g.addColorStop(1, COL.wall);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, L.tableY);

  /* lugna ränder på väggen */
  ctx.fillStyle = 'rgba(200,170,120,.10)';
  const st = clamp(W / 14, 40, 90);
  for (let x = 0; x < W; x += st * 2) ctx.fillRect(x, 0, st, L.tableY);

  /* bordsyta */
  const t = ctx.createLinearGradient(0, L.tableY, 0, H);
  t.addColorStop(0, COL.tableL); t.addColorStop(0.35, COL.table); t.addColorStop(1, COL.tableD);
  ctx.fillStyle = t; ctx.fillRect(0, L.tableY, W, H - L.tableY);

  /* bordskant */
  ctx.fillStyle = 'rgba(255,240,210,.55)';
  ctx.fillRect(0, L.tableY, W, Math.max(3, H * 0.006));
  ctx.fillStyle = 'rgba(120,80,40,.20)';
  ctx.fillRect(0, L.tableY + Math.max(3, H * 0.006), W, 2);

  /* träådror på bordet */
  ctx.strokeStyle = 'rgba(120,80,40,.13)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const y = L.tableY + (H - L.tableY) * (0.18 + i * 0.17);
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const yy = y + Math.sin(x / 140 + i * 1.7) * 2.2;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

/* ---------------- rita: kendaman ---------------- */
function drawKen(cx, top, baseY, R, kw, sh, glod) {
  const mouthY = top, neckY = top + R * 0.55;
  const bw = kw;

  /* skugga på bordet */
  el(cx + kw * 0.25, baseY + 3, kw * 1.15, kw * 0.30, 'rgba(110,70,30,.20)');

  /* kroppen */
  const bg = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0);
  bg.addColorStop(0, COL.woodD); bg.addColorStop(0.35, COL.woodL);
  bg.addColorStop(0.62, COL.wood); bg.addColorStop(1, COL.woodD);
  ctx.beginPath();
  ctx.moveTo(cx - bw * 0.5, neckY);
  ctx.lineTo(cx + bw * 0.5, neckY);
  ctx.lineTo(cx + bw * 0.62, baseY - kw * 0.10);
  ctx.quadraticCurveTo(cx, baseY + kw * 0.16, cx - bw * 0.62, baseY - kw * 0.10);
  ctx.closePath();
  ctx.fillStyle = bg; ctx.fill();
  ctx.lineWidth = Math.max(1.4, kw * 0.055); ctx.strokeStyle = COL.woodDD; ctx.stroke();

  /* foten (lilla koppen nedtill, som på en riktig kendama) */
  ctx.beginPath();
  ctx.moveTo(cx - bw * 0.62, baseY - kw * 0.16);
  ctx.lineTo(cx + bw * 0.62, baseY - kw * 0.16);
  ctx.lineTo(cx + bw * 0.80, baseY - kw * 0.02);
  ctx.quadraticCurveTo(cx, baseY + kw * 0.22, cx - bw * 0.80, baseY - kw * 0.02);
  ctx.closePath();
  ctx.fillStyle = COL.woodD; ctx.fill();
  ctx.strokeStyle = COL.woodDD; ctx.stroke();

  /* koppen: en skål som vidgar sig uppåt */
  ctx.beginPath();
  ctx.moveTo(cx - R, mouthY);
  ctx.bezierCurveTo(cx - R * 0.96, mouthY + R * 0.52, cx - bw * 0.66, neckY + R * 0.12, cx - bw * 0.52, neckY + R * 0.16);
  ctx.lineTo(cx + bw * 0.52, neckY + R * 0.16);
  ctx.bezierCurveTo(cx + bw * 0.66, neckY + R * 0.12, cx + R * 0.96, mouthY + R * 0.52, cx + R, mouthY);
  ctx.closePath();
  const cg = ctx.createLinearGradient(cx - R, mouthY, cx + R, mouthY + R * 0.6);
  cg.addColorStop(0, COL.woodD); cg.addColorStop(0.38, COL.woodL); cg.addColorStop(1, COL.woodD);
  ctx.fillStyle = cg; ctx.fill();
  ctx.lineWidth = Math.max(1.6, R * 0.05); ctx.strokeStyle = COL.woodDD; ctx.stroke();

  /* koppens öppning */
  el(cx, mouthY, R * 0.90, R * 0.26, '#6f4520');
  el(cx, mouthY + R * 0.02, R * 0.78, R * 0.19, '#4e2f14');

  /* spetsen */
  if (sh > 0) {
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.13, mouthY + R * 0.06);
    ctx.lineTo(cx + R * 0.13, mouthY + R * 0.06);
    ctx.lineTo(cx, mouthY - sh);
    ctx.closePath();
    ctx.fillStyle = COL.woodL; ctx.fill();
    ctx.lineWidth = Math.max(1.2, R * 0.035); ctx.strokeStyle = COL.woodDD; ctx.stroke();
    /* liten kula på spetsen */
    el(cx, mouthY - sh, Math.max(2.2, R * 0.055), Math.max(2.2, R * 0.055), COL.woodDD);
  }

  /* glöd kring spetsen eller koppen när barnet behöver en ledtråd */
  if (glod > 0) {
    const gy = sh > 0 ? mouthY - sh : mouthY;
    ctx.save();
    ctx.globalAlpha = 0.30 + 0.30 * Math.sin(G.t * 5.4);
    ctx.strokeStyle = COL.star; ctx.lineWidth = Math.max(2.5, R * 0.09);
    ctx.beginPath(); ctx.arc(cx, gy, R * (0.62 + 0.06 * Math.sin(G.t * 5.4)), 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

/* koppens framkant ritas över kulan så att den ser ut att ligga i koppen */
function drawKoppKant(cx, R) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, L.kenTop, R * 0.90, R * 0.26, 0, 0, Math.PI);
  ctx.lineWidth = Math.max(3, R * 0.20);
  ctx.strokeStyle = COL.woodL;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, L.kenTop, R * 0.90, R * 0.26, 0, 0, Math.PI);
  ctx.lineWidth = Math.max(1, R * 0.045);
  ctx.strokeStyle = COL.woodDD;
  ctx.stroke();
  ctx.restore();
}

function drawKula(x, y, r, vald) {
  el(x + r * 0.10, y + r * 0.16, r * 0.98, r * 0.92, 'rgba(110,70,30,.16)');
  const g = ctx.createRadialGradient(x - r * 0.34, y - r * 0.40, r * 0.08, x, y, r * 1.05);
  g.addColorStop(0, '#fbe4bd'); g.addColorStop(0.45, '#e6b578'); g.addColorStop(1, '#a86f33');
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(1.4, r * 0.08); ctx.strokeStyle = '#8a5723'; ctx.stroke();

  /* träådror */
  ctx.strokeStyle = 'rgba(140,90,40,.30)'; ctx.lineWidth = Math.max(1, r * 0.05);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x, y, r * (0.36 + i * 0.20), -0.9 + i * 0.5, 0.7 + i * 0.4);
    ctx.stroke();
  }
  /* hålet som spetsen ska i */
  el(x, y - r * 0.52, r * 0.16, r * 0.10, 'rgba(90,55,20,.55)');
  /* glans */
  ctx.beginPath();
  ctx.ellipse(x - r * 0.34, y - r * 0.40, r * 0.30, r * 0.17, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();

  if (vald) {
    ctx.beginPath(); ctx.arc(x, y, r * 1.35, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(2, r * 0.10);
    ctx.strokeStyle = 'rgba(247,201,72,' + (0.45 + 0.35 * Math.sin(G.t * 5)) + ')';
    ctx.stroke();
  }
}

/* snöret från spetsen ner till kulan */
function drawSnore(bx, by) {
  const ax = G.ken.x, ay = spikeTipY();
  const d = Math.hypot(bx - ax, by - ay);
  const slack = Math.max(0, (L.kenH + L.ballR * 2.2) - d);
  const mx = (ax + bx) / 2, my = (ay + by) / 2 + slack * 0.55 + L.ballR * 0.4;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mx, my, bx, by);
  ctx.lineWidth = Math.max(1.6, L.ballR * 0.11);
  ctx.strokeStyle = COL.stringD;
  ctx.stroke();
  ctx.lineWidth = Math.max(0.8, L.ballR * 0.055);
  ctx.strokeStyle = COL.string;
  ctx.stroke();
}

/* streckad linje som visar var kulan kommer att landa */
function drawLandningslinje() {
  const b = G.ball;
  if (b.state !== 'fly') return;
  const n = niva();
  const plan = n.spets ? spikeTipY() : L.kenTop;
  if (b.y > plan) return;
  ctx.save();
  ctx.setLineDash([7, 9]);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = 'rgba(79,174,148,.75)';
  ctx.beginPath(); ctx.moveTo(b.x, b.y + L.ballR); ctx.lineTo(b.x, plan); ctx.stroke();
  ctx.setLineDash([]);
  el(b.x, plan, L.ballR * 0.42, L.ballR * 0.20, 'rgba(79,174,148,.30)');
  ctx.restore();
}

/* ledtråd: en streckad linje rakt upp från koppen */
function drawHint() {
  if (!G.hint || G.fas !== 'spel') return;
  const n = niva();
  const top = n.spets ? spikeTipY() : L.kenTop;
  ctx.save();
  ctx.setLineDash([9, 11]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(223,166,22,' + (0.45 + 0.25 * Math.sin(G.t * 4)).toFixed(2) + ')';
  ctx.beginPath();
  ctx.moveTo(G.ken.x, top);
  ctx.lineTo(G.ken.x, Math.max(L.topBar + 8, top - L.kenH * 1.15));
  ctx.stroke();
  ctx.restore();
}

/* förhandsvisning av kastet medan barnet sveper */
function drawSikte() {
  const d = G.drag;
  if (!d || d.typ !== 'kula') return;
  const len = svepLangd(d.x - d.x0, d.y - d.y0);
  if (len < 26) return;
  const f = clamp((len - 26) / 170, 0, 1);
  const v0 = V0_MIN + f * V0_SPANN;
  const dx = d.x - d.x0;
  const dirx = clamp(dx / Math.max(len, 1), -0.6, 0.6);
  let x = G.ball.x, y = G.ball.y;
  let vx = dirx * 420 + niva().drift, vy = -v0;
  const dt = 1 / 60;
  const plan = mal().plan;
  for (let i = 0; i < 120; i++) {
    vy += GRAV * dt; y += vy * dt; x += vx * dt;
    if (i % 5 === 4) {
      const a = 0.60 * (1 - i / 120);
      el(x, y, L.ballR * 0.28, L.ballR * 0.28, 'rgba(79,174,148,' + a.toFixed(2) + ')');
    }
    if (vy > 0 && y > plan + 60) break;
  }
  /* kraftring runt kulan */
  ctx.beginPath();
  ctx.arc(G.ball.x, G.ball.y, L.ballR * 1.35, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
  ctx.lineWidth = Math.max(3, L.ballR * 0.16);
  ctx.strokeStyle = 'rgba(247,201,72,.85)';
  ctx.stroke();
}

function drawKotten() {
  if (!window.KOTTEN) return;
  const glad = G.screen === 'fest' || G.fas === 'klar';
  const hopp = glad ? Math.abs(Math.sin(G.t * 4.4)) * 12 : 0;
  ctx.save();
  el(L.kottenX, L.kottenY - 2, L.kottenS * 0.30, L.kottenS * 0.06, 'rgba(90,70,45,.20)');
  KOTTEN.drawAtFeet(ctx, L.kottenX, L.kottenY - hopp, L.kottenS,
    { wave: 0.55 + 0.45 * Math.sin(G.t * 2.6) });
  ctx.restore();
}

function drawHUD() {
  const fs = clamp(L.topBar * 0.185, 12, 21);

  const sr = L.starR, gap = sr * 0.62;
  const span = ANTAL * sr * 2 + (ANTAL - 1) * gap;
  const cx = L.helpX - L.helpR - 16 - span / 2;
  /* namnet får inte gå in under stjärnorna – får det inte plats (smal telefon) står det bara på startskärmen */
  const tx = Math.max(W * 0.035, 76), plats = Math.min(W * 0.34, cx - span / 2 - 10 - tx);
  const tfs = fitFont('Kendama', fs, plats, 11);
  if (ctx.measureText('Kendama').width <= plats) text('Kendama', tx, L.topBar * 0.5, tfs, COL.ink, 'left');
  for (let i = 0; i < ANTAL; i++) {
    const x = cx - span / 2 + sr + i * (sr * 2 + gap);
    starPath(x, L.topBar * 0.5, sr);
    ctx.fillStyle = i < G.klar ? COL.star : 'rgba(255,250,243,.50)';
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = i < G.klar ? COL.starD : 'rgba(168,123,63,.35)';
    ctx.stroke();
  }

  /* högtalare */
  el(L.helpX, L.helpY + 2, L.helpR * 0.98, L.helpR * 0.98, 'rgba(90,70,45,.14)');
  el(L.helpX, L.helpY, L.helpR * 0.94, L.helpR * 0.94, COL.cream);
  ctx.strokeStyle = 'rgba(160,130,90,.45)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(L.helpX, L.helpY, L.helpR * 0.94, 0, Math.PI * 2); ctx.stroke();
  const r = L.helpR;
  ctx.fillStyle = COL.mintD;
  ctx.beginPath();
  ctx.moveTo(L.helpX - r * 0.44, L.helpY - r * 0.20);
  ctx.lineTo(L.helpX - r * 0.18, L.helpY - r * 0.20);
  ctx.lineTo(L.helpX + r * 0.10, L.helpY - r * 0.48);
  ctx.lineTo(L.helpX + r * 0.10, L.helpY + r * 0.48);
  ctx.lineTo(L.helpX - r * 0.18, L.helpY + r * 0.20);
  ctx.lineTo(L.helpX - r * 0.44, L.helpY + r * 0.20);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COL.mintD; ctx.lineWidth = r * 0.10; ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(L.helpX + r * 0.14, L.helpY, r * (0.30 + i * 0.24), -0.7, 0.7);
    ctx.stroke();
  }
  G.hits.push({ id: 'hjalp', x: L.helpX, y: L.helpY, r: L.helpR + 12 });
}

function drawVidare(cx, cy, r, typ, tint) {
  const p = 1 + 0.035 * Math.sin(G.t * 6.2);
  el(cx, cy + r * 0.10, r * 1.02, r * 0.98, 'rgba(90,70,45,.16)');
  el(cx, cy, r * p, r * p, tint || COL.mint);
  el(cx, cy, r * p * 0.88, r * p * 0.88, 'rgba(255,255,255,.22)');
  if (typ === 'play') {
    tri([cx - r * 0.24, cy - r * 0.36], [cx - r * 0.24, cy + r * 0.36], [cx + r * 0.40, cy], '#fffaf3');
  } else {
    ctx.strokeStyle = '#fffaf3'; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.42, 0.6, Math.PI * 2 - 0.35); ctx.stroke();
    const a = Math.PI * 2 - 0.5;
    tri([cx + Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42 - r * 0.02],
      [cx + Math.cos(a) * r * 0.10, cy + Math.sin(a) * r * 0.20 - r * 0.30],
      [cx + Math.cos(a) * r * 0.16, cy + Math.sin(a) * r * 0.52], '#fffaf3');
  }
  return { id: typ === 'play' ? 'start' : 'igen', x: cx, y: cy, r: r * p + 12 };
}

/* ---------------- skärmar ---------------- */
function drawIntro() {
  drawRum();

  const titleFs = clamp(Math.min(W * 0.095, H * 0.078), 24, 52);
  const ty = H * (L.portrait ? 0.11 : 0.13);
  text('Kendama', W / 2, ty, fitFont('Kendama', titleFs, W * 0.9, 20), COL.ink, 'center');
  text('Svep · följ · fånga', W / 2, ty + titleFs * 0.95, clamp(titleFs * 0.36, 12, 20), COL.dim, 'center');

  /* demo: kendaman står på bordet och kulan svävar i en bäge ovanför koppen */
  const R = clamp(Math.min(W, H) * 0.082, 28, 58);
  const kenH = Math.min(R * 4.4, L.tableY - H * 0.30);
  const baseY = L.tableY - 3;
  const top = baseY - kenH;
  const cx = W * 0.56;
  drawKen(cx, top, baseY, R, R * 0.52, R * 0.80, 0);

  const tt = (G.t * 0.85) % 1.8;
  const bxx = cx + R * 1.5 + Math.sin(tt * 2.0) * R * 0.7;
  const byy = top - R * 0.9 - Math.abs(Math.sin(tt * 1.7)) * R * 1.7;
  drawSnoreDemo(cx, top - R * 0.80, bxx, byy, R);
  drawKula(bxx, byy, R * 0.44, false);

  if (window.KOTTEN) {
    const ks = clamp(H * 0.15, 48, 116);
    ctx.save();
    el(W * 0.11, H * 0.965, ks * 0.30, ks * 0.06, 'rgba(90,70,45,.18)');
    KOTTEN.drawAtFeet(ctx, W * 0.11, H * 0.955, ks, { wave: 0.6 + 0.4 * Math.sin(G.t * 2.4) });
    ctx.restore();
  }

  const r = clamp(Math.min(W, H) * 0.068, 30, 54);
  const bx = W * (L.portrait ? 0.24 : 0.20);
  const by = H * (L.portrait ? 0.62 : 0.64);
  const b = drawVidare(bx, by, r, 'play', COL.coral);
  const fs2 = clamp(r * 0.40, 11, 15);
  setFont(fs2);
  const tw = ctx.measureText('Börja fånga').width + 22;
  rr(bx - tw / 2, by - r - fs2 * 2.1, tw, fs2 * 1.9, fs2 * 0.95, 'rgba(255,250,243,.92)');
  text('Börja fånga', bx, by - r - fs2 * 1.15, fs2, COL.ink, 'center');
  G.hits.push(b);
}

function drawSnoreDemo(ax, ay, bx, by, R) {
  const mx = (ax + bx) / 2, my = (ay + by) / 2 + R * 0.9;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mx, my, bx, by);
  ctx.lineWidth = Math.max(1.6, R * 0.07); ctx.strokeStyle = COL.stringD; ctx.stroke();
  ctx.lineWidth = Math.max(0.8, R * 0.035); ctx.strokeStyle = COL.string; ctx.stroke();
}

function drawSpel() {
  drawRum();
  drawHint();
  const R = cupR();
  drawKen(G.ken.x, L.kenTop, L.tableY, R, L.kenW, spikeH(), G.hint ? 1 : 0);

  const b = G.ball;
  if (b.state !== 'fångad') drawSnore(b.x, b.y);
  drawLandningslinje();
  if (b.state !== 'fångad') drawKula(b.x, b.y, L.ballR, b.state === 'vila' && G.fas === 'spel');
  else { drawKula(b.x, b.y, L.ballR, false); drawKoppKant(G.ken.x, R); }

  drawSikte();
  drawKotten();
  drawHUD();
}

function drawFest() {
  drawRum();
  const R = cupR();
  drawKen(G.ken.x, L.kenTop, L.tableY, R, L.kenW, spikeH(), 0);
  const b = G.ball;
  if (b.state !== 'fångad') drawSnore(b.x, b.y);
  drawLandningslinje();
  if (b.state !== 'fångad') drawKula(b.x, b.y, L.ballR, b.state === 'vila');
  else { drawKula(b.x, b.y, L.ballR, false); drawKoppKant(G.ken.x, R); }
  drawSikte();
  drawKotten();
  drawHUD();

  const fs = clamp(Math.min(W * 0.070, H * 0.066), 17, 40);
  text('Bra jobbat!', W / 2, L.topBar + fs * 0.95,
    fitFont('Bra jobbat!', fs, W * 0.8, 16), COL.ink, 'center');

  const r = clamp(Math.min(W, H) * 0.062, 28, 50);
  const bx = W / 2, by = H - r - 22;
  const bb = drawVidare(bx, by, r, 'igen', COL.coral);
  const fs2 = clamp(r * 0.40, 11, 15);
  setFont(fs2);
  const tw = ctx.measureText('En gång till').width + 22;
  rr(bx - tw / 2, by - r - fs2 * 1.75, tw, fs2 * 1.9, fs2 * 0.95, 'rgba(255,250,243,.92)');
  text('En gång till', bx, by - r - fs2 * 0.80, fs2, COL.ink, 'center');
  G.hits.push(bb);
}

/* ---------------- pek ---------------- */
function hitAt(x, y) {
  for (let i = G.hits.length - 1; i >= 0; i--) {
    const h = G.hits[i];
    if (h.r != null) {
      if ((x - h.x) * (x - h.x) + (y - h.y) * (y - h.y) <= h.r * h.r) return h;
    } else if (Math.abs(x - h.x) <= h.w / 2 && Math.abs(y - h.y) <= h.h / 2) return h;
  }
  return null;
}

function paKula(x, y) {
  const b = G.ball;
  const d = Math.hypot(x - b.x, y - b.y);
  return d <= L.ballR * 1.9;
}
function paKen(x, y) {
  const R = cupR();
  const halfW = Math.max(R, L.kenW * 0.9) + L.ballR * 0.4;
  return x > G.ken.x - halfW && x < G.ken.x + halfW &&
    y > L.kenTop - spikeH() - L.ballR * 0.6 && y < L.tableY + L.ballR;
}

function onDown(x, y) {
  audio();
  const h = hitAt(x, y);
  if (h) {
    const id = String(h.id);
    if (id === 'start' || id === 'igen') { SND.knapp(); nyttSpel(); return; }
    if (id === 'hjalp') {
      SND.knapp();
      if (G.screen === 'intro') speak(ROST.start, true);
      else if (G.screen === 'fest') speak(ROST.fest, true);
      else if (G.fas === 'klar') speak(ROST.ratt, true);
      else speak(G.hint ? ROST.hint : ROST.dra, true);
      return;
    }
  }
  if (G.screen !== 'spel' && G.screen !== 'fest') return;
  if (G.fas === 'klar') return;
  const b = G.ball;

  if (b.state === 'vila' && paKula(x, y)) {
    G.drag = { typ: 'kula', x0: x, y0: y, x: x, y: y };
    SND.lyft();
    return;
  }
  if (b.state === 'vila' && paKen(x, y)) {
    G.drag = { typ: 'ken', off: G.ken.x - x };
    return;
  }
  if (b.state === 'fly') {
    /* medan kulan är i luften flyttar ett finger var som helst kendaman */
    G.drag = { typ: 'ken', off: G.ken.x - x };
    return;
  }
}

function onMove(x, y) {
  const d = G.drag;
  if (!d) return;
  d.x = x; d.y = y;
  if (d.typ === 'ken') {
    G.ken.x = clamp(x + d.off, L.trackMin, L.trackMax);
    if (G.ball.state === 'vila') { const p = viloplats(); G.ball.x = p.x; G.ball.y = p.y; }
  }
}

function onUp(x, y) {
  const d = G.drag;
  if (!d) return;
  G.drag = null;
  if (d.typ !== 'kula') return;
  const len = svepLangd(x - d.x0, y - d.y0);
  if (len < 26) { SND.fel(); speak(ROST.kort, true); return; }
  kasta(len, x - d.x0);
}

/* ---------------- loop ---------------- */
function update(dt) {
  G.t = (performance.now() - T0) / 1000;

  if (G.timers.length) {
    const kvar = [];
    for (let i = 0; i < G.timers.length; i++) {
      const tm = G.timers[i];
      if (G.t >= tm.at) { try { tm.fn(); } catch (e) { window.__errs.push(e.message); } }
      else kvar.push(tm);
    }
    G.timers = kvar;
  }

  if (G.screen === 'spel' || G.screen === 'fest') stegBall(dt);

  for (const c of G.conf) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 320 * dt; c.a += c.va * dt; c.liv -= dt;
  }
  G.conf = G.conf.filter(function (c) { return c.liv > 0 && c.y < H + 50; });

  for (const g of G.gnistor) {
    g.x += g.vx * dt; g.y += g.vy * dt; g.vy += 260 * dt; g.liv -= dt * 1.6;
  }
  G.gnistor = G.gnistor.filter(function (g) { return g.liv > 0; });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    update(dt);
    if (W !== window.innerWidth || H !== window.innerHeight) resize();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    G.hits = [];
    if (G.screen === 'intro') drawIntro();
    else if (G.screen === 'spel') drawSpel();
    else drawFest();

    for (const g of G.gnistor) {
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, g.liv));
      starPath(g.x, g.y, 7); ctx.fillStyle = g.col; ctx.fill(); ctx.restore();
    }
    for (const c of G.conf) {
      ctx.save();
      ctx.translate(c.x, c.y); ctx.rotate(c.a);
      ctx.fillStyle = c.col;
      ctx.globalAlpha = Math.min(1, c.liv);
      ctx.fillRect(-c.s / 2, -c.s / 2, c.s, c.s * 0.6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  } catch (e) {
    window.__errs.push(e.message);
  }
  requestAnimationFrame(frame);
}

/* ---------------- pek-händelser ---------------- */
cv.addEventListener('pointerdown', function (e) {
  e.preventDefault();
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  const r = cv.getBoundingClientRect();
  onDown(e.clientX - r.left, e.clientY - r.top);
});
cv.addEventListener('pointermove', function (e) {
  if (!G.drag) return;
  e.preventDefault();
  const r = cv.getBoundingClientRect();
  onMove(e.clientX - r.left, e.clientY - r.top);
});
cv.addEventListener('pointerup', function (e) {
  const r = cv.getBoundingClientRect();
  onUp(e.clientX - r.left, e.clientY - r.top);
});
cv.addEventListener('pointercancel', function () { G.drag = null; });
cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

/* ---------------- start ---------------- */
resize();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
T0 = performance.now();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(function () {});
}
requestAnimationFrame(frame);

/* ---------------- testkrok ---------------- */
window.__kd = {
  state: function () {
    const b = G.ball;
    return {
      screen: G.screen, fas: G.fas, runda: G.runda, klar: G.klar, misses: G.misses,
      hint: G.hint, kenX: Math.round(G.ken.x), cupR: Math.round(cupR()),
      kenTop: Math.round(L.kenTop), tableY: Math.round(L.tableY), ballR: Math.round(L.ballR),
      ball: { x: Math.round(b.x), y: Math.round(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy), state: b.state },
      hits: G.hits.map(function (h) { return h.id; }),
      errs: window.__errs.slice(), size: [W, H]
    };
  },
  start: function () { nyttSpel(); return this.state(); },
  ken: function (x) { G.ken.x = clamp(x, L.trackMin, L.trackMax); if (G.ball.state === 'vila') { const p = viloplats(); G.ball.x = p.x; G.ball.y = p.y; } return this.state(); },
  /* kasta med kraft f (0..1) och sidled dx (px, som ett svep) */
  kasta: function (f, dx) { kasta(26 + clamp(f, 0, 1) * 170, dx || 0); return this.state(); },
  steg: function (n) { for (let i = 0; i < (n || 1); i++) stegBall(1 / 60); return this.state(); },
  stilla: function (max) {
    for (let k = 0; k < (max || 900); k++) {
      const s = G.ball.state;
      if (s === 'vila' || s === 'fångad') break;
      stegBall(1 / 60);
    }
    return this.state();
  },
  /* kasta och spola tills kulan är fångad eller tillbaka */
  prov: function (f, dx, kenFlytta) {
    const b = G.ball;
    if (b.state !== 'vila') return this.state();
    kasta(26 + clamp(f, 0, 1) * 170, dx || 0);
    for (let k = 0; k < 600; k++) {
      if (kenFlytta != null && k === 12) G.ken.x = clamp(kenFlytta, L.trackMin, L.trackMax);
      if (G.ball.state === 'vila' || G.ball.state === 'fångad') break;
      stegBall(1 / 60);
    }
    return this.state();
  },
  /* spola tills fångsten hunnit vidare till nästa runda */
  vanta: function (sec) {
    const until = G.t + (sec || 2);
    for (let k = 0; k < 400 && G.t < until; k++) {
      G.t += 1 / 60;
      const kvar = [];
      for (const tm of G.timers) { if (G.t >= tm.at) { try { tm.fn(); } catch (e) { window.__errs.push(e.message); } } else kvar.push(tm); }
      G.timers = kvar;
      if (G.screen === 'spel' || G.screen === 'fest') stegBall(1 / 60);
    }
    return this.state();
  },
  tap: function (id) {
    const h = G.hits.find(function (k) { return k.id === id; });
    if (h) onDown(h.x, h.y);
    return this.state();
  },
  reset: function () {
    G.screen = 'intro'; G.timers = []; G.drag = null; G.conf = []; G.gnistor = [];
    G.fas = 'spel'; G.klar = 0; G.runda = 0; return this.state();
  }
};
