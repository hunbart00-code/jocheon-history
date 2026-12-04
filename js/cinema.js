// =============================================================
//  시대 전환 연출 — 어두워짐 → 두둥 → 장면 두 장 페이드 → 「제n장 · 시대 이름」
//  장면 그림: img/era/era{n}a.webp, era{n}b.webp (제미나이)
// =============================================================
import { ERAS } from './data-config.js?v=202612040927';
import { imageSrc } from './images.js?v=202612040927';
import { sfx } from './audio.js?v=202612040927';

export const ERA_INTRO = [null,
  { years: '선사 시대 ~ 기원전 108년', lines: ['강가에 움집을 짓고 돌을 갈아 쓰던 사람들', '단군왕검, 아사달에 나라를 세우다'] },
  { years: '기원전 57년 ~ 676년', lines: ['북쪽의 고구려, 한강의 백제, 동쪽의 신라', '세 나라가 한반도를 두고 겨루다'] },
  { years: '676년 ~ 935년', lines: ['신라, 삼국을 하나로 잇다', '북쪽에는 고구려를 이은 해동성국 발해'] },
  { years: '918년 ~ 1392년', lines: ['왕건이 다시 하나로 묶은 나라, 고려', '푸른 청자와 팔만대장경의 시대'] },
  { years: '1392년 ~ 1592년', lines: ['이성계, 한양에 새 도읍을 세우다', '세종, 백성을 위해 훈민정음을 만들다'] },
  { years: '1592년 ~ 1876년', lines: ['전쟁의 상처를 딛고 다시 일어선 조선', '장터가 북적이고 실학이 꽃피다'] },
  { years: '1876년 ~ 1948년', lines: ['낯선 배들이 바다 건너 문을 두드리다', '나라를 되찾기 위한 긴 싸움, 그리고 광복'] },
  { years: '1948년 ~ 오늘', lines: ['폐허 위에 다시 세운 대한민국', '반도체와 한류, 세계로 뻗어 가다'] },
  { years: '가까운 미래', lines: ['우리 로켓이 하늘을 가르고 우주로', '달 위에 세운 첫 기지'] },
  { years: '먼 미래', lines: ['은하 저편에서 낯선 신호가 도착하다', '이제 지구의 역사를 우주에 보여 줄 차례'] },
];
const CH = ['', '제1장', '제2장', '제3장', '제4장', '제5장', '제6장', '제7장', '제8장', '제9장', '제10장'];

let running = null;
export function eraIntro(era, done) {
  if (running) running.end();
  const info = ERA_INTRO[era], E = ERAS[era]; if (!info || !E) { done?.(); return; }
  const FB = [null, ['e_drought', 'e_han'], ['e_sui', 'e_wa'], ['e_tang', 'e_pirate'], ['b_khitan', 'b_mongol'], ['b_imjin', 'e_famine'], ['b_byeongja', 'b_yangyo'], ['e_trade', 'e_debt'], ['e_imf', 'e_smog'], ['e_meteor', 'e_alien'], ['e_signal', 'e_alien']][era] || [];
  const slides = ['a', 'b'].map((k, i) => ({ src: imageSrc('era', `era${era}${k}`) || imageSrc('events', FB[i]), line: info.lines[i] }));
  const vid = imageSrc('era', `era${era}v`);   // 제미나이 영상이 있으면 영상으로
  const root = document.createElement('div'); root.className = 'cinema'; root.id = 'cinema';
  root.innerHTML = `<div class="cin-bar top"></div><div class="cin-bar bot"></div>
    ${vid ? `<video class="cin-video" src="${vid}" playsinline preload="auto"></video>` : ''}
    ${slides.map((s, i) => `<div class="cin-slide${s.src ? '' : ' empty'} ${i % 2 ? 'pan-l' : 'pan-r'}" data-i="${i}"${s.src ? ` style="background-image:url('${s.src}')"` : ''}></div>`).join('')}
    <div class="cin-line" id="cinLine"></div>
    <div class="cin-title" id="cinTitle"><small>${CH[era]}</small><h1>${E.name}</h1><span>${info.years}</span></div>
    <button class="cin-skip" id="cinSkip" aria-label="건너뛰기">▶▶</button>`;
  document.body.appendChild(root);
  const timers = [], at = (ms, f) => timers.push(setTimeout(f, ms));
  const sl = [...root.querySelectorAll('.cin-slide')], line = root.querySelector('#cinLine'), title = root.querySelector('#cinTitle');
  const show = i => {
    sl.forEach((el, k) => el.classList.toggle('on', k === i));
    line.classList.remove('on'); setTimeout(() => { line.textContent = slides[i].line; line.classList.add('on'); }, 500);
  };
  let ended = false;
  const end = () => {
    if (ended) return; ended = true; timers.forEach(clearTimeout); running = null;
    root.classList.add('out'); setTimeout(() => root.remove(), 700); done?.();
  };
  running = { end };
  requestAnimationFrame(() => root.classList.add('in'));
  if (vid) {
    const v = root.querySelector('video');
    const title1 = () => { if (!ended && !title.classList.contains('on')) { sfx('doom1'); title.classList.add('on'); } };
    v.addEventListener('timeupdate', () => { if (v.duration && v.currentTime > v.duration - 2.6) title1(); });
    v.addEventListener('ended', () => { at(1400, () => title.classList.add('off')); at(2100, end); });
    v.addEventListener('error', () => { title1(); at(3500, end); });
    at(300, () => { v.classList.add('on'); v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); });
    at(20000, end);
    root.querySelector('#cinSkip').onclick = e => { e.stopPropagation(); end(); };
    root.onclick = () => end();
    return;
  }
  at(350, () => sfx('doom'));
  at(900, () => show(0));
  at(4600, () => show(1));
  at(8300, () => { sl.forEach(el => el.classList.remove('on')); line.classList.remove('on'); });
  at(8900, () => { sfx('doom1'); title.classList.add('on'); });
  at(12400, () => title.classList.add('off'));
  at(13200, end);
  root.querySelector('#cinSkip').onclick = e => { e.stopPropagation(); end(); };
  // 화면을 누르면 다음 장면으로
  let step = 0;
  root.onclick = () => {
    step++;
    if (step === 1 && !title.classList.contains('on')) { timers.forEach(clearTimeout); timers.length = 0; show(1); at(2600, () => { sl.forEach(el => el.classList.remove('on')); line.classList.remove('on'); }); at(3100, () => { sfx('doom1'); title.classList.add('on'); }); at(6000, () => title.classList.add('off')); at(6700, end); }
    else if (step === 2 && !title.classList.contains('on')) { timers.forEach(clearTimeout); timers.length = 0; sl.forEach(el => el.classList.remove('on')); line.classList.remove('on'); at(300, () => { sfx('doom1'); title.classList.add('on'); }); at(3000, () => title.classList.add('off')); at(3700, end); }
    else end();
  };
}
// 다음 시대 장면을 미리 받아 두기 (시대 돌파 도전을 시작할 때)
export function preloadEra(era) { for (const k of ['a', 'b']) { const u = imageSrc('era', `era${era}${k}`); if (u) new Image().src = u; } }
