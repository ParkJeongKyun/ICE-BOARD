/**
 * 배경·떠 있는 검 그림과, 게임을 시작하기 전의 그림 준비 (적·검·배경·스킬 아이콘을 모두 받은 뒤 시작)
 * 줄인 그림은 tools/slash-motion/bake.py가 만듦
 */
import sword from './art/world/flying-sword.png';
import background from './art/world/courtyard.webp';
import { enemyImages } from './enemyArt';
import { skillAtlasImage } from './skillIcons';

const image = (src: string) =>
  typeof Image === 'undefined' ? null : Object.assign(new Image(), { src });
export const swordImage = image(sword);
const backgroundImage = image(background);
const images = [swordImage, backgroundImage, skillAtlasImage, ...enemyImages];
/** 그림을 다 받았는지 */
export const worldReady = () => images.every((img) => !!img?.naturalWidth);
let loading: Promise<void> | null = null;
/** 그림을 모두 받아 둠 (같이 부르면 한 번만 받고, 실패하면 다음에 다시 시도할 수 있음) */
export function preloadSlashArt(): Promise<void> {
  if (!loading) {
    for (const img of images)
      if (img?.complete && !img.naturalWidth) img.src = img.src;
    loading = Promise.all(
      images.map((img) =>
        img ? img.decode() : Promise.reject(new Error('Image unavailable'))
      )
    )
      .then(() => undefined)
      .catch((error) => {
        loading = null;
        throw error;
      });
  }
  return loading;
}

/** 검 그림 (칼만 잘라 화면 크기로 줄여 둔 것: bake.py의 SWORD)에서 쓸 자리, 돌리는 중심 (비율), 게임에서의 길이 */
export const SWORD_REGION = {
  x: 0,
  y: 0,
  w: 150,
  h: 24,
  pivotX: 0.8,
  pivotY: 0.45,
  length: 30,
};

/**
 * 새로 생성한 설원 폐허 배경. 화면 해상도로 한 번 캐시한다.
 * 이후 칼자국을 찍는 코드가 게임 좌표를 쓰므로 컨텍스트의 5배 변환을 유지한다.
 */
export function makeCourtyard(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w * 5;
  c.height = h * 5;
  const g = c.getContext('2d')!;
  g.scale(5, 5);
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#203849';
  g.fillRect(0, 0, w, h);
  if (!backgroundImage?.naturalWidth || !backgroundImage.naturalHeight)
    return c;

  // 가로·세로 화면 모두 비율을 유지해 채운다. 전투 좌표와 이동 가능 영역은 동일.
  const iw = backgroundImage.naturalWidth;
  const ih = backgroundImage.naturalHeight;
  const target = w / h;
  const sw = Math.min(iw, ih * target);
  const sh = Math.min(ih, iw / target);
  g.drawImage(
    backgroundImage,
    (iw - sw) / 2,
    (ih - sh) / 2,
    sw,
    sh,
    0,
    0,
    w,
    h
  );
  return c;
}
