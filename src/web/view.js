// 화면 조각. 미리 만드는 쪽(build)과 브라우저(app)가 같은 함수를 쓴다.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const md = (d) => { const [, m, n] = d.split('-').map(Number); return `${m}월 ${n}일`; };
const ymd = (d) => `${d.slice(0, 4)}년 ${md(d)}`;
export const range = (v) => { const [, a, b] = v.start.split('-').map(Number), [, c, d] = v.end.split('-').map(Number); return v.start === v.end ? md(v.end) : a === c ? `${a}월 ${b}–${d}일` : `${md(v.start)}–${md(v.end)}`; };
const short = (v) => { const f = (d) => d.split('-').slice(1).map(Number).join('.'); return v.start === v.end ? f(v.end) : `${f(v.start)}–${f(v.end)}`; };
const SH = 'https://housing.seoul.go.kr/site/main/sh/publicLease/list';
export const GENRANK = 'https://www.genrank.com/ko-kr';
const out = (href, text, cls = '') => `<a${cls && ` class="${cls}"`} href="${esc(href)}" target="_blank" rel="noopener">${text}</a>`;

// 자료를 만든 뒤 며칠이 지나 열어도 맞게: 끝난 단계는 빼고, 다 끝난 청약은 지난 청약으로 옮긴다.
const live = (v, today) => { const s = v.stages.filter((x) => x.end >= today); return s.length ? { ...v, stages: s, start: s.map((x) => x.start).sort()[0], end: s.map((x) => x.end).sort().pop() } : null; };
const soon = (a, b) => a.stages[0].end.localeCompare(b.stages[0].end) || a.end.localeCompare(b.end);
export const freshen = (data, today) => {
  const near = (list) => list.map((v) => live(v, today)).filter(Boolean).sort(soon);
  const areas = Object.fromEntries(Object.entries(data.areas).map(([k, a]) => [k, { ...a, items: near(a.items), past: [...a.items.filter((v) => !live(v, today)), ...a.past].sort((x, y) => y.end.localeCompare(x.end)) }]));
  return { ...data, today, areas, questions: data.questions.map((q) => ({ ...q, near: near(q.near) })) };
};

// 그림: AI 답에 많이 나온 동네일수록 높은 건물. 청약이 남았으면 현수막이 걸리고, 끝났으면 걸렸던 자국만 남는다.
const X = [10, 127, 244], W = 88, S = 18, BASE = 284;
const wins = (x, y, top) => { let s = ''; for (let r = 0; y + top + r * 22 < BASE - 14; r++) for (let c = 0; c < 4; c++) s += `<rect x="${x + 9 + c * 18.6}" y="${y + top + r * 22}" width="12" height="13" fill="${(r * 3 + c * 5 + x) % 7 < 2 ? 'var(--cloth)' : '#3a4063'}"/>`; return s; };
const banner = (x, y, v) => `<path d="M${x + 2} ${y + 104}L${x - 3} ${y + 98}M${x + W - 2} ${y + 104}L${x + W + 5} ${y + 98}" stroke="var(--ink)" stroke-width="1.5"/><path d="M${x - 1} ${y + 103}q${W / 2} 7 ${W + 2} 0v45q-${W / 2} 7 -${W + 2} 0z" fill="var(--side)" transform="translate(3 4)"/><path d="M${x - 1} ${y + 103}q${W / 2} 7 ${W + 2} 0v45q-${W / 2} 7 -${W + 2} 0z" fill="var(--cloth)" stroke="var(--ink)" stroke-width="1.5"/><text x="${x + W / 2}" y="${y + 125}" font-size="16">청약 접수</text><text x="${x + W / 2}" y="${y + 144}" font-size="17" fill="#a51414">${short(v)}</text>`;
const mark = (x, y) => `<rect x="${x + 5}" y="${y + 100}" width="${W - 10}" height="40" fill="#efe6d2" stroke="var(--side)" stroke-dasharray="3 4"/><text x="${x + W / 2}" y="${y + 125}" font-size="14" fill="#5b5039">접수 끝남</text>`;
const state = (a) => a.items.length ? 'open' : a.past.length ? 'closed' : 'none';
const tower = (a, n, x, h) => { const y = BASE - h, st = state(a), size = a.name.length > 5 ? 15 : a.name.length > 3 ? 21 : 26;
  return `<path d="M${x + W} ${y}l${S} 12V${BASE}h-${S}z" fill="var(--side)"/><rect x="${x}" y="${y}" width="${W}" height="${h}" fill="var(--wall)"/><rect x="${x}" y="${y}" width="${W}" height="7" fill="var(--ink)"/>${wins(x, y, st === 'none' ? 96 : 162)}${n ? `<text x="${x + W / 2}" y="${y + 46}" font-size="30">${n}번</text>` : ''}<text x="${x + W / 2}" y="${y + 77}" font-size="${size}">${esc(a.name)}</text>${st === 'open' ? banner(x, y, a.items[0]) : st === 'closed' ? mark(x, y) : ''}`; };
