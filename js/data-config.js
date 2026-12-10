// =============================================================
//  히스토리 빌더 — 시대 구성 & 밸런스 수치 (여기 숫자만 고치면 게임 전체 난이도가 바뀝니다)
// =============================================================

// 시대별 설정
//  kpPerQ   : 문제 1개 정답 시 기본 KP (콤보·위인·연구 버프가 곱해짐)
//  fee      : 시대 돌파 응시료(KP)
//  streak   : 돌파 퀴즈 연속 정답 수
//  conds    : 돌파 조건 (economy.js 의 checkCond 참고)
//  unlocks  : 이 시대에 새로 열리는 시스템 (안내용)
export const ERAS = [
  null,
  { id: 1, name: '고조선·선사', kpPerQ: 10, fee: 40, streak: 3, sky: '#9fdcef',
    unlocks: ['기본 건설 (4×4 마을)'],
    conds: [{ type: 'subjEra', n: 10, label: '수학·영어 문제 10개 맞히기' },
            { type: 'eraTypes', era: 1, n: 3, minLv: 1, label: '1단계 건물 3종 건설' }] },
  { id: 2, name: '삼국 시대', kpPerQ: 18, fee: 80, streak: 4, sky: '#a3dcef',
    unlocks: ['역사 위인 영입', '60초 타임어택'],
    conds: [{ type: 'subjEra', n: 15, label: '수학·영어 문제 15개 맞히기' },
            { type: 'eraTypes', era: 2, n: 3, minLv: 3, label: '삼국 건물 3종 Lv.3 이상' },
            { type: 'heroes', n: 1, label: '역사 위인 1명 영입' },
            { type: 'power', n: 1, label: '강국 칭호 1개' }] },
  { id: 3, name: '통일신라·발해', kpPerQ: 28, fee: 200, streak: 4, sky: '#a7dbea',
    unlocks: ['유물 발굴', '6×6 영토 확장', '협동 위기 이벤트'],
    conds: [{ type: 'subjEra', n: 20, label: '수학·영어 문제 20개 맞히기' },
            { type: 'eraTypes', era: 3, n: 3, minLv: 1, label: '통일신라·발해 건물 3종 건설' },
            { type: 'mapSize', size: 6, label: '마을 6×6 확장' },
            { type: 'relics', n: 5, label: '서로 다른 유물 5종 발굴' },
            { type: 'power', n: 1, label: '강국 칭호 1개' }] },
  { id: 4, name: '고려 시대', kpPerQ: 50, fee: 500, streak: 5, sky: '#abd9e6',
    unlocks: ['역사 연구소 (테크트리)'],
    conds: [{ type: 'subjEra', n: 25, label: '수학·영어 문제 25개 맞히기' },
            { type: 'eraTypes', era: 4, n: 2, minLv: 1, label: '고려 건물 2종 건설' },
            { type: 'techs', n: 3, label: '연구 3종 완료' },
            { type: 'maxLv', lv: 5, n: 1, label: '건물 1채 Lv.5 달성' },
            { type: 'power', n: 1, label: '강국 칭호 1개' }] },
  { id: 5, name: '조선 전기', kpPerQ: 110, fee: 1200, streak: 5, sky: '#b2dbe4',
    unlocks: ['8×8 최종 확장', '시너지 강화 (+25% → +50%)'],
    conds: [{ type: 'subjEra', n: 30, label: '수학·영어 문제 30개 맞히기' },
            { type: 'eraTypes', era: 5, n: 2, minLv: 1, label: '조선 전기 건물 2종 건설' },
            { type: 'mapSize', size: 8, label: '마을 8×8 확장' },
            { type: 'synergy', n: 2, label: '시너지 2쌍 배치' },
            { type: 'power', n: 1, label: '강국 칭호 1개' }] },
  { id: 6, name: '조선 후기', kpPerQ: 170, fee: 2500, streak: 6, sky: '#bcdde2',
    unlocks: ['역사 보스전'],
    conds: [{ type: 'subjEra', n: 35, label: '수학·영어 문제 35개 맞히기' },
            { type: 'eraTypes', era: 6, n: 2, minLv: 1, label: '조선 후기 건물 2종 건설' },
            { type: 'maxLv', lv: 7, n: 2, label: '건물 2채 Lv.7 이상' },
            { type: 'boss', n: 1, label: '보스전 1회 승리' },
            { type: 'power', n: 1, label: '강국 칭호 1개' }] },
  { id: 7, name: '근현대·대한민국', kpPerQ: 280, fee: 6000, streak: 7, sky: '#c8e4ec',
    unlocks: ['국보 대역사 (대한민국 역사관)', '무한 명예 랭킹'],
    conds: [{ type: 'subjEra', n: 40, label: '수학·영어 문제 40개 맞히기' },
            { type: 'wonder', stage: 5, label: '대역사 5단계 완공' },
            { type: 'power', n: 1, label: '강국 칭호 1개' }] },
  // ---- v1.7: 역사 너머의 시대 (수학·영어 문제가 함께 나와요) ----
  { id: 8, name: '현대 대한민국', kpPerQ: 420, fee: 12000, streak: 7, sky: '#bfe3f2',
    unlocks: ['10×10 영토 확장', '첨단 연구'],
    conds: [{ type: 'subjEra', n: 45, label: '수학·영어 문제 45개 맞히기' },
            { type: 'eraTypes', era: 8, n: 3, minLv: 1, label: '현대 건물 3종 건설' },
            { type: 'mapSize', size: 10, label: '마을 10×10 확장' },
            { type: 'power', n: 1, label: '강국 칭호 1개' }] },
  { id: 9, name: '우주 시대', kpPerQ: 600, fee: 25000, streak: 8, sky: '#0d1b3d', theme: 'space',
    unlocks: ['우주 유물', '우주 연구', '달빛 마을'],
    conds: [{ type: 'subjEra', n: 50, label: '수학·영어 문제 50개 맞히기' },
            { type: 'eraTypes', era: 9, n: 3, minLv: 3, label: '우주 건물 3종 Lv.3 이상' },
            { type: 'techs', n: 18, label: '연구 18종 완료' },
            { type: 'relics', n: 30, label: '서로 다른 유물 30종 발굴' },
            { type: 'power', n: 1, label: '강국 칭호 1개' }] },
  { id: 10, name: '외계 시대', kpPerQ: 850, fee: 50000, streak: 8, sky: '#2a1048', theme: 'alien',
    unlocks: ['은하 연합', '외계 유물'],
    conds: [{ type: 'subjEra', n: 60, label: '수학·영어 문제 60개 맞히기' },
            { type: 'eraTypes', era: 10, n: 4, minLv: 5, label: '외계 건물 4종 Lv.5 이상' },
            { type: 'maxLv', lv: 10, n: 8, label: '건물 8채 Lv.10 달성' },
            { type: 'relics', n: 35, label: '서로 다른 유물 35종 발굴' },
            { type: 'power', n: 1, label: '강국 칭호 1개' }] },
];

