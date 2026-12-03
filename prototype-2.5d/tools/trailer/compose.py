#!/usr/bin/env python3
"""Monta o trailer vertical (1080x1920, 30 qps): quadros em PIL -> ffmpeg; áudio mixado em numpy."""
import json, math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageEnhance

FPS = 30
W, H = 1080, 1920
SR = 48000
T = '/home/claude/trailer'
A = '/home/claude/fresh/prototype-2.5d/public'
CARDS = f'{T}/cards'
OUT = sys.argv[1] if len(sys.argv) > 1 else f'{T}/trailer.mp4'

def card(name):
    return Image.open(f'{CARDS}/{name}.png').convert('RGBA')

def ease_out(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3

# ---------------------------------------------------------------- áudio
_cache = {}
def load(path):
    if path not in _cache:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                             capture_output=True, check=True).stdout
        _cache[path] = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
    return _cache[path]

events = []  # (t_seconds, path, gain, max_len_s)
def sfx(t, path, gain=1.0, max_len=None):
    events.append((t, path, gain, max_len))

SAMPLE = {'hit_heavy': 'hit_heavy', 'hit_light': 'hit_light', 'kick': 'kick', 'block': 'block', 'fall': 'fall',
          'whoosh_light': 'whoosh_light', 'whoosh_heavy': 'whoosh_heavy'}

def game_sounds(scene, f0, f1, t_start, skip=()):
    """Sons registrados na gravação da cena, entre os quadros f0..f1, a partir de t_start."""
    data = json.load(open(f'{T}/cap/{scene}/sounds.json'))
    seen = set()
    clip_end = (f1 - f0) / FPS
    for ev in data:
        f = ev['f']
        if f < f0 or f >= f1:
            continue
        t = t_start + (f - f0) / FPS
        kind, a = ev['kind'], ev.get('a') or []
        rem = clip_end - (f - f0) / FPS + 0.25
        if kind == 'voice':
            url = a[0]
            if any(k in url for k in skip):
                continue
            if (url, f) in seen:
                continue
            seen.add((url, f))
            path = A + url.split('?')[0]
            if not os.path.exists(path):
                continue
            effort = '/esforco/' in url
            sfx(t, path, 0.5 if effort else 1.0, rem)
        elif kind == 'sample' and a and a[0] in SAMPLE:
            sfx(t, f'{A}/assets/sfx/{SAMPLE[a[0]]}.mp3', 0.75 * (a[1] if len(a) > 1 else 1))
        elif kind == 'playSwing':
            sfx(t, f'{A}/assets/sfx/whoosh_light.mp3', 0.45)
        elif kind == 'playSpecial':
            sfx(t, f'{A}/assets/sfx/whoosh_heavy.mp3', 0.7)
        elif kind == 'playKO':
            sfx(t, f'{A}/assets/sfx/hit_heavy.mp3', 1.0)
            sfx(t + 0.25, f'{A}/assets/sfx/fall.mp3', 0.9)

# ---------------------------------------------------------------- vídeo
segments = []  # (n_frames, draw(i) -> Image RGB)

def flash(img, i, n=4):
    if i < n:
        k = 1 - i / n
        white = Image.new('RGB', img.size, (255, 255, 255))
        return Image.blend(img, white, 0.75 * k)
    return img

def still_seg(name, frames, zoom_from=1.12, shake=False):
    base = card(name).convert('RGB')
    def draw(i):
        z = zoom_from + (1 - zoom_from) * ease_out(i / 10)
        im = base
        if abs(z - 1) > 1e-3:
            w, h = int(W * z), int(H * z)
            big = base.resize((w, h), Image.LANCZOS)
            ox, oy = (w - W) // 2, (h - H) // 2
            if shake and i < 8:
                ox += int(math.sin(i * 2.3) * 10 * (1 - i / 8))
                oy += int(math.cos(i * 1.7) * 10 * (1 - i / 8))
            im = big.crop((ox, oy, ox + W, oy + H))
        return flash(im, i)
    segments.append((frames, draw))

