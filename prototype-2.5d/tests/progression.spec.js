// Conteúdo e progressão: tutorial, desafios de combo (combos de verdade), escada do Arcade e conquistas.
import { test, expect } from '@playwright/test';

async function boot(page) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('ff-prog-clean')) return;
    sessionStorage.setItem('ff-prog-clean', '1');
    for (const k of ['ff-save-v1', 'ff-save-v1-bak', 'ff-story-progress']) localStorage.removeItem(k);
  });
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
}

/** espera tempo de JOGO (o CI desenha sem GPU e roda devagar) */
const gameWait = (page, s) =>
  page.evaluate(async (sec) => {
    const e = window.__ffEngine;
    const t0 = e.worldTime;
    while (e.worldTime - t0 < sec) await new Promise((r) => setTimeout(r, 10));
  }, s);

test('desafios: as sequências de cada padrão entram como combo de verdade e ficam salvas', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(300000);
  await boot(page);
  const result = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const { TRIALS, trialKey } = await import('/src/data/trials.ts');
    const { handleGameEvent, setMatchContext } = await import('/src/services/progression.ts');
    const { saveStore } = await import('/src/services/save.ts');
    const gt = () => e.worldTime;
    const wait = async (s) => {
      const t0 = gt();
      while (gt() - t0 < s) await new Promise((r) => setTimeout(r, 10));
    };
    const out = {};
    for (const fighter of ['carlos', 'tainara']) {
      e.startMatch(fighter, 'juraci', 'padaria', 'training', 'normal');
      e.skipIntro();
      for (let i = 0; i < 400 && !(e.matchPhase === 'fighting' && e.fighters[0].state === 'idle'); i++) await new Promise((r) => setTimeout(r, 25));
      setMatchContext({ mode: 'training', arcade: false, story: false, onlineRole: null });
      e.onGameEvent = handleGameEvent;
      const trials = TRIALS[fighter];
      for (let t = 0; t < trials.length; t++) {
        for (let attempt = 0; attempt < 3 && !(trialKey(fighter, t) in saveStore.data.trials); attempt++) {
          e.resetTraining();
          await wait(0.5);
          const [a, d] = e.fighters;
          a.x = -0.6;
          d.x = 0.35;
          a.facing = 1;
          d.facing = -1;
          a.meter = 100;
          let hits = 0;
          const prev = e.onGameEvent;
          e.onGameEvent = (ev) => {
            if (ev.type === 'hit' && ev.attacker === 0 && !ev.blocked) hits++;
            prev(ev);
          };
          for (const id of trials[t].seq) {
            const before = hits;
            if (id === 'lowLight') {
              e.triggerVirtualHold(0, 'down', true);
              e.triggerVirtualPress(0, 'light');
            } else if (id === 'chainMedium' || id === 'light') e.triggerVirtualPress(0, 'light');
            else if (id === 'chainHeavy' || id === 'heavy') e.triggerVirtualPress(0, 'heavy');
            else e.triggerVirtualPress(0, id);
            const t0 = gt();
            while (hits === before && gt() - t0 < 1.4) await new Promise((r) => setTimeout(r, 10));
            if (id === 'lowLight') e.triggerVirtualHold(0, 'down', false);
            if (hits === before) break;
            await wait(0.02);
          }
          await wait(0.8);
          e.onGameEvent = prev;
        }
        out[`${fighter}:${t}`] = trialKey(fighter, t) in saveStore.data.trials;
      }
    }
    return out;
  });
  for (const [k, ok] of Object.entries(result)) expect(ok, `desafio ${k}`).toBe(true);
  // conquista do primeiro desafio e do lutador completo
  const ach = await page.evaluate(async () => Object.keys((await import('/src/services/save.ts')).saveStore.data.achievements));
  expect(ach).toContain('desafio1');
  expect(ach).toContain('desafios_lutador');
});

