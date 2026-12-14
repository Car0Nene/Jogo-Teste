"""Plateia dos cenários pintados: recorta a folha 6 x 2 (fundo verde) em pessoas e monta um atlas.

Folha: art-source/plateia/<cenario>.jpg — cada COLUNA é uma pessoa; linha de cima assistindo,
linha de baixo torcendo (braços para cima).

Saídas:
  prototype-2.5d/public/assets/stages/painted/<cenario>/plateia.webp  (atlas)
  prototype-2.5d/public/assets/stages/painted/<cenario>/plateia.json  ({w,h,people:[{idle:[x,y,w,h],cheer:[...]}]})

Uso: python3 tools/build_crowd.py <cenario> [...]
"""
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('cut', ROOT / 'tools' / 'pedro_hd_cut.py')
cut = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cut)

TARGET_H = 360  # altura de cada pessoa no atlas (px)


def build(stage: str) -> None:
    rgb = np.array(Image.open(ROOT / 'art-source' / 'plateia' / f'{stage}.jpg').convert('RGB'))
    rgba = cut.key_green(rgb)
    H, W = rgb.shape[:2]
    cw, ch = W / 6, H / 2
    cells = []
    for r in range(2):
        row = []
        for c in range(6):
            x1, y1, x2, y2 = int(c * cw), int(r * ch), int((c + 1) * cw), int((r + 1) * ch)
            sub = rgba[y1:y2, x1:x2].copy()
            a = sub[..., 3]
            # só o maior objeto da célula (tira respingos/sobras do vizinho)
            lab, boxes = cut.components(a, 400)
            if not boxes:
                raise SystemExit(f'{stage}: célula vazia {r},{c}')
            bx = max(boxes, key=lambda b: b[4])
            sub[..., 3] = np.where(lab == bx[5], a, 0)
            im = Image.fromarray(sub, 'RGBA')
            im = im.crop(im.getbbox())
            row.append(im)
        cells.append(row)
    # mesma escala para a pessoa nas duas poses: régua = altura de pé (linha de cima)
    out = []
    for c in range(6):
        idle, cheer = cells[0][c], cells[1][c]
        k = TARGET_H / idle.height
        out.append([im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS) for im in (idle, cheer)])
    aw = sum(max(i.width, ch_.width) for i, ch_ in out) + 4 * 7
    ah = max(i.height for i, _ in out) + max(c_.height for _, c_ in out) + 4 * 3
    atlas = Image.new('RGBA', (aw, ah), (0, 0, 0, 0))
    people = []
    x = 4
    top_h = max(i.height for i, _ in out)
    for idle, cheer in out:
        atlas.paste(idle, (x, 4))
        atlas.paste(cheer, (x, top_h + 8))
        people.append({'idle': [x, 4, idle.width, idle.height], 'cheer': [x, top_h + 8, cheer.width, cheer.height]})
        x += max(idle.width, cheer.width) + 4
    dst = ROOT / 'prototype-2.5d' / 'public' / 'assets' / 'stages' / 'painted' / stage
    atlas.save(dst / 'plateia.webp', quality=88, method=6)
    (dst / 'plateia.json').write_text(json.dumps({'w': aw, 'h': ah, 'people': people}))
    print(stage, atlas.size, len(people))


if __name__ == '__main__':
    for s in sys.argv[1:]:
        build(s)
