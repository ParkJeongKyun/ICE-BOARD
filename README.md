# ICE BOARD

얼음 테마 도트 (2.5D) 1대1 게임: 오목·오셀로·체스·장기·원카드·배틀십·야구 (투수 대 타자, 홈런더비: 혼자 대회 · 친구와 온라인 1대1), 혼자 하는 테트리스. 화면은 정적 파일, 온라인은 P2P 연결 (브라우저끼리) 또는 서버로 연결 (작은 중계 서버 `relay/`).

https://board.ice-forensic.com/

## 문서

하는 법, 온라인 연결, 알려진 한계, 게임별 규칙, 야구 투구·타격 메커니즘은 문서 사이트에 있음:
https://docs.ice-forensic.com/ko/board ([ICE-DOCS](https://github.com/ParkJeongKyun/ICE-DOCS) `docs/ko/board.md`, `docs/ko/board/`, 영어는 `docs/en/board…`)

규칙 (`src/screens/Rules.tsx`의 [규칙] 화면 글)이나 야구 계산을 바꾸면 문서 사이트의 같은 내용도 함께 고침.

도트 그림 (야구 투수·타자 스프라이트 시트, 구장 배경, 기물·아이콘)을 직접 다시 찍어 넣는 법은 [ART.md](ART.md).

## 개발

```sh
npm install
npm run dev      # http://localhost:3400/
npm run dev:lan  # 같은 와이파이의 휴대폰에서도 열기
npm test         # 규칙·컴퓨터·규칙 약속 (모든 게임)·서버로 연결 (가짜 중계)·메시지 퍼징·온라인 동기화 시뮬레이션·저장
cd relay && npm install && npm run dev   # 서버로 연결 시험용 중계 서버 (ws://localhost:8787, 개발 화면이 저절로 씀)
npm run build    # 타입 검사 → 테스트 → 빌드 (dist, 상대 경로라 어디에 올려도 열림)
npm run smoke    # (빌드 뒤) 실제 브라우저로 게임마다 열고 두어 보기 (Docker 이미지 ice-board-nat-host 필요)
npm run tour     # (빌드 뒤) 화면 둘러보기 스크린샷 → nat-lab/tour/
npm run og       # (빌드 뒤) 링크 미리 보기 그림 (1200×630) → public/og/*.png, 그다음 다시 빌드
```

링크 미리 보기 (카카오톡·메신저 카드): 방장이 공유하는 링크는 게임마다 초대 페이지 `i/<게임>.html#room=번호`로, 그 페이지에 '체스 한 판 어때요?' 제목·그림 og 태그가 있고 열면 바로 본 화면으로 넘어감 (빌드 때 `scripts/invite-pages.mjs`가 만듦). og:image는 절대 주소라 배포 주소가 다르면 `ICE_SITE=https://…/ npm run build`.

## 배포

`main`에 푸시하면 테스트만 ([test.yml](.github/workflows/test.yml)). 버전 태그 (`v0.8.0`, `package.json` 버전과 같게)를 푸시하면 GitHub Actions ([deploy.yml](.github/workflows/deploy.yml))가 타입 검사 → 테스트 → 빌드 뒤 GitHub Pages에 올림 → https://board.ice-forensic.com/
(사용자 지정 도메인은 저장소 Settings → Pages, DNS는 `board` CNAME → `parkjeongkyun.github.io`). ICE 웹사이트 (www.ice-forensic.com)에서는 이 주소로 연결만 함.

```sh
npm run release            # 버전 0.9.1 → 0.9.2 (patch), 빌드·테스트 뒤 확인하면 커밋·main 푸시·태그 푸시
npm run release -- minor   # 0.9.x → 0.10.0 (규칙·통신이 바뀌어 예전 화면과 함께 못 할 때)
npm run release -- 1.0.0   # 그 버전으로
npm run release -- last     # 버전 그대로, 가장 최근 태그 (v0.9.1)를 새 커밋으로 옮겨 덮어씀
```

Docker 이미지가 없으면 `docker build -t ice-board-nat-host nat-lab/client` (Playwright). `nat-lab/`에는 NAT 종류별 P2P 연결 시험 (`run.sh`, 가상 인터넷에 STUN·시그널링 서버를 둠)도 있음.

## 구조

게임마다 한 폴더 (규칙·컴퓨터·판 화면·그림을 같이), 여러 게임이 같이 쓰는 것은 바깥에.

