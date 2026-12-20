// باقة توليب متحركة - Canvas 2D
const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");

const elTulips = document.getElementById("cTulips");
const elBloom = document.getElementById("cBloom");
const elPetals = document.getElementById("cPetals");
const elMsg = document.getElementById("msg");
const elHint = document.getElementById("hint");

let W, H, S, TX, TY, dpr;
let stars = [];

// ---------- helpers ----------
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeBack = (x) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const rand = (a, b) => a + Math.random() * (b - a);
// angle measured from "up", clockwise
const polar = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- data ----------
const COLORS = [
  ["#9e1530", "#e8395a", "#ffb3c1"],
  ["#a8173a", "#ff5c7a", "#ffc2cf"],
  ["#8c1029", "#d92b4b", "#ff9fb2"],
  ["#b01f45", "#ff6f91", "#ffd0db"],
];

// x, y, size  (y negative = up, origin = ribbon knot)
const TULIP_POS = [
  [-92, -282, 0.98], [-30, -296, 1.04], [32, -294, 1.0], [94, -280, 0.98],
  [-142, -238, 0.95], [-72, -246, 1.04], [0, -252, 1.08], [72, -244, 1.03], [142, -236, 0.95],
  [-108, -196, 1.0], [-36, -202, 1.06], [36, -200, 1.05], [108, -194, 1.0],
  [-178, -200, 0.9], [178, -198, 0.9],
];

const tulips = TULIP_POS.map((p, i) => ({
  x: p[0],
  y: p[1],
  s: p[2],
  tilt: Math.atan2(p[0], -p[1]) * 0.75,
  col: COLORS[i % COLORS.length],
  ph: Math.random() * Math.PI * 2,
  stemStart: 1.3 + Math.random() * 0.5,
  bloomStart: 0,
}));
// bloom order: from the back (top) rows to the front
[...tulips]
  .sort((a, b) => a.y - b.y)
  .forEach((t, i) => (t.bloomStart = 2.3 + i * 0.16));
const drawOrder = [...tulips].sort((a, b) => a.y - b.y);

const LEAVES = [
  [-0.5, 190], [0.5, 190], [-0.85, 170], [0.85, 170],
  [-0.2, 215], [0.2, 215], [-1.15, 140], [1.15, 140],
];

let breath = [];
let sparkles = [];
let petals = [];
let petalCount = 0;
let lastSpawn = 0;
let start = performance.now();
let lastFrame = start;

function buildBreath() {
  breath = [];
  for (let i = 0; i < 22; i++) {
    const a = -1.25 + (2.5 * i) / 21 + rand(-0.04, 0.04);
    const r = rand(255, 318);
    const [cx, cy] = polar(a, r);
    const dots = [];
    const n = Math.floor(rand(6, 11));
    for (let k = 0; k < n; k++) {
      dots.push({
        x: cx + rand(-16, 16),
        y: cy + rand(-14, 12),
        r: rand(1.6, 3.6),
        c: ["#ffffff", "#dbe9ff", "#bcd4ff", "#eaf2ff"][k % 4],
      });
    }
    breath.push({ cx, cy, a, dots, delay: Math.abs(a) * 0.35 + rand(0, 0.3) });
  }
}

function buildSparkles() {
  sparkles = [];
  for (let i = 0; i < 46; i++) {
    const a = rand(-1.7, 1.7);
    const r = rand(120, 400);
    const [x, y] = polar(a, r);
    sparkles.push({
      x, y: y - 40,
      size: rand(2, 5),
      sp: rand(1.2, 3),
      ph: rand(0, Math.PI * 2),
      c: Math.random() < 0.5 ? "255,236,180" : "255,255,255",
    });
  }
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  S = Math.min(W / 800, H / 860);
  TX = W / 2;
  TY = H / 2 + 100 * S;
  stars = Array.from({ length: Math.round((W * H) / 5500) }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() * 1.1 + 0.2,
    p: Math.random() * Math.PI * 2,
    s: 0.5 + Math.random() * 1.5,
  }));
}

