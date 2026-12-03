// =============================================================
//  군사 대응 — 삼국지12식 전술 전투 (실시간 + 일시정지 명령)
//  부대(창병·기병·궁병) · 병과 상성 · 숲 · 거점 점령 · 장수 전법 · 비책 · 본진 함락
//  그림: img/units/{set}_{type}.png · img/battle/{ground,tree,fort}_{set}.png (픽셀랩)
// =============================================================
import { sfx } from './audio.js?v=202612040137';
import { imageSrc } from './images.js?v=202612040137';

const W = 960, H = 540;
const TYPES = {
  spear: { name: ['창병', '창병', '보병', '로봇병'], speed: 40, range: 24, atk: 1.0, def: 1.15 },
  cav:   { name: ['기병', '기병', '기갑', '호버 전차'], speed: 66, range: 24, atk: 1.15, def: 0.9 },
  bow:   { name: ['궁병', '궁병', '포병', '레이저 포대'], speed: 34, range: 150, atk: 0.85, def: 0.8 },
};
const COUNTER = { spear: { cav: 1.5, bow: 0.8 }, cav: { bow: 1.5, spear: 0.7 }, bow: { spear: 1.3, cav: 0.8 } };
const TACTIC = { spear: '창 돌격', cav: '돌파', bow: '일제 사격' };
const HERO_TACTIC = {
  h_euljimundeok: '살수의 계', h_gangamchan: '귀주 협공', h_yisunsin: '학익진', h_gwanggaeto: '정복 돌격', h_kimyusin: '화랑 돌격',
  h_gwonyul: '행주 투석', h_gyebaek: '결사대', h_choemuseon: '화포 공격', h_jumong: '신궁', h_yiseonggye: '신궁', h_daejoyoung: '천문령 돌격',
};
const PLANS = [
  { id: 'fire', name: '화계', cost: 5, area: true },
  { id: 'rally', name: '사기 진작', cost: 3 },
  { id: 'ambush', name: '복병', cost: 5, area: true },
];
// 시대 → 그림 묶음 (0 옛날 · 1 조선 · 2 근현대 · 3 우주)
export const unitSet = era => era <= 4 ? 0 : era <= 7 ? 1 : era <= 8 ? 2 : 3;

