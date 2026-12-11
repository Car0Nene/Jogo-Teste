/**
 * Igreja (Congregação Cristã no Brasil): quem da família é batizado e as falas/poderes ligados à fé.
 *
 * Tom: respeitoso e carinhoso. Ninguém "converte" ninguém na luta — o batizado cumprimenta com a
 * paz de Deus, ora, abençoa, convida para o culto e cita um versículo; quem não é batizado responde
 * do seu jeito (com humor), e fica por isso mesmo. Véu, hinos, Santa Ceia e o templo nunca viram
 * golpe, cenário ou piada.
 */
import type { FighterId } from './fighters';

/** Batizados na CCB. */
export const BATIZADOS: ReadonlySet<FighterId> = new Set<FighterId>(['juraci', 'carlos', 'paula', 'franciely', 'dada']);
export const isBatizado = (id: FighterId | string): boolean => BATIZADOS.has(id as FighterId);

/** Para o tratamento "irmão"/"irmã". */
const FEMININO: ReadonlySet<string> = new Set(['juraci', 'paula', 'franciely', 'gabi', 'tainara']);
export const isFeminino = (id: FighterId | string): boolean => FEMININO.has(id);
/** Rótulo do selo na seleção/extras. */
export const batizadoLabel = (id: FighterId | string) => (isFeminino(id) ? 'Batizada' : 'Batizado');

/** Oração: ajoelha (vulnerável), recebe a luz do céu e a pomba traz a bênção. */
export const PRAYER = {
  /** ajoelhado orando — se apanhar aqui, a oração é interrompida */
  startup: 1.0,
  active: 0.15,
  recovery: 0.85,
  /** duração da bênção (s) */
  buffDur: 8,
  /** dano causado ×1,2 e dano sofrido ×0,8 enquanto abençoado */
  atk: 1.2,
  def: 0.8,
  /** barra ganha ao completar a oração */
  meter: 15,
};

/** Falas (arquivo /assets/voice/igreja/<quem>/<chave>.mp3) com texto exato e duração (s). */
export type IgrejaKey =
  | 'paz_irmao'
  | 'paz_irma'
  | 'paz_amem'
  | 'gloria'
  | 'abencoe'
  | 'aleluia'
  | 'comunhao'
  | 'orar'
  | 'convite'
  | 'fairplay'
  | 'resposta'
  // variações pelo gênero de quem ouve (irmão/irmã, meu filho/minha filha)
  | 'comunhao_f'
  | 'fairplay_f'
  | 'fairplay_m';

type Line = { text: string; dur: number };
const common = (comunhao: string, orar: [string, number], convite: [string, number], fairplay: [string, number], d: number[]) =>
  ({
    paz_irmao: { text: 'A paz de Deus, irmão!', dur: d[0] },
    paz_irma: { text: 'A paz de Deus, irmã!', dur: d[1] },
    paz_amem: { text: 'Amém! A paz de Deus!', dur: d[2] },
    gloria: { text: 'Ó Glória!!', dur: d[3] },
    abencoe: { text: 'Deus abençoe!', dur: d[4] },
    aleluia: { text: 'Glória a Deus! Aleluuuia!', dur: d[5] },
    comunhao: { text: comunhao, dur: d[6] },
    orar: { text: orar[0], dur: orar[1] },
    convite: { text: convite[0], dur: convite[1] },
    fairplay: { text: fairplay[0], dur: fairplay[1] },
  }) as Record<string, Line>;

