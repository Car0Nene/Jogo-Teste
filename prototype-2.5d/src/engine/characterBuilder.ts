import * as THREE from 'three';
import { attackFrameIndex } from './combat/frameTiming';
import { FRAME_BOXES } from '../data/frameBoxes';
import { HD_ANIM_VERSION, HD_FORM_ANIMS } from '../data/hdAnimAtlas';
import { familReactTexture } from './finishers/familReact';
import { assetUrl } from '../assetUrl';
import { FIGHTERS, FighterId, FORMS, FormId } from '../data/fighters';
import { STAGES, StageId } from '../data/stages';
import { isBatizado } from '../data/igreja';
import {
  ATLAS_HD2_SCALE,
  ATLAS_HD3_SCALE,
  ATLAS_HD4_SCALE,
  ATLAS_HD_SCALE,
  ATLAS_SCALE,
  BASE_SPRITE_HEIGHT,
  CHAR_SPRITE_SCALE,
  DAVI_ATLAS_SCALE,
  SELECT_POSES,
  SPRITE_ATLAS,
  SpriteAnimMap,
  SpriteFrame,
  ANIM_PEAK,
} from '../data/spriteAtlas';
import { createContactShadowTexture } from './proceduralTextures';

const WORLD_UNIT_PER_GAME_PX = 0.0132;
const SCALE_STABLE_STATES = new Set<AnimState>([
  'idle',
  'walk',
  'backwalk',
  'run',
  'guard',
  'light',
  'medium',
  'heavy',
  'combo',
  'air',
  'special',
  'hitstun',
  'jump',
  'fall',
  'victory',
]);

let sharedAtlasTex: THREE.Texture | null = null;
let sharedAtlasHdTex: THREE.Texture | null = null;
let sharedAtlasHd2Tex: THREE.Texture | null = null;
const sharedFighterHd3Tex: Partial<Record<FighterId, THREE.Texture>> = {};
const sharedFighterHd4Tex: Partial<Record<FighterId, THREE.Texture>> = {};
const sharedFighterHd6Tex: Partial<Record<FighterId, THREE.Texture>> = {};
let sharedDaviTex: THREE.Texture | null = null;

export function configureSpriteTexture(tex: THREE.Texture, anisotropy: number): THREE.Texture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  return tex;
}

function getAtlasTexture(tier: 0 | 1 | 2, anisotropy: number): THREE.Texture {
  const existing = tier === 2 ? sharedAtlasHd2Tex : tier === 1 ? sharedAtlasHdTex : sharedAtlasTex;
  if (existing) return existing;

  const loader = new THREE.TextureLoader();
  const url =
    tier === 2
      ? assetUrl('/assets/sprites/fighters-hd.webp')
      : tier === 1
      ? assetUrl('/assets/sprites/pedro-hd.webp')
      : assetUrl('/assets/sprites/fighters.webp');
  const tex = configureSpriteTexture(loader.load(url), anisotropy);

  if (tier === 2) sharedAtlasHd2Tex = tex;
  else if (tier === 1) sharedAtlasHdTex = tex;
  else sharedAtlasTex = tex;
  return tex;
}

function getFighterHd3Texture(id: FighterId, anisotropy: number): THREE.Texture | undefined {
  if (id === 'pedro' || id === 'davi') return undefined;
  if (sharedFighterHd3Tex[id]) return sharedFighterHd3Tex[id];
  const loader = new THREE.TextureLoader();
  const tex = configureSpriteTexture(loader.load(assetUrl(`/assets/sprites/${id}-hd.webp`)), anisotropy);
  sharedFighterHd3Tex[id] = tex;
  return tex;
}

// ---------------------------------------------------------------- qualidade/memória dos atlas
/**
 * Tamanho real dos atlas -anim-hd (as coordenadas dos quadros são nesse tamanho). A versão "md"
 * (celular / GPU com limite de 4096 px) é a mesma arte reduzida para no máximo 3072 px: cabe em
 * qualquer GPU sem o navegador ter de reduzir 20 MP na hora (engasgo) e ocupa ~40% da memória.
 */
const HD_ANIM_FULL_SIZE: Partial<Record<FighterId, [number, number]>> = {"alana": [4608, 4242], "carlos": [5691, 5696], "dada": [4941, 4950], "daniel": [4776, 4783], "davi": [4608, 4292], "franciely": [4509, 4504], "gabi": [4643, 4645], "juraci": [4927, 4953], "mateus": [4893, 4985], "paula": [4517, 4551], "pedro": [5052, 5051], "tainara": [4561, 4565], "vinicius": [4705, 4685]};

let atlasProfile: 'full' | 'mobile' = 'full';
/** Quantos lutadores mantêm atlas na memória (os dois em cena + os últimos vistos). */
let atlasKeep = 9;
const atlasRecent: FighterId[] = [];

/** Chamado pelo motor no início: celular ou GPU limitada usam os atlas "md" e guardam menos. */
/** perfil de textura atual: 'mobile' usa versões -md mais leves (personagens e cenários) */
export function getAtlasProfile(): 'full' | 'mobile' {
  return atlasProfile;
}

export function setAtlasProfile(profile: 'full' | 'mobile', stage: 'full' | 'mobile' = profile) {
  atlasProfile = profile;
  stageProfile = stage;
  // cada atlas completo ocupa ~85–120 MB de GPU: guardar no máximo 4 (no celular, 3 dos leves)
  atlasKeep = profile === 'mobile' ? 3 : 4;
}

/**
 * Pouca memória (celular de até 4 GB ou qualidade Baixa): atlas "sm" de 2048 px no lugar do "md"
 * (3072 px). Cada lutador passa de ~45 MB para ~19 MB de memória de vídeo; vale na próxima luta.
 */
let atlasLow = false;
export function setAtlasLowMemory(low: boolean) {
  if (low === atlasLow) return;
  atlasLow = low;
  for (const id of Object.keys(sharedFighterHd6Tex) as FighterId[]) {
    sharedFighterHd6Tex[id]?.dispose();
    delete sharedFighterHd6Tex[id];
  }
}
export function getAtlasLowMemory(): boolean {
  return atlasLow;
}

let stageProfile: 'full' | 'mobile' = 'full';
/** cenários: chão em alta só quando a tela é grande (o chão ocupa a largura toda) */
export function getStageProfile(): 'full' | 'mobile' {
  return stageProfile;
}

function touchFighterAtlas(id: FighterId) {
  const i = atlasRecent.indexOf(id);
  if (i >= 0) atlasRecent.splice(i, 1);
  atlasRecent.push(id);
}

/**
 * Libera da GPU/memória os atlas de lutadores que não estão em cena e saíram da lista dos
 * últimos vistos. Sem isso, passear pela seleção no celular empilhava ~9 atlas enormes.
 */
export function releaseUnusedFighterAtlases(inScene: FighterId[]) {
  inScene.forEach(touchFighterAtlas);
  const keep = new Set<FighterId>([...inScene, ...atlasRecent.slice(-atlasKeep)]);
  for (const cache of [sharedFighterHd6Tex, sharedFighterHd4Tex, sharedFighterHd3Tex]) {
    for (const id of Object.keys(cache) as FighterId[]) {
      if (keep.has(id)) continue;
      cache[id]?.dispose();
      delete cache[id];
    }
  }
}

/** Atlas de animação completa (padrão Pedro), gerado por tools/build_fighter_hd.py. */
function getFighterHd6Texture(id: FighterId, anisotropy: number): THREE.Texture | undefined {
  const version = HD_ANIM_VERSION[id];
  if (!version) return undefined;
  touchFighterAtlas(id);
  if (sharedFighterHd6Tex[id]) return sharedFighterHd6Tex[id];
  const loader = new THREE.TextureLoader();
  const size = HD_ANIM_FULL_SIZE[id];
  const useSm = atlasLow && !!size;
  const useMd = (atlasProfile === 'mobile' || useSm) && !!size;
  const file = useSm ? `${id}-anim-sm.webp` : useMd ? `${id}-anim-md.webp` : `${id}-anim-hd.webp`;
  // "m2": o md foi refeito do hd em 14/12/2026 (o antigo tinha outra arrumação); muda a URL para o cache
  const ver = useSm ? `${version}s1` : useMd ? `${version}m2` : version;
  const tex = configureSpriteTexture(loader.load(assetUrl(`/assets/sprites/${file}?v=${ver}`)), anisotropy);
  // coordenadas dos quadros continuam no tamanho original
  if (useMd && size) tex.userData.srcSize = size;
  sharedFighterHd6Tex[id] = tex;
  return tex;
}

function getFighterHd4Texture(id: FighterId, anisotropy: number): THREE.Texture | undefined {
  if (id === 'davi') return undefined;
  if (sharedFighterHd4Tex[id]) return sharedFighterHd4Tex[id];
  const loader = new THREE.TextureLoader();
  const tex = configureSpriteTexture(loader.load(assetUrl(`/assets/sprites/${id}-specials-hd.webp`)), anisotropy);
  sharedFighterHd4Tex[id] = tex;
  return tex;
}

