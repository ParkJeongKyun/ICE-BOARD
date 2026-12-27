# 도트 그림 고치기

게임 안 도트 그림이 어디서 오는지, 직접 다시 찍어서 넣으려면 무엇을 바꾸면 되는지.

## 한눈에

| 그림 | 어디에 | 형식 | 손으로 고치기 |
| --- | --- | --- | --- |
| 야구 투수 (폼 4가지) | `src/games/baseball/art/overhand-sheet.png` · `threequarter-sheet.png` · `side-sheet.png` · `under-sheet.png` | PNG 스프라이트 시트 + 칸 정보 `.ts` | 쉬움 (PNG만 바꾸면 됨) |
| 야구 타자·번트 | `src/games/baseball/art/batter-sheet.png` (`batter-body-sheet.png`는 시험용, 주소에 `?batter=body`) · `bunt-sheet.png` | PNG 스프라이트 시트 + `batterSprite.ts` · `buntSprite.ts` | 쉬움 (손 자리가 바뀌면 `.ts`도) |
| 야구 구장 먼 배경 (펜스·관중석) | `src/games/baseball/art/stadiumBackdrop.ts` | 팔레트 번호를 base64로 | 어려움 (아래 참고) |
| 야구 잔디·흙·마운드 · 공 | `src/games/baseball/scene/field.ts` (`stadium()`) · `flight.ts` (`drawBall`) | 코드로 계산해 그림 | 색은 코드의 색값, 모양은 코드 |
| 야구 게임 색 (유니폼·모자·글러브·배트 등 빛깔 단계) | `src/games/baseball/art/palette.ts` (`RAMP`) | 색값 목록 | 쉬움 (색만 바꾸면 입체 투수·배트에 바로, 영상 그림은 BASEBALL 스크립트로 다시 칠할 때) |
| 체스 기물 모양 | `src/games/chess/pixel.ts` (+ 입체 `pieces3d.ts`) | 글자 그림 (`#` 몸 · `o` 무늬) | 쉬움 |
| 감정 표현 | `src/match/emotePixel.ts` | 16×16 글자 그림 (글자 하나 = 한 칸, 위 `PAL`이 색) | 쉬움 |
| 단추 아이콘 (닫기·3D·평면·말풍선) | `src/components/icons.tsx` | 9×9 글자 그림 (`#` 칠함) | 쉬움 |
| 오목·오셀로 돌, 판 | `src/engine/pixel.ts` | 코드로 계산 (`PAL`이 색) | 색만 쉬움 |
| 장기 말 | `src/games/janggi/pixel.ts` | 글꼴 글자 (楚·漢 등) + 코드 | 색·모양은 코드 |
| 배틀십 | `src/games/battleship/pixel.ts` | 코드 | 코드 |
| 슬래시 서바이벌 주인공 (서기·겨눔·달리기·베기·칼 세우기·납도·맞음·쓰러짐 59장) | `src/games/slash/art/hero-sheet.png` + 칸 정보 `heroSheet.ts` | PNG 시트 (`tools/slash-hero/make.py`가 도트 시안 `tools/slash-hero/src/sprites.png`를 잘라 옮김, 시트 한 점 = 게임 점의 0.6배) | 쉬움 (시안 PNG를 고치고 스크립트를 다시 돌림, 아래 참고) |
| 슬래시 서바이벌 도깨비 (방망이 든 붉은 도깨비 · 불덩이를 쏘는 보라 도깨비) | `src/games/slash/draw.ts` (`ONI_TOP` · `IMP_TOP` · `ONI_LEGS`, 불덩이는 `drawFire`) | 글자 그림 (위 `INK`가 색) | 쉬움 |
| 첫 화면 게임 아이콘 | `src/screens/gameIcon.ts` | 코드로 점을 찍음 (40×30) | 코드 |
| 글꼴 | `fonts/Galmuri11.woff2` | 도트 글꼴 (화면에 쓰는 글자만 `npm run dev`·`build` 때 `src/app/ui-font.woff2`로 잘라 냄) | 글꼴 파일 교체 |

## 야구 스프라이트 시트 다시 찍기

투수·타자는 실제 영상에서 뽑은 도트 그림이에요 (영상 → 도트 변환은 BASEBALL 저장소 스크립트, 파일 맨 위 주석에 어느 스크립트인지 적혀 있음).
도트 그림과 칸 정보는 모두 `src/games/baseball/art/`에 있어요. 시트 PNG만 다시 그려 같은 이름으로 덮어쓰면 게임에 그대로 나와요.
칸 정보 파일 이름은 아래 표에 있어요 (모두 `art/` 안).

