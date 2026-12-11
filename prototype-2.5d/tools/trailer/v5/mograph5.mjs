// Títulos animados do trailer v3: cada clipe vira uma sequência de PNG transparente (30 qps).
// Uso: node mograph.mjs h|v [clipe...]
import { chromium } from '/home/claude/fresh/prototype-2.5d/node_modules/playwright/index.mjs';
import fs from 'node:fs';

const MODE = process.argv[2] === 'v' ? 'v' : 'h';
const ONLY = process.argv.slice(3);
const V = MODE === 'v';
const W = V ? 1080 : 1920;
const H = V ? 1920 : 1080;
const FPS = 30;
const NM = '/home/claude/fresh/prototype-2.5d/node_modules/@fontsource';
const OUT = `/home/claude/trailer5/mg-${MODE}`;
const k = V ? 0.78 : 1; // escala dos textos na vertical

const font = (fam, w, it) =>
  `@font-face{font-family:${fam};font-weight:${w};font-style:${it ? 'italic' : 'normal'};src:url(file://${NM}/${fam === 'BC' ? 'barlow-condensed/files/barlow-condensed' : 'plus-jakarta-sans/files/plus-jakarta-sans'}-latin-${w}-${it ? 'italic' : 'normal'}.woff2)}`;
const CSS = `
${font('BC', 200, false)}${font('BC', 300, false)}${font('BC', 600, false)}${font('BC', 800, true)}${font('BC', 900, true)}${font('BC', 800, false)}
${font('PJ', 700, false)}${font('PJ', 800, false)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;background:transparent;overflow:hidden}
.abs{position:absolute}
.c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.story{font-family:BC;font-weight:600;color:#fff6e6;text-transform:uppercase;letter-spacing:.32em;text-shadow:0 0 24px rgba(0,0,0,.95),0 0 60px rgba(0,0,0,.8)}
.story-sub{font-family:BC;font-weight:300;color:#ffe2b0;text-shadow:0 0 18px #000;letter-spacing:.45em;text-transform:uppercase}
.logo{font-family:BC;font-weight:900;font-style:italic;text-transform:uppercase;line-height:.88;letter-spacing:.005em;
 background:linear-gradient(180deg,#fff7d6 0%,#ffe27a 20%,#ffb21a 52%,#ff5a00 100%);-webkit-background-clip:text;color:transparent;
 filter:drop-shadow(0 6px 0 #3a1400) drop-shadow(0 16px 36px rgba(0,0,0,.75))}
.slam{font-family:BC;font-weight:900;font-style:italic;text-transform:uppercase;color:#fff;line-height:.9;
 text-shadow:0 6px 0 rgba(0,0,0,.5),0 18px 40px rgba(0,0,0,.7)}
.tag{font-family:BC;font-weight:800;letter-spacing:.32em;text-transform:uppercase;color:#ffd166}
.letter{display:inline-block}
`;

// ---------------------------------------------------------------- animações (Web Animations API, tempo controlado)
// cada clipe: { dur (s), html, anim: [[seletor, keyframes, {delay, duration, easing}]] }
const clips = {};
const EASE_OUT = 'cubic-bezier(.16,1,.3,1)';
const EASE_IN = 'cubic-bezier(.7,0,.84,0)';
const SNAP = 'cubic-bezier(.2,1.4,.4,1)';

