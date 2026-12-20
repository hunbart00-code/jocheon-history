// =============================================================
//  그림 파일 불러오기 — img/list.json 에 적힌 그림만 불러옵니다.
//  (‘그림 만들기 도우미’가 img.zip 을 만들 때 list.json 을 함께 넣어 줍니다)
//  그림이 없는 항목은 코드로 그린 도트 그림이 그대로 나옵니다.
//
//  폴더 규칙
//   img/buildings/{건물아이디}.png   예) img/buildings/bulguksa.png
//   img/wonder/stage0.png ~ stage5.png
//   img/decor/{꾸미기아이디}.png     예) img/decor/d_pine.png
//   img/heroes/{위인아이디}.png      예) img/heroes/h_sejong.png
//   img/relics/{유물아이디}.png      예) img/relics/r4_5.png
//   img/icons/{아이콘이름}.png       예) img/icons/coin.png
//   img/bosses/{보스아이디}.png      예) img/bosses/b_mongol.png
//   img/scenery/{이름}.png           배경 나무·바위  예) pine, blossom, maple, rock
//   img/people/e{시대}_{0~5}.png      시대별 주민 6명, s{시대}.png 병사  예) e5_0.png, s5.png
//   img/ui/{이름}.png                버튼·판넬  예) btn_red, panel_wood, tile_cream, ribbon_red
//   img/events/{역경아이디}.webp      시대 돌파 역경 장면 배경 (제미나이)  예) e_han.webp
// =============================================================
const reg = new Map();   // 'buildings/bulguksa' → HTMLImageElement
const LAZY = ['events', 'side', 'era', 'units', 'battle', 'towers', 'foes', 'cards', 'goods', 'trade', 'field', 'eraheroes', 'audio', 'chars'], lazy = new Map();   // 'events/e_han' → 'img/events/e_han.webp'

function loadOne(path) {
  return new Promise(res => {
    const im = new Image();
    const t = setTimeout(() => res(null), 6000);
    im.onload = () => { clearTimeout(t); res(im); };
    im.onerror = () => { clearTimeout(t); res(null); };
    im.src = 'img/' + path;
  });
}

export async function preloadImages() {
  let list = [];
  try {
    const r = await fetch('img/list.json?v=202612201400', { cache: 'no-cache' });
    if (r.ok) list = await r.json();
  } catch (e) { list = []; }
  if (!Array.isArray(list) || !list.length) return 0;
  // 큰 장면 그림(events)은 처음에 다 받지 않고, 필요할 때 주소로 바로 불러와요
  for (const p of list) if (LAZY.some(f => p.startsWith(f + '/'))) lazy.set(p.replace(/\.(png|webp|jpg|webm|mp4|mp3|wav|ogg|m4a)$/i, ''), 'img/' + p);
  list = list.filter(p => !LAZY.some(f => p.startsWith(f + '/')));
  // 주민의 옆·뒷모습은 첫 화면이 뜬 뒤에 천천히 받아요 (처음 내려받는 양을 줄여요)
  const later = list.filter(p => /^people\/.+_(s|b)\.\w+$/.test(p)); list = list.filter(p => !later.includes(p));
  const key = p => p.replace(/\.(png|webp|jpg|webm|mp4|mp3|wav|ogg|m4a)$/i, '');
  const results = await Promise.all(list.map(async p => [p, await loadOne(p)]));
  for (const [p, im] of results) if (im) reg.set(key(p), im);
  setTimeout(async () => { for (let i = 0; i < later.length; i += 8) { const part = await Promise.all(later.slice(i, i + 8).map(async p => [p, await loadOne(p)])); for (const [p, im] of part) if (im) reg.set(key(p), im); } }, 1500);
  return reg.size;
}

export const getImage = (folder, id) => reg.get(folder + '/' + id) || null;
// 불러온 그림의 주소 (도트 그림을 크게 그대로 보여 줄 때)
export const imageSrc = (folder, id) => reg.get(folder + '/' + id)?.src || lazy.get(folder + '/' + id) || null;
export const imageCount = () => reg.size;

export const uiImages = () => [...reg.keys()].filter(k => k.startsWith('ui/')).map(k => k.slice(3));
