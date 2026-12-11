// Grava uma cena do jogo quadro a quadro (30 qps), com a simulação avançando 2 passos de 1/60 s por quadro.
// Uso: node capture.mjs <cena.json>
// cena: { name, p1, p2, stage, frames, skipIntro, ai: [bool,bool], difficulty, actions: [{at, js}] }
import { chromium } from '/home/claude/fresh/prototype-2.5d/node_modules/playwright/index.mjs';
import fs from 'node:fs';

const scene = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = `/home/claude/trailer5/cap/${scene.name}`;
const SOUND_ONLY = !!process.env.SOUND_ONLY;
if (!SOUND_ONLY) fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const b = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist'],
});
const p = await b.newPage({ viewport: scene.viewport ?? { width: 1280, height: 720 }, deviceScaleFactor: scene.dsf ?? 1.5 });
p.on('pageerror', (e) => console.log('ERR', e.message));
// GPU "de verdade" para o motor usar a qualidade completa (sombras, antialias, atlas HD)
await p.addInitScript(() => {
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    const orig = C.prototype.getParameter;
    C.prototype.getParameter = function (k) {
      if (k === 0x9246) return 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)';
      if (k === 0x9245) return 'Google Inc. (NVIDIA)';
      return orig.call(this, k);
    };
  }
  Object.defineProperty(navigator, 'deviceMemory', { get: () => 16 });
  // tela 'grande' para o motor usar os atlas completos dos lutadores
  Object.defineProperty(window.screen, 'height', { get: () => 1080 });
  Object.defineProperty(window.screen, 'width', { get: () => 1920 });
  window.__frame = 0;
});
await p.goto('http://127.0.0.1:4173/?local=1');
await p.waitForFunction(() => window.__ffEngine && window.__ffDevFight, null, { timeout: 90000 });
await p.addStyleTag({
  content: '.ff-nohud body *{visibility:hidden!important} .ff-nohud canvas{visibility:visible!important}',
});
await p.addStyleTag({
  content: scene.keepUi ? '*{cursor:none!important}' : `.ff-desktop-bar,.ff-touch-controls,.ff-touch-zone,button{display:none!important} *{cursor:none!important}`,
});

await p.evaluate(async (sc) => {
  const e = window.__ffEngine;
  const audio = await import('/src/engine/audio.ts');
  const se = audio.soundEngine;
  window.__sounds = [];
  const log = (kind, a) => window.__sounds.push({ f: window.__frame, kind, a });
  const pv = se.playVoiceFile.bind(se);
  se.playVoiceFile = (url, vol, ...rest) => { log('voice', [url, vol]); return pv(url, vol, ...rest); };
  const ps = se.playSample.bind(se);
  se.playSample = (s, vol) => { log('sample', [s, vol]); return ps(s, vol); };
  for (const m of ['playSpecial', 'playKO', 'playFightBell', 'playRoundBell', 'playVictory', 'playSwing', 'playJump', 'playTransform', 'playCountdown', 'startMusic']) {
    const o = se[m].bind(se);
    se[m] = (...a) => { log(m, a); return o(...a); };
  }
  window.__ffDevFight(sc.p1, sc.p2, sc.stage, 'cpu');
  e.difficulty = sc.difficulty ?? 'hard';
  // trava o laço próprio do motor: daqui em diante só avança quando a gravação manda
  e.__realStep = e.step.bind(e);
  e.step = () => {};
  e.setRenderSuspended(true);
  e.governResolution = () => {};
}, scene);
// tempo para texturas/atlas carregarem e a interface montar
await p.waitForTimeout(scene.warmupMs ?? 9000);

await p.evaluate(async (sc) => {
  const e = window.__ffEngine;
  if (sc.skipIntro) e.skipIntro();
  if (sc.intro) {
    const audio = await import('/src/engine/audio.ts');
    e.snd.stopAllVoices();
    e.introQueue = sc.intro.map((l) => ({ speaker: l.who === sc.p1 ? 'p1' : 'p2', text: audio.clipText(l.who, l.key) ?? '', clip: l }));
    e.introIndex = 0;
    e.introLineTimer = sc.intro[0].dur + 0.4;
    e.matchPhase = 'intro';
    e.phaseTimer = 0;
    e.playIntroVoice(e.introQueue[0].speaker);
    e.emitHud();
  }
  if (sc.meters) e.fighters.forEach((f, i) => { if (sc.meters[i] != null) f.meter = sc.meters[i]; });
  if (sc.hp) e.fighters.forEach((f, i) => { if (sc.hp[i] != null) f.hp = sc.hp[i]; });
  const { FighterAI } = await import('/src/engine/ai/FighterAI.ts');
  window.__p1ai = sc.ai?.[0] ? new FighterAI(sc.p1, sc.difficulty ?? 'hard') : null;
}, scene);

