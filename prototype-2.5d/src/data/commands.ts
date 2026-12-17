import { STYLE_TUNING, moveStyle, tuneMove } from './balance';
/**
 * Estrutura de golpes: fonte única dos comandos de cada lutador.
 *
 * O motor resolve cada botão por aqui (direção + botão → golpe), a Lista de Golpes da pausa e o
 * modo treino leem a mesma tabela, e os ícones de cada plataforma (teclado, Xbox, PlayStation,
 * toque) saem de um só lugar. Assim, mudar um comando muda o jogo, a lista e os desafios juntos.
 */
import { FIGHTERS, type FighterId, type MoveSpec } from './fighters';
import { isBatizado } from './igreja';
import { DEFAULT_KEY_BINDINGS, formatKeyCode, type Player1KeyBindings } from './settings';

/** Botões de ação (apertar). */
export type CommandButton = 'light' | 'heavy' | 'special' | 'jump' | 'taunt' | 'grab' | 'subSpecial' | 'guard';
/** Direção relativa a quem luta: "frente" é sempre na direção do adversário. */
export type CommandDir = 'neutral' | 'forward' | 'back' | 'down' | 'air';
/** Entrada simples: direção (segurada) + botão (apertado). */
export interface CommandInput {
  dir: CommandDir;
  button: CommandButton;
}

export type CommandGroup = 'basic' | 'command' | 'chain' | 'power' | 'special' | 'system';
export const GROUP_LABEL: Record<CommandGroup, string> = {
  basic: 'Golpes básicos',
  command: 'Golpes de comando',
  chain: 'Sequências (combo)',
  power: 'Especiais grátis (nível 1)',
  special: 'Escala de Poder (barra de 3 níveis)',
  system: 'Sistema',
};

/** Propriedade de defesa: médio (defende em pé ou agachado), baixo (só agachado). */
export type HitLevel = 'mid' | 'low' | 'air' | 'unblockable' | 'none';

export interface CommandEntry {
  id: string;
  group: CommandGroup;
  name: string;
  /** um ou mais passos; cada passo é direção + botão */
  inputs: CommandInput[];
  /** custo de barra (0 = livre) */
  meter: number;
  level: HitLevel;
  note: string;
  /** dados de frame (60 fps) quando é um golpe com acerto */
  frames?: { startup: number; active: number; recovery: number; damage: number; onBlock: number; onHit: number };
}

export const FPS = 60;
export const DEFAULT_HITSTUN = 0.28;
const f = (s: number) => Math.round(s * FPS);

/** Vantagem em frames depois do golpe (positivo = quem bateu age primeiro). */
export function frameAdvantage(m: MoveSpec, onBlock: boolean): number {
  const stun = onBlock ? m.blockstun || DEFAULT_HITSTUN : m.hitstun || DEFAULT_HITSTUN;
  return f(stun) - f(m.active) - f(m.recovery) + 1;
}

export function moveFrames(m: MoveSpec): NonNullable<CommandEntry['frames']> {
  return {
    startup: f(m.startup) + 1,
    active: f(m.active),
    recovery: f(m.recovery),
    damage: m.damage,
    onBlock: frameAdvantage(m, true),
    onHit: m.knockdown ? 99 : frameAdvantage(m, false),
  };
}

/** Agarrão (igual para todos): Frente + Forte bem perto. Não é defendido; escapa apertando um botão. */
export const GRAB_MOVE: MoveSpec = {
  id: 'medium',
  label: 'Agarrão',
  startup: 0.083,
  active: 0.067,
  recovery: 0.45,
  damage: 92,
  range: 1.35,
  minRange: 0,
  hitstun: 0.5,
  blockstun: 0,
  push: 6.5,
  hitstop: 0.09,
  heavy: true,
  knockdown: true,
  grab: true,
  anim: 'medium',
};

/**
 * Golpes baixos derivados dos golpes do lutador (mesmo ritmo, alcance menor, acertam embaixo).
 * Só são defendidos agachado (baixo + trás).
 */
