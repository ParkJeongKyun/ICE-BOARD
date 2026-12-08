/*
 * 첫 화면 제목: ICE DOCS 첫 화면처럼 반 블록 문자 (▀▄█)로 그린 아스키 로고 (ICE 아이콘 + 'BOARD')
 * - 블록 문자는 기기마다 대체 글꼴로 그려져 폭이 어긋나서 글자 대신 SVG 사각형으로 그림 (ICE·ICE DOCS와 같은 방식)
 * - 아이콘은 ICE 로고 그대로, 'BOARD'는 Arial을 ICE DOCS의 'DOCS'와 같은 굵기로 변환
 */

const ICON = `  ▄█████████████████████▄
 █████████████████████████
████████████▀▀▀████████████
████████████   ████████████
██████▀  ▀██   ██▀  ▀██████
███████▄   ▀   ▀   ▄███████
█████████         █████████
████▀                 ▀████
████▄                 ▄████
█████████         █████████
███████▀   ▄   ▄   ▀███████
██████▄  ▄██   ██▄  ▄██████
████████████   ████████████
████████████▄▄▄████████████
 █████████████████████████
  ▀█████████████████████▀`;
const WORDMARK = `███████████▄          ▄▄███████▄▄            ████         ████████████▄▄      ███████████▄▄
███▀▀▀▀▀▀████▄      ▄████▀▀▀▀▀████▄         ▄████▄        ███▀▀▀▀▀▀▀▀████▄    ███▀▀▀▀▀▀█████▄
███        ███▄    ▄███▀       ▀███▄        ██████        ███          ███    ███        ▀███▄
███         ███    ███           ███▄      ███  ███       ███          ████   ███          ███
███       ▄███    ███             ███      ███  ▀██▄      ███         ▄███    ███          ▀███
████████████▀     ███             ███     ███    ███      ███▄▄▄▄▄▄▄█████▀    ███           ███
███▀▀▀▀▀▀▀████▄   ███             ███    ▄██▀     ███     ████████████▀▀      ███           ███
███         ███   ███             ███    ████████████▄    ███      ▀███       ███          ▄███
███         ████  ▀███           ███▀   ███▀▀▀▀▀▀▀▀███▄   ███       ▀███▄     ███          ███
███         ███    ▀██▄         ▄███   ▄██▀         ███   ███         ███▄    ███         ███▀
███▄▄▄▄▄▄▄▄███▀     ▀███▄▄▄▄▄▄▄███▀    ███          ▀███  ███          ███▄   ███▄▄▄▄▄▄▄████▀
████████████▀▀        ▀█████████▀     ███▀           ███▄ ███           ███▄  ████████████▀`;

// 한 글자 칸 (고정폭 글꼴처럼 폭:높이 = 0.6:1), 반 블록 한 칸은 높이의 절반
const CW = 60;
const CH = 100;
const PH = CH / 2;
// 줄 경계에 가는 틈이 생기지 않게 조금 겹쳐 그림
const OVER = 2;
const HALVES: Record<string, [boolean, boolean]> = {
  '█': [true, true],
  '▀': [true, false],
  '▄': [false, true],
};

/** 아스키 아트 → SVG path (같은 줄에서 이어지는 칸은 사각형 하나로) */
function asciiPath(text: string) {
  let d = '';
  text.split('\n').forEach((line, row) => {
    ([0, 1] as const).forEach((half) => {
      const y = row * CH + half * PH;
      let start = -1;
      for (let col = 0; col <= line.length; col++) {
        const on = HALVES[line[col]]?.[half] ?? false;
        if (on && start < 0) start = col;
        if (!on && start >= 0) {
          const w = (col - start) * CW;
          d += `M${start * CW} ${y}h${w}v${PH + OVER}h${-w}z`;
          start = -1;
        }
      }
    });
  });
  return d;
}

/** 아이콘 둥근 사각형 안쪽 빈칸 (별) → 반 블록 문자 */
function starArt(icon: string) {
  return icon
    .split('\n')
    .map((line) => {
      const chars = [...line];
      const [top, bottom] = ([0, 1] as const).map((half) => {
        const on = chars.map((ch) => HALVES[ch]?.[half] ?? false);
        const a = on.indexOf(true);
        const b = on.lastIndexOf(true);
        return (col: number) => col > a && col < b && !on[col];
      });
      return chars
        .map((_, col) => {
          const t = top(col);
          const b = bottom(col);
          return t && b ? '█' : t ? '▀' : b ? '▄' : ' ';
        })
        .join('');
    })
    .join('\n');
}

const ICON_LINES = 16;
const ICON_COLS = 27;
const GAP = 4;
const WM_LINES = 12;
const WM_COLS = Math.max(...WORDMARK.split('\n').map((l) => l.length));
const WM_X = (ICON_COLS + GAP) * CW;
const WM_Y = ((ICON_LINES - WM_LINES) / 2) * CH;
/** 글자 그림자: 아래로 반 칸 (예전 제목 글자처럼 얼음 덩어리 느낌) */
const SHADOW = PH;
const VIEW_W = WM_X + WM_COLS * CW;
const VIEW_H = ICON_LINES * CH + SHADOW;

const ICON_D = asciiPath(ICON);
const STAR_D = asciiPath(starArt(ICON));
const WORD_D = asciiPath(WORDMARK);

export default function AsciiLogo({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      shapeRendering="crispEdges"
      aria-hidden
    >
      <path d={ICON_D} fill="#00b0f0" />
      <path d={STAR_D} fill="#ffffff" />
      <g transform={`translate(${WM_X} ${WM_Y})`}>
        <path d={WORD_D} transform={`translate(0 ${SHADOW})`} fill="#2f6591" />
        <path d={WORD_D} fill="currentColor" />
      </g>
    </svg>
  );
}
