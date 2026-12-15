"""Monta o atlas de animação HD de um lutador a partir de folhas com fundo verde chroma.

Mesmo processo que deixou o Pedro bem animado (tools/build_pedro_hd.py), generalizado:
cada lutador tem 4 folhas em art-source/<id>-hd/, em grade 4 x 3, uma animação por linha.

  locomocao.png  idle x4 | walk x4 | run x4
  golpes.png     light x4 | medium x4 | heavy x4
  aereo.png      jump x4 | flykick x4 | crouch x2 + guard x2
  dano.png       hurt x4 | knockdown x4 | getup x2 + win x2

Escala: em cada folha, uma linha de quadros "de pé" serve de régua (REF) e é igualada à
altura-alvo do Pedro, então todas as folhas ficam na mesma escala sem ajuste manual.

Saídas:
  prototype-2.5d/public/assets/sprites/<id>-anim-hd.webp
  art-source/<id>-hd/frames.json
  prototype-2.5d/src/data/hdAnimAtlas.ts   (todos os lutadores que têm frames.json)

Uso:  python3 tools/build_fighter_hd.py <id> [<id> ...]
      python3 tools/build_fighter_hd.py --only-ts
"""
import hashlib
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / 'prototype-2.5d'
TARGET_H = 545          # altura de um quadro "de pé" no atlas (igual ao Pedro, escala 4.2)
ATLAS_W = 2560
MAX_ATLAS = 4096        # limite seguro de textura em celulares
WIDE_MAX = 8192         # atlas completo (só desktop com textura ≥ 8192)

spec = importlib.util.spec_from_file_location('cut', ROOT / 'tools' / 'pedro_hd_cut.py')
cut = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cut)

# folha -> linhas; cada linha é [(animação, quantidade), ...]; REF = animação usada como régua
SHEETS = {
    'locomocao': {'rows': [[('idle', 4)], [('walk', 4)], [('run', 4)]], 'ref': 'idle'},
    'golpes': {'rows': [[('light', 4)], [('medium', 4)], [('heavy', 4)]], 'ref': 'light'},
    'aereo': {'rows': [[('jump', 4)], [('flykick', 4)], [('crouch', 2), ('guard', 2)]], 'ref': 'guard'},
    'dano': {'rows': [[('hurt', 4)], [('knockdown', 4)], [('getup', 2), ('win', 2)]], 'ref': 'win'},
}
# Formas com roupa própria: folhas extras <forma>-<folha>.png; as animações ganham o prefixo "<forma>:".
FORMS = {'carlos': {'crente': ['locomocao', 'golpes'], 'gordao': ['locomocao', 'golpes']},
         'pedro': {'hulk': ['locomocao', 'golpes']}}
# Folhas extras opcionais de golpes especiais (uma animação pode ocupar várias linhas, em ordem).
# ref_n: só os primeiros N quadros da régua contam (ex.: os quadros "normais" antes da deformação);
# anchor_low: fração da altura a partir da qual se calcula a âncora X (0.85 = só os pés).
EXTRA = {
    'daniel': {'bundada': {'rows': [[('bundada', 4)], [('bundada', 4)], [('bundada', 4)]],
                           'ref': 'bundada', 'ref_n': 4, 'anchor_low': 0.85}},
    # Pedro: bebendo, virando Monstrão (cresce de propósito: régua só nos quadros normais) e soltando a fumaça
    'pedro': {'especiais': {'rows': [[('drink', 4)], [('hulkPower', 4)], [('smoke', 4)]],
                            'ref': 'drink', 'ref_n': 4, 'anchor_low': 0.85}},
    # Vinicius: soco baixo, rasteira e o especial da máquina de cortar cabelo (régua = 1º quadro do especial, de pé)
    'vinicius': {'especiais': {'rows': [[('lowLight', 4)], [('lowHeavy', 4)], [('special', 4)]],
                               'ref': 'special', 'ref_n': 1, 'anchor_low': 0.85}},
    # Alana: cutucada agachada, giro no chão e o arremesso da lancheira (régua = 1º quadro do especial, de pé)
    'alana': {'especiais': {'rows': [[('lowLight', 4)], [('lowHeavy', 4)], [('special', 4)]],
                            'ref': 'special', 'ref_n': 1, 'anchor_low': 0.85}},
    # Dadá: rodo rasteiro + rasteira, a corrida do "Já vou, Juraci!", o balde e a oração
    'dada': {'especiais': {'rows': [[('lowLight', 2), ('lowHeavy', 2)], [('special', 4)], [('splash', 2), ('pray', 2)]],
                           'ref': 'special', 'ref_n': 1, 'anchor_low': 0.85}},
    # Mateus (no andador): chocalho rente ao chão, andador girando e o choro sônico
    'mateus': {'especiais': {'rows': [[('lowLight', 4)], [('lowHeavy', 4)], [('special', 4)]],
                             'ref': 'special', 'ref_n': 1, 'anchor_low': 0.85}},
}
# FAMILIALITY no estilo Mortal Kombat: 8 quadros do golpe (linhas 1–2) e 4 da comemoração (linha 3)
# Vinicius: agarrão, provocação e quadros de fala (folha extras.png)
EXTRA['vinicius']['extras'] = {'rows': [[('grab', 4)], [('taunt', 4)], [('talk', 4)]], 'ref': 'grab', 'ref_n': 1, 'anchor_low': 0.85}
_FAMIL_SHEET = {'rows': [[('famil', 4)], [('famil', 4)], [('familEnd', 4)]], 'ref': 'famil', 'ref_n': 1, 'anchor_low': 0.85}
for _fid in ('juraci', 'carlos', 'pedro', 'paula', 'franciely', 'tainara', 'vinicius', 'dada', 'gabi', 'daniel', 'davi', 'mateus', 'alana'):
    if (ROOT / 'art-source' / f'{_fid}-hd' / 'familiality.png').exists():
        EXTRA.setdefault(_fid, {})['familiality'] = _FAMIL_SHEET
