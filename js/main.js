// =============================================================
//  히스토리 빌더 — 시작점: 게임 루프, 입력(클릭·드래그·확대), 배치 모드
// =============================================================
import * as GM from './game.js?v=202612202100';
import { G } from './game.js?v=202612202100';
import * as UI from './ui.js?v=202612202100';
import { ctx } from './ui.js?v=202612202100';
import { Renderer } from './render.js?v=202612202100';
import * as S from './sprites.js?v=202612202100';
import * as E from './economy.js?v=202612202100';
import { B, D } from './data-buildings.js?v=202612202100';
import { sfx, setBgm, setSfx, unlockAudio } from './audio.js?v=202612202100';
import { sync } from './sync.js?v=202612202100';
import { preloadImages, uiImages } from './images.js?v=202612202100';
import { initSocial } from './social.js?v=202612202100';
import { eraIntro } from './cinema.js?v=202612202100';
import { TEACHER_MODE, TEACHER_CLASS, TEACHER_NO, VERSION } from './mode.js?v=202612202100';
import * as Title from './title.js?v=202612202100';
import * as FS from './fullscreen.js?v=202612202100';
import { startRoom } from './room.js?v=202612202100';
import { openField } from './field.js?v=202612202100';
import { openSide } from './side.js?v=202612202100';

const $ = id => document.getElementById(id);
const cv = $('world');
const R = new Renderer(cv);
ctx.renderer = R;
UI.initIcons();
initSocial();

let coinImg = S.iconCanvas('coin', 32), warnImg = S.iconCanvas('warn', 32);
let placing = null;

// ---------- 배치 모드 ----------
ctx.startPlace = (p) => {
  placing = p; UI.closePanel();
  R.mode = p.kind === 'move' ? 'move' : 'place';
  if (p.kind === 'move') R.selected = G.s.buildings.find(b => b.uid === p.uid);
  const spr = p.kind === 'wonder' ? S.wonderSprite(0) : (D[p.type] ? S.decorSprite(p.type) : S.buildingSprite(p.type, p.kind === 'move' ? lvTier(R.selected?.lv || 1) : 0));
  R.ghost = { spr, size: p.kind === 'wonder' ? 2 : 1, ok: false };
  const name = p.kind === 'wonder' ? '대역사 부지(2×2)' : (B[p.type] || D[p.type]).name;
  $('placeTxt').textContent = p.kind === 'move' ? `${name}을(를) 옮길 칸을 눌러요 (다른 건물을 누르면 자리 바꾸기)` : `${name}을(를) 지을 빈 칸을 눌러요`;
  $('placeBar').classList.remove('hidden');
};
const lvTier = lv => lv >= 10 ? 2 : lv >= 5 ? 1 : 0;
ctx.endPlace = () => { placing = null; R.mode = null; R.ghost = null; R.selected = null; R.hover = null; $('placeBar').classList.add('hidden'); };
$('placeCancel').onclick = () => { sfx('click'); ctx.endPlace(); };

ctx.doBuild = (type, x, y) => {
  const r = GM.build(type, x, y);
  if (r.ok) {
    sfx('build'); R.addFx({ kind: 'dust', i: x, j: y, life: 0.7 });
    UI.toast(r.msg, 'good', 'hammer');
    const syn = G.syn.byUid.get(r.b.uid); if (syn?.length) { setTimeout(() => { sfx('rare'); UI.toast(`시너지 발동! ${syn.map(s => s.name).join(', ')}`, 'good', 'star'); }, 400); }
  } else { sfx('wrong'); UI.toast(r.msg, 'bad'); }
  return r;
};
function placeAt(tile) {
  const p = placing; if (!p) return;
  if (p.kind === 'build') {
    if (!GM.canPlace(tile.x, tile.y)) { sfx('wrong'); UI.toast('여기에는 지을 수 없어요.', 'bad'); return; }
    const r = ctx.doBuild(p.type, tile.x, tile.y);
    // 같은 건물을 연달아 지을 수 있으면 배치 모드 유지
    if (r.ok && GM.buildCheck(p.type).ok && D[p.type]) return;
    ctx.endPlace();
  } else if (p.kind === 'move') {
    const r = GM.moveBuilding(p.uid, tile.x, tile.y);
    if (r.ok) { sfx('build'); R.addFx({ kind: 'dust', i: tile.x, j: tile.y, life: 0.6 }); const syn = G.syn.byUid.get(p.uid); if (syn?.length) UI.toast(`시너지! ${syn.map(s => s.name).join(', ')}`, 'good', 'star'); }
    else { sfx('wrong'); UI.toast(r.msg, 'bad'); return; }
    ctx.endPlace();
  } else if (p.kind === 'wonder') {
    const r = GM.placeWonder(tile.x, tile.y);
    if (r.ok) { sfx('fanfare'); UI.toast(r.msg, 'good', 'museum'); ctx.endPlace(); UI.openWonder(); }
    else { sfx('wrong'); UI.toast(r.msg, 'bad'); }
  }
}
function updateGhost(tile) {
  if (!placing || !tile) return;
  R.hover = tile;
  if (placing.kind === 'wonder') { let ok = true; for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) if (!GM.canPlace(tile.x + dx, tile.y + dy)) ok = false; R.ghost.ok = ok; }
  else if (placing.kind === 'move') R.ghost.ok = E.isActiveTile(G.s, tile.x, tile.y) && !(E.occupancy(G.s).get(tile.x + ',' + tile.y)?.uid === 'wonder');
  else R.ghost.ok = GM.canPlace(tile.x, tile.y);
}