test('arcade: escada de 5 lutas, chefe no fim, final liberado e conquista', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(420000);
  await boot(page);
  const ladder = await page.evaluate(async () => {
    const { buildArcadeLadder, arcadeBoss } = await import('/src/data/progression.ts');
    const all = ['juraci', 'carlos', 'pedro', 'daniel', 'franciely', 'gabi', 'paula', 'tainara', 'davi'];
    const l = buildArcadeLadder('carlos', all);
    return { l, boss: arcadeBoss('carlos'), bossJ: arcadeBoss('juraci') };
  });
  expect(ladder.l).toHaveLength(5);
  expect(new Set(ladder.l).size).toBe(5);
  expect(ladder.l).not.toContain('carlos');
  expect(ladder.l[4]).toBe('juraci');
  expect(ladder.bossJ).toBe('pedro');

  // escada curta no teste (2 lutas, o chefe no fim): a regra da escada completa foi conferida acima
  await page.evaluate(() => (window.__ffArcadeLength = 2));
  await page.getByRole('button', { name: /ARCADE/ }).click();
  await page.locator('[data-fighter="carlos"]').click();
  await page.locator('[data-fighter="carlos"]').click();
  for (let fight = 0; fight < 2; fight++) {
    await expect(page.getByTestId('arcade-ladder')).toBeVisible({ timeout: 60000 });
    await expect(page.getByTestId('arcade-ladder')).toContainText(fight === 1 ? 'LUTA FINAL' : 'LUTA 1 DE 2');
    // a escada segue sozinha em 3,5 s; se ainda estiver na tela, aperta LUTAR
    await page.getByRole('button', { name: 'LUTAR!' }).click({ timeout: 2000 }).catch(() => {});
    await page.waitForFunction(() => document.querySelector('.ff-app')?.dataset.screen === 'fight', null, { timeout: 60000 });
    // vence a luta na marra (o teste é da escada, não do combate): dois nocautes do 1P
    for (let round = 0; round < 2; round++) {
      await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting' || window.__ffEngine.matchPhase === 'intro', null, { timeout: 90000 });
      await page.evaluate(() => window.__ffEngine.skipIntro());
      await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting', null, { timeout: 90000 });
      await page.evaluate(() => {
        const e = window.__ffEngine;
        e.fighters[1].hp = 0;
        e.triggerKO(e.fighters[0], e.fighters[1]);
      });
      if (round === 0) await page.waitForFunction(() => window.__ffEngine.matchPhase !== 'fighting' || window.__ffEngine.fighters[0].roundsWon === 1, null, { timeout: 60000 });
      await gameWait(page, 0.5);
    }
    await page.waitForFunction(() => window.__ffEngine.matchPhase === 'matchOver', null, { timeout: 120000 });
  }
  await expect(page.getByTestId('arcade-ending')).toBeVisible({ timeout: 60000 });
  await expect(page.getByTestId('arcade-ending')).toContainText('O genro campeão');
  const save = await page.evaluate(async () => (await import('/src/services/save.ts')).saveStore.data);
  expect(save.unlocks).toContain('final_carlos');
  expect(Object.keys(save.achievements)).toContain('arcade');
  expect(save.stats.perFighter.carlos.arcadeClears).toBe(1);
  expect(save.stats.wins).toBeGreaterThanOrEqual(2);
});

test('tutorial: lições conferidas pelo motor, tela final e conquista', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(300000);
  await boot(page);
  await page.getByTestId('menu-tutorial').click();
  const tut = page.getByTestId('tutorial');
  await expect(tut).toBeVisible({ timeout: 90000 });
  const lesson = () => tut.getAttribute('data-lesson');
  const act = async (fn) => page.evaluate(fn);
  const hold = (k) => act(`window.__ffEngine.triggerVirtualHold(0,'${k}',true)`);
  const release = (k) => act(`window.__ffEngine.triggerVirtualHold(0,'${k}',false)`);
  const press = (k) => act(`window.__ffEngine.triggerVirtualPress(0,'${k}')`);
  const close = () =>
    act(() => {
      const [a, d] = window.__ffEngine.fighters;
      a.x = -0.6;
      d.x = 0.35;
    });
  const until = async (id) => expect.poll(lesson, { timeout: 60000 }).not.toBe(id);

  expect(await lesson()).toBe('walk');
  await hold('right');
  await until('walk');
  await release('right');
  expect(await lesson()).toBe('jump');
  await press('jump');
  await until('jump');
  await hold('down');
  await until('crouch');
  await release('down');
  await hold('guard');
  await until('guard');
  await release('guard');
  for (const [id, fn] of [
    ['light', async () => press('light')],
    ['heavy', async () => press('heavy')],
    [
      'low',
      async () => {
        await hold('down');
        await press('light');
        await gameWait(page, 0.4);
        await release('down');
      },
    ],
    [
      'chain',
      async () => {
        await press('light');
        await gameWait(page, 0.15);
        await press('light');
        await gameWait(page, 0.2);
        await press('heavy');
      },
    ],
    ['grab', async () => press('grab')],
    ['special', async () => press('special')],
  ]) {
    await expect.poll(lesson, { timeout: 60000 }).toBe(id);
    for (let i = 0; i < 6 && (await lesson()) === id; i++) {
      await page.evaluate(() => window.__ffEngine.resetTraining());
      await gameWait(page, 0.4);
      await close();
      await fn();
      await gameWait(page, 1.2);
    }
  }
  // contra-ataque é opcional: pula
  await expect.poll(lesson, { timeout: 60000 }).toBe('counter');
  await tut.getByRole('button', { name: /Pular esta lição/ }).click();
  await expect(page.getByTestId('tutorial-done')).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId('achievement-toast')).toContainText('Aluno aplicado');
  const save = await page.evaluate(async () => (await import('/src/services/save.ts')).saveStore.data);
  expect(save.tutorial.done).toBe(true);
  expect(Object.keys(save.achievements)).toContain('tutorial');
});

