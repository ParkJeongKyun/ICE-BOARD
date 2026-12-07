/*
 * 창 글꼴: 갈무리11 도트 글꼴(fonts/Galmuri11.woff2, SIL OFL 1.1, fonts/OFL.md)에서 게임 화면에 쓰는 글자만 잘라
 * src/app/ui-font.woff2로 씀 (원본 500KB → 수십 KB)
 * 쓰는 글자: src 아래 .ts/.tsx에 적힌 한글·기호 전부와 영문·숫자·문장부호 (키 이름, 수)
 * 글을 새로 쓰면 다시 잘라야 해서 dev·build 앞에 저절로 돎 (npm run font로 따로 돌릴 수도 있음)
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import subsetFont from 'subset-font';

const ROOT = new URL('..', import.meta.url).pathname;
const SOURCE = join(ROOT, 'fonts/Galmuri11.woff2');
const OUT = join(ROOT, 'src/app/ui-font.woff2');

async function files(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await files(p)));
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const chars = new Set();
// 영문·숫자·문장부호는 늘 (키 이름, 수, 버전)
for (let c = 0x20; c < 0x7f; c++) chars.add(String.fromCharCode(c));
for (const f of await files(join(ROOT, 'src')))
  for (const ch of await readFile(f, 'utf8'))
    if (ch.codePointAt(0) > 0x7f) chars.add(ch);

const font = await subsetFont(await readFile(SOURCE), [...chars].join(''), {
  targetFormat: 'woff2',
});
let old = null;
try {
  old = await readFile(OUT);
} catch {
  // 처음
}
if (!old || !old.equals(font)) await writeFile(OUT, font);
console.log(
  `ui-font.woff2: ${chars.size}자, ${(font.length / 1024).toFixed(1)}KB`
);
