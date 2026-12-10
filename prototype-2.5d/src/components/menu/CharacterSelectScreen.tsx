import { InputHints, useInputFamily } from '../InputHints';
import { useEffect, useState } from 'react';
import { assetUrl } from '../../assetUrl';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  RotateCw,
  Settings,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FIGHTERS, FIGHTER_LIST, SECRET_FIGHTER_LIST, isSecretFighter, FighterId } from '../../data/fighters';
import { secretFightersUnlocked } from '../../services/progression';
import { STAGE_LIST } from '../../data/stages';
import { SELECT_VARIANTS, castKey, hasClip, soundEngine } from '../../engine/audio';
import { CpuDifficulty, GameMode } from '../../engine/GameEngine';
import { AnimatedFighterCanvas, FighterPortrait } from '../FighterBadgeSvg';
import { batizadoLabel, isBatizado } from '../../data/igreja';

interface CharacterSelectScreenProps {
  gameMode: GameMode;
  onChangeGameMode: (mode: GameMode) => void;
  difficulty: CpuDifficulty;
  onChangeDifficulty: (d: CpuDifficulty) => void;
  p1Id: FighterId;
  p2Id: FighterId;
  onSelectP1: (id: FighterId) => void;
  onSelectP2: (id: FighterId) => void;
  showcaseOrbit: boolean;
  onToggleOrbit: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onBack: () => void;
  onProceedToStages: () => void;
  /** Arcade: só escolhe o 1P; os adversários vêm da escada */
  arcadeLadder?: boolean;
  onArcadeStart?: (player: FighterId) => void;
  onChangeArcade?: (on: boolean) => void;
}

/** Fala de seleção: a original de cada um (as gravações da família) tem prioridade. */
const VOICE_SELECT_CLIP: Record<FighterId, string> = {
  juraci: 'cozinha',
  carlos: 'pizzaAmor',
  pedro: 'fumaBebe',
  daniel: 'praia',
  franciely: 'cuidar',
  gabi: 'amor',
  paula: 'lunch',
  tainara: 'arroz',
  davi: 'videogame',
  vinicius: 'corte',
  alana: 'risada',
  mateus: 'risada',
  dada: 'simSenhora',
};
// cada escolha sorteia entre as falas de seleção do personagem, sem repetir a última
const lastSelectClip: Partial<Record<FighterId, string>> = {};
const selectClip = (id: FighterId) => {
  const all = [VOICE_SELECT_CLIP[id], castKey('select'), ...(SELECT_VARIANTS[id] ?? []).map((k) => `cast_${k}`)].filter((k) => hasClip(id, k));
  if (!all.length) return castKey('select');
  const pool = all.length > 1 ? all.filter((k) => k !== lastSelectClip[id]) : all;
  const key = pool[Math.floor(Math.random() * pool.length)];
  lastSelectClip[id] = key;
  return key;
};

