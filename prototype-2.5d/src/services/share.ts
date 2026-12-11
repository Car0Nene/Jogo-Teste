import { assetUrl } from '../assetUrl';

/**
 * Divulgação pelo WhatsApp: mensagens prontas, link do jogo e as artes de /promo.
 * O WhatsApp monta a prévia do link com as etiquetas og:* do index.html (imagem /promo/og.jpg).
 */

/** endereço público do jogo (o da página aberta, sem parâmetros) */
export function siteUrl(): string {
  try {
    // pasta da página aberta (o jogo mora em /Jogo-Teste/, não na raiz do domínio); sem parâmetros
    const u = new URL('.', location.href);
    u.search = '';
    u.hash = '';
    return u.toString();
  } catch {
    return 'https://car0nene.github.io/Jogo-Teste/';
  }
}

export interface ShareMessage {
  id: string;
  label: string;
  /** texto sem o link (o link vai no fim) */
  text: string;
}

export const SHARE_MESSAGES: ShareMessage[] = [
  {
    id: 'desafio',
    label: 'Desafio',
    text: '🥊 *FAMÍLIA FIGHTER* 🥊\nA família inteira virou lutador de videogame — e eu te desafio! 13 lutadores, golpes de família, Familialities e modo história.\nJoga direto no celular ou no PC, sem instalar nada:',
  },
  {
    id: 'convite',
    label: 'Convite',
    text: '👨‍👩‍👧‍👦 Bora sair na mão (no videogame)? Fizeram um jogo de luta com a nossa família: a Juraci com o chinelo, o Dadá indo pro culto, a voz fininha do Vinicius, os bebês de andador...\nAbre aqui e escolhe o seu lutador:',
  },
  {
    id: 'lancamento',
    label: 'Lançamento',
    text: '🔥 *SAIU A ATUALIZAÇÃO DO FAMÍLIA FIGHTER!* 🔥\n✅ 13 lutadores (Vinicius, Dadá, Alana e Mateus chegaram)\n✅ Familialities com reação de cada um\n✅ Modo história, arcade, treino e online\n▶️ Joga aqui:',
  },
];

export const messageWithLink = (m: ShareMessage, url = siteUrl()): string => `${m.text}\n${url}`;

/** abre o WhatsApp (app no celular, WhatsApp Web no PC) com a mensagem pronta */
export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function openWhatsApp(text: string): void {
  window.open(whatsappUrl(text), '_blank', 'noopener');
}

export const PROMO_IMAGES = {
  /** 1080×1920 — status do WhatsApp / stories */
  status: assetUrl('/promo/status.jpg'),
  /** 1080×1080 — imagem para mandar no grupo */
  quadrado: assetUrl('/promo/quadrado.jpg'),
  /** 1200×630 — prévia do link */
  og: assetUrl('/promo/og.jpg'),
};

/**
 * Compartilhamento nativo (celular): manda a arte junto com a mensagem quando o aparelho aceita arquivos.
 * Devolve false se o aparelho não tem compartilhamento nativo.
 */
export async function shareNative(text: string, withImage = true): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.share) return false;
  try {
    if (withImage && navigator.canShare) {
      const blob = await fetch(PROMO_IMAGES.quadrado).then((r) => (r.ok ? r.blob() : null));
      if (blob) {
        const file = new File([blob], 'familia-fighter.jpg', { type: 'image/jpeg' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text, title: 'Família Fighter' });
          return true;
        }
      }
    }
    await navigator.share({ title: 'Família Fighter', text });
    return true;
  } catch (e) {
    // cancelado pela pessoa também conta como tratado
    return (e as DOMException)?.name === 'AbortError';
  }
}

/** convite de sala online */
export const roomInviteText = (code: string, link: string): string =>
  `🥊 Bora uma luta no *Família Fighter*? Tô te esperando na sala *${code}*.\nToca no link para entrar direto:\n${link}`;