# reações do perdedor na FAMILIALITY: susto, levando o golpe e tonto (todos os 13)
_REACT_SHEET = {'rows': [[('reactShock', 4)], [('reactHit', 4)], [('reactDizzy', 4)]], 'ref': 'reactShock', 'ref_n': 1, 'anchor_low': 0.85}
for _fid in ('juraci', 'carlos', 'pedro', 'paula', 'franciely', 'daniel', 'tainara', 'vinicius', 'dada', 'gabi', 'davi', 'alana', 'mateus'):
    EXTRA.setdefault(_fid, {})['reacao'] = _REACT_SHEET
# Animações com quadros já recortados (PNG com transparência), ex.: tirados de vídeo do Kling.
# art-source/<id>-hd/<pasta>/<animação>/NN.png; substituem a animação de mesmo nome das folhas.
# ref: animação cujo 1º quadro (postura de luta, de pé) vira a régua de escala.
# gen/: quadros já recortados e na escala do atlas (golpes baixos e especiais gerados a partir das
# próprias sprites como referência) — factor 1.0, sem régua
_GEN = lambda anims: {'anims': anims, 'factor': 1.0, 'anchor_low': 0.7}
FRAME_DIRS = {
    'juraci': {'kling': {'anims': ['light', 'heavy', 'special'], 'ref': 'light'}, 'gen': _GEN(['lowLight', 'lowHeavy', 'pray', 'praise'])},
    'carlos': {'gen': _GEN(['tf_gordao', 'lowLight', 'lowHeavy', 'special', 'pray', 'praise'])},
    'pedro': {'gen': _GEN(['lowLight', 'lowHeavy', 'smoke'])},
    'daniel': {'gen': _GEN(['tf_praia', 'lowLight', 'lowHeavy', 'dance'])},
    'franciely': {'gen': _GEN(['tf_brava', 'lowLight', 'lowHeavy', 'mama', 'pray', 'praise'])},
    'gabi': {'gen': _GEN(['lowLight', 'lowHeavy', 'dance'])},
    'paula': {'gen': _GEN(['tf_paulaFury', 'lowLight', 'lowHeavy', 'special', 'pray', 'praise'])},
    'tainara': {'gen': _GEN(['tf_ricePower', 'lowLight', 'lowHeavy', 'special'])},
    'davi': {'gen': _GEN(['tf_daviPurple', 'lowLight', 'lowHeavy', 'special'])},
}

# quadros usados de cada animação (índices dentro da linha) — permite descartar um quadro ruim
PICK = {('vinicius', 'lowLight'): (0, 1, 3), ('vinicius', 'lowHeavy'): (0, 1, 3), ('pedro', 'drink'): (1,), ('pedro', 'smoke'): (1, 2), ('pedro', 'hulk:run'): (0, 1, 3)}  # o jogo usa 1 quadro bebendo e 2 da fumaça
# quadros que o gerador desenhou virados para a esquerda: (lutador, animação) -> índices a espelhar
FLIP = {('daniel', 'bundada'): (9, 10)}  # bundada saiu com o bumbum para a esquerda


