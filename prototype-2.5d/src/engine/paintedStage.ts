import * as THREE from 'three';
import { getStageProfile } from './characterBuilder';
import { assetUrl } from '../assetUrl';
import type { StageId } from '../data/stages';
import { preloadModel, modelHeight, type ModelName } from './models3d';

/**
 * Cenário pintado 2.5D: painel de fundo + chão em perspectiva real + objetos recortados em
 * profundidade. Arte em public/assets/stages/painted/<id>/ (tools/build_stage_painted.py).
 */
export interface PaintedProp {
  /** índice do objeto recortado (obj-<n>.webp); sem ele, o objeto só existe em 3D */
  obj?: number;
  /** modelo 3D (Tripo) que substitui o recorte quando carregar */
  model?: ModelName;
  /** giro do modelo 3D (rad) — por padrão vira um pouco para o centro da arena */
  yaw?: number;
  x: number;
  z: number;
  /** altura em unidades de mundo (lutador ≈ 2.4) */
  h: number;
  flip?: boolean;
}

export interface PaintedStageLayout {
  /** plano do fundo */
  bg: { z: number; width: number; y?: number; tint?: number };
  /** repetição da textura do chão (lado a lado, profundidade) */
  floorRepeat: [number, number];
  floorTint?: number;
  /** espelha a textura nas repetições (chão tirado da pintura do fundo) */
  floorMirror?: boolean;
  /**
   * chão pintado com a luz já calculada no Blender (Cycles): poças das luminárias, sol da janela
   * e sombra de contato do balcão e dos objetos. Textura única, sem repetição
   * (chao-assado.webp; no celular chao-assado-md.webp).
   */
  bakedFloor?: { width: number; depth: number; centerZ: number; tint?: number };
  props: PaintedProp[];
}

