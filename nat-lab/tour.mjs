// 화면 둘러보기 (UI/UX 검토용 스크린샷): 첫 화면·게임마다 컴퓨터와 (PC·휴대폰)·규칙·설정·방 만들기·코드 연결·결과 창
// 실행 (ice-board에서 npm run build 뒤):
//   docker run --rm -v "$PWD:/work" ice-board-nat-host sh -c 'cp /work/nat-lab/tour.mjs /app/ && node /app/tour.mjs'
// 결과: nat-lab/tour/*.png
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const DIST = '/work/dist';
const OUT = '/work/nat-lab/tour';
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
  .listen(8081);
const URL = 'http://localhost:8081/0x1ce/';
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const views = {
  pc: { viewport: { width: 1280, height: 860 }, locale: 'ko-KR' },
  phone: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
  },
};
const GAMES = [
  ['omok', '오목'],
  ['othello', '오셀로'],
  ['chess', '체스'],
  ['janggi', '장기'],
  ['onecard', '원카드'],
  ['battle', '배틀십'],
  ['baseball', '야구'],
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 첫 화면으로 (지난 화면 이어하기를 지우고) */
const home = async (page) => {
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL + '?' + Math.random());
  await page.waitForSelector('h1');
};

for (const [vname, opts] of Object.entries(views)) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const shot = (n) =>
    page.screenshot({ path: `${OUT}/${vname}-${n}.png`, fullPage: true });
  await page.goto(URL);
  await sleep(600);
  await shot('01-home');
  await page.getByRole('button', { name: '설정', exact: true }).click();
  await shot('02-settings');
  await page.keyboard.press('Escape');
  for (const [id, name] of GAMES) {
    await home(page);
    await page.getByRole('radio', { name }).click();
    await page.getByRole('button', { name: '규칙', exact: true }).click();
    await sleep(300);
    await shot(`10-${id}-rules`);
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: '컴퓨터와 시작', exact: true })
      .click();
    await sleep(1200);
    // 진행 중 모습: 판마다 몇 수 (상차림·배치는 버튼으로)
    if (id === 'janggi') {
      await shot(`20-${id}-setup`);
      await page
        .getByRole('button', { name: '마상마상', exact: true })
        .click()
        .catch(() => {});
      await sleep(1500);
    }
    if (id === 'battle') {
      await shot(`20-${id}-place`);
      await page
        .getByRole('button', { name: '이대로 확정', exact: true })
        .click()
        .catch(() => {});
      await sleep(1200);
    }
    if (id === 'onecard') {
      const ok = page.locator('[aria-label="내 패"] button[data-ok="true"]');
      if (await ok.count()) await ok.first().click();
      await sleep(1500);
    }
    await shot(`20-${id}-play`);
  }
  // 온라인: 방 만들기 (P2P·서버로 연결)·방 들어가기
  await home(page);
  await page
    .getByRole('button', { name: '방 만들기', exact: true })
    .click();
  await sleep(4000);
  await shot('30-room-host');
  await page.getByRole('radio', { name: /서버로 연결/ }).click();
  await sleep(3500);
  await shot('31-room-server');
  await page.getByRole('radio', { name: /P2P 연결/ }).click();
  await home(page);
  await page.getByRole('button', { name: '방 들어가기', exact: true }).click();
  await sleep(500);
  await shot('32-room-guest');
  // 결과 창: 오목 한 화면 둘이로 다섯 줄
  await home(page);
  await page.getByRole('button', { name: '오목', exact: true }).click();
  await page
    .getByRole('button', { name: '한 기기에서 둘이 시작', exact: true })
    .click();
  await sleep(500);
  const cv = page.locator('canvas[role=grid]');
  await cv.focus();
  await page.keyboard.press('Enter');
  for (let k = 0; k < 5; k++) {
    await page.keyboard.press('Enter'); // 흑
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter'); // 백
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowRight');
  }
  await sleep(2400);
  await shot('40-result');
  await ctx.close();
}
// 테트리스 (PC·휴대폰)
for (const [vname, opts] of Object.entries(views)) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await home(page);
  await page.getByRole('button', { name: '테트리스', exact: true }).click();
  await page.screenshot({ path: `${OUT}/${vname}-05-home-tetris.png`, fullPage: true });
  await page.getByRole('button', { name: '테트리스 시작', exact: true }).click();
  await sleep(400);
  for (let k = 0; k < 6; k++) {
    await page.keyboard.press(['ArrowLeft', 'ArrowRight', 'ArrowUp'][k % 3]);
    await page.keyboard.press('Space');
    await sleep(60);
  }
  await sleep(500);
  await page.screenshot({ path: `${OUT}/${vname}-60-tetris.png`, fullPage: true });
  await ctx.close();
}
// 영어 화면 (휴대폰): 첫 화면·체스 컴퓨터와·설정
{
  const ctx = await browser.newContext({ ...views.phone, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL + '?' + Math.random());
  await page.waitForSelector('h1');
  await page.screenshot({ path: `${OUT}/en-01-home.png`, fullPage: true });
  await page.getByRole('button', { name: /^chess$/i }).first().click();
  await page.getByRole('button', { name: /computer/i }).first().click();
  await sleep(1200);
  await page.screenshot({ path: `${OUT}/en-20-chess.png`, fullPage: true });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await sleep(300);
  await page.screenshot({ path: `${OUT}/en-30-settings.png`, fullPage: true });
  await ctx.close();
}
// 테트리스 휴대폰: 일시정지·끝 화면, 영어 화면
{
  const ctx = await browser.newContext(views.phone);
  const page = await ctx.newPage();
  await home(page);
  await page.getByRole('button', { name: '테트리스', exact: true }).click();
  await page.getByRole('button', { name: '테트리스 시작', exact: true }).click();
  await sleep(400);
  await page.getByRole('button', { name: '일시정지' }).click();
  await sleep(200);
  await page.screenshot({ path: `${OUT}/phone-61-tetris-pause.png`, fullPage: true });
  await page.getByRole('button', { name: '계속', exact: true }).click();
  // Space 연타: 끝나도 [다시 하기]가 바로 눌리지 않아야 끝 화면이 보임
  for (let k = 0; k < 40; k++) await page.keyboard.press('Space');
  await sleep(300);
  await page.screenshot({ path: `${OUT}/phone-62-tetris-over.png`, fullPage: true });
  await ctx.close();
}
{
  const ctx = await browser.newContext({ ...views.phone, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL + '?' + Math.random());
  await page.getByRole('button', { name: 'Tetris', exact: true }).click();
  await page.getByRole('button', { name: /start tetris/i }).click();
  await sleep(600);
  await page.screenshot({ path: `${OUT}/en-60-tetris.png`, fullPage: true });
  await ctx.close();
}
// 온라인 (휴대폰 둘): 대전 화면 단추 줄 · 게임 바꾸기 창 · 상대 요청
{
  const ctx = await browser.newContext(views.phone);
  const h = await ctx.newPage();
  await home(h);
  await h.getByRole('button', { name: '체스', exact: true }).click();
  await h.getByRole('button', { name: '방 만들기', exact: true }).click();
  await h.waitForFunction(() => /^[A-Z0-9]{6}$/.test(document.querySelector('[aria-label="방 번호"]')?.textContent ?? ''), null, { timeout: 20000 });
  const room = (await h.locator('[aria-label="방 번호"]').textContent()).trim();
  const g = await ctx.newPage();
  await g.goto(URL + '#room=' + room);
  await h.waitForSelector('main canvas', { timeout: 30000 });
  await g.waitForSelector('main canvas', { timeout: 30000 });
  await sleep(800);
  await g.screenshot({ path: `${OUT}/phone-70-online.png`, fullPage: true });
  await g.getByRole('button', { name: '다른 게임', exact: true }).click();
  await sleep(300);
  await g.screenshot({ path: `${OUT}/phone-71-picker.png`, fullPage: true });
  await g.getByRole('dialog', { name: '게임 바꾸기' }).getByRole('button', { name: '오셀로' }).click();
  await sleep(200);
  await g.screenshot({ path: `${OUT}/phone-72-picker-confirm.png`, fullPage: true });
  await g.getByRole('button', { name: '바꾸자고 청하기', exact: true }).click();
  await h.getByRole('alertdialog', { name: '상대의 요청' }).waitFor({ timeout: 10000 });
  await h.screenshot({ path: `${OUT}/phone-73-switch-request.png`, fullPage: true });
  await ctx.close();
}
await browser.close();
server.close();
console.log('done');
