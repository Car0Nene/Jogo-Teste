import React, { useState } from 'react';
import { RotateCcw, Settings2, X } from 'lucide-react';
import type { FighterId } from '../data/fighters';
import type { Player1KeyBindings } from '../data/settings';
import { buttonGlyph } from '../data/commands';
import type { PressAction, TrainingDummy, TrainingOptions, TrainingSnapshot } from '../engine/GameEngine';
import { MoveList, useGlyphPlatform } from './MoveList';
import { STEP_INPUT, TRIALS, trialKey, type ChainId } from '../data/trials';
import { useSave } from '../services/save';

/** Passos do desafio com os ícones da entrada atual (ex.: J › J › K, A › A › X). */
function TrialSteps({ seq, glyph }: { seq: ChainId[]; glyph: (b: PressAction) => string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {seq.map((id, i) => {
        const s = STEP_INPUT[id];
        const b = (s.button === 'special' && s.dir === 'down' ? 'subSpecial' : s.button) as PressAction;
        const label = s.dir === 'down' && b !== 'subSpecial' ? `↓+${glyph(b)}` : glyph(b);
        return (
          <React.Fragment key={i}>
            {i > 0 && <span className="text-stone-500">›</span>}
            <kbd className="ff-glyph">{label}</kbd>
          </React.Fragment>
        );
      })}
    </span>
  );
}

/** Próximo desafio de combo do lutador (canto da tela no Treino). */
function TrialsBlock({ fighterId, glyph, compact }: { fighterId: FighterId; glyph: (b: PressAction) => string; compact: boolean }) {
  const save = useSave();
  const list = TRIALS[fighterId] ?? [];
  const idx = list.findIndex((_, i) => !(trialKey(fighterId, i) in save.trials));
  const doneCount = list.filter((_, i) => trialKey(fighterId, i) in save.trials).length;
  if (!list.length) return null;
  return (
    <aside
      className="ff-trials pointer-events-none fixed z-20 bg-stone-950/85 border border-amber-400/40 rounded-lg px-3 py-2 text-xs text-stone-100"
      style={{ bottom: compact ? 150 : 96, left: '50%', transform: 'translateX(-50%)', maxWidth: 'min(520px, 92vw)' }}
      aria-label="Desafio de combo"
      data-testid="trial-block"
    >
      {idx === -1 ? (
        <div className="font-bold text-amber-300">🏅 Todos os {list.length} desafios concluídos com este lutador!</div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold uppercase tracking-wider text-amber-300">
              Desafio {idx + 1}/{list.length}: {list[idx].name}
            </span>
            <span className="text-stone-400">{doneCount} feitos</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <TrialSteps seq={list[idx].seq} glyph={glyph} />
            {!compact && <span className="text-stone-400">{list[idx].tip}</span>}
          </div>
        </>
      )}
    </aside>
  );
}

