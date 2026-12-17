import React, { useEffect, useRef, useState } from 'react';

type PressAction = 'light' | 'heavy' | 'special' | 'subSpecial' | 'jump' | 'taunt' | 'grab';

interface TouchControlsProps {
  meter: number;
  specialCost: number;
  /** Fúria da Família disponível: o Especial brilha em vermelho */
  furia?: boolean;
  scale: number;
  opacity: number;
  lefty: boolean;
  onHold: (action: string, active: boolean) => void;
  onPress: (action: PressAction) => void;
}

/** vibração curta (Android/Chrome); no iPhone o navegador ignora sem erro */
const buzz = (ms: number) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* sem suporte */
  }
};

// Limiar de entrada/saída (fração do raio): histerese evita tremer entre andar e parar.
const X_IN = 0.3;
const X_OUT = 0.18;
const DOWN_IN = 0.42;
const DOWN_OUT = 0.28;
const UP_IN = 0.5;
const UP_OUT = 0.3;

/**
 * Analógico virtual flutuante (padrão dos jogos de luta no celular): o polegar pode encostar em
 * qualquer ponto da metade do lado do analógico — a base vai até ele e o movimento conta a partir
 * dali. Mantém o contrato dos testes: role="group", rótulo "Analógico virtual…" e
 * data-active-actions com as direções ativas.
 */
function VirtualJoystick({ onHold, onPress, lefty }: { onHold: (action: string, active: boolean) => void; onPress: () => void; lefty: boolean }) {
  const activePointer = useRef<number | null>(null);
  const active = useRef<string[]>([]);
  const center = useRef({ x: 0, y: 0, r: 60 });
  const baseRef = useRef<HTMLDivElement | null>(null);
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const onHoldRef = useRef(onHold);
  onHoldRef.current = onHold;
  const [stick, setStick] = useState({ x: 0, y: 0 });
  const [floatAt, setFloatAt] = useState<{ left: number; top: number } | null>(null);
  const [actions, setActions] = useState('');

  useEffect(
    () => () => {
      active.current.filter((a) => a !== 'up').forEach((a) => onHoldRef.current(a, false));
    },
    []
  );

  const release = () => {
    active.current.filter((a) => a !== 'up').forEach((a) => onHoldRef.current(a, false));
    active.current = [];
    activePointer.current = null;
    setStick({ x: 0, y: 0 });
    setFloatAt(null);
    setActions('');
  };

  const update = (clientX: number, clientY: number) => {
    const { x: cx, y: cy, r } = center.current;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const len = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, r / len);
    const x = dx * k;
    const y = dy * k;
    setStick({ x, y });
    const fx = x / r;
    const fy = y / r;
    const was = (a: string) => active.current.includes(a);
    const next: string[] = [];
    if (was('left') ? fx < -X_OUT : fx < -X_IN) next.push('left');
    if (was('right') ? fx > X_OUT : fx > X_IN) next.push('right');
    if (was('up') ? fy < -UP_OUT : fy < -UP_IN) next.push('up');
    if (was('down') ? fy > DOWN_OUT : fy > DOWN_IN) next.push('down');
    active.current.filter((a) => !next.includes(a) && a !== 'up').forEach((a) => onHoldRef.current(a, false));
    next
      .filter((a) => !active.current.includes(a))
      .forEach((a) => {
        if (a === 'up') {
          buzz(6);
          onPress();
        } else onHoldRef.current(a, true);
      });
    active.current = next;
    setActions(next.join(','));
  };

  return (
    <div
      ref={zoneRef}
      className={`ff-touch-zone ${lefty ? 'is-lefty' : ''}`}
      onPointerDown={(event) => {
        event.preventDefault();
        if (activePointer.current !== null) return;
        const base = baseRef.current;
        const zone = zoneRef.current;
        if (!base || !zone) return;
        activePointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        const b = base.getBoundingClientRect();
        const z = zone.getBoundingClientRect();
        const r = b.width / 2 - 14;
        const onBase = Math.hypot(event.clientX - (b.left + b.width / 2), event.clientY - (b.top + b.height / 2)) <= b.width / 2;
        if (onBase) {
          // encostou no próprio analógico: conta a partir do centro dele (como um analógico fixo)
          center.current = { x: b.left + b.width / 2, y: b.top + b.height / 2, r };
        } else {
          // flutuante: a base vai até o polegar (sem sair da zona)
          const half = b.width / 2;
          const cx = Math.max(z.left + half, Math.min(z.right - half, event.clientX));
          const cy = Math.max(z.top + half, Math.min(z.bottom - half, event.clientY));
          center.current = { x: cx, y: cy, r };
          setFloatAt({ left: cx - z.left - half, top: cy - z.top - half });
        }
        update(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (activePointer.current === event.pointerId) update(event.clientX, event.clientY);
      }}
      onPointerUp={(event) => {
        if (activePointer.current === event.pointerId) release();
      }}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div
        ref={baseRef}
        role="group"
        aria-label="Analógico virtual: mover, pular e agachar"
        data-active-actions={actions}
        className={`ff-virtual-joystick ff-touch-stick ${floatAt ? 'is-floating' : ''} ${actions ? 'is-active' : ''}`}
        style={floatAt ? { left: floatAt.left, top: floatAt.top, bottom: 'auto', right: 'auto' } : undefined}
      >
        <span className="ff-stick-label" style={{ top: 6 }}>PULAR</span>
        <span className="ff-stick-label" style={{ bottom: 6 }}>AGACHAR</span>
        <span className="ff-stick-label" style={{ left: 9 }}>◀</span>
        <span className="ff-stick-label" style={{ right: 9 }}>▶</span>
        <span aria-hidden="true" className="ff-stick-knob" style={{ transform: `translate(${stick.x}px, ${stick.y}px)` }} />
      </div>
    </div>
  );
}

