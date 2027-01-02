// 화면 조각. 미리 만드는 쪽(build)과 브라우저(app, hang)가 같은 함수를 쓴다.
import { esc, md, ymd, range, short as dots, state, tag, week as weekday } from './text.js';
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
  return `<span>${late}</span>${a.unsure ? `<span>동네를 확인하지 못한 ${a.region} 공고 ${a.unsure}건은 따로 있음</span>` : ''}${a.seoul ? `<span>SH 공고는 ${out(SH, '서울주거포털')}에</span>` : ''}`;
};
export const flag = (a) => `<div class="flag${a.items.length ? '' : ' zero'}"><h2>${esc(a.name)}<small>청약홈·LH·마이홈 기준</small></h2><strong>청약 ${a.items.length}건</strong></div>`;
export const askButtons = (data, qi, root) => data.questions.map((q, i) => `<a href="${root}q/${q.id}/" id="q-${q.id}" data-q="${i}"${i === qi ? ' aria-current="true"' : ''}>${esc(q.label)}</a>`).join('');
// 날마다 바뀌는 한 줄. 내 동네를 기억해 둔 사람에게는 그 동네의 새 현수막을 알린다
const nextDay = (items, today) => { // 아직 시작하지 않은 접수 가운데 가장 빠른 날
  const days = items.map((v) => v.stages[0].start).filter((d) => d > today).sort();
  return days.length ? `<span>${days[0] === before(today, -1) ? '내일' : md(days[0])} 접수 시작 <b>${days.filter((d) => d === days[0]).length}</b></span>` : '';
};
export const todayLine = (data) => { const all = data.questions.find((q) => q.pick === 'all').near, p = pulse(all, data.today) + nextDay(all, data.today); return p ? `<a href="#near">${p}</a>` : ''; };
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
  return `<div aria-live="polite">${flag(a)}</div>${list && `<ul>${list}</ul>`}<p class="base">${base(data, a)}</p><p class="go"><a href="${root}area/${a.page}/">${esc(a.name)}에 새 청약이 나오면 달력으로 받기</a></p>`;
};

