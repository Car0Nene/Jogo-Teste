/**
 * Interface da progressão: aviso de conquista, galeria de conquistas, finais do Arcade, escada do
 * Arcade e tela de final. Os dados vêm de data/progression.ts e o estado do salvo (services/save.ts).
 */
import React, { useEffect, useRef, useState } from 'react';
import { ACHIEVEMENTS, ENDINGS, type Achievement } from '../data/progression';
import { FIGHTERS, FIGHTER_LIST, SECRET_FIGHTER_LIST, type FighterId } from '../data/fighters';
import { TRIALS, trialKey, trialCount } from '../data/trials';
import { onAchievement, onTrialComplete, playableFighters, SECRET_UNLOCK_ACHIEVEMENT } from '../services/progression';
import { useSave } from '../services/save';
import { soundEngine } from '../engine/audio';
import { FighterPortrait } from './FighterBadgeSvg';
import { InputHints } from './InputHints';

// --------------------------------------------------------------------------------------------
// Aviso de conquista (canto da tela, fila)
// --------------------------------------------------------------------------------------------
interface Toast {
  key: number;
  icon: string;
  title: string;
  text: string;
}

export function AchievementToasts() {
  const [queue, setQueue] = useState<Toast[]>([]);
  const seq = useRef(0);
  useEffect(() => {
    const push = (t: Omit<Toast, 'key'>) => setQueue((q) => [...q, { ...t, key: ++seq.current }].slice(-4));
    const offA = onAchievement((a: Achievement) => {
      soundEngine.playUi('confirm');
      push({ icon: a.icon, title: 'Conquista liberada!', text: a.name });
    });
    const offT = onTrialComplete((fighter, i) => {
      soundEngine.playUi('select');
      push({ icon: '🎯', title: `Desafio concluído · ${FIGHTERS[fighter].name}`, text: TRIALS[fighter][i].name });
    });
    return () => {
      offA();
      offT();
    };
  }, []);
  useEffect(() => {
    if (!queue.length) return;
    const t = window.setTimeout(() => setQueue((q) => q.slice(1)), 3600);
    return () => window.clearTimeout(t);
  }, [queue]);
  const cur = queue[0];
  if (!cur) return null;
  return (
    <div
      key={cur.key}
      role="status"
      aria-live="polite"
      data-testid="achievement-toast"
      className="pointer-events-none fixed right-3 top-3 z-[80] flex max-w-xs items-center gap-3 border-2 border-amber-400/70 bg-[#100d18]/95 px-4 py-3 shadow-2xl animate-banner-pop"
    >
      <span className="text-3xl" aria-hidden>
        {cur.icon}
      </span>
      <div className="min-w-0">
        <div className="text-xs font-bold uppercase tracking-wider text-amber-300">{cur.title}</div>
        <div className="truncate font-display text-lg font-extrabold text-white">{cur.text}</div>
      </div>
    </div>
  );
}

