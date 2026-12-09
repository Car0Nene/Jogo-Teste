/**
 * Progressão: transforma os acontecimentos da luta (GameEngine.onGameEvent) em estatísticas,
 * conquistas e desafios de combo concluídos — tudo gravado no salvo (services/save.ts).
 *
 * Regra das estatísticas: contam as lutas do Jogador 1 contra a CPU (duelo, Arcade, História) e as
 * online. Versus local e Treino não contam vitórias (mas combos, especiais e desafios contam).
 */
import type { GameEvent, GameMode } from '../engine/GameEngine';
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID, type Achievement } from '../data/progression';
import { FIGHTER_LIST, SECRET_FIGHTER_LIST, type FighterId } from '../data/fighters';
import { TRIALS, trialKey } from '../data/trials';
import { saveStore } from './save';

type UnlockListener = (a: Achievement) => void;
const unlockListeners = new Set<UnlockListener>();
type TrialListener = (fighter: FighterId, index: number) => void;
const trialListeners = new Set<TrialListener>();

export function onAchievement(fn: UnlockListener) {
  unlockListeners.add(fn);
  return () => {
    unlockListeners.delete(fn);
  };
}

export function onTrialComplete(fn: TrialListener) {
  trialListeners.add(fn);
  return () => {
    trialListeners.delete(fn);
  };
}

export function hasAchievement(id: string): boolean {
  return id in saveStore.data.achievements;
}

/** Os lutadores secretos (os bebês) entram no elenco depois de terminar o Modo História. */
export const SECRET_UNLOCK_ACHIEVEMENT = 'historia';
export function secretFightersUnlocked(): boolean {
  return hasAchievement(SECRET_UNLOCK_ACHIEVEMENT);
}
/** Elenco jogável agora: os 10 de sempre e, depois da história, os secretos. */
export function playableFighters() {
  return secretFightersUnlocked() ? [...FIGHTER_LIST, ...SECRET_FIGHTER_LIST] : FIGHTER_LIST;
}

/** Libera a conquista (uma vez só) e avisa a tela. */
export function unlock(id: string) {
  if (hasAchievement(id) || !ACHIEVEMENT_BY_ID[id]) return;
  saveStore.update((d) => {
    d.achievements[id] = Date.now();
  });
  const a = ACHIEVEMENT_BY_ID[id];
  unlockListeners.forEach((fn) => fn(a));
}

export function achievementProgress(): { done: number; total: number } {
  return { done: ACHIEVEMENTS.filter((a) => a.id in saveStore.data.achievements).length, total: ACHIEVEMENTS.length };
}

// --------------------------------------------------------------------------------------------
// Contexto da luta atual (o App informa)
// --------------------------------------------------------------------------------------------
export interface MatchContext {
  mode: GameMode;
  /** luta da escada do Arcade / da História */
  arcade: boolean;
  story: boolean;
  /** convidado online não recebe eventos do motor (só a imagem): registra pelo App */
  onlineRole: 'host' | 'guest' | null;
  /** qual lutador é deste aparelho (0 = 1P; no online com rollback o convidado é o 2P) */
  local: 0 | 1;
}

let ctx: MatchContext = { mode: 'cpu', arcade: false, story: false, onlineRole: null, local: 0 };
let tauntsThisSession = 0;

export function setMatchContext(next: Partial<MatchContext>) {
  ctx = { ...ctx, local: 0, ...next };
}

function countsStats(): boolean {
  return ctx.mode === 'cpu' || ctx.mode === 'online';
}

function checkTrials(fighter: FighterId, chain: string[]) {
  const list = TRIALS[fighter];
  if (!list) return;
  list.forEach((t, i) => {
    const key = trialKey(fighter, i);
    if (key in saveStore.data.trials) return;
    if (chain.length < t.seq.length) return;
    const tail = chain.slice(-t.seq.length);
    if (tail.every((id, k) => id === t.seq[k])) {
      saveStore.update((d) => {
        d.trials[key] = Date.now();
      });
      trialListeners.forEach((fn) => fn(fighter, i));
      unlock('desafio1');
      if (list.every((_, j) => trialKey(fighter, j) in saveStore.data.trials)) unlock('desafios_lutador');
      const all = FIGHTER_LIST.every((f) => (TRIALS[f.id] ?? []).every((_, j) => trialKey(f.id, j) in saveStore.data.trials));
      if (all) unlock('desafios_todos');
    }
  });
}

