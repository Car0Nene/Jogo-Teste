#!/usr/bin/env python3
"""Animação a partir de um vídeo em fundo verde (dez/2026) — o método do Mortal Kombat clássico.

O lutador é filmado (vídeo gerado por IA a partir do próprio desenho do jogo, num fundo verde,
câmera lateral acompanhando) e cada quadro do vídeo vira um quadro do atlas: o movimento é real,
sem quadro intermediário inventado.

    python3 tools/sheets/video_to_frames.py <id> <anim> <video.mp4> [--frames 12] [--cycle auto|N]
        [--start N] [--preview saida.png] [--dry]

  - tira o fundo verde (chave por cor com despill, maior pedaço conectado);
  - mede o ciclo (o atraso em quadros em que a silhueta se repete: um passo esquerdo + um direito);
  - escolhe N quadros igualmente espaçados num ciclo, começando no quadro de pernas mais abertas;
  - escala para a altura da animação atual do lutador (mesma escala de pixel do atlas);
  - âncora X no quadril, com o mesmo afastamento quadril→âncora do parado (sem pulo na troca);
  - troca a animação no atlas via repack_atlas e roda align_feet + build_frame_boxes.
"""
import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import repack_atlas  # noqa: E402

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[2]
SPR = ROOT / 'public/assets/sprites'
TOOLS = ROOT.parent / 'tools'


def key_green(rgb):
    """Alfa por "verdice" (g acima de r e b), suave nas bordas, e despill do verde que sobra."""
    f = rgb.astype(np.float32)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    green = g - np.maximum(r, b)
    # verde do fundo nos vídeos fica acima de ~45; pele/roupa abaixo de ~10
    a = np.clip((38 - green) / (38 - 12), 0, 1)
    a = (a * 255).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 128).astype(np.uint8), 8)
    if n > 1:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        keep = cv2.dilate((lab == big).astype(np.uint8), np.ones((5, 5), np.uint8))
        a = (a * keep).astype(np.uint8)
    a = cv2.erode(a, np.ones((3, 3), np.uint8))
    a = cv2.GaussianBlur(a, (3, 3), 0)
    # despill: o verde nunca passa do maior entre vermelho e azul; na borda (meio transparente),
    # nem da média deles — tira o contorno amarelado/esverdeado da pele e do cabelo
    g2 = np.minimum(g, np.maximum(r, b))
    edge = (a > 0) & (a < 250)
    g2 = np.where(edge, np.minimum(g2, (r + b) * 0.5 + 4), g2)
    out = np.dstack([r, g2, b]).clip(0, 255).astype(np.uint8)
    return np.dstack([out, a])


def bbox(a):
    ys, xs = np.nonzero(a > 40)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def hip_x(a):
    x0, y0, x1, y1 = bbox(a)
    h = y1 - y0
    band = a[y0 + int(h * 0.42):y0 + int(h * 0.6)] > 128
    ys, xs = np.nonzero(band)
    return float(xs.mean())


def silhouette(a, size=(48, 96)):
    x0, y0, x1, y1 = bbox(a)
    hx = hip_x(a)
    h = y1 - y0
    half = h * 0.45
    crop = np.zeros((h, int(half * 2)), np.float32)
    sx0 = int(hx - half)
    for x in range(crop.shape[1]):
        xx = sx0 + x
        if 0 <= xx < a.shape[1]:
            crop[:, x] = a[y0:y1, xx] / 255.0
    return cv2.resize(crop, size, interpolation=cv2.INTER_AREA)


def leg_spread(a):
    x0, y0, x1, y1 = bbox(a)
    h = y1 - y0
    band = a[y1 - int(h * 0.06):y1] > 128
    xs = np.nonzero(band.any(0))[0]
    return xs.max() - xs.min() if len(xs) else 0


