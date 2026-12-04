#!/usr/bin/env python3
"""Trailer v2 — python3 compose2.py h|v [saida.mp4]
h = 1920x1080 (YouTube/TV), v = 1080x1920 (Reels/Status). 30 qps, cortes no tempo da música (144 bpm)."""
import json, math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

MODE = sys.argv[1] if len(sys.argv) > 1 else 'h'
V = MODE == 'v'
FPS = 30
W, H = (1080, 1920) if V else (1920, 1080)
SR = 48000
T = '/home/claude/trailer2'
A = '/home/claude/fresh/prototype-2.5d/public'
CARDS = f'{T}/cards-{MODE}'
OUT = sys.argv[2] if len(sys.argv) > 2 else f'{T}/familia-fighter-trailer-{"vertical" if V else "16x9"}.mp4'
BEAT = 60 / 143.6 * FPS  # quadros por batida
GAME_Y, GAME_H = 420, 608  # posição do jogo na vertical

def beats(n):
    return int(round(n * BEAT))

_cards = {}
def card(name):
    if name not in _cards:
        _cards[name] = Image.open(f'{CARDS}/{name}.png').convert('RGBA')
    return _cards[name]

def ease_out(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3

def zoom_img(im, z, cx=0.5, cy=0.5):
    if abs(z - 1) < 1e-3:
        return im
    w, h = im.size
    cw, ch = w / z, h / z
    x0 = (w - cw) * cx
    y0 = (h - ch) * cy
    return im.resize((w, h), Image.BICUBIC, box=(x0, y0, x0 + cw, y0 + ch))

def flash(img, i, n=4, amount=0.8):
    if i < n:
        k = (1 - i / n) * amount
        return Image.blend(img, Image.new('RGB', img.size, (255, 255, 255)), k)
    return img

def fade_black(img, k):
    if k <= 0:
        return img
    return Image.blend(img, Image.new('RGB', img.size, (0, 0, 0)), min(1, k))

def shake_off(i, n=8, amp=14):
    if i >= n:
        return 0, 0
    d = 1 - i / n
    return int(math.sin(i * 2.3) * amp * d), int(math.cos(i * 1.7) * amp * d)

# ---------------------------------------------------------------- áudio
_cache = {}
def load(path):
    if path not in _cache:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                             capture_output=True, check=True).stdout
        _cache[path] = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
    return _cache[path]

def dur(path):
    return len(load(path)) / SR

events = []  # (t, path, gain, max_len, kind)  kind: 'line' fala de personagem, 'nar' narrador, 'fx'
def sfx(t, path, gain=1.0, max_len=None, kind='fx'):
    events.append((t, path, gain, max_len, kind))

S = lambda n: f'{A}/assets/sfx/{n}.mp3'
NAR = lambda n: f'{A}/assets/voice/arcade/{n}.mp3'
def nar(t, n, gain=1.15):
    sfx(t, NAR(n), gain, None, 'nar')

SAMPLE = {'hit_heavy', 'hit_light', 'kick', 'block', 'fall', 'whoosh_light', 'whoosh_heavy'}

def game_sounds(scene, f0, f1, t_start, voices=True, skip=()):
    data = json.load(open(f'{T}/cap/{scene}/sounds.json'))
    seen = set()
    clip_end = (f1 - f0) / FPS
    for ev in data:
        f = ev['f']
        if f < f0 or f >= f1:
            continue
        t = t_start + (f - f0) / FPS
        kind, a = ev['kind'], ev.get('a') or []
        rem = clip_end - (f - f0) / FPS + 0.2
        if kind == 'voice':
            url = a[0]
            if not voices or any(k in url for k in skip) or (url, f) in seen:
                continue
            seen.add((url, f))
            path = A + url.split('?')[0]
            if not os.path.exists(path) or '/arcade/' in url:
                continue
            effort = '/esforco/' in url
            sfx(t, path, 0.55 if effort else 1.0, rem, 'fx' if effort else 'line')
        elif kind == 'sample' and a and a[0] in SAMPLE:
            sfx(t, S(a[0]), 0.75 * (a[1] if len(a) > 1 else 1))
        elif kind == 'playSwing':
            sfx(t, S('whoosh_light'), 0.4)
        elif kind == 'playSpecial':
            sfx(t, S('whoosh_heavy'), 0.7)
        elif kind == 'playKO':
            sfx(t, S('hit_heavy'), 1.0)