export const MAX_ERA = 10;
export const HISTORY_ERA = 7;   // 한국사 문제가 있는 마지막 시대 (8단계부터는 총복습 + 수학·영어)

// 영토 확장 (지도 크기 → 비용). 4×4는 기본.
export const EXPAND = {
  6: { era: 2, kp: 900, gold: 250000 },   // v2.3.9: 2단계부터 (4×4 꽉 참 막힘 방지)
  8: { era: 5, kp: 6000, gold: 300000000 },
  10: { era: 8, kp: 30000, gold: 40000000000 },   // v2.3.9: 5000억 → 400억
};

export const BAL = {
  startGold: 150,
  // 건물 레벨업: 비용 = 기본가 × upgradeMult^현재레벨, 수익 = 레벨당 +80%
  upgradeMult: 2.1,
  incomePerLv: 0.65,          // v2.3.9: 0.8 → 0.65 (엽전이 너무 빨리 불어나지 않게)
  maxLv: 10,
  evolveLv: [5, 10],          // 외형 진화 + 수익 2배 보너스
  // 같은 건물 추가 건설: 엽전 = 기본가 × copyMult^(이미 지은 수)
  copyMult: 1.6,
  maxCopies: 3,
  // 창고
  storageMin: 15,
  // 퀴즈
  combo3: 1.5,                // 3연속
  combo5: 2.0,                // 5연속(피버)
  feverSec: 30,               // 피버: 엽전 수익 2배
  feverGold: 2,
  wrongCooldown: 5,           // 오답 쿨타임(초)
  requeueAfter: 3,            // 오답은 n문제 뒤 다시 출제
  prevEraRatio: 0.3,          // 이전 시대 문제 비율
  // 배치 시너지
  synergyBonus: 0.25,
  synergyBonusBoosted: 0.5,   // 5단계(조선 전기)부터
  synergyBoostEra: 5,
  // 위인
  heroBase: 2.0, heroPerLv: 0.125, heroFav: 0.5, heroMaxLv: 5,
  // 유물 세트
  setBonus: 0.5,
  relicRates: { common: 0.55, rare: 0.28, treasure: 0.13, national: 0.04 },
  relicPity: 5,               // 5번 연속 중복이면 다음은 새 유물 확정
  // 타임어택
  taSec: 60, taCooldownMin: 20, taKpRatio: 0.6, taGoldSec: 20,
  // 보스전 (6단계~ 반복 도전) · 시대 돌파 보스전 공통
  bossQ: 8, bossCooldownMin: 20, bossKpQ: 15,
  battleHearts: 5,            // 내 체력(하트)
  battleCrit: 3,              // n연속 정답부터 필살 공격(2칸)
  // 친구 전쟁 (PvP)
  war: {
    minEra: 2,                // 2단계부터 전쟁 가능
    daily: 3,                 // 하루 선전포고 횟수
    pendingMin: 10,           // 선전포고 응답 대기(분)
    protectMin: 20,           // 전쟁 뒤 보호 시간(분) — 이 시간엔 공격받지 않아요
    quizN: 5,                 // 전투 준비 퀴즈 수 (실력 대결)
    quizBonus: 0.10,          // 정답 1개당 전투력 +10%
    speedBonus: 0.05,         // 빨리 맞히면 최대 +5% 더 (3초 안 = 만점, 12초면 0)
    qSec: 15,                 // 문제당 제한 시간(초)
    luck: 0.05,               // 운은 ±5%만 — 실력(퀴즈)이 승부를 가르도록
    payRate: { close: 0.05, clear: 0.1, crush: 0.15 },  // 진 쪽이 내는 배상금(가진 엽전의 %)
    heroBase: 0.15, heroPerLv: 0.05, heroMilitary: 0.15, maxHeroes: 3,
    defendBonus: 0.1,         // 수비 쪽 성벽 보너스
    tiredMin: 10,             // 전쟁 뒤 일손 부족(분)
    winFame: 40, winKpQ: 6, loseKpQ: 2,
    repairRate: 0.25,         // 수리비 = 건물 엽전 가격 × 레벨 × 이 값
  },
  // 학급 채팅
  chat: { maxLen: 60, gapSec: 4, keep: 50 },
  // 협동 위기
  crisisEveryMin: 20, crisisDaily: 5, crisisKpQ: 3, crisisGoldSec: 60,
  // 친구 마을 함께 놀기: OX 퀴즈 정답 KP는 하루 30문제까지, 보물은 하루 25개까지 (엽전 꾸러미 = 15초치 수익, 보물 상자는 3배)
  oxDaily: 30, treasureDaily: 25, treasureSec: 15,
  // 4대 국력 (군사·문화·경제·과학) — 점수 = 건물(시대×레벨×bldg) + 배치 위인(시대×Lv×hero) + 연구(레벨×시대×tech) + 유물 시대 세트(시대×set, 문화)
  //  한 분야가 지금 시대의 need 이상이면 그 분야 강국 칭호
  //  need: 우리 반 실제 마을(2026-12-03)에서 그 시대 조건을 거의 채운 친구가 한 분야를 막 넘는 수준으로 맞춤
  //        (초안 시대²×30 → 1~6단계는 시대²×25, 7단계부터는 건물이 많이 쌓여서 조금 더 높게)
  power: { bldg: 10, hero: 15, tech: 20, set: 30, techCap: 99,
    need: [0, 30, 100, 225, 400, 625, 900, 1000, 1400, 1900, 2500] },
  // 대역사
  wonderIncomeBonus: 0.15,    // 단계당 전체 수익 +15%
  // 명성
  fame: { era: 100, set: 200, wonder: 500, boss: 60, dup: { common: 2, rare: 5, treasure: 12, national: 30 }, endless: 1 },
  // 유물 발굴 비용(엽전) — 현재 시대 기준
  relicCost: [0, 0, 0, 30000, 900000, 25000000, 600000000, 15000000000, 300000000000, 6000000000000, 120000000000000],
};

