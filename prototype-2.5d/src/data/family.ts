/**
 * Parentesco da família — fonte única para falas, diálogos e testes.
 *
 * Juraci e Dadá: avós (pais do Pedro, sogros da Paula).
 * Pedro e Paula: casados. Pedro é pai da Gabi e do Davi e padrasto da Franciely.
 * Paula é mãe da Franciely, da Gabi e do Davi, e tia da Tainara.
 * Carlos: marido da Franciely (genro do Pedro e da Paula, cunhado da Gabi e do Davi).
 * Vinicius: namorado da Gabi (genro de Pedro e Paula, cunhado de Franciely e Davi).
 * Tainara: sobrinha da Paula (prima da Franciely, da Gabi e do Davi). Daniel é marido dela.
 */
import type { FighterId } from './fighters';

const MALE: ReadonlySet<string> = new Set(['pedro', 'carlos', 'daniel', 'davi', 'dada', 'vinicius', 'mateus']);
export const isMale = (id: FighterId | string) => MALE.has(id);

/** Como A se refere a B (o que B é de A). Ex.: KIN.carlos.paula = 'sogra'. */
export const KIN: Record<FighterId, Record<FighterId, string>> = {
  juraci: { juraci: 'eu', pedro: 'filho', paula: 'nora', gabi: 'neta', davi: 'neto', franciely: 'neta (de criação)', carlos: 'marido da neta', tainara: 'sobrinha da nora', daniel: 'marido da sobrinha da nora', vinicius: 'namorado da neta', alana: 'filha da sobrinha da nora', mateus: 'bisneto', dada: 'marido' },
  pedro: { pedro: 'eu', juraci: 'mãe', paula: 'esposa', gabi: 'filha', davi: 'filho', franciely: 'enteada', carlos: 'genro', tainara: 'sobrinha', daniel: 'marido da sobrinha', vinicius: 'genro (namorado da Gabi)', alana: 'sobrinha-neta', mateus: 'neto', dada: 'pai' },
  paula: { paula: 'eu', juraci: 'sogra', pedro: 'marido', gabi: 'filha', davi: 'filho', franciely: 'filha', carlos: 'genro', tainara: 'sobrinha', daniel: 'marido da sobrinha', vinicius: 'genro (namorado da Gabi)', alana: 'sobrinha-neta', mateus: 'neto', dada: 'sogro' },
  franciely: { franciely: 'eu', juraci: 'vó (avó do padrasto)', pedro: 'padrasto', paula: 'mãe', gabi: 'irmã', davi: 'irmão', carlos: 'marido', tainara: 'prima', daniel: 'marido da prima', vinicius: 'cunhado', alana: 'priminha', mateus: 'filho', dada: 'avô' },
  gabi: { gabi: 'eu', juraci: 'avó', pedro: 'pai', paula: 'mãe', franciely: 'irmã', davi: 'irmão', carlos: 'cunhado', tainara: 'prima', daniel: 'marido da prima', vinicius: 'namorado', alana: 'priminha', mateus: 'sobrinho', dada: 'avô' },
  davi: { davi: 'eu', juraci: 'avó', pedro: 'pai', paula: 'mãe', franciely: 'irmã', gabi: 'irmã', carlos: 'cunhado', tainara: 'prima', daniel: 'marido da prima', vinicius: 'cunhado', alana: 'priminha', mateus: 'sobrinho', dada: 'avô' },
  carlos: { carlos: 'eu', franciely: 'esposa', paula: 'sogra', pedro: 'sogro', juraci: 'vó da esposa', gabi: 'cunhada', davi: 'cunhado', tainara: 'prima da esposa', daniel: 'marido da prima da esposa', vinicius: 'concunhado', alana: 'priminha da esposa', mateus: 'filho', dada: 'avô da esposa' },
  tainara: { tainara: 'eu', paula: 'tia', pedro: 'tio', franciely: 'prima', gabi: 'prima', davi: 'primo', daniel: 'marido', carlos: 'marido da prima', juraci: 'sogra da tia', vinicius: 'namorado da prima', alana: 'filha', mateus: 'filho da prima', dada: 'tio-avô' },
  vinicius: { vinicius: 'eu', gabi: 'namorada', pedro: 'sogro', paula: 'sogra', franciely: 'cunhada', davi: 'cunhado', juraci: 'vó da namorada', carlos: 'concunhado', tainara: 'prima da namorada', daniel: 'marido da prima da namorada', alana: 'priminha da namorada', mateus: 'sobrinho da namorada', dada: 'avô da namorada' },
  alana: { alana: 'eu', tainara: 'mamãe', daniel: 'papai', paula: 'tia-avó', pedro: 'tio-avô', franciely: 'prima', gabi: 'prima', davi: 'primo', carlos: 'marido da prima', juraci: 'vó da família', vinicius: 'namorado da prima', mateus: 'priminho', dada: 'bisavô da família' },
  mateus: { mateus: 'eu', carlos: 'papai', franciely: 'mamãe', pedro: 'vovô', paula: 'vovó', juraci: 'bisa', gabi: 'tia', davi: 'tio', tainara: 'prima da mamãe', daniel: 'marido da prima da mamãe', vinicius: 'namorado da tia', alana: 'priminha', dada: 'bisavô' },
  dada: { dada: 'eu', juraci: 'esposa', pedro: 'filho', paula: 'nora', franciely: 'neta', gabi: 'neta', davi: 'neto', carlos: 'marido da neta', tainara: 'sobrinha da nora', daniel: 'marido da sobrinha da nora', vinicius: 'namorado da neta', alana: 'bisneta da família', mateus: 'bisneto' },
  daniel: { daniel: 'eu', tainara: 'esposa', paula: 'tia da esposa', pedro: 'tio da esposa', franciely: 'prima da esposa', gabi: 'prima da esposa', davi: 'primo da esposa', carlos: 'marido da prima', juraci: 'vó da família', vinicius: 'namorado da prima da esposa', alana: 'filha', mateus: 'filho da prima da esposa', dada: 'tio-avô da esposa' },
};

