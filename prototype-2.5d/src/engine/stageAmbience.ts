import * as THREE from 'three';

/**
 * Vida no fundo dos cenários pintados: efeitos leves (sprites aditivos) posicionados em cima
 * dos elementos da pintura. Tudo segue o fundo quando ele faz paralaxe.
 *
 * Coordenadas: a pintura da padaria ocupa x -16.5..16.5 em z -14 (1 px da imagem 2240 = 0.01473).
 */

type Track = <T extends { dispose: () => void }>(item: T) => T;

export interface StageAmbience {
  /** nós que podem ser desligados no modo econômico */
  particles: THREE.Object3D[];
  update: (t: number, dt: number) => void;
}

function sprite(tex: THREE.Texture, color: number, opacity: number, track: Track): THREE.Sprite {
  const s = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: tex,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      })
    )
  );
  return s;
}

/** Padaria: vapor da máquina de café e da xícara, lâmpadas acesas e poeira na luz da janela. */
export function buildPadariaAmbience(
  group: THREE.Group,
  backdrop: THREE.Object3D,
  glowTex: THREE.Texture,
  track: Track
): StageAmbience {
  const root = new THREE.Group();
  root.name = 'padaria-ambience';
  group.add(root);
  const particles: THREE.Object3D[] = [];

  // --- vapor: máquina de espresso (na pintura) e xícara da mesinha (objeto recortado) ---
  type Puff = { s: THREE.Sprite; base: THREE.Vector3; phase: number; rise: number; size: number; follow: boolean };
  const puffs: Puff[] = [];
  const steamSources = [
    { at: new THREE.Vector3(-4.25, 6.0, -13.85), n: 8, rise: 1.9, size: 0.95, follow: true },
    { at: new THREE.Vector3(-8.62, 1.22, -4.95), n: 4, rise: 0.75, size: 0.3, follow: false },
  ];
  for (const src of steamSources) {
    for (let i = 0; i < src.n; i++) {
      const s = sprite(glowTex, 0xfff2e2, 0, track);
      (s.material as THREE.SpriteMaterial).blending = THREE.NormalBlending;
      (src.follow ? root : group).add(s);
      particles.push(s);
      puffs.push({ s, base: src.at.clone(), phase: i / src.n, rise: src.rise, size: src.size, follow: src.follow });
    }
  }

  // --- lâmpadas pendentes acesas (brilho em cima das lâmpadas pintadas) ---
  const bulbs = [
    new THREE.Vector3(-7.93, 9.86, -13.9),
    new THREE.Vector3(-0.09, 9.05, -13.9),
    new THREE.Vector3(8.61, 9.86, -13.9),
    new THREE.Vector3(15.83, 9.8, -13.9),
  ].map((p) => {
    const s = sprite(glowTex, 0xffc57a, 0.55, track);
    s.position.copy(p);
    s.scale.set(1.5, 1.5, 1);
    root.add(s);
    return s;
  });

  // --- poeira flutuando na luz que entra pela janela (lado esquerdo da sala) ---
  const quad = [
    [-15.6, 7.2, -12.6], [-12.8, 7.2, -12.6], // alto, perto da janela
    [-12.6, 0.4, -9.2], [-8.4, 0.4, -9.2], // baixo, já no chão
  ];
  const motes: Array<{ s: THREE.Sprite; k: number; u: number; sp: number }> = [];
  for (let i = 0; i < 16; i++) {
    const s = sprite(glowTex, 0xffe6b8, 0, track);
    s.scale.set(0.07, 0.07, 1);
    root.add(s);
    particles.push(s);
    motes.push({ s, k: (i * 0.618) % 1, u: (i * 0.377) % 1, sp: 0.03 + (i % 5) * 0.012 });
  }
  const lerp3 = (a: number[], b: number[], t: number) => a.map((v, j) => v + (b[j] - v) * t);

  return {
    particles,
    update: (t) => {
      // tudo que está "na pintura" acompanha a paralaxe do fundo
      root.position.x = backdrop.position.x;

      for (const p of puffs) {
        const k = (t * (0.28 / p.rise) + p.phase) % 1;
        const m = p.s.material as THREE.SpriteMaterial;
        m.opacity = Math.sin(k * Math.PI) * (p.follow ? 0.34 : 0.3);
        const sz = p.size * (0.55 + k * 1.3);
        p.s.scale.set(sz, sz, 1);
        p.s.position.set(
          p.base.x + Math.sin(t * 1.3 + p.phase * 9) * 0.12 * (0.3 + k),
          p.base.y + k * p.rise,
          p.base.z
        );
      }
      bulbs.forEach((b, i) => {
        const f = 0.5 + Math.sin(t * 2.1 + i * 1.7) * 0.03 + Math.sin(t * 13 + i * 5) * 0.012;
        (b.material as THREE.SpriteMaterial).opacity = f;
      });
            for (const m of motes) {
        const k = (m.k + t * m.sp) % 1; // desce devagar pelo raio
        const top = lerp3(quad[0], quad[1], m.u);
        const bot = lerp3(quad[2], quad[3], m.u);
        const pos = lerp3(top, bot, k);
        m.s.position.set(pos[0] + Math.sin(t * 0.7 + m.u * 20) * 0.25, pos[1] + Math.sin(t * 0.9 + m.k * 30) * 0.15, pos[2]);
        (m.s.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * 0.55;
      }
    },
  };
}