function story(name, main, sub, dur = 3.4, big = false) {
  const fs1 = Math.round((big ? 96 : 80) * k);
  clips[name] = {
    dur,
    html: `<div class="c"><div id="m" class="story" style="font-size:${fs1}px">${main}</div>${sub ? `<div id="s" class="story-sub" style="font-size:${Math.round(38 * k)}px;margin-top:${Math.round(22 * k)}px">${sub}</div>` : ''}</div>`,
    anim: [
      ['#m', [{ opacity: 0, filter: 'blur(14px)', letterSpacing: '.18em' }, { opacity: 1, filter: 'blur(0px)', letterSpacing: '.32em' }], { delay: 0.05, duration: 1.1, easing: EASE_OUT }],
      ['#m', [{ letterSpacing: '.32em' }, { letterSpacing: '.36em' }], { delay: 1.15, duration: dur - 1.15, easing: 'linear' }],
      ['#s', [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }], { delay: 0.6, duration: 0.9, easing: EASE_OUT }],
      ['.c', [{ opacity: 1 }, { opacity: 0 }], { delay: dur - 0.55, duration: 0.5, easing: 'ease-in' }],
    ],
  };
}
story('st1', 'TODO FIM DE ANO', 'a família se reúne', 3.6);
story('st2', 'TEM BOLO.', '', 2.6);
story('st3', 'TEM RESENHA.', '', 2.6);
story('st4', 'TEM ALMOÇO DE DOMINGO.', '', 2.8);
story('st5', 'E SEMPRE TEM ALGUÉM...', '', 2.8);
// última frase: entra seca e grande
clips['st6'] = {
  dur: 2.2,
  html: `<div class="c"><div id="m" class="slam" style="font-size:${Math.round(120 * k)}px;letter-spacing:.04em">...QUE COMEÇA<br>A BRIGA.</div></div>`,
  anim: [
    ['#m', [{ opacity: 0, transform: 'scale(1.6)', filter: 'blur(18px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' }], { delay: 0, duration: 0.28, easing: EASE_OUT }],
    ['#m', [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }], { delay: 0.28, duration: 1.9, easing: 'linear' }],
  ],
};

