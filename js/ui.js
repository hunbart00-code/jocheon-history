// =============================================================
//  화면(UI) — HUD, 모달 창, 퀴즈 3모드, 시대 돌파, 위인·유물·연구소·대역사
// =============================================================
import * as E from './economy.js?v=202612202300';
import * as GM from './game.js?v=202612202300';
import { G } from './game.js?v=202612202300';
import * as S from './sprites.js?v=202612202300';
import { VERSION, BAN } from './mode.js?v=202612202300';
import * as Q from './quiz.js?v=202612202300';
import { sfx, setBgm, setSfx } from './audio.js?v=202612202300';
import { ERAS, BAL, BOSSES, EXPAND, MAX_ERA, KINDS, RESPONSES, ERA_EVENTS } from './data-config.js?v=202612202300';
import { BUILDINGS, B, DECOR, D, SYNERGIES, WONDER } from './data-buildings.js?v=202612202300';
import { HEROES, H } from './data-heroes.js?v=202612202300';
import { TECHS, T } from './data-techs.js?v=202612202300';
import { RELICS, R, RARITY } from './data-relics.js?v=202612202300';
import { QZ } from './data-quizzes.js?v=202612202300';
import { sync } from './sync.js?v=202612202300';
import { preloadEra, eraIntro } from './cinema.js?v=202612202300';
import { HISTORY } from './data-events.js?v=202612202300';
import { playStory } from './story.js?v=202612202300';
import { runWar } from './battle.js?v=202612202300';
import { runDuel } from './diplo.js?v=202612202300';
import { runDefense } from './defense.js?v=202612202300';
import { runTrade } from './trade.js?v=202612202300';
import { modeIntro } from './howto.js?v=202612202300';
import { imageSrc } from './images.js?v=202612202300';
import { Renderer } from './render.js?v=202612202300';
import { startRoom, EMOTES, OX } from './room.js?v=202612202300';

export const ctx = { renderer: null, startPlace: null, endPlace: null, pendingTile: null };
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const F = n => E.fmt(n);
const icon = (n, cls = 'ico') => `<img class="${cls}" src="${S.iconURL(n)}" alt="">`;
const costHtml = (kp, gold) => {
  const s = G.s; let h = '';
  if (kp) h += `<span class="cost ${s.kp < kp ? 'lack' : ''}"><img src="${S.iconURL('kp')}" alt="">${F(kp)}</span> `;
  if (gold) h += `<span class="cost ${s.gold < gold ? 'lack' : ''}"><img src="${S.iconURL('coin')}" alt="">${F(gold)}</span>`;
  return h || '<span class="cost">무료</span>';
};
const sprCache = new Map();
export function bldgURL(type, tier = 0) {
  const k = type + tier; if (sprCache.has(k)) return sprCache.get(k);
  const spr = D[type] ? S.decorSprite(type) : S.buildingSprite(type, tier);
  const u = spr.img.toDataURL(); sprCache.set(k, u); return u;
}
const portraitImgs = new Map();
export function portraitImg(h) { if (!portraitImgs.has(h.id)) portraitImgs.set(h.id, S.portraitCanvas(h, 64)); return portraitImgs.get(h.id); }

// ---------- 아바타 ----------
export const AVATARS = [
  { id: 'av0', look: { hat: 'none', hair: '#1d1d1d', robe: '#3d6fb0', trim: '#f2c230' } },
  { id: 'av1', look: { hat: 'none', hair: '#1d1d1d', female: true, robe: '#d84f6a', trim: '#f2c230' } },
  { id: 'av2', look: { hat: 'none', hair: '#3a2a1a', short: true, robe: '#3f9a3a', trim: '#fff' } },
  { id: 'av3', look: { hat: 'none', hair: '#1d1d1d', female: true, braid: true, robe: '#f0a21a', trim: '#fff' } },
  { id: 'av4', look: { hat: 'none', hair: '#1d1d1d', glasses: true, robe: '#6c3c8c', trim: '#f2c230' } },
  { id: 'av5', look: { hat: 'bandana', hatColor: '#c8352b', hair: '#1d1d1d', robe: '#2f78c4', trim: '#fff' } },
];
export const avatarURL = i => S.portraitURL(AVATARS[i % AVATARS.length], 64);

// ---------- 기본 ----------
export function initIcons() {
  document.querySelectorAll('img.ico[data-icon]').forEach(img => { img.src = S.iconURL(img.dataset.icon); });
  document.querySelectorAll('img[data-hero]').forEach(img => { if (H[img.dataset.hero]) img.src = S.portraitURL(H[img.dataset.hero], 64); });
}
export function toast(msg, kind = '', ic = null) {
  if (!msg) return;
  const t = document.createElement('div'); t.className = 'toast ' + kind;
  t.innerHTML = (ic ? `<img src="${S.iconURL(ic)}" alt="">` : '') + `<span>${esc(msg)}</span>`;
  $('toasts').appendChild(t); setTimeout(() => t.remove(), 2700);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
}
export function floater(text, x, y, cls = '') {
  const f = document.createElement('div'); f.className = 'floater ' + cls; f.textContent = text;
  f.style.left = x + 'px'; f.style.top = y + 'px'; $('floaters').appendChild(f); setTimeout(() => f.remove(), 1150);
}
export function flyCoins(points) {
  const target = $('btnGold').getBoundingClientRect();
  const tx = target.left + 30, ty = target.top + target.height / 2;
  points.slice(0, 12).forEach((p, i) => {
    const im = document.createElement('img'); im.className = 'flycoin'; im.src = S.iconURL('coin');
    im.style.left = p.x - 14 + 'px'; im.style.top = p.y - 14 + 'px'; $('floaters').appendChild(im);
    setTimeout(() => { im.style.transform = `translate(${tx - p.x}px, ${ty - p.y}px) scale(0.7)`; im.style.opacity = '0.3'; }, 20 + i * 40);
    setTimeout(() => im.remove(), 900 + i * 40);
  });
  setTimeout(() => { $('btnGold').classList.remove('flash'); void $('btnGold').offsetWidth; $('btnGold').classList.add('flash'); }, 650);
}
function bump(id) { const el = $(id); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }

let modalOnClose = null;
export function openModal(html, cls = '', onClose = null) {
  $('sheet').className = 'sheet ' + cls; $('sheet').innerHTML = html; $('modal').classList.remove('hidden');
  modalOnClose = onClose;
  $('sheet').querySelectorAll('[data-close]').forEach(b => b.onclick = () => { sfx('click'); closeModal(); });
}
// 닫히는 창을 복사해 두고 천천히 사라지게 해요 (진짜 창은 바로 비워서 다른 코드에 영향 없음)
export function ghostOut(el, cls = 'ghost-out') {
  if (!el || el.classList.contains('hidden') || !el.parentNode) return;
  const gh = el.cloneNode(true); gh.removeAttribute('id'); gh.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
  gh.classList.add(cls); gh.setAttribute('aria-hidden', 'true'); el.after(gh); setTimeout(() => gh.remove(), 450);
}
export function closeModal() {
  ghostOut($('modal'));
  $('modal').classList.add('hidden'); $('sheet').innerHTML = '';
  const f = modalOnClose; modalOnClose = null; f?.(); updateHud(true);
}
export const modalOpen = () => !$('modal').classList.contains('hidden');
$('modal').addEventListener('pointerdown', e => { if (e.target === $('modal') && !quizBusy) closeModal(); });
const head = (title, ic) => `<div class="sh-head">${ic ? icon(ic) : ''}<h2>${title}</h2><button class="close" data-close aria-label="닫기">✕</button></div>`;
function tabs(list, cur, attr = 'data-tab') { return `<div class="tabs">${list.map(([k, n]) => `<button ${attr}="${k}" class="${k === cur ? 'on' : ''}">${n}</button>`).join('')}</div>`; }
function bindTabs(fn) { $('sheet').querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { sfx('click'); fn(b.dataset.tab); }); }
function confirmBox(msg, yes, okText = '확인', danger = false) {
  openModal(`${head('확인', 'warn')}<div class="sh-body"><p style="font-size:1.3em;font-family:Jua;line-height:1.5">${msg}</p>
    <div style="display:flex;gap:.6em;justify-content:flex-end"><button class="btn gray" data-close>취소</button><button class="btn ${danger ? 'red' : 'green'}" id="cfYes">${okText}</button></div></div>`, 'narrow');
  $('cfYes').onclick = () => { closeModal(); yes(); };
}

// ---------- HUD ----------
let shownGold = 0, shownKp = 0, lastHud = 0, hudFlag = null;
export function updateHud(force = false) {
  const s = G.s; if (!s) return;
  const t = performance.now(); if (!force && t - lastHud < 90) return; lastHud = t;
  if (s.teacherInf || shownGold >= 1e20) shownGold = s.gold; if (s.teacherInf || shownKp >= 1e20) shownKp = s.kp;   // 무한 켜고 끌 때 바로 바꿔요
  shownGold += (s.gold - shownGold) * 0.35; if (Math.abs(s.gold - shownGold) < 1) shownGold = s.gold;
  shownKp += (s.kp - shownKp) * 0.35; if (Math.abs(s.kp - shownKp) < 1) shownKp = s.kp;
  const goldTxt = shownGold < 1e8 ? E.fmtFull(shownGold) : F(shownGold);
  $('gold').textContent = s.teacherInf ? '무한' : goldTxt;
  $('kp').textContent = s.teacherInf ? '무한 KP' : F(shownKp) + ' KP';
  $('fame').textContent = F(s.fame);
  const fev = GM.fever();
  $('rate').textContent = '+' + F(G.inc * (fev ? BAL.feverGold : 1)) + '/초';
  document.querySelector('.rate').classList.toggle('fever-on', fev);
  const ratio = G.cap ? s.storage / G.cap : 0;
  $('storeBar').style.width = Math.min(100, ratio * 100) + '%';
  $('storeTxt').textContent = ratio >= 0.999 ? '창고 가득!' : `창고 ${F(s.storage)}`;
  document.querySelector('.store').classList.toggle('full', ratio >= 0.999);
  $('eraNum').textContent = s.era + '단계'; $('eraNum').classList.toggle('long', s.era >= 10);
  $('eraName').textContent = s.completed ? '역사 완성!' : ERAS[s.era].name;
  $('pName').textContent = s.name || '이름'; $('pNo').textContent = s.teacher ? `테스트 마을 · ${s.classCode}` : s.founded && s.nation ? s.nation : `출석번호 ${s.studentNo || 0}번`;
  const fk = s.founded ? S.flagKey(s.flag) : '';
  if (fk !== hudFlag) { hudFlag = fk; const pf = $('pFlag'); pf.classList.toggle('hidden', !fk); if (fk) pf.src = S.flagURL(s.flag, 48); }
  // 돌파 게이지
  const cs = E.conditions(s);
  const frac = s.completed ? 1 : cs.reduce((a, c) => a + Math.min(1, c.cur / c.need), 0) / cs.length;
  $('gaugeFill').style.height = `calc(${frac * 100}% - 0.5em)`;
  $('gaugeTxt').textContent = s.completed ? '완성' : `${cs.filter(c => c.done).length}/${cs.length}`;
  const ready = E.canChallenge(s);
  $('btnChallenge').classList.toggle('ready', ready);
  $('btnChallenge').classList.toggle('done', !!s.completed);
  $('btnChallenge').textContent = s.completed ? '역사 완성' : '도전하기';
  // 콤보 / 불꽃
  const cb = $('comboBadge'); cb.classList.toggle('on', s.combo >= 2); cb.textContent = s.combo + '연속!';
  const fl = $('flames'); const want = s.combo >= 5 ? 5 : 3;
  if (fl.childElementCount !== want) fl.innerHTML = Array.from({ length: want }, (_, i) => `<i style="left:${i * (want === 5 ? 0.9 : 1.6)}em;animation-delay:${i * 0.12}s;height:${(want === 5 ? 3.4 : 2.6) + (i % 2) * 0.9}em"></i>`).join('');
  $('fever').classList.toggle('hidden', !fev);
  if (fev) $('feverBar').style.width = Math.max(0, (s.feverUntil - Date.now()) / (G.mods.feverSec * 1000) * 100) + '%';
  // 잠금 표시
  const lock = (id, era) => { const el = $(id); el.classList.toggle('locked', s.era < era); el.dataset.lock = era + '단계'; };
  lock('btnLab', 4); lock('btnWonder', 7);
  const sb = $('sideBadge'); if (sb) { const n = GM.sideNew(); sb.textContent = n; sb.classList.toggle('hidden', !n); }
  goalUpdate();
}

// ---------- 다음 목표 ----------
function goal() {
  const s = G.s;
  if (s.completed) return ['모든 시대 완성! 끝없는 연구와 퀴즈로 명성을 올려 보세요', 'quiz'];
  if (!s.buildings.length) return ['건설에서 첫 건물 ‘움집’을 지어 보세요!', 'shop'];
  if (s.storage > G.cap * 0.5 && s.stats.solved < 30) return ['건물 위 엽전을 눌러 창고의 엽전을 거두세요!', 'collect'];
  const cs = E.conditions(s);
  for (const c of cs) {
    if (c.done) continue;
    if (c.type === 'eraTypes') {
      const cand = BUILDINGS.filter(b => b.era === c.era && !s.buildings.some(x => x.type === b.id && x.lv >= c.minLv));
      const built = cand.find(b => s.buildings.some(x => x.type === b.id));
      if (built && c.minLv > 1) return [`${built.name}을(를) Lv.${c.minLv}까지 레벨업해요`, 'shop'];
      const b = cand.filter(b => !s.buildings.some(x => x.type === b.id)).sort((a, z) => a.kp - z.kp)[0];
      if (!b) break;
      const cost = E.buildCost(s, b.id, G.mods);
      if (s.kp < cost.kp) return [`퀴즈로 KP를 모아 ‘${b.name}’을(를) 지어요 (KP ${F(s.kp)}/${F(cost.kp)})`, 'quiz'];
      if (s.gold < cost.gold) return [`엽전을 모아 ‘${b.name}’을(를) 지어요 (${F(s.gold)}/${F(cost.gold)})`, 'collect'];
      return [`‘${b.name}’을(를) 지을 수 있어요!`, 'shop'];
    }
    if (c.type === 'heroes') return ['위인에서 역사 위인을 영입해요', 'heroes'];
    if (c.type === 'mapSize') { const e = GM.nextExpand(); return [`영토를 ${c.size}×${c.size}로 넓혀요 (KP ${F(e?.kp || 0)}, 엽전 ${F(e?.gold || 0)})`, 'expand']; }
    if (c.type === 'relics') return [`유물을 발굴해 서로 다른 유물 ${c.need}종을 모아요 (${c.cur}/${c.need})`, 'dig'];
    if (c.type === 'techs') return [`역사 연구소에서 연구 ${c.need}종을 완료해요 (${c.cur}/${c.need})`, 'lab'];
    if (c.type === 'maxLv') return [`건물 ${c.need}채를 Lv.${c.lv}까지 올려요 (${c.cur}/${c.need})`, 'shop'];
    if (c.type === 'synergy') return [`관련 있는 건물을 붙여 시너지 ${c.need}쌍을 만들어요 (${c.cur}/${c.need})`, 'conds'];
    if (c.type === 'boss') return ['퀴즈 → 보스전에서 침략을 막아요!', 'quiz'];
    if (c.type === 'subj' || c.type === 'subjEra') return [`퀴즈에서 수학·영어 문제를 맞혀요 (${c.cur}/${c.need})`, 'quiz'];
    if (c.type === 'wonder') return [s.wonder ? `대역사 공사를 이어 가요 (${s.wonderStage}/5)` : '대역사 부지를 정하고 공사를 시작해요', 'wonder'];
    if (c.type === 'power') {
      const p = E.powerStats(s), need = E.powerNeed(s), k = E.BRANCHES.slice().sort((a, z) => p[z] - p[a])[0];
      return [`강국 칭호 · ${E.BRANCH_NAME[k]} ${F(p[k])}/${F(need)}`, 'conds'];
    }
  }
  return ['시대 돌파 조건 완료! 오른쪽 ‘도전하기’를 눌러요!', 'challenge'];
}
let goalAct = 'quiz', lastGoal = '';
function goalUpdate() { const [txt, act] = goal(); goalAct = act; if (txt !== lastGoal) { lastGoal = txt; $('goalTxt').textContent = txt; const g = $('goal'); g.classList.remove('nudge'); void g.offsetWidth; g.classList.add('nudge'); } }
export function goalClick() {
  sfx('click');
  ({ quiz: openQuizMenu, shop: () => openShop('b'), heroes: () => openHeroes('h'), expand: () => openShop('e'), dig: () => openHeroes('dig'), lab: openLab, conds: openConds, wonder: openWonder, challenge: openTimeline, collect: () => ctx.collect?.() })[goalAct]?.();
}

