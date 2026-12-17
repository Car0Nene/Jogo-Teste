import { applyStyleTuning } from './balance';
import { assetUrl } from '../assetUrl';

export type FighterId =
  | 'juraci'
  | 'carlos'
  | 'pedro'
  | 'daniel'
  | 'franciely'
  | 'gabi'
  | 'paula'
  | 'tainara'
  | 'davi'
  | 'vinicius'
  | 'alana'
  | 'mateus'
  | 'dada';

export type FormId =
  | 'normal'
  | 'gordao'
  | 'crente'
  | 'hulk'
  | 'praia'
  | 'brava'
  | 'paulaFury'
  | 'ricePower'
  | 'daviPurple';

/** Golpes cômicos (Trás + Leve, fora de combo), cada um com câmera de cinema, fala e efeito próprios. */
export type GagId = 'bundada' | 'cigarro' | 'chinelo' | 'pizza' | 'conta3' | 'selfie' | 'panela' | 'arroz' | 'controle' | 'fininha' | 'embora' | 'chupeta' | 'simsenhora';

export interface MoveSpec {
  id: 'light' | 'medium' | 'heavy' | 'air' | 'combo' | 'special' | 'subSpecial';
  label: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  range: number;
  minRange: number;
  hitstun: number;
  blockstun: number;
  push: number;
  hitstop: number;
  lunge?: number;
  heavy?: boolean;
  knockdown?: boolean;
  chainTo?: 'medium' | 'heavy' | 'combo';
  /** animação própria do golpe (chave do atlas) */
  anim?: string;
  /** golpe de finalização: câmera de foco e efeitos próprios */
  finisher?: GagId;
  /** golpe baixo: só é defendido agachado */
  low?: boolean;
  /** agarrão: não é defendido; escapa apertando Leve ou Forte logo ao ser agarrado */
  grab?: boolean;
  /** contra-pulo: a caixa do golpe sobe bem acima da cabeça (pega quem pula) */
  antiAir?: boolean;
  /** golpe de entrada de um super de nível alto: se conectar, começa a sequência */
  power?: 'super2' | 'supremo' | 'furia';
}

export interface FighterAppearance {
  skin: number;
  shirt: number;
  shirtSecondary?: number;
  pants: number;
  shoes: number;
  hair: number;
  hairStyle:
    | 'hairnet'
    | 'pompadour'
    | 'longParted'
    | 'fade'
    | 'curlyPuff'
    | 'longWavy'
    | 'ponytail'
    | 'longStraight';
  skirtStyle?: 'floralMidi' | 'midiFlare' | 'miniSlit';
  shortsStyle?: 'denimShorts' | 'bikini';
  jeansStyle?: 'ripped';
  shoeStyle?: 'sneakers' | 'heels' | 'flipFlops' | 'sandals';
  croppedMidriff?: boolean;
  bareArms?: boolean;
  bareLegs?: boolean;
  armTattoo?: boolean;
  crossbodyBag?: boolean;
  bikiniTriangles?: boolean;
  glasses?: 'rect' | 'redShades';
  beard?: boolean;
  mustache?: 'thick' | 'trim';
  necklace?: number;
  beadedNecklace?: boolean;
  watch?: boolean;
  earrings?: 'stud' | 'drop' | 'hoop';
  chestTattoo?: boolean;
  bikiniStraps?: number;
  yellowStripes?: boolean;
  sheerSleeves?: number;
  plumLips?: boolean;
  spatula?: boolean;
  wrinkles?: boolean;
  build: 'grandma' | 'athletic' | 'muscular' | 'lean' | 'curvy';
  heightScale: number;
}

export interface FighterSpec {
  id: FighterId;
  name: string;
  roleTitle: string;
  quote: string;
  desc: string;
  portraitUrl: string;
  alternatePortraitUrl?: string;
  alternatePortraitLabel?: string;
  powerLevel: number;
  accentHex: string;
  auraColor: number;
  walkSpeed: number;
  backSpeed: number;
  jumpVel: number;
  gravity: number;
  specialName: string;
  subSpecialName: string;
  specialSummary: string;
  subSpecialSummary: string;
  appearance: FighterAppearance;
  moves: {
    light: MoveSpec;
    medium: MoveSpec;
    heavy: MoveSpec;
    air: MoveSpec;
    combo?: MoveSpec;
    /** golpe cômico cinematográfico: Trás + Leve (fora de combo) */
    gag?: MoveSpec;
  };
}

export interface FormSpec {
  id: FormId;
  label: string;
  atk: number;
  def: number;
  speed: number;
  push: number;
  reach: number;
  torsoScale: [number, number, number];
  muscleScale: number;
  skinOverride?: number;
  colorHex: string;
  auraHex: number;
}

export const FORMS: Record<FormId, FormSpec> = {
  daviPurple: {
    id: 'daviPurple', label: 'TRANSFORMAÇÃO ROXA',
    atk: 1.18, def: 1, speed: 1.15, push: 1.1, reach: 1,
    torsoScale: [1, 1, 1], muscleScale: 1,
    colorHex: '#c084fc', auraHex: 0xa855f7,
  },
  normal: {
    id: 'normal',
    label: '',
    atk: 1,
    def: 1,
    speed: 1,
    push: 1,
    reach: 1,
    torsoScale: [1, 1, 1],
    muscleScale: 1,
    colorHex: '#e5e7eb',
    auraHex: 0xffffff,
  },
  gordao: {
    id: 'gordao',
    label: 'GORDÃO +FORÇA',
    atk: 1.28,
    def: 0.88,
    speed: 0.84,
    push: 1.35,
    reach: 1.12,
    torsoScale: [1.34, 1.04, 1.38],
    muscleScale: 1.15,
    colorHex: '#ffb347',
    auraHex: 0xff9628,
  },
  crente: {
    id: 'crente',
    label: 'MODO FÉ +DEFESA',
    atk: 1.05,
    def: 0.55,
    speed: 1.04,
    push: 1.05,
    reach: 1.02,
    torsoScale: [1.04, 1.02, 1.04],
    muscleScale: 1.04,
    colorHex: '#fff1a3',
    auraHex: 0xffe478,
  },
  hulk: {
    id: 'hulk',
    label: 'MONSTRÃO VERDE',
    atk: 1.34,
    def: 0.78,
    speed: 0.92,
    push: 1.35,
    reach: 1.16,
    torsoScale: [1.28, 1.12, 1.24],
    muscleScale: 1.28,
    skinOverride: 0x39b856,
    colorHex: '#63ff84',
    auraHex: 0x45ff6b,
  },
  praia: {
    id: 'praia',
    label: 'NATAL PRAIA!',
    atk: 1.14,
    def: 0.95,
    speed: 1.32,
    push: 1.1,
    reach: 1.05,
    torsoScale: [1, 1, 1],
    muscleScale: 1.05,
    colorHex: '#ff70d0',
    auraHex: 0xff5ec4,
  },
  brava: {
    id: 'brava',
    label: 'IRRITADA + FOME',
    atk: 1.35,
    def: 0.9,
    speed: 1.16,
    push: 1.22,
    reach: 1.06,
    torsoScale: [1.05, 1.02, 1.05],
    muscleScale: 1.08,
    colorHex: '#ff5e5e',
    auraHex: 0xff3b3b,
  },
  paulaFury: {
    id: 'paulaFury',
    label: 'FÚRIA DO BAR SIMONE',
    atk: 1.38,
    def: 0.82,
    speed: 1.1,
    push: 1.25,
    reach: 1.1,
    torsoScale: [1.08, 1.04, 1.08],
    muscleScale: 1.1,
    colorHex: '#ff4ca0',
    auraHex: 0xff3a9b,
  },
  ricePower: {
    id: 'ricePower',
    label: 'PODER DO ARROZ',
    atk: 1.32,
    def: 0.88,
    speed: 1.1,
    push: 1.12,
    reach: 1.06,
    torsoScale: [1.04, 1.02, 1.04],
    muscleScale: 1.06,
    colorHex: '#ffe999',
    auraHex: 0xffe488,
  },
};

