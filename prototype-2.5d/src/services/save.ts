/**
 * Salvamento do progresso — local, versionado e resistente a falhas, com cópia na nuvem para quem
 * tem conta.
 *
 * - Dois "slots" no aparelho (principal + reserva), cada um com soma de verificação: se o principal
 *   corromper (aba fechada no meio da gravação, armazenamento cheio), o jogo carrega a reserva.
 * - Esquema com versão (`v`) e migração do formato antigo (progresso da história em chave solta).
 * - Gravação agrupada (debounce) e forçada ao sair/trocar de aba.
 * - Exportar/importar como código de texto (trocar de aparelho sem conta).
 * - Com conta: ao entrar, baixa o salvo da nuvem e MESCLA com o local (nada se perde: conquistas e
 *   desbloqueios se somam, contadores ficam com o maior valor); depois sobe a cada mudança.
 */
import { useSyncExternalStore } from 'react';
import type { FighterId } from '../data/fighters';
import { accountService } from './account';
import { reportError } from './errorLog';

export const SAVE_VERSION = 1;

export interface FighterRecord {
  fights: number;
  wins: number;
  /** vezes que terminou o Arcade com este lutador */
  arcadeClears: number;
}

export interface SaveData {
  v: number;
  updatedAt: number;
  story: { chapter: number; completed: boolean };
  stats: {
    fights: number;
    wins: number;
    perfects: number;
    bestCombo: number;
    specials: number;
    supers: number;
    prayers: number;
    onlineWins: number;
    perFighter: Partial<Record<FighterId, FighterRecord>>;
  };
  /** conquista → quando foi liberada (ms) */
  achievements: Record<string, number>;
  /** desafio de combo "lutador:índice" → quando foi concluído (ms) */
  trials: Record<string, number>;
  /** extras liberados (finais, artes, músicas) */
  unlocks: string[];
  tutorial: { done: boolean; best: number };
  /** progresso da escada do Arcade em andamento (para continuar depois) */
  arcade: { fighter: FighterId | null; stage: number; difficulty: string } | null;
}

const KEY = 'ff-save-v1';
const BACKUP_KEY = 'ff-save-v1-bak';
const LEGACY_STORY_KEY = 'ff-story-progress';

export function emptySave(): SaveData {
  return {
    v: SAVE_VERSION,
    updatedAt: 0,
    story: { chapter: 0, completed: false },
    stats: { fights: 0, wins: 0, perfects: 0, bestCombo: 0, specials: 0, supers: 0, prayers: 0, onlineWins: 0, perFighter: {} },
    achievements: {},
    trials: {},
    unlocks: [],
    tutorial: { done: false, best: 0 },
    arcade: null,
  };
}

// --------------------------------------------------------------------------------------------
// Validação e soma de verificação
// --------------------------------------------------------------------------------------------
function checksum(text: string): string {
  // FNV-1a 32 bits: basta para detectar arquivo truncado/corrompido
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const num = (v: unknown, fallback = 0, max = 1e9) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : fallback);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Normaliza qualquer coisa que pareça um salvo (de qualquer versão) para o formato atual. */
export function normalize(input: unknown): SaveData {
  const base = emptySave();
  const s = obj(input);
  const story = obj(s.story);
  const stats = obj(s.stats);
  const perFighterIn = obj(stats.perFighter);
  const perFighter: SaveData['stats']['perFighter'] = {};
  for (const [id, rec] of Object.entries(perFighterIn)) {
    const r = obj(rec);
    perFighter[id as FighterId] = { fights: num(r.fights), wins: num(r.wins), arcadeClears: num(r.arcadeClears) };
  }
  const stamps = (v: unknown) => {
    const out: Record<string, number> = {};
    for (const [k, t] of Object.entries(obj(v))) if (typeof k === 'string' && k.length < 80) out[k] = num(t, Date.now(), 9e15);
    return out;
  };
  const tutorial = obj(s.tutorial);
  const arcade = obj(s.arcade);
  return {
    v: SAVE_VERSION,
    updatedAt: num(s.updatedAt, 0, 9e15),
    story: { chapter: Math.floor(num(story.chapter, 0, 50)), completed: story.completed === true },
    stats: {
      fights: num(stats.fights),
      wins: num(stats.wins),
      perfects: num(stats.perfects),
      bestCombo: num(stats.bestCombo, 0, 999),
      specials: num(stats.specials),
      supers: num(stats.supers),
      prayers: num(stats.prayers),
      onlineWins: num(stats.onlineWins),
      perFighter: { ...base.stats.perFighter, ...perFighter },
    },
    achievements: stamps(s.achievements),
    trials: stamps(s.trials),
    unlocks: Array.isArray(s.unlocks) ? [...new Set(s.unlocks.filter((u): u is string => typeof u === 'string' && u.length < 80))] : [],
    tutorial: { done: tutorial.done === true, best: num(tutorial.best, 0, 100) },
    arcade:
      typeof arcade.fighter === 'string'
        ? { fighter: arcade.fighter as FighterId, stage: Math.floor(num(arcade.stage, 0, 20)), difficulty: String(arcade.difficulty ?? 'normal') }
        : null,
  };
}

