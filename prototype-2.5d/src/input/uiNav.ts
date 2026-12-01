/**
 * Navegação de interface por controle e setas (estilo console): uma camada única para todas as telas.
 *
 * - Setas / WASD / direcional / analógico movem o foco para o botão mais próximo naquela direção
 *   (navegação espacial), dentro da camada ativa — o modal aberto mais recente ou a tela atual.
 * - A/✕ confirma (clica no item em foco) · B/○ volta (Esc) · Start confirma fora da luta
 * - LB/RB (L1/R1) trocam de aba: clicam em `[data-ff-tab-prev]` / `[data-ff-tab-next]`
 * - Na luta, o controle é do motor (GameEngine.pollGamepadInput); aqui só quando há uma camada aberta
 *   (pausa, fim de luta, ajustes).
 *
 * Telas que tratam as próprias teclas marcam a raiz com `data-ff-nav="own"`: o controle vira teclas
 * sintéticas para elas (Enter, Esc, setas) e a navegação espacial não interfere.
 * "Voltar" (Esc / B) clica no `[data-ff-back]` da camada, se nenhuma tela tratou o Esc antes.
 * O item que recebe o foco ao abrir é o `[data-ff-autofocus]` (senão, o primeiro da camada).
 */
import { platform } from '../platform/platform';
import { PAD, connectedPads } from './gamepad';

export type NavDir = 'up' | 'down' | 'left' | 'right';

const FOCUSABLE = [
  'button:not([disabled])',
  'a[href]',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[data-ff-focus]',
].join(',');

const KEY_DIR: Record<string, NavDir> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};
const DIR_KEY: Record<NavDir, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

/** repetição ao segurar a direção (ms) */
const REPEAT_DELAY = 380;
const REPEAT_RATE = 115;
const STICK_ENTER = 0.55;
const STICK_EXIT = 0.35;

let synthesizing = false;

// ---------------------------------------------------------------------------------------------
// Camadas e candidatos
// ---------------------------------------------------------------------------------------------
function isVisible(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.closest('[inert],[aria-hidden="true"]')) return false;
  const rects = el.getClientRects();
  if (!rects.length) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const style = getComputedStyle(el);
  return style.visibility !== 'hidden' && style.pointerEvents !== 'none' && Number(style.opacity) > 0.05;
}

/** Camada ativa: o último `[data-ff-layer]` visível (modais), senão a raiz do app. */
export function activeLayer(): HTMLElement | null {
  const layers = Array.from(document.querySelectorAll<HTMLElement>('[data-ff-layer]')).filter((l) => l.getClientRects().length > 0);
  if (layers.length) {
    // prioridade explícita (data-ff-layer="2") e, no empate, o que vem depois no documento
    let best = layers[0];
    let bestP = Number(best.dataset.ffLayer) || 1;
    for (const l of layers) {
      const p = Number(l.dataset.ffLayer) || 1;
      if (p >= bestP) {
        best = l;
        bestP = p;
      }
    }
    return best;
  }
  return document.querySelector<HTMLElement>('.ff-app');
}

function candidates(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    if (el.dataset.ffSkip !== undefined) return false;
    // dentro de outra camada (modal aninhado que não é o ativo)
    const layer = el.closest('[data-ff-layer]');
    if (layer && layer !== root && root.contains(layer)) return false;
    return isVisible(el);
  });
}

function preferred(root: HTMLElement, items: HTMLElement[]): HTMLElement | null {
  const auto = root.querySelector<HTMLElement>('[data-ff-autofocus]');
  if (auto && items.includes(auto)) return auto;
  return items[0] ?? null;
}

function setNavMode(on: boolean) {
  const root = document.documentElement;
  if (on) root.dataset.ffnav = '1';
  else delete root.dataset.ffnav;
}

export function focusEl(el: HTMLElement) {
  setNavMode(true);
  try {
    el.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
  } catch {
    el.focus();
  }
  el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}

/** Move o foco na direção. Retorna false quando não há para onde ir. */
export function moveFocus(dir: NavDir): boolean {
  const root = activeLayer();
  if (!root) return false;
  const items = candidates(root);
  if (!items.length) return false;
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || cur === document.body || !items.includes(cur)) {
    const p = preferred(root, items);
    if (p) focusEl(p);
    return Boolean(p);
  }
  // primeiro dentro do grupo do item atual (grade de lutadores, faixa de cenários, abas);
  // só sai do grupo quando não há vizinho naquela direção
  const group = cur.closest<HTMLElement>('[data-ff-group]');
  if (group && root.contains(group)) {
    const inGroup = items.filter((el) => group.contains(el));
    const near = nearest(cur, inGroup, dir) ?? (group.dataset.ffGroup === 'wrap' ? wrapTarget(cur, inGroup, dir) : null);
    if (near) {
      focusEl(near);
      return true;
    }
  }
  const best = nearest(cur, items, dir);
  if (!best) return false;
  focusEl(best);
  return true;
}