// 시대 돌파 보스 — 정답이면 공격, 틀리면 내 하트가 줄어요. hp = 맞혀야 하는 공격 수
export const ERA_BOSSES = [
  null,
  { id: 'e_han',    name: '한나라 대군',        foe: '한나라군',   hp: 5,
    kind: 'inv', line: '왕검성의 문을 열고 한나라에 항복하라!',
    story: '기원전 109년, 한나라 군대가 고조선의 왕검성으로 쳐들어왔어요. 고조선 사람들은 1년 가까이 성을 지키며 맞섰어요. 이번엔 우리가 끝까지 지켜 내요!' },
  { id: 'e_sui',    name: '수나라 113만 대군',  foe: '수나라군',   hp: 6,
    kind: 'inv', line: '고구려는 당장 수나라에 무릎을 꿇어라!',
    story: '612년 수나라가 113만 대군으로 고구려를 침략했어요. 을지문덕 장군처럼 살수에서 적을 크게 물리쳐 봐요!' },
  { id: 'e_tang',   name: '나당 전쟁',          foe: '당나라군',   hp: 7,
    kind: 'inv', line: '신라 땅도 이제 당나라가 다스리겠다!',
    story: '삼국 통일 뒤 당나라가 한반도 전체를 차지하려 했어요. 신라는 매소성과 기벌포 싸움에서 당나라 군대를 몰아냈어요!' },
  { id: 'b_khitan', name: '거란의 침입',        foe: '거란군',     hp: 8,
    kind: 'inv', line: '고려가 차지한 옛 고구려 땅을 내놓아라!',
    story: '1018년 거란이 10만 대군으로 다시 쳐들어왔어요. 강감찬 장군처럼 귀주에서 크게 물리쳐요!' },
  { id: 'b_imjin',  name: '임진왜란',           foe: '왜군',       hp: 9,
    kind: 'inv', line: '명나라로 가는 길을 빌려 달라!',
    story: '1592년 일본이 조선을 침략했어요. 바다의 이순신 장군과 곳곳의 의병처럼 나라를 지켜 내요!' },
  { id: 'b_yangyo', name: '병인양요·신미양요',  foe: '서양 함대',  hp: 10,
    kind: 'inv', line: '강화도를 내주고 통상을 허락하라!',
    story: '프랑스와 미국 함대가 강화도를 공격했어요. 양헌수·어재연 장군처럼 강화도를 지켜요!' },
  { id: 'e_mangak', name: '망각 대마왕',        foe: '역사를 잊게 만드는 그림자', hp: 12,
    kind: 'dip', line: '역사 따위는 다 잊어버려라~!',
    story: '“역사를 잊은 민족에게 미래는 없다.” 우리 역사를 잊게 만드는 망각 대마왕이 나타났어요. 반만년 역사 지식으로 물리쳐요!' },
  { id: 'e_smog',   name: '스모그 괴물',        foe: '공장 매연과 미세 먼지', hp: 12, mix: true,
    kind: 'dis', line: '콜록! 미세 먼지로 하늘을 덮어 주마!',
    story: '빠르게 발전한 도시에 매연과 미세 먼지를 먹고 자란 스모그 괴물이 나타났어요. 역사·수학·영어 실력으로 맑은 하늘을 되찾아요!' },
  { id: 'e_meteor', name: '우주 쓰레기 폭풍',   foe: '부서진 인공위성 조각', hp: 14, mix: true,
    kind: 'dis', line: '우주 정거장을 산산조각 내 주마!',
    story: '고장 난 인공위성과 로켓 조각이 모여 거대한 폭풍이 되었어요. 우주 정거장을 지키려면 정확한 계산과 지식이 필요해요!' },
  { id: 'e_alien',  name: '제노 함대 사령관',   foe: '은하 침략 함대', hp: 16, mix: true,
    kind: 'inv', line: '이 행성을 은하 함대에 넘겨라!',
    story: '은하 저편에서 제노 함대가 나타나 “지식이 없는 행성은 우리 것!”이라고 외쳐요. 지금까지 배운 모든 것으로 지구를 지켜요!' },
];

