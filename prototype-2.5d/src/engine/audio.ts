import { StageId } from '../data/stages';
import { VOICE_TEXT } from '../data/voiceText';
import { SPOUSE, COUPLE_TRIGGERS, coupleKeys, couplePathFor } from '../data/couples';
import { FUN_TEXT } from '../data/funLines';
import { assetUrl } from '../assetUrl';
import { IGREJA_LINES, igKey, igrejaPath, type IgrejaKey } from '../data/igreja';
import { BROKEN_VOICES } from '../data/brokenVoices';

/** O arquivo de voz está quebrado (só um estalo e o resto mudo)? Ver tools/audit_voices.py. */
export function isBrokenVoice(url: string): boolean {
  const path = url.split('?')[0];
  const i = path.indexOf('/assets/');
  return i >= 0 && BROKEN_VOICES.has(path.slice(i));
}

export type MusicTrackId = 'theme' | 'ff2' | 'ff3' | 'padaria' | 'quintal' | 'festa' | 'praia';

export type AnnouncerKey =
  | 'round_1'
  | 'round_2'
  | 'round_3'
  | 'final_round'
  | 'fight'
  | 'combo'
  | 'time'
  | 'you_win'
  | 'you_lose'
  | 'tie'
  | 'ko'
  | 'perfect'
  | 'versus'
  | 'couple_fight'
  | 'familiality'
  | `name_${string}`;

export const STAGE_MUSIC: Record<StageId, MusicTrackId> = {
  padaria: 'padaria',
  quintal: 'quintal',
  festa: 'festa',
  bar: 'ff2',
  praia: 'praia',
};

const TRACK_PATHS: Record<MusicTrackId, string> = {
  theme: assetUrl('/assets/music/bolo-da-juraci'),
  ff2: assetUrl('/assets/music/family-fighter-2'),
  ff3: assetUrl('/assets/music/family-fighter-3'),
  // trilhas próprias dos cenários (ElevenLabs Music, instrumentais em loop)
  padaria: assetUrl('/assets/music/estagio-padaria'),
  quintal: assetUrl('/assets/music/estagio-quintal'),
  festa: assetUrl('/assets/music/estagio-festa'),
  praia: assetUrl('/assets/music/estagio-praia'),
};

/** Narrador em inglês (ElevenLabs, voz de locutor de arena). */
const ANNOUNCER_KEYS: AnnouncerKey[] = [
  'round_1', 'round_2', 'round_3', 'final_round', 'fight', 'combo', 'time', 'you_win', 'you_lose', 'tie',
  'ko', 'perfect', 'versus', 'couple_fight', 'familiality',
  ...['juraci', 'carlos', 'pedro', 'paula', 'franciely', 'gabi', 'davi', 'tainara', 'daniel', 'vinicius', 'alana', 'mateus', 'dada'].map((id) => `name_${id}` as AnnouncerKey),
];
/** Narrador: inglês (padrão) ou português (Fish Audio, voz "Epic Game Announcer"), escolhido nos Ajustes. */
export type NarratorLang = 'en' | 'pt';
let narratorLang: NarratorLang = 'en';
const announcerUrl = (key: AnnouncerKey) => assetUrl(`/assets/voice/${narratorLang === 'pt' ? 'arcade-pt' : 'arcade'}/${key}.mp3`);

/** Comentarista engraçado (Fish Audio, PT): reage a combo, arremesso, golpe cômico, vida baixa... */
export type CommentKind =
  | 'combo' | 'throw' | 'backthrow' | 'gag' | 'super' | 'counter' | 'low' | 'down' | 'ko' | 'perfect' | 'first' | 'time' | 'idle' | 'block';
export const COMMENT_POOLS: Record<CommentKind, string[]> = {
  combo: ['combo_1', 'combo_2', 'combo_3', 'combo_4'],
  throw: ['throw_1', 'throw_2', 'throw_3'],
  backthrow: ['backthrow_1', 'backthrow_2'],
  gag: ['gag_1', 'gag_2', 'gag_3', 'gag_4'],
  super: ['super_1', 'super_2', 'super_3'],
  counter: ['counter_1', 'counter_2'],
  low: ['low_1', 'low_2', 'low_3'],
  down: ['down_1', 'down_2'],
  ko: ['ko_1', 'ko_2'],
  perfect: ['perfect_1'],
  first: ['first_1'],
  time: ['time_1'],
  idle: ['idle_1'],
  block: ['block_1'],
};
/** texto de cada fala do comentarista (legenda) */
export const COMMENT_TEXT: Record<string, string> = {
  combo_1: "Que sequência!",
  combo_2: "Combo de respeito!",
  combo_3: "Não para, não para!",
  combo_4: "Isso é combo de almoço de domingo!",
  throw_1: "Que arremesso!",
  throw_2: "Foi parar na casa do vizinho!",
  throw_3: "Arremessou igual saco de batata!",
  backthrow_1: "Por cima! Que isso, minha gente!",
  backthrow_2: "Jogou pro outro lado da mesa!",
  gag_1: "Golpe de família!",
  gag_2: "Isso é covardia, e eu adorei!",
  gag_3: "Essa doeu até em mim!",
  gag_4: "Olha o que tá voando!",
  super_1: "Lá vem o especial!",
  super_2: "Segura que lá vem!",
  super_3: "Agora o bicho pegou!",
  counter_1: "Contra-ataque!",
  counter_2: "Leu o golpe!",
  low_1: "Tá por um fio!",
  low_2: "Chamem a mãe!",
  low_3: "Alguém segura essa família!",
  down_1: "Essa foi feia!",
  down_2: "Levanta, que o almoço esfria!",
  ko_1: "Acabou! Foi pro chão!",
  ko_2: "Nocaute de domingo!",
  perfect_1: "Nem encostou!",
  first_1: "Primeiro tapa da tarde!",
  time_1: "O tempo tá acabando!",
  idle_1: "Vão lutar ou vão fofocar?",
  block_1: "Defesa de muralha!",
};
const commentUrl = (clip: string) => assetUrl(`/assets/voice/comentarista/${clip}.mp3`);

/** Efeitos cômicos (plateia e desenho animado) — Fish Audio / Adobe Stock, licenças livres. */
export type FunSfx = 'crowd_ooh' | 'crowd_ooh2' | 'crowd_laugh' | 'crowd_cheer' | 'whistle_fall' | 'whistle_funny' | 'boing';

/**
 * Uma fala tocando. Pode ser Web Audio (buffer já decodificado: sem atraso, sem engasgo) ou,
 * enquanto o buffer não está pronto, um <audio> comum.
 */
interface VoiceHandle {
  url: string;
  stop(): void;
}

/** Envelope de volume de uma fala (1 valor a cada 1/60 s, 0..1), para mexer a boca no ritmo do áudio. */
const ENVELOPES = new WeakMap<AudioBuffer, Float32Array>();
function voiceEnvelope(buf: AudioBuffer): Float32Array {
  let env = ENVELOPES.get(buf);
  if (env) return env;
  const data = buf.getChannelData(0);
  const win = Math.max(1, Math.floor(buf.sampleRate / 60));
  env = new Float32Array(Math.ceil(data.length / win));
  let max = 1e-6;
  for (let i = 0; i < env.length; i++) {
    let sum = 0;
    const end = Math.min(data.length, (i + 1) * win);
    for (let j = i * win; j < end; j++) sum += data[j] * data[j];
    env[i] = Math.sqrt(sum / Math.max(1, end - i * win));
    if (env[i] > max) max = env[i];
  }
  // normaliza pelo pico da própria fala e comprime: sussurro também mexe a boca
  for (let i = 0; i < env.length; i++) env[i] = Math.min(1, Math.pow(env[i] / max, 0.7) * 1.15);
  ENVELOPES.set(buf, env);
  return env;
}

