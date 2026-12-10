"""Monta os atlas das reações desenhadas das FAMILIALITIES a partir das folhas geradas.

Entrada: art-source/famil-react/<perdedor>/folha-<n>.jpg (grade 4 x 3, fundo verde) — ver famil_react_plan.py.
Saída:   prototype-2.5d/public/assets/sprites/famil/<vencedor>-<perdedor>.webp   (8 quadros: famA x4 + famB x4)
         art-source/famil-react/<perdedor>/frames.json
         prototype-2.5d/src/data/familReactAtlas.ts   (todas as duplas prontas)

Escala: igual à reacao.png do perdedor (mesma régua do atlas principal), corrigida pelo tamanho da folha.

Uso:  python3 tools/build_famil_react.py <perdedor> [<perdedor> ...]
      python3 tools/build_famil_react.py --only-ts
"""
import hashlib
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / 'prototype-2.5d'
OUT = APP / 'public' / 'assets' / 'sprites' / 'famil'


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tools' / file)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


hd = _load('hd', 'build_fighter_hd.py')
plan = _load('plan', 'famil_react_plan.py')


def char_factor(loser):
    """Fator de escala da reacao.png (régua: reactShock) e a altura daquela folha."""
    path = ROOT / 'art-source' / f'{loser}-hd' / 'reacao.png'
    rows = hd.load_sheet(path)
    ref = rows[0] if rows else []
    if not ref:
        raise SystemExit(f'{loser}: reacao.png sem a linha de régua')
    return hd.TARGET_H / float(np.median([f.height for f in ref])), Image.open(path).height


def build(loser):
    base, base_h = char_factor(loser)
    src = ROOT / 'art-source' / 'famil-react' / loser
    got = {}
    for n in range(1, plan.SHEETS_PER_LOSER + 1):
        path = plan.sheet_path(loser, n)
        if not path.exists():
            continue
        want = plan.rows_of_sheet(n)
        rows = hd.load_sheet(path)
        if len(rows) != len(want):
            print(f'  aviso: {loser} folha {n}: {len(rows)} linhas, esperado {len(want)} — refazer')
            continue
        factor = base * base_h / Image.open(path).height
        for (winner, ph), frames in zip(want, rows):
            if len(frames) != 4:
                print(f'  aviso: {loser} folha {n} ({winner} {ph}): {len(frames)} quadros, esperado 4 — refazer')
                continue
            got[(winner, ph)] = [hd.prepare(f, factor, 0.85) for f in frames]
    OUT.mkdir(parents=True, exist_ok=True)
    frames_json = {}
    for winner in plan.ORDER:
        a, b = got.get((winner, 'a')), got.get((winner, 'b'))
        if not a or not b:
            continue
        items = [('a', k, im, ax) for k, (im, ax) in enumerate(a)] + [('b', k, im, ax) for k, (im, ax) in enumerate(b)]
        # duas prateleiras (A em cima, B embaixo)
        width = max(sum(im.width + 4 for _, _, im, _ in items[:4]), sum(im.width + 4 for _, _, im, _ in items[4:]))
        ha = max(im.height for _, _, im, _ in items[:4])
        hb = max(im.height for _, _, im, _ in items[4:])
        atlas = Image.new('RGBA', (width, ha + hb + 8), (0, 0, 0, 0))
        pos, x = {}, 0
        for ph, k, im, ax in items[:4]:
            pos[(ph, k)] = (x, 0)
            x += im.width + 4
        x = 0
        for ph, k, im, ax in items[4:]:
            pos[(ph, k)] = (x, ha + 4)
            x += im.width + 4
        for ph, k, im, ax in items:
            atlas.paste(im, pos[(ph, k)])
        out = OUT / f'{winner}-{loser}.webp'
        atlas.save(out, 'WEBP', quality=90, method=6, exact=True)
        frames_json[winner] = {
            ph: [[*pos[(ph, k)], im.width, im.height, round(ax, 1), im.height, 7] for (p2, k, im, ax) in items if p2 == ph]
            for ph in 'ab'
        }
        print(f'{winner} x {loser}: {atlas.width}x{atlas.height}, {out.stat().st_size // 1024} KB')
    src.mkdir(parents=True, exist_ok=True)
    (src / 'frames.json').write_text(json.dumps(frames_json, separators=(',', ':')), encoding='utf-8')


def write_ts():
    data = {}
    for f in sorted((ROOT / 'art-source' / 'famil-react').glob('*/frames.json')):
        loser = f.parent.name
        for winner, fr in json.loads(f.read_text(encoding='utf-8')).items():
            img = OUT / f'{winner}-{loser}.webp'
            data[f'{winner}:{loser}'] = {'v': hashlib.sha1(img.read_bytes()).hexdigest()[:8], 'a': fr['a'], 'b': fr['b']}
    ts = ('// Gerado por tools/build_famil_react.py — não edite à mão.\n'
          '// Reações desenhadas do perdedor nas FAMILIALITIES, por "<vencedor>:<perdedor>".\n'
          '// Quadro: [x, y, largura, altura, ancoraX, ancoraY(pés), 7]; 7 = atlas famil/<vencedor>-<perdedor>.webp\n'
          'export interface FamilReactEntry {\n  v: string;\n  a: number[][];\n  b: number[][];\n}\n'
          f'export const FAMIL_REACT: Record<string, FamilReactEntry> = {json.dumps(data, separators=(",", ":"))};\n')
    (APP / 'src' / 'data' / 'familReactAtlas.ts').write_text(ts, encoding='utf-8')
    print(f'familReactAtlas.ts: {len(data)} duplas')


if __name__ == '__main__':
    for loser in [a for a in sys.argv[1:] if not a.startswith('--')]:
        build(loser)
    write_ts()
