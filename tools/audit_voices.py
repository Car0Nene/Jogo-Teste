#!/usr/bin/env python3
"""Auditoria das falas do jogo.

Varre prototype-2.5d/public/assets/voice e acha os arquivos quebrados: os que só têm som nos primeiros
décimos de segundo e o resto é silêncio digital (falha de geração/exportação; no jogo parecem "fala que
não entra"). Gera prototype-2.5d/src/data/brokenVoices.ts, que o motor usa para nunca escolher esses
arquivos, e imprime a lista para regerar.

Uso: python3 tools/audit_voices.py [--check]   (--check: só confere, sai com erro se a lista mudou)
"""
import os
import subprocess
import sys
import zlib
from concurrent.futures import ThreadPoolExecutor

import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), '..', 'prototype-2.5d')
VOICE = os.path.join(ROOT, 'public', 'assets', 'voice')
OUT = os.path.join(ROOT, 'src', 'data', 'brokenVoices.ts')
EXTS = ('.mp3', '.wav', '.ogg', '.opus', '.m4a')
WIN = 1600  # 0,1 s a 16 kHz


def active_ratio(path):
    """Fração de janelas de 0,1 s com som (> -45 dB) e duração total."""
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'],
                       capture_output=True)
    a = np.frombuffer(r.stdout, dtype=np.int16).astype(np.float32) / 32768
    if len(a) < WIN:
        return 0.0, len(a) / 16000
    w = a[: len(a) // WIN * WIN].reshape(-1, WIN)
    rms = 20 * np.log10(np.sqrt((w ** 2).mean(1)) + 1e-9)
    return float((rms > -45).mean()), len(a) / 16000


def is_broken(path):
    # áudio comprimido de verdade quase não comprime de novo; um MP3 de silêncio cai para < 30 %
    data = open(path, 'rb').read()
    if len(data) > 4000 and len(zlib.compress(data, 6)) < 0.3 * len(data):
        return True
    ratio, dur = active_ratio(path)
    # falas curtas de verdade (gritinho, "ai!") têm som em boa parte do arquivo; as quebradas têm < 15 %
    return dur > 0.6 and ratio < 0.15


def main():
    files = sorted(
        os.path.relpath(os.path.join(dp, f), os.path.join(ROOT, 'public')).replace(os.sep, '/')
        for dp, _, fs in os.walk(VOICE) for f in fs if f.endswith(EXTS)
    )
    with ThreadPoolExecutor(4) as ex:
        flags = list(ex.map(lambda p: is_broken(os.path.join(ROOT, 'public', p)), files))
    broken = ['/' + p for p, b in zip(files, flags) if b]
    body = (
        '/**\n'
        ' * Falas com o arquivo quebrado (só um estalo no começo e o resto mudo) — gerado por tools/audit_voices.py.\n'
        ' * O motor nunca escolhe estes arquivos e cai numa fala boa do mesmo momento. Regerar e rodar a\n'
        ' * auditoria de novo tira o arquivo desta lista.\n'
        ' */\n'
        'export const BROKEN_VOICES: ReadonlySet<string> = new Set([\n'
        + ''.join(f"  '{p}',\n" for p in broken)
        + ']);\n'
    )
    if '--check' in sys.argv:
        cur = open(OUT).read() if os.path.exists(OUT) else ''
        if cur != body:
            print('brokenVoices.ts desatualizado: rode python3 tools/audit_voices.py')
            sys.exit(1)
        print(f'ok: {len(files)} arquivos, {len(broken)} quebrados')
        return
    open(OUT, 'w').write(body)
    print(f'{len(files)} arquivos de voz; {len(broken)} quebrados:')
    for p in broken:
        print('  ' + p)


if __name__ == '__main__':
    main()
