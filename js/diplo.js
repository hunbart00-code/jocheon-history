// =============================================================
//  문화·외교 대응 — 담판 카드 게임 (세 줄 자리 대결)
//  내 덱 = 영입한 위인 + 발굴한 유물 + 기본 외교 카드 · 상대 고집을 0으로 만들면 승리
// =============================================================
import { sfx } from './audio.js?v=202612202315';
import { modeChrome, coach } from './howto.js?v=202612202315';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 기본 외교 카드 (그림: img/cards/*.png — 픽셀랩)
const BASIC = [
  { id: 'gift', name: '예물 보내기', cost: 2, spell: 'leader', v: 3, text: '상대 고집 −3' },
  { id: 'proof', name: '역사 근거', cost: 1, spell: 'unit', v: 3, text: '상대 인물 하나에 3' },
  { id: 'envoy', name: '사신', cost: 1, atk: 1, hp: 3 },
  { id: 'feast', name: '잔치', cost: 3, spell: 'buff', v: 1, text: '우리 인물 모두 +1/+1' },
  { id: 'trade', name: '교역 제안', cost: 2, spell: 'leaderDraw', v: 1, text: '상대 고집 −1, 카드 1장' },
  { id: 'calm', name: '민심 달래기', cost: 2, spell: 'heal', v: 4, text: '우리 민심 +4' },
];
const FOE = [
  { id: 'f_threat', name: '위협하는 사신', cost: 2, atk: 2, hp: 2 },
  { id: 'f_guard', name: '무장 호위병', cost: 3, atk: 3, hp: 3 },
  { id: 'f_stub', name: '고집쟁이 대신', cost: 3, atk: 1, hp: 5 },
  { id: 'f_scare', name: '협박', cost: 2, spell: 'leader', v: 3 },
  { id: 'f_demand', name: '무리한 요구', cost: 1, spell: 'unit', v: 2 },
  { id: 'f_ships', name: '군함 시위', cost: 4, spell: 'aoe', v: 2 },
];
const RAR = { common: 2, rare: 3, treasure: 4, national: 5 };

/**
 * cfg: { title, era, lvl, ease, hearts, nation, heroes:[{id,name,era,lv,branch,img}], relics:[{id,name,rarity,img}],
 *        foe:{name, img}, bg, art(id) → 그림 주소, onEnd(win, info) }
 */
export function runDuel(cfg) {
  const ease = clamp(cfg.ease ?? 0.5, 0, 1), lvl = cfg.lvl || cfg.era, up = Math.floor(lvl / 4);
  let uid = 0;
  const mkCard = (c, side) => ({ ...c, uid: ++uid, side, art: c.art || cfg.art?.(c.id) });
  // 내 덱
  const deck = [];
  for (const h of (cfg.heroes || []).slice(0, 8)) {
    const atk = 1 + Math.ceil(h.era / 3) + (h.branch === 'cul' ? 1 : 0), hp = 3 + Math.ceil(h.era / 2) + Math.min(3, (h.lv || 1) - 1);
    deck.push(mkCard({ id: h.id, name: h.name, cost: clamp(Math.round((atk + hp) / 2.2), 1, 7), atk, hp, art: h.img, hero: true, speech: h.branch === 'cul' }, 0));
  }
  for (const r of (cfg.relics || []).slice(0, 4)) { const v = RAR[r.rarity] || 2; deck.push(mkCard({ id: r.id, name: r.name, cost: Math.max(1, v - 1), spell: 'leader', v: v + 1, text: `상대 고집 −${v + 1}`, art: r.img, relic: true }, 0)); }
  const fill = ['gift', 'proof', 'envoy', 'envoy', 'feast', 'trade', 'calm', 'proof', 'gift', 'envoy'];
  for (let i = 0; deck.length < 16; i++) deck.push(mkCard(BASIC.find(b => b.id === fill[i % fill.length]), 0));
  shuffle(deck);
  // 상대 덱
  const fdeck = [];
  for (let i = 0; i < 18; i++) { const c = FOE[i % FOE.length]; fdeck.push(mkCard(c.spell ? { ...c, v: c.v + Math.floor(up / 2) } : { ...c, atk: c.atk + Math.floor(up / 2), hp: c.hp + up }, 1)); }
  shuffle(fdeck);
  fdeck.splice(8, 0, mkCard({ id: 'f_boss', name: cfg.foe?.name || '상대 대표', cost: 5, atk: 3 + up, hp: 5 + up, art: cfg.foe?.img, boss: true }, 1));

  const P = [
    { hp: 18 + (cfg.hearts || 5) + Math.round(ease * 6), max: 0, mana: 0, cap: 0, hand: [], deck, lanes: [null, null, null] },
    { hp: Math.round(13 + lvl * 1.2 + (1 - ease) * 8), max: 0, mana: 0, cap: 0, hand: [], deck: fdeck, lanes: [null, null, null] },
  ];
  P.forEach(p => { p.max = p.hp; });
  let turn = 0, picked = null, busy = false, over = false;
  const draw = (p, n = 1) => { for (let i = 0; i < n; i++) if (p.deck.length && p.hand.length < 7) p.hand.push(p.deck.shift()); };
  draw(P[0], 5); draw(P[1], 4);

  const root = document.createElement('div'); root.className = 'duel'; root.id = 'duel';
  if (cfg.bg) root.style.backgroundImage = `linear-gradient(rgba(14,10,24,.42), rgba(14,10,24,.62)), url('${cfg.bg}')`;
  root.innerHTML = `<div class="dl-side foe"><div class="dl-face">${cfg.foe?.img ? `<img src="${cfg.foe.img}" alt="">` : '<img class="dl-noface" src="img/ui/em_card.webp" alt="">'}</div>
      <div class="dl-info"><b>${esc(cfg.foe?.name || '상대')}</b><span class="dl-lbl">고집</span><i class="dl-bar"><em id="dHp1"></em><span id="dHpN1"></span></i><span class="dl-mana" id="dMana1"></span></div>
      <div class="dl-fhand" id="dHand1"></div><span class="dl-title">${esc(cfg.title || '')}</span></div>
    <div class="dl-board" id="dBoard"><span class="dl-rl foe">상대 자리</span><span class="dl-rl me">내 자리</span>${[0, 1, 2].map(i => `<div class="dl-lane"><div class="dl-slot foe" data-l="${i}" data-s="1"></div><div class="dl-vs"><i>⚔</i></div><div class="dl-slot me" data-l="${i}" data-s="0"></div></div>`).join('')}</div>
    <div class="dl-side me"><div class="dl-info"><b>${esc(cfg.nation || '우리 나라')}</b><span class="dl-lbl">민심</span><i class="dl-bar"><em id="dHp0"></em><span id="dHpN0"></span></i><span class="dl-mana" id="dMana0"></span></div>
      <div class="dl-hand" id="dHand0"></div><div class="dl-endw"><button class="btn9 gold dl-end" id="dEnd">턴 끝 ▶</button></div></div>
    <div class="dl-msg" id="dMsg"></div>`;
  document.body.appendChild(root);
  const $ = id => root.querySelector('#' + id);
  modeChrome(root, { kind: 'cul', era: cfg.era, pause: () => {}, quit: () => end(false) });
  // 손가락 안내: ① 카드 고르기 → ② 빈 칸에 놓기 → ③ 턴 끝
  const hand = coach(root); let cStep = 1;
  const coachUpd = () => {
    if (over || cStep > 3) return hand.hide();
    if (busy) return hand.hide();
    if (cStep === 1) { const c = root.querySelector('#dHand0 .dcard:not(.poor)'); if (c) hand.show(() => root.querySelector('#dHand0 .dcard:not(.poor)'), '카드를 눌러요'); else hand.show(() => $('dEnd'), '턴 끝을 눌러요'); }
    else if (cStep === 2) hand.show(() => root.querySelector('.dl-slot.target') || $('dEnd'), root.querySelector('.dl-slot.target') ? '빈 칸을 눌러요' : '');
    else hand.show(() => $('dEnd'), '턴 끝을 눌러요');
  };

  const cardHtml = (c, cls = '') => `<div class="dcard ${c.spell ? 'spell' : 'unit'} ${c.hero ? 'hero' : ''} ${c.relic ? 'relic' : ''} ${c.boss ? 'boss' : ''} ${cls}" data-c="${c.uid}">
      <span class="cc">${c.cost}</span><div class="ca">${c.art ? `<img src="${c.art}" alt="">` : ''}</div><b>${esc(c.name)}</b>
      ${c.spell ? `<small>${esc(c.text || '')}</small>` : `<span class="cs"><i class="at">${c.atk}</i><i class="hp">${c.hp}</i></span>`}</div>`;
  const render = () => {
    for (let s = 0; s < 2; s++) {
      const p = P[s]; $('dHp' + s).style.width = Math.max(0, p.hp) / p.max * 100 + '%'; $('dHpN' + s).textContent = `${Math.max(0, p.hp)} / ${p.max}`;
      $('dMana' + s).innerHTML = `<small>힘 ${p.mana}/${p.cap}</small>` + Array.from({ length: p.cap }, (_, i) => `<i class="${i < p.mana ? 'on' : ''}"></i>`).join('');
      root.querySelectorAll(`.dl-slot[data-s="${s}"]`).forEach(el => { const u = p.lanes[+el.dataset.l]; el.innerHTML = u ? cardHtml(u, 'onboard' + (u.dmgT > 0 ? ' hurt' : '')) : ''; });
    }
    $('dHand0').innerHTML = P[0].hand.map(c => cardHtml(c, `${c.cost > P[0].mana ? 'poor' : ''} ${picked === c ? 'picked' : ''}`)).join('');
    $('dHand1').innerHTML = P[1].hand.map(() => '<i class="cback"></i>').join('');
    root.querySelectorAll('.dl-slot.me').forEach(el => el.classList.toggle('target', !!(picked && !picked.spell && !P[0].lanes[+el.dataset.l])));
    root.querySelectorAll('.dl-slot.foe').forEach(el => el.classList.toggle('target', !!(picked?.spell === 'unit' && P[1].lanes[+el.dataset.l])));
    $('dEnd').disabled = busy || over;
    coachUpd();
  };
  const pop = (el, text, cls = 'dmg') => { if (!el) return; const r = el.getBoundingClientRect(), d = document.createElement('div'); d.className = 'dl-pop ' + cls; d.textContent = text; d.style.left = r.left + r.width / 2 + 'px'; d.style.top = r.top + r.height / 3 + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 1000); };
  const slotEl = (s, l) => root.querySelector(`.dl-slot[data-s="${s}"][data-l="${l}"]`);
  const faceEl = s => s ? root.querySelector('.dl-side.foe .dl-info') : root.querySelector('.dl-side.me .dl-info');
  const say = t => { const m = $('dMsg'); m.textContent = t; m.classList.remove('on'); void m.offsetWidth; m.classList.add('on'); };
  const hitLeader = (s, v) => { P[s].hp -= v; pop(faceEl(s), '−' + v); sfx(s ? 'coin' : 'wrong'); };
  const hitUnit = (s, l, v) => { const u = P[s].lanes[l]; if (!u) return; u.hp -= v; pop(slotEl(s, l), '−' + v); if (u.hp <= 0) P[s].lanes[l] = null; };

  function play(s, c, lane) {
    const p = P[s], o = P[1 - s]; if (c.cost > p.mana) return false;
    if (!c.spell) { if (lane == null || p.lanes[lane]) return false; p.lanes[lane] = { ...c }; if (c.speech) hitLeader(1 - s, 1); }
    else if (c.spell === 'leader') hitLeader(1 - s, c.v);
    else if (c.spell === 'leaderDraw') { hitLeader(1 - s, c.v); draw(p, 1); }
    else if (c.spell === 'unit') { if (lane == null || !o.lanes[lane]) return false; hitUnit(1 - s, lane, c.v); }
    else if (c.spell === 'buff') p.lanes.forEach(u => { if (u) { u.atk += c.v; u.hp += c.v; } });
    else if (c.spell === 'heal') { p.hp = Math.min(p.max, p.hp + c.v); pop(faceEl(s), '+' + c.v, 'heal'); }
    else if (c.spell === 'aoe') { o.lanes.forEach((u, l) => u && hitUnit(1 - s, l, c.v)); hitLeader(1 - s, 1); }
    p.mana -= c.cost; p.hand = p.hand.filter(x => x !== c);
    sfx(c.spell ? 'fever' : 'build'); say(`${s ? (cfg.foe?.name || '상대') : '우리'} · ${c.name}`);
    check(); return true;
  }
  // 줄마다 맞붙기: 앞에 인물이 있으면 서로, 없으면 상대 대표에게
  async function strike(s) {
    for (let l = 0; l < 3 && !over; l++) {
      const u = P[s].lanes[l]; if (!u) continue;
      const el = slotEl(s, l)?.firstElementChild; el?.classList.add(s ? 'lunge-d' : 'lunge-u');
      await wait(260);
      const v = P[1 - s].lanes[l];
      if (v) { hitUnit(1 - s, l, u.atk); if (P[s].lanes[l]) hitUnit(s, l, v.atk); sfx('click'); }
      else hitLeader(1 - s, u.atk);
      render(); check(); await wait(260);
    }
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function check() {
    if (over) return;
    if (P[1].hp <= 0) end(true); else if (P[0].hp <= 0) end(false);
  }
  async function enemyTurn() {
    const p = P[1]; p.cap = Math.min(10, turn); p.mana = p.cap; draw(p, 1); render(); await wait(500);
    const hand = p.hand.slice().sort((a, b) => b.cost - a.cost);
    for (const c of hand) {
      if (over || c.cost > p.mana) continue;
      if (!c.spell) {
        const empty = [0, 1, 2].filter(l => !p.lanes[l]); if (!empty.length) continue;
        empty.sort((a, b) => (P[0].lanes[b]?.atk || 0) - (P[0].lanes[a]?.atk || 0));
        play(1, c, empty[0]);
      } else if (c.spell === 'unit') {
        const t = [0, 1, 2].filter(l => P[0].lanes[l]).sort((a, b) => P[0].lanes[b].atk - P[0].lanes[a].atk)[0]; if (t == null) continue; play(1, c, t);
      } else play(1, c);
      render(); await wait(650);
    }
    await strike(1);
  }
  async function nextTurn() {
    if (over) return;
    turn++; const p = P[0]; p.cap = Math.min(10, turn + 1 + (cfg.titled ? 1 : 0)); p.mana = p.cap; draw(p, turn === 1 ? 0 : 1);
    busy = false; render();
  }
  $('dEnd').onclick = async () => {
    if (busy || over) return; busy = true; picked = null; cStep = 4; render(); sfx('click');
    await strike(0); if (over) return;
    await wait(300); await enemyTurn(); if (over) return;
    if (turn >= 14) { end(P[1].hp / P[1].max < P[0].hp / P[0].max); return; }
    nextTurn();
  };
  $('dHand0').onclick = e => {
    if (busy || over) return; const el = e.target.closest('[data-c]'); if (!el) return;
    const c = P[0].hand.find(x => x.uid === +el.dataset.c); if (!c) return;
    if (c.cost > P[0].mana) { sfx('wrong'); el.classList.add('shake'); return; }
    if (!c.spell || c.spell === 'unit') { picked = picked === c ? null : c; if (cStep <= 2) cStep = picked ? 2 : 1; sfx('click'); render(); return; }
    picked = null; if (cStep <= 2) cStep = 3; play(0, c); render();
  };
  $('dBoard').onclick = e => {
    if (busy || over || !picked) return; const sl = e.target.closest('.dl-slot'); if (!sl) return;
    const l = +sl.dataset.l, s = +sl.dataset.s;
    if (!picked.spell && s === 0 && !P[0].lanes[l]) { play(0, picked, l); picked = null; if (cStep <= 2) cStep = 3; render(); }
    else if (picked.spell === 'unit' && s === 1 && P[1].lanes[l]) { play(0, picked, l); picked = null; if (cStep <= 2) cStep = 3; render(); }
  };
  function end(win) {
    if (over) return; over = true; hand.done(); render();
    say(win ? `${cfg.foe?.name || '상대'}이(가) 고개를 끄덕였어요!` : '담판이 깨졌어요…');
    sfx(win ? 'fanfare' : 'wrong');
    setTimeout(() => { root.classList.add('out'); setTimeout(() => root.remove(), 500); cfg.onEnd?.(win, { turn }); }, 1600);
  }
  nextTurn();
  return { quit: () => end(false) };
}
