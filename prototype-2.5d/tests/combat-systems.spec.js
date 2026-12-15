import { test, expect } from '@playwright/test';

// Caixas de acerto, agarrão (com e sem escape), contra-ataque e sons de esforço/dor.

test('caixas: alcance igual ao antigo em pé, golpe baixo não pega quem pulou, contra-ataque', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.goto('/');
  const r = await page.evaluate(async () => {
    const B = await import('/src/engine/combat/boxes.ts');
    const { FIGHTERS } = await import('/src/data/fighters.ts');
    const { lowMoves } = await import('/src/data/commands.ts');
    const heavy = FIGHTERS.pedro.moves.heavy;
    const att = (m, x = 0) => ({ x, y: 0, facing: 1, state: 'attack', scale: 1.2, activeMove: m, moveElapsed: m.startup + 0.01 });
    const target = (x, extra = {}) => ({ x, y: 0, facing: -1, state: 'idle', scale: 1.2, ...extra });
    const hits = (a, d) => B.overlaps(B.hitbox(a), B.hurtbox(d));
    return {
      atEdge: hits(att(heavy), target(heavy.range - 0.01)),
      past: hits(att(heavy), target(heavy.range + 0.05)),
      lowVsJumper: hits(att(lowMoves('paula').light), target(1.0, { y: 1.2 })),
      lowVsStanding: hits(att(lowMoves('paula').light), target(1.0)),
      noBoxInStartup: B.hitbox({ ...att(heavy), moveElapsed: 0 }) === null,
      counter: B.isCounterHitState({ state: 'attack', activeMove: heavy, moveElapsed: 0.05 }),
      notCounterInRecovery: B.isCounterHitState({ state: 'attack', activeMove: heavy, moveElapsed: heavy.startup + heavy.active + 0.05 }),
      grabImmuneInHitstun: B.canBeGrabbed({ state: 'hitstun', y: 0 }),
      grabAirborne: B.canBeGrabbed({ state: 'idle', y: 1 }),
    };
  });
  expect(r.atEdge).toBe(true);
  expect(r.past).toBe(false);
  expect(r.lowVsJumper).toBe(false);
  expect(r.lowVsStanding).toBe(true);
  expect(r.noBoxInStartup).toBe(true);
  expect(r.counter).toBe(true);
  expect(r.notCounterInRecovery).toBe(false);
  expect(r.grabImmuneInHitstun).toBe(false);
  expect(r.grabAirborne).toBe(false);
});

test('agarrão: derruba se não escapar e é escapado com um botão', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(180000);
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e.stack || e).slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await page.evaluate(() => window.__ffEngine.startMatch('carlos', 'juraci', 'padaria', 'training', 'normal'));
  // espera a luta valer de verdade (depois da contagem), não só o modo treino carregar
  await page.waitForFunction(() => window.__ffEngine.getGameMode() === 'training' && window.__ffEngine.matchPhase === 'fighting' && window.__ffEngine.fighters?.[1]?.state === 'idle', null, { timeout: 90000 });
  const run = (escape) =>
    page.evaluate(async (escape) => {
      const { GRAB_MOVE } = await import('/src/data/commands.ts');
      const e = window.__ffEngine;
      const [a, d] = e.fighters;
      e.trainingOpts.dummy = 'stand';
      e.trainingOpts.refill = false;
      a.x = -0.5; d.x = 0.5; a.facing = 1; d.facing = -1; a.vx = d.vx = 0;
      a.state = 'idle'; d.state = 'idle'; d.hp = d.maxHp; d.hitInvuln = 0;
      a.grabHold = 0; d.grabTech = 0; d.grabEscapeAt = -1; d.stateTimer = 0; d.vy = 0; d.y = 0;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      e.startAttackMove(a, GRAB_MOVE, 'grab');
      const t0 = performance.now();
      let grabbed = false;
      while (performance.now() - t0 < 20000) {
        await new Promise((r) => requestAnimationFrame(r));
        if (d.grabTech > 0 && !grabbed) {
          grabbed = true;
          if (escape) e.tryAttack(d, 'light');
        }
        if (grabbed && (d.state === 'knockdown' || (escape && d.state === 'idle'))) break;
      }
      return { grabbed, state: d.state, hp: d.hp, max: d.maxHp, diag: { phase: e.matchPhase, aState: a.state, aAnim: a.activeMoveAnim, aEl: a.moveElapsed, aHold: a.grabHold, aMove: a.activeMove?.label, dTech: d.grabTech, dTimer: d.stateTimer, dStun: d.stunDuration, hitstop: e.hitstopTimer, paused: e.paused, mode: e.getGameMode(), dx: d.x - a.x } };
    }, escape);
  const thrown = await run(false);
  expect(thrown.grabbed).toBe(true);
  expect(thrown.state, JSON.stringify(thrown.diag) + ' ERRS ' + errs.slice(-5).join(' | ')).toBe('knockdown');
  expect(thrown.hp).toBeLessThan(thrown.max);
  const escaped = await run(true);
  expect(escaped.grabbed).toBe(true);
  expect(escaped.state, JSON.stringify(escaped.diag)).toBe('idle');
  expect(escaped.hp).toBe(escaped.max);
});

