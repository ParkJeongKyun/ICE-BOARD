"""
슬래시 서바이벌 주인공 시트 만들기: 도트 시안 (src/sprites.png) → 게임 시트 (src/games/slash/art/hero-sheet.png · heroSheet.ts)

  python3 -m venv .venv && .venv/bin/pip install pillow numpy   (처음 한 번)
  .venv/bin/python tools/slash-hero/make.py            시트 만들기
  .venv/bin/python tools/slash-hero/make.py look.png   + 동작별로 늘어놓은 확인용 그림 (발 자리 · 겹쳐 본 칸)

- src/sprites.png: 왼쪽을 보는 장면 66장을 빈틈없이 모아 둔 그림 (512×512, 배경 투명). 장마다 자리는 아래 BOX
  (그림 원본은 저장소에 올리지 않음: 따로 보관한 것을 이 자리에 놓고 돌림)
- 점을 줄이거나 다시 칠하지 않고 그대로 옮김: 좌우만 뒤집어 (오른쪽을 봄) 한 장씩 잘라 다시 모음
- 장마다 발 자리 (ax: 발 가운데 x, 바닥은 그림 맨 아래)를 정해 동작이 이어질 때 몸이 튀지 않게 함 (아래 PIN)
- 게임은 시트 한 점을 캔버스 3점으로 그림 (draw.ts의 HERO_DOT): 선 키 50점 = 게임 30점
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
OUT = HERE / '../../src/games/slash/art'

# 시안 그림 안 자리 [x0, y0, x1, y1] (끝은 안 들어감). 번호는 위에서 아래·왼쪽에서 오른쪽 차례 (14 · 53은 다른 장에 딸린 티끌)
BOX = {
    0: (53, 8, 87, 57), 1: (197, 16, 229, 66), 2: (2, 42, 45, 85), 3: (150, 50, 189, 93),
    4: (118, 63, 142, 134), 5: (85, 64, 110, 135), 6: (196, 74, 234, 117), 7: (2, 93, 26, 171),
    8: (149, 101, 173, 172), 9: (54, 122, 77, 201), 10: (181, 125, 220, 168), 11: (273, 130, 295, 179),
    12: (228, 133, 266, 167), 13: (113, 142, 136, 221), 15: (195, 175, 229, 225), 16: (303, 177, 337, 209),
    17: (2, 179, 46, 223), 18: (144, 180, 188, 221), 19: (271, 187, 295, 236), 20: (59, 208, 105, 249),
    21: (303, 217, 326, 267), 22: (334, 219, 355, 266), 23: (112, 229, 138, 300), 24: (236, 230, 263, 278),
    25: (2, 231, 51, 271), 26: (146, 233, 190, 274), 27: (270, 244, 295, 293), 28: (58, 257, 102, 301),
    29: (316, 274, 340, 323), 30: (2, 279, 47, 324), 31: (161, 281, 206, 325), 32: (214, 286, 254, 324),
    33: (396, 294, 418, 344), 34: (261, 301, 308, 328), 35: (108, 308, 153, 352), 36: (348, 316, 388, 344),
    37: (315, 331, 340, 380), 38: (2, 332, 47, 379), 39: (177, 332, 205, 403), 40: (213, 332, 235, 403),
    41: (55, 334, 100, 379), 42: (243, 336, 270, 384), 43: (278, 336, 305, 384), 44: (348, 352, 391, 379),
    45: (122, 359, 169, 404), 46: (398, 369, 421, 419), 47: (2, 387, 54, 431), 48: (62, 387, 114, 431),
    49: (330, 387, 378, 413), 50: (242, 392, 283, 431), 51: (165, 411, 211, 457), 52: (294, 415, 322, 463),
    54: (330, 421, 369, 454), 55: (377, 427, 422, 454), 56: (2, 439, 36, 510), 57: (44, 439, 78, 510),
    58: (86, 439, 118, 510), 59: (126, 439, 157, 510), 60: (222, 439, 244, 510), 61: (453, 460, 475, 510),
    62: (340, 461, 368, 510), 63: (422, 461, 445, 510), 64: (376, 462, 403, 510), 65: (165, 465, 214, 510),
    66: (252, 466, 286, 510), 67: (294, 471, 332, 510),
}

# 동작: 이름 → 시안 번호 차례
# 안 쓰는 장: 같은 그림이 또 있는 21 (= 46) · 37 (= 27) · 42 · 43 (= 24), 뛰었다 내려오는 18
ANIM = {
    # 가만히 섬 (숨쉬기)
    'idle': [33, 61, 46, 27, 24, 52, 64, 29],
    # 자세를 낮춰 칼자루에 손을 얹음
    'ready': [67, 50, 32],
    # 달림
    'run': [17, 38, 28, 35, 30, 41, 31, 51],
    # 멈춰 서며 미끄러짐
    'skid': [10, 6, 3],
    # 베는 순간 · 벤 뒤 칼을 뒤로 흘린 자세 (두 장)
    'cut': [45, 47, 48],
    # 몸을 일으킴 · 칼을 겨눔 (잔심)
    'rise': [66, 26],
    # 칼을 세워 들고 눈을 감음: 망토가 점점 부풂
    'focus': [4, 5, 60, 23, 39, 59, 58, 56],
    # 눈을 뜸 · 칼을 치켜듦 (끝 두 장은 칼끝이 번쩍)
    'burst': [57, 13, 9, 7],
    # 칼을 칼집에 넣어 등 뒤로
    'sheathe': [11, 63, 19, 22, 62],
    # 폴짝 뜀
    'hop': [15, 1, 0],
    # 맞아서 주저앉음
    'hit': [54, 12],
    # 구르며 날아가 누움
    'fall': [2, 25, 65, 20],
    # 쓰러져 있다가 일어나 앉음
    'down': [49, 36, 44, 34, 55, 16],
}

# 발 자리 ax (오른쪽을 보는 그림에서) 정하는 법: 머리가 동작 사이에 튀지 않게 맞춘 값
# ('feet', k) 맨 아래 두 줄에서 뒤쪽 발의 왼쪽 끝 + k · ('front', k) 그림 오른쪽 끝 - k · ('mid',) 그림 가운데 · ('at', x) 바로 그 자리
PIN = {
    **{i: ('feet', 8) for i in ANIM['idle']},
    **{i: ('feet', 5) for i in ANIM['focus']},
    57: ('feet', 5), 13: ('feet', 4), 9: ('feet', 4), 7: ('feet', 4),
    **{i: ('front', 22) for i in ANIM['run'] + ANIM['ready'] + ANIM['skid']},
    45: ('front', 23), 47: ('front', 25), 48: ('front', 25),
    66: ('at', 14), 26: ('at', 18),
    11: ('feet', 7), 63: ('feet', 7), 19: ('feet', 7), 22: ('at', 12), 62: ('at', 13),
    15: ('at', 20), 1: ('at', 15), 0: ('at', 26),
    **{i: ('mid',) for i in ANIM['fall']},
    54: ('at', 14), 12: ('at', 14), 49: ('at', 20), 36: ('at', 17), 44: ('at', 17), 34: ('at', 18), 55: ('at', 18), 16: ('mid',),
}


def frame(src, i):
    """오른쪽을 보게 뒤집은 한 장"""
    x0, y0, x1, y1 = BOX[i]
    return np.ascontiguousarray(src[y0:y1, x0:x1][:, ::-1])


def pin(f, how):
    w = f.shape[1]
    if how[0] == 'front':
        return w - how[1]
    if how[0] == 'mid':
        return w // 2
    if how[0] == 'at':
        return how[1]
    xs = np.where(f[-2:, :, 3].max(0) > 0)[0]
    return int(xs[0]) + how[1]


def look(frames, pins, path):
    """확인용: 동작마다 한 줄, 발 자리를 맞춰 늘어놓고 마지막 칸에 모두 겹침"""
    Z, CW, CH = 4, 64, 84
    rows = list(ANIM.items())
    cols = max(len(v) for _, v in rows) + 1
    out = Image.new('RGBA', (cols * CW * Z, len(rows) * CH * Z), (58, 68, 90, 255))
    d = ImageDraw.Draw(out)
    for r, (name, ids) in enumerate(rows):
        gy = (r + 1) * CH * Z - 3 * Z
        d.line([0, gy, out.width, gy], fill=(110, 124, 150, 255))
        d.text((4, r * CH * Z + 4), name, fill=(255, 255, 120, 255))
        for c, i in enumerate(ids + [None]):
            cx = c * CW * Z + (CW // 2) * Z
            d.line([cx, gy - 6, cx, gy + 6], fill=(255, 90, 90, 255))
            for j in ids if i is None else [i]:
                f = frames[j]
                im = Image.fromarray(f, 'RGBA').resize((f.shape[1] * Z, f.shape[0] * Z), Image.NEAREST)
                if i is None:
                    im.putalpha(im.getchannel('A').point(lambda v: v // 3))
                out.alpha_composite(im, (cx - pins[j] * Z, gy - f.shape[0] * Z))
            if i is not None:
                d.text((c * CW * Z + 4, r * CH * Z + 16), str(i), fill=(200, 210, 230, 255))
    out.save(path)


def main():
    src = np.asarray(Image.open(HERE / 'src/sprites.png').convert('RGBA'))
    used = sorted({i for v in ANIM.values() for i in v})
    frames = {i: frame(src, i) for i in used}
    pins = {i: pin(frames[i], PIN[i]) for i in used}
    if len(sys.argv) > 1:
        look(frames, pins, sys.argv[1])

    # 높이가 비슷한 것끼리 줄지어 모음 (사이는 한 점 띄움: 뒤집어 그릴 때 옆 장이 묻어나지 않게)
    W = 512
    order = sorted(used, key=lambda i: (-frames[i].shape[0], i))
    x = y = row = 0
    at = {}
    for i in order:
        h, w = frames[i].shape[:2]
        if x + w > W:
            x, y, row = 0, y + row + 1, 0
        at[i] = (x, y, w, h)
        x += w + 1
        row = max(row, h)
    sheet = Image.new('RGBA', (W, y + row))
    for i in order:
        sheet.paste(Image.fromarray(frames[i], 'RGBA'), at[i][:2])
    OUT.mkdir(exist_ok=True)
    # 색이 수십 가지뿐이라 팔레트 PNG로 (0번 = 투명)
    px = np.asarray(sheet)
    colors = np.unique(px[px[..., 3] > 0][:, :3], axis=0)
    table = {tuple(c): k + 1 for k, c in enumerate(colors)}
    ink = np.zeros(px.shape[:2], np.uint8)
    for yy, xx in zip(*np.where(px[..., 3] > 0)):
        ink[yy, xx] = table[tuple(px[yy, xx, :3])]
    pal = Image.fromarray(ink, 'P')
    pal.putpalette([0, 0, 0] + [int(v) for c in colors for v in c])
    pal.save(OUT / 'hero-sheet.png', optimize=True, transparency=0)

    idx = {i: k for k, i in enumerate(used)}
    lines = [
        '/*',
        ' * 슬래시 서바이벌 주인공 시트 (hero-sheet.png)의 칸 정보: tools/slash-hero/make.py가 만듦 (손으로 고치지 않음)',
        ' * - frames: 장마다 [시트 안 x, y, 너비, 높이, 발 자리 x] (오른쪽을 보는 그림, 발바닥은 칸 맨 아래)',
        ' * - 나머지는 동작: frames의 번호를 차례대로',
        ' */',
        'export const HERO_SHEET = {',
        '  frames: [',
        *[f'    [{", ".join(str(v) for v in (*at[i], pins[i]))}],' for i in used],
        '  ],',
        *[f'  {name}: [{", ".join(str(idx[i]) for i in ids)}],' for name, ids in ANIM.items()],
        '} as const;',
        '',
    ]
    (OUT / 'heroSheet.ts').write_text('\n'.join(lines))
    print('sheet', sheet.size, 'frames', len(used))


if __name__ == '__main__':
    main()
