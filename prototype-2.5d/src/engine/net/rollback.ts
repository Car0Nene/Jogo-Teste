/**
 * Netcode com ROLLBACK (o modelo dos jogos de luta atuais, estilo GGPO).
 *
 * Os dois aparelhos rodam a mesma simulação determinística a 60 quadros por segundo. Cada um manda
 * só os seus comandos (com o número do quadro) e, enquanto o comando do outro não chega, PREVÊ que
 * ele continua segurando o que segurava. Quando o comando real chega e era diferente da previsão,
 * volta ao estado salvo daquele quadro e refaz a simulação até agora, já com o comando certo —
 * em poucos milissegundos, sem o jogador perceber atraso nos próprios comandos.
 *
 * - Atraso de entrada fixo pequeno (2 quadros) reduz a quantidade de voltas.
 * - Comandos vão por canal sem garantia, cada pacote repetindo os últimos quadros (perda de pacote
 *   não trava nada).
 * - Sincronia de relógio: quem está muito à frente segura um quadro de vez em quando.
 * - Soma de verificação a cada segundo: se os dois mundos divergirem (ex.: matemática diferente
 *   entre navegadores), o anfitrião manda o estado dele e o convidado corrige (ressincronia).
 *
 * Este módulo não conhece o jogo: recebe funções para salvar/carregar o estado e avançar um quadro.
 */

/** Comandos de um jogador num quadro: segurados (bits) e apertados neste quadro (bits). */
export interface InputFrame {
  h: number;
  p: number;
}

export const HOLD_BITS = { left: 1, right: 2, up: 4, down: 8, guard: 16, assist: 32 } as const;
export const PRESS_BITS = { light: 1, heavy: 2, special: 4, subSpecial: 8, jump: 16, taunt: 32, grab: 64, dash: 128, backdash: 256 } as const;
export type HoldName = keyof typeof HOLD_BITS;
export type PressName = keyof typeof PRESS_BITS;

export const EMPTY_INPUT: InputFrame = { h: 0, p: 0 };

export type RollbackMsg =
  | { t: 'rbi'; f: number; i: number[] } // comandos dos quadros f-n+1..f (pares h,p achatados)
  | { t: 'rbc'; f: number; c: number } // soma de verificação do estado no começo do quadro f
  | { t: 'rbs'; f: number; s: unknown; i: number[]; li: number[] }; // ressincronia: estado do anfitrião no quadro f

export interface RollbackHooks<S> {
  /** estado completo da simulação (cópia profunda, serializável) */
  save(): S;
  load(s: S): void;
  /** avança exatamente um quadro com os comandos dos dois jogadores */
  step(inputs: [InputFrame, InputFrame], resimulating: boolean): void;
  checksum(s: S): number;
  send(m: RollbackMsg, reliable?: boolean): void;
}

export interface RollbackStats {
  frame: number;
  remoteFrame: number;
  rollbacks: number;
  maxRollback: number;
  stalls: number;
  resyncs: number;
  checks: number;
  /** quadros entre o último comando confirmado do outro e o quadro atual */
  lag: number;
}

const INPUT_DELAY = 2;
const MAX_ROLLBACK = 12;
const REDUNDANCY = 8;
const CHECK_EVERY = 60;
/** à frente do outro por mais que isto (em quadros) → segura um quadro */
const MAX_AHEAD = 3;

const eq = (a: InputFrame | undefined, b: InputFrame | undefined) => (a?.h ?? 0) === (b?.h ?? 0) && (a?.p ?? 0) === (b?.p ?? 0);

export class RollbackSession<S> {
  /** próximo quadro a simular */
  frame = 0;
  readonly stats: RollbackStats = { frame: 0, remoteFrame: -1, rollbacks: 0, maxRollback: 0, stalls: 0, resyncs: 0, checks: 0, lag: 0 };

  private local = new Map<number, InputFrame>();
  private remote = new Map<number, InputFrame>();
  /** o que foi usado para o outro em cada quadro já simulado (previsão ou confirmado) */
  private used = new Map<number, InputFrame>();
  private snaps = new Map<number, S>();
  private remoteLast = -1;
  private remoteLastInput: InputFrame = EMPTY_INPUT;
  private rollbackFrom: number | null = null;
  private localChecks = new Map<number, number>();
  private remoteChecks = new Map<number, number>();
  private remoteFrameSeen = -1;
  private stallCredit = 0;

  constructor(
    private readonly localIndex: 0 | 1,
    private readonly hooks: RollbackHooks<S>,
    private readonly isHost: boolean
  ) {
    // os primeiros quadros (atraso de entrada) começam vazios dos dois lados
    for (let f = 0; f < INPUT_DELAY; f++) {
      this.local.set(f, EMPTY_INPUT);
      this.remote.set(f, EMPTY_INPUT);
    }
    this.remoteLast = INPUT_DELAY - 1;
  }

