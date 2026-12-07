// Controles no padrão dos jogos de luta atuais e orçamento de desempenho.
import { test, expect } from '@playwright/test';

async function fight(page, p1 = 'carlos', p2 = 'juraci', mode = 'training') {
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await page.evaluate(([a, b, m]) => window.__ffEngine.startMatch(a, b, 'padaria', m, 'normal'), [p1, p2, mode]);
  await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting' && window.__ffEngine.fighters?.[0]?.state === 'idle', null, { timeout: 90000 });
}

test('controle: mapa SF6-Moderno (LB agarra, LT sub-especial, Start pausa) e 2º controle no versus', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(150000);
  await page.addInitScript(() => {
    const mk = (index) => ({ index, id: `Pad ${index}`, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
    window.__pads = [mk(0), mk(1)];
    navigator.getGamepads = () => window.__pads;
  });
  await fight(page);
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const [a, d] = e.fighters;
    // espera o motor rodar alguns quadros (no navegador sem GPU ele roda a ~12 qps)
    const frame = () => new Promise((res) => setTimeout(res, 600));
    const tap = async (pad, i) => { window.__pads[pad].buttons[i].pressed = true; await frame(); window.__pads[pad].buttons[i].pressed = false; await frame(); };
    a.x = -0.5; d.x = 0.5; a.facing = 1; d.facing = -1;
    const moves = [];
    const orig = e.startAttackMove.bind(e);
    e.startAttackMove = (f, m, c) => { if (f === a) moves.push(m.label); return orig(f, m, c); };
    // segura o LB até o motor ler (o CI desenha sem GPU e roda poucos quadros por segundo)
    window.__pads[0].buttons[4].pressed = true;
    for (let i = 0; i < 40 && !moves.length; i++) await new Promise((res) => setTimeout(res, 50));
    window.__pads[0].buttons[4].pressed = false;
    e.startAttackMove = orig;
    const grab = moves[0];
    for (let i = 0; i < 60 && a.state === 'attack'; i++) await frame();
    let paused = 0;
    e.onPauseRequest = () => paused++;
    window.__pads[0].buttons[9].pressed = true; // Start
    for (let i = 0; i < 40 && !paused; i++) await new Promise((res) => setTimeout(res, 50));
    window.__pads[0].buttons[9].pressed = false;
    await frame();
    // analógico: zona morta + histerese (0,4 não anda; 0,6 anda; volta a 0,35 e continua andando)
    window.__pads[0].axes[0] = 0.4; await frame();
    const dead = e.isHeld(0, 'right');
    window.__pads[0].axes[0] = 0.6; await frame();
    const walk = e.isHeld(0, 'right');
    window.__pads[0].axes[0] = 0.35; await frame();
    const hyst = e.isHeld(0, 'right');
    window.__pads[0].axes[0] = 0; await frame();
    // RB segura defesa
    window.__pads[0].buttons[5].pressed = true; await frame();
    const guard = e.isHeld(0, 'guard');
    window.__pads[0].buttons[5].pressed = false; await frame();
    // 2º controle só vale no versus
    window.__pads[1].axes[0] = -1; await frame();
    const p2Training = e.isHeld(1, 'left');
    window.__pads[1].axes[0] = 0; await frame();
    return { grab, paused, dead, walk, hyst, guard, p2Training };
  });
  expect(r.grab).toBe('Agarrão');
  expect(r.paused).toBe(1);
  expect(r.dead).toBe(false);
  expect(r.walk).toBe(true);
  expect(r.hyst).toBe(true);
  expect(r.guard).toBe(true);
  expect(r.p2Training).toBe(false);

  await page.evaluate(() => window.__ffEngine.startMatch('pedro', 'paula', 'padaria', 'versus', 'normal'));
  await page.evaluate(() => window.__ffEngine.skipIntro());
  await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting', null, { timeout: 90000 });
  const p2 = await page.evaluate(async () => {
    const e = window.__ffEngine;
    window.__pads[1].axes[0] = -1;
    let held = false;
    for (let i = 0; i < 60 && !held; i++) {
      await new Promise((res) => setTimeout(res, 50));
      held = e.isHeld(1, 'left');
    }
    window.__pads[1].axes[0] = 0;
    return held;
  });
  expect(p2).toBe(true);
});

