import { Diagnostics } from './engine/diagnostics';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { FIGHTERS, FIGHTER_LIST, FighterId } from './data/fighters';
import {
  formatKeyCode,
  GameSettings,
  loadSettings,
  saveSettings,
} from './data/settings';
import { STAGES, StageId } from './data/stages';
import { soundEngine } from './engine/audio';
import {
  CpuDifficulty,
  GameEngine,
  GameMode,
  HudSnapshot,
} from './engine/GameEngine';
import { FightHud } from './components/FightHud';
import { MoveList } from './components/MoveList';
import { StoryPlayer } from './components/StoryPlayer';
import { STORY, loadStoryProgress, saveStoryProgress } from './data/story';
import { AmbientParticles } from './components/menu/AmbientParticles';
import { CharacterSelectScreen } from './components/menu/CharacterSelectScreen';
import { ExtrasScreen } from './components/menu/ExtrasScreen';
import { MainMenu } from './components/menu/MainMenu';
import { MatchIntroOverlay } from './components/menu/MatchIntroOverlay';
import { ModeSelectScreen } from './components/menu/ModeSelectScreen';
import { SettingsModal } from './components/menu/SettingsModal';
import { StageSelectScreen } from './components/menu/StageSelectScreen';
import { accountService } from './services/account';
import { AccountModal } from './components/AccountModal';
import { OnlineScreen } from './components/menu/OnlineScreen';
import { OnlineGuestView } from './components/OnlineGuestView';
import { onlineSession, OnlineFight } from './services/online';
import type { PressAction } from './engine/GameEngine';
import { platform, usePlatform } from './platform/platform';
import { BootIntro, shouldShowBootIntro } from './components/menu/BootIntro';
import { LaunchInviteScreen } from './components/menu/LaunchInviteScreen';
import { readLaunchInvite, type LaunchInvite } from './data/launch';
import { InputHints, useInputFamily } from './components/InputHints';
import { buttonGlyph } from './data/commands';
import { setFightProbe } from './input/uiNav';
import { saveStore, useSave } from './services/save';
import { handleGameEvent, recordArcadeClear, recordResult, setMatchContext, unlock } from './services/progression';
import { buildArcadeLadder, HOME_STAGE, LESSONS, TUTORIAL_FIGHTER, TUTORIAL_OPPONENT } from './data/progression';
import { AchievementToasts, ArcadeEndingScreen, ArcadeLadderScreen, SecretFightersUnlocked } from './components/ProgressUI';
import { TutorialDone, TutorialOverlay } from './components/TutorialOverlay';
import { errorLog, reportError } from './services/errorLog';
import { gpuProfile, reloadInLiteMode } from './platform/gpuProfile';

const platformState = () => platform.state;

/** recarrega o jogo direto no menu (sem a abertura) — saída segura quando os gráficos ou o motor caem */
function reloadToMenu() {
  try {
    saveStore.flush();
    const url = new URL(location.href);
    url.searchParams.set('nointro', '1');
    location.replace(url.toString());
  } catch {
    location.reload();
  }
}

/** Último erro registrado + placa de vídeo: dá para tirar foto da tela e mandar (Xbox não tem console). */
function ErrorDetail() {
  const last = errorLog.entries[errorLog.entries.length - 1];
  const gpu = (() => {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return 'sem WebGL2';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return name;
    } catch (e) {
      return `erro ao consultar (${String(e)})`;
    }
  })();
  return (
    <div className="mt-4 max-h-40 overflow-auto border border-white/10 bg-black/40 p-2 text-left font-mono text-[11px] leading-snug text-stone-400">
      <div>GPU: {gpu}</div>
      <div>Modo leve: {gpuProfile.lite ? `sim (${gpuProfile.reason})` : 'não'}</div>
      {last && <div className="mt-1 text-amber-200/80">{last.message}</div>}
    </div>
  );
}

/** Aviso de recuperação: gráficos perdidos (espera voltar) ou motor travado (oferece o menu). */
function RecoveryOverlay({ kind, since, onMenu }: { kind: 'graphics' | 'fatal'; since: number; onMenu: () => void }) {
  const [slow, setSlow] = useState(kind === 'fatal');
  useEffect(() => {
    if (kind === 'fatal') return;
    const t = window.setTimeout(() => setSlow(true), Math.max(0, 4000 - (Date.now() - since)));
    return () => window.clearTimeout(t);
  }, [kind, since]);
  return (
    <div data-ff-layer="8" role="alertdialog" aria-label="Recuperando o jogo" className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-6">
      <div className="w-full max-w-sm border-2 border-amber-400/60 bg-[#100d18] p-6 text-center text-stone-100">
        <h2 className="font-display text-2xl font-extrabold text-amber-300">
          {kind === 'fatal' ? 'A luta travou' : 'Recuperando os gráficos…'}
        </h2>
        <p className="mt-2 text-sm text-stone-300">
          {kind === 'fatal'
            ? 'Algo deu errado nesta luta. Seu progresso está salvo.'
            : 'O aparelho reiniciou a placa de vídeo. Isso costuma voltar sozinho em instantes.'}
        </p>
        {slow && (
          <button type="button" data-ff-autofocus data-ff-back onClick={onMenu} className="mt-5 min-h-[44px] w-full bg-amber-400 font-bold text-stone-950">
            Voltar ao menu
          </button>
        )}
        {slow && !gpuProfile.lite && (
          <button type="button" onClick={reloadInLiteMode} className="mt-2 min-h-[44px] w-full border border-amber-300/70 font-bold text-amber-200">
            Reabrir no modo leve
          </button>
        )}
        {slow && <ErrorDetail />}
      </div>
    </div>
  );
}

type AppScreen = 'title' | 'modes' | 'select' | 'stage' | 'vs' | 'fight' | 'extras' | 'story' | 'online' | 'onlineGuest' | 'arcade' | 'arcadeEnd';