/** Quem fala num arquivo de voz (pasta do lutador, ou prefixo "<id>-" nos gerados). */
const SPEAKER_IDS = ['juraci', 'carlos', 'pedro', 'daniel', 'franciely', 'gabi', 'paula', 'tainara', 'davi', 'vinicius', 'alana', 'mateus', 'dada'];
function speakerOf(url: string): string | null {
  const parts = url.split('?')[0].split('/');
  for (let i = parts.length - 2; i >= 0; i--) if (SPEAKER_IDS.includes(parts[i])) return parts[i];
  const file = parts[parts.length - 1] ?? '';
  return SPEAKER_IDS.find((id) => file.startsWith(`${id}-`)) ?? null;
}

/** Orçamento de memória das falas decodificadas (PCM). Acima disso, as menos usadas saem. */
const VOICE_BUDGET_BYTES = 48 * 1024 * 1024;

/** Efeitos de impacto reais (ElevenLabs Sound Effects), em public/assets/sfx/<nome>.mp3. */
const SFX_SAMPLES = [
  'hit_light', 'hit_heavy', 'kick', 'block', 'whoosh_light', 'whoosh_heavy', 'fall',
  'crowd_ooh', 'crowd_ooh2', 'crowd_laugh', 'crowd_cheer', 'whistle_fall', 'whistle_funny', 'boing',
] as const;
type SfxSample = (typeof SFX_SAMPLES)[number];

const CLIPS: Record<string, Record<string, string>> = {
  alana: {
    risada: assetUrl('/assets/voice/elenco/alana/select.mp3'),
    birra: assetUrl('/assets/voice/elenco/alana/sub_special.mp3'),
  },
  mateus: {
    risada: assetUrl('/assets/voice/elenco/mateus/select.mp3'),
    choro: assetUrl('/assets/voice/elenco/mateus/special.mp3'),
  },
  vinicius: {
    corte: assetUrl('/assets/voice/elenco/vinicius/corte.mp3'),
    fininha: assetUrl('/assets/voice/elenco/vinicius/fininha.mp3'),
    vsGabi: assetUrl('/assets/voice/elenco/vinicius/vsGabi.mp3'),
  },
  davi: {
    vsCarlos: assetUrl('/assets/voice/elenco/davi/vsCarlos.mp3'),
    controle: assetUrl('/assets/voice/elenco/davi/controle.mp3'),
    outra: assetUrl('/assets/voice/davi-outra.wav'),
    preguica: assetUrl('/assets/voice/davi-preguica.wav'),
    videogame: assetUrl('/assets/voice/davi-videogame.wav'),
  },
  franciely: {
    vsCarlos: assetUrl('/assets/voice/elenco/franciely/vsCarlos.mp3'),
    vsGabi: assetUrl('/assets/voice/elenco/franciely/vsGabi.mp3'),
    conta3: assetUrl('/assets/voice/elenco/franciely/conta3.mp3'),
    isso: assetUrl('/assets/voice/franciely-isso.mp3'),
    ferrinho: assetUrl('/assets/voice/franciely-ferrinho.mp3'),
    desarma: assetUrl('/assets/voice/franciely-desarma.mp3'),
    montar: assetUrl('/assets/voice/franciely-montar.mp3'),
    cuidar: assetUrl('/assets/voice/generated/franciely-cuidar-e-lutar.mp3'),
  },
  pedro: {
    // reação ao boto do Daniel (especial): "Nossa, Daniel... que botão!"
    botao: assetUrl('/assets/voice/elenco/pedro/botao.mp3'),
    dormindo: assetUrl('/assets/voice/familia/pedro/dormindo.mp3'),
    instigando: assetUrl('/assets/voice/familia/pedro/instigando.mp3'),
    barraquinha: assetUrl('/assets/voice/familia/pedro/barraquinha.mp3'),
    peso: assetUrl('/assets/voice/familia/pedro/peso.mp3'),
    cerveja: assetUrl('/assets/voice/familia/pedro/cerveja.mp3'),
    bora: assetUrl('/assets/voice/familia/pedro/bora.mp3'),
    sufoco: assetUrl('/assets/voice/familia/pedro/sufoco.mp3'),
    naoDaTempo: assetUrl('/assets/voice/familia/pedro/naoDaTempo.mp3'),
    daTempo: assetUrl('/assets/voice/familia/pedro/daTempo.mp3'),
    dirigir: assetUrl('/assets/voice/familia/pedro/dirigir.mp3'),
    tiaPaula: assetUrl('/assets/voice/familia/pedro/tiaPaula.mp3'),
    musicaPaula: assetUrl('/assets/voice/familia/pedro/musicaPaula.mp3'),
    vozGabi: assetUrl('/assets/voice/familia/pedro/vozGabi.mp3'),
    lancaMusica: assetUrl('/assets/voice/familia/pedro/lancaMusica.mp3'),
    ritmoPraia: assetUrl('/assets/voice/familia/pedro/ritmoPraia.mp3'),
    pontoAgora: assetUrl('/assets/voice/familia/pedro/pontoAgora.mp3'),
    combo: assetUrl('/assets/voice/pedro-domingo.mp3'),
    drink: assetUrl('/assets/voice/pedro-cerveja.mp3'),
    fumaBebe: assetUrl('/assets/voice/generated/pedro-fuma-bebe-vence.mp3'),
    cigarro: assetUrl('/assets/voice/elenco/pedro/cigarro.mp3'),
  },
  daniel: {
    eleicao: assetUrl('/assets/voice/familia/daniel/eleicao.mp3'),
    acai: assetUrl('/assets/voice/familia/daniel/acai.mp3'),
    trabalhar: assetUrl('/assets/voice/familia/daniel/trabalhar.mp3'),
    coxinha: assetUrl('/assets/voice/familia/daniel/coxinha.mp3'),
    praia: assetUrl('/assets/voice/daniel-praia.mp3'),
    preparativos: assetUrl('/assets/voice/generated/daniel-preparativos-praia.mp3'),
    bundada: assetUrl('/assets/voice/elenco/daniel/bundada.mp3'),
  },
  gabi: {
    vsFranciely: assetUrl('/assets/voice/elenco/gabi/vsFranciely.mp3'),
    invejosos: assetUrl('/assets/voice/familia/gabi/invejosos.mp3'),
    selfie: assetUrl('/assets/voice/elenco/gabi/selfie.mp3'),
    sing: assetUrl('/assets/voice/gabi-canto.mp3'),
    amor: assetUrl('/assets/voice/generated/gabi-amor-e-luta.mp3'),
  },
  dada: {
    simSenhora: assetUrl('/assets/voice/elenco/dada/simSenhora.mp3'),
    culto: assetUrl('/assets/voice/elenco/dada/culto.mp3'),
    reply: assetUrl('/assets/voice/generated/dada-aviso-chao-molhado.mp3'),
  },
  juraci: {
    vsCarlos: assetUrl('/assets/voice/elenco/juraci/vsCarlos.mp3'),
    vsPaula: assetUrl('/assets/voice/elenco/juraci/vsPaula.mp3'),
    fofoca: assetUrl('/assets/voice/familia/juraci/fofoca.mp3'),
    chinelo: assetUrl('/assets/voice/elenco/juraci/chinelo.mp3'),
    chinelo_f: assetUrl('/assets/voice/elenco/juraci/chinelo_f.mp3'),
    cozinha: assetUrl('/assets/voice/generated/juraci-mandando-na-cozinha.mp3'),
  },
  carlos: {
    vsJuraci: assetUrl('/assets/voice/elenco/carlos/vsJuraci.mp3'),
    vsFranciely: assetUrl('/assets/voice/elenco/carlos/vsFranciely.mp3'),
    vsDavi: assetUrl('/assets/voice/elenco/carlos/vsDavi.mp3'),
    vsPedro: assetUrl('/assets/voice/elenco/carlos/vsPedro.mp3'),
    pizza: assetUrl('/assets/voice/elenco/carlos/pizza.mp3'),
    pizzaAmor: assetUrl('/assets/voice/generated/carlos-pedido-de-pizza-com-amor.mp3'),
    fe: assetUrl('/assets/voice/elenco/carlos/fe.mp3'),
  },
  paula: {
    vsPedro: assetUrl('/assets/voice/elenco/paula/vsPedro.mp3'),
    vsJuraci: assetUrl('/assets/voice/elenco/paula/vsJuraci.mp3'),
    amem: assetUrl('/assets/voice/familia/paula/amem.mp3'),
    bebe: assetUrl('/assets/voice/familia/paula/bebe.mp3'),
    panela: assetUrl('/assets/voice/elenco/paula/panela.mp3'),
    lunch: assetUrl('/assets/voice/generated/paula-super-almoco.mp3'),
    bar: assetUrl('/assets/voice/generated/paula-bar-simone.mp3'),
  },
  tainara: {
    vsDaniel: assetUrl('/assets/voice/elenco/tainara/vsDaniel.mp3'),
    vsPedro: assetUrl('/assets/voice/elenco/tainara/vsPedro.mp3'),
    arrozQueimado: assetUrl('/assets/voice/elenco/tainara/arroz.mp3'),
    trabalho: assetUrl('/assets/voice/tainara-trabalho.mp3'),
    cuidado: assetUrl('/assets/voice/generated/tainara-cuidado-em-dobro.mp3'),
    arroz: assetUrl('/assets/voice/generated/tainara-poder-do-arroz.mp3'),
    danielTrabalhar: assetUrl('/assets/voice/generated/tainara-daniel-indo-trabalhar.mp3'),
  },
  cao: {
    lick: assetUrl('/assets/voice/generated/cao-lambida-poderosa.mp3'),
    protect: assetUrl('/assets/voice/generated/cao-amigo-protetor.mp3'),
  },
  narrator: {
    victory: assetUrl('/assets/voice/narrator/vitoria-na-luta.mp3'),
    termina: assetUrl('/assets/voice/narrator/termina.mp3'),
    humilhacao: assetUrl('/assets/voice/narrator/humilhacao.mp3'),
  },
};

