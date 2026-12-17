/**
 * Escala de Poder da Família — os degraus de golpe, à moda dos jogos de luta profissionais
 * (Street Fighter: especiais grátis, EX, Super nível 1/2/3 e Critical Art; KOF: modo MAX;
 * Mortal Kombat/Tekken: golpe de desespero com pouca vida).
 *
 * Barra: 3 níveis de 100 (0..300). Custos:
 *   nível 1  Especiais (grátis) ........ Investida (Frente+Forte longe), Projétil (Trás+Forte),
 *                                        Contra-pulo (Forte com o adversário no ar, perto)
 *   nível 2  Especial Turbinado (½) .... ↓+Especial — o sub-especial de cada um, agora com armadura
 *   nível 3  Super 1 (1 nível) ......... Especial — o especial de cada um, invencível no começo
 *   nível 4  Super 2 (2 níveis) ........ Trás+Especial — sequência com câmera própria
 *   nível 5  Golpe Supremo (3 níveis) .. Frente+Especial — sequência longa, tela escurece, close
 *   ★        Fúria da Família (grátis) . Especial com vida ≤ 25%, uma vez por partida
 *   ⚡        Modo Família (1 nível) ..... Provocar com a barra: +15% de dano e +10% de velocidade, 8 s
 *
 * Tudo aqui é simulação pura (vale igual no online com rollback): nada de relógio de parede.
 */
import type { FighterId } from '../../data/fighters';
import type { ProjectileKind } from '../propsBuilder';

export const METER_LEVEL = 100;
export const METER_MAX = 300;

export const POWER_COST = {
  ex: 50,
  super1: 100,
  super2: 200,
  supremo: 300,
  familyMode: 100,
} as const;

/** Fúria da Família: só com a vida abaixo disto (fração), uma vez por partida */
export const FURIA_HP = 0.25;

/** Modo Família */
export const FAMILY_MODE = { duration: 8, atk: 1.15, speed: 1.1 } as const;

/** EX: armadura de um golpe durante o começo do sub-especial (s) e quanto do dano ela segura */
export const EX_ARMOR = { time: 0.45, absorb: 0.5 } as const;

/** Supers ficam invencíveis no começo (s) */
export const SUPER_INVULN = { super1: 0.3, super2: 0.45, supremo: 0.6, furia: 0.5 } as const;

export type PowerKind = 'super2' | 'supremo' | 'furia';

export interface PowerStep {
  /** tempo (s) desde o começo da sequência */
  at: number;
  damage: number;
  /** pose do golpe neste passo */
  anim: 'light' | 'medium' | 'heavy' | 'special' | 'air';
  /** último golpe: derruba */
  final?: boolean;
}

/**
 * Sequências (depois que o golpe de entrada conecta). Com o redutor de combo, o total fica perto de:
 * Super 2 ≈ 26% da vida, Golpe Supremo ≈ 38%, Fúria ≈ 30%.
 */
export const POWER_SEQ: Record<PowerKind, { steps: PowerStep[]; end: number; color: number }> = {
  super2: {
    steps: [
      { at: 0.16, damage: 48, anim: 'light' },
      { at: 0.34, damage: 52, anim: 'medium' },
      { at: 0.54, damage: 60, anim: 'heavy' },
      { at: 0.95, damage: 150, anim: 'special', final: true },
    ],
    end: 1.05,
    color: 0x60a5fa,
  },
  supremo: {
    steps: [
      { at: 0.14, damage: 45, anim: 'light' },
      { at: 0.28, damage: 45, anim: 'medium' },
      { at: 0.42, damage: 50, anim: 'heavy' },
      { at: 0.58, damage: 50, anim: 'light' },
      { at: 0.74, damage: 60, anim: 'medium' },
      { at: 0.92, damage: 65, anim: 'heavy' },
      { at: 1.6, damage: 220, anim: 'special', final: true },
    ],
    end: 1.75,
    color: 0xfbbf24,
  },
  furia: {
    steps: [
      { at: 0.15, damage: 55, anim: 'heavy' },
      { at: 0.35, damage: 60, anim: 'medium' },
      { at: 0.58, damage: 70, anim: 'heavy' },
      { at: 1.05, damage: 165, anim: 'special', final: true },
    ],
    end: 1.15,
    color: 0xef4444,
  },
};

/** nome de cada nível na faixa do especial (a mesma faixa de corte de cinema dos supers) */
export const POWER_NAMES: Record<PowerKind, string> = {
  super2: 'Super Nível 2',
  supremo: 'Golpe Supremo',
  furia: 'Fúria da Família',
};

/** Projétil grátis de cada um (o objeto que combina com a pessoa) */
export const FREE_PROJECTILE: Record<FighterId, ProjectileKind> = {
  juraci: 'chinelo',
  dada: 'notes',
  pedro: 'food',
  paula: 'pan',
  carlos: 'pizza',
  franciely: 'brigadeiro',
  gabi: 'notes',
  davi: 'controller',
  daniel: 'food',
  tainara: 'rice',
  vinicius: 'clipper',
  mateus: 'milk',
  alana: 'food',
};

/** Especiais grátis (nível 1) */
export const FREE_SPECIAL = {
  projectile: { damage: 45, speed: 9.5, delay: 0.2, cooldown: 1.6 },
  rush: { damage: 75 },
  antiAir: { damage: 80, invuln: 0.14 },
} as const;
