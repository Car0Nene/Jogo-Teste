import * as THREE from 'three';
import { assetUrl } from '../../assetUrl';
import type { FighterId } from '../../data/fighters';
import { FAMIL_REACT } from '../../data/familReactAtlas';
import { SPRITE_ATLAS, type SpriteFrame } from '../../data/spriteAtlas';

/**
 * Reações desenhadas do perdedor em cada FAMILIALITY (uma por dupla vencedor × perdedor).
 * Cada dupla tem duas animações de 4 quadros, num atlas pequeno próprio que só baixa no nocaute
 * que decide a luta:
 *   famA — o golpe chegando/acontecendo (ex.: olhando o bolo cair, sendo lavado pelo leite)
 *   famB — o estado final (ex.: coberto de brigadeiro com a vela na cabeça, careca brilhando)
 * Sem o desenho da dupla, a cena usa as reações genéricas (susto, tranco, tontura).
 */

/** Janelas (s) do roteiro de cada FAMILIALITY em que o perdedor usa famA e famB. loop: repete os quadros. */
export interface ReactWindows {
  a: [number, number];
  b: [number, number];
  aLoop?: boolean;
  bLoop?: boolean;
}
export const FAMIL_REACT_WINDOWS: Record<FighterId, ReactWindows> = {
  juraci: { a: [0.3, 1.2], b: [2.4, 99] },
  carlos: { a: [0.2, 2.6], b: [2.6, 99], aLoop: true },
  pedro: { a: [2.2, 4.0], b: [4.0, 99] },
  paula: { a: [0.3, 4.4], b: [4.4, 99], aLoop: true },
  franciely: { a: [1.3, 3.6], b: [3.6, 99], aLoop: true },
  daniel: { a: [1.0, 2.4], b: [2.4, 99], aLoop: true, bLoop: true },
  tainara: { a: [0.5, 3.6], b: [3.6, 99], aLoop: true },
  vinicius: { a: [0.8, 3.7], b: [3.7, 99], aLoop: true },
  dada: { a: [0.2, 1.6], b: [1.6, 99], bLoop: true },
  mateus: { a: [0.9, 3.0], b: [3.0, 99], aLoop: true, bLoop: true },
  alana: { a: [0.2, 1.0], b: [2.7, 99] },
  gabi: { a: [0.3, 4.0], b: [4.0, 99], aLoop: true },
  davi: { a: [0.3, 1.6], b: [1.6, 99] },
};

const key = (finisher: FighterId, loser: FighterId) => `${finisher}:${loser}`;

const cache = new Map<string, THREE.Texture>();
let current: { loser: FighterId; tex: THREE.Texture } | null = null;

/** Esta dupla já tem reação desenhada? */
export function hasFamilReact(finisher: FighterId, loser: FighterId): boolean {
  return Boolean(FAMIL_REACT[key(finisher, loser)]);
}

/**
 * Prepara a reação da dupla (chamado no nocaute que decide a luta): baixa o atlas e instala as
 * animações famA/famB no perdedor. Sem desenho para a dupla, tira as da luta anterior.
 */
export function prepareFamilReact(finisher: FighterId, loser: FighterId, configure: (t: THREE.Texture) => THREE.Texture) {
  const anims = SPRITE_ATLAS[loser];
  delete anims.famA;
  delete anims.famB;
  current = null;
  const entry = FAMIL_REACT[key(finisher, loser)];
  if (!entry) return;
  let tex = cache.get(key(finisher, loser));
  if (!tex) {
    tex = configure(new THREE.TextureLoader().load(assetUrl(`/assets/sprites/famil/${finisher}-${loser}.webp?v=${entry.v}`)));
    cache.set(key(finisher, loser), tex);
    // guarda só as últimas duplas (cada atlas é pequeno, mas não precisa acumular)
    if (cache.size > 4) {
      const [old, t] = cache.entries().next().value as [string, THREE.Texture];
      if (old !== key(finisher, loser)) {
        t.dispose();
        cache.delete(old);
      }
    }
  }
  anims.famA = entry.a as SpriteFrame[];
  anims.famB = entry.b as SpriteFrame[];
  current = { loser, tex };
}

/** Textura das reações (atlas de nível 7) para o lutador, se a dupla atual tiver desenho. */
export function familReactTexture(id: FighterId): THREE.Texture | undefined {
  return current && current.loser === id ? current.tex : undefined;
}

/**
 * Que animação o perdedor usa no instante t da cena, ou null (fica com a reação genérica).
 * Devolve [animação, tempo dentro dela, repete].
 */
export function familReactPose(finisher: FighterId, loser: FighterId, t: number): [string, number, boolean] | null {
  if (!current || current.loser !== loser || !hasFamilReact(finisher, loser)) return null;
  const w = FAMIL_REACT_WINDOWS[finisher];
  if (t >= w.b[0] && t < w.b[1]) return ['famB', t - w.b[0], !!w.bLoop];
  if (t >= w.a[0] && t < w.a[1]) return ['famA', t - w.a[0], !!w.aLoop];
  return null;
}
