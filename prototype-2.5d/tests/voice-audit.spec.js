import { test, expect } from '@playwright/test';

// Toda fala que o motor pode escolher precisa ter som de verdade. Arquivos quebrados (um estalo no começo e o
// resto mudo) entram em src/data/brokenVoices.ts via tools/audit_voices.py e saem da tabela do motor.
test('todas as falas que o jogo pode tocar têm som e as quebradas ficam de fora', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(180_000);
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const m = await import('/src/engine/audio.ts');
    const urls = new Set();
    for (const clips of Object.values(m.voiceClipTable())) for (const u of Object.values(clips)) urls.add(u);
    for (const id of m.EFFORT_CAST) for (const u of m.effortUrls(id)) urls.add(u);
    const ctx = new OfflineAudioContext(1, 16000, 16000);
    const bad = [];
    const list = [...urls];
    let i = 0;
    const worker = async () => {
      while (i < list.length) {
        const url = list[i++];
        try {
          const res = await fetch(url);
          if (!res.ok) { bad.push(`${url}: HTTP ${res.status}`); continue; }
          const buf = await ctx.decodeAudioData(await res.arrayBuffer());
          const data = buf.getChannelData(0);
          const win = Math.round(buf.sampleRate / 10);
          let on = 0, n = 0;
          for (let s = 0; s + win <= data.length; s += win, n++) {
            let sum = 0;
            for (let k = s; k < s + win; k++) sum += data[k] * data[k];
            if (10 * Math.log10(sum / win + 1e-12) > -45) on++;
          }
          if (buf.duration > 0.6 && n > 0 && on / n < 0.15) bad.push(`${url}: ${Math.round((100 * on) / n)}% com som`);
        } catch (e) {
          bad.push(`${url}: ${e}`);
        }
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
    // as falas quebradas conhecidas nunca são escolhidas: o Dadá ainda fala na entrada e na vitória
    const pick = (ev) => m.castKeyVariant('dada', ev);
    return {
      total: list.length,
      bad,
      dadaIntro: m.hasClip('dada', pick('intro')),
      dadaWin: m.hasClip('dada', pick('win')),
      dadaKo: m.hasClip('dada', pick('ko')),
      // nenhuma fala retirada continua escolhível
      prunedOk: Object.keys(m.voiceClipTable()).every((w) => !['cast_ko', 'cast_intro', 'bt_carlos'].some((k) => m.isPrunedClip(w, k) && m.hasClip(w, k))),
    };
  });
  expect(result.total).toBeGreaterThan(400);
  expect(result.bad, result.bad.join('\n')).toEqual([]);
  expect(result.dadaIntro).toBe(true);
  expect(result.dadaWin).toBe(true);
  expect(result.dadaKo).toBe(true);
  expect(result.prunedOk).toBe(true);
});