// ---------- 건설(건물·영토) / 상점(꾸미기) — 따로 열려요 ----------
export function openShop(tab = 'b') {
  const s = G.s;
  let body = '';
  if (tab === 'b') {
    body += ctx.pendingTile ? `<p class="muted" style="margin:0 0 .5em">선택한 빈 칸(${ctx.pendingTile.x + 1}, ${ctx.pendingTile.y + 1})에 바로 지어져요.</p>` : '';
    body += '<div class="grid">';
    for (let era = 1; era <= MAX_ERA; era++) {
      const list = BUILDINGS.filter(b => b.era === era);
      body += `<div class="era-sep"><span>${era}단계 · ${ERAS[era].name}</span>${s.era < era ? `<small>${era}단계에 열려요</small>` : ''}</div>`;
      for (const d of list) {
        const n = E.countType(s, d.id), max = E.maxCopies(d.id), c = E.buildCost(s, d.id, G.mods);
        const locked = s.era < era, chk = GM.buildCheck(d.id);
        const inc = d.inc * E.globalGoldMult(s, G.mods);
        body += `<div class="card ${locked ? 'locked' : ''} ${n ? 'owned' : ''}">
          <span class="tag">${n}/${max}채</span>
          <div class="top"><img src="${bldgURL(d.id)}" alt=""><div><h5>${d.name}</h5><div class="sub">${brChip(d.branch)}초당 +${F(inc)} 엽전</div></div></div>
          <div class="desc">${d.desc}</div>
          ${locked ? `<button class="btn gray off" disabled>${icon('lock')} ${era}단계</button>` :
            n >= max ? `<button class="btn gray off" disabled>최대 개수</button>` :
            `<button class="btn ${chk.ok ? 'green' : 'off'}" data-build="${d.id}">${icon('hammer')} ${n ? '추가 건설' : '해금·건설'} ${costHtml(c.kp, c.gold)}</button>`}
          ${!locked && !chk.ok && n < max ? `<div class="muted">${chk.msg}</div>` : ''}
        </div>`;
      }
    }
    body += '</div>';
  } else if (tab === 'd') {
    body += '<p class="muted" style="margin:0 0 .5em">꾸미기는 수익이 없지만 마을을 예쁘게 만들어요. 돌길 위로는 마을 사람들이 걸어 다녀요.</p><div class="grid">';
    for (const d of DECOR) {
      const lockF = d.fame && s.fame < d.fame, lockE = s.era < d.era, chk = GM.buildCheck(d.id);
      body += `<div class="card ${lockF || lockE ? 'locked' : ''}"><div class="top"><img src="${bldgURL(d.id)}" alt=""><div><h5>${d.name}</h5><div class="sub">${E.countType(s, d.id)}개 설치</div></div></div>
        <div class="desc">${d.desc}</div>
        ${lockE ? `<button class="btn gray off" disabled>${d.era}단계</button>` : lockF ? `<button class="btn gray off" disabled>${icon('star')} 명성 ${d.fame}</button>` :
        `<button class="btn ${chk.ok ? 'green' : 'off'}" data-build="${d.id}">설치 ${costHtml(0, d.gold)}</button>`}</div>`;
    }
    body += '</div>';
  } else if (tab === 'e') {
    const e = GM.nextExpand();
    body += `<div style="display:flex;gap:1.2em;align-items:center;flex-wrap:wrap">
      <div style="font-family:Jua;font-size:4em;color:#7a4a24">${s.mapSize}×${s.mapSize}</div>
      <div style="flex:1;min-width:16em">
        <h4>${icon('move')} 영토 확장</h4>
        <p>마을 땅을 넓히면 더 많은 건물을 지을 수 있어요. 4×4(16칸) → 6×6(36칸, 3단계) → 8×8(64칸, 5단계)</p>
        ${e ? `<p><b style="font-family:Jua;font-size:1.3em">${e.size}×${e.size}로 확장</b> · ${e.era}단계부터 · ${costHtml(e.kp, e.gold)}</p>
          <button class="btn ${s.era >= e.era && s.kp >= e.kp && s.gold >= e.gold ? 'gold' : 'off'}" id="btnExpand">${icon('up')} 영토 넓히기</button>` : '<p><b>가장 넓은 8×8 마을이에요!</b></p>'}
      </div></div>
      <h4>${icon('star')} 배치 시너지</h4><p class="muted">역사적으로 관련 있는 건물을 상하좌우로 붙이면 두 건물 모두 수익이 +${Math.round(E.synergyRate(s, G.mods) * 100)}% 늘어요. 건물 옮기기는 무료!</p>
      <div class="list">${SYNERGIES.map(x => `<div><span>${B[x.a].name} + ${B[x.b].name}</span><span class="syn-tag">${x.name}${G.syn.active.has(x.id) ? ' ✓' : ''}</span></div>`).join('')}</div>`;
  }
  openModal(tab === 'd' ? `${head('상점 · 꾸미기', 'coin')}<div class="sh-body">${body}</div>`
    : `${head('건설', 'hammer')}${tabs([['b', '건물'], ['e', '영토 · 시너지']], tab)}<div class="sh-body">${body}</div>`, '', () => { ctx.pendingTile = null; if (ctx.renderer && !ctx.renderer.selected?.uid) ctx.renderer.selected = null; });
  bindTabs(t => { const keep = ctx.pendingTile; modalOnClose = null; openShop(t); ctx.pendingTile = keep; });
  $('sheet').querySelectorAll('[data-build]').forEach(btn => btn.onclick = () => {
    const type = btn.dataset.build; const chk = GM.buildCheck(type);
    if (!chk.ok) { sfx('wrong'); toast(chk.msg, 'bad'); return; }
    sfx('click');
    const tile = ctx.pendingTile;
    if (tile && GM.canPlace(tile.x, tile.y)) { ctx.pendingTile = null; modalOnClose = null; closeModal(); ctx.doBuild(type, tile.x, tile.y); }
    else { modalOnClose = null; ctx.pendingTile = null; closeModal(); ctx.startPlace({ kind: 'build', type }); }
  });
  const ex = $('btnExpand'); if (ex) ex.onclick = () => { const r = GM.expand(); if (r.ok) { sfx('fanfare'); toast(r.msg, 'good', 'up'); ctx.renderer.fitPending = true; ctx.onExpand?.(); closeModal(); } else { sfx('wrong'); toast(r.msg, 'bad'); } };
}

// ---------- 건물 정보 판넬 ----------
let panelUid = null;
export function openBuildingPanel(b) {
  const s = G.s; panelUid = b.uid;
  const el = $('bPanel'); el.classList.remove('hidden');
  if (D[b.type]) {
    const d = D[b.type];
    el.innerHTML = `<button class="x" id="bpX">✕</button><div class="head"><img src="${bldgURL(b.type)}" alt=""><div><h3>${d.name}</h3><div class="muted">꾸미기</div></div></div>
      <p>${d.desc}</p><div class="row"><button class="btn" id="bpMove">${icon('move')} 옮기기</button><button class="btn red" id="bpDel">철거</button></div>`;
  } else {
    const def = B[b.type];
    const inc = E.buildingIncome(s, b, G.mods, G.syn);
    const max = b.lv >= BAL.maxLv;
    const nextB = { ...b, lv: b.lv + 1 };
    const incNext = max ? inc : E.buildingIncome(s, nextB, G.mods, G.syn);
    const uc = max ? 0 : E.upgradeCost(s, b, G.mods);
    const syns = G.syn.byUid.get(b.uid) || [];
    const partners = SYNERGIES.filter(x => x.a === b.type || x.b === b.type);
    const hero = b.heroId ? H[b.heroId] : null;
    const tier = b.lv >= 10 ? 2 : b.lv >= 5 ? 1 : 0;
    const evolveSoon = BAL.evolveLv.includes(b.lv + 1);
    el.innerHTML = `<button class="x" id="bpX">✕</button>
      <div class="head"><img src="${bldgURL(b.type, tier)}" alt=""><div style="flex:1">
        <h3>${brChip(def.branch)}${def.name}</h3><div class="stars">${'★'.repeat(b.lv)}<span style="color:#d9c9a8">${'★'.repeat(BAL.maxLv - b.lv)}</span></div>
        <div class="muted">${def.era}단계 · ${ERAS[def.era].name} · Lv.${b.lv}</div></div></div>
      <dl class="info"><dt>초당 수익</dt><dd>+${F(inc)}</dd>${max ? '' : `<dt>다음 레벨</dt><dd style="color:#2a8a3a">+${F(incNext)}${evolveSoon ? ' (진화!)' : ''}</dd>`}</dl>
      ${syns.length ? `<div>${syns.map(x => `<span class="syn-tag">♥ ${x.name}</span>`).join('')}</div>` : partners.length ? `<div class="muted">옆에 두면 시너지: ${partners.map(x => B[x.a === b.type ? x.b : x.a].name).join(', ')}</div>` : ''}
      <div class="row" style="align-items:center">
        ${hero ? `<img src="${S.portraitURL(hero, 64)}" style="width:2.6em;height:2.6em;image-rendering:pixelated;border-radius:.4em;border:.12em solid #c99a4b" alt=""><span style="font-family:Jua;flex:1">${hero.name} 배치 중 ×${E.heroMult(s, b).toFixed(2)}</span><button class="btn gray" id="bpHero">바꾸기</button>`
        : s.era >= 2 ? `<button class="btn" id="bpHero" style="flex:1">${icon('people')} 위인 배치</button>` : ''}
      </div>
      ${b.broken ? `<div class="broken-box">${icon('fire')}<span>전쟁으로 부서졌어요! 고칠 때까지 수익 0</span></div>
      <div class="row"><button class="btn ${s.gold >= E.repairCost(s, b) ? 'gold' : 'off'}" id="bpFix" style="flex:1">${icon('repair')} 수리하기 ${costHtml(0, E.repairCost(s, b))}</button></div>` :
      `<div class="row">${max ? '<button class="btn gold off" disabled>최고 레벨!</button>' : `<button class="btn ${s.gold >= uc ? 'gold' : 'off'}" id="bpUp" style="flex:1">${icon('up')} 레벨업 ${costHtml(0, uc)}</button>`}</div>`}
      <div class="row"><button class="btn" id="bpMove" style="flex:1">${icon('move')} 옮기기</button><button class="btn red" id="bpDel">철거</button></div>
      <p>${def.desc}</p>`;
    $('bpUp') && ($('bpUp').onclick = () => {
      const r = GM.upgrade(b.uid);
      if (r.ok) { sfx(r.evolved ? 'fanfare' : 'levelup'); toast(`${def.name} ${r.msg}`, 'good', 'up'); ctx.renderer.addFx({ kind: 'stars', i: b.x, j: b.y, life: 0.9 }); openBuildingPanel(b); }
      else { sfx('wrong'); toast(r.msg, 'bad'); }
    });
    $('bpHero') && ($('bpHero').onclick = () => { sfx('click'); heroChooser(b); });
    $('bpFix') && ($('bpFix').onclick = () => { const r = GM.repair(b.uid); if (r.ok) { sfx('build'); toast(r.msg, 'good', 'repair'); ctx.renderer.addFx({ kind: 'dust', i: b.x, j: b.y, life: 0.8 }); openBuildingPanel(b); } else { sfx('wrong'); toast(r.msg, 'bad'); } });
  }
  $('bpX').onclick = closePanel;
  $('bpMove').onclick = () => { sfx('click'); closePanel(); ctx.startPlace({ kind: 'move', uid: b.uid, type: b.type }); };
  $('bpDel').onclick = () => {
    sfx('click');
    confirmBox(`${(B[b.type] || D[b.type]).name}을(를) 철거할까요?<br><span class="muted">엽전 ${F(GM.demolishRefund(b))}을 돌려받아요. 레벨은 사라져요.</span>`, () => { const r = GM.demolish(b.uid); toast(r.msg); closePanel(); }, '철거하기', true);
  };
  ctx.renderer.selected = b;
}
export function closePanel() { $('bPanel').classList.add('hidden'); panelUid = null; if (ctx.renderer) ctx.renderer.selected = null; }
export function refreshPanel() { if (panelUid) { const b = G.s.buildings.find(x => x.uid === panelUid); if (b) openBuildingPanel(b); else closePanel(); } }

function heroChooser(b) {
  const s = G.s; const owned = Object.keys(s.heroes);
  if (!owned.length) { toast('먼저 ‘위인’에서 위인을 영입해요!', 'bad'); openHeroes('h'); return; }
  const rows = owned.map(id => { const h = H[id]; const at = GM.heroAt(id); const fav = h.fav === b.type;
    return `<div class="card" style="flex-direction:row;align-items:center"><img src="${S.portraitURL(h, 64)}" style="width:3.4em;height:3.4em;image-rendering:pixelated;border-radius:.5em" alt="">
      <div style="flex:1"><h5>${h.name}${fav ? ' <span class="syn-tag">찰떡 건물 +0.5배</span>' : ''}</h5><div class="sub">${h.passive.text}${at ? ` · 지금: ${B[at.type].name}` : ''}</div></div>
      <button class="btn ${at && at.uid === b.uid ? 'gray' : 'green'}" data-hero="${id}">${at && at.uid === b.uid ? '배치 풀기' : '여기에 배치'}</button></div>`; }).join('');
  openModal(`${head(`${B[b.type].name}에 위인 배치`, 'people')}<div class="sh-body"><p class="muted">위인을 배치하면 건물 수익이 2배 이상! 위인의 고유 능력도 켜져요. 한 위인은 한 건물에만 있을 수 있어요.</p><div class="list" style="gap:.5em">${rows}</div></div>`, 'narrow');
  $('sheet').querySelectorAll('[data-hero]').forEach(btn => btn.onclick = () => {
    const id = btn.dataset.hero; const at = GM.heroAt(id);
    const r = GM.assignHero(id, at && at.uid === b.uid ? null : b.uid); sfx('build'); toast(r.msg, 'good'); closeModal(); openBuildingPanel(b);
  });
}

// ---------- 위인 / 유물 (따로 열려요) ----------
function heroDetail(h) {
  const s = G.s, st = s.heroes[h.id], avail = E.heroAvailable(s, h), at = GM.heroAt(h.id), pic = imageSrc('chars', h.id);
  return `<div class="hd-art">${pic ? `<img src="${pic}" alt="">` : `<img class="sq" src="${S.portraitURL(h, 128)}" alt="">`}</div>
    <div class="hd-info"><div class="hd-era">${ERAS[h.era].name}</div><h3>${h.name}</h3><div class="hd-title">${brChip(h.branch)}${h.title}</div>
    <div class="hd-eff">★ ${h.passive.text}</div><div class="hd-fav">찰떡 건물 · ${B[h.fav].name} (+0.5배)</div>
    <p class="hd-desc">${h.desc}</p>
    <div class="hd-acts">${!avail ? `<button class="btn gray off" disabled>${icon('lock')} ${Math.max(2, h.era)}단계</button>` :
      !st ? `<button class="btn gold" data-recruit="${h.id}">등용 ${costHtml(h.kp, h.gold)}</button>` :
      `<button class="btn" data-place="${h.id}">${at ? B[at.type].name : '배치하기'}</button>${st.lv < BAL.heroMaxLv ? `<button class="btn gold" data-train="${h.id}">훈련 ${costHtml(0, E.heroTrainCost(s, h.id))}</button>` : '<button class="btn gray off" disabled>훈련 완료</button>'}`}</div></div>`;
}
export function openHeroes(tab = 'h', sel = null) {
  const s = G.s; let body = '';
  if (tab === 'h') {
    // 위인 등용: 세로로 긴 초상 카드 + 오른쪽 큰 그림 설명
    const avail = h => E.heroAvailable(s, h);
    const pick = sel && H[sel] ? H[sel] : (HEROES.find(h => !h.hidden && avail(h) && !s.heroes[h.id]) || HEROES.find(h => !h.hidden && h.era === s.era) || HEROES[0]);
    let grid = '';
    for (let era = 1; era <= MAX_ERA; era++) {
      const list = HEROES.filter(x => x.era === era && (!x.hidden || s.heroes[x.id])); if (!list.length) continue;
      grid += `<div class="hr-sep">${ERAS[era].name}</div><div class="hr-row">`;
      for (const h of list) {
        const st = s.heroes[h.id], ok = avail(h), pic = imageSrc('chars', h.id);
        grid += `<button class="hr-card ${ok ? '' : 'locked'} ${st ? 'owned' : ''} ${h.id === pick.id ? 'on' : ''}" data-hsel="${h.id}">
          <span class="hr-pic">${pic ? `<img src="${pic}" alt="" loading="lazy">` : `<img class="sq" src="${S.portraitURL(h, 64)}" alt="">`}</span>
          ${st ? `<span class="hr-lv">Lv.${st.lv || 1}</span>` : ok ? '' : `<span class="hr-lock">${icon('lock')}</span>`}${h.hidden ? '<span class="hr-side">외전</span>' : ''}
          <span class="hr-name">${h.name}</span></button>`;
      }
      grid += '</div>';
    }
    body += `<div class="hr-wrap"><div class="hr-grid" id="hrGrid">${grid}</div><div class="hr-detail" id="hrDetail">${heroDetail(pick)}</div></div>`;
  } else if (tab === 'dig') {
    const c = E.relicCost(s, G.mods), rates = E.relicRates(G.mods);
    body += s.era < 3 ? `<p class="muted">${icon('lock')} 유물 발굴은 <b>3단계(통일신라·발해)</b>에 열려요. 그 전에는 도감에서 미리 구경해요!</p>` : '';
    body += `<div class="dig"><div class="box" id="digBox"><img src="${S.iconURL('chest', 64)}" alt=""></div>
      <div style="text-align:center"><div id="digOut" style="min-height:9em;display:grid;place-items:center"><span class="muted">엽전을 써서 땅속 유물을 찾아요!</span></div>
      <button class="btn gold" id="btnDig" ${s.era < 3 ? 'disabled' : ''}>${icon('chest')} 발굴하기 ${costHtml(0, c)}</button>
      <div class="muted" style="margin-top:.4em">${Object.entries(RARITY).map(([k, v]) => `${v.name} ${Math.round(rates[k] * 100)}%`).join(' · ')} · 중복 ${s.relicPity}/${BAL.relicPity}회면 새 유물 확정</div></div></div>`;
  } else {
    // 유물 박물관: 시대마다 전시실, 받침대 위에 유물 (못 찾은 것은 그림자)
    body += `<div class="mu-room">`;
    for (let era = 1; era <= MAX_ERA; era++) {
      const list = RELICS.filter(r => r.era === era), have = list.filter(r => s.relics[r.id] > 0).length, full = have === list.length;
      body += `<section class="mu-hall ${full ? 'full' : ''}"><div class="mu-sign"><b>${era}단계 · ${ERAS[era].name}</b><span>${full ? `세트 완성 · 수익 +${BAL.setBonus * 100}%` : `${have} / ${list.length}`}</span></div><div class="mu-row">`;
      for (const r of list) {
        const n = s.relics[r.id] || 0;
        body += `<button class="mu-item ${n ? 'got' : 'none'} ${r.rarity}" data-rel="${r.id}"><span class="mu-spot"></span><span class="mu-case"><img src="${S.relicURL(r, 96)}" alt=""></span><span class="mu-ped"></span>
          <span class="mu-plate">${n ? r.name : '???'}</span>${n > 1 ? `<span class="mu-cnt">×${n}</span>` : ''}</button>`;
      }
      body += '</div></section>';
    }
    body += `</div><div class="mu-zoom hidden" id="muZoom"></div>`;
  }
  openModal(tab === 'h' ? `${head('위인 등용', 'people')}<div class="sh-body hr-body">${body}</div>`
    : `${head('유물', 'chest')}${tabs([['dig', '유물 발굴'], ['book', '유물 도감']], tab)}<div class="sh-body">${body}</div>`, tab === 'h' ? 'heroes' : '');
  bindTabs(t => openHeroes(t));
  const bindHero = () => {
    $('sheet').querySelectorAll('[data-recruit]').forEach(b => b.onclick = () => {
      const r = GM.recruitHero(b.dataset.recruit);
      if (r.ok) { sfx('fanfare'); toast(r.msg, 'good', 'people'); openHeroes('h', b.dataset.recruit); const h = H[b.dataset.recruit]; const fav = G.s.buildings.find(x => x.type === h.fav && !x.heroId); if (fav || G.s.buildings.some(x => B[x.type])) placeHeroPrompt(h); }
      else { sfx('wrong'); toast(r.msg, 'bad'); }
    });
    $('sheet').querySelectorAll('[data-train]').forEach(b => b.onclick = () => { const r = GM.trainHero(b.dataset.train); if (r.ok) { sfx('levelup'); toast(r.msg, 'good'); openHeroes('h', b.dataset.train); } else { sfx('wrong'); toast(r.msg, 'bad'); } });
    $('sheet').querySelectorAll('[data-place]').forEach(b => b.onclick = () => { sfx('click'); placeHeroPrompt(H[b.dataset.place]); });
  };
  $('sheet').querySelectorAll('[data-hsel]').forEach(c => c.onclick = () => {
    sfx('click'); $('sheet').querySelectorAll('.hr-card.on').forEach(x => x.classList.remove('on')); c.classList.add('on');
    const d = $('hrDetail'); d.innerHTML = heroDetail(H[c.dataset.hsel]); d.classList.remove('swap'); void d.offsetWidth; d.classList.add('swap'); bindHero();
  });
  if (tab === 'h') { bindHero(); const on = $('sheet').querySelector('.hr-card.on'); if (on) on.scrollIntoView({ block: 'nearest' }); const db0 = $('btnDig'); if (db0) db0.onclick = () => doDig(); return; }
  $('sheet').querySelectorAll('[data-recruit]').forEach(b => b.onclick = () => {
    const r = GM.recruitHero(b.dataset.recruit);
    if (r.ok) { sfx('fanfare'); toast(r.msg, 'good', 'people'); openHeroes('h'); const h = H[b.dataset.recruit]; const fav = G.s.buildings.find(x => x.type === h.fav && !x.heroId); if (fav || G.s.buildings.some(x => B[x.type])) placeHeroPrompt(h); }
    else { sfx('wrong'); toast(r.msg, 'bad'); }
  });
  $('sheet').querySelectorAll('[data-train]').forEach(b => b.onclick = () => { const r = GM.trainHero(b.dataset.train); if (r.ok) { sfx('levelup'); toast(r.msg, 'good'); openHeroes('h'); } else { sfx('wrong'); toast(r.msg, 'bad'); } });
  $('sheet').querySelectorAll('[data-place]').forEach(b => b.onclick = () => { sfx('click'); placeHeroPrompt(H[b.dataset.place]); });
  const db = $('btnDig'); if (db) db.onclick = () => doDig();
  $('sheet').querySelectorAll('[data-rel]').forEach(b => b.onclick = () => {
    const r = R[b.dataset.rel], n = G.s.relics[r.id] || 0, z = $('muZoom'); sfx('click');
    z.innerHTML = `<div class="mu-card ${r.rarity}"><button class="mu-x" aria-label="닫기">✕</button><div class="mu-big"><img src="${S.relicURL(r, 128)}" alt="" class="${n ? '' : 'sil'}"></div>
      <div class="mu-txt"><span class="rar" style="background:${RARITY[r.rarity].color}">${RARITY[r.rarity].name}</span><h3>${n ? r.name : '아직 못 찾은 유물'}</h3><p>${n ? r.desc : `${ERAS[r.era].name}의 유물이에요. 발굴하면 이야기를 볼 수 있어요.`}</p></div></div>`;
    z.classList.remove('hidden'); z.onclick = e => { if (e.target === z || e.target.closest('.mu-x')) z.classList.add('hidden'); };
  });
}
function placeHeroPrompt(h) {
  const s = G.s; const list = s.buildings.filter(b => B[b.type]).map(b => ({ b, inc: E.buildingIncome(s, b, G.mods, G.syn) })).sort((a, z) => (z.b.type === h.fav) - (a.b.type === h.fav) || z.inc - a.inc);
  if (!list.length) { toast('먼저 건물을 지어요!', 'bad'); return; }
  openModal(`${head(`${h.name} — 어디에 배치할까요?`, 'people')}<div class="sh-body"><p class="muted">★ ${h.passive.text} · 찰떡 건물: ${B[h.fav].name}</p><div class="list" style="gap:.4em">
    ${list.slice(0, 20).map(({ b, inc }) => `<div style="align-items:center"><img src="${bldgURL(b.type)}" style="width:2.4em;height:4.8em;object-fit:contain;object-position:bottom;image-rendering:pixelated;margin-top:-2em" alt="">
      <span style="flex:1;font-family:Jua">${B[b.type].name} Lv.${b.lv}${b.type === h.fav ? ' <span class="syn-tag">찰떡!</span>' : ''}${b.heroId ? ` <span class="muted">(${H[b.heroId].name})</span>` : ''}</span><span class="muted">+${F(inc)}/초</span>
      <button class="btn green" data-to="${b.uid}">배치</button></div>`).join('')}</div></div>`, 'narrow');
  $('sheet').querySelectorAll('[data-to]').forEach(btn => btn.onclick = () => { const r = GM.assignHero(h.id, btn.dataset.to); sfx('build'); toast(r.msg, 'good'); closeModal(); });
}
function doDig() {
  const box = $('digBox'); const r = GM.dig();
  if (!r.ok) { sfx('wrong'); toast(r.msg, 'bad'); return; }
  sfx('gacha'); box.classList.add('shake'); $('btnDig').disabled = true;
  setTimeout(() => {
    box.classList.remove('shake');
    const rel = r.relic, rar = RARITY[rel.rarity];
    $('digOut').innerHTML = `<div class="reveal ${rel.rarity}"><img src="${S.relicURL(rel, 96)}" alt=""><div style="font-family:Jua;font-size:1.5em">${rel.name}</div>
      <span class="rar" style="background:${rar.color}">${rar.name}</span> ${r.isNew ? '<b style="color:#c8352b;font-family:Jua">NEW!</b>' : `<span class="muted">중복 → 명성 +${r.fame}</span>`}
      ${r.setDone ? `<div style="font-family:Jua;color:#2a8a3a">${rel.era}단계 세트 완성! 수익 +50%</div>` : ''}<div class="muted" style="max-width:24em">${rel.desc}</div></div>`;
    sfx(rel.rarity === 'national' || rel.rarity === 'treasure' ? 'rare' : 'coin');
    if (r.isNew) toast(`새 유물: ${rel.name}`, 'good', 'chest');
    const btn = $('btnDig'); if (btn) { btn.disabled = false; btn.innerHTML = `${icon('chest')} 한 번 더 ${costHtml(0, E.relicCost(G.s, G.mods))}`; }
    updateHud(true);
  }, 800);
}

