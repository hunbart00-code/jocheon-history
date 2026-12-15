// =============================================================
//  효과음 & 배경음 (WebAudio로 직접 합성 + v2.4.1 제미나이 효과음 파일)
// =============================================================
import { imageSrc } from './images.js?v=202612152310';
let ctx = null, master = null, bgmTimer = null, bgmOn = false, sfxOn = true, bgmHold = 0;

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); }
    catch (e) { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
function tone(freq, t0, dur, type = 'square', vol = 0.12, slide = 0) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime + t0);
  if (slide) o.frequency.linearRampToValueAtTime(freq + slide, c.currentTime + t0 + dur);
  g.gain.setValueAtTime(0, c.currentTime + t0);
  g.gain.linearRampToValueAtTime(vol, c.currentTime + t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
  o.connect(g); g.connect(master); o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + 0.02);
}
// 두둥 — 시대 전환 북소리 (낮은 사인파 + 잡음 한 번)
function thump(t0, f, vol) {
  const c = ac(); if (!c) return;
  tone(f, t0, 1.1, 'sine', vol, -f * 0.45); tone(f * 2, t0, 0.35, 'triangle', vol * 0.35, -f);
  const n = c.createBuffer(1, c.sampleRate * 0.25, c.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  const s = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 380; s.buffer = n; g.gain.value = vol * 0.9;
  s.connect(lp); lp.connect(g); g.connect(master); s.start(c.currentTime + t0);
}
// v2.3.8 손맛 효과음: 잡음(noise)을 걸러서 타격·폭발·칼 부딪힘·바람 소리를 만들어요
let NB = null;
function noise(t0, dur, vol, type = 'lowpass', f0 = 1200, f1 = 0, q = 0.8) {
  const c = ac(); if (!c) return;
  if (!NB) { NB = c.createBuffer(1, c.sampleRate * 1.2, c.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter(), t = c.currentTime + t0;
  s.buffer = NB; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
const JUICE = {
  hit: () => { noise(0, 0.09, 0.32, 'bandpass', 1800, 600, 1.2); tone(140, 0, 0.08, 'square', 0.06, -60); },
  hit2: () => { noise(0, 0.14, 0.45, 'lowpass', 2600, 300); tone(90, 0, 0.16, 'sine', 0.22, -40); },
  clash: () => { tone(2100, 0, 0.12, 'triangle', 0.05, -300); tone(3150, 0.01, 0.1, 'square', 0.025, -500); noise(0, 0.06, 0.2, 'highpass', 3000); },
  whoosh: () => noise(0, 0.22, 0.16, 'bandpass', 600, 2600, 2),
  boom: () => { noise(0, 0.6, 0.55, 'lowpass', 900, 60); tone(70, 0, 0.5, 'sine', 0.35, -45); },
  bigboom: () => { noise(0, 1.0, 0.7, 'lowpass', 1400, 50); tone(55, 0, 0.9, 'sine', 0.45, -30); tone(110, 0.02, 0.4, 'sawtooth', 0.08, -70); },
  horn: () => { tone(196, 0, 0.7, 'sawtooth', 0.07, 8); tone(294, 0.05, 0.65, 'sawtooth', 0.05, 6); tone(98, 0, 0.75, 'triangle', 0.1); },
  drum: () => { thump(0, 80, 0.35); thump(0.18, 80, 0.3); thump(0.36, 70, 0.45); },
  kaching: () => { tone(1568, 0, 0.07, 'square', 0.06); tone(2093, 0.06, 0.2, 'square', 0.06); noise(0.02, 0.12, 0.12, 'highpass', 5000); },
  coins: () => { for (let i = 0; i < 5; i++) tone(1300 + Math.random() * 900, i * 0.045, 0.07, 'square', 0.035); },
  pop: () => { tone(520, 0, 0.06, 'sine', 0.14, 380); noise(0, 0.05, 0.12, 'bandpass', 2400); },
  splash: () => noise(0, 0.5, 0.25, 'bandpass', 900, 300, 0.7),
  waves: () => { noise(0, 1.1, 0.12, 'lowpass', 500, 1400); noise(0.5, 0.9, 0.08, 'lowpass', 1200, 400); },
  cheer: () => { for (let i = 0; i < 4; i++) noise(i * 0.05, 0.7, 0.07, 'bandpass', 900 + i * 400, 1600 + i * 300, 3); },
  slam: () => { tone(60, 0, 0.25, 'sine', 0.4, -25); noise(0, 0.18, 0.4, 'lowpass', 700, 120); },
  spark: () => { tone(2600, 0, 0.05, 'square', 0.04, 800); tone(3300, 0.05, 0.08, 'square', 0.03, 900); },
  clashbig: () => { tone(1800, 0, 0.4, 'triangle', 0.06, -200); noise(0, 0.12, 0.3, 'highpass', 2500); },
  arrow: () => noise(0, 0.16, 0.1, 'bandpass', 900, 3000, 2),
  cannon: () => { noise(0, 0.5, 0.5, 'lowpass', 1200, 80); tone(80, 0, 0.4, 'sine', 0.3, -50); },
  coin1: () => { tone(988, 0, 0.08, 'square', 0.08); tone(1319, 0.07, 0.18, 'square', 0.08); },
  chime: () => { tone(1568, 0, 0.3, 'triangle', 0.08); tone(2349, 0.02, 0.4, 'sine', 0.05); },
  laser: () => { tone(1800, 0, 0.14, 'sawtooth', 0.05, -1400); tone(900, 0, 0.12, 'square', 0.03, -600); },
  zap: () => { tone(2400, 0, 0.08, 'square', 0.04, -1800); noise(0, 0.08, 0.12, 'highpass', 4000); },
  plasma: () => { tone(300, 0, 0.3, 'sawtooth', 0.08, -220); noise(0, 0.3, 0.3, 'lowpass', 2000, 200); },
  roar: () => { for (let i = 0; i < 4; i++) noise(i * 0.05, 1.2, 0.08, 'bandpass', 500 + i * 300, 900 + i * 200, 2); },
};
// 같은 소리가 한꺼번에 너무 많이 나지 않게 (전투 중 수십 번 맞을 때)
const lastAt = {}, GAP = { laser: 0.06, plasma: 0.09, zap: 0.06, chime: 0.1, coin1: 0.04, hit: 0.05, hit2: 0.07, clash: 0.07, whoosh: 0.05, arrow: 0.06, cannon: 0.08, boom: 0.09, pop: 0.04, coins: 0.08, kaching: 0.06, spark: 0.05 };
const SFX = {
  doom: () => { thump(0, 72, 0.55); thump(0.42, 58, 0.7); },
  doom1: () => thump(0, 64, 0.6),
  click: () => tone(660, 0, 0.06, 'square', 0.05),
  coin: () => { tone(988, 0, 0.08, 'square', 0.08); tone(1319, 0.07, 0.18, 'square', 0.08); },
  correct: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.06, 0.16, 'square', 0.07)); },
  wrong: () => { tone(220, 0, 0.25, 'sawtooth', 0.08, -80); tone(165, 0.12, 0.3, 'sawtooth', 0.06, -40); },
  build: () => { tone(330, 0, 0.08, 'triangle', 0.15); tone(262, 0.09, 0.08, 'triangle', 0.15); tone(392, 0.2, 0.2, 'square', 0.07); },
  levelup: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.22, 'square', 0.07)); },
  fever: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.05, 0.12, 'square', 0.06)); },
  gacha: () => { for (let i = 0; i < 8; i++) tone(400 + i * 90, i * 0.06, 0.07, 'square', 0.05); },
  rare: () => { [659, 831, 988, 1319, 1661].forEach((f, i) => tone(f, i * 0.08, 0.3, 'triangle', 0.12)); },
  fanfare: () => { [[523, 0], [523, 0.15], [523, 0.3], [659, 0.45], [784, 0.75], [659, 1.0], [784, 1.15], [1047, 1.35]].forEach(([f, t]) => tone(f, t, 0.3, 'square', 0.08)); },
  alarm: () => { tone(880, 0, 0.12, 'square', 0.07); tone(660, 0.15, 0.12, 'square', 0.07); tone(880, 0.3, 0.12, 'square', 0.07); },
  tick: () => tone(1200, 0, 0.03, 'square', 0.03),
};
// v2.4.1 제미나이로 만든 효과음 파일 (img/audio/sfx_{이름}.mp3)
//  같은 이름에 여러 개가 있으면 번갈아 쓰고, 소리 높이를 살짝씩 바꿔 매번 다르게 들려요
//  파일을 아직 못 받았거나 없으면 위의 합성음이 그대로 나와요
const SAMPLE = {
  clash: [['clash1', 'clash2', 'clash3', 'clash4'], 0.55], clashbig: [['clashbig'], 0.7],
  hit: [['hitA', 'hitB', 'hitC'], 0.45], hit2: [['thud', 'blast1', 'blast2'], 0.6],
  whoosh: [['swish1', 'swish2', 'swish3', 'swish4'], 0.4], arrow: [['swish1', 'swish2', 'swish3', 'swish4'], 0.3],
  cannon: [['cannon1', 'cannon2', 'cannon3'], 0.55], boom: [['boom3', 'cannon1', 'cannon2'], 0.6],
  bigboom: [['bigboom1', 'bigboom2', 'impact'], 0.8], slam: [['thud', 'impact'], 0.6],
  coin1: [['coin1', 'coin2', 'coin3', 'coin4'], 0.5], chime: [['chime1', 'chime2', 'chime3'], 0.42],
  coins: [['jingle', 'coin2', 'coin3'], 0.42], kaching: [['chime1', 'chime2', 'chime3'], 0.55],
  drum: [['wdrum'], 0.75], roar: [['wroar'], 0.55], cheer: [['wcheer'], 0.6],
  laser: [['laser1', 'laser2', 'laser3'], 0.32], plasma: [['plasma1', 'plasma2'], 0.5], zap: [['zap1', 'zap2'], 0.4],
};
const sbuf = {}; let sLoading = false;
export function preloadSfx() {
  const c = ac(); if (!c || sLoading) return; sLoading = true;
  const files = [...new Set(Object.values(SAMPLE).flatMap(v => v[0]).concat(EXTRA))];
  for (const f of files) {
    const src = imageSrc('audio', 'sfx_' + f); if (!src) continue;
    fetch(src).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && new Promise((res, rej) => c.decodeAudioData(b, res, rej))).then(buf => { if (buf) sbuf[f] = buf; }).catch(() => {});
  }
}
const EXTRA = [];
export const sfxLoaded = () => Object.keys(sbuf).length;
function playSample(name) {
  const S = SAMPLE[name]; if (!S) return false;
  const ok = S[0].filter(f => sbuf[f]); if (!ok.length) return false;
  const c = ac(); if (!c) return false;
  const f = ok[Math.floor(Math.random() * ok.length)], s = c.createBufferSource(), g = c.createGain();
  s.buffer = sbuf[f]; s.playbackRate.value = (S[2] || 1) * (0.92 + Math.random() * 0.16);
  g.gain.value = S[1] * (0.85 + Math.random() * 0.3); s.connect(g); g.connect(master); s.start();
  return true;
}
export function sfx(name) {
  if (!sfxOn) return;
  try {
    if (SAMPLE[name]) {
      const c = ac(); if (!c) return; const t = c.currentTime;
      if (t - (lastAt[name] || -1) < (GAP[name] || 0.03)) return;
      if (playSample(name)) { lastAt[name] = t; return; }
    }
    if (JUICE[name]) { const c = ac(); if (!c) return; const t = c.currentTime; if (t - (lastAt[name] || -1) < (GAP[name] || 0.03)) return; lastAt[name] = t; JUICE[name](); return; }
    SFX[name]?.();
  } catch (e) { /* 무시 */ }
}
export function setSfx(on) { sfxOn = on; }