const lowCache = new Map<FighterId, { light: MoveSpec; heavy: MoveSpec }>();
/** nomes próprios dos golpes baixos — cada um da família agacha do seu jeito */
const LOW_NAMES: Record<FighterId, [string, string]> = {
  juraci: ['Beliscão na Canela', 'Vassourada Rasteira'],
  carlos: ['Soco no Joelho', 'Rasteira da Calabresa'],
  pedro: ['Murro no Tornozelo', 'Rasteira de Salto Alto'],
  daniel: ['Peteleco na Canela', 'Rasteira de Areia'],
  franciely: ['Pisão no Dedinho', 'Rasteira da Fran'],
  gabi: ['Golpe do L Baixo', 'Rasteira Estrela'],
  paula: ['Espátula no Tornozelo', 'Rasteira de Avental'],
  tainara: ['Cutucada na Canela', 'Rasteira do Arroz'],
  davi: ['Soco de Controle', 'Rasteira Gamer'],
  vinicius: ['Tesourinha na Canela', 'Rasteira do Corredor 7'],
  alana: ['Cutucada de Dedinho', 'Pião de Fralda'],
  mateus: ['Chocalhada na Canela', 'Rodopio do Andador'],
  dada: ['Rodo na Canela', 'Esfregão Rasteiro'],
};

export function lowMoves(id: FighterId): { light: MoveSpec; heavy: MoveSpec } {
  const hit = lowCache.get(id);
  if (hit) return hit;
  const mv = FIGHTERS[id].moves;
  const light: MoveSpec = {
    ...mv.light,
    label: LOW_NAMES[id]?.[0] ?? 'Soco Baixo',
    damage: Math.round(mv.light.damage * 0.85),
    range: mv.light.range * 0.92,
    anim: 'lowLight',
    chainTo: undefined,
    low: true,
  };
  const heavy: MoveSpec = {
    ...mv.heavy,
    label: LOW_NAMES[id]?.[1] ?? 'Rasteira',
    startup: mv.heavy.startup + 0.03,
    recovery: mv.heavy.recovery + 0.08,
    damage: Math.round(mv.heavy.damage * 0.9),
    range: mv.heavy.range * 1.05,
    lunge: (mv.heavy.lunge ?? 1.2) + 0.6,
    knockdown: true,
    anim: 'lowHeavy',
    chainTo: undefined,
    low: true,
  };
  const out = { light, heavy };
  const lt = STYLE_TUNING[id]?.lows;
  if (lt) {
    // estilo próprio nos golpes baixos (ex.: Paula, pressão baixa)
    Object.assign(light, tuneMove(light, lt.lowLight));
    Object.assign(heavy, tuneMove(heavy, lt.lowHeavy));
  }
  lowCache.set(id, out);
  return out;
}

const step = (dir: CommandDir, button: CommandButton): CommandInput => ({ dir, button });

