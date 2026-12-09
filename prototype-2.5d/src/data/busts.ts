import type { FighterId } from './fighters';
import { assetUrl } from '../assetUrl';

/**
 * Bustos dos lutadores para a abertura de cinema e o corte do especial.
 * Arquivo: /assets/busts/<id>.webp — tira com 4 quadros do mesmo tamanho, alinhados:
 * 0 boca fechada · 1 boca meio aberta · 2 boca aberta · 3 olhos fechados (piscada).
 * A boca acompanha o volume da fala (soundEngine.mouthOpen). Lutador sem busto usa o retrato.
 * Gerado por tools/busts/build_busts.py — não edite à mão.
 */
export interface BustSpec {
  url: string;
  /** lado para onde o rosto olha na arte (para espelhar no lado direito da tela) */
  faces: 'left' | 'right';
}

const BUST_VERSION: Partial<Record<FighterId, string>> = {"carlos": "1fc72f12", "daniel": "d66b5083", "davi": "8e4b113e", "franciely": "d602517a", "gabi": "fe28c25a", "juraci": "5f88ebd0", "paula": "4e18a225", "pedro": "ea34f3ee", "tainara": "a3f929cd", "vinicius": "be958966"};

export const BUSTS: Partial<Record<FighterId, BustSpec>> = Object.fromEntries(
  Object.entries(BUST_VERSION).map(([id, v]) => [id, { url: assetUrl(`/assets/busts/${id}.webp?v=${v}`), faces: 'right' }])
) as Partial<Record<FighterId, BustSpec>>;

/** quadro da boca para um volume de fala 0..1 */
export function mouthFrame(level: number): 0 | 1 | 2 {
  return level < 0.16 ? 0 : level < 0.48 ? 1 : 2;
}
