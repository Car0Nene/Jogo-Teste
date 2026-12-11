#!/usr/bin/env python3
"""Trailer v3 (anúncio) — python3 compose3.py h|v [sheet]
Linha do tempo presa à música "Through the Storm" (Adobe Stock): abertura de cinema, logo no impacto,
apresentação dos 9 lutadores (congela + nome), jogo, clímax com nocaute em câmera lenta, tela final e piada."""
import json, math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

MODE = sys.argv[1] if len(sys.argv) > 1 else 'h'
SHEET = len(sys.argv) > 2 and sys.argv[2] == 'sheet'
V = MODE == 'v'
FPS = 30
W, H = (1080, 1920) if V else (1920, 1080)
SR = 48000
T3 = '/home/claude/trailer3'
T2 = '/home/claude/trailer2'
A = '/home/claude/fresh/prototype-2.5d/public'
MG = f'/home/claude/trailer5/mg-{MODE}'
SFX = f'{T3}/sfx'
T5 = '/home/claude/trailer5'
OUT = f'{T5}/familia-fighter-trailer-completo-{"vertical" if V else "16x9"}.mp4'
CFG = json.load(open(f'{T3}/cfg.json'))
CFG5 = json.load(open('/home/claude/trailer5/cfg5.json'))

def capdir(scene):
    for root in ('/home/claude/trailer5', T3, T2):
        if os.path.isdir(f'{root}/cap/{scene}'):
            return f'{root}/cap/{scene}'
    raise FileNotFoundError(scene)

# =================================================================== utilidades de imagem
def ease_out(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3

def zoom_img(im, z, cx=0.5, cy=0.5):
    if abs(z - 1) < 1e-3:
        return im
    w, h = im.size
    cw, ch = w / z, h / z
    x0, y0 = (w - cw) * cx, (h - ch) * cy
    return im.resize((w, h), Image.BICUBIC, box=(x0, y0, x0 + cw, y0 + ch))

_frames = {}
def game(scene, f):
    d = capdir(scene)
    n = len([x for x in os.listdir(d) if x.endswith('.jpg')]) if scene not in _frames else _frames[scene]
    _frames[scene] = n
    f = int(max(0, min(n - 1, f)))
    im = Image.open(f'{d}/{f:05d}.jpg').convert('RGB')
    if im.size != (1920, 1080):
        im = im.resize((1920, 1080), Image.BICUBIC)
    return im

# grade: contraste em curva S, sombras levemente azuladas, luzes quentes, vinheta
_vig = None
def vignette(w, h, strength):
    global _vig
    if _vig is None or _vig[0] != (w, h):
        y, x = np.mgrid[0:h, 0:w].astype(np.float32)
        r = np.sqrt(((x - w / 2) / (w / 2)) ** 2 + ((y - h / 2) / (h / 2)) ** 2) / math.sqrt(2)
        _vig = ((w, h), np.clip(1 - r ** 2.2, 0, 1)[..., None])
    return 1 - strength * (1 - _vig[1])

def grade(im, amount=1.0, sat=1.0, tint=None, vig=0.35):
    a = np.asarray(im, dtype=np.float32) / 255.0
    if sat != 1.0:
        g = (a * [0.299, 0.587, 0.114]).sum(axis=2, keepdims=True)
        a = g + (a - g) * sat
    if amount > 0:
        s = a * a * (3 - 2 * a)  # curva S
        a = a + (s - a) * 0.45 * amount
        lum = (a * [0.299, 0.587, 0.114]).sum(axis=2, keepdims=True)
        shadow = np.clip(1 - lum * 2, 0, 1)
        high = np.clip(lum * 2 - 1, 0, 1)
        a = a + shadow * np.array([-0.02, 0.01, 0.045]) * amount + high * np.array([0.04, 0.015, -0.03]) * amount
    if tint is not None:
        c, k = tint
        a = a * (1 - k) + a * np.array(c) * k
    a = a * vignette(a.shape[1], a.shape[0], vig)
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))

