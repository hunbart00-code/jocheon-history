// =============================================================
//  v2.4.1 미니게임 화면 효과 (캔버스 위 알갱이·빛·분위기)
//   전투·성 지키기·무역이 같이 써요. 좌표는 각 게임 캔버스 좌표 그대로.
//   spark 불꽃 튐 · dust 흙먼지 · smoke 연기 · debris 파편 · ring 충격파 · glow 빛 번쩍
//   ember 불티 · coin 엽전 튀기 · leaf/snow/mote 날리는 것 · decal 바닥 자국
// =============================================================
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);

// 부드러운 동그라미 그림 (색마다 한 번만 만들어요)
const dotCache = new Map();
function softDot(col) {
  let c = dotCache.get(col); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(0.45, col.replace(/[\d.]+\)$/, m => (parseFloat(m) * 0.55).toFixed(2) + ')')); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); dotCache.set(col, c); return c;
}

export class FX {
  constructor() { this.p = []; this.decals = []; this.amb = []; this.t = 0; }
  clear() { this.p.length = 0; this.decals.length = 0; }
  add(o) { if (this.p.length < 700) this.p.push(o); return o; }

  // 칼끝 불꽃 (짧고 빠른 선)
  spark(x, y, n = 8, col = '#ffe27a', speed = 220) {
    for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(0.4, 1) * speed; this.add({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25, g: 520, life: rnd(0.18, 0.38), t: 0, col, w: rnd(1.5, 2.6) }); }
  }
  // 흙먼지 (발밑에서 퍼지는 연한 덩어리)
  dust(x, y, n = 3, col = 'rgba(214,190,140,0.55)', s = 1) {
    for (let i = 0; i < n; i++) this.add({ k: 'puff', x: x + rnd(-6, 6) * s, y: y + rnd(-2, 2), vx: rnd(-26, 26) * s, vy: rnd(-16, -4) * s, g: 0, drag: 2.4, life: rnd(0.45, 0.8), t: 0, r0: rnd(4, 7) * s, r1: rnd(12, 20) * s, col, ground: true });
  }
  smoke(x, y, n = 4, s = 1, col = 'rgba(80,80,90,0.55)') {
    for (let i = 0; i < n; i++) this.add({ k: 'puff', x: x + rnd(-8, 8) * s, y: y + rnd(-6, 6) * s, vx: rnd(-14, 14) * s, vy: rnd(-46, -20) * s, g: 0, drag: 0.9, life: rnd(0.9, 1.6), t: 0, r0: rnd(6, 10) * s, r1: rnd(22, 34) * s, col });
  }
  fire(x, y, n = 5, s = 1) {
    for (let i = 0; i < n; i++) this.add({ k: 'puff', add: true, x: x + rnd(-6, 6) * s, y: y + rnd(-4, 4) * s, vx: rnd(-18, 18) * s, vy: rnd(-90, -40) * s, g: 0, drag: 1.4, life: rnd(0.3, 0.55), t: 0, r0: rnd(8, 12) * s, r1: rnd(2, 5) * s, col: i % 2 ? 'rgba(255,170,50,0.9)' : 'rgba(255,90,30,0.85)' });
  }
  ember(x, y, n = 6, s = 1) {
    for (let i = 0; i < n; i++) this.add({ k: 'dot', add: true, x: x + rnd(-10, 10) * s, y, vx: rnd(-30, 30), vy: rnd(-120, -50), g: -20, drag: 0.6, life: rnd(0.6, 1.2), t: 0, r: rnd(1.2, 2.4), col: '#ffb040' });
  }
  // 파편 (튀어 올랐다 떨어져 바닥에서 한 번 튀어요)
  debris(x, y, n = 8, cols = ['#7a5a3a', '#5a4030', '#9a8a70'], speed = 200, floor = null) {
    for (let i = 0; i < n; i++) { const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), v = rnd(0.35, 1) * speed; this.add({ k: 'chunk', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 640, life: rnd(0.7, 1.1), t: 0, s: rnd(2, 4.5), rot: rnd(0, TAU), vr: rnd(-12, 12), col: cols[i % cols.length], floor: floor ?? y + rnd(4, 14) }); }
  }
  ring(x, y, r = 50, col = 'rgba(255,255,255,0.9)', life = 0.4, w = 5) { this.add({ k: 'ring', x, y, r, col, life, t: 0, w, ground: true }); }
  glow(x, y, r = 60, col = 'rgba(255,220,140,0.9)', life = 0.25) { this.add({ k: 'glow', add: true, x, y, r, col, life, t: 0 }); }
  // 엽전 튀기 (처치·판매 때)
  coin(x, y, n = 3) {
    for (let i = 0; i < n; i++) this.add({ k: 'coin', x, y, vx: rnd(-70, 70), vy: rnd(-230, -150), g: 620, life: rnd(0.7, 0.9), t: 0, floor: y + rnd(6, 16), rot: rnd(0, TAU) });
  }
  // 바닥 자국 (그을음·발자국) — 천천히 사라져요
  decal(x, y, r = 26, col = 'rgba(30,20,10,0.35)', life = 6) { if (this.decals.length > 40) this.decals.shift(); this.decals.push({ x, y, r, col, life, t: 0, sq: rnd(0.5, 0.62) }); }
  // 쓰러지는 병사 그림 (뒤로 넘어지며 사라져요)
  fall(im, x, y, h, flip, dir = 1, tint = null) { if (im) this.add({ k: 'fall', im, x, y, h, flip, dir, life: 0.9, t: 0, tint }); }
  // 날아가는 글자 대신 쓰는 반짝 별
  twinkle(x, y, n = 5, col = '#fff6b0') { for (let i = 0; i < n; i++) this.add({ k: 'star', x: x + rnd(-16, 16), y: y + rnd(-16, 6), vx: 0, vy: rnd(-40, -16), g: 0, life: rnd(0.4, 0.8), t: 0, s: rnd(3, 6), col }); }

  step(dt) {
    this.t += dt;
    for (const o of this.p) {
      o.t += dt; if (o.vx === undefined) continue;
      if (o.drag) { const k = Math.exp(-o.drag * dt); o.vx *= k; o.vy *= k; }
      o.vy += (o.g || 0) * dt; o.x += o.vx * dt; o.y += o.vy * dt;
      if (o.vr) o.rot += o.vr * dt;
      if (o.floor !== undefined && o.y > o.floor && o.vy > 0) { o.y = o.floor; o.vy *= -0.35; o.vx *= 0.6; if (o.vr) o.vr *= 0.5; }
    }
    this.p = this.p.filter(o => o.t < o.life);
    for (const d of this.decals) d.t += dt; this.decals = this.decals.filter(d => d.t < d.life);
  }
  // 바닥에 붙는 것 (그림자보다 아래)
  drawGround(g) {
    for (const d of this.decals) { const a = 1 - d.t / d.life; g.globalAlpha = Math.min(1, a * 2); g.fillStyle = d.col; g.beginPath(); g.ellipse(d.x, d.y, d.r, d.r * d.sq, 0, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    for (const o of this.p) if (o.ground) this.one(g, o);
  }
  // 위에 뜨는 것
  draw(g) {
    for (const o of this.p) if (!o.ground && !o.add) this.one(g, o);
    g.globalCompositeOperation = 'lighter';
    for (const o of this.p) if (o.add) this.one(g, o);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  one(g, o) {
    const p = o.t / o.life, a = 1 - p;
    switch (o.k) {
      case 'spark': { const L = 0.035; g.globalAlpha = a; g.strokeStyle = o.col; g.lineWidth = o.w; g.lineCap = 'round'; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x - o.vx * L, o.y - o.vy * L); g.stroke(); break; }
      case 'puff': { const r = o.r0 + (o.r1 - o.r0) * (1 - (1 - p) * (1 - p)); g.globalAlpha = a * (p < 0.15 ? p / 0.15 : 1); g.drawImage(softDot(o.col), o.x - r, o.y - r, r * 2, r * 2); break; }
      case 'dot': g.globalAlpha = a; g.fillStyle = o.col; g.beginPath(); g.arc(o.x, o.y, o.r, 0, TAU); g.fill(); break;
      case 'chunk': g.globalAlpha = Math.min(1, a * 3); g.save(); g.translate(o.x, o.y); g.rotate(o.rot); g.fillStyle = o.col; g.fillRect(-o.s / 2, -o.s / 2, o.s, o.s * 0.8); g.restore(); break;
      case 'ring': { const r = o.r * (0.25 + 0.75 * (1 - (1 - p) ** 3)); g.globalAlpha = a; g.strokeStyle = o.col; g.lineWidth = o.w * a + 1; g.beginPath(); g.ellipse(o.x, o.y, r, r * 0.55, 0, 0, TAU); g.stroke(); break; }
      case 'glow': { const r = o.r * (0.6 + 0.4 * p); g.globalAlpha = a; g.drawImage(softDot(o.col), o.x - r, o.y - r, r * 2, r * 2); break; }
      case 'coin': { g.globalAlpha = Math.min(1, a * 3); const sx = Math.abs(Math.cos(o.t * 14 + o.rot)); g.fillStyle = '#ffd23a'; g.strokeStyle = '#8a5a00'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(o.x, o.y, 5 * sx + 0.8, 5, 0, 0, TAU); g.fill(); g.stroke(); break; }
      case 'star': { g.globalAlpha = a; g.fillStyle = o.col; const s = o.s * (1 - p * 0.5); g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.35 : s, an = i * Math.PI / 4 + o.t * 3; g.lineTo(o.x + Math.cos(an) * r, o.y + Math.sin(an) * r); } g.closePath(); g.fill(); break; }
      case 'fall': {
        const im = o.im, w = o.h * im.width / im.height, ang = Math.min(1, p * 2.2) * 1.45 * o.dir;
        g.globalAlpha = p < 0.55 ? 1 : (1 - p) / 0.45; g.save(); g.translate(o.x - o.dir * p * 10, o.y); g.rotate(-ang); if (o.flip) g.scale(-1, 1);
        g.filter = 'brightness(1.6) saturate(0.4)'; g.drawImage(im, -w / 2, -o.h, w, o.h); g.restore(); g.filter = 'none';
        break;
      }
    }
    g.globalAlpha = 1;
  }
}

