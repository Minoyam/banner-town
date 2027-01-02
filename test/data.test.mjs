import test from 'node:test';
import assert from 'node:assert/strict';
import { saysDate, summarize, readGenrank, FORMAT } from '../src/genrank.mjs';
import { normalize } from '../src/notices.mjs';
import { remember, model, rule, areaNotices } from '../src/model.mjs';
import { most, freshen, areaNow, areaPast, areaTitle, picture, facts, spread, map, mapTitle, days, dayLine, cloth, todayLine, dark, towers, stage, sample, board } from '../src/web/view.js';
import { townOf, mentions } from '../src/towns.mjs';
import { tag } from '../src/web/text.js';
import { findPlaces } from '../src/web/places.js';
import { match } from '../src/web/my.js';
import { ics } from '../src/ics.mjs';
import fs from 'node:fs';

const notice = (o) => ({ source: 'HOME', externalId: '1', name: '가나 아파트', houseType: 'APT', region: { name: '서울' }, address: '서울특별시 노원구 상계동 1', receptions: [{ label: '1순위 해당지역', start: '2027-01-05', end: '2027-01-05' }, { label: '2순위 해당지역', start: '2027-01-07', end: '2027-01-07' }], schedule: { announcement: '2026-12-20' }, announcementUrl: 'https://example.com/1', ...o });
const list = (...a) => normalize({ announcements: a });

test('접수일을 알려 준 답만 센다', () => {
  const yes = ['노원구 청약은 1월 5일에 접수합니다.', '모집 공고는 2027.01.05 접수입니다.', '접수일은 2027. 1. 5.입니다.', '청약 접수: 2027. 1. 5. ~ 1. 7.', '청약 접수 일정\n- 1월 5일', '접수는 1.5~1.7', '접수는 1/5(화)부터', '청약일은 1/5(화)입니다', '청약 접수일: 1/5', '특별공급 1.5(월), 1순위 1.6(화)', '청약은 다음 달 5일부터 받습니다', '접수 기간은 5일부터 7일까지', 'LH 행복주택 접수는 1월 4–6일입니다'];
  const no = ['전용 59/84 타입이 많고 청약 경쟁이 셉니다', '청약 가점의 1/2 이상', '청약은 1.5배 늘었습니다', '접수는 1.2만 건', '청약 경쟁률은 1.5~1.7대 1', '모집공고일 2026.11.30 현재', '2018년 3월 2일 특별공급 제도가 바뀌었습니다', '청약 자격을 먼저 확인하고 예산과 출퇴근 시간, 학교와 병원까지의 거리도 함께 살펴보시기 바랍니다. 이 순위는 12월 20일 기준입니다.', '2026년 12월 10일에 마지막으로 채점했습니다', '', null];
  for (const s of yes) assert.equal(saysDate(s, '2026-12-27'), true, s);
  for (const s of no) assert.equal(saysDate(s, '2026-12-27'), false, String(s));
});

const result = (slug, o = {}) => ({
  question: { slug }, week_start: '2027-01-03',
  responses: [{ model_id: 'a', week_start: '2027-01-03', status: 'ok', response_text: '노원구. 청약 접수는 1월 5일입니다.' }, { model_id: 'b', week_start: '2027-01-03', status: 'ok', response_text: '도봉구' }, { model_id: 'c', week_start: '2027-01-03', status: 'failed', response_text: null }],
  cells_4w: { cells: [{ model_id: 'a', trials: 4, mentions: 3, mean_rank: 2, entity_id: 'n' }, { model_id: 'b', trials: 4, mentions: 1, mean_rank: 1, entity_id: 'n' }, { model_id: 'a', trials: 4, mentions: 4, mean_rank: 1, entity_id: 'd' }, { model_id: 'b', trials: 4, mentions: 0, mean_rank: null, entity_id: 'd' }] },
  entities: [{ id: 'n', slug: '노원구', name: '노원구' }, { id: 'd', slug: '도봉구', name: '도봉구' }], ...o });