```
src/
  main.tsx      시작점
  app/          화면 전환 App · 저장 store · 다국어 i18n · 꾸밈 theme (+ 글꼴) · 효과음 sfx · 배경 음악 music · 단위 units
  components/   공통 부품: 확인 창 Confirm · 도트 아이콘 icons · 판 위 알림 Banner · 화면 나눠 받기 lazyLoad · Esc 겹창 escape
  engine/       판 게임 바탕: 판 그리기 boardKit (끌어 놓기 포함) · 기울인 판 view3d · 얼음 효과 iceFx · 도트 그리기 pixel ·
                컴퓨터 cpu (+ 따로 도는 일꾼 cpuWorker)
  games/
    rules.ts      공통 약속 RULES[게임]: 처음 판·수 두기·차례·승패·기록으로 다시 만들기·둘 수 있는 수 (legal)·
                  저절로 두는 수 (auto)·무를 수 없는 앞 수 (fixed), 무르기 (undoFor)
    registry.tsx  화면 등록표 GAMES: 게임마다 판 화면·이름·결과 글
    omok/ othello/ chess/ janggi/ onecard/ battleship/
                  rules.ts 규칙 · ai.ts 컴퓨터 · …Board.tsx 판 화면 · pixel.ts 도트 그림 (체스는 입체 기물 pieces3d)
    tetris/       rules.ts · TetrisGame · 그리기 draw · styles
    slash/        혼자 하는 액션: rules.ts · SlashGame · 그리기 draw · 주인공 시트 art/ (화면 틀은 tetris/styles)
    baseball/
      rules/      경기 규칙·결과 baseball · 수 만들기·읽기 moves · 컴퓨터 ai · 홈런더비 derby · 1대1 duel
      ui/         경기 화면 BaseballBoard (상태·입력) · 다시 보기 replay · 그리기 고리 drawLoop · 점수판 ScoreBoard ·
                  캔버스 그리기 draw · 부품 parts · 선수 고르기 PlayerSetup (+ PitcherPreview·setupStyles) ·
                  홈런더비 1대1 DuelBoard · styles · 글 text · common
      scene/      3D 장면: camera · 공 궤적·타구 flight · 경기장 field · render · 투수 pitcher · 타자 batter · 배트 bat · warm
      art/        도트 그림: 스프라이트 시트 PNG·칸 정보·관절 자료 · 구장 배경 stadiumBackdrop · 게임 색 palette
                  (BASEBALL 저장소 변환 스크립트가 여기에 씀, 고치는 법은 ART.md)
  screens/      첫 화면 Home · Rules · Settings · 링크 미리 보기 OgCard · 게임 아이콘 gameIcon
  match/        대전 화면 MatchView (+ matchStyles, 컴퓨터와·한 화면 둘이·온라인 같이) · AiMatch · LocalMatch · OnlineMatch ·
                홈런더비 DerbyMatch · Chat · 감정 표현 Emotes
  online/       방 Room (P2P·서버로 연결 고르기) · 조각 parts · Qr · 링크 links
  net/          온라인
                P2P 연결 room (PeerJS 방 번호) · 서버로 연결 relay (웹소켓 → relay/) · 둘의 공통 뼈대 linkBase · 연결 모양 conn ·
                이어진 길 route · 메시지 protocol · 대전 진행 session (방장 기준) · 버그 추적 telemetry
```

- 수는 모두 숫자 하나 (섞기·배치도 씨앗 숫자) → 수 기록만 주고받으면 두 쪽 판이 같아짐
- 다국어: 글 쓰는 자리에서 `L('한국어', 'English')`, 규칙·통신이 준 한국어는 `tr`
- 게임을 새로 넣으려면: `src/games/<게임>/`에 `rules.ts` (+ `ai.ts`, 판 화면) → `games/rules.ts`의 `RULES`에 한 줄 → `games/registry.tsx`에 한 칸. `tests/rules.conformance.test.ts`가 새 게임도 저절로 검사함.

## 중계 서버 (`relay/`, 서버로 연결)

Cloudflare Workers + Durable Objects (방 하나 = 객체 하나, 무료 플랜으로 충분). 두 브라우저의 웹소켓을 이어 게임 메시지를 건네주기만 하고 저장하지 않음, 쉬는 동안은 잠듦 (Hibernation).

```sh
cd relay
npm install
npx wrangler login   # 처음 한 번 (Cloudflare 계정)
npm run deploy       # → https://ice-board-relay.<계정>.workers.dev
npm run check        # 규칙 점검 (wrangler dev 띄운 뒤, 실제 서버는 npm run check -- wss://…)
```

배포한 주소를 화면 빌드에 알려 줌: 저장소 `.env.production`의 `VITE_RELAY_URL=wss://…` (비어 있으면 [서버로 연결]이 '중계 서버에 닿지 못했어요'). 받는 페이지 주소는 `relay/wrangler.jsonc`의 `ORIGINS`.
막 쓰기 막기 (무료 한도를 남이 다 써 버리지 않게): IP마다 접속 1분 20번 (`ratelimits`), 연결마다 메시지 10초 60개 (넘으면 끊음). 한도를 넘어도 무료 플랜은 그날 요청이 실패할 뿐 요금은 없음 (P2P 연결은 그대로).

## 온라인 동기화 규칙

- 방장이 기준: 판이 어긋나면 상대가 기록을 청하고 (syncReq) 방장이 기록·요청·기권 상태 전체를 보냄 (sync)
- 수·요청·답·기권에 몇 번째 판 (r), 청할 때 둔 수 (n), 판 맞추기 번호 (e)를 붙여, 엇갈려 도착한 옛 메시지를 새 판·맞춘 판에 쓰지 않음
- 둘이 동시에 청하면: 둘 다 새 판이면 바로 새 판, 아니면 방장이 정함. 무르기를 청한 뒤 답을 기다리는 동안은 둘 수 없음
- 검증: `tests/sim.test.ts`가 두 사람이 서로의 메시지가 오는 중에도 무작위로 행동하는 판을 게임마다 돌려, 메시지가 다 도착한 뒤 두 쪽 상태가 같은지 봄

## 라이선스

[MIT](LICENSE). 글꼴 (`fonts/`)은 SIL Open Font License 1.1 ([fonts/OFL.md](fonts/OFL.md)).