export const FIGHTERS: Record<FighterId, FighterSpec> = {
  vinicius: {
    id: 'vinicius',
    name: 'VINICIUS',
    roleTitle: 'Barbeiro do Mercado',
    quote: '"Senta aí que o corte é por minha conta!"',
    desc: 'Namorado da Gabi, genro de Pedro e Paula e cunhado de Franciely e Davi. Corta cabelo, trabalha no mercado e solta a máquina de cortar cabelo ou o carrinho da promoção.',
    portraitUrl: assetUrl('/assets/portraits/vinicius.webp?v=r2'),
    powerLevel: 845,
    accentHex: '#e5e7eb',
    auraColor: 0x93c5fd,
    walkSpeed: 4.8,
    backSpeed: 3.8,
    jumpVel: 12.6,
    gravity: 32,
    specialName: 'Degradê na Navalha',
    subSpecialName: 'Promoção Relâmpago',
    specialSummary: 'A máquina de cortar cabelo voa girando e deixa uma chuva de cabelo cortado.',
    subSpecialSummary: 'Carrinho de mercado desgovernado com placa de OFERTA atravessa a arena.',
    appearance: {
      skin: 0xc58c64, shirt: 0xf5f5f4, pants: 0xe7e5e4, shoes: 0xf5f5f5, hair: 0x2a1d17,
      hairStyle: 'fade', shoeStyle: 'sneakers', earrings: 'stud', build: 'lean', heightScale: 0.98,
    },
    moves: {
      light: { id: 'light', label: 'Tesourada', startup: 0.06, active: 0.09, recovery: 0.12, damage: 41, minRange: 0.2, range: 1.55, hitstun: 0.26, blockstun: 0.15, push: 2.2, hitstop: 0.045, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Chute do Repositor', startup: 0.09, active: 0.1, recovery: 0.17, damage: 62, minRange: 0.2, range: 1.85, hitstun: 0.32, blockstun: 0.18, push: 2.8, hitstop: 0.06, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Pente-Garfo Subindo', startup: 0.14, active: 0.11, recovery: 0.25, damage: 90, minRange: 0.2, range: 2.05, hitstun: 0.42, blockstun: 0.22, push: 4.2, hitstop: 0.08, lunge: 1.4, heavy: true },
      air: { id: 'air', label: 'Voadora do Caixa', startup: 0.07, active: 0.22, recovery: 0.1, damage: 57, minRange: 0.1, range: 1.75, hitstun: 0.32, blockstun: 0.18, push: 2.3, hitstop: 0.055 },
    },
  },
  davi: {
    id: 'davi',
    name: 'DAVI',
    roleTitle: 'Craque do Videogame',
    quote: '"Vamos jogar videogame."',
    desc: 'Filho de Pedro e Paula, irmão de Franciely e Gabi e neto de Juraci. Brincalhão, ágil e às vezes com preguiça.',
    portraitUrl: assetUrl('/assets/portraits/davi.webp?v=r1'),
    powerLevel: 850,
    accentHex: '#22c55e',
    auraColor: 0xa855f7,
    walkSpeed: 4.9,
    backSpeed: 3.9,
    jumpVel: 12.6,
    gravity: 32,
    specialName: 'Super Gamer / Paixão Alviverde',
    subSpecialName: 'Transformação Roxa',
    specialSummary: 'Corações e energia roxa fortalecem Davi; transformado, o especial vira Paixão Alviverde.',
    subSpecialSummary: 'Aura roxa, força e velocidade aumentadas por tempo limitado.',
    appearance: {
      skin: 0xa96a47, shirt: 0x006a36, shirtSecondary: 0xffffff,
      pants: 0x777777, shoes: 0x161616, hair: 0x191313, hairStyle: 'fade',
      shoeStyle: 'sneakers', bareLegs: true, build: 'lean', heightScale: 0.9,
    },
    moves: {
      light: { id: 'light', label: 'Direto do Davi', startup: 0.06, active: 0.09, recovery: 0.12, damage: 42, minRange: 0.2, range: 1.55, hitstun: 0.26, blockstun: 0.15, push: 2.2, hitstop: 0.045, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Sequência Alviverde', startup: 0.09, active: 0.1, recovery: 0.17, damage: 62, minRange: 0.2, range: 1.8, hitstun: 0.32, blockstun: 0.18, push: 2.8, hitstop: 0.06, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Chute Relâmpago', startup: 0.14, active: 0.11, recovery: 0.25, damage: 88, minRange: 0.2, range: 2.15, hitstun: 0.42, blockstun: 0.22, push: 4.2, hitstop: 0.08, lunge: 1.5, heavy: true },
      air: { id: 'air', label: 'Chute Aéreo', startup: 0.07, active: 0.22, recovery: 0.1, damage: 58, minRange: 0.1, range: 1.75, hitstun: 0.32, blockstun: 0.18, push: 2.4, hitstop: 0.055 },
    },
  },
  juraci: {
    id: 'juraci',
    name: 'JURACI',
    roleTitle: 'Mestra da Padaria',
    quote: '"Bolos são minha vida!"',
    desc: 'Rápida e esperta. Dispara o Super Bolo de Cenoura ou chama o Dadá para lavar a louça e molhar a arena.',
    portraitUrl: assetUrl('/assets/portraits/juraci.webp?v=r3'),
    powerLevel: 820,
    accentHex: '#ec4899',
    auraColor: 0xff4da6,
    walkSpeed: 4.5,
    backSpeed: 3.6,
    jumpVel: 12.2,
    gravity: 32,
    specialName: 'Super Bolo de Cenoura',
    subSpecialName: 'Chama o Dadá!',
    specialSummary: 'Bolo voador com cobertura de chocolate que derruba.',
    subSpecialSummary: 'Dadá aparece de rodo: "Já vou, irmã!" e escorrega o rival.',
    appearance: {
      skin: 0xd48b54,
      shirt: 0xe91e78,
      pants: 0x263259,
      shoes: 0xf43f8e,
      hair: 0x6b676e,
      hairStyle: 'hairnet',
      skirtStyle: 'floralMidi',
      shoeStyle: 'sneakers',
      bareLegs: true,
      earrings: 'hoop',
      necklace: 0xf5c542,
      wrinkles: true,
      build: 'grandma',
      heightScale: 0.96,
    },
    moves: {
      light: { id: 'light', label: 'Tapa Rápido', startup: 0.06, active: 0.09, recovery: 0.12, damage: 42, minRange: 0.2, range: 1.55, hitstun: 0.26, blockstun: 0.15, push: 2.2, hitstop: 0.045, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Golpe de Assadeira', startup: 0.09, active: 0.1, recovery: 0.17, damage: 64, minRange: 0.2, range: 1.8, hitstun: 0.32, blockstun: 0.18, push: 2.8, hitstop: 0.06, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Chute da Cozinha', startup: 0.14, active: 0.11, recovery: 0.26, damage: 92, minRange: 0.2, range: 2.15, hitstun: 0.42, blockstun: 0.22, push: 4.4, hitstop: 0.08, lunge: 1.6, heavy: true },
      air: { id: 'air', label: 'Voadora da Vó', startup: 0.07, active: 0.22, recovery: 0.1, damage: 58, minRange: 0.1, range: 1.7, hitstun: 0.32, blockstun: 0.18, push: 2.4, hitstop: 0.055 },
    },
  },
  carlos: {
    id: 'carlos',
    name: 'CARLOS',
    roleTitle: 'Rei do Combo & Pizza',
    quote: '"Tô firme! Tô forte!"',
    desc: 'Forte e versátil. Alterna entre Gordão (+força) e Modo Fé (+defesa) e encaixa o Combo do Chute.',
    portraitUrl: assetUrl('/assets/portraits/carlos.webp'),
    alternatePortraitUrl: assetUrl('/assets/portraits/carlos-batizado.webp'),
    alternatePortraitLabel: 'MODO FÉ',
    powerLevel: 880,
    accentHex: '#f59e0b',
    auraColor: 0xffb347,
    walkSpeed: 4.3,
    backSpeed: 3.4,
    jumpVel: 12.4,
    gravity: 32.5,
    specialName: 'Gordão / Modo Fé',
    subSpecialName: 'Combo do Chute',
    specialSummary: 'Come bolo ou pizza para ganhar força brutal, ou recebe batismo de luz.',
    subSpecialSummary: 'Onda sagrada de impacto à curta distância.',
    appearance: {
      skin: 0xd99b66,
      shirt: 0x16181f,
      shirtSecondary: 0xf4b400,
      pants: 0x4e7ab5,
      shoes: 0x16181f,
      hair: 0x151518,
      hairStyle: 'pompadour',
      shortsStyle: 'denimShorts',
      shoeStyle: 'sneakers',
      bareLegs: true,
      glasses: 'redShades',
      necklace: 0xf5c542,
      watch: true,
      yellowStripes: true,
      build: 'athletic',
      heightScale: 1.03,
    },
    moves: {
      light: { id: 'light', label: 'Jab Estiloso', startup: 0.06, active: 0.09, recovery: 0.12, damage: 44, minRange: 0.2, range: 1.55, hitstun: 0.26, blockstun: 0.15, push: 2.2, hitstop: 0.045, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Cruzado Firme', startup: 0.1, active: 0.1, recovery: 0.17, damage: 66, minRange: 0.2, range: 1.85, hitstun: 0.32, blockstun: 0.18, push: 2.8, hitstop: 0.06, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Chute Alto', startup: 0.15, active: 0.11, recovery: 0.25, damage: 88, minRange: 0.2, range: 2.2, hitstun: 0.42, blockstun: 0.22, push: 4.1, hitstop: 0.08, lunge: 1.5, heavy: true, chainTo: 'combo' },
      combo: { id: 'combo', label: 'Combo Final do Chute', startup: 0.12, active: 0.12, recovery: 0.32, damage: 112, minRange: 0.2, range: 2.35, hitstun: 0.5, blockstun: 0.26, push: 4.8, hitstop: 0.095, lunge: 2.1, heavy: true, knockdown: true },
      air: { id: 'air', label: 'Chute Aéreo', startup: 0.07, active: 0.22, recovery: 0.1, damage: 60, minRange: 0.1, range: 1.75, hitstun: 0.32, blockstun: 0.18, push: 2.4, hitstop: 0.055 },
    },
  },
  pedro: {
    id: 'pedro',
    name: 'PEDRO',
    roleTitle: 'O Monstrão da Resenha',
    quote: '"Fuma, bebe e vence!"',
    desc: 'Toma uma gelada e se transforma no Monstrão Verde! Já transformado, dispara rajada com aura verde.',
    portraitUrl: assetUrl('/assets/portraits/pedro.webp?v=r3'),
    powerLevel: 950,
    accentHex: '#22c55e',
    auraColor: 0x45ff6b,
    walkSpeed: 4.4,
    backSpeed: 3.5,
    jumpVel: 12.2,
    gravity: 32,
    specialName: 'Monstrão / Aura Verde',
    subSpecialName: 'Fumaça de Cigarro',
    specialSummary: 'Vira Monstrão verde ou dispara a garrafada com aura esmeralda.',
    subSpecialSummary: 'Nuvem densa de fumaça que faz o oponente tossir.',
    appearance: {
      skin: 0xb67044,
      shirt: 0x14151a,
      pants: 0x14151a,
      shoes: 0x121216,
      hair: 0x191213,
      hairStyle: 'longParted',
      skirtStyle: 'miniSlit',
      shoeStyle: 'heels',
      bareArms: true,
      bareLegs: true,
      crossbodyBag: true,
      beard: true,
      necklace: 0xf4c430,
      build: 'muscular',
      heightScale: 1.05,
    },
    moves: {
      light: { id: 'light', label: 'Direto Pesado', startup: 0.07, active: 0.09, recovery: 0.12, damage: 44, minRange: 0.2, range: 1.62, hitstun: 0.26, blockstun: 0.16, push: 2.3, hitstop: 0.05, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Cotovelada', startup: 0.1, active: 0.1, recovery: 0.17, damage: 64, minRange: 0.2, range: 1.86, hitstun: 0.32, blockstun: 0.18, push: 2.9, hitstop: 0.065, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Chutão do Monstrão', startup: 0.15, active: 0.12, recovery: 0.27, damage: 94, minRange: 0.2, range: 2.25, hitstun: 0.44, blockstun: 0.22, push: 4.5, hitstop: 0.085, lunge: 1.6, heavy: true, chainTo: 'combo' },
      // finalização do combo (Leve, Leve, Forte, Forte): rajada de cigarros acesos, estilo hadouken
      combo: { id: 'combo', label: 'Super Cigarro', startup: 0.22, active: 0.5, recovery: 0.34, damage: 0, minRange: 0, range: 0, hitstun: 0, blockstun: 0, push: 0, hitstop: 0, anim: 'light', finisher: 'cigarro' },
      air: { id: 'air', label: 'Joelhada Voadora', startup: 0.07, active: 0.22, recovery: 0.1, damage: 60, minRange: 0.1, range: 1.75, hitstun: 0.32, blockstun: 0.18, push: 2.4, hitstop: 0.06 },
    },
  },
  daniel: {
    id: 'daniel',
    name: 'DANIEL',
    roleTitle: 'Agente Natal Praia',
    quote: '"Partiu praia?"',
    desc: 'Ágil e imprevisível. Ativa o Modo Natal Praia com velocidade máxima e conta com seu Cão protetor!',
    portraitUrl: assetUrl('/assets/portraits/daniel.webp?v=r1'),
    powerLevel: 760,
    accentHex: '#ec4899',
    auraColor: 0xff6fd8,
    walkSpeed: 4.9,
    backSpeed: 3.9,
    jumpVel: 12.8,
    gravity: 32,
    specialName: 'Modo Natal Praia!',
    subSpecialName: 'Dancinha Musical',
    specialSummary: 'Impulso veloz de verão + assistência do Cão fiel.',
    subSpecialSummary: 'Onda rítmica de notas musicais que atinge à distância.',
    appearance: {
      skin: 0xd99b6a,
      shirt: 0xd99b6a,
      pants: 0xff1e8a,
      shoes: 0xff1e8a,
      hair: 0x1b191c,
      hairStyle: 'fade',
      shortsStyle: 'bikini',
      shoeStyle: 'flipFlops',
      bareArms: true,
      bareLegs: true,
      chestTattoo: true,
      armTattoo: true,
      bikiniStraps: 0xff1e8a,
      bikiniTriangles: true,
      beadedNecklace: true,
      build: 'lean',
      heightScale: 1.0,
    },
    moves: {
      light: { id: 'light', label: 'Soco Praia', startup: 0.055, active: 0.085, recovery: 0.11, damage: 40, minRange: 0.2, range: 1.55, hitstun: 0.25, blockstun: 0.15, push: 2.2, hitstop: 0.045, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Giro Tropical', startup: 0.09, active: 0.09, recovery: 0.16, damage: 60, minRange: 0.2, range: 1.85, hitstun: 0.31, blockstun: 0.18, push: 2.8, hitstop: 0.06, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Chute Calçadão', startup: 0.13, active: 0.11, recovery: 0.25, damage: 88, minRange: 0.2, range: 2.2, hitstun: 0.42, blockstun: 0.22, push: 4.2, hitstop: 0.08, lunge: 1.8, heavy: true, chainTo: 'combo' },
      // finalização do combo (Leve, Leve, Forte, Forte): rebola, a bunda cresce gigante e dá a bundada
      combo: { id: 'combo', label: 'Super Bundada', startup: 0.6, active: 0.16, recovery: 0.4, damage: 96, minRange: 0, range: 2.6, hitstun: 0.5, blockstun: 0.28, push: 6.2, hitstop: 0.16, heavy: true, knockdown: true, anim: 'bundada', finisher: 'bundada' },
      air: { id: 'air', label: 'Salto Acrobático', startup: 0.065, active: 0.22, recovery: 0.1, damage: 56, minRange: 0.1, range: 1.7, hitstun: 0.32, blockstun: 0.18, push: 2.3, hitstop: 0.055 },
    },
  },
  franciely: {
    id: 'franciely',
    name: 'FRANCIELY',
    roleTitle: 'Força & Cuidado',
    quote: '"Cuidar também é lutar!"',
    desc: 'Fica irritada e com fome sem motivo para ganhar dano extremo, ou dispara um Jato de Leite certeiro.',
    portraitUrl: assetUrl('/assets/portraits/franciely.webp'),
    powerLevel: 930,
    accentHex: '#3b82f6',
    auraColor: 0xff4646,
    walkSpeed: 4.4,
    backSpeed: 3.5,
    jumpVel: 12.2,
    gravity: 32,
    specialName: 'Irritada + Fome',
    subSpecialName: 'Jato de Leite',
    specialSummary: 'Aura rubra de fúria materna com +35% de ataque.',
    subSpecialSummary: 'Projétil rápido que empurra e trava o adversário.',
    appearance: {
      skin: 0xc9824e,
      shirt: 0x1d5fc4,
      pants: 0x353b48,
      shoes: 0xf8fafc,
      hair: 0x1c1417,
      hairStyle: 'curlyPuff',
      croppedMidriff: true,
      shoeStyle: 'sneakers',
      glasses: 'rect',
      earrings: 'stud',
      build: 'curvy',
      heightScale: 0.98,
    },
    moves: {
      light: { id: 'light', label: 'Palma Ágil', startup: 0.06, active: 0.09, recovery: 0.12, damage: 42, minRange: 0.2, range: 1.55, hitstun: 0.26, blockstun: 0.16, push: 2.2, hitstop: 0.045, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Gancho Firme', startup: 0.09, active: 0.1, recovery: 0.17, damage: 62, minRange: 0.2, range: 1.82, hitstun: 0.32, blockstun: 0.18, push: 2.8, hitstop: 0.06, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Chute da Fran', startup: 0.14, active: 0.11, recovery: 0.26, damage: 90, minRange: 0.2, range: 2.18, hitstun: 0.42, blockstun: 0.22, push: 4.3, hitstop: 0.08, lunge: 1.6, heavy: true },
      air: { id: 'air', label: 'Voadora Rápida', startup: 0.07, active: 0.22, recovery: 0.1, damage: 56, minRange: 0.1, range: 1.7, hitstun: 0.32, blockstun: 0.18, push: 2.3, hitstop: 0.055 },
    },
  },
  gabi: {
    id: 'gabi',
    name: 'GABI',
    roleTitle: 'Estrela do Super L',
    quote: '"Faz o L, ama o Lula!"',
    desc: 'Dispara um Super L gigante com chuva de brigadeiros! Com meia barra, encanta com Canto Musical.',
    portraitUrl: assetUrl('/assets/portraits/gabi.webp?v=r3'),
    powerLevel: 840,
    accentHex: '#ef4444',
    auraColor: 0xff3b3b,
    walkSpeed: 4.6,
    backSpeed: 3.6,
    jumpVel: 12.4,
    gravity: 32,
    specialName: 'Super L + Brigadeiros',
    subSpecialName: 'Canto Musical',
    specialSummary: 'Dispara um L gigante e faz chover brigadeiros de chocolate!',
    subSpecialSummary: 'Notas musicais luminosas varrem o adversário.',
    appearance: {
      skin: 0xd18a52,
      shirt: 0x17171c,
      pants: 0x6b9ac4,
      shoes: 0x16161a,
      hair: 0x171014,
      hairStyle: 'longWavy',
      jeansStyle: 'ripped',
      shoeStyle: 'sneakers',
      croppedMidriff: true,
      bareArms: true,
      mustache: 'thick',
      earrings: 'stud',
      build: 'curvy',
      heightScale: 0.99,
    },
    moves: {
      light: { id: 'light', label: 'Golpe do L', startup: 0.06, active: 0.09, recovery: 0.12, damage: 42, minRange: 0.2, range: 1.56, hitstun: 0.26, blockstun: 0.15, push: 2.2, hitstop: 0.045, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Giro de Cabelo', startup: 0.09, active: 0.1, recovery: 0.17, damage: 62, minRange: 0.2, range: 1.84, hitstun: 0.32, blockstun: 0.18, push: 2.8, hitstop: 0.06, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Chute Estrela', startup: 0.14, active: 0.11, recovery: 0.26, damage: 90, minRange: 0.2, range: 2.2, hitstun: 0.42, blockstun: 0.22, push: 4.3, hitstop: 0.08, lunge: 1.6, heavy: true },
      air: { id: 'air', label: 'Chute Aéreo', startup: 0.07, active: 0.22, recovery: 0.1, damage: 56, minRange: 0.1, range: 1.72, hitstun: 0.32, blockstun: 0.18, push: 2.3, hitstop: 0.055 },
    },
  },
  paula: {
    id: 'paula',
    name: 'PAULA',
    roleTitle: 'Dona da Espátula',
    quote: '"Aqui em casa quem manda sou eu!"',
    desc: 'Vestido magenta e espátula de aço na mão. Dispara avalanche de Super Almoço ou desperta a Fúria do Bar Simone.',
    portraitUrl: assetUrl('/assets/portraits/paula.webp'),
    powerLevel: 890,
    accentHex: '#d946ef',
    auraColor: 0xff4ca0,
    walkSpeed: 4.35,
    backSpeed: 3.4,
    jumpVel: 12.2,
    gravity: 32,
    specialName: 'Super Almoço',
    subSpecialName: 'Fúria Bar Simone',
    specialSummary: 'Avalanche de pratos e comida voando na direção do rival!',
    subSpecialSummary: 'Desperta a Fúria do Bar Simone com +38% de poder.',
    appearance: {
      skin: 0xdca06f,
      shirt: 0xc01d83,
      pants: 0xa81670,
      shoes: 0x6b3e26,
      hair: 0x3b231d,
      hairStyle: 'ponytail',
      skirtStyle: 'midiFlare',
      shoeStyle: 'sandals',
      bareLegs: true,
      earrings: 'drop',
      spatula: true,
      build: 'curvy',
      heightScale: 1.0,
    },
    moves: {
      light: { id: 'light', label: 'Tapinha de Espátula', startup: 0.06, active: 0.09, recovery: 0.12, damage: 42, minRange: 0.2, range: 1.62, hitstun: 0.26, blockstun: 0.15, push: 2.3, hitstop: 0.045, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Varredura de Espátula', startup: 0.1, active: 0.1, recovery: 0.18, damage: 64, minRange: 0.2, range: 1.95, hitstun: 0.34, blockstun: 0.18, push: 3.0, hitstop: 0.065, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Espatulada Suprema', startup: 0.15, active: 0.11, recovery: 0.27, damage: 94, minRange: 0.2, range: 2.25, hitstun: 0.43, blockstun: 0.22, push: 4.4, hitstop: 0.085, lunge: 1.5, heavy: true },
      air: { id: 'air', label: 'Espátula Aérea', startup: 0.07, active: 0.22, recovery: 0.1, damage: 58, minRange: 0.1, range: 1.75, hitstun: 0.32, blockstun: 0.18, push: 2.3, hitstop: 0.055 },
    },
  },
  tainara: {
    id: 'tainara',
    name: 'TAINARA',
    roleTitle: 'Guardiã do Arroz',
    quote: '"Com arroz eu fico invencível!"',
    desc: 'Ativa o Poder do Arroz dourado para elevar força e velocidade, ou chama Cuidado em Dobro com as crianças.',
    portraitUrl: assetUrl('/assets/portraits/tainara.webp'),
    powerLevel: 870,
    accentHex: '#38bdf8',
    auraColor: 0xffe488,
    walkSpeed: 4.55,
    backSpeed: 3.55,
    jumpVel: 12.3,
    gravity: 32,
    specialName: 'Poder do Arroz',
    subSpecialName: 'Cuidado em Dobro',
    specialSummary: 'Aura dourada de arroz energizado (+32% ataque e velocidade).',
    subSpecialSummary: 'Pequenos aliados correm pela arena em ataque coletivo!',
    appearance: {
      skin: 0xd08956,
      shirt: 0x5ab1f2,
      sheerSleeves: 0x99d2ff,
      pants: 0x4ba0e3,
      shoes: 0x62b8f5,
      hair: 0x141013,
      hairStyle: 'longStraight',
      skirtStyle: 'midiFlare',
      shoeStyle: 'heels',
      bareLegs: true,
      earrings: 'hoop',
      plumLips: true,
      build: 'curvy',
      heightScale: 1.0,
    },
    moves: {
      light: { id: 'light', label: 'Golpe Elegante', startup: 0.06, active: 0.09, recovery: 0.12, damage: 41, minRange: 0.2, range: 1.58, hitstun: 0.26, blockstun: 0.15, push: 2.2, hitstop: 0.045, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Rasteira Rápida', startup: 0.1, active: 0.1, recovery: 0.18, damage: 62, minRange: 0.2, range: 1.9, hitstun: 0.33, blockstun: 0.18, push: 2.9, hitstop: 0.065, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Chute Dourado', startup: 0.14, active: 0.11, recovery: 0.26, damage: 92, minRange: 0.2, range: 2.22, hitstun: 0.43, blockstun: 0.22, push: 4.3, hitstop: 0.085, lunge: 1.5, heavy: true },
      air: { id: 'air', label: 'Chute em Voo', startup: 0.07, active: 0.22, recovery: 0.1, damage: 58, minRange: 0.1, range: 1.75, hitstun: 0.32, blockstun: 0.18, push: 2.3, hitstop: 0.055 },
    },
  },
  mateus: {
    id: 'mateus',
    name: 'MATEUS',
    roleTitle: 'Bebê do Andador',
    quote: '"Gugu... DADÁ!"',
    desc: 'Filho de Carlos e Franciely, neto de Pedro e Paula, bisneto da Vó Juraci e do Dadá, sobrinho de Davi e Gabi. Tem 4 meses e meio, luta de andador e chora tão alto que derruba qualquer um.',
    portraitUrl: assetUrl('/assets/portraits/mateus.webp?v=r1'),
    powerLevel: 770,
    accentHex: '#7dd3fc',
    auraColor: 0xbae6fd,
    walkSpeed: 4.4,
    backSpeed: 3.6,
    jumpVel: 11.8,
    gravity: 32,
    specialName: 'Choro Sônico',
    subSpecialName: 'Fralda Nuclear',
    specialSummary: 'Enche o pulmão e solta um choro tão alto que a onda sonora derruba quem estiver na frente.',
    subSpecialSummary: 'Uma nuvem verde sai da fralda e vai flutuando devagar pela arena. Ninguém aguenta.',
    appearance: {
      skin: 0xb98563, shirt: 0xbfdbfe, pants: 0xbfdbfe, shoes: 0xb98563, hair: 0x3b2a20,
      hairStyle: 'fade', build: 'lean', heightScale: 0.55,
    },
    moves: {
      light: { id: 'light', label: 'Tapinha de Bebê', startup: 0.06, active: 0.08, recovery: 0.12, damage: 37, minRange: 0.1, range: 1.45, hitstun: 0.25, blockstun: 0.14, push: 2.0, hitstop: 0.04, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Chutinho do Andador', startup: 0.09, active: 0.1, recovery: 0.17, damage: 58, minRange: 0.1, range: 1.7, hitstun: 0.3, blockstun: 0.17, push: 2.6, hitstop: 0.055, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Andador Desgovernado', startup: 0.15, active: 0.13, recovery: 0.26, damage: 92, minRange: 0.1, range: 1.95, hitstun: 0.42, blockstun: 0.22, push: 4.6, hitstop: 0.08, lunge: 2.0, heavy: true },
      air: { id: 'air', label: 'Voadora de Andador', startup: 0.08, active: 0.22, recovery: 0.11, damage: 55, minRange: 0.1, range: 1.7, hitstun: 0.31, blockstun: 0.17, push: 2.4, hitstop: 0.055 },
    },
  },
  alana: {
    id: 'alana',
    name: 'ALANA',
    roleTitle: 'Prima Pestinha',
    quote: '"Não quero ir embora!"',
    desc: 'Filha de Daniel e Tainara, a prima de 2 anos. Pequenininha, rápida e dona da birra mais poderosa da família — e da lancheira cor-de-rosa.',
    portraitUrl: assetUrl('/assets/portraits/alana.webp?v=r1'),
    powerLevel: 780,
    accentHex: '#f472b6',
    auraColor: 0xf9a8d4,
    walkSpeed: 5.1,
    backSpeed: 4.2,
    jumpVel: 12.2,
    gravity: 31,
    specialName: 'Lancheira Voadora',
    subSpecialName: 'Birra Turbo',
    specialSummary: 'Arremessa a lancheira cor-de-rosa com as duas mãos e derruba quem estiver na frente.',
    subSpecialSummary: 'Se joga no chão girando e solta uma onda de choro que rola pela arena.',
    appearance: {
      skin: 0xc9956b, shirt: 0x1e2a4a, pants: 0x1e2a4a, shoes: 0xf5f5f5, hair: 0x2a1d17,
      hairStyle: 'ponytail', shoeStyle: 'sneakers', build: 'lean', heightScale: 0.6,
    },
    moves: {
      light: { id: 'light', label: 'Tapinha', startup: 0.05, active: 0.08, recovery: 0.11, damage: 36, minRange: 0.1, range: 1.25, hitstun: 0.25, blockstun: 0.14, push: 1.9, hitstop: 0.04, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Pisão de Pantufa', startup: 0.08, active: 0.1, recovery: 0.16, damage: 56, minRange: 0.1, range: 1.45, hitstun: 0.3, blockstun: 0.17, push: 2.5, hitstop: 0.055, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Cabeçada de Birra', startup: 0.13, active: 0.12, recovery: 0.24, damage: 84, minRange: 0.1, range: 1.75, hitstun: 0.4, blockstun: 0.21, push: 4.0, hitstop: 0.075, lunge: 1.7, heavy: true },
      air: { id: 'air', label: 'Barrigada Voadora', startup: 0.07, active: 0.22, recovery: 0.1, damage: 52, minRange: 0.1, range: 1.55, hitstun: 0.3, blockstun: 0.17, push: 2.2, hitstop: 0.05 },
    },
  },
  dada: {
    id: 'dada',
    name: 'DADÁ',
    roleTitle: 'Servo de Deus',
    quote: '"Já vou, Juraci!"',
    desc: 'Esposo da Vó Juraci, pai do Pedro, sogro da Paula, avô de Franciely, Gabi e Davi e bisavô do Mateus. Batizado na CCB, homem de oração e de culto. Escuta muito grito da Juraci — e faz tudo o que ela pede, de rodo e balde na mão.',
    portraitUrl: assetUrl('/assets/portraits/dada.webp?v=r1'),
    powerLevel: 820,
    accentHex: '#60a5fa',
    auraColor: 0x93c5fd,
    walkSpeed: 3.7,
    backSpeed: 3.1,
    jumpVel: 11.2,
    gravity: 30,
    specialName: 'Já Vou, Juraci!',
    subSpecialName: 'Cuidado que o Chão tá Molhado',
    specialSummary: 'Ouve o chamado da Juraci e sai correndo com rodo e balde, atropelando quem estiver no caminho.',
    subSpecialSummary: 'Vira o balde: a água corre rente ao chão e quem pisar escorrega.',
    appearance: {
      skin: 0x7a4b31, shirt: 0x3f3f46, pants: 0x3f3f46, shoes: 0x111111, hair: 0x9ca3af,
      hairStyle: 'fade', build: 'lean', heightScale: 1.0,
    },
    moves: {
      light: { id: 'light', label: 'Cutucada de Rodo', startup: 0.08, active: 0.09, recovery: 0.15, damage: 44, minRange: 0.1, range: 1.95, hitstun: 0.27, blockstun: 0.15, push: 2.2, hitstop: 0.045, chainTo: 'medium' },
      medium: { id: 'medium', label: 'Baldada', startup: 0.12, active: 0.11, recovery: 0.2, damage: 68, minRange: 0.1, range: 1.75, hitstun: 0.33, blockstun: 0.19, push: 3.0, hitstop: 0.06, chainTo: 'heavy' },
      heavy: { id: 'heavy', label: 'Rodo Giratório', startup: 0.18, active: 0.14, recovery: 0.3, damage: 102, minRange: 0.1, range: 2.3, hitstun: 0.45, blockstun: 0.24, push: 4.8, hitstop: 0.09, lunge: 0.9, heavy: true },
      air: { id: 'air', label: 'Voadora do "Já Vou!"', startup: 0.09, active: 0.22, recovery: 0.12, damage: 62, minRange: 0.1, range: 1.8, hitstun: 0.33, blockstun: 0.18, push: 2.6, hitstop: 0.06 },
    },
  },
};