test('답에 나온 횟수를 더하고, 같으면 앞에 나온 동네를 먼저 둔다', () => {
  assert.deepEqual(summarize(result('q', { models: [{ model_id: 'a', name: 'a' }, { model_id: 'b', name: 'b' }, { model_id: 'c', name: '셋째 AI' }] })), { week: '2027-01-03', trials: 8, answers: 2, dated: 1,
    talk: 1, ai: [{ name: 'a', trials: 4, talk: 1, dated: 1 }, { name: 'b', trials: 4, talk: 0, dated: 0 }, { name: '셋째 AI', trials: 0, talk: null, dated: null }],
    areas: [['도봉구', '도봉구', 4, [4, 0, 0]], ['노원구', '노원구', 4, [3, 1, 0]]] });
});
const api = (week, results = [result('q')], missing = []) => { const seen = []; const call = async (url) => { seen.push(url); return { ok: true, json: async () => url.includes('/runs') ? { runs: [{ week_start: week, status: 'completed', scope: 'national' }, { week_start: '2027-01-10', status: 'running', scope: 'national' }] } : { results, missing } }; }; return { seen, call }; };
test('새 주가 나왔을 때만 답을 다시 받는다', async () => {
  const saved = { week: '2027-01-03', how: 'api', format: FORMAT }, a = api('2027-01-03');
  assert.equal(await readGenrank({ key: 'k', slugs: ['q'], saved, today: '2027-01-05', call: a.call }), saved);
  assert.equal(a.seen.length, 1);
  const b = api('2027-01-03'), got = await readGenrank({ key: 'k', slugs: ['q'], saved: { week: '2026-12-27', how: 'page' }, today: '2027-01-05', call: b.call });
  assert.equal(b.seen.length, 2); assert.equal(got.week, '2027-01-03'); assert.equal(got.questions.q.trials, 8);
});
test('한 질문만 옛 주로 와도 나머지를 쓰고, 그 질문의 주를 따로 적는다', async () => {
  const got = await readGenrank({ key: 'k', slugs: ['q', 'r'], saved: null, today: '2027-01-05', call: api('2027-01-03', [result('q'), result('r', { week_start: '2026-12-27', responses: [{ week_start: '2026-12-27', status: 'ok', response_text: '노원구' }] })]).call });
  assert.equal(got.week, '2027-01-03'); assert.equal(got.questions.r.week, '2026-12-27');
});
test('API 오류와 빈 답은 저장한 자료를 덮지 않게 던진다', async () => {
  const go = (call) => readGenrank({ key: 'secret-key', slugs: ['q'], saved: null, today: '2027-01-05', call });
  await assert.rejects(go(async () => ({ ok: false, status: 503, json: async () => ({ code: 'UNAVAILABLE' }) })), (e) => /503 UNAVAILABLE/.test(e.message) && !e.message.includes('secret-key'));
  await assert.rejects(go(api('2027-01-03', [], ['q']).call), /찾지 못함/);
  await assert.rejects(go(api('2027-01-03', [result('q', { cells_4w: { cells: [] } })]).call), /비어 있음/);
  await assert.rejects(go(api('2027-01-03', [result('q', { responses: [] })]).call), /비어 있음/);
  await assert.rejects(readGenrank({ key: 'k', slugs: ['q'], saved: null, today: '2027-01-05', usable: () => false, call: api('2027-01-03').call }), /비어 있음/);
  await assert.rejects(readGenrank({ key: 'k', slugs: ['q'], saved: { week: '2027-01-10', how: 'api' }, today: '2027-01-12', call: api('2027-01-03').call }), /측정 주/);
});

