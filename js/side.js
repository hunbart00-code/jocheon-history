// =============================================================
//  v2.7 외전 탭 — 시대마다 흥미로운 역사 이야기 → 미니게임 → 숨은 인물 + 보상
// =============================================================
import * as GM from './game.js?v=202612201600';
import { G } from './game.js?v=202612201600';
import * as E from './economy.js?v=202612201600';
import * as S from './sprites.js?v=202612201600';
import { ERAS } from './data-config.js?v=202612201600';
import { H } from './data-heroes.js?v=202612201600';
import { SIDES, SD, SIDE_BONUS } from './data-side.js?v=202612201600';
import { playStory } from './story.js?v=202612201600';
import { runSideGame } from './sidegames.js?v=202612201600';
import { imageSrc } from './images.js?v=202612201600';
import { sfx } from './audio.js?v=202612201600';
import { openModal, closeModal, updateHud, setBusy, openHeroes, ctx } from './ui.js?v=202612201600';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const F = n => E.fmt(n);
const icon = (n, cls = 'ico') => `<img class="${cls}" src="${S.iconURL(n)}" alt="">`;
const pic = (id, k) => imageSrc('side', `${id}${k}`) || '';
const heroArt = id => imageSrc('chars', id) || imageSrc('heroes', id) || (H[id] ? S.portraitURL(H[id], 128) : '');
const head = (title, ic) => `<div class="sh-head">${ic ? `<img class="ico" src="${ic}" alt="">` : ''}<h2>${title}</h2><button class="close" data-close aria-label="닫기">✕</button></div>`;
const scrollIc = () => imageSrc('side', 'scroll') || S.iconURL('book');

