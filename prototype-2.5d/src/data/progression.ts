/**
 * Conteúdo de progressão: conquistas, escada do Arcade com finais por lutador e lições do tutorial.
 * Os desafios de combo ficam em data/trials.ts.
 */
import type { FighterId } from './fighters';
import type { StageId } from './stages';

// --------------------------------------------------------------------------------------------
// Conquistas
// --------------------------------------------------------------------------------------------
export interface Achievement {
  id: string;
  icon: string;
  name: string;
  desc: string;
  /** escondida até liberar (só aparece "???") */
  secret?: boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'primeira_vitoria', icon: '🥇', name: 'Primeira de muitas', desc: 'Vença sua primeira luta.' },
  { id: 'tutorial', icon: '🎓', name: 'Aluno aplicado', desc: 'Termine o tutorial.' },
  { id: 'arcade', icon: '🏆', name: 'Campeão do domingo', desc: 'Termine o Arcade com qualquer lutador.' },
  { id: 'arcade_dificil', icon: '🔥', name: 'Sem dó da família', desc: 'Termine o Arcade no Difícil.' },
  { id: 'arcade_todos', icon: '👨‍👩‍👧‍👦', name: 'A família inteira', desc: 'Termine o Arcade com os 9 lutadores.' },
  { id: 'historia', icon: '📖', name: 'Almoço servido', desc: 'Termine o Modo História (libera lutadores secretos!).' },
  { id: 'perfeito', icon: '✨', name: 'Nem encostou', desc: 'Vença um round sem levar dano.' },
  { id: 'combo5', icon: '👊', name: 'Sequência de respeito', desc: 'Acerte um combo de 5 golpes.' },
  { id: 'contra', icon: '⚡', name: 'Na hora certa', desc: 'Acerte um contra-ataque.' },
  { id: 'especial10', icon: '💥', name: 'Barra cheia', desc: 'Solte 10 especiais.' },
  { id: 'oracao', icon: '🕊️', name: 'Bênção', desc: 'Ore durante uma luta (lutadores batizados).' },
  { id: 'escapou', icon: '🤸', name: 'Escorregadio', desc: 'Escape de um agarrão.' },
  { id: 'provocador', icon: '😜', name: 'Sem vergonha', desc: 'Provoque 10 vezes.' },
  { id: 'desafio1', icon: '🎯', name: 'Primeiro desafio', desc: 'Complete um desafio de combo.' },
  { id: 'desafios_lutador', icon: '🎯', name: 'Especialista', desc: 'Complete todos os desafios de um lutador.' },
  { id: 'desafios_todos', icon: '🏅', name: 'Mestre dos combos', desc: 'Complete todos os desafios de combo.' },
  { id: 'online', icon: '🌐', name: 'De casa em casa', desc: 'Vença uma luta online.' },
  { id: 'veterano', icon: '🎖️', name: 'Veterano', desc: 'Jogue 50 lutas.' },
  { id: 'todos_venceram', icon: '🧩', name: 'Cada um tem sua vez', desc: 'Vença ao menos uma luta com cada lutador.' },
  { id: 'humilhacao', icon: '😂', name: 'Termina ele!', desc: 'Aplique uma FAMILIALITY! no TERMINA ELE!', secret: true },
];

export const ACHIEVEMENT_BY_ID: Record<string, Achievement> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

// --------------------------------------------------------------------------------------------
// Arcade: escada de 5 lutas e final de cada lutador
// --------------------------------------------------------------------------------------------
export const ARCADE_LENGTH = 5;

/** cenário "de casa" de cada um (onde se luta contra ele no Arcade) */
export const HOME_STAGE: Record<FighterId, StageId> = {
  juraci: 'padaria',
  carlos: 'quintal',
  pedro: 'bar',
  daniel: 'praia',
  franciely: 'quintal',
  gabi: 'festa',
  paula: 'padaria',
  tainara: 'festa',
  davi: 'quintal',
  vinicius: 'festa',
  alana: 'praia',
  mateus: 'quintal',
  dada: 'quintal',
};

