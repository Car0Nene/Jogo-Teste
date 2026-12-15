"""Refaz os atlas -anim-md (e -anim-sm) a partir dos -anim-hd e atualiza HD_ANIM_FULL_SIZE (characterBuilder.ts).

As coordenadas dos quadros ficam no tamanho do -hd; o -md tem de ser a MESMA arte reduzida (mesma
proporção). Quando um -hd é regerado e o -md fica velho, o celular / PC 1080p recortam os quadros
errado (bebês e Daniel/Davi cortados em dez/2026). Rode depois de qualquer build de atlas:
    python3 tools/sheets/sync_md_atlases.py
"""
import json, re, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SPR = ROOT / 'public/assets/sprites'
CB = ROOT / 'src/engine/characterBuilder.ts'
MAX = 3072

sizes = {}
for hd in sorted(SPR.glob('*-anim-hd.webp')):
    fid = hd.name[: -len('-anim-hd.webp')]
    im = Image.open(hd)
    W, H = im.size
    sizes[fid] = [W, H]
    md_path = SPR / f'{fid}-anim-md.webp'
    s = MAX / max(W, H)
    want = (round(W * s), round(H * s))
    if md_path.exists() and Image.open(md_path).size == want and '--force' not in sys.argv:
        continue
    im.convert('RGBA').resize(want, Image.LANCZOS).save(md_path, 'WEBP', quality=86, method=6)
    print('md refeito:', fid, (W, H), '->', want)

# "sm": celular com pouca memória (até 4 GB) ou qualidade Baixa — 2048 px, ~2,3x menos memória de vídeo
MAX_SM = 2048
for hd in sorted(SPR.glob('*-anim-hd.webp')):
    fid = hd.name[: -len('-anim-hd.webp')]
    W, H = sizes[fid]
    sm_path = SPR / f'{fid}-anim-sm.webp'
    s = MAX_SM / max(W, H)
    want = (round(W * s), round(H * s))
    if sm_path.exists() and Image.open(sm_path).size == want and '--force' not in sys.argv and sm_path.stat().st_mtime >= hd.stat().st_mtime:
        continue
    Image.open(hd).convert('RGBA').resize(want, Image.LANCZOS).save(sm_path, 'WEBP', quality=84, method=6)
    print('sm refeito:', fid, (W, H), '->', want)

src = CB.read_text()
m = re.search(r'(const HD_ANIM_FULL_SIZE: Partial<Record<FighterId, \[number, number\]>> = )(\{.*?\});', src)
new = m.group(1) + json.dumps(sizes) + ';'
if src[m.start():m.end()] != new:
    CB.write_text(src[: m.start()] + new + src[m.end():])
    print('HD_ANIM_FULL_SIZE atualizado')
