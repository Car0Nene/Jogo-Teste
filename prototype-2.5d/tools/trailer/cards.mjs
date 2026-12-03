// Gera as artes do trailer (1080x1920) a partir de HTML com as fontes do jogo.
import { chromium } from '/home/claude/fresh/prototype-2.5d/node_modules/playwright/index.mjs';
import fs from 'node:fs';

const NM = '/home/claude/fresh/prototype-2.5d/node_modules/@fontsource';
const A = '/home/claude/fresh/prototype-2.5d/public/assets';
const OUT = '/home/claude/trailer/cards';
fs.mkdirSync(OUT, { recursive: true });

const css = `
@font-face{font-family:BC;font-weight:800;font-style:italic;src:url(file://${NM}/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2)}
@font-face{font-family:BC;font-weight:900;font-style:italic;src:url(file://${NM}/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2)}
@font-face{font-family:BC;font-weight:800;font-style:normal;src:url(file://${NM}/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2)}
@font-face{font-family:PJ;font-weight:700;src:url(file://${NM}/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2)}
@font-face{font-family:PJ;font-weight:800;src:url(file://${NM}/plus-jakarta-sans/files/plus-jakarta-sans-latin-800-normal.woff2)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;background:transparent;overflow:hidden;font-family:PJ}
.logo{font-family:BC;font-weight:900;font-style:italic;text-transform:uppercase;letter-spacing:.01em;line-height:.9;
 background:linear-gradient(180deg,#ffe066 0%,#ffb21a 45%,#ff6a00 100%);-webkit-background-clip:text;color:transparent;
 filter:drop-shadow(0 6px 0 #3a1400) drop-shadow(0 14px 30px rgba(0,0,0,.6))}
.stripe{height:14px;background:linear-gradient(90deg,transparent,#ff3d5a 20%,#ffb21a 80%,transparent);transform:skewX(-20deg)}
.tag{font-family:BC;font-weight:800;letter-spacing:.32em;color:#ffd166;text-transform:uppercase}
.band{position:absolute;left:0;right:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.shadow{text-shadow:0 4px 0 rgba(0,0,0,.55),0 10px 30px rgba(0,0,0,.6)}
`;

const page = (body, bg = 'transparent') => `<!doctype html><html><head><meta charset="utf-8"><style>${css} body{background:${bg}}</style></head><body>${body}</body></html>`;

const FIGHTERS = [
  ['carlos', 'CARLOS', 'Rei do Combo & Pizza', '#f59e0b', 'Tô firme, tô forte.'],
  ['franciely', 'FRANCIELY', 'Força & Cuidado', '#3b82f6', 'Cuidar também é lutar. Bora.'],
  ['pedro', 'PEDRO', 'O Monstrão da Resenha', '#22c55e', 'O monstrão chegou pra resenha.'],
  ['paula', 'PAULA', 'Dona da Espátula', '#d946ef', 'Aqui em casa quem manda sou eu.'],
  ['juraci', 'JURACI', 'Mestra da Padaria', '#ec4899', 'Juraci, pronta pra briga.'],
  ['daniel', 'DANIEL', 'Agente Natal Praia', '#ec4899', 'Partiu praia? Bora.'],
  ['tainara', 'TAINARA', 'Guardiã do Arroz', '#38bdf8', 'Com arroz eu fico invencível.'],
  ['gabi', 'GABI', 'Estrela do Super L', '#ef4444', 'A estrela chegou. Bora brilhar.'],
  ['davi', 'DAVI', 'Craque do Videogame', '#22c55e', 'Eu, escolhe eu, vamo jogar.'],
];
const STAGE_OF = { carlos: 'padaria', franciely: 'praia', pedro: 'bar', paula: 'quintal', juraci: 'padaria', daniel: 'praia', tainara: 'festa', gabi: 'festa', davi: 'quintal' };

const cards = {};

// Cartão de lutador: só a camada de frente (o retrato entra separado para animar)
for (const [id, name, role, accent, quote] of FIGHTERS) {
  cards[`fighter-${id}-text`] = page(`
  <div class="band" style="bottom:250px;height:420px">
    <div style="width:820px;height:10px;background:${accent};transform:skewX(-20deg);margin-bottom:26px;box-shadow:0 0 30px ${accent}"></div>
    <div class="logo" style="font-size:190px">${name}</div>
    <div class="tag shadow" style="font-size:44px;margin-top:18px;color:#fff">${role}</div>
    <div class="shadow" style="font-family:PJ;font-weight:700;font-size:42px;color:#ffe9b0;margin-top:26px">“${quote}”</div>
  </div>`);
  cards[`fighter-${id}-bg`] = page(`
  <div style="position:absolute;inset:0;background:url(file://${A}/stages/${STAGE_OF[id]}.webp) center/cover;filter:blur(14px) brightness(.45) saturate(1.2);transform:scale(1.1)"></div>
  <div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 42%, ${accent}55 0%, transparent 55%),linear-gradient(180deg,rgba(0,0,0,.2) 0%,rgba(0,0,0,.0) 40%,rgba(0,0,0,.85) 100%)"></div>`, '#000');
}

cards['title'] = page(`
  <div style="position:absolute;inset:0;background:url(file://${A}/stages/padaria.webp) center/cover;filter:blur(10px) brightness(.35)"></div>
  <div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(255,140,0,.35),transparent 60%)"></div>
  <div class="band" style="top:0;bottom:0">
    <div class="tag shadow" style="font-size:40px;margin-bottom:30px">A família vai sair na mão</div>
    <div class="stripe" style="width:860px;margin-bottom:14px"></div>
    <div class="logo" style="font-size:250px">FAMÍLIA</div>
    <div class="logo" style="font-size:250px">FIGHTER</div>
    <div class="stripe" style="width:860px;margin-top:18px"></div>
  </div>`, '#000');