export const PAINTED_STAGES: Partial<Record<StageId, PaintedStageLayout>> = {
  bar: {
    bg: { z: -14, width: 33, tint: 0xf4eef6 },
    floorRepeat: [2.4, 2.2],
    floorTint: 0xb4a9bb,
    floorMirror: true,
    props: [
      { obj: 0, x: -7.8, z: -5, h: 1.5, model: 'mesa-plastico' }, // mesa com cadeiras
      { obj: 1, x: 8.4, z: -5.5, h: 1.0, model: 'engradado' }, // engradados
      { x: 10.6, z: -8, h: 2.2, model: 'jukebox' },
      { obj: 2, x: -12.5, z: -7, h: 5 }, // poste
      { obj: 3, x: 12.5, z: -3, h: 2.2 }, // palmeira no vaso
      { obj: 4, x: 15, z: -6, h: 1.2 }, // lixeira
      { obj: 5, x: -15.5, z: -6, h: 1.1 }, // banco
      { obj: 6, x: -9.8, z: 3.2, h: 1.4 }, // lousa (primeiro plano)
    ],
  },
  // Cenários novos: objetos só nas laterais/fundo (nada na frente da luta) e fundo levemente
  // mais escuro que os lutadores, para a ação ficar legível.
  padaria: {
    bg: { z: -14, width: 33, tint: 0xe4dfe0 },
    floorRepeat: [2.4, 2.2],
    floorTint: 0xc9bdb6,
    floorMirror: true,
    bakedFloor: { width: 48, depth: 24, centerZ: -2 },
    props: [
      { obj: 0, x: -8.2, z: -5, h: 1.5, model: 'mesa-cafe' }, // mesinha com café e bolo
      { obj: 1, x: 12.8, z: -6.5, h: 2.6, model: 'estante-paes' }, // prateleira de pães
      { obj: 2, x: 8.6, z: -5.2, h: 1.5, model: 'vitrine' }, // vitrine com bolo
      { obj: 3, x: -13, z: -4.2, h: 1.0 }, // sacos de farinha
      { obj: 4, x: -15.5, z: -6.5, h: 2.0 }, // vaso de planta
      { obj: 5, x: 15.2, z: -3.6, h: 0.9 }, // caixote de ovos e leite
    ],
  },
  quintal: {
    bg: { z: -14, width: 33, tint: 0xe2ddd6 },
    floorRepeat: [2.2, 2.0],
    floorTint: 0xc8bba9,
    floorMirror: true,
    props: [
      { obj: 0, x: -8.4, z: -5, h: 1.4, model: 'mesa-plastico' }, // mesa e cadeiras de plástico
      { obj: 1, x: 9.6, z: -6, h: 2.3, model: 'churrasqueira' }, // churrasqueira
      { x: 4.5, z: -9, h: 0.6, model: 'piscina' },
      { x: 6.6, z: -6.4, h: 0.75, model: 'caixa-termica' },
      { obj: 2, x: -13.4, z: -5.5, h: 2.2 }, // bananeira no vaso
      { obj: 3, x: 13.6, z: -3.8, h: 0.8 }, // tanquinho
      { obj: 4, x: -16, z: -3.6, h: 1.0 }, // carrinho de mão
      { obj: 5, x: 16.2, z: -6.5, h: 1.3 }, // casinha do Doguinho
    ],
  },
  festa: {
    bg: { z: -14, width: 33, tint: 0xd9d4de },
    floorRepeat: [2.2, 2.0],
    floorTint: 0xb9aa9b,
    floorMirror: true,
    props: [
      { obj: 0, x: 11.5, z: -6.5, h: 1.3 }, // fogueira
      { x: -11, z: -7.4, h: 1.9, model: 'caixa-som' },
      { obj: 1, x: -9.2, z: -5.2, h: 1.0 }, // fardos de feno
      { obj: 2, x: -13.6, z: -4.2, h: 1.0 }, // banco com milho
      { obj: 3, x: 14.6, z: -4, h: 1.3 }, // panela de quentão
      { obj: 4, x: 8.4, z: -5.6, h: 1.3 }, // carrinho de pipoca
      { obj: 5, x: -16.4, z: -6.8, h: 2.3 }, // espantalho
    ],
  },
  praia: {
    bg: { z: -14, width: 33, tint: 0xe6e3e2 },
    floorRepeat: [2.4, 2.2],
    floorTint: 0xc2c0c2,
    floorMirror: true,
    props: [
      { obj: 0, x: -9, z: -5.4, h: 2.3, model: 'praia-guarda-sol' }, // guarda-sol com cadeira
      { obj: 1, x: 8.6, z: -4.6, h: 0.8, model: 'caixa-termica' }, // caixa térmica com cocos
      { x: -11.6, z: -10.5, h: 4.2, model: 'salva-vidas' },
      { obj: 2, x: -14.6, z: -6.6, h: 3.4 }, // coqueiro
      { obj: 3, x: 13.4, z: -5.8, h: 2.0 }, // prancha de surfe
      { obj: 4, x: 16.4, z: -4, h: 1.6 }, // arvorezinha de Natal
      { obj: 5, x: -16.8, z: -3.8, h: 1.1 }, // bicicleta
    ],
  },
};

type Track = <T extends { dispose: () => void }>(item: T) => T;