  private remoteInput(f: number): InputFrame {
    const real = this.remote.get(f);
    if (real) return real;
    // previsão: continua segurando o que segurava, sem apertar nada novo
    return { h: this.remoteLastInput.h, p: 0 };
  }

  private inputsFor(f: number): [InputFrame, InputFrame] {
    const mine = this.local.get(f) ?? EMPTY_INPUT;
    const theirs = this.remoteInput(f);
    return this.localIndex === 0 ? [mine, theirs] : [theirs, mine];
  }

  /** Um quadro de 60 Hz: registra o comando local e avança (com volta, se precisar). */
  tick(localInput: InputFrame) {
    // sincronia: muito à frente do outro → segura este quadro (o outro alcança)
    const ahead = this.frame - (this.remoteFrameSeen + 1);
    if (ahead > MAX_AHEAD + INPUT_DELAY && this.stallCredit < 2) {
      this.stallCredit++;
      this.stats.stalls++;
      this.sendInputs();
      return;
    }
    this.stallCredit = Math.max(0, this.stallCredit - 1);
    if (ahead > MAX_AHEAD * 4 + MAX_ROLLBACK) {
      // o outro sumiu (aba em segundo plano, rede caiu): não deixa a previsão passar da janela de volta
      this.stats.stalls++;
      this.sendInputs();
      return;
    }

    const target = this.frame + INPUT_DELAY;
    this.local.set(target, localInput);
    this.sendInputs();
    this.applyRollback();

    this.snaps.set(this.frame, this.hooks.save());
    const inputs = this.inputsFor(this.frame);
    this.used.set(this.frame, this.localIndex === 0 ? inputs[1] : inputs[0]);
    this.hooks.step(inputs, false);
    this.frame++;
    this.stats.frame = this.frame;
    this.stats.lag = Math.max(0, this.frame - 1 - this.remoteLast);
    this.checksumStep();
    this.prune();
  }

  private sendInputs() {
    const newest = Math.max(...this.local.keys());
    const from = Math.max(0, newest - REDUNDANCY + 1);
    const flat: number[] = [];
    for (let f = from; f <= newest; f++) {
      const i = this.local.get(f) ?? EMPTY_INPUT;
      flat.push(i.h, i.p);
    }
    this.hooks.send({ t: 'rbi', f: newest, i: flat });
  }

  /** Volta ao primeiro quadro em que a previsão errou e refaz até o presente. */
  private applyRollback() {
    const from = this.rollbackFrom;
    this.rollbackFrom = null;
    if (from === null || from >= this.frame) return;
    const snap = this.snaps.get(from);
    if (!snap) return; // fora da janela: a soma de verificação corrige depois
    const depth = this.frame - from;
    this.stats.rollbacks++;
    this.stats.maxRollback = Math.max(this.stats.maxRollback, depth);
    this.hooks.load(snap);
    for (let f = from; f < this.frame; f++) {
      if (f !== from) this.snaps.set(f, this.hooks.save());
      const inputs = this.inputsFor(f);
      this.used.set(f, this.localIndex === 0 ? inputs[1] : inputs[0]);
      this.hooks.step(inputs, true);
    }
  }

  /** testes/diagnóstico: estado salvo no começo do quadro f (se ainda guardado) */
  debugSnap(f: number): S | undefined {
    return this.snaps.get(f);
  }

  /** Mensagem do outro aparelho. */
  receive(m: RollbackMsg) {
    if (m.t === 'rbi') {
      const n = m.i.length / 2;
      const first = m.f - n + 1;
      for (let k = 0; k < n; k++) {
        const f = first + k;
        if (this.remote.has(f)) continue;
        const inp = { h: m.i[k * 2] | 0, p: m.i[k * 2 + 1] | 0 };
        this.remote.set(f, inp);
        // comando real diferente do previsto num quadro já simulado → volta
        if (f < this.frame) {
          const usedPrev = this.used.get(f);
          if (!eq(usedPrev, inp)) this.rollbackFrom = this.rollbackFrom === null ? f : Math.min(this.rollbackFrom, f);
        }
      }
      // avança o "último confirmado" só por quadros contínuos
      while (this.remote.has(this.remoteLast + 1)) this.remoteLast++;
      const last = this.remote.get(this.remoteLast);
      if (last) this.remoteLastInput = last;
      this.remoteFrameSeen = Math.max(this.remoteFrameSeen, m.f - INPUT_DELAY);
      this.stats.remoteFrame = this.remoteLast;
    } else if (m.t === 'rbc') {
      this.remoteChecks.set(m.f, m.c);
      this.compareChecks(m.f);
    } else if (m.t === 'rbs') {
      if (this.isHost) return;
      this.applyResync(m.f, m.s as S, m.i, m.li);
    }
  }