test('sons de esforço e dor: 6 por personagem, existem e respeitam as falas', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.goto('/');
  const r = await page.evaluate(async () => {
    const { EFFORT_CAST, effortUrls, soundEngine } = await import('/src/engine/audio.ts');
    const { BROKEN_VOICES } = await import('/src/data/brokenVoices.ts');
    const broken = [...BROKEN_VOICES].filter((p) => p.includes('/esforco/')).length;
    return { cast: EFFORT_CAST, urls: EFFORT_CAST.flatMap((w) => effortUrls(w)), broken, hasApi: typeof soundEngine.playEffort === 'function' };
  });
  expect(r.cast).toHaveLength(13); // 11 da família + os 2 bebês (sons de bebê gerados)
  // 78 no total; os quebrados (aguardando regerar, tools/voice_regen.md) ficam de fora
  expect(r.urls).toHaveLength(78 - r.broken);
  expect(r.hasApi).toBe(true);
  for (const u of r.urls) expect((await request.get(u)).status(), u).toBe(200);
});

test('provocação: os 11 têm 3 falas gravadas, com legenda, e o botão fala com voz', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  const r = await page.evaluate(async () => {
    const a = await import('/src/engine/audio.ts');
    const ids = ['juraci', 'carlos', 'pedro', 'daniel', 'franciely', 'gabi', 'paula', 'tainara', 'davi', 'vinicius', 'dada'];
    const out = [];
    for (const id of ids) for (const k of ['cast_taunt', 'cast_taunt2', 'cast_taunt3']) out.push({ id, k, ok: a.hasClip(id, k), text: a.clipText(id, k) ?? '', pruned: a.isPrunedClip(id, k) });
    return out;
  });
  expect(r).toHaveLength(33);
  for (const x of r) {
    if (x.pruned) continue; // arquivo quebrado, aguardando regerar
    expect(x.ok, `${x.id} ${x.k}`).toBe(true);
    expect(x.text.length, `${x.id} ${x.k} legenda`).toBeGreaterThan(5);
    const k = x.k.replace('cast_', '');
    const res = await request.get(`/assets/voice/elenco/${x.id}/${k}.mp3`);
    expect(res.ok(), `${x.id}/${k}.mp3`).toBe(true);
  }
});

async function fightKd(page, mode = 'versus') {
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await page.evaluate((m) => window.__ffEngine.startMatch('carlos', 'pedro', 'quintal', m, 'normal'), mode);
  await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting' && window.__ffEngine.fighters?.[0]?.state === 'idle', null, { timeout: 90000 });
}

