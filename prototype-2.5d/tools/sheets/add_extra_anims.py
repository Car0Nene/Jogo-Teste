#!/usr/bin/env python3
"""Corta uma folha de poses 4x3 (fundo verde, gerada por IA) e acrescenta as animações no atlas HD
do lutador (<id>-anim-hd.webp + versão -md), atualizando src/data/hdAnimAtlas.ts e o tamanho em
src/engine/characterBuilder.ts.

Linhas da folha: 0 = agarrão (grab), 1 = provocação (taunt), 2 = gestos de fala (talk).
Uso: add_extra_anims.py <folha.png> <id> [--skip r,c ...] [--grab-from-heavy]
  --skip r,c         célula ruim (ex.: com outra pessoa desenhada) fica de fora
  --grab-throw-heavy completa o agarrão com o quadro de impacto do golpe forte do próprio atlas
"""
import argparse, hashlib, json, pathlib, re
import cv2
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
SPRITES = ROOT / 'public/assets/sprites'
ATLAS_TS = ROOT / 'src/data/hdAnimAtlas.ts'
BUILDER_TS = ROOT / 'src/engine/characterBuilder.ts'
ROWS = ['grab', 'taunt', 'talk']


def key_green(rgb):
    img = rgb.astype(np.float32)
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    greenness = g - np.maximum(r, b)
    alpha = np.clip(1.0 - (greenness - 35) / 60.0, 0, 1)
    # tira o reflexo verde das bordas
    g = np.where(greenness > 0, np.maximum(r, b) + np.clip(greenness, 0, 12), g)
    out = np.stack([r, g, b], -1)
    a = (alpha * 255).astype(np.uint8)
    a = cv2.GaussianBlur(a, (3, 3), 0)
    return np.clip(out, 0, 255).astype(np.uint8), a


def largest_blob(a):
    m = (a > 40).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    if n <= 1:
        return a
    big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    keep = np.zeros_like(m)
    area = st[big, cv2.CC_STAT_AREA]
    for k in range(1, n):
        # junta pedaços grandes perto do corpo (ex.: mão separada), descarta poeira
        if k == big or st[k, cv2.CC_STAT_AREA] > area * 0.02:
            keep[lab == k] = 1
    return (a * keep).astype(np.uint8)