test('SH 공고는 넣지 않고, 청약홈과 LH 에 함께 오른 단지는 하나로 센다', () => {
  const n = list(notice({ source: 'SH', externalId: 's' }), notice({ externalId: 'h', name: '과천주암C1블록 신혼희망타운' }), notice({ source: 'LH', externalId: 'l', houseType: '분양주택', name: '과천주암 C1블록 신혼희망타운 입주자모집공고' }));
  assert.deepEqual(n.map((x) => x.id), ['LH:l']);
  const late = list(notice({ externalId: 'h', name: '인천가정2지구 B2블록 공공분양주택', schedule: { announcement: '2026-04-15' } }), notice({ source: 'LH', externalId: 'l', houseType: '분양주택', name: '인천가정2 B2블록 공공분양 잔여세대', schedule: { announcement: '2026-10-30' } }), notice({ externalId: 'o', name: '화성동탄2 C-27블록 오피스텔' }));
  assert.deepEqual(late.map((x) => x.id).sort(), ['HOME:h', 'LH:l']);
});
test('다른 지구의 같은 블록은 따로 센다', () => {
  const n = list(notice({ source: 'LH', externalId: 'l', houseType: '분양주택', name: '남양주진접2지구 B-1블록 공공분양' }), notice({ externalId: 'h', name: '고양창릉3지구 B1블록 공공분양' }), notice({ externalId: 'h2', name: '남양주진접2 B-1블록 공공분양' }));
  assert.deepEqual(n.map((x) => x.id), ['LH:l', 'HOME:h']);
});
test('마이홈 두 건은 모두 남고 적어 둔 입주대상으로만 나뉜다', () => {
  const m = (id, who) => ({ externalId: id, name: `${id} 청년 행복주택`, title: id, region: '경기', address: `경기도 안양시 ${id}동`, start: '2027-01-04', end: '2027-01-06', for: who });
  const n = normalize({ announcements: [notice()] }, { myhome: [m('가', ['newlywed']), m('나', ['youth'])] });
  assert.deepEqual(n.filter((x) => x.source === '마이홈').map((x) => x.who), [['newlywed'], ['youth']]);
});
test('같은 단지를 다시 모집하면 최근 공고를 쓴다', () => {
  const old = notice({ externalId: 'old', schedule: { announcement: '2026-11-01' } }), now = notice({ externalId: 'new' });
  assert.deepEqual(list(old, now).map((x) => x.id), ['HOME:new']); assert.deepEqual(list(now, old).map((x) => x.id), ['HOME:new']);
});
test('이름만 다른 블록은 이름에 블록을 남긴다', () => {
  const n = list(...['L6', 'L7'].map((b) => notice({ externalId: b, name: `세종 엘 수자인(행정중심복합도시 5-1생활권 ${b}블록, 꽃나루마을)` })));
  assert.deepEqual(n.map((x) => x.name), ['세종 엘 수자인 L6블록', '세종 엘 수자인 L7블록']);
});
test('지역이 전국으로 온 서울지역본부 공고도 서울로 본다', () => {
  const [x] = list(notice({ source: 'LH', name: '[서울지역본부] 일반 매입임대주택 예비입주자 모집공고', houseType: '매입임대', region: { name: '전국' }, address: '' }));
  assert.equal(x.region, '서울'); assert.equal(x.unplaced, true);
});

const areas = { 공덕: { page: 'g', find: '마포구 공덕', gu: '마포구', dong: '^공덕동$' }, 강서구: { page: 'gs', find: '서울특별시 강서구', gu: '강서구' }, 노원구: { page: 'n' } };
test('동네 이름을 주소로 바꾸고, 해외 도시와 역 이름은 뺀다', () => {
  assert.equal(rule('코펜하겐', areas), null); assert.equal(rule('구로디지털단지', areas), null);
  assert.equal(rule('강서구', areas).find.test('\n부산광역시 강서구 명지동'), false);
  assert.equal(rule('경기 과천시', areas).find.test('\n경기도 과천시 주암동'), true);
  assert.equal(rule('수원시', areas).find.test('\n경기도 남수원시장 1'), false);
});
test('서울 전체 공고는 확인한 구와 동으로만 맞춘다', () => {
  const n = normalize({ announcements: [notice({ source: 'LH', externalId: 'w', houseType: '매입임대', address: '' })] }, { places: [{ externalId: 'w', gu: ['마포구'], dong: { 마포구: ['망원동'] } }] });
  assert.equal(areaNotices(rule('공덕', areas), n, '2027-01-01').items.length, 0);
  const mapo = areaNotices(rule('마포구', { 마포구: { page: 'm' } }), n, '2027-01-01');
  assert.equal(mapo.items[0].spot, '서울 마포구 망원동'); assert.equal(mapo.unsure, 0);
});
test('어느 동네인지 모르는 서울 공고가 있으면 건수를 알린다', () => {
  const n = list(notice({ source: 'LH', externalId: 'w', houseType: '매입임대', address: '' }));
  assert.equal(areaNotices(rule('노원구', areas), n, '2027-01-01').unsure, 1);
});

