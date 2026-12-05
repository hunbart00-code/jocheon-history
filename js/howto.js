// =============================================================
//  대응 게임 공통 — 시작 설명 화면 · 나가기(패배 확인) · 도움말 · 손가락 안내
// =============================================================
import { sfx } from './audio.js?v=202612060227';
import { imageSrc } from './images.js?v=202612060227';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ui = id => imageSrc('ui', id) || `img/ui/${id}.png`;
const pic = (f, id) => imageSrc(f, id) || '';
const setOf = era => era <= 4 ? 0 : era <= 7 ? 1 : era <= 8 ? 2 : 3;
const im = (src, cls = '') => src ? `<img class="${cls}" src="${src}" alt="">` : '';

// 모드마다 보여 줄 설명 (초등 5학년이 바로 알아듣게 짧게)
function content(kind, era) {
  const s = setOf(era);
  const U = t => pic('units', `${s}_${t}`);
  if (kind === 'mil') return {
    em: 'em_war', name: '전투', sub: '부대를 움직여서 적의 성을 무너뜨려요',
    goal: '오른쪽 <b>적의 성</b>을 무너뜨리면 승리!',
    steps: [
      { p: `<div class="hw-card">${im(U('spear'))}<i></i></div>`, t: '아래에서 <b>내 부대</b>를<br>눌러서 골라요' },
      { p: `<div class="hw-map">${im(U('spear'), 'hw-u')}<span class="hw-go"></span>${im(ui('ic_hand'), 'hw-hand')}</div>`, t: '<b>가고 싶은 곳</b>을 눌러요<br>적을 누르면 싸워요' },
      { p: `<div class="hw-map">${im(pic('battle', `fort_${s}`), 'hw-fort')}<span class="hw-flag"></span></div>`, t: '가운데 <b>깃발 탑</b>을<br>차지하면 힘이 세져요' },
      { p: `<div class="hw-card">${im(U('bow'))}<em>필살기</em></div>`, t: '노란 <b>필살기</b>가 켜지면<br>눌러요!' },
    ],
    extra: `<div class="hw-rps"><span>앞이 뒤를 이겨요</span>${im(U('spear'))}<b>▶</b>${im(U('cav'))}<b>▶</b>${im(U('bow'))}<b>▶</b>${im(U('spear'))}</div>`,
  };
  if (kind === 'cul') return {
    em: 'em_card', name: '카드 대결', sub: '카드를 내서 상대 나라를 설득해요',
    goal: '상대의 <b>고집 막대</b>를 0으로 만들면 승리!',
    steps: [
      { p: `<div class="hw-cardpick"><i class="hw-c"><b>2</b></i><i class="hw-c up"><b>1</b></i>${im(ui('ic_hand'), 'hw-hand')}</div>`, t: '<b>카드</b>를 눌러 골라요<br>숫자 = 필요한 힘' },
      { p: `<div class="hw-lanes"><i></i><i class="on"></i><i></i>${im(ui('ic_hand'), 'hw-hand')}</div>`, t: '<b>빈 칸</b>을 눌러서<br>카드를 내려놓아요' },
      { p: `<div class="hw-endbtn">턴 끝 ▶</div>`, t: '<b>턴 끝</b>을 누르면<br>내 카드가 공격해요' },
      { p: `<div class="hw-lanes atk"><i class="foe"></i><i class="me"></i></div>`, t: '앞에 상대 카드가 없으면<br><b>상대에게 바로</b> 공격!' },
    ],
  };
  if (kind === 'eco') return {
    em: 'em_ship', name: '무역', sub: '싸게 사서 비싸게 팔아 돈을 모아요',
    goal: '남은 날 안에 <b>목표 돈</b>을 모으면 승리!',
    steps: [
      { p: `<div class="hw-tag cheap">특산</div>${im(pic('goods', 'salt'), 'hw-goods')}`, t: '<b>특산</b>(초록) 물건을<br>싸게 사요' },
      { p: `<div class="hw-sea">${im(pic('trade', `ship_${s}`), 'hw-ship')}<span class="hw-port"></span></div>`, t: '지도의 <b>다른 항구</b>를<br>눌러서 배를 보내요' },
      { p: `<div class="hw-tag hot">인기</div>${im(pic('goods', 'salt'), 'hw-goods')}`, t: '<b>인기</b>(빨강)인 곳에서<br>비싸게 팔아요' },
      { p: `<div class="hw-endbtn gold">목표 자금 바치기</div>`, t: '목표만큼 모이면<br><b>바치기</b>를 눌러요' },
    ],
  };
  return {
    em: 'em_tower', name: '성 지키기', sub: '탑을 세워서 적이 성에 못 오게 막아요',
    goal: '적을 모두 막아 내면 승리! <b>♥</b>가 0이 되면 져요',
    steps: [
      { p: `<div class="hw-road"><span class="hw-spot"></span>${im(ui('ic_hand'), 'hw-hand')}</div>`, t: '길 옆 <b>동그라미</b>를<br>눌러요' },
      { p: `<div class="hw-towers">${im(pic('towers', `${s}_arrow`))}${im(pic('towers', `${s}_cannon`))}${im(pic('towers', `${s}_slow`))}</div>`, t: '<b>탑</b>을 골라서<br>세워요' },
      { p: `<div class="hw-towers one">${im(pic('towers', `${s}_arrow`))}<em>Lv.2</em></div>`, t: '탑을 다시 누르면<br><b>더 세게</b> 올려요' },
      { p: `<div class="hw-endbtn">다음 물결 ▶</div>`, t: '준비가 되면<br>적을 <b>빨리 불러요</b>' },
    ],
  };
}

