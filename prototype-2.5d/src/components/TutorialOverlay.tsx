/**
 * Tutorial guiado (no modo Treino, Carlos contra o boneco da Vó): uma lição por vez, com os ícones
 * da entrada em uso, conferida pelo que o motor marca como feito (TrainingSnapshot.done).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { buttonGlyph, type GlyphPlatform } from '../data/commands';
import { LESSONS } from '../data/progression';
import type { Player1KeyBindings } from '../data/settings';
import { formatKeyCode } from '../data/settings';
import type { TrainingOptions, TrainingSnapshot } from '../engine/GameEngine';
import { soundEngine } from '../engine/audio';
import { useInputFamily } from './InputHints';

function fill(text: string, plat: GlyphPlatform, kb: Player1KeyBindings): string {
  const pad = plat === 'xbox' || plat === 'playstation';
  const touch = plat === 'touch';
  const map: Record<string, string> = {
    light: buttonGlyph('light', plat, kb),
    heavy: buttonGlyph('heavy', plat, kb),
    special: buttonGlyph('special', plat, kb),
    grab: buttonGlyph('grab', plat, kb),
    guard: buttonGlyph('guard', plat, kb),
    jump: buttonGlyph('jump', plat, kb),
    down: pad ? '↓' : touch ? '↓ no analógico' : formatKeyCode(kb.down),
    fwd: pad ? '→' : touch ? '→ no analógico' : formatKeyCode(kb.right),
    back: pad ? '←' : touch ? '← no analógico' : formatKeyCode(kb.left),
  };
  return text.replace(/\{(\w+)\}/g, (_, k: string) => `[${map[k] ?? k}]`);
}

export function TutorialOverlay({
  training,
  keyBindings,
  onOptions,
  onReset,
  onFinish,
  onExit,
}: {
  training: TrainingSnapshot;
  keyBindings: Player1KeyBindings;
  onOptions: (o: Partial<TrainingOptions>) => void;
  onReset: (clearStats?: boolean) => void;
  onFinish: () => void;
  onExit: () => void;
}) {
  const family = useInputFamily();
  const plat: GlyphPlatform = family === 'xbox' || family === 'playstation' ? family : family === 'touch' ? 'touch' : 'keyboard';
  const [step, setStep] = useState(0);
  const [cleared, setCleared] = useState(false);
  const lesson = LESSONS[step];
  const done = useMemo(() => new Set(training.done), [training.done]);

  // começa do zero: sem marcas de antes
  useEffect(() => {
    onReset(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // locutor explica cada lição (a primeira vem com as boas-vindas)
  useEffect(() => {
    if (!lesson) return;
    const say = () => soundEngine.playNarration(`/assets/voice/tutorial/${lesson.id}.mp3`);
    if (step === 0) soundEngine.playNarration('/assets/voice/tutorial/intro.mp3', say);
    else say();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  useEffect(() => () => soundEngine.stopNarration(), []);

  // boneco de cada lição (parado; atacando no contra-ataque)
  useEffect(() => {
    if (!lesson) return;
    onOptions({ dummy: lesson.dummy ?? 'stand', infiniteMeter: true, refill: true, showData: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // lição feita: marca e, depois de um instante, passa para a próxima
  useEffect(() => {
    if (!lesson || cleared || !done.has(lesson.done)) return;
    setCleared(true);
    soundEngine.playUi('confirm');
  }, [done, lesson, cleared]);
  useEffect(() => {
    if (!cleared) return;
    const t = window.setTimeout(() => {
      setCleared(false);
      if (step + 1 >= LESSONS.length) onFinish();
      else setStep(step + 1);
    }, 1300);
    return () => window.clearTimeout(t);
  }, [cleared, step, onFinish]);

  if (!lesson) return null;
  const text = fill(lesson.text, plat, keyBindings);
  return (
    <div
      className="pointer-events-auto fixed left-1/2 top-[86px] z-30 w-[min(560px,94vw)] -translate-x-1/2 border-2 border-amber-400/70 bg-[#100d18]/95 p-4 shadow-2xl"
      role="region"
      aria-label="Tutorial"
      data-testid="tutorial"
      data-lesson={lesson.id}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
          Tutorial · {step + 1}/{LESSONS.length}
        </div>
        <div className="flex gap-1" aria-hidden>
          {LESSONS.map((l, i) => (
            <span key={l.id} className={`h-1.5 w-4 ${i < step || (i === step && cleared) ? 'bg-amber-400' : i === step ? 'bg-amber-200/60' : 'bg-white/15'}`} />
          ))}
        </div>
      </div>
      <h2 className="mt-1 font-display text-3xl font-extrabold text-white">
        {cleared ? '✓ Muito bem!' : lesson.title}
      </h2>
      <p className="mt-1 text-base text-stone-100">
        {text.split(/(\[[^\]]+\])/).map((part, i) =>
          part.startsWith('[') ? (
            <kbd key={i} className="ff-glyph mx-0.5" data-pad={plat === 'xbox' || plat === 'playstation' ? plat : undefined} data-btn={part.slice(1, -1)}>
              {part.slice(1, -1)}
            </kbd>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => (step + 1 >= LESSONS.length ? onFinish() : setStep(step + 1))}
          className="min-h-[36px] border border-white/15 bg-[#1a1526] px-3 text-xs font-semibold text-stone-200"
        >
          {lesson.optional ? 'Pular esta lição' : 'Pular'}
        </button>
        <button type="button" onClick={onExit} className="min-h-[36px] border border-white/10 px-3 text-xs text-stone-400">
          Sair do tutorial
        </button>
      </div>
    </div>
  );
}

export function TutorialDone({ onArcade, onTraining, onMenu }: { onArcade: () => void; onTraining: () => void; onMenu: () => void }) {
  useEffect(() => {
    soundEngine.playNarration('/assets/voice/tutorial/done.mp3');
    return () => soundEngine.stopNarration();
  }, []);
  return (
    <div data-ff-layer="3" className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4" data-testid="tutorial-done">
      <div className="w-full max-w-md border-2 border-amber-400/60 bg-[#100d18] p-6 text-center">
        <div className="text-5xl" aria-hidden>
          🎓
        </div>
        <h2 className="mt-2 font-display text-4xl font-extrabold text-amber-300">Tutorial concluído!</h2>
        <p className="mt-2 text-sm text-stone-300">Agora é com você. Os desafios de combo de cada lutador ficam no Treino.</p>
        <div className="mt-5 grid gap-2.5">
          <button type="button" data-ff-autofocus onClick={onArcade} className="min-h-[44px] bg-amber-400 font-bold text-stone-950">
            Jogar o Arcade
          </button>
          <button type="button" onClick={onTraining} className="min-h-[42px] border border-white/15 bg-[#1a1526] text-sm font-semibold">
            Treino livre e desafios
          </button>
          <button type="button" data-ff-back onClick={onMenu} className="min-h-[42px] border border-white/10 text-sm text-stone-300">
            Menu principal
          </button>
        </div>
      </div>
    </div>
  );
}