const starTxt = id => { const n = G.s.side?.stars?.[id] || 0; return n ? `<i class="sd-st">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</i>` : ''; };
// ---------- 외전 목록 ----------
let selId = null;
export function openSide(focus) {
  const s = G.s; if (!s) return;
  const first = SIDES.find(x => GM.sideOpen(x.id) && !GM.sideDone(x.id)) || SIDES.filter(x => GM.sideOpen(x.id)).pop() || SIDES[0];
  selId = focus && SD[focus] ? focus : selId && SD[selId] ? selId : first.id;
  const card = x => {
    const open = GM.sideOpen(x.id), done = GM.sideDone(x.id), h = H[x.hero];
    return `<button class="sd-card ${open ? '' : 'lock'} ${done ? 'done' : ''} ${x.id === selId ? 'on' : ''}" data-sd="${x.id}">
      <span class="sd-th" style="background-image:url('${pic(x.id, 'a')}')"></span>
      <span class="sd-no">외전 ${x.era}</span>
      ${open ? `<img class="sd-who ${done ? '' : 'sil'}" src="${heroArt(x.hero)}" alt="">` : `<span class="sd-lk">${icon('lock')}<small>${x.era}단계</small></span>`}
      ${open && !done ? '<em class="sd-new">새 이야기</em>' : ''}${done ? '<i class="sd-ok">✓</i>' : ''}
      <b class="sd-nm">${esc(x.name)}</b><small class="sd-ht">${done ? `${esc(h.name)} ${starTxt(x.id)}` : '???'}</small></button>`;
  };
  openModal(`${head('외전', scrollIc())}<div class="sh-body sd-body"><div class="sd-grid" id="sdGrid">${SIDES.map(card).join('')}</div><div class="sd-detail" id="sdDetail"></div></div>`, 'sd-sheet');
  const show = () => { $('sdDetail').innerHTML = detail(SD[selId]); bindDetail(); };
  $('sdGrid').onclick = e => { const b = e.target.closest('[data-sd]'); if (!b) return; sfx('click'); selId = b.dataset.sd; $('sdGrid').querySelectorAll('.sd-card').forEach(c => c.classList.toggle('on', c.dataset.sd === selId)); show(); };
  show();
  setTimeout(() => $('sdGrid')?.querySelector('.sd-card.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), 50);
}
function detail(x) {
  const s = G.s, open = GM.sideOpen(x.id), done = GM.sideDone(x.id), h = H[x.hero], rw = GM.sideReward(x.id);
  const best = s.side?.best?.[x.id], at = !done && open ? GM.sideRun(x.id)?.at || 0 : 0;
  return `<div class="sd-pic" style="background-image:url('${pic(x.id, 'a')}')"><span class="sd-era">${x.era}단계 · ${esc(ERAS[x.era].name)}</span></div>
    <div class="sd-info"><small>${esc(x.years)}</small><h3>${esc(x.name)}</h3>
      <ol class="sd-stg">${x.stages.map((g, i) => `<li class="${done || at > i ? 'ok' : at === i && at ? 'now' : ''}"><i>${done || at > i ? '✓' : i + 1}</i><span>${esc(g.name)}</span></li>`).join('')}</ol>
      <div class="sd-rw">
        <div class="sd-hero ${done ? '' : 'sil'}"><img src="${heroArt(x.hero)}" alt=""><span><small>숨은 인물</small><b>${done ? esc(h.name) : '???'}</b>${done ? `<em>${esc(h.passive.text)}</em>` : ''}</span></div>
        <ul>${done ? `<li class="got">${icon('war')} ${x.era}단계 역사 사건 유리함 +${SIDE_BONUS}%</li>` : `<li>${icon('war')} ${x.era}단계 역사 사건 유리함 +${SIDE_BONUS}%</li>
          <li>${icon('kp')} ${F(rw.kp)} KP · ${icon('coin')} ${F(rw.gold)}</li>${rw.relic ? `<li>${icon('chest')} 유물 1개</li>` : ''}`}</ul>
      </div>
      ${done && x.record ? `<p class="sd-rec">${esc(x.record)}</p>` : ''}
      <div class="sd-foot">${best ? `<span class="muted">최고 ${best.toLocaleString()}점 ${starTxt(x.id)}</span>` : '<span></span>'}
        ${!open ? `<button class="btn gray off" disabled>${icon('lock')} ${x.era}단계에 열려요</button>` : at ? `<span class="sd-btns"><button class="btn gray" id="sdNew">처음부터</button><button class="btn red" id="sdGo" data-at="${at}">${at + 1}단계부터 ▶</button></span>` : `<button class="btn ${done ? '' : 'red'}" id="sdGo">${done ? '다시 하기' : '이야기 시작'} ▶</button>`}</div>
    </div>`;
}
function bindDetail() {
  const go = $('sdGo'); if (go) go.onclick = () => { sfx('click'); closeModal(); start(selId, +(go.dataset.at || 0)); };
  const nw = $('sdNew'); if (nw) nw.onclick = () => { sfx('click'); closeModal(); start(selId, 0); };
}

// ---------- 이야기 → 게임 → 결과 ----------
const BG = (x, k) => pic(x.id, k) || imageSrc('era', `era${x.era}a`) || '';
function beats(x, list, last) {
  return list.map((b, i) => {
    const who = b.who === 'adv' ? { char: imageSrc('chars', 'adv'), name: '사관' } : b.who === 'bear' ? { char: imageSrc('side', 'bear'), name: b.name || '곰' } : { char: heroArt(b.who), name: H[b.who]?.name || '' };
    const o = { bg: BG(x, b.bg), char: who.char || null, side: b.who === 'adv' ? 'l' : 'r', name: who.char ? (b.name || who.name) : '', text: b.text };
    if (b.go) o.button = { label: `${b.go} ▶`, cls: 'red' };
    else if (last && i === list.length - 1) o.button = { label: '계속 ▶', cls: 'gold' };
    return o;
  });
}
const story = (opt) => new Promise(res => playStory({ ...opt, onDone: res, skip: false }));
async function start(id, from = 0) {
  const x = SD[id]; if (!x || !GM.sideOpen(id)) return;
  setBusy(true); GM.sidePlayed(id);
  if (!from) GM.sideRunReset(id);
  const tag = `<span class="kind k-side">외전 ${x.era}</span><b>${esc(x.name)}</b><small>${esc(x.years)}</small>`;
  const title = { bg: BG(x, 'a'), title: { ch: `외전 ${x.era}`, name: x.name, years: x.years }, dur: 2600 };
  await story({ beats: from ? [title] : [title, ...beats(x, x.intro)], tag });
  play(x, tag, from);
}
async function play(x, tag, from = 0) {
  const n = x.stages.length;
  for (let i = from; i < n; i++) {
    const g = x.stages[i];
    await story({ beats: [{ bg: BG(x, g.intro[0]?.bg || 'a'), dim: true, title: { ch: `${i + 1}단계 / ${n}`, name: g.name, years: g.goal }, dur: 2000 }, ...beats(x, g.intro)], tag });
    const r = await runSideGame(x, { stage: { ...g, i, n }, heroImg: heroArt(x.hero), best: GM.sideStageBest(x.id, i), next: i < n - 1 ? '다음 단계' : '계속', onRetry: () => GM.sidePlayed(x.id) });
    if (!r.win) { setBusy(false); openSide(x.id); return; }
    GM.sideStageWin(x.id, i, r.score, r.stars);
  }
  const run = GM.sideRun(x.id) || { scores: [], stars: [] };
  const total = run.scores.reduce((a, b) => a + (b || 0), 0), stars = Math.max(1, Math.round(run.stars.reduce((a, b) => a + (b || 0), 0) / n));
  const first = !GM.sideDone(x.id), prevStars = G.s.side?.stars?.[x.id] || 0;
  await story({ beats: beats(x, x.outro, true), tag });
  const res = GM.sideWin(x.id, total, stars);
  ctx.onSideWin?.(x, first, stars, prevStars);
  setBusy(false); updateHud(true); updateBadge();
  if (first && res && !res.again) {
    const h = H[x.hero];
    await story({ beats: [{ bg: BG(x, 'g'), dim: true, title: { ch: '숨은 인물', name: h.name, years: h.title }, dur: 2400, sfx: 'rare' }], tag });
    reward(x, res);
  } else again(x, total, stars);
}
function reward(x, r) {
  const h = H[x.hero];
  openModal(`<div class="sd-win"><div class="sd-wart"><img src="${heroArt(x.hero)}" alt=""></div>
    <div class="sd-wtxt"><small>숨은 인물이 함께해요</small><h2>${esc(h.name)}</h2><p class="sd-wt">${esc(h.title)}</p><p class="sd-wp">★ ${esc(h.passive.text)}</p>
      <ul class="sd-wl"><li>${icon('war')} ${x.era}단계 역사 사건 유리함 +${SIDE_BONUS}%</li><li>${icon('kp')} +${F(r.kp)} KP · ${icon('coin')} +${F(r.gold)}</li>${r.relic ? `<li>${icon('chest')} 유물 ‘${esc(r.relic.name)}’</li>` : ''}</ul>
      <p class="sd-rec">${esc(x.record)}</p>
      <div class="qz-foot" style="justify-content:center;gap:.6em"><button class="btn gray" id="sdList">외전 목록</button><button class="btn gold" id="sdPlace">${icon('people')} 배치하러 가기</button></div></div></div>`, 'narrow sd-wsheet');
  sfx('fanfare');
  $('sdList').onclick = () => { sfx('click'); closeModal(); openSide(x.id); };
  $('sdPlace').onclick = () => { sfx('click'); closeModal(); openHeroes('h', x.hero); };
}
function again(x, total = 0, stars = 0) {
  openModal(`${head(esc(x.name), scrollIc())}<div class="sh-body sd-end"><p class="sd-tot">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} <b>${total.toLocaleString()}점</b></p><p class="sd-rec">${esc(x.record)}</p>
    <div class="qz-foot" style="justify-content:center;gap:.6em"><button class="btn gray" data-close>마을로</button><button class="btn gold" id="sdList2">외전 목록</button></div></div>`, 'narrow');
  sfx('levelup');
  $('sdList2').onclick = () => { sfx('click'); closeModal(); openSide(x.id); };
}

// ---------- 왼쪽 단추의 새 외전 표시 ----------
export function updateBadge() {
  const b = $('sideBadge'); if (!b || !G.s) return;
  const n = GM.sideNew(); b.textContent = n; b.classList.toggle('hidden', !n);
}
// 점검용: 이야기 없이 바로 게임
export const _side = { start, play: (id, from = 0) => play(SD[id], '', from), detail };
