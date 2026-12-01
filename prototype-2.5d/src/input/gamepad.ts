/**
 * Controle (Gamepad API, "standard mapping") — leitura única usada pela luta local, pelo 2P no
 * versus e pelo convidado do online. Mapa no padrão dos jogos de luta atuais (SF6 Moderno / 2XKO):
 *
 *   A/✕ Leve · X/□ Forte · Y/△ Especial · B/○ Pulo
 *   LB/L1 Agarrão · RB/R1 Defesa · LT/L2 Sub-especial · RT/R2 Assistência (combo automático)
 *   View/Share Provocar · Start/Options Pausar · L3 reinicia o treino
 *   Analógico esquerdo ou direcional: andar, pular (cima) e agachar (baixo)
 *
 * Zona morta radial com histerese: o analógico só "entra" numa direção depois de passar do limiar
 * de entrada e só "sai" abaixo do limiar de saída — o personagem não treme entre andar e parar.
 */
export type PadHold = 'left' | 'right' | 'up' | 'down' | 'guard' | 'assist';
export type PadPress = 'jump' | 'light' | 'heavy' | 'special' | 'subSpecial' | 'grab' | 'taunt' | 'pause' | 'reset';

export const PAD = {
  A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, START: 9, L3: 10, R3: 11,
  UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15,
} as const;

const ENTER = 0.5;
const EXIT = 0.3;
const JUMP_ENTER = 0.62;

export interface PadFrame {
  holds: Set<PadHold>;
  /** botões que acabaram de ser apertados neste quadro (borda de subida) */
  pressed: PadPress[];
  /** algum comando foi usado (para trocar os ícones para os do controle) */
  active: boolean;
}

/** Estado por controle: histerese do analógico e bordas dos botões. */
export class PadReader {
  private prev: Partial<Record<PadPress, boolean>> = {};
  private stick = { left: false, right: false, up: false, down: false };

  reset() {
    this.prev = {};
    this.stick = { left: false, right: false, up: false, down: false };
  }

  read(gp: Gamepad | null | undefined): PadFrame {
    const holds = new Set<PadHold>();
    const pressed: PadPress[] = [];
    if (!gp || !gp.connected) {
      this.reset();
      return { holds, pressed, active: false };
    }
    const btn = (i: number) => Boolean(gp.buttons?.[i]?.pressed);
    const ax = gp.axes?.[0] ?? 0;
    const ay = gp.axes?.[1] ?? 0;
    const mag = Math.hypot(ax, ay);
    // direção pela zona morta radial + histerese por eixo
    const nx = mag > 1e-3 ? ax / Math.max(1, mag) : 0;
    const ny = mag > 1e-3 ? ay / Math.max(1, mag) : 0;
    const s = this.stick;
    s.left = s.left ? nx < -EXIT : nx < -ENTER;
    s.right = s.right ? nx > EXIT : nx > ENTER;
    s.down = s.down ? ny > EXIT : ny > ENTER;
    s.up = s.up ? ny < -EXIT : ny < -JUMP_ENTER;
    if (s.left || btn(PAD.LEFT)) holds.add('left');
    if (s.right || btn(PAD.RIGHT)) holds.add('right');
    if (s.down || btn(PAD.DOWN)) holds.add('down');
    if (s.up || btn(PAD.UP)) holds.add('up');
    if (btn(PAD.RB)) holds.add('guard');
    if (btn(PAD.RT)) holds.add('assist');

    const edge = (name: PadPress, down: boolean) => {
      if (down && !this.prev[name]) pressed.push(name);
      this.prev[name] = down;
    };
    edge('jump', btn(PAD.B) || holds.has('up'));
    edge('light', btn(PAD.A));
    edge('heavy', btn(PAD.X));
    edge('special', btn(PAD.Y));
    edge('subSpecial', btn(PAD.LT));
    edge('grab', btn(PAD.LB));
    edge('taunt', btn(PAD.VIEW));
    edge('pause', btn(PAD.START));
    edge('reset', btn(PAD.L3));
    const active = mag > 0.5 || (gp.buttons?.some((b) => b.pressed) ?? false);
    return { holds, pressed, active };
  }
}

/** Controles conectados, na ordem (1º = jogador 1, 2º = jogador 2 no versus). */
export function connectedPads(): Gamepad[] {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
  return Array.from(navigator.getGamepads()).filter((g): g is Gamepad => Boolean(g && g.connected));
}
