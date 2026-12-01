// Robustez: salvamento resistente, registro de erros, recuperação do motor e dos gráficos, versão.
import { test, expect } from '@playwright/test';

test('salvo: reserva quando o principal corrompe, migração do formato antigo, exportar/importar mescla', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  // formato antigo da história + salvo principal corrompido (gravação interrompida)
  await page.addInitScript(() => {
    if (sessionStorage.getItem('ff-test-seeded')) return;
    sessionStorage.setItem('ff-test-seeded', '1');
    localStorage.setItem('ff-story-progress', '3');
  });
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });

  const r = await page.evaluate(async () => {
    const { saveStore, normalize, merge, emptySave } = await import('/src/services/save.ts');
    const migrated = saveStore.data.story.chapter;
    const legacyGone = localStorage.getItem('ff-story-progress') === null;
    saveStore.update((d) => {
      d.stats.wins = 7;
      d.achievements.primeira = 1000;
    });
    saveStore.flush();
    saveStore.flush(); // grava a reserva também
    localStorage.setItem('ff-save-v1-bak', localStorage.getItem('ff-save-v1'));
    // corrompe o principal: soma não bate
    const broken = JSON.parse(localStorage.getItem('ff-save-v1'));
    broken.data.stats.wins = 999;
    localStorage.setItem('ff-save-v1', JSON.stringify(broken));
    // exportar → importar em "outro aparelho" (estado vazio) soma em vez de apagar
    const code = saveStore.exportCode();
    const other = merge(emptySave(), normalize({ achievements: { outra: 5 }, stats: { wins: 2 } }));
    const bad = saveStore.importCode('FF1-00000000-abc');
    return { migrated, legacyGone, code, otherWins: other.stats.wins, bad: bad.ok };
  });
  expect(r.migrated).toBe(3);
  expect(r.legacyGone).toBe(true);
  expect(r.code).toMatch(/^FF1-[0-9a-f]{8}-/);
  expect(r.otherWins).toBe(2);
  expect(r.bad).toBe(false);

  // relê do armazenamento: o principal está corrompido → usa a reserva (7 vitórias, não 999)
  const after = await page.evaluate(async (code) => {
    const { saveStore } = await import('/src/services/save.ts');
    const wins = saveStore.reloadFromStorage().stats.wins;
    saveStore.reset();
    const zero = saveStore.data.stats.wins;
    const imp = saveStore.importCode(code);
    return { wins, zero, imp: imp.ok, back: saveStore.data.stats.wins, ach: Object.keys(saveStore.data.achievements) };
  }, r.code);
  expect(after.wins).toBe(7);
  expect(after.zero).toBe(0);
  expect(after.imp).toBe(true);
  expect(after.back).toBe(7);
  expect(after.ach).toContain('primeira');
});

test('erros vão para o relatório; Ajustes → Sistema mostra versão e registro', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await expect(page.getByTestId('menu-version')).toContainText('v1.');
  await page.evaluate(() => {
    localStorage.removeItem('ff-error-log-v1');
    setTimeout(() => {
      throw new Error('falha de teste proposital');
    }, 0);
    Promise.reject(new Error('promessa de teste'));
  });
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /AJUSTES/ }).click();
  await page.getByRole('tab', { name: /Sistema/ }).click();
  await expect(page.getByTestId('app-version')).toContainText('Família Fighter v1.');
  await expect(page.getByTestId('error-count')).toContainText('registro');
  const report = await page.evaluate(async () => (await import('/src/services/errorLog.ts')).errorLog.report());
  expect(report).toContain('falha de teste proposital');
  expect(report).toContain('promessa de teste');
});

test('motor: falha seguida na luta pausa e oferece voltar ao menu', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await page.evaluate(() => {
    const e = window.__ffEngine;
    e.step = () => {
      throw new Error('quadro quebrado de teste');
    };
  });
  await expect(page.getByText('A luta travou')).toBeVisible({ timeout: 60000 });
  await expect(page.getByRole('button', { name: 'Voltar ao menu' })).toBeVisible();
  const report = await page.evaluate(async () => (await import('/src/services/errorLog.ts')).errorLog.report());
  expect(report).toMatch(/quadro quebrado de teste.*\d+x|\d+x.*quadro quebrado de teste/s);
});

test('gráficos: perder o contexto WebGL mostra o aviso e ele some quando volta', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  const has = await page.evaluate(() => {
    const gl = window.__ffEngine.renderer.getContext();
    const ext = gl.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    window.__loseExt = ext;
    ext.loseContext();
    return true;
  });
  test.skip(!has, 'sem WEBGL_lose_context neste navegador');
  await expect(page.getByText('Recuperando os gráficos…')).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => window.__loseExt.restoreContext());
  await expect(page.getByText('Recuperando os gráficos…')).toBeHidden({ timeout: 20000 });
});
