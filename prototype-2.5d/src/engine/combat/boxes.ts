import type { FighterId, MoveSpec } from '../../data/fighters';
import { FRAME_BOXES } from '../../data/frameBoxes';
import { attackFrameIndex } from './frameTiming';

/**
 * Caixas de colisão (hitbox e hurtbox), em metros do mundo do jogo.
 *
 * - Hurtbox: onde o lutador pode ser atingido. Muda com o estado (em pé, agachado, no ar, caído)
 *   e, durante o próprio golpe, ganha o "braço/perna esticado" à frente — quem erra um golpe
 *   longo pode ser punido no membro estendido, como nos jogos de luta profissionais.
 * - Hitbox: só existe nos quadros ativos do golpe. Alcance horizontal vem do golpe (já ajustado
 *   em data/balance.ts) e a faixa de altura vem do tipo: soco alto, chute, golpe baixo, aéreo.
 *
 * Funções puras: o motor e o modo treino (que desenha as caixas) usam as mesmas regras.
 */

export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** meia largura do corpo em pé (o alcance dos golpes foi calibrado contra este valor) */
export const BODY_HALF_W = 0.45;
export const STAND_H = 2.1;
export const CROUCH_H = 1.2;
export const KNOCKDOWN_H = 0.45;
/** escala do sprite considerada "adulto padrão" (Davi é menor) */
export const BASE_SPRITE_SCALE = 1.2;

export interface BoxFighter {
  x: number;
  y: number;
  facing: 1 | -1;
  state: string;
  /** escala do sprite do personagem (CHAR_SPRITE_SCALE) */
  scale: number;
  holdingDown?: boolean;
  lowGuard?: boolean;
  activeMove?: Pick<MoveSpec, 'id' | 'startup' | 'active' | 'recovery' | 'range' | 'minRange' | 'damage' | 'low' | 'grab' | 'antiAir'> | null;
  moveElapsed?: number;
  /** multiplicador de alcance da forma atual (Gordão, Monstrão...) */
  reachMul?: number;
  /** lutador e animação do golpe: com os dois, as caixas seguem o desenho (data/frameBoxes.ts) */
  id?: FighterId;
  animKey?: string;
}

/**
 * Caixas pelo desenho: o golpe alcança até a ponta do braço/perna/objeto desenhado no quadro de
 * impacto (+ uma folga pequena), sem passar do alcance de equilíbrio (data/balance.ts) e sem encolher
 * mais que ART_MIN_REACH dele — o jogo continua equilibrado, mas não acerta mais "no vento".
 */
export const ART_SLACK = 0.25;
export const ART_MIN_REACH = 0.8;

function artOf(f: BoxFighter) {
  const m = f.activeMove;
  if (!f.id || !f.animKey || !m || m.grab) return null;
  const e = FRAME_BOXES[f.id];
  const a = e?.anims[f.animKey];
  if (!e || !a || !a.f.length) return null;
  return { a, k: f.scale / e.s };
}

const bodyScale = (f: BoxFighter) => Math.max(0.7, f.scale / BASE_SPRITE_SCALE);

function isCrouched(f: BoxFighter): boolean {
  if (f.state === 'crouch') return true;
  if (f.state === 'blockstun' && f.lowGuard) return true;
  if (f.state === 'guard' && f.holdingDown) return true;
  return Boolean(f.state === 'attack' && f.activeMove?.low);
}

export function hurtbox(f: BoxFighter): Box {
  const s = bodyScale(f);
  const hw = BODY_HALF_W * s;
  if (f.state === 'knockdown') {
    return { x0: f.x - 0.8 * s, x1: f.x + 0.8 * s, y0: 0, y1: KNOCKDOWN_H };
  }
  const airborne = f.y > 0.08;
  const h = isCrouched(f) && !airborne ? CROUCH_H * s : STAND_H * s;
  const box: Box = {
    x0: f.x - hw,
    x1: f.x + hw,
    y0: airborne ? f.y + 0.15 : 0,
    y1: airborne ? f.y + (STAND_H - 0.2) * s : h,
  };
  // membro estendido: dos quadros ativos até o fim da recuperação de um golpe com dano
  const m = f.activeMove;
  const art = f.state === 'attack' && m && m.damage > 0 ? artOf(f) : null;
  if (art && m) {
    // quadro a quadro: o membro que está esticado no desenho agora pode ser atingido
    const fb = art.a.f[attackFrameIndex(art.a.f.length, f.moveElapsed ?? 0, m, art.a.strike)];
    const ext = fb ? Math.min(0.9, Math.max(0, fb[0] * art.k * (f.reachMul ?? 1) - hw - 0.1)) : 0;
    if (f.facing === 1) box.x1 += ext;
    else box.x0 -= ext;
  } else if (f.state === 'attack' && m && m.damage > 0 && !m.grab && (f.moveElapsed ?? 0) >= m.startup) {
    const ext = Math.min(0.55, Math.max(0, (m.range * (f.reachMul ?? 1) - BODY_HALF_W) * 0.35));
    if (f.facing === 1) box.x1 += ext;
    else box.x0 -= ext;
  }
  return box;
}