interface ArcadeRun {
  player: FighterId;
  ladder: FighterId[];
  index: number;
  difficulty: CpuDifficulty;
}

const bumpDifficulty = (d: CpuDifficulty): CpuDifficulty => (d === 'easy' ? 'normal' : 'hard');

const readInviteCode = (): string | null => {
  try {
    const code = new URLSearchParams(location.search).get('sala');
    return code && /^[A-Za-z]{4}$/.test(code) ? code.toUpperCase() : null;
  } catch {
    return null;
  }
};

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const recordedMatchRef = useRef<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [screen, setScreen] = useState<AppScreen>('title');
  // convite de lançamento (?convite=<lutador> ou ?lancamento=1): abre direto no convite, sem a abertura
  const [launchInvite, setLaunchInvite] = useState<LaunchInvite | null>(() => readLaunchInvite());
  const [bootIntro, setBootIntro] = useState(() => shouldShowBootIntro() && !readLaunchInvite());
  const [gameMode, setGameMode] = useState<GameMode>('cpu');
  const [difficulty, setDifficulty] = useState<CpuDifficulty>('normal');
  const [p1Id, setP1Id] = useState<FighterId>('pedro');
  const [p2Id, setP2Id] = useState<FighterId>('paula');
  const [stageId, setStageId] = useState<StageId>('bar');
  const [showcaseOrbit, setShowcaseOrbit] = useState(false);
  const [paused, setPaused] = useState(false);
  const [moveListOpen, setMoveListOpen] = useState(false);
  /** capítulo do Modo História em andamento (null = fora da história) */
  const [storyChapter, setStoryChapter] = useState<number | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  /** gráficos perdidos (GPU reiniciou) e falha seguida do motor */
  const [graphicsLost, setGraphicsLost] = useState<number | null>(null);
  /** Arcade: escada de lutas em andamento; escolhendo o lutador do Arcade */
  const [arcadeRun, setArcadeRun] = useState<ArcadeRun | null>(null);
  const [arcadePick, setArcadePick] = useState(false);
  /** tutorial guiado: em andamento ou concluído (tela de parabéns) */
  const [tutorial, setTutorial] = useState<'active' | 'done' | null>(null);
  /** online com rollback: esperando o outro aparelho terminar a apresentação */
  const [rbWaiting, setRbWaiting] = useState(false);

  /** rollback: avisa que este aparelho está pronto e mostra "esperando" até o outro */
  const rollbackReady = useCallback(() => {
    setHud(null);
    setRbWaiting(true);
    setScreen('fight');
    onlineSession.rbReady();
  }, []);

  const [engineFatal, setEngineFatal] = useState(false);
  const pf = usePlatform();
  const inputFamily = useInputFamily();
  const saveData = useSave();
  // ---------- Online casual ----------
  const online = useSyncExternalStore(onlineSession.subscribe, onlineSession.getSnapshot, onlineSession.getSnapshot);
  const [inviteCode, setInviteCode] = useState<string | null>(readInviteCode);
  const [onlineMenuOpen, setOnlineMenuOpen] = useState(false);
  const guestRecordedRef = useRef<number | null>(null);

  // Perfil da plataforma → motor: enquadramento da luta e densidade de pixels.
  // (O combate não muda; só câmera e resolução.)
  useEffect(() => {
    engineRef.current?.setPresentation(pf.profile.framing[pf.orientation], pf.profile.quality);
  }, [pf.profile, pf.orientation]);

  // Durante a luta, toques não viram rolagem, zoom de pinça, seleção ou menu de contexto.
  useEffect(() => {
    if (screen !== 'fight') return;
    const block = (event: Event) => {
      if (!paused && !settingsOpen) event.preventDefault();
    };
    document.addEventListener('touchmove', block, { passive: false });
    document.addEventListener('gesturestart', block, { passive: false });
    document.addEventListener('dblclick', block, { passive: false });
    document.addEventListener('contextmenu', block);
    return () => {
      document.removeEventListener('touchmove', block);
      document.removeEventListener('gesturestart', block);
      document.removeEventListener('dblclick', block);
      document.removeEventListener('contextmenu', block);
    };
  }, [screen, paused, settingsOpen]);

  useEffect(() => { void accountService.initialize(); }, []);

  // Sync persisted settings to soundEngine & GameEngine
  const applySettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    soundEngine.setVolumes({
      masterVolume: next.masterVolume,
      musicVolume: next.musicVolume,
      sfxVolume: next.sfxVolume,
      voiceVolume: next.voiceVolume,
      muted: next.muted,
    });
    soundEngine.setNarration({ lang: next.narratorLang, commentator: next.commentator });
    engineRef.current?.applyGraphicsSettings(next.graphicsQuality, next.resolutionScale);
    engineRef.current?.setKeyBindings(next.keyBindings);
    engineRef.current?.setGamepadEnabled(next.gamepadEnabled);
    engineRef.current?.setComboAssist(next.comboAssist);
    engineRef.current?.setCalmEffects(next.calmEffects);
    document.documentElement.classList.toggle('ff-calm', next.calmEffects);
  }, []);

  // Mount isolated Three.js canvas once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    try {
      const engine = new GameEngine(el, (snapshot) => {
        setHud(snapshot);
        onlineSession.relayHud(snapshot);
      });
      engineRef.current = engine;
      setFightProbe(() => Boolean(engineRef.current?.inFightScreen));
      engine.onGraphicsLost = (lost) => setGraphicsLost(lost ? Date.now() : null);
      engine.onFatal = () => setEngineFatal(true);
      engine.onGameEvent = handleGameEvent;
      // online: o anfitrião aplica no 2P os comandos do convidado; o convidado desenha os retratos do anfitrião
      onlineSession.onWorld = (snap) => engineRef.current?.pushNetWorld(snap);
      onlineSession.onFx = (ev) => engineRef.current?.applyNetFx(ev);
      onlineSession.hostInput = {
        hold: (action, down) => engineRef.current?.triggerVirtualHold(1, action, down),
        press: (action: PressAction) => engineRef.current?.triggerVirtualPress(1, action),
        clear: () => ['left', 'right', 'up', 'down', 'guard'].forEach((a) => engineRef.current?.triggerVirtualHold(1, a, false)),
      };
      // Modo diagnóstico (?diag=1 ou F3): painel de desempenho e acesso ao motor para medições.
      const diag = new Diagnostics(() => engineRef.current);
      const exposeEngine = () => {
        (window as unknown as { __ffEngine?: GameEngine; __ffDiag?: Diagnostics }).__ffEngine = engine;
        (window as unknown as { __ffDiag?: Diagnostics }).__ffDiag = diag;
        (window as unknown as { __ffOnline?: typeof onlineSession }).__ffOnline = onlineSession;
      };
      if (import.meta.env.DEV) {
        exposeEngine();
        // só no modo de desenvolvimento: abre uma luta direto (gravação de trailer, testes visuais)
        (window as unknown as { __ffDevFight?: unknown }).__ffDevFight = (p1: FighterId, p2: FighterId, stage: StageId, mode: GameMode = 'cpu') => {
          setP1Id(p1);
          setP2Id(p2);
          setStageId(stage);
          setGameMode(mode);
          setPaused(false);
          setScreen('fight');
          engineRef.current?.startMatch(p1, p2, stage, mode, 'normal');
        };
        (window as unknown as { __ffDevScreen?: unknown }).__ffDevScreen = setScreen;
      }
      if (Diagnostics.wanted()) {
        exposeEngine();
        diag.start();
      }
      const onDiagKey = (ev: KeyboardEvent) => {
        if (ev.key !== 'F3') return;
        ev.preventDefault();
        exposeEngine();
        diag.toggle();
      };
      window.addEventListener('keydown', onDiagKey);

      const initial = loadSettings();
      soundEngine.setVolumes({
        masterVolume: initial.masterVolume,
        musicVolume: initial.musicVolume,
        sfxVolume: initial.sfxVolume,
        voiceVolume: initial.voiceVolume,
        muted: initial.muted,
      });
      soundEngine.setNarration({ lang: initial.narratorLang, commentator: initial.commentator });
      engine.applyGraphicsSettings(initial.graphicsQuality, initial.resolutionScale);
      engine.setKeyBindings(initial.keyBindings);
      engine.setGamepadEnabled(initial.gamepadEnabled);
      engine.setComboAssist(initial.comboAssist);
      engine.setCalmEffects(initial.calmEffects);
      document.documentElement.classList.toggle('ff-calm', initial.calmEffects);
      const startPf = platformState();
      engine.setPresentation(startPf.profile.framing[startPf.orientation], startPf.profile.quality);
      soundEngine.startMusic('theme', 1);

      return () => {
        window.removeEventListener('keydown', onDiagKey);
        diag.stop();
        soundEngine.stopAllVoices();
        soundEngine.stopMusic();
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      reportError('engine', err, 'Falha ao inicializar gráficos');
      setEngineFatal(true);
      return () => {};
    }
  }, []);

  // Track Fullscreen changes cleanly
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const root = containerRef.current ?? document.documentElement;
    if (!document.fullscreenElement) {
      root.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // Sync stage, fighters & showcase orbit with 3D background engine
  useEffect(() => {
    engineRef.current?.setStage(stageId);
  }, [stageId]);

  useEffect(() => {
    engineRef.current?.setFighters(p1Id, p2Id);
  }, [p1Id, p2Id]);

  useEffect(() => {
    engineRef.current?.setShowcaseOrbit(showcaseOrbit);
  }, [showcaseOrbit]);

  const openTitle = useCallback(() => {
    setArcadeRun(null);
    setArcadePick(false);
    setTutorial(null);
    setStoryChapter(null);
    setShowcaseOrbit(false);
    setPaused(false);
    setScreen('title');
    engineRef.current?.setScreenMode('title');
  }, []);

  const goToSelect = useCallback((mode: GameMode = 'cpu', arcade = false) => {
    setArcadePick(arcade && mode === 'cpu');
    setArcadeRun(null);
    setTutorial(null);
    // celular/tablet: entrar em tela cheia no toque do jogador (o navegador só permite com gesto)
    const st = platform.state;
    if (st.profile.ui === 'touch' && !st.standalone && !document.fullscreenElement) {
      document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
    }
    setStoryChapter(null);
    setGameMode(mode);
    setShowcaseOrbit(false);
    setPaused(false);
    setScreen('select');
    engineRef.current?.setScreenMode('select');
  }, []);

  const goToStages = useCallback(() => {
    setShowcaseOrbit(false);
    setScreen('stage');
    engineRef.current?.setScreenMode('select');
  }, []);

  const launchMatchIntro = useCallback(() => {
    // vozes começam a decodificar durante a apresentação, para a luta abrir sem engasgo
    soundEngine.preloadFighterVoices([p1Id, p2Id, 'narrator']);
    setShowcaseOrbit(false);
    setPaused(false);
    setScreen('vs');
  }, [p1Id, p2Id]);

  const beginFightEngine = useCallback(() => {
    recordedMatchRef.current = null;
    setShowcaseOrbit(false);
    setPaused(false);
    setScreen('fight');
    const diff = arcadeRun ? (arcadeRun.index === arcadeRun.ladder.length - 1 ? bumpDifficulty(arcadeRun.difficulty) : arcadeRun.difficulty) : difficulty;
    setMatchContext({ mode: gameMode, arcade: Boolean(arcadeRun), story: false, onlineRole: gameMode === 'online' ? 'host' : null });
    engineRef.current?.startMatch(p1Id, p2Id, stageId, gameMode, diff);
  }, [p1Id, p2Id, stageId, gameMode, difficulty, arcadeRun]);

  const closeLaunchInvite = useCallback(() => {
    setLaunchInvite(null);
    // tira o convite do endereço (recarregar a página volta ao menu normal)
    try {
      const u = new URL(location.href);
      u.searchParams.delete('convite');
      u.searchParams.delete('lancamento');
      history.replaceState(null, '', u.toString());
    } catch {
      /* sem histórico */
    }
  }, []);

  // ---------- Arcade (escada de 5 lutas + final do lutador) ----------
  const startArcade = useCallback((player: FighterId) => {
    let ladder = buildArcadeLadder(player, FIGHTER_LIST.map((f) => f.id));
    // testes (só em desenvolvimento): escada curta, mantendo o chefe no fim
    const testLen = import.meta.env.DEV ? (window as unknown as { __ffArcadeLength?: number }).__ffArcadeLength : undefined;
    if (testLen && testLen < ladder.length) ladder = ladder.slice(ladder.length - testLen);
    setArcadePick(false);
    setArcadeRun({ player, ladder, index: 0, difficulty });
    setP1Id(player);
    setGameMode('cpu');
    setShowcaseOrbit(false);
    setScreen('arcade');
    engineRef.current?.setScreenMode('select');
  }, [difficulty]);

  const arcadeFight = useCallback(() => {
    if (!arcadeRun) return;
    const opp = arcadeRun.ladder[arcadeRun.index];
    setP1Id(arcadeRun.player);
    setP2Id(opp);
    setStageId(HOME_STAGE[opp]);
    soundEngine.preloadFighterVoices([arcadeRun.player, opp, 'narrator']);
    setScreen('vs');
  }, [arcadeRun]);

  // venceu a luta da escada: próxima luta ou final
  useEffect(() => {
    if (!arcadeRun || screen !== 'fight' || hud?.phase !== 'matchOver' || hud.winnerIndex !== 0) return;
    const t = window.setTimeout(() => {
      const next = arcadeRun.index + 1;
      if (next >= arcadeRun.ladder.length) {
        recordArcadeClear(arcadeRun.player, arcadeRun.difficulty);
        engineRef.current?.setScreenMode('title');
        setScreen('arcadeEnd');
      } else {
        setArcadeRun({ ...arcadeRun, index: next });
        engineRef.current?.setScreenMode('select');
        setScreen('arcade');
      }
    }, 3600);
    return () => window.clearTimeout(t);
  }, [arcadeRun, screen, hud?.phase, hud?.winnerIndex]);

  // ---------- Tutorial guiado ----------
  const startTutorial = useCallback(() => {
    setArcadeRun(null);
    setArcadePick(false);
    setStoryChapter(null);
    setP1Id(TUTORIAL_FIGHTER);
    setP2Id(TUTORIAL_OPPONENT);
    setStageId('padaria');
    setGameMode('training');
    setPaused(false);
    setTutorial('active');
    setScreen('fight');
    setMatchContext({ mode: 'training', arcade: false, story: false, onlineRole: null });
    engineRef.current?.startMatch(TUTORIAL_FIGHTER, TUTORIAL_OPPONENT, 'padaria', 'training', 'normal');
  }, []);

  const finishTutorial = useCallback(() => {
    saveStore.update((d) => {
      d.tutorial.done = true;
      d.tutorial.best = Math.max(d.tutorial.best, LESSONS.length);
    });
    unlock('tutorial');
    setTutorial('done');
  }, []);

  // ---------- Modo História ----------
  const startStory = useCallback((chapter?: number) => {
    const idx = chapter ?? loadStoryProgress();
    setStoryChapter(idx);
    setPaused(false);
    setShowcaseOrbit(false);
    engineRef.current?.setScreenMode('title');
    soundEngine.startMusic('theme', 0.45);
    setScreen('story');
  }, []);

  const storyFight = useCallback(() => {
    if (storyChapter === null) return;
    const ch = STORY[storyChapter];
    if (!ch.fight) {
      // epílogo: história concluída, volta ao começo da próxima vez
      unlock('historia');
      saveStoryProgress(0);
      openTitle();
      return;
    }
    const { p1, p2, stage } = ch.fight;
    soundEngine.preloadFighterVoices([p1, p2, 'narrator']);
    setP1Id(p1);
    setP2Id(p2);
    setStageId(stage);
    setGameMode('cpu');
    recordedMatchRef.current = 'story';
    setMatchContext({ mode: 'cpu', arcade: false, story: true, onlineRole: null });
    setScreen('fight');
    engineRef.current?.startMatch(p1, p2, stage, 'cpu', difficulty);
  }, [storyChapter, difficulty, openTitle]);

  // venceu a luta do capítulo: salva e segue para o próximo quadrinho
  useEffect(() => {
    if (storyChapter === null || screen !== 'fight' || hud?.phase !== 'matchOver' || hud.winnerIndex !== 0) return;
    const t = window.setTimeout(() => {
      const next = Math.min(STORY.length - 1, storyChapter + 1);
      saveStoryProgress(next);
      startStory(next);
    }, 3800);
    return () => window.clearTimeout(t);
  }, [storyChapter, screen, hud?.phase, hud?.winnerIndex, startStory]);

  useEffect(() => {
    if (screen !== 'fight' || (gameMode !== 'cpu' && gameMode !== 'online') || hud?.phase !== 'matchOver' || recordedMatchRef.current) return;
    recordedMatchRef.current = `${Date.now()}-${hud.p1.id}-${hud.winnerIndex}`;
    const os = onlineSession.getSnapshot();
    const meGuest = gameMode === 'online' && os.role === 'guest';
    const mine = meGuest ? 1 : 0;
    const outcome = hud.winnerIndex === mine ? 'win' : hud.winnerIndex === null ? 'draw' : 'loss';
    void accountService.recordMatch(outcome, meGuest ? hud.p2.id : hud.p1.id, {
      mode: gameMode === 'online' ? 'online' : 'cpu',
      opponentFighter: meGuest ? hud.p1.id : hud.p2.id,
      opponentName: gameMode === 'online' ? (meGuest ? os.room?.host.nick : os.room?.guest?.nick) ?? null : null,
    });
  }, [screen, gameMode, hud]);

  // ---------- Online casual ----------
  const openOnline = useCallback(() => {
    setStoryChapter(null);
    setShowcaseOrbit(false);
    setPaused(false);
    setOnlineMenuOpen(false);
    setScreen('online');
    engineRef.current?.setRenderSuspended(false);
    engineRef.current?.setScreenMode('title');
  }, []);

  /** anfitrião: começa (ou recomeça) a luta com as escolhas da sala */
  const startOnlineEngine = useCallback((f: OnlineFight) => {
    recordedMatchRef.current = null;
    setOnlineMenuOpen(false);
    setPaused(false);
    setScreen('fight');
    setMatchContext({ mode: 'online', arcade: false, story: false, onlineRole: 'host' });
    engineRef.current?.startMatch(f.p1, f.p2, f.stage, 'online', 'normal');
  }, []);

  const hostStartOnline = useCallback(() => {
    if (!onlineSession.canStart()) return;
    const f = onlineSession.hostStartFight(false);
    if (!f) return;
    soundEngine.preloadFighterVoices([f.p1, f.p2, 'narrator']);
    setP1Id(f.p1);
    setP2Id(f.p2);
    setStageId(f.stage);
    setGameMode('online');
    setScreen('vs');
  }, []);

  useEffect(() => {
    onlineSession.onRematch = () => {
      const f = onlineSession.hostStartFight(true);
      if (!f) return;
      if (f.netcode === 'rollback') rollbackReady();
      else startOnlineEngine(f);
    };
    onlineSession.onFightEnd = (reason) => {
      engineRef.current?.stopRollback();
      setRbWaiting(false);
      setOnlineMenuOpen(false);
      setPaused(false);
      soundEngine.stopAllVoices();
      engineRef.current?.setRenderSuspended(false);
      engineRef.current?.setScreenMode('title');
      soundEngine.startMusic('theme', 0.8);
      if (reason) onlineSession.note(reason);
      setScreen('online');
    };
    return () => {
      onlineSession.onRematch = null;
      onlineSession.onFightEnd = null;
    };
  }, [startOnlineEngine, rollbackReady]);

  // link de convite (?sala=ABCD) abre direto a tela online
  useEffect(() => {
    if (inviteCode) setScreen('online');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // convidado: o anfitrião começou a luta
  useEffect(() => {
    const f = online.fight;
    if (online.role !== 'guest' || online.phase !== 'fight' || !f) return;
    if (f.netcode === 'rollback') {
      // rollback: o convidado roda a luta também; revanche começa direto, luta nova passa pela apresentação
      setGameMode('online');
      setOnlineMenuOpen(false);
      if (f.rematch) rollbackReady();
      else setScreen('vs');
      return;
    }
    if (f.rematch && screen === 'onlineGuest') return;
    // o convidado não monta cenário nem lutadores: a imagem vem do anfitrião
    setGameMode('online');
    setOnlineMenuOpen(false);
    setScreen(f.rematch ? 'onlineGuest' : 'vs');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online.fight?.seq, online.role, online.phase]);

  // convidado: desenha a luta no próprio aparelho, em modo espelho (o anfitrião manda o mundo a cada quadro)
  const mirrorSeqRef = useRef<number | null>(null);
  useEffect(() => {
    const f = online.fight;
    if (screen !== 'onlineGuest' || online.role !== 'guest' || !f) {
      if (screen !== 'onlineGuest') mirrorSeqRef.current = null;
      return;
    }
    if (mirrorSeqRef.current === f.seq) return;
    mirrorSeqRef.current = f.seq;
    engineRef.current?.setRenderSuspended(false);
    engineRef.current?.startMirrorMatch(f.p1, f.p2, f.stage);
  }, [screen, online.role, online.fight]);

  // anfitrião: liga o envio do mundo enquanto a luta online está na tela
  useEffect(() => {
    const on = screen === 'fight' && gameMode === 'online' && online.role === 'host' && online.fight?.netcode !== 'rollback';
    engineRef.current?.setNetHost(
      on ? { world: (snap) => onlineSession.sendWorld(snap), fx: (ev) => onlineSession.sendFx(ev) } : null
    );
  }, [screen, gameMode, online.role, online.fight?.netcode]);

  // convidado: grava o próprio resultado (ele é o 2P)
  useEffect(() => {
    const h = online.remoteHud;
    const f = online.fight;
    if (online.role !== 'guest' || !f || h?.phase !== 'matchOver' || guestRecordedRef.current === f.seq) return;
    guestRecordedRef.current = f.seq;
    if (h.winnerIndex !== null) recordResult(f.p2, h.winnerIndex === 1, true);
    void accountService.recordMatch(h.winnerIndex === 1 ? 'win' : h.winnerIndex === 0 ? 'loss' : 'draw', f.p2, {
      mode: 'online',
      opponentFighter: f.p1,
      opponentName: online.room?.host.nick ?? null,
    });
  }, [online.role, online.fight, online.remoteHud, online.room]);

  // ---------- Online com rollback: os dois aparelhos rodam a luta ----------
  const isRollbackFight = online.fight?.netcode === 'rollback';
  useEffect(() => {
    onlineSession.onRollbackGo = () => {
      const os = onlineSession.getSnapshot();
      const f = os.fight;
      const engine = engineRef.current;
      if (!f || !engine) return;
      const localIndex = os.role === 'guest' ? 1 : 0;
      soundEngine.preloadFighterVoices([f.p1, f.p2, 'narrator']);
      setP1Id(f.p1);
      setP2Id(f.p2);
      setStageId(f.stage);
      setGameMode('online');
      setPaused(false);
      setOnlineMenuOpen(false);
      setRbWaiting(false);
      recordedMatchRef.current = null;
      setMatchContext({ mode: 'online', arcade: false, story: false, onlineRole: os.role, local: localIndex });
      engine.setRenderSuspended(false);
      engine.startRollbackMatch(f.p1, f.p2, f.stage, localIndex, f.seed ?? 1, (m, reliable) => onlineSession.sendRb(m, reliable));
      onlineSession.onRollbackMsg = (m) => engine.rollbackReceive(m as Parameters<typeof engine.rollbackReceive>[0]);
      setScreen('fight');
    };
    return () => {
      onlineSession.onRollbackGo = null;
      onlineSession.onRollbackMsg = null;
    };
  }, []);

  const leaveOnlineFight = useCallback(() => {
    setOnlineMenuOpen(false);
    onlineSession.endFight('');
    if (onlineSession.getSnapshot().role === 'guest') {
      // o anfitrião confirma com "end"; enquanto isso já volta para a sala
      setScreen('online');
    }
  }, []);

  const togglePause = useCallback(() => {
    if (onlineSession.getSnapshot().phase === 'fight') {
      setOnlineMenuOpen((v) => !v);
      return;
    }
    setPaused((prev) => {
      const next = !prev;
      engineRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const toggleMute = useCallback(() => {
    applySettings({ ...settings, muted: !settings.muted });
  }, [settings, applySettings]);

  // Start/Options do controle pausa; app em segundo plano (trocou de aba, atendeu ligação) pausa sozinho
  const pauseStateRef = useRef({ screen, paused, gameMode, settingsOpen, togglePause });
  pauseStateRef.current = { screen, paused, gameMode, settingsOpen, togglePause };
  useEffect(() => {
    const engine = engineRef.current;
    if (engine) {
      engine.onPauseRequest = () => {
        const st = pauseStateRef.current;
        if (!st.settingsOpen && (st.screen === 'fight' || st.screen === 'onlineGuest')) st.togglePause();
      };
    }
    const onVisibility = () => {
      const st = pauseStateRef.current;
      if (document.hidden) {
        soundEngine.pauseMusic(true);
        if (st.screen === 'fight' && !st.paused && st.gameMode !== 'online' && onlineSession.getSnapshot().phase !== 'fight') st.togglePause();
      } else if (!st.paused) {
        soundEngine.pauseMusic(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (engine) engine.onPauseRequest = null;
    };
  }, []);

  // Global Fight Pause key listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen) return;
      if (screen === 'fight' || screen === 'onlineGuest') {
        if (e.code === 'Escape' || (e.code === 'KeyP' && gameMode !== 'versus')) {
          e.preventDefault();
          togglePause();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, gameMode, settingsOpen, togglePause]);

  const p1Spec = FIGHTERS[p1Id];
  const p2Spec = FIGHTERS[p2Id];
  const stageSpec = STAGES[stageId];
  const kb = settings.keyBindings;
  const padLabel = (b: Parameters<typeof buttonGlyph>[0]) =>
    buttonGlyph(b, inputFamily === 'playstation' ? 'playstation' : 'xbox');

  return (
    <div ref={containerRef} className="ff-app relative w-full h-full overflow-hidden bg-[#09070e]" data-screen={screen}>
      {/* Isolated 2.5D Three.js Stage + Fighters Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Atmospheric Ember Particles for Main Menu & Modes */}
      {(screen === 'title' || screen === 'modes') && (
        <AmbientParticles
          enabled={settings.graphicsQuality !== 'low'}
          accentColor={stageSpec.accentHex}
        />
      )}

      {/* MAIN MENU */}
      {screen === 'title' && !settingsOpen && (
        <MainMenu
          stageId={stageId}
          onChangeStage={setStageId}
          muted={settings.muted}
          onToggleMute={toggleMute}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onStartMode={(m) => goToSelect(m, m === 'cpu')}
          onStartTutorial={startTutorial}
          tutorialDone={saveData.tutorial.done}
          onOpenModes={() => setScreen('modes')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenExtras={() => setScreen('extras')}
          onOpenAccount={() => { setAccountOpen(true); void accountService.open(); }}
          onStartStory={() => startStory()}
          onOpenOnline={openOnline}
        />
      )}

      {/* ONLINE CASUAL: saguão e sala */}
      {screen === 'online' && !settingsOpen && (
        <OnlineScreen
          inviteCode={inviteCode}
          onInviteConsumed={() => {
            setInviteCode(null);
            try {
              const url = new URL(location.href);
              url.searchParams.delete('sala');
              history.replaceState(null, '', url.toString());
            } catch {
              /* ok */
            }
          }}
          onBack={openTitle}
          onHostStart={hostStartOnline}
          onOpenAccount={() => { setAccountOpen(true); void accountService.open(); }}
        />
      )}

      {/* ONLINE CASUAL: tela do convidado */}
      {screen === 'onlineGuest' && (
        <OnlineGuestView
          hud={online.remoteHud}
          settings={settings}
          pingMs={online.pingMs}
          rematch={online.rematch}
          hostNick={online.room?.host.nick ?? 'o anfitrião'}
          onToggleMute={toggleMute}
          onMenu={() => setOnlineMenuOpen((v) => !v)}
        />
      )}

      {/* GAME MODE SELECTION */}
      {screen === 'modes' && !settingsOpen && (
        <ModeSelectScreen
          onBack={openTitle}
          onSelectMode={(m) => goToSelect(m, m === 'cpu')}
          onStartTutorial={startTutorial}
          onOpenExtras={() => setScreen('extras')}
          onStartStory={() => startStory()}
        />
      )}

      {/* CHARACTER SELECTION */}
      {screen === 'select' && !settingsOpen && (
        <CharacterSelectScreen
          gameMode={gameMode}
          onChangeGameMode={setGameMode}
          difficulty={difficulty}
          onChangeDifficulty={setDifficulty}
          p1Id={p1Id}
          p2Id={p2Id}
          onSelectP1={setP1Id}
          onSelectP2={setP2Id}
          showcaseOrbit={showcaseOrbit}
          onToggleOrbit={() => setShowcaseOrbit((v) => !v)}
          muted={settings.muted}
          onToggleMute={toggleMute}
          onOpenSettings={() => setSettingsOpen(true)}
          onBack={openTitle}
          onProceedToStages={goToStages}
          arcadeLadder={arcadePick && gameMode === 'cpu'}
          onArcadeStart={startArcade}
          onChangeArcade={setArcadePick}
        />
      )}

      {/* STAGE SELECTION */}
      {screen === 'stage' && !settingsOpen && (
        <StageSelectScreen
          stageId={stageId}
          onSelectStage={setStageId}
          p1Id={p1Id}
          p2Id={p2Id}
          onBack={() => goToSelect(gameMode)}
          onStartMatch={launchMatchIntro}
        />
      )}

      {/* MATCH INTRODUCTION VS SPLASH */}
      {screen === 'vs' && (
        <MatchIntroOverlay
          p1Id={online.role === 'guest' && online.fight ? online.fight.p1 : p1Id}
          p2Id={online.role === 'guest' && online.fight ? online.fight.p2 : p2Id}
          stageId={online.role === 'guest' && online.fight ? online.fight.stage : stageId}
          gameMode={gameMode}
          onComplete={() => {
            if (gameMode !== 'online') {
              beginFightEngine();
              return;
            }
            const os = onlineSession.getSnapshot();
            if (os.phase !== 'fight') {
              setScreen('online');
              return;
            }
            if (os.fight?.netcode === 'rollback') rollbackReady();
            else if (os.role === 'guest') setScreen('onlineGuest');
            else beginFightEngine();
          }}
        />
      )}

      {/* EXTRAS GALLERY */}
      {screen === 'extras' && !settingsOpen && (
        <ExtrasScreen onBack={openTitle} />
      )}

      {/* MODO HISTÓRIA */}
      {screen === 'story' && storyChapter !== null && !settingsOpen && (
        <StoryPlayer
          key={storyChapter}
          chapter={STORY[storyChapter]}
          volume={settings.muted ? 0 : settings.masterVolume * settings.voiceVolume}
          onDone={storyFight}
          onExit={openTitle}
        />
      )}

      {/* FIGHTING HUD */}
      {screen === 'fight' && hud && (
        <FightHud
          hud={hud}
          meSlot={gameMode === 'online' && isRollbackFight && online.role === 'guest' ? 'p2' : 'p1'}
          gameMode={gameMode}
          muted={settings.muted}
          hudScale={settings.hudScale}
          keyBindings={settings.keyBindings}
          touchScale={settings.touchScale}
          touchOpacity={settings.touchOpacity}
          touchLefty={settings.touchLefty}
          calmEffects={settings.calmEffects}
          bigBanners={settings.bigBanners}
          onToggleMute={toggleMute}
          onPause={togglePause}
          onSkipIntro={() => engineRef.current?.skipIntro()}
          onVirtualHold={(p, act, down) => engineRef.current?.triggerVirtualHold(p, act, down)}
          onVirtualPress={(p, act) => engineRef.current?.triggerVirtualPress(p, act)}
          rematchState={gameMode === 'online' ? online.rematch : undefined}
          onRematch={gameMode === 'online' ? () => onlineSession.requestRematch() : storyChapter !== null ? storyFight : beginFightEngine}
          onBackToSelect={gameMode === 'online' ? () => onlineSession.endFight('') : storyChapter !== null ? openTitle : () => goToSelect(gameMode)}
          onTrainingOptions={(o) => engineRef.current?.setTrainingOptions(o)}
          onTrainingReset={(c) => engineRef.current?.resetTraining(c)}
          tutorialActive={tutorial === 'active'}
        />
      )}

      {/* TUTORIAL GUIADO */}
      {screen === 'fight' && tutorial === 'active' && hud?.training && hud.phase === 'fighting' && !paused && (
        <TutorialOverlay
          training={hud.training}
          keyBindings={settings.keyBindings}
          onOptions={(o) => engineRef.current?.setTrainingOptions(o)}
          onReset={(c) => engineRef.current?.resetTraining(c)}
          onFinish={finishTutorial}
          onExit={openTitle}
        />
      )}
      {tutorial === 'done' && (
        <TutorialDone
          onArcade={() => goToSelect('cpu', true)}
          onTraining={() => {
            setTutorial(null);
            goToSelect('training');
          }}
          onMenu={openTitle}
        />
      )}

      {/* ARCADE: escada entre as lutas e final */}
      {screen === 'arcade' && arcadeRun && (
        <ArcadeLadderScreen
          player={arcadeRun.player}
          ladder={arcadeRun.ladder}
          index={arcadeRun.index}
          difficulty={arcadeRun.difficulty}
          onContinue={arcadeFight}
          onQuit={openTitle}
        />
      )}
      {screen === 'arcadeEnd' && arcadeRun && <ArcadeEndingScreen fighter={arcadeRun.player} onDone={openTitle} />}

      {/* PAUSE MODAL */}
      {screen === 'fight' && paused && !settingsOpen && (
        <div data-ff-layer="2" className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4 animate-screen-in">
          <div className={`bg-[#100d18] border-2 border-amber-400/50 p-6 w-full shadow-2xl ff-chamfer max-h-[94vh] overflow-y-auto ${moveListOpen ? 'max-w-2xl' : 'max-w-md'}`}>
            <h2 className="font-display font-extrabold text-4xl text-white text-center leading-none">
              JOGO PAUSADO
            </h2>
            <p className="text-xs text-stone-400 text-center mt-1">
              {p1Spec.name} vs {p2Spec.name} · {stageSpec.name}
            </p>

            {moveListOpen ? (
              <div className="mt-4">
                <MoveList fighterId={p1Id} keyBindings={kb} />
              </div>
            ) : (
            <div className="mt-4 bg-[#171222] border border-white/10 p-3 text-xs text-stone-300 space-y-1.5">
              {inputFamily === 'xbox' || inputFamily === 'playstation' ? (
                <div data-testid="pause-pad-controls">
                  <strong className="text-amber-300">1P:</strong> Analógico/✚ Mover · {padLabel('jump')} Pular · {padLabel('light')} Leve · {padLabel('heavy')} Forte · {padLabel('special')} Especial · {padLabel('subSpecial')} Sub · {padLabel('grab')} Agarrar · {padLabel('guard')} Defesa
                </div>
              ) : (
              <div>
                <strong className="text-amber-300">1P:</strong> {formatKeyCode(kb.left)}/{formatKeyCode(kb.right)} Mover · {formatKeyCode(kb.up)}/Espaço Pular · {formatKeyCode(kb.down)} Agachar · {formatKeyCode(kb.light)} Leve · {formatKeyCode(kb.heavy)} Forte · {formatKeyCode(kb.special)} Especial · ↓+{formatKeyCode(kb.special)} Sub · {formatKeyCode(kb.guard)} Defesa
              </div>
              )}
              {gameMode === 'versus' && (
                <div>
                  <strong className="text-sky-300">2P:</strong> ←/→ Mover · ↑ Pular · ↓ Agachar · U/Num1 Leve · P/Num2 Forte · Num3 Especial · O/Num4 Defesa
                </div>
              )}
            </div>
            )}
            <InputHints className="mt-3 justify-center" items={[['nav', 'Navegar'], ['confirm', 'Escolher'], ['back', 'Continuar']]} />

            <div className="grid grid-cols-2 gap-2.5 mt-5">
              <button
                type="button"
                onClick={togglePause}
                data-ff-autofocus
                data-ff-back
                className="col-span-2 py-2.5 min-h-[44px] bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm cursor-pointer ff-chamfer-sm"
              >
                Continuar Luta
              </button>
              <button
                type="button"
                onClick={() => setMoveListOpen((v) => !v)}
                className="col-span-2 py-2.5 min-h-[42px] bg-[#1a1526] hover:bg-[#251e36] border border-amber-300/30 text-amber-200 font-semibold text-sm cursor-pointer"
              >
                {moveListOpen ? 'Fechar Lista de Golpes' : 'Lista de Golpes'}
              </button>
              <button
                type="button"
                onClick={beginFightEngine}
                className="py-2.5 min-h-[42px] bg-[#1a1526] hover:bg-[#251e36] border border-white/10 text-stone-100 font-semibold text-sm cursor-pointer"
              >
                Reiniciar Round
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="py-2.5 min-h-[42px] bg-[#1a1526] hover:bg-[#251e36] border border-white/10 text-amber-300 font-semibold text-sm cursor-pointer"
              >
                Configurações
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaused(false);
                  goToSelect(gameMode);
                }}
                className="py-2.5 min-h-[42px] bg-[#1a1526] hover:bg-[#251e36] border border-white/10 text-stone-100 font-semibold text-sm cursor-pointer"
              >
                Trocar Lutadores
              </button>
              <button
                type="button"
                onClick={openTitle}
                className="py-2.5 min-h-[42px] bg-[#14101d] hover:bg-[#20192e] border border-white/10 text-stone-300 text-xs font-semibold cursor-pointer"
              >
                Menu Principal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MENU DA LUTA ONLINE (não pausa: a luta segue para os dois) */}
      {onlineMenuOpen && (screen === 'fight' || screen === 'onlineGuest') && (
        <div data-ff-layer="2" className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className="ff-chamfer w-full max-w-sm border-2 border-amber-400/50 bg-[#100d18] p-6 text-center">
            <h2 className="font-display text-3xl font-extrabold text-white">LUTA ONLINE</h2>
            <p className="mt-1 text-xs text-stone-400">O jogo não pausa no online — a luta continua enquanto este menu está aberto.</p>
            <div className="mt-5 grid gap-2.5">
              <button type="button" onClick={() => setOnlineMenuOpen(false)} data-ff-autofocus data-ff-back className="min-h-[44px] bg-amber-400 font-bold text-stone-950">
                Voltar para a luta
              </button>
              <button type="button" onClick={leaveOnlineFight} className="min-h-[42px] border border-white/15 bg-[#1a1526] text-sm font-semibold">
                Encerrar e voltar à sala
              </button>
              <button type="button" onClick={() => setSettingsOpen(true)} className="min-h-[42px] border border-white/15 bg-[#1a1526] text-sm font-semibold text-amber-300">
                Configurações
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onUpdate={applySettings}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} />}
      <AchievementToasts />
      <SecretFightersUnlocked />
      {rbWaiting && screen === 'fight' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70" role="status" data-testid="rb-waiting">
          <div className="border-2 border-amber-400/50 bg-[#100d18] px-6 py-4 text-center">
            <div className="font-display text-2xl font-extrabold text-white">Esperando o outro jogador…</div>
            <div className="mt-1 text-xs text-stone-400">Conexão rollback · os dois aparelhos rodam a luta</div>
          </div>
        </div>
      )}
      {(graphicsLost !== null || engineFatal) && (
        <RecoveryOverlay
          kind={engineFatal ? 'fatal' : 'graphics'}
          since={graphicsLost ?? Date.now()}
          onMenu={() => {
            setEngineFatal(false);
            setGraphicsLost(null);
            reloadToMenu();
          }}
        />
      )}
      {bootIntro && <BootIntro onDone={() => setBootIntro(false)} />}
      {launchInvite && screen === 'title' && (
        <LaunchInviteScreen
          invite={launchInvite}
          onPlay={() => {
            const inv = launchInvite;
            closeLaunchInvite();
            if (inv.kind === 'guest') startArcade(inv.guest.id);
            else setScreen('modes');
          }}
          onMenu={closeLaunchInvite}
        />
      )}
    </div>
  );
}