const band = (top, bottom, topSize = 96) => page(`
  <div class="band" style="top:0;height:260px;background:linear-gradient(180deg,#0b0604 0%,#140a05 80%,rgba(20,10,5,0))">
     ${top ? `<div class="logo" style="font-size:${topSize}px">${top}</div>` : ''}</div>
  <div style="position:absolute;top:252px;left:0;right:0;height:8px;background:linear-gradient(90deg,transparent,#ff6a00,#ffb21a,#ff6a00,transparent)"></div>
  <div style="position:absolute;top:1432px;left:0;right:0;height:8px;background:linear-gradient(90deg,transparent,#ff6a00,#ffb21a,#ff6a00,transparent)"></div>
  <div class="band" style="top:1440px;height:480px;background:linear-gradient(180deg,#140a05,#0b0604)">
     ${bottom ? `<div class="tag shadow" style="font-size:58px;letter-spacing:.14em;color:#fff">${bottom}</div>` : ''}
     <div class="logo" style="font-size:64px;margin-top:${bottom ? 70 : 0}px;opacity:.9">FAMÍLIA FIGHTER</div></div>`);

const H = '<span style="color:#ff4d6d">♥</span>';
const BRIGA = { c1: 'CARLOS ' + H + ' FRANCIELY', c2: 'PAULA ' + H + ' PEDRO', c3: 'TAINARA ' + H + ' DANIEL', sogra: 'SOGRA × NORA' };
for (const [k, v] of Object.entries(BRIGA)) cards['band-briga-' + k] = band('BRIGA DE FAMÍLIA', v);
const GOLPES = { carlos: 'CARLOS · COMBO DO CHUTE', juraci: 'JURACI · SUPER BOLO DE CENOURA', paula: 'PAULA · SUPER ALMOÇO', gabi: 'GABI · SUPER L', tainara: 'TAINARA · PODER DO ARROZ', daniel: 'DANIEL · MODO NATAL PRAIA', davi: 'DAVI · PAIXÃO ALVIVERDE', franciely: 'FRANCIELY · IRRITADA + FOME', pedro: 'PEDRO · MONSTRÃO', ko: 'K.O.!' };
for (const [k, v] of Object.entries(GOLPES)) cards['band-golpe-' + k] = band('GOLPES ESPECIAIS', v);

const sectionCard = (title, sub, stage) => page(`
  <div style="position:absolute;inset:0;background:url(file://${A}/stages/${stage}.webp) center/cover;filter:blur(12px) brightness(.3)"></div>
  <div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,rgba(255,120,0,.35),transparent 60%)"></div>
  <div class="band" style="top:0;bottom:0">
    <div class="tag shadow" style="font-size:48px;margin-bottom:24px">${sub}</div>
    <div class="stripe" style="width:900px;margin-bottom:18px"></div>
    ${title.map((t) => `<div class="logo" style="font-size:200px">${t}</div>`).join('')}
    <div class="stripe" style="width:900px;margin-top:22px"></div>
  </div>`, '#000');
cards['sec-briga'] = sectionCard(['BRIGA DE', 'FAMÍLIA'], 'Round 1', 'quintal');
cards['sec-golpes'] = sectionCard(['GOLPES', 'ESPECIAIS'], 'Final round', 'bar');

cards['modes'] = page(`
  <div style="position:absolute;inset:0;background:url(file://${A}/stages/bar.webp) center/cover;filter:blur(12px) brightness(.35)"></div>
  <div class="band" style="top:0;bottom:0;gap:34px">
    ${['ARCADE', 'MODO HISTÓRIA', 'ONLINE', 'TREINO', 'DESAFIOS'].map((m, i) => `
      <div style="transform:skewX(-12deg);background:linear-gradient(90deg,#ffb21a,#ff6a00);padding:18px 70px;box-shadow:0 10px 0 #3a1400,0 20px 40px rgba(0,0,0,.6)">
        <div style="transform:skewX(12deg);font-family:BC;font-weight:900;font-style:italic;font-size:110px;color:#1a0b00;line-height:1">${m}</div></div>`).join('')}
  </div>`, '#000');

cards['end'] = page(`
  <div style="position:absolute;inset:0;background:url(file://${A}/stages/festa.webp) center/cover;filter:blur(10px) brightness(.32)"></div>
  <div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,rgba(255,140,0,.35),transparent 60%)"></div>
  <div class="band" style="top:0;bottom:0">
    <div class="stripe" style="width:860px;margin-bottom:14px"></div>
    <div class="logo" style="font-size:250px">FAMÍLIA</div>
    <div class="logo" style="font-size:250px">FIGHTER</div>
    <div class="stripe" style="width:860px;margin-top:18px;margin-bottom:70px"></div>
    <div class="tag shadow" style="font-size:52px;color:#fff;letter-spacing:.2em">JÁ DISPONÍVEL</div>
    <div class="shadow" style="font-family:PJ;font-weight:800;font-size:40px;color:#ffd166;margin-top:30px">car0nene.github.io/Jogo-Teste</div>
    <div class="shadow" style="font-family:PJ;font-weight:700;font-size:34px;color:#ddd;margin-top:24px">Celular · PC · Controle · Online</div>
  </div>`, '#000');

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [name, html] of Object.entries(cards)) {
  const f = `${OUT}/${name}.html`;
  fs.writeFileSync(f, html);
  await p.goto(`file://${f}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
  await p.screenshot({ path: `${OUT}/${name}.png`, omitBackground: true });
}
await b.close();
console.log('ok', Object.keys(cards).length);
