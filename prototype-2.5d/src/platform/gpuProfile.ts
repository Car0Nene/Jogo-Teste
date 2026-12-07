/**
 * Perfil de GPU: decide, ANTES de criar o WebGL, se o jogo roda no "modo leve".
 *
 * Modo leve = atlas menores, sem sombras em tempo real, sem antisserrilhado e canvas limitado
 * a ~720p (a TV/tela amplia). É o que mantém o jogo vivo no Edge do Xbox (o navegador do console
 * tem pouca memória de vídeo e derruba o contexto WebGL quando passa do limite) e em celulares fracos.
 *
 * Liga quando:
 *  - o aparelho é um Xbox (Edge do console);
 *  - a URL pede (?leve=1 liga e guarda, ?leve=0 desliga e guarda);
 *  - o jogador ligou nos Ajustes;
 *  - a placa de vídeo já reiniciou (contexto WebGL perdido) neste aparelho: na próxima abertura
 *    o jogo volta sozinho no modo leve.
 */
const KEY = 'familia-fighter-lite';
type Stored = 'on' | 'off' | 'auto-reset' | null;

function readStored(): Stored {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'on' || v === 'off' || v === 'auto-reset' ? v : null;
  } catch {
    return null;
  }
}

function writeStored(v: Stored) {
  try {
    if (v === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, v);
  } catch {
    /* modo privado: vale só nesta sessão */
  }
}

export function isXbox(): boolean {
  return typeof navigator !== 'undefined' && /Xbox/i.test(navigator.userAgent || '');
}

export type LiteReason = 'xbox' | 'url' | 'settings' | 'gpu-reset' | null;

function resolve(): { lite: boolean; reason: LiteReason } {
  if (typeof window === 'undefined') return { lite: false, reason: null };
  try {
    const q = new URLSearchParams(location.search).get('leve');
    if (q === '1') writeStored('on');
    else if (q === '0') writeStored('off');
  } catch {
    /* sem URL */
  }
  const stored = readStored();
  if (stored === 'off') return { lite: false, reason: null };
  if (stored === 'on') return { lite: true, reason: 'settings' };
  if (isXbox()) return { lite: true, reason: 'xbox' };
  if (stored === 'auto-reset') return { lite: true, reason: 'gpu-reset' };
  return { lite: false, reason: null };
}

const resolved = resolve();

/** Modo leve valendo nesta abertura do jogo (muda só ao recarregar). */
export const gpuProfile = {
  lite: resolved.lite,
  reason: resolved.reason,
  xbox: isXbox(),
  /** canvas máximo no modo leve: 1280x720 no console, um pouco mais no celular */
  liteMaxPixels: isXbox() ? 1280 * 720 : 1.4e6,
};

/** Preferência dos Ajustes: true/false fixa; null volta ao automático. Vale ao recarregar. */
export function setLitePreference(on: boolean | null) {
  writeStored(on === null ? null : on ? 'on' : 'off');
}

export function litePreference(): boolean | null {
  const s = readStored();
  return s === 'on' ? true : s === 'off' ? false : null;
}

/** A GPU reiniciou: a próxima abertura já vem no modo leve (a não ser que o jogador tenha desligado). */
export function markGpuReset() {
  const s = readStored();
  if (s === null) writeStored('auto-reset');
}

/** Recarrega o jogo no modo leve, direto no menu (botão do aviso de gráficos). */
export function reloadInLiteMode() {
  writeStored('on');
  try {
    const url = new URL(location.href);
    url.searchParams.set('nointro', '1');
    url.searchParams.delete('leve');
    location.replace(url.toString());
  } catch {
    location.reload();
  }
}
