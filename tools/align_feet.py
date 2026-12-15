"""Alinha os quadros dos lutadores pelo pé de apoio (dez/2026).

Nos jogos de luta clássicos (SF2/SF3, KOF) cada desenho tem um ponto fixo marcado à mão; todos os
quadros são encaixados por ele e o pé que está no chão não escorrega nem treme. Aqui a âncora X
vinha do centro de massa das pernas: quando a perna chuta para a frente, a âncora anda junto e o
desenho inteiro desliza para trás (o pé de apoio "patina" até ~90 cm em alguns chutes).

Este passo corrige só a âncora X (o 5º número de cada quadro) em src/data/hdAnimAtlas.ts:
  - parado, defesa, andando, correndo: o quadril fica no mesmo lugar em todos os quadros da
    animação (tira o tremor; a posição média não muda);
  - golpes no chão, agachado e golpes baixos: o pé de trás fica exatamente onde estava na base
    (o primeiro quadro parado). Se o pé esperado não está no chão naquele quadro (pulou, girou),
    o quadro fica como está. Correção limitada para não "teleportar" o corpo.
Golpes no ar, quedas, reações e especiais próprios não mudam.

É idempotente: rodar de novo não muda nada. Depois rode tools/build_frame_boxes.py.
    python3 tools/align_feet.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[1] / 'prototype-2.5d'
SPR = ROOT / 'public/assets/sprites'
TS = ROOT / 'src/data/hdAnimAtlas.ts'

HIP_ANIMS = ['idle', 'guard', 'walk', 'run']
FOOT_ANIMS = ['light', 'medium', 'heavy', 'lowLight', 'lowHeavy', 'crouch', 'special']
CM_PER_FRAME_HEIGHT = 170.0  # altura de referência do personagem, só para limites em cm
HIP_CAP_CM = 10.0
FOOT_TOL_CM = 16.0
FOOT_CAP_CM = 40.0


def alpha_crop(img, f):
    x, y, w, h = f[:4]
    return img[y:y + h, x:x + w]


def hip_x(a):
    h = a.shape[0]
    band = a[int(h * 0.42):int(h * 0.6)] > 128
    ys, xs = np.nonzero(band)
    return float(xs.mean()) if len(xs) else None


def ground_feet(a):
    """Centros dos pés que tocam o chão (faixa de baixo do desenho), da esquerda para a direita."""
    h, w = a.shape
    rows = np.nonzero((a > 128).any(1))[0]
    if not len(rows):
        return []
    bot = rows.max()
    if (h - 1 - bot) > h * 0.01:
        return []  # nada encostado na base do quadro: não está no chão
    cols = (a[max(0, bot - int(h * 0.035)):bot + 1] > 128).any(0)
    segs, x = [], 0
    while x < w:
        if cols[x]:
            s = x
            while x < w and cols[x]:
                x += 1
            if x - s >= 3:
                segs.append((s + x) / 2)
        else:
            x += 1
    return segs


def main():
    src = TS.read_text()
    i = src.index('export const HD_ANIMS')
    j = src.index('{', src.index('=', i))
    data, end = json.JSONDecoder().raw_decode(src[j:])
    report = []
    for fid, anims in data.items():
        img = np.array(Image.open(SPR / f'{fid}-anim-hd.webp').getchannel('A'))
        changed = 0
        # 1) quadril estável nas animações de base
        for an in HIP_ANIMS:
            frames = anims.get(an)
            if not frames or len(frames) < 2:
                continue
            rel = []
            for f in frames:
                hx = hip_x(alpha_crop(img, f))
                rel.append(None if hx is None else hx - f[4])
            vals = [r for r in rel if r is not None]
            if not vals:
                continue
            mean = float(np.mean(vals))
            for f, r in zip(frames, rel):
                if r is None:
                    continue
                d = r - mean
                cap = HIP_CAP_CM * f[3] / CM_PER_FRAME_HEIGHT
                d = max(-cap, min(cap, d))
                if abs(d) >= 0.25:
                    f[4] = round(f[4] + d, 1)
                    changed += 1
        # 2) pé de trás preso no lugar da base. Golpes de pé: a base é o primeiro quadro parado.
        #    Agachado e golpes baixos: a base é o próprio primeiro quadro (a pose agachada tem os pés
        #    em outro lugar), e só vale o pé que está perto do esperado (a perna esticada para trás
        #    numa rasteira não é o apoio).
        idle0 = (anims.get('idle') or [None])[0]
        if idle0 is None:
            continue
        for an in FOOT_ANIMS:
            frames = anims.get(an) or []
            if not frames:
                continue
            low = an == 'crouch'
            lowmove = an in ('lowLight', 'lowHeavy')
            base = frames[0] if low else idle0
            feet = ground_feet(alpha_crop(img, base))
            if not feet:
                continue
            ref_back = feet[0] - base[4]
            ref_h = idle0[3]
            for f in frames[1:] if low else frames:
                standing = f[3] >= ref_h * 0.85
                if lowmove and not standing:
                    continue  # golpe baixo agachado: o apoio são mãos/joelho, fica como está
                expected = f[4] + ref_back
                segs = ground_feet(alpha_crop(img, f))
                if not segs:
                    continue
                tol = FOOT_TOL_CM * ref_h / CM_PER_FRAME_HEIGHT
                near = min(segs, key=lambda s: abs(s - expected))
                d = near - expected
                if abs(d) > tol and not (standing and not low and not lowmove and near == segs[0]):
                    continue  # o pé esperado não está no chão neste quadro
                cap = FOOT_CAP_CM * ref_h / CM_PER_FRAME_HEIGHT
                if abs(d) > cap or abs(d) < 0.25:
                    continue
                f[4] = round(f[4] + d, 1)
                changed += 1
        report.append(f'{fid}: {changed}')
    TS.write_text(src[:j] + json.dumps(data, separators=(',', ':')) + src[j + end:])
    print('quadros realinhados —', ', '.join(report))


if __name__ == '__main__':
    main()
