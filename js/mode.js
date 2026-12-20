// =============================================================
//  선생님 테스트 마을 모드 — 주소 끝에 ?teacher=학급코드 (교사 화면의 ‘테스트 마을 열기’)
//  학생 마을과 섞이지 않게 저장 칸(localStorage)도 따로 씁니다.
// =============================================================
/* 반 나누기 (12/20) — 주소 ?ban=학교-학년-반 (예: ?ban=한동초-4-1)
   · 학교마다 서버 칸이 하나(같은 학교 반끼리는 반 번호로 함께), 우리 학교(조천초)는 예전 데이터 그대로
   · 주소에 반이 있으면 이 기기에 기억(같은 주소의 게임끼리 함께 씀), 없으면 기억한 반, 그것도 없으면 조천초
   · ?ban=조천초-5-2 로 열면 기억을 지우고 조천초로 돌아옴 · MATE 안에서 열리면 늘 조천초
   · &t=1 : 선생님 주소(그 학교·반에 선생님이 아직 없으면 처음 들어온 사람이 선생님) */
export const BAN = (() => {
  const HOME = '조천초', LS = 'ban.v1';
  const school = s => { s = String(s || '').normalize('NFC').toLowerCase().replace(/[^0-9a-z가-힣]/g, ''); s = s.replace(/(초등학교|초교|초등|초)$/, ''); return s ? s.slice(0, 9) + '초' : ''; };
  const parse = v => {
    if (!v) return null; const p = String(v).split(/[-_]/); if (p.length < 3) return null;
    const c = +p.pop(), g = +p.pop(), s = school(p.join(''));
    if (!s || !(g >= 1 && g <= 6) || !(c >= 1 && c <= 30) || c % 1 || g % 1) return null;
    return { s, g, c, cls: s + '_' + g + '_' + c };
  };
  let inMate = false; try { inMate = window.parent !== window && !!parent.MATE_BRIDGE; } catch (e) { }
  let cur = null, q = null, t = false;
  try { const sp = new URLSearchParams(location.search); q = sp.get('ban'); t = sp.get('t') === '1'; } catch (e) { }
  try {
    const u = parse(q);
    if (u) { if (u.s === HOME) localStorage.removeItem(LS); else localStorage.setItem(LS, u.cls); cur = u; }
    else cur = parse(localStorage.getItem(LS));
  } catch (e) { }
  if (inMate || (cur && cur.s === HOME)) cur = null;
  return cur ? { home: false, key: cur.s, cls: cur.cls, s: cur.s, g: cur.g, c: cur.c, name: `${cur.s} ${cur.g}학년 ${cur.c}반`, t }
    : { home: true, key: HOME, cls: '조천초_5_2', s: HOME, g: 5, c: 2, name: '', t: false };
})();
const q = new URLSearchParams(location.search);
export const TEACHER_MODE = q.has('teacher');
export const TEACHER_CLASS = !TEACHER_MODE ? '' : !BAN.home ? BAN.cls : (q.get('teacher') || '5-2').trim().toLowerCase().replace(/[^a-z0-9가-힣_-]/g, '').slice(0, 16) || '5-2';
export const TEACHER_NO = 0;          // 선생님 마을 번호 (문서 이름: 학급코드_0)
export const INF = 1e30;              // ‘무한’ 재화 (화면에는 ‘무한’으로 보여요)
export const VERSION = '2.8.0';