/** Falas do elenco por momento da luta (ElevenLabs, normalizadas em -16 LUFS). */
export type CastVoiceEvent = 'select' | 'intro' | 'special' | 'subSpecial' | 'win' | 'ko' | 'taunt';

// bebês: sons de bebê gerados (ElevenLabs Sound Effects), nunca voz clonada
const CAST_IDS = ['juraci', 'carlos', 'pedro', 'daniel', 'franciely', 'gabi', 'paula', 'tainara', 'davi', 'vinicius', 'alana', 'mateus', 'dada'];
const CAST_FILES: Record<CastVoiceEvent, string> = {
  select: 'select',
  intro: 'intro',
  special: 'special',
  subSpecial: 'sub_special',
  win: 'win',
  ko: 'ko',
  taunt: 'taunt',
};

for (const id of CAST_IDS) {
  const clips = (CLIPS[id] ??= {});
  for (const [event, file] of Object.entries(CAST_FILES)) {
    clips[`cast_${event}`] = assetUrl(`/assets/voice/elenco/${id}/${file}.mp3`);
  }
}

/** Variações extras de vitória/derrota (sorteadas junto com a original). */
export const CAST_VARIANTS: Record<string, Partial<Record<'win' | 'ko' | 'taunt', string[]>>> = {
  juraci: { win: ['win2', 'win3', 'win4', 'win5', 'win6'], ko: ['ko2', 'ko3', 'ko4', 'ko5'], taunt: ['taunt2', 'taunt3', 'taunt4', 'taunt5', 'taunt6'] },
  carlos: { win: ['win2', 'win3', 'win4', 'win5', 'win6'], ko: ['ko2', 'ko3', 'ko4', 'ko5'], taunt: ['taunt2', 'taunt3', 'taunt4', 'taunt5', 'taunt6'] },
  paula: { win: ['win2', 'win3', 'win4', 'win5', 'win6'], ko: ['ko2', 'ko3', 'ko4', 'ko5'], taunt: ['taunt2', 'taunt3', 'taunt4', 'taunt5'] },
  franciely: { win: ['win2', 'win3', 'win4', 'win5', 'win6'], ko: ['ko2', 'ko3', 'ko4', 'ko5', 'ko6'], taunt: ['taunt2', 'taunt3', 'taunt4', 'taunt5', 'taunt6'] },
  gabi: { win: ['win2', 'win3', 'win4', 'win5'], ko: ['ko2', 'ko3', 'ko4', 'ko5'], taunt: ['taunt2', 'taunt3', 'taunt4', 'taunt5'] },
  tainara: { win: ['win2', 'win3', 'win4', 'win5'], ko: ['ko2', 'ko3', 'ko4', 'ko5'], taunt: ['taunt2', 'taunt3', 'taunt4', 'taunt5'] },
  davi: { win: ['win2', 'win3', 'win4', 'win5', 'win6'], ko: ['ko2', 'ko3', 'ko4', 'ko5', 'ko6'], taunt: ['taunt2', 'taunt3', 'taunt4', 'taunt5', 'taunt6'] },
  vinicius: { win: ['win2', 'win3', 'win4', 'win5'], ko: ['ko2', 'ko3', 'ko4', 'ko5'], taunt: ['taunt2', 'taunt3', 'taunt4', 'taunt5'] },
  dada: { win: ['win2', 'win3', 'win4', 'win5', 'win6'], ko: ['ko2', 'ko3', 'ko4', 'ko5', 'ko6'], taunt: ['taunt2', 'taunt3', 'taunt4', 'taunt5', 'taunt6', 'taunt7', 'taunt8'] },
  pedro: { win: ['win2', 'win3', 'win4', 'win5', 'win6'], ko: ['ko2', 'ko3', 'ko4', 'ko5', 'ko6'], taunt: ['taunt2', 'taunt3', 'taunt4', 'taunt5', 'taunt6'] },
  daniel: { win: ['win2', 'win3', 'win4', 'win5', 'win6'], ko: ['ko2', 'ko3', 'ko4', 'ko5'], taunt: ['taunt2', 'taunt3', 'taunt4', 'taunt5', 'taunt6'] },
  alana: { taunt: ['taunt2', 'taunt3'], win: ['win2', 'win3'], ko: ['ko2', 'ko3'] },
};
for (const [id, byEvent] of Object.entries(CAST_VARIANTS)) {
  const clips = (CLIPS[id] ??= {});
  for (const files of Object.values(byEvent)) {
    for (const file of files ?? []) clips[`cast_${file}`] = assetUrl(`/assets/voice/elenco/${id}/${file}.mp3`);
  }
}

/** Falas extras da tela de escolha (sorteadas junto com a fala de seleção de sempre). */
export const SELECT_VARIANTS: Record<string, string[]> = {
  dada: ['select2', 'select3', 'select4', 'select5'],
  juraci: ['select2', 'select3'],
  pedro: ['select2', 'select3', 'select4'],
  paula: ['select2', 'select3'],
  carlos: ['select2', 'select3', 'select4'],
  franciely: ['select2', 'select3'],
  gabi: ['select2', 'select3'],
  davi: ['select2', 'select3', 'select4'],
  vinicius: ['select2', 'select3'],
  daniel: ['select2', 'select3'],
  tainara: ['select2', 'select3'],
  alana: ['select2', 'select3'],
};
for (const [id, files] of Object.entries(SELECT_VARIANTS)) {
  const clips = (CLIPS[id] ??= {});
  for (const file of files) clips[`cast_${file}`] = assetUrl(`/assets/voice/elenco/${id}/${file}.mp3`);
}