/** Mescla dois salvos sem perder nada (aparelho × nuvem, importação). */
export function merge(a: SaveData, b: SaveData): SaveData {
  const minStamp = (x: Record<string, number>, y: Record<string, number>) => {
    const out = { ...x };
    for (const [k, t] of Object.entries(y)) out[k] = k in out ? Math.min(out[k], t) : t;
    return out;
  };
  const perFighter: SaveData['stats']['perFighter'] = { ...a.stats.perFighter };
  for (const [id, r] of Object.entries(b.stats.perFighter) as [FighterId, FighterRecord][]) {
    const cur = perFighter[id];
    perFighter[id] = cur
      ? { fights: Math.max(cur.fights, r.fights), wins: Math.max(cur.wins, r.wins), arcadeClears: Math.max(cur.arcadeClears, r.arcadeClears) }
      : { ...r };
  }
  const newer = a.updatedAt >= b.updatedAt ? a : b;
  return {
    v: SAVE_VERSION,
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
    story: {
      chapter: Math.max(a.story.chapter, b.story.chapter),
      completed: a.story.completed || b.story.completed,
    },
    stats: {
      fights: Math.max(a.stats.fights, b.stats.fights),
      wins: Math.max(a.stats.wins, b.stats.wins),
      perfects: Math.max(a.stats.perfects, b.stats.perfects),
      bestCombo: Math.max(a.stats.bestCombo, b.stats.bestCombo),
      specials: Math.max(a.stats.specials, b.stats.specials),
      supers: Math.max(a.stats.supers, b.stats.supers),
      prayers: Math.max(a.stats.prayers, b.stats.prayers),
      onlineWins: Math.max(a.stats.onlineWins, b.stats.onlineWins),
      perFighter,
    },
    achievements: minStamp(a.achievements, b.achievements),
    trials: minStamp(a.trials, b.trials),
    unlocks: [...new Set([...a.unlocks, ...b.unlocks])],
    tutorial: { done: a.tutorial.done || b.tutorial.done, best: Math.max(a.tutorial.best, b.tutorial.best) },
    arcade: newer.arcade,
  };
}

// --------------------------------------------------------------------------------------------
// Armazenamento local
// --------------------------------------------------------------------------------------------
function readSlot(key: string): SaveData | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const wrapped = JSON.parse(raw) as { sum?: string; data?: unknown };
    if (!wrapped || typeof wrapped !== 'object' || !wrapped.data) return null;
    const text = JSON.stringify(wrapped.data);
    if (wrapped.sum !== checksum(text)) {
      reportError('other', new Error(`salvo "${key}" com soma inválida — usando a reserva`));
      return null;
    }
    return normalize(wrapped.data);
  } catch (err) {
    reportError('other', err, `leitura do salvo "${key}"`);
    return null;
  }
}

function writeSlot(key: string, data: SaveData): boolean {
  try {
    const text = JSON.stringify(data);
    localStorage.setItem(key, JSON.stringify({ sum: checksum(text), data }));
    return true;
  } catch (err) {
    reportError('other', err, 'gravação do salvo (armazenamento cheio?)');
    return false;
  }
}

function loadInitial(): SaveData {
  if (typeof window === 'undefined') return emptySave();
  const primary = readSlot(KEY);
  const backup = readSlot(BACKUP_KEY);
  let data = primary && backup ? (primary.updatedAt >= backup.updatedAt ? primary : backup) : primary ?? backup ?? emptySave();
  // migração: progresso da história do formato antigo
  try {
    const legacy = localStorage.getItem(LEGACY_STORY_KEY);
    if (legacy !== null) {
      const ch = Math.max(0, Math.floor(Number(legacy) || 0));
      if (ch > data.story.chapter) data = { ...data, story: { ...data.story, chapter: ch } };
      localStorage.removeItem(LEGACY_STORY_KEY);
      writeSlot(KEY, data);
    }
  } catch {
    /* ok */
  }
  return data;
}

// --------------------------------------------------------------------------------------------
// Loja (estado + assinantes) e sincronização
// --------------------------------------------------------------------------------------------
type CloudState = 'off' | 'syncing' | 'ok' | 'error';

let state: SaveData = loadInitial();
let cloud: { state: CloudState; at: number; message: string } = { state: 'off', at: 0, message: '' };
const listeners = new Set<() => void>();
let writeTimer = 0;
let cloudTimer = 0;
let lastUser: string | null = null;
let writes = 0;

