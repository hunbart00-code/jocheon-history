// =============================================================
//  전장 — 쯔꾸르처럼 걸어 다니다 친구를 만나면 실시간 군사 대결!
//   · 지금 접속한 우리 반 친구만 보여요 (visits/field_학급/people/{나})
//   · 가까이 가면 '!' → 대결 신청 → 받기/거절 → 두 사람이 동시에 지휘하는 군사 게임
//   · 대결 신호는 wars 문서(kind:'field')로, 대결 중 주고받기는 net.js (바로 잇기 / 서버 중계)
// =============================================================
import * as GM from './game.js?v=202612060227';
import { G } from './game.js?v=202612060227';
import { sync } from './sync.js?v=202612060227';
import { sfx, music, soundOn } from './audio.js?v=202612060227';
import { imageSrc } from './images.js?v=202612060227';
import { H } from './data-heroes.js?v=202612060227';
import { connect } from './net.js?v=202612060227';
import { runWar } from './battle.js?v=202612060227';

const W = 1360, HH = 768;                       // 전장 크기 (지도 그림 2배)
const SPEED = 190, REACH = 96, CHALLENGE_MS = 25000, STALE = 70000;
const NCHAR = 8;                                 // 캐릭터 8명 (픽셀랩)
const WALK = { x0: 130, x1: W - 130, y0: 165, y1: HH - 80 };
// 소품: 그림·자리·크기(높이)·부딪힘 반지름 (울타리 안쪽 가장자리에만 — 가운데는 넓게 비워 둬요)
const PROPS = [
  { k: 'rack', x: 250, y: 200, h: 92, r: 30 }, { k: 'rack', x: 1110, y: 200, h: 92, r: 30 },
  { k: 'drum', x: 420, y: 196, h: 92, r: 32 }, { k: 'drum', x: 940, y: 196, h: 92, r: 32 },
  { k: 'campfire', x: 680, y: 440, h: 66, r: 34 },
  { k: 'tent_red', x: 215, y: 640, h: 140, r: 56 }, { k: 'tent_red', x: 1145, y: 640, h: 140, r: 56 },
];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wait = ms => new Promise(r => setTimeout(r, ms));
const ui = id => imageSrc('ui', id) || `img/ui/${id}.png`;
const fimg = id => imageSrc('field', id) || `img/field/${id}.png`;
const loadImg = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

let F = null;   // 열려 있는 전장
const seen = new Set();

// 내 군대: 군사 위인 먼저, 시대가 늦은 위인 먼저 4명
function myArmy() {
  const s = G.s, ids = Object.keys(s.heroes || {}).filter(id => H[id]);
  const leaders = ids.sort((a, b) => (H[b].branch === 'mil') - (H[a].branch === 'mil') || H[b].era - H[a].era).slice(0, 4).map(id => ({ heroId: id, name: H[id].name }));
  const bonus = Math.min(0.15, 0.01 * (s.era || 1) + 0.015 * leaders.length);
  return { leaders, bonus, era: s.era || 1 };
}
const myDoc = () => sync.docId;
const docOf = p => `${p.cls}_${p.no}`;

export function fieldOpen() { return !!F; }