/**
 * Falas gravadas que usam um tratamento (vó, filho, menino, irmão, "tio"...) ou falam com alguém
 * pelo nome: só tocam contra quem faz sentido. Chave: "<quem>:<clipe>". Sem regra = serve pra todos.
 */
type Rule = (opp: FighterId) => boolean;
const only = (...ids: FighterId[]): Rule => (opp) => ids.includes(opp);
const not = (...ids: FighterId[]): Rule => (opp) => !ids.includes(opp);
const male: Rule = (opp) => isMale(opp);
const female: Rule = (opp) => !isMale(opp);

export const AUDIENCE: Record<string, Rule> = {
  // Juraci
  'juraci:cast_taunt': only('carlos', 'daniel', 'davi'), // "Menino, eu já criei filho mais brabo que você!"
  'juraci:cast_taunt2': not('pedro', 'paula'), // "...a vó vai te ensinar" (filho e nora não chamam de vó)
  'juraci:cast_win': male, // "...meu filho."
  'juraci:cast_win3': male, // "Respeita a cozinheira, meu filho..."
  'juraci:chinelo': male, // "Vem cá, menino!"
  'juraci:chinelo_f': female,
  'juraci:ig_comunhao': male, // "...meu filho!"
  'juraci:ig_comunhao_f': female,
  'juraci:ig_fairplay': male, // "Deus abençoe, irmão..."
  'juraci:ig_fairplay_f': female,
  // Carlos
  'carlos:pizzaAmor': only('juraci'), // "Foi mal, vó. Te amo..."
  'carlos:ig_comunhao': male, // "...rapaz!"
  'carlos:ig_comunhao_f': female,
  'carlos:ig_fairplay': male,
  'carlos:ig_fairplay_f': female,
  // Paula
  'paula:cast_win2': male, // "...fica quietinho."
  'paula:ig_fairplay': female, // "Deus abençoe, irmã..."
  'paula:ig_fairplay_m': male,
  'paula:bar': only('pedro'), // vitória: "Pedro! Bar Simone!..."
  // Pedro (áudios reais)
  'pedro:sufoco': only('daniel'), // "Dani do céu!..."
  'pedro:naoDaTempo': only('davi', 'carlos'), // "Hoje ainda, filho?..."
  'pedro:tiaPaula': only('tainara', 'daniel'), // "...a tia Paula tá gastando demais"
  'pedro:musicaPaula': not('paula'), // fala da Paula em terceira pessoa
  'pedro:drink': only('tainara', 'daniel'), // "O tio pode tomar cerveja hoje?"
  'pedro:lancaMusica': only('carlos'), // "Carlos, lança uma música aí"
  'pedro:dirigir': only('daniel'),
  'pedro:vozGabi': only('gabi'),
  // Franciely
  'franciely:cuidar': only('carlos'), // vitória: "Carlos, ainda não acabou..."
  // Davi
  'davi:cast_ko3': male, // "Mãe! Ele tá roubando!"
  'gabi:cast_ko5': male, // "Mãe! Ele me derrubou!"
  'pedro:cast_win5': male, // "Isso é experiência, meu filho!"
  // Daniel (áudios reais)
  'daniel:acai': only('pedro'),
  'daniel:coxinha': only('pedro'),
  // dez/2026: falas com alvo certo
  'juraci:cast_taunt6': only('dada'), // "DADÁ! Você vai apanhar aqui e depois vai lavar o quintal..."
  'juraci:cast_win6': only('dada'), // "...vai tirar o lixo, Dadá..."
  'dada:cast_taunt8': only('juraci'), // "Juraci, depois da luta eu lavo a louça..."
  'daniel:cast_taunt6': only('pedro'), // "Olha o boto, Pedro!"
  'daniel:cast_win6': only('pedro'), // "...você vai ter que ver o boto, Pedro!"
  'pedro:cast_ko6': only('daniel'), // "Tá bom, Daniel... mostra o boto..."
  // Tainara
  'tainara:danielTrabalhar': only('daniel'), // "...Nem pensar, Daniel!"
};

/** A fala <quem>:<clipe> combina com este adversário? */
export function fitsAudience(who: string, key: string, opp: FighterId | undefined): boolean {
  if (!opp) return true;
  const rule = AUDIENCE[`${who}:${key}`];
  return rule ? rule(opp) : true;
}

/** Versão por gênero do adversário, quando existe (ex.: chinelo → chinelo_f contra mulher). */
export function genderedKey(who: string, key: string, opp: FighterId | undefined, has: (k: string) => boolean): string {
  if (!opp) return key;
  if (!isMale(opp) && has(`${key}_f`) && fitsAudience(who, `${key}_f`, opp)) return `${key}_f`;
  if (isMale(opp) && has(`${key}_m`) && fitsAudience(who, `${key}_m`, opp)) return `${key}_m`;
  return key;
}