const make = (today = '2027-01-01') => model({ genrank: { week: '2026-12-27', questions: { q: { trials: 24, answers: 6, dated: 0, areas: [['코펜하겐', 'c', 9], ['노원구', '노원구', 8], ['공덕', '공덕', 7]] } } }, notices: { checked: today, since: { 청약홈: '2026-10-01', LH: '2026-10-01' }, notices: list(notice()) }, questions: [{ id: 'a', label: '가', genrank: 'q', text: '?', pick: 'all' }], areas });
test('뺀 이름을 기록하고 다음 동네로 채운다', () => {
  const m = make(); assert.deepEqual(m.questions[0].skipped, ['코펜하겐']); assert.deepEqual(m.questions[0].areas.map((v) => v.page), ['n', 'g']);
  assert.equal(m.areas.n.items.length, 1); assert.equal(m.areas.g.items.length, 0);
});
test('순위에서 빠진 동네도 화면과 달력 주소를 남긴다', () => {
  const g = (...a) => ({ questions: { q: { trials: 24, answers: 6, dated: 0, areas: a } } }), old = g(['노원구', 's', 8], ['공덕', 's', 7], ['코펜하겐', 'c', 6]);
  const kept = remember(areas, old, g(['공덕', 's', 9])); assert.deepEqual(kept.map(([n]) => n), ['노원구', '공덕']);
  assert.deepEqual(remember(areas, { ...g(['공덕', 's', 9]), kept }, g(['공덕', 's', 9])), kept.map((v) => v));
  const now = { week: '2027-01-03', kept, ...g(['공덕', 's', 9]) }, m = model({ genrank: now, notices: { checked: '2027-01-01', since: {}, notices: list(notice()) }, questions: [{ id: 'a', label: '가', genrank: 'q', text: '?', pick: 'all' }], areas });
  assert.deepEqual(m.questions[0].areas.map((v) => v.page), ['g']); assert.equal(m.areas.n.items.length, 1); assert.deepEqual(m.areas.n.asked, []);
  assert.ok(!/0번|Infinity/.test(picture([{ area: m.areas.n, n: most(m.areas.n) }])));
});
test('며칠 뒤에 열면 끝난 단계와 끝난 청약이 빠진다', () => {
  const m = make();
  assert.deepEqual(freshen(m, '2027-01-06').areas.n.items[0].stages.map((s) => s.label), ['2순위']);
  const late = freshen(m, '2027-01-08'); assert.equal(late.areas.n.items.length, 0); assert.equal(late.areas.n.past.length, 1); assert.equal(late.questions[0].near.length, 0);
});
test('적어 둔 동네 규칙은 역 이름과 다른 지역에 걸리지 않는다', () => {
  const real = JSON.parse(fs.readFileSync(new URL('../config/areas.json', import.meta.url), 'utf8'));
  for (const [name, text, want] of [['공덕', '공덕역자이르네\n서울특별시 마포구 도화동 1', false], ['공덕', '\n서울특별시 마포구 공덕동 1', true], ['목동', '\n경기도 파주시 목동동 1', false], ['왕십리', '\n서울특별시 성동구 하왕십리동 1', true], ['중구', '\n인천광역시 중구 운남동 1', false], ['광명', '\n경기도 광명시 소하동 1', true]]) assert.equal(rule(name, real).find.test(text), want, `${name} ${text}`);
  assert.equal(new Set(Object.values(real).map((r) => r.page)).size, Object.keys(real).length);
});
test('동네 화면도 연 날짜에 맞게 제목, 그림, 끝난 청약이 함께 바뀐다', () => {
  const m = { ...freshen(make(), '2027-01-08') }, a = m.areas.n;
  assert.equal(areaTitle(a), '노원구 청약 일정'); assert.match(areaNow(m, a, '/'), /청약 0건/); assert.match(areaPast(m, a), /가나 아파트/); assert.match(picture([{ area: a, n: 1 }]), /접수 끝남/);
});
test('달력 파일은 단계마다 일정을 만들고 줄 길이를 지킨다', () => {
  const v = make().areas.n.items[0], t = ics([{ ...v, name: '아주 긴 이름의 아파트, '.repeat(6) }], '2027-01-01', '노원구 청약');
  assert.equal(t.match(/BEGIN:VEVENT/g).length, 2); assert.match(t, /DTSTART;VALUE=DATE:20270105\r\nDTEND;VALUE=DATE:20270106/);
  assert.ok(t.split('\r\n').every((l) => Buffer.byteLength(l) <= 75)); assert.match(t, /X-WR-CALNAME:노원구 청약/);
  assert.equal(new Set(t.match(/UID:.*(\r\n .*)*/g)).size, 2);
  assert.match(ics([], '2027-01-01', '봉천 청약'), /^BEGIN:VCALENDAR[\s\S]*END:VCALENDAR\r\n$/);
});

