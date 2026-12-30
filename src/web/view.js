// 화면 조각. 미리 만드는 쪽(build)과 브라우저(app, hang)가 같은 함수를 쓴다.
import { esc, md, ymd, range, short as dots, state } from './text.js';
import { street, hung } from './draw.js';
export { esc, md, range, state };

const SH = 'https://housing.seoul.go.kr/site/main/sh/publicLease/list';
export const GENRANK = 'https://www.genrank.com/ko-kr';
const out = (href, text, more = '') => `<a href="${esc(href)}" target="_blank" rel="noopener"${more}>${text}</a>`;
export const source = (a) => `${GENRANK}/${a.slug ? `e/${encodeURIComponent(a.slug)}` : 'c/places-realestate'}`;
export const week = (d) => `GenRank.com ${md(d.week)} 주`; // d 는 전체 자료나 질문 하나. 질문마다 측정 주가 다를 수 있다

// 자료를 만든 뒤 며칠이 지나 열어도 맞게: 끝난 단계는 빼고, 다 끝난 청약은 지난 청약으로 옮긴다.
export const live = (v, today) => {
  const s = v.stages.filter((x) => x.end >= today);
  return s.length ? { ...v, stages: s, start: s.map((x) => x.start).sort()[0], end: s.map((x) => x.end).sort().pop() } : null;
};
const soon = (a, b) => a.stages[0].end.localeCompare(b.stages[0].end) || a.end.localeCompare(b.end);
export const freshen = (data, today) => {
  const near = (list) => list.map((v) => live(v, today)).filter(Boolean).sort(soon);
  const move = (a) => ({ ...a, items: near(a.items), past: [...a.items.filter((v) => !live(v, today)), ...a.past].sort((x, y) => y.end.localeCompare(x.end)) });
  return { ...data, today, ...(data.open && { open: near(data.open) }), areas: Object.fromEntries(Object.entries(data.areas).map(([k, a]) => [k, move(a)])), questions: data.questions.map((q) => ({ ...q, near: near(q.near) })) };
};

// 그림
const words = (a) => ({ open: () => `청약 접수 ${range(a.items[0])}`, closed: () => '접수 끝남', none: () => '찾은 청약 없음' })[state(a)]();
export const said = (q, by) => q?.ai && by ? q.ai.map((m, i) => [by[i] || 0, m.trials]) : null;
export const picture = (list) => street(list, list.map(({ area, n }) => `${area.name}: ${n ? `AI 답에 ${n}번 나옴, ` : ''}${words(area)}`).join('. ')); // [{ area, n, said }]
export const towers = (data, q) => q.areas.map(({ page, n, by }) => ({ area: data.areas[page], n, said: said(q, by) }));

// 청약 한 건
const started = (v, today) => v.start <= today;
const act = (s) => s.label === '접수' ? '접수' : `${s.label} 접수`;
const sign = (s, today) => s.end === today ? `오늘<small>${esc(act(s))} 마감</small>` : started(s, today) ? `${md(s.end)}<small>까지 ${esc(act(s))} 중</small>` : `${range(s)}<small>${esc(act(s))} 예정</small>`;
const about = (v) => `<p class="nm">${esc(v.name)}</p><p class="pl">${esc(v.spot)}</p><p class="pl">${v.kind}${v.wait ? ' 예비입주자' : ''} · ${v.source}</p>${v.note ? `<p class="pl">${esc(v.note)}</p>` : ''}`;
export const icsPath = (v) => `ics/${v.id.replace(/[^A-Za-z0-9]+/g, '-')}.ics`;
const steps = (v) => v.stages.length > 1 ? `<p class="pl">${v.stages.map((s) => `<span class="st">${esc(s.label)} ${range(s)}</span>`).join(', ')}</p>` : '';
const acts = (v, root, send = true) => `<div class="act">${out(v.url, '공고 원문')}<a href="${root}${icsPath(v)}">달력에 넣기</a>${send ? `<a class="js" href="${root}hang/#id=${encodeURIComponent(v.id)}">현수막 보내기</a>` : ''}</div>`;
export const row = (v, today, root, send) => `<li><div class="sign">${sign(v.stages[0], today)}</div><div>${about(v)}${steps(v)}</div>${acts(v, root, send)}</li>`;

