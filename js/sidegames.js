// =============================================================
//  v2.7.1 외전 미니게임 10종 — 캔버스 960×540
//   공통 틀: 점수·연속(콤보)·피버 · 별 3개 평가 · 인물 반응 말풍선 · 시대 배경음악 · 화면 흔들림·멈춤·번쩍임
//            시작 카드 → 3·2·1 → 게임 → 결과 카드(별·점수·최고 기록) → 계속 / 다시 하기
//   그림은 모두 img/side/ (제미나이) · 없으면 그 자리만 비워요
//   runSideGame(sd, { heroImg, coach, best, auto }) → Promise<{ win, score, stars, quit }>
// =============================================================
import { sfx, note, preloadSfx, music, soundOn } from './audio.js?v=202612201400';
import { imageSrc } from './images.js?v=202612201400';
import * as J from './juice.js?v=202612201400';
import { FX, vignette } from './fx.js?v=202612201400';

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
  // 단계: { game, v, name, goal, i, n } — v는 VARIANTS 이름 (그림·수치 바꿔 끼우기)
  const st = opt.stage || { game: sd.game, name: sd.name, goal: sd.goal, i: 0, n: 1 };
  const kind = st.game, V = (st.v && VARIANTS[st.v]) || {}, bgKey = V.bg || `${sd.id}g`;
  const names = [...new Set([...(V.assets || ASSETS[kind] || []), bgKey])];
  const img = {}; await Promise.all(names.map(async n => { img[n] = await loadImg(imageSrc('side', n)); }));
  if (V.cards) await Promise.all(V.cards.map(async cd => { img['card:' + cd.id] = await loadImg(imageSrc(cd.f || 'side', cd.id)); }));
  img.coach = await loadImg(opt.coach || imageSrc('heroes', sd.hero)); img.sejong = kind === 'simon' ? await loadImg(imageSrc('heroes', 'h_sejong')) : null;
  preloadSfx();
  const root = document.createElement('div'); root.className = 'war sg'; root.id = 'sg'; root.dataset.game = kind;
  root.innerHTML = `<div class="war-top has-ctl"><div class="sg-chips" id="sgChips"></div><span style="flex:1"></span><span class="dl-title sg-title">외전 ${sd.era} · ${esc(st.name)}${st.n > 1 ? ` · ${st.i + 1}/${st.n}단계` : ''}</span></div>
    <div class="war-stage"><canvas id="sgCv" width="${W}" height="${H}"></canvas></div>
    <div class="mx-ctl"><button class="mx-btn" id="sgQuit" title="나가기"><img src="${ui('ic_door')}" alt="나가기"></button></div>`;
  document.body.appendChild(root);
  const cv = root.querySelector('#sgCv'), g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
  const fit = () => { const st = cv.parentElement, w = st.clientWidth - 8, h = st.clientHeight - 8, k = Math.min(w / W, h / H); cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; };
  window.addEventListener('resize', fit); fit(); requestAnimationFrame(fit);
  const bgm = soundOn() && !opt.auto ? music(imageSrc('audio', `era${sd.era}`), 0.28) : null;
  const L = V.lines || LINES[kind] || LINES.catch;
  let fx, wx, S, game, floats = [], say = null, shakeT = 0, shakeA = 0, flashC = '#fff', flashA = 0, stopT = 0, slow = null, chipsKey = '', resolveEnd, raf = 0, last = 0;
  const done = new Promise(r => { resolveEnd = r; });
  const chips = root.querySelector('#sgChips');
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };

  // ---- 게임에 주는 도구 ----
  const c = {
    g, img, sd, L, V,
    get S() { return S; }, get fx() { return fx; }, get wx() { return wx; },
    bg: img[bgKey],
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
    fx = new FX(); wx = new Weather(V.amb || AMB[kind] || 'dust', kind === 'dodge' ? 90 : kind === 'launch' ? 60 : 36);
    S = { t: 0, hearts: 3, maxHearts: 3, lost: 0, score: 0, combo: 0, bestCombo: 0, paused: true, over: false, win: false, ptr: [W / 2, H / 2], keys };
    floats = []; say = null; shakeT = 0; shakeA = 0; flashA = 0; stopT = 0; slow = null; chipsKey = '';
    game = GAMES[kind](c, V); S.maxHearts = S.hearts;
    if (!raf) raf = requestAnimationFrame(loop);
    if (opt.auto) { S.paused = false; game.start?.(); c.say(L.start); return; }
    if (first) await introCard(root, sd, opt, st);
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
      <div class="sg-rbtn">${win ? `<button class="btn9 gray" data-r="again">다시 하기</button><button class="btn9 red" data-r="ok">${esc(opt.next || '계속')} ▶</button>` : '<button class="btn9 gray" data-r="quit">나가기</button><button class="btn9 red" data-r="again">다시 도전 ▶</button>'}</div></div>`;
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
function introCard(root, sd, opt, st) {
  return new Promise(res => {
    const el = document.createElement('div'); el.className = 'hw sg-intro';
    el.innerHTML = `<div class="hw-box sg-ibox">
      <div class="hw-head">${opt.heroImg ? `<img class="sg-face" src="${opt.heroImg}" alt="">` : ''}<div><h2>${esc(st.name)}</h2><p>외전 ${sd.era} · ${st.n > 1 ? `${st.i + 1}단계 / ${st.n}` : esc(sd.years)}</p></div></div>
      <div class="hw-goal"><img class="hw-star" src="${ui('ic_star')}" alt=""><span>${esc(st.goal)}</span></div>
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
function gCatch(c, v = {}) {
  const { img, L } = c, S = c.S, GROUND = H - 34;
  const o = {
    catcher: ['bear', 'bear_happy', 'bear_dizzy'], ch: 176, catchY: 120, good: ['ssuk', 'garlic'], gold: 'garlic_gold', bad: ['meat', 'honey', 'fish'],
    thrower: ['tiger_peek', 'tiger_run'], need: 21, time: 60, unit: '일', label: '버틴 날', goodRate: 0.64, final: 12, speed: 760, penalty: 1, prog: null, note: null,
    goldSay: '황금 마늘이다! 다 끌어당겨!', finalBanner: '호랑이의 마지막 유혹!', winBanner: ['21일을 버텼어요!', '곰이 사람이 되었어요'], winMsg: '곰은 21일 만에 사람이 되었어요', loseMsg: '시간이 다 됐어요',
    ...v,
  };
  const NEED = o.need, TIME = o.time, SPD = o.speed;
  const bear = { x: W / 2, tx: W / 2, vx: 0, mood: 'idle', moodT: 0, dizzy: 0 };
  let items = [], spawnT = 0.5, days = 0, magnet = 0, tiger = null, tigerT = 3, finalOn = false, halfOn = false, won = false, runner = null, pitch = 0;
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: o.label, v: `${days} / ${NEED}` }, { lb: '점수', v: S.score.toLocaleString() }, { lb: '남은 시간', v: Math.max(0, Math.ceil(TIME - S.t)) }]);
  const drop = (n, x, y, vx = 0, vy = 0, gr = 0) => items.push({ n, good: o.good.includes(n) || n === o.gold, gold: n === o.gold, x, y, vx, vy, g: gr, rot: rnd(-1, 1), vr: rnd(-2, 2) });
  const catchIt = it => {
    if (it.good) {
      const d = it.gold ? 2 : 1; days = Math.min(NEED, days + d); bear.mood = 'happy'; bear.moodT = 0.4;
      c.hit(it.gold ? 50 : 10, it.x, it.y - 30, `+${d}${o.unit}`); c.burst(it.x, it.y, it.gold ? '#ffd84a' : '#a8f070', 16);
      if (o.note) note([262, 294, 330, 392, 440, 523, 587, 659][pitch++ % 8], o.note, 0.5); else sfx(it.gold ? 'rare' : 'coin1');
      if (it.gold) { magnet = 3.5; c.say(o.goldSay); c.ring(bear.x, GROUND - o.catchY + 30, 90, 'rgba(255,220,120,.9)'); sfx('rare'); }
      else if (Math.random() < 0.18) c.say(L.good, 1400);
      if (!halfOn && days >= NEED / 2) { halfOn = true; c.say(L.half); }
      if (days >= NEED && !won) { won = true; if (o.thrower) runner = { x: W - 80, t: 0 }; c.banner(o.winBanner[0], o.winBanner[1] || '', 'gold', 1800); c.end(true, o.winMsg); }
    } else {
      bear.dizzy = 0.9; bear.mood = 'dizzy'; bear.moodT = 0.9; c.burst(it.x, it.y, '#ff8a6a', 12);
      if (days > 0 && o.penalty) { const lost = Math.min(days, o.penalty); days -= lost; c.float(bear.x, GROUND - o.catchY - 40, `-${lost}${o.unit}`, '#ffb0a0', 26); }
      c.hurt(1);
    }
    hud();
  };
  return {
    comboY: 100,
    start() { hud(); },
    stars: () => S.lost === 0 && TIME - S.t >= 6 ? 3 : S.lost <= 1 ? 2 : 1,
    down(x) { bear.tx = x; }, move(x, y, e) { if (e.buttons || e.pointerType === 'touch') bear.tx = x; },
    key(k) { if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'a' || k === 'd') return true; },
    bot() {
      // 각 물건이 바구니 높이에 닿을 때의 자리와 시간을 예측해요
      const by = GROUND - o.catchY, land = it => { const a = it.g / 2, b = it.vy, cc = it.y - by; let t; if (a > 1) { const d = b * b - 4 * a * cc; if (d < 0) return null; t = (-b + Math.sqrt(d)) / (2 * a); } else t = b > 0 ? -cc / b : null; if (t === null || t < 0 || t > 1.6) return null; return { x: it.x + it.vx * t, t }; };
      const bad = items.filter(i => !i.good).map(land).filter(Boolean), good = items.filter(i => i.good).map(i => ({ i, l: land(i) })).filter(q => q.l).sort((a, b) => (b.i.gold - a.i.gold) || a.l.t - b.l.t);
      const risk = x => bad.reduce((r, q) => r + (Math.abs(q.x - x) < 115 && q.t < 0.9 ? 1 + (0.9 - q.t) * 3 : 0), 0);
      let best = bear.x, bs = 1e9;
      for (let x = 70; x <= W - 70; x += 15) { let sc = risk(x) * 100 + Math.abs(x - bear.x) * 0.02; const gq = good.find(q => Math.abs(q.l.x - x) < 55 && Math.abs(x - bear.x) / SPD < q.l.t + 0.02); if (gq) sc -= 3 + (gq.i.gold ? 3 : 0); if (sc < bs) { bs = sc; best = x; } }
      bear.tx = best;
    },
    update(dt, over) {
      const K = S.keys; if (K.ArrowLeft || K.a) bear.tx = bear.x - 80; if (K.ArrowRight || K.d) bear.tx = bear.x + 80;
      if (bear.dizzy > 0) { bear.dizzy -= dt; bear.vx = 0; } else { const dx = clamp(bear.tx - bear.x, -SPD * dt, SPD * dt); bear.vx = dt ? dx / dt : 0; bear.x = clamp(bear.x + dx, 70, W - 70); }
      bear.moodT -= dt; if (bear.moodT <= 0) bear.mood = won ? 'happy' : 'idle';
      if (runner) { runner.t += dt; runner.x += 520 * dt; }
      if (!over) {
        const k = S.t / TIME, hard = finalOn ? 1 : 0;
        spawnT -= dt; if (spawnT <= 0) {
          spawnT = rnd(0.6, 0.88) - k * 0.18 - hard * (o.thrower ? 0 : 0.15);
          const good = Math.random() < o.goodRate - hard * (o.thrower ? 0 : 0.05);
          drop(good ? (Math.random() < 0.035 ? o.gold : pick(o.good)) : pick(o.bad), rnd(80, W - 80), -40, rnd(-40, 40), 220 + k * 170 + rnd(0, 70), 0);
        }
        // 던지는 녀석: 오른쪽에서 빼꼼 → 나쁜 것을 던져요
        if (o.thrower) {
          tigerT -= dt;
          if (!tiger && tigerT <= 0) { tiger = { st: 'peek', x: W + 60, y: rnd(225, 310), t: 0, n: finalOn ? 3 : (rnd(1.5, 3) | 0) }; sfx('roar'); }
          if (tiger?.st === 'peek') {
            tiger.t += dt; tiger.x = lerp(W + 60, W - 70, Math.min(1, tiger.t / 0.35));
            if (tiger.t > 0.8) { for (let i = 0; i < tiger.n; i++) { const tx = rnd(100, W - 180), T = rnd(1.0, 1.4), gy = 2 * (GROUND - 60 - tiger.y + 260 * T) / (T * T); drop(pick(o.bad), tiger.x - 60, tiger.y, (tx - tiger.x + 60) / T, -260, gy); } sfx('whoosh'); tiger.st = 'hide'; tiger.t = 0; }
          } else if (tiger?.st === 'hide') { tiger.t += dt; tiger.x = lerp(W - 70, W + 90, Math.min(1, tiger.t / 0.4)); if (tiger.t > 0.4) { tiger = null; tigerT = finalOn ? rnd(1.8, 2.6) : rnd(3, 4.5); } }
        }
        if (!finalOn && days >= o.final) { finalOn = true; c.banner(o.finalBanner, '', 'red'); c.say(L.last); }
        if (S.t >= TIME && !won) c.end(false, o.loseMsg);
      }
      // 떨어지는 것들
      const bx = bear.x, by = GROUND - o.catchY;
      for (const it of items) {
        if (magnet > 0 && it.good && Math.hypot(it.x - bx, it.y - by) < 280) { it.x += (bx - it.x) * dt * 5; it.y += (by - it.y) * dt * 5; }
        it.vy += it.g * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
        if (!it.gone && !over && it.y > by - 30 && it.y < by + 60 && Math.abs(it.x - bx) < (it.good ? 76 : 64) && bear.dizzy <= 0) { it.gone = true; catchIt(it); }
        if (!it.gone && it.y > GROUND - 10) { it.gone = true; c.fx.dust(it.x, GROUND, 4); }
      }
      items = items.filter(it => !it.gone && it.x > -80 && it.x < W + 80);
      magnet = Math.max(0, magnet - dt);
      if (Math.floor(S.t * 4) !== Math.floor((S.t - dt) * 4)) hud();
    },
    draw(g) {
      cover(g, c.bg, 1, Math.sin(S.t * 0.2) * 6, 0, 1.03);
      glowCircle(g, W / 2, 60, 240 + days * 6, `rgba(255,236,170,${0.14 + days / NEED * 0.22})`);
      // 진행 그림 (예: 여윈 말 → 튼튼한 말)
      if (o.prog) { const k = days / NEED; spr(g, img[o.prog[0]], W - 130, GROUND + 6, 190, { ay: 1, a: 1 - k }); spr(g, img[o.prog[1]], W - 130, GROUND + 6, 190 + k * 20, { ay: 1, a: k }); }
      if (magnet > 0) glowCircle(g, bear.x, GROUND - o.catchY + 10, 190, `rgba(255,214,90,${0.25 + 0.15 * Math.sin(S.t * 12)})`);
      for (const it of items) spr(g, img[it.n], it.x, it.y, it.gold ? 64 : it.good ? 60 : 58, { rot: it.rot * 0.4, glow: it.gold ? '#ffd84a' : it.good ? null : 'rgba(255,90,60,.7)', blur: 14 });
      // 받는 인물
      const [i0, i1, i2] = o.catcher, b = img[bear.mood === 'happy' && i1 ? i1 : bear.mood === 'dizzy' && i2 ? i2 : i0] || img[i0];
      const sq = 1 + Math.sin(S.t * 9) * 0.02 + (bear.mood === 'happy' ? 0.05 : 0), tilt = clamp(bear.vx / 3000, -0.12, 0.12) + (bear.dizzy > 0 && !i2 ? Math.sin(S.t * 30) * 0.08 : 0);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(bear.x, GROUND + 4, 78, 14, 0, 0, TAU); g.fill();
      spr(g, b, bear.x, GROUND + 8, o.ch * (bear.mood === 'happy' ? 1.08 : 1), { ay: 1, sy: sq, sx: 2 - sq, rot: tilt });
      if (bear.dizzy > 0) for (let i = 0; i < 3; i++) { const a = S.t * 6 + i * TAU / 3; txt(g, '★', bear.x + Math.cos(a) * 46, GROUND - o.ch + 8 + Math.sin(a) * 12, 22, '#ffe27a'); }
      if (tiger) { spr(g, img[o.thrower[0]], tiger.x, tiger.y, 170, { ax: 0.35, rot: Math.sin(S.t * 8) * 0.04 }); if (tiger.st === 'peek' && tiger.t > 0.4) txt(g, '!', tiger.x - 80, tiger.y - 80, 40, '#ff6a5a'); }
      if (runner && o.thrower) spr(g, img[o.thrower[1]], runner.x, GROUND, 150, { ay: 1 });
      // 진행 고리
      const k = days / NEED, RX = 62, RY = 196; g.save(); g.lineWidth = 9; g.strokeStyle = 'rgba(10,8,20,.6)'; g.beginPath(); g.arc(RX, RY, 38, 0, TAU); g.stroke();
      g.strokeStyle = '#ffd24a'; g.lineCap = 'round'; g.beginPath(); g.arc(RX, RY, 38, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke(); g.restore();
      txt(g, `${days}${o.unit}`, RX, RY, o.unit.length > 1 ? 20 : 26, '#fff8e4');
    },
  };
}

