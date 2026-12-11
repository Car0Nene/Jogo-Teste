import { expect, test } from '@playwright/test';

/** Divulgação: botão CONVIDAR do menu, mensagens prontas, WhatsApp e artes; prévia do link (og:*). */
test('menu Convidar abre o painel de divulgação com mensagem, WhatsApp e artes', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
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
  // aba do lançamento: convite do grupo e um botão por pessoa
  await expect(page.getByTestId('share-launch')).toBeVisible();
  await expect(page.getByTestId('share-guest-juraci')).toBeVisible();
  await page.getByTestId('share-tab-mensagens').click();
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

test('convite pessoal do lançamento abre direto no convite e o JOGAR entra no arcade com o lutador', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(180000);
  // o botão de envio monta o link pessoal
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await page.getByTestId('menu-share').click();
  await context.route('https://wa.me/**', (route) => route.fulfill({ status: 200, body: 'ok' }));
  const [popup] = await Promise.all([context.waitForEvent('page'), page.getByTestId('share-guest-juraci').click()]);
  const text = new URL(popup.url()).searchParams.get('text') ?? '';
  await popup.close();
  expect(text).toContain('JURACI');
  const link = text.match(/https?:\/\/\S+/)?.[0] ?? '';
  expect(link).toContain('convite=juraci');
  // o link aponta para a pasta do jogo (num subcaminho como /Jogo-Teste/ não pode cair na raiz do domínio)
  const dir = await page.evaluate(async () => (await import('/src/services/share.ts')).siteUrl());
  expect(dir).toBe(new URL('.', page.url()).origin + new URL('.', page.url()).pathname);
  await expect(page.getByTestId('share-guest-juraci')).toContainText('Enviado');

  // quem recebe toca no link: abre o convite com a Juraci e o JOGAR começa o arcade com ela
  const guest = await context.newPage();
  await guest.goto(new URL(link).pathname + new URL(link).search);
  await expect(guest.getByTestId('launch-invite')).toBeVisible({ timeout: 120000 });
  await expect(guest.getByTestId('launch-title')).toContainText('JURACI');
  await guest.getByTestId('launch-play').click();
  await expect(guest.getByTestId('launch-invite')).toBeHidden();
  await expect(guest.getByTestId('arcade-ladder')).toBeVisible({ timeout: 60000 });
  expect(new URL(guest.url()).searchParams.has('convite')).toBe(false);
  await guest.close();
});