def game_seg(scene, f0, f1, band, zoom=1.0):
    bandimg = card(band)
    def draw(i):
        g = Image.open(f'{T}/cap/{scene}/{f0 + i:05d}.jpg').convert('RGB').crop((0, 0, 1080, 1180))
        if zoom != 1.0:
            w, h = int(1080 / zoom), int(1180 / zoom)
            x0, y0 = (1080 - w) // 2, int((1180 - h) * 0.55)
            g = g.crop((x0, y0, x0 + w, y0 + h)).resize((1080, 1180), Image.LANCZOS)
        canvas = Image.new('RGBA', (W, H), (11, 6, 4, 255))
        canvas.paste(g, (0, 260))
        canvas.alpha_composite(bandimg)
        return flash(canvas.convert('RGB'), i, 3)
    segments.append((f1 - f0, draw))

def fighter_seg(fid, frames, from_left):
    bg = card(f'fighter-{fid}-bg').convert('RGBA')
    txt = card(f'fighter-{fid}-text')
    por = Image.open(f'{A}/assets/portraits/{fid}.webp').convert('RGBA')
    ph = 1320
    por = por.resize((int(por.width * ph / por.height), ph), Image.LANCZOS)
    def draw(i):
        canvas = bg.copy()
        k = ease_out(i / 7)
        drift = i * 0.6
        x = (W - por.width) // 2 + int((1 - k) * (-520 if from_left else 520)) + int(drift * (1 if from_left else -1))
        canvas.alpha_composite(por, (x, 150))
        kt = ease_out((i - 3) / 6)
        if kt > 0:
            t2 = txt.copy()
            if kt < 1:
                alpha = t2.getchannel('A').point(lambda v: int(v * kt))
                t2.putalpha(alpha)
            canvas.alpha_composite(t2, (0, int((1 - kt) * 60)))
        return flash(canvas.convert('RGB'), i, 3)
    segments.append((frames, draw))

def t_now():
    return sum(n for n, _ in segments) / FPS

# ---- 1. título
sfx(0.0, f'{A}/assets/sfx/whoosh_heavy.mp3', 0.9)
sfx(0.05, f'{A}/assets/sfx/hit_heavy.mp3', 1.0)
still_seg('title', 96, zoom_from=1.35, shake=True)

# ---- 2. elenco
ORDER = ['carlos', 'franciely', 'pedro', 'paula', 'juraci', 'daniel', 'tainara', 'gabi', 'davi']
for k, fid in enumerate(ORDER):
    vpath = f'{A}/assets/voice/elenco/{fid}/select.mp3'
    dur = len(load(vpath)) / SR
    frames = max(45, int(round((dur + 0.18) * FPS)))
    t = t_now()
    sfx(t, f'{A}/assets/sfx/whoosh_light.mp3', 0.6)
    sfx(t + 0.1, vpath, 1.0)
    fighter_seg(fid, frames, from_left=k % 2 == 1)

# ---- 3. briga de família (falas antes da luta)
t = t_now()
sfx(t, f'{A}/assets/sfx/whoosh_heavy.mp3', 0.8)
sfx(t + 0.15, f'{A}/assets/voice/arcade/round_1.mp3', 1.0)
still_seg('sec-briga', 46, zoom_from=1.2, shake=True)
for scene, n, band, skip in [('i1', 142, 'band-briga-c1', ()), ('i2', 158, 'band-briga-c2', ('bt-paula',)), ('i4', 160, 'band-briga-sogra', ('paz_irma',))]:
    t = t_now()
    game_sounds(scene, 0, n, t, skip)
    game_seg(scene, 0, n, band, zoom=1.22)

