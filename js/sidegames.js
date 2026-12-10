// =============================================================
//  v2.7.1 외전 미니게임 10종 — 캔버스 960×540
//   공통 틀: 점수·연속(콤보)·피버 · 별 3개 평가 · 인물 반응 말풍선 · 시대 배경음악 · 화면 흔들림·멈춤·번쩍임
//            시작 카드 → 3·2·1 → 게임 → 결과 카드(별·점수·최고 기록) → 계속 / 다시 하기
//   그림은 모두 img/side/ (제미나이) · 없으면 그 자리만 비워요
//   runSideGame(sd, { heroImg, coach, best, auto }) → Promise<{ win, score, stars, quit }>
// =============================================================
import { sfx, note, preloadSfx, music, soundOn } from './audio.js?v=202612101804';
import { imageSrc } from './images.js?v=202612101804';
import * as J from './juice.js?v=202612101804';
import { FX, vignette } from './fx.js?v=202612101804';

const W = 960, H = 540, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const loadImg = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const ui = id => imageSrc('ui', id) || `img/ui/${id}.png`;
const FONT = "'Jua', sans-serif";
const rgba = (c, a = 0.85) => { if (!c.startsWith('#')) return c; const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
const easeOut = k => 1 - Math.pow(1 - k, 3), easeBack = k => { const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

// ---------- 그리기 도우미 ----------
function cover(g, im, a = 1, ox = 0, oy = 0, zoom = 1) {
  if (!im) { g.fillStyle = '#1a1422'; g.fillRect(0, 0, W, H); return; }
  const k = Math.max(W / im.width, H / im.height) * zoom, w = im.width * k, h = im.height * k;
  g.globalAlpha = a; g.drawImage(im, (W - w) / 2 + ox, (H - h) / 2 + oy, w, h); g.globalAlpha = 1;
}
// 높이(h)에 맞춰 그리기 · ax/ay = 기준점
function spr(g, im, x, y, h, o = {}) {
  if (!im) return { w: 0, h: 0 };
  const w = o.w || im.width * h / im.height, hh = o.w ? im.height * o.w / im.width : h;
  g.save(); g.globalAlpha = o.a ?? 1; g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.flip) g.scale(-1, 1);
  if (o.sx || o.sy) g.scale(o.sx || 1, o.sy || 1);
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.blur || 24; }
  g.drawImage(im, -w * (o.ax ?? 0.5), -hh * (o.ay ?? 0.5), w, hh); g.restore();
  return { w, h: hh };
}
function txt(g, s, x, y, size, col = '#fff8e4', align = 'center', stroke = 'rgba(20,10,4,.85)', lw) {
  g.font = `${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle';
  if (stroke) { g.lineWidth = lw || Math.max(3, size / 6); g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(s, x, y); }
  g.fillStyle = col; g.fillText(s, x, y);
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function panel(g, x, y, w, h, a = 0.78) {
  g.save(); rrect(g, x, y, w, h, 14); const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, `rgba(30,46,80,${a})`); gr.addColorStop(1, `rgba(12,19,36,${a})`);
  g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(227,194,122,.85)'; g.stroke(); g.restore();
}
function bar(g, x, y, w, h, k, col = '#ffd24a', back = 'rgba(10,8,20,.7)') {
  g.save(); rrect(g, x, y, w, h, h / 2); g.fillStyle = back; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,230,160,.7)'; g.stroke();
  if (k > 0) { rrect(g, x + 2, y + 2, Math.max(h - 4, (w - 4) * clamp(k, 0, 1)), h - 4, (h - 4) / 2); const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#fff3b0'); gr.addColorStop(0.5, col); gr.addColorStop(1, '#b8741a'); g.fillStyle = gr; g.fill(); }
  g.restore();
}
function glowCircle(g, x, y, r, col, a = 1) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore(); }

// ---------- 분위기 입자 (먼지·꽃잎·눈·비·별·불씨·낙엽) ----------
class Weather {
  constructor(kind, n = 40) { this.kind = kind; this.p = []; for (let i = 0; i < n; i++) this.p.push(this.make(true)); this.wind = 0; }
  make(init) {
    const k = this.kind, o = { x: rnd(-40, W + 40), y: init ? rnd(0, H) : -20, s: rnd(0.6, 1.4), ph: rnd(0, TAU) };
    if (k === 'rain') { o.vy = rnd(620, 820); o.vx = -120; }
    else if (k === 'snow') { o.vy = rnd(30, 70); o.vx = 0; }
    else if (k === 'petal' || k === 'leaf') { o.vy = rnd(30, 60); o.vx = rnd(20, 60); }
    else if (k === 'stars') { o.vy = rnd(40, 160); o.vx = 0; }
    else { o.vy = rnd(-8, 8); o.vx = rnd(-8, 8); }   // 먼지
    return o;
  }
  step(dt) {
    const sway = this.kind === 'snow' || this.kind === 'petal' || this.kind === 'leaf';
    for (const o of this.p) {
      o.ph += dt; o.x += (o.vx + this.wind + (sway ? Math.sin(o.ph * 1.6) * 24 : 0)) * dt; o.y += o.vy * dt;
      if (o.y > H + 30 || o.y < -40 || o.x < -60 || o.x > W + 60) { Object.assign(o, this.make(false)); if (this.kind === 'dust') o.y = rnd(0, H); }
    }
  }
  draw(g) {
    const k = this.kind; g.save();
    for (const o of this.p) {
      if (k === 'rain') { g.strokeStyle = 'rgba(200,220,255,.45)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x - 6, o.y + 16); g.stroke(); }
      else if (k === 'snow') { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(o.x, o.y, 1.6 * o.s, 0, TAU); g.fill(); }
      else if (k === 'petal' || k === 'leaf') { g.fillStyle = k === 'petal' ? 'rgba(255,190,215,.85)' : 'rgba(230,140,50,.85)'; g.save(); g.translate(o.x, o.y); g.rotate(o.ph * 2); g.beginPath(); g.ellipse(0, 0, 4.5 * o.s, 2.4 * o.s, 0, 0, TAU); g.fill(); g.restore(); }
      else if (k === 'stars') { g.fillStyle = `rgba(255,255,255,${0.4 + 0.3 * o.s})`; g.fillRect(o.x, o.y, 1.4 * o.s, 4 * o.s); }
      else { g.fillStyle = `rgba(255,236,190,${0.25 + 0.25 * Math.sin(o.ph)})`; g.beginPath(); g.arc(o.x, o.y, 1.4 * o.s, 0, TAU); g.fill(); }
    }
    g.restore();
  }
}

// ---------- 게임마다 쓰는 그림 ----------
const ASSETS = {
  catch: ['bear', 'bear_happy', 'bear_dizzy', 'ssuk', 'garlic', 'garlic_gold', 'meat', 'honey', 'fish', 'tiger_peek', 'tiger_run'],
  target: ['target', 'target_gold', 'arrow', 'ondal_back', 'gourd', 'rider', 'rival1', 'rival2', 'rival3'],
  stack: ['pg_base', 'pg_body', 'pg_roof', 'pg_top', 'crane_hook', 'mason', 'monk'],
  spot: ['woodblock', 'incense', 'brush_red', 'chisel'],
  simon: ['pyeon_frame', 'pyeon_stone', 'mallet'],
  dodge: ['boat', 'reef', 'whirl', 'ricesack', 'wave_crest', 'jeju_port', 'helper_boat'],
  stealth: ['press', 'papers', 'police_f', 'police_b', 'lantern', 'handcart', 'police_lamp', 'jokbo', 'ricesack', 'sd7s'],
  rhythm: ['trumpet', 'drum', 'clarinet', 'tuba', 'kid_trumpet', 'kid_drum', 'kid_tuba'],
  launch: ['nuri1', 'nuri2', 'nuri3', 'satellite', 'cloud', 'smoke', 'sd9a', 'sd9b', 'sd9p'],
  decode: ['crystal', 'alien'],
};
const AMB = { catch: 'dust', target: 'petal', stack: 'leaf', spot: 'dust', simon: 'dust', dodge: 'rain', stealth: 'snow', rhythm: 'dust', launch: 'stars', decode: 'stars' };
// 인물 말풍선 (게임마다)
const LINES = {
  catch: { start: '쑥과 마늘만 먹어야 해!', good: ['좋아, 하루 더!', '꾹 참자!', '잘 버티고 있어!'], bad: ['앗, 유혹에 넘어가면 안 돼!', '호랑이 꾀에 속았어!'], combo: '대단한 끈기야!', half: '절반을 넘었어!', last: '호랑이가 마지막 유혹을 해!' },
  target: { start: '침착하게 숨을 고르고…', good: ['명중!', '좋은 솜씨요!', '바로 그거요!'], bad: ['아깝소!', '바람을 읽으시오!'], combo: '사냥 대회가 들썩이오!', half: '절반이 지났소, 1등을 지키시오!', last: '마지막 10초요!' },
  stack: { start: '돌이 흔들리는 박자를 보시오.', good: ['좋소!', '단정하구려!'], bad: ['돌이 떨어졌소!', '서두르지 마시오!'], combo: '장인의 솜씨요!', half: '이제 탑신을 올리오!', last: '마지막 머리장식이오!' },
  spot: { start: '원본과 경판을 잘 견주어 보게.', good: ['찾았네!', '눈이 밝구먼!'], bad: ['그건 맞는 글자라네.', '서두르면 안 되네.'], combo: '교정의 달인일세!', half: '절반을 넘었네!', last: '마지막 경판일세!' },
  simon: { start: '편경 소리를 잘 들어 보시오.', good: ['정확하오!', '훌륭하오!'], bad: ['소리가 달랐소.', '다시 들어 보시오.'], combo: '전하께서 기뻐하시오!', half: '좋소, 계속 갑시다!', last: '마지막 차례요!' },
  dodge: { start: '바다가 거칠어요. 조심해서 가요!', good: ['쌀을 건졌어요!', '좋아요!'], bad: ['배가 흔들려요!', '바위를 조심해요!'], combo: '제주 사람들이 기다려요!', half: '절반 왔어요!', last: '제주가 보여요!' },
  stealth: { start: '순사가 등을 돌릴 때만 돌리시오.', good: ['좋소, 계속!', '조금만 더!'], bad: ['들켰소!', '서두르지 마시오!'], combo: '이대로만 하면 되오!', half: '이제 선언서를 옮기시오!', last: '마지막 검문이오!' },
  rhythm: { start: '자, 음표에 맞춰 눌러 보렴!', good: ['멋지다!', '좋아!'], bad: ['괜찮아, 다음 음표!', '천천히 해도 돼!'], combo: '모두가 춤을 춘다!', half: '두 번째 연주야!', last: '마지막 부분이야!' },
  launch: { start: '발사 준비 완료!', good: ['분리 성공!', '정확해요!'], bad: ['균형을 잡아요!', '타이밍이 어긋났어요!'], combo: '완벽한 비행이에요!', half: '대기권을 벗어나요!', last: '위성 분리만 남았어요!' },
  decode: { start: '점의 개수를 잘 세어 봐요!', good: ['그림이 보여요!', '해독 성공!'], bad: ['줄이 맞지 않아요.', '다른 수로 나눠 봐요.'], combo: '약수 박사예요!', half: '절반 풀었어요!', last: '마지막 신호예요!' },
};

// =============================================================
//  공통 틀
// =============================================================
export async function runSideGame(sd, opt = {}) {
  const kind = sd.game;
  const names = [...(ASSETS[kind] || []), `${sd.id}g`];
  const img = {}; await Promise.all(names.map(async n => { img[n] = await loadImg(imageSrc('side', n)); }));
  img.coach = await loadImg(opt.coach || imageSrc('heroes', sd.hero)); img.sejong = kind === 'simon' ? await loadImg(imageSrc('heroes', 'h_sejong')) : null;
  preloadSfx();
  const root = document.createElement('div'); root.className = 'war sg'; root.id = 'sg'; root.dataset.game = kind;
  root.innerHTML = `<div class="war-top has-ctl"><div class="sg-chips" id="sgChips"></div><span style="flex:1"></span><span class="dl-title sg-title">외전 ${sd.era} · ${esc(sd.name)}</span></div>
    <div class="war-stage"><canvas id="sgCv" width="${W}" height="${H}"></canvas></div>
    <div class="mx-ctl"><button class="mx-btn" id="sgQuit" title="나가기"><img src="${ui('ic_door')}" alt="나가기"></button></div>`;
  document.body.appendChild(root);
  const cv = root.querySelector('#sgCv'), g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
  const fit = () => { const st = cv.parentElement, w = st.clientWidth - 8, h = st.clientHeight - 8, k = Math.min(w / W, h / H); cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; };
  window.addEventListener('resize', fit); fit(); requestAnimationFrame(fit);
  const bgm = soundOn() && !opt.auto ? music(imageSrc('audio', `era${sd.era}`), 0.28) : null;
  const L = LINES[kind] || LINES.catch;
  let fx, wx, S, game, floats = [], say = null, shakeT = 0, shakeA = 0, flashC = '#fff', flashA = 0, stopT = 0, slow = null, chipsKey = '', resolveEnd, raf = 0, last = 0;
  const done = new Promise(r => { resolveEnd = r; });
  const chips = root.querySelector('#sgChips');
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };

  // ---- 게임에 주는 도구 ----
  const c = {
    g, img, sd, L,
    get S() { return S; }, get fx() { return fx; }, get wx() { return wx; },
    bg: img[`${sd.id}g`],
    say(t, ms = 2200) { if (!t || !S) return; say = { t: Array.isArray(t) ? pick(t) : t, at: S.t, ms }; },
    float(x, y, t, col = '#fff3b0', size = 30) { floats.push({ x, y, t: String(t), col, size, a: 0 }); },
    shake(a = 8, ms = 260) { shakeA = Math.max(shakeA, a); shakeT = Math.max(shakeT, ms / 1000); },
    flash(col = 'rgba(255,255,255,.6)', a = 1) { flashC = col; flashA = a; },
    stop(ms = 70) { stopT = Math.max(stopT, ms / 1000); },
    slow(k = 0.35, ms = 700) { slow = { k, t: ms / 1000 }; },
    burst(x, y, col = '#ffe27a', n = 14, sp = 260) { fx.spark(x, y, n, col, sp); fx.glow(x, y, 60, rgba(col), 0.25); },
    ring(x, y, r = 50, col = 'rgba(255,240,180,.9)') { fx.ring(x, y, r, col, 0.4, 5); },
    // 점수: 연속(콤보)이 쌓이면 배수가 커지고, 5연속부터는 피버(2배)
    hit(pts, x, y, label) {
      S.combo++; S.bestCombo = Math.max(S.bestCombo, S.combo);
      const mult = (S.combo >= 5 ? 2 : 1) * (1 + Math.min(S.combo, 20) * 0.05), p = Math.round(pts * mult); S.score += p;
      if (x !== undefined) c.float(x, y, label ? `${label} +${p}` : `+${p}`, S.combo >= 5 ? '#ffd24a' : '#fff3b0', S.combo >= 5 ? 34 : 28);
      if (S.combo === 5) { c.say(L.combo); sfx('fever'); c.flash('rgba(255,220,120,.35)', 0.8); }
      else if (S.combo > 1 && S.combo % 10 === 0) { c.say(L.combo); sfx('levelup'); }
      return p;
    },
    miss() { if (S.combo >= 5) c.float(W / 2, 130, '연속 끊김', '#ffb0a0', 24); S.combo = 0; },
    hurt(n = 1, why) {
      if (S.over) return; S.hearts -= n; S.lost += n; c.miss(); sfx('wrong'); c.shake(12, 320); c.flash('rgba(255,60,40,.35)', 1); c.stop(90);
      if (why !== false) c.say(why || L.bad);
      if (S.hearts <= 0) c.end(false, '하트를 모두 잃었어요');
    },
    banner(t, sub = '', tone = 'gold', ms = 1400) { J.banner(root, t, { sub, tone, ms }); },
    end(win, msg = '') { if (S.over) return; S.over = true; S.win = win; c.slow(0.3, 900); setTimeout(() => result(win, msg), opt.auto ? 50 : 1000); },
    // 위쪽 줄: { lb, v, ic } 목록 (바뀔 때만 다시 그려요)
    chips(list) { const k = JSON.stringify(list); if (k === chipsKey) return; chipsKey = k; chips.innerHTML = list.map(o => `<div class="td-stat sg-chip ${o.cls || ''}">${o.ic ? `<b>${o.ic}</b>` : ''}${o.lb ? `<small>${o.lb}</small>` : ''}<span>${o.v}</span></div>`).join(''); },
    hearts() { return '♥'.repeat(Math.max(0, S.hearts)) + `<i class="sg-lost">${'♥'.repeat(Math.max(0, S.maxHearts - S.hearts))}</i>`; },
  };

  // ---- 입력 ----
  const keys = {};
  const down = e => { if (!S || S.paused || S.over) return; e.preventDefault(); cv.setPointerCapture?.(e.pointerId); S.ptr = pt(e); game.down?.(...S.ptr, e); };
  const move = e => { if (!S) return; S.ptr = pt(e); if (S.paused || S.over) return; game.move?.(...S.ptr, e); };
  const up = e => { if (!S || S.over) return; game.up?.(...pt(e), e); };
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const kd = e => { if (!S || S.paused || S.over) return; if (e.repeat) { if (game.keyHold || e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); return; } keys[e.key] = true; if (game.key?.(e.key, true)) e.preventDefault(); };
  const ku = e => { keys[e.key] = false; if (!S || S.over) return; if (game.key?.(e.key, false)) e.preventDefault(); };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  const vis = () => { if (!S) return; if (document.hidden && !S.over && !S.paused) { S.paused = true; S.autoPaused = true; } else if (!document.hidden && S.autoPaused) { S.autoPaused = false; S.paused = false; last = 0; } };
  document.addEventListener('visibilitychange', vis);

  // ---- 그리기 루프 ----
  const loop = now => {
    raf = requestAnimationFrame(loop);
    let dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (!S || !game) return;
    if (slow) { slow.t -= dt; dt *= slow.k; if (slow.t <= 0) slow = null; }
    if (stopT > 0) stopT -= dt;
    else if (!S.paused && !S.over) { S.t += dt; if (window.__sgBot) game.bot?.(dt); game.update?.(dt, false); }
    else if (S.over) game.update?.(dt, true);
    wx.step(dt); fx.step(dt);
    shakeT = Math.max(0, shakeT - dt); const sa = shakeT > 0 ? shakeA * Math.min(1, shakeT / 0.15) : 0; if (!shakeT) shakeA = 0;
    g.save(); g.translate(rnd(-sa, sa), rnd(-sa, sa));
    game.draw(g, dt);
    fx.draw(g); wx.draw(g);
    for (const f of floats) { f.a += dt; const k = Math.min(1, f.a / 0.18), s = f.size * (k < 1 ? easeBack(k) : 1); g.save(); g.globalAlpha = f.a > 0.8 ? Math.max(0, 1 - (f.a - 0.8) / 0.4) : 1; txt(g, f.t, f.x, f.y - f.a * 40, s, f.col); g.restore(); }
    floats = floats.filter(f => f.a < 1.2);
    g.restore();
    vignette(g, W, H, 0.36);
    if (flashA > 0) { g.save(); g.globalAlpha = Math.min(1, flashA); g.fillStyle = flashC; g.fillRect(0, 0, W, H); g.restore(); flashA = Math.max(0, flashA - dt * 3); }
    drawCombo(g); drawSay(g);
  };
  // 연속 표시 (오른쪽 위)
  function drawCombo(g) {
    if (S.combo < 3 || game.noCombo) return;
    const f = S.combo >= 5, pulse = 1 + Math.sin(S.t * 10) * (f ? 0.06 : 0.02);
    g.save(); g.translate(game.comboX ?? W - 86, game.comboY ?? 120); g.scale(pulse, pulse);
    if (f) glowCircle(g, 0, 0, 70, 'rgba(255,170,40,.55)');
    txt(g, `${S.combo}`, 0, -6, f ? 44 : 36, f ? '#ffd24a' : '#fff3b0'); txt(g, f ? '피버!' : '연속', 0, 26, 18, f ? '#ffb84a' : '#e8d8b8');
    g.restore();
  }
  // 인물 말풍선 — 위(기본) · 아래 · 옆(좁은 칸) / 길면 두 줄로
  const avatar = (g, x, y, r) => { g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#1a2440'; g.fill(); g.clip(); if (img.coach) g.drawImage(img.coach, x - r, y - r, r * 2, r * 2); g.restore(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.lineWidth = 3; g.strokeStyle = '#e3c27a'; g.stroke(); };
  const wrap = (g, s, maxW) => { const out = []; let line = ''; for (const w of s.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; };
  function drawSay(g) {
    if (!say) return; const age = S.t - say.at, life = say.ms / 1000; if (age > life || age < 0) { say = null; return; }
    const k = Math.min(1, age / 0.22), out = age > life - 0.25 ? (life - age) / 0.25 : 1, a = Math.max(0, Math.min(k, out)), at = game.sayAt || 'top';
    g.save(); g.globalAlpha = a;
    if (at === 'side') {
      const x = 14, y = 106, fs = 17; g.font = `${fs}px ${FONT}`; const lines = wrap(g, say.t, 186), ph = 16 + lines.length * 24;
      g.translate(-(1 - easeOut(k)) * 40, 0); avatar(g, x + 36, y + 36, 34); panel(g, x, y + 78, 212, ph, 0.92);
      lines.forEach((l, i) => txt(g, l, x + 106, y + 78 + 20 + i * 24, fs, '#fff8e4', 'center', null));
    } else {
      const x = 14, y = at === 'bottom' ? H - 90 : 58; g.font = `20px ${FONT}`;
      const lines = wrap(g, say.t, game.sayW || 380), tw = Math.max(...lines.map(l => g.measureText(l).width)) + 30, ph = 20 + lines.length * 26, py = y + 40 - ph / 2;
      g.translate(0, (1 - easeOut(k)) * (at === 'bottom' ? 30 : -30)); avatar(g, x + 40, y + 40, 38); panel(g, x + 86, py, tw, ph, 0.92);
      lines.forEach((l, i) => txt(g, l, x + 86 + tw / 2, py + 23 + i * 26, 20, '#fff8e4', 'center', null));
    }
    g.restore();
  }
  const cleanup = () => { cancelAnimationFrame(raf); raf = -1; window.removeEventListener('resize', fit); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); document.removeEventListener('visibilitychange', vis); game?.stop?.(); bgm?.stop(400); };
  const finish = r => { cleanup(); root.classList.add('out'); setTimeout(() => root.remove(), 450); resolveEnd(r); };

  // ---- 시작 / 다시 시작 ----
  async function start(first) {
    fx = new FX(); wx = new Weather(AMB[kind] || 'dust', kind === 'dodge' ? 90 : kind === 'launch' ? 60 : 36);
    S = { t: 0, hearts: 3, maxHearts: 3, lost: 0, score: 0, combo: 0, bestCombo: 0, paused: true, over: false, win: false, ptr: [W / 2, H / 2], keys };
    floats = []; say = null; shakeT = 0; shakeA = 0; flashA = 0; stopT = 0; slow = null; chipsKey = '';
    game = GAMES[kind](c); S.maxHearts = S.hearts;
    if (!raf) raf = requestAnimationFrame(loop);
    if (opt.auto) { S.paused = false; game.start?.(); c.say(L.start); return; }
    if (first) await introCard(root, sd, opt);
    bgm?.play();
    for (const n of ['3', '2', '1']) { if (S.over) return; J.banner(root, n, { tone: 'gold', ms: 600 }); sfx('tick'); await wait(650); }
    if (S.over) return;
    J.cutin(root, { img: opt.heroImg || '', name: '시작!', line: L.start, tone: 'gold', ms: 1050 }); sfx('horn');
    S.paused = false; game.start?.(); c.say(L.start);
  }
  // ---- 결과 카드 ----
  function result(win, msg) {
    const stars = win ? clamp(Math.round(game.stars ? game.stars() : 3 - S.lost), 1, 3) : 0;
    const prev = opt.best || 0, best = Math.max(prev, win ? S.score : 0), newBest = win && prev > 0 && S.score > prev;
    if (opt.auto) { finish({ win, score: S.score, stars }); return; }
    bgm?.to(0.12, 400); sfx(win ? 'fanfare' : 'wrong'); if (win) J.confetti(root, 80);
    const el = document.createElement('div'); el.className = 'hw sg-res';
    el.innerHTML = `<div class="hw-box sg-rbox ${win ? 'win' : 'lose'}">
      <h2>${win ? '성공!' : '아쉬워요…'}</h2><p class="sg-msg">${esc(msg)}</p>
      <div class="sg-stars">${[0, 1, 2].map(i => `<img src="${ui('ic_star')}" class="${i < stars ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.28}s" alt="">`).join('')}</div>
      <div class="sg-score"><small>점수</small><b id="sgScore">0</b><span>${S.bestCombo >= 3 ? `<em>최고 연속 ${S.bestCombo}</em>` : ''}${newBest ? '<em class="nb">최고 기록!</em>' : best ? `<em>최고 ${best.toLocaleString()}</em>` : ''}</span></div>
      <div class="sg-rbtn">${win ? '<button class="btn9 gray" data-r="again">다시 하기</button><button class="btn9 red" data-r="ok">계속 ▶</button>' : '<button class="btn9 gray" data-r="quit">나가기</button><button class="btn9 red" data-r="again">다시 도전 ▶</button>'}</div></div>`;
    root.appendChild(el);
    if (win) for (let i = 0; i < stars; i++) setTimeout(() => sfx('chime'), 320 + i * 280);
    J.count(el.querySelector('#sgScore'), S.score, 900);
    el.onclick = e => {
      const b = e.target.closest('[data-r]'); if (!b) return; sfx('click'); el.remove();
      if (b.dataset.r === 'again') { if (win) opt.best = best; opt.onRetry?.(); start(false); return; }
      finish({ win, score: S.score, stars, quit: b.dataset.r === 'quit' });
    };
  }
  // ---- 나가기 ----
  root.querySelector('#sgQuit').onclick = async () => {
    if (!S || S.over) return; sfx('click'); const was = S.paused; S.paused = true;
    const ok = await askQuit(root); if (ok) { S.over = true; finish({ win: false, quit: true, score: 0, stars: 0 }); } else S.paused = was;
  };
  window.__sg = { c, get game() { return game; }, get S() { return S; } };   // 점검용
  await start(true);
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
//  1. 동굴 속 21일 — 쑥·마늘 받기 · 호랑이의 유혹 피하기 · 황금 마늘(자석)
// =============================================================
function gCatch(c) {
  const { img, L } = c, S = c.S, NEED = 21, TIME = 75, GROUND = H - 34;
  const bear = { x: W / 2, tx: W / 2, vx: 0, mood: 'idle', moodT: 0, dizzy: 0 };
  let items = [], spawnT = 0.5, days = 0, magnet = 0, tiger = null, tigerT = 4, finalOn = false, halfOn = false, won = false, runner = null;
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: '버틴 날', v: `${days} / ${NEED}` }, { lb: '점수', v: S.score.toLocaleString() }, { lb: '남은 시간', v: Math.max(0, Math.ceil(TIME - S.t)) }]);
  const drop = (n, x, y, vx = 0, vy = 0, gr = 0) => items.push({ n, good: n === 'ssuk' || n === 'garlic' || n === 'garlic_gold', gold: n === 'garlic_gold', x, y, vx, vy, g: gr, rot: rnd(-1, 1), vr: rnd(-2, 2) });
  const catchIt = it => {
    if (it.good) {
      const d = it.gold ? 2 : 1; days = Math.min(NEED, days + d); bear.mood = 'happy'; bear.moodT = 0.4;
      c.hit(it.gold ? 50 : 10, it.x, it.y - 30, `${d}일`); c.burst(it.x, it.y, it.gold ? '#ffd84a' : '#a8f070', 16); sfx(it.gold ? 'rare' : 'coin1');
      if (it.gold) { magnet = 5; c.say('황금 마늘이다! 다 끌어당겨!'); c.ring(bear.x, GROUND - 90, 90, 'rgba(255,220,120,.9)'); }
      else if (Math.random() < 0.22) c.say(L.good, 1400);
      if (!halfOn && days >= 11) { halfOn = true; c.say(L.half); }
      if (days >= NEED && !won) { won = true; runner = { x: W - 80, t: 0 }; c.banner('21일을 버텼어요!', '곰이 사람이 되었어요', 'gold', 1800); c.end(true, '곰은 21일 만에 사람이 되었어요'); }
    } else { bear.dizzy = 0.9; bear.mood = 'dizzy'; bear.moodT = 0.9; c.burst(it.x, it.y, '#ff8a6a', 12); c.hurt(1); }
    hud();
  };
  return {
    comboY: 100,
    start() { hud(); },
    stars: () => 3 - S.lost,
    down(x) { bear.tx = x; }, move(x, y, e) { if (e.buttons || e.pointerType === 'touch') bear.tx = x; },
    key(k) { if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'a' || k === 'd') return true; },
    bot() {
      // 각 물건이 곰 높이에 닿을 때의 자리와 시간을 예측해요
      const by = GROUND - 120, land = it => { const a = it.g / 2, b = it.vy, cc = it.y - by; let t; if (a > 1) { const d = b * b - 4 * a * cc; if (d < 0) return null; t = (-b + Math.sqrt(d)) / (2 * a); } else t = b > 0 ? -cc / b : null; if (t === null || t < 0 || t > 1.6) return null; return { x: it.x + it.vx * t, t }; };
      const bad = items.filter(i => !i.good).map(land).filter(Boolean), good = items.filter(i => i.good).map(i => ({ i, l: land(i) })).filter(o => o.l).sort((a, b) => (b.i.gold - a.i.gold) || a.l.t - b.l.t);
      const risk = x => bad.reduce((r, q) => r + (Math.abs(q.x - x) < 120 && q.t < 0.9 ? 1 + (0.9 - q.t) * 3 : 0), 0);
      let best = bear.x, bs = 1e9;
      for (let x = 70; x <= W - 70; x += 15) { let sc = risk(x) * 100 + Math.abs(x - bear.x) * 0.02; const gq = good.find(o => Math.abs(o.l.x - x) < 60 && Math.abs(x - bear.x) / 950 < o.l.t + 0.05); if (gq) sc -= 3 + (gq.i.gold ? 3 : 0); if (sc < bs) { bs = sc; best = x; } }
      bear.tx = best;
    },
    update(dt, over) {
      const K = S.keys; if (K.ArrowLeft || K.a) bear.tx = bear.x - 80; if (K.ArrowRight || K.d) bear.tx = bear.x + 80;
      if (bear.dizzy > 0) { bear.dizzy -= dt; bear.vx = 0; } else { const dx = clamp(bear.tx - bear.x, -950 * dt, 950 * dt); bear.vx = dt ? dx / dt : 0; bear.x = clamp(bear.x + dx, 70, W - 70); }
      bear.moodT -= dt; if (bear.moodT <= 0) bear.mood = won ? 'happy' : 'idle';
      if (runner) { runner.t += dt; runner.x += 520 * dt; }
      if (!over) {
        const k = S.t / TIME;
        spawnT -= dt; if (spawnT <= 0) { spawnT = rnd(0.55, 0.85) - k * 0.2; const good = Math.random() < 0.72; drop(good ? (Math.random() < 0.06 ? 'garlic_gold' : pick(['ssuk', 'garlic'])) : pick(['meat', 'honey', 'fish']), rnd(80, W - 80), -40, rnd(-30, 30), 180 + k * 140 + rnd(0, 60), 0); }
        // 호랑이: 오른쪽에서 빼꼼 → 유혹을 던져요
        tigerT -= dt;
        if (!tiger && tigerT <= 0) { tiger = { st: 'peek', x: W + 60, y: rnd(225, 310), t: 0, n: finalOn ? 3 : (rnd(1, 2.6) | 0) }; sfx('roar'); }
        if (tiger?.st === 'peek') {
          tiger.t += dt; tiger.x = lerp(W + 60, W - 70, Math.min(1, tiger.t / 0.35));
          if (tiger.t > 0.9) { for (let i = 0; i < tiger.n; i++) { const tx = rnd(120, W - 200), T = rnd(1.1, 1.5), gy = 2 * (GROUND - 60 - tiger.y + 260 * T) / (T * T); drop(pick(['meat', 'honey', 'fish']), tiger.x - 60, tiger.y, (tx - tiger.x + 60) / T, -260, gy); } sfx('whoosh'); tiger.st = 'hide'; tiger.t = 0; }
        } else if (tiger?.st === 'hide') { tiger.t += dt; tiger.x = lerp(W - 70, W + 90, Math.min(1, tiger.t / 0.4)); if (tiger.t > 0.4) { tiger = null; tigerT = finalOn ? rnd(1.8, 2.6) : rnd(3.5, 5.5); } }
        if (!finalOn && days >= 15) { finalOn = true; c.banner('호랑이의 마지막 유혹!', '', 'red'); c.say(L.last); }
        if (S.t >= TIME && !won) c.end(false, '시간이 다 됐어요');
      }
      // 아이템
      const bx = bear.x, by = GROUND - 120;
      for (const it of items) {
        if (magnet > 0 && it.good && Math.hypot(it.x - bx, it.y - by) < 300) { it.x += (bx - it.x) * dt * 5; it.y += (by - it.y) * dt * 5; }
        it.vy += it.g * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
        if (!it.gone && !over && it.y > by - 30 && it.y < by + 60 && Math.abs(it.x - bx) < (it.good ? 84 : 58) && bear.dizzy <= 0) { it.gone = true; catchIt(it); }
        if (!it.gone && it.y > GROUND - 10) { it.gone = true; c.fx.dust(it.x, GROUND, 4); }
      }
      items = items.filter(it => !it.gone && it.x > -80 && it.x < W + 80);
      magnet = Math.max(0, magnet - dt);
      if (Math.floor(S.t * 4) !== Math.floor((S.t - dt) * 4)) hud();
    },
    draw(g) {
      // 동굴 · 빛줄기가 날이 지날수록 밝아져요
      cover(g, c.bg, 1, Math.sin(S.t * 0.2) * 6, 0, 1.03);
      glowCircle(g, W / 2, 60, 240 + days * 6, `rgba(255,236,170,${0.18 + days / NEED * 0.25})`);
      if (magnet > 0) glowCircle(g, bear.x, GROUND - 110, 190, `rgba(255,214,90,${0.25 + 0.15 * Math.sin(S.t * 12)})`);
      for (const it of items) spr(g, img[it.n], it.x, it.y, it.gold ? 64 : it.good ? 60 : 58, { rot: it.rot * 0.4, glow: it.gold ? '#ffd84a' : it.good ? null : 'rgba(255,90,60,.7)', blur: 14 });
      // 곰
      const b = img[bear.mood === 'happy' ? 'bear_happy' : bear.mood === 'dizzy' ? 'bear_dizzy' : 'bear'] || img.bear;
      const sq = 1 + Math.sin(S.t * 9) * 0.02 + (bear.mood === 'happy' ? 0.05 : 0), tilt = clamp(bear.vx / 3000, -0.12, 0.12);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(bear.x, GROUND + 4, 78, 14, 0, 0, TAU); g.fill();
      spr(g, b, bear.x, GROUND + 8, bear.mood === 'happy' ? 196 : 176, { ay: 1, sy: sq, sx: 2 - sq, rot: tilt });
      if (bear.dizzy > 0) for (let i = 0; i < 3; i++) { const a = S.t * 6 + i * TAU / 3; txt(g, '★', bear.x + Math.cos(a) * 46, GROUND - 168 + Math.sin(a) * 12, 22, '#ffe27a'); }
      // 호랑이
      if (tiger) { spr(g, img.tiger_peek, tiger.x, tiger.y, 170, { ax: 0.35, rot: Math.sin(S.t * 8) * 0.04 }); if (tiger.st === 'peek' && tiger.t > 0.4) txt(g, '!', tiger.x - 80, tiger.y - 80, 40, '#ff6a5a'); }
      if (runner) spr(g, img.tiger_run, runner.x, GROUND, 150, { ay: 1 });
      // 날짜 고리
      const k = days / NEED, RX = 62, RY = 196; g.save(); g.lineWidth = 9; g.strokeStyle = 'rgba(10,8,20,.6)'; g.beginPath(); g.arc(RX, RY, 38, 0, TAU); g.stroke();
      g.strokeStyle = '#ffd24a'; g.lineCap = 'round'; g.beginPath(); g.arc(RX, RY, 38, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke(); g.restore();
      txt(g, `${days}일`, RX, RY, 26, '#fff8e4');
    },
  };
}

// =============================================================
//  2. 낙랑 언덕 사냥 대회 — 조준·활쏘기 · 움직이는 과녁·박·말 탄 과녁 · 경쟁자와 순위 다툼
// =============================================================
const RIVALS = [{ n: '귀족 고연', im: 'rival1', end: 26 }, { n: '청년 을두', im: 'rival2', end: 31 }, { n: '장군 명림', im: 'rival3', end: 36 }];
function gTarget(c) {
  const { img, L } = c, S = c.S, TIME = 60, LANES = [190, 290], ORD = { gold: 0, rider: 1, gourd: 2, stand: 3 };
  let pts = 0, tg = [], spawnT = 0.3, arrows = [], cool = 0, wind = 0, windT = 3, lastTen = false, half = false, drawT = 0;
  const riv = RIVALS.map(r => ({ ...r, s: 0 }));
  const aim = { x: W / 2, y: H / 2 };
  const rank = () => 1 + riv.filter(r => r.s >= pts).length;
  const hud = () => c.chips([{ lb: '내 점수', v: pts }, { lb: '순위', v: `${rank()}등` }, { lb: '바람', v: wind === 0 ? '잔잔' : wind < 0 ? '← 서쪽' : '동쪽 →' }, { lb: '남은 시간', v: Math.max(0, Math.ceil(TIME - S.t)) }]);
  const spawn = () => {
    const r = Math.random(), late = S.t > TIME - 10;
    if (r < 0.45) { const dir = Math.random() < 0.5 ? 1 : -1, y = pick(LANES); tg.push({ k: 'stand', x: dir > 0 ? -60 : W + 60, y, v: dir * rnd(90, 160) * (late ? 1.3 : 1), r: 46 }); }
    else if (r < 0.72) tg.push({ k: 'gourd', px: rnd(160, W - 260), py: 40, len: rnd(110, 170), ph: rnd(0, TAU), w: rnd(1.6, 2.4), life: rnd(6, 9), r: 32, x: 0, y: 0 });
    else if (r < 0.92) { const dir = Math.random() < 0.5 ? 1 : -1; tg.push({ k: 'rider', x: dir > 0 ? -140 : W + 140, y: 360, v: dir * rnd(230, 300), r: 34, dir }); }
    else { tg.push({ k: 'gold', x: rnd(220, W - 260), y: H + 40, vx: rnd(-120, 120), vy: -rnd(520, 600), r: 34 }); sfx('chime'); }
  };
  const posOf = t => t.k === 'rider' ? { x: t.x + t.dir * 54, y: t.y - 106 } : { x: t.x, y: t.y };
  const BOW = { x: 230, y: H - 196 };
  const shoot = (x, y) => { if (cool > 0) return; cool = 0.32; drawT = 0.2; sfx('arrow'); arrows.push({ x0: BOW.x, y0: BOW.y, x1: x + wind * 0.3, y1: y, t: 0, T: 0.22 }); };
  const land = a => {
    let hit = null, best = 1e9, bp = null;
    for (const t of tg) { if (t.gone || t.scored) continue; const p = posOf(t), d = Math.hypot(p.x - a.x1, p.y - a.y1); if (d < t.r + 6 && d < best) { best = d; hit = t; bp = p; } }
    if (!hit) { c.miss(); c.fx.dust(a.x1, a.y1, 3, 'rgba(240,230,200,.6)'); return; }
    if (hit.k === 'rider') hit.scored = true; else hit.gone = 0.4; const center = best < hit.r * 0.38;
    const p = hit.k === 'gold' ? 5 : hit.k === 'rider' ? 3 : hit.k === 'gourd' ? 2 : center ? 2 : 1; pts += p;
    c.hit(p * 10, bp.x, bp.y - 40, hit.k === 'gold' ? '금 과녁!' : center ? '명중!' : '');
    c.burst(bp.x, bp.y, hit.k === 'gold' ? '#ffd84a' : hit.k === 'gourd' ? '#ffe080' : '#fff1c0', hit.k === 'gourd' ? 22 : 14);
    if (hit.k === 'gourd') c.fx.debris(bp.x, bp.y, 10, ['#e8b840', '#c88a20', '#fff0a0'], 240);
    sfx(p >= 3 ? 'kaching' : 'hit'); if (p >= 3) c.stop(60); if (Math.random() < 0.3) c.say(L.good, 1300); hud();
  };
  return {
    comboX: W - 300, comboY: 120,
    start() { hud(); },
    stars: () => { const top = Math.max(...riv.map(r => r.s)); return pts - top >= 10 ? 3 : pts - top >= 5 ? 2 : 1; },
    move(x, y) { aim.x = x; aim.y = y; },
    down(x, y) { aim.x = x; aim.y = y; shoot(x, y); },
    key(k, d) { if (d && (k === ' ' || k === 'Enter')) { shoot(aim.x, aim.y); return true; } },
    bot() {
      if (cool > 0) return;
      const t = tg.filter(q => !q.gone).map(q => ({ q, p: posOf(q) })).filter(o => !o.q.scored && o.p.x > 60 && o.p.x < W - 60 && o.p.y > 40).sort((a, b) => ORD[a.q.k] - ORD[b.q.k])[0];
      if (!t) return; const T = 0.22, q = t.q; let lx = t.p.x, ly = t.p.y;
      if (q.k === 'gold') { lx += q.vx * T; ly += q.vy * T + 0.5 * 700 * T * T; } else if (q.k === 'gourd') { const ph = q.ph + q.w * T; lx = q.px + Math.sin(ph) * q.len * 0.6; ly = q.py + q.len - Math.abs(Math.sin(ph)) * 18; } else lx += (q.v || 0) * T;
      aim.x = lx - wind * 0.3; aim.y = ly; shoot(aim.x, aim.y);
    },
    update(dt, over) {
      cool = Math.max(0, cool - dt); drawT = Math.max(0, drawT - dt);
      if (!over) {
        spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = (S.t > TIME - 10 ? 0.45 : 0.8) + rnd(0, 0.5); }
        windT -= dt; if (windT <= 0) { windT = rnd(6, 10); wind = S.t < 15 ? 0 : pick([-90, -50, 0, 50, 90]); c.wx.wind = wind * 0.6; hud(); }
        for (const r of riv) { const want = r.end * Math.min(1, S.t / TIME); if (r.s < want - 0.5 && Math.random() < dt * 2.2) { r.s += pick([1, 1, 2, 3]); hud(); } }
        if (!half && S.t > TIME / 2) { half = true; c.say(L.half); }
        if (!lastTen && S.t > TIME - 10) { lastTen = true; c.banner('마지막 10초!', '', 'red', 1000); c.say(L.last); }
        if (S.t >= TIME) { const top = Math.max(...riv.map(r => r.s)); if (pts > top) c.end(true, `${pts}점으로 사냥 대회 1등!`); else c.end(false, `${rank()}등이에요 · 1등은 ${top}점`); }
      }
      for (const t of tg) {
        if (t.k === 'stand' || t.k === 'rider') t.x += t.v * dt;
        else if (t.k === 'gourd') { t.ph += t.w * dt; t.x = t.px + Math.sin(t.ph) * t.len * 0.6; t.y = t.py + t.len - Math.abs(Math.sin(t.ph)) * 18; t.life -= dt; if (t.life < 0 && !t.gone) t.gone = 0.3; }
        else { t.vy += 700 * dt; t.x += t.vx * dt; t.y += t.vy * dt; }
        if (t.gone) t.gone -= dt;
      }
      tg = tg.filter(t => !(typeof t.gone === 'number' && t.gone <= 0) && t.x > -200 && t.x < W + 200 && t.y < H + 80);
      for (const a of arrows) { a.t += dt; if (a.t >= a.T && !a.done) { a.done = true; if (!over) land(a); } }
      arrows = arrows.filter(a => a.t < a.T + 0.5);
      if (Math.floor(S.t * 2) !== Math.floor((S.t - dt) * 2)) hud();
    },
    draw(g) {
      cover(g, c.bg, 1, -(aim.x - W / 2) * 0.02, -(aim.y - H / 2) * 0.015, 1.05);
      for (const t of tg) {
        const a = t.gone ? Math.max(0, t.gone / 0.4) : 1, pop = t.gone ? 1 + (0.4 - t.gone) * 1.4 : 1;
        if (t.k === 'stand') { g.strokeStyle = 'rgba(80,50,20,.85)'; g.lineWidth = 5; g.beginPath(); g.moveTo(t.x, t.y + 30); g.lineTo(t.x, t.y + 110); g.stroke(); spr(g, img.target, t.x, t.y, t.r * 2.1, { a, sx: pop, sy: pop }); }
        else if (t.k === 'gourd') { g.strokeStyle = 'rgba(90,60,30,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(t.px, t.py - 60); g.lineTo(t.x, t.y - 26); g.stroke(); spr(g, img.gourd, t.x, t.y, 86, { a, rot: Math.cos(t.ph) * 0.3, sx: pop, sy: pop }); }
        else if (t.k === 'rider') { spr(g, img.rider, t.x, t.y + 70, 200, { ay: 1, flip: t.dir < 0, rot: Math.sin(S.t * 14) * 0.03 }); if (t.scored) { const p = posOf(t); txt(g, '✓', p.x, p.y, 44, '#9fe870'); } }
        else spr(g, img.target_gold, t.x, t.y, 76, { a, rot: S.t * 3, glow: '#ffd84a', sx: pop, sy: pop });
      }
      for (const a of arrows) {
        const k = Math.min(1, a.t / a.T), x = lerp(a.x0, a.x1, k), y = lerp(a.y0, a.y1, k) - Math.sin(k * Math.PI) * 40, rot = Math.atan2(a.x1 - a.x0, a.y0 - a.y1);
        if (k < 1) spr(g, img.arrow, x, y, 80, { rot }); else spr(g, img.arrow, a.x1, a.y1 + 12, 60, { rot, a: 1 - (a.t - a.T) / 0.5 });
      }
      // 온달 (뒷모습) — 조준 쪽으로 몸을 돌려요
      g.save(); g.translate(130, H + 20); g.rotate(clamp(Math.atan2(aim.y - BOW.y, aim.x - BOW.x) * 0.25 + 0.05, -0.2, 0.12)); spr(g, img.ondal_back, -drawT * 30, 0, 300, { ay: 1 }); g.restore();
      // 조준점
      g.save(); g.translate(aim.x, aim.y); const rr = 22 + cool * 30; g.strokeStyle = cool > 0 ? 'rgba(255,255,255,.5)' : '#fff6c8'; g.lineWidth = 3;
      g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.stroke(); for (let s = 0; s < 4; s++) { g.save(); g.rotate(s * Math.PI / 2); g.beginPath(); g.moveTo(rr - 8, 0); g.lineTo(rr + 10, 0); g.stroke(); g.restore(); }
      g.fillStyle = '#ff5a40'; g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill(); g.restore();
      // 순위표 (오른쪽)
      const list = [...riv.map(r => ({ n: r.n, s: r.s, im: img[r.im] })), { n: '온달', s: pts, im: c.img.coach, me: true }].sort((a, b) => b.s - a.s || (b.me ? 1 : -1));
      panel(g, W - 214, 108, 200, 4 * 44 + 16, 0.74);
      list.forEach((o, i) => {
        const y = 124 + i * 44; if (o.me) { g.fillStyle = 'rgba(255,214,90,.22)'; rrect(g, W - 208, y - 4, 188, 40, 10); g.fill(); }
        txt(g, `${i + 1}`, W - 194, y + 16, 22, i === 0 ? '#ffd24a' : '#e8d8b8', 'center', null);
        if (o.im) { g.save(); g.beginPath(); g.arc(W - 160, y + 16, 16, 0, TAU); g.clip(); g.drawImage(o.im, W - 176, y, 32, 32); g.restore(); }
        txt(g, o.n, W - 136, y + 16, 17, o.me ? '#ffe7b0' : '#f4ecd8', 'left', null); txt(g, `${o.s}`, W - 30, y + 16, 20, '#fff8e4', 'right', null);
      });
    },
  };
}

// =============================================================
//  3. 석가탑 쌓기 — 진자처럼 흔들리는 돌 · 놓는 순간의 속도까지 · 연속 ‘딱’이면 장인의 손길
// =============================================================
function gStack(c) {
  const { img, L } = c, S = c.S;
  const PLAN = [['pg_base', 300], ['pg_base', 262], ['pg_body', 150], ['pg_roof', 250], ['pg_body', 128], ['pg_roof', 220], ['pg_body', 108], ['pg_roof', 192], ['pg_top', 62]];
  const hOf = (n, w) => { const im = img[n]; if (!im) return n === 'pg_roof' ? w * 0.22 : n === 'pg_top' ? w * 2.2 : w * 0.45; return Math.min(im.height * w / im.width, n === 'pg_top' ? 160 : 999); };
  const GRAV = 2400;
  let placed = [], idx = 0, cur = null, cam = 0, perfect = 0, streak = 0, falling = [], sway = 0, swayV = 0, gust = 0, gustT = 8, cheer = 0, done = false;
  const topY = () => placed.length ? placed[placed.length - 1].y - placed[placed.length - 1].h : 0;   // 땅이 0, 위쪽이 음수
  const topX = () => placed.length ? placed[placed.length - 1].x : W / 2;
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: '쌓은 돌', v: `${placed.length} / ${PLAN.length}` }, { lb: '딱 맞춤', v: perfect }, { lb: '점수', v: S.score.toLocaleString() }]);
  const pivot = () => ({ x: topX(), y: topY() - 330 });
  const swing = () => cur.A * Math.sin(cur.om * cur.t) + gust * 0.2;
  const next = () => { const [n, w] = PLAN[idx]; cur = { n, w, h: hOf(n, w), t: rnd(0, 3), A: 0.75 + idx * 0.04, om: 1.7 + idx * 0.16, L: 170, drop: false, x: W / 2, y: 0, vx: 0, vy: 0 };
    if (idx === 2) c.say(L.half); if (idx === PLAN.length - 1) c.say(L.last); hud(); };
  const release = () => { if (!cur || cur.drop || done) return; const th = swing(), thd = cur.A * cur.om * Math.cos(cur.om * cur.t); cur.drop = true; cur.vx = cur.L * Math.cos(th) * thd * 0.35; cur.vy = 60; sfx('whoosh'); };
  return {
    start() { next(); },
    stars: () => perfect >= 6 ? 3 : perfect >= 3 ? 2 : 1,
    down: release, key(k, d) { if (d && (k === ' ' || k === 'Enter')) { release(); return true; } },
    bot() {
      if (!cur || cur.drop) return; const p = pivot(), th = swing(), x = p.x + cur.L * Math.sin(th), y = p.y + cur.L * Math.cos(th), thd = cur.A * cur.om * Math.cos(cur.om * cur.t), vx = cur.L * Math.cos(th) * thd * 0.35;
      const hgt = (topY() - cur.h) - y, tt = (-60 + Math.sqrt(3600 + 2 * GRAV * Math.max(0, hgt))) / GRAV; if (Math.abs(x + vx * tt - topX()) < 5) release();
    },
    update(dt, over) {
      cam += (Math.max(0, -topY() - 180) - cam) * Math.min(1, dt * 3);
      swayV += (-sway * 30 - swayV * 3.5) * dt; sway += swayV * dt; cheer = Math.max(0, cheer - dt);
      gustT -= dt; if (gustT <= 0 && idx >= 4) { gust = pick([-1, 1]) * rnd(0.5, 1); gustT = rnd(5, 8); c.wx.wind = gust * 160; } gust *= Math.pow(0.6, dt); if (Math.abs(gust) < 0.05) c.wx.wind = 0;
      for (const f of falling) { f.vy += GRAV * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.rot += f.vr * dt; } falling = falling.filter(f => f.y < 900 - cam);
      if (!cur || over) return;
      const p = pivot();
      if (!cur.drop) { cur.t += dt; const th = swing(); cur.x = p.x + cur.L * Math.sin(th); cur.y = p.y + cur.L * Math.cos(th); return; }
      cur.vy += GRAV * dt; cur.y += cur.vy * dt; cur.x += cur.vx * dt;
      const landY = topY() - cur.h;
      if (cur.y < landY) return;
      const b = placed[placed.length - 1], dx = cur.x - topX(), tol = Math.min(cur.w, b ? b.w : 360) * 0.4;
      if (Math.abs(dx) <= tol) {
        let x = cur.x; const good = Math.abs(dx) < 8 || (streak >= 3 && Math.abs(dx) < 22), scrY = (landY + cur.h) + (H - 40) + cam;
        if (good) { x = topX(); perfect++; streak++; c.hit(200, x, scrY - cur.h - 30, streak >= 3 ? '장인의 손길!' : '딱!'); sfx('kaching'); c.flash('rgba(255,230,140,.25)', 0.8); if (streak === 3) c.say(L.combo); }
        else { streak = 0; c.hit(100, x, scrY - cur.h - 30); sfx('slam'); swayV += dx * 0.012; }
        placed.push({ n: cur.n, w: cur.w, h: cur.h, x, y: landY + cur.h }); c.burst(x, scrY, good ? '#ffe27a' : '#d8c8a8', good ? 18 : 8); c.fx.dust(x - cur.w / 2, scrY, 3); c.fx.dust(x + cur.w / 2, scrY, 3);
        c.shake(good ? 4 : 8, 200); c.stop(50); cheer = 0.6; idx++; cur = null; hud();
        if (idx >= PLAN.length) { done = true; c.banner('석가탑 완성!', '', 'gold', 1800); c.end(true, '아름다운 석가탑이 세워졌어요'); }
        else setTimeout(() => !S.over && next(), 420);
      } else {
        falling.push({ ...cur, vx: Math.sign(dx) * 220, rot: 0, vr: Math.sign(dx) * 4 }); streak = 0; cur = null; c.hurt(1); hud();
        if (!S.over) setTimeout(() => !S.over && next(), 650);
      }
    },
    draw(g) {
      cover(g, c.bg, 1, 0, Math.min(120, cam * 0.12), 1.12);
      g.save(); g.translate(0, (H - 40) + cam);
      const jump = cheer > 0 ? Math.abs(Math.sin(cheer * 14)) * 18 : 0;
      spr(g, img.mason, 140, -jump, 150, { ay: 1 }); spr(g, img.mason, W - 140, -jump * 0.8, 140, { ay: 1, flip: true }); spr(g, img.monk, 250, 0, 130, { ay: 1 });
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(W / 2, 6, 190, 14, 0, 0, TAU); g.fill();
      g.save(); g.translate(W / 2, 0); g.rotate(sway * 0.05); g.translate(-W / 2, 0);
      for (const p of placed) spr(g, img[p.n], p.x, p.y, p.h, { w: p.w, ay: 1, glow: done ? 'rgba(255,230,150,.9)' : null, blur: 30 });
      g.restore();
      if (done) glowCircle(g, W / 2, topY(), 260, 'rgba(255,236,170,.35)');
      if (cur) {
        const p = pivot();
        if (!cur.drop) { g.strokeStyle = '#3a2614'; g.lineWidth = 4; g.beginPath(); g.moveTo(p.x, p.y - 260); g.lineTo(cur.x, cur.y - 40); g.stroke(); spr(g, img.crane_hook, cur.x, cur.y + 4, 64, { ay: 1 }); }
        spr(g, img[cur.n], cur.x, cur.y + cur.h, cur.h, { w: cur.w, ay: 1 });
        if (!cur.drop) { g.strokeStyle = 'rgba(255,240,180,.4)'; g.setLineDash([6, 8]); g.lineWidth = 2; g.beginPath(); g.moveTo(topX(), topY() - 4); g.lineTo(topX(), topY() - 60); g.stroke(); g.setLineDash([]); }
      }
      for (const f of falling) spr(g, img[f.n], f.x, f.y + f.h, f.h, { w: f.w, ay: 1, rot: f.rot });
      g.restore();
    },
  };
}

// =============================================================
//  4. 팔만대장경 교정 — 원본 경전과 새긴 경판을 견주어 다른 글자 찾기 · 향이 다 타기 전에 · 돋보기
// =============================================================
const LOOK = { '大': '犬', '犬': '大', '王': '玉', '玉': '王', '木': '本', '本': '木', '人': '入', '入': '人', '刀': '力', '力': '刀', '午': '牛', '牛': '午', '由': '田', '田': '由', '天': '夫', '夫': '天', '目': '自', '自': '目', '休': '体', '鳥': '烏', '白': '百', '今': '令', '小': '少', '水': '氷', '手': '毛', '子': '字', '心': '必', '見': '貝', '石': '右', '中': '申', '上': '止', '月': '用', '山': '出', '女': '如', '也': '他', '聞': '問', '金': '全', '日': '目', '生': '牛' };
const POOL = Object.keys(LOOK);
const BOARDS = [[4, 5, 1], [5, 5, 2], [5, 6, 2], [6, 6, 3], [6, 7, 3]];
function gSpot(c) {
  const { img, L } = c, S = c.S; const T0 = 110; let TIME = T0, bi = 0, board = null, found = 0, marks = [], blots = [], slide = 0, quick = 0;
  const total = BOARDS.reduce((a, b) => a + b[2], 0), lens = { x: -999, y: -999, on: false };
  const PX = [40, 500], PY = 96, PW = 420, PH = 336;
  const hud = () => c.chips([{ lb: '경판', v: `${Math.min(bi + 1, BOARDS.length)} / ${BOARDS.length}` }, { lb: '고친 글자', v: `${found} / ${total}` }, { lb: '점수', v: S.score.toLocaleString() }]);
  const make = () => {
    const [cols, rows, n] = BOARDS[bi], cells = []; for (let i = 0; i < cols * rows; i++) cells.push(pick(POOL));
    const diff = new Set(); while (diff.size < n) diff.add(Math.random() * cells.length | 0);
    board = { cols, rows, cells, diff: [...diff].map(i => ({ i, wrong: LOOK[cells[i]], fixed: false })), cw: PW / cols, ch: PH / rows };
    slide = 1; hud(); if (bi === BOARDS.length - 1) c.say(L.last); else if (bi === 2) c.say(L.half);
  };
  // 세로줄은 오른쪽에서 왼쪽으로 (옛 책처럼)
  const cellXY = (p, i) => { const col = Math.floor(i / board.rows), row = i % board.rows; return { x: PX[p] + PW - (col + 0.5) * board.cw, y: PY + (row + 0.5) * board.ch }; };
  const at = (x, y) => { for (const p of [0, 1]) { if (x < PX[p] || x > PX[p] + PW || y < PY || y > PY + PH) continue; const col = Math.floor((PX[p] + PW - x) / board.cw), row = Math.floor((y - PY) / board.ch); return { p, i: col * board.rows + row }; } return null; };
  const font = () => `bold ${Math.min(board.cw, board.ch) * 0.62}px "Noto Serif CJK KR","Noto Serif KR","Batang","Songti SC",serif`;
  const drawChars = (g, sx, onlyNear) => {
    g.font = font(); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < board.cells.length; i++) {
      const a = cellXY(0, i), b = cellXY(1, i), d = board.diff.find(q => q.i === i);
      if (!onlyNear || Math.hypot(a.x - lens.x, a.y - lens.y) < 120) { g.fillStyle = '#2a160a'; g.fillText(board.cells[i], a.x - sx, a.y); }
      if (!onlyNear || Math.hypot(b.x - lens.x, b.y - lens.y) < 120) { const ch = d && !d.fixed ? d.wrong : board.cells[i]; g.fillStyle = 'rgba(40,20,8,.6)'; g.fillText(ch, b.x + sx + 1.5, b.y + 2); g.fillStyle = '#f3dfb0'; g.fillText(ch, b.x + sx, b.y); }
    }
  };
  return {
    sayAt: 'bottom', sayW: 340, comboX: 660, comboY: 490,
    start() { make(); },
    stars: () => { const left = TIME - S.t; return left > 45 ? 3 : left > 20 ? 2 : 1; },
    move(x, y, e) { lens.x = x; lens.y = y; lens.on = e.pointerType === 'mouse'; },
    down(x, y) {
      lens.x = x; lens.y = y; if (!board || slide > 0) return; const h = at(x, y); if (!h) return;
      const d = board.diff.find(q => q.i === h.i && !q.fixed);
      if (d) {
        d.fixed = true; found++; const r = Math.min(board.cw, board.ch) * 0.46; marks.push({ i: d.i, p: 1, t: 0, r }, { i: d.i, p: 0, t: 0, r });
        TIME += 3; const p = cellXY(1, d.i); c.hit(quick > 0 ? 150 : 100, p.x, p.y - 30, quick > 0 ? '빠르다!' : ''); quick = 4; sfx('correct'); c.burst(p.x, p.y, '#ffe27a', 14); if (Math.random() < 0.4) c.say(L.good, 1300); hud();
        if (board.diff.every(q => q.fixed)) setTimeout(() => { if (S.over) return; bi++; marks = []; if (bi >= BOARDS.length) { c.banner('교정 끝!', '', 'gold'); c.end(true, '틀린 글자를 모두 바로잡았어요'); } else { sfx('build'); c.banner(`경판 ${bi + 1}`, '', 'gold', 900); make(); } }, 1000);
      } else { TIME -= 4; blots.push({ x, y, t: 0 }); c.miss(); sfx('wrong'); c.shake(5, 200); c.float(x, y - 20, '-4초', '#ff9a8a', 26); if (Math.random() < 0.5) c.say(L.bad, 1300); }
    },
    bot(dt) { this._t = (this._t || 0) - dt; if (this._t > 0 || !board || slide > 0) return; const d = board.diff.find(q => !q.fixed); if (!d) return; this._t = 0.9; const p = cellXY(1, d.i); this.down(p.x, p.y); },
    update(dt, over) {
      slide = Math.max(0, slide - dt * 2.5); quick = Math.max(0, quick - dt);
      for (const m of marks) m.t += dt; for (const b of blots) b.t += dt; blots = blots.filter(b => b.t < 1.5);
      if (!over && S.t >= TIME) c.end(false, '향이 다 타 버렸어요');
      if (Math.floor(S.t * 2) !== Math.floor((S.t - dt) * 2)) hud();
    },
    draw(g) {
      cover(g, c.bg, 1, 0, 0, 1.04); g.fillStyle = 'rgba(10,6,4,.45)'; g.fillRect(0, 0, W, H);
      if (!board) return;
      const sx = easeOut(slide) * 600;
      // 왼쪽: 원본 경전(종이) · 오른쪽: 새긴 경판(나무)
      g.save(); g.translate(-sx, 0); g.fillStyle = '#efe0bc'; rrect(g, PX[0] - 12, PY - 12, PW + 24, PH + 24, 10); g.fill(); g.strokeStyle = '#8a6a3a'; g.lineWidth = 3; g.stroke();
      g.strokeStyle = 'rgba(140,40,30,.35)'; g.lineWidth = 1; for (let k = 1; k < board.cols; k++) { const x = PX[0] + k * board.cw; g.beginPath(); g.moveTo(x, PY); g.lineTo(x, PY + PH); g.stroke(); }
      txt(g, '원본', PX[0] + PW / 2, PY - 26, 22, '#ffe7b0'); g.restore();
      g.save(); g.translate(sx, 0);
      if (img.woodblock) g.drawImage(img.woodblock, PX[1] - 30, PY - 14, PW + 60, PH + 28); else { g.fillStyle = '#5a3a20'; g.fillRect(PX[1] - 20, PY - 14, PW + 40, PH + 28); }
      g.fillStyle = 'rgba(110,70,36,.82)'; rrect(g, PX[1] - 4, PY - 4, PW + 8, PH + 8, 8); g.fill();
      txt(g, '새긴 경판', PX[1] + PW / 2, PY - 26, 22, '#ffe7b0'); g.restore();
      drawChars(g, sx, false);
      for (const m of marks) {
        const q = cellXY(m.p, m.i), k = Math.min(1, m.t / 0.4), ox = m.p ? sx : -sx;
        g.save(); g.strokeStyle = 'rgba(200,30,20,.92)'; g.lineWidth = 5; g.beginPath(); g.arc(q.x + ox, q.y, m.r, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke(); g.restore();
        if (m.p && m.t < 0.4) spr(g, img.brush_red, q.x + Math.cos(-Math.PI / 2 + TAU * k) * m.r + 22, q.y + Math.sin(-Math.PI / 2 + TAU * k) * m.r - 22, 72);
        if (m.p && m.t > 0.4 && m.t < 0.95) spr(g, img.chisel, q.x + 20, q.y - 20 + Math.sin(m.t * 40) * 4, 62, { rot: -0.6 });
      }
      for (const b of blots) { g.save(); g.globalAlpha = Math.max(0, 1 - b.t / 1.5); g.fillStyle = '#140a06'; g.beginPath(); g.arc(b.x, b.y, 18, 0, TAU); g.arc(b.x + 14, b.y + 8, 9, 0, TAU); g.arc(b.x - 12, b.y + 10, 7, 0, TAU); g.fill(); g.restore(); }
      // 돋보기 (마우스를 따라와요)
      if (lens.on && !slide) {
        const r = 64, z = 1.8; g.save(); g.beginPath(); g.arc(lens.x, lens.y, r, 0, TAU); g.clip();
        g.fillStyle = lens.x > PX[1] - 20 ? '#7a4e28' : '#efe0bc'; g.fillRect(lens.x - r, lens.y - r, r * 2, r * 2);
        g.translate(lens.x, lens.y); g.scale(z, z); g.translate(-lens.x, -lens.y); drawChars(g, 0, true); g.restore();
        g.save(); g.lineWidth = 6; g.strokeStyle = '#6a4a20'; g.beginPath(); g.arc(lens.x, lens.y, r, 0, TAU); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#ffe7b0'; g.stroke();
        g.lineWidth = 11; g.strokeStyle = '#5a3a18'; g.lineCap = 'round'; g.beginPath(); g.moveTo(lens.x + r * 0.72, lens.y + r * 0.72); g.lineTo(lens.x + r * 1.3, lens.y + r * 1.3); g.stroke(); g.restore();
      }
      // 향 (남은 시간)
      const left = clamp((TIME - S.t) / T0, 0, 1), ix = W - 60, iy = H - 6;
      const IH = 86, stick = 0.74, cut = (1 - left) * stick * IH;
      if (img.incense) { g.save(); g.beginPath(); g.rect(ix - 80, iy - IH + cut, 160, IH); g.clip(); spr(g, img.incense, ix, iy, IH, { ay: 1 }); g.restore(); }
      glowCircle(g, ix, iy - IH + cut + 4, 14, 'rgba(255,140,60,.95)');
      g.save(); g.globalAlpha = 0.35; g.strokeStyle = '#e8e0d8'; g.lineWidth = 2; g.beginPath(); g.moveTo(ix, iy - IH + cut); for (let k = 1; k < 4; k++) g.lineTo(ix + Math.sin(S.t * 2 + k) * 5 * k, iy - IH + cut - k * 9); g.stroke(); g.restore();
      txt(g, `${Math.max(0, Math.ceil(TIME - S.t))}`, ix - 62, iy - 26, 26, left < 0.2 ? '#ff8a7a' : '#fff8e4');
    },
  };
}

// =============================================================
//  5. 세종의 귀 — 따라 치기 + ‘높은 소리 하나 찾기’ (세종이 찾아낸 그 소리)
// =============================================================
function gSimon(c) {
  const { img, L } = c, S = c.S, N = 8;
  const ROUNDS = [['seq', 3], ['odd'], ['seq', 4], ['odd'], ['seq', 5], ['seq', 6]];
  const FREQ = [262, 294, 330, 392, 440, 523, 587, 659];
  const FH = 410, FW = 590, FX = (W - FW) / 2, FY = 48, BEAM = FY + FH * 0.264, IN0 = FX + FW * 0.22, IN1 = FX + FW * 0.78, SH = 82, SW = (IN1 - IN0) / 4;
  const stones = Array.from({ length: N }, (_, i) => ({ i, x: IN0 + ((i % 4) + 0.5) * SW, y: i < 4 ? BEAM + 8 : BEAM + 108, glow: 0, sw: 0, notes: [] }));
  let ri = 0, seq = [], pos = 0, mode = 'wait', showT = 0, showI = 0, mal = null, odd = -1, replays = 0, nod = 0, mood = '';
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: '차례', v: `${ri} / ${ROUNDS.length}` }, { lb: '점수', v: S.score.toLocaleString() }]);
  const strike = (k, by, sharp) => { const s = stones[k]; s.glow = 0.5; s.sw = 0.2; note(FREQ[k] * (sharp ? 1.07 : 1), 'stone'); c.ring(s.x, s.y + SH * 0.55, 40, 'rgba(200,255,240,.8)'); s.notes.push({ t: 0, dx: rnd(-20, 20) }); if (by) mal = { x: s.x, y: s.y + SH * 0.7, t: 0.25 }; };
  const play = () => { showI = 0; showT = 0.7; pos = 0; mode = 'show'; };
  const newRound = () => {
    const r = ROUNDS[ri]; replays = 0;
    if (r[0] === 'seq') { seq = []; while (seq.length < r[1]) seq.push(Math.random() * N | 0); odd = -1; c.banner(`따라 치기 ${r[1]}음`, '', 'gold', 900); }
    else { seq = [0, 1, 2, 3, 4, 5, 6, 7]; odd = Math.random() * N | 0; c.banner('높은 소리 하나 찾기', '', 'blue', 1100); if (ri === 1) c.say('어느 돌의 소리가 조금 높은지 들어 보시오!', 2600); }
    play(); showT = 1.1; hud();
  };
  const at = (x, y) => stones.find(q => Math.abs(q.x - x) < SW / 2 && y > q.y - 6 && y < q.y + SH + 8);
  const REPLAY = { x: W - 80, y: 92, w: 128, h: 44 };
  const good = () => {
    ri++; mode = 'wait'; c.hit(ROUNDS[ri - 1][0] === 'odd' ? 300 : 100 * seq.length, W / 2, 90); sfx('correct'); nod = 1; mood = pick(['좋구나!', '바른 소리로다!', '훌륭하다!']); hud();
    if (ri === 3) c.say(L.half); if (ri === ROUNDS.length - 1) c.say(L.last);
    if (ri >= ROUNDS.length) c.end(true, '세종도 감탄한 귀!'); else setTimeout(() => !S.over && newRound(), 1200);
  };
  const bad = () => { mode = 'wait'; mood = '음…'; nod = 1; c.hurt(1); hud(); if (!S.over) setTimeout(() => !S.over && play(), 1200); };
  return {
    sayAt: 'bottom', sayW: 360, comboX: 86, comboY: 120,
    start() { newRound(); },
    stars: () => 3 - S.lost,
    down(x, y) {
      const odR = ROUNDS[ri]?.[0] === 'odd';
      if (mode === 'input' && odR && Math.abs(x - REPLAY.x) < REPLAY.w / 2 && Math.abs(y - REPLAY.y) < REPLAY.h / 2) { if (replays < 2) { replays++; play(); showT = 0.3; } return; }
      if (mode !== 'input') return; const s = at(x, y); if (!s) return;
      if (odR) { strike(s.i, true, s.i === odd); if (s.i === odd) good(); else bad(); return; }
      strike(s.i, true); if (s.i === seq[pos]) { pos++; if (pos >= seq.length) good(); } else bad();
    },
    bot(dt) { if (mode !== 'input') return; this._bt = (this._bt || 0) - dt; if (this._bt > 0) return; this._bt = 0.4; const k = ROUNDS[ri][0] === 'odd' ? odd : seq[pos]; const st = stones[k]; this.down(st.x, st.y + SH / 2); },
    update(dt) {
      for (const s of stones) { s.glow = Math.max(0, s.glow - dt); s.sw = Math.max(0, s.sw - dt * 0.5); for (const n of s.notes) n.t += dt; s.notes = s.notes.filter(n => n.t < 1); }
      if (mal) { mal.t -= dt; if (mal.t <= 0) mal = null; } nod = Math.max(0, nod - dt * 0.6);
      if (mode === 'show') { showT -= dt; if (showT <= 0) { if (showI < seq.length) { strike(seq[showI], false, seq[showI] === odd); showI++; showT = odd >= 0 ? 0.5 : Math.max(0.42, 0.66 - ri * 0.03); } else { mode = 'input'; pos = 0; } } }
    },
    draw(g) {
      cover(g, c.bg, 1, 0, 0, 1.03); g.fillStyle = 'rgba(10,6,16,.18)'; g.fillRect(0, 0, W, H);
      if (img.pyeon_frame) g.drawImage(img.pyeon_frame, FX, FY, FW, FH);
      for (const s of [...stones.slice(4), ...stones.slice(0, 4)]) {
        g.strokeStyle = '#b8322b'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(s.x, BEAM); g.lineTo(s.x, s.y + 6); g.stroke();
        if (s.glow) glowCircle(g, s.x, s.y + SH * 0.55, 70, `rgba(190,255,235,${s.glow})`);
        spr(g, img.pyeon_stone, s.x, s.y, SH, { ay: 0, rot: Math.sin(S.t * 30) * s.sw * 0.6 });
        for (const n of s.notes) { g.save(); g.globalAlpha = 1 - n.t; txt(g, '♪', s.x + n.dx + Math.sin(n.t * 8) * 8, s.y - n.t * 60, 26, '#e8fff6'); g.restore(); }
      }
      if (mal) spr(g, img.mallet, mal.x + 34, mal.y, 84, { rot: -0.6 + (0.25 - mal.t) * 3 });
      // 세종 (오른쪽 아래) — 듣고 고개를 끄덕여요
      if (img.sejong) {
        const y = H - 70 + Math.sin(nod * 12) * nod * 6; g.save(); g.beginPath(); g.arc(W - 70, y, 54, 0, TAU); g.fillStyle = '#3a1a14'; g.fill(); g.clip(); g.drawImage(img.sejong, W - 124, y - 54, 108, 108); g.restore();
        g.lineWidth = 3; g.strokeStyle = '#e3c27a'; g.beginPath(); g.arc(W - 70, y, 54, 0, TAU); g.stroke();
        if (nod > 0.2 && mood) { panel(g, W - 210, y - 104, 160, 42, 0.92); txt(g, mood, W - 130, y - 83, 20, '#fff8e4', 'center', null); }
      }
      const r = ROUNDS[ri] || ROUNDS[ROUNDS.length - 1];
      txt(g, mode === 'show' ? '잘 들어요…' : mode === 'input' ? (r[0] === 'odd' ? '높은 소리를 낸 돌은?' : `따라 쳐요 ${pos} / ${seq.length}`) : '', 652, H - 26, 28, mode === 'input' ? '#ffe27a' : '#fff8e4');
      if (mode === 'input' && r[0] === 'odd') { g.save(); g.globalAlpha = replays < 2 ? 1 : 0.4; panel(g, REPLAY.x - REPLAY.w / 2, REPLAY.y - REPLAY.h / 2, REPLAY.w, REPLAY.h, 0.92); txt(g, `다시 듣기 ${2 - replays}`, REPLAY.x, REPLAY.y, 20, '#fff8e4', 'center', null); g.restore(); }
    },
  };
}

// =============================================================
//  6. 풍랑을 넘어 — 거센 바다·번개 · 큰 물결(옆으로 밀림) · 소용돌이(빨려 듦) · 도움 배(보호막)
// =============================================================
function gDodge(c) {
  const { img, L } = c, S = c.S, NEED = 12, TIME = 62;
  const boat = { x: W / 2, tx: W / 2, vx: 0, y: H - 120, inv: 0, push: 0, shield: 0 };
  let obs = [], spawnT = 1, riceT = 1.2, waveT = 6, helpT = 18, rice = 0, scroll = 0, bolt = 0, boltT = 6, half = false, near = false, arrived = false;
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: '쌀가마', v: `${rice} / ${NEED}` }, { lb: '점수', v: S.score.toLocaleString() }]);
  return {
    comboY: 150,
    start() { hud(); },
    stars: () => rice >= 22 ? 3 : rice >= 16 ? 2 : 1,
    down(x) { boat.tx = x; }, move(x, y, e) { if (e.buttons || e.pointerType === 'touch') boat.tx = x; },
    key(k) { if (k.startsWith('Arrow')) return true; },
    bot() {
      const nearO = obs.filter(o => o.k === 'reef' || o.k === 'whirl').filter(o => o.y > boat.y - 280 && o.y < boat.y + 60); const r = obs.filter(o => (o.k === 'ricesack' || o.k === 'helper') && o.y < boat.y).sort((a, b) => b.y - a.y)[0];
      let best = boat.x, bs = -1e9; for (let x = 60; x <= W - 60; x += 20) { let sc = -Math.abs(x - (r ? r.x : boat.x)) * 0.5 - Math.abs(x - boat.x) * 0.3;
        for (const o of nearO) { if (Math.abs(o.x - x) < o.r + 50) sc -= 1000; const lo = Math.min(x, boat.x) - o.r - 30, hi = Math.max(x, boat.x) + o.r + 30; if (o.y > boat.y - 120 && o.x > lo && o.x < hi) sc -= 400; }
        if (sc > bs) { bs = sc; best = x; } } boat.tx = best;
    },
    update(dt, over) {
      const K = S.keys; if (K.ArrowLeft) boat.tx = boat.x - 90; if (K.ArrowRight) boat.tx = boat.x + 90;
      const k = S.t / TIME, sp = arrived ? 60 : 170 + k * 90; scroll += sp * dt;
      const want = clamp((boat.tx - boat.x) * 9, -900, 900); boat.vx += (want - boat.vx) * Math.min(1, dt * 8); boat.vx += boat.push * dt; boat.push *= Math.pow(0.08, dt);
      boat.x = clamp(boat.x + boat.vx * dt, 60, W - 60); boat.inv = Math.max(0, boat.inv - dt); boat.shield = Math.max(0, boat.shield - dt);
      if (Math.random() < dt * 30) c.fx.dust(boat.x + rnd(-10, 10), boat.y + 70, 1, 'rgba(255,255,255,.55)', 0.8);
      if (!over && !arrived) {
        spawnT -= dt; if (spawnT <= 0 && S.t < TIME - 4) { spawnT = 1.15 - k * 0.4 + rnd(0, 0.35); const w = Math.random() < 0.3; obs.push({ k: w ? 'whirl' : 'reef', x: rnd(50, W - 50), y: -60, r: w ? 46 : 38, rot: 0 }); }
        riceT -= dt; if (riceT <= 0 && S.t < TIME - 3) { riceT = rnd(1.1, 1.8); obs.push({ k: 'ricesack', x: rnd(60, W - 60), y: -40, r: 30, rot: rnd(0, 6) }); }
        waveT -= dt; if (waveT <= 0 && S.t < TIME - 5) { waveT = rnd(5, 8) - k * 2; obs.push({ k: 'wave', x: W / 2, y: -60, r: 60, dir: pick([-1, 1]) }); sfx('waves'); }
        helpT -= dt; if (helpT <= 0) { helpT = rnd(16, 22); obs.push({ k: 'helper', x: rnd(100, W - 100), y: -60, r: 36 }); }
        boltT -= dt; if (boltT <= 0) { boltT = rnd(5, 9); bolt = 0.35; c.flash('rgba(220,235,255,.7)', 0.9); sfx('boom'); }
        if (!half && S.t > TIME / 2) { half = true; c.say(L.half); }
        if (!near && S.t > TIME - 6) { near = true; c.say(L.last); }
        if (S.t >= TIME) { arrived = true; if (rice >= NEED) { sfx('cheer'); c.banner('제주 도착!', `쌀가마 ${rice}개`, 'gold', 1800); c.hit(rice * 20); c.end(true, '제주 사람들이 살았어요!'); } else c.end(false, `쌀가마가 ${NEED - rice}개 모자라요`); }
      }
      for (const o of obs) {
        o.y += (o.k === 'wave' ? sp * 0.8 : sp) * dt; o.rot += dt * (o.k === 'whirl' ? 3 : 0.5);
        if (o.k === 'wave') { o.x += o.dir * 60 * dt; if (!o.hit && !over && Math.abs(o.y - boat.y) < 30) { o.hit = true; boat.push += o.dir * 2600; c.shake(6, 300); sfx('splash'); if (!boat.shield && rice > 0 && Math.random() < 0.5) { rice--; c.float(boat.x, boat.y - 60, '쌀가마 -1', '#ffb0a0', 24); hud(); } } continue; }
        if (o.k === 'whirl' && Math.abs(o.y - boat.y) < 140) boat.vx += clamp(o.x - boat.x, -1, 1) * 900 * dt;
        if (o.gone || over) continue;
        if (Math.hypot(o.x - boat.x, (o.y - boat.y) * 0.8) < (o.k === 'ricesack' || o.k === 'helper' ? o.r + 36 : o.r * 0.75 + 22)) {
          if (o.k === 'ricesack') { o.gone = true; rice++; c.hit(50, o.x, o.y - 30, '쌀가마'); sfx('coin1'); c.burst(o.x, o.y, '#f2dc9a', 10); if (Math.random() < 0.25) c.say(L.good, 1200); hud(); }
          else if (o.k === 'helper') { o.gone = true; boat.shield = 5; sfx('rare'); c.say('도와줄 배가 왔어요! 잠깐 무적이에요!', 1800); c.ring(boat.x, boat.y, 80, 'rgba(140,220,255,.9)'); }
          else if (boat.shield > 0) { o.gone = true; c.burst(o.x, o.y, '#bfe8ff', 14); sfx('clash'); }
          else if (!boat.inv) { o.gone = true; boat.inv = 1.4; c.burst(o.x, o.y, '#ffffff', 12); c.hurt(1); hud(); }
        }
      }
      obs = obs.filter(o => !o.gone && o.y < H + 120); bolt = Math.max(0, bolt - dt);
    },
    draw(g) {
      const im = c.bg;
      if (im) { const h = im.height * W / im.width, y0 = scroll % (h * 2); for (let k2 = -1; k2 < 3; k2++) { const y = y0 - h * 2 + k2 * h; g.save(); if (k2 % 2) { g.translate(0, y + h); g.scale(1, -1); g.drawImage(im, 0, 0, W, h); } else g.drawImage(im, 0, y, W, h); g.restore(); } }
      else { g.fillStyle = '#1b5a7a'; g.fillRect(0, 0, W, H); }
      g.fillStyle = `rgba(10,20,40,${0.22 + Math.min(0.3, S.t / TIME * 0.3)})`; g.fillRect(0, 0, W, H);
      for (const o of obs) {
        if (o.k === 'wave') { for (let k = -1; k < 3; k++) spr(g, img.wave_crest, ((o.x + k * 470) % 1410 + 1410) % 1410 - 220, o.y, 0, { w: 500, flip: o.dir < 0 }); }
        else if (o.k === 'helper') spr(g, img.helper_boat, o.x, o.y, 110, { glow: 'rgba(140,220,255,.9)' });
        else spr(g, img[o.k], o.x, o.y, o.r * (o.k === 'ricesack' ? 2.2 : 2.6), { rot: o.k === 'reef' ? 0 : o.rot, glow: o.k === 'ricesack' ? 'rgba(255,230,150,.7)' : null, blur: 16 });
      }
      const lp = clamp((S.t - (TIME - 6)) / 6, 0, 1); if (lp > 0) spr(g, img.jeju_port, W / 2, -220 + lp * 330, 420, { a: Math.min(1, lp * 2) });
      g.save(); if (boat.inv && Math.floor(boat.inv * 12) % 2) g.globalAlpha = 0.45;
      spr(g, img.boat, boat.x, boat.y + Math.sin(S.t * 3) * 4, 160, { rot: clamp(boat.vx / 1600, -0.3, 0.3) + Math.sin(S.t * 2.2) * 0.04 }); g.restore();
      if (boat.shield > 0) { g.save(); g.globalAlpha = 0.5 + 0.2 * Math.sin(S.t * 10); g.strokeStyle = '#9fe0ff'; g.lineWidth = 4; g.beginPath(); g.ellipse(boat.x, boat.y, 60, 96, 0, 0, TAU); g.stroke(); g.restore(); }
      if (bolt > 0) { g.save(); g.globalAlpha = bolt / 0.35; g.strokeStyle = '#f4f8ff'; g.lineWidth = 3; g.beginPath(); let x = rnd(100, W - 100), y = 0; g.moveTo(x, y); while (y < H * 0.6) { x += rnd(-40, 40); y += rnd(30, 60); g.lineTo(x, y); } g.stroke(); g.restore(); }
      const k = clamp(S.t / TIME, 0, 1), mx = W - 180, my = 75; panel(g, mx - 166, my - 17, 332, 34, 0.72); txt(g, '육지', mx - 140, my, 16, '#e8d8b8', 'center', null); txt(g, '제주', mx + 140, my, 16, '#ffe7b0', 'center', null);
      g.strokeStyle = 'rgba(255,240,200,.5)'; g.setLineDash([6, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(mx - 112, my); g.lineTo(mx + 112, my); g.stroke(); g.setLineDash([]);
      spr(g, img.boat, mx - 112 + 224 * k, my, 28, { rot: Math.PI / 2 });
    },
  };
}

// =============================================================
//  7. 그날 밤 보성사 — 1막: 순사 눈을 피해 인쇄 · 2막: 수레로 옮기다 검문 (‘족보’라고 속여요)
// =============================================================
function gStealth(c) {
  const { img, L } = c, S = c.S;
  let act = 1, prog = 0, hold = false, st = 'away', stT = 2.4, caught = 0, wheel = 0, sheets = [], grace = 0, fake = false, beat = 0, beatT = 0;
  let cartX = -200, scroll = 0, cp = 0, cops = [], qte = null, waitT = 0;
  const hud = () => c.chips(act === 1 ? [{ v: c.hearts(), cls: 'life' }, { lb: '찍은 선언서', v: `${Math.floor(prog)}%` }, { lb: '점수', v: S.score.toLocaleString() }] : [{ v: c.hearts(), cls: 'life' }, { lb: '검문', v: `${cp} / 3` }, { lb: '점수', v: S.score.toLocaleString() }]);
  const BTN = { x: 640, y: H - 84, r: 62 };
  const ITEMS = [['jokbo', '족보'], ['papers', '선언서'], ['ricesack', '쌀가마']];
  const toAct2 = () => { act = 2; hold = false; waitT = 1.6; c.banner('선언서를 옮겨요!', '검문을 조심해요', 'gold', 1500); c.say(L.half, 2600); hud(); };
  const startQte = () => { const order = ITEMS.slice().sort(() => Math.random() - 0.5); qte = { t: 0, T: Math.max(2.2, 3.4 - cp * 0.5), opts: order.map((o, i) => ({ k: o[0], lb: o[1], x: W / 2 + (i - 1) * 200, y: 340 })) }; sfx('alarm'); c.say(cp === 2 ? L.last : '“그 수레에 든 게 뭐냐?”', 2200); };
  const answer = k => {
    if (!qte) return; const ok = k === 'jokbo'; qte = null; cops.forEach(o => o.pass = true);
    if (ok) { cp++; c.hit(300, W / 2, 260, '족보요!'); sfx('correct'); c.say(pick(['휴, 무사히 지나갔소!', '족보라니 그냥 보내 주는구려!']), 1800); hud(); waitT = 1.8; if (cp >= 3) { c.banner('선언서를 지켰어요!', '', 'gold', 1800); c.end(true, '3월 1일, 독립 선언서가 전국에 퍼졌어요'); } }
    else { c.hurt(1, '들킬 뻔했소!'); hud(); waitT = 1.8; }
  };
  return {
    keyHold: true, sayAt: 'bottom', noCombo: true,
    start() { hud(); },
    stars: () => 3 - S.lost,
    down(x, y) { if (act === 1) hold = true; else if (qte) { const o = qte.opts.find(q => Math.abs(q.x - x) < 80 && Math.abs(q.y - y) < 90); if (o) answer(o.k); } },
    up() { hold = false; },
    key(k, d) { if (k === ' ' || k === 'Enter') { if (act === 1) hold = d; return true; } if (d && qte && '123'.includes(k)) { answer(qte.opts[+k - 1].k); return true; } },
    bot() { if (act === 1) hold = st === 'away' && stT > 0.2; else if (qte && qte.t > 0.5) answer('jokbo'); },
    update(dt, over) {
      for (const p of sheets) { p.t += dt; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } sheets = sheets.filter(p => p.t < 0.7);
      if (over) return;
      if (act === 1) {
        stT -= dt; const sp = 1 + prog / 100 * 0.7;
        if (stT <= 0) {
          if (st === 'away') { st = 'turn'; fake = Math.random() < 0.25 && prog > 20; stT = 0.75 / sp + 0.2; }
          else if (st === 'turn') { if (fake) { st = 'away'; stT = rnd(1.2, 2.2) / sp; } else { st = 'watch'; stT = rnd(1.3, 2.6); grace = 0.2; sfx('alarm'); } }
          else { st = 'away'; stT = rnd(1.8, 3.6) / sp; }
        }
        grace = Math.max(0, grace - dt); caught = Math.max(0, caught - dt);
        beatT -= dt; if (st === 'turn' && beatT <= 0) { beatT = 0.38; beat = 1; sfx('tick'); } beat = Math.max(0, beat - dt * 4);
        if (hold && !caught) {
          if (st === 'watch' && grace <= 0) { caught = 1.2; hold = false; st = 'away'; stT = 2.2; c.hurt(1); c.float(790, 140, '들켰다!', '#ff8a7a', 34); hud(); }
          else {
            const before = prog; prog += dt * 5.6; wheel += dt * 9;
            if (Math.random() < dt * 9) sheets.push({ x: 360, y: 300, vx: rnd(120, 200), vy: -rnd(150, 240), t: 0 });
            if (Math.floor(prog / 10) !== Math.floor(before / 10)) { c.hit(30, 560, 330); if (Math.random() < 0.5) c.say(L.good, 1100); }
          }
          if (prog >= 100) { prog = 100; toAct2(); }
        }
        if (Math.floor(S.t * 4) !== Math.floor((S.t - dt) * 4)) hud();
      } else {
        scroll += 120 * dt; cartX = Math.min(580, cartX + 300 * dt);
        if (waitT > 0) waitT -= dt;
        if (!qte && waitT <= 0 && !cops.some(o => !o.pass)) cops.push({ x: W + 80, pass: false });
        for (const o of cops) { o.x -= (o.pass ? 170 : 130) * dt; if (!o.pass && !qte && o.x < cartX + 240) startQte(); }
        cops = cops.filter(o => o.x > -140);
        if (qte) { qte.t += dt; if (qte.t >= qte.T) { qte = null; cops.forEach(o => o.pass = true); waitT = 1.8; c.hurt(1, '머뭇거리다 의심을 샀소!'); hud(); } }
      }
    },
    draw(g) {
      if (act === 1) {
        cover(g, c.bg, 1, 0, 0, 1.03); g.fillStyle = 'rgba(8,10,24,.22)'; g.fillRect(0, 0, W, H);
        const lit = st === 'watch' ? 1 : st === 'turn' ? 0.5 + 0.5 * Math.sin(S.t * 20) : 0.15;
        glowCircle(g, 840, 200, 200, `rgba(255,200,110,${0.35 * lit})`);
        spr(g, img.lantern, 905, 150 + Math.sin(S.t * 2) * 3, 70, { glow: 'rgba(255,190,90,.9)' });
        const px = 790, py = 432, sh = st === 'turn' ? Math.sin(S.t * 40) * 3 : 0;
        spr(g, img[st === 'watch' ? 'police_f' : 'police_b'], px + sh, py, 300, { ay: 1 });
        if (st === 'turn') txt(g, '?', px + 60, py - 300, 54, '#ffe27a');
        if (st === 'watch') { g.save(); g.fillStyle = 'rgba(255,236,160,.12)'; g.beginPath(); g.moveTo(px - 30, py - 250); g.lineTo(120, 540); g.lineTo(640, 540); g.closePath(); g.fill(); g.restore(); txt(g, '!', px + 60, py - 300, 60, '#ff6a5a'); }
        spr(g, img.press, 340, 440, 260, { ay: 1, rot: hold && !caught ? Math.sin(wheel * 2) * 0.012 : 0 });
        const pile = Math.floor(prog / 9); for (let i = 0; i < pile; i++) spr(g, img.papers, 560, 470 - i * 8, 60, { ay: 1, w: 116 });
        for (const p of sheets) { g.save(); g.globalAlpha = 1 - p.t / 0.7; g.translate(p.x, p.y); g.rotate(p.t * 7); g.fillStyle = '#f6f1e2'; g.fillRect(-15, -10, 30, 20); g.fillStyle = 'rgba(30,20,10,.5)'; for (let l = 0; l < 4; l++) g.fillRect(-11, -6 + l * 4, 22, 1.2); g.restore(); }
        if (beat > 0) { g.save(); g.globalAlpha = beat * 0.22; g.fillStyle = '#ff2020'; g.fillRect(0, 0, W, H); g.restore(); }
        bar(g, 140, 64, 480, 22, prog / 100, '#e8c04a');
        g.save(); g.globalAlpha = caught ? 0.4 : 1; glowCircle(g, BTN.x, BTN.y, 90, hold ? 'rgba(255,120,80,.5)' : 'rgba(255,90,60,.25)');
        g.fillStyle = hold ? '#b52a20' : '#e0503c'; g.beginPath(); g.arc(BTN.x, BTN.y, BTN.r * (hold ? 0.92 : 1), 0, TAU); g.fill(); g.lineWidth = 6; g.strokeStyle = '#ffe3a0'; g.stroke(); txt(g, '인쇄', BTN.x, BTN.y, 30, '#fff8e4'); g.restore();
      } else {
        const im = img.sd7s || c.bg;
        if (im) { const w = im.width * H / im.height, n = Math.floor(scroll / w), x0 = -(scroll % w); for (let k = 0; k < 3; k++) { g.save(); g.translate(x0 + k * w, 0); if ((n + k) % 2) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(im, 0, 0, w, H); g.restore(); } }
        g.fillStyle = 'rgba(6,10,28,.25)'; g.fillRect(0, 0, W, H);
        spr(g, img.handcart, cartX, 490 + Math.abs(Math.sin(S.t * 8)) * 3, 150, { ay: 1, flip: true });
        for (const o of cops) { glowCircle(g, o.x - 50, 330, 150, 'rgba(255,200,110,.3)'); spr(g, img.police_lamp, o.x, 500, 250, { ay: 1 }); }
        if (qte) {
          g.fillStyle = 'rgba(6,8,20,.55)'; g.fillRect(0, 0, W, H);
          txt(g, '수레에 든 게 뭐라고 할까요?', W / 2, 190, 34, '#ffe7b0');
          bar(g, W / 2 - 200, 222, 400, 16, 1 - qte.t / qte.T, '#ff9a5a');
          qte.opts.forEach((o, i) => { panel(g, o.x - 80, o.y - 84, 160, 176, 0.94); spr(g, img[o.k], o.x, o.y - 12, 100); txt(g, o.lb, o.x, o.y + 62, 24, '#fff8e4', 'center', null); txt(g, `${i + 1}`, o.x - 62, o.y - 66, 18, '#e3c27a', 'center', null); });
        }
      }
    },
  };
}

// =============================================================
//  8. 톤즈 브라스 밴드 — 4줄 리듬 · ‘흥’ 게이지 · 아이들이 박자에 맞춰 들썩
// =============================================================
// 「환희의 송가」(베토벤, 저작권 없는 곡)
const ODE = [330, 330, 349, 392, 392, 349, 330, 294, 262, 262, 294, 330, 330, 294, 294, 330, 330, 349, 392, 392, 349, 330, 294, 262, 262, 294, 330, 294, 262, 262];
function gRhythm(c) {
  const { img, L } = c, S = c.S, BPM = 96, SPB = 60 / BPM, FALL = 1.7, HITY = 430, LX = [300, 420, 540, 660], LW = 108;
  const INST = ['trumpet', 'drum', 'clarinet', 'tuba'], KIND = ['brass', 'drum', 'reed', 'brass'], COL = ['#ffcf4a', '#ff7a5a', '#7ad0ff', '#c98aff'];
  const notes = []; let t0 = 0;
  [...ODE, ...ODE].forEach((f, i) => {
    const beat = 2 + i + (i >= ODE.length ? 2 : 0), two = i >= ODE.length, lane = i % 8 === 7 ? 1 : (f >= 330 ? 0 : 2);
    notes.push({ t: beat * SPB, lane, f });
    if (i % 4 === 0) notes.push({ t: (beat + 0.5) * SPB, lane: 3, f: f / 4 });   // 박 사이에만 (마우스로도 다 칠 수 있게)
    if (i % 4 === 2 && (i > 8 || two)) notes.push({ t: (beat + 0.5) * SPB, lane: 1, f: 0 });
  });
  notes.sort((a, b) => a.t - b.t);
  const total = notes.length, END = notes[notes.length - 1].t + 2;
  let perfect = 0, good = 0, miss = 0, press = [0, 0, 0, 0], judge = null, fun = 0, lastBeat = -1, bounce = 0, half = false, lastP = false, party = false;
  const acc = () => (perfect + good * 0.7) / Math.max(1, perfect + good + miss);
  const hud = () => c.chips([{ lb: '정확도', v: `${Math.round(acc() * 100)}%` }, { lb: '음표', v: `${perfect + good + miss} / ${total}` }, { lb: '점수', v: S.score.toLocaleString() }]);
  const hit = lane => {
    press[lane] = 0.15; const now = S.t - t0;
    let best = null, bd = 9; for (const n of notes) if (!n.done && n.lane === lane) { const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } }
    if (best && bd < 0.17) {
      best.done = true; const pf = bd < 0.08; if (pf) perfect++; else good++;
      c.hit(pf ? 100 : 60); judge = { t: pf ? '정확!' : '좋아요', c: pf ? '#ffe27a' : '#9fe870', a: 0.5 }; fun = Math.min(1, fun + (pf ? 0.05 : 0.03));
      note(best.f || 200, KIND[lane]); c.burst(LX[lane], HITY, COL[lane], pf ? 14 : 8); c.ring(LX[lane], HITY, pf ? 56 : 44, COL[lane]);
    } else note(lane === 1 ? 200 : [392, 0, 294, 98][lane], KIND[lane], 0.35);
    hud();
  };
  const laneAt = x => LX.findIndex(lx => Math.abs(lx - x) < LW / 2);
  return {
    comboX: W - 86, comboY: 150, sayAt: 'side',
    start() { t0 = S.t; hud(); },
    stars: () => { const a = acc(); return a >= 0.95 ? 3 : a >= 0.85 ? 2 : 1; },
    down(x) { const l = laneAt(x); if (l >= 0) hit(l); },
    key(k, d) { if (!d) return; const m = { d: 0, f: 1, j: 2, k: 3, '1': 0, '2': 1, '3': 2, '4': 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 }[k]; if (m === undefined) return; hit(m); return true; },
    bot() { const now = S.t - t0; for (const n of notes) if (!n.done && Math.abs(n.t - now) < 0.03) hit(n.lane); },
    update(dt, over) {
      const now = S.t - t0;
      const bt = Math.floor(now / SPB); if (bt !== lastBeat && now > 0) { lastBeat = bt; bounce = 1; if (!over) note(90, 'drum', 0.18); }
      bounce = Math.max(0, bounce - dt * 4);
      if (over) return;
      for (const n of notes) if (!n.done && now - n.t > 0.2) { n.done = true; miss++; c.miss(); fun = Math.max(0, fun - 0.06); judge = { t: '놓침', c: '#ff8a7a', a: 0.4 }; hud(); }
      press = press.map(p => Math.max(0, p - dt)); if (judge) { judge.a -= dt; if (judge.a <= 0) judge = null; }
      if (!half && now > ODE.length * SPB + 2) { half = true; c.say(L.half); }
      if (!lastP && now > END - 9) { lastP = true; c.say(L.last); }
      if (fun >= 1 && !party) { party = true; c.banner('톤즈가 들썩여요!', '', 'gold', 1300); sfx('cheer'); }
      if (now >= END) { const a = acc(); if (a >= 0.7) c.end(true, `정확도 ${Math.round(a * 100)}%`); else c.end(false, `정확도 ${Math.round(a * 100)}% · 70%가 필요해요`); }
    },
    draw(g) {
      cover(g, c.bg, 1, 0, Math.sin(S.t * 2) * 2, 1.04); g.fillStyle = 'rgba(14,8,20,.38)'; g.fillRect(0, 0, W, H);
      const now = S.t - t0;
      if (fun > 0.5) for (let i = 0; i < 3; i++) { const a = Math.sin(S.t * 1.5 + i * 2) * 0.5; g.save(); g.globalAlpha = (fun - 0.5) * 0.5; g.translate(200 + i * 280, -20); g.rotate(a); const gr = g.createLinearGradient(0, 0, 0, 500); gr.addColorStop(0, ['#ffd24a', '#7ad0ff', '#ff7ab0'][i]); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.lineTo(90, 520); g.lineTo(-90, 520); g.closePath(); g.fill(); g.restore(); }
      const bb = Math.abs(Math.sin(bounce * Math.PI)) * 10 * (0.6 + fun);
      spr(g, img.kid_trumpet, 120, H - 6 - bb, 230, { ay: 1 }); spr(g, img.kid_drum, W - 205, H - 6 - bb * 0.8, 210, { ay: 1 }); spr(g, img.kid_tuba, W - 80, H - 6 - bb, 220, { ay: 1 });
      for (let l = 0; l < 4; l++) { g.fillStyle = press[l] ? 'rgba(255,230,150,.3)' : 'rgba(20,14,30,.58)'; rrect(g, LX[l] - LW / 2 + 4, 0, LW - 8, H, 12); g.fill(); }
      g.save(); g.shadowColor = '#ffd24a'; g.shadowBlur = 16; g.fillStyle = 'rgba(255,214,90,.95)'; g.fillRect(LX[0] - LW / 2, HITY - 3, LX[3] - LX[0] + LW, 6); g.restore();
      for (const n of notes) {
        if (n.done) continue; const y = HITY - (n.t - now) / FALL * (HITY + 40); if (y < -60) continue;
        glowCircle(g, LX[n.lane], y, 46, COL[n.lane] + '88');
        g.fillStyle = COL[n.lane]; g.beginPath(); g.arc(LX[n.lane], y, 30, 0, TAU); g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff8e4'; g.stroke(); spr(g, img[INST[n.lane]], LX[n.lane], y, 40);
      }
      for (let l = 0; l < 4; l++) spr(g, img[INST[l]], LX[l], HITY + 58, 78, { sx: press[l] ? 1.15 : 1, sy: press[l] ? 1.15 : 1 });
      if (judge) txt(g, judge.t, W / 2, HITY - 120, 44, judge.c);
      panel(g, 14, 58, 206, 40, 0.75); txt(g, '흥', 36, 78, 20, '#ffe7b0', 'center', null); bar(g, 56, 68, 150, 20, fun, '#ff8ac8');
    },
  };
}

// =============================================================
//  9. 누리호 발사 — 카운트다운 · 하늘이 우주로 바뀌어요 · 바람 속 균형 잡기 · 단 분리 타이밍 4번
// =============================================================
function gLaunch(c) {
  const { img, L } = c, S = c.S;
  const SEPS = ['1단 분리', '페어링 분리', '2단 분리', '위성 분리'];
  let phase = 'count', cd = 4, alt = 0, vel = 0, balT = 4.5, sep = 0, tilt = 0, tv = 0, needle = 0, nv = 1, push = 0, hold = 0, parts = { s1: true, s2: true, fair: true }, flying = [], sat = 0, clouds = [], gustT = 2;
  const zone = () => ({ w: [150, 125, 105, 85][sep], p: [34, 28, 24, 20][sep] });
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: '고도', v: `${Math.floor(alt)} km` }, { lb: '다음', v: SEPS[sep] || '궤도 진입' }, { lb: '점수', v: S.score.toLocaleString() }]);
  const GX = W / 2 - 230, GW = 460, GY = H - 70, RX = W / 2, RY = 262;
  const press = () => {
    if (phase !== 'sep') return;
    const d = Math.abs(needle * GW - GW / 2), z = zone();
    if (d <= z.w / 2) {
      const pf = d <= z.p / 2; c.hit(pf ? 300 : 150, RX, RY - 170, pf ? '완벽!' : '성공!'); sfx('bigboom'); c.flash('rgba(255,240,200,.6)', 1); c.shake(10, 400); c.stop(80);
      const k = ['s1', 'fair', 's2', 'sat'][sep];
      if (k === 's1') { parts.s1 = false; flying.push({ n: 'nuri1', t: 0 }); } if (k === 'fair') { parts.fair = false; flying.push({ n: 'fairL', t: 0 }, { n: 'fairR', t: 0 }); } if (k === 's2') { parts.s2 = false; flying.push({ n: 'nuri2', t: 0 }); } if (k === 'sat') sat = 0.01;
      c.say(L.good, 1300); sep++; hud();
      if (sep >= SEPS.length) { phase = 'done'; c.banner('궤도 진입!', '', 'gold', 1800); setTimeout(() => !S.over && c.end(true, '누리호가 위성을 궤도에 올렸어요!'), 1400); }
      else { phase = 'bal'; balT = 3.5; if (sep === 2) c.say(L.half); if (sep === 3) c.say(L.last); }
    } else { c.hurt(1, '타이밍이 어긋났어요!'); hud(); }
  };
  return {
    start() { hud(); },
    stars: () => 3 - S.lost,
    down(x) { if (phase === 'sep') press(); else hold = x < W / 2 ? -1 : 1; }, up() { hold = 0; },
    key(k, d) { if (k === ' ' || k === 'Enter') { if (d) press(); return true; } if (k === 'ArrowLeft') { hold = d ? -1 : 0; return true; } if (k === 'ArrowRight') { hold = d ? 1 : 0; return true; } },
    bot() { if (phase === 'bal') hold = tilt > 2 ? 1 : tilt < -2 ? -1 : 0; else if (phase === 'sep' && Math.abs(needle * GW - GW / 2) < zone().p / 2 - 2) press(); },
    update(dt, over) {
      for (const f of flying) f.t += dt; if (sat) sat = Math.min(1, sat + dt * 0.8);
      for (const k of clouds) k.y += k.v * dt; clouds = clouds.filter(k => k.y < H + 200);
      if (over) return;
      if (phase === 'count') {
        const before = Math.ceil(cd); cd -= dt; if (Math.ceil(cd) !== before && cd > 0) sfx('tick');
        if (Math.random() < dt * 20) c.fx.smoke(RX + rnd(-80, 80), RY + 200, 2, 1.8, 'rgba(240,240,245,.7)');
        if (cd <= 0) { phase = 'bal'; sfx('bigboom'); c.shake(14, 1200); c.banner('발사!', '', 'gold', 1000); }
        return;
      }
      if (phase !== 'done') { vel = Math.min(8, vel + dt * 1.4); alt += vel * dt * 2; }
      if (alt < 60 && Math.random() < dt * 2 && clouds.length < 6) clouds.push({ x: rnd(0, W), y: -120, s: rnd(0.6, 1.3), v: rnd(220, 320) });
      if (phase === 'bal') {
        gustT -= dt; if (gustT <= 0) { gustT = rnd(1.2, 2.2); push = pick([-1, 1]) * rnd(0.6, 1.3); c.wx.wind = push * 120; }
        tv += (push * 1.0 - hold * 2.3 - tilt * 0.4) * dt; tv *= 0.97; tilt += tv * dt * 36;
        if (Math.abs(tilt) > 28) { tilt = 0; tv = 0; push = 0; c.hurt(1, '균형을 잃었어요!'); hud(); }
        balT -= dt; if (balT <= 0) { phase = 'sep'; needle = 0; nv = 1; sfx('alarm'); }
      } else if (phase === 'sep') { tilt *= 0.95; const sp = 0.85 + sep * 0.22; needle += nv * sp * dt; if (needle > 1) { needle = 1; nv = -1; } if (needle < 0) { needle = 0; nv = 1; } }
      if (phase !== 'done' && Math.random() < dt * 30) c.fx.smoke(RX + rnd(-10, 10), RY + 200, 1, 0.9, 'rgba(255,240,220,.55)');
      if (Math.floor(S.t * 4) !== Math.floor((S.t - dt) * 4)) hud();
    },
    draw(g) {
      const k1 = clamp(alt / 40, 0, 1), k2 = clamp((alt - 50) / 70, 0, 1);
      cover(g, img.sd9p || img.sd9a, 1, 0, alt * 6); if (k1 > 0) cover(g, img.sd9b, k1 * (1 - k2)); if (k2 > 0) cover(g, c.bg, k2, 0, (1 - k2) * 80);
      for (const k of clouds) spr(g, img.cloud, k.x, k.y, 140 * k.s, { a: 0.85 });
      const RW = 70, h3 = img.nuri3 ? img.nuri3.height * RW / img.nuri3.width : 150, h2 = img.nuri2 ? img.nuri2.height * RW / img.nuri2.width : 120, h1 = img.nuri1 ? img.nuri1.height * RW / img.nuri1.width : 220;
      const sc = Math.min(1, 380 / (h1 + h2 + h3)), top = -(h3 + (parts.s2 ? h2 : 0) + (parts.s1 ? h1 : 0)) / 2;
      // 위성 (마지막)
      if (sat) { g.save(); g.translate(RX, RY - 40 - sat * 60); glowCircle(g, 0, 0, 140, 'rgba(160,220,255,.35)'); spr(g, img.satellite, 0, 0, 120 + sat * 60, { rot: sat * 0.5, sx: 0.4 + 0.6 * sat }); g.restore(); }
      g.save(); g.translate(RX, RY + (phase === 'bal' ? Math.sin(S.t * 30) : 0)); g.rotate(tilt * Math.PI / 180); g.scale(sc, sc);
      let y = top;
      if (!sat && img.nuri3) { if (parts.fair) g.drawImage(img.nuri3, -RW / 2, y, RW, h3); else { const sh = img.nuri3.height * 0.32; g.drawImage(img.nuri3, 0, sh, img.nuri3.width, img.nuri3.height - sh, -RW / 2, y + h3 * 0.32, RW, h3 * 0.68); spr(g, img.satellite, 0, y + h3 * 0.2, 44); } }
      y += h3; if (parts.s2 && img.nuri2) { g.drawImage(img.nuri2, -RW / 2, y, RW, h2); y += h2; }
      if (parts.s1 && img.nuri1) { g.drawImage(img.nuri1, -RW / 2, y, RW, h1); y += h1; }
      if (!sat && phase !== 'count') { const fl = 50 + rnd(0, 40); const gr = g.createLinearGradient(0, y, 0, y + fl * 2); gr.addColorStop(0, 'rgba(255,255,220,.98)'); gr.addColorStop(0.35, 'rgba(255,170,50,.85)'); gr.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(-RW * 0.38, y); g.lineTo(RW * 0.38, y); g.lineTo(0, y + fl * 2); g.closePath(); g.fill(); glowCircle(g, 0, y + 20, 90, 'rgba(255,180,80,.5)'); }
      for (const f of flying) {
        const t = f.t, a = Math.max(0, 1 - t / 1.8);
        if (f.n === 'fairL' || f.n === 'fairR') { if (!img.nuri3) continue; const sd = f.n === 'fairL' ? -1 : 1, sh = img.nuri3.height * 0.32, sw = img.nuri3.width / 2; g.save(); g.globalAlpha = a; g.translate(sd * (10 + t * 110), top + t * 80); g.rotate(sd * t * 1.4); g.drawImage(img.nuri3, sd < 0 ? 0 : sw, 0, sw, sh, sd < 0 ? -RW / 2 : 0, 0, RW / 2, h3 * 0.32); g.restore(); }
        else { const im = img[f.n], hh = f.n === 'nuri1' ? h1 : h2; g.save(); g.globalAlpha = a; g.translate(t * 20, (f.n === 'nuri1' ? 200 : 120) + t * t * 180); g.rotate(t * 0.6); if (im) g.drawImage(im, -RW / 2, 0, RW, hh); g.restore(); }
      }
      g.restore();
      if (phase === 'count') { txt(g, `${Math.max(1, Math.ceil(cd))}`, RX + 180, 170, 90, '#fff3b0'); spr(g, img.smoke, RX - 230, RY + 250, 220, { a: 0.65 }); spr(g, img.smoke, RX + 230, RY + 250, 220, { a: 0.65, flip: true }); }
      panel(g, 14, H - 94, 186, 80, 0.74); txt(g, `고도 ${Math.floor(alt)} km`, 30, H - 72, 20, '#cfe6ff', 'left', null); txt(g, `속도 ${(vel * 0.95).toFixed(1)} km/s`, 30, H - 38, 20, '#cfe6ff', 'left', null);
      if (phase === 'sep') {
        const z = zone(); panel(g, GX - 10, GY - 26, GW + 20, 52, 0.86);
        g.fillStyle = '#3f9a4a'; g.fillRect(GX + GW / 2 - z.w / 2, GY - 14, z.w, 28); g.fillStyle = '#ffd84a'; g.fillRect(GX + GW / 2 - z.p / 2, GY - 14, z.p, 28);
        g.save(); g.shadowColor = '#fff'; g.shadowBlur = 10; g.fillStyle = '#fff'; g.fillRect(GX + needle * GW - 3, GY - 22, 6, 44); g.restore();
        txt(g, `${SEPS[sep]}!`, W / 2, GY - 56, 34, '#ffe27a');
      } else if (phase === 'bal') {
        txt(g, '균형 잡기', W / 2, H - 58, 26, '#cfe6ff');
        bar(g, W / 2 - 160, H - 36, 320, 16, 0); g.fillStyle = Math.abs(tilt) > 18 ? '#ff6a5a' : '#7ad0ff'; g.fillRect(W / 2 + clamp(tilt, -28, 28) / 28 * 150 - 6, H - 40, 12, 24);
        txt(g, '◀', 60, H / 2, 56, hold < 0 ? '#ffe27a' : 'rgba(255,255,255,.4)'); txt(g, '▶', W - 60, H / 2, 56, hold > 0 ? '#ffe27a' : 'rgba(255,255,255,.4)');
        if (Math.abs(push) > 0.3) txt(g, push > 0 ? '바람 →' : '← 바람', W / 2 + push * 120, 150, 22, '#bfe8ff');
      }
    },
  };
}

// =============================================================
//  10. 은하에서 온 답장 — 점이 몇 개씩 한 줄인지(약수) 골라 그림 찾기 · 마지막은 큰 신호
// =============================================================
const PICS = [
  { name: '하트', w: 5, rows: ['.#.#.', '#####', '.###.', '..#..'], opts: [2, 4, 5, 10] },
  { name: '로켓', w: 5, rows: ['..#..', '.###.', '.###.', '.###.', '#####', '#.#.#'], opts: [3, 5, 6, 10] },
  { name: '외계인', w: 7, rows: ['..#.#..', '.#####.', '##.#.##', '#######', '.#...#.'], opts: [5, 6, 7, 9] },
  { name: '별', w: 7, rows: ['...#...', '..###..', '#######', '.#####.', '.##.##.', '##...##'], opts: [6, 7, 8, 14] },
  { name: '비행접시', w: 8, rows: ['...##...', '..####..', '########', '#.#..#.#', '########', '.#....#.'], opts: [6, 8, 12, 16] },
  { name: '외계인 친구', w: 9, rows: ['..#####..', '.#######.', '##.###.##', '#########', '##.....##', '.##...##.', '..#####..'], opts: [7, 9, 10, 21] },
  { name: '지구', w: 11, rows: ['...#####...', '.##.##.###.', '#.###....##', '#..##..#..#', '##...###..#', '.###..##.#.', '...#####...'], opts: [7, 11, 9, 12] },
];
function gDecode(c) {
  const { img, L } = c, S = c.S; let round = 0, solvedN = 0, pick2 = null, anim = 0, solved = false, wrong = null, opts = [], feed = 0, alienT = 0, eq = '';
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: '푼 신호', v: `${solvedN} / ${PICS.length}` }, { lb: '점수', v: S.score.toLocaleString() }]);
  const bits = () => PICS[round].rows.join('').split('').map(ch => ch === '#');
  const setRound = () => {
    pick2 = null; anim = 0; solved = false; wrong = null; feed = 0; eq = ''; const o = [...new Set(PICS[round].opts)];
    opts = o.sort(() => Math.random() - 0.5).map((v, i) => ({ v, x: W / 2 + (i - (o.length - 1) / 2) * 170, y: H - 52 })); hud();
    if (round === 3) c.say(L.half); if (round === PICS.length - 1) { c.say(L.last); c.banner('마지막 큰 신호!', '', 'blue', 1200); }
  };
  return {
    comboY: 250,
    start() { setRound(); },
    stars: () => 3 - S.lost,
    down(x, y) {
      if (solved || feed < 1 || (anim > 0 && anim < 1)) return;
      const o = opts.find(q => Math.abs(q.x - x) < 74 && Math.abs(q.y - y) < 32); if (!o) return;
      const p = PICS[round], n = bits().length; pick2 = o.v; anim = 0.001; wrong = null; sfx('whoosh');
      if (o.v === p.w) { solved = true; eq = `${n} = ${p.w} × ${n / p.w}`; setTimeout(() => { if (S.over) return; sfx('correct'); c.hit(200, W / 2 - 40, 150, p.name); c.burst(W / 2, 260, '#ffe27a', 24); alienT = 1.6; solvedN = round + 1; hud(); if (solvedN >= PICS.length) c.end(true, '외계 친구와 인사를 나눴어요!'); else setTimeout(() => { if (S.over) return; round++; setRound(); }, 1500); }, 750); }
      else { wrong = o.v; setTimeout(() => { if (S.over) return; c.hurt(1, n % o.v ? `${n}은 ${o.v}로 나누어떨어지지 않아요` : '줄은 맞는데 그림이 안 보여요'); hud(); }, 650); }
    },
    bot() { if (solved || pick2 || feed < 1) return; const o = opts.find(q => q.v === PICS[round].w); this.down(o.x, o.y); },
    update(dt) { if (feed < 1) { feed = Math.min(1, feed + dt * 0.9); if (Math.random() < dt * 12) note(880 + rnd(-40, 40), 'reed', 0.12); } if (anim > 0 && anim < 1) anim = Math.min(1, anim + dt * 1.8); alienT = Math.max(0, alienT - dt); },
    draw(g) {
      cover(g, c.bg, 1, 0, 0, 1.03); g.fillStyle = 'rgba(8,4,20,.42)'; g.fillRect(0, 0, W, H);
      spr(g, img.crystal, W - 80, 122, 100, { rot: Math.sin(S.t * 1.5) * 0.08, glow: 'rgba(200,140,255,.9)' });
      if (round >= PICS.length) return;
      const b = bits(), n = b.length, shown = Math.floor(n * feed);
      txt(g, `신호 점 ${n}개`, W / 2 + 180, 80, 28, '#e8d8ff');
      const cw = pick2 || n, rows = Math.ceil(n / cw), cell = Math.min(36, 270 / Math.max(rows, 1), 600 / cw), ox = W / 2 - cw * cell / 2, oy = 150 + (270 - rows * cell) / 2;
      const per = Math.ceil(n / 3), cc = Math.min(22, 860 / per);
      for (let i = 0; i < shown; i++) {
        const rx = W / 2 - per * cc / 2 + (i % per) * cc + cc / 2, ry = 150 + (i / per | 0) * 60 + Math.sin(S.t * 3 + i * 0.4) * 4;
        let x = rx, y = ry, s = cc; if (pick2) { const gx = ox + (i % cw) * cell + cell / 2, gy = oy + (i / cw | 0) * cell + cell / 2; x = lerp(rx, gx, easeOut(anim)); y = lerp(ry, gy, easeOut(anim)); s = lerp(cc, cell, anim); }
        const on = b[i], lit = solved && anim >= 1;
        if (on && lit) glowCircle(g, x, y, s * 0.9, 'rgba(255,220,120,.35)');
        g.fillStyle = on ? (lit ? '#ffe27a' : '#c9a0ff') : 'rgba(120,100,160,.4)'; g.beginPath(); g.arc(x, y, Math.max(3, s * 0.36 * (lit && on ? 1 + 0.1 * Math.sin(S.t * 8 + i) : 1)), 0, TAU); g.fill();
      }
      if (wrong && anim >= 1) { g.save(); g.globalAlpha = 0.25 + 0.1 * Math.random(); g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) g.fillRect(rnd(ox, ox + cw * cell), rnd(oy, oy + rows * cell), rnd(4, 30), 2); g.restore(); }
      if (eq) txt(g, eq, W / 2, H - 106, 30, '#ffe27a');
      if (alienT > 0) { const k = Math.min(1, (1.6 - alienT) / 0.3); spr(g, img.alien, W - 120, H - 90 + (1 - easeBack(k)) * 160, 200, { ay: 1, rot: Math.sin(S.t * 6) * 0.08 }); panel(g, W - 300, H - 290, 140, 44, 0.9); txt(g, '안녕!', W - 230, H - 268, 22, '#fff8e4', 'center', null); }
      for (const o of opts) {
        const bad = wrong === o.v, cur = pick2 === o.v; g.save(); g.globalAlpha = feed < 1 ? 0.4 : 1;
        rrect(g, o.x - 74, o.y - 30, 148, 60, 16); g.fillStyle = bad ? 'rgba(160,40,40,.92)' : cur && solved ? 'rgba(60,140,70,.95)' : 'rgba(40,24,70,.92)'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#d8b8ff'; g.stroke();
        txt(g, `${o.v}개씩`, o.x, o.y + 2, 28, '#fff8e4', 'center', null); g.restore();
      }
    },
  };
}

const GAMES = { catch: gCatch, target: gTarget, stack: gStack, spot: gSpot, simon: gSimon, dodge: gDodge, stealth: gStealth, rhythm: gRhythm, launch: gLaunch, decode: gDecode };
export const SIDE_GAMES = Object.keys(GAMES);