test('nocaute: quem perde voa para trás, quica e fica deitado (não congela na pose)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(150000);
  await fightKd(page);
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const [a, d] = e.fighters;
    a.x = -1; d.x = 0.2; a.facing = 1; d.facing = -1;
    d.hp = 0;
    e.triggerKO(a, d);
    // segura a tela de K.O. (o CI desenha sem GPU e a simulação anda devagar)
    e.phaseTimer = 99;
    const x0 = d.x;
    let maxY = 0;
    const until = performance.now() + 25000;
    while (performance.now() < until && !(d.y === 0 && d.downTime > 0.2)) {
      maxY = Math.max(maxY, d.y);
      await new Promise((res) => setTimeout(res, 50));
    }
    return { phase: e.matchPhase, state: d.state, moved: d.x - x0, maxY, y: d.y, down: d.downTime };
  });
  expect(r.state).toBe('knockdown');
  expect(r.moved).toBeGreaterThan(1);
  expect(r.maxY).toBeGreaterThan(0.4);
  expect(r.y).toBe(0);
  expect(r.down).toBeGreaterThan(0.2);
});

test('agarrão: arremessa (frente) e, segurando trás, joga por cima para o outro lado', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(180000);
  await fightKd(page, 'training');
  const run = async (back) => page.evaluate(async (back) => {
    const e = window.__ffEngine;
    const [a, d] = e.fighters;
    d.state = 'idle'; d.hp = d.maxHp ?? d.hp; a.state = 'idle';
    a.x = -1; d.x = -0.1; a.facing = 1; d.facing = -1; a.vx = d.vx = 0;
    const realHeld = e.isHeld.bind(e);
    e.isHeld = (i, dir) => (back && i === a.index && dir === 'left') || realHeld(i, dir);
    e.tryGrab(a);
    let maxY = 0, kd = false;
    const until = performance.now() + 6000;
    while (performance.now() < until) {
      maxY = Math.max(maxY, d.y);
      if (d.state === 'knockdown') kd = true;
      if (kd && d.y === 0 && d.state !== 'knockdown') break;
      if (kd && d.y === 0 && d.downTime > 0.1) break;
      await new Promise((res) => setTimeout(res, 50));
    }
    e.isHeld = realHeld;
    return { kd, maxY, side: Math.sign(d.x - a.x) };
  }, back);
  const fwd = await run(false);
  expect(fwd.kd).toBe(true);
  expect(fwd.maxY).toBeGreaterThan(0.3);
  expect(fwd.side).toBe(1);
  await page.waitForTimeout(2500);
  const bk = await run(true);
  expect(bk.kd).toBe(true);
  expect(bk.side).toBe(-1);
});

test('FAMILIALITY: no TERMINA ELE! os comandos viram um botão, que aplica o finalizador do vencedor', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(240000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine && window.__ffDevFight, null, { timeout: 60000 });
  await page.evaluate(() => window.__ffDevFight('carlos', 'pedro', 'quintal', 'versus'));
  await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting' || window.__ffEngine.matchPhase === 'intro' || window.__ffEngine.matchPhase === 'banner', null, { timeout: 90000 });
  await page.evaluate(() => {
    const e = window.__ffEngine;
    e.skipIntro?.();
    e.matchPhase = 'fighting';
    e.phaseTimer = 0;
  });
  await page.evaluate(() => {
    const e = window.__ffEngine;
    e.runCpuAi = () => {};
    const [a, d] = e.fighters;
    a.x = -1; d.x = 0.4; a.facing = 1; d.facing = -1;
    a.roundsWon = 1;
    d.hp = 0;
    e.triggerKO(a, d);
  });
  const btn = page.getByTestId('familiality-btn');
  await expect(btn).toBeVisible({ timeout: 60000 });
  await expect(btn).toContainText('APLICAR FAMILIALITY');
  // sem comandos escondidos: a barra normal some enquanto o botão está na tela
  await expect(page.locator('.ff-desktop-bar')).toHaveCount(0);
  await btn.dispatchEvent('pointerdown');
  const card = page.getByTestId('familiality-card');
  await expect(card).toBeVisible({ timeout: 15000 });
  await expect(card).toContainText('Entrega Expressa');
  await expect(btn).toHaveCount(0);
  await page.waitForFunction(() => window.__ffEngine.bannerText === 'FAMILIALITY!', null, { timeout: 120000 });
  await expect(card).toHaveCount(0);
});

