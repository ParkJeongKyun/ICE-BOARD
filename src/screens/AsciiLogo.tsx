/*
 * 첫 화면 제목: ICE DOCS 첫 화면처럼 반 블록 문자 (▀▄█)로 그린 아스키 로고 (ICE 아이콘 + 'BOARD')
 * - 블록 문자는 기기마다 대체 글꼴로 그려져 폭이 어긋나서 글자 대신 SVG 사각형으로 그림 (ICE·ICE DOCS와 같은 방식)
 * - 아이콘은 ICE 로고 그대로, 'BOARD'는 Arial을 ICE DOCS의 'DOCS'와 같은 굵기로 변환
 * - ICE DOCS처럼: 들어오면 한 번 얼었다 녹고, 마우스를 올리면 도트로 얼어붙어 고드름에서 물방울, 누르면 와르르 부서짐 (iceFreeze)
 */
import { useEffect, useRef } from 'react';
import styled from 'styled-components';
import { attachIceFreeze, type IceCell } from './iceFreeze';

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

const STAR = starArt(ICON);
const ICON_D = asciiPath(ICON);
const STAR_D = asciiPath(STAR);
const WORD_D = asciiPath(WORDMARK);

/** 아스키 아트의 채워진 반 칸 → 얼음 효과의 칸 (dx, dy: 칸 단위 위치) */
const asciiCells = (
  text: string,
  type: IceCell['type'],
  dx = 0,
  dy = 0
): IceCell[] =>
  text
    .split('\n')
    .flatMap((line, row) =>
      [...line].flatMap((ch, col) =>
        ([0, 1] as const)
          .filter((half) => HALVES[ch]?.[half])
          .map((half) => ({ x: col + dx, y: row * 2 + half + dy, type }))
      )
    );
// 얼어붙는 칸: 아이콘 바탕, 별, 글자 (그림자는 제외)
const CELLS = [
  ...asciiCells(ICON, 1),
  ...asciiCells(STAR, 2),
  ...asciiCells(WORDMARK, 3, WM_X / CW, WM_Y / PH),
];

export default function AsciiLogo() {
  const frost = useRef<HTMLCanvasElement>(null);
  useEffect(
    () =>
      frost.current
        ? attachIceFreeze(frost.current, {
            host: (c) => c.parentElement,
            layout(c) {
              const svg = c.parentElement?.querySelector('svg');
              if (!svg) return null;
              const boxRect = c.parentElement!.getBoundingClientRect();
              const svgRect = svg.getBoundingClientRect();
              // SVG 좌표 → 화면 px, 고드름과 물방울이 그려질 여유
              const k = svgRect.width / VIEW_W;
              const uy = PH * k;
              const pad = 10 * uy;
              return {
                left: svgRect.left - boxRect.left - pad,
                top: svgRect.top - boxRect.top - pad,
                width: svgRect.width + pad * 2,
                height: svgRect.height + pad * 2,
                cells: CELLS,
                ux: CW * k,
                uy,
                ox: pad,
                oy: pad,
              };
            },
            intro: true,
          })
        : undefined,
    []
  );
  return (
    <Box>
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        shapeRendering="crispEdges"
        aria-hidden
      >
        <path d={ICON_D} fill="#00b0f0" />
        <path d={STAR_D} fill="#ffffff" />
        <g transform={`translate(${WM_X} ${WM_Y})`}>
          <path
            d={WORD_D}
            transform={`translate(0 ${SHADOW})`}
            fill="#2f6591"
          />
          <path d={WORD_D} fill="currentColor" />
        </g>
      </svg>
      <canvas ref={frost} className="frost" aria-hidden />
    </Box>
  );
}

/** 로고와 얼음 효과 캔버스를 겹치는 상자 (탭·길게 누르기 표시 끔) */
const Box = styled.span`
  position: relative;
  display: block;
  /* 폭으로 크기를 정하고 높이는 그림 비율대로 (상자와 그림이 꼭 맞아야 얼음이 제자리에 그려짐) */
  width: min(26rem, 100%);
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  -webkit-touch-callout: none;
  svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }
  .frost {
    position: absolute;
    z-index: 1;
    pointer-events: none;
  }
`;