/** Lista completa de golpes do lutador, na ordem da Lista de Golpes. */
export function commandListFor(id: FighterId): CommandEntry[] {
  const fd = FIGHTERS[id];
  const mv = fd.moves;
  const low = lowMoves(id);
  const out: CommandEntry[] = [
    { id: 'light', group: 'basic', name: mv.light.label, inputs: [step('neutral', 'light')], meter: 0, level: 'mid', note: 'Rápido. Começa as sequências.', frames: moveFrames(mv.light) },
    { id: 'heavy', group: 'basic', name: mv.heavy.label, inputs: [step('neutral', 'heavy')], meter: 0, level: 'mid', note: 'Avança e empurra longe.', frames: moveFrames(mv.heavy) },
    { id: 'air', group: 'basic', name: mv.air.label, inputs: [step('air', 'light')], meter: 0, level: 'air', note: 'No ar, Leve ou Forte.', frames: moveFrames(mv.air) },
    { id: 'lowLight', group: 'command', name: low.light.label, inputs: [step('down', 'light')], meter: 0, level: 'low', note: 'Acerta embaixo: só defende agachado.', frames: moveFrames(low.light) },
    { id: 'lowHeavy', group: 'command', name: low.heavy.label, inputs: [step('down', 'heavy')], meter: 0, level: 'low', note: 'Derruba. Só defende agachado.', frames: moveFrames(low.heavy) },
  ];
  out.push({ id: 'grab', group: 'command', name: GRAB_MOVE.label, inputs: [step('forward', 'heavy')], meter: 0, level: 'unblockable', note: 'Bem perto. Também sai no botão Agarrar (Ç/; · LB/L1 · toque). Não dá para defender: escapa apertando Leve ou Forte na hora.', frames: moveFrames(GRAB_MOVE) });
  if (mv.gag) {
    out.push({ id: 'gag', group: 'command', name: mv.gag.label, inputs: [step('back', 'light')], meter: 0, level: 'mid', note: 'Golpe cômico do personagem (Trás + Leve). No meio do combo, vira o Leve normal: não quebra a sequência.', frames: moveFrames(mv.gag) });
  }
  out.push(
    { id: 'chainMedium', group: 'chain', name: `${mv.light.label} → ${mv.medium.label}`, inputs: [step('neutral', 'light'), step('neutral', 'light')], meter: 0, level: 'mid', note: 'Aperte de novo quando o primeiro acertar.', frames: moveFrames(mv.medium) },
    {
      id: 'chainHeavy',
      group: 'chain',
      name: `${mv.medium.label} → ${mv.combo ? mv.combo.label : mv.heavy.label}`,
      inputs: [step('neutral', 'light'), step('neutral', 'light'), step('neutral', 'heavy')],
      meter: 0,
      level: 'mid',
      note: mv.combo ? 'Fecha a sequência com o golpe de assinatura.' : 'Fecha a sequência com o Forte.',
      frames: moveFrames(mv.combo ?? mv.heavy),
    },
    { id: 'rush', group: 'power', name: 'Investida', inputs: [step('forward', 'heavy')], meter: 0, level: 'mid', note: 'Longe do adversário: avança rápido batendo. (Colado, Frente + Forte continua sendo o agarrão.)' },
    { id: 'projectile', group: 'power', name: 'Arremesso', inputs: [step('back', 'heavy')], meter: 0, level: 'mid', note: 'Joga o objeto de assinatura. Espera ~1,6 s para jogar de novo.' },
    { id: 'antiAir', group: 'power', name: 'Contra-pulo', inputs: [step('neutral', 'heavy')], meter: 0, level: 'mid', note: 'Forte com o adversário pulando perto: golpe para cima, invencível no começo, derruba.' },
    { id: 'subSpecial', group: 'special', name: `${fd.subSpecialName} (Turbinado)`, inputs: [step('down', 'special')], meter: 50, level: 'mid', note: 'Meio nível. Aguenta um golpe sem parar (armadura).' },
    { id: 'special', group: 'special', name: `${fd.specialName} (Super 1)`, inputs: [step('neutral', 'special')], meter: 100, level: 'unblockable', note: '1 nível. Invencível no começo; o adversário fica sem defesa.' },
    { id: 'super2', group: 'special', name: 'Super Nível 2', inputs: [step('back', 'special')], meter: 200, level: 'unblockable', note: '2 níveis. Entra avançando; se acertar, vira uma sequência com câmera própria (~26% da vida).' },
    { id: 'supremo', group: 'special', name: 'Golpe Supremo', inputs: [step('forward', 'special')], meter: 300, level: 'unblockable', note: 'Barra cheia (3 níveis). A tela escurece e a câmera fecha; sequência longa (~38% da vida).' },
    { id: 'furia', group: 'special', name: 'Fúria da Família', inputs: [step('neutral', 'special')], meter: 0, level: 'unblockable', note: 'Só com a vida em 25% ou menos, uma vez por partida, e não gasta barra (~30% da vida).' },
    { id: 'familyMode', group: 'special', name: 'Modo Família', inputs: [step('neutral', 'guard'), step('neutral', 'taunt')], meter: 100, level: 'none', note: '1 nível. Segure Defesa e aperte Provocar: +15% de dano e +10% de velocidade por 8 s.' },
    { id: 'jump', group: 'system', name: 'Pulo', inputs: [step('neutral', 'jump')], meter: 0, level: 'none', note: 'Segure frente/trás para pular na direção.' },
    { id: 'guard', group: 'system', name: 'Defesa', inputs: [step('neutral', 'guard')], meter: 0, level: 'none', note: 'Segure Trás (ou o botão Defesa). Agachado defende golpes baixos. Apertando bem na hora do golpe chegar: DEFESA PERFEITA (sem dano e livre antes para revidar).' },
    { id: 'dash', group: 'system', name: 'Corrida', inputs: [], meter: 0, level: 'none', note: `Toque duas vezes para frente. Jeito ${moveStyle(id).label.toLowerCase()}: ${moveStyle(id).dashDist.toFixed(1).replace('.', ',')} m. Golpe ou pulo cancelam.` },
    { id: 'backdash', group: 'system', name: 'Recuo', inputs: [], meter: 0, level: 'none', note: moveStyle(id).backInvuln > 0 ? `Toque duas vezes para trás. Fica invencível no começo (${Math.round(moveStyle(id).backInvuln * 60)} quadros): bom para fugir da pressão.` : 'Toque duas vezes para trás. Pesado: recuo curto e sem invencibilidade.' },
    { id: 'taunt', group: 'system', name: 'Provocar', inputs: [step('neutral', 'taunt')], meter: 0, level: 'none', note: 'Ganha um pouco de barra, mas fica aberto.' }
  );
  if (isBatizado(id)) {
    out.push({
      id: 'pray',
      group: 'special',
      name: 'Oração',
      inputs: [step('down', 'taunt')],
      meter: 0,
      level: 'none',
      note: 'Uma por round. Ajoelha e ora (fica aberto ~1 s); a luz desce e a pomba traz a bênção: bate 20% mais forte e apanha 20% menos por 8 s.',
    });
  }
  return out;
}

