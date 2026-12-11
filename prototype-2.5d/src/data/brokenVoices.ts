/**
 * Falas com o arquivo quebrado (só um estalo no começo e o resto mudo) — gerado por tools/audit_voices.py.
 * O motor nunca escolhe estes arquivos e cai numa fala boa do mesmo momento. Regerar e rodar a
 * auditoria de novo tira o arquivo desta lista.
 */
export const BROKEN_VOICES: ReadonlySet<string> = new Set([
  '/assets/voice/esforco/alana/hurt3.mp3',
  '/assets/voice/esforco/mateus/atk3.mp3',
  '/assets/voice/esforco/mateus/hurt3.mp3',
]);
