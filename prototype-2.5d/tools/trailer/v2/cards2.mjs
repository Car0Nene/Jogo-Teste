// Artes do trailer v2 nos dois formatos: node cards2.mjs h (1920x1080) | v (1080x1920)
import { chromium } from '/home/claude/fresh/prototype-2.5d/node_modules/playwright/index.mjs';
import fs from 'node:fs';

const MODE = process.argv[2] === 'v' ? 'v' : 'h';
const V = MODE === 'v';
const W = V ? 1080 : 1920;
const H = V ? 1920 : 1080;
const NM = '/home/claude/fresh/prototype-2.5d/node_modules/@fontsource';
const A = '/home/claude/fresh/prototype-2.5d/public/assets';
const OUT = `/home/claude/trailer2/cards-${MODE}`;
fs.mkdirSync(OUT, { recursive: true });

// tamanho relativo: 1 "u" = 1 px na versão horizontal; a vertical é um pouco menor nos títulos
const u = (px) => Math.round(px * (V ? 0.92 : 1));

const css = `
@font-face{font-family:BC;font-weight:800;font-style:italic;src:url(file://${NM}/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2)}
@font-face{font-family:BC;font-weight:900;font-style:italic;src:url(file://${NM}/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2)}
@font-face{font-family:BC;font-weight:800;font-style:normal;src:url(file://${NM}/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2)}
@font-face{font-family:PJ;font-weight:700;src:url(file://${NM}/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2)}
@font-face{font-family:PJ;font-weight:800;src:url(file://${NM}/plus-jakarta-sans/files/plus-jakarta-sans-latin-800-normal.woff2)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;background:transparent;overflow:hidden;font-family:PJ}
.logo{font-family:BC;font-weight:900;font-style:italic;text-transform:uppercase;letter-spacing:.01em;line-height:.9;
 background:linear-gradient(180deg,#fff4c2 0%,#ffe066 18%,#ffb21a 52%,#ff6a00 100%);-webkit-background-clip:text;color:transparent;
 filter:drop-shadow(0 5px 0 #3a1400) drop-shadow(0 12px 28px rgba(0,0,0,.65))}
.white{font-family:BC;font-weight:900;font-style:italic;text-transform:uppercase;color:#fff;line-height:.92;
 text-shadow:0 5px 0 rgba(0,0,0,.45),0 12px 32px rgba(0,0,0,.7)}
.stripe{height:${u(10)}px;background:linear-gradient(90deg,transparent,#ff3d5a 20%,#ffb21a 80%,transparent);transform:skewX(-20deg)}
.tag{font-family:BC;font-weight:800;letter-spacing:.3em;color:#ffd166;text-transform:uppercase}
.center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.shadow{text-shadow:0 3px 0 rgba(0,0,0,.55),0 8px 24px rgba(0,0,0,.7)}
.grain{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,transparent 45%,rgba(0,0,0,.75) 100%)}
`;
const page = (body, bg = 'transparent') =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${css} body{background:${bg}}</style></head><body>${body}</body></html>`;
const stageBg = (stage, bright = 0.32, blur = 12) =>
  `<div style="position:absolute;inset:-40px;background:url(file://${A}/stages/${stage}.webp) center/cover;filter:blur(${blur}px) brightness(${bright}) saturate(1.15)"></div>`;
const glow = (c = 'rgba(255,130,0,.38)') => `<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,${c},transparent 62%)"></div>`;

const cards = {};
const HEART = '<span style="color:#ff4d6d">♥</span>';

// ---------------------------------------------------------------- abertura: frases em sequência
const OPEN = [['UMA', 'FAMÍLIA.'], ['NOVE', 'LUTADORES.'], ['NENHUMA', 'TRÉGUA.']];
OPEN.forEach(([a, b], i) => {
  cards[`open-${i}`] = page(`<div class="center">
    <div class="white" style="font-size:${u(110)}px;opacity:.85">${a}</div>
    <div class="logo" style="font-size:${u(250)}px">${b}</div></div>`);
});