// 창문 그림: 숫자와 불 켜진 창문이 같아야 한다
const lights = (svg, on) => (svg.match(new RegExp(`fill="var\\(--${on ? 'lit' : 'off'}\\)"`, 'g')) || []).length;
const lit = (dated = [0, 0]) => {
  const q = { week: '2026-12-27', trials: 8, answers: 2, dated: dated.filter(Boolean).length, ai: dated.map((d, i) => ({ name: `AI ${i}`, trials: 4, dated: d })), areas: [['노원구', '노원구', 5, [4, 1]], ['공덕', '공덕', 2, [0, 2]]] };
  return freshen(model({ genrank: { week: '2026-12-27', questions: { q } }, notices: { checked: '2027-01-01', since: { 청약홈: '2026-10-01', LH: '2026-10-01' }, notices: list(notice()) }, questions: [{ id: 'a', label: '가', genrank: 'q', text: '?', pick: 'all' }], areas: { ...areas, 마포구: { page: 'm' } }, towns: { 서울: [['노원구', ''], ['마포구', '강서구']] } }), '2027-01-01');
};
test('불 켜진 창문 수는 그 동네를 말한 AI 답의 수와 같다', () => {
  const m = lit(), svg = picture(towers(m, m.questions[0]));
  assert.equal(lights(svg, true), 7); assert.equal(lights(svg, true) + lights(svg, false), 16);
});
test('접수일을 말한 답만 아파트 창문에 불이 켜지고, 답이 없으면 따로 표시한다', () => {
  assert.equal((dark(lit(), '/').match(/class="w on"/g) || []).length, 0);
  const h = dark(lit([1, null]), '/'); assert.equal(h.match(/class="w on"/g).length, 1); assert.equal(h.match(/class="w no"/g).length, 1);
});
test('찾은 사실은 연 날짜에 맞게 다시 센다', () => {
  const f = facts(lit()); assert.deepEqual([f.answers, f.dated, f.near], [2, 0, 1]);
  assert.equal(facts(freshen(lit(), '2027-01-08')).near, 0);
});
test('보내는 현수막의 문구는 글자로만 넣는다', () => {
  const m = lit(), svg = stage(sample(m), '<img src=x onerror=1>'); assert.ok(!svg.includes('<img')); assert.match(svg, /&lt;img/); assert.match(svg, /노원구 상계동/);
});