def cut_cells(path):
    im = np.array(Image.open(path).convert('RGB'))
    h, w = im.shape[:2]
    ch, cw = h // 3, w // 4
    out = {}
    for r in range(3):
        for c in range(4):
            cell = im[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
            rgb, a = key_green(cell)
            m = max(4, ch // 120)
            a[:m] = 0; a[-m:] = 0; a[:, :m] = 0; a[:, -m:] = 0
            a = largest_blob(a)
            ys, xs = np.nonzero(a > 40)
            if not len(ys):
                continue
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            # pés: média x da faixa de baixo do corpo
            band = a[max(y0, y1 - int((y1 - y0) * 0.08)):y1]
            fx = np.nonzero(band > 40)[1].mean()
            out[(r, c)] = dict(rgba=np.dstack([rgb, a])[y0:y1, x0:x1], foot_x=fx - x0)
    return out


def load_ts_json(text, name):
    # objetos grandes terminam em "} as ...", o de versões em "};"
    m = re.search(rf'export const {name}[^=]*= (\{{.*?\}})(?: as |;)', text, re.S)
    return json.loads(m.group(1)), m


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sheet')
    ap.add_argument('id')
    ap.add_argument('--skip', nargs='*', default=[])
    ap.add_argument('--grab-throw-heavy', action='store_true')
    args = ap.parse_args()
    fid = args.id
    skip = {tuple(int(v) for v in s.split(',')) for s in args.skip}

    ts = ATLAS_TS.read_text()
    anims, m_anims = load_ts_json(ts, 'HD_ANIMS')
    fa = anims[fid]
    for k in ROWS:
        fa.pop(k, None)

    cells = cut_cells(args.sheet)
    # escala: a pose de guarda da folha (0,0) fica da altura média do idle do atlas
    idle_h = np.mean([f[3] for f in fa['idle']])
    ref = cells.get((0, 0)) or next(iter(cells.values()))
    scale = idle_h / ref['rgba'].shape[0]

    atlas_path = SPRITES / f'{fid}-anim-hd.webp'
    atlas = Image.open(atlas_path).convert('RGBA')
    W, H = atlas.size
    # onde cabe: primeira linha livre depois do último quadro usado
    used_bottom = 0
    for frames in list(fa.values()):
        for f in frames:
            used_bottom = max(used_bottom, f[1] + f[3])
    forms, _ = load_ts_json(ts, 'HD_FORM_ANIMS')
    for key, fm in forms.items():
        if key.startswith(fid + '@'):
            for frames in fm.values():
                for f in frames:
                    used_bottom = max(used_bottom, f[1] + f[3])

    tiles = {}
    for (r, c), cell in sorted(cells.items()):
        if (r, c) in skip:
            continue
        rgba = cell['rgba']
        h, w = rgba.shape[:2]
        nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
        img = Image.fromarray(rgba, 'RGBA').resize((nw, nh), Image.LANCZOS)
        tiles[(r, c)] = (img, cell['foot_x'] * scale)

    gap = 4
    x, y, row_h = 0, used_bottom + gap, 0
    placed = {}
    for key, (img, foot) in tiles.items():
        if x + img.width > W:
            x, y, row_h = 0, y + row_h + gap, 0
        placed[key] = (x, y, img, foot)
        x += img.width + gap
        row_h = max(row_h, img.height)
    new_h = max(H, y + row_h + gap)
    if new_h > 8192:
        raise SystemExit(f'atlas passaria de 8192 px ({new_h})')
    out = Image.new('RGBA', (W, new_h), (0, 0, 0, 0))
    out.paste(atlas, (0, 0))
    for (r, c), (px, py, img, foot) in placed.items():
        out.paste(img, (px, py))
        frame = [px, py, img.width, img.height, round(float(foot), 1), img.height, 6]
        fa.setdefault(ROWS[r], []).append(frame)
    if args.grab_throw_heavy and 'grab' in fa and fa.get('heavy'):
        hv = fa['heavy']
        fa['grab'] = (fa['grab'] + [hv[min(2, len(hv) - 1)]])[:4]
        while len(fa['grab']) < 4:
            fa['grab'].insert(1, fa['grab'][min(1, len(fa['grab']) - 1)])
    out.save(atlas_path, 'WEBP', quality=90, method=6)
    md_scale = 3072 / max(W, new_h)
    md = out.resize((round(W * md_scale), round(new_h * md_scale)), Image.LANCZOS)
    md.save(SPRITES / f'{fid}-anim-md.webp', 'WEBP', quality=86, method=6)

    # dados
    anims[fid] = fa
    ts = ts[:m_anims.start(1)] + json.dumps(anims, separators=(',', ':')) + ts[m_anims.end(1):]
    vers, m_v = load_ts_json(ts, 'HD_ANIM_VERSION')
    vers[fid] = hashlib.sha1(atlas_path.read_bytes()).hexdigest()[:8]
    ts = ts[:m_v.start(1)] + json.dumps(vers) + ts[m_v.end(1):]
    ATLAS_TS.write_text(ts)
    b = BUILDER_TS.read_text()
    m = re.search(r'const HD_ANIM_FULL_SIZE[^=]*= (\{.*?\});', b, re.S)
    sizes = json.loads(m.group(1))
    sizes[fid] = [W, new_h]
    b = b[:m.start(1)] + json.dumps(sizes) + b[m.end(1):]
    BUILDER_TS.write_text(b)
    print('ok', fid, 'quadros:', {k: len(fa.get(k, [])) for k in ROWS}, 'atlas', (W, new_h), 'escala', round(scale, 3))


if __name__ == '__main__':
    main()
