// 가상 인터넷 쪽: STUN 서버 (udp 19302, 보낸 쪽 바깥 주소를 알려 줌) + 게임 파일 (http 80, /0x1ce/)
// + PeerJS 시그널링 서버 (9000, 방 번호로 연결: 앱은 VITE_PEER_SERVER로 빌드한 것, run.sh)
import dgram from 'node:dgram';
import { PeerServer } from 'peer';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const MAGIC = 0x2112a442;
const stun = dgram.createSocket('udp4');
stun.on('message', (msg, from) => {
  // Binding 요청만: XOR-MAPPED-ADDRESS로 답함
  if (msg.length < 20 || msg.readUInt16BE(0) !== 0x0001 || msg.readUInt32BE(4) !== MAGIC) return;
  const attr = Buffer.alloc(12);
  attr.writeUInt16BE(0x0020, 0);
  attr.writeUInt16BE(8, 2);
  attr.writeUInt8(1, 5);
  attr.writeUInt16BE(from.port ^ (MAGIC >>> 16), 6);
  const ip = from.address.split('.').reduce((a, x) => (a << 8) | +x, 0) >>> 0;
  attr.writeUInt32BE((ip ^ MAGIC) >>> 0, 8);
  const head = Buffer.alloc(20);
  head.writeUInt16BE(0x0101, 0);
  head.writeUInt16BE(attr.length, 2);
  head.writeUInt32BE(MAGIC, 4);
  msg.copy(head, 8, 8, 20);
  stun.send(Buffer.concat([head, attr]), from.port, from.address);
});
stun.bind(19302, () => console.log('stun on 19302'));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.css': 'text/css' };
http
  .createServer(async (req, res) => {
    let p = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/0x1ce/, '');
    if (p.endsWith('/')) p += 'index.html';
    const file = normalize(join('/site', p));
    try {
      if (!file.startsWith('/site/')) throw 0;
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(80, () => console.log('http on 80'));

PeerServer({ port: 9000, path: '/' }, () => console.log('peerjs on 9000'));
