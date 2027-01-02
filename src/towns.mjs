// 지도: 서울·경기·인천의 시·군·구마다 AI 답에 나온 횟수와 남은 청약을 붙인다. 자리는 config/towns.json 에 있다.
import { DONG } from './web/places.js';

// 이름만으로 시·군·구를 알 수 있는 신도시와 동네
const TOWN = { 분당: '성남시', 판교: '성남시', 정자: '성남시', 서현: '성남시', 수지: '용인시', 기흥: '용인시', 영통: '수원시', 망포: '수원시', 매탄: '수원시', 일산: '고양시', 일산서구: '고양시', 화정: '고양시', 원흥: '고양시', 삼송: '고양시', 행신: '고양시', 능곡: '고양시', 향동: '고양시', 운정: '파주시', 동탄: '화성시', 동탄2: '화성시', 봉담: '화성시', 향남: '화성시', 평촌: '안양시', 관양: '안양시', 산본: '군포시', 고잔: '안산시', 초지: '안산시', 미사: '하남시', 감일: '하남시', 철산: '광명시', 하안: '광명시', 다산: '남양주시', 별내: '남양주시', 남양주왕숙: '남양주시', 왕숙: '남양주시', 역곡: '부천시', 풍무: '김포시', 성남금토: '성남시', 수원당수: '수원시', 계양: '인천 계양구', '송도 국제도시': '인천 연수구', 송도: '인천 연수구', 검단: '인천 검단구', 청라: '인천 서해구', 명: '중구', 신당: '중구' };
const AWAY = /부산|대구|대전|광주(?!시|\s*\(경기)|울산|세종|강원|충[남북청]|전[남북라]|경[남북상]|제주|청주|천안|아산|원주|춘천|속초|여수|순천|군산|창원|김제|남원|괴산/;
const dong = new Map(Object.entries(DONG).flatMap(([gu, list]) => list.split(' ').map((d) => [d.replace('*', ''), gu.split(' ')[1]])));
const bare = (s) => s.replace(/(신도시|지구|국제도시|역)$/, '').replace(/(?<=[가-힣])\d*동$/, '');
const last = (name) => name.split(' ').pop();
const split = (name) => name.split(/[\s(),]+/).filter((w) => w && !/^(서울(특별시|시)?|경기도?|인천(광역시)?|동네|지역)$/.test(w));

// AI 가 말한 이름이 어느 시·군·구인지. 확실하지 않으면 null 이고, 지도에서 세지 않는다
export const townOf = (name, towns) => {
  if (AWAY.test(name)) return null;
  const incheon = /인천/.test(name), words = split(name);
  const city = (w) => towns.find((t) => { const n = last(t); return (n === w || (n.length > 2 && n.slice(0, -1) === w && w !== '양평' && w !== '서해')) && (n !== '중구' || /서울|신당|명동/.test(name)) && (!incheon || t.startsWith('인천')); });
  for (const w of words) { const t = city(w); if (t) return t; } // '성동구', '용인 수지', '금호동 (서울 성동구)'
  for (const w of words) { const b = bare(w), t = TOWN[w] || TOWN[b] || dong.get(w) || dong.get(b); if (towns.includes(t) && (!incheon || t.startsWith('인천'))) return t; }
  return null;
};
// 시·군·구마다: 이름별로 나온 횟수(names, 많은 순서), 질문마다 그 시·군·구를 말한 답(asked), 모두 합친 수(n)와 가장 많게 잡은 수(most).
// 답 하나가 '관악구'와 '신림'을 함께 말했을 수 있어 이름끼리 그대로 더하지 않는다.
// 질문과 AI 가 같은 답 네 개(4주) 안에서, 적게 잡으면 가장 많이 나온 이름의 수이고 많게 잡으면 이름을 모두 더한 수(답 수를 넘지 않게)다
export const mentions = (questions, towns) => {
  const each = new Map(), out = new Map(towns.map((t) => [t, { names: [], asked: [], n: 0, most: 0 }]));
  for (const { id, areas, ai } of questions) {
    const cells = new Map();
    for (const [name, slug, n, by = []] of areas) {
      if (!each.has(name)) each.set(name, { name, slug, n: 0, town: townOf(name, towns), own: split(name).length === 1 && /^[가-힣]+[시군구]$/.test(last(name)) });
      const v = each.get(name); v.n += n;
      if (!v.town) continue;
      if (!cells.has(v.town)) cells.set(v.town, { by: by.map(() => 0), sum: by.map(() => 0) });
      const c = cells.get(v.town); by.forEach((k, i) => { c.by[i] = Math.max(c.by[i], k); c.sum[i] += k; });
    }
    for (const [town, { by, sum }] of cells) {
      const o = out.get(town), n = by.reduce((a, b) => a + b, 0);
      o.asked.push({ q: id, n, by }); o.n += n; o.most += sum.reduce((a, b, i) => a + Math.min(ai?.[i]?.trials ?? b, b), 0);
    }
  }
  for (const v of each.values()) if (v.town) { const o = out.get(v.town); o.names.push([v.name, v.slug, v.n]); if (v.own) o.slug ||= v.slug; }
  for (const v of out.values()) v.names.sort((x, y) => y[2] - x[2]);
  return out;
};
