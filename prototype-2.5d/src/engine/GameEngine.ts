import { getModel, modelHeight, preloadModels, type ModelName } from './models3d';
import * as THREE from 'three';
import { DesktopProfile, FightFraming, platform } from '../platform/platform';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  FIGHTERS,
  FIGHTER_BARKS,
  FighterId,
  FORMS,
  FormId,
  MoveSpec,
  pickIntroDialogue,
} from '../data/fighters';
import {
  DEFAULT_KEY_BINDINGS,
  GraphicsQuality,
  Player1KeyBindings,
  ResolutionScale,
  loadSettings,
} from '../data/settings';
import { frameAdvantage, lowMoves, moveFrames, DEFAULT_HITSTUN, GRAB_MOVE } from '../data/commands';
import { CHAR_SPRITE_SCALE } from '../data/spriteAtlas';
import { FUN_LINES, type FunTrigger } from '../data/funLines';
import { COUPLE_CHANCE, coupleKeys, isSpouse, type CoupleTrigger } from '../data/couples';
import { BANTER, findBanter } from '../data/banter';
import { fitsAudience, genderedKey } from '../data/family';
import { INTRO_DUR } from '../data/introDur';
import { BORDOES, PRAYER, igKey, igrejaDur, isBatizado, isFeminino, type IgrejaKey } from '../data/igreja';
import { assetUrl } from '../assetUrl';
import { STAGES, StageId } from '../data/stages';
import { type AnnouncerKey, type CommentKind, type FunSfx, CastVoiceEvent, STAGE_MUSIC, castKey, castKeyVariant, clipText, hasClip, soundEngine } from './audio';
import {
  AnimState,
  CharacterRig,
  animateCharacterRig,
  applyRigFormAndFlash,
  applyStageLightingToRig,
  BLESS_HEX,
  buildCharacterRig,
  releaseUnusedFighterAtlases,
  setAtlasProfile,
  setAtlasLowMemory,
  hasAnim,
  configureSpriteTexture,
} from './characterBuilder';
import { familReactPose, prepareFamilReact } from './finishers/familReact';
import { createContactShadowTexture } from './proceduralTextures';
import {
  ProjectileKind,
  buildBurstMesh,
  buildCameoMesh,
  buildProjectileMesh,
  buildPopText,
  setProjectileFacing,
  updateCameoVisual,
} from './propsBuilder';
import { BuiltStage, buildStage } from './stageBuilder';
import { AiWorld, FighterAI, HoldAction } from './ai/FighterAI';
import { DASH_COOLDOWN, DASH_TAP_WINDOW, PERFECT_GUARD_STUN, PERFECT_GUARD_WINDOW, moveStyle } from '../data/balance';
import { PadReader, connectedPads } from '../input/gamepad';
import { reportError } from '../services/errorLog';
import { HitEffects } from './fx/HitEffects';
import { frameFight } from './camera/fightCamera';
import { FxEvent, NetFighter, SnapshotBuffer, WorldSnap, packFighter } from './net/worldSync';
import { gpuProfile, markGpuReset } from '../platform/gpuProfile';
import { FAMILIALITIES, FamilView, preloadFamilModels, resetFamilLook, type FamilSimCtx, FAMIL_BEATS, familSlowAt, familHitCount, familPunch } from './finishers/familialities';
import { EMPTY_INPUT, HOLD_BITS, PRESS_BITS, RollbackSession, stableHash, type HoldName, type InputFrame, type PressName, type RollbackMsg } from './net/rollback';

/** Som desligado durante a re-simulação do rollback (o quadro refeito não toca de novo). */
const MUTED_SOUND = new Proxy({} as typeof soundEngine, { get: () => () => false });

/** Campos da simulação (fora os lutadores e entidades) que entram no estado salvo do rollback. */
/** Tempos (s) do anúncio do narrador na abertura: nome 1 → "versus" → nome 2 → ("couple fight!"). */
const INTRO_ANNOUNCE = { versus: 0.95, p2: 1.75, end: 2.75, coupleExtra: 1.1 };

/** Arco do nocaute/arremesso (velocidades iniciais; o chão e a gravidade de cada lutador fazem o resto). */
const KO_LAUNCH = { vx: 6.2, vy: 8.6 };
/** Agarrão: distância (m) em que a vítima fica presa na frente de quem agarrou. */
const GRAB_HOLD_DIST = 0.85;
/** Caído: tempo mínimo no chão (s) antes de levantar. */
const KD_GROUND_MIN = 0.45;

/** Tempo (s) que a contagem de combo fica viva depois de um acerto. */
const COMBO_RESET_TIME = 1.4;
/** Logo depois de acertar (s), Trás + Leve ainda é o Leve do combo, não o golpe cômico. */
const GAG_COMBO_LOCK = 0.4;

const SIM_KEYS = [
  'matchPhase', 'phaseTimer', 'roundNumber', 'roundTimer', 'lastCountdownSec', 'bannerText', 'winnerIndex',
  'finishTimer', 'finishWinner', 'finishGagUsed', 'introIndex', 'introLineTimer', 'introPreroll', 'hitstopTimer', 'superTimer',
  'superDuration', 'superFocusX', 'slowmoTimer', 'superCutin', 'superCutinTimer', 'superKey', 'worldTime',
  'netIdSeq', 'perfectRounds', 'rngState', 'flashKey', 'familId', 'familT', 'familWinner',
] as const;
/** Campos que só mudam a fala/legenda (escolhas aleatórias de voz): fora da soma de verificação. */
const COSMETIC_FIGHTER_KEYS = new Set(['bark', 'barkTimer', 'barkVoicedAt', 'lastFunKey']);

export interface SimState {
  s: Record<string, unknown>;
  f: Record<string, unknown>[];
  pr: Record<string, unknown>[];
  cm: Record<string, unknown>[];
}

const copy = <T,>(v: T): T => (v === null || typeof v !== 'object' ? v : structuredClone(v));
import {
  BASE_SPRITE_SCALE,
  BoxFighter,
  COUNTER_DAMAGE_MUL,
  COUNTER_STUN_MUL,
  GRAB_RANGE,
  GRAB_TECH_WINDOW,
  canBeGrabbed,
  hitbox,
  hurtbox,
  isCounterHitState,
  overlaps,
} from './combat/boxes';
import {
  ATTACKER_PUSHBACK_RANGE,
  ATTACKER_PUSHBACK_RATIO,
  BLOCK_PUSH_RATIO,
  METER_GAIN,
  hitDamage,
  resolveGuard,
  stunDuration,
} from './combat/rules';
import {
  EX_ARMOR,
  FAMILY_MODE,
  FREE_PROJECTILE,
  FREE_SPECIAL,
  FURIA_HP,
  METER_MAX,
  POWER_COST,
  POWER_NAMES,
  POWER_SEQ,
  SUPER_INVULN,
  type PowerKind,
} from './combat/power';

export type ScreenMode = 'title' | 'select' | 'fight';
/** online = 2P controlado pela rede (P2 só por entradas virtuais vindas do convidado) */
export type GameMode = 'cpu' | 'versus' | 'training' | 'online';
export type CpuDifficulty = 'easy' | 'normal' | 'hard';
/** Juraci: tempo até soltar o bolo no Super Bolo de Cenoura (pega o bolo, gira e arremessa) */
const JURACI_THROW_AT = 0.42;

/** objetos 3D que esta dupla pode usar (golpe cômico, bolo da Juraci, troféu): baixa só eles */
const GAG_MODEL: Partial<Record<string, ModelName>> = { chinelo: 'chinelo', pizza: 'pizza', panela: 'panela', arroz: 'arroz', controle: 'controle' };
function matchModels(p1: FighterId, p2: FighterId): ModelName[] {
  const out = new Set<ModelName>(['trofeu']);
  for (const id of [p1, p2]) {
    const gag = FIGHTERS[id].moves.gag?.finisher;
    const m = gag ? GAG_MODEL[gag] : undefined;
    if (m) out.add(m);
    if (id === 'juraci') out.add('bolo');
  }
  return [...out];
}

/** palavras flutuando na luta (onomatopeias): desligadas, o foco é a luta */
const POP_TEXTS = false;

/** calçado de cada um (som do passo): chinelo em casa para os avós, tênis para a turma, sapato */
const FOOTWEAR: Partial<Record<FighterId, 'heel' | 'sandal' | 'bare' | 'sneaker' | 'shoe'>> = {
  juraci: 'sandal',
  dada: 'sandal',
  alana: 'sneaker',
  mateus: 'sneaker',
  davi: 'sneaker',
  paula: 'sandal',
  daniel: 'bare',
  franciely: 'sneaker',
  gabi: 'sneaker',
  tainara: 'sneaker',
};

export interface HudFighterSnapshot {
  id: FighterId;
  name: string;
  hp: number;
  maxHp: number;
  trailHp: number;
  meter: number;
  form: FormId;
  formLabel: string;
  formTimeLeft: number;
  comboCount: number;
  /** dano somado do combo em andamento (contador de fliperama) */
  comboDamage: number;
  /** Fúria da Família disponível (vida baixa, ainda não usada) */
  furiaReady?: boolean;
  /** Modo Família ligado (s restantes) */
  familyTimer?: number;
  roundsWon: number;
  bark: string | null;
}

export type PressAction =
  | 'light'
  | 'heavy'
  | 'special'
  | 'subSpecial'
  | 'jump'
  | 'taunt'
  | 'grab'
  | 'dash'
  | 'backdash'
  // Escala de Poder (o jogador chega neles por direção + botão; a CPU aperta direto)
  | 'super2'
  | 'supremo'
  | 'furia'
  | 'familyMode'
  | 'rush'
  | 'projectile'
  | 'antiAir';
export type TrainingDummy = 'stand' | 'crouch' | 'jump' | 'guard' | 'guardAfterHit' | 'cpu';
export interface TrainingOptions {
  dummy: TrainingDummy;
  /** vida volta ao máximo quando o combo termina */
  refill: boolean;
  /** barra de especial sempre cheia */
  infiniteMeter: boolean;
  /** painel de dados (frames, dano, entradas) */
  showData: boolean;
  /** desenha hurtbox (azul), hitbox (vermelho) e agarrão (amarelo) */
  showBoxes?: boolean;
}
export interface TrainingSnapshot {
  options: TrainingOptions;
  lastMove: { name: string; startup: number; active: number; recovery: number; damage: number; onBlock: number; onHit: number } | null;
  lastResult: { kind: 'hit' | 'block'; advantage: number } | null;
  combo: { hits: number; damage: number };
  best: { hits: number; damage: number };
  inputs: { id: number; dir: string; button: PressAction }[];
  done: string[];
}

/** Acontecimentos da luta, para progressão (conquistas, estatísticas), tutorial e desafios. */
export type GameEvent =
  | { type: 'hit'; attacker: 0 | 1; fighter: FighterId; blocked: boolean; counter: boolean; combo: number; command: string | null; low: boolean; damage: number; chain: string[] }
  | { type: 'special'; who: 0 | 1; fighter: FighterId; sub: boolean }
  | { type: 'pray'; who: 0 | 1; fighter: FighterId }
  | { type: 'taunt'; who: 0 | 1; fighter: FighterId }
  | { type: 'grabTech'; who: 0 | 1 }
  | { type: 'humiliation'; winner: 0 | 1 }
  | { type: 'round'; winner: 0 | 1 | null; perfect: boolean; timeout: boolean }
  | { type: 'match'; winner: 0 | 1; p1: FighterId; p2: FighterId; mode: GameMode; difficulty: CpuDifficulty; perfectRounds: number };

export interface HudSnapshot {
  phase: 'intro' | 'banner' | 'fighting' | 'ko' | 'matchOver';
  bannerText: string;
  roundNumber: number;
  timer: number;
  winnerIndex: 0 | 1 | null;
  /** canSkip=false no online com rollback (os dois aparelhos seguem o mesmo tempo da apresentação) */
  introLine: { speaker: 'p1' | 'p2'; name: string; text: string; canSkip?: boolean; announcer?: boolean } | null;
  p1: HudFighterSnapshot;
  p2: HudFighterSnapshot;
  /** Cena de especial (cut-in): quem soltou, nome do golpe; key muda a cada especial. */
  superCutin: { slot: 'p1' | 'p2'; fighterId: FighterId; name: string; move: string; full: boolean; key: number } | null;
  /** Escala de Poder: escurecer a tela durante Super 2, Supremo e Fúria */
  powerCine?: { key: number; kind: 'super2' | 'supremo' | 'furia' } | null;
  /** golpe cinematográfico em andamento: faixas pretas de cinema na tela */
  cinematic: boolean;
  /** TERMINA ELE!: quem pode aplicar a FAMILIALITY (botão no lugar dos comandos) */
  finish?: { slot: 'p1' | 'p2' } | null;
  /** FAMILIALITY em andamento: nome da cena e de quem é */
  familiality?: { who: FighterId; name: string; key: number; hit?: number } | null;
  /** legenda do comentarista (some sozinha) */
  commentary?: { text: string; key: number } | null;
  /** muda a cada flash branco de tela (selfie) */
  flashKey: number;
  /** muda a cada nocaute (clarão de cinema; 2 = o que decide a partida) */
  koFlash?: { key: number; big: boolean } | null;
  /** só no modo treino */
  training: TrainingSnapshot | null;
}

interface FighterRuntime {
  index: 0 | 1;
  id: FighterId;
  rig: CharacterRig;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  trailHp: number;
  maxHp: number;
  meter: number;
  form: FormId;
  formTimer: number;
  nextCarlosForm: 'gordao' | 'crente';
  state: 'idle' | 'move' | 'crouch' | 'guard' | 'attack' | 'hitstun' | 'blockstun' | 'knockdown' | 'transform' | 'victory';
  stateTimer: number;
  activeMove: MoveSpec | null;
  activeMoveAnim?: string;
  moveElapsed: number;
  moveHitConnected: boolean;
  bufferedAttack: 'light' | 'medium' | 'heavy' | 'combo' | null;
  comboCount: number;
  comboResetTimer: number;
  roundsWon: number;
  bark: string | null;
  barkTimer: number;
  /** Quando a última fala com áudio foi mostrada (texto e som sempre juntos). */
  barkVoicedAt?: number;
  dogCooldown: number;
  slipTimer: number;
  hitInvuln: number;
  daviIdleTime: number;
  daviVoiceCooldown: number;
  daviSpecialCooldown: number;
  /** Super Bundada: onda de impacto já disparada neste golpe */
  bundadaFxDone?: boolean;
  /** especial do adversário em andamento: não consegue defender, só atacar (estilo Mortal Kombat) */
  noGuardTimer: number;
  tauntCooldown: number;
  lowHpSaid: boolean;
  /** golpes do combo atual (só os que entraram com o adversário atordoado), para os desafios */
  chainIds?: string[];
  /** último especial (para os desafios reconhecerem o acerto do especial, mesmo por projétil) */
  specialTag?: { id: 'special' | 'subSpecial'; until: number };
  lastFunKey?: string;
  /** duração do atordoamento atual (vem do golpe que acertou) */
  stunDuration: number;
  /** botão apertado enquanto ocupado: sai assim que der (até 0,15 s) */
  inputBuffer: { action: PressAction; t: number } | null;
  /** comando da Lista de Golpes que está saindo agora */
  commandId: string | null;
  /** defendeu agachado (golpe baixo) */
  lowGuard: boolean;
  /** foi agarrado: janela (s) para escapar apertando Leve ou Forte */
  grabTech: number;
  /** segurando o adversário no agarrão (s até arremessar) */
  grabHold: number;
  /** CPU agarrada: momento (stateTimer) em que ela aperta para escapar, ou -1 */
  grabEscapeAt: number;
  /** caído: tempo (s) já no chão (a queda pode ser no ar, arremessado ou nocauteado) */
  downTime: number;
  /** caído: já quicou uma vez no chão */
  kdBounced: boolean;
  /** batizado(a): já orou neste round (uma oração por round) */
  prayUsed?: boolean;
  /** Escala de Poder: sequência de super nível 2/Supremo/Fúria em andamento */
  powerSeq?: { kind: PowerKind; t: number; step: number } | null;
  /** Fúria da Família já usada nesta partida */
  furiaUsed?: boolean;
  /** Modo Família (s restantes) */
  familyTimer?: number;
  /** armadura do Especial Turbinado (s restantes) */
  armorTimer?: number;
  /** espera do projétil grátis (s) */
  projCooldown?: number;
  /** bênção da oração: segundos restantes (dano ×1,2, sofre ×0,8, aura dourada) */
  blessTimer?: number;
  /** a luz/pomba desta oração já desceu */
  prayFxDone?: boolean;
  /** corrida/recuo em andamento: segundos restantes, direção no mundo e velocidade */
  dashTimer: number;
  dashTotal: number;
  dashDir: 1 | -1;
  dashSpeed: number;
  /** corrida para frente (true) ou recuo (false) */
  dashFwd: boolean;
  dashCooldown: number;
  /** leitura de toques (para a corrida e a defesa perfeita): direção segurada no quadro anterior */
  prevHoldDir: -1 | 0 | 1;
  lastTapDir: -1 | 0 | 1;
  lastTapAt: number;
  prevGuardHeld: boolean;
  /** quando apertou Defesa ou Trás pela última vez (relógio da luta) */
  guardEdgeAt: number;
}

interface ActiveProjectile {
  netId?: number;
  mesh: THREE.Group;
  kind: ProjectileKind;
  ownerIndex: 0 | 1;
  facing: 1 | -1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  knockdown: boolean;
  radius: number;
  life: number;
  gravity: number;
  /** segundos até sair da mão do dono (rajada); enquanto > 0 fica invisível e parado */
  delay?: number;
  /** chinelo bumerangue: segundos de voo até voltar */
  boomerang?: number;
  returned?: boolean;
  age?: number;
  /** panela: ao sair, nasce em cima da cabeça do alvo */
  dropOnTarget?: boolean;
}

interface PopText {
  sprite: THREE.Sprite;
  life: number;
}

interface ActiveCameo {
  netId?: number;
  anim?: string;
  age?: number;
  hitAt?: number;
  /** direção em que entrou (para virar e ir embora) */
  dir?: 1 | -1;
  /** Dadá já se despediu ("Deus abençoe!") */
  saidBye?: boolean;
  mesh: THREE.Group;
  kind: 'dog' | 'dada' | 'kid';
  ownerIndex: 0 | 1;
  x: number;
  vx: number;
  damage: number;
  hitDone: boolean;
  life: number;
  wetZoneX?: number;
}

const ARENA_HALF_W = 7.4;
const MAX_HP = 1000;

/**
 * Pausa do impacto (hitstop) por força do golpe, como nos clássicos: leve ~4 quadros, médio ~5,
 * forte ~7, derrubada ~8. Congela os dois lutadores, então não muda vantagem de quadros.
 */
function impactStop(hitstop: number, heavy: boolean, knockdown: boolean): number {
  const byClass = knockdown ? 0.13 : heavy ? 0.11 : hitstop >= 0.058 ? 0.085 : 0.065;
  return Math.max(hitstop, byClass);
}

export class GameEngine {
  private container: HTMLElement;
  private resizeObserver: ResizeObserver | null = null;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private shadowTex: THREE.Texture;
  private currentStage: BuiltStage | null = null;
  private currentStageId: StageId = 'bar';

  private screenMode: ScreenMode = 'title';
  /** a luta está na tela (o controle e as setas são do motor) */
  public get inFightScreen(): boolean {
    return this.screenMode === 'fight';
  }
  private gameMode: GameMode = 'cpu';
  private difficulty: CpuDifficulty = 'normal';
  private paused = false;
  private trainingOpts: TrainingOptions = { dummy: 'stand', refill: true, infiniteMeter: true, showData: true };
  private trainingStats = {
    lastMove: null as TrainingSnapshot['lastMove'],
    lastResult: null as TrainingSnapshot['lastResult'],
    combo: { hits: 0, damage: 0 },
    best: { hits: 0, damage: 0 },
    done: new Set<string>(),
  };
  private inputLog: TrainingSnapshot['inputs'] = [];
  private inputSeq = 0;
  private trainingCalm = 0;
  private dummyGuardTimer = 0;
  private dummyJumpTimer = 0;

  private p1Id: FighterId = 'pedro';
  private p2Id: FighterId = 'paula';
  private fighters: [FighterRuntime, FighterRuntime] | null = null;

  private projectiles: ActiveProjectile[] = [];
  // ---- online: anfitrião manda retratos do mundo; convidado desenha em modo espelho
  private netSeq = 0;
  private netIdSeq = 0;
  private doves: { sprite: THREE.Sprite; ownerIndex: 0 | 1; x: number; y: number; age: number }[] = [];
  private doveTex: THREE.Texture | null = null;
  private netHost: { world: (s: WorldSnap) => void; fx: (e: FxEvent) => void } | null = null;
  private mirror = false;
  private mirrorBuf = new SnapshotBuffer();
  private mirrorProj = new Map<number, { mesh: THREE.Group; kind: ProjectileKind }>();
  private mirrorCameo = new Map<number, { mesh: THREE.Group; kind: 'dog' | 'dada' | 'kid' }>();
  private mirrorFlash = [0, 0];
  private popTexts: PopText[] = [];
  /** conversa no meio da luta: de vez em quando alguém solta uma das falas reais */
  private chatterTimer = 14;
  private flashKey = 0;
  private cameos: ActiveCameo[] = [];
  /** faíscas, corações e estouros de impacto (engine/fx/HitEffects.ts) */
  private fx!: HitEffects;
  private fxKeepAlive: THREE.Group | null = null;

  private matchPhase: 'intro' | 'banner' | 'fighting' | 'ko' | 'matchOver' = 'intro';
  private phaseTimer = 0;
  private roundNumber = 1;
  private roundTimer = 99;
  private lastCountdownSec = 99;
  private bannerText = 'ROUND 1';
  private winnerIndex: 0 | 1 | null = null;

  private introQueue: Array<{ speaker: 'p1' | 'p2'; text: string; clip?: { who: FighterId; key: string; dur: number } }> = [];
  /** Humilhação: depois do nocaute que decide a partida, o vencedor tem alguns segundos para o golpe cômico */
  private finishTimer = 0;
  private finishWinner: 0 | 1 | null = null;
  private finishGagUsed = false;
  private introIndex = 0;
  private introLineTimer = 0;
  /** Narrador anunciando o confronto antes das falas ("JURACI! VERSUS! DAVI!"). Estado da simulação. */
  private introPreroll = 0;
  private introPrerollTotal = 0;

  private hitstopTimer = 0;
  /** Câmera do especial: aproxima de quem soltou o golpe enquanto o jogo congela. */
  private superTimer = 0;
  private superDuration = 0;
  private superFocusX = 0;
  /** câmera de golpe de finalização: aproxima baixo, entre o atacante e o alvo */
  /** câmera lenta do golpe cinematográfico (segundos reais restantes) */
  private slowmoTimer = 0;
  private superCutin: HudSnapshot['superCutin'] = null;
  /** Escala de Poder: tela escurece no Supremo/Super 2/Fúria (só imagem; o HUD lê) */
  private powerCine: { key: number; kind: PowerKind; until: number } | null = null;
  private superCutinTimer = 0;
  private superKey = 0;
  private shakeTimer = 0;
  private shakeAmp = 0;
  private worldTime = 0;
  private lastTimestamp = 0;
  private frameId = 0;
  private simAccum = 0;
  private dynScale = 1;
  private frameEma = 0;
  private lastDrawAt = 0;
  private slowSince = 0;
  private fastSince = 0;
  private govDownSteps = 0;
  private disposed = false;

  private heldKeys = new Set<string>();
  private virtualHolds: [Set<string>, Set<string>] = [new Set(), new Set()];
  private keyBindings: Player1KeyBindings = { ...DEFAULT_KEY_BINDINGS };
  private gamepadEnabled = true;
  /** controle de cada jogador (2º controle = 2P no versus) */
  private padReaders: [PadReader, PadReader] = [new PadReader(), new PadReader()];
  private padHolds: [Set<string>, Set<string>] = [new Set(), new Set()];
  /** combo assistido (estilo "Moderno"): apertar qualquer golpe que acertou continua a sequência */
  private comboAssistPref: 'auto' | 'on' | 'off' = 'auto';
  /** Start/Options do controle pede pausa (o App abre o menu) */
  public onPauseRequest: (() => void) | null = null;
  private graphicsQuality: GraphicsQuality = 'high';
  /** celular com até 4 GB (ou modo leve): atlas dos lutadores em 2048 px */
  private lowMemDevice = false;
  private resolutionScale: ResolutionScale = 1;
  private showcaseOrbit = false;
  private showcaseAngle = 0;

  // Apresentação por plataforma (js: src/platform). Só muda câmera e densidade de
  // pixels — física, hitboxes, dano e IA não leem estes valores.
  private readonly baseFov = 38;
  private framing: FightFraming = DesktopProfile.framing.landscape;
  private dprCap = 2;
  private maxPixels = 8.3e6;

  private onHudUpdate: (hud: HudSnapshot) => void;
  private hudEmitAccum = 0;

  // Reusable math helpers for zero GC in loop
  private readonly _camTarget = new THREE.Vector3();
  private readonly _camLook = new THREE.Vector3();

