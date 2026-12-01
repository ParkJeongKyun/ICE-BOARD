// 공유기 뒤 브라우저 하나: ROLE=host면 방 만들기 → 응답을 DELAY초 뒤에 넣기, ROLE=guest면 초대로 들어가 응답 만들기
// 두 쪽은 /shared/<RUN>-invite·answer 파일로 코드를 주고받음 (사람이 메신저로 보내는 대신)
import { chromium } from 'playwright-core';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const {
  ROLE,
  RUN,
  DELAY = '0',
  LANIP = '',
  URL = 'http://100.64.0.10/0x1ce/',
} = process.env;
const t0 = Date.now();
const log = (...a) =>
  console.log(`[${ROLE} ${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const file = (n) => `/shared/${RUN}-${n}`;
async function waitFile(n, ms = 180000) {
  for (let k = 0; k < ms / 250; k++) {
    if (existsSync(file(n))) return readFileSync(file(n), 'utf8');
    await sleep(250);
  }
  throw new Error('no ' + n);
}
async function poll(fn, ms) {
  for (let k = 0; k < ms / 250; k++) {
    const v = await fn().catch(() => null);
    if (v) return v;
    await sleep(250);
  }
  return null;
}

const browser = await chromium.launch({
  args: [
    // 앱의 STUN (구글) 대신 가상 인터넷의 STUN으로
    '--host-resolver-rules=MAP stun.l.google.com 100.64.0.10',
    '--unsafely-treat-insecure-origin-as-secure=http://100.64.0.10',
  ],
});
const page = await browser.newPage({ locale: 'ko-KR' });
page.on('pageerror', (e) => log('pageerror', e.message));
const status = () =>
  page.locator('.status').first().textContent({ timeout: 300 });
const banner = () => page.locator('[role=status]').allTextContents();
let ok = false;
if (process.env.DEBUG_ICE) {
  await page.goto(URL);
  const c = await page.evaluate(
    () =>
      new Promise((done) => {
        const pc = new RTCPeerConnection({
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        });
        pc.createDataChannel('x');
        const got = [];
        pc.onicecandidate = (e) =>
          e.candidate &&
          got.push(e.candidate.candidate.split(' ').slice(4, 8).join(' '));
        pc.createOffer().then((o) => pc.setLocalDescription(o));
        setTimeout(() => done(got), 4000);
      })
  );
  log('ice', JSON.stringify(c));
}
try {
  if (ROLE === 'host') {
    await page.goto(URL);
    // 가상 인터넷에는 방 번호 서버가 없으니 서버 없는 코드 연결로
    await page
      .getByRole('button', { name: '온라인 방 만들기', exact: true })
      .click({ timeout: 15000 })
      .catch(async (e) => {
        log(
          'home buttons',
          (await page.getByRole('button').allTextContents()).join(' | ')
        );
        throw e;
      });
    await page.getByRole('button', { name: /코드로 연결/ }).click();
    const invite = await poll(async () => {
      const v = await page.locator('textarea').first().inputValue();
      return v.startsWith('ICE2I') ? v : null;
    }, 20000);
    log('invite', invite?.length);
    writeFileSync(file('invite'), invite);
    const answer = await waitFile('answer');
    log(`answer received, waiting ${DELAY}s like a person`);
    await sleep(+DELAY * 1000);
    await page.locator('textarea').nth(1).fill(answer);
    await page.getByRole('button', { name: '연결', exact: true }).click();
    log('pasted answer');
  } else {
    const invite = await waitFile('invite');
    await page.goto(URL + '#join=' + invite);
    let answer = await poll(async () => {
      const v = await page.locator('textarea').nth(1).inputValue();
      return v.startsWith('ICE2A') ? v : null;
    }, 20000);
    if (LANIP) {
      await page.locator('details.lan summary').click();
      await page.locator('details.lan input').fill(LANIP);
      await sleep(800);
      answer = await page.locator('textarea').nth(1).inputValue();
      log('lan ip added', LANIP);
    }
    log('answer', answer?.length);
    writeFileSync(file('answer'), answer);
  }
  const s = await poll(status, (+DELAY + 60) * 1000);
  ok = !!s;
  // 연결된 길 표시 (같은 와이파이 · 인터넷 직접): 통계가 잡힐 때까지 잠깐
  if (ok) await sleep(3500);
  const route = ok
    ? await page.locator('.title small').first().textContent().catch(() => '')
    : '';
  log(
    ok ? `CONNECTED: ${s} [${route}]` : `NOT CONNECTED: ${(await banner()).join(' | ')}`
  );
  writeFileSync(file(ROLE), ok ? 'ok' : 'fail');
} catch (e) {
  log('error', e.message);
}
await browser.close();
process.exit(ok ? 0 : 1);
