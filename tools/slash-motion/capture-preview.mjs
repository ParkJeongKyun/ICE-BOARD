// 첫 화면 미리보기를 다시 찍음: 규칙대로 저절로 노는 확인 페이지 (tools/slash-hero/?clip)를 진짜 크롬 캔버스로
// 쓰는 법: npm run dev (3400)와, 크롬을 --remote-debugging-port=9333 으로 띄운 뒤 node tools/slash-motion/capture-preview.mjs
// (img2webp · cwebp가 있어야 함. 멈춘 그림은 46번째 장)
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { openPage } from './browser.mjs';

const dir = await mkdtemp(join(tmpdir(), 'slash-motion-preview-'));
// 결과 기록 폴더는 저장소에 올리지 않으므로 없으면 만든다.
await mkdir(new URL('./review/', import.meta.url), { recursive: true });
const files = [];
for (let part = 0; part < 5; part++) {
  const page = await openPage(
    'http://localhost:3400/tools/slash-hero/?clip=5&part=' + part
  );
  try {
    const frames = await page.evaluate(`new Promise((resolve,reject)=>{
      let tries=0;const poll=()=>{
        const atlas=document.querySelector('canvas#out');
        if(atlas&&document.body.children.length===1){
          const frames=[];
          for(let k=0;k<16&&${part}*16+k<76;k++){
            const c=document.createElement('canvas');c.width=500;c.height=375;
            c.getContext('2d').drawImage(atlas,k%4*500,Math.floor(k/4)*375,500,375,0,0,500,375);
            frames.push(c.toDataURL('image/png').split(',')[1]);
          }resolve(frames);
        }else if(tries++>200)reject(new Error('preview capture timed out'));
        else setTimeout(poll,50);
      };poll();
    })`);
    for (let k = 0; k < frames.length; k++) {
      const path = join(dir, String(part * 16 + k).padStart(3, '0') + '.png');
      await writeFile(path, Buffer.from(frames[k], 'base64'));
      files.push(path);
    }
    console.log('Captured part ' + part);
  } finally {
    await page.close();
  }
}
execFileSync('img2webp', [
  '-loop',
  '0',
  '-lossy',
  '-q',
  '55',
  '-m',
  '6',
  '-d',
  '100',
  ...files,
  '-o',
  'src/screens/preview/slash.webp',
]);
execFileSync('cwebp', [
  '-quiet',
  '-q',
  '82',
  files[45],
  '-o',
  'src/screens/preview/slash-still.webp',
]);
await writeFile(
  new URL('./review/preview-capture.json', import.meta.url),
  JSON.stringify(
    {
      frames: files.length,
      seed: 5,
      stillFrame: 46,
      stillIndex: 45,
      width: 500,
      height: 375,
      renderer: 'Chrome Canvas2D, tools/slash-hero/?clip=5',
      motion: 'v3',
      sourceFrames: dir,
    },
    null,
    2
  ) + '\n'
);
console.log(
  'Updated both homepage previews from ' + files.length + ' actual game frames.'
);
