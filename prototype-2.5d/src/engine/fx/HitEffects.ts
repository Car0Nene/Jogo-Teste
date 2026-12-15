/**
 * Efeitos de impacto da luta: faíscas (com pool de malhas reaproveitadas), corações e o "estouro"
 * dos golpes que derrubam. Também a limpeza padrão de efeitos (geometria/material liberados,
 * texturas compartilhadas mantidas). Extraído do GameEngine sem mudar o comportamento.
 */
import * as THREE from 'three';
import { buildBurstMesh } from '../propsBuilder';

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface DustPuff {
  sprite: THREE.Sprite;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

interface Burst {
  mesh: THREE.Group;
  life: number;
  maxLife: number;
}

/** Máximo de malhas de faísca guardadas para reuso. */
const SPARK_POOL_MAX = 160;

export class HitEffects {
  readonly sparkGeo: THREE.SphereGeometry;
  readonly heartGeo: THREE.ShapeGeometry;
  private sparks: SparkParticle[] = [];
  private bursts: Burst[] = [];
  private sparkMats = new Map<string, THREE.MeshBasicMaterial>();
  private sparkPool: THREE.Mesh[] = [];
  private dust: DustPuff[] = [];
  private dustTex: THREE.Texture | null = null;
  private dustPool: THREE.Sprite[] = [];

  constructor(private scene: THREE.Scene) {
    this.sparkGeo = new THREE.SphereGeometry(0.06, 8, 6);
    const heart = new THREE.Shape();
    heart.moveTo(0, -0.13);
    heart.bezierCurveTo(-0.3, 0.06, -0.14, 0.23, 0, 0.1);
    heart.bezierCurveTo(0.14, 0.23, 0.3, 0.06, 0, -0.13);
    this.heartGeo = new THREE.ShapeGeometry(heart);
  }

  /** Material compartilhado por cor (faísca redonda ou coração). */
  sparkMaterial(colorHex: number, hearts: boolean): THREE.MeshBasicMaterial {
    const key = `${colorHex}:${hearts ? 1 : 0}`;
    let mat = this.sparkMats.get(key);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex, side: hearts ? THREE.DoubleSide : THREE.FrontSide });
      this.sparkMats.set(key, mat);
    }
    return mat;
  }

  spawnSparks(x: number, y: number, colorHex: number, count = 10, hearts = false) {
    const mat = this.sparkMaterial(colorHex, hearts);
    const geo = hearts ? this.heartGeo : this.sparkGeo;
    for (let i = 0; i < count; i++) {
      const pooled = this.sparkPool.pop();
      const m = pooled ?? new THREE.Mesh(geo, mat);
      m.geometry = geo;
      m.material = mat;
      m.scale.setScalar(1);
      m.position.set(x, y, (Math.random() - 0.5) * 0.4);
      this.scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 5.2;
      this.sparks.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + 1.5,
        vz: (Math.random() - 0.5) * 2.5,
        life: 0.36 + Math.random() * 0.18,
        maxLife: 0.5,
      });
    }
  }

  spawnBurst(x: number, y: number) {
    const mesh = buildBurstMesh();
    mesh.position.set(x, y, 0.25);
    this.scene.add(mesh);
    this.bursts.push({ mesh, life: 0.24, maxLife: 0.24 });
  }

  /** Textura de nuvenzinha (gradiente redondo, gerada uma vez). */
  private dustTexture(): THREE.Texture {
    if (this.dustTex) return this.dustTex;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grd.addColorStop(0, 'rgba(255,255,255,0.9)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    this.dustTex = new THREE.CanvasTexture(c);
    return this.dustTex;
  }

  /**
   * Poeira no chão (pouso, investida, queda): nuvenzinhas que se espalham rente ao chão e somem.
   * strength 0.5..2; dir 0 = para os dois lados, ±1 = levanta para trás de quem arrancou.
   */
  spawnDust(x: number, y: number, strength = 1, dir: -1 | 0 | 1 = 0) {
    if (typeof document === 'undefined') return;
    const tex = this.dustTexture();
    const n = Math.round(4 + strength * 4);
    for (let i = 0; i < n; i++) {
      const side = dir === 0 ? (i % 2 === 0 ? 1 : -1) : -dir;
      let sp = this.dustPool.pop();
      if (!sp) {
        sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xd8c4a8, transparent: true, depthWrite: false, opacity: 0.6 }));
        sp.renderOrder = 5;
      }
      const size = (0.35 + Math.random() * 0.35) * (0.7 + strength * 0.35);
      sp.scale.setScalar(size);
      sp.position.set(x + side * Math.random() * 0.25, y + 0.08 + Math.random() * 0.12, 0.15 + (Math.random() - 0.5) * 0.5);
      (sp.material as THREE.SpriteMaterial).opacity = 0.55;
      this.scene.add(sp);
      const life = 0.45 + Math.random() * 0.35 + strength * 0.1;
      this.dust.push({
        sprite: sp,
        vx: side * (0.8 + Math.random() * 1.6) * (0.6 + strength * 0.5),
        vy: 0.2 + Math.random() * 0.5,
        life,
        maxLife: life,
        size,
      });
    }
  }

  update(dt: number) {
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const d = this.dust[i];
      d.life -= dt;
      const k = 1 - Math.max(0, d.life / d.maxLife);
      d.vx *= Math.exp(-3.2 * dt);
      d.vy *= Math.exp(-2.5 * dt);
      d.sprite.position.x += d.vx * dt;
      d.sprite.position.y += d.vy * dt;
      d.sprite.scale.setScalar(d.size * (1 + k * 1.6));
      (d.sprite.material as THREE.SpriteMaterial).opacity = 0.55 * (1 - k) * (1 - k);
      if (d.life <= 0) {
        this.scene.remove(d.sprite);
        if (this.dustPool.length < 60) this.dustPool.push(d.sprite);
        this.dust.splice(i, 1);
      }
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= dt;
      const t = 1 - Math.max(0, b.life / b.maxLife);
      b.mesh.scale.setScalar(0.7 + Math.sin(t * Math.PI) * 0.55);
      if (b.life <= 0) {
        this.removeFx(b.mesh);
        this.bursts.splice(i, 1);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.vy -= 14 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(Math.max(0.01, s.life / s.maxLife));
      if (s.life <= 0) {
        this.releaseSpark(s.mesh);
        this.sparks.splice(i, 1);
      }
    }
  }

  /** Remove todas as faíscas e estouros em cena (troca de round/partida). */
  clear() {
    for (const d of this.dust) {
      this.scene.remove(d.sprite);
      if (this.dustPool.length < 60) this.dustPool.push(d.sprite);
    }
    this.dust = [];
    for (const b of this.bursts) this.removeFx(b.mesh);
    this.bursts = [];
    for (const s of this.sparks) this.releaseSpark(s.mesh);
    this.sparks = [];
  }

  /** Tira um efeito de cena e libera geometria/material (texturas são compartilhadas e ficam). */
  removeFx(obj: THREE.Object3D) {
    this.scene.remove(obj);
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      // modelos 3D compartilhados (models3d.ts): a cópia sai de cena, geometria/material ficam
      if (!mesh.isMesh || mesh.userData.sharedAsset) return;
      if (!this.isShared(mesh.geometry)) mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) m?.dispose();
    });
  }

  /** Geometrias que pertencem a este sistema e não podem ser liberadas por quem limpa a cena. */
  isShared(geo: THREE.BufferGeometry | undefined): boolean {
    return geo === this.sparkGeo || geo === this.heartGeo;
  }

  dispose() {
    this.clear();
    this.sparkGeo.dispose();
    this.heartGeo.dispose();
    for (const m of this.sparkMats.values()) m.dispose();
    this.sparkMats.clear();
    this.sparkPool = [];
    for (const sp of this.dustPool) (sp.material as THREE.SpriteMaterial).dispose();
    this.dustPool = [];
    this.dustTex?.dispose();
    this.dustTex = null;
  }

  private releaseSpark(m: THREE.Mesh) {
    this.scene.remove(m);
    if (this.sparkPool.length < SPARK_POOL_MAX) this.sparkPool.push(m);
  }
}
