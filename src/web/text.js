// 날짜와 글자를 다루는 작은 함수
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const md = (d) => { const [, m, n] = d.split('-').map(Number); return `${m}월 ${n}일`; };
export const ymd = (d) => `${d.slice(0, 4)}년 ${md(d)}`;
export const range = (v) => {
  const [, a, b] = v.start.split('-').map(Number), [, c, d] = v.end.split('-').map(Number);
  if (v.start === v.end) return md(v.end);
  return a === c ? `${a}월 ${b}–${d}일` : `${md(v.start)}–${md(v.end)}`;
};
export const short = (v) => {
  const f = (d) => d.split('-').slice(1).map(Number).join('.');
  return v.start === v.end ? f(v.end) : `${f(v.start)}–${f(v.end)}`;
};
const day = (d) => d.split('-').slice(1).map(Number);
// 지도의 작은 현수막에 적는 날짜. 이미 접수 중이면 끝나는 날만 적는다
export const tag = (v, today) => { const [a, b] = day(v.start), [c, d] = day(v.end); return v.start <= today ? `~${c}.${d}` : v.start === v.end ? `${a}.${b}` : a === c ? `${a}.${b}–${d}` : `${a}.${b}–${c}.${d}`; };
export const week = (d) => '일월화수목금토'[new Date(`${d}T00:00:00Z`).getUTCDay()];
export const state = (a) => a.items.length ? 'open' : a.past.length ? 'closed' : 'none';