// identidade de combate de cada um (ponto forte + ponto fraco) — ver data/balance.ts
applyStyleTuning(FIGHTERS as unknown as Parameters<typeof applyStyleTuning>[0]);

export const FIGHTER_LIST: FighterSpec[] = [
  FIGHTERS.juraci,
  FIGHTERS.carlos,
  FIGHTERS.pedro,
  FIGHTERS.daniel,
  FIGHTERS.franciely,
  FIGHTERS.gabi,
  FIGHTERS.paula,
  FIGHTERS.tainara,
  FIGHTERS.davi,
  FIGHTERS.vinicius,
  FIGHTERS.dada,
];

/** Lutadores secretos: liberados ao terminar o Modo História (conquista "historia"). */
export const SECRET_FIGHTER_LIST: FighterSpec[] = [FIGHTERS.alana, FIGHTERS.mateus];
export const SECRET_FIGHTER_IDS: FighterId[] = SECRET_FIGHTER_LIST.map((f) => f.id);
export const isSecretFighter = (id: FighterId) => SECRET_FIGHTER_IDS.includes(id);

export interface DialogueExchange {
  speaker: 'p1' | 'p2';
  text: string;
}

export const INTRO_MATCHUPS: Record<string, DialogueExchange[][]> = {
  'dada>juraci': [[
    { speaker: 'p2', text: 'DADÁÁÁ! Larga esse rodo e vem lutar direito!' },
    { speaker: 'p1', text: 'Já vou, Juraci... já vou!' },
  ]],
  'juraci>dada': [[
    { speaker: 'p1', text: 'Vai ficar parado aí, Dadá?! Anda logo!' },
    { speaker: 'p2', text: 'Sim, senhora. Com todo respeito... e com o rodo.' },
  ]],
  'dada>pedro': [[
    { speaker: 'p1', text: 'Meu filho, vamos no culto domingo?' },
    { speaker: 'p2', text: 'Pai, primeiro a luta! Depois eu penso.' },
  ]],
  'dada>paula': [[
    { speaker: 'p1', text: 'A paz de Deus, minha nora!' },
    { speaker: 'p2', text: 'Amém, sogro! Mas hoje eu não vou pegar leve.' },
  ]],
  'dada>davi': [[
    { speaker: 'p1', text: 'Larga o videogame, meu neto, e vem pro culto!' },
    { speaker: 'p2', text: 'Vô, depois dessa partida eu vou!' },
  ]],
  'dada>mateus': [[
    { speaker: 'p2', text: 'Gugu... DADÁ!' },
    { speaker: 'p1', text: 'Ó Glória! O bisneto falou meu nome!' },
  ]],
  'alana>daniel': [[
    { speaker: 'p1', text: 'Papai! Lancheira!' },
    { speaker: 'p2', text: 'Filha, pega leve com o papai, tá?' },
  ]],
  'alana>tainara': [[
    { speaker: 'p1', text: 'Mamãe! Não quero ir embora!' },
    { speaker: 'p2', text: 'Alana, a gente nem chegou ainda!' },
  ]],
  'mateus>carlos': [[
    { speaker: 'p1', text: 'Gugu... DADÁ!' },
    { speaker: 'p2', text: 'Filhão, o papai vai pegar leve... eu acho.' },
  ]],
  'mateus>franciely': [[
    { speaker: 'p1', text: 'Uééé!' },
    { speaker: 'p2', text: 'Mamãe já vai, meu amor! Só depois da luta.' },
  ]],
  'mateus>alana': [[
    { speaker: 'p1', text: 'Gá!' },
    { speaker: 'p2', text: 'Priminho, a lancheira é MINHA!' },
  ]],
  'mateus>juraci': [[
    { speaker: 'p1', text: 'Hihihi!' },
    { speaker: 'p2', text: 'Ai, o bisneto da bisa! Vem cá que a bisa não bate em neném... muito.' },
  ]],
  'vinicius>gabi': [[
    { speaker: 'p1', text: 'Amorziiinho, vou pegar leve, tá?' },
    { speaker: 'p2', text: 'Ownnn, mozão... pega não!' },
  ]],
  'gabi>vinicius': [[
    { speaker: 'p1', text: 'Mozinhooo, não chora depois, tá bom?' },
    { speaker: 'p2', text: 'Nunca, princesa... eu acho.' },
  ]],
  'vinicius>pedro': [[
    { speaker: 'p1', text: 'Sogrão, depois da luta faço um corte de graça.' },
    { speaker: 'p2', text: 'Primeiro me vence, genro!' },
  ]],
  'vinicius>paula': [[
    { speaker: 'p1', text: 'Sogrinha, com todo respeito...' },
    { speaker: 'p2', text: 'Respeito é me deixar ganhar, Vinicius!' },
  ]],
  'vinicius>davi': [[
    { speaker: 'p1', text: 'Cunhadinho, quer um degradê?' },
    { speaker: 'p2', text: 'Só se for no videogame.' },
  ]],
  'vinicius>franciely': [[
    { speaker: 'p1', text: 'Cunhada, prometo não bagunçar seu cabelo.' },
    { speaker: 'p2', text: 'Encosta no meu cabelo pra você ver!' },
  ]],
  'davi>pedro': [[
    { speaker: 'p1', text: 'Vamos jogar videogame.' },
    { speaker: 'p2', text: 'Primeiro mostra pro pai o que você aprendeu!' },
    { speaker: 'p1', text: 'Pode deixar, pai!' },
  ]],
  'davi>paula': [[
    { speaker: 'p2', text: 'Davi, nada de preguiça agora, filho!' },
    { speaker: 'p1', text: 'Tá bom, mãe! Depois tem videogame?' },
  ]],
  'davi>franciely': [[
    { speaker: 'p2', text: 'Davi, sua irmã não vai perder tão fácil!' },
    { speaker: 'p1', text: 'Vamos jogar videogame.' },
  ]],
  'davi>gabi': [[
    { speaker: 'p1', text: 'Gabi, irmã, hoje eu ganho!' },
    { speaker: 'p2', text: 'Quero ver, irmão! Depois tem videogame.' },
  ]],
  'davi>juraci': [[
    { speaker: 'p2', text: 'Meu netinho, depois da luta tem bolo!' },
    { speaker: 'p1', text: 'Combinado, vó! E depois videogame!' },
  ]],
  'juraci>carlos': [
    [
      { speaker: 'p1', text: 'Carlos! Saiu da dieta de novo?' },
      { speaker: 'p2', text: 'Vó, é só um pedacinho de bolo...' },
      { speaker: 'p1', text: 'Então vai ter que merecer!' },
    ],
    [
      { speaker: 'p1', text: 'Quem mexeu no meu bolo de cenoura?' },
      { speaker: 'p2', text: 'Eu não fui... foi o Pedro!' },
      { speaker: 'p1', text: 'Tá com cobertura no bigode, menino!' },
    ],
  ],
  'carlos>juraci': [
    [
      { speaker: 'p1', text: 'Vó, cadê aquele bolo de cenoura?' },
      { speaker: 'p2', text: 'Só depois de lavar a louça!' },
      { speaker: 'p1', text: 'Então vamos resolver na luta!' },
    ],
  ],
  'juraci>pedro': [
    [
      { speaker: 'p1', text: 'Pedro, apaga esse cigarro na minha padaria!' },
      { speaker: 'p2', text: 'Só mais uma tragada, mãe...' },
      { speaker: 'p1', text: 'Vai é levar bolada!' },
    ],
  ],
  'pedro>juraci': [
    [
      { speaker: 'p1', text: 'Mãe, a senhora viu minha gelada?' },
      { speaker: 'p2', text: 'Joguei fora, Pedro!' },
      { speaker: 'p1', text: 'Aí a senhora pegou pesado!' },
    ],
  ],
  'carlos>pedro': [
    [
      { speaker: 'p1', text: 'Sogrão, de novo indo pro Bar da Simone?' },
      { speaker: 'p2', text: 'Depois que eu te derrubar, genro!' },
    ],
  ],
  'pedro>carlos': [
    [
      { speaker: 'p1', text: 'Genro, me paga uma gelada?' },
      { speaker: 'p2', text: 'Só se ganhar de mim, sogrão!' },
    ],
  ],
  'juraci>daniel': [
    [
      { speaker: 'p1', text: 'Daniel, vai lutar de biquíni?' },
      { speaker: 'p2', text: 'Partiu praia, vó!' },
      { speaker: 'p1', text: 'Partiu é levar bolo, marido da Tainara!' },
    ],
  ],
  'daniel>pedro': [
    [
      { speaker: 'p1', text: 'Tio Pedro, depois a gente vai pro bar?' },
      { speaker: 'p2', text: 'Se a minha sobrinha deixar...' },
    ],
  ],
  'franciely>carlos': [
    [
      { speaker: 'p1', text: 'CARLOS!' },
      { speaker: 'p2', text: 'Eu não fiz nada, amor!' },
      { speaker: 'p1', text: 'Ainda! Mas vai fazer!' },
    ],
  ],
  'carlos>franciely': [
    [
      { speaker: 'p1', text: 'Amor, calma, vamos conversar...' },
      { speaker: 'p2', text: 'Conversar? Tô com FOME!' },
    ],
  ],
  'gabi>juraci': [
    [
      { speaker: 'p1', text: 'Vó, trouxe brigadeiro pra senhora!' },
      { speaker: 'p2', text: 'Ai, que menina boa!' },
      { speaker: 'p1', text: 'Mas antes... vamos lutar!' },
    ],
  ],
  'paula>pedro': [
    [
      { speaker: 'p1', text: 'Pedro, eu esperei no Bar da Simone!' },
      { speaker: 'p2', text: 'Calma, Paula, guarda essa espátula!' },
    ],
  ],
  'pedro>paula': [
    [
      { speaker: 'p1', text: 'Paula, só uma luta rapidinha e eu volto pro almoço!' },
      { speaker: 'p2', text: 'Rapidinha igual a sua passada no bar, né, Pedro?' },
    ],
  ],
  'daniel>tainara': [
    [
      { speaker: 'p1', text: 'Vida, ganha de mim rapidinho que a maré tá boa!' },
      { speaker: 'p2', text: 'Daniel, primeiro você ganha de mim. Depois a gente fala de praia.' },
    ],
  ],
  'tainara>daniel': [
    [
      { speaker: 'p1', text: 'Daniel, vai trabalhar ou vai pra praia?' },
      { speaker: 'p2', text: 'Partiu praia, amor! Já volto!' },
    ],
  ],
};

