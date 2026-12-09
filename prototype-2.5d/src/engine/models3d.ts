import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { assetUrl } from '../assetUrl';
import { getStageProfile } from './characterBuilder';

/**
 * Modelos 3D (Tripo Studio) dos objetos de cenário, projéteis e troféu.
 * Arquivos em public/assets/models/<nome>.glb, já otimizados por tools/models/optimize.mjs:
 * só textura de cor (WebP), 5–9 mil triângulos, base no chão (y = 0), maior lado = 1.
 * Sem compressão meshopt de propósito: o decodificador usa WebAssembly e a CSP do jogo não permite.
 *
 * Geometria e material são compartilhados entre as cópias (clone): quem tira o objeto de cena
 * não pode liberá-los — cada malha vem marcada com userData.sharedAsset.
 */
export type ModelName =
  | 'bolo' | 'pizza' | 'panela' | 'chinelo' | 'arroz' | 'controle' | 'trofeu'
  | 'arco-baloes' | 'cafeteira' | 'caixa-som' | 'caixa-termica' | 'churrasqueira' | 'engradado'
  | 'estante-paes' | 'jukebox' | 'mesa-bolo' | 'mesa-cafe' | 'mesa-plastico' | 'piscina'
  | 'praia-guarda-sol' | 'quiosque' | 'salva-vidas' | 'vitrine'
  | 'pizza-caixa' | 'leite-caixa' | 'garrafa' | 'prato';

/** Troca quando os .glb mudarem (cache do navegador). */
export const MODELS_VERSION = '20261209a';

const loader = new GLTFLoader();
const pending = new Map<ModelName, Promise<THREE.Object3D | null>>();
const ready = new Map<ModelName, THREE.Object3D>();

function prepare(root: THREE.Object3D): THREE.Object3D {
  const desktop = getStageProfile() !== 'mobile';
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.userData.sharedAsset = true;
    mesh.castShadow = desktop;
    mesh.receiveShadow = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      if (std.map) std.map.anisotropy = desktop ? 4 : 1;
    }
  });
  return root;
}

/** Começa a baixar (uma vez só). Nunca rejeita: em caso de erro devolve null e o jogo usa o visual antigo. */
export function preloadModel(name: ModelName): Promise<THREE.Object3D | null> {
  let p = pending.get(name);
  if (!p) {
    p = loader
      .loadAsync(assetUrl(`/assets/models/${name}.glb?v=${MODELS_VERSION}`))
      .then((gltf) => {
        const root = prepare(gltf.scene);
        ready.set(name, root);
        return root;
      })
      .catch((err) => {
        console.warn(`[modelos] não carregou ${name}:`, err);
        return null;
      });
    pending.set(name, p);
  }
  return p;
}

export function preloadModels(names: ModelName[]): Promise<void> {
  return Promise.all(names.map(preloadModel)).then(() => undefined);
}

/** Cópia pronta do modelo, ou null se ainda não carregou. */
export function getModel(name: ModelName): THREE.Object3D | null {
  const m = ready.get(name);
  return m ? m.clone(true) : null;
}

/** Altura do modelo normalizado (maior lado = 1). */
export function modelHeight(obj: THREE.Object3D): number {
  const box = new THREE.Box3().setFromObject(obj);
  return Math.max(0.001, box.max.y - box.min.y);
}

/** Malhas de modelo compartilhado não podem ter geometria/material liberados por quem limpa a cena. */
export function isSharedAsset(obj: THREE.Object3D): boolean {
  return obj.userData.sharedAsset === true;
}