// ---------- 역사 연구소 ----------
export function openLab() {
  const s = G.s;
  if (s.era < 4) { lockedInfo('역사 연구소', 'flask', 4, 'KP를 투자해 영구 능력치를 올리는 12종 연구가 기다려요. 금속활자, 대동법, 측우기, 거중기…'); return; }
  const body = `<p class="muted" style="margin:0 0 .6em">KP를 투자하면 영원히 효과가 이어지는 연구예요. (완료한 연구 ${Object.values(s.techs).filter(v => v > 0).length}/${TECHS.length})</p><div class="grid">${TECHS.map(t => {
    const lv = s.techs[t.id] || 0, avail = s.era >= t.era, max = lv >= t.maxLv, c = E.techCost(s, t.id, G.mods);
    return `<div class="card ${!avail ? 'locked' : ''} ${lv ? 'owned' : ''}"><span class="tag">${lv}/${t.maxLv}</span><h5>${brChip(t.branch)}${t.name}</h5>
      <div class="lvbar">${Array.from({ length: t.maxLv }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>
      <div class="eff">${lv ? '지금: ' + t.effect(lv) : '효과: ' + t.effect(1)}${!max && lv ? ' → ' + t.effect(lv + 1) : ''}</div>
      <div class="desc">${t.desc}</div>
      ${!avail ? `<button class="btn gray off" disabled>${icon('lock')} ${t.era}단계</button>` : max ? '<button class="btn gray off" disabled>연구 완료</button>' :
        `<button class="btn ${s.kp >= c ? 'green' : 'off'}" data-tech="${t.id}">${icon('flask')} 연구 ${costHtml(c, 0)}</button>`}</div>`;
  }).join('')}</div>`;
  openModal(`${head('역사 연구소', 'flask')}<div class="sh-body">${body}</div>`);
  $('sheet').querySelectorAll('[data-tech]').forEach(b => b.onclick = () => { const r = GM.research(b.dataset.tech); if (r.ok) { sfx('levelup'); toast(r.msg, 'good', 'flask'); openLab(); } else { sfx('wrong'); toast(r.msg, 'bad'); } });
}
function lockedInfo(title, ic, era, text) {
  openModal(`${head(title, ic)}<div class="sh-body" style="text-align:center"><img src="${S.iconURL('lock', 64)}" style="width:5em;image-rendering:pixelated" alt=""><h4 style="justify-content:center">${era}단계 · ${ERAS[era].name}에 열려요</h4><p>${text}</p><button class="btn" data-close>알겠어요</button></div>`, 'narrow');
}

// ---------- 대역사 ----------
export function openWonder() {
  const s = G.s;
  if (s.era < 7) { lockedInfo('국보 대역사', 'museum', 7, '7단계(근현대·대한민국)에서 우리 반의 ‘대한민국 역사관’을 5단계에 걸쳐 짓게 돼요. 완공하면 역사 완성!'); return; }
  const c = E.wonderCost(s);
  const body = `<div style="display:flex;gap:1.2em;flex-wrap:wrap;align-items:center">
    <div class="wonder-view"><img src="${S.wonderSprite(s.wonder ? s.wonderStage : 0).img.toDataURL()}" alt=""></div>
    <div style="flex:1;min-width:16em"><h4>${WONDER.name}</h4><p>${WONDER.desc}</p><p class="muted">단계마다 마을 전체 수익 +${BAL.wonderIncomeBonus * 100}% · 명성 +${BAL.fame.wonder}</p>
    ${!s.wonder ? `<button class="btn gold" id="wPlace">${icon('museum')} 부지 정하기 (2×2 빈 땅)</button>` :
      c ? `<p><b style="font-family:Jua;font-size:1.25em">다음: ${s.wonderStage + 1}단계 ${WONDER.stages[s.wonderStage].name}</b><br>${costHtml(c.kp, c.gold)}</p><button class="btn ${s.kp >= c.kp && s.gold >= c.gold ? 'gold' : 'off'}" id="wBuild">${icon('hammer')} 공사하기</button>` : '<p style="font-family:Jua;font-size:1.4em;color:#2a8a3a">완공! 시대 돌파에 도전하세요!</p>'}
    </div></div>
    <div class="wonder-stages">${WONDER.stages.map((st, i) => `<div class="wstage ${i < s.wonderStage ? 'done' : i === s.wonderStage && s.wonder ? 'now' : ''}">${i + 1}. ${st.name}<div class="muted" style="font-size:.8em">${i < s.wonderStage ? '완료' : `KP ${F(st.kp)}<br>엽전 ${F(st.gold)}`}</div></div>`).join('')}</div>`;
  openModal(`${head('국보 대역사', 'museum')}<div class="sh-body">${body}</div>`);
  $('wPlace') && ($('wPlace').onclick = () => {
    sfx('click');
    // 2×2 빈 땅이 없으면 건물을 옮겨 자리를 만들어 줘요
    const n = s.mapSize, off = E.activeOffset(n); let any = false;
    for (let x = off; x < off + n - 1 && !any; x++) for (let y = off; y < off + n - 1 && !any; y++) any = [[0, 0], [1, 0], [0, 1], [1, 1]].every(([dx, dy]) => GM.canPlace(x + dx, y + dy));
    if (any) { closeModal(); ctx.startPlace({ kind: 'wonder' }); return; }
    const r = GM.autoWonderSpot();
    if (r.ok) { sfx('fanfare'); toast('건물을 옮겨 대역사 자리를 만들었어요!', 'good', 'museum'); openWonder(); } else { sfx('wrong'); toast(r.msg, 'bad'); }
  });
  $('wBuild') && ($('wBuild').onclick = () => { const r = GM.buildWonder(); if (r.ok) { sfx('fanfare'); toast(r.msg, 'good', 'museum'); ctx.renderer.addFx({ kind: 'stars', i: s.wonder.x + 0.5, j: s.wonder.y + 0.5, life: 1.2 }); openWonder(); } else { sfx('wrong'); toast(r.msg, 'bad'); } });
}

// ---------- 기록 ----------
export function openRecord() {
  const s = G.s, st = s.stats;
  const acc = st.solved ? Math.round(st.correct / st.solved * 100) : 0;
  const h = Math.floor(st.playSec / 3600), m = Math.floor(st.playSec % 3600 / 60);
  const wrongTop = Object.entries(st.wrong).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => { const q = Q.getById(id, s.era); return q ? `<div><span>${esc(q.ctx ? q.q + ' — ' + q.ctx.slice(0, 40) + '…' : q.q)}</span><b style="font-family:Jua;color:#c8352b;white-space:nowrap">${n}번</b></div>` : ''; }).join('');
  const eraRows = Object.entries(st.eraTimes).map(([e, sec]) => `<div><span>${e}단계 ${ERAS[e].name} 돌파</span><span>누적 ${Math.floor(sec / 3600)}시간 ${Math.floor(sec % 3600 / 60)}분</span></div>`).join('');
  openModal(`${head('내 기록', 'trophy')}<div class="sh-body">
    <div class="stats">
      <div class="stat-box"><b>${F(st.solved)}</b><span>푼 문제</span></div><div class="stat-box"><b>${acc}%</b><span>정답률</span></div>
      <div class="stat-box"><b>${s.bestCombo}</b><span>최고 콤보</span></div><div class="stat-box"><b>${h}:${String(m).padStart(2, '0')}</b><span>플레이 시간</span></div>
      <div class="stat-box"><b>${F(s.fame)}</b><span>역사 명성</span></div><div class="stat-box"><b>${Object.keys(s.heroes).length}/16</b><span>위인</span></div>
      <div class="stat-box"><b>${Object.values(s.relics).filter(v => v > 0).length}/35</b><span>유물</span></div><div class="stat-box"><b>${Object.values(s.bossWins).reduce((a, v) => a + v, 0)}</b><span>보스 격퇴</span></div>
    </div>
    <h4>${icon('warn')} 자주 틀린 문제 TOP 5</h4><div class="list">${wrongTop || '<div class="muted">아직 틀린 문제가 없어요!</div>'}</div>
    <h4>${icon('clock')} 시대 돌파 기록</h4><div class="list">${eraRows || '<div class="muted">첫 시대 돌파에 도전해 보세요!</div>'}</div>
  </div>`);
}

// ---------- 설정 ----------
export function openSettings() {
  const s = G.s;
  openModal(`${head('설정', 'gear')}<div class="sh-body">
    <div class="set-line"><span>효과음</span><button class="switch ${s.settings.sfx ? 'on' : ''}" id="swSfx" aria-label="효과음"></button></div>
    <div class="set-line"><span>배경 음악 (가야금 느낌)</span><button class="switch ${s.settings.bgm ? 'on' : ''}" id="swBgm" aria-label="배경 음악"></button></div>
    ${s.teacher ? `<h4>${icon('crown')} 선생님 테스트 마을</h4>
    <p class="muted" style="margin-top:0">학생 랭킹·친구 목록·전쟁에는 나오지 않아요.</p>
    <div class="set-line"><span>엽전·KP 무한</span><button class="switch ${s.teacherInf ? 'on' : ''}" id="swInf" aria-label="엽전·KP 무한"></button></div>
    <div class="set-line"><span>1단계부터 다시 (건국부터)</span><button class="btn red" id="stTRestart">다시 시작</button></div>
    <div class="set-line" style="flex-wrap:wrap"><span>시대 바로 가기<br><small class="muted">그 시대의 퀴즈·보스전·건물을 시험해 볼 수 있어요.</small></span><div class="era-jump">${Array.from({ length: MAX_ERA }, (_, i) => i + 1).map(n => `<button class="btn ${n === s.era ? 'gold' : ''}" data-era="${n}" title="${ERAS[n].name}">${n}</button>`).join('')}</div></div>
    <div class="set-line" style="flex-wrap:wrap"><span>시대 전환 장면 보기<br><small class="muted">단계는 그대로 두고 장면만 봐요.</small></span><div class="era-jump">${Array.from({ length: MAX_ERA }, (_, i) => i + 1).map(n => `<button class="btn purple" data-cin="${n}" title="${ERAS[n].name}">${n}</button>`).join('')}</div></div>
    <div class="set-line"><span>교사 화면 (진도 보기·멈춤·채팅 관리)</span><a class="btn green" href="admin.html" target="_blank" style="text-decoration:none">교사 화면 열기</a></div>` : `<div class="set-line"><span>전쟁 허용 (친구와 전쟁)<br><small class="muted">켜면 친구가 선전포고할 수 있어요. 거절도 할 수 있어요.</small></span><button class="switch ${s.pvp ? 'on' : ''}" id="swPvp" aria-label="전쟁 허용"></button></div>
    <div class="set-line"><span>내 정보</span><button class="btn" id="stProfile">이름·번호·얼굴 바꾸기</button></div>`}
    <div class="set-line"><span>나라 ${s.founded ? `<img class="nation-flag" src="${S.flagURL(s.flag, 48)}" alt=""> ${esc(s.nation)}` : ''}</span><button class="btn" id="stNation">국호·깃발 바꾸기</button></div>
    <h4>${icon('book')} 백업 코드 (다른 기기로 옮기기)</h4>
    <p class="muted">지금은 이 기기(브라우저)에 저장돼요. 아래 코드를 복사해 두면 다른 크롬북에서도 이어서 할 수 있어요.</p>
    <textarea class="code" id="codeOut" readonly>${GM.exportCode()}</textarea>
    <div style="display:flex;gap:.5em;margin:.4em 0 1em"><button class="btn" id="stCopy">코드 복사</button></div>
    <textarea class="code" id="codeIn" placeholder="여기에 백업 코드를 붙여 넣고 ‘불러오기’를 눌러요"></textarea>
    <div style="display:flex;gap:.5em;margin-top:.4em"><button class="btn green" id="stImport">불러오기</button><span style="flex:1"></span>${s.teacher ? '' : '<button class="btn red" id="stReset">처음부터 다시</button>'}</div>
    <p class="muted" style="margin-top:1em">히스토리 빌더 v${VERSION} · ${sync.enabled ? `학급 서버에 자동 저장 중 (학급 코드 ${esc(G.s.classCode)} · ${G.s.studentNo}번)` : sync.configured ? '학급 서버 연결 안 됨 — 이 기기에만 저장 중' : '로컬 저장 모드'}</p>
  </div>`, 'narrow');
  $('swSfx').onclick = () => { s.settings.sfx = !s.settings.sfx; setSfx(s.settings.sfx); $('swSfx').classList.toggle('on', s.settings.sfx); sfx('click'); GM.save('settings'); };
  $('swBgm').onclick = () => { s.settings.bgm = !s.settings.bgm; setBgm(s.settings.bgm); $('swBgm').classList.toggle('on', s.settings.bgm); GM.save('settings'); };
  $('sheet').querySelectorAll('[data-era]').forEach(b => b.onclick = () => { sfx('click'); closeModal(); const r = GM.teacherEra(Number(b.dataset.era)); toast(r.msg, r.ok ? 'good' : 'bad'); });
  $('sheet').querySelectorAll('[data-cin]').forEach(b => b.onclick = () => { sfx('click'); closeModal(); eraIntro(Number(b.dataset.cin)); });
  if ($('swInf')) $('swInf').onclick = () => { const r = GM.teacherInf(); sfx('click'); toast(r.msg, 'good', 'coin'); updateHud(true); $('swInf').classList.toggle('on', !!s.teacherInf); };
  if ($('stTRestart')) $('stTRestart').onclick = () => confirmBox('선생님 테스트 마을을 1단계부터 다시 시작할까요?', () => { const r = GM.teacherRestart(); closeModal(); ctx.renderer.fitPending = true; ctx.renderer.sceneryKey = ''; updateHud(true); toast(r.msg, 'good', 'crown'); setTimeout(() => foundScreen({ onDone: () => eraIntro(G.s.era) }), 400); }, '다시 시작', true);
  if ($('stProfile')) $('stProfile').onclick = () => { closeModal(); startScreen(true); };
  $('stNation').onclick = () => { sfx('click'); closeModal(); foundScreen({ onCancel: () => {} }); };
  if ($('swPvp')) $('swPvp').onclick = () => { const r = GM.setPvp(!s.pvp); sfx(r.ok ? 'click' : 'wrong'); toast(r.msg, r.ok ? 'good' : 'bad', 'war'); $('swPvp').classList.toggle('on', !!s.pvp); };
  $('stCopy').onclick = async () => { const t = $('codeOut'); t.select(); try { await navigator.clipboard.writeText(t.value); toast('복사했어요!', 'good'); } catch (e) { toast('코드를 길게 눌러 직접 복사해 주세요.'); } };
  $('stImport').onclick = () => { const v = $('codeIn').value.trim(); if (!v) return; confirmBox('지금 마을을 백업 코드의 마을로 바꿀까요?', () => { const r = GM.importCode(v); toast(r.msg, r.ok ? 'good' : 'bad'); ctx.renderer.fitPending = true; ctx.renderer.sceneryKey = ''; }); };
  if ($('stReset')) $('stReset').onclick = () => confirmBox('정말 처음부터 다시 할까요?<br><span class="muted">지금까지의 마을이 모두 사라져요. 백업 코드를 먼저 복사해 두세요.</span>', () => confirmBox('마지막 확인! 정말 지울까요?', () => { GM.resetGame(); location.reload(); }, '모두 지우기', true), '지우기', true);
}

// ---------- 학급 랭킹 ----------
const RANKS = [
  { id: 'fame', name: '역사 명성', icon: 'star', val: m => m.fame || 0, fmt: v => F(v) },
  { id: 'correct', name: '퀴즈 박사', icon: 'book', val: m => m.correct || 0, fmt: v => `${F(v)}문제` },
  { id: 'acc', name: '정답률', icon: 'bolt', val: m => (m.solved || 0) >= 20 ? Math.round((m.correct || 0) / m.solved * 100) : -1, fmt: v => v < 0 ? '20문제 이상' : `${v}%`, note: '20문제 이상 푼 친구만 순위에 올라요' },
  { id: 'war', name: '전쟁 영웅', icon: 'war', val: m => m.win || 0, fmt: (v, m) => `${v}승 ${m.lose || 0}패` },
  { id: 'combo', name: '콤보 왕', icon: 'flame', val: m => m.combo || 0, fmt: v => `${v}연속` },
  { id: 'relic', name: '유물 수집가', icon: 'chest', val: m => m.relics || 0, fmt: v => `${v}/${RELICS.length}종` },
  { id: 'era', name: '시대 진도', icon: 'museum', val: m => (m.completed ? 11 : m.era || 1) * 1e7 + (m.fame || 0), fmt: (v, m) => m.completed ? '역사 완성!' : `${m.era}단계 ${ERAS[m.era]?.name || ''}` },
];
let rankTab = 'fame', rankList = null;
export function openRanking(tab = rankTab) {
  rankTab = tab;
  if (!sync.enabled) {
    openModal(`${head('학급 랭킹', 'crown')}<div class="sh-body" style="text-align:center"><img src="${S.iconURL('crown', 64)}" style="width:5em;image-rendering:pixelated" alt=""><h4 style="justify-content:center">학급 서버에 연결되면 랭킹이 열려요</h4><p>${sync.configured ? '인터넷 연결을 확인하고 새로고침해 보세요.' : '선생님이 Firebase를 연결하면 우리 반 랭킹을 볼 수 있어요.'}</p><button class="btn" data-close>알겠어요</button></div>`, 'narrow');
    return;
  }
  const draw = () => {
    if (!modalOpen() || !$('rankBody')) return;
    const R0 = RANKS.find(r => r.id === rankTab);
    const rows = (rankList || []).filter(d => d.summary).map(d => ({ d, m: d.summary, v: R0.val(d.summary) })).filter(x => x.v >= 0).sort((a, b) => b.v - a.v || (b.m.fame || 0) - (a.m.fame || 0));
    // 같은 값은 같은 등수
    let rank = 0, prev = null; rows.forEach((x, i) => { if (x.v !== prev) { rank = i + 1; prev = x.v; } x.rank = rank; });
    const meRow = rows.find(x => x.d.id === sync.docId);
    const top = rows.slice(0, 3);
    const order = [top[1], top[0], top[2]];
    const podium = top.length ? `<div class="podium">${order.map((x, k) => x ? `<div class="pd p${x.rank <= 3 ? x.rank : 3} ${x.d.id === sync.docId ? 'me' : ''}"><div class="medal">${x.rank}</div><img src="${avatarURL(x.m.avatar || 0)}" alt=""><b>${esc(x.m.name)}</b>${x.m.nation ? `<small class="pd-nat">${natHtml(x.m)}</small>` : ''}<span>${R0.fmt(x.v, x.m)}</span><i></i></div>` : '<div class="pd empty"></div>').join('')}</div>` : '';
    const list = rows.slice(3).map(x => `<div class="rk ${x.d.id === sync.docId ? 'me' : ''}"><b>${x.rank}</b><img src="${avatarURL(x.m.avatar || 0)}" alt=""><span class="nm">${natHtml(x.m)}${esc(x.m.name)} <small>${x.m.studentNo}번</small></span><span class="vl">${R0.fmt(x.v, x.m)}</span></div>`).join('');
    $('rankBody').innerHTML = `<div class="rank-me">${meRow ? `나는 <b>${meRow.rank}위</b> / ${rows.length}명 · ${R0.fmt(meRow.v, meRow.m)}` : R0.note || '아직 순위에 없어요. 열심히 해 봐요!'}</div>
      ${podium}<div class="rk-list">${list || (rows.length ? '' : '<div class="muted" style="text-align:center">아직 같은 학급 코드로 들어온 친구가 없어요.</div>')}</div>
      ${R0.note ? `<p class="muted" style="text-align:center">${R0.note}</p>` : ''}`;
  };
  openModal(`${head(`학급 랭킹 · ${esc(sync.classCode)}`, 'crown')}<div class="tabs rank-tabs">${RANKS.map(r => `<button data-rk="${r.id}" class="${r.id === rankTab ? 'on' : ''}">${icon(r.icon)}${r.name}</button>`).join('')}</div><div class="sh-body" id="rankBody"><p class="muted">랭킹을 불러오는 중…</p></div>`);
  $('sheet').querySelectorAll('[data-rk]').forEach(b => b.onclick = () => { sfx('click'); rankTab = b.dataset.rk; $('sheet').querySelectorAll('[data-rk]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  GM.save('rank'); sync.flush();
  sync.classmates(true).then(list => { rankList = list; draw(); }).catch(e => { console.warn(e); if ($('rankBody')) $('rankBody').innerHTML = '<p>랭킹을 불러오지 못했어요. 잠시 뒤 다시 해 보세요.</p>'; });
}

// 국호 + 작은 깃발 (친구 목록·랭킹)
const natHtml = m => m?.nation ? `<span class="fr-nation"><img src="${S.flagURL(m.flag, 48)}" alt="">${esc(m.nation)}</span> ` : '';

// ---------- 친구 마을 ----------
export const STICKERS = [
  { id: 'great', label: '최고야!', icon: 'trophy' }, { id: 'cool', label: '멋져요', icon: 'star' },
  { id: 'fire', label: '불타오른다', icon: 'flame' }, { id: 'smart', label: '역사 박사', icon: 'book' },
  { id: 'rich', label: '부자 마을', icon: 'coin' }, { id: 'friend', label: '같이 하자', icon: 'people' },
];
const stickerOf = id => STICKERS.find(x => x.id === id) || STICKERS[0];
export function openFriends() {
  if (!sync.enabled) {
    openModal(`${head('친구 마을 방문', 'people')}<div class="sh-body" style="text-align:center">
      <img src="${S.iconURL('people', 64)}" style="width:5em;image-rendering:pixelated" alt="">
      <h4 style="justify-content:center">${sync.configured ? '인터넷 연결을 확인해 주세요' : '학급 서버가 아직 연결되지 않았어요'}</h4>
      <p>${sync.configured ? '학급 서버에 연결되지 않아 지금은 이 기기에만 저장되고 있어요. 인터넷이 연결되면 새로고침해 보세요.' : '선생님이 Firebase를 연결하면 친구 마을 구경, 칭찬 스티커, 위기 함께 막기, 학급 랭킹이 열려요.'}</p>
      <button class="btn" data-close>알겠어요</button></div>`, 'narrow');
    return;
  }
  openModal(`${head(`우리 반 친구 마을 · ${esc(sync.classCode)}`, 'people')}<div class="sh-body"><p class="muted">친구 마을을 불러오는 중…</p></div>`);
  sync.classmates(true).then(list => {
    if (!modalOpen()) return;
    const me = G.s; const left = GM.dailyLeft();
    const rows = list.filter(d => d.summary).sort((a, b) => (b.summary.fame || 0) - (a.summary.fame || 0));
    const body = rows.map((d, i) => {
      const sm = d.summary, mine = d.id === sync.docId;
      const crisis = d.crisis && !d.crisis.resolved && !(d.help && d.help.crisisAt === d.crisis.at);
      const tags = `${crisis && !mine ? '<span class="syn-tag" style="background:#ffe0dc;color:#c8352b">위기 발생!</span>' : ''}${sm.pvp ? `<span class="syn-tag pvp-tag" title="전쟁 허용">${icon('war')} 전쟁 허용</span>` : ''}`;
      return `<div class="card fr" style="${mine ? 'border-color:#f2b234' : ''}">
        <b style="color:${i < 3 ? '#c8352b' : '#8a6a4a'}">${i + 1}</b>
        <img src="${avatarURL(sm.avatar || 0)}" alt="">
        <div class="fr-info"><h5>${natHtml(sm)}${esc(sm.name)} <span class="muted">${sm.studentNo}번${mine ? ' · 나' : ''}</span></h5>
          <div class="sub">${sm.era}단계 ${ERAS[sm.era]?.name || ''} · 명성 ${F(sm.fame || 0)} · 건물 ${sm.buildings}채${sm.completed ? ' · 역사 완성!' : ''}</div>${tags ? `<div class="tags">${tags}</div>` : ''}</div>
        ${mine ? '' : `<div class="fr-act">${sm.pvp && G.s.pvp && !sync.classControl.warOff ? `<button class="btn red" data-war="${esc(d.id)}">${icon('war')} 선전포고</button>` : ''}<button class="btn green" data-visit="${esc(d.id)}">놀러 가기</button></div>`}
      </div>`;
    }).join('');
    $('sheet').querySelector('.sh-body').innerHTML = `<div class="fr-top"><p class="muted">명성 순위예요. 오늘 남은 칭찬 보상 ${left.cheers}번 · 위기 도와주기 보상 ${left.helps}번${me.pvp ? ` · 선전포고 ${GM.warsLeft()}번` : ' · 전쟁을 하려면 설정에서 ‘전쟁 허용’을 켜요'}</p><button class="btn gold" id="toRank" style="font-size:.95em;white-space:nowrap">${icon('crown')} 학급 랭킹</button></div><div class="list" style="gap:.5em">${body || '<div class="muted">아직 같은 학급 코드로 들어온 친구가 없어요.</div>'}</div>`;
    $('sheet').querySelectorAll('[data-visit]').forEach(b => b.onclick = () => { sfx('click'); const d = rows.find(x => x.id === b.dataset.visit); closeModal(); visitFriend(d); });
    $('toRank') && ($('toRank').onclick = () => { sfx('click'); openRanking('fame'); });
    $('sheet').querySelectorAll('[data-war]').forEach(b => b.onclick = () => { sfx('click'); const d = rows.find(x => x.id === b.dataset.war); ctx.openDeclare?.(d); });
  }).catch(e => { console.warn(e); $('sheet').querySelector('.sh-body').innerHTML = '<p>친구 목록을 불러오지 못했어요. 잠시 뒤 다시 해 보세요.</p>'; });
}

let visitR = null, visitRAF = 0;
export function visitFriend(d, vopt = {}) {
  const ov = $('overlay'); ov.classList.remove('hidden', 'leaving'); ov.classList.add('visit'); ov.style.background = '#3a8fcf';
  const own = !!vopt.own;            // 내 마을에서 놀러 온 친구들과 같이 놀기
  const crisisOn = () => !own && d.crisis && !d.crisis.resolved && !(d.help && d.help.crisisAt === d.crisis.at);
  ov.innerHTML = `<canvas id="visitCv" style="position:absolute;inset:0;width:100%;height:100%"></canvas>
    <div class="panel" style="position:absolute;top:.8em;left:50%;transform:translateX(-50%);font-size:1.4em;gap:.6em">
      <img src="${avatarURL(d.summary?.avatar || 0)}" style="width:2em;height:2em;image-rendering:pixelated;border-radius:.3em" alt="">
      <span>${own ? '우리 마을 · 친구들과 함께 놀기' : `${d.founded && d.nation ? `<span class="fr-nation"><img src="${S.flagURL(d.flag, 48)}" alt="">${esc(d.nation)}</span> · ` : ''}${esc(d.name)}의 마을 · ${d.era}단계 ${ERAS[d.era]?.name || ''}`}</span></div>
    <div class="av-layer" id="visitTags"></div>
    <div class="v-hint" id="vHint">방향키로 걷기 · 숫자 1~6 감정 표현 · 반짝이는 보물을 주워요</div>
    <div class="v-stat" id="vStat"></div>
    <div class="ox-panel hidden" id="oxPanel"><div class="ox-top"><b class="ox-badge">역사 OX 퀴즈</b><span id="oxStep"></span><span class="ox-sec" id="oxSec"></span></div><p class="ox-q" id="oxQ"></p><p class="ox-sub" id="oxSub"></p></div>
    <div class="ox-result hidden" id="oxResult"></div>
    <div class="v-emo" id="vEmo">${EMOTES.map((e, i) => `<button type="button" data-emo="${e.id}" title="${e.label} (${i + 1})"><span class="em">${e.e}</span><small>${i + 1} ${e.label}</small></button>`).join('')}</div>
    <div class="v-gains" id="vGains"></div>
    <div class="dpad" id="vPad" aria-label="움직이기">${['u', 'l', 'r', 'd'].map(k => `<button type="button" data-dir="${k}" class="dp-${k}" aria-label="${{ u: '위', d: '아래', l: '왼쪽', r: '오른쪽' }[k]}">${{ u: '▲', d: '▼', l: '◀', r: '▶' }[k]}</button>`).join('')}</div>
    <div class="v-bottom">
      <form class="v-chat" id="vChat" autocomplete="off"><input id="vChatIn" maxlength="40" placeholder="${sync.classControl?.chatOff ? '선생님이 채팅을 꺼 두었어요' : '말풍선으로 말해요 (엔터)'}" ${sync.classControl?.chatOff ? 'disabled' : ''}><button class="btn green" type="submit" ${sync.classControl?.chatOff ? 'disabled' : ''}>말하기</button></form>
      <div class="v-bar" id="visitBar">
        <button class="btn purple" id="vOX"><b class="ox-ic">O<i>X</i></b> OX 퀴즈</button>
        ${own ? '' : STICKERS.map(st => `<button class="btn gold" data-st="${st.id}">${icon(st.icon)} ${st.label}</button>`).join('')}
        <button class="btn red ${crisisOn() ? '' : 'hidden'}" id="vHelp">${icon('warn')} 위기 막아 주기</button>
        ${!own && d.summary?.pvp && G.s.pvp ? `<button class="btn red" id="vWar">${icon('war')} 선전포고</button>` : ''}
        <button class="btn gray" id="vBack">우리 마을로</button>
      </div>
    </div>`;
  if (!visitR) visitR = new Renderer($('visitCv')); else { visitR.cv = $('visitCv'); visitR.g = visitR.cv.getContext('2d'); }
  visitR.people = []; visitR.sceneryKey = ''; visitR.userZoom = 0; visitR.resize();
  const warnImg = S.iconCanvas('warn', 32);
  // 함께 놀기: 내 캐릭터 + 같은 마을에 온 친구들
  const vid = d.id || `${d.classCode}_${d.studentNo}`;
  const room = startRoom({
    vid, village: d, renderer: visitR, layer: $('visitTags'),
    me: { name: G.s.name, no: G.s.studentNo, cls: G.s.classCode, av: G.s.avatar || 0, era: G.s.era, label: `${G.s.studentNo ? G.s.studentNo + '번 ' : ''}${G.s.name}` },
    onSay: text => { if (sync.enabled && sync.classCode && !sync.classControl?.chatOff) sync.sendChat(G.s, `[${d.name} 마을] ${text}`.slice(0, 80)).catch(() => {}); },   // 선생님이 교사 화면에서 볼 수 있게
    onToast: m => toast(m, 'info'),
    canTreasure: () => GM.treasureLeft() > 0,
    onReward: ev => {
      if (ev.type === 'treasure') {
        const r = GM.treasureReward(ev.big); sfx(ev.big ? 'rare' : 'coin');
        gain(r.gold ? `${ev.big ? '보물 상자! ' : ''}엽전 +${F(r.gold)}` : '오늘 보물 보상은 다 받았어요', 'coin');
      } else if (ev.type === 'ox') {
        const r = GM.oxReward(ev.right); sfx(ev.right ? 'correct' : 'wrong');
        oxMine = ev.right ? `맞았어요!${r.kp ? ` KP +${F(r.kp)}` : r.limit ? ' (오늘 OX 보상은 다 받았어요)' : ''}` : ev.zone ? '아쉬워요! 다음 문제는 맞혀 봐요' : '가운데 줄에 있으면 답한 게 아니에요';
        if (r.kp) { oxKp += r.kp; gain(`KP +${F(r.kp)}`, 'kp'); }
      }
      updateStat(); updateHud(true);
    },
    onOx: info => showOx(info),
    onOxEnd: res => showOxResult(res),
  });
  if (window.__autoStart) window.__room = room;   // 시험할 때만
  let oxMine = '', oxKp = 0, lastSec = 0, oxHideT = 0;
  const updateStat = () => { const el = $('vStat'); if (el) el.innerHTML = `오늘 남은 보상 · 보물 <b>${GM.treasureLeft()}</b> · OX <b>${GM.oxLeft()}</b>`; };
  updateStat();
  function gain(text, ic) {
    const box = $('vGains'); if (!box) return;
    const el = document.createElement('div'); el.className = 'v-gain'; el.innerHTML = `${icon(ic)}<span>${esc(text)}</span>`;
    box.appendChild(el); setTimeout(() => el.remove(), 2200);
  }
  function showOx(info) {
    const p = $('oxPanel'); if (!p) return;
    const btn = $('vOX');
    if (!info) { p.classList.add('hidden'); $('vHint')?.classList.remove('hidden'); if (btn) { btn.disabled = false; btn.classList.remove('busy'); } oxKp = 0; return; }
    p.classList.remove('hidden'); $('vHint')?.classList.add('hidden'); if (btn) { btn.disabled = true; btn.classList.add('busy'); }
    p.dataset.phase = info.phase; p.dataset.zone = info.zone || 'mid';
    const zoneTxt = info.zone === 'O' ? '지금 <b class="o">O</b> 쪽에 있어요' : info.zone === 'X' ? '지금 <b class="x">X</b> 쪽에 있어요' : '가운데 줄이에요! O나 X 쪽으로 걸어가요';
    if (info.phase === 'ready') {
      $('oxStep').textContent = `${info.by || '친구'} 친구가 시작했어요`; $('oxSec').textContent = info.sec;
      $('oxQ').innerHTML = '왼쪽은 <b class="o">O</b>, 오른쪽은 <b class="x">X</b>! 답이라고 생각하는 쪽으로 걸어가요';
      $('oxSub').textContent = `모두 ${info.n}문제 · 맞히면 KP를 받아요`;
      if (info.sec !== lastSec) { lastSec = info.sec; sfx('tick'); }
      oxMine = '';
    } else if (info.phase === 'think') {
      $('oxStep').textContent = `문제 ${info.round + 1} / ${info.n}`; $('oxSec').textContent = info.sec;
      $('oxQ').textContent = info.q; $('oxSub').innerHTML = zoneTxt;
      if (info.sec !== lastSec) { lastSec = info.sec; if (info.sec <= 3) sfx('tick'); }
    } else if (info.phase === 'show') {
      $('oxStep').textContent = `문제 ${info.round + 1} / ${info.n}`; $('oxSec').textContent = '';
      $('oxQ').innerHTML = `정답은 <b class="${info.answer ? 'o' : 'x'}">${info.answer ? 'O' : 'X'}</b>! <span class="ox-exp">${esc(info.exp)}</span>`;
      $('oxSub').textContent = info.judged ? oxMine : '다음 문제부터 같이 풀어요';
    } else {
      $('oxStep').textContent = '결과를 모으는 중…'; $('oxSec').textContent = ''; $('oxQ').textContent = `${info.n}문제 중 ${info.score}문제 맞혔어요!`; $('oxSub').textContent = '';
    }
  }
  function showOxResult(res) {
    const el = $('oxResult'); if (!el) return;
    const medal = ['🥇', '🥈', '🥉'];
    let rank = 0, prev = -1;
    const rows = res.rows.slice(0, 8).map((r, i) => { if (r.score !== prev) { rank = i; prev = r.score; } return `<li class="${r.me ? 'me' : ''}"><span class="rk">${medal[rank] || rank + 1}</span><span class="nm">${r.no ? r.no + '번 ' : ''}${esc(r.name)}</span><b>${r.score} / ${res.n}</b></li>`; }).join('');
    el.innerHTML = `<div class="ox-r-head">역사 OX 퀴즈 결과</div><ol>${rows}</ol><p class="ox-r-me">나는 ${res.mine}문제 맞혔어요${oxKp ? ` · KP +${F(oxKp)}` : ''}${res.top > 0 && res.mine === res.top ? ' · 1등 왕관!' : ''}</p><button class="btn gold" id="oxClose">닫기</button>`;
    const hide = () => el.classList.add('hidden');
    $('oxClose').onclick = () => { sfx('click'); hide(); };
    if (res.update) return;                       // 점수만 새로 고침 (이미 닫았으면 그대로)
    el.classList.remove('hidden'); sfx(res.top > 0 && res.mine === res.top ? 'fanfare' : 'levelup');
    clearTimeout(oxHideT); oxHideT = setTimeout(hide, 11000);
  }
  $('vOX').onclick = () => {
    if (room.oxBusy()) return;
    sfx('click'); const r = room.startOx();
    if (r === 'wait') toast('준비 중이에요. 1초 뒤에 다시 눌러 주세요!', 'info');
    else if (r) $('oxResult')?.classList.add('hidden');
  };
  ov.querySelectorAll('[data-emo]').forEach(b => b.onclick = () => { if (room.emote(b.dataset.emo)) { sfx('click'); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 300); } });
  $('vChat').onsubmit = e => {
    e.preventDefault(); const inp = $('vChatIn'); const r = room.say(inp.value);
    if (r.ok) { inp.value = ''; sfx('click'); inp.blur(); }
    else if (r.why === 'bad') { sfx('wrong'); toast('고운 말을 써 주세요! 친구가 상처받을 수 있어요.', 'bad', 'warn'); }
    else if (r.why === 'off') toast('선생님이 채팅을 꺼 두었어요.', 'bad');
  };
  $('vChatIn').onkeydown = e => { if (e.key === 'Escape') e.target.blur(); e.stopPropagation(); };
  ov.querySelectorAll('[data-dir]').forEach(b => {
    const on = e => { e.preventDefault(); room.press(b.dataset.dir, true); b.classList.add('on'); };
    const off = () => { room.press(b.dataset.dir, false); b.classList.remove('on'); };
    b.onpointerdown = on; b.onpointerup = off; b.onpointerleave = off; b.onpointercancel = off;
  });
  let last = performance.now();
  const loop = t => {
    const dt = Math.min(0.1, (t - last) / 1000); last = t;
    const view = { ...d, crisis: crisisOn() ? d.crisis : null };
    room.step(dt);
    visitR.draw(view, { warnImg, storageRatio: 0, portraits: portraitImg }, dt);
    room.drawTags();
    visitRAF = requestAnimationFrame(loop);
  };
  visitRAF = requestAnimationFrame(loop);
  let closed = false;
  const close = () => {
    if (closed) return; closed = true; room.stop(); vopt.onClose?.();
    ov.classList.add('leaving'); updateHud(true);
    setTimeout(() => {
      cancelAnimationFrame(visitRAF);
      if (!ov.querySelector('#visitCv')) return;          // 그사이 다른 창이 열렸으면 그대로 둬요
      ov.classList.add('hidden'); ov.classList.remove('visit', 'leaving'); ov.innerHTML = ''; ov.style.background = '';
    }, 380);
  };
  $('vBack').onclick = () => { sfx('click'); close(); };
  $('vWar') && ($('vWar').onclick = () => { sfx('click'); close(); ctx.openDeclare?.(d); });
  ov.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => {
    const st = stickerOf(b.dataset.st);
    ov.querySelectorAll('[data-st]').forEach(x => x.disabled = true);
    try {
      await sync.sendCheer(d.id, G.s, st.id); const r = GM.cheerSent(); sfx('coin');
      toast(`${d.name}에게 ‘${st.label}’ 스티커를 보냈어요!${r.kp ? ` KP +${F(r.kp)}` : ' (오늘 보상은 다 받았어요)'}`, 'good', st.icon);
    } catch (e) { console.warn(e); toast('스티커를 보내지 못했어요.', 'bad'); }
    setTimeout(() => ov.querySelectorAll('[data-st]').forEach(x => x.disabled = false), 3000);
  });
  const help = () => {
    if (!crisisOn()) return;
    const s = G.s; quizBusy = true;
    const q = Q.nextQuestion(s, { eras: [s.era], types: ['mc', 'ox'], useWrongQueue: false }); Q.remember(s, q);
    openModal(`${head(`${esc(d.name)}의 마을을 지켜 줘요!`, 'warn')}<div class="qz-body">${qHtml(q)}${choicesHtml(q)}<div id="fb"></div><div class="qz-foot"><span class="muted">맞히면 친구는 엽전, 나는 KP를 받아요</span><button class="btn hidden" id="qNext" data-close>확인</button></div></div>`, 'quizsheet', () => { quizBusy = false; });
    bindAnswer(q, async (ans, btn) => {
      const right = Q.checkAnswer(q, ans); markChoices(q, btn, right);
      if (!right) { sfx('wrong'); $('fb').innerHTML = `<div class="qz-fb no"><b>아쉬워요</b><span class="grow">정답: ${esc(Q.answerText(q))} — 다른 친구가 도와줄 수도 있어요!</span></div>`; $('qNext').classList.remove('hidden'); return; }
      let okHelp = false; try { okHelp = await sync.helpCrisis(d.id, G.s); } catch (e) { console.warn(e); }
      if (okHelp) {
        const r = GM.helpedFriend(); d.help = { crisisAt: d.crisis.at }; sfx('fanfare');
        $('fb').innerHTML = `<div class="qz-fb ok"><b>위기 해결!</b><span class="grow">${r.limit ? '오늘 도와주기 보상은 다 받았지만 친구를 지켰어요!' : `KP +${F(r.kp)}`} ${esc(d.name)}에게도 엽전 보너스가 가요.</span></div>`;
        $('vHelp')?.classList.add('hidden');
      } else { $('fb').innerHTML = `<div class="qz-fb ok"><b>정답!</b><span class="grow">그런데 다른 친구가 먼저 위기를 막았어요.</span></div>`; d.help = { crisisAt: d.crisis.at }; $('vHelp')?.classList.add('hidden'); }
      $('qNext').classList.remove('hidden'); updateHud(true);
    });
  };
  $('vHelp').onclick = () => { sfx('alarm'); help(); };
  visitR.cv.addEventListener('pointerup', e => { const hit = visitR.pick({ ...d, crisis: crisisOn() ? d.crisis : null }, e.clientX, e.clientY); if (hit.crisis) help(); });
  visitR.cv.addEventListener('wheel', e => { e.preventDefault(); visitR.zoom(e.deltaY < 0 ? 1 : -1, d); }, { passive: false });
}

// ---------- 선생님 일시정지 ----------
export function showPaused(on, notice = '') {
  let el = $('pausedOv');
  if (!on) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'pausedOv'; el.className = 'overlay'; el.style.zIndex = 60; document.getElementById('app').appendChild(el); }
  el.innerHTML = `<div class="celebrate"><div class="big-title" style="font-size:3em">잠깐 멈춤!</div><div class="sub">선생님이 게임을 잠시 멈췄어요. 앞을 봐 주세요.</div>${notice ? `<ul><li>${esc(notice)}</li></ul>` : ''}</div>`;
}

// 7단계를 완성했던 친구에게: 새 시대가 열렸어요
export function newEraNews() {
  openModal(`${head('새 시대가 열렸어요!', 'trophy')}<div class="sh-body" style="text-align:center">
    <p style="font-family:Jua;font-size:1.5em;margin:.2em 0">역사를 완성한 우리 마을에 새 시대가 찾아왔어요</p>
    <p style="font-family:Jua;font-size:1.3em;color:#2f6aa8">8단계 현대 대한민국 → 9단계 우주 시대 → 10단계 외계 시대</p>
    <p>새 건물 12종, 새 유물 18종, 끝판왕 연구가 기다려요.</p>
    <p class="muted">오른쪽 위 <b>저장</b> 버튼을 누르면 학급 서버에 바로 저장돼요.</p>
    <button class="btn gold" data-close style="font-size:1.3em">출발!</button></div>`, 'narrow');
  sfx('fanfare');
}

// 아이폰 등 전체 화면을 지원하지 않는 브라우저 → 홈 화면에 추가 안내
export function fullHelp(ios) {
  openModal(`${head('전체 화면으로 하기', 'full')}<div class="sh-body" style="text-align:center">
    <p style="font-family:Jua;font-size:1.35em;margin:.2em 0">${ios ? '아이폰은 ‘홈 화면에 추가’로 앱처럼 꽉 찬 화면이 돼요' : '이 브라우저는 전체 화면을 지원하지 않아요'}</p>
    ${ios ? `<ol class="fh-steps"><li>사파리 아래쪽 <b>공유</b> 버튼(네모에 화살표)을 눌러요</li><li><b>홈 화면에 추가</b>를 눌러요</li><li>홈 화면에 생긴 <b>히스토리 빌더</b> 아이콘으로 들어와요</li></ol>
    <p class="muted">처음 한 번은 학급 코드·번호·이름을 다시 넣으면 내 마을이 그대로 이어져요.</p>` : '<p>크롬에서 열면 전체 화면으로 할 수 있어요.</p>'}
    <button class="btn gold" data-close style="font-size:1.2em;margin-top:.4em">알겠어요</button></div>`, 'narrow');
}

// 선생님 전체 공지 (세계 공지) — 게임 시스템 문구처럼 회색 반투명 띠가 왼쪽에서 오른쪽으로 펼쳐져요
export function worldNotice(text) {
  document.querySelector('.world-notice')?.remove();
  const el = document.createElement('div'); el.className = 'world-notice'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="wn-track"><div class="wn-in"><div class="wn-msg"><svg class="wn-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10v4l3 1 2 5h2l-1-4.4L18 19V5L6 9z" fill="currentColor"/><path d="M20.5 9.5v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><b>[선생님 공지]</b><span class="wn-t">${esc(text)}</span></div></div></div>`;
  document.body.appendChild(el); sfx('rare');
  // 글이 띠보다 길면 앞부분을 보여 준 뒤 천천히 흘러가 끝까지 보여 줘요
  requestAnimationFrame(() => {
    const tr = el.querySelector('.wn-track'), msg = el.querySelector('.wn-msg');
    const over = msg.offsetWidth - tr.clientWidth;
    if (over > 4) { el.classList.add('long'); msg.style.setProperty('--shift', `-${over + 16}px`); msg.style.setProperty('--dur', `${Math.max(4, over / 45).toFixed(1)}s`); }
  });
  let gone = false;
  const close = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => el.remove(), 650); };
  el.onclick = close; setTimeout(close, 11000);
}

