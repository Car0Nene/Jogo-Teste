/** Versão do jogo e identificação do build (carimbadas pelo vite.config.ts). */
declare const __APP_VERSION__: string;
declare const __BUILD_ID__: string;
declare const __BUILD_DATE__: string;

export const APP_VERSION: string = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0';
export const BUILD_ID: string = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev';
export const BUILD_DATE: string = typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : '';
/** "v1.0.0 · a1b2c3d" */
export const VERSION_LABEL = `v${APP_VERSION} · ${BUILD_ID}`;