/** faixa de altura (relativa aos pés) que o golpe cobre */
export function moveBand(m: Pick<MoveSpec, 'id' | 'low' | 'grab' | 'antiAir'>, s: number): [number, number] {
  if (m.grab) return [0.2 * s, 1.9 * s];
  // contra-pulo: sobe até bem acima da cabeça
  if (m.antiAir) return [0.9 * s, 3.6 * s];
  if (m.low) return [0, 0.7 * s];
  switch (m.id) {
    case 'air':
      return [0.25 * s, 1.45 * s];
    case 'heavy':
    case 'combo':
      return [0.7 * s, 2.05 * s];
    case 'special':
    case 'subSpecial':
      return [0.2 * s, 2.2 * s];
    default:
      return [1.05 * s, 1.95 * s];
  }
}

/** hitbox do golpe agora, ou null fora dos quadros ativos */
export function hitbox(f: BoxFighter): Box | null {
  const m = f.activeMove;
  if (f.state !== 'attack' || !m || (m.damage <= 0 && !m.grab)) return null;
  const t = f.moveElapsed ?? 0;
  if (t < m.startup || t > m.startup + m.active) return null;
  const s = bodyScale(f);
  const reach = m.range * (f.reachMul ?? 1);
  // o alcance antigo era centro-a-centro; descontando a meia largura do corpo, um alvo em pé é
  // atingido exatamente na mesma distância de antes
  let far = Math.max(0.2, reach - BODY_HALF_W);
  const near = Math.max(0, m.minRange - BODY_HALF_W);
  let [b0, b1] = moveBand(m, s);
  const art = artOf(f);
  const sf = art ? art.a.f[art.a.strike] : 0;
  if (art && sf) {
    far = Math.min(far, Math.max(far * ART_MIN_REACH, sf[0] * art.k * (f.reachMul ?? 1) + ART_SLACK));
    // a ponta do golpe desenhada amplia a faixa de altura (um golpe baixo continua só embaixo)
    b0 = Math.min(b0, Math.max(0, sf[1] * art.k - 0.1));
    if (!m.low && !m.antiAir) b1 = Math.max(b1, sf[2] * art.k + 0.1);
  }
  const a = f.x + f.facing * near;
  const b = f.x + f.facing * far;
  return { x0: Math.min(a, b), x1: Math.max(a, b), y0: f.y + b0, y1: f.y + b1 };
}

export function overlaps(a: Box, b: Box): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

/** golpe no início (antes de acabar a parte ativa): ser atingido aqui é contra-ataque */
export function isCounterHitState(f: Pick<BoxFighter, 'state' | 'activeMove' | 'moveElapsed'>): boolean {
  const m = f.activeMove;
  return f.state === 'attack' && Boolean(m) && m!.damage > 0 && (f.moveElapsed ?? 0) <= m!.startup + m!.active;
}

export const COUNTER_DAMAGE_MUL = 1.2;
export const COUNTER_STUN_MUL = 1.35;

/** agarrão: curto, não pega quem está no ar, caído ou já tomando golpe/defendendo (invencível a agarrão) */
export const GRAB_RANGE = 1.35;
export const GRAB_TECH_WINDOW = 0.28;
const GRAB_IMMUNE = new Set(['hitstun', 'blockstun', 'knockdown', 'transform', 'victory']);
export function canBeGrabbed(def: Pick<BoxFighter, 'state' | 'y'>): boolean {
  return def.y <= 0.05 && !GRAB_IMMUNE.has(def.state);
}
