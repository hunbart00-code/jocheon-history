// =============================================================
//  경제 대응 — 교역 (대항해시대 느낌)
//  항구·시장을 오가며 싸게 사서 비싸게 팔아 기한 안에 목표 자금을 모아요
//  그림: img/trade/map_{set}.png · img/goods/{id}.png · img/trade/ship_{set}.png (픽셀랩)
// =============================================================
import { sfx } from './audio.js?v=202612041409';
import { imageSrc } from './images.js?v=202612041409';
import { unitSet } from './battle.js?v=202612041409';
import { modeChrome, coach } from './howto.js?v=202612041409';
import * as J from './juice.js?v=202612041409';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 시대별 항구와 물건 [이름, 그림 아이디, 기본값]
const ERA_TRADE = [null,
  { ports: ['아사달', '강가 마을', '바닷가 마을', '산골 부족'], goods: [['곡식', 'grain', 8], ['소금', 'salt', 12], ['조개', 'shell', 6], ['토기', 'pottery', 15], ['청동 거울', 'mirror', 30]] },
  { ports: ['국내성', '한성', '서라벌', '금관가야', '왜'], goods: [['철', 'iron', 20], ['비단', 'silk', 26], ['소금', 'salt', 12], ['말', 'horse', 34], ['금 장신구', 'gold', 45]] },
  { ports: ['서라벌', '청해진', '당 등주', '왜 하카타', '발해 상경'], goods: [['비단', 'silk', 26], ['도자기', 'pottery', 22], ['인삼', 'ginseng', 32], ['모피', 'fur', 28], ['책', 'book', 24]] },
  { ports: ['개경', '벽란도', '송 명주', '탐라', '아라비아 상선'], goods: [['고려청자', 'celadon', 48], ['인삼', 'ginseng', 32], ['비단', 'silk', 26], ['향료', 'spice', 36], ['종이', 'paper', 16]] },
  { ports: ['한양', '개성', '의주', '동래 왜관', '전주'], goods: [['쌀', 'grain', 10], ['무명', 'cotton', 18], ['인삼', 'ginseng', 32], ['종이', 'paper', 16], ['은', 'silver', 40]] },
  { ports: ['한양 시전', '개성 송상', '의주 만상', '동래 내상', '평양'], goods: [['인삼', 'ginseng', 34], ['쌀', 'grain', 10], ['소금', 'salt', 12], ['담배', 'tobacco', 20], ['책', 'book', 24]] },
  { ports: ['한성', '제물포', '부산', '원산', '상하이'], goods: [['쌀', 'grain', 12], ['콩', 'bean', 10], ['면직물', 'cotton', 22], ['석유', 'oil', 30], ['성냥', 'match', 8]] },
  { ports: ['서울', '부산항', '울산', '도쿄', '뉴욕'], goods: [['신발', 'shoes', 20], ['가발', 'wig', 16], ['반도체', 'chip', 60], ['자동차', 'car', 80], ['배', 'ship', 120]] },
  { ports: ['지구 정거장', '달 기지', '화성 기지', '소행성대'], goods: [['산소 탱크', 'oxygen', 30], ['물', 'water', 20], ['태양 전지', 'solar', 50], ['희귀 광물', 'ore', 70]] },
  { ports: ['지구', '루미 행성', '은하 시장', '수정 성운'], goods: [['수정 에너지', 'crystal', 80], ['한글 책', 'book', 40], ['김치', 'kimchi', 30], ['은하 비단', 'silk', 60]] },
];
// 지도 그림의 섬·행성 자리에 맞춘 항구 위치 (%)
const POS = [[11, 40], [50, 11], [88, 47], [52, 84], [21, 76]], POS_SPACE = [[13, 17], [88, 14], [80, 80], [14, 70], [50, 50]];