// v2.0: 시대 돌파 역경 — 시대마다 2~3종 중 하나 (첫 번째는 위의 돌파 보스). 응시료를 낼 때 정해져서 이길 때까지 그대로예요
//  kind: inv 침략 · dip 외교 압박 · eco 경제 압박 · dis 재해 · pla 역병
export const KINDS = { inv: '침략', dip: '외교 압박', eco: '경제 문제', dis: '재해', pla: '역병', soc: '나라 안의 문제' };
const MORE_EVENTS = [
  null,
  [{ id: 'e_drought', name: '긴 가뭄', foe: '메마른 하늘', hp: 5, kind: 'dis', line: '한 방울의 비도 내리지 않으리라…',
     story: '여러 달 동안 비가 오지 않아 강물이 줄고 곡식이 말라 가요. 물길을 내고 곡식을 아껴 나누며 가뭄을 이겨 내요!' },
   { id: 'e_raid', name: '이웃 부족의 약탈', foe: '이웃 부족 무리', hp: 5, kind: 'inv', line: '겨울 양식을 몽땅 내놓아라!',
     story: '추수가 끝나자 이웃 부족이 곡식 창고를 노리고 몰려왔어요. 마을과 곡식을 지켜 내요!' }],
  [{ id: 'e_wa', name: '왜와의 교섭', foe: '왜의 사신단', hp: 6, kind: 'dip', line: '철과 기술자를 보내지 않으면 바다가 시끄러워질 것이오.',
     story: '바다 건너 왜가 사신을 보내 무리한 요구를 해 왔어요. 지혜롭게 이야기를 나누고 나라의 이익을 지켜요!' }],
  [{ id: 'e_refugee', name: '유민 수용 문제', foe: '이웃 나라의 요구', hp: 7, kind: 'dip', line: '우리 땅에서 온 사람들을 당장 돌려보내시오!',
     story: '전쟁이 끝난 뒤 나라를 잃은 많은 사람이 우리 땅으로 왔어요. 이웃 나라는 그들을 돌려보내라고 해요. 모두가 함께 살 길을 찾아요!' },
   { id: 'e_pirate', name: '해적의 무역로 봉쇄', foe: '바다의 해적단', hp: 7, kind: 'eco', line: '이 바다를 지나가려면 짐의 절반을 내놓아라!',
     story: '해적들이 바닷길을 막아 상인들의 배가 오가지 못해요. 장보고처럼 바닷길을 되찾아 무역을 살려요!' }],
  [{ id: 'b_mongol', name: '몽골의 침입', foe: '몽골군', hp: 8, kind: 'inv', line: '성문을 열어라! 항복하면 백성은 해치지 않겠다.',
     story: '세계 제국 몽골이 쳐들어왔어요. 강화도로 도읍을 옮기고 끝까지 맞서 싸워요!' },
   { id: 'e_plague', name: '돌림병 확산', foe: '돌림병', hp: 8, kind: 'pla', line: '콜록콜록… 온 마을로 퍼져 주마!',
     story: '마을마다 돌림병이 번져 많은 사람이 앓아누웠어요. 깨끗한 물과 약초, 의원의 지혜로 병을 막아요!' }],
  [{ id: 'e_famine', name: '큰 흉년', foe: '굶주림', hp: 9, kind: 'dis', line: '올해는 쌀 한 톨도 거두지 못하리라…',
     story: '가뭄과 홍수가 겹쳐 곡식을 거의 거두지 못했어요. 창고를 열어 곡식을 나누고 새 농사법으로 이겨 내요!' }],
  [{ id: 'b_byeongja', name: '병자호란', foe: '청군', hp: 10, kind: 'inv', line: '청나라를 임금의 나라로 섬겨라!',
     story: '1636년 청나라가 쳐들어왔어요. 남한산성에서 버틴 사람들처럼 끝까지 나라를 지켜요!' },
   { id: 'e_trade', name: '열강의 통상 압박', foe: '열강의 상선단', hp: 10, kind: 'eco', line: '세금 없이 우리 물건을 팔게 해 주시오.',
     story: '힘센 나라들의 큰 배가 몰려와 자기들에게만 유리한 장사를 하자고 해요. 우리 물건과 시장을 지켜 내요!' }],
  [{ id: 'e_open', name: '개항 요구', foe: '운요호 함대', hp: 12, kind: 'dip', bg: 'b_yangyo', line: '항구를 열고 조약에 도장을 찍으시오!',
     story: '1875년 일본 군함 운요호가 강화도 앞바다에 나타나 항구를 열라고 요구했어요. 나라의 문을 지혜롭게 여는 길을 찾아요!' },
   { id: 'e_debt', name: '일본에 진 나랏빚', foe: '나랏빚 1300만 원', hp: 12, kind: 'eco', line: '빚을 못 갚으면 나라를 내놓아야 할 것이오.',
     story: '일본이 억지로 빌려준 나랏빚 1300만 원 때문에 나라가 위태로워졌어요. 국채 보상 운동처럼 온 국민이 힘을 모아 빚을 갚아요!' }],
  [{ id: 'e_imf', name: '외환 위기', foe: '바닥난 달러', hp: 12, kind: 'eco', mix: true, line: '달러가 바닥났다! 빌린 돈을 당장 갚아라!',
     story: '1997년 나라에 달러가 바닥나 많은 회사가 문을 닫았어요. 금 모으기 운동처럼 온 국민이 힘을 모아 위기를 넘겨요!' }],
  [{ id: 'e_station', name: '우주 정거장 고장', foe: '고장 난 우주 정거장', hp: 14, kind: 'eco', mix: true, bg: 'e_meteor', line: '삐— 산소 장치 이상! 전력이 부족합니다!',
     story: '우주 정거장의 태양 전지판과 산소 장치가 한꺼번에 고장 났어요. 비싼 부품을 아껴 쓰며 정확한 계산으로 고쳐 내요!' }],
  [{ id: 'e_signal', name: '외계 신호', foe: '정체 모를 외계 신호', hp: 16, kind: 'dip', mix: true, line: '…삐리삐리… 너희는 누구인가… 대답하라…',
     story: '먼 은하에서 정체를 알 수 없는 신호가 들어왔어요. 친구가 되자는 걸까요, 경고일까요? 모든 지식을 모아 뜻을 풀어 내요!' }],
];
export const ERA_EVENTS = ERA_BOSSES.map((b, e) => b ? [b, ...(MORE_EVENTS[e] || [])] : null);
// 대응 4택 — 상성: good 유리 · normal 보통 · bad 불리
export const RESPONSES = { mil: '군사로 막는다', cul: '문화·외교로 푼다', eco: '경제로 달랜다', sci: '기술로 대응한다' };
export const AFFINITY = {
  inv: { mil: 'good', cul: 'bad', eco: 'normal', sci: 'bad' },
  dip: { mil: 'bad', cul: 'good', eco: 'normal', sci: 'normal' },
  eco: { mil: 'normal', cul: 'normal', eco: 'good', sci: 'bad' },
  dis: { mil: 'bad', cul: 'bad', eco: 'normal', sci: 'good' },
  pla: { mil: 'normal', cul: 'normal', eco: 'bad', sci: 'good' },
  soc: { mil: 'bad', cul: 'good', eco: 'normal', sci: 'normal' },
};
// v2.1: 돌파 조건에 ‘이 시대 역사 사건 모두 해결’ 더하기
for (let e = 1; e < ERAS.length; e++) ERAS[e].conds.unshift({ type: 'hist', label: '이 시대 역사 사건 해결' });