/** Provocações a dois (elenco clonado): bt_<adversário> = /assets/voice/elenco/<quem>/bt-<adversário>.mp3 */
export const BANTER_FILES: Record<string, string[]> = {
  pedro: ['daniel', 'juraci', 'paula', 'franciely', 'davi', 'gabi', 'tainara', 'carlos', 'dada', 'vinicius'],
  daniel: ['pedro', 'tainara', 'juraci', 'carlos', 'paula', 'franciely', 'gabi', 'davi', 'alana', 'vinicius', 'dada'],
  juraci: ['pedro', 'paula', 'franciely', 'gabi', 'tainara', 'daniel', 'davi', 'mateus', 'vinicius'],
  paula: ['pedro', 'juraci', 'franciely', 'gabi', 'tainara', 'carlos', 'daniel', 'davi', 'dada', 'vinicius'],
  carlos: ['franciely', 'paula', 'gabi', 'tainara', 'daniel', 'pedro', 'mateus', 'vinicius', 'dada'],
  franciely: ['carlos', 'gabi', 'juraci', 'paula', 'tainara', 'pedro', 'daniel', 'davi', 'mateus', 'vinicius', 'dada'],
  tainara: ['daniel', 'juraci', 'paula', 'franciely', 'gabi', 'carlos', 'davi', 'pedro', 'alana', 'vinicius', 'dada'],
  gabi: ['franciely', 'juraci', 'paula', 'tainara', 'carlos', 'daniel', 'davi', 'pedro', 'vinicius', 'dada'],
  davi: ['juraci', 'pedro', 'paula', 'daniel', 'franciely', 'gabi', 'tainara', 'carlos', 'dada', 'vinicius'],
  vinicius: ['juraci', 'pedro', 'paula', 'franciely', 'davi', 'gabi', 'carlos', 'tainara', 'daniel', 'dada'],
  dada: ['juraci', 'carlos', 'pedro', 'daniel', 'franciely', 'gabi', 'paula', 'tainara', 'davi', 'vinicius'],
  // Alana (2 anos) fala tudo com X e chama o Carlos e a Franciely de dindo e dinda
  alana: ['carlos', 'franciely', 'mateus', 'daniel', 'tainara'],
};
for (const [id, foes] of Object.entries(BANTER_FILES)) {
  const clips = (CLIPS[id] ??= {});
  for (const foe of foes) clips[`bt_${foe}`] = assetUrl(`/assets/voice/elenco/${id}/bt-${foe}.mp3`);
}

/**
 * Mais provocações a dois com o mesmo adversário (sorteadas com a primeira):
 * bt_<adversário>_<n> = /assets/voice/elenco/<quem>/bt-<adversário>-<n>.mp3
 */
export const BANTER_EXTRA: Record<string, string[]> = {
  // Juraci grita com o Dadá, que faz tudo com má vontade (e responde "já vou!")
  juraci: ['dada-2', 'dada-3', 'dada-4', 'dada-5'],
  dada: ['juraci-2', 'juraci-3', 'juraci-4', 'juraci-5'],
  // Carlos e Franciely não conseguem parar de comer pizza
  carlos: ['franciely-2', 'franciely-3', 'franciely-4'],
  franciely: ['carlos-2', 'carlos-3', 'carlos-4'],
  // Daniel vive querendo mostrar o boto pro Pedro; Pedro quer resenha na Simone e a Paula fica brava
  daniel: ['pedro-2', 'pedro-3', 'pedro-4'],
  pedro: ['daniel-2', 'daniel-3', 'daniel-4', 'paula-2', 'paula-3', 'paula-4'],
  paula: ['pedro-2', 'pedro-3', 'pedro-4', 'davi-2'],
  // Davi não quer mais cortar o cabelo (e o Vinicius corta cabelo)
  davi: ['paula-2', 'vinicius-2', 'vinicius-3'],
  vinicius: ['davi-2', 'davi-3'],
};
for (const [id, files] of Object.entries(BANTER_EXTRA)) {
  const clips = (CLIPS[id] ??= {});
  for (const f of files) clips[`bt_${f.replace('-', '_')}`] = assetUrl(`/assets/voice/elenco/${id}/bt-${f}.mp3`);
}

/** Falas de casal: cs_<momento> = /assets/voice/elenco/<quem>/cs-<momento>.mp3 (só contra o cônjuge) */
for (const who of Object.keys(SPOUSE)) {
  const clips = (CLIPS[who] ??= {});
  for (const t of COUPLE_TRIGGERS) for (const k of coupleKeys(who, t)) clips[k] = assetUrl(couplePathFor(who, k));
}

/** Falas da igreja (CCB): ig_<chave> = /assets/voice/igreja/<quem>/<chave>.mp3 */
for (const [who, lines] of Object.entries(IGREJA_LINES)) {
  const clips = (CLIPS[who] ??= {});
  for (const key of Object.keys(lines) as IgrejaKey[]) clips[igKey(key)] = assetUrl(igrejaPath(who, key));
}

// arquivos quebrados saem da tabela: hasClip() passa a dizer "não tem" e cada momento cai numa fala boa
const PRUNED = new Map<string, Set<string>>();
for (const [who, clips] of Object.entries(CLIPS)) {
  for (const [key, url] of Object.entries(clips)) {
    if (!isBrokenVoice(url)) continue;
    delete clips[key];
    if (!PRUNED.has(who)) PRUNED.set(who, new Set());
    PRUNED.get(who)!.add(key);
  }
}
/** A fala existe no roteiro, mas o arquivo está quebrado e aguarda ser regerado (fica fora do jogo). */
export function isPrunedClip(who: string, key: string): boolean {
  return PRUNED.get(who)?.has(key) ?? false;
}

/** Chave sorteada para vitória/derrota: a original ou uma das variações. */
/**
 * Sons de esforço (ao golpear) e de dor (ao apanhar), gravados com a voz de cada personagem.
 * Ficam em /assets/voice/esforco/<quem>/<atk1..3|hurt1..3>.mp3.
 */
export const EFFORT_CAST = ['juraci', 'carlos', 'pedro', 'daniel', 'franciely', 'gabi', 'paula', 'tainara', 'davi', 'vinicius', 'alana', 'mateus', 'dada'];
const EFFORT_CLIPS: Record<'atk' | 'hurt' | 'ko', string[]> = {
  atk: ['atk1', 'atk2', 'atk3'],
  hurt: ['hurt1', 'hurt2'],
  ko: ['hurt3'],
};
const effortUrl = (who: string, clip: string) => assetUrl(`/assets/voice/esforco/${who}/${clip}.mp3`);
export function effortUrls(who: string): string[] {
  if (!EFFORT_CAST.includes(who)) return [];
  return ['atk1', 'atk2', 'atk3', 'hurt1', 'hurt2', 'hurt3'].map((c) => effortUrl(who, c)).filter((u) => !isBrokenVoice(u));
}
/** Sons de esforço bons de cada lutador (sem os arquivos quebrados); a dor do nocaute cai na dor comum. */
function effortPool(who: string, kind: 'atk' | 'hurt' | 'ko'): string[] {
  const ok = (c: string) => !isBrokenVoice(effortUrl(who, c));
  const own = EFFORT_CLIPS[kind].filter(ok);
  return own.length || kind !== 'ko' ? own : EFFORT_CLIPS.hurt.filter(ok);
}

/**
 * Momento parecido para quando o lutador não tem nenhuma fala boa do momento pedido
 * (ex.: entrada → fala da escolha; especial → provocação).
 */
const EVENT_FALLBACK: Partial<Record<CastVoiceEvent, CastVoiceEvent[]>> = {
  intro: ['select', 'taunt'],
  select: ['intro', 'taunt'],
  special: ['taunt'],
  subSpecial: ['special', 'taunt'],
  taunt: ['select'],
};
const eventKeys = (who: string, event: CastVoiceEvent): string[] => {
  const extra =
    event === 'win' || event === 'ko' || event === 'taunt' ? CAST_VARIANTS[who]?.[event] ?? []
    : event === 'select' ? SELECT_VARIANTS[who] ?? []
    : [];
  return [event as string, ...extra].map((k) => `cast_${k}`).filter((k) => hasClip(who, k));
};

