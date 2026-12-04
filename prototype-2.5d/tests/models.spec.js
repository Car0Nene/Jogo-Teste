// Modelos 3D (Tripo): todos carregam com a CSP do jogo, os projéteis usam a versão 3D
// e os cenários pintados trocam os recortes pelos modelos.
import { test, expect } from '@playwright/test';

test('modelos 3D carregam e entram nos projéteis e cenários', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  const cspErrors = [];
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) cspErrors.push(m.text()); });
  await page.goto('/?nointro=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  const r = await page.evaluate(async () => {
    const M = await import('/src/engine/models3d.ts');
    const names = ['bolo', 'pizza', 'panela', 'chinelo', 'arroz', 'controle', 'trofeu', 'arco-baloes', 'cafeteira', 'caixa-som',
      'caixa-termica', 'churrasqueira', 'engradado', 'estante-paes', 'jukebox', 'mesa-bolo', 'mesa-cafe', 'mesa-plastico',
      'piscina', 'praia-guarda-sol', 'quiosque', 'salva-vidas', 'vitrine'];
    const loaded = await Promise.all(names.map((n) => M.preloadModel(n)));
    const missing = names.filter((_, i) => !loaded[i]);
    const withTexture = loaded.filter((o) => { let ok = false; o?.traverse((x) => { if (x.isMesh && x.material?.map?.image) ok = true; }); return ok; }).length;
    // pelo próprio motor (que pré-carrega os modelos ao começar a luta)
    const e = window.__ffEngine;
    e.startMatch('pedro', 'paula', 'praia', 'versus', 'normal');
    await new Promise((res) => setTimeout(res, 2500));
    e.skipIntro();
    const f = e.fighters[0];
    const proj = ['cake', 'pizza', 'pan', 'chinelo', 'rice', 'controller'].map((k) => {
      e.spawnProjectile(k, f, 0.0001, 0, 0, false, 0.01, 0);
      return !!e.projectiles[e.projectiles.length - 1].mesh.userData.model3d;
    });
    const stageModels = [];
    e.scene.traverse((o) => { if (o.name?.startsWith('model-')) stageModels.push(o.name); });
    return { missing, withTexture, total: names.length, proj, stageModels };
  });
  expect(r.missing).toEqual([]);
  expect(r.withTexture).toBe(r.total);
  expect(r.proj).toEqual([true, true, true, true, true, true]);
  expect(r.stageModels).toEqual(expect.arrayContaining(['model-praia-guarda-sol', 'model-caixa-termica', 'model-salva-vidas']));
  expect(cspErrors).toEqual([]);
});