test('extras: galerias de conquistas e finais', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await boot(page);
  await page.getByRole('button', { name: /EXTRAS/ }).click();
  await page.getByRole('button', { name: /Conquistas/ }).click();
  await expect(page.getByTestId('achievements-gallery')).toContainText('de 20 liberadas');
  await page.getByRole('button', { name: /Finais/ }).click();
  await expect(page.getByTestId('endings-gallery')).toBeVisible();
  await expect(page.getByRole('button', { name: /Final de Carlos bloqueado/i })).toBeDisabled();
});

test('bebês secretos: bloqueados até terminar a história, depois liberados com aviso e jogáveis', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(150000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  const before = await page.evaluate(async () => {
    const p = await import('/src/services/progression.ts');
    return { unlocked: p.secretFightersUnlocked(), ids: p.playableFighters().map((f) => f.id) };
  });
  expect(before.unlocked).toBe(false);
  expect(before.ids).not.toContain('alana');
  expect(before.ids).not.toContain('mateus');
  await page.evaluate(async () => (await import('/src/services/progression.ts')).unlock('historia'));
  await expect(page.getByTestId('secret-unlock')).toBeVisible();
  await expect(page.getByTestId('secret-unlock')).toContainText('ALANA');
  await expect(page.getByTestId('secret-unlock')).toContainText('MATEUS');
  const after = await page.evaluate(async () => (await import('/src/services/progression.ts')).playableFighters().map((f) => f.id));
  expect(after).toEqual(expect.arrayContaining(['alana', 'mateus']));
  for (const id of ['alana', 'mateus']) {
    for (const f of [`/assets/sprites/${id}-anim-hd.webp`, `/assets/sprites/${id}-anim-md.webp`, `/assets/portraits/${id}.webp`, `/assets/voice/arcade/name_${id}.mp3`, `/assets/voice/arcade-pt/name_${id}.mp3`]) {
      expect((await request.get(f)).status(), f).toBe(200);
    }
  }
  // luta de bebê: especial, sub-especial e o golpe cômico soltam o objeto certo
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    e.startMatch('alana', 'mateus', 'quintal', 'versus', 'normal');
    const until = performance.now() + 60000;
    while (performance.now() < until && !(e.matchPhase === 'fighting' && e.fighters?.[0]?.state === 'idle')) await new Promise((r) => setTimeout(r, 100));
    const kinds = [];
    for (const [who, act] of [[0, 'special'], [0, 'subSpecial'], [1, 'special'], [1, 'subSpecial']]) {
      const f = e.fighters[who];
      f.state = 'idle';
      f.meter = 100;
      f.super = 100;
      e.pressAction(f, act);
      kinds.push(...(e.projectiles ?? []).map((p) => p.kind));
    }
    return { phase: e.matchPhase, kinds };
  });
  expect(r.phase).toBe('fighting');
  for (const k of ['lunchbox', 'tears', 'cry', 'diaper']) expect(r.kinds, k).toContain(k);
});

