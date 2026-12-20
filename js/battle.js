// =============================================================
//  군사 대응 — 삼국지12식 전술 전투 (실시간 + 일시정지 명령)
//  부대(창병·기병·궁병) · 병과 상성 · 숲 · 거점 점령 · 장수 전법 · 비책 · 본진 함락
//  그림: img/units/{set}_{type}.png · img/battle/{ground,tree,fort}_{set}.png (픽셀랩)
// =============================================================
import { sfx, preloadSfx } from './audio.js?v=202612201500';
import { FX, vignette, grade, cloudShadows, Ambient } from './fx.js?v=202612201500';
import { imageSrc } from './images.js?v=202612201500';
import { modeChrome, coach } from './howto.js?v=202612201500';
import * as J from './juice.js?v=202612201500';

const W = 960, H = 540;
// v2.4.1 전장이 화면 가득 차고 위·아래 판이 지도 위에 겹쳐서, 부대가 움직이는 세로 범위를 조금 좁혀요
const Y0 = 62, Y1 = H - 72;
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
// 적군 그림: 파란 옷·장식만 빨갛게 바꿔요 (얼굴·말 색은 그대로)
function redden(img) {
  if (!img) return null;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  try {
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      if (!a[i + 3]) continue;
      const r = a[i] / 255, gg = a[i + 1] / 255, b = a[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), dl = mx - mn;
      if (dl < 0.08 || mx < 0.12) continue;
      let h = mx === r ? ((gg - b) / dl) % 6 : mx === gg ? (b - r) / dl + 2 : (r - gg) / dl + 4; h *= 60; if (h < 0) h += 360;
      if (h < 175 || h > 265) continue;
      const nh = (h - 220) * 0.4 + 356, f = x => { const k = (x + nh / 60) % 6; return mx - dl * Math.max(0, Math.min(k, 4 - k, 1)); };
      a[i] = f(5) * 255; a[i + 1] = f(3) * 255; a[i + 2] = f(1) * 255;
    }
    g.putImageData(d, 0, 0);
  } catch (e) { return tinted(img, 'rgba(220,40,30,.3)'); }
  return c;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

/**
 * cfg: { title, era, lvl(1~10), ease(0~1), hearts, leaders:[{name, heroId, img}], foe:{name, img}, fallback:{me(f), foe(f)}, onEnd(win, info) }
 */
