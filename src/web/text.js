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
export const state = (a) => a.items.length ? 'open' : a.past.length ? 'closed' : 'none';