/** A chefe da família é a Vó Juraci; jogando com ela, quem fecha a escada é o Pedro. */
export function arcadeBoss(player: FighterId): FighterId {
  return player === 'juraci' ? 'pedro' : 'juraci';
}

/** Monta a escada: 4 adversários sorteados (sem repetir, sem o próprio) e o chefe no fim. */
export function buildArcadeLadder(player: FighterId, all: FighterId[], rnd: () => number = Math.random): FighterId[] {
  const boss = arcadeBoss(player);
  const pool = all.filter((id) => id !== player && id !== boss);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [...pool.slice(0, ARCADE_LENGTH - 1), boss];
}

export interface Ending {
  title: string;
  lines: string[];
}

/** Finais do Arcade — curtos, cômicos e com o parentesco certo. */
export const ENDINGS: Record<FighterId, Ending> = {
  juraci: {
    title: 'A matriarca invicta',
    lines: [
      'A Vó Juraci venceu a família inteira e ainda voltou para a padaria antes do bolo queimar.',
      'Desde então, quem quer revanche precisa primeiro lavar a louça do domingo.',
      'O Pedro já lavou três vezes. Ainda não ganhou nenhuma.',
    ],
  },
  carlos: {
    title: 'O genro campeão',
    lines: [
      'O Carlos venceu todo mundo e ganhou o direito de escolher a pizza do domingo.',
      'Escolheu calabresa. A Franciely escolheu outra. Ele concordou na hora.',
      'O sogro Pedro diz que foi sorte. A sogra Paula diz que foi a pizza.',
    ],
  },
  pedro: {
    title: 'O Monstrão da Resenha',
    lines: [
      'O Pedro levou o cinturão da família e comemorou no Bar da Simone.',
      'Prometeu à Paula que voltava cedo. Prometeu mesmo.',
      'A Gabi e o Davi ainda esperam ele cumprir a promessa do sorvete.',
    ],
  },
  daniel: {
    title: 'Partiu praia',
    lines: [
      'O Daniel venceu e levou a Tainara e o Doguinho para um fim de semana na praia.',
      'O Doguinho ganhou mais carinho que o campeão.',
      'Ninguém reclamou. Muito menos o Doguinho.',
    ],
  },
  franciely: {
    title: 'Casa em ordem',
    lines: [
      'A Franciely venceu a família toda e ainda organizou a casa inteira numa tarde.',
      'O Carlos até agora procura o controle remoto.',
      'A mãe, Paula, pediu dicas. O padrasto, Pedro, pediu silêncio.',
    ],
  },
  gabi: {
    title: 'Show da campeã',
    lines: [
      'A Gabi venceu cantando e virou a atração principal da festa da família.',
      'Teve show com o Super L e brigadeiro no final.',
      'O Davi pediu bis. Do brigadeiro.',
    ],
  },
  paula: {
    title: 'Nova regra da casa',
    lines: [
      'A Paula venceu e decretou: daqui para frente, quem perder lava a louça do domingo.',
      'O Pedro já foi buscar o avental.',
      'A sogra Juraci aprovou a regra — desde que não valha para ela.',
    ],
  },
  tainara: {
    title: 'Arroz para todos',
    lines: [
      'A Tainara ganhou de todo mundo e fez arroz para a família inteira.',
      'Ninguém reclamou: com a campeã não se discute.',
      'O Daniel repetiu duas vezes e disse que foi por educação.',
    ],
  },
  vinicius: {
    title: 'Próximo da fila',
    lines: [
      'O Vinicius venceu a família inteira e abriu uma barbearia no quintal.',
      'O Pedro ganhou um degradê, o Davi ganhou um moicano e o Carlos pediu "só aparar".',
      'A Gabi fez questão de ser a primeira cliente... de graça, claro.',
    ],
  },
  dada: {
    title: 'Já vou, Juraci!',
    lines: [
      'O Dadá venceu a família inteira sem perder a calma — nem a hora do culto.',
      'Quando a Juraci gritou "DADÁÁÁ!", ele já estava de terno, Bíblia debaixo do braço, na porta.',
      'Chegou no culto a tempo, agradeceu de joelhos e voltou para terminar de passar o rodo.',
    ],
  },
  mateus: {
    title: 'O campeão da soneca',
    lines: [
      'O Mateus venceu a família inteira sem sair do andador.',
      'Depois mamou, arrotou e dormiu no colo da bisa no meio da comemoração.',
      'O Carlos e a Franciely juram que ele puxou dos dois.',
    ],
  },
  alana: {
    title: 'Não quero ir embora!',
    lines: [
      'A Alana venceu a família inteira e ninguém conseguiu explicar como.',
      'Na hora de ir embora, fez a birra mais poderosa da história do domingo.',
      'Resultado: todo mundo ficou mais uma hora. O Daniel e a Tainara agradecem.',
    ],
  },
  davi: {
    title: 'Missão cumprida',
    lines: [
      'O Davi venceu a família toda e ganhou uma tarde inteira de videogame.',
      'O pai e a mãe deixaram... depois da lição de casa.',
      'As irmãs juram que deixaram ele ganhar. Ninguém acredita.',
    ],
  },
};

