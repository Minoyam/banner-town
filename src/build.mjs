// 저장한 자료로 화면을 모두 만들어 dist/ 에 쓴다. 키와 인터넷 없이 돌아간다.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { model } from './model.mjs';
import { subset } from './font.mjs';
import { ics } from './ics.mjs';
import * as view from './web/view.js';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url)), read = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
export const site = (process.env.SITE_URL || 'http://localhost:4173').replace(/\/+$/, '');
const root = new URL(`${site}/`).pathname, { esc } = view;
export const NAME = '현수막 걸린 동네';
const write = (p, v) => { fs.mkdirSync(at(`dist/${p}`).replace(/[\\/][^\\/]*$/, ''), { recursive: true }); fs.writeFileSync(at(`dist/${p}`), v); };

export const page = ({ path, id, title, desc, data, body, attrs = '', index = true, script = 'app' }) => `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
${index ? `<link rel="canonical" href="${site}/${path}">` : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="website"><meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="${NAME}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${site}/${path}"><meta property="og:image" content="${site}/og/${id}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f0653a"><link rel="icon" href="${root}assets/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="${root}assets/style.css">
</head><body data-root="${root}"${attrs}>
${body}
${data ? `<script type="application/json" id="data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` : ''}${data || script !== 'app' ? `<script type="module" src="${root}assets/${script}.js"></script>` : ''}</body></html>
`;
const header = (data) => `<header><a class="name" href="${root}">${NAME}</a><a href="${view.GENRANK}/c/places-realestate" target="_blank" rel="noopener">출처: GenRank.com</a></header>`;
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c % 28 ? a : b); };

// 첫 화면에 넣는 자료. 시·군·구 70여 곳의 공고까지 넣으면 무거우므로 건물로 그리는 동네만 넣는다
const light = (data) => { const used = new Set(data.questions.flatMap((q) => q.areas.map((v) => v.page))); return { ...data, dropped: undefined, open: undefined, heard: undefined, areas: Object.fromEntries(Object.entries(data.areas).filter(([k]) => used.has(k))) }; };
const mapPart = (data) => `<section class="town pad" id="map"><div class="in" id="towns">${view.map(data, root)}</div></section>`;
export const home = (data, qi, path) => {
  const q = data.questions[qi], ai = Math.max(0, q.areas.findIndex(({ page: p }) => data.areas[p].items.length)), list = view.towers(data, q), found = view.facts(data), f = view.spread(data);
  const has = list.filter((v) => v.area.items.length).map((v) => v.area.name), all = list.map((v) => v.area.name).join(', ');
  return page({ path, id: path ? `q-${q.id}` : 'home', data: light(data), attrs: ` data-q="${q.id}"`,
    title: path ? view.questionTitle(data, q) : `${NAME}: AI가 말한 그 동네, 지금 청약 있나요?`,
    desc: !path ? `AI 답 ${found.answers}개 중 청약 접수일을 알려 준 답은 ${found.dated}개였습니다. 서울·경기·인천 시·군·구 ${f.towns.length}곳에 지금 남은 청약 ${found.near}건과 접수일을 보여 줍니다. ${view.md(data.checked)} 확인.` : `${q.text} AI 답에 많이 나온 ${all} 가운데 ${has.length ? `${has.join(', ')}에 청약이 남아 있습니다` : '지금 청약이 남은 곳은 찾지 못했습니다'}. 서울·경기·인천의 남은 청약 ${q.near.length}건도 보여 줍니다. ${view.md(data.checked)} 확인.`,
    body: `<main><section class="hero pad"><div class="in">${header(data)}<div class="txt"><p class="today" id="today">${view.todayLine(data)}</p><h1>AI가 말한 그 동네,<br>지금 청약 있나요?</h1><form class="give js" id="give"><textarea id="given" rows="1" aria-label="우리 동네 이름이나 AI에게 받은 답" placeholder="우리 동네나 받은 AI 답"></textarea><button>현수막 걸기</button></form><p class="live" id="told" role="status"></p><div class="asked"><p class="q" id="q">${view.question(data, q)}</p><details id="other"><summary>다른 질문</summary><nav class="ask" id="ask" aria-label="AI에게 물은 질문 고르기">${view.askButtons(data, qi, root)}</nav></details></div></div><div class="pic" id="pic">${view.picture(list)}</div></div></section>
