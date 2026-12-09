// =============================================================
//  기술 대응 — 길목 디펜스 (킹덤러시 느낌)
//  길목 자리에 시대 발명품을 세우고 올려서 몰려오는 적을 막아요
//  그림: img/towers/{set}_{arrow|cannon|slow}.png · img/foes/{kind}.png · img/battle/ground_{set}.png (픽셀랩)
// =============================================================
import { sfx, preloadSfx } from './audio.js?v=202612100856';
import { FX, vignette, grade, cloudShadows, Ambient, hpBar } from './fx.js?v=202612100856';
import { imageSrc } from './images.js?v=202612100856';
import { unitSet } from './battle.js?v=202612100856';
import { modeChrome, coach } from './howto.js?v=202612100856';
import * as J from './juice.js?v=202612100856';

const W = 960, H = 540;
const TW = {
  arrow:  { names: ['활터', '신기전', '기관총 진지', '레이저 포탑'], cost: 70, range: 125, dmg: 13, rate: 0.65 },
  cannon: { names: ['투석기', '천자총통', '박격포', '플라스마 포'], cost: 110, range: 115, dmg: 30, rate: 1.9, splash: 44 },
  slow:   { names: ['가시 목책', '마름쇠 함정', '철조망', '중력장 장치'], cost: 80, range: 100, dmg: 5, rate: 1.0, slow: 0.45 },
};
const PATHS = [
  [[980, 120], [760, 120], [700, 300], [480, 300], [420, 110], [250, 110], [200, 420], [-20, 420]],
  [[980, 430], [780, 430], [720, 160], [520, 160], [470, 420], [270, 420], [220, 170], [-20, 170]],
  [[980, 270], [820, 270], [780, 90], [560, 90], [520, 450], [330, 450], [290, 270], [-20, 270]],
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const loadImg = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** cfg: { title, era, lvl, ease, hearts, kind, titled, foe:{name,img}, fallback(type), onEnd(win, info) } */
export async function runDefense(cfg) {
  const set = unitSet(cfg.era), ease = clamp(cfg.ease ?? 0.5, 0, 1), lvl = cfg.lvl || cfg.era;
  const pic = {};
  await Promise.all([
    ['ground', imageSrc('battle', `ground_${set}`)],
    ...Object.keys(TW).map(k => ['t_' + k, imageSrc('towers', `${set}_${k}`)]),
    ['foe_inv', imageSrc('units', `${set}_spear`)], ['foe_run', imageSrc('units', `${set}_cav`)],
    ['foe_inv_f', imageSrc('units', `${set}_spear_f`)], ['foe_run_f', imageSrc('units', `${set}_cav_f`)], ['foe_inv_b', imageSrc('units', `${set}_spear_b`)], ['foe_run_b', imageSrc('units', `${set}_cav_b`)],
    ['pest', imageSrc('foes', cfg.kind === 'pla' ? 'germ' : cfg.kind === 'dis' ? 'dust' : 'shadow')],
    ['boss', cfg.foe?.img], ['home', imageSrc('battle', `base_${set}`)], ['road', imageSrc('battle', `road_${set}`)],
  ].map(async ([k, src]) => { pic[k] = await loadImg(src); }));
  const invader = cfg.kind === 'inv';
  // v2.4.1 화면 효과
  const P2 = new FX(), amb = new Ambient(W, H, set, 20); let fdt = 0.016; preloadSfx();
  const redden = img => { if (!img) return null; const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(220,40,30,.28)'; x.fillRect(0, 0, c.width, c.height); return c; };
  if (invader) for (const k of ['foe_inv', 'foe_run', 'foe_inv_f', 'foe_run_f', 'foe_inv_b', 'foe_run_b']) pic[k] = redden(pic[k]);
  // 길이 아래로 꺾이면 정면, 위로 꺾이면 뒷모습
  const look = (t, v = '') => invader ? (v && !(t === 'runner' && set >= 2) && pic[(t === 'runner' ? 'foe_run' : 'foe_inv') + '_' + v]) || (t === 'runner' ? pic.foe_run : pic.foe_inv) || cfg.fallback?.(t) : pic.pest || pic.boss || cfg.fallback?.(t);

  // 길
  const P = PATHS[Math.floor(Math.random() * PATHS.length)].map(([x, y]) => ({ x, y }));
  const segs = []; let total = 0;
  for (let i = 0; i < P.length - 1; i++) { const L = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y); segs.push({ a: P[i], b: P[i + 1], L, s: total }); total += L; }
  const at = d => { const sg = segs.find(s => d <= s.s + s.L) || segs[segs.length - 1]; const t = clamp((d - sg.s) / sg.L, 0, 1); return { x: sg.a.x + (sg.b.x - sg.a.x) * t, y: sg.a.y + (sg.b.y - sg.a.y) * t, dir: Math.sign(sg.b.x - sg.a.x) || 1, vy: Math.abs(sg.b.y - sg.a.y) > Math.abs(sg.b.x - sg.a.x) ? Math.sign(sg.b.y - sg.a.y) : 0 }; };
  const nearPath = p => segs.some(sg => { const vx = sg.b.x - sg.a.x, vy = sg.b.y - sg.a.y, t = clamp(((p.x - sg.a.x) * vx + (p.y - sg.a.y) * vy) / (sg.L * sg.L), 0, 1); return Math.hypot(p.x - sg.a.x - vx * t, p.y - sg.a.y - vy * t) < 46; });
  // 세울 자리: 길에서 60~80 떨어진 곳
  const spots = [];
  for (let d = 90; d < total - 60 && spots.length < 10; d += 70) {
    const p = at(d), q = at(d + 4), nx = -(q.y - p.y), ny = q.x - p.x, n = Math.hypot(nx, ny) || 1;
    for (const sgn of [1, -1]) {
      const s = { x: p.x + nx / n * 66 * sgn, y: p.y + ny / n * 66 * sgn };
      if (s.x < 40 || s.x > W - 40 || s.y < 50 || s.y > H - 30 || nearPath(s) || spots.some(o => Math.hypot(o.x - s.x, o.y - s.y) < 78)) continue;
      spots.push({ ...s, tower: null }); break;
    }
  }

  if (window.__warDebug) window.__tdBuild = list => list.forEach((k, i) => { if (spots[i]) spots[i].tower = { k, lv: 1 + (i % 3), cd: 0, spent: TW[k].cost, born: 0.6 }; });
  // 적 물결
  const hpK = (1 + (lvl - 1) * 0.24) * (1.35 - ease * 0.45), tier = 1 + set * 0.25;
  const waves = [], nW = clamp(5 + Math.floor(lvl / 3), 5, 8);
  for (let w = 0; w < nW; w++) {
    const list = [];
    const n = 7 + Math.round(w * 2.5);
    for (let i = 0; i < n; i++) list.push(i % 5 === 4 ? 'tank' : i % 3 === 2 ? 'runner' : 'grunt');
    if (w === nW - 1) list.push('boss');
    waves.push(list);
  }
  const FOE = { grunt: { hp: 55, sp: 38, gold: 6, size: 28 }, runner: { hp: 32, sp: 72, gold: 5, size: 24 }, tank: { hp: 170, sp: 25, gold: 14, size: 34 }, boss: { hp: 700 + lvl * 140, sp: 20, gold: 80, size: 60 } };
  let lives = (cfg.hearts || 5) * 2, money = Math.round(180 + ease * 110 + (cfg.titled ? 100 : 0)), wave = 0, spawnQ = [], spawnT = 0, nextT = 14, foes = [], shots = [], fx = [], over = false, speed = 1, paused = false, sel = null;

  const root = document.createElement('div'); root.className = 'war td'; root.id = 'td';
  const UI = id => imageSrc('ui', id) || `img/ui/${id}.png`;
  root.innerHTML = `<div class="war-top has-ctl"><div class="td-stat life"><b>♥</b><span id="tLives"></span></div><div class="td-stat money"><b class="tdg">⚙</b><span id="tMoney"></span></div>
      <div class="td-stat wave"><small>물결</small><span id="tWave"></span></div><span style="flex:1"></span><span class="dl-title">${esc(cfg.title || '')}</span>
      <button class="btn9 red" id="tNext">다음 물결 ▶</button><button id="tPause" class="mx-btn sm"><img src="${UI('ic_pause')}" alt="멈춤"></button><button id="tSpeed" class="mx-btn sm spd"><img src="${UI('ic_fast')}" alt="빠르게"><b>1×</b></button></div>
    <div class="war-stage"><canvas id="tCv" width="${W}" height="${H}"></canvas><div class="td-menu hidden" id="tMenu"></div></div>`;
  document.body.appendChild(root);
  const $ = id => root.querySelector('#' + id), cv = $('tCv'), g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const fitCv = () => { const st = cv.parentElement, w = st.clientWidth - 8, h = st.clientHeight - 8, k = Math.min(w / W, h / H); cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; };
  window.addEventListener('resize', fitCv); requestAnimationFrame(fitCv); fitCv();
  // v2.3.8 손맛: 캔버스 좌표 → 화면 좌표, 연속 처치
  const scr = (x, y) => { const r = cv.getBoundingClientRect(), rr = root.getBoundingClientRect(); return [r.left - rr.left + x * r.width / W, r.top - rr.top + y * r.height / H]; };
  const stage = () => root.querySelector('.war-stage');
  let combo = 0, comboT = 0, lastMoney = null;
  const hud = () => { $('tLives').textContent = lives; if (lastMoney === null) $('tMoney').textContent = money; else if (money !== lastMoney) J.count($('tMoney'), money, 320); lastMoney = money; $('tWave').textContent = `${Math.min(wave, nW)} / ${nW}`; $('tNext').disabled = wave >= nW || spawnQ.length > 0; };
  hud();
  const startWave = () => { if (wave >= nW) return; spawnQ = waves[wave].slice(); wave++; spawnT = 0; nextT = 20; hud();
    const boss = spawnQ.includes('boss'); sfx('drum'); if (boss) setTimeout(() => sfx('roar'), 700);
    J.banner(root, boss ? '마지막 물결 · 보스 등장!' : `${wave}번째 물결!`, { sub: boss ? '끝까지 막아요!' : `적 ${spawnQ.length}명이 몰려와요`, tone: boss ? 'red' : 'gold', ms: 1400 }); if (boss) J.shake(stage(), 6, 400); };
  $('tNext').onclick = () => { if (spawnQ.length || wave >= nW) return; money += Math.max(0, Math.round(nextT * 2)); startWave(); };
  const setPause = b => { paused = b; $('tPause').classList.toggle('on', paused); };
  $('tPause').onclick = () => { setPause(!paused); sfx('click'); };
  $('tSpeed').onclick = () => { speed = speed === 1 ? 2 : 1; $('tSpeed').querySelector('b').textContent = speed + '×'; $('tSpeed').classList.toggle('on', speed > 1); sfx('click'); };
  modeChrome(root, { kind: 'sci', era: cfg.era, pause: b => { if (!over) setPause(b); }, quit: () => end(false) });
  // 손가락 안내: ① 길 옆 동그라미 → ② 탑 고르기
  const hand = coach(root); let cStep = 1;
  const cvRect = (x, y) => () => { const r = cv.getBoundingClientRect(), k = r.width / W; return { left: r.left + x * k - 16, top: r.top + y * k - 16, width: 32, height: 32 }; };
  const firstSpot = () => spots.find(s => !s.tower) || spots[0];
  hand.show(cvRect(firstSpot().x, firstSpot().y), '동그라미를 눌러요');

  // 자리·탑 누르기 → 메뉴
  const menu = $('tMenu');
  const openMenu = s => {
    sel = s; const r = cv.getBoundingClientRect(), k = r.width / W;
    menu.style.left = s.x * k + cv.offsetLeft + 'px'; menu.style.top = s.y * k + cv.offsetTop + 'px';
    if (!s.tower) menu.innerHTML = Object.entries(TW).map(([k2, t]) => `<button data-b="${k2}" ${money < t.cost ? 'disabled' : ''}>${pic['t_' + k2] ? `<img src="${pic['t_' + k2].src}" alt="">` : ''}<b>${t.names[set]}</b><small>⚙${t.cost}</small></button>`).join('');
    else { const t = s.tower, up = Math.round(TW[t.k].cost * 0.8 * t.lv); menu.innerHTML = `${t.lv < 3 ? `<button data-u="1" ${money < up ? 'disabled' : ''}><b>올리기 Lv.${t.lv + 1}</b><small>⚙${up}</small></button>` : '<button disabled><b>최고 단계</b></button>'}<button data-s="1"><b>팔기</b><small>⚙${Math.round(t.spent * 0.6)}</small></button>`; }
    menu.classList.remove('hidden');
    if (cStep === 1 && !s.tower) { cStep = 2; hand.show(() => menu.querySelector('button:not([disabled])'), '탑을 골라요'); }
  };
  menu.onclick = e => {
    const b = e.target.closest('button'); if (!b || b.disabled || !sel) return;
    if (b.dataset.b) { const t = TW[b.dataset.b]; money -= t.cost; sel.tower = { k: b.dataset.b, lv: 1, cd: 0, spent: t.cost, born: 0.45 }; setTimeout(() => { if (!s0) return; P2.dust(s0.x, s0.y + 6, 8, undefined, 1.3); P2.ring(s0.x, s0.y + 6, 50, 'rgba(255,255,255,0.8)', 0.35); }, 300); const s0 = sel; sfx('slam'); J.shake(stage(), 4, 200); { const [sx, sy] = scr(sel.x, sel.y - 40); J.pop(root, sx, sy, `${t.names[set] || '건설'}!`, 'good'); } if (cStep === 2) { cStep = 3; hand.done(); } }
    else if (b.dataset.u) { const up = Math.round(TW[sel.tower.k].cost * 0.8 * sel.tower.lv); money -= up; sel.tower.lv++; P2.twinkle(sel.x, sel.y - 30, 10, '#ffe066'); P2.ring(sel.x, sel.y + 6, 46, 'rgba(255,230,120,0.9)', 0.4); sel.tower.spent += up; sfx('levelup'); sfx('spark'); { const [sx, sy] = scr(sel.x, sel.y - 46); J.pop(root, sx, sy, `강화 Lv.${sel.tower.lv}!`, 'blue big'); } }
    else if (b.dataset.s) { money += Math.round(sel.tower.spent * 0.6); sel.tower = null; sfx('coin'); }
    menu.classList.add('hidden'); sel = null; hud();
  };
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    const s = spots.find(s => Math.hypot(s.x - x, s.y - y) < 30);
    if (s) { openMenu(s); sfx('click'); } else { menu.classList.add('hidden'); sel = null; if (cStep === 2) { cStep = 1; hand.show(cvRect(firstSpot().x, firstSpot().y), '동그라미를 눌러요'); } }
  });

  function step(dt) {
    if (!spawnQ.length && wave < nW && !foes.length) { nextT -= dt; if (nextT <= 0) startWave(); }
    if (spawnQ.length) { spawnT -= dt; if (spawnT <= 0) { const t = spawnQ.shift(), F = FOE[t]; foes.push({ t, d: 0, hp: F.hp * hpK, max: F.hp * hpK, sp: F.sp, slowT: 0, flash: 0, wob: Math.random() * 6 }); spawnT = t === 'boss' ? 2 : 0.9; hud(); } }
    for (const f of foes) {
      f.flash = Math.max(0, f.flash - dt); f.slowT = Math.max(0, f.slowT - dt);
      f.d += f.sp * (f.slowT > 0 ? 0.55 : 1) * dt; f.wob += dt * 8;
      if (f.d >= total) { f.dead = true; lives -= f.t === 'boss' ? 5 : 1; sfx('wrong'); sfx('hit2'); fx.push({ k: 'leak', t: 0.5, life: 0.5 }); hud(); J.shake(stage(), f.t === 'boss' ? 14 : 7, 320); J.flash(root, 'rgba(255,30,20,.28)'); { const [sx, sy] = scr(P[P.length - 1].x < 0 ? 40 : P[P.length - 1].x, P[P.length - 1].y); J.pop(root, sx, sy, `♥ -${f.t === 'boss' ? 5 : 1}`, 'bad big'); } }
    }
    for (const s of spots) {
      const t = s.tower; if (!t) continue; const T = TW[t.k], range = T.range * (1 + (t.lv - 1) * 0.12);
      t.cd -= dt; if (t.cd > 0) continue;
      const tgt = foes.filter(f => !f.dead && Math.hypot(at(f.d).x - s.x, at(f.d).y - s.y) < range).sort((a, b) => b.d - a.d)[0];
      if (!tgt) continue;
      t.cd = T.rate / (1 + (t.lv - 1) * 0.15);
      shots.push({ k: t.k, x: s.x, y: s.y - 20, tgt, t: 0, dmg: T.dmg * tier * (1 + (t.lv - 1) * 0.6), lv: t.lv }); t.kick = 0.16;
      if (t.k === 'cannon') { P2.smoke(s.x, s.y - 34, 2, 0.6, 'rgba(220,220,220,0.6)'); P2.glow(s.x, s.y - 30, 26, set === 3 ? 'rgba(255,120,255,0.9)' : 'rgba(255,200,120,0.9)', 0.12); }
      if (Math.random() < (t.k === 'cannon' ? 0.9 : 0.35)) sfx(t.k === 'cannon' ? (set === 3 ? 'plasma' : 'cannon') : t.k === 'slow' ? 'spark' : set === 3 ? 'laser' : set === 2 ? 'cannon' : 'arrow');
    }
    for (const sh of shots) {
      sh.t += dt * 3.2; if (sh.t < 1) continue; sh.done = true;
      const p = at(sh.tgt.d);
      if (sh.k === 'cannon') { for (const f of foes) if (!f.dead && Math.hypot(at(f.d).x - p.x, at(f.d).y - p.y) < TW.cannon.splash) hit(f, sh.dmg); fx.push({ k: 'boom', x: p.x, y: p.y, t: 0.4, life: 0.4 }); sfx('boom'); J.shake(stage(), 3, 160);
        P2.glow(p.x, p.y - 8, 54, set === 3 ? 'rgba(255,120,255,0.9)' : 'rgba(255,190,90,0.95)', 0.25); P2.smoke(p.x, p.y - 6, 4, 1); P2.debris(p.x, p.y - 4, 8, set === 3 ? ['#8a8aa0', '#5a5a70', '#c0c0d0'] : ['#7a5a3a', '#5a4030', '#9a8a70'], 200); P2.ring(p.x, p.y + 4, TW.cannon.splash * 1.3, 'rgba(255,240,200,0.8)', 0.35); P2.decal(p.x, p.y + 4, 18); }
      else { hit(sh.tgt, sh.dmg); if (sh.k === 'slow') { sh.tgt.slowT = 1.6; P2.ring(p.x, p.y + 2, 30, 'rgba(140,210,255,0.95)', 0.35, 4); P2.twinkle(p.x, p.y - 12, 4, '#c8f0ff'); } else P2.spark(p.x, p.y - 12, 4, set === 3 ? '#9ff0ff' : '#ffe9a0', 140); }
    }
    shots = shots.filter(s => !s.done);
    foes = foes.filter(f => !f.dead);
    for (const e of fx) e.t -= dt; fx = fx.filter(e => e.t > 0);
    if (lives <= 0) return end(false);
    if (wave >= nW && !spawnQ.length && !foes.length) return end(true);
  }
  function hit(f, d) {
    if (f.dead) return; f.hp -= d; f.flash = 0.1; if (Math.random() < 0.25) sfx('hit');
    if (f.hp <= 0) {
      f.dead = true; money += FOE[f.t].gold; hud(); sfx('pop'); sfx('coins');
      const p = at(f.d), [sx, sy] = scr(p.x, p.y - 30), now = performance.now();
      { const im = f.t === 'boss' ? pic.boss || look('grunt') : look(f.t); P2.fall(im, p.x, p.y + 6, FOE[f.t].size * 1.3, p.dir < 0, p.dir < 0 ? 1 : -1); P2.smoke(p.x, p.y - 10, f.t === 'boss' ? 8 : 2, f.t === 'boss' ? 1.4 : 0.7, 'rgba(235,230,220,0.65)'); P2.coin(p.x, p.y - 14, f.t === 'boss' ? 8 : f.t === 'tank' ? 3 : 1); if (f.t === 'boss') { P2.ring(p.x, p.y, 120, 'rgba(255,240,160,0.95)', 0.6, 7); P2.debris(p.x, p.y - 10, 16, undefined, 260); } }
      combo = now - comboT < 1600 ? combo + 1 : 1; comboT = now;
      J.pop(root, sx, sy, combo >= 3 ? `${combo}연속! +${FOE[f.t].gold}` : `+${FOE[f.t].gold}`, combo >= 3 ? 'good big' : 'good');
      J.coins(root, { x: sx, y: sy }, $('tMoney'), f.t === 'boss' ? 10 : f.t === 'tank' ? 3 : 1);
      if (combo === 5 || combo === 10) J.banner(root, `${combo}연속 처치!`, { sub: '대단해요', ms: 1000 });
      if (f.t === 'boss') { sfx('bigboom'); J.shake(stage(), 16, 600); J.flash(root, 'rgba(255,240,180,.6)', 400); J.banner(root, '보스 격파!', { ms: 1500 }); }
    }
  }

  function draw(now) {
    const T = now / 1000;
    if (pic.ground) { const s = Math.max(W / pic.ground.width, H / pic.ground.height); g.drawImage(pic.ground, (W - pic.ground.width * s) / 2, (H - pic.ground.height * s) / 2, pic.ground.width * s, pic.ground.height * s); }
    else { g.fillStyle = set === 3 ? '#4a4658' : '#6f9a4a'; g.fillRect(0, 0, W, H); }
    if (set < 3) cloudShadows(g, W, H, T, 0.09);
    // 길 (가장자리 그늘 → 흙길)
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
    g.strokeStyle = 'rgba(20,12,4,0.28)'; g.lineWidth = 58; g.stroke();
    g.strokeStyle = set === 3 ? '#2a2838' : '#6a4a28'; g.lineWidth = 50; g.stroke();
    g.strokeStyle = pic.road ? (roadPat ||= g.createPattern(pic.road, 'repeat')) : set === 3 ? '#3e3a52' : '#c49a62'; g.lineWidth = 42; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 16; g.stroke();
    // 길 위로 흘러가는 화살표 (적이 오는 방향)
    g.save(); g.setLineDash([3, 26]); g.lineDashOffset = -T * 40; g.strokeStyle = 'rgba(255,240,200,0.35)'; g.lineWidth = 4; g.stroke(); g.restore();
    P2.drawGround(g);
    // 적이 나오는 곳 (붉은 소용돌이) · 우리 마을
    { const s0 = P[0], x = Math.min(W - 20, s0.x), y = s0.y, r = 34 + Math.sin(T * 3) * 3; const gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, 'rgba(255,90,60,0.65)'); gr.addColorStop(1, 'rgba(120,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2); g.fill(); }
    if (pic.home) { const w = 120, h = w * pic.home.height / pic.home.width; g.fillStyle = 'rgba(20,30,10,0.3)'; g.beginPath(); g.ellipse(40, P[P.length - 1].y + 24, 56, 14, 0, 0, Math.PI * 2); g.fill(); g.drawImage(pic.home, -20, P[P.length - 1].y - h + 30, w, h); }
    // 자리·탑
    for (const s of spots) {
      if (!s.tower) {
        const pz = 1 + Math.sin(now / 300 + s.x) * 0.06;
        g.fillStyle = 'rgba(30,20,10,0.25)'; g.beginPath(); g.ellipse(s.x, s.y + 3, 27, 15, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = s === sel ? '#ffe14d77' : 'rgba(255,248,225,0.32)'; g.beginPath(); g.ellipse(s.x, s.y, 26 * pz, 15 * pz, 0, 0, Math.PI * 2); g.fill();
        g.save(); g.setLineDash([6, 5]); g.lineDashOffset = -now / 70; g.strokeStyle = s === sel ? '#ffe14d' : '#ffffff'; g.lineWidth = 2.5; g.stroke(); g.restore();
        g.font = '20px Jua, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#2a1c14'; g.strokeText('+', s.x, s.y + 7); g.fillStyle = '#fff'; g.fillText('+', s.x, s.y + 7);
        continue;
      }
      const t = s.tower, im = pic['t_' + t.k], sz = 52 + t.lv * 6;
      t.kick = Math.max(0, (t.kick || 0) - fdt); t.born = Math.max(0, (t.born || 0) - fdt);
      if (s === sel) { g.fillStyle = 'rgba(255,224,102,0.08)'; g.strokeStyle = '#ffe06699'; g.lineWidth = 2; g.beginPath(); g.arc(s.x, s.y, TW[t.k].range * (1 + (t.lv - 1) * 0.12), 0, Math.PI * 2); g.fill(); g.stroke(); }
      g.fillStyle = 'rgba(20,14,6,0.35)'; g.beginPath(); g.ellipse(s.x, s.y + 8, sz * 0.42, sz * 0.16, 0, 0, Math.PI * 2); g.fill();
      const drop = t.born > 0 ? -Math.pow(t.born / 0.45, 2) * 60 : 0, k = t.kick > 0 ? t.kick / 0.16 : 0, sqx = 1 + k * 0.08, sqy = 1 - k * 0.1;
      if (im) { const w = sz * sqx, h = sz * im.height / im.width * sqy; g.drawImage(im, s.x - w / 2, s.y - h + 12 + drop, w, h); }
      else { g.fillStyle = t.k === 'arrow' ? '#8a5a2a' : t.k === 'cannon' ? '#555' : '#4a7a4a'; g.fillRect(s.x - 16, s.y - 30 + drop, 32, 34); }
      // 단계 별
      for (let q = 0; q < t.lv; q++) { const x = s.x - (t.lv - 1) * 6 + q * 12, y = s.y + 20; g.fillStyle = '#2a1c14'; g.beginPath(); g.arc(x, y, 5.5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffd84a'; g.font = '10px Jua, sans-serif'; g.textAlign = 'center'; g.fillText('★', x, y + 3.5); }
    }
    // 적 (그림자 · 통통 걷기 · 맞으면 번쩍)
    for (const f of foes.slice().sort((a, b) => at(a.d).y - at(b.d).y)) {
      const p = at(f.d), F = FOE[f.t], im = f.t === 'boss' ? pic.boss || look('grunt') : look(f.t, p.vy > 0 ? 'f' : p.vy < 0 ? 'b' : ''), sz = F.size * (f.t === 'boss' ? 1.15 : 1.35), hop = Math.abs(Math.sin(f.wob)) * (f.t === 'tank' ? 1.5 : 3);
      g.fillStyle = 'rgba(20,14,6,0.3)'; g.beginPath(); g.ellipse(p.x, p.y + 5, sz * 0.34, sz * 0.12, 0, 0, Math.PI * 2); g.fill();
      if (f.t === 'boss') { g.fillStyle = `rgba(255,60,40,${0.18 + Math.sin(T * 4) * 0.06})`; g.beginPath(); g.ellipse(p.x, p.y + 5, sz * 0.6, sz * 0.22, 0, 0, Math.PI * 2); g.fill(); }
      if (im) { g.save(); g.translate(p.x, p.y - hop); if (p.dir < 0) g.scale(-1, 1); g.rotate(Math.sin(f.wob) * 0.06); if (f.flash > 0) g.filter = 'brightness(2.4)'; const h = sz, w = h * im.width / im.height; g.drawImage(im, -w / 2, -h + 6, w, h); g.restore(); g.filter = 'none'; }
      else { g.fillStyle = '#b8322a'; g.beginPath(); g.arc(p.x, p.y - 10, sz / 3, 0, Math.PI * 2); g.fill(); }
      if (f.slowT > 0) { g.strokeStyle = 'rgba(150,215,255,0.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y + 4, sz / 2.4, 6, 0, 0, Math.PI * 2); g.stroke(); if (Math.random() < 0.15) P2.twinkle(p.x, p.y - sz * 0.6, 1, '#c8f0ff'); }
      if (f.hp < f.max) hpBar(g, p.x - 14, p.y - sz - 4, 28, 4.5, f.hp / f.max, f.t === 'boss' ? '#ff9a1a' : '#ff5040');
    }
    // 쏜 것 (화살 · 포탄 · 얼음 · 레이저)
    for (const sh of shots) {
      const p = at(sh.tgt.d), tx = p.x, ty = p.y - 12, arc = sh.k === 'cannon' ? 60 : sh.k === 'slow' ? 14 : 10;
      const x = sh.x + (tx - sh.x) * sh.t, y = sh.y + (ty - sh.y) * sh.t - Math.sin(sh.t * Math.PI) * arc;
      const a = Math.atan2((ty - sh.y) - Math.cos(sh.t * Math.PI) * arc * Math.PI, tx - sh.x);
      g.fillStyle = 'rgba(20,14,6,0.22)'; g.beginPath(); g.ellipse(sh.x + (tx - sh.x) * sh.t, sh.y + 26 + (ty - sh.y) * sh.t, sh.k === 'cannon' ? 6 : 3, 2, 0, 0, Math.PI * 2); g.fill();
      if (sh.k === 'cannon') {
        if (Math.random() < 0.5) P2.smoke(x, y, 1, 0.35, 'rgba(200,200,200,0.45)');
        if (set === 3) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,120,255,0.5)'; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = 'source-over'; }
        else { g.fillStyle = '#1e1e22'; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.arc(x - 2, y - 2, 2, 0, Math.PI * 2); g.fill(); }
      } else if (sh.k === 'slow') {
        g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(120,200,255,0.45)'; g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); g.fillStyle = '#e8f8ff'; g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = 'source-over';
      } else {
        g.save(); g.translate(x, y); g.rotate(a);
        if (set === 3) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(90,220,255,0.55)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-18, 0); g.lineTo(6, 0); g.stroke(); g.strokeStyle = '#e8ffff'; g.lineWidth = 2; g.stroke(); g.globalCompositeOperation = 'source-over'; }
        else if (set === 2) { g.strokeStyle = 'rgba(255,220,120,0.6)'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-14, 0); g.lineTo(4, 0); g.stroke(); g.strokeStyle = '#fff6c0'; g.lineWidth = 1.6; g.stroke(); }
        else { g.strokeStyle = '#5a3a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-9, 0); g.lineTo(5, 0); g.stroke(); g.fillStyle = '#d8dde6'; g.beginPath(); g.moveTo(8, 0); g.lineTo(3, -3); g.lineTo(3, 3); g.closePath(); g.fill(); g.fillStyle = '#f0e8d8'; g.fillRect(-10, -2.2, 3.5, 1.4); g.fillRect(-10, 0.8, 3.5, 1.4); }
        g.restore();
      }
    }
    for (const e of fx) { const p = 1 - e.t / e.life; if (e.k === 'leak') { g.fillStyle = `rgba(255,0,0,${0.22 * (1 - p)})`; g.fillRect(0, 0, W, H); } }
    P2.draw(g);
    amb.draw(g, fdt, T);
    grade(g, W, H, set); vignette(g, W, H, 0.36);
  }

  let last = performance.now(), raf = 0, roadPat = null;
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; fdt = paused ? 0 : dt * speed; P2.step(fdt);
    if (!paused && !over) { let t = dt * speed; while (t > 0 && !over) { const s = Math.min(t, 0.025); step(s); t -= s; } }
    draw(now); if (!over) raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  function end(win) {
    if (over) return; over = true; hand.done(); cancelAnimationFrame(raf); window.removeEventListener('resize', fitCv); draw(performance.now());
    const el = document.createElement('div'); el.className = 'dl-msg on'; el.style.fontSize = '42px'; el.textContent = win ? '막아 냈다!' : '뚫렸다…'; root.appendChild(el);
    sfx(win ? 'fanfare' : 'wrong'); if (win) { J.confetti(root); setTimeout(() => sfx('cheer'), 200); } else J.shake(stage(), 12, 500);
    setTimeout(() => { root.classList.add('out'); setTimeout(() => root.remove(), 500); cfg.onEnd?.(win, { lives }); }, 1500);
  }
  return { quit: () => end(false) };
}