// 현수막 게시대: 청약 하나가 현수막 한 장이다. 누르면 펼쳐져 자세한 내용과 할 일이 나온다
const before = (day, n) => new Date(Date.parse(day) - n * 864e5).toISOString().slice(0, 10);
export const isFresh = (v, today) => v.on >= before(today, 1); // 어제와 오늘 나온 공고
export const place = (v) => { const [, ...rest] = v.spot.split(',')[0].split(' '); return (rest.length > 2 ? [rest[0], rest.at(-1)] : rest).join(' ') || v.spot; };
const strip = (v, today, root, fresh) => {
  const s = v.stages[0], now = started(s, today), when = s.end === today ? '오늘 마감' : now ? `${md(s.end)}까지` : range(s);
  return `<li><details class="bn${now ? ' now' : ''}"><summary><b>${esc(place(v))}</b><strong>${when}</strong><span>${fresh(v) ? '<em>새로</em>' : ''}${esc(v.name)}</span></summary><div class="more"><p>${esc(v.spot)}</p><p>${v.kind}${v.wait ? ' 예비입주자' : ''} · ${v.source}${v.note ? ` · ${esc(v.note)}` : ''}</p>${steps(v)}${acts(v, root)}</div></details></li>`;
};
export const pulse = (items, today) => [[items.filter((v) => isFresh(v, today)).length, '새로 걸림'], [items.filter((v) => v.stages[0].end === today).length, '오늘 마감']].filter(([n]) => n).map(([n, w]) => `<span>${w} <b>${n}</b></span>`).join('');
export const board = (title, items, today, root, { fresh = (v) => isFresh(v, today), first = 6, notes = '' } = {}) => {
  const all = items.map((v) => strip(v, today, root, fresh)), rest = all.slice(first);
  return `<div class="board"><div class="top"><h2>${title}</h2><p>${pulse(items, today)}<span class="key"><i></i>접수 중 <i></i>접수 예정</span></p></div>${notes}${all.length ? `<ul>${all.slice(0, first).join('')}</ul>` : '<p class="detail">지금은 남은 청약이 없습니다.</p>'}${rest.length ? `<details class="rest"><summary><span>${rest.length}장 더 보기</span><span>접기</span></summary><ul>${rest.join('')}</ul></details>` : ''}</div>`;
};
export const pastRow = (v, today, brief) => {
  const day = v.end.slice(0, 4) === today.slice(0, 4) ? md(v.end) : `${v.end.slice(2, 4)}년 ${md(v.end)}`;
  const body = brief ? `<div><p class="nm">${out(v.url, esc(v.name))}</p><p class="pl">${esc(v.spot)}</p><p class="pl">${v.kind} · ${v.source}</p></div>` : `<div>${about(v)}</div><div class="act">${out(v.url, '지난 공고')}</div>`;
  return `<li class="past"><div class="sign"><span class="day">${day}</span><small>접수 끝남</small></div>${body}</li>`;
};

// 고른 동네
const status = (a) => ({ open: `청약 ${a.items.length}건`, closed: '접수 끝남', none: '청약 0건' })[state(a)];
export const base = (data, a) => {
  const old = Date.parse(data.today) - Date.parse(data.checked) > 864e5 ? ', 그 뒤 새 공고는 반영 안 됨' : '';
  const late = data.failed.notices ? `새 공고를 받지 못해 ${md(data.checked)} 자료를 보여 줌` : `${md(data.checked)} 확인${old}`;
  return `${late}${a.unsure ? `<span class="sh"><b>동네를 확인하지 못한 서울 공고 ${a.unsure}건이 따로 있음</b></span>` : ''}${a.seoul ? `<span class="sh"><b>SH 공고는 빠져 있음</b> ${out(SH, '서울주거포털에서 보기')}</span>` : ''}`;
};
export const flag = (a) => `<div class="flag${a.items.length ? '' : ' zero'}"><h2>${esc(a.name)}<small>청약홈·LH·마이홈 기준</small></h2><strong>청약 ${a.items.length}건</strong></div>`;
export const askButtons = (data, qi, root) => data.questions.map((q, i) => `<a href="${root}q/${q.id}/" id="q-${q.id}" data-q="${i}"${i === qi ? ' aria-current="true"' : ''}>${esc(q.label)}</a>`).join('') + `<a class="own js" href="${root}mine/">내 AI 답 넣기</a>`;
// 날마다 바뀌는 한 줄. 내 동네를 기억해 둔 사람에게는 그 동네의 새 현수막을 알린다
export const todayLine = (data, root) => { const all = data.questions.find((q) => q.pick === 'all').near, p = pulse(all, data.today); return p ? `<a href="#near">${p}</a>` : ''; };
export const myLine = (n, fresh, root) => `<a href="${root}mine/"><span>내 동네 ${n}곳</span><span>${fresh ? `새 현수막 <b>${fresh}</b>` : '새 현수막 없음'}</span></a>`;
export const questionTitle = (data, q) => `${q.text} AI가 말한 ${q.areas.map(({ page }) => data.areas[page].name).join(', ')}의 청약`;
export const names = (data, q, ai, root) => q.areas.map(({ page }, i) => {
  const a = data.areas[page];
  return `<a href="${root}area/${page}/" id="a-${i}" data-a="${i}"${i === ai ? ' aria-current="true"' : ''}><strong>${esc(a.name)}</strong><span>${status(a)}</span></a>`;
}).join('');
// 동네 숫자마다 그 숫자가 나온 GenRank.com 동네 화면을 단다
export const cites = (data, q) => `${q.areas.map(({ page, n }) => { const a = data.areas[page]; return out(source(a), `<span>GenRank.com</span><b>${n}번</b>`, ` aria-label="${esc(a.name)}: AI 답 ${n}개에 나옴. GenRank.com ${esc(a.name)} 화면"`); }).join('')}<p>불 켜진 창문 하나가 이 동네를 말한 AI 답 하나 (최근 4주 ${q.trials}개)</p>`;
export const answer = (data, a, root) => {
  const list = a.items.length ? a.items.map((v) => row(v, data.today, root)).join('') : a.past.length ? pastRow(a.past[0], data.today) : '';
  return `<div aria-live="polite">${flag(a)}</div><p class="base">${base(data, a)}</p>${list && `<ul>${list}</ul>`}<p class="go"><a href="${root}area/${a.page}/">${esc(a.name)}에 새 청약이 나오면 달력으로 받기</a></p>`;
};

