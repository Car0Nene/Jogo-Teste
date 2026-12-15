import { test, expect } from '@playwright/test';

test('sensação dos clássicos: passos no quadro, poeira no pouso, sombra da pose e nocaute de cinema', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(180000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await page.evaluate(() => window.__ffEngine.startMatch('carlos', 'juraci', 'quintal', 'versus', 'normal'));
  await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting' && window.__ffEngine.fighters?.[1]?.state === 'idle', null, { timeout: 90000 });
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const [a, d] = e.fighters;
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const out = { steps: 0, lands: 0, dust: 0, shadowOk: false, koCam: 0, slowmo: 0, koFlash: 0 };
    const snd = e.snd;
    const os = snd.playStep.bind(snd);
    const ol = snd.playLand.bind(snd);
    snd.playStep = (...x) => { out.steps++; return os(...x); };
    snd.playLand = (...x) => { out.lands++; return ol(...x); };
    const od = e.fx.spawnDust.bind(e.fx);
    e.fx.spawnDust = (...x) => { out.dust++; return od(...x); };
    // anda (passos no quadro em que o pé encosta)
    a.x = -4; d.x = 4;
    e.virtualHolds[0].add('right');
    // máquina de teste lenta (~8 quadros/s): anda até perto do meio
    for (let i = 0; i < 400 && out.steps < 2 && a.x < 2.5; i++) await wait(10);
    e.virtualHolds[0].clear();
    // pula (pouso com baque e poeira)
    e.pressAction(a, 'jump');
    for (let i = 0; i < 300 && a.y < 0.3; i++) await wait(10);
    for (let i = 0; i < 1500 && a.y > 0.02; i++) await wait(10);
    await wait(400);
    out.shadowOk = a.rig.poseShadowOn === !e.renderer.shadowMap.enabled;
    // nocaute: P2 com 1 de vida
    a.x = 0; d.x = 0.9; d.hp = 1; d.hitInvuln = 0; a.state = 'idle';
    e.pressAction(a, 'heavy');
    for (let i = 0; i < 200 && e.matchPhase === 'fighting'; i++) await wait(10);
    out.koCam = e.koCamTimer;
    out.koFlash = e.koFlash?.key ?? 0;
    out.slowmo = e.slowmoTimer;
    return out;
  });
  expect(r.steps).toBeGreaterThan(1);
  expect(r.lands).toBeGreaterThanOrEqual(1);
  expect(r.dust).toBeGreaterThanOrEqual(1);
  expect(r.shadowOk).toBe(true);
  expect(r.koCam).toBeGreaterThan(0);
  expect(r.koFlash).toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('ko.png') });
});