// 업데이트 소식 — 첫 화면 ‘새 소식’ 단추 · 업데이트 뒤 처음 들어오면 한 번 저절로 떠요
export const UPDATE_ID = 'v2.8.0';
const SIDE_HEROES = ['h_ungnyeo', 'h_ondal', 'h_kimdaeseong', 'h_sugi', 'h_bakyeon', 'h_kimmandeok', 'h_leejongil', 'h_leetaeseok', 'h_mir', 'h_ari'];
export function newsModal() { updateNews(false); }
export function updateNews(auto = false) {
  const s = G.s;
  if (auto && s) { s.updSeen = UPDATE_ID; GM.save('update'); }
  try { localStorage.setItem('hb.updSeen', UPDATE_ID); } catch (e) {}
  const scroll = imageSrc('side', 'scroll') || S.iconURL('book');
  const thumbs = ['sd1a', 'sd3a', 'sd5a', 'sd7a', 'sd9a'].map(k => imageSrc('side', k)).filter(Boolean);
  const sil = SIDE_HEROES.map(id => imageSrc('heroes', id)).filter(Boolean);
  const row = (ic, b, t) => `<li>${ic}<div><b>${b}</b><span>${t}</span></div></li>`;
  openModal(`${head('업데이트 소식', 'star')}<div class="sh-body up-body">
    <div class="up-hero">
      <div class="up-strip">${thumbs.map(u => `<i style="background-image:url('${u}')"></i>`).join('')}</div>
      <div class="up-htxt"><img class="up-scroll" src="${scroll}" alt=""><div><em>새 단장</em><b>외전</b><span>시대마다 숨은 역사 이야기 10편 · 미니게임 30개</span></div></div>
    </div>
    <ul class="news-list up-list">
      ${row(icon('book'), '영어 문제 추가', '퀴즈에 5학년 영어 1~5단원이 섞여 나와요')}
      ${row(icon('star'), '외전이 3단계로', '외전마다 게임 3개 · 새 그림 · 더 어려워졌어요')}
      ${row(icon('chat'), '외전을 깨면 채팅에 알림', '숨은 인물을 만나면 반 친구들에게 알려요')}
      ${row(`<span class="up-sil">${sil.slice(0, 5).map(u => `<img src="${u}" alt="">`).join('')}</span>`, '숨은 인물 10명', '외전을 깨면 함께해요')}
          </ul>
    <div class="up-foot"><span class="muted">히스토리 빌더 v${VERSION}</span><span style="flex:1"></span>
      <button class="btn gray" data-close>닫기</button>${s ? `<button class="btn gold" id="upSide">외전 보러 가기 ▶</button>` : ''}</div></div>`, 'up-sheet');
  sfx('fanfare');
  const go = $('upSide'); if (go) go.onclick = () => { sfx('click'); closeModal(); import('./side.js?v=202612202300').then(m => m.openSide()); };
}
// 업데이트 뒤 처음 들어왔을 때: 다른 창·장면이 다 닫히면 한 번 띄워요
export function maybeUpdateNews() {
  const s = G.s; if (!s || s.updSeen === UPDATE_ID) return;
  let n = 0;
  const tick = () => {
    if (!G.s || G.s.updSeen === UPDATE_ID) return;
    const busy = modalOpen() || !$('overlay').classList.contains('hidden') || document.getElementById('story') || document.querySelector('.war, .hw, .world-notice') || quizBusy;
    if (busy) { if (++n < 300) setTimeout(tick, 800); return; }
    updateNews(true);
  };
  setTimeout(tick, 1800);
}