<section class="road pad"><div class="in"><nav class="names" id="names" aria-label="동네 고르기">${view.names(data, q, ai, root)}</nav><div class="cites" id="cites">${view.cites(data, q)}</div></div></section>
<section class="answer pad"><div class="in"><p class="live" id="live" role="status"></p><div id="mine">${view.answer(data, data.areas[q.areas[ai].page], root)}</div></div></section>
${mapPart(data)}
<section class="night pad" id="dark"><div class="in" id="night">${view.dark(data, root)}</div></section>
<section class="open pad"><div class="in" id="near">${view.nearList(data, q, root)}</div></section></main>
<footer class="note pad"><div class="in" id="foot">${view.footer(data, q.skipped)}</div></footer>` });
};
export const areaPage = (data, a) => {
  const path = `area/${a.page}/`, feed = `${site}/area/${a.page}.ics`, n = view.most(a), last = a.past[0];
  const said = a.asked.map((v) => ({ ...v, q: data.questions.find((q) => q.id === v.q) })).sort((x, y) => y.n - x.n), top = said[0]?.q;
  return page({ path, id: `area-${a.page}`, data: { checked: data.checked, readAt: data.readAt, week: data.week, since: data.since, failed: data.failed, questions: [], areas: { [a.page]: a } }, attrs: ' class="solo"',
    title: `${view.areaTitle(a)} | ${NAME}`,
    desc: `${a.items.length ? `${a.name}에 남은 청약: ${a.items.map((v) => `${v.name} ${view.range(v.stages[0])}`).join(', ')}.` : `${a.name}에 지금 남은 청약을 찾지 못했습니다.${last ? ` 마지막 접수는 ${last.end.slice(0, 4)}년 ${view.md(last.end)}에 끝난 ${last.name}입니다.` : ''}`} 새 청약은 달력으로 받을 수 있습니다. ${view.md(data.checked)} 확인.`,
    body: `<main><section class="hero pad"><div class="in">${header(data)}<div class="txt"><h1>${esc(a.name)},<br>지금 청약 있나요?</h1><p class="q"><span class="src"><span>${top ? `최근 4주 답 ${top.trials}개 중 ${n}개${a.names ? ' 이상' : ''}에 나온 동네` : '최근 4주 AI 답에 나오지 않은 동네'}</span><a href="${view.GENRANK}/${a.slug ? `e/${encodeURIComponent(a.slug)}` : 'c/places-realestate'}" target="_blank" rel="noopener">${view.week(top || data)}</a></span></p></div><div class="pic" id="pic">${view.picture(view.alone(a))}</div></div></section>
<section class="answer pad"><div class="in"><p class="live" id="live" role="status"></p><div id="area">${view.areaNow(data, a, root)}</div></div></section>
<section class="open pad"><div class="in"><h2>새 청약을 내 달력으로</h2><p class="detail">한 번 받아 두면 ${esc(a.name)}에 새 청약이 나올 때 달력에 들어옵니다.</p><p class="sub"><a href="${esc(feed.replace(/^https?/, 'webcal'))}">아이폰·맥 달력</a><a href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(feed.replace(/^https?/, 'webcal'))}" target="_blank" rel="noopener">구글 캘린더(PC)</a></p></div></section>
<section class="open pad"><div class="in" id="past">${view.areaPast(data, a)}</div></section>
${a.names?.length ? `<section class="open pad"><div class="in"><h2>AI가 말한 이름</h2><p class="detail">최근 4주 AI 답 ${data.questions.reduce((s, q) => s + q.trials, 0)}개에 나온 횟수</p><p class="called">${a.names.map(([name, slug, k]) => `<a href="${view.source({ slug })}" target="_blank" rel="noopener"><span>${esc(name)}</span><b>${k}번</b></a>`).join('')}</p></div></section>
` : ''}${said.length ? `<section class="open pad"><div class="in said"><h2>AI가 ${josa(a.name, '을', '를')} 말한 질문</h2><ul>${said.map(({ q, n: k }) => `<li><strong>${k}번</strong><a href="${root}q/${q.id}/">${esc(q.text)}</a></li>`).join('')}</ul></div></section>` : ''}</main>
<footer class="note pad"><div class="in">${view.footer(data)}</div></footer>` });
};
// 지도만 따로 보내는 화면
export const mapPage = (data) => page({ path: 'map/', id: 'map', data: { ...light(data), areas: {}, questions: data.questions.map((q) => ({ ...q, areas: [], near: q.pick === 'all' ? q.near : [] })) }, title: `${view.mapTitle(data).join(' ')} | ${NAME}`,
  desc: `날짜를 밀면 그날 청약을 접수하는 서울·경기·인천 시·군·구에 현수막이 걸립니다. AI가 거의 말하지 않은 동네도 표시합니다. 청약홈·LH 공고와 GenRank.com의 최근 4주 AI 답으로 그렸습니다. ${view.md(data.checked)} 확인.`,
  body: `<main><section class="hero pad"><div class="in one">${header(data)}<h1>그날 어느 동네에<br>현수막이 걸릴까?</h1><p class="live" id="live" role="status"></p></div></section>