test('teclado: Ç/; agarra; combo assistido continua a sequência com qualquer botão', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(150000);
  await fight(page);
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const [a, d] = e.fighters;
    const frame = () => new Promise((res) => requestAnimationFrame(res));
    a.x = -0.5; d.x = 0.5; a.facing = 1; d.facing = -1;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Semicolon' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Semicolon' }));
    const grab = a.activeMove?.label;
    const t0 = performance.now();
    while (a.state === 'attack' && performance.now() - t0 < 8000) await frame();
    // combo assistido: Leve acertou → apertar Leve de novo pede o próximo da sequência
    e.setComboAssist('on');
    a.state = 'attack'; a.activeMove = { ...(await import('/src/data/fighters.ts')).FIGHTERS.carlos.moves.light }; a.moveHitConnected = true; a.bufferedAttack = null;
    e.tryAttack(a, 'light');
    const assisted = a.bufferedAttack;
    a.bufferedAttack = null;
    e.setComboAssist('off');
    e.tryAttack(a, 'light');
    const manualLight = a.bufferedAttack; // sem assistência, Leve continua Leve→Médio (regra normal)
    a.bufferedAttack = null;
    e.tryAttack(a, 'heavy');
    const manualHeavyAfterLight = a.bufferedAttack; // Forte direto depois do Leve não encadeia sem assistência
    a.state = 'idle'; a.activeMove = null; a.bufferedAttack = null;
    const { commandListFor, buttonGlyph } = await import('/src/data/commands.ts');
    const grabNote = commandListFor('carlos').find((c) => c.id === 'grab').note;
    return { grab, assisted, manualLight, manualHeavyAfterLight, grabNote, xbox: buttonGlyph('grab', 'xbox'), kb: buttonGlyph('grab', 'keyboard') };
  });
  expect(r.grab).toBe('Agarrão');
  expect(r.assisted).toBe('medium');
  expect(r.manualLight).toBe('medium');
  expect(r.manualHeavyAfterLight).toBeNull();
  expect(r.grabNote).toContain('Agarrar');
  expect(r.xbox).toBe('LB');
  expect(r.kb).toBe('Ç/;');
});

test('toque: analógico flutuante (base vai até o polegar) e botão Agarrar', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium');
  test.setTimeout(150000);
  await page.goto('/');
  await page.getByRole('button', { name: /VERSUS/ }).click();
  await page.getByRole('button', { name: /ESCOLHER CEN/ }).click();
  await page.getByRole('button', { name: /INICIAR COMBATE/ }).click();
  if (await page.locator('.ff-match-intro').count()) await page.keyboard.press('Enter');
  const stick = page.getByRole('group', { name: /Analógico virtual/ });
  await expect(stick).toBeVisible({ timeout: 60000 });
  const vp = page.viewportSize();
  const before = await stick.boundingBox();
  // encosta longe da base, ainda na metade esquerda: a base vem até o dedo
  // um pouco acima da base (ainda na zona do analógico, longe dos botões)
  const x = before.x + before.width / 2;
  const y = before.y - 40;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(stick).toHaveClass(/is-floating/);
  const moved = await stick.boundingBox();
  await page.mouse.move(Math.min(vp.width - 5, x + moved.width * 0.4), y);
  await expect(stick).toHaveAttribute('data-active-actions', /right/);
  await page.mouse.up();
  await expect(stick).toHaveAttribute('data-active-actions', '');
  // a base saiu do lugar de origem e foi na direção do dedo
  const distBefore = Math.hypot(before.x + before.width / 2 - x, before.y + before.height / 2 - y);
  const distAfter = Math.hypot(moved.x + moved.width / 2 - x, moved.y + moved.height / 2 - y);
  expect(distAfter).toBeLessThan(distBefore - 20);
  const grab = page.getByRole('button', { name: 'Agarrar', exact: true });
  await expect(grab).toBeVisible();
  expect((await grab.boundingBox()).width).toBeGreaterThanOrEqual(44);
});

