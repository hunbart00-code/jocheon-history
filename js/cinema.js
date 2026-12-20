// =============================================================
//  시대 전환 연출 — 어두워짐 → 두둥 → 장면 두 장 페이드 → 「제n장 · 시대 이름」
//  장면 그림: img/era/era{n}a.webp, era{n}b.webp (제미나이)
// =============================================================
import { ERAS } from './data-config.js?v=202612202330';
import { imageSrc } from './images.js?v=202612202330';
import { sfx, holdBgm } from './audio.js?v=202612202330';
import { playStory } from './story.js?v=202612202330';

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
// 시대마다 대표 위인 두 명 (픽셀랩 일러스트 img/eraheroes/e{시대}{a|b} · 목소리 img/audio/v{시대}{a|b} · 배경 음악 img/audio/era{시대})
export const ERA_HEROES = [null,
  [{ n: '단군왕검', t: '널리 인간을 이롭게 하라!' }, { n: '주몽', t: '이 활로 새 나라를 열겠다!' }],
  [{ n: '광개토대왕', t: '더 넓은 땅으로, 고구려의 기상을!' }, { n: '선덕여왕', t: '하늘을 살펴 백성을 돌보리라.' }],
  [{ n: '김유신', t: '세 나라를 하나로 잇겠다!' }, { n: '대조영', t: '고구려의 뜻을 이어 발해를 세우노라!' }],
  [{ n: '왕건', t: '갈라진 땅을 다시 하나로!' }, { n: '강감찬', t: '귀주에서 적을 막아 내리라!' }],
  [{ n: '세종대왕', t: '백성이 쉽게 익혀 날마다 쓰게 하라.' }, { n: '이순신', t: '이 바다는 우리가 지킨다!' }],
  [{ n: '정조', t: '백성을 위한 새 성, 화성을 쌓아라!' }, { n: '정약용', t: '배운 것은 백성의 삶에 쓰여야 한다.' }],
  [{ n: '유관순', t: '대한 독립 만세!' }, { n: '김구', t: '나의 소원은 대한의 완전한 자주독립이오.' }],
  [{ n: '우장춘', t: '좋은 씨앗이 나라를 살린다.' }, { n: '장기려', t: '아픈 사람 누구나 치료받게 하겠소.' }],
  [{ n: '최순달', t: '우리 손으로 만든 위성을 우주로!' }, { n: '한별', t: '다음 목표는 달이다!' }],
  [{ n: '다온', t: '은하 저편 친구들에게 우리 역사를 들려주자!' }, { n: '루미', t: '지구의 이야기는 이제 시작이야!' }],
];
const CH = ['', '제1장', '제2장', '제3장', '제4장', '제5장', '제6장', '제7장', '제8장', '제9장', '제10장'];