function getDaviTexture(anisotropy: number): THREE.Texture {
  if (sharedDaviTex) return sharedDaviTex;
  const loader = new THREE.TextureLoader();
  sharedDaviTex = configureSpriteTexture(loader.load(assetUrl('/assets/sprites/davi.webp')), anisotropy);
  return sharedDaviTex;
}

export type AnimState =
  | 'idle'
  | 'walk'
  | 'backwalk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'crouch'
  | 'guard'
  | 'light'
  | 'medium'
  | 'heavy'
  | 'combo'
  | 'air'
  | 'special'
  | 'transform'
  | 'hitstun'
  | 'knockdown'
  | 'victory';

export interface AnimContext {
  form: FormId;
  nextForm?: FormId;
  moveAnim?: string;
  moveTiming?: { startup: number; active: number; recovery: number };
  vy?: number;
  vx?: number;
  isSelectShowcase?: boolean;
  cameraPos?: THREE.Vector3;
  /** reação a golpe: duração do atordoamento (golpe forte = atordoamento longo) */
  stun?: number;
  /** escorregou (água do Dadá): reação de pé deslizando */
  slip?: boolean;
  /** nocaute de verdade: fica deitado, sem levantar */
  down?: boolean;
  /** quanto dura a queda até ficar de pé (estado knockdown) */
  knockdownDur?: number;
  /** altura do chão (m): caído no ar = arremessado/nocauteado voando */
  airY?: number;
  /** caído: tempo (s) já no chão */
  downTime?: number;
  /** caído: tempo mínimo no chão antes de levantar */
  downMin?: number;
  /** abertura de cinema: está falando (gesticula com os quadros "talk", se tiver) */
  talking?: boolean;
}

/** quadro de impacto das animações novas (folhas de pose): agarrão segura no 3º, provocação no 2º */
/** Distância (m do jogo) de um ciclo do andar/corrida filmados: define o ritmo das pernas pela velocidade. */
const WALK_CYCLE_DIST = 3.4;
const RUN_CYCLE_DIST = 4.6;

const GENERIC_PEAK: Record<string, number> = { grab: 2, taunt: 1 };

/**
 * Quadro de impacto medido no desenho (tools/build_frame_boxes.py): o de maior alcance. Só vale para a
 * arte da forma normal (as formas especiais têm outros quadros) e quando a animação é a mesma medida.
 */
function artStrike(id: FighterId, animKey: string, form: FormId | undefined, frames: SpriteFrame[]): number | undefined {
  if (form && form !== 'normal') return undefined;
  const a = FRAME_BOXES[id]?.anims[animKey];
  return a && a.f.length === frames.length ? a.strike : undefined;
}

/** O lutador tem quadros próprios para esta animação (ex.: 'grab', 'taunt', 'talk')? */
export function hasAnim(id: FighterId, key: string): boolean {
  return Boolean(SPRITE_ATLAS[id]?.[key]?.length);
}

/** cor da bênção (aura dourada da oração) */
export const BLESS_HEX = 0xffd76a;

/** Oração: o feixe de luz desce do céu enquanto ajoelha e some depois do louvor. Devolve 0..1. */
export function prayerBeamLevel(ctx: AnimContext, t: number): number {
  if (ctx.moveAnim !== 'pray' || !ctx.moveTiming) return 0;
  const su = ctx.moveTiming.startup;
  const end = su + ctx.moveTiming.active + ctx.moveTiming.recovery * 0.75;
  if (t < su * 0.45 || t > end) return 0;
  const up = Math.min(1, (t - su * 0.45) / (su * 0.4));
  const down = Math.min(1, (end - t) / 0.3);
  return Math.max(0, Math.min(up, down));
}

export interface CharacterRig {
  id: FighterId;
  root: THREE.Group;
  billboardGroup: THREE.Group;
  motionGroup: THREE.Group;
  spriteMesh: THREE.Mesh;
  spriteGeo: THREE.BufferGeometry;
  spriteMat: THREE.MeshStandardMaterial;
  depthMat: THREE.MeshDepthMaterial;
  trailMeshes: THREE.Mesh[];
  guardShield: THREE.Mesh;
  baptismBeam?: THREE.Mesh;
  haloMesh?: THREE.Mesh;
  auraRing: THREE.Mesh;
  auraLight: THREE.PointLight;
  contactShadow: THREE.Mesh;
  /**
   * Sombra com a forma da pose (quadro atual deitado no chão, escurecido): para quando a sombra de
   * verdade da luz está desligada (celular, qualidade média/baixa). O motor liga/desliga.
   */
  poseShadow: THREE.Mesh;
  poseShadowOn: boolean;
  /** andar/corrida: quadro atual do ciclo e tamanho (o motor toca o passo quando o pé encosta) */
  stepCycle: [number, number] | null;
  /** transições curtas procedurais (só imagem): virar de lado, pousar, agachar/levantar */
  tr: { facing: 1 | -1; turn: number; land: number; airY: number; crouch: number; crouchIn: boolean; state: string };
  anisotropy: number;
  atlasHd6Tex?: THREE.Texture;
  /** textura de um tier do atlas, carregada sob demanda */
  getTex(tier: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7): THREE.Texture | undefined;
  /** texturas já carregadas por este boneco (pré-envio à GPU) */
  loadedTextures(): THREE.Texture[];
  atlasTier: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  baseScale: number;
  baseShadowOpacity: number;
  hitFlashTimer: number;
  /** transição entre movimentos: o quadro anterior some por cima do novo (só visual) */
  ghostMesh: THREE.Mesh;
  ghostGeo: THREE.BufferGeometry;
  ghostMat: THREE.MeshStandardMaterial;
  ghostT: number;
  lastAnimKey: string;
}

function createSpriteQuadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  // 4 vertices: 0=top-left, 1=top-right, 2=bottom-left, 3=bottom-right
  const positions = new Float32Array([
    -0.6, 2.0, 0,
    0.6, 2.0, 0,
    -0.6, 0.0, 0,
    0.6, 0.0, 0,
  ]);
  const normals = new Float32Array([
    0, 0, 1,
    0, 0, 1,
    0, 0, 1,
    0, 0, 1,
  ]);
  const uvs = new Float32Array([
    0, 1,
    1, 1,
    0, 0,
    1, 0,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([0, 2, 1, 1, 2, 3]);
  return geo;
}

export function buildCharacterRig(
  id: FighterId,
  anisotropy: number,
  shadowTex?: THREE.Texture
): CharacterRig {
  const spec = FIGHTERS[id];
  // Só o atlas moderno (tier 6) é carregado já; os antigos (0–5) só se algum quadro pedir.
  const atlasHd6Tex = getFighterHd6Texture(id, anisotropy);
  const atlasTex = atlasHd6Tex ?? getAtlasTexture(0, anisotropy);

  const loaded = new Set<THREE.Texture>([atlasTex]);
  const root = new THREE.Group();

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.54),
    new THREE.MeshBasicMaterial({
      map: shadowTex || createContactShadowTexture(),
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.012;
  root.add(contactShadow);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.86, 36),
    new THREE.MeshBasicMaterial({
      color: spec.auraColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  root.add(auraRing);

  const auraLight = new THREE.PointLight(spec.auraColor, 0, 4.6, 2);
  auraLight.position.set(0, 1.15, 0.55);
  root.add(auraLight);

  const billboardGroup = new THREE.Group();
  root.add(billboardGroup);

  const motionGroup = new THREE.Group();
  billboardGroup.add(motionGroup);

  const spriteGeo = createSpriteQuadGeometry();
  const spriteMat = new THREE.MeshStandardMaterial({
    map: atlasTex,
    alphaTest: 0.22,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.66,
    metalness: 0.05,
  });
  // luz de contorno: acende a borda do recorte do lado de onde vem a luz da arena
  const rimUniform = {
    uRimTint: { value: new THREE.Color(0xffb86b) },
    uRimPower: { value: 0.5 },
    uRimDir: { value: new THREE.Vector2(-1, 0.55) },
    uRimWidth: { value: 2.8 },
  };
  spriteMat.userData.rimUniform = rimUniform;
  
  // Xbox Edge pode ter problemas com shaders complexos: adiciona try-catch seguro
  spriteMat.onBeforeCompile = (shader) => {
    try {
      shader.uniforms.uRimTint = rimUniform.uRimTint;
      shader.uniforms.uRimPower = rimUniform.uRimPower;
      shader.uniforms.uRimDir = rimUniform.uRimDir;
      shader.uniforms.uRimWidth = rimUniform.uRimWidth;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying float vSpriteLocalY;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vSpriteLocalY = position.y;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uRimTint;
           uniform float uRimPower;
           uniform vec2 uRimDir;
           uniform float uRimWidth;
           varying float vSpriteLocalY;`
        )
        .replace(
          '#include <dithering_fragment>',
          `#ifdef USE_MAP
           // deslocamento em pixels de tela na direção da luz (já considera o espelhamento do sprite)
           vec2 lightPx = normalize(uRimDir) * uRimWidth;
           vec2 offUv = dFdx(vMapUv) * lightPx.x + dFdy(vMapUv) * lightPx.y;
           float aHere = texture2D(map, vMapUv).a;
           float aOut = 0.5 * (texture2D(map, vMapUv + offUv).a + texture2D(map, vMapUv + offUv * 0.5).a);
           float rimEdge = clamp(aHere - aOut, 0.0, 1.0);
           float groundBounce = smoothstep(0.0, 0.85, vSpriteLocalY);
           gl_FragColor.rgb += uRimTint * (rimEdge * uRimPower * (0.55 + 0.45 * groundBounce));
           #endif
           #include <dithering_fragment>`
        );
    } catch (err) {
      console.warn('Aviso de shader customizado (desabilitado):', err);
    }
  };

  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: atlasTex,
    alphaTest: 0.26,
  });

  const spriteMesh = new THREE.Mesh(spriteGeo, spriteMat);
  spriteMesh.castShadow = true;
  spriteMesh.receiveShadow = false;
  spriteMesh.customDepthMaterial = depthMat;
  spriteMesh.visible = false;
  motionGroup.add(spriteMesh);

  // sombra da pose: o mesmo quadro (mesma geometria) deitado para trás no chão, preto translúcido
  const poseShadowMat = new THREE.MeshBasicMaterial({
    map: atlasTex,
    color: 0x000000,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    alphaTest: 0.2,
  });
  const poseShadow = new THREE.Mesh(spriteGeo, poseShadowMat);
  poseShadow.rotation.x = -Math.PI / 2;
  poseShadow.scale.set(1, 0.5, 1);
  poseShadow.position.set(0, 0.014, 0);
  poseShadow.renderOrder = -1;
  poseShadow.visible = false;
  root.add(poseShadow);

  // transição entre movimentos (idle → andar, agachar, cair do pulo, fim de golpe, levantar):
  // cópia do quadro anterior que some em ~0,1 s por cima do novo, sem quadros novos desenhados
  const ghostGeo = createSpriteQuadGeometry();
  const ghostMat = new THREE.MeshStandardMaterial({
    map: atlasTex,
    alphaTest: 0.05,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    roughness: 0.66,
    metalness: 0.05,
  });
  const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat);
  ghostMesh.visible = false;
  ghostMesh.renderOrder = 1;
  billboardGroup.add(ghostMesh);

  // Motion-blur afterimage trails for dashes/runs
  const trailMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const tMat = new THREE.MeshBasicMaterial({
      map: atlasTex,
      alphaTest: 0.15,
      transparent: true,
      opacity: 0,
      color: spec.auraColor,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const tMesh = new THREE.Mesh(spriteGeo, tMat);
    tMesh.visible = false;
    motionGroup.add(tMesh);
    trailMeshes.push(tMesh);
  }

  // Translucent 3D energy guard shield arc
  const guardShield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.7, 16, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  guardShield.position.set(0.35, 0.95, 0.12);
  guardShield.visible = false;
  billboardGroup.add(guardShield);

  // Carlos Modo Fé floating 3D golden halo & baptism beam
  let haloMesh: THREE.Mesh | undefined;
  let baptismBeam: THREE.Mesh | undefined;
  if (id === 'carlos') {
    haloMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.022, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xffe478, transparent: true, opacity: 0.92 })
    );
    haloMesh.rotation.x = Math.PI / 2;
    haloMesh.position.set(0, 2.25, 0.05);
    haloMesh.visible = false;
    billboardGroup.add(haloMesh);
  }
  // feixe de luz do céu: Modo Fé do Carlos e a oração de quem é batizado
  if (id === 'carlos' || isBatizado(id)) {
    baptismBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.78, 5.0, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfff3b0,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    baptismBeam.position.set(0, 2.5, -0.05);
    baptismBeam.visible = false;
    billboardGroup.add(baptismBeam);
  }

  return {
    id,
    root,
    billboardGroup,
    motionGroup,
    spriteMesh,
    spriteGeo,
    spriteMat,
    depthMat,
    trailMeshes,
    guardShield,
    baptismBeam,
    haloMesh,
    auraRing,
    auraLight,
    contactShadow,
    poseShadow,
    poseShadowOn: false,
    stepCycle: null,
    tr: { facing: 1, turn: 0, land: 0, airY: 0, crouch: 0, crouchIn: false, state: '' },
    anisotropy,
    atlasHd6Tex,
    ghostMesh,
    ghostGeo,
    ghostMat,
    ghostT: 0,
    lastAnimKey: '',
    getTex(tier) {
      // 7: reação desenhada da FAMILIALITY (atlas pequeno da dupla, baixado no nocaute)
      if (tier === 7) return familReactTexture(id);
      const t =
        tier === 6
          ? getFighterHd6Texture(id, anisotropy)
          : tier === 5
          ? id === 'davi'
            ? getDaviTexture(anisotropy)
            : undefined
          : tier === 4
          ? getFighterHd4Texture(id, anisotropy)
          : tier === 3
          ? getFighterHd3Texture(id, anisotropy)
          : getAtlasTexture(tier as 0 | 1 | 2, anisotropy);
      if (t) loaded.add(t);
      return t;
    },
    loadedTextures: () => [...loaded],
    atlasTier: atlasHd6Tex ? 6 : 0,
    baseScale: CHAR_SPRITE_SCALE[id] || 1.2,
    baseShadowOpacity: 0.46,
    hitFlashTimer: 0,
  };
}

