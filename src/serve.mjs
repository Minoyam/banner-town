// dist/ 를 내 컴퓨터에서 연다. SITE_URL 에 폴더 이름이 있으면 그 아래로 연다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dist = fileURLToPath(new URL('../dist/', import.meta.url)), base = new URL(`${(process.env.SITE_URL || 'http://localhost:4173').replace(/\/+$/, '')}/`).pathname, port = Number(process.env.PORT) || 4173;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ics': 'text/calendar; charset=utf-8', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname), rel = p.startsWith(base) ? p.slice(base.length) : null;
  let f = rel === null ? '' : path.join(dist, rel);
  if (f && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  const ok = f.startsWith(dist) && fs.existsSync(f);
  if (!ok) f = path.join(dist, '404.html');
  res.writeHead(ok ? 200 : 404, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}${base}`));