// ----------------------------------------------------------------------
// Ícones por plataforma
// ----------------------------------------------------------------------
export type GlyphPlatform = 'keyboard' | 'xbox' | 'playstation' | 'touch';

const PAD: Record<'xbox' | 'playstation', Record<CommandButton | 'guard', string>> = {
  xbox: { light: 'A', heavy: 'X', special: 'Y', jump: 'B', taunt: 'View', guard: 'RB', grab: 'LB', subSpecial: 'LT' },
  playstation: { light: '✕', heavy: '□', special: '△', jump: '○', taunt: 'Share', guard: 'R1', grab: 'L1', subSpecial: 'L2' },
};
const TOUCH: Record<CommandButton | 'guard', string> = {
  light: 'Leve', heavy: 'Forte', special: 'Especial', jump: 'Pulo', taunt: 'Provocar', guard: 'Defesa', grab: 'Agarrar', subSpecial: '↓+Esp',
};

export function buttonGlyph(button: CommandButton | 'guard', platform: GlyphPlatform, kb: Player1KeyBindings = DEFAULT_KEY_BINDINGS): string {
  if (platform === 'xbox' || platform === 'playstation') return PAD[platform][button];
  if (platform === 'touch') return TOUCH[button];
  if (button === 'subSpecial') return `${formatKeyCode(kb.down)}+${formatKeyCode(kb.special)}`;
  const code = button === 'jump' ? kb.up : button === 'taunt' ? kb.taunt || 'KeyY' : button === 'grab' ? kb.grab || 'Semicolon' : kb[button];
  return formatKeyCode(code);
}

/** Direção: setas valem em todas as plataformas (em toque é o analógico virtual). */
export function dirGlyph(dir: CommandDir): string {
  return dir === 'forward' ? '→' : dir === 'back' ? '←' : dir === 'down' ? '↓' : dir === 'air' ? 'no ar' : '';
}

/** Texto do comando inteiro, ex.: "↓ + K" ou "J, J, K". */
export function commandText(entry: CommandEntry, platform: GlyphPlatform, kb?: Player1KeyBindings): string {
  if (entry.id === 'guard') return platform === 'touch' ? 'Defesa ou ←' : `← ou ${buttonGlyph('guard', platform, kb)}`;
  if (entry.id === 'dash') return '→ →';
  if (entry.id === 'backdash') return '← ←';
  return entry.inputs
    .map((i) => {
      const b = buttonGlyph(i.button, platform, kb);
      const d = dirGlyph(i.dir);
      return i.dir === 'air' ? `${b} (no ar)` : d ? `${d} + ${b}` : b;
    })
    .join(', ');
}

/** Detecta a família do controle conectado pelo nome que o navegador informa. */
export function detectPadFamily(): 'xbox' | 'playstation' {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return 'xbox';
  const gp = Array.from(navigator.getGamepads()).find(Boolean);
  if (!gp) return 'xbox';
  // "Xbox Wireless Controller" também contém "wireless controller": Xbox é checado antes
  if (/xbox|xinput|045e/i.test(gp.id)) return 'xbox';
  return /054c|playstation|dualsense|dualshock|wireless controller/i.test(gp.id) ? 'playstation' : 'xbox';
}