// =============================================================
//  2. 낙랑 언덕 사냥 대회 — 조준·활쏘기 · 움직이는 과녁·박·말 탄 과녁 · 경쟁자와 순위 다툼
// =============================================================
const RIVALS = [{ n: '귀족 고연', im: 'rival1', end: 36 }, { n: '청년 을두', im: 'rival2', end: 45 }, { n: '장군 명림', im: 'rival3', end: 55 }];
function gTarget(c) {
  const { img, L } = c, S = c.S, TIME = 60, LANES = [190, 290], ORD = { gold: 0, rider: 1, gourd: 2, stand: 3 };
  let pts = 0, tg = [], spawnT = 0.3, arrows = [], cool = 0, wind = 0, windT = 3, lastTen = false, half = false, drawT = 0;
  const riv = RIVALS.map(r => ({ ...r, s: 0 }));
  const aim = { x: W / 2, y: H / 2 };
  const rank = () => 1 + riv.filter(r => r.s >= pts).length;
  const hud = () => c.chips([{ lb: '내 점수', v: pts }, { lb: '순위', v: `${rank()}등` }, { lb: '바람', v: wind === 0 ? '잔잔' : wind < 0 ? '← 서쪽' : '동쪽 →' }, { lb: '남은 시간', v: Math.max(0, Math.ceil(TIME - S.t)) }]);
  const spawn = () => {
    const r = Math.random(), late = S.t > TIME - 10;
    if (r < 0.45) { const dir = Math.random() < 0.5 ? 1 : -1, y = pick(LANES); tg.push({ k: 'stand', x: dir > 0 ? -60 : W + 60, y, v: dir * rnd(120, 200) * (late ? 1.3 : 1), r: 44 }); }
    else if (r < 0.72) tg.push({ k: 'gourd', px: rnd(160, W - 260), py: 40, len: rnd(110, 170), ph: rnd(0, TAU), w: rnd(2.0, 2.8), life: rnd(5, 8), r: 30, x: 0, y: 0 });
    else if (r < 0.92) { const dir = Math.random() < 0.5 ? 1 : -1; tg.push({ k: 'rider', x: dir > 0 ? -140 : W + 140, y: 360, v: dir * rnd(260, 340), r: 32, dir }); }
    else { tg.push({ k: 'gold', x: rnd(220, W - 260), y: H + 40, vx: rnd(-120, 120), vy: -rnd(520, 600), r: 34 }); sfx('chime'); }
  };
  const posOf = t => t.k === 'rider' ? { x: t.x + t.dir * 54, y: t.y - 106 } : { x: t.x, y: t.y };
  const BOW = { x: 230, y: H - 196 };
  const WK = 0.45, live = t => t && !t.gone && !t.scored;
  // 누른 순간 빨간 점(바람만큼 밀린 곳) 아래 있던 과녁에 화살이 따라가 꽂혀요 — 움직이는 과녁을 미리 앞질러 쏠 필요 없음
  const under = (x, y, pad = 4) => { let hit = null, best = 1e9; for (const t of tg) { if (!live(t)) continue; const p = posOf(t), d = Math.hypot(p.x - x, p.y - y); if (d < t.r + pad && d < best) { best = d; hit = t; } } return hit ? { t: hit, d: best } : null; };
  const shoot = (x, y) => {
    if (cool > 0) return; cool = 0.45; drawT = 0.2; sfx('arrow');
    const lx = x + wind * WK, u = under(lx, y), p = u && posOf(u.t);
    arrows.push({ x0: BOW.x, y0: BOW.y, x1: lx, y1: y, t: 0, T: 0.3, tg: u?.t, d: u?.d, off: u ? { x: lx - p.x, y: y - p.y } : null });
  };
  const land = a => {
    let hit = null, best = 1e9, bp = null;
    if (a.tg) { if (!live(a.tg)) { c.fx.dust(a.x1, a.y1, 3, 'rgba(240,230,200,.6)'); return; } hit = a.tg; best = a.d; bp = posOf(hit); }   // 이미 다른 화살이 맞힌 과녁 — 감점 없음
    else { const u = under(a.x1, a.y1); if (u) { hit = u.t; best = u.d; bp = posOf(hit); } }
    if (!hit) { c.miss(); c.fx.dust(a.x1, a.y1, 3, 'rgba(240,230,200,.6)'); if (pts > 0) { pts--; c.float(a.x1, a.y1 - 20, '-1', '#ffb0a0', 24); hud(); } return; }
    if (hit.k === 'rider') hit.scored = true; else hit.gone = 0.4; const center = best < hit.r * 0.38;
    const p = hit.k === 'gold' ? 5 : hit.k === 'rider' ? 3 : hit.k === 'gourd' ? 2 : center ? 2 : 1; pts += p;
    c.hit(p * 10, bp.x, bp.y - 40, hit.k === 'gold' ? '금 과녁!' : center ? '명중!' : '');
    c.burst(bp.x, bp.y, hit.k === 'gold' ? '#ffd84a' : hit.k === 'gourd' ? '#ffe080' : '#fff1c0', hit.k === 'gourd' ? 22 : 14);
    if (hit.k === 'gourd') c.fx.debris(bp.x, bp.y, 10, ['#e8b840', '#c88a20', '#fff0a0'], 240);
    sfx(p >= 3 ? 'kaching' : 'hit'); if (p >= 3) c.stop(60); if (Math.random() < 0.3) c.say(L.good, 1300); hud();
  };
  return {
    comboX: W - 300, comboY: 120,
    dbg: () => ({ tg: tg.map(t => ({ k: t.k, r: t.r, gone: t.gone, scored: t.scored, v: t.v, ...posOf(t) })), wind, aim: { ...aim }, cool, pts }),   // 점검용
    start() { hud(); },
    stars: () => { const top = Math.max(...riv.map(r => r.s)); return pts - top >= 12 ? 3 : pts - top >= 6 ? 2 : 1; },
    move(x, y) { aim.x = x; aim.y = y; },
    down(x, y) { aim.x = x; aim.y = y; shoot(x, y); },
    key(k, d) { if (d && (k === ' ' || k === 'Enter')) { shoot(aim.x, aim.y); return true; } },
    bot() {
      if (cool > 0) return;
      const t = tg.filter(q => !q.gone).map(q => ({ q, p: posOf(q) })).filter(o => !o.q.scored && o.p.x > 60 && o.p.x < W - 60 && o.p.y > 40).sort((a, b) => ORD[a.q.k] - ORD[b.q.k])[0];
      if (!t) return;
      aim.x = t.p.x - wind * WK; aim.y = t.p.y; shoot(aim.x, aim.y);
    },
    update(dt, over) {
      cool = Math.max(0, cool - dt); drawT = Math.max(0, drawT - dt);
      if (!over) {
        spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = (S.t > TIME - 10 ? 0.45 : 0.8) + rnd(0, 0.5); }
        windT -= dt; if (windT <= 0) { windT = rnd(5, 8); wind = S.t < 10 ? 0 : pick([-120, -80, -60, 60, 80, 120]); c.wx.wind = wind * 0.6; hud(); }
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
      for (const a of arrows) { if (a.tg && !a.done && live(a.tg)) { const p = posOf(a.tg); a.x1 = p.x + a.off.x; a.y1 = p.y + a.off.y; } a.t += dt; if (a.t >= a.T && !a.done) { a.done = true; if (!over) land(a); } }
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
      const wx = wind * WK;   // 바람이 불면 화살이 꽂힐 빨간 점이 바람 쪽으로 밀려나요
      if (wx) { g.setLineDash([5, 5]); g.strokeStyle = 'rgba(255,120,90,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(wx, 0); g.stroke(); g.setLineDash([]); }
      g.fillStyle = '#ff5a40'; g.strokeStyle = '#fff6c8'; g.lineWidth = 2; g.beginPath(); g.arc(wx, 0, wx ? 6 : 3, 0, TAU); g.fill(); if (wx) g.stroke(); g.restore();
      // 순위표 (오른쪽)
      const list = [...riv.map(r => ({ n: r.n, s: r.s, im: img[r.im] })), { n: '온달', s: pts, im: c.img.coach, me: true }].sort((a, b) => b.s - a.s || (b.me ? 1 : -1));
      // 순위표 — 과녁이 지나가는 줄(위쪽)을 가리지 않게 오른쪽 아래에 작게
      const RH = 32, PY = H - 4 * RH - 22;
      panel(g, W - 204, PY, 190, 4 * RH + 12, 0.74);
      list.forEach((o, i) => {
        const y = PY + 6 + i * RH; if (o.me) { g.fillStyle = 'rgba(255,214,90,.22)'; rrect(g, W - 199, y, 180, RH - 2, 8); g.fill(); }
        txt(g, `${i + 1}`, W - 185, y + RH / 2, 19, i === 0 ? '#ffd24a' : '#e8d8b8', 'center', null);
        if (o.im) { g.save(); g.beginPath(); g.arc(W - 154, y + RH / 2, 12, 0, TAU); g.clip(); g.drawImage(o.im, W - 166, y + RH / 2 - 12, 24, 24); g.restore(); }
        txt(g, o.n, W - 136, y + RH / 2, 15, o.me ? '#ffe7b0' : '#f4ecd8', 'left', null); txt(g, `${o.s}`, W - 26, y + RH / 2, 18, '#fff8e4', 'right', null);
      });
    },
  };
}

// =============================================================
//  3. 석가탑 쌓기 — 진자처럼 흔들리는 돌 · 놓는 순간의 속도까지 · 연속 ‘딱’이면 장인의 손길
// =============================================================
function gStack(c, v = {}) {
  const { img, L } = c, S = c.S;
  const o = {
    plan: [['pg_base', 300], ['pg_base', 262], ['pg_body', 150], ['pg_roof', 250], ['pg_body', 128], ['pg_roof', 220], ['pg_body', 108], ['pg_roof', 192], ['pg_top', 62, 160]],
    cheer: [['mason', 140, 150], ['mason', W - 140, 140, 1], ['monk', 250, 130]], hook: 'crane_hook', tol: 0.26, halfAt: 2, gustFrom: 2,
    perfectSay: '장인의 손길!', winBanner: '석가탑 완성!', winMsg: '아름다운 석가탑이 세워졌어요', label: '쌓은 돌',
    ...v,
  };
  const PLAN = o.plan;
  const hOf = (n, w, cap = 999) => { const im = img[n]; if (!im) return w * 0.45; return Math.min(im.height * w / im.width, cap); };
  const GRAV = 2400, KV = 0.5;
  let placed = [], idx = 0, cur = null, cam = 0, perfect = 0, streak = 0, falling = [], sway = 0, swayV = 0, gust = 0, gustT = 6, cheer = 0, done = false;
  const topY = () => placed.length ? placed[placed.length - 1].y - placed[placed.length - 1].h : 0;   // 땅이 0, 위쪽이 음수
  const topX = () => placed.length ? placed[placed.length - 1].x : W / 2;
  const extra = () => Math.max(0, (cur?.h || 0) - 140);
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: o.label, v: `${placed.length} / ${PLAN.length}` }, { lb: '딱 맞춤', v: perfect }, { lb: '점수', v: S.score.toLocaleString() }]);
  const pivot = () => ({ x: topX(), y: topY() - 330 - extra() });
  const swing = () => cur.A * Math.sin(cur.om * cur.t) + gust * 0.22;
  const next = () => { const [n, w, cap] = PLAN[idx]; cur = { n, w, h: hOf(n, w, cap), t: rnd(0, 3), A: 0.85 + idx * 0.05, om: 2.0 + idx * 0.2, L: 170, drop: false, x: W / 2, y: 0, vx: 0, vy: 0 };
    if (idx === o.halfAt) c.say(L.half); if (idx === PLAN.length - 1) c.say(L.last); hud(); };
  const release = () => { if (!cur || cur.drop || done) return; const th = swing(), thd = cur.A * cur.om * Math.cos(cur.om * cur.t); cur.drop = true; cur.vx = cur.L * Math.cos(th) * thd * KV; cur.vy = 60; sfx('whoosh'); };
  return {
    start() { next(); },
    stars: () => perfect >= PLAN.length - 2 && S.lost === 0 ? 3 : perfect >= Math.ceil(PLAN.length / 2) ? 2 : 1,
    down: release, key(k, d) { if (d && (k === ' ' || k === 'Enter')) { release(); return true; } },
    bot() {
      if (!cur || cur.drop) return; const p = pivot(), th = swing(), x = p.x + cur.L * Math.sin(th), y = p.y + cur.L * Math.cos(th), thd = cur.A * cur.om * Math.cos(cur.om * cur.t), vx = cur.L * Math.cos(th) * thd * KV;
      const hgt = (topY() - cur.h) - y, tt = (-60 + Math.sqrt(3600 + 2 * GRAV * Math.max(0, hgt))) / GRAV; if (Math.abs(x + vx * tt - topX()) < 4) release();
    },
    update(dt, over) {
      cam += (Math.max(0, -topY() - 180 + extra()) - cam) * Math.min(1, dt * 3);
      swayV += (-sway * 30 - swayV * 3.5) * dt; sway += swayV * dt; cheer = Math.max(0, cheer - dt);
      gustT -= dt; if (gustT <= 0 && idx >= o.gustFrom) { gust = pick([-1, 1]) * rnd(0.7, 1.3); gustT = rnd(3.5, 6); c.wx.wind = gust * 160; } gust *= Math.pow(0.6, dt); if (Math.abs(gust) < 0.05) c.wx.wind = 0;
      for (const f of falling) { f.vy += GRAV * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.rot += f.vr * dt; } falling = falling.filter(f => f.y < 900 - cam);
      if (!cur || over) return;
      const p = pivot();
      if (!cur.drop) { cur.t += dt; const th = swing(); cur.x = p.x + cur.L * Math.sin(th); cur.y = p.y + cur.L * Math.cos(th); return; }
      cur.vy += GRAV * dt; cur.y += cur.vy * dt; cur.x += cur.vx * dt;
      const landY = topY() - cur.h;
      if (cur.y < landY) return;
      const b = placed[placed.length - 1], dx = cur.x - topX(), tol = Math.min(cur.w, b ? b.w : 360) * o.tol;
      if (Math.abs(dx) <= tol) {
        let x = cur.x; const good = Math.abs(dx) < 8 || (streak >= 3 && Math.abs(dx) < 16), scrY = (landY + cur.h) + (H - 40) + cam;
        if (good) { x = topX(); perfect++; streak++; c.hit(200, x, scrY - cur.h - 30, streak >= 3 ? o.perfectSay : '딱!'); sfx('kaching'); c.flash('rgba(255,230,140,.25)', 0.8); if (streak === 3) c.say(L.combo); }
        else { streak = 0; c.hit(100, x, scrY - cur.h - 30); sfx('slam'); swayV += dx * 0.012; }
        placed.push({ n: cur.n, w: cur.w, h: cur.h, x, y: landY + cur.h }); c.burst(x, scrY, good ? '#ffe27a' : '#d8c8a8', good ? 18 : 8); c.fx.dust(x - cur.w / 2, scrY, 3); c.fx.dust(x + cur.w / 2, scrY, 3);
        c.shake(good ? 4 : 8, 200); c.stop(50); cheer = 0.6; idx++; cur = null; hud();
        if (idx >= PLAN.length) { done = true; c.banner(o.winBanner, '', 'gold', 1800); c.end(true, o.winMsg); }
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
      o.cheer.forEach(([n, x, h, fl], i) => spr(g, img[n], x, -jump * (i % 2 ? 0.8 : 1), h, { ay: 1, flip: !!fl }));
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(W / 2, 6, 190, 14, 0, 0, TAU); g.fill();
      g.save(); g.translate(W / 2, 0); g.rotate(sway * 0.05); g.translate(-W / 2, 0);
      for (const p of placed) spr(g, img[p.n], p.x, p.y, p.h, { w: p.w, ay: 1, glow: done ? 'rgba(255,230,150,.9)' : null, blur: 30 });
      g.restore();
      if (done) glowCircle(g, W / 2, topY(), 260, 'rgba(255,236,170,.35)');
      if (cur) {
        const p = pivot();
        if (!cur.drop) { g.strokeStyle = '#3a2614'; g.lineWidth = 4; g.beginPath(); g.moveTo(p.x, p.y - 260); g.lineTo(cur.x, cur.y - 40); g.stroke(); spr(g, img[o.hook], cur.x, cur.y + 4, 64, { ay: 1 }); }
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
const LOOK = { '大': '犬', '犬': '大', '王': '玉', '玉': '王', '木': '本', '本': '木', '人': '入', '入': '人', '刀': '力', '力': '刀', '午': '牛', '牛': '午', '由': '田', '田': '由', '天': '夫', '夫': '天', '目': '自', '自': '目', '休': '体', '鳥': '烏', '白': '百', '今': '令', '小': '少', '水': '氷', '手': '毛', '子': '字', '心': '必', '見': '貝', '石': '右', '中': '申', '上': '止', '月': '用', '山': '出', '女': '如', '也': '他', '聞': '問', '金': '全', '日': '目', '生': '牛', '未': '末', '末': '未', '土': '士', '士': '土', '千': '干', '干': '千', '矢': '失', '失': '矢' };
const BOARDS = [[5, 5, 2], [5, 6, 2], [6, 6, 3], [6, 7, 3], [7, 7, 4]];
function gSpot(c, v = {}) {
  const { img, L } = c, S = c.S;
  const o = { look: LOOK, boards: BOARDS, t0: 80, plus: 2, minus: 6, left: '원본', right: '새긴 경판', style: 'wood', timer: 'incense', mirror: true,
    mirrorSay: '진짜 경판은 글자를 거꾸로 새긴다네!', winBanner: '교정 끝!', winMsg: '틀린 글자를 모두 바로잡았어요', loseMsg: '향이 다 타 버렸어요', label: '경판', fixLabel: '고친 글자',
    font: '"Noto Serif CJK KR","Noto Serif KR","Batang","Songti SC",serif', ...v };
  const LK = o.look, POOL = Object.keys(LK), BD = o.boards, T0 = o.t0;
  let TIME = T0, bi = 0, board = null, found = 0, marks = [], blots = [], slide = 0, quick = 0;
  const total = BD.reduce((a, b) => a + b[2], 0), lens = { x: -999, y: -999, on: false };
  const PX = [40, 500], PY = 96, PW = 420, PH = 336, metal = o.style === 'metal';
  const hud = () => c.chips([{ lb: o.label, v: `${Math.min(bi + 1, BD.length)} / ${BD.length}` }, { lb: o.fixLabel, v: `${found} / ${total}` }, { lb: '점수', v: S.score.toLocaleString() }]);
  const make = () => {
    const [cols, rows, n] = BD[bi], cells = []; for (let i = 0; i < cols * rows; i++) cells.push(pick(POOL));
    const diff = new Set(); while (diff.size < n) diff.add(Math.random() * cells.length | 0);
    board = { cols, rows, cells, diff: [...diff].map(i => ({ i, wrong: LK[cells[i]], fixed: false })), cw: PW / cols, ch: PH / rows, mir: o.mirror && bi === BD.length - 1 };
    slide = 1; hud(); if (board.mir) c.say(o.mirrorSay, 2800); else if (bi === BD.length - 1) c.say(L.last); else if (bi === 2) c.say(L.half);
  };
  // 세로줄은 오른쪽에서 왼쪽으로 (옛 책처럼)
  const cellXY = (p, i) => { const col = Math.floor(i / board.rows), row = i % board.rows; return { x: PX[p] + PW - (col + 0.5) * board.cw, y: PY + (row + 0.5) * board.ch }; };
  const at = (x, y) => { for (const p of [0, 1]) { if (x < PX[p] || x > PX[p] + PW || y < PY || y > PY + PH) continue; const col = Math.floor((PX[p] + PW - x) / board.cw), row = Math.floor((y - PY) / board.ch); return { p, i: col * board.rows + row }; } return null; };
  const font = () => `bold ${Math.min(board.cw, board.ch) * 0.6}px ${o.font}`;
  const glyph = (g, ch, x, y, mir) => { if (!mir) { g.fillText(ch, x, y); return; } g.save(); g.translate(x, y); g.scale(-1, 1); g.fillText(ch, 0, 0); g.restore(); };
  const drawChars = (g, sx, onlyNear) => {
    g.font = font(); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < board.cells.length; i++) {
      const a = cellXY(0, i), b = cellXY(1, i), d = board.diff.find(q => q.i === i);
      if (!onlyNear || Math.hypot(a.x - lens.x, a.y - lens.y) < 120) { g.fillStyle = '#2a160a'; g.fillText(board.cells[i], a.x - sx, a.y); }
      if (!onlyNear || Math.hypot(b.x - lens.x, b.y - lens.y) < 120) {
        const ch = d && !d.fixed ? d.wrong : board.cells[i];
        if (metal) {
          const w = board.cw - 6, h = board.ch - 6; g.save(); rrect(g, b.x + sx - w / 2, b.y - h / 2, w, h, 5); const gr = g.createLinearGradient(0, b.y - h / 2, 0, b.y + h / 2); gr.addColorStop(0, '#dfe4ea'); gr.addColorStop(1, '#8f98a4'); g.fillStyle = gr; g.fill(); g.restore();
          g.fillStyle = 'rgba(255,255,255,.5)'; glyph(g, ch, b.x + sx - 1, b.y - 1, board.mir); g.fillStyle = '#23272d'; glyph(g, ch, b.x + sx, b.y, board.mir);
        } else { g.fillStyle = 'rgba(40,20,8,.6)'; glyph(g, ch, b.x + sx + 1.5, b.y + 2, board.mir); g.fillStyle = '#f3dfb0'; glyph(g, ch, b.x + sx, b.y, board.mir); }
      }
    }
  };
  return {
    sayAt: 'bottom', sayW: 340, comboX: 560, comboY: 490,
    start() { make(); },
    stars: () => { const left = TIME - S.t; return left > 30 ? 3 : left > 12 ? 2 : 1; },
    move(x, y, e) { lens.x = x; lens.y = y; lens.on = e.pointerType === 'mouse'; },
    down(x, y) {
      lens.x = x; lens.y = y; if (!board || slide > 0) return; const h = at(x, y); if (!h) return;
      const d = board.diff.find(q => q.i === h.i && !q.fixed);
      if (d) {
        d.fixed = true; found++; const r = Math.min(board.cw, board.ch) * 0.46; marks.push({ i: d.i, p: 1, t: 0, r }, { i: d.i, p: 0, t: 0, r });
        TIME += o.plus; const p = cellXY(1, d.i); c.hit(quick > 0 ? 150 : 100, p.x, p.y - 30, quick > 0 ? '빠르다!' : ''); quick = 4; sfx('correct'); c.burst(p.x, p.y, '#ffe27a', 14); if (Math.random() < 0.4) c.say(L.good, 1300); hud();
        if (board.diff.every(q => q.fixed)) setTimeout(() => { if (S.over) return; bi++; marks = []; if (bi >= BD.length) { c.banner(o.winBanner, '', 'gold'); c.end(true, o.winMsg); } else { sfx('build'); c.banner(`${o.label} ${bi + 1}`, '', 'gold', 900); make(); } }, 1000);
      } else { TIME -= o.minus; blots.push({ x, y, t: 0 }); c.miss(); sfx('wrong'); c.shake(5, 200); c.float(x, y - 20, `-${o.minus}초`, '#ff9a8a', 26); if (Math.random() < 0.5) c.say(L.bad, 1300); }
    },
    bot(dt) { this._t = (this._t || 0) - dt; if (this._t > 0 || !board || slide > 0) return; const d = board.diff.find(q => !q.fixed); if (!d) return; this._t = 0.9; const p = cellXY(1, d.i); this.down(p.x, p.y); },
    update(dt, over) {
      slide = Math.max(0, slide - dt * 2.5); quick = Math.max(0, quick - dt);
      for (const m of marks) m.t += dt; for (const b of blots) b.t += dt; blots = blots.filter(b => b.t < 1.5);
      if (!over && S.t >= TIME) c.end(false, o.loseMsg);
      if (Math.floor(S.t * 2) !== Math.floor((S.t - dt) * 2)) hud();
    },
    draw(g) {
      cover(g, c.bg, 1, 0, 0, 1.04); g.fillStyle = 'rgba(10,6,4,.45)'; g.fillRect(0, 0, W, H);
      if (!board) return;
      const sx = easeOut(slide) * 600;
      // 왼쪽: 원본(종이) · 오른쪽: 경판(나무) 또는 활자판(쇠)
      g.save(); g.translate(-sx, 0); g.fillStyle = '#efe0bc'; rrect(g, PX[0] - 12, PY - 12, PW + 24, PH + 24, 10); g.fill(); g.strokeStyle = '#8a6a3a'; g.lineWidth = 3; g.stroke();
      g.strokeStyle = 'rgba(140,40,30,.35)'; g.lineWidth = 1; for (let k = 1; k < board.cols; k++) { const x = PX[0] + k * board.cw; g.beginPath(); g.moveTo(x, PY); g.lineTo(x, PY + PH); g.stroke(); }
      txt(g, o.left, PX[0] + PW / 2, PY - 26, 22, '#ffe7b0'); g.restore();
      g.save(); g.translate(sx, 0);
      if (metal) { rrect(g, PX[1] - 14, PY - 12, PW + 28, PH + 24, 10); const gr = g.createLinearGradient(0, PY, 0, PY + PH); gr.addColorStop(0, '#4a5058'); gr.addColorStop(1, '#2a2e34'); g.fillStyle = gr; g.fill(); g.lineWidth = 3; g.strokeStyle = '#9aa3ad'; g.stroke(); }
      else { if (img.woodblock) g.drawImage(img.woodblock, PX[1] - 30, PY - 14, PW + 60, PH + 28); else { g.fillStyle = '#5a3a20'; g.fillRect(PX[1] - 20, PY - 14, PW + 40, PH + 28); } g.fillStyle = 'rgba(110,70,36,.82)'; rrect(g, PX[1] - 4, PY - 4, PW + 8, PH + 8, 8); g.fill(); }
      txt(g, o.right, PX[1] + PW / 2, PY - 26, 22, '#ffe7b0'); g.restore();
      drawChars(g, sx, false);
      for (const m of marks) {
        const q = cellXY(m.p, m.i), k = Math.min(1, m.t / 0.4), ox = m.p ? sx : -sx;
        g.save(); g.strokeStyle = 'rgba(200,30,20,.92)'; g.lineWidth = 5; g.beginPath(); g.arc(q.x + ox, q.y, m.r, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke(); g.restore();
        if (m.p && m.t < 0.4) spr(g, img.brush_red, q.x + Math.cos(-Math.PI / 2 + TAU * k) * m.r + 22, q.y + Math.sin(-Math.PI / 2 + TAU * k) * m.r - 22, 72);
        if (m.p && m.t > 0.4 && m.t < 0.95) spr(g, img[metal ? 'composing_stick' : 'chisel'], q.x + 20, q.y - 20 + Math.sin(m.t * 40) * 4, 62, { rot: -0.6 });
      }
      for (const b of blots) { g.save(); g.globalAlpha = Math.max(0, 1 - b.t / 1.5); g.fillStyle = '#140a06'; g.beginPath(); g.arc(b.x, b.y, 18, 0, TAU); g.arc(b.x + 14, b.y + 8, 9, 0, TAU); g.arc(b.x - 12, b.y + 10, 7, 0, TAU); g.fill(); g.restore(); }
      // 돋보기 (마우스를 따라와요)
      if (lens.on && !slide) {
        const r = 64, z = 1.8; g.save(); g.beginPath(); g.arc(lens.x, lens.y, r, 0, TAU); g.clip();
        g.fillStyle = lens.x > PX[1] - 20 ? (metal ? '#3a3f46' : '#7a4e28') : '#efe0bc'; g.fillRect(lens.x - r, lens.y - r, r * 2, r * 2);
        g.translate(lens.x, lens.y); g.scale(z, z); g.translate(-lens.x, -lens.y); drawChars(g, 0, true); g.restore();
        g.save(); g.lineWidth = 6; g.strokeStyle = '#6a4a20'; g.beginPath(); g.arc(lens.x, lens.y, r, 0, TAU); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#ffe7b0'; g.stroke();
        g.lineWidth = 11; g.strokeStyle = '#5a3a18'; g.lineCap = 'round'; g.beginPath(); g.moveTo(lens.x + r * 0.72, lens.y + r * 0.72); g.lineTo(lens.x + r * 1.3, lens.y + r * 1.3); g.stroke(); g.restore();
      }
      // 남은 시간: 향(타 들어가요) 또는 막대
      const left = clamp((TIME - S.t) / T0, 0, 1), ix = W - 60, iy = H - 6;
      if (o.timer === 'incense') {
        const IH = 86, stick = 0.74, cut = (1 - left) * stick * IH;
        if (img.incense) { g.save(); g.beginPath(); g.rect(ix - 80, iy - IH + cut, 160, IH); g.clip(); spr(g, img.incense, ix, iy, IH, { ay: 1 }); g.restore(); }
        glowCircle(g, ix, iy - IH + cut + 4, 14, 'rgba(255,140,60,.95)');
        g.save(); g.globalAlpha = 0.35; g.strokeStyle = '#e8e0d8'; g.lineWidth = 2; g.beginPath(); g.moveTo(ix, iy - IH + cut); for (let k = 1; k < 4; k++) g.lineTo(ix + Math.sin(S.t * 2 + k) * 5 * k, iy - IH + cut - k * 9); g.stroke(); g.restore();
      } else bar(g, W - 250, H - 46, 220, 22, left, left < 0.2 ? '#ff7a5a' : '#ffd24a');
      txt(g, `${Math.max(0, Math.ceil(TIME - S.t))}`, o.timer === 'incense' ? ix - 62 : W - 276, iy - (o.timer === 'incense' ? 26 : 29), 26, left < 0.2 ? '#ff8a7a' : '#fff8e4');
    },
  };
}

// =============================================================
//  5. 세종의 귀 — 따라 치기 + ‘높은 소리 하나 찾기’ (세종이 찾아낸 그 소리)
// =============================================================
function gSimon(c) {
  const { img, L } = c, S = c.S, N = 8;
  const ROUNDS = [['seq', 4], ['odd', 1.06], ['seq', 5], ['odd', 1.05], ['seq', 6], ['odd', 1.045], ['seq', 7]];
  const FREQ = [262, 294, 330, 392, 440, 523, 587, 659];
  const FH = 410, FW = 590, FX = (W - FW) / 2, FY = 48, BEAM = FY + FH * 0.264, IN0 = FX + FW * 0.22, IN1 = FX + FW * 0.78, SH = 82, SW = (IN1 - IN0) / 4;
  const stones = Array.from({ length: N }, (_, i) => ({ i, x: IN0 + ((i % 4) + 0.5) * SW, y: i < 4 ? BEAM + 8 : BEAM + 108, glow: 0, sw: 0, notes: [] }));
  let ri = 0, seq = [], pos = 0, mode = 'wait', showT = 0, showI = 0, mal = null, odd = -1, replays = 0, nod = 0, mood = '';
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: '차례', v: `${ri} / ${ROUNDS.length}` }, { lb: '점수', v: S.score.toLocaleString() }]);
  const strike = (k, by, sharp) => { const s = stones[k]; s.glow = 0.5; s.sw = 0.2; note(FREQ[k] * (sharp ? (ROUNDS[ri]?.[1] || 1.06) : 1), 'stone'); c.ring(s.x, s.y + SH * 0.55, 40, 'rgba(200,255,240,.8)'); s.notes.push({ t: 0, dx: rnd(-20, 20) }); if (by) mal = { x: s.x, y: s.y + SH * 0.7, t: 0.25 }; };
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
      if (mode === 'input' && odR && Math.abs(x - REPLAY.x) < REPLAY.w / 2 && Math.abs(y - REPLAY.y) < REPLAY.h / 2) { if (replays < 1) { replays++; play(); showT = 0.3; } return; }
      if (mode !== 'input') return; const s = at(x, y); if (!s) return;
      if (odR) { strike(s.i, true, s.i === odd); if (s.i === odd) good(); else bad(); return; }
      strike(s.i, true); if (s.i === seq[pos]) { pos++; if (pos >= seq.length) good(); } else bad();
    },
    bot(dt) { if (mode !== 'input') return; this._bt = (this._bt || 0) - dt; if (this._bt > 0) return; this._bt = 0.4; const k = ROUNDS[ri][0] === 'odd' ? odd : seq[pos]; const st = stones[k]; this.down(st.x, st.y + SH / 2); },
    update(dt) {
      for (const s of stones) { s.glow = Math.max(0, s.glow - dt); s.sw = Math.max(0, s.sw - dt * 0.5); for (const n of s.notes) n.t += dt; s.notes = s.notes.filter(n => n.t < 1); }
      if (mal) { mal.t -= dt; if (mal.t <= 0) mal = null; } nod = Math.max(0, nod - dt * 0.6);
      if (mode === 'show') { showT -= dt; if (showT <= 0) { if (showI < seq.length) { strike(seq[showI], false, seq[showI] === odd); showI++; showT = odd >= 0 ? 0.45 : Math.max(0.36, 0.55 - ri * 0.03); } else { mode = 'input'; pos = 0; } } }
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
      if (mode === 'input' && r[0] === 'odd') { g.save(); g.globalAlpha = replays < 1 ? 1 : 0.4; panel(g, REPLAY.x - REPLAY.w / 2, REPLAY.y - REPLAY.h / 2, REPLAY.w, REPLAY.h, 0.92); txt(g, `다시 듣기 ${1 - replays}`, REPLAY.x, REPLAY.y, 20, '#fff8e4', 'center', null); g.restore(); }
    },
  };
}

