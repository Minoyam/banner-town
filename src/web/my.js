// 내 동네. 이름과 이미 본 청약 번호만 이 기기에 남긴다.
import { byName } from './places.js';

export const load = () => {
  try { const v = JSON.parse(localStorage.getItem('my-town')) || {}; return { names: (v.names || []).filter(byName), seen: v.seen || [] }; } catch { return { names: [], seen: [] }; }
};
export const save = (names, items) => { try { localStorage.setItem('my-town', JSON.stringify({ names, seen: items.map((v) => v.id) })); return true; } catch { return false; } };
export const drop = () => { try { localStorage.removeItem('my-town'); } catch { /* 저장을 막아 둔 기기 */ } };
export const inside = (name, open) => { const p = byName(name); return p ? open.filter((v) => p.find.test(v.at)) : []; };
export const match = (names, open) => { const ids = new Set(names.flatMap((n) => inside(n, open).map((v) => v.id))); return open.filter((v) => ids.has(v.id)); };
export const isSeoul = (name) => /^서울/.test(byName(name)?.order || '');
export const regionOf = (name) => byName(name)?.order.slice(0, 2);
