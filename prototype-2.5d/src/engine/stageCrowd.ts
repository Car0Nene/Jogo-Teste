import * as THREE from 'three';
import { assetUrl } from '../assetUrl';
import type { StageId } from '../data/stages';

/**
 * Plateia dos cenários pintados: pessoas recortadas (tools/build_crowd.py) em pé atrás da arena,
 * em duas fileiras de profundidade. Respiram, balançam o peso e torcem (pose de braços para cima,
 * pulinhos) quando a luta esquenta: golpe forte, combo, nocaute.
 *
 * Fica entre a pintura do fundo (z -14) e os objetos do cenário; os lutadores lutam em z ≈ 0,
 * então a plateia nunca cobre a ação.
 */

type Track = <T extends { dispose: () => void }>(item: T) => T;
export type CrowdEvent = 'hit' | 'big' | 'ko' | 'round';

interface CrowdRow {
  z: number;
  /** posições x de cada pessoa da fileira */
  xs: number[];
  /** altura de uma pessoa em pé (lutador ≈ 2.4) */
  h: number;
}

interface CrowdLayout {
  rows: CrowdRow[];
  /** cor multiplicada (luz do cenário; à noite mais escuro, para não competir com os lutadores) */
  tint: number;
  /** força da sombra no chão */
  shadow: number;
}

export const CROWDS: Partial<Record<StageId, CrowdLayout>> = {
  padaria: {
    rows: [
      { z: -12.6, xs: [-11.2, -7.2, -3.4, 1.2, 5.4, 10.6], h: 2.15 },
      { z: -11.3, xs: [-13.4, -9.3, -5.1, 3.3, 7.8], h: 2.2 },
    ],
    tint: 0xd9cfc8,
    shadow: 0.32,
  },
  quintal: {
    rows: [
      { z: -12.7, xs: [-12, -8.1, -4.2, -0.4, 3.4, 7.6, 11.8], h: 2.15 },
      { z: -11.4, xs: [-10.1, -6.2, 1.5, 9.8], h: 2.2 },
    ],
    tint: 0xd8c4b4,
    shadow: 0.34,
  },
  festa: {
    rows: [
      { z: -12.7, xs: [-12.4, -8.3, -4.1, 0, 4.3, 8.2], h: 2.15 },
      { z: -11.3, xs: [-10.4, -6.2, -2, 2.2, 6.3], h: 2.2 },
    ],
    tint: 0xb3a0a8,
    shadow: 0.4,
  },
  bar: {
    rows: [
      { z: -12.6, xs: [-11.6, -7.6, -3.6, 0.6, 4.6, 8.4], h: 2.15 },
      { z: -11.2, xs: [-9.6, -5.6, 2.6, 6.6], h: 2.2 },
    ],
    tint: 0xb6a8c4,
    shadow: 0.38,
  },
  praia: {
    rows: [
      { z: -12.8, xs: [-9.4, -5.6, -1.8, 2, 5.8, 9.6], h: 2.15 },
      { z: -11.5, xs: [-7.6, -3.6, 0.2, 4, 7.8, 11.6], h: 2.2 },
    ],
    tint: 0xddd2cc,
    shadow: 0.3,
  },
};

interface AtlasInfo {
  w: number;
  h: number;
  people: Array<{ idle: [number, number, number, number]; cheer: [number, number, number, number] }>;
}

interface Person {
  mesh: THREE.Mesh;
  shadow: THREE.Mesh;
  uv: THREE.BufferAttribute;
  who: number;
  flip: boolean;
  h: number;
  baseX: number;
  phase: number;
  /** limiar de empolgação para levantar os braços (uns torcem mais fácil que outros) */
  threshold: number;
  cheering: boolean;
  /** altura da malha na pose atual (sem a respiração) */
  sy: number;
  /** torcida espontânea de vez em quando, mesmo com a luta parada */
  soloT: number;
  nextSolo: number;
}

function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(0,0,0,1)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.55)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}

export interface StageCrowd {
  update: (t: number, dt: number) => void;
  react: (ev: CrowdEvent) => void;
}