  constructor(container: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.isSoftwareGl = (() => {
      try {
        // o three.js atual só funciona com WebGL2: sem ele não há como desenhar (o erro aparece abaixo)
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? (ext as any).UNMASKED_RENDERER_WEBGL : (probe as any).RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch (err) {
        reportError('engine', err, 'Falha ao detectar GPU');
        return true;
      }
    })();

    // modo leve (Xbox, celular fraco, GPU que já reiniciou): sem antisserrilhado nem sombras,
    // atlas menores e canvas ~720p. Precisão continua "highp": o contorno dos lutadores depende dela.
    this.lite = gpuProfile.lite;
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && !this.lite,
        powerPreference: this.lite ? 'default' : 'high-performance',
        stencil: false,
        depth: true,
        alpha: false,
      });
    } catch (err) {
      reportError('engine', err, 'WebGLRenderer não disponível');
      throw new Error(
        `Não foi possível ligar os gráficos (WebGL2) neste navegador${gpuProfile.xbox ? ' do Xbox' : ''}. ` +
          `Detalhe: ${err instanceof Error ? err.message : String(err)}`
      );
    }
    this.renderer = renderer;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // celular / GPU com limite de textura baixo: atlas reduzidos e menos atlas guardados
    // Xbox Edge: reduz qualidade automáticamente
    {
      const pfState = platform.state;
      const maxTex = this.renderer.capabilities.maxTextureSize;
      const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
      const mobile = pfState.profile.ui === 'touch' || maxTex < 8192 || mem <= 4 || this.lite;
      // Lutadores ocupam ~30% da altura da tela: o atlas completo (quadros de 545 px) só compensa
      // de 1440p para cima. Em 1080p o "md" já sobra em nitidez e usa menos da metade da memória de vídeo.
      const screenPx = (window.screen?.height || innerHeight) * Math.min(window.devicePixelRatio || 1, 2);
      const sharpScreen = screenPx >= 1400 && !this.lite;
      setAtlasProfile(mobile || !sharpScreen ? 'mobile' : 'full', mobile ? 'mobile' : 'full');
      // aparelho com pouca memória: atlas de 2048 px (ver também applyGraphicsSettings → qualidade Baixa)
      this.lowMemDevice = mem <= 4 || this.lite;
      // já na abertura (antes do menu carregar lutadores) respeita a qualidade Baixa salva
      setAtlasLowMemory(this.lowMemDevice || loadSettings().graphicsQuality === 'low');
    }
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.getEffectivePixelRatio());
    this.renderer.shadowMap.enabled = this.shadowsAllowed('high');
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 1);
    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.2, 160);
    this.camera.position.set(0, 2.5, 11.2);

    this.hemiLight = new THREE.HemisphereLight(0x9ed8ff, 0x6b472d, 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff0d4, 2.3);
    this.keyLight.position.set(8, 13, 10);
    this.keyLight.castShadow = this.shadowsAllowed('high');
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -13;
    this.keyLight.shadow.camera.right = 13;
    this.keyLight.shadow.camera.top = 10;
    this.keyLight.shadow.camera.bottom = -4;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 34;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xffb86b, 0.9);
    this.rimLight.position.set(-6, 7, -8);
    this.scene.add(this.rimLight);

    this.shadowTex = createContactShadowTexture();
    this.fx = new HitEffects(this.scene);

    this.loadStage('bar');
    this.spawnFighters('pedro', 'paula');

    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch (err) {
        console.warn('[engine] aviso ao compilar cena inicial:', err);
        reportError('engine', err, 'compilação de cena na inicialização');
      }
    }

    this.bindEvents();
    this.lastTimestamp = performance.now();
    this.startLoop();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const pixelRatio = this.getEffectivePixelRatio();
    if (Math.abs(this.renderer.getPixelRatio() - pixelRatio) > 0.01) {
      this.renderer.setPixelRatio(pixelRatio);
    }
    this.renderer.setSize(w, h);
    this.updateProjection();
  };

  /**
   * Na luta, a câmera centraliza os lutadores na ÁREA ÚTIL do perfil (entre o HUD em
   * cima e os controles embaixo), sem mudar a escala da imagem: o quadro é deslocado
   * com setViewOffset sobre uma imagem virtual mais alta. Nos menus, projeção normal.
   */
  private updateProjection() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const fr = this.screenMode === 'fight' ? this.framing : null;
    const shift = fr ? ((fr.top - fr.bottom) / 2) * h : 0;
    if (!fr || Math.abs(shift) < 0.5) {
      this.camera.clearViewOffset();
      this.camera.fov = this.baseFov;
      this.camera.aspect = w / h;
    } else {
      const fullH = h + 2 * Math.abs(shift);
      const tan = Math.tan(THREE.MathUtils.degToRad(this.baseFov * 0.5));
      this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((tan * fullH) / h));
      this.camera.aspect = w / fullH;
      // centro da área útil (h/2 + shift) cai no centro da imagem virtual
      this.camera.setViewOffset(w, fullH, 0, fullH / 2 - (h / 2 + shift), w, h);
    }
    this.camera.updateProjectionMatrix();
  }

  /** Perfil da plataforma: enquadramento da luta e limites de densidade de pixels. */
  public setPresentation(framing: FightFraming, quality: { dprCap: number; maxPixels: number }) {
    this.framing = framing;
    this.dprCap = quality.dprCap;
    this.maxPixels = quality.maxPixels;
    const ratio = this.getEffectivePixelRatio();
    if (Math.abs(this.renderer.getPixelRatio() - ratio) > 0.01) this.renderer.setPixelRatio(ratio);
    this.handleResize();
  }

  private getEffectivePixelRatio() {
    const baseDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.lite ? 1.5 : this.dprCap);
    let ratio = this.isSoftwareGl
      ? Math.min(1, this.resolutionScale)
      : Math.max(0.6, Math.min(2.25, baseDpr * (this.graphicsQuality === 'low' ? 0.85 : 1) * this.resolutionScale * this.dynScale));
    // limite de pixels físicos do canvas (monitores 4K/5K, celulares 3x)
    const w = Math.max(1, this.container?.clientWidth || innerWidth);
    const h = Math.max(1, this.container?.clientHeight || innerHeight);
    const maxPixels = this.lite ? Math.min(this.maxPixels, gpuProfile.liteMaxPixels) : this.maxPixels;
    if (w * h * ratio * ratio > maxPixels) ratio = Math.max(this.lite ? 0.5 : 0.65, Math.sqrt(maxPixels / (w * h)));
    return ratio;
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) &&
      this.screenMode === 'fight'
    ) {
      e.preventDefault();
    }
    const firstPress = !this.heldKeys.has(e.code);
    this.heldKeys.add(e.code);
    if (firstPress) {
      // toque rápido de direção (some entre dois quadros em aparelho lento): guarda para a corrida
      const kb = this.keyBindings;
      if (e.code === kb.left || e.code === 'ArrowLeft') this.dirTapLatch[0] = -1;
      else if (e.code === kb.right || e.code === 'ArrowRight') this.dirTapLatch[0] = 1;
    }

    if (firstPress && this.screenMode === 'fight' && !this.paused) {
      this.handleEdgeAction(e.code);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private handleBlur = () => {
    this.heldKeys.clear();
    this.virtualHolds[0].clear();
    this.virtualHolds[1].clear();
  };

  private handleContextLost = (e: Event) => {
    // impede o navegador de descartar o contexto de vez
    e.preventDefault();
    markGpuReset();
    // suspende renderização para evitar erros adicionais com um contexto inválido
    this.renderSuspended = true;
    reportError('engine', new Error('contexto WebGL perdido (GPU reiniciou ou memória acabou)'));
    this.onGraphicsLost?.(true);
  };

  private handleContextRestored = () => {
    // aguarda um breve período para garantir que o contexto está totalmente pronto
    requestAnimationFrame(() => {
      try {
        this.renderSuspended = false;
        // força uma recompilação dos materiais no novo contexto
        if (this.currentStage) {
          try {
            this.renderer.compile(this.currentStage.group, this.camera);
          } catch (err) {
            console.warn('[engine] aviso ao compilar stage após restauração:', err);
          }
        }
      } catch (err) {
        console.error('[engine] erro ao restaurar contexto WebGL', err);
        reportError('engine', err, 'restauração de contexto WebGL');
      }
      this.onGraphicsLost?.(false);
    });
  };

  /** acontecimentos da luta (progressão, tutorial, desafios) */
  public onGameEvent: ((ev: GameEvent) => void) | null = null;

  // ------------------------------------------------ rollback (online)
  /** gerador aleatório determinístico da simulação (igual nos dois aparelhos) */
  private rngState = 0x2545f491;
  /** re-simulando quadros do rollback: sem som, sem efeitos visuais, sem HUD */
  private resim = false;
  /** direção apertada desde o último quadro (fora do online), para não perder toque rápido */
  private dirTapLatch: [-1 | 0 | 1, -1 | 0 | 1] = [0, 0];
  private rb: RollbackSession<SimState> | null = null;
  private rbInputs: [InputFrame, InputFrame] | null = null;
  private rbApplying = false;
  private rbPending = 0;

  private get snd(): typeof soundEngine {
    return this.resim ? MUTED_SOUND : soundEngine;
  }

  /** número aleatório da simulação (determinístico, mulberry32) */
  private rng(): number {
    let t = (this.rngState = (this.rngState + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public get rollbackStats() {
    return this.rb?.stats ?? null;
  }

  public get rollbackActive(): boolean {
    return this.rb !== null;
  }

  /** Começa uma luta online com rollback: os dois aparelhos chamam com a mesma semente. */
  public startRollbackMatch(p1: FighterId, p2: FighterId, stage: StageId, localIndex: 0 | 1, seed: number, send: (m: RollbackMsg, reliable?: boolean) => void) {
    void preloadModels(matchModels(p1, p2));
    this.rb = null;
    this.rbInputs = null;
    this.rbPending = 0;
    this.startMatch(p1, p2, stage, 'online', 'normal');
    this.rngState = seed >>> 0 || 1;
    // relógio da luta começa do zero nos dois aparelhos (o tempo de menu de cada um é diferente)
    this.worldTime = 0;
    // a apresentação (falas antes da luta) é sorteada com a semente da partida: igual nos dois aparelhos,
    // e o tempo dela corre dentro da simulação (introIndex/introLineTimer estão no estado do rollback)
    this.snd.stopAllVoices();
    this.beginIntro(p1, p2, this.rng.bind(this));
    this.lastTimestamp = performance.now();
    this.simAccum = 0;
    this.rb = new RollbackSession<SimState>(
      localIndex,
      {
        save: () => this.captureSim(),
        load: (st) => this.restoreSim(st),
        step: (inputs, resimulating) => this.rbStep(inputs, resimulating),
        checksum: (st) => this.simChecksum(st),
        send,
      },
      localIndex === 0
    );
  }

  public stopRollback() {
    this.rb = null;
    this.rbInputs = null;
    this.rbPending = 0;
    this.resim = false;
  }

  public rollbackDebugSnap(f: number): SimState | undefined {
    return this.rb?.debugSnap(f);
  }

  public rollbackReceive(m: RollbackMsg) {
    this.rb?.receive(m);
  }

  /** comandos deste aparelho (sempre os controles do "1P" local) neste quadro */
  private sampleLocalInput(): InputFrame {
    let h = 0;
    for (const name of Object.keys(HOLD_BITS) as HoldName[]) if (this.isHeldLive(0, name)) h |= HOLD_BITS[name];
    const p = this.rbPending;
    this.rbPending = 0;
    return h || p ? { h, p } : EMPTY_INPUT;
  }

  /** um quadro do rollback: aplica os botões apertados e avança 1/60 s */
  private rbStep(inputs: [InputFrame, InputFrame], resimulating: boolean) {
    this.resim = resimulating;
    try {
      this.rbInputs = inputs;
      if (this.fighters && this.matchPhase === 'fighting') {
        this.rbApplying = true;
        for (const i of [0, 1] as const) {
          const p = inputs[i].p;
          if (!p) continue;
          for (const name of Object.keys(PRESS_BITS) as PressName[]) {
            if (p & PRESS_BITS[name]) this.pressAction(this.fighters[i], name);
          }
        }
        this.rbApplying = false;
      }
      this.step(1 / 60);
    } finally {
      this.rbApplying = false;
      this.resim = false;
    }
  }

  /** Estado completo da simulação (para voltar no tempo). */
  public captureSim(): SimState {
    const s: Record<string, unknown> = {};
    const self = this as unknown as Record<string, unknown>;
    for (const k of SIM_KEYS) s[k] = copy(self[k]);
    const f = (this.fighters ?? []).map((fr) => {
      const { rig: _rig, ...rest } = fr;
      return copy(rest) as unknown as Record<string, unknown>;
    });
    const pr = this.projectiles.map((p) => {
      const { mesh: _m, ...rest } = p;
      return { ...rest } as Record<string, unknown>;
    });
    const cm = this.cameos.map((c) => {
      const { mesh: _m, ...rest } = c;
      return { ...rest } as Record<string, unknown>;
    });
    return { s, f, pr, cm };
  }

  public restoreSim(st: SimState) {
    const self = this as unknown as Record<string, unknown>;
    for (const k of SIM_KEYS) self[k] = copy(st.s[k]);
    if (this.fighters) {
      this.fighters.forEach((fr, i) => {
        const data = copy(st.f[i]);
        const target = fr as unknown as Record<string, unknown>;
        for (const key of Object.keys(target)) if (key !== 'rig' && !(key in data)) delete target[key];
        Object.assign(target, data);
      });
    }
    // projéteis: reaproveita o desenho de quem continua; cria/remove o resto
    const curP = new Map(this.projectiles.map((p) => [p.netId, p]));
    const nextP: ActiveProjectile[] = [];
    for (const d of st.pr) {
      const old = curP.get(d.netId as number);
      let mesh = old?.mesh;
      if (old) curP.delete(d.netId as number);
      else {
        mesh = buildProjectileMesh(d.kind as ProjectileKind);
        setProjectileFacing(mesh, d.facing as 1 | -1);
        mesh.position.set(d.x as number, d.y as number, 0.08);
        this.scene.add(mesh);
      }
      nextP.push({ ...(d as unknown as ActiveProjectile), mesh: mesh! });
    }
    for (const gone of curP.values()) this.removeFx(gone.mesh);
    this.projectiles = nextP;
    const curC = new Map(this.cameos.map((c) => [c.netId, c]));
    const nextC: ActiveCameo[] = [];
    for (const d of st.cm) {
      const old = curC.get(d.netId as number);
      let mesh = old?.mesh;
      if (old) curC.delete(d.netId as number);
      else {
        mesh = buildCameoMesh(d.kind as 'dog' | 'dada' | 'kid', this.shadowTex);
        this.scene.add(mesh);
      }
      nextC.push({ ...(d as unknown as ActiveCameo), mesh: mesh! });
    }
    for (const gone of curC.values()) this.removeFx(gone.mesh);
    this.cameos = nextC;
  }

  /** Soma de verificação do estado (sem as escolhas de fala, que são sorteadas em cada aparelho). */
  public simChecksum(st: SimState): number {
    const f = st.f.map((fr) => Object.fromEntries(Object.entries(fr).filter(([k]) => !COSMETIC_FIGHTER_KEYS.has(k))));
    const { flashKey: _fk, bannerText: _bt, ...s } = st.s;
    return stableHash({ s, f, pr: st.pr, cm: st.cm });
  }
  private perfectRounds = 0;
  private emitGame(ev: GameEvent) {
    if (this.mirror || this.resim) return;
    try {
      this.onGameEvent?.(ev);
    } catch (err) {
      reportError('engine', err, `evento ${ev.type}`);
    }
  }
  /** gráficos perdidos (true) / recuperados (false) — o App mostra um aviso */
  public onGraphicsLost: ((lost: boolean) => void) | null = null;
  /** o laço falhou seguidamente: o App oferece voltar ao menu */
  public onFatal: ((err: unknown) => void) | null = null;
  private loopErrors = 0;

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  public applyGraphicsSettings(quality: GraphicsQuality, resolutionScale: ResolutionScale) {
    this.graphicsQuality = quality;
    setAtlasLowMemory(this.lowMemDevice || quality === 'low');
    this.resolutionScale = resolutionScale;
    this.renderer.setPixelRatio(this.getEffectivePixelRatio());

    this.setShadows(this.shadowsAllowed(quality));
    const mapSize = quality === 'high' ? 1024 : 512;
    if (this.keyLight.shadow.mapSize.x !== mapSize) {
      this.keyLight.shadow.mapSize.set(mapSize, mapSize);
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
    }

    this.currentStage?.setParticlesEnabled(quality !== 'low' && !this.lite);
    this.handleResize();
  }

  /** modo leve desta abertura (Xbox, celular fraco ou GPU que reiniciou) */
  public readonly lite: boolean;
  /** o governador de resolução desligou as sombras nesta sessão: não religa (evita recompilar tudo de novo) */
  private shadowsDropped = false;

  /**
   * Sombras em tempo real: só em PC/tablet com GPU de verdade. No celular a sombra de contato
   * embaixo de cada lutador já resolve, e o mapa de sombras custa caro em telas de alta densidade.
   */
  private shadowsAllowed(quality: GraphicsQuality): boolean {
    return (
      !this.isSoftwareGl &&
      !this.lite &&
      !this.shadowsDropped &&
      quality !== 'low' &&
      platform.state.deviceClass !== 'mobile'
    );
  }

  /** Liga/desliga o mapa de sombras. Só recompila os materiais quando o estado muda de fato. */
  private setShadows(on: boolean) {
    if (this.renderer.shadowMap.enabled === on && this.keyLight.castShadow === on) return;
    const wasCompiled = this.renderer.info.programs?.length;
    this.renderer.shadowMap.enabled = on;
    this.keyLight.castShadow = on;
    if (wasCompiled) {
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
      });
    }
  }

  public setKeyBindings(bindings: Player1KeyBindings) {
    this.keyBindings = { ...bindings };
  }

  /** Combo assistido para os jogadores humanos (toque liga por padrão). */
  /** conforto (opção, desligado por padrão): tremor de tela bem menor e sem "soco" de câmera */
  private calm = false;
  public setCalmEffects(on: boolean) {
    this.calm = on;
  }
  /** dano somado do combo de cada lado (só para o contador da tela) */
  private comboDmg: [number, number] = [0, 0];
  /** tensão atual da música (0..2), recalculada na luta */
  private musicTension: 0 | 1 | 2 = 0;

  /** vibração do celular no golpe (Android; o iPhone não deixa). Só imagem/sensação: fora do rollback */
  private buzz(pattern: number | number[]) {
    if (this.resim || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (platform.state.inputMode !== 'touch') return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignora
    }
  }

  public setComboAssist(mode: 'auto' | 'on' | 'off') {
    this.comboAssistPref = mode;
  }

  /** combo assistido valendo agora: "auto" liga só quando se joga pelo toque */
  private comboAssistOn(): boolean {
    return this.comboAssistPref === 'on' || (this.comboAssistPref === 'auto' && platform.state.inputMode === 'touch');
  }

  public setGamepadEnabled(enabled: boolean) {
    this.gamepadEnabled = enabled;
    if (!enabled) {
      this.padHolds[0].clear();
      this.padHolds[1].clear();
      this.padReaders[0].reset();
      this.padReaders[1].reset();
    }
  }

  public setScreenMode(mode: ScreenMode) {
    if (mode !== 'fight') this.matchToken++;
    this.screenMode = mode;
    this.setMirror(false);
    this.updateProjection();
    this.paused = false;
    this.clearEntities();
    this.snd.stopAllVoices();
    if (this.currentStage) {
      this.currentStage.backdrop.position.x = 0;
    }
    if (mode === 'title') {
      this.showcaseOrbit = false;
      this.resetFighterPositions();
      this.snd.startMusic('theme', 1);
    } else if (mode === 'select') {
      this.resetFighterPositions();
      this.snd.startMusic('theme', 1);
    }
  }

  public setShowcaseOrbit(enabled: boolean) {
    this.showcaseOrbit = enabled;
    if (!enabled) this.showcaseAngle = 0;
  }

  private renderSuspended = false;
  /** Online (convidado): a tela mostra o vídeo do anfitrião, então não precisa desenhar a cena local. */
  public setRenderSuspended(suspended: boolean) {
    this.renderSuspended = suspended;
  }

  /** Canvas WebGL (o anfitrião do online transmite este quadro para o convidado). */
  public getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public getGameMode(): GameMode {
    return this.gameMode;
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    this.snd.pauseMusic(paused);
    if (paused) this.handleBlur();
  }

  public setStage(stageId: StageId) {
    if (this.currentStageId === stageId && this.currentStage) return;
    this.loadStage(stageId);
  }

  public setFighters(p1: FighterId, p2: FighterId) {
    if (this.p1Id === p1 && this.p2Id === p2 && this.fighters) return;
    this.p1Id = p1;
    this.p2Id = p2;
    this.spawnFighters(p1, p2);
  }

  /**
   * Toca uma fala e mostra na tela exatamente o que foi dito. Texto e áudio saem sempre juntos:
   * se a fala não tocar (mudo, outra fala em andamento), o texto dela também não aparece.
   */
  /** adversário de quem fala (para escolher o tratamento certo: vó, filho, irmã...) */
  private foeOf(f: FighterRuntime): FighterRuntime | undefined {
    return this.fighters?.[f.index === 0 ? 1 : 0];
  }

  /** a fala da própria pessoa combina com o adversário? (data/family.ts) */
  private fits(f: FighterRuntime, key: string): boolean {
    return fitsAudience(f.id, key, this.foeOf(f)?.id);
  }

  private speak(f: FighterRuntime, who: string, key: string, throttleMs = 700, caption = true): boolean {
    if (who === f.id) {
      // tratamento pelo parentesco: troca pela versão do gênero certo ou não fala
      const foe = this.foeOf(f)?.id;
      key = genderedKey(who, key, foe, (k) => hasClip(who, k));
      if (!fitsAudience(who, key, foe)) return false;
    }
    if (!this.snd.playClip(who, key, throttleMs)) return false;
    const text = caption ? clipText(who, key) : null;
    if (text) {
      const SPEAKER: Record<string, string> = { franciely: 'Franciely', dada: 'Dadá', cao: 'Doguinho', narrator: '' };
      f.bark = who === f.id || who === 'narrator' ? text : `${SPEAKER[who] ?? who}: ${text}`;
      f.barkTimer = Math.max(2.2, Math.min(9, 0.9 + text.length * 0.05));
      f.barkVoicedAt = performance.now();
    }
    return true;
  }

  /** Fala do elenco (ElevenLabs) para um momento da luta. */
  private castVoice(f: FighterRuntime, event: CastVoiceEvent, throttleMs = 700): boolean {
    return this.speak(f, f.id, castKeyVariant(f.id, event, (k) => this.fits(f, k)), throttleMs);
  }

  /** Especial/sub-especial: a fala original do golpe tem prioridade; a nova só entra onde não há original. */
  private moveVoice(f: FighterRuntime, isSub: boolean, classicKey: string) {
    if (hasClip(f.id, classicKey) && this.fits(f, classicKey) && this.speak(f, f.id, classicKey)) return;
    this.castVoice(f, isSub ? 'subSpecial' : 'special');
  }

  /** Quem o narrador está apresentando agora (o 1º até o "versus" terminar, depois o 2º). */
  private announcedSlot(): 'p1' | 'p2' {
    return this.introPrerollTotal - this.introPreroll < INTRO_ANNOUNCE.p2 ? 'p1' : 'p2';
  }

  private playIntroVoice(speakerSlot: 'p1' | 'p2') {
    if (!this.fighters) return;
    const f = speakerSlot === 'p1' ? this.fighters[0] : this.fighters[1];
    const current = this.introQueue[this.introIndex];
    if (current?.clip) {
      this.snd.playClip(current.clip.who, current.clip.key, 0);
      return;
    }
    if (this.fighters.some((fighter) => fighter.id === 'davi') && f.id !== 'davi') return;
    // às vezes abre com um áudio real da família (provocação específica contra o adversário, quando tem)
    const foe = speakerSlot === 'p1' ? this.fighters[1] : this.fighters[0];
    if (FUN_LINES[f.id] && Math.random() < 0.55 && this.funSay(f, 'intro', foe)) return;
    const introClips: Partial<Record<FighterId, string[]>> = {
      franciely: ['ferrinho', 'montar', 'desarma', 'isso'],
      daniel: ['preparativos', 'praia'],
      tainara: ['danielTrabalhar', 'trabalho'],
      pedro: ['combo', 'drink'],
      juraci: ['cozinha'],
      carlos: ['pizzaAmor'],
      gabi: ['sing'],
      paula: ['lunch'],
      davi: ['videogame'],
    };
    const fitting = (introClips[f.id] ?? []).filter((k) => this.fits(f, k));
    const list = fitting.length ? fitting : [castKey('intro')];
    const key = list[Math.floor(Math.random() * list.length)];
    if (this.snd.playClip(f.id, key, 1200)) {
      const text = clipText(f.id, key);
      const line = this.introQueue[this.introIndex];
      if (text && line && line.speaker === speakerSlot) {
        line.text = text;
        this.emitHud();
      }
    }
  }

  public startMatch(
    p1: FighterId,
    p2: FighterId,
    stageId: StageId,
    mode: GameMode,
    difficulty: CpuDifficulty
  ) {
    // projéteis e troféu em 3D: baixam em segundo plano (até lá aparece o desenho antigo)
    void preloadModels(matchModels(p1, p2));
    // luta nova sempre começa sem o rollback de uma luta online anterior (senão o 2P fica esperando
    // comandos da rede e a luta congela); startRollbackMatch religa logo depois de chamar startMatch
    this.stopRollback();
    this.gameMode = mode;
    this.difficulty = difficulty;
    this.setMirror(false);
    this.perfectRounds = 0;
    // IA nova a cada partida (os hábitos aprendidos valem só para a luta em curso)
    this.cpuAi = null;
    this.cpuAiFor = null;
    this.loadStage(stageId);
    this.spawnFighters(p1, p2);
    this.clearEntities();
    this.snd.stopAllVoices();
    this.matchToken++;
    this.snd.preloadFighterVoices([p1, p2, 'narrator']);
    void this.snd.preloadSfx();
    this.warmupEffects(['cake', 'beerBlast', 'smoke', 'milk', 'superL', 'brigadeiro', 'food', 'notes', 'cigarette', 'chinelo', 'pizza', 'pan', 'rice', 'controller', 'count1', 'count2', 'count3', 'clipper', 'cart', 'lunchbox', 'tears', 'cry', 'diaper', 'pacifier', 'water']);
    this.warmupFighterTextures();
    this.snd.startMusic(STAGE_MUSIC[stageId] ?? 'theme', 0.58);
    this.screenMode = 'fight';
    this.updateProjection();
    this.paused = false;
    this.roundNumber = 1;
    this.winnerIndex = null;
    this.finishWinner = null;
    this.finishTimer = 0;

    if (this.fighters) {
      this.fighters[0].roundsWon = 0;
      this.fighters[1].roundsWon = 0;
    }

    if (mode === 'training') {
      this.introQueue = [];
      this.beginRound(false);
    } else {
      this.beginIntro(p1, p2, Math.random);
    }
  }

  /**
   * Falas antes da luta: provocação a dois (áudios reais e falas do elenco) quando a dupla tem, senão o diálogo
   * escrito; dois batizados se cumprimentam com a paz de Deus. O sorteio usa `rand` — no online com rollback é o
   * sorteio da partida (mesma semente nos dois aparelhos), então os dois ouvem a mesma conversa no mesmo tempo.
   */
  private beginIntro(p1: FighterId, p2: FighterId, rand: () => number) {
    const banter = p1 !== p2 ? findBanter(p1, p2, rand) : null;
    // dois batizados às vezes se cumprimentam com a paz de Deus, mas o normal é a conversa da dupla
    // (parentesco, implicância de família); casal nunca: tem a briga de casal
    const pazChance = isSpouse(p1, p2) ? 0 : banter ? 0.2 : 0.35;
    const pazK1 = igKey(isFeminino(p2) ? 'paz_irma' : 'paz_irmao');
    // a saudação só entra se as duas falas estão boas (arquivo quebrado = fica a conversa da dupla)
    const paz = p1 !== p2 && isBatizado(p1) && isBatizado(p2) && rand() < pazChance && hasClip(p1, pazK1) && hasClip(p2, igKey('paz_amem'));
    if (paz) {
      const k1 = pazK1;
      const k2 = igKey('paz_amem');
      this.introQueue = [
        { speaker: 'p1', text: clipText(p1, k1) ?? '', clip: { who: p1, key: k1, dur: igrejaDur(p1, isFeminino(p2) ? 'paz_irma' : 'paz_irmao') } },
        { speaker: 'p2', text: clipText(p2, k2) ?? '', clip: { who: p2, key: k2, dur: igrejaDur(p2, 'paz_amem') } },
      ];
    } else {
      // só as falas com arquivo bom (uma fala quebrada some, e o outro lado ainda responde)
      const lines = banter?.lines.filter((l) => hasClip(l.who, l.key)) ?? [];
      this.introQueue = lines.length
        ? lines.map((l) => ({ speaker: (l.who === p1 ? 'p1' : 'p2') as 'p1' | 'p2', text: clipText(l.who, l.key) ?? '', clip: l }))
        : pickIntroDialogue(p1, p2, rand);
      // conversa de uma fala só (o bebê, por exemplo, não tem resposta gravada): o outro responde com a própria
      // fala de entrada, para os dois aparecerem na apresentação
      if (lines.length === 1) {
        const other = lines[0].who === p1 ? p2 : p1;
        const key = castKeyVariant(other, 'intro', (k) => fitsAudience(other, k, lines[0].who));
        if (hasClip(other, key)) {
          this.introQueue.push({ speaker: other === p1 ? 'p1' : 'p2', text: clipText(other, key) ?? '', clip: { who: other, key, dur: INTRO_DUR[`${other}/${key.replace('cast_', '')}`] ?? 2.6 } });
        }
      }
    }
    this.introIndex = 0;
    this.introLineTimer = this.introQueue[0]?.clip ? this.introQueue[0].clip.dur + 0.4 : 2.2;
    this.matchPhase = 'intro';
    this.phaseTimer = 0;
    // narrador em inglês apresenta a luta; as falas dos lutadores começam depois dele
    this.introPrerollTotal = INTRO_ANNOUNCE.end + (p1 !== p2 && isSpouse(p1, p2) ? INTRO_ANNOUNCE.coupleExtra : 0);
    this.introPreroll = this.introPrerollTotal;
    this.snd.playAnnouncer(`name_${p1}` as AnnouncerKey);
    this.emitHud();
  }

  /** Pula a apresentação. No online com rollback não pula: os dois aparelhos precisam seguir o mesmo tempo. */
  public skipIntro() {
    if (this.mirror || this.rb) return;
    if (this.screenMode === 'fight' && this.matchPhase === 'intro') {
      this.snd.stopAllVoices();
      this.introQueue = [];
      this.beginRound(true);
    }
  }

  public setTrainingOptions(opts: Partial<TrainingOptions>) {
    const wasCpu = this.isP2Cpu();
    this.trainingOpts = { ...this.trainingOpts, ...opts };
    if (wasCpu && !this.isP2Cpu()) this.setCpuHolds(1, new Set());
    this.dummyGuardTimer = 0;
    this.emitHud();
  }

  /** Treino: volta os dois para a posição inicial, vida e barra cheias. */
  public resetTraining(clearStats = false) {
    if (!this.fighters) return;
    this.clearEntities();
    this.resetFighterPositions();
    this.fighters[0].meter = 100;
    this.fighters[1].meter = 100;
    this.trainingStats.combo = { hits: 0, damage: 0 };
    this.trainingStats.lastResult = null;
    if (clearStats) {
      this.trainingStats.lastMove = null;
      this.trainingStats.best = { hits: 0, damage: 0 };
      this.trainingStats.done.clear();
      this.inputLog = [];
    }
    this.emitHud();
  }

  public triggerVirtualHold(playerIndex: 0 | 1, action: string, active: boolean) {
    if (active && !this.virtualHolds[playerIndex].has(action) && (action === 'left' || action === 'right')) {
      this.dirTapLatch[playerIndex] = action === 'left' ? -1 : 1;
    }
    if (active) this.virtualHolds[playerIndex].add(action);
    else this.virtualHolds[playerIndex].delete(action);
  }

  public triggerVirtualPress(playerIndex: 0 | 1, action: PressAction) {
    if (this.screenMode !== 'fight' || this.paused) return;
    if (this.matchPhase === 'intro') {
      this.skipIntro();
      return;
    }
    if (this.matchPhase !== 'fighting' || !this.fighters) return;
    this.pressAction(this.fighters[playerIndex], action);
  }

  /**
   * Entrada única de botão para teclado, controle e toque: registra no histórico do treino,
   * resolve direção + botão pela estrutura de golpes e, se o lutador estiver ocupado,
   * guarda o botão por até 0,15 s para sair no primeiro quadro livre.
   */
  private pressAction(f: FighterRuntime, action: PressAction) {
    // online com rollback: o botão vira comando do próximo quadro (vale nos dois aparelhos ao mesmo tempo)
    if (this.rb && !this.rbApplying) {
      if (action in PRESS_BITS) this.rbPending |= PRESS_BITS[action as PressName];
      return;
    }
    if (this.mirror) return;
    action = this.resolvePowerCommand(f, action);
    if (f.index === 0) this.logInput(f, action);
    const before = [f.state, f.activeMove, f.bufferedAttack, f.meter, f.vy, f.tauntCooldown];
    this.performAction(f, action);
    const after = [f.state, f.activeMove, f.bufferedAttack, f.meter, f.vy, f.tauntCooldown];
    const acted = before.some((v, i) => v !== after[i]);
    if (!acted && ['attack', 'hitstun', 'blockstun', 'knockdown', 'transform'].includes(f.state)) {
      f.inputBuffer = { action, t: this.worldTime };
    }
  }

  private performAction(f: FighterRuntime, action: PressAction) {
    // TERMINA ELE!: qualquer golpe de quem venceu aplica a FAMILIALITY (sem comando escondido)
    if (this.finishWinner === f.index && !this.familId && action !== 'jump' && action !== 'taunt') {
      this.startFamiliality(f);
      return;
    }
    if (action === 'jump') this.tryJump(f);
    else if (action === 'taunt') this.tryTaunt(f);
    else if (action === 'special') this.trySpecial(f, false);
    else if (action === 'subSpecial') this.trySpecial(f, true);
    else if (action === 'super2' || action === 'supremo' || action === 'furia') this.tryPowerSuper(f, action);
    else if (action === 'familyMode') this.tryFamilyMode(f);
    else if (action === 'rush' || action === 'projectile' || action === 'antiAir') this.tryFreeSpecial(f, action);
    else if (action === 'grab') this.tryGrab(f);
    else if (action === 'dash' || action === 'backdash') this.tryDash(f, action === 'dash');
    else this.tryAttack(f, action);
  }

  private logInput(f: FighterRuntime, action: PressAction) {
    if (this.gameMode !== 'training') return;
    const fwd = this.isHeld(f.index, f.facing === 1 ? 'right' : 'left');
    const back = this.isHeld(f.index, f.facing === 1 ? 'left' : 'right');
    const down = this.isHeld(f.index, 'down');
    const dir = f.y > 0.08 ? '↑' : down ? (fwd ? '↘' : back ? '↙' : '↓') : fwd ? '→' : back ? '←' : '';
    this.inputLog.unshift({ id: ++this.inputSeq, dir, button: action });
    if (this.inputLog.length > 12) this.inputLog.length = 12;
  }

  private loadStage(stageId: StageId) {
    if (this.currentStage) {
      this.scene.remove(this.currentStage.group);
      this.currentStage.dispose();
    }
    this.currentStageId = stageId;
    try {
      this.currentStage = buildStage(stageId, this.maxAnisotropy);
      this.currentStage.setParticlesEnabled(this.graphicsQuality !== 'low' && !this.lite);
      this.scene.add(this.currentStage.group);
    } catch (err) {
      console.error('[engine] erro ao carregar stage:', err);
      reportError('engine', err, `carregamento do stage ${stageId}`);
      throw err;
    }

    const spec = STAGES[stageId];
    this.scene.fog = new THREE.FogExp2(spec.fogColor, spec.fogDensity);
    this.keyLight.color.setHex(spec.keyColor);
    this.keyLight.intensity = spec.keyIntensity;
    this.keyLight.position.set(spec.keyPos[0], spec.keyPos[1], spec.keyPos[2]);
    this.hemiLight.color.setHex(spec.hemiSky);
    this.hemiLight.groundColor.setHex(spec.hemiGround);
    this.hemiLight.intensity = spec.hemiIntensity;
    this.rimLight.color.setHex(spec.rimColor);
    this.rimLight.intensity = spec.rimIntensity;

    if (this.fighters) {
      applyStageLightingToRig(this.fighters[0].rig, stageId);
      applyStageLightingToRig(this.fighters[1].rig, stageId);
    }
  }

  private spawnFighters(p1: FighterId, p2: FighterId) {
    // quem está em cena (setFighters não recria os mesmos lutadores no meio da luta)
    this.p1Id = p1;
    this.p2Id = p2;
    if (this.fighters) {
      for (const f of this.fighters) {
        this.scene.remove(f.rig.root);
        this.disposeRig(f.rig.root);
      }
    }
    const r1 = buildCharacterRig(p1, this.maxAnisotropy, this.shadowTex);
    const r2 = buildCharacterRig(p2, this.maxAnisotropy, this.shadowTex);
    applyStageLightingToRig(r1, this.currentStageId);
    applyStageLightingToRig(r2, this.currentStageId);
    this.scene.add(r1.root);
    this.scene.add(r2.root);
    releaseUnusedFighterAtlases([p1, p2]);

    this.fighters = [
      this.makeRuntime(0, p1, r1, -2.2, 1),
      this.makeRuntime(1, p2, r2, 2.2, -1),
    ];
    this.syncFighterTransforms();
  }

  /**
   * Libera a geometria e os materiais de um boneco que saiu de cena (antes vazavam ~6 geometrias por
   * partida/troca na seleção). As texturas (atlas de animação) ficam: são compartilhadas em cache.
   */
  private disposeRig(root: THREE.Object3D) {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !this.fx.isShared(mesh.geometry)) mesh.geometry.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const m of mats) m.dispose();
    });
  }

  private makeRuntime(
    index: 0 | 1,
    id: FighterId,
    rig: CharacterRig,
    x: number,
    facing: 1 | -1
  ): FighterRuntime {
    return {
      index,
      id,
      rig,
      x,
      y: 0,
      vx: 0,
      vy: 0,
      facing,
      hp: MAX_HP,
      trailHp: MAX_HP,
      maxHp: MAX_HP,
      meter: 50,
      form: 'normal',
      formTimer: 0,
      nextCarlosForm: 'gordao',
      state: 'idle',
      stateTimer: 0,
      activeMove: null,
      activeMoveAnim: undefined,
      moveElapsed: 0,
      moveHitConnected: false,
      bufferedAttack: null,
      comboCount: 0,
      comboResetTimer: 0,
      roundsWon: 0,
      bark: null,
      barkTimer: 0,
      dogCooldown: id === 'daniel' ? 7 : Infinity,
      slipTimer: 0,
      hitInvuln: 0,
      daviIdleTime: 0,
      daviVoiceCooldown: 0,
      daviSpecialCooldown: 0,
      noGuardTimer: 0,
      tauntCooldown: 0,
      lowHpSaid: false,
      powerSeq: null,
      furiaUsed: false,
      familyTimer: 0,
      armorTimer: 0,
      projCooldown: 0,
      stunDuration: DEFAULT_HITSTUN,
      inputBuffer: null,
      commandId: null,
      lowGuard: false,
      grabTech: 0,
      grabHold: 0,
      grabEscapeAt: -1,
      downTime: 0,
      kdBounced: false,
      dashTimer: 0,
      dashTotal: 0,
      dashDir: 1,
      dashSpeed: 0,
      dashFwd: true,
      dashCooldown: 0,
      prevHoldDir: 0,
      lastTapDir: 0,
      lastTapAt: -10,
      prevGuardHeld: false,
      guardEdgeAt: -10,
    };
  }

  private resetFighterPositions() {
    if (!this.fighters) return;
    const [f1, f2] = this.fighters;
    for (const f of [f1, f2]) {
      f.x = f.index === 0 ? -2.2 : 2.2;
      f.y = 0;
      f.vx = 0;
      f.vy = 0;
      f.facing = f.index === 0 ? 1 : -1;
      f.hp = MAX_HP;
      f.trailHp = MAX_HP;
      f.meter = 50;
      f.form = 'normal';
      f.formTimer = 0;
      f.state = 'idle';
      f.stateTimer = 0;
      f.activeMove = null;
      f.activeMoveAnim = undefined;
      f.bufferedAttack = null;
      f.comboCount = 0;
      f.bark = null;
      f.barkTimer = 0;
      f.slipTimer = 0;
      f.hitInvuln = 0;
      f.dashTimer = 0;
      f.dashCooldown = 0;
      f.lastTapAt = -10;
      f.guardEdgeAt = -10;
      f.daviIdleTime = 0;
      f.daviVoiceCooldown = 0;
      f.daviSpecialCooldown = 0;
      f.noGuardTimer = 0;
      f.tauntCooldown = 0;
      f.lowHpSaid = false;
      f.prayUsed = false;
      f.blessTimer = 0;
      f.inputBuffer = null;
      f.commandId = null;
      f.powerSeq = null;
      f.furiaUsed = false;
      f.familyTimer = 0;
      f.armorTimer = 0;
      f.projCooldown = 0;
    }
    this.syncFighterTransforms();
  }

  private beginRound(showBanner: boolean) {
    this.clearEntities();
    this.finishWinner = null;
    this.finishTimer = 0;
    if (!this.fighters) return;
    for (const f of this.fighters) {
      f.x = f.index === 0 ? -2.4 : 2.4;
      f.y = 0;
      f.vx = 0;
      f.vy = 0;
      f.facing = f.index === 0 ? 1 : -1;
      f.hp = MAX_HP;
      f.trailHp = MAX_HP;
      f.meter = Math.max(f.meter, 50);
      f.powerSeq = null;
      f.familyTimer = 0;
      f.armorTimer = 0;
      f.projCooldown = 0;
      f.form = 'normal';
      f.formTimer = 0;
      f.state = 'idle';
      f.stateTimer = 0;
      f.activeMove = null;
      f.activeMoveAnim = undefined;
      f.comboCount = 0;
      f.bark = null;
      f.daviIdleTime = 0;
      f.daviVoiceCooldown = 0;
      f.daviSpecialCooldown = 0;
      f.noGuardTimer = 0;
      f.tauntCooldown = 0;
      f.lowHpSaid = false;
      f.prayUsed = false;
      f.blessTimer = 0;
    }
    this.roundTimer = 99;
    this.lastCountdownSec = 99;
    this.cmFirstHit = false;
    this.cmIdleSaid = false;
    this.cmLastHitAt = this.worldTime;
    this.cmBlockStreak = 0;
    if (this.isP2Cpu()) {
      this.cpuAi?.resetRound();
      this.setCpuHolds(1, new Set());
    }
    if (showBanner) {
      this.matchPhase = 'banner';
      this.bannerText = this.roundNumber >= 3 ? 'FINAL ROUND!' : `ROUND ${this.roundNumber}`;
      this.phaseTimer = 1.45;
      this.snd.playRoundBell();
      this.snd.playAnnouncer(
        this.roundNumber >= 3 ? 'final_round' : (`round_${this.roundNumber}` as 'round_1' | 'round_2')
      );
    } else {
      this.matchPhase = 'fighting';
      this.bannerText = 'TREINO LIVRE';
      this.phaseTimer = 0;
    }
    this.emitHud();
  }

  private clearEntities() {
    this.removeTrophy();
    for (const p of this.projectiles) this.removeFx(p.mesh);
    for (const t of this.popTexts) this.scene.remove(t.sprite);
    this.popTexts = [];
    this.projectiles = [];
    for (const c of this.cameos) this.removeFx(c.mesh);
    this.cameos = [];
    this.clearDoves();
    this.fx.clear();
    this.stepFx.clear();
    this.camPunch = 0;
  }

  /**
   * Pausa do impacto à moda do SF2: os dois ficam congelados, e quem apanhou treme no lugar
   * (mais forte no golpe forte). Só imagem: a posição de verdade não muda.
   */
  private hitstopVictimShake(f1: FighterRuntime, f2: FighterRuntime) {
    for (const f of [f1, f2]) {
      const struck = (f.state === 'hitstun' || f.state === 'knockdown' || f.state === 'blockstun') && f.stateTimer < 1e-4;
      const amp = !struck ? 0 : f.state === 'blockstun' ? 0.025 : f.state === 'knockdown' || (f.stunDuration ?? 0) >= 0.42 ? 0.075 : 0.05;
      f.rig.root.position.set(f.x + Math.sin(this.hitstopTimer * 190) * amp, f.y, 0);
    }
  }

  private syncFighterTransforms() {
    if (!this.fighters) return;
    for (const f of this.fighters) {
      f.rig.root.position.set(f.x, f.y, 0);
    }
  }

  private isHeld(playerIndex: 0 | 1, action: 'left' | 'right' | 'up' | 'down' | 'guard' | 'assist'): boolean {
    // online com rollback: o que vale é o comando registrado para este quadro
    if (this.rbInputs) return (this.rbInputs[playerIndex].h & HOLD_BITS[action]) !== 0;
    return this.isHeldLive(playerIndex, action);
  }

  /** Controles ao vivo (teclado, controle, toque) — sem o rollback. */
  private isHeldLive(playerIndex: 0 | 1, action: 'left' | 'right' | 'up' | 'down' | 'guard' | 'assist'): boolean {
    if (playerIndex === 1 && this.gameMode === 'training' && this.trainingOpts.dummy !== 'cpu') {
      const d = this.trainingOpts.dummy;
      if (action === 'down') return d === 'crouch';
      if (action === 'guard') return d === 'guard' || (d === 'guardAfterHit' && this.dummyGuardTimer > 0);
      return false;
    }
    if (this.virtualHolds[playerIndex].has(action)) return true;
    if (this.padHolds[playerIndex].has(action)) return true;
    if (action === 'assist') return false;

    if (playerIndex === 0) {
      const soloOrP1 = this.gameMode !== 'versus';
      const kb = this.keyBindings;
      switch (action) {
        case 'left':
          return this.heldKeys.has(kb.left) || (soloOrP1 && this.heldKeys.has('ArrowLeft'));
        case 'right':
          return this.heldKeys.has(kb.right) || (soloOrP1 && this.heldKeys.has('ArrowRight'));
        case 'up':
          return (
            this.heldKeys.has(kb.up) ||
            this.heldKeys.has('Space') ||
            (soloOrP1 && this.heldKeys.has('ArrowUp'))
          );
        case 'down':
          return this.heldKeys.has(kb.down) || (soloOrP1 && this.heldKeys.has('ArrowDown'));
        case 'guard':
          return this.heldKeys.has(kb.guard) || (soloOrP1 && this.heldKeys.has('KeyH'));
      }
    } else if (this.gameMode === 'versus') {
      switch (action) {
        case 'left':
          return this.heldKeys.has('ArrowLeft');
        case 'right':
          return this.heldKeys.has('ArrowRight');
        case 'up':
          return this.heldKeys.has('ArrowUp');
        case 'down':
          return this.heldKeys.has('ArrowDown');
        case 'guard':
          return this.heldKeys.has('KeyO') || this.heldKeys.has('Numpad4');
      }
    }
    return false;
  }

  private handleEdgeAction(code: string) {
    if (this.mirror) return;
    if (this.matchPhase === 'intro') {
      if (code === 'Space' || code === 'Enter' || code === this.keyBindings.light) {
        this.skipIntro();
      }
      return;
    }
    if (this.matchPhase !== 'fighting' || !this.fighters) return;

    const p1 = this.fighters[0];
    const p2 = this.fighters[1];
    const solo = this.gameMode !== 'versus';
    const kb = this.keyBindings;

    if (code === kb.up || code === 'Space' || (solo && code === 'ArrowUp')) {
      this.pressAction(p1, 'jump');
    } else if (code === kb.light || (solo && code === 'KeyF')) {
      this.pressAction(p1, 'light');
    } else if (code === kb.heavy || (solo && code === 'KeyG')) {
      this.pressAction(p1, 'heavy');
    } else if (code === kb.special || (solo && code === 'KeyT')) {
      this.pressAction(p1, 'special');
    } else if (code === (kb.grab || 'Semicolon') || (solo && code === 'Backslash')) {
      this.pressAction(p1, 'grab');
    } else if (code === (kb.taunt || 'KeyY')) {
      this.pressAction(p1, 'taunt');
    } else if (code === 'KeyR' && this.gameMode === 'training') {
      this.resetTraining();
    }

    if (this.gameMode === 'versus') {
      if (code === 'ArrowUp') this.pressAction(p2, 'jump');
      else if (code === 'KeyU' || code === 'Numpad1') this.pressAction(p2, 'light');
      else if (code === 'KeyP' || code === 'Numpad2') this.pressAction(p2, 'heavy');
      else if (code === 'Numpad3' || code === 'Slash') this.pressAction(p2, 'special');
      else if (code === 'Numpad5' || code === 'Period') this.pressAction(p2, 'taunt');
      else if (code === 'Numpad0') this.pressAction(p2, 'grab');
    }
  }

  /**
   * Provocar: faz pose, fala uma provocação (áudio real da família quando tem) e ganha um pouco de barra.
   * Fica aberto por ~1 s: provocar é arriscado.
   */
  private tryTaunt(f: FighterRuntime) {
    if (f.y > 0.02 || f.tauntCooldown > 0) return;
    if (['attack', 'hitstun', 'blockstun', 'knockdown', 'transform', 'victory'].includes(f.state)) return;
    const opp = this.fighters?.[f.index === 0 ? 1 : 0];
    // batizado(a) agachado + Provocar = oração (uma por round)
    if (isBatizado(f.id) && !f.prayUsed && (f.state === 'crouch' || this.isHeld(f.index, 'down'))) {
      this.tryPray(f);
      return;
    }
    f.tauntCooldown = 3.5;
    if (this.gameMode === 'training' && f.index === 0) this.trainingStats.done.add('taunt');
    this.emitGame({ type: 'taunt', who: f.index, fighter: f.id });
    this.startAttackMove(f, {
      id: 'combo', label: 'Provocar', startup: 0.1, active: 0.1, recovery: 0.95,
      damage: 0, minRange: 0, range: 0, hitstun: 0, blockstun: 0, push: 0, hitstop: 0,
      anim: hasAnim(f.id, 'taunt') ? 'taunt' : 'win',
    });
    f.meter = Math.min(METER_MAX, f.meter + 8);
    // provocação sempre com voz: metade das vezes um áudio real da família (quando o personagem tem),
    // senão uma das 3 provocações gravadas na voz do personagem
    // batizado(a): às vezes solta um bordão da igreja (contra quem não é batizado, chama pra comunhão)
    if (this.coupleSay(f, 'taunt', opp)) {
      this.emitHud();
      return;
    }
    // o normal é provocar AQUELE adversário (fala gravada para ele, pelo parentesco)
    if (opp && Math.random() < 0.6 && (this.foeTaunt(f, opp) || this.funSayVs(f, opp))) {
      this.emitHud();
      return;
    }
    if (isBatizado(f.id) && Math.random() < 0.2 && this.sayBordao(f, opp)) {
      this.emitHud();
      return;
    }
    const real = Math.random() < 0.5 && this.funSay(f, 'taunt', opp);
    if (!real && !this.castVoice(f, 'taunt', 0) && !this.funSay(f, 'taunt', opp)) {
      const generic = ['Vem! Tá com medo?', 'Bate mais forte, vai!', 'Só isso? Que preguiça...', 'Chama a família toda!', 'Tô nem suando!'];
      f.bark = generic[Math.floor(Math.random() * generic.length)];
      f.barkTimer = 2.2;
    }
    this.emitHud();
  }

  /**
   * Provocação feita para este adversário: as falas que o elenco gravou para ele (bt_<adversário>, vs<Adversário>)
   * nas conversas da dupla. Não repete a última.
   */
  private foeTaunt(f: FighterRuntime, opp: FighterRuntime): boolean {
    const keys = new Set<string>();
    const vsKey = `vs${opp.id[0].toUpperCase()}${opp.id.slice(1)}`;
    if (hasClip(f.id, vsKey)) keys.add(vsKey);
    for (const b of BANTER) {
      if (!((b.a === f.id && b.b === opp.id) || (b.a === opp.id && b.b === f.id))) continue;
      for (const l of b.lines) if (l.who === f.id && (l.key.startsWith('bt_') || l.key.startsWith('vs'))) keys.add(l.key);
    }
    const all = [...keys].filter((k) => hasClip(f.id, k) && this.fits(f, k));
    // nunca repete a última: com uma fala só para esse adversário, a vez seguinte vai para as falas gerais
    // (senão quem tem uma única fala para o rival — Dadá, por exemplo — repetia a mesma frase sempre)
    const pool = all.filter((k) => k !== f.lastFunKey);
    if (!pool.length) return false;
    const key = pool[Math.floor(Math.random() * pool.length)];
    f.lastFunKey = key;
    return this.speak(f, f.id, key, 0);
  }

  /** Áudio real da família feito para este adversário (FUN_LINES.vs), se houver. */
  private funSayVs(f: FighterRuntime, opp: FighterRuntime): boolean {
    const all = (FUN_LINES[f.id]?.vs?.[opp.id] ?? []).filter((k) => this.fits(f, k));
    const pool = all.filter((k) => k !== f.lastFunKey);
    if (!pool.length) return false;
    const key = pool[Math.floor(Math.random() * pool.length)];
    f.lastFunKey = key;
    return this.speak(f, f.id, key, 0);
  }

  /** Bordão da igreja ("Ó Glória!", "Deus abençoe!", "Aleluia!"; para quem não é batizado, "Entra na comunhão!"). */
  private sayBordao(f: FighterRuntime, opp?: FighterRuntime, throttleMs = 0): boolean {
    const pool: IgrejaKey[] = [...BORDOES];
    if (opp && !isBatizado(opp.id)) pool.push('comunhao', 'comunhao');
    const options = pool.filter((k) => igKey(k) !== f.lastFunKey);
    const key = options[Math.floor(Math.random() * options.length)];
    f.lastFunKey = igKey(key);
    return this.speak(f, f.id, igKey(key), throttleMs);
  }

  /**
   * Oração (batizados): ajoelha e ora — fica aberto por ~1 s; se apanhar, a oração é interrompida.
   * Completa: a luz desce do céu, a pomba traz a bênção (dano ×1,2, sofre ×0,8 por 8 s).
   */
  private tryPray(f: FighterRuntime) {
    if (f.y > 0.02 || f.prayUsed) return;
    if (['attack', 'hitstun', 'blockstun', 'knockdown', 'transform', 'victory'].includes(f.state)) return;
    f.prayUsed = true;
    f.tauntCooldown = 3.5;
    if (this.gameMode === 'training' && f.index === 0) this.trainingStats.done.add('pray');
    this.emitGame({ type: 'pray', who: f.index, fighter: f.id });
    this.startAttackMove(
      f,
      {
        id: 'combo', label: 'Oração', startup: PRAYER.startup, active: PRAYER.active, recovery: PRAYER.recovery,
        damage: 0, minRange: 0, range: 0, hitstun: 0, blockstun: 0, push: 0, hitstop: 0, anim: 'pray',
      },
      'pray'
    );
    f.vx = 0;
    this.speak(f, f.id, igKey('orar'), 0);
    this.emitHud();
  }

  /** A oração chegou ao fim sem interrupção: luz, pomba e bênção. */
  private grantBlessing(f: FighterRuntime) {
    f.prayFxDone = true;
    f.blessTimer = PRAYER.buffDur;
    f.meter = Math.min(METER_MAX, f.meter + PRAYER.meter);
    this.spawnDove(f.index, f.x, f.y);
    this.spawnSparks(f.x, f.y + 2.2, BLESS_HEX, 18);
    this.spawnSparks(f.x, f.y + 1.2, 0xffffff, 10);
    this.spawnPop(isFeminino(f.id) ? 'ABENÇOADA!' : 'ABENÇOADO!', f.x, f.y + 2.4, '#fde68a');
    this.snd.playBless();
    this.later(() => {
      if (!this.disposed && this.fighters) this.speak(f, f.id, igKey(Math.random() < 0.5 ? 'aleluia' : 'gloria'), 0);
    }, 450);
  }

  /** Pomba da paz: desce do céu até o ombro de quem orou e depois sobe de volta. */
  private spawnDove(ownerIndex: 0 | 1, x: number, y: number) {
    if (this.resim) return;
    this.netHost?.fx({ k: 'dove', i: ownerIndex, x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 });
    if (!this.doveTex) {
      this.doveTex = new THREE.TextureLoader().load(assetUrl('/assets/sprites/pomba.webp'));
      this.doveTex.colorSpace = THREE.SRGBColorSpace;
    }
    const mat = new THREE.SpriteMaterial({ map: this.doveTex, transparent: true, depthWrite: false, opacity: 0 });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.05, 1.05 * (360 / 308), 1);
    sprite.renderOrder = 20;
    this.scene.add(sprite);
    this.doves.push({ sprite, ownerIndex, x, y, age: 0 });
  }

  private stepDoves(dt: number) {
    for (let i = this.doves.length - 1; i >= 0; i--) {
      const d = this.doves[i];
      d.age += dt;
      const owner = this.fighters?.[d.ownerIndex];
      const tx = owner ? owner.x : d.x;
      const ty = (owner ? owner.y : d.y) + 2.55;
      const DOWN = 0.9;
      const STAY = 0.7;
      const UP = 1.1;
      let px: number;
      let py: number;
      let op = 1;
      if (d.age < DOWN) {
        const k = d.age / DOWN;
        const e = 1 - (1 - k) * (1 - k);
        px = tx - 1.8 * (1 - e);
        py = ty + 5.5 * (1 - e);
        op = Math.min(1, k * 3);
      } else if (d.age < DOWN + STAY) {
        px = tx + Math.sin((d.age - DOWN) * 6) * 0.06;
        py = ty + Math.sin((d.age - DOWN) * 9) * 0.08;
      } else {
        const k = Math.min(1, (d.age - DOWN - STAY) / UP);
        px = tx + 2.2 * k * k;
        py = ty + 6 * k * k;
        op = 1 - k;
      }
      d.sprite.position.set(px, py, 0.4);
      // bate as asas: achata/estica de leve
      const flap = 1 + Math.sin(d.age * 22) * 0.07;
      d.sprite.scale.set(1.05 * flap, 1.05 * (360 / 308) / flap, 1);
      (d.sprite.material as THREE.SpriteMaterial).opacity = op;
      if (d.age >= DOWN + STAY + UP) {
        this.scene.remove(d.sprite);
        (d.sprite.material as THREE.SpriteMaterial).dispose();
        this.doves.splice(i, 1);
      }
    }
  }

  private clearDoves() {
    for (const d of this.doves) {
      this.scene.remove(d.sprite);
      (d.sprite.material as THREE.SpriteMaterial).dispose();
    }
    this.doves = [];
  }

  /**
   * Fala de casal: só quando o adversário é o cônjuge (Carlos↔Franciely, Pedro↔Paula, Daniel↔Tainara).
   * Toma o lugar da fala comum daquele momento com a chance de COUPLE_CHANCE; repete no máximo uma vez por round.
   */
  private coupleSay(f: FighterRuntime, trigger: CoupleTrigger, opp: FighterRuntime | undefined, delayMs = 0): boolean {
    if (!opp || !isSpouse(f.id, opp.id)) return false;
    const all = coupleKeys(f.id, trigger);
    const fresh = all.filter((k) => k !== f.lastFunKey);
    if (!fresh.length && trigger !== 'win' && trigger !== 'ko') return false;
    if (Math.random() >= COUPLE_CHANCE[trigger]) return false;
    const pool = fresh.length ? fresh : all;
    const key = pool[Math.floor(Math.random() * pool.length)];
    f.lastFunKey = key;
    if (delayMs > 0) {
      this.later(() => {
        if (!this.disposed && this.fighters) this.speak(f, f.id, key, 0, true);
      }, delayMs);
      return true;
    }
    return this.speak(f, f.id, key, 0, true);
  }

  /** Fala engraçada de verdade (áudios da família) para um momento da luta; evita repetir a última. */
  private funSay(f: FighterRuntime, trigger: FunTrigger, opp?: FighterRuntime, delayMs = 0): boolean {
    // golpes comuns (derrubada, vida baixa) falam sem legenda: legenda fica para especiais, intro, provocação e vitória
    const caption = trigger !== 'knockdownOpp' && trigger !== 'lowHp';
    const set = FUN_LINES[f.id];
    if (!set) return false;
    let pool: string[] = [];
    if (opp && (trigger === 'intro' || trigger === 'taunt') && set.vs?.[opp.id] && Math.random() < 0.65) pool = set.vs[opp.id]!;
    if (opp && trigger === 'win' && set.winVs?.[opp.id]) pool = set.winVs[opp.id]!;
    pool = pool.filter((k) => this.fits(f, k));
    if (!pool.length) pool = (set.lines[trigger] ?? []).filter((k) => this.fits(f, k));
    if (!pool.length) return false;
    const options = pool.length > 1 ? pool.filter((k) => k !== f.lastFunKey) : pool;
    const key = options[Math.floor(Math.random() * options.length)];
    f.lastFunKey = key;
    if (delayMs > 0) {
      this.later(() => {
        if (!this.disposed && this.fighters) this.speak(f, f.id, key, 0, caption);
      }, delayMs);
      return true;
    }
    return this.speak(f, f.id, key, 0, caption);
  }

  /**
   * Lê os toques de direção e de Defesa dentro da simulação (determinístico: vale igual no online,
   * na volta no tempo do rollback, para a CPU e para o toque/controle). Dois toques rápidos para o
   * mesmo lado = corrida (frente) ou recuo (trás); o momento do toque em Defesa/Trás decide a
   * defesa perfeita.
   */
  private trackTaps(f: FighterRuntime) {
    const latches = this.dirTapLatch;
    if (this.matchPhase !== 'fighting' || this.mirror) {
      if (latches) latches[f.index] = 0;
      return;
    }
    const l = this.isHeld(f.index, 'left');
    const r = this.isHeld(f.index, 'right');
    const dir: -1 | 0 | 1 = r && !l ? 1 : l && !r ? -1 : 0;
    const g = this.isHeld(f.index, 'guard');
    if (g && !f.prevGuardHeld) f.guardEdgeAt = this.worldTime;
    f.prevGuardHeld = g;
    // a CPU corre de propósito (botão "dash" da IA), não por acaso ao trocar de direção
    const cpu = f.index === 1 && this.isP2Cpu();
    let edge: -1 | 0 | 1 = dir !== 0 && dir !== f.prevHoldDir ? dir : 0;
    const latch = this.rbInputs || !latches ? 0 : latches[f.index];
    if (latches) latches[f.index] = 0;
    if (!edge && latch && f.prevHoldDir !== latch) edge = latch;
    if (edge !== 0) {
      if (edge === -f.facing) f.guardEdgeAt = this.worldTime;
      if (!cpu && f.lastTapDir === edge && this.worldTime - f.lastTapAt <= DASH_TAP_WINDOW) {
        this.tryDash(f, edge === f.facing);
        f.lastTapDir = 0;
      } else {
        f.lastTapDir = edge;
        f.lastTapAt = this.worldTime;
      }
    }
    f.prevHoldDir = dir;
  }

  /** corrida para frente (fwd) ou recuo, no jeito de cada um (data/balance.ts → MOVE_STYLES) */
  private tryDash(f: FighterRuntime, fwd: boolean) {
    if (f.y > 0.02 || f.dashTimer > 0 || f.dashCooldown > 0 || this.isHeld(f.index, 'guard')) return;
    if (!['idle', 'move', 'crouch', 'guard'].includes(f.state)) return;
    if (f.id === 'davi' && f.daviSpecialCooldown > 0) return;
    const st = moveStyle(f.id);
    const time = fwd ? st.dashTime : st.backTime;
    f.dashFwd = fwd;
    f.dashDir = (fwd ? f.facing : -f.facing) as 1 | -1;
    f.dashTotal = time;
    f.dashTimer = time;
    // a velocidade média (com a desaceleração de 1,25 → 0,75) cobre a distância do arquétipo
    f.dashSpeed = (fwd ? st.dashDist : st.backDist) / time;
    f.state = 'move';
    if (!fwd && st.backInvuln > 0) f.hitInvuln = Math.max(f.hitInvuln, st.backInvuln);
    if (this.gameMode === 'training' && f.index === 0) this.trainingStats.done.add(fwd ? 'dash' : 'backdash');
    if (!this.resim) {
      this.snd.playJump();
      this.spawnSparks(f.x - f.dashDir * 0.3, 0.1, 0xc8a27a, fwd ? 5 : 3);
    }
  }

  private tryJump(f: FighterRuntime) {
    if (f.y > 0.02) return;
    if (['hitstun', 'blockstun', 'knockdown', 'transform', 'victory'].includes(f.state)) return;
    if (f.state === 'attack' || f.daviSpecialCooldown > 0) return;
    const spec = FIGHTERS[f.id];
    f.dashTimer = 0;
    f.vy = spec.jumpVel * moveStyle(f.id).jumpVelMul;
    f.vx = (this.isHeld(f.index, 'right') ? 1 : this.isHeld(f.index, 'left') ? -1 : 0) * spec.walkSpeed * 0.92;
    this.snd.playJump();
  }

  private tryAttack(f: FighterRuntime, btn: 'light' | 'heavy') {
    // agarrado: qualquer botão de golpe dentro da janela escapa
    if (f.grabTech > 0) {
      this.escapeGrab(f);
      return;
    }
    if (['hitstun', 'blockstun', 'knockdown', 'transform', 'victory'].includes(f.state)) return;
    const spec = FIGHTERS[f.id];

    // Combo chain buffering during an active/recovery attack!
    if (f.state === 'attack' && f.activeMove) {
      // combo assistido: qualquer golpe apertado depois de acertar continua a sequência (Leve → Médio → Forte)
      if (f.moveHitConnected && f.activeMove.chainTo && ((this.comboAssistOn() && (f.index === 0 || this.gameMode === 'versus')) || this.isHeld(f.index, 'assist'))) {
        f.bufferedAttack = f.activeMove.chainTo;
        return;
      }
      if (f.moveHitConnected && f.activeMove.chainTo) {
        if (btn === 'light' && f.activeMove.chainTo === 'medium') {
          f.bufferedAttack = 'medium';
        } else if (btn === 'heavy' && (f.activeMove.chainTo === 'heavy' || f.activeMove.chainTo === 'combo')) {
          f.bufferedAttack = f.activeMove.chainTo;
        }
      }
      return;
    }

    const opp = this.fighters?.[f.index === 0 ? 1 : 0];

    // golpe cômico (chinelo, cigarro, pizza...): Trás + Leve, e só fora de combo.
    // Antes era Frente + Leve: quem avançava apertando Leve no meio da sequência soltava o golpe cômico
    // sem querer e quebrava o combo. Agora: (1) Trás não é a direção de quem está atacando e
    // (2) enquanto o combo está vivo (adversário tomando/defendendo golpe, ou acertou há menos de 0,4 s)
    // Trás + Leve continua sendo o Leve normal da sequência.
    const fin = spec.moves.gag;
    const inCombo =
      !!opp && (['hitstun', 'blockstun'].includes(opp.state) || (f.comboCount > 0 && f.comboResetTimer > COMBO_RESET_TIME - GAG_COMBO_LOCK));
    if (btn === 'light' && f.y <= 0.08 && fin?.finisher && !inCombo && this.isHeld(f.index, f.facing === 1 ? 'left' : 'right')) {
      this.startAttackMove(f, fin, 'gag');
      this.comment('gag', 0.5, 650);
      return;
    }

    // agarrão: Frente + Forte colado no adversário
    if (
      btn === 'heavy' &&
      f.y <= 0.02 &&
      opp &&
      Math.abs(opp.x - f.x) <= GRAB_RANGE + 0.25 &&
      this.isHeld(f.index, f.facing === 1 ? 'right' : 'left')
    ) {
      this.startAttackMove(f, GRAB_MOVE, 'grab');
      return;
    }

    if (f.y > 0.08) {
      this.startAttackMove(f, spec.moves.air, 'air');
    } else if (this.isHeld(f.index, 'down')) {
      // golpes baixos: só são defendidos agachado
      const low = lowMoves(f.id);
      this.startAttackMove(f, btn === 'light' ? low.light : low.heavy, btn === 'light' ? 'lowLight' : 'lowHeavy');
    } else {
      this.startAttackMove(f, btn === 'light' ? spec.moves.light : spec.moves.heavy, btn);
    }
  }

  private startAttackMove(f: FighterRuntime, move: MoveSpec, commandId: string | null = null) {
    f.commandId = commandId;
    f.dashTimer = 0;
    if (this.gameMode === 'training' && f.index === 0 && move.damage > 0) {
      this.trainingStats.lastMove = { name: move.label, ...moveFrames(move) };
    }
    f.state = 'attack';
    f.stateTimer = 0;
    f.activeMove = move;
    f.activeMoveAnim = move.anim;
    f.moveElapsed = 0;
    f.moveHitConnected = false;
    f.bufferedAttack = null;
    f.prayFxDone = false;
    if (move.lunge) {
      f.vx = f.facing * move.lunge;
    }
    this.snd.playSwing(Boolean(move.heavy));
    if (move.finisher) this.beginFinisher(f, move);
    else if (move.damage > 0 || move.grab) {
      // grito de esforço com a voz do personagem (nem todo golpe leve grita)
      const chance = move.grab ? 1 : move.id === 'light' ? 0.4 : move.id === 'medium' ? 0.65 : 0.9;
      this.snd.playEffort(f.id, 'atk', chance);
    }
  }

  /** Agarrão conectou: o adversário fica preso e tem uma janela curta para escapar. */
  private beginGrab(att: FighterRuntime, def: FighterRuntime) {
    att.moveHitConnected = true;
    att.grabHold = GRAB_TECH_WINDOW;
    def.state = 'hitstun';
    def.stateTimer = 0;
    def.stunDuration = GRAB_TECH_WINDOW + 0.2;
    def.activeMove = null;
    def.activeMoveAnim = undefined;
    def.vx = 0;
    def.grabTech = GRAB_TECH_WINDOW;
    def.grabEscapeAt = -1;
    // CPU (ou boneco do treino em modo CPU) tenta escapar conforme a dificuldade
    if (def.index === 1 && this.isP2Cpu()) {
      const p = this.difficulty === 'hard' ? 0.6 : this.difficulty === 'easy' ? 0.12 : 0.35;
      if (this.rng() < p) def.grabEscapeAt = 0.06 + this.rng() * (GRAB_TECH_WINDOW - 0.1);
    }
    this.spawnPop('AGARRÃO!', def.x, def.y + 2.0, '#fbbf24');
    this.snd.playHit(false, true);
  }

  /**
   * Derruba voando: para longe de quem bateu, num arco (nocaute, fim de luta e arremesso do agarrão).
   * `power` 1 = nocaute normal.
   */
  private launchDown(from: FighterRuntime, who: FighterRuntime, power: number, dir?: 1 | -1) {
    const away: 1 | -1 = dir ?? (who.x === from.x ? (-from.facing as 1 | -1) : who.x > from.x ? 1 : -1);
    who.state = 'knockdown';
    who.stateTimer = 0;
    who.activeMove = null;
    who.activeMoveAnim = undefined;
    who.downTime = 0;
    who.kdBounced = false;
    who.vx = away * KO_LAUNCH.vx * power;
    who.vy = KO_LAUNCH.vy * power;
    who.y = Math.max(who.y, 0.05);
    // olha para quem bateu enquanto voa (cai de costas)
    who.facing = (-away) as 1 | -1;
  }

  /**
   * Fim de round/partida: sem controle, só o corpo — o relógio da animação anda, quem está caído
   * segue a física da queda (voo, quique, arrasto) e ninguém levanta.
   */
  private stepAftermath(f: FighterRuntime, dt: number) {
    f.stateTimer += dt;
    if (this.cultoLeaving === f.index) {
      // vai embora andando, de costas para a luta, rumo ao culto (sai da tela)
      const dir: 1 | -1 = f.x >= 0 ? 1 : -1;
      f.facing = dir;
      f.state = f.stateTimer < 1.1 ? 'idle' : 'move';
      if (f.stateTimer >= 1.1) f.x += dir * 2.8 * dt;
      return;
    }
    if (f.state === 'knockdown') {
      if (f.y > 0.02) f.vx *= Math.exp(-0.6 * dt);
      else {
        f.vx *= Math.exp(-6 * dt);
        f.downTime += dt;
      }
    } else {
      f.vx *= Math.exp(-10 * dt);
    }
    f.x = Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, f.x + f.vx * dt));
    if (f.y > 0 || f.vy > 0) {
      f.vy -= FIGHTERS[f.id].gravity * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        const impact = -f.vy;
        f.y = 0;
        f.vy = 0;
        if (f.state === 'knockdown' && impact > 4) this.knockdownLanding(f, impact);
      }
    }
  }

  /** Bateu no chão caído: um quique só, poeira e tremida (mais forte quanto maior a queda). */
  private knockdownLanding(f: FighterRuntime, impact: number) {
    if (!f.kdBounced && impact > 7) {
      f.kdBounced = true;
      f.vy = impact * 0.26;
      f.y = 0.001;
    }
    if (this.resim) return;
    const k = Math.min(1, impact / 12);
    this.spawnSparks(f.x, 0.15, 0xc8a27a, Math.round(6 + 10 * k));
    this.shakeTimer = Math.max(this.shakeTimer, 0.12 + 0.18 * k);
    this.shakeAmp = Math.max(this.shakeAmp, 0.08 + 0.2 * k);
    this.snd.playHit(true, false);
  }

  private escapeGrab(def: FighterRuntime) {
    if (!this.fighters) return;
    const att = this.fighters[def.index === 0 ? 1 : 0];
    def.grabTech = 0;
    def.grabEscapeAt = -1;
    def.state = 'idle';
    def.stateTimer = 0;
    att.grabHold = 0;
    // os dois se afastam e o agarrador fica em recuperação
    def.vx = att.facing * 6;
    att.vx = -att.facing * 6;
    if (att.activeMove) att.moveElapsed = att.activeMove.startup + att.activeMove.active;
    this.spawnPop('ESCAPOU!', (att.x + def.x) / 2, def.y + 2.0, '#93c5fd');
    this.snd.playHit(false, true);
    if (def.index === 0 && this.gameMode === 'training') this.trainingStats.done.add('grabTech');
    this.emitGame({ type: 'grabTech', who: def.index });
  }

  /**
   * Golpe de finalização de combo (não gasta especial): câmera de foco baixa e próxima,
   * faixa com o nome do golpe, fala própria e o efeito do golpe.
   */
  /** Fecha o TERMINA ELE!: com golpe cômico vira HUMILHAÇÃO!, senão é um nocaute normal. */
  private endFinish(humiliation: boolean) {
    if (humiliation && this.finishWinner !== null) this.emitGame({ type: 'humiliation', winner: this.finishWinner });
    if (!this.fighters || this.finishWinner === null) return;
    const winner = this.fighters[this.finishWinner];
    const loser = this.fighters[this.finishWinner === 0 ? 1 : 0];
    this.finishWinner = null;
    this.finishTimer = 0;
    this.launchDown(winner, loser, humiliation ? 1.25 : 1.1);
    loser.noGuardTimer = 0;
    loser.rig.hitFlashTimer = 0.15;
    winner.state = 'victory';
    winner.stateTimer = 0;
    winner.activeMove = null;
    winner.activeMoveAnim = undefined;
    this.matchPhase = 'ko';
    this.phaseTimer = humiliation ? 3.0 : 2.0;
    this.shakeTimer = 0.25;
    this.shakeAmp = 0.18;
    this.snd.playHit(true, false);
    if (humiliation) {
      this.bannerText = 'HUMILHAÇÃO!';
      this.snd.playClip('narrator', 'humilhacao', 0);
      this.spawnSparks(loser.x, loser.y + 1.6, 0xfde047, 14);
    } else {
      this.bannerText = 'K.O.!';
    }
    this.setBark(winner, 'win');
    this.emitHud();
  }

  private beginFinisher(f: FighterRuntime, move: MoveSpec) {
    if (this.finishWinner === f.index) this.finishGagUsed = true;
    // golpe cômico é golpe comum: sem foco de câmera, câmera lenta, faixa ou legenda (isso é só dos especiais)
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
    const gag = move.finisher!;
    const voiceKey = gag === 'arroz' ? 'arrozQueimado' : gag;
    this.speak(f, f.id, voiceKey, 0, false);
    const t0 = move.startup;
    const handY = f.y + 1.4;
    f.bundadaFxDone = false;
    switch (gag) {
      case 'bundada':
        this.spawnSparks(f.x, f.y + 1.0, 0xff6fd8, 14, true);
        break;
      case 'cigarro':
        for (let i = 0; i < 5; i++) {
          const last = i === 4;
          this.spawnProjectile('cigarette', f, 12.5, 0, last ? 22 : 14, last, 0.34, 0, undefined, 1.35 + (i % 3) * 0.2, t0 + i * 0.09);
        }
        break;
      case 'chinelo': {
        const p = this.spawnProjectile('chinelo', f, 11, 0, 72, true, 0.36, 0, undefined, handY, t0);
        p.boomerang = 0.62;
        break;
      }
      case 'pizza':
        this.spawnProjectile('pizza', f, 9.5, 0, 76, true, 0.44, 0, undefined, handY + 0.05, t0);
        break;
      case 'conta3':
        this.spawnProjectile('count1', f, 7, 0, 12, false, 0.4, 0, undefined, handY, t0);
        this.spawnProjectile('count2', f, 7, 0, 12, false, 0.42, 0, undefined, handY, t0 + 0.45);
        this.spawnProjectile('count3', f, 8.5, 0, 56, true, 0.5, 0, undefined, handY, t0 + 0.9);
        break;
      case 'selfie':
        break;
      case 'panela': {
        const p = this.spawnProjectile('pan', f, 0, -1, 74, true, 0.45, 26, undefined, undefined, t0);
        p.dropOnTarget = true;
        break;
      }
      case 'arroz':
        this.spawnSparks(f.x + f.facing * 0.8, handY, 0x292524, 10);
        for (let i = 0; i < 10; i++) {
          this.spawnProjectile('rice', f, 8 + this.rng() * 4.5, 0.8 + this.rng() * 3.8, 8, false, 0.2, 9, undefined, handY - 0.1 + this.rng() * 0.3, t0 + i * 0.03);
        }
        break;
      case 'controle':
        this.spawnProjectile('controller', f, 10, 3.4, 66, true, 0.38, 9, undefined, handY, t0);
        break;
      case 'simsenhora':
        // efeito no quadro ativo (ver stepAttack): o grito da Juraci assusta todo mundo
        break;
      case 'chupeta':
        this.spawnProjectile('pacifier', f, 9.6, 3.6, 62, false, 0.34, 9.5, undefined, handY, t0);
        break;
      case 'embora':
        // efeito no quadro ativo (ver stepAttack): a birra empurra e deixa o adversário sem graça
        break;
      case 'fininha':
        // efeito no quadro ativo (ver stepAttack): coraçõezinhos e o adversário trava de vergonha
        break;
    }
    this.emitHud();
  }

  /** Reação cômica quando um objeto acerta: onomatopeia, som e estrelinhas. */
  private gagImpact(kind: ProjectileKind, x: number, y: number, target: FighterRuntime) {
    const pops: Partial<Record<ProjectileKind, [string, string]>> = {
      chinelo: ['PAFT!', '#60a5fa'],
      pizza: ['SPLAT!', '#fbbf24'],
      pan: ['BOING!', '#e5e7eb'],
      controller: ['LAG!', '#a78bfa'],
      clipper: ['ZZZRRR!', '#e5e7eb'],
      cart: ['OFERTA!', '#facc15'],
      lunchbox: ['LANCHINHO!', '#f9a8d4'],
      tears: ['BUÁÁÁ!', '#7dd3fc'],
      cry: ['WAAAAH!', '#7dd3fc'],
      diaper: ['ECA!!', '#84cc16'],
      pacifier: ['CHUP!', '#38bdf8'],
      water: ['ESCORREGOU!', '#60a5fa'],
      count3: ['TRÊS!!', '#ef4444'],
    };
    const pop = pops[kind];
    if (!pop) return;
    this.spawnPop(pop[0], x, Math.min(y + 0.5, 1.9), pop[1]);
    if (kind === 'pan' || kind === 'chinelo') this.snd.playBoing();
    if (kind === 'water') {
      // chão molhado: escorrega por um tempinho (anda solto, sem freio)
      target.slipTimer = 2.2;
      this.snd.playSplash();
    }
    if (kind === 'pan' || kind === 'controller') {
      // fica tonto: estrelinhas e um tempinho a mais parado
      this.spawnSparks(target.x, target.y + 2.0, 0xfde047, 12);
      if (target.state === 'hitstun') target.stateTimer = -0.5;
    }
  }

  /**
   * Palavras flutuando na luta ("CONTRA-ATAQUE!", "TONTO!"...): desligadas a pedido — o foco é a luta.
   * O som, as faíscas e o tremor já marcam cada acontecimento. Religar: POP_TEXTS = true.
   */
  private spawnPop(text: string, x: number, y: number, color: string) {
    if (this.resim || !POP_TEXTS) return;
    this.netHost?.fx({ k: 'pop', tx: text, x, y, c: color });
    // uma onomatopeia por vez: a nova substitui a anterior (tela limpa)
    for (const t of this.popTexts) this.scene.remove(t.sprite);
    this.popTexts = [];
    const sprite = buildPopText(text, color);
    sprite.position.set(x, y, 0.3);
    this.scene.add(sprite);
    this.popTexts.push({ sprite, life: 0.95 });
  }

  private stepFinish(dt: number, f1: FighterRuntime, f2: FighterRuntime) {
    const winner = this.finishWinner === 0 ? f1 : f2;
    const loser = this.finishWinner === 0 ? f2 : f1;
    this.finishTimer -= dt;
    loser.state = 'hitstun';
    loser.stateTimer = -99;
    loser.vx *= Math.exp(-8 * dt);
    if (Math.random() < dt * 3) this.spawnSparks(loser.x, loser.y + 2.05, 0xfde047, 2);
    // CPU vencedora: chega perto (se o golpe for corpo a corpo) e solta o golpe cômico
    if (this.gameMode === 'cpu' && winner.index === 1 && this.finishTimer < 3.6) {
      this.setCpuHolds(1, new Set());
      this.startFamiliality(winner);
      return;
    }
    this.stepFighter(winner, loser, dt);
    this.resolveBodyPush(f1, f2);
    this.stepProjectiles(dt);
    this.stepCameos(dt);
    this.stepPopTexts(dt);
    this.stepDoves(dt);
    if (this.finishTimer <= 0 && this.finishWinner !== null) this.endFinish(false);
  }

  private stepChatter(dt: number) {
    if (!this.fighters) return;
    this.chatterTimer -= dt;
    if (this.chatterTimer > 0) return;
    this.chatterTimer = 22 + Math.random() * 12;
    const now = performance.now();
    const quiet = this.fighters.every((x) => !x.barkVoicedAt || now - x.barkVoicedAt > 5000);
    if (!quiet || this.fighters.some((x) => x.id === 'davi')) return;
    const talkers = this.fighters.filter((x) => !['knockdown', 'victory', 'transform'].includes(x.state));
    if (!talkers.length) return;
    const f = talkers[Math.floor(Math.random() * talkers.length)];
    const foe = this.fighters[f.index === 0 ? 1 : 0];
    if (Math.random() < 0.5 && (this.foeTaunt(f, foe) || this.funSayVs(f, foe))) return;
    if (isBatizado(f.id) && Math.random() < 0.15 && this.sayBordao(f, foe)) return;
    if (!(Math.random() < 0.5 && this.funSay(f, 'taunt', foe))) this.castVoice(f, 'taunt', 0);
  }

  private stepPopTexts(dt: number) {
    for (let i = this.popTexts.length - 1; i >= 0; i--) {
      const t = this.popTexts[i];
      t.life -= dt;
      t.sprite.position.y += dt * 0.4;
      const k = Math.min(1, (0.95 - t.life) / 0.12);
      const s = 0.6 + 0.4 * k + Math.max(0, 0.15 * Math.sin(k * Math.PI));
      t.sprite.scale.set(1.45 * s, 1.45 * (180 / 512) * s, 1);
      (t.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, t.life / 0.3);
      if (t.life <= 0) {
        this.scene.remove(t.sprite);
        (t.sprite.material as THREE.SpriteMaterial).dispose();
        this.popTexts.splice(i, 1);
      }
    }
  }

  private setBark(f: FighterRuntime, category: 'special' | 'subSpecial' | 'win') {
    if (f.barkVoicedAt && performance.now() - f.barkVoicedAt < 400) return;
    const lines = FIGHTER_BARKS[f.id][category];
    if (!lines || !lines.length) return;
    f.bark = lines[Math.floor(Math.random() * lines.length)];
    f.barkTimer = 2.1;
  }

  /**
   * Cena do especial: congela a luta, aproxima a câmera de quem soltou e mostra a faixa
   * com retrato e nome do golpe. Sub-especial (50%) usa só um flash curto.
   */
  private beginSuperCutin(f: FighterRuntime, full: boolean) {
    const fd = FIGHTERS[f.id];
    // estilo Mortal Kombat: durante o especial o adversário não consegue defender, só atacar
    const opp = this.fighters?.[f.index === 0 ? 1 : 0];
    if (opp) {
      opp.noGuardTimer = full ? 3.4 : 2.6;
      if (opp.state === 'guard' || opp.state === 'blockstun') {
        opp.state = 'idle';
        opp.stateTimer = 0;
      }
      this.spawnPop('SEM DEFESA!', opp.x, opp.y + 1.85, '#f87171');
    }
    const freeze = full ? 0.62 : 0.18;
    this.hitstopTimer = Math.max(this.hitstopTimer, freeze);
    this.superTimer = this.superDuration = full ? 0.95 : 0.3;
    this.superFocusX = f.x;
    this.superKey++;
    this.superCutin = {
      slot: f.index === 0 ? 'p1' : 'p2',
      fighterId: f.id,
      name: fd.name,
      move: full ? this.specialMoveName(f) : fd.subSpecialName,
      full,
      key: this.superKey,
    };
    this.superCutinTimer = full ? 1.15 : 0.55;
    if (full) { this.shakeTimer = 0.12; this.shakeAmp = 0.05; }
    this.emitHud();
  }

  /** Nome do especial que vai sair agora (vários têm duas versões "A / B"). */
  private specialMoveName(f: FighterRuntime): string {
    const parts = FIGHTERS[f.id].specialName.split(' / ');
    if (parts.length < 2) return parts[0];
    const second =
      (f.id === 'carlos' && f.nextCarlosForm === 'crente') ||
      (f.id === 'pedro' && f.form === 'hulk') ||
      (f.id === 'davi' && f.form === 'daviPurple');
    return second ? parts[1] : parts[0];
  }

  // ───────────────────────── Escala de Poder da Família ─────────────────────────
  // (combat/power.ts tem os números; aqui só a mecânica. Tudo é simulação: vale no rollback.)

  /** Fúria da Família disponível: vida ≤ 25%, ainda não usada nesta partida */
  private furiaReady(f: FighterRuntime): boolean {
    return this.matchPhase === 'fighting' && !f.furiaUsed && f.hp > 0 && f.hp <= f.maxHp * FURIA_HP;
  }

  /**
   * Botão + direção → degrau da escada de poder (jogador; a CPU aperta o degrau direto):
   * Frente+Especial = Supremo (3 níveis) · Trás+Especial = Super 2 (2 níveis) · ↓+Especial = Turbinado
   * Especial com a Fúria disponível = Fúria · Defesa+Provocar = Modo Família
   * Trás+Forte = Projétil · Frente+Forte (longe) = Investida · Forte com o adversário no ar = Contra-pulo
   */
  private resolvePowerCommand(f: FighterRuntime, action: PressAction): PressAction {
    const fwd = this.isHeld(f.index, f.facing === 1 ? 'right' : 'left');
    const back = this.isHeld(f.index, f.facing === 1 ? 'left' : 'right');
    const down = this.isHeld(f.index, 'down');
    // a CPU aperta cada degrau pelo nome (andando para trás ela não "vira" projétil sem querer)
    if (f.index === 1 && this.isP2Cpu()) return action === 'special' && down ? 'subSpecial' : action;
    if (action === 'special') {
      if (down) return 'subSpecial';
      if (fwd && f.meter >= POWER_COST.supremo) return 'supremo';
      if (back && f.meter >= POWER_COST.super2) return 'super2';
      if (this.furiaReady(f)) return 'furia';
      return 'special';
    }
    if (action === 'taunt' && this.isHeld(f.index, 'guard') && f.meter >= POWER_COST.familyMode && !((f.familyTimer ?? 0) > 0)) {
      return 'familyMode';
    }
    if (action === 'heavy' && !down && f.y <= 0.02 && ['idle', 'move', 'crouch', 'guard'].includes(f.state)) {
      const opp = this.fighters?.[f.index === 0 ? 1 : 0];
      if (!opp) return action;
      const dist = Math.abs(opp.x - f.x);
      if (back && (f.projCooldown ?? 0) <= 0) return 'projectile';
      if (fwd && dist > GRAB_RANGE + 0.6) return 'rush';
      if (!fwd && !back && opp.y > 0.7 && dist < 2.6) return 'antiAir';
    }
    return action;
  }

  /** nível 1 — especiais grátis: Investida, Projétil e Contra-pulo */
  private tryFreeSpecial(f: FighterRuntime, kind: 'rush' | 'projectile' | 'antiAir') {
    if (!['idle', 'move', 'crouch', 'guard'].includes(f.state) || f.y > 0.02) return;
    if (this.gameMode === 'training' && f.index === 0) this.trainingStats.done.add(kind);
    const base = { minRange: 0, blockstun: 0.2, heavy: true } as const;
    if (kind === 'rush') {
      this.startAttackMove(
        f,
        { ...base, id: 'heavy', label: 'Investida', startup: 0.16, active: 0.16, recovery: 0.32, damage: FREE_SPECIAL.rush.damage, range: 1.8, hitstun: 0.42, push: 3.6, hitstop: 0.075, lunge: 9 },
        'rush'
      );
    } else if (kind === 'projectile') {
      if ((f.projCooldown ?? 0) > 0) return;
      const P = FREE_SPECIAL.projectile;
      f.projCooldown = P.cooldown;
      this.startAttackMove(
        f,
        { ...base, id: 'heavy', label: 'Arremesso', startup: P.delay, active: 0.08, recovery: 0.3, damage: 0, range: 0, hitstun: 0, push: 0, hitstop: 0 },
        'projectile'
      );
      this.spawnProjectile(FREE_PROJECTILE[f.id] ?? 'chinelo', f, P.speed, 0, P.damage, false, 0.4, 0, undefined, f.y + 1.3, P.delay);
    } else {
      f.hitInvuln = Math.max(f.hitInvuln, FREE_SPECIAL.antiAir.invuln);
      this.startAttackMove(
        f,
        { ...base, id: 'heavy', label: 'Contra-pulo', startup: 0.06, active: 0.14, recovery: 0.34, damage: FREE_SPECIAL.antiAir.damage, range: 1.7, hitstun: 0.5, push: 2.6, hitstop: 0.08, knockdown: true, antiAir: true },
        'antiAir'
      );
    }
  }

  /** ⚡ Modo Família: gasta 1 nível e fica mais forte e rápido por 8 s */
  private tryFamilyMode(f: FighterRuntime) {
    if (!['idle', 'move', 'crouch', 'guard'].includes(f.state) || f.y > 0.02) return;
    if (f.meter < POWER_COST.familyMode || (f.familyTimer ?? 0) > 0) return;
    f.meter -= POWER_COST.familyMode;
    f.familyTimer = FAMILY_MODE.duration;
    if (this.gameMode === 'training' && f.index === 0) this.trainingStats.done.add('familyMode');
    this.startAttackMove(f, {
      id: 'combo', label: 'Modo Família', startup: 0.1, active: 0.1, recovery: 0.4,
      damage: 0, minRange: 0, range: 0, hitstun: 0, blockstun: 0, push: 0, hitstop: 0,
      anim: hasAnim(f.id, 'taunt') ? 'taunt' : 'win',
    }, 'familyMode');
    this.snd.playTransform();
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.12);
    this.spawnSparks(f.x, f.y + 1.1, 0xfbbf24, 22, true);
    this.spawnSparks(f.x, f.y + 0.4, 0xffffff, 10);
    this.castVoice(f, 'taunt', 0);
    this.emitHud();
  }

  /** Super 2, Golpe Supremo e Fúria: golpe de entrada que, se conectar, vira sequência */
  private tryPowerSuper(f: FighterRuntime, kind: PowerKind) {
    if (['hitstun', 'blockstun', 'knockdown', 'transform', 'victory'].includes(f.state)) return;
    if (f.y > 0.08 || f.powerSeq || this.matchPhase !== 'fighting') return;
    if (kind === 'furia') {
      if (!this.furiaReady(f)) return;
      f.furiaUsed = true;
    } else {
      const cost = POWER_COST[kind];
      if (f.meter < cost) return;
      f.meter -= cost;
    }
    if (this.gameMode === 'training' && f.index === 0) this.trainingStats.done.add(kind);
    this.emitGame({ type: 'special', who: f.index, fighter: f.id, sub: false });
    f.specialTag = { id: 'special', until: this.worldTime + 3 };
    this.snd.playSpecial();
    this.comment('super', 0.7, 200);
    this.beginSuperCutin(f, true);
    if (this.superCutin) this.superCutin = { ...this.superCutin, move: POWER_NAMES[kind] };
    if (kind === 'supremo') this.hitstopTimer = Math.max(this.hitstopTimer, 0.85);
    this.powerCine = { key: (this.powerCine?.key ?? 0) + 1, kind, until: this.worldTime + (kind === 'supremo' ? 3.2 : 2.2) };
    f.hitInvuln = Math.max(f.hitInvuln, SUPER_INVULN[kind]);
    this.castVoice(f, 'special', 0);
    this.startAttackMove(
      f,
      {
        id: 'special', label: POWER_NAMES[kind], startup: 0.1, active: 0.3, recovery: 0.45,
        damage: 30, minRange: 0, range: 2.6, hitstun: 1.4, blockstun: 0.3, push: 0.3, hitstop: 0.06,
        lunge: kind === 'supremo' ? 10 : 8.5, heavy: true, power: kind,
      },
      kind
    );
    f.activeMoveAnim = 'special';
    this.spawnSparks(f.x, f.y + 1.1, POWER_SEQ[kind].color, 18, true);
    this.emitHud();
  }

  /** golpe "parado" usado como pose durante a sequência (sem caixa de acerto: dano vem do passo) */
  private powerPose(kind: PowerKind, anim: string): MoveSpec {
    return {
      id: 'special', label: POWER_NAMES[kind], startup: 0.02, active: 0.06, recovery: 9,
      damage: 0, minRange: 0, range: 0, hitstun: 0, blockstun: 0, push: 0, hitstop: 0, anim,
    };
  }

  private beginPowerSeq(f: FighterRuntime, opp: FighterRuntime, kind: PowerKind) {
    f.powerSeq = { kind, t: 0, step: 0 };
    f.vx = 0;
    opp.vx = 0;
    f.activeMove = this.powerPose(kind, 'special');
    f.activeMoveAnim = 'special';
    f.moveElapsed = 0;
    if (!this.resim) {
      // câmera fecha na dupla (o Supremo fecha mais e gira)
      this.koCamDur = kind === 'supremo' ? 1.9 : 1.2;
      this.koCamTimer = this.koCamDur;
      this.koCamK = kind === 'supremo' ? 0.5 : 0.3;
      this.koCamX = (f.x + opp.x) / 2;
      this.koCamSide = f.facing;
      this.shakeTimer = Math.max(this.shakeTimer, 0.2);
      this.shakeAmp = Math.max(this.shakeAmp, 0.12);
    }
  }

  /** um quadro da sequência: segura o adversário na frente e solta cada golpe na hora marcada */
  private stepPowerSeq(f: FighterRuntime, opp: FighterRuntime, dt: number) {
    const seq = f.powerSeq;
    if (!seq) return;
    const def = POWER_SEQ[seq.kind];
    seq.t += dt;
    f.vx = 0;
    if (opp.state !== 'knockdown' && opp.hp > 0) {
      const hold = Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, f.x + f.facing * 1.0));
      opp.x += (hold - opp.x) * (1 - Math.exp(-20 * dt));
      opp.vx = 0;
      opp.state = 'hitstun';
      opp.stateTimer = 0;
      opp.stunDuration = Math.max(opp.stunDuration, 0.6);
      opp.noGuardTimer = Math.max(opp.noGuardTimer, 0.3);
    }
    // um golpe por quadro: em aparelho lento (quadro longo) cada pancada ainda entra separada
    if (seq.step < def.steps.length && seq.t >= def.steps[seq.step].at && this.matchPhase === 'fighting') {
      const st = def.steps[seq.step++];
      f.activeMove = this.powerPose(seq.kind, st.anim);
      f.activeMoveAnim = st.anim;
      f.moveElapsed = 0;
      const before = opp.hp;
      this.applyHit(f, opp, st.damage, st.final ? 3.2 : 0.2, st.final ? 0.16 : 0.06, true, Boolean(st.final));
      if (st.final && opp.hp > 0 && opp.state === 'knockdown') this.launchDown(f, opp, 1.05, f.facing);
      if (!this.resim && opp.hp < before) {
        this.spawnSparks(opp.x, opp.y + 1.2, def.color, st.final ? 26 : 10, Boolean(st.final));
        if (st.final) {
          this.spawnBurst(opp.x, opp.y + 1.2);
          this.shakeTimer = Math.max(this.shakeTimer, 0.35);
          this.shakeAmp = Math.max(this.shakeAmp, 0.3);
        }
      }
    }
    if ((seq.t >= def.end && seq.step >= def.steps.length) || this.matchPhase !== 'fighting' || opp.hp <= 0) {
      f.powerSeq = null;
      // fim: uma recuperação curta antes de poder agir de novo
      f.activeMove = { ...this.powerPose(seq.kind, 'special'), startup: 0, active: 0, recovery: 0.4 };
      f.moveElapsed = 0;
    }
  }

  private trySpecial(f: FighterRuntime, isSub: boolean) {
    if (['hitstun', 'blockstun', 'knockdown', 'transform', 'victory'].includes(f.state)) return;
    if (f.y > 0.08) return;

    if (f.id === 'davi') {
      if (f.state === 'attack') return;
      const cost = isSub ? 50 : 100;
      if (f.meter < cost) return;
      f.meter -= cost;
      f.daviSpecialCooldown = 1.2;
      if (isSub) f.armorTimer = EX_ARMOR.time;
      else f.hitInvuln = Math.max(f.hitInvuln, SUPER_INVULN.super1);
      if (this.gameMode === 'training' && f.index === 0) this.trainingStats.done.add(isSub ? 'subSpecial' : 'special');
      this.emitGame({ type: 'special', who: f.index, fighter: f.id, sub: isSub });
      f.specialTag = { id: isSub ? 'subSpecial' : 'special', until: this.worldTime + 2.5 };
      this.beginSuperCutin(f, !isSub);
      if (isSub) {
        this.snd.playDaviSpecial('purple');
        this.activateTransform(f, 'daviPurple', 10);
        this.setBark(f, 'subSpecial');
        this.speak(f, 'davi', 'preguica', 2500);
      } else {
        const finisher = f.form === 'daviPurple';
        this.snd.playDaviSpecial(finisher ? 'final' : 'hearts');
        if (!finisher) {
          f.form = 'daviPurple';
          f.formTimer = 8;
        }
        if (!finisher) this.setBark(f, 'special');
        if (!this.speak(f, 'davi', finisher ? 'videogame' : 'outra', finisher ? 0 : 2500) && finisher) {
          // voz ocupada: mostra a frase do golpe final mesmo assim
          f.bark = clipText('davi', 'videogame') ?? 'Vamos jogar videogame.';
          f.barkTimer = 2.4;
        }
        this.spawnSparks(f.x, f.y + 1.1, finisher ? 0x22c55e : 0x60a5fa, 20, false);
        if (finisher) {
          this.spawnSparks(f.x, f.y + 1.1, 0xffffff, 8);
          this.spawnSparks(f.x, f.y + 1.1, 0xa855f7, 8);
        }
        this.startAttackMove(f, {
          id: 'special', label: finisher ? 'Paixão Alviverde' : 'Super Gamer',
          startup: 0.3, active: 0.2, recovery: 0.45,
          damage: finisher ? 145 : 115, minRange: 0, range: 2.7,
          hitstun: 0.45, blockstun: 0.25, push: 4.5, hitstop: 0.1,
          // avança de verdade (antes quase não saía do lugar e o especial de barra cheia errava a meia distância)
          lunge: finisher ? 7.5 : 6.5, heavy: true, knockdown: true,
        });
        f.activeMoveAnim = 'special';
      }
      this.emitHud();
      return;
    }

    const cost = isSub ? 50 : 100;
    const actualSub = isSub || f.meter < 100;
    if (f.meter < (actualSub ? 50 : cost)) return;

    f.meter = Math.max(0, f.meter - (actualSub ? 50 : 100));
    // Especial Turbinado aguenta um golpe; o Super 1 é invencível no começo
    if (actualSub) f.armorTimer = EX_ARMOR.time;
    else f.hitInvuln = Math.max(f.hitInvuln, SUPER_INVULN.super1);
    if (this.gameMode === 'training' && f.index === 0) this.trainingStats.done.add(actualSub ? 'subSpecial' : 'special');
    this.emitGame({ type: 'special', who: f.index, fighter: f.id, sub: actualSub });
    f.specialTag = { id: actualSub ? 'subSpecial' : 'special', until: this.worldTime + 2.5 };
    this.snd.playSpecial();
    if (!actualSub) this.comment('super', 0.5, 200);
    this.beginSuperCutin(f, !actualSub);
    let moveAnim: string | undefined;

    if (f.id === 'juraci') {
      moveAnim = 'special';
      if (!actualSub) {
        this.setBark(f, 'special');
        this.castVoice(f, 'special');
        // o bolo sai da mão no quadro do arremesso (animação gerada no Kling)
        this.spawnProjectile('cake', f, 10.5, 0, 155, true, 0.44, 0, undefined, undefined, JURACI_THROW_AT);
      } else {
        this.setBark(f, 'subSpecial');
        this.castVoice(f, 'subSpecial');
        this.spawnCameo('dada', f);
      }
    } else if (f.id === 'carlos') {
      if (!actualSub) {
        const next = f.nextCarlosForm;
        f.nextCarlosForm = next === 'gordao' ? 'crente' : 'gordao';
        this.activateTransform(f, next, 10);
        if (next === 'crente') {
          this.snd.playBless();
          // fala própria do Modo Fé (se o arquivo existir); nunca a fala do Gordão
          if (!this.speak(f, 'carlos', 'fe')) {
            f.bark = 'Modo Fé ativado!';
            f.barkTimer = 2.2;
          }
        } else {
          this.setBark(f, 'special');
          this.castVoice(f, 'special');
        }
      } else {
        moveAnim = 'special';
        this.setBark(f, 'subSpecial');
        this.castVoice(f, 'subSpecial');
        this.spawnProjectile('notes', f, 9.0, 0, 85, false, 0.4, 0);
      }
    } else if (f.id === 'pedro') {
      if (!actualSub) {
        if (f.form === 'hulk') {
          moveAnim = 'hulkBlast';
          this.setBark(f, 'special');
          this.castVoice(f, 'special');
          this.spawnProjectile('beerBlast', f, 11.5, 0, 130, true, 0.46, 0);
        } else {
          this.activateTransform(f, 'hulk', 10);
          this.moveVoice(f, actualSub, 'drink');
          this.setBark(f, 'special');
        }
      } else {
        moveAnim = 'smoke';
        this.setBark(f, 'subSpecial');
        this.castVoice(f, 'subSpecial');
        this.spawnProjectile('smoke', f, 6.2, 0, 75, false, 0.46, 0);
      }
    } else if (f.id === 'daniel') {
      if (!actualSub) {
        this.activateTransform(f, 'praia', 10);
        this.moveVoice(f, actualSub, 'praia');
        this.setBark(f, 'special');
        this.spawnCameo('dog', f);
      } else {
        moveAnim = 'dance';
        this.castVoice(f, 'subSpecial');
        this.setBark(f, 'subSpecial');
        this.spawnProjectile('notes', f, 9.6, 0, 78, false, 0.38, 0);
      }
    } else if (f.id === 'franciely') {
      if (!actualSub) {
        this.activateTransform(f, 'brava', 10);
        this.castVoice(f, 'special');
        this.setBark(f, 'special');
      } else {
        moveAnim = 'mama';
        this.castVoice(f, 'subSpecial');
        this.setBark(f, 'subSpecial');
        this.spawnProjectile('milk', f, 11.8, 0, 82, false, 0.38, 0);
      }
    } else if (f.id === 'gabi') {
      moveAnim = 'dance';
      if (!actualSub) {
        this.setBark(f, 'special');
        this.castVoice(f, 'special');
        this.spawnProjectile('superL', f, 10.2, 0, 125, true, 0.48, 0);
        const opp = this.fighters?.[f.index === 0 ? 1 : 0];
        const targetX = opp ? opp.x : f.x + f.facing * 3.5;
        for (let i = 0; i < 4; i++) {
          this.spawnProjectile(
            'brigadeiro',
            f,
            0,
            -5.5,
            42,
            false,
            0.34,
            10,
            targetX + (i - 1.5) * 0.9,
            5.2 + i * 0.7
          );
        }
      } else {
        this.setBark(f, 'subSpecial');
        this.moveVoice(f, actualSub, 'sing');
        this.spawnProjectile('notes', f, 9.5, 0, 80, false, 0.4, 0);
      }
    } else if (f.id === 'paula') {
      if (!actualSub) {
        moveAnim = 'special';
        this.setBark(f, 'special');
        this.moveVoice(f, actualSub, 'lunch');
        for (let i = 0; i < 3; i++) {
          this.spawnProjectile(
            'food',
            f,
            9.5 + i * 1.4,
            1.8 + i * 0.7,
            58,
            i === 2,
            0.38,
            8.5,
            f.x + f.facing * 0.7,
            1.1 + i * 0.25
          );
        }
      } else {
        this.activateTransform(f, 'paulaFury', 9.5);
        this.castVoice(f, 'subSpecial');
        this.setBark(f, 'subSpecial');
      }
    } else if (f.id === 'tainara') {
      if (!actualSub) {
        this.activateTransform(f, 'ricePower', 10);
        this.moveVoice(f, actualSub, 'arroz');
        this.setBark(f, 'special');
      } else {
        moveAnim = 'special';
        this.moveVoice(f, actualSub, 'cuidado');
        this.setBark(f, 'subSpecial');
        this.spawnCameo('kid', f);
      }
    } else if (f.id === 'vinicius') {
      this.setBark(f, actualSub ? 'subSpecial' : 'special');
      this.castVoice(f, actualSub ? 'subSpecial' : 'special');
      if (!actualSub) {
        // Degradê na Navalha: a máquina sai da mão girando e derruba
        moveAnim = 'special';
        this.spawnProjectile('clipper', f, 11.2, 0, 128, true, 0.42, 0, undefined, f.y + 1.25);
        this.spawnSparks(f.x + f.facing * 0.7, f.y + 1.3, 0x3f2a1e, 10);
      } else {
        // Promoção Relâmpago: carrinho de mercado rolando rente ao chão
        moveAnim = 'medium';
        this.spawnProjectile('cart', f, 8.6, 0, 84, false, 0.55, 0, undefined, f.y + 0.55);
      }
    } else if (f.id === 'dada') {
      this.setBark(f, actualSub ? 'subSpecial' : 'special');
      this.castVoice(f, actualSub ? 'subSpecial' : 'special');
      if (!actualSub) {
        // "JÁ VOU, JURACI!": sai correndo com rodo e balde e atropela quem estiver no caminho
        this.startAttackMove(f, {
          id: 'special', label: 'Já Vou, Juraci!',
          startup: 0.2, active: 0.34, recovery: 0.42,
          damage: 122, minRange: 0, range: 2.4,
          hitstun: 0.45, blockstun: 0.25, push: 4.8, hitstop: 0.09,
          lunge: 8.6, heavy: true, knockdown: true,
        });
        f.activeMoveAnim = 'special';
        this.spawnSparks(f.x, f.y + 0.4, 0x93c5fd, 10, true);
        this.emitHud();
        return;
      }
      // "Cuidado que o chão tá molhado": vira o balde e a água corre rente ao chão (quem pisa escorrega)
      moveAnim = 'splash';
      this.spawnProjectile('water', f, 7.2, 0, 72, false, 0.6, 0, undefined, f.y + 0.3, 0.16);
    } else if (f.id === 'mateus') {
      this.setBark(f, actualSub ? 'subSpecial' : 'special');
      this.castVoice(f, actualSub ? 'subSpecial' : 'special');
      if (!actualSub) {
        // Choro Sônico: onda de choro na altura do rosto, rápida, derruba
        moveAnim = 'special';
        this.spawnProjectile('cry', f, 12.4, 0, 122, true, 0.5, 0, undefined, f.y + 1.05);
        this.shakeTimer = 0.18;
        this.shakeAmp = 0.12;
      } else {
        // Fralda Nuclear: nuvem verde lenta que flutua pela arena
        moveAnim = 'medium';
        this.spawnProjectile('diaper', f, 3.4, 0, 86, false, 0.62, 0, undefined, f.y + 0.75);
        this.spawnSparks(f.x - f.facing * 0.2, f.y + 0.6, 0x84cc16, 12, true);
      }
    } else if (f.id === 'alana') {
      this.setBark(f, actualSub ? 'subSpecial' : 'special');
      this.castVoice(f, actualSub ? 'subSpecial' : 'special');
      if (!actualSub) {
        // Lancheira Voadora: arremesso com as duas mãos, em arco baixo, derruba
        moveAnim = 'special';
        this.spawnProjectile('lunchbox', f, 10.4, 2.2, 118, true, 0.42, 9, undefined, f.y + 0.95);
      } else {
        // Birra Turbo: se joga no chão girando e solta uma onda de choro rente ao chão
        moveAnim = 'lowHeavy';
        this.spawnProjectile('tears', f, 7.6, 0, 80, false, 0.5, 0, undefined, f.y + 0.35);
        this.spawnSparks(f.x, f.y + 0.4, 0x7dd3fc, 14, true);
      }
    }

    if (f.state !== 'transform') {
      f.state = 'attack';
      f.stateTimer = 0;
      f.activeMoveAnim = moveAnim;
      const juraciThrow = f.id === 'juraci' && !actualSub;
      f.activeMove = {
        id: 'special',
        label: 'Especial',
        startup: juraciThrow ? JURACI_THROW_AT : 0.16,
        active: 0.08,
        recovery: juraciThrow ? 0.4 : 0.28,
        damage: 0,
        minRange: 0,
        range: 0,
        hitstun: 0,
        blockstun: 0,
        push: 0,
        hitstop: 0,
      };
      f.moveElapsed = 0;
      f.moveHitConnected = true;
    }
  }

  private activateTransform(f: FighterRuntime, form: FormId, duration: number) {
    f.form = form;
    f.formTimer = duration;
    f.state = 'transform';
    f.stateTimer = 0;
    f.activeMove = null;
    f.activeMoveAnim = undefined;
    this.snd.playTransform();
    this.spawnSparks(f.x, f.y + 1.1, FORMS[form].auraHex, 16);
    this.funSay(f, 'transform', undefined, 2600);
  }

  private spawnProjectile(
    kind: ProjectileKind,
    owner: FighterRuntime,
    speedX: number,
    vy: number,
    damage: number,
    knockdown: boolean,
    radius: number,
    gravity: number,
    overrideX?: number,
    overrideY?: number,
    delay = 0
  ) {
    const mesh = buildProjectileMesh(kind);
    setProjectileFacing(mesh, owner.facing);
    const startX = overrideX ?? owner.x + owner.facing * 0.85;
    const startY = overrideY ?? owner.y + 1.15;
    mesh.position.set(startX, startY, 0.08);
    this.scene.add(mesh);

    const proj: ActiveProjectile = {
      netId: ++this.netIdSeq,
      mesh,
      kind,
      ownerIndex: owner.index,
      facing: owner.facing,
      x: startX,
      y: startY,
      vx: speedX === 0 ? 0 : owner.facing * speedX,
      vy,
      damage,
      knockdown,
      radius,
      life: 2.3 + delay,
      gravity,
      delay,
      age: 0,
    };
    this.projectiles.push(proj);
    if (delay > 0) mesh.visible = false;
    return proj;
  }

  private spawnCameo(kind: 'dog' | 'dada' | 'kid', owner: FighterRuntime) {
    const mesh = buildCameoMesh(kind, this.shadowTex);
    const startX = Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, owner.x - owner.facing * 2.2));
    mesh.position.set(startX, 0, kind === 'kid' ? 0.35 : 0.18);
    updateCameoVisual(mesh, kind === 'dog' ? 'dog_run' : kind, owner.facing);
    this.scene.add(mesh);

    // o boto do Daniel (no lugar do antigo doguinho): assobia ao entrar; se o adversário for o Pedro,
    // ele trava, olha o boto e solta o "Nossa, Daniel... que botão!" (corações saindo dele)
    if (kind === 'dog') {
      this.later(() => {
        if (!this.disposed) this.snd.playDolphin();
      }, 250);
      const foe = this.foeOf(owner);
      if (foe?.id === 'pedro' && !this.resim) {
        this.later(() => {
          if (this.disposed) return;
          this.speak(foe, 'pedro', 'botao', 0);
          this.spawnSparks(foe.x, foe.y + 2.1, 0xec4899, 12, true);
        }, 900);
      }
    }
    // a participação responde logo depois da fala do dono do golpe, sem atropelar
    const who = kind === 'dada' ? 'dada' : null;
    if (who) {
      // Dadá (batizado): às vezes chega com um "Ó Glória! Chão limpinho!"
      const key = Math.random() < 0.5 ? 'reply' : igKey('gloria');
      this.later(() => {
        if (!this.disposed) this.speak(owner, who, key, 0);
      }, 1700);
    }

    this.cameos.push({
      netId: ++this.netIdSeq,
      mesh,
      kind,
      ownerIndex: owner.index,
      x: startX,
      vx: owner.facing * (kind === 'dog' ? 8.2 : kind === 'kid' ? 7.0 : 5.4),
      damage: kind === 'dog' ? 75 : kind === 'kid' ? 95 : 80,
      hitDone: false,
      // o Dadá fica um pouco mais: vira o balde, esfrega, faz joinha e vai embora
      life: kind === 'dada' ? 3.6 : kind === 'dog' ? 2.3 : 1.9,
      age: 0,
      wetZoneX: kind === 'dada' ? owner.x + owner.facing * 2.6 : undefined,
      dir: owner.facing,
    });
  }

  private spawnBurst(x: number, y: number) {
    if (this.resim) return;
    this.netHost?.fx({ k: 'burst', x, y });
    this.fx.spawnBurst(x, y);
  }

  private sparkMaterial(colorHex: number, hearts: boolean): THREE.MeshBasicMaterial {
    return this.fx.sparkMaterial(colorHex, hearts);
  }

  /** Tira um efeito de cena e libera geometria/material (texturas são compartilhadas e ficam). */
  private removeFx(obj: THREE.Object3D) {
    this.fx.removeFx(obj);
  }

  /**
   * Compila antes da luta os shaders de faísca, explosão e projéteis destes lutadores,
   * para o primeiro golpe forte/especial não travar a tela.
   */
  private warmupEffects(kinds: ProjectileKind[]) {
    const holder = new THREE.Group();
    holder.position.set(0, -50, 0);
    holder.add(buildBurstMesh());
    for (const k of kinds) holder.add(buildProjectileMesh(k));
    for (const hex of [0x93c5fd, 0xff9f1c, 0xfef08a]) holder.add(new THREE.Mesh(this.fx.sparkGeo, this.sparkMaterial(hex, false)));
    holder.add(new THREE.Mesh(this.fx.heartGeo, this.sparkMaterial(0xec4899, true)));
    this.scene.add(holder);
    try {
      this.renderer.compile(this.scene, this.camera);
      // texturas dos efeitos: envia para a GPU já (quando a imagem terminar de baixar)
      const maps = new Set<THREE.Texture>();
      holder.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
        if (mat && !Array.isArray(mat) && mat.map) maps.add(mat.map);
      });
      const upload = (tex: THREE.Texture, tries: number) => {
        const img = tex.image as { complete?: boolean; width?: number } | undefined;
        if (img && (img.complete || img.width)) this.renderer.initTexture(tex);
        else if (tries > 0 && !this.disposed) setTimeout(() => upload(tex, tries - 1), 250);
      };
      for (const tex of maps) upload(tex, 40);
    } finally {
      // Fica fora de cena mas NÃO é liberado: enquanto estes materiais existirem, o three.js
      // mantém os shaders compilados, e os efeitos criados durante a luta reaproveitam.
      this.scene.remove(holder);
      if (this.fxKeepAlive) this.removeFx(this.fxKeepAlive);
      this.fxKeepAlive = holder;
    }
  }

  /** Envia para a GPU, antes da luta, os atlas dos lutadores (golpes, especiais, transformações). */
  private warmupFighterTextures() {
    if (!this.fighters) return;
    const texs: (THREE.Texture | undefined)[] = [];
    for (const f of this.fighters) {
      const r = f.rig;
      // só o que o boneco já usa (atlas moderno); tiers antigos carregam sob demanda
      texs.push(...r.loadedTextures());
    }
    const upload = (tex: THREE.Texture, tries: number) => {
      const img = tex.image as { complete?: boolean; width?: number } | undefined;
      if (img && (img.complete || img.width)) this.renderer.initTexture(tex);
      else if (tries > 0 && !this.disposed) setTimeout(() => upload(tex, tries - 1), 250);
    };
    for (const t of new Set(texs)) if (t) upload(t, 40);
  }

  private spawnSparks(x: number, y: number, colorHex: number, count = 10, hearts = false) {
    if (this.resim) return;
    this.netHost?.fx({ k: 'sparks', x, y, c: colorHex, n: count, h: hearts });
    this.fx.spawnSparks(x, y, colorHex, count, hearts);
  }

  // ------------------------------------------------ online: anfitrião → convidado

  /** Anfitrião: liga/desliga o envio do mundo da luta para o convidado. */
  public setNetHost(sink: { world: (s: WorldSnap) => void; fx: (e: FxEvent) => void } | null) {
    this.netHost = sink;
    this.netSeq = 0;
  }

  private netFighter(f: FighterRuntime): NetFighter {
    const m = f.activeMove;
    return packFighter({
      x: f.x,
      y: f.y,
      vx: f.vx,
      vy: f.vy,
      f: f.facing,
      st: f.state,
      t: f.stateTimer,
      m: f.state === 'attack' && m ? { id: m.id, s: m.startup, a: m.active, r: m.recovery } : null,
      an: f.activeMoveAnim,
      fo: f.form,
      hf: f.rig.hitFlashTimer ?? 0,
      lg: f.lowGuard,
      sd: Math.round((f.stunDuration || 0) * 1000) / 1000,
      sl: f.slipTimer > 0,
      dn: f.hp <= 0,
      bl: f.blessTimer ? Math.round(f.blessTimer * 10) / 10 : undefined,
    });
  }

  private emitWorld() {
    if (!this.fighters || !this.netHost) return;
    const [f1, f2] = this.fighters;
    const r = (v: number) => Math.round(v * 1000) / 1000;
    this.netHost.world({
      t: performance.now(),
      n: ++this.netSeq,
      ph: this.matchPhase,
      hs: r(this.hitstopTimer),
      sm: r(this.slowmoTimer),
      sup: this.superTimer > 0 ? [r(this.superTimer), r(this.superDuration), r(this.superFocusX)] : null,
      p: [this.netFighter(f1), this.netFighter(f2)],
      pr: this.projectiles.map((p) => ({
        id: p.netId ?? 0,
        k: p.kind,
        x: r(p.x),
        y: r(p.mesh.position.y),
        f: p.facing,
        v: p.mesh.visible,
        rz: r(p.mesh.rotation.z),
        sc: r(p.mesh.scale.x),
      })),
      cm: this.cameos.map((c) => ({
        id: c.netId ?? 0,
        k: c.kind,
        x: r(c.x),
        y: r(c.mesh.position.y),
        a: c.anim ?? c.kind,
        f: c.vx >= 0 ? 1 : -1,
      })),
    });
  }

  /**
   * Convidado: começa a mesma luta só para DESENHAR. Quem decide tudo é o anfitrião; aqui entram
   * os retratos (pushNetWorld) e os efeitos (applyNetFx). Sons e falas chegam pelo repasse de áudio.
   */
  public startMirrorMatch(p1: FighterId, p2: FighterId, stageId: StageId) {
    this.gameMode = 'online';
    this.cpuAi = null;
    this.cpuAiFor = null;
    this.loadStage(stageId);
    this.spawnFighters(p1, p2);
    this.clearEntities();
    this.matchToken++;
    this.warmupEffects(['cake', 'beerBlast', 'smoke', 'milk', 'superL', 'brigadeiro', 'food', 'notes', 'cigarette', 'chinelo', 'pizza', 'pan', 'rice', 'controller', 'count1', 'count2', 'count3', 'clipper', 'cart', 'lunchbox', 'tears', 'cry', 'diaper', 'pacifier', 'water']);
    this.warmupFighterTextures();
    this.screenMode = 'fight';
    this.updateProjection();
    this.paused = false;
    this.finishWinner = null;
    this.introQueue = [];
    this.matchPhase = 'intro';
    this.setMirror(true);
    if (this.fighters) {
      this.fighters[0].x = -2.2;
      this.fighters[1].x = 2.2;
      this.fighters[1].facing = -1;
      this.syncFighterTransforms();
    }
  }

  private setMirror(on: boolean) {
    for (const p of this.mirrorProj.values()) this.removeFx(p.mesh);
    for (const c of this.mirrorCameo.values()) this.removeFx(c.mesh);
    {
      this.mirrorProj.clear();
      this.mirrorCameo.clear();
      this.mirrorBuf.clear();
      this.mirrorFlash = [0, 0];
    }
    this.mirror = on;
  }

  public isMirror() {
    return this.mirror;
  }

  public pushNetWorld(s: WorldSnap) {
    if (this.mirror) this.mirrorBuf.push(s, performance.now());
  }

  public applyNetFx(e: FxEvent) {
    if (!this.mirror) return;
    if (e.k === 'sparks') this.fx.spawnSparks(e.x, e.y, e.c, e.n, e.h);
    else if (e.k === 'burst') this.fx.spawnBurst(e.x, e.y);
    else if (e.k === 'pop') this.spawnPop(e.tx, e.x, e.y, e.c);
    else if (e.k === 'shake') {
      this.shakeTimer = e.t;
      this.shakeAmp = e.a;
    } else if (e.k === 'dove') this.spawnDove(e.i, e.x, e.y);
  }

  /** Para a diagnose/testes: quantos retratos o convidado tem na fila. */
  public mirrorStats() {
    return { buffered: this.mirrorBuf.size, projectiles: this.mirrorProj.size };
  }

  private updateMirror(dt: number) {
    if (!this.fighters) return;
    const [f1, f2] = this.fighters;
    const snap = this.mirrorBuf.sample(performance.now(), dt * 1000);
    if (!snap) {
      this.updateFightCamera(dt);
      return;
    }
    this.matchPhase = snap.ph as typeof this.matchPhase;
    this.slowmoTimer = snap.sm;
    if (snap.sup) {
      this.superTimer = snap.sup[0];
      this.superDuration = snap.sup[1];
      this.superFocusX = snap.sup[2];
    } else this.superTimer = 0;
    snap.p.forEach((nf, i) => {
      const f = this.fighters![i];
      f.x = nf.x;
      f.y = nf.y;
      f.vx = nf.vx;
      f.vy = nf.vy;
      f.facing = nf.f;
      // caído: o tempo no chão não vem pela rede, conta aqui (só para a animação da queda)
      if (nf.st === 'knockdown') f.downTime = nf.y <= 0.02 ? (f.state === 'knockdown' ? f.downTime + dt : nf.t) : 0;
      else f.downTime = 0;
      f.state = nf.st;
      f.stateTimer = nf.t;
      f.lowGuard = nf.lg;
      f.stunDuration = nf.sd ?? f.stunDuration;
      f.slipTimer = nf.sl ? 0.1 : 0;
      if (nf.dn) f.hp = 0;
      else if (f.hp <= 0) f.hp = f.maxHp;
      f.form = nf.fo;
      f.blessTimer = nf.bl ?? 0;
      f.activeMoveAnim = nf.an as FighterRuntime['activeMoveAnim'];
      f.activeMove = nf.m
        ? ({ id: nf.m.id, startup: nf.m.s, active: nf.m.a, recovery: nf.m.r } as unknown as MoveSpec)
        : null;
      // o clarão de acerto dispara quando o anfitrião acende um novo
      if (nf.hf > this.mirrorFlash[i] + 0.01) f.rig.hitFlashTimer = nf.hf;
      this.mirrorFlash[i] = nf.hf;
    });
    this.syncMirrorProps(snap);
    this.stepPopTexts(dt);
    this.stepDoves(dt);
    if (snap.hs > 0) {
      // congelamento do impacto: a pose fica parada, só a câmera respira
      this.syncFighterTransforms();
      this.updateFightCamera(dt);
      return;
    }
    this.updateFightVisuals(dt, f1, f2);
  }

  private syncMirrorProps(snap: WorldSnap) {
    const seen = new Set<number>();
    for (const p of snap.pr) {
      seen.add(p.id);
      let e = this.mirrorProj.get(p.id);
      if (!e) {
        const mesh = buildProjectileMesh(p.k);
        this.scene.add(mesh);
        e = { mesh, kind: p.k };
        this.mirrorProj.set(p.id, e);
      }
      setProjectileFacing(e.mesh, p.f);
      e.mesh.visible = p.v;
      e.mesh.position.set(p.x, p.y, 0.08);
      e.mesh.rotation.z = p.rz;
      if (p.k === 'count1' || p.k === 'count2' || p.k === 'count3') e.mesh.scale.set(p.sc, p.sc, 1);
    }
    for (const [id, e] of this.mirrorProj) {
      if (!seen.has(id)) {
        this.removeFx(e.mesh);
        this.mirrorProj.delete(id);
      }
    }
    const seenC = new Set<number>();
    for (const c of snap.cm) {
      seenC.add(c.id);
      let e = this.mirrorCameo.get(c.id);
      if (!e) {
        const mesh = buildCameoMesh(c.k, this.shadowTex);
        this.scene.add(mesh);
        e = { mesh, kind: c.k };
        this.mirrorCameo.set(c.id, e);
      }
      e.mesh.position.set(c.x, c.y, c.k === 'kid' ? 0.35 : 0.18);
      updateCameoVisual(e.mesh, c.a as Parameters<typeof updateCameoVisual>[1], c.f);
    }
    for (const [id, e] of this.mirrorCameo) {
      if (!seenC.has(id)) {
        this.removeFx(e.mesh);
        this.mirrorCameo.delete(id);
      }
    }
  }

  /**
   * Laço principal com simulação em passo FIXO de 60 Hz (padrão dos jogos de luta: os dados de
   * frame da Lista de Golpes valem igual em qualquer tela). A imagem só é redesenhada quando a
   * simulação avança — numa tela de 120/144 Hz isso corta pela metade o trabalho da GPU e a bateria.
   * Menus no celular rodam a 30 quadros por segundo.
   */
  private startLoop() {
    const STEP = 1 / 60;
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      this.simAccum += Math.min(rawDt, 0.1);

      const menuCap = this.screenMode !== 'fight' && platform.state.profile.ui === 'touch' && !this.isSoftwareGl;
      const frameStep = menuCap ? 1 / 30 : STEP;
      // tolerância de ~3 ms para o rAF de 60 Hz não pular quadro por oscilação
      if (this.simAccum + 0.003 >= frameStep) {
        // um quadro com erro não pode congelar a luta inteira: registra e segue para o próximo
        try {
          if (this.rb && this.screenMode === 'fight') {
            // online com rollback: um quadro por vez, sempre 1/60 s (igual nos dois aparelhos)
            let steps = 0;
            while (this.simAccum + 0.003 >= STEP && steps < 5) {
              this.rb.tick(this.sampleLocalInput());
              this.simAccum -= STEP;
              steps++;
            }
            if (steps >= 5) this.simAccum = 0;
            this.simAccum = Math.max(-0.004, this.simAccum);
          } else if (menuCap) {
            this.step(Math.min(this.simAccum, 0.1));
            this.simAccum = 0;
          } else {
            let steps = 0;
            while (this.simAccum + 0.003 >= STEP && steps < 5) {
              this.step(STEP);
              this.simAccum -= STEP;
              steps++;
            }
            // aparelho muito lento: não tenta "alcançar" para sempre (evita a espiral da morte)
            if (steps >= 5) this.simAccum = 0;
            this.simAccum = Math.max(-0.004, this.simAccum);
          }
          if (!this.renderSuspended) {
            try {
              this.renderer.render(this.scene, this.camera);
            } catch (err) {
              // contexto WebGL pode ser inválido mesmo com renderSuspended desligado durante a restauração
              if (err instanceof Error && err.message.includes('WebGL')) {
                this.renderSuspended = true;
                reportError('engine', err, 'erro de renderização WebGL');
              } else {
                throw err;
              }
            }
          }
          this.governResolution(now);
          this.loopErrors = 0;
        } catch (err) {
          console.error('[engine] erro no quadro', err);
          reportError('engine', err, 'quadro do motor');
          // ~1,5 s falhando sem parar: algo quebrou de vez nesta luta → pausa e avisa o App
          if (++this.loopErrors === 90) {
            this.paused = true;
            this.onFatal?.(err);
          }
        }
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  /**
   * Resolução dinâmica: se a luta não segura ~50 qps por mais de 1,5 s, baixa a densidade de
   * pixels em degraus (até 60%) e, no limite, desliga as sombras; quando sobra folga por 5 s,
   * volta a subir. Assim o mesmo jogo roda liso de celular básico a PC gamer.
   */
  private governResolution(now: number) {
    if (this.isSoftwareGl) return;
    const gap = now - this.lastDrawAt;
    this.lastDrawAt = now;
    if (this.screenMode !== 'fight' || this.paused || gap > 250) {
      this.slowSince = 0;
      this.fastSince = 0;
      return;
    }
    this.frameEma = this.frameEma ? this.frameEma * 0.92 + gap * 0.08 : gap;
    if (this.frameEma > 20.5) {
      this.fastSince = 0;
      if (!this.slowSince) this.slowSince = now;
      else if (now - this.slowSince > 1500 && this.dynScale > 0.6) {
        this.dynScale = Math.max(0.6, Math.round((this.dynScale - 0.1) * 100) / 100);
        this.slowSince = now;
        this.govDownSteps++;
        this.applyDynamicScale();
      }
    } else if (this.frameEma < 15) {
      this.slowSince = 0;
      if (!this.fastSince) this.fastSince = now;
      // depois de cair duas vezes, só sobe com folga longa (evita o vai-e-volta que engasga)
      else if (now - this.fastSince > (this.govDownSteps >= 2 ? 15000 : 5000) && this.dynScale < 1) {
        this.dynScale = Math.min(1, Math.round((this.dynScale + 0.1) * 100) / 100);
        this.fastSince = now;
        this.applyDynamicScale();
      }
    } else {
      this.slowSince = 0;
      this.fastSince = 0;
    }
  }

  private applyDynamicScale() {
    this.renderer.setPixelRatio(this.getEffectivePixelRatio());
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
    // sombras são o efeito mais caro: na primeira queda forte elas saem e não voltam nesta sessão
    // (religar recompila todos os materiais — era isso que dava os engasgos periódicos no celular)
    if (this.dynScale <= 0.8 && this.renderer.shadowMap.enabled) {
      this.shadowsDropped = true;
      this.setShadows(false);
    }
  }

  /** Diagnóstico/testes: estado da resolução dinâmica. */
  public renderStats() {
    return { dynScale: this.dynScale, frameMs: this.frameEma, pixelRatio: this.renderer.getPixelRatio(), shadows: this.renderer.shadowMap.enabled };
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const started = performance.now();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      // a cerca pode nunca sinalizar (contexto perdido, driver lento): após 400 ms segue sem ela
      if (status === gl.UNSIGNALED && performance.now() - started < 400) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  /**
   * Controles (Gamepad API): 1º controle = 1P; no versus local o 2º controle é o 2P.
   * Mapa e zona morta em input/gamepad.ts (o mesmo do convidado online).
   */
  private pollGamepadInput() {
    const pads = this.gamepadEnabled ? connectedPads() : [];
    const versus = this.gameMode === 'versus';
    for (const i of [0, 1] as const) {
      const gp = i === 0 || versus ? pads[i] : undefined;
      const frame = this.padReaders[i].read(gp);
      this.padHolds[i] = frame.holds;
      if (frame.active && i === 0) platform.noteGamepad();
      if (this.screenMode !== 'fight' || !this.fighters) continue;
      for (const p of frame.pressed) {
        if (p === 'pause') {
          if (!this.mirror) this.onPauseRequest?.();
          continue;
        }
        if (this.paused) continue;
        if (p === 'reset') {
          if (this.gameMode === 'training') this.resetTraining();
        } else if (this.matchPhase === 'intro') {
          if (p === 'light' || p === 'jump') this.skipIntro();
        } else if (this.matchPhase === 'fighting') {
          this.pressAction(this.fighters[i], p);
        }
      }
    }
  }

  /** Agarrão por botão próprio (controle LB/L1, teclado Ç/;, toque "Agarrar"): sai mesmo longe e erra. */
  private tryGrab(f: FighterRuntime) {
    if (f.grabTech > 0) {
      this.escapeGrab(f);
      return;
    }
    if (f.y > 0.02) return;
    if (['attack', 'hitstun', 'blockstun', 'knockdown', 'transform', 'victory'].includes(f.state)) return;
    // quadros próprios de agarrão/arremesso quando o lutador tem; senão o golpe médio
    this.startAttackMove(f, hasAnim(f.id, 'grab') ? { ...GRAB_MOVE, anim: 'grab' } : GRAB_MOVE, 'grab');
  }

  private step(dt: number) {
    if (this.slowmoTimer > 0 && !this.paused) {
      this.slowmoTimer = Math.max(0, this.slowmoTimer - dt);
      dt *= 0.5;
    }
    if (!this.paused) {
      this.worldTime += dt;
      this.currentStage?.update(this.worldTime, dt);
    }
    if (!this.resim) this.pollGamepadInput();

    if (this.screenMode === 'title') {
      this.updateTitleScene(dt);
    } else if (this.screenMode === 'select') {
      this.updateSelectScene(dt);
    } else if (this.screenMode === 'fight' && !this.paused) {
      if (this.mirror) this.updateMirror(dt);
      else {
        this.updateFightSimulation(dt);
        if (this.netHost) this.emitWorld();
      }
    }

    this.fx.update(dt);
  }

  private updateTitleScene(dt: number) {
    if (this.fighters) {
      for (const f of this.fighters) {
        applyRigFormAndFlash(f.rig, f.form, this.worldTime, dt);
        animateCharacterRig(f.rig, 'idle', this.worldTime, this.worldTime, f.facing, 0, dt, {
          form: f.form,
          isSelectShowcase: true,
          cameraPos: this.camera.position,
        });
      }
    }
    const panX = Math.sin(this.worldTime * 0.28) * 2.4;
    const panY = 2.35 + Math.sin(this.worldTime * 0.4) * 0.2;
    this._camTarget.set(panX, panY, 10.2);
    this._camLook.set(panX * 0.35, 1.4, -1.5);
    this.camera.position.lerp(this._camTarget, 1 - Math.exp(-4 * dt));
    this.camera.lookAt(this._camLook);
    this.currentStage?.setParallax?.(this.camera.position.x);
  }

  private updateSelectScene(dt: number) {
    if (this.fighters) {
      for (const f of this.fighters) {
        applyRigFormAndFlash(f.rig, f.form, this.worldTime, dt);
        animateCharacterRig(f.rig, 'idle', this.worldTime, this.worldTime, f.facing, 0, dt, {
          form: f.form,
          isSelectShowcase: true,
          cameraPos: this.camera.position,
        });
      }
    }
    if (this.showcaseOrbit) {
      this.showcaseAngle += dt * 0.55;
      const r = 7.4;
      this._camTarget.set(Math.sin(this.showcaseAngle) * r, 2.35, Math.cos(this.showcaseAngle) * r);
    } else {
      this._camTarget.set(0, 1.95, 7.6);
    }
    this._camLook.set(0, 1.25, 0);
    this.camera.position.lerp(this._camTarget, 1 - Math.exp(-6 * dt));
    this.camera.lookAt(this._camLook);
    this.currentStage?.setParallax?.(this.camera.position.x);
  }

  private updateFightSimulation(dt: number) {
    if (!this.fighters) return;
    const [f1, f2] = this.fighters;

    // Hitstop freeze for heavy arcade impact weight
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      // botão guardado durante a pausa do impacto não vence: sai no primeiro quadro livre depois
      for (const f of [f1, f2]) if (f.inputBuffer) f.inputBuffer.t += dt;
      if (!this.resim) this.hitstopVictimShake(f1, f2);
      this.updateFightCamera(dt);
      return;
    }

    if (this.matchPhase === 'intro' && this.introPreroll > 0) {
      const p2 = this.fighters[1].id;
      const before = this.introPrerollTotal - this.introPreroll;
      this.introPreroll -= dt;
      const after = this.introPrerollTotal - this.introPreroll;
      const crossed = (t: number) => before < t && after >= t;
      if (crossed(INTRO_ANNOUNCE.versus)) this.snd.playAnnouncer('versus');
      if (crossed(INTRO_ANNOUNCE.p2)) {
        this.snd.playAnnouncer(`name_${p2}` as AnnouncerKey);
        this.emitHud();
      }
      if (crossed(INTRO_ANNOUNCE.end) && this.introPreroll > 0) this.snd.playAnnouncer('couple_fight');
      if (this.introPreroll <= 0) {
        this.introPreroll = 0;
        if (this.introQueue[0]) this.playIntroVoice(this.introQueue[0].speaker);
        else this.beginRound(true);
        this.emitHud();
      }
    } else if (this.matchPhase === 'intro') {
      this.introLineTimer -= dt;
      if (this.introLineTimer <= 0) {
        this.introIndex++;
        if (this.introIndex >= this.introQueue.length) {
          this.beginRound(true);
        } else {
          const nextLine = this.introQueue[this.introIndex];
          this.introLineTimer = nextLine.clip ? nextLine.clip.dur + 0.4 : 2.2;
          this.playIntroVoice(nextLine.speaker);
          this.emitHud();
        }
      }
    } else if (this.matchPhase === 'banner') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.matchPhase = 'fighting';
        if (!this.resim) this.currentStage?.react?.('round');
        this.bannerText = 'LUTE!';
        this.phaseTimer = 0.65;
        this.snd.playFightBell();
        this.snd.playAnnouncer('fight');
        this.emitHud();
      }
    } else if (this.matchPhase === 'fighting') {
      if (this.phaseTimer > 0) {
        this.phaseTimer = Math.max(0, this.phaseTimer - dt);
        if (this.phaseTimer === 0) {
          // o "LUTE!" some na hora certa (sem isso ficava na tela até o próximo aviso do HUD)
          this.bannerText = '';
          this.emitHud();
        }
      }

      if (this.familId) {
        this.stepFamiliality(dt, f1, f2);
      } else if (this.finishWinner !== null) {
        this.stepFinish(dt, f1, f2);
      } else {
      this.stepChatter(dt);
      if (this.gameMode !== 'training') {
        this.roundTimer = Math.max(0, this.roundTimer - dt);
        const sec = Math.ceil(this.roundTimer);
        if (sec !== this.lastCountdownSec) {
          this.lastCountdownSec = sec;
          if (sec === 10 || (sec <= 5 && sec >= 1)) {
            this.snd.playCountdown();
          }
          if (sec === 10 && this.fighters) {
            const who = this.fighters.find((x) => FUN_LINES[x.id]?.lines.timeLow);
            if (who) this.funSay(who, 'timeLow');
            else this.comment('time', 0.8, 200);
          }
        }
        if (this.roundTimer <= 0) {
          this.resolveTimeOver();
        } else this.stepCulto();
        if (!this.cmIdleSaid && this.worldTime - this.cmLastHitAt > 9) {
          this.cmIdleSaid = true;
          this.comment('idle', 1, 0);
        }
      } else {
        this.stepTraining(dt, f1, f2);
      }

      const p2Cpu = this.isP2Cpu();
      if (p2Cpu) this.runCpuAi(f2, f1, dt);
      this.stepFighter(f1, f2, dt);
      this.stepFighter(f2, f1, dt);
      this.resolveBodyPush(f1, f2);
      this.updateBoxOverlay(f1, f2);
      this.stepProjectiles(dt);
      this.stepCameos(dt);
      this.stepPopTexts(dt);
      this.stepDoves(dt);
      }
    } else if (this.matchPhase === 'ko') {
      // depois do nocaute os dois continuam se mexendo: quem caiu voa, quica e deita; quem venceu comemora
      this.stepAftermath(f1, dt);
      this.stepAftermath(f2, dt);
      this.stepPopTexts(dt);
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.advanceAfterRound();
      }
    } else if (this.matchPhase === 'matchOver') {
      this.stepAftermath(f1, dt);
      this.stepAftermath(f2, dt);
    }

    this.updateFightVisuals(dt, f1, f2);
  }

  // ------------------------------------------------------------------ FAMILIALITY
  private familId: FighterId | null = null;
  private familT = 0;
  private familWinner: number | null = null;
  private familKey = 0;
  private familView: FamilView | null = null;
  private familPixel = false;

  /** Começa a FAMILIALITY de quem venceu (no lugar do golpe do TERMINA ELE!). */
  private startFamiliality(f: FighterRuntime) {
    if (this.familId || this.finishWinner !== f.index || !this.fighters) return;
    this.familId = f.id;
    this.familT = 0;
    this.familWinner = f.index;
    this.familKey++;
    this.finishWinner = null;
    this.finishTimer = 0;
    this.bannerText = '';
    this.projectiles.forEach((p) => this.removeFx(p.mesh));
    this.projectiles = [];
    const loser = this.fighters[f.index === 0 ? 1 : 0];
    for (const x of [f, loser]) {
      x.vx = 0;
      x.vy = 0;
      x.y = 0;
      x.activeMove = null;
      x.activeMoveAnim = undefined;
    }
    // os dois de frente, numa distância boa para a cena
    const mid = Math.max(-ARENA_HALF_W + 2.5, Math.min(ARENA_HALF_W - 2.5, (f.x + loser.x) / 2));
    const side = loser.x >= f.x ? 1 : -1;
    f.x = mid - side * 1.4;
    loser.x = mid + side * 1.4;
    f.facing = side as 1 | -1;
    loser.facing = -side as 1 | -1;
    this.snd.playAnnouncer('familiality' as AnnouncerKey);
    this.emitHud();
  }

  private stepFamiliality(dt: number, f1: FighterRuntime, f2: FighterRuntime) {
    if (!this.familId || this.familWinner === null) return;
    const script = FAMILIALITIES[this.familId];
    const w = this.familWinner === 0 ? f1 : f2;
    const l = this.familWinner === 0 ? f2 : f1;
    const prev = this.familT;
    // câmera lenta logo depois de cada impacto (o roteiro inteiro anda mais devagar)
    const sdt = dt * familSlowAt(this.familId, prev);
    const t = prev + sdt;
    this.familT = t;
    const beats = FAMIL_BEATS[this.familId];
    const ctx: FamilSimCtx = {
      t,
      dt: sdt,
      w,
      l,
      once: (at, fn) => {
        if (prev < at && t >= at) fn();
      },
      sfx: (name, gain = 0.7) => {
        if (name === 'hit') this.snd.playHit(false, false);
        else if (name === 'hitHeavy') this.snd.playHit(true, false);
        else if (name === 'chiptune') this.snd.playChiptune();
        else this.snd.playFun(name, gain);
      },
      shake: (time, amp) => {
        this.shakeTimer = Math.max(this.shakeTimer, time);
        this.shakeAmp = Math.max(this.shakeAmp, amp);
      },
      sparks: (x, y, color, n) => this.spawnSparks(x, y, color, n),
    };
    script.sim(ctx);
    // Mortal Kombat: o vencedor executa o golpe (quadros próprios) e cada impacto pesa
    const [a0, a1] = beats.act;
    if (t >= a0 && t < a1) {
      const anim = hasAnim(w.id, 'famil') ? 'famil' : beats.anim && hasAnim(w.id, beats.anim) ? beats.anim : 'special';
      const len = a1 - a0;
      if (!w.activeMove || w.activeMove.label !== 'FAMILIALITY' || w.activeMoveAnim !== anim) {
        w.activeMove = {
          id: 'combo', label: 'FAMILIALITY', startup: len * 0.45, active: len * 0.2, recovery: len * 0.35,
          damage: 0, minRange: 0, range: 0, hitstun: 0, blockstun: 0, push: 0, hitstop: 0, anim,
        };
        w.activeMoveAnim = anim;
      }
      w.state = 'attack';
      w.moveElapsed = t - a0;
      w.stateTimer = t - a0;
    } else if (t >= a1 && hasAnim(w.id, 'familEnd') && w.state === 'victory') {
      if (!w.activeMove || w.activeMoveAnim !== 'familEnd') {
        w.activeMove = {
          id: 'combo', label: 'FAMILIALITY', startup: 0.2, active: 0.4, recovery: 9,
          damage: 0, minRange: 0, range: 0, hitstun: 0, blockstun: 0, push: 0, hitstop: 0, anim: 'familEnd',
        };
        w.activeMoveAnim = 'familEnd';
      }
      w.state = 'attack';
      w.moveElapsed = t - a1;
      w.stateTimer = t - a1;
    }
    // reação desenhada desta dupla (ex.: coberto de brigadeiro): manda nas janelas do roteiro
    const drawn = familReactPose(w.id, l.id, t);
    l.rig.spriteMat.userData.familDrawn = drawn ? drawn[0] : undefined;
    if (drawn) {
      const [anim, el, loop] = drawn;
      if (!l.activeMove || l.activeMoveAnim !== anim) {
        l.activeMove = {
          id: 'combo', label: 'FAMILIALITY', startup: 0.3, active: 0.2, recovery: 0.3,
          damage: 0, minRange: 0, range: 0, hitstun: 0, blockstun: 0, push: 0, hitstop: 0, anim,
        };
        l.activeMoveAnim = anim;
      }
      l.state = 'attack';
      // em loop: 4 quadros a cada 0,8 s; sem loop: anda uma vez e fica balançando nos 2 últimos
      l.moveElapsed = loop ? el % 0.8 : el < 0.8 ? el : 0.4 + (el % 0.4);
      l.stateTimer = l.moveElapsed;
    }
    // o perdedor reage com quadros próprios: susto antes do golpe, o tranco no impacto e tonto depois
    else if (l.state === 'hitstun') {
      const lastHit = beats.hits.filter((h) => t >= h).pop();
      const pick: [string, number, boolean] | null =
        lastHit === undefined ? ['reactShock', t, true] : t - lastHit < 0.7 ? ['reactHit', t - lastHit, false] : ['reactDizzy', t - lastHit - 0.7, true];
      if (pick && hasAnim(l.id, pick[0])) {
        const [anim, el, loop] = pick;
        if (!l.activeMove || l.activeMoveAnim !== anim) {
          l.activeMove = {
            id: 'combo', label: 'FAMILIALITY', startup: 0.3, active: 0.2, recovery: 0.3,
            damage: 0, minRange: 0, range: 0, hitstun: 0, blockstun: 0, push: 0, hitstop: 0, anim,
          };
          l.activeMoveAnim = anim;
        }
        l.state = 'attack';
        l.moveElapsed = loop ? el % 0.8 : Math.min(el, 0.79);
        l.stateTimer = l.moveElapsed;
      }
    }
    for (const h of beats.hits) {
      if (prev < h && t >= h) {
        this.snd.playHit(true, false);
        this.shakeTimer = Math.max(this.shakeTimer, 0.5);
        this.shakeAmp = Math.max(this.shakeAmp, 0.35);
        this.spawnSparks(l.x, 1.2, 0xff2a2a, 26);
        this.emitHud();
      }
    }
    w.x = Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, w.x));
    l.x = Math.max(-ARENA_HALF_W - 3, Math.min(ARENA_HALF_W + 3, l.x));
    this.stepPopTexts(dt);
    if (t >= script.dur) this.endFamiliality(w, l);
  }

  private endFamiliality(w: FighterRuntime, l: FighterRuntime) {
    if (this.familWinner !== null) this.emitGame({ type: 'humiliation', winner: this.familWinner as 0 | 1 });
    this.familId = null;
    this.familWinner = null;
    w.state = 'victory';
    w.stateTimer = 0;
    w.y = Math.max(0, w.y);
    if (l.state !== 'knockdown') {
      l.state = 'knockdown';
      l.stateTimer = 0;
    }
    l.downTime = 1;
    l.kdBounced = true;
    this.matchPhase = 'ko';
    this.phaseTimer = 2.8;
    this.bannerText = 'FAMILIALITY!';
    this.setBark(w, 'win');
    this.fun('crowd_cheer', 0.6);
    this.later(() => {
      if (!this.disposed) this.snd.playClip('narrator', 'victory');
    }, 1400);
    this.emitHud();
  }

  /** Imagem da FAMILIALITY: objetos, partículas, câmera e filtro (função só do tempo). */
  private updateFamilVisual() {
    if (!this.fighters) return;
    const [f1, f2] = this.fighters;
    if (this.familId && this.familWinner !== null) {
      const script = FAMILIALITIES[this.familId];
      const w = this.familWinner === 0 ? f1 : f2;
      const l = this.familWinner === 0 ? f2 : f1;
      if (!this.familView) {
        this.familView = new FamilView(this.scene);
        for (const f of [f1, f2]) f.rig.spriteMat.userData.familBase = f.rig.spriteMat.color.clone();
      }
      for (const f of [f1, f2]) {
        const base = f.rig.spriteMat.userData.familBase as THREE.Color | undefined;
        if (base) f.rig.spriteMat.color.copy(base);
        resetFamilLook(f);
      }
      script.view(this.familView, this.familT, w, l);
      const c = script.cam(this.familT, w, l);
      // zoom seco no adversário em cada impacto
      const punch = familPunch(this.familId, this.familT);
      if (punch > 0) {
        const k = punch * 0.35;
        c.pos = [c.pos[0] + (l.x - c.pos[0]) * k, c.pos[1], c.pos[2] - (c.pos[2] - 2.6) * k * 0.6];
        c.look = [c.look[0] + (l.x - c.look[0]) * k, c.look[1], c.look[2]];
        c.fov = c.fov * (1 - 0.18 * punch);
      }
      const sx = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeAmp : 0;
      const sy = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeAmp : 0;
      this.camera.position.set(c.pos[0] + sx, c.pos[1] + sy, c.pos[2]);
      this.camera.lookAt(c.look[0], c.look[1], c.look[2]);
      if (Math.abs(this.camera.fov - c.fov) > 0.01) {
        this.camera.fov = c.fov;
        this.camera.updateProjectionMatrix();
      }
      this.currentStage?.setParallax?.(this.camera.position.x);
      // Davi: tela de 8 bits (resolução baixíssima e pixels quadrados)
      const px = (script.pixel?.(this.familT) ?? 0) > 0;
      if (px !== this.familPixel) this.setPixelMode(px);
    } else if (this.familView) {
      this.familView.dispose();
      this.familView = null;
      for (const f of [f1, f2]) {
        const base = f.rig.spriteMat.userData.familBase as THREE.Color | undefined;
        if (base) f.rig.spriteMat.color.copy(base);
        delete f.rig.spriteMat.userData.familBase;
        delete f.rig.spriteMat.userData.familDrawn;
        resetFamilLook(f);
      }
      if (this.familPixel) this.setPixelMode(false);
      this.handleResize();
    }
  }

  private setPixelMode(on: boolean) {
    this.familPixel = on;
    const el = this.renderer.domElement;
    el.style.imageRendering = on ? 'pixelated' : '';
    if (on) this.renderer.setPixelRatio(Math.max(0.08, 220 / Math.max(1, el.clientHeight)));
    else this.handleResize();
  }

  /** desenho da luta (rigs, câmera, HUD) — igual no anfitrião e no convidado espelho */
  private updateFightVisuals(dt: number, f1: FighterRuntime, f2: FighterRuntime) {
    for (const f of [f1, f2]) {
      f.trailHp = THREE.MathUtils.damp(f.trailHp, f.hp, 6, dt);
      if (f.barkTimer > 0) {
        f.barkTimer = Math.max(0, f.barkTimer - dt);
        if (f.barkTimer === 0) f.bark = null;
      }
      applyRigFormAndFlash(f.rig, f.form, this.worldTime, dt, (f.blessTimer ?? 0) > 0);
      animateCharacterRig(
        f.rig,
        this.resolveAnimState(f),
        f.stateTimer,
        this.worldTime,
        f.facing,
        0,
        dt,
        {
          form: f.form,
          nextForm: f.form,
          moveAnim: f.activeMoveAnim,
          moveTiming: f.activeMove ?? undefined,
          vy: f.vy,
          vx: f.vx,
          cameraPos: this.camera.position,
          stun: f.stunDuration,
          slip: f.slipTimer > 0,
          down: f.hp <= 0,
          knockdownDur: 0.85,
          airY: f.y,
          downTime: f.downTime,
          downMin: KD_GROUND_MIN,
          talking: this.matchPhase === 'intro' && this.introPreroll <= 0 && this.introQueue[this.introIndex]?.speaker === (f.index === 0 ? 'p1' : 'p2'),
        }
      );
    }
    this.updateStepFx(f1, f2);
    this.updateMusicTension(f1, f2);
    this.syncFighterTransforms();
    this.updateFightCamera(dt);
    this.updateFamilVisual();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  /**
   * Efeitos do chão, só imagem e som (rodam igual no anfitrião e no convidado; fora do rollback):
   * passo no quadro em que o pé encosta, poeira e baque no pouso do pulo, poeira na arrancada da
   * corrida e na queda do corpo. Também liga a sombra com a forma da pose quando a sombra da luz
   * está desligada (celular, qualidade média/baixa).
   */
  private updateStepFx(f1: FighterRuntime, f2: FighterRuntime) {
    const realShadows = this.renderer.shadowMap.enabled;
    for (const f of [f1, f2]) {
      f.rig.poseShadowOn = !realShadows;
      // Modo Família: faíscas douradas subindo do corpo enquanto dura (só imagem)
      if ((f.familyTimer ?? 0) > 0 && !this.paused && Math.random() < 0.22) {
        this.fx.spawnSparks(f.x + (Math.random() - 0.5) * 0.8, f.y + 0.3 + Math.random() * 1.6, 0xfbbf24, 2, false);
      }
      const anim = this.resolveAnimState(f);
      const prev = this.stepFx.get(f.index);
      const cyc = f.rig.stepCycle;
      const cycIdx = cyc ? cyc[0] : -1;
      if (prev && !this.paused) {
        const grounded = f.y <= 0.02;
        // pouso: estava no ar descendo (com velocidade, não um degrauzinho) e encostou
        if (grounded && prev.y > 0.02 && prev.vy < -3) {
          const fall = Math.min(2, Math.max(0.5, -prev.vy / 9));
          if (f.state === 'knockdown' || anim === 'knockdown') {
            this.fx.spawnDust(f.x, 0, 1.2 + fall * 0.4);
            this.snd.playBodyFall(Math.min(1.3, fall));
          } else {
            this.fx.spawnDust(f.x, 0, 0.6 + fall * 0.3);
            this.snd.playLand(Math.min(1.2, fall));
          }
        }
        // arrancada da corrida: poeira atrás do pé
        if (anim === 'run' && prev.anim !== 'run' && grounded) this.fx.spawnDust(f.x - f.facing * 0.3, 0, 0.8, f.vx >= 0 ? 1 : -1);
        // passo: o pé encosta no início e na metade do ciclo
        if (grounded && cyc && (anim === 'walk' || anim === 'backwalk' || anim === 'run') && cycIdx !== prev.cyc && prev.cyc >= 0) {
          const half = Math.floor(cyc[1] / 2);
          // cruzou o quadro de contato (mesmo pulando quadros num aparelho lento): voltou ao início do
          // ciclo ou passou da metade
          const wrapped = cycIdx < prev.cyc;
          const crossedHalf = prev.cyc < half && cycIdx >= half;
          if (wrapped || crossedHalf) {
            this.snd.playStep(FOOTWEAR[f.id] ?? 'shoe', anim === 'run');
            if (anim === 'run') this.fx.spawnDust(f.x - f.facing * 0.2, 0, 0.35, f.vx >= 0 ? 1 : -1);
          }
        }
      }
      this.stepFx.set(f.index, { y: f.y, vy: f.vy, anim, cyc: cycIdx });
    }
  }

  /** música acelera no round decisivo e quando alguém está quase sem vida; volta ao normal fora da luta */
  private updateMusicTension(f1: FighterRuntime, f2: FighterRuntime) {
    let lvl: 0 | 1 | 2 = 0;
    if (this.matchPhase === 'fighting') {
      const low = Math.min(f1.hp / f1.maxHp, f2.hp / f2.maxHp) < 0.25;
      const decisive = f1.roundsWon >= 1 && f2.roundsWon >= 1;
      lvl = ((low ? 1 : 0) + (decisive ? 1 : 0)) as 0 | 1 | 2;
    }
    if (lvl !== this.musicTension) {
      this.musicTension = lvl;
      this.snd.setMusicTension(lvl);
    }
  }

  private resolveAnimState(f: FighterRuntime): AnimState {
    if (f.state === 'victory') return 'victory';
    if (f.state === 'knockdown') return 'knockdown';
    if (f.state === 'hitstun') return 'hitstun';
    if (f.state === 'transform') return 'transform';
    if (f.state === 'blockstun' && f.lowGuard) return 'crouch';
    if (f.state === 'guard' || f.state === 'blockstun') return 'guard';
    if (f.state === 'crouch') return 'crouch';
    if (f.state === 'attack' && f.activeMove) {
      if (f.activeMove.id === 'combo') return 'combo';
      return f.activeMove.id as AnimState;
    }
    if (f.y > 0.08) return f.vy > 0 ? 'jump' : 'fall';
    if (Math.abs(f.vx) > 0.35) {
      return Math.sign(f.vx) === f.facing ? (Math.abs(f.vx) > 5.2 ? 'run' : 'walk') : 'backwalk';
    }
    return 'idle';
  }

  /** IA da CPU (2P): joga pelos mesmos comandos do jogador — ver engine/ai/FighterAI.ts */
  private cpuAi: FighterAI | null = null;

  private aiView(f: FighterRuntime) {
    const gag = FIGHTERS[f.id].moves.gag;
    return {
      id: f.id,
      x: f.x,
      y: f.y,
      vy: f.vy,
      facing: f.facing,
      hp: f.hp,
      maxHp: f.maxHp,
      meter: f.meter,
      form: f.form,
      state: f.state,
      move: f.activeMove,
      moveElapsed: f.moveElapsed,
      moveHitConnected: f.moveHitConnected,
      noGuardTimer: f.noGuardTimer,
      gag: gag?.finisher ? { melee: gag.finisher === 'bundada' || gag.finisher === 'selfie' || gag.finisher === 'fininha' || gag.finisher === 'embora' || gag.finisher === 'simsenhora' } : null,
      canPray: isBatizado(f.id) && !f.prayUsed,
      blessed: (f.blessTimer ?? 0) > 0,
      furiaReady: this.furiaReady(f),
      familyTimer: f.familyTimer ?? 0,
      projCooldown: f.projCooldown ?? 0,
    };
  }

  private setCpuHolds(index: 0 | 1, holds: ReadonlySet<HoldAction>) {
    for (const a of ['left', 'right', 'up', 'down', 'guard'] as const) this.triggerVirtualHold(index, a, holds.has(a));
  }

  private runCpuAi(cpu: FighterRuntime, player: FighterRuntime, dt: number) {
    if (!this.cpuAi || this.cpuAiFor !== cpu.id) {
      this.cpuAi = new FighterAI(cpu.id, this.difficulty);
      this.cpuAiFor = cpu.id;
    }
    this.cpuAi.setDifficulty(this.difficulty);
    let incoming: number | null = null;
    for (const p of this.projectiles) {
      if (p.ownerIndex === cpu.index || (p.delay ?? 0) > 0) continue;
      const towards = Math.sign(p.vx) === Math.sign(cpu.x - p.x);
      const d = Math.abs(cpu.x - p.x);
      if (towards && (incoming === null || d < incoming)) incoming = d;
    }
    const world: AiWorld = { me: this.aiView(cpu), opp: this.aiView(player), arenaHalfW: ARENA_HALF_W, incomingProjectile: incoming, timeLeft: this.roundTimer };
    const out = {
      setHolds: (h: ReadonlySet<HoldAction>) => this.setCpuHolds(cpu.index, h),
      press: (a: PressAction) => this.pressAction(cpu, a),
    };
    this.cpuAi.update(dt, world, out);
    if (cpu.y > 0.3) this.cpuAi.airAttack(world, out);
  }

  private cpuAiFor: FighterId | null = null;

  /** Troféu 3D (Tripo) que cai ao lado de quem venceu a partida. Só visual. */
  private trophy: { obj: THREE.Object3D; t: number; landed: boolean } | null = null;

  /** Cada partida tem um número: fala atrasada de uma luta que já acabou não toca na próxima. */
  private matchToken = 0;

  /**
   * Fala/som com atraso (setTimeout) presa à partida atual. Não agenda nada durante a re-simulação
   * do rollback (senão a fala tocaria de novo, de verdade, quando a correção termina).
   */
  private later(fn: () => void, ms: number) {
    if (this.resim || typeof window === 'undefined') return;
    const token = this.matchToken;
    window.setTimeout(() => {
      if (!this.disposed && this.fighters && token === this.matchToken) fn();
    }, ms);
  }

  /** Comentarista (só som): sorteia, espera um pouco e só fala se ninguém estiver falando. */
  private comment(kind: CommentKind, chance = 1, delayMs = 350) {
    if (this.resim || Math.random() > chance) return;
    this.later(() => {
      const text = this.snd.playCommentary(kind);
      if (text) {
        this.commentCaption = { text, key: ++this.commentKey };
        this.emitHud();
        const k = this.commentKey;
        this.later(() => {
          if (this.commentCaption?.key === k) {
            this.commentCaption = null;
            this.emitHud();
          }
        }, 2600);
      }
    }, delayMs);
  }
  private commentCaption: { text: string; key: number } | null = null;
  private commentKey = 0;

  private fun(name: FunSfx, gain = 0.7, chance = 1) {
    if (this.resim || Math.random() > chance) return;
    this.snd.playFun(name, gain);
  }

  // estado só do comentarista (fora da simulação)
  private cmFirstHit = false;
  private cmIdleSaid = false;
  private cmLastHitAt = 0;
  private cmBlockStreak = 0;

  private isP2Cpu() {
    return this.gameMode === 'cpu' || (this.gameMode === 'training' && this.trainingOpts.dummy === 'cpu');
  }

  /** para depuração/treino: o que a IA está pensando */
  public getCpuAiDebug() {
    return this.cpuAi?.getDebug() ?? null;
  }

  private stepFighter(f: FighterRuntime, opp: FighterRuntime, dt: number) {
    const spec = FIGHTERS[f.id];
    const formSpec = FORMS[f.form];

    f.stateTimer += dt;
    if (f.inputBuffer) {
      if (this.worldTime - f.inputBuffer.t > 0.15) f.inputBuffer = null;
      else if (!['attack', 'hitstun', 'blockstun', 'knockdown', 'transform', 'victory'].includes(f.state)) {
        const a = f.inputBuffer.action;
        f.inputBuffer = null;
        this.performAction(f, a);
      }
    }
    f.noGuardTimer = Math.max(0, f.noGuardTimer - dt);
    f.tauntCooldown = Math.max(0, f.tauntCooldown - dt);
    if (f.blessTimer && f.blessTimer > 0) f.blessTimer = Math.max(0, f.blessTimer - dt);
    if (f.id === 'davi' && this.matchPhase === 'fighting') {
      f.daviVoiceCooldown = Math.max(0, f.daviVoiceCooldown - dt);
      f.daviSpecialCooldown = Math.max(0, f.daviSpecialCooldown - dt);
      f.daviIdleTime = f.state === 'idle' ? f.daviIdleTime + dt : 0;
      if (f.daviIdleTime >= 8 && f.daviVoiceCooldown === 0) {
        f.daviVoiceCooldown = 20;
        f.daviIdleTime = 0;
        this.speak(f, 'davi', 'preguica', 2500);
      }
    }
    if (f.hitInvuln > 0) f.hitInvuln = Math.max(0, f.hitInvuln - dt);
    if ((f.armorTimer ?? 0) > 0) f.armorTimer = Math.max(0, (f.armorTimer ?? 0) - dt);
    if ((f.projCooldown ?? 0) > 0) f.projCooldown = Math.max(0, (f.projCooldown ?? 0) - dt);
    if ((f.familyTimer ?? 0) > 0) f.familyTimer = Math.max(0, (f.familyTimer ?? 0) - dt);
    if (f.slipTimer > 0) f.slipTimer = Math.max(0, f.slipTimer - dt);
    if (f.dashCooldown > 0) f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    if (!['idle', 'move', 'crouch', 'guard'].includes(f.state)) f.dashTimer = 0;
    this.trackTaps(f);

    if (f.comboResetTimer > 0) {
      f.comboResetTimer = Math.max(0, f.comboResetTimer - dt);
      if (f.comboResetTimer === 0) f.comboCount = 0;
    }

    if (f.form !== 'normal') {
      f.formTimer -= dt;
      if (f.formTimer <= 0) {
        f.form = 'normal';
        f.formTimer = 0;
      }
    }

    // Daniel: o cão fiel entra para ajudar de tempos em tempos (jogador ou CPU)
    if (f.id === 'daniel' && this.matchPhase === 'fighting') {
      f.dogCooldown -= dt;
      if (f.dogCooldown <= 0) {
        f.dogCooldown = 14;
        this.spawnCameo('dog', f);
      }
    }

    // Face opponent when idle/moving on ground
    if (f.y <= 0.02 && !['attack', 'hitstun', 'knockdown'].includes(f.state)) {
      f.facing = opp.x >= f.x ? 1 : -1;
    }

    if (f.state === 'transform') {
      f.vx *= Math.exp(-12 * dt);
      const tfDur = f.form === 'crente' ? 1.4 : f.form === 'hulk' ? 1.3 : 1.15;
      if (f.stateTimer >= tfDur) f.state = 'idle';
    } else if (f.state === 'hitstun' || f.state === 'blockstun') {
      f.vx *= Math.exp(-8 * dt);
      if (f.stateTimer >= (f.stunDuration || DEFAULT_HITSTUN)) {
        f.state = 'idle';
        f.lowGuard = false;
      }
    } else if (f.state === 'knockdown') {
      // no ar (arremessado/nocauteado) mantém o embalo; no chão arrasta e para
      if (f.y > 0.02) f.vx *= Math.exp(-0.6 * dt);
      else {
        f.vx *= Math.exp(-6 * dt);
        f.downTime += dt;
      }
      if (f.stateTimer >= 0.85 && f.downTime >= KD_GROUND_MIN && f.hp > 0) {
        f.state = 'idle';
        f.hitInvuln = 0.35;
      }
    } else if (f.state === 'attack' && f.activeMove) {
      f.moveElapsed += dt;
      if (f.powerSeq) this.stepPowerSeq(f, opp, dt);
      const m = f.activeMove;
      if (f.grabHold > 0) {
        // segurando o adversário: congela no quadro ativo até arremessar (ou ele escapar).
        // Um cronômetro só (o da vítima) decide: nada de comparar dois tempos com arredondamento.
        f.moveElapsed = Math.min(f.moveElapsed, m.startup + m.active * 0.5);
        opp.grabTech = Math.max(0, opp.grabTech - dt);
        opp.stateTimer = 0;
        // puxa a vítima para as mãos de quem agarrou (e levanta um pouco do chão)
        const holdX = f.x + f.facing * GRAB_HOLD_DIST;
        opp.x += (holdX - opp.x) * (1 - Math.exp(-22 * dt));
        opp.vx = 0;
        if (opp.grabEscapeAt >= 0 && GRAB_TECH_WINDOW - opp.grabTech >= opp.grabEscapeAt) {
          this.escapeGrab(opp);
        } else if (opp.grabTech <= 1e-6) {
          f.grabHold = 0;
          opp.grabTech = 0;
          opp.grabEscapeAt = -1;
          if (opp.state === 'hitstun') {
            opp.noGuardTimer = Math.max(opp.noGuardTimer, 0.05);
            f.activeMoveAnim = 'heavy';
            // arremesso: para frente, ou por cima do ombro se estiver segurando Trás
            const backThrow = this.isHeld(f.index, f.facing === 1 ? 'left' : 'right');
            const dir = (backThrow ? -f.facing : f.facing) as 1 | -1;
            this.applyHit(f, opp, m.damage * formSpec.atk, m.push * formSpec.push, m.hitstop, true, true, m);
            if ((opp.state as FighterRuntime['state']) === 'knockdown') {
              if (backThrow) opp.x = Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, f.x - f.facing * 0.2));
              this.launchDown(f, opp, backThrow ? 0.9 : 0.85, dir);
              opp.vy *= backThrow ? 1.18 : 1;
              this.comment(backThrow ? 'backthrow' : 'throw', 0.85, 450);
              this.fun('crowd_ooh', 0.55, 0.8);
              if (!this.resim) {
                this.spawnPop(backThrow ? 'POR CIMA!' : 'ARREMESSO!', opp.x, opp.y + 2.2, '#fbbf24');
                this.shakeTimer = Math.max(this.shakeTimer, 0.18);
                this.shakeAmp = Math.max(this.shakeAmp, 0.14);
              }
            }
          }
        } else {
          f.grabHold = opp.grabTech;
        }
      }
      const activeStart = m.startup;
      const activeEnd = m.startup + m.active;
      const total = activeEnd + m.recovery;

      if (m.finisher === 'selfie' && !f.bundadaFxDone && f.moveElapsed >= activeStart) {
        // flash da selfie: cega quem estiver na frente (até uns 6,5 m) e deixa tonto
        f.bundadaFxDone = true;
        this.snd.playShutter();
        this.flashKey++;
        this.emitHud();
        const d = (opp.x - f.x) * f.facing;
        if (d > 0 && d < 6.5 && Math.abs(opp.y - f.y) < 1.6) {
          this.applyHit(f, opp, 48, 1.2, 0.1, true, false);
          if (opp.state === 'hitstun') {
            opp.stateTimer = -1.0;
            this.spawnSparks(opp.x, opp.y + 2.0, 0xfde047, 14);
            this.spawnPop('TONTO!', opp.x, opp.y + 1.8, '#fde047');
          }
        }
      }
      if (m.finisher === 'simsenhora' && !f.bundadaFxDone && f.moveElapsed >= activeStart) {
        // de algum lugar se ouve "DADÁÁÁ!": ele pula de susto e o grito atordoa quem estiver perto
        f.bundadaFxDone = true;
        this.snd.playClip('dada', 'simSenhora', 0, true);
        this.spawnPop('DADÁÁÁÁ!', f.x - f.facing * 1.2, f.y + 2.6, '#f87171');
        this.spawnPop('SIM, SENHORA!', f.x, f.y + 1.9, '#93c5fd');
        const d = Math.abs(opp.x - f.x);
        if (opp.id === 'juraci') {
          // contra a própria Juraci não adianta: ela só cruza os braços
          this.spawnPop('ISSO, DADÁ.', opp.x, opp.y + 2.0, '#fca5a5');
        } else if (d < 4.2 && Math.abs(opp.y - f.y) < 1.8) {
          this.applyHit(f, opp, 34, 0.6, 0.1, true, false);
          if (opp.state === 'hitstun') {
            opp.stateTimer = -0.85;
            this.spawnSparks(opp.x, opp.y + 2.0, 0xfde047, 10);
          }
        }
      }
      if (m.finisher === 'embora' && !f.bundadaFxDone && f.moveElapsed >= activeStart) {
        // "Não quero ir embora!": birra no chão — empurra quem está perto e trava de pena
        f.bundadaFxDone = true;
        this.snd.playClip(f.id, 'birra', 0, true);
        this.spawnSparks(f.x, f.y + 0.5, 0x7dd3fc, 16, true);
        this.spawnPop('NÃO QUERO IR EMBORA!', f.x, f.y + 1.6, '#f9a8d4');
        const d = Math.abs(opp.x - f.x);
        if (d < 3.2 && Math.abs(opp.y - f.y) < 1.6) {
          this.applyHit(f, opp, 30, 1.0, 0.1, true, false);
          if (opp.state === 'hitstun') {
            opp.stateTimer = -0.8;
            opp.vx = Math.sign(opp.x - f.x || f.facing) * 5.5;
            this.spawnPop('TADINHA...', opp.x, opp.y + 1.8, '#f9a8d4');
          }
        }
      }
      if (m.finisher === 'fininha' && !f.bundadaFxDone && f.moveElapsed >= activeStart) {
        // voz fininha de casal: quem está perto trava de vergonha (contra a Gabi, ela entra na brincadeira)
        f.bundadaFxDone = true;
        this.spawnSparks(f.x + f.facing * 0.5, f.y + 1.7, 0xf472b6, 12, true);
        const d = (opp.x - f.x) * f.facing;
        if (d > 0 && d < 4.5 && Math.abs(opp.y - f.y) < 1.6) {
          this.applyHit(f, opp, 34, 1.0, 0.1, true, false);
          if (opp.state === 'hitstun') {
            opp.stateTimer = -0.9;
            this.spawnSparks(opp.x, opp.y + 2.0, 0xf472b6, 14);
            this.spawnPop(opp.id === 'gabi' ? 'OWNNN!' : 'QUE VERGONHA!', opp.x, opp.y + 1.8, '#f472b6');
          }
        }
      }
      if (f.activeMoveAnim === 'pray' && !f.prayFxDone && f.moveElapsed >= activeStart) this.grantBlessing(f);
      if (f.activeMoveAnim === 'bundada' && !f.bundadaFxDone && f.moveElapsed >= activeStart) {
        // a bundada gigante bate no chão: onda rosa, tremor e poeira
        f.bundadaFxDone = true;
        const bx = f.x + f.facing * 1.1;
        this.spawnBurst(bx, f.y + 0.9);
        this.spawnSparks(bx, f.y + 0.9, 0xff6fd8, 22, true);
        this.spawnSparks(bx, f.y + 0.5, 0xffffff, 10);
        this.shakeTimer = 0.28;
        this.shakeAmp = 0.3;
        this.snd.playSwing(true);
        this.spawnPop('BUNDADA!', bx, f.y + 1.75, '#f472b6');
      }

      if (!f.moveHitConnected && (m.damage > 0 || m.grab) && f.moveElapsed >= activeStart && f.moveElapsed <= activeEnd) {
        // acerto por caixas: hitbox do golpe (quadros ativos) contra a hurtbox atual do adversário
        const hb = hitbox(this.boxView(f));
        if (hb && overlaps(hb, hurtbox(this.boxView(opp)))) {
          if (m.grab) {
            if (canBeGrabbed(opp) && opp.hitInvuln <= 0) this.beginGrab(f, opp);
          } else {
            this.applyHit(f, opp, m.damage * formSpec.atk, m.push * formSpec.push, m.hitstop, Boolean(m.heavy), Boolean(m.knockdown), m);
            f.moveHitConnected = true;
            if (m.power && opp.state === 'hitstun' && this.matchPhase === 'fighting') this.beginPowerSeq(f, opp, m.power);
          }
        }
      }

      if (f.y <= 0.02) f.vx *= Math.exp(-10 * dt);

      // cancelamento no acerto (padrão dos jogos de luta): com a sequência já apertada, o próximo golpe
      // sai assim que os quadros ativos acabam, cortando a recuperação — a sequência vira combo de
      // verdade (o adversário ainda está atordoado quando o golpe seguinte entra)
      const chainCancel = Boolean(f.bufferedAttack) && f.moveHitConnected && f.moveElapsed >= activeEnd;
      if (f.moveElapsed >= total || chainCancel) {
        if (f.bufferedAttack) {
          const next = f.bufferedAttack;
          f.bufferedAttack = null;
          const nextMove =
            next === 'medium'
              ? spec.moves.medium
              : next === 'combo' && spec.moves.combo
              ? spec.moves.combo
              : spec.moves.heavy;
          this.startAttackMove(f, nextMove, next === 'medium' ? 'chainMedium' : 'chainHeavy');
        } else {
          f.state = 'idle';
          f.activeMove = null;
          f.activeMoveAnim = undefined;
        }
      }
    } else if (f.state !== 'victory') {
      // Normal movement / crouch / guard
      // jogador, CPU (IA) e convidado online passam todos pelo mesmo caminho de entrada
      const wantLeft = this.isHeld(f.index, 'left');
      const wantRight = this.isHeld(f.index, 'right');
      const wantDown = this.isHeld(f.index, 'down');
      const wantGuard = this.isHeld(f.index, 'guard');

      if (f.y <= 0.02 && f.dashTimer > 0) {
        // corrida / recuo: anda sozinho até o fim (golpe e pulo cancelam)
        f.dashTimer = Math.max(0, f.dashTimer - dt);
        const k = 1 - f.dashTimer / Math.max(0.01, f.dashTotal);
        f.vx = f.dashDir * f.dashSpeed * (1.25 - 0.5 * k) * formSpec.speed * ((f.familyTimer ?? 0) > 0 ? FAMILY_MODE.speed : 1);
        f.state = 'move';
        if (f.dashTimer === 0) {
          f.vx *= 0.35;
          f.dashCooldown = DASH_COOLDOWN;
        }
      } else if (f.y <= 0.02) {
        if (wantGuard && f.noGuardTimer <= 0) {
          f.state = 'guard';
          f.vx *= Math.exp(-14 * dt);
        } else if (wantDown) {
          f.state = 'crouch';
          f.vx *= Math.exp(-14 * dt);
        } else {
          const dir = (wantRight ? 1 : 0) - (wantLeft ? 1 : 0);
          if (dir !== 0) {
            const spd =
              (dir === f.facing ? spec.walkSpeed : spec.backSpeed) *
              formSpec.speed *
              (f.slipTimer > 0 ? 1.45 : 1) *
              ((f.familyTimer ?? 0) > 0 ? FAMILY_MODE.speed : 1);
            const accel = moveStyle(f.id).walkAccel;
            // pesados embalam aos poucos; rápidos saem andando na hora
            f.vx = Number.isFinite(accel) && f.slipTimer <= 0 ? f.vx + (dir * spd - f.vx) * (1 - Math.exp(-accel * dt)) : dir * spd;
            f.state = 'move';
          } else {
            f.vx *= Math.exp(-16 * dt);
            f.state = 'idle';
          }
        }
      }
    }

    // Integrate X & Y physics
    f.x += f.vx * dt;
    f.x = Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, f.x));

    if (f.y > 0 || f.vy > 0) {
      f.vy -= spec.gravity * (f.state === 'knockdown' ? 1 : moveStyle(f.id).gravityMul) * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        const impact = -f.vy;
        f.y = 0;
        f.vy = 0;
        if (f.state === 'knockdown' && impact > 4) this.knockdownLanding(f, impact);
        if (f.state === 'attack' && f.activeMove?.id === 'air') {
          f.state = 'idle';
          f.activeMove = null;
        }
      }
    }
  }

  private resolveBodyPush(f1: FighterRuntime, f2: FighterRuntime) {
    const minDist = 0.78;
    const dx = f2.x - f1.x;
    const dist = Math.abs(dx);
    if (dist < minDist && Math.abs(f1.y - f2.y) < 1.3) {
      const overlap = (minDist - dist) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      f1.x = Math.max(-ARENA_HALF_W, f1.x - dir * overlap);
      f2.x = Math.min(ARENA_HALF_W, f2.x + dir * overlap);
    }
  }

  private applyHit(
    att: FighterRuntime,
    def: FighterRuntime,
    rawDamage: number,
    push: number,
    hitstop: number,
    heavy: boolean,
    knockdown: boolean,
    move?: MoveSpec
  ) {
    if (def.hitInvuln > 0 || this.matchPhase !== 'fighting') return;
    // padrão de jogo de luta: quem está caído não pode ser golpeado (sem "OTG"/rasteira infinita no chão)
    if (def.state === 'knockdown' && this.finishWinner === null) return;
    if (this.finishWinner !== null) {
      // durante o TERMINA ELE! só o vencedor bate, e o golpe encerra a partida
      if (att.index === this.finishWinner) this.endFinish(this.finishGagUsed);
      return;
    }

    // regras puras em engine/combat/rules.ts; aqui só se aplica o resultado
    const dummyAll = this.isTrainingDummy(def) && (this.trainingOpts.dummy === 'guard' || (this.trainingOpts.dummy === 'guardAfterHit' && this.dummyGuardTimer > 0));
    const guard = resolveGuard(
      {
        state: def.state,
        y: def.y,
        noGuardTimer: def.noGuardTimer,
        holdingBack: this.isHeld(def.index, def.facing === 1 ? 'left' : 'right'),
        holdingDown: this.isHeld(def.index, 'down'),
        dummyBlocksAll: dummyAll,
      },
      move
    );
    const isBlocking = guard.blocked && !move?.grab;
    // Especial Turbinado: a armadura segura um golpe (toma metade do dano e não para o golpe)
    if (!isBlocking && (def.armorTimer ?? 0) > 0 && def.state === 'attack' && !move?.grab) {
      def.armorTimer = 0;
      const soak = Math.round(rawDamage * EX_ARMOR.absorb * FORMS[def.form].def);
      def.hp = Math.max(0, def.hp - soak);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.07);
      if (!this.resim) this.spawnSparks(def.x, def.y + 1.2, 0xe5e7eb, 10, true);
      this.snd.playHit(false, true);
      if (def.hp <= 0 && this.gameMode !== 'training') this.triggerKO(att, def);
      this.emitHud();
      return;
    }
    // combo de verdade: o adversário ainda estava atordoado quando este golpe entrou
    const freshHit = !['hitstun', 'knockdown'].includes(def.state);
    def.lowGuard = guard.lowGuard;
    def.stunDuration = stunDuration(isBlocking, move);
    // defesa perfeita: apertou Defesa (ou Trás) bem na hora — sem dano de raspão e livre bem antes
    // (a CPU só tem defesa perfeita no difícil, e nem sempre: senão ela "lê" tudo com reflexo de máquina)
    const cpuDef = def.index === 1 && this.isP2Cpu();
    const perfect =
      isBlocking &&
      !dummyAll &&
      def.guardEdgeAt >= 0 &&
      this.worldTime - def.guardEdgeAt <= PERFECT_GUARD_WINDOW &&
      (!cpuDef || (this.difficulty === 'hard' && this.rng() < 0.35));
    if (perfect) def.stunDuration *= PERFECT_GUARD_STUN;
    // contra-ataque: acertou o adversário no começo do golpe dele
    const counter = !isBlocking && isCounterHitState(def);
    if (counter) def.stunDuration *= COUNTER_STUN_MUL;

    // bênção da oração: bate mais forte e apanha menos
    const bless =
      (att.blessTimer ? PRAYER.atk : 1) * (def.blessTimer ? PRAYER.def : 1) * ((att.familyTimer ?? 0) > 0 ? FAMILY_MODE.atk : 1);
    const dmg = perfect ? 0 : hitDamage(rawDamage * bless * (counter ? COUNTER_DAMAGE_MUL : 1), FORMS[def.form].def, att.comboCount, isBlocking);
    def.hp = Math.max(0, def.hp - dmg);
    if (!isBlocking && !this.resim && this.comboDmg) {
      // comboCount ainda é o de antes deste acerto: 0 = começa um combo novo
      this.comboDmg[att.index] = att.comboCount === 0 ? dmg : this.comboDmg[att.index] + dmg;
    }
    def.vx = att.facing * push * (isBlocking ? BLOCK_PUSH_RATIO : 1);
    // defesa empurra os dois: quem defende não fica preso na parede de golpes
    if (isBlocking && Math.abs(att.x - def.x) < ATTACKER_PUSHBACK_RANGE) att.vx = -att.facing * push * ATTACKER_PUSHBACK_RATIO;

    att.meter = Math.min(METER_MAX, att.meter + (isBlocking ? METER_GAIN.blocked : METER_GAIN.hit));
    def.meter = Math.min(METER_MAX, def.meter + METER_GAIN.defender + (perfect ? 8 : 0));

    this.cmLastHitAt = this.worldTime;
    if (isBlocking) {
      if (++this.cmBlockStreak === 4) this.comment('block', 0.7);
      def.state = 'blockstun';
      def.stateTimer = 0;
      this.snd.playHit(heavy, true);
      // defesa também tem a sua pausa (mais curta); a perfeita segura mais, para o revide ser lido
      this.hitstopTimer = Math.max(this.hitstopTimer, perfect ? 0.1 : Math.max(0.035, impactStop(hitstop, heavy, knockdown) * 0.55));
      this.spawnSparks(def.x - att.facing * 0.25, def.y + 1.15, perfect ? 0xfde047 : 0x93c5fd, perfect ? 10 : heavy ? 6 : 4);
      if (perfect) {
        def.guardEdgeAt = -10;
        this.spawnPop('PERFEITA!', def.x, def.y + 2.15, '#fde047');
        if (this.gameMode === 'training' && def.index === 0) this.trainingStats.done.add('perfect');
      }
    } else {
      def.rig.hitFlashTimer = 0.11;
      att.comboCount++;
      att.comboResetTimer = COMBO_RESET_TIME;
      this.cmBlockStreak = 0;
      if (att.comboCount === 3) {
        this.snd.playAnnouncer('combo');
      }
      if (att.comboCount === 5) this.comment('combo', 0.85, 250);
      if (!this.cmFirstHit) {
        this.cmFirstHit = true;
        if (this.roundNumber === 1) this.comment('first', 0.4, 450);
      }
      if (att.commandId === 'gag') {
        this.fun('boing', 0.75);
        this.fun('crowd_laugh', 0.55, 0.7);
      }
      def.state = knockdown || def.hp <= 0 ? 'knockdown' : 'hitstun';
      def.stateTimer = 0;
      def.activeMove = null;
      def.activeMoveAnim = undefined;
      this.snd.playHit(heavy, false);
      if (counter) {
        this.comment('counter', 0.5);
        this.spawnPop('CONTRA-ATAQUE!', def.x, def.y + 2.15, '#f97316');
        att.meter = Math.min(METER_MAX, att.meter + 5);
        if (this.gameMode === 'training' && att.index === 0) this.trainingStats.done.add('counter');
      }
      // dor com a voz de quem apanhou (no nocaute final quem fala é a fala de derrota)
      if (def.hp > 0) this.snd.playEffort(def.id, def.state === 'knockdown' ? 'ko' : 'hurt', def.state === 'knockdown' ? 1 : 0.8);
      this.hitstopTimer = Math.max(this.hitstopTimer, impactStop(hitstop, heavy, knockdown) + (counter ? 0.04 : 0));
      // plateia do cenário (só imagem: fora da re-simulação do rollback)
      if (!this.resim) this.currentStage?.react?.(heavy || knockdown || counter || att.comboCount >= 3 ? 'big' : 'hit');
      // tremor proporcional: leve fica limpo (o flash branco já marca), médio dá um toque,
      // forte sacode, derrubada e contra-ataque sacodem mais
      const medium = !heavy && !knockdown && hitstop >= 0.058;
      if (heavy || knockdown || counter || medium) {
        this.shakeTimer = Math.max(this.shakeTimer, knockdown ? 0.18 : heavy || counter ? 0.12 : 0.07);
        this.shakeAmp = Math.max(this.shakeAmp, knockdown ? 0.16 : heavy || counter ? 0.1 : 0.04);
        this.netHost?.fx({ k: 'shake', t: this.shakeTimer, a: this.shakeAmp });
      }
      const hx = def.x - att.facing * 0.25;
      if (!this.resim && (heavy || knockdown || counter) && !this.calm) {
        this.camPunch = knockdown ? 1 : 0.7;
        this.camPunchX = hx;
      }
      // vibração proporcional à força (leve curtinha, forte mais longa, derrubada com tranco)
      this.buzz(knockdown ? [45, 30, 35] : heavy || counter ? 32 : medium ? 18 : 12);
      if (knockdown || counter) this.spawnBurst(hx, def.y + 1.15);
      this.spawnSparks(hx, def.y + 1.15, counter ? 0xf97316 : heavy ? 0xffb347 : 0xfef3c7, knockdown ? 11 : heavy ? 8 : medium ? 6 : 4);
    }

    if (def.hp > 0 && def.state === 'knockdown' && (isSpouse(att.id, def.id) || Math.random() < 0.45)) {
      if (!this.coupleSay(att, 'knockdownOpp', def, 450)) this.funSay(att, 'knockdownOpp', def, 450);
    }
    if (def.hp > 0 && !def.lowHpSaid && def.hp / def.maxHp < 0.25) {
      def.lowHpSaid = true;
      if (!this.coupleSay(def, 'lowHp', att, 350)) this.funSay(def, 'lowHp', att, 350);
      this.comment('low', 0.7, 2200);
    }
    if (def.hp > 0 && def.state === 'knockdown' && !isBlocking && !move?.grab) {
      this.comment('down', 0.35, 900);
      this.fun('whistle_fall', 0.5, 0.3);
    }

    if (!isBlocking) {
      const tag = att.specialTag && this.worldTime < att.specialTag.until ? att.specialTag.id : null;
      const id = tag && (!move || move.id === 'special' || !att.commandId) ? tag : att.commandId ?? move?.id ?? 'hit';
      att.chainIds = freshHit || !att.chainIds ? [id] : [...att.chainIds, id].slice(-12);
    }
    this.emitGame({
      type: 'hit',
      attacker: att.index,
      fighter: att.id,
      blocked: isBlocking,
      counter,
      combo: isBlocking ? 0 : att.comboCount,
      command: att.commandId ?? null,
      low: Boolean(move?.low),
      damage: dmg,
      chain: isBlocking ? [] : [...(att.chainIds ?? [])],
    });
    if (this.gameMode === 'training') this.noteTrainingHit(att, def, dmg, isBlocking, move);

    if (def.hp <= 0 && this.gameMode !== 'training') {
      this.triggerKO(att, def);
    }
    this.emitHud();
  }

  private boxOverlay: THREE.Group | null = null;

  /** Treino: mostra as caixas de colisão por cima dos lutadores. */
  private updateBoxOverlay(f1: FighterRuntime, f2: FighterRuntime) {
    const want = this.gameMode === 'training' && Boolean(this.trainingOpts.showBoxes);
    if (!want) {
      if (this.boxOverlay) this.boxOverlay.visible = false;
      return;
    }
    if (!this.boxOverlay) {
      this.boxOverlay = new THREE.Group();
      this.boxOverlay.name = 'box-overlay';
      this.boxOverlay.renderOrder = 999;
      const colors = [0x38bdf8, 0x38bdf8, 0xef4444, 0xef4444];
      for (const c of colors) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(15), 3));
        const mat = new THREE.LineBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: 0.95 });
        const line = new THREE.Line(geo, mat);
        line.frustumCulled = false;
        line.renderOrder = 999;
        this.boxOverlay.add(line);
      }
      this.scene.add(this.boxOverlay);
    }
    this.boxOverlay.visible = true;
    const boxes = [hurtbox(this.boxView(f1)), hurtbox(this.boxView(f2)), hitbox(this.boxView(f1)), hitbox(this.boxView(f2))];
    boxes.forEach((b, i) => {
      const line = this.boxOverlay!.children[i] as THREE.Line;
      line.visible = Boolean(b);
      if (!b) return;
      const owner = i % 2 === 0 ? f1 : f2;
      if (i >= 2) (line.material as THREE.LineBasicMaterial).color.setHex(owner.activeMove?.grab ? 0xfacc15 : 0xef4444);
      const z = 0.02;
      const pos = line.geometry.getAttribute('position') as THREE.BufferAttribute;
      const pts = [b.x0, b.y0, b.x1, b.y0, b.x1, b.y1, b.x0, b.y1, b.x0, b.y0];
      for (let k = 0; k < 5; k++) pos.setXYZ(k, pts[k * 2], pts[k * 2 + 1], z);
      pos.needsUpdate = true;
    });
  }

  /** dados que as caixas de colisão precisam (combat/boxes.ts) */
  private boxView(f: FighterRuntime): BoxFighter {
    return {
      x: f.x,
      y: f.y,
      facing: f.facing,
      state: f.state,
      scale: (f.id && CHAR_SPRITE_SCALE[f.id]) || BASE_SPRITE_SCALE,
      holdingDown: this.isHeld(f.index, 'down'),
      lowGuard: Boolean(f.lowGuard),
      activeMove: f.activeMove ?? null,
      moveElapsed: f.moveElapsed,
      reachMul: FORMS[f.form]?.reach ?? 1,
      // caixas pelo desenho só com a arte da forma normal (as formas têm outros quadros)
      id: f.id,
      animKey: f.form === 'normal' && f.activeMove ? f.activeMoveAnim ?? (f.activeMove.id === 'air' ? 'flykick' : f.activeMove.id) : undefined,
    };
  }

  private isTrainingDummy(f: FighterRuntime) {
    return this.gameMode === 'training' && f.index === 1;
  }

  private noteTrainingHit(att: FighterRuntime, def: FighterRuntime, dmg: number, blocked: boolean, move?: MoveSpec) {
    if (def.hp <= 0) def.hp = 1;
    if (this.isTrainingDummy(def) && this.trainingOpts.dummy === 'guardAfterHit') this.dummyGuardTimer = 1.0;
    if (att.index !== 0) return;
    const st = this.trainingStats;
    if (att.commandId) st.done.add(att.commandId);
    if (move) st.lastResult = { kind: blocked ? 'block' : 'hit', advantage: move.knockdown && !blocked ? 99 : frameAdvantage(move, blocked) };
    if (!blocked) {
      if (att.comboCount <= 1) st.combo = { hits: 0, damage: 0 };
      st.combo.hits = att.comboCount;
      st.combo.damage += dmg;
      st.best = { hits: Math.max(st.best.hits, st.combo.hits), damage: Math.max(st.best.damage, st.combo.damage) };
    }
    this.trainingCalm = 0;
  }

  /** Boneco do treino: o que ele segura e como se recupera. */
  private stepTraining(dt: number, f1: FighterRuntime, f2: FighterRuntime) {
    const o = this.trainingOpts;
    this.dummyGuardTimer = Math.max(0, this.dummyGuardTimer - dt);
    if (o.infiniteMeter) f1.meter = METER_MAX;
    f2.meter = Math.min(METER_MAX, f2.meter + dt * 20);
    if (o.dummy === 'jump' && f2.y <= 0.02 && (f2.state === 'idle' || f2.state === 'move')) {
      this.dummyJumpTimer -= dt;
      if (this.dummyJumpTimer <= 0) {
        this.dummyJumpTimer = 0.9;
        this.tryJump(f2);
      }
    }
    // vida volta quando ninguém está apanhando há 1 s
    const busy = (f: FighterRuntime) => ['hitstun', 'blockstun', 'knockdown'].includes(f.state);
    this.trainingCalm = busy(f1) || busy(f2) ? 0 : this.trainingCalm + dt;
    if (this.trainingCalm >= 1 && o.refill) {
      f1.hp = f1.maxHp;
      f2.hp = f2.maxHp;
    }
    const doneBefore = this.trainingStats.done.size;
    if (f1.state === 'guard' || f1.state === 'blockstun') this.trainingStats.done.add('guard');
    if (f1.state === 'move') this.trainingStats.done.add('walk');
    if (f1.state === 'crouch') this.trainingStats.done.add('crouch');
    // tutorial e lista de golpes acompanham na hora (o HUD não é redesenhado a cada quadro)
    if (this.trainingStats.done.size !== doneBefore) this.emitHud();
    if (f1.y > 0.3) this.trainingStats.done.add('jump');
  }

  private stepProjectiles(dt: number) {
    if (!this.fighters) return;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.delay && p.delay > 0) {
        p.delay -= dt;
        p.life -= dt;
        const owner = this.fighters[p.ownerIndex];
        if (p.delay > 0) continue;
        // sai da mão de quem lançou, onde ele estiver agora
        p.facing = owner.facing;
        p.vx = Math.abs(p.vx) * owner.facing;
        p.x = owner.x + owner.facing * 0.85;
        if (p.dropOnTarget) {
          const tgt = this.fighters[p.ownerIndex === 0 ? 1 : 0];
          p.x = tgt.x;
          p.y = tgt.y + 4.4;
        }
        setProjectileFacing(p.mesh, owner.facing);
        p.mesh.visible = true;
        this.snd.playSwing(p.kind === 'pan');
      }
      p.life -= dt;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.mesh.position.set(p.x, p.y, 0.08);
      p.age = (p.age ?? 0) + dt;
      if (p.boomerang && !p.returned && p.age >= p.boomerang) {
        // o chinelo faz a curva e volta para a mão de quem jogou
        p.returned = true;
        p.vx = -p.vx;
        p.facing = (p.facing * -1) as 1 | -1;
      }
      if (p.kind === 'cigarette') {
        p.mesh.rotation.z = Math.sin(this.worldTime * 18 + i * 1.7) * 0.05;
        p.mesh.position.y = p.y + Math.sin(this.worldTime * 9 + i) * 0.05;
      } else if (p.kind === 'chinelo' || p.kind === 'controller' || p.kind === 'rice') {
        p.mesh.rotation.z -= dt * (p.kind === 'chinelo' ? 20 : 11) * p.facing;
      } else if (p.kind === 'pizza') {
        p.mesh.rotation.z -= dt * 13 * p.facing;
        p.mesh.position.y = p.y + Math.sin(p.age * 14) * 0.06;
      } else if (p.kind === 'pan') {
        p.mesh.rotation.z = Math.PI + Math.sin(p.age * 20) * 0.08;
      } else if (p.kind === 'count1' || p.kind === 'count2' || p.kind === 'count3') {
        const pulse = 1 + Math.sin(p.age * 16) * 0.12;
        p.mesh.scale.set(pulse, pulse, 1);
      } else if (p.kind === 'cake' || p.kind === 'brigadeiro' || p.kind === 'food') {
        p.mesh.rotation.z += dt * 4.5 * p.facing;
      } else {
        p.mesh.rotation.z = Math.sin(this.worldTime * 10 + i) * 0.08;
      }

      const target = this.fighters[p.ownerIndex === 0 ? 1 : 0];
      const owner = this.fighters[p.ownerIndex];
      const hitDist = Math.hypot(p.x - target.x, p.y - (target.y + 1.0));
      // cigarros voam em alturas diferentes: acertam o corpo inteiro (canela até a cabeça)
      const bodyHit =
        ['cigarette', 'chinelo', 'pizza', 'pan', 'rice', 'controller', 'count1', 'count2', 'count3', 'clipper', 'cart', 'lunchbox', 'tears', 'cry', 'diaper', 'pacifier', 'water'].includes(p.kind) &&
        Math.abs(p.x - target.x) <= p.radius + 0.42 &&
        p.y >= target.y + 0.25 &&
        p.y <= target.y + 2.1;
      if (p.returned && Math.sign(owner.x - p.x) !== Math.sign(p.vx)) {
        // o chinelo voltou para a mão
        this.removeFx(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }
      if (bodyHit || hitDist <= p.radius + 0.48) {
        this.spawnBurst(p.x, p.y);
        this.applyHit(owner, target, p.damage, 4.2, 0.08, true, p.knockdown);
        this.gagImpact(p.kind, p.x, p.y, target);
        this.removeFx(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.life <= 0 || Math.abs(p.x) > 12 || p.y < 0.05) {
        this.removeFx(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private stepCameos(dt: number) {
    if (!this.fighters) return;
    for (let i = this.cameos.length - 1; i >= 0; i--) {
      const c = this.cameos[i];
      c.life -= dt;
      c.age = (c.age ?? 0) + dt;
      const target = this.fighters[c.ownerIndex === 0 ? 1 : 0];
      const owner = this.fighters[c.ownerIndex];
      const distToTarget = Math.abs(c.x - target.x);
      const since = c.hitAt !== undefined ? c.age - c.hitAt : -1;
      if (c.kind === 'dada') {
        // corre → vira o balde → esfrega → joinha → vai embora acenando (de costas para a luta)
        if (since < 0) c.anim = distToTarget < 1.6 ? 'dada_spill' : 'dada_run';
        else if (since < 0.45) c.anim = 'dada_spill';
        else if (since < 1.05) c.anim = 'dada_scrub';
        else if (since < 1.6) c.anim = 'dada_thumb';
        else c.anim = 'dada_leave';
        if (since >= 0 && since < 1.6) c.vx *= Math.exp(-6 * dt);
        if (since >= 1.6) {
          c.vx = -(c.dir ?? 1) * 3.6;
          // vai embora abençoando (se ninguém estiver falando)
          if (!c.saidBye) {
            c.saidBye = true;
            if (Math.random() < 0.6) this.speak(owner, 'dada', igKey('abencoe'), 1500);
          }
        }
      } else if (c.kind === 'dog') {
        // late antes de sair correndo, pula para morder e fica abanando o rabo
        if (since >= 0) c.anim = 'dog_happy';
        else if (c.age < 0.3) c.anim = 'dog_bark';
        else c.anim = distToTarget < 2.4 ? 'dog_attack' : 'dog_run';
        if (c.age < 0.3) c.x -= c.vx * dt; // parado latindo
        if (since >= 0) c.vx *= Math.exp(-5 * dt);
      } else c.anim = c.kind;
      c.x += c.vx * dt;
      c.mesh.position.x = c.x;
      c.mesh.position.y = c.kind === 'kid' ? Math.abs(Math.sin(this.worldTime * 14)) * 0.14 : 0;
      const facing: 1 | -1 = Math.abs(c.vx) > 0.4 ? (c.vx >= 0 ? 1 : -1) : (c.dir ?? 1);
      updateCameoVisual(c.mesh, c.anim as Parameters<typeof updateCameoVisual>[1], facing);

      if (!c.hitDone && distToTarget < 0.85 && target.y < 1.2) {
        c.hitDone = true;
        c.hitAt = c.age;
        if (c.kind === 'dada') {
          target.slipTimer = 2.0;
          this.snd.playSplash();
        } else if (c.kind === 'dog') {
          // bundada do boto
          this.snd.playBoing();
          this.snd.playHit(true, false);
        }
        this.spawnBurst(c.x, 0.9);
        this.applyHit(owner, target, c.damage, 3.8, 0.075, true, c.kind === 'kid');
      }

      if (c.life <= 0 || Math.abs(c.x) > 12) {
        this.removeFx(c.mesh);
        this.cameos.splice(i, 1);
      }
    }
  }

  private triggerKO(winner: FighterRuntime, loser: FighterRuntime) {
    // objetos das FAMILIALITIES só baixam a partir do 1º nocaute (não pesam no começo da luta)
    preloadFamilModels();
    // nocaute que decide a partida: TERMINA ELE! (o perdedor fica tonto e o vencedor pode humilhar)
    const perfect = winner.hp >= winner.maxHp - 0.5;
    if (perfect) this.perfectRounds += winner.index === 0 ? 1 : 0;
    this.emitGame({ type: 'round', winner: winner.index, perfect, timeout: false });
    if (this.finishWinner === null && winner.roundsWon + 1 >= 2 && this.gameMode !== 'training') {
      winner.roundsWon++;
      this.finishWinner = winner.index;
      // reação desenhada do perdedor para a FAMILIALITY desta dupla (atlas pequeno, baixa já)
      prepareFamilReact(winner.id, loser.id, (t) => configureSpriteTexture(t, this.maxAnisotropy));
      this.finishTimer = 4.8;
      this.finishGagUsed = false;
      loser.hp = 0;
      loser.state = 'hitstun';
      loser.stateTimer = -99;
      loser.vx = 0;
      loser.activeMove = null;
      loser.activeMoveAnim = undefined;
      loser.noGuardTimer = 99;
      this.projectiles.forEach((p) => this.removeFx(p.mesh));
      this.projectiles = [];
      this.bannerText = 'TERMINA ELE!';
      this.phaseTimer = 0;
      this.snd.playKO();
      this.snd.playClip('narrator', 'termina', 0);
      if (!this.coupleSay(loser, 'ko', winner) && !this.funSay(loser, 'ko')) this.castVoice(loser, 'ko', 0);
      this.slowmoTimer = 0.5;
      this.emitHud();
      return;
    }
    this.matchPhase = 'ko';
    if (!this.resim) this.currentStage?.react?.('ko');
    this.bannerText = 'K.O.!';
    this.phaseTimer = 2.3;
    // nocaute de cinema (padrão dos clássicos): congela no golpe, clarão branco, câmera lenta e close
    // girando em quem voou. O que fecha a partida é o maior (com eco); o de round é mais curto.
    // Câmera lenta e congelamento são simulação; close, clarão e eco só imagem/som (fora do rollback)
    const decisive = this.finishWinner !== null;
    this.slowmoTimer = Math.max(this.slowmoTimer, decisive ? 1.1 : 0.55);
    this.hitstopTimer = Math.max(this.hitstopTimer, decisive ? 0.2 : 0.14);
    if (!this.resim) {
      this.koCamDur = decisive ? 1.9 : 1.15;
      this.koCamTimer = this.koCamDur;
      this.koCamK = decisive ? 0.62 : 0.36;
      this.koCamX = loser.x;
      this.koCamSide = loser.x >= winner.x ? 1 : -1;
      this.koFlash = { key: (this.koFlash?.key ?? 0) + 1, big: decisive };
      this.buzz(decisive ? [90, 50, 140] : [70, 40, 60]);
      this.fx?.spawnDust(loser.x, 0, decisive ? 1.6 : 1.1);
      if (decisive) this.snd.playKoEcho();
    }
    winner.roundsWon++;
    winner.state = 'victory';
    winner.stateTimer = 0;
    this.setBark(winner, 'win');
    if (winner.id === 'davi') winner.bark = 'Vamos jogar videogame.';
    // o golpe final arremessa: voa para trás, cai, quica e arrasta no chão
    this.launchDown(winner, loser, this.finishWinner !== null ? 1.15 : 1);
    this.snd.playKO();
    this.snd.playAnnouncer(perfect ? 'perfect' : 'ko');
    this.fun('crowd_cheer', 0.5);
    this.comment(perfect ? 'perfect' : 'ko', 0.6, 3300);
    // a fala de quem caiu entra logo depois do "K.O.!" do narrador (sem embolar)
    const loserLine = () => {
      if (!this.coupleSay(loser, 'ko', winner) && !this.funSay(loser, 'ko')) this.castVoice(loser, 'ko', 0);
    };
    if (this.resim || typeof window === 'undefined') loserLine();
    else this.later(loserLine, perfect ? 950 : 700);
    if (FUN_LINES[winner.id]?.winVs?.[loser.id]) this.funSay(winner, 'win', loser, 1900);
    this.later(() => {
      if (!this.disposed) this.snd.playClip('narrator', 'victory');
    }, 1100);
    this.shakeTimer = 0.35;
    this.shakeAmp = 0.3;
    this.emitHud();
  }

  // ------------------------------------------------------------------ HORA DO CULTO (Dadá)
  /** Chance por round de o Dadá lembrar do culto (raro). */
  static CULTO_CHANCE = 0.05;
  /** Para testes: força o evento no próximo round. */
  public cultoForce = false;
  private cultoRound = 0;
  private cultoAt = -1;
  private cultoLeaving: number | null = null;

  /** Evento raro: no meio do round o Dadá lembra que está na hora do culto e vai embora — o round fica para o adversário. */
  private stepCulto() {
    if (!this.fighters || this.resim) return;
    if (this.gameMode !== 'cpu' && this.gameMode !== 'versus') return;
    const i = this.fighters.findIndex((x) => x.id === 'dada');
    if (i < 0) return;
    if (this.cultoRound !== this.roundNumber) {
      this.cultoRound = this.roundNumber;
      this.cultoAt = -1;
      if (this.cultoForce || Math.random() < GameEngine.CULTO_CHANCE) {
        // acontece entre 15 e 55 s do round
        this.cultoAt = this.cultoForce ? 98 : 99 - (15 + Math.random() * 40);
        this.cultoForce = false;
      }
    }
    if (this.cultoAt < 0 || this.roundTimer > this.cultoAt) return;
    const f = this.fighters[i];
    const opp = this.fighters[i === 0 ? 1 : 0];
    // nunca decide a partida: se esse round daria a vitória ao adversário, o Dadá fica
    if (opp.roundsWon + 1 >= 2) {
      this.cultoAt = -1;
      return;
    }
    // espera ele estar livre (sem apanhar nem atacar)
    if (!['idle', 'move', 'crouch', 'guard'].includes(f.state) || f.y > 0.01 || !['idle', 'move', 'crouch', 'guard'].includes(opp.state)) return;
    this.cultoAt = -1;
    this.cultoLeaving = i;
    this.projectiles.forEach((p) => this.removeFx(p.mesh));
    this.projectiles = [];
    this.bannerText = 'DADÁ FOI PRO CULTO!';
    this.matchPhase = 'ko';
    this.phaseTimer = 4.2;
    opp.roundsWon++;
    this.emitGame({ type: 'round', winner: opp.index, perfect: false, timeout: true });
    opp.state = 'idle';
    f.state = 'move';
    f.activeMove = null;
    f.activeMoveAnim = undefined;
    f.bark = 'Ih, tá na hora do culto! A paz de Deus!';
    f.barkTimer = 3.2;
    this.snd.playClip('dada', 'culto', 0, true);
    this.spawnPop('HORA DO CULTO!', f.x, f.y + 2.4, '#93c5fd');
    this.spawnSparks(f.x, f.y + 1.6, 0xfde68a, 14);
    this.emitHud();
  }

  private resolveTimeOver() {
    if (!this.fighters) return;
    const [f1, f2] = this.fighters;
    const isTie = f1.hp === f2.hp;
    const winner = f1.hp >= f2.hp ? f1 : f2;
    const loser = winner === f1 ? f2 : f1;
    this.bannerText = isTie ? 'EMPATE!' : 'TEMPO ESGOTADO!';
    this.matchPhase = 'ko';
    this.phaseTimer = 2.1;
    if (!isTie) winner.roundsWon++;
    this.emitGame({ type: 'round', winner: isTie ? null : winner.index, perfect: false, timeout: true });
    winner.state = 'victory';
    this.setBark(winner, 'win');
    if (winner.id === 'davi') winner.bark = 'Vamos jogar videogame.';
    loser.state = 'idle';
    this.snd.playAnnouncer('time');
    this.snd.playVictory();
    this.emitHud();
  }

  private advanceAfterRound() {
    if (!this.fighters) return;
    // o Dadá volta do culto para o próximo round
    this.cultoLeaving = null;
    const [f1, f2] = this.fighters;
    if (f1.roundsWon >= 2 || f2.roundsWon >= 2) {
      this.matchPhase = 'matchOver';
      this.winnerIndex = f1.roundsWon >= 2 ? 0 : 1;
      const winId = this.fighters[this.winnerIndex].id;
      this.bannerText = `${FIGHTERS[winId].name} VENCEU!`;
      this.emitGame({ type: 'match', winner: this.winnerIndex, p1: f1.id, p2: f2.id, mode: this.gameMode, difficulty: this.difficulty, perfectRounds: this.perfectRounds });
      this.snd.playVictory();
      this.snd.playAnnouncer(this.winnerIndex === 0 ? 'you_win' : 'you_lose');
      const winClips: Partial<Record<FighterId, string>> = {
        juraci: 'cozinha',
        carlos: 'pizzaAmor',
        pedro: 'fumaBebe',
        daniel: 'praia',
        franciely: 'cuidar',
        gabi: 'amor',
        paula: 'bar',
        tainara: 'arroz',
        davi: 'videogame',
      };
      const winnerF = this.fighters[this.winnerIndex];
      const loserF = this.fighters[this.winnerIndex === 0 ? 1 : 0];
      // batizado(a) venceu: abençoa o irmão (fair play) ou convida para o culto com um versículo — sem forçar nada
      // casal: quem venceu o cônjuge provoca com a fala de casal
      const coupleWin = this.coupleSay(winnerF, 'win', loserF, 700);
      const churchFirst = igKey(isBatizado(loserF.id) ? 'fairplay' : 'convite');
      const church = !coupleWin && isBatizado(winId) && Math.random() < 0.45 &&
        hasClip(winId, genderedKey(winId, churchFirst, loserF.id, (k) => hasClip(winId, k)));
      if (church) this.churchEnding(winnerF, loserF);
      const funWin = !coupleWin && !church && !!FUN_LINES[winId] && !!(FUN_LINES[winId]!.winVs?.[loserF.id] || FUN_LINES[winId]!.lines.win) && Math.random() < 0.6;
      const winClip = winClips[winId] && this.fits(winnerF, winClips[winId]!) ? winClips[winId] : undefined;
      const wk = coupleWin || church || funWin ? null : winClip && Math.random() < 0.4 ? winClip : castKeyVariant(winId, 'win', (k) => this.fits(winnerF, k));
      if (funWin) this.funSay(winnerF, 'win', loserF, 700);
      if (wk) {
        this.later(() => {
          if (!this.disposed && this.fighters) this.speak(this.fighters.find((x) => x.id === winId) ?? this.fighters[0], winId, wk, 0);
        }, 700);
      }
      this.snd.startMusic('theme', 0.85);
      this.showTrophy(winnerF);
      this.emitHud();
    } else {
      this.roundNumber++;
      this.beginRound(true);
    }
  }

  /**
   * Fim de luta de quem é batizado. Contra outro batizado: "Deus abençoe, irmão(ã)" e o outro responde.
   * Contra quem não é: convite para o culto com um versículo, e o perdedor responde do jeito dele.
   */
  private churchEnding(winner: FighterRuntime, loser: FighterRuntime) {
    const both = isBatizado(loser.id);
    const first: IgrejaKey = both ? 'fairplay' : 'convite';
    const reply: IgrejaKey = both ? (Math.random() < 0.5 ? 'abencoe' : 'paz_amem') : 'resposta';
    this.later(() => {
      if (this.disposed || !this.fighters) return;
      this.speak(winner, winner.id, igKey(first), 0);
      this.later(() => {
        if (!this.disposed && this.fighters && hasClip(loser.id, igKey(reply))) this.speak(loser, loser.id, igKey(reply), 0);
      }, (igrejaDur(winner.id, genderedKey(winner.id, igKey(first), loser.id, (k) => hasClip(winner.id, k)).slice(3) as IgrejaKey) + 0.45) * 1000);
    }, 700);
  }

  /** câmera de cinema (só imagem, fora da simulação): quem fala na abertura e o nocaute final */
  private cineSpeaker: 'p1' | 'p2' | null = null;
  private koCamTimer = 0;
  private koCamDur = 1.7;
  private koCamK = 0.62;
  private koCamX = 0;
  private koCamSide = 1;
  private koFlash: { key: number; big: boolean } | null = null;
  /** "soco" da câmera num golpe forte: aproxima um pouco do impacto e volta (só imagem) */
  private camPunch = 0;
  private camPunchX = 0;
  /** passos/pouso/arrancada: estado anterior de cada lutador só para efeitos (imagem e som) */
  private stepFx = new Map<number, { y: number; vy: number; anim: string; cyc: number }>();

  private cinematicFocus(dt: number): { x: number; k: number; lift?: number; orbit?: number } | null {
    if (!this.fighters) return null;
    if (this.matchPhase === 'intro' && this.screenMode === 'fight' && this.introPreroll > 0) {
      const slot = this.announcedSlot();
      if (this.cineSpeaker !== slot) {
        this.cineSpeaker = slot;
        this.cineCut = true;
      }
      return { x: this.fighters[slot === 'p1' ? 0 : 1].x, k: 0.62, lift: 0.9, orbit: slot === 'p1' ? 0.22 : -0.22 };
    }
    if (this.matchPhase === 'intro' && this.screenMode === 'fight') {
      const line = this.introQueue[this.introIndex];
      if (line) {
        const f = this.fighters[line.speaker === 'p1' ? 0 : 1];
        const total = (line.clip ? line.clip.dur : 1.8) + 0.4;
        const prog = Math.min(1, Math.max(0, 1 - this.introLineTimer / total));
        // corte seco na troca de quem fala, depois aproxima devagar (push-in)
        if (this.cineSpeaker !== line.speaker) {
          this.cineSpeaker = line.speaker;
          this.cineCut = true;
        }
        return { x: f.x, k: 0.55 + 0.17 * prog, lift: 0.95, orbit: line.speaker === 'p1' ? 0.18 : -0.18 };
      }
    }
    this.cineSpeaker = null;
    if (this.koCamTimer > 0) {
      this.koCamTimer = Math.max(0, this.koCamTimer - dt);
      const age = this.koCamDur - this.koCamTimer;
      const inK = Math.min(1, age / 0.3);
      const outK = Math.min(1, this.koCamTimer / 0.45);
      // acompanha quem voou (cai longe de onde tomou o golpe)
      const downed = this.fighters?.find((x) => x.state === 'knockdown');
      if (downed) this.koCamX += (downed.x - this.koCamX) * (1 - Math.exp(-6 * dt));
      return {
        x: this.koCamX,
        k: this.koCamK * Math.min(inK, outK),
        lift: 0.15,
        orbit: this.koCamSide * (this.koCamK / 0.62) * Math.min(1, age / Math.max(0.6, this.koCamDur - 0.3)),
      };
    }
    return null;
  }

  private cineCut = false;

  private showTrophy(winner: FighterRuntime) {
    if (this.resim) return;
    this.removeTrophy();
    const obj = getModel('trofeu');
    if (!obj) return;
    obj.scale.setScalar(1.2 / modelHeight(obj));
    // do lado de dentro da arena, para não sair do enquadramento
    const side = winner.x > 0 ? -1 : 1;
    obj.position.set(winner.x + side * 1.45, 7, -0.6);
    obj.name = 'trophy';
    this.scene.add(obj);
    this.trophy = { obj, t: 0, landed: false };
  }

  private removeTrophy() {
    if (!this.trophy) return;
    // geometria/material são do modelo compartilhado (models3d): só sai de cena
    this.scene.remove(this.trophy.obj);
    this.trophy = null;
  }

  /** Troféu cai, quica e fica girando enquanto a tela de vitória está aberta. */
  private updateTrophy(dt: number) {
    const tr = this.trophy;
    if (!tr) return;
    if (this.matchPhase !== 'matchOver' || this.screenMode !== 'fight') {
      this.removeTrophy();
      return;
    }
    tr.t += dt;
    const fall = 0.55;
    let y: number;
    if (tr.t < fall) {
      const k = tr.t / fall;
      y = 7 * (1 - k * k);
    } else {
      if (!tr.landed) {
        tr.landed = true;
        this.spawnSparks(tr.obj.position.x, 0.4, 0xffd54a, 14);
        this.snd.playHit(false, true);
      }
      const b = tr.t - fall;
      y = Math.abs(Math.sin(b * 9)) * 0.55 * Math.exp(-b * 4.5);
    }
    tr.obj.position.y = y;
    tr.obj.rotation.y += dt * 1.3;
  }

  private updateFightCamera(dt: number) {
    this.updateTrophy(dt);
    if (!this.fighters) return;
    const [f1, f2] = this.fighters;
    // tremor e timers ficam aqui; o enquadramento é engine/camera/fightCamera.ts
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const amp = this.shakeAmp * (this.calm ? 0.25 : 1);
      sx = (Math.random() - 0.5) * amp;
      sy = (Math.random() - 0.5) * amp;
    }
    let superFocus: { progress: number; x: number } | null = null;
    if (this.superTimer > 0) {
      this.superTimer = Math.max(0, this.superTimer - dt);
      superFocus = { progress: 1 - this.superTimer / Math.max(0.001, this.superDuration), x: this.superFocusX };
    }
    if (this.superCutinTimer > 0) {
      this.superCutinTimer = Math.max(0, this.superCutinTimer - dt);
      if (this.superCutinTimer === 0) {
        this.superCutin = null;
        this.emitHud();
      }
    }
    const shot = frameFight({
      x1: f1.x,
      x2: f2.x,
      maxY: Math.max(f1.y, f2.y),
      framing: this.framing,
      viewW: this.container.clientWidth,
      viewH: this.container.clientHeight,
      fovDeg: this.baseFov,
      superFocus,
      focus: this.cinematicFocus(dt),
    });
    // soco da câmera: aproxima ~5% puxando para o ponto do impacto e volta em ~0,25 s
    let px = 0;
    let pz = 0;
    if (this.camPunch > 0 && this.koCamTimer <= 0) {
      this.camPunch = Math.max(0, this.camPunch - dt * 4);
      const k = Math.sin(this.camPunch * Math.PI * 0.5) * this.camPunch;
      pz = -shot.z * 0.05 * k;
      px = (this.camPunchX - shot.x) * 0.12 * k;
    }
    this._camTarget.set(shot.x + sx + px, shot.y + sy, shot.z + pz);
    this._camLook.set(shot.lookX + px, shot.lookY, shot.lookZ);
    if (this.cineCut) {
      this.cineCut = false;
      this.camera.position.copy(this._camTarget);
    } else {
      this.camera.position.lerp(this._camTarget, 1 - Math.exp(-(this.matchPhase === 'intro' ? 4 : 9) * dt));
    }
    this.camera.lookAt(this._camLook);
    this.currentStage?.setParallax?.(this.camera.position.x);
  }

  public emitHud() {
    if (!this.fighters || this.resim) return;
    const [f1, f2] = this.fighters;
    const curIntro = this.introQueue[this.introIndex];
    const announced = this.introPreroll > 0 ? this.announcedSlot() : null;
    const introLine =
      this.matchPhase === 'intro' && announced
        ? {
            speaker: announced,
            name: FIGHTERS[announced === 'p1' ? f1.id : f2.id].name,
            text: '',
            canSkip: this.rb === null,
            announcer: true,
          }
        : this.matchPhase === 'intro' && curIntro
        ? {
            speaker: curIntro.speaker,
            name: FIGHTERS[curIntro.speaker === 'p1' ? f1.id : f2.id].name,
            text: curIntro.text,
            canSkip: this.rb === null,
          }
        : null;

    this.onHudUpdate({
      phase: this.matchPhase,
      bannerText: this.bannerText,
      roundNumber: this.roundNumber,
      timer: Math.ceil(this.roundTimer),
      winnerIndex: this.winnerIndex,
      introLine,
      superCutin: this.superCutin,
      powerCine: this.powerCine && this.worldTime < this.powerCine.until ? { key: this.powerCine.key, kind: this.powerCine.kind } : null,
      cinematic: false,
      commentary: this.commentCaption,
      finish: this.finishWinner !== null && !this.familId ? { slot: this.finishWinner === 0 ? 'p1' : 'p2' } : null,
      familiality: this.familId ? { who: this.familId, name: FAMILIALITIES[this.familId].name, key: this.familKey, hit: familHitCount(this.familId, this.familT) } : null,
      training:
        this.gameMode === 'training'
          ? {
              options: { ...this.trainingOpts },
              lastMove: this.trainingStats.lastMove,
              lastResult: this.trainingStats.lastResult,
              combo: { ...this.trainingStats.combo },
              best: { ...this.trainingStats.best },
              inputs: this.inputLog.slice(),
              done: [...this.trainingStats.done],
            }
          : null,
      flashKey: this.flashKey,
      koFlash: this.koFlash,
      p1: this.snapshotFighter(f1),
      p2: this.snapshotFighter(f2),
    });
  }

  private snapshotFighter(f: FighterRuntime): HudFighterSnapshot {
    return {
      id: f.id,
      name: FIGHTERS[f.id].name,
      hp: Math.round(f.hp),
      maxHp: f.maxHp,
      trailHp: Math.round(f.trailHp),
      meter: Math.round(f.meter),
      form: f.form,
      formLabel: FORMS[f.form].label,
      formTimeLeft: Math.ceil(f.formTimer),
      comboCount: f.comboCount,
      comboDamage: f.comboCount >= 2 ? this.comboDmg[f.index] : 0,
      furiaReady: this.furiaReady(f),
      familyTimer: f.familyTimer ?? 0,
      roundsWon: f.roundsWon,
      bark: f.bark,
    };
  }

  public dispose() {
    this.disposed = true;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearEntities();
    this.currentStage?.dispose();
    this.shadowTex.dispose();
    if (this.fxKeepAlive) this.removeFx(this.fxKeepAlive);
    this.fx.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
