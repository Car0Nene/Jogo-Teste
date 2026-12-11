import { expect, test } from '@playwright/test';

/**
 * Online com ROLLBACK entre duas abas (WebRTC de verdade): os dois aparelhos rodam a luta, trocam só
 * os comandos e corrigem a previsão quando o comando real chega. Rede simulada com atraso, variação
 * e perda de pacotes: os dois mundos precisam continuar iguais (somas de verificação batendo, sem
 * ressincronia) e a vida dos lutadores igual nas duas telas.
 */
test('rollback: dois aparelhos rodam a mesma luta com rede ruim e continuam sincronizados', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(300_000);
  const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  await context.addInitScript(() => localStorage.setItem('ff-netcode', 'rollback'));
  const host = await context.newPage();
  const guest = await context.newPage();
  const errors = [];
  for (const p of [host, guest]) p.on('pageerror', (e) => errors.push(e.message));

  await host.goto('/?local=1&nointro=1');
  await host.getByRole('button', { name: /ONLINE/ }).first().click();
  await host.getByTestId('online-nick').fill('Carlão');
  await host.getByTestId('online-create').click();
  const code = (await host.getByTestId('online-room-code').textContent())?.trim() ?? '';
  await guest.goto('/?local=1&nointro=1');
  await guest.getByRole('button', { name: /ONLINE/ }).first().click();
  await guest.getByTestId('online-nick').fill('Pedrão');
  await guest.getByTestId('online-code').fill(code);
  await guest.getByTestId('online-join').click();
  await expect(host.getByTestId('online-link')).toContainText('Conexão direta OK', { timeout: 30_000 });
  await expect(guest.getByTestId('online-link')).toContainText('Conexão direta OK', { timeout: 30_000 });
  await host.getByTestId('online-fighter-carlos').click();
  await guest.getByTestId('online-fighter-pedro').click();
  await guest.getByTestId('online-ready').click();
  await expect(host.getByTestId('online-start')).toBeEnabled({ timeout: 10_000 });
  await host.getByTestId('online-start').click();

  // apresentação (VS) nos dois; depois os dois começam juntos
  for (const p of [host, guest]) {
    await p.bringToFront();
    await expect
      .poll(
        () =>
          p.evaluate(() => {
            if (window.__ffEngine?.rollbackActive) return 'on';
            const o = window.__ffOnline?.getSnapshot?.();
            return JSON.stringify({ phase: o?.phase, role: o?.role, link: o?.link, net: o?.fight?.netcode, screen: document.querySelector('.ff-app')?.dataset.screen, waiting: Boolean(document.querySelector('[data-testid=rb-waiting]')) });
          }),
        { timeout: 90_000 }
      )
      .toBe('on');
  }
  expect(await guest.evaluate(() => window.__ffOnline.getSnapshot().fight.netcode)).toBe('rollback');
  for (const p of [host, guest]) {
    expect(await p.evaluate(() => [window.__ffEngine.getGameMode(), window.__ffEngine.fighters[0].id, window.__ffEngine.fighters[1].id])).toEqual(['online', 'carlos', 'pedro']);
  }

  // falas antes da luta: a mesma conversa nos dois aparelhos (sorteada com a semente da partida)
  const intros = [];
  for (const p of [host, guest]) intros.push(await p.evaluate(() => window.__ffEngine.introQueue.map((l) => l.text).join(' | ')));
  expect(intros[0].length).toBeGreaterThan(5);
  expect(intros[1]).toBe(intros[0]);

  // rede ruim: 40–90 ms de atraso, variação e 5% de pacotes de comando perdidos
  for (const p of [host, guest]) {
    await p.evaluate(() => {
      const s = window.__ffOnline;
      const orig = s.sendRb.bind(s);
      s.sendRb = (m, reliable) => {
        if (!reliable && m.t === 'rbi' && Math.random() < 0.05) return;
        setTimeout(() => orig(m, reliable), 40 + Math.random() * 50);
      };
    });
  }

  // os dois esperam a luta começar de verdade
  for (const p of [host, guest]) {
    await expect.poll(() => p.evaluate(() => window.__ffEngine.matchPhase), { timeout: 60_000 }).toBe('fighting');
  }

  // comandos dos dois lados ao mesmo tempo (cada aparelho controla o próprio lutador no "1P" local).
  // Esperas em tempo de JOGO (o CI desenha sem GPU e o jogo anda devagar): primeiro chegam perto,
  // depois trocam golpes.
  const play = (p, walk, script) =>
    p.evaluate(
      async ([walkDir, steps]) => {
        const e = window.__ffEngine;
        const gwait = async (s) => {
          const t0 = e.worldTime;
          while (e.worldTime - t0 < s) await new Promise((r) => setTimeout(r, 10));
        };
        e.triggerVirtualHold(0, walkDir, true);
        const t0 = e.worldTime;
        while (Math.abs(e.fighters[0].x - e.fighters[1].x) > 1.3 && e.worldTime - t0 < 4) await new Promise((r) => setTimeout(r, 10));
        e.triggerVirtualHold(0, walkDir, false);
        for (const [kind, a, s] of steps) {
          if (kind === 'hold') e.triggerVirtualHold(0, a, true);
          else if (kind === 'release') e.triggerVirtualHold(0, a, false);
          else e.triggerVirtualPress(0, a);
          await gwait(s);
        }
      },
      [walk, script]
    );
  const hostScript = [['press', 'light', 0.12], ['press', 'light', 0.15], ['press', 'heavy', 0.5], ['hold', 'guard', 0.6], ['release', 'guard', 0.1], ['press', 'light', 0.2], ['press', 'heavy', 0.5], ['press', 'special', 0.9], ['press', 'light', 0.3]];
  const guestScript = [['press', 'heavy', 0.3], ['hold', 'down', 0.15], ['press', 'light', 0.3], ['release', 'down', 0.05], ['press', 'grab', 0.5], ['press', 'light', 0.15], ['press', 'light', 0.4], ['press', 'heavy', 0.5], ['press', 'jump', 0.6]];
  await Promise.all([play(host, 'right', hostScript), play(guest, 'left', guestScript)]);

  // parados um tempo: os dois mundos assentam
  for (const p of [host, guest]) {
    await expect.poll(() => p.evaluate(() => window.__ffEngine.rollbackStats.checks), { timeout: 90_000 }).toBeGreaterThanOrEqual(3);
  }
  await host.waitForTimeout(2500);

  const hs = await host.evaluate(() => window.__ffEngine.rollbackStats);
  const gs = await guest.evaluate(() => window.__ffEngine.rollbackStats);
  // a rede ruim obrigou a corrigir previsões, mas os mundos nunca divergiram
  console.log('rollback host', JSON.stringify(hs), 'guest', JSON.stringify(gs));
  expect(hs.rollbacks + gs.rollbacks).toBeGreaterThan(0);
  expect(hs.resyncs).toBe(0);
  expect(gs.resyncs).toBe(0);
  const state = (p) => p.evaluate(() => window.__ffEngine.fighters.map((f) => [Math.round(f.hp), f.roundsWon]));
  expect(await state(guest)).toEqual(await state(host));
  // houve dano (a luta aconteceu de verdade)
  const hp = await state(host);
  expect(hp[0][0] + hp[1][0]).toBeLessThan(2000);
  expect(errors).toEqual([]);
});

test('depois de uma luta online, a luta contra a CPU não fica congelada esperando a rede', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.goto('/?nointro=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    e.startRollbackMatch('pedro', 'carlos', 'padaria', 0, 7, () => {});
    await new Promise((res) => setTimeout(res, 500));
    e.startMatch('juraci', 'carlos', 'padaria', 'cpu', 'normal');
    e.skipIntro();
    // avança a simulação na mão (máquina lenta do CI não pode fazer o teste falhar por tempo real)
    const t0 = e.worldTime;
    for (let i = 0; i < 180; i++) e.step(1 / 60);
    return { rb: e.rollbackActive, advanced: e.worldTime - t0 };
  });
  expect(r.rb).toBe(false);
  expect(r.advanced).toBeGreaterThan(1);
});