def key_by_distance(rgb):
    """Recorte para personagem VERDE (Monstrão): mede a distância até a cor do fundo (amostrada nas
    bordas) em vez de remover tudo que é verde, e não neutraliza o verde da pele."""
    a = rgb.astype(np.float32)
    border = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    dist = np.sqrt(((a - bg) ** 2).sum(-1))
    alpha = np.clip((dist - 38.0) / 42.0, 0.0, 1.0)
    # só tira o reflexo do fundo nas bordas semitransparentes
    edge = (alpha < 0.98)[..., None]
    g2 = np.where(edge[..., 0], np.minimum(a[..., 1], np.maximum(a[..., 0], a[..., 2]) + 30.0), a[..., 1])
    out = np.stack([a[..., 0], g2, a[..., 2], alpha * 255.0], axis=-1)
    return np.clip(out, 0, 255).astype(np.uint8)


# folhas que usam o recorte por distância (o personagem é verde)
KEY_BY_DISTANCE = {('pedro', 'hulk-locomocao'), ('pedro', 'hulk-golpes'), ('pedro', 'especiais')}


def load_sheet(path, by_distance=False):
    rgb = np.array(Image.open(path).convert('RGB'))
    rgba = key_by_distance(rgb) if by_distance else cut.key_green(rgb)
    min_area = max(2500, int(rgb.shape[0] * rgb.shape[1] * 0.0035))
    lab, boxes = cut.components(rgba[..., 3], min_area)
    rows = []
    for row in cut.order_boxes(boxes):
        frames = []
        for x1, y1, x2, y2, area, lid in row:
            crop = rgba[y1:y2, x1:x2].copy()
            crop[..., 3] = np.where(lab[y1:y2, x1:x2] == lid, crop[..., 3], 0)
            frames.append(Image.fromarray(crop, 'RGBA'))
        rows.append(frames)
    return rows


def prepare(im, factor, anchor_low=0.55):
    w, h = max(1, round(im.width * factor)), max(1, round(im.height * factor))
    im = im.resize((w, h), Image.LANCZOS)
    if factor > 1.15:
        rgb = im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
        im = Image.merge('RGBA', (*rgb.split(), im.getchannel('A')))
    a = np.array(im.getchannel('A')).astype(np.float32)
    ys, xs = np.nonzero(a > 20)
    # âncora X: centro de massa da metade de baixo (pés/quadril), estável entre quadros
    low = ys > im.height * anchor_low
    if low.sum() > 50:
        ys, xs = ys[low], xs[low]
    ax = float((xs * a[ys, xs]).sum() / a[ys, xs].sum())
    return im, ax


def build(fid):
    src = ROOT / 'art-source' / f'{fid}-hd'
    anims, problems = {}, []
    jobs = [(sheet, cfg, '') for sheet, cfg in SHEETS.items()]
    for form, sheets in FORMS.get(fid, {}).items():
        jobs += [(f'{form}-{sh}', SHEETS[sh], f'{form}:') for sh in sheets]
    jobs += [(sh, cfg, '') for sh, cfg in EXTRA.get(fid, {}).items()]
    for sheet, cfg, prefix in jobs:
        path = src / f'{sheet}.png'
        if not path.exists():
            if sheet in EXTRA.get(fid, {}):
                continue
            problems.append(f'{sheet}: arquivo ausente')
            continue
        rows = load_sheet(path, (fid, sheet) in KEY_BY_DISTANCE)
        if len(rows) != len(cfg['rows']):
            problems.append(f'{sheet}: {len(rows)} linhas encontradas, esperado {len(cfg["rows"])}')
        got = {}
        for spec_row, frames in zip(cfg['rows'], rows):
            want = sum(n for _, n in spec_row)
            if len(frames) != want:
                problems.append(f'{sheet}: linha {spec_row[0][0]} tem {len(frames)} quadros, esperado {want}')
                continue
            i = 0
            for anim, n in spec_row:
                got.setdefault(anim, []).extend(frames[i:i + n])
                i += n
        ref = got.get(cfg['ref'])
        if ref and cfg.get('ref_n'):
            ref = ref[:cfg['ref_n']]
        if not ref:
            problems.append(f'{sheet}: sem régua ({cfg["ref"]}), folha ignorada')
            continue
        factor = TARGET_H / float(np.median([f.height for f in ref]))
        for anim, frames in got.items():
            keep = PICK.get((fid, prefix + anim))
            sel = [frames[k] for k in keep] if keep else frames
            flip = FLIP.get((fid, prefix + anim), ())
            sel = [f.transpose(Image.FLIP_LEFT_RIGHT) if k in flip else f for k, f in enumerate(sel)]
            anims[prefix + anim] = [prepare(f, factor, cfg.get('anchor_low', 0.55)) for f in sel]
    for folder, cfg in FRAME_DIRS.get(fid, {}).items():
        base = src / folder
        got = {}
        for anim in cfg['anims']:
            files = sorted((base / anim).glob('*.png'))
            if files:
                got[anim] = [Image.open(f).convert('RGBA') for f in files]
        if cfg.get('factor'):
            factor = cfg['factor']
        else:
            ref = got.get(cfg['ref'])
            if not ref:
                problems.append(f'{folder}: sem quadros de régua ({cfg["ref"]})')
                continue
            factor = TARGET_H / float(ref[0].height)
        for anim, frames in got.items():
            anims[anim] = [prepare(f, factor, cfg.get('anchor_low', 0.6)) for f in frames]
    if not anims:
        raise SystemExit(f'{fid}: nenhuma folha utilizável — ' + '; '.join(problems))
    # empacota em prateleiras (mais altos primeiro)
    items = [(a, k, im, ax) for a, fr in anims.items() for k, (im, ax) in enumerate(fr)]
    width = ATLAS_W
    while True:
        x = y = rowh = 0
        pos = {}
        for a, k, im, ax in sorted(items, key=lambda t: -t[2].height):
            if x + im.width + 4 > width:
                x, y, rowh = 0, y + rowh + 4, 0
            pos[(a, k)] = (x, y)
            x += im.width + 4
            rowh = max(rowh, im.height)
        height = y + rowh + 4
        # cabe em 4096 (celular) → pronto; se não couber, alarga até ficar quase quadrado: assim a versão
        # "md" (lado máximo 3072) perde menos resolução do que perderia com um atlas alto e estreito
        if height <= MAX_ATLAS or (width >= MAX_ATLAS and height <= width) or width >= WIDE_MAX:
            break
        width = min(WIDE_MAX, width + 512)
    atlas = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    for a, k, im, ax in items:
        atlas.paste(im, pos[(a, k)])
    out_img = APP / 'public' / 'assets' / 'sprites' / f'{fid}-anim-hd.webp'
    atlas.save(out_img, 'WEBP', quality=90, method=6, exact=True)
    frames = {
        a: [[*pos[(a, k)], im.width, im.height, round(ax, 1), im.height, 6] for k, (im, ax) in enumerate(fr)]
        for a, fr in anims.items()
    }
    (src / 'frames.json').write_text(json.dumps(frames, separators=(',', ':')), encoding='utf-8')
    kb = out_img.stat().st_size // 1024
    print(f'{fid}: atlas {width}x{height}, {len(items)} quadros, {kb} KB; animações: {", ".join(frames)}')
    for p in problems:
        print(f'  aviso: {p}')


