// =============================================================
//  손맛 연출 모음 (v2.3.8) — 전투·성 지키기·무역에서 같이 써요
//   shake 화면 흔들림 · flash 번쩍 · banner 큰 글씨 · cutin 위인 컷인
//   pop 떠오르는 글자 · coins 엽전 날아가기 · confetti 꽃가루 · count 숫자 굴리기
// =============================================================
const lastShake = new WeakMap();
export function shake(el, px = 8, ms = 280) {
  if (!el?.animate) return;
  const prev = lastShake.get(el); if (prev && prev.px >= px && performance.now() - prev.t < ms * 0.6) return;
  lastShake.set(el, { px, t: performance.now() });
  const k = []; for (let i = 0; i < 7; i++) { const f = 1 - i / 7; k.push({ transform: `translate(${(Math.random() * 2 - 1) * px * f}px, ${(Math.random() * 2 - 1) * px * f}px)` }); }
  k.push({ transform: 'translate(0,0)' });
  el.animate(k, { duration: ms, easing: 'linear' });
}
let lastFlash = 0;
export function flash(root, color = 'rgba(255,255,255,.6)', ms = 220) {
  if (!root || performance.now() - lastFlash < 160) return; lastFlash = performance.now();
  const d = document.createElement('div'); d.className = 'jz-flash'; d.style.background = color; root.appendChild(d);
  d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }).onfinish = () => d.remove();
}
// 가운데 큰 글씨 (전투 시작! · 3번째 물결! · 대박 거래!)
export function banner(root, text, { sub = '', tone = 'gold', ms = 1300 } = {}) {
  if (!root) return;
  root.querySelectorAll('.jz-banner').forEach(e => e.remove());
  const d = document.createElement('div'); d.className = `jz-banner ${tone}`;
  d.innerHTML = `<b>${esc(text)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`; root.appendChild(d);
  d.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.9)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(.96)', offset: .16 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .24 },
    { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .8 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.06)' }], { duration: ms, easing: 'ease-out' }).onfinish = () => d.remove();
}
// 위인 컷인: 비스듬한 띠 위로 얼굴이 미끄러져 들어와요
export function cutin(root, { img = '', name = '', line = '', tone = 'gold', ms = 1150 } = {}) {
  if (!root) return Promise.resolve();
  root.querySelectorAll('.jz-cut').forEach(e => e.remove());
  const d = document.createElement('div'); d.className = `jz-cut ${tone}`;
  d.innerHTML = `<div class="band"></div>${img ? `<img src="${esc(img)}" alt="">` : ''}<div class="txt"><b>${esc(name)}</b>${line ? `<small>${esc(line)}</small>` : ''}</div>`;
  root.appendChild(d);
  const band = d.querySelector('.band'), im = d.querySelector('img'), tx = d.querySelector('.txt');
  band.animate([{ transform: 'translateX(-110%) skewX(-18deg)' }, { transform: 'translateX(0) skewX(-18deg)', offset: .18 }, { transform: 'translateX(0) skewX(-18deg)', offset: .82 }, { transform: 'translateX(110%) skewX(-18deg)' }], { duration: ms, easing: 'ease-out' });
  im?.animate([{ transform: 'translateX(-60px)', opacity: 0 }, { transform: 'translateX(0)', opacity: 1, offset: .22 }, { transform: 'translateX(14px)', opacity: 1, offset: .82 }, { transform: 'translateX(40px)', opacity: 0 }], { duration: ms, easing: 'ease-out' });
  tx.animate([{ transform: 'translateX(80px)', opacity: 0 }, { transform: 'translateX(0)', opacity: 1, offset: .25 }, { transform: 'translateX(-10px)', opacity: 1, offset: .82 }, { transform: 'translateX(-40px)', opacity: 0 }], { duration: ms, easing: 'ease-out' });
  return new Promise(r => setTimeout(() => { d.remove(); r(); }, ms));
}
// 떠오르는 글자 (x, y: root 안의 화면 좌표 px)
export function pop(root, x, y, text, cls = '') {
  if (!root) return;
  const d = document.createElement('div'); d.className = `jz-pop ${cls}`; d.textContent = text; d.style.left = x + 'px'; d.style.top = y + 'px'; root.appendChild(d);
  d.animate([{ opacity: 0, transform: 'translate(-50%,-30%) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-90%) scale(1.15)', offset: .2 }, { opacity: 1, transform: 'translate(-50%,-120%) scale(1)', offset: .7 }, { opacity: 0, transform: 'translate(-50%,-170%) scale(1)' }],
    { duration: 950, easing: 'ease-out' }).onfinish = () => d.remove();
}
// 엽전이 from → to 로 날아가요 (요소나 {x,y})
const center = (root, t) => { const rr = root.getBoundingClientRect(); if (t?.getBoundingClientRect) { const b = t.getBoundingClientRect(); return { x: b.left + b.width / 2 - rr.left, y: b.top + b.height / 2 - rr.top }; } return t; };
export function coins(root, from, to, n = 5, icon = '') {
  if (!root) return;
  const a = center(root, from), b = center(root, to); if (!a || !b) return;
  for (let i = 0; i < n; i++) {
    const d = document.createElement('i'); d.className = 'jz-coin'; if (icon) d.style.backgroundImage = `url("${icon}")`; root.appendChild(d);
    const mx = (a.x + b.x) / 2 + (Math.random() * 2 - 1) * 80, my = Math.min(a.y, b.y) - 60 - Math.random() * 60;
    d.animate([{ left: a.x + 'px', top: a.y + 'px', opacity: 0, transform: 'scale(.4)' }, { left: mx + 'px', top: my + 'px', opacity: 1, transform: 'scale(1.1)', offset: .45 }, { left: b.x + 'px', top: b.y + 'px', opacity: 1, transform: 'scale(.7)' }],
      { duration: 520 + i * 60, delay: i * 45, easing: 'ease-in', fill: 'forwards' }).onfinish = () => d.remove();
  }
}
// 꽃가루 (승리)
export function confetti(root, n = 70) {
  if (!root) return;
  const cols = ['#ffd75a', '#ff6b6b', '#5ad1ff', '#7cff8a', '#ffffff', '#ff9ff3'];
  for (let i = 0; i < n; i++) {
    const d = document.createElement('i'); d.className = 'jz-conf'; d.style.background = cols[i % cols.length]; d.style.left = (Math.random() * 100) + '%'; root.appendChild(d);
    const dx = (Math.random() * 2 - 1) * 120, rot = Math.random() * 720;
    d.animate([{ transform: 'translate(0,-20px) rotate(0)', opacity: 1 }, { transform: `translate(${dx}px, ${70 + Math.random() * 40}vh) rotate(${rot}deg)`, opacity: 1, offset: .85 }, { transform: `translate(${dx}px, 105vh) rotate(${rot}deg)`, opacity: 0 }],
      { duration: 1600 + Math.random() * 1200, delay: Math.random() * 300, easing: 'cubic-bezier(.2,.6,.4,1)' }).onfinish = () => d.remove();
  }
}
// 숫자 굴리기
const counting = new WeakMap();
export function count(el, to, ms = 420, fmt = v => Math.round(v).toLocaleString()) {
  if (!el) return;
  const from = counting.get(el)?.v ?? (parseFloat(String(el.textContent).replace(/[^\d.-]/g, '')) || 0);
  const t0 = performance.now(), st = { v: from }; counting.set(el, st);
  const f = now => { if (counting.get(el) !== st) return; const k = Math.min(1, (now - t0) / ms); st.v = from + (to - from) * (1 - Math.pow(1 - k, 3)); el.textContent = fmt(st.v); if (k < 1) requestAnimationFrame(f); else st.v = to; };
  requestAnimationFrame(f);
  el.classList.remove('jz-bump'); void el.offsetWidth; el.classList.add('jz-bump');
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
