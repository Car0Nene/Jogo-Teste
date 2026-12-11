import type { FighterId } from './fighters';

/**
 * Lançamento oficial: convite pessoal para cada pessoa da família.
 * O link `?convite=<lutador>` abre o jogo direto na tela de convite (com o lutador dela pronto para jogar);
 * `?lancamento=1` abre o convite geral (para o grupo).
 */
export const LAUNCH_DATE_LABEL = '11 de dezembro de 2026';

export interface LaunchGuest {
  id: FighterId;
  /** nome como a família chama */
  name: string;
  feminino: boolean;
}

export const LAUNCH_GUESTS: LaunchGuest[] = [
  { id: 'juraci', name: 'Juraci', feminino: true },
  { id: 'dada', name: 'Dadá', feminino: false },
  { id: 'pedro', name: 'Pedro', feminino: false },
  { id: 'paula', name: 'Paula', feminino: true },
  { id: 'franciely', name: 'Franciely', feminino: true },
  { id: 'carlos', name: 'Carlos', feminino: false },
  { id: 'gabi', name: 'Gabi', feminino: true },
  { id: 'vinicius', name: 'Vinicius', feminino: false },
  { id: 'davi', name: 'Davi', feminino: false },
  { id: 'tainara', name: 'Tainara', feminino: true },
  { id: 'daniel', name: 'Daniel', feminino: false },
];

export type LaunchInvite = { kind: 'guest'; guest: LaunchGuest } | { kind: 'group' };

/** convite que veio no link (só lido uma vez, ao abrir o jogo) */
export function readLaunchInvite(search: string = typeof location !== 'undefined' ? location.search : ''): LaunchInvite | null {
  try {
    const q = new URLSearchParams(search);
    const id = q.get('convite');
    if (id) {
      const guest = LAUNCH_GUESTS.find((g) => g.id === id.toLowerCase());
      if (guest) return { kind: 'guest', guest };
    }
    if (q.has('lancamento') || id) return { kind: 'group' };
  } catch {
    /* sem convite */
  }
  return null;
}

/** link pessoal (ou do grupo, sem `guest`) a partir do endereço do jogo */
export function launchLink(base: string, guest?: LaunchGuest): string {
  const u = new URL(base);
  u.search = '';
  u.hash = '';
  if (guest) u.searchParams.set('convite', guest.id);
  else u.searchParams.set('lancamento', '1');
  return u.toString();
}

export function launchMessage(link: string, guest?: LaunchGuest): string {
  if (!guest) {
    return [
      '🏆🔥 *LANÇAMENTO OFICIAL — FAMÍLIA FIGHTER* 🔥🏆',
      '',
      'Hoje é o dia! O jogo de luta da nossa família está no ar. 🥊',
      '13 lutadores, Familialities, modo história, arcade, treino e online.',
      '',
      '👉 *Toque no cartão abaixo*: o jogo abre no convite. Toque em *INSTALAR O JOGO* (fica com ícone na tela e roda melhor) e depois é só jogar!',
      link,
    ].join('\n');
  }
  const conv = guest.feminino ? 'convidada' : 'convidado';
  const pronto = guest.feminino ? 'pronta' : 'pronto';
  return [
    `🏆 *${guest.name.toUpperCase()}, VOCÊ É ${conv.toUpperCase()} DE HONRA!* 🏆`,
    '',
    `Hoje é o *lançamento oficial do Família Fighter* — e ${guest.feminino ? 'a sua lutadora' : 'o seu lutador'} já está ${pronto} pra briga. 🥊`,
    '',
    '👉 *Toque no cartão abaixo:* o jogo abre no seu convite. Toque em *INSTALAR O JOGO* (fica com ícone na tela e roda melhor) e depois em JOGAR.',
    link,
  ].join('\n');
}