const actions = scene.actions ?? [];
const t0 = Date.now();
for (let f = 0; f < scene.frames; f++) {
  for (const a of actions.filter((x) => x.at === f)) await p.evaluate(a.js);
  await p.evaluate(([f, sc]) => {
    window.__frame = f;
    const e = window.__ffEngine;
    // velocidade: 1 = normal (2 passos de 1/60 por quadro de 30 qps); 0.25 = câmera lenta 4x
    let speed = 1;
    for (const r of sc.speed ?? []) if (f >= r.from && f < r.to) speed = r.speed;
    if (sc.slowOnKo && (e.matchPhase === 'ko' || e.matchPhase === 'matchOver')) speed = sc.slowOnKo;
    if (window.__speedOverride) speed = window.__speedOverride;
    const nSteps = speed >= 1 ? 2 : 1;
    const stepDt = speed >= 1 ? 1 / 60 : speed / 30;
    const hud = !(sc.noHud === true || (sc.noHudFrom != null && f >= sc.noHudFrom));
    document.documentElement.classList.toggle('ff-nohud', !hud);
    for (let i = 0; i < nSteps; i++) {
      const ai = window.__p1ai;
      if (ai && e.matchPhase === 'fighting') {
        const [a, d] = e.fighters;
        const world = { me: e.aiView(a), opp: e.aiView(d), arenaHalfW: 7.4, incomingProjectile: null };
        ai.update(1 / 60, world, { setHolds: (h) => e.setCpuHolds(0, h), press: (x) => e.pressAction(a, x) });
      }
      e.__realStep(stepDt);
    }
    // trailer: o aviso "LUTE!" sai rápido (no jogo ele espera o congelamento de golpe acabar)
    if (e.bannerText === 'LUTE!' && e.matchPhase === 'fighting' && e.phaseTimer < 0.45) { e.bannerText = ''; e.phaseTimer = 0; e.emitHud(); }
    if (sc.noPop) for (const t of e.popTexts) t.sprite.visible = false;
    // câmera de cinema: quadros-chave relativos a um lutador (ou ao meio dos dois)
    const kfs = sc.cam ?? [];
    if (kfs.length && f >= kfs[0].at && f <= (sc.camUntil ?? kfs[kfs.length - 1].at)) {
      let a = kfs[0], b = kfs[0];
      for (let k = 0; k < kfs.length; k++) { if (kfs[k].at <= f) { a = kfs[k]; b = kfs[Math.min(k + 1, kfs.length - 1)]; } }
      const span = Math.max(1, b.at - a.at);
      let t = b === a ? 0 : Math.min(1, (f - a.at) / span);
      t = t * t * (3 - 2 * t);
      const [f1, f2] = e.fighters;
      const pt = (kf) => {
        const fo = kf.focus ?? 'mid';
        const fx = Array.isArray(fo) ? fo : fo === 'p1' ? [f1.x, f1.y] : fo === 'p2' ? [f2.x, f2.y] : [(f1.x + f2.x) / 2, (f1.y + f2.y) / 2];
        const o = kf.off ?? [0, 1.5, 6];
        const l = kf.look ?? [0, 1.2, 0];
        return { pos: [fx[0] + o[0], fx[1] + o[1], o[2]], look: [fx[0] + l[0], fx[1] + l[1], l[2] ?? 0], fov: kf.fov ?? 35, roll: kf.roll ?? 0 };
      };
      const A = pt(a), B = pt(b);
      const mix = (x, y) => x + (y - x) * t;
      e.camera.position.set(mix(A.pos[0], B.pos[0]), mix(A.pos[1], B.pos[1]), mix(A.pos[2], B.pos[2]));
      e.camera.lookAt(mix(A.look[0], B.look[0]), mix(A.look[1], B.look[1]), mix(A.look[2], B.look[2]));
      e.camera.rotateZ(mix(A.roll, B.roll));
      e.camera.fov = mix(A.fov, B.fov);
      e.camera.updateProjectionMatrix();
      e.currentStage?.setParallax?.(e.camera.position.x);
      e.__camOverridden = true;
    } else if (e.__camOverridden) {
      e.__camOverridden = false;
      e.handleResize();
    }
    e.renderer.render(e.scene, e.camera);
  }, [f, scene]);
  // deixa o React desenhar o HUD deste quadro
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
  if (!SOUND_ONLY) await p.screenshot({ path: `${out}/${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
  if (scene.debug && f % 5 === 0) console.log(f, await p.evaluate(scene.debug));
  if (f % 30 === 0) console.log(scene.name, f, `${((Date.now() - t0) / 1000).toFixed(0)}s`, await p.evaluate(() => window.__ffEngine.matchPhase));
}
const sounds = await p.evaluate(() => window.__sounds);
fs.writeFileSync(`${out}/sounds.json`, JSON.stringify(sounds, null, 1));
const stats = await p.evaluate(async () => {
  const cb = await import('/src/engine/characterBuilder.ts');
  return { atlas: cb.getAtlasProfile(), stats: window.__ffEngine.renderStats() };
});
console.log('done', scene.name, JSON.stringify(stats));
await b.close();
