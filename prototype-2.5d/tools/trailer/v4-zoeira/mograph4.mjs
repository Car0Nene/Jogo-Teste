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
const OUT = `/home/claude/trailer4/mg-${MODE}`;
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

// ================================================================ trailer engraçado (narração de futebol)
const clips = {};
const EASE_OUT = 'cubic-bezier(.16,1,.3,1)';
const BOUNCE = 'cubic-bezier(.34,1.8,.5,1)';
const EASE_IN = 'cubic-bezier(.7,0,.84,0)';
const css2 = `
.comic{font-family:BC;font-weight:900;font-style:italic;text-transform:uppercase;color:#ffe14d;line-height:.9;
 -webkit-text-stroke:${Math.round(10 * k)}px #1a0b00;paint-order:stroke fill;text-shadow:0 ${Math.round(10 * k)}px 0 #1a0b00}
.tv{font-family:BC;font-weight:800;text-transform:uppercase;color:#fff;letter-spacing:.04em}
.pitch{background:linear-gradient(90deg,#0f7a3a,#16a34a 50%,#0f7a3a);box-shadow:0 8px 0 #064e3b,0 18px 40px rgba(0,0,0,.6)}
`;
function letters(text, cls = 'letter') {
  return [...text].map((ch, i) => `<span class="${cls} l${i}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
}

// "PERA AÍ..." — letras pulando
clips['pera'] = {
  dur: 2.6,
  html: `<div class="c"><div id="m" class="comic" style="font-size:${Math.round(210 * k)}px;transform:rotate(-4deg)">${letters('PERA AÍ...')}</div></div>`,
  anim: [
    ...[...'PERA AÍ...'].map((_, j) => [`#m .l${j}`, [{ transform: 'translateY(-260px) scale(.4)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { delay: j * 0.04, duration: 0.42, easing: BOUNCE }]),
    ['#m', [{ transform: 'rotate(-4deg)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(-4deg)' }], { delay: 0.5, duration: 1.6, easing: 'ease-in-out' }],
    ['.c', [{ opacity: 1 }, { opacity: 0 }], { delay: 2.35, duration: 0.25, easing: 'ease-in' }],
  ],
};