// ---------------------------------------------------------------- título
cards['title'] = page(`${stageBg('padaria', 0.3, 9)}${glow()}<div class="grain"></div>
  <div class="center">
    <div class="tag shadow" style="font-size:${u(38)}px;margin-bottom:${u(26)}px">A família vai sair na mão</div>
    <div class="stripe" style="width:${u(980)}px;margin-bottom:${u(16)}px"></div>
    <div class="logo" style="font-size:${u(V ? 250 : 270)}px">FAMÍLIA${V ? '<br>' : ' '}FIGHTER</div>
    <div class="stripe" style="width:${u(980)}px;margin-top:${u(20)}px"></div>
    <div class="tag shadow" style="font-size:${u(30)}px;margin-top:${u(26)}px;color:#fff;letter-spacing:.42em">2.5D · NATAL 2026</div>
  </div>`, '#000');

// ---------------------------------------------------------------- lutadores (retrato entra separado)
const FIGHTERS = [
  ['carlos', 'CARLOS', 'Rei do Combo & Pizza', '#f59e0b', 'padaria'],
  ['franciely', 'FRANCIELY', 'Força & Cuidado', '#3b82f6', 'praia'],
  ['pedro', 'PEDRO', 'O Monstrão da Resenha', '#22c55e', 'bar'],
  ['paula', 'PAULA', 'Dona da Espátula', '#d946ef', 'quintal'],
  ['juraci', 'JURACI', 'Mestra da Padaria', '#ec4899', 'padaria'],
  ['daniel', 'DANIEL', 'Agente Natal Praia', '#ef4444', 'praia'],
  ['tainara', 'TAINARA', 'Guardiã do Arroz', '#38bdf8', 'festa'],
  ['gabi', 'GABI', 'Estrela do Super L', '#f43f5e', 'festa'],
  ['davi', 'DAVI', 'Craque do Videogame', '#22c55e', 'quintal'],
];
FIGHTERS.forEach(([id, name, role, accent, stage], k) => {
  const right = k % 2 === 1; // texto do lado oposto ao retrato
  cards[`fighter-${id}-bg`] = page(`${stageBg(stage, 0.42, 14)}
    <div style="position:absolute;inset:0;background:radial-gradient(ellipse at ${V ? '50% 40%' : right ? '32% 50%' : '68% 50%'}, ${accent}66 0%, transparent 55%)"></div>
    <div style="position:absolute;inset:0;background:${V ? 'linear-gradient(180deg,transparent 45%,rgba(0,0,0,.85) 100%)' : `linear-gradient(${right ? 90 : 270}deg,rgba(0,0,0,.85) 0%,rgba(0,0,0,.2) 55%,transparent 100%)`}"></div>
    <div class="grain"></div>`, '#000');
  const num = String(k + 1).padStart(2, '0');
  const txt = `
    <div class="tag shadow" style="font-size:${u(30)}px;color:${accent};letter-spacing:.35em">LUTADOR ${num} / 09</div>
    <div style="width:${u(560)}px;height:${u(9)}px;background:${accent};transform:skewX(-20deg);margin:${u(16)}px 0 ${u(18)}px;box-shadow:0 0 28px ${accent}"></div>
    <div class="logo" style="font-size:${u(200)}px">${name}</div>
    <div class="tag shadow" style="font-size:${u(42)}px;margin-top:${u(14)}px;color:#fff;letter-spacing:.16em">${role}</div>`;
  cards[`fighter-${id}-text`] = V
    ? page(`<div style="position:absolute;left:0;right:0;bottom:${u(170)}px;display:flex;flex-direction:column;align-items:center;text-align:center">${txt}</div>`)
    : page(`<div style="position:absolute;top:0;bottom:0;${right ? 'right:120px;align-items:flex-end;text-align:right' : 'left:120px;align-items:flex-start;text-align:left'};display:flex;flex-direction:column;justify-content:center">${txt}</div>`);
});

// ---------------------------------------------------------------- telas de seção
const section = (lines, sub, stage) =>
  page(`${stageBg(stage, 0.26)}${glow()}<div class="grain"></div><div class="center">
    <div class="tag shadow" style="font-size:${u(40)}px;margin-bottom:${u(22)}px">${sub}</div>
    <div class="stripe" style="width:${u(900)}px;margin-bottom:${u(16)}px"></div>
    ${lines.map((t) => `<div class="logo" style="font-size:${u(V ? 190 : 210)}px">${t}</div>`).join('')}
    <div class="stripe" style="width:${u(900)}px;margin-top:${u(20)}px"></div></div>`, '#000');