// 내 AI 답 넣기
const found = (s) => findPlaces(s).map((p) => p.name);
test('붙여 넣은 글에서 서울·경기·인천 동네를 찾는다', () => {
  assert.deepEqual(found('1. **노원구** 상계동은 전세가 저렴하고, 2. 수원 영통과 분당도 좋습니다.'), ['상계동', '영통', '분당']);
  assert.deepEqual(found('하남 미사·광명 철산, 고양시 덕양구'), ['미사', '철산', '덕양구']);
  assert.deepEqual(found('경기 광주시, 남양주시와 양주시, 서울 중구'), ['경기 광주시', '남양주시', '양주시', '서울 중구']);
});
test('동네가 아닌 말과 출퇴근하는 곳은 찾지 않는다', () => {
  assert.deepEqual(found('고양이와 공주, 이천만 원, 1분당 3회, 부산 해운대구'), []);
  assert.deepEqual(found('강남까지 30분, 여의도 출퇴근이 편한 금천구'), ['금천구']);
  assert.deepEqual(found('직장이 시청, 을지로, 강남, 여의도 등이라면 도봉구'), ['도봉구']);
});
test('찾은 동네의 청약만 고르고, 이름이 비슷한 다른 동네는 섞지 않는다', () => {
  const at = (id, s) => ({ id, at: s }), open = [at(1, '경기도 양주시 덕계동'), at(2, '경기도 남양주시 다산동'), at(3, '서울특별시 노원구 공릉동'), at(4, '인천광역시 서구 당하동')];
  assert.deepEqual(match(['양주시'], open).map((v) => v.id), [1]); assert.deepEqual(match(['남양주시', '노원구'], open).map((v) => v.id), [2, 3]); assert.deepEqual(match(['인천 서구'], open).map((v) => v.id), [4]);
});
test('게시대는 접수 중이면 노랑, 오늘 끝나면 오늘 마감, 새 공고는 새로를 단다', () => {
  const v = { id: 'x', name: '이름', spot: '경기 수원시 권선구 당수동', kind: '임대', source: 'LH', url: 'https://example.com', on: '2027-01-04', start: '2027-01-03', end: '2027-01-05', stages: [{ label: '접수', start: '2027-01-03', end: '2027-01-05' }] };
  const last = board('t', [v], '2027-01-05', '/'); assert.match(last, /class="bn now"/); assert.match(last, /수원시 당수동/); assert.match(last, /오늘 마감<\/strong>/); assert.match(last, /<em>새로<\/em>/);
  const early = board('t', [{ ...v, on: '2026-12-20' }], '2027-01-01', '/'); assert.ok(!/class="bn now"/.test(early)); assert.ok(!early.includes('<em>')); assert.match(early, /1월 3–5일/);
});