// =============================================================
//  6. 풍랑을 넘어 — 거센 바다·번개 · 큰 물결(옆으로 밀림) · 소용돌이(빨려 듦) · 도움 배(보호막)
// =============================================================
function gDodge(c, v = {}) {
  const { img, L } = c, S = c.S;
  const o = {
    avatar: 'boat', avH: 160, rocks: ['reef'], rockR: 38, pull: 'whirl', picks: ['ricesack'], pickH: 66, helper: ['helper_boat'], helperH: 110,
    wave: 'wave_crest', waveW: 500, waveFace: 'right', goal: 'jeju_port', goalH: 420, need: 18, time: 60, unit: '쌀가마', per: 1, from: '육지', to: '제주', bolt: true, dark: true, lose: true, pair: true,
    helpSay: '도와줄 배가 왔어요! 잠깐 무적이에요!', winBanner: '제주 도착!', winMsg: '제주 사람들이 살았어요!',
    ...v,
  };
  const NEED = o.need, TIME = o.time, cnt = n => (n * o.per).toLocaleString();
  S.hearts = S.maxHearts = 4;   // 길고 위험이 많아 하트 4개
  const boat = { x: W / 2, tx: W / 2, vx: 0, y: H - 120, inv: 0, push: 0, shield: 0 };
  let obs = [], spawnT = 1, riceT = 1.2, waveT = 6, helpT = 20, helpI = 0, rice = 0, scroll = 0, bolt = 0, boltT = 6, half = false, near = false, arrived = false;
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: o.unit, v: `${cnt(rice)} / ${cnt(NEED)}` }, { lb: '점수', v: S.score.toLocaleString() }]);
  // 그림 비율에 맞춘 부딪힘 크기
  const rock = (n, x, y) => { const im = img[n], h = o.rockR * 2.6, w = im ? im.width * h / im.height : h, r = Math.min(w, h) / 2; obs.push({ k: 'rock', n, x, y, h, w, rx: w * 0.28, ry: h * 0.28, r, rot: 0, spin: rnd(-0.6, 0.6) }); };
  return {
    comboY: 150,
    start() { hud(); },
    stars: () => rice >= NEED + 8 ? 3 : rice >= NEED + 4 ? 2 : 1,
    down(x) { boat.tx = x; }, move(x, y, e) { if (e.buttons || e.pointerType === 'touch') boat.tx = x; },
    key(k) { if (k.startsWith('Arrow')) return true; },
    bot() {
      const nearO = obs.filter(q => q.k === 'rock' || q.k === 'pull').filter(q => q.y > boat.y - 300 && q.y < boat.y + 70); const r = obs.filter(q => (q.k === 'pick' || q.k === 'helper') && q.y < boat.y).sort((a, b) => b.y - a.y)[0];
      let best = boat.x, bs = -1e9; for (let x = 60; x <= W - 60; x += 20) { let sc = -Math.abs(x - (r ? r.x : boat.x)) * 0.5 - Math.abs(x - boat.x) * 0.3;
        for (const q of nearO) { const rx = (q.rx || q.r) + (q.k === 'pull' ? 150 : 50); if (Math.abs(q.x - x) < rx) sc -= 1000; const lo = Math.min(x, boat.x) - rx, hi = Math.max(x, boat.x) + rx; if (q.y > boat.y - 140 && q.x > lo && q.x < hi) sc -= 400; }
        if (sc > bs) { bs = sc; best = x; } } boat.tx = best;
    },
    update(dt, over) {
      const K = S.keys; if (K.ArrowLeft) boat.tx = boat.x - 90; if (K.ArrowRight) boat.tx = boat.x + 90;
      const k = S.t / TIME, sp = arrived ? 60 : 175 + k * 90; scroll += sp * dt;
      const want = clamp((boat.tx - boat.x) * 8, -820, 820); boat.vx += (want - boat.vx) * Math.min(1, dt * 7); boat.vx += boat.push * dt; boat.push *= Math.pow(0.08, dt);
      boat.x = clamp(boat.x + boat.vx * dt, 60, W - 60); boat.inv = Math.max(0, boat.inv - dt); boat.shield = Math.max(0, boat.shield - dt);
      if (Math.random() < dt * 30) c.fx.dust(boat.x + rnd(-10, 10), boat.y + 70, 1, 'rgba(255,255,255,.55)', 0.8);
      if (!over && !arrived) {
        spawnT -= dt; if (spawnT <= 0 && S.t < TIME - 4) {
          spawnT = 1.15 - k * 0.35 + rnd(0, 0.35);
          if (o.pull && Math.random() < 0.25) obs.push({ k: 'pull', n: o.pull, x: rnd(50, W - 50), y: -60, r: 46, rot: 0 });
          else { const x = rnd(60, W - 60); rock(pick(o.rocks), x, -60); if (o.pair && obs[obs.length - 1].w < 160 && k > 0.55 && Math.random() < 0.2) rock(pick(o.rocks), clamp(x + pick([-1, 1]) * rnd(230, 320), 60, W - 60), -60); }
        }
        riceT -= dt; if (riceT <= 0 && S.t < TIME - 3) { riceT = rnd(1.2, 1.9); obs.push({ k: 'pick', n: pick(o.picks), x: rnd(60, W - 60), y: -40, r: 30, rot: rnd(-0.4, 0.4) }); }
        if (o.wave) { waveT -= dt; if (waveT <= 0 && S.t < TIME - 5) { waveT = rnd(6, 9) - k * 2; obs.push({ k: 'wave', x: W / 2, y: -60, r: 60, dir: pick([-1, 1]) }); sfx('waves'); } }
        helpT -= dt; if (helpT <= 0) { helpT = rnd(20, 28); obs.push({ k: 'helper', n: o.helper[helpI++ % o.helper.length], x: rnd(100, W - 100), y: -60, r: 36 }); }
        if (o.bolt) { boltT -= dt; if (boltT <= 0) { boltT = rnd(5, 9); bolt = 0.35; c.flash('rgba(220,235,255,.7)', 0.9); sfx('boom'); } }
        if (!half && S.t > TIME / 2) { half = true; c.say(L.half); }
        if (!near && S.t > TIME - 6) { near = true; c.say(L.last); }
        if (S.t >= TIME) { arrived = true; if (rice >= NEED) { sfx('cheer'); c.banner(o.winBanner, `${o.unit} ${cnt(rice)}`, 'gold', 1800); c.hit(rice * 20); c.end(true, o.winMsg); } else c.end(false, `${o.unit} ${cnt(NEED - rice)}${o.per > 1 ? '명이' : '개가'} 모자라요`); }
      }
      for (const q of obs) {
        q.y += (q.k === 'wave' ? sp * 0.8 : sp) * dt; q.rot += dt * (q.k === 'pull' ? 3 : q.spin || 0.5);
        if (q.k === 'wave') { q.x += q.dir * 60 * dt; if (!q.hit && !over && Math.abs(q.y - boat.y) < 30) { q.hit = true; boat.push += q.dir * 2000; c.shake(6, 300); sfx('splash'); if (!boat.shield && rice > 0 && Math.random() < 0.6) { rice--; c.float(boat.x, boat.y - 60, `${o.unit} -${cnt(1)}`, '#ffb0a0', 24); hud(); } } continue; }
        if (q.k === 'pull' && Math.abs(q.y - boat.y) < 130) boat.vx += clamp((q.x - boat.x) / 60, -1, 1) * 620 * dt;
        if (q.gone || over) continue;
        const dx = q.x - boat.x, dy = (q.y - boat.y) * 0.8;
        const touch = q.k === 'pick' || q.k === 'helper' ? Math.hypot(dx, dy) < q.r + 36 : q.k === 'pull' ? Math.hypot(dx, dy) < q.r * 0.75 + 22 : (dx / (q.rx + 16)) ** 2 + (dy / (q.ry + 18)) ** 2 < 1;
        if (!touch) continue;
        if (q.k === 'pick') { q.gone = true; rice++; c.hit(50, q.x, q.y - 30, `+${cnt(1)}`); sfx('coin1'); c.burst(q.x, q.y, '#f2dc9a', 10); if (Math.random() < 0.2) c.say(L.good, 1200); hud(); }
        else if (q.k === 'helper') { q.gone = true; boat.shield = 4; sfx('rare'); c.say(o.helpSay, 1800); c.ring(boat.x, boat.y, 80, 'rgba(140,220,255,.9)'); c.hit(80, q.x, q.y - 30); }
        else if (boat.shield > 0) { q.gone = true; c.burst(q.x, q.y, '#bfe8ff', 14); sfx('clash'); }
        else if (!boat.inv) { q.gone = true; boat.inv = 1.4; c.burst(q.x, q.y, '#ffffff', 12); if (o.lose && rice > 0) { rice--; c.float(boat.x + 40, boat.y - 80, `${o.unit} -${cnt(1)}`, '#ffb0a0', 24); } c.hurt(1); hud(); }
      }
      obs = obs.filter(q => !q.gone && q.y < H + 140); bolt = Math.max(0, bolt - dt);
    },
    draw(g) {
      const im = c.bg;
      if (im) { const h = im.height * W / im.width, y0 = scroll % (h * 2); for (let k2 = -1; k2 < 3; k2++) { const y = y0 - h * 2 + k2 * h; g.save(); if (k2 % 2) { g.translate(0, y + h); g.scale(1, -1); g.drawImage(im, 0, 0, W, h); } else g.drawImage(im, 0, y, W, h); g.restore(); } }
      else { g.fillStyle = '#1b5a7a'; g.fillRect(0, 0, W, H); }
      if (o.dark) { g.fillStyle = `rgba(10,20,40,${0.22 + Math.min(0.3, S.t / TIME * 0.3)})`; g.fillRect(0, 0, W, H); }
      for (const q of obs) {
        if (q.k === 'wave') { for (let k = -1; k < 3; k++) spr(g, img[o.wave], ((q.x + k * (o.waveW - 30)) % ((o.waveW - 30) * 3) + (o.waveW - 30) * 3) % ((o.waveW - 30) * 3) - o.waveW * 0.45, q.y, 0, { w: o.waveW, flip: o.waveFace === 'right' ? q.dir < 0 : q.dir > 0 }); }
        else if (q.k === 'helper') spr(g, img[q.n], q.x, q.y, o.helperH, { glow: 'rgba(140,220,255,.9)' });
        else if (q.k === 'pick') spr(g, img[q.n], q.x, q.y, o.pickH, { rot: q.rot, glow: 'rgba(255,230,150,.75)', blur: 16 });
        else if (q.k === 'pull') spr(g, img[q.n], q.x, q.y, q.r * 2.6, { rot: q.rot });
        else spr(g, img[q.n], q.x, q.y, q.h, { rot: q.spin ? q.rot * 0.25 : 0 });
      }
      const lp = clamp((S.t - (TIME - 6)) / 6, 0, 1); if (lp > 0 && o.goal) spr(g, img[o.goal], W / 2, -220 + lp * 330, o.goalH, { a: Math.min(1, lp * 2) });
      glowCircle(g, boat.x, boat.y + 6, o.avH * 0.55, 'rgba(255,214,90,.45)'); g.save(); g.strokeStyle = 'rgba(255,224,120,.85)'; g.lineWidth = 3; g.setLineDash([10, 8]); g.lineDashOffset = -S.t * 30; g.beginPath(); g.ellipse(boat.x, boat.y + 6, o.avH * 0.42, o.avH * 0.3, 0, 0, TAU); g.stroke(); g.restore();
      g.save(); if (boat.inv && Math.floor(boat.inv * 12) % 2) g.globalAlpha = 0.45;
      spr(g, img[o.avatar], boat.x, boat.y + Math.sin(S.t * 3) * 4, o.avH, { rot: clamp(boat.vx / 1600, -0.3, 0.3) + Math.sin(S.t * 2.2) * 0.04 }); g.restore();
      if (boat.shield > 0) { g.save(); g.globalAlpha = 0.5 + 0.2 * Math.sin(S.t * 10); g.strokeStyle = '#9fe0ff'; g.lineWidth = 4; g.beginPath(); g.ellipse(boat.x, boat.y, 62, o.avH * 0.6, 0, 0, TAU); g.stroke(); g.restore(); }
      if (bolt > 0) { g.save(); g.globalAlpha = bolt / 0.35; g.strokeStyle = '#f4f8ff'; g.lineWidth = 3; g.beginPath(); let x = rnd(100, W - 100), y = 0; g.moveTo(x, y); while (y < H * 0.6) { x += rnd(-40, 40); y += rnd(30, 60); g.lineTo(x, y); } g.stroke(); g.restore(); }
      const k = clamp(S.t / TIME, 0, 1), mx = W - 180, my = 75; panel(g, mx - 166, my - 17, 332, 34, 0.72); txt(g, o.from, mx - 128, my, 16, '#e8d8b8', 'center', null); txt(g, o.to, mx + 128, my, 16, '#ffe7b0', 'center', null);
      g.strokeStyle = 'rgba(255,240,200,.5)'; g.setLineDash([6, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(mx - 90, my); g.lineTo(mx + 90, my); g.stroke(); g.setLineDash([]);
      spr(g, img[o.avatar], mx - 90 + 180 * k, my, 28, { rot: Math.PI / 2 });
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
  const startQte = () => { const order = ITEMS.slice().sort(() => Math.random() - 0.5); qte = { t: 0, T: Math.max(1.4, 2.4 - cp * 0.4), opts: order.map((o, i) => ({ k: o[0], lb: o[1], x: W / 2 + (i - 1) * 200, y: 340 })) }; sfx('alarm'); c.say(cp === 2 ? L.last : '“그 수레에 든 게 뭐냐?”', 2200); };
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
          if (st === 'away') { st = 'turn'; fake = Math.random() < 0.35 && prog > 10; stT = prog > 55 && Math.random() < 0.3 ? 0.32 : 0.55 / sp + 0.12; }
          else if (st === 'turn') { if (fake) { st = 'away'; stT = rnd(1.2, 2.2) / sp; } else { st = 'watch'; stT = rnd(1.3, 2.6); grace = 0.1; sfx('alarm'); } }
          else { st = 'away'; stT = rnd(1.2, 3.0) / sp; }
        }
        grace = Math.max(0, grace - dt); caught = Math.max(0, caught - dt);
        beatT -= dt; if (st === 'turn' && beatT <= 0) { beatT = 0.38; beat = 1; sfx('tick'); } beat = Math.max(0, beat - dt * 4);
        if (hold && !caught) {
          if (st === 'watch' && grace <= 0) { caught = 1.2; hold = false; st = 'away'; stT = 2.2; prog = Math.max(0, prog - 8); c.hurt(1); c.float(790, 140, '들켰다!', '#ff8a7a', 34); c.float(560, 300, '-8%', '#ffb0a0', 28); hud(); }
          else {
            const before = prog; prog += dt * 4.4; wheel += dt * 9;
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
function gRhythm(c, v = {}) {
  const { img, L } = c, S = c.S;
  const o = {
    song: ODE, bpm: [104, 124], hi: 330, inst: ['trumpet', 'drum', 'clarinet', 'tuba'], kind: ['brass', 'drum', 'reed', 'brass'], col: ['#ffcf4a', '#ff7a5a', '#7ad0ff', '#c98aff'],
    perf: [['kid_trumpet', 120, 230], ['kid_drum', W - 205, 210], ['kid_tuba', W - 80, 220]], need: 0.8, fun: '흥', party: '톤즈가 들썩여요!', speedUp: '더 빠르게!',
    ...v,
  };
  const FALL = 1.45, HITY = 430, LX = [300, 420, 540, 660], LW = 108, PF = 0.06, GD = 0.12;
  const INST = o.inst, KIND = o.kind, COL = o.col, SONG = o.song, N = SONG.length;
  // 첫 번째는 보통 빠르기, 두 번째는 더 빠르게 (박 사이 음표가 늘어요)
  const SPB1 = 60 / o.bpm[0], SPB2 = 60 / o.bpm[1], T2 = (2 + N + 2) * SPB1;
  const notes = [];
  SONG.forEach((f, i) => {
    const t = (2 + i) * SPB1, lane = i % 8 === 7 ? 1 : (f >= o.hi ? 0 : 2);
    notes.push({ t, lane, f });
    if (i % 4 === 0) notes.push({ t: t + SPB1 * 0.5, lane: 3, f: f / 4 });
    if (i % 4 === 2 && i > 8) notes.push({ t: t + SPB1 * 0.5, lane: 1, f: 0 });
  });
  SONG.forEach((f, i) => {
    const t = T2 + i * SPB2, lane = i % 8 === 7 ? 1 : (f >= o.hi ? 0 : 2);
    notes.push({ t, lane, f });
    if (i % 4 === 0) notes.push({ t: t + SPB2 * 0.5, lane: 3, f: f / 4 });
    else if (i % 2 === 1) notes.push({ t: t + SPB2 * 0.5, lane: 1, f: 0 });
  });
  notes.sort((a, b) => a.t - b.t);
  const total = notes.length, END = notes[notes.length - 1].t + 2;
  let t0 = 0, perfect = 0, good = 0, miss = 0, press = [0, 0, 0, 0], judge = null, fun = 0, lastBeat = -1, bounce = 0, half = false, lastP = false, party = false;
  const acc = () => (perfect + good * 0.6) / Math.max(1, perfect + good + miss);
  const hud = () => c.chips([{ lb: '정확도', v: `${Math.round(acc() * 100)}%` }, { lb: '음표', v: `${perfect + good + miss} / ${total}` }, { lb: '점수', v: S.score.toLocaleString() }]);
  const spbAt = now => now < T2 ? SPB1 : SPB2;
  const hit = lane => {
    press[lane] = 0.15; const now = S.t - t0;
    let best = null, bd = 9; for (const n of notes) if (!n.done && n.lane === lane) { const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } }
    if (best && bd < GD) {
      best.done = true; const pf = bd < PF; if (pf) perfect++; else good++;
      c.hit(pf ? 100 : 60); judge = { t: pf ? '정확!' : '좋아요', c: pf ? '#ffe27a' : '#9fe870', a: 0.5 }; fun = Math.min(1, fun + (pf ? 0.04 : 0.02));
      note(best.f || 200, KIND[lane]); c.burst(LX[lane], HITY, COL[lane], pf ? 14 : 8); c.ring(LX[lane], HITY, pf ? 56 : 44, COL[lane]);
    } else { miss++; c.miss(); fun = Math.max(0, fun - 0.03); judge = { t: '헛박자', c: '#ffb0a0', a: 0.35 }; note(lane === 1 ? 200 : [392, 0, 294, 98][lane], KIND[lane], 0.25); }
    hud();
  };
  const laneAt = x => LX.findIndex(lx => Math.abs(lx - x) < LW / 2);
  return {
    comboX: W - 86, comboY: 150, sayAt: 'side',
    start() { t0 = S.t; hud(); },
    stars: () => { const a = acc(); return a >= 0.95 ? 3 : a >= 0.88 ? 2 : 1; },
    down(x) { const l = laneAt(x); if (l >= 0) hit(l); },
    key(k, d) { if (!d) return; const m = { d: 0, f: 1, j: 2, k: 3, '1': 0, '2': 1, '3': 2, '4': 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 }[k]; if (m === undefined) return; hit(m); return true; },
    bot() { const now = S.t - t0; for (const n of notes) if (!n.done && Math.abs(n.t - now) < 0.025) hit(n.lane); },
    update(dt, over) {
      const now = S.t - t0, spb = spbAt(now);
      const bt = Math.floor(now < T2 ? now / SPB1 : 1000 + (now - T2) / SPB2); if (bt !== lastBeat && now > 0) { lastBeat = bt; bounce = 1; if (!over) note(90, 'drum', 0.18); }
      bounce = Math.max(0, bounce - dt * 4 * (SPB1 / spb));
      if (over) return;
      for (const n of notes) if (!n.done && now - n.t > 0.14) { n.done = true; miss++; c.miss(); fun = Math.max(0, fun - 0.06); judge = { t: '놓침', c: '#ff8a7a', a: 0.4 }; hud(); }
      press = press.map(p => Math.max(0, p - dt)); if (judge) { judge.a -= dt; if (judge.a <= 0) judge = null; }
      if (!half && now > T2 - 1.5) { half = true; c.say(L.half); c.banner(o.speedUp, '', 'red', 1100); }
      if (!lastP && now > END - 9) { lastP = true; c.say(L.last); }
      if (fun >= 1 && !party) { party = true; c.banner(o.party, '', 'gold', 1300); sfx('cheer'); }
      if (now >= END) { const a = acc(), p = Math.round(o.need * 100); if (a >= o.need) c.end(true, `정확도 ${Math.round(a * 100)}%`); else c.end(false, `정확도 ${Math.round(a * 100)}% · ${p}%가 필요해요`); }
    },
    draw(g) {
      cover(g, c.bg, 1, 0, Math.sin(S.t * 2) * 2, 1.04); g.fillStyle = 'rgba(14,8,20,.38)'; g.fillRect(0, 0, W, H);
      const now = S.t - t0;
      if (fun > 0.5) for (let i = 0; i < 3; i++) { const a = Math.sin(S.t * 1.5 + i * 2) * 0.5; g.save(); g.globalAlpha = (fun - 0.5) * 0.5; g.translate(200 + i * 280, -20); g.rotate(a); const gr = g.createLinearGradient(0, 0, 0, 500); gr.addColorStop(0, ['#ffd24a', '#7ad0ff', '#ff7ab0'][i]); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.lineTo(90, 520); g.lineTo(-90, 520); g.closePath(); g.fill(); g.restore(); }
      const bb = Math.abs(Math.sin(bounce * Math.PI)) * 10 * (0.6 + fun);
      o.perf.forEach(([n, x, h], i) => spr(g, img[n], x, H - 6 - bb * (i === 1 ? 0.8 : 1), h, { ay: 1 }));
      for (let l = 0; l < 4; l++) { g.fillStyle = press[l] ? 'rgba(255,230,150,.3)' : 'rgba(20,14,30,.58)'; rrect(g, LX[l] - LW / 2 + 4, 0, LW - 8, H, 12); g.fill(); }
      g.save(); g.shadowColor = '#ffd24a'; g.shadowBlur = 16; g.fillStyle = 'rgba(255,214,90,.95)'; g.fillRect(LX[0] - LW / 2, HITY - 3, LX[3] - LX[0] + LW, 6); g.restore();
      for (const n of notes) {
        if (n.done) continue; const y = HITY - (n.t - now) / FALL * (HITY + 40); if (y < -60) continue;
        glowCircle(g, LX[n.lane], y, 46, rgba(COL[n.lane], 0.55));
        g.fillStyle = COL[n.lane]; g.beginPath(); g.arc(LX[n.lane], y, 30, 0, TAU); g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff8e4'; g.stroke(); spr(g, img[INST[n.lane]], LX[n.lane], y, 40);
      }
      for (let l = 0; l < 4; l++) spr(g, img[INST[l]], LX[l], HITY + 58, 78, { sx: press[l] ? 1.15 : 1, sy: press[l] ? 1.15 : 1 });
      if (judge) txt(g, judge.t, W / 2, HITY - 120, 44, judge.c);
      const lw = o.fun.length > 1 ? 58 : 36; panel(g, 14, 58, 206, 40, 0.75); txt(g, o.fun, 14 + lw / 2 + 6, 78, o.fun.length > 1 ? 16 : 20, '#ffe7b0', 'center', null); bar(g, 20 + lw + 6, 68, 194 - lw - 12, 20, fun, '#ff8ac8');
    },
  };
}

// =============================================================
//  9. 누리호 발사 — 카운트다운 · 하늘이 우주로 바뀌어요 · 바람 속 균형 잡기 · 단 분리 타이밍 4번
// =============================================================
function gLaunch(c) {
  const { img, L } = c, S = c.S;
  const SEPS = ['1단 분리', '페어링 분리', '2단 분리', '위성 분리'];
  let phase = 'count', cd = 4, alt = 0, vel = 0, balT = 6, sep = 0, tilt = 0, tv = 0, needle = 0, nv = 1, push = 0, hold = 0, parts = { s1: true, s2: true, fair: true }, flying = [], sat = 0, clouds = [], gustT = 2;
  const zone = () => ({ w: [110, 92, 76, 62][sep], p: [26, 22, 18, 14][sep] });
  let sepT = 3.5, perfects = 0;
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: '고도', v: `${Math.floor(alt)} km` }, { lb: '다음', v: SEPS[sep] || '궤도 진입' }, { lb: '점수', v: S.score.toLocaleString() }]);
  const GX = W / 2 - 230, GW = 460, GY = H - 70, RX = W / 2, RY = 262;
  const press = () => {
    if (phase !== 'sep') return;
    const d = Math.abs(needle * GW - GW / 2), z = zone();
    if (d <= z.w / 2) {
      const pf = d <= z.p / 2; if (pf) perfects++; c.hit(pf ? 300 : 150, RX, RY - 170, pf ? '완벽!' : '성공!'); sfx('bigboom'); c.flash('rgba(255,240,200,.6)', 1); c.shake(10, 400); c.stop(80);
      const k = ['s1', 'fair', 's2', 'sat'][sep];
      if (k === 's1') { parts.s1 = false; flying.push({ n: 'nuri1', t: 0 }); } if (k === 'fair') { parts.fair = false; flying.push({ n: 'fairL', t: 0 }, { n: 'fairR', t: 0 }); } if (k === 's2') { parts.s2 = false; flying.push({ n: 'nuri2', t: 0 }); } if (k === 'sat') sat = 0.01;
      c.say(L.good, 1300); sep++; hud();
      if (sep >= SEPS.length) { phase = 'done'; c.banner('궤도 진입!', '', 'gold', 1800); setTimeout(() => !S.over && c.end(true, '누리호가 위성을 궤도에 올렸어요!'), 1400); }
      else { phase = 'bal'; balT = 5; if (sep === 2) c.say(L.half); if (sep === 3) c.say(L.last); }
    } else { c.hurt(1, '타이밍이 어긋났어요!'); hud(); }
  };
  return {
    start() { hud(); },
    stars: () => S.lost === 0 && perfects >= 2 ? 3 : S.lost <= 1 ? 2 : 1,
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
        gustT -= dt; if (gustT <= 0) { gustT = rnd(0.9, 1.6); push = pick([-1, 1]) * rnd(0.9, 1.6); c.wx.wind = push * 120; }
        tv += (push * 1.0 - hold * 2.3 - tilt * 0.4) * dt; tv *= 0.97; tilt += tv * dt * 36;
        if (Math.abs(tilt) > 24) { tilt = 0; tv = 0; push = 0; c.hurt(1, '균형을 잃었어요!'); hud(); }
        balT -= dt; if (balT <= 0) { phase = 'sep'; needle = 0; nv = 1; sepT = 3.5; sfx('alarm'); }
      } else if (phase === 'sep') { tilt *= 0.95; sepT -= dt; if (sepT <= 0) { sepT = 3.5; c.hurt(1, '분리 순간을 놓쳤어요!'); hud(); } const sp = 1.1 + sep * 0.3; needle += nv * sp * dt; if (needle > 1) { needle = 1; nv = -1; } if (needle < 0) { needle = 0; nv = 1; } }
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
        bar(g, W / 2 - 160, H - 36, 320, 16, 0); g.fillStyle = Math.abs(tilt) > 15 ? '#ff6a5a' : '#7ad0ff'; g.fillRect(W / 2 + clamp(tilt, -24, 24) / 24 * 150 - 6, H - 40, 12, 24);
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
  const { img, L } = c, S = c.S; let sigT = 18, round = 0, solvedN = 0, pick2 = null, anim = 0, solved = false, wrong = null, opts = [], feed = 0, alienT = 0, eq = '';
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: '푼 신호', v: `${solvedN} / ${PICS.length}` }, { lb: '점수', v: S.score.toLocaleString() }]);
  const bits = () => PICS[round].rows.join('').split('').map(ch => ch === '#');
  const setRound = () => {
    pick2 = null; anim = 0; solved = false; wrong = null; feed = 0; eq = ''; sigT = 18;
    // 보기: 정답 + 다른 약수 + 나누어떨어지지 않는 수 → 5개
    const p = PICS[round], n = p.rows.join('').length, divs = []; for (let d = 2; d <= n / 2; d++) if (n % d === 0 && d !== p.w) divs.push(d);
    const pickN = (arr, k) => arr.sort(() => Math.random() - 0.5).slice(0, k), others = []; for (let d = 3; d <= 16; d++) if (n % d && d !== p.w) others.push(d);
    const fake = pickN(divs, 3), o = [p.w, ...fake, ...pickN(others, 5 - 1 - fake.length)];
    opts = o.sort(() => Math.random() - 0.5).map((v, i) => ({ v, x: W / 2 + (i - (o.length - 1) / 2) * 160, y: H - 52 })); hud();
    if (round === 3) c.say(L.half); if (round === PICS.length - 1) { c.say(L.last); c.banner('마지막 큰 신호!', '', 'blue', 1200); }
  };
  return {
    comboY: 250,
    start() { setRound(); },
    stars: () => 3 - S.lost,
    down(x, y) {
      if (solved || feed < 1 || (anim > 0 && anim < 1)) return;
      const o = opts.find(q => Math.abs(q.x - x) < 72 && Math.abs(q.y - y) < 32); if (!o) return;
      const p = PICS[round], n = bits().length; pick2 = o.v; anim = 0.001; wrong = null; sfx('whoosh');
      if (o.v === p.w) { solved = true; eq = `${n} = ${p.w} × ${n / p.w}`; setTimeout(() => { if (S.over) return; sfx('correct'); c.hit(200, W / 2 - 40, 150, p.name); c.burst(W / 2, 260, '#ffe27a', 24); alienT = 1.6; solvedN = round + 1; hud(); if (solvedN >= PICS.length) c.end(true, '외계 친구와 인사를 나눴어요!'); else setTimeout(() => { if (S.over) return; round++; setRound(); }, 1500); }, 750); }
      else { wrong = o.v; setTimeout(() => { if (S.over) return; c.hurt(1, n % o.v ? `${n}은 ${o.v}로 나누어떨어지지 않아요` : '줄은 맞는데 그림이 안 보여요'); hud(); }, 650); }
    },
    bot() { if (solved || pick2 || feed < 1) return; const o = opts.find(q => q.v === PICS[round].w); this.down(o.x, o.y); },
    update(dt, over) { if (!over && !solved && feed >= 1 && !(anim > 0 && anim < 1)) { sigT -= dt; if (sigT <= 0) { sigT = 18; pick2 = null; anim = 0; wrong = null; c.hurt(1, '신호가 약해졌어요! 다시 받아요.'); hud(); } } if (feed < 1) { feed = Math.min(1, feed + dt * 0.9); if (Math.random() < dt * 12) note(880 + rnd(-40, 40), 'reed', 0.12); } if (anim > 0 && anim < 1) anim = Math.min(1, anim + dt * 1.8); alienT = Math.max(0, alienT - dt); },
    draw(g) {
      cover(g, c.bg, 1, 0, 0, 1.03); g.fillStyle = 'rgba(8,4,20,.42)'; g.fillRect(0, 0, W, H);
      spr(g, img.crystal, W - 80, 122, 100, { rot: Math.sin(S.t * 1.5) * 0.08, glow: 'rgba(200,140,255,.9)' });
      if (round >= PICS.length) return;
      const b = bits(), n = b.length, shown = Math.floor(n * feed);
      txt(g, `신호 점 ${n}개`, W / 2 + 180, 80, 28, '#e8d8ff'); if (!solved && feed >= 1) bar(g, W / 2 + 100, 104, 160, 12, sigT / 18, sigT < 5 ? '#ff7a5a' : '#c9a0ff');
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
        rrect(g, o.x - 70, o.y - 30, 140, 60, 16); g.fillStyle = bad ? 'rgba(160,40,40,.92)' : cur && solved ? 'rgba(60,140,70,.95)' : 'rgba(40,24,70,.92)'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#d8b8ff'; g.stroke();
        txt(g, `${o.v}개씩`, o.x, o.y + 2, 28, '#fff8e4', 'center', null); g.restore();
      }
    },
  };
}

