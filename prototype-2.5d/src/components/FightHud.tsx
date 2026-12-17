import React from 'react';
import { Volume2, VolumeX, Pause } from 'lucide-react';
import { FIGHTERS } from '../data/fighters';
import { DEFAULT_KEY_BINDINGS, formatKeyCode, HudScale, Player1KeyBindings } from '../data/settings';
import { buttonGlyph, detectPadFamily } from '../data/commands';
import { GameMode, HudFighterSnapshot, HudSnapshot, TrainingOptions } from '../engine/GameEngine';
import { TrainingPanel } from './TrainingPanel';
import { FighterPortrait } from './FighterBadgeSvg';
import { DanielVictoryScene } from './DanielVictoryScene';
import { TouchControls } from './TouchControls';
import { usePlatform } from '../platform/platform';
import { Bust, CinematicIntro } from './Cinematic';

interface FightHudProps {
  hud: HudSnapshot;
  gameMode: GameMode;
  muted: boolean;
  hudScale?: HudScale;
  keyBindings?: Player1KeyBindings;
  touchScale?: number;
  touchOpacity?: number;
  touchLefty?: boolean;
  /** conforto: sem clarões brancos (opção, desligada por padrão) */
  calmEffects?: boolean;
  /** conforto: letreiros e placar maiores (opção, desligada por padrão) */
  bigBanners?: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onSkipIntro: () => void;
  onVirtualHold: (player: 0 | 1, action: string, active: boolean) => void;
  onVirtualPress: (player: 0 | 1, action: 'light' | 'heavy' | 'special' | 'subSpecial' | 'jump' | 'taunt' | 'grab') => void;
  onRematch: () => void;
  onBackToSelect: () => void;
  onTrainingOptions?: (o: Partial<TrainingOptions>) => void;
  onTrainingReset?: (clearStats?: boolean) => void;
  /** tutorial guiado na tela: o painel de treino fica enxuto (sem dados e desafios) */
  tutorialActive?: boolean;
  /** online: de qual lado está quem olha esta tela (o convidado é o 2P) */
  meSlot?: 'p1' | 'p2';
  /** online: quem já pediu revanche */
  rematchState?: { me: boolean; peer: boolean };
}


/** Tipo de letreiro (cor e entrada): round, luta, nocaute, tempo, vitória. */
function bannerKind(text: string): 'round' | 'fight' | 'ko' | 'time' | 'win' | 'other' {
  if (/ROUND/.test(text)) return 'round';
  if (/^LUTE/.test(text)) return 'fight';
  if (/K\.O\.|HUMILHA|TERMINA|FAMILIALITY/.test(text)) return 'ko';
  if (/TEMPO|EMPATE/.test(text)) return 'time';
  if (/VENCEU|CULTO/.test(text)) return 'win';
  return 'other';
}

/** Faixa do especial: retrato grande, nome do lutador e do golpe, cruzando a tela. */
function SuperCutin({ c }: { c: NonNullable<HudSnapshot['superCutin']> }) {
  const spec = FIGHTERS[c.fighterId];
  const right = c.slot === 'p2';
  return (
    <div
      className={`ff-super ${c.full ? 'is-full' : 'is-sub'} ${right ? 'from-right' : 'from-left'}`}
      style={{ ['--ff-accent' as string]: spec.accentHex }}
      aria-live="polite"
    >
      {c.full && <div className="ff-super-dim" />}
      {c.full && <div className="ff-super-flash" />}
      <div className="ff-super-band">
        <Bust id={c.fighterId} mirror={right} className="ff-super-portrait" />
        <div className="ff-super-text">
          <div className="ff-super-who">{c.name}</div>
          <div className="ff-super-move">{c.move}</div>
        </div>
      </div>
    </div>
  );
}