/** Grupo com volta (estilo arcade): sem vizinho, vai para a outra ponta da mesma linha/coluna. */
function wrapTarget(cur: HTMLElement, items: HTMLElement[], dir: NavDir): HTMLElement | null {
  const a = cur.getBoundingClientRect();
  const horizontal = dir === 'left' || dir === 'right';
  const sameLine = items.filter((el) => {
    if (el === cur) return false;
    const b = el.getBoundingClientRect();
    return horizontal ? b.top < a.bottom - 2 && b.bottom > a.top + 2 : b.left < a.right - 2 && b.right > a.left + 2;
  });
  if (!sameLine.length) return null;
  const key = (el: HTMLElement) => {
    const b = el.getBoundingClientRect();
    return horizontal ? b.left : b.top;
  };
  sameLine.sort((x, y) => key(x) - key(y));
  return dir === 'right' || dir === 'down' ? sameLine[0] : sameLine[sameLine.length - 1];
}

function nearest(cur: HTMLElement, items: HTMLElement[], dir: NavDir): HTMLElement | null {
  const a = cur.getBoundingClientRect();
  const acx = a.left + a.width / 2;
  const acy = a.top + a.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const el of items) {
    if (el === cur || el.contains(cur) || cur.contains(el)) continue;
    const b = el.getBoundingClientRect();
    const bcx = b.left + b.width / 2;
    const bcy = b.top + b.height / 2;
    let primary: number;
    let ortho: number;
    if (dir === 'right' || dir === 'left') {
      if (dir === 'right' ? bcx <= acx + 1 : bcx >= acx - 1) continue;
      primary = dir === 'right' ? b.left - a.right : a.left - b.right;
      ortho = Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom));
      if (ortho === 0) ortho = Math.abs(bcy - acy) * 0.1;
    } else {
      if (dir === 'down' ? bcy <= acy + 1 : bcy >= acy - 1) continue;
      primary = dir === 'down' ? b.top - a.bottom : a.top - b.bottom;
      ortho = Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right));
      if (ortho === 0) ortho = Math.abs(bcx - acx) * 0.1;
    }
    const score = Math.max(0, primary) + ortho * 2.2 + Math.max(0, -primary) * 0.5;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

/** Confirma: clica no item em foco (ou foca o primeiro, se nada estiver em foco). */
export function confirmFocus(): boolean {
  const root = activeLayer();
  if (!root) return false;
  const cur = document.activeElement as HTMLElement | null;
  if (cur && cur !== document.body && root.contains(cur) && isVisible(cur)) {
    if (cur instanceof HTMLInputElement && /^(text|email|password|search|number|tel|url)$/.test(cur.type)) {
      // abre o teclado do sistema (celular / Steam Deck) no campo
      cur.focus();
      cur.select?.();
      return true;
    }
    cur.click();
    return true;
  }
  const items = candidates(root);
  const p = preferred(root, items);
  if (p) {
    focusEl(p);
    return true;
  }
  return false;
}

/** Voltar: clica no `[data-ff-back]` da camada ativa. */
export function goBack(): boolean {
  const root = activeLayer();
  const back = root?.querySelector<HTMLElement>('[data-ff-back]');
  if (back && isVisible(back)) {
    back.click();
    return true;
  }
  return false;
}

function clickTab(which: 'prev' | 'next'): boolean {
  const root = activeLayer();
  const el = root?.querySelector<HTMLElement>(which === 'prev' ? '[data-ff-tab-prev]' : '[data-ff-tab-next]');
  if (el && isVisible(el)) {
    el.click();
    return true;
  }
  return false;
}

/** Ajusta um controle deslizante em foco (volume etc.) pelas setas laterais. */
function nudgeRange(el: HTMLInputElement, dir: NavDir): boolean {
  if (el.type !== 'range' || (dir !== 'left' && dir !== 'right')) return false;
  const step = Number(el.step) || 1;
  const min = el.min === '' ? 0 : Number(el.min);
  const max = el.max === '' ? 100 : Number(el.max);
  const span = max - min;
  const inc = span / step > 40 ? span / 20 : step; // passos grossos em faixas finas
  const next = Math.min(max, Math.max(min, Number(el.value) + (dir === 'right' ? inc : -inc)));
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, String(next));
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

