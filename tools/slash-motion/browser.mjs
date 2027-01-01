// 크롬 개발자 도구 연결 도우미 (따로 깔 것·바깥 서비스 없음): 크롬을 --remote-debugging-port=9333 으로 띄워 둔 것에 붙음
import { writeFile } from 'node:fs/promises';

export async function openPage(url) {
  const info = await fetch('http://127.0.0.1:9333/json/version').then((r) =>
    r.json()
  );
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const result = JSON.parse(e.data),
      p = pending.get(result.id);
    if (!p) return;
    pending.delete(result.id);
    clearTimeout(p.timer);
    if (result.error) p.reject(new Error(JSON.stringify(result.error)));
    else p.resolve(result.result);
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const request = ++id;
      const timer = setTimeout(() => {
        pending.delete(request);
        reject(new Error('Timed out: ' + method));
      }, 30000);
      pending.set(request, { resolve, reject, timer });
      ws.send(JSON.stringify({ id: request, method, params, sessionId }));
    });
  const { targetId } = await send('Target.createTarget', {
    url: 'about:blank',
  });
  const { sessionId } = await send('Target.attachToTarget', {
    targetId,
    flatten: true,
  });
  const call = (method, params) => send(method, params, sessionId);
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Page.navigate', { url });
  const evaluate = async (expression) => {
    const r = await call('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  return {
    call,
    evaluate,
    async screenshot(path) {
      const { data } = await call('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
      });
      await writeFile(path, Buffer.from(data, 'base64'));
    },
    async close() {
      await send('Target.closeTarget', { targetId });
      ws.close();
    },
  };
}
