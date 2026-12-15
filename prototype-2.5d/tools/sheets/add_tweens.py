#!/usr/bin/env python3
"""Quadros intermediários para parado e andando (dez/2026).

Nos clássicos de fliperama o parado e o andar são as animações com mais desenhos, porque é para elas
que o jogador mais olha. Aqui cada lutador tem 4 quadros de cada. Este passo cria um quadro entre cada
par (fluxo óptico nos dois sentidos, a partir dos próprios desenhos: nada inventado), dobrando para 8.

Só entra a animação em que TODOS os intermediários ficam limpos: onde o braço balança muito entre
um quadro e outro, o intermediário sairia com braço "fantasma" e a animação fica como está.

Os quadros novos vão para espaços livres do atlas -anim-hd (sem aumentar a imagem); refaz -md e -sm
do lutador e atualiza src/data/hdAnimAtlas.ts. Idempotente (animação com 8 quadros é pulada).
    python3 tools/sheets/add_tweens.py [--dry]
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[2]
SPR = ROOT / 'public/assets/sprites'
TS = ROOT / 'src/data/hdAnimAtlas.ts'
ANIMS = ['idle', 'walk']
GHOST_MAX = 0.02  # fração do corpo em que as duas metades discordam (acima disso = fantasma)
GAP = 4

dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)


def ts_json(src, name):
    i = src.index(f'export const {name}')
    j = src.index('{', src.index('=', i))
    obj, end = json.JSONDecoder().raw_decode(src[j:])
    return obj, j, j + end


def place(img, f, W, H, AX, AY):
    x, y, w, h, ax = f[:5]
    c = np.zeros((H, W, 4), np.uint8)
    ox, oy = int(round(AX - ax)), AY - h
    x0, y0, x1, y1 = max(0, ox), max(0, oy), min(W, ox + w), min(H, oy + h)
    c[y0:y1, x0:x1] = img[y + y0 - oy:y + y1 - oy, x + x0 - ox:x + x1 - ox]
    return c


def gray(c):
    a = c[..., 3:4].astype(np.float32) / 255
    g = cv2.cvtColor((c[..., :3] * a).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    return cv2.addWeighted(g, 0.7, c[..., 3], 0.3, 0)


def warp(c, flow, t):
    h, w = flow.shape[:2]
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    a = c[..., 3:4].astype(np.float32) / 255
    pm = np.concatenate([c[..., :3].astype(np.float32) * a, c[..., 3:4].astype(np.float32)], 2)
    return cv2.remap(pm, gx + flow[..., 0] * t, gy + flow[..., 1] * t, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)


def tween(A, B):
    fab = dis.calc(gray(A), gray(B), None)
    fba = dis.calc(gray(B), gray(A), None)
    wa, wb = warp(A, fba, 0.5), warp(B, fab, 0.5)
    body = (wa[..., 3] > 40) | (wb[..., 3] > 40)
    ghost = float((np.abs(wa[..., 3] - wb[..., 3])[body] > 120).mean()) if body.any() else 1.0
    m = (wa + wb) * 0.5
    a = np.clip(m[..., 3], 0, 255)
    rgb = np.where(a[..., None] > 1, m[..., :3] / np.maximum(a[..., None], 1) * 255, 0)
    out = np.dstack([np.clip(rgb, 0, 255), a]).astype(np.uint8)
    out[..., 3][out[..., 3] < 8] = 0
    out[..., :3][out[..., 3] == 0] = 0
    return out, ghost


def crop_tile(c, AX, AY):
    ys, xs = np.nonzero(c[..., 3])
    x0, x1, y0 = xs.min(), xs.max() + 1, ys.min()
    tile = c[y0:AY, x0:x1]
    return Image.fromarray(tile, 'RGBA'), float(AX - x0)


def free_spot(occ, w, h):
    """Primeiro lugar livre (varredura em grade grossa) onde cabe w x h + folga."""
    H, W = occ.shape
    ww, hh = w + GAP * 2, h + GAP * 2
    integ = cv2.integral(occ.astype(np.uint8))
    step = 8
    for y in range(0, H - hh, step):
        for x in range(0, W - ww, step):
            s = integ[y + hh, x + ww] - integ[y, x + ww] - integ[y + hh, x] + integ[y, x]
            if s == 0:
                return x + GAP, y + GAP
    return None


def main():
    dry = '--dry' in sys.argv
    src = TS.read_text()
    anims, a0, a1 = ts_json(src, 'HD_ANIMS')
    forms, _, _ = ts_json(src, 'HD_FORM_ANIMS')
    vers, _, _ = ts_json(src, 'HD_ANIM_VERSION')
    changed = []
    for fid, fa in anims.items():
        todo = []
        path = SPR / f'{fid}-anim-hd.webp'
        atlas = np.array(Image.open(path).convert('RGBA'))
        for an in ANIMS:
            fr = fa.get(an) or []
            if len(fr) != 4:
                continue
            W = int(max(f[2] for f in fr) * 1.6)
            H = max(f[3] for f in fr) + 10
            AX, AY = W // 2, H - 2
            cs = [place(atlas, f, W, H, AX, AY) for f in fr]
            res = [tween(cs[i], cs[(i + 1) % 4]) for i in range(4)]
            worst = max(g for _, g in res)
            print(f'{fid}.{an}: fantasma {worst * 100:.1f}%', 'ok' if worst <= GHOST_MAX else '— fica com 4')
            if worst <= GHOST_MAX:
                todo.append((an, [crop_tile(t, AX, AY) for t, _ in res]))
        if not todo or dry:
            continue
        # ocupação: retângulos de todos os quadros deste atlas + qualquer pixel visível
        Hh, Ww = atlas.shape[:2]
        occ = atlas[..., 3] > 0
        allf = [f for fr in fa.values() for f in fr]
        allf += [f for k, fm in forms.items() if k.startswith(fid + '@') for fr in fm.values() for f in fr]
        for f in allf:
            occ[max(0, f[1] - GAP):f[1] + f[3] + GAP, max(0, f[0] - GAP):f[0] + f[2] + GAP] = True
        img = Image.fromarray(atlas, 'RGBA')
        tiles_all = [(an, t) for an, tiles in todo for t in tiles]
        spots = []
        for an, (tile, ax) in tiles_all:
            spot = free_spot(occ, tile.width, tile.height)
            if spot:
                occ[spot[1] - GAP:spot[1] + tile.height + GAP, spot[0] - GAP:spot[0] + tile.width + GAP] = True
            spots.append(spot)
        # o que não coube em espaço livre vai para uma faixa nova embaixo (prateleiras)
        rest = [i for i, sp in enumerate(spots) if sp is None]
        if rest:
            used = max(f[1] + f[3] for f in allf)
            x, y, rowh = 0, max(used, int(np.nonzero(occ.any(1))[0].max())) + GAP * 2, 0
            for i in rest:
                tile = tiles_all[i][1][0]
                if x + tile.width > Ww:
                    x, y, rowh = 0, y + rowh + GAP, 0
                spots[i] = (x, y)
                x += tile.width + GAP
                rowh = max(rowh, tile.height)
            newH = y + rowh + GAP
            if newH > Hh:
                if newH > Ww * 1.02:  # até 2% mais alto que largo: perda de nitidez no -md desprezível
                    print(f'{fid}: faixa nova deixaria o atlas mais alto que largo ({newH} > {Ww}) — pulado')
                    continue
                grown = Image.new('RGBA', (Ww, newH), (0, 0, 0, 0))
                grown.paste(img, (0, 0))
                img, Hh = grown, newH
        k = 0
        for an, tiles in todo:
            new = []
            for tile, ax in tiles:
                x, y = spots[k]
                k += 1
                img.paste(tile, (x, y))
                new.append([x, y, tile.width, tile.height, round(ax, 1), tile.height, 6])
            fr = fa[an]
            fa[an] = [q for pair in zip(fr, new) for q in pair]
        img.save(path, 'WEBP', quality=92, method=6)
        vers[fid] = hashlib.sha1(path.read_bytes()).hexdigest()[:8]
        # md e sm deste lutador com a arte nova (mesmo tamanho de antes)
        for suf, mx, q in (('md', 3072, 86), ('sm', 2048, 84)):
            s = mx / max(Ww, Hh)
            img.resize((round(Ww * s), round(Hh * s)), Image.LANCZOS).save(SPR / f'{fid}-anim-{suf}.webp', 'WEBP', quality=q, method=6)
        changed.append(f'{fid} ({", ".join(a for a, _ in todo)})')
    if dry:
        return
    src = src[:a0] + json.dumps(anims, separators=(',', ':')) + src[a1:]
    _, v0, v1 = ts_json(src, 'HD_ANIM_VERSION')
    src = src[:v0] + json.dumps(vers) + src[v1:]
    TS.write_text(src)
    subprocess.run([sys.executable, str(Path(__file__).parent / 'sync_md_atlases.py')], check=True)
    print('intermediários:', ', '.join(changed) or 'nada')


if __name__ == '__main__':
    main()
