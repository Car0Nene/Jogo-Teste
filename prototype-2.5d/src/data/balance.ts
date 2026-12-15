/**
 * Identidade de combate por personagem (camada de equilíbrio).
 *
 * Os golpes básicos dos 9 partiam de quase a mesma tabela (mesmo início, mesmo dano ±5%). Aqui cada
 * um ganha um ponto forte e paga por ele com um ponto fraco — coerente com o estilo da IA
 * (engine/ai/FighterAI.ts) e com a personalidade da família. Valores em QUADROS (1/60 s) e
 * multiplicadores; a tabela-base continua em fighters.ts.
 *
 * Regra de equilíbrio: nenhum golpe básico fica "mais" na defesa (vantagem > 0) e nenhum leve
 * passa de −4 na defesa. tests/balance.spec.js garante isso.
 */
import type { FighterId, MoveSpec } from './fighters';

type MoveKey = 'light' | 'medium' | 'heavy' | 'air';
type LowKey = 'lowLight' | 'lowHeavy';

export interface MoveTuning {
  /** quadros a mais (+) ou a menos (−) */
  startup?: number;
  active?: number;
  recovery?: number;
  blockstun?: number;
  hitstun?: number;
  /** multiplicador */
  damage?: number;
  /** metros a mais (+) ou a menos (−) */
  range?: number;
}

export interface StyleTuning {
  summary: string;
  moves?: Partial<Record<MoveKey, MoveTuning>>;
  lows?: Partial<Record<LowKey, MoveTuning>>;
}

export const STYLE_TUNING: Record<FighterId, StyleTuning> = {
  carlos: {
    summary: 'Rei do Combo: golpes leves e médios mais rápidos para emendar; o forte bate menos e alcança menos.',
    moves: {
      light: { startup: -1, recovery: -1 },
      medium: { recovery: -1 },
      heavy: { damage: 0.92, range: -0.1 },
    },
  },
  pedro: {
    summary: 'Brigão: o forte é lento, longo e pesado; o médio sai mais devagar.',
    moves: {
      light: { damage: 1.05 },
      medium: { startup: 1 },
      heavy: { startup: 2, recovery: 2, damage: 1.15, range: 0.2 },
    },
  },
  juraci: {
    summary: 'Zoneadora: alcance maior nos golpes (chinelo e assadeira), menos dano no corpo a corpo.',
    moves: {
      light: { range: 0.2 },
      medium: { damage: 0.95 },
      heavy: { range: 0.3, damage: 0.9 },
    },
  },
  daniel: {
    summary: 'Bate e volta: golpe aéreo melhor (mais tempo ativo e dano), forte mais fraco.',
    moves: {
      air: { active: 2, damage: 1.1 },
      heavy: { damage: 0.95 },
    },
  },
  franciely: {
    summary: 'Contra-ataque: médio e forte mais rápidos e o forte dói mais, mas fica bem exposta se errar.',
    moves: {
      light: { damage: 0.95 },
      medium: { startup: -1 },
      heavy: { startup: -1, damage: 1.08, recovery: 3 },
    },
  },
  gabi: {
    summary: 'Média distância: médio e forte alcançam mais; forte bate um pouco menos.',
    moves: {
      medium: { range: 0.25 },
      heavy: { range: 0.25, damage: 0.94 },
    },
  },
  paula: {
    summary: 'Pressão baixa: rasteira mais rápida e soco baixo mais seguro e longo; forte em pé mais fraco.',
    moves: {
      heavy: { damage: 0.95 },
    },
    lows: {
      lowLight: { range: 0.2, blockstun: 1 },
      lowHeavy: { startup: -2 },
    },
  },
  tainara: {
    summary: 'Equilibrada: médio deixa o rival preso um pouco mais na defesa (boa pressão), sem outros extremos.',
    moves: {
      medium: { blockstun: 1 },
    },
  },
  vinicius: {
    summary: 'Barbeiro de média distância: médio com mais alcance, forte rápido para punir; leve bate um pouco menos.',
    moves: {
      light: { damage: 0.95 },
      medium: { range: 0.12 },
      heavy: { startup: -1 },
    },
  },
  dada: {
    summary: 'Alcance do rodo: cutuca de longe e o forte varre muito, mas é lento e pesado para pular.',
    moves: {
      light: { range: 0.1 },
      heavy: { recovery: 1 },
    },
  },
  mateus: {
    summary: 'Tanque de fralda: o andador empurra mais e o forte bate bem, mas é o mais lento da família.',
    moves: {
      medium: { range: 0.1 },
      heavy: { startup: 1 },
    },
  },
  alana: {
    summary: 'Pequenininha: golpes rápidos e alvo difícil, mas bate menos e o forte tem pouco alcance.',
    moves: {
      light: { startup: -1 },
      medium: { startup: -1, damage: 0.95 },
      heavy: { damage: 0.92 },
    },
  },
  davi: {
    summary: 'Imprevisível: leve e médio rápidos, chute aéreo mais longo; o forte bate menos.',
    moves: {
      light: { startup: -1 },
      medium: { startup: -1 },
      heavy: { damage: 0.9 },
      air: { range: 0.15 },
    },
  },
};

