// =============================================================
//  선생님 테스트 마을 모드 — 주소 끝에 ?teacher=학급코드 (교사 화면의 ‘테스트 마을 열기’)
//  학생 마을과 섞이지 않게 저장 칸(localStorage)도 따로 씁니다.
// =============================================================
/* 학교 코드 (12/20) — 게임을 열 때 '학교 코드' 창(/grimchingu/ban/gate.js)에서 정한 학교 칸만 씀
   · 조천초 코드이거나 MATE 안이면 예전 데이터 그대로(home)
   · 다른 학교는 코드 목록의 칸 이름(c + 16진수 8자리) 아래에 따로 저장 */
export const BAN = (() => {
  let inMate = false; try { inMate = window.parent !== window && !!parent.MATE_BRIDGE; } catch (e) { }
  let s = null; try { s = JSON.parse(localStorage.getItem('ban.v2') || 'null'); } catch (e) { }
  if (inMate || !s || !/^c[0-9a-f]{8}$/.test(s.k || '')) return { home: true, key: '조천초', cls: '조천초_5_2', s: '조천초', name: '', t: false };
  const n = String(s.n || '').slice(0, 20);
  return { home: false, key: s.k, cls: s.k, s: n, name: n, t: false };
})();
const q = new URLSearchParams(location.search);
export const TEACHER_MODE = q.has('teacher');
export const TEACHER_CLASS = !TEACHER_MODE ? '' : !BAN.home ? BAN.cls : (q.get('teacher') || '5-2').trim().toLowerCase().replace(/[^a-z0-9가-힣_-]/g, '').slice(0, 16) || '5-2';
export const TEACHER_NO = 0;          // 선생님 마을 번호 (문서 이름: 학급코드_0)
export const INF = 1e30;              // ‘무한’ 재화 (화면에는 ‘무한’으로 보여요)
export const VERSION = '2.8.0';
