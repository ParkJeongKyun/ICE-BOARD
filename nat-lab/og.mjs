// 링크 미리 보기 그림 (1200×630) 만들기: 숨은 화면 #og=게임을 찍어 public/og/*.png로 (게임 그림이 바뀌면 다시)
// 실행 (ice-board에서 npm run build 뒤): npm run og → 그다음 다시 npm run build (public/og가 dist에 들어감)
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const DIST = '/work/dist';
const OUT = "/work/public/og";
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
};
const server = http
  .createServer(async (req, res) => {
    let p = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(
      /^\/0x1ce/,
      ''
    );
    if (p.endsWith('/')) p += 'index.html';
    try {
      const file = normalize(join(DIST, p));
      res.writeHead(200, {
        'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(8085);
const URL = 'http://localhost:8085/0x1ce/';
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, locale: 'ko-KR' });
for (const k of ['home', 'omok', 'othello', 'chess', 'janggi', 'onecard', 'battle', 'baseball']) {
  await page.goto(URL + '?' + Math.random() + '#og=' + k);
  await page.waitForSelector('main[data-ready="true"]', { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: `${OUT}/${k}.png`, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log('og', k);
}
await browser.close();
server.close();