export function castKeyVariant(who: string, event: CastVoiceEvent, fits: (key: string) => boolean = () => true): string {
  let all = eventKeys(who, event);
  for (const alt of EVENT_FALLBACK[event] ?? []) {
    if (all.length) break;
    all = eventKeys(who, alt);
  }
  // nenhuma fala boa: devolve a chave padrão (hasClip() dá falso e ninguém fala)
  if (!all.length) return `cast_${event}`;
  // só as variações que combinam com o adversário (ex.: "meu filho" só contra homem)
  const pool = all.filter(fits);
  const use = pool.length ? pool : all;
  return use[Math.floor(Math.random() * use.length)];
}

/** Texto exato de uma fala (o que aparece na tela quando ela toca). */
export function clipText(who: string, key: string): string | undefined {
  const url = CLIPS[who]?.[key];
  if (!url) return undefined;
  const path = Object.keys(VOICE_TEXT).find((k) => url.endsWith(k));
  if (path) return VOICE_TEXT[path];
  const fun = Object.keys(FUN_TEXT).find((k) => url.endsWith(k));
  return fun ? FUN_TEXT[fun] : undefined;
}

/** Todas as falas registradas por personagem (auditoria e testes). */
export function voiceClipTable(): Readonly<Record<string, Readonly<Record<string, string>>>> {
  return CLIPS;
}

/** A fala existe para este personagem? */
export function hasClip(who: string, key: string): boolean {
  return Boolean(CLIPS[who]?.[key]);
}

