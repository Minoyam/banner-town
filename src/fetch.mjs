// 새 자료를 받아 data/ 에 저장한다. 받지 못하면 저장한 자료를 그대로 두고, 화면에 알릴 표시만 남긴다.
import fs from 'node:fs';
import { readGenrank } from './genrank.mjs';
import { normalize } from './notices.mjs';
import { remember, rule } from './model.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url);
const read = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
const save = (p, v) => fs.writeFileSync(at(p), JSON.stringify(v, null, 1) + '\n');
const kst = (t) => new Date(new Date(t).getTime() + 9 * 36e5).toISOString().slice(0, 10), today = kst(Date.now());
const why = (e, hide) => String(e.message).replaceAll(hide || '\0', '(가림)'); // 기록에 키나 서버 주소를 남기지 않는다

const notices = async () => {
  const url = process.env.NOTICE_API_URL, file = process.argv[2]; // 파일을 주면 그 파일로 만든다
  if (!url && !file) return console.log('공고: NOTICE_API_URL 이 없어 저장한 자료를 씁니다');
  const saved = fs.existsSync(at('data/notices.json')) ? read('data/notices.json') : null;
  try {
    const raw = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : await fetch(url, { signal: AbortSignal.timeout(60000) }).then((r) => { if (!r.ok) throw new Error(`공고 서버 ${r.status}`); return r.json(); });
    const list = normalize(raw, { places: read('data/checked/lh-places.json'), types: read('data/checked/lh-types.json'), myhome: read('data/checked/myhome.json') });
    for (const s of ['청약홈', 'LH']) if (!list.some((x) => x.source === s)) throw new Error(`${s} 공고가 하나도 없음`);
    if (saved && list.length < saved.notices.length / 2) throw new Error(`공고가 갑자기 줄어듦: ${saved.notices.length} → ${list.length}`);
    const last = list.map((x) => x.announced || '').sort().pop(), checked = raw.generatedAt ? kst(raw.generatedAt) : today;
    if (Date.parse(checked) - Date.parse(last) > 7 * 864e5) throw new Error(`새 공고가 ${last} 뒤로 없음. 서버가 멈춘 것으로 봄`);
    const since = Object.fromEntries(['청약홈', 'LH', '마이홈'].map((s) => [s, list.filter((x) => x.source === s).map((x) => x.announced).filter(Boolean).sort()[0]]));
    save('data/notices.json', { checked, since, notices: list });
    const todo = list.filter((x) => x.windows.some((w) => w.end >= today) && ['서울', '경기', '인천'].includes(x.region) && (x.unplaced || x.untyped));
    console.log(`공고 ${list.length}건 저장. 원문을 더 확인할 공고 ${todo.length}건`);
    for (const x of todo) console.log(`  - ${x.id} ${x.name}: ${[x.unplaced && '동네 모름', x.untyped && '신혼·청년 주택형 모름'].filter(Boolean).join(', ')}`);
  } catch (e) {
    if (!saved) throw e;
    save('data/notices.json', { ...saved, failed: today });
    console.warn(`공고를 받지 못해 ${saved.checked} 자료를 씁니다: ${why(e, url)}`);
  }
};
const genrank = async () => {
  const key = process.env.GENRANK_API_KEY;
  if (!key) return console.log('GenRank: GENRANK_API_KEY 가 없어 저장한 자료를 씁니다');
  const { failed, ...saved } = read('data/genrank.json'), areas = read('config/areas.json');
  try {
    const got = await readGenrank({ key, slugs: read('config/questions.json').map((q) => q.genrank), saved, today, usable: (name) => Boolean(rule(name, areas)) });
    save('data/genrank.json', { ...got, kept: remember(areas, saved, got) });
    console.log(`GenRank ${got.week} 주 (${got.how})`);
  } catch (e) {
    save('data/genrank.json', { ...saved, failed: today });
    console.warn(`GenRank 자료를 받지 못해 ${saved.week} 주 자료를 씁니다: ${why(e, key)}`);
  }
};
await notices();
await genrank();
