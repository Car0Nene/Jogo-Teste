// Parentesco: todo par de adversários tem diálogo próprio, e cada um trata o outro do jeito certo.
import { test, expect } from '@playwright/test';

test('família: os 36 pares têm diálogo gravado e o tratamento bate com o parentesco', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.goto('/');
  const r = await page.evaluate(async () => {
    const { FIGHTER_LIST } = await import('/src/data/fighters.ts');
    const { BANTER, findBanter } = await import('/src/data/banter.ts');
    const { KIN } = await import('/src/data/family.ts');
    const a = await import('/src/engine/audio.ts');
    const ids = FIGHTER_LIST.map((f) => f.id);
    const missing = [];
    const lines = [];
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const b = findBanter(ids[i], ids[j], () => 0);
        if (!b) missing.push(`${ids[i]}-${ids[j]}`);
      }
    for (const b of BANTER)
      for (const l of b.lines) {
        const target = l.who === b.a ? b.b : b.a;
        lines.push({ who: l.who, target, key: l.key, ok: a.hasClip(l.who, l.key), text: a.clipText(l.who, l.key) ?? '' });
      }
    // tratamento curto ("Ô vó", "tia Paula", "Cunhado", "Davi, maninho"...) precisa combinar com o parentesco
    const TERMS = { vó: ['vó', 'avó'], mãe: ['mãe'], pai: ['pai'], tio: ['tio'], tia: ['tia'], sogr: ['sogr'], genro: ['genro'], cunhad: ['cunhad'], prim: ['prim'], maninh: ['irm'], netinh: ['net'], filh: ['filh', 'enteada'], amor: ['esposa', 'marido'] };
    const wrong = [];
    for (const l of lines) {
      const rel = KIN[l.who]?.[l.target] ?? '';
      for (const clause of l.text.toLowerCase().split(/[,.!?…]+/)) {
        const words = clause.trim().split(/\s+/).filter(Boolean);
        if (!words.length || words.length > 3) continue;
        for (const w of words)
          for (const [term, allowed] of Object.entries(TERMS))
            if ((term === 'prim' ? /^prim[ao]s?$/.test(w) : w.startsWith(term)) && !allowed.some((x) => rel.includes(x))) wrong.push(`${l.who}→${l.target} "${l.text}" (${term} ≠ ${rel})`);
      }
    }
    return { missing, lines, wrong };
  });
  expect(r.missing).toEqual([]);
  expect(r.wrong).toEqual([]);
  for (const l of r.lines) {
    expect(l.ok, `${l.who} ${l.key}`).toBe(true);
    expect(l.text.length, `${l.who} ${l.key} sem legenda`).toBeGreaterThan(3);
  }
  for (const p of ['/assets/voice/elenco/carlos/bt-paula.mp3', '/assets/voice/elenco/juraci/chinelo_f.mp3', '/assets/voice/igreja/paula/fairplay_m.mp3']) {
    expect((await request.get(p)).ok(), p).toBe(true);
  }
});

test('família: falas com tratamento só tocam contra quem faz sentido', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.goto('/');
  const r = await page.evaluate(async () => {
    const { fitsAudience, genderedKey } = await import('/src/data/family.ts');
    const a = await import('/src/engine/audio.ts');
    const has = (w) => (k) => a.hasClip(w, k);
    // escolher a vitória da Juraci contra a Paula nunca sorteia "meu filho"
    const juraciWinVsPaula = new Set();
    for (let i = 0; i < 60; i++) juraciWinVsPaula.add(a.castKeyVariant('juraci', 'win', (k) => fitsAudience('juraci', k, 'paula')));
    return {
      carlosVoVsPaula: fitsAudience('carlos', 'pizzaAmor', 'paula'),
      carlosVoVsJuraci: fitsAudience('carlos', 'pizzaAmor', 'juraci'),
      chineloVsGabi: genderedKey('juraci', 'chinelo', 'gabi', has('juraci')),
      chineloVsDavi: genderedKey('juraci', 'chinelo', 'davi', has('juraci')),
      fairplayCarlosVsPaula: genderedKey('carlos', 'ig_fairplay', 'paula', has('carlos')),
      fairplayPaulaVsCarlos: genderedKey('paula', 'ig_fairplay', 'carlos', has('paula')),
      tioVsGabi: fitsAudience('pedro', 'drink', 'gabi'),
      tioVsTainara: fitsAudience('pedro', 'drink', 'tainara'),
      juraciWinVsPaula: [...juraciWinVsPaula],
    };
  });
  expect(r.carlosVoVsPaula).toBe(false);
  expect(r.carlosVoVsJuraci).toBe(true);
  expect(r.chineloVsGabi).toBe('chinelo_f');
  expect(r.chineloVsDavi).toBe('chinelo');
  expect(r.fairplayCarlosVsPaula).toBe('ig_fairplay_f');
  expect(r.fairplayPaulaVsCarlos).toBe('ig_fairplay_m');
  expect(r.tioVsGabi).toBe(false);
  expect(r.tioVsTainara).toBe(true);
  expect(r.juraciWinVsPaula).toEqual(['cast_win2']);
});