// ---------- drawing ----------
function drawBackground(t) {
  const g = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75);
  g.addColorStop(0, "#161c42");
  g.addColorStop(0.55, "#0c1030");
  g.addColorStop(1, "#05061a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  for (const s of stars) {
    const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * s.s + s.p));
    ctx.fillStyle = `rgba(210,220,255,${a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGlow(p) {
  if (p <= 0) return;
  const g = ctx.createRadialGradient(0, -170, 0, 0, -170, 380);
  g.addColorStop(0, `rgba(255,170,140,${0.13 * p})`);
  g.addColorStop(1, "rgba(255,170,140,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -170, 380, 0, Math.PI * 2);
  ctx.fill();
}

// golden pleated paper fan behind the flowers
function drawFan(p) {
  if (p <= 0) return;
  const e = easeOut(p);
  const n = 28;
  const span = 1.32 * e;
  const R = 170 + 180 * e;
  const oy = -12;

  for (let i = 0; i < n; i++) {
    const a0 = -span + (2 * span * i) / n;
    const a1 = -span + (2 * span * (i + 1)) / n;
    const am = (a0 + a1) / 2;
    const [x0, y0] = polar(a0, R * 0.95);
    const [x1, y1] = polar(a1, R * 0.95);
    const [xm, ym] = polar(am, R * 1.04);
    const light = i % 2 === 0;
    const g = ctx.createLinearGradient(0, oy, xm, ym + oy);
    g.addColorStop(0, light ? "#7a4c14" : "#5e3a0e");
    g.addColorStop(0.45, light ? "#d6a043" : "#b2802f");
    g.addColorStop(1, light ? "#f6d686" : "#d9ab56");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, oy);
    ctx.lineTo(x0, y0 + oy);
    ctx.quadraticCurveTo(xm, ym + oy, x1, y1 + oy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(80,48,8,0.35)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // knitted paper texture
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, oy);
  ctx.arc(0, oy, R, -Math.PI / 2 - span, -Math.PI / 2 + span);
  ctx.closePath();
  ctx.clip();
  ctx.globalAlpha = 0.22 * e;
  ctx.strokeStyle = "#fff1c2";
  ctx.lineWidth = 0.7;
  ctx.setLineDash([3, 4]);
  for (let r = 50; r < R; r += 11) {
    ctx.beginPath();
    ctx.arc(0, oy, r, -Math.PI / 2 - span, -Math.PI / 2 + span);
    ctx.stroke();
  }
  ctx.restore();
}

// bundle of wrapped stems under the ribbon
function drawHandle(p) {
  if (p <= 0) return;
  const e = easeOut(p);
  const h = 175 * e;
  const topW = 30, botW = 46, n = 10;
  for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n;
    const xt0 = lerp(-topW, topW, u0), xt1 = lerp(-topW, topW, u1);
    const xb0 = lerp(-botW, botW, u0), xb1 = lerp(-botW, botW, u1);
    const g = ctx.createLinearGradient(xt0, 0, xt1, 0);
    g.addColorStop(0, i % 2 ? "#b98432" : "#f3cf78");
    g.addColorStop(1, i % 2 ? "#8e5f1f" : "#d8a64c");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(xt0, 0);
    ctx.lineTo(xt1, 0);
    ctx.lineTo(xb1, h);
    ctx.lineTo((xb0 + xb1) / 2, h + (i % 2 ? 5 : 11) * e);
    ctx.lineTo(xb0, h);
    ctx.closePath();
    ctx.fill();
  }
}

function drawStems(t) {
  ctx.lineCap = "round";
  for (const c of tulips) {
    const g = easeOut(prog(t, c.stemStart, c.stemStart + 1.0));
    if (g <= 0) continue;
    const P0 = [0, -14];
    const P1 = [c.x * 0.25, c.y * 0.55];
    const P2 = [c.x, c.y + 4];
    const P01 = [lerp(P0[0], P1[0], g), lerp(P0[1], P1[1], g)];
    const P12 = [lerp(P1[0], P2[0], g), lerp(P1[1], P2[1], g)];
    const P = [lerp(P01[0], P12[0], g), lerp(P01[1], P12[1], g)];
    ctx.strokeStyle = "#2f7a32";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(P0[0], P0[1]);
    ctx.quadraticCurveTo(P01[0], P01[1], P[0], P[1]);
    ctx.stroke();
    ctx.strokeStyle = "rgba(150,220,120,0.5)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function drawLeaves(t) {
  LEAVES.forEach(([a, L], i) => {
    const g = easeOut(prog(t, 1.6 + i * 0.08, 2.7 + i * 0.08));
    if (g <= 0) return;
    const sway = Math.sin(t * 1.1 + i) * 0.02;
    ctx.save();
    ctx.translate(0, -30);
    ctx.rotate(a + sway);
    ctx.scale(1, g);
    const side = a < 0 ? -1 : 1;
    const grad = ctx.createLinearGradient(0, 0, 0, -L);
    grad.addColorStop(0, "#1f5e25");
    grad.addColorStop(0.6, "#3f9a3d");
    grad.addColorStop(1, "#8fd47a");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-13 * side, -L * 0.3, -15 * side, -L * 0.7, 4 * side, -L);
    ctx.bezierCurveTo(14 * side, -L * 0.62, 10 * side, -L * 0.28, 0, 0);
    ctx.fill();
    ctx.strokeStyle = "rgba(200,255,190,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(-2 * side, -L * 0.55, 4 * side, -L * 0.97);
    ctx.stroke();
    ctx.restore();
  });
}

function drawTulip(c, t) {
  const b = prog(t, c.bloomStart, c.bloomStart + 0.9);
  const k = easeBack(b) * c.s;
  if (k <= 0.01) return;
  const sway = Math.sin(t * 1.3 + c.ph) * 0.035;
  const [dark, mid, light] = c.col;
  const w = 40, h = 52;

  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.tilt + sway);
  ctx.scale(k, k);

  const grad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, dark);
    g.addColorStop(0.5, mid);
    g.addColorStop(1, light);
    return g;
  };

  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  // back petal
  ctx.fillStyle = grad(0, 0, 0, -h);
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, -h * 0.15);
  ctx.bezierCurveTo(-w * 0.46, -h * 0.7, -w * 0.14, -h * 0.95, 0, -h * 1.02);
  ctx.bezierCurveTo(w * 0.14, -h * 0.95, w * 0.46, -h * 0.7, w * 0.34, -h * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = "transparent";

  // side petals
  for (const sd of [-1, 1]) {
    ctx.fillStyle = grad(-w * 0.2 * sd, 0, -w * 0.32 * sd, -h);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-w * 0.64 * sd, -h * 0.05, -w * 0.72 * sd, -h * 0.7, -w * 0.34 * sd, -h * 0.96);
    ctx.bezierCurveTo(-w * 0.2 * sd, -h * 0.7, -w * 0.05 * sd, -h * 0.45, w * 0.08 * sd, -h * 0.2);
    ctx.closePath();
    ctx.fill();
  }

  // front petal
  ctx.fillStyle = grad(0, 0, 0, -h * 0.9);
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.bezierCurveTo(-w * 0.5, -h * 0.05, -w * 0.38, -h * 0.68, 0, -h * 0.87);
  ctx.bezierCurveTo(w * 0.38, -h * 0.68, w * 0.5, -h * 0.05, 0, 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,10,30,0.35)";
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // highlight
  ctx.strokeStyle = "rgba(255,235,240,0.55)";
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-w * 0.06, -h * 0.18);
  ctx.quadraticCurveTo(-w * 0.15, -h * 0.5, -w * 0.05, -h * 0.74);
  ctx.stroke();

  // small sepal
  ctx.fillStyle = "#2f7a32";
  ctx.beginPath();
  ctx.ellipse(0, 3, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBreath(t) {
  for (const b of breath) {
    const g = easeOut(prog(t, 4.0 + b.delay, 4.9 + b.delay));
    if (g <= 0) continue;
    ctx.strokeStyle = `rgba(120,170,110,${0.6 * g})`;
    ctx.lineWidth = 0.8;
    for (const d of b.dots) {
      const x = lerp(b.cx, d.x, g), y = lerp(b.cy, d.y, g);
      ctx.beginPath();
      ctx.moveTo(b.cx * 0.88, b.cy * 0.88);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    for (const d of b.dots) {
      const x = lerp(b.cx, d.x, g), y = lerp(b.cy, d.y, g);
      ctx.fillStyle = d.c;
      ctx.globalAlpha = g;
      ctx.beginPath();
      ctx.arc(x, y, d.r * g, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// front paper wings that fold around the bouquet
function drawWing(p, side) {
  const e = easeOut(p);
  if (e <= 0) return;
  const n = 9;
  const a0 = side * 0.72;
  const a1 = side * (0.72 + 0.8 * e);
  const R = 210;
  const oy = -22;
  for (let i = 0; i < n; i++) {
    const s0 = lerp(a0, a1, i / n);
    const s1 = lerp(a0, a1, (i + 1) / n);
    const sm = (s0 + s1) / 2;
    const rr = R * (0.92 + 0.08 * Math.sin(i * 2.1));
    const [x0, y0] = polar(s0, rr * 0.93);
    const [x1, y1] = polar(s1, rr * 0.93);
    const [xm, ym] = polar(sm, rr * 1.03);
    const light = i % 2 === 0;
    const g = ctx.createLinearGradient(0, oy, xm, ym + oy);
    g.addColorStop(0, light ? "#a06c22" : "#7b4f16");
    g.addColorStop(0.5, light ? "#e8bb5c" : "#c4913a");
    g.addColorStop(1, light ? "#ffe39c" : "#e5b964");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, oy);
    ctx.lineTo(x0, y0 + oy);
    ctx.quadraticCurveTo(xm, ym + oy, x1, y1 + oy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(90,55,10,0.4)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

function drawRibbon(p) {
  const k = easeBack(p);
  if (k <= 0) return;
  ctx.save();
  ctx.translate(0, -4);
  ctx.scale(k, k);

  const red = ctx.createLinearGradient(-70, -40, 70, 60);
  red.addColorStop(0, "#ff4d6a");
  red.addColorStop(0.5, "#d0122f");
  red.addColorStop(1, "#7e0a1e");

  // band around the bundle
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.ellipse(0, 2, 36, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // tails
  for (const sd of [-1, 1]) {
    ctx.fillStyle = red;
    ctx.beginPath();
    ctx.moveTo(sd * 2, 2);
    ctx.bezierCurveTo(sd * 22, 28, sd * 14, 62, sd * 38, 100);
    ctx.lineTo(sd * 28, 90);
    ctx.lineTo(sd * 20, 104);
    ctx.bezierCurveTo(sd * 2, 70, sd * 6, 30, -sd * 8, 6);
    ctx.closePath();
    ctx.fill();
  }

  // loops
  for (const sd of [-1, 1]) {
    ctx.fillStyle = red;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(sd * 30, -44, sd * 78, -34, sd * 68, -2);
    ctx.bezierCurveTo(sd * 62, 20, sd * 26, 14, 0, 0);
    ctx.fill();
    ctx.fillStyle = "rgba(90,0,15,0.45)";
    ctx.beginPath();
    ctx.moveTo(sd * 6, -2);
    ctx.bezierCurveTo(sd * 28, -26, sd * 56, -22, sd * 52, -4);
    ctx.bezierCurveTo(sd * 46, 8, sd * 24, 6, sd * 6, -2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,190,200,0.5)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sd * 10, -10);
    ctx.quadraticCurveTo(sd * 36, -36, sd * 62, -18);
    ctx.stroke();
  }

  // knot
  const kg = ctx.createRadialGradient(-3, -4, 1, 0, 0, 13);
  kg.addColorStop(0, "#ff7088");
  kg.addColorStop(1, "#a50d26");
  ctx.fillStyle = kg;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function updatePetals(t, dt) {
  if (t > 5.4 && t - lastSpawn > 0.09) {
    lastSpawn = t;
    petals.push({
      x: rand(-300, 300),
      y: rand(-400, -170),
      vy: rand(18, 42),
      vx: rand(-8, 8),
      rot: rand(0, Math.PI * 2),
      vr: rand(-2, 2),
      ph: rand(0, Math.PI * 2),
      size: rand(3, 6),
      c: Math.random() < 0.6 ? "#ff7f98" : "#ffb3c3",
      life: 0,
    });
    petalCount++;
  }
  for (const p of petals) {
    p.life += dt;
    p.y += p.vy * dt;
    p.x += (p.vx + Math.sin(t * 1.6 + p.ph) * 14) * dt;
    p.rot += p.vr * dt;
  }
  petals = petals.filter((p) => p.y < 260);
}

function drawPetals() {
  for (const p of petals) {
    const a = clamp(p.life * 2) * clamp((260 - p.y) / 80);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSparkles(t, p) {
  if (p <= 0) return;
  for (const s of sparkles) {
    const a = Math.pow(Math.max(0, Math.sin(t * s.sp + s.ph)), 3) * p;
    if (a < 0.02) continue;
    const r = s.size;
    ctx.strokeStyle = `rgba(${s.c},${a})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s.x - r, s.y);
    ctx.lineTo(s.x + r, s.y);
    ctx.moveTo(s.x, s.y - r);
    ctx.lineTo(s.x, s.y + r);
    ctx.stroke();
    ctx.fillStyle = `rgba(${s.c},${a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
}

function updateHud(t) {
  let bloomed = 0, sum = 0;
  for (const c of tulips) {
    const b = prog(t, c.bloomStart, c.bloomStart + 0.9);
    sum += b;
    if (b > 0.5) bloomed++;
  }
  elTulips.textContent = bloomed;
  elBloom.textContent = Math.round((sum / tulips.length) * 100) + "%";
  elPetals.textContent = petalCount;
  elMsg.classList.toggle("show", t > 7.2);
  elHint.classList.toggle("show", t > 9);
}

// ---------- main loop ----------
function frame(now) {
  const t = (now - start) / 1000;
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  drawBackground(t);

  ctx.save();
  ctx.translate(TX, TY);
  ctx.scale(S, S);

  drawGlow(prog(t, 0.5, 4));
  drawFan(prog(t, 0.2, 1.8));
  drawLeaves(t);
  drawStems(t);
  drawBreath(t);
  for (const c of drawOrder) drawTulip(c, t);
  drawWing(prog(t, 5.0, 6.1), -1);
  drawWing(prog(t, 5.0, 6.1), 1);
  drawHandle(prog(t, 0.4, 1.7));
  drawRibbon(prog(t, 5.9, 6.7));
  updatePetals(t, dt);
  drawPetals();
  drawSparkles(t, prog(t, 5.5, 7));

  ctx.restore();

  updateHud(t);
  requestAnimationFrame(frame);
}

function restart() {
  start = performance.now();
  lastSpawn = 0;
  petals = [];
  petalCount = 0;
  buildBreath();
  buildSparkles();
}

window.addEventListener("resize", resize);
window.addEventListener("click", restart);

resize();
restart();
requestAnimationFrame(frame);
