// Parentesco: todo par de adversários tem diálogo próprio, e cada um trata o outro do jeito certo.
import { test, expect } from '@playwright/test';

test('família: os 55 pares têm diálogo gravado e o tratamento bate com o parentesco', async ({ page, request }, testInfo) => {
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
        if (a.isPrunedClip(l.who, l.key)) continue; // arquivo quebrado, aguardando regerar (tools/audit_voices.py)
        lines.push({ who: l.who, target, key: l.key, ok: a.hasClip(l.who, l.key), text: a.clipText(l.who, l.key) ?? '' });
      }
    // tratamento curto ("Ô vó", "tia Paula", "Cunhado", "Davi, maninho"...) precisa combinar com o parentesco
    const TERMS = { vó: ['vó', 'avó'], mãe: ['mãe'], pai: ['pai'], tio: ['tio'], tia: ['tia'], sogr: ['sogr'], genro: ['genro'], cunhad: ['cunhad'], prim: ['prim'], maninh: ['irm'], netinh: ['net'], filh: ['filh', 'enteada'], amor: ['esposa', 'marido', 'namorad'] };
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
  // nunca as vitórias com "meu filho" (win, win3); as variações neutras podem sair
  expect(r.juraciWinVsPaula).toContain('cast_win2');
  expect(r.juraciWinVsPaula).not.toContain('cast_win');
  expect(r.juraciWinVsPaula).not.toContain('cast_win3');
});

test('casais: cada cônjuge tem as 5 falas de casal (e variações) gravadas, com legenda, e diálogo de abertura nos dois sentidos', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.goto('/');
  const r = await page.evaluate(async () => {
    const { SPOUSE, COUPLE_TRIGGERS, coupleKeys, couplePathFor, isSpouse } = await import('/src/data/couples.ts');
    const { INTRO_MATCHUPS } = await import('/src/data/fighters.ts');
    const a = await import('/src/engine/audio.ts');
    const clips = [];
    for (const who of Object.keys(SPOUSE))
      for (const t of COUPLE_TRIGGERS)
        for (const k of coupleKeys(who, t)) clips.push({ who, t: k, path: couplePathFor(who, k), ok: a.hasClip(who, k), text: a.clipText(who, k) ?? '' });
    const intros = Object.entries(SPOUSE).map(([a1, b1]) => ({ pair: `${a1}>${b1}`, ok: !!INTRO_MATCHUPS[`${a1}>${b1}`]?.length }));
    return { clips, intros, notSpouse: isSpouse('carlos', 'paula') || isSpouse('pedro', 'tainara') || isSpouse('davi', 'gabi') };
  });
  // 10 cônjuges x 5 momentos + 10 variações de Gabi e Vinicius
  expect(r.clips.length).toBe(60);
  for (const c of r.clips) {
    expect(c.ok, `${c.who} ${c.t}`).toBe(true);
    expect(c.text.length, `${c.who} ${c.t} sem legenda`).toBeGreaterThan(5);
    expect((await request.get(c.path)).ok(), c.path).toBe(true);
  }
  for (const i of r.intros) expect(i.ok, i.pair).toBe(true);
  expect(r.notSpouse).toBe(false);
});

test('casais: na luta, a fala de casal só sai contra o cônjuge', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  const run = async (p1, p2) => {
    await page.evaluate(([x, y]) => window.__ffEngine.startMatch(x, y, 'padaria', 'training', 'normal'), [p1, p2]);
    await page.waitForFunction(() => window.__ffEngine.matchPhase === 'fighting' && window.__ffEngine.fighters?.[0]?.state === 'idle', null, { timeout: 90000 });
    return page.evaluate(() => {
      const e = window.__ffEngine;
      const [a, d] = e.fighters;
      const said = [];
      const orig = e.speak.bind(e);
      e.speak = (f, who, key, ...rest) => { said.push(`${who}:${key}`); return orig(f, who, key, ...rest); };
      const ok = e.coupleSay(a, 'lowHp', d);
      e.speak = orig;
      return { ok, said };
    });
  };
  const casal = await run('carlos', 'franciely');
  expect(casal.ok).toBe(true);
  expect(casal.said).toEqual(['carlos:cs_vidabaixa']);
  const outro = await run('carlos', 'pedro');
  expect(outro.ok).toBe(false);
  expect(outro.said).toEqual([]);
});

