// 실제 브라우저 점검 (도커 브라우저 컨테이너에서): dist를 띄우고
// 1) 방 번호 연결 (PeerJS 공개 서버, 링크로 들어가기) + 수 주고받기
// 2) 장기: 졸을 고른 뒤 바로 앞 자리 (졸 그림이 덮는 자리)를 마우스로 눌러 둬지는지
// 3) 규칙 창
// 실행 (ice-board에서 npm run build 뒤): docker run --rm -v "$PWD:/work" ice-board-nat-host sh -c 'cp /work/nat-lab/smoke.mjs /app/ && node /app/smoke.mjs'
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

/** 야구 수 읽기 (21비트: 종류 19~20 · 투구: 코스 0~6·구종 7~12·구속 13~15·손 16·폼 17~18 · 타격: 타이밍 0~4·배트 5~11·방식 12~13·손 14) */
const mv = {
  kind: (m) => m >>> 19,
  slot: (m) => (m >>> 17) & 3,
  hand: (m) => (m >>> 16) & 1,
  type: (m) => (m >>> 7) & 63,
  aim: (m) => (m >>> 5) & 127,
  batHand: (m) => (m >>> 14) & 1,
};

const DIST = '/work/dist';
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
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
  .listen(8080);
const URL = 'http://localhost:8080/0x1ce/';
/** 첫 화면에서 게임 열기: 다른 게임 화면에 있으면 먼저 게임 목록으로 */
async function pickGame(p, name) {
  const back = p.getByRole('button', { name: /게임 목록으로|Back to games/ });
  if (await back.isVisible().catch(() => false)) await back.click();
  await p.getByRole('button', { name, exact: true }).click();
}
await mkdir('/work/nat-lab/shots', { recursive: true });
const shot = (page, name) =>
  page.screenshot({ path: `/work/nat-lab/shots/${name}.png` });
const log = (...a) => console.log('·', ...a);
/** 야구 판 시작: 내 선수 고르기 창에서 그대로 시작 */
const playBall = (page) => page.getByRole('button', { name: '이 선수로 시작' }).click({ timeout: 10000 });
const browser = await chromium.launch();
// 앱은 기기 말로 처음 언어를 고름: 이 점검은 한국어 화면 기준 (영어는 맨 끝에 따로)
{
  const np = browser.newPage.bind(browser);
  const nc = browser.newContext.bind(browser);
  browser.newPage = async (o = {}) => watch(await np({ locale: 'ko-KR', ...o }));
  browser.newContext = async (o = {}) => {
    const c = await nc({ locale: 'ko-KR', ...o });
    c.on('page', watch);
    return c;
  };
}
/** 화면에서 난 예외 (잡히지 않은 오류·React 오류): 끝에 하나라도 있으면 실패 */
const pageErrors = [];
function watch(page) {
  page.on('pageerror', (e) => pageErrors.push(`${page.url()} ${e.message}`));
  page.on('console', (m) => {
    // 일부러 막은 파일 받기 실패·네트워크 오류는 빼고 앱 오류만
    if (m.type() === 'error' && !/Failed to load resource|net::ERR|peer|ERR_FAILED|WebSocket/i.test(m.text()))
      pageErrors.push(`console: ${m.text().slice(0, 200)}`);
  });
  return page;
}
let fail = 0;
const check = (ok, what) => {
  log(ok ? 'OK  ' : 'FAIL', what);
  if (!ok) fail++;
};

