// =============================================================
//  경제 대응 — 교역 (대항해시대 느낌)
//  항구·시장을 오가며 싸게 사서 비싸게 팔아 기한 안에 목표 자금을 모아요
//  그림: img/trade/map_{set}.png · img/goods/{id}.png · img/trade/ship_{set}.png (픽셀랩)
// =============================================================
import { sfx } from './audio.js?v=202612041318';
import { imageSrc } from './images.js?v=202612041318';
import { unitSet } from './battle.js?v=202612041318';
import { modeChrome, coach } from './howto.js?v=202612041318';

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
  // 시세: 항구마다 물건 값 (특산물은 싸고, 찾는 물건은 비싸요)
  const price = ports.map(p => G.map((g, k) => g.base * (p.make.includes(k) ? 0.55 : p.want.includes(k) ? 1.7 : 1) * (0.9 + Math.random() * 0.2)));
  const startMoney = Math.round((90 + ease * 70) * (1 + (cfg.era - 1) * 0.6));
  let money = startMoney, day = 0, here = 0, cargo = G.map(() => ({ n: 0, cost: 0 })), over = false;
  const days = 16 + (cfg.hearts || 5), cap = 10 + (cfg.titled ? 6 : 0) + Math.round(ease * 4);
  const target = Math.round(startMoney * (2.3 + lvl * 0.1 + (1 - ease) * 0.9) / 10) * 10;
  const load = () => cargo.reduce((a, c) => a + c.n, 0);
  const pr = (p, k) => Math.max(1, Math.round(price[p][k]));
  const sellP = (p, k) => Math.max(1, Math.round(price[p][k] * 0.92));
  const travelDays = (a, b) => clamp(Math.round(Math.hypot(ports[a].x - ports[b].x, ports[a].y - ports[b].y) / 22), 1, 3);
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
    $('trMoney').textContent = money.toLocaleString(); $('trDays').textContent = Math.max(0, days - day);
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
  render();
  $('trMkt').onclick = e => {
    const b = e.target.closest('button'); if (!b || b.disabled || over) return;
    if (b.dataset.buy) { const k = +b.dataset.buy, p = pr(here, k); if (money < p || load() >= cap) return; money -= p; cargo[k].n++; cargo[k].cost += p; price[here][k] *= 1.04; sfx('coin'); if (cStep === 1) cStep = 2; }
    if (b.dataset.sell) { if (cStep === 3) cStep = 4; const k = +b.dataset.sell, p = sellP(here, k); if (!cargo[k].n) return; money += p; cargo[k].cost -= cargo[k].cost / cargo[k].n; cargo[k].n--; price[here][k] *= 0.96; sfx('coin'); }
    render();
  };
  // 항해 · 사건
  const ev = $('trEv');
  const showEv = (html, btns) => new Promise(res => { ev.innerHTML = html + `<div class="tr-evb">${btns.map((b, i) => `<button class="btn9 ${b.c || 'navy'}" data-i="${i}">${b.t}</button>`).join('')}</div>`; ev.classList.remove('hidden'); ev.onclick = e => { const x = e.target.closest('[data-i]'); if (!x) return; ev.classList.add('hidden'); res(+x.dataset.i); }; });
  let moving = false;
  root.querySelectorAll('.tr-port').forEach(b => b.onclick = async () => {
    const to = +b.dataset.p; if (to === here || moving || over) return;
    let d = travelDays(here, to); if (day + d > days) { sfx('wrong'); return; }
    moving = true; sfx('click'); if (cStep === 2) cStep = 3; hand.hide();
    const sh = $('trShip'); sh.classList.add('sail'); sh.style.left = ports[to].x + '%'; sh.style.top = ports[to].y + '%';
    await new Promise(r => setTimeout(r, 900));
    // 길에서 생기는 일
    const roll = Math.random();
    if (roll < 0.16 && load()) {
      const fee = Math.round(money * 0.15);
      const pick = await showEv(`<h4>${cfg.era >= 9 ? '우주 해적' : '해적'}이 나타났어요!</h4><p>짐을 노리고 다가와요.</p>`, [{ t: `통행세 ${fee}`, c: 'gold' }, { t: '짐 일부 버리고 달아나기', c: 'gray' }]);
      if (pick === 0) money -= fee; else cargo.forEach(c => { const lose = Math.ceil(c.n * 0.4); if (lose) { c.cost -= c.cost / c.n * lose; c.n -= lose; } });
      sfx('wrong');
    } else if (roll < 0.28) { d += 1; await showEv(`<h4>${cfg.era >= 9 ? '태양풍' : '풍랑'}을 만났어요</h4><p>하루가 더 걸렸어요.</p>`, [{ t: '계속' }]); }
    else if (roll < 0.38) { d = Math.max(1, d - 1); await showEv(`<h4>${cfg.era >= 9 ? '중력 가속' : '순풍'}!</h4><p>하루 일찍 도착했어요.</p>`, [{ t: '좋아요', c: 'gold' }]); }
    else if (roll < 0.48) { const p = Math.floor(Math.random() * ports.length), k = Math.floor(Math.random() * G.length); price[p][k] *= 1.6; await showEv(`<h4>소문</h4><p>${esc(ports[p].name)}에서 ${esc(G[k].name)}을(를) 애타게 찾는대요!</p>`, [{ t: '알았어요' }]); }
    day += d; here = to; sh.classList.remove('sail');
    // 날마다 시세가 조금씩 바뀌어요 (원래 값 쪽으로 돌아가려 해요)
    for (let p = 0; p < ports.length; p++) for (let k = 0; k < G.length; k++) {
      const home = G[k].base * (ports[p].make.includes(k) ? 0.55 : ports[p].want.includes(k) ? 1.7 : 1);
      price[p][k] += (home - price[p][k]) * 0.25 * d; price[p][k] *= 0.92 + Math.random() * 0.16;
    }
    moving = false; render();
    if (day >= days) end(money >= target);
  });
  $('trGive').onclick = () => { if (money >= target) end(true); };
  function end(win) {
    if (over) return; over = true; hand.done(); render();
    const el = document.createElement('div'); el.className = 'dl-msg on'; el.style.fontSize = '38px'; el.textContent = win ? '목표 달성!' : '기한이 끝났어요…'; root.appendChild(el);
    sfx(win ? 'fanfare' : 'wrong');
    setTimeout(() => { root.classList.add('out'); setTimeout(() => root.remove(), 500); cfg.onEnd?.(win, { money, target }); }, 1500);
  }
  return { quit: () => end(false) };
}