${mapPart(data)}
<section class="open pad"><div class="in"><p class="go"><a href="${root}">AI가 많이 말한 동네부터 보기</a></p></div></section></main>
<footer class="note pad"><div class="in">${view.footer(data)}</div></footer>` });
// 현수막 보내기: 주소에 아무것도 없으면 바로 다음에 마감하는 청약으로 써 보게 한다
export const hangPage = (data) => {
  const v = view.sample(data), found = view.facts(data);
  return page({ path: 'hang/', id: 'hang', script: 'hang', attrs: ' class="hang"', title: `현수막 보내기 | ${NAME}`,
    desc: `가족에게 청약 접수일을 현수막으로 걸어 보냅니다. 한마디를 적으면 그 동네 건물에 접수일과 함께 걸리고, 받은 사람은 바로 공고를 열거나 달력에 넣습니다. ${view.md(data.checked)} 확인.`,
    body: `<main><section class="hero pad"><div class="in">${header(data)}<div class="txt"><h1 id="title">현수막에<br>한마디 적어 보내기</h1><p class="live" id="live" role="status"></p>
<noscript><p class="live">현수막 보내기는 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript>
<form id="write" hidden><label for="line">현수막에 적을 말</label><input id="line" name="line" maxlength="${view.LIMIT}" autocomplete="off" placeholder="${view.LINES[0]}"><div class="ready" id="ready">${view.LINES.map((s) => `<button type="button">${s}</button>`).join('')}</div><button class="send">이 현수막 보내기</button><p class="live" id="sent" role="status"></p><input id="link" readonly hidden aria-label="보낼 주소"></form>
<div id="got" hidden><button class="send" id="reply" type="button">나도 한마디 적어 보내기</button></div><div id="gone" hidden><a class="send" href="${root}">남은 청약 보러 가기</a></div></div><div class="pic" id="pic">${v ? view.stage(v, view.LINES[0]) : ''}</div></div></section>
<section class="answer pad"><div class="in"><ul id="about">${v ? view.row(v, data.today, root, false) : ''}</ul><p class="go"><a href="${root}q/${found.all.id}/#near">남은 청약 ${found.near}건에서 다른 청약 고르기</a></p></div></section></main>
<footer class="note pad"><div class="in">${view.footer(data)}</div></footer>` });
};
// 내 AI 답 넣기: 붙여 넣은 글에서 동네를 찾아 현수막을 건다. 글은 브라우저 안에서만 읽는다
export const minePage = (data) => page({ path: 'mine/', id: 'mine', script: 'mine', attrs: ' class="hang"', title: `내 AI 답 넣기 | ${NAME}`,
  desc: `ChatGPT나 다른 AI에게 받은 답을 붙여 넣으면, 그 답에 나온 서울·경기·인천 동네에 지금 남은 청약과 접수일을 찾아 현수막으로 겁니다. ${view.md(data.checked)} 확인.`,
  body: `<main><section class="hero pad"><div class="in">${header(data)}<div class="txt"><h1 id="title">내 AI 답에도<br>현수막이 걸릴까?</h1><p class="live" id="live" role="status"></p><noscript><p class="live">붙여 넣기는 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript>
