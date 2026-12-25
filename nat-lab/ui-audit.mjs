// 화면 점검 (도커 브라우저 컨테이너에서, npm run build 뒤 npm run ui-audit): 여러 화면 크기로 야구·홈런더비·설정·규칙을 따라가며
// - 글자 잘림: 칸보다 글이 길어 잘리거나 … 으로 줄어든 것
// - 화면 밖: 화면 폭을 넘거나 왼쪽·오른쪽으로 삐져나간 것, 가로로 밀리는 화면
// - 출렁임: 같은 화면에서 상태만 바뀌었는데 (던지기 → 멈춰 던지기, 결과 글, 쉼 표시) 단추·글 칸의 크기·자리가 바뀐 것
// 찾은 것을 적고 화면을 nat-lab/shots/audit-*.png로 찍음 (눈으로 다시 보기)
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const DIST = '/work/dist';
const SHOTS = '/work/nat-lab/shots';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = http
  .createServer(async (req, res) => {
    let p = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/0x1ce/, '');
    if (p.endsWith('/')) p += 'index.html';
    try {
      const f = normalize(join(DIST, p));
      res.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream' });
      res.end(await readFile(f));
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(8088);
const URL = 'http://localhost:8088/0x1ce/';
/** 화면 말: 한국어·영어 (영어 글은 더 길어 잘리기 쉬움), LANG_AUDIT=ko 또는 en으로 하나만 */
const LANGS = (process.env.LANG_AUDIT ?? 'ko,en').split(',');
const T = {
  ko: { baseball: '야구', home: '홈(먼저 던짐)', away: '원정(먼저 침)', cpu: '컴퓨터와 시작', play: '이 선수로 시작', pitch: /던지기/, pitchIdle: /^던지기$/, pull: '당겨치기', settings: '설정', rules: '규칙', derby: /홈런더비/, derbyStart: /홈런더비 시작/ },
  en: { baseball: 'Baseball', home: 'Home (pitch first)', away: 'Away (bat first)', cpu: 'Start vs computer', play: 'Play ball', pitch: /Pitch|Release/, pitchIdle: /^Pitch$/, pull: 'Pull', settings: 'Settings', rules: 'Rules', derby: /Home Run Derby/, derbyStart: /Start Home Run Derby/ },
};
await mkdir(SHOTS, { recursive: true });

const BASE_DEVICES = [
  { name: 'phone-s', viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true },
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { name: 'phone-land', viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
  { name: 'tablet', viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true },
  { name: 'desktop', viewport: { width: 1280, height: 800 } },
];
/** SIZES=all: 화면 크기를 넓게 (작은 휴대폰부터 큰 모니터까지, 가로·세로) */
const MORE_DEVICES = [
  { name: 'phone-xs', viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true },
  { name: 'phone-l', viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true },
  { name: 'phone-xs-land', viewport: { width: 568, height: 320 }, isMobile: true, hasTouch: true },
  { name: 'phone-l-land', viewport: { width: 932, height: 430 }, isMobile: true, hasTouch: true },
  { name: 'fold', viewport: { width: 344, height: 882 }, isMobile: true, hasTouch: true },
  { name: 'tablet-land', viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true },
  { name: 'tablet-l', viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true },
  { name: 'laptop-s', viewport: { width: 1280, height: 720 } },
  { name: 'laptop', viewport: { width: 1366, height: 768 } },
  { name: 'desktop-m', viewport: { width: 1440, height: 900 } },
  { name: 'desktop-fhd', viewport: { width: 1920, height: 1080 } },
  { name: 'desktop-qhd', viewport: { width: 2560, height: 1440 } },
  { name: 'window-narrow', viewport: { width: 900, height: 700 } },
];
const ALL = process.env.SIZES === 'all' || process.env.DEVS ? [...BASE_DEVICES, ...MORE_DEVICES] : BASE_DEVICES;
/** DEVS=phone-xs,desktop-qhd: 몇 가지 크기만 */
const DEVICES = process.env.DEVS ? ALL.filter((d) => process.env.DEVS.split(',').includes(d.name)) : ALL;

const found = new Map();
const report = (dev, where, what) => {
  const k = `${where} · ${what}`;
  if (!found.has(k)) found.set(k, new Set());
  found.get(k).add(dev);
};

/** 글자 잘림·화면 밖 찾기 */
const scan = (page) =>
  page.evaluate(() => {
    const out = [];
    const vw = innerWidth;
    const name = (el) => {
      const t = (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      return `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''} "${t}"`;
    };
    if (document.documentElement.scrollWidth > vw + 1) out.push(`가로로 밀림 (화면 ${vw} · 내용 ${document.documentElement.scrollWidth})`);
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      // 화면 읽기 전용 글 (1×1로 숨김)은 일부러 잘라 둔 것
      if (r.width <= 1 || r.height <= 1) continue;
      const text = (el.innerText || '').trim();
      // 글이 칸보다 김 (잘리거나 … )
      if (text && el.children.length === 0 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2) &&
        (cs.overflow !== 'visible' || cs.textOverflow === 'ellipsis' || cs.overflowX !== 'visible'))
        out.push(`글 잘림: ${name(el)} (${el.clientWidth}×${el.clientHeight} < ${el.scrollWidth}×${el.scrollHeight})`);
      // 화면 밖으로 삐져나감 (캔버스·숨은 요소·옆으로 넘겨 보는 칸 안은 빼고)
      const scroller = (() => {
        for (let p = el.parentElement; p; p = p.parentElement) {
          const o = getComputedStyle(p).overflowX;
          if (o === 'auto' || o === 'scroll') return true;
        }
        return false;
      })();
      if (!scroller && el.tagName !== 'CANVAS' && cs.position !== 'fixed' && (r.right > vw + 1 || r.left < -1) && text)
        out.push(`화면 밖: ${name(el)} (${Math.round(r.left)}~${Math.round(r.right)} / ${vw})`);
    }
    return out;
  });

/** 단추·글 칸의 자리 (출렁임 비교용): 보이는 단추·상태 글·점수판 */
const boxes = (page) =>
  page.evaluate(() => {
    const m = {};
    for (const el of document.querySelectorAll('button, [role="status"], [aria-live], [role="radio"], [role="switch"]')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      const key = `${el.tagName}.${(el.className || '').toString().split(' ')[0]}#${[...el.parentElement.children].indexOf(el)}@${el.parentElement.className.toString().split(' ')[0]}`;
      m[key] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), t: (el.innerText || '').trim().slice(0, 24) };
    }
    return m;
  });
