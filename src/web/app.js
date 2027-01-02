// 미리 만든 화면을 연 날짜에 맞게 다시 그리고, 누르면 화면을 옮기지 않고 바꾼다. 이 파일이 없어도 내용과 링크는 모두 쓸 수 있다.
import * as view from './view.js';
import { get, say } from './live.js';
import * as my from './my.js';
import { findPlaces } from './places.js';

document.documentElement.classList.add('js-on');
const $ = (id) => document.getElementById(id), root = document.body.dataset.root;
const kst = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const open = (raw) => view.freshen(raw, kst() > raw.checked ? kst() : raw.checked);
const mine = my.load();
let raw = JSON.parse($('data').textContent), data = open(raw), draw;
// 지도의 날짜: 그날 접수하는 곳에만 현수막을 남기고 나머지는 걷는다. 고른 날짜는 자료가 바뀌어도 그대로 둔다
let picked = location.hash.slice(1);
const pickDay = () => {
  const el = $('day'); if (!el) return;
  const v = view.days(data)[el.value - 1], towns = new Map(view.spread(data).open.map((t) => [t.page, t]));
  $('that').innerHTML = view.dayLine(data, v); el.setAttribute('aria-valuetext', $('that').textContent);
  el.parentNode.style.setProperty('--at', el.value);
  document.querySelectorAll('.rope i').forEach((b, i) => b.classList.toggle('on', !v || i === +el.value));
  document.querySelectorAll('.map .has').forEach((a) => {
    const off = !!v && !v.towns.includes(a.dataset.t);
    a.classList.toggle('off', off);
    a.dataset.say ||= a.getAttribute('aria-label'); a.setAttribute('aria-label', a.dataset.say + (off ? `, ${view.md(v.d)}은 접수 기간 아님` : ''));
    a.querySelector('em').textContent = view.cloth(towns.get(a.dataset.t), data.today, v?.d);
  });
};
const drawMap = () => {
  if (!$('towns')) return;
  $('towns').innerHTML = view.map(data, root);
  if ($('day')) $('day').value = view.days(data).findIndex((v) => v.d === picked) + 1;
  pickDay();
};
addEventListener('hashchange', () => { if (/^#\d{4}-\d\d-\d\d$/.test(location.hash)) { picked = location.hash.slice(1); drawMap(); } });
document.addEventListener('input', (e) => { if (e.target.id === 'day') { picked = view.days(data)[e.target.value - 1]?.d || ''; pickDay(); } });

if ($('ask')) {
  let qi = Math.max(0, data.questions.findIndex((q) => q.id === document.body.dataset.q)), ai;
  const area = (i) => data.areas[data.questions[qi].areas[i].page];
  const drawArea = () => {
    $('names').innerHTML = view.names(data, data.questions[qi], ai, root);
    $('mine').innerHTML = view.answer(data, area(ai), root);
  };
  const drawQuestion = () => {
    const q = data.questions[qi];
    ai = Math.max(0, q.areas.findIndex((_, i) => area(i).items.length));
    drawArea();
    $('ask').innerHTML = view.askButtons(data, qi, root);
    $('q').innerHTML = view.question(data, q);
    $('pic').innerHTML = view.picture(view.towers(data, q));
    $('cites').innerHTML = view.cites(data, q);
    $('near').innerHTML = view.nearList(data, q, root);
    if (!mine.names.length) $('today').innerHTML = view.todayLine(data);
    $('foot').innerHTML = view.footer(data, q.skipped);
  };
  draw = () => { drawQuestion(); drawMap(); $('night').innerHTML = view.dark(data, root); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#ask [data-q],[data-a]');
    if (!b || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (b.dataset.q) {
      qi = +b.dataset.q; drawQuestion();
      const q = data.questions[qi];
      history.replaceState(null, '', `${root}q/${q.id}/`);
      document.title = view.questionTitle(data, q);
      $('other').open = false; $('other').firstElementChild.focus({ preventScroll: true });
    } else { ai = +b.dataset.a; drawArea(); $(`a-${ai}`).focus({ preventScroll: true }); }
  });
  const shut = (focus) => { if (!$('other').open) return; $('other').open = false; if (focus) $('other').firstElementChild.focus(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(true); });
  document.addEventListener('click', (e) => { if (!e.target.closest('#other')) shut(); });
  // 첫 화면에서 바로 넣기. 글은 이 탭에만 잠깐 두고, 다음 화면이 읽은 뒤 지운다
  const give = $('give'), given = $('given');
  give.onsubmit = (e) => {
    e.preventDefault();
    const names = [...new Set(findPlaces(given.value).map((p) => p.name))];
    if (!names.length) { say($('told'), given.value.trim() ? '서울·경기·인천 동네 이름을 찾지 못했습니다. 예: 노원구, 과천시' : '동네 이름이나 AI에게 받은 답을 넣어 주세요.'); given.focus(); return; }
    try { sessionStorage.setItem('given', given.value); } catch { /* 저장을 막아 둔 기기에서는 동네 이름만 넘긴다 */ }
    location.href = `${root}mine/#a=${names.slice(0, 9).map(encodeURIComponent).join(',')}`;
  };
  given.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); give.requestSubmit(); } };
} else if ($('area')) {
  const page = Object.keys(data.areas)[0];
  draw = () => {
    const a = data.areas[page];
    $('pic').innerHTML = view.picture(view.alone(a));
    $('area').innerHTML = view.areaNow(data, a, root);
    $('past').innerHTML = view.areaPast(data, a);
    document.title = document.title.replace(/^[^|]*/, `${view.areaTitle(a)} `);
  };
} else draw = drawMap;
draw();
document.addEventListener('click', async (e) => {
  if (e.target.id !== 'send-map') return;
  const day = view.days(data)[$('day')?.value - 1], url = `${location.origin}${root}map/${day ? `#${day.d}` : ''}`;
  try { if (navigator.share) await navigator.share({ title: view.mapTitle(data).join(' '), url }); else { await navigator.clipboard.writeText(url); say($('sent-map'), '주소를 복사했습니다.'); } } catch (err) { if (err.name !== 'AbortError') say($('sent-map'), url); }
});

// 화면을 열어 둔 사이에 새 자료가 나왔는지 본다. 늦거나 받지 못하면 언제 자료를 보고 있는지 알린다.
const part = (all) => !$('area') ? all : { ...all, questions: [], areas: Object.fromEntries(Object.keys(raw.areas).filter((k) => all.areas[k]).map((k) => [k, all.areas[k]])) };
const check = async () => {
  say($('live'), '');
  try {
    const now = await get(`${root}data.json`, () => say($('live'), `새 자료 확인이 늦어지고 있습니다. 지금 화면은 ${view.md(raw.checked)} 자료입니다.`));
    if ($('today') && mine.names.length) { const got = my.match(mine.names, open(now).open); $('today').innerHTML = view.myLine(mine.names.length, got.filter((v) => !mine.seen.includes(v.id)).length, root); }
    if (now.checked > raw.checked || now.week > raw.week) { raw = part(now); data = open(raw); draw(); say($('live'), `방금 ${view.md(raw.checked)} 자료로 바꿨습니다.`); } else say($('live'), '');
  } catch { say($('live'), `새 자료를 받지 못했습니다. 지금 화면은 ${view.md(raw.checked)} 자료입니다.`, check); }
};
check();
