# Trailer v5 — completo (13 lutadores)

Mesma música ("Through the Storm", Adobe Stock) e os mesmos pontos de batida do v3, com:
- narração em português (Fish Audio, voz "Epic Game Announcer"): 11 falas cortadas de uma gravação só (`/home/claude/trailer5/vo/vo1..11.wav`);
- os 13 lutadores (3 s cada; Vinicius, Dadá, Alana e Mateus novos);
- mecânicas novas: golpes de família (chupeta, birra, sim senhora), casais (voz fininha), Familialities com reação, hora do culto do Dadá, online, modo história e arenas.

1. `npx vite --host 127.0.0.1 --port 4173` (não edite arquivos do jogo durante a gravação: o Vite recarrega a página)
2. `node capture5.mjs scenes/<cena>.json` para as cenas novas; as antigas vêm de `trailer3/cap` e `trailer2/cap`
3. `node mograph5.mjs h` e `node mograph5.mjs v` (títulos)
4. `python3 compose5.py h|v` (`sheet` gera uma folha de conferência)
