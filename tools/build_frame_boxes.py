"""Caixas de golpe tiradas do desenho (dez/2026).

Para cada lutador e cada animação de golpe básico, mede no atlas -anim-hd, quadro a quadro:
  - alcance: até onde vai o desenho à frente da âncora (pés), em metros do jogo;
  - faixa de altura da ponta do golpe (o quarto mais à frente do braço/perna/objeto).
Também escolhe o quadro de impacto (o de maior alcance entre os do meio), que o jogo mostra nos
quadros ativos — assim o que se vê esticado é exatamente o que acerta.

Gera prototype-2.5d/src/data/frameBoxes.ts. Rode depois de refazer atlas ou mudar CHAR_SPRITE_SCALE:
    python3 tools/build_frame_boxes.py
"""
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[1] / 'prototype-2.5d'
SPR = ROOT / 'public/assets/sprites'
OUT = ROOT / 'src/data/frameBoxes.ts'

# metros do jogo por pixel do atlas hd, para escala de sprite 1 (WORLD_UNIT_PER_GAME_PX / ATLAS_HD_SCALE)
M_PER_PX = 0.0132 / 4.2
BODY_HALF = 0.45
ANIMS = ['light', 'medium', 'heavy', 'lowLight', 'lowHeavy', 'flykick']


def ts_object(src: str, name: str) -> str:
    line = next(l for l in src.split('\n') if l.startswith(f'export const {name}'))
    js = line[line.index('= {') + 2:].strip()
    return js


def main():
    atlas_ts = (ROOT / 'src/data/hdAnimAtlas.ts').read_text()
    hd = json.JSONDecoder().raw_decode(ts_object(atlas_ts, 'HD_ANIMS'))[0]
    sprite_ts = (ROOT / 'src/data/spriteAtlas.ts').read_text()
    block = sprite_ts[sprite_ts.index('export const CHAR_SPRITE_SCALE'):]
    block = block[: block.index('};')]
    scales = {k: float(v) for k, v in re.findall(r'(\w+):\s*([0-9.]+)', block)}
    peaks_block = sprite_ts[sprite_ts.index('export const ANIM_PEAK'):]
    peaks_block = peaks_block[: peaks_block.index('};')]
    peaks = {k: int(v) for k, v in re.findall(r"'([\w:]+)':\s*(\d+)", peaks_block)}

    data = {}
    for fid in sorted(hd):
        anims = hd[fid]
        s = scales.get(fid, 1.2)
        k = s * M_PER_PX
        alpha = np.array(Image.open(SPR / f'{fid}-anim-hd.webp').getchannel('A'))
        entry = {}
        for ak in ANIMS:
            frames = anims.get(ak)
            if not frames:
                continue
            out = []
            for fr in frames:
                x, y, w, h, ax, ay = fr[:6]
                mask = alpha[y:y + h, x:x + w] > 110
                cols = np.where(mask.any(0))[0]
                if not len(cols):
                    out.append(0)
                    continue
                far_px = cols[-1] - ax
                body_px = BODY_HALF / k
                tip0 = int(min(w - 1, ax + max(body_px, far_px * 0.72)))
                rows = np.where(mask[:, tip0:].any(1))[0]
                if len(rows):
                    lo, hi = (ay - rows[-1]) * k, (ay - rows[0]) * k
                else:
                    lo, hi = 0.0, 0.0
                out.append([round(float(far_px * k), 3), round(float(max(0, lo)), 3), round(float(max(0, hi)), 3)])
            n = len(frames)
            key = f'{fid}:{ak}'
            if key in peaks:
                strike = peaks[key]
            elif n >= 3:
                mids = [i for i in range(1, n - 1) if out[i]]
                strike = max(mids, key=lambda i: out[i][0]) if mids else 1
            else:
                strike = n - 1
            entry[ak] = {'strike': strike, 'f': out}
        data[fid] = {'s': s, 'anims': entry}
        print(fid, {a: (v['strike'], v['f'][v['strike']][0] if v['f'][v['strike']] else None) for a, v in entry.items()})

    OUT.write_text(
        '// Gerado por tools/build_frame_boxes.py — não edite à mão.\n'
        '// Por lutador (escala do sprite `s` usada na medição) e animação de golpe: quadro de impacto\n'
        '// (`strike`) e, por quadro, [alcance à frente dos pés, base e topo da ponta do golpe] em metros.\n'
        "import type { FighterId } from './fighters';\n\n"
        'export type FrameBox = [number, number, number] | 0;\n'
        'export interface AnimBoxes {\n  strike: number;\n  f: FrameBox[];\n}\n\n'
        'export const FRAME_BOXES: Partial<Record<FighterId, { s: number; anims: Record<string, AnimBoxes> }>> = '
        + json.dumps(data, separators=(',', ':'))
        + ';\n'
    )
    print('gerado', OUT)


if __name__ == '__main__':
    main()