// ---------- 엽전 거두기 ----------
ctx.collect = () => {
  const pts = R.coinBoxes.map(c => ({ x: c.x, y: c.y }));
  const r = GM.collect();
  if (!r.ok) { UI.toast(r.msg); return; }
  sfx('coin');
  if (!pts.length) { const b = $('btnGold').getBoundingClientRect(); pts.push({ x: b.left + b.width / 2, y: b.bottom + 40 }); }
  UI.flyCoins(pts);
  const b = $('btnGold').getBoundingClientRect(); UI.floater('+' + E.fmt(r.amt), b.left + b.width / 2 - 20, b.bottom);
  UI.refreshPanel();
};

// ---------- 입력 ----------
let down = null, dragging = false;
// 두 손가락으로 벌리고 오므려 확대·축소 (휴대폰)
const touches = new Map(); let pinch = null;
const gap2 = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
cv.addEventListener('pointerdown', e => {
  unlockAudio(); if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) { pinch = { d: gap2() }; down = null; dragging = false; cv.classList.remove('dragging'); return; }
  if (touches.size > 2) return;
  down = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, id: e.pointerId }; dragging = false;
});
const endTouch = e => { touches.delete(e.pointerId); if (touches.size < 2 && pinch) { pinch.done = true; } if (!touches.size) setTimeout(() => { if (!touches.size) pinch = null; }, 0); };
cv.addEventListener('pointermove', e => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && !pinch.done && touches.size === 2) {
    const d = gap2(), k = d / pinch.d;
    if (k > 1.22) { R.zoom(1, G.s); pinch.d = d; } else if (k < 0.82) { R.zoom(-1, G.s); pinch.d = d; }
    return;
  }
  if (pinch) return;
  if (down && down.id === e.pointerId) {
    const dx = e.clientX - down.px, dy = e.clientY - down.py;
    if (!dragging && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) { dragging = true; cv.classList.add('dragging'); cv.setPointerCapture(e.pointerId); }
    if (dragging) { R.pan(dx, dy); down.px = e.clientX; down.py = e.clientY; }
  }
  if (placing) updateGhost(R.tileAt(e.clientX, e.clientY));
});
cv.addEventListener('pointerup', e => {
  const pinched = !!pinch; endTouch(e);
  const was = dragging; dragging = false; cv.classList.remove('dragging'); down = null;
  if (was || pinched || !G.s) return;
  const hit = R.pick(G.s, e.clientX, e.clientY);
  if (placing) { const t = R.tileAt(e.clientX, e.clientY); updateGhost(t); placeAt(t); return; }
  if (hit.coin) { ctx.collect(); return; }
  if (hit.crisis) { sfx('alarm'); UI.runCrisis(); return; }
  if (hit.building) {
    sfx('click');
    if (hit.building.uid === 'wonder') { UI.openWonder(); return; }
    UI.openBuildingPanel(hit.building); return;
  }
  if (hit.tile && E.isActiveTile(G.s, hit.tile.x, hit.tile.y)) {
    sfx('click'); UI.closePanel(); ctx.pendingTile = hit.tile; R.selected = { x: hit.tile.x, y: hit.tile.y };
    UI.openShop('b');
  } else UI.closePanel();
});
window.addEventListener('pointerup', e => touches.delete(e.pointerId));
window.addEventListener('pointercancel', e => touches.delete(e.pointerId));
cv.addEventListener('pointercancel', e => { endTouch(e); down = null; dragging = false; cv.classList.remove('dragging'); });
cv.addEventListener('wheel', e => { e.preventDefault(); R.zoom(e.deltaY < 0 ? 1 : -1, G.s); }, { passive: false });
$('zoomIn').onclick = () => { sfx('click'); R.zoom(1, G.s); };
$('zoomOut').onclick = () => { sfx('click'); R.zoom(-1, G.s); };
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (placing) ctx.endPlace(); else if (UI.modalOpen() && !UI.isQuizBusy()) UI.closeModal(); else UI.closePanel();
});

