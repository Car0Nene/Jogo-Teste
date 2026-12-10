import type { FighterId } from './fighters';

/**
 * Casais do elenco jogável. As falas de casal só tocam quando o adversário é o cônjuge.
 */
export const SPOUSE: Partial<Record<FighterId, FighterId>> = {
  carlos: 'franciely',
  franciely: 'carlos',
  pedro: 'paula',
  paula: 'pedro',
  daniel: 'tainara',
  tainara: 'daniel',
  // namorados: falas fininhas e melosas dos dois
  vinicius: 'gabi',
  gabi: 'vinicius',
  // os avós: a Juraci grita, o Dadá obedece
  juraci: 'dada',
  dada: 'juraci',
};

export const isSpouse = (a: FighterId | string, b: FighterId | string | undefined): boolean =>
  !!b && SPOUSE[a as FighterId] === b;

/** Momento da luta em que a fala de casal entra. */
export type CoupleTrigger = 'taunt' | 'knockdownOpp' | 'lowHp' | 'win' | 'ko';

/** arquivo em /assets/voice/elenco/<quem>/cs-<arquivo>.mp3 para cada momento */
const FILE: Record<CoupleTrigger, string> = {
  taunt: 'taunt',
  knockdownOpp: 'derrubou',
  lowHp: 'vidabaixa',
  win: 'win',
  ko: 'ko',
};

export const COUPLE_TRIGGERS = Object.keys(FILE) as CoupleTrigger[];

/** chave do clipe registrada em audio.ts (CLIPS[quem]) */
export const coupleKey = (trigger: CoupleTrigger): string => `cs_${FILE[trigger]}`;
export const couplePath = (who: string, trigger: CoupleTrigger): string => `/assets/voice/elenco/${who}/cs-${FILE[trigger]}.mp3`;

/**
 * Falas extras de casal (variações): cs-<arquivo>2.mp3, cs-<arquivo>3.mp3…
 * O jogo sorteia entre a fala base e as extras, sem repetir a última.
 */
export const COUPLE_EXTRA: Partial<Record<FighterId, Partial<Record<CoupleTrigger, number>>>> = {
  gabi: { taunt: 2, knockdownOpp: 1, lowHp: 1, win: 1 },
  vinicius: { taunt: 1, knockdownOpp: 1, lowHp: 1, win: 1, ko: 1 },
};

/** todas as chaves de clipe de casal de alguém num momento (base + variações) */
export const coupleKeys = (who: FighterId | string, trigger: CoupleTrigger): string[] => {
  const n = COUPLE_EXTRA[who as FighterId]?.[trigger] ?? 0;
  return [coupleKey(trigger), ...Array.from({ length: n }, (_, i) => `${coupleKey(trigger)}${i + 2}`)];
};
export const couplePathFor = (who: string, key: string): string => `/assets/voice/elenco/${who}/cs-${key.slice(3)}.mp3`;

/** Chance de a fala de casal tomar o lugar da fala comum em cada momento. */
export const COUPLE_CHANCE: Record<CoupleTrigger, number> = {
  taunt: 0.6,
  knockdownOpp: 0.85,
  lowHp: 1,
  win: 0.75,
  ko: 0.85,
};
