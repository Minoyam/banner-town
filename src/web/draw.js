// 그림. 창문 하나가 AI 답 하나이고, 그 답이 동네를 말했으면 불이 켜진다. 청약이 남은 동네에만 현수막이 걸린다.
import { esc, short, state } from './text.js';

const BASE = 306; // 땅
const TOWER = 88, SIDE = 18, STEP = 117;
const FLOORS = 92, FOOT = 12; // 창문 여섯 줄이 들어가는 높이와 그 아래 여백
const BANNER = BASE - FOOT - FLOORS - 61; // 현수막은 창문 바로 위에 건다

const rect = (x, y, w, h, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${more}/>`;
const text = (x, y, size, body, more = '') => `<text x="${x}" y="${y}" font-size="${size}"${more}>${body}</text>`;

// said: AI 마다 [동네를 말한 답, 물은 답]. 한 줄이 AI 하나다.
const NONE = Array.from({ length: 6 }, () => [0, 4]);
const floors = (x, said) => {
  const rows = said?.length ? said : NONE, step = FLOORS / rows.length, top = BASE - FOOT - FLOORS;
  return rows.map(([lit, all], r) => {
    const gap = (TOWER - 14) / all;
    return Array.from({ length: all }, (_, c) => rect((x + 9 + c * gap).toFixed(1), (top + r * step).toFixed(1), (gap - 6).toFixed(1), (step - 5).toFixed(1), c < lit ? 'var(--lit)' : 'var(--off)')).join('');
  }).join('');
};
const cloth = (x, y, w, h, sag) => `M${x} ${y}q${w / 2} ${sag} ${w} 0v${h}q-${w / 2} ${sag} -${w} 0z`;
const banner = (x, v) => {
  const y = BANNER, mid = x + TOWER / 2, shape = cloth(x - 1, y + 3, TOWER + 2, 44, 7);
  return `<path d="M${x + 2} ${y + 4}l-5-6M${x + TOWER - 2} ${y + 4}l7-6" stroke="var(--ink)" stroke-width="1.5"/><g class="cloth"><path d="${shape}" fill="var(--side)" transform="translate(3 4)"/><path d="${shape}" fill="var(--cloth)" stroke="var(--ink)" stroke-width="1.5"/>${text(mid, y + 25, 16, '청약 접수')}${text(mid, y + 43, short(v).length > 8 ? 14 : 17, short(v), ' fill="#a51414"')}</g>`;
};
const taken = (x) => rect(x + 5, BANNER + 2, TOWER - 10, 40, '#efe6d2', ' stroke="var(--side)" stroke-dasharray="3 4"') + text(x + TOWER / 2, BANNER + 27, 14, '접수 끝남', ' fill="#5b5039"');

const tower = ({ area, n, said }, x, height) => {
  const y = BASE - height, mid = x + TOWER / 2, now = state(area), size = area.name.length > 5 ? 15 : area.name.length > 3 ? 21 : 26;
  return `<path d="M${x + TOWER} ${y}l${SIDE} 12V${BASE}h-${SIDE}z" fill="var(--side)"/>${rect(x, y, TOWER, height, 'var(--wall)')}${rect(x, y, TOWER, 7, 'var(--ink)')}`
    + (n ? text(mid, y + 42, 28, `${n}번`) : '') + text(mid, y + 72, size, esc(area.name)) + floors(x, said)
    + (now === 'open' ? banner(x, area.items[0]) : now === 'closed' ? taken(x) : '');
};
const FAR = '<path d="M0 306V210h34v-22h30v30h26v-62h22v70h30v-44h26v56h30v-90h24v76h34v-38h28v50h28v-76h26v44h22V306z" fill="var(--far)"/>';
export const street = (list, label) => {
  const top = Math.max(...list.map((v) => v.n)), low = Math.min(...list.map((v) => v.n));
  const height = (n) => Math.round(248 + 26 * (top === low ? 1 : (n - low) / (top - low)));
  const wide = list.length > 3 ? 10 + STEP * list.length : 360; // 세 채가 넘으면 옆으로 이어지는 거리가 된다
  const towers = list.map((v, i) => `<g data-a="${i}">${tower(v, list.length === 1 ? 136 : (wide - STEP * list.length) / 2 + 5 + STEP * i, height(v.n))}</g>`).join('');
  const far = Array.from({ length: Math.ceil(wide / 360) }, (_, i) => `<g transform="translate(${i * 360})">${FAR}</g>`).join('');
  return `<svg viewBox="0 30 ${wide} 276" style="--wide:${(wide / 360 * (list.length > 3 ? .9 : 1)).toFixed(3)}" role="img" aria-label="${esc(label)}">${far}<g font-weight="800" letter-spacing="-.5" text-anchor="middle" fill="var(--ink)">${towers}</g></svg>`;
};

// 보내는 현수막: 건물 한 채에 크게 건다. 문구는 보낸 사람이 쓴 글이라 기기 글꼴로 그린다.
const WALL = 316;
export const hung = (words, place, date) => {
  const x = 14, y = 26, w = WALL, size = Math.min(34, Math.floor(290 / Math.max(7, words.length))), shape = cloth(x - 6, 104, w + 12, 116, 12);
  const lamps = [0, 1].map((r) => Array.from({ length: 7 }, (_, c) => rect(x + 20 + c * 41, 252 + r * 34, 27, 21, 'var(--off)')).join('')).join('');
  return `<svg viewBox="0 10 360 310" role="img" aria-label="${esc(`${place} 건물에 걸린 현수막. ${words}. ${date}`)}"><path d="M0 320V150h40v-40h30v-34h40v60h60V70h50v80h40v-60h50v40h50v190z" fill="var(--far)"/><path d="M${x + w} ${y}l18 12V320h-18z" fill="var(--side)"/>${rect(x, y, w, 294, 'var(--wall)')}${rect(x, y, w, 9, 'var(--ink)')}<g font-weight="800" text-anchor="middle" fill="var(--ink)">${text(x + w / 2, 78, place.length > 9 ? 24 : 32, esc(place), ' letter-spacing="-.5"')}${lamps}<path d="M${x} 106l-8-10M${x + w} 106l10-10" stroke="var(--ink)" stroke-width="2"/><g class="cloth"><path d="${shape}" fill="var(--side)" transform="translate(4 6)"/><path d="${shape}" fill="var(--cloth)" stroke="var(--ink)" stroke-width="2"/>${text(x + w / 2, 160, size, esc(words), ' class="mine"')}${text(x + w / 2, 206, 27, esc(date), ' fill="#a51414"')}</g></g></svg>`;
};
