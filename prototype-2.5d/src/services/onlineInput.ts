/**
 * Comandos do convidado no online: teclado (mesmo mapa do 1P), controle e toque viram "segurando"
 * (direções/defesa) e "apertou" (golpes) enviados ao anfitrião, que os aplica no 2P.
 */
import type { PressAction } from '../engine/GameEngine';
import type { Player1KeyBindings } from '../data/settings';
import { platform } from '../platform/platform';
import { PadReader, connectedPads } from '../input/gamepad';

export interface GuestInputSink {
  holds: (set: string[]) => void;
  press: (action: PressAction) => void;
}

export class GuestInput {
  private keys = new Set<string>();
  private pad = new Set<string>();
  private touch = new Set<string>();
  private padReader = new PadReader();
  private lastSent = '';
  private raf = 0;
  private disposed = false;

  constructor(
    private bindings: Player1KeyBindings,
    private gamepadEnabled: boolean,
    private sink: GuestInputSink
  ) {
    window.addEventListener('keydown', this.onDown);
    window.addEventListener('keyup', this.onUp);
    window.addEventListener('blur', this.onBlur);
    this.raf = requestAnimationFrame(this.poll);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onDown);
    window.removeEventListener('keyup', this.onUp);
    window.removeEventListener('blur', this.onBlur);
    this.keys.clear();
    this.pad.clear();
    this.touch.clear();
    this.sync(true);
  }

  setTouchHold(action: string, down: boolean) {
    if (down) this.touch.add(action);
    else this.touch.delete(action);
    this.sync();
  }

  touchPress(action: PressAction) {
    this.sync();
    this.sink.press(action);
  }

  private holdOf(code: string): string | null {
    const kb = this.bindings;
    if (code === kb.left || code === 'ArrowLeft') return 'left';
    if (code === kb.right || code === 'ArrowRight') return 'right';
    if (code === kb.up || code === 'ArrowUp' || code === 'Space') return 'up';
    if (code === kb.down || code === 'ArrowDown') return 'down';
    if (code === kb.guard || code === 'KeyH') return 'guard';
    return null;
  }

  private pressOf(code: string): PressAction | null {
    const kb = this.bindings;
    if (code === kb.up || code === 'ArrowUp' || code === 'Space') return 'jump';
    if (code === kb.light || code === 'KeyF' || code === 'Enter') return 'light';
    if (code === kb.heavy || code === 'KeyG') return 'heavy';
    if (code === kb.special || code === 'KeyT') return 'special';
    if (code === (kb.taunt || 'KeyY')) return 'taunt';
    if (code === (kb.grab || 'Semicolon') || code === 'Backslash') return 'grab';
    return null;
  }

  private onDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    const first = !this.keys.has(e.code);
    this.keys.add(e.code);
    this.sync();
    if (first) {
      const p = this.pressOf(e.code);
      if (p) this.sink.press(p);
    }
  };

  private onUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    this.sync();
  };

  private onBlur = () => {
    this.keys.clear();
    this.sync();
  };

  private poll = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.poll);
    const frame = this.padReader.read(this.gamepadEnabled ? connectedPads()[0] : undefined);
    if (frame.active) platform.noteGamepad();
    this.pad = new Set([...frame.holds].filter((h) => h !== 'assist'));
    for (const p of frame.pressed) {
      if (p === 'pause' || p === 'reset') continue;
      this.sync();
      this.sink.press(p);
    }
    this.sync();
  };

  /** manda o conjunto "segurando" só quando muda */
  private sync(force = false) {
    const set = new Set<string>();
    for (const code of this.keys) {
      const h = this.holdOf(code);
      if (h) set.add(h);
    }
    this.pad.forEach((a) => set.add(a));
    this.touch.forEach((a) => set.add(a));
    const list = [...set].sort();
    const key = list.join(',');
    if (!force && key === this.lastSent) return;
    this.lastSent = key;
    this.sink.holds(list);
  }
}
