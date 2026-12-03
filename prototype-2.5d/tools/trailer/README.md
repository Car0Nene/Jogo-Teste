# Trailer (vertical 1080x1920)

Gera o trailer a partir do próprio jogo, sem IA.

1. `npx vite --host 127.0.0.1 --port 4173` (modo dev: expõe `__ffEngine` e `__ffDevFight`)
2. `node capture.mjs scenes/<cena>.json` — grava a cena quadro a quadro (30 qps, simulação 1/60 s) e o
   registro de sons em `cap/<cena>/sounds.json`
3. `node cards.mjs` — artes (título, lutadores, faixas, modos, final) com as fontes do jogo
4. `python3 compose.py` — monta vídeo + áudio (falas, efeitos, narrador em inglês, trilha)

Os caminhos estão fixos em `/home/claude/...` (ambiente onde foi gerado); ajuste antes de rodar em outro lugar.
