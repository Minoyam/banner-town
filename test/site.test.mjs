import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, site } from '../src/build.mjs';

const top = fileURLToPath(new URL('../', import.meta.url)), dist = path.join(top, 'dist'), { data, pages } = build(), root = new URL(`${site}/`).pathname;
const html = Object.entries(pages).filter(([p]) => p !== '404.html'), pick = (h, re) => h.match(re)?.[1];
const plain = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '');

test('화면마다 제목, 설명, 대표 주소가 따로 있다', () => {
  for (const re of [/<title>([^<]+)/, /name="description" content="([^"]+)/, /rel="canonical" href="([^"]+)/]) { const v = html.map(([, h]) => pick(h, re)); assert.ok(v.every(Boolean)); assert.equal(new Set(v).size, v.length, String(re)); }
  for (const [p, h] of html) { assert.ok(/og:image" content="https?:\/\/[^"]+\.png/.test(h), p); assert.ok(!/noindex/.test(h), p); assert.equal(h.match(/<h1/g).length, 1); }
});
test('자바스크립트 없이도 내용이 있다', () => {
  for (const [p, h] of html) { const t = plain(h); assert.match(t, /청약 \d+건/, p); assert.match(t, /출처: GenRank\.com/, p); assert.match(t, /GenRank\.com \d+월 \d+일 주/, p); }
});
test('목록은 접힌 것까지 모두 HTML 에 있다', () => { for (const q of data.questions) { const h = plain(pages[`q/${q.id}/index.html`]), at = h.indexOf('id="near"'); assert.equal((h.slice(at).match(/<li><details class="bn/g) || []).length, q.near.length, q.label); } });
test('안쪽 링크와 파일이 모두 있다', () => {
  for (const [p, h] of Object.entries(pages)) for (const [, u] of plain(h).matchAll(/(?:href|src)="(\/[^"]*)"/g)) { assert.ok(u.startsWith(root), `${p} ${u}`); const f = path.join(dist, u.slice(root.length).split('#')[0].replaceAll('/', path.sep)); assert.ok(fs.existsSync(f.endsWith(path.sep) || u.endsWith('/') ? path.join(f, 'index.html') : f), `${p} ${u}`); }
  for (const a of Object.keys(data.areas)) assert.ok(fs.existsSync(path.join(dist, `area/${a}.ics`)));
});
test('첫 화면의 동네 숫자마다 GenRank.com 동네 화면이 달려 있다', () => {
  for (const q of data.questions) { const h = plain(pages[`q/${q.id}/index.html`]), at = h.indexOf('id="cites"'), part = h.slice(at, h.indexOf('</section>', at)); assert.equal((part.match(/href="https:\/\/www\.genrank\.com\/ko-kr\/(e|c)\//g) || []).length, q.areas.length, q.label); }
});
test('다시 받는 자료가 화면의 자료와 같고 답 원문이 없다', () => {
  const live = JSON.parse(fs.readFileSync(path.join(dist, 'data.json'), 'utf8')); assert.equal(live.week, data.week); assert.equal(live.checked, data.checked); assert.deepEqual(live.questions.map((q) => q.near.length), data.questions.map((q) => q.near.length)); assert.ok(!JSON.stringify(live).includes('response_text'));
});
test('지도 파일에 모든 화면이 있다', () => assert.equal(fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8').match(/<loc>/g).length, html.length));
test('새로 그린 화면에 빈 값이 새지 않는다', () => { for (const [p, h] of Object.entries(pages)) assert.ok(!/undefined|NaN|\[object|null(?!")/.test(plain(h)), p); });
test('글꼴은 작고, 고친 글꼴에 원래 이름을 쓰지 않는다', () => {
  for (const f of ['medium', 'bold']) { const b = fs.readFileSync(path.join(dist, `assets/${f}.woff2`)); assert.equal(b.toString('latin1', 0, 4), 'wOF2'); assert.equal(b.readUInt32BE(8), b.length); assert.ok(b.length < 120000, `${f} ${b.length}`); }
  assert.ok(!fs.readFileSync(path.join(dist, 'assets/style.css'), 'utf8').includes('Pretendard'));
});
test('저장소에 키, 서버 주소, 이메일이 없다', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => ['node_modules', '.git', 'fonts', 'og'].includes(e.name) || e.name.endsWith('.woff2') || e.name === '.env' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const f of walk(top)) { const t = fs.readFileSync(f, 'utf8'); assert.ok(!/grk_[A-Za-z0-9]{8,}|[a-z0-9-]+\.workers\.dev|[\w.]+@gmail\.com/.test(t), f); }
});