// 역사 보스전 (6단계~). questionEras: 출제 시대
export const BOSSES = [
  { id: 'b_khitan',  name: '거란의 침입',       foe: '거란군',    era: 4, questionEras: [4],    color: '#6b4f2a', hero: '서희·강감찬',
    story: '993년부터 거란이 세 차례 고려를 침입했어요. 외교와 전투로 나라를 지켜 봅시다!' },
  { id: 'b_mongol',  name: '몽골의 침입',       foe: '몽골군',    era: 4, questionEras: [4],    color: '#4b5a6b', hero: '김윤후·삼별초',
    story: '세계 제국 몽골이 쳐들어왔어요. 강화도로 도읍을 옮기고 끝까지 맞서 싸웁시다!' },
  { id: 'b_imjin',   name: '임진왜란',          foe: '왜군',      era: 5, questionEras: [5],    color: '#7a2f2f', hero: '이순신·의병',
    story: '1592년 일본이 조선을 침략했어요. 바다와 땅에서 나라를 지켜 냅시다!' },
  { id: 'b_byeongja',name: '병자호란',          foe: '청군',      era: 6, questionEras: [6],    color: '#3f4a3c', hero: '남한산성의 사람들',
    story: '1636년 청나라가 침입했어요. 남한산성에서 버틴 역사를 기억하며 문제를 풀어 봐요!' },
  { id: 'b_yangyo',  name: '병인양요·신미양요', foe: '서양 함대', era: 6, questionEras: [6, 7], color: '#2f4a6b', hero: '양헌수·어재연',
    story: '프랑스와 미국 함대가 강화도에 쳐들어왔어요. 강화도를 지켜 냅시다!' },
];

