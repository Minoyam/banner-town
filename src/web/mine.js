// 내 AI 답 넣기. 글에서 동네를 찾고, 그 동네에 남은 청약을 현수막으로 건다. 글은 어디에도 보내거나 저장하지 않는다.
import * as view from './view.js';
import * as my from './my.js';
import { findPlaces, LIMIT } from './places.js';
import { saysDate } from './dates.js';
import { get, say } from './live.js';

document.documentElement.classList.add('js-on');
const $ = (id) => document.getElementById(id), root = document.body.dataset.root;
const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const SAMPLE = '신혼부부라면 노원구나 은평구가 좋습니다. 경기도에서는 과천시, 수원시, 광명시도 살펴보세요.';
let data, names = [], text = '', cut = false, saved = my.load();

const base = (s) => s.split(' ').pop().replace(/(신도시|시|구|\d*동)$/, '');
const heard = (name) => data.heard[name] || Object.entries(data.heard).find(([k]) => base(k) === base(name) && !/^(중|동|서)$/.test(base(name)))?.[1];
const form = (on) => { $('write').hidden = !on; $('done').hidden = on; };

const paint = () => {
  const items = my.match(names, data.open), list = names.map((name) => ({ area: { name, items: my.inside(name, data.open), past: [] }, n: heard(name)?.n || 0, said: heard(name)?.said || null }));
  const has = list.filter((v) => v.area.items.length).length, mine = saved.names.join() === names.join(), fresh = (v) => mine ? !saved.seen.includes(v.id) : view.isFresh(v, today);
  form(false);
  $('title').innerHTML = has ? `${names.length}곳 중 ${has}곳에<br>현수막이 걸렸어요` : '지금은 걸린<br>현수막이 없어요';
  const seoul = names.some((n) => my.isSeoul(n)), lost = data.open.filter((v) => v.lost && names.some((n) => my.regionOf(n) === v.lost)).length;
  const newer = mine ? items.filter(fresh).length : 0;
  $('note').innerHTML = [newer ? `지난번 뒤 새로 걸린 현수막 <b>${newer}개</b>` : items.length && text.length > 30 && !saysDate(text) ? `받은 답에 없던 접수일 <b>${items.length}개</b>` : items.length ? `남은 청약 <b>${items.length}건</b>` : '', lost ? `동네를 확인하지 못한 공고 ${lost}건은 빠져 있음` : '', seoul ? 'SH 공고는 빠져 있음' : '', cut ? `앞에 나온 ${LIMIT}곳만 찾음` : ''].filter(Boolean).map((s) => `<span>${s}</span>`).join('');
  $('pic').innerHTML = view.picture(list);
  $('chips').style.setProperty('--step', list.length > 3 ? '29.25%' : '32.5%'); $('chips').classList.toggle('long', list.length > 3);
  $('chips').innerHTML = list.map(({ area, n }, i) => { const h = heard(area.name); return `<li><strong>${view.esc(area.name)}</strong>${h ? `<a href="${view.esc(view.source(h))}" target="_blank" rel="noopener"><span>GenRank.com</span><b>${n}번</b></a>` : '<span class="few">AI가 많이<br>말한 곳은 아님</span>'}<button type="button" data-i="${i}" aria-label="${view.esc(area.name)} 빼기">빼기</button></li>`; }).join('');
  $('list').innerHTML = view.board(items.length ? `내 동네 청약 ${items.length}건` : '내 동네 청약 0건', items, today, root, { fresh });
  $('keep').hidden = mine; say($('kept'), mine ? '이 동네를 기억하고 있습니다. 다음에 열면 새로 걸린 현수막을 알려 드립니다.' : '');
  if (mine) { const b = document.createElement('button'); b.type = 'button'; b.textContent = '지우기'; b.onclick = () => { my.drop(); saved = my.load(); paint(); }; $('kept').append(' ', b); my.save(names, items); }
  history.replaceState(null, '', `#a=${names.map(encodeURIComponent).join(',')}`);
};
const hang = (value) => {
  const all = [...new Set(findPlaces(value).map((p) => p.name))];
  text = value; cut = all.length > LIMIT; names = all.slice(0, LIMIT);
  if (names.length) { say($('live'), ''); paint(); scrollTo({ top: 0 }); } else say($('live'), '서울·경기·인천 동네 이름을 찾지 못했습니다. 예: 노원구, 과천시');
};
const start = () => {
  let given = ''; // 첫 화면에서 넣은 글
  try { given = sessionStorage.getItem('given') || ''; sessionStorage.removeItem('given'); } catch { /* 저장을 막아 둔 기기 */ }
  if (given) { hang(given); if (names.length) return; }
  const asked = decodeURIComponent(new URLSearchParams(location.hash.slice(1)).get('a') || '').split(',').filter((n) => my.inside(n, []) && my.regionOf(n)).slice(0, LIMIT);
  names = asked.length ? asked : saved.names;
  if (names.length) paint(); else form(true);
};
$('write').onsubmit = (e) => { e.preventDefault(); hang($('text').value); };
$('sample').onclick = () => { $('text').value = SAMPLE; };
$('paste').onclick = async () => { try { $('text').value = await navigator.clipboard.readText(); } catch { say($('live'), '칸을 길게 눌러 붙여 넣어 주세요.'); $('text').focus(); } };
$('again').onclick = () => { $('text').value = ''; $('title').innerHTML = '내 AI 답에도<br>현수막이 걸릴까?'; form(true); $('text').focus(); };
$('keep').onclick = () => { my.save(names, my.match(names, data.open)); saved = my.load(); paint(); };
$('chips').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; names.splice(+b.dataset.i, 1); if (names.length) paint(); else { $('chips').innerHTML = ''; $('again').click(); } };
// 건물과 이름표는 같이 움직인다
for (const [a, b] of [['pic', 'chips'], ['chips', 'pic']]) $(a).addEventListener('scroll', () => { if (Math.abs($(b).scrollLeft - $(a).scrollLeft) > 1) $(b).scrollLeft = $(a).scrollLeft; }, { passive: true });
const load = async () => {
  say($('live'), '');
  try {
    const raw = await get(`${root}data.json`, () => say($('live'), '청약 자료를 받는 데 시간이 걸리고 있습니다.'));
    data = view.freshen(raw, today > raw.checked ? today : raw.checked);
    say($('live'), ''); start();
  } catch (e) { console.warn(e); say($('live'), '청약 자료를 받지 못했습니다. 인터넷 연결을 확인해 주세요.', load); }
};
load();