const FAR = '<path d="M0 284V196h34v-22h30v30h26v-58h22v66h30v-40h26v52h30v-84h24v70h34v-34h28v46h28v-70h26v40h22V284z" fill="var(--far)"/>';
const words = (a) => state(a) === 'open' ? `청약 접수 ${range(a.items[0])}` : state(a) === 'closed' ? '접수 끝남' : '찾은 청약 없음';
export const picture = (list) => { // [{ area, n }]
  const top = Math.max(...list.map((v) => v.n)), low = Math.min(...list.map((v) => v.n));
  const h = (n) => Math.round(176 + 50 * (top === low ? 1 : (n - low) / (top - low)));
  return `<svg viewBox="0 46 360 238" role="img" aria-label="${esc(list.map(({ area, n }) => `${area.name}: ${n ? `AI 답에 ${n}번 나옴, ` : ''}${words(area)}`).join('. '))}">${FAR}<g font-weight="800" letter-spacing="-.5" text-anchor="middle" fill="var(--ink)">${list.map(({ area, n }, i) => `<g data-a="${i}">${tower(area, n, list.length === 1 ? 136 : X[i], h(n))}</g>`).join('')}</g></svg>`;
};

const started = (v, today) => v.start <= today;
const act = (s) => s.label === '접수' ? '접수' : `${s.label} 접수`;
const sign = (s, today) => s.end === today ? `오늘<small>${esc(act(s))} 마감</small>` : started(s, today) ? `${md(s.end)}<small>까지 ${esc(act(s))} 중</small>` : `${range(s)}<small>${esc(act(s))} 예정</small>`;
const about = (v) => `<p class="nm">${esc(v.name)}</p><p class="pl">${esc(v.spot)}</p><p class="pl">${v.kind}${v.wait ? ' 예비입주자' : ''} · ${v.source}</p>${v.note ? `<p class="pl">${esc(v.note)}</p>` : ''}`;
export const icsPath = (v) => `ics/${v.id.replace(/[^A-Za-z0-9]+/g, '-')}.ics`;
export const row = (v, today, root) => `<li><div class="sign">${sign(v.stages[0], today)}</div><div>${about(v)}${v.stages.length > 1 ? `<p class="pl">${v.stages.map((s) => `<span class="st">${esc(s.label)} ${range(s)}</span>`).join(', ')}</p>` : ''}</div><div class="act">${out(v.url, '공고 원문')}<a href="${root}${icsPath(v)}">달력에 넣기</a></div></li>`;
export const pastRow = (v, today, brief) => `<li class="past"><div class="sign"><span class="day">${v.end.slice(0, 4) === today.slice(0, 4) ? md(v.end) : `${v.end.slice(2, 4)}년 ${md(v.end)}`}</span><small>접수 끝남</small></div>${brief ? `<div><p class="nm">${out(v.url, esc(v.name))}</p><p class="pl">${esc(v.spot)}</p><p class="pl">${v.kind} · ${v.source}</p></div>` : `<div>${about(v)}</div><div class="act">${out(v.url, '지난 공고')}</div>`}</li>`;

