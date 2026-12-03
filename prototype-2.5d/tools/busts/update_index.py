#!/usr/bin/env python3
"""Atualiza BUST_VERSION em src/data/busts.ts com os bustos presentes em public/assets/busts."""
import hashlib, json, pathlib, re
root = pathlib.Path(__file__).resolve().parents[2]
vers = {p.stem: hashlib.sha1(p.read_bytes()).hexdigest()[:8] for p in sorted((root / 'public/assets/busts').glob('*.webp'))}
ts = root / 'src/data/busts.ts'
s = ts.read_text()
s = re.sub(r'const BUST_VERSION: Partial<Record<FighterId, string>> = \{.*?\};',
           'const BUST_VERSION: Partial<Record<FighterId, string>> = ' + json.dumps(vers) + ';', s, flags=re.S)
ts.write_text(s)
print(vers)