// ---------- 분위기 ----------
// 화면 가장자리를 어둡게 (게임 화면이 한층 깊어 보여요)
const vigCache = new Map();
export function vignette(g, W, H, k = 0.42, tint = '0,0,0') {
  const key = W + 'x' + H + k + tint; let c = vigCache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const gr = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.58);
    gr.addColorStop(0, `rgba(${tint},0)`); gr.addColorStop(1, `rgba(${tint},${k})`); x.fillStyle = gr; x.fillRect(0, 0, W, H); vigCache.set(key, c);
  }
  g.drawImage(c, 0, 0);
}
// 시대마다 빛 색 (따뜻한 해질녘 · 맑은 낮 · 푸른 우주)
export const GRADE = [
  { top: 'rgba(255,200,120,0.10)', bot: 'rgba(60,30,10,0.16)' },
  { top: 'rgba(255,225,160,0.10)', bot: 'rgba(50,30,20,0.16)' },
  { top: 'rgba(200,225,255,0.08)', bot: 'rgba(20,30,50,0.18)' },
  { top: 'rgba(170,130,255,0.12)', bot: 'rgba(20,10,50,0.22)' },
];
export function grade(g, W, H, set) {
  const gc = GRADE[set] || GRADE[0], gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, gc.top); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, gc.bot); g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