  /** Soma de verificação de um quadro já confirmado dos dois lados. */
  private checksumStep() {
    // quadro cujo começo já é definitivo: todos os comandos antes dele confirmados
    const f = Math.floor(Math.min(this.remoteLast, this.frame - 1) / CHECK_EVERY) * CHECK_EVERY;
    if (f <= 0 || this.localChecks.has(f)) return;
    const snap = this.snaps.get(f);
    if (!snap) return;
    // o snapshot do quadro f só é definitivo se nenhum comando anterior a f ainda pode mudar
    if (this.rollbackFrom !== null && this.rollbackFrom < f) return;
    const c = this.hooks.checksum(snap);
    this.localChecks.set(f, c);
    this.stats.checks++;
    this.hooks.send({ t: 'rbc', f, c });
    this.compareChecks(f);
  }

  private compareChecks(f: number) {
    const a = this.localChecks.get(f);
    const b = this.remoteChecks.get(f);
    if (a === undefined || b === undefined) return;
    if (a === b) return;
    // dessincronizou: o anfitrião manda o estado dele naquele quadro e os comandos dali em diante
    if (this.isHost) {
      const snap = this.snaps.get(f);
      if (!snap) return;
      const flat: number[] = [];
      const localFlat: number[] = [];
      for (let k = f; k < this.frame; k++) {
        const r = this.remote.get(k) ?? this.used.get(k) ?? EMPTY_INPUT;
        const l = this.local.get(k) ?? EMPTY_INPUT;
        flat.push(r.h, r.p);
        localFlat.push(l.h, l.p);
      }
      this.stats.resyncs++;
      this.hooks.send({ t: 'rbs', f, s: snap, i: flat, li: localFlat }, true);
    }
  }

  /** Convidado: adota o estado do anfitrião no quadro f e refaz até agora. */
  private applyResync(f: number, s: S, guestInputs: number[], hostInputs: number[]) {
    this.stats.resyncs++;
    for (let k = 0; k * 2 < hostInputs.length; k++) {
      const hf = f + k;
      if (!this.remote.has(hf)) this.remote.set(hf, { h: hostInputs[k * 2] | 0, p: hostInputs[k * 2 + 1] | 0 });
    }
    void guestInputs;
    if (f >= this.frame) return;
    this.hooks.load(s);
    for (let k = f; k < this.frame; k++) {
      this.snaps.set(k, this.hooks.save());
      const inputs = this.inputsFor(k);
      this.used.set(k, this.localIndex === 0 ? inputs[1] : inputs[0]);
      this.hooks.step(inputs, true);
    }
    // a partir daqui as somas antigas não valem mais
    for (const k of [...this.localChecks.keys()]) if (k >= f) this.localChecks.delete(k);
  }

  private prune() {
    const keepFrom = this.frame - MAX_ROLLBACK - 4;
    const keepChecks = this.frame - CHECK_EVERY * 4;
    // comandos ficam o bastante para uma ressincronia (até 4 verificações para trás)
    for (const m of [this.local, this.remote, this.used]) for (const k of m.keys()) if (k < keepChecks) m.delete(k);
    for (const k of this.snaps.keys()) if (k < keepFrom && k % CHECK_EVERY !== 0) this.snaps.delete(k);
    for (const k of this.snaps.keys()) if (k < keepChecks) this.snaps.delete(k);
    for (const m of [this.localChecks, this.remoteChecks]) for (const k of m.keys()) if (k < keepChecks) m.delete(k);
  }
}

/** Soma de verificação estável de um objeto (ordem das chaves fixa, números arredondados). */
export function stableHash(value: unknown): number {
  let h = 0x811c9dc5;
  const mix = (s: string) => {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  };
  const walk = (v: unknown) => {
    if (v === null || v === undefined) return mix('_');
    if (typeof v === 'number') return mix(Number.isFinite(v) ? v.toFixed(4) : String(v));
    if (typeof v === 'string') return mix(v);
    if (typeof v === 'boolean') return mix(v ? 't' : 'f');
    if (Array.isArray(v)) {
      mix('[');
      v.forEach(walk);
      return mix(']');
    }
    if (typeof v === 'object') {
      const o = v as Record<string, unknown>;
      for (const k of Object.keys(o).sort()) {
        mix(k);
        walk(o[k]);
      }
    }
  };
  walk(value);
  return h;
}
