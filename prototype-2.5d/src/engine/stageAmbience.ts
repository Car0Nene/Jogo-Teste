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

/**
 * Vida dos outros cenários pintados (quintal, festa, bar, praia): partículas leves em 3D de verdade
 * (em profundidades diferentes, então fazem paralaxe com a câmera) e um véu de ar entre a pintura e a
 * plateia, que separa os planos e dá a sensação de distância.
 */
export function buildStageAtmosphere(
  id: string,
  group: THREE.Group,
  glowTex: THREE.Texture,
  fogColor: number,
  track: Track
): StageAmbience {
  const particles: THREE.Object3D[] = [];
  const updates: Array<(t: number, dt: number) => void> = [];

  // véu de ar: faixa com degradê logo na frente da pintura (mais denso perto do chão)
  {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 128;
    const g = c.getContext('2d')!;
    const grd = g.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.35)');
    grd.addColorStop(1, 'rgba(255,255,255,0.75)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 4, 128);
    const tex = track(new THREE.CanvasTexture(c));
    const haze = new THREE.Mesh(
      track(new THREE.PlaneGeometry(60, 6)),
      track(new THREE.MeshBasicMaterial({ map: tex, color: fogColor, transparent: true, opacity: 0.32, depthWrite: false, fog: false }))
    );
    haze.position.set(0, 2.6, -13.3);
    haze.name = 'veu-de-ar';
    group.add(haze);
  }

  const add = (color: number, opacity: number, additive: boolean) => {
    const s = sprite(glowTex, color, opacity, track);
    if (!additive) (s.material as THREE.SpriteMaterial).blending = THREE.NormalBlending;
    group.add(s);
    particles.push(s);
    return s;
  };

  if (id === 'quintal') {
    // folhas da mangueira caindo devagar, girando, e poeira dourada no sol de fim de tarde
    const leaves = Array.from({ length: 10 }, (_, i) => ({
      s: add(i % 3 === 0 ? 0x8a6a2a : 0x5f7a2e, 0.9, false),
      x0: -14 + (i * 3.1) % 28,
      z: -10 + (i * 1.7) % 7,
      sp: 0.35 + (i % 4) * 0.08,
      ph: i * 1.37,
    }));
    for (const l of leaves) l.s.scale.set(0.16, 0.07, 1);
    const motes = Array.from({ length: 14 }, (_, i) => ({ s: add(0xffd9a0, 0, true), k: (i * 0.618) % 1, u: (i * 0.377) % 1 }));
    updates.push((t) => {
      for (const l of leaves) {
        const k = (t * l.sp * 0.12 + l.ph) % 1;
        l.s.position.set(l.x0 + Math.sin(t * 0.9 + l.ph) * 1.2 + k * 2, 7.5 - k * 7.6, l.z);
        (l.s.material as THREE.SpriteMaterial).rotation = t * 2 + l.ph;
        (l.s.material as THREE.SpriteMaterial).opacity = Math.min(1, Math.sin(k * Math.PI) * 3) * 0.85;
      }
      for (const m of motes) {
        const k = (m.k + t * 0.02) % 1;
        m.s.position.set(-15 + m.u * 30 + Math.sin(t * 0.5 + m.u * 9) * 0.6, 0.6 + k * 5, -9 + m.u * 5);
        m.s.scale.set(0.08, 0.08, 1);
        (m.s.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * 0.5;
      }
    });
  } else if (id === 'festa') {
    // fogueira (x 11.5, z -6.5): brilho tremendo e brasas subindo; vaga-lumes no escuro
    const fire = add(0xff8a2a, 0.6, true);
    fire.position.set(11.5, 1.0, -6.3);
    const embers = Array.from({ length: 22 }, (_, i) => ({ s: add(0xffa040, 0, true), ph: i / 22, dx: ((i * 0.37) % 1) - 0.5 }));
    const flies = Array.from({ length: 12 }, (_, i) => ({ s: add(0xd8ff8a, 0, true), u: (i * 0.618) % 1, v: (i * 0.271) % 1 }));
    updates.push((t) => {
      const f = 0.55 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.05;
      fire.scale.set(3.2 * f, 3.6 * f, 1);
      (fire.material as THREE.SpriteMaterial).opacity = f;
      for (const e of embers) {
        const k = (t * 0.32 + e.ph) % 1;
        e.s.position.set(11.5 + e.dx * 1.2 + Math.sin(t * 2 + e.ph * 30) * 0.3 * k, 0.9 + k * 5.5, -6.4 + e.dx);
        const sz = 0.09 * (1 - k * 0.6);
        e.s.scale.set(sz, sz, 1);
        (e.s.material as THREE.SpriteMaterial).opacity = (1 - k) * 0.95;
      }
      for (const fl of flies) {
        fl.s.position.set(-15 + fl.u * 24 + Math.sin(t * 0.4 + fl.v * 20) * 1.5, 1 + fl.v * 4 + Math.sin(t * 0.7 + fl.u * 13) * 0.5, -10 + fl.v * 6);
        fl.s.scale.set(0.12, 0.12, 1);
        (fl.s.material as THREE.SpriteMaterial).opacity = Math.max(0, Math.sin(t * 1.8 + fl.u * 40)) * 0.8;
      }
    });
  } else if (id === 'bar') {
    // neon pulsando no ar e fumacinha de churrasquinho subindo devagar
    const neons = [
      { c: 0xff3fa4, x: -6, y: 6.2 },
      { c: 0x38bdf8, x: 5.5, y: 6.6 },
      { c: 0xa855f7, x: 0, y: 7.4 },
    ].map((n, i) => {
      const s = add(n.c, 0.3, true);
      s.position.set(n.x, n.y, -13.6);
      s.scale.set(7, 4, 1);
      return { s, i };
    });
    const smoke = Array.from({ length: 10 }, (_, i) => ({ s: add(0xc9c0d8, 0, false), ph: i / 10 }));
    updates.push((t) => {
      for (const n of neons) {
        const flick = Math.sin(t * 37 + n.i) > 0.97 ? 0.4 : 1;
        (n.s.material as THREE.SpriteMaterial).opacity = (0.24 + Math.sin(t * 1.4 + n.i * 2) * 0.06) * flick;
      }
      for (const m of smoke) {
        const k = (t * 0.06 + m.ph) % 1;
        m.s.position.set(-8 + Math.sin(t * 0.3 + m.ph * 12) * 1.5 + k * 3, 1.2 + k * 6, -7.5);
        const sz = 0.8 + k * 2.4;
        m.s.scale.set(sz, sz, 1);
        (m.s.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * 0.16;
      }
    });
  } else if (id === 'praia') {
    // brilho do sol no mar (na pintura) e areia fininha levada pelo vento
    const sparks = Array.from({ length: 18 }, (_, i) => {
      const s = add(0xfff4d6, 0, true);
      s.position.set(-15 + ((i * 0.618) % 1) * 30, 2.2 + ((i * 0.371) % 1) * 1.4, -13.7);
      return { s, ph: i * 2.3 };
    });
    const sand = Array.from({ length: 16 }, (_, i) => ({ s: add(0xf3dcb2, 0, false), u: (i * 0.618) % 1, v: (i * 0.29) % 1 }));
    updates.push((t) => {
      for (const sp of sparks) {
        const k = Math.max(0, Math.sin(t * 2.2 + sp.ph));
        sp.s.scale.set(0.25 * k + 0.02, 0.25 * k + 0.02, 1);
        (sp.s.material as THREE.SpriteMaterial).opacity = k * k * 0.8;
      }
      for (const g of sand) {
        const k = (g.u + t * 0.09) % 1;
        g.s.position.set(-16 + k * 32, 0.15 + g.v * 1.1 + Math.sin(t * 3 + g.u * 20) * 0.08, -9 + g.v * 9);
        g.s.scale.set(0.05, 0.05, 1);
        (g.s.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * 0.6;
      }
    });
  }

  return { particles, update: (t, dt) => updates.forEach((u) => u(t, dt)) };
}