// 자료에서 찾은 사실. 이번 주에 측정한 질문만 센다.
export const facts = (data) => {
  const now = data.questions.filter((q) => q.week === data.week), sum = (k) => now.reduce((s, q) => s + q[k], 0);
  const best = new Map();
  for (const q of data.questions) for (const { page, n } of q.areas) best.set(page, Math.max(n, best.get(page) || 0));
  const places = [...best].map(([page, n]) => ({ area: data.areas[page], n })).sort((x, y) => y.n - x.n);
  const all = data.questions.find((q) => q.pick === 'all'), inside = new Set(places.flatMap(({ area }) => area.items.map((v) => v.id)));
  return { now, answers: sum('answers'), talk: sum('talk'), dated: sum('dated'), places, open: places.filter(({ area }) => area.items.length).length, all, near: all?.near.length || 0, outside: (all?.near || []).filter((v) => !inside.has(v.id)).length };
};
export const question = (data, q) => { const f = facts(data);
  return `${out(`${GENRANK}/q/${q.slug}`, `“${esc(q.text)}”`, ` aria-label="${esc(q.text)} GenRank.com 질문 화면"`)}<span class="wk">${week(q)}</span><a class="fact" href="#dark">AI 답 ${f.answers}개 중 접수일을 알려 준 답 <b>${f.dated}개</b></a>`;
};
const pane = (m) => m.dated == null ? '<i class="w no"><span>답 없음</span></i>' : m.dated ? '<i class="w on"><span>접수일 있음</span></i>' : m.talk ? '<i class="w dim"><span>청약만 말함</span></i>' : '<i class="w"><span>청약 말 없음</span></i>';
export const dark = (data, root) => { const f = facts(data), ai = f.now[0]?.ai;
  const house = ai ? `<table class="house"><caption>이번 주 AI 답 ${f.answers}개가 청약과 접수일을 말했는지</caption><colgroup><col class="who"><col span="${f.now.length}"></colgroup><tbody>${ai.map((m, i) => `<tr><th scope="row">${esc(m.name)}</th>${f.now.map((q) => `<td>${pane(q.ai[i] || {})}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><td></td>${f.now.map((q) => `<th scope="col">${out(`${GENRANK}/q/${q.slug}`, esc(q.label))}</th>`).join('')}</tr></tfoot></table>` : '';
  const top = f.places[0]?.n || 1, from = out(`${GENRANK}/c/places-realestate`, `출처: ${week(data)}`);
  return `<div class="tell"><h2>AI 답 ${f.answers}개 중 청약을 꺼낸 답 ${f.talk}개,<br>접수일은 ${f.dated}개</h2><p>창문 하나가 이번 주 AI 답 하나. 청약을 말하면 흐린 불, 접수일까지 말하면 밝은 불. ${from}</p><div class="block">${house}<a class="drop" href="${root}q/${f.all.id}/#near"><span>서울·경기·인천에 지금</span><b>남은 청약 ${f.near}건</b></a></div></div>
<div class="tell"><h2>AI가 많이 말한 ${f.places.length}곳 가운데<br>청약이 남은 곳은 ${f.open}곳</h2><p>남은 청약 ${f.near}건 중 ${f.outside}건은 이 ${f.places.length}곳 밖에 있습니다. 숫자는 최근 4주 AI 답에 나온 횟수. ${from}</p><nav class="line" aria-label="AI가 많이 말한 동네 모두 보기">${f.places.map(({ area: a, n }) => `<a href="${root}area/${a.page}/" style="--h:${(n / top).toFixed(2)}"${a.items.length ? ' class="lit"' : ''} aria-label="${esc(a.name)}, AI 답 ${n}개, ${status(a)}"><b>${n}</b><span>${esc(a.name)}</span>${a.items.length ? `<em>${a.items.length}건</em>` : ''}</a>`).join('')}</nav></div>`;
};

// 서울·경기·인천 목록
const WHAT = { newlywed: '신혼부부 청약', all: '청약', youth: '청년 청약' };
export const listTitle = (q) => `서울·경기·인천 ${WHAT[q.pick]} ${q.near.length}건`;
export const nearList = (data, q, root) => {
  const notes = `${q.pick === 'newlywed' ? '<p class="detail">민간 아파트의 특별공급은 위의 ‘내 집 마련’에서 보세요.</p>' : ''}${q.untyped ? `<p class="detail">주택형을 확인하지 못한 LH 공고 ${q.untyped}건은 빠져 있습니다.</p>` : ''}`;
  return board(listTitle(q), q.near, data.today, root, { notes });
};

// 동네 화면에서 날짜에 따라 바뀌는 부분
export const areaTitle = (a) => `${a.name} 청약 ${a.items.length ? `${a.items.length}건 남음` : '일정'}`;
export const most = (a) => Math.max(0, ...a.asked.map((v) => v.n));
export const alone = (a) => { const top = [...a.asked].sort((x, y) => y.n - x.n)[0]; return [{ area: a, n: most(a), said: top?.said || null }]; };
export const areaNow = (data, a, root) => `<div aria-live="polite">${flag(a)}</div><p class="base">${base(data, a)}</p>${a.items.length ? `<ul>${a.items.map((v) => row(v, data.today, root)).join('')}</ul>` : ''}`;
export const areaPast = (data, a) => a.past.length ? `<h2>끝난 청약</h2><ul>${a.past.slice(0, 5).map((v) => pastRow(v, data.today, true)).join('')}</ul>` : '';

// 현수막 보내기
export const LINES = ['우리 여기 넣어 볼까?', '엄마, 접수일 잊지 마', '이번엔 되자'];
export const LIMIT = 16;
export const everyItem = (data) => [...new Map([...data.questions.flatMap((q) => q.near), ...Object.values(data.areas).flatMap((a) => a.items)].map((v) => [v.id, v])).values()];
// 처음 보여 줄 청약: 받은 사람이 준비할 수 있게 내일 뒤에 끝나는 것부터
export const sample = (data) => { const all = everyItem(data).sort(soon), next = new Date(Date.parse(data.today) + 864e5).toISOString().slice(0, 10); return all.find((v) => v.end > next) || all[0]; };
export const stage = (v, line) => hung(line, place(v), `청약 접수 ${dots(v)}`);

export const footer = (data, skipped = []) => `<p>${out(`${GENRANK}/c/places-realestate`, `출처: ${week(data)}`)}${data.failed.genrank ? ' (새 주 자료를 받지 못함)' : ''}</p><p>자격과 접수일은 공고문에서 확인하세요.</p><details><summary>자료 기준</summary><ul><li>GenRank.com API로 ${md(data.readAt)}에 받은 답입니다.</li><li>AI 서비스 6곳의 답에 많이 나온 순서이고, 살기 좋은 순위가 아닙니다.${skipped.length ? ` ${esc(skipped.join(', '))}은(는) 뺐습니다.` : ''}</li><li>‘많이 말한 곳’은 질문 5개에서 가장 많이 나온 한국 동네 세 곳씩이고, 겹치면 한 번만 셉니다.</li><li>청약·접수 같은 말 가까이에 날짜가 있으면 접수일을 알려 준 답으로 셉니다.</li><li>무순위, 오피스텔, 민간임대, SH 공고는 빠져 있습니다.</li><li>모집 중이거나 접수 예정인 공고만 셉니다. 청약홈은 ${ymd(data.since.청약홈)}, LH는 ${ymd(data.since.LH)} 이후 공고입니다. 마이홈은 따로 찾아 넣은 공고만 있습니다.</li><li>예비입주자는 빈집이 나오면 차례로 들어가는 대기자입니다.</li><li>위 기관이나 GenRank.com과 제휴하지 않았습니다.</li></ul></details>`;
