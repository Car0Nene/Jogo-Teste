// Navegação de interface por controle e setas (input/uiNav): o jogo inteiro sem mouse.
import { test, expect } from '@playwright/test';

const padInit = (id) => {
  const mk = (index) => ({
    index,
    id,
    connected: true,
    mapping: 'standard',
    timestamp: 0,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
  });
  window.__pads = [mk(0)];
  navigator.getGamepads = () => window.__pads;
};

const BTN = { A: 0, B: 1, LB: 4, RB: 5, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

/** aperta e solta um botão; espera o laço de leitura (rAF) ver as duas bordas — no CI ele roda devagar */
async function waitTicks(page, n) {
  const start = await page.evaluate(() => window.__ffNavTicks ?? 0);
  await page.waitForFunction(([s0, k]) => (window.__ffNavTicks ?? 0) >= s0 + k, [start, n], { timeout: 60000 });
}
async function tap(page, button) {
  await page.evaluate((b) => {
    window.__pads[0].buttons[b].pressed = true;
    window.__pads[0].buttons[b].value = 1;
  }, button);
  await waitTicks(page, 2);
  await page.evaluate((b) => {
    window.__pads[0].buttons[b].pressed = false;
    window.__pads[0].buttons[b].value = 0;
  }, button);
  await waitTicks(page, 2);
  await page.waitForTimeout(80); // deixa o React desenhar a tela nova
}

const screen = (page) => page.evaluate(() => document.querySelector('.ff-app')?.dataset.screen);
const focusedText = (page) => page.evaluate(() => (document.activeElement?.textContent ?? '').replace(/\s+/g, ' ').trim());

test('controle Xbox navega do menu até a luta, volta com B e mostra os ícones certos', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(300000);
  await page.addInitScript(padInit, 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)');
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 120000 });
  await expect(page.getByRole('navigation', { name: 'Menu Principal' })).toBeVisible();

  // ↓ leva o foco para VERSUS; ↑ volta para ARCADE
  await page.waitForTimeout(300);
  expect(await focusedText(page)).toContain('ARCADE');
  await tap(page, BTN.DOWN);
  expect(await focusedText(page)).toContain('VERSUS');
  await tap(page, BTN.UP);
  expect(await focusedText(page)).toContain('ARCADE');
  await tap(page, BTN.DOWN); // VERSUS: escolhe 1P e 2P (o Arcade só escolhe o 1P)

  // ícones de Xbox no rodapé (e não os de PlayStation: o nome tem "Wireless Controller")
  await expect(page.getByTestId('input-hints').first()).toHaveAttribute('data-family', 'xbox');

  // A abre a escolha de lutadores
  await tap(page, BTN.A);
  await expect.poll(() => screen(page)).toBe('select');

  // → muda a prévia do 1P (o foco está no lutador atual)
  const before = await page.evaluate(() => document.activeElement?.getAttribute('data-fighter'));
  expect(before).toBeTruthy();
  await tap(page, BTN.RIGHT);
  const after = await page.evaluate(() => document.activeElement?.getAttribute('data-fighter'));
  expect(after).toBeTruthy();
  expect(after).not.toBe(before);

  // B volta um passo (desfaz o rival), depois sai da tela
  await tap(page, BTN.A); // confirma o 1P
  await tap(page, BTN.B); // volta para o cursor do 1P
  await expect.poll(() => screen(page)).toBe('select');
  await tap(page, BTN.B);
  await expect.poll(() => screen(page)).toBe('title');

  // de novo até a luta: ↓ A (versus) · A (1P) · A (rival → cenário) · A (cenário → apresentação)
  await tap(page, BTN.DOWN);
  await tap(page, BTN.A);
  await expect.poll(() => screen(page)).toBe('select');
  await tap(page, BTN.A);
  await tap(page, BTN.A);
  await expect.poll(() => screen(page)).toBe('stage');
  // → troca o cenário em foco
  const stageBefore = await page.evaluate(() => document.activeElement?.getAttribute('data-stage'));
  await tap(page, BTN.RIGHT);
  const stageAfter = await page.evaluate(() => document.activeElement?.getAttribute('data-stage'));
  expect(stageAfter).toBeTruthy();
  expect(stageAfter).not.toBe(stageBefore);
  await tap(page, BTN.A);
  await expect.poll(() => screen(page), { timeout: 20000 }).toMatch(/vs|fight/);
});

