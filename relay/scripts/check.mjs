/*
 * 중계 서버 점검: 실제로 붙어 보며 규칙을 확인 (방 만들기·들어가기·메시지·다시 잇기·작별·거절)
 * npm run check (로컬 wrangler dev, ws://localhost:8787) · npm run check -- wss://ice-board-relay.….workers.dev
 * 실제 서버를 점검하면 무료 한도에서 요청 몇십 개를 씀
 */
const BASE = (process.argv[2] ?? 'ws://localhost:8787').replace(/\/$/, '');
const ORIGIN = 'http://localhost:3400';
const ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const code = () =>
  Array.from(
    { length: 6 },
    () => ALPHA[(Math.random() * ALPHA.length) | 0]
  ).join('');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 붙어서 받은 것을 모음 (\u0000 신호는 이름만, 닫히면 close:번호) */
function open(room, role, token, origin = ORIGIN) {
  return new Promise((res) => {
    const ws = new WebSocket(
      `${BASE}/room/${room}?role=${role}&token=${token}`,
      {
        headers: { Origin: origin },
      }
    );
    ws.log = [];
    ws.onmessage = (e) =>
      ws.log.push(e.data[0] === '\u0000' ? e.data.slice(1) : e.data);
    ws.onclose = (e) => {
      ws.log.push('close:' + e.code);
      res(ws);
    };
    ws.onerror = () => ws.log.push('error');
    ws.onopen = () => setTimeout(() => res(ws), 1500);
    setTimeout(() => res(ws), 4000);
  });
}

let bad = 0;
function check(ok, what) {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) bad++;
}
const has = (ws, v) => ws.log.includes(v);

const R = code();
const none = await open(code(), 'guest', 'guesttoken1');
check(has(none, 'close:4004'), '없는 방은 4004');
const h = await open(R, 'host', 'hosttoken1');
check(has(h, 'hi'), '방장 들어감 (hi)');
const taken = await open(R, 'host', 'othertoken1');
check(has(taken, 'close:4009'), '같은 번호 다른 방장은 4009');
const g = await open(R, 'guest', 'guesttoken1');
await wait(300);
check(has(g, 'open') && has(h, 'open'), '상대가 들어오면 둘 다 open');
const intruder = await open(R, 'guest', 'intruder11');
check(has(intruder, 'close:4010'), '찬 방에 다른 사람은 4010');
g.send('{"t":"x"}');
h.send('\u0000ping');
await wait(500);
check(has(h, '{"t":"x"}'), '메시지가 상대에게');
check(has(h, 'pong'), 'ping에 pong');
g.close(4001);
await wait(500);
check(has(h, 'gone'), '상대가 끊기면 gone');
const g2 = await open(R, 'guest', 'guesttoken1');
await wait(300);
check(has(g2, 'open'), '같은 표로 다시 들어오면 open');
g2.send('\u0000bye');
await wait(500);
check(has(h, 'bye'), '작별이 상대에게');
const after = await open(R, 'guest', 'guesttoken1');
check(has(after, 'close:4004'), '작별 뒤 방은 사라짐');
const evil = await open(code(), 'host', 'hosttoken1', 'https://evil.example');
check(!has(evil, 'hi'), '허용 안 된 페이지 주소는 거절');
const R2 = code();
const h2 = await open(R2, 'host', 'hosttoken1');
h2.close(1000);
await wait(500);
const h3 = await open(R2, 'host', 'newhosttoken');
check(has(h3, 'hi'), '만나기 전에 방장이 나가면 번호가 풀림');
h3.close(1000);
for (const ws of [h, g2]) ws.close(1000);
console.log(bad ? `${bad}개 실패` : '모두 통과');
process.exit(bad ? 1 : 0);