<form id="write" hidden><label for="text">AI에게 받은 답이나 동네 이름</label><textarea id="text" rows="4" placeholder="여기에 붙여 넣으세요"></textarea><p class="ready"><button type="button" id="paste">붙여넣기</button><button type="button" id="sample">예시 넣기</button></p><button class="send">현수막 걸기</button><p class="tip">글은 이 기기 안에서만 읽습니다.</p></form>
<div id="done" hidden><p class="q" id="note"></p><p class="ready"><button class="send" type="button" id="keep">내 동네로 기억하기</button><button type="button" id="again">다른 답 넣기</button></p><p class="live" id="kept" role="status"></p></div></div><div class="pic wide" id="pic">${view.picture(['?', '?', '?'].map((name) => ({ area: { name, items: [], past: [] }, n: 0 })))}</div></div></section>
<section class="road pad"><div class="in"><ul class="chips" id="chips"></ul></div></section>
<section class="open pad"><div class="in" id="list">${view.board(view.listTitle(data.questions.find((q) => q.pick === 'all')), data.questions.find((q) => q.pick === 'all').near, data.today, root)}</div></section></main>
<footer class="note pad"><div class="in">${view.footer(data)}</div></footer>` });
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#f0653a" d="M0 0h32v32H0z"/><path fill="#fbf6ea" d="M8 5h16v27H8z"/><path fill="#1d2240" d="M8 5h16v2H8z"/><path fill="#ffd51f" stroke="#1d2240" d="M6 12h20v9H6z"/></svg>\n';

export const load = () => { const data = model({ genrank: read('data/genrank.json'), notices: read('data/notices.json'), questions: read('config/questions.json'), areas: read('config/areas.json'), towns: read('config/towns.json') }); return { ...data, today: data.checked }; };
export const build = () => {
  const data = load();
  fs.rmSync(at('dist'), { recursive: true, force: true });
  const first = Math.max(0, data.questions.findIndex((q) => q.areas.some(({ page: p }) => data.areas[p].items.length))); // 첫 화면은 청약이 남은 동네가 있는 질문부터
  const pages = { 'index.html': home(data, first, '') };
  data.questions.forEach((q, i) => { pages[`q/${q.id}/index.html`] = home(data, i, `q/${q.id}/`); });
  for (const a of Object.values(data.areas)) { pages[`area/${a.page}/index.html`] = areaPage(data, a); write(`area/${a.page}.ics`, ics(a.items, data.checked, `${a.name} 청약`)); }
  for (const v of [...Object.values(data.areas).flatMap((a) => a.items), ...data.questions.flatMap((q) => q.near)]) write(view.icsPath(v), ics([v], data.checked));
  pages['hang/index.html'] = hangPage(data);
  pages['mine/index.html'] = minePage(data);
  pages['map/index.html'] = mapPage(data);
  write('data.json', JSON.stringify({ ...data, dropped: undefined }));
  pages['404.html'] = page({ path: '404.html', id: 'home', index: false, title: `없는 주소 | ${NAME}`, desc: '찾는 화면이 없습니다.', body: `<main><section class="hero pad"><div class="in">${header(data)}<div class="txt"><h1>여기엔 동네가<br>없습니다</h1><p class="q"><a href="${root}">AI가 말한 동네 보러 가기</a></p></div></div></section></main>` });
  for (const [p, v] of Object.entries(pages)) write(p, v);
  // 새로 그릴 때만 나오는 글자(날짜가 지난 뒤의 문구)까지 넣는다
  const web = fs.readdirSync(at('src/web')), text = Object.values(pages).join('') + [...web.map((f) => `web/${f}`), 'og.mjs'].map((f) => fs.readFileSync(at(`src/${f}`), 'utf8')).join('') + '0123456789월일년까지오늘마감예정접수';
  write('assets/medium.woff2', subset(fs.readFileSync(at('fonts/Pretendard-Medium.ttf')), text));
  write('assets/bold.woff2', subset(fs.readFileSync(at('fonts/Pretendard-ExtraBold.ttf')), text));
  for (const f of web) write(`assets/${f}`, fs.readFileSync(at(`src/web/${f}`)));
  write('assets/icon.svg', ICON);
  const paths = Object.keys(pages).filter((p) => p !== '404.html').map((p) => p.replace('index.html', ''));
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${site}/${p}</loc><lastmod>${data.checked}</lastmod></url>`).join('')}</urlset>\n`);
  write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
  return { data, pages };
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { data, pages } = build();
  console.log(`화면 ${Object.keys(pages).length}개, 동네 ${Object.keys(data.areas).length}곳, 공고 ${data.checked}, GenRank ${data.week} 주`);
  if (data.dropped.length) console.log(`한국 동네로 찾지 못해 뺀 이름: ${data.dropped.join(', ')}`);
}
