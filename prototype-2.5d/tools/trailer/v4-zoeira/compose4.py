#!/usr/bin/env python3
"""Trailer engraçado (v4) a partir do v3 (anúncio) — python3 compose3.py h|v [sheet]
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
T4 = '/home/claude/trailer4'
MG = f'{T4}/mg-{MODE}'
SFX = f'{T3}/sfx'
OUT = f'{T4}/familia-fighter-trailer-zoeira-{"vertical" if V else "16x9"}.mp4'


def capdir(scene):
    return f'{T3}/cap/{scene}' if os.path.isdir(f'{T3}/cap/{scene}') else f'{T2}/cap/{scene}'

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
    d = f'{MG}/{name}' if ':v3' not in name else f"/home/claude/trailer3/mg-{MODE}/{name.split(':')[0]}"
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

# =================================================================== ROTEIRO (versão zoeira: narrador de futebol)
VO = f'{T4}/vo'
SF4 = f'{T4}/sfx'
SFXG = f'{A}/assets/sfx'
def fvo(t, n, gain=1.25):
    AUD.append((t, f'{VO}/f{n:02d}.wav', gain, 'nar', None))
def rfreeze(scene, f, zoom=(1.0, 1.06), cx=0.5, cy=0.5, sat=1.0):
    def draw(n, i):
        z = zoom[0] + (zoom[1] - zoom[0]) * ease_out(i / max(1, n))
        return grade(zoom_img(game(scene, f), z, cx, cy), 0.8, sat)
    return draw
MUSIC_EVENTS = []  # (t, 'epic'|'stop'|'theme')

# 1. começo sério (igual ao trailer de anúncio) ... e a freada de disco
seg(0.0, 5.3, clip('c1_establish', 0, 1.0, g=1.1, sat=0.8, dark=0.62))
FX.append(('bars', 0.0, 5.3))
OV.append((0.8, 'st1:v3'))
AUD.append((0.9, '/home/claude/trailer3/vo/vo1.wav', 1.25, 'nar', None))
SCRATCH = 5.3
sfx(SCRATCH, f'{SF4}/scratch_short.wav', 1.0)
# congela tudo, sem cor, e o narrador de futebol invade
seg(SCRATCH, 8.0, rfreeze('c1_establish', 159 if False else 149, (1.0, 1.12), 0.5, 0.55, sat=0.25))
seg(8.0, 10.8, rfreeze('c2_juraci', 70, (1.0, 1.15), 0.5, 0.4, sat=1.0))
OV.append((SCRATCH + 0.15, 'pera'))
fvo(SCRATCH + 0.35, 1)
sfx(8.0, f'{SFXG}/boing.mp3', 0.8)

# 2. a música do jogo entra com o logo
THEME = 10.8
seg(THEME, THEME + 3.2, (lambda: (lambda n, i: Image.new('RGB', (1920, 1080), (14, 10, 22))))())
OV.append((THEME, 'logo'))
FX.append(('flash', THEME, 0.25, 0.8)); FX.append(('embers', THEME, THEME + 3.2, 0.6)); FX.append(('shake', THEME, 0.3, 14))
sfx(THEME, f'{SFXG}/crowd_cheer.mp3', 0.6); sfx(THEME + 0.05, f'{SFXG}/boing.mp3', 0.7)

# 3. escalação
t = THEME + 3.2
seg(t, t + 1.7, rfreeze('h_a2', 160, (1.0, 1.05), sat=0.6))
OV.append((t, 'escalacao')); fvo(t + 0.1, 2); sfx(t, f'{SFXG}/whistle_funny.mp3', 0.6)
t += 1.7
FREEZE = {'carlos': 140, 'franciely': 120, 'pedro': 140, 'paula': 130, 'juraci': 140, 'daniel': 140, 'tainara': 120, 'gabi': 130, 'davi': 120}
for j, fid in enumerate(['carlos', 'franciely', 'pedro', 'paula', 'juraci', 'daniel', 'tainara', 'gabi', 'davi']):
    fz = FREEZE[fid]
    seg(t, t + 3.4, rfreeze(f'r_{fid}', fz, (1.22, 1.32), 0.38, 0.6))
    OV.append((t, f'team-{fid}'))
    fvo(t + 0.15, 3 + j)
    sfx(t, f'{SFX}/swoosh3.wav', 0.45)
    FX.append(('flash', t, 0.1, 0.4))
    t += 3.4

# 4. transmissão ao vivo: lances narrados
LIVE = t
OV.append((LIVE, 'aovivo'))
sfx(LIVE, f'{SFXG}/whistle_funny.mp3', 0.7)
def lance(scene, f0, dur, vo_n, zo=None, zo_at=0.6, rate=1.0, crowd=None, effects=True):
    global t
    seg(t, t + dur, clip(scene, f0, rate, (1.18, 1.1), cy=0.6, g=0.6))
    game_sfx(scene, f0, f0 + int(dur * FPS * rate), t, rate=rate, voices=False, effects=effects)
    fvo(t + 0.1, vo_n)
    if zo:
        OV.append((t + zo_at, zo))
    if crowd:
        sfx(t + crowd[0], crowd[1], 0.55)
    FX.append(('flash', t, 0.08, 0.3))
    t += dur
lance('n_throw', 38, 3.4, 12, 'z-jogou', 1.3, crowd=(1.4, f'{SFXG}/crowd_ooh.mp3'))
lance('g_gag', 12, 3.8, 13, 'z-colherada', 1.9, crowd=(1.9, f'{SFXG}/crowd_laugh.mp3'))
sfx(t - 1.9, f'{SFXG}/boing.mp3', 0.7)
# VAR: congela a colherada
seg(t, t + 2.6, rfreeze('g_gag', 40, (1.25, 1.35), 0.6, 0.6, sat=0.5)); OV.append((t, 'var'))
sfx(t, f'{SFXG}/whistle_funny.mp3', 0.6); sfx(t + 1.1, f'{SFXG}/crowd_cheer.mp3', 0.5)
t += 2.6
lance('g_combo1', 0, 3.7, 14, 'z-combo', 1.4)
lance('g_gag', 78, 2.6, 15, 'z-monstrao', 1.3, crowd=(1.3, f'{SFXG}/crowd_ooh2.mp3'))
lance('h_a1', 178, 3.3, 16, 'z-apelou', 1.0)
# nocaute em câmera lenta: "É NOCAUTEEEE!"
KO0 = t
seg(t, t + 6.4, clip('k_final', 0, 1.0, (1.0, 1.06), g=0.9))
game_sfx('k_final', 0, 192, t, voices=False)
tko = t + 30 / FPS
fvo(tko + 0.15, 17, 1.35)
AUD.append((tko, f'{SF4}/stadium_roar.wav', 0.9, 'fx', None))
FX.append(('flash', tko, 0.4, 0.9)); FX.append(('shake', tko, 0.5, 18))
t += 6.4
LIVE_END = t

# 5. tela final
END = t
seg(END, END + 7.4, (lambda: (lambda n, i: Image.new('RGB', (1920, 1080), (14, 10, 22))))())
OV.append((END, 'end')); FX.append(('flash', END, 0.25, 0.8)); FX.append(('embers', END, END + 7.4, 0.6))
fvo(END + 0.5, 18); fvo(END + 3.7, 19)
sfx(END, f'{SFXG}/boing.mp3', 0.7)
t = END + 7.4

# 6. piada: colherada na câmera
seg(t, t + 0.4, black())
t += 0.4
seg(t, t + 1.17, clip('s_chinelo', 6, 0.6, (1.0, 1.08), g=0.8))
game_sfx('s_chinelo', 6, 6 + 21, t, rate=0.6, voices=False)
t_hit = t + 1.17
sfx(t_hit, f'{SFXG}/boing.mp3', 1.0); sfx(t_hit, f'{SFXG}/crowd_laugh.mp3', 0.6); sfx(t_hit + 0.2, f'{SFXG}/whistle_funny.mp3', 0.7)
FX.append(('shake', t_hit - 0.1, 0.35, 30))
seg(t_hit, t_hit + 2.8, black()); OV.append((t_hit + 0.15, 'apita'))
TOTAL = t_hit + 2.8
MUSIC = dict(epic_end=SCRATCH, theme_start=THEME, theme_end=END + 7.4)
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
        if name == 'aovivo' and tt >= LIVE_END:
            continue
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
    Sx.save(f'{T4}/sheet-{MODE}.jpg', quality=80)
    print('sheet ok')
    sys.exit()

# =================================================================== áudio
_cache = {}
def load(path):
    if path not in _cache:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        _cache[path] = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
    return _cache[path]

n = int(TOTAL * SR) + SR
music = np.zeros((n, 2), np.float32)
# trilha épica só até a freada de disco (desacelera como disco parando)
epic = load(f'{SFX}/m_storm.wav')[: int(MUSIC['epic_end'] * SR)].copy()
g = np.linspace(0.5, 0.9, len(epic))[:, None]
music[: len(epic)] += epic * g * 0.7
# freada: os últimos 0,35 s ficam mais graves e somem
k = int(0.35 * SR)
tail = load(f'{SFX}/m_storm.wav')[int(MUSIC['epic_end'] * SR): int(MUSIC['epic_end'] * SR) + k * 2]
idx = (np.cumsum(np.linspace(1.0, 0.2, k * 2)) ).astype(int)
idx = idx[idx < len(tail)]
slow = tail[idx][:k] * np.linspace(1, 0, min(k, len(idx)))[:, None] * 0.6
i0 = int(MUSIC['epic_end'] * SR)
music[i0:i0 + len(slow)] += slow
# música do jogo (tema "Bolo da Juraci") do logo até o fim da tela final
theme = load(f'{A}/assets/music/bolo-da-juraci.mp3')
off = int(16.0 * SR)
a0, a1 = int(MUSIC['theme_start'] * SR), int(MUSIC['theme_end'] * SR)
seg_ = theme[off: off + (a1 - a0)].copy()
fo = int(1.2 * SR)
seg_[-fo:] *= np.linspace(1, 0, fo)[:, None]
music[a0:a0 + len(seg_)] += seg_ * 0.9

voice = np.zeros((n, 2), np.float32)
fx = np.zeros((n, 2), np.float32)
for tt, path, gn, kind, max_len in sorted(AUD, key=lambda e: e[0]):
    if not os.path.exists(path):
        print('falta', path)
        continue
    s = load(path)
    if max_len:
        s = s[: int(max_len * SR)].copy()
    i0 = int(tt * SR)
    i1 = min(n, i0 + len(s))
    (fx if kind == 'fx' else voice)[i0:i1] += s[: i1 - i0] * gn
env = np.abs(voice).max(axis=1)
w = int(0.2 * SR)
env = np.convolve(env, np.ones(w) / w, mode='same')
duck = np.convolve(np.where(env > 0.015, 0.4, 1.0), np.ones(w) / w, mode='same').astype(np.float32)
mix = voice * 1.05 + fx * 0.8 + music * 0.6 * duck[:, None]
pk = np.abs(mix)
o = pk > 0.9
mix[o] = np.sign(mix[o]) * (0.9 + (pk[o] - 0.9) * 0.2)
mix = mix[: int(TOTAL * SR)]
mix *= 0.97 / max(1e-6, np.abs(mix).max())
wav = f'{T4}/audio-{MODE}.f32'
mix.astype(np.float32).tofile(wav)
if len(sys.argv) > 2 and sys.argv[2] == 'audio':
    print('audio ok'); sys.exit()
cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
       '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', wav,
       '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-maxrate', '14M', '-bufsize', '28M', '-pix_fmt', 'yuv420p',
       '-c:a', 'aac', '-b:a', '256k', '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11', '-movflags', '+faststart', '-shortest', OUT]
proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
for i in range(NF):
    proc.stdin.write(frame(i).tobytes())
    if i % 300 == 0:
        print('quadro', i, '/', NF, flush=True)
proc.stdin.close()
proc.wait()
print('ok', OUT)