cards['sec-briga'] = section(V ? ['BRIGA DE', 'FAMÍLIA'] : ['BRIGA DE FAMÍLIA'], 'Round 1', 'quintal');
cards['sec-golpes'] = section(V ? ['GOLPES', 'ESPECIAIS'] : ['GOLPES ESPECIAIS'], 'Round 2', 'bar');
cards['sec-agarra'] = section(V ? ['AGARRA', 'E JOGA'] : ['AGARRA E JOGA'], 'Final round', 'festa');
cards['sec-arenas'] = section(V ? ['5 ARENAS'] : ['5 ARENAS'], 'Do quintal à praia', 'praia');

// ---------------------------------------------------------------- legendas sobre o jogo
// horizontal: faixa inclinada no canto inferior esquerdo + selo no canto superior direito
// vertical: jogo no meio (1080x608), faixas em cima e embaixo
const GAME_Y = 420; // topo do jogo na vertical
const GAME_H = 608;
const lower = (label, caption, top = false) =>
  V
    ? page(`
  <div style="position:absolute;top:0;left:0;right:0;height:${GAME_Y}px;background:linear-gradient(180deg,#0b0604,#160b05)"></div>
  <div style="position:absolute;top:${GAME_Y + GAME_H}px;left:0;right:0;bottom:0;background:linear-gradient(180deg,#160b05,#0b0604)"></div>
  <div style="position:absolute;top:${GAME_Y - 7}px;left:0;right:0;height:7px;background:linear-gradient(90deg,transparent,#ff6a00,#ffb21a,#ff6a00,transparent)"></div>
  <div style="position:absolute;top:${GAME_Y + GAME_H}px;left:0;right:0;height:7px;background:linear-gradient(90deg,transparent,#ff6a00,#ffb21a,#ff6a00,transparent)"></div>
  <div class="center" style="bottom:${H - GAME_Y}px"><div class="logo" style="font-size:92px">${label}</div></div>
  <div class="center" style="top:${GAME_Y + GAME_H}px;gap:60px">
    ${caption ? `<div class="tag shadow" style="font-size:54px;letter-spacing:.12em;color:#fff">${caption}</div>` : ''}
    <div class="logo" style="font-size:58px;opacity:.9">FAMÍLIA FIGHTER</div></div>`)
    : page(`
  ${top ? '' : '<div style="position:absolute;left:0;right:0;bottom:0;height:300px;background:linear-gradient(180deg,transparent,rgba(0,0,0,.6))"></div>'}
  <div style="position:absolute;${top ? 'left:0;right:0;top:150px;align-items:center' : 'left:70px;bottom:78px;align-items:flex-start'};display:flex;flex-direction:column">
    <div style="transform:skewX(-14deg);background:linear-gradient(90deg,#ffb21a,#ff6a00);padding:6px 28px;box-shadow:0 6px 0 #3a1400">
      <div style="transform:skewX(14deg);font-family:BC;font-weight:900;font-style:italic;font-size:40px;color:#1a0b00;letter-spacing:.06em;line-height:1">${label}</div></div>
    ${caption ? `<div class="white" style="font-size:72px;margin-top:14px;margin-left:10px">${caption}</div>` : ''}
  </div>
  ${top ? '' : '<div class="logo" style="position:absolute;right:56px;bottom:70px;font-size:54px;opacity:.85">FAMÍLIA FIGHTER</div>'}`);

