/**
 * Dicas de botões no rodapé das telas, com o ícone da entrada em uso:
 * teclado (Enter / Esc / setas), Xbox (A / B / LB RB) ou PlayStation (✕ / ○ / L1 R1).
 * No toque não mostra nada (a tela já é tocável).
 */
import React from 'react';
import { detectPadFamily } from '../data/commands';
import { usePlatform } from '../platform/platform';

export type HintAction = 'nav' | 'confirm' | 'back' | 'tabs' | 'pause' | 'change';
export type InputFamily = 'keyboard' | 'xbox' | 'playstation' | 'touch';

const GLYPHS: Record<Exclude<InputFamily, 'touch'>, Record<HintAction, string[]>> = {
  keyboard: { nav: ['↑↓←→'], confirm: ['Enter'], back: ['Esc'], tabs: ['PgUp', 'PgDn'], pause: ['Esc'], change: ['←', '→'] },
  xbox: { nav: ['✚'], confirm: ['A'], back: ['B'], tabs: ['LB', 'RB'], pause: ['☰'], change: ['←', '→'] },
  playstation: { nav: ['✚'], confirm: ['✕'], back: ['○'], tabs: ['L1', 'R1'], pause: ['Options'], change: ['←', '→'] },
};

export function useInputFamily(): InputFamily {
  const pf = usePlatform();
  if (pf.inputMode === 'gamepad') return detectPadFamily();
  if (pf.inputMode === 'touch') return 'touch';
  return 'keyboard';
}

export function Glyph({ action, family }: { action: HintAction; family: Exclude<InputFamily, 'touch'> }) {
  return (
    <span className="inline-flex items-center gap-1">
      {GLYPHS[family][action].map((g) => (
        <kbd key={g} className="ff-glyph" data-pad={family === 'keyboard' ? undefined : family} data-btn={g}>
          {g}
        </kbd>
      ))}
    </span>
  );
}

export function InputHints({ items, className = '' }: { items: [HintAction, string][]; className?: string }) {
  const family = useInputFamily();
  if (family === 'touch') return null;
  return (
    <div className={`ff-input-hints flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-300 ${className}`} data-testid="input-hints" data-family={family}>
      {items.map(([action, label]) => (
        <span key={action + label} className="inline-flex items-center gap-1.5">
          <Glyph action={action} family={family} />
          <span>{label}</span>
        </span>
      ))}
    </div>
  );
}