_grain = [np.random.default_rng(i).normal(0, 1, (H // 2, W // 2)).astype(np.float32) for i in range(6)]
def add_grain(im, i, amt=5.0):
    g = _grain[i % 6]
    g = np.kron(g, np.ones((2, 2), np.float32))[..., None]
    a = np.asarray(im, dtype=np.float32) + g * amt
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def flash(im, k, color=(255, 255, 255)):
    if k <= 0:
        return im
    return Image.blend(im, Image.new('RGB', im.size, color), min(1, k))

def impact_frame(im):
    """quadro de impacto (estilo anime/luta): preto e branco estourado"""
    g = im.convert('L').point(lambda v: 255 if v > 120 else 0)
    return Image.merge('RGB', (g, g, g))

def to_canvas(g):
    """quadro 1920x1080 do jogo → tela final (vertical: jogo no meio + fundo desfocado ampliado)"""
    if not V:
        return g
    bg = g.resize((int(1920 * H / 1080), H), Image.BILINEAR)
    x0 = (bg.width - W) // 2
    bg = bg.crop((x0, 0, x0 + W, H)).filter(ImageFilter.GaussianBlur(28))
    bg = Image.blend(bg, Image.new('RGB', bg.size, (0, 0, 0)), 0.45)
    fg = g.resize((W, int(1080 * W / 1920)), Image.LANCZOS)
    bg.paste(fg, (0, (H - fg.height) // 2))
    return bg

# =================================================================== camadas de título (PNG transparente)
_mg = {}
def mg(name, i):
    d = f'{MG}/{name}'
    if name not in _mg:
        _mg[name] = len([x for x in os.listdir(d) if x.endswith('.png')])
    if i < 0 or i >= _mg[name]:
        return None
    return Image.open(f'{d}/{i:04d}.png').convert('RGBA')

# faíscas (Adobe Stock, fundo preto) — somadas com "screen"
_embers = None
def embers(i):
    global _embers
    if _embers is None:
        d = f'{T3}/embers-{MODE}'
        if not os.path.isdir(d):
            os.makedirs(d)
            subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SFX}/fire1.mov', '-vf', f'scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}', '-q:v', '3', f'{d}/%04d.jpg'], check=True)
        _embers = sorted(os.listdir(d))
    return Image.open(f'{T3}/embers-{MODE}/{_embers[i % len(_embers)]}').convert('RGB')

def screen(base, top, k):
    a = np.asarray(base, dtype=np.float32)
    b = np.asarray(top, dtype=np.float32) * k
    return Image.fromarray(np.clip(255 - (255 - a) * (255 - b) / 255, 0, 255).astype(np.uint8))

# =================================================================== linha do tempo
TL = []      # trilha de imagem: (t0, t1, draw(tl, i_local) -> Image RGB)
OV = []      # títulos: (t0, nome)
FX = []      # efeitos: ('flash', t, dur, k) / ('embers', t0, t1, k) / ('bars', t0, t1)
AUD = []     # (t, caminho, ganho, tipo, max_len)

def seg(t0, t1, draw):
    TL.append((t0, t1, draw))

def clip(scene, f0, rate=1.0, zoom=(1.0, 1.0), cy=0.5, g=1.0, sat=1.0, dark=0):
    """trecho do jogo a partir do quadro f0; rate=0.5 → câmera lenta 2x (quadros repetidos)"""
    def draw(dur_frames, i):
        z = zoom[0] + (zoom[1] - zoom[0]) * (i / max(1, dur_frames - 1))
        im = zoom_img(game(scene, f0 + i * rate), z, 0.5, cy)
        out = grade(im, g, sat, vig=0.5 if dark else 0.35)
        return Image.eval(out, lambda v: int(v * dark)) if dark else out
    return draw

def freeze(scene, f, tint=None):
    def draw(dur_frames, i):
        im = game(scene, f)
        if i < 2:
            return impact_frame(zoom_img(im, 1.28, 0.36, 0.62))
        z = 1.28 + 0.08 * ease_out((i - 2) / 40) + 0.0008 * i
        im = zoom_img(im, z, 0.36, 0.62)
        return grade(im, 1.0, 0.85, tint, vig=0.5)
    return draw

def black():
    blk = Image.new('RGB', (1920, 1080), (0, 0, 0))
    return lambda n, i: blk

def sfx(t, name, gain=1.0, kind='fx', max_len=None):
    AUD.append((t, name if name.startswith('/') else f'{SFX}/{name}', gain, kind, max_len))

def nar(t, key, gain=1.1):
    AUD.append((t, f'{A}/assets/voice/arcade/{key}.mp3', gain, 'nar', None))

def game_sfx(scene, f0, f1, t0, rate=1.0, voices=True, effects=True, vgain=1.0):
    p = f'{capdir(scene)}/sounds.json'
    if not os.path.exists(p):
        return
    for ev in json.load(open(p)):
        f = ev['f']
        if f < f0 or f >= f1:
            continue
        t = t0 + (f - f0) / rate / FPS
        kind, a = ev['kind'], ev.get('a') or []
        if kind == 'voice' and voices and a:
            url = a[0]
            if '/arcade/' in url:
                continue
            path = A + url.split('?')[0]
            if os.path.exists(path):
                eff = '/esforco/' in url
                AUD.append((t, path, (0.5 if eff else 1.0) * vgain, 'fx' if eff else 'line', None))
        elif effects and kind == 'sample' and a and a[0] in ('hit_heavy', 'hit_light', 'kick', 'block', 'fall', 'whoosh_light', 'whoosh_heavy'):
            AUD.append((t, f'{A}/assets/sfx/{a[0]}.mp3', 0.7 * (a[1] if len(a) > 1 else 1), 'fx', None))
        elif effects and kind == 'playSpecial':
            AUD.append((t, f'{A}/assets/sfx/whoosh_heavy.mp3', 0.6, 'fx', None))


_cache = {}
def load(path):
    if path not in _cache:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        _cache[path] = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
    return _cache[path]

# ------------------------------------------------------------------- 1. ABERTURA (0 – 32,97 s): cinema
# Trailer completo (v5): mesma música "Through the Storm" e os mesmos pontos de batida do v3;
# narração nova em português (Fish Audio, "Epic Game Announcer"), 13 lutadores e as mecânicas novas.
LOGO_T = 32.97
VO = f'{T3}/vo'   # narração do primeiro trailer (combina com as frases da abertura)
def vo(t, n, gain=1.3):
    AUD.append((t, f'{VO}/vo{n}.wav', gain, 'nar', None))

for tt, n in [(0.9, 1), (5.5, 2), (9.1, 3), (12.7, 4), (16.7, 5), (29.98, 6), (LOGO_T + 0.35, 7)]:
    vo(tt, n)
FX.append(('bars', 0.0, 31.9))
seg(0.0, 5.0, clip('c1_establish', 0, 1.0, (1.0, 1.0), g=1.1, sat=0.8, dark=0.62)); OV.append((0.8, 'st1'))
seg(5.0, 8.6, clip('c2_juraci', 4, 1.0, g=1.1, sat=0.8, dark=0.62)); OV.append((5.4, 'st2'))
seg(8.6, 12.2, clip('c3_pedro', 4, 1.0, g=1.1, sat=0.8, dark=0.62)); OV.append((9.0, 'st3'))
seg(12.2, 16.0, clip('c4_paula', 4, 1.0, g=1.1, sat=0.8, dark=0.62)); OV.append((12.6, 'st4'))
seg(16.0, 20.0, clip('c5_faceoff', 0, 1.0, g=1.15, sat=0.8, dark=0.62)); OV.append((16.6, 'st5'))
sfx(19.2, 'suck_build.wav', 0.6)
C6 = CFG['c6']
seg(20.0, 23.61, clip('c6a_chinelo', C6['a'], 0.9, (1.0, 1.06), g=1.15)); sfx(20.0, 'swoosh_low.wav', 0.7); sfx(20.0 + C6['a_hit'], 'deephit2.wav', 0.8)
seg(23.61, 26.6, clip('c6b_soco', C6['b'], 0.9, (1.02, 1.1), g=1.15)); sfx(23.61, 'whoosh_slam.wav', 0.6); sfx(23.61 + C6['b_hit'], 'deephit8.wav', 0.9)
seg(26.6, 29.98, clip('c6c_arremesso', C6['c'], 0.9, (1.0, 1.05), g=1.15)); sfx(26.6, 'swoosh3.wav', 0.7); sfx(26.6 + C6['c_hit'], 'deephit2.wav', 0.8)
seg(29.98, LOGO_T, black())
OV.append((29.98, 'st6')); sfx(29.98, 'whoosh_slam.wav', 0.8); sfx(29.98, 'deephit8.wav', 0.7)
sfx(31.35, 'shockwave_build.wav', 0.9)

# ------------------------------------------------------------------- 2. LOGO
t = LOGO_T
seg(t, t + 5.0, (lambda: (lambda n, i: Image.new('RGB', (1920, 1080), (8, 4, 2))))())
OV.append((t, 'logo'))
FX.append(('flash', t, 0.35, 1.0)); FX.append(('embers', t, t + 5.0, 0.9)); FX.append(('shake', t, 0.5, 18))
sfx(t, 'boom1.wav', 1.0); sfx(t, 'deephit2.wav', 0.7)

# ------------------------------------------------------------------- 3. LUTADORES (congela + nome), 3 s cada
t = LOGO_T + 5.0
ORDER = ['carlos', 'franciely', 'pedro', 'paula', 'juraci', 'daniel', 'tainara', 'gabi', 'davi', 'vinicius', 'dada', 'alana', 'mateus']
COLORS = {'carlos': (1.0, 0.75, 0.4), 'franciely': (0.55, 0.7, 1.0), 'pedro': (0.55, 1.0, 0.6), 'paula': (1.0, 0.55, 1.0), 'juraci': (1.0, 0.6, 0.8),
          'daniel': (1.0, 0.5, 0.5), 'tainara': (0.55, 0.85, 1.0), 'gabi': (1.0, 0.5, 0.6), 'davi': (0.55, 1.0, 0.6),
          'vinicius': (0.8, 0.55, 1.0), 'dada': (1.0, 0.85, 0.4), 'alana': (1.0, 0.6, 0.7), 'mateus': (0.55, 0.75, 1.0)}
FREEZE = {**CFG['freeze'], **CFG5['freeze']}
REVEAL, RUN = 3.0, 0.9
for fid in ORDER:
    fz = FREEZE[fid]
    seg(t, t + RUN, clip(f'r_{fid}', fz - int(RUN * FPS), 1.0, (1.0, 1.04), g=1.05))
    game_sfx(f'r_{fid}', fz - int(RUN * FPS), fz, t, voices=False)
    sfx(t, 'swoosh3.wav', 0.5)
    tf = t + RUN
    seg(tf, t + REVEAL, freeze(f'r_{fid}', fz, (COLORS[fid], 0.18)))
    OV.append((tf, f'name-{fid}'))
    FX.append(('flash', tf, 0.16, 0.8)); FX.append(('embers', tf, t + REVEAL, 0.45)); FX.append(('shake', tf, 0.22, 10))
    sfx(tf, 'deephit8.wav', 0.75); sfx(tf, 'whoosh_slam.wav', 0.35)
    nar(tf + 0.08, f'name_{fid}')
    nd = len(load(f'{A}/assets/voice/arcade/name_{fid}.mp3')) / SR
    so = 0.08 + max(0.55, nd - 0.12)   # fala do lutador logo depois do nome
    sfx(tf + so, f'{A}/assets/voice/elenco/{fid}/select.mp3', 1.1, 'sel', REVEAL - RUN + 0.85 - so)
    t += REVEAL

# ------------------------------------------------------------------- 4. MECÂNICAS (até 111,04 s)
CLIMAX = 111.04
def block(label, shots, line=None, line_at=0.15):
    """título batido + trechos do jogo com o som gravado"""
    global t
    OV.append((t, label)); sfx(t, 'whoosh_slam.wav', 0.6)
    if line:
        vo(t + line_at, line)
    for sc, f0, dur, *opt in shots:
        o = opt[0] if opt else {}
        seg(t, t + dur, clip(sc, f0, o.get('rate', 1.0), o.get('zoom', (1.12, 1.06)), cy=o.get('cy', 0.58), g=0.75))
        game_sfx(sc, f0, f0 + int(dur * FPS * o.get('rate', 1.0)), t, rate=o.get('rate', 1.0), voices=o.get('voices', True))
        for path, off, gn in o.get('say', []):
            AUD.append((t + off, f'{A}/assets/voice/{path}', gn, 'nar' if path.startswith('arcade/') else 'line', None))
        FX.append(('flash', t, 0.1, 0.35))
        t += dur

M = CFG5['mech']
for b in M:
    block(b['label'], [tuple(s) for s in b['shots']], b.get('line'))
if t < CLIMAX:
    sc, f0 = CFG['filler']
    seg(t, CLIMAX, clip(sc, f0, 1.0, g=0.7)); game_sfx(sc, f0, f0 + int((CLIMAX - t) * FPS), t)
print('mecânicas terminam em', round(t, 2), '(clímax em', CLIMAX, ')')
t = CLIMAX

# ------------------------------------------------------------------- 5. CLÍMAX
OV.append((t, 's-final')); nar(t + 0.1, 'final_round', 1.2); FX.append(('flash', t, 0.2, 0.6))
seg(t, t + 1.6, (lambda: (lambda n, i: grade(game('h_a2', 160), 1.0, 0.4, vig=0.6)))())
t += 1.6
for sc, f0, dur in CFG['supers']:
    seg(t, t + dur, clip(sc, f0, 1.0, (1.2, 1.1), cy=0.6, g=0.9))
    game_sfx(sc, f0, f0 + int(dur * FPS), t)
    FX.append(('flash', t, 0.12, 0.5))
    t += dur
KO = CFG['ko']
END_T = 131.68
seg(t, END_T, clip('k_final', KO['f0'], 1.0, (1.0, 1.06), g=1.0))
game_sfx('k_final', KO['f0'], KO['f0'] + int((END_T - t) * FPS), t, voices=False)
tko = t + (KO['ko'] - KO['f0']) / FPS
FX.append(('flash', tko, 0.5, 1.0)); FX.append(('shake', tko, 0.6, 20))
sfx(tko, 'boom1.wav', 0.9); nar(tko + 0.35, 'ko', 1.3)
t = END_T

# ------------------------------------------------------------------- 6. TELA FINAL
seg(t, 141.0, (lambda: (lambda n, i: Image.new('RGB', (1920, 1080), (8, 4, 2))))())
OV.append((t, 'end')); FX.append(('flash', t, 0.3, 0.9)); FX.append(('embers', t, 141.0, 0.7))
sfx(t, 'deephit2.wav', 0.8)
vo(t + 0.7, 8)

# ------------------------------------------------------------------- 7. PIADA FINAL
t = 141.6
seg(141.0, t, black())
S = CFG['stinger']
seg(t, t + S['dur'], clip('s_chinelo', S['f0'], S['rate'], (1.0, 1.08), g=0.8))
game_sfx('s_chinelo', S['f0'], S['f0'] + int(S['dur'] * FPS * S['rate']), t, rate=S['rate'])
t_hit = t + S['dur']
sfx(t_hit, 'boinks.wav', 1.0); FX.append(('shake', t_hit - 0.1, 0.3, 30))
seg(t_hit, t_hit + 3.0, black()); OV.append((t_hit + 0.2, 'stinger'))
TOTAL = t_hit + 3.0

# =================================================================== render de imagem
TL.sort(key=lambda s: s[0])
def frame(i):
    tt = i / FPS
    seg_ = None
    for s in TL:
        if s[0] <= tt < s[1]:
            seg_ = s
    if seg_ is None:
        base = Image.new('RGB', (1920, 1080), (0, 0, 0))
    else:
        n = int(round((seg_[1] - seg_[0]) * FPS))
        base = seg_[2](n, int(round((tt - seg_[0]) * FPS)))
    im = to_canvas(base)
    # faíscas
    for fx in FX:
        if fx[0] == 'embers' and fx[1] <= tt < fx[2]:
            k = fx[3] * min(1, (tt - fx[1]) / 0.3) * min(1, (fx[2] - tt) / 0.4)
            im = screen(im, embers(int((tt - fx[1]) * FPS)), k)
    # tremor
    for fx in FX:
        if fx[0] == 'shake' and fx[1] <= tt < fx[1] + fx[2]:
            d = 1 - (tt - fx[1]) / fx[2]
            ox, oy = int(math.sin(i * 2.7) * fx[3] * d), int(math.cos(i * 1.9) * fx[3] * d)
            im = zoom_img(im, 1.03).transform(im.size, Image.AFFINE, (1, 0, -ox, 0, 1, -oy), resample=Image.BILINEAR)
    # faixas de cinema (abrem no fim da abertura)
    for fx in FX:
        if fx[0] == 'bars' and fx[1] <= tt < fx[2] + 0.5:
            bh = int((H - W / 2.39) / 2) if not V else int(H * 0.08)
            k = 1 if tt < fx[2] else 1 - (tt - fx[2]) / 0.5
            bh = int(bh * k)
            if bh > 0:
                a = np.asarray(im).copy()
                a[:bh] = 0
                a[H - bh:] = 0
                im = Image.fromarray(a)
    # títulos
    im = im.convert('RGBA')
    for t0, name in OV:
        o = mg(name, int(round((tt - t0) * FPS)))
        if o is not None:
            im.alpha_composite(o)
    im = im.convert('RGB')
    # clarões
    for fx in FX:
        if fx[0] == 'flash' and fx[1] <= tt < fx[1] + fx[2]:
            im = flash(im, fx[3] * (1 - (tt - fx[1]) / fx[2]))
    return add_grain(im, i, 4.0)

NF = int(TOTAL * FPS)
print('duração', round(TOTAL, 2), 's', NF, 'quadros')
if SHEET:
    thumbs = [frame(i).resize((W // 6, H // 6)) for i in range(0, NF, FPS)]
    cols = 10 if not V else 14
    rows = math.ceil(len(thumbs) / cols)
    Sx = Image.new('RGB', (cols * (W // 6), rows * (H // 6)))
    for k, im in enumerate(thumbs):
        Sx.paste(im, ((k % cols) * (W // 6), (k // cols) * (H // 6)))
    Sx.save(f'{T5}/sheet-{MODE}.jpg', quality=80)
    print('sheet ok')
    sys.exit()

# =================================================================== áudio
n = int(TOTAL * SR) + SR
music = load(f'{SFX}/m_storm.wav')[:n].copy()
music = np.pad(music, ((0, max(0, n - len(music))), (0, 0)))
# abertura "abafada": filtro passa-baixa que abre aos poucos até 20 s
out = np.zeros_like(music)
yprev = np.zeros(2, np.float32)
blk = 512
for b0 in range(0, int(22 * SR), blk):
    tt = b0 / SR
    fc = 500 * (40 ** min(1, tt / 20))  # 500 Hz → 20 kHz
    alpha = 1 - math.exp(-2 * math.pi * fc / SR)
    x = music[b0:b0 + blk]
    y = np.empty_like(x)
    for j in range(len(x)):
        yprev = yprev + alpha * (x[j] - yprev)
        y[j] = yprev
    out[b0:b0 + blk] = y
music[: int(22 * SR)] = out[: int(22 * SR)]
gain = np.ones(n, np.float32)
gain[: int(20 * SR)] = np.linspace(0.55, 1.0, int(20 * SR))
# silêncio antes do logo (respiro) e volta seca no impacto
m0, m1 = int(31.0 * SR), int(LOGO_T * SR)
gain[m0:m1] = np.linspace(1, 0, m1 - m0) ** 3
# depois da tela final a música termina sozinha; corta antes da piada
e0 = int(140.3 * SR)
f0 = min(n - e0, int(0.6 * SR))
gain[e0:e0 + f0] *= np.linspace(1, 0, f0)
gain[e0 + f0:] = 0
music *= gain[:, None]

voice = np.zeros((n, 2), np.float32)
fx = np.zeros((n, 2), np.float32)
busy = -1.0
for tt, path, gn, kind, max_len in sorted(AUD, key=lambda e: (e[0], e[3] != 'nar')):
    if not os.path.exists(path):
        print('falta', path)
        continue
    s = load(path)
    if kind in ('line', 'nar'):
        if tt < busy - 0.05 and kind == 'line':
            continue
        busy = tt + len(s) / SR
    if max_len:
        s = s[: int(max_len * SR)].copy()
        f = min(len(s), int(0.08 * SR))
        s[-f:] *= np.linspace(1, 0, f)[:, None]
    i0 = int(tt * SR)
    i1 = min(n, i0 + len(s))
    (fx if kind == 'fx' else voice)[i0:i1] += s[: i1 - i0] * gn
env = np.abs(voice).max(axis=1)
w = int(0.2 * SR)
env = np.convolve(env, np.ones(w) / w, mode='same')
duck = np.convolve(np.where(env > 0.015, 0.45, 1.0), np.ones(w) / w, mode='same').astype(np.float32)
mix = voice * 1.05 + fx * 0.8 + music * 0.62 * duck[:, None]
pk = np.abs(mix)
o = pk > 0.9
mix[o] = np.sign(mix[o]) * (0.9 + (pk[o] - 0.9) * 0.2)
mix = mix[: int(TOTAL * SR)]
mix *= 0.97 / max(1e-6, np.abs(mix).max())
wav = f'{T5}/audio-{MODE}.f32'
mix.astype(np.float32).tofile(wav)

if len(sys.argv) > 2 and sys.argv[2] == 'audio':
    print('audio ok', wav)
    sys.exit()
cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
       '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', wav,
       '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
       '-c:a', 'aac', '-b:a', '256k', '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11', '-movflags', '+faststart', '-shortest', OUT]
proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
for i in range(NF):
    proc.stdin.write(frame(i).tobytes())
    if i % 300 == 0:
        print('quadro', i, '/', NF, flush=True)
proc.stdin.close()
proc.wait()
print('ok', OUT)
