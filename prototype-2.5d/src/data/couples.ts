import type { FighterId } from './fighters';

/**
 * Casais do elenco jogável. As falas de casal só tocam quando o adversário é o cônjuge.
 * (Juraci e Dadá também são casal, mas o Dadá só aparece como participação no golpe dela.)
 */
export const SPOUSE: Partial<Record<FighterId, FighterId>> = {
  carlos: 'franciely',
  franciely: 'carlos',
  pedro: 'paula',
  paula: 'pedro',
  daniel: 'tainara',
  tainara: 'daniel',
  // namorados: as falas fininhas do Vinicius tocam contra a Gabi (as dela entram quando a voz dela chegar)
  vinicius: 'gabi',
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

/** Chance de a fala de casal tomar o lugar da fala comum em cada momento. */
export const COUPLE_CHANCE: Record<CoupleTrigger, number> = {
  taunt: 0.6,
  knockdownOpp: 0.85,
  lowHp: 1,
  win: 0.75,
  ko: 0.85,
};
