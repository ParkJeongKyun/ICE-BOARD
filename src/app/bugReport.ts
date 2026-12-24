/*
 * 버그 제보: GitHub 이슈 양식 (.github/ISSUE_TEMPLATE/bug_report.yml)을 새 창으로 열고, 환경·판 기록을 미리 채움
 * - 환경: 버전, 규칙·통신 버전, 브라우저, 화면 크기·배율, 언어, 터치, 타이밍 보정
 * - 판 기록: 컴퓨터와 하던 마지막 판 (게임·난이도·내 쪽·수 기록, 길면 뒤쪽만) → 같은 판을 다시 돌려 볼 수 있음
 * 이름 같은 개인 정보는 넣지 않음. 주소가 너무 길면 GitHub이 못 열어서 기록은 뒤에서부터 잘라 넣음
 */
import { PROTOCOL } from '../net/protocol';
import { getLang } from './i18n';
import { timingOffset } from './timing';

const REPO = 'https://github.com/ParkJeongKyun/ICE-BOARD';
/** 미리 채우는 글의 최대 길이 (주소 전체가 8천 자쯤을 넘으면 GitHub이 열지 못함) */
const MAX_GAME = 4000;

/** 컴퓨터와 하던 마지막 판 (저장된 기록 그대로) */
function lastGame(): string {
  try {
    const v = JSON.parse(
      localStorage.getItem('ice-board/save/ai') ?? 'null'
    ) as {
      kind?: string;
      level?: string;
      me?: number;
      moves?: number[];
      rv?: number;
    } | null;
    if (!v || !Array.isArray(v.moves)) return '';
    const head = `game=${v.kind} level=${v.level} me=${v.me} rule=${v.rv ?? 0} moves=${v.moves.length}`;
    // 수는 36진수로 짧게 점 (.)으로 이음 (쉼표·말줄임표는 주소에서 몇 배로 늘어남), 길면 뒤쪽 (최근 수)만
    let moves = v.moves.map((m) => m.toString(36)).join('.');
    if (moves.length > MAX_GAME) moves = '...' + moves.slice(-MAX_GAME);
    return `${head}\n${moves}`;
  } catch {
    return '';
  }
}

/** 환경 한 덩어리 */
function environment(): string {
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return [
    `ICE BOARD v${__APP_VERSION__} (protocol ${PROTOCOL})`,
    navigator.userAgent,
    `screen ${innerWidth}×${innerHeight} @${devicePixelRatio}x · ${touch ? 'touch' : 'mouse'}`,
    `lang ${getLang()} · timing offset ${timingOffset()}ms`,
  ].join('\n');
}

/** 새 이슈 주소 (양식의 칸 id로 미리 채움) */
export function bugReportUrl() {
  const q = new URLSearchParams({
    template: 'bug_report.yml',
    environment: environment(),
    game: lastGame(),
  });
  return `${REPO}/issues/new?${q}`;
}

/** 버그 제보 창 열기 */
export const openBugReport = () =>
  window.open(bugReportUrl(), '_blank', 'noopener,noreferrer');