test('Dadá: especial corre e derruba, balde faz escorregar e a Hora do Culto dá o round ao adversário (nunca a partida)', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(240000);
  if (process.env.FF_THROTTLE) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.FF_THROTTLE) });
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  for (const f of ['/assets/sprites/dada-anim-hd.webp', '/assets/sprites/dada-anim-md.webp', '/assets/portraits/dada.webp', '/assets/voice/elenco/dada/culto.mp3', '/assets/voice/igreja/dada/orar.mp3', '/assets/voice/arcade/name_dada.mp3']) {
    expect((await request.get(f)).status(), f).toBe(200);
  }
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const wait = async (fn, ms = 60000) => {
      const until = performance.now() + ms;
      while (performance.now() < until && !fn()) await new Promise((r) => setTimeout(r, 50));
      return fn();
    };
    e.startMatch('dada', 'pedro', 'quintal', 'versus', 'normal');
    await wait(() => e.matchPhase === 'fighting' && e.fighters?.[0]?.state === 'idle');
    const [d, p] = e.fighters;
    // especial de barra cheia: corre com rodo e balde
    d.x = -3; p.x = 0; d.meter = 100;
    e.pressAction(d, 'special');
    const run = { anim: d.activeMoveAnim, vx: Math.abs(d.vx) };
    await wait(() => d.state !== 'attack', 4000);
    // sub-especial: a água rola pelo chão (o Pedro de pé, parado na frente)
    await wait(() => (p.state === 'idle' || p.state === 'move') && e.matchPhase === 'fighting', 15000);
    // no CI lento o round pode estar perto do fim: relógio e vida cheios antes do balde
    e.roundTimer = 99; p.hp = p.maxHp ?? p.hp;
    // o escorregão é marcado no impacto (o CI pode demorar a olhar o slipTimer)
    let waterHit = false;
    const gag = e.gagImpact.bind(e);
    e.gagImpact = (kind, ...rest) => { if (kind === 'water') waterHit = true; return gag(kind, ...rest); };
    d.state = 'idle'; d.meter = 50; d.x = -2; d.facing = 1;
    p.x = 0.5; p.y = 0; p.state = 'idle'; p.stateTimer = 0;
    e.runCpuAi = () => {};
    e.pressAction(d, 'subSpecial');
    await wait(() => (e.projectiles ?? []).some((x) => x.kind === 'water'), 5000);
    const kinds = (e.projectiles ?? []).map((x) => x.kind);
    await wait(() => waterHit || p.slipTimer > 0 || !(e.projectiles ?? []).some((x) => x.kind === 'water'), 15000);
    const slipped = waterHit || p.slipTimer > 0;
    const dbg = { phase: e.matchPhase, px: p.x, py: p.y, pst: p.state, dx: d.x, dst: d.state, proj: (e.projectiles ?? []).map((x) => [x.kind, +x.x.toFixed(2), +x.y.toFixed(2), x.life]) };
    e.gagImpact = gag;
    // Hora do Culto forçada: round para o Pedro, o Dadá vai embora andando
    await wait(() => e.matchPhase === 'fighting', 60000);
    d.state = 'idle'; p.state = 'idle';
    e.cultoForce = true;
    e.cultoRound = 0;
    await wait(() => e.bannerText === 'DADÁ FOI PRO CULTO!', 20000);
    const culto = { banner: e.bannerText, p2Rounds: p.roundsWon, leaving: d.state };
    // se o Pedro já tem 1 round, o culto nunca acontece (não decide a partida)
    await wait(() => e.matchPhase === 'fighting', 60000);
    d.state = 'idle'; p.state = 'idle';
    e.cultoForce = true;
    e.cultoRound = 0;
    await new Promise((r) => setTimeout(r, 2500));
    return { run, kinds, slipped, dbg, culto, again: e.bannerText, p2After: p.roundsWon, phase: e.matchPhase };
  });
  expect(r.run.anim).toBe('special');
  expect(r.run.vx).toBeGreaterThan(5);
  expect(r.kinds).toContain('water');
  expect(r.slipped, JSON.stringify(r.dbg)).toBe(true);
  expect(r.culto.banner).toBe('DADÁ FOI PRO CULTO!');
  expect(r.culto.p2Rounds).toBe(1);
  expect(r.p2After).toBe(1);
  // a partida não acabou por causa do culto
  expect(r.phase).not.toBe('matchOver');
});