// =============================================================
//  짝 맞추기 — 유물 그림 카드와 이름 카드를 짝지어요 · 처음에 잠깐 보여 주고 뒤집어요
// =============================================================
function gMemory(c, v = {}) {
  const { img, L } = c, S = c.S;
  const o = { cards: [], time: 60, lives: 5, peek: 3, back: 'card_back', front: 'card_front', winBanner: '모두 짝을 찾았어요!', winMsg: '보물 이름표를 모두 붙였어요', loseMsg: '시간이 다 됐어요', ...v };
  S.hearts = S.maxHearts = o.lives;
  const n = o.cards.length, cols = n <= 5 ? n : 4, rows = Math.ceil(n * 2 / cols);
  const AX = 244, AY = 64, AW = W - AX - 20, AH = H - AY - 16, GAP = 14;
  const cw = (AW - GAP * (cols - 1)) / cols, chh = Math.min(200, (AH - GAP * (rows - 1)) / rows), oy = AY + (AH - (chh * rows + GAP * (rows - 1))) / 2;
  const deck = []; o.cards.forEach((cd, i) => { deck.push({ p: i, pic: true, cd }, { p: i, pic: false, cd }); });
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; }
  deck.forEach((d, i) => { d.x = AX + (i % cols) * (cw + GAP); d.y = oy + Math.floor(i / cols) * (chh + GAP); d.up = 1; d.flip = 1; d.done = false; d.glow = 0; d.shake = 0; });
  let open = [], lock = true, peekT = o.peek, found = 0, TIME = o.time;
  const hud = () => c.chips([{ v: c.hearts(), cls: 'life' }, { lb: '찾은 짝', v: `${found} / ${n}` }, { lb: '점수', v: S.score.toLocaleString() }, { lb: '남은 시간', v: Math.max(0, Math.ceil(TIME - S.t)) }]);
  const at = (x, y) => deck.find(d => x > d.x && x < d.x + cw && y > d.y && y < d.y + chh);
  const turn = d => {
    if (lock || d.done || d.up || open.includes(d)) return;
    d.up = 1; open.push(d); sfx('click');
    if (open.length < 2) return;
    const [a, b] = open; lock = true;
    if (a.p === b.p && a.pic !== b.pic) {
      setTimeout(() => {
        a.done = b.done = true; a.glow = b.glow = 1; open = []; lock = false; found++;
        c.hit(120, b.x + cw / 2, b.y + chh / 2 - 20, a.cd.name); sfx('correct'); c.burst(a.x + cw / 2, a.y + chh / 2, '#ffe27a', 14); c.burst(b.x + cw / 2, b.y + chh / 2, '#ffe27a', 14);
        if (Math.random() < 0.4) c.say(L.good, 1300); hud();
        if (found >= n) { c.banner(o.winBanner, '', 'gold', 1600); c.end(true, o.winMsg); }
      }, 380);
    } else {
      setTimeout(() => { a.shake = b.shake = 0.4; c.hurt(1); hud(); }, 450);
      setTimeout(() => { a.up = b.up = 0; open = []; lock = false; }, 1000);
    }
  };
  const drawCard = (g, d) => {
    const sx = Math.abs(Math.cos((1 - d.flip) * Math.PI)), face = d.flip > 0.5, cx = d.x + cw / 2 + (d.shake > 0 ? Math.sin(d.shake * 60) * 5 : 0), cy = d.y + chh / 2;
    g.save(); g.translate(cx, cy); g.scale(Math.max(0.02, sx), 1);
    if (d.glow > 0) { g.shadowColor = 'rgba(255,214,90,.95)'; g.shadowBlur = 26 * d.glow; }
    g.save(); rrect(g, -cw / 2, -chh / 2, cw, chh, 12); g.clip();
    const bim = img[face ? o.front : o.back];
    if (bim) g.drawImage(bim, -cw / 2 - cw * 0.06, -chh / 2 - chh * 0.04, cw * 1.12, chh * 1.08); else { g.fillStyle = face ? '#f3e7c8' : '#1d2a52'; g.fillRect(-cw / 2, -chh / 2, cw, chh); }
    if (face) {
      if (d.pic) { const im = img['card:' + d.cd.id]; if (im) { const k = Math.min((cw - 24) / im.width, (chh - 22) / im.height); g.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k); } }
      else {
        g.font = `${Math.min(26, cw / 6)}px ${FONT}`; const words = d.cd.name.split(' '), lines = []; let ln = '';
        for (const w of words) { const t = ln ? ln + ' ' + w : w; if (g.measureText(t).width > cw - 26 && ln) { lines.push(ln); ln = w; } else ln = t; } lines.push(ln);
        const fs = Math.min(26, cw / 6), lh = fs * 1.25; lines.forEach((l, i) => txt(g, l, 0, (i - (lines.length - 1) / 2) * lh, fs, '#3a2210', 'center', null));
      }
      if (d.done) { g.fillStyle = 'rgba(255,230,150,.16)'; g.fillRect(-cw / 2, -chh / 2, cw, chh); }
    }
    g.restore();
    rrect(g, -cw / 2, -chh / 2, cw, chh, 12); g.lineWidth = 3; g.strokeStyle = d.done ? '#ffd24a' : face ? '#c9a45a' : '#e3c27a'; g.stroke();
    g.restore();
  };
  return {
    sayAt: 'side', comboX: 120, comboY: 470,
    start() { hud(); c.banner('잘 봐 두세요!', '', 'gold', 1200); },
    stars: () => S.lost === 0 ? 3 : S.lost <= 2 ? 2 : 1,
    down(x, y) { const d = at(x, y); if (d) turn(d); },
    bot(dt) {
      this._t = (this._t || 0) - dt; if (this._t > 0 || lock) return; this._t = 0.45;
      if (open.length === 1) { const a = open[0], b = deck.find(d => d !== a && d.p === a.p && !d.done); if (b) turn(b); return; }
      const a = deck.find(d => !d.done && !d.up); if (a) turn(a);
    },
    update(dt, over) {
      for (const d of deck) { d.flip += ((d.up ? 1 : 0) - d.flip) * Math.min(1, dt * 12); d.glow = Math.max(0, d.glow - dt * 0.6); d.shake = Math.max(0, d.shake - dt); }
      if (over) return;
      if (peekT > 0) { peekT -= dt; S.t -= dt; if (peekT <= 0) { deck.forEach(d => { d.up = 0; }); lock = false; sfx('whoosh'); c.say(L.start); } return; }
      if (S.t >= TIME) c.end(false, o.loseMsg);
      if (Math.floor(S.t * 2) !== Math.floor((S.t - dt) * 2)) hud();
    },
    draw(g) {
      cover(g, c.bg, 1, 0, 0, 1.04); g.fillStyle = 'rgba(8,8,20,.5)'; g.fillRect(0, 0, W, H);
      for (const d of deck) drawCard(g, d);
      if (peekT > 0) { const k = peekT / o.peek; bar(g, 24, H - 44, 196, 16, k, '#7ad0ff'); }
    },
  };
}