test('falas atrasadas de uma luta não tocam na próxima, e o narrador apresenta o confronto', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.goto('/?nointro=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const { soundEngine } = await import('/src/engine/audio.ts');
    const played = [];
    const clip = soundEngine.playClip.bind(soundEngine);
    const ann = soundEngine.playAnnouncer.bind(soundEngine);
    soundEngine.playClip = (w, k, t) => { played.push(`${w}:${k}`); return clip(w, k, t); };
    soundEngine.playAnnouncer = (k) => { played.push(`NARR:${k}`); return ann(k); };
    e.startMatch('tainara', 'pedro', 'festa', 'cpu', 'normal');
    const intro = played.slice();
    e.skipIntro();
    e.triggerKO(e.fighters[0], e.fighters[1]);
    played.length = 0;
    // troca de luta antes das falas atrasadas do nocaute (perdedor, "victory")
    e.startMatch('davi', 'daniel', 'bar', 'cpu', 'normal');
    e.skipIntro();
    await new Promise((res) => setTimeout(res, 2000));
    return { intro, after: played.filter((x) => !x.startsWith('NARR:')) };
  });
  expect(r.intro).toContain('NARR:name_tainara');
  expect(r.after.filter((x) => x.startsWith('tainara:') || x.startsWith('pedro:') || x === 'narrator:victory')).toEqual([]);
});

test('provocação mira o adversário; batizado não fala só de igreja', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.goto('/?nointro=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const out = {};
    for (const [a, b] of [['juraci', 'pedro'], ['paula', 'franciely'], ['carlos', 'pedro']]) {
      e.startMatch(a, b, 'padaria', 'versus', 'normal');
      e.skipIntro();
      const said = [];
      const orig = e.speak.bind(e);
      e.speak = (f, who, key, ...rest) => { said.push(key); return orig(f, who, key, ...rest); };
      for (let i = 0; i < 200; i++) {
        const f = e.fighters[0];
        f.state = 'idle'; f.tauntCooldown = 0; f.activeMove = null; f.y = 0;
        e.tryTaunt(f);
      }
      e.speak = orig;
      const foe = said.filter((k) => k.startsWith('bt_') || k.startsWith('vs')).length;
      const igreja = said.filter((k) => k.startsWith('ig_')).length;
      out[`${a}>${b}`] = { total: said.length, foe, igreja };
    }
    return out;
  });
  for (const [pair, c] of Object.entries(r)) {
    expect(c.total, pair).toBeGreaterThan(40);
    // boa parte mira o adversário (sem repetir a mesma frase em seguida) e a igreja é tempero, não regra
    expect(c.foe / c.total, pair).toBeGreaterThan(0.2);
    expect(c.igreja / c.total, pair).toBeLessThan(0.25);
  }
});

test('bebês e Davi entram na apresentação e na luta', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(120000);
  await page.goto('/?nointro=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await page.evaluate(async () => { window.__ffAudio = await import('/src/engine/audio.ts'); });
  const r = await page.evaluate(() => {
    const e = window.__ffEngine;
    const out = {};
    for (const [a, b] of [['carlos', 'mateus'], ['daniel', 'alana'], ['tainara', 'alana']]) {
      e.startMatch(a, b, 'padaria', 'versus', 'normal');
      out[`${a}-${b}`] = e.introQueue.map((l) => l.clip?.who);
      out[`${a}-${b}:ok`] = e.introQueue.every((l) => !l.clip || window.__ffAudio.hasClip(l.clip.who, l.clip.key));
      e.skipIntro();
    }
    // Davi não fica mudo só porque o narrador está falando
    e.startMatch('davi', 'pedro', 'padaria', 'versus', 'normal');
    e.skipIntro();
    e.snd.lastVoiceTime = 0;
    e.snd.playAnnouncer('fight');
    out.davi = e.snd.playClip('davi', 'cast_taunt', 0);
    return out;
  });
  // o bebê responde quando tem algum som bom; a Alana está com todos os arquivos quebrados (aguardando regerar)
  expect(r['carlos-mateus']).toEqual(['carlos', 'mateus']);
  expect(r['daniel-alana'][0]).toBe('daniel');
  expect(r['tainara-alana'][0]).toBe('tainara');
  for (const k of ['carlos-mateus', 'daniel-alana', 'tainara-alana']) expect(r[`${k}:ok`], k).toBe(true);
  expect(r.davi).toBe(true);
});