export function CharacterSelectScreen({
  gameMode,
  onChangeGameMode,
  difficulty,
  onChangeDifficulty,
  p1Id,
  p2Id,
  onSelectP1,
  onSelectP2,
  showcaseOrbit,
  onToggleOrbit,
  muted,
  onToggleMute,
  onOpenSettings,
  onBack,
  onProceedToStages,
  arcadeLadder,
  onArcadeStart,
  onChangeArcade,
}: CharacterSelectScreenProps) {
  const [pickSlot, setPickSlot] = useState<'p1' | 'p2'>('p1');
  const inputFamily = useInputFamily();
  const [p1Locked, setP1Locked] = useState(false);
  const [p2Locked, setP2Locked] = useState(false);

  const p1Spec = FIGHTERS[p1Id];
  const p2Spec = FIGHTERS[p2Id];
  const showDanielDog = p1Id === 'daniel' || p2Id === 'daniel';

  const handlePick = (id: FighterId, autoConfirm = false, advance = false) => {
    soundEngine.playUi(autoConfirm ? 'select' : 'hover');
    if (pickSlot === 'p1') {
      onSelectP1(id);
      if (autoConfirm && arcadeLadder) {
        soundEngine.playClip(id, selectClip(id), 250, true);
        onArcadeStart?.(id);
        return;
      }
      if (autoConfirm) {
        setP1Locked(true);
        soundEngine.playClip(id, selectClip(id), 250, true);
        setPickSlot('p2');
      }
    } else {
      onSelectP2(id);
      if (autoConfirm) {
        setP2Locked(true);
        soundEngine.playClip(id, selectClip(id), 250, true);
        // confirmou o rival pelo teclado ou controle: segue para o cenário (estilo arcade)
        if (advance) onProceedToStages();
      }
    }
  };

  // Esc / B: desfaz a escolha do rival antes de sair da tela. Setas e controle: navegação espacial
  // (input/uiNav) — focar um lutador mostra a prévia; Enter / A confirmam o cursor atual.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      e.preventDefault();
      if (pickSlot === 'p2' || p2Locked) {
        soundEngine.playUi('hover');
        setP2Locked(false);
        setP1Locked(false);
        setPickSlot('p1');
        return;
      }
      onBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Preload stage thumbnails gently when hovering near advance
  useEffect(() => {
    for (const st of STAGE_LIST) {
      const img = new Image();
      img.src = assetUrl(`/assets/stages/${st.id}.webp`);
    }
  }, []);

  return (
    <div className="ff-character-select-screen ff-select-arcade fixed inset-0 z-10 flex flex-col justify-between gap-2 overflow-hidden overscroll-none p-[clamp(6px,1.1vmin,16px)] pointer-events-none animate-screen-in">
      {/* Top Header Strip */}
      <header className="ff-character-select-header flex flex-wrap items-center justify-between gap-2 pointer-events-auto shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUi('hover');
              onBack();
            }}
            className="px-3.5 py-2 min-h-[44px] bg-[#120e1b]/95 hover:bg-[#1e172c] border border-white/15 hover:border-amber-400/60 text-xs font-bold uppercase tracking-wider text-stone-100 flex items-center gap-1.5 cursor-pointer ff-chamfer-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </button>

          <div className="hidden sm:block border-l-2 border-amber-400 pl-3">
            <div className="text-xs font-mono-num uppercase tracking-[0.2em] text-amber-300">
              PASSO 1 DE 2
            </div>
            <h1 className="font-display font-extrabold text-2xl text-white leading-none">
              ESCOLHA OS LUTADORES
            </h1>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 bg-[#100d18]/95 border border-white/15 p-1 ff-chamfer-sm">
          {([
            ['arcade', 'cpu', 'Arcade'],
            ['duel', 'cpu', 'Duelo'],
            ['versus', 'versus', '1P × 2P'],
            ['training', 'training', 'Treino'],
          ] as const).map(([key, m, label]) => {
            const on = key === 'arcade' ? gameMode === 'cpu' && arcadeLadder : key === 'duel' ? gameMode === 'cpu' && !arcadeLadder : gameMode === m;
            return (
              <button
                key={key}
                type="button"
                data-mode={key}
                onClick={() => {
                  soundEngine.playUi('hover');
                  onChangeGameMode(m);
                  onChangeArcade?.(key === 'arcade');
                }}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-bold uppercase tracking-wide transition-colors whitespace-nowrap cursor-pointer ${
                  on ? 'bg-amber-400 text-stone-950' : 'text-stone-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleOrbit}
            className={`px-3 py-2 min-h-[44px] border text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 transition-colors cursor-pointer ff-chamfer-sm ${
              showcaseOrbit
                ? 'bg-amber-400 text-stone-950 border-amber-300'
                : 'bg-[#120e1b]/95 text-stone-100 border-white/15 hover:border-amber-400/60'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Girar 3D</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Configurações"
            className="w-11 h-11 bg-[#120e1b]/95 border border-white/15 hover:border-amber-400/60 flex items-center justify-center text-stone-100 cursor-pointer ff-chamfer-sm"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Ativar som' : 'Silenciar'}
            className="w-11 h-11 bg-[#120e1b]/95 border border-white/15 hover:border-amber-400/60 flex items-center justify-center text-stone-100 cursor-pointer ff-chamfer-sm"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Fighter portraits frame the centered arcade-style roster. */}
      <div className="ff-character-panels flex-1 min-h-0 grid items-center justify-items-center gap-2 sm:gap-4 pointer-events-none">
        {/* P1 PANEL */}
        <section
          aria-label="Lutador Jogador 1"
          onClick={() => {
            setPickSlot('p1');
            setP1Locked(false);
          }}
          className={`ff-character-panel ff-character-panel-p1 relative isolate pointer-events-auto w-full max-w-[320px] min-w-0 overflow-visible bg-[#0e0b16]/75 border-2 p-2 sm:p-3 transition-all cursor-pointer shadow-2xl ${
            pickSlot === 'p1'
              ? 'border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.22)]'
              : 'border-white/15 hover:border-white/35'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-mono-num font-bold">
            <span className="text-amber-300">1P · JOGADOR</span>
            <span className="text-stone-300">PODER {p1Spec.powerLevel}</span>
          </div>

          <div className="ff-character-portrait relative overflow-visible bg-transparent">
            <img
              src={p1Spec.portraitUrl}
              alt={p1Spec.name}
              className="w-full h-full object-contain object-bottom drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
            />
            {p1Spec.alternatePortraitUrl && (
              <div className="absolute right-2 top-2 z-10 flex items-center gap-1.5 rounded-md border border-amber-300/50 bg-stone-950/85 p-1 pr-2 shadow-lg">
                <img
                  src={p1Spec.alternatePortraitUrl}
                  alt={`${p1Spec.name} ${p1Spec.alternatePortraitLabel ?? 'visual alternativo'}`}
                  className="h-10 w-8 rounded-sm object-cover object-top"
                />
                <span className="text-xs font-extrabold tracking-wide text-amber-200">
                  {p1Spec.alternatePortraitLabel}
                </span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#09070d] via-transparent to-transparent" />
            <div className="absolute bottom-1.5 left-2.5 right-2.5 flex items-end justify-between">
              <div>
                <h2 className="font-display font-extrabold text-3xl text-white leading-none">
                  {p1Spec.name}
                </h2>
                <div className="text-xs text-amber-200/90">
                  {p1Spec.roleTitle}
                  {isBatizado(p1Spec.id) && (
                    <span data-testid="badge-batizado" title="Batizado(a) na Congregação Cristã no Brasil — pode orar na luta (↓ + Provocar)" className="ml-2 align-middle inline-flex items-center gap-1 border border-amber-200/60 bg-amber-100/10 text-amber-100 text-xs font-bold uppercase tracking-wider px-1.5 py-0.5">
                      <span aria-hidden>🕊️</span> {batizadoLabel(p1Spec.id)}
                    </span>
                  )}
                </div>
                <FighterPowers spec={p1Spec} />
              </div>
              {p1Locked && (
                <span className="animate-confirm-stamp bg-amber-400 text-stone-950 text-xs font-extrabold px-2 py-0.5 uppercase tracking-wider flex items-center gap-1">
                  <Check className="w-3 h-3" /> Pronto
                </span>
              )}
            </div>
          </div>

          <div className="ff-character-canvas-wrap mt-1.5 border border-white/10 bg-[#08060c] overflow-hidden">
            <AnimatedFighterCanvas id={p1Spec.id} className="ff-character-animated" />
          </div>

          <p className="ff-character-quote text-xs italic text-amber-200/90 mt-1 truncate">{p1Spec.quote}</p>
          <div className="ff-character-specials mt-1 pt-1 border-t border-white/10 space-y-0.5 text-xs text-stone-300">
            <div className="truncate">
              <strong className="text-amber-300">L ·</strong> {p1Spec.specialName}
            </div>
            <div className="truncate">
              <strong className="text-amber-300">↓+L ·</strong> {p1Spec.subSpecialName}
            </div>
          </div>
        </section>

          <section className="ff-character-roster pointer-events-auto" aria-label="Escolha seu lutador">
            <div className="ff-character-roster-heading">
              <span className="ff-character-roster-rule" />
              <span>SELECIONE SEU LUTADOR</span>
              <span className="ff-character-roster-rule" />
            </div>
            <div className="ff-character-roster-grid" data-ff-group="wrap">
              {[...FIGHTER_LIST, ...SECRET_FIGHTER_LIST].map((f) => {
                if (isSecretFighter(f.id) && !secretFightersUnlocked()) {
                  // lutador secreto: silhueta e "???" até terminar o Modo História
                  return (
                    <button
                      key={f.id}
                      type="button"
                      disabled
                      data-fighter-locked={f.id}
                      aria-label="Lutador secreto: termine o Modo História para liberar"
                      title="Termine o Modo História para liberar"
                      className="ff-character-roster-card is-locked"
                    >
                      <FighterPortrait id={f.id} size="md" className="ff-roster-portrait" />
                      <span className="ff-character-roster-name">???</span>
                    </button>
                  );
                }
                const isP1 = p1Id === f.id;
                const isP2 = p2Id === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    data-fighter={f.id}
                    data-ff-autofocus={(pickSlot === 'p1' ? isP1 : isP2) ? '' : undefined}
                    onFocus={() => {
                      if (document.documentElement.dataset.ffnav && f.id !== (pickSlot === 'p1' ? p1Id : p2Id)) handlePick(f.id, false);
                    }}
                    onClick={(e) => {
                      // teclado/controle (detail 0) confirma na hora. Toque/mouse: o 1º toque só mostra o lutador
                      // e os poderes no painel; tocar de novo no mesmo confirma (dá tempo de conhecer todo mundo)
                      const keyboard = e.detail === 0;
                      const current = pickSlot === 'p1' ? p1Id : p2Id;
                      const locked = pickSlot === 'p1' ? p1Locked : p2Locked;
                      if (keyboard || (f.id === current && !locked)) handlePick(f.id, true, keyboard);
                      else handlePick(f.id, false);
                    }}
                    aria-label={`Selecionar ${f.name}`}
                    aria-pressed={(pickSlot === 'p1' && isP1) || (pickSlot === 'p2' && isP2)}
                    className={`ff-character-roster-card ${
                      isP1 && isP2 ? 'is-p1 is-p2' : isP1 ? 'is-p1' : isP2 ? 'is-p2' : ''
                    }`}
                  >
                    {isP1 && <span className="ff-roster-cursor ff-roster-cursor-p1">1P</span>}
                    {isP2 && (
                      <span className="ff-roster-cursor ff-roster-cursor-p2">
                        {gameMode === 'versus' ? '2P' : 'CPU'}
                      </span>
                    )}
                    {f.id === (pickSlot === 'p1' ? p1Id : p2Id) && !(pickSlot === 'p1' ? p1Locked : p2Locked) && (
                      <span className="ff-roster-confirm-hint" aria-hidden>
                        {inputFamily === 'touch' ? 'TOQUE' : 'CLIQUE'}<br />DE NOVO
                      </span>
                    )}
                    <FighterPortrait id={f.id} size="md" className="ff-roster-portrait" />
                    <span className="ff-character-roster-name">{f.name}</span>
                  </button>
                );
              })}
              {/* moldura em cruz (estilo arcade): casas vazias decorativas em volta do elenco */}
              {/* os lutadores além dos 9 do centro ocupam a linha de baixo (casas 4 a 6) e depois a de cima (2, 1, 3) */}
              {Array.from({ length: 12 }, (_, i) => {
                const extra = FIGHTER_LIST.length + SECRET_FIGHTER_LIST.length - 9;
                const taken = [3, 4, 5, 1, 0, 2].slice(0, Math.max(0, extra));
                return <span key={`e${i}`} className="ff-roster-empty" aria-hidden style={taken.includes(i) ? { display: 'none' } : undefined} />;
              })}
            </div>
            <div className="ff-character-versus" aria-label={`${p1Spec.name} contra ${p2Spec.name}`}>
              <span>{p1Spec.name}</span>
              <strong>VS</strong>
              <span>{p2Spec.name}</span>
            </div>
            {showDanielDog && (
              <div className="ff-character-support" aria-label="Suporte do Daniel">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <img src={assetUrl('/assets/sprites/doguinho.webp')} alt="Doguinho, o cão do Daniel" className="h-9 w-auto shrink-0 object-contain" />
                <span>O Doguinho, cão do Daniel, ajuda na luta</span>
              </div>
            )}
          </section>

        {/* P2 / CPU PANEL */}
        <section
          aria-label="Lutador Rival"
          onClick={() => {
            setPickSlot('p2');
            setP2Locked(false);
          }}
          className={`ff-character-panel ff-character-panel-p2 relative isolate pointer-events-auto w-full max-w-[320px] min-w-0 overflow-visible bg-[#0e0b16]/75 border-2 p-2 sm:p-3 text-right transition-all cursor-pointer shadow-2xl ${
            pickSlot === 'p2'
              ? 'border-sky-400 shadow-[0_0_24px_rgba(56,189,248,0.22)]'
              : 'border-white/15 hover:border-white/35'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-mono-num font-bold">
            <span className="text-stone-300">PODER {p2Spec.powerLevel}</span>
            <span className="text-sky-300">
              {gameMode === 'versus' ? '2P · RIVAL' : 'CPU · RIVAL'}
            </span>
          </div>

          <div className="ff-character-portrait relative overflow-visible bg-transparent">
            <img
              src={p2Spec.portraitUrl}
              alt={p2Spec.name}
              className="w-full h-full object-contain object-bottom drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
            />
            {p2Spec.alternatePortraitUrl && (
              <div className="absolute left-2 top-2 z-10 flex items-center gap-1.5 rounded-md border border-amber-300/50 bg-stone-950/85 p-1 pr-2 shadow-lg">
                <img
                  src={p2Spec.alternatePortraitUrl}
                  alt={`${p2Spec.name} ${p2Spec.alternatePortraitLabel ?? 'visual alternativo'}`}
                  className="h-10 w-8 rounded-sm object-cover object-top"
                />
                <span className="text-xs font-extrabold tracking-wide text-amber-200">
                  {p2Spec.alternatePortraitLabel}
                </span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#09070d] via-transparent to-transparent" />
            <div className="absolute bottom-1.5 left-2.5 right-2.5 flex items-end justify-between flex-row-reverse">
              <div className="text-right">
                <h2 className="font-display font-extrabold text-3xl text-white leading-none">
                  {p2Spec.name}
                </h2>
                <div className="text-xs text-sky-200/90">{p2Spec.roleTitle}</div>
                <FighterPowers spec={p2Spec} />
              </div>
              {p2Locked && (
                <span className="animate-confirm-stamp bg-sky-400 text-stone-950 text-xs font-extrabold px-2 py-0.5 uppercase tracking-wider flex items-center gap-1">
                  <Check className="w-3 h-3" /> Pronto
                </span>
              )}
            </div>
          </div>

          <div className="ff-character-canvas-wrap mt-1.5 border border-white/10 bg-[#08060c] overflow-hidden">
            <AnimatedFighterCanvas id={p2Spec.id} mirror className="ff-character-animated" />
          </div>

          <p className="ff-character-quote text-xs italic text-sky-200/90 mt-1 truncate">{p2Spec.quote}</p>
          <div className="ff-character-specials mt-1 pt-1 border-t border-white/10 space-y-0.5 text-xs text-stone-300">
            <div className="truncate">
              {p2Spec.specialName} <strong className="text-sky-300">· L</strong>
            </div>
            <div className="truncate">
              {p2Spec.subSpecialName} <strong className="text-sky-300">· ↓+L</strong>
            </div>
          </div>
        </section>
      </div>

      {/* Compact controls and proceed action */}
      <div className="ff-character-dock flex flex-col items-center pointer-events-auto shrink-0">
        <div className="w-full max-w-[1060px] bg-[#0d0a15]/95 border border-white/15 p-2 sm:p-3 shadow-2xl ff-chamfer flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Active Slot Cursor Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUi('hover');
                    setPickSlot('p1');
                    setP1Locked(false);
                  }}
                  className={`px-3 py-1.5 min-h-[36px] text-xs font-extrabold uppercase tracking-wide border cursor-pointer ${
                    pickSlot === 'p1'
                      ? 'bg-amber-400 text-stone-950 border-amber-300'
                      : 'bg-[#171222] text-stone-300 border-white/10'
                  }`}
                >
                  Cursor 1P {p1Locked ? '✓' : ''}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUi('hover');
                    setPickSlot('p2');
                    setP2Locked(false);
                  }}
                  className={`px-3 py-1.5 min-h-[36px] text-xs font-extrabold uppercase tracking-wide border cursor-pointer ${
                    pickSlot === 'p2'
                      ? 'bg-sky-400 text-stone-950 border-sky-300'
                      : 'bg-[#171222] text-stone-300 border-white/10'
                  }`}
                >
                  Cursor {gameMode === 'versus' ? '2P' : 'CPU'} {p2Locked ? '✓' : ''}
                </button>
              </div>

              {/* CPU Difficulty */}
              {gameMode === 'cpu' && (
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-stone-400 font-semibold mr-1">CPU:</span>
                  {(['easy', 'normal', 'hard'] as CpuDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        soundEngine.playUi('hover');
                        onChangeDifficulty(d);
                      }}
                      className={`px-2.5 py-1 min-h-[32px] font-bold uppercase cursor-pointer ${
                        difficulty === d
                          ? 'bg-stone-100 text-stone-950'
                          : 'bg-[#171222] text-stone-300 hover:text-white'
                      }`}
                    >
                      {d === 'easy' ? 'Fácil' : d === 'normal' ? 'Normal' : 'Difícil'}
                    </button>
                  ))}
                </div>
              )}

              {/* Daniel Dog Support Quick Info (mobile/tablet) */}
              {showDanielDog && (
                <div className="xl:hidden text-xs font-semibold text-pink-300">
                  Suporte ativo: Cão do Daniel
                </div>
              )}
            </div>

            {/* Footer Action Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <div className="text-xs text-stone-400">
                {inputFamily === 'touch' ? (
                  'Toque num lutador para ver os poderes; toque de novo nele para escolher.'
                ) : (
                  <InputHints items={[['nav', 'Escolher'], ['confirm', 'Confirmar'], ['back', 'Voltar']]} />
                )}
              </div>

              <button
                type="button"
                data-testid="select-proceed"
                onClick={() => {
                  soundEngine.playUi('select');
                  if (arcadeLadder) onArcadeStart?.(p1Id);
                  else onProceedToStages();
                }}
                className="px-7 py-2.5 min-h-[46px] bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-stone-950 font-display font-extrabold text-xl tracking-wider shadow-[0_6px_22px_rgba(251,191,36,0.35)] transition-transform active:scale-95 cursor-pointer flex items-center gap-2 ml-auto ff-chamfer-sm"
              >
                {arcadeLadder ? 'COMEÇAR ARCADE' : 'ESCOLHER CENÁRIO'}
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
        </div>
      </div>
    </div>
  );
}

/** Os dois especiais do lutador, sob o nome — para conhecer os poderes antes de escolher. */
function FighterPowers({ spec }: { spec: (typeof FIGHTERS)[FighterId] }) {
  return (
    <div className="ff-character-powers" data-testid="fighter-powers">
      <span><b>Especial</b> {spec.specialName}</span>
      <span><b>↓ + Especial</b> {spec.subSpecialName}</span>
    </div>
  );
}