/** Chave da fala do elenco para usar em playClip(id, castKey(evento)). */
export const castKey = (event: CastVoiceEvent) => `cast_${event}`;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private masterVolume = 0.9;
  private musicVolume = 0.75;
  private sfxVolume = 0.85;
  private voiceVolume = 0.95;
  private opusSupported: boolean | null = null;

  private musicPlayers: Partial<Record<MusicTrackId, HTMLAudioElement>> = {};
  private currentTrack: MusicTrackId | null = null;
  private trackLevel = 1;
  private musicPaused = false;
  private activeVoices = new Set<VoiceHandle>();
  /** falas tocando agora por lutador (para a boca dos bustos acompanhar o áudio) */
  private speaking = new Map<string, { handle: VoiceHandle; env: Float32Array | null; start: number; el?: HTMLAudioElement }>();
  /** sons curtos de esforço/dor tocando agora (não contam como fala) */
  private effortVoices = new Map<string, VoiceHandle>();
  private lastEffortAt = new Map<string, number>();
  private lastEffortClip = new Map<string, string>();
  private currentAnnouncer: VoiceHandle | null = null;
  private currentDaviVoice: VoiceHandle | null = null;
  /** falas já decodificadas (Map em ordem de uso = LRU) */
  private voiceBuffers = new Map<string, AudioBuffer>();
  private voiceBytes = 0;
  private voiceLoading = new Map<string, Promise<AudioBuffer | null>>();
  private preloadQueue: string[] = [];
  private preloadRunning = false;
  private lastVoiceTime = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => this.resumeBlocked();
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  public setVolumes(opts: {
    masterVolume?: number;
    musicVolume?: number;
    sfxVolume?: number;
    voiceVolume?: number;
    muted?: boolean;
  }) {
    if (typeof opts.masterVolume === 'number') this.masterVolume = Math.max(0, Math.min(1, opts.masterVolume));
    if (typeof opts.musicVolume === 'number') this.musicVolume = Math.max(0, Math.min(1, opts.musicVolume));
    if (typeof opts.sfxVolume === 'number') this.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume));
    if (typeof opts.voiceVolume === 'number') this.voiceVolume = Math.max(0, Math.min(1, opts.voiceVolume));
    if (typeof opts.muted === 'boolean') {
      this.setMuted(opts.muted);
    }
    this.applyMusicVolume();
    this.applySfxVolume();
  }

  private applySfxVolume() {
    if (!this.sfxGain || !this.ctx) return;
    const target = this.muted ? 0 : this.masterVolume * this.sfxVolume;
    this.sfxGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
  }

  private getSfxDest(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (!this.sfxGain) {
      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = this.muted ? 0 : this.masterVolume * this.sfxVolume;
      this.sfxGain.connect(ctx.destination);
    }
    return this.sfxGain;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private canPlayOpus(): boolean {
    if (this.opusSupported !== null) return this.opusSupported;
    try {
      const probe = document.createElement('audio');
      this.opusSupported = Boolean(probe.canPlayType('audio/mp4; codecs="opus"'));
    } catch {
      this.opusSupported = false;
    }
    return this.opusSupported;
  }

  private getOrCreateTrack(track: MusicTrackId): HTMLAudioElement {
    const existing = this.musicPlayers[track];
    if (existing) return existing;

    const el = new Audio();
    el.loop = true;
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    const ext = this.canPlayOpus() ? 'm4a' : 'mp3';
    el.src = `${TRACK_PATHS[track]}.${ext}`;
    el.addEventListener('error', () => {
      if (el.src.endsWith('.m4a')) {
        el.src = `${TRACK_PATHS[track]}.mp3`;
        el.load();
        if (this.currentTrack === track && !this.musicPaused && !this.muted) {
          el.play().catch(() => {});
        }
      }
    });
    this.musicPlayers[track] = el;
    return el;
  }

  private applyMusicVolume() {
    if (!this.currentTrack) return;
    const el = this.musicPlayers[this.currentTrack];
    if (!el) return;
    const eff = this.muted ? 0 : 0.42 * this.trackLevel * this.masterVolume * this.musicVolume;
    el.volume = Math.max(0, Math.min(1, eff));
  }

  private resumeBlocked() {
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
    if (this.currentTrack && !this.musicPaused && !this.muted) {
      const el = this.musicPlayers[this.currentTrack];
      if (el && el.paused) {
        this.applyMusicVolume();
        el.play().catch(() => {});
      }
    }
  }

  startMusic(track: MusicTrackId = 'theme', level = 1) {
    if (typeof window === 'undefined') return;
    this.trackLevel = level;
    if (this.currentTrack === track) {
      this.applyMusicVolume();
      const el = this.musicPlayers[track];
      if (el && el.paused && !this.musicPaused && !this.muted) {
        el.play().catch(() => {});
      }
      return;
    }

    if (this.currentTrack) {
      const prev = this.musicPlayers[this.currentTrack];
      if (prev) prev.pause();
    }

    this.currentTrack = track;
    this.musicPaused = false;
    const el = this.getOrCreateTrack(track);
    try {
      el.playbackRate = this.musicTension === 2 ? 1.1 : this.musicTension === 1 ? 1.05 : 1;
    } catch {
      // ignora
    }
    try {
      el.currentTime = 0;
    } catch {
      // Ignore if metadata not yet loaded
    }
    this.applyMusicVolume();
    if (!this.muted) {
      el.play().catch(() => {});
    }
  }

  /**
   * Tensão da música (como nos clássicos): 0 normal, 1 round decisivo ou alguém quase sem vida,
   * 2 os dois. Acelera um pouco o andamento, sem mudar o tom.
   */
  private musicTension = 0;
  setMusicTension(level: 0 | 1 | 2) {
    if (level === this.musicTension) return;
    this.musicTension = level;
    const rate = level === 2 ? 1.1 : level === 1 ? 1.05 : 1;
    for (const el of Object.values(this.musicPlayers)) {
      if (!el) continue;
      try {
        (el as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
        el.playbackRate = rate;
      } catch {
        // navegador sem ajuste de andamento: segue normal
      }
    }
  }

  pauseMusic(paused: boolean) {
    this.musicPaused = paused;
    if (!this.currentTrack) return;
    const el = this.musicPlayers[this.currentTrack];
    if (!el) return;
    if (paused || this.muted) {
      el.pause();
    } else {
      this.applyMusicVolume();
      el.play().catch(() => {});
    }
  }

  stopMusic() {
    if (this.currentTrack) {
      const el = this.musicPlayers[this.currentTrack];
      if (el) el.pause();
    }
    this.currentTrack = null;
    this.musicPaused = false;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopAllVoices();
      if (this.currentTrack) {
        this.musicPlayers[this.currentTrack]?.pause();
      }
    } else {
      this.resumeBlocked();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  stopAllVoices() {
    this.currentAnnouncer?.stop();
    this.currentAnnouncer = null;
    for (const v of [...this.activeVoices]) v.stop();
    this.activeVoices.clear();
    this.currentDaviVoice = null;
  }

  // ------------------------------------------------------------------ falas (Web Audio)

  private decode(ctx: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
    return new Promise((resolve, reject) => {
      // Safari antigo só aceita a forma com callbacks
      const r = ctx.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
      if (r && typeof r.then === 'function') r.then(resolve, reject);
    });
  }

  /** Baixa e decodifica uma fala (uma vez); fica num cache LRU com orçamento de memória. */
  private loadVoiceBuffer(url: string): Promise<AudioBuffer | null> {
    const hit = this.voiceBuffers.get(url);
    if (hit) {
      this.voiceBuffers.delete(url);
      this.voiceBuffers.set(url, hit);
      return Promise.resolve(hit);
    }
    const pending = this.voiceLoading.get(url);
    if (pending) return pending;
    const ctx = this.ensureContext();
    if (!ctx || typeof fetch !== 'function') return Promise.resolve(null);
    const job = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => this.decode(ctx, data))
      .then((buf) => {
        this.voiceBuffers.set(url, buf);
        this.voiceBytes += buf.length * buf.numberOfChannels * 4;
        for (const [key, old] of this.voiceBuffers) {
          if (this.voiceBytes <= VOICE_BUDGET_BYTES) break;
          if (key === url) continue;
          this.voiceBuffers.delete(key);
          this.voiceBytes -= old.length * old.numberOfChannels * 4;
        }
        return buf;
      })
      .catch(() => null)
      .finally(() => this.voiceLoading.delete(url));
    this.voiceLoading.set(url, job);
    return job;
  }

  /** Decodifica a fila aos poucos (uma fala por vez) para não disputar o quadro com a luta. */
  private async pumpPreload() {
    if (this.preloadRunning) return;
    this.preloadRunning = true;
    try {
      while (this.preloadQueue.length) {
        const url = this.preloadQueue.shift()!;
        if (!this.voiceBuffers.has(url)) await this.loadVoiceBuffer(url);
        await new Promise((r) => setTimeout(r, 12));
      }
    } finally {
      this.preloadRunning = false;
    }
  }

  private queuePreload(urls: string[], front = false) {
    const fresh = urls.filter((u) => !this.voiceBuffers.has(u) && !this.preloadQueue.includes(u));
    this.preloadQueue = front ? [...fresh, ...this.preloadQueue] : [...this.preloadQueue, ...fresh];
    void this.pumpPreload();
  }

  /** quantas falas já estão prontas para tocar sem atraso (diagnóstico/testes) */
  voiceCacheInfo() {
    return { decoded: this.voiceBuffers.size, bytes: this.voiceBytes, queued: this.preloadQueue.length };
  }

  private playVoiceFile(
    url: string,
    volume = 0.85,
    isAnnouncer = false,
    opts: { absoluteVolume?: boolean; onEnd?: () => void } = {}
  ): VoiceHandle | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (this.currentDaviVoice && this.activeVoices.has(this.currentDaviVoice)) return null;
    const scaledVol = Math.max(0, Math.min(1, opts.absoluteVolume ? volume : volume * this.masterVolume * this.voiceVolume));
    if (scaledVol <= 0.005) return null;

    if (isAnnouncer && this.currentAnnouncer) {
      this.currentAnnouncer.stop();
      this.currentAnnouncer = null;
    }

    let handle: VoiceHandle;
    let done = false;
    const who = isAnnouncer || url.includes('/esforco/') ? null : speakerOf(url);
    const cleanup = () => {
      if (done) return;
      done = true;
      if (who && this.speaking.get(who)?.handle === handle) this.speaking.delete(who);
      if (this.currentAnnouncer === handle) this.currentAnnouncer = null;
      if (this.currentDaviVoice === handle) this.currentDaviVoice = null;
      this.activeVoices.delete(handle);
    };

    const buf = this.voiceBuffers.get(url);
    const ctx = this.ctx;
    if (buf && ctx && ctx.state === 'running') {
      // caminho rápido: buffer pronto, toca na hora e sem criar player de mídia
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = scaledVol;
      src.connect(gain).connect(ctx.destination);
      src.onended = () => {
        cleanup();
        opts.onEnd?.();
      };
      handle = {
        url,
        stop: () => {
          src.onended = null;
          try {
            src.stop();
          } catch {
            /* já parou */
          }
          src.disconnect();
          cleanup();
        },
      };
      src.start();
      if (who) this.speaking.set(who, { handle, env: voiceEnvelope(buf), start: ctx.currentTime });
      // LRU: fala usada agora vai para o fim da fila de descarte
      this.voiceBuffers.delete(url);
      this.voiceBuffers.set(url, buf);
    } else {
      // ainda não decodificada: toca como <audio> e já prepara para a próxima vez
      const el = new Audio(url);
      el.preload = 'auto';
      el.volume = scaledVol;
      const finish = () => {
        el.onended = null;
        el.onerror = null;
        const wasActive = !done;
        cleanup();
        if (wasActive) opts.onEnd?.();
      };
      el.onended = finish;
      el.onerror = finish;
      handle = {
        url,
        stop: () => {
          el.onended = null;
          el.onerror = null;
          el.pause();
          // solta o arquivo sem disparar um novo carregamento
          if (typeof el.removeAttribute === 'function') el.removeAttribute('src');
          cleanup();
        },
      };
      el.play().catch(finish);
      if (who) this.speaking.set(who, { handle, env: null, start: 0, el });
      void this.loadVoiceBuffer(url);
    }
    this.activeVoices.add(handle);
    if (isAnnouncer) this.currentAnnouncer = handle;
    window.setTimeout(cleanup, 15000);
    return handle;
  }

  /**
   * Antes da luta: baixa e decodifica as falas dos lutadores e do narrador, uma por vez em segundo
   * plano. No celular isso evita o engasgo de abrir um player de mídia (e ir à rede) a cada fala.
   */
  preloadFighterVoices(ids: string[]) {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return;
    const urls: string[] = [];
    if (ids.includes('narrator')) urls.push(...ANNOUNCER_KEYS.map(announcerUrl));
    if (ids.includes('narrator') && this.commentatorOn) urls.push(...this.commentUrls());
    // falas "contra fulano" só do adversário desta luta (as outras baixam se um dia tocarem)
    const names = ids.map((i) => i.toLowerCase());
    for (const id of ids) {
      for (const [key, url] of Object.entries(CLIPS[id] ?? {})) {
        const vs = /^vs([A-Z]\w+)$/.exec(key);
        if (vs && !names.includes(vs[1].toLowerCase())) continue;
        urls.push(url);
      }
      urls.push(...effortUrls(id));
    }
    this.queuePreload([...new Set(urls)], true);
  }

  /**
   * Fala avulsa (Modo História): mesmo motor das falas da luta. Volume já final (0..1).
   * onEnd é chamado quando termina sozinha. Devolve a função para parar, ou null se não tocou.
   */
  /**
   * Abertura da boca (0..1) de quem está falando agora, no ritmo do áudio; 0 quando está calado.
   * Só leitura: não mexe na simulação (vale no online com rollback).
   */
  mouthOpen(who: string): number {
    const s = this.speaking.get(who);
    if (!s) return 0;
    if (s.env && this.ctx) {
      const i = Math.floor((this.ctx.currentTime - s.start) * 60);
      if (i < 0 || i >= s.env.length) return 0;
      // média curta: a boca não treme a cada 1/60 s
      const a = s.env[i] ?? 0;
      const b = s.env[Math.max(0, i - 1)] ?? 0;
      const c = s.env[Math.max(0, i - 2)] ?? 0;
      return (a * 2 + b + c) / 4;
    }
    if (s.el) {
      if (s.el.paused) return 0;
      const t = s.el.currentTime;
      return 0.45 + 0.4 * Math.sin(t * 17) * Math.sin(t * 5.3);
    }
    return 0;
  }

  playLine(url: string, volume: number, onEnd: () => void): (() => void) | null {
    const h = this.playVoiceFile(url, volume, false, { absoluteVolume: true, onEnd });
    return h ? () => h.stop() : null;
  }

  /** Falas específicas (ex.: diálogo de abertura da luta) furam a fila. */
  preloadUrls(urls: string[]) {
    this.queuePreload(urls, true);
  }

  playAnnouncer(key: AnnouncerKey) {
    this.playVoiceFile(announcerUrl(key), 0.94, true);
  }

  // ------------------------------------------------------------------ narrador PT e comentarista
  private commentatorOn = true;
  private lastCommentAt = -1e9;
  private lastCommentKind = new Map<CommentKind, number>();
  private lastCommentClip = '';

  setNarration(opts: { lang?: NarratorLang; commentator?: boolean }) {
    if (opts.lang && opts.lang !== narratorLang) {
      narratorLang = opts.lang;
      this.queuePreload(ANNOUNCER_KEYS.map(announcerUrl), false);
    }
    if (opts.commentator !== undefined) this.commentatorOn = opts.commentator;
  }

  get narration() {
    return { lang: narratorLang, commentator: this.commentatorOn };
  }

  /** Para os testes e a pré-carga: os arquivos do comentarista. */
  commentUrls(): string[] {
    return Object.values(COMMENT_POOLS).flat().map(commentUrl);
  }

  /**
   * Uma fala do comentarista. Regras para não virar bagunça: nunca por cima de outra fala
   * (lutador, narrador, história), intervalo mínimo entre comentários e por tipo, e não repete
   * a última fala. Devolve true se começou a tocar.
   */
  playCommentary(kind: CommentKind): string | false {
    if (!this.commentatorOn || this.muted || typeof performance === 'undefined') return false;
    const now = performance.now();
    if (now - this.lastCommentAt < 5500) return false;
    if (now - (this.lastCommentKind.get(kind) ?? -1e9) < 14000) return false;
    for (const v of this.activeVoices) if (!this.isEffort(v)) return false;
    const pool = COMMENT_POOLS[kind].filter((c) => c !== this.lastCommentClip || COMMENT_POOLS[kind].length === 1);
    const clip = pool[Math.floor(Math.random() * pool.length)];
    const h = this.playVoiceFile(commentUrl(clip), 0.82);
    if (!h) return false;
    this.lastCommentAt = now;
    this.lastCommentKind.set(kind, now);
    this.lastCommentClip = clip;
    return COMMENT_TEXT[clip] ?? clip;
  }

  /** Musiquinha de "game over" de videogame antigo (onda quadrada, sintetizada). */
  playChiptune() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest || this.muted) return;
    const notes = [659, 622, 587, 554, 523, 494, 466, 440, 392, 330, 262];
    const t0 = ctx.currentTime + 0.02;
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      const at = t0 + i * (i < 8 ? 0.13 : 0.22);
      const len = i < 8 ? 0.12 : 0.2;
      osc.frequency.setValueAtTime(f, at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.07, at + 0.01);
      g.gain.setValueAtTime(0.07, at + len - 0.03);
      g.gain.linearRampToValueAtTime(0.0001, at + len);
      osc.connect(g).connect(dest);
      osc.start(at);
      osc.stop(at + len + 0.02);
    });
  }

  /** Efeito cômico (plateia, apito, boing). */
  playFun(name: FunSfx, gain = 0.7): boolean {
    return this.playSample(name, gain);
  }

  /** Fala avulsa de um arquivo (tutorial, finais, capítulos). Para a anterior do mesmo tipo. */
  private narrationHandle: VoiceHandle | null = null;
  playNarration(path: string, onEnd?: () => void): boolean {
    this.narrationHandle?.stop();
    this.narrationHandle = null;
    const h = this.playVoiceFile(assetUrl(path), 0.9, false, { onEnd });
    this.narrationHandle = h;
    return Boolean(h);
  }

  stopNarration() {
    this.narrationHandle?.stop();
    this.narrationHandle = null;
  }

  private isEffort(v: VoiceHandle): boolean {
    for (const e of this.effortVoices.values()) if (e === v) return true;
    return false;
  }

  /**
   * Grito curto de esforço ou de dor. Regras para não embolar o áudio:
   * nunca por cima de uma fala (elenco, história ou narrador), no máximo um por lutador e dois no
   * total, intervalo mínimo por lutador, e não repete o mesmo som duas vezes seguidas.
   * A dor corta o grito de ataque do próprio lutador (quem apanha para de gritar).
   */
  playEffort(who: string, kind: 'atk' | 'hurt' | 'ko', chance = 1): boolean {
    if (this.muted || !EFFORT_CAST.includes(who) || Math.random() > chance) return false;
    if (typeof performance === 'undefined') return false;
    const now = performance.now();
    if (now - (this.lastEffortAt.get(who) ?? -1e9) < (kind === 'atk' ? 380 : 220)) return false;
    for (const v of this.activeVoices) {
      if (!this.isEffort(v) && v !== this.currentAnnouncer) return false;
    }
    const mine = this.effortVoices.get(who);
    if (mine && this.activeVoices.has(mine)) {
      if (kind === 'atk') return false;
      mine.stop();
    }
    let playing = 0;
    for (const v of this.effortVoices.values()) if (this.activeVoices.has(v)) playing++;
    if (playing >= 2) return false;
    const good = effortPool(who, kind);
    if (!good.length) return false;
    const pool = good.filter((c) => c !== this.lastEffortClip.get(who) || good.length === 1);
    const clip = pool[Math.floor(Math.random() * pool.length)];
    const h = this.playVoiceFile(effortUrl(who, clip), kind === 'atk' ? 0.6 : 0.72);
    if (!h) return false;
    this.effortVoices.set(who, h);
    this.lastEffortAt.set(who, now);
    this.lastEffortClip.set(who, clip);
    return true;
  }

  /** Toca uma fala; devolve true se ela começou a tocar (false se não existe, está muda ou foi barrada). */
  playClip(who: string, key: string, throttleMs = 700, replacePrevious = false): boolean {
    const url = CLIPS[who]?.[key];
    if (!url || this.muted) return false;
    if (this.currentDaviVoice && this.activeVoices.has(this.currentDaviVoice)) return false;
    const now = performance.now();
    if (who !== 'narrator' && now - this.lastVoiceTime < throttleMs) return false;
    // Davi não atropela a fala de ninguém — mas o narrador ("Round 1… Fight!") não conta
    if (who === 'davi' && [...this.activeVoices].some((v) => !this.isEffort(v) && v !== this.currentAnnouncer)) return false;
    this.lastVoiceTime = now;
    if (replacePrevious) {
      for (const v of [...this.activeVoices]) {
        if (v !== this.currentAnnouncer) v.stop();
      }
    }
    const voice = this.playVoiceFile(url, who === 'narrator' ? 0.92 : 0.86, who === 'narrator');
    if (who === 'davi') this.currentDaviVoice = voice;
    return true;
  }

  playUi(type: 'hover' | 'confirm' | 'select' = 'confirm') {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type === 'hover' ? 'sine' : 'triangle';
    const startFreq = type === 'hover' ? 520 : type === 'select' ? 620 : 440;
    const endFreq = type === 'hover' ? 640 : type === 'select' ? 880 : 660;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.08);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  private samples = new Map<SfxSample, AudioBuffer>();
  private samplesLoading: Promise<void> | null = null;
  private hitAlt = false;

  /** Baixa e decodifica os efeitos de impacto (uma vez). Chamado no início da luta. */
  preloadSfx(): Promise<void> {
    if (this.samplesLoading) return this.samplesLoading;
    const ctx = this.ensureContext();
    if (!ctx || typeof fetch !== 'function') return Promise.resolve();
    this.samplesLoading = Promise.all(
      SFX_SAMPLES.map(async (name) => {
        try {
          const res = await fetch(assetUrl(`/assets/sfx/${name}.mp3`));
          if (!res.ok) return;
          this.samples.set(name, await ctx.decodeAudioData(await res.arrayBuffer()));
        } catch {
          // sem a amostra, fica o som sintetizado
        }
      })
    ).then(() => undefined);
    return this.samplesLoading;
  }

  /** Toca uma amostra; devolve false se ela ainda não está pronta (aí usa-se o sintetizado). */
  private playSample(name: SfxSample, gain = 1, rate = 1): boolean {
    const buf = this.samples.get(name);
    const ctx = this.ctx;
    const dest = this.getSfxDest();
    if (!buf || !ctx || !dest) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(dest);
    src.start();
    return true;
  }

  playHit(heavy = false, blocked = false) {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    this.hitAlt = !this.hitAlt;
    const sample: SfxSample = blocked ? 'block' : heavy ? 'hit_heavy' : this.hitAlt ? 'hit_light' : 'kick';
    if (this.playSample(sample, blocked ? 0.8 : heavy ? 1 : 0.85)) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = blocked ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(blocked ? 260 : heavy ? 175 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(blocked ? 110 : 42, now + (heavy ? 0.18 : 0.11));
    gain.gain.setValueAtTime(blocked ? 0.14 : heavy ? 0.32 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.2 : 0.12));
    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + 0.21);

    const dur = heavy ? 0.14 : 0.08;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = blocked ? 'highpass' : 'bandpass';
    filter.frequency.value = blocked ? 1400 : heavy ? 700 : 1050;
    const ngain = ctx.createGain();
    ngain.gain.setValueAtTime(blocked ? 0.12 : heavy ? 0.26 : 0.16, now);
    ngain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter).connect(ngain).connect(dest);
    noise.start(now);
  }

  playSwing(heavy = false) {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    if (this.playSample(heavy ? 'whoosh_heavy' : 'whoosh_light', 0.55)) return;
    const now = ctx.currentTime;
    const dur = heavy ? 0.16 : 0.09;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 360 : 620, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 180 : 300, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter).connect(gain).connect(dest);
    src.start(now);
  }

  /**
   * Passo no quadro em que o pé encosta no chão (sintetizado: sem arquivo). O calçado muda o som:
   * salto = estalo seco e agudo; chinelo = tapinha; descalço = abafado; tênis/sapato = batida média.
   */
  playStep(kind: 'heel' | 'sandal' | 'bare' | 'sneaker' | 'shoe', run = false) {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const spec = {
      heel: { f: 2600, q: 6, dur: 0.045, g: 0.11, thump: 0.03 },
      sandal: { f: 1500, q: 1.4, dur: 0.06, g: 0.08, thump: 0.04 },
      bare: { f: 420, q: 0.8, dur: 0.07, g: 0.09, thump: 0.07 },
      sneaker: { f: 900, q: 1.1, dur: 0.055, g: 0.07, thump: 0.06 },
      shoe: { f: 1200, q: 2.2, dur: 0.05, g: 0.09, thump: 0.06 },
    }[kind];
    const k = run ? 1.35 : 1;
    const dur = spec.dur;
    const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.22));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 0.92 + Math.random() * 0.16;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = spec.f * (0.9 + Math.random() * 0.2);
    filter.Q.value = spec.q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(spec.g * k, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter).connect(gain).connect(dest);
    src.start(now);
    // o peso do corpo: batida grave curtinha
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.06);
    og.gain.setValueAtTime(spec.thump * k, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(og).connect(dest);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Pouso do pulo: os dois pés no chão (mais forte quando cai de alto). */
  playLand(strength = 1) {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    if (this.playSample('fall', 0.22 * strength, 1.45)) return;
    this.playStep('shoe', true);
  }

  /** Corpo batendo no chão numa derrubada (o nocaute tem o seu próprio som). */
  playBodyFall(strength = 1) {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    this.playSample('fall', 0.55 * strength, 1.05);
  }

  playJump() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playSpecial() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const freqs = [330, 440, 554.37, 659.25];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const t0 = now + idx * 0.04;
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.4, t0 + 0.22);
      gain.gain.setValueAtTime(0.07, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(gain).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  playDaviSpecial(kind: 'hearts' | 'purple' | 'final') {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const freqs = kind === 'hearts' ? [440, 554, 660] : kind === 'purple' ? [160, 240, 360] : [220, 330, 660];
    freqs.forEach((frequency, index) => {
      const start = ctx.currentTime + index * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'final' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(frequency, start);
      osc.frequency.exponentialRampToValueAtTime(frequency * (kind === 'final' ? 0.55 : 1.6), start + 0.25);
      gain.gain.setValueAtTime(0.06, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      osc.connect(gain).connect(dest);
      osc.start(start);
      osc.stop(start + 0.31);
    });
  }

  playTransform() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.36);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  /** BOING de desenho animado (panela na cabeça, chinelada) */
  playBoing() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.55);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 22;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 40;
    lfo.connect(lfoGain).connect(osc.frequency);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.3, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(gain).connect(dest);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.62);
    lfo.stop(now + 0.62);
  }

  /** clique de câmera (flash da selfie) */
  playShutter() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    for (const [t0, f] of [[0, 3200], [0.07, 2100]] as const) {
      const dur = 0.05;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.2));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = f;
      const gain = ctx.createGain();
      gain.gain.value = 0.35;
      src.connect(filter).connect(gain).connect(dest);
      src.start(now + t0);
    }
  }

  playSplash() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const dur = 0.28;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter).connect(gain).connect(dest);
    src.start(now);
  }

  /** o boto: assobio que sobe e desce com estalinhos (som de golfinho, sintetizado) */
  playDolphin() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t0 = now + i * 0.16;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1800 + i * 300, t0);
      osc.frequency.exponentialRampToValueAtTime(4200 + i * 400, t0 + 0.07);
      osc.frequency.exponentialRampToValueAtTime(2200, t0 + 0.14);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      osc.connect(g).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.16);
    }
    // estalinhos
    for (let i = 0; i < 6; i++) {
      const t0 = now + 0.5 + i * 0.035;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(900, t0);
      g.gain.setValueAtTime(0.05, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.012);
      osc.connect(g).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.015);
    }
  }

  playBite() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.07);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playBless() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [784, 988, 1175, 1568].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + i * 0.06;
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.1, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
      osc.connect(gain).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  }

  playCountdown() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.07);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playRoundBell() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [523, 784].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.12;
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.15, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(gain).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  playFightBell() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [392, 523, 784].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.09;
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.17, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(gain).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  playKO() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    if (this.samples.has('fall')) setTimeout(() => this.playSample('fall', 0.9), 380);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.65);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + 0.72);
  }

  /** Eco do nocaute final: o mesmo impacto repetido mais baixo, como num estádio. */
  playKoEcho() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    [0.18, 0.36, 0.56].forEach((delay, i) => {
      setTimeout(() => {
        if (!this.playSample('hit_heavy', 0.55 / (i + 1.2))) {
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(120, now);
          osc.frequency.exponentialRampToValueAtTime(40, now + 0.3);
          gain.gain.setValueAtTime(0.18 / (i + 1), now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
          osc.connect(gain).connect(dest);
          osc.start(now);
          osc.stop(now + 0.34);
        }
      }, delay * 1000);
    });
  }

  playVictory() {
    const ctx = this.ensureContext();
    const dest = this.getSfxDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.09;
      osc.frequency.setValueAtTime(n, t0);
      gain.gain.setValueAtTime(0.14, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35);
      osc.connect(gain).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }
}

export const soundEngine = new SoundEngine();