def write_ts():
    data, forms, versions = {}, {}, {}
    for f in sorted((ROOT / 'art-source').glob('*-hd/frames.json')):
        fid = f.parent.name[:-3]
        allf = json.loads(f.read_text(encoding='utf-8'))
        data[fid] = {k: v for k, v in allf.items() if ':' not in k}
        for k, v in allf.items():
            if ':' in k:
                form, anim = k.split(':', 1)
                forms.setdefault(f'{fid}@{form}', {})[anim] = v
        img = APP / 'public' / 'assets' / 'sprites' / f'{fid}-anim-hd.webp'
        versions[fid] = hashlib.sha1(img.read_bytes()).hexdigest()[:8]
    ts = ('// Gerado por tools/build_fighter_hd.py — não edite à mão.\n'
          '// Quadro: [x, y, largura, altura, ancoraX, ancoraY(pés), 6]; 6 = atlas <id>-anim-hd.webp\n'
          "import type { FighterId } from './fighters';\n"
          "import type { SpriteAnimMap } from './spriteAtlas';\n\n"
          f'export const HD_ANIM_VERSION: Partial<Record<FighterId, string>> = {json.dumps(versions)};\n\n'
          'export const HD_ANIMS: Partial<Record<FighterId, SpriteAnimMap>> = '
          f'{json.dumps(data, separators=(",", ":"))} as Partial<Record<FighterId, SpriteAnimMap>>;\n\n'
          '/** Animações de formas com roupa própria, por "<id>@<forma>" (ex.: carlos@crente = Modo Fé). */\n'
          'export const HD_FORM_ANIMS: Record<string, SpriteAnimMap> = '
          f'{json.dumps(forms, separators=(",", ":"))} as Record<string, SpriteAnimMap>;\n')
    (APP / 'src' / 'data' / 'hdAnimAtlas.ts').write_text(ts, encoding='utf-8')
    print('hdAnimAtlas.ts:', ', '.join(data) or '(vazio)')


if __name__ == '__main__':
    args = sys.argv[1:]
    for fid in [a for a in args if not a.startswith('--')]:
        build(fid)
    write_ts()
    # cada quadro encaixado pelo pé de apoio (sem escorregar) e caixas de golpe tiradas do desenho
    import subprocess
    here = Path(__file__).resolve().parent
    subprocess.run([sys.executable, str(here / 'align_feet.py')], check=True)
    subprocess.run([sys.executable, str(here / 'build_frame_boxes.py')], check=True)