// 국악 느낌의 5음계 배경음 (가야금 뜯는 소리 흉내)
const PENTA = [293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
const SONG = [0, 2, 3, 4, 3, 2, 0, -1, 1, 2, 4, 5, 4, 2, 1, -1, 3, 4, 5, 6, 5, 4, 2, -1, 2, 1, 0, 1, 2, 0, -1, -1];
function pluck(freq, t0) { tone(freq, t0, 0.9, 'triangle', 0.06); tone(freq * 2, t0, 0.25, 'sine', 0.015); }
export function setBgm(on) {
  bgmOn = on;
  if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  if (!on || !ac()) return;
  let step = 0;
  bgmTimer = setInterval(() => {
    if (!bgmOn || bgmHold > 0) return;
    const n = SONG[step % SONG.length];
    if (n >= 0) pluck(PENTA[n], 0);
    if (step % 4 === 0) tone(PENTA[0] / 2, 0, 0.6, 'sine', 0.05);
    step++;
  }, 380);
}
export function unlockAudio() { ac(); preloadSfx(); }
// 음악 파일(제미나이)을 트는 동안 합성 배경음은 잠깐 쉬어요
export function holdBgm(on) { bgmHold = Math.max(0, bgmHold + (on ? 1 : -1)); }
export const soundOn = () => sfxOn;
// 음악 파일 한 곡: 부드럽게 켜고 끄기, 소리 줄이기
export function music(src, vol = 0.5) {
  if (!src) return { play() { }, stop() { }, to() { } };
  const a = new Audio(src); a.loop = true; a.volume = 0; let want = vol, raf = 0, held = false;
  const to = (v, ms = 600) => { cancelAnimationFrame(raf); const v0 = a.volume, t0 = performance.now(); want = v; const f = () => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = Math.max(0, Math.min(1, v0 + (v - v0) * k)); if (k < 1) raf = requestAnimationFrame(f); else if (v === 0) a.pause(); }; f(); };
  return {
    play() { if (!held) { held = true; holdBgm(true); } a.play().then(() => to(want || vol, 1200)).catch(() => { }); },
    stop(ms = 500) { if (held) { held = false; holdBgm(false); } to(0, ms); },
    to(v, ms) { want = v; if (a.paused && v > 0) a.play().catch(() => { }); to(v, ms); },
  };
}