// =============================================================
//  외전 단계 게임 — 같은 놀이 틀에 그림·수치·말을 바꿔 끼워요 (그림은 모두 제미나이)
//   bg: img/side/{bg} · assets: 쓰는 소품 · cards: 짝 맞추기 카드 { f: 폴더, id, name }
// =============================================================
const VARIANTS = {
  // 1편 — 하늘에서 내려온 환웅 (구름 사이로 내려가며 무리 모으기)
  sd1_sky: { game: 'dodge', bg: 'sd1t', amb: 'petal', assets: ['hwanung_fly', 'storm_cloud', 'whirlwind', 'cloud_spirit', 'cheonbu_sword', 'cheonbu_mirror', 'cheonbu_bell', 'wind_band', 'sindansu_top'],
    avatar: 'hwanung_fly', avH: 150, rocks: ['storm_cloud'], rockR: 34, pull: 'whirlwind', picks: ['cloud_spirit'], pickH: 70, helper: ['cheonbu_sword', 'cheonbu_mirror', 'cheonbu_bell'], helperH: 84,
    wave: 'wind_band', waveFace: 'left', goal: 'sindansu_top', goalH: 360, need: 15, per: 200, time: 55, unit: '무리', from: '하늘', to: '신단수', bolt: true, dark: false,
    helpSay: '천부인을 얻었어요! 잠깐 무적이에요!', winBanner: '태백산 신단수에 닿았어요!', winMsg: '환웅이 무리 3천 명과 함께 내려왔어요',
    lines: { start: '구름 사이로 내려가자!', good: ['무리가 늘었어요!', '좋아요!'], bad: ['먹구름이에요!', '천둥을 조심해요!'], combo: '하늘의 기운이 가득해요!', half: '절반 내려왔어요!', last: '신단수가 보여요!' } },
  // 1편 — 고조선 사람들의 보물 (그림 ↔ 이름 짝)
  sd1_mem: { game: 'memory', bg: 'sd1a', amb: 'dust', assets: ['card_back', 'card_front'], time: 55, lives: 4,
    cards: [{ f: 'side', id: 'cheonbu_sword', name: '비파형 동검' }, { f: 'relics', id: 'r1_5', name: '잔무늬 청동 거울' }, { f: 'relics', id: 'r1_3', name: '반달 돌칼' }, { f: 'side', id: 'dolmen', name: '고인돌' }, { f: 'side', id: 'cheonbu_bell', name: '청동 방울' }],
    winMsg: '고조선 보물의 이름을 모두 찾았어요',
    lines: { start: '그림과 이름을 짝지어 보세요!', good: ['맞아요!', '잘 기억했어요!'], bad: ['짝이 아니에요.', '다시 떠올려 봐요.'], combo: '기억력이 대단해요!', half: '절반 찾았어요!', last: '마지막 짝이에요!' } },
  // 2편 — 여윈 말을 튼튼하게 (먹이 받기)
  sd2_feed: { game: 'catch', bg: 'sd2c', amb: 'leaf', assets: ['ondal_basket', 'ondal_basket_happy', 'hay_bundle', 'bean_sack', 'golden_hay', 'rock', 'thorn_bush', 'rotten_hay', 'horse_thin', 'horse_strong'],
    catcher: ['ondal_basket', 'ondal_basket_happy'], ch: 220, catchY: 145, good: ['hay_bundle', 'bean_sack'], gold: 'golden_hay', bad: ['rock', 'thorn_bush', 'rotten_hay'], thrower: null, prog: ['horse_thin', 'horse_strong'],
    need: 20, time: 55, unit: '', label: '먹인 꼴', final: 12, goldSay: '귀한 약초다! 말이 기운을 차리겠어!', finalBanner: '먹이가 마구 쏟아져요!',
    winBanner: ['말이 튼튼해졌어요!', ''], winMsg: '여윈 말이 씩씩한 말이 되었어요', loseMsg: '말이 아직 배고파요',
    lines: { start: '좋은 꼴과 콩만 골라 받자!', good: ['잘 먹는구나!', '쑥쑥 자라라!'], bad: ['돌은 안 돼!', '상한 풀이잖아!'], combo: '말이 기뻐해요!', half: '말이 살이 올랐어요!', last: '조금만 더!' } },
  // 2편 — 배산 들판의 선봉 (말 달리기)
  sd2_charge: { game: 'dodge', bg: 'sd2t', amb: 'dust', assets: ['ondal_ride_top', 'barricade', 'mud_pit', 'goguryeo_flag', 'ally_riders', 'arrow_band', 'enemy_camp'],
    avatar: 'ondal_ride_top', avH: 150, rocks: ['barricade'], rockR: 28, pull: 'mud_pit', picks: ['goguryeo_flag'], pickH: 76, helper: ['ally_riders'], helperH: 120,
    wave: 'arrow_band', waveW: 460, waveFace: 'left', goal: 'enemy_camp', goalH: 300, need: 14, time: 55, unit: '깃발', from: '배산', to: '적진', bolt: false, dark: false,
    helpSay: '고구려 기병이 함께 달려요! 잠깐 무적이에요!', winBanner: '적진을 무너뜨렸어요!', winMsg: '온달이 앞장서 큰 공을 세웠어요',
    lines: { start: '앞장서서 달려라!', good: ['깃발을 높이 들어라!', '좋소!'], bad: ['목책이오!', '진흙에 빠지지 마시오!'], combo: '고구려 군사가 힘을 내오!', half: '절반 왔소!', last: '적진이 보이오!' } },
  // 3편 — 좋은 돌 고르기
  sd3_stone: { game: 'catch', bg: 'sd3c', amb: 'leaf', assets: ['asadal', 'asadal_happy', 'granite_block', 'granite_slab', 'perfect_stone', 'cracked_stone', 'mud_lump', 'broken_mallet'],
    catcher: ['asadal', 'asadal_happy'], ch: 220, catchY: 200, good: ['granite_block', 'granite_slab'], gold: 'perfect_stone', bad: ['cracked_stone', 'mud_lump', 'broken_mallet'], thrower: null,
    need: 18, time: 55, unit: '', label: '고른 돌', final: 11, goldSay: '흠 하나 없는 돌이오! 정말 귀하오!', finalBanner: '돌이 마구 굴러와요!',
    winBanner: ['좋은 돌을 다 골랐어요!', ''], winMsg: '탑을 쌓을 단단한 돌이 모였어요', loseMsg: '돌이 아직 모자라요',
    lines: { start: '단단한 돌만 골라 받으시오!', good: ['좋은 돌이오!', '단단하구려!'], bad: ['금 간 돌이오!', '흙덩이는 안 되오!'], combo: '석공의 눈이오!', half: '절반 모았소!', last: '조금만 더!' } },
  // 3편 — 탑 속에서 나온 보물 (남북국 시대 보물 짝)
  sd3_mem: { game: 'memory', bg: 'sd3a', amb: 'dust', assets: ['card_back', 'card_front'], time: 65, lives: 5,
    cards: [{ f: 'relics', id: 'r3_4', name: '무구정광 대다라니경' }, { f: 'side', id: 'sarira_case', name: '금동 사리함' }, { f: 'relics', id: 'r3_5', name: '성덕 대왕 신종' }, { f: 'relics', id: 'r3_1', name: '주령구' }, { f: 'relics', id: 'r3_3', name: '이불병좌상' }, { f: 'relics', id: 'r3_2', name: '발해 치미' }],
    winMsg: '남북국 시대 보물을 모두 전시했어요',
    lines: { start: '그림과 이름표를 짝지어 주시오!', good: ['맞소!', '훌륭하오!'], bad: ['짝이 아니오.', '다시 보시오.'], combo: '박물관이 빛나오!', half: '절반 전시했소!', last: '마지막 보물이오!' } },
  // 4편 — 경판 나무를 실어 나르다
  sd4_sea: { game: 'dodge', bg: 'sd4t', amb: 'dust', assets: ['log_boat', 'reef', 'whirl', 'cherry_log', 'goryeo_navy', 'wave_crest', 'ganghwa_dock'],
    avatar: 'log_boat', avH: 160, rocks: ['reef'], pull: 'whirl', picks: ['cherry_log'], pickH: 70, helper: ['goryeo_navy'], helperH: 120, goal: 'ganghwa_dock', goalH: 320,
    need: 16, time: 55, unit: '통나무', from: '섬', to: '남해', bolt: false, dark: false,
    helpSay: '고려 수군이 지켜 줘요! 잠깐 무적이에요!', winBanner: '나무를 다 실어 왔어요!', winMsg: '경판을 새길 나무가 모였어요',
    lines: { start: '바위와 소용돌이를 조심하시게!', good: ['좋은 나무일세!', '건졌네!'], bad: ['바위일세!', '배가 흔들리네!'], combo: '뱃사공 솜씨가 좋구먼!', half: '절반 왔네!', last: '항구가 보이네!' } },
  // 4편 — 해인사로 옮긴 경판 (상자 쌓기)
  sd4_box: { game: 'stack', bg: 'sd4c', amb: 'leaf', assets: ['crate_big', 'crate_mid', 'crate_small', 'scripture_bundle', 'lotus_lantern', 'crane_hook', 'monk'],
    plan: [['crate_big', 300], ['crate_big', 276], ['crate_mid', 236], ['crate_mid', 210], ['crate_small', 176], ['crate_small', 152], ['scripture_bundle', 118], ['lotus_lantern', 64, 120]],
    cheer: [['monk', 150, 140], ['monk', W - 150, 136, 1]], perfectSay: '스님도 감탄하오!', winBanner: '경판 상자를 다 쌓았어요!', winMsg: '경판이 해인사에 무사히 도착했어요', label: '쌓은 상자',
    lines: { start: '경판이 상하지 않게 살살!', good: ['좋네!', '반듯하구먼!'], bad: ['상자가 떨어졌네!', '천천히 하게!'], combo: '솜씨가 좋구먼!', half: '절반 쌓았네!', last: '마지막 연등일세!' } },
  // 5편 — 남양의 소리 나는 돌
  sd5_stone: { game: 'catch', bg: 'sd5c', amb: 'dust', assets: ['stone_worker', 'stone_worker_happy', 'gyeongseok', 'gyeongseok_gold', 'plain_rock', 'cracked_slab', 'mud_lump'],
    catcher: ['stone_worker', 'stone_worker_happy'], ch: 220, catchY: 200, good: ['gyeongseok'], gold: 'gyeongseok_gold', bad: ['plain_rock', 'cracked_slab', 'mud_lump'], thrower: null, note: 'stone',
    need: 16, time: 55, unit: '', label: '경석', final: 10, goldSay: '맑은 소리가 나는 최고의 경석이오!', finalBanner: '돌이 마구 쏟아져요!',
    winBanner: ['경석을 다 모았어요!', ''], winMsg: '편경을 만들 경석이 모였어요', loseMsg: '경석이 아직 모자라요',
    lines: { start: '소리 맑은 경석만 모으시오!', good: ['맑은 소리요!', '좋은 돌이오!'], bad: ['그냥 돌이오!', '깨진 돌이오!'], combo: '귀가 밝구려!', half: '절반 모았소!', last: '조금만 더!' } },
  // 5편 — 세종이 만든 음악 (종묘에서 연주)
  sd5_jongmyo: { game: 'rhythm', bg: 'sd5r', amb: 'petal', assets: ['pyeonjong', 'jeolgo', 'bak', 'daegeum', 'akgong1', 'akgong2', 'akgong3'],
    song: [262, 294, 330, 392, 330, 294, 262, 220, 262, 294, 330, 294, 262, 220, 196, 220, 262, 330, 392, 440, 392, 330, 294, 262, 294, 330, 294, 262, 220, 262],
    bpm: [84, 100], hi: 300, inst: ['pyeonjong', 'bak', 'daegeum', 'jeolgo'], kind: ['stone', 'drum', 'reed', 'drum'], col: ['#ffd24a', '#e8b878', '#7ad0ff', '#ff7a5a'],
    perf: [['akgong1', 118, 230], ['akgong2', W - 188, 220], ['akgong3', W - 66, 220]], need: 0.8, fun: '어울림', party: '종묘에 음악이 울려 퍼져요!', speedUp: '더 힘차게!',
    lines: { start: '박자를 놓치지 마시오!', good: ['좋소!', '어울리오!'], bad: ['박자를 들으시오.', '괜찮소, 다음 음이오!'], combo: '소리가 하나로 어울리오!', half: '이제 더 힘차게!', last: '마지막 가락이오!' } },
  // 6편 — 건입포 객주의 장사
  sd6_trade: { game: 'catch', bg: 'sd6c', amb: 'dust', assets: ['mandeok_basket', 'mandeok_happy', 'seaweed', 'abalone', 'coin_string', 'rotten_fish', 'crab', 'rock'],
    catcher: ['mandeok_basket', 'mandeok_happy'], ch: 220, catchY: 200, good: ['seaweed', 'abalone'], gold: 'coin_string', bad: ['rotten_fish', 'crab', 'rock'], thrower: null,
    need: 20, time: 55, unit: '', label: '좋은 물건', final: 12, goldSay: '큰 거래예요! 엽전 꾸러미!', finalBanner: '배가 잔뜩 들어왔어요!',
    winBanner: ['장사가 잘됐어요!', ''], winMsg: '김만덕은 제주의 큰 상인이 되었어요', loseMsg: '물건이 아직 모자라요',
    lines: { start: '좋은 물건만 골라요!', good: ['좋은 미역이에요!', '잘 골랐어요!'], bad: ['상했잖아요!', '게한테 물리겠어요!'], combo: '장사 솜씨가 대단해요!', half: '절반 모았어요!', last: '조금만 더!' } },
  // 6편 — 나눔의 쌀가마
  sd6_rice: { game: 'stack', bg: 'sd6r', amb: 'leaf', assets: ['rice_bale', 'ricesack', 'rice_bowl', 'crane_hook', 'villager1', 'villager2'],
    plan: [['rice_bale', 300, 150], ['rice_bale', 272, 140], ['ricesack', 230, 120], ['rice_bale', 236, 130], ['ricesack', 196, 110], ['rice_bale', 196, 110], ['ricesack', 160, 100], ['rice_bowl', 110, 80]],
    cheer: [['villager1', 140, 170], ['villager2', W - 140, 170, 1]], perfectSay: '한 톨도 안 흘렸어요!', winBanner: '쌀가마를 다 쌓았어요!', winMsg: '굶주린 사람들에게 쌀을 나누었어요', label: '쌓은 쌀가마',
    lines: { start: '쌀가마를 차곡차곡!', good: ['좋아요!', '반듯해요!'], bad: ['쌀가마가 떨어졌어요!', '천천히 해요!'], combo: '모두가 기뻐해요!', half: '절반 쌓았어요!', last: '마지막 밥그릇이에요!' } },
  // 7편 — 활자를 짜라 (원고와 다른 활자 찾기)
  sd7_type: { game: 'spot', bg: 'sd7g', amb: 'dust', assets: ['brush_red', 'composing_stick'], style: 'metal', timer: 'bar', t0: 75, left: '원고', right: '활자판', label: '활자판', fixLabel: '고친 활자',
    look: { '은': '온', '온': '은', '에': '애', '애': '에', '의': '위', '위': '의', '임': '입', '입': '임', '을': '울', '울': '을', '하': '히', '히': '하', '노': '누', '누': '노', '라': '러', '러': '라', '민': '빈', '빈': '민', '民': '氏', '氏': '民', '主': '王', '王': '主', '自': '目', '目': '自', '宣': '宜', '宜': '宣', '我': '找', '找': '我', '國': '圖', '圖': '國' },
    boards: [[5, 5, 2], [5, 6, 3], [6, 6, 3], [6, 7, 4]], mirrorSay: '진짜 활자는 글자가 거꾸로 새겨져 있소!',
    winBanner: '조판 끝!', winMsg: '틀린 활자를 모두 바로잡았어요', loseMsg: '시간이 다 됐어요',
    lines: { start: '원고와 활자판을 잘 견주어 보시오.', good: ['찾았소!', '눈이 밝구려!'], bad: ['그건 맞는 활자요.', '서두르지 마시오.'], combo: '조판의 달인이오!', half: '절반 넘었소!', last: '마지막 판이오!' } },
  // 7편 — 3월 1일 아침 (선언서를 들고 탑골공원까지)
  sd7_run: { game: 'dodge', bg: 'sd7t', amb: 'dust', assets: ['student_run_top', 'police_f', 'papers', 'friend_top', 'tram_band', 'tapgol_gate'],
    avatar: 'student_run_top', avH: 120, rocks: ['police_f'], rockR: 44, pull: null, picks: ['papers'], pickH: 62, helper: ['friend_top'], helperH: 110,
    wave: 'tram_band', waveW: 520, waveFace: 'left', goal: 'tapgol_gate', goalH: 300, need: 16, time: 55, unit: '선언서', from: '보성사', to: '탑골공원', bolt: false, dark: false,
    helpSay: '친구들이 함께 달려요! 잠깐 무적이에요!', winBanner: '탑골공원에 닿았어요!', winMsg: '선언서가 사람들 손에 전해졌어요',
    lines: { start: '순사를 피해 달리시오!', good: ['선언서를 챙겼소!', '좋소!'], bad: ['순사요!', '전차를 조심하시오!'], combo: '거리가 들썩이오!', half: '절반 왔소!', last: '탑골공원이 보이오!' } },
  // 8편 — 먼 마을로 가는 진료
  sd8_road: { game: 'dodge', bg: 'sd8t', amb: 'dust', assets: ['jeep_up', 'termite_mound', 'mud_hole', 'medicine_box', 'kids_top', 'cattle_band', 'clinic_hut'],
    avatar: 'jeep_up', avH: 150, rocks: ['termite_mound'], rockR: 40, pull: 'mud_hole', picks: ['medicine_box'], pickH: 60, helper: ['kids_top'], helperH: 110,
    wave: 'cattle_band', waveW: 520, waveFace: 'left', goal: 'clinic_hut', goalH: 280, need: 15, time: 55, unit: '약 상자', from: '톤즈', to: '마을', bolt: false, dark: false,
    helpSay: '아이들이 길을 알려 줘요! 잠깐 무적이에요!', winBanner: '마을에 도착했어요!', winMsg: '아픈 사람들이 약을 받았어요',
    lines: { start: '흰개미 언덕을 조심하자!', good: ['약 상자다!', '좋아!'], bad: ['흰개미 언덕이야!', '진흙탕이야!'], combo: '마을 사람들이 기다려!', half: '절반 왔어!', last: '마을이 보여!' } },
  // 8편 — 함께 짓는 학교
  sd8_school: { game: 'stack', bg: 'sd8c', amb: 'dust', assets: ['brick_wall_a', 'brick_wall_b', 'tin_roof', 'school_sign', 'crane_hook', 'kid_trumpet', 'kid_drum'],
    plan: [['brick_wall_a', 330], ['brick_wall_b', 320], ['brick_wall_a', 310], ['brick_wall_b', 300], ['tin_roof', 350, 150], ['school_sign', 110, 120]],
    cheer: [['kid_trumpet', 130, 190], ['kid_drum', W - 130, 180, 1]], perfectSay: '아이들이 박수를 쳐요!', winBanner: '학교를 다 지었어요!', winMsg: '아이들이 공부할 학교가 생겼어요', label: '쌓은 벽', gustFrom: 1,
    lines: { start: '벽을 반듯하게 올리자!', good: ['좋아!', '반듯해!'], bad: ['벽이 떨어졌어!', '천천히!'], combo: '모두 신이 났어!', half: '절반 올렸어!', last: '마지막 간판이야!' } },
  // 9편 — 누리호 조립
  sd9_build: { game: 'stack', bg: 'sd9c', amb: 'dust', assets: ['erector_base', 'nuri1', 'interstage1', 'nuri2', 'interstage2', 'nuri3', 'crane_hook', 'engineer1', 'engineer2'],
    plan: [['erector_base', 330, 120], ['nuri1', 92, 240], ['interstage1', 92, 70], ['nuri2', 86, 190], ['interstage2', 84, 60], ['nuri3', 80, 170]],
    cheer: [['engineer1', 150, 180], ['engineer2', W - 150, 175, 1]], tol: 0.34, perfectSay: '오차 0밀리미터!', winBanner: '누리호 조립 완료!', winMsg: '누리호가 발사대에 섰어요', label: '조립한 부품', halfAt: 3,
    lines: { start: '크레인이 흔들리는 박자를 봐요!', good: ['정확해요!', '좋아요!'], bad: ['부품이 떨어졌어요!', '천천히요!'], combo: '완벽한 조립이에요!', half: '절반 조립했어요!', last: '마지막 3단이에요!' } },
  // 9편 — 궤도 위의 위성
  sd9_orbit: { game: 'dodge', bg: 'sd9t', amb: 'stars', assets: ['satellite', 'space_debris', 'meteor', 'junk_sat', 'data_orb', 'helper_drone', 'flare_band'],
    avatar: 'satellite', avH: 120, rocks: ['space_debris', 'meteor', 'junk_sat'], rockR: 38, pull: null, picks: ['data_orb'], pickH: 60, helper: ['helper_drone'], helperH: 90,
    wave: 'flare_band', waveW: 520, waveFace: 'left', goal: null, need: 16, time: 55, unit: '신호', from: '발사', to: '궤도', bolt: false, dark: false,
    helpSay: '수리 드론이 지켜 줘요! 잠깐 무적이에요!', winBanner: '지상국과 교신 성공!', winMsg: '위성이 지구로 신호를 보냈어요',
    lines: { start: '우주 쓰레기를 피해요!', good: ['신호 수신!', '좋아요!'], bad: ['우주 쓰레기예요!', '운석이에요!'], combo: '완벽한 교신이에요!', half: '절반 보냈어요!', last: '마지막 신호예요!' } },
  // 10편 — 하늘의 신호를 잡아라
  sd10_dish: { game: 'catch', bg: 'sd10c', amb: 'stars', assets: ['radio_dish', 'signal_green', 'signal_blue', 'signal_gold', 'noise_red', 'junk_sat', 'meteor'],
    catcher: ['radio_dish'], ch: 200, catchY: 170, good: ['signal_green', 'signal_blue'], gold: 'signal_gold', bad: ['noise_red', 'junk_sat', 'meteor'], thrower: null,
    need: 20, time: 55, unit: '', label: '받은 신호', final: 12, goldSay: '황금 신호예요! 다 끌어당겨요!', finalBanner: '신호가 쏟아져요!',
    winBanner: ['신호를 다 받았어요!', ''], winMsg: '은하 너머의 신호를 모두 받았어요', loseMsg: '신호가 아직 모자라요',
    lines: { start: '신호를 받아요!', good: ['신호 수신!', '좋아요!'], bad: ['잡음이에요!', '우주 쓰레기예요!'], combo: '전파 망원경이 빛나요!', half: '절반 받았어요!', last: '조금만 더!' } },
  // 10편 — 음악으로 나누는 인사
  sd10_jam: { game: 'rhythm', bg: 'sd10r', amb: 'stars', assets: ['alien_drum', 'crystal_bell', 'space_horn', 'synth_orb', 'alien', 'alien2', 'alien3'],
    song: [392, 440, 392, 330, 392, 523, 494, 440, 392, 330, 294, 330, 392, 330, 294, 262, 294, 330, 392, 440, 523, 440, 392, 330, 294, 330, 294, 262, 294, 262],
    bpm: [110, 130], hi: 350, inst: ['crystal_bell', 'alien_drum', 'synth_orb', 'space_horn'], kind: ['stone', 'drum', 'reed', 'brass'], col: ['#ff9ad8', '#7ad0ff', '#c98aff', '#ffd24a'],
    perf: [['alien2', 118, 190], ['alien3', W - 128, 190]], need: 0.8, fun: '우정', party: '우주가 춤춰요!', speedUp: '더 신나게!',
    lines: { start: '외계 친구들과 박자를 맞춰요!', good: ['멋져요!', '통했어요!'], bad: ['괜찮아요, 다음 음표!', '박자를 들어 봐요!'], combo: '우주가 들썩여요!', half: '이제 더 신나게!', last: '마지막 가락이에요!' } },
};

const GAMES = { memory: gMemory, catch: gCatch, target: gTarget, stack: gStack, spot: gSpot, simon: gSimon, dodge: gDodge, stealth: gStealth, rhythm: gRhythm, launch: gLaunch, decode: gDecode };
export const SIDE_GAMES = Object.keys(GAMES);