test('desempenho: simulação 60 Hz fixa, atlas leve em 1080p, Supabase fora do carregamento inicial', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(150000);
  const loaded = [];
  page.on('request', (r) => loaded.push(r.url()));
  await fight(page, 'carlos', 'juraci', 'cpu');
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const { getAtlasProfile } = await import('/src/engine/characterBuilder.ts');
    // todo passo da simulação tem exatamente 1/60 s
    const steps = [];
    const orig = e.step.bind(e);
    e.step = (dt) => { steps.push(dt); return orig(dt); };
    await new Promise((res) => setTimeout(res, 1200));
    e.step = orig;
    return { profile: getAtlasProfile(), steps: steps.length, allFixed: steps.every((d) => Math.abs(d - 1 / 60) < 1e-9), stats: e.renderStats() };
  });
  expect(r.steps).toBeGreaterThan(5);
  expect(r.allFixed).toBe(true);
  expect(r.profile).toBe('mobile');
  expect(r.stats.dynScale).toBeGreaterThan(0.5);
  expect(loaded.some((u) => /@supabase|supabase-js/.test(u))).toBe(false);
  expect(loaded.some((u) => /carlos-anim-hd\.webp/.test(u))).toBe(false);
  expect(loaded.some((u) => /carlos-anim-md\.webp/.test(u))).toBe(true);
});

test('golpe cômico é Trás + Leve e não quebra o combo', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(150000);
  await fight(page, 'pedro', 'juraci');
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const [a, d] = e.fighters;
    const reset = () => {
      a.x = -2; d.x = 2; a.facing = 1; d.facing = -1; a.y = 0; d.y = 0;
      a.state = 'idle'; a.activeMove = null; a.bufferedAttack = null; a.comboCount = 0; a.comboResetTimer = 0;
      d.state = 'idle';
    };
    const press = (code, fn) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code }));
      fn();
      window.dispatchEvent(new KeyboardEvent('keyup', { code }));
    };
    reset();
    press('KeyA', () => e.tryAttack(a, 'light')); // trás (P1 olhando para a direita)
    const back = a.commandId;
    reset();
    press('KeyD', () => e.tryAttack(a, 'light')); // frente: agora é o Leve normal
    const forward = a.commandId;
    reset();
    d.state = 'hitstun'; // no meio do combo
    press('KeyA', () => e.tryAttack(a, 'light'));
    const midCombo = a.commandId;
    reset();
    a.comboCount = 2; a.comboResetTimer = 1.3; // acabou de acertar
    press('KeyA', () => e.tryAttack(a, 'light'));
    const justHit = a.commandId;
    reset();
    a.comboCount = 2; a.comboResetTimer = 0.6; // combo já esfriou
    press('KeyA', () => e.tryAttack(a, 'light'));
    const cooled = a.commandId;
    const { commandListFor, commandText } = await import('/src/data/commands.ts');
    const gagEntry = commandListFor('pedro').find((c) => c.id === 'gag');
    return { back, forward, midCombo, justHit, cooled, text: commandText(gagEntry, 'touch') };
  });
  expect(r.back).toBe('gag');
  expect(r.forward).toBe('light');
  expect(r.midCombo).toBe('light');
  expect(r.justHit).toBe('light');
  expect(r.cooled).toBe('gag');
  expect(r.text).toContain('←');
});

test('Xbox: abre no modo leve (720p, sem sombras) e a página de diagnóstico roda', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(180000);
  const ctx = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox Series X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0',
    viewport: { width: 1920, height: 1080 },
    baseURL: testInfo.project.use.baseURL,
  });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 90000 });
  const r = await page.evaluate(() => {
    const e = window.__ffEngine;
    return { lite: e.lite, w: e.renderer.domElement.width, h: e.renderer.domElement.height, shadows: e.renderer.shadowMap.enabled };
  });
  expect(r.lite).toBe(true);
  expect(r.w * r.h).toBeLessThanOrEqual(1280 * 720 + 4000);
  expect(r.shadows).toBe(false);
  await page.goto('/diag.html');
  await page.waitForFunction(() => /Conclusão/.test(document.body.innerText), null, { timeout: 120000 });
  await expect(page.locator('#t')).toContainText('WebGL2');
  await ctx.close();
});