const BRIGA = { c1: `CARLOS ${HEART} FRANCIELY`, c2: `PAULA ${HEART} PEDRO`, sogra: 'SOGRA × NORA' };
for (const [k, v] of Object.entries(BRIGA)) cards[`low-briga-${k}`] = lower('BRIGA DE FAMÍLIA', v, true);
const GOLPES = {
  carlos: 'CARLOS · COMBO DO CHUTE', juraci: 'JURACI · SUPER BOLO DE CENOURA', paula: 'PAULA · SUPER ALMOÇO',
  gabi: 'GABI · SUPER L', tainara: 'TAINARA · PODER DO ARROZ', daniel: 'DANIEL · MODO NATAL PRAIA',
  davi: 'DAVI · PAIXÃO ALVIVERDE', franciely: 'FRANCIELY · IRRITADA + FOME', pedro: 'PEDRO · MONSTRÃO',
};
for (const [k, v] of Object.entries(GOLPES)) cards[`low-golpe-${k}`] = lower('GOLPE ESPECIAL', v);
cards['low-throw'] = lower('AGARRÃO', 'ARREMESSO!');
cards['low-backthrow'] = lower('AGARRÃO + TRÁS', 'POR CIMA!');
cards['low-ko'] = lower('NOCAUTE', 'K.O.!');
const ARENAS = { padaria: 'PADARIA DA JUJU', quintal: 'QUINTAL DA FAMÍLIA', festa: 'FESTA JUNINA', bar: 'BAR DA SIMONE', praia: 'PRAIA · CALÇADÃO' };
for (const [k, v] of Object.entries(ARENAS)) cards[`low-arena-${k}`] = lower('ARENA', v);
cards['low-empty'] = lower('FAMÍLIA FIGHTER', '');

// ---------------------------------------------------------------- recursos e modos
const chip = (t, big = 64) => `<div style="transform:skewX(-12deg);background:linear-gradient(90deg,#ffb21a,#ff6a00);padding:${u(12)}px ${u(46)}px;box-shadow:0 8px 0 #3a1400,0 18px 36px rgba(0,0,0,.6)">
  <div style="transform:skewX(12deg);font-family:BC;font-weight:900;font-style:italic;font-size:${u(big)}px;color:#1a0b00;line-height:1;white-space:nowrap">${t}</div></div>`;
const feat = (t, s) => `<div style="display:flex;flex-direction:column;align-items:center;gap:${u(8)}px;width:${V ? 440 : 400}px">
  <div class="white" style="font-size:${u(62)}px">${t}</div><div class="shadow" style="font-family:PJ;font-weight:700;font-size:${u(26)}px;color:#ffd166">${s}</div></div>`;
cards['modes'] = page(`${stageBg('bar', 0.3)}${glow()}<div class="grain"></div>
  <div class="center" style="gap:${u(V ? 70 : 56)}px">
    <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:${u(28)}px ${u(34)}px;max-width:${V ? 980 : 1860}px">
      ${['ARCADE', 'HISTÓRIA', 'VERSUS', 'ONLINE', 'TREINO', 'DESAFIOS'].map((m) => chip(m, V ? 64 : 50)).join('')}
    </div>
    <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:${u(36)}px ${u(20)}px;max-width:${V ? 980 : 1700}px">
      ${feat('CONTROLE', 'Xbox, PlayStation e genéricos')}${feat('2 JOGADORES', 'No mesmo PC ou online')}${feat('CELULAR E PC', 'Direto no navegador')}
    </div></div>`, '#000');

// ---------------------------------------------------------------- final
cards['end'] = page(`${stageBg('festa', 0.3, 10)}${glow()}<div class="grain"></div>
  <div class="center">
    <div class="stripe" style="width:${u(980)}px;margin-bottom:${u(16)}px"></div>
    <div class="logo" style="font-size:${u(V ? 250 : 270)}px">FAMÍLIA${V ? '<br>' : ' '}FIGHTER</div>
    <div class="stripe" style="width:${u(980)}px;margin-top:${u(20)}px;margin-bottom:${u(54)}px"></div>
    <div class="white" style="font-size:${u(78)}px;letter-spacing:.08em">JÁ DISPONÍVEL</div>
    <div class="shadow" style="font-family:PJ;font-weight:800;font-size:${u(44)}px;color:#ffd166;margin-top:${u(26)}px">car0nene.github.io/Jogo-Teste</div>
    <div class="shadow" style="font-family:PJ;font-weight:700;font-size:${u(30)}px;color:#ddd;margin-top:${u(20)}px">Celular · PC · Controle · Online</div>
  </div>`, '#000');

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
for (const [name, html] of Object.entries(cards)) {
  const f = `${OUT}/${name}.html`;
  fs.writeFileSync(f, html);
  await p.goto(`file://${f}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(120);
  await p.screenshot({ path: `${OUT}/${name}.png`, omitBackground: true });
}
await b.close();
console.log('ok', MODE, Object.keys(cards).length);
