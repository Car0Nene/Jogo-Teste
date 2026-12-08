import { test, expect } from '@playwright/test';

// Narrador em português, comentarista, tutorial falado, finais e capítulos narrados (Fish Audio)
const ANN = ['round_1', 'round_2', 'round_3', 'final_round', 'fight', 'combo', 'time', 'you_win', 'you_lose', 'tie', 'ko', 'perfect', 'versus', 'couple_fight',
  ...['carlos', 'franciely', 'pedro', 'paula', 'juraci', 'daniel', 'tainara', 'gabi', 'davi'].map((n) => `name_${n}`)];
const TUT = ['intro', 'walk', 'jump', 'crouch', 'guard', 'light', 'heavy', 'low', 'chain', 'grab', 'special', 'counter', 'done'];
const CAPS = ['cap1', 'cap2', 'cap3', 'cap4', 'cap4b', 'cap5', 'culto', 'fim'];
const FIGHTERS = ['carlos', 'franciely', 'pedro', 'paula', 'juraci', 'daniel', 'tainara', 'gabi', 'davi'];

test('arquivos de voz novos existem (narrador PT, comentarista, tutorial, finais, capítulos)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 90000 });
  const urls = [
    ...ANN.map((k) => `assets/voice/arcade-pt/${k}.mp3`),
    ...TUT.map((k) => `assets/voice/tutorial/${k}.mp3`),
    ...CAPS.map((k) => `assets/voice/capitulos/${k}.mp3`),
    ...FIGHTERS.flatMap((f) => [0, 1, 2, 3].map((i) => `assets/voice/finais/${f}_${i}.mp3`)),
    ...['crowd_ooh', 'crowd_ooh2', 'crowd_laugh', 'crowd_cheer', 'whistle_fall', 'whistle_funny', 'boing'].map((k) => `assets/sfx/${k}.mp3`),
  ];
  const bad = await page.evaluate(async (list) => {
    const { soundEngine } = await import('/src/engine/audio.ts');
    const all = [...list.map((u) => new URL(u, document.baseURI).href), ...soundEngine.commentUrls()];
    const out = [];
    for (const u of all) {
      const r = await fetch(u, { method: 'HEAD' });
      if (!r.ok) out.push(u);
    }
    return { out, n: all.length };
  }, urls);
  expect(bad.n).toBeGreaterThan(100);
  expect(bad.out).toEqual([]);
});

test('narrador em português nos Ajustes troca a voz do locutor', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 90000 });
  const played = await page.evaluate(async () => {
    const { soundEngine } = await import('/src/engine/audio.ts');
    const urls = [];
    const orig = window.Audio;
    window.Audio = function (u) { urls.push(String(u)); return new orig(u); };
    soundEngine.setNarration({ lang: 'pt' });
    soundEngine.playAnnouncer('fight');
    soundEngine.setNarration({ lang: 'en' });
    soundEngine.playAnnouncer('fight');
    window.Audio = orig;
    return urls;
  });
  expect(played.some((u) => /arcade-pt\/fight\.mp3/.test(u))).toBe(true);
  expect(played.some((u) => /voice\/arcade\/fight\.mp3/.test(u))).toBe(true);
});

test('comentarista reage ao arremesso com fala e legenda', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(150000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 90000 });
  await page.evaluate(() => window.__ffEngine.startMatch('carlos', 'pedro', 'quintal', 'versus', 'normal'));
  await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting' && window.__ffEngine.fighters?.[0]?.state === 'idle', null, { timeout: 90000 });
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const { soundEngine } = await import('/src/engine/audio.ts');
    soundEngine.setNarration({ commentator: true });
    const said = [];
    const orig = soundEngine.playCommentary.bind(soundEngine);
    soundEngine.playCommentary = (k) => { const t = orig(k); said.push([k, t]); return t; };
    const [a, d] = e.fighters;
    a.x = -1; d.x = -0.15; a.facing = 1; d.facing = -1;
    e.comment = e.comment.bind(e);
    // garante o sorteio: o arremesso sempre comenta neste teste
    const rnd = Math.random;
    Math.random = () => 0.01;
    // no CI sem GPU a simulação anda devagar: tenta de novo até o arremesso sair (máx. ~30 s)
    const until = performance.now() + 30000;
    while (performance.now() < until && !said.some(([k]) => k === 'throw' || k === 'backthrow')) {
      if (a.state === 'idle' && d.state === 'idle') {
        a.x = -1; d.x = -0.15; a.facing = 1; d.facing = -1;
        e.tryGrab(a);
      }
      await new Promise((res) => setTimeout(res, 1500));
    }
    Math.random = rnd;
    return said;
  });
  expect(r.some(([k]) => k === 'throw' || k === 'backthrow')).toBe(true);
});