def atlas_data():
    src = (ROOT / 'src/data/hdAnimAtlas.ts').read_text()
    i = src.index('export const HD_ANIMS')
    j = src.index('{', src.index('=', i))
    return json.JSONDecoder().raw_decode(src[j:])[0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('fid')
    ap.add_argument('anim')
    ap.add_argument('video')
    ap.add_argument('--frames', type=int, default=12)
    ap.add_argument('--cycle', default='auto')
    ap.add_argument('--start', type=int, default=-1)
    ap.add_argument('--skip', type=int, default=6, help='quadros do começo ignorados (o vídeo "arranca")')
    ap.add_argument('--min-cycle', type=int, default=14)
    ap.add_argument('--mode', choices=['cycle', 'jump'], default='cycle',
                    help='jump: só o trecho no ar (do pé sair do chão até tocar de novo), quadros espaçados no tempo')
    ap.add_argument('--trim', type=int, default=0, help='pulo: corta N quadros de cada ponta do trecho no ar (rosto borrado na decolagem/pouso)')
    ap.add_argument('--preview')
    ap.add_argument('--dry', action='store_true')
    args = ap.parse_args()

    with tempfile.TemporaryDirectory() as td:
        subprocess.run(['ffmpeg', '-v', 'error', '-i', args.video, f'{td}/f%04d.png'], check=True)
        files = sorted(Path(td).glob('f*.png'))[args.skip:]
        frames = [key_green(np.array(Image.open(p).convert('RGB'))) for p in files]
    sil = [silhouette(f[..., 3]) for f in frames]
    n = len(frames)

    stand_h = None
    if args.mode == 'jump':
        bots = np.array([bbox(f[..., 3])[3] for f in frames], np.float32)
        tops = np.array([bbox(f[..., 3])[1] for f in frames], np.float32)
        ground = float(np.median(bots[:8]))
        stand_h = float(np.median(ground - tops[:8]))
        air = bots < ground - stand_h * 0.04
        # maior trecho contínuo no ar
        best_len, a, b, k = 0, 0, 0, 0
        while k < n:
            if air[k]:
                s0 = k
                while k < n and air[k]:
                    k += 1
                if k - s0 > best_len:
                    best_len, a, b = k - s0, s0, k - 1
            else:
                k += 1
        if best_len < 4:
            raise SystemExit('não achei o pulo no vídeo (pé não sai do chão)')
        a, b = a + args.trim, b - args.trim
        picks = [round(a + i * (b - a) / (args.frames - 1)) for i in range(args.frames)]
        print(f'{args.fid}.{args.anim}: no ar do quadro {a} ao {b} ({best_len} quadros), escolhidos {picks}')
    else:
        if args.cycle == 'auto':
            # ciclo = atraso com menor diferença média de silhueta (um passo de cada perna)
            best, cyc = 1e9, None
            for lag in range(args.min_cycle, min(60, n // 2)):
                d = np.mean([np.abs(sil[t] - sil[t + lag]).mean() for t in range(n - lag)])
                if d < best:
                    best, cyc = d, lag
        else:
            cyc = int(args.cycle)
        if args.start >= 0:
            start = args.start
        else:
            # começa onde o ciclo fecha melhor: o quadro t e o t+ciclo mais parecidos (o loop não dá pulo)
            cand = range(0, n - cyc)
            start = min(cand, key=lambda t: np.abs(sil[t] - sil[t + cyc]).mean() + 0.002 * abs(t - n // 2) / n)
        picks = [start + round(k * cyc / args.frames) for k in range(args.frames)]
        print(f'{args.fid}.{args.anim}: {n} quadros úteis, ciclo {cyc} quadros, início {start}, escolhidos {picks}')

    data = atlas_data()
    fa = data[args.fid]
    if stand_h is not None:
        # pulo: escala pela pessoa em pé antes de pular, igual ao parado (encolhida no ar fica menor)
        scale = float(np.median([f[3] for f in fa['idle']])) / stand_h
    else:
        ref = fa.get(args.anim) or fa['idle']
        target_h = float(np.median([f[3] for f in ref]))
        heights = [bbox(frames[t][..., 3])[3] - bbox(frames[t][..., 3])[1] for t in picks]
        scale = target_h / float(np.median(heights))
    # afastamento quadril -> âncora no parado (para a troca parado/andando não dar pulo)
    atlas = np.array(Image.open(SPR / f'{args.fid}-anim-hd.webp').getchannel('A'))
    offs = []
    for f in fa['idle']:
        x, y, w, h, ax = f[:5]
        offs.append(hip_x(atlas[y:y + h, x:x + w]) - ax)
    idle_off = float(np.mean(offs))

    tiles = []
    for t in picks:
        fr = frames[t]
        x0, y0, x1, y1 = bbox(fr[..., 3])
        pad = 2
        x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
        x1, y1 = min(fr.shape[1], x1 + pad), y1
        crop = Image.fromarray(fr[y0:y1, x0:x1], 'RGBA')
        w, h = crop.size
        crop = crop.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
        ca = np.array(crop.getchannel('A'))
        ax = hip_x(ca) - idle_off
        tiles.append((crop, ax))

    if args.preview:
        cw = max(t.width for t, _ in tiles) + 40
        ch = max(t.height for t, _ in tiles) + 20
        prev = Image.new('RGBA', (cw * len(tiles), ch), (40, 40, 48, 255))
        for k, (t, ax) in enumerate(tiles):
            prev.alpha_composite(t, (int(k * cw + cw / 2 - ax), ch - 10 - t.height))
        prev.convert('RGB').save(args.preview)
        print('prévia:', args.preview)
    if args.dry:
        return
    repack_atlas.repack(args.fid, {args.anim: tiles})
    subprocess.run([sys.executable, str(TOOLS / 'align_feet.py')], check=True)
    subprocess.run([sys.executable, str(TOOLS / 'build_frame_boxes.py')], check=True, stdout=subprocess.DEVNULL)


if __name__ == '__main__':
    main()