function ownsKeys(): boolean {
  const root = activeLayer();
  if (!root) return false;
  if (root.dataset.ffNav === 'own') return true;
  // tela atual (sem modal) que trata as próprias teclas
  return Boolean(root.querySelector('[data-ff-nav="own"]') && !root.hasAttribute('data-ff-layer'));
}

function isTyping(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  return el instanceof HTMLInputElement && !/^(range|checkbox|radio|button|submit|reset|color)$/.test(el.type);
}

let fightProbe: () => boolean = () => false;
/** O App informa se o motor está com a luta na tela (vale mesmo se a luta começou por fora do menu). */
export function setFightProbe(fn: () => boolean) {
  fightProbe = fn;
}

/** Na luta sem camada aberta, o controle e as setas pertencem ao motor. */
function uiActive(): boolean {
  const app = document.querySelector<HTMLElement>('.ff-app');
  const screen = app?.dataset.screen;
  const fighting = screen === 'fight' || screen === 'onlineGuest' || fightProbe();
  if (!fighting) return true;
  return Boolean(document.querySelector('[data-ff-layer]'));
}

function synth(code: string): boolean {
  const target = (document.activeElement as HTMLElement | null) ?? document.body;
  const key = code === 'Enter' ? 'Enter' : code === 'Escape' ? 'Escape' : code;
  const ev = new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true });
  synthesizing = true;
  try {
    target.dispatchEvent(ev);
  } finally {
    synthesizing = false;
  }
  target.dispatchEvent(new KeyboardEvent('keyup', { code, key, bubbles: true, cancelable: true }));
  return ev.defaultPrevented;
}

// ---------------------------------------------------------------------------------------------
// Ações (comuns a teclado sintético do controle)
// ---------------------------------------------------------------------------------------------
type NavAction = NavDir | 'confirm' | 'back' | 'tabPrev' | 'tabNext';

export function performPadAction(action: NavAction) {
  if (!uiActive()) return;
  if (action === 'confirm') {
    if (synth('Enter')) return;
    confirmFocus();
    return;
  }
  if (action === 'back') {
    if (synth('Escape')) return;
    goBack();
    return;
  }
  if (action === 'tabPrev' || action === 'tabNext') {
    if (synth(action === 'tabPrev' ? 'PageUp' : 'PageDown')) return;
    clickTab(action === 'tabPrev' ? 'prev' : 'next');
    return;
  }
  // telas com teclas próprias recebem a seta; nas demais (e na luta, onde as setas são do motor)
  // a direção move o foco direto
  if (ownsKeys()) {
    synth(DIR_KEY[action]);
    return;
  }
  const cur = document.activeElement;
  if (cur instanceof HTMLInputElement && nudgeRange(cur, action)) return;
  moveFocus(action);
}

// ---------------------------------------------------------------------------------------------
// Instalação: teclado + leitura do controle
// ---------------------------------------------------------------------------------------------
let installed = false;