function FighterMeterBlock({
  f,
  align,
  compact = false,
  fighting = false,
}: {
  f: HudFighterSnapshot;
  align: 'left' | 'right';
  compact?: boolean;
  /** durante a luta: sem balões de fala (o foco é a luta; as vozes continuam) */
  fighting?: boolean;
}) {
  const spec = FIGHTERS[f.id];
  const hpPct = Math.max(0, Math.min(100, (f.hp / f.maxHp) * 100));
  const trailPct = Math.max(hpPct, Math.min(100, (f.trailHp / f.maxHp) * 100));
  const isRight = align === 'right';

  return (
    <div className={`ff-meter-block flex-1 min-w-0 flex flex-col ${compact ? 'gap-1' : 'gap-1.5'} ${isRight ? 'items-end' : 'items-start'}`}>
      {/* Name, rounds & form */}
      <div className={`w-full flex items-center justify-between gap-2 ${isRight ? 'flex-row-reverse' : ''}`}>
        <div className={`flex items-center gap-2.5 ${isRight ? 'flex-row-reverse' : ''}`}>
          <FighterPortrait id={f.id} size={compact ? 'sm' : 'md'} />
          <div className={isRight ? 'text-right' : 'text-left'}>
            <div className={`font-display font-extrabold tracking-wide text-white leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] truncate ${compact ? 'text-base' : 'text-xl'}`}>
              {f.name}
            </div>
            {f.formLabel ? (
              <div className="text-xs font-semibold text-amber-300 mt-0.5 tabular-nums">
                {f.formLabel} · {f.formTimeLeft}s
              </div>
            ) : compact ? null : (
              <div className="text-xs text-stone-300/80 mt-0.5">{spec.roleTitle}</div>
            )}
          </div>
        </div>

        {/* Round pips */}
        <div className="flex items-center gap-1.5">
          {[0, 1].map((idx) => (
            <span
              key={idx}
              className={`w-3.5 h-3.5 rounded-sm border transition-colors ${
                f.roundsWon > idx
                  ? 'bg-amber-400 border-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.7)]'
                  : 'bg-stone-900/80 border-white/25'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Health bar with trailing damage */}
      <div className={`w-full ${compact ? 'h-3.5' : 'h-5'} bg-stone-950/90 border border-white/20 rounded-sm overflow-hidden relative shadow-[0_3px_10px_rgba(0,0,0,0.6)]`}>
        <div
          className={`absolute top-0 bottom-0 bg-red-500/80 transition-all duration-150 ${
            isRight ? 'right-0' : 'left-0'
          }`}
          style={{ width: `${trailPct}%` }}
        />
        <div
          className={`absolute top-0 bottom-0 transition-all duration-75 ${
            hpPct > 30
              ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500'
              : 'bg-gradient-to-b from-rose-400 via-red-500 to-red-700'
          } ${isRight ? 'right-0' : 'left-0'}`}
          style={{ width: `${hpPct}%` }}
        />
        <span
          className={`absolute top-1/2 -translate-y-1/2 ${compact ? 'text-xs' : 'text-xs'} font-mono-num font-bold text-stone-950/90 px-2 ${
            isRight ? 'left-0' : 'right-0'
          }`}
        >
          {f.hp}
        </span>
      </div>

      {/* Barra da Escala de Poder: 3 níveis (estilo Street Fighter), número do nível ao lado */}
      {(() => {
        const lvl = Math.min(3, Math.floor(f.meter / 100));
        const part = f.meter >= 300 ? 100 : f.meter % 100;
        return (
          <div
            className={`w-[78%] flex items-center gap-2 ${isRight ? 'flex-row-reverse' : ''} ${f.furiaReady ? 'ff-meter-furia' : ''} ${(f.familyTimer ?? 0) > 0 ? 'ff-meter-family' : ''}`}
            data-testid={`meter-${isRight ? 'p2' : 'p1'}`}
            data-level={lvl}
          >
            <div className={`ff-power-meter flex-1 ${compact ? 'h-2' : 'h-2.5'} relative`} data-level={lvl}>
              <div className={`ff-power-fill ${isRight ? 'is-right' : ''}`} style={{ width: `${(Math.min(300, f.meter) / 300) * 100}%` }} />
              <div className="ff-power-tick" style={{ left: '33.333%' }} />
              <div className="ff-power-tick" style={{ left: '66.666%' }} />
            </div>
            <span className="ff-power-level" data-level={lvl} aria-label={`Nível ${lvl}${lvl < 3 ? ` e ${part}%` : ''}`}>
              {lvl}
            </span>
          </div>
        );
      })()}

      {/* Contador de combo de fliperama: número grande que cresce a cada acerto, com o dano somado */}
      {f.comboCount >= 2 && (
        <div
          key={f.comboCount}
          className={`ff-combo-counter ${isRight ? 'is-right' : ''}`}
          data-tier={f.comboCount >= 8 ? 3 : f.comboCount >= 5 ? 2 : 1}
          data-testid="combo-counter"
        >
          <span className="ff-combo-n">{f.comboCount}</span>
          <span className="ff-combo-hits">HITS</span>
          {f.comboDamage > 0 && <span className="ff-combo-dmg">{f.comboDamage}</span>}
        </div>
      )}
      {f.bark && !fighting && (
        <div className={`bg-stone-950/90 border border-amber-300/40 text-amber-100 text-xs font-semibold px-3 py-1.5 rounded-md shadow-md ${compact ? 'max-w-[180px]' : 'max-w-[260px]'}`}>
          “{f.bark}”
        </div>
      )}
    </div>
  );
}

/** Barra de comandos do computador: teclas atuais (ou botões do controle) e atalhos clicáveis. */
function DesktopCommandBar({
  hud,
  keyBindings,
  inputMode,
  onVirtualHold,
  onVirtualPress,
}: {
  hud: HudSnapshot;
  keyBindings: Player1KeyBindings;
  inputMode: string;
  onVirtualHold: FightHudProps['onVirtualHold'];
  onVirtualPress: FightHudProps['onVirtualPress'];
}) {
  const k = (code: string) => formatKeyCode(code);
  const pad = inputMode === 'gamepad';
  // mesmos ícones da Lista de Golpes (estrutura única em data/commands.ts)
  const plat = pad ? detectPadFamily() : 'keyboard';
  const g = (b: Parameters<typeof buttonGlyph>[0]) => buttonGlyph(b, plat, keyBindings);
  const dirs = pad ? { l: '◀', r: '▶', d: '▼' } : { l: formatKeyCode(keyBindings.left), r: formatKeyCode(keyBindings.right), d: formatKeyCode(keyBindings.down) };
  const keys: Array<[string[], string]> = [
    [[dirs.l, dirs.r], 'Mover'],
    [[`${dirs.r}${dirs.r}`, `${dirs.l}${dirs.l}`], 'Correr/Recuar'],
    [[g('jump')], 'Pular'],
    [[dirs.d], 'Agachar'],
    [[g('light')], 'Leve'],
    [[g('heavy')], 'Forte'],
    [[g('special')], 'Especial'],
    [[dirs.d, g('special')], 'Sub'],
    [[g('guard')], 'Defesa'],
    [[g('taunt')], 'Provocar'],
    [[dirs.d, g('heavy')], 'Rasteira'],
  ];
  // golpe cômico: trás + Leve (fora do combo)
  const gag = FIGHTERS[hud.p1.id].moves.gag;
  if (gag) keys.push([[dirs.l, g('light')], gag.label]);
  const hold = (action: string) => ({
    onPointerDown: () => onVirtualHold(0, action, true),
    onPointerUp: () => onVirtualHold(0, action, false),
    onPointerCancel: () => onVirtualHold(0, action, false),
    onPointerLeave: () => onVirtualHold(0, action, false),
  });
  const btn = 'ff-desk-btn';
  return (
    <div className="ff-desktop-bar pointer-events-auto">
      <div className="ff-desk-group" aria-label="Movimento (mouse)">
        <button type="button" aria-label="Esquerda" className={btn} {...hold('left')}>◀</button>
        <button type="button" aria-label="Pular" className={btn} onClick={() => onVirtualPress(0, 'jump')}>▲</button>
        <button type="button" aria-label="Agachar" className={btn} {...hold('down')}>▼</button>
        <button type="button" aria-label="Direita" className={btn} {...hold('right')}>▶</button>
      </div>
      <ul className="ff-desk-legend" aria-label={pad ? 'Comandos do controle' : 'Comandos do teclado'}>
        {keys.map(([caps, label]) => (
          <li key={label}>
            {caps.map((c, i) => <kbd key={i}>{c}</kbd>)}
            <span>{label}</span>
          </li>
        ))}
      </ul>
      <div className="ff-desk-group" aria-label="Golpes (mouse)">
        <button type="button" className={`${btn} ff-desk-light`} onClick={() => onVirtualPress(0, 'light')}>Leve ({k(keyBindings.light)})</button>
        <button type="button" className={`${btn} ff-desk-heavy`} onClick={() => onVirtualPress(0, 'heavy')}>Forte ({k(keyBindings.heavy)})</button>
        <button type="button" className={`${btn} ff-desk-special`} disabled={!hud.p1.furiaReady && hud.p1.meter < (hud.p1.id === 'davi' ? 100 : 50)} onClick={() => onVirtualPress(0, 'special')}>Especial ({k(keyBindings.special)})</button>
        {hud.p1.id === 'davi' && (
          <button type="button" className={btn} disabled={hud.p1.meter < 50} onClick={() => onVirtualPress(0, 'subSpecial')}>Transformação (↓+{k(keyBindings.special)})</button>
        )}
        <button type="button" className={btn} {...hold('guard')}>Defesa ({k(keyBindings.guard)})</button>
        <button type="button" className={btn} onClick={() => onVirtualPress(0, 'taunt')}>Provocar (Y)</button>
      </div>
    </div>
  );
}

export function FightHud({
  hud,
  gameMode,
  muted,
  hudScale = 1,
  keyBindings = DEFAULT_KEY_BINDINGS,
  touchScale = 1,
  touchOpacity = 0.92,
  touchLefty = false,
  calmEffects = false,
  bigBanners = false,
  onToggleMute,
  onPause,
  onSkipIntro,
  onVirtualHold,
  onVirtualPress,
  onRematch,
  onBackToSelect,
  onTrainingOptions,
  onTrainingReset,
  tutorialActive,
  meSlot = 'p1',
  rematchState,
}: FightHudProps) {
  const online = gameMode === 'online';
  const mine = meSlot === 'p2' ? hud.p2 : hud.p1;
  const pf = usePlatform();
  const compact = pf.profile.hud === 'compact';
  // controles de toque aparecem quando o jogador está tocando; somem com teclado/controle
  const showTouch = pf.inputMode === 'touch';
  const winnerId = hud.winnerIndex === 0 ? hud.p1.id : hud.winnerIndex === 1 ? hud.p2.id : null;
  const utilBtn = compact || pf.profile.ui === 'touch'
    ? 'w-11 h-11 rounded-md bg-stone-950/85 border border-white/15 flex items-center justify-center text-stone-200 cursor-pointer'
    : 'w-8 h-8 rounded-md bg-stone-950/85 border border-white/15 hover:border-amber-300/60 flex items-center justify-center text-stone-200 transition-colors cursor-pointer';

  return (
    <div
      className={`ff-hud-controls fixed inset-0 z-20 pointer-events-none flex flex-col justify-between origin-center ${compact ? 'is-compact' : ''} ${showTouch ? 'has-touch' : ''} ${hud.phase === 'intro' && hud.introLine ? 'is-cine' : ''} ${calmEffects ? 'is-calm' : ''} ${bigBanners ? 'is-big' : ''}`}
      data-hud={compact ? 'compact' : 'full'}
      style={hudScale !== 1 ? { '--hud-user-scale': hudScale } as React.CSSProperties : undefined}
    >
      {/* Placar: vida, especial, rounds e cronômetro */}
      <div className={`ff-hud-top w-full mx-auto flex items-start justify-between gap-3 md:gap-6 ${hud.familiality ? 'ff-hud-cine' : ''}`}>
        <FighterMeterBlock f={hud.p1} align="left" compact={compact} fighting={hud.phase === 'fighting'} />

        <div className="flex flex-col items-center gap-1.5 shrink-0">
          <div className={`bg-stone-950/90 border border-amber-300/30 rounded-md text-center shadow-lg ${compact ? 'px-2.5 py-1 min-w-[58px]' : 'px-4 py-1.5 min-w-[82px]'}`}>
            <div className="text-xs font-semibold tracking-wider text-amber-300/90 uppercase">
              {gameMode === 'training' ? 'Treino' : compact ? `R${hud.roundNumber}` : `Round ${hud.roundNumber}`}
            </div>
            <div className={`font-mono-num font-bold text-white leading-tight ${compact ? 'text-2xl' : 'text-2xl md:text-3xl'}`}>
              {gameMode === 'training' ? '∞' : String(hud.timer).padStart(2, '0')}
            </div>
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button type="button" onClick={onToggleMute} aria-label={muted ? 'Ativar som' : 'Silenciar'} className={utilBtn}>
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button type="button" onClick={onPause} aria-label="Pausar" className={utilBtn}>
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        <FighterMeterBlock f={hud.p2} align="right" compact={compact} fighting={hud.phase === 'fighting'} />
      </div>

      {hud.flashKey > 0 && <div key={hud.flashKey} className="ff-photo-flash" aria-hidden="true" />}
      {hud.koFlash && (
        <div
          key={`ko${hud.koFlash.key}`}
          className={`ff-ko-flash${hud.koFlash.big ? ' ff-ko-flash-big' : ''}`}
          data-testid="ko-flash"
          aria-hidden="true"
        />
      )}
      {hud.cinematic && (
        <div className="ff-cine-bars" aria-hidden="true">
          <i />
          <i />
        </div>
      )}
      {hud.phase === 'intro' && hud.introLine && <CinematicIntro hud={hud} onSkip={onSkipIntro} />}
      {hud.superCutin && <SuperCutin key={hud.superCutin.key} c={hud.superCutin} />}
      {/* comentarista: só a voz (sem microfone nem legenda na tela — o foco é a luta) */}
      {hud.powerCine && <div key={`pc${hud.powerCine.key}`} className="ff-power-cine" data-kind={hud.powerCine.kind} data-testid="power-cine" aria-hidden="true" />}
      {gameMode === 'training' && hud.training && hud.phase === 'fighting' && (
        <TrainingPanel
          t={hud.training}
          fighterId={hud.p1.id}
          keyBindings={keyBindings}
          compact={compact}
          onOptions={(o) => onTrainingOptions?.(o)}
          onReset={(c) => onTrainingReset?.(c)}
          tutorial={tutorialActive}
        />
      )}

      {/* Anúncios (banner, fala de abertura, fim de luta) */}
      <div className="ff-hud-center flex-1 flex flex-col items-center justify-center min-h-0">
        {(hud.phase === 'banner' || hud.phase === 'ko' || (hud.phase === 'fighting' && hud.bannerText)) && hud.bannerText && (
          // letreiro de fliperama: entra batendo, metal com brilho correndo; muda a cada texto novo
          <div key={hud.bannerText} className="ff-arcade-banner text-center" data-kind={bannerKind(hud.bannerText)}>
            <div className="ff-banner-text ff-arcade-text font-display font-extrabold italic tracking-wider" data-text={hud.bannerText}>
              {hud.bannerText}
            </div>
          </div>
        )}

        {hud.phase === 'matchOver' && (
          <div data-ff-layer="1" className="ff-match-over pointer-events-auto bg-stone-950/95 border border-amber-400/50 rounded-xl px-4 py-4 text-center shadow-2xl animate-banner-pop max-w-2xl w-full flex flex-col items-center sm:px-8 sm:py-6">
            {winnerId === 'daniel' ? (
              <DanielVictoryScene />
            ) : winnerId ? (
              <div className="ff-result-faces mb-3">
                <FighterPortrait id={winnerId} size="xl" className="ff-result-winner" />
                {/* como no SF2: quem perdeu aparece "machucado" — aqui de desenho: curativo e estrelinhas */}
                <div className="ff-result-loser" data-testid="loser-face" aria-label="derrotado">
                  <FighterPortrait id={hud.winnerIndex === 0 ? hud.p2.id : hud.p1.id} size="lg" />
                  <span className="ff-bandaid ff-bandaid-a" aria-hidden />
                  <span className="ff-bandaid ff-bandaid-b" aria-hidden />
                  <span className="ff-dizzy" aria-hidden>
                    <i>★</i>
                    <i>★</i>
                    <i>★</i>
                  </span>
                </div>
              </div>
            ) : null}
            <div className="text-xs font-semibold text-amber-300 tracking-wider uppercase">Fim da Luta</div>
            <div className="font-display font-extrabold italic text-4xl md:text-5xl text-white mt-1">{hud.bannerText}</div>
            <p className="text-xs text-stone-300 mt-2">
              {hud.winnerIndex === 0 ? FIGHTERS[hud.p1.id].quote : FIGHTERS[hud.p2.id].quote}
            </p>
            <div className="flex items-center justify-center gap-3 mt-5">
              <button
                type="button"
                onClick={onRematch}
                disabled={online && rematchState?.me}
                className="px-5 py-2.5 min-h-[44px] rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
                data-testid="hud-rematch"
                data-ff-autofocus
              >
                {online && rematchState?.me ? 'Esperando o outro…' : online && rematchState?.peer ? 'Revanche! (o outro topou)' : 'Revanche'}
              </button>
              <button type="button" onClick={onBackToSelect} data-ff-back className="px-5 py-2.5 min-h-[44px] rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-100 border border-white/15 font-semibold text-sm transition-colors cursor-pointer">
                {online ? 'Voltar à sala' : 'Trocar Lutadores'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* FAMILIALITY: no TERMINA ELE! os comandos viram um botão só */}
      {hud.finish && (!online || hud.finish.slot === meSlot) && (
        <div className="ff-famil-cta-wrap" data-ff-layer="1">
          <button
            type="button"
            data-testid="familiality-btn"
            data-ff-autofocus
            className="ff-famil-cta"
            onPointerDown={(e) => {
              e.preventDefault();
              onVirtualPress(online ? 0 : hud.finish!.slot === 'p1' ? 0 : 1, 'special');
            }}
          >
            <span className="ff-famil-cta-small">TERMINA ELE!</span>
            APLICAR FAMILIALITY
            {!showTouch && <span className="ff-famil-cta-small">qualquer golpe também aplica</span>}
          </button>
        </div>
      )}
      {hud.familiality && <div key={`mk-${hud.familiality.key}`} className="ff-mk-vignette" data-testid="familiality-mk" aria-hidden />}
      {!!hud.familiality?.hit && <div key={`mkf-${hud.familiality.key}-${hud.familiality.hit}`} className="ff-mk-flash" aria-hidden />}
      {hud.familiality && (
        <div key={hud.familiality.key} className="ff-famil-card" data-testid="familiality-card">
          <span className="ff-famil-card-tag">FAMILIALITY</span>
          <span className="ff-famil-card-name">{hud.familiality.name}</span>
        </div>
      )}
      {hud.familiality?.who === 'davi' && (
        <div key={`go-${hud.familiality.key}`} className="ff-game-over" aria-hidden>
          GAME OVER
        </div>
      )}

      {/* Comandos: barra de teclado/mouse no PC; controles de toque no celular/tablet */}
      {hud.finish || hud.familiality ? null : showTouch ? (
        hud.phase !== 'matchOver' && (
          <TouchControls
            meter={mine.meter}
            specialCost={mine.furiaReady ? 0 : mine.id === 'davi' ? 100 : 50}
            furia={Boolean(mine.furiaReady)}
            scale={touchScale * pf.profile.touchScale}
            opacity={touchOpacity}
            lefty={touchLefty}
            onHold={(action, active) => onVirtualHold(0, action, active)}
            onPress={(action) => onVirtualPress(0, action)}
          />
        )
      ) : (
        <DesktopCommandBar
          hud={meSlot === 'p2' ? { ...hud, p1: hud.p2 } : hud}
          keyBindings={keyBindings}
          inputMode={pf.inputMode}
          onVirtualHold={onVirtualHold}
          onVirtualPress={onVirtualPress}
        />
      )}
    </div>
  );
}