// ---------------------------------------------------------------- logo
const LOGO_WORDS = V ? ['FAMÍLIA', 'FIGHTER'] : ['FAMÍLIA FIGHTER'];
function letters(text, cls = 'letter') {
  return [...text].map((ch, i) => `<span class="${cls} l${i}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
}
clips['logo'] = {
  dur: 5.0,
  html: `<div class="c">
    <div id="tg" class="tag" style="font-size:${Math.round(34 * k)}px;margin-bottom:${Math.round(26 * k)}px">A treta continua</div>
    <div id="bar1" style="width:${Math.round(1050 * k)}px;height:${Math.round(10 * k)}px;background:linear-gradient(90deg,transparent,#ff3d5a 20%,#ffb21a 80%,transparent);transform:skewX(-20deg)"></div>
    <div id="lg" class="logo" style="font-size:${Math.round((V ? 230 : 290) * k)}px;position:relative">${LOGO_WORDS.map((w, j) => `<div class="w${j}">${letters(w)}</div>`).join('')}
      <div id="shine" class="abs logo" style="inset:0;filter:none;background:linear-gradient(105deg,transparent 42%,rgba(255,255,255,.95) 50%,transparent 58%);background-size:300% 100%;background-position:100% 0;-webkit-background-clip:text;color:transparent">${LOGO_WORDS.map((w) => `<div>${w}</div>`).join('')}</div></div>
    <div id="bar2" style="width:${Math.round(1050 * k)}px;height:${Math.round(10 * k)}px;margin-top:${Math.round(20 * k)}px;background:linear-gradient(90deg,transparent,#ff3d5a 20%,#ffb21a 80%,transparent);transform:skewX(-20deg)"></div>
  </div>`,
  anim: [
    ['#lg', [{ transform: 'scale(2.4)', opacity: 0, filter: 'blur(24px)' }, { transform: 'scale(1)', opacity: 1, filter: 'blur(0)' }], { delay: 0, duration: 0.32, easing: EASE_OUT }],
    ['#lg', [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }], { delay: 0.32, duration: 4.6, easing: 'linear' }],
    ['#bar1', [{ transform: 'skewX(-20deg) scaleX(0)' }, { transform: 'skewX(-20deg) scaleX(1)' }], { delay: 0.18, duration: 0.5, easing: EASE_OUT }],
    ['#bar2', [{ transform: 'skewX(-20deg) scaleX(0)' }, { transform: 'skewX(-20deg) scaleX(1)' }], { delay: 0.24, duration: 0.5, easing: EASE_OUT }],
    ['#tg', [{ opacity: 0, letterSpacing: '.1em' }, { opacity: 1, letterSpacing: '.32em' }], { delay: 0.7, duration: 0.9, easing: EASE_OUT }],
    ['#shine', [{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }], { delay: 0.9, duration: 1.1, easing: 'ease-in-out' }],
    ['.c', [{ opacity: 1 }, { opacity: 0 }], { delay: 4.55, duration: 0.45, easing: 'ease-in' }],
  ],
};

// ---------------------------------------------------------------- cartões de nome (congela o quadro e o nome bate)
const FIGHTERS = [
  ['carlos', 'CARLOS', 'O Rei do Combo & da Pizza', '#f59e0b'],
  ['franciely', 'FRANCIELY', 'Força & Cuidado', '#3b82f6'],
  ['pedro', 'PEDRO', 'O Monstrão da Resenha', '#22c55e'],
  ['paula', 'PAULA', 'A Dona da Espátula', '#d946ef'],
  ['juraci', 'JURACI', 'A Mestra da Padaria', '#ec4899'],
  ['daniel', 'DANIEL', 'Agente Natal Praia', '#ef4444'],
  ['tainara', 'TAINARA', 'A Guardiã do Arroz', '#38bdf8'],
  ['gabi', 'GABI', 'A Estrela do Super L', '#f43f5e'],
  ['davi', 'DAVI', 'O Craque do Videogame', '#22c55e'],
  ['vinicius', 'VINICIUS', 'Barbeiro do Mercado', '#a855f7'],
  ['dada', 'DADÁ', 'Servo de Deus', '#eab308'],
  ['alana', 'ALANA', 'Prima Pestinha', '#fb7185'],
  ['mateus', 'MATEUS', 'Bebê do Andador', '#60a5fa'],
];
FIGHTERS.forEach(([id, name, role, color], i) => {
  const num = String(i + 1).padStart(2, '0');
  const fsName = Math.round((V ? 200 : 250) * k);
  // horizontal: cartão à direita (o lutador fica à esquerda/centro); vertical: embaixo
  const box = V
    ? `left:0;right:0;bottom:${Math.round(H * 0.1)}px;align-items:center;text-align:center`
    : `right:110px;top:0;bottom:0;justify-content:center;align-items:flex-end;text-align:right`;
  clips[`name-${id}`] = {
    dur: 2.1,
    html: `
    <div id="slash" class="abs" style="${V ? `left:-10%;right:-10%;bottom:${Math.round(H * 0.06)}px;height:${Math.round(H * 0.3)}px` : 'top:-10%;bottom:-10%;right:-6%;width:58%'};background:linear-gradient(${V ? '0deg' : '90deg'},transparent,${color}cc 30%,${color}ee);transform:skewX(-14deg);opacity:.78"></div>
    <div id="slash2" class="abs" style="${V ? `left:-10%;right:-10%;bottom:${Math.round(H * 0.06 + H * 0.3)}px;height:12px` : 'top:-10%;bottom:-10%;right:56%;width:14px'};background:#fff;transform:skewX(-14deg);box-shadow:0 0 30px #fff"></div>
    <div class="abs" style="${box};display:flex;flex-direction:column">
      <div id="num" class="tag" style="font-size:${Math.round(30 * k)}px;color:#fff;opacity:.9">LUTADOR ${num} / 13</div>
      <div id="nm" class="slam" style="font-size:${fsName}px;margin-top:${Math.round(6 * k)}px">${letters(name)}</div>
      <div id="rl" class="tag" style="font-size:${Math.round(40 * k)}px;color:#fff;letter-spacing:.14em;margin-top:${Math.round(8 * k)}px;text-shadow:0 3px 14px rgba(0,0,0,.8)">${role}</div>
    </div>`,
    anim: [
      ['#slash', [{ transform: `skewX(-14deg) translate${V ? 'Y(110%)' : 'X(110%)'}` }, { transform: `skewX(-14deg) translate${V ? 'Y(0)' : 'X(0)'}` }], { delay: 0, duration: 0.22, easing: EASE_OUT }],
      ['#slash2', [{ transform: `skewX(-14deg) translate${V ? 'Y(400px)' : 'X(900px)'}`, opacity: 1 }, { transform: 'skewX(-14deg) translate(0,0)', opacity: 1 }], { delay: 0.04, duration: 0.24, easing: EASE_OUT }],
      ...[...name].map((_, j) => [`#nm .l${j}`, [{ opacity: 0, transform: 'translateX(160px) skewX(-18deg) scale(1.4)', filter: 'blur(10px)' }, { opacity: 1, transform: 'translateX(0) skewX(0) scale(1)', filter: 'blur(0)' }], { delay: 0.1 + j * 0.035, duration: 0.3, easing: SNAP }]),
      ['#num', [{ opacity: 0, letterSpacing: '.1em' }, { opacity: 0.9, letterSpacing: '.32em' }], { delay: 0.25, duration: 0.6, easing: EASE_OUT }],
      ['#rl', [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }], { delay: 0.42, duration: 0.5, easing: EASE_OUT }],
      ['body', [{ opacity: 1 }, { opacity: 0 }], { delay: 1.88, duration: 0.22, easing: 'ease-in' }],
    ],
  };
});