const status = (a) => ({ open: `청약 ${a.items.length}건`, closed: '접수 끝남', none: '청약 0건' })[state(a)];
export const base = (data, a) => {
  const late = data.failed.notices ? `새 공고를 받지 못해 ${md(data.checked)} 자료를 보여 줌` : `${md(data.checked)} 확인${Date.parse(data.today) - Date.parse(data.checked) > 864e5 ? ', 그 뒤 새 공고는 반영 안 됨' : ''}`;
  return `${late}${a.unsure ? `<span class="sh"><b>동네를 확인하지 못한 서울 공고 ${a.unsure}건이 따로 있음</b></span>` : ''}${a.seoul ? `<span class="sh"><b>SH 공고는 빠져 있음</b> ${out(SH, '서울주거포털에서 보기')}</span>` : ''}`;
};
export const flag = (a) => `<div class="flag${a.items.length ? '' : ' zero'}"><h2>${esc(a.name)}<small>청약홈·LH·마이홈 기준</small></h2><strong>청약 ${a.items.length}건</strong></div>`;
export const week = (d) => `GenRank.com ${md(d.week)} 주`; // d 는 전체 자료나 질문 하나. 질문마다 측정 주가 다를 수 있다
export const askButtons = (data, qi, root) => data.questions.map((q, i) => `<a href="${root}q/${q.id}/" id="q-${q.id}" data-q="${i}"${i === qi ? ' aria-current="true"' : ''}>${esc(q.label)}</a>`).join('');
// 이번 주에 측정한 질문의 답을 모두 세어, 접수일을 알려 준 답이 몇 개인지 말한다
const fact = (data) => { const now = data.questions.filter((q) => q.week === data.week), n = now.reduce((s, q) => s + q.answers, 0), d = now.reduce((s, q) => s + q.dated, 0); return `이번 주 AI 답 ${n}개 중 접수일을 알려 준 답은 ${d}개`; };
export const question = (data, q) => `<span class="ib">“${esc(q.text)}”</span><span class="src"><span>최근 4주 답 ${q.trials}개에 나온 횟수</span>${out(`${GENRANK}/q/${q.slug}`, week(q))}</span><b class="fact">${fact(data)}</b>`;
export const questionTitle = (data, q) => `${q.text} AI가 말한 ${q.areas.map(({ page }) => data.areas[page].name).join(', ')}의 청약`;
export const names = (data, q, ai, root) => q.areas.map(({ page }, i) => { const a = data.areas[page]; return `<a href="${root}area/${page}/" id="a-${i}" data-a="${i}"${i === ai ? ' aria-current="true"' : ''}><strong>${esc(a.name)}</strong><span>${status(a)}</span></a>`; }).join('');
export const answer = (data, a, root) => `<div aria-live="polite">${flag(a)}</div><p class="base">${base(data, a)}</p>${a.items.length ? `<ul>${a.items.map((v) => row(v, data.today, root)).join('')}</ul>` : a.past.length ? `<ul>${pastRow(a.past[0], data.today)}</ul>` : ''}<p class="go"><a href="${root}area/${a.page}/">${esc(a.name)} 새 청약을 달력으로 받기</a></p>`;
const WHAT = { newlywed: '신혼부부 청약', all: '청약', youth: '청년 청약' };
export const listTitle = (q) => `서울·경기·인천 ${WHAT[q.pick]} ${q.near.length}건`;
export const nearList = (data, q, root) => { const items = q.near.map((v) => row(v, data.today, root)), rest = items.slice(3);
  return `<h2>${listTitle(q)}</h2>${q.pick === 'newlywed' ? '<p class="detail">민간 아파트의 특별공급은 위의 ‘내 집 마련’에서 보세요.</p>' : ''}${q.untyped ? `<p class="detail">주택형을 확인하지 못한 LH 공고 ${q.untyped}건은 빠져 있습니다.</p>` : ''}${items.length ? `<ul>${items.slice(0, 3).join('')}</ul>` : '<p class="detail">지금은 남은 청약이 없습니다.</p>'}${rest.length ? `<details class="rest"><summary><span>${rest.length}건 더 보기</span><span>접기</span></summary><ul>${rest.join('')}</ul></details>` : ''}`; };
// 동네 화면에서 날짜에 따라 바뀌는 부분
export const areaTitle = (a) => `${a.name} 청약 ${a.items.length ? `${a.items.length}건 남음` : '일정'}`;
export const most = (a) => Math.max(0, ...a.asked.map((v) => v.n));
export const areaNow = (data, a, root) => `<div aria-live="polite">${flag(a)}</div><p class="base">${base(data, a)}</p>${a.items.length ? `<ul>${a.items.map((v) => row(v, data.today, root)).join('')}</ul>` : ''}`;
export const areaPast = (data, a) => a.past.length ? `<h2>끝난 청약</h2><ul>${a.past.slice(0, 5).map((v) => pastRow(v, data.today, true)).join('')}</ul>` : '';
export const footer = (data, skipped = []) => `<p>${out(`${GENRANK}/c/places-realestate`, `출처: ${week(data)}`)}${data.failed.genrank ? ' (새 주 자료를 받지 못함)' : ''}</p><p>자격과 접수일은 공고문에서 확인하세요.</p><details><summary>자료 기준</summary><ul><li>AI 서비스 6곳의 답에 많이 나온 순서이고, 살기 좋은 순위가 아닙니다.${skipped.length ? ` ${esc(skipped.join(', '))}은(는) 뺐습니다.` : ''}</li><li>청약·접수 같은 말 가까이에 날짜가 있으면 접수일을 알려 준 답으로 셉니다.</li><li>무순위, 오피스텔, 민간임대, SH 공고는 빠져 있습니다.</li><li>모집 중이거나 접수 예정인 공고만 셉니다. 청약홈은 ${ymd(data.since.청약홈)}, LH는 ${ymd(data.since.LH)} 이후 공고입니다. 마이홈은 따로 찾아 넣은 공고만 있습니다.</li><li>예비입주자는 빈집이 나오면 차례로 들어가는 대기자입니다.</li><li>위 기관이나 GenRank.com과 제휴하지 않았습니다.</li></ul></details>`;
