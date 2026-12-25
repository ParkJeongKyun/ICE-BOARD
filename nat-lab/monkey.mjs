// 막 누르기 시험 (몽키): 게임마다 컴퓨터와·한 화면 둘이를 PC·휴대폰에서 아무 데나 누르고 키를 눌러 보며
// 화면 오류 (잡히지 않은 예외·콘솔 오류)가 나는지, 결과 창까지 가는지 봄
// 실행 (ice-board에서 npm run build 뒤): npm run monkey
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const DIST = '/work/dist';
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
    const file = normalize(join(DIST, p));
    try {
      res.writeHead(200, {
        'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(8090);
const URL = 'http://localhost:8090/0x1ce/';
await mkdir('/work/nat-lab/shots', { recursive: true });

// 빠른 모드 (QUICK=1): 컴퓨터와만, 판마다 60번, 테트리스 150번 (몇 분 안에)
const QUICK = process.env.QUICK === '1';
const STEPS = QUICK ? 60 : 150;
const browser = await chromium.launch();
const GAMES = [['omok', '오목'], ['othello', '오셀로'], ['chess', '체스'], ['janggi', '장기'], ['onecard', '원카드'], ['battle', '배틀십'], ['baseball', '야구']];
const VIEWS = {
  pc: { viewport: { width: 1200, height: 860 }, locale: 'ko-KR' },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' },
};
const errors = [];
let seed = 12345;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let finished = 0;
let runs = 0;
for (const [vname, opts] of Object.entries(VIEWS)) {
  for (const [id, name] of GAMES) {
    for (const mode of ['컴퓨터와 시작', '한 기기에서 둘이 시작']) {
      if (mode === '한 기기에서 둘이 시작' && (QUICK || ['onecard', 'battle', 'baseball'].includes(id))) continue;
      const ctx = await browser.newContext(opts);
      const page = await ctx.newPage();
      const tag = `${vname}/${id}/${mode === '컴퓨터와 시작' ? 'ai' : 'local'}`;
      page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && errors.push(`${tag} console: ${m.text().slice(0, 160)}`));
      await page.goto(URL);
      await page.getByRole('radio', { name }).click();
      if (mode === '컴퓨터와 시작') await page.getByRole('radio', { name: '쉬움' }).click().catch(() => {});
      await page.getByRole('button', { name: mode, exact: true }).click();
      await sleep(500);
      runs++;
      let done = false;
      for (let step = 0; step < STEPS && !done; step++) {
        // 야구 판 시작: 내 선수 고르기 (가끔 손·폼을 바꿔 보고) 시작
        const pick = page.getByRole('dialog', { name: '내 선수 고르기' });
        if (await pick.count()) {
          const opts = pick.getByRole('radio');
          if (rnd() < 0.7) await opts.nth(Math.floor(rnd() * (await opts.count()))).click({ timeout: 500 }).catch(() => {});
          else await pick.getByRole('button', { name: '이 선수로 시작' }).click({ timeout: 500 }).catch(() => {});
          continue;
        }
        if (await page.getByRole('dialog').filter({ has: page.getByRole('heading') }).count()) {
          // 결과 창 (또는 다른 창): 결과면 끝
          const h = await page.locator('[role=dialog] h2').first().textContent().catch(() => '');
          if (/승리|이겼|졌|무승부|비김|끝/.test(h ?? '')) { done = true; break; }
          await page.keyboard.press('Escape');
        }
        const x = rnd();
        try {
          // 확정·카드 받기 같은 진행 단추
          const go = page.getByRole('button', { name: /이대로 확정|카드 받기|던지기|한수쉼/ });
          if (x < 0.08 && (await go.count())) { await go.first().click({ timeout: 500 }); continue; }
          // 가끔 무르기 (되면)
          if (x < 0.1) { const u = page.getByRole('button', { name: '무르기', exact: true }); if (await u.isEnabled().catch(() => false)) await u.click({ timeout: 500 }); continue; }
          // 판 (캔버스) 아무 데나 누르기 / 끌기
          const cvs = page.locator('main canvas');
          const n = await cvs.count();
          if (!n) { await sleep(100); continue; }
          const cv = cvs.nth(Math.floor(rnd() * n));
          const b = await cv.boundingBox();
          if (!b) continue;
          const px = b.x + b.width * (0.1 + 0.8 * rnd());
          const py = b.y + b.height * (0.1 + 0.8 * rnd());
          if (x < 0.75) {
            if (opts.hasTouch) await page.touchscreen.tap(px, py); else await page.mouse.click(px, py);
          } else if (x < 0.85) {
            await page.mouse.move(px, py); await page.mouse.down();
            await page.mouse.move(px + (rnd() - 0.5) * 200, py + (rnd() - 0.5) * 200, { steps: 4 }); await page.mouse.up();
          } else {
            await cv.focus().catch(() => {});
            for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', '1', '2', '3'].filter(() => rnd() < 0.4)) await page.keyboard.press(k);
          }
        } catch { /* 가려진 단추 등 */ }
        await sleep(id === 'baseball' ? 250 : 60);
      }
      if (done) finished++;
      console.log(done ? 'end ' : 'open', tag);
      await ctx.close();
    }
  }
}
// 테트리스: 키·손가락 막 누르기
for (const [vname, opts] of Object.entries(VIEWS)) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${vname}/tetris: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${vname}/tetris console: ${m.text().slice(0, 160)}`));
  await page.goto(URL);
  await page.getByRole('button', { name: '테트리스', exact: true }).click();
  await page.getByRole('button', { name: '테트리스 시작', exact: true }).click();
  await sleep(400);
  const keys = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'x', 'z', 'c', ' ', 'p'];
  for (let k = 0; k < (QUICK ? 150 : 400); k++) {
    const key = keys[Math.floor(rnd() * keys.length)];
    if (key === 'p' && rnd() < 0.7) continue;
    await page.keyboard.press(key);
    if (k % 50 === 49 && (await page.getByRole('button', { name: /다시 하기|계속/ }).count())) {
      await sleep(1000);
      await page.getByRole('button', { name: /다시 하기|계속/ }).first().click().catch(() => {});
    }
    await sleep(15);
  }
  console.log('tetris', vname, 'ok');
  await ctx.close();
}
await browser.close();
server.close();
console.log(`runs ${runs}, reached result ${finished}`);
errors.slice(0, 30).forEach((e) => console.log('ERROR', e));
console.log(errors.length ? `${errors.length} ERRORS` : 'NO ERRORS');
process.exit(errors.length ? 1 : 0);
