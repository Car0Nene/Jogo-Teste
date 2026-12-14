import type { FighterId } from './fighters';

/** Provocação a dois na abertura: cada fala é um clipe (key registrada em audio.ts) com a duração em segundos. */
export interface BanterLine { who: FighterId; key: string; dur: number }
export const BANTER: Array<{ a: FighterId; b: FighterId; weight?: number; lines: BanterLine[] }> = [
  // dez/2026: Juraci grita com o Dadá; Carlos e Franciely e a pizza; o boto do Daniel;
  // a resenha do Pedro na Simone (e a Paula brava); o Davi não quer cortar o cabelo
  { a: 'juraci', b: 'dada', weight: 3, lines: [{ who: 'juraci', key: 'bt_dada_2', dur: 4.47 }, { who: 'dada', key: 'bt_juraci_2', dur: 5.75 }] },
  { a: 'juraci', b: 'dada', weight: 3, lines: [{ who: 'juraci', key: 'bt_dada_3', dur: 4.05 }, { who: 'dada', key: 'bt_juraci_3', dur: 4.96 }] },
  { a: 'juraci', b: 'dada', weight: 3, lines: [{ who: 'juraci', key: 'bt_dada_4', dur: 3.87 }, { who: 'dada', key: 'bt_juraci_4', dur: 4.83 }] },
  { a: 'juraci', b: 'dada', weight: 3, lines: [{ who: 'juraci', key: 'bt_dada_5', dur: 3.81 }, { who: 'dada', key: 'bt_juraci_5', dur: 4.75 }] },
  { a: 'carlos', b: 'franciely', weight: 3, lines: [{ who: 'carlos', key: 'bt_franciely_2', dur: 4.88 }, { who: 'franciely', key: 'bt_carlos_2', dur: 3.24 }] },
  { a: 'carlos', b: 'franciely', weight: 3, lines: [{ who: 'carlos', key: 'bt_franciely_3', dur: 4.47 }, { who: 'franciely', key: 'bt_carlos_3', dur: 5.07 }] },
  { a: 'franciely', b: 'carlos', weight: 3, lines: [{ who: 'franciely', key: 'bt_carlos_4', dur: 3.63 }, { who: 'carlos', key: 'bt_franciely_4', dur: 3.47 }] },
  { a: 'daniel', b: 'pedro', weight: 3, lines: [{ who: 'daniel', key: 'bt_pedro_2', dur: 2.90 }, { who: 'pedro', key: 'bt_daniel_2', dur: 3.11 }] },
  { a: 'daniel', b: 'pedro', weight: 3, lines: [{ who: 'daniel', key: 'bt_pedro_3', dur: 3.13 }, { who: 'pedro', key: 'bt_daniel_3', dur: 3.74 }] },
  { a: 'daniel', b: 'pedro', weight: 3, lines: [{ who: 'daniel', key: 'bt_pedro_4', dur: 2.59 }, { who: 'pedro', key: 'bt_daniel_4', dur: 2.30 }] },
  { a: 'pedro', b: 'paula', weight: 3, lines: [{ who: 'pedro', key: 'bt_paula_2', dur: 3.94 }, { who: 'paula', key: 'bt_pedro_2', dur: 5.28 }] },
  { a: 'pedro', b: 'paula', weight: 3, lines: [{ who: 'pedro', key: 'bt_paula_3', dur: 3.58 }, { who: 'paula', key: 'bt_pedro_3', dur: 4.62 }] },
  { a: 'paula', b: 'pedro', weight: 3, lines: [{ who: 'paula', key: 'bt_pedro_4', dur: 3.24 }, { who: 'pedro', key: 'bt_paula_4', dur: 2.59 }] },
  { a: 'paula', b: 'davi', weight: 3, lines: [{ who: 'paula', key: 'bt_davi_2', dur: 4.52 }, { who: 'davi', key: 'bt_paula_2', dur: 3.24 }] },
  { a: 'vinicius', b: 'davi', weight: 3, lines: [{ who: 'vinicius', key: 'bt_davi_2', dur: 3.13 }, { who: 'davi', key: 'bt_vinicius_2', dur: 4.49 }] },
  { a: 'vinicius', b: 'davi', weight: 3, lines: [{ who: 'vinicius', key: 'bt_davi_3', dur: 2.14 }, { who: 'davi', key: 'bt_vinicius_3', dur: 2.61 }] },
  // reações da família (vozes clonadas): entre as mulheres todo mundo é "fofa"
  // Vinicius provoca cada um da família; todos respondem
  // Dadá (voz pronta de senhor); todos respondem
  { a: 'dada', b: 'juraci', weight: 2, lines: [{ who: 'dada', key: 'bt_juraci', dur: 4.41 }] },
  { a: 'dada', b: 'carlos', weight: 2, lines: [{ who: 'dada', key: 'bt_carlos', dur: 3.92 }, { who: 'carlos', key: 'bt_dada', dur: 4.68 }] },
  { a: 'dada', b: 'pedro', weight: 2, lines: [{ who: 'dada', key: 'bt_pedro', dur: 2.56 }, { who: 'pedro', key: 'bt_dada', dur: 4.39 }] },
  { a: 'dada', b: 'daniel', weight: 2, lines: [{ who: 'dada', key: 'bt_daniel', dur: 3.34 }, { who: 'daniel', key: 'bt_dada', dur: 2.61 }] },
  { a: 'dada', b: 'franciely', weight: 2, lines: [{ who: 'dada', key: 'bt_franciely', dur: 3.19 }, { who: 'franciely', key: 'bt_dada', dur: 3.84 }] },
  { a: 'dada', b: 'gabi', weight: 2, lines: [{ who: 'dada', key: 'bt_gabi', dur: 2.51 }, { who: 'gabi', key: 'bt_dada', dur: 3.40 }] },
  { a: 'dada', b: 'paula', weight: 2, lines: [{ who: 'dada', key: 'bt_paula', dur: 3.84 }, { who: 'paula', key: 'bt_dada', dur: 4.21 }] },
  { a: 'dada', b: 'tainara', weight: 2, lines: [{ who: 'dada', key: 'bt_tainara', dur: 3.19 }, { who: 'tainara', key: 'bt_dada', dur: 3.42 }] },
  { a: 'dada', b: 'davi', weight: 2, lines: [{ who: 'dada', key: 'bt_davi', dur: 3.45 }, { who: 'davi', key: 'bt_dada', dur: 3.53 }] },
  { a: 'dada', b: 'vinicius', weight: 2, lines: [{ who: 'dada', key: 'bt_vinicius', dur: 3.53 }, { who: 'vinicius', key: 'bt_dada', dur: 2.87 }] },
  // pais e bisa falando com os bebês (só os adultos falam)
  { a: 'carlos', b: 'mateus', weight: 2, lines: [{ who: 'carlos', key: 'bt_mateus', dur: 3.50 }] },
  { a: 'franciely', b: 'mateus', weight: 2, lines: [{ who: 'franciely', key: 'bt_mateus', dur: 2.95 }] },
  { a: 'juraci', b: 'mateus', weight: 2, lines: [{ who: 'juraci', key: 'bt_mateus', dur: 4.36 }] },
  { a: 'daniel', b: 'alana', weight: 2, lines: [{ who: 'daniel', key: 'bt_alana', dur: 2.46 }, { who: 'alana', key: 'bt_daniel', dur: 1.78 }] },
  { a: 'tainara', b: 'alana', weight: 2, lines: [{ who: 'tainara', key: 'bt_alana', dur: 2.85 }, { who: 'alana', key: 'bt_tainara', dur: 2.64 }] },
  // Alana chama o Carlos e a Franciely de dindo e dinda (fala tudo com X)
  { a: 'alana', b: 'carlos', weight: 2, lines: [{ who: 'alana', key: 'bt_carlos', dur: 1.99 }] },
  { a: 'alana', b: 'franciely', weight: 2, lines: [{ who: 'alana', key: 'bt_franciely', dur: 2.17 }] },
  { a: 'alana', b: 'mateus', weight: 2, lines: [{ who: 'alana', key: 'bt_mateus', dur: 1.72 }] },
  { a: 'vinicius', b: 'carlos', weight: 2, lines: [{ who: 'vinicius', key: 'bt_carlos', dur: 2.56 }, { who: 'carlos', key: 'bt_vinicius', dur: 3.24 }] },
  { a: 'vinicius', b: 'daniel', weight: 2, lines: [{ who: 'vinicius', key: 'bt_daniel', dur: 4.02 }, { who: 'daniel', key: 'bt_vinicius', dur: 2.51 }] },
  { a: 'vinicius', b: 'davi', weight: 2, lines: [{ who: 'vinicius', key: 'bt_davi', dur: 3.34 }, { who: 'davi', key: 'bt_vinicius', dur: 2.80 }] },
  { a: 'vinicius', b: 'franciely', weight: 2, lines: [{ who: 'vinicius', key: 'bt_franciely', dur: 2.8 }, { who: 'franciely', key: 'bt_vinicius', dur: 2.98 }] },
  { a: 'vinicius', b: 'gabi', weight: 2, lines: [{ who: 'vinicius', key: 'bt_gabi', dur: 3.19 }, { who: 'gabi', key: 'bt_vinicius', dur: 2.82 }] },
  { a: 'vinicius', b: 'juraci', weight: 2, lines: [{ who: 'vinicius', key: 'bt_juraci', dur: 4.0 }, { who: 'juraci', key: 'bt_vinicius', dur: 3.16 }] },
  { a: 'vinicius', b: 'paula', weight: 2, lines: [{ who: 'vinicius', key: 'bt_paula', dur: 3.53 }, { who: 'paula', key: 'bt_vinicius', dur: 3.66 }] },
  { a: 'vinicius', b: 'pedro', weight: 2, lines: [{ who: 'vinicius', key: 'bt_pedro', dur: 4.08 }, { who: 'pedro', key: 'bt_vinicius', dur: 2.82 }] },
  { a: 'vinicius', b: 'tainara', weight: 2, lines: [{ who: 'vinicius', key: 'bt_tainara', dur: 2.66 }, { who: 'tainara', key: 'bt_vinicius', dur: 3.87 }] },
  { a: 'pedro', b: 'daniel', weight: 2, lines: [{ who: 'pedro', key: 'bt_daniel', dur: 1.96 }, { who: 'daniel', key: 'bt_pedro', dur: 1.78 }] },
  { a: 'juraci', b: 'pedro', weight: 2, lines: [{ who: 'juraci', key: 'bt_pedro', dur: 2.72 }, { who: 'pedro', key: 'bt_juraci', dur: 1.18 }] },
  { a: 'pedro', b: 'paula', weight: 2, lines: [{ who: 'pedro', key: 'bt_paula', dur: 1.49 }, { who: 'paula', key: 'bt_pedro', dur: 4.78 }] },
  { a: 'carlos', b: 'franciely', weight: 2, lines: [{ who: 'carlos', key: 'bt_franciely', dur: 2.43 }, { who: 'franciely', key: 'bt_carlos', dur: 4.55 }] },
  { a: 'daniel', b: 'tainara', weight: 2, lines: [{ who: 'daniel', key: 'bt_tainara', dur: 2.69 }, { who: 'tainara', key: 'bt_daniel', dur: 1.31 }] },
  { a: 'gabi', b: 'franciely', weight: 2, lines: [{ who: 'gabi', key: 'bt_franciely', dur: 7.47 }, { who: 'franciely', key: 'bt_gabi', dur: 2.98 }] },
  { a: 'juraci', b: 'paula', weight: 2, lines: [{ who: 'juraci', key: 'bt_paula', dur: 1.8 }, { who: 'paula', key: 'bt_juraci', dur: 2.69 }] },
  { a: 'juraci', b: 'franciely', weight: 2, lines: [{ who: 'juraci', key: 'bt_franciely', dur: 2.59 }, { who: 'franciely', key: 'bt_juraci', dur: 1.7 }] },
  { a: 'juraci', b: 'gabi', weight: 2, lines: [{ who: 'juraci', key: 'bt_gabi', dur: 2.51 }, { who: 'gabi', key: 'bt_juraci', dur: 2.51 }] },
  { a: 'juraci', b: 'tainara', weight: 2, lines: [{ who: 'juraci', key: 'bt_tainara', dur: 2.04 }, { who: 'tainara', key: 'bt_juraci', dur: 2.04 }] },
  { a: 'paula', b: 'franciely', weight: 2, lines: [{ who: 'paula', key: 'bt_franciely', dur: 2.85 }, { who: 'franciely', key: 'bt_paula', dur: 1.59 }] },
  { a: 'paula', b: 'gabi', weight: 2, lines: [{ who: 'paula', key: 'bt_gabi', dur: 2.87 }, { who: 'gabi', key: 'bt_paula', dur: 1.93 }] },
  { a: 'paula', b: 'tainara', weight: 2, lines: [{ who: 'paula', key: 'bt_tainara', dur: 2.32 }, { who: 'tainara', key: 'bt_paula', dur: 1.99 }] },
  { a: 'franciely', b: 'tainara', weight: 2, lines: [{ who: 'franciely', key: 'bt_tainara', dur: 3.32 }, { who: 'tainara', key: 'bt_franciely', dur: 1.62 }] },
  { a: 'gabi', b: 'tainara', weight: 2, lines: [{ who: 'gabi', key: 'bt_tainara', dur: 2.95 }, { who: 'tainara', key: 'bt_gabi', dur: 2.43 }] },
  { a: 'juraci', b: 'carlos', lines: [{ who: 'juraci', key: 'vsCarlos', dur: 2.43 }, { who: 'carlos', key: 'vsJuraci', dur: 2.40 }] },
  { a: 'paula', b: 'pedro', lines: [{ who: 'paula', key: 'vsPedro', dur: 2.87 }, { who: 'pedro', key: 'instigando', dur: 1.28 }] },
  { a: 'franciely', b: 'carlos', lines: [{ who: 'franciely', key: 'vsCarlos', dur: 2.35 }, { who: 'carlos', key: 'vsFranciely', dur: 1.99 }] },
  { a: 'tainara', b: 'daniel', lines: [{ who: 'tainara', key: 'vsDaniel', dur: 2.77 }, { who: 'daniel', key: 'trabalhar', dur: 2.80 }] },
  { a: 'juraci', b: 'paula', lines: [{ who: 'juraci', key: 'vsPaula', dur: 2.85 }, { who: 'paula', key: 'vsJuraci', dur: 2.4 }] },
  { a: 'davi', b: 'carlos', lines: [{ who: 'davi', key: 'vsCarlos', dur: 3.34 }, { who: 'carlos', key: 'vsDavi', dur: 1.52 }] },
  { a: 'gabi', b: 'franciely', lines: [{ who: 'gabi', key: 'vsFranciely', dur: 2.17 }, { who: 'franciely', key: 'vsGabi', dur: 1.70 }] },
  { a: 'tainara', b: 'pedro', lines: [{ who: 'tainara', key: 'vsPedro', dur: 3.21 }, { who: 'pedro', key: 'cerveja', dur: 2.09 }] },
  { a: 'carlos', b: 'pedro', lines: [{ who: 'carlos', key: 'vsPedro', dur: 2.51 }, { who: 'pedro', key: 'instigando', dur: 1.28 }] },
  { a: 'daniel', b: 'pedro', lines: [{ who: 'daniel', key: 'acai', dur: 5.36 }, { who: 'pedro', key: 'dirigir', dur: 3.47 }] },
  { a: 'pedro', b: 'gabi', lines: [{ who: 'pedro', key: 'vozGabi', dur: 2.64 }, { who: 'gabi', key: 'invejosos', dur: 4.28 }] },
  // os 16 pares que não tinham fala entre si (cada um trata o outro pelo parentesco certo)
  { a: 'juraci', b: 'daniel', weight: 2, lines: [{ who: 'juraci', key: 'bt_daniel', dur: 2.27 }, { who: 'daniel', key: 'bt_juraci', dur: 2.69 }] },
  { a: 'juraci', b: 'davi', weight: 2, lines: [{ who: 'juraci', key: 'bt_davi', dur: 3.11 }, { who: 'davi', key: 'bt_juraci', dur: 2.25 }] },
  { a: 'carlos', b: 'paula', weight: 2, lines: [{ who: 'carlos', key: 'bt_paula', dur: 3.34 }, { who: 'paula', key: 'bt_carlos', dur: 3.34 }] },
  { a: 'carlos', b: 'gabi', weight: 2, lines: [{ who: 'carlos', key: 'bt_gabi', dur: 2.64 }, { who: 'gabi', key: 'bt_carlos', dur: 5.85 }] },
  { a: 'carlos', b: 'tainara', weight: 2, lines: [{ who: 'carlos', key: 'bt_tainara', dur: 2.48 }, { who: 'tainara', key: 'bt_carlos', dur: 2.46 }] },
  { a: 'carlos', b: 'daniel', weight: 2, lines: [{ who: 'carlos', key: 'bt_daniel', dur: 2.3 }, { who: 'daniel', key: 'bt_carlos', dur: 3.24 }] },
  { a: 'pedro', b: 'franciely', weight: 2, lines: [{ who: 'pedro', key: 'bt_franciely', dur: 2.95 }, { who: 'franciely', key: 'bt_pedro', dur: 2.14 }] },
  { a: 'pedro', b: 'davi', weight: 2, lines: [{ who: 'pedro', key: 'bt_davi', dur: 2.93 }, { who: 'davi', key: 'bt_pedro', dur: 3.06 }] },
  { a: 'paula', b: 'daniel', weight: 2, lines: [{ who: 'paula', key: 'bt_daniel', dur: 3.47 }, { who: 'daniel', key: 'bt_paula', dur: 2.74 }] },
  { a: 'paula', b: 'davi', weight: 2, lines: [{ who: 'paula', key: 'bt_davi', dur: 2.64 }, { who: 'davi', key: 'bt_paula', dur: 2.51 }] },
  { a: 'daniel', b: 'franciely', weight: 2, lines: [{ who: 'daniel', key: 'bt_franciely', dur: 2.46 }, { who: 'franciely', key: 'bt_daniel', dur: 1.91 }] },
  { a: 'daniel', b: 'gabi', weight: 2, lines: [{ who: 'daniel', key: 'bt_gabi', dur: 2.82 }, { who: 'gabi', key: 'bt_daniel', dur: 3.94 }] },
  { a: 'daniel', b: 'davi', weight: 2, lines: [{ who: 'daniel', key: 'bt_davi', dur: 2.95 }, { who: 'davi', key: 'bt_daniel', dur: 2.74 }] },
  { a: 'franciely', b: 'davi', weight: 2, lines: [{ who: 'franciely', key: 'bt_davi', dur: 3.0 }, { who: 'davi', key: 'bt_franciely', dur: 2.53 }] },
  { a: 'gabi', b: 'davi', weight: 2, lines: [{ who: 'gabi', key: 'bt_davi', dur: 4.86 }, { who: 'davi', key: 'bt_gabi', dur: 2.01 }] },
  { a: 'tainara', b: 'davi', weight: 2, lines: [{ who: 'tainara', key: 'bt_davi', dur: 2.59 }, { who: 'davi', key: 'bt_tainara', dur: 3.06 }] },
  // pares que só tinham uma fala solta: agora conversam (tratamento pelo parentesco: pai, tio, sogro, cunhado)
  { a: 'pedro', b: 'gabi', weight: 2, lines: [{ who: 'pedro', key: 'bt_gabi', dur: 2.87 }, { who: 'gabi', key: 'bt_pedro', dur: 2.04 }] },
  { a: 'pedro', b: 'tainara', weight: 2, lines: [{ who: 'pedro', key: 'bt_tainara', dur: 2.61 }, { who: 'tainara', key: 'bt_pedro', dur: 1.93 }] },
  { a: 'pedro', b: 'carlos', weight: 2, lines: [{ who: 'pedro', key: 'bt_carlos', dur: 1.7 }, { who: 'carlos', key: 'bt_pedro', dur: 3.11 }] },
  { a: 'davi', b: 'carlos', weight: 2, lines: [{ who: 'davi', key: 'bt_carlos', dur: 3.34 }, { who: 'carlos', key: 'vsDavi', dur: 1.52 }] },
];

/** Provocação da dupla; quando há mais de uma, sorteia (as reações novas têm peso maior). */
export function findBanter(p1: FighterId, p2: FighterId, rnd: () => number = Math.random) {
  const all = BANTER.filter((x) => (x.a === p1 && x.b === p2) || (x.a === p2 && x.b === p1));
  if (!all.length) return null;
  const total = all.reduce((n, x) => n + (x.weight ?? 1), 0);
  let r = rnd() * total;
  for (const x of all) {
    r -= x.weight ?? 1;
    if (r < 0) return x;
  }
  return all[all.length - 1];
}