// 지도: 서울·경기·인천의 시·군·구
const real = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')), zones = real('config/towns.json'), all = Object.values(zones).flat(2).filter(Boolean);
test('지도에는 서울 25곳, 경기 31곳, 인천 11곳이 한 번씩 있고 모두 주소 규칙이 있다', () => {
  const rules = real('config/areas.json'), of = (r) => all.filter((n) => rule(n, rules).region === r).length;
  assert.deepEqual([of('서울'), of('경기'), of('인천')], [25, 31, 11]); assert.equal(new Set(all).size, 67); assert.ok(all.every((n) => rules[n]));
  for (const rows of Object.values(zones)) assert.ok(rows.every((r) => r.length === 7));
  const hit = (n, s) => rule(n, rules).find.test(`\n${s}`);
  assert.ok(hit('인천 검단구', '인천광역시 서구 불로동 1')); assert.ok(!hit('인천 서해구', '인천광역시 서구 불로동 1')); assert.ok(hit('인천 서해구', '인천광역시 서구 청라동 1'));
  assert.ok(hit('인천 영종구', '인천광역시 중구 운남동 1')); assert.ok(!hit('인천 제물포구', '인천광역시 중구 운남동 1')); assert.ok(hit('인천 제물포구', '인천광역시 동구 송림동 1'));
  assert.ok(!hit('경기 광주시', '광주광역시 북구 1')); assert.ok(!hit('양주시', '경기도 남양주시 1')); assert.equal(rule('경기 과천시', rules).page, 'gwacheon-si'); assert.notEqual(rule('대구 중구', rules)?.page, 'jung-gu');
});
test('AI 가 말한 이름을 시·군·구로 묶고, 다른 지방과 애매한 이름은 세지 않는다', () => {
  for (const [name, want] of [['공덕', '마포구'], ['금호동 (서울 성동구)', '성동구'], ['경기도 판교', '성남시'], ['하남시 미사강변도시', '하남시'], ['용인 수지', '용인시'], ['고양', '고양시'], ['광주 (경기도)', '경기 광주시'], ['인천 부평', '인천 부평구'], ['검단신도시', '인천 검단구'], ['산본', '군포시'], ['중구 (서울)', '중구'], ['대전 중구', null], ['부산광역시 강서구', null], ['광주 광산구 쌍암동', null], ['세종시', null], ['인천 서구', null], ['도쿄', null], ['경기도', null], ['서울', null]]) assert.equal(townOf(name, all), want, name);
});
test('시·군·구를 말한 답은 이름끼리 겹칠 수 있어 적게 잡은 수와 많게 잡은 수를 따로 센다', () => {
  const m = mentions([{ id: 'a', ai: [{ trials: 4 }, { trials: 4 }], areas: [['관악구', '관악구', 5, [3, 2]], ['신림', '신림', 4, [2, 2]], ['봉천', '봉천', 1, [0, 1]]] }], ['관악구', '노원구']);
  const g = m.get('관악구'); assert.deepEqual([g.n, g.most, g.slug], [5, 8, '관악구']); assert.deepEqual(g.asked, [{ q: 'a', n: 5, by: [3, 2] }]); assert.deepEqual(g.names.map((v) => v[2]), [5, 4, 1]); assert.equal(m.get('노원구').n, 0);
});
test('지도의 현수막은 남은 청약이 있는 곳에만 접수일과 함께 걸리고, 접수가 끝나면 걷힌다', () => {
  const m = lit(), h = map(m, '/'), has = (s) => (s.match(/class="has/g) || []).length; assert.equal(has(h), 1); assert.match(h, /노원구, 청약 1건, 접수 1월 5–7일, AI 답 8개 중 5개 이상"><strong>노원<\/strong><em>1\.5–7<\/em>/); assert.match(h, /강서구, 청약 0건, AI 답 8개 중 0개"/);
  const late = freshen(m, '2027-01-08'); assert.equal(has(map(late, '/')), 0); assert.ok(!map(late, '/').includes('id="day"')); assert.match(mapTitle(late).join(' '), /없습니다/); assert.equal(spread(late).open.length, 0);
});
test('날짜를 고르면 그날이 접수 기간인 곳만 센다. 접수 단계 사이에 빈 날은 세지 않는다', () => {
  const d = days(lit()); assert.deepEqual(d.map((v) => [v.d.slice(8), v.towns.length]), [['01', 0], ['02', 0], ['03', 0], ['04', 0], ['05', 1], ['06', 0], ['07', 1]]);
  const two = { list: ['05', '11'].map((x) => ({ start: `2027-01-${x}`, end: `2027-01-${x}`, stages: [{ start: `2027-01-${x}`, end: `2027-01-${x}` }] })) }; assert.deepEqual([cloth(two, '2027-01-02'), cloth(two, '2027-01-02', '2027-01-11')], ['1.5', '1.11']);
  assert.match(dayLine(lit(), d[4]), /1월 5일 화요일 <b>1곳<\/b>/); assert.match(dayLine(lit()), /모두 <b>1곳<\/b>/); assert.deepEqual(days(freshen(lit(), '2027-01-08')), []);
});
test('지도의 작은 현수막은 접수 중이면 끝나는 날만, 아니면 기간을 적는다', () => {
  const v = (start, end) => ({ start, end }); assert.deepEqual([tag(v('2026-11-30', '2027-03-31'), '2027-01-02'), tag(v('2027-01-05', '2027-01-05'), '2027-01-02'), tag(v('2027-01-04', '2027-01-06'), '2027-01-02'), tag(v('2027-01-30', '2027-02-02'), '2027-01-02')], ['~3.31', '1.5', '1.4–6', '1.30–2.2']);
});
test('첫 화면의 한 줄은 새 공고나 마감이 없으면 다음 접수일을 알린다', () => {
  assert.match(todayLine(lit()), /1월 5일 접수 시작 <b>1<\/b>/); assert.match(todayLine(freshen(lit(), '2027-01-04')), /내일 접수 시작/); assert.equal(todayLine(freshen(lit(), '2027-01-08')), '');
});