// ---------- 버튼 ----------
// 버튼이 없으면(예전 화면 파일이 남아 있을 때) 그냥 넘어가요
const btn = (id, fn) => $(id)?.addEventListener('click', () => { unlockAudio(); sfx('click'); fn(); });
btn('btnQuiz', UI.openQuizMenu);
btn('btnBuild', () => UI.openShop('b'));
btn('btnShop', () => UI.openShop('d'));
btn('btnHeroes', () => UI.openHeroes('h'));
btn('btnRelics', () => UI.openHeroes(G.s.era >= 3 ? 'dig' : 'book'));
btn('btnFriends', UI.openFriends);
btn('btnSettings', UI.openSettings);
btn('btnLab', UI.openLab);
btn('btnWonder', UI.openWonder);
btn('btnSide', () => openSide());
btn('btnRecord', UI.openRecord);
btn('btnRank', () => UI.openRanking());
btn('btnField', () => openField({ toast: UI.toast, updateHud: UI.updateHud }));
btn('btnFame', () => UI.openRanking('fame'));
btn('btnConds', UI.openConds);
btn('tube', UI.openConds);
btn('btnChallenge', () => UI.openTimeline());
// ---------- 저장 버튼 ----------
const SAVE_TXT = { idle: '저장', saving: '저장 중', saved: '저장됨', error: '저장 안 됨', stale: '멈춤', offline: '이 기기' };
function showSaveState(st) {
  const dot = $('saveDot'), lb = $('saveLb'); if (!dot) return;
  dot.className = 'save-dot ' + st; lb.textContent = SAVE_TXT[st] || '저장';
  $('btnSave').title = st === 'saved' ? `학급 서버에 저장됨 (${new Date(sync.lastOkAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })})` : '지금 학급 서버에 저장';
}
sync.onStatus = showSaveState;
async function manualSave() {
  if (!G.s) return;
  GM.save('manual');
  if (!sync.enabled) { UI.toast('학급 서버에 연결되지 않아서 이 크롬북에만 저장했어요.', 'bad'); showSaveState('offline'); return; }
  const b = $('btnSave'); b.disabled = true;
  const r = await sync.saveNow(G.s); b.disabled = false;
  if (r.ok) {
    const t = new Date(r.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const backed = await sync.backup(G.s, 'manual');
    UI.toast(`학급 서버에 저장했어요! (${G.s.era}단계 · ${t})${backed ? ' · 저장 기록도 남겼어요' : ''}`, 'good', 'save');
  } else UI.toast({ stale: '이 마을이 다른 곳에서도 열려 있어요. ‘여기서 이어 하기’를 눌러 주세요.', closed: '선생님이 서버를 닫아 두어서 지금은 저장할 수 없어요.', offline: '학급 서버에 연결되지 않았어요.' }[r.why] || '저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.', 'bad');
}
btn('btnSave', manualSave);
// 전체 화면 버튼 (아이폰은 ‘홈 화면에 추가’ 안내)
function fullAction() {
  if (!FS.fsSupported()) { UI.fullHelp(FS.isIOS()); return; }
  FS.toggleFull();
}
function showFullState() {
  const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
  const im = $('btnFull')?.querySelector('img'); if (im) im.src = S.iconURL(on ? 'unfull' : 'full');
  if ($('btnFull')) $('btnFull').title = on ? '전체 화면 끄기' : '전체 화면';
  T?.setFull(on);
}
if (FS.isStandalone()) $('btnFull')?.remove();   // 홈 화면 앱으로 열면 이미 꽉 찬 화면
else { btn('btnFull', fullAction); FS.onFullChange(showFullState); }
btn('btnProfile', () => { if (G.s?.teacher) UI.openSettings(); else UI.startScreen(true); });
$('btnGold').addEventListener('click', () => { unlockAudio(); ctx.collect(); });
$('goal').addEventListener('click', UI.goalClick);

// ---------- 게임 이벤트 ----------
GM.on('eraUp', d => { setTimeout(() => sync.backup(G.s, 'era'), 1500); if (d.completed) UI.celebrate(d); else eraIntro(d.to, () => UI.celebrate(d)); R.people = []; R.addFx({ kind: 'stars', i: 3.5, j: 3.5, life: 1.5 }); });
GM.on('teacherEra', d => { R.people = []; R.sceneryKey = ''; R.fitPending = true; UI.updateHud(true); if (d?.era && G.s.founded) eraIntro(d.era); });
GM.on('titles', ({ gained, lost }) => {
  for (const k of gained) { sfx('levelup'); UI.toast(`${E.BRANCH_NAME[k]}강국! ${E.POWER_FX[k].text}`, 'good', 'crown'); }
  for (const k of lost) UI.toast(`${E.BRANCH_NAME[k]}강국 칭호가 꺼졌어요`, 'bad', 'warn');
});
GM.on('news', ev => {
  if (ev.good) { sfx('coin'); UI.toast(`${ev.text} 엽전 +${E.fmt(ev.amt)}`, 'good', 'coin'); }
  else UI.toast(`${ev.text} 창고 엽전 -${E.fmt(ev.amt)}${ev.half ? ' (피해 절반)' : ''}`, 'bad', 'warn');
});
GM.on('rested', () => UI.toast('주민들이 다시 힘을 냈어요! 엽전 수익이 돌아왔어요', 'good', 'people'));
GM.on('crisis', () => { const c = GM.crisisInfo(); sfx('alarm'); UI.toast(`위기 발생! ${c?.name} — 느낌표를 눌러 막아요!`, 'bad', 'warn'); });
let fullWarned = 0;
GM.on('storageFull', () => { if (Date.now() - fullWarned > 120000) { fullWarned = Date.now(); UI.toast('창고가 가득 찼어요! 엽전을 거둬요', 'bad', 'coin'); } });
GM.on('expanded', () => { R.sceneryKey = ''; R.fitPending = true; const o = E.activeOffset(G.s.mapSize); for (let i = 0; i < G.s.mapSize; i++) R.addFx({ kind: 'dust', i: o + i, j: o + (i * 3) % G.s.mapSize, life: 1 }); });
ctx.onExpand = () => {};

// ---------- 시작 ----------
function boot() {
  $('avatar').src = UI.avatarURL(G.s.avatar || 0);
  setSfx(G.s.settings.sfx); if (G.s.settings.bgm) setBgm(true);
  R.fitPending = true; UI.updateHud(true);
  if (G.awayGain > 1) setTimeout(() => UI.toast(`자리를 비운 동안 창고에 엽전 ${E.fmt(G.awayGain)}이 쌓였어요!`, 'good', 'coin'), 600);
  const afterFound = () => { if (G.s.newEraNotice) { delete G.s.newEraNotice; GM.save('era'); setTimeout(() => UI.newEraNews?.(), 900); } UI.maybeUpdateNews(); };
  // v2.0: 아직 나라를 세우지 않았으면 건국 화면 (기존 친구도 다음 접속 때 한 번)
  if (!G.s.founded) setTimeout(() => UI.foundScreen({ onDone: () => eraIntro(G.s.era, afterFound) }), 500); else afterFound();
  // 내 마을에 놀러 온 친구들이 걸어 다니는 모습 보기 (구경만)
  if (sync.enabled && sync.docId && !G.s.teacher && !hostRoom) hostRoom = makeHostRoom();
  requestAnimationFrame(loop);
}
let last = performance.now(), hostRoom = null, joinT = 0;
function makeHostRoom() {
  const s = G.s;
  return startRoom({
    vid: sync.docId, village: s, renderer: R, layer: $('hostTags'), me: null,
    host: { name: s.name, no: s.studentNo, cls: s.classCode, av: s.avatar || 0, era: s.era, label: `${s.studentNo ? s.studentNo + '번 ' : ''}${s.name}` },
    canAct: () => $('overlay').classList.contains('hidden') && $('modal').classList.contains('hidden') && !placing,
    onToast: m => { sfx('rare'); UI.toast(m, 'good', 'people'); },
  });
}
// 놀러 온 친구가 있으면 ‘같이 놀기’ 버튼이 떠요 → 내 마을에서 나도 걸어 다니며 같이 놀아요
function updateHostJoin() {
  const el = $('hostJoin'); if (!el) return;
  const n = hostRoom ? hostRoom.count() : 0, busy = !$('overlay').classList.contains('hidden');
  el.classList.toggle('hidden', !n || busy);
  if (n) { const t = `친구 ${n}명이 놀러 왔어요 · 말풍선·OX 퀴즈 하러 가기`; if (el.dataset.t !== t) { el.dataset.t = t; el.querySelector('span').textContent = t; } }
}
btn('hostJoin', () => {
  if (!hostRoom || !sync.docId) return;
  hostRoom.stop(); hostRoom = null; updateHostJoin();
  UI.visitFriend({ ...G.s, id: sync.docId, summary: { avatar: G.s.avatar || 0 } }, { own: true, onClose: () => { if (!hostRoom && sync.enabled && sync.docId) hostRoom = makeHostRoom(); } });
});
function loop(t) {
  const dt = Math.min(0.1, (t - last) / 1000); last = t;
  if (G.s && !sync.stale && ((!sync.classControl.paused && !sync.global.closed) || G.s.teacher)) GM.tick(dt);
  if (G.s) {
    if (R.selected && R.selected.uid && !placing && !G.s.buildings.includes(R.selected)) R.selected = G.s.buildings.find(b => b.uid === R.selected.uid) || null;
    hostRoom?.step(dt);
    R.draw(G.s, { coinImg, warnImg, storageRatio: G.cap ? G.s.storage / G.cap : 0, portraits: UI.portraitImg }, dt);
    hostRoom?.drawTags();
    if (t - joinT > 500) { joinT = t; updateHostJoin(); }
    UI.updateHud();
  }
  requestAnimationFrame(loop);
}
window.addEventListener('beforeunload', () => GM.save('close'));
document.addEventListener('visibilitychange', () => { if (document.hidden) GM.save('hide'); });

// ---------- 학급 서버(Firebase) ----------
sync.onRemote = doc => {
  for (const e of GM.applyRemote(doc)) {
    if (e.type === 'cheer') { const st = UI.STICKERS.find(x => x.id === e.sticker) || UI.STICKERS[0]; sfx('rare'); UI.toast(`${e.from}이(가) ‘${st.label}’ 스티커를 보냈어요! 명성 +${e.fame}`, 'good', st.icon); }
    if (e.type === 'help') { sfx('fanfare'); UI.toast(`${e.from}이(가) 우리 마을 위기를 막아 줬어요! 엽전 +${E.fmt(e.gold)}`, 'good', 'people'); }
  }
  UI.updateHud(true);
};
sync.onClass = c => { if (G.s?.teacher) { UI.showPaused(false); return; } UI.showPaused(c.paused, c.notice); };
const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(false), ms))]);