# ---- 4. golpes especiais
t = t_now()
sfx(t, f'{A}/assets/sfx/whoosh_heavy.mp3', 0.8)
sfx(t + 0.15, f'{A}/assets/voice/arcade/final_round.mp3', 1.0)
still_seg('sec-golpes', 54, zoom_from=1.2, shake=True)
MONT = [
    ('a1', 104, 146, 'juraci'), ('a1', 150, 190, 'carlos'), ('b4', 66, 106, 'paula'), ('b2', 74, 114, 'gabi'),
    ('a2', 108, 146, 'tainara'), ('a3', 155, 195, 'daniel'), ('b3', 102, 136, 'davi'), ('b1', 74, 112, 'franciely'),
    ('a4', 166, 208, 'pedro'), ('a4', 262, 326, 'ko'),
]
for scene, f0, f1, who in MONT:
    t = t_now()
    game_sounds(scene, f0, f1, t)
    game_seg(scene, f0, f1, f'band-golpe-{who}', zoom=1.08)

# ---- 5. modos
t = t_now()
sfx(t, f'{A}/assets/sfx/whoosh_heavy.mp3', 0.8)
still_seg('modes', 60, zoom_from=1.15)

# ---- 6. final
t = t_now()
sfx(t, f'{A}/assets/sfx/hit_heavy.mp3', 1.0)
sfx(t + 0.35, f'{A}/assets/voice/arcade/fight.mp3', 1.0)
still_seg('end', 96, zoom_from=1.3, shake=True)

total_frames = sum(n for n, _ in segments)
total = total_frames / FPS
print('duração', round(total, 2), 's', total_frames, 'quadros')

# ---------------------------------------------------------------- mix
n = int(total * SR) + SR
mix = np.zeros((n, 2), np.float32)
# uma fala por vez (como no jogo): a que começa com outra tocando fica de fora,
# menos o nocaute, que corta a anterior; gritos de esforço e efeitos podem sobrepor
def is_line(p):
    return '/voice/' in p and '/esforco/' not in p
busy_until = -1.0
plan = []
for ev in sorted(events, key=lambda e: e[0]):
    t, path, gain, max_len = ev
    if is_line(path):
        d = len(load(path)) / SR if max_len is None else min(len(load(path)) / SR, max_len)
        if t < busy_until - 0.05:
            if 'cs-ko' in path and plan:
                # corta a fala anterior no começo do nocaute
                for k in range(len(plan) - 1, -1, -1):
                    if is_line(plan[k][1]):
                        pt, pp, pg, pm = plan[k]
                        plan[k] = (pt, pp, pg, max(0.1, t - pt))
                        break
            else:
                continue
        busy_until = t + d
    plan.append(ev)
for t, path, gain, max_len in plan:
    s = load(path)
    if max_len is not None:
        m = int(max_len * SR)
        if len(s) > m:
            s = s[:m].copy()
            fade = min(len(s), int(0.12 * SR))
            s[-fade:] *= np.linspace(1, 0, fade)[:, None]
    i0 = int(t * SR)
    i1 = min(n, i0 + len(s))
    mix[i0:i1] += s[: i1 - i0] * gain
# música por baixo, abaixando quando tem fala
music = load(f'{A}/assets/music/family-fighter-2.mp3')
music = music[: n] if len(music) >= n else np.pad(music, ((0, n - len(music)), (0, 0)))
env = np.abs(mix).max(axis=1)
win = int(0.25 * SR)
env = np.convolve(env, np.ones(win) / win, mode='same')
duck = np.where(env > 0.02, 0.32, 0.62).astype(np.float32)
duck = np.convolve(duck, np.ones(win) / win, mode='same').astype(np.float32)
fade_out = np.ones(n, np.float32)
fo = int(1.8 * SR)
end = int(total * SR)
fade_out[end - fo:end] = np.linspace(1, 0, fo)
fade_out[end:] = 0
mix += music * (duck * fade_out)[:, None]
peak = np.abs(mix).max()
if peak > 0.98:
    mix *= 0.98 / peak
mix = mix[:end]
wav = f'{T}/trailer_audio.f32'
mix.astype(np.float32).tofile(wav)

# ---------------------------------------------------------------- vídeo
cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
       '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', wav,
       '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
       '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', OUT]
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
