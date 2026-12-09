import type { FighterId } from './fighters';
import { assetUrl } from '../assetUrl';

/**
 * Cena em vídeo (cut-in) que abre a FAMILIALITY dos adultos, antes do finalizador no motor.
 * O tempo é fixo e vem daqui (não do carregamento do vídeo), então anfitrião e convidado
 * ficam iguais no online. Crianças (Davi, Alana, Mateus) não têm vídeo: vão direto ao finalizador.
 */
export const FAMIL_VIDEO_SECONDS = 5;
export const FAMIL_VIDEO_IDS: readonly FighterId[] = ['juraci', 'carlos', 'pedro', 'paula', 'franciely', 'daniel', 'tainara', 'vinicius', 'dada', 'gabi'];

export const familCutin = (id: FighterId | string): number => (FAMIL_VIDEO_IDS.includes(id as FighterId) ? FAMIL_VIDEO_SECONDS : 0);
export const familVideoPath = (id: FighterId | string): string => `/assets/video/familiality/${id}.mp4`;
export const familVideoUrl = (id: FighterId | string): string => assetUrl(familVideoPath(id));