export function pickIntroDialogue(p1: FighterId, p2: FighterId, rand: () => number = Math.random): DialogueExchange[] {
  const key = `${p1}>${p2}`;
  const pool = INTRO_MATCHUPS[key];
  if (pool && pool.length) {
    return pool[Math.floor(rand() * pool.length)];
  }
  const reverse = INTRO_MATCHUPS[`${p2}>${p1}`];
  if ((p1 === 'davi' || p2 === 'davi') && reverse?.length) {
    return reverse[Math.floor(rand() * reverse.length)].map((line) => ({
      ...line, speaker: line.speaker === 'p1' ? 'p2' : 'p1',
    }));
  }
  if (p1 === p2) {
    return [
      { speaker: 'p1', text: 'Ué! Tá copiando meu estilo?' },
      { speaker: 'p2', text: 'Fica muito melhor em mim!' },
    ];
  }
  const n1 = FIGHTERS[p1].name;
  const n2 = FIGHTERS[p2].name;
  const generics: DialogueExchange[][] = [
    [
      { speaker: 'p1', text: `Família é tudo, ${n2}...` },
      { speaker: 'p2', text: '...mas hoje a vitória é minha!' },
    ],
    [
      { speaker: 'p2', text: `Vai encarar, ${n1}?` },
      { speaker: 'p1', text: 'Nasci para isso! Pode vir!' },
    ],
    [
      { speaker: 'p1', text: 'Depois da luta tem bolo da vó!' },
      { speaker: 'p2', text: 'Então vamos resolver logo!' },
    ],
  ];
  return generics[Math.floor(rand() * generics.length)];
}