// 같은 마을이 다른 곳에서 열려 있을 때 (진행이 사라지지 않게 이 화면은 멈춰요)
export function showConflict(onResume) {
  let el = $('conflictOv');
  if (!el) { el = document.createElement('div'); el.id = 'conflictOv'; el.className = 'closed-ov conflict-ov'; document.body.appendChild(el); }
  el.innerHTML = `<div class="closed-card"><img src="${S.iconURL('people', 64)}" alt="" style="width:64px;image-rendering:pixelated"><b>이 마을이 다른 곳에서도 열려 있어요</b>
    <p>다른 크롬북이나 다른 창에서 같은 마을을 하고 있어서,<br>진행이 사라지지 않게 이 화면은 잠깐 멈췄어요.</p>
    <button class="btn gold" id="cfGo" style="font-size:18px;padding:10px 22px">여기서 이어 하기</button>
    <small>누르면 더 많이 진행된 마을로 이어서 해요. 다른 곳의 게임 창은 닫아 주세요.</small></div>`;
  $('cfGo').onclick = async () => { const b = $('cfGo'); b.disabled = true; b.textContent = '불러오는 중…'; if (await onResume()) el.remove(); else { b.disabled = false; b.textContent = '여기서 이어 하기'; } };
}

// 서버 닫힘 (교사 화면의 ‘서버 닫기’) — 게임 전체를 덮어요
export function showClosed(on, msg = '') {
  let el = $('closedOv');
  if (!on) { if (el) { el.remove(); if (G.s) GM.save('reopen'); } return; }
  if (!el) { el = document.createElement('div'); el.id = 'closedOv'; el.className = 'closed-ov'; document.body.appendChild(el); }
  el.innerHTML = `<div class="closed-card"><div class="moon" aria-hidden="true"></div><b>히스토리 빌더 문을 닫았어요</b><p>선생님이 지금은 서버를 닫아 두었어요.<br>다음 시간에 다시 만나요!</p>${msg ? `<p class="closed-msg">${esc(msg)}</p>` : ''}<small>문이 열리면 이 화면이 저절로 사라져요.</small></div>`;
}