// --------------------------------------------------------------------------------------------
// Tutorial: lições curtas no treino (Carlos contra o boneco)
// --------------------------------------------------------------------------------------------
export type GlyphButton = 'light' | 'heavy' | 'special' | 'subSpecial' | 'jump' | 'grab' | 'guard';

export interface Lesson {
  id: string;
  title: string;
  /** texto com {light} {heavy} {special} {grab} {guard} {jump} {down} {fwd} {back} trocados pelos ícones da entrada */
  text: string;
  /** concluída quando o treino marca este item como feito */
  done: string;
  /** o boneco precisa atacar (contra-ataque) */
  dummy?: 'cpu' | 'stand';
  optional?: boolean;
}

export const TUTORIAL_FIGHTER: FighterId = 'carlos';
export const TUTORIAL_OPPONENT: FighterId = 'juraci';

export const LESSONS: Lesson[] = [
  { id: 'walk', title: 'Andar', text: 'Ande para a frente e para trás com {fwd} / {back}.', done: 'walk' },
  { id: 'jump', title: 'Pular', text: 'Pule com {jump}. Segure uma direção para pular para o lado.', done: 'jump' },
  { id: 'crouch', title: 'Agachar', text: 'Segure {down} para agachar.', done: 'crouch' },
  { id: 'guard', title: 'Defender', text: 'Segure {back} (ou {guard}) para defender. Agachado, defende golpes baixos.', done: 'guard' },
  { id: 'light', title: 'Golpe leve', text: 'Acerte a Vó com o golpe leve: {light}. É rápido e começa as sequências.', done: 'light' },
  { id: 'heavy', title: 'Golpe forte', text: 'Agora o forte: {heavy}. Mais lento, mas empurra longe.', done: 'heavy' },
  { id: 'low', title: 'Golpe baixo', text: 'Agachado + leve: {down} + {light}. Só se defende agachado.', done: 'lowLight' },
  { id: 'chain', title: 'Sequência', text: 'Combo de 3: {light}, {light}, {heavy} — aperte o próximo quando o golpe acertar.', done: 'chainHeavy' },
  { id: 'grab', title: 'Agarrão', text: 'Bem perto, agarre com {grab}. Não dá para defender!', done: 'grab' },
  { id: 'special', title: 'Especial', text: 'Barra cheia: solte o especial com {special}. Meia barra: {down} + {special}.', done: 'special' },
  { id: 'counter', title: 'Contra-ataque', text: 'A Vó vai atacar. Acerte ela bem no começo do golpe dela para um CONTRA-ATAQUE.', done: 'counter', dummy: 'cpu', optional: true },
];