const FRAME = 1 / 60;

/** Aplica um ajuste a um golpe (devolve um novo objeto). */
export function tuneMove(m: MoveSpec, t?: MoveTuning): MoveSpec {
  if (!t) return m;
  const fr = (v: number, d = 0) => Math.max(FRAME, v + d * FRAME);
  return {
    ...m,
    startup: fr(m.startup, t.startup),
    active: fr(m.active, t.active),
    recovery: fr(m.recovery, t.recovery),
    blockstun: fr(m.blockstun, t.blockstun),
    hitstun: fr(m.hitstun, t.hitstun),
    damage: Math.round(m.damage * (t.damage ?? 1)),
    range: m.range + (t.range ?? 0),
  };
}

/** Aplica a identidade de cada um aos golpes básicos (chamado uma vez, ao carregar os dados). */
export function applyStyleTuning(fighters: Record<FighterId, { moves: Record<string, MoveSpec | undefined> }>) {
  for (const [id, style] of Object.entries(STYLE_TUNING) as [FighterId, StyleTuning][]) {
    const moves = fighters[id]?.moves;
    if (!moves || !style.moves) continue;
    for (const [key, t] of Object.entries(style.moves) as [MoveKey, MoveTuning][]) {
      const m = moves[key];
      if (m) moves[key] = tuneMove(m, t);
    }
  }
}

// ---------------------------------------------------------------- jeito de se mexer (arquétipo)
/**
 * Cada lutador se move de um jeito: pesados demoram a embalar, pulam mais baixo e caem mais rápido,
 * com uma investida curta; rápidos saem andando na hora, flutuam um pouco no pulo e correm longe;
 * técnicos têm o melhor recuo (com um instante de invencibilidade) para escapar de pressão.
 * Corrida e recuo: toque duas vezes para frente / para trás (teclado, controle ou analógico do toque).
 */
export type MoveArchetype = 'pesado' | 'rapido' | 'tecnico';

export interface MoveStyle {
  archetype: MoveArchetype;
  label: string;
  /** quão rápido chega na velocidade de andar (1/s); Infinity = na hora */
  walkAccel: number;
  /** multiplicadores do pulo (velocidade de saída e gravidade) */
  jumpVelMul: number;
  gravityMul: number;
  /** corrida para frente: distância (m) e duração (s) */
  dashDist: number;
  dashTime: number;
  /** recuo: distância (m), duração (s) e invencibilidade no começo (s) */
  backDist: number;
  backTime: number;
  backInvuln: number;
}

export const MOVE_STYLES: Record<MoveArchetype, Omit<MoveStyle, 'archetype'>> = {
  pesado: { label: 'Pesado', walkAccel: 11, jumpVelMul: 0.97, gravityMul: 1.08, dashDist: 1.45, dashTime: 0.32, backDist: 1.05, backTime: 0.32, backInvuln: 0 },
  rapido: { label: 'Rápido', walkAccel: Infinity, jumpVelMul: 1.02, gravityMul: 0.95, dashDist: 2.3, dashTime: 0.26, backDist: 1.7, backTime: 0.27, backInvuln: 0.06 },
  tecnico: { label: 'Técnico', walkAccel: 24, jumpVelMul: 1, gravityMul: 1, dashDist: 1.85, dashTime: 0.28, backDist: 1.55, backTime: 0.28, backInvuln: 0.12 },
};

export const FIGHTER_ARCHETYPE: Record<FighterId, MoveArchetype> = {
  pedro: 'pesado',
  dada: 'pesado',
  mateus: 'pesado',
  daniel: 'rapido',
  davi: 'rapido',
  alana: 'rapido',
  vinicius: 'rapido',
  carlos: 'tecnico',
  franciely: 'tecnico',
  gabi: 'tecnico',
  paula: 'tecnico',
  tainara: 'tecnico',
  // zoneadora: precisa do melhor recuo para manter distância
  juraci: 'tecnico',
};

export function moveStyle(id: FighterId): MoveStyle {
  const archetype = FIGHTER_ARCHETYPE[id] ?? 'tecnico';
  return { archetype, ...MOVE_STYLES[archetype] };
}

/** janela (s) entre os dois toques da corrida/recuo */
export const DASH_TAP_WINDOW = 0.24;
/** tempo mínimo (s) entre duas corridas */
export const DASH_COOLDOWN = 0.14;
/** defesa perfeita: apertou Defesa (ou Trás) até este tempo (s) antes do golpe chegar */
export const PERFECT_GUARD_WINDOW = 0.1;
/** defesa perfeita: fração do atordoamento normal da defesa */
export const PERFECT_GUARD_STUN = 0.35;