test('movimento por jeito: corrida e recuo (pesado, rápido, técnico) e pulo diferente', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(240000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  const out = {};
  for (const id of ['pedro', 'daniel', 'franciely']) {
    await page.evaluate((id) => window.__ffEngine.startMatch(id, 'carlos', 'quintal', 'training', 'normal'), id);
    await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting' && window.__ffEngine.fighters?.[0]?.state === 'idle', null, { timeout: 90000 });
    out[id] = await page.evaluate(async () => {
      const e = window.__ffEngine;
      const f = e.fighters[0];
      const waitW = async (dt) => { const t0 = e.worldTime; while (e.worldTime - t0 < dt) await new Promise((r) => setTimeout(r, 10)); };
      f.x = -3; e.fighters[1].x = 3.5;
      const x0 = f.x;
      e.pressAction(f, 'dash');
      await waitW(0.6);
      const x1 = f.x;
      e.pressAction(f, 'backdash');
      const inv = f.hitInvuln;
      await waitW(0.6);
      return { fwd: x1 - x0, back: x1 - f.x, inv };
    });
  }
  const { MOVE_STYLES } = await page.evaluate(() => import('/src/data/balance.ts').then((m) => ({ MOVE_STYLES: m.MOVE_STYLES })));
  // cada um percorre a distância do seu jeito (±25%: o fim da corrida ainda desliza um pouco)
  for (const [id, a] of [['pedro', 'pesado'], ['daniel', 'rapido'], ['franciely', 'tecnico']]) {
    expect(out[id].fwd, id).toBeGreaterThan(MOVE_STYLES[a].dashDist * 0.8);
    expect(out[id].fwd, id).toBeLessThan(MOVE_STYLES[a].dashDist * 1.25);
    expect(out[id].back, id).toBeGreaterThan(MOVE_STYLES[a].backDist * 0.8);
  }
  expect(out.daniel.fwd).toBeGreaterThan(out.pedro.fwd + 0.5);
  expect(out.pedro.inv).toBe(0);
  expect(out.franciely.inv).toBeGreaterThan(out.daniel.inv);
});

test('defesa perfeita (na hora) não toma raspão e sai antes; caixas seguem o desenho', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(180000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await page.evaluate(() => window.__ffEngine.startMatch('carlos', 'pedro', 'quintal', 'versus', 'normal'));
  await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting' && window.__ffEngine.fighters?.[1]?.state === 'idle', null, { timeout: 90000 });
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const [d, a] = e.fighters;
    const run = async (lead) => {
      a.x = 0.8; d.x = -0.6; a.state = 'idle'; d.state = 'idle'; d.hp = d.maxHp; a.hitInvuln = d.hitInvuln = 0;
      e.virtualHolds[0].clear();
      await new Promise((res) => setTimeout(res, 300));
      const hp0 = d.hp;
      e.pressAction(a, 'heavy');
      const m = a.activeMove;
      while (a.state === 'attack' && a.moveElapsed < m.startup - lead) await new Promise((res) => setTimeout(res, 2));
      e.virtualHolds[0].add('guard');
      while (a.state === 'attack' && !a.moveHitConnected) await new Promise((res) => setTimeout(res, 2));
      const res = { state: d.state, dmg: hp0 - d.hp, stun: d.stunDuration };
      await new Promise((res2) => setTimeout(res2, 700));
      e.virtualHolds[0].clear();
      return res;
    };
    const perfect = await run(0.03);
    const early = await run(1);
    const B = await import('/src/engine/combat/boxes.ts');
    const { lowMoves } = await import('/src/data/commands.ts');
    const { FIGHTERS } = await import('/src/data/fighters.ts');
    const sweep = lowMoves('pedro').heavy;
    const att = (m, extra = {}) => ({ x: 0, y: 0, facing: 1, state: 'attack', scale: 1.22, activeMove: m, moveElapsed: m.startup + 0.01, ...extra });
    const plain = B.hitbox(att(sweep));
    const art = B.hitbox(att(sweep, { id: 'pedro', animKey: 'lowHeavy' }));
    const heavyArt = B.hurtbox(att(FIGHTERS.pedro.moves.heavy, { id: 'pedro', animKey: 'heavy' }));
    return { perfect, early, plainFar: plain.x1, artFar: art.x1, artTop: art.y1, plainTop: plain.y1, limb: heavyArt.x1 };
  });
  expect(r.perfect.state).toBe('blockstun');
  expect(r.perfect.dmg).toBe(0);
  expect(r.early.state).toBe('blockstun');
  expect(r.early.dmg).toBeGreaterThan(0);
  expect(r.perfect.stun).toBeLessThan(r.early.stun * 0.6);
  // rasteira desenhada curta: alcança menos que a tabela, mas no máximo 20% a menos; continua só embaixo
  expect(r.artFar).toBeLessThan(r.plainFar);
  expect(r.artFar).toBeGreaterThanOrEqual(r.plainFar * 0.8 - 1e-6);
  expect(r.artTop).toBeLessThanOrEqual(r.plainTop + 1e-6);
  // perna esticada do forte pode ser atingida (passa do corpo)
  expect(r.limb).toBeGreaterThan(0.6);
});

