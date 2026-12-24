// 투구 도감 장면 (nat-lab/atlas/frames/폼-손-구종/*.png) → 움직이는 WebP (nat-lab/atlas/폼-손-구종.webp, 1/30초마다 · 되풀이)
// img2webp (libwebp)가 필요함: macOS는 brew install webp
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'nat-lab/atlas';
const FRAMES = join(OUT, 'frames');
// 장면을 안 찍었으면 (일부만 다시 찍기) 할 일 없음
const dirs = existsSync(FRAMES) ? readdirSync(FRAMES).sort() : [];
for (const d of dirs) {
  const files = readdirSync(join(FRAMES, d))
    .filter((f) => f.endsWith('.png'))
    .sort()
    .map((f) => join(FRAMES, d, f));
  // 끝 장면에서 잠깐 멈춤 (마지막 장을 길게)
  const args = ['-loop', '0', '-lossy', '-q', '80', '-d', '33'];
  files.forEach((f, i) => args.push(...(i === files.length - 1 ? ['-d', '600'] : []), f));
  execFileSync('img2webp', [...args, '-o', join(OUT, `${d}.webp`)]);
}
rmSync(FRAMES, { recursive: true, force: true });
console.log(`webp ${dirs.length}개 → ${OUT}`);