test('ajustes: LB/RB trocam de aba, ← → mexem no volume, B fecha', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.addInitScript(padInit, 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)');
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 120000 });
  await page.getByRole('button', { name: /AJUSTES/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Configurações do Jogo' });
  await expect(dialog).toBeVisible();

  // PlayStation: ícones próprios assim que o controle é usado
  await expect(dialog.getByRole('tab', { name: /Áudio/ })).toHaveAttribute('aria-selected', 'true');
  await tap(page, BTN.RB);
  await expect(dialog.getByRole('tab', { name: /Vídeo/ })).toHaveAttribute('aria-selected', 'true');
  await tap(page, BTN.LB);
  await expect(dialog.getByRole('tab', { name: /Áudio/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('input-hints').first()).toHaveAttribute('data-family', 'playstation');

  // foca o primeiro controle deslizante e mexe com ←
  const slider = dialog.locator('input[type="range"]').first();
  await slider.focus();
  const v0 = Number(await slider.inputValue());
  await tap(page, BTN.LEFT);
  const v1 = Number(await slider.inputValue());
  expect(v1).toBeLessThan(v0);
  await tap(page, BTN.RIGHT);
  expect(Number(await slider.inputValue())).toBeGreaterThan(v1);

  await tap(page, BTN.B);
  await expect(dialog).toBeHidden();
});

test('pausa pelo controle: Start pausa, menu navegável, B continua a luta', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(300000);
  await page.addInitScript(padInit, 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)');
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 120000 });
  // entra na luta pelo próprio menu (o App precisa estar na tela de luta)
  await page.getByRole('button', { name: /VERSUS/ }).click();
  // 1º clique mostra o lutador, 2º confirma
  await page.locator('[data-fighter="carlos"]').click();
  await page.locator('[data-fighter="carlos"]').click();
  await page.locator('[data-fighter="juraci"]').click();
  await page.locator('[data-fighter="juraci"]').click();
  await page.getByRole('button', { name: /ESCOLHER CENÁRIO/ }).click();
  await page.getByRole('button', { name: /INICIAR COMBATE/ }).click();
  await expect.poll(() => screen(page), { timeout: 30000 }).toBe('fight');
  await page.evaluate(() => window.__ffEngine.skipIntro());
  await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting', null, { timeout: 90000 });

  // Start pausa (o motor lê o Start na luta)
  await page.evaluate(() => { window.__pads[0].buttons[9].pressed = true; });
  await expect(page.getByText('JOGO PAUSADO')).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => { window.__pads[0].buttons[9].pressed = false; });
  await page.waitForTimeout(600);
  await expect(page.getByTestId('pause-pad-controls')).toBeVisible();
  expect(await focusedText(page)).toContain('Continuar');

  // ↓ anda pelo menu de pausa
  await tap(page, BTN.DOWN);
  expect(await focusedText(page)).toContain('Lista de Golpes');

  // B continua a luta
  await tap(page, BTN.B);
  await expect(page.getByText('JOGO PAUSADO')).toBeHidden();
  expect(await page.evaluate(() => window.__ffEngine.paused)).toBe(false);
});

test('teclado: setas movem o foco no menu e Enter abre o item em foco', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(150000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 120000 });
  await expect(page.getByRole('navigation', { name: 'Menu Principal' })).toBeVisible();
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  expect(await focusedText(page)).toContain('ONLINE');
  await page.keyboard.press('ArrowUp');
  expect(await focusedText(page)).toContain('VERSUS');
  await page.keyboard.press('Enter');
  await expect.poll(() => screen(page)).toBe('select');
  await page.keyboard.press('Escape');
  await expect.poll(() => screen(page)).toBe('title');
});