### 시트 규칙

- 칸 (한 장) 크기가 모두 같고, 왼쪽 위부터 오른쪽으로 한 줄에 `cols`장 (모두 10장), 다 차면 다음 줄
- 배경은 투명 (알파), 칸 사이 여백 없음
- 그림 점 하나 = 게임 화면 점 하나 (경기장은 240×180 점을 화면 크기에 맞춰 키움). 늘리거나 줄이지 않고 그대로 그림
- 색은 자유지만, 지금 시트는 게임 색에 맞춰 다시 칠한 색이라 비슷한 색을 쓰면 경기장과 어울려요

| 시트 | 칸 크기 (가로×세로) | 장 수 | 공을 놓는 장 | 칸 정보 파일 |
| --- | --- | --- | --- | --- |
| `overhand-sheet.png` | 38×50 | 79 | 51 | `overhandSprite.ts` (`OVERHAND_SHEET`) |
| `threequarter-sheet.png` | 59×56 | 176 | 105 | `threeQuarterMocap.ts` (`THREE_QUARTER_SHEET`) |
| `side-sheet.png` | 62×65 | 82 | 48 | `sideMocap.ts` (`SIDE_SHEET`) |
| `under-sheet.png` | 41×53 | 126 | 73 (기다리는 자세는 12장째부터) | `underMocap.ts` (`UNDER_SHEET`) |
| `batter-sheet.png` | 133×226 | 127 | 맞히는 장 96 | `batterSprite.ts` (`BATTER_SHEET`) |
| `bunt-sheet.png` | 150×213 | 111 | 대는 장 102 | `buntSprite.ts` (`BUNT_SHEET`) |

장 번호는 0부터, 왼쪽 위 칸이 0이에요.

### 칸 정보 (`.ts`)의 뜻

그림만 바꾸고 아래 자리가 그대로면 `.ts`는 손대지 않아도 돼요.

- `pivot` (투수): 디딤발 신발 바닥 (칸 안 점). 이 점이 투수판 앞에 놓여요. 발 위치를 옮겨 그렸으면 같이 바꿈
- `hand` (투수): 공을 놓는 장에서 던지는 손 (칸 안 점). 공이 여기서 출발해요
- `dx` (투수): 장마다 옆으로 옮기는 양 (화면 점). 영상에서 몸이 옆으로 흘러간 것을 바로잡는 값
- `release` · `setFrame` (투수): 공을 놓는 장 · 기다리는 자세 장
- `feet` · `hands` · `wrists` (타자·번트): 발 바닥 · 손 (칸 안 점). 맞는 순간 게임이 배트를 손에서부터 그림
- `stance` · `stride` · `swing` · `contact` · `finish` (타자·번트): 동작 구간의 장 번호

장 수를 바꾸면 (더 그리거나 빼면) `count` · 공을 놓는 장 · `dx` 길이를 맞춰야 해요.
스리쿼터·사이드암·언더핸드는 장 수가 관절 자료 (`…_FRAMES`) 길이로 정해지니, 장 수를 바꿀 때는 말해 주세요 (관절 자료도 같이 손봐야 함).

### 고치는 차례 (Aseprite 예)

1. `src/games/baseball/art/overhand-sheet.png`를 열고 **File → Import Sprite Sheet**: 칸 크기 (위 표, 예: 38×50)로 나눠 장면으로 불러옴
2. 장마다 다시 찍기 (칸 크기는 그대로, 발 바닥 위치는 되도록 그대로)
3. **File → Export Sprite Sheet**: Layout은 By Rows, Columns 10, Border·Spacing·Padding 0, Trim 끔 → 같은 이름으로 저장
4. `npm run dev` → http://localhost:3400/ → 야구 → 컴퓨터와 하기: 선수 고르기 창의 미리 보기에서 바로 보여요 (폼을 바꾸며 확인, 공이 손에서 나오는지도)

Aseprite가 아니어도 칸 격자를 맞출 수 있는 도구면 돼요 (Piskel · LibreSprite 등).

### 주의

