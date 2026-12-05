// =============================================================
//  전장 대결 연결 — 두 크롬북을 바로 잇기(WebRTC) · 안 되면 학급 서버로 중계
//   · 연결 신호(offer/answer)는 대결 문서(wars/{id})에 적어서 주고받아요
//   · 7초 안에 바로 이어지지 않으면(학교 와이파이가 막을 때) 대결 문서로 중계해요
//   · send(msg) / onMsg(msg) 는 어느 길이든 똑같이 써요
// =============================================================
import { sync } from './sync.js?v=202612060052';

const STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
const RTC_WAIT = 7000;

export function connect(warId, role, onMsg) {
  const host = role === 'host';
  let mode = 'wait', pc = null, dc = null, closed = false, unsub = null, lastDoc = null;
  const ch = { get mode() { return mode; }, send, close, ready: null };
  // ---------- 중계(학급 서버) ----------
  let outQ = [], seq = 0, flushT = 0, sentKeep = [], lastSeen = 0;
  const myKey = host ? 'hs' : 'gs', theirKey = host ? 'gs' : 'hs';
  function relayFlush() {
    flushT = 0; if (closed || !outQ.length) return;
    // 상태(s)는 가장 새것 하나만, 명령·알림은 최근 것들을 함께 보내요 (중간 문서가 건너뛰어져도 잃지 않게)
    const st = [...outQ].reverse().find(m => m.t === 's');
    const rest = outQ.filter(m => m.t !== 's').map(m => ({ ...m, q: ++seq }));
    sentKeep = [...sentKeep, ...rest].slice(-24); outQ = [];
    const patch = { [myKey]: JSON.stringify({ st: st || null, ms: sentKeep, at: Date.now() }) };
    sync.updateWar(warId, patch).catch(e => console.warn('중계 실패', e));
  }
  function relayRecv(d) {
    const raw = d?.[theirKey]; if (!raw) return;
    let p; try { p = JSON.parse(raw); } catch (e) { return; }
    for (const m of p.ms || []) if (m.q > lastSeen) { lastSeen = m.q; onMsg(m); }
    if (p.st) onMsg(p.st);
  }
  function send(m) {
    if (closed) return;
    if (mode === 'rtc' && dc?.readyState === 'open') { try { dc.send(JSON.stringify(m)); } catch (e) { } return; }
    if (mode === 'relay') {
      if (m.t === 's') outQ = outQ.filter(x => x.t !== 's');
      outQ.push(m);
      if (!flushT) flushT = setTimeout(relayFlush, m.t === 's' ? (host ? 450 : 250) : 120);
      return;
    }
    outQ.push(m);   // 아직 연결 전: 모아 두었다가 보내요
  }
  function close() {
    closed = true; clearTimeout(flushT); try { unsub?.(); } catch (e) { } try { dc?.close(); pc?.close(); } catch (e) { }
  }
  const goRelay = () => {
    if (mode !== 'wait' || closed) return; mode = 'relay';
    try { dc?.close(); pc?.close(); } catch (e) { }
    const q = outQ; outQ = []; q.forEach(send);
    if (lastDoc) relayRecv(lastDoc);
    resolveReady('relay');
  };
  const goRtc = () => {
    if (mode !== 'wait' || closed) return; mode = 'rtc';
    const q = outQ; outQ = []; q.forEach(send);
    resolveReady('rtc');
  };
  let resolveReady; ch.ready = new Promise(r => { resolveReady = r; });

  // ---------- 바로 잇기(WebRTC) ----------
  const gathered = p => new Promise(res => { if (p.iceGatheringState === 'complete') return res(); const t = setTimeout(res, 2500); p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); });
  const wire = c => { dc = c; c.onopen = goRtc; c.onmessage = e => { try { onMsg(JSON.parse(e.data)); } catch (er) { } }; c.onclose = () => { if (mode === 'rtc' && !closed) onMsg({ t: 'drop' }); }; };
  let answered = false, offered = false;
  async function startRtc() {
    if (typeof RTCPeerConnection === 'undefined') { goRelay(); return; }
    try {
      pc = new RTCPeerConnection({ iceServers: STUN });
      if (host) {
        wire(pc.createDataChannel('g', { ordered: true }));
        await pc.setLocalDescription(await pc.createOffer());
        await gathered(pc);
        if (!closed && mode === 'wait') await sync.updateWar(warId, { rtcOffer: JSON.stringify(pc.localDescription) });
      } else pc.ondatachannel = e => wire(e.channel);
    } catch (e) { console.warn('바로 잇기 실패', e); goRelay(); }
  }
  async function onDoc(d) {
    if (!d || closed) return; lastDoc = d;
    if (d.status === 'cancel') { onMsg({ t: 'quit', why: 'cancel' }); return; }
    try {
      if (!host && d.rtcOffer && !offered && pc && mode === 'wait') {
        offered = true;
        await pc.setRemoteDescription(JSON.parse(d.rtcOffer));
        await pc.setLocalDescription(await pc.createAnswer());
        await gathered(pc);
        if (!closed && mode === 'wait') await sync.updateWar(warId, { rtcAnswer: JSON.stringify(pc.localDescription) });
      }
      if (host && d.rtcAnswer && !answered && pc && mode === 'wait') { answered = true; await pc.setRemoteDescription(JSON.parse(d.rtcAnswer)); }
    } catch (e) { console.warn('연결 신호 처리 실패', e); }
    if (d.relay && mode === 'wait') goRelay();
    if (mode === 'relay') relayRecv(d);
  }
  unsub = sync.watchWar(warId, onDoc);
  startRtc();
  // 시간 안에 못 이으면 중계로 (한쪽이 정하면 문서에 적어서 둘 다 같이 바꿔요)
  setTimeout(() => { if (mode === 'wait' && !closed) { sync.updateWar(warId, { relay: true }).catch(() => {}); goRelay(); } }, RTC_WAIT);
  if (window.__forceRelay) setTimeout(() => { if (mode === 'wait') { sync.updateWar(warId, { relay: true }).catch(() => {}); goRelay(); } }, 300);
  return ch;
}