// ---------- 시대 돌파 조건 ----------
// ---------- 4대 국력 ----------
export const brChip = k => k ? `<span class="br br-${k}">${E.BRANCH_NAME[k]}</span>` : '';
function powerHtml(s) {
  const p = E.powerStats(s), need = E.powerNeed(s), titles = E.powerTitles(s, p);
  return `<div class="power">${E.BRANCHES.map(k => `<div class="pw pw-${k} ${titles.includes(k) ? 'on' : ''}">
      <b>${E.BRANCH_NAME[k]}${titles.includes(k) ? '강국' : ''}</b>
      <div class="pw-bar"><i style="width:${Math.min(100, p[k] / need * 100)}%"></i><em>${F(p[k])} / ${F(need)}</em></div>
      <small>${E.POWER_FX[k].text}</small></div>`).join('')}</div>`;
}
export function openConds() {
  const s = G.s;
  if (s.completed) { openModal(`${head('역사 완성!', 'trophy')}<div class="sh-body" style="text-align:center"><h4 style="justify-content:center">모든 시대를 돌파했어요!</h4><p>이제 퀴즈를 풀 때마다 명성이 올라가요. 학급 최고의 역사가에 도전하세요!</p><button class="btn" data-close>좋아요</button></div>`, 'narrow'); return; }
  const cs = E.conditions(s), era = ERAS[s.era], ready = cs.every(c => c.done);
  const next = ERAS[s.era + 1];
  openModal(`${head(`${s.era}단계 · ${era.name} 돌파 조건`, 'star')}<div class="sh-body">
    <div class="conds">${cs.map(c => `<div class="cond ${c.done ? 'done' : ''}"><span class="ck">${c.done ? '✓' : ''}</span><span>${c.label}</span><span class="n">${c.type === 'mapSize' ? (c.done ? '완료' : `${s.mapSize}×${s.mapSize}`) : `${Math.min(c.cur, c.need)}/${c.need}`}</span></div>`).join('')}
      ${(() => { const ev = GM.eraEvent(); return ev
        ? `<div class="cond boss-cond"><img src="${S.bossURL(ev.id)}" alt=""><span>역경 <b>${ev.name}</b> <span class="kind k-${ev.kind}">${KINDS[ev.kind]}</span></span><span class="n">응시료 납부 완료</span></div>`
        : `<div class="cond boss-cond"><span class="ev-pics">${GM.eraEventList().map(e => `<img src="${S.bossURL(e.id)}" alt="">`).join('')}</span><span>역경 ${GM.eraEventList().length}가지 중 하나</span><span class="n">응시료 ${s.feePaid ? '납부 완료' : era.fee + ' KP'}</span></div>`; })()}</div>
    ${powerHtml(s)}
    <p class="muted">응시료는 이길 때까지 한 번만 내요.</p>
    ${next ? `<h4>${icon('star')} 돌파하면 열리는 것 — ${next.name}</h4><div class="list">${next.unlocks.map(u => `<div><span>${u}</span></div>`).join('')}</div>` : '<h4>마지막 시대예요! 돌파하면 역사 완성!</h4>'}
    <div style="text-align:right;margin-top:1em"><button class="btn ${ready ? 'gold' : 'off'}" id="cGo">${icon('bolt')} 도전하기</button></div></div>`, 'narrow');
  $('cGo').onclick = () => { sfx('click'); openTimeline(); };
}

// =============================================================
//  퀴즈
// =============================================================
let quizBusy = false;
export const isQuizBusy = () => quizBusy;
export const setBusy = b => { quizBusy = !!b; };   // v2.7 외전 이야기·게임 중에는 다른 알림을 미뤄요
// 문제 위 꼬리표: 한국사는 시대, 수학·영어는 단원
function qChip(q) {
  if (q.subj === 'math') return `<span class="era-chip subj-math">수학 · ${esc(q.unit || '')}</span>`;
  if (q.subj === 'eng') return `<span class="era-chip subj-eng">영어 · ${esc(q.unit || '')}</span>`;
  return `<span class="era-chip">${q.era}단계 ${ERAS[q.era]?.name || ''}</span>`;
}
function qHtml(q) {
  let extra = '';
  if (q.relic && R[q.relic]) extra += `<img src="${S.relicURL(R[q.relic], 64)}" alt="">`;
  if (q.ctx) extra += `<div class="ctx">${esc(q.ctx)}</div>`;
  const label = q.type === 'ox' ? '<span class="muted" style="font-size:.5em">맞으면 O, 틀리면 X</span>' : '';
  return `<div class="qz-q">${q.retry ? '<span class="muted" style="font-size:.5em">다시 나온 문제! 이번엔 맞혀 봐요</span>' : ''}${esc(q.q)}${label}${extra}</div>`;
}
function choicesHtml(q) {
  if (q.type === 'ox') return `<div class="qz-ch ox"><button class="o" data-a="1">O</button><button class="x" data-a="0">X</button></div>`;
  if (q.type === 'sa') return `<form class="qz-sa" id="saForm"><input id="saIn" autocomplete="off" placeholder="정답을 입력해요"><button class="btn green" type="submit">확인</button></form>`;
  return `<div class="qz-ch">${q.shown.map((c, i) => `<button data-a="${i}"><i>${i + 1}</i>${esc(c)}</button>`).join('')}</div>`;
}
function bindAnswer(q, cb) {
  ctx.lastQ = q;
  if (q.type === 'sa') {
    const f = $('saForm'), inp = $('saIn'); setTimeout(() => inp?.focus(), 50);
    f.onsubmit = e => { e.preventDefault(); if (!inp.value.trim()) return; inp.disabled = true; cb(inp.value); };
    return;
  }
  $('sheet').querySelectorAll('.qz-ch button').forEach(b => b.onclick = () => {
    $('sheet').querySelectorAll('.qz-ch button').forEach(x => x.disabled = true);
    const a = q.type === 'ox' ? b.dataset.a === '1' : Number(b.dataset.a);
    cb(a, b);
  });
}
function markChoices(q, picked, right) {
  if (q.type === 'mc') $('sheet').querySelectorAll('.qz-ch button').forEach((b, i) => { if (i === q.correctIdx) b.classList.add('right'); else if (b === picked) b.classList.add('wrong'); });
  if (q.type === 'ox') $('sheet').querySelectorAll('.qz-ch button').forEach(b => { const v = b.dataset.a === '1'; if (v === q.answer) b.classList.add('right'); else if (b === picked) b.classList.add('wrong'); });
  if (q.type === 'sa') { const i = $('saIn'); if (i) { i.style.background = right ? '#d8f5d0' : '#ffd8d0'; } }
}
document.addEventListener('keydown', e => {
  if (!quizBusy || $('modal').classList.contains('hidden')) return;
  if (e.target.tagName === 'INPUT') return;
  const n = { '1': 0, '2': 1, '3': 2, '4': 3, 'o': 1, 'O': 1, 'x': 0, 'X': 0 }[e.key];
  if (n === undefined) { if (e.key === 'Enter') $('qNext')?.click(); return; }
  const btns = [...$('sheet').querySelectorAll('.qz-ch button')];
  if (btns.length === 2 && (e.key === 'o' || e.key === 'O')) btns[0].click();
  else if (btns.length === 2 && (e.key === 'x' || e.key === 'X')) btns[1].click();
  else btns[n]?.click();
});

// ---------- 퀴즈 모드 선택 ----------
export function openQuizMenu() {
  const s = G.s;
  const taLeft = Math.max(0, s.taReadyAt - Date.now()), bossLeft = Math.max(0, s.bossReadyAt - Date.now());
  const mmss = ms => `${Math.floor(ms / 60000)}분 ${Math.floor(ms % 60000 / 1000)}초`;
  openModal(`${head('수학·영어 퀴즈', 'book')}<div class="sh-body">
    <div class="modes">
    <button class="mode m1" id="mNormal">${icon('book')}<h3>일반 탐구 퀴즈</h3><p>3연속 정답 KP 1.5배, 5연속이면 피버! 엽전 2배</p><span class="state">문제당 기본 ${F(E.baseKp(s, G.mods))} KP</span></button>
    <button class="mode m2" id="mTA" ${taLeft ? 'disabled' : ''}>${icon('clock')}<h3>60초 타임어택</h3><p>60초 동안 O/X와 단답형을 빠르게! 맞힌 만큼 KP와 엽전을 왕창</p><span class="state">${taLeft ? mmss(taLeft) + ' 뒤 가능' : '지금 도전 가능!'}</span></button>
    <button class="mode m3" id="mBoss" ${s.era < 6 || bossLeft ? 'disabled' : ''}>${icon('boss')}<h3>역사 보스전</h3><p>거란·몽골·임진왜란… 정답으로 공격하고 하트를 지켜요. 이기면 희귀 이상 유물 상자!</p><span class="state">${s.era < 6 ? '6단계에 열려요' : bossLeft ? mmss(bossLeft) + ' 뒤 가능' : '지금 도전 가능!'}</span></button>
  </div></div>`);
  $('mNormal').onclick = () => { sfx('click'); runNormal(); };
  $('mTA').onclick = () => { sfx('click'); runTimeAttack(); };
  $('mBoss').onclick = () => { sfx('click'); openBossSelect(); };
}

// ---------- 일반 퀴즈 ----------
export function runNormal() {
  quizBusy = true; let session = 0, solved = 0, cooldown = null, auto = null, alive = true;
  const render = () => {
    if (!alive) return;
    const s = G.s; const q = Q.nextQuestion(s, { types: ['mc', 'ox'] }); Q.remember(s, q);
    const fev = GM.fever();
    const shieldReady = G.mods.shield && s.shield >= G.mods.shield;
    openModal(`${head('일반 탐구 퀴즈', 'book')}
      <div class="qz-top">${qChip(q)}
        <span class="combo">${icon('flame')}<span id="qCombo">${s.combo}</span>연속</span><span id="qFever" style="color:#e08a1a">${fev ? '피버 중! 엽전 2배' : ''}</span>${shieldReady ? '<span style="color:#2a6ab0">콤보 보호 준비</span>' : ''}
        <span class="earn" id="qEarn">이번에 +${F(session)} KP · ${solved}문제</span></div>
      <div class="qz-body">${qHtml(q)}${choicesHtml(q)}<div id="fb"></div>
        <div class="qz-foot"><button class="btn gray" id="qStop">그만 풀기</button><button class="btn hidden" id="qNext">다음 문제 ▶</button></div></div>`, 'quizsheet', () => { quizBusy = false; alive = false; clearInterval(cooldown); clearTimeout(auto); });
    $('qStop').onclick = () => { sfx('click'); closeModal(); };
    bindAnswer(q, (ans, btn) => {
      const right = Q.checkAnswer(q, ans); solved++;
      markChoices(q, btn, right);
      const r = GM.answerNormal(q, right);
      const next = $('qNext');
      if (right) session += r.kp;
      $('qCombo').textContent = r.combo; $('qEarn').textContent = `이번에 +${F(session)} KP · ${solved}문제`;
      if (GM.fever()) $('qFever').textContent = '피버 중! 엽전 2배';
      if (right) {
        sfx('correct');
        const rect = (btn || $('sheet')).getBoundingClientRect(); floater(`+${F(r.kp)} KP`, rect.left + rect.width / 2 - 30, rect.top, 'kp');
        $('fb').innerHTML = `<div class="qz-fb ok"><b>정답!${r.combo >= 3 ? ` ${r.combo}연속 ×${E.comboMult(r.combo, G.mods)}` : ''}</b><span class="grow">${esc(q.exp)}</span></div>`;
        if (r.feverStart) { sfx('fever'); toast('피버! 30초 동안 엽전 2배!', 'good', 'flame'); }
        next.classList.remove('hidden'); next.focus();
        auto = setTimeout(() => next.click(), 2400);
        next.onclick = () => { clearTimeout(auto); sfx('click'); render(); };
      } else {
        sfx('wrong');
        $('fb').innerHTML = `<div class="qz-fb no"><b>아쉬워요!</b><span class="grow">정답: <b>${esc(Q.answerText(q))}</b> — ${esc(q.exp)}${r.shieldUsed ? ' <br><span style="color:#2a6ab0">서희의 외교로 콤보를 지켰어요!</span>' : ''}</span></div>`;
        let left = BAL.wrongCooldown; next.classList.remove('hidden'); next.disabled = true; next.textContent = `잠깐! ${left}초 뒤에 다음 문제`;
        cooldown = setInterval(() => { left--; if (left <= 0) { clearInterval(cooldown); next.disabled = false; next.textContent = '다음 문제 ▶'; } else next.textContent = `잠깐! ${left}초 뒤에 다음 문제`; }, 1000);
        next.onclick = () => { if (next.disabled) return; sfx('click'); render(); };
      }
      updateHud(true); bump('kp');
    });
  };
  render();
}

// ---------- 60초 타임어택 ----------
export function runTimeAttack() {
  if (!GM.taReady()) { toast('아직 타임어택을 할 수 없어요.', 'bad'); return; }
  quizBusy = true; let n = 0, nw = 0, solved = 0, end = Date.now() + BAL.taSec * 1000, timer = null, done = false;
  const s = G.s;
  const finish = () => {
    if (done) return; done = true; clearInterval(timer);
    const r = GM.taFinish(n, solved, nw); sfx('fanfare');
    openModal(`${head('타임어택 결과', 'clock')}<div class="sh-body" style="text-align:center">
      <div style="font-family:Jua;font-size:4em;color:#c8352b">${n}<span style="font-size:.4em;color:#7a4a24">문제 정답 / ${solved}문제</span></div>
      <p style="font-family:Jua;font-size:1.5em">${costHtml(r.kp, 0)} &nbsp; ${costHtml(0, r.gold)}</p>
      <p class="muted">다음 타임어택은 ${G.mods.taCooldown}분 뒤에 할 수 있어요.</p><button class="btn gold" data-close>받기!</button></div>`, 'narrow', () => { quizBusy = false; });
    updateHud(true);
  };
  const render = () => {
    if (Date.now() >= end) return finish();
    const q = Q.nextQuestion(s, { types: ['ox', 'sa'], useWrongQueue: false, allowGen: false }); Q.remember(s, q);
    openModal(`${head('60초 타임어택', 'clock')}<div class="qz-top"><span class="combo">${icon('bolt')}${n}개 정답</span><span class="earn" id="taLeft"></span></div>
      <div class="qz-body"><div class="timebar"><i id="taBar" style="width:100%"></i></div>${qHtml(q)}${choicesHtml(q)}<div id="fb"></div></div>`, 'quizsheet', () => { if (!done) finish(); });
    tickUI();
    bindAnswer(q, (ans, btn) => {
      const right = Q.checkAnswer(q, ans); solved++; markChoices(q, btn, right);
      GM.countSubj(q, right);
      if (right) { n++; nw += q.kpw ?? 1; sfx('correct'); } else { sfx('wrong'); end -= 2000; $('fb').innerHTML = `<div class="qz-fb no"><b>-2초</b><span class="grow">정답: ${esc(Q.answerText(q))}</span></div>`; }
      setTimeout(() => { if (!done) render(); }, right ? 350 : 1100);
    });
  };
  const tickUI = () => { const left = Math.max(0, end - Date.now()); const bar = $('taBar'); if (bar) bar.style.width = left / (BAL.taSec * 1000) * 100 + '%'; const l = $('taLeft'); if (l) l.textContent = Math.ceil(left / 1000) + '초'; if (left <= 0) finish(); };
  timer = setInterval(tickUI, 200);
  render();
}

// ---------- 보스전 ----------
function openBossSelect() {
  const s = G.s;
  openModal(`${head('역사 보스전 — 어떤 침략을 막을까요?', 'boss')}<div class="sh-body"><div class="grid">${BOSSES.map(b => `<div class="card">
    <span class="tag">격퇴 ${s.bossWins[b.id] || 0}회</span><div class="top"><img class="relic" src="${S.bossURL(b.id)}" style="${S.hasBossImage(b.id) ? '' : `filter:hue-rotate(${b.color.length * 20}deg)`}" alt=""><div><h5>${b.name}</h5><div class="sub">${b.questionEras.map(e => ERAS[e].name).join('·')} 문제 · 영웅: ${b.hero}</div></div></div>
    <div class="desc">${b.story}</div><button class="btn red" data-boss="${b.id}">${icon('sword')} 출전!</button></div>`).join('')}</div></div>`);
  $('sheet').querySelectorAll('[data-boss]').forEach(btn => btn.onclick = () => { sfx('alarm'); runBoss(BOSSES.find(b => b.id === btn.dataset.boss)); });
}
function runBoss(boss) {
  if (!GM.bossReady()) { toast('아직 보스전을 할 수 없어요.', 'bad'); return; }
  runBattle({
    title: boss.name, boss: { ...boss, hp: BAL.bossQ }, eras: boss.questionEras,
    onWin: () => {
      const r = GM.bossFinish(boss.id, true);
      return `<p style="font-family:Jua;font-size:1.4em">${costHtml(r.kp, 0)} · 명성 +${r.fame}</p>
        <div class="reveal ${r.relic.rarity}"><img src="${S.relicURL(r.relic, 96)}" alt=""><div style="font-family:Jua;font-size:1.4em">${r.relic.name} ${r.isNew ? '<b style="color:#c8352b">NEW!</b>' : ''}</div><span class="rar" style="background:${RARITY[r.relic.rarity].color}">${RARITY[r.relic.rarity].name}</span></div>`;
    },
    onLose: () => { GM.bossFinish(boss.id, false); return '<p class="muted">5분 뒤 다시 도전할 수 있어요. 틀린 문제는 일반 퀴즈에서 다시 나와요!</p>'; },
  });
}

