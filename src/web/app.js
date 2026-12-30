// 미리 만든 화면을 연 날짜에 맞게 다시 그리고, 누르면 화면을 옮기지 않고 바꾼다. 이 파일이 없어도 내용과 링크는 모두 쓸 수 있다.
import * as view from './view.js';
import { get, say } from './live.js';
import * as my from './my.js';

document.documentElement.classList.add('js-on');
const $ = (id) => document.getElementById(id), root = document.body.dataset.root;
const kst = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const open = (raw) => view.freshen(raw, kst() > raw.checked ? kst() : raw.checked);
const mine = my.load();
let raw = JSON.parse($('data').textContent), data = open(raw), draw;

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
    if (!mine.names.length) $('today').innerHTML = view.todayLine(data, root);
    $('foot').innerHTML = view.footer(data, q.skipped);
  };
  draw = () => { drawQuestion(); $('night').innerHTML = view.dark(data, root); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#ask [data-q],[data-a]');
    if (!b || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (b.dataset.q) {
      qi = +b.dataset.q; drawQuestion();
      const q = data.questions[qi];
      history.replaceState(null, '', `${root}q/${q.id}/`);
      document.title = view.questionTitle(data, q);
      $(`q-${q.id}`).focus({ preventScroll: true });
    } else { ai = +b.dataset.a; drawArea(); $(`a-${ai}`).focus({ preventScroll: true }); }
  });
} else {
  const page = Object.keys(data.areas)[0];
  draw = () => {
    const a = data.areas[page];
    $('pic').innerHTML = view.picture(view.alone(a));
    $('area').innerHTML = view.areaNow(data, a, root);
    $('past').innerHTML = view.areaPast(data, a);
    document.title = document.title.replace(/^[^|]*/, `${view.areaTitle(a)} `);
  };
}
draw();

// 화면을 열어 둔 사이에 새 자료가 나왔는지 본다. 늦거나 받지 못하면 언제 자료를 보고 있는지 알린다.
const part = (all) => $('ask') ? all : { ...all, questions: [], areas: Object.fromEntries(Object.keys(raw.areas).filter((k) => all.areas[k]).map((k) => [k, all.areas[k]])) };
const check = async () => {
  say($('live'), '');
  try {
    const now = await get(`${root}data.json`, () => say($('live'), `새 자료 확인이 늦어지고 있습니다. 지금 화면은 ${view.md(raw.checked)} 자료입니다.`));
    if ($('today') && mine.names.length) { const got = my.match(mine.names, open(now).open); $('today').innerHTML = view.myLine(mine.names.length, got.filter((v) => !mine.seen.includes(v.id)).length, root); }
    if (now.checked > raw.checked || now.week > raw.week) { raw = part(now); data = open(raw); draw(); say($('live'), `방금 ${view.md(raw.checked)} 자료로 바꿨습니다.`); } else say($('live'), '');
  } catch { say($('live'), `새 자료를 받지 못했습니다. 지금 화면은 ${view.md(raw.checked)} 자료입니다.`, check); }
};
check();