// --------------------------------------------------------------------------------------------
// Lutadores secretos liberados (ao terminar o Modo História)
// --------------------------------------------------------------------------------------------
export function SecretFightersUnlocked() {
  const [open, setOpen] = useState(false);
  useEffect(
    () =>
      onAchievement((a: Achievement) => {
        if (a.id !== SECRET_UNLOCK_ACHIEVEMENT) return;
        setOpen(true);
        SECRET_FIGHTER_LIST.forEach((f, i) => soundEngine.playClip(f.id, 'cast_select', 900 + i * 1700, true));
      }),
    []
  );
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Novos lutadores liberados"
      data-testid="secret-unlock"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 p-4 animate-banner-pop"
    >
      <div className="w-full max-w-2xl border-2 border-pink-300/70 bg-[#140f1c]/95 p-5 text-center shadow-2xl">
        <div className="text-xs font-bold uppercase tracking-[0.3em] text-pink-300">Modo História concluído</div>
        <h2 className="mt-1 font-display text-3xl font-black italic text-white sm:text-4xl">NOVOS LUTADORES LIBERADOS!</h2>
        <div className="mt-4 flex flex-wrap justify-center gap-4">
          {SECRET_FIGHTER_LIST.map((f) => (
            <div key={f.id} className="w-40 border border-white/15 bg-black/40 p-2">
              <FighterPortrait id={f.id} size="lg" className="mx-auto" />
              <div className="mt-1 font-display text-xl font-extrabold text-white">{f.name}</div>
              <div className="text-xs text-pink-200">{f.roleTitle}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-stone-300">Os bebês da família já podem lutar em todos os modos. Cuidado com a birra!</p>
        <button
          type="button"
          data-ff-autofocus=""
          onClick={() => {
            soundEngine.playUi('confirm');
            setOpen(false);
          }}
          className="mt-4 bg-gradient-to-r from-pink-400 to-amber-400 px-6 py-2 font-display text-lg font-black text-black"
        >
          OBA!
        </button>
      </div>
    </div>
  );
}

// --------------------------------------------------------------------------------------------
// Galerias (Extras)
// --------------------------------------------------------------------------------------------
export function AchievementsGallery() {
  const save = useSave();
  const done = ACHIEVEMENTS.filter((a) => a.id in save.achievements).length;
  const trialsDone = Object.keys(save.trials).length;
  return (
    <div data-testid="achievements-gallery">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-3xl font-extrabold text-white">Conquistas</h2>
          <p className="text-sm text-stone-300">
            {done} de {ACHIEVEMENTS.length} liberadas · desafios de combo {trialsDone} de {trialCount()} · melhor combo {save.stats.bestCombo} golpes
          </p>
        </div>
        <p className="text-xs text-stone-400">
          {save.stats.fights} lutas · {save.stats.wins} vitórias · {save.stats.perfects} rounds perfeitos
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {ACHIEVEMENTS.map((a) => {
          const got = a.id in save.achievements;
          const hidden = a.secret && !got;
          return (
            <div
              key={a.id}
              tabIndex={0}
              data-ff-focus
              className={`flex items-center gap-3 border p-3 ${got ? 'border-amber-400/60 bg-amber-400/10' : 'border-white/10 bg-[#120e1b] opacity-70'}`}
            >
              <span className={`text-3xl ${got ? '' : 'grayscale'}`} aria-hidden>
                {hidden ? '❔' : a.icon}
              </span>
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold leading-tight text-white">{hidden ? '???' : a.name}</div>
                <div className="text-xs text-stone-300">{hidden ? 'Conquista secreta.' : a.desc}</div>
                {got && <div className="text-xs text-amber-300">Liberada em {new Date(save.achievements[a.id]).toLocaleDateString('pt-BR')}</div>}
              </div>
            </div>
          );
        })}
      </div>
      <h3 className="mt-6 font-display text-2xl font-extrabold text-white">Desafios por lutador</h3>
      <div className="mt-2 grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {FIGHTER_LIST.map((f) => {
          const list = TRIALS[f.id];
          const n = list.filter((_, i) => trialKey(f.id, i) in save.trials).length;
          return (
            <div key={f.id} className="flex items-center gap-2 border border-white/10 bg-[#120e1b] p-2">
              <FighterPortrait id={f.id} size="sm" />
              <div>
                <div className="text-sm font-bold text-white">{f.name}</div>
                <div className={`text-xs ${n === list.length ? 'text-amber-300' : 'text-stone-400'}`}>
                  {n}/{list.length} desafios
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EndingsGallery() {
  const save = useSave();
  const [open, setOpen] = useState<FighterId | null>(null);
  return (
    <div data-testid="endings-gallery">
      <h2 className="font-display text-3xl font-extrabold text-white">Finais do Arcade</h2>
      <p className="text-sm text-stone-300">Termine o Arcade com cada lutador para liberar o final dele.</p>
      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
        {playableFighters().map((f) => {
          const got = save.unlocks.includes(`final_${f.id}`);
          return (
            <button
              key={f.id}
              type="button"
              disabled={!got}
              onClick={() => setOpen(f.id)}
              className={`flex flex-col items-center gap-1 border p-2 ${got ? 'cursor-pointer border-amber-400/60 bg-amber-400/10' : 'border-white/10 bg-[#120e1b] opacity-60'}`}
              aria-label={got ? `Ver o final de ${f.name}` : `Final de ${f.name} bloqueado`}
            >
              <div className={got ? '' : 'grayscale brightness-50'}>
                <FighterPortrait id={f.id} size="md" />
              </div>
              <span className="text-xs font-bold text-white">{got ? f.name : '???'}</span>
            </button>
          );
        })}
      </div>
      {open && (
        <div className="mt-5 border-2 border-amber-400/50 bg-[#100d18] p-5">
          <EndingText fighter={open} />
          <button type="button" data-ff-back onClick={() => setOpen(null)} className="mt-4 min-h-[40px] border border-white/15 bg-[#1a1526] px-4 text-sm font-semibold">
            Fechar
          </button>
        </div>
      )}
    </div>
  );
}

function EndingText({ fighter }: { fighter: FighterId }) {
  const e = ENDINGS[fighter];
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      <FighterPortrait id={fighter} size="xl" />
      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-amber-300">Final de {FIGHTERS[fighter].name}</div>
        <h3 className="font-display text-3xl font-extrabold text-white">{e.title}</h3>
        <div className="mt-2 space-y-2 text-base text-stone-200">
          {e.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      </div>
    </div>
  );
}

// --------------------------------------------------------------------------------------------
// Arcade: escada entre as lutas e final
// --------------------------------------------------------------------------------------------
export function ArcadeLadderScreen({
  player,
  ladder,
  index,
  difficulty,
  onContinue,
  onQuit,
}: {
  player: FighterId;
  ladder: FighterId[];
  index: number;
  difficulty: string;
  onContinue: () => void;
  onQuit: () => void;
}) {
  useEffect(() => {
    const t = window.setTimeout(onContinue, 3500);
    return () => window.clearTimeout(t);
  }, [onContinue]);
  const opp = ladder[index];
  const boss = index === ladder.length - 1;
  return (
    <div data-ff-layer="2" className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-[#09070e]/95 p-6 animate-screen-in" data-testid="arcade-ladder">
      <div className="text-center">
        <div className="text-xs font-bold uppercase tracking-[0.25em] text-amber-300">
          Arcade · {difficulty === 'easy' ? 'Fácil' : difficulty === 'hard' ? 'Difícil' : 'Normal'}
        </div>
        <h2 className="font-display text-5xl font-extrabold text-white">
          {boss ? 'LUTA FINAL' : `LUTA ${index + 1} DE ${ladder.length}`}
        </h2>
        <p className="mt-1 text-stone-300">
          {FIGHTERS[player].name} contra {FIGHTERS[opp].name}
          {boss ? ' — a chefe da família!' : ''}
        </p>
      </div>
      <ol className="flex flex-wrap items-center justify-center gap-2" aria-label="Escada do Arcade">
        {ladder.map((id, i) => (
          <li
            key={`${id}-${i}`}
            className={`flex flex-col items-center gap-1 border-2 p-1.5 ${i === index ? 'border-amber-400 bg-amber-400/15' : i < index ? 'border-emerald-400/60 opacity-60' : 'border-white/15 opacity-80'}`}
          >
            <div className={i < index ? 'grayscale' : ''}>
              <FighterPortrait id={id} size="md" />
            </div>
            <span className="text-xs font-bold text-white">
              {i < index ? '✓ ' : ''}
              {FIGHTERS[id].name}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex gap-3">
        <button type="button" data-ff-autofocus onClick={onContinue} className="min-h-[46px] bg-amber-400 px-8 font-display text-xl font-extrabold text-stone-950">
          LUTAR!
        </button>
        <button type="button" data-ff-back onClick={onQuit} className="min-h-[46px] border border-white/15 bg-[#1a1526] px-5 text-sm font-semibold text-stone-200">
          Desistir
        </button>
      </div>
      <InputHints items={[['confirm', 'Lutar'], ['back', 'Desistir']]} />
    </div>
  );
}

export function ArcadeEndingScreen({ fighter, onDone }: { fighter: FighterId; onDone: () => void }) {
  const [shown, setShown] = useState(1);
  const total = ENDINGS[fighter].lines.length;
  const narrated = useRef(true);
  useEffect(() => {
    soundEngine.playVictory();
    return () => soundEngine.stopNarration();
  }, []);
  // narrador conta o final: título, depois cada linha; a linha aparece quando a fala começa
  // (sem som ou se a fala falhar, segue no tempo de leitura)
  useEffect(() => {
    let t = 0;
    const next = () => setShown((n) => Math.min(total, n + 1));
    if (narrated.current) {
      const idx = shown; // 0 = título; as linhas são 1..total
      const ok = soundEngine.playNarration(`/assets/voice/finais/${fighter}_${shown === 1 ? 0 : idx}.mp3`, () => {
        if (shown === 1) {
          soundEngine.playNarration(`/assets/voice/finais/${fighter}_1.mp3`, () => {
            t = window.setTimeout(next, 350);
          });
        } else t = window.setTimeout(next, 350);
      });
      if (!ok) narrated.current = false;
    }
    if (!narrated.current) {
      if (shown >= total) return;
      t = window.setTimeout(next, 2200);
    }
    const guard = shown < total ? window.setTimeout(next, 12000) : 0;
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(guard);
    };
  }, [shown, total, fighter]);
  const e = ENDINGS[fighter];
  return (
    <div data-ff-layer="3" className="fixed inset-0 z-40 flex items-center justify-center bg-[#09070e]/97 p-6 animate-screen-in" data-testid="arcade-ending">
      <div className="w-full max-w-3xl border-2 border-amber-400/60 bg-[#100d18] p-6 shadow-2xl">
        <div className="text-center text-xs font-bold uppercase tracking-[0.25em] text-amber-300">Arcade concluído!</div>
        <div className="mt-3 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <FighterPortrait id={fighter} size="xl" />
          <div>
            <h2 className="font-display text-4xl font-extrabold text-white">{e.title}</h2>
            <div className="mt-3 space-y-2 text-lg text-stone-100">
              {e.lines.slice(0, shown).map((l) => (
                <p key={l} className="animate-screen-in">
                  {l}
                </p>
              ))}
            </div>
            {shown >= total && <p className="mt-3 text-sm text-amber-200">Final liberado em Extras → Finais.</p>}
          </div>
        </div>
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            data-ff-autofocus
            data-ff-back
            onClick={() => (shown < total ? setShown(total) : onDone())}
            className="min-h-[46px] bg-amber-400 px-8 font-display text-xl font-extrabold text-stone-950"
          >
            {shown < total ? 'Ver tudo' : 'Voltar ao menu'}
          </button>
        </div>
      </div>
    </div>
  );
}
