/*
 * 첫 화면 게임 아이콘 (도트, 데이터 주소): 각 게임에서 실제로 쓰는 그림으로
 * 오목: 흑·백 돌 / 오셀로: 엇갈린 돌 넷 / 체스: 킹과 퀸 / 장기: 楚·漢 궁 / 원카드: 카드 두 장 / 배틀십: 얼음 바다 위 배와 명중
 * 슬래시 서바이벌: 얼어붙은 도깨비를 가른 칼자국
 * 장기 글자는 글꼴을 불러온 뒤에야 또렷하므로 그 전에는 만들어 두지 않음
 */
import type { GameId } from '../games/rules';
import { pieceSprite3d } from '../games/chess/pieces3d';
import { janggiSprite } from '../games/janggi/pixel';
import { discSprite } from '../engine/pixel';

const W = 40;
const H = 30;
const cache = new Map<string, string>();

function canvas() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return [c, g] as const;
}

/** 작은 얼음 카드 (앞면이면 하트) */
function card(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  face: boolean
) {
  g.fillStyle = '#0a1c33';
  g.fillRect(x - 1, y - 1, 15, 21);
  g.fillStyle = face ? '#eaf6fd' : '#1b3a63';
  g.fillRect(x, y, 13, 19);
  g.fillStyle = face ? '#c9e5f7' : '#2c5486';
  g.fillRect(x, y + 16, 13, 3);
  if (face) {
    g.fillStyle = '#cf2f45';
    for (const [dx, dy, w] of [
      [3, 6, 3],
      [7, 6, 3],
      [3, 7, 7],
      [4, 8, 5],
      [5, 9, 3],
      [6, 10, 1],
    ])
      g.fillRect(x + dx, y + dy, w, 1);
    g.fillRect(x + 2, y + 2, 1, 2);
  } else {
    g.fillStyle = '#bfe8ff';
    for (const [dx, dy] of [
      [6, 5],
      [4, 8],
      [8, 8],
      [6, 8],
      [6, 11],
    ])
      g.fillRect(x + dx, y + dy, 1, 1);
  }
}