test('impacto clássico: pausa por força do golpe, defesa também pausa, quem apanha treme; quadros com tempo próprio', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(180000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await page.evaluate(() => window.__ffEngine.startMatch('carlos', 'pedro', 'quintal', 'versus', 'normal'));
  await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting' && window.__ffEngine.fighters?.[1]?.state === 'idle', null, { timeout: 90000 });
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const [d, a] = e.fighters;
    // registra o maior valor da pausa de impacto (a leitura por tempo perde o pico em máquina lenta)
    let hs = e.hitstopTimer, peak = 0;
    Object.defineProperty(e, 'hitstopTimer', { configurable: true, get: () => hs, set: (v) => { hs = v; if (v > peak) peak = v; } });
    const run = async (btn, guard) => {
      a.x = 0.8; d.x = -0.6; a.state = 'idle'; d.state = 'idle'; d.hp = d.maxHp; a.hitInvuln = d.hitInvuln = 0;
      e.virtualHolds[0].clear();
      if (guard) e.virtualHolds[0].add('guard');
      await new Promise((res) => setTimeout(res, 300));
      e.hitstopTimer = 0;
      peak = 0;
      e.pressAction(a, btn);
      let shook = false;
      for (let i = 0; i < 400 && a.state === 'attack'; i++) {
        if (e.hitstopTimer > 0 && Math.abs(d.rig.root.position.x - d.x) > 0.004) shook = true;
        await new Promise((res) => setTimeout(res, 4));
      }
      const stop = peak;
      e.virtualHolds[0].clear();
      await new Promise((res) => setTimeout(res, 500));
      return { stop, shook };
    };
    const light = await run('light', false);
    const heavy = await run('heavy', false);
    const blocked = await run('heavy', true);
    const T = await import('/src/engine/combat/frameTiming.ts');
    const m = { startup: 0.3, active: 0.1, recovery: 0.4 };
    // 4 quadros, impacto no 2: o quadro de carga (1) fica mais tempo na preparação que o 0
    const seq = [];
    for (let t = 0; t < 0.3; t += 0.01) seq.push(T.attackFrameIndex(4, t, m, 2));
    return { light, heavy, blocked, f0: seq.filter((x) => x === 0).length, f1: seq.filter((x) => x === 1).length };
  });
  expect(r.light.stop).toBeGreaterThanOrEqual(0.064);
  expect(r.heavy.stop).toBeGreaterThanOrEqual(0.109);
  expect(r.heavy.shook).toBe(true);
  expect(r.blocked.stop).toBeGreaterThan(0.02);
  expect(r.blocked.stop).toBeLessThan(r.heavy.stop);
  expect(r.f1).toBeGreaterThan(r.f0);
});
