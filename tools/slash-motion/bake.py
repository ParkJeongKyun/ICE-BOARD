"""
슬래시 서바이벌 적·검·아이콘·배경 그림 만들기: 큰 원본 (tools/slash-motion/source/) → 게임이 쓰는 작은 그림 (src/games/slash/art/)

  python3 -m venv .venv && .venv/bin/pip install pillow numpy   (처음 한 번)
  .venv/bin/python tools/slash-motion/bake.py            그림 만들기
  .venv/bin/python tools/slash-motion/bake.py look.png   + 적 자세를 늘어놓은 확인용 그림

- source/: 생성한 원본 그대로 (club·shot·slam·boss.png = 24자세 시트 1774×887, courtyard-original · flying-sword-original · skill-icons-original.png)
  (원본은 저장소에 올리지 않음: 따로 보관한 것을 이 자리에 놓고 돌림)
- 적: 시트를 가로 8 × 세로 3칸으로 보고 칸마다 그림이 있는 자리를 찾아, 게임 키 (HEIGHT, 주인공과 같은 0.6게임 점짜리 도트)에 맞춰 줄이고 공통 28색 (PALETTE)으로 옮김
  → art/enemies/<종류>.png (한 점 = 게임의 한 도트, 가로 6 × 세로 4칸) + frameMap.ts (칸 자리와 발 기준점)
  자세마다 배율을 바꾸지 않음 (선 자세 넷의 평균 키가 HEIGHT가 되는 한 배율): 머리·어깨·무기의 점 크기가 일정
- 검: 칼이 있는 자리 (SWORD)만 게임 화면 크기 (길이 30게임 점 = 캔버스 150점)로 → art/world/flying-sword.png
- 아이콘: 6 × 4칸 시트를 절반 크기 (한 칸 128점)로 → art/world/skill-icons.webp (카드에 64점, 화면 배율 2배까지 제 크기)
- 배경: 크기는 그대로 (화면에 거의 제 크기로 쓰임), 저장 방식만 → art/world/courtyard.webp (눈에 띄지 않는 만큼만 덜어 냄)
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
SRC = HERE / 'source'
OUT = HERE / '../../src/games/slash/art'

KINDS = ['club', 'shot', 'slam', 'boss']
# 게임 안 키 (도트): 선 자세 넷의 평균 높이가 이만큼 되게 줄임
HEIGHT = {'club': 52, 'shot': 57, 'slam': 65, 'boss': 112}
# 공통 28색 (스모크 검사 nat-lab/smoke.mjs가 #ece0ca로 적을 찾음: 네 종류에 다 쓰이고 배경·주인공에는 없는 색)
PALETTE = [
    '#181923', '#292b39', '#363e52', '#4c5870', '#75839a', '#33303b', '#4b454e', '#69616b', '#472b38', '#743a46',
    '#a64c50', '#cb6b5b', '#e69a75', '#69543e', '#a67e4e', '#d6b57d', '#8f8a91', '#bab4b0', '#d6c8b0', '#ece0ca',
    '#fff2dc', '#243f46', '#3d666b', '#6e9993', '#a6c9ba', '#9a603e', '#e0a159', '#ffe4a0',
]
RGB = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in PALETTE])
# 이보다 옅은 점은 비움 (반투명 가장자리를 없앰)
SOLID = 180
# 자세 그림 둘레의 빈 테 (얼음막·번쩍임이 가장자리에서 잘리지 않게)
PAD = 2
# 만든 시트의 칸 배열
COLS = 6
# 검: 원본에서 칼이 있는 자리 (x, y, w, h)와 게임 화면에서의 크기 (캔버스 점)
SWORD = {'box': (254, 270, 1541, 244), 'size': (150, 24)}
ICON_CELL = 128


def half_up(v):
    """반올림 (.5는 올림: 자바스크립트의 Math.round와 같게)"""
    return int(np.floor(v + 0.5))


def bounds(a):
    """시트 (RGBA)의 24칸마다: 그림이 있는 자리 (x, y, w, h)와 발 기준점 (ax: 몸통 가운데, ay: 맨 아래)"""
    h, w = a.shape[:2]
    solid = a[..., 3] >= SOLID
    out = []
    for i in range(24):
        left, right = half_up((i % 8) * w / 8), half_up((i % 8 + 1) * w / 8)
        top, bottom = half_up((i // 8) * h / 3), half_up((i // 8 + 1) * h / 3)
        ys, xs = np.nonzero(solid[top:bottom, left:right])
        if not len(xs):
            raise SystemExit(f'{i}번째 칸이 비어 있음')
        x0, x1, y0, y1 = left + xs.min(), left + xs.max(), top + ys.min(), top + ys.max()
        # 발이 아니라 몸통의 무게 가운데: 든 발이 몸 전체를 옆으로 끌지 않게
        rows = np.arange(half_up(y0 + (y1 - y0) * 0.4), int(np.ceil(y0 + (y1 - y0) * 0.7)))
        rows = rows[rows < y0 + (y1 - y0) * 0.7]
        _, bx = np.nonzero(solid[rows[0]:rows[-1] + 1, x0:x1 + 1])
        ax = half_up((bx + x0).mean() - x0)
        out.append((int(x0), int(y0), int(x1 - x0 + 1), int(y1 - y0 + 1), ax, int(y1 - y0 + 1)))
    return out


def shrink(a, box, scale):
    """한 자세를 scale배로 (가장 가까운 점을 그대로 집음: 캔버스의 drawImage와 같은 방식), 28색으로"""
    x, y, w, h, ax, ay = box
    dw, dh = w * scale, h * scale
    W, H = int(np.ceil(dw)) + PAD * 2, int(np.ceil(dh)) + PAD * 2
    # 칸 가운데가 원본의 어느 점에 떨어지는지 (꼭 경계에 떨어지면 앞쪽 점: 캔버스가 그렇게 집음)
    cx, cy = np.arange(W) + 0.5 - 1e-4 - PAD, np.arange(H) + 0.5 - 1e-4 - PAD
    sx = np.clip(np.floor(cx / scale).astype(int), 0, w - 1)
    sy = np.clip(np.floor(cy / scale).astype(int), 0, h - 1)
    pic = a[y:y + h, x:x + w][sy][:, sx].astype(float)
    # 그림 자리 밖은 비우고, 걸친 가장자리 칸은 걸친 만큼만
    cover = lambda n, d: np.clip(np.minimum(np.arange(n) + 1, PAD + d) - np.maximum(np.arange(n), PAD), 0, 1)
    alpha = pic[..., 3] * np.outer(cover(H, dh), cover(W, dw))
    rgb = pic[..., :3]
    d = 2 * (rgb[..., None, 0] - RGB[:, 0]) ** 2 + 3 * (rgb[..., None, 1] - RGB[:, 1]) ** 2 + (rgb[..., None, 2] - RGB[:, 2]) ** 2
    out = np.zeros((H, W, 4), np.uint8)
    on = np.round(alpha) >= SOLID
    out[on, :3] = RGB[d.argmin(-1)][on]
    out[on, 3] = 255
    return out, half_up(PAD + ax * scale), half_up(PAD + ay * scale)


def enemies(look=None):
    meta = {}
    sheets = {}
    for kind in KINDS:
        a = np.array(Image.open(SRC / f'{kind}.png').convert('RGBA'))
        boxes = bounds(a)
        scale = HEIGHT[kind] / half_up(sum(b[3] for b in boxes[:4]) / 4)
        frames = [shrink(a, b, scale) for b in boxes]
        cw, ch = max(f[0].shape[1] for f in frames), max(f[0].shape[0] for f in frames)
        rows = -(-len(frames) // COLS)
        sheet = np.zeros((rows * ch, COLS * cw, 4), np.uint8)
        rects = []
        for i, (pic, ax, ay) in enumerate(frames):
            x, y = (i % COLS) * cw, (i // COLS) * ch
            sheet[y:y + pic.shape[0], x:x + pic.shape[1]] = pic
            rects.append({'x': x, 'y': y, 'w': pic.shape[1], 'h': pic.shape[0], 'ax': ax, 'ay': ay})
        save_palette(sheet, OUT / f'enemies/{kind}.png')
        meta[kind] = {'width': sheet.shape[1], 'height': sheet.shape[0], 'frames': rects}
        sheets[kind] = sheet
    body = ',\n'.join(
        f'  {k}: {{\n    width: {m["width"]},\n    height: {m["height"]},\n    frames: [\n'
        + ''.join(f'      {{ x: {f["x"]}, y: {f["y"]}, w: {f["w"]}, h: {f["h"]}, ax: {f["ax"]}, ay: {f["ay"]} }},\n' for f in m['frames'])
        + '    ],\n  }'
        for k, m in meta.items()
    )
    (OUT / 'enemies/frameMap.ts').write_text(
        '/** tools/slash-motion/bake.py가 만든 것 (손으로 고치지 않음): 시트 크기와 자세 24장의 자리, 발 기준점 (ax, ay). 한 점 = 게임의 한 도트 */\n'
        f'export const MOTION_META = {{\n{body},\n}} as const;\n'
    )
    if look:
        w = max(s.shape[1] for s in sheets.values())
        all_ = Image.new('RGBA', (w, sum(s.shape[0] for s in sheets.values())), (40, 52, 80, 255))
        y = 0
        for s in sheets.values():
            all_.alpha_composite(Image.fromarray(s), (0, y))
            y += s.shape[0]
        all_.resize((all_.width * 3, all_.height * 3), Image.NEAREST).save(look)
    return meta


def save_palette(rgba, path):
    """색이 몇 안 되는 그림을 색 목록 PNG로 (0번 = 비침)"""
    colors = np.unique(rgba.reshape(-1, 4), axis=0)
    colors = [tuple(c) for c in colors if c[3]]
    table = {c: i + 1 for i, c in enumerate(colors)}
    flat = np.zeros(rgba.shape[:2], np.uint8)
    for c, i in table.items():
        flat[(rgba == c).all(-1)] = i
    im = Image.fromarray(flat, 'P')
    im.putpalette([0, 0, 0] + [v for c in colors for v in c[:3]])
    im.save(path, optimize=True, transparency=0)


def sword():
    x, y, w, h = SWORD['box']
    im = Image.open(SRC / 'flying-sword-original.png').convert('RGBA').crop((x, y, x + w, y + h))
    im.resize(SWORD['size'], Image.NEAREST).save(OUT / 'world/flying-sword.png', optimize=True)


def icons():
    im = Image.open(SRC / 'skill-icons-original.png').convert('RGB')
    small = im.resize((ICON_CELL * 6, ICON_CELL * 4), Image.LANCZOS)
    small.save(OUT / 'world/skill-icons.webp', quality=95, method=6, use_sharp_yuv=True)


def background():
    im = Image.open(SRC / 'courtyard-original.png').convert('RGB')
    im.save(OUT / 'world/courtyard.webp', quality=92, method=6, use_sharp_yuv=True)


if __name__ == '__main__':
    meta = enemies(sys.argv[1] if len(sys.argv) > 1 else None)
    sword()
    icons()
    background()
    for k, m in meta.items():
        print(k, f'{m["width"]}x{m["height"]}', (OUT / f'enemies/{k}.png').stat().st_size, 'bytes')
    for f in ['flying-sword.png', 'skill-icons.webp', 'courtyard.webp']:
        print(f, (OUT / 'world' / f).stat().st_size, 'bytes')