// 구름 그림자가 천천히 땅 위를 지나가요
export function cloudShadows(g, W, H, t, a = 0.12) {
  for (let i = 0; i < 3; i++) {
    const sp = 9 + i * 4, x = ((t * sp + i * 420) % (W + 520)) - 260, y = H * (0.22 + i * 0.28), r = 150 + i * 30;
    g.globalAlpha = a; g.drawImage(softDot('rgba(10,20,30,0.9)'), x - r, y - r * 0.55, r * 2, r * 1.1);
  }
  g.globalAlpha = 1;
}
// 날리는 것 (나뭇잎·꽃잎·먼지·별가루) — 시대 묶음(set)에 따라 달라요
export class Ambient {
  constructor(W, H, set, n = 26) {
    this.W = W; this.H = H; this.set = set;
    const kind = set <= 1 ? 'leaf' : set === 2 ? 'mote' : 'star';
    this.a = Array.from({ length: n }, () => this.spawn(kind, true));
  }
  spawn(kind, any) {
    const W = this.W, H = this.H;
    return { kind, x: rnd(-40, W), y: any ? rnd(0, H) : -10, vx: kind === 'leaf' ? rnd(16, 40) : rnd(-6, 6), vy: kind === 'leaf' ? rnd(18, 34) : rnd(-8, 8), ph: rnd(0, TAU), s: rnd(0.7, 1.3),
      col: kind === 'leaf' ? ['#e8b04a', '#d8703a', '#f3d36a', '#9ccf5a', '#f6a8c0'][Math.floor(rnd(0, 5))] : kind === 'mote' ? 'rgba(255,240,200,0.7)' : ['#bfe8ff', '#e0c8ff', '#fff'][Math.floor(rnd(0, 3))] };
  }
  draw(g, dt, t) {
    for (const o of this.a) {
      o.ph += dt * 2; o.x += (o.vx + Math.sin(o.ph) * 14) * dt; o.y += o.vy * dt;
      if (o.y > this.H + 10 || o.x > this.W + 20 || o.y < -20 || o.x < -60) Object.assign(o, this.spawn(o.kind, o.kind !== 'leaf'));
      if (o.kind === 'leaf') { g.save(); g.translate(o.x, o.y); g.rotate(Math.sin(o.ph) * 1.2); g.scale(o.s, o.s * Math.abs(Math.cos(o.ph * 0.7)) + 0.2); g.fillStyle = o.col; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(0, 0, 4, 2, 0, 0, TAU); g.fill(); g.restore(); }
      else { const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + o.ph)); g.globalAlpha = tw * 0.8; g.fillStyle = o.col; g.fillRect(o.x, o.y, 2 * o.s, 2 * o.s); }
    }
    g.globalAlpha = 1;
  }
}
// 둥근 체력 막대 (테두리·윤기)
export function hpBar(g, x, y, w, h, v, col = '#ff5040', back = 'rgba(20,10,10,0.75)') {
  const r = h / 2; v = Math.max(0, Math.min(1, v));
  g.fillStyle = 'rgba(255,255,255,0.9)'; rr(g, x - 1.5, y - 1.5, w + 3, h + 3, r + 1.5); g.fill();
  g.fillStyle = back; rr(g, x, y, w, h, r); g.fill();
  if (v > 0) { g.fillStyle = col; rr(g, x, y, Math.max(h, w * v), h, r); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; rr(g, x + 1.5, y + 1, Math.max(0, w * v - 3), h * 0.35, r * 0.4); g.fill(); }
}
function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
