// 화면마다 공유 그림(1200×630)을 만든다. 설치된 크롬으로 찍는다. 크롬이 다른 곳에 있으면 CHROME 에 경로를 적는다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { load, NAME } from './build.mjs';
import * as view from './web/view.js';
import { hung } from './web/draw.js';
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
if (!chrome) throw new Error('크롬을 찾지 못함. CHROME 에 경로를 적어 주세요');
const dist = fileURLToPath(new URL('../dist/', import.meta.url)), data = load(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'banner-og-'));
const css = pathToFileURL(path.join(dist, 'assets/style.css')).href;
const card = (title, line, art) => `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="${css}"><style>body{width:1200px;height:630px;overflow:hidden;background:var(--sky)}main{display:grid;grid-template-columns:520px 1fr;height:572px}div{align-self:center;padding-left:56px}h1{font-size:66px;margin:0 0 24px}p{font-size:30px;font-weight:800;margin:0;line-height:1.4}section{align-self:end;padding-right:40px}footer{height:58px;background:var(--ink);color:#fff;font-size:22px;padding:12px 56px;display:flex;justify-content:space-between}</style><body><main><div><h1>${title}</h1><p>${line}</p></div><section>${art}</section></main><footer><b>${NAME}</b><span>출처: GenRank.com ${view.md(data.week)} 주 · 청약 ${view.md(data.checked)} 확인</span></footer></body></html>`;
const jobs = [], { esc } = view, found = view.facts(data), root = '/';
const add = (id, ...a) => jobs.push({ id, html: card(...a) });
const first = Math.max(0, data.questions.findIndex((q) => q.areas.some(({ page }) => data.areas[page].items.length)));
data.questions.forEach((q, i) => {
  const list = view.towers(data, q), has = list.filter((v) => v.area.items.length).map((v) => v.area.name);
  const line = has.length ? `${esc(has.join(', '))}에<br>청약이 남아 있습니다` : '세 곳 모두<br>남은 청약을 찾지 못했습니다';
  if (i === first) add('home', 'AI가 말한<br>그 동네, 지금<br>청약 있나요?', `AI 답 ${found.answers}개 중<br>접수일을 알려 준 답 ${found.dated}개`, view.picture(list));
  add(`q-${q.id}`, `<span style="font-size:${q.text.length > 18 ? 48 : 54}px;display:block">“${esc(q.text)}”</span>`, line, view.picture(list));
});
for (const a of Object.values(data.areas)) add(`area-${a.page}`, `${esc(a.name)},<br>지금 청약<br>있나요?`, a.items.length ? `청약 ${a.items.length}건 남음` : '지금은 0건', view.picture(view.alone(a)));
add('mine', '내 AI 답에도<br>현수막이<br>걸릴까?', '받은 답을<br>붙여 넣어 보세요', view.picture(view.towers(data, data.questions[first])));
jobs.push({ id: 'map', html: `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="${css}"><style>body{width:1200px;height:630px;overflow:hidden;background:#f5f0e2}h1{font-size:48px;margin:30px 44px}mark{padding:0 .1em;background:var(--sky);color:inherit}main{position:absolute;inset:26px 44px 76px;display:grid;grid-template-columns:1fr 1fr;gap:36px;align-items:end}.say,.when,.under{display:none!important}.map{--tall:60px;gap:6px;margin:0}footer{position:absolute;bottom:0;width:1200px;height:50px;background:var(--ink);color:#fff;font-size:20px;padding:10px 44px;display:flex;justify-content:space-between}</style><body><h1>${view.mapTitle(data, (s) => `<mark>${s}</mark>`).join('<br>')}</h1><main>${view.map(data, root)}</main><footer><b>${NAME}</b><span>출처: GenRank.com ${view.md(data.week)} 주 · 청약 ${view.md(data.checked)} 확인</span></footer></body></html>` });
// 어느 청약을 보내도 같은 그림이 붙으므로 동네와 날짜를 적지 않는다
add('hang', '현수막이<br>도착했어요', '눌러서<br>펼쳐 보세요', hung('여기 어때?', '어느 동네일까요', '청약 접수일이 적혀 있어요'));
fs.mkdirSync(path.join(dist, 'og'), { recursive: true });
const shoot = ({ id, html }, slot) => new Promise((ok, no) => {
  const f = path.join(tmp, `${id}.html`), png = path.join(dist, 'og', `${id}.png`); fs.writeFileSync(f, html);
  execFile(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', '--force-device-scale-factor=1', `--user-data-dir=${path.join(tmp, `p${slot}`)}`, '--window-size=1200,630', '--virtual-time-budget=3000', `--screenshot=${png}`, pathToFileURL(f).href], { timeout: 60000 }, (e) => (fs.existsSync(png) ? ok() : no(e || new Error(`${id} 그림이 없음`))));
});
let next = 0;
await Promise.all([0, 1, 2, 3].map(async (slot) => { while (next < jobs.length) await shoot(jobs[next++], slot); }));
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
console.log(`공유 그림 ${jobs.length}장`);
