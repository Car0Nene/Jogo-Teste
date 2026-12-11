import { expect, test } from '@playwright/test';

/** Divulgação: botão CONVIDAR do menu, mensagens prontas, WhatsApp e artes; prévia do link (og:*). */
test('menu Convidar abre o painel de divulgação com mensagem, WhatsApp e artes', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });

  // prévia do link no WhatsApp: imagem absoluta e título
  const og = await page.evaluate(() => ({
    image: document.querySelector('meta[property="og:image"]')?.getAttribute('content'),
    title: document.querySelector('meta[property="og:title"]')?.getAttribute('content'),
  }));
  expect(og.image).toMatch(/^https:\/\/.+\/promo\/og\.jpg$/);
  expect(og.title).toContain('Família Fighter');

  await page.getByTestId('menu-share').click();
  const modal = page.getByTestId('share-modal');
  await expect(modal).toBeVisible();
  await expect(page.getByTestId('share-text')).toContainText('FAMÍLIA FIGHTER');
  await expect(page.getByTestId('share-text')).toContainText('http');

  await page.getByTestId('share-msg-lancamento').click();
  await expect(page.getByTestId('share-text')).toContainText('13 lutadores');

  // as artes existem
  for (const name of ['og', 'quadrado', 'status']) {
    const r = await page.request.get(`/promo/${name}.jpg`);
    expect(r.ok(), name).toBe(true);
  }

  // o botão do WhatsApp abre wa.me com a mensagem (não segue a página: só confere o endereço)
  await context.route('https://wa.me/**', (route) => route.fulfill({ status: 200, body: 'ok' }));
  const [popup] = await Promise.all([context.waitForEvent('page'), page.getByTestId('share-whatsapp').click()]);
  const url = new URL(popup.url());
  expect(url.hostname).toBe('wa.me');
  expect(url.searchParams.get('text')).toContain('13 lutadores');
  await popup.close();

  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
});