function loadTex(url: string, anisotropy: number, onLoad?: (t: THREE.Texture) => void): THREE.Texture {
  const tex = new THREE.TextureLoader().load(url, onLoad);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function buildPaintedLayers(
  id: StageId,
  layout: PaintedStageLayout,
  group: THREE.Group,
  anisotropy: number,
  track: Track
): THREE.Mesh {
  const base = `/assets/stages/painted/${id}`;

  // fundo: largura fixa, altura pela proporção real da imagem; base encostada no chão
  const bgGeo = track(new THREE.PlaneGeometry(1, 1));
  const bgMat = track(
    new THREE.MeshBasicMaterial({ color: layout.bg.tint ?? 0xffffff, fog: false, depthWrite: true })
  );
  const bg = new THREE.Mesh(bgGeo, bgMat);
  // Com os lutadores nos cantos a câmera abre e via além das bordas da pintura (fundo laranja).
  // O painel fica BG_EXTEND vezes mais largo e as laterais repetem a pintura espelhada;
  // o miolo continua igual (mesma escala e altura).
  const BG_EXTEND = 1.6;
  bg.scale.set(layout.bg.width * BG_EXTEND, layout.bg.width / 2.33, 1);
  bg.position.set(0, (layout.bg.y ?? -0.08) + bg.scale.y / 2, layout.bg.z);
  const bgTex = track(
    loadTex(assetUrl(`${base}/fundo.webp`), anisotropy, (t) => {
      const img = t.image as { width: number; height: number };
      const h = layout.bg.width * (img.height / img.width);
      bg.scale.y = h;
      bg.position.y = (layout.bg.y ?? -0.08) + h / 2;
    })
  );
  bgTex.wrapS = THREE.MirroredRepeatWrapping;
  bgTex.repeat.x = BG_EXTEND;
  bgTex.offset.x = -(BG_EXTEND - 1) / 2;
  bgMat.map = bgTex;
  bgMat.needsUpdate = true;
  group.add(bg);

  // chão: do pé do fundo até perto da câmera, recebe as sombras dos lutadores
  if (layout.bakedFloor) {
    const bf = layout.bakedFloor;
    const file = getStageProfile() === 'mobile' ? 'chao-assado-md.webp' : 'chao-assado.webp';
    const floorTex = track(loadTex(assetUrl(`${base}/${file}`), anisotropy));
    // a luz já está na textura: o chão é mostrado como saiu do bake, sem as luzes do jogo por cima
    const floorGeo = track(new THREE.PlaneGeometry(bf.width, bf.depth));
    const floor = new THREE.Mesh(floorGeo, track(new THREE.MeshBasicMaterial({ map: floorTex, color: bf.tint ?? 0xffffff })));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, bf.centerZ);
    floor.name = 'baked-floor';
    group.add(floor);
    // camada transparente logo acima que só recebe a sombra dos lutadores
    const catcher = new THREE.Mesh(floorGeo, track(new THREE.ShadowMaterial({ opacity: 0.32, color: 0x2a1408 })));
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.set(0, 0.004, bf.centerZ);
    catcher.receiveShadow = true;
    catcher.name = 'baked-floor-shadow';
    group.add(catcher);
  } else {
    const floorTex = track(loadTex(assetUrl(`${base}/chao.webp`), anisotropy));
    floorTex.wrapS = floorTex.wrapT = layout.floorMirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
    floorTex.repeat.set(layout.floorRepeat[0], layout.floorRepeat[1]);
    // vai do pé do fundo até bem perto da câmera (mesmo com ela aberta ao máximo)
    const depth = 40;
    floorTex.repeat.set(layout.floorRepeat[0], layout.floorRepeat[1] * (depth / 22));
    const floor = new THREE.Mesh(
      track(new THREE.PlaneGeometry(80, depth)),
      track(new THREE.MeshStandardMaterial({ map: floorTex, color: layout.floorTint ?? 0xffffff, roughness: 0.9, metalness: 0.02 }))
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, layout.bg.z + depth / 2);
    floor.receiveShadow = true;
    group.add(floor);
  }

  // objetos: recorte (billboard fixo, base no chão) e, quando houver, o modelo 3D por cima dele
  for (const p of layout.props) {
    let cutout: THREE.Mesh | null = null;
    if (p.model) {
      const prop = p;
      const name = p.model;
      void preloadModel(name).then((src) => {
        // cenário já trocado/descartado enquanto o modelo baixava
        if (!src || !group.parent) return;
        const m = src.clone(true);
        const s = prop.h / modelHeight(m);
        m.scale.setScalar(s);
        m.position.set(prop.x, 0, prop.z);
        m.rotation.y = prop.yaw ?? (prop.x < 0 ? 0.45 : -0.45);
        m.name = `model-${name}`;
        group.add(m);
        if (cutout) cutout.visible = false;
      });
    }
    if (p.obj === undefined) continue;
    const mat = track(
      new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xe8e2ee })
    );
    const mesh = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1)), mat);
    mesh.scale.set(p.h, p.h, 1);
    mesh.position.set(p.x, p.h / 2, p.z);
    mat.map = track(
      loadTex(assetUrl(`${base}/obj-${p.obj}.webp`), anisotropy, (t) => {
        const img = t.image as { width: number; height: number };
        mesh.scale.x = p.h * (img.width / img.height) * (p.flip ? -1 : 1);
      })
    );
    mat.needsUpdate = true;
    group.add(mesh);
    cutout = mesh;
  }

  return bg;
}