// =============================================================
//  보스 전투 — 정답이면 우리 병사가 공격, 틀리면 보스가 공격해 내 하트가 줄어요
//  opt: { title, boss:{id,name,foe,hp,story}, eras, intro, onWin()→html, onLose()→html, retry }
// =============================================================
function soldierURL(era, side, f) { return S.soldierSprite(era, side, f).img.toDataURL(); }
export function runBattle(opt) {
  const s = G.s, boss = opt.boss, maxHp = boss.hp, maxHeart = opt.hearts || BAL.battleHearts;
  let hp = maxHp, hearts = maxHeart, streak = 0, over = false, timer = null, lastQ = null, n = 0;
  quizBusy = true;
  const sol = [0, 1].map(f => soldierURL(s.era, 'me', f));
  const heartsHtml = () => Array.from({ length: maxHeart }, (_, i) => `<img src="${S.iconURL(i < hearts ? 'heart' : 'heartx')}" class="${i < hearts ? '' : 'lost'}" alt="">`).join('');
  const stage = `<div class="battle" id="bt">
      <div class="bt-side me"><div class="army">${[0, 1, 2].map(i => `<img src="${sol[i % 2]}" style="animation-delay:${i * 0.18}s" alt="">`).join('')}</div>
        <div class="hearts" id="btHearts">${heartsHtml()}</div><b>${esc(s.name || '우리')} 마을</b></div>
      <div class="bt-vs">VS</div>
      <div class="bt-side foe"><img class="boss" id="btBoss" src="${S.bossURL(boss.id)}" alt="">
        <div class="hpbar"><i id="btHp" style="width:100%"></i><em id="btHpTxt">${hp} / ${maxHp}</em></div><b>${esc(boss.foe)}</b></div>
      <div class="bt-fx" id="btFx"></div>
    </div>`;
  const shell = `${head(esc(opt.title), 'war')}<div class="qz-top"><span class="combo">${icon('flame')}<span id="btStreak">0</span>연속 · ${BAL.battleCrit}연속부터 필살 공격!</span><span class="earn" id="btInfo">정답 = 공격 · 오답 = 내 하트 -1</span></div>
    <div class="qz-body">${stage}<div id="btQ"></div></div>`;
  const cleanup = () => { quizBusy = false; clearTimeout(timer); };
  openModal(shell, 'quizsheet battle-sheet', () => { if (!over) { over = true; cleanup(); opt.onLose?.(); } });
  const fx = (cls, text) => { const el = document.createElement('div'); el.className = 'bfx ' + cls; el.textContent = text || ''; $('btFx')?.appendChild(el); setTimeout(() => el.remove(), 1100); };
  const updBars = () => {
    $('btHp').style.width = Math.max(0, hp / maxHp * 100) + '%'; $('btHpTxt').textContent = `${Math.max(0, hp)} / ${maxHp}`;
    $('btHearts').innerHTML = heartsHtml(); $('btStreak').textContent = streak;
  };
  const finish = win => {
    over = true; cleanup();
    const extra = win ? opt.onWin?.() || '' : opt.onLose?.() || '';
    if (win && opt.closeOnWin) { modalOnClose = null; closeModal(); return; }
    modalOnClose = null;
    if (win) {
      sfx('fanfare');
      openModal(`${head('승리!', 'trophy')}<div class="sh-body" style="text-align:center"><img src="${S.bossURL(boss.id)}" class="boss-down" alt=""><h4 style="justify-content:center;font-size:1.7em">${esc(boss.name)}을(를) 물리쳤어요!</h4>${extra}<button class="btn gold" data-close>좋아요!</button></div>`, 'narrow');
    } else {
      sfx('wrong');
      openModal(`${head('후퇴…', 'war')}<div class="sh-body" style="text-align:center"><img src="${S.bossURL(boss.id)}" style="width:7em;image-rendering:pixelated" alt=""><h4 style="justify-content:center">${esc(boss.foe)}에게 밀렸어요. 하트를 모두 잃었어요</h4>
        ${lastQ ? `<div class="qz-fb no" style="text-align:left"><b>마지막 문제</b><span class="grow">정답: ${esc(Q.answerText(lastQ))} — ${esc(lastQ.exp)}</span></div>` : ''}${extra}
        <div class="qz-foot" style="justify-content:center;gap:.6em"><button class="btn gray" data-close>마을로</button>${opt.retry ? `<button class="btn gold" id="btRetry">${icon('war')} 다시 도전</button>` : ''}</div></div>`, 'narrow');
      $('btRetry') && ($('btRetry').onclick = () => { sfx('click'); modalOnClose = null; opt.retry(); });
    }
    updateHud(true);
  };
  const ask = () => {
    if (over) return;
    const q = Q.nextQuestion(s, { eras: opt.eras, subj: opt.subj, types: ['mc', 'ox'], useWrongQueue: false }); Q.remember(s, q); lastQ = q; n++;
    $('btQ').innerHTML = `${opt.subj ? `<div style="text-align:center">${qChip(q)}</div>` : ''}${qHtml(q)}${choicesHtml(q)}<div id="fb"></div>`;
    bindAnswer(q, (ans, btn) => {
      if (over) return;
      const right = Q.checkAnswer(q, ans); markChoices(q, btn, right);
      s.stats.solved++; GM.countSubj(q, right);
      if (right) {
        s.stats.correct++; streak++;
        const dmg = streak >= BAL.battleCrit ? 2 : 1; hp -= dmg;
        sfx(dmg > 1 ? 'fever' : 'correct');
        $('bt').classList.remove('atk', 'hurt'); void $('bt').offsetWidth; $('bt').classList.add('atk');
        fx('spear', ''); setTimeout(() => fx('dmg' + (dmg > 1 ? ' crit' : ''), dmg > 1 ? `필살! -${dmg}` : `-${dmg}`), 380);
        updBars();
        $('fb').innerHTML = `<div class="qz-fb ok"><b>${dmg > 1 ? '필살 공격!' : '공격 성공!'}</b><span class="grow">${esc(q.exp)}</span></div>`;
        timer = setTimeout(() => { if (hp <= 0) { $('btBoss').classList.add('down'); setTimeout(() => finish(true), 700); } else ask(); }, 1500);
      } else {
        streak = 0; hearts--;
        s.stats.wrong[q.id] = (s.stats.wrong[q.id] || 0) + 1;
        if (!s.wrongQueue.some(w => w.id === q.id)) s.wrongQueue.push({ id: q.id, wait: BAL.requeueAfter });
        sfx('wrong');
        $('bt').classList.remove('atk', 'hurt'); void $('bt').offsetWidth; $('bt').classList.add('hurt');
        $('sheet').classList.remove('shake'); void $('sheet').offsetWidth; $('sheet').classList.add('shake');
        fx('hit', '-♥'); updBars();
        $('fb').innerHTML = `<div class="qz-fb no"><b>${hearts > 0 ? '보스의 반격!' : '쓰러졌어요…'}</b><span class="grow">정답: <b>${esc(Q.answerText(q))}</b> — ${esc(q.exp)}</span>${hearts > 0 ? '<button class="btn" id="btNext">계속 싸우기 ▶</button>' : ''}</div>`;
        if (hearts > 0) { const nx = $('btNext'); nx.focus(); nx.onclick = () => { sfx('click'); ask(); }; }
        else timer = setTimeout(() => finish(false), 1800);
      }
      GM.save('quiz');
    });
  };
  // 보스 소개
  $('btQ').innerHTML = `<div class="bt-intro">${opt.introHtml || `<p>${esc(boss.story || '')}</p>`}<p class="muted">보스 체력 ${maxHp} · 내 하트 ${maxHeart}개 · ${BAL.battleCrit}연속 정답부터는 2칸씩 깎는 필살 공격!</p><button class="btn red" id="btGo" style="font-size:1.3em">${icon('war')} 출전!</button></div>`;
  $('btGo').onclick = () => { sfx('alarm'); ask(); };
}

// ---------- 시대 돌파 보스전 ----------
export function runChallenge() {
  const r = GM.challengeStart(); if (!r.ok) { sfx('wrong'); toast(r.msg, 'bad'); return; }
  const ev = GM.eraEvent() || GM.eraBoss();
  sfx('alarm'); preloadEra(Math.min(10, G.s.era + 1)); cutscene(ev, () => chooseResponse(ev));
}
// 선생님 화면·시험용: 역경 장면만 미리 보기 (전투는 시작하지 않아요)
export function previewEvent(id) { const C = ERA_EVENTS_ALL().find(e => e.id === id); if (C) cutscene(C, () => closeModal()); }
const ERA_EVENTS_ALL = () => ERA_EVENTS.slice(1).flat();
// 역경 컷신 (v2.5): 장면 그림 가득 + 상대 인물이 한마디 → 함께하는 위인(없으면 사관)이 상황을 알려 줘요 → 대응하기
function cutscene(ev, next) {
  const s = G.s;
  const bg = imageSrc('events', ev.bg || ev.id) || imageSrc('era', `era${ev.era || s.era}${(ev.n || 0) % 2 ? 'b' : 'a'}`) || imageSrc('events', (HISTORY[ev.era || s.era] || []).find(e => e.bg)?.bg || '');
  const cid = ev.ch || (ev.era ? null : ev.id);
  const foeArt = cid && imageSrc('chars', cid), foePx = !foeArt && cid ? (imageSrc('bosses', cid) || (!ev.era ? S.bossURL(ev.id) : null)) : null;
  const ally = ev.hero && H[ev.hero];
  const guide = ally ? { char: imageSrc('chars', ally.id), name: ally.name } : { char: imageSrc('chars', 'adv'), name: '사관' };
  const beats = [];
  if (ev.line && ev.line !== '…' && (foeArt || foePx)) beats.push({ bg, char: foeArt || foePx, px: !foeArt, side: 'r', name: ev.foe, text: ev.line, sfx: 'doom1' });
  beats.push({ bg, char: guide.char || null, side: 'l', name: guide.char ? guide.name : '', text: ev.story || '', button: { label: `${icon('war')} 대응하기 ▶`, cls: 'red' } });
  playStory({ beats, onDone: next, skip: false,
    tag: `<span class="kind k-${ev.kind}">${KINDS[ev.kind]}</span><b>${esc(ev.name)}</b>${ev.y ? `<small>${esc(ev.y)}</small>` : ''}` });
}
// 대응 4택: 유리 초록 · 불리 빨강, 결과(하트·보스 체력)로 보여 줘요
function chooseResponse(ev) {
  const s = G.s, p = E.powerStats(s), titles = E.powerTitles(s, p);
  const opts = E.BRANCHES.map(k => E.respondCalc(s, ev, k, p));
  openModal(`${head(`${esc(ev.name)} — 어떻게 대응할까요?`, 'war')}<div class="sh-body">
    <div class="resp-grid">${opts.map(o => `<button class="resp ${o.aff}" data-r="${o.k}">
        <b>${RESPONSES[o.k]}</b>
        <small>${brChip(o.k)}${F(p[o.k])}${titles.includes(o.k) ? ` · ${E.BRANCH_NAME[o.k]}강국` : ''}${o.aff === 'good' ? ' · 유리' : o.aff === 'bad' ? ' · 불리' : ''}</small>
        <span class="res">${icon('heart')} 하트 ${o.hearts} · 보스 체력 ${o.hp}</span>
      </button>`).join('')}</div></div>`, 'narrow');
  $('sheet').querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
    const o = opts.find(x => x.k === b.dataset.r); sfx(o.aff === 'good' ? 'levelup' : 'click');
    const boss = { ...ev, hp: o.hp };
    runBattle({
      title: `${RESPONSES[o.k]} — ${ev.name}`, boss, hearts: o.hearts,
      eras: ev.mix ? undefined : [s.era], subj: ev.mix ? 'mix' : undefined, closeOnWin: true,
      introHtml: `<p><b>${RESPONSES[o.k]}</b>${o.aff === 'good' ? ' · 유리' : o.aff === 'bad' ? ' · 불리' : ''}</p>`,
      onWin: () => { GM.challengeWin(); ctx.onEraWin?.(ev); return ''; },
      onLose: () => { GM.save('challenge'); return '<p class="muted">응시료는 다시 내지 않아요. 틀린 문제를 복습하고 바로 다시 도전해요!</p>'; },
      retry: () => { const r = GM.challengeStart(); if (!r.ok) { toast(r.msg, 'bad'); return; } chooseResponse(GM.eraEvent() || ev); },
    });
  });
}


// =============================================================
//  v2.1 시대 도전 = 역사 사건 연표 → 대응 고르기 → 강국별 게임
// =============================================================
export function openTimeline(focusId) {
  const s = G.s; if (!s) return;
  if (s.completed) { openConds(); return; }
  const list = GM.histList(), next = GM.histNext();
  let cur = list.find(e => e.id === focusId) || next || list[list.length - 1];
  const cs = E.conditions(s), condOk = cs.every(c => c.done);
  const node = e => { const done = GM.histDone(e.id), now = next && e.id === next.id; return `<button class="tl-node ${done ? 'done' : now ? 'now' : 'lock'} ${e.last ? 'last' : ''} ${e.id === cur.id ? 'on' : ''}" data-ev="${e.id}"><i>${done ? '✓' : e.last ? '★' : ''}</i><small>${esc(e.y)}</small><b>${esc(e.name)}</b></button>`; };
  const detail = () => {
    const e = cur, done = GM.histDone(e.id), now = next && e.id === next.id, ally = e.hero && H[e.hero], rw = GM.histReward(e);
    const pic = e.ch ? imageSrc('bosses', e.ch) : ally ? (imageSrc('heroes', ally.id) || S.portraitURL(ally, 96)) : null;
    return `<div class="tl-card ${done ? 'done' : ''}">${pic ? `<img class="tl-pic" src="${pic}" alt="">` : ''}<div class="tl-txt">
      <div class="tl-h"><span class="kind k-${e.kind}">${KINDS[e.kind]}</span><small>${esc(e.y)}</small><h3>${esc(e.name)}</h3></div>
      ${done ? `<p class="tl-rec"><b>역사 기록</b> ${esc(e.record)}</p>` : `<p>${esc(e.story)}</p>`}
      ${e.last && !done ? `<div class="conds mini">${cs.map(c => `<div class="cond ${c.done ? 'done' : ''}"><span class="ck">${c.done ? '✓' : ''}</span><span>${c.label}</span><span class="n">${c.type === 'mapSize' ? (c.done ? '완료' : `${s.mapSize}×${s.mapSize}`) : `${Math.min(c.cur, c.need)}/${c.need}`}</span></div>`).join('')}</div>` : ''}
      <div class="tl-foot">${done ? '<span class="muted">해결함</span>' : `<span class="tl-rw">${icon('kp')} ${F(rw.kp)} · ${icon('coin')} ${F(rw.gold)}${e.last ? ` · 응시료 ${s.feePaid ? '납부 완료' : ERAS[s.era].fee + ' KP'}` : ''}</span>`}
        ${s.teacher && !done ? `<button class="btn purple" id="tlPass" title="선생님 테스트 마을에서만 보여요">${icon('crown')} ${e.last ? '바로 돌파 (장면 보기)' : '바로 통과'}</button>` : ''}
        ${now ? `<button class="btn ${e.last && !condOk ? 'off' : 'red'}" id="tlGo">${icon('war')} ${e.last ? '시대 돌파 도전' : '해결하러 가기'}</button>` : ''}</div></div></div>`;
  };
  openModal(`${head(`${s.era}단계 · ${ERAS[s.era].name} 역사 사건`, 'book')}<div class="sh-body">
    <div class="tl-track">${list.map(node).join('<span class="tl-line"></span>')}</div><div id="tlDetail">${detail()}</div></div>`, 'tl-sheet');
  const bind = () => {
    const ps = $('tlPass'); if (ps) ps.onclick = () => {
      const ev = cur; sfx('click'); modalOnClose = null; closeModal();
      const r = GM.teacherPass(ev.id); if (!r.ok) { toast(r.msg, 'bad'); return; }
      updateHud(true);
      if (!ev.last) { toast(r.msg, 'good', 'crown'); setTimeout(() => openTimeline(GM.histNext()?.id), 250); }
    };
    const go = $('tlGo'); if (go) go.onclick = () => { if (cur.last && !condOk) { sfx('wrong'); toast('시대 돌파 조건을 먼저 채워요!', 'bad'); return; } const r = GM.histStart(cur.id); if (!r.ok) { sfx('wrong'); toast(r.msg, 'bad'); return; } runEvent(cur); }; };
  $('sheet').querySelector('.tl-track').onclick = e => { const b = e.target.closest('[data-ev]'); if (!b) return; cur = list.find(x => x.id === b.dataset.ev); sfx('click'); $('sheet').querySelectorAll('.tl-node').forEach(n => n.classList.toggle('on', n.dataset.ev === cur.id)); $('tlDetail').innerHTML = detail(); bind(); };
  bind();
  setTimeout(() => $('sheet')?.querySelector('.tl-node.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }), 50);
}
function runEvent(ev) {
  if (ev.last) preloadEra(Math.min(10, G.s.era + 1));
  sfx('alarm'); cutscene(ev, () => chooseEventResponse(ev));
}
function chooseEventResponse(ev) {
  const s = G.s, p = E.powerStats(s), titles = E.powerTitles(s, p);
  const fails = GM.histFails(ev.id), sb = GM.sideBonus(ev.era), opts = E.BRANCHES.map(k => E.respondCalc(s, ev, k, p, GM.histBonus(ev.id)));
  const MODE = { mil: '전투', cul: '카드 대결', eco: '무역', sci: '성 지키기' }, EM = { mil: 'em_war', cul: 'em_card', eco: 'em_ship', sci: 'em_tower' };
  openModal(`${head(`${esc(ev.name)} — 어떻게 대응할까요?`, 'war')}<div class="sh-body">
    <div class="resp-grid">${opts.map(o => `<button class="resp ${o.aff}" data-r="${o.k}" ${o.aff === 'no' ? 'disabled' : ''}>
        <img class="resp-em" src="${imageSrc('ui', EM[o.k]) || `img/ui/${EM[o.k]}.png`}" alt="">
        <div class="resp-t"><b>${MODE[o.k]}</b><span>${RESPONSES[o.k]}</span>
        <small>${brChip(o.k)}${F(p[o.k])}${titles.includes(o.k) ? ` · ${E.BRANCH_NAME[o.k]}강국` : ''}${o.aff === 'good' ? ' · 유리' : o.aff === 'bad' ? ' · 불리' : o.aff === 'no' ? ' · 맞지 않아요' : ''}</small>
        ${o.aff === 'no' ? '' : `<span class="res"><i><em style="width:${o.r}%"></em></i>유리함 ${o.r}%</span>`}</div>
      </button>`).join('')}</div>${fails || sb ? `<div class="resp-more">${sb ? `<span class="sd-bn">외전 +${sb}%</span>` : ''}${fails ? `<span>${fails}번 졌어요 · 유리함 +${GM.histBonus(ev.id) - sb}%</span>` : ''}${fails >= 2 ? `<button class="btn gold" id="evQuiz">${icon('book')} 퀴즈로 해결 (5문제)</button>` : ''}</div>` : ''}</div>`, 'narrow');
  $('evQuiz') && ($('evQuiz').onclick = () => { sfx('click'); modalOnClose = null; closeModal(); quizSolve(ev); });
  $('sheet').querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
    const o = opts.find(x => x.k === b.dataset.r); if (o.aff === 'no') return;
    sfx(o.aff === 'good' ? 'levelup' : 'click'); modalOnClose = null; closeModal();
    launchMode(ev, o, titles.includes(o.k));
  });
}
// 내 위인·유물 → 게임에 쓸 목록
function myHeroes(pref, ev) {
  const s = G.s, ids = Object.keys(s.heroes || {}).filter(id => H[id]);
  if (ev?.hero && H[ev.hero] && !ids.includes(ev.hero)) ids.unshift(ev.hero);
  return ids.map(id => ({ id, heroId: id, name: H[id].name, era: H[id].era, lv: s.heroes?.[id]?.lv || 1, branch: H[id].branch, img: imageSrc('heroes', id) || S.portraitURL(H[id], 96) }))
    .sort((a, b) => (b.id === ev?.hero) - (a.id === ev?.hero) || (b.branch === pref) - (a.branch === pref) || b.era - a.era);
}
async function launchMode(ev, o, titled) {
  const s = G.s, era = s.era, ease = Math.max(0, Math.min(1, o.r / 100));
  const foe = { name: ev.foe, img: ev.ch ? imageSrc('bosses', ev.ch) : null };
  const base = { title: `${ev.name} · ${RESPONSES[o.k]}`, era, lvl: GM.histLevel(ev), ease, hearts: o.hearts, titled, foe, kind: ev.kind,
    fallback: () => S.soldierSprite(era, 'me', 0).img, onEnd: win => eventResult(ev, o, win) };
  quizBusy = true;
  await modeIntro(o.k, { era, title: `${ev.name} · ${RESPONSES[o.k]}` });
  if (o.k === 'mil') runWar({ ...base, leaders: myHeroes('mil', ev).slice(0, 5) });
  else if (o.k === 'cul') runDuel({ ...base, nation: s.nation, heroes: myHeroes('cul', ev), bg: imageSrc('events', ev.bg || '') || imageSrc('era', `era${era}a`) || imageSrc('events', (HISTORY[era] || []).find(e => e.bg)?.bg || ''),
    relics: Object.entries(s.relics || {}).filter(([, n]) => n > 0).map(([id]) => R[id]).filter(Boolean).sort((a, b) => b.era - a.era).map(r => ({ id: r.id, name: r.name, rarity: r.rarity, img: S.relicURL(r, 64) })),
    art: id => imageSrc('cards', id) });
  else if (o.k === 'sci') runDefense(base);
  else runTrade(base);
}
// 두 번 진 사건은 퀴즈 5문제(하트 3개)로도 해결할 수 있어요
function quizSolve(ev) {
  const s = G.s, b = GM.eraBoss();
  quizBusy = true;
  runBattle({ title: `${ev.name} · 퀴즈로 해결`, boss: { ...b, id: ev.ch || b.id, name: ev.foe || b.name, foe: ev.foe || b.foe, story: ev.story || b.story, line: ev.line || b.line, hp: 5 }, hearts: 3, eras: [s.era], closeOnWin: true,
    onWin: () => { setTimeout(() => eventResult(ev, { k: 'quiz' }, true), 50); return ''; },
    onLose: () => { setTimeout(() => eventResult(ev, { k: 'quiz' }, false), 50); return ''; } });
}
function eventResult(ev, o, win) {
  quizBusy = false;
  if (!win) {
    const nf = GM.histFail(ev.id);
    openModal(`${head('다시 한 번!', 'war')}<div class="sh-body" style="text-align:center"><h4 style="justify-content:center">${esc(ev.name)} — 이번에는 막지 못했어요</h4>
      <p style="font-family:Jua;color:#2f7d32">다음 판 유리함 +${GM.histBonus(ev.id)}%</p>
      <div class="qz-foot" style="justify-content:center;gap:.6em"><button class="btn gray" data-close>마을로</button>${nf >= 2 ? `<button class="btn" id="evQuiz2">${icon('book')} 퀴즈로 해결</button>` : ''}<button class="btn gold" id="evRetry">${icon('war')} 다시 도전</button></div></div>`, 'narrow');
    $('evRetry').onclick = () => { sfx('click'); modalOnClose = null; const r = GM.histStart(ev.id); if (!r.ok) { toast(r.msg, 'bad'); return; } chooseEventResponse(ev); };
    $('evQuiz2') && ($('evQuiz2').onclick = () => { sfx('click'); modalOnClose = null; closeModal(); const r = GM.histStart(ev.id); if (!r.ok) { toast(r.msg, 'bad'); return; } quizSolve(ev); });
    updateHud(true); return;
  }
  const r = GM.histWin(ev.id, o.k) || { kp: 0, gold: 0 };
  updateHud(true);
  if (ev.last) { ctx.onEraWin?.(ev); return; }   // 시대 돌파 → 전환 연출
  const nx = GM.histNext();
  openModal(`<div class="rec-sheet"><div class="rec-scroll"><small>${esc(ev.y)}</small><h2>${esc(ev.name)}</h2><p>${esc(ev.record)}</p></div>
    <div class="rec-rw">${icon('kp')} +${F(r.kp)} KP · ${icon('coin')} +${F(r.gold)}</div>
    <div class="qz-foot" style="justify-content:center;gap:.6em"><button class="btn gray" data-close>마을로</button>${nx ? `<button class="btn gold" id="recNext">다음 사건 ▶</button>` : ''}</div></div>`, 'narrow');
  sfx('fanfare');
  if ($('recNext')) $('recNext').onclick = () => { sfx('click'); modalOnClose = null; openTimeline(nx.id); };
}

