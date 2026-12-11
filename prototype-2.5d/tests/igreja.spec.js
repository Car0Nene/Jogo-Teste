// Igreja (CCB): bordões, saudação, convite/resposta e a oração dos batizados.
import { test, expect } from '@playwright/test';

test('igreja: falas gravadas com legenda (batizados, respostas e Dadá)', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.goto('/');
  const r = await page.evaluate(async () => {
    const a = await import('/src/engine/audio.ts');
    const g = await import('/src/data/igreja.ts');
    const out = [];
    for (const [who, lines] of Object.entries(g.IGREJA_LINES))
      for (const k of Object.keys(lines)) out.push({ who, k, pruned: a.isPrunedClip(who, g.igKey(k)), ok: a.hasClip(who, g.igKey(k)), text: a.clipText(who, g.igKey(k)) ?? '', path: g.igrejaPath(who, k) });
    return { out, bat: [...g.BATIZADOS] };
  });
  expect(r.bat.sort()).toEqual(['carlos', 'dada', 'franciely', 'juraci', 'paula']);
  expect(r.out).toHaveLength(62);
  for (const x of r.out) {
    if (x.pruned) continue; // arquivo quebrado, aguardando regerar
    expect(x.ok, `${x.who} ${x.k}`).toBe(true);
    expect(x.text.length, `${x.who} ${x.k} legenda`).toBeGreaterThan(5);
    expect((await request.get(x.path)).ok(), x.path).toBe(true);
  }
  // quem não é batizado só responde: nunca tem fala de convite/oração
  for (const x of r.out.filter((o) => !r.bat.includes(o.who) && o.who !== 'dada')) expect(x.k).toBe('resposta');
  expect((await request.get('/assets/sprites/pomba.webp')).ok()).toBe(true);
});

test('oração: batizado agachado + Provocar ora, ganha a bênção e bate mais forte; uma por round', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(180000);
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e.stack || e).slice(0, 400)));
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await page.evaluate(() => window.__ffEngine.startMatch('carlos', 'pedro', 'padaria', 'training', 'normal'));
  await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting' && window.__ffEngine.fighters?.[0]?.state === 'idle', null, { timeout: 90000 });
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const [a, d] = e.fighters;
    e.trainingOpts.refill = false;
    a.x = -4; d.x = 4;
    e.setCpuHolds?.(0, new Set(['down']));
    a.state = 'crouch';
    e.tryTaunt(a);
    const started = a.activeMoveAnim;
    const t0 = performance.now();
    let doves = 0;
    while (performance.now() - t0 < 15000 && !(a.blessTimer > 0)) {
      await new Promise((res) => requestAnimationFrame(res));
      doves = Math.max(doves, e.doves.length);
    }
    const blessed = a.blessTimer;
    // segunda oração no mesmo round não sai
    const t1 = performance.now();
    while (performance.now() - t1 < 15000 && a.state === 'attack') await new Promise((res) => requestAnimationFrame(res));
    a.tauntCooldown = 0;
    a.state = 'crouch';
    e.tryTaunt(a);
    const second = a.activeMoveAnim === 'pray';
    // dano com bênção (x1,2) contra sem bênção
    d.hp = d.maxHp; d.hitInvuln = 0; d.state = 'idle'; a.comboCount = 0;
    e.applyHit(a, d, 100, 0, 0, false, false);
    const withBless = d.maxHp - d.hp;
    a.blessTimer = 0;
    d.hp = d.maxHp; d.hitInvuln = 0; d.state = 'idle'; a.comboCount = 0;
    e.applyHit(a, d, 100, 0, 0, false, false);
    const plain = d.maxHp - d.hp;
    const cmds = (await import('/src/data/commands.ts')).commandListFor('carlos').some((c) => c.id === 'pray');
    const pedroCmds = (await import('/src/data/commands.ts')).commandListFor('pedro').some((c) => c.id === 'pray');
    return { started, blessed, doves, second, withBless, plain, cmds, pedroCmds };
  });
  expect(r.started).toBe('pray');
  expect(r.blessed, errs.join(' | ')).toBeGreaterThan(6);
  expect(r.doves).toBeGreaterThan(0);
  expect(r.second).toBe(false);
  expect(r.withBless).toBeGreaterThan(r.plain);
  expect(r.cmds).toBe(true);
  expect(r.pedroCmds).toBe(false);
  expect(errs).toEqual([]);
});
