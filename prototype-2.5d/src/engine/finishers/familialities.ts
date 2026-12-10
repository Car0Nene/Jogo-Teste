/**
 * FAMILIALITY! — finalizações cômicas de cada lutador (no lugar do "TERMINA ELE!").
 *
 * Cada uma é um roteiro curto, função só do tempo t (segundos desde o início):
 *  - sim(): posições/estados dos lutadores e sons (roda na simulação; vale no rollback);
 *  - view(): objetos, partículas, tinta e balanço do sprite (só imagem; recalculado a cada quadro
 *    a partir de t, então re-simular não duplica nada);
 *  - cam(): enquadramento de cinema.
 * Os objetos vêm dos modelos 3D do jogo (Tripo) e de partículas simples.
 */
import * as THREE from 'three';
import { FIGHTERS, type FighterId } from '../../data/fighters';
import { getModel, modelHeight, preloadModels, type ModelName } from '../models3d';

export const FAMIL_MODELS: ModelName[] = ['bolo', 'arroz', 'pizza-caixa', 'leite-caixa', 'garrafa', 'prato', 'caixa-termica', 'praia-guarda-sol', 'caixa-som', 'panela', 'controle'];

/** O que o roteiro mexe nos lutadores (subconjunto de FighterRuntime). */
export interface FamilFighter {
  id: FighterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  state: string;
  stateTimer: number;
  rig: {
    root: THREE.Group;
    motionGroup: THREE.Group;
    billboardGroup: THREE.Group;
    spriteMat: THREE.MeshStandardMaterial;
  };
}

export interface FamilSimCtx {
  t: number;
  dt: number;
  w: FamilFighter;
  l: FamilFighter;
  /** toca uma vez quando t passa de `at` */
  once(at: number, fn: () => void): void;
  sfx(name: 'boing' | 'crowd_laugh' | 'crowd_ooh' | 'crowd_ooh2' | 'crowd_cheer' | 'whistle_fall' | 'whistle_funny' | 'hit' | 'hitHeavy' | 'chiptune', gain?: number): void;
  shake(time: number, amp: number): void;
  sparks(x: number, y: number, color: number, n: number): void;
}

export interface CamShot {
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
}

export interface FamilScript {
  name: string;
  dur: number;
  sim(c: FamilSimCtx): void;
  view(v: FamilView, t: number, w: FamilFighter, l: FamilFighter): void;
  cam(t: number, w: FamilFighter, l: FamilFighter): CamShot;
  /** filtro de tela (Davi: 8 bits) */
  pixel?: (t: number) => number;
}

// ------------------------------------------------------------------ utilidades
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** pseudoaleatório estável por índice (partículas iguais em todo quadro e em todo aparelho) */
const hash = (i: number, s = 1) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function shot(a: CamShot, b: CamShot, k: number): CamShot {
  const m = smooth(k);
  return {
    pos: [lerp(a.pos[0], b.pos[0], m), lerp(a.pos[1], b.pos[1], m), lerp(a.pos[2], b.pos[2], m)],
    look: [lerp(a.look[0], b.look[0], m), lerp(a.look[1], b.look[1], m), lerp(a.look[2], b.look[2], m)],
    fov: lerp(a.fov, b.fov, m),
  };
}
const two = (w: FamilFighter, l: FamilFighter, dist = 7.5, y = 1.6): CamShot => {
  const mx = (w.x + l.x) / 2;
  return { pos: [mx, y, dist], look: [mx, 1.1, 0], fov: 36 };
};
const close = (f: FamilFighter, dx = 0, dist = 4.6, y = 1.5): CamShot => ({ pos: [f.x + dx, y, dist], look: [f.x + dx * 0.4, 1.3, 0], fov: 32 });

/**
 * Peças visuais da cena (objetos e partículas). Tudo recriado a partir de t; limpa no fim.
 */
export class FamilView {
  readonly group = new THREE.Group();
  private models = new Map<string, THREE.Object3D>();
  private parts = new Map<string, THREE.InstancedMesh>();
  private meshes = new Map<string, THREE.Mesh>();
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private e = new THREE.Euler();

  constructor(scene: THREE.Scene) {
    this.group.name = 'familiality';
    scene.add(this.group);
  }

  /** Modelo 3D (cópia), escalado para `height`. null se ainda não carregou. */
  model(key: string, name: ModelName, height: number): THREE.Object3D | null {
    let o = this.models.get(key);
    if (!o) {
      const m = getModel(name);
      if (!m) return null;
      const h = modelHeight(m);
      m.scale.setScalar(height / h);
      m.userData.baseScale = height / h;
      this.group.add(m);
      this.models.set(key, m);
      o = m;
    }
    o.visible = true;
    return o;
  }

  hide(key: string) {
    const o = this.models.get(key) ?? this.meshes.get(key) ?? this.parts.get(key);
    if (o) o.visible = false;
  }

  /** Malha simples (cone, cilindro, disco, caixa) criada uma vez. */
  mesh(key: string, make: () => THREE.Mesh): THREE.Mesh {
    let m = this.meshes.get(key);
    if (!m) {
      m = make();
      this.group.add(m);
      this.meshes.set(key, m);
    }
    m.visible = true;
    return m;
  }

  /**
   * Partículas instanciadas: `at(i)` devolve [x, y, z, escala] ou null (invisível).
   * geo: esfera baixa (gotas), caixa (grãos), plano (linhas de vento).
   */
  particles(key: string, count: number, color: number, geo: 'drop' | 'grain' | 'streak' | 'note', at: (i: number) => [number, number, number, number, number?] | null) {
    let im = this.parts.get(key);
    if (!im) {
      const g =
        geo === 'drop'
          ? new THREE.SphereGeometry(0.09, 6, 5)
          : geo === 'grain'
            ? new THREE.BoxGeometry(0.06, 0.03, 0.03)
            : geo === 'note'
              ? new THREE.TorusGeometry(0.09, 0.035, 5, 10)
              : new THREE.BoxGeometry(0.7, 0.025, 0.025);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, emissive: color, emissiveIntensity: geo === 'streak' || geo === 'note' ? 0.6 : 0.15, transparent: geo === 'streak', opacity: geo === 'streak' ? 0.65 : 1 });
      im = new THREE.InstancedMesh(g, mat, count);
      im.frustumCulled = false;
      this.group.add(im);
      this.parts.set(key, im);
    }
    im.visible = true;
    for (let i = 0; i < count; i++) {
      const r = at(i);
      if (!r) {
        this.m4.makeScale(0, 0, 0);
      } else {
        this.p.set(r[0], r[1], r[2]);
        this.e.set(0, 0, r[4] ?? hash(i, 3) * Math.PI);
        this.q.setFromEuler(this.e);
        this.s.setScalar(r[3]);
        this.m4.compose(this.p, this.q, this.s);
      }
      im.setMatrixAt(i, this.m4);
    }
    im.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.parent?.remove(this.group);
    for (const im of this.parts.values()) {
      im.geometry.dispose();
      (im.material as THREE.Material).dispose();
    }
    for (const m of this.meshes.values()) {
      m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of new Set(mats)) {
        (mat as THREE.MeshStandardMaterial).map?.dispose();
        mat.dispose();
      }
    }
    this.models.clear();
    this.parts.clear();
    this.meshes.clear();
  }
}

