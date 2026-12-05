/*
 * 판 위 큰 글 (체크!·체크메이트!·오목!): 얼음 덩어리 글자, 크게 내려앉았다 사라짐
 * const [banner, say, hush] = useBanner();  say('체크!');  say('체크메이트!', true);  그리고 banner를 판 위에 둠 (부모는 position: relative)
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import styled, { keyframes } from 'styled-components';

export function useBanner(): [
  ReactNode,
  (text: string, big?: boolean) => void,
  () => void,
] {
  const [banner, setBanner] = useState<{
    text: string;
    big: boolean;
    key: number;
  } | null>(null);
  const say = useCallback(
    (text: string, big = false) =>
      setBanner({ text, big, key: performance.now() }),
    []
  );
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), banner.big ? 2400 : 1100);
    return () => clearTimeout(t);
  }, [banner]);
  const node = banner && (
    // 이름표 (key)는 앞말을 붙여 같은 자리의 다른 것 (예: 야구 구속 표시, 같은 때 만든 시각)과 절대 겹치지 않게
    //  (겹치면 지난 글이 지워지지 않고 겹겹이 쌓임)
    <Text key={`banner-${banner.key}`} data-big={banner.big} role="status">
      {banner.text}
    </Text>
  );
  const hush = useCallback(() => setBanner(null), []);
  return [node, say, hush];
}

const bannerIn = keyframes`
  0% { opacity: 0; transform: translate(-50%, -50%) scale(1.8); }
  12% { opacity: 1; transform: translate(-50%, -50%) scale(0.92); }
  20% { transform: translate(-50%, -50%) scale(1.04); }
  28%, 80% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -62%) scale(1); }
`;
const shimmer = keyframes`
  0%, 100% { color: #e9f7ff; }
  50% { color: #ffffff; }
`;
const Text = styled.div`
  position: absolute;
  left: 50%;
  top: 30%;
  z-index: 9;
  pointer-events: none;
  /* 판보다 넓으면 줄여서, 그래도 길면 (영어 결과 글) 두 줄로: 좁은 휴대폰에서 잘리지 않게
     cqw는 판 틀 (container), 없으면 화면 너비 기준 */
  width: max-content;
  max-width: 94%;
  text-align: center;
  line-height: 1.3;
  font-size: min(2.2em, 8cqw);
  color: #e9f7ff;
  /* 짙은 테두리 (밝은 얼음판 위에서도 읽히게) + 아래로 두 겹 얼음 두께 */
  text-shadow:
    -2px 0 0 #0b2440,
    2px 0 0 #0b2440,
    0 -2px 0 #0b2440,
    0 2px 0 #0b2440,
    -2px 2px 0 #0b2440,
    2px 2px 0 #0b2440,
    -2px -2px 0 #0b2440,
    2px -2px 0 #0b2440,
    0 4px 0 #7cc4f2,
    0 6px 0 #2f6591,
    0 8px 0 #0b2440;
  animation:
    ${bannerIn} 1.1s steps(18) forwards,
    ${shimmer} 0.4s steps(2) infinite;
  &[data-big='true'] {
    font-size: min(3em, 9.5cqw);
    animation:
      ${bannerIn} 2.4s steps(30) forwards,
      ${shimmer} 0.4s steps(2) infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    &,
    &[data-big='true'] {
      animation: none;
    }
    transform: translate(-50%, -50%);
  }
`;