export async function openField(ui2) {
  const s = G.s; if (!s || F) return;
  const { toast } = ui2;
  if (!sync.enabled) { toast('학급 서버에 연결되어야 전장에 들어갈 수 있어요.', 'bad', 'war'); return; }
  if (sync.classControl.paused) { toast('지금은 선생님이 게임을 멈춰 두었어요.', 'bad'); return; }
  if (s.fieldAv == null && !s.teacher) { const av = await pickChar(); if (av == null) return; s.fieldAv = av; GM.save('profile'); }
  const vid = `field_${sync.classCode}`;
  const root = document.createElement('div'); root.className = 'field'; root.id = 'field';
  let bgm = music(null);
  root.innerHTML = `<div class="fd-top">
      <div class="fd-title"><img src="${ui('em_war')}" alt=""><b>전장</b></div>
      <div class="fd-info" id="fdInfo"></div><span style="flex:1"></span>
      ${s.teacher ? '' : `<button class="btn9 navy fd-char" id="fdChar">캐릭터 바꾸기</button>`}
    </div>
    <div class="fd-stage"><canvas id="fdCv" width="${W}" height="${HH}"></canvas></div>
    <div class="fd-bot" id="fdBot"></div>
    <div class="fd-pop hidden" id="fdPop"></div>`;
  document.body.appendChild(root);
  const $ = id => root.querySelector('#' + id);
  const cv = $('fdCv'), g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const fit = () => { const st = cv.parentElement, k = Math.min(st.clientWidth / W, st.clientHeight / HH); cv.style.width = W * k + 'px'; cv.style.height = HH * k + 'px'; };
  window.addEventListener('resize', fit); requestAnimationFrame(fit); fit();

  // 그림
  const pic = { map: await loadImg(fimg('map')) };
  for (const p of PROPS) if (!pic[p.k]) pic[p.k] = await loadImg(fimg(p.k));
  const chars = [];
  const charImg = n => { n = ((n % NCHAR) + NCHAR) % NCHAR; if (!chars[n]) { chars[n] = {}; for (const d of ['s', 'n', 'e', 'w']) { loadImg(fimg(`c${n}_${d}`)).then(im => { chars[n][d] = im; }); for (let f = 0; f < 4; f++) loadImg(imageSrc('field', `c${n}_${d}${f}`)).then(im => { if (im) (chars[n][d + 'f'] ||= [])[f] = im; }); } } return chars[n]; };

  // 나
  const spec = !!s.teacher;   // 선생님은 구경만 (학생 대결에 섞이지 않게)
  const me = { name: (s.name || '나').slice(0, 8), no: s.studentNo, cls: sync.classCode, av: s.fieldAv ?? 0, era: s.era || 1, x: W / 2 + (Math.random() - 0.5) * 300, y: HH - 120, vx: 0, vy: 0, dir: 's', walk: 0, emo: '' };
  const others = new Map();   // uid → 사람
  const keys = new Set(); let goal = null;
  const state = { busy: false, outgoing: null, prompt: null, near: null };
  F = { root, close, onWars, state };
  if (window.__fieldDebug) window.__fieldState = { me, others, state, challenge: () => challenge(state.near) };

  // ---------- 위치 보내기 (아껴서) ----------
  let lastSent = 0, lastSig = '', beat = 0;
  const put = (force = false) => {
    if (spec) return;
    const sig = `${Math.sign(me.vx)},${Math.sign(me.vy)},${me.emo}`, now = Date.now();
    if (!force && sig === lastSig && now - lastSent < (me.vx || me.vy ? 2500 : 20000)) return;
    if (!force && now - lastSent < 400) return;
    lastSig = sig; lastSent = now;
    sync.roomPut(vid, { name: me.name, no: me.no, cls: me.cls, av: me.av, era: me.era, x: Math.round(me.x), y: Math.round(me.y), vx: Math.round(me.vx), vy: Math.round(me.vy), emo: me.emo, emoAt: now }).catch(e => console.warn('전장 위치', e));
  };
  put(true);
  const unsubRoom = sync.roomWatch(vid, list => {
    const now = Date.now(), live = new Set();
    for (const d of list) {
      if (d.id === sync.myUid || d.uid === sync.myUid) continue;
      if (d.at && now - d.at > STALE) continue;
      live.add(d.id);
      const o = others.get(d.id) || { x: d.x, y: d.y, walk: 0, dir: 's' };
      Object.assign(o, { id: d.id, name: d.name, no: d.no, cls: d.cls, av: d.av || 0, era: d.era || 1, tx: d.x, ty: d.y, vx: d.vx || 0, vy: d.vy || 0, emo: d.emo || '', recv: now });
      others.set(d.id, o);
    }
    for (const k of [...others.keys()]) if (!live.has(k)) others.delete(k);
  });

  // ---------- 움직이기 ----------
  const KEY = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0] };
  const onKey = e => { if (!KEY[e.key] || state.busy || e.target.closest?.('input,textarea')) return; e.preventDefault(); if (e.type === 'keydown') { keys.add(e.key); goal = null; } else keys.delete(e.key); };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  const toWorld = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * HH }; };
  cv.addEventListener('pointerdown', e => { if (state.busy || spec) return; const p = toWorld(e); goal = { x: clamp(p.x, WALK.x0, WALK.x1), y: clamp(p.y, WALK.y0, WALK.y1) }; });
  const blocked = (x, y) => PROPS.some(p => Math.hypot((x - p.x) / p.r, (y - p.y) / (p.r * 0.6)) < 1);
  function move(dt) {
    if (spec) return;
    let dx = 0, dy = 0;
    for (const k of keys) { dx += KEY[k][0]; dy += KEY[k][1]; }
    if (!dx && !dy && goal) { const gx = goal.x - me.x, gy = goal.y - me.y, d = Math.hypot(gx, gy); if (d < 6) goal = null; else { dx = gx / d; dy = gy / d; } }
    const n = Math.hypot(dx, dy); if (n) { dx /= n; dy /= n; }
    if (state.busy) dx = dy = 0;
    me.vx = dx * SPEED; me.vy = dy * SPEED;
    if (n) {
      me.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n');
      let nx = clamp(me.x + me.vx * dt, WALK.x0, WALK.x1), ny = clamp(me.y + me.vy * dt, WALK.y0, WALK.y1);
      if (blocked(nx, ny)) { if (!blocked(nx, me.y)) ny = me.y; else if (!blocked(me.x, ny)) nx = me.x; else { nx = me.x; ny = me.y; goal = null; } }
      me.x = nx; me.y = ny; me.walk += dt * 9;
    } else me.walk = 0;
    put();
  }
  function moveOthers(dt) {
    const now = Date.now();
    for (const o of others.values()) {
      const lag = Math.min(3, (now - o.recv) / 1000);
      const px = clamp(o.tx + o.vx * lag, WALK.x0, WALK.x1), py = clamp(o.ty + o.vy * lag, WALK.y0, WALK.y1);
      const k = Math.min(1, dt * 6), ox = o.x, oy = o.y;
      o.x += (px - o.x) * k; o.y += (py - o.y) * k;
      const mx = o.x - ox, my = o.y - oy;
      if (Math.hypot(mx, my) > 0.4) { o.walk += dt * 9; o.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'e' : 'w') : (my > 0 ? 's' : 'n'); } else o.walk = 0;
    }
  }

  // ---------- 그리기 ----------
  const label = (t, x, y, size, fill = '#fff', stroke = '#1a1020') => { g.font = `${size}px Jua, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = size * 0.35; g.strokeStyle = stroke; g.strokeText(t, x, y); g.fillStyle = fill; g.fillText(t, x, y); };
  function drawPerson(p, isMe, now) {
    const set = charImg(p.av), moving = p.walk > 0;
    const fr = set[p.dir + 'f'], im = moving && fr?.length ? fr[Math.floor(p.walk) % fr.length] : set[p.dir] || set.s;
    const hop = moving && !fr?.length ? Math.abs(Math.sin(p.walk)) * 5 : 0, sq = moving && !fr?.length ? 1 + Math.cos(p.walk * 2) * 0.05 : 1 + Math.sin(now / 400 + p.x) * 0.02;
    g.fillStyle = 'rgba(20,20,10,.3)'; g.beginPath(); g.ellipse(p.x, p.y, 20, 7, 0, 0, Math.PI * 2); g.fill();
    if (isMe) { g.strokeStyle = 'rgba(255,225,77,.85)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(p.x, p.y, 25, 9, 0, 0, Math.PI * 2); g.stroke(); }
    if (im) { const h = 120, w = h * im.width / im.height; g.save(); g.translate(p.x, p.y + 8 - hop); g.scale(1 / Math.sqrt(sq), sq); g.drawImage(im, -w / 2, -h, w, h); g.restore(); }
    else { g.fillStyle = isMe ? '#3d8bff' : '#ff8a3d'; g.beginPath(); g.arc(p.x, p.y - 24, 18, 0, Math.PI * 2); g.fill(); }
    const ty = p.y - 82;
    g.font = '15px Jua, sans-serif'; const nm = `${p.no ? p.no + '번 ' : ''}${p.name}`, tw = g.measureText(nm).width + 16;
    g.fillStyle = isMe ? 'rgba(40,90,200,.9)' : 'rgba(30,20,40,.82)'; g.beginPath(); g.roundRect ? g.roundRect(p.x - tw / 2, ty - 15, tw, 21, 10) : g.rect(p.x - tw / 2, ty - 15, tw, 21); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(nm, p.x, ty + 1);
    if (p.emo === 'war') label('⚔', p.x, ty - 20, 22, '#ffd24a');
  }
  function draw(now) {
    g.clearRect(0, 0, W, HH);
    if (pic.map) g.drawImage(pic.map, 0, 0, W, HH); else { g.fillStyle = '#7fbf55'; g.fillRect(0, 0, W, HH); }
    const order = [...PROPS.map(p => ({ p, y: p.y })), ...[...others.values()].map(o => ({ o, y: o.y })), ...(spec ? [] : [{ o: me, me: true, y: me.y }])].sort((a, b) => a.y - b.y);
    for (const it of order) {
      if (it.p) { const im = pic[it.p.k]; if (!im) continue; const h = it.p.h, w = h * im.width / im.height; g.fillStyle = 'rgba(20,20,10,.25)'; g.beginPath(); g.ellipse(it.p.x, it.p.y, w * 0.38, w * 0.12, 0, 0, Math.PI * 2); g.fill(); g.drawImage(im, it.p.x - w / 2, it.p.y - h + h * 0.08, w, h); continue; }
      drawPerson(it.o, it.me, now);
    }
    // 가까운 친구 위에 '!'
    if (state.near && !state.busy) { const o = state.near, b = Math.abs(Math.sin(now / 160)) * 6; g.save(); g.translate(o.x, o.y - 128 - b); g.fillStyle = '#fff'; g.strokeStyle = '#c8251a'; g.lineWidth = 4; g.beginPath(); g.roundRect ? g.roundRect(-17, -24, 34, 40, 10) : g.rect(-17, -24, 34, 40); g.fill(); g.stroke(); label('!', 0, 10, 32, '#c8251a', '#fff'); g.restore(); }
    if (goal && !spec) { g.strokeStyle = 'rgba(255,225,77,.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(goal.x, goal.y, 12, 5, 0, 0, Math.PI * 2); g.stroke(); }
  }

  // ---------- 아래 막대: 오늘 남은 대결 · 가까운 친구에게 신청 ----------
  const info = () => { const st = s.fieldStats || { win: 0, lose: 0 }; $('fdInfo').innerHTML = spec ? '선생님은 구경만 할 수 있어요' : `<span>오늘 남은 대결 <b>${GM.fieldLeft()}</b> / ${GM.FIELD_DAILY}</span><span>전적 <b>${st.win}</b>승 <b>${st.lose}</b>패</span>${sync.classControl.warOff ? '<span class="off">선생님이 대결을 잠시 막아 두었어요</span>' : ''}`; };
  info();
  let botKey = '';
  function updBot() {
    const bot = $('fdBot');
    let k = 'none', html = '';
    if (spec) k = 'spec';
    else if (state.outgoing) { k = 'out'; html = `<div class="fd-wait"><b>${esc(state.outgoing.to.name)}</b>에게 대결을 신청했어요… <button class="btn9 gray" id="fdCancel">취소</button></div>`; }
    else if (state.near && !state.busy) { k = 'near:' + state.near.id; html = `<button class="btn9 red fd-go" id="fdGo"><img src="${ui('em_war')}" alt="">${esc(state.near.name)}에게 대결 신청</button>`; }
    else if (!state.busy && !others.size) { k = 'alone'; html = `<div class="fd-hint">친구가 들어오면 가까이 가서 대결을 신청해요</div>`; }
    if (k === botKey) return; botKey = k; bot.innerHTML = html;
    if ($('fdGo')) $('fdGo').onclick = () => challenge(state.near);
    if ($('fdCancel')) $('fdCancel').onclick = () => cancelOut('취소했어요.');
  }

  // ---------- 대결 신청 ----------
  async function challenge(o) {
    if (!o || state.busy || state.outgoing) return;
    if (sync.classControl.warOff) { ui2.toast('선생님이 대결을 잠시 막아 두었어요.', 'bad', 'war'); return; }
    if (GM.fieldLeft() <= 0) { ui2.toast(`대결은 하루 ${GM.FIELD_DAILY}번까지예요.`, 'bad', 'war'); return; }
    sfx('alarm');
    const army = myArmy();
    const data = { kind: 'field', toId: docOf(o), from: { name: me.name, no: me.no, av: me.av, era: me.era, uid: sync.myUid, army }, to: { name: o.name, no: o.no, av: o.av, era: o.era, uid: o.id } };
    try { const id = await sync.declareWar(data); state.outgoing = { id, to: data.to, t: Date.now() }; }
    catch (e) { console.warn(e); ui2.toast('신청을 보내지 못했어요.', 'bad'); }
    updBot();
  }
  function cancelOut(msg) {
    const o = state.outgoing; if (!o) return; state.outgoing = null; botKey = '';
    sync.updateWar(o.id, { status: 'cancel' }).catch(() => {});
    if (msg) ui2.toast(msg, '', 'war');
  }
  // 대결 문서가 바뀔 때 (social.js 가 field 문서만 넘겨줘요)
  function onWars(list) {
    for (const w of list) {
      if (w.toId === myDoc() && w.status === 'pending' && Date.now() - (w.t || 0) < CHALLENGE_MS && !seen.has(w.id)) { seen.add(w.id); incoming(w); }
      if (state.outgoing?.id === w.id) {
        if (w.status === 'accepted') { state.outgoing = null; botKey = ''; startMatch(w, 'host'); }
        else if (w.status === 'declined') { state.outgoing = null; botKey = ''; ui2.toast(`${w.to?.name || '친구'}이(가) 대결을 거절했어요.`, '', 'shield'); }
      }
      if (state.prompt?.id === w.id && w.status === 'cancel') { closePrompt(); ui2.toast('상대가 신청을 취소했어요.', '', 'war'); }
    }
  }
  function incoming(w) {
    if (state.busy || state.prompt || spec) { sync.answerWar(w.id, { status: 'declined', why: 'busy' }).catch(() => {}); return; }
    sfx('alarm'); state.prompt = w;
    const pop = $('fdPop'), f = w.from || {};
    const faceSrc = fimg(`c${((f.av || 0) % NCHAR + NCHAR) % NCHAR}_s`);
    pop.innerHTML = `<div class="fd-ask"><div class="fd-bang">!</div><img class="fd-face" src="${faceSrc}" alt="">
      <h3><b>${esc(f.no ? f.no + '번 ' : '')}${esc(f.name)}</b>이(가)<br>대결을 신청했어요!</h3>
      <p>군사 게임으로 실시간 대결 · ${f.army?.leaders?.length ? '참전 위인 ' + f.army.leaders.map(l => esc(l.name)).join('·') : '위인 없이'}</p>
      <div class="fd-askb"><button class="btn9 gray" id="fdNo">거절</button><button class="btn9 red" id="fdYes">받기!</button></div><div class="fd-left" id="fdLeft"></div></div>`;
    pop.classList.remove('hidden');
    const tick = setInterval(() => { const l = Math.max(0, Math.ceil((CHALLENGE_MS - (Date.now() - w.t)) / 1000)); const el = $('fdLeft'); if (el) el.textContent = `${l}초`; if (l <= 0) { closePrompt(); sync.answerWar(w.id, { status: 'declined', why: 'timeout' }).catch(() => {}); } }, 300);
    state.promptTick = tick;
    $('fdNo').onclick = () => { sfx('click'); closePrompt(); sync.answerWar(w.id, { status: 'declined' }).catch(() => {}); };
    $('fdYes').onclick = async () => {
      sfx('levelup'); closePrompt();
      if (GM.fieldLeft() <= 0) { ui2.toast(`대결은 하루 ${GM.FIELD_DAILY}번까지예요.`, 'bad'); sync.answerWar(w.id, { status: 'declined', why: 'limit' }).catch(() => {}); return; }
      let r = null; try { r = await sync.answerWar(w.id, { status: 'accepted', toArmy: myArmy() }); } catch (e) { console.warn(e); }
      if (!r) { ui2.toast('이미 끝난 신청이에요.', 'bad'); return; }
      startMatch({ ...w, ...r, id: w.id }, 'guest');
    };
  }
  function closePrompt() { clearInterval(state.promptTick); state.prompt = null; $('fdPop').classList.add('hidden'); $('fdPop').innerHTML = ''; }

  // ---------- 대결 시작 ----------
  async function startMatch(w, role) {
    if (state.busy) return; state.busy = true; keys.clear(); goal = null; botKey = ''; updBot();
    me.emo = 'war'; put(true);
    const host = role === 'host', foe = host ? w.to : w.from;
    bgm.to(0.22, 800);
    await showVs(me, foe);
    let handler = null, startRes = null, heardGuest = false;
    const startP = new Promise(r => { startRes = r; });
    const ch = connect(w.id, role, m => { if (m.t === 'start') { startRes(m); return; } if (host && (m.t === 'p' || m.t === 'cmd')) heardGuest = true; handler?.(m); });
    const ready = await Promise.race([ch.ready, wait(10000).then(() => null)]);
    if (!ready) { ch.close(); finish(null, w, role, '연결하지 못했어요'); return; }
    const onEnd = (win) => { setTimeout(() => ch.close(), 2500); finish(win, w, role); };
    if (host) {
      const army = myArmy(), foeArmy = w.toArmy || { leaders: [], bonus: 0, era: foe.era || 1 };
      const pv = { role: 'host', send: m => { if (m.t === 'start') pv.startMsg = m; ch.send(m); }, on: fn => { handler = fn; }, myLeaders: army.leaders, foeLeaders: foeArmy.leaders, myName: me.name, foeName: foe.name, bonus: [army.bonus, foeArmy.bonus || 0] };
      runWar({ era: Math.max(army.era, foeArmy.era || 1), lvl: 5, ease: 0.5, pvp: pv, onEnd });
      // 상대가 판 정보를 못 받았을 때를 대비해 대답이 올 때까지 다시 보내요
      for (let i = 0; i < 12 && !heardGuest && state.busy; i++) { await wait(1200); if (!heardGuest && pv.startMsg) ch.send(pv.startMsg); }
    } else {
      const st = await Promise.race([startP, wait(15000).then(() => null)]);
      if (!st) { ch.close(); finish(null, w, role, '대결 판을 받지 못했어요'); return; }
      runWar({ era: st.era, lvl: 5, ease: 0.5, pvp: { role: 'guest', send: ch.send, on: fn => { handler = fn; }, start: st, myName: me.name, foeName: foe.name }, onEnd });
    }
  }
  function finish(win, w, role, why) {
    me.emo = ''; put(true);
    const r = GM.fieldResult(win);
    if (role === 'host' && win != null) sync.updateWar(w.id, { status: 'done', result: { winner: win ? myDoc() : w.toId } }).catch(() => {});
    ui2.updateHud?.(true); info();
    const pop = $('fdPop');
    pop.innerHTML = `<div class="fd-ask fd-res ${win ? 'win' : win === false ? 'lose' : ''}"><h2>${win ? '승리!' : win === false ? '아쉬운 패배' : '대결 취소'}</h2>
      ${r ? `<p class="fd-rw">엽전 +${r.gold.toLocaleString()} · KP +${r.kp.toLocaleString()}${r.fame ? ` · 명성 +${r.fame}` : ''}</p>` : `<p>${esc(why || '연결이 끊겨서 결과 없이 끝났어요.')}</p>`}
      <div class="fd-askb"><button class="btn9 navy" id="fdOk">확인</button></div></div>`;
    pop.classList.remove('hidden'); sfx(win ? 'fanfare' : 'click');
    bgm.to(0.42, 1200);
    $('fdOk').onclick = () => { sfx('click'); pop.classList.add('hidden'); pop.innerHTML = ''; state.busy = false; botKey = ''; };
  }
  function showVs(a, b) {
    return new Promise(res => {
      const el = document.createElement('div'); el.className = 'fd-vs';
      const src = p => fimg(`c${((p.av || 0) % NCHAR + NCHAR) % NCHAR}_e`), src2 = p => fimg(`c${((p.av || 0) % NCHAR + NCHAR) % NCHAR}_w`);
      el.innerHTML = `<div class="fd-vsl"><img src="${src(a)}" alt=""><b>${esc(a.name)}</b></div><div class="fd-vsm">VS</div><div class="fd-vsr"><img src="${src2(b)}" alt=""><b>${esc(b.name)}</b></div>`;
      root.appendChild(el); sfx('doom');
      setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); res(); }, 350); }, 2300);
    });
  }

  // ---------- 나가기 ----------
  const ctl = document.createElement('div'); ctl.className = 'mx-ctl';
  ctl.innerHTML = `<button class="mx-btn" id="fdExit" title="나가기"><img src="${ui('ic_door')}" alt="나가기"></button>`;
  root.appendChild(ctl);
  $('fdExit').onclick = () => { if (state.busy) return; sfx('click'); close(); };
  if ($('fdChar')) $('fdChar').onclick = async () => { if (state.busy) return; const av = await pickChar(me.av); if (av == null) return; me.av = av; s.fieldAv = av; GM.save('profile'); put(true); };

  // ---------- 돌리기 ----------
  let last = performance.now(), raf = 0, nearT = 0;
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    move(dt); moveOthers(dt);
    nearT -= dt; if (nearT <= 0) {
      nearT = 0.2;
      let best = null, bd = REACH;
      if (!spec && !state.busy) for (const o of others.values()) { if (o.emo === 'war') continue; const d = Math.hypot(o.x - me.x, (o.y - me.y) * 1.3); if (d < bd) { bd = d; best = o; } }
      if (best && state.near?.id !== best.id) sfx('click');
      state.near = best;
      if (state.outgoing && Date.now() - state.outgoing.t > CHALLENGE_MS) cancelOut('대답이 없어서 신청이 취소됐어요.');
      updBot();
    }
    draw(now);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  sfx('doom1');
  // 전장 배경 음악 (제미나이) — 소리를 꺼 둔 친구는 조용히
  if (soundOn()) { bgm = music(imageSrc('audio', 'field'), 0.42); bgm.play(); }

  function close() {
    cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); window.removeEventListener('resize', fit);
    cancelOut(); closePrompt(); try { unsubRoom?.(); } catch (e) { }
    if (!spec) sync.roomLeave(vid);
    bgm.stop(400);
    root.remove(); F = null;
  }
}

// 대결 문서 중 전장 것만 여기로 (전장이 열려 있지 않으면 기다리지 않고 거절해요)
export function fieldWars(list) {
  if (F) { F.onWars(list); return; }
  for (const w of list) if (w.toId === sync.docId && w.status === 'pending' && Date.now() - (w.t || 0) < CHALLENGE_MS && !seen.has(w.id)) { seen.add(w.id); sync.answerWar(w.id, { status: 'declined', why: 'away' }).catch(() => {}); }
}

// 캐릭터 고르기 (8명)
export function pickChar(cur) {
  return new Promise(res => {
    const el = document.createElement('div'); el.className = 'fd-chpick';
    el.innerHTML = `<div class="fd-pickbox"><h2>전장에서 쓸 캐릭터를 골라요</h2><div class="fd-chars">${Array.from({ length: NCHAR }, (_, i) => `<button class="fd-ch ${i === cur ? 'on' : ''}" data-c="${i}"><img src="${fimg(`c${i}_s`)}" alt=""></button>`).join('')}</div>
      <div class="fd-askb"><button class="btn9 gray" id="fpNo">닫기</button></div></div>`;
    document.body.appendChild(el);
    el.onclick = e => { const b = e.target.closest('[data-c]'); if (b) { sfx('levelup'); el.remove(); res(+b.dataset.c); } else if (e.target.id === 'fpNo') { sfx('click'); el.remove(); res(null); } };
  });
}
