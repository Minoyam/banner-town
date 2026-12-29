// 미리 만든 화면을 연 날짜에 맞게 다시 그리고, 누르면 화면을 옮기지 않고 바꾼다. 이 파일이 없어도 내용과 링크는 모두 쓸 수 있다.
import * as view from './view.js';
const $ = (id) => document.getElementById(id), root = document.body.dataset.root;
const kst = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const raw = JSON.parse($('data').textContent), data = view.freshen(raw, kst > raw.checked ? kst : raw.checked);
if ($('ask')) {
  let qi = Math.max(0, data.questions.findIndex((q) => q.id === document.body.dataset.q)), ai;
  const area = (i) => data.areas[data.questions[qi].areas[i].page];
  const drawArea = () => { $('names').innerHTML = view.names(data, data.questions[qi], ai, root); $('mine').innerHTML = view.answer(data, area(ai), root); };
  const draw = () => { const q = data.questions[qi];
    ai = Math.max(0, q.areas.findIndex((_, i) => area(i).items.length)); drawArea();
    $('ask').innerHTML = view.askButtons(data, qi, root); $('q').innerHTML = view.question(data, q); $('pic').innerHTML = view.picture(q.areas.map(({ n }, i) => ({ area: area(i), n })));
    $('near').innerHTML = view.nearList(data, q, root); $('foot').innerHTML = view.footer(data, q.skipped); };
  draw();
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#ask [data-q],[data-a]');
    if (!b || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (b.dataset.q) { qi = +b.dataset.q; draw(); const q = data.questions[qi]; history.replaceState(null, '', `${root}q/${q.id}/`); document.title = view.questionTitle(data, q); $(`q-${q.id}`).focus({ preventScroll: true }); }
    else { ai = +b.dataset.a; drawArea(); $(`a-${ai}`).focus({ preventScroll: true }); }
  });
} else {
  const a = Object.values(data.areas)[0];
  $('pic').innerHTML = view.picture([{ area: a, n: view.most(a) }]); $('area').innerHTML = view.areaNow(data, a, root); $('past').innerHTML = view.areaPast(data, a);
  document.title = document.title.replace(/^[^|]*/, `${view.areaTitle(a)} `);
}
