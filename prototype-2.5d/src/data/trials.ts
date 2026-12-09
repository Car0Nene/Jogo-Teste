/**
 * Desafios de combo por lutador (modo Treino). Cada desafio é uma sequência de golpes que precisa
 * entrar como COMBO DE VERDADE: o adversário ainda atordoado a cada acerto (GameEngine.chainIds).
 *
 * Todas as sequências foram conferidas por simulação no próprio motor (tests/progression.spec.js
 * refaz a conferência): só entra aqui o que é possível com cada lutador.
 */
import type { FighterId } from './fighters';
import type { CommandButton, CommandDir } from './commands';

/** ids dos golpes como o motor registra no combo */
export type ChainId = 'light' | 'chainMedium' | 'chainHeavy' | 'heavy' | 'lowLight' | 'subSpecial' | 'special';

export interface Trial {
  name: string;
  seq: ChainId[];
  tip: string;
}

/** Botão e direção que o jogador aperta para cada passo (para mostrar os ícones). */
export const STEP_INPUT: Record<ChainId, { dir: CommandDir; button: CommandButton }> = {
  light: { dir: 'neutral', button: 'light' },
  chainMedium: { dir: 'neutral', button: 'light' },
  chainHeavy: { dir: 'neutral', button: 'heavy' },
  heavy: { dir: 'neutral', button: 'heavy' },
  lowLight: { dir: 'down', button: 'light' },
  subSpecial: { dir: 'down', button: 'special' },
  special: { dir: 'neutral', button: 'special' },
};

const SHORT: Trial = { name: 'Sequência curta', seq: ['light', 'chainMedium'], tip: 'Aperte o segundo golpe assim que o primeiro acertar.' };
const FULL: Trial = { name: 'Sequência completa', seq: ['light', 'chainMedium', 'chainHeavy'], tip: 'Leve, leve, forte — cada um logo depois do acerto.' };
const INTO_SUB: Trial = { name: 'Fecho com sub-especial', seq: ['light', 'chainMedium', 'subSpecial'], tip: 'Depois do segundo golpe, cancele no sub-especial (meia barra).' };
const MAX: Trial = { name: 'Combo máximo', seq: ['light', 'chainMedium', 'chainHeavy', 'subSpecial'], tip: 'A sequência completa e, no fim, o sub-especial.' };

export const TRIALS: Record<FighterId, Trial[]> = {
  juraci: [SHORT, FULL, { name: 'Bolo certeiro', seq: ['subSpecial'], tip: 'Acerte o sub-especial de longe.' }],
  carlos: [SHORT, FULL, INTO_SUB, MAX],
  pedro: [SHORT, FULL, INTO_SUB, MAX],
  daniel: [SHORT, FULL, INTO_SUB, MAX],
  franciely: [SHORT, FULL, INTO_SUB, MAX],
  gabi: [SHORT, FULL, INTO_SUB, MAX],
  paula: [SHORT, FULL, { name: 'Pressão baixa', seq: ['lowLight'], tip: 'Acerte o golpe baixo: só se defende agachado.' }],
  tainara: [SHORT, FULL, { name: 'Forte e sub-especial', seq: ['heavy', 'subSpecial'], tip: 'Forte e, no acerto, o sub-especial.' }],
  vinicius: [SHORT, FULL, INTO_SUB, { name: 'Tesourinha baixa', seq: ['lowLight'], tip: 'Acerte o golpe baixo: só se defende agachado.' }],
  dada: [SHORT, FULL, INTO_SUB, { name: 'Rodo na canela', seq: ['lowLight'], tip: 'Acerte o golpe baixo: só se defende agachado.' }],
  mateus: [SHORT, FULL, INTO_SUB, { name: 'Chocalho baixo', seq: ['lowLight'], tip: 'Acerte o golpe baixo: só se defende agachado.' }],
  alana: [SHORT, FULL, INTO_SUB, { name: 'Cutucada baixa', seq: ['lowLight'], tip: 'Acerte o golpe baixo: só se defende agachado.' }],
  davi: [SHORT, FULL, { name: 'Pressão baixa', seq: ['lowLight'], tip: 'Acerte o golpe baixo: só se defende agachado.' }],
};

export const trialKey = (fighter: FighterId, index: number) => `${fighter}:${index}`;

export function trialCount(): number {
  return Object.values(TRIALS).reduce((n, l) => n + l.length, 0);
}
