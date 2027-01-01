import atlas from './art/world/skill-icons.webp';
import { LINE, type Upgrade } from './rules';
export type SkillIconId = Upgrade | 'frozen' | 'boss';
export const SKILL_ICON_CELLS = {
  ki: 0,
  flow: 1,
  surge: 2,
  stride: 3,
  edge: 4,
  draw: 5,
  frost: 6,
  swift: 7,
  gust: 8,
  shard: 9,
  heart: 10,
  chain: 11,
  smash: 12,
  frenzy: 13,
  sword: 14,
  volley: 15,
  range: 16,
  rain: 17,
  parry: 18,
  stance: 19,
  reflect: 20,
  mirror: 21,
  frozen: 22,
  boss: 23,
} as const satisfies Record<SkillIconId, number>;
export const skillAtlasImage =
  typeof Image === 'undefined'
    ? null
    : Object.assign(new Image(), { src: atlas });
export const skillAccent = (id: Upgrade) => {
  const line = LINE[id];
  // 밝은 카드 위에 쓰는 글자색이라 짙게
  return line === 'rush' ? '#7a4f12' : line === 'guard' ? '#9a3f2e' : '#1f6f7c';
};
export function skillIconStyle(id: SkillIconId) {
  const cell = SKILL_ICON_CELLS[id];
  return {
    backgroundImage: `url(${atlas})`,
    backgroundSize: '600% 400%',
    backgroundPosition: `${((cell % 6) / 5) * 100}% ${(Math.floor(cell / 6) / 3) * 100}%`,
    backgroundRepeat: 'no-repeat',
    imageRendering: 'pixelated' as const,
  };
}