// logo pulando com estrelinhas
const LOGO = V ? 'FAMÍLIA<br>FIGHTER' : 'FAMÍLIA FIGHTER';
clips['logo'] = {
  dur: 3.2,
  html: `<div class="c">
    <div id="lg" class="logo" style="font-size:${Math.round((V ? 230 : 280) * k)}px">${LOGO}</div>
    <div id="sub" class="comic" style="font-size:${Math.round(64 * k)}px;margin-top:${Math.round(26 * k)}px;color:#fff">A FAMÍLIA VAI SAIR NA MÃO!</div>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<div class="abs star s${i}" style="left:${[14, 82, 22, 74, 48, 90][i]}%;top:${[22, 18, 74, 76, 12, 52][i]}%;font-size:${Math.round(70 * k)}px;color:#ffe14d;-webkit-text-stroke:4px #1a0b00">★</div>`).join('')}
  </div>`,
  anim: [
    ['#lg', [{ transform: 'scale(0) rotate(-12deg)' }, { transform: 'scale(1.12) rotate(4deg)', offset: 0.6 }, { transform: 'scale(1) rotate(-2deg)' }], { delay: 0, duration: 0.55, easing: 'ease-out' }],
    ['#lg', [{ transform: 'scale(1) rotate(-2deg)' }, { transform: 'scale(1.04) rotate(1deg)' }, { transform: 'scale(1) rotate(-2deg)' }], { delay: 0.55, duration: 2.4, easing: 'ease-in-out' }],
    ['#sub', [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1)' }], { delay: 0.45, duration: 0.4, easing: BOUNCE }],
    ...[0, 1, 2, 3, 4, 5].map((i) => [`.s${i}`, [{ opacity: 0, transform: 'scale(0) rotate(0deg)' }, { opacity: 1, transform: 'scale(1.3) rotate(90deg)', offset: 0.4 }, { opacity: 0, transform: 'scale(.6) rotate(200deg)' }], { delay: 0.3 + i * 0.12, duration: 1.4, easing: 'ease-out' }]),
    ['.c', [{ opacity: 1 }, { opacity: 0 }], { delay: 2.95, duration: 0.25, easing: 'ease-in' }],
  ],
};

// "ESCALAÇÃO" estilo transmissão
clips['escalacao'] = {
  dur: 1.7,
  html: `<div class="c"><div id="bar" class="pitch" style="padding:${Math.round(18 * k)}px ${Math.round(70 * k)}px;transform:skewX(-10deg)">
    <div class="tv" style="font-size:${Math.round(120 * k)}px;font-style:italic;font-weight:900;transform:skewX(10deg)">ESCALAÇÃO</div></div>
    <div id="s" class="tv" style="font-size:${Math.round(38 * k)}px;margin-top:${Math.round(16 * k)}px;color:#fde68a;text-shadow:0 3px 12px #000">CAMPEONATO DA FAMÍLIA · CASA DA VÓ</div></div>`,
  anim: [
    ['#bar', [{ transform: 'skewX(-10deg) translateX(-140%)' }, { transform: 'skewX(-10deg) translateX(0)' }], { delay: 0, duration: 0.3, easing: EASE_OUT }],
    ['#s', [{ opacity: 0 }, { opacity: 1 }], { delay: 0.25, duration: 0.3, easing: 'ease-out' }],
    ['.c', [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: 'translateX(140px)' }], { delay: 1.45, duration: 0.25, easing: EASE_IN }],
  ],
};

// cartões da escalação (faixa de TV com número da camisa e "posição")
const TEAM = [
  ['carlos', 'CARLOS', 'GENRO · PIZZAIOLO', 10, '#f59e0b'],
  ['franciely', 'FRANCIELY', 'ORGANIZADORA-GERAL', 8, '#3b82f6'],
  ['pedro', 'PEDRO', 'MONSTRÃO DA RESENHA', 9, '#22c55e'],
  ['paula', 'PAULA', 'ZAGUEIRA DE ESPÁTULA', 4, '#d946ef'],
  ['juraci', 'VÓ JURACI', 'CAPITÃ · COLHER DE PAU', 1, '#ec4899'],
  ['daniel', 'DANIEL', 'LATERAL DA PRAIA', 6, '#ef4444'],
  ['tainara', 'TAINARA', 'GUARDIÃ DO ARROZ', 5, '#38bdf8'],
  ['gabi', 'GABI', 'CANTORA ARTILHEIRA', 11, '#f43f5e'],
  ['davi', 'DAVI', 'CRAQUE DO VIDEOGAME', 7, '#22c55e'],
];
for (const [id, name, pos, num, color] of TEAM) {
  clips[`team-${id}`] = {
    dur: 3.4,
    html: `<div class="abs" id="card" style="left:${V ? 40 : 90}px;right:${V ? 40 : 'auto'};bottom:${V ? Math.round(H * 0.16) : 90}px;display:flex;align-items:stretch;transform:skewX(-8deg)">
      <div id="num" style="width:${Math.round(170 * k)}px;background:${color};display:flex;align-items:center;justify-content:center;border:6px solid #fff;box-shadow:0 8px 0 #1a0b00">
        <div style="font-family:BC;font-weight:900;font-style:italic;font-size:${Math.round(130 * k)}px;color:#fff;-webkit-text-stroke:6px #1a0b00;paint-order:stroke fill;transform:skewX(8deg)">${num}</div></div>
      <div class="pitch" style="padding:${Math.round(14 * k)}px ${Math.round(40 * k)}px;display:flex;flex-direction:column;justify-content:center">
        <div id="nm" class="tv" style="font-size:${Math.round(108 * k)}px;font-weight:900;font-style:italic;line-height:.95;transform:skewX(8deg)">${name}</div>
        <div id="ps" class="tv" style="font-size:${Math.round(38 * k)}px;color:#fde68a;transform:skewX(8deg)">POSIÇÃO: ${pos}</div></div>
    </div>`,
    anim: [
      ['#card', [{ transform: 'skewX(-8deg) translateX(-120%)' }, { transform: 'skewX(-8deg) translateX(0)' }], { delay: 0, duration: 0.32, easing: EASE_OUT }],
      ['#num', [{ transform: 'scale(0) rotate(-40deg)' }, { transform: 'scale(1) rotate(0)' }], { delay: 0.18, duration: 0.4, easing: BOUNCE }],
      ['#ps', [{ opacity: 0 }, { opacity: 1 }], { delay: 0.35, duration: 0.3, easing: 'ease-out' }],
      ['#card', [{ opacity: 1 }, { opacity: 0 }], { delay: 3.15, duration: 0.25, easing: 'ease-in' }],
    ],
  };
}

// selo "AO VIVO" da transmissão (fica no canto durante o jogo)
clips['aovivo'] = {
  dur: 28,
  html: `<div class="abs" style="left:${V ? 30 : 46}px;top:${V ? Math.round(H * 0.17) : 40}px;display:flex;gap:10px;align-items:center">
    <div style="background:#dc2626;padding:6px 14px;display:flex;gap:8px;align-items:center"><span id="dot" style="width:14px;height:14px;border-radius:50%;background:#fff;display:inline-block"></span>
    <span class="tv" style="font-size:${Math.round(32 * k)}px;font-weight:900">AO VIVO</span></div>
    <div class="pitch" style="padding:6px 16px"><span class="tv" style="font-size:${Math.round(32 * k)}px">CASA DA VÓ · 2º TEMPO</span></div></div>`,
  anim: [
    ['.abs', [{ opacity: 0, transform: 'translateY(-40px)' }, { opacity: 1, transform: 'translateY(0)' }], { delay: 0, duration: 0.4, easing: EASE_OUT }],
    ['#dot', [{ opacity: 1 }, { opacity: 0.15 }, { opacity: 1 }], { delay: 0, duration: 1.0, easing: 'linear', iterations: 28 }],
  ],
};

// legendas cômicas curtas (no centro baixo)
function zoeira(name, text, color = '#ffe14d', dur = 2.4, size = 110) {
  clips[name] = {
    dur,
    html: `<div class="abs" style="left:0;right:0;bottom:${V ? Math.round(H * 0.17) : 120}px;display:flex;justify-content:center">
      <div id="m" class="comic" style="font-size:${Math.round(size * k)}px;color:${color};text-align:center">${text}</div></div>`,
    anim: [
      ['#m', [{ transform: 'scale(0) rotate(-8deg)' }, { transform: 'scale(1.15) rotate(3deg)', offset: 0.6 }, { transform: 'scale(1) rotate(-2deg)' }], { delay: 0, duration: 0.38, easing: 'ease-out' }],
      ['#m', [{ opacity: 1 }, { opacity: 0 }], { delay: dur - 0.25, duration: 0.25, easing: 'ease-in' }],
    ],
  };
}
zoeira('z-jogou', 'FOI PRO VIZINHO!');
zoeira('z-colherada', 'COLHERADA!', '#ffe14d', 2.0, 150);
zoeira('z-combo', 'TABELINHA!', '#a7f3d0');
zoeira('z-monstrao', 'O TROCO!', '#fca5a5');
zoeira('z-apelou', 'APELOU!', '#fde68a', 2.0, 150);
// VAR: checando a colherada
clips['var'] = {
  dur: 2.6,
  html: `<div class="c"><div id="box" style="background:#111827;border:6px solid #fff;padding:${Math.round(20 * k)}px ${Math.round(46 * k)}px;box-shadow:0 10px 0 #000">
    <div class="tv" style="font-size:${Math.round(44 * k)}px;color:#93c5fd">VAR · CHECANDO LANCE</div>
    <div class="tv" style="font-size:${Math.round(96 * k)}px;font-weight:900;font-style:italic">COLHERADA</div>
    <div id="ok" class="tv" style="font-size:${Math.round(64 * k)}px;font-weight:900;color:#4ade80">✓ VALEU!</div></div></div>`,
  anim: [
    ['#box', [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { delay: 0, duration: 0.3, easing: BOUNCE }],
    ['#ok', [{ opacity: 0, transform: 'scale(2)' }, { opacity: 1, transform: 'scale(1)' }], { delay: 1.1, duration: 0.3, easing: BOUNCE }],
    ['#box', [{ opacity: 1 }, { opacity: 0 }], { delay: 2.35, duration: 0.25, easing: 'ease-in' }],
  ],
};

// tela final engraçada
clips['end'] = {
  dur: 7.4,
  html: `<div class="c">
    <div id="lg" class="logo" style="font-size:${Math.round((V ? 230 : 260) * k)}px">${LOGO}</div>
    <div id="av" class="comic" style="font-size:${Math.round(86 * k)}px;margin-top:${Math.round(28 * k)}px;color:#fff">JÁ DISPONÍVEL!</div>
    <div id="url" style="font-family:PJ;font-weight:800;font-size:${Math.round(44 * k)}px;color:#ffd166;margin-top:${Math.round(20 * k)}px;text-shadow:0 3px 14px #000">car0nene.github.io/Jogo-Teste</div>
    <div id="louca" class="comic" style="font-size:${Math.round(58 * k)}px;margin-top:${Math.round(34 * k)}px;color:#a7f3d0">QUEM PERDER LAVA A LOUÇA!</div></div>`,
  anim: [
    ['#lg', [{ transform: 'scale(0) rotate(10deg)' }, { transform: 'scale(1.1) rotate(-3deg)', offset: 0.6 }, { transform: 'scale(1) rotate(0)' }], { delay: 0, duration: 0.5, easing: 'ease-out' }],
    ['#av', [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1)' }], { delay: 0.5, duration: 0.4, easing: BOUNCE }],
    ['#url', [{ opacity: 0 }, { opacity: 1 }], { delay: 0.9, duration: 0.4, easing: 'ease-out' }],
    ['#louca', [{ opacity: 0, transform: 'scale(.3) rotate(-6deg)' }, { opacity: 1, transform: 'scale(1) rotate(-3deg)' }], { delay: 3.6, duration: 0.4, easing: BOUNCE }],
  ],
};
clips['apita'] = {
  dur: 2.6,
  html: `<div class="c"><div id="m" class="comic" style="font-size:${Math.round(120 * k)}px;color:#fff">FIM DE JOGO!</div></div>`,
  anim: [['#m', [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { delay: 0.1, duration: 0.4, easing: BOUNCE }]],
};
const CSS_ALL = CSS + css2;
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
  fs.writeFileSync(f, `<!doctype html><html><head><meta charset="utf-8"><style>${CSS_ALL}</style></head><body>${c.html}</body></html>`);
  await p.goto(`file://${f}`);
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate((anim) => {
    window.__anims = [];
    for (const [sel, kf, o] of anim) {
      for (const el of document.querySelectorAll(sel)) {
        const a = el.animate(kf, { delay: o.delay * 1000, duration: o.duration * 1000, easing: o.easing, fill: "both", iterations: o.iterations ?? 1 });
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
