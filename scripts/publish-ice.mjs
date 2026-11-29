// 빌드한 게임(dist)을 ICE 웹사이트 저장소의 public/<ICE_PATH>로 통째로 바꿔 넣음 (기본: public/board → 주소 /board/)
// ICE 저장소 위치는 ICE_DIR 환경변수로 바꿀 수 있음 (기본: 이 저장소 옆의 ICE-frontend)
//   npm run publish:ice
//   ICE_DIR=~/Code/kyun/ICE-frontend ICE_PATH=board npm run publish:ice
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ice = resolve(process.env.ICE_DIR || join(root, '../../../ICE-frontend'));
const dist = join(root, 'dist');
const path = process.env.ICE_PATH || 'board';
const target = join(ice, 'public', path);

if (!/^[\w-]+$/.test(path)) {
  console.error(`ICE_PATH는 폴더 이름 하나만: ${path}`);
  process.exit(1);
}
if (!existsSync(join(ice, 'package.json')) || !existsSync(join(ice, 'public'))) {
  console.error(`ICE 저장소를 찾지 못함: ${ice} (ICE_DIR로 지정)`);
  process.exit(1);
}
if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html이 없음: 먼저 npm run build');
  process.exit(1);
}
rmSync(target, { recursive: true, force: true });
cpSync(dist, target, { recursive: true });
console.log(`복사함: ${dist} → ${target}`);