export function gameIcon(
  kind: GameId | 'tetris' | 'derby' | 'slash',
  fontReady: boolean
): string {
  const key = `${kind}${kind === 'janggi' ? fontReady : ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, g] = canvas();
  if (kind === 'omok') {
    g.drawImage(discSprite('black', 17, 0.62), 3, 9);
    g.drawImage(discSprite('white', 17, 0.62), 19, 5);
  } else if (kind === 'othello') {
    // 가운데 넷처럼 엇갈린 돌
    const b = discSprite('black', 13, 0.7);
    const w = discSprite('white', 13, 0.7);
    g.drawImage(w, 7, 4);
    g.drawImage(b, 20, 4);
    g.drawImage(b, 7, 15);
    g.drawImage(w, 20, 15);
  } else if (kind === 'tetris') {
    // 얼음 블록이 쌓인 모습 (T·L·I)
    const cell = (x: number, y: number, c: [string, string, string]) => {
      g.fillStyle = c[2];
      g.fillRect(x, y, 6, 6);
      g.fillStyle = c[0];
      g.fillRect(x, y, 5, 5);
      g.fillStyle = c[1];
      g.fillRect(x, y, 5, 1);
      g.fillRect(x, y, 1, 5);
    };
    const T: [string, string, string] = ['#b08ef0', '#e0d0ff', '#6e4cb8'];
    const Lc: [string, string, string] = ['#f0a86e', '#ffdcc0', '#b86a2e'];
    const I: [string, string, string] = ['#5fd0f0', '#bff0ff', '#2a8ab8'];
    const S: [string, string, string] = ['#6ee0a8', '#c8ffe2', '#2e9a6a'];
    for (const [x, y] of [
      [8, 22],
      [14, 22],
      [20, 22],
      [14, 16],
    ])
      cell(x, y, T);
    for (const [x, y] of [
      [26, 22],
      [26, 16],
      [26, 10],
      [32, 22],
    ])
      cell(x, y, Lc);
    for (const [x, y] of [
      [2, 22],
      [2, 16],
      [2, 10],
      [2, 4],
    ])
      cell(x, y, I);
    for (const [x, y] of [
      [14, 4],
      [20, 4],
      [8, 10],
      [14, 10],
    ])
      cell(x, y, S);
  } else if (kind === 'slash') {
    // 붉은 도깨비 얼굴 (뿔·노란 눈·엄니)을 비스듬히 가른 칼 빛
    const rows = [
      '..w............w..',
      '..ww..........ww..',
      '...ww........ww...',
      '...wwkkkkkkkkww...',
      '...krrrrrrrrrrk...',
      '..krrrrrrrrrrrrk..',
      '..krrrrrrrrrrrrk..',
      '..krkkrrrrrrkkrk..',
      '..krykkrrrrkkyrk..',
      '..kryykrrrrkyyrk..',
      '..krrrrrRRrrrrrk..',
      '..krrrrrrrrrrrrk..',
      '..krrwkkkkkkwrrk..',
      '..kRrwkkkkkkwrRk..',
      '...kRrrrrrrrrRk...',
      '....kRRRRRRRRk....',
      '.....kkkkkkkk.....',
    ];
    const ink: Record<string, string> = {
      w: '#fff6e0',
      k: '#2a1026',
      r: '#e0394a',
      R: '#a81f35',
      y: '#ffe27a',
    };
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch === '.') return;
        g.fillStyle = ink[ch];
        g.fillRect(11 + x, 7 + y, 1, 1);
      })
    );
    // 칼 빛: 가운데가 굵고 양 끝이 뾰족함
    for (const [color, wide] of [
      ['#0b2440', 4],
      ['#6fc6f5', 2.6],
      ['#ffffff', 1.2],
    ] as const) {
      g.fillStyle = color;
      for (let k = 0; k <= 36; k++) {
        const s = Math.round(Math.sin((Math.PI * k) / 36) * wide);
        if (s > 0)
          g.fillRect(
            Math.round(2 + k - s / 2),
            Math.round(27 - k * 0.68 - s / 2),
            s,
            s
          );
      }
    }
  } else if (kind === 'baseball') {
    // 비스듬한 나무 배트 (손잡이 끝 마개 · 테이프 감은 손잡이 · 점점 굵어지는 배럴 · 둥근 끝) + 하얀 공 (빨간 실밥)
    const [ax, ay, bx, by] = [3, 27, 36, 4];
    const len = Math.hypot(bx - ax, by - ay);
    const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
    /** 배트 굵기 (반지름): t = 0 손잡이 끝 → 1 배럴 끝 */
    const radius = (t: number) =>
      t < 0.05
        ? 2.4
        : t < 0.36
          ? 1.1
          : t < 0.66
            ? 1.1 + ((t - 0.36) / 0.3) * 1.5
            : t < 0.96
              ? 2.6 + ((t - 0.66) / 0.3) * 0.5
              : 3.1 * Math.sqrt(Math.max(0, 1 - ((t - 0.96) / 0.04) ** 2));
    /** 이 도트가 배트 안인지: [t, 축에서 거리, 반지름] (밖이면 null) */
    const at = (x: number, y: number) => {
      const px = x + 0.5 - ax;
      const py = y + 0.5 - ay;
      const t = (px * ux + py * uy) / len;
      const d = px * -uy + py * ux; // 음수: 위쪽 (빛 받는 쪽)
      if (t < -0.03 || t > 1) return null;
      const r = radius(Math.max(0, t));
      return Math.abs(d) <= r ? ([t, d, r] as const) : null;
    };
    for (let y = 0; y < 30; y++)
      for (let x = 0; x < 40; x++) {
        const p = at(x, y);
        const edge =
          !p &&
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dy]) => at(x + dx, y + dy));
        if (!p && !edge) continue;
        let c = '#0b2440';
        if (p) {
          const [t, d, r] = p;
          const lit = d < -r * 0.3;
          if (t < 0.05) c = lit ? '#6a7080' : '#2e3240';
          else if (t < 0.32)
            c =
              Math.floor(t * len) % 3 === 0
                ? '#16182a'
                : lit
                  ? '#5a6074'
                  : '#363a48';
          else if (lit) c = t > 0.55 ? '#f6d8a8' : '#e2b882';
          else if (d > r * 0.4) c = '#8a5a30';
          else c = t > 0.55 ? '#d4a268' : '#c08c56';
        }
        g.fillStyle = c;
        g.fillRect(x, y, 1, 1);
      }
    // 배럴 위 반짝임
    g.fillStyle = '#fff4dc';
    g.fillRect(27, 10, 1, 1);
    g.fillRect(29, 8, 2, 1);
    g.fillStyle = '#0b2440';
    g.beginPath();
    g.arc(31, 22, 6.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f4fbff';
    g.beginPath();
    g.arc(31, 22, 5.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#c8dcec';
    g.fillRect(33, 24, 2, 2);
    g.fillRect(35, 22, 1, 2);
    g.fillStyle = '#e04050';
    for (const [x, y] of [
      [27, 19],
      [28, 21],
      [28, 23],
      [27, 25],
      [34, 19],
      [33, 21],
      [33, 23],
      [34, 25],
    ])
      g.fillRect(x, y, 1, 1);
  } else if (kind === 'derby' || kind === 'duel') {
    // 홈런: 외야 펜스 (노란 띠)·노란 폴 위로 넘어가는 공과 날아온 길 (점선)
    g.fillStyle = '#0b2440';
    g.fillRect(0, 20, 40, 10);
    g.fillStyle = '#1f6a44';
    g.fillRect(0, 22, 40, 8);
    g.fillStyle = '#18553a';
    for (let x = 4; x < 40; x += 7) g.fillRect(x, 22, 1, 8);
    g.fillStyle = '#f2c94c';
    g.fillRect(0, 21, 40, 1);
    g.fillRect(36, 3, 2, 18);
    g.fillStyle = '#b08a2a';
    g.fillRect(37, 3, 1, 18);
    // 날아온 길: 왼쪽 아래에서 솟아 펜스를 넘음
    g.fillStyle = '#bfe8ff';
    for (let k = 2; k < 9; k++) {
      const t = k / 9;
      const x = 2 + t * 22;
      const y = 28 - Math.sin(t * Math.PI * 0.62) * 24;
      g.fillRect(Math.round(x), Math.round(y), 1 + (k % 2), 1);
    }
    g.fillStyle = '#0b2440';
    g.beginPath();
    g.arc(28, 7, 5.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f4fbff';
    g.beginPath();
    g.arc(28, 7, 4.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#c8dcec';
    g.fillRect(29, 9, 2, 2);
    g.fillStyle = '#e04050';
    for (const [x, y] of [
      [25, 4],
      [26, 6],
      [26, 8],
      [25, 10],
      [31, 4],
      [30, 6],
      [30, 8],
      [31, 10],
    ])
      g.fillRect(x, y, 1, 1);
  } else if (kind === 'battle') {
    // 얼음 바다 칸 + 얼음 배 + 붉은 명중
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 6; c++) {
        g.fillStyle = '#18406b';
        g.fillRect(3 + c * 6, 4 + r * 6, 5, 5);
      }
    for (let c = 1; c < 5; c++) {
      g.fillStyle = '#e8f4fc';
      g.fillRect(3 + c * 6, 10, 5, 5);
      g.fillStyle = '#9cc3df';
      g.fillRect(3 + c * 6, 14, 5, 1);
    }
    g.fillStyle = '#c8323c';
    g.fillRect(3 + 3 * 6, 10, 5, 5);
    g.fillStyle = '#ffe0e4';
    g.fillRect(3 + 3 * 6 + 2, 12, 1, 1);
    g.fillStyle = '#ffffff';
    g.fillRect(3 + 4 * 6 + 2, 22 + 2, 1, 1);
  } else if (kind === 'chess') {
    const q = pieceSprite3d('b', 'q', 16);
    const k = pieceSprite3d('w', 'k', 18);
    g.drawImage(q, 22, H - q.height - 1);
    g.drawImage(k, 4, H - k.height);
  } else if (kind === 'janggi') {
    const h = janggiSprite('k', 17, 0.8);
    const k = janggiSprite('K', 19, 0.8);
    g.drawImage(h, 21, 2);
    g.drawImage(k, 2, H - k.height);
  } else {
    card(g, 6, 5, false);
    card(g, 20, 8, true);
  }
  const url = c.toDataURL();
  if (kind !== 'janggi' || fontReady) cache.set(key, url);
  return url;
}
