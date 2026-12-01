/**
 * Online: replicação do mundo da luta (anfitrião autoritativo → convidado espelho).
 *
 * O anfitrião continua rodando a simulação de verdade; a cada quadro ele manda um retrato compacto
 * do que importa para DESENHAR a luta (posição, estado e golpe de cada lutador, projéteis, participações).
 * O convidado roda o mesmo motor 3D em modo espelho: desenha a cena na resolução e na taxa de quadros
 * do próprio aparelho, sem vídeo comprimido, interpolando entre dois retratos para o movimento ficar liso
 * mesmo quando um pacote atrasa ou se perde (o canal de retratos é "sem garantia", sem fila travando).
 *
 * Efeitos pontuais (faíscas, estouro, onomatopeia, tremor) vão por outro caminho, confiável e em ordem.
 */
import type { FormId } from '../../data/fighters';
import type { ProjectileKind } from '../propsBuilder';

export type NetFighterState =
  | 'idle' | 'move' | 'crouch' | 'guard' | 'attack' | 'hitstun' | 'blockstun' | 'knockdown' | 'transform' | 'victory';

/** golpe em curso: só o necessário para escolher e cronometrar a animação */
export interface NetMove {
  id: string;
  s: number; // startup
  a: number; // active
  r: number; // recovery
}

export interface NetFighter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  f: 1 | -1;
  st: NetFighterState;
  t: number; // stateTimer
  m: NetMove | null;
  an?: string; // activeMoveAnim
  fo: FormId;
  hf: number; // hitFlashTimer do rig
  lg: boolean; // defesa baixa
  sd?: number; // duração do atordoamento (força da reação)
  sl?: boolean; // escorregou
  dn?: boolean; // nocauteado (não levanta)
  bl?: number; // bênção da oração (s restantes)
}

export interface NetProjectile {
  id: number;
  k: ProjectileKind;
  x: number;
  y: number;
  f: 1 | -1;
  v: boolean;
  rz: number;
  sc: number;
}

export interface NetCameo {
  id: number;
  k: 'dog' | 'dada' | 'kid';
  x: number;
  y: number;
  a: string; // visual (dog_run, dog_attack, dada, kid)
  f: 1 | -1;
}

export interface WorldSnap {
  /** relógio do anfitrião (ms) quando o retrato foi tirado */
  t: number;
  n: number;
  ph: string;
  hs: number; // hitstop
  sm: number; // câmera lenta
  sup: [number, number, number] | null; // superTimer, superDuration, superFocusX
  p: [NetFighter, NetFighter];
  pr: NetProjectile[];
  cm: NetCameo[];
}

export type FxEvent =
  | { k: 'sparks'; x: number; y: number; c: number; n: number; h: boolean }
  | { k: 'burst'; x: number; y: number }
  | { k: 'pop'; tx: string; x: number; y: number; c: string }
  | { k: 'shake'; t: number; a: number }
  | { k: 'dove'; i: 0 | 1; x: number; y: number };

const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** encolhe o retrato antes de mandar (3 casas bastam para 60 quadros por segundo) */
export function packFighter(nf: NetFighter): NetFighter {
  return { ...nf, x: r3(nf.x), y: r3(nf.y), vx: r3(nf.vx), vy: r3(nf.vy), t: r3(nf.t), hf: r3(nf.hf) };
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

function sameAction(a: NetFighter, b: NetFighter) {
  return a.st === b.st && (a.m?.id ?? '') === (b.m?.id ?? '') && b.t >= a.t;
}

/** mistura dois retratos do mesmo lutador: posição sempre lisa; estado troca no meio do caminho */
export function blendFighter(a: NetFighter, b: NetFighter, k: number): NetFighter {
  const discrete = k < 0.5 ? a : b;
  const teleport = Math.abs(b.x - a.x) > 3 || Math.abs(b.y - a.y) > 3; // começo de round: não "desliza" pelo palco
  if (teleport) return b;
  return {
    ...discrete,
    x: lerp(a.x, b.x, k),
    y: lerp(a.y, b.y, k),
    vx: lerp(a.vx, b.vx, k),
    vy: lerp(a.vy, b.vy, k),
    t: sameAction(a, b) ? lerp(a.t, b.t, k) : discrete.t,
  };
}

export function blendWorld(a: WorldSnap, b: WorldSnap, k: number): WorldSnap {
  const byId = new Map(a.pr.map((p) => [p.id, p]));
  const cmById = new Map(a.cm.map((c) => [c.id, c]));
  return {
    ...(k < 0.5 ? a : b),
    p: [blendFighter(a.p[0], b.p[0], k), blendFighter(a.p[1], b.p[1], k)],
    pr: b.pr.map((p) => {
      const o = byId.get(p.id);
      return o ? { ...p, x: lerp(o.x, p.x, k), y: lerp(o.y, p.y, k) } : p;
    }),
    cm: b.cm.map((c) => {
      const o = cmById.get(c.id);
      return o ? { ...c, x: lerp(o.x, c.x, k), y: lerp(o.y, c.y, k) } : c;
    }),
  };
}

/**
 * Fila de retratos do convidado com atraso de exibição curto: desenha "um pouquinho no passado"
 * para sempre ter dois retratos entre os quais interpolar.
 */
export class SnapshotBuffer {
  private snaps: WorldSnap[] = [];
  private offset: number | null = null; // relógio do anfitrião − relógio local (a melhor amostra)
  private lastN = -1;
  delayMs = 55;

  clear() {
    this.snaps = [];
    this.offset = null;
    this.lastN = -1;
  }

  push(s: WorldSnap, localNow: number) {
    if (s.n <= this.lastN) return; // atrasado/repetido (o canal não garante ordem)
    this.lastN = s.n;
    const sample = s.t - localNow;
    // a amostra que chegou mais rápido é a mais fiel; deixa a referência "escorregar" devagar
    // para se recuperar de um pico de atraso
    if (this.offset === null || sample > this.offset) this.offset = sample;
    this.snaps.push(s);
    if (this.snaps.length > 90) this.snaps.splice(0, this.snaps.length - 90);
  }

  get size() {
    return this.snaps.length;
  }

  /** estado a desenhar agora (null antes do primeiro retrato) */
  sample(localNow: number, dtMs: number): WorldSnap | null {
    if (!this.snaps.length || this.offset === null) return null;
    this.offset -= dtMs * 0.002; // ~2 ms por segundo
    const renderT = localNow + this.offset - this.delayMs;
    const list = this.snaps;
    // descarta o que já ficou para trás (mantendo um retrato antes do instante desenhado)
    while (list.length > 2 && list[1].t <= renderT) list.shift();
    const a = list[0];
    const b = list[1];
    if (!b || renderT <= a.t) return a;
    if (renderT >= b.t) return b;
    return blendWorld(a, b, (renderT - a.t) / Math.max(1, b.t - a.t));
  }
}
