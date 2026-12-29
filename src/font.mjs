// 화면에 실제로 나오는 글자만 남겨 글꼴을 줄인다(2.7MB → 수십 KB). 설치할 패키지 없이 TTF 를 읽어 WOFF2 로 쓴다.
import zlib from 'node:zlib';
const KEEP = ['OS/2', 'cmap', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post'];
const KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca']; // WOFF2 규격의 표 번호
const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
const u16 = (...v) => { const b = Buffer.alloc(v.length * 2); v.forEach((x, i) => b.writeUInt16BE(x & 0xffff, i * 2)); return b; };

export const subset = (ttf, chars) => {
  const T = {};
  for (let i = 0; i < ttf.readUInt16BE(4); i++) { const o = 12 + i * 16, p = ttf.readUInt32BE(o + 8); T[ttf.toString('latin1', o, o + 4)] = ttf.subarray(p, p + ttf.readUInt32BE(o + 12)); }
  const long = T.head.readUInt16BE(50), loca = (g) => (long ? T.loca.readUInt32BE(g * 4) : T.loca.readUInt16BE(g * 2) * 2), glyph = (g) => T.glyf.subarray(loca(g), loca(g + 1));
  // cmap 에서 글자 → 글리프 번호
  let sub = null; const n = T.cmap.readUInt16BE(2);
  for (let i = 0; i < n; i++) { const o = T.cmap.readUInt32BE(4 + i * 8 + 4), f = T.cmap.readUInt16BE(o); if (f === 12) { sub = { f, o }; break; } if (f === 4) sub = { f, o }; }
  const look = (c) => { const { f, o } = sub, b = T.cmap;
    if (f === 12) { for (let i = 0, k = b.readUInt32BE(o + 12); i < k; i++) { const p = o + 16 + i * 12, s = b.readUInt32BE(p); if (c >= s && c <= b.readUInt32BE(p + 4)) return b.readUInt32BE(p + 8) + c - s; } return 0; }
    const k = b.readUInt16BE(o + 6) / 2, E = o + 14, S = E + k * 2 + 2, D = S + k * 2, R = D + k * 2;
    for (let i = 0; i < k; i++) if (c <= b.readUInt16BE(E + i * 2)) { const s = b.readUInt16BE(S + i * 2); if (c < s) return 0; const r = b.readUInt16BE(R + i * 2), d = b.readUInt16BE(D + i * 2); if (!r) return (c + d) & 0xffff; const g = b.readUInt16BE(R + i * 2 + r + (c - s) * 2); return g ? (g + d) & 0xffff : 0; }
    return 0; };
  const codes = [...new Set([...chars].map((c) => c.codePointAt(0)))].filter((c) => c >= 32 && c < 0xffff).sort((a, b) => a - b).map((c) => [c, look(c)]).filter(([, g]) => g);
  const order = [0], id = new Map([[0, 0]]), add = (g) => { if (!id.has(g)) { id.set(g, order.length); order.push(g); } };
  codes.forEach(([, g]) => add(g));
  const parts = (b) => { const at = []; if (b.length && b.readInt16BE(0) < 0) for (let p = 10, f = 32; f & 32;) { f = b.readUInt16BE(p); at.push(p + 2); p += 4 + (f & 1 ? 4 : 2) + (f & 8 ? 2 : f & 64 ? 4 : f & 128 ? 8 : 0); } return at; };
  for (let i = 0; i < order.length; i++) { const b = glyph(order[i]); for (const p of parts(b)) add(b.readUInt16BE(p)); } // 합쳐 그리는 글자의 조각도 넣는다
  const glyphs = order.map((g) => { const b = Buffer.from(glyph(g)); for (const p of parts(b)) b.writeUInt16BE(id.get(b.readUInt16BE(p)), p); return pad(b); });
  const at = [0]; glyphs.forEach((b) => at.push(at.at(-1) + b.length));
  const locaOut = Buffer.alloc(at.length * 4); at.forEach((v, i) => locaOut.writeUInt32BE(v, i * 4));
  const m = T.hhea.readUInt16BE(34), wide = (g) => T.hmtx.readUInt16BE(Math.min(g, m - 1) * 4), left = (g) => (g < m ? T.hmtx.readInt16BE(g * 4 + 2) : T.hmtx.readInt16BE(m * 4 + (g - m) * 2));
  const head = Buffer.from(T.head); head.writeUInt32BE(0, 8); head.writeInt16BE(1, 50);
  const hhea = Buffer.from(T.hhea); hhea.writeUInt16BE(order.length, 34);
  const maxp = Buffer.from(T.maxp); maxp.writeUInt16BE(order.length, 4);
  const post = Buffer.from(T.post.subarray(0, 32)); post.writeUInt32BE(0x00030000, 0);
  const seg = []; for (const [c, g] of codes) { const k = id.get(g), l = seg.at(-1); if (l && c === l.e + 1 && k - c === l.d) l.e = c; else seg.push({ s: c, e: c, d: k - c }); } seg.push({ s: 0xffff, e: 0xffff, d: 1 });
  const k = seg.length, lg = Math.floor(Math.log2(k)), body = Buffer.concat([u16(k * 2, 2 ** lg * 2, lg, k * 2 - 2 ** lg * 2), u16(...seg.map((v) => v.e)), u16(0), u16(...seg.map((v) => v.s)), u16(...seg.map((v) => v.d)), u16(...seg.map(() => 0))]);
  const cmap = Buffer.concat([u16(0, 1, 3, 1, 0, 12, 4, body.length + 6, 0), body]);
  const out = { ...T, name: names(T.name), cmap, glyf: Buffer.concat(glyphs), head, hhea, loca: locaOut, maxp, post, hmtx: Buffer.concat(order.map((g) => u16(wide(g), left(g)))) };
  return woff2(KEEP.map((tag) => [tag, out[tag]]), ttf.readUInt32BE(0));
};
// 원래 이름은 남겨 둔 이름(Reserved Font Name)이라, 줄인 글꼴에는 다른 이름을 쓰고 저작권과 라이선스 문구만 그대로 옮긴다
const names = (t) => {
  const base = t.readUInt16BE(4), old = {};
  for (let i = 0; i < t.readUInt16BE(2); i++) { const o = 6 + i * 12; if (t.readUInt16BE(o) === 3 && t.readUInt16BE(o + 4) === 0x409) { const p = base + t.readUInt16BE(o + 10); old[t.readUInt16BE(o + 6)] = t.subarray(p, p + t.readUInt16BE(o + 8)); } }
  const mine = { 1: 'Banner Town', 2: 'Regular', 4: 'Banner Town', 6: 'BannerTown' }, list = [0, 1, 2, 4, 6, 13, 14].filter((k) => mine[k] || old[k]).map((k) => [k, mine[k] ? Buffer.from(mine[k], 'utf16le').swap16() : old[k]]);
  let at = 0; const rows = list.map(([k, b]) => { const r = u16(3, 1, 0x409, k, b.length, at); at += b.length; return r; });
  return Buffer.concat([u16(0, list.length, 6 + list.length * 12), ...rows, ...list.map(([, b]) => b)]);
};
const base128 = (n) => { const b = [n & 127]; while ((n >>>= 7)) b.unshift((n & 127) | 128); return Buffer.from(b); };
const woff2 = (tables, flavor) => {
  // glyf 와 loca 는 변환하지 않은 그대로 넣는다(변환 번호 3)
  const dir = Buffer.concat(tables.map(([tag, b]) => Buffer.concat([Buffer.from([KNOWN.indexOf(tag) | (tag === 'glyf' || tag === 'loca' ? 0xc0 : 0)]), base128(b.length)])));
  const data = zlib.brotliCompressSync(Buffer.concat(tables.map(([, b]) => b)), { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_FONT } });
  const h = Buffer.alloc(48), size = 12 + tables.reduce((n, [, b]) => n + 16 + pad(b).length, 0);
  h.write('wOF2', 0, 'latin1'); h.writeUInt32BE(flavor, 4); h.writeUInt16BE(tables.length, 12); h.writeUInt32BE(size, 16); h.writeUInt32BE(data.length, 20); h.writeUInt16BE(1, 24);
  const all = pad(Buffer.concat([h, dir, data])); all.writeUInt32BE(all.length, 8); return all;
};