export function installUiNav() {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  // teclado real: setas movem o foco onde nenhuma tela tratou; Esc volta
  document.addEventListener('keydown', (e) => {
    if (synthesizing || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!uiActive()) return;
    const dir = KEY_DIR[e.code];
    if (dir) {
      if (isTyping(e.target as Element)) return;
      if (ownsKeys()) return;
      const cur = document.activeElement;
      if (cur instanceof HTMLInputElement && cur.type === 'range' && (dir === 'left' || dir === 'right')) return; // nativo
      if (moveFocus(dir)) e.preventDefault();
      return;
    }
    if (e.code === 'Escape') {
      // espera as telas tratarem o Esc (elas escutam na janela, depois do documento)
      window.setTimeout(() => {
        if (!e.defaultPrevented) goBack();
      }, 0);
    } else if (e.code === 'Tab') {
      setNavMode(true);
    }
  });
  // mouse ou toque: some o anel de foco de navegação
  window.addEventListener('pointerdown', () => setNavMode(false), { capture: true, passive: true });

  // ao trocar de tela ou abrir/fechar um modal, o foco vai para o item principal da camada nova
  // (Enter / A já funcionam sem precisar apertar uma direção antes). No toque não mexe no foco.
  let pendingFocus = 0;
  const ensureFocus = () => {
    pendingFocus = 0;
    if (platform.state.inputMode === 'touch' || !uiActive()) return;
    const root = activeLayer();
    if (!root) return;
    const cur = document.activeElement as HTMLElement | null;
    if (cur && cur !== document.body && root.contains(cur) && isVisible(cur)) return;
    const p = preferred(root, candidates(root));
    if (!p || isTyping(p)) return;
    try {
      p.focus({ preventScroll: true });
    } catch {
      /* ok */
    }
  };
  new MutationObserver(() => {
    if (!pendingFocus) pendingFocus = window.setTimeout(ensureFocus, 60);
  }).observe(document.body, { childList: true, subtree: true });

  // controle
  const held: Partial<Record<NavAction, number>> = {};
  /** quadros lidos desde que a direção foi apertada (com o jogo pesado, tempo sozinho repetiria cedo demais) */
  const heldTicks: Partial<Record<NavAction, number>> = {};
  const stick = { up: false, down: false, left: false, right: false };
  let wasDown: Record<number, boolean> = {};
  let raf = 0;

  // camada nova (fim de luta, pausa, modal): ignora o "confirmar" por um instante, para quem ainda
  // está apertando A na luta não clicar em "Revanche" sem querer
  let lastLayer: HTMLElement | null = null;
  let layerSince = 0;
  const CONFIRM_GUARD_MS = 450;

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    // testes: contador de leituras, para apertar o botão por quadros e não por tempo
    if (import.meta.env.DEV) (window as unknown as { __ffNavTicks?: number }).__ffNavTicks = ((window as unknown as { __ffNavTicks?: number }).__ffNavTicks ?? 0) + 1;
    const pads = connectedPads();
    if (!pads.length) {
      wasDown = {};
      for (const k of Object.keys(held)) delete held[k as NavAction];
      return;
    }
    const layer = activeLayer();
    if (layer !== lastLayer) {
      lastLayer = layer;
      layerSince = now;
    }
    // qualquer controle navega os menus (o 2º controle também, no versus)
    const btn = (i: number) => pads.some((gp) => Boolean(gp.buttons?.[i]?.pressed));
    const ax = pads.reduce((v, gp) => (Math.abs(gp.axes?.[0] ?? 0) > Math.abs(v) ? gp.axes[0] : v), 0);
    const ay = pads.reduce((v, gp) => (Math.abs(gp.axes?.[1] ?? 0) > Math.abs(v) ? gp.axes[1] : v), 0);
    stick.left = stick.left ? ax < -STICK_EXIT : ax < -STICK_ENTER;
    stick.right = stick.right ? ax > STICK_EXIT : ax > STICK_ENTER;
    stick.up = stick.up ? ay < -STICK_EXIT : ay < -STICK_ENTER;
    stick.down = stick.down ? ay > STICK_EXIT : ay > STICK_ENTER;

    const active = uiActive();
    // direções com repetição
    const dirs: [NavDir, boolean][] = [
      ['up', btn(PAD.UP) || stick.up],
      ['down', btn(PAD.DOWN) || stick.down],
      ['left', btn(PAD.LEFT) || stick.left],
      ['right', btn(PAD.RIGHT) || stick.right],
    ];
    for (const [dir, down] of dirs) {
      if (!down) {
        delete held[dir];
        delete heldTicks[dir];
        continue;
      }
      const since = held[dir];
      heldTicks[dir] = (heldTicks[dir] ?? 0) + 1;
      if (since === undefined) {
        held[dir] = now;
        if (active) {
          platform.noteGamepad();
          performPadAction(dir);
        }
      } else if (now - since >= REPEAT_DELAY && (heldTicks[dir] ?? 0) >= 6) {
        held[dir] = now - REPEAT_DELAY + REPEAT_RATE;
        if (active) performPadAction(dir);
      }
    }
    // botões: só na borda de subida
    const edges: [number, NavAction][] = [
      [PAD.A, 'confirm'],
      [PAD.START, 'confirm'],
      [PAD.B, 'back'],
      [PAD.LB, 'tabPrev'],
      [PAD.RB, 'tabNext'],
    ];
    for (const [i, action] of edges) {
      const down = btn(i);
      if (down && !wasDown[i] && active && !(action === 'confirm' && now - layerSince < CONFIRM_GUARD_MS)) {
        // na luta, Start é a pausa do motor (não confirma o menu de pausa por cima)
        const fighting = /^(fight|onlineGuest)$/.test(document.querySelector<HTMLElement>('.ff-app')?.dataset.screen ?? '') || fightProbe();
        if (!(i === PAD.START && fighting)) {
          platform.noteGamepad();
          performPadAction(action);
        }
      }
      wasDown[i] = down;
    }
  };
  raf = requestAnimationFrame(tick);
  void raf;
}