export const IGREJA_LINES: Record<string, Partial<Record<IgrejaKey, Line>>> = {
  juraci: common(
    'Entra na comunhão, meu filho!',
    ['Senhor, dá força pra essa velha aqui!', 1.9],
    ['Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei. Domingo tem culto, viu?', 5.2],
    ['Deus abençoe, irmão. Levanta, que a vó te ajuda.', 2.6],
    [1.8, 1.8, 1.9, 2.6, 1.0, 1.9, 1.4]
  ),
  carlos: common(
    'Entra na comunhão, rapaz!',
    ['Senhor, me dá força pra essa luta!', 2.0],
    ['Jesus disse: eu sou o caminho, a verdade e a vida. Domingo tem culto, aparece lá!', 4.7],
    ['Deus abençoe, irmão. Foi uma boa luta.', 2.5],
    [1.5, 1.3, 1.5, 0.9, 1.2, 1.7, 1.9]
  ),
  paula: common(
    'Entra na comunhão, criatura!',
    ['Senhor, segura minha mão nessa hora!', 2.6],
    ['O Senhor é o meu pastor, nada me faltará. Domingo tem culto, vem com a gente!', 6.0],
    ['Deus abençoe, irmã. Vem, que eu te ajudo a levantar.', 3.0],
    [1.6, 1.5, 1.7, 1.1, 1.3, 1.8, 1.9]
  ),
  franciely: common(
    'Entra na comunhão, vai!',
    ['Senhor, me dá paciência... e força!', 2.5],
    ['Deus é amor, viu? Domingo tem culto, aparece lá!', 2.7],
    ['Deus abençoe. Levanta, que ninguém se machucou.', 2.7],
    [1.5, 1.6, 1.8, 1.1, 1.1, 1.7, 1.5]
  ),
  // quem não é batizado responde ao convite do seu jeito (e a luta segue amiga)
  pedro: { resposta: { text: 'Tá bom, tá bom... domingo eu vou. Se não tiver churrasco!', dur: 3.4 } },
  daniel: { resposta: { text: 'Domingo? Mas domingo é dia de praia... tá, eu penso!', dur: 3.3 } },
  gabi: { resposta: { text: 'Ai, eu vou sim! Mas só se eu puder cantar!', dur: 3.5 } },
  tainara: { resposta: { text: 'Domingo eu vou, mas vou levar o arroz!', dur: 2.2 } },
  davi: { resposta: { text: 'Tá, eu vou! Depois do videogame!', dur: 2.5 } },
  // Dadá: batizado e homem de oração (também aparece como participação no golpe da Juraci)
  dada: {
    ...common(
      'Entra na comunhão, meu filho!',
      ['Senhor, dá força pra esse velho servo.', 2.35],
      ['Bem-aventurados os pacificadores. Domingo tem culto, vamos comigo?', 4.34],
      ['Deus abençoe, irmão. Levanta, que eu te ajudo.', 2.38],
      [1.33, 1.25, 1.33, 1.88, 1.91, 2.3, 1.54]
    ),
    gloria: { text: 'Ó Glória! Chão limpinho!', dur: 1.88 },
    abencoe: { text: 'Deus abençoe! A paz de Deus!', dur: 1.91 },
    comunhao_f: { text: 'Entra na comunhão, minha filha!', dur: 2.01 },
    fairplay_f: { text: 'Deus abençoe, irmã. Levanta, que eu te ajudo.', dur: 2.82 },
  },
};

/** Caminho público da fala. */
export const igrejaPath = (who: string, key: IgrejaKey) => `/assets/voice/igreja/${who}/${key}.mp3`;
/** Chave usada em playClip(who, …). */
export const igKey = (key: IgrejaKey) => `ig_${key}`;
export const igrejaDur = (who: string, key: IgrejaKey) => IGREJA_LINES[who]?.[key]?.dur ?? 2.5;

/** Bordões soltos (provocação/conversa) de quem é batizado. */
export const BORDOES: IgrejaKey[] = ['gloria', 'abencoe', 'aleluia'];

// variações por gênero de quem ouve (o motor escolhe sozinho: ver data/family.ts)
Object.assign(IGREJA_LINES.juraci!, {
  comunhao_f: { text: 'Entra na comunhão, minha filha!', dur: 1.72 },
  fairplay_f: { text: 'Deus abençoe, irmã. Levanta, que eu te ajudo.', dur: 2.56 },
});
Object.assign(IGREJA_LINES.carlos!, {
  comunhao_f: { text: 'Entra na comunhão, moça!', dur: 1.67 },
  fairplay_f: { text: 'Deus abençoe, irmã. Foi uma boa luta.', dur: 2.46 },
});
Object.assign(IGREJA_LINES.paula!, {
  fairplay_m: { text: 'Deus abençoe, irmão. Vem, que eu te ajudo a levantar.', dur: 3.29 },
});
