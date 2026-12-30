// 현수막 보내기. 고른 청약과 문구를 주소의 # 뒤에만 적는다. # 뒤는 서버로 가지 않으므로 문구가 어디에도 저장되지 않는다.
import * as view from './view.js';
import { get, say } from './live.js';

const $ = (id) => document.getElementById(id), root = document.body.dataset.root;
const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const clean = (s) => [...String(s || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()].slice(0, view.LIMIT).join('');
const show = (part) => { for (const id of ['write', 'got', 'gone']) $(id).hidden = id !== part; };
let data, items = [], item;

const paint = (line) => { $('pic').innerHTML = view.stage(item, line); };
const write = () => {
  show('write'); $('title').innerHTML = '현수막에<br>한마디 적어 보내기';
  const line = () => clean($('line').value) || view.LINES[0];
  $('line').oninput = () => paint(line());
  $('ready').onclick = (e) => { const b = e.target.closest('button'); if (b) { $('line').value = b.textContent; paint(line()); } };
  $('write').onsubmit = async (e) => {
    e.preventDefault();
    const url = `${location.origin}${root}hang/#id=${encodeURIComponent(item.id)}&t=${encodeURIComponent(line())}`;
    try {
      if (navigator.share) await navigator.share({ title: `${view.place(item)}에 현수막이 걸렸어요`, url });
      else { await navigator.clipboard.writeText(url); say($('sent'), '주소를 복사했습니다. 받을 사람에게 붙여 넣으세요.'); }
    } catch (err) { if (err.name !== 'AbortError') { $('link').hidden = false; $('link').value = url; $('link').select(); say($('sent'), '아래 주소를 복사해 보내세요.'); } }
  };
  $('about').innerHTML = view.row(item, today, root, false);
  paint(line());
};
const open = () => {
  const p = new URLSearchParams(location.hash.slice(1)), id = p.get('id'), line = clean(p.get('t'));
  item = id ? items.find((v) => v.id === id) : view.sample(data);
  if (!item) { show('gone'); $('pic').innerHTML = ''; $('about').innerHTML = ''; $('title').innerHTML = id ? '접수가 끝나<br>현수막을 걷었습니다' : '지금은 걸 수 있는<br>청약이 없습니다'; return; }
  if (!line) return write();
  show('got'); $('title').textContent = `${view.place(item)}에 현수막이 걸렸어요`;
  $('about').innerHTML = view.row(item, today, root, false);
  $('reply').onclick = () => { $('line').value = ''; write(); $('line').focus(); };
  paint(line);
};
const load = async () => {
  say($('live'), '');
  try {
    const raw = await get(`${root}data.json`, () => say($('live'), '청약 자료를 받는 데 시간이 걸리고 있습니다.'));
    data = view.freshen(raw, today > raw.checked ? today : raw.checked);
    items = view.everyItem(data);
    say($('live'), ''); open();
  } catch { say($('live'), '청약 자료를 받지 못했습니다. 인터넷 연결을 확인해 주세요.', load); }
};
addEventListener('hashchange', open);
load();
