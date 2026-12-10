// =============================================================
//  v2.7 외전 미니게임 10종 (캔버스 960×540)
//   catch 곰 동굴 · target 온달 활쏘기 · stack 석가탑 · spot 대장경 · simon 편경
//   dodge 김만덕 쌀배 · stealth 독립 선언서 · rhythm 톤즈 밴드 · launch 누리호 · decode 외계 신호
//   그림은 모두 img/side/ (제미나이) — 없으면 그 자리만 비워 두어요
//   runSideGame(sd, { era, heroImg, teacher }) → Promise<{ win, score }>
// =============================================================
import { sfx, note, preloadSfx } from './audio.js?v=202612101706';
import { imageSrc } from './images.js?v=202612101706';
import * as J from './juice.js?v=202612101706';
import { FX } from './fx.js?v=202612101706';

const W = 960, H = 540;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const loadImg = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const ui = id => imageSrc('ui', id) || `img/ui/${id}.png`;
const FONT = "'Jua', sans-serif";

// ---------- 그리기 도우미 ----------
function cover(g, im, a = 1) {
  if (!im) { g.fillStyle = '#1a1422'; g.fillRect(0, 0, W, H); return; }
  const k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k;
  g.globalAlpha = a; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); g.globalAlpha = 1;
}
// 높이(h)에 맞춰 그리기 · ax/ay = 기준점 (0.5,0.5 = 가운데)
function spr(g, im, x, y, h, o = {}) {
  if (!im) return { w: 0, h: 0 };
  const w = o.w || im.width * h / im.height, hh = o.w ? im.height * o.w / im.width : h;
  g.save(); g.globalAlpha = o.a ?? 1; g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.flip) g.scale(-1, 1);
  if (o.sx || o.sy) g.scale(o.sx || 1, o.sy || 1);
  g.drawImage(im, -w * (o.ax ?? 0.5), -hh * (o.ay ?? 0.5), w, hh); g.restore();
  return { w, h: hh };
}
const sizeOf = (im, h) => im ? { w: im.width * h / im.height, h } : { w: h, h };
function txt(g, s, x, y, size, col = '#fff8e4', align = 'center', stroke = '#000a') {
  g.font = `${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle';
  if (stroke) { g.lineWidth = Math.max(3, size / 7); g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(s, x, y); }
  g.fillStyle = col; g.fillText(s, x, y);
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function shade(g, a = 0.35) { g.fillStyle = `rgba(10,6,16,${a})`; g.fillRect(0, 0, W, H); }

// ---------- 게임마다 쓰는 그림 ----------
const ASSETS = {
  catch: ['bear', 'ssuk', 'garlic', 'meat', 'honey', 'fish'],
  target: ['target', 'target_gold', 'arrow'],
  stack: ['pg_base', 'pg_body', 'pg_roof', 'pg_top'],
  spot: ['woodblock'],
  simon: ['pyeon_frame', 'pyeon_stone', 'mallet'],
  dodge: ['boat', 'reef', 'whirl', 'ricesack'],
  stealth: ['press', 'papers', 'police_f', 'police_b'],
  rhythm: ['trumpet', 'drum', 'clarinet', 'tuba'],
  launch: ['nuri1', 'nuri2', 'nuri3', 'satellite'],
  decode: ['crystal'],
};

// =============================================================
//  공통 틀: 위 표시줄 · 나가기 · 시작 카드 · 3·2·1 · 끝 알림
// =============================================================
export async function runSideGame(sd, opt = {}) {
  const kind = sd.game;
  const img = {}; await Promise.all([...(ASSETS[kind] || []), `${sd.id}g`].map(async n => { img[n] = await loadImg(imageSrc('side', n)); }));
  const bg = img[`${sd.id}g`]; preloadSfx();
  const root = document.createElement('div'); root.className = 'war sg'; root.id = 'sg'; root.dataset.game = kind;
  root.innerHTML = `<div class="war-top has-ctl"><div class="sg-chips" id="sgChips"></div><span style="flex:1"></span><span class="dl-title sg-title">외전 ${sd.era} · ${esc(sd.name)}</span></div>
    <div class="war-stage"><canvas id="sgCv" width="${W}" height="${H}"></canvas></div>
    <div class="mx-ctl"><button class="mx-btn" id="sgQuit" title="나가기"><img src="${ui('ic_door')}" alt="나가기"></button></div>`;
  document.body.appendChild(root);
  const cv = root.querySelector('#sgCv'), g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
  const fit = () => { const st = cv.parentElement, w = st.clientWidth - 8, h = st.clientHeight - 8, k = Math.min(w / W, h / H); cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; };
  window.addEventListener('resize', fit); fit(); requestAnimationFrame(fit);
  const fx = new FX();
  const S = { hearts: 3, paused: true, over: false, t: 0 };
  const chips = root.querySelector('#sgChips');
  const hud = (list) => { chips.innerHTML = list.map(c => `<div class="td-stat sg-chip ${c.cls || ''}">${c.ic ? `<b>${c.ic}</b>` : ''}${c.lb ? `<small>${c.lb}</small>` : ''}<span>${c.v}</span></div>`).join(''); };
  const hearts = () => '♥'.repeat(Math.max(0, S.hearts)) + '<i class="sg-lost">' + '♥'.repeat(Math.max(0, (S.maxHearts || 3) - S.hearts)) + '</i>';
  const stage = () => root.querySelector('.war-stage');
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  let game = null, raf = 0, last = 0, resolveEnd;
  const done = new Promise(r => { resolveEnd = r; });
  const end = (win, score = 0, msg = '') => {
    if (S.over) return; S.over = true;
    setTimeout(() => {
      sfx(win ? 'fanfare' : 'wrong');
      if (win) J.confetti(root, 60);
      J.banner(root, win ? '성공!' : '아쉬워요…', { sub: msg, tone: win ? 'gold' : 'red', ms: 1700 });
      setTimeout(() => { cleanup(); root.classList.add('out'); setTimeout(() => root.remove(), 450); resolveEnd({ win, score }); }, 1900);
    }, 250);
  };
  const ctx = {
    g, img, bg, fx, S, root, hud, hearts, end, pt, stage,
    hurt(n = 1) { S.hearts -= n; sfx('wrong'); J.shake(stage(), 8, 300); J.flash(root, 'rgba(255,60,40,.35)', 200); if (S.hearts <= 0) end(false, 0, '하트를 모두 잃었어요'); },
    pop(x, y, t, cls = '') { const r = cv.getBoundingClientRect(), rr = root.getBoundingClientRect(); J.pop(root, r.left - rr.left + x * r.width / W, r.top - rr.top + y * r.height / H, t, cls); },
  };
  game = GAMES[kind](ctx);
  S.maxHearts = S.hearts;
  // 입력
  const down = e => { if (S.paused || S.over) return; e.preventDefault(); cv.setPointerCapture?.(e.pointerId); game.down?.(...pt(e), e); };
  const move = e => { if (S.paused || S.over) return; game.move?.(...pt(e), e); };
  const up = e => { if (S.over) return; game.up?.(...pt(e), e); };
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const key = (e, d) => { if (S.paused || S.over || e.repeat && d) return; if (game.key?.(e.key, d)) e.preventDefault(); };
  const kd = e => key(e, true), ku = e => key(e, false);
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  const loop = now => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (!S.paused && !S.over) { S.t += dt; if (window.__sgBot) game.bot?.(dt); game.update?.(dt); }
    game.draw(g, dt); fx.step(dt); fx.draw(g);
    raf = requestAnimationFrame(loop);
  };
  const cleanup = () => { cancelAnimationFrame(raf); window.removeEventListener('resize', fit); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); game.stop?.(); };
  raf = requestAnimationFrame(loop);
  // 나가기
  root.querySelector('#sgQuit').onclick = async () => {
    if (S.over) return; sfx('click'); const was = S.paused; S.paused = true;
    const ok = await askQuit(root); if (ok) { S.over = true; cleanup(); root.classList.add('out'); setTimeout(() => root.remove(), 400); resolveEnd({ win: false, quit: true, score: 0 }); }
    else S.paused = was;
  };
  // 시작 카드 → 3·2·1
  if (opt.auto) { S.paused = false; game.start?.(); }
  else {
    await introCard(root, sd, opt);
    for (const n of ['3', '2', '1']) { if (S.over) break; J.banner(root, n, { tone: 'gold', ms: 600 }); sfx('tick'); await wait(650); }
    if (!S.over) { J.banner(root, '시작!', { tone: 'gold', ms: 700 }); sfx('horn'); S.paused = false; game.start?.(); }
  }
  window.__sg = { ctx, game, S };   // 점검용
  return done;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
function introCard(root, sd, opt) {
  return new Promise(res => {
    const el = document.createElement('div'); el.className = 'hw sg-intro';
    el.innerHTML = `<div class="hw-box sg-ibox">
      <div class="hw-head">${opt.heroImg ? `<img class="sg-face" src="${opt.heroImg}" alt="">` : ''}<div><h2>${esc(sd.name)}</h2><p>외전 ${sd.era} · ${esc(sd.years)}</p></div></div>
      <div class="hw-goal"><img class="hw-star" src="${ui('ic_star')}" alt=""><span>${esc(sd.goal)}</span></div>
      <button class="hw-go btn9 red" id="sgGo">시작!</button></div>`;
    root.appendChild(el); sfx('doom1');
    el.querySelector('#sgGo').onclick = () => { sfx('click'); el.classList.add('out'); setTimeout(() => el.remove(), 250); res(); };
  });
}
function askQuit(root) {
  return new Promise(res => {
    const el = document.createElement('div'); el.className = 'hw sg-ask';
    el.innerHTML = `<div class="hw-box sg-abox"><h3>그만할까요?</h3><div class="sg-abtn"><button class="btn9 gray" data-q="0">계속하기</button><button class="btn9 red" data-q="1">그만하기</button></div></div>`;
    root.appendChild(el);
    el.onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; sfx('click'); el.remove(); res(b.dataset.q === '1'); };
  });
}

// =============================================================
//  1. 곰 동굴 — 쑥·마늘만 받아요 (21일)
// =============================================================
function gCatch(c) {
  const { img, S } = c, NEED = 21, TIME = 75, GOOD = ['ssuk', 'garlic'], BAD = ['meat', 'honey', 'fish'];
  const bear = { x: W / 2, tx: W / 2, y: H - 92, hit: 0 }; let items = [], spawnT = 0.6, days = 0, keys = { l: 0, r: 0 }, joy = 0;
  const upd = () => c.hud([{ ic: '', v: c.hearts(), cls: 'life' }, { lb: '버틴 날', v: `${days} / ${NEED}` }, { lb: '남은 시간', v: Math.max(0, Math.ceil(TIME - S.t)) }]);
  upd();
  return {
    down(x) { bear.tx = x; }, move(x, y, e) { if (e.buttons || e.pointerType === 'touch') bear.tx = x; },
    key(k, d) { if (k === 'ArrowLeft' || k === 'a') { keys.l = d; return true; } if (k === 'ArrowRight' || k === 'd') { keys.r = d; return true; } },
    bot() { const g = items.filter(i => i.good && !i.gone && i.y < bear.y).sort((a, b) => b.y - a.y)[0]; const bad = items.filter(i => !i.good && i.y > bear.y - 200 && i.y < bear.y); let tx = g ? g.x : W / 2; if (bad.some(b => Math.abs(b.x - tx) < 90)) tx = clamp(tx + (tx < W / 2 ? 180 : -180), 70, W - 70); bear.tx = tx; },
    update(dt) {
      if (keys.l || keys.r) bear.tx = bear.x + (keys.r - keys.l) * 60;
      bear.x += clamp(bear.tx - bear.x, -900 * dt, 900 * dt); bear.x = clamp(bear.x, 70, W - 70);
      spawnT -= dt; if (spawnT <= 0) {
        const t = S.t / TIME; spawnT = 0.85 - t * 0.35 + Math.random() * 0.25;
        const good = Math.random() < 0.58; const n = good ? GOOD[Math.random() * 2 | 0] : BAD[Math.random() * 3 | 0];
        items.push({ n, good, x: 60 + Math.random() * (W - 120), y: -40, v: 170 + S.t * 3.2 + Math.random() * 60, r: (Math.random() - 0.5) * 2 });
      }
      for (const it of items) {
        it.y += it.v * dt; it.r += dt * 1.5;
        if (!it.gone && it.y > bear.y - 70 && it.y < bear.y + 10 && Math.abs(it.x - bear.x) < 72) {
          it.gone = true;
          if (it.good) { days++; joy = 0.4; sfx('coin1'); c.fx.spark(it.x, it.y, 12, '#9fe870'); c.pop(it.x, it.y - 30, '+1일', 'good'); if (days >= NEED) c.end(true, days, '21일을 버텼어요!'); }
          else { bear.hit = 0.6; c.hurt(); }
          upd();
        }
      }
      items = items.filter(it => !it.gone && it.y < H + 60);
      bear.hit = Math.max(0, bear.hit - dt); joy = Math.max(0, joy - dt);
      if (Math.floor(S.t * 4) !== Math.floor((S.t - dt) * 4)) upd();
      if (S.t >= TIME) c.end(false, days, '시간이 다 됐어요');
    },
    draw(g) {
      cover(g, c.bg);
      for (const it of items) spr(g, img[it.n], it.x, it.y, it.good ? 62 : 58, { rot: it.r * 0.3 });
      const b = 1 + Math.sin(S.t * 10) * 0.02 + joy * 0.15;
      g.save(); if (bear.hit > 0 && Math.floor(bear.hit * 20) % 2) g.globalAlpha = 0.45;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(bear.x, bear.y + 70, 70, 14, 0, 0, Math.PI * 2); g.fill();
      spr(g, img.bear, bear.x, bear.y + 76, 168, { ay: 1, sy: b, sx: 2 - b }); g.restore();
    },
  };
}

// =============================================================
//  2. 온달 활쏘기 — 움직이는 과녁 (가운데 맞히면 2점, 금 과녁 3점)
// =============================================================
function gTarget(c) {
  const { img, S } = c, NEED = 15, TIME = 50, ARROWS = 30;
  let score = 0, arrows = ARROWS, tg = [], spawnT = 0.2, shots = [];
  const lanes = [150, 255, 360];
  const upd = () => c.hud([{ lb: '점수', v: `${score} / ${NEED}` }, { lb: '화살', v: arrows }, { lb: '남은 시간', v: Math.max(0, Math.ceil(TIME - S.t)) }]);
  upd();
  const spawn = () => {
    const gold = Math.random() < 0.16, dir = Math.random() < 0.5 ? 1 : -1, y = lanes[Math.random() * 3 | 0];
    if (tg.some(t => Math.abs(t.y - y) < 10 && (dir > 0 ? t.x < 160 : t.x > W - 160))) return;
    tg.push({ gold, x: dir > 0 ? -60 : W + 60, y, v: dir * (gold ? 210 : 100 + Math.random() * 80 + S.t * 1.5), r: gold ? 38 : 50, bob: Math.random() * 6 });
  };
  let botT = 0;
  return {
    bot(dt) { botT -= dt; if (botT > 0) return; const t = tg.filter(q => !q.gone && q.x > 60 && q.x < W - 60).sort((a, b) => b.gold - a.gold)[0]; if (t) { botT = 0.45; this.down(t.x, t.y + Math.sin(S.t * 2 + t.bob) * 6); } },
    down(x, y) {
      if (arrows <= 0) return; arrows--; sfx('arrow');
      shots.push({ x, y, t: 0 });
      let hit = null, best = 1e9;
      for (const t of tg) { const d = Math.hypot(t.x - x, t.y + Math.sin(S.t * 2 + t.bob) * 6 - y); if (!t.gone && d < t.r && d < best) { best = d; hit = t; } }
      if (hit) {
        hit.gone = 0.35; const p = hit.gold ? 3 : best < hit.r * 0.35 ? 2 : 1; score += p;
        sfx(p >= 2 ? 'kaching' : 'hit'); c.fx.spark(hit.x, hit.y, 14, hit.gold ? '#ffd84a' : '#fff1c0');
        c.pop(hit.x, hit.y - 44, hit.gold ? '+3 금 과녁!' : p === 2 ? '+2 명중!' : '+1', 'good');
        if (score >= NEED) c.end(true, score, '사냥 대회 1등!');
      }
      upd(); if (arrows <= 0 && score < NEED) setTimeout(() => !S.over && c.end(false, score, '화살이 떨어졌어요'), 600);
    },
    update(dt) {
      spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = 0.75 + Math.random() * 0.6; }
      for (const t of tg) { t.x += t.v * dt; if (t.gone) t.gone -= dt; }
      tg = tg.filter(t => t.x > -90 && t.x < W + 90 && !(t.gone !== undefined && t.gone <= 0 && t.gone !== false));
      for (const s of shots) s.t += dt; shots = shots.filter(s => s.t < 0.6);
      if (Math.floor(S.t * 4) !== Math.floor((S.t - dt) * 4)) upd();
      if (S.t >= TIME) c.end(false, score, '시간이 다 됐어요');
    },
    draw(g) {
      cover(g, c.bg);
      for (const t of tg) {
        const y = t.y + Math.sin(S.t * 2 + t.bob) * 6, a = t.gone ? Math.max(0, t.gone / 0.35) : 1;
        g.strokeStyle = 'rgba(80,50,20,.8)'; g.lineWidth = 4; g.beginPath(); g.moveTo(t.x, y + t.r * 0.8); g.lineTo(t.x, y + t.r + 40); g.stroke();
        spr(g, img[t.gold ? 'target_gold' : 'target'], t.x, y, t.r * 2.1, { a, sx: t.gone ? 1 + (0.35 - t.gone) : 1, sy: t.gone ? 1 + (0.35 - t.gone) : 1 });
      }
      for (const s of shots) { const k = Math.min(1, s.t / 0.12); spr(g, img.arrow, W / 2 + (s.x - W / 2) * k, H + 20 + (s.y - H - 20) * k, 70, { rot: Math.atan2(s.x - W / 2, H + 20 - s.y), a: s.t > 0.3 ? 1 - (s.t - 0.3) / 0.3 : 1 }); }
    },
  };
}

// =============================================================
//  3. 석가탑 쌓기 — 흔들리는 돌을 눌러서 떨어뜨려요
// =============================================================
function gStack(c) {
  const { img, S } = c;
  const PLAN = [['pg_base', 300], ['pg_base', 262], ['pg_body', 150], ['pg_roof', 250], ['pg_body', 128], ['pg_roof', 218], ['pg_body', 108], ['pg_roof', 190], ['pg_top', 62]];
  const hOf = (n, w) => { const im = img[n]; if (!im) return n === 'pg_roof' ? w * 0.22 : n === 'pg_top' ? w * 2.2 : w * 0.45; return Math.min(im.height * w / im.width, n === 'pg_top' ? 160 : 999); };
  const GROUND = H - 34; let placed = [], idx = 0, cur = null, cam = 0, camT = 0, perfect = 0, falling = [];
  const topOf = () => placed.length ? placed[placed.length - 1] : null;
  const stackTop = () => placed.length ? placed[placed.length - 1].y - placed[placed.length - 1].h : GROUND;
  const upd = () => c.hud([{ ic: '', v: c.hearts(), cls: 'life' }, { lb: '쌓은 돌', v: `${placed.length} / ${PLAN.length}` }]);
  const next = () => { const [n, w] = PLAN[idx]; cur = { n, w, h: hOf(n, w), t: 0, x: W / 2, y: 0, vy: 0, drop: false, sp: 1.7 + idx * 0.2, ph: Math.random() * 6 }; upd(); };
  next();
  const drop = () => { if (cur && !cur.drop) { cur.drop = true; cur.vy = 0; sfx('whoosh'); } };
  return {
    down: drop, key(k, d) { if (d && (k === ' ' || k === 'Enter')) { drop(); return true; } },
    bot() { if (cur && !cur.drop) { const b = topOf(), bx = b ? b.x : W / 2; if (Math.abs(cur.x - bx) < 6) drop(); } },
    update(dt) {
      camT = Math.max(0, (GROUND - stackTop()) - 250); cam += (camT - cam) * Math.min(1, dt * 4);
      if (!cur) return;
      const hookY = stackTop() - 150 - cur.h;   // 탑 꼭대기 위 150px 에서 흔들려요
      if (!cur.drop) { cur.t += dt; cur.x = W / 2 + Math.sin(cur.t * cur.sp + cur.ph) * 250; cur.y = hookY; return; }
      cur.vy += 2200 * dt; cur.y += cur.vy * dt;
      const land = stackTop() - cur.h;
      if (cur.y >= land) {
        const below = topOf(), bx = below ? below.x : W / 2, dx = cur.x - bx, tol = Math.min(cur.w, below ? below.w : 400) * 0.42;
        if (Math.abs(dx) <= tol) {
          let x = cur.x; const good = Math.abs(dx) < 9; if (good) { x = bx; perfect++; c.pop(x, land + cam - 10, '딱!', 'good'); sfx('kaching'); } else sfx('slam');
          placed.push({ n: cur.n, w: cur.w, h: cur.h, x, y: land + cur.h });
          J.shake(c.stage(), good ? 3 : 6, 200); c.fx.spark(x, land + cur.h + cam, 10, '#d8c8a8');
          idx++; cur = null; upd();
          if (idx >= PLAN.length) c.end(true, perfect, '석가탑 완성!'); else setTimeout(() => !S.over && next(), 380);
        } else {
          falling.push({ ...cur, vx: Math.sign(dx) * 160, rot: 0, vr: Math.sign(dx) * 3 }); cur = null; c.hurt(); upd();
          if (!S.over) setTimeout(() => !S.over && next(), 700);
        }
      }
    },
    draw(g, dt) {
      cover(g, c.bg);
      g.save(); g.translate(0, cam);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(W / 2, GROUND + 6, 190, 14, 0, 0, Math.PI * 2); g.fill();
      for (const p of placed) spr(g, img[p.n], p.x, p.y, p.h, { w: p.w, ay: 1 });
      if (cur) {
        if (!cur.drop) { g.strokeStyle = '#4a3220'; g.lineWidth = 3; g.beginPath(); g.moveTo(cur.x, cur.y - 400); g.lineTo(cur.x, cur.y); g.stroke(); }
        spr(g, img[cur.n], cur.x, cur.y + cur.h, cur.h, { w: cur.w, ay: 1 });
      }
      for (const f of falling) { f.vy += 2200 * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.rot += f.vr * dt; spr(g, img[f.n], f.x, f.y + f.h, f.h, { w: f.w, ay: 1, rot: f.rot }); }
      falling = falling.filter(f => f.y < H + 400 + cam);
      g.restore();
    },
  };
}

// =============================================================
//  4. 대장경 틀린 글자 — 모양이 다른 한자 하나 찾기
// =============================================================
const PAIRS = [['大', '犬'], ['王', '玉'], ['木', '本'], ['人', '入'], ['刀', '力'], ['午', '牛'], ['由', '田'], ['天', '夫'], ['目', '自'], ['休', '体'], ['鳥', '烏'], ['白', '百'], ['今', '令'], ['大', '太'], ['田', '甲'], ['小', '少'], ['王', '主'], ['水', '氷']];
const GRID = [[4, 3], [5, 3], [5, 4], [6, 4], [6, 4], [7, 4], [7, 5], [8, 5], [8, 5], [9, 5]];
function gSpot(c) {
  const { img, S } = c, NEED = 10; let TIME = 90, round = 0, grid = null, found = 0, flash = null, wrongAt = null, penalty = 0;
  const pairs = PAIRS.slice().sort(() => Math.random() - 0.5);
  const BX = 70, BY = 52, BW = W - 140, BH = H - 92;
  const upd = () => c.hud([{ lb: '찾은 글자', v: `${found} / ${NEED}` }, { lb: '남은 시간', v: Math.max(0, Math.ceil(TIME - S.t)) }]);
  const make = () => {
    const [cols, rows] = GRID[Math.min(round, GRID.length - 1)], p = pairs[round % pairs.length], flip = Math.random() < 0.5;
    const base = flip ? p[1] : p[0], odd = flip ? p[0] : p[1], k = Math.random() * cols * rows | 0;
    const cw = BW / cols, ch = BH / rows;
    grid = { cols, rows, cw, ch, cells: Array.from({ length: cols * rows }, (_, i) => ({ ch: i === k ? odd : base, odd: i === k, x: BX + (i % cols + 0.5) * cw, y: BY + ((i / cols | 0) + 0.5) * ch })) };
    upd();
  };
  make();
  let botT = 0.6;
  return {
    bot(dt) { botT -= dt; if (botT > 0 || !grid || flash) return; botT = 0.8; const q = grid.cells.find(c => c.odd); this.down(q.x, q.y); },
    down(x, y) {
      if (!grid || flash) return;
      const cell = grid.cells.find(q => Math.abs(q.x - x) < grid.cw / 2 && Math.abs(q.y - y) < grid.ch / 2); if (!cell) return;
      if (cell.odd) { found++; sfx('correct'); flash = { cell, t: 0.55 }; c.fx.spark(cell.x, cell.y, 14, '#ffe27a'); upd(); if (found >= NEED) c.end(true, Math.round(TIME - S.t), '틀린 글자를 모두 찾았어요!'); }
      else { TIME -= 4; penalty += 4; wrongAt = { cell, t: 0.5 }; sfx('wrong'); J.shake(c.stage(), 5, 200); c.pop(cell.x, cell.y - 30, '-4초', 'bad'); upd(); }
    },
    update(dt) {
      if (flash) { flash.t -= dt; if (flash.t <= 0) { flash = null; round++; if (!S.over) make(); } }
      if (wrongAt) { wrongAt.t -= dt; if (wrongAt.t <= 0) wrongAt = null; }
      if (Math.floor(S.t * 4) !== Math.floor((S.t - dt) * 4)) upd();
      if (S.t >= TIME) c.end(false, found, '시간이 다 됐어요');
    },
    draw(g) {
      cover(g, c.bg); shade(g, 0.45);
      if (img.woodblock) spr(g, img.woodblock, W / 2, BY + BH / 2, BH + 40, { w: BW + 60 });
      else { g.fillStyle = '#6b4424'; rrect(g, BX - 20, BY - 20, BW + 40, BH + 40, 16); g.fill(); }
      g.fillStyle = 'rgba(236,214,170,.86)'; rrect(g, BX, BY, BW, BH, 10); g.fill();
      if (!grid) return;
      const fs = Math.min(grid.cw, grid.ch) * 0.66;
      for (const q of grid.cells) {
        g.font = `bold ${fs}px "Noto Serif CJK KR","Noto Serif KR","Batang","Songti SC","serif"`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = 'rgba(255,250,235,.6)'; g.fillText(q.ch, q.x + 1.5, q.y + 2);
        g.fillStyle = '#2a160a'; g.fillText(q.ch, q.x, q.y);
      }
      if (flash) { g.strokeStyle = '#2f9a3a'; g.lineWidth = 6; g.beginPath(); g.arc(flash.cell.x, flash.cell.y, Math.min(grid.cw, grid.ch) * 0.46, 0, Math.PI * 2); g.stroke(); }
      if (wrongAt) { g.strokeStyle = 'rgba(210,40,30,.85)'; g.lineWidth = 6; const r = Math.min(grid.cw, grid.ch) * 0.3, q = wrongAt.cell; g.beginPath(); g.moveTo(q.x - r, q.y - r); g.lineTo(q.x + r, q.y + r); g.moveTo(q.x + r, q.y - r); g.lineTo(q.x - r, q.y + r); g.stroke(); }
    },
  };
}

// =============================================================
//  5. 편경 — 들은 소리 차례대로 따라 치기
// =============================================================
function gSimon(c) {
  const { img, S } = c, LENS = [3, 4, 5, 5, 6, 7], N = 8;
  const FREQ = [262, 294, 330, 392, 440, 523, 587, 659];
  // 편경 틀 (그림 비율 그대로) · 기둥 안쪽 21%~79% · 가로대 아래 26% — 돌 8개를 두 줄(4개씩)로 걸어요
  const FH = 500, FW = 720, FX = (W - FW) / 2, FY = 8;   // 틀을 옆으로 조금 넓혀 돌 4개가 넉넉히 들어가게
  const BEAM = FY + FH * 0.264, IN0 = FX + FW * 0.22, IN1 = FX + FW * 0.78, SH = 96;
  const stones = Array.from({ length: N }, (_, i) => ({ i, x: IN0 + ((i % 4) + 0.5) * (IN1 - IN0) / 4, y: i < 4 ? BEAM + 8 : BEAM + 128, glow: 0, sw: 0 }));
  const SW = (IN1 - IN0) / 4;
  let round = 0, seq = [], pos = 0, mode = 'wait', showT = 0, showI = 0, mal = null;
  const upd = () => c.hud([{ ic: '', v: c.hearts(), cls: 'life' }, { lb: '맞힌 차례', v: `${round} / ${LENS.length}` }]);
  const strike = (k, by) => { const s = stones[k]; s.glow = 0.5; s.sw = 0.18; note(FREQ[k], 'stone'); if (by) mal = { x: s.x, y: s.y + SH * 0.7, t: 0.25 }; };
  const play = () => { mode = 'show'; showI = 0; showT = 0.8; pos = 0; };
  const newRound = () => { while (seq.length < LENS[round]) seq.push(Math.random() * N | 0); play(); upd(); };
  const at = (x, y) => stones.find(q => Math.abs(q.x - x) < SW / 2 && y > q.y - 6 && y < q.y + SH + 8);
  return {
    start() { newRound(); },
    bot(dt) { if (mode !== 'input') return; this._bt = (this._bt || 0) - dt; if (this._bt > 0) return; this._bt = 0.35; const st = stones[seq[pos]]; this.down(st.x, st.y + SH / 2); },
    down(x, y) {
      if (mode !== 'input') return;
      const s = at(x, y); if (!s) return;
      strike(s.i, true);
      if (s.i === seq[pos]) { pos++; if (pos >= seq.length) { round++; upd(); mode = 'wait'; if (round < LENS.length) c.pop(W / 2, 60, '좋아요!', 'good'); sfx('correct');
        if (round >= LENS.length) c.end(true, S.hearts, '세종도 감탄한 귀!'); else setTimeout(() => !S.over && newRound(), 1100); } }
      else { mode = 'wait'; c.hurt(); upd(); if (!S.over) setTimeout(() => !S.over && play(), 1200); }
    },
    update(dt) {
      for (const s of stones) { s.glow = Math.max(0, s.glow - dt); s.sw = Math.max(0, s.sw - dt * 0.5); }
      if (mal) { mal.t -= dt; if (mal.t <= 0) mal = null; }
      if (mode === 'show') { showT -= dt; if (showT <= 0) { if (showI < seq.length) { strike(seq[showI]); showI++; showT = Math.max(0.42, 0.66 - round * 0.04); } else { mode = 'input'; pos = 0; } } }
    },
    draw(g) {
      cover(g, c.bg); shade(g, 0.15);
      if (img.pyeon_frame) g.drawImage(img.pyeon_frame, FX, FY, FW, FH);
      for (const s of [...stones.slice(4), ...stones.slice(0, 4)]) {   // 아랫줄을 먼저 그려서 끈이 윗줄 뒤로 지나가요
        g.strokeStyle = '#b8322b'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(s.x, BEAM); g.lineTo(s.x, s.y + 6); g.stroke();
        const rot = Math.sin(S.t * 30) * s.sw * 0.6;
        g.save(); if (s.glow) { g.shadowColor = '#ffe9a0'; g.shadowBlur = 30 * s.glow / 0.5; } spr(g, img.pyeon_stone, s.x, s.y, SH, { ay: 0, rot }); g.restore();
      }
      if (mal) spr(g, img.mallet, mal.x + 34, mal.y, 84, { rot: -0.6 + (0.25 - mal.t) * 3 });
      txt(g, mode === 'show' ? '잘 들어요…' : mode === 'input' ? `따라 쳐요 ${pos} / ${seq.length}` : '', W / 2, H - 22, 32, mode === 'input' ? '#ffe27a' : '#fff8e4');
    },
  };
}

// =============================================================
//  6. 김만덕 쌀배 — 바위·소용돌이를 피하고 쌀가마를 실어요
// =============================================================
function gDodge(c) {
  const { img, S } = c, NEED = 12, TIME = 60;
  const boat = { x: W / 2, tx: W / 2, y: H - 110, inv: 0 }; let obs = [], spawnT = 0.8, riceT = 1.2, rice = 0, scroll = 0, keys = { l: 0, r: 0 };
  const upd = () => c.hud([{ ic: '', v: c.hearts(), cls: 'life' }, { lb: '쌀가마', v: `${rice} / ${NEED}` }, { lb: '제주까지', v: `${Math.min(100, Math.round(S.t / TIME * 100))}%` }]);
  upd();
  return {
    down(x) { boat.tx = x; }, move(x, y, e) { if (e.buttons || e.pointerType === 'touch') boat.tx = x; },
    key(k, d) { if (k === 'ArrowLeft' || k === 'a') { keys.l = d; return true; } if (k === 'ArrowRight' || k === 'd') { keys.r = d; return true; } },
    bot() { const near = obs.filter(o => o.k !== 'ricesack' && o.y > boat.y - 260 && o.y < boat.y + 50); const r = obs.filter(o => o.k === 'ricesack' && o.y < boat.y).sort((a, b) => b.y - a.y)[0];
      let best = boat.x, bs = -1e9; for (let x = 60; x <= W - 60; x += 20) { let sc = -Math.abs(x - (r ? r.x : boat.x)) * 0.5 - Math.abs(x - boat.x) * 0.3;
        for (const o of near) { if (Math.abs(o.x - x) < o.r + 50) sc -= 1000; const lo = Math.min(x, boat.x) - o.r - 30, hi = Math.max(x, boat.x) + o.r + 30; if (o.y > boat.y - 120 && o.x > lo && o.x < hi) sc -= 400; }
        if (sc > bs) { bs = sc; best = x; } } boat.tx = best; },
    update(dt) {
      const sp = 170 + S.t * 2.2; scroll += sp * dt;
      if (keys.l || keys.r) boat.tx = boat.x + (keys.r - keys.l) * 60;
      boat.x += clamp(boat.tx - boat.x, -700 * dt, 700 * dt); boat.x = clamp(boat.x, 60, W - 60); boat.inv = Math.max(0, boat.inv - dt);
      spawnT -= dt; if (spawnT <= 0 && S.t < TIME - 3) { spawnT = 1.25 - S.t / TIME * 0.4 + Math.random() * 0.35; const w = Math.random() < 0.35; obs.push({ k: w ? 'whirl' : 'reef', x: 50 + Math.random() * (W - 100), y: -60, r: w ? 44 : 38, rot: 0 }); }
      riceT -= dt; if (riceT <= 0 && S.t < TIME - 2) { riceT = 1.6 + Math.random() * 0.8; obs.push({ k: 'ricesack', x: 50 + Math.random() * (W - 100), y: -40, r: 30, rot: 0 }); }
      for (const o of obs) {
        o.y += sp * dt; o.rot += dt * (o.k === 'whirl' ? 3 : 0.4);
        if (o.gone) continue;
        if (Math.hypot(o.x - boat.x, (o.y - boat.y) * 0.8) < (o.k === 'ricesack' ? o.r + 34 : o.r * 0.75 + 22)) {
          if (o.k === 'ricesack') { o.gone = true; rice++; sfx('coin1'); c.pop(o.x, o.y - 30, '+1', 'good'); upd(); }
          else if (!boat.inv) { o.gone = true; boat.inv = 1.3; sfx('splash'); c.hurt(); upd(); }
        }
      }
      obs = obs.filter(o => !o.gone && o.y < H + 80);
      if (Math.floor(S.t * 2) !== Math.floor((S.t - dt) * 2)) upd();
      if (S.t >= TIME) { if (rice >= NEED) c.end(true, rice, '제주에 쌀을 싣고 왔어요!'); else c.end(false, rice, `쌀가마가 ${NEED - rice}개 모자라요`); }
    },
    draw(g) {
      const im = c.bg;
      if (im) { const h = im.height * W / im.width, y0 = scroll % (h * 2); for (let k = -1; k < 3; k++) { const y = y0 - h * 2 + k * h; g.save(); if (k % 2) { g.translate(0, y + h); g.scale(1, -1); g.drawImage(im, 0, 0, W, h); } else g.drawImage(im, 0, y, W, h); g.restore(); } }
      else { g.fillStyle = '#1b5a7a'; g.fillRect(0, 0, W, H); }
      for (const o of obs) spr(g, img[o.k], o.x, o.y, o.r * 2.3, { rot: o.k === 'reef' ? 0 : o.rot });
      g.save(); if (boat.inv && Math.floor(boat.inv * 12) % 2) g.globalAlpha = 0.4;
      spr(g, img.boat, boat.x, boat.y, 150, { rot: clamp((boat.tx - boat.x) / 600, -0.25, 0.25) }); g.restore();
      if (S.t > TIME - 4) { const a = (S.t - (TIME - 4)) / 4; g.fillStyle = `rgba(40,50,40,${a * 0.9})`; g.fillRect(0, 0, W, 70 * a); txt(g, '제주', W / 2, 36, 30, '#fff8e4'); }
    },
  };
}

// =============================================================
//  7. 독립 선언서 — 순사가 등을 돌렸을 때만 꾹 눌러서 찍어요
// =============================================================
function gStealth(c) {
  const { img, S } = c, NEED = 100, TIME = 70;
  let prog = 0, hold = false, st = 'away', stT = 2.4, caught = 0, wheel = 0, sheets = [], grace = 0;
  const upd = () => c.hud([{ ic: '', v: c.hearts(), cls: 'life' }, { lb: '찍은 선언서', v: `${Math.floor(prog)}%` }, { lb: '남은 밤', v: Math.max(0, Math.ceil(TIME - S.t)) }]);
  upd();
  const BTN = { x: 640, y: H - 84, r: 62 };
  return {
    down() { hold = true; }, up() { hold = false; },
    bot() { hold = st === 'away' && stT > 0.15; },
    key(k, d) { if (k === ' ' || k === 'Enter') { hold = d; return true; } },
    update(dt) {
      stT -= dt; const sp = 1 + S.t / TIME * 0.6;
      if (stT <= 0) {
        if (st === 'away') { st = 'turn'; stT = 0.75 / sp + 0.25; sfx('tick'); }
        else if (st === 'turn') { st = 'watch'; stT = 1.3 + Math.random() * 1.6; grace = 0.18; sfx('alarm'); }
        else { st = 'away'; stT = (1.8 + Math.random() * 2.6) / sp; }
      }
      grace = Math.max(0, grace - dt); caught = Math.max(0, caught - dt);
      if (hold && !caught) {
        if (st === 'watch' && grace <= 0) { caught = 1.2; hold = false; st = 'away'; stT = 2.2; c.hurt(); c.pop(800, 170, '들켰다!', 'bad'); upd(); }
        else { prog += dt * 6.2; wheel += dt * 9; if (Math.random() < dt * 8) sheets.push({ x: 380, y: 300, vx: 120 + Math.random() * 60, vy: -150 - Math.random() * 80, t: 0 }); if (Math.random() < dt * 3) sfx('tick'); }
        if (prog >= NEED) { prog = NEED; c.end(true, S.hearts, '선언서를 모두 찍었어요!'); }
      }
      for (const p of sheets) { p.t += dt; p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } sheets = sheets.filter(p => p.t < 0.6);
      if (Math.floor(S.t * 4) !== Math.floor((S.t - dt) * 4)) upd();
      if (S.t >= TIME) c.end(false, prog, '날이 밝았어요');
    },
    draw(g) {
      cover(g, c.bg); shade(g, 0.12);
      // 순사 (창가) — 등 돌림 / 돌아보는 중 / 지켜봄
      const px = 790, py = 420, shake = st === 'turn' ? Math.sin(S.t * 40) * 3 : 0;
      spr(g, img[st === 'watch' ? 'police_f' : 'police_b'], px + shake, py, 300, { ay: 1, a: 0.95 });
      if (st === 'turn') txt(g, '?', px + 60, py - 300, 54, '#ffe27a');
      if (st === 'watch') { g.fillStyle = 'rgba(255,240,160,.10)'; g.beginPath(); g.moveTo(px - 30, py - 250); g.lineTo(140, 520); g.lineTo(640, 540); g.closePath(); g.fill(); txt(g, '!', px + 60, py - 300, 60, '#ff6a5a'); }
      // 인쇄기 · 종이 더미
      spr(g, img.press, 330, 430, 250, { ay: 1, rot: hold && !caught ? Math.sin(wheel * 2) * 0.01 : 0 });
      const pile = Math.floor(prog / 12); for (let i = 0; i < pile; i++) spr(g, img.papers, 540, 470 - i * 9, 64, { ay: 1, w: 120 });
      for (const p of sheets) { g.fillStyle = `rgba(250,246,230,${1 - p.t / 0.6})`; g.save(); g.translate(p.x, p.y); g.rotate(p.t * 6); g.fillRect(-14, -10, 28, 20); g.restore(); }
      // 진행 막대 + 누르기 단추
      g.fillStyle = 'rgba(20,12,6,.7)'; rrect(g, 120, 24, 520, 26, 13); g.fill(); g.fillStyle = '#e8c04a'; rrect(g, 123, 27, 514 * prog / NEED, 20, 10); g.fill();
      g.save(); g.globalAlpha = caught ? 0.4 : 1; g.fillStyle = hold ? '#c8352b' : '#e0503c'; g.beginPath(); g.arc(BTN.x, BTN.y, BTN.r * (hold ? 0.94 : 1), 0, Math.PI * 2); g.fill();
      g.lineWidth = 6; g.strokeStyle = '#ffe3a0'; g.stroke(); txt(g, '인쇄', BTN.x, BTN.y, 30, '#fff8e4'); g.restore();
    },
  };
}

// =============================================================
//  8. 톤즈 밴드 — 4줄 리듬 (트럼펫·북·클라리넷·튜바)
// =============================================================
// 「환희의 송가」(베토벤, 저작권 없는 곡) 가락 — [박자, 줄, 음높이]
const ODE = [330, 330, 349, 392, 392, 349, 330, 294, 262, 262, 294, 330, 330, 294, 294, 330, 330, 349, 392, 392, 349, 330, 294, 262, 262, 294, 330, 294, 262, 262];
function gRhythm(c) {
  const { img, S } = c, BPM = 96, SPB = 60 / BPM, FALL = 1.7, HITY = 430, LANES = 4, LX = [300, 420, 540, 660], LW = 108;
  const INST = ['trumpet', 'drum', 'clarinet', 'tuba'], KIND = ['brass', 'drum', 'reed', 'brass'];
  const notes = []; let t0 = 0;
  [...ODE, ...ODE].forEach((f, i) => {   // 두 번 연주 · 두 번째는 북과 튜바가 더 많아요
    const beat = 2 + i + (i >= ODE.length ? 2 : 0), two = i >= ODE.length; const lane = i % 8 === 7 ? 1 : (f >= 330 ? 0 : 2);
    notes.push({ t: beat * SPB, lane, f });
    if (i % 4 === 0) notes.push({ t: (beat + 0.5) * SPB, lane: 3, f: f / 4 });   // 박 사이에만 (마우스로도 다 칠 수 있게)
    if (i % 4 === 2 && (i > 8 || two)) notes.push({ t: (beat + 0.5) * SPB, lane: 1, f: 0 });
  });
  notes.sort((a, b) => a.t - b.t);
  const total = notes.length, END = notes[notes.length - 1].t + 2;
  let perfect = 0, good = 0, miss = 0, combo = 0, press = [0, 0, 0, 0], judge = null;
  const acc = () => (perfect + good * 0.7) / total;
  const upd = () => c.hud([{ lb: '정확도', v: `${Math.round((perfect + good * 0.7) / Math.max(1, perfect + good + miss) * 100)}%` }, { lb: '연속', v: combo }, { lb: '음표', v: `${perfect + good + miss} / ${total}` }]);
  upd();
  const hit = lane => {
    press[lane] = 0.15; const now = S.t - t0;
    let best = null, bd = 9; for (const n of notes) if (!n.done && n.lane === lane) { const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } }
    if (best && bd < 0.17) {
      best.done = true; combo++; if (bd < 0.08) { perfect++; judge = { t: '정확!', c: '#ffe27a', a: 0.5 }; } else { good++; judge = { t: '좋아요', c: '#9fe870', a: 0.5 }; }
      note(best.f || 200, KIND[lane]); c.fx.spark(LX[lane], HITY, 8, '#ffe8a0');
    } else { note(lane === 1 ? 200 : [392, 0, 294, 98][lane], KIND[lane], 0.4); }
    upd();
  };
  const laneAt = x => LX.findIndex(lx => Math.abs(lx - x) < LW / 2);
  return {
    start() { t0 = S.t; },
    bot() { const now = S.t - t0; for (const n of notes) if (!n.done && Math.abs(n.t - now) < 0.03) hit(n.lane); },
    down(x) { const l = laneAt(x); if (l >= 0) hit(l); },
    key(k, d) { if (!d) return; const m = { d: 0, f: 1, j: 2, k: 3, '1': 0, '2': 1, '3': 2, '4': 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 }[k]; if (m === undefined) return; hit(m); return true; },
    update(dt) {
      const now = S.t - t0;
      for (const n of notes) if (!n.done && now - n.t > 0.2) { n.done = true; n.miss = true; miss++; combo = 0; judge = { t: '놓침', c: '#ff8a7a', a: 0.4 }; upd(); }
      press = press.map(p => Math.max(0, p - dt)); if (judge) { judge.a -= dt; if (judge.a <= 0) judge = null; }
      if (now >= END) { const a = acc(); if (a >= 0.7) c.end(true, Math.round(a * 100), `정확도 ${Math.round(a * 100)}%`); else c.end(false, Math.round(a * 100), `정확도 ${Math.round(a * 100)}% · 70%가 필요해요`); }
    },
    draw(g) {
      cover(g, c.bg); shade(g, 0.35);
      const now = S.t - t0;
      for (let l = 0; l < LANES; l++) { g.fillStyle = press[l] ? 'rgba(255,230,150,.28)' : 'rgba(20,14,30,.5)'; rrect(g, LX[l] - LW / 2 + 4, 0, LW - 8, H, 12); g.fill(); }
      g.fillStyle = 'rgba(255,214,90,.9)'; g.fillRect(LX[0] - LW / 2, HITY - 3, LX[3] - LX[0] + LW, 6);
      for (const n of notes) {
        if (n.done) continue; const y = HITY - (n.t - now) / FALL * (HITY + 40); if (y < -60) continue;
        g.fillStyle = ['#ffcf4a', '#ff7a5a', '#7ad0ff', '#c98aff'][n.lane]; g.beginPath(); g.arc(LX[n.lane], y, 30, 0, Math.PI * 2); g.fill();
        g.lineWidth = 4; g.strokeStyle = '#fff8e4'; g.stroke(); spr(g, img[INST[n.lane]], LX[n.lane], y, 40);
      }
      for (let l = 0; l < LANES; l++) spr(g, img[INST[l]], LX[l], HITY + 58, 78, { sx: press[l] ? 1.12 : 1, sy: press[l] ? 1.12 : 1 });
      if (judge) txt(g, judge.t, W / 2, HITY - 120, 44, judge.c);
      if (combo >= 5) txt(g, `${combo} 연속!`, W - 120, 80, 30, '#ffe27a');
    },
  };
}

// =============================================================
//  9. 누리호 — 균형 잡기 + 단 분리 타이밍 4번
// =============================================================
function gLaunch(c) {
  const { img, S } = c;
  const SEPS = ['1단 분리', '페어링 분리', '2단 분리', '위성 분리'];
  let phase = 'bal', balT = 4, sep = 0, tilt = 0, tv = 0, needle = 0, nv = 1, push = 0, stars = [], parts = { s1: true, s2: true, fair: true }, flying = [], hold = 0, sat = 0;
  for (let i = 0; i < 70; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, s: 0.5 + Math.random() * 2 });
  const zone = () => ({ w: [150, 125, 105, 85][sep], p: [34, 28, 24, 20][sep] });
  const upd = () => c.hud([{ ic: '', v: c.hearts(), cls: 'life' }, { lb: '분리', v: `${sep} / ${SEPS.length}` }, { lb: '다음', v: SEPS[sep] || '궤도 도착' }]);
  upd();
  const GX = W / 2 - 230, GW = 460, GY = H - 70;
  const press = () => {
    if (phase !== 'sep') return;
    const x = needle * GW, z = zone(), c0 = GW / 2, d = Math.abs(x - c0);
    if (d <= z.w / 2) {
      const pf = d <= z.p / 2; sfx(pf ? 'kaching' : 'boom'); c.pop(W / 2, GY - 60, pf ? '완벽!' : '성공!', 'good');
      const k = ['s1', 'fair', 's2', 'sat'][sep];
      if (k === 's1') { parts.s1 = false; flying.push({ n: 'nuri1', y: 0, vy: 0, x: 0, rot: 0 }); }
      if (k === 'fair') { parts.fair = false; flying.push({ n: 'fairL' }, { n: 'fairR' }); }
      if (k === 's2') { parts.s2 = false; flying.push({ n: 'nuri2', y: 0, vy: 0, x: 0, rot: 0 }); }
      if (k === 'sat') sat = 0.01;
      sep++; upd(); J.shake(c.stage(), 6, 300);
      if (sep >= SEPS.length) { phase = 'done'; setTimeout(() => c.end(true, S.hearts, '위성이 궤도에 올랐어요!'), 1500); }
      else { phase = 'bal'; balT = 3.5; }
    } else { c.hurt(); upd(); }
  };
  return {
    down(x, y) { if (phase === 'sep') press(); else hold = x < W / 2 ? -1 : 1; }, up() { hold = 0; },
    bot() { if (phase === 'bal') hold = tilt > 3 ? 1 : tilt < -3 ? -1 : 0; else if (phase === 'sep' && Math.abs(needle * GW - GW / 2) < zone().p / 2 - 2) press(); },
    key(k, d) { if (k === ' ' || k === 'Enter') { if (d) press(); return true; } if (k === 'ArrowLeft') { hold = d ? -1 : 0; return true; } if (k === 'ArrowRight') { hold = d ? 1 : 0; return true; } },
    update(dt) {
      for (const s of stars) { s.y += s.s * 140 * dt; if (s.y > H) { s.y = -4; s.x = Math.random() * W; } }
      if (phase === 'bal') {
        push += (Math.random() - 0.5) * 6 * dt; push = clamp(push, -1.2, 1.2);
        tv += (push * 0.9 - hold * 2.2 - tilt * 0.4) * dt; tv *= 0.97; tilt += tv * dt * 60 * 0.6;
        if (Math.abs(tilt) > 28) { tilt = 0; tv = 0; push = 0; c.hurt(); upd(); }
        balT -= dt; if (balT <= 0) { phase = 'sep'; needle = 0; nv = 1; tilt *= 0.5; sfx('alarm'); }
      } else if (phase === 'sep') {
        tilt *= 0.95; const sp = 0.85 + sep * 0.22; needle += nv * sp * dt; if (needle > 1) { needle = 1; nv = -1; } if (needle < 0) { needle = 0; nv = 1; }
      }
      for (const f of flying) { f.t = (f.t || 0) + dt; }
      if (sat) sat = Math.min(1, sat + dt * 0.8);
    },
    draw(g) {
      cover(g, c.bg);
      for (const s of stars) { g.fillStyle = `rgba(255,255,255,${0.4 + s.s * 0.2})`; g.fillRect(s.x, s.y, s.s, s.s * 3); }
      // 로켓 쌓기 (아래에서 위로): 1단 · 2단 · 3단(+페어링)
      const RW = 70; g.save(); g.translate(W / 2, 262); g.rotate(tilt * Math.PI / 180);
      const h3 = sizeOf(img.nuri3, 0).w ? img.nuri3.height * RW / img.nuri3.width : 150, h2 = img.nuri2 ? img.nuri2.height * RW / img.nuri2.width : 120, h1 = img.nuri1 ? img.nuri1.height * RW / img.nuri1.width : 220;
      const sc = Math.min(1, 380 / (h1 + h2 + h3)); g.scale(sc, sc);
      let y = 0; const top = -(h3 + (parts.s2 ? h2 : 0) + (parts.s1 ? h1 : 0)) / 2;
      y = top;
      if (!sat) {
        if (img.nuri3) {
          if (parts.fair) g.drawImage(img.nuri3, -RW / 2, y, RW, h3);
          else { const sh = img.nuri3.height * 0.32; g.drawImage(img.nuri3, 0, sh, img.nuri3.width, img.nuri3.height - sh, -RW / 2, y + h3 * 0.32, RW, h3 * 0.68); spr(g, img.satellite, 0, y + h3 * 0.2, 44); }
        }
      } else { spr(g, img.satellite, 0, y + h3 * 0.3, 60 + 90 * sat, { rot: sat * 0.4 }); }
      y += h3; if (parts.s2 && img.nuri2) { g.drawImage(img.nuri2, -RW / 2, y, RW, h2); y += h2; }
      if (parts.s1 && img.nuri1) { g.drawImage(img.nuri1, -RW / 2, y, RW, h1); y += h1; }
      if (!sat) { const fl = 40 + Math.random() * 30; const gr = g.createLinearGradient(0, y, 0, y + fl * 2); gr.addColorStop(0, 'rgba(255,250,200,.95)'); gr.addColorStop(0.4, 'rgba(255,160,40,.8)'); gr.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(-RW * 0.35, y); g.lineTo(RW * 0.35, y); g.lineTo(0, y + fl * 2); g.closePath(); g.fill(); }
      // 떨어져 나가는 조각
      for (const f of flying) {
        const t = f.t || 0, a = Math.max(0, 1 - t / 1.6);
        if (f.n === 'fairL' || f.n === 'fairR') { const sd = f.n === 'fairL' ? -1 : 1; if (!img.nuri3) continue; const sh = img.nuri3.height * 0.32, sw = img.nuri3.width / 2; g.save(); g.globalAlpha = a; g.translate(sd * (10 + t * 90), top + t * 60); g.rotate(sd * t * 1.2); g.drawImage(img.nuri3, sd < 0 ? 0 : sw, 0, sw, sh, sd < 0 ? -RW / 2 : 0, 0, RW / 2, h3 * 0.32); g.restore(); }
        else { const im = img[f.n], hh = f.n === 'nuri1' ? h1 : h2; g.save(); g.globalAlpha = a; g.translate(0, (f.n === 'nuri1' ? 200 : 120) + t * t * 160); g.rotate(t * 0.5); if (im) g.drawImage(im, -RW / 2, 0, RW, hh); g.restore(); }
      }
      g.restore();
      // 게이지 · 안내
      if (phase === 'sep') {
        const z = zone(); g.fillStyle = 'rgba(10,10,30,.8)'; rrect(g, GX - 8, GY - 22, GW + 16, 44, 14); g.fill();
        g.fillStyle = '#3f9a4a'; g.fillRect(GX + GW / 2 - z.w / 2, GY - 14, z.w, 28); g.fillStyle = '#ffd84a'; g.fillRect(GX + GW / 2 - z.p / 2, GY - 14, z.p, 28);
        g.fillStyle = '#fff'; g.fillRect(GX + needle * GW - 3, GY - 20, 6, 40);
        txt(g, `${SEPS[sep]}!`, W / 2, GY - 52, 32, '#ffe27a');
      } else if (phase === 'bal') {
        txt(g, '균형 잡기', W / 2, H - 56, 28, '#cfe6ff');
        g.fillStyle = 'rgba(10,10,30,.7)'; rrect(g, W / 2 - 160, H - 34, 320, 16, 8); g.fill(); g.fillStyle = Math.abs(tilt) > 18 ? '#ff6a5a' : '#7ad0ff'; g.fillRect(W / 2 + clamp(tilt, -28, 28) / 28 * 150 - 6, H - 38, 12, 24);
        txt(g, '◀', 60, H / 2, 56, hold < 0 ? '#ffe27a' : 'rgba(255,255,255,.45)'); txt(g, '▶', W - 60, H / 2, 56, hold > 0 ? '#ffe27a' : 'rgba(255,255,255,.45)');
      }
    },
  };
}

// =============================================================
//  10. 외계 신호 — 한 줄에 점이 몇 개인지(약수) 골라 그림 찾기
// =============================================================
const PICS = [
  { name: '하트', w: 5, rows: ['.#.#.', '#####', '.###.', '..#..'], opts: [2, 4, 5, 10] },
  { name: '로켓', w: 5, rows: ['..#..', '.###.', '.###.', '.###.', '#####', '#.#.#'], opts: [3, 5, 6, 10] },
  { name: '외계인', w: 7, rows: ['..#.#..', '.#####.', '##.#.##', '#######', '.#...#.'], opts: [5, 6, 7, 9] },
  { name: '별', w: 7, rows: ['...#...', '..###..', '#######', '.#####.', '.##.##.', '##...##'], opts: [6, 7, 8, 14] },
  { name: '비행접시', w: 8, rows: ['...##...', '..####..', '########', '#.#..#.#', '########', '.#....#.'], opts: [6, 8, 12, 16] },
  { name: '외계인 친구', w: 9, rows: ['..#####..', '.#######.', '##.###.##', '#########', '##.....##', '.##...##.', '..#####..'], opts: [7, 9, 10, 21] },
];
function gDecode(c) {
  const { img, S } = c; let round = 0, pick = null, anim = 0, solved = false, wrong = null, opts = [];
  const upd = () => c.hud([{ ic: '', v: c.hearts(), cls: 'life' }, { lb: '푼 신호', v: `${round} / ${PICS.length}` }]);
  const bits = () => PICS[round].rows.join('').split('').map(ch => ch === '#');
  const setRound = () => { pick = null; anim = 0; solved = false; wrong = null; const p = PICS[round]; opts = p.opts.slice().sort(() => Math.random() - 0.5).map((v, i) => ({ v, x: W / 2 + (i - 1.5) * 170, y: H - 56 })); upd(); };
  setRound();
  return {
    bot() { if (solved || pick) return; const o = opts.find(q => q.v === PICS[round].w); this.down(o.x, o.y); },
    down(x, y) {
      if (solved || anim > 0 && anim < 1) return;
      const o = opts.find(q => Math.abs(q.x - x) < 72 && Math.abs(q.y - y) < 32); if (!o) return;
      const p = PICS[round], n = bits().length; pick = o.v; anim = 0.001; sfx('whoosh');
      if (o.v === p.w) { solved = true; setTimeout(() => { if (S.over) return; sfx('correct'); c.pop(W / 2, 120, `${p.name}!`, 'good'); round++; upd(); if (round >= PICS.length) c.end(true, S.hearts, '외계 신호를 모두 풀었어요!'); else setTimeout(() => !S.over && setRound(), 1300); }, 700); }
      else { wrong = o.v; setTimeout(() => { if (S.over) return; c.hurt(); upd(); c.pop(W / 2, 120, n % o.v ? `${n}은 ${o.v}로 나누어떨어지지 않아요` : '그림이 안 보여요', 'bad'); }, 650); }
    },
    update(dt) { if (anim > 0 && anim < 1) anim = Math.min(1, anim + dt * 1.8); },
    draw(g) {
      cover(g, c.bg); shade(g, 0.4);
      spr(g, img.crystal, 86, 90, 110, { rot: Math.sin(S.t * 1.5) * 0.08 });
      const b = bits(), n = b.length;
      txt(g, `신호 점 ${n}개`, W / 2, 34, 30, '#e8d8ff');
      // 처음: 긴 띠 (한 줄로 흘러가요) → 고르면 줄 맞추기
      const cw = pick || n, rows = Math.ceil(n / cw), cell = Math.min(34, 360 / Math.max(rows, 1), 640 / cw), ox = W / 2 - cw * cell / 2, oy = 90 + (360 - rows * cell) / 2;
      const show = !pick ? 'ribbon' : 'grid';
      for (let i = 0; i < n; i++) {
        let x, y, s = cell;
        if (show === 'ribbon') { const per = Math.ceil(n / 3), cc = Math.min(22, 860 / per); x = W / 2 - per * cc / 2 + (i % per) * cc + cc / 2; y = 150 + (i / per | 0) * 60 + Math.sin(S.t * 3 + i * 0.4) * 4; s = cc; }
        else { const gx = ox + (i % cw) * cell + cell / 2, gy = oy + (i / cw | 0) * cell + cell / 2; const per = Math.ceil(n / 3), cc = Math.min(22, 860 / per), rx = W / 2 - per * cc / 2 + (i % per) * cc + cc / 2, ry = 150 + (i / per | 0) * 60, k = anim; x = rx + (gx - rx) * k; y = ry + (gy - ry) * k; }
        const on = b[i], col = on ? (solved && anim >= 1 ? '#ffe27a' : '#c9a0ff') : 'rgba(120,100,160,.45)';
        g.fillStyle = col; g.beginPath(); g.arc(x, y, Math.max(3, s * 0.36), 0, Math.PI * 2); g.fill();
      }
      for (const o of opts) {
        const bad = wrong === o.v, cur = pick === o.v; g.fillStyle = bad ? 'rgba(160,40,40,.9)' : cur && solved ? 'rgba(60,140,70,.95)' : 'rgba(40,24,70,.92)';
        rrect(g, o.x - 72, o.y - 30, 144, 60, 16); g.fill(); g.lineWidth = 3; g.strokeStyle = '#d8b8ff'; g.stroke();
        txt(g, `${o.v}개씩`, o.x, o.y + 2, 28, '#fff8e4', 'center', null);
      }
    },
  };
}

const GAMES = { catch: gCatch, target: gTarget, stack: gStack, spot: gSpot, simon: gSimon, dodge: gDodge, stealth: gStealth, rhythm: gRhythm, launch: gLaunch, decode: gDecode };
export const SIDE_GAMES = Object.keys(GAMES);
