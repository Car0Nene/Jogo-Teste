/**
 * Registro de erros local (sem servidor): guarda os últimos erros no aparelho para virarem um
 * relatório copiável em Ajustes → Sistema. Cobre erros de script, promessas rejeitadas, falhas
 * do laço do motor e quedas de tela do React. Nada sai do aparelho sem o jogador copiar.
 */
import { BUILD_ID, APP_VERSION } from '../version';

export interface ErrorEntry {
  t: number;
  source: 'window' | 'promise' | 'engine' | 'react' | 'audio' | 'net' | 'other';
  message: string;
  stack?: string;
  screen?: string;
  count: number;
}

const KEY = 'ff-error-log-v1';
const MAX = 40;
const listeners = new Set<() => void>();
let entries: ErrorEntry[] = load();

function load(): ErrorEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((e) => e && typeof e.message === 'string').slice(-MAX) : [];
  } catch {
    return [];
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries.slice(-MAX)));
  } catch {
    /* armazenamento cheio ou modo privado: fica só na memória */
  }
  listeners.forEach((fn) => fn());
}

const clip = (s: string | undefined, n: number) => (s && s.length > n ? `${s.slice(0, n)}…` : s);

export function reportError(source: ErrorEntry['source'], err: unknown, extra?: string) {
  const e = err instanceof Error ? err : null;
  const message = clip(`${extra ? `${extra}: ` : ''}${e ? `${e.name}: ${e.message}` : String(err)}`, 400) ?? 'erro';
  const stack = clip(e?.stack, 1500);
  const screen = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('.ff-app')?.dataset.screen : undefined;
  // o mesmo erro repetido (ex.: um quadro com falha 60x por segundo) vira um registro com contador
  const last = entries[entries.length - 1];
  if (last && last.message === message && last.source === source && Date.now() - last.t < 60_000) {
    last.count++;
    last.t = Date.now();
  } else {
    entries.push({ t: Date.now(), source, message, stack, screen, count: 1 });
    if (entries.length > MAX) entries = entries.slice(-MAX);
  }
  persist();
}

export const errorLog = {
  get entries(): readonly ErrorEntry[] {
    return entries;
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  clear() {
    entries = [];
    persist();
  },
  /** texto para colar numa conversa/issue: versão, aparelho e os erros */
  report(): string {
    const lines = [
      `Família Fighter ${APP_VERSION} (${BUILD_ID})`,
      `Aparelho: ${typeof navigator !== 'undefined' ? navigator.userAgent : '?'}`,
      `Tela: ${typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio}` : '?'}`,
      `Gerado: ${new Date().toISOString()}`,
      '',
    ];
    if (!entries.length) lines.push('Nenhum erro registrado.');
    for (const e of entries) {
      lines.push(`[${new Date(e.t).toISOString()}] (${e.source}${e.screen ? ` · ${e.screen}` : ''}${e.count > 1 ? ` · ${e.count}x` : ''}) ${e.message}`);
      if (e.stack) lines.push(e.stack.split('\n').slice(0, 6).map((l) => `    ${l.trim()}`).join('\n'));
    }
    return lines.join('\n');
  },
};

let installed = false;
/** Captura erros globais (chamar uma vez, no início). */
export function installErrorCapture() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (ev) => {
    // falha de carregamento de recurso (<img>, <audio>) não é erro de script
    if (!(ev instanceof ErrorEvent)) return;
    reportError('window', ev.error ?? ev.message);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    reportError('promise', ev.reason);
  });
}