# ---------------------------------------------------------------- vídeo
segments = []
def t_now():
    return sum(n for n, _ in segments) / FPS

def game_frame(scene, f, zoom=1.0, cy=0.55):
    g = Image.open(f'{T}/cap/{scene}/{f:05d}.jpg').convert('RGB')
    if g.size != (1920, 1080):
        g = g.resize((1920, 1080), Image.BICUBIC)
    return zoom_img(g, zoom, 0.5, cy)

def compose_game(g, overlay):
    """g: quadro 1920x1080 do jogo; overlay: arte transparente (legenda) ou None."""
    if V:
        canvas = Image.new('RGBA', (W, H), (11, 6, 4, 255))
        canvas.paste(g.resize((W, GAME_H), Image.LANCZOS), (0, GAME_Y))
    else:
        canvas = g.convert('RGBA')
    if overlay is not None:
        canvas.alpha_composite(overlay)
    return canvas.convert('RGB')

def game_seg(scene, f0, f1, overlay=None, zoom=1.0, punch=True, slowmo=None, overlay_in=0):
    """slowmo: (quadro_inicial, fator) — repete quadros a partir daí (câmera lenta)."""
    seq = list(range(f0, f1))
    if slowmo:
        s0, k = slowmo
        seq = [f for f in range(f0, s0)] + [f for f in range(s0, f1) for _ in range(k)]
    ov = card(overlay) if overlay else None
    def draw(i):
        f = seq[i]
        z = zoom * (1 + 0.06 * (1 - ease_out(i / 8)) if punch else zoom)
        g = game_frame(scene, f, z)
        o = ov
        if ov is not None and overlay_in is not None:
            k = ease_out((i - overlay_in) / 6)
            if k <= 0:
                o = None
            elif k < 1:
                o = ov.copy()
                o.putalpha(o.getchannel('A').point(lambda v: int(v * k)))
        return flash(compose_game(g, o), i, 3, 0.55)
    segments.append((len(seq), draw))

def still_seg(name, frames, zoom_from=1.15, shake=False, fade_out=0, bg=None, fl=True):
    base = card(name)
    if bg is None and base.getchannel('A').getextrema()[0] < 255:
        bg = (0, 0, 0)
    if bg is not None:
        b = Image.new('RGBA', base.size, bg + (255,))
        b.alpha_composite(base)
        base = b
    base = base.convert('RGB')
    def draw(i):
        z = zoom_from + (1 - zoom_from) * ease_out(i / 9)
        z *= 1 + 0.025 * (i / max(1, frames))  # aproximação lenta, nunca para
        im = zoom_img(base, z)
        if shake:
            ox, oy = shake_off(i)
            if ox or oy:
                im = im.transform(im.size, Image.AFFINE, (1, 0, -ox, 0, 1, -oy), resample=Image.BILINEAR)
        if fade_out and i >= frames - fade_out:
            im = fade_black(im, (i - (frames - fade_out) + 1) / fade_out)
        return flash(im, i) if fl else im
    segments.append((frames, draw))

def black_seg(frames):
    blk = Image.new('RGB', (W, H), (0, 0, 0))
    segments.append((frames, lambda i: blk))

_por = {}
def portrait(fid, ph):
    k = (fid, ph)
    if k not in _por:
        p = Image.open(f'{A}/assets/portraits/{fid}.webp').convert('RGBA')
        _por[k] = p.resize((int(p.width * ph / p.height), ph), Image.LANCZOS)
    return _por[k]