interface ButtonSpec {
  act: PressAction | 'guard';
  label: string;
  aria: string;
  area: string;
  tone: string;
  needsMeter?: boolean;
}

// Arco de 6 botões como nos jogos de luta de celular (SF4 CE / SF Duel): ataques perto do polegar,
// Especial no topo com a barra em volta; Sub-especial e Provocar como atalhos pequenos em cima.
const BUTTONS: ButtonSpec[] = [
  { act: 'grab', label: 'Agarrar', aria: 'Agarrar', area: 'grab', tone: 'ff-tone-teal' },
  { act: 'guard', label: 'Defesa', aria: 'Defesa', area: 'guard', tone: 'ff-tone-green' },
  { act: 'special', label: 'Especial', aria: 'Especial', area: 'special', tone: 'ff-tone-gold', needsMeter: true },
  { act: 'jump', label: 'Pulo', aria: 'Pulo', area: 'jump', tone: 'ff-tone-violet' },
  { act: 'heavy', label: 'Forte', aria: 'Forte', area: 'heavy', tone: 'ff-tone-orange' },
  { act: 'light', label: 'Leve', aria: 'Leve', area: 'light', tone: 'ff-tone-sky' },
  { act: 'subSpecial', label: '↓+ESP', aria: 'Sub-especial (baixo + especial)', area: 'auto', tone: 'ff-tone-rose', needsMeter: true },
  { act: 'taunt', label: 'Provocar', aria: 'Provocar', area: 'auto', tone: 'ff-tone-taunt' },
];

/**
 * Controles de toque do celular/tablet. Cada dedo é acompanhado pelo pointerId:
 * dá para andar com um polegar e atacar/defender com o outro, segurar Defesa e
 * apertar outro botão, e deslizar o dedo de um botão para o vizinho (estilo arcade).
 */
export function TouchControls({ meter, specialCost, furia = false, scale, opacity, lefty, onHold, onPress }: TouchControlsProps) {
  const pointers = useRef(new Map<number, HTMLButtonElement>());
  const [down, setDown] = useState<Set<string>>(new Set());
  const onHoldRef = useRef(onHold);
  onHoldRef.current = onHold;

  // soltar tudo ao desmontar (fim da luta, pausa, troca de orientação)
  useEffect(() => () => onHoldRef.current('guard', false), []);

  const syncDown = () => setDown(new Set([...pointers.current.values()].map((b) => b.dataset.act || '')));

  const press = (button: HTMLButtonElement) => {
    const act = button.dataset.act as ButtonSpec['act'];
    if (button.getAttribute('aria-disabled') === 'true') {
      buzz(3);
      return;
    }
    buzz(act === 'special' || act === 'subSpecial' ? 18 : 8);
    if (act === 'guard') onHold('guard', true);
    else onPress(act);
  };
  const release = (button: HTMLButtonElement) => {
    if (button.dataset.act === 'guard' && ![...pointers.current.values()].some((b) => b.dataset.act === 'guard')) {
      onHold('guard', false);
    }
  };
  const buttonAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y);
    return (el?.closest?.('.ff-touch-actions button[data-act]') as HTMLButtonElement | null) ?? null;
  };

  return (
    <div
      className={`ff-touch-controls ${lefty ? 'is-lefty' : ''}`}
      style={{ '--touch-scale': scale, '--touch-opacity': opacity } as React.CSSProperties}
    >
      <div className="ff-touch-panel" aria-hidden="true" />
      <VirtualJoystick onHold={onHold} onPress={() => onPress('jump')} lefty={lefty} />
      <div
        className="ff-touch-actions"
        onPointerDown={(event) => {
          const button = buttonAt(event.clientX, event.clientY);
          if (!button) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, button);
          press(button);
          syncDown();
        }}
        onPointerMove={(event) => {
          const current = pointers.current.get(event.pointerId);
          if (!current) return;
          const next = buttonAt(event.clientX, event.clientY);
          if (next && next !== current) {
            pointers.current.set(event.pointerId, next);
            release(current);
            press(next);
            syncDown();
          }
        }}
        onPointerUp={(event) => {
          const button = pointers.current.get(event.pointerId);
          if (!button) return;
          pointers.current.delete(event.pointerId);
          release(button);
          syncDown();
        }}
        onPointerCancel={(event) => {
          const button = pointers.current.get(event.pointerId);
          pointers.current.delete(event.pointerId);
          if (button) release(button);
          syncDown();
        }}
        onContextMenu={(event) => event.preventDefault()}
      >
        {BUTTONS.map((b) => {
          const cost = b.act === 'special' ? specialCost : 50;
          const locked = Boolean(b.needsMeter && meter < cost);
          return (
            <button
              key={b.act}
              type="button"
              data-act={b.act}
              aria-label={b.aria}
              aria-disabled={locked}
              title={locked ? `Requer ${cost}% de energia` : undefined}
              className={`ff-touch-btn ${b.tone} ${down.has(b.act) ? 'is-down' : ''} ${locked ? 'is-locked' : ''} ${b.act === 'special' && meter >= 100 ? 'is-ready' : ''} ${b.act === 'special' && furia ? 'is-furia' : ''}`}
              style={{ gridArea: b.area === 'auto' ? undefined : b.area, ...(b.act === 'special' ? { '--meter': `${(Math.min(300, meter) / 300) * 100}%` } : {}) } as React.CSSProperties}
            >
              {b.label}
              {/* nível da barra no botão (1 a 3): com joystick para trás = Super 2, para frente = Supremo */}
              {b.act === 'special' && meter >= 100 && <span className="ff-touch-level" aria-hidden="true">{Math.min(3, Math.floor(meter / 100))}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