/** 시작 설명 화면 — ‘시작!’을 누르면 끝나요 */
export function modeIntro(kind, { era = 1, title = '', again = false, host = document.body } = {}) {
  const c = content(kind, era);
  return new Promise(res => {
    const el = document.createElement('div'); el.className = 'hw'; el.dataset.kind = kind;
    el.innerHTML = `<div class="hw-box">
        <div class="hw-head">${im(ui(c.em), 'hw-em')}<div><h2>${c.name}</h2><p>${c.sub}</p></div></div>
        ${title ? `<div class="hw-event">${esc(title)}</div>` : ''}
        <div class="hw-goal">${im(ui('ic_star'), 'hw-star')}<span>${c.goal}</span></div>
        <div class="hw-steps">${c.steps.map((st, i) => `<div class="hw-step"><span class="hw-n">${i + 1}</span><div class="hw-pic">${st.p}</div><p>${st.t}</p></div>`).join('')}</div>
        ${c.extra || ''}
        <button class="hw-go btn9 red" id="hwGo">${again ? '계속하기' : '시작!'}</button>
      </div>`;
    host.appendChild(el);
    const go = () => { sfx('click'); el.classList.add('out'); setTimeout(() => el.remove(), 250); res(); };
    el.querySelector('#hwGo').onclick = go;
    sfx('doom1');
  });
}

/** 나가기·도움말 버튼 — 나가면 패배로 처리돼요 */
export function modeChrome(root, { kind, era, pause, quit }) {
  const box = document.createElement('div'); box.className = 'mx-ctl';
  box.innerHTML = `<button class="mx-btn" data-x="quit" title="나가기"><img src="${ui('ic_door')}" alt="나가기"></button><button class="mx-btn" data-x="help" title="게임 방법"><img src="${ui('ic_help')}" alt="?"></button>`;
  root.appendChild(box);
  let open = false;
  box.onclick = async e => {
    const b = e.target.closest('[data-x]'); if (!b || open) return;
    open = true; sfx('click'); pause?.(true);
    if (b.dataset.x === 'help') { await modeIntro(kind, { era, again: true, host: root }); pause?.(false); open = false; return; }
    const ok = await confirmQuit(root);
    open = false;
    if (ok) quit(); else pause?.(false);
  };
  return box;
}

export function confirmQuit(host) {
  return new Promise(res => {
    const el = document.createElement('div'); el.className = 'mx-ask';
    el.innerHTML = `<div class="mx-askbox"><img class="mx-askic" src="${ui('ic_door')}" alt=""><h3>지금 나가면 <b>패배</b>로 처리돼요</h3><p>정말 나갈까요?</p>
      <div class="mx-askbtns"><button class="btn9 navy" data-a="0">계속하기</button><button class="btn9 red" data-a="1">나가기</button></div></div>`;
    host.appendChild(el);
    el.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; sfx('click'); el.remove(); res(b.dataset.a === '1'); };
  });
}

/** 손가락 안내 — 눌러야 할 곳을 가리켜요. target: 요소 또는 () => 요소 */
export function coach(root) {
  const h = document.createElement('div'); h.className = 'coach hidden';
  h.innerHTML = `<div class="coach-h"><img src="${ui('ic_hand')}" alt=""></div><span></span>`;
  root.appendChild(h);
  let tgt = null, raf = 0;
  const place = () => {
    const el = typeof tgt === 'function' ? tgt() : tgt;
    if (!el || (el.nodeType && !el.isConnected)) { h.classList.add('hidden'); } else {
      const r = el.getBoundingClientRect ? el.getBoundingClientRect() : el, R = root.getBoundingClientRect();
      const low = r.top - R.top + r.height * 0.55 > R.height * 0.68;   // 화면 아래쪽이면 위에서 아래로 가리켜요
      h.classList.toggle('flip', low);
      h.style.left = r.left - R.left + r.width / 2 + 'px'; h.style.top = (low ? r.top - R.top + r.height * 0.3 : r.top - R.top + r.height * 0.55) + 'px'; h.classList.remove('hidden');
    }
    raf = requestAnimationFrame(place);
  };
  return {
    show(target, text = '') { tgt = target; h.querySelector('span').textContent = text; h.querySelector('span').classList.toggle('hidden', !text); cancelAnimationFrame(raf); place(); },
    hide() { tgt = null; cancelAnimationFrame(raf); h.classList.add('hidden'); },
    done() { this.hide(); h.remove(); },
  };
}