let running = null;
// 도트 자막: 갈무리 픽셀 글꼴 + 글자마다 차례로 페이드인
const FONT = '11px Galmuri11B';
const loadFont = () => { try { document.fonts?.load(FONT); } catch (e) { } };
const escH = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 낱말은 한 덩어리로 묶어 낱말 가운데서 줄이 바뀌지 않게
const chars = t => { let i = 0; return String(t).split(' ').map(w => `<b class="w">${[...w].map(ch => `<i style="--i:${i++}">${escH(ch)}</i>`).join('')}</b>`).join(' '); };
// 화면 크기에 맞춘 도트 한 칸 크기 (11px 글꼴을 정수배로만 키워야 또렷해요)
const pixUnit = () => Math.max(2, Math.min(6, Math.round(Math.min(innerWidth / 480, innerHeight / 270))));
// 시대 대표 위인 = 위인 아이디 (일러스트 img/chars/{아이디})
export const ERA_HERO_IDS = [null, ['h_dangun', 'h_jumong'], ['h_gwanggaeto', 'h_seondeok'], ['h_kimyusin', 'h_daejoyoung'], ['h_wanggeon', 'h_gangamchan'], ['h_sejong', 'h_yisunsin'], ['h_jeongjo', 'h_jeongyakyong'], ['h_yugwansun', 'h_kimgu'], ['h_ujangchun', 'h_janggiryeo'], ['h_choesundal', 'h_hanbyeol'], ['h_daon', 'h_rumi']];
// v2.5 시대 전환: 장면 두 장(이야기 상자) → 위인 두 명(큰 그림 + 이름표 + 목소리) → 「제n장 · 시대 이름」
export function eraIntro(era, done) {
  if (running) running.end();
  const info = ERA_INTRO[era], E = ERAS[era]; if (!info || !E) { done?.(); return; }
  const FB = [null, ['e_drought', 'e_han'], ['e_sui', 'e_wa'], ['e_tang', 'e_pirate'], ['b_khitan', 'b_mongol'], ['b_imjin', 'e_famine'], ['b_byeongja', 'b_yangyo'], ['e_trade', 'e_debt'], ['e_imf', 'e_smog'], ['e_meteor', 'e_alien'], ['e_signal', 'e_alien']][era] || [];
  const bg = ['a', 'b'].map((k, i) => imageSrc('era', `era${era}${k}`) || imageSrc('events', FB[i]));
  // 배경 음악 · 위인 목소리 (제미나이)
  const bgmSrc = imageSrc('audio', `era${era}`), bgm = bgmSrc ? new Audio(bgmSrc) : null;
  const fadeTo = (a, vol, ms) => { if (!a) return; const v0 = a.volume, t0 = performance.now(); const f = () => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = v0 + (vol - v0) * k; if (k < 1 && !a.paused) requestAnimationFrame(f); }; f(); };
  holdBgm(true); let held = true;
  if (bgm) { bgm.volume = 0; bgm.loop = true; setTimeout(() => bgm.play().then(() => fadeTo(bgm, 0.55, 1500)).catch(() => {}), 200); }
  const stopAudio = () => { if (bgm) { fadeTo(bgm, 0, 600); setTimeout(() => bgm.pause(), 650); } if (held) { held = false; holdBgm(false); } };
  const heroes = (ERA_HEROES[era] || []).map((h, i) => {
    const id = ERA_HERO_IDS[era]?.[i], art = id && imageSrc('chars', id), old = imageSrc('eraheroes', `e${era}${'ab'[i]}`);
    return { ...h, char: art || old, framed: !art, voice: imageSrc('audio', `v${era}${'ab'[i]}`) };
  }).filter(h => h.char);
  const beats = [
    { bg: bg[0], text: info.lines[0], sfx: 'doom' },
    { bg: bg[1] || bg[0], text: info.lines[1] },
    ...heroes.map((h, i) => ({ bg: bg[1] || bg[0], dim: true, char: h.char, framed: h.framed, side: 'r', name: h.n, text: h.t, voice: h.voice, sfx: 'doom1' })),
    { bg: bg[0], dim: true, title: { ch: CH[era], name: E.name, years: info.years }, sfx: 'doom1', dur: 3600 },
  ];
  const ctl = playStory({ beats, onDone: () => { stopAudio(); running = null; done?.(); },
    onBeat: b => { if (!bgm) return; if (b.voice) fadeTo(bgm, 0.2, 300); else fadeTo(bgm, 0.55, 600); } });
  running = { end: () => { stopAudio(); ctl.end(); } };
}
// 다음 시대 장면을 미리 받아 두기 (시대 돌파 도전을 시작할 때)
export function preloadEra(era) { loadFont(); for (const k of ['a', 'b']) { for (const u of [imageSrc('era', `era${era}${k}`), imageSrc('chars', ERA_HERO_IDS[era]?.['ab'.indexOf(k)])]) if (u) new Image().src = u; } for (const id of [`era${era}`, `v${era}a`, `v${era}b`]) { const u = imageSrc('audio', id); if (u) { const a = new Audio(); a.preload = 'auto'; a.src = u; } } }