// ---------------------------------------------------------------- batidas de texto sobre o jogo
function slam(name, text, sub, dur = 1.5, size = 190) {
  clips[name] = {
    dur,
    html: `<div class="c"><div id="m" class="slam" style="font-size:${Math.round(size * k)}px">${text}</div>${sub ? `<div id="s" class="tag" style="font-size:${Math.round(36 * k)}px;margin-top:${Math.round(10 * k)}px;color:#fff;text-shadow:0 3px 14px #000">${sub}</div>` : ''}</div>`,
    anim: [
      ['#m', [{ opacity: 0, transform: 'scale(1.9) skewX(-10deg)', filter: 'blur(16px)' }, { opacity: 1, transform: 'scale(1) skewX(-6deg)', filter: 'blur(0)' }], { delay: 0, duration: 0.2, easing: EASE_OUT }],
      ['#m', [{ transform: 'scale(1) skewX(-6deg)' }, { transform: 'scale(1.07) skewX(-6deg)' }], { delay: 0.2, duration: dur - 0.45, easing: 'linear' }],
      ['#s', [{ opacity: 0 }, { opacity: 1 }], { delay: 0.15, duration: 0.3, easing: 'ease-out' }],
      ['.c', [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: 'translateX(-120px)' }], { delay: dur - 0.25, duration: 0.25, easing: EASE_IN }],
    ],
  };
}
slam('s-combos', 'COMBOS', 'na sequência certa', 1.6);
slam('s-arremessos', 'ARREMESSOS', 'agarra e joga longe', 1.6);
slam('s-gags', 'GOLPES DE FAMÍLIA', 'chupeta, birra, sim senhora...', 1.8, 150);
slam('s-casais', 'CASAIS', 'falas de casal e voz fininha', 1.5);
slam('s-famil', 'FAMILIALITIES', 'cada um com a sua reação', 1.6, 170);
slam('s-culto', 'HORA DO CULTO', 'o Dadá não perde um', 1.5, 170);
slam('s-modos', 'MODO HISTÓRIA', 'arcade · treino · versus', 1.5, 170);
slam('s-elenco', '13 LUTADORES', 'uma só família', 1.5);
slam('s-supers', 'SUPER GOLPES', '', 1.4);
slam('s-arenas', '5 ARENAS', 'do quintal à praia', 1.5);
slam('s-final', 'ROUND FINAL', '', 1.6, 210);
slam('s-online', 'ONLINE', 'com quem estiver longe', 1.3);
slam('s-controle', 'CONTROLE', 'Xbox, PlayStation e genéricos', 1.3);
slam('s-celular', 'CELULAR E PC', 'direto no navegador', 1.3);

