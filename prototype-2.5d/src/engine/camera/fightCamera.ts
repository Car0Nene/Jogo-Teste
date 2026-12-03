/**
 * Enquadramento da câmera de luta (puro, sem Three.js): mantém os dois lutadores inteiros na
 * área útil da tela (entre o placar e os controles), acompanha o pulo e aproxima no especial.
 * Extraído do GameEngine sem mudar o comportamento; o motor só aplica tremor e suavização.
 */
import type { FightFraming } from '../../platform/platform';

export interface FightCameraInput {
  x1: number;
  x2: number;
  /** altura do lutador mais alto (pulo) */
  maxY: number;
  framing: FightFraming;
  viewW: number;
  viewH: number;
  /** campo de visão vertical (graus) */
  fovDeg: number;
  /** especial em andamento: 0..1 da animação de foco e o x de quem soltou */
  superFocus?: { progress: number; x: number } | null;
  /**
   * Close de cinema (abertura com falas, nocaute final): centraliza em x, aproxima por k (0..1),
   * sobe o olhar para o peito/rosto (lift) e gira a câmera de lado (orbit, -1..1).
   */
  focus?: { x: number; k: number; lift?: number; orbit?: number } | null;
}

export interface FightCameraShot {
  /** posição alvo da câmera (sem tremor) */
  x: number;
  y: number;
  z: number;
  /** ponto para onde ela olha */
  lookX: number;
  lookY: number;
  lookZ: number;
}

const MAX_DISTANCE = 60;
/** altura do corpo considerada para caber na tela (m) */
const BODY_HEIGHT = 3.1;

export function frameFight(i: FightCameraInput): FightCameraShot {
  const fr = i.framing;
  const midX = (i.x1 + i.x2) * 0.5;
  const span = Math.abs(i.x1 - i.x2);
  const w = Math.max(1, i.viewW);
  const h = Math.max(1, i.viewH);
  const baseDistance = fr.minDistance - 0.4 + span * 0.68;
  const tan = Math.tan(((i.fovDeg * Math.PI) / 180) * 0.5);
  const horizontalViewTangent = (tan * w) / h;
  const fitDistance = (span + fr.sideMargin) / (2 * Math.max(0.01, horizontalViewTangent));
  // altura: corpo + pulo cabem na área útil (entre HUD e controles)
  const usefulH = Math.max(0.25, 1 - fr.top - fr.bottom);
  const fitHeight = (BODY_HEIGHT + i.maxY) / (2 * tan * usefulH);
  const zDist = Math.min(MAX_DISTANCE, Math.max(fr.minDistance, Math.max(baseDistance, fitDistance, fitHeight)));

  // especial: aproxima e centraliza em quem soltou o golpe, depois volta suave
  let camX = midX;
  let camZ = zDist;
  if (i.superFocus) {
    const k = Math.sin(Math.min(1, Math.max(0, i.superFocus.progress)) * Math.PI);
    camX = midX + (i.superFocus.x - midX) * 0.75 * k;
    camZ = zDist * (1 - 0.28 * k);
  }
  if (i.focus && i.focus.k > 0) {
    const k = Math.min(1, Math.max(0, i.focus.k));
    const center = Math.min(1, k * 1.8);
    const fx = camX + (i.focus.x - camX) * center;
    const fz = camZ * (1 - 0.5 * k);
    const lift = (i.focus.lift ?? 0.7) * k;
    const orbit = (i.focus.orbit ?? 0) * k;
    return {
      x: fx * (1 - 0.15 * (1 - center)) + orbit * 2.4,
      y: 1.74 + lift * 0.55 + Math.max(0, fz - 10) * 0.11,
      z: fz,
      lookX: fx,
      lookY: 1.08 + lift,
      lookZ: -0.4,
    };
  }
  return {
    x: camX * 0.85,
    y: 1.74 + i.maxY * 0.32 + Math.max(0, camZ - 10) * 0.11,
    z: camZ,
    lookX: camX * 0.9,
    lookY: 1.08 + i.maxY * 0.25,
    lookZ: -0.4,
  };
}