export function applyStageLightingToRig(rig: CharacterRig, stageId: StageId) {
  const st = STAGES[stageId];
  rig.spriteMat.color.setHex(st.charTint);
  rig.spriteMat.envMapIntensity = st.charEnvIntensity;
  const rim = rig.spriteMat.userData.rimUniform as
    | { uRimTint: { value: THREE.Color }; uRimPower: { value: number }; uRimDir: { value: THREE.Vector2 } }
    | undefined;
  if (rim) {
    rim.uRimTint.value.setHex(st.rimColor);
    rim.uRimPower.value = 0.25 + st.rimIntensity * 0.4;
    // contraluz: do lado oposto à luz principal, um pouco de cima (ou a direção pintada da arena)
    const dir = st.rimDir ?? [-Math.sign(st.keyPos[0] || 1), 0.6];
    rim.uRimDir.value.set(dir[0], dir[1]);
  }
  rig.spriteMat.needsUpdate = true;
  rig.baseShadowOpacity = st.shadowOpacity;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function pickFrame(frames: SpriteFrame[] | undefined, idx: number): SpriteFrame | null {
  if (!Array.isArray(frames) || !frames.length) return null;
  return frames[clamp(Math.floor(idx), 0, frames.length - 1)];
}

function cycleFrame(frames: SpriteFrame[] | undefined, fps: number, time: number): SpriteFrame | null {
  if (!Array.isArray(frames) || !frames.length) return null;
  const idx = Math.floor(Math.max(0, time) * fps) % frames.length;
  return frames[idx];
}

function attackFrame(
  frames: SpriteFrame[] | undefined,
  t: number,
  timing?: { startup: number; active: number; recovery: number },
  peak?: number,
  ref?: SpriteFrame | null
): SpriteFrame | null {
  if (!Array.isArray(frames) || !frames.length) return null;
  const n = frames.length;
  if (n === 1) return frames[0];
  if (peak === undefined && ref && n >= 3) peak = strikeFrameIndex(frames, ref);
  return frames[attackFrameIndex(n, t, timing, peak)];
}

/**
 * Quadro do impacto de uma animação de golpe: o que mais se afasta da pose parada (braço/perna
 * esticado = mais largo; salto/gancho = mais alto). O primeiro e o último quadro são preparação e
 * volta à guarda, então o impacto é sempre um quadro do meio. Assim o quadro do golpe esticado
 * coincide com os quadros ativos — exatamente quando o adversário sente o golpe.
 */
const strikeCache = new WeakMap<SpriteFrame[], number>();
function strikeFrameIndex(frames: SpriteFrame[], ref: SpriteFrame): number {
  const hit = strikeCache.get(frames);
  if (hit !== undefined) return hit;
  let best = 1;
  let bestScore = -1;
  for (let i = 1; i < frames.length - 1; i++) {
    const f = frames[i];
    const score = Math.max(Math.abs(f[2] - ref[2]) / ref[2], Math.abs(f[3] - ref[3]) / ref[3]);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  strikeCache.set(frames, best);
  return best;
}

interface PoseResult {
  /** andar/corrida: índice do quadro no ciclo e tamanho do ciclo (passo = pé tocando o chão) */
  cycle?: [number, number];
  frame: SpriteFrame | null;
  rot: number;
  dx: number;
  dy: number;
  sx: number;
  sy: number;
}

/**
 * Forma com roupa própria (Modo Fé, Gordão): toda animação que a forma não tem desenhada usa
 * quadros da própria forma, para o personagem nunca "trocar de roupa" no meio de um golpe ou pulo.
 */
const formAnimCache = new Map<string, SpriteAnimMap>();
function completeFormAnims(id: FighterId, form: string, fa: SpriteAnimMap): SpriteAnimMap {
  const key = `${id}@${form}`;
  const hit = formAnimCache.get(key);
  if (hit) return hit;
  const idle = fa.idle || [];
  const pick = (...names: string[]) => names.map((n) => fa[n]).find((f) => f && f.length) || idle;
  const out: SpriteAnimMap = { ...SPRITE_ATLAS[id] };
  for (const k of Object.keys(out)) out[k] = idle;
  Object.assign(out, {
    jump: [idle[0], pick('run')[1] ?? idle[0]],
    flykick: pick('medium'),
    crouch: idle,
    guard: idle,
    hurt: idle,
    knockdown: idle,
    getup: idle,
    win: pick('heavy'),
    special: pick('heavy'),
    combo: pick('medium'),
    hulkBlast: pick('heavy'),
    // animações das folhas novas não existem na roupa da forma: usa os golpes dela
    grab: pick('medium'),
    taunt: pick('heavy'),
    talk: idle,
  });
  Object.assign(out, fa);
  formAnimCache.set(key, out);
  return out;
}

function resolveSpritePose(
  id: FighterId,
  state: AnimState,
  stateTime: number,
  worldTime: number,
  ctx: AnimContext
): PoseResult {
  // Forma com roupa própria (ex.: Modo Fé do Carlos): as animações dela substituem as do personagem base.
  const formAnims = ctx.form ? HD_FORM_ANIMS[`${id}@${ctx.form}`] : undefined;
  const S = formAnims && state !== 'transform' ? completeFormAnims(id, ctx.form as string, formAnims) : SPRITE_ATLAS[id];
  const fallback = S.idle || [];
  const pose: PoseResult = {
    frame: fallback[0] || null,
    rot: 0,
    dx: 0,
    dy: 0,
    sx: 1,
    sy: 1,
  };
  if (!fallback.length) return pose;

  const t = stateTime;

  // Showcase idle/select animation on Title & Escolher Lutador screens
  if (ctx.isSelectShowcase) {
    // Cycle smoothly through idle frames and briefly highlight iconic select pose
    const sp = SELECT_POSES[id];
    const idleCycle = cycleFrame(S.idle, 5.5, worldTime + (id.length * 0.17));
    if (sp && S[sp.anim]?.[sp.frame] && Math.sin(worldTime * 0.85 + id.length) > 0.72) {
      pose.frame = S[sp.anim][sp.frame];
      pose.sy = 1 + Math.sin(worldTime * 4) * 0.014;
      pose.sx = 1 - Math.sin(worldTime * 4) * 0.008;
    } else {
      pose.frame = idleCycle;
      const breath = Math.sin(worldTime * 2.8 + id.length);
      pose.sy = 1 + breath * 0.014;
      pose.sx = 1 - breath * 0.008;
    }
    return pose;
  }

  // Transform state (choreographed HD 2.5D transformation animations!)
  if (state === 'transform') {
    const formKey = ctx.nextForm || ctx.form;
    const total = formKey === 'hulk' ? 1.3 : formKey === 'crente' ? 1.4 : 1.15;
    const nextFormArt = HD_FORM_ANIMS[`${id}@${formKey}`];
    const frames = nextFormArt?.idle?.length
      ? [nextFormArt.idle[0], nextFormArt.idle[1] ?? nextFormArt.idle[0]]
      : S[formKey] && S[formKey].length
      ? S[formKey]
      : fallback;
    // transformação com quadros próprios (gerados a partir das sprites): sequência inteira e, no fim,
    // um "estouro" de escala; o Gordão termina na arte gorda de verdade
    const tf = S[`tf_${formKey}`];
    if (tf && tf.length) {
      const k = clamp(t / total, 0, 0.999);
      const endAt = formKey === 'gordao' ? 0.72 : 0.8;
      if (k < endAt) {
        pose.frame = tf[Math.min(tf.length - 1, Math.floor((k / endAt) * tf.length))];
        pose.dy = Math.sin(t * 9) * 1.2;
      } else {
        const kk = (k - endAt) / (1 - endAt);
        pose.frame = formKey === 'gordao' && nextFormArt?.idle?.length ? frames[1] || frames[0] : tf[tf.length - 1];
        const pop = 1 + Math.sin(kk * Math.PI) * 0.07;
        pose.sx = pop;
        pose.sy = pop;
      }
      return pose;
    }
    switch (formKey) {
      case 'gordao':
        if (t < 0.65) {
          pose.frame = frames[0];
          pose.sy = 1 - Math.sin(((t % 0.16) / 0.16) * Math.PI) * 0.035;
          pose.sx = 1 + Math.sin(((t % 0.16) / 0.16) * Math.PI) * 0.02;
        } else {
          const k = clamp((t - 0.65) / (total - 0.65), 0, 1);
          pose.frame = frames[1] || frames[0];
          const swell = 1 + Math.sin(k * Math.PI) * 0.09;
          pose.sx = swell;
          pose.sy = swell;
        }
        break;
      case 'crente':
        if (t < 0.68) {
          pose.frame = frames[0];
          pose.dy = 2 * Math.sin(t * 6);
        } else {
          const k = clamp((t - 0.68) / (total - 0.68), 0, 1);
          pose.frame = frames[frames.length - 1];
          pose.sx = 1 + Math.sin(k * Math.PI) * 0.06;
          pose.sy = 1 + Math.sin(k * Math.PI) * 0.06;
        }
        break;
      case 'hulk':
        if (t < 0.62 && S.drink) {
          pose.frame = S.drink[0];
          pose.rot = -0.04 * Math.sin((t / 0.62) * Math.PI);
        } else if (S.hulkPower && S.hulkPower.length) {
          const power = clamp((t - 0.62) / (total - 0.62), 0, 1);
          pose.frame = pickFrame(S.hulkPower, Math.floor(power * S.hulkPower.length));
          pose.sx = pose.sy = 0.94 + Math.sin(power * Math.PI * 0.7) * 0.14;
        } else {
          pose.frame = pickFrame(S.hulk, 0);
        }
        break;
      case 'praia':
        pose.frame = t < 0.6 ? cycleFrame(S.dance || frames, 7, t) : frames[0];
        if (t >= 0.6) {
          const k = clamp((t - 0.6) / 0.55, 0, 1);
          pose.sx = pose.sy = 1 + Math.sin(k * Math.PI) * 0.08;
        }
        break;
      case 'brava':
      case 'paulaFury':
      case 'ricePower':
        if (t < 0.55) {
          pose.frame = frames[0];
          pose.dx = Math.sin(t * 65) * 2.5;
        } else {
          const k = clamp((t - 0.55) / (total - 0.55), 0, 1);
          pose.frame = frames[Math.min(frames.length - 1, 1)];
          pose.sx = pose.sy = 1 + Math.sin(k * Math.PI) * 0.09;
        }
        break;
      default:
        pose.frame = pickFrame(frames, Math.floor((t / total) * frames.length));
        break;
    }
    return pose;
  }

  const specialState = state === 'knockdown' || state === 'victory';

  // Big forms: Carlos Gordão & Pedro Monstrão
  const big =
    ctx.form === 'gordao' && S.gordao && !formAnims
      ? { idle: S.gordao[1] || S.gordao[0], windup: S.gordao[1] || S.gordao[0], pose: S.gordao[2] || S.gordao[1], hurt: S.hurt?.[0] || S.gordao[1] }
      : ctx.form === 'hulk' && S.hulk && !formAnims
      ? { idle: S.hulk[0], windup: S.hulk[0], pose: S.hulk[1] || S.hulk[0], hurt: S.hulk[0] }
      : null;

  if (big && !specialState) {
    if (state === 'light' || state === 'medium' || state === 'heavy' || state === 'combo' || state === 'air' || state === 'special') {
      const su = ctx.moveTiming?.startup ?? 0.1;
      const active = t >= su;
      const hulkBlast = ctx.form === 'hulk' && ctx.moveAnim === 'hulkBlast' ? S.hulkBlast : null;
      pose.frame =
        hulkBlast && hulkBlast.length
          ? attackFrame(hulkBlast, t, ctx.moveTiming)
          : active
          ? big.pose
          : big.windup;
      pose.dx = active ? 14 : -5;
      pose.sx = active ? 1.05 : 0.97;
    } else if (state === 'hitstun' || state === 'guard') {
      pose.frame = big.hurt;
      pose.rot = state === 'hitstun' ? -0.08 : 0;
    } else {
      pose.frame = big.idle;
      const bounce =
        state === 'walk' || state === 'run' || state === 'backwalk'
          ? Math.abs(Math.sin(t * 10)) * 0.05
          : Math.sin(worldTime * 5) * 0.015;
      pose.sy = 1 - bounce;
      pose.sx = 1 + bounce;
      if (state === 'crouch') {
        pose.sy = 0.82;
        pose.sx = 1.07;
      }
    }
    return pose;
  }

  // Natal Praia: Daniel wearing Santa hat & beach moves
  if (
    ctx.form === 'praia' &&
    S.praia &&
    ['idle', 'walk', 'backwalk', 'run', 'light', 'medium', 'heavy', 'special'].includes(state)
  ) {
    if (['light', 'medium', 'heavy', 'special'].includes(state)) {
      const su = ctx.moveTiming?.startup ?? 0.1;
      pose.frame = pickFrame(S.praia, t >= su ? 2 : 1);
    } else if (state === 'walk' || state === 'backwalk' || state === 'run') {
      pose.frame = t % 0.24 < 0.12 ? S.praia[1] : S.praia[0];
      pose.dy = -Math.abs(Math.sin(t * 11)) * 4;
    } else {
      pose.frame = S.praia[0];
      pose.dy = -Math.abs(Math.sin(worldTime * 5.5)) * 4;
    }
    return pose;
  }

  // Standard states mapped directly to original frame sequences
  switch (state) {
    case 'idle': {
      if (ctx.talking && S.talk?.length) {
        // abertura de cinema: gesticula enquanto fala (troca de gesto a cada ~0,4 s)
        pose.frame = cycleFrame(S.talk, 2.5, worldTime + id.length * 0.2);
        const breath = Math.sin(worldTime * 2.6 + id.length * 0.7);
        pose.sy = 1 + breath * 0.01;
        break;
      }
      pose.frame = id === 'davi' && ctx.form === 'daviPurple'
        ? S.daviPurple[1]
        : cycleFrame(S.idle, 1.5 * Math.max(4, S.idle?.length ?? 4), worldTime + id.length * 0.35); // mesmo ciclo com 4 ou 8 quadros
      const breath = Math.sin(worldTime * 2.6 + id.length * 0.7);
      pose.sy = 1 + breath * 0.012;
      pose.sx = 1 - breath * 0.006;
      pose.dy = -Math.max(0, breath) * 1.4;
      break;
    }
    case 'walk':
    case 'backwalk': {
      const frames = state === 'backwalk' ? [...(S.walk || fallback)].reverse() : S.walk || fallback;
      // passada no ritmo da velocidade (pé não "patina" no chão)
      const cadence = clamp(Math.abs(ctx.vx ?? 3.5) * 2.4, 6, 13);
      if (frames.length >= 12) {
        // andar filmado: o jogo anda a ~4,5 m/s (quase um trote); casar o pé com o chão deixava a perna
        // num ciclo de 0,37 s, nervoso demais para um passo de verdade (~1,2 s). Ciclo de ~0,75 s no
        // andar normal: o passo parece de gente e o deslize do pé fica pequeno na velocidade do jogo
        const period = clamp(WALK_CYCLE_DIST / Math.max(0.5, Math.abs(ctx.vx ?? 4.5)), 0.6, 1.1);
        pose.frame = cycleFrame(frames, frames.length / period, t);
        pose.cycle = [Math.floor(Math.max(0, t) * (frames.length / period)) % frames.length, frames.length];
      } else {
        // com quadros intermediários (8 em vez de 4) a passada é a mesma, só mais desenhos por passo
        pose.frame = cycleFrame(frames, cadence * Math.max(1, frames.length / 4), t);
        pose.cycle = [Math.floor(Math.max(0, t) * cadence * Math.max(1, frames.length / 4)) % frames.length, frames.length];
      }
      pose.dy = -Math.abs(Math.sin(t * cadence)) * 2.2;
      pose.rot = state === 'walk' ? 0.03 : -0.025;
      break;
    }
    case 'run': {
      const runFrames = S.run || S.walk || fallback;
      const filmed = runFrames.length > 4;
      // corrida filmada (12 quadros): mesmo ciclo, mais desenhos; o corpo já vem inclinado e quicando
      // corrida filmada: ciclo de ~0,5 s na velocidade da investida (sprint de verdade, não pedalada)
      pose.frame = filmed
        ? cycleFrame(runFrames, runFrames.length / clamp(RUN_CYCLE_DIST / Math.max(1, Math.abs(ctx.vx ?? 9)), 0.42, 0.75), t)
        : cycleFrame(runFrames, 12, t);
      pose.dy = filmed ? 0 : -Math.abs(Math.sin(t * 14)) * 3.5;
      pose.rot = filmed ? 0.015 : 0.07;
      pose.sx = 1.03;
      pose.sy = 0.98;
      break;
    }
    case 'crouch': {
      const cr = S.crouch || fallback;
      pose.frame = cr[t < 0.06 || cr.length < 2 ? 0 : 1 + (Math.floor(worldTime * 3) % (cr.length - 1))];
      break;
    }
    case 'guard': {
      pose.frame = pickFrame(S.guard || fallback, t < 0.05 ? 0 : 1);
      break;
    }
    case 'jump':
    case 'fall': {
      const jp = S.jump || fallback;
      const vy = ctx.vy ?? (state === 'jump' ? 5 : -5);
      if (jp.length > 4) {
        // pulo filmado: os quadros cobrem o voo inteiro em tempo igual (decolagem → topo → pouso);
        // com gravidade constante a velocidade vertical cai em linha reta, então ela diz a fase do voo
        const v0 = 12.5;
        const phase = clamp((v0 - vy) / (2 * v0), 0, 1);
        pose.frame = jp[Math.min(jp.length - 1, Math.round(phase * (jp.length - 1)))];
      } else pose.frame = vy > 4.2 ? pickFrame(jp, 0) : vy > -3 ? pickFrame(jp, Math.min(1, jp.length - 1)) : jp[jp.length - 1];
      const airStretch = clamp(Math.abs(vy) / 28, 0, 0.1);
      pose.sx = 1 - airStretch * 0.55;
      pose.sy = 1 + airStretch;
      break;
    }
    case 'air': {
      // chute aéreo com preparação → impacto → recolhe, no mesmo tempo dos quadros ativos
      if (S.flykick) pose.frame = attackFrame(S.flykick, t, ctx.moveTiming, artStrike(id, 'flykick', ctx.form, S.flykick), S.idle?.[0]) || pickFrame(S.flykick, 1);
      else if (id === 'juraci' || id === 'paula' || id === 'tainara') pose.frame = pickFrame(S.medium, 1) || pickFrame(S.medium, 0);
      else if (id === 'daniel') pose.frame = pickFrame(S.jump, S.jump && S.jump.length > 4 ? Math.round((S.jump.length - 1) / 2) : 2);
      else if (id === 'gabi') pose.frame = pickFrame(S.heavy, 2);
      else pose.frame = pickFrame(S.heavy, 1);
      break;
    }
    case 'light':
    case 'medium':
    case 'heavy':
    case 'combo':
    case 'special': {
      let animKey =
        ctx.moveAnim ||
        (state === 'combo'
          ? 'special'
          : state === 'special'
          ? S.special
            ? 'special'
            : S.dance
            ? 'dance'
            : 'heavy'
          : state);
      // golpe baixo sem quadros próprios (forma especial, atlas antigo): volta ao agachado com bote
      if ((animKey === 'lowLight' || animKey === 'lowHeavy') && !S[animKey]) animKey = 'crouch';
      const frames = S[animKey] || S.special || S.heavy || fallback;
      if (animKey === 'bundada' && S.bundada && S.bundada.length >= 12) {
        // 0-3 rebolando, 4-7 a bunda crescendo (durante o startup), 8-11 bundada e volta
        const su = ctx.moveTiming?.startup ?? 0.6;
        const rest = (ctx.moveTiming?.active ?? 0.16) + (ctx.moveTiming?.recovery ?? 0.4);
        const idx = t < su ? Math.floor((t / su) * 8) : 8 + Math.floor(clamp((t - su) / rest, 0, 0.999) * 4);
        pose.frame = S.bundada[Math.min(11, idx)];
        if (t >= su && t < su + 0.12) pose.dx = Math.sin(t * 90) * 3;
        break;
      }
      if (animKey === 'pray' && S.pray?.length) {
        // ajoelha de mãos juntas -> braços erguidos quando a luz chega -> de pé louvando
        const su = ctx.moveTiming?.startup ?? 1;
        const act = ctx.moveTiming?.active ?? 0.15;
        const rec = ctx.moveTiming?.recovery ?? 0.85;
        const praise = S.praise?.[0];
        pose.frame = t < su * 0.62 ? S.pray[0] : t < su + act + rec * 0.25 || !praise ? S.pray[1] ?? S.pray[0] : praise;
        if (t < su * 0.62) pose.dy = Math.sin(t * 5) * 1.2;
        break;
      }
      pose.frame = attackFrame(frames, t, ctx.moveTiming, ANIM_PEAK[`${id}:${animKey}`] ?? artStrike(id, animKey, ctx.form, frames) ?? GENERIC_PEAK[animKey], S.idle?.[0]);

      // Procedural anticipation/strike follow-through
      const su = ctx.moveTiming?.startup ?? 0.08;
      const act = ctx.moveTiming?.active ?? 0.1;
      const rec = ctx.moveTiming?.recovery ?? 0.2;
      if (animKey === 'crouch') {
        // golpe baixo (não há quadros próprios): agachado, recolhe e dá o bote para a frente rente ao
        // chão — o fraco é um soco curto, o forte uma rasteira longa que encosta o corpo no chão
        const sweep = state === 'heavy';
        const reach = sweep ? 44 : 28;
        if (t < su) {
          const k = t / Math.max(0.01, su);
          pose.dx = -reach * 0.25 * k;
          pose.rot = -0.04 * k;
          pose.sy = 1 - (sweep ? 0.06 : 0.03) * k;
        } else if (t < su + act) {
          const k = clamp((t - su) / Math.max(0.01, act), 0, 1);
          pose.dx = reach * Math.min(1, k * 2.2);
          pose.rot = sweep ? 0.16 : 0.09;
          pose.sx = sweep ? 1.12 : 1.07;
          pose.sy = sweep ? 0.9 : 0.96;
        } else {
          const k = clamp((t - su - act) / Math.max(0.01, rec), 0, 1);
          const ease = 1 - (1 - k) * (1 - k);
          pose.dx = reach * (1 - ease);
          pose.rot = (sweep ? 0.16 : 0.09) * (1 - ease);
          pose.sx = 1 + (sweep ? 0.12 : 0.07) * (1 - ease);
          pose.sy = 1 - (sweep ? 0.1 : 0.04) * (1 - ease);
        }
        break;
      }
      if (t < su) {
        const k = t / Math.max(0.01, su);
        pose.rot = -0.05 * k;
        pose.sx = 1 - 0.03 * k;
      } else if (t < su + act) {
        // impacto entra de estalo: no 1º instante o desenho estica na direção do golpe (o "quadro
        // borrado" dos clássicos) e assenta na pose de impacto
        const snap = clamp(1 - (t - su) / 0.05, 0, 1);
        pose.rot = 0.06 + 0.03 * snap;
        pose.sx = 1.05 + 0.08 * snap;
        pose.sy = 0.98 - 0.03 * snap;
        pose.dx = 6 * snap;
      } else {
        const k = clamp((t - su - act) / Math.max(0.01, rec), 0, 1);
        pose.rot = 0.06 * (1 - k);
        pose.sx = 1 + 0.04 * (1 - k);
      }
      break;
    }
    case 'hitstun': {
      if (S.hurt && S.hurt.length >= 4) {
        // reação proporcional ao golpe: leve = recua e volta; forte = jogado para trás com os braços
        // para cima, depois recua e se recompõe; escorregão = pose de quem perdeu o pé
        const stun = Math.max(0.15, ctx.stun ?? 0.3);
        const k = t / stun;
        if (t < 0) pose.frame = S.hurt[1]; // tonto (estrelinhas / TERMINA ELE!)
        else if (ctx.slip) pose.frame = S.hurt[3];
        else if (stun >= 0.42) pose.frame = k < 0.3 ? S.hurt[2] : k < 0.72 ? S.hurt[1] : S.hurt[0];
        else pose.frame = k < 0.18 ? S.hurt[0] : k < 0.7 ? S.hurt[1] : S.hurt[0];
        if (t >= 0 && !ctx.slip) {
          // impacto: tranco para trás que assenta; o forte também tomba um pouco o corpo
          const heavy = stun >= 0.42;
          const settle = clamp(k / 0.35, 0, 1);
          pose.rot = (heavy ? -0.07 : -0.035) * (1 - settle);
          pose.sx = 1 + (heavy ? 0.04 : 0.02) * (1 - settle);
          pose.sy = 1 - (heavy ? 0.03 : 0.015) * (1 - settle);
        }
      } else if (S.hurt && S.hurt.length) {
        pose.frame = pickFrame(S.hurt, Math.floor(Math.max(0, t) * 12));
      } else {
        pose.frame = pickFrame(S.guard, 1) || fallback[0];
        pose.rot = -0.15;
      }
      const k = clamp(t / 0.28, 0, 1);
      pose.dx = -6 * (1 - k) + Math.sin(t * 70) * 3 * (1 - k);
      break;
    }
    case 'knockdown': {
      const airborne = (ctx.airY ?? 0) > 0.06;
      const down = ctx.downTime ?? 0;
      // voou se passou algum tempo no ar (queda no chão: o tempo caído acompanha o do estado)
      const launched = airborne || (ctx.downTime !== undefined && t - down > 0.05);
      if (S.knockdown && S.knockdown.length >= 4 && launched) {
        // queda voando (nocaute, arremesso): de costas no ar, gira um pouco; no chão deita, levanta pelos joelhos
        const kd = S.knockdown;
        const dur = ctx.knockdownDur ?? 0.85;
        const canRise = !ctx.down && S.getup && S.getup.length >= 2;
        // levanta quando os dois tempos passarem: o do estado e o mínimo no chão
        const toRise = Math.max(dur - t, (ctx.downMin ?? 0.45) - down);
        if (airborne) {
          pose.frame = t < 0.1 ? kd[0] : kd[1];
          // tomba para trás enquanto voa (no máximo ~60°)
          pose.rot = -Math.min(1.05, t * 2.4);
        } else if (!canRise || toRise > 0.24) {
          pose.frame = down < 0.07 && kd[2] ? kd[2] : kd[3];
          // assenta no chão: sai da rotação do voo
          pose.rot = -Math.max(0, 1.05 * (1 - down / 0.08)) * (down < 0.08 ? 1 : 0);
        } else pose.frame = toRise > 0.12 ? S.getup![0] : S.getup![1];
      } else if (S.knockdown && S.knockdown.length >= 4) {
        // queda completa: cai para trás → senta → deita (quica no chão) → levanta pelos joelhos → de pé
        const kd = S.knockdown;
        const dur = ctx.knockdownDur ?? 0.85;
        const canRise = !ctx.down && S.getup && S.getup.length >= 2;
        const riseAt = dur - 0.24;
        if (t < 0.12) pose.frame = kd[0];
        else if (t < 0.22) pose.frame = kd[1];
        else if (!canRise || t < riseAt) {
          pose.frame = kd[3];
          // quique no chão logo que cai
          const b = t - 0.22;
          if (b < 0.16) pose.dy = -Math.sin((b / 0.16) * Math.PI) * 9;
        } else pose.frame = t < riseAt + 0.12 ? S.getup![0] : S.getup![1];
      } else if (S.knockdown && S.knockdown.length) {
        pose.frame = t < 0.22 ? S.knockdown[0] : S.knockdown[S.knockdown.length - 1];
      } else {
        const fallAmt = clamp(t / 0.25, 0, 1);
        pose.frame = fallback[0];
        pose.rot = -1.45 * fallAmt;
        pose.dy = 2.0 * fallAmt;
      }
      break;
    }
    case 'victory': {
      pose.frame = cycleFrame(S.win || S.heavy || fallback, 2.2, t);
      pose.dy = -Math.abs(Math.sin(t * 4.2)) * 3.5;
      break;
    }
  }

  return pose;
}

/** Duração (s) e opacidade inicial da transição entre movimentos. */
/**
 * Transições curtas dos clássicos 2D, feitas sem desenhos novos (só deformação do quadro):
 * - virar de lado: o corpo "fecha" (estreita) e abre do outro lado em ~0,1 s;
 * - pousar do pulo: amassa um pouco (joelho absorvendo) e volta em ~0,14 s;
 * - agachar/levantar: desce/sobe com uma leve compressão em ~0,08 s.
 */
const TURN_DUR = 0.1;
const LAND_DUR = 0.14;
const CROUCH_DUR = 0.08;
function applyShortTransitions(rig: CharacterRig, state: AnimState, facing: 1 | -1, ctx: AnimContext, dt: number, pose: PoseResult) {
  const tr = rig.tr;
  const airY = ctx.airY ?? 0;
  const free = state === 'idle' || state === 'walk' || state === 'backwalk' || state === 'guard' || state === 'crouch' || state === 'run';
  if (facing !== tr.facing) {
    if (tr.state && free) tr.turn = TURN_DUR;
    tr.facing = facing;
  }
  if (tr.airY > 0.3 && airY <= 0.02 && state !== 'knockdown' && state !== 'hitstun') tr.land = LAND_DUR;
  tr.airY = airY;
  const crouching = state === 'crouch';
  if (crouching !== tr.crouchIn && tr.state) {
    tr.crouch = CROUCH_DUR;
    tr.crouchIn = crouching;
  }
  tr.state = state;
  if (tr.turn > 0) {
    tr.turn = Math.max(0, tr.turn - dt);
    const k = Math.sin((tr.turn / TURN_DUR) * Math.PI);
    pose.sx *= 1 - 0.32 * k;
  }
  if (tr.land > 0 && free) {
    tr.land = Math.max(0, tr.land - dt);
    const k = Math.sin((tr.land / LAND_DUR) * Math.PI);
    pose.sy *= 1 - 0.09 * k;
    pose.sx *= 1 + 0.05 * k;
  } else if (!free) tr.land = 0;
  if (tr.crouch > 0) {
    tr.crouch = Math.max(0, tr.crouch - dt);
    const k = tr.crouch / CROUCH_DUR;
    // entrando: começa um pouco mais alto e "senta"; saindo: começa mais baixo e "sobe"
    pose.sy *= tr.crouchIn ? 1 + 0.1 * k : 1 - 0.08 * k;
  }
}

const BLEND_DUR = 0.1;
const BLEND_START_OPACITY = 0.6;
/** Estados que entram na hora, sem transição: golpe, impacto, queda, especial (resposta imediata). */
const NO_BLEND_INTO = new Set<AnimState>(['light', 'medium', 'heavy', 'combo', 'air', 'special', 'hitstun', 'knockdown', 'transform']);

function blendsInto(prevKey: string, next: AnimState): boolean {
  if (NO_BLEND_INTO.has(next)) return false;
  // levantar do chão e sair de um golpe/atordoamento ficam suaves; o resto também (andar, agachar, pular, defender)
  return prevKey !== '';
}

/** Copia o quadro que está na tela (forma, recorte do atlas e posição) para o fantasma da transição. */
function copyFrameToGhost(rig: CharacterRig) {
  const srcPos = rig.spriteGeo.getAttribute('position') as THREE.BufferAttribute;
  const srcUv = rig.spriteGeo.getAttribute('uv') as THREE.BufferAttribute;
  const dstPos = rig.ghostGeo.getAttribute('position') as THREE.BufferAttribute;
  const dstUv = rig.ghostGeo.getAttribute('uv') as THREE.BufferAttribute;
  (dstPos.array as Float32Array).set(srcPos.array as Float32Array);
  (dstUv.array as Float32Array).set(srcUv.array as Float32Array);
  dstPos.needsUpdate = true;
  dstUv.needsUpdate = true;
  rig.ghostGeo.computeBoundingSphere();
  rig.ghostMat.map = rig.spriteMat.map;
  // o fantasma fica onde o quadro estava (mesmo deslocamento, inclinação e escala)
  rig.ghostMesh.position.copy(rig.motionGroup.position);
  rig.ghostMesh.position.z = rig.motionGroup.position.z + 0.01;
  rig.ghostMesh.rotation.copy(rig.motionGroup.rotation);
  rig.ghostMesh.scale.copy(rig.motionGroup.scale);
}

export function applyRigFormAndFlash(
  rig: CharacterRig,
  formId: FormId,
  time: number,
  dt: number,
  /** bênção da oração ativa: aura dourada */
  blessed = false
) {
  const f = FORMS[formId];
  const d = 1 - Math.exp(-10 * dt);
  // forma com roupa própria desenhada (ex.: Modo Fé de terno): brilho leve para não lavar as cores
  const ownOutfit = formId !== 'normal' && !!HD_FORM_ANIMS[`${rig.id}@${formId}`];

  if (rig.haloMesh) {
    rig.haloMesh.visible = formId === 'crente';
    if (rig.haloMesh.visible) {
      rig.haloMesh.position.y = 2.28 + Math.sin(time * 4) * 0.05;
      rig.haloMesh.rotation.z = time * 1.5;
    }
  }

  const activeAura = formId !== 'normal';
  const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
  if (blessed && !activeAura) {
    auraMat.color.setHex(BLESS_HEX);
    auraMat.opacity = 0.36 + Math.sin(time * 6) * 0.12;
    const pulse = 1.05 + Math.sin(time * 5) * 0.12;
    rig.auraRing.scale.set(pulse, pulse, 1);
    rig.auraLight.color.setHex(BLESS_HEX);
    rig.auraLight.intensity = 1.5 + Math.sin(time * 7) * 0.4;
  } else if (activeAura) {
    auraMat.color.setHex(f.auraHex);
    auraMat.opacity = 0.32 + Math.sin(time * 8) * 0.1;
    const pulse = 1 + Math.sin(time * 7) * 0.1;
    rig.auraRing.scale.set(pulse, pulse, 1);
    rig.auraLight.color.setHex(f.auraHex);
    rig.auraLight.intensity = (ownOutfit ? 0.7 : 2.0) + Math.sin(time * 10) * (ownOutfit ? 0.2 : 0.55);
  } else {
    auraMat.opacity = THREE.MathUtils.lerp(auraMat.opacity, 0, d);
    rig.auraLight.intensity = THREE.MathUtils.lerp(rig.auraLight.intensity, 0, d);
  }

  if (rig.hitFlashTimer > 0) {
    rig.hitFlashTimer = Math.max(0, rig.hitFlashTimer - dt);
  }
  const flash = rig.hitFlashTimer > 0;
  if (flash) {
    rig.spriteMat.emissive.setHex(0xffffff);
    rig.spriteMat.emissiveIntensity = 0.85;
  } else if (activeAura) {
    rig.spriteMat.emissive.setHex(f.auraHex);
    rig.spriteMat.emissiveIntensity = ownOutfit ? 0.03 : 0.14;
  } else if (blessed) {
    rig.spriteMat.emissive.setHex(BLESS_HEX);
    rig.spriteMat.emissiveIntensity = 0.08 + Math.sin(time * 6) * 0.03;
  } else {
    rig.spriteMat.emissive.setHex(0x000000);
    rig.spriteMat.emissiveIntensity = 0;
  }
}

export function animateCharacterRig(
  rig: CharacterRig,
  state: AnimState,
  stateTime: number,
  worldTime: number,
  facing: 1 | -1,
  groundY: number,
  dt: number,
  ctx: AnimContext = { form: 'normal' }
) {
  // Cylindrical Y-billboarding toward camera so characters never look flat even during 3D orbit
  if (ctx.cameraPos) {
    const dxCam = ctx.cameraPos.x - rig.root.position.x;
    const dzCam = ctx.cameraPos.z - rig.root.position.z;
    rig.billboardGroup.rotation.y = Math.atan2(dxCam, dzCam);
  } else {
    rig.billboardGroup.rotation.y = 0;
  }

  // Ground shadow scaling with height
  const heightAboveFloor = Math.max(0, rig.root.position.y - groundY);
  const shadowScale = Math.max(0.42, 1 - heightAboveFloor * 0.16);
  rig.contactShadow.position.y = -heightAboveFloor + 0.012;
  rig.contactShadow.scale.set(shadowScale, shadowScale, 1);
  (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity =
    rig.baseShadowOpacity * shadowScale * (rig.poseShadowOn ? 0.7 : 1);
  // a sombra da pose fica no chão (não sobe com o pulo): some à medida que o lutador sobe
  rig.poseShadow.position.y = -heightAboveFloor + 0.014;
  // o quadro está espelhado pelo lado em que o lutador olha; a sombra acompanha
  rig.poseShadow.visible = rig.poseShadowOn && rig.spriteMesh.visible && heightAboveFloor < 3.5;
  (rig.poseShadow.material as THREE.MeshBasicMaterial).opacity = 0.4 * Math.max(0, 1 - heightAboveFloor * 0.28);

  // Toggle 3D guard shield & Carlos baptism light beam
  rig.guardShield.visible = state === 'guard';
  if (rig.guardShield.visible) {
    rig.guardShield.position.x = facing * 0.42;
    rig.guardShield.rotation.y = facing === 1 ? 0 : Math.PI;
  }
  if (rig.baptismBeam) {
    const pray = prayerBeamLevel(ctx, stateTime);
    const crente = state === 'transform' && (ctx.nextForm || ctx.form) === 'crente';
    rig.baptismBeam.visible = crente || pray > 0;
    const mat = rig.baptismBeam.material as THREE.MeshBasicMaterial;
    if (pray > 0 && !crente) {
      // desce do céu: estica de cima para baixo e pulsa de leve
      mat.opacity = 0.3 * pray + Math.sin(worldTime * 9) * 0.04 * pray;
      rig.baptismBeam.scale.set(0.8 + 0.3 * pray, 1.6, 0.8 + 0.3 * pray);
      rig.baptismBeam.position.y = 4.2 - 1.4 * pray;
    } else {
      mat.opacity = 0.38;
      rig.baptismBeam.scale.set(1, 1, 1);
      rig.baptismBeam.position.y = 2.5;
    }
  }

  const pose = resolveSpritePose(rig.id, state, stateTime, worldTime, ctx);
  rig.stepCycle = pose.cycle ?? null;
  applyShortTransitions(rig, state, facing, ctx, dt, pose);
  const frame = pose.frame;
  if (!frame) return;

  const [sx, sy, sw, sh, ax, ay, hdFlag] = frame;
  const tier: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 =
    hdFlag === 7 ? 7 : hdFlag === 6 ? 6 : hdFlag === 5 ? 5 : hdFlag === 4 ? 4 : hdFlag === 3 ? 3 : hdFlag === 2 ? 2 : hdFlag === 1 ? 1 : 0;
  // tiers 3/4 podem não existir para o lutador: cai no atlas geral, como antes
  const tex = rig.getTex(tier) ?? (tier === 3 || tier === 4 ? rig.getTex(0) : undefined);
  if (!tex) {
    rig.spriteMesh.visible = false;
    return;
  }
  const img = tex.image as { width?: number; height?: number } | undefined;

  if (!img || !img.width || !img.height) {
    // atlas ainda carregando: segura o último quadro em vez de piscar (só some se nunca desenhou)
    if (!rig.spriteMesh.userData.drawn) rig.spriteMesh.visible = false;
    return;
  }

  if (rig.atlasTier !== tier) {
    rig.atlasTier = tier;
    // trocar uma textura por outra não muda o shader: sem needsUpdate (evita reprocessar o material
    // a cada golpe que usa outro atlas — custava um engasgo pequeno no celular)
    rig.spriteMat.map = tex;
    rig.depthMat.map = tex;
    (rig.poseShadow.material as THREE.MeshBasicMaterial).map = tex;
    for (const tm of rig.trailMeshes) (tm.material as THREE.MeshBasicMaterial).map = tex;
  }

  // transição: o movimento mudou → o quadro que estava na tela vira o "fantasma" que some
  const animKey = state === 'light' || state === 'medium' || state === 'heavy' || state === 'combo' ? `${state}:${ctx.moveAnim ?? ''}` : state;
  if (rig.lastAnimKey && animKey !== rig.lastAnimKey && rig.spriteMesh.userData.drawn && blendsInto(rig.lastAnimKey, state)) {
    copyFrameToGhost(rig);
    rig.ghostT = BLEND_DUR;
  }
  rig.lastAnimKey = animKey;
  if (rig.ghostT > 0) {
    rig.ghostT = Math.max(0, rig.ghostT - dt);
    const k = rig.ghostT / BLEND_DUR;
    rig.ghostMat.opacity = BLEND_START_OPACITY * k * k;
    rig.ghostMesh.visible = rig.ghostT > 0;
    rig.ghostMat.color.copy(rig.spriteMat.color);
    rig.ghostMat.emissive.copy(rig.spriteMat.emissive);
  } else if (rig.ghostMesh.visible) rig.ghostMesh.visible = false;

  rig.spriteMesh.visible = true;
  rig.spriteMesh.userData.drawn = true;

  // atlas reduzido (celular): quadros em coordenadas do tamanho original
  const src = tex.userData.srcSize as [number, number] | undefined;
  const texW = src ? src[0] : img.width;
  const texH = src ? src[1] : img.height;
  const ad =
    tier === 6 || tier === 7
      ? ATLAS_HD_SCALE
      : tier === 4
      ? ATLAS_HD4_SCALE
      : tier === 3
      ? ATLAS_HD3_SCALE
      : tier === 5
      ? DAVI_ATLAS_SCALE
      : tier === 2
      ? ATLAS_HD2_SCALE
      : tier === 1
      ? ATLAS_HD_SCALE
      : ATLAS_SCALE;

  const keepIntentionalScale = ctx.form === 'gordao' || ctx.form === 'hulk' || state === 'crouch';
  const heightCorrection =
    tier !== 1 && tier !== 3 && tier !== 4 && tier !== 5 && tier !== 6 && tier !== 7 && SCALE_STABLE_STATES.has(state) && !keepIntentionalScale
      ? clamp((BASE_SPRITE_HEIGHT[rig.id] || sh) / sh, 0.86, 1.14)
      : 1;
  const formScale = ctx.form === 'hulk' ? 1.1 : ctx.form === 'gordao' ? 1.05 : 1;
  const s = rig.baseScale * heightCorrection * formScale;

  // Compute exact anchor-centered quad vertices in 3D world meters
  const leftLocal = (-ax / ad) * s * WORLD_UNIT_PER_GAME_PX;
  const rightLocal = ((sw - ax) / ad) * s * WORLD_UNIT_PER_GAME_PX;
  const bottomLocal = ((ay - sh) / ad) * s * WORLD_UNIT_PER_GAME_PX;
  const topLocal = (ay / ad) * s * WORLD_UNIT_PER_GAME_PX;

  const x0 = facing === 1 ? leftLocal : -rightLocal;
  const x1 = facing === 1 ? rightLocal : -leftLocal;

  const posAttr = rig.spriteGeo.getAttribute('position') as THREE.BufferAttribute;
  posAttr.setXYZ(0, x0, topLocal, 0);
  posAttr.setXYZ(1, x1, topLocal, 0);
  posAttr.setXYZ(2, x0, bottomLocal, 0);
  posAttr.setXYZ(3, x1, bottomLocal, 0);
  posAttr.needsUpdate = true;
  rig.spriteGeo.computeBoundingBox();
  rig.spriteGeo.computeBoundingSphere();

  // Half-texel inset prevents atlas bleeding
  const padU = 0.5 / img.width;
  const padV = 0.5 / img.height;
  const uMin = sx / texW + padU;
  const uMax = (sx + sw) / texW - padU;
  const vTop = 1 - sy / texH - padV;
  const vBot = 1 - (sy + sh) / texH + padV;

  const uLeft = facing === 1 ? uMin : uMax;
  const uRight = facing === 1 ? uMax : uMin;

  const uvAttr = rig.spriteGeo.getAttribute('uv') as THREE.BufferAttribute;
  uvAttr.setXY(0, uLeft, vTop);
  uvAttr.setXY(1, uRight, vTop);
  uvAttr.setXY(2, uLeft, vBot);
  uvAttr.setXY(3, uRight, vBot);
  uvAttr.needsUpdate = true;

  // Apply procedural squash, stretch, lean & step offset
  const pxOffset = pose.dx * facing * WORLD_UNIT_PER_GAME_PX;
  const pyOffset = -pose.dy * WORLD_UNIT_PER_GAME_PX;
  rig.motionGroup.position.set(pxOffset, pyOffset, 0);
  rig.motionGroup.rotation.z = -pose.rot * facing;
  rig.motionGroup.scale.set(pose.sx, pose.sy, 1);

  // Rastros: corrida/avanço rápido, o instante do golpe (borrão do braço/perna que vai) e o tranco
  // de um golpe forte recebido. Tudo só visual: lê o estado, não mexe na simulação.
  const showTrails = state === 'run' || (Math.abs(ctx.vx || 0) > 5.4 && state !== 'hitstun');
  const isStrike = state === 'light' || state === 'medium' || state === 'heavy' || state === 'combo' || state === 'special' || state === 'air';
  let strike = -1;
  if (isStrike && ctx.moveTiming && ctx.moveAnim !== 'pray') {
    const su = ctx.moveTiming.startup;
    const win = Math.max(0.06, Math.min(0.14, ctx.moveTiming.active + 0.04));
    if (stateTime >= su - 0.02 && stateTime < su + win) strike = clamp((stateTime - su + 0.02) / (win + 0.02), 0, 1);
  }
  const strikeHeavy = state === 'heavy' || state === 'special' || state === 'combo' || state === 'air';
  const hurtSmear = state === 'hitstun' && stateTime >= 0 && stateTime < 0.12 && (ctx.stun ?? 0) >= 0.42 ? 1 - stateTime / 0.12 : -1;
  for (let i = 0; i < rig.trailMeshes.length; i++) {
    const tm = rig.trailMeshes[i];
    const mat = tm.material as THREE.MeshBasicMaterial;
    if (strike >= 0) {
      const fade = 1 - strike;
      tm.visible = true;
      tm.position.set(-facing * (i + 1) * (strikeHeavy ? 0.2 : 0.13) * (0.4 + fade), 0, -(i + 1) * 0.05);
      mat.opacity = (strikeHeavy ? 0.36 : 0.26) * fade / (i + 1);
    } else if (hurtSmear >= 0) {
      tm.visible = true;
      tm.position.set(facing * (i + 1) * 0.16 * hurtSmear, 0, -(i + 1) * 0.05);
      mat.opacity = 0.28 * hurtSmear / (i + 1);
    } else if (showTrails) {
      tm.visible = true;
      tm.position.set(-facing * (i + 1) * 0.24, 0, -(i + 1) * 0.06);
      mat.opacity = 0.24 / (i + 1);
    } else {
      tm.visible = false;
    }
  }
}