const gagMove = (label: string, finisher: GagId, anim: string, startup: number, active: number, recovery: number): MoveSpec => ({
  id: 'combo', label, startup, active, recovery, damage: 0, minRange: 0, range: 0, hitstun: 0, blockstun: 0, push: 0, hitstop: 0, anim, finisher,
});

/** Golpe cômico de cada um (Trás + Leve, fora de combo). Daniel e Pedro reaproveitam a finalização do combo. */
export const GAG_MOVES: Record<FighterId, MoveSpec> = {
  daniel: FIGHTERS.daniel.moves.combo!,
  pedro: FIGHTERS.pedro.moves.combo!,
  juraci: gagMove('Chinelada Bumerangue', 'chinelo', 'medium', 0.3, 0.3, 0.4),
  carlos: gagMove('Pizza na Cara', 'pizza', 'light', 0.28, 0.3, 0.4),
  franciely: gagMove('Vou Contar Até Três', 'conta3', 'light', 0.3, 1.25, 0.3),
  gabi: gagMove('Flash da Selfie', 'selfie', 'win', 0.55, 0.12, 0.45),
  paula: gagMove('Panelada do Céu', 'panela', 'win', 0.35, 0.45, 0.35),
  tainara: gagMove('Arroz Queimado', 'arroz', 'light', 0.26, 0.3, 0.4),
  davi: gagMove('Deu Lag!', 'controle', 'light', 0.26, 0.3, 0.42),
  vinicius: gagMove('Voz Fininha', 'fininha', 'talk', 0.45, 0.15, 0.45),
  alana: gagMove('Não Quero Ir Embora!', 'embora', 'knockdown', 0.3, 0.5, 0.4),
  mateus: gagMove('Chupeta Voadora', 'chupeta', 'light', 0.24, 0.3, 0.4),
  dada: gagMove('Sim, Senhora!', 'simsenhora', 'hurt', 0.25, 0.4, 0.45),
};
for (const id of Object.keys(GAG_MOVES) as FighterId[]) FIGHTERS[id].moves.gag = GAG_MOVES[id];

