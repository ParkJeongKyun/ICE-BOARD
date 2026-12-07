/*
 * 대전 화면의 나가기 (MatchView가 넣어 줌): 판 위에 뜬 창 (야구 선수 고르기 등)이 화면 전체를 덮어도 그 창에서 나갈 수 있게
 */
import { createContext } from 'react';

export const LeaveContext = createContext<(() => void) | null>(null);