// ---------------------------------------------------------------- tela final
clips['end'] = {
  dur: 9.6,
  html: `<div class="c">
    <div id="lg" class="logo" style="font-size:${Math.round((V ? 230 : 270) * k)}px">${V ? 'FAMÍLIA<br>FIGHTER' : 'FAMÍLIA FIGHTER'}</div>
    <div id="bar" style="width:${Math.round(980 * k)}px;height:${Math.round(10 * k)}px;margin:${Math.round(22 * k)}px 0 ${Math.round(48 * k)}px;background:linear-gradient(90deg,transparent,#ff3d5a 20%,#ffb21a 80%,transparent);transform:skewX(-20deg)"></div>
    <div id="av" class="slam" style="font-size:${Math.round(84 * k)}px;letter-spacing:.1em;font-style:normal;font-weight:800">JÁ DISPONÍVEL</div>
    <div id="url" style="font-family:PJ;font-weight:800;font-size:${Math.round(44 * k)}px;color:#ffd166;margin-top:${Math.round(24 * k)}px;text-shadow:0 3px 14px #000">car0nene.github.io/Jogo-Teste</div>
    <div id="pl" style="display:flex;gap:${Math.round(26 * k)}px;margin-top:${Math.round(34 * k)}px">
      ${['13 LUTADORES', 'HISTÓRIA', 'CELULAR E PC', 'ONLINE'].map((t) => `<div class="pl tag" style="font-size:${Math.round(28 * k)}px;color:#fff;border:2px solid rgba(255,255,255,.55);padding:${Math.round(8 * k)}px ${Math.round(22 * k)}px;letter-spacing:.2em">${t}</div>`).join('')}
    </div></div>`,
  anim: [
    ['#lg', [{ opacity: 0, transform: 'scale(1.5)', filter: 'blur(20px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' }], { delay: 0, duration: 0.35, easing: EASE_OUT }],
    ['#lg', [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }], { delay: 0.35, duration: 9.2, easing: 'linear' }],
    ['#bar', [{ transform: 'skewX(-20deg) scaleX(0)' }, { transform: 'skewX(-20deg) scaleX(1)' }], { delay: 0.25, duration: 0.5, easing: EASE_OUT }],
    ['#av', [{ opacity: 0, letterSpacing: '.02em' }, { opacity: 1, letterSpacing: '.1em' }], { delay: 0.7, duration: 0.6, easing: EASE_OUT }],
    ['#url', [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0)' }], { delay: 1.1, duration: 0.6, easing: EASE_OUT }],
    ['#pl', [{ opacity: 0 }, { opacity: 1 }], { delay: 1.5, duration: 0.6, easing: 'ease-out' }],
  ],
};
// piada final: texto pequeno depois da colherada
clips['stinger'] = {
  dur: 3.0,
  html: `<div class="c"><div id="m" class="story" style="font-size:${Math.round(64 * k)}px">E LAVA A LOUÇA DEPOIS.</div></div>`,
  anim: [['#m', [{ opacity: 0 }, { opacity: 1 }], { delay: 0.3, duration: 0.6, easing: 'ease-out' }]],
};

// ---------------------------------------------------------------- render
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
const names = ONLY.length ? ONLY : Object.keys(clips);
for (const name of names) {
  const c = clips[name];
  const dir = `${OUT}/${name}`;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const f = `${dir}/clip.html`;
  fs.writeFileSync(f, `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${c.html}</body></html>`);
  await p.goto(`file://${f}`);
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate((anim) => {
    window.__anims = [];
    for (const [sel, kf, o] of anim) {
      for (const el of document.querySelectorAll(sel)) {
        const a = el.animate(kf, { delay: o.delay * 1000, duration: o.duration * 1000, easing: o.easing, fill: 'both' });
        a.pause();
        window.__anims.push(a);
      }
    }
  }, c.anim);
  const n = Math.round(c.dur * FPS);
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => window.__anims.forEach((a) => (a.currentTime = t)), (i * 1000) / FPS);
    await p.screenshot({ path: `${dir}/${String(i).padStart(4, '0')}.png`, omitBackground: true });
  }
  console.log('ok', name, n);
}
await b.close();