/** Lista de desafios do lutador (dentro das opções do treino). */
function TrialsList({ fighterId, glyph }: { fighterId: FighterId; glyph: (b: PressAction) => string }) {
  const save = useSave();
  const list = TRIALS[fighterId] ?? [];
  return (
    <section aria-label="Desafios de combo" data-testid="trials-list">
      <h3 className="text-xs uppercase tracking-wider font-bold text-amber-300 mb-1">Desafios de combo</h3>
      <ol className="space-y-1">
        {list.map((t, i) => {
          const done = trialKey(fighterId, i) in save.trials;
          return (
            <li key={i} className={`flex flex-wrap items-center gap-2 border px-2 py-1.5 text-xs ${done ? 'border-emerald-400/50 bg-emerald-400/10' : 'border-white/10'}`}>
              <span className="w-4">{done ? '✓' : `${i + 1}.`}</span>
              <span className="font-semibold text-white">{t.name}</span>
              <TrialSteps seq={t.seq} glyph={glyph} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const DUMMY_LABEL: Record<TrainingDummy, string> = {
  stand: 'Parado em pé',
  crouch: 'Agachado',
  jump: 'Pulando',
  guard: 'Defende tudo',
  guardAfterHit: 'Defende após o 1º golpe',
  cpu: 'Luta (CPU)',
};

const signed = (n: number) => (n >= 99 ? 'Derruba' : n > 0 ? `+${n}` : String(n));
const advClass = (n: number) => (n >= 0 ? 'text-emerald-300' : n >= -5 ? 'text-amber-300' : 'text-rose-300');

/**
 * Modo treino: dados do último golpe (frames, dano, vantagem), combo, histórico de entradas
 * e as opções do boneco. Tudo vem do motor pelo HUD; nada aqui altera o combate diretamente.
 */
export function TrainingPanel({
  t,
  fighterId,
  keyBindings,
  compact,
  onOptions,
  onReset,
  tutorial,
}: {
  t: TrainingSnapshot;
  fighterId: FighterId;
  keyBindings?: Player1KeyBindings;
  compact: boolean;
  onOptions: (o: Partial<TrainingOptions>) => void;
  onReset: (clearStats?: boolean) => void;
  tutorial?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [platformId] = useGlyphPlatform();
  // degraus da Escala de Poder aparecem com o botão que o jogador apertou
  const POWER_BTN: Partial<Record<PressAction, 'special' | 'heavy' | 'taunt'>> = {
    super2: 'special', supremo: 'special', furia: 'special', familyMode: 'taunt', rush: 'heavy', projectile: 'heavy', antiAir: 'heavy',
  };
  const glyph = (raw: PressAction) => {
    const b = POWER_BTN[raw] ?? raw;
    return b === 'dash' ? '→→' : b === 'backdash' ? '←←' : b === 'subSpecial' ? `↓+${buttonGlyph('special', platformId, keyBindings)}` : buttonGlyph(b as Exclude<PressAction, keyof typeof POWER_BTN>, platformId, keyBindings);
  };
  const o = t.options;

  return (
    <>
      <div className="ff-training-tools pointer-events-auto fixed z-30 flex gap-1.5" style={{ top: compact ? 72 : 118, right: 12 }}>
        <button
          type="button"
          onClick={() => onReset()}
          className="h-8 px-2.5 rounded-md bg-stone-950/85 border border-white/15 hover:border-amber-300/60 text-stone-100 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          aria-label="Reiniciar posição (R)"
        >
          <RotateCcw className="w-3.5 h-3.5" /> {compact ? '' : 'Posição'}
        </button>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="h-8 px-2.5 rounded-md bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
          aria-label="Opções do treino"
        >
          <Settings2 className="w-3.5 h-3.5" /> Treino
        </button>
      </div>

      {!tutorial && <TrialsBlock fighterId={fighterId} glyph={glyph} compact={compact} />}
      {o.showData && !tutorial && (
        <aside
          className="ff-training-data pointer-events-none fixed z-20 bg-stone-950/80 border border-white/10 rounded-lg p-2 text-xs text-stone-200 font-mono"
          style={{ top: compact ? 72 : 118, left: 12, width: compact ? 150 : 190 }}
          aria-label="Dados do treino"
        >
          <div className="text-amber-300 font-bold font-sans text-xs uppercase tracking-wider">Último golpe</div>
          {t.lastMove ? (
            <>
              <div className="font-sans text-white font-semibold truncate">{t.lastMove.name}</div>
              <div>Início {t.lastMove.startup}f · Ativo {t.lastMove.active}f</div>
              <div>Recup. {t.lastMove.recovery}f · Dano {t.lastMove.damage}</div>
              <div>
                Na defesa <b className={advClass(t.lastMove.onBlock)}>{signed(t.lastMove.onBlock)}</b> · No acerto{' '}
                <b className={advClass(t.lastMove.onHit)}>{signed(t.lastMove.onHit)}</b>
              </div>
              <FrameMeter startup={t.lastMove.startup} active={t.lastMove.active} recovery={t.lastMove.recovery} />
            </>
          ) : (
            <div className="text-stone-500">—</div>
          )}
          {t.lastResult && (
            <div className="mt-0.5">
              {t.lastResult.kind === 'hit' ? 'Acertou' : 'Defendido'}{' '}
              <b className={advClass(t.lastResult.advantage)}>{signed(t.lastResult.advantage)}</b>
            </div>
          )}
          <div className="mt-1.5 text-amber-300 font-bold font-sans text-xs uppercase tracking-wider">Combo</div>
          <div>
            {t.combo.hits} hits · {t.combo.damage} dano
          </div>
          <div className="text-stone-400">
            Recorde {t.best.hits} hits · {t.best.damage}
          </div>
          {compact && t.inputs.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-x-1.5 text-stone-300" data-testid="training-inputs">
              {t.inputs.slice(0, 6).map((i, n) => (
                <span key={i.id} className={n === 0 ? 'text-white' : undefined}>
                  {i.dir}
                  {glyph(i.button)}
                </span>
              ))}
            </div>
          )}
          {!compact && (
            <>
              <div className="mt-1.5 text-amber-300 font-bold font-sans text-xs uppercase tracking-wider">Entradas</div>
              <ol className="space-y-px" data-testid="training-inputs">
                {t.inputs.slice(0, 8).map((i, n) => (
                  <li key={i.id} className={n === 0 ? 'text-white' : 'text-stone-400'}>
                    <span className="inline-block w-4 text-center">{i.dir}</span> {glyph(i.button)}
                  </li>
                ))}
              </ol>
            </>
          )}
        </aside>
      )}

      {open && (
        <div data-ff-layer="2" className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-3 pointer-events-auto" role="dialog" aria-label="Opções do treino">
          <div className="bg-[#100d18] border-2 border-amber-400/50 p-4 w-full max-w-2xl ff-chamfer max-h-[94vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-2xl text-white">Treino</h2>
              <button type="button" data-ff-back onClick={() => setOpen(false)} className="w-9 h-9 flex items-center justify-center text-stone-300 hover:text-white cursor-pointer" aria-label="Fechar">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid sm:grid-cols-[220px_1fr] gap-4 mt-2">
              <div className="space-y-3 text-sm text-stone-200">
                <fieldset>
                  <legend className="text-xs uppercase tracking-wider font-bold text-amber-300 mb-1">Boneco</legend>
                  <div className="grid gap-1">
                    {(Object.keys(DUMMY_LABEL) as TrainingDummy[]).map((d) => (
                      <label key={d} className={`flex items-center gap-2 px-2 py-1.5 rounded border cursor-pointer ${o.dummy === d ? 'border-amber-300/70 bg-amber-400/10' : 'border-white/10'}`}>
                        <input type="radio" name="ff-dummy" checked={o.dummy === d} onChange={() => onOptions({ dummy: d })} />
                        {DUMMY_LABEL[d]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="space-y-1">
                  <legend className="text-xs uppercase tracking-wider font-bold text-amber-300 mb-1">Opções</legend>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={o.refill} onChange={(e) => onOptions({ refill: e.target.checked })} /> Recarregar vida após o combo
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={o.infiniteMeter} onChange={(e) => onOptions({ infiniteMeter: e.target.checked })} /> Barra de especial infinita
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={o.showData} onChange={(e) => onOptions({ showData: e.target.checked })} /> Mostrar dados e entradas
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={Boolean(o.showBoxes)} onChange={(e) => onOptions({ showBoxes: e.target.checked })} /> Mostrar caixas de acerto (hitbox/hurtbox)
                  </label>
                </fieldset>
                <div className="grid gap-1.5">
                  <button type="button" onClick={() => { onReset(); setOpen(false); }} className="py-2 bg-[#1a1526] hover:bg-[#251e36] border border-white/10 text-stone-100 font-semibold text-sm cursor-pointer">
                    Reiniciar posição (R / L3)
                  </button>
                  <button type="button" onClick={() => onReset(true)} className="py-2 bg-[#14101d] hover:bg-[#20192e] border border-white/10 text-stone-300 text-xs font-semibold cursor-pointer">
                    Zerar desafios e recordes
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                <TrialsList fighterId={fighterId} glyph={glyph} />
                <MoveList fighterId={fighterId} keyBindings={keyBindings} done={t.done} compact />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Medidor de quadros (como nos jogos de luta de torneio): cada quadro um tracinho — verde = início
 * (o golpe ainda não pega), vermelho = ativo (pega), azul = recuperação (aberto para o troco).
 */
function FrameMeter({ startup, active, recovery }: { startup: number; active: number; recovery: number }) {
  const total = Math.max(1, startup + active + recovery);
  const cells: string[] = [];
  for (let i = 0; i < Math.min(total, 60); i++) cells.push(i < startup ? 's' : i < startup + active ? 'a' : 'r');
  return (
    <div className="ff-frame-meter mt-1" data-testid="frame-meter" aria-label={`Início ${startup}, ativo ${active}, recuperação ${recovery} quadros`}>
      {cells.map((c, i) => (
        <i key={i} className={`ff-fm-${c}`} />
      ))}
    </div>
  );
}
