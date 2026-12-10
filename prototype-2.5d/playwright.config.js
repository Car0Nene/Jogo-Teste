import { defineConfig, devices } from '@playwright/test';

const LAYOUT_SPECS = ['**/platform.spec.js', '**/controls.spec.js', '**/mobile-perf.spec.js'];

export default defineConfig({
  testDir: './tests',
  reporter: 'list',
  // CI sem GPU: o jogo roda a poucos quadros por segundo e testes de tempo real oscilam.
  // Uma segunda tentativa no CI (a falha repetida continua reprovando; a que passa na 2ª aparece como "flaky").
  retries: process.env.CI ? 1 : 0,
  // no CI os testes são divididos em fatias (--shard) por teste, não por arquivo
  fullyParallel: !!process.env.CI,
  // o online depende da rede externa (sinalização/TURN): roda num job à parte, que não trava o deploy
  testIgnore: process.env.CI && !process.env.FF_ONLINE ? ['**/online.spec.js'] : [],
  // só o desktop roda a lógica de luta; as outras telas rodam apenas os testes de layout/toque
  // (assim as fatias do CI não ficam cheias de testes pulados e o trabalho pesado se divide por igual)
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'mobile-chromium',
      testMatch: LAYOUT_SPECS,
      use: { ...devices['Pixel 7'] },
    },
    {
      name: 'desktop-short-viewport',
      testMatch: LAYOUT_SPECS,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 600 } },
    },
    {
      name: 'mobile-compact-portrait',
      testMatch: LAYOUT_SPECS,
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 640 }, isMobile: true, hasTouch: true },
    },
    {
      name: 'mobile-compact-landscape',
      testMatch: LAYOUT_SPECS,
      use: { ...devices['Pixel 7'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, isLandscape: true },
    },
  ],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: {
      args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader'],
    },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
});