// 자료에서 찾은 사실. 이번 주에 측정한 질문만 센다.
export const facts = (data) => {
  const now = data.questions.filter((q) => q.week === data.week), sum = (k) => now.reduce((s, q) => s + q[k], 0);
  const all = data.questions.find((q) => q.pick === 'all');
  return { now, answers: sum('answers'), talk: sum('talk'), dated: sum('dated'), all, near: all?.near.length || 0 };
};
// 지도에서 찾은 사실. 드문 동네(rare)는 많게 잡아도 AI 답 열에 하나가 안 되는 시·군·구다
export const spread = (data) => {
  const near = new Map(data.questions.find((q) => q.pick === 'all').near.map((v) => [v.id, v])), total = data.questions.reduce((s, q) => s + q.trials, 0);
  const towns = data.towns.map((t) => ({ ...t, list: t.ids.map((id) => near.get(id)).filter(Boolean).sort(soon), rare: t.most < total / 10 })), open = towns.filter((t) => t.list.length);
  return { towns, total, few: Math.ceil(total / 10), open, rare: open.filter((t) => t.rare), lost: [...near.values()].filter((v) => v.lost).length };
};
export const mapTitle = (data, mark = (s) => s) => { const f = spread(data); return !f.open.length ? ['지금 청약이 남은', '시·군·구가 없습니다'] : f.rare.length ? [`청약이 남은 ${f.open.length}곳 중 ${mark(`${f.rare.length}곳`)}은`, 'AI가 거의 말하지 않은 동네'] : ['서울·경기·인천에서', `청약이 남은 곳은 ${f.open.length}곳`]; };
// 오늘부터 31일. 날마다 접수 기간인 시·군·구가 몇 곳인지 센다
export const covers = (v, d) => v.stages.some((s) => s.start <= d && s.end >= d);
export const days = (data) => {
  const { open } = spread(data), last = open.flatMap((t) => t.list.map((v) => v.end)).sort().pop() || '';
  return Array.from({ length: 31 }, (_, i) => before(data.today, -i)).filter((d) => d <= last).map((d) => ({ d, towns: open.filter((t) => t.list.some((v) => covers(v, d))).map((t) => t.page) }));
};
export const dayLine = (data, v) => v ? `${md(v.d)} ${weekday(v.d)}요일 <b>${v.towns.length}곳</b>` : `남은 청약 모두 <b>${spread(data).open.length}곳</b>`;
// 날짜를 밀면 그날 접수하는 곳에만 현수막이 걸린다. 첫 칸은 모두, 다음 칸부터 오늘이다
const rope = (data) => { const all = days(data); if (!all.length) return ''; const top = Math.max(1, ...all.map((v) => v.towns.length));
  const bar = (n, label) => `<i style="--h:${(n / top).toFixed(2)}"${label ? ` data-l="${label}"` : ''}></i>`;
  return `<div class="when js" id="when"><p id="that" aria-live="polite">${dayLine(data)}</p><div class="rope" style="--n:${all.length + 1}">${bar(0, '모두')}${all.map(({ d, towns }, i) => bar(towns.length, i > 1 && weekday(d) === '월' ? d.split('-').slice(1).map(Number).join('.') : '')).join('')}<b id="knob"></b><input type="range" id="day" min="0" max="${all.length}" value="0" aria-label="접수하는 날 고르기" aria-valuetext="모두"></div></div>`;
};
// 한 곳에 공고가 여럿이면 고른 날에 접수하는 공고의 날짜를 적는다
export const cloth = (t, today, d) => tag(t.list.find((v) => d && covers(v, d)) || t.list[0], today);
export const brief = (name) => { const n = name.split(' ').pop(); return n.length > 2 ? n.slice(0, -1) : n; };
// 작은 아파트 한 채가 시·군·구 하나. 청약이 남았으면 접수일을 적은 현수막이 걸리고, AI 가 거의 말하지 않은 곳은 주황 건물이다
const house = (t, f, root, today) => { const k = t.list.length;
  return `<a href="${root}area/${t.page}/" data-t="${t.page}" style="grid-area:${t.y}/${t.x}"${k ? ` class="has${t.rare ? ' rare' : ''}${k > 1 ? ' two' : ''}"` : ''} aria-label="${esc(t.name)}, 청약 ${k}건${k ? `, 접수 ${[...new Set(t.list.map(range))].join(', ')}` : ''}, AI 답 ${f.total}개 중 ${t.n ? `${t.n}개 이상` : '0개'}${k && t.rare ? ', AI가 거의 말하지 않은 동네' : ''}"><strong>${esc(brief(t.name))}</strong>${k ? `<em>${cloth(t, today)}</em>` : ''}</a>`; };