export async function runWar(cfg) {
  // 전장 2인 대결: pv = { role:'host'|'guest', send(msg), on(fn), start(guest: 호스트가 보낸 판 정보), myLeaders, foeLeaders, myName, foeName, bonus:[0~.15,0~.15] }
  const pv = cfg.pvp || null, isHost = pv?.role === 'host', isGuest = pv?.role === 'guest';
  const set = unitSet(isGuest ? pv.start.era : cfg.era), ease = clamp(cfg.ease ?? 0.5, 0, 1), lvl = cfg.lvl || cfg.era;
  let fxOut = [];
  const addFx = e => { fx.push(e); if (isHost) fxOut.push(e); };
  // v2.3.8 손맛: 화면 흔들림·컷인·큰 글씨·효과음 (호스트가 정하고 손님 화면에는 거울로 보내요)
  let jzOut = [], stopT = 0, kills = 0, killT = 0;
  // v2.4.1 화면 효과: 불꽃·흙먼지·연기·파편 · 날리는 것
  const P2 = new FX(), amb = new Ambient(W, H, set, 24); preloadSfx();
  const jz = e => { playJz(e, false); if (isHost) jzOut.push(e); };
  // ---------- 그림 불러오기 ----------
  const pic = {};
  const want = { ground: ['battle', `ground_${set}`], tree: ['battle', `tree_${set}`], fort: ['battle', `fort_${set}`], baseMe: ['battle', `base_${set}`], fire: ['battle', 'fx_fire'], puff: ['battle', 'fx_puff'] };
  for (const t of Object.keys(TYPES)) { want['u_' + t] = ['units', `${set}_${t}`]; want['uf_' + t] = ['units', `${set}_${t}_f`]; want['ub_' + t] = ['units', `${set}_${t}_b`]; }
  await Promise.all(Object.entries(want).map(async ([k, [f, id]]) => { pic[k] = await loadImg(imageSrc(f, id)); }));
  const SP = {};
  for (const t of Object.keys(TYPES)) {
    const base = pic['u_' + t] || cfg.fallback?.(t);
    SP[t] = [base, mirror(redden(base))];
  }
  // 앞·뒤 모습 (아래로 가면 정면, 위로 가면 뒷모습)
  const SPV = { f: {}, b: {} };
  for (const t of Object.keys(TYPES)) for (const v of ['f', 'b']) { const im = pic['u' + v + '_' + t]; if (im) SPV[v][t] = [im, mirror(redden(im))]; }
  const leaderImgs = await Promise.all((cfg.leaders || []).map(l => loadImg(l.img)));
  const heroImg = {};   // 2인 대결: 위인 아이디 → 그림
  if (pv) { const ids = isHost ? [...(pv.myLeaders || []), ...(pv.foeLeaders || [])].map(l => l.heroId) : (pv.start.roster || []).map(r => r.heroId); await Promise.all([...new Set(ids.filter(Boolean))].map(async id => { heroImg[id] = await loadImg(imageSrc('heroes', id)); })); }
  const foeImg = await loadImg(cfg.foe?.img);
  const baseFoe = pic.baseMe ? mirror(redden(pic.baseMe)) : null;

  // ---------- 판 만들기 ----------
  const forts = [{ x: 480, y: 112 }, { x: 480, y: 270 }, { x: 480, y: 428 }].map(f => ({ ...f, owner: -1, prog: 0, who: -1 }));
  const forests = isGuest ? (pv.start.forests || []) : [];
  for (let i = 0; i < (isGuest ? 0 : 5); i++) {
    let f, ok = false;
    for (let t = 0; t < 30 && !ok; t++) { f = { x: rnd(240, 720), y: rnd(60, 480), r: rnd(40, 58) }; ok = forts.every(o => dist(o, f) > f.r + 46) && forests.every(o => dist(o, f) > o.r + f.r); }
    if (ok) { f.trees = Array.from({ length: 5 }, () => ({ dx: rnd(-f.r * 0.6, f.r * 0.6), dy: rnd(-f.r * 0.5, f.r * 0.5), s: rnd(0.8, 1.1) })).sort((a, b) => a.dy - b.dy); forests.push(f); }
  }
  const inForest = p => forests.some(f => Math.hypot((p.x - f.x) / f.r, (p.y - f.y) / (f.r * 0.8)) < 1);
  const bases = [
    { side: 0, x: 62, y: 270, hp: 0, max: pv ? 6400 : 5200 + (cfg.hearts || 5) * 420 },
    { side: 1, x: 898, y: 270, hp: 0, max: pv ? 6400 : 4200 + lvl * 520 },
  ];
  bases.forEach(b => { b.hp = b.max; b.cd = 0; });
  const units = [];
  let uid = 0;
  const mk = (side, type, troops, x, y, lead) => {
    const u = { id: ++uid, side, type, troops, max: troops, x, y, tx: null, ty: null, target: null, gauge: side ? 10 : 30, cd: 0, buff: 0, buffT: 0, stun: 0, flash: 0, face: side ? -1 : 1, walk: 0, lead: lead || {}, alive: true };
    units.push(u); return u;
  };
  const PV_TYPES = ['spear', 'bow', 'cav', 'spear'], PV_YS = [270, 160, 380, 90];
  if (isHost) {
    for (const side of [0, 1]) {
      const Ls = (side ? pv.foeLeaders : pv.myLeaders) || [], bonus = clamp(pv.bonus?.[side] || 0, 0, 0.15);
      for (let i = 0; i < 4; i++) {
        const L = Ls[i]; const lead = L ? { name: L.name, heroId: L.heroId, img: heroImg[L.heroId] } : { name: `${i + 1}부대` };
        mk(side, PV_TYPES[i], Math.round((2600 + (L?.heroId ? 400 : 0)) * (1 + bonus)), side ? W - 150 : 150, PV_YS[i], lead);
      }
    }
  } else if (isGuest) {
    for (const r of pv.start.roster || []) { const sd = 1 - r.side, u = mk(sd, r.type, r.max, sd ? W - 150 : 150, 270, { name: r.name, heroId: r.heroId, img: heroImg[r.heroId] }); u.id = r.id; }
  }
  // 우리 부대
  const myN = pv ? 0 : clamp(3 + (cfg.titled ? 1 : 0) + ((cfg.hearts || 5) >= 6 ? 1 : 0) + (ease > 0.6 ? 1 : 0), 3, 5);
  const myTypes = ['spear', 'bow', 'cav', 'spear', 'bow'];
  const ys = [270, 170, 370, 100, 440];
  for (let i = 0; i < myN; i++) {
    const L = cfg.leaders?.[i]; const lead = L ? { name: L.name, heroId: L.heroId, img: leaderImgs[i] } : { name: `${i + 1}부대` };
    mk(0, myTypes[i], Math.round(2000 + lvl * 110 + 1400 * ease + (L?.heroId ? 400 : 0)), 150, ys[i], lead);
  }
  // 적 부대
  const foeN = pv ? 0 : clamp(3 + Math.floor(lvl / 4) + (ease < 0.4 ? 1 : 0), 3, 6);
  const foeTypes = ['spear', 'cav', 'bow', 'spear', 'bow', 'cav', 'spear'];
  for (let i = 0; i < foeN; i++) mk(1, foeTypes[i], Math.round(1900 + lvl * 130 + (1 - ease) * 1100), 790 - (i % 2) * 40, 270 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * 78), { name: `적 ${TYPES[foeTypes[i]].name[set]}` });
  const boss = pv ? null : mk(1, 'spear', Math.round((2000 + lvl * 200) * (1.3 - ease * 0.3)), 850, 270, { name: cfg.foe?.name || '적장', img: foeImg, boss: true });
  const foeAtk = pv ? 1 : 0.9 + (1 - ease) * 0.35;
  uid = Math.max(uid, ...units.map(u => u.id), 0);
  // 호스트: 판 정보를 상대에게 (상대 화면은 좌우를 뒤집어서 자기 군대가 왼쪽에 보여요)
  if (isHost) pv.send({ t: 'start', era: cfg.era, forests, roster: units.map(u => ({ id: u.id, side: u.side, type: u.type, max: u.max, name: u.lead.name, heroId: u.lead.heroId || null })) });
  if (window.__warDebug) window.__warState = { units, bases, forts, set: v => { speed = v; }, tac: u => useTactic(u), plan: (id, x, y) => castPlan(PLANS.find(p => p.id === id), x, y), jr: () => jr };

  // ---------- 화면 ----------
  const root = document.createElement('div'); root.className = 'war'; root.id = 'war';
  const UI = id => imageSrc('ui', id) || `img/ui/${id}.png`;
  root.innerHTML = `<div class="war-top has-ctl">
      <div class="wb me"><b>${pv ? esc(pv.myName || '우리 성') : '우리 성'}</b><i class="bar9"><em id="wbMe"></em></i></div>
      <div class="wt"><span class="wt-clock" id="wTime">4:00</span><button id="wPause" class="mx-btn sm"><img src="${UI('ic_pause')}" alt="멈춤"></button><button id="wSpeed" class="mx-btn sm spd"><img src="${UI('ic_fast')}" alt="빠르게"><b>1×</b></button></div>
      <div class="wb foe"><i class="bar9"><em id="wbFoe"></em></i><b>${esc(pv ? pv.foeName || '상대' : cfg.foe?.name || '적의 성')}</b></div>
    </div>
    <div class="war-stage"><canvas id="wCv" width="${W}" height="${H}"></canvas><div class="war-paused hidden" id="wPaused">일시 정지</div></div>
    <div class="war-bot"><div class="war-units" id="wUnits"></div>
      <div class="war-plans"><div class="wjr"><span>지략</span><i><em id="wJr"></em></i><b id="wJrN">0</b></div><div class="wpl" id="wPlans"></div></div></div>`;
  document.body.appendChild(root);
  const cv = root.querySelector('#wCv'), g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const $ = id => root.querySelector('#' + id);
  const fitCv = () => { const st = cv.parentElement, w = st.clientWidth - 8, h = st.clientHeight - 8, k = Math.min(w / W, h / H); cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; };
  window.addEventListener('resize', fitCv);
  let paused = false, speed = 1, time = 240, jr = 3, jr1 = 3, sel = units.find(u => u.side === 0), planMode = null, over = false, fx = [], fires = [], tAcc = 0, aiT = 0;
  const mine = () => units.filter(u => u.side === 0 && u.alive), foes = () => units.filter(u => u.side === 1 && u.alive);

  // 아래 부대 카드
  const cardHtml = u => `<button class="wu ${u === sel ? 'on' : ''} ${u.alive ? '' : 'dead'}" data-u="${u.id}">
      ${u.lead.img ? `<img src="${u.lead.img.src}" alt="">` : pic['u_' + u.type] ? `<img class="wu-unit" src="${pic['u_' + u.type].src}" alt="">` : `<span class="wu-t t-${u.type}"></span>`}
      <div><b>${esc(u.lead.name)}</b><small>${TYPES[u.type].name[set]}</small>
      <i class="tb"><em style="width:${u.troops / u.max * 100}%"></em></i><i class="gb"><em style="width:${u.gauge}%"></em></i></div>
      <span class="wu-tac ${u.gauge >= 100 ? 'ready' : ''}" data-tac="${u.id}">${HERO_TACTIC[u.lead.heroId] || TACTIC[u.type]}</span></button>`;
  const drawCards = () => {
    $('wUnits').innerHTML = units.filter(u => u.side === 0).map(cardHtml).join('');
    $('wPlans').innerHTML = PLANS.map(p => `<button class="wpb btn9 red ${planMode === p.id ? 'on' : ''}" data-p="${p.id}" ${jr < p.cost ? 'disabled' : ''}><b>${p.name}</b><small>지략 ${p.cost}</small></button>`).join('');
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
    sel = u; sfx('click'); if (coachStep === 1) coachNext();
    if (tac && u.gauge >= 100) order({ k: 'tac', id: u.id });
    updHud();
  };
  $('wPlans').onclick = e => {
    const b = e.target.closest('[data-p]'); if (!b || b.disabled) return;
    const p = PLANS.find(x => x.id === b.dataset.p); sfx('click');
    if (!p.area) { order({ k: 'plan', p: p.id }); return; }
    planMode = planMode === p.id ? null : p.id; updHud();
  };
  const setPause = b => { paused = b; $('wPause').classList.toggle('on', paused); $('wPaused').classList.toggle('hidden', !paused); };
  $('wPause').onclick = () => { setPause(!paused); sfx('click'); };
  $('wSpeed').onclick = () => { speed = speed === 1 ? 2 : 1; $('wSpeed').querySelector('b').textContent = speed + '×'; $('wSpeed').classList.toggle('on', speed > 1); sfx('click'); };
  if (pv) { $('wPause').classList.add('hidden'); $('wSpeed').classList.add('hidden'); }
  modeChrome(root, { kind: 'mil', era: cfg.era, pause: b => { if (!over && !pv) setPause(b); }, quit: () => { if (pv) pv.send({ t: 'quit' }); end(false); } });
  // 손가락 안내: ① 부대 고르기 → ② 적의 성 누르기
  const hand = coach(root); let coachStep = 1;
  const cvRect = (x, y) => () => { const r = cv.getBoundingClientRect(), k = r.width / W; return { left: r.left + x * k - 20, top: r.top + y * k - 20, width: 40, height: 40 }; };
  hand.show(() => root.querySelector('.wu:not(.dead)'), '내 부대를 눌러요');
  const coachNext = () => { if (coachStep === 1) { coachStep = 2; hand.show(cvRect(bases[1].x, bases[1].y - 10), '적의 성을 눌러요'); } else if (coachStep === 2) { coachStep = 3; hand.done(); } };
  // 명령: 혼자 하거나 호스트면 바로, 상대(게스트)면 호스트에게 보내요 (게스트 화면은 좌우가 뒤집혀 있어요)
  function order(c) { if (isGuest) { pv.send({ t: 'cmd', c: { ...c, ...(c.x != null ? { x: W - c.x } : {}) } }); return; } applyCmd(c, 0); }
  function applyCmd(c, side) {
    const u = c.id != null ? units.find(x => x.id === c.id && x.side === side && x.alive) : null;
    if (c.k === 'go' && u) { u.target = null; u.tx = clamp(c.x, 20, W - 20); u.ty = clamp(c.y, Y0, Y1); }
    else if (c.k === 'atk' && u) { const t = c.tid === 'base' ? bases[1 - side] : units.find(x => x.id === c.tid && x.side !== side && x.alive); if (t) { u.target = t; u.tx = null; } }
    else if (c.k === 'tac' && u) { if (u.gauge >= 100) useTactic(u); }
    else if (c.k === 'plan') { const pl = PLANS.find(x => x.id === c.p); if (pl) castPlan(pl, c.x ?? 0, c.y ?? 0, side); }
  }
  const onKey = e => { if (e.code === 'Space' && !pv) { e.preventDefault(); $('wPause').click(); } if (/^Digit[1-5]$/.test(e.code)) { const u = units.filter(x => x.side === 0)[+e.code.slice(5) - 1]; if (u?.alive) { sel = u; updHud(); } } };
  window.addEventListener('keydown', onKey);

  // 지도 누르기: 내 부대 → 고르기 · 적/본진 → 공격 · 땅 → 이동 · 비책 → 그 자리에
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
  cv.addEventListener('pointerdown', e => {
    if (over) return; const p = pos(e);
    if (planMode) { const pl = PLANS.find(x => x.id === planMode); if (jr >= pl.cost) order({ k: 'plan', p: pl.id, x: p.x, y: p.y }); planMode = null; updHud(); return; }
    const hitMine = mine().find(u => Math.abs(u.x - p.x) < 26 && Math.abs(u.y - 8 - p.y) < 26);
    if (hitMine) { sel = hitMine; sfx('click'); if (coachStep === 1) coachNext(); updHud(); return; }
    if (!sel?.alive) return;
    const hitFoe = foes().find(u => Math.abs(u.x - p.x) < 28 && Math.abs(u.y - 8 - p.y) < 28);
    if (coachStep < 3) { coachStep = 2; coachNext(); }
    if (hitFoe) { order({ k: 'atk', id: sel.id, tid: hitFoe.id }); mark(hitFoe.x, hitFoe.y, '#ff5040'); sfx('click'); return; }
    if (dist(p, bases[1]) < 70) { order({ k: 'atk', id: sel.id, tid: 'base' }); mark(bases[1].x, bases[1].y, '#ff5040'); sfx('click'); return; }
    const gx = clamp(p.x, 20, W - 20), gy = clamp(p.y, Y0, Y1); order({ k: 'go', id: sel.id, x: gx, y: gy }); mark(gx, gy, '#ffe066'); sfx('click');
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
      target.troops -= d; if ((target.flashCd || 0) <= 0) { target.flash = 0.1; target.flashCd = 0.28; } if (from && Math.random() < 0.18) sfx(set === 3 ? (from.type === 'bow' ? 'zap' : 'hit') : from.type === 'bow' ? 'hit' : Math.random() < 0.6 ? 'clash' : 'hit');
      if (dmg >= 150) addFx({ k: 'dmg', x: target.x + rnd(-8, 8), y: target.y - 52, text: '-' + Math.round(d), side: target.side, t: 1, life: 1 });
      if (from) from.gauge = Math.min(100, from.gauge + d / 45);
      if (target.troops <= 0 && target.alive) {
        target.alive = false; target.troops = 0; addFx({ k: 'boom', x: target.x, y: target.y, t: 0.8, life: 0.8 });
        jz({ k: 'kill', side: target.side, x: target.x, y: target.y, name: target.lead?.name || '' });
        if (target === sel) sel = mine()[0] || null;
        updHud();
      }
    } else { target.hp -= dmg * 0.55; target.flash = 0.12; if (dmg >= 100 || Math.random() < 0.08) jz({ k: 'base', side: target === bases[0] ? 0 : 1, big: dmg >= 150 }); if (dmg >= 150) addFx({ k: 'dmg', x: target.x + rnd(-14, 14), y: target.y - 70, text: '-' + Math.round(dmg * 0.55), side: target.side, t: 1, life: 1 }); }
  };
  const dps = (u, v) => 0.7 * (10 + u.troops / 55) * TYPES[u.type].atk * (v.type ? (COUNTER[u.type][v.type] || 1) : 1.2) * atkMult(u);
  function useTactic(u) {
    if (u.gauge < 100 || !u.alive) return;
    const hero = HERO_TACTIC[u.lead.heroId], pw = hero ? 1.4 : 1;
    const tgt = u.target?.alive !== false && u.target ? u.target : nearest(u, u.side ? mine() : foes(), 400) || (u.side ? bases[0] : bases[1]);
    u.gauge = 0;
    addFx({ k: 'name', x: u.x, y: u.y - 46, text: hero || TACTIC[u.type], side: u.side, t: 1.4, life: 1.4 });
    jz({ k: 'tac', side: u.side, type: u.type, name: u.lead?.heroId ? u.lead.name : (u.lead?.name || ''), skill: hero || TACTIC[u.type], img: u.lead?.img?.src || '' });
    if (u.type === 'spear') { hurt(tgt, 420 * pw, u); if (tgt.type) { tgt.stun = 1.2; const a = Math.atan2(tgt.y - u.y, tgt.x - u.x); tgt.x = clamp(tgt.x + Math.cos(a) * 26, 20, W - 20); tgt.y = clamp(tgt.y + Math.sin(a) * 26, Y0, Y1); } addFx({ k: 'slash', x: tgt.x, y: tgt.y, t: 0.5, life: 0.5 }); }
    else if (u.type === 'cav') {
      const a = Math.atan2(tgt.y - u.y, tgt.x - u.x), L = Math.min(170, dist(u, tgt) + 40);
      const ex = clamp(u.x + Math.cos(a) * L, 20, W - 20), ey = clamp(u.y + Math.sin(a) * L, Y0, Y1);
      for (const v of (u.side ? mine() : foes())) { const t = ((v.x - u.x) * (ex - u.x) + (v.y - u.y) * (ey - u.y)) / (L * L); if (t < 0 || t > 1) continue; const px = u.x + (ex - u.x) * t, py = u.y + (ey - u.y) * t; if (Math.hypot(v.x - px, v.y - py) < 36) hurt(v, 330 * pw, u); }
      addFx({ k: 'dash', x: u.x, y: u.y, x2: ex, y2: ey, t: 0.5, life: 0.5 }); u.x = ex; u.y = ey;
    } else {
      for (const v of (u.side ? mine() : foes())) if (dist(v, tgt) < 70) hurt(v, 300 * pw, u);
      if (!tgt.type) hurt(tgt, 300 * pw, u);
      for (let i = 0; i < 14; i++) addFx({ k: 'arrow', x: u.x, y: u.y - 10, x2: tgt.x + rnd(-50, 50), y2: tgt.y + rnd(-40, 40), t: 0.5 + i * 0.02, life: 0.5 + i * 0.02 });
    }
  }
  function castPlan(p, x, y, side = 0) {
    if ((side ? jr1 : jr) < p.cost) return; if (side) jr1 -= p.cost; else jr -= p.cost;
    jz({ k: 'plan', side, id: p.id, name: p.name || '' });
    if (p.id === 'fire') mkFire(x, y, 70, 6, side);
    else if (p.id === 'rally') { for (const u of (side ? foes() : mine())) { u.troops = Math.min(u.max, u.troops + u.max * 0.12); u.buff = 0.25; u.buffT = 10; addFx({ k: 'up', x: u.x, y: u.y - 30, t: 1, life: 1 }); } }
    else if (p.id === 'ambush') {
      const f = forests.slice().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      const at = f && Math.hypot(f.x - x, f.y - y) < 160 ? f : { x: side ? clamp(x, W - 520, W - 120) : clamp(x, 120, 520), y };
      const u = mk(side, 'spear', 1700, at.x, at.y, { name: '복병' }); u.gauge = 60; addFx({ k: 'boom', x: at.x, y: at.y, t: 0.6, life: 0.6 });
      drawCards();
    }
    updHud();
  }
  function mkFire(x, y, r, t, side) { fires.push({ x, y, r, t, side, pts: Array.from({ length: 7 }, (_, i) => ({ dx: Math.cos(i * 2.4) * r * (0.25 + (i % 3) * 0.25), dy: Math.sin(i * 2.4) * r * 0.5 * (0.25 + (i % 3) * 0.25), s: 0.8 + (i % 3) * 0.2, ph: i * 0.9 })).sort((a, b) => a.dy - b.dy) }); }
  const nearest = (u, list, max = 1e9) => { let b = null, bd = max; for (const v of list) { const d = dist(u, v); if (d < bd) { bd = d; b = v; } } return b; };

  // 적 생각 (0.7초마다)
  function ai() {
    const ms = mine();
    if (pv) { for (const side of [0, 1]) for (const u of (side ? foes() : ms)) if (!u.target && u.tx === null) { const n = nearest(u, side ? ms : foes(), 130); if (n) u.target = n; } return; }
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
    if (ease < 0.4 && Math.random() < 0.02 && ms.length) { const t = ms[Math.floor(Math.random() * ms.length)]; mkFire(t.x, t.y, 60, 5, 1); addFx({ k: 'name', x: t.x, y: t.y - 40, text: '적의 화계!', side: 1, t: 1.4, life: 1.4 }); }
  }

  function step(dt) {
    time -= dt; jr = Math.min(10, jr + dt * (0.3 + 0.2 * forts.filter(f => f.owner === 0).length));
    if (pv) jr1 = Math.min(10, jr1 + dt * (0.3 + 0.2 * forts.filter(f => f.owner === 1).length));
    aiT -= dt; if (aiT <= 0) { aiT = 0.7; ai(); }
    for (const u of units) {
      if (!u.alive) continue;
      u.flash = Math.max(0, u.flash - dt); u.flashCd = (u.flashCd || 0) - dt; u.lunge = Math.max(0, (u.lunge || 0) - dt); u.stun = Math.max(0, u.stun - dt); u.gauge = Math.min(100, u.gauge + dt * 5);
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
            if (u.cd <= 0) { u.cd = u.type === 'bow' ? 1.1 : 0.6; if (u.type !== 'bow') u.lunge = 0.2; const dmg = dps(u, u.target) * (u.type === 'bow' ? 1.1 : 0.6); hurt(u.target, dmg, u);
              if (u.type === 'bow') { addFx({ k: 'arrow', x: u.x, y: u.y - 10, x2: u.target.x, y2: u.target.y - 6, t: 0.35, life: 0.35 }); if (Math.random() < 0.5) sfx(set === 3 ? 'laser' : set === 2 ? 'cannon' : 'arrow'); } else addFx({ k: 'hit', x: (u.x + u.target.x) / 2, y: (u.y + u.target.y) / 2 - 8, t: 0.25, life: 0.25 }); }
          } else goal = u.target;
        }
      } else if (u.tx !== null) { goal = { x: u.tx, y: u.ty }; if (dist(u, goal) < 4) { u.tx = null; goal = null; } }
      if (goal && !fighting) {
        const a = Math.atan2(goal.y - u.y, goal.x - u.x); u.x += Math.cos(a) * sp * dt; u.y += Math.sin(a) * sp * dt;
        u.face = Math.cos(a) >= 0 ? 1 : -1; u.walk += dt * 8;
      }
      // 서로 겹치지 않게 살짝 밀기
      for (const v of units) if (v !== u && v.alive) { const d = dist(u, v); if (d < 30 && d > 0.01) { u.x += (u.x - v.x) / d * (30 - d) * 0.5 * dt * 6; u.y += (u.y - v.y) / d * (30 - d) * 0.5 * dt * 6; } }
      u.x = clamp(u.x, 20, W - 20); u.y = clamp(u.y, Y0, Y1);
    }
    // 본진의 화살
    for (const b of bases) {
      b.flash = Math.max(0, (b.flash || 0) - dt); b.cd -= dt;
      const n = nearest(b, b.side ? mine() : foes(), 130);
      if (n && b.cd <= 0) { b.cd = 0.9; hurt(n, 38, null); addFx({ k: 'arrow', x: b.x, y: b.y - 30, x2: n.x, y2: n.y - 6, t: 0.35, life: 0.35 }); }
    }
    // 거점 점령
    for (const f of forts) {
      const a = mine().filter(u => dist(u, f) < 52).length, b = foes().filter(u => dist(u, f) < 52).length;
      const who = a && !b ? 0 : b && !a ? 1 : -1;
      if (who >= 0 && f.owner !== who) { if (f.who !== who) { f.who = who; f.prog = 0; } f.prog += dt / 3.5; if (f.prog >= 1) { f.owner = who; f.prog = 0; sfx(who ? 'wrong' : 'levelup'); addFx({ k: 'name', x: f.x, y: f.y - 40, text: who ? '거점을 빼앗겼다!' : '거점 점령!', side: who, t: 1.4, life: 1.4 }); } }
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
    if (time <= 0) {
      if (pv) { const sc = side => bases[side].hp / bases[side].max + units.filter(u => u.side === side && u.alive).reduce((a, u) => a + u.troops, 0) / units.filter(u => u.side === side).reduce((a, u) => a + u.max, 0); return end(sc(0) >= sc(1)); }
      return end(bases[1].hp / bases[1].max < bases[0].hp / bases[0].max && foes().reduce((a, u) => a + u.troops, 0) < mine().reduce((a, u) => a + u.troops, 0));
    }
  }

  // ---------- 그리기 (2.5D: 아래쪽일수록 크게 · 그림자 · 통통 걷기) ----------
  const depth = y => 0.84 + 0.3 * (y / H);
  const TEAM = ['#3d8bff', '#ff4b3e'], TEAM_L = ['#8cc4ff', '#ffa093'];
  const shadow = (x, y, rx, ry, a = 0.28) => { g.fillStyle = `rgba(20,30,10,${a})`; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  const pill = (x, y, w, h, v, side) => {
    rr(x - 1.5, y - 1.5, w + 3, h + 3, (h + 3) / 2); g.fillStyle = '#fff'; g.fill();
    rr(x, y, w, h, h / 2); g.fillStyle = '#2a1c14'; g.fill();
    if (v > 0) { rr(x, y, Math.max(h, w * Math.min(1, v)), h, h / 2); g.fillStyle = TEAM[side]; g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; rr(x + 2, y + 1, Math.max(0, w * Math.min(1, v) - 4), h * 0.35, h * 0.2); g.fill(); }
  };
  const label = (text, x, y, size = 12, fill = '#fff', stroke = '#2a1c14') => { g.font = `${size}px Jua, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = size * 0.32; g.strokeStyle = stroke; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y); };
  const sprite = (im, x, y, h, flip, sx = 1, sy = 1, flash = 0) => {
    if (!im) return; const w = h * im.width / im.height;
    g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); g.scale(sx, sy);
    if (flash > 0) g.filter = 'brightness(1.9)';
    g.drawImage(im, -w / 2, -h, w, h); g.restore();
  };
  const isMachine = t => set >= 2 && t !== 'spear';
  function draw(now) {
    g.clearRect(0, 0, W, H);
    if (pic.ground) { const s = Math.max(W / pic.ground.width, H / pic.ground.height); g.imageSmoothingEnabled = false; g.drawImage(pic.ground, (W - pic.ground.width * s) / 2, (H - pic.ground.height * s) / 2, pic.ground.width * s, pic.ground.height * s); g.imageSmoothingEnabled = true; }
    else { g.fillStyle = set === 3 ? '#8a8796' : '#7fbf55'; g.fillRect(0, 0, W, H); }
    if (set < 3) cloudShadows(g, W, H, now / 1000, 0.1);
    P2.drawGround(g);
    // 불 (바닥 빛)
    for (const fi of fires) { const a = Math.min(1, fi.t); g.fillStyle = `rgba(255,140,40,${0.22 * a})`; g.beginPath(); g.ellipse(fi.x, fi.y, fi.r, fi.r * 0.62, 0, 0, Math.PI * 2); g.fill(); }
    // 거점 바닥 고리
    for (const f of forts) {
      if (f._o !== undefined && f._o !== f.owner && f.owner >= 0) { P2.ring(f.x, f.y + 4, 90, TEAM_L[f.owner], 0.6, 6); P2.twinkle(f.x, f.y - 40, 10, f.owner ? '#ffb0a0' : '#bfe0ff'); P2.dust(f.x, f.y + 6, 6); }
      f._o = f.owner;
      const col = f.owner >= 0 ? TEAM[f.owner] : '#ffffff';
      g.save(); g.setLineDash([7, 6]); g.lineDashOffset = -now / 60; g.lineWidth = 3; g.strokeStyle = col + (f.owner >= 0 ? 'cc' : '99');
      g.beginPath(); g.ellipse(f.x, f.y + 4, 52, 30, 0, 0, Math.PI * 2); g.stroke(); g.restore();
      if (f.owner >= 0) { g.fillStyle = col + '22'; g.beginPath(); g.ellipse(f.x, f.y + 4, 52, 30, 0, 0, Math.PI * 2); g.fill(); }
      if (f.prog > 0) { g.lineWidth = 6; g.strokeStyle = TEAM[f.who]; g.beginPath(); g.ellipse(f.x, f.y + 4, 52, 30, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f.prog); g.stroke(); }
    }
    // 위에서 아래 순서로: 나무 · 거점 · 본진 · 부대
    const order = [
      ...forests.flatMap(f => f.trees.map(t => ({ tree: true, x: f.x + t.dx, y: f.y + t.dy, s: t.s }))),
      ...forts.map(f => ({ fort: f, y: f.y })), ...bases.map(b => ({ base: b, y: b.y + 20 })),
      ...units.filter(u => u.alive).map(u => ({ u, y: u.y })),
    ].sort((a, b) => a.y - b.y);
    for (const o of order) {
      if (o.tree) { const k = depth(o.y) * o.s; shadow(o.x, o.y + 2, 18 * k, 7 * k); if (pic.tree) sprite(pic.tree, o.x, o.y + 4, 56 * k, false, 1 + Math.sin(now / 900 + o.x) * 0.015, 1); else { g.fillStyle = '#3f8a3a'; g.beginPath(); g.arc(o.x, o.y - 16 * k, 16 * k, 0, Math.PI * 2); g.fill(); } continue; }
      if (o.fort) {
        const f = o.fort, k = depth(f.y); shadow(f.x, f.y + 6, 30 * k, 11 * k);
        if (pic.fort) sprite(pic.fort, f.x, f.y + 10, 70 * k, false); else { g.fillStyle = '#8b6a44'; g.fillRect(f.x - 18, f.y - 22, 36, 26); }
        // 주인 깃발
        const fx0 = f.x + 18 * k, fy0 = f.y - 58 * k, wav = Math.sin(now / 160 + f.y) * 3;
        g.strokeStyle = '#3a2a1a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(fx0, fy0); g.lineTo(fx0, fy0 + 26); g.stroke();
        g.fillStyle = f.owner >= 0 ? TEAM[f.owner] : '#f4f0e4'; g.beginPath(); g.moveTo(fx0, fy0); g.quadraticCurveTo(fx0 + 12, fy0 + 2 + wav, fx0 + 22, fy0 + 6 + wav); g.lineTo(fx0, fy0 + 13); g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
        continue;
      }
      if (o.base) {
        const b = o.base, im = b.side ? baseFoe : pic.baseMe, k = depth(b.y);
        shadow(b.x, b.y + 26, 62 * k, 18 * k, 0.3);
        if (im) sprite(im, b.x, b.y + 34, 138 * k, false, 1, 1, b.flash); else { g.fillStyle = b.side ? '#c04a3a' : '#3a6ac0'; g.fillRect(b.x - 34, b.y - 50, 68, 70); }
        { const hp = b.hp / b.max; b._sm = (b._sm || 0) - fdt; if (hp < 0.6 && b._sm <= 0) { b._sm = hp < 0.3 ? 0.12 : 0.3; P2.smoke(b.x + rnd(-30, 30), b.y - 40 + rnd(-10, 10), 1, 1, hp < 0.3 ? 'rgba(40,36,40,0.6)' : 'rgba(90,90,100,0.45)'); if (hp < 0.3) { P2.fire(b.x + rnd(-26, 26), b.y - 26, 2, 0.9); P2.ember(b.x, b.y - 30, 1); } } }
        pill(b.x - 44, b.y + 40, 88, 10, Math.max(0, b.hp) / b.max, b.side);
        label(b.side ? '적의 성' : '우리 성', b.x, b.y + 66, 15, b.side ? '#ffd6d0' : '#d6ebff', b.side ? '#7a1a12' : '#123a7a');
        continue;
      }
      const u = o.u, n = Math.max(1, Math.ceil(u.troops / u.max * 3)), k = depth(u.y);
      const moving = isGuest ? !!u.mv : u.tx !== null || (u.target && dist(u, u.target) > TYPES[u.type].range + 2), mach = isMachine(u.type);
      { const ddx = u.x - (u._px ?? u.x), ddy = u.y - (u._py ?? u.y), dl = Math.hypot(ddx, ddy); u._px = u.x; u._py = u.y; if (dl > 0.05) u._vy = (u._vy || 0) * 0.7 + (ddy / dl) * 0.3; }
      const vy = moving && !mach ? (u._vy || 0) : 0, im = (vy > 0.7 && SPV.f[u.type]?.[u.side]) || (vy < -0.7 && SPV.b[u.type]?.[u.side]) || SP[u.type][u.side];
      const flip = (u.face < 0) !== (u.side === 1);
      if (u === sel) { const pz = 1 + Math.sin(now / 160) * 0.06; g.lineWidth = 3; g.strokeStyle = '#ffe14d'; g.beginPath(); g.ellipse(u.x, u.y + 4, 34 * k * pz, 15 * k * pz, 0, 0, Math.PI * 2); g.stroke(); g.fillStyle = 'rgba(255,225,77,.18)'; g.fill(); }
      // 편 색 발판 (누가 우리 편인지 한눈에)
      g.fillStyle = TEAM[u.side] + '26'; g.beginPath(); g.ellipse(u.x, u.y + 5, 30 * k, 13 * k, 0, 0, Math.PI * 2); g.fill();
      g.lineWidth = 2; g.strokeStyle = TEAM[u.side] + '88'; g.stroke();
      const spots = [[0, 9], [-19, -6], [19, -6]].slice(0, n).sort((a, b) => a[1] - b[1]);
      // 병사 하나가 쓰러지면 뒤로 넘어지며 사라져요
      if (u._n !== undefined && n < u._n) for (let q = n; q < u._n; q++) { const sp = [[0, 9], [-19, -6], [19, -6]][q]; if (!sp) continue; const fx0 = u.x + sp[0] * k * (u.side ? -1 : 1), fy0 = u.y + sp[1] * k; P2.fall(im, fx0, fy0, (u.type === 'cav' ? 60 : 56) * k, flip, -u.face); P2.smoke(fx0, fy0 - 14, 2, 0.6, 'rgba(230,225,215,0.6)'); P2.dust(fx0, fy0, 3); }
      u._n = n;
      if (moving) { u._dt = (u._dt || 0) - fdt; if (u._dt <= 0) { u._dt = u.type === 'cav' ? 0.08 : 0.16; P2.dust(u.x - u.face * 10, u.y + 8, 1, set === 3 ? 'rgba(200,200,220,0.4)' : 'rgba(214,190,140,0.5)', u.type === 'cav' ? 1.2 : 0.8); } }
      const lunge = u.lunge > 0 ? Math.sin((u.lunge / 0.2) * Math.PI) * 7 : 0;
      for (let i = 0; i < spots.length; i++) {
        const [dx, dy] = spots[i], ph = u.walk + i * 1.7;
        const hop = moving ? (mach ? Math.abs(Math.sin(ph * 2)) * 1.2 : Math.abs(Math.sin(ph)) * 6) : 0;
        const sq = moving ? (mach ? 1 : 1 + Math.cos(ph * 2) * 0.07) : 1 + Math.sin(now / 320 + i + u.id) * 0.03;
        const x = u.x + dx * k * (u.side ? -1 : 1) + u.face * lunge, y = u.y + dy * k;
        const h = (u.type === 'cav' ? 60 : mach ? 52 : 56) * k;
        shadow(x, y + 1, 13 * k * (mach ? 1.3 : 1), 5 * k);
        const tilt = u.lunge > 0 ? Math.sin((u.lunge / 0.2) * Math.PI) * 0.22 * u.face : moving && !mach ? Math.sin(ph) * 0.05 : 0, kb = u.flash > 0 ? -u.face * 2.5 : 0;
        g.save(); g.translate(x + kb, y - hop); g.rotate(tilt); sprite(im, 0, 0, h, flip, 1 / Math.sqrt(sq), sq, u.flash); g.restore();
      }
      // 장수 얼굴 + 병력 막대
      const by = u.y - 72 * k;
      pill(u.x - 20, by + 6, 46, 8, u.troops / u.max, u.side);
      const cx = u.x - 28, cy = by + 10;
      g.beginPath(); g.arc(cx, cy, 12, 0, Math.PI * 2); g.fillStyle = TEAM[u.side]; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
      if (u.lead.img) { g.save(); g.beginPath(); g.arc(cx, cy, 10, 0, Math.PI * 2); g.clip(); g.fillStyle = TEAM_L[u.side]; g.fillRect(cx - 10, cy - 10, 20, 20); const iw = 22, ih = iw * u.lead.img.height / u.lead.img.width; g.drawImage(u.lead.img, cx - iw / 2, cy - 9, iw, ih); g.restore(); }
      else label(TYPES[u.type].name[set][0], cx, cy + 5, 13, '#fff', TEAM[u.side]);
      if (u.lead.heroId || u.lead.boss || u === sel || pv) label(u.lead.name.slice(0, 6), u.x + 3, by + 2, 12);
      if (u.gauge >= 100 && !u.side) { const b2 = Math.abs(Math.sin(now / 200)) * 3; label('필살기!', u.x + 3, by - 12 - b2, 12, '#ffe14d', '#6a3a00'); }
      if (u.stun > 0) for (let s2 = 0; s2 < 3; s2++) { const a = now / 250 + s2 * 2.1; label('★', u.x + Math.cos(a) * 16, u.y - 56 * k + Math.sin(a) * 5, 12, '#ffe14d', '#6a3a00'); }
      if (u === sel) { const b2 = Math.abs(Math.sin(now / 180)) * 5; g.fillStyle = '#ffe14d'; g.strokeStyle = '#6a3a00'; g.lineWidth = 2; g.beginPath(); g.moveTo(u.x - 8, by - 26 - b2); g.lineTo(u.x + 8, by - 26 - b2); g.lineTo(u.x, by - 16 - b2); g.closePath(); g.fill(); g.stroke(); }
    }
    // 불꽃
    for (const fi of fires) for (const p of fi.pts) {
      const k = depth(fi.y + p.dy), fl = 1 + Math.sin(now / 90 + p.ph) * 0.12, a = Math.min(1, fi.t);
      g.globalAlpha = a; if (pic.fire) sprite(pic.fire, fi.x + p.dx, fi.y + p.dy, 34 * k * p.s, p.ph > 3, 1, fl); else label('🔥', fi.x + p.dx, fi.y + p.dy, 20); g.globalAlpha = 1;
    }
    // 효과 (처음 나올 때 알갱이를 함께 뿌려요 — 2인 대결 손님 화면에서도 똑같이)
    for (const e of fx) {
      if (!e._p) { e._p = 1;
        if (e.k === 'hit') { P2.spark(e.x, e.y, 5, set === 3 ? '#9ff0ff' : '#ffe9a0', 170); P2.dust(e.x, e.y + 20, 1); }
        else if (e.k === 'boom') { P2.smoke(e.x, e.y - 10, 6, 1.1, 'rgba(235,230,220,0.7)'); P2.dust(e.x, e.y + 6, 6); P2.ring(e.x, e.y + 6, 70, 'rgba(255,255,255,0.8)', 0.45); P2.debris(e.x, e.y - 6, 7, set === 3 ? ['#8a8aa0', '#5a5a70', '#c0c0d0'] : ['#7a5a3a', '#5a4030', '#9a8a70'], 180); }
        else if (e.k === 'slash') { P2.spark(e.x, e.y - 14, 14, '#fff3a0', 260); P2.ring(e.x, e.y, 60, 'rgba(255,230,120,0.9)', 0.4); P2.glow(e.x, e.y - 14, 50, 'rgba(255,230,150,0.9)', 0.25); }
        else if (e.k === 'dash') { for (let q = 0; q <= 6; q++) P2.dust(e.x + (e.x2 - e.x) * q / 6, e.y + (e.y2 - e.y) * q / 6 + 8, 2, undefined, 1.3); }
        else if (e.k === 'up') P2.twinkle(e.x, e.y, 3, '#b8ffb0');
      }
      const p = 1 - e.t / e.life;
      if (e.k === 'arrow') {
        if (p < 0) continue;
        // 한 번 쏠 때 화살 세 대 (그림자는 땅에) · 근현대는 예광탄 · 우주는 레이저
        const vol = set === 3 ? 1 : 3;
        for (let v = 0; v < vol; v++) {
          const ox = v ? ((e.x2 * 7 + v * 13) % 18) - 9 : 0, oy = v ? ((e.y2 * 5 + v * 11) % 14) - 7 : 0, pp = clamp(p * (1 + v * 0.08) - v * 0.06, 0, 1);
          if (pp <= 0) continue;
          const tx = e.x2 + ox, ty = e.y2 + oy, arc = set >= 2 ? 6 : 30;
          const x = e.x + (tx - e.x) * pp, y = e.y + (ty - e.y) * pp - Math.sin(pp * Math.PI) * arc;
          const a = Math.atan2((ty - e.y) - Math.cos(pp * Math.PI) * arc * Math.PI, tx - e.x);
          shadow(e.x + (tx - e.x) * pp, e.y + 10 + (ty - e.y) * pp, 5, 1.6, 0.18);
          g.save(); g.translate(x, y); g.rotate(a);
          if (set === 3) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(90,220,255,0.55)'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-22, 0); g.lineTo(8, 0); g.stroke(); g.strokeStyle = '#e8ffff'; g.lineWidth = 2.5; g.stroke(); g.globalCompositeOperation = 'source-over'; }
          else if (set === 2) { g.strokeStyle = 'rgba(255,220,120,0.5)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-18, 0); g.lineTo(5, 0); g.stroke(); g.strokeStyle = '#fff6c0'; g.lineWidth = 2; g.stroke(); }
          else { g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(-10, 0); g.lineTo(6, 0); g.stroke(); g.strokeStyle = '#5a3a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-10, 0); g.lineTo(6, 0); g.stroke(); g.fillStyle = '#cfd6e0'; g.beginPath(); g.moveTo(9, 0); g.lineTo(3, -3.5); g.lineTo(3, 3.5); g.closePath(); g.fill(); g.fillStyle = '#e8e0d0'; g.fillRect(-11, -2.5, 4, 1.5); g.fillRect(-11, 1, 4, 1.5); }
          g.restore();
        }
        if (p > 0.82 && !e._land) { e._land = 1; if (set === 3) { P2.spark(e.x2, e.y2, 6, '#9ff0ff', 160); P2.glow(e.x2, e.y2, 26, 'rgba(120,230,255,0.8)', 0.2); } else if (set === 2) { P2.spark(e.x2, e.y2, 4, '#ffe08a', 140); P2.dust(e.x2, e.y2 + 6, 2); } else P2.dust(e.x2, e.y2 + 6, 2, 'rgba(214,190,140,0.45)', 0.7); }
      }
      else if (e.k === 'hit') { if (p < 0.55) { const q = p / 0.55, sd = ((e.x * 7) | 0) % 2 ? 1 : -1; g.globalAlpha = 1 - q; g.strokeStyle = '#fff'; g.lineWidth = 3.5 * (1 - q) + 1; g.lineCap = 'round'; g.beginPath(); g.arc(e.x, e.y + 4, 14 + q * 6, sd > 0 ? -2.2 : -0.9, sd > 0 ? -0.9 + q * 0.4 : 0.4 + q * 0.4); g.stroke(); g.globalAlpha = 1; } const s = 0.5 + p * 0.6; g.globalAlpha = 1 - p; if (pic.puff) sprite(pic.puff, e.x, e.y + 12 * s, 26 * s, false); else { g.fillStyle = '#fff'; g.beginPath(); g.arc(e.x, e.y, 4 + p * 8, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; }
      else if (e.k === 'boom') { const s = 0.6 + p * 0.9; g.globalAlpha = 1 - p * 0.9; if (pic.puff) sprite(pic.puff, e.x, e.y + 20 * s, 60 * s, false); else { g.fillStyle = '#eee'; g.beginPath(); g.arc(e.x, e.y - 6, 10 + p * 26, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; for (let s2 = 0; s2 < 5; s2++) { const a = s2 * 1.26; label('★', e.x + Math.cos(a) * p * 40, e.y - 20 + Math.sin(a) * p * 26, 12, '#ffe14d', '#6a3a00'); } }
      else if (e.k === 'slash') { g.strokeStyle = `rgba(255,255,255,${1 - p})`; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(e.x, e.y - 14, 22 + p * 12, -0.9, 0.9); g.stroke(); g.strokeStyle = `rgba(255,225,77,${1 - p})`; g.lineWidth = 3; g.stroke(); }
      else if (e.k === 'dash') { g.lineCap = 'round'; g.strokeStyle = `rgba(255,255,255,${0.8 * (1 - p)})`; g.lineWidth = 14; g.beginPath(); g.moveTo(e.x, e.y - 12); g.lineTo(e.x2, e.y2 - 12); g.stroke(); g.strokeStyle = `rgba(255,200,60,${1 - p})`; g.lineWidth = 6; g.stroke(); }
      else if (e.k === 'mark') { const b2 = Math.abs(Math.sin(p * Math.PI * 2)) * 6; g.globalAlpha = 1 - p * 0.6; g.lineWidth = 3; g.strokeStyle = e.c; g.beginPath(); g.ellipse(e.x, e.y + 2, 14 + p * 8, 6 + p * 3, 0, 0, Math.PI * 2); g.stroke(); g.fillStyle = e.c; g.strokeStyle = '#2a1c14'; g.lineWidth = 2; g.beginPath(); g.moveTo(e.x - 7, e.y - 20 - b2); g.lineTo(e.x + 7, e.y - 20 - b2); g.lineTo(e.x, e.y - 10 - b2); g.closePath(); g.fill(); g.stroke(); g.globalAlpha = 1; }
      else if (e.k === 'up') { g.globalAlpha = 1 - p; label('▲', e.x - 8, e.y - p * 24, 15, '#7dff8a', '#1a5a20'); label('+', e.x + 10, e.y - 6 - p * 20, 15, '#7dff8a', '#1a5a20'); g.globalAlpha = 1; }
      else if (e.k === 'dmg') { const s = p < 0.15 ? 0.6 + p / 0.15 * 0.6 : 1.2 - (p - 0.15) * 0.3; g.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1; label(e.text, e.x, e.y - p * 26, 17 * s, e.side ? '#ffe0da' : '#fff3a0', e.side ? '#a01a10' : '#6a3a00'); g.globalAlpha = 1; }
      else if (e.k === 'name') {
        const s = p < 0.12 ? 0.5 + p / 0.12 * 0.5 : 1, y = e.y - p * 10; g.font = `${18 * s}px Jua, sans-serif`; const w = g.measureText(e.text).width + 22;
        g.globalAlpha = p > 0.8 ? (1 - p) / 0.2 : 1;
        rr(e.x - w / 2, y - 22 * s, w, 30 * s, 15 * s); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = TEAM[e.side]; g.stroke();
        g.beginPath(); g.moveTo(e.x - 6, y + 8 * s); g.lineTo(e.x + 6, y + 8 * s); g.lineTo(e.x, y + 15 * s); g.closePath(); g.fillStyle = TEAM[e.side]; g.fill();
        g.fillStyle = e.side ? '#a01a10' : '#123a7a'; g.textAlign = 'center'; g.fillText(e.text, e.x, y); g.globalAlpha = 1;
      }
    }
    for (const fi of fires) { fi._e = (fi._e || 0) - fdt; if (fi._e <= 0) { fi._e = 0.09; P2.ember(fi.x + rnd(-fi.r * 0.6, fi.r * 0.6), fi.y + rnd(-fi.r * 0.3, fi.r * 0.3), 1); if (Math.random() < 0.4) P2.smoke(fi.x + rnd(-fi.r * 0.5, fi.r * 0.5), fi.y - 20, 1, 0.8, 'rgba(60,50,50,0.4)'); } }
    P2.draw(g);
    amb.draw(g, fdt, now / 1000);
    grade(g, W, H, set); vignette(g, W, H, 0.38);
    if (planMode) { g.fillStyle = 'rgba(255,225,77,.10)'; g.fillRect(0, 0, W, H); label(planMode === 'fire' ? '불을 놓을 곳을 눌러요' : '복병을 숨길 곳을 눌러요', W / 2, 34, 22, '#ffe14d', '#6a3a00'); }
  }

  // ---------- 돌리기 ----------
  let last = performance.now(), raf = 0, hudT = 0, fdt = 0.016;
  let netT = 0, heard = performance.now(), pingT = 0;
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; fdt = paused ? 0 : dt * (stopT > 0 ? 0.15 : speed);
    P2.step(fdt);
    if (isGuest) guestTick(dt);
    else if (!paused && !over) { if (stopT > 0) stopT -= dt; else { let t = dt * speed; while (t > 0 && !over) { const s = Math.min(t, 0.025); step(s); t -= s; } } }
    if (isHost && !over) { netT -= dt; if (netT <= 0) { netT = 0.1; pv.send(snap()); } }
    if (isGuest && !over) { pingT -= dt; if (pingT <= 0) { pingT = 3; pv.send({ t: 'p' }); } }
    if (pv && !over && now - heard > 15000) endVoid();
    draw(now);
    hudT -= dt; if (hudT <= 0) { hudT = 0.15; updHud(); }
    if (!over) raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  sfx('doom1');
  if (!isGuest) setTimeout(() => jz({ k: 'start', side: 0, x: W / 2, y: H / 2, sub: pv ? `${pv.myName || ''} vs ${pv.foeName || ''}` : (cfg.foe?.name ? `상대: ${cfg.foe.name}` : '') }), 350);

  // ---------- 2인 대결: 주고받기 ----------
  const sentName = new Set();
  // 손맛 연출 틀기 (flip: 2인 대결 손님 화면 — 편과 좌우가 거울)
  function playJz(e, flip) {
    const side = flip ? 1 - e.side : e.side, x = flip ? W - e.x : e.x, mineSide = side === 0;
    const cv = root.querySelector('#wCv'), stage = root.querySelector('.war-stage') || cv;
    const scr = (wx, wy) => { const r = cv.getBoundingClientRect(), rr = root.getBoundingClientRect(); return [r.left - rr.left + wx * r.width / W, r.top - rr.top + wy * r.height / H]; };
    if (e.k === 'kill') {
      sfx('hit2'); sfx('bigboom'); P2.ring(x, e.y + 6, 110, mineSide ? 'rgba(255,120,100,0.9)' : 'rgba(255,240,160,0.95)', 0.55, 7); P2.glow(x, e.y - 10, 90, 'rgba(255,220,150,0.85)', 0.3); P2.decal(x, e.y + 8, 30);
      if (mineSide) { J.shake(stage, 9, 320); J.flash(root, 'rgba(255,40,30,.22)'); const [sx, sy] = scr(x, e.y - 40); J.pop(root, sx, sy, `${e.name || '우리 부대'} 무너짐`, 'bad'); }
      else {
        J.shake(stage, 6, 260); sfx('coins');
        const now = performance.now(); kills = now - killT < 9000 ? kills + 1 : 1; killT = now;
        const [sx, sy] = scr(x, e.y - 40); J.pop(root, sx, sy, kills >= 2 ? `${kills}연속 격파!` : '격파!', 'good big');
        if (kills >= 3) J.banner(root, `${kills}연속 격파!`, { sub: '기세가 올랐어요', ms: 1100 });
      }
    } else if (e.k === 'tac') {
      sfx('whoosh'); setTimeout(() => sfx('slam'), 180); if (!flip && !pv) stopT = 0.32;
      J.cutin(root, { img: e.img || '', name: e.skill, line: e.name ? `${e.name}${mineSide ? '' : ' (적)'}` : '', tone: mineSide ? 'gold' : 'red', ms: 1050 });
      setTimeout(() => J.shake(stage, e.type === 'cav' ? 12 : 9, 360), 250);
    } else if (e.k === 'plan') {
      const P1 = { fire: ['화계!', 'boom', 'red'], rally: ['사기 진작!', 'horn', 'gold'], ambush: ['복병 출현!', 'drum', 'blue'] }[e.id] || ['작전!', 'horn', 'gold'];
      sfx(P1[1]); J.banner(root, mineSide ? P1[0] : `적의 ${P1[0]}`, { tone: mineSide ? P1[2] : 'red', ms: 1100 });
      if (e.id === 'fire') J.shake(stage, 8, 320);
    } else if (e.k === 'base') {
      sfx(e.big ? 'boom' : 'hit2');
      { const b = bases[side]; P2.debris(b.x + rnd(-30, 30), b.y - 30, e.big ? 12 : 5, set === 3 ? ['#8a8aa0', '#5a5a70', '#c0c0d0'] : ['#8a7a6a', '#6a5a4a', '#b0a090'], e.big ? 240 : 160, b.y + 30); P2.smoke(b.x + rnd(-20, 20), b.y - 30, e.big ? 4 : 2, 1); if (e.big) P2.glow(b.x, b.y - 30, 80, 'rgba(255,180,90,0.8)', 0.3); }
      if (mineSide) { J.shake(stage, e.big ? 10 : 5, 300); J.flash(root, 'rgba(255,30,20,.25)'); } else J.shake(stage, e.big ? 6 : 3, 220);
    } else if (e.k === 'start') { sfx('drum'); setTimeout(() => sfx('roar'), 900); J.banner(root, '전투 시작!', { sub: e.sub || '', ms: 1500 }); }
  }
  function snap() {
    const out = { t: 's', tm: +time.toFixed(1), jr: +jr1.toFixed(2),
      u: units.map(u => { const a = [u.id, u.side, u.type, Math.round(u.x), Math.round(u.y), Math.round(u.troops), u.max, u.face, Math.round(u.gauge), u.stun > 0 ? 1 : 0, u.flash > 0 ? 1 : 0, u.alive ? 1 : 0, u.lunge > 0 ? 1 : 0, (u.tx !== null || (u.target && dist(u, u.target) > TYPES[u.type].range + 2)) ? 1 : 0]; if (!sentName.has(u.id)) { sentName.add(u.id); a.push(u.lead.name); } return a; }),
      b: bases.map(b => [Math.round(b.hp), b.flash > 0 ? 1 : 0]), f: forts.map(f => [f.owner, +f.prog.toFixed(2), f.who]),
      fi: fires.map(f => [Math.round(f.x), Math.round(f.y), f.r, +f.t.toFixed(1), f.side]),
      fx: fxOut.map(e => ({ ...e, x: Math.round(e.x), y: Math.round(e.y), ...(e.x2 != null ? { x2: Math.round(e.x2), y2: Math.round(e.y2) } : {}) })), j: jzOut };
    fxOut = []; jzOut = []; return out;
  }
  const flipSide = v => v < 0 ? -1 : 1 - v;
  function applySnap(m) {
    time = m.tm; jr = m.jr;
    for (const e of m.j || []) playJz(e, true);
    for (const a of m.u) {
      const [id, side, type, x, y, troops, max, face, gauge, stun, flash, alive, lunge, mv, nm] = a;
      let u = units.find(v => v.id === id);
      if (!u) { u = mk(1 - side, type, max, W - x, y, { name: nm || '복병' }); u.id = id; if (u.side === 0) setTimeout(drawCards, 0); }
      if (u.alive && !alive && u === sel) sel = null;
      u.nx = W - x; u.ny = y; u.troops = troops; u.max = max; u.face = -face; u.gauge = gauge; u.stun = stun ? 0.3 : 0; if (flash) u.flash = 0.12; u.alive = !!alive; if (lunge) u.lunge = 0.2; u.mv = mv;
    }
    if (!sel?.alive) sel = mine()[0] || null;
    bases[0].hp = m.b[1][0]; bases[1].hp = m.b[0][0]; if (m.b[1][1]) bases[0].flash = 0.12; if (m.b[0][1]) bases[1].flash = 0.12;
    m.f.forEach((v, i) => { forts[i].owner = flipSide(v[0]); forts[i].prog = v[1]; forts[i].who = flipSide(v[2]); });
    fires = []; for (const [x, y, r, t, side] of m.fi) mkFire(W - x, y, r, t, 1 - side);
    for (const e of m.fx || []) fx.push({ ...e, x: W - e.x, ...(e.x2 != null ? { x2: W - e.x2 } : {}), side: e.side != null ? 1 - e.side : e.side });
  }
  function guestTick(dt) {
    const k = Math.min(1, dt * 9);
    for (const u of units) { if (u.nx == null) continue; u.x += (u.nx - u.x) * k; u.y += (u.ny - u.y) * k; if (u.mv) u.walk += dt * 8; u.flash = Math.max(0, u.flash - dt); u.lunge = Math.max(0, (u.lunge || 0) - dt); }
    for (const b of bases) b.flash = Math.max(0, (b.flash || 0) - dt);
    for (const e of fx) e.t -= dt; fx = fx.filter(e => e.t > 0);
  }
  if (pv) pv.on(m => {
    heard = performance.now();
    if (over) return;
    if (m.t === 's' && isGuest) applySnap(m);
    else if (m.t === 'cmd' && isHost) applyCmd(m.c, 1);
    else if (m.t === 'end' && isGuest) end(m.w === 1);
    else if (m.t === 'quit') { addFx({ k: 'name', x: W / 2, y: H / 2 - 50, text: '상대가 나갔어요', side: 0, t: 2, life: 2 }); end(true); }
    else if (m.t === 'drop') endVoid();
  });
  function endVoid() {
    if (over) return; over = true; hand.done(); cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); window.removeEventListener('resize', fitCv);
    fx.push({ k: 'name', x: W / 2, y: H / 2, text: '연결이 끊겼어요', side: 1, t: 2, life: 2 }); draw(performance.now());
    setTimeout(() => { root.classList.add('out'); setTimeout(() => root.remove(), 500); cfg.onEnd?.(null, { void: true }); }, 1400);
  }

  function end(win) {
    if (over) return;
    if (isHost) pv.send({ t: 'end', w: win ? 0 : 1 });
    over = true; hand.done(); cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); window.removeEventListener('resize', fitCv);
    draw(performance.now()); updHud();
    const info = { left: mine().length, time: Math.round(240 - time) };
    setTimeout(() => { root.classList.add('out'); setTimeout(() => root.remove(), 500); cfg.onEnd?.(win, info); }, 1400);
    sfx(win ? 'fanfare' : 'wrong');
    if (win) { J.confetti(root); setTimeout(() => sfx('cheer'), 200); J.banner(root, '승리!', { sub: '적을 물리쳤어요', ms: 1400 }); } else { J.flash(root, 'rgba(0,0,0,.35)', 600); J.banner(root, '패배…', { tone: 'red', ms: 1400 }); }
  }
  return { quit: () => end(false) };
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