try {
  // 1) 방 번호 연결
  const ctx = await browser.newContext({
    viewport: { width: 1100, height: 850 },
  });
  // 연결을 일부러 끊어 보는 시험용 (room.ts가 여기에 연결을 넣어 둠)
  await ctx.addInitScript(() => (window.__iceLinks = []));
  const a = await ctx.newPage();
  await a.goto(URL);
  // 처음 고른 게임은 야구: 오목으로 바꿔서
  await pickGame(a, '오목');
  await a
    .getByRole('button', { name: '방 만들기', exact: true })
    .click();
  await a.waitForFunction(
    () =>
      /^[A-Z0-9]{6}$/.test(
        document.querySelector('[aria-label="방 번호"]')?.textContent ?? ''
      ),
    null,
    { timeout: 20000 }
  );
  const room = (await a.locator('[aria-label="방 번호"]').textContent()).trim();
  log('room', room);
  const b = await ctx.newPage();
  const t0 = Date.now();
  await b.goto(URL + '#room=' + room);
  await a.waitForSelector('.status', { timeout: 30000 });
  await b.waitForSelector('.status', { timeout: 30000 });
  check(true, `방 번호 연결 ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  await a.waitForFunction(
    () => document.querySelector('.status')?.textContent?.startsWith('내 차례'),
    null,
    { timeout: 10000 }
  );
  await a.locator('canvas[role=grid]').focus();
  await a.keyboard.press('Enter'); // 커서 보이기
  await a.keyboard.press('Enter'); // 두기
  await b.waitForFunction(
    () => document.querySelector('.status')?.textContent?.startsWith('내 차례'),
    null,
    { timeout: 10000 }
  );
  check(true, '수 주고받기 (방장 → 상대)');
  // 연결된 길 표시: 같은 기기·같은 망이면 '같은 와이파이' + 왕복 ms
  await a.waitForFunction(() => /같은 와이파이/.test(document.querySelector('.title small')?.textContent ?? ''), null, { timeout: 8000 }).catch(() => {});
  const routeA = await a.locator('.title small').textContent();
  check(/같은 와이파이( \d+ms)?/.test(routeA), `연결된 길 표시: '${routeA}'`);
  // 채팅: 상대가 보내면 방장 채팅 창에 보임
  await b.getByRole('button', { name: /^채팅/ }).click();
  await b
    .getByRole('textbox', { name: '채팅 메시지' })
    .fill('안녕하세요 한 판 해요');
  await b.getByRole('button', { name: '보내기', exact: true }).click();
  await a.waitForFunction(
    () => document.body.textContent?.includes('안녕하세요 한 판'),
    null,
    { timeout: 5000 }
  );
  const badge = await a
    .locator('.badge')
    .textContent()
    .catch(() => '');
  await a.getByRole('button', { name: /^채팅/ }).click();
  const seen = await a.locator('[aria-label="채팅 글"]').textContent();
  check(
    seen.includes('안녕하세요 한 판 해요') && badge === '1',
    `채팅: 상대 글이 방장에게 (새 글 표시 ${badge})`
  );
  await shot(a, 'chat');
  await a.keyboard.press('Escape');
  await b.keyboard.press('Escape');
  // 1-1) 대전 중 끊김 → 저절로 다시 이음 (상대가 같은 방 번호로 다시 두드림), 이어진 뒤 판 그대로 계속
  const statusOf = (p) => p.locator('.status').textContent();
  await b.evaluate(() => window.__iceLinks.at(-1).conn.close());
  await a
    .waitForFunction(
      () =>
        document
          .querySelector('.status')
          ?.textContent?.includes('다시 연결하는 중'),
      null,
      { timeout: 8000 }
    )
    .catch(() => {});
  const mid = await statusOf(a);
  const t1 = Date.now();
  await b
    .waitForFunction(
      () =>
        document.querySelector('.status')?.textContent?.startsWith('내 차례'),
      null,
      { timeout: 30000 }
    )
    .catch(() => {});
  const back = await statusOf(b);
  check(
    mid.includes('다시 연결하는 중') && back.startsWith('내 차례'),
    `끊김 → 저절로 다시 이음 ${((Date.now() - t1) / 1000).toFixed(1)}초 (방장: '${mid}' → 상대: '${back}')`
  );
  await b.locator('canvas[role=grid]').focus();
  await b.keyboard.press('Enter');
  await b.keyboard.press('ArrowRight');
  await b.keyboard.press('Enter');
  const movedBack = await a
    .waitForFunction(
      () =>
        document.querySelector('.status')?.textContent?.startsWith('내 차례'),
      null,
      { timeout: 10000 }
    )
    .then(
      () => true,
      () => false
    );
  check(movedBack, '다시 이은 뒤 수 주고받기 (상대 → 방장)');
  // 1-1b) 끊겼는데 방장이 잠깐 서버에서도 떨어져 있음 → 상대는 간격을 두고 다시 두드리다가 (쉬지 않고 두드리지 않음), 방장이 돌아오면 이어짐
  // (방장의 저절로 다시 붙기를 잠깐 막아 오래 떨어진 것처럼)
  await a.evaluate(() => {
    const p = window.__iceLinks.at(-1).peer;
    window.__rec = p.reconnect.bind(p);
    p.reconnect = () => {};
    p.disconnect();
  });
  await b.evaluate(() => {
    const l = window.__iceLinks.at(-1);
    l.__dials = 0;
    const dial = l.dial.bind(l);
    l.dial = () => (l.__dials++, dial());
    l.conn.close();
  });
  await b.waitForTimeout(6000);
  const dials = await b.evaluate(() => window.__iceLinks.at(-1).__dials);
  await a.evaluate(() => {
    const p = window.__iceLinks.at(-1).peer;
    p.reconnect = window.__rec;
    p.reconnect();
  });
  const t3 = Date.now();
  const back2 = await b.waitForFunction(() => !document.querySelector('.status')?.textContent?.includes('다시 연결하는 중'), null, { timeout: 30000 }).then(() => true, () => false);
  check(dials <= 5 && back2, `방장이 서버에서 잠깐 떨어진 동안 다시 두드림 ${dials}번 (6초), 돌아오자 ${((Date.now() - t3) / 1000).toFixed(1)}초 만에 이어짐`);
  // 1-2) 일부러 나가면 작별: 상대는 3분 기다리지 않고 바로 끊김
  await b.getByRole('button', { name: '나가기', exact: true }).click();
  await b
    .locator('[role=alertdialog]')
    .getByRole('button', { name: '나가기', exact: true })
    .click();
  const t2 = Date.now();
  const gone = await a
    .waitForFunction(
      () =>
        document.querySelector('.status')?.textContent === '연결이 끊겼어요',
      null,
      { timeout: 8000 }
    )
    .then(
      () => true,
      () => false
    );
  check(
    gone,
    `상대가 나가면 바로 '연결이 끊겼어요' (${((Date.now() - t2) / 1000).toFixed(1)}초)`
  );
  await ctx.close();

  // 2) 장기: 졸을 마우스로 고르고 바로 앞 자리를 누름 (3D, 졸 그림이 그 자리를 덮음)
  const c = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  await c.goto(URL);
  await pickGame(c, '장기');
  await c
    .getByRole('button', { name: '한 기기에서 둘이 시작', exact: true })
    .click();
  await c.getByRole('button', { name: '마상마상', exact: true }).click();
  await c.getByRole('button', { name: '마상마상', exact: true }).click();
  await c.waitForTimeout(500);
  // 교차점 화면 자리: 캔버스를 키보드 커서로 옮겨 커서가 그려진 곳을 찾는 대신, 판 그림의 줄 간격으로 계산
  // (3D 원근이라 정확한 자리는 앱 안 계산과 같아야 함 → 키보드로 고른 뒤 그 칸을 마우스로 누르는 방식)
  const canvas = c.locator('canvas[role=grid]');
  await canvas.focus();
  const grab = () =>
    c.evaluate(() => {
      const cv = document.querySelector('canvas[role=grid]');
      return Array.from(
        cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
      );
    });
  // 커서 (8,4) 궁에서 위로 둘 → (6,4) 졸
  await c.keyboard.press('ArrowUp');
  await c.keyboard.press('ArrowUp');
  await c.waitForTimeout(200);
  const before = await grab();
  await c.keyboard.press('Enter');
  await c.waitForTimeout(300);
  const after = await grab();
  // 고른 뒤 새로 생긴 갈 곳 점 (짙은 파랑) 중 가장 위 무리 = 바로 앞 (5,4)
  const spot = await c.evaluate(
    ([before, after]) => {
      const cv = document.querySelector('canvas[role=grid]');
      const { width: w, height: h } = cv;
      const pts = [];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const changed =
            Math.abs(after[i] - before[i]) +
              Math.abs(after[i + 2] - before[i + 2]) >
            60;
          const dark =
            after[i] < 100 &&
            after[i + 2] > 120 &&
            after[i + 2] - after[i] > 60;
          if (changed && dark) pts.push([x, y]);
        }
      if (!pts.length) return null;
      const top = Math.min(...pts.map((p) => p[1]));
      const near = pts.filter((p) => p[1] <= top + 4);
      const mx = near.reduce((a, p) => a + p[0], 0) / near.length;
      const my = near.reduce((a, p) => a + p[1], 0) / near.length;
      const rect = cv.getBoundingClientRect();
      return {
        x: rect.left + ((mx + 0.5) / w) * rect.width,
        y: rect.top + ((my + 0.5) / h) * rect.height,
        n: near.length,
      };
    },
    [before, after]
  );
  log('target spot', JSON.stringify(spot));
  if (!spot) check(false, '장기 갈 곳 점을 찾지 못함');
  else {
    await c.mouse.click(spot.x, spot.y);
    await c.waitForTimeout(400);
    const status = await c.locator('.status').textContent();
    check(
      status.includes('한 차례'),
      `장기: 졸을 고르고 바로 앞 자리를 눌러 둠 (상태: ${status})`
    );
  }
  // 2-1) 끌어 옮기기: 한 졸 (3,4)을 골라 점 자리를 찾은 뒤 (옆 두 점의 가운데 = 졸, 아래 점 = 앞), 고르기를 풀고 마우스로 끌어다 놓음
  // 초점을 다시 받으면 커서는 초 궁 (8,4)에서: 위로 다섯 → (3,4) 한 졸
  await c.evaluate(() => document.activeElement?.blur());
  await canvas.focus();
  await c.keyboard.press('Escape');
  for (let k = 0; k < 5; k++) await c.keyboard.press('ArrowUp');
  await c.waitForTimeout(200);
  const b2 = await grab();
  await c.keyboard.press('Enter');
  await c.waitForTimeout(300);
  const a2 = await grab();
  await shot(c, 'janggi-sel');
  await c.keyboard.press('Escape');
  const spots = await c.evaluate(
    ([before, after]) => {
      const cv = document.querySelector('canvas[role=grid]');
      const { width: w, height: h } = cv;
      const pts = [];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const changed =
            Math.abs(after[i] - before[i]) +
              Math.abs(after[i + 2] - before[i + 2]) >
            60;
          const dark =
            after[i] < 100 &&
            after[i + 2] > 120 &&
            after[i + 2] - after[i] > 60;
          if (changed && dark) pts.push([x, y]);
        }
      if (!pts.length) return null;
      const r = cv.getBoundingClientRect();
      const screen = (ps) => ({
        x:
          r.left +
          ((ps.reduce((a, p) => a + p[0], 0) / ps.length + 0.5) / w) * r.width,
        y:
          r.top +
          ((ps.reduce((a, p) => a + p[1], 0) / ps.length + 0.5) / h) * r.height,
      });
      // 아래 점 = 앞 (4,4), 그와 x가 떨어진 점들 = 옆 (3,3)·(3,5) → 그 가운데가 졸 자리 (고른 졸의 빛은 x가 앞 점과 같아 빠짐)
      const bottom = Math.max(...pts.map((p) => p[1]));
      const ahead = pts.filter((p) => p[1] >= bottom - 4);
      const ax = ahead.reduce((a, p) => a + p[0], 0) / ahead.length;
      const side = pts.filter(
        (p) => p[1] < bottom - 8 && Math.abs(p[0] - ax) > 6
      );
      return { from: screen(side), to: screen(ahead) };
    },
    [b2, a2]
  );
  log('drag', JSON.stringify(spots));
  if (!spots) check(false, '장기 끌기: 점을 찾지 못함');
  else {
    await c.mouse.move(spots.from.x, spots.from.y);
    await c.mouse.down();
    for (let k = 1; k <= 8; k++)
      await c.mouse.move(
        spots.from.x + ((spots.to.x - spots.from.x) * k) / 8,
        spots.from.y + ((spots.to.y - spots.from.y) * k) / 8
      );
    await shot(c, 'janggi-drag');
    await c.mouse.up();
    await c.waitForTimeout(400);
    const status = await c.locator('.status').textContent();
    check(
      status.includes('초 차례'),
      `장기: 졸을 끌어다 놓아 둠 (상태: ${status})`
    );
  }
  await shot(c, 'janggi');

  // 2-2) 체스 3D 끌어 놓기: 마우스는 커서가 가리키는 칸에, 손가락은 기물 발밑 (손가락 위) 칸에 놓임
  const ch = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  await ch.goto(URL);
  await pickGame(ch, '체스');
  await ch.getByRole('button', { name: '한 기기에서 둘이 시작', exact: true }).click();
  await ch.waitForTimeout(500);
  const ccv = ch.locator('canvas[role=grid]');
  const grabC = () => ch.evaluate(() => { const cv = document.querySelector('canvas[role=grid]'); return Array.from(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data); });
  /** 키보드로 기물을 골라 생긴 갈 칸 점 무리 (위→아래 차례, 화면 자리) */
  const dotGroups = async (keys) => {
    await ch.evaluate(() => document.activeElement?.blur());
    await ccv.focus();
    await ch.keyboard.press('Escape');
    for (const k of keys) await ch.keyboard.press(k);
    await ch.waitForTimeout(150);
    const before = await grabC();
    await ch.keyboard.press('Enter');
    await ch.waitForTimeout(300);
    const after = await grabC();
    await ch.keyboard.press('Escape');
    await ch.evaluate(() => document.activeElement?.blur());
    return ch.evaluate(([before, after]) => {
      const cv = document.querySelector('canvas[role=grid]');
      const { width: w, height: h } = cv;
      const pts = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const changed = Math.abs(after[i] - before[i]) + Math.abs(after[i + 2] - before[i + 2]) > 50;
        const dark = after[i] < 100 && after[i + 2] > 110 && after[i + 2] - after[i] > 50;
        if (changed && dark) pts.push([x, y]);
      }
      const groups = [];
      for (const p of pts.sort((a, b) => a[1] - b[1])) {
        const g = groups.find((g) => Math.abs(g.y - p[1]) <= 3 && Math.abs(g.x - p[0]) <= 8);
        if (g) { g.n++; g.sx += p[0]; g.sy += p[1]; g.x = g.sx / g.n; g.y = g.sy / g.n; }
        else groups.push({ x: p[0], y: p[1], sx: p[0], sy: p[1], n: 1 });
      }
      const r = cv.getBoundingClientRect();
      // 키보드 커서 (노란 테두리) = 고른 기물 칸
      let x0 = w, x1 = 0, y0 = h, y1 = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (after[i] > 240 && after[i + 1] > 210 && after[i + 1] < 240 && after[i + 2] < 150) {
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
      }
      const toScreen = (x, y) => ({ x: r.left + (x + 0.5) * (r.width / w), y: r.top + (y + 0.5) * (r.height / h) });
      return {
        k: r.width / w,
        list: groups.filter((g) => g.n >= 3).map((g) => toScreen(g.x, g.y)),
        cell: x1 > x0 ? toScreen((x0 + x1) / 2, y0 + (y1 - y0) * 0.62) : null,
      };
    }, [before, after]);
  };
  // 백 e2 (커서 처음 자리): 점 e3 (아래)·e4 (위) → e2 자리 ≈ e3 + (e3 − e4)
  const w1 = await dotGroups(['Enter']);
  // 고른 폰이 들썩이며 바로 앞 점 (e3)을 가릴 수 있어, 폰 칸은 커서 테두리로, 갈 곳은 가장 먼 점 (e4)
  if (!w1.list.length || !w1.cell) check(false, `체스 3D: 갈 칸 점을 못 찾음 (${w1.list.length})`);
  else {
    const e4 = w1.list[0];
    const e2 = w1.cell;
    // 앞줄 킹이 폰 발밑을 가리니 사람처럼 폰 머리를 쥠 (발밑보다 위), 쥔 만큼 위를 가리켜 놓음
    const head = (e2.y - e4.y) * 0.45;
    await ch.mouse.move(e2.x, e2.y - head);
    await ch.mouse.down();
    await ch.waitForTimeout(100);
    await shot(ch, 'chess-drag-down');
    for (let k = 1; k <= 8; k++) await ch.mouse.move(e2.x + ((e4.x - e2.x) * k) / 8, e2.y - head + ((e4.y - e2.y) * k) / 8);
    await shot(ch, 'chess-drag-mouse');
    await ch.mouse.up();
    await ch.waitForTimeout(400);
    const moved = await ch.evaluate(() => document.querySelector('canvas[role=grid]').getAttribute('aria-label'));
    const st = await ch.locator('.status').textContent();
    check(st.includes('흑 차례'), `체스 3D: 마우스로 e2 폰 머리를 쥐고 끌어, 폰 발밑이 닿은 e4에 둠 (상태: ${st})`);
    void moved;
  }
  // 흑 e7: 커서를 위로 다섯 → 점 e6 (위)·e5 (아래), 손가락으로 끌어 기물 발밑이 e5에 닿게 (손가락은 그보다 아래)
  const b1 = await dotGroups(['Enter', ...Array(5).fill('ArrowUp')]);
  if (!b1.list.length || !b1.cell) check(false, `체스 3D 손가락: 갈 칸 점을 못 찾음 (${b1.list.length})`);
  else {
    // 흑 폰 칸은 커서 테두리, 갈 곳은 가장 아래 점 (e5)
    const e5 = b1.list.at(-1);
    const e7 = b1.cell;
    const touch = async (type, x, y) =>
      ch.evaluate(([type, x, y]) => {
        const cv = document.querySelector('canvas[role=grid]');
        cv.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0 }));
      }, [type, x, y]);
    const bhead = (e5.y - e7.y) * 0.25;
    await touch('pointerdown', e7.x, e7.y - bhead);
    // 손가락을 e5보다 아래로 (기물은 손가락 위에 그려져 발밑이 e5 근처): 발밑 칸이 e5일 때 놓음
    let ok = false;
    for (const extra of [0, 4, 8, 12, 16, 20, 25, 30, 35, 40, 46, 52]) {
      await touch('pointermove', e5.x, e5.y - bhead + extra);
      await ch.waitForTimeout(60);
      // 놓일 칸 강조 (노랑)가 e5 점 자리에 있으면
      const hl = await ch.evaluate(([x, y]) => {
        const cv = document.querySelector('canvas[role=grid]');
        const r = cv.getBoundingClientRect();
        const px = cv.getContext('2d').getImageData(Math.round(((x - r.left) / r.width) * cv.width) + 3, Math.round(((y - r.top) / r.height) * cv.height), 1, 1).data;
        return px[0] > 200 && px[1] > 180 && px[2] < 170;
      }, [e5.x, e5.y]);
      if (hl) { ok = true; break; }
    }
    await shot(ch, 'chess-drag-touch');
    await touch('pointerup', e5.x, e5.y - bhead + 52);
    await ch.waitForTimeout(400);
    const st = await ch.locator('.status').textContent();
    check(ok && st.includes('백 차례'), `체스 3D: 손가락으로 끌면 발밑 칸 (노란 표시) e5에 놓임 (상태: ${st})`);
  }


  // 3) 규칙 창
  await c.getByRole('button', { name: '규칙', exact: true }).click();
  const rules = await c.locator('[role=dialog]').textContent();
  check(rules.includes('기물 하나를 넘어서'), '규칙 창 (장기)');
  await shot(c, 'rules');

  // 4) 원카드: 컴퓨터와 몇 수 (낼 수 있는 카드를 내거나 받기)
  const d = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  await d.goto(URL);
  await pickGame(d, '원카드');
  await d.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
  await d.waitForSelector('[aria-label="내 패"] button', { timeout: 10000 });
  let plays = 0;
  for (let k = 0; k < 12; k++) {
    await d
      .waitForFunction(
        () =>
          document
            .querySelector('.status')
            ?.textContent?.startsWith('내 차례') ||
          document.querySelector('[role=dialog]'),
        null,
        { timeout: 15000 }
      )
      .catch(() => null);
    if (await d.locator('[role=dialog]').count()) break;
    const ok = d.locator('[aria-label="내 패"] button[data-ok="true"]');
    if (await ok.count()) {
      await ok.first().click();
      // 7이면 무늬 고르기
      if (await d.locator('[aria-label="바꿀 무늬"]').count())
        await d.locator('[aria-label="바꿀 무늬"] button').first().click();
      plays++;
    } else await d.getByRole('button', { name: /카드 받기|장 받기/ }).click();
    await d.waitForTimeout(500);
  }
  check(plays > 0, `원카드: 컴퓨터와 ${plays}장 냄`);
  // 컴퓨터와도 채팅 창 (화면을 온라인과 같게): 판이 끝나 결과 창이 떠 있으면 먼저 닫음
  // 결과 창이 떠 있으면 X로 닫음
  const resultX = d.locator('[aria-modal="true"] button[aria-label="닫기"]');
  if (await resultX.count()) await resultX.click();
  await d.getByRole('button', { name: /^채팅/ }).click();
  await d.getByRole('textbox', { name: '채팅 메시지' }).fill('좋은 판!');
  await d.getByRole('button', { name: '보내기', exact: true }).click();
  check(
    (await d.locator('[aria-label="채팅 글"]').textContent()).includes(
      '좋은 판!'
    ),
    '컴퓨터와도 채팅 (보낸 글이 보임)'
  );
  await shot(d, 'onecard');

  // 5) 원카드 온라인 (방 번호)
  const ctx2 = await browser.newContext({
    viewport: { width: 1000, height: 850 },
  });
  const h = await ctx2.newPage();
  await h.goto(URL);
  await pickGame(h, '원카드');
  await h
    .getByRole('button', { name: '방 만들기', exact: true })
    .click();
  await h.waitForFunction(
    () =>
      /^[A-Z0-9]{6}$/.test(
        document.querySelector('[aria-label="방 번호"]')?.textContent ?? ''
      ),
    null,
    { timeout: 20000 }
  );
  const room2 = (
    await h.locator('[aria-label="방 번호"]').textContent()
  ).trim();
  const gpage = await ctx2.newPage();
  await gpage.goto(URL + '#room=' + room2);
  await h.waitForSelector('[aria-label="내 패"] button', { timeout: 30000 });
  await gpage.waitForSelector('[aria-label="내 패"] button', {
    timeout: 30000,
  });
  const n1 = await h.locator('[aria-label="내 패"] button').count();
  const n2 = await gpage.locator('[aria-label="내 패"] button').count();
  const opp = await gpage.locator('.opp small').textContent();
  check(
    n1 === 7 && n2 === 7,
    `원카드 온라인: 양쪽 7장씩 (${n1}·${n2}), 상대 표시 '${opp}'`
  );
  // 서로 다른 패인지 (같은 판을 나눠 가짐)
  const handOf = (p) =>
    p
      .locator('[aria-label="내 패"] button')
      .evaluateAll((bs) =>
        bs.map((b) => b.getAttribute('aria-label')).join(',')
      );
  check(
    (await handOf(h)) !== (await handOf(gpage)),
    '원카드 온라인: 두 패가 다름'
  );
  await shot(gpage, 'onecard-online');
  // 같은 방에서 게임 바꾸기: 상대가 [게임 바꾸기] → 오목 → (진행 중이라 한 번 더 묻고) 청함 → 방장이 받으면 둘 다 오목 새 판
  await gpage.getByRole('button', { name: '다른 게임', exact: true }).click();
  await gpage.getByRole('dialog', { name: '게임 바꾸기' }).getByRole('button', { name: '오목' }).click();
  await gpage.getByRole('button', { name: '바꾸자고 하기', exact: true }).click();
  const req = h.getByRole('alertdialog', { name: /바꾸자고 해요/ });
  await req.waitFor({ timeout: 10000 });
  const reqText = await req.textContent();
  await req.getByRole('button', { name: '받기', exact: true }).click();
  const titleOf = (p) => p.locator('main .title b').first().textContent();
  await h.waitForFunction(() => document.querySelector('main .title b')?.textContent === '오목', null, { timeout: 10000 });
  await gpage.waitForFunction(() => document.querySelector('main .title b')?.textContent === '오목', null, { timeout: 10000 });
  await shot(gpage, 'switch-omok');
  check(
    /오목/.test(reqText) && (await titleOf(h)) === '오목' && (await titleOf(gpage)) === '오목',
    `같은 방에서 게임 바꾸기: 원카드 → 오목 (요청: '${reqText.trim().slice(0, 30)}…', 둘 다 오목)`
  );
  await ctx2.close();

  // 6) 새 첫 화면·설정·규칙 (말 그림) 화면
  const e = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  await e.goto(URL);
  await e.waitForTimeout(600);
  await shot(e, 'home');
  await e.getByRole('button', { name: '설정', exact: true }).click();
  check(
    await e.locator('[aria-label="설정"]').isVisible(),
    '설정 창 (첫 화면)'
  );
  await shot(e, 'settings');
  // 야구 투구 궤적 스위치: 기본 켜짐, 누르면 꺼지고 저장됨 (다시 켜 둠)
  {
    const sw = e.getByRole('switch', { name: /야구 투구 궤적/ });
    const on0 = await sw.getAttribute('aria-checked');
    await sw.click();
    const on1 = await sw.getAttribute('aria-checked');
    const saved = await e.evaluate(() => localStorage.getItem('ice-board/pitch-tracer'));
    await sw.click();
    check(on0 === 'true' && on1 === 'false' && saved === 'false', `설정: 야구 투구 궤적 켜고 끄기 (${on0} → ${on1}, 저장 ${saved})`);
  }
  // 버그 제보: 설정의 단추를 누르면 GitHub 이슈 양식을 새 창으로 엶 (점검 컨테이너는 바깥 인터넷이 없어 window.open으로 연 주소만 확인)
  {
    await e.evaluate(() => {
      window.__opened = [];
      window.open = (u) => (window.__opened.push(String(u)), null);
    });
    await e.getByRole('button', { name: 'GitHub에 알리기' }).click();
    const url = (await e.evaluate(() => window.__opened[0])) ?? '';
    check(url.includes('github.com/ParkJeongKyun/ICE-BOARD/issues/new') && url.includes('template=bug_report.yml') && url.includes('environment='), `설정: 버그 제보가 GitHub 이슈 양식을 엶 (${url.slice(0, 80)})`);
  }
  await e.keyboard.press('Escape');
  await pickGame(e, '체스');
  await e.getByRole('button', { name: '규칙', exact: true }).click();
  check(
    (await e.locator('[role=dialog] img').count()) >= 12,
    '체스 규칙에 말 그림'
  );
  await shot(e, 'rules-chess');
  await e.keyboard.press('Escape');
  await pickGame(e, '장기');
  await e.getByRole('button', { name: '규칙', exact: true }).click();
  await e.waitForTimeout(400);
  check(
    (await e.locator('[role=dialog] img').count()) >= 14,
    '장기 규칙에 말 그림'
  );
  await shot(e, 'rules-janggi');
  await e.keyboard.press('Escape');
  const ph = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  await ph.goto(URL);
  await ph.waitForTimeout(500);
  await shot(ph, 'home-phone');
  await pickGame(ph, '원카드');
  await ph.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
  await ph.waitForSelector('[aria-label="내 패"] button', { timeout: 10000 });
  await ph.waitForTimeout(800);
  await shot(ph, 'onecard-phone');
  // 대전 화면의 설정 (진동)
  await ph.getByRole('button', { name: '설정', exact: true }).click();
  check(
    await ph.locator('[aria-label="설정"]').isVisible(),
    '설정 창 (대전 중)'
  );

  // 7) 오셀로: 컴퓨터와 마우스로 몇 수 (둘 수 있는 칸 = 화면의 점은 캔버스라, 키보드 커서로 둘 수 있는 칸을 찾아 둠)
  const o = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  await o.goto(URL);
  await pickGame(o, '오셀로');
  // 내 쪽 고르기: 백 (나중) → 컴퓨터 (흑)가 먼저 둠
  await o.getByRole('radio', { name: '백(나중)', exact: true }).click();
  await o.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
  await o.waitForTimeout(1500);
  const sideLabel = await o.locator('text=나(백)').count();
  check(sideLabel === 1, '쪽 고르기: 오셀로 백으로 시작 (컴퓨터가 흑)');
  await o.waitForSelector('canvas[role=grid]');
  const oc = o.locator('canvas[role=grid]');
  let placedO = 0;
  for (let turn = 0; turn < 4; turn++) {
    await o.waitForFunction(
      () =>
        document.querySelector('.status')?.textContent?.startsWith('내 차례'),
      null,
      { timeout: 15000 }
    );
    const before = await o.evaluate(
      () => document.querySelector('.status')?.textContent
    );
    // 커서를 판 전체로 옮기며 Enter (둘 수 없는 칸이면 아무 일 없음)
    await oc.focus();
    await o.keyboard.press('Enter');
    let done = false;
    for (let r = 0; r < 8 && !done; r++)
      for (let c = 0; c < 8 && !done; c++) {
        await o.evaluate(() =>
          document.querySelector('canvas[role=grid]').blur()
        );
        await oc.focus();
        await o.keyboard.press('Enter'); // 커서 (3,3)
        for (let k = 0; k < 3; k++) await o.keyboard.press('ArrowUp');
        for (let k = 0; k < 3; k++) await o.keyboard.press('ArrowLeft');
        for (let k = 0; k < r; k++) await o.keyboard.press('ArrowDown');
        for (let k = 0; k < c; k++) await o.keyboard.press('ArrowRight');
        await o.keyboard.press('Enter');
        await o.waitForTimeout(60);
        const now = await o.evaluate(
          () => document.querySelector('.status')?.textContent
        );
        if (now !== before) done = true;
      }
    if (done) placedO++;
  }
  check(placedO >= 3, `오셀로: 컴퓨터와 ${placedO}수 둠`);
  await o.waitForTimeout(700);
  await shot(o, 'othello');

  // 8) 배틀십: 배치 확정 → 상대 바다 몇 칸 쏘기
  const bs = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  await bs.goto(URL);
  await pickGame(bs, '배틀십');
  check(
    (await bs
      .getByRole('button', { name: '한 기기에서 둘이 시작', exact: true })
      .count()) === 0,
    '배틀십엔 한 화면 둘이 없음'
  );
  await bs.getByRole('radio', { name: '먼저', exact: true }).click();
  await bs.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
  await bs.getByRole('button', { name: '다시 놓기', exact: true }).click();
  await shot(bs, 'battle-place');
  await bs.getByRole('button', { name: '이대로 확정', exact: true }).click();
  let shotsB = 0;
  const sea = bs.locator('canvas[aria-label^="상대 바다"]');
  for (let k = 0; k < 8; k++) {
    await bs.waitForFunction(
      () =>
        document.querySelector('.status')?.textContent?.startsWith('내 차례'),
      null,
      { timeout: 15000 }
    );
    await sea.focus();
    await bs.keyboard.press('Enter'); // 커서 (4,4)
    // 칸마다 다른 곳: 위로 4, 왼쪽 4 뒤 k칸 오른쪽·k칸 아래
    for (let j = 0; j < 4; j++) await bs.keyboard.press('ArrowUp');
    for (let j = 0; j < 4; j++) await bs.keyboard.press('ArrowLeft');
    for (let j = 0; j < k; j++) await bs.keyboard.press('ArrowRight');
    for (let j = 0; j < k; j++) await bs.keyboard.press('ArrowDown');
    await bs.keyboard.press('Enter');
    await bs.waitForFunction(
      () =>
        !document.querySelector('.status')?.textContent?.startsWith('내 차례'),
      null,
      { timeout: 5000 }
    );
    shotsB++;
    await bs.evaluate(() => document.activeElement?.blur());
  }
  check(shotsB === 8, `배틀십: 8발 쏨 (컴퓨터도 차례마다 쏨)`);
  await bs.waitForTimeout(900);
  await shot(bs, 'battle');
  const bp = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  await bp.goto(URL);
  await bp.waitForTimeout(400);
  await shot(bp, 'home-phone');

  // 8) 야구: 컴퓨터와 (홈 = 먼저 던짐) 공 셋 던지기 → 원정 (먼저 침)으로 바꿔 공 하나 치기
  const bb = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  await bb.goto(URL);
  await pickGame(bb, '야구');
  // 한 화면 둘이가 안 되는 게임은 단추가 아예 없음 (비활성 대신 숨김)
  check((await bb.getByRole('button', { name: /한 기기에서 둘이 시작/ }).count()) === 0, '야구엔 한 화면 둘이 없음');
  await bb.getByRole('radio', { name: '홈(먼저 던짐)' }).click();
  await bb.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
  // 판 시작: 내 선수 고르기 (좌투·사이드암, 구종 커브 → 체인지업: 직구·슬라이더·체인지업, 3번 키가 체인지업), 고르는 동안 컴퓨터도 기다림
  const pick = bb.getByRole('dialog', { name: '내 선수 고르기' });
  await pick.waitFor({ timeout: 10000 });
  await pick.getByRole('radio', { name: '좌투', exact: true }).click();
  await pick.getByRole('radio', { name: '사이드암', exact: true }).click();
  await pick.getByRole('button', { name: '커브 빼기', exact: true }).click();
  const halfPick = await pick.getByRole('button', { name: '구종을 1가지 더 골라 주세요' }).isDisabled();
  await pick.getByRole('button', { name: '체인지업 고르기', exact: true }).click();
  await pick.getByRole('button', { name: '이 선수로 시작' }).click();
  check(halfPick && (await pick.count()) === 0, '야구 시작: 내 선수 고르기 (구종을 다 골라야 시작)');
  // 투수인 나에게 컴퓨터 타자의 타석 (우타·좌타)이 던지기 전부터 보임
  const cpuTag = await bb.getByText(/^타자 (우타|좌타)$/).textContent({ timeout: 5000 }).catch(() => '');
  // 투수: 키보드로 구종 (1·2·3)·코스 (방향키)·던지기 (Space)
  let thrown = 0;
  /** 연속 투구 막기에서 더 던진 공 */
  let extra = 0;
  let maxBanners = 0;
  const keys = [['1'], ['2', 'ArrowDown', 'ArrowRight'], ['3', 'ArrowUp', 'ArrowUp']];
  for (let k = 0; k < 3; k++) {
    const ok = await bb.getByRole('button', { name: '던지기', exact: true }).waitFor({ timeout: 10000 }).then(() => true, () => false);
    if (!ok) break;
    for (const key of keys[k]) await bb.keyboard.press(key);
    const picked = await bb.getByRole('radio', { checked: true }).textContent();
    // 던지기 → 타이밍 막대 → 한 번 더 눌러 멈춤
    await bb.keyboard.press('Space');
    await bb.waitForTimeout(550);
    await bb.keyboard.press('Space');
    thrown++;
    log('pitch', picked);
    // 컴퓨터 타격 + 다시 보기: 그동안 결과 큰 글이 한 번에 하나만 (예전엔 겹겹이 쌓임)
    for (let w = 0; w < 7; w++) {
      await bb.waitForTimeout(400);
      maxBanners = Math.max(maxBanners, await bb.locator('.frame [role=status]').count());
    }
  }
  // 연속 투구 막기: 승부가 끝난 바로 뒤 (컴퓨터가 막 침)엔 Space를 눌러도 안 던져짐 (결과를 볼 틈), 쉼이 끝나면 다시 던져짐
  {
    const len = () => bb.evaluate(() => JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves?.length ?? 0);
    const throwKeys = async () => {
      await bb.keyboard.press('Space');
      await bb.waitForTimeout(500);
      await bb.keyboard.press('Space');
      await bb.waitForTimeout(200);
    };
    // 앞 공들로 공수가 바뀌었으면 (3아웃) 이번엔 투수가 아님: 건너뜀
    const canPitch = await bb.getByRole('button', { name: '던지기', exact: true }).waitFor({ timeout: 10000 }).then(() => true, () => false);
    if (!canPitch) log('연속 투구 막기: 공수가 바뀌어 건너뜀');
    else {
    const n0 = await len();
    await throwKeys();
    extra++;
    // 컴퓨터가 친 바로 그때
    await bb.waitForFunction((n) => (JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves?.length ?? 0) === n + 2, n0, { timeout: 10000, polling: 30 }).catch(() => {});
    const n1 = await len();
    const resting = await bb.getByText(/다음 공 준비 중|공수 교대 중/).count();
    await throwKeys();
    const n2 = await len();
    const again = await bb.getByRole('button', { name: '던지기', exact: true }).waitFor({ timeout: 10000 }).then(() => true, () => false);
    if (again) {
      // 높이 뜬 타구는 떨어질 때까지 (최대 5초) 쉼: 쉼 표시가 사라질 때까지 기다림
      await bb.waitForFunction(() => !/다음 공 준비 중|공수 교대 중/.test(document.body.innerText), null, { timeout: 8000, polling: 100 }).catch(() => {});
      await throwKeys();
      const n3 = await len();
      if (n3 > n1) extra++;
      check(n1 === n0 + 2 && resting > 0 && n2 === n1 && n3 > n1,
        `야구: 승부 바로 뒤엔 못 던짐 (기록 ${n0} → 친 뒤 ${n1} → 바로 눌러도 ${n2}, 쉼 표시 ${resting}) · 쉼이 끝나면 던짐 (${n3})`);
    } else
      check(n1 === n0 + 2 && resting > 0 && n2 === n1,
        `야구: 승부 바로 뒤엔 못 던짐 (기록 ${n0} → 친 뒤 ${n1} → 바로 눌러도 ${n2}, 쉼 표시 ${resting}) · 그 뒤 공수 교대`);
    await bb.waitForTimeout(3000);
    }
  }
  // 기록은 페이지에서 꺼내고, 읽기는 여기서 (mv는 페이지 안에 없음)
  // 내가 던진 공과 그 승부까지만 (그 뒤 3아웃으로 공수가 바뀌면 컴퓨터가 던진 공이 이어짐)
  const saved = (await bb.evaluate(() => JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves ?? [])).slice(0, (thrown + extra) * 2);
  const mine = saved.filter((m, i) => i % 2 === 0 && mv.kind(m) === 1).map((m) => [mv.slot(m), mv.hand(m), mv.type(m)]);
  // 컴퓨터가 친 손 = 처음에 보인 타석
  const cpuSwings = saved.filter((m, i) => i % 2 === 1 && mv.kind(m) === 2).map((m) => mv.batHand(m));
  const tagHand = /좌타/.test(cpuTag ?? '') ? 1 : 0;
  check(/타자 (우타|좌타)/.test(cpuTag ?? '') && cpuSwings.every((h) => h === tagHand),
    `야구: 컴퓨터 타자의 타석이 던지기 전부터 보임 ('${cpuTag}'), 실제로 친 손도 같음 ${JSON.stringify(cpuSwings)}`);
  check(mine.length >= 3 && mine.every(([s, h]) => s === 2 && h === 1) && mine.some(([, , t]) => t === 3) && mine.every(([, , t]) => t !== 1),
    `야구 내 선수: 좌투 사이드암으로 던지고 고른 구종만 (폼·손·구종 ${JSON.stringify(mine)})`);
  const count = await bb.locator('[aria-label="점수판"]').textContent();
  check(thrown === 3 && maxBanners <= 1, `야구: 투수로 키보드로 공 ${thrown}개 던짐 (점수판: ${count}), 결과 글은 한 번에 ${maxBanners}개`);
  await shot(bb, 'baseball-pitch');
  // 타자: 컴퓨터가 잇달아 던지는지 (두 번째 공에서 멈추던 버그), 키보드로 높이 맞추고 Space로 침
  await bb.evaluate(() => localStorage.clear());
  await bb.goto(URL + '?' + Math.random());
  await pickGame(bb, '야구');
  await bb.getByRole('radio', { name: '원정(먼저 침)' }).click();
  await bb.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
  await playBall(bb);
  const movesNow = () => bb.evaluate(() => JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves?.length ?? 0);
  let swung = 0;
  for (let k = 0; k < 4; k++) {
    // 컴퓨터가 던지면 (기록 홀수, 2~5초 생각) 와인드업 1초 + 날아옴 0.47~0.69초쯤에 Space
    await bb.waitForFunction(() => (JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves?.length ?? 0) % 2 === 1, null, { timeout: 12000 }).catch(() => {});
    await bb.keyboard.press(k % 2 ? 'ArrowUp' : 'ArrowDown');
    await bb.waitForTimeout(1520);
    if (k === 0) await shot(bb, 'baseball-bat');
    await bb.keyboard.press('Space');
    swung++;
    await bb.waitForTimeout(1600);
  }
  const n = await movesNow();
  check(n >= 8, `야구: 타자로 공 ${swung}개 상대 (컴퓨터가 잇달아 던짐, 기록 ${n}수)`);
  // 야구엔 무르기가 없음
  check((await bb.getByRole('button', { name: '무르기', exact: true }).count()) === 0, '야구엔 무르기 단추가 없음');

  // 8-1) 컴퓨터 투수는 바로 던지지 않고 2초 넘게 생각 · 피치 클락: 2분 안에 안 던지면 볼 하나 (시계를 빨리 돌려 봄)
  {
    const cp = await browser.newPage({ viewport: { width: 1000, height: 900 } });
    await cp.goto(URL);
    await pickGame(cp, '야구');
    await cp.getByRole('radio', { name: '원정(먼저 침)' }).click();
    await cp.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
    const aiMoves = () => cp.evaluate(() => JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves?.length ?? 0);
    // 내 선수를 고르는 동안 컴퓨터는 안 던짐
    await cp.waitForTimeout(6000);
    const held = await aiMoves();
    check(held === 0, `야구: 내 선수를 고르는 동안 컴퓨터 투수가 기다림 (6초에 ${held}수)`);
    await playBall(cp);
    await cp.waitForTimeout(1500);
    const early = await aiMoves();
    const shown = await cp.locator('[aria-label^="피치 클락"]').textContent();
    await cp.waitForFunction(() => (JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves?.length ?? 0) === 1, null, { timeout: 8000 }).catch(() => {});
    check(early === 0 && (await aiMoves()) === 1 && /2:00|1:5\d/.test(shown ?? ''), `야구: 컴퓨터 투수는 생각한 뒤 던짐 (1.5초에 ${early}수), 피치 클락 표시 '${shown?.trim()}'`);
    await cp.close();

    const pc = await browser.newPage({ viewport: { width: 1000, height: 900 } });
    await pc.clock.install();
    await pc.goto(URL);
    await pickGame(pc, '야구');
    await pc.getByRole('radio', { name: '홈(먼저 던짐)' }).click();
    await pc.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
    await playBall(pc);
    await pc.getByRole('button', { name: '던지기', exact: true }).waitFor({ timeout: 10000 });
    await pc.clock.fastForward(5_000);
    await pc.clock.runFor(1_000);
    await pc.clock.fastForward(110_000);
    let hurry = null;
    for (let k = 0; k < 6 && hurry !== 'true'; k++) {
      await pc.clock.runFor(500);
      hurry = await pc.locator('[aria-label^="피치 클락"]').getAttribute('data-hurry');
    }
    // 마지막은 건너뛰지 않고 흘려보냄 (건너뛰면 시계를 다시 그리는 타이머가 가끔 한 번만 돌고 멈춘 것처럼 보임)
    await pc.clock.runFor(11_000);
    // 위반 수가 저장될 때까지 시계를 조금씩 더 돌림 (그리기·저장이 한 박자 늦을 수 있음)
    for (let k = 0; k < 60; k++) {
      await pc.clock.runFor(500);
      const n = await pc.evaluate(() => JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves?.length ?? 0);
      if (n > 0) break;
    }
    const left = (await pc.locator('[aria-label^="피치 클락"]').textContent().catch(() => ''))?.trim();
    const ball = await pc.locator('.dots[data-tone="ball"] i[data-on="true"]').count();
    const saved = await pc.evaluate(() => JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves ?? []);
    check(hurry === 'true' && ball === 1 && saved[0] === 1, `야구 피치 클락: 10초 남으면 빨갛게, 2분이 지나면 볼 하나 (빨강 ${hurry}, 볼 ${ball}, 기록 ${JSON.stringify(saved)}, 시계 '${left}')`);
    await pc.close();
  }

  // 8-2) 야구 휴대폰 타자: 투수가 던지기 전에도 터치패드로 배트를 옮길 수 있음, 스윙은 언제든 (공 없을 땐 연습 스윙, 수는 안 둠), 공에 대면 바로 스윙
  {
    const mc = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
    const mp = await mc.newPage();
    await mp.goto(URL);
    await pickGame(mp, '야구');
    await mp.getByRole('radio', { name: '원정(먼저 침)' }).click();
    await mp.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
    await playBall(mp);
    // 터치패드: 천천히 아래로 두 칸만큼 (한 칸 16px, 천천히라 가속 없음) 끌기 → 두 칸 아래
    const pad = mp.getByRole('group', { name: '배트 자리 터치패드' });
    await pad.waitFor({ timeout: 8000 });
    const sb = await pad.boundingBox();
    const [cx, cy] = [sb.x + sb.width / 2, sb.y + sb.height / 2];
    await pad.dispatchEvent('pointerdown', { pointerId: 7, isPrimary: true, clientX: cx, clientY: cy });
    for (let k = 1; k <= 4; k++) {
      await mp.waitForTimeout(80);
      await pad.dispatchEvent('pointermove', { pointerId: 7, isPrimary: true, clientX: cx, clientY: cy + k * 8 });
    }
    await pad.dispatchEvent('pointerup', { pointerId: 7, isPrimary: true, clientX: cx, clientY: cy + 32 });
    const lowOn = 'true';
    const swingBtn = mp.getByRole('button', { name: '스윙: 당겨치기', exact: true });
    // 공 오기 전 연습 스윙: 기록이 늘지 않음
    await swingBtn.dispatchEvent('pointerdown');
    await mp.waitForTimeout(300);
    const before = await mp.evaluate(() => JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves?.length ?? 0);
    await mp.waitForFunction(() => (JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves?.length ?? 0) === 1, null, { timeout: 12000 });
    // 와인드업 뒤 공이 올 때까지 계속 스윙 (공 전 스윙은 연습이라 기록 안 됨, 느린 구종도 있으니 시간을 정해 두지 않음)
    await mp.waitForTimeout(1500);
    for (let k = 0; k < 40; k++) {
      await swingBtn.dispatchEvent('pointerdown');
      await mp.waitForTimeout(100);
      const len = await mp.evaluate(() => JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves?.length ?? 0);
      if (len >= 2) break;
    }
    await mp.waitForTimeout(400);
    const n = await mp.evaluate(() => JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves ?? []);
    await shot(mp, 'baseball-phone-bat');
    // 배트 줄 = 배트 칸 ÷ 9 (한가운데 4에서 두 칸 아래 → 6)
    const row = n.length === 2 ? Math.floor(mv.aim(n[1]) / 9) : -1;
    check(lowOn === 'true' && before === 0 && n.length === 2 && mv.kind(n[1]) === 2 && row === 6, `야구 휴대폰 타자: 던지기 전 터치패드로 배트 두 칸 아래 (줄 ${row}), 공 전 연습 스윙은 기록 ${before}수, 공에 댄 스윙 기록 ${JSON.stringify(n)}`);
    await mc.close();
  }

  // 8-2b) 야구 휴대폰 투수: 구종·던지기 단추가 판 아래에 (엄지 자리), 스위퍼를 골라 단추로 던짐
  {
    const pc2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
    const pp = await pc2.newPage();
    await pp.goto(URL);
    await pickGame(pp, '야구');
    await pp.getByRole('radio', { name: '홈(먼저 던짐)' }).click();
    await pp.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
    const pick = pp.getByRole('dialog', { name: '내 선수 고르기' });
    await pick.getByRole('button', { name: '커브 빼기', exact: true }).click();
    await pick.getByRole('button', { name: '스위퍼 고르기', exact: true }).click();
    await playBall(pp);
    const pad = pp.getByRole('radiogroup', { name: '구종' });
    await pad.getByRole('radio', { name: '스위퍼' }).click();
    const throwBtn = pp.getByRole('button', { name: '던지기', exact: true });
    await throwBtn.waitFor({ timeout: 8000 });
    const tb = await throwBtn.boundingBox();
    const board = await pp.locator('canvas').first().boundingBox();
    await throwBtn.dispatchEvent('pointerdown');
    await pp.waitForTimeout(550);
    await pp.getByRole('button', { name: '멈춰 던지기', exact: true }).dispatchEvent('pointerdown');
    await pp.waitForTimeout(300);
    const m = await pp.evaluate(() => JSON.parse(localStorage.getItem('ice-board/save/ai') ?? 'null')?.moves ?? []);
    const t = m.length ? mv.type(m[0]) : -1;
    await shot(pp, 'baseball-phone-pitch');
    check(t === 5 && tb && board && tb.y > board.y + board.height,
      `야구 휴대폰 투수: 판 아래 단추 (던지기 y ${Math.round(tb?.y)} > 판 아래 ${Math.round((board?.y ?? 0) + (board?.height ?? 0))}), 스위퍼로 던짐 (구종 ${t})`);
    await pc2.close();
  }

  // 8-3) 야구 온라인 (방 번호): 둘 다 판 시작에 선수를 고름 · 투수가 먼저 던져도 타자가 고르는 중이면 답이 안 감 (고른 뒤 와인드업부터)
  //       · 손·폼·타격 손이 수에 담겨 두 화면이 같은 기록
  {
    const hc = await browser.newContext({ viewport: { width: 1000, height: 900 }, locale: 'ko-KR' });
    const gc = await browser.newContext({ viewport: { width: 1000, height: 900 }, locale: 'ko-KR' });
    const hp = await hc.newPage();
    await hp.goto(URL);
    await pickGame(hp, '야구');
    await hp.getByRole('button', { name: '방 만들기', exact: true }).click();
    await hp.waitForFunction(() => /^[A-Z0-9]{6}$/.test(document.querySelector('[aria-label="방 번호"]')?.textContent ?? ''), null, { timeout: 20000 });
    const room = (await hp.locator('[aria-label="방 번호"]').textContent()).trim();
    const gp = await gc.newPage();
    await gp.goto(URL + '#room=' + room);
    const dlg = (p) => p.getByRole('dialog', { name: '내 선수 고르기' });
    const movesOf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('ice-board/save/online') ?? 'null')?.moves ?? []);
    let ok = await dlg(hp).waitFor({ timeout: 30000 }).then(() => true, () => false);
    ok = ok && (await dlg(gp).waitFor({ timeout: 30000 }).then(() => true, () => false));
    let waiting = [];
    let tagOnline = '';
    let tagBefore = -1;
    let pm = [];
    let bm = [];
    if (ok) {
      for (const p of [hp, gp]) {
        await dlg(p).getByRole('radio', { name: '좌투', exact: true }).click();
        await dlg(p).getByRole('radio', { name: '언더핸드', exact: true }).click();
        await dlg(p).getByRole('radio', { name: '좌타', exact: true }).click();
      }
      await shot(gp, 'baseball-online-pick');
      // 먼저 던지는 쪽 (점수판 '내 수비')이 먼저 고르고 던짐, 타자는 아직 고르는 중
      const hostPitches = /내 수비/.test(await hp.locator('[aria-label="점수판"]').textContent());
      const [pp, bp] = hostPitches ? [hp, gp] : [gp, hp];
      await playBall(pp);
      // 타자가 고르는 동안은 첫 공을 못 던짐 (Space를 눌러도 기록 0수)
      await pp.waitForTimeout(1500);
      await pp.keyboard.press('Space');
      await pp.waitForTimeout(550);
      await pp.keyboard.press('Space');
      await pp.waitForTimeout(1500);
      waiting = await movesOf(pp);
      const beforeTag = await pp.getByText(/^타자 (우타|좌타)$/).count();
      await playBall(bp);
      // 타자가 선수를 고르면 투수 화면에 그 타석 (좌타)이 바로 보이고, 그때부터 던짐
      tagOnline = await pp.getByText(/^타자 (우타|좌타)$/).textContent({ timeout: 5000 }).catch(() => '');
      tagBefore = beforeTag;
      await pp.getByRole('button', { name: '던지기', exact: true }).waitFor({ timeout: 10000 });
      await pp.keyboard.press('Space');
      await pp.waitForTimeout(550);
      await pp.keyboard.press('Space');
      // 와인드업 뒤 공이 올 즈음 스윙 (못 맞혀도 됨: 지나가면 지켜봄)
      await bp.waitForTimeout(1500);
      await bp.keyboard.press('Space');
      await pp.waitForFunction(() => (JSON.parse(localStorage.getItem('ice-board/save/online') ?? 'null')?.moves?.length ?? 0) >= 2, null, { timeout: 15000 }).catch(() => {});
      pm = await movesOf(pp);
      bm = await movesOf(bp);
    }
    const q = pm.length ? pm[0] : -1;
    const sw = pm[1];
    const batHand = mv.kind(sw) === 2 ? mv.batHand(sw) : sw === 0 ? 'take' : -1;
    check(
      ok && waiting.length === 0 && mv.slot(q) === 3 && mv.hand(q) === 1 && (batHand === 1 || batHand === 'take') && JSON.stringify(pm.slice(0, 2)) === JSON.stringify(bm.slice(0, 2)),
      `야구 온라인: 둘 다 선수 고르기 창 (${ok}), 타자가 고르는 동안 기록 ${waiting.length}수, 좌투 언더핸드 투구 (폼 ${mv.slot(q)}·손 ${mv.hand(q)}), 타격 손 ${batHand}, 두 화면 기록 ${JSON.stringify(pm)} · ${JSON.stringify(bm)}`
    );
    // 감정 표현: 상대가 둥근 단추를 눌러 펼친 뒤 '좋아'를 고르면 내 화면 상대 이름표 위에 뜸
    let emoteSeen = false;
    let fanCount = 0;
    if (ok) {
      await gp.getByRole('button', { name: '감정 표현', exact: true }).click();
      fanCount = await gp.getByRole('menuitem').count();
      await gp.getByRole('menuitem', { name: '좋아' }).click();
      emoteSeen = await hp.getByRole('img', { name: '좋아' }).waitFor({ timeout: 5000 }).then(() => true, () => false);
      await shot(hp, 'emote-online');
    }
    check(fanCount === 8 && emoteSeen, `감정 표현: 펼치면 ${fanCount}가지, 고른 것이 상대 화면 이름표 위에 뜸 (${emoteSeen})`);
    check(tagBefore === 0 && tagOnline === '타자 좌타',
      `야구 온라인: 타자가 고르기 전엔 타석 모름 (${tagBefore}), 고르면 투수 화면에 바로 '${tagOnline}'`);
    await hc.close();
    await gc.close();
  }

  // 9) 테트리스 (혼자 하기): 시작 → 이동·회전·바로 떨어뜨리기로 점수 → 일시정지·계속
  const tt = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  await tt.goto(URL);
  await pickGame(tt, '테트리스');
  await tt.getByRole('button', { name: '테트리스 시작', exact: true }).click();
  await tt.waitForSelector('canvas[role=img]');
  for (let k = 0; k < 8; k++) {
    await tt.keyboard.press(k % 2 ? 'ArrowLeft' : 'ArrowRight');
    if (k % 3 === 0) await tt.keyboard.press('ArrowUp');
    await tt.keyboard.press('Space');
    await tt.waitForTimeout(80);
  }
  await tt.keyboard.press('c');
  await tt.waitForTimeout(300);
  await shot(tt, 'tetris');
  const score = await tt.locator('main span:has-text("점수") b').first().textContent();
  await tt.keyboard.press('p');
  const paused = await tt.getByRole('dialog', { name: '일시정지' }).count();
  await tt.getByRole('button', { name: '계속', exact: true }).click();
  check(+score.replace(/,/g, '') > 0 && paused === 1, `테트리스: 바로 떨어뜨리기 8번 점수 ${score}, 일시정지·계속`);

  // 9-1) 테트리스 휴대폰: 단추 없이 손가락 — 판 아래 빈 곳에서 아래로 빠르게 쓸면 바로 떨어뜨리기 (점수 오름)
  {
    const tc = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'ko-KR' });
    const tp = await tc.newPage();
    await tp.goto(URL);
    await pickGame(tp, '테트리스');
    await tp.getByRole('button', { name: '테트리스 시작', exact: true }).click();
    await tp.waitForSelector('canvas[role=img]');
    const scoreNow = async () => +(await tp.locator('header span:has-text("점수") b').first().textContent()).replace(/,/g, '');
    const s0 = await scoreNow();
    const swipe = (x, y0, y1) => tp.evaluate(async ([x, y0, y1]) => {
      const el = document.querySelector('.touch');
      const ev = (type, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, isPrimary: true }));
      ev('pointerdown', y0);
      for (let k = 1; k <= 4; k++) {
        await new Promise((r) => setTimeout(r, 16));
        ev('pointermove', y0 + ((y1 - y0) * k) / 4);
      }
      ev('pointerup', y1);
    }, [x, y0, y1]);
    const box = await tp.locator('.touch').boundingBox();
    await swipe(box.x + 30, box.y + box.height - 160, box.y + box.height - 20);
    await tp.waitForTimeout(200);
    const s1 = await scoreNow();
    const pads = await tp.locator('button[aria-label="회전"]').count();
    await shot(tp, 'tetris-phone');
    check(s1 >= s0 + 20 && pads === 0, `테트리스 휴대폰: 단추 없음, 판 옆 빈 곳에서 아래로 쓸어 바로 떨어뜨리기 (점수 ${s0} → ${s1})`);
    await tc.close();
  }

  // 9-1b) 슬래시 서바이벌 (숨은 게임, 혼자 하기) PC·휴대폰 세로·가로 (휴대폰은 판이 화면 모양에 맞춰 화면을 채움): 게임 목록에는 없고 제목을 잇달아 다섯 번 누르면 열림 → 시작 창 → 돌진 (키보드·손가락)하면 기록에 남고, 오른쪽 단추·톡 누르기로 달려가고, 일시정지·계속, 가만히 있으면 쓰러져 다시 하기, PC는 레벨을 올려 강화 고르기까지
  for (const [vname, opts] of [
    ['', { viewport: { width: 1000, height: 900 }, locale: 'ko-KR' }],
    ['-phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }],
    ['-land', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }],
  ]) {
    const sc = await browser.newContext(opts);
    const sp = await sc.newPage();
    await sp.goto(URL);
    const listed = await sp.locator('[data-game=slash]').count();
    // 한 번씩 누르면 느린 기기에서 사이가 떠 처음부터 다시 세므로, 화면 안에서 잇달아 다섯 번
    await sp.locator('h1').evaluate((h) => {
      for (let k = 0; k < 5; k++) h.click();
    });
    await sp.getByRole('button', { name: '슬래시 서바이벌 시작', exact: true }).click();
    await shot(sp, `slash${vname}-intro`);
    await sp.getByRole('button', { name: '시작', exact: true }).click();
    await sp.waitForTimeout(300);
    /** 발밑 기력 칸 색 (frostHud.ts의 DASH_READY_CORE · DASH_EMPTY_CORE: 찬 칸·빈 칸)으로 찾은 주인공 자리 (캔버스 점) */
    const hero = () => sp.evaluate(() => {
      const cv = document.querySelector('canvas[role=img]');
      const d = cv.getContext('2d').getImageData(0, 24, cv.width, cv.height - 24).data;
      let [x, n] = [0, 0];
      for (let i = 0; i < d.length; i += 4)
        if ((d[i] === 0x8f && d[i + 1] === 0xe1 && d[i + 2] === 0xff) || (d[i] === 0x31 && d[i + 1] === 0x51 && d[i + 2] === 0x7a)) [x, n] = [x + ((i / 4) % cv.width), n + 1];
      return n ? x / n : -1;
    });
    const x0 = await hero();
    if (vname)
      await sp.evaluate(async () => {
        const el = document.querySelector('.touch');
        const ev = (type, x) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: 600, isPrimary: true }));
        ev('pointerdown', 120);
        ev('pointermove', 180);
        await new Promise((r) => setTimeout(r, 50));
        ev('pointerup', 180);
      });
    else {
      await sp.keyboard.down('ArrowRight');
      await sp.keyboard.press('Space');
      await sp.keyboard.up('ArrowRight');
    }
    await sp.waitForTimeout(400);
    const x1 = await hero();
    await shot(sp, `slash${vname}`);
    // 판 왼쪽을 오른쪽 단추로 (휴대폰은 끌지 않고 톡) 누르면 그쪽으로 달려감 (돌진보다 느리게)
    const box = await sp.locator('canvas[role=img]').boundingBox();
    const [tx, ty] = [box.x + box.width * 0.2, box.y + box.height * 0.5];
    if (vname)
      await sp.evaluate(([x, y]) => {
        const el = document.querySelector('.touch');
        for (const type of ['pointerdown', 'pointerup'])
          el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 8, pointerType: 'touch', clientX: x, clientY: y, isPrimary: true }));
      }, [tx, ty]);
    else await sp.mouse.click(tx, ty, { button: 'right' });
    // 느린 기기에서는 게임 시간이 더디 가므로, 넉넉히 기다리며 달려간 것을 확인 (돌진처럼 한 번에 가지는 않음)
    await sp.waitForTimeout(300);
    const early = await hero();
    let x2 = early;
    for (let k = 0; k < 12 && x2 >= x1 - 60; k++) {
      await sp.waitForTimeout(250);
      x2 = await hero();
    }
    const ran = x2 < x1 - 60 && early > x1 - 400;
    // 휴대폰: 판이 화면을 넉넉히 채움 (세로는 높이의 3분의 2 넘게, 가로는 너비의 4분의 3 넘게)
    // 가로 화면: 판이 화면 높이의 대부분을 차지함
    const fits = !vname || (vname === '-land' ? box.width > opts.viewport.width * 0.75 && box.height > 330 : box.height > opts.viewport.height * 0.66);
    await sp.waitForTimeout(1800);
    await shot(sp, `slash${vname}-play`);
    await sp.getByRole('button', { name: '일시정지' }).click();
    const held = await sp.getByRole('dialog', { name: '일시정지' }).count();
    await sp.getByRole('button', { name: '계속', exact: true }).click();
    await sp.getByRole('dialog', { name: '쓰러짐' }).waitFor({ timeout: 40000 });
    await sp.getByRole('button', { name: '다시 하기', exact: true }).click();
    await sp.waitForTimeout(200);
    const again = await sp.getByRole('dialog').count();
    check(listed === 0 && x1 > x0 + 30 && ran && fits && held === 1 && again === 0, `슬래시 서바이벌${vname}: 목록에 없고 제목 다섯 번에 열림${vname ? ` (판 ${Math.round(box.width)}×${Math.round(box.height)})` : ''}, 돌진 (${Math.round(x0)} → ${Math.round(x1)})${vname ? ', 톡 눌러 이동' : ', 오른쪽 단추 이동'} (${Math.round(x2)}), 일시정지·계속, 쓰러짐·다시 하기`);
    // PC: 가장 가까운 적을 뚫고 멀리 돌진한 뒤 (무리 한가운데서 멈추지 않게) 잠깐 서서 칼을 넣기를 되풀이해 경험치를 채워 레벨이 오르면 강화 창 (카드 셋), 숫자 키로 고르면 닫히고 이어짐
    if (!vname) {
      /** 주인공 (기력 칸 색)에게서 가장 가까운 적 (네 종류에 다 있고 배경·주인공에는 없는 상아색: tools/slash-motion/bake.py PALETTE의 #ece0ca)을 지나 500점 (가장 먼 돌진) 떨어진 자리: 캔버스 크기에 대한 비율 */
      const nearest = () => sp.evaluate(() => {
        const cv = document.querySelector('canvas[role=img]');
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        const [hero, foes] = [[0, 0, 0], []];
        for (let i = 0; i < d.length; i += 4) {
          const [x, y] = [(i / 4) % cv.width, Math.floor(i / 4 / cv.width)];
          if ((d[i] === 0x8f && d[i + 1] === 0xe1 && d[i + 2] === 0xff) || (d[i] === 0x31 && d[i + 1] === 0x51 && d[i + 2] === 0x7a)) [hero[0], hero[1], hero[2]] = [hero[0] + x, hero[1] + y, hero[2] + 1];
          else if (d[i] === 0xec && d[i + 1] === 0xe0 && d[i + 2] === 0xca && y > 120) foes.push([x, y]);
        }
        if (!hero[2] || !foes.length) return null;
        const [hx, hy] = [hero[0] / hero[2], hero[1] / hero[2]];
        const [x, y] = foes.reduce((a, b) => (Math.hypot(a[0] - hx, a[1] - hy) < Math.hypot(b[0] - hx, b[1] - hy) ? a : b));
        const far = Math.hypot(x - hx, y - hy) || 1;
        const [tx, ty] = [hx + ((x - hx) / far) * 500, hy + ((y - hy) / far) * 500];
        return [Math.max(0.04, Math.min(0.96, tx / cv.width)), Math.max(0.22, Math.min(0.94, ty / cv.height))];
      });
      const cards = sp.getByRole('dialog', { name: '강화 고르기' });
      let tries = 0;
      for (; tries < 110 && !(await cards.count()); tries++) {
        const down = sp.getByRole('button', { name: '다시 하기', exact: true });
        if (await down.count()) await down.click();
        const to = await nearest();
        if (to) await sp.mouse.click(box.x + box.width * to[0], box.y + box.height * to[1]);
        await sp.waitForTimeout(950);
      }
      const shown = await cards.getByRole('button').count();
      await shot(sp, 'slash-pick');
      await sp.keyboard.press('Digit1');
      await sp.waitForTimeout(400);
      const closed = (await cards.count()) === 0;
      await sp.getByRole('button', { name: '일시정지' }).click();
      const took = await sp.getByRole('dialog', { name: '일시정지' }).locator('p.tip').count();
      check(shown === 3 && closed && took === 1, `슬래시 서바이벌: 레벨이 오르면 강화 카드 ${shown}장 (돌진 ${tries}번), 숫자 키로 고르면 이어지고 일시정지 창에 고른 강화가 보임`);
    }
    await sc.close();
  }

  // 9-2) 화면 파일을 못 받으면 (새 판본 배포로 옛 파일이 사라짐 등): 한 번 새로 고침, 그래도 안 되면 하얀 화면 대신 안내
  {
    const fc = await browser.newContext({ viewport: { width: 1000, height: 850 }, locale: 'ko-KR' });
    const fp = await fc.newPage();
    await fp.route(/OthelloBoard-[^/]*\.js$/, (r) => r.abort());
    let loads = 0;
    fp.on('load', () => loads++);
    await fp.goto(URL);
    await pickGame(fp, '오셀로');
    await fp.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
    const alert = fp.getByRole('alert').filter({ hasText: '화면을 불러오지 못했어요' });
    await alert.waitFor({ timeout: 15000 });
    check(loads >= 2 && (await alert.getByRole('button', { name: '새로고침' }).count()) === 1,
      `화면 파일 받기 실패: 한 번 새로 고침 뒤 안내 화면 (불러온 횟수 ${loads})`);
    await fc.close();
  }

  // 9-3) 같은 와이파이 연결 (마이크 권한으로 내부 IP 보이기)은 뺐음: 방 화면에 그 칸이 없음
  {
    const lp = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await lp.goto(URL);
    await pickGame(lp, '오목');
    await lp.getByRole('button', { name: '방 들어가기', exact: true }).click();
    await lp.waitForTimeout(800);
    const lan = await lp.getByText(/같은 와이파이 연결/).count();
    check(lan === 0, `방 화면에 같은 와이파이 연결 칸 없음 (${lan})`);
    await lp.close();
  }

  // 9-4) 초대 링크 미리 보기: 게임 초대 페이지 (i/체스.html)는 og 태그 (제목·그림)를 갖고, 열면 # 뒤를 들고 본 화면 방 들어가기로
  {
    const ip = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const res = await ip.request.get(URL + 'i/chess.html');
    const html = await res.text();
    const img = await ip.request.get(URL + 'og/chess.png');
    await ip.goto(URL + 'i/chess.html#room=K7Q2XM');
    await ip.waitForURL(/\/0x1ce\/(index\.html)?#?/, { timeout: 5000 });
    await ip.getByRole('heading', { name: /방 들어가기/ }).waitFor({ timeout: 8000 }).catch(() => {});
    const landed = ip.url();
    const heading = await ip.locator('header').innerText().catch(() => '');
    const home = await (await ip.request.get(URL)).text();
    check(
      /og:title" content="체스 한 게임 어때요\? · ICE BOARD"/.test(html) && /og\/chess\.png/.test(html) && img.ok() && img.headers()['content-type'] === 'image/png' &&
        !/\/i\//.test(landed) && /방 들어가기/.test(heading) && /og:image" content="[^"]+og\/home\.png"/.test(home),
      `초대 링크 미리 보기: 체스 초대 페이지 og 태그·그림, 열면 본 화면 방 들어가기로 (${landed.replace(URL, '…/')})`
    );
    // 서버로 연결 방 링크 (#relay=…)도 방 들어가기로
    await ip.goto(URL + '?' + Math.random() + '#relay=K7Q2XM');
    await ip.waitForTimeout(800);
    const relayHead = await ip.locator('main').innerText().catch(() => '');
    check(/방 들어가기/.test(relayHead), `서버로 연결 방 링크는 방 들어가기로 ('${relayHead.split('\n')[0]}…')`);
    await ip.close();
  }

  // 채팅 화면: 팝업 (넓은 화면은 오른쪽 아래 작은 창, 휴대폰은 아래 시트), 열고 닫아도 판은 그대로
  const w = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await w.goto(URL);
  await pickGame(w, '오목');
  await w.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
  await w.waitForTimeout(400);
  const boardBox = () => w.locator('canvas[role=grid]').boundingBox();
  const before2 = JSON.stringify(await boardBox());
  await w.getByRole('button', { name: /^채팅/ }).click();
  await w.getByRole('textbox', { name: '채팅 메시지' }).fill('넓은 화면 채팅');
  await w.keyboard.press('Enter');
  const popup = w.locator('[role=dialog][aria-label="채팅"]');
  check(
    (await popup.textContent()).includes('넓은 화면 채팅'),
    '채팅: 넓은 화면 팝업, Enter로 보냄'
  );
  check(
    JSON.stringify(await boardBox()) === before2,
    '채팅: 팝업을 열어도 판 자리 그대로'
  );
  await shot(w, 'chat-wide');
  await w.keyboard.press('Escape');
  check(
    (await popup.count()) === 0 && JSON.stringify(await boardBox()) === before2,
    '채팅: Esc로 닫음, 판 자리 그대로'
  );
  // 새 판: 진행 중이면 확인 팝업 (취소하면 판 그대로)
  const cv2 = w.locator('canvas[role=grid]');
  await cv2.focus();
  await w.keyboard.press('Enter');
  await w.keyboard.press('Enter');
  await w.waitForFunction(
    () => document.querySelector('.status')?.textContent?.startsWith('내 차례'),
    null,
    { timeout: 8000 }
  );
  await w.getByRole('button', { name: '새 게임', exact: true }).click();
  const confirm = w.locator('[role=alertdialog]');
  check((await confirm.count()) === 1, '새 판: 진행 중이면 한 번 더 물음');
  await shot(w, 'confirm-new');
  await w.keyboard.press('Escape');
  check(
    !(await w.getByRole('button', { name: '새 게임', exact: true }).isDisabled()),
    '새 판: 취소하면 판 그대로'
  );
  await w.getByRole('button', { name: '새 게임', exact: true }).click();
  await confirm.getByRole('button', { name: '새 게임', exact: true }).click();
  await w.waitForTimeout(300);
  check(
    await w.getByRole('button', { name: '새 게임', exact: true }).isDisabled(),
    '새 판: 확인하면 새로 시작'
  );
  const ph2 = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  await ph2.goto(URL);
  await pickGame(ph2, '오목');
  await ph2.getByRole('button', { name: '컴퓨터와 시작', exact: true }).click();
  await ph2.getByRole('button', { name: /^채팅/ }).click();
  await ph2.keyboard.type('휴대폰 채팅');
  await ph2.keyboard.press('Enter');
  check(
    (
      await ph2.locator('[role=dialog][aria-label="채팅"]').textContent()
    ).includes('휴대폰 채팅'),
    '채팅: 휴대폰은 열면 바로 입력, 보낸 뒤 이어 쓰기'
  );
  await shot(ph2, 'chat-phone');
  // 9) 영어: 기기 말이 영어면 영어로, [설정]에서 한국어로 바꾸면 바로 바뀜 (판은 그대로)
  const en = await browser.newPage({ locale: 'en-US', viewport: { width: 1000, height: 900 } });
  await en.goto(URL);
  await en.waitForSelector('h1');
  const lang = await en.evaluate(() => document.documentElement.lang);
  const enOk = await en.getByRole('button', { name: 'Settings', exact: true }).count();
  await shot(en, 'home-en');
  await en.getByRole('button', { name: 'Settings', exact: true }).click();
  await en.getByRole('radio', { name: '한국어' }).click();
  await en.keyboard.press('Escape');
  const koOk = await en.getByRole('button', { name: '설정', exact: true }).count();
  check(lang === 'en' && enOk > 0 && koOk === 1, `영어: 기기 말이 영어면 영어 화면 (lang=${lang}), 설정에서 한국어로 바꾸면 바로 바뀜`);
} catch (e) {
  console.log('ERROR', e.message);
  fail++;
}
// 화면 파일 받기 실패 시험의 의도한 오류 (안내 화면으로 잡힘)는 빼고
const real = pageErrors.filter((e) => !/OthelloBoard|dynamically imported module|Importing a module script failed/.test(e));
real.slice(0, 10).forEach((e) => log('page error:', e));
check(real.length === 0, `화면 오류 없음 (잡히지 않은 예외·콘솔 오류 ${real.length}개)`);
await browser.close();
server.close();
console.log(fail ? `${fail} FAILED` : 'ALL OK');
process.exit(fail ? 1 : 0);