/** Repõe o sprite dos lutadores (tinta, visibilidade, balanço) — chamado no fim e a cada round. */
export function resetFamilLook(f: FamilFighter) {
  f.rig.billboardGroup.visible = true;
  f.rig.billboardGroup.scale.set(1, 1, 1);
  f.rig.billboardGroup.position.set(0, 0, 0);
  f.rig.billboardGroup.rotation.set(0, 0, 0);
}

/** o perdedor está com a reação desenhada da dupla (famA/famB)? o desenho já mostra a sujeira/o efeito */
const drawnAs = (f: FamilFighter): string | undefined => f.rig.spriteMat.userData.familDrawn as string | undefined;

function tint(f: FamilFighter, color: number, k: number) {
  if (k <= 0 || drawnAs(f)) return;
  const c = new THREE.Color(color);
  f.rig.spriteMat.color.lerp(c, clamp01(k));
}

const std = (color: number, rough = 0.7) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });

// ------------------------------------------------------------------ roteiros
export const FAMILIALITIES: Record<FighterId, FamilScript> = {
  // Vó Juraci: um bolo gigante cai do céu; o perdedor sai coberto de brigadeiro com uma vela na cabeça
  juraci: {
    name: 'Bolo Supremo',
    dur: 5.2,
    sim(c) {
      c.w.state = 'victory';
      c.l.state = c.t < 1.2 ? 'hitstun' : 'hitstun';
      c.l.stateTimer = -99;
      c.once(0.2, () => c.sfx('whistle_fall', 0.7));
      c.once(1.2, () => {
        c.sfx('hitHeavy', 1);
        c.sfx('boing', 0.8);
        c.shake(0.35, 0.3);
        c.sparks(c.l.x, 0.6, 0x7c3f1d, 22);
      });
      c.once(2.6, () => c.sfx('crowd_laugh', 0.6));
      // depois do impacto ele "sai" por cima do bolo
      c.l.y = c.t < 2.4 ? 0 : 1.8 * easeOut((c.t - 2.4) / 0.4);
      c.l.vy = 0;
    },
    view(v, t, _w, l) {
      const fall = clamp01((t - 0.2) / 1.0);
      const cake = v.model('bolo', 'bolo', 2.2);
      if (cake) {
        cake.position.set(l.x, lerp(9, 0, fall * fall), 0.15);
        cake.rotation.y = t * 0.4;
        const squash = t > 1.2 && t < 1.6 ? 1 - Math.sin(((t - 1.2) / 0.4) * Math.PI) * 0.18 : 1;
        cake.scale.set(cake.userData.baseScale * (2 - squash), cake.userData.baseScale * squash, cake.userData.baseScale * (2 - squash));
      }
      // escondido debaixo do bolo, depois aparece em cima, coberto de chocolate
      l.rig.billboardGroup.visible = t < 1.2 || t > 2.4;
      if (t > 1.2) tint(l, 0x5a2e12, 0.75);
      if (t > 2.6) {
        const candle = v.mesh('vela', () => new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), std(0xfef3c7)));
        // vela espetada na cabeça (acompanha a altura de cada um: bebê, criança ou adulto)
        const head = l.y + 2.2 * (FIGHTERS[l.id]?.appearance?.heightScale ?? 1);
        candle.position.set(l.x, head + 0.15, 0.1);
        const flame = v.mesh('chama', () => new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb020 })));
        flame.position.set(l.x, head + 0.45 + Math.sin(t * 20) * 0.02, 0.1);
        flame.scale.setScalar(1 + Math.sin(t * 13) * 0.2);
      }
    },
    cam(t, w, l) {
      const a = close(l, 0, 6.2, 2.6);
      const b: CamShot = { pos: [l.x, 1.0, 6.5], look: [l.x, 1.4, 0], fov: 38 };
      const c2: CamShot = { pos: [(w.x * 0.35 + l.x * 0.65), 2.9, 8.2], look: [(w.x * 0.35 + l.x * 0.65), 2.5, 0], fov: 38 };
      return t < 1.3 ? shot(a, b, t / 1.3) : shot(b, c2, (t - 2.2) / 1.2);
    },
  },

  // Carlos: caixas de pizza empilhando no perdedor até virar torre; Carlos senta no topo
  carlos: {
    name: 'Entrega Expressa',
    dur: 5.4,
    sim(c) {
      c.l.state = 'hitstun';
      c.l.stateTimer = -99;
      for (let i = 0; i < 8; i++) c.once(0.3 + i * 0.28 + 0.35, () => c.sfx(i === 7 ? 'hitHeavy' : 'hit', 0.7));
      c.once(3.2, () => c.sfx('boing', 0.8));
      c.once(3.9, () => c.sfx('crowd_laugh', 0.6));
      // Carlos pula para o topo da torre
      if (c.t < 3.0) c.w.state = 'victory';
      else {
        const k = clamp01((c.t - 3.0) / 0.5);
        c.w.x = lerp(c.w.x, c.l.x, k);
        c.w.y = 8 * 0.16 + Math.sin(k * Math.PI) * 1.2;
        c.w.state = k < 1 ? 'jump' : 'victory';
      }
      c.w.vy = 0;
    },
    view(v, t, _w, l) {
      // torre de caixas de pizza na frente do perdedor: só a cabeça fica de fora
      for (let i = 0; i < 8; i++) {
        const t0 = 0.3 + i * 0.28;
        const pm = v.model(`pzm${i}`, 'pizza-caixa', 0.38);
        if (pm) pm.scale.y = pm.userData.baseScale * 0.42;
        const box = pm ?? v.mesh(`pz${i}`, () => {
          const card = std(0xc8955a, 0.85);
          const top = std(0xe8b27a, 0.8);
          return new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.15, 0.95), [card, card, top, card, card, card]);
        });
        const k = clamp01((t - t0) / 0.35);
        box.visible = t > t0;
        const restY = 0.08 + i * 0.16;
        box.position.set(l.x + (hash(i) - 0.5) * 0.1, lerp(6, restY, k * k), 0.5);
        box.rotation.y = (hash(i, 2) - 0.5) * 0.5;
      }
    },
    cam(t, w, l) {
      return shot(two(w, l, 7.2, 1.7), { pos: [l.x, 2.4, 7.2], look: [l.x, 2.1, 0], fov: 38 }, (t - 2.6) / 1.2);
    },
  },

  // Pedro: bebe, bebe, bebe… e vomita em cima do adversário
  pedro: {
    name: 'Resenha Que Deu Ruim',
    dur: 5.6,
    sim(c) {
      c.w.state = 'victory';
      c.l.state = 'hitstun';
      c.l.stateTimer = -99;
      c.once(0.4, () => c.sfx('crowd_ooh', 0.4));
      c.once(2.2, () => c.sfx('crowd_ooh2', 0.6));
      c.once(2.4, () => c.sfx('whistle_funny', 0.5));
      c.once(4.2, () => c.sfx('crowd_laugh', 0.7));
      // o perdedor escorrega na poça no fim
      if (c.t > 4.0) {
        c.l.state = 'knockdown';
        c.l.stateTimer = c.t - 4.0;
      }
    },
    view(v, t, w, l) {
      const cooler = v.model('isopor', 'caixa-termica', 0.7);
      if (cooler) cooler.position.set(w.x - w.facing * 0.9, 0, 0.3);
      // garrafas voando para trás (bebeu e jogou fora)
      for (let i = 0; i < 6; i++) {
        const t0 = 0.4 + i * 0.28;
        const u = t - t0;
        const b = v.model(`gf${i}`, 'garrafa', 0.34);
        if (!b) continue;
        b.visible = u >= 0 && u <= 1.2;
        b.position.set(w.x - w.facing * (0.4 + u * 2.2), 2.0 + u * 2 - 4.9 * u * u, 0.2);
        b.rotation.set(0, 0, -w.facing * u * 9);
      }
      // garrafa na mão enquanto bebe
      const hb = v.model('gmao', 'garrafa', 0.32);
      if (hb) {
        hb.visible = t < 2.2;
        hb.position.set(w.x + w.facing * 0.22, 2.05 + Math.abs(Math.sin(t * 6)) * 0.05, 0.25);
        hb.rotation.set(0, 0, w.facing * (2.4 + Math.sin(t * 6) * 0.2));
      }
      // balança de bêbado
      if (t > 1.6) {
        w.rig.billboardGroup.rotation.z = Math.sin(t * 5) * 0.12 * clamp01((t - 1.6) / 0.5);
        tint(w, 0x7fdc6a, 0.35 * clamp01((t - 1.6) / 0.6));
      }
      // jato (arco verde) da boca do Pedro até o adversário
      const mouthX = w.x + w.facing * 0.25;
      const dx = l.x - mouthX;
      v.particles('jato', 140, 0x9ccc3a, 'drop', (i) => {
        const t0 = 2.3 + i * 0.012;
        const u = t - t0;
        if (u < 0 || u > 0.7) return null;
        const k = u / 0.7;
        return [mouthX + dx * k + (hash(i) - 0.5) * 0.15, 2.25 + 0.9 * Math.sin(k * Math.PI) - k * 0.9 + (hash(i, 2) - 0.5) * 0.12, 0.2, 0.8 + hash(i, 3) * 0.7];
      });
      if (t > 2.9) tint(l, 0x9ccc3a, 0.6 * clamp01((t - 2.9) / 0.4));
      if (t > 3.0) {
        const pool = v.mesh('poca', () => {
          const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), std(0x9ccc3a, 0.2));
          m.rotation.x = -Math.PI / 2;
          return m;
        });
        const k = easeOut((t - 3.0) / 0.8);
        pool.position.set(l.x, 0.02, 0.1);
        pool.scale.set(1.1 * k, 0.7 * k, 1);
      }
    },
    cam(t, w, l) {
      const a = close(w, w.facing * 0.3, 4.4, 1.8);
      return t < 2.0 ? a : shot(a, two(w, l, 6.4, 1.6), (t - 2.0) / 0.6);
    },
  },

  // Paula: avental e uma montanha de louça; anoitece e a panela cai na cabeça
  paula: {
    name: 'Louça Eterna',
    dur: 5.4,
    sim(c) {
      c.w.state = 'victory';
      c.l.state = c.t < 4.4 ? 'idle' : 'knockdown';
      c.l.stateTimer = c.t < 4.4 ? c.t : c.t - 4.4;
      c.once(0.3, () => c.sfx('whistle_funny', 0.5));
      for (let i = 0; i < 10; i++) c.once(0.6 + i * 0.25, () => c.sfx('hit', 0.35));
      c.once(4.3, () => {
        c.sfx('boing', 1);
        c.shake(0.2, 0.2);
      });
      c.once(4.7, () => c.sfx('crowd_laugh', 0.6));
    },
    view(v, t, _w, l) {
      // pilhas de pratos crescendo ao lado do perdedor
      // pratos 3D empilhando um a um (se o modelo não carregou, discos simples)
      let has3d = false;
      for (let i = 0; i < 48; i++) {
        const pile = i % 3;
        const n = Math.floor(i / 3);
        const tin = 0.6 + n * 0.16;
        const pm = v.model(`pr${i}`, 'prato', 0.1);
        if (!pm) break;
        has3d = true;
        pm.visible = t >= tin;
        if (!pm.visible) continue;
        const drop = 1 - clamp01((t - tin) / 0.14);
        pm.scale.set(pm.userData.baseScale, pm.userData.baseScale * 0.55, pm.userData.baseScale);
        pm.position.set(
          l.x - l.facing * (0.75 + pile * 0.55) + (hash(i) - 0.5) * 0.05,
          0.01 + n * 0.05 + drop * drop * 0.8,
          0.2 - pile * 0.25,
        );
        pm.rotation.set(0, hash(i, 3) * 6.28, (hash(i, 5) - 0.5) * 0.06);
      }
      if (!has3d) v.particles('pratos', 90, 0xf5f5f4, 'grain', (i) => {
        const pile = i % 3;
        const n = Math.floor(i / 3);
        const tin = 0.6 + n * 0.08;
        if (t < tin) return null;
        // pilhas ao lado (nunca na frente) do perdedor
        const px = l.x - l.facing * (0.75 + pile * 0.5);
        return [px + (hash(i) - 0.5) * 0.05, 0.04 + n * 0.045, 0.2 - pile * 0.25, 3.2, 0];
      });
      // relógio do tempo passando (anoitece)
      const dark = clamp01((t - 1.0) / 2.6) * 0.55;
      const shade = v.mesh('noite', () => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: 0x0b1030, transparent: true, opacity: 0, depthWrite: false }));
        m.renderOrder = 5;
        return m;
      });
      shade.position.set(l.x, 3, -4);
      (shade.material as THREE.MeshBasicMaterial).opacity = dark;
      // a panela cai na cabeça
      const pan = v.model('panela', 'panela', 0.6);
      if (pan) {
        const k = clamp01((t - 3.6) / 0.7);
        pan.visible = t > 3.6;
        pan.position.set(l.x, lerp(7, 2.0, k * k), 0.2);
        pan.rotation.z = t > 4.3 ? Math.sin(t * 30) * 0.2 : 0;
        if (t > 4.4) pan.position.y = 0.25;
      }
      if (t > 4.3) l.rig.billboardGroup.scale.y = 1 - 0.15 * Math.abs(Math.sin((t - 4.3) * 18)) * Math.exp(-(t - 4.3) * 4);
    },
    cam(t, _w, l) {
      return shot(close(l, 0.2, 5.2, 1.4), { pos: [l.x, 2.4, 6.6], look: [l.x, 1.2, 0], fov: 40 }, (t - 3.2) / 0.8);
    },
  },

  // Franciely: jato gigantesco de leite (caixa de leite gigante) que lava o adversário para longe
  franciely: {
    name: 'Leite Derramado',
    dur: 5.2,
    sim(c) {
      c.w.state = 'victory';
      c.once(0.5, () => c.sfx('whistle_funny', 0.5));
      c.once(1.3, () => c.sfx('crowd_ooh', 0.6));
      // empurrado pelo jato, escorregando
      if (c.t > 1.4 && c.t < 3.6) {
        c.l.state = 'hitstun';
        c.l.stateTimer = -99;
        c.l.vx = c.w.facing * 2.4;
        c.l.x += c.l.vx * c.dt;
      } else if (c.t >= 3.6) {
        c.l.state = 'knockdown';
        c.l.stateTimer = c.t - 3.6;
        c.l.vx = 0;
      }
      c.once(3.6, () => {
        c.sfx('boing', 0.8);
        c.sfx('crowd_laugh', 0.6);
      });
    },
    view(v, t, w, l) {
      // caixa de leite gigante ao lado dela, apontada para o adversário
      const lm = v.model('leite3d', 'leite-caixa', 1.8);
      const box = lm ?? v.mesh('caixa', () => {
        const cv = document.createElement('canvas');
        cv.width = 256;
        cv.height = 512;
        const g = cv.getContext('2d')!;
        g.fillStyle = '#f8fafc';
        g.fillRect(0, 0, 256, 512);
        g.fillStyle = '#2563eb';
        g.fillRect(0, 300, 256, 212);
        g.fillStyle = '#1e3a8a';
        g.font = 'bold 86px sans-serif';
        g.textAlign = 'center';
        g.fillText('LEITE', 128, 220);
        g.fillStyle = '#fff';
        g.font = 'bold 40px sans-serif';
        g.fillText('INTEGRAL', 128, 400);
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.9), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
        return m;
      });
      const k = easeOut((t - 0.2) / 0.5);
      box.position.set(w.x + w.facing * 0.85, lm ? 0.25 + (1 - k) * 0.4 : 0.9 * k + 0.25, 0.35);
      box.rotation.z = -w.facing * (lm ? 0.9 : 1.2) * clamp01((t - 0.8) / 0.4);
      box.scale.setScalar(Math.max(0.001, k) * (lm ? lm.userData.baseScale : 1));
      // jato branco
      const sx = w.x + w.facing * (lm ? 2.2 : 1.6);
      v.particles('leite', 220, 0xffffff, 'drop', (i) => {
        const t0 = 1.0 + i * 0.011;
        const u = t - t0;
        if (u < 0 || u > 0.55 || t0 > 3.5) return null;
        const reach = l.x - sx;
        const kk = u / 0.55;
        return [sx + reach * kk, 1.35 - kk * 0.4 + (hash(i) - 0.5) * 0.25 + Math.sin(kk * Math.PI) * 0.25, 0.3 + (hash(i, 2) - 0.5) * 0.3, 1.1 + hash(i, 3) * 1.1];
      });
      if (t > 1.4) tint(l, 0xffffff, 0.55 * clamp01((t - 1.4) / 0.6));
      if (t > 1.6) {
        const pool = v.mesh('poca', () => {
          const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), std(0xffffff, 0.15));
          m.rotation.x = -Math.PI / 2;
          return m;
        });
        const kk = easeOut((t - 1.6) / 1.2);
        pool.position.set((w.x + l.x) / 2 + w.facing * 0.6, 0.02, 0.1);
        pool.scale.set(2.2 * kk, 0.8 * kk, 1);
      }
    },
    cam(t, w, l) {
      return shot(close(w, w.facing * 0.6, 4.8, 1.5), two(w, l, 7.4, 1.5), (t - 0.9) / 0.7);
    },
  },

  // Daniel: rebola tanto que faz vento, e o adversário sai voando
  daniel: {
    name: 'Rebolado Tufão',
    dur: 5.2,
    sim(c) {
      c.w.state = 'victory';
      c.once(0.3, () => c.sfx('whistle_funny', 0.5));
      c.once(1.6, () => c.sfx('crowd_ooh', 0.6));
      if (c.t < 2.4) {
        c.l.state = 'hitstun';
        c.l.stateTimer = -99;
        // resistindo ao vento
        c.l.x += c.w.facing * 0.25 * c.dt * clamp01((c.t - 1.2) / 1);
      } else {
        // sai voando, girando, para longe e para o alto
        const u = c.t - 2.4;
        c.l.state = 'knockdown';
        c.l.stateTimer = u;
        c.l.x += c.w.facing * 9 * c.dt;
        c.l.y = 0.3 + u * 6;
        c.l.vy = 0;
      }
      c.once(2.4, () => {
        c.sfx('hitHeavy', 0.7);
        c.shake(0.3, 0.2);
      });
      c.once(3.4, () => c.sfx('crowd_laugh', 0.7));
    },
    view(v, t, w, l) {
      // rebolado: balanço rápido do quadril (sprite)
      const amp = clamp01(t / 0.6) * (t < 3.0 ? 1 : clamp01((3.6 - t) / 0.6));
      w.rig.billboardGroup.rotation.z = Math.sin(t * 26) * 0.16 * amp;
      w.rig.billboardGroup.position.x = Math.sin(t * 26 + 0.8) * 0.14 * amp;
      const sun = v.model('guarda-sol', 'praia-guarda-sol', 2.1);
      if (sun) {
        sun.position.set(w.x - w.facing * 1.1, 0, -0.4);
        sun.rotation.z = Math.sin(t * 6) * 0.08 * clamp01((t - 1) / 1);
      }
      // linhas de vento indo para o adversário
      v.particles('vento', 40, 0xe0f2fe, 'streak', (i) => {
        if (t < 0.9 || t > 3.6) return null;
        const per = 0.45;
        const ph = ((t - 0.9 + hash(i) * per) % per) / per;
        return [w.x + w.facing * (0.6 + ph * 4.5), 0.4 + hash(i, 2) * 2.2, 0.1 + (hash(i, 3) - 0.5) * 1.5, 1.2 * Math.sin(ph * Math.PI), 0];
      });
      if (t > 2.4) l.rig.billboardGroup.rotation.z = (t - 2.4) * 9;
    },
    cam(t, w, l) {
      return t < 2.3 ? shot(close(w, 0, 4.4, 1.2), two(w, l, 6.6, 1.5), (t - 1.2) / 0.8) : { pos: [w.x + w.facing * 2.2, 2.2, 8.6], look: [w.x + w.facing * 2.2, 2.0, 0], fov: 42 };
    },
  },

  // Tainara: chuva de arroz até sobrar só a cabeça do adversário
  tainara: {
    name: 'Chuva de Arroz',
    dur: 5.2,
    sim(c) {
      c.w.state = 'victory';
      c.l.state = 'hitstun';
      c.l.stateTimer = -99;
      c.once(0.4, () => c.sfx('crowd_ooh2', 0.5));
      for (let i = 0; i < 6; i++) c.once(0.8 + i * 0.4, () => c.sfx('hit', 0.3));
      c.once(3.6, () => {
        c.sfx('boing', 0.8);
        c.sfx('crowd_laugh', 0.6);
      });
    },
    view(v, t, _w, l) {
      const fill = easeOut((t - 0.8) / 2.8);
      v.particles('graos', 400, 0xfffbeb, 'grain', (i) => {
        const t0 = 0.4 + (i / 400) * 3.0;
        const u = t - t0;
        if (u < 0) return null;
        const y = 6 - 9 * u * u;
        const pileH = 1.55 * fill;
        if (y < pileH * 0.6) return null;
        return [l.x + (hash(i) - 0.5) * 1.6, y, 0.3 + (hash(i, 2) - 0.5) * 0.6, 1.4];
      });
      const pile = v.mesh('monte', () => new THREE.Mesh(new THREE.ConeGeometry(0.75, 1, 28), std(0xeee3c4, 0.95)));
      const ph = 1.55 * fill;
      pile.position.set(l.x, ph / 2, 0.3);
      pile.scale.set(Math.max(0.01, 0.35 + 0.65 * fill), Math.max(0.01, ph), Math.max(0.01, 0.35 + 0.65 * fill));
      const sack = v.model('saco', 'arroz', 0.9);
      if (sack) {
        sack.position.set(l.x + 0.2, 5.2 - 0.3 * Math.sin(t * 3), 0.3);
        sack.rotation.z = Math.PI * 0.85;
        sack.visible = t > 0.2 && t < 3.6;
      }
    },
    cam(t, w, l) {
      return shot(two(w, l, 7.2, 2.2), { pos: [l.x, 2.0, 6.6], look: [l.x, 1.5, 0], fov: 38 }, (t - 2.6) / 1);
    },
  },

  // Vinicius: corte na régua — capa de barbeiro, máquina zumbindo e o perdedor sai careca, brilhando
  vinicius: {
    name: 'Corte na Régua',
    dur: 5.4,
    sim(c) {
      c.w.state = 'victory';
      // de pé, paradinho na cadeira imaginária (sem a pose de tontura)
      c.l.state = 'idle';
      c.l.stateTimer = c.t;
      c.once(0.3, () => c.sfx('crowd_ooh', 0.5));
      for (let i = 0; i < 10; i++) c.once(1.3 + i * 0.22, () => c.sfx('hit', 0.18));
      c.once(3.7, () => {
        c.sfx('boing', 0.8);
        c.sfx('crowd_laugh', 0.7);
      });
    },
    view(v, t, w, l) {
      // topo da cabeça do perdedor, medido uma vez no próprio desenho
      const head = v.mesh('cabecaRef', () => {
        const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false }));
        const box = new THREE.Box3().setFromObject(l.rig.billboardGroup);
        m.userData.top = Number.isFinite(box.max.y) ? box.max.y - l.rig.root.position.y : 1.8;
        return m;
      });
      const top = (head.userData.top as number) || 1.8;
      // cadeira de barbeiro atrás
      const chair = v.mesh('cadeira', () => {
        const g = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.8), std(0xb91c1c, 0.5));
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.16), std(0xb91c1c, 0.5));
        back.position.set(0, 0.55, -0.35);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 0.55, 20), new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.8, roughness: 0.25 }));
        foot.position.y = -0.36;
        g.add(back, foot);
        return g;
      });
      chair.visible = t > 0.3;
      chair.position.set(l.x, 0.5 + (1 - easeOut((t - 0.3) / 0.4)) * 3, -0.5);
      // capa listrada
      const cape = v.mesh('capa', () => {
        const c = document.createElement('canvas');
        c.width = 128; c.height = 128;
        const g = c.getContext('2d')!;
        for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ef4444'; g.fillRect(i * 16, 0, 16, 128); }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 0.75, 24, 1, true), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide }));
      });
      const capeK = easeOut((t - 0.8) / 0.35);
      cape.visible = t > 0.8 && t < 4.9 && !drawnAs(l);
      cape.position.set(l.x, top - 0.98, 0.15);
      cape.scale.setScalar(Math.max(0.01, capeK));
      // máquina girando em volta da cabeça
      const clip = v.mesh('maquina', () => {
        const g = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.08), std(0x111827, 0.35));
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.085), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.9, roughness: 0.2 }));
        blade.position.y = 0.15;
        g.add(blade);
        return g;
      });
      const cutting = t > 1.2 && t < 3.6;
      clip.visible = cutting;
      const a = t * 9;
      clip.position.set(l.x + Math.cos(a) * 0.24, top - 0.08 + Math.sin(t * 23) * 0.02, 0.25 + Math.sin(a) * 0.18);
      clip.rotation.set(0.3, a, Math.PI * 0.6);
      // cabelo voando
      v.particles('cabelo', 140, 0x2a1d17, 'streak', (i) => {
        const t0 = 1.2 + (i / 140) * 2.4;
        const u = t - t0;
        if (u < 0 || u > 1.1) return null;
        const dir = hash(i) * Math.PI * 2;
        return [l.x + Math.cos(dir) * (0.15 + u * 1.2), top - 0.05 + u * 1.2 - 3.5 * u * u, 0.25 + Math.sin(dir) * 0.4, 0.3, dir];
      });
      // careca reluzente
      const bald = v.mesh('careca', () => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.23, 28, 16, 0, Math.PI * 2, 0, Math.PI / 1.8), new THREE.MeshStandardMaterial({ color: 0xd6a07a, roughness: 0.15, metalness: 0.1 }));
        const shine = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
        shine.position.set(-0.05, 0.13, 0.11);
        m.add(shine);
        return m;
      });
      const bk = easeOut((t - 3.6) / 0.25);
      bald.visible = t > 3.6 && drawnAs(l) !== 'famB';
      bald.position.set(l.x, top - 0.2, 0.06);
      bald.scale.set(bk, bk * 0.9, bk);
      // espelhinho na mão do vencedor
      const mirror = v.mesh('espelho', () => {
        const g = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshStandardMaterial({ color: 0xbfdbfe, metalness: 0.9, roughness: 0.05 }));
        const rim = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.24, 24), std(0x92400e, 0.6));
        rim.position.z = 0.001;
        g.add(rim);
        return g;
      });
      mirror.visible = t > 3.9;
      mirror.position.set(w.x + w.facing * 0.5, 1.35 + Math.sin(t * 4) * 0.03, 0.3);
      mirror.rotation.y = -w.facing * 0.6;
    },
    cam(t, w, l) {
      return shot(two(w, l, 7.4, 1.8), close(l, 0, 5.2, 1.65), (t - 1.0) / 0.9);
    },
  },

  // Dadá: faxina completa — passa um rodo gigante, o chão vira sabão e o perdedor sai
  // deslizando para fora da arena no meio das bolhas; o Dadá faz joinha e volta a esfregar
  dada: {
    name: 'Faxina Completa',
    dur: 5.4,
    sim(c) {
      c.w.state = 'victory';
      c.l.state = c.t < 1.6 ? 'hitstun' : 'knockdown';
      c.l.stateTimer = c.t < 1.6 ? -99 : Math.min(c.t - 1.6, 0.35);
      // empurrado pelo rodo e escorregando no sabão até sair da arena
      const dir = Math.sign(c.l.x - c.w.x) || 1;
      if (c.t > 1.35) c.l.x += dir * Math.min(11, (c.t - 1.35) * 9) * c.dt;
      c.once(0.25, () => c.sfx('whistle_funny', 0.6));
      c.once(1.35, () => {
        c.sfx('hit', 0.9);
        c.shake(0.18, 0.12);
      });
      c.once(1.6, () => c.sfx('whistle_fall', 0.7));
      c.once(2.6, () => c.sfx('crowd_laugh', 0.8));
      c.once(3.6, () => c.sfx('crowd_cheer', 0.5));
    },
    view(v, t, w, l) {
      const dir = Math.sign(l.x - w.x) || 1;
      // rodo gigante (cabo de madeira + esfregão) varrendo à frente do Dadá
      const rodo = v.mesh('rodoGigante', () => {
        const root = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false }));
        const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 10), std(0xb7793e, 0.6));
        cabo.rotation.z = Math.PI / 2.6;
        cabo.position.set(-0.55, 1.1, 0);
        const cabeca = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 1.5), std(0x60a5fa, 0.5));
        cabeca.position.set(0.55, 0.12, 0);
        root.add(cabo, cabeca);
        for (let i = 0; i < 16; i++) {
          const fio = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.32, 5), std(0xf5f5f4, 0.8));
          fio.position.set(0.62 + (i % 2) * 0.06, 0.02, -0.7 + (i / 15) * 1.4);
          fio.rotation.z = 0.4;
          root.add(fio);
        }
        return root;
      });
      const sweep = easeOut((t - 0.5) / 0.9);
      rodo.visible = t < 4.9;
      rodo.scale.set(dir, 1, 1);
      rodo.position.set(lerp(w.x + dir * 0.6, w.x + dir * 2.0, sweep) + Math.sin(t * 9) * 0.06 * (t > 1.6 ? 1 : 0), 0, 0.25);
      // poça de sabão espalhando pelo chão
      const poca = v.mesh('pocaSabao', () => {
        const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: 0xbfdbfe, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55 }));
        m.rotation.x = -Math.PI / 2;
        return m;
      });
      const spread = easeOut((t - 0.9) / 1.2);
      poca.visible = t > 0.9;
      poca.scale.set(0.3 + spread * 4.2, 0.3 + spread * 1.2, 1);
      poca.position.set(w.x + dir * (1.4 + spread * 2.6), 0.015, 0.2);
      // bolhas de sabão subindo
      v.particles('bolhas', 46, 0xe0f2fe, 'note', (i) => {
        const t0 = 1.0 + hash(i) * 3.4;
        const u = t - t0;
        if (u < 0 || u > 1.6) return null;
        const x0 = lerp(w.x + dir * 1.2, l.x, hash(i, 3));
        return [x0 + Math.sin(u * 4 + i) * 0.25, 0.2 + u * 1.5, (hash(i, 5) - 0.5) * 0.8, 0.6 + hash(i, 7) * 0.8];
      });
    },
    cam(t, w, l) {
      // a câmera fica com o Dadá e a poça: o perdedor sai deslizando de quadro
      const dir = Math.sign(l.x - w.x) || 1;
      const cx = w.x + dir * 2.2;
      const k = smooth((t - 1.4) / 1.4);
      return { pos: [cx, 2.0 + k * 0.4, 7.4 + k * 2.4], look: [cx + dir * k * 0.6, 1.1, 0], fov: 40 };
    },
  },

  // Mateus: hora da soneca — uma chupeta gigante voa até a boca do perdedor, o móbile de berço
  // desce girando com a cantiga de ninar e ele cai no sono ali mesmo, roncando
  mateus: {
    name: 'Hora da Soneca',
    dur: 5.6,
    sim(c) {
      c.w.state = 'victory';
      if (c.t < 3.0) {
        c.l.state = 'idle';
        c.l.stateTimer = c.t;
      } else {
        c.l.state = 'knockdown';
        c.l.stateTimer = c.t - 3.0;
      }
      c.once(0.4, () => c.sfx('whistle_funny', 0.6));
      c.once(0.9, () => c.sfx('boing', 0.8));
      c.once(1.4, () => c.sfx('crowd_ooh', 0.5));
      c.once(3.0, () => c.sfx('whistle_fall', 0.5));
      c.once(3.6, () => c.sfx('crowd_laugh', 0.7));
    },
    view(v, t, w, l) {
      const head = v.mesh('cabecaRefM', () => {
        const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false }));
        const box = new THREE.Box3().setFromObject(l.rig.billboardGroup);
        m.userData.top = Number.isFinite(box.max.y) ? box.max.y - l.rig.root.position.y : 1.8;
        return m;
      });
      // a caixa do desenho inclui sobra transparente: limita à altura de uma pessoa
      const top = Math.min(1.95, Math.max(1.3, (head.userData.top as number) || 1.8));
      // chupeta gigante voando do andador até a boca do perdedor
      const pac = v.mesh('chupetaGigante', () => {
        const g = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 28), std(0x7dd3fc, 0.3));
        g.rotation.x = Math.PI / 2;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 10, 24), std(0x38bdf8, 0.3));
        ring.position.z = -0.08;
        const bico = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.4, transparent: true, opacity: 0.9 }));
        bico.position.z = 0.09;
        bico.scale.set(1, 1, 1.4);
        const holder = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false }));
        holder.add(g, ring, bico);
        return holder;
      });
      const fly = easeOut((t - 0.3) / 0.6);
      pac.visible = t > 0.3;
      const mouthY = top - 0.24;
      const sleepK = smooth((t - 3.0) / 0.5);
      // deitado, a cabeça fica do lado oposto ao vencedor
      const px = lerp(lerp(w.x + w.facing * 0.4, l.x + l.facing * 0.05, fly), l.x - l.facing * 0.95, sleepK);
      pac.position.set(px, lerp(lerp(1.0, mouthY, fly) + Math.sin(fly * Math.PI) * 1.2, 0.5, sleepK), 0.35);
      pac.rotation.y = -l.facing * Math.PI / 2;
      pac.rotation.z = (1 - fly) * 8;
      // móbile de berço descendo e girando sobre o perdedor
      const mobile = v.mesh('mobile', () => {
        const g = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 40), std(0xfde68a, 0.4));
        g.rotation.x = Math.PI / 2;
        const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 8), std(0xe5e7eb, 0.4));
        holder.position.y = 0.6;
        const toys = [0xf9a8d4, 0x7dd3fc, 0xfde047, 0xa7f3d0, 0xc4b5fd];
        const root = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false }));
        root.add(g, holder);
        toys.forEach((col, i) => {
          const a = (i / toys.length) * Math.PI * 2;
          const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.4, 4), std(0xe5e7eb, 0.5));
          str.position.set(Math.cos(a) * 0.55, -0.2, Math.sin(a) * 0.55);
          const toy = i % 2 ? new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), std(col, 0.4)) : new THREE.Mesh(new THREE.OctahedronGeometry(0.13), std(col, 0.4));
          toy.position.set(Math.cos(a) * 0.55, -0.44, Math.sin(a) * 0.55);
          root.add(str, toy);
        });
        return root;
      });
      mobile.visible = t > 1.0;
      mobile.position.set(l.x, top + 0.75 + (1 - easeOut((t - 1.0) / 0.8)) * 4 - sleepK * (top - 0.9), 0);
      mobile.rotation.y = t * 1.6;
      // notinhas da cantiga e os Zzz
      v.particles('cantiga', 16, 0xfde68a, 'note', (i) => {
        if (t < 1.4) return null;
        const ph = ((t + hash(i) * 2) % 2) / 2;
        return [l.x + Math.cos(i * 2.4 + t) * 0.9, top + 0.2 + ph * 1.4, Math.sin(i * 2.4 + t) * 0.5, 0.7 * (1 - ph)];
      });
      // "Zzz" subindo enquanto ele dorme
      for (let i = 0; i < 3; i++) {
        const z = v.mesh(`zzz${i}`, () => {
          const c = document.createElement('canvas');
          c.width = 128; c.height = 128;
          const g = c.getContext('2d')!;
          g.font = '900 96px "Arial Black", sans-serif';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 10; g.strokeStyle = '#1e3a8a'; g.strokeText('Z', 64, 66);
          g.fillStyle = '#bfdbfe'; g.fillText('Z', 64, 66);
          const tex = new THREE.CanvasTexture(c);
          tex.colorSpace = THREE.SRGBColorSpace;
          return new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
        });
        const ph = ((t - 3.3 + i * 0.6) % 1.8) / 1.8;
        z.visible = t > 3.3 + i * 0.3;
        z.position.set(l.x - l.facing * 0.5 + ph * 0.5, 0.7 + ph * 1.3, 0.5);
        z.scale.setScalar(0.5 + ph * 0.8);
        (z.material as THREE.MeshBasicMaterial).opacity = 1 - ph * 0.8;
      }
    },
    cam(t, w, l) {
      return shot(two(w, l, 7.4, 1.9), close(l, 0, 5.0, 1.5), (t - 1.2) / 1.0);
    },
  },

  // Alana: hora do lanche — uma lancheira cor-de-rosa gigante cai do céu e engole o perdedor;
  // a tampa abre e ele sai lá de dentro de chupeta, no meio de uma chuva de figurinhas
  alana: {
    name: 'Lancheira Gigante',
    dur: 5.4,
    sim(c) {
      c.w.state = 'victory';
      c.l.state = 'hitstun';
      c.l.stateTimer = -99;
      c.once(0.2, () => c.sfx('whistle_fall', 0.7));
      c.once(1.0, () => {
        c.sfx('hitHeavy', 1);
        c.sfx('boing', 0.7);
        c.shake(0.3, 0.25);
        c.sparks(c.l.x, 0.5, 0xf472b6, 24);
      });
      c.once(2.7, () => c.sfx('boing', 0.9));
      c.once(3.0, () => c.sfx('crowd_laugh', 0.7));
      // sai pela tampa aberta
      c.l.y = c.t < 2.7 ? 0 : 1.15 * easeOut((c.t - 2.7) / 0.45);
      c.l.vy = 0;
    },
    view(v, t, _w, l) {
      const pink = 0xec4899;
      const box = v.mesh('lancheira', () => {
        const g = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 1.2), std(pink, 0.6));
        const band = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.12, 1.22), std(0xfbcfe8, 0.5));
        band.position.y = 0.2;
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.06), std(0xffffff, 0.3));
        latch.position.set(0, 0.42, 0.62);
        g.add(band, latch);
        return g;
      });
      const lid = v.mesh('tampa', () => {
        const pivot = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false }));
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 1.2), std(0xdb2777, 0.55));
        top.position.set(0, 0.09, 0.6);
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 8, 20, Math.PI), std(0xffffff, 0.35));
        handle.position.set(0, 0.18, 0.6);
        // corações de adesivo na tampa
        for (const dx of [-0.55, 0.55]) {
          const h = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
          h.rotation.x = -Math.PI / 2;
          h.position.set(dx, 0.185, 0.6);
          top.add(h);
          h.position.set(dx, 0.095, 0);
        }
        pivot.add(top, handle);
        return pivot;
      });
      const fall = easeOut((t - 0.3) / 0.7);
      const visible = t > 0.3 && t < 5.2;
      box.visible = lid.visible = visible;
      const by = 0.625 + (1 - fall) * 6;
      const squash = t > 1.0 && t < 1.3 ? 1 - Math.sin(((t - 1.0) / 0.3) * Math.PI) * 0.12 : 1;
      box.position.set(l.x, by * squash, 0);
      box.scale.set(1 + (1 - squash), squash, 1);
      lid.position.set(l.x, by + 0.625 * squash, -0.6);
      lid.rotation.x = t > 2.6 ? -1.9 * easeOut((t - 2.6) / 0.35) : 0;
      // dentro da lancheira o perdedor some até a tampa abrir
      l.rig.billboardGroup.visible = !(t > 1.0 && t < 2.7);
      // chupeta no perdedor quando ele sai
      const pac = v.mesh('chupeta', () => {
        const g = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 18), std(0x60a5fa, 0.3));
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 18), std(0x93c5fd, 0.3));
        shield.rotation.x = Math.PI / 2;
        shield.position.z = -0.03;
        g.add(shield);
        return g;
      });
      pac.visible = t > 2.9;
      pac.position.set(l.x + l.facing * 0.12, l.y + 1.35, 0.3);
      // chuva de figurinhas e estrelinhas
      v.particles('figurinhas', 70, 0xfde047, 'note', (i) => {
        const t0 = 2.7 + hash(i, 2) * 0.6;
        const u = t - t0;
        if (u < 0 || u > 1.8) return null;
        const dir = hash(i) * Math.PI * 2;
        return [l.x + Math.cos(dir) * u * 1.4, 1.8 + u * 2.4 - 2.6 * u * u, Math.sin(dir) * 0.6, 0.9, u * 6];
      });
    },
    cam(t, w, l) {
      return shot(two(w, l, 7.6, 2.0), { pos: [l.x, 2.2, 6.4], look: [l.x, 1.4, 0], fov: 38 }, (t - 2.3) / 0.9);
    },
  },

  // Gabi: show do Super L — o perdedor dança sem parar até cair cansado
  gabi: {
    name: 'Show do Super L',
    dur: 5.4,
    sim(c) {
      c.w.state = 'victory';
      c.once(0.3, () => c.sfx('crowd_cheer', 0.6));
      if (c.t < 4.0) {
        c.l.state = 'idle';
        c.l.stateTimer = c.t;
      } else {
        c.l.state = 'knockdown';
        c.l.stateTimer = c.t - 4.0;
      }
      c.once(4.0, () => {
        c.sfx('whistle_fall', 0.6);
        c.sfx('crowd_laugh', 0.6);
      });
    },
    view(v, t, w, l) {
      for (const side of [-1, 1]) {
        const sp = v.model(`som${side}`, 'caixa-som', 1.6);
        if (sp) {
          const k = easeOut(t / 0.5);
          sp.position.set(side < 0 ? w.x - w.facing * 1.3 : l.x + w.facing * 1.3, 0, -0.8);
          sp.scale.setScalar(sp.userData.baseScale * k * (1 + Math.max(0, Math.sin(t * 16)) * 0.05));
        }
      }
      // notas musicais saindo
      v.particles('notas', 24, 0xf9a8d4, 'note', (i) => {
        const per = 1.4;
        const ph = ((t + hash(i) * per) % per) / per;
        if (t < 0.4) return null;
        const side = i % 2 ? 1 : -1;
        const sx = side < 0 ? w.x - w.facing * 1.3 : l.x + w.facing * 1.3;
        return [sx + side * w.facing * ph * 0.6, 1.6 + ph * 2.2, -0.6, 1.1 * Math.sin(ph * Math.PI)];
      });
      // dancinha involuntária
      if (t < 4.0) {
        const a = clamp01((t - 0.6) / 0.5);
        l.rig.billboardGroup.rotation.z = Math.sin(t * 11) * 0.2 * a;
        l.rig.billboardGroup.position.y = Math.abs(Math.sin(t * 11)) * 0.18 * a;
      }
      // luzes coloridas de palco
      const hue = (t * 0.6) % 1;
      tint(l, new THREE.Color().setHSL(hue, 0.8, 0.6).getHex(), 0.3);
    },
    cam(t, w, l) {
      return shot(two(w, l, 8.2, 1.8), close(l, 0, 6, 1.4), (t - 2.2) / 1.2);
    },
  },

  // Davi: a tela vira jogo de 8 bits e o adversário "morre" piscando — GAME OVER
  davi: {
    name: 'Fim de Jogo 8-Bit',
    dur: 5.0,
    pixel: (t) => (t < 0.3 ? 0 : t > 4.7 ? 0 : 1),
    sim(c) {
      c.w.state = 'victory';
      c.once(0.3, () => c.sfx('chiptune', 0.8));
      if (c.t < 1.6) {
        c.l.state = 'hitstun';
        c.l.stateTimer = -99;
      } else {
        // pulinho de "morreu" dos jogos antigos e cai pelo chão
        const u = c.t - 1.6;
        c.l.state = 'hitstun';
        c.l.stateTimer = -99;
        c.l.y = 2.2 * u - 4.5 * u * u;
        c.l.vy = 0;
      }
    },
    view(v, t, w, l) {
      // pisca antes de "morrer"
      if (t > 0.6 && t < 1.6) l.rig.billboardGroup.visible = Math.floor(t * 12) % 2 === 0;
      if (t > 3.2) l.rig.billboardGroup.visible = false;
      const pad = v.model('controle', 'controle', 0.5);
      if (pad) {
        pad.position.set(w.x, 2.6 + Math.sin(t * 4) * 0.05, 0.4);
        pad.rotation.y = t * 2;
      }
    },
    cam(_t, w, l) {
      return two(w, l, 7.6, 1.6);
    },
  },
};

