/*
 * 링크 미리 보기 그림 (1200×630, 카카오톡·메신저에 링크를 보내면 뜨는 카드): 숨은 화면 #og=게임 (또는 #og=home)
 * npm run og 가 이 화면을 찍어 public/og/*.png로 둠 → 빌드하면 초대 페이지 (i/게임.html)·첫 화면의 og:image
 */
import { useEffect, useState } from 'react';
import styled from 'styled-components';
import type { GameId } from '../games/rules';
import { gameIcon } from './gameIcon';
import { PICK_ORDER, gameName } from '../games/registry';
import { isFontReady, whenFontReady } from '../games/janggi/pixel';
import { C } from '../app/theme';

/** 눈송이 자리 (고정) */
const SNOW = Array.from({ length: 70 }, (_, i) => [
  (i * 173 + 41) % 1200,
  (i * 97 + 13) % 630,
  i % 3,
]);

export default function OgCard({ kind }: { kind: GameId | 'home' }) {
  const [font, setFont] = useState(isFontReady);
  useEffect(() => whenFontReady(() => setFont(true)), []);
  // 찍는 쪽이 기다릴 수 있게: 글꼴까지 다 불러오면 표시
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!font) return;
    void document.fonts.ready.then(() => setReady(true));
  }, [font]);
  return (
    <Card data-ready={ready}>
      {SNOW.map(([x, y, k], i) => (
        <i key={i} className="snow" data-k={k} style={{ left: x, top: y }} />
      ))}
      <div className="floor" />
      {kind === 'home' ? (
        <div className="home">
          <h1>ICE BOARD</h1>
          <p className="big">얼음 도트 보드게임 · 친구와 1대1</p>
          <div className="icons">
            {PICK_ORDER.map((k) => (
              <img key={k} src={gameIcon(k, font)} alt="" />
            ))}
          </div>
          <p className="sub">
            {PICK_ORDER.map((k) => gameName(k)).join(' · ')}
          </p>
        </div>
      ) : (
        <div className="game">
          <div className="icon">
            <img src={gameIcon(kind, font)} alt="" />
          </div>
          <div className="text">
            <h1>ICE BOARD</h1>
            <p className="big">{gameName(kind)} 한 게임 어때요?</p>
            <p className="sub">링크만 누르면 바로 시작, 설치 없이</p>
          </div>
        </div>
      )}
      <p className="site">ice-forensic.com</p>
    </Card>
  );
}

const Card = styled.main`
  position: relative;
  width: 1200px;
  height: 630px;
  overflow: hidden;
  background: linear-gradient(180deg, #060d1c 0%, #0b1a36 62%, #12284c 100%);
  color: ${C.text};
  .snow {
    position: absolute;
    width: 4px;
    height: 4px;
    background: rgba(220, 240, 255, 0.5);
  }
  .snow[data-k='1'] {
    width: 6px;
    height: 6px;
    background: rgba(220, 240, 255, 0.28);
  }
  .snow[data-k='2'] {
    background: rgba(140, 200, 255, 0.35);
  }
  /* 아래 얼음판 (도트 층) */
  .floor {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 64px;
    background: repeating-linear-gradient(
      90deg,
      #2a5486 0 48px,
      #234a78 48px 96px
    );
    box-shadow:
      0 -8px 0 0 #c4ebff,
      0 -16px 0 0 #7cbfe8;
  }
  h1 {
    margin: 0;
    font-size: 104px;
    font-weight: 400;
    line-height: 1;
    color: ${C.ice};
    text-shadow:
      0 8px 0 ${C.iceDeep},
      0 16px 0 #2f6591;
  }
  .big {
    margin: 44px 0 0;
    font-size: 58px;
    line-height: 1.2;
    color: #ffffff;
  }
  .sub {
    margin: 22px 0 0;
    font-size: 30px;
    color: ${C.sub};
  }
  .site {
    position: absolute;
    right: 40px;
    bottom: 86px;
    margin: 0;
    font-size: 24px;
    color: ${C.faint};
  }
  img {
    image-rendering: pixelated;
  }
  .game {
    position: absolute;
    inset: 0 0 64px;
    display: flex;
    align-items: center;
    gap: 64px;
    padding: 0 72px;
  }
  .icon {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 400px;
    height: 330px;
    background: ${C.panel};
    box-shadow:
      0 -8px 0 0 #c4ebff,
      0 8px 0 0 #5d8fbf,
      -8px 0 0 0 #c4ebff,
      8px 0 0 0 #5d8fbf,
      0 24px 0 0 #040a16;
    img {
      width: 360px;
      height: 270px;
    }
  }
  .home {
    position: absolute;
    inset: 0 0 64px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    .big {
      margin-top: 36px;
      font-size: 50px;
    }
    .icons {
      display: flex;
      gap: 20px;
      margin-top: 44px;
      /* 9개가 1200 안에: 아이콘 (40×30)을 2배로 */
      img {
        width: 80px;
        height: 60px;
        padding: 12px;
        background: ${C.panel};
        box-shadow: 0 0 0 4px #5d8fbf;
      }
    }
    .sub {
      margin-top: 30px;
      font-size: 26px;
    }
  }
`;
