#!/usr/bin/env python3
"""Reempacota o atlas -anim-hd de um lutador (dez/2026), opcionalmente trocando animações inteiras.

O atlas vinha de prateleiras ordenadas por altura, que deixam buracos; aqui os quadros vão por
MaxRects (rectpack), na mesma largura, e a altura encolhe para o que é usado. Assim cabem
animações novas sem deixar o atlas mais alto que largo (o que tiraria nitidez do -md/-sm).

Uso como biblioteca (tools/sheets/video_to_frames.py) ou direto:
    python3 tools/sheets/repack_atlas.py <id>
Refaz -md/-sm, versão (HD_ANIM_VERSION) e tamanho (HD_ANIM_FULL_SIZE via sync_md_atlases).
Coordenadas das formas (HD_FORM_ANIMS "<id>@forma") que usam este atlas são atualizadas junto.
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

import rectpack
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[2]
SPR = ROOT / 'public/assets/sprites'
TS = ROOT / 'src/data/hdAnimAtlas.ts'
GAP = 4


def ts_json(src, name):
    i = src.index(f'export const {name}')
    j = src.index('{', src.index('=', i))
    obj, end = json.JSONDecoder().raw_decode(src[j:])
    return obj, j, j + end


def repack(fid, replace=None, sync=True):
    """replace: {anim: [(PIL.Image RGBA, ancoraX), ...]} — substitui (ou cria) essas animações."""
    replace = replace or {}
    src = TS.read_text()
    anims, a0, a1 = ts_json(src, 'HD_ANIMS')
    fa = anims[fid]
    path = SPR / f'{fid}-anim-hd.webp'
    atlas = Image.open(path).convert('RGBA')
    W, H0 = atlas.size
    forms, _, _ = ts_json(src, 'HD_FORM_ANIMS')
    form_keys = [k for k in forms if k.startswith(fid + '@') and any(f[6] == 6 for fr in forms[k].values() for f in fr)]

    # retângulos ainda usados (sem as animações trocadas), sem repetir
    tiles = {}
    def use(fr):
        for f in fr:
            if f[6] != 6:
                continue
            key = tuple(f[:4])
            if key not in tiles:
                x, y, w, h = key
                tiles[key] = atlas.crop((x, y, x + w, y + h))
    for an, fr in fa.items():
        if an not in replace:
            use(fr)
    for k in form_keys:
        for fr in forms[k].values():
            use(fr)
    new_tiles = []
    for an, frames in replace.items():
        for n, (img, ax) in enumerate(frames):
            key = ('new', an, n)
            tiles[key] = img
            new_tiles.append((an, n, key, ax))

    algos = [(a, so) for a in (rectpack.MaxRectsBl, rectpack.SkylineBl, rectpack.MaxRectsBaf)
             for so in (rectpack.SORT_AREA, rectpack.SORT_LSIDE, rectpack.SORT_SSIDE)]
    keys = list(tiles)

    def pack(side):
        for algo, so in algos:
            p = rectpack.newPacker(rotation=False, pack_algo=algo, sort_algo=so)
            for i, k in enumerate(keys):
                p.add_rect(tiles[k].width + GAP, tiles[k].height + GAP, rid=i)
            p.add_bin(side, side)
            p.pack()
            placed = p.rect_list()
            if len(placed) == len(keys):
                return placed
        return None

    # quadrado: o lado maior do atlas define a nitidez do -md/-sm, então o melhor é o menor quadrado
    # em que tudo cabe (busca binária)
    lo, hi = 1024, 8192
    best = pack(hi)
    if best is None:
        raise SystemExit(f'{fid}: não cabe em {hi}x{hi}')
    while hi - lo > 16:
        mid = (lo + hi) // 2
        r = pack(mid)
        if r:
            best, hi = r, mid
        else:
            lo = mid
    pos = {}
    Hn = Wn = 0
    for _, x, y, w, h, rid in best:
        pos[keys[rid]] = (x, y)
        Hn = max(Hn, y + h)
        Wn = max(Wn, x + w)
    W = Wn
    out = Image.new('RGBA', (W, Hn), (0, 0, 0, 0))
    for k, im in tiles.items():
        out.paste(im, pos[k])

    def moved(f):
        if f[6] != 6:
            return f
        x, y = pos[tuple(f[:4])]
        return [x, y, *f[2:]]
    for an in list(fa):
        if an not in replace:
            fa[an] = [moved(f) for f in fa[an]]
    for an, frames in replace.items():
        fa[an] = [[*pos[('new', an, n)], img.width, img.height, round(float(ax), 1), img.height, 6] for n, (img, ax) in enumerate(frames)]
    for k in form_keys:
        for an in forms[k]:
            forms[k][an] = [moved(f) for f in forms[k][an]]

    out.save(path, 'WEBP', quality=92, method=6)
    for suf, mx, q in (('md', 3072, 86), ('sm', 2048, 84)):
        s = mx / max(W, Hn)
        out.resize((round(W * s), round(Hn * s)), Image.LANCZOS).save(SPR / f'{fid}-anim-{suf}.webp', 'WEBP', quality=q, method=6)
    src = src[:a0] + json.dumps(anims, separators=(',', ':')) + src[a1:]
    _, f0, f1 = ts_json(src, 'HD_FORM_ANIMS')
    src = src[:f0] + json.dumps(forms, separators=(',', ':')) + src[f1:]
    vers, v0, v1 = ts_json(src, 'HD_ANIM_VERSION')
    vers[fid] = hashlib.sha1(path.read_bytes()).hexdigest()[:8]
    src = src[:v0] + json.dumps(vers) + src[v1:]
    TS.write_text(src)
    print(f'{fid}: atlas {W}x{H0} -> {W}x{Hn}', '(trocou: ' + ', '.join(replace) + ')' if replace else '')
    if sync:
        subprocess.run([sys.executable, str(Path(__file__).parent / 'sync_md_atlases.py')], check=True)
    return W, Hn


if __name__ == '__main__':
    for fid in sys.argv[1:]:
        repack(fid)
