// 투구 도감 그림 만들기 (도커 브라우저 컨테이너에서): 숨은 화면 #atlas를 찍어 nat-lab/atlas/에
// - release.png: 놓는 순간 (폼 4 × 손 2의 던지는 장, 빨간 원이 공을 놓는 점, 그 뒤 1/30초마다 공)
// - sheet-폼-손.png: 24구종을 한눈에 (폼 4 × 손 2 = 8장)
// - frames/폼-손-구종/NNN.png: 판 화면 그대로 공을 놓기 0.3초 전부터 닿은 뒤까지 (1/30초마다)
// - frames/폼-손-motion/NNN.png: 포심으로 와인드업부터 공이 닿을 때까지 투구 동작 전부 (폼 4 × 손 2)
//   → scripts/atlas-webp.mjs가 움직이는 WebP로
// 실행 (ice-board에서): npm run atlas (빌드 → 찍기 → WebP)
// 시간은 가짜 시계 (page.clock)로 한 장씩 넘겨서 컴퓨터 빠르기와 상관없이 늘 같은 장면
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const DIST = '/work/dist';
const OUT = '/work/nat-lab/atlas';
const SLOTS = ['오버핸드', '스리쿼터', '사이드암', '언더핸드'];
const HANDS = ['우투', '좌투'];
const TYPES = 24;
/** 한 장 간격 (ms) · 공을 놓기 전부터 찍는 길이 (ms) · 닿은 뒤 더 찍는 길이 (ms) */
const STEP = 1000 / 30;
const BEFORE = 300;
const AFTER = 250;
const TYPES_MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
};
const server = http
  .createServer(async (req, res) => {
    let p = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/0x1ce/, '');
    if (p.endsWith('/')) p += 'index.html';
    try {
      const file = normalize(join(DIST, p));
      res.writeHead(200, { 'content-type': TYPES_MIME[extname(file)] ?? 'application/octet-stream' });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(8086);
const URL = 'http://localhost:8086/0x1ce/';
/** 일부만 다시 찍기 (도커에 -e ONLY=release · sheet · frames) */
const ONLY = process.env.ONLY ?? '';
const want = (k) => !ONLY || ONLY.split(',').includes(k);
if (!ONLY) await rm(OUT, { recursive: true, force: true });
await mkdir(join(OUT, 'frames'), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1, locale: 'ko-KR' });
await page.clock.install();
const ready = async () => {
  for (let i = 0; i < 100; i++) {
    await page.clock.runFor(100);
    if (await page.locator('main[data-ready="true"]').count()) return;
  }
  throw new Error('도감이 준비되지 않음');
};

// 놓는 순간 (폼 4 × 손 2를 한 장에)
if (want('release')) {
await page.goto(`${URL}?${Math.random()}#atlas?release=1`);
await ready();
await page.clock.runFor(200);
await page.locator('.release').screenshot({ path: `${OUT}/release.png` });
console.log('release');
}

// 한눈에 보기 8장
if (want('sheet'))
for (let s = 0; s < 4; s++)
  for (let h = 0; h < 2; h++) {
    await page.goto(`${URL}?${Math.random()}#atlas?slot=${s}&hand=${h}&sheet=1`);
    await ready();
    await page.clock.runFor(200);
    await page.locator('.sheet').screenshot({ path: `${OUT}/sheet-${s}-${h}.png` });
    console.log('sheet', SLOTS[s], HANDS[h]);
  }

// 움직이는 장면: 폼·손마다 한 번 열고 구종 단추를 바꿔 가며 찍음 (구종을 바꾸면 도감의 시간표가 처음부터)
const shoot = async (dir, from, to) => {
  const canvas = page.locator('.game canvas');
  await mkdir(dir, { recursive: true });
  await page.getByRole('button', { name: '처음부터' }).click();
  await page.clock.runFor(from);
  const n = Math.ceil((to - from) / STEP);
  for (let k = 0; k < n; k++) {
    await canvas.screenshot({ path: join(dir, `${String(k).padStart(3, '0')}.png`) });
    await page.clock.runFor(STEP);
  }
};
const timing = () =>
  page.locator('.game canvas').evaluate((c) => [Number(c.dataset.release), Number(c.dataset.flight)]);
if (want('frames'))
for (let s = 0; s < 4; s++)
  for (let h = 0; h < 2; h++) {
    await page.goto(`${URL}?${Math.random()}#atlas?slot=${s}&hand=${h}`);
    await ready();
    const types = page.getByRole('radiogroup', { name: '구종' }).getByRole('radio');
    // 투구 동작 전부 (포심)
    await types.nth(0).click();
    let [rel, flight] = await timing();
    await shoot(join(OUT, 'frames', `${s}-${h}-motion`), 0, rel + flight + AFTER);
    for (let t = 0; t < TYPES; t++) {
      await types.nth(t).click();
      [rel, flight] = await timing();
      await shoot(join(OUT, 'frames', `${s}-${h}-${String(t).padStart(2, '0')}`), rel - BEFORE, rel + flight + AFTER);
    }
    console.log('frames', SLOTS[s], HANDS[h]);
  }
await browser.close();
server.close();