export function buildStageCrowd(id: StageId, group: THREE.Group, anisotropy: number, track: Track): StageCrowd | null {
  const layout = CROWDS[id];
  if (!layout) return null;
  const root = new THREE.Group();
  root.name = 'plateia';
  group.add(root);

  const base = `/assets/stages/painted/${id}`;
  const tex = track(new THREE.TextureLoader().load(assetUrl(`${base}/plateia.webp`)));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  const mat = track(
    new THREE.MeshBasicMaterial({ map: tex, color: layout.tint, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide })
  );
  const shTex = track(shadowTexture());
  const shMat = track(new THREE.MeshBasicMaterial({ map: shTex, color: 0x000000, transparent: true, opacity: layout.shadow, depthWrite: false }));
  const shGeo = track(new THREE.PlaneGeometry(1, 1));

  const people: Person[] = [];
  let atlas: AtlasInfo | null = null;
  const rnd = rand(id.length * 7919 + id.charCodeAt(0));

  const setPose = (p: Person, pose: 'idle' | 'cheer') => {
    if (!atlas) return;
    const [x, y, w, h] = atlas.people[p.who][pose];
    const u0 = x / atlas.w;
    const u1 = (x + w) / atlas.w;
    const v1 = 1 - y / atlas.h;
    const v0 = 1 - (y + h) / atlas.h;
    const [a, b] = p.flip ? [u1, u0] : [u0, u1];
    // PlaneGeometry: (0,1) (1,1) (0,0) (1,0)
    p.uv.setXY(0, a, v1);
    p.uv.setXY(1, b, v1);
    p.uv.setXY(2, a, v0);
    p.uv.setXY(3, b, v0);
    p.uv.needsUpdate = true;
    const ih = atlas.people[p.who].idle[3];
    const k = p.h / ih; // mesma escala nas duas poses
    p.mesh.scale.set(w * k, h * k, 1);
    p.sy = h * k;
    p.cheering = pose === 'cheer';
  };

  void fetch(assetUrl(`${base}/plateia.json`))
    .then((r) => (r.ok ? (r.json() as Promise<AtlasInfo>) : null))
    .then((info) => {
      if (!info || !group.parent) return;
      atlas = info;
      const n = info.people.length;
      let k = 0;
      for (const row of layout.rows) {
        for (const x of row.xs) {
          const geo = track(new THREE.PlaneGeometry(1, 1));
          const mesh = new THREE.Mesh(geo, mat);
          // pés no chão: origem da malha embaixo
          geo.translate(0, 0.5, 0);
          const shadow = new THREE.Mesh(shGeo, shMat);
          shadow.rotation.x = -Math.PI / 2;
          const h = row.h * (0.9 + rnd() * 0.16);
          const p: Person = {
            mesh,
            shadow,
            uv: geo.getAttribute('uv') as THREE.BufferAttribute,
            who: (k * 5 + 1) % n,
            flip: rnd() < 0.5,
            h,
            baseX: x + (rnd() - 0.5) * 0.6,
            phase: rnd() * Math.PI * 2,
            threshold: 0.18 + rnd() * 0.6,
            cheering: false,
            sy: 1,
            soloT: 0,
            nextSolo: 3 + rnd() * 12,
          };
          mesh.position.set(p.baseX, 0, row.z);
          shadow.position.set(p.baseX, 0.01, row.z + 0.05);
          shadow.scale.set(h * 0.55, h * 0.2, 1);
          root.add(shadow, mesh);
          setPose(p, 'idle');
          people.push(p);
          k++;
        }
      }
    })
    .catch(() => {});

  let excitement = 0;
  let koHold = 0;

  return {
    react: (ev) => {
      if (ev === 'hit') excitement = Math.min(1, excitement + 0.16);
      else if (ev === 'big') excitement = Math.min(1, excitement + 0.42);
      else if (ev === 'round') excitement = Math.max(excitement, 0.55);
      else if (ev === 'ko') {
        excitement = 1;
        koHold = 3.2;
      }
    },
    update: (t, dt) => {
      if (koHold > 0) koHold -= dt;
      else excitement = Math.max(0, excitement - dt * 0.32);
      for (const p of people) {
        p.nextSolo -= dt;
        if (p.nextSolo <= 0) {
          p.soloT = 0.9 + Math.random() * 0.7;
          p.nextSolo = 6 + Math.random() * 14;
        }
        if (p.soloT > 0) p.soloT -= dt;
        const want = excitement > p.threshold || p.soloT > 0;
        if (want !== p.cheering) setPose(p, want ? 'cheer' : 'idle');
        const s = Math.sin(t * 1.6 + p.phase);
        let y = 0;
        let rot = s * 0.012;
        let x = p.baseX + Math.sin(t * 0.35 + p.phase) * 0.06; // troca o peso de perna
        if (p.cheering) {
          const hop = Math.abs(Math.sin(t * (7.5 + (p.phase % 1.5)) + p.phase));
          y = hop * 0.1 * p.h * (0.5 + excitement * 0.5);
          rot = Math.sin(t * 5 + p.phase) * 0.035;
          x += Math.sin(t * 3.2 + p.phase) * 0.05;
        } else {
          y = (s * 0.5 + 0.5) * 0.012 * p.h; // respiração
        }
        p.mesh.position.set(x, y, p.mesh.position.z);
        p.mesh.rotation.z = rot;
        p.mesh.scale.y = p.sy * (p.cheering ? 1 : 1 + s * 0.006);
        p.shadow.position.x = x;
        const sh = 1 - Math.min(0.5, y / p.h) * 0.8;
        p.shadow.scale.set(p.h * 0.55 * sh, p.h * 0.2 * sh, 1);
      }
    },
  };
}