// ---------- 협동 위기 ----------
export function runCrisis() {
  const s = G.s; if (!s.crisis) return;
  if (s.crisis.retryAt > Date.now()) { toast(`${Math.ceil((s.crisis.retryAt - Date.now()) / 1000)}초 뒤에 다시 막을 수 있어요!`, 'bad'); return; }
  const info = GM.crisisInfo(); const rw = GM.crisisReward();
  quizBusy = true;
  const q = Q.nextQuestion(s, { eras: [s.era], types: ['mc', 'ox'], useWrongQueue: false }); Q.remember(s, q);
  openModal(`${head(`위기! ${info?.name || ''}`, 'warn')}<div class="qz-top"><span class="combo">${esc(info?.text || '')}</span><span class="earn">해결 보상 ${F(rw.kp)} KP + 엽전 ${F(rw.gold)}${rw.boosted ? ' · 강국 1.5배' : ''}</span></div>
    <div class="qz-body">${qHtml(q)}${choicesHtml(q)}<div id="fb"></div><div class="qz-foot"><span class="muted">오늘 해결 ${s.daily.crisisHelps}/${BAL.crisisDaily}회</span><button class="btn hidden" id="qNext" data-close>마을로</button></div></div>`, 'quizsheet', () => { quizBusy = false; });
  bindAnswer(q, (ans, btn) => {
    const right = Q.checkAnswer(q, ans); markChoices(q, btn, right);
    const r = GM.crisisFinish(right);
    if (right) { sfx('fanfare'); $('fb').innerHTML = `<div class="qz-fb ok"><b>위기 해결!</b><span class="grow">+${F(r.kp)} KP, 엽전 +${F(r.gold)} · ${esc(q.exp)}</span></div>`; }
    else { sfx('wrong'); $('fb').innerHTML = `<div class="qz-fb no"><b>막지 못했어요</b><span class="grow">정답: ${esc(Q.answerText(q))} — 30초 뒤 다시 도전!</span></div>`; }
    $('qNext').classList.remove('hidden'); updateHud(true);
  });
}

// ---------- 시대 돌파 축하 ----------
export function celebrate({ from, to, completed }) {
  sfx('fanfare');
  const era = ERAS[to];
  const html = completed
    ? `<div class="celebrate"><div class="big-title">역사 완성!</div><div class="sub">고조선부터 대한민국까지, 반만년 역사를 모두 지켰어요!</div><ul><li>무한 명성 랭킹 시작 — 퀴즈를 풀 때마다 명성 +1</li><li>명성 보너스 +2000</li></ul><button class="btn gold" id="celOk" style="font-size:1.4em">계속하기</button></div>`
    : `<div class="celebrate"><div style="font-size:1.6em">${from}단계 돌파!</div><div class="big-title">${era.name} 개막!</div><div class="sub">새로운 시대가 열렸어요</div><ul>${era.unlocks.map(u => `<li>${u}</li>`).join('')}<li>문제당 기본 KP ${ERAS[from].kpPerQ} → ${era.kpPerQ}</li></ul><button class="btn gold" id="celOk" style="font-size:1.4em">새 시대로!</button></div>`;
  const ov = $('overlay'); ov.innerHTML = html; ov.classList.remove('hidden', 'visit', 'leaving'); ov.style.background = '';
  const cols = ['#ffd84a', '#e8443a', '#3d8fe0', '#3cbf5a', '#ffffff', '#b06ae0'];
  for (let i = 0; i < 70; i++) { const c = document.createElement('i'); c.className = 'confetti'; c.style.left = Math.random() * 100 + '%'; c.style.background = cols[i % cols.length]; c.style.animationDuration = 2 + Math.random() * 2.5 + 's'; c.style.animationDelay = Math.random() * 1.2 + 's'; ov.appendChild(c); }
  $('celOk').onclick = () => { sfx('click'); ghostOut(ov); ov.classList.add('hidden'); ov.innerHTML = ''; updateHud(true); };
}

// ---------- 건국 (국호·깃발) ----------
export function foundScreen(opt = {}) {
  const s = G.s; if (!s) return;
  let fl = s.flag ? { c: s.flag.c, m: s.flag.m } : { ...S.FLAGS[Math.floor(Math.random() * S.FLAGS.length)] };
  const ov = $('overlay'); ov.classList.remove('hidden', 'visit', 'leaving'); ov.style.background = '';
  ov.innerHTML = `<form class="start found" id="foundForm">
    <h1 class="logo">건국</h1>
    <div class="fd-row">
      <div class="fd-prev"><div class="fd-pole"><img id="fdFlag" src="${S.flagURL(fl, 144)}" alt=""></div><b id="fdName">${esc(s.nation || '')}</b><small>${esc(s.name || '')}</small></div>
      <div class="fd-pick">
        <label>국호<input id="fdNation" maxlength="8" required value="${esc(s.nation || '')}" placeholder="예: 한빛" autocomplete="off"></label>
        <div class="fd-flags">${S.FLAGS.map((f, i) => `<button type="button" data-fl="${i}" class="${S.flagKey(f) === S.flagKey(fl) ? 'on' : ''}"><img src="${S.flagURL(f, 60)}" alt=""></button>`).join('')}</div>
        <p id="fdMsg"></p>
        <button class="btn gold" type="submit">${s.founded ? '바꾸기' : '건국!'}</button>
      </div>
    </div>
    ${opt.onCancel ? '<button type="button" class="st-back" id="fdBack">닫기</button>' : ''}
  </form>`;
  const close = () => { ghostOut(ov); ov.classList.add('hidden'); ov.innerHTML = ''; };
  $('fdNation').oninput = () => { $('fdName').textContent = $('fdNation').value.trim(); $('fdMsg').textContent = ''; };
  ov.querySelectorAll('[data-fl]').forEach(b => b.onclick = () => {
    fl = { ...S.FLAGS[Number(b.dataset.fl)] }; sfx('click');
    ov.querySelectorAll('[data-fl]').forEach(x => x.classList.toggle('on', x === b));
    $('fdFlag').src = S.flagURL(fl, 144);
  });
  if (opt.onCancel) $('fdBack').onclick = () => { sfx('click'); close(); opt.onCancel(); };
  $('foundForm').onsubmit = e => {
    e.preventDefault();
    const r = GM.found($('fdNation').value, fl);
    if (!r.ok) { sfx('wrong'); $('fdMsg').textContent = r.msg; return; }
    const first = !opt.onCancel;
    close(); hudFlag = null; updateHud(true);
    if (first) {
      sfx('fanfare');
      const fx = document.createElement('div'); fx.className = 'found-burst';
      fx.innerHTML = `<img src="${S.flagURL(G.s.flag, 144)}" alt=""><b>${esc(G.s.nation)}</b>`;
      document.body.appendChild(fx); setTimeout(() => fx.remove(), 2600);
    } else sfx('click');
    opt.onDone?.();
  };
  setTimeout(() => { if (!s.nation) $('fdNation')?.focus(); }, 300);
}

// ---------- 시작 화면 ----------
export function startScreen(edit = false, onDone = null, opt = {}) {
  const s = G.s; let av = s?.avatar || 0;
  const ov = $('overlay'); ov.classList.remove('hidden', 'visit', 'leaving'); ov.style.background = '';
  ov.innerHTML = `<form class="start" id="startForm">
    <h1 class="logo">히스토리 빌더<small>초등 한국사 시대 발전 타이쿤</small></h1>
    <div class="avatars">${AVATARS.map((a, i) => `<button type="button" data-av="${i}" class="${i === av ? 'on' : ''}"><img src="${avatarURL(i)}" alt="얼굴 ${i + 1}"></button>`).join('')}</div>
    <div class="two"><label>출석번호<input id="stNo" type="number" min="1" max="30" required value="${s?.studentNo || ''}" inputmode="numeric"></label>
    <label>이름<input id="stName" maxlength="8" required value="${esc(s?.name || '')}" placeholder="예: 김민준"></label></div>
    <label>학급 코드${sync.configured ? '' : ' (선택)'}<input id="stClass" maxlength="16" value="${esc(s?.classCode || '')}" ${sync.configured ? 'required' : ''} ${edit && sync.configured ? 'readonly' : ''}></label>
    ${!edit && sync.configured ? '<label id="stPinL">비밀번호<input id="stPin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="숫자 6자리"></label>' : ''}
    <p class="muted" id="stMsg" style="margin:.2em 0 0;min-height:1.2em"></p>
    <button class="btn gold" type="submit" style="font-size:1.5em;width:100%;margin-top:.4em">${edit ? '저장하기' : '역사 마을 시작하기!'}</button>
    ${opt.onCancel ? '<button type="button" class="st-back" id="stBack">처음 화면으로</button>' : ''}
  </form>`;
  if (opt.onCancel) $('stBack').onclick = () => { sfx('click'); ghostOut(ov); ov.classList.add('hidden'); ov.innerHTML = ''; opt.onCancel(); };
  // 메이트(학급 앱) 안에서 열면 학급 코드·번호를 메이트가 채움 → 학생은 이름만
  let mateB = null;
  try { const B = window.parent !== window && window.parent.MATE_BRIDGE, w = B && B.who && B.who('history');
    if (w && w.no) { const no = $('stNo'), cl = $('stClass');
      if (B.key && $('stPinL')) { mateB = B; $('stPinL').style.display = 'none'; }   // 메이트: 비밀번호는 메이트 열쇠로
      if (!no.value) no.value = w.no; no.readOnly = true;
      if (!cl.value) cl.value = (w.grade || 5) + '-' + (w.cls || 2); cl.closest('label').style.display = 'none'; } } catch (e) {}
  if (!BAN.home) { const cl = $('stClass'); if (cl) { cl.value = BAN.cls; cl.closest('label').style.display = 'none'; } }   // 다른 학교 반: 학급 코드는 주소의 반
  ov.querySelectorAll('[data-av]').forEach(b => b.onclick = () => { av = Number(b.dataset.av); ov.querySelectorAll('[data-av]').forEach(x => x.classList.toggle('on', x === b)); sfx('click'); });
  if ($('stPin')) $('stPin').oninput = () => { $('stPin').value = $('stPin').value.replace(/\D/g, '').slice(0, 6); };
  $('startForm').onsubmit = e => {
    e.preventDefault();
    const profile = { studentNo: Number($('stNo').value) || 0, name: $('stName').value.trim().slice(0, 8), classCode: BAN.home ? $('stClass').value.trim().toLowerCase().replace(/[^a-z0-9가-힣_-]/g, '').slice(0, 16) : BAN.cls, avatar: av };
    if (!profile.name || (sync.configured && !profile.classCode)) return;
    if (!(profile.studentNo >= 1 && profile.studentNo <= 30)) { $('stMsg').textContent = '번호는 1~30'; $('stMsg').style.color = '#c8352b'; $('stNo').focus(); return; }
    if (!edit && $('stPin')) {
      const shown = $('stPinL').style.display !== 'none', pin = $('stPin').value;
      if (shown) { if (!/^\d{6}$/.test(pin)) { $('stMsg').textContent = '비밀번호 6자리'; $('stMsg').style.color = '#c8352b'; $('stPin').focus(); return; } profile.pin = pin; if (mateB) profile.mateSet = mateB; }
      else if (mateB) { let k = ''; try { k = mateB.key('history') || ''; if (!k && mateB.newKey) { k = mateB.newKey(); mateB.setKey('history', k); } } catch (er) { } profile.pin = k; profile.mate = true; }
    }
    const finish = () => { ghostOut(ov); ov.classList.add('hidden'); ov.innerHTML = ''; };
    if (edit && G.s) { finish(); Object.assign(G.s, { name: profile.name, avatar: av, studentNo: sync.enabled ? G.s.studentNo : profile.studentNo, classCode: sync.enabled ? G.s.classCode : profile.classCode }); GM.save('profile'); $('avatar').src = avatarURL(av); updateHud(true); opt.onSaved?.(); return; }
    const btn = $('startForm').querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = '마을 찾는 중…';
    Promise.resolve(onDone?.(profile, (msg, askPin) => { $('stMsg').textContent = msg; $('stMsg').style.color = '#c8352b'; btn.disabled = false; btn.textContent = '역사 마을 시작하기!'; if (askPin && $('stPinL')) { $('stPinL').style.display = ''; $('stPin').value = ''; $('stPin').focus(); } })).then(ok => { if (ok !== false) finish(); });
  };
}

// 다른 화면 모듈(전쟁·채팅)에서 쓰는 도구 모음
export const kit = {
  head, icon, esc, F, costHtml, qHtml, choicesHtml, bindAnswer, markChoices, confirmBox,
  setBusy: v => { quizBusy = v; }, clearOnClose: () => { modalOnClose = null; },
};
