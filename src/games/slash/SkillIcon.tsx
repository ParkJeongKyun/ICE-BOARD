import { skillIconStyle, type SkillIconId } from './skillIcons';
/** 이름은 옆의 텍스트가 전달하므로 아이콘은 장식으로 처리. 카드와 HUD가 같은 시트를 쓴다. */
export function SkillIcon({ id }: { id: SkillIconId }) {
  return (
    <span
      className="skill-icon"
      data-skill={id}
      aria-hidden="true"
      style={skillIconStyle(id)}
    />
  );
}