- BASEBALL 저장소의 변환 스크립트를 다시 돌리면 이 PNG·`.ts`를 덮어써요. 손으로 고친 시트는 그 스크립트로 다시 만들지 않거나, 고친 PNG를 BASEBALL 쪽에도 보관
- 주소에 `?pitcher=rig`를 붙이면 영상 그림 대신 원래 입체 투수로 그려서 비교해 볼 수 있어요
- `tools/doc-figures/` (`npm run dev` → http://localhost:3400/tools/doc-figures/)는 문서용 그림을 게임 그리기 함수로 만들어요. 시트를 바꿨으면 문서 그림도 여기서 다시 받으면 돼요

## 슬래시 서바이벌 주인공 다시 그리기

주인공은 도트 시안 한 장 (`tools/slash-hero/src/sprites.png`, 512×512, 왼쪽을 보는 장면 66장)에서 나와요.
시안 원본은 저장소에 올리지 않으니, 따로 보관한 그림을 그 자리에 놓고 스크립트를 돌려요.
`make.py`가 장마다 잘라 좌우를 뒤집고 (게임 그림은 오른쪽을 봄), 발 자리를 맞춰 `hero-sheet.png` · `heroSheet.ts`를 만들어요.

- 그림만 고칠 때: `sprites.png`에서 장의 자리 (스크립트의 `BOX`)를 그대로 두고 점만 다시 찍은 뒤 스크립트를 돌림
- 장을 옮기거나 더 그렸으면: `BOX` (시안 안 자리) · `ANIM` (동작마다 장 차례) · `PIN` (발 자리)을 같이 고침
- 장마다 얼마나 오래, 어떤 차례로 보일지는 `src/games/slash/draw.ts`의 차례표 (`IDLE` · `READY` · `AFTER` · `BURST` · `FALL` 등, 한 줄 = 장·길이 ms·발이 뜬 높이)
- 주인공 크기는 `draw.ts`의 `HERO_DOT` (시트 한 점 = 캔버스 3점)

```sh
python3 -m venv .venv && .venv/bin/pip install pillow numpy     # 처음 한 번
.venv/bin/python tools/slash-hero/make.py                        # 시트 다시 만들기
.venv/bin/python tools/slash-hero/make.py look.png               # + 동작별로 늘어놓은 확인용 그림 (발 자리 · 겹쳐 본 칸)
```

게임 안 모습은 `npm run dev` → http://localhost:3400/tools/slash-hero/ 에서 확인해요.
정해 둔 한 판 (들어옴 → 겨눔 → 돌진 → 납도 → 깨짐 → 헛침 → 이동 → 맞음 → 쓰러짐)을 게임 그리기 함수로 그려 때마다 한 칸씩 늘어놓아요 (`?from=1800&to=3600&step=50`처럼 붙이면 그 사이만 촘촘히).

첫 화면 미리보기 (`src/screens/preview/slash.webp` · `slash-still.webp`)도 같은 페이지로 찍어요.
`?clip=씨앗&part=0`~`4`를 열면 저절로 노는 판이 0.1초마다 한 장씩 (500×375, 한 번에 16장) 늘어서니, 화면을 찍어 장마다 잘라 `img2webp -loop 0 -lossy -q 55 -m 6 -d 100`으로 묶어요 (멈춘 그림은 그중 한 장을 `cwebp -q 82`로). 지금 것은 씨앗 5의 앞 76장, 멈춘 그림은 46번째 장.

## 구장 먼 배경 (`stadiumBackdrop.ts`)

펜스·관중석·땅 무늬는 팔레트 색 번호를 base64로 묶은 자료라 손으로 고치기 어려워요.
그림으로 고치려면 BASEBALL 저장소 `dodger/d01_backdrop.py` (땅은 `d03_ground_game.py`)가 쓰는 PNG를 고친 뒤 스크립트로 다시 만들어요.
PNG를 게임이 바로 읽도록 바꿀 수도 있어요 (필요하면 말해 주세요).

## 글자 그림 (체스 기물·감정 표현·아이콘)

파일 안의 문자열 줄이 그대로 그림이에요. 글자 하나가 한 칸이고, 어느 글자가 어느 색인지는 파일 위 `PAL`에 있어요.

```ts
// icons.tsx: 닫기 X (9×9, # 칠함)
close: [
  '#.......#',
  '##.....##',
  ...
],
```

줄 길이 (가로 칸 수)와 줄 수는 그대로 두고 글자만 바꾸면 돼요. 감정 표현은 번호가 온라인으로 오가니 차례는 바꾸지 않음.
