import { test, expect } from '@playwright/test';

// Reações desenhadas do perdedor na FAMILIALITY: a dupla que tiver desenho usa famA/famB (atlas próprio,
// baixado só no nocaute que decide a luta); as outras continuam com as reações genéricas.
test('reação desenhada da dupla entra nas janelas do roteiro', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.goto('/?nointro=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  const r = await page.evaluate(async () => {
    const { FAMIL_REACT } = await import('/src/data/familReactAtlas.ts');
    const { FAMIL_REACT_WINDOWS } = await import('/src/engine/finishers/familReact.ts');
    const pair = Object.keys(FAMIL_REACT)[0];
    if (!pair) return { skip: true };
    const [winner, loser] = pair.split(':');
    const e = window.__ffEngine;
    e.startMatch(winner, loser === winner ? loser : loser, 'padaria', 'versus', 'normal');
    e.skipIntro();
    await new Promise((res) => setTimeout(res, 800));
    const [w, l] = e.fighters;
    w.roundsWon = 1;
    e.triggerKO(w, l);
    // espera o atlas da dupla baixar
    const t0 = performance.now();
    while (performance.now() - t0 < 15000) {
      const tex = l.rig.getTex(7);
      if (tex?.image?.width) break;
      await new Promise((res) => setTimeout(res, 100));
    }
    e.startFamiliality(w);
    const win = FAMIL_REACT_WINDOWS[winner];
    const seen = {};
    for (const [name, t] of [['a', (win.a[0] + win.a[1]) / 2], ['b', win.b[0] + 0.5]]) {
      e.familT = t;
      // espera o passo da cena aplicar (o tempo da cena anda sozinho a partir daí)
      const until = performance.now() + 3000;
      while (performance.now() < until && l.activeMoveAnim !== `fam${name.toUpperCase()}`) await new Promise((res) => requestAnimationFrame(res));
      seen[name] = { anim: l.activeMoveAnim, tier: l.rig.atlasTier, visible: l.rig.spriteMesh.visible, drawn: l.rig.spriteMat.userData.familDrawn };
    }
    e.familT = 99;
    const end = performance.now() + 3000;
    while (performance.now() < end && (e.familId || l.rig.spriteMat.userData.familDrawn)) await new Promise((res) => requestAnimationFrame(res));
    return { pair, seen, after: l.rig.spriteMat.userData.familDrawn ?? null };
  });
  test.skip(Boolean(r.skip), 'nenhuma dupla desenhada ainda');
  expect(r.seen.a.anim, r.pair).toBe('famA');
  expect(r.seen.a.tier, r.pair).toBe(7);
  expect(r.seen.a.visible, r.pair).toBe(true);
  expect(r.seen.b.anim, r.pair).toBe('famB');
  expect(r.seen.b.tier, r.pair).toBe(7);
  expect(r.after).toBe(null);
});
