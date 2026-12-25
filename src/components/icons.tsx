/*
 * 도트 아이콘 (SVG, 9×9 칸을 네모로 찍음 → 화면 글꼴처럼 또렷): 닫기 X·3D 정육면체·평면 판·말풍선·보내기
 * IconButton: 글 없이 아이콘만 있는 정사각 단추 (aria-label·title로 이름)
 */
import type { ReactNode, Ref } from 'react';
import styled from 'styled-components';
import { Button } from '../app/theme';

/** 그림 한 줄씩: '#' 칠함 */
const PIX: Record<string, string[]> = {
  close: [
    '#.......#',
    '##.....##',
    '.##...##.',
    '..##.##..',
    '...###...',
    '..##.##..',
    '.##...##.',
    '##.....##',
    '#.......#',
  ],
  // 정육면체 (3D로 보기)
  cube: [
    '...###...',
    '.##...##.',
    '#.......#',
    '###...###',
    '#..###..#',
    '#...#...#',
    '#...#...#',
    '.##.#.##.',
    '...###...',
  ],
  // 위에서 본 판 (평면으로 보기)
  flat: [
    '#########',
    '#...#...#',
    '#...#...#',
    '#...#...#',
    '#########',
    '#...#...#',
    '#...#...#',
    '#...#...#',
    '#########',
  ],
  chat: [
    '.#######.',
    '#.......#',
    '#.#.#.#.#',
    '#.......#',
    '.######.#',
    '......#.#',
    '.......##',
    '........#',
    '.........',
  ],
  send: [
    '#........',
    '###......',
    '#.###....',
    '#...###..',
    '#.....###',
    '#...###..',
    '#.###....',
    '###......',
    '#........',
  ],
};
export type IconName = keyof typeof PIX;

export function Icon({
  name,
  size = '1.1em',
}: {
  name: IconName;
  size?: string;
}) {
  const rows = PIX[name];
  return (
    <svg
      viewBox="0 0 9 9"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden="true"
      fill="currentColor"
    >
      {rows.flatMap((r, y) =>
        [...r].map((c, x) =>
          c === '#' ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />
          ) : null
        )
      )}
    </svg>
  );
}

/** 아이콘만 있는 단추 (글은 aria-label·title로) */
export function IconButton({
  icon,
  label,
  onClick,
  className,
  children,
  ref,
}: {
  ref?: Ref<HTMLButtonElement>;
  icon: IconName;
  label: string;
  onClick: () => void;
  className?: string;
  /** 아이콘 옆 작은 표시 (새 글 수 등) */
  children?: ReactNode;
}) {
  return (
    <Square
      $tone="ghost"
      ref={ref}
      className={className}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <Icon name={icon} />
      {children}
    </Square>
  );
}

const Square = styled(Button)`
  min-width: 2.6em;
  padding: 0 0.6em;
`;
