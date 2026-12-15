"""Tiras pequenas para a tela de seleção: o idle filmado (8 quadros) + pose de vitória de cada lutador,
cortados do atlas -anim-hd e reduzidos para ~300 px de altura (≈40 KB cada, leve no celular).
Saída: public/assets/sprites/select/<id>.webp + src/data/selectStrips.ts (recortes e âncoras)."""
import json, os, re, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'prototype-2.5d')
H = 300  # altura de referência (um corpo em pé ~545 px no atlas hd)
REF = 545.0

src = open(os.path.join(ROOT, 'src/data/hdAnimAtlas.ts'), encoding='utf-8').read()
line = next(l for l in src.splitlines() if l.startswith('export const HD_ANIMS:'))
anims, _ = json.JSONDecoder().raw_decode(line.split('= ', 1)[1])
out_dir = os.path.join(ROOT, 'public/assets/sprites/select')
os.makedirs(out_dir, exist_ok=True)
meta = {}
for fid, A in sorted(anims.items()):
    frames = [('idle', f) for f in A.get('idle', [])] + [('win', f) for f in A.get('win', [])[:2]]
    if not frames:
        continue
    atlas = Image.open(os.path.join(ROOT, f'public/assets/sprites/{fid}-anim-hd.webp')).convert('RGBA')
    k = H / REF
    tiles = []
    for kind, (x, y, w, h, ax, ay, _t) in frames:
        t = atlas.crop((x, y, x + w, y + h))
        nw, nh = max(1, round(w * k)), max(1, round(h * k))
        tiles.append((kind, t.resize((nw, nh), Image.LANCZOS), ax * k, ay * k))
    W = sum(t[1].width for t in tiles) + 2 * len(tiles)
    Hh = max(t[1].height for t in tiles)
    sheet = Image.new('RGBA', (W, Hh), (0, 0, 0, 0))
    cx = 0
    rec = {'idle': [], 'win': []}
    for kind, im, ax, ay in tiles:
        sheet.paste(im, (cx, 0))
        rec[kind].append([cx, 0, im.width, im.height, round(ax, 1), round(ay, 1)])
        cx += im.width + 2
    sheet.save(os.path.join(out_dir, f'{fid}.webp'), 'WEBP', quality=86, method=6)
    meta[fid] = rec
    print(fid, sheet.size, os.path.getsize(os.path.join(out_dir, f'{fid}.webp')))

ver = {k: anims_ver for k, anims_ver in re.findall(r'"(\w+)":\s*"([0-9a-f]{8})"', re.search(r'HD_ANIM_VERSION[^=]*=\s*(\{[^}]*\})', src).group(1))}
ts = ('/** Gerado por tools/sheets/build_select_strips.py: tiras leves do idle filmado para a tela de seleção. */\n'
      "import type { FighterId } from './fighters';\n\n"
      '/** [x, y, w, h, âncoraX, âncoraY(pés)] na tira; altura de referência do corpo em pé: ' + str(H) + ' px */\n'
      'export type StripFrame = [number, number, number, number, number, number];\n'
      'export const SELECT_STRIP_H = ' + str(H) + ';\n'
      'export const SELECT_STRIPS: Partial<Record<FighterId, { v: string; idle: StripFrame[]; win: StripFrame[] }>> = '
      + json.dumps({k: {'v': ver.get(k, '0'), **v} for k, v in meta.items()}, separators=(',', ':')) + ';\n')
open(os.path.join(ROOT, 'src/data/selectStrips.ts'), 'w', encoding='utf-8').write(ts)