/** Recebe cada acontecimento do motor. */
export function handleGameEvent(ev: GameEvent) {
  switch (ev.type) {
    case 'hit':
      if (ev.attacker !== ctx.local || ev.blocked) return;
      if (ev.counter) unlock('contra');
      if (ev.combo >= 5) unlock('combo5');
      if (ev.combo > saveStore.data.stats.bestCombo) {
        const best = ev.combo;
        saveStore.update((d) => {
          d.stats.bestCombo = Math.max(d.stats.bestCombo, best);
        });
      }
      if (ctx.mode === 'training') checkTrials(ev.fighter, ev.chain);
      return;
    case 'special':
      if (ev.who !== ctx.local) return;
      saveStore.update((d) => {
        if (ev.sub) d.stats.specials++;
        else d.stats.supers++;
      });
      if (saveStore.data.stats.specials + saveStore.data.stats.supers >= 10) unlock('especial10');
      return;
    case 'pray':
      if (ev.who !== ctx.local) return;
      saveStore.update((d) => {
        d.stats.prayers++;
      });
      unlock('oracao');
      return;
    case 'taunt':
      if (ev.who !== ctx.local) return;
      tauntsThisSession++;
      if (tauntsThisSession >= 10) unlock('provocador');
      return;
    case 'grabTech':
      if (ev.who === ctx.local) unlock('escapou');
      return;
    case 'humiliation':
      if (ev.winner === ctx.local && ctx.mode !== 'training') unlock('humilhacao');
      return;
    case 'round':
      if (ev.winner === ctx.local && ev.perfect && ctx.mode !== 'training') {
        saveStore.update((d) => {
          d.stats.perfects++;
        });
        unlock('perfeito');
      }
      return;
    case 'match':
      if (!countsStats()) return;
      recordResult(ctx.local === 1 ? ev.p2 : ev.p1, ev.winner === ctx.local, ctx.mode === 'online');
      return;
  }
}

/** Resultado de uma luta do jogador (também chamado pelo convidado online). */
export function recordResult(fighter: FighterId, won: boolean, online: boolean) {
  saveStore.update((d) => {
    d.stats.fights++;
    if (won) d.stats.wins++;
    if (won && online) d.stats.onlineWins++;
    const rec = d.stats.perFighter[fighter] ?? { fights: 0, wins: 0, arcadeClears: 0 };
    rec.fights++;
    if (won) rec.wins++;
    d.stats.perFighter[fighter] = rec;
  });
  const s = saveStore.data.stats;
  if (won) unlock('primeira_vitoria');
  if (won && online) unlock('online');
  if (s.fights >= 50) unlock('veterano');
  if (FIGHTER_LIST.every((f) => (s.perFighter[f.id]?.wins ?? 0) > 0)) unlock('todos_venceram');
}

/** Terminou a escada do Arcade. */
export function recordArcadeClear(fighter: FighterId, difficulty: string) {
  saveStore.update((d) => {
    const rec = d.stats.perFighter[fighter] ?? { fights: 0, wins: 0, arcadeClears: 0 };
    rec.arcadeClears++;
    d.stats.perFighter[fighter] = rec;
    const key = `final_${fighter}`;
    if (!d.unlocks.includes(key)) d.unlocks.push(key);
    d.arcade = null;
  });
  unlock('arcade');
  if (difficulty === 'hard') unlock('arcade_dificil');
  const per = saveStore.data.stats.perFighter;
  if (FIGHTER_LIST.every((f) => (per[f.id]?.arcadeClears ?? 0) > 0)) unlock('arcade_todos');
}
