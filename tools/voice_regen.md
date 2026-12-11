# Falas a regerar (arquivos quebrados)

Gerado da auditoria `python3 tools/audit_voices.py`. Depois de regerar cada arquivo no mesmo caminho,
rodar a auditoria de novo: ele sai de `src/data/brokenVoices.ts` e volta a tocar no jogo.

## Recuperação de 11/12/2026
- Bebês (Alana, Mateus): os originais do ElevenLabs (fluxo "Família Fighter – Alana e Mateus") estavam bons;
  o defeito veio da exportação. Baixados de novo, cortados e nivelados em −16 LUFS.
- Dadá: regerado com a voz dele no ElevenLabs (`zoe2cQFqDDW4DteHDEWI`, eleven_multilingual_v2),
  fluxo "Família Fighter – Dadá (falas regeradas)".

## Ainda faltando (o original só tinha 2 sons, não 3)
- `/assets/voice/esforco/alana/hurt3.mp3`
- `/assets/voice/esforco/mateus/atk3.mp3`
- `/assets/voice/esforco/mateus/hurt3.mp3`

O motor já não usa esses três (o nocaute cai na dor comum).
