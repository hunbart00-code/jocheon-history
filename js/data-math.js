// =============================================================
//  수학 문제 — 5학년 수학 (2022 개정 · 비상 교과서) 1학기·2학기 12단원을 고르게
//   1학기: 자연수의 혼합 계산 · 약수와 배수 · 규칙과 대응 · 약분과 통분 · 분수의 덧셈과 뺄셈 · 다각형의 둘레와 넓이
//   2학기: 수의 범위와 어림하기 · 분수의 곱셈 · 합동과 대칭 · 소수의 곱셈 · 직육면체와 정육면체 · 평균과 가능성
//   자연수의 혼합 계산 · 약수와 배수 · 규칙과 대응 · 약분과 통분 · 분수의 덧셈과 뺄셈 ·
//   다각형의 둘레와 넓이 · 수의 범위와 어림하기 · 분수의 곱셈 · 합동과 대칭 · 소수의 곱셈 ·
//   직육면체 · 평균과 가능성
//  숫자를 바꿔 가며 문제를 만들어요 (id 에 숫자가 들어 있어서 오답 다시 풀기도 똑같이 나와요)
// =============================================================

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const lcm = (a, b) => (a / gcd(a, b)) * b;
const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
// 끝자리가 0이 아닌 수 (소수로 바꿨을 때 자연수가 되지 않게)
const rnz = (r, lo, hi) => { let v; do v = ri(r, lo, hi); while (v % 10 === 0); return v; };
// 분모와 서로소인 분자 (문제에 나오는 분수는 기약분수로)
const num = (r, b) => { let a; do a = ri(r, 1, b - 1); while (gcd(a, b) !== 1); return a; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const comma = n => Number(n).toLocaleString('ko-KR');


// 조사 붙이기: 받침이 있으면 a, 없으면 b (숫자·분수는 읽는 소리로)
// 숫자 + (으)로: 3·6·0으로 끝나면 ‘으로’, 나머지(1·7·8 ㄹ받침 포함)는 ‘로’
export const ro = n => String(n) + (/[360]$/.test(String(n)) ? '으로' : '로');
export function j(word, a, b) {
  const w = String(word).trim(); let ch = w.slice(-1);
  if (w.includes('/')) ch = w.split('/')[0].replace(/^.*\s/, '').slice(-1);   // 3/4 → ‘4분의 3’ → 3
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return w + ((code - 0xac00) % 28 ? a : b);
  if (/[0-9]/.test(ch)) return w + ('013678'.includes(ch) ? a : b);
  if (/[a-zA-Z]/.test(ch)) return w + ('lmnLMN'.includes(ch) ? a : b);
  return w + a;
}

// 분수 글자: 3/4, 1과 1/6 (대분수), 2 (자연수)
export function fracStr(n, d) {
  const g = gcd(Math.abs(n), d); n /= g; d /= g;
  if (d === 1) return String(n);
  if (n > d) { const w = Math.floor(n / d), r = n % d; return r ? `${j(w, '과', '와')} ${r}/${d}` : String(w); }
  return `${n}/${d}`;
}
const fracRaw = (n, d) => `${n}/${d}`;
const eqs = (raw, ans) => raw === ans ? ans : `${raw} = ${ans}`;
// 소수 글자 (부동소수점 오차 없이): v 는 정수, k 는 소수 자릿수
const decStr = (v, k) => { if (!k) return String(v); const s = String(Math.abs(v)).padStart(k + 1, '0'); const t = (v < 0 ? '-' : '') + s.slice(0, -k) + '.' + s.slice(-k); return t.replace(/\.?0+$/, ''); };

// 보기 4개 만들기 (정답 + 그럴듯한 오답, 중복·음수 없이)
function opts(ans, cands, fmt = String, more = d => [ans + d, ans - d]) {
  const out = [fmt(ans)]; const seen = new Set(out);
  for (const c of cands) { if (out.length >= 4) break; if (c === null || c === undefined || (typeof c === 'number' && (c < 0 || !isFinite(c) || (Number.isInteger(ans) && !Number.isInteger(c))))) continue; const s = fmt(c); if (!seen.has(s)) { seen.add(s); out.push(s); } }
  for (let d = 1; out.length < 4 && d < 50; d++) for (const c of more(d)) { if (out.length >= 4) break; if (typeof c === 'number' && c < 0) continue; const s = fmt(c); if (!seen.has(s)) { seen.add(s); out.push(s); } }
  return out;
}

const SHAPES = {
  rect: '직사각형', square: '정사각형', para: '평행사변형', tri: '삼각형', trap: '사다리꼴', rhom: '마름모',
};
const POLY = { 3: '정삼각형', 4: '정사각형', 5: '정오각형', 6: '정육각형', 8: '정팔각형' };
const PAIRS = [
  ['세발자전거 1대', '바퀴', 3, '대'], ['문어 1마리', '다리', 8, '마리'], ['탁자 1개', '의자', 4, '개'], ['연필 1타', '연필', 12, '타'],
  ['오징어 1마리', '다리', 10, '마리'], ['꽃 1송이', '꽃잎', 5, '송이'], ['자동차 1대', '바퀴', 4, '대'], ['거미 1마리', '다리', 8, '마리'],
  ['상자 1개', '사과', 6, '개'], ['봉지 1개', '사탕', 9, '개'],
];
const NUMS_DIV = [12, 16, 18, 20, 24, 28, 30, 32, 36, 40, 42, 45, 48, 50, 54, 56, 60, 64, 72, 80, 84, 90, 96, 100];
const divisors = n => { const a = []; for (let i = 1; i <= n; i++) if (n % i === 0) a.push(i); return a; };
const PLACE = { 10: '십', 100: '백', 1000: '천' };

// ---------- 종류별 문제 (p = 숫자들) ----------
const K = {
  // 자연수의 혼합 계산
  mix: {
    unit: '자연수의 혼합 계산', sa: true,
    gen: r => { const f = ri(r, 0, 5); if (f === 2 || f === 4) { const c = ri(r, 2, 9), b = c * ri(r, 2, 9); return [f, ri(r, b / c + 3, 60), b, c, ri(r, 2, 20)]; } return [f, ri(r, 2, 30), ri(r, 2, 12), ri(r, 2, 9), ri(r, 1, 20)]; },
    build: ([f, a, b, c, d]) => {
      let expr, ans, wrong;
      if (f === 0) { expr = `${a} + ${b} × ${c}`; ans = a + b * c; wrong = (a + b) * c; }
      else if (f === 1) { expr = `(${a} + ${b}) × ${c}`; ans = (a + b) * c; wrong = a + b * c; }
      else if (f === 2) { expr = `${a} - ${b} ÷ ${c}`; ans = a - b / c; wrong = (a - b) / c; }
      else if (f === 3) { expr = `${a} × ${b} - ${c} × ${d}`; ans = a * b - c * d; if (ans < 0) { expr = `${c} × ${d} + ${a} × ${b}`; ans = a * b + c * d; } wrong = (a * b - c) * d; }
      else if (f === 4) { expr = `(${a} - ${b / c}) × ${c} + ${d}`; ans = (a - b / c) * c + d; wrong = a - b / c * c + d; }
      else { const dd = Math.min(d, a + b * c - 1); expr = `${a} + ${b} × ${c} - ${dd}`; ans = a + b * c - dd; wrong = (a + b) * c - dd; }
      return { q: '다음 식을 계산하면 얼마일까요?', ctx: expr, ans, choices: opts(ans, [wrong, ans + 10, ans - 10, ans + c]), exp: `곱셈·나눗셈을 먼저, ( )가 있으면 ( ) 안을 가장 먼저 계산해요. ${expr} = ${ans}` };
    },
  },
  // 약수의 개수
  divcount: {
    unit: '약수와 배수', sa: true,
    gen: r => [pick(r, NUMS_DIV)],
    build: ([n]) => { const ds = divisors(n); return { q: `${n}의 약수는 모두 몇 개일까요?`, ans: ds.length, choices: opts(ds.length, [ds.length - 1, ds.length + 1, ds.length + 2], v => `${v}개`), sa: String(ds.length), exp: `${n}의 약수: ${ds.join(', ')} → ${ds.length}개` }; },
  },
  // 약수가 아닌 것
  notdiv: {
    unit: '약수와 배수',
    gen: r => [pick(r, NUMS_DIV), ri(r, 0, 999)],
    build: ([n, k]) => {
      const dv = divisors(n).filter(x => x > 1 && x < n);
      const non = []; for (let i = 2; i < n && non.length < 6; i++) if (n % i) non.push(i);
      const bad = non[k % non.length]; const good = [0, 1, 2].map(j => dv[(k + j) % dv.length]);
      return { q: `다음 중 ${n}의 약수가 아닌 것은?`, ansS: String(bad), choices: [String(bad), ...new Set(good.map(String))], exp: `${n} ÷ ${j(bad, '은', '는')} 나누어떨어지지 않아요. ${n}의 약수: ${divisors(n).join(', ')}` };
    },
  },
  // 배수 고르기
  multiple: {
    unit: '약수와 배수',
    gen: r => [ri(r, 3, 9), ri(r, 3, 11)],
    build: ([k, m]) => {
      const ans = k * m; const others = [ans + 1, ans + 2, ans - 1, ans + k - 1].filter(v => v % k);
      return { q: `다음 중 ${k}의 배수는 어느 것일까요?`, ans, choices: opts(ans, others), exp: `${k} × ${m} = ${ans} 이므로 ${j(ans, '은', '는')} ${k}의 배수예요.` };
    },
  },
  // 최대공약수
  gcd: {
    unit: '약수와 배수', sa: true,
    gen: r => { const g = ri(r, 2, 9); let p = ri(r, 2, 7), q = ri(r, 2, 7); while (gcd(p, q) !== 1 || p === q) { p = ri(r, 2, 7); q = ri(r, 2, 8); } return [g * p, g * q]; },
    build: ([a, b]) => { const g = gcd(a, b), l = lcm(a, b); return { q: `${j(a, '과', '와')} ${b}의 최대공약수는?`, ans: g, choices: opts(g, [l, g * 2, g / 2 === Math.floor(g / 2) ? g / 2 : g + 1, 1]), sa: String(g), exp: `두 수를 모두 나누어떨어지게 하는 가장 큰 수 → ${g}` }; },
  },
  // 최소공배수
  lcm: {
    unit: '약수와 배수', sa: true,
    gen: r => { const g = ri(r, 2, 6); let p = ri(r, 2, 6), q = ri(r, 2, 7); while (gcd(p, q) !== 1 || p === q) { p = ri(r, 2, 6); q = ri(r, 2, 7); } return [g * p, g * q]; },
    build: ([a, b]) => { const g = gcd(a, b), l = lcm(a, b); return { q: `${j(a, '과', '와')} ${b}의 최소공배수는?`, ans: l, choices: opts(l, [a * b, g, l * 2, l + g]), sa: String(l), exp: `두 수의 공통인 배수 중 가장 작은 수 → ${l}` }; },
  },
  // 약분 (기약분수)
  reduce: {
    unit: '약분과 통분',
    gen: r => { const k = ri(r, 2, 8); let p = ri(r, 1, 8), q = ri(r, 2, 11); while (p >= q || gcd(p, q) !== 1) { p = ri(r, 1, 8); q = ri(r, 2, 11); } return [k * p, k * q]; },
    build: ([n, d]) => {
      const g = gcd(n, d), ans = fracRaw(n / g, d / g);
      const half = g % 2 === 0 && g > 2 ? fracRaw(n / 2, d / 2) : null;
      return { q: `${j(n + '/' + d, '을', '를')} 기약분수로 나타내면?`, ansS: ans, choices: [ans, ...[half, fracRaw(n / g + 1, d / g), fracRaw(d / g, n / g + d / g), fracRaw(Math.max(1, n / g - 1), d / g + 1)].filter(Boolean)].filter((v, i, a) => a.indexOf(v) === i && v !== '0/1').slice(0, 4), exp: `분모와 분자를 최대공약수 ${ro(g)} 나누면 ${ans}` };
    },
  },
  // 분수의 크기 비교 (통분) — O/X
  cmp: {
    unit: '약분과 통분', ox: true,
    gen: r => { let a, b, c, d; do { b = ri(r, 3, 12); d = ri(r, 3, 12); a = num(r, b); c = num(r, d); } while (b === d || a * d === b * c); return [a, b, c, d, ri(r, 0, 1)]; },
    build: ([a, b, c, d, flip]) => {
      const big = a * d > b * c, L = lcm(b, d);
      const q = flip ? `${j(a + '/' + b, '은', '는')} ${c}/${d}보다 작아요.` : `${j(a + '/' + b, '은', '는')} ${c}/${d}보다 커요.`;
      return { type: 'ox', q, answer: flip ? !big : big, exp: `통분하면 ${j(a * L / b + '/' + L, '과', '와')} ${c * L / d}/${L} → ${j(big ? `${a}/${b}` : `${c}/${d}`, '이', '가')} 더 커요.` };
    },
  },
  // 분모가 다른 분수의 덧셈
  fadd: {
    unit: '분수의 덧셈과 뺄셈',
    gen: r => { const D = [2, 3, 4, 5, 6, 8, 9, 10, 12]; let b, d; do { b = pick(r, D); d = pick(r, D); } while (b === d); return [num(r, b), b, num(r, d), d]; },
    build: ([a, b, c, d]) => {
      const L = lcm(b, d), n = a * L / b + c * L / d; const ans = fracStr(n, L);
      return { q: '다음을 계산하면?', ctx: `${a}/${b} + ${c}/${d}`, ansS: ans, choices: [ans, fracStr(a + c, b + d), fracStr(n + 1, L), fracStr(Math.max(1, n - 1), L), fracStr(a * d + c * b, b * d * 2)].filter((v, i, x) => x.indexOf(v) === i).slice(0, 4), exp: `분모를 ${ro(L)} 통분해서 더해요: ${a * L / b}/${L} + ${c * L / d}/${L} = ${eqs(fracRaw(n, L), ans)}` };
    },
  },
  // 분모가 다른 분수의 뺄셈
  fsub: {
    unit: '분수의 덧셈과 뺄셈',
    gen: r => { const D = [2, 3, 4, 5, 6, 8, 9, 10, 12]; let a, b, c, d; do { b = pick(r, D); d = pick(r, D); a = num(r, b); c = num(r, d); } while (b === d || a * d <= c * b); return [a, b, c, d]; },
    build: ([a, b, c, d]) => {
      const L = lcm(b, d), n = a * L / b - c * L / d; const ans = fracStr(n, L);
      return { q: '다음을 계산하면?', ctx: `${a}/${b} - ${c}/${d}`, ansS: ans, choices: [ans, Math.abs(a - c) ? fracStr(Math.abs(a - c), Math.abs(b - d) || 1) : null, fracStr(n + 1, L), fracStr(n * 2, L), fracStr(n, L * 2)].filter((v, i, x) => v && x.indexOf(v) === i).slice(0, 4), exp: `분모를 ${ro(L)} 통분해서 빼요: ${a * L / b}/${L} - ${c * L / d}/${L} = ${ans}` };
    },
  },
  // 분수 × 자연수
  fmuln: {
    unit: '분수의 곱셈',
    gen: r => { const b = ri(r, 3, 12); return [num(r, b), b, ri(r, 2, 9)]; },
    build: ([a, b, n]) => { const ans = fracStr(a * n, b); return { q: '다음을 계산하면?', ctx: `${a}/${b} × ${n}`, ansS: ans, choices: [ans, fracStr(a * n, b * n), fracStr(a, b * n), fracStr(a + n, b), fracStr(a * n + 1, b)].filter((v, i, x) => x.indexOf(v) === i).slice(0, 4), exp: `분자에 자연수를 곱해요: ${a} × ${n} = ${a * n} → ${eqs(fracRaw(a * n, b), ans)}` }; },
  },
  // 분수 × 분수
  fmul: {
    unit: '분수의 곱셈',
    gen: r => { const b = ri(r, 2, 9), d = ri(r, 2, 9); return [num(r, b), b, num(r, d), d]; },
    build: ([a, b, c, d]) => { const ans = fracStr(a * c, b * d); return { q: '다음을 계산하면?', ctx: `${a}/${b} × ${c}/${d}`, ansS: ans, choices: [ans, fracStr(a + c, b + d), fracStr(a * d, b * c), fracStr(a * c, b + d), fracStr(a * c + 1, b * d)].filter((v, i, x) => x.indexOf(v) === i).slice(0, 4), exp: `분자끼리, 분모끼리 곱해요: ${a}×${c} / ${b}×${d} = ${eqs(fracRaw(a * c, b * d), ans)}` }; },
  },
  // 소수의 곱셈 (값×10 또는 ×100 정수로 저장)
  dmul: {
    unit: '소수의 곱셈', sa: true,
    gen: r => { const f = ri(r, 0, 2); if (f === 0) return [0, rnz(r, 11, 99), ri(r, 2, 9)]; if (f === 1) return [1, ri(r, 1, 9), ri(r, 1, 9)]; return [2, rnz(r, 11, 49), ri(r, 2, 9)]; },
    build: ([f, x, y]) => {
      let expr, v, k, w1, w2;
      if (f === 0) { expr = `${decStr(x, 1)} × ${y}`; v = x * y; k = 1; }             // 1.2 × 3
      else if (f === 1) { expr = `${decStr(x, 1)} × ${decStr(y, 1)}`; v = x * y; k = 2; } // 0.4 × 0.7
      else { expr = `${decStr(x, 1)} × ${decStr(y, 1)}`; v = x * y; k = 2; }              // 2.3 × 0.6
      const ans = decStr(v, k); w1 = decStr(v, k - 1 >= 0 ? k - 1 : 0); w2 = decStr(v, k + 1);
      return { q: '다음을 계산하면?', ctx: expr, ansS: ans, choices: [ans, w1, w2, decStr(v + (k === 1 ? 1 : 10), k)].filter((s, i, a) => a.indexOf(s) === i).slice(0, 4), sa: ans, exp: `자연수처럼 곱한 뒤 소수점 아래 자리 수만큼 소수점을 찍어요: ${expr} = ${ans}` };
    },
  },
  // 수의 범위
  range: {
    unit: '수의 범위와 어림하기',
    gen: r => [ri(r, 0, 3), ri(r, 15, 80), ri(r, 3, 9), ri(r, 0, 999)],
    build: ([t, A, w, k]) => {
      const B = A + w; const names = ['이상', '이하', '초과', '미만'];
      let lo, hi, txt;
      if (t === 0) { txt = `${A} 이상 ${B} 미만`; lo = A; hi = B - 1; }
      else if (t === 1) { txt = `${A} 초과 ${B} 이하`; lo = A + 1; hi = B; }
      else if (t === 2) { txt = `${A} 이상 ${B} 이하`; lo = A; hi = B; }
      else { txt = `${A} 초과 ${B} 미만`; lo = A + 1; hi = B - 1; }
      const ins = lo + (k % (hi - lo + 1));
      const outs = [lo - 1, hi + 1, lo - 3, hi + 4].filter(v => v < lo || v > hi);
      return { q: `다음 중 ${txt}인 수는 어느 것일까요?`, ans: ins, choices: opts(ins, outs), exp: `이상·이하는 그 수를 포함하고, 초과·미만은 포함하지 않아요. ${txt}인 수는 ${lo}부터 ${hi}까지예요.` };
    },
  },
  // 어림하기 (올림·버림·반올림)
  round: {
    unit: '수의 범위와 어림하기', sa: true,
    gen: r => [ri(r, 0, 2), pick(r, [10, 100, 1000]), ri(r, 1012, 9987)],
    build: ([t, u, n]) => {
      const up = Math.ceil(n / u) * u, down = Math.floor(n / u) * u, rd = Math.round(n / u) * u;
      const name = ['올림', '버림', '반올림'][t], ans = [up, down, rd][t];
      return { q: `${j(comma(n), '을', '를')} ${name}하여 ${PLACE[u]}의 자리까지 나타내면?`, ans, choices: opts(ans, [up, down, rd, ans + u, ans - u, Math.round(n / (u * 10)) * u * 10], comma), sa: String(ans), exp: `${name}: ${PLACE[u]}의 자리 아래 수를 ${t === 0 ? '올려요' : t === 1 ? '버려요' : '보고 5 이상이면 올리고 4 이하면 버려요'} → ${comma(ans)}` };
    },
  },
  // 다각형의 넓이
  area: {
    unit: '다각형의 둘레와 넓이', sa: true,
    gen: r => { const sh = ri(r, 0, 5); let a = ri(r, 4, 15), b = ri(r, 2, 12), c = ri(r, 2, a - 1); if (sh === 3 || sh === 5) { if ((a * b) % 2) b++; } if (sh === 4 && ((a + c) * b) % 2) b++; return [sh, a, b, c]; },
    build: ([sh, a, b, c]) => {
      let q, ans, wrong, how;
      if (sh === 0) { q = `가로 ${a} cm, 세로 ${b} cm인 직사각형의 넓이는?`; ans = a * b; wrong = (a + b) * 2; how = '가로 × 세로'; }
      else if (sh === 1) { q = `한 변이 ${a} cm인 정사각형의 넓이는?`; ans = a * a; wrong = a * 4; how = '한 변 × 한 변'; }
      else if (sh === 2) { q = `밑변이 ${a} cm, 높이가 ${b} cm인 평행사변형의 넓이는?`; ans = a * b; wrong = a * b / 2; how = '밑변 × 높이'; }
      else if (sh === 3) { q = `밑변이 ${a} cm, 높이가 ${b} cm인 삼각형의 넓이는?`; ans = a * b / 2; wrong = a * b; how = '밑변 × 높이 ÷ 2'; }
      else if (sh === 4) { q = `윗변 ${c} cm, 아랫변 ${a} cm, 높이 ${b} cm인 사다리꼴의 넓이는?`; ans = (a + c) * b / 2; wrong = (a + c) * b; how = '(윗변 + 아랫변) × 높이 ÷ 2'; }
      else { q = `두 대각선이 ${a} cm, ${b} cm인 마름모의 넓이는?`; ans = a * b / 2; wrong = a * b; how = '한 대각선 × 다른 대각선 ÷ 2'; }
      return { q, ans, choices: opts(ans, [wrong, ans + a, ans - b], v => `${comma(v)} cm²`), sa: String(ans), exp: `${how} = ${comma(ans)} cm²` };
    },
  },
  // 둘레
  perim: {
    unit: '다각형의 둘레와 넓이', sa: true,
    gen: r => [ri(r, 0, 1), pick(r, [3, 4, 5, 6, 8]), ri(r, 3, 15), ri(r, 2, 12)],
    build: ([t, n, a, b]) => {
      if (t === 0) { const ans = n * a; return { q: `한 변이 ${a} cm인 ${POLY[n]}의 둘레는?`, ans, choices: opts(ans, [a * (n - 1), a * (n + 1), a * a], v => `${v} cm`), sa: String(ans), exp: `${j(POLY[n], '은', '는')} 변이 ${n}개이고 길이가 모두 같아요: ${a} × ${n} = ${ans} cm` }; }
      const ans = (a + b) * 2; return { q: `가로 ${a} cm, 세로 ${b} cm인 직사각형의 둘레는?`, ans, choices: opts(ans, [a + b, a * b, (a + b) * 4], v => `${v} cm`), sa: String(ans), exp: `(가로 + 세로) × 2 = (${a} + ${b}) × 2 = ${ans} cm` };
    },
  },
  // 평균
  avg: {
    unit: '평균과 가능성', sa: true,
    gen: r => { const n = ri(r, 3, 5), m = ri(r, 4, 30); const xs = []; let tot = 0; for (let i = 0; i < n - 1; i++) { const x = m + ri(r, -5, 5); xs.push(Math.max(1, x)); tot += xs[i]; } const last = m * n - tot; if (last < 1) return [3, 10, 12, 14]; return [n, ...xs, last]; },
    build: ([n, ...xs]) => { const s = xs.reduce((a, b) => a + b, 0), ans = s / xs.length; return { q: `다음 수들의 평균은 얼마일까요?`, ctx: xs.join(', '), ans, choices: opts(ans, [s, ans + 2, ans - 1, Math.max(...xs)]), sa: String(ans), exp: `(자료 값을 모두 더한 수) ÷ (자료 수) = ${s} ÷ ${xs.length} = ${ans}` }; },
  },
  // 규칙과 대응
  corr: {
    unit: '규칙과 대응', sa: true,
    gen: r => [ri(r, 0, PAIRS.length - 1), ri(r, 3, 15)],
    build: ([i, n]) => {
      const [one, what, k, unit] = PAIRS[i]; const ans = k * n; const thing = one.replace(/ 1.*$/, '');
      return { q: `${one}에 ${j(what, '이', '가')} ${k}개씩 있어요. ${thing} ${n}${unit}에는 ${j(what, '이', '가')} 모두 몇 개 있을까요?`, ans, choices: opts(ans, [k + n, ans + k, ans - k], v => `${v}개`), sa: String(ans), exp: `(${what} 수) = (${thing === what ? unit : thing} 수) × ${k} → ${n} × ${k} = ${ans}` };
    },
  },
  // 가능성
  prob: {
    unit: '평균과 가능성',
    gen: r => [ri(r, 0, 9)],
    build: ([i]) => {
      const L = [
        ['주사위를 한 번 굴릴 때 7의 눈이 나올 가능성', '0', '주사위에는 1부터 6까지만 있어서 불가능해요.'],
        ['주사위를 한 번 굴릴 때 6 이하의 눈이 나올 가능성', '1', '주사위 눈은 모두 6 이하라서 확실해요.'],
        ['주사위를 한 번 굴릴 때 짝수의 눈이 나올 가능성', '1/2', '짝수(2, 4, 6)와 홀수(1, 3, 5)가 3개씩이라 반반이에요.'],
        ['동전을 한 번 던질 때 그림 면이 나올 가능성', '1/2', '그림 면과 숫자 면 두 가지 중 하나라서 반반이에요.'],
        ['흰 공만 4개 든 주머니에서 공을 꺼낼 때 흰 공일 가능성', '1', '흰 공만 있으니 확실해요.'],
        ['흰 공만 4개 든 주머니에서 공을 꺼낼 때 검은 공일 가능성', '0', '검은 공이 없으니 불가능해요.'],
        ['빨간 공 2개, 파란 공 2개 든 주머니에서 빨간 공을 꺼낼 가능성', '1/2', '빨간 공과 파란 공의 수가 같아 반반이에요.'],
        ['내일 해가 동쪽에서 뜰 가능성', '1', '해는 항상 동쪽에서 떠요. 확실해요.'],
        ['12월 다음에 13월이 올 가능성', '0', '13월은 없어요. 불가능해요.'],
        ['절반은 빨간색, 절반은 노란색인 회전판을 돌릴 때 빨간색에 멈출 가능성', '1/2', '빨간색과 노란색의 넓이가 같아 반반이에요.'],
      ][i];
      return { q: `${L[0]}을 수로 나타내면?`, ansS: L[1], choices: ['0', '1/2', '1', '1/4'], exp: L[2] };
    },
  },
};

// ---------- 5학년 2학기 (비상 · 2022 개정) 단원 문제 ----------
const U1 = '수의 범위와 어림하기', U2 = '분수의 곱셈', U3 = '합동과 대칭', U4 = '소수의 곱셈', U5 = '직육면체와 정육면체', U6 = '평균과 가능성';
const mixS = (w, a, b) => `${j(w, '과', '와')} ${a}/${b}`;                 // 대분수 글자: 2와 1/3
const uniq = a => a.filter((v, i) => v !== null && v !== undefined && a.indexOf(v) === i);
const DEC_M = { 1: '10', 2: '100', 3: '1000', '-1': '0.1', '-2': '0.01', '-3': '0.001' };
Object.assign(K, {
  // ── 1. 수의 범위와 어림하기 ──
  rangecnt: {
    unit: U1, sa: true,
    gen: r => [ri(r, 0, 3), ri(r, 10, 60), ri(r, 4, 12)],
    build: ([t, A, w]) => {
      const B = A + w;
      const txt = [`${A} 이상 ${B} 미만`, `${A} 초과 ${B} 이하`, `${A} 이상 ${B} 이하`, `${A} 초과 ${B} 미만`][t];
      const lo = t === 0 || t === 2 ? A : A + 1, hi = t === 1 || t === 2 ? B : B - 1, ans = hi - lo + 1;
      return { q: `${txt}인 자연수는 모두 몇 개일까요?`, ans, choices: opts(ans, [w, w + 1, w - 1, w + 2], v => `${v}개`), sa: String(ans), exp: `${txt}인 자연수는 ${lo}부터 ${hi}까지 → ${ans}개` };
    },
  },
  rangelife: {
    unit: U1,
    gen: r => { const t = ri(r, 0, 3); const L = [pick(r, [120, 125, 130, 135, 140]), ri(r, 6, 9), pick(r, [15, 20, 23, 25]), ri(r, 8, 15)][t]; return [t, L, ri(r, 0, 99)]; },
    build: ([t, L, k]) => {
      const S = [
        { q: `키가 ${L} cm 이상인 어린이만 탈 수 있는 놀이기구가 있어요. 이 놀이기구를 탈 수 있는 키는?`, ok: [0, 1, 3, 7, 12], no: [-1, -2, -5, -9], u: 'cm', rule: `${L} cm 이상은 ${L} cm를 포함해요.` },
        { q: `${L}살 미만 어린이는 입장료가 무료예요. 무료로 들어갈 수 있는 나이는?`, ok: [-1, -2, -3, -5], no: [0, 1, 3], u: '살', rule: `${L}살 미만에는 ${L}살이 들어가지 않아요.` },
        { q: `짐의 무게가 ${L} kg을 초과하면 돈을 더 내야 해요. 돈을 더 내야 하는 짐의 무게는?`, ok: [1, 2, 4, 7], no: [0, -1, -3], u: 'kg', rule: `${L} kg 초과에는 ${L} kg이 들어가지 않아요.` },
        { q: `${L}명 이하만 탈 수 있는 엘리베이터가 있어요. 한 번에 탈 수 있는 사람 수는?`, ok: [0, -1, -2, -4], no: [1, 2, 4], u: '명', rule: `${L}명 이하는 ${L}명을 포함해요.` },
      ][t];
      const U = v => (S.u === 'cm' || S.u === 'kg') ? `${v} ${S.u}` : `${v}${S.u}`;
      const right = U(L + S.ok[k % S.ok.length]);
      return { q: S.q, ansS: right, choices: [right, ...S.no.slice(0, 3).map(d => U(L + d))], exp: S.rule };
    },
  },
  roundlife: {
    unit: U1, sa: true,
    gen: r => [ri(r, 0, 3), ri(r, 101, 989)],
    build: ([t, n]) => {
      if (t === 0) { const ans = Math.ceil(n / 10); return { q: `귤 ${n}개를 한 상자에 10개씩 모두 담으려고 해요. 상자는 적어도 몇 개 필요할까요?`, ans, choices: opts(ans, [Math.floor(n / 10), ans + 1, ans - 2], v => `${v}개`), sa: String(ans), exp: `남는 귤도 담아야 하니 올림해요: ${n} → ${comma(ans * 10)} → ${ans}상자` }; }
      if (t === 1) { const N = n * 10, ans = Math.floor(N / 1000); return { q: `동전 ${comma(N)}원을 1000원짜리 지폐로 바꾸면 최대 몇 장까지 바꿀 수 있을까요?`, ans, choices: opts(ans, [ans + 1, ans - 1, Math.round(N / 100)], v => `${v}장`), sa: String(ans), exp: `1000원이 안 되는 돈은 바꿀 수 없으니 버림해요: ${comma(N)} → ${comma(ans * 1000)} → ${ans}장` }; }
      if (t === 2) { const N = n * 10 + (n % 10), ans = Math.floor(N / 100); return { q: `사탕 ${comma(N)}개를 한 봉지에 100개씩 담아 팔아요. 팔 수 있는 봉지는 최대 몇 봉지일까요?`, ans, choices: opts(ans, [ans + 1, ans - 1, Math.round(N / 10)], v => `${v}봉지`), sa: String(ans), exp: `100개가 안 되는 사탕은 봉지에 못 담으니 버림해요 → ${ans}봉지` }; }
      const N = n * 10 + (n % 7), ans = Math.round(N / 100) * 100;
      return { q: `어느 날 박물관 관람객이 ${comma(N)}명이었어요. 반올림하여 백의 자리까지 나타내면 몇 명일까요?`, ans, choices: opts(ans, [Math.ceil(N / 100) * 100, Math.floor(N / 100) * 100, ans + 100, Math.round(N / 1000) * 1000], v => `${comma(v)}명`), sa: String(ans), exp: `십의 자리 숫자를 보고 5 이상이면 올리고 4 이하면 버려요 → ${comma(ans)}명` };
    },
  },
  rounddec: {
    unit: U1, sa: true,
    gen: r => [ri(r, 0, 2), ri(r, 1001, 9999), ri(r, 1, 2)],
    build: ([t, v, p]) => {
      const base = 10 ** (3 - p);
      const up = Math.ceil(v / base), down = Math.floor(v / base), rd = Math.round(v / base);
      const name = ['올림', '버림', '반올림'][t], ans = [up, down, rd][t];
      const f = x => decStr(x, p), n = decStr(v, 3);
      return { q: `${j(n, '을', '를')} ${name}하여 소수 ${['', '첫째', '둘째'][p]} 자리까지 나타내면?`, ansS: f(ans), choices: uniq([f(ans), f(up), f(down), f(rd), f(ans + 1), f(Math.max(1, ans - 1))]).slice(0, 4), sa: f(ans), exp: `${name}: 소수 ${['', '첫째', '둘째'][p]} 자리 아래 수를 ${t === 0 ? '올려요' : t === 1 ? '버려요' : '보고 5 이상이면 올리고 4 이하면 버려요'} → ${f(ans)}` };
    },
  },
  roundrev: {
    unit: U1, sa: true,
    gen: r => [ri(r, 3, 98), ri(r, 0, 1)],
    build: ([a, big]) => {
      const T = a * 10, ans = big ? T + 4 : T - 5;
      return { q: `반올림하여 십의 자리까지 나타내면 ${j(T, '이', '가')} 되는 자연수 중에서 가장 ${big ? '큰' : '작은'} 수는?`, ans, choices: opts(ans, big ? [T + 5, T + 9, T] : [T - 4, T - 10, T - 6]), sa: String(ans), exp: `반올림해서 ${j(T, '이', '가')} 되는 수는 ${T - 5}부터 ${T + 4}까지예요.` };
    },
  },
  roundox: {
    unit: U1, ox: true,
    gen: r => [ri(r, 1012, 9987), ri(r, 0, 1)],
    build: ([n, t]) => {
      const up = Math.ceil(n / 100) * 100, down = Math.floor(n / 100) * 100, rd = Math.round(n / 100) * 100;
      const other = t ? down : up, oname = t ? '버림' : '올림';
      return { type: 'ox', q: `${j(comma(n), '을', '를')} ${oname}하여 백의 자리까지 나타낸 수와 반올림하여 백의 자리까지 나타낸 수는 같아요.`, answer: other === rd, exp: `${oname}: ${comma(other)}, 반올림: ${comma(rd)}` };
    },
  },
  // ── 2. 분수의 곱셈 ──
  nmulf: {
    unit: U2,
    gen: r => { const b = ri(r, 3, 12); return [ri(r, 2, 9), num(r, b), b]; },
    build: ([n, a, b]) => { const ans = fracStr(n * a, b); return { q: '다음을 계산하면?', ctx: `${n} × ${a}/${b}`, ansS: ans, choices: uniq([ans, fracStr(a, n * b), fracStr(n + a, b), fracStr(n * a, n * b), fracStr(n * a + 1, b)]).slice(0, 4), exp: `자연수와 분자를 곱해요: ${n} × ${a} = ${n * a} → ${eqs(fracRaw(n * a, b), ans)}` }; },
  },
  unitmul: {
    unit: U2,
    gen: r => { let a = ri(r, 2, 9), b = ri(r, 2, 9); return [a, b]; },
    build: ([a, b]) => { const ans = fracRaw(1, a * b); return { q: '다음을 계산하면?', ctx: `1/${a} × 1/${b}`, ansS: ans, choices: uniq([ans, fracRaw(1, a + b), fracRaw(2, a * b), fracRaw(1, Math.max(a, b)), fracRaw(2, a + b)]).slice(0, 4), exp: `단위분수끼리의 곱은 분모끼리 곱해요: 1/(${a}×${b}) = ${ans}` }; },
  },
  mixmuln: {
    unit: U2,
    gen: r => { const b = ri(r, 2, 7); return [ri(r, 1, 3), num(r, b), b, ri(r, 2, 5)]; },
    build: ([w, a, b, n]) => {
      const num = (w * b + a) * n, ans = fracStr(num, b);
      return { q: '다음을 계산하면?', ctx: `${mixS(w, a, b)} × ${n}`, ansS: ans, choices: uniq([ans, fracStr(w * n * b + a, b), fracStr(num, b * n), fracStr(num + b, b), fracStr(Math.max(1, num - 1), b)]).slice(0, 4), exp: `대분수를 가분수로 바꿔서 곱해요: ${w * b + a}/${b} × ${n} = ${eqs(fracRaw(num, b), ans)}` };
    },
  },
  mixmul: {
    unit: U2,
    gen: r => { const b = ri(r, 2, 5), d = ri(r, 2, 5); return [ri(r, 1, 2), num(r, b), b, ri(r, 1, 2), num(r, d), d]; },
    build: ([w1, a, b, w2, c, d]) => {
      const n1 = w1 * b + a, n2 = w2 * d + c, ans = fracStr(n1 * n2, b * d);
      return { q: '다음을 계산하면?', ctx: `${mixS(w1, a, b)} × ${mixS(w2, c, d)}`, ansS: ans, choices: uniq([ans, fracStr(w1 * w2 * b * d + a * c, b * d), fracStr(n1 * n2, b + d), fracStr(n1 * n2 + b, b * d), fracStr(n1 + n2, b * d)]).slice(0, 4), exp: `가분수로 바꿔서 분자끼리, 분모끼리 곱해요: ${n1}/${b} × ${n2}/${d} = ${eqs(fracRaw(n1 * n2, b * d), ans)}` };
    },
  },
  fmul3: {
    unit: U2,
    gen: r => { const b = ri(r, 2, 6), d = ri(r, 2, 6), f = ri(r, 2, 6); return [num(r, b), b, num(r, d), d, num(r, f), f]; },
    build: ([a, b, c, d, e, f]) => { const ans = fracStr(a * c * e, b * d * f); return { q: '다음을 계산하면?', ctx: `${a}/${b} × ${c}/${d} × ${e}/${f}`, ansS: ans, choices: uniq([ans, fracStr(a + c + e, b + d + f), fracStr(a * c * e, b + d + f), fracStr(a * c * e + 1, b * d * f), fracStr(a * c, b * d)]).slice(0, 4), exp: `세 분수도 분자끼리, 분모끼리 곱해요: ${eqs(fracRaw(a * c * e, b * d * f), ans)}` }; },
  },
  fword: {
    unit: U2, sa: true,
    gen: r => { const t = ri(r, 0, 3); const B = [[2, 3, 4, 5, 6], [2, 3, 4, 5, 6, 8], [3, 4, 6, 8, 12], [2, 4, 5, 10, 20, 25]][t]; const b = pick(r, B); return [t, num(r, b), b, ri(r, 2, 6)]; },
    build: ([t, a, b, m]) => {
      const S = [[`우리 반 학생 ${b * m}명 중 ${j(a + '/' + b, '이', '가')} 안경을 썼어요. 안경을 쓴 학생은 몇 명일까요?`, b * m, '명'], [`귤 ${b * m}개 중 ${j(a + '/' + b, '을', '를')} 먹었어요. 먹은 귤은 몇 개일까요?`, b * m, '개'], [`하루 24시간 중 ${a}/${b}만큼 잠을 잤어요. 잠을 잔 시간은 몇 시간일까요?`, 24, '시간'], [`1 m(100 cm)의 ${j(a + '/' + b, '은', '는')} 몇 cm일까요?`, 100, 'cm']][t];
      const ans = S[1] * a / b;
      return { q: S[0], ans, choices: opts(ans, [S[1] / b, S[1] - ans, ans + a, ans * 2].filter(v => Number.isInteger(v)), v => `${v}${S[2] === 'cm' ? ' cm' : S[2]}`), sa: String(ans), exp: `${S[1]} × ${a}/${b} = ${ans}${S[2] === 'cm' ? ' cm' : S[2]}` };
    },
  },
  fwordm: {
    unit: U2,
    gen: r => { const b = ri(r, 2, 9), d = ri(r, 2, 6); return [num(r, b), b, num(r, d), d]; },
    build: ([a, b, c, d]) => { const ans = fracStr(a * c, b * d) + ' m'; return { q: `길이가 ${a}/${b} m인 끈의 ${c}/${d}만큼 사용했어요. 사용한 끈은 몇 m일까요?`, ansS: ans, choices: uniq([ans, fracStr(a + c, b + d) + ' m', fracStr(a * d, b * c) + ' m', fracStr(a * c, b + d) + ' m', fracStr(a * c + 1, b * d) + ' m']).slice(0, 4), exp: `${a}/${b} × ${c}/${d} = ${eqs(fracRaw(a * c, b * d), ans)}` }; },
  },
  fmulox: {
    unit: U2, ox: true,
    gen: r => { const b = ri(r, 2, 9); return [ri(r, 2, 20), ri(r, 0, 2), num(r, b), b]; },
    build: ([n, w, a, b]) => {
      const f = w ? mixS(w, a, b) : `${a}/${b}`, big = w >= 1;
      return { type: 'ox', q: `${n} × ${f}의 계산 결과는 ${n}보다 커요.`, answer: big, exp: big ? `1보다 큰 수를 곱하면 처음 수보다 커져요.` : `1보다 작은 진분수를 곱하면 처음 수보다 작아져요.` };
    },
  },
  // ── 3. 합동과 대칭 ──
  congside: {
    unit: U3, sa: true,
    gen: r => { let a, b, c; do { a = ri(r, 3, 12); b = ri(r, 3, 12); c = ri(r, 3, 12); } while (c >= a + b || a >= b + c || b >= a + c); return [a, b, c, ri(r, 0, 2)]; },
    build: ([a, b, c, k]) => {
      const S = [['ㄹㅁ', a, 'ㄱㄴ'], ['ㅁㅂ', b, 'ㄴㄷ'], ['ㅂㄹ', c, 'ㄷㄱ']][k];
      return { q: `삼각형 ㄱㄴㄷ과 삼각형 ㄹㅁㅂ은 서로 합동이에요. 변 ${S[0]}은 몇 cm일까요?`, ctx: `대응점 ㄱ↔ㄹ, ㄴ↔ㅁ, ㄷ↔ㅂ · 변 ㄱㄴ ${a} cm · 변 ㄴㄷ ${b} cm · 변 ㄷㄱ ${c} cm`, ans: S[1], choices: opts(S[1], [a, b, c, S[1] * 2], v => `${v} cm`), sa: String(S[1]), exp: `합동인 도형에서 대응변의 길이는 같아요. 변 ${S[0]}의 대응변은 변 ${S[2]} → ${S[1]} cm` };
    },
  },
  congangle: {
    unit: U3, sa: true,
    gen: r => { const x = ri(r, 3, 10) * 10, y = ri(r, 3, 9) * 10; return x + y >= 160 ? [50, 60, ri(r, 0, 1)] : [x, y, ri(r, 0, 1)]; },
    build: ([x, y, k]) => {
      const z = 180 - x - y;
      const ask = k ? ['ㄹㅁㅂ', y, 'ㄱㄴㄷ'] : ['ㅁㄹㅂ', x, 'ㄴㄱㄷ'];
      return { q: `삼각형 ㄱㄴㄷ과 삼각형 ㄹㅁㅂ은 서로 합동이에요. 각 ${ask[0]}은 몇 도일까요?`, ctx: `대응점 ㄱ↔ㄹ, ㄴ↔ㅁ, ㄷ↔ㅂ · 각 ㄴㄱㄷ ${x}° · 각 ㄱㄴㄷ ${y}° · 각 ㄱㄷㄴ ${z}°`, ans: ask[1], choices: opts(ask[1], [x, y, z, 180 - ask[1]], v => `${v}°`), sa: String(ask[1]), exp: `합동인 도형에서 대응각의 크기는 같아요. 각 ${ask[0]}의 대응각은 각 ${ask[2]} → ${ask[1]}°` };
    },
  },
  congangle2: {
    unit: U3, sa: true,
    gen: r => { const x = ri(r, 3, 9) * 10, y = ri(r, 3, 8) * 10; return x + y >= 160 ? [60, 70] : [x, y]; },
    build: ([x, y]) => {
      const z = 180 - x - y;
      return { q: `삼각형 ㄱㄴㄷ과 삼각형 ㄹㅁㅂ은 서로 합동이에요. 각 ㄹㅂㅁ은 몇 도일까요?`, ctx: `대응점 ㄱ↔ㄹ, ㄴ↔ㅁ, ㄷ↔ㅂ · 각 ㄴㄱㄷ ${x}° · 각 ㄹㅁㅂ ${y}°`, ans: z, choices: opts(z, [x, y, 180 - x, 360 - x - y], v => `${v}°`), sa: String(z), exp: `각 ㄹㅁㅂ = 각 ㄱㄴㄷ = ${y}°. 삼각형의 세 각의 합은 180°이므로 180° - ${x}° - ${y}° = ${z}°` };
    },
  },
  congperim: {
    unit: U3, sa: true,
    gen: r => [ri(r, 3, 12), ri(r, 3, 12), ri(r, 3, 12), ri(r, 3, 12)],
    build: ([a, b, c, d]) => { const ans = a + b + c + d; return { q: `사각형 ㄱㄴㄷㄹ과 사각형 ㅁㅂㅅㅇ은 서로 합동이에요. 사각형 ㅁㅂㅅㅇ의 둘레는 몇 cm일까요?`, ctx: `사각형 ㄱㄴㄷㄹ의 네 변: ${a} cm, ${b} cm, ${c} cm, ${d} cm`, ans, choices: opts(ans, [ans * 2, a + b, a * b], v => `${v} cm`), sa: String(ans), exp: `합동인 두 도형은 대응변의 길이가 같아서 둘레도 같아요: ${a} + ${b} + ${c} + ${d} = ${ans} cm` }; },
  },
  axes: {
    unit: U3, sa: true,
    gen: r => [ri(r, 0, 7)],
    build: ([i]) => { const [nm, n] = [['정삼각형', 3], ['정사각형', 4], ['정오각형', 5], ['정육각형', 6], ['정팔각형', 8], ['직사각형', 2], ['마름모', 2], ['이등변삼각형', 1]][i]; return { q: `${nm}의 대칭축은 모두 몇 개일까요?`, ans: n, choices: opts(n, [n + 1, n * 2, n - 1, 0], v => `${v}개`), sa: String(n), exp: `${nm}의 대칭축은 ${n}개예요.` }; },
  },
  pointox: {
    unit: U3, ox: true,
    gen: r => [ri(r, 0, 10)],
    build: ([i]) => { const [nm, t, why] = [['정삼각형', false, '180° 돌리면 꼭짓점이 아래로 가서 겹치지 않아요.'], ['정사각형', true, '가운데 점을 중심으로 180° 돌리면 겹쳐요.'], ['정오각형', false, '변이 홀수 개인 정다각형은 점대칭도형이 아니에요.'], ['정육각형', true, '변이 짝수 개인 정다각형은 점대칭도형이에요.'], ['정팔각형', true, '변이 짝수 개인 정다각형은 점대칭도형이에요.'], ['직사각형', true, '두 대각선이 만나는 점이 대칭의 중심이에요.'], ['마름모', true, '두 대각선이 만나는 점이 대칭의 중심이에요.'], ['평행사변형', true, '두 대각선이 만나는 점을 중심으로 180° 돌리면 겹쳐요.'], ['이등변삼각형', false, '삼각형은 점대칭도형이 될 수 없어요.'], ['원', true, '원의 중심이 대칭의 중심이에요.'], ['직각삼각형', false, '삼각형은 점대칭도형이 될 수 없어요.']][i]; return { type: 'ox', q: `${j(nm, '은', '는')} 점대칭도형이에요.`, answer: t, exp: why }; },
  },
  lineox: {
    unit: U3, ox: true,
    gen: r => [ri(r, 0, 8)],
    build: ([i]) => { const [nm, t, why] = [['정삼각형', true, '대칭축이 3개 있어요.'], ['직사각형', true, '대칭축이 2개 있어요.'], ['마름모', true, '대각선이 대칭축이에요.'], ['평행사변형', false, '어느 직선으로 접어도 완전히 겹치지 않아요.'], ['이등변삼각형', true, '대칭축이 1개 있어요.'], ['정오각형', true, '대칭축이 5개 있어요.'], ['원', true, '대칭축이 셀 수 없이 많아요.'], ['정육각형', true, '대칭축이 6개 있어요.'], ['세 변의 길이가 모두 다른 삼각형', false, '어느 직선으로 접어도 완전히 겹치지 않아요.']][i]; return { type: 'ox', q: `${j(nm, '은', '는')} 선대칭도형이에요.`, answer: t, exp: why }; },
  },
  symdist: {
    unit: U3, sa: true,
    gen: r => [ri(r, 0, 3), ri(r, 2, 15)],
    build: ([k, x]) => {
      const S = [
        [`선대칭도형에서 점 ㄱ의 대응점은 점 ㄴ이에요. 점 ㄱ에서 대칭축까지의 거리가 ${x} cm일 때, 점 ㄴ에서 대칭축까지의 거리는?`, x, '대응점에서 대칭축까지의 거리는 서로 같아요.'],
        [`선대칭도형에서 점 ㄱ의 대응점은 점 ㄴ이에요. 점 ㄱ에서 대칭축까지의 거리가 ${x} cm일 때, 선분 ㄱㄴ의 길이는?`, x * 2, '대칭축은 대응점을 이은 선분을 똑같이 둘로 나눠요.'],
        [`점대칭도형에서 대칭의 중심에서 점 ㄱ까지의 거리가 ${x} cm예요. 대칭의 중심에서 점 ㄱ의 대응점까지의 거리는?`, x, '대칭의 중심에서 각 대응점까지의 거리는 같아요.'],
        [`점대칭도형에서 대칭의 중심에서 점 ㄱ까지의 거리가 ${x} cm예요. 점 ㄱ과 그 대응점을 이은 선분의 길이는?`, x * 2, '대칭의 중심은 대응점을 이은 선분을 똑같이 둘로 나눠요.'],
      ][k];
      return { q: S[0], ans: S[1], choices: opts(S[1], [x, x * 2, x / 2 === Math.floor(x / 2) ? x / 2 : x + 2, x * 4], v => `${v} cm`), sa: String(S[1]), exp: S[2] };
    },
  },
  letters: {
    unit: U3,
    gen: r => [ri(r, 0, 1), ri(r, 0, 99), ri(r, 0, 99)],
    build: ([k, a, b]) => {
      const YES = k ? ['H', 'N', 'S', 'Z', 'O', 'X'] : ['A', 'M', 'T', 'U', 'V', 'W', 'Y'];
      const NO = k ? ['A', 'C', 'F', 'K', 'L', 'M', 'T', 'U', 'V', 'Y'] : ['F', 'G', 'J', 'L', 'N', 'P', 'R', 'S', 'Z'];
      const ans = YES[a % YES.length]; const ws = [0, 1, 2].map(i => NO[(b + i * 3) % NO.length]);
      return { q: `다음 중 ${k ? '점대칭도형' : '선대칭도형'}인 알파벳은 어느 것일까요?`, ansS: ans, choices: uniq([ans, ...ws]), exp: k ? `${j(ans, '을', '를')} 가운데 점을 중심으로 180° 돌리면 처음 모양과 겹쳐요.` : `${j(ans, '은', '는')} 세로로 반을 접으면 완전히 겹쳐요.` };
    },
  },
  // ── 4. 소수의 곱셈 ──
  dmuln: {
    unit: U4, sa: true,
    gen: r => { const k = ri(r, 1, 2); return [k, k === 1 ? rnz(r, 2, 99) : rnz(r, 101, 999), ri(r, 2, 9)]; },
    build: ([k, x, n]) => { const ans = decStr(x * n, k); return { q: '다음을 계산하면?', ctx: `${decStr(x, k)} × ${n}`, ansS: ans, choices: uniq([ans, decStr(x * n, k - 1), decStr(x * n, k + 1), decStr(x * n + 10 ** (k - 1), k)]).slice(0, 4), sa: ans, exp: `${x} × ${n} = ${x * n}에서 소수점 아래 ${k}자리 → ${ans}` }; },
  },
  nmuld: {
    unit: U4, sa: true,
    gen: r => { const k = ri(r, 1, 2); return [k, ri(r, 2, 15), k === 1 ? rnz(r, 2, 39) : rnz(r, 11, 199)]; },
    build: ([k, n, x]) => { const ans = decStr(x * n, k); return { q: '다음을 계산하면?', ctx: `${n} × ${decStr(x, k)}`, ansS: ans, choices: uniq([ans, decStr(x * n, k - 1), decStr(x * n, k + 1), decStr(x * n + 10 ** (k - 1), k)]).slice(0, 4), sa: ans, exp: `${n} × ${x} = ${x * n}에서 소수점 아래 ${k}자리 → ${ans}` }; },
  },
  shift: {
    unit: U4, sa: true,
    gen: r => { const k = ri(r, 0, 2); return [k, k ? ri(r, 11, 9999) : ri(r, 2, 999), pick(r, [1, 2, 3, -1, -2, -3])]; },
    build: ([k, v, e]) => {
      const val = (ee) => ee >= 0 ? decStr(v * 10 ** ee, k) : decStr(v, k - ee);
      const ans = val(e);
      return { q: '다음을 계산하면?', ctx: `${decStr(v, k)} × ${DEC_M[e]}`, ansS: ans, choices: uniq([ans, val(e + 1 === 0 ? 1 : e + 1), val(e - 1 === 0 ? -1 : e - 1), val(-e)]).slice(0, 4), sa: ans, exp: e > 0 ? `${j(DEC_M[e], '을', '를')} 곱하면 소수점이 오른쪽으로 ${e}칸 옮겨져요 → ${ans}` : `${j(DEC_M[e], '을', '를')} 곱하면 소수점이 왼쪽으로 ${-e}칸 옮겨져요 → ${ans}` };
    },
  },
  dpoint: {
    unit: U4,
    gen: r => [rnz(r, 12, 98), rnz(r, 12, 98), ri(r, 0, 2), ri(r, 1, 2)],
    build: ([a, b, ka, kb]) => {
      const P = a * b, k = ka + kb, ans = decStr(P, k);
      return { q: `${a} × ${b} = ${j(comma(P), '을', '를')} 이용하여 ${decStr(a, ka)} × ${j(decStr(b, kb), '을', '를')} 계산하면?`, ansS: ans, choices: uniq([ans, decStr(P, k - 1), decStr(P, k + 1), decStr(P, Math.max(0, k - 2))]).slice(0, 4), exp: `두 수의 소수점 아래 자리 수를 더하면 ${k}자리 → ${ans}` };
    },
  },
  dword: {
    unit: U4, sa: true,
    gen: r => [ri(r, 0, 3), rnz(r, 12, 49), ri(r, 2, 9)],
    build: ([t, x, n]) => {
      const S = [[`1 m의 무게가 ${decStr(x, 1)} kg인 철근이 있어요. 이 철근 ${n} m의 무게는 몇 kg일까요?`, 'kg'], [`주스가 한 병에 ${decStr(x, 1)} L씩 들어 있어요. ${n}병에 든 주스는 모두 몇 L일까요?`, 'L'], [`한 시간에 ${decStr(x, 1)} km를 걷는 사람이 같은 빠르기로 ${n}시간 걸으면 몇 km를 걸을까요?`, 'km'], [`하루에 ${decStr(x, 1)} cm씩 자라는 콩나물이 ${n}일 동안 자라면 몇 cm 자랄까요?`, 'cm']][t];
      const ans = decStr(x * n, 1);
      return { q: S[0], ansS: `${ans} ${S[1]}`, choices: uniq([`${ans} ${S[1]}`, `${decStr(x * n, 2)} ${S[1]}`, `${decStr(x * n, 0)} ${S[1]}`, `${decStr(x + n * 10, 1)} ${S[1]}`]).slice(0, 4), sa: ans, exp: `${decStr(x, 1)} × ${n} = ${ans} ${S[1]}` };
    },
  },
  dsquare: {
    unit: U4, sa: true,
    gen: r => [ri(r, 0, 1), rnz(r, 11, 39), rnz(r, 11, 29)],
    build: ([t, a, b]) => {
      const A = decStr(a, 1), Bs = decStr(b, 1);
      const [q, v] = t ? [`가로 ${A} m, 세로 ${Bs} m인 직사각형 모양 꽃밭의 넓이는 몇 m²일까요?`, a * b] : [`한 변이 ${A} m인 정사각형 모양 텃밭의 넓이는 몇 m²일까요?`, a * a];
      const ans = decStr(v, 2);
      return { q, ansS: `${ans} m²`, choices: uniq([`${ans} m²`, `${decStr(v, 1)} m²`, `${decStr(v, 3)} m²`, `${decStr(t ? (a + b) * 2 : a * 4, 1)} m²`]).slice(0, 4), sa: ans, exp: `${t ? `${A} × ${Bs}` : `${A} × ${A}`} = ${ans} (소수점 아래 자리 수 1 + 1 = 2자리)` };
    },
  },
  destox: {
    unit: U4, ox: true,
    gen: r => [rnz(r, 12, 98), ri(r, 2, 9), ri(r, 0, 1)],
    build: ([x, n, t]) => {
      const v = x * n / 10, est = Math.round(x / 10) * n;
      return { type: 'ox', q: `${decStr(x, 1)} × ${n}의 곱은 ${est}보다 ${t ? '커요' : '작아요'}.`, answer: t ? v > est : v < est, exp: `${j(decStr(x, 1), '을', '를')} 약 ${ro(Math.round(x / 10))} 어림해 볼 수 있어요. 실제 곱은 ${j(decStr(x * n, 1), '이에요', '예요')}.` };
    },
  },
  // ── 5. 직육면체와 정육면체 ──
  cubesum: {
    unit: U5, sa: true,
    gen: r => [ri(r, 0, 1), ri(r, 2, 15), ri(r, 2, 12), ri(r, 2, 12)],
    build: ([t, a, b, c]) => {
      if (t === 0) { const ans = a * 12; return { q: `한 모서리의 길이가 ${a} cm인 정육면체의 모든 모서리 길이의 합은?`, ans, choices: opts(ans, [a * 8, a * 6, a * 4], v => `${v} cm`), sa: String(ans), exp: `정육면체의 모서리는 12개이고 길이가 모두 같아요: ${a} × 12 = ${ans} cm` }; }
      const ans = (a + b + c) * 4; return { q: `가로 ${a} cm, 세로 ${b} cm, 높이 ${c} cm인 직육면체의 모든 모서리 길이의 합은?`, ans, choices: opts(ans, [a + b + c, (a + b + c) * 3, (a + b + c) * 2, a * b * c], v => `${v} cm`), sa: String(ans), exp: `길이가 같은 모서리가 4개씩 있어요: (${a} + ${b} + ${c}) × 4 = ${ans} cm` };
    },
  },
  cubeback: {
    unit: U5, sa: true,
    gen: r => [ri(r, 0, 1), ri(r, 2, 12), ri(r, 2, 10), ri(r, 2, 10)],
    build: ([t, a, b, c]) => {
      if (t === 0) { const S = a * 12; return { q: `정육면체의 모든 모서리 길이의 합이 ${S} cm예요. 한 모서리의 길이는 몇 cm일까요?`, ans: a, choices: opts(a, [S / 6 === Math.floor(S / 6) ? S / 6 : a + 2, S / 4 === Math.floor(S / 4) ? S / 4 : a + 3, a * 2], v => `${v} cm`), sa: String(a), exp: `모서리 12개의 길이가 같으니 ${S} ÷ 12 = ${a} cm` }; }
      const S = (a + b + c) * 4; return { q: `직육면체의 모든 모서리 길이의 합이 ${S} cm예요. 가로가 ${a} cm, 세로가 ${b} cm일 때 높이는 몇 cm일까요?`, ans: c, choices: opts(c, [S / 4, S / 2 - a - b, c + 2, c * 2].filter(v => Number.isInteger(v) && v > 0), v => `${v} cm`), sa: String(c), exp: `(가로 + 세로 + 높이) × 4 = ${S} → 가로 + 세로 + 높이 = ${S / 4} → 높이 = ${S / 4} - ${a} - ${b} = ${c} cm` };
    },
  },
  dice: {
    unit: U5, sa: true,
    gen: r => [ri(r, 1, 6)],
    build: ([x]) => { const ans = 7 - x; return { q: `주사위에서 서로 마주 보는 면의 눈의 수를 더하면 7이에요. ${x}의 눈이 그려진 면과 평행한 면의 눈의 수는?`, ans, choices: opts(ans, [x, 6 - x || 6, 8 - x > 6 ? 1 : 8 - x]), sa: String(ans), exp: `직육면체에서 마주 보는 면은 서로 평행해요: 7 - ${x} = ${ans}` }; },
  },
  sketch: {
    unit: U5, sa: true,
    gen: r => [ri(r, 0, 5)],
    build: ([i]) => {
      const [q, n, why] = [['직육면체의 겨냥도에서 보이는 면은 몇 개일까요?', 3, '앞·옆·위, 3개의 면이 보여요.'], ['직육면체의 겨냥도에서 보이는 모서리는 몇 개일까요?', 9, '모서리 12개 중 보이지 않는 3개를 빼면 9개예요.'], ['직육면체의 겨냥도에서 보이지 않는 모서리는 몇 개일까요?', 3, '보이지 않는 모서리 3개는 점선으로 그려요.'], ['직육면체의 겨냥도에서 보이는 꼭짓점은 몇 개일까요?', 7, '꼭짓점 8개 중 1개가 보이지 않아요.'], ['직육면체에서 한 꼭짓점에서 만나는 면은 몇 개일까요?', 3, '한 꼭짓점에서 면 3개가 만나요.'], ['직육면체에서 한 꼭짓점에서 만나는 모서리는 몇 개일까요?', 3, '한 꼭짓점에서 모서리 3개가 만나요.']][i];
      return { q, ans: n, choices: opts(n, [n + 1, n - 1, n * 2, 12, 8, 6], v => `${v}개`), sa: String(n), exp: why };
    },
  },
  cubeface: {
    unit: U5, sa: true,
    gen: r => [ri(r, 0, 1), ri(r, 2, 12)],
    build: ([t, a]) => {
      if (t === 0) { const ans = a * a; return { q: `한 모서리의 길이가 ${a} cm인 정육면체에서 한 면의 넓이는 몇 cm²일까요?`, ans, choices: opts(ans, [a * 4, a * 6, a * a * 6], v => `${v} cm²`), sa: String(ans), exp: `정육면체의 면은 정사각형이에요: ${a} × ${a} = ${ans} cm²` }; }
      const S = a * a; return { q: `정육면체의 한 면의 넓이가 ${S} cm²예요. 한 모서리의 길이는 몇 cm일까요?`, ans: a, choices: opts(a, [S / 2 === Math.floor(S / 2) ? S / 2 : a + 3, a + 1, a * 2], v => `${v} cm`), sa: String(a), exp: `${a} × ${a} = ${S} 이므로 한 모서리는 ${a} cm` };
    },
  },
  // ── 6. 평균과 가능성 ──
  avgtotal: {
    unit: U6, sa: true,
    gen: r => [ri(r, 0, 1), ri(r, 3, 6), ri(r, 0, 1) ? ri(r, 60, 95) : ri(r, 12, 40)],
    build: ([t, n, m]) => {
      const ans = n * m; const [q, u] = t ? [`${n}과목 시험 점수의 평균이 ${m}점이에요. ${n}과목 점수의 합은 몇 점일까요?`, '점'] : [`${n}일 동안 읽은 책 쪽수의 평균이 ${m}쪽이에요. ${n}일 동안 읽은 책은 모두 몇 쪽일까요?`, '쪽'];
      return { q, ans, choices: opts(ans, [m + n, ans + m, ans - m], v => `${v}${u}`), sa: String(ans), exp: `(자료의 합) = (평균) × (자료의 수) = ${m} × ${n} = ${ans}${u}` };
    },
  },
  avgmissing: {
    unit: U6, sa: true,
    gen: r => { const n = ri(r, 3, 5), m = ri(r, 15, 40); const xs = []; for (let i = 0; i < n - 1; i++) xs.push(m + ri(r, -3, 3)); return [n, m, ...xs]; },
    build: ([n, m, ...xs]) => {
      const s = xs.reduce((a, b) => a + b, 0), ans = m * n - s;
      return { q: `줄넘기를 ${n}번 했어요. 기록의 평균이 ${m}번일 때, 마지막 ${n}번째 기록은 몇 번일까요?`, ctx: `앞의 기록: ${xs.map(x => x + '번').join(', ')}`, ans, choices: opts(ans, [m, ans + 2, ans - 3, Math.round(s / xs.length)].filter(v => v > 0), v => `${v}번`), sa: String(ans), exp: `전체 합 = ${m} × ${n} = ${m * n}, 앞의 기록 합 = ${s} → ${m * n} - ${s} = ${ans}번` };
    },
  },
  avgcmp: {
    unit: U6,
    gen: r => { const a = ri(r, 3, 5), b = ri(r, 3, 6); return [a, b, ri(r, 20, 40), ri(r, 20, 40)]; },
    build: ([a, b, m1, m2]) => {
      const s1 = a * m1, s2 = b * m2, ans = m1 > m2 ? '가 모둠' : m1 < m2 ? '나 모둠' : '두 모둠이 같아요';
      return { q: `가 모둠은 ${a}명이 모두 ${s1}권, 나 모둠은 ${b}명이 모두 ${s2}권의 책을 읽었어요. 한 사람이 읽은 책 수의 평균이 더 많은 모둠은?`, ansS: ans, choices: ['가 모둠', '나 모둠', '두 모둠이 같아요'], exp: `가 모둠 평균 ${s1} ÷ ${a} = ${m1}권, 나 모둠 평균 ${s2} ÷ ${b} = ${m2}권` };
    },
  },
  avgnew: {
    unit: U6, sa: true,
    gen: r => { const n = ri(r, 3, 4), m = ri(r, 70, 88); let d = ri(r, 1, 4); while (d > 1 && (m + d) * (n + 1) - m * n > 100) d--; if ((m + d) * (n + 1) - m * n > 100) return [3, 80, 2]; return [n, m, d]; },
    build: ([n, m, d]) => {
      const ans = (m + d) * (n + 1) - m * n;
      return { q: `${n}과목 점수의 평균이 ${m}점이에요. 한 과목을 더 보고 ${n + 1}과목의 평균이 ${m + d}점이 되려면, 새 과목은 몇 점을 받아야 할까요?`, ans, choices: opts(ans, [m + d, m + d * 2, ans - n, ans + n].filter(v => v <= 100), v => `${v}점`), sa: String(ans), exp: `${n + 1}과목 합 ${(m + d) * (n + 1)} - ${n}과목 합 ${m * n} = ${ans}점` };
    },
  },
  probword: {
    unit: U6,
    gen: r => { const t = ri(r, 4, 8); return [t, ri(r, 0, t)]; },
    build: ([t, k]) => {
      const W = ['불가능하다', '~아닐 것 같다', '반반이다', '~일 것 같다', '확실하다'];
      const i = k === 0 ? 0 : k === t ? 4 : k * 2 === t ? 2 : k * 2 < t ? 1 : 3;
      const ans = W[i], others = W.filter(w => w !== ans);
      const bag = k === 0 ? `파란 공만 ${t}개` : k === t ? `빨간 공만 ${t}개` : `빨간 공 ${k}개와 파란 공 ${t - k}개`;
      return { q: `${bag}가 든 주머니에서 공 1개를 꺼낼 때, 빨간 공이 나올 가능성을 말로 나타내면?`, ansS: ans, choices: [ans, ...others.slice(0, 3)], exp: k === 0 ? '빨간 공이 없으니 불가능해요.' : k === t ? '모두 빨간 공이라 확실해요.' : `빨간 공 ${k}개, 파란 공 ${t - k}개 → ${ans}` };
    },
  },
  probnum: {
    unit: U6,
    gen: r => [ri(r, 0, 2), ri(r, 2, 6)],
    build: ([t, n]) => {
      const [q, ans] = [[`1부터 ${n * 2}까지의 수 카드 중 한 장을 뽑을 때 짝수가 나올 가능성을 수로 나타내면?`, '1/2'], [`회전판 ${n}칸이 모두 노란색이에요. 회전판을 돌릴 때 노란색에 멈출 가능성을 수로 나타내면?`, '1'], [`주머니에 흰 바둑돌만 ${n}개 들어 있어요. 바둑돌 1개를 꺼낼 때 검은 바둑돌이 나올 가능성을 수로 나타내면?`, '0']][t];
      return { q, ansS: ans, choices: ['0', '1/2', '1', '2'], exp: '불가능하다 → 0, 반반이다 → 1/2, 확실하다 → 1로 나타내요.' };
    },
  },
});
const CONCEPT52 = [
  ['ox', '‘10 이하인 수’에는 10이 들어가요.', null, true, '이하는 그 수를 포함해요.', U1],
  ['ox', '‘10 초과인 수’에는 10이 들어가요.', null, false, '초과는 그 수를 포함하지 않아요.', U1],
  ['mc', '구하려는 자리 아래 수를 올려서 나타내는 방법은?', ['올림', '버림', '반올림', '어림'], 0, '구하려는 자리 아래 수를 올려서 나타내는 것을 올림이라고 해요.', U1],
  ['mc', '구하려는 자리 아래 수를 버려서 나타내는 방법은?', ['버림', '올림', '반올림', '약분'], 0, '구하려는 자리 아래 수를 버려서 나타내는 것을 버림이라고 해요.', U1],
  ['ox', '어떤 수를 올림한 수는 처음 수보다 작을 수 있어요.', null, false, '올림한 수는 처음 수와 같거나 더 커요.', U1],
  ['ox', '진분수에 자연수를 곱할 때는 분자에 자연수를 곱해요.', null, true, '분모는 그대로 두고 분자와 자연수를 곱해요.', U2],
  ['ox', '대분수의 곱셈은 대분수를 가분수로 바꾸어 계산할 수 있어요.', null, true, '가분수로 바꾸면 분자끼리, 분모끼리 곱하면 돼요.', U2],
  ['ox', '단위분수끼리 곱하면 분모끼리 곱한 단위분수가 돼요.', null, true, '예: 1/3 × 1/4 = 1/12', U2],
  ['mc', '1/2 × 1/2 의 값은?', ['1/4', '1', '2/4', '1/2'], 0, '분자 1 × 1 = 1, 분모 2 × 2 = 4 → 1/4', U2],
  ['ox', '어떤 수에 1보다 큰 대분수를 곱하면 처음 수보다 커져요.', null, true, '1보다 큰 수를 곱하면 커져요.', U2],
  ['mc', '합동인 두 도형에서 포개었을 때 완전히 겹치는 변을 무엇이라고 할까요?', ['대응변', '대칭축', '대각선', '모서리'], 0, '완전히 겹치는 점·변·각을 대응점·대응변·대응각이라고 해요.', U3],
  ['ox', '합동인 두 도형에서 대응각의 크기는 서로 같아요.', null, true, '포개면 완전히 겹치니까 대응각의 크기도 같아요.', U3],
  ['ox', '선대칭도형에서 대칭축은 대응점끼리 이은 선분과 수직으로 만나요.', null, true, '대칭축은 대응점을 이은 선분을 수직으로 똑같이 나눠요.', U3],
  ['ox', '점대칭도형에서 대칭의 중심은 1개뿐이에요.', null, true, '점대칭도형의 대칭의 중심은 항상 1개예요.', U3],
  ['mc', '점대칭도형에서 180° 돌렸을 때 중심이 되는 점은?', ['대칭의 중심', '꼭짓점', '대응점', '대칭축'], 0, '이 점을 대칭의 중심이라고 해요.', U3],
  ['ox', '선대칭도형은 대칭축이 여러 개일 수도 있어요.', null, true, '예: 정사각형은 대칭축이 4개예요.', U3],
  ['ox', '0.3 × 0.2의 곱은 0.6이에요.', null, false, '3 × 2 = 6이고 소수점 아래 자리가 1 + 1 = 2자리 → 0.06', U4],
  ['ox', '소수에 10을 곱하면 소수점이 오른쪽으로 한 칸 옮겨져요.', null, true, '예: 2.35 × 10 = 23.5', U4],
  ['ox', '어떤 수에 0.1을 곱하면 소수점이 왼쪽으로 한 칸 옮겨져요.', null, true, '예: 47 × 0.1 = 4.7', U4],
  ['mc', '1.5 × 4 의 값은?', ['6', '0.6', '60', '5.4'], 0, '15 × 4 = 60 → 소수점 아래 1자리 → 6.0 = 6', U4],
  ['ox', '1보다 작은 소수를 곱하면 곱은 처음 수보다 작아져요.', null, true, '예: 8 × 0.5 = 4', U4],
  ['mc', '직사각형 6개로 둘러싸인 도형은?', ['직육면체', '정육면체만', '삼각기둥', '사각뿔'], 0, '직사각형 6개로 둘러싸인 도형을 직육면체라고 해요.', U5],
  ['ox', '정육면체의 모서리는 길이가 모두 같아요.', null, true, '정육면체는 모든 면이 똑같은 정사각형이라 모서리 12개의 길이가 같아요.', U5],
  ['ox', '직육면체에서 서로 평행한 두 면을 밑면이라고 해요.', null, true, '서로 평행한 두 면을 직육면체의 밑면이라고 해요.', U5],
  ['ox', '직육면체의 밑면과 수직인 면을 옆면이라고 해요.', null, true, '밑면과 수직인 면이 옆면이에요.', U5],
  ['mc', '직육면체의 전개도에서 면은 모두 몇 개일까요?', ['6개', '4개', '8개', '12개'], 0, '전개도는 직육면체의 면 6개를 펼친 그림이에요.', U5],
  ['ox', '전개도를 접었을 때 만나는 선분의 길이는 서로 같아야 해요.', null, true, '접었을 때 맞닿는 모서리의 길이가 같아야 해요.', U5],
  ['ox', '정육면체의 면은 모두 정사각형이에요.', null, true, '정사각형 6개로 둘러싸여 있어요.', U5],
  ['mc', '평균을 구하는 식으로 알맞은 것은?', ['(자료 값의 합) ÷ (자료의 수)', '(자료의 수) ÷ (자료 값의 합)', '(가장 큰 값) - (가장 작은 값)', '(자료 값의 합) × (자료의 수)'], 0, '자료 값을 모두 더해 자료의 수로 나눠요.', U6],
  ['ox', '평균은 자료의 값을 고르게 하여 대표하는 값이에요.', null, true, '평균은 자료 전체를 대표하는 값이에요.', U6],
  ['mc', '‘일이 일어날 가능성’이 불가능하면 수로 얼마일까요?', ['0', '1', '1/2', '2'], 0, '불가능하다 → 0', U6],
  ['mc', '동전 한 개를 던질 때 숫자 면이 나올 가능성은?', ['반반이다', '확실하다', '불가능하다', '~아닐 것 같다'], 0, '숫자 면과 그림 면 두 가지가 똑같이 나올 수 있어요.', U6],
  ['ox', '주사위를 굴려서 0의 눈이 나올 가능성은 0이에요.', null, true, '주사위에는 0의 눈이 없어요. 불가능해요.', U6],
];

// ---------- 5학년 1학기 단원 문제 더 ----------
const V1 = '자연수의 혼합 계산', V2 = '약수와 배수', V3 = '규칙과 대응', V4 = '약분과 통분', V5 = '분수의 덧셈과 뺄셈', V6 = '다각형의 둘레와 넓이';
Object.assign(K, {
  // ── 1. 자연수의 혼합 계산 ──
  mixdiv: {
    unit: V1, sa: true,
    gen: r => { const c = ri(r, 2, 9), q = ri(r, 2, 12); return [ri(r, 0, 2), ri(r, 5, 40), q * c, c]; },
    build: ([f, a, b, c]) => {
      let expr, ans, wrong;
      if (f === 0) { expr = `${a} + ${b} ÷ ${c}`; ans = a + b / c; wrong = (a + b) / c; }
      else if (f === 1) { const A = Math.max(a, b / c + 1); expr = `${A} - ${b} ÷ ${c}`; ans = A - b / c; wrong = A - b + c; }
      else { expr = `(${a} + ${b}) ÷ ${c}`; if ((a + b) % c) { const a2 = a + (c - (a + b) % c); expr = `(${a2} + ${b}) ÷ ${c}`; ans = (a2 + b) / c; wrong = a2 + b / c; } else { ans = (a + b) / c; wrong = a + b / c; } }
      return { q: '다음 식을 계산하면 얼마일까요?', ctx: expr, ans, choices: opts(ans, [wrong, ans + c, ans - 1]), exp: `나눗셈을 먼저, ( )가 있으면 ( ) 안을 먼저 계산해요. ${expr} = ${ans}` };
    },
  },
  mixorder: {
    unit: V1, ox: true,
    gen: r => [ri(r, 0, 3)],
    build: ([i]) => {
      const L = [['12 + 6 × 2를 계산할 때는 12 + 6을 먼저 계산해요.', false, '곱셈을 먼저 해요: 6 × 2 = 12, 12 + 12 = 24'], ['(12 + 6) × 2를 계산할 때는 12 + 6을 먼저 계산해요.', true, '( ) 안을 가장 먼저 계산해요: 18 × 2 = 36'], ['30 - 12 ÷ 3에서는 12 ÷ 3을 먼저 계산해요.', true, '나눗셈을 먼저 해요: 30 - 4 = 26'], ['덧셈과 뺄셈만 섞인 식은 앞에서부터 차례로 계산해요.', true, '예: 20 - 5 + 3 = 15 + 3 = 18']][i];
      return { type: 'ox', q: L[0], answer: L[1], exp: L[2] };
    },
  },
  mixword: {
    unit: V1, sa: true,
    gen: r => { const p = ri(r, 3, 6), each = ri(r, 3, 8); return [ri(r, 0, 2), p, each, ri(r, 2, 9), ri(r, 300, 900)]; },
    build: ([t, p, each, k, price]) => {
      if (t === 0) { const tot = p * each, ans = each + k; return { q: `사탕 ${tot}개를 ${p}명이 똑같이 나누어 가진 뒤, 한 사람이 ${k}개씩 더 받았어요. 한 사람이 가진 사탕은 몇 개일까요?`, ctx: `${tot} ÷ ${p} + ${k}`, ans, choices: opts(ans, [tot / (p + k) | 0, tot + k, each * k], v => `${v}개`), sa: String(ans), exp: `${tot} ÷ ${p} + ${k} = ${each} + ${k} = ${ans}개` }; }
      if (t === 1) { const P = Math.round(price / 10) * 10, ans = 10000 - P * k; return { q: `10000원으로 한 권에 ${comma(P)}원인 공책 ${k}권을 샀어요. 거스름돈은 얼마일까요?`, ctx: `10000 - ${P} × ${k}`, ans, choices: opts(ans, [(10000 - P) * k, 10000 - P - k, ans + P], v => `${comma(v)}원`), sa: String(ans), exp: `10000 - ${P} × ${k} = 10000 - ${P * k} = ${comma(ans)}원` }; }
      const boys = p * 3 + k, girls = each * 2, out = ri(() => 0.5, 1, 4) + k % 3; const ans = boys + girls - out;
      return { q: `우리 반은 남학생 ${boys}명, 여학생 ${girls}명이에요. 그중 ${out}명이 결석했다면 출석한 학생은 몇 명일까요?`, ctx: `${boys} + ${girls} - ${out}`, ans, choices: opts(ans, [boys + girls + out, boys - girls + out, ans - 1].filter(v => v > 0), v => `${v}명`), sa: String(ans), exp: `${boys} + ${girls} - ${out} = ${ans}명` };
    },
  },
  // ── 2. 약수와 배수 ──
  commondiv: {
    unit: V2, sa: true,
    gen: r => { const g = pick(r, [4, 6, 8, 9, 10, 12, 15, 16, 18]); let p = ri(r, 2, 5), q = ri(r, 2, 5); while (gcd(p, q) !== 1 || p === q) { p = ri(r, 2, 5); q = ri(r, 2, 6); } return [g * p, g * q]; },
    build: ([a, b]) => { const g = gcd(a, b), ds = divisors(g); return { q: `${j(a, '과', '와')} ${b}의 공약수는 모두 몇 개일까요?`, ans: ds.length, choices: opts(ds.length, [ds.length - 1, ds.length + 1, g], v => `${v}개`), sa: String(ds.length), exp: `두 수의 공약수는 최대공약수 ${g}의 약수: ${ds.join(', ')} → ${ds.length}개` }; },
  },
  commonmul: {
    unit: V2, sa: true,
    gen: r => { let a = ri(r, 2, 9), b = ri(r, 2, 9); while (a === b) b = ri(r, 2, 9); return [a, b, pick(r, [50, 60, 80, 100])]; },
    build: ([a, b, N]) => { const l = lcm(a, b), ans = Math.floor(N / l); return { q: `${N} 이하의 수 중에서 ${j(a, '과', '와')} ${b}의 공배수는 모두 몇 개일까요?`, ans, choices: opts(ans, [Math.floor(N / (a * b)), ans + 1, Math.floor(N / Math.max(a, b))], v => `${v}개`), sa: String(ans), exp: `공배수는 최소공배수 ${l}의 배수예요: ${N} ÷ ${l}의 몫 → ${ans}개` }; },
  },
  divrel: {
    unit: V2, ox: true,
    gen: r => { const a = ri(r, 2, 9), b = a * ri(r, 2, 9); return [a, b, ri(r, 0, 3)]; },
    build: ([a, b, t]) => {
      const L = [[`${j(a, '은', '는')} ${b}의 약수예요.`, true], [`${j(b, '은', '는')} ${a}의 배수예요.`, true], [`${j(b, '은', '는')} ${a}의 약수예요.`, false], [`${j(a, '은', '는')} ${b}의 배수예요.`, false]][t];
      return { type: 'ox', q: L[0], answer: L[1], exp: `${b} = ${a} × ${b / a} → ${j(a, '은', '는')} ${b}의 약수, ${j(b, '은', '는')} ${a}의 배수예요.` };
    },
  },
  gcdword: {
    unit: V2, sa: true,
    gen: r => { const g = ri(r, 3, 9); let p = ri(r, 2, 6), q = ri(r, 2, 7); while (gcd(p, q) !== 1 || p === q) { p = ri(r, 2, 6); q = ri(r, 2, 7); } return [g * p, g * q]; },
    build: ([a, b]) => { const g = gcd(a, b); return { q: `사탕 ${a}개와 초콜릿 ${b}개를 남김없이 최대한 많은 친구에게 똑같이 나누어 주려고 해요. 몇 명에게 나누어 줄 수 있을까요?`, ans: g, choices: opts(g, [lcm(a, b), g * 2, a - b > 0 ? a - b : b - a], v => `${v}명`), sa: String(g), exp: `${j(a, '과', '와')} ${b}의 최대공약수 → ${g}명` }; },
  },
  lcmword: {
    unit: V2, sa: true,
    gen: r => { let a = pick(r, [4, 6, 8, 9, 10, 12, 15]), b = pick(r, [6, 8, 9, 10, 12, 14, 15, 20]); while (a === b) b = pick(r, [6, 8, 10, 12, 20]); return [a, b]; },
    build: ([a, b]) => { const l = lcm(a, b); return { q: `가 버스는 ${a}분마다, 나 버스는 ${b}분마다 출발해요. 오전 9시에 두 버스가 동시에 출발했다면, 다음에 동시에 출발하는 것은 몇 분 뒤일까요?`, ans: l, choices: opts(l, [a * b, gcd(a, b), a + b, l * 2], v => `${v}분 뒤`), sa: String(l), exp: `${j(a, '과', '와')} ${b}의 최소공배수 → ${l}분 뒤` }; },
  },
  // ── 3. 규칙과 대응 ──
  corrtable: {
    unit: V3, sa: true,
    gen: r => [ri(r, 0, 2), ri(r, 2, 9), ri(r, 6, 20)],
    build: ([t, k, n]) => {
      const f = [x => x * k, x => x + k, x => x * k + 1][t], expr = ['○ × ' + k, '○ + ' + k, '○ × ' + k + ' + 1'][t];
      const ans = f(n), row = [1, 2, 3, 4].map(x => `○=${x}→□=${f(x)}`).join(' · ');
      return { q: `○와 □의 대응 관계를 보고, ○가 ${n}일 때 □를 구하면?`, ctx: row, ans, choices: opts(ans, [f(n - 1), f(n + 1), n * (k + 1)], String), sa: String(ans), exp: `□ = ${expr} → ${ans}` };
    },
  },
  correxpr: {
    unit: V3,
    gen: r => [ri(r, 0, 3), ri(r, 2, 9)],
    build: ([t, k]) => {
      const L = [[`□는 ○보다 ${k} 커요.`, `□ = ○ + ${k}`], [`□는 ○의 ${k}배예요.`, `□ = ○ × ${k}`], [`□는 ○보다 ${k} 작아요.`, `□ = ○ - ${k}`], [`□는 ○를 ${ro(k)} 나눈 몫이에요.`, `□ = ○ ÷ ${k}`]];
      const [say, ans] = L[t]; const others = L.filter((_, i) => i !== t).map(x => x[1]);
      return { q: `다음 대응 관계를 식으로 바르게 나타낸 것은?`, ctx: say, ansS: ans, choices: [ans, ...others], exp: `${say} → ${ans}` };
    },
  },
  corrage: {
    unit: V3, sa: true,
    gen: r => [ri(r, 2, 6), ri(r, 9, 13), ri(r, 15, 30)],
    build: ([d, me, later]) => { const ans = later + d; return { q: `언니는 나보다 ${d}살 많아요. 지금 나는 ${me}살이에요. 내가 ${later}살이 되면 언니는 몇 살일까요?`, ans, choices: opts(ans, [later - d, me + d, later + me], v => `${v}살`), sa: String(ans), exp: `(언니 나이) = (내 나이) + ${d} → ${later} + ${d} = ${ans}살` }; },
  },
  // ── 4. 약분과 통분 ──
  equiv: {
    unit: V4, sa: true,
    gen: r => { let a = ri(r, 1, 7), b = ri(r, 2, 9); while (a >= b || gcd(a, b) !== 1) { a = ri(r, 1, 7); b = ri(r, 2, 9); } return [a, b, ri(r, 2, 8)]; },
    build: ([a, b, k]) => { const ans = a * k; return { q: `${j(a + '/' + b, '과', '와')} 크기가 같은 분수 □/${b * k}에서 □는 얼마일까요?`, ans, choices: opts(ans, [a + k, a * k + 1, b * k - a, a + b]), sa: String(ans), exp: `분모에 ${j(k, '을', '를')} 곱했으니 분자에도 ${j(k, '을', '를')} 곱해요: ${a} × ${k} = ${ans}` }; },
  },
  lcd: {
    unit: V4, sa: true,
    gen: r => { const D = [2, 3, 4, 5, 6, 8, 9, 10, 12]; let b, d; do { b = pick(r, D); d = pick(r, D); } while (b === d); return [num(r, b), b, num(r, d), d]; },
    build: ([a, b, c, d]) => { const L = lcm(b, d); return { q: `${j(a + '/' + b, '과', '와')} ${j(c + '/' + d, '을', '를')} 가장 작은 공통분모로 통분할 때, 공통분모는 얼마일까요?`, ans: L, choices: opts(L, [b * d, b + d, L * 2, gcd(b, d)]), sa: String(L), exp: `두 분모 ${j(b, '과', '와')} ${d}의 최소공배수 → ${L}` }; },
  },
  fdec: {
    unit: V4,
    gen: r => [ri(r, 0, 9)],
    build: ([i]) => {
      const [f, d] = [['1/2', '0.5'], ['1/4', '0.25'], ['3/4', '0.75'], ['1/5', '0.2'], ['3/5', '0.6'], ['4/5', '0.8'], ['7/10', '0.7'], ['3/20', '0.15'], ['9/25', '0.36'], ['1/8', '0.125']][i];
      return { q: `${j(f, '을', '를')} 소수로 나타내면?`, ansS: d, choices: uniq([d, f.replace('/', '.'), '0.' + f.split('/')[1], String(Number(d) * 10)]).slice(0, 4), exp: `분모를 10, 100, 1000으로 고쳐 소수로 나타내요 → ${d}` };
    },
  },
  fdeccmp: {
    unit: V4, ox: true,
    gen: r => [ri(r, 0, 5), ri(r, 1, 9)],
    build: ([i, x]) => {
      const [f, v] = [['1/2', 0.5], ['3/4', 0.75], ['2/5', 0.4], ['3/5', 0.6], ['1/4', 0.25], ['4/5', 0.8]][i]; const dv = x / 10;
      if (dv === v) return { type: 'ox', q: `${j(f, '과', '와')} ${j(String(dv), '은', '는')} 크기가 같아요.`, answer: true, exp: `${f} = ${v}` };
      return { type: 'ox', q: `${j(f, '은', '는')} ${dv}보다 커요.`, answer: v > dv, exp: `${f} = ${v} → ${v > dv ? `${v} > ${dv}` : `${v} < ${dv}`}` };
    },
  },
  // ── 5. 분수의 덧셈과 뺄셈 ──
  mixadd: {
    unit: V5,
    gen: r => { const D = [2, 3, 4, 5, 6, 8]; let b, d; do { b = pick(r, D); d = pick(r, D); } while (b === d); return [ri(r, 1, 3), num(r, b), b, ri(r, 1, 3), num(r, d), d]; },
    build: ([w1, a, b, w2, c, d]) => {
      const L = lcm(b, d), n = (w1 * b + a) * L / b + (w2 * d + c) * L / d, ans = fracStr(n, L);
      return { q: '다음을 계산하면?', ctx: `${mixS(w1, a, b)} + ${mixS(w2, c, d)}`, ansS: ans, choices: uniq([ans, fracStr((w1 + w2) * (b + d) + a + c, b + d), fracStr(n + L, L), fracStr(n - 1, L), fracStr(n + 1, L)]).slice(0, 4), exp: `자연수끼리, 분수끼리 더해요(분수는 ${ro(L)} 통분): ${ans}` };
    },
  },
  mixsub: {
    unit: V5,
    gen: r => { const D = [2, 3, 4, 5, 6, 8]; let b, d, a, c; do { b = pick(r, D); d = pick(r, D); a = num(r, b); c = num(r, d); } while (b === d); return [ri(r, 3, 5), a, b, ri(r, 1, 2), c, d]; },
    build: ([w1, a, b, w2, c, d]) => {
      const L = lcm(b, d), n = (w1 * b + a) * L / b - (w2 * d + c) * L / d, ans = fracStr(n, L);
      const borrow = a * d < c * b;
      return { q: '다음을 계산하면?', ctx: `${mixS(w1, a, b)} - ${mixS(w2, c, d)}`, ansS: ans, choices: uniq([ans, fracStr(n + L, L), fracStr(Math.max(1, n - L), L), fracStr(n + 1, L), fracStr(Math.max(1, n - 1), L)]).slice(0, 4), exp: `${ro(L)} 통분해서 ${borrow ? '분수끼리 뺄 수 없으면 자연수에서 1을 받아내려 ' : ''}빼요 → ${ans}` };
    },
  },
  fword2: {
    unit: V5,
    gen: r => { const D = [2, 3, 4, 5, 6, 8, 10]; let b, d; do { b = pick(r, D); d = pick(r, D); } while (b === d); return [ri(r, 0, 1), num(r, b), b, num(r, d), d]; },
    build: ([t, a, b, c, d]) => {
      const L = lcm(b, d), x = a * L / b, y = c * L / d;
      if (t === 0) { const ans = fracStr(x + y, L) + ' L'; return { q: `물통에 물이 ${a}/${b} L 있었는데 ${c}/${d} L를 더 부었어요. 물통에 든 물은 모두 몇 L일까요?`, ansS: ans, choices: uniq([ans, fracStr(a + c, b + d) + ' L', fracStr(x + y + 1, L) + ' L', fracStr(Math.abs(x - y) || 1, L) + ' L']).slice(0, 4), exp: `${a}/${b} + ${c}/${d} = ${x}/${L} + ${y}/${L} = ${ans}` }; }
      const big = x >= y ? [a, b, c, d, x, y] : [c, d, a, b, y, x]; if (big[4] === big[5]) return { q: `${a}/${b} m와 ${c}/${d} m 중 더 긴 것은?`, ansS: '길이가 같아요', choices: ['길이가 같아요', `${a}/${b} m`, `${c}/${d} m`], exp: '통분하면 크기가 같아요.' };
      const ans = fracStr(big[4] - big[5], L) + ' m';
      return { q: `빨간 끈은 ${big[0]}/${big[1]} m, 파란 끈은 ${big[2]}/${big[3]} m예요. 빨간 끈은 파란 끈보다 몇 m 더 길까요?`, ansS: ans, choices: uniq([ans, fracStr(big[4] + big[5], L) + ' m', fracStr(big[4] - big[5] + 1, L) + ' m', fracStr(Math.abs(big[0] - big[2]) || 1, Math.abs(big[1] - big[3]) || 1) + ' m']).slice(0, 4), exp: `${big[0]}/${big[1]} - ${big[2]}/${big[3]} = ${ans}` };
    },
  },
  // ── 6. 다각형의 둘레와 넓이 ──
  areaunit: {
    unit: V6, sa: true,
    gen: r => [ri(r, 0, 3), ri(r, 2, 9)],
    build: ([t, n]) => {
      const L = [[`${n} m²는 몇 cm²일까요?`, n * 10000, 'cm²', `1 m² = 10000 cm² → ${n} × 10000`], [`${n * 10000} cm²는 몇 m²일까요?`, n, 'm²', `10000 cm² = 1 m²`], [`${n} km²는 몇 m²일까요?`, n * 1000000, 'm²', `1 km² = 1000000 m² → ${n} × 1000000`], [`${n * 1000000} m²는 몇 km²일까요?`, n, 'km²', `1000000 m² = 1 km²`]][t];
      return { q: L[0], ans: L[1], choices: opts(L[1], [L[1] * 10, L[1] / 10, L[1] * 100].filter(Number.isInteger), v => `${comma(v)} ${L[2]}`), sa: String(L[1]), exp: L[3] };
    },
  },
  arearev: {
    unit: V6, sa: true,
    gen: r => [ri(r, 0, 2), ri(r, 3, 15), ri(r, 2, 12)],
    build: ([t, a, h]) => {
      if (t === 0) { const S = a * h; return { q: `넓이가 ${S} cm²이고 밑변이 ${a} cm인 평행사변형의 높이는 몇 cm일까요?`, ans: h, choices: opts(h, [S - a, h * 2, a], v => `${v} cm`), sa: String(h), exp: `높이 = 넓이 ÷ 밑변 = ${S} ÷ ${a} = ${h} cm` }; }
      if (t === 1) { const S = a * h / 2; if (!Number.isInteger(S)) return { q: `넓이가 ${a * h} cm²이고 밑변이 ${a} cm인 평행사변형의 높이는?`, ans: h, choices: opts(h, [h * 2, a, h + 2], v => `${v} cm`), sa: String(h), exp: `${a * h} ÷ ${a} = ${h} cm` }; return { q: `넓이가 ${S} cm²이고 밑변이 ${a} cm인 삼각형의 높이는 몇 cm일까요?`, ans: h, choices: opts(h, [h / 2 === Math.floor(h / 2) ? h / 2 : h + 1, h * 2, a], v => `${v} cm`), sa: String(h), exp: `높이 = 넓이 × 2 ÷ 밑변 = ${S} × 2 ÷ ${a} = ${h} cm` }; }
      const P = (a + h) * 2; return { q: `둘레가 ${P} cm인 직사각형의 가로가 ${a} cm예요. 세로는 몇 cm일까요?`, ans: h, choices: opts(h, [P - a, P / 2, (P - a) / 2].filter(v => Number.isInteger(v) && v !== h), v => `${v} cm`), sa: String(h), exp: `가로 + 세로 = ${P} ÷ 2 = ${P / 2} → 세로 = ${P / 2} - ${a} = ${h} cm` };
    },
  },
  polyback: {
    unit: V6, sa: true,
    gen: r => [pick(r, [3, 4, 5, 6, 8]), ri(r, 3, 15)],
    build: ([n, a]) => { const P = n * a; return { q: `둘레가 ${P} cm인 ${POLY[n]}의 한 변의 길이는 몇 cm일까요?`, ans: a, choices: opts(a, [P / 2 === Math.floor(P / 2) ? P / 2 : a + 4, a + 1, a * 2].filter(v => v !== a), v => `${v} cm`), sa: String(a), exp: `${POLY[n]}은 변 ${n}개의 길이가 같아요: ${P} ÷ ${n} = ${a} cm` }; },
  },
});
const CONCEPT51 = [
  ['ox', '( )가 있는 식에서는 ( ) 안을 가장 먼저 계산해요.', null, true, '( ) → ×, ÷ → +, - 순서예요.', V1],
  ['ox', '곱셈과 나눗셈이 섞여 있는 식은 앞에서부터 차례로 계산해요.', null, true, '예: 24 ÷ 4 × 2 = 6 × 2 = 12', V1],
  ['mc', '어떤 수를 나누어떨어지게 하는 수를 무엇이라고 할까요?', ['약수', '배수', '공배수', '분모'], 0, '예: 6의 약수는 1, 2, 3, 6이에요.', V2],
  ['mc', '어떤 수를 1배, 2배, 3배… 한 수를 무엇이라고 할까요?', ['배수', '약수', '공약수', '소수'], 0, '예: 4의 배수는 4, 8, 12, …예요.', V2],
  ['ox', '두 수의 공배수는 두 수의 최소공배수의 배수예요.', null, true, '예: 4와 6의 최소공배수 12 → 공배수 12, 24, 36, …', V2],
  ['ox', '모든 수는 자기 자신을 약수로 가져요.', null, true, '어떤 수든 자기 자신으로 나누면 나누어떨어져요.', V2],
  ['ox', '두 양 사이의 대응 관계는 ○, □ 같은 기호를 써서 식으로 나타낼 수 있어요.', null, true, '예: □ = ○ × 4', V3],
  ['mc', '탁자 1개에 의자가 4개씩 있을 때, 탁자 수(○)와 의자 수(□)의 대응 관계를 나타낸 식은?', ['□ = ○ × 4', '□ = ○ + 4', '○ = □ × 4', '□ = ○ - 4'], 0, '탁자가 1개 늘 때마다 의자가 4개씩 늘어요.', V3],
  ['ox', '분모와 분자에 0이 아닌 같은 수를 곱하면 크기가 같은 분수가 돼요.', null, true, '예: 1/2 = 2/4 = 3/6', V4],
  ['mc', '분모와 분자의 공약수가 1뿐인 분수를 무엇이라고 할까요?', ['기약분수', '가분수', '대분수', '단위분수'], 0, '더 이상 약분할 수 없는 분수예요.', V4],
  ['ox', '0.5와 1/2은 크기가 같아요.', null, true, '1/2 = 5/10 = 0.5', V4],
  ['ox', '분모가 다른 분수끼리 더할 때는 먼저 통분해요.', null, true, '분모를 같게 만든 뒤 분자끼리 더해요.', V5],
  ['ox', '1/2 + 1/3 = 2/5예요.', null, false, '통분하면 3/6 + 2/6 = 5/6이에요.', V5],
  ['mc', '대분수끼리 뺄 때 분수 부분끼리 뺄 수 없으면?', ['자연수에서 1을 받아내려 계산해요', '분모끼리 빼요', '답을 0으로 해요', '분자끼리 더해요'], 0, '예: 3과 1/4 - 1과 3/4 → 2와 5/4 - 1과 3/4 = 1과 2/4', V5],
  ['ox', '정사각형은 넓이가 같아도 둘레가 다를 수 있어요.', null, false, '넓이가 같은 정사각형은 한 변이 같아서 둘레도 같아요.', V6],
  ['ox', '넓이가 같은 직사각형이라도 둘레는 다를 수 있어요.', null, true, '예: 1×12와 3×4는 넓이 12로 같지만 둘레는 26, 14로 달라요.', V6],
  ['mc', '1 km²는 몇 m²일까요?', ['1000000 m²', '1000 m²', '10000 m²', '100000 m²'], 0, '1 km = 1000 m → 1000 × 1000 = 1000000 m²', V6],
  ['ox', '사다리꼴의 넓이는 (윗변 + 아랫변) × 높이 ÷ 2로 구해요.', null, true, '똑같은 사다리꼴 2개로 평행사변형을 만들 수 있어요.', V6],
];

// ---------- 개념 문제 (직육면체·합동과 대칭 등) ----------
const CONCEPT = [
  ['mc', '직육면체의 면은 모두 몇 개일까요?', ['6개', '8개', '12개', '4개'], 0, '직육면체는 직사각형 6개로 둘러싸인 도형이에요.', '직육면체와 정육면체'],
  ['mc', '직육면체의 모서리는 모두 몇 개일까요?', ['12개', '8개', '6개', '10개'], 0, '면과 면이 만나는 선분(모서리)은 12개예요.', '직육면체와 정육면체'],
  ['mc', '직육면체의 꼭짓점은 모두 몇 개일까요?', ['8개', '6개', '12개', '4개'], 0, '모서리와 모서리가 만나는 점(꼭짓점)은 8개예요.', '직육면체와 정육면체'],
  ['mc', '정사각형 6개로 둘러싸인 도형은?', ['정육면체', '직육면체만', '삼각기둥', '원기둥'], 0, '정사각형 6개로 둘러싸인 도형을 정육면체라고 해요.', '직육면체와 정육면체'],
  ['ox', '정육면체는 직육면체라고 할 수 있어요.', null, true, '정육면체는 모든 면이 정사각형인 특별한 직육면체예요.', '직육면체와 정육면체'],
  ['ox', '직육면체는 정육면체라고 할 수 있어요.', null, false, '직육면체의 면은 직사각형이라 모두 정사각형은 아니에요.', '직육면체와 정육면체'],
  ['mc', '직육면체의 겨냥도에서 보이지 않는 모서리는 몇 개를 점선으로 그릴까요?', ['3개', '4개', '2개', '6개'], 0, '겨냥도에서 보이지 않는 모서리 3개는 점선으로 그려요.', '직육면체와 정육면체'],
  ['mc', '직육면체에서 서로 평행한 면은 모두 몇 쌍일까요?', ['3쌍', '2쌍', '4쌍', '6쌍'], 0, '마주 보는 두 면이 평행해요: 3쌍', '직육면체와 정육면체'],
  ['mc', '직육면체에서 한 면과 수직인 면은 몇 개일까요?', ['4개', '2개', '3개', '5개'], 0, '평행한 면 1개를 뺀 4개가 수직이에요.', '직육면체와 정육면체'],
  ['ox', '모양과 크기가 같아서 포개었을 때 완전히 겹치는 두 도형을 합동이라고 해요.', null, true, '맞아요. 합동인 도형에서 대응변의 길이와 대응각의 크기는 같아요.', '합동과 대칭'],
  ['ox', '합동인 두 도형에서 대응변의 길이는 서로 달라요.', null, false, '합동이면 대응변의 길이가 서로 같아요.', '합동과 대칭'],
  ['mc', '정사각형의 대칭축은 모두 몇 개일까요?', ['4개', '2개', '1개', '8개'], 0, '가로·세로·대각선 2개, 모두 4개예요.', '합동과 대칭'],
  ['mc', '정삼각형의 대칭축은 모두 몇 개일까요?', ['3개', '1개', '6개', '없어요'], 0, '각 꼭짓점에서 마주 보는 변의 가운데로 3개예요.', '합동과 대칭'],
  ['mc', '원의 대칭축은 몇 개일까요?', ['셀 수 없이 많아요', '1개', '2개', '4개'], 0, '원의 중심을 지나는 직선은 모두 대칭축이에요.', '합동과 대칭'],
  ['ox', '한 직선을 따라 접었을 때 완전히 겹치는 도형을 선대칭도형이라고 해요.', null, true, '그 직선이 대칭축이에요.', '합동과 대칭'],
  ['ox', '한 점을 중심으로 180° 돌렸을 때 처음 도형과 완전히 겹치는 도형을 점대칭도형이라고 해요.', null, true, '그 점이 대칭의 중심이에요.', '합동과 대칭'],
  ['mc', '다음 중 점대칭도형인 것은?', ['평행사변형', '정삼각형', '이등변삼각형', '사다리꼴'], 0, '평행사변형은 가운데 점을 중심으로 180° 돌리면 겹쳐요.', '합동과 대칭'],
  ['ox', '1은 모든 자연수의 약수예요.', null, true, '어떤 자연수도 1로 나누면 나누어떨어져요.', '약수와 배수'],
  ['ox', '어떤 수의 배수 중 가장 작은 수는 그 수 자신이에요.', null, true, '배수는 그 수를 1배, 2배, 3배… 한 수예요.', '약수와 배수'],
  ['ox', '두 수의 공약수는 두 수의 최대공약수의 약수예요.', null, true, '예: 12와 18의 최대공약수 6 → 공약수 1, 2, 3, 6', '약수와 배수'],
  ['ox', '‘20 미만인 수’에는 20이 들어가요.', null, false, '미만은 그 수를 포함하지 않아요.', '수의 범위와 어림하기'],
  ['ox', '‘15 이상인 수’에는 15가 들어가요.', null, true, '이상은 그 수를 포함해요.', '수의 범위와 어림하기'],
  ['ox', '반올림할 때는 구하려는 자리 바로 아래 숫자가 5 이상이면 올려요.', null, true, '0, 1, 2, 3, 4이면 버리고 5, 6, 7, 8, 9이면 올려요.', '수의 범위와 어림하기'],
  ['ox', '1보다 작은 진분수끼리 곱하면 곱이 처음 수보다 작아져요.', null, true, '1보다 작은 수를 곱하면 크기가 작아져요.', '분수의 곱셈'],
  ['ox', '분모와 분자를 같은 수로 나누어 간단히 하는 것을 통분이라고 해요.', null, false, '그것은 약분이에요. 통분은 분모를 같게 만드는 것이에요.', '약분과 통분'],
  ['mc', '분모를 같게 하는 것을 무엇이라고 할까요?', ['통분', '약분', '어림', '대응'], 0, '분모가 다른 분수를 더하거나 비교할 때 통분해요.', '약분과 통분'],
  ['mc', '자료 값을 모두 더해 자료의 수로 나눈 값은?', ['평균', '합동', '대응', '어림'], 0, '평균은 자료를 대표하는 값이에요.', '평균과 가능성'],
  ['ox', '혼합 계산에서 곱셈과 나눗셈은 덧셈과 뺄셈보다 먼저 계산해요.', null, true, '( ) → ×, ÷ → +, - 순서로 계산해요.', '자연수의 혼합 계산'],
  ['mc', '‘일이 일어날 가능성’이 확실하면 수로 얼마일까요?', ['1', '0', '1/2', '2'], 0, '불가능 0, 반반 1/2, 확실 1로 나타내요.', '평균과 가능성'],
  ['ox', '1 cm²는 한 변이 1 cm인 정사각형의 넓이예요.', null, true, '넓이의 단위예요.', '다각형의 둘레와 넓이'],
  ['mc', '1 m²는 몇 cm²일까요?', ['10000 cm²', '100 cm²', '1000 cm²', '1000000 cm²'], 0, '1 m = 100 cm 이므로 100 × 100 = 10000 cm²', '다각형의 둘레와 넓이'],
  ['ox', '삼각형의 넓이는 밑변 × 높이 ÷ 2로 구해요.', null, true, '평행사변형 넓이의 절반이에요.', '다각형의 둘레와 넓이'],
  ...CONCEPT52,
  ...CONCEPT51,
];

const KIND_LIST = Object.keys(K);
// 난이도: 1 쉬움 · 2 보통 · 3 어려움 (모두 5학년 교과서 단원 안)
const TIER = { multiple: 1, divcount: 1, notdiv: 1, range: 1, round: 1, perim: 1, corr: 1, prob: 1,
  gcd: 2, lcm: 2, reduce: 2, cmp: 2, fadd: 2, fsub: 2, avg: 2, area: 2, fmul: 2,
  dmul: 3, mix: 3,
  mixorder: 1, divrel: 1, correxpr: 1, corrage: 1, equiv: 1,
  mixdiv: 2, mixword: 2, commondiv: 2, commonmul: 2, corrtable: 2, lcd: 2, fdec: 2, fdeccmp: 2, areaunit: 2, polyback: 2,
  gcdword: 3, lcmword: 3, mixadd: 3, mixsub: 3, fword2: 3, arearev: 3,
  // 5학년 2학기
  rangelife: 1, nmulf: 1, unitmul: 1, fmuln: 1, congside: 1, axes: 1, pointox: 1, lineox: 1, letters: 1, dmuln: 1, nmuld: 1, shift: 1, dice: 1, sketch: 1, probword: 1, probnum: 1,
  rangecnt: 2, roundlife: 2, rounddec: 2, roundox: 2, mixmuln: 2, fword: 2, fmulox: 2, congangle: 2, congperim: 2, symdist: 2, dpoint: 2, dword: 2, cubesum: 2, cubeface: 2, avgtotal: 2, avgcmp: 2,
  roundrev: 3, mixmul: 3, fmul3: 3, fwordm: 3, congangle2: 3, dsquare: 3, destox: 3, cubeback: 3, avgmissing: 3, avgnew: 3 };
export const tierOf = kind => TIER[kind] || 2;
// 단계(1~10) → 난이도 수준(1~5)과 쉬움·보통·어려움을 섞는 비율
export const levelOfEra = era => (era <= 2 ? 1 : era <= 4 ? 2 : era <= 6 ? 3 : era <= 8 ? 4 : 5);
export const TIER_MIX = { 1: [0.8, 0.2, 0], 2: [0.5, 0.45, 0.05], 3: [0.25, 0.55, 0.2], 4: [0.1, 0.5, 0.4], 5: [0.05, 0.4, 0.55] };
export function pickTier(level, r = Math.random) { const w = TIER_MIX[level] || TIER_MIX[3]; const x = r(); return x < w[0] ? 1 : x < w[0] + w[1] ? 2 : 3; }
// 문제당 KP 배율 (한국사 = 1) — 수학은 풀이 시간이 길어서 조금 더, 직접 입력하는 문제는 +0.1
const MATH_KPW = { 1: 0.9, 2: 1.05, 3: 1.2 };
// 시간 제한 놀이(타임어택)에서 쓸 수 있는 종류 (단답형·OX)
const SA_KINDS = KIND_LIST.filter(k => K[k].sa);

// 문제 객체로 만들기
function make(kind, p, form) {
  const k = K[kind]; const o = k.build(p);
  const id = `m.${kind}.${p.join('_')}${form ? '.' + form : ''}`;
  const tier = tierOf(kind);
  const base = { id, subj: 'math', unit: k.unit, exp: o.exp, ctx: o.ctx || '', tier, kpw: MATH_KPW[tier] + (form === 'sa' ? 0.1 : 0) };
  if (o.type === 'ox') return { ...base, type: 'ox', q: o.q, answer: o.answer };
  const sa = o.sa ?? (typeof o.ans === 'number' ? String(o.ans) : undefined);
  if (form === 'sa' && sa !== undefined) return { ...base, type: 'sa', q: o.q, answers: [sa, sa + 'cm²', sa + 'cm', sa + '개', sa.replace(/,/g, '')] };
  const right = o.ansS ?? String(o.choices[0]);
  const choices = o.choices.map(String);
  if (form === 'ox') { // 맞을까요? 꼴
    const show = p.reduce((a, b) => a + b, 0) % 2 ? right : (choices[1] || right);
    return { ...base, type: 'ox', q: `${o.q} 답이 ‘${show}’일까요?`, answer: show === right };
  }
  return { ...base, type: 'mc', q: o.q, choices, answer: choices.indexOf(right) };
}

export function mathById(id) {
  const parts = id.split('.');
  if (parts[1] === 'c') { const c = CONCEPT[Number(parts[2])]; return c ? concept(Number(parts[2])) : null; }
  const kind = parts[1]; if (!K[kind]) return null;
  if (!parts[2]) { try { return make(kind, K[kind].gen(Math.random), ''); } catch (e) { return null; } }   // ‘자주 틀린 문제’는 종류별로 모아 둬요 → 예시 문제 하나
  const p = parts[2].split('_').map(Number); const form = parts[3] || '';
  try { return make(kind, p, form); } catch (e) { return null; }
}
function concept(i) {
  const [t, q, ch, a, exp, unit] = CONCEPT[i];
  const base = { id: `m.c.${i}`, subj: 'math', unit, exp, ctx: '', tier: 1, kpw: MATH_KPW[1] };
  return t === 'ox' ? { ...base, type: 'ox', q, answer: a } : { ...base, type: 'mc', q, choices: ch, answer: a };
}

// 수학 문제 하나 (types: 쓸 수 있는 형식)
export function mathQuestion(types = ['mc', 'ox'], r = Math.random, level = 3) {
  const canMc = types.includes('mc'), canOx = types.includes('ox'), canSa = types.includes('sa');
  for (let t = 0; t < 10; t++) {
    const tier = pickTier(level, r);
    // 1학기·2학기 12단원을 고르게: 먼저 단원을 고르고, 그 단원 안에서 문제 종류를 골라요
    const units = [...new Set(KIND_LIST.filter(k => tierOf(k) === tier).map(k => K[k].unit))];
    const want = units[Math.floor(r() * units.length)];
    const byUnit = L => { const x = L.filter(k => K[k].unit === want); return x.length ? x : L; };
    const LIST = byUnit(KIND_LIST.filter(k => tierOf(k) === tier)), SAL = byUnit(SA_KINDS.filter(k => tierOf(k) === tier));
    if (tier === 1 && r() < 0.2 && (canMc || canOx)) {
      let pool = CONCEPT.map((c, i) => i).filter(i => (CONCEPT[i][0] === 'ox' ? canOx : canMc));
      const p2 = pool.filter(i => CONCEPT[i][5] === want); if (p2.length) pool = p2;
      if (pool.length) return concept(pool[Math.floor(r() * pool.length)]);
    }
    let kind, form = '';
    if (!canMc) { kind = canSa && SAL.length && r() < 0.7 ? SAL[Math.floor(r() * SAL.length)] : LIST[Math.floor(r() * LIST.length)]; form = K[kind].ox ? '' : (canSa && K[kind].sa && r() < 0.75 ? 'sa' : 'ox'); }
    else kind = LIST[Math.floor(r() * LIST.length)];
    if (K[kind].ox && !canOx) continue;
    try { const q = make(kind, K[kind].gen(r), form); if (q && (q.type !== 'mc' || (q.choices.length >= 2 && q.answer >= 0))) return q; } catch (e) { /* 다시 */ }
  }
  return concept(0);
}

export const MATH_UNITS = [...new Set([...Object.values(K).map(k => k.unit), ...CONCEPT.map(c => c[5])])];