export const map = (data, root) => {
  const f = spread(data), part = (zone, label) => `<nav class="map" aria-label="${zone} 시·군·구 고르기">${label}${f.towns.filter((t) => t.zone === zone).map((t) => house(t, f, root, data.today)).join('')}</nav>`;
  return `<div class="say"><h2>${mapTitle(data, (s) => `<mark>${s}</mark>`).join('<br>')}</h2><p>${f.rare.length ? `<span>최근 4주 AI 답 ${f.total}개 중 ${f.few}개 미만</span>` : ''}${out(`${GENRANK}/c/places-realestate`, `출처: ${week(data)}`)}</p><noscript><p>날짜 고르기는 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript></div>
${rope(data)}${part('서울', '<b style="grid-area:1/1/2/4">서울</b>')}${part('경기·인천', '<b style="grid-area:1/1/2/3">경기·인천</b><span style="grid-area:3/4/5/6">서울</span>')}<div class="under"><p class="tell-it js"><button type="button" id="send-map">이 지도 보내기</button><span id="sent-map" role="status"></span></p>${f.lost ? `<p>동네를 확인하지 못한 공고 ${f.lost}건은 지도에 없음</p>` : ''}</div>`;
};
export const question = (data, q) => out(`${GENRANK}/q/${q.slug}`, `<span>“${esc(q.text)}”</span><small>${week(q)}</small>`, ' class="from"');
const pane = (m) => m.dated == null ? '<i class="w no"><span>답 없음</span></i>' : m.dated ? '<i class="w on"><span>접수일 있음</span></i>' : m.talk ? '<i class="w dim"><span>청약만 말함</span></i>' : '<i class="w"><span>청약 말 없음</span></i>';
export const dark = (data, root) => { const f = facts(data), ai = f.now[0]?.ai;
  const house = ai ? `<table class="house"><caption>이번 주 AI 답 ${f.answers}개가 청약과 접수일을 말했는지</caption><colgroup><col class="who"><col span="${f.now.length}"></colgroup><tbody>${ai.map((m, i) => `<tr><th scope="row">${esc(m.name)}</th>${f.now.map((q) => `<td>${pane(q.ai[i] || {})}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><td></td>${f.now.map((q) => `<th scope="col">${out(`${GENRANK}/q/${q.slug}`, esc(q.label))}</th>`).join('')}</tr></tfoot></table>` : '';
  const from = out(`${GENRANK}/c/places-realestate`, `출처: ${week(data)}`);
  return `<div class="say"><h2>AI 답 ${f.answers}개 중 청약을 꺼낸 답 ${f.talk}개,<br>접수일은 ${f.dated}개</h2><p>창문 하나가 이번 주 AI 답 하나. 청약을 말하면 흐린 불, 접수일까지 말하면 밝은 불. ${from}</p></div><div class="block">${house}<a class="drop" href="${root}q/${f.all.id}/#near"><span>서울·경기·인천에 지금</span><b>남은 청약 ${f.near}건</b></a></div>`;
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
export const areaNow = (data, a, root) => `<div aria-live="polite">${flag(a)}</div>${a.items.length ? `<ul>${a.items.map((v) => row(v, data.today, root)).join('')}</ul>` : ''}<p class="base">${base(data, a)}</p>`;
export const areaPast = (data, a) => a.past.length ? `<h2>끝난 청약</h2><ul>${a.past.slice(0, 5).map((v) => pastRow(v, data.today, true)).join('')}</ul>` : '';

// 현수막 보내기
export const LINES = ['우리 여기 넣어 볼까?', '엄마, 접수일 잊지 마', '이번엔 되자'];
export const LIMIT = 16;
export const everyItem = (data) => [...new Map([...data.questions.flatMap((q) => q.near), ...Object.values(data.areas).flatMap((a) => a.items)].map((v) => [v.id, v])).values()];
// 처음 보여 줄 청약: 받은 사람이 준비할 수 있게 내일 뒤에 끝나는 것부터
export const sample = (data) => { const all = everyItem(data).sort(soon), next = new Date(Date.parse(data.today) + 864e5).toISOString().slice(0, 10); return all.find((v) => v.end > next) || all[0]; };
export const stage = (v, line) => hung(line, place(v), `청약 접수 ${dots(v)}`);

export const footer = (data, skipped = []) => `<p>${out(`${GENRANK}/c/places-realestate`, `출처: ${week(data)}`)}${data.failed.genrank ? ' (새 주 자료를 받지 못함)' : ''}</p><p>자격과 접수일은 공고문에서 확인하세요.</p><details><summary>자료 기준</summary><ul><li>GenRank.com API로 ${md(data.readAt)}에 받은 답입니다.</li><li>AI 서비스 6곳의 답에 많이 나온 순서이고, 살기 좋은 순위가 아닙니다.${skipped.length ? ` ${esc(skipped.join(', '))}은(는) 뺐습니다.` : ''}</li><li>‘AI가 거의 말하지 않은 동네’는 그 시·군·구나 그 안의 동네를 말한 최근 4주 AI 답이 많게 잡아도 열에 하나가 안 되는 곳입니다.</li><li>지도의 날짜는 접수 기간입니다. 주말과 공휴일에 접수를 쉬는지는 공고문에서 확인하세요.</li><li>청약·접수 같은 말 가까이에 날짜가 있으면 접수일을 알려 준 답으로 셉니다.</li><li>무순위, 오피스텔, 민간임대, SH 공고는 빠져 있습니다.</li><li>모집 중이거나 접수 예정인 공고만 셉니다. 청약홈은 ${ymd(data.since.청약홈)}, LH는 ${ymd(data.since.LH)} 이후 공고입니다. 마이홈은 따로 찾아 넣은 공고만 있습니다.</li><li>예비입주자는 빈집이 나오면 차례로 들어가는 대기자입니다.</li><li>위 기관이나 GenRank.com과 제휴하지 않았습니다.</li></ul></details>`;