// 협동 위기 이벤트 — 시대에 맞는 위기 문구
export const CRISES = [
  { id: 'c_flood',  name: '큰 홍수',      kind: 'dis', text: '강물이 넘쳐 마을이 잠기려 해요!' },
  { id: 'c_drought',name: '가뭄',         kind: 'dis', text: '비가 오지 않아 논밭이 말라 가요!' },
  { id: 'c_fire',   name: '불이 났어요',  kind: 'dis', text: '마을 건물에 불이 붙었어요!' },
  { id: 'c_pirate', name: '해적 출몰',    kind: 'inv', text: '바닷가에 해적이 나타났어요!' },
  { id: 'c_plague', name: '돌림병',       kind: 'pla', text: '마을에 돌림병이 돌아요!' },
  { id: 'c_thief',  name: '도둑 소동',    kind: 'inv', text: '창고에 도둑이 들었어요!' },
];

// v2.0: 소식 이벤트 (1단계부터 2~4분마다, 화면을 막지 않는 한 줄 알림)
//  좋은 소식: 엽전 = 지금 수익 60~100초치 · 나쁜 소식: 창고 엽전 5~10% 잃음
//  군사강국이면 나쁜 소식 피해 절반, 과학강국이면 나쁜 소식이 오는 확률 절반
export const NEWS = {
  everySec: [120, 240], badRate: 0.4, goodSec: [60, 100], badCut: [0.05, 0.1],
  good: [
    { id: 'n_harvest', text: n => `${n}에 풍년이 들었어요!` },
    { id: 'n_festival', text: n => `${n}에서 축제가 열렸어요!` },
    { id: 'n_artisan', text: n => `솜씨 좋은 장인이 ${n}에 와서 살기로 했어요!` },
    { id: 'n_shard', text: () => '밭을 갈다가 옛 유물 조각을 찾았어요!' },
  ],
  bad: [
    { id: 'n_dry', text: () => '작은 가뭄이 들었어요…' },
    { id: 'n_bandit', text: () => '도적 떼가 창고를 털었어요…', mil: '도적 떼가 왔지만 군사들이 막아 냈어요!' },
    { id: 'n_flood', text: () => '강물이 넘쳐 창고가 젖었어요…' },
  ],
};

// 명성으로 열리는 특수 꾸미기
export const FAME_DECOR = [
  { id: 'd_jangseung', fame: 150 },
  { id: 'd_pond', fame: 500 },
  { id: 'd_lantern', fame: 1200 },
  { id: 'd_flagpole', fame: 3000 },
];