export function preloadFamilModels() {
  void preloadModels(FAMIL_MODELS);
}

// ------------------------------------------------------------------ apresentação "Mortal Kombat"
/**
 * Batidas de cada FAMILIALITY, no estilo dos Fatalities:
 *  - act: janela [início, fim] em que o vencedor faz o golpe (animação 'famil' do atlas; sem ela, o especial);
 *  - hits: instantes de impacto — câmera lenta, tela piscando, zoom no adversário e tremor.
 * Depois do último impacto o vencedor comemora com 'familEnd' (sem ela, a pose de vitória normal).
 */
export interface FamilBeats {
  act: [number, number];
  hits: number[];
  /** animação do golpe quando o lutador não tem quadros 'famil' (padrão: o especial) */
  anim?: string;
}
export const FAMIL_BEATS: Record<FighterId, FamilBeats> = {
  juraci: { act: [0.1, 1.5], hits: [1.2] },
  carlos: { act: [0.2, 2.9], hits: [2.6] },
  pedro: { act: [0.2, 2.5], hits: [2.2] },
  paula: { act: [3.4, 4.6], hits: [4.3] },
  franciely: { act: [0.4, 1.7], hits: [1.3, 3.6] },
  daniel: { act: [0.3, 2.7], hits: [1.6, 2.4], anim: 'dance' },
  tainara: { act: [0.3, 3.9], hits: [3.6] },
  vinicius: { act: [1.1, 4.0], hits: [3.7] },
  dada: { act: [0.2, 1.7], hits: [1.35] },
  mateus: { act: [0.4, 1.3], hits: [0.9, 3.0] },
  alana: { act: [0.2, 1.3], hits: [1.0] },
  gabi: { act: [3.2, 4.3], hits: [4.0] },
  davi: { act: [0.4, 1.8], hits: [1.5] },
};
/** câmera lenta logo depois de cada impacto (só o tempo do roteiro: igual no online/rollback) */
export const FAMIL_SLOW = { dur: 0.45, scale: 0.3 };
export const familSlowAt = (id: FighterId, t: number) =>
  FAMIL_BEATS[id].hits.some((h) => t >= h && t < h + FAMIL_SLOW.dur) ? FAMIL_SLOW.scale : 1;
/** quantos impactos já passaram em t */
export const familHitCount = (id: FighterId, t: number) => FAMIL_BEATS[id].hits.filter((h) => t >= h).length;
/** 1 logo no impacto, caindo a 0 em 0,5 s (zoom da câmera) */
export const familPunch = (id: FighterId, t: number) => {
  let k = 0;
  for (const h of FAMIL_BEATS[id].hits) if (t >= h && t < h + 0.5) k = Math.max(k, 1 - (t - h) / 0.5);
  return k;
};