/** cfg: { title, era, lvl, ease, hearts, titled, foe:{name,img}, onEnd(win, info) } */
export function runTrade(cfg) {
  const set = unitSet(cfg.era), ease = clamp(cfg.ease ?? 0.5, 0, 1), lvl = cfg.lvl || cfg.era;
  const D = ERA_TRADE[cfg.era] || ERA_TRADE[1], G = D.goods.map(([name, id, base]) => ({ name, id, base, img: imageSrc('goods', id) }));
  const PP = set === 3 ? POS_SPACE : POS;
  const ports = D.ports.map((name, i) => ({ name, x: PP[i][0], y: PP[i][1], make: [i % G.length], want: [(i + 2) % G.length, (i + 3) % G.length].filter(k => k !== i % G.length) }));
  const startMoney = Math.round((90 + ease * 70) * (1 + (cfg.era - 1) * 0.6));
  let money = startMoney, day = 0, here = 0, cargo = G.map(() => ({ n: 0, cost: 0 })), over = false;
  const days = 14 + (cfg.hearts || 5), cap = 10 + (cfg.titled ? 6 : 0) + Math.round(ease * 4);
  // v2.3.7 균형: 특산(싸게)·인기(비싸게) 차이를 줄이고(0.55·1.7 → 0.6·1.6), 물건값을 시작 자금에 맞춰요
  //  → 짐 한 배를 가득 실어도 한 번에 크게 불어나지 않아, 여러 번 오가야 목표에 닿아요 (시대마다 비슷한 어려움)
  const MK = 0.6, WT = 1.6, home = (p, k) => G[k].base * (ports[p].make.includes(k) ? MK : ports[p].want.includes(k) ? WT : 1);
  { const avgMake = ports.reduce((a, p) => a + G[p.make[0]].base * MK, 0) / ports.length, sc = startMoney * 1.2 / ((10 + Math.round(ease * 4)) * avgMake); G.forEach(g => { g.base = g.base * sc; }); }
  // 시세: 항구마다 물건 값 (특산물은 싸고, 찾는 물건은 비싸요)
  const price = ports.map((p, i) => G.map((g, k) => home(i, k) * (0.9 + Math.random() * 0.2)));
  const load = () => cargo.reduce((a, c) => a + c.n, 0);
  const pr = (p, k) => Math.max(1, Math.round(price[p][k]));
  const sellP = (p, k) => Math.max(1, Math.round(price[p][k] * 0.92));
  const travelDays = (a, b) => clamp(Math.round(Math.hypot(ports[a].x - ports[b].x, ports[a].y - ports[b].y) / 22), 1, 3);
  // v2.3.7 목표 자금: 이 판의 시세로 ‘특산 사서 인기 항구에 파는’ 길을 미리 80번 돌려 보고 정해요
  // (예전에는 목표가 너무 낮아 며칠 만에 끝났어요) 유리함이 높을수록 쉬워요: 따라 하면 약 50~85% 성공
  const q = clamp(0.55 - 0.4 * ease + clamp((lvl - cfg.era) * 0.08, 0, 0.08), 0.12, 0.6);
  const target = clamp(Math.round(trial(80, q) / 10) * 10, Math.round(startMoney * 2.5 / 10) * 10, Math.round(startMoney * 7 / 10) * 10);
  function trial(n, qq) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const pc = price.map(r => r.slice()), cg = G.map(() => 0); let m = startMoney, dd = 0, h = 0;
      const p1 = (p, k) => Math.max(1, Math.round(pc[p][k])), s1 = (p, k) => Math.max(1, Math.round(pc[p][k] * 0.92)), ld = () => cg.reduce((a, b) => a + b, 0);
      for (let g = 0; g < 40; g++) {
        for (let k = 0; k < G.length; k++) while (cg[k] > 0) { m += s1(h, k); cg[k]--; pc[h][k] *= 0.96; }
        const k = ports[h].make[0]; while (ld() < cap && m >= p1(h, k)) { m -= p1(h, k); cg[k]++; pc[h][k] *= 1.04; }
        const ws = ports.map((_, p) => p).filter(p => p !== h && ports[p].want.includes(k)).sort((a, b) => travelDays(h, a) - travelDays(h, b));
        let to = ws.length ? ws[0] : (h + 1) % ports.length, d = travelDays(h, to);
        if (dd + d > days) break;
        const roll = Math.random();
        if (roll < 0.16 && ld()) { if (Math.random() < 0.5) m -= Math.round(m * 0.15); else cg.forEach((c, j) => { cg[j] = c - Math.ceil(c * 0.4); }); }
        else if (roll < 0.28) d += 1; else if (roll < 0.38) d = Math.max(1, d - 1);
        dd += d; h = to;
        for (let p = 0; p < ports.length; p++) for (let j = 0; j < G.length; j++) { pc[p][j] += (home(p, j) - pc[p][j]) * 0.25 * d; pc[p][j] *= 0.92 + Math.random() * 0.16; }
        if (dd >= days) break;
      }
      for (let k = 0; k < G.length; k++) while (cg[k] > 0) { m += s1(h, k); cg[k]--; }
      out.push(m);
    }
    out.sort((a, b) => a - b); return out[Math.floor(qq * out.length)];
  }
  const shipImg = imageSrc('trade', `ship_${set}`), mapImg = imageSrc('trade', `map_${set}`);

  const root = document.createElement('div'); root.className = 'trade'; root.id = 'trade';
  root.innerHTML = `<div class="tr-map" id="trMap"${mapImg ? ` style="background-image:url('${mapImg}')"` : ''}>
      ${ports.map((p, i) => `<button class="tr-port" data-p="${i}" style="left:${p.x}%;top:${p.y}%"><i></i><b>${esc(p.name)}</b></button>`).join('')}
      <div class="tr-ship" id="trShip">${shipImg ? `<img src="${shipImg}" alt="">` : '⛵'}</div>
      <span class="dl-title">${esc(cfg.title || '')}</span><div class="tr-ev hidden" id="trEv"></div></div>
    <div class="tr-side">
      <div class="tr-goal"><div><span>자금</span><b id="trMoney"></b></div><div><span>목표</span><b>${target.toLocaleString()}</b></div><div><span>남은 날</span><b id="trDays"></b></div></div>
      <i class="dl-bar tr-bar"><em id="trBar"></em></i>
      <h3 id="trHere"></h3><div class="tr-mkt" id="trMkt"></div>
      <div class="tr-cargo">짐 <b id="trLoad"></b></div>
      <button class="btn9 gold" id="trGive">목표 자금 바치기</button>
    </div>`;
  document.body.appendChild(root);
  const $ = id => root.querySelector('#' + id);
  modeChrome(root, { kind: 'eco', era: cfg.era, pause: () => {}, quit: () => end(false) });
  // 손가락 안내: ① 특산 사기 → ② 다른 항구로 → ③ 인기 물건 팔기
  const hand = coach(root); let cStep = 1;
  const coachUpd = () => {
    if (over || cStep > 3) return hand.hide();
    if (cStep === 1) hand.show(() => { const r = root.querySelector('.tr-row .cheap')?.closest('.tr-row'); return r?.querySelector('[data-buy]:not([disabled])') || null; }, '특산 물건을 사요');
    else if (cStep === 2) hand.show(() => root.querySelector('.tr-port:not(.here)'), '다른 항구로 가요');
    else hand.show(() => root.querySelector('[data-sell]:not([disabled])'), '팔아서 돈을 벌어요');
  };
  const render = () => {
    if (shownMoney === null) $('trMoney').textContent = money.toLocaleString(); else if (money !== shownMoney) J.count($('trMoney'), money, 380); shownMoney = money;
    $('trDays').textContent = Math.max(0, days - day);
    // 목표까지 반·다 왔을 때 알려 줘요
    const pct = money / target; if (pct >= 0.5 && !half) { half = true; J.banner(root, '목표의 절반!', { sub: '조금만 더 벌어요', ms: 1100 }); sfx('levelup'); }
    if (pct >= 1 && !full) { full = true; J.banner(root, '목표 달성!', { sub: '‘목표 자금 바치기’를 눌러요', ms: 1500 }); sfx('fever'); }
    $('trGive').classList.toggle('jz-ready', money >= target);
    $('trBar').style.width = Math.min(100, money / target * 100) + '%';
    $('trHere').textContent = ports[here].name;
    $('trLoad').textContent = `${load()} / ${cap}`;
    $('trGive').disabled = money < target;
    $('trMkt').innerHTML = G.map((g, k) => {
      const c = cargo[k], tag = ports[here].make.includes(k) ? '<em class="cheap">특산</em>' : ports[here].want.includes(k) ? '<em class="hot">인기</em>' : '';
      return `<div class="tr-row"><span class="gi">${g.img ? `<img src="${g.img}" alt="">` : ''}</span><b>${esc(g.name)} ${tag}</b>
        <span class="pb">${pr(here, k)}</span><button data-buy="${k}" ${money < pr(here, k) || load() >= cap ? 'disabled' : ''}>사기</button>
        <span class="mine">${c.n ? `${c.n}개<small>${Math.round(c.cost / c.n)}</small>` : ''}</span><button data-sell="${k}" ${c.n ? '' : 'disabled'}>팔기 ${sellP(here, k)}</button></div>`;
    }).join('');
    root.querySelectorAll('.tr-port').forEach(b => { const i = +b.dataset.p; b.classList.toggle('here', i === here); b.querySelector('i').textContent = i === here ? '' : `${travelDays(here, i)}일`; });
    const sh = $('trShip'); sh.style.left = ports[here].x + '%'; sh.style.top = ports[here].y + '%';
    coachUpd();
  };
  let shownMoney = null, half = false, full = false;
  render();
  $('trMkt').onclick = e => {
    const b = e.target.closest('button'); if (!b || b.disabled || over) return;
    if (b.dataset.buy) { const k = +b.dataset.buy, p = pr(here, k); if (money < p || load() >= cap) return; money -= p; cargo[k].n++; cargo[k].cost += p; price[here][k] *= 1.04; sfx('coin'); J.coins(root, $('trMoney'), b, 1); if (cStep === 1) cStep = 2; }
    if (b.dataset.sell) {
      if (cStep === 3) cStep = 4; const k = +b.dataset.sell, p = sellP(here, k); if (!cargo[k].n) return;
      const avg = cargo[k].cost / cargo[k].n, gain = Math.round(p - avg);
      money += p; cargo[k].cost -= avg; cargo[k].n--; price[here][k] *= 0.96;
      // 판 값이 산 값보다 얼마나 남았는지 바로 보여 줘요
      const rr = b.getBoundingClientRect(), root0 = root.getBoundingClientRect(), x = rr.left - root0.left + rr.width / 2, y = rr.top - root0.top;
      if (gain > 0) { sfx(gain >= avg * 0.8 ? 'kaching' : 'coins'); J.coins(root, b, $('trMoney'), gain >= avg * 0.8 ? 4 : 2); J.pop(root, x, y, gain >= avg * 0.8 ? `대박! +${gain}` : `+${gain}`, gain >= avg * 0.8 ? 'good big' : 'good'); }
      else { sfx('wrong'); J.pop(root, x, y, `손해 ${gain}`, 'bad'); }
    }
    render();
  };
  // 항해 · 사건
  const ev = $('trEv');
  const showEv = (html, btns) => new Promise(res => { ev.innerHTML = html + `<div class="tr-evb">${btns.map((b, i) => `<button class="btn9 ${b.c || 'navy'}" data-i="${i}">${b.t}</button>`).join('')}</div>`; ev.classList.remove('hidden'); ev.onclick = e => { const x = e.target.closest('[data-i]'); if (!x) return; ev.classList.add('hidden'); res(+x.dataset.i); }; });
  let moving = false;
  root.querySelectorAll('.tr-port').forEach(b => b.onclick = async () => {
    const to = +b.dataset.p; if (to === here || moving || over) return;
    let d = travelDays(here, to); if (day + d > days) { sfx('wrong'); return; }
    moving = true; sfx('click'); sfx('waves'); if (cStep === 2) cStep = 3; hand.hide();
    { const r0 = root.getBoundingClientRect(), sr = $('trShip').getBoundingClientRect(); J.pop(root, sr.left - r0.left + sr.width / 2, sr.top - r0.top, `출항! ${d}일`, 'blue'); }
    const sh = $('trShip'); sh.classList.add('sail'); sh.style.left = ports[to].x + '%'; sh.style.top = ports[to].y + '%';
    await new Promise(r => setTimeout(r, 900));
    // 길에서 생기는 일
    const roll = Math.random();
    if (roll < 0.16 && load()) {
      sfx('horn'); J.shake(root.querySelector('#trMap'), 5, 300);
      const fee = Math.round(money * 0.15);
      const pick = await showEv(`<h4>${cfg.era >= 9 ? '우주 해적' : '해적'}이 나타났어요!</h4><p>짐을 노리고 다가와요.</p>`, [{ t: `통행세 ${fee}`, c: 'gold' }, { t: '짐 일부 버리고 달아나기', c: 'gray' }]);
      if (pick === 0) money -= fee; else cargo.forEach(c => { const lose = Math.ceil(c.n * 0.4); if (lose) { c.cost -= c.cost / c.n * lose; c.n -= lose; } });
      sfx('boom'); J.shake(root.querySelector('#trMap'), 10, 400); J.flash(root, 'rgba(255,40,30,.22)');
    } else if (roll < 0.28) { d += 1; sfx('waves'); J.shake(root.querySelector('#trMap'), 7, 500); await showEv(`<h4>${cfg.era >= 9 ? '태양풍' : '풍랑'}을 만났어요</h4><p>하루가 더 걸렸어요.</p>`, [{ t: '계속' }]); }
    else if (roll < 0.38) { d = Math.max(1, d - 1); sfx('whoosh'); await showEv(`<h4>${cfg.era >= 9 ? '중력 가속' : '순풍'}!</h4><p>하루 일찍 도착했어요.</p>`, [{ t: '좋아요', c: 'gold' }]); }
    else if (roll < 0.48) { const p = Math.floor(Math.random() * ports.length), k = Math.floor(Math.random() * G.length); price[p][k] *= 1.6; await showEv(`<h4>소문</h4><p>${esc(ports[p].name)}에서 ${esc(G[k].name)}을(를) 애타게 찾는대요!</p>`, [{ t: '알았어요' }]); }
    day += d; here = to; sh.classList.remove('sail'); sfx('splash');
    // 날마다 시세가 조금씩 바뀌어요 (원래 값 쪽으로 돌아가려 해요)
    for (let p = 0; p < ports.length; p++) for (let k = 0; k < G.length; k++) {
      price[p][k] += (home(p, k) - price[p][k]) * 0.25 * d; price[p][k] *= 0.92 + Math.random() * 0.16;
    }
    moving = false; render();
    if (day >= days) end(money >= target);
  });
  $('trGive').onclick = () => { if (money >= target) end(true); };
  function end(win) {
    if (over) return; over = true; hand.done(); render();
    const el = document.createElement('div'); el.className = 'dl-msg on'; el.style.fontSize = '38px'; el.textContent = win ? '목표 달성!' : '기한이 끝났어요…'; root.appendChild(el);
    sfx(win ? 'fanfare' : 'wrong'); if (win) { J.confetti(root); setTimeout(() => sfx('cheer'), 200); J.coins(root, $('trMoney'), { x: root.clientWidth / 2, y: root.clientHeight / 2 }, 12); }
    setTimeout(() => { root.classList.add('out'); setTimeout(() => root.remove(), 500); cfg.onEnd?.(win, { money, target }); }, 1500);
  }
  return { quit: () => end(false) };
}