const shifts = (a, b) => {
  const out = [];
  for (const k of Object.keys(a)) {
    if (!b[k]) continue;
    const p = a[k];
    const q = b[k];
    // 가운데 맞춘 글이 바뀌기만 함 (같은 줄, 같은 높이): 글 칸 너비만 달라지고 다른 것은 안 움직임
    if (p.t !== q.t && Math.abs(p.y - q.y) <= 1 && Math.abs(p.h - q.h) <= 1 && Math.abs(p.x + p.w / 2 - (q.x + q.w / 2)) <= 2) continue;
    const moved = Math.abs(p.x - q.x) > 1 || Math.abs(p.y - q.y) > 1;
    const sized = Math.abs(p.w - q.w) > 1 || Math.abs(p.h - q.h) > 1;
    if (moved || sized)
      out.push(`"${p.t}"→"${q.t}" ${sized ? `크기 ${p.w}×${p.h}→${q.w}×${q.h}` : ''} ${moved ? `자리 ${p.x},${p.y}→${q.x},${q.y}` : ''}`.trim());
  }
  return out;
};

const browser = await chromium.launch();
for (const lang of LANGS)
for (const d0 of DEVICES) {
  const t = T[lang];
  const d = { ...d0, name: `${lang}-${d0.name}` };
  const ctx = await browser.newContext({ ...d0, locale: lang === 'en' ? 'en-US' : 'ko-KR', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const shot = (n) => page.screenshot({ path: `${SHOTS}/audit-${d.name}-${n}.png` });
  const step = async (where, n) => {
    for (const w of await scan(page)) report(d.name, where, w);
    await shot(n);
  };
  try {
    await page.goto(URL + '?' + Math.random());
    await page.waitForTimeout(600);
    await step('첫 화면', '0-home');

    // 야구: 홈 (먼저 던짐)
    await page.getByRole('button', { name: t.baseball, exact: true }).click();
    await page.waitForTimeout(200);
    await step('첫 화면 (야구 고름)', '1-home-baseball');
    await page.getByRole('radio', { name: t.home }).click();
    await page.getByRole('button', { name: t.cpu, exact: true }).click();
    await page.waitForTimeout(600);
    await step('선수 고르기', '2-setup');
    await page.getByRole('button', { name: t.play }).click();
    await page.waitForTimeout(1200);
    await step('투수 차례', '3-pitch');
    // 던지기 → 멈춰 던지기: 출렁임
    const throwBtn = page.locator('button', { hasText: t.pitch }).last();
    for (let k = 0; k < 3; k++) {
      await page.locator('button', { hasText: t.pitchIdle }).last().waitFor({ timeout: 15000 }).catch(() => {});
      const b0 = await boxes(page);
      await throwBtn.click();
      await page.waitForTimeout(250);
      const b1 = await boxes(page);
      for (const s of shifts(b0, b1)) report(d.name, '던지기 → 멈춰 던지기', s);
      if (k === 0) await shot('4-meter');
      await throwBtn.click();
      await page.waitForTimeout(150);
      const b2 = await boxes(page);
      for (const s of shifts(b1, b2)) report(d.name, '멈춰 던지기 → 던짐', s);
      await page.waitForTimeout(2600);
      const b3 = await boxes(page);
      for (const s of shifts(b2, b3)) report(d.name, '던진 뒤 결과까지', s);
      for (const w of await scan(page)) report(d.name, '투구 결과', w);
      if (k === 0) await shot('5-result');
    }

    // 야구: 원정 (먼저 침)
    await page.goto(URL + '?' + Math.random());
    await page.evaluate(() => localStorage.removeItem('ice-board/save/ai'));
    await page.goto(URL + '?' + Math.random());
    await page.getByRole('button', { name: t.baseball, exact: true }).click();
    await page.getByRole('radio', { name: t.away }).click();
    await page.getByRole('button', { name: t.cpu, exact: true }).click();
    await page.getByRole('button', { name: t.play }).click();
    await page.waitForTimeout(800);
    await step('타자 차례 (기다림)', '6-bat');
    for (let k = 0; k < 4; k++) {
      const b0 = await boxes(page);
      await page.waitForTimeout(1500);
      const b1 = await boxes(page);
      for (const s of shifts(b0, b1)) report(d.name, '타자: 투수가 던지는 동안', s);
      if (d0.hasTouch) await page.locator('button', { hasText: t.pull }).first().click().catch(() => {});
      else await page.keyboard.press('Space');
      await page.waitForTimeout(400);
      const b2 = await boxes(page);
      for (const s of shifts(b1, b2)) report(d.name, '타자: 휘두른 뒤', s);
      for (const w of await scan(page)) report(d.name, '타격 결과', w);
      if (k === 0) await shot('7-swing');
      await page.waitForTimeout(2500);
    }
    // 설정·규칙
    await page.getByRole('button', { name: t.settings }).click();
    await page.waitForTimeout(300);
    await step('설정', '8-settings');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: t.rules }).click();
    await page.waitForTimeout(300);
    await step('규칙', '9-rules');
    await page.keyboard.press('Escape');

    // 홈런더비: 시작 → 선수 고르기 → 스윙 몇 번 (출렁임·잘림), 하던 판이 이어서 열리지 않게 저장을 지우고
    await page.evaluate(() => localStorage.clear());
    await page.goto(URL + '?' + Math.random());
    await page.getByRole('button', { name: t.derby, exact: true }).click();
    await page.waitForTimeout(300);
    await step('첫 화면 (홈런더비 고름)', 'a-derby-home');
    await page.getByRole('button', { name: t.derbyStart }).click();
    await page.waitForTimeout(800);
    await step('홈런더비 선수 고르기', 'b-derby-setup');
    await page.getByRole('button', { name: t.play }).click();
    await page.waitForTimeout(1500);
    await step('홈런더비 타석', 'c-derby-bat');
    for (let k = 0; k < 4; k++) {
      const b0 = await boxes(page);
      await page.waitForTimeout(2200);
      if (d0.hasTouch) await page.locator('button', { hasText: t.pull }).first().click().catch(() => {});
      else await page.keyboard.press('Space');
      await page.waitForTimeout(500);
      const b1 = await boxes(page);
      for (const s of shifts(b0, b1)) report(d.name, '홈런더비: 휘두른 뒤', s);
      for (const w of await scan(page)) report(d.name, '홈런더비 결과', w);
      if (k === 1) await shot('d-derby-swing');
      await page.waitForTimeout(3000);
    }
  } catch (e) {
    report(d.name, '점검 진행', `멈춤: ${e.message.split('\n')[0]}`);
  }
  await ctx.close();
  console.log('done', d.name);
}
await browser.close();
server.close();
console.log(`\n== 찾은 것 ${found.size}개`);
for (const [k, devs] of found) console.log(`- ${k}  [${[...devs].join(', ')}]`);