// v2.7 외전: 악기 한 음 (편경 돌 · 금관 · 북) — 효과음이 꺼져 있으면 소리 없음
export function note(freq, kind = 'stone', vol = 1) {
  if (!sfxOn) return; const c = ac(); if (!c) return;
  if (kind === 'stone') {   // 맑고 길게 울리는 돌 소리: 바탕음 + 어긋난 배음
    tone(freq, 0, 1.6, 'sine', 0.16 * vol); tone(freq * 2.76, 0, 0.5, 'sine', 0.05 * vol); tone(freq * 5.4, 0, 0.18, 'sine', 0.025 * vol);
    noise(0, 0.03, 0.08 * vol, 'highpass', 3000);
  } else if (kind === 'drum') {
    tone(110, 0, 0.18, 'sine', 0.3 * vol, -50); noise(0, 0.12, 0.3 * vol, 'bandpass', 1800, 700, 0.9);
  } else if (kind === 'reed') {
    tone(freq, 0, 0.28, 'triangle', 0.12 * vol); tone(freq * 3, 0, 0.2, 'sine', 0.025 * vol);
  } else {                  // 금관 (트럼펫·튜바)
    tone(freq, 0, 0.3, 'sawtooth', 0.06 * vol); tone(freq * 2, 0.01, 0.24, 'square', 0.025 * vol); tone(freq / 2, 0, 0.3, 'triangle', 0.05 * vol);
  }
}