const loadImg = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
// 적군 그림: 붉은빛을 입힌 사본
function tinted(img, col) {
  if (!img) return null;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
  g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  return c;
}
function mirror(img) {
  if (!img) return null;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
  g.translate(img.width, 0); g.scale(-1, 1); g.drawImage(img, 0, 0); return c;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

/**
 * cfg: { title, era, lvl(1~10), ease(0~1), hearts, leaders:[{name, heroId, img}], foe:{name, img}, fallback:{me(f), foe(f)}, onEnd(win, info) }
 */
export async function runWar(cfg) {
  const set = unitSet(cfg.era), ease = clamp(cfg.ease ?? 0.5, 0, 1), lvl = cfg.lvl || cfg.era;
  // ---------- 그림 불러오기 ----------
  const pic = {};
  const want = { ground: ['battle', `ground_${set}`], tree: ['battle', `tree_${set}`], fort: ['battle', `fort_${set}`], baseMe: ['battle', `base_${set}`] };
  for (const t of Object.keys(TYPES)) want['u_' + t] = ['units', `${set}_${t}`];
  await Promise.all(Object.entries(want).map(async ([k, [f, id]]) => { pic[k] = await loadImg(imageSrc(f, id)); }));
  const SP = {};
  for (const t of Object.keys(TYPES)) {
    const base = pic['u_' + t] || cfg.fallback?.(t);
    SP[t] = [base, mirror(tinted(base, 'rgba(220,40,30,.28)'))];
  }
  const leaderImgs = await Promise.all((cfg.leaders || []).map(l => loadImg(l.img)));
  const foeImg = await loadImg(cfg.foe?.img);
  const baseFoe = pic.baseMe ? mirror(tinted(pic.baseMe, 'rgba(200,40,30,.25)')) : null;

  // ---------- 판 만들기 ----------
  const forts = [{ x: 480, y: 112 }, { x: 480, y: 270 }, { x: 480, y: 428 }].map(f => ({ ...f, owner: -1, prog: 0, who: -1 }));
  const forests = [];
  for (let i = 0; i < 5; i++) {
    let f, ok = false;
    for (let t = 0; t < 30 && !ok; t++) { f = { x: rnd(240, 720), y: rnd(60, 480), r: rnd(40, 58) }; ok = forts.every(o => dist(o, f) > f.r + 46) && forests.every(o => dist(o, f) > o.r + f.r); }
    if (ok) { f.trees = Array.from({ length: 5 }, () => ({ dx: rnd(-f.r * 0.6, f.r * 0.6), dy: rnd(-f.r * 0.5, f.r * 0.5), s: rnd(0.8, 1.1) })).sort((a, b) => a.dy - b.dy); forests.push(f); }
  }
  const inForest = p => forests.some(f => Math.hypot((p.x - f.x) / f.r, (p.y - f.y) / (f.r * 0.8)) < 1);
  const bases = [
    { side: 0, x: 62, y: 270, hp: 0, max: 5200 + (cfg.hearts || 5) * 420 },
    { side: 1, x: 898, y: 270, hp: 0, max: 4200 + lvl * 520 },
  ];
  bases.forEach(b => { b.hp = b.max; b.cd = 0; });
  const units = [];
  let uid = 0;
  const mk = (side, type, troops, x, y, lead) => {
    const u = { id: ++uid, side, type, troops, max: troops, x, y, tx: null, ty: null, target: null, gauge: side ? 10 : 30, cd: 0, buff: 0, buffT: 0, stun: 0, flash: 0, face: side ? -1 : 1, walk: 0, lead: lead || {}, alive: true };
    units.push(u); return u;
  };
  // 우리 부대
  const myN = clamp(3 + (cfg.titled ? 1 : 0) + ((cfg.hearts || 5) >= 6 ? 1 : 0) + (ease > 0.6 ? 1 : 0), 3, 5);
  const myTypes = ['spear', 'bow', 'cav', 'spear', 'bow'];
  const ys = [270, 170, 370, 90, 450];
  for (let i = 0; i < myN; i++) {
    const L = cfg.leaders?.[i]; const lead = L ? { name: L.name, heroId: L.heroId, img: leaderImgs[i] } : { name: `${i + 1}부대` };
    mk(0, myTypes[i], Math.round(2000 + lvl * 110 + 1400 * ease + (L?.heroId ? 400 : 0)), 150, ys[i], lead);
  }
  // 적 부대
  const foeN = clamp(3 + Math.floor(lvl / 4) + (ease < 0.4 ? 1 : 0), 3, 6);
  const foeTypes = ['spear', 'cav', 'bow', 'spear', 'bow', 'cav', 'spear'];
  for (let i = 0; i < foeN; i++) mk(1, foeTypes[i], Math.round(1900 + lvl * 130 + (1 - ease) * 1100), 790 - (i % 2) * 40, 270 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * 78), { name: `${cfg.foe?.name || '적'} ${i + 1}대` });
  const boss = mk(1, 'spear', Math.round((2000 + lvl * 200) * (1.3 - ease * 0.3)), 850, 270, { name: cfg.foe?.name || '적장', img: foeImg, boss: true });
  const foeAtk = 0.9 + (1 - ease) * 0.35;
  if (window.__warDebug) window.__warState = { units, bases, forts, set: v => { speed = v; }, tac: u => useTactic(u), plan: (id, x, y) => castPlan(PLANS.find(p => p.id === id), x, y), jr: () => jr };

  // ---------- 화면 ----------
  const root = document.createElement('div'); root.className = 'war'; root.id = 'war';
  root.innerHTML = `<div class="war-top">
      <div class="wb me"><b>본진</b><i><em id="wbMe"></em></i></div>
      <div class="wt"><span id="wTime">4:00</span><button id="wPause" class="wbtn">⏸</button><button id="wSpeed" class="wbtn">1×</button></div>
      <div class="wb foe"><i><em id="wbFoe"></em></i><b>${esc(cfg.foe?.name || '적 본진')}</b></div>
    </div>
    <div class="war-stage"><canvas id="wCv" width="${W}" height="${H}"></canvas><div class="war-paused hidden" id="wPaused">일시 정지</div></div>
    <div class="war-bot"><div class="war-units" id="wUnits"></div>
      <div class="war-plans"><div class="wjr"><span>지략</span><i><em id="wJr"></em></i><b id="wJrN">0</b></div><div class="wpl" id="wPlans"></div></div></div>`;
  document.body.appendChild(root);
  const cv = root.querySelector('#wCv'), g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const $ = id => root.querySelector('#' + id);
  const fitCv = () => { const st = cv.parentElement, w = st.clientWidth - 8, h = st.clientHeight - 8, k = Math.min(w / W, h / H); cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; };
  window.addEventListener('resize', fitCv);
  let paused = false, speed = 1, time = 240, jr = 3, sel = units.find(u => u.side === 0), planMode = null, over = false, fx = [], fires = [], tAcc = 0, aiT = 0;
  const mine = () => units.filter(u => u.side === 0 && u.alive), foes = () => units.filter(u => u.side === 1 && u.alive);

  // 아래 부대 카드
  const cardHtml = u => `<button class="wu ${u === sel ? 'on' : ''} ${u.alive ? '' : 'dead'}" data-u="${u.id}">
      ${u.lead.img ? `<img src="${u.lead.img.src}" alt="">` : `<span class="wu-t t-${u.type}"></span>`}
      <div><b>${esc(u.lead.name)}</b><small>${TYPES[u.type].name[set]}</small>
      <i class="tb"><em style="width:${u.troops / u.max * 100}%"></em></i><i class="gb"><em style="width:${u.gauge}%"></em></i></div>
      <span class="wu-tac ${u.gauge >= 100 ? 'ready' : ''}" data-tac="${u.id}">${HERO_TACTIC[u.lead.heroId] || TACTIC[u.type]}</span></button>`;
  const drawCards = () => {
    $('wUnits').innerHTML = units.filter(u => u.side === 0).map(cardHtml).join('');
    $('wPlans').innerHTML = PLANS.map(p => `<button class="wpb ${planMode === p.id ? 'on' : ''}" data-p="${p.id}" ${jr < p.cost ? 'disabled' : ''}><b>${p.name}</b><small>${p.cost}</small></button>`).join('');
  };
  const updHud = () => {
    $('wbMe').style.width = bases[0].hp / bases[0].max * 100 + '%'; $('wbFoe').style.width = bases[1].hp / bases[1].max * 100 + '%';
    const t = Math.max(0, Math.ceil(time)); $('wTime').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    $('wJr').style.width = Math.min(100, (jr % 1) * 100) + '%'; $('wJrN').textContent = Math.floor(jr);
    for (const u of units.filter(u => u.side === 0)) {
      const el = root.querySelector(`[data-u="${u.id}"]`); if (!el) continue;
      el.classList.toggle('on', u === sel); el.classList.toggle('dead', !u.alive);
      el.querySelector('.tb em').style.width = u.troops / u.max * 100 + '%'; el.querySelector('.gb em').style.width = u.gauge + '%';
      el.querySelector('.wu-tac').classList.toggle('ready', u.gauge >= 100 && u.alive);
    }
    root.querySelectorAll('[data-p]').forEach(b => { const p = PLANS.find(x => x.id === b.dataset.p); b.disabled = jr < p.cost; b.classList.toggle('on', planMode === p.id); });
  };
  drawCards(); fitCv(); requestAnimationFrame(fitCv);
  $('wUnits').onclick = e => {
    const tac = e.target.closest('[data-tac]'); const card = e.target.closest('[data-u]'); if (!card) return;
    const u = units.find(x => x.id === +card.dataset.u); if (!u?.alive) return;
    sel = u; sfx('click');
    if (tac && u.gauge >= 100) useTactic(u);
    updHud();
  };
  $('wPlans').onclick = e => {
    const b = e.target.closest('[data-p]'); if (!b || b.disabled) return;
    const p = PLANS.find(x => x.id === b.dataset.p); sfx('click');
    if (!p.area) { castPlan(p, 0, 0); return; }
    planMode = planMode === p.id ? null : p.id; updHud();
  };
  $('wPause').onclick = () => { paused = !paused; $('wPause').textContent = paused ? '▶' : '⏸'; $('wPaused').classList.toggle('hidden', !paused); sfx('click'); };
  $('wSpeed').onclick = () => { speed = speed === 1 ? 2 : 1; $('wSpeed').textContent = speed + '×'; sfx('click'); };
  const onKey = e => { if (e.code === 'Space') { e.preventDefault(); $('wPause').click(); } if (/^Digit[1-5]$/.test(e.code)) { const u = units.filter(x => x.side === 0)[+e.code.slice(5) - 1]; if (u?.alive) { sel = u; updHud(); } } };
  window.addEventListener('keydown', onKey);

  // 지도 누르기: 내 부대 → 고르기 · 적/본진 → 공격 · 땅 → 이동 · 비책 → 그 자리에
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
  cv.addEventListener('pointerdown', e => {
    if (over) return; const p = pos(e);
    if (planMode) { const pl = PLANS.find(x => x.id === planMode); if (jr >= pl.cost) castPlan(pl, p.x, p.y); planMode = null; updHud(); return; }
    const hitMine = mine().find(u => Math.abs(u.x - p.x) < 26 && Math.abs(u.y - 8 - p.y) < 26);
    if (hitMine) { sel = hitMine; sfx('click'); updHud(); return; }
    if (!sel?.alive) return;
    const hitFoe = foes().find(u => Math.abs(u.x - p.x) < 28 && Math.abs(u.y - 8 - p.y) < 28);
    if (hitFoe) { sel.target = hitFoe; sel.tx = null; mark(hitFoe.x, hitFoe.y, '#ff5040'); sfx('click'); return; }
    if (dist(p, bases[1]) < 60) { sel.target = bases[1]; sel.tx = null; mark(bases[1].x, bases[1].y, '#ff5040'); sfx('click'); return; }
    sel.target = null; sel.tx = clamp(p.x, 20, W - 20); sel.ty = clamp(p.y, 30, H - 14); mark(sel.tx, sel.ty, '#ffe066'); sfx('click');
  });
  const mark = (x, y, c) => fx.push({ k: 'mark', x, y, c, t: 0.6, life: 0.6 });

  // ---------- 싸움 규칙 ----------
  const atkMult = u => {
    let m = 1 + u.buff;
    for (const f of forts) if (f.owner === u.side && dist(f, u) < 160) m += 0.15;
    if (u.lead.heroId) m += 0.12;
    return m * (u.side ? foeAtk : 1);
  };
  const hurt = (target, dmg, from) => {
    if (target.max && target.side !== undefined && target.troops !== undefined) {
      let d = dmg / TYPES[target.type].def; if (target.type === 'bow' && inForest(target)) d /= 1.4;
      target.troops -= d; target.flash = 0.15;
      if (from) from.gauge = Math.min(100, from.gauge + d / 45);
      if (target.troops <= 0 && target.alive) {
        target.alive = false; target.troops = 0; fx.push({ k: 'boom', x: target.x, y: target.y, t: 0.8, life: 0.8 });
        sfx(target.side ? 'coin' : 'wrong');
        if (target === sel) sel = mine()[0] || null;
        updHud();
      }
    } else { target.hp -= dmg * 0.55; target.flash = 0.15; }
  };
  const dps = (u, v) => 0.7 * (10 + u.troops / 55) * TYPES[u.type].atk * (v.type ? (COUNTER[u.type][v.type] || 1) : 1.2) * atkMult(u);
  function useTactic(u) {
    if (u.gauge < 100 || !u.alive) return;
    const hero = HERO_TACTIC[u.lead.heroId], pw = hero ? 1.4 : 1;
    const tgt = u.target?.alive !== false && u.target ? u.target : nearest(u, u.side ? mine() : foes(), 400) || (u.side ? bases[0] : bases[1]);
    u.gauge = 0; sfx('fever');
    fx.push({ k: 'name', x: u.x, y: u.y - 46, text: hero || TACTIC[u.type], side: u.side, t: 1.4, life: 1.4 });
    if (u.type === 'spear') { hurt(tgt, 420 * pw, u); if (tgt.type) { tgt.stun = 1.2; const a = Math.atan2(tgt.y - u.y, tgt.x - u.x); tgt.x = clamp(tgt.x + Math.cos(a) * 26, 20, W - 20); tgt.y = clamp(tgt.y + Math.sin(a) * 26, 30, H - 14); } fx.push({ k: 'slash', x: tgt.x, y: tgt.y, t: 0.5, life: 0.5 }); }
    else if (u.type === 'cav') {
      const a = Math.atan2(tgt.y - u.y, tgt.x - u.x), L = Math.min(170, dist(u, tgt) + 40);
      const ex = clamp(u.x + Math.cos(a) * L, 20, W - 20), ey = clamp(u.y + Math.sin(a) * L, 30, H - 14);
      for (const v of (u.side ? mine() : foes())) { const t = ((v.x - u.x) * (ex - u.x) + (v.y - u.y) * (ey - u.y)) / (L * L); if (t < 0 || t > 1) continue; const px = u.x + (ex - u.x) * t, py = u.y + (ey - u.y) * t; if (Math.hypot(v.x - px, v.y - py) < 36) hurt(v, 330 * pw, u); }
      fx.push({ k: 'dash', x: u.x, y: u.y, x2: ex, y2: ey, t: 0.5, life: 0.5 }); u.x = ex; u.y = ey;
    } else {
      for (const v of (u.side ? mine() : foes())) if (dist(v, tgt) < 70) hurt(v, 300 * pw, u);
      if (!tgt.type) hurt(tgt, 300 * pw, u);
      for (let i = 0; i < 14; i++) fx.push({ k: 'arrow', x: u.x, y: u.y - 10, x2: tgt.x + rnd(-50, 50), y2: tgt.y + rnd(-40, 40), t: 0.5 + i * 0.02, life: 0.5 + i * 0.02 });
    }
  }
  function castPlan(p, x, y) {
    if (jr < p.cost) return; jr -= p.cost; sfx('fever');
    if (p.id === 'fire') { fires.push({ x, y, r: 70, t: 6, side: 0 }); }
    else if (p.id === 'rally') { for (const u of mine()) { u.troops = Math.min(u.max, u.troops + u.max * 0.12); u.buff = 0.25; u.buffT = 10; fx.push({ k: 'up', x: u.x, y: u.y - 30, t: 1, life: 1 }); } }
    else if (p.id === 'ambush') {
      const f = forests.slice().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      const at = f && Math.hypot(f.x - x, f.y - y) < 160 ? f : { x: clamp(x, 120, 520), y };
      const u = mk(0, 'spear', 1700, at.x, at.y, { name: '복병' }); u.gauge = 60; fx.push({ k: 'boom', x: at.x, y: at.y, t: 0.6, life: 0.6 });
      drawCards();
    }
    updHud();
  }
  const nearest = (u, list, max = 1e9) => { let b = null, bd = max; for (const v of list) { const d = dist(u, v); if (d < bd) { bd = d; b = v; } } return b; };

  // 적 생각 (0.7초마다)
  function ai() {
    const ms = mine();
    for (const u of foes()) {
      if (u.stun > 0) continue;
      if (u.lead.boss && time > 150 && !ms.some(m => dist(m, bases[1]) < 260)) { u.target = null; u.tx = null; continue; }
      const near = nearest(u, ms, u.type === 'bow' ? 300 : 260);
      if (near) { u.target = near; u.tx = null; }
      else {
        const f = forts.filter(f => f.owner !== 1).sort((a, b) => dist(a, u) - dist(b, u))[0];
        if (f && dist(f, u) < 420 && Math.random() < 0.7) { u.target = null; u.tx = f.x + rnd(-20, 20); u.ty = f.y + rnd(-20, 20); }
        else { u.target = bases[0]; u.tx = null; }
      }
      if (u.gauge >= 100 && u.target && dist(u, u.target) < TYPES[u.type].range + 60) useTactic(u);
    }
    // 우리 부대: 쉬고 있으면 가까운 적과 싸워요
    for (const u of ms) if (!u.target && u.tx === null) { const n = nearest(u, foes(), 130); if (n) u.target = n; }
    if (ease < 0.4 && Math.random() < 0.02 && ms.length) { const t = ms[Math.floor(Math.random() * ms.length)]; fires.push({ x: t.x, y: t.y, r: 60, t: 5, side: 1 }); fx.push({ k: 'name', x: t.x, y: t.y - 40, text: '적의 화계!', side: 1, t: 1.4, life: 1.4 }); }
  }

  function step(dt) {
    time -= dt; jr = Math.min(10, jr + dt * (0.3 + 0.2 * forts.filter(f => f.owner === 0).length));
    aiT -= dt; if (aiT <= 0) { aiT = 0.7; ai(); }
    for (const u of units) {
      if (!u.alive) continue;
      u.flash = Math.max(0, u.flash - dt); u.stun = Math.max(0, u.stun - dt); u.gauge = Math.min(100, u.gauge + dt * 5);
      if (u.buffT > 0) { u.buffT -= dt; if (u.buffT <= 0) u.buff = 0; }
      if (u.stun > 0) continue;
      const T = TYPES[u.type]; let sp = T.speed * (u.type === 'cav' && inForest(u) ? 0.55 : 1);
      let goal = null, fighting = false;
      if (u.target) {
        if (u.target.alive === false || (u.target.hp !== undefined && u.target.hp <= 0)) u.target = null;
        else {
          const rng = T.range + (u.target.type ? 0 : 30), d = dist(u, u.target);
          if (d <= rng) {
            fighting = true; u.face = u.target.x >= u.x ? 1 : -1;
            u.cd -= dt;
            if (u.cd <= 0) { u.cd = u.type === 'bow' ? 1.1 : 0.6; const dmg = dps(u, u.target) * (u.type === 'bow' ? 1.1 : 0.6); hurt(u.target, dmg, u);
              if (u.type === 'bow') fx.push({ k: 'arrow', x: u.x, y: u.y - 10, x2: u.target.x, y2: u.target.y - 6, t: 0.35, life: 0.35 }); else fx.push({ k: 'hit', x: (u.x + u.target.x) / 2, y: (u.y + u.target.y) / 2 - 8, t: 0.25, life: 0.25 }); }
          } else goal = u.target;
        }
      } else if (u.tx !== null) { goal = { x: u.tx, y: u.ty }; if (dist(u, goal) < 4) { u.tx = null; goal = null; } }
      if (goal && !fighting) {
        const a = Math.atan2(goal.y - u.y, goal.x - u.x); u.x += Math.cos(a) * sp * dt; u.y += Math.sin(a) * sp * dt;
        u.face = Math.cos(a) >= 0 ? 1 : -1; u.walk += dt * 8;
      }
      // 서로 겹치지 않게 살짝 밀기
      for (const v of units) if (v !== u && v.alive) { const d = dist(u, v); if (d < 30 && d > 0.01) { u.x += (u.x - v.x) / d * (30 - d) * 0.5 * dt * 6; u.y += (u.y - v.y) / d * (30 - d) * 0.5 * dt * 6; } }
      u.x = clamp(u.x, 20, W - 20); u.y = clamp(u.y, 30, H - 14);
    }
    // 본진의 화살
    for (const b of bases) {
      b.flash = Math.max(0, (b.flash || 0) - dt); b.cd -= dt;
      const n = nearest(b, b.side ? mine() : foes(), 130);
      if (n && b.cd <= 0) { b.cd = 0.9; hurt(n, 38, null); fx.push({ k: 'arrow', x: b.x, y: b.y - 30, x2: n.x, y2: n.y - 6, t: 0.35, life: 0.35 }); }
    }
    // 거점 점령
    for (const f of forts) {
      const a = mine().filter(u => dist(u, f) < 52).length, b = foes().filter(u => dist(u, f) < 52).length;
      const who = a && !b ? 0 : b && !a ? 1 : -1;
      if (who >= 0 && f.owner !== who) { if (f.who !== who) { f.who = who; f.prog = 0; } f.prog += dt / 3.5; if (f.prog >= 1) { f.owner = who; f.prog = 0; sfx(who ? 'wrong' : 'levelup'); fx.push({ k: 'name', x: f.x, y: f.y - 40, text: who ? '거점을 빼앗겼다!' : '거점 점령!', side: who, t: 1.4, life: 1.4 }); } }
      else if (who < 0) f.prog = Math.max(0, f.prog - dt / 6);
    }
    // 불
    for (const fi of fires) {
      fi.t -= dt;
      for (const u of (fi.side ? mine() : foes())) if (dist(u, fi) < fi.r) hurt(u, (inForest(u) ? 65 : 40) * dt, null);
      if (!fi.side && dist(fi, bases[1]) < fi.r + 30) hurt(bases[1], 70 * dt, null);
    }
    fires = fires.filter(f => f.t > 0);
    for (const e of fx) e.t -= dt; fx = fx.filter(e => e.t > 0);
    // 끝?
    if (bases[1].hp <= 0 || !foes().length) return end(true);
    if (bases[0].hp <= 0 || !mine().length) return end(false);
    if (time <= 0) return end(bases[1].hp / bases[1].max < bases[0].hp / bases[0].max && foes().reduce((a, u) => a + u.troops, 0) < mine().reduce((a, u) => a + u.troops, 0));
  }

  // ---------- 그리기 ----------
  function draw(now) {
    g.clearRect(0, 0, W, H);
    if (pic.ground) { const s = Math.max(W / pic.ground.width, H / pic.ground.height); g.drawImage(pic.ground, (W - pic.ground.width * s) / 2, (H - pic.ground.height * s) / 2, pic.ground.width * s, pic.ground.height * s); }
    else { g.fillStyle = set === 3 ? '#4a4658' : '#6f9a4a'; g.fillRect(0, 0, W, H); }
    // 불
    for (const fi of fires) { const a = Math.min(1, fi.t); g.fillStyle = `rgba(255,${120 + Math.sin(now / 80) * 30},30,${0.25 * a})`; g.beginPath(); g.ellipse(fi.x, fi.y, fi.r, fi.r * 0.7, 0, 0, Math.PI * 2); g.fill(); }
    // 거점
    for (const f of forts) {
      g.fillStyle = f.owner === 0 ? 'rgba(60,140,255,.25)' : f.owner === 1 ? 'rgba(255,70,50,.25)' : 'rgba(255,255,255,.12)';
      g.beginPath(); g.ellipse(f.x, f.y + 6, 50, 34, 0, 0, Math.PI * 2); g.fill();
      if (pic.fort) g.drawImage(pic.fort, f.x - 34, f.y - 46, 68, 68 * pic.fort.height / pic.fort.width);
      else { g.fillStyle = '#8b6a44'; g.fillRect(f.x - 18, f.y - 22, 36, 26); }
      if (f.prog > 0) { g.fillStyle = '#000a'; g.fillRect(f.x - 24, f.y + 18, 48, 5); g.fillStyle = f.who ? '#ff5040' : '#4aa0ff'; g.fillRect(f.x - 24, f.y + 18, 48 * f.prog, 5); }
    }
    // 본진
    for (const b of bases) {
      const im = b.side ? baseFoe : pic.baseMe;
      if (im) { const w = 110, h = w * im.height / im.width; g.drawImage(im, b.x - w / 2, b.y - h + 30, w, h); }
      else { g.fillStyle = b.side ? '#8a3a30' : '#30508a'; g.fillRect(b.x - 34, b.y - 50, 68, 70); }
      if (b.flash > 0) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(b.x - 40, b.y - 60, 80, 90); }
    }
    // 부대 (위에서 아래 순서로)
    const order = [...forests.map(f => ({ f, y: f.y })), ...units.filter(u => u.alive).map(u => ({ u, y: u.y }))].sort((a, b) => a.y - b.y);
    for (const o of order) {
      if (o.f) { for (const t of o.f.trees) { const x = o.f.x + t.dx, y = o.f.y + t.dy; if (pic.tree) { const w = 44 * t.s, h = w * pic.tree.height / pic.tree.width; g.drawImage(pic.tree, x - w / 2, y - h + 8, w, h); } else { g.fillStyle = '#2f6a30'; g.beginPath(); g.arc(x, y - 12, 16 * t.s, 0, Math.PI * 2); g.fill(); } } continue; }
      const u = o.u, im = SP[u.type][u.side], n = Math.max(1, Math.ceil(u.troops / u.max * 5));
      if (u === sel) { g.strokeStyle = '#ffe066'; g.lineWidth = 2; g.beginPath(); g.ellipse(u.x, u.y + 4, 30, 14, 0, 0, Math.PI * 2); g.stroke(); }
      const spots = [[-12, -7], [12, -7], [0, 6]].slice(0, Math.max(1, Math.ceil(n * 3 / 5)));
      for (let i = 0; i < spots.length; i++) {
        const [dx, dy] = spots[i], bob = Math.sin(u.walk + i) * (u.tx !== null || u.target ? 1.5 : 0.4);
        if (im) { const h = u.type === 'cav' ? 38 : 36, w = h * im.width / im.height; g.save(); g.translate(u.x + dx * (u.side ? -1 : 1), u.y + dy - bob); if ((u.face < 0) !== (u.side === 1)) g.scale(-1, 1); g.drawImage(im, -w / 2, -h, w, h); g.restore(); }
      }
      if (u.flash > 0) { g.fillStyle = 'rgba(255,240,200,.8)'; g.beginPath(); g.arc(u.x + (Math.random() - 0.5) * 20, u.y - 16 + (Math.random() - 0.5) * 14, 3, 0, Math.PI * 2); g.fill(); }
      // 깃발 + 병력
      const by = u.y - 46;
      g.fillStyle = u.side ? '#b8322a' : '#2a62b8'; g.fillRect(u.x - 22, by, 44, 12);
      g.fillStyle = '#0008'; g.fillRect(u.x - 22, by + 12, 44, 4); g.fillStyle = u.side ? '#ff8a70' : '#7ec0ff'; g.fillRect(u.x - 22, by + 12, 44 * u.troops / u.max, 4);
      if (u.lead.img) g.drawImage(u.lead.img, u.x - 34, by - 6, 18, 18 * u.lead.img.height / u.lead.img.width);
      g.fillStyle = '#fff'; g.font = '10px Jua, sans-serif'; g.textAlign = 'center'; g.fillText(u.lead.name.slice(0, 6), u.x + 2, by + 10);
      if (u.stun > 0) { g.fillStyle = '#ffe066'; g.fillText('★', u.x, by - 4); }
    }
    // 본진 체력 막대
    for (const b of bases) { g.fillStyle = '#000a'; g.fillRect(b.x - 40, b.y + 34, 80, 6); g.fillStyle = b.side ? '#ff5040' : '#4aa0ff'; g.fillRect(b.x - 40, b.y + 34, 80 * Math.max(0, b.hp) / b.max, 6); }
    // 효과
    for (const e of fx) {
      const p = 1 - e.t / e.life;
      if (e.k === 'arrow') { if (p < 0) continue; const x = e.x + (e.x2 - e.x) * p, y = e.y + (e.y2 - e.y) * p - Math.sin(p * Math.PI) * 24; g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x - (e.x2 - e.x) * 0.05, y - (e.y2 - e.y) * 0.05); g.stroke(); }
      else if (e.k === 'hit') { g.fillStyle = `rgba(255,255,220,${1 - p})`; g.beginPath(); g.arc(e.x, e.y, 4 + p * 8, 0, Math.PI * 2); g.fill(); }
      else if (e.k === 'slash') { g.strokeStyle = `rgba(255,240,180,${1 - p})`; g.lineWidth = 4; g.beginPath(); g.arc(e.x, e.y - 10, 18 + p * 10, -0.8, 0.8); g.stroke(); }
      else if (e.k === 'dash') { g.strokeStyle = `rgba(255,220,120,${1 - p})`; g.lineWidth = 6; g.beginPath(); g.moveTo(e.x, e.y - 10); g.lineTo(e.x2, e.y2 - 10); g.stroke(); }
      else if (e.k === 'boom') { g.fillStyle = `rgba(80,60,40,${0.6 * (1 - p)})`; g.beginPath(); g.arc(e.x, e.y - 6, 10 + p * 26, 0, Math.PI * 2); g.fill(); }
      else if (e.k === 'mark') { g.strokeStyle = e.c; g.globalAlpha = 1 - p; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, 6 + p * 12, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
      else if (e.k === 'up') { g.fillStyle = `rgba(120,255,140,${1 - p})`; g.font = '14px Jua, sans-serif'; g.textAlign = 'center'; g.fillText('▲', e.x, e.y - p * 20); }
      else if (e.k === 'name') { g.font = 'bold 18px Jua, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#000'; g.strokeText(e.text, e.x, e.y - p * 14); g.fillStyle = e.side ? '#ff8a70' : '#ffe066'; g.fillText(e.text, e.x, e.y - p * 14); }
    }
    if (planMode) { g.fillStyle = 'rgba(255,220,100,.08)'; g.fillRect(0, 0, W, H); }
  }

  // ---------- 돌리기 ----------
  let last = performance.now(), raf = 0, hudT = 0;
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!paused && !over) { let t = dt * speed; while (t > 0 && !over) { const s = Math.min(t, 0.025); step(s); t -= s; } }
    draw(now);
    hudT -= dt; if (hudT <= 0) { hudT = 0.15; updHud(); }
    if (!over) raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  sfx('doom1');

  function end(win) {
    if (over) return; over = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); window.removeEventListener('resize', fitCv);
    fx.push({ k: 'name', x: W / 2, y: H / 2, text: win ? '승리!' : '패배…', side: win ? 0 : 1, t: 2, life: 2 });
    draw(performance.now()); updHud();
    const info = { left: mine().length, time: Math.round(240 - time) };
    setTimeout(() => { root.classList.add('out'); setTimeout(() => root.remove(), 500); cfg.onEnd?.(win, info); }, 1400);
    sfx(win ? 'fanfare' : 'wrong');
  }
  return { quit: () => end(false) };
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
