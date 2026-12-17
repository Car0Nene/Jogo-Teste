import { test, expect } from '@playwright/test';

/**
 * Escala de Poder da Família: barra de 3 níveis, especiais grátis, Turbinado com armadura,
 * Super 1/2, Golpe Supremo, Fúria (vida baixa, 1x por partida) e Modo Família.
 */
async function startDuel(page, p1 = 'carlos', p2 = 'pedro') {
  await page.goto('/?local=1');
  await page.waitForFunction(() => window.__ffEngine, null, { timeout: 60000 });
  await page.evaluate(([a, b]) => window.__ffEngine.startMatch(a, b, 'quintal', 'versus', 'normal'), [p1, p2]);
  await page.waitForFunction(
    () => window.__ffEngine.matchPhase === 'fighting' && window.__ffEngine.fighters?.[1]?.state === 'idle',
    null,
    { timeout: 90000 }
  );
}

test('escala de poder: barra de 3 níveis e degraus por custo', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  test.setTimeout(180000);
  await startDuel(page);
  const r = await page.evaluate(async () => {
    const e = window.__ffEngine;
    const [a, d] = e.fighters;
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const until = async (fn, ms = 40000) => { // CI lento: a sequência leva vários segundos de relógio
      const t0 = performance.now();
      while (!fn() && performance.now() - t0 < ms) await wait(10);
    };
    const reset = () => {
      a.x = 0; d.x = 1.4; a.state = 'idle'; d.state = 'idle'; a.activeMove = null; d.activeMove = null;
      a.vx = 0; d.vx = 0; a.y = 0; d.y = 0; d.hitInvuln = 0; a.hitInvuln = 0; a.comboCount = 0; a.powerSeq = null;
      d.hp = d.maxHp; a.hp = a.maxHp; a.furiaUsed = false;
    };
    const out = {};
    // barra vai até 300
    reset(); a.meter = 290; e.applyHit(a, d, 10, 0.1, 0.05, false, false);
    out.cap = a.meter;

    // Super 2 (Trás+Especial com 2 níveis): gasta 200, vira sequência e derruba
    reset(); a.meter = 200;
    e.virtualHolds[0].add('left'); // P1 olha para a direita: esquerda = trás
    e.pressAction(a, 'special');
    e.virtualHolds[0].clear();
    out.super2Meter = a.meter;
    await until(() => a.powerSeq);
    out.super2Seq = Boolean(a.powerSeq);
    await until(() => !a.powerSeq && d.state === 'knockdown');
    out.super2Dmg = d.maxHp - d.hp;

    // Golpe Supremo (Frente+Especial com 3 níveis)
    await wait(300); reset(); a.meter = 300;
    e.virtualHolds[0].add('right');
    e.pressAction(a, 'special');
    e.virtualHolds[0].clear();
    out.supremoMeter = a.meter;
    out.cine = Boolean(e.powerCine);
    await until(() => a.powerSeq);
    await until(() => !a.powerSeq && d.state === 'knockdown');
    out.supremoDmg = d.maxHp - d.hp;

    // Fúria: só com vida baixa, grátis, uma vez
    await wait(300); reset(); a.meter = 0; a.hp = a.maxHp * 0.2;
    out.furiaReady = e.furiaReady(a);
    e.pressAction(a, 'special');
    out.furiaUsed = a.furiaUsed;
    await until(() => !a.powerSeq && d.state === 'knockdown');
    out.furiaDmg = d.maxHp - d.hp;
    await wait(300); reset(); a.hp = a.maxHp * 0.2; a.furiaUsed = true; a.meter = 0;
    out.furiaAgain = e.furiaReady(a);

    // Modo Família: Defesa + Provocar com 1 nível
    await wait(200); reset(); a.meter = 100;
    e.virtualHolds[0].add('guard');
    e.pressAction(a, 'taunt');
    e.virtualHolds[0].clear();
    out.family = [a.meter, a.familyTimer > 0];

    // grátis: projétil (Trás+Forte), investida (Frente+Forte longe), contra-pulo
    await wait(700); reset(); a.meter = 0; d.x = 5;
    e.virtualHolds[0].add('left');
    e.pressAction(a, 'heavy');
    e.virtualHolds[0].clear();
    out.projectile = [a.activeMove?.label, a.projCooldown > 0, e.projectiles.length > 0];
    await wait(900); reset(); d.x = 3.5;
    e.virtualHolds[0].add('right');
    e.pressAction(a, 'heavy');
    e.virtualHolds[0].clear();
    out.rush = a.activeMove?.label;
    await wait(900); reset(); d.x = 1.2; d.y = 1.5; d.vy = 0;
    e.pressAction(a, 'heavy');
    out.antiAir = [a.activeMove?.label, a.hitInvuln > 0];

    // Turbinado (↓+Especial): armadura segura um golpe
    await wait(900); reset(); a.meter = 50; d.y = 0;
    e.virtualHolds[0].add('down');
    e.pressAction(a, 'special');
    e.virtualHolds[0].clear();
    out.armor = a.armorTimer > 0;
    return out;
  });
  expect(r.cap).toBe(300);
  expect(r.super2Meter).toBe(0);
  expect(r.super2Seq).toBe(true);
  expect(r.super2Dmg).toBeGreaterThan(180);
  expect(r.supremoMeter).toBe(0);
  expect(r.supremoDmg).toBeGreaterThan(r.super2Dmg);
  expect(r.furiaReady).toBe(true);
  expect(r.furiaUsed).toBe(true);
  expect(r.furiaDmg).toBeGreaterThan(180);
  expect(r.furiaAgain).toBe(false);
  expect(r.family).toEqual([0, true]);
  expect(r.projectile).toEqual(['Arremesso', true, true]);
  expect(r.rush).toBe('Investida');
  expect(r.antiAir).toEqual(['Contra-pulo', true]);
  expect(r.armor).toBe(true);
  // guarda os números para a tabela de equilíbrio
  testInfo.annotations.push({ type: 'dano', description: `super2=${r.super2Dmg} supremo=${r.supremoDmg} furia=${r.furiaDmg}` });
  console.log('DANO', JSON.stringify({ super2: r.super2Dmg, supremo: r.supremoDmg, furia: r.furiaDmg }));
});