export const FIGHTER_BARKS: Record<
  FighterId,
  { special: string[]; subSpecial: string[]; win: string[]; hit?: string[] }
> = {
  dada: {
    special: ['JÁ VOU, JURACI!', 'Já vou, já vou!'],
    subSpecial: ['Cuidado, que o chão tá molhado!', 'Ó o chão, irmão!'],
    win: ['Glória a Deus!', 'Agora deixa eu terminar o chão.'],
  },
  mateus: {
    special: ['WAAAAAH!', 'BUÁÁÁÁ!'],
    subSpecial: ['Ops... fralda!', 'Gugu... prrr!'],
    win: ['Gugu-dadá!', 'Hihihi!'],
  },
  alana: {
    special: ['Toma lancheira!', 'É minha!'],
    subSpecial: ['BUÁÁÁ!', 'Não quero!'],
    win: ['Ganhei! Ganhei!', 'De novo! De novo!'],
  },
  vinicius: {
    special: ['Degradê na régua!', 'Senta que o corte é por minha conta!'],
    subSpecial: ['Promoção relâmpago!', 'Olha o carrinho, sai da frente!'],
    win: ['Próximo!', 'Corte feito, pode pagar no caixa!'],
  },
  davi: {
    special: ['Já tô com outra.'],
    subSpecial: ['Agora tô c preguiça.'],
    win: ['Vamos jogar videogame.', 'Já tô com outra.'],
  },
  juraci: {
    special: ['BOLO DE CENOURA!', 'Toma bolo quentinho!', 'Saiu do forno agora!'],
    subSpecial: ['DADÁÁÁ! Vem lavar essa louça!', 'Cuidado que o chão tá molhado!'],
    win: ['Quem manda nesta cozinha sou eu!', 'Agora vai lavar a louça!'],
  },
  carlos: {
    special: ['GORDÃÃÃO! Hmmm, delícia!', 'Batizado e abençoado! ALELUIA!'],
    subSpecial: ['COMBO DO CHUTE!', 'Tá vendo? Treinei no quintal!'],
    win: ['Família é tudo... mas a vitória é minha!', 'Depois dessa, mereço uma pizza!'],
  },
  pedro: {
    special: ['MONSTRÃÃÃO! A gelada dá força!', 'Garrafada com aura verde!'],
    subSpecial: ['Quer uma tragada?', 'Toma fumaça!'],
    win: ['Fuma, bebe e vence!', 'Ninguém segura o Monstrão!'],
  },
  daniel: {
    special: ['PARTIU PRAIA!', 'Modo Natal Praia ativado!'],
    subSpecial: ['Sente o ritmo do verão!', 'Olha o passinho!'],
    win: ['Agora sim, partiu praia!', 'Valeu, amigão!'],
  },
  franciely: {
    special: ['Tô IRRITADA e com FOME!', 'CARLOS! Cadê minha comida?!'],
    subSpecial: ['Jato de leite!', 'Cuidar também é lutar!'],
    win: ['Cuidar também é lutar!', 'Agora sim deu uma acalmada!'],
  },
  gabi: {
    special: ['FAZ O L! Chuva de brigadeiros!', 'Segura essa, família!'],
    subSpecial: ['Solta a voz!', 'Notas do coração!'],
    win: ['Amor e luta sempre vencem!', 'Quer um brigadeiro?'],
  },
  paula: {
    special: ['SUPER ALMOÇO NA MESA!', 'Come tudo sem reclamar!'],
    subSpecial: ['FÚRIA DO BAR SIMONE!', 'Aqui quem manda sou eu!'],
    win: ['Aqui em casa quem manda sou eu!', 'Respeita a espátula!'],
  },
  tainara: {
    special: ['PODER DO ARROZ!', 'Energia dourada no máximo!'],
    subSpecial: ['CUIDADO EM DOBRO! Vai criançada!', 'Ataque da família!'],
    win: ['Com arroz eu fico invencível!', 'Vitória garantida!'],
  },
};