def fighter_seg(fid, frames, k):
    bg = card(f'fighter-{fid}-bg').convert('RGBA')
    txt = card(f'fighter-{fid}-text')
    right = k % 2 == 1
    ph = 1180 if V else 1000
    por = portrait(fid, ph)
    # sombra do retrato (silhueta borrada) para destacar do fundo
    sh = Image.new('RGBA', por.size, (0, 0, 0, 0))
    sh.putalpha(por.getchannel('A').point(lambda v: int(v * 0.7)))
    sh = sh.filter(ImageFilter.GaussianBlur(18))
    if V:
        px0, py = (W - por.width) // 2, 170
    else:
        px0, py = (W // 2 + 160 if not right else W // 2 - 160 - por.width), H - ph + 40
    def draw(i):
        canvas = bg.copy()
        kk = ease_out(i / 8)
        drift = i * 0.5 * (1 if right else -1)
        dx = int((1 - kk) * (-640 if right else 640)) + int(drift)
        if V:
            dx = int((1 - kk) * (-560 if right else 560)) + int(drift)
        canvas.alpha_composite(sh, (px0 + dx + 16, py + 22))
        canvas.alpha_composite(por, (px0 + dx, py))
        kt = ease_out((i - 4) / 7)
        if kt > 0:
            t2 = txt
            if kt < 1:
                t2 = txt.copy()
                t2.putalpha(t2.getchannel('A').point(lambda v: int(v * kt)))
            off = int((1 - kt) * 70)
            canvas.alpha_composite(t2, (0 if V else (off if not right else -off), off if V else 0))
        return flash(canvas.convert('RGB'), i, 3, 0.6)
    segments.append((frames, draw))

# =================================================================== ROTEIRO
# 1. abertura fria: frase / pancada do jogo / frase / pancada / frase / nocaute
sfx(0.0, S('whoosh_heavy'), 0.6)
black_seg(beats(2))
OPEN_SHOTS = [('h_a1', 102, 'low-empty'), ('h_a2', 80, 'low-empty'), ('n_throw', 44, 'low-empty')]
for k in range(3):
    t = t_now()
    sfx(t, S('hit_heavy'), 0.9)
    still_seg(f'open-{k}', beats(4), zoom_from=1.25, shake=True, bg=(0, 0, 0))
    sc, f, ov = OPEN_SHOTS[k]
    t = t_now()
    n = beats(3)
    game_sounds(sc, f, f + n, t, voices=False)
    game_seg(sc, f, f + n, None, zoom=1.1)

# 2. título
t = t_now()
sfx(t, S('whoosh_heavy'), 0.9)
sfx(t + 0.05, S('hit_heavy'), 1.0)
sfx(t + 0.1, S('kick'), 0.8)
still_seg('title', beats(8), zoom_from=1.4, shake=True)

# 3. elenco: narrador diz o nome, o lutador responde
ORDER = ['carlos', 'franciely', 'pedro', 'paula', 'juraci', 'daniel', 'tainara', 'gabi', 'davi']
for k, fid in enumerate(ORDER):
    t = t_now()
    vname = NAR(f'name_{fid}')
    vline = f'{A}/assets/voice/elenco/{fid}/select.mp3'
    sfx(t, S('whoosh_light'), 0.55)
    nar(t + 0.12, f'name_{fid}')
    t_line = t + 0.12 + dur(vname) + 0.12
    sfx(t_line, vline, 1.0, None, 'line')
    need = (t_line - t) + dur(vline) + 0.2
    nb = max(5, math.ceil(need * FPS / BEAT))
    fighter_seg(fid, beats(nb), k)

# 4. briga de família (diálogos de abertura das lutas)
t = t_now()
sfx(t, S('whoosh_heavy'), 0.8)
nar(t + 0.15, 'round_1')
still_seg('sec-briga', beats(4), zoom_from=1.2, shake=True)
for scene, n, ov in [('h_i1', 142, 'low-briga-c1'), ('h_i4', 160, 'low-briga-sogra')]:
    t = t_now()
    game_sounds(scene, 0, n, t)
    game_seg(scene, 0, n, ov, zoom=1.12, overlay_in=4)

# 5. golpes especiais
t = t_now()
sfx(t, S('whoosh_heavy'), 0.8)
nar(t + 0.15, 'round_2')
still_seg('sec-golpes', beats(4), zoom_from=1.2, shake=True)
MONT = [
    ('h_a1', 180, 'juraci'), ('h_a1', 84, 'carlos'), ('h_a4', 42, 'paula'), ('h_a2', 248, 'tainara'),
    ('h_a2', 56, 'gabi'), ('h_a3', 196, 'daniel'), ('h_a3', 96, 'davi'), ('h_b1', 92, 'franciely'), ('h_a4', 136, 'pedro'),
]
for j, (scene, f0, who) in enumerate(MONT):
    t = t_now()
    n = beats(3)
    if j == 4:
        nar(t + 0.2, 'combo', 1.0)
    game_sounds(scene, f0, f0 + n, t)
    game_seg(scene, f0, f0 + n, f'low-golpe-{who}', zoom=1.06)

# 6. agarrão e nocaute
t = t_now()
sfx(t, S('whoosh_heavy'), 0.8)
nar(t + 0.15, 'final_round')
still_seg('sec-agarra', beats(4), zoom_from=1.2, shake=True)
CLIPS6 = [('n_throw', 44, 96, 'low-throw', (50, 2)), ('n_throw', 146, 200, 'low-backthrow', (156, 2))]
for scene, f0, f1, ov, sm in CLIPS6:
    t = t_now()
    game_sounds(scene, f0, f1, t)
    game_seg(scene, f0, f1, ov, zoom=1.1, slowmo=sm)
KO = json.load(open(f'{T}/ko_frames.json')) if os.path.exists(f'{T}/ko_frames.json') else {'scene': 'h_a4', 'f0': 184, 'f1': 262, 'ko': 199}
t = t_now()
game_sounds(KO['scene'], KO['f0'], KO['f1'], t)
nar(t + (KO['ko'] - KO['f0']) / FPS + 0.25, 'ko', 1.2)
game_seg(KO['scene'], KO['f0'], KO['f1'], 'low-ko', zoom=1.08, overlay_in=(KO['ko'] - KO['f0']))

# 7. arenas
t = t_now()
sfx(t, S('whoosh_heavy'), 0.8)
still_seg('sec-arenas', beats(4), zoom_from=1.2, shake=True)
ARENA_SHOTS = [('h_a1', 236, 'padaria'), ('h_a3', 136, 'quintal'), ('h_a2', 150, 'festa'), ('h_a4', 96, 'bar'), ('h_b1', 50, 'praia')]
for scene, f0, st in ARENA_SHOTS:
    t = t_now()
    n = beats(3)
    sfx(t, S('whoosh_light'), 0.5)
    game_seg(scene, f0, f0 + n, f'low-arena-{st}', zoom=1.0, punch=True)

# 8. modos e recursos
t = t_now()
sfx(t, S('whoosh_heavy'), 0.8)
still_seg('modes', beats(9), zoom_from=1.15)

# 9. final
t = t_now()
sfx(t, S('hit_heavy'), 1.0)
sfx(t + 0.08, S('kick'), 0.8)
nar(t + 0.3, 'fight', 1.25)
still_seg('end', beats(13), zoom_from=1.35, shake=True, fade_out=24)

total_frames = sum(n for n, _ in segments)
total = total_frames / FPS
print('duração', round(total, 2), 's', total_frames, 'quadros')

# =================================================================== MIX
n = int(total * SR) + SR
voice = np.zeros((n, 2), np.float32)
fx = np.zeros((n, 2), np.float32)
# uma fala por vez; o narrador tem prioridade e corta a fala de personagem que estiver tocando
busy_until = -1.0
plan = []
for ev in sorted(events, key=lambda e: (e[0], e[4] != 'nar')):
    t, path, gain, max_len, kind = ev
    if kind in ('line', 'nar'):
        d = dur(path) if max_len is None else min(dur(path), max_len)
        if t < busy_until - 0.05:
            if kind == 'nar':
                for k in range(len(plan) - 1, -1, -1):
                    if plan[k][4] == 'line':
                        pt, pp, pg, pm, pk = plan[k]
                        plan[k] = (pt, pp, pg, max(0.1, t - pt), pk)
                        break
            else:
                continue
        busy_until = t + d
    plan.append(ev)
for t, path, gain, max_len, kind in plan:
    s = load(path)
    if max_len is not None:
        m = int(max_len * SR)
        if len(s) > m:
            s = s[:m].copy()
            fade = min(len(s), int(0.1 * SR))
            s[-fade:] *= np.linspace(1, 0, fade)[:, None]
    i0 = int(t * SR)
    i1 = min(n, i0 + len(s))
    dst = fx if kind == 'fx' else voice
    dst[i0:i1] += s[: i1 - i0] * gain

# música: abaixa sob as vozes (sidechain suave)
music = load(f'{A}/assets/music/family-fighter-2.mp3')
music = music[:n] if len(music) >= n else np.pad(music, ((0, n - len(music)), (0, 0)))
env = np.abs(voice).max(axis=1)
win = int(0.2 * SR)
env = np.convolve(env, np.ones(win) / win, mode='same')
duck = np.where(env > 0.015, 0.34, 0.7).astype(np.float32)
duck = np.convolve(duck, np.ones(win) / win, mode='same').astype(np.float32)
end = int(total * SR)
mfade = np.ones(n, np.float32)
fi = int(0.6 * SR)
mfade[:fi] = np.linspace(0, 1, fi)
fo = int(2.2 * SR)
mfade[end - fo:end] = np.linspace(1, 0, fo)
mfade[end:] = 0
mix = voice * 1.0 + fx * 0.85 + music * (duck * mfade)[:, None]
# limitador simples: comprime picos acima de 0,9
peak = np.abs(mix)
over = peak > 0.9
mix[over] = np.sign(mix[over]) * (0.9 + (peak[over] - 0.9) * 0.25)
mx = np.abs(mix).max()
if mx > 0.98:
    mix *= 0.98 / mx
mix = mix[:end]
wav = f'{T}/audio-{MODE}.f32'
mix.astype(np.float32).tofile(wav)

# =================================================================== RENDER
cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
       '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', wav,
       '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
       '-c:a', 'aac', '-b:a', '192k', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-movflags', '+faststart', '-shortest', OUT]
if len(sys.argv) > 3 and sys.argv[3] == 'sheet':
    # só a folha de contato (um quadro a cada 1 s) para conferência
    sheet = []
    fr = 0
    for nfr, draw in segments:
        for i in range(nfr):
            if fr % FPS == 0:
                sheet.append(draw(i).resize((W // 5, H // 5)))
            fr += 1
    cols = 8 if not V else 10
    rows = math.ceil(len(sheet) / cols)
    S2 = Image.new('RGB', (cols * (W // 5), rows * (H // 5)))
    for k, im in enumerate(sheet):
        S2.paste(im, ((k % cols) * (W // 5), (k // cols) * (H // 5)))
    S2.save(f'{T}/sheet-{MODE}.jpg', quality=80)
    print('sheet ok')
    sys.exit()
proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
done = 0
for nfr, draw in segments:
    for i in range(nfr):
        proc.stdin.write(draw(i).convert('RGB').tobytes())
        done += 1
        if done % 300 == 0:
            print('quadros', done, '/', total_frames, flush=True)
proc.stdin.close()
proc.wait()
print('ok', OUT)