function emit() {
  listeners.forEach((fn) => fn());
}

function flushLocal() {
  if (writeTimer) {
    window.clearTimeout(writeTimer);
    writeTimer = 0;
  }
  // reserva primeiro, principal depois: se cair no meio, a reserva já tem o estado anterior bom
  if (writes++ % 5 === 0) writeSlot(BACKUP_KEY, state);
  writeSlot(KEY, state);
}

function setCloud(next: Partial<typeof cloud>) {
  cloud = { ...cloud, ...next };
  emit();
}

async function pushCloud() {
  cloudTimer = 0;
  if (!accountService.getSnapshot().userId) return;
  try {
    setCloud({ state: 'syncing' });
    await accountService.pushSave(state);
    setCloud({ state: 'ok', at: Date.now(), message: '' });
  } catch (err) {
    setCloud({ state: 'error', message: err instanceof Error ? err.message : String(err) });
    reportError('net', err, 'envio do salvo para a nuvem');
  }
}

/** Entrou na conta: junta o salvo da nuvem com o do aparelho e sobe o resultado. */
export async function syncWithCloud() {
  if (!accountService.getSnapshot().userId) return;
  try {
    setCloud({ state: 'syncing' });
    const remote = await accountService.pullSave();
    if (remote?.data) {
      const merged = merge(state, normalize(remote.data));
      state = merged;
      flushLocal();
      emit();
    }
    await accountService.pushSave(state);
    setCloud({ state: 'ok', at: Date.now(), message: '' });
  } catch (err) {
    setCloud({ state: 'error', message: err instanceof Error ? err.message : String(err) });
    reportError('net', err, 'sincronização do salvo');
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushLocal);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      flushLocal();
      if (cloudTimer) {
        window.clearTimeout(cloudTimer);
        void pushCloud();
      }
    }
  });
  accountService.subscribe(() => {
    const uid = accountService.getSnapshot().userId;
    if (uid && uid !== lastUser) {
      lastUser = uid;
      void syncWithCloud();
    } else if (!uid && lastUser) {
      lastUser = null;
      setCloud({ state: 'off', message: '' });
    }
  });
}

export const saveStore = {
  get data(): SaveData {
    return state;
  },
  get cloud() {
    return cloud;
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  /** Altera o salvo (função pura sobre uma cópia) e agenda a gravação. */
  update(mutator: (draft: SaveData) => void) {
    const draft = normalize(JSON.parse(JSON.stringify(state)));
    mutator(draft);
    draft.updatedAt = Date.now();
    state = draft;
    emit();
    if (!writeTimer) writeTimer = window.setTimeout(flushLocal, 300);
    if (accountService.getSnapshot().userId && !cloudTimer) cloudTimer = window.setTimeout(() => void pushCloud(), 4000);
  },
  flush: flushLocal,
  /** Relê o salvo do armazenamento (principal ou reserva) — usado ao trocar de aba e nos testes. */
  reloadFromStorage(): SaveData {
    state = loadInitial();
    emit();
    return state;
  },
  /** Código de texto para levar o progresso a outro aparelho. */
  exportCode(): string {
    const json = JSON.stringify(state);
    const b64 = btoa(unescape(encodeURIComponent(json)));
    return `FF1-${checksum(json)}-${b64}`;
  },
  /** Importa um código (mescla com o atual — nunca apaga progresso). */
  importCode(code: string): { ok: boolean; message: string } {
    const m = /^FF1-([0-9a-f]{8})-([A-Za-z0-9+/=]+)$/.exec(code.trim().replace(/\s+/g, ''));
    if (!m) return { ok: false, message: 'Código inválido.' };
    try {
      const json = decodeURIComponent(escape(atob(m[2])));
      if (checksum(json) !== m[1]) return { ok: false, message: 'Código incompleto ou alterado.' };
      const incoming = normalize(JSON.parse(json));
      state = merge(state, incoming);
      state.updatedAt = Date.now();
      flushLocal();
      emit();
      if (accountService.getSnapshot().userId) void pushCloud();
      return { ok: true, message: 'Progresso importado e somado ao deste aparelho.' };
    } catch (err) {
      reportError('other', err, 'importação do salvo');
      return { ok: false, message: 'Não foi possível ler o código.' };
    }
  },
  /** Zera o progresso deste aparelho (a nuvem não é apagada). */
  reset() {
    state = { ...emptySave(), updatedAt: Date.now() };
    flushLocal();
    writeSlot(BACKUP_KEY, state);
    emit();
  },
};

export function useSave(): SaveData {
  return useSyncExternalStore(saveStore.subscribe, () => state, () => state);
}

export function useCloudSave() {
  return useSyncExternalStore(saveStore.subscribe, () => cloud, () => cloud);
}
