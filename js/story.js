// =============================================================
//  v2.5 컷신 — 화면 가득 장면 그림 + 금테 대화창 + 크게 선 인물
//   playStory({ beats, onDone, skip, tag })
//   beat = { bg, text, name, char, side:'r'|'l', voice, sfx, title:{ch,name,years}, button:{label,cls}, dim, wait }
//   · 글자는 한 자씩 나와요 · 누르면 바로 다 보이고, 한 번 더 누르면 다음 장면
//   · button 이 있는 장면은 버튼을 눌러야 넘어가요
// =============================================================
import { sfx } from './audio.js?v=202612152310';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let current = null;

export function storyRunning() { return !!current; }
export function endStory() { current?.end(); }

export function playStory({ beats, onDone, skip = false, tag = null, onBeat = null }) {   // v2.6: 컷신 건너뛰기 없음
  current?.end(true);
  const root = document.createElement('div'); root.className = 'story'; root.id = 'story';
  root.innerHTML = `<div class="st-bgs"></div><div class="st-shade"></div><div class="st-chars"></div>
    ${tag ? `<div class="st-tag">${tag}</div>` : ''}
    <div class="st-title hidden"><small></small><h1></h1><span></span></div>
    <div class="st-box hidden"><span class="st-name hidden"></span><i class="st-q l">“</i><p class="st-text"></p><i class="st-q r">”</i><b class="st-next">▼</b><div class="st-acts"></div></div>
    ${skip ? '<button class="st-skip" type="button">건너뛰기 ▶▶</button>' : ''}`;
  document.body.appendChild(root);
  const $ = s => root.querySelector(s);
  const bgs = $('.st-bgs'), chars = $('.st-chars'), box = $('.st-box'), txt = $('.st-text'), nm = $('.st-name'), acts = $('.st-acts'), title = $('.st-title');
  let i = -1, typing = null, auto = null, ended = false, curBg = null, curChar = null;
  const timers = new Set(), at = (ms, f) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); return t; };
  const clearAll = () => { timers.forEach(clearTimeout); timers.clear(); if (typing) { clearInterval(typing); typing = null; } };
  const setBg = (src, dim) => {
    root.classList.toggle('dim', !!dim);
    if (!src || src === curBg) return; curBg = src;
    const d = document.createElement('div'); d.className = 'st-bg ' + (bgs.children.length % 2 ? 'pan-l' : 'pan-r'); d.style.backgroundImage = `url("${src}")`;
    bgs.appendChild(d); requestAnimationFrame(() => d.classList.add('on'));
    [...bgs.children].slice(0, -1).forEach(o => { o.classList.remove('on'); setTimeout(() => o.remove(), 1200); });
  };
  const setChar = (b) => {
    const key = b.char ? b.char + '|' + (b.side || 'r') : null;
    if (key === curChar) return; curChar = key;
    [...chars.children].forEach(o => { o.classList.remove('on'); setTimeout(() => o.remove(), 500); });
    if (!b.char) { root.classList.remove('has-char', 'char-l'); return; }
    const im = document.createElement('img'); im.className = `st-char ${b.side === 'l' ? 'l' : 'r'}${b.px ? ' px' : ''}${b.framed ? ' framed' : ''}`; im.src = b.char; im.alt = '';
    chars.appendChild(im); requestAnimationFrame(() => requestAnimationFrame(() => im.classList.add('on')));
    root.classList.add('has-char'); root.classList.toggle('char-l', b.side === 'l');
  };
  // 글자 한 자씩 (자리는 미리 잡아 두어 줄이 흔들리지 않아요)
  const type = (text, done) => {
    const chs = [...String(text)];
    txt.innerHTML = chs.map(c => c === '\n' ? '<br>' : `<i>${esc(c)}</i>`).join('');
    const els = [...txt.querySelectorAll('i')]; let k = 0;
    box.classList.remove('done');
    typing = setInterval(() => {
      for (let n = 0; n < 2 && k < els.length; n++) els[k++].classList.add('on');
      if (k >= els.length) { clearInterval(typing); typing = null; box.classList.add('done'); done?.(); }
    }, 34);
  };
  const finishType = () => { if (!typing) return false; clearInterval(typing); typing = null; txt.querySelectorAll('i').forEach(e => e.classList.add('on')); box.classList.add('done'); return true; };
  const voiceLen = b => { const v = b._audio; const d = v?.duration; return Number.isFinite(d) && d > 0 ? d * 1000 : 0; };
  const show = (n) => {
    clearAll(); i = n; const b = beats[i];
    if (!b) { end(); return; }
    onBeat?.(b, i);
    setBg(b.bg, b.dim); setChar(b);
    if (b.sfx) sfx(b.sfx);
    if (b.title) {
      box.classList.add('hidden'); title.classList.remove('hidden', 'off');
      title.querySelector('small').textContent = b.title.ch || ''; title.querySelector('h1').textContent = b.title.name || ''; title.querySelector('span').textContent = b.title.years || '';
      void title.offsetWidth; title.classList.add('on');
      at(b.dur || 3400, () => { title.classList.add('off'); at(600, () => { title.classList.remove('on', 'off'); title.classList.add('hidden'); show(i + 1); }); });
      return;
    }
    title.classList.add('hidden');
    box.classList.remove('hidden'); box.classList.toggle('narr', !b.name);
    nm.classList.toggle('hidden', !b.name); nm.textContent = b.name || '';
    acts.innerHTML = b.button ? `<button class="btn ${b.button.cls || 'gold'} st-go" id="cutGo" type="button">${b.button.label}</button>` : '';
    box.classList.toggle('has-btn', !!b.button);
    if (b.button) acts.querySelector('button').onclick = e => { e.stopPropagation(); sfx('click'); end(); };
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    if (b.voice) { try { b._audio = b._audio || new Audio(b.voice); b._audio.currentTime = 0; b._audio.play().catch(() => {}); } catch (e) { } }
    type(b.text || '', () => {
      if (b.button || b.wait) return;
      const base = Math.max(2200, [...String(b.text || '')].length * 70);
      auto = at(Math.max(base, voiceLen(b) + 800), () => show(i + 1));
    });
  };
  const next = () => {
    if (ended) return;
    const b = beats[i];
    if (b?.title) { clearAll(); title.classList.remove('on'); title.classList.add('hidden'); show(i + 1); return; }
    if (finishType()) { if (!b?.button && !b?.wait) { const t = Math.max(1600, voiceLen(b) - (b?._audio?.currentTime || 0) * 1000 + 400); auto = at(t, () => show(i + 1)); } return; }
    if (b?.button) return;
    b?._audio?.pause(); show(i + 1);
  };
  const end = (silent) => {
    if (ended) return; ended = true; clearAll(); current = null;
    beats.forEach(b => b._audio?.pause());
    root.classList.add('out'); setTimeout(() => root.remove(), 600);
    if (!silent) onDone?.();
  };
  root.addEventListener('click', e => { if (e.target.closest('.st-skip')) { e.stopPropagation(); sfx('click'); end(); return; } if (e.target.closest('.st-acts')) return; next(); });
  current = { end, next };
  requestAnimationFrame(() => root.classList.add('in'));
  at(250, () => show(0));
  return current;
}