// ---------- 선생님이 ‘모든 학생 새로고침’을 누르면 → 저장하고 새 버전으로 ----------
// 처음 받은 값은 기준으로만 쓰고, 그 뒤에 값이 바뀔 때만 새로고침해요 (크롬북 시계가 달라도 괜찮아요)
let firstReloadAt = null, firstAnnAt = null, updating = false;
const ANN_KEY = 'hb.annSeen';
function onGlobal(g) {
  UI.showClosed(g.closed && !(TEACHER_MODE && sync.isTeacher), g.msg);
  // 선생님 전체 공지: 들어와 있는 동안 새로 온 공지 + 들어오기 30분 안에 보낸 공지(아직 안 본 것)
  const a = g.annAt || 0;
  if (a && g.annText) {
    let seen = 0; try { seen = Number(localStorage.getItem(ANN_KEY) || 0); } catch (e) {}
    const fresh = firstAnnAt === null ? (a > seen && Date.now() - a < 30 * 60000) : a > firstAnnAt;
    if (fresh && a > seen) { try { localStorage.setItem(ANN_KEY, String(a)); } catch (e) {} UI.worldNotice(g.annText); }
  }
  if (firstAnnAt === null || a > firstAnnAt) firstAnnAt = a;
  const r = g.reloadAt || 0;
  if (firstReloadAt === null) { firstReloadAt = r; return; }
  if (r > firstReloadAt && !updating) { updating = true; updateToNew(r); }
}
async function updateToNew(stamp) {
  const bar = document.createElement('div'); bar.className = 'upd-banner'; document.body.appendChild(bar);
  const say = t => { bar.innerHTML = `<i></i><span>${t}</span>`; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const t0 = Date.now();
  while (UI.isQuizBusy() && Date.now() - t0 < 90000) { say('선생님이 새 버전으로 바꿔요! 지금 푸는 문제를 마치면 바뀌어요'); await sleep(1000); }
  for (let k = 3; k > 0; k--) { say(`선생님이 새 버전으로 바꿔요! 저장하고 ${k}초 뒤 새로고침해요`); await sleep(1000); }
  if (!T && G.s) { GM.save('close'); await withTimeout(sync.saveNow(G.s), 5000); }
  say('새 버전을 불러오는 중…');
  const u = new URL(location.href); u.searchParams.set('v', String(stamp));   // 주소를 바꿔서 예전 파일 대신 새 파일을 받아요
  location.replace(u.toString());
}

// 이 기기의 마을과 서버의 마을 중 ‘더 많이 진행한 쪽’을 남겨요 (시대 → 푼 문제 → 플레이 시간)
// 예전에는 ‘더 늦게 저장된 쪽’을 골라서, 오래 켜 둔 다른 크롬북이 앞선 진행을 덮어쓰는 일이 있었어요.
function pickNewer(cloud) {
  if (!cloud) return;
  if ((cloud.restoredAt || 0) > (G.s.restoredAt || 0)) { GM.adoptState(cloud); const fresh = cloud.resetAt && cloud.resetAt === cloud.restoredAt; setTimeout(() => UI.toast(fresh ? '선생님이 마을을 처음부터 다시 시작하게 했어요!' : '선생님이 저장 기록으로 마을을 되돌려 주었어요!', 'good', 'save'), 800); return; }
  if (GM.moreProgress(G.s, cloud)) { G.s.rev = cloud.rev || 0; return; }          // 이 기기가 더 앞서 있음 → 이걸로 이어서 저장
  const same = !GM.moreProgress(cloud, G.s) && (cloud.rev || 0) === (G.s.rev || 0);
  if (same) { G.s.rev = cloud.rev || 0; return; }
  GM.adoptState(cloud);
  setTimeout(() => UI.toast('다른 크롬북에서 한 마을을 불러왔어요!', 'good', 'house'), 800);
}
// 같은 마을이 다른 크롬북·창에서 더 새로 저장됐을 때 → ‘여기서 이어 하기’
async function resolveConflict() {
  const cloud = await sync.fetchVillage(G.s.classCode, G.s.studentNo);
  if (!cloud) { UI.toast('학급 서버에 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요.', 'bad'); return false; }
  const restored = (cloud.restoredAt || 0) > (G.s.restoredAt || 0);
  if (!restored && GM.moreProgress(G.s, cloud)) {
    G.s.rev = cloud.rev || 0; sync.resume(cloud.rev);
    UI.toast('이 화면의 마을이 더 많이 진행돼 있어서 이걸로 이어서 저장해요', 'good', 'house');
  } else {
    GM.adoptState(cloud); sync.resume(cloud.rev);
    R.people = []; R.sceneryKey = ''; R.fitPending = true; $('avatar').src = UI.avatarURL(G.s.avatar || 0);
    UI.toast(restored && cloud.resetAt && cloud.resetAt === cloud.restoredAt ? '선생님이 마을을 처음부터 다시 시작하게 했어요!' : '가장 최근에 저장된 마을을 불러왔어요!', 'good', 'house');
  }
  GM.save('resume'); UI.updateHud(true);
  return true;
}
sync.onConflict = () => { UI.closePanel?.(); UI.showConflict(resolveConflict); };

// 학급 코드·번호로 클라우드 마을 연결 (새로 시작 / 다른 크롬북에서 이어하기)
async function linkProfile(profile, err) {
  const cloud = sync.enabled ? await sync.fetchVillage(profile.classCode, profile.studentNo) : null;
  if (cloud && cloud.name && cloud.name !== profile.name) {
    err?.(`${profile.studentNo}번은 이미 ‘${cloud.name}’ 이름으로 저장돼 있어요. 번호와 이름을 확인해 주세요.`); return false;
  }
  if (sync.enabled && profile.pin !== undefined) {   // 학생 비밀번호 6자리 (처음이면 이 비밀번호로 정해져요)
    const r = await sync.claim(profile.classCode, profile.studentNo, profile.pin);
    if (r.err) { err?.(r.err === 'net' ? '학급 서버에 연결하지 못했어요' : '비밀번호가 달라요', r.err === 'pin'); return false; }
    if (profile.mateSet) try { profile.mateSet.setKey('history', profile.pin); } catch (e) { }
  }
  // 선생님이 초기화·되돌리기 한 마을은 이 크롬북에 남은 예전 마을보다 먼저예요
  const byTeacher = cloud && (cloud.restoredAt || 0) > (G.s?.restoredAt || 0);
  if (cloud && (!G.s || byTeacher || !GM.moreProgress(G.s, cloud))) {
    const av = profile.avatar ?? cloud.avatar; GM.adoptState(cloud); G.s.avatar = av;
    setTimeout(() => UI.toast('저장된 마을을 불러왔어요! 이어서 해요', 'good', 'house'), 700);
  } else if (cloud) {
    Object.assign(G.s, { classCode: profile.classCode, studentNo: profile.studentNo, name: profile.name }); G.s.rev = cloud.rev || 0;
  } else if (!G.s) {
    GM.newGame(profile);
  } else Object.assign(G.s, { classCode: profile.classCode, studentNo: profile.studentNo, name: profile.name });
  if (sync.enabled) sync.attach(G.s);
  GM.save('profile');
  return true;
}

// 버튼·판넬 그림(img/ui)이 있으면 CSS 버튼 대신 그 그림을 입혀요 (없는 것은 그대로)
function applySkins() {
  return;   // v2.5: 도트 판넬 그림은 쓰지 않아요 (남색·금색 CSS 판넬)
  const have = new Set(uiImages()); if (!have.size) return;
  const u = k => `url("img/ui/${k}.png")`;
  // 픽셀랩 보석 버튼(양 끝 금테는 그대로, 가운데만 늘려요) — [그림, 양끝 폭(px), 그림 높이(px)]
  const P = { red: ['plaque_crimson', 30, 60], blue: ['plaque_blue', 30, 60], teal: ['plaque_teal', 30, 60], gold: ['plaque_gold', 30, 60], green: ['plaque_green', 30, 60], purple: ['plaque_purple', 30, 60], navy: ['plaque_navy', 30, 60] };
  const pill = (c, sel, cap) => { const [k, sl] = P[c]; if (!have.has(k + '')) return ''; return `${sel}{border-style:solid !important;border-color:transparent !important;border-width:0 ${cap} !important;border-image:${u(k)} 0 ${sl} fill / 0 ${cap} stretch !important;background:none !important;box-shadow:none !important;border-radius:0 !important;filter:drop-shadow(0 .3em .3em rgba(0,0,0,.4))}${sel.split(',').map(x => x + '::after').join(',')}{display:none !important}`; };
  let css = '';
  css += pill('red', '.big.red', '2.6em') + pill('blue', '#btnBuild', '2.6em') + pill('teal', '#btnRelics', '2.6em') + pill('gold', '#btnHeroes', '2.6em') + pill('green', '.big.green', '2.6em') + pill('purple', '#btnShop', '2.6em');
  if (have.has('plaque_crimson')) css += '@media (max-height: 520px){#app .bottom .big{border-image-width:0 1.9em !important;border-width:0 1.9em !important}}';
  css += pill('gold', '.challenge', '1.2em');
  // 위 막대·도구 판넬: 픽셀랩 나무 액자 (모서리 금장식)
  const frame = (k, sl, sel, bw) => have.has(k) ? `${sel}{border-style:solid !important;border-color:transparent !important;border-width:${bw} !important;border-image:${u(k)} ${sl} fill / ${bw} stretch !important;background:none !important;box-shadow:0 .3em .45em rgba(0,0,0,.28) !important;border-radius:0 !important}${sel.split(',').map(x => x + '::after').join(',')}{display:none !important}` : '';
  css += frame('frame_wood', 46, '.hud-top .panel,.g-title', '.62em') + frame('frame_wood', 46, '.tool .t-lb', '.36em');
  css += frame('frame_navy', 72, '.tool .t-ic', '.55em') + frame('frame_paper', 20, '.tool.chat .t-ic,.tool.rank .t-ic', '.45em');
  if (have.has('plaque_navy')) css += `.gear,.zoom button{background:${u('plaque_navy')} center/100% 100% no-repeat !important;border:0 !important;border-radius:0 !important;box-shadow:none !important;filter:drop-shadow(0 .2em .25em rgba(0,0,0,.4))}`;
  if (have.has('ribbon_red')) css += `.ribbon{background:${u('ribbon_red')} center/100% 100% no-repeat !important;clip-path:none !important;box-shadow:none !important;padding-top:2.2em !important}.ribbon::before{display:none !important}`;
  const st = document.createElement('style'); st.id = 'uiSkins'; st.textContent = css; document.head.appendChild(st);
}

setTimeout(() => Title.hideSplash(), 8000);   // 혹시 첫 화면이 못 떠도 화면이 막히지 않게
// 선생님이 넣은 그림(img 폴더)을 먼저 불러온 뒤 첫 화면 → ‘게임 시작’
let T = null, pendingBgm = null;
const profileView = () => {
  const s = G.s; if (!s || !s.name) return null;
  const who = [s.classCode, s.studentNo ? `${s.studentNo}번` : ''].filter(Boolean).join(' · ');
  return { label: who ? `${who} ${s.name}` : s.name, avatar: UI.avatarURL(s.avatar || 0) };
};
const linked = () => !!(G.s && G.s.classCode && G.s.studentNo);
function enterGame() {
  if (pendingBgm !== null && G.s) { G.s.settings.bgm = pendingBgm; pendingBgm = null; }
  const t = T; T = null;
  document.body.classList.add('entering'); boot();          // 마을을 먼저 그려 두고
  requestAnimationFrame(() => requestAnimationFrame(() => t?.hide()));   // 첫 화면을 걷어내요
  setTimeout(() => document.body.classList.remove('entering'), 1800);
}
// 학급 코드·번호·이름을 넣는 창 (처음 온 친구 · 서버에 연결되지 않았던 마을)
function openProfileForm() {
  T?.busy('정보를 넣어 주세요');
  UI.startScreen(false, (profile, err) => linkProfile(profile, err).then(ok => { if (ok) enterGame(); return ok; }), { onCancel: () => T?.idle() });
}
async function startGame() {
  try { const B = window.parent !== window && parent.MATE_BRIDGE; if (B && B.teacher && B.teacher()) { location.href = 'admin.html'; return; } } catch (e) { }   // 12/20 메이트 선생님은 교사 화면으로
  FS.enterFull();   // ‘게임 시작’을 누르면 전체 화면으로 (지원하는 브라우저만)
  if (G.s && linked() && sync.enabled) {
    T?.busy('마을 불러오는 중…');
    if (!(await sync.owns(G.s.classCode, G.s.studentNo))) { openProfileForm(); return; }   // 이 크롬북에서 비밀번호를 아직 안 넣음
    const cloud = await sync.fetchVillage(G.s.classCode, G.s.studentNo);
    pickNewer(cloud);
    sync.attach(G.s); GM.save('sync'); enterGame();
  } else if (G.s && (linked() || !sync.enabled)) enterGame();   // 연결 안 됨: 이 기기 마을로 시작
  else openProfileForm();
}
function editProfile() {
  if (!G.s || !G.s.name) { openProfileForm(); return; }
  UI.startScreen(true, null, { onCancel: () => {}, onSaved: () => T?.setProfile(profileView()) });
}

preloadImages().then(async n => {
  if (n) { S.clearIconCache(); UI.initIcons(); coinImg = S.iconCanvas('coin', 32); warnImg = S.iconCanvas('warn', 32); applySkins(); }
  if (TEACHER_MODE) {
    const online = sync.configured ? await withTimeout(sync.init(), 9000) : false;
    if (online) sync.watchGlobal(onGlobal);
    await teacherBoot(online); Title.hideSplash(); return;
  }
  GM.load();
  T = Title.show({
    version: VERSION, soundOn: !!G.s?.settings?.bgm, waitReady: sync.configured,
    onClick: () => { unlockAudio(); sfx('click'); },
    onSound: on => { setBgm(on); if (G.s) { G.s.settings.bgm = on; GM.save('settings'); } else pendingBgm = on; },
    onNews: () => UI.newsModal(),
    onProfile: editProfile,
    onFull: fullAction, hideFull: FS.isStandalone(),
  });
  T.setProfile(profileView());
  T.setStatus(sync.configured ? 'wait' : 'local');
  const online = sync.configured ? await withTimeout(sync.init(), 9000) : false;
  if (online) sync.watchGlobal(onGlobal);
  if (!T) return;
  T.setStatus(online ? 'online' : sync.configured ? 'offline' : 'local');
  T.ready(startGame);
  if (window.__autoStart) startGame();   // 자동 시험용
});

// ---------- 선생님 테스트 마을 (?teacher=학급코드) ----------
async function teacherBoot(online) {
  if (!online || !sync.isTeacher) {
    const ov = $('overlay'); ov.classList.remove('hidden');
    ov.innerHTML = `<div class="start"><h1 class="logo" style="font-size:2.4em">선생님 테스트 마을<small>선생님 계정 확인이 필요해요</small></h1>
      <p>${online ? '교사 화면에서 선생님 구글 계정으로 로그인한 뒤 ‘테스트 마을 열기’를 눌러 주세요.' : '학급 서버에 연결되지 않았어요. 인터넷을 확인해 주세요.'}</p>
      <a class="btn gold" href="admin.html" style="font-size:1.3em;text-decoration:none">교사 화면으로 가기</a></div>`;
    return;
  }
  const code = TEACHER_CLASS;
  const has = GM.load();
  if (!has || G.s.classCode !== code) {
    const cloud = await sync.fetchVillage(code, TEACHER_NO);
    if (cloud) GM.adoptState(cloud);
    else GM.newGame({ studentNo: TEACHER_NO, name: '선생님', classCode: code, avatar: 0 });
  }
  G.s.classCode = code; GM.teacherSetup();
  sync.attach(G.s); GM.save('teacher'); boot();
  setTimeout(() => UI.toast(`선생님 테스트 마을 (${code})`, 'good', 'crown'), 700);
}

// 디버그/교사 확인용 (콘솔에서 HB.G.s 로 상태 확인)
window.HB = { G, GM, E, R };

// ---------- 휴대폰은 가로 화면으로만 ----------
{
  const go = document.getElementById('rotateGo'), de = document.documentElement;
  const can = !!(de.requestFullscreen && screen.orientation && screen.orientation.lock);
  if (go && can) {
    go.classList.remove('hidden');
    go.onclick = async () => {
      try { await de.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); }
      catch (e) { go.textContent = '휴대폰을 직접 가로로 돌려 주세요'; }
    };
  }
}
