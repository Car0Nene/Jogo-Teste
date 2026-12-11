// Artes de divulgação (WhatsApp): prévia do link, imagem do grupo e status.
// Uso (na pasta prototype-2.5d): node tools/promo/promo.mjs  → public/promo/{og,quadrado,status}.jpg
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('.');
const NM = `${ROOT}/node_modules/@fontsource`;
const A = `${ROOT}/public/assets`;
const OUT = `${ROOT}/public/promo`;
fs.mkdirSync(OUT, { recursive: true });

// ordem da fila: os de trás primeiro (o centro fica na frente)
const ROW = ['tainara', 'daniel', 'davi', 'gabi', 'vinicius', 'franciely', 'carlos', 'paula', 'pedro', 'juraci', 'dada'];
const KIDS = ['alana', 'mateus'];
const font = (fam, w, it) =>
  `@font-face{font-family:${fam};font-weight:${w};font-style:${it ? 'italic' : 'normal'};src:url(file://${NM}/${fam === 'BC' ? 'barlow-condensed/files/barlow-condensed' : 'plus-jakarta-sans/files/plus-jakarta-sans'}-latin-${w}-${it ? 'italic' : 'normal'}.woff2)}`;

function page(W, H, layout) {
  const v = layout === 'status';
  const sq = layout === 'quadrado';
  const logoSize = v ? 190 : sq ? 150 : 128;
  // filas: na vertical são duas (fundo menor e mais escuro); o layout final é calculado na página,
  // depois que as imagens carregam, para ninguém ficar cortado na borda
  const rows = v
    ? [
        { ids: ['tainara', 'daniel', 'gabi', 'vinicius', 'davi', 'dada'], h: H * 0.3, base: H * 0.6, dim: 0.78, z: 10 },
        { ids: ['franciely', 'carlos', 'juraci', 'pedro', 'paula'], h: H * 0.36, base: H * 0.79, dim: 1, z: 50 },
      ]
    : [{ ids: ROW, h: sq ? H * 0.56 : H * 0.7, base: sq ? H * 0.86 : H, dim: 1, z: 10, curve: true }];
  const kidsRow = { ids: KIDS, h: (v ? H * 0.36 : sq ? H * 0.56 : H * 0.7) * 0.34, base: v ? H * 0.8 : sq ? H * 0.86 : H };
  const imgs = (row, ri) =>
    row.ids.map((id) => `<img class="fig r${ri}" data-row="${ri}" src="file://${A}/portraits/${id}.webp">`).join('');
  const figs = rows.map(imgs).join('');
  const kids = KIDS.map((id) => `<img class="kid" src="file://${A}/portraits/${id}.webp">`).join('');
  const layoutJs = `<script>window.__layout=()=>{const W=${W},H=${H},M=W*0.025;const rows=${JSON.stringify(rows)};
rows.forEach((row,ri)=>{const els=[...document.querySelectorAll('.r'+ri)];const n=els.length,c=(n-1)/2;
 const hs=els.map((e,i)=>row.h*(row.curve?1-Math.abs(i-c)*0.035:1));const ws=els.map((e,i)=>hs[i]*e.naturalWidth/e.naturalHeight);
 const step=(W-2*M-ws[0]/2-ws[n-1]/2)/(n-1);
 els.forEach((e,i)=>{const d=Math.abs(i-c);Object.assign(e.style,{position:'absolute',height:hs[i]+'px',left:(M+ws[0]/2+i*step)+'px',bottom:(H-row.base)+'px',transform:'translateX(-50%)',zIndex:row.z+100-Math.round(d*10),filter:'brightness('+(row.dim*(row.curve?1-d*0.05:1))+') drop-shadow(0 10px 18px rgba(0,0,0,.7))'})});});
const k=${JSON.stringify(kidsRow)};[...document.querySelectorAll('.kid')].forEach((e,j)=>{Object.assign(e.style,{position:'absolute',height:k.h+'px',left:(W/2+(j?1:-1)*W*0.065)+'px',bottom:(H-k.base)+'px',transform:'translateX(-50%)',zIndex:400,filter:'drop-shadow(0 8px 12px rgba(0,0,0,.7))'})});};<\/script>`;
  const pills = ['13 LUTADORES', 'MODO HISTÓRIA', 'ONLINE', 'CELULAR E PC'];
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${font('BC', 600, false)}${font('BC', 800, false)}${font('BC', 900, true)}${font('PJ', 800, false)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#0b0710}
.bg{position:absolute;inset:0;background:url(file://${A}/stages/festa.webp) center/cover;filter:brightness(.42) saturate(1.1) blur(2px);transform:scale(1.05)}
.glow{position:absolute;inset:0;background:radial-gradient(ellipse at 50% ${v ? 62 : 70}%,rgba(255,140,30,.35),transparent 60%),linear-gradient(180deg,rgba(8,4,12,.85) 0%,rgba(8,4,12,0) ${v ? 34 : 42}%,rgba(8,4,12,0) 70%,rgba(8,4,12,.95) 100%)}
.top{position:absolute;left:0;right:0;top:${v ? H * 0.06 : sq ? H * 0.045 : H * 0.05}px;text-align:center;z-index:200}
.logo{font-family:BC;font-weight:900;font-style:italic;font-size:${logoSize}px;line-height:.86;text-transform:uppercase;
 background:linear-gradient(180deg,#fff7d6 0%,#ffe27a 20%,#ffb21a 52%,#ff5a00 100%);-webkit-background-clip:text;color:transparent;
 filter:drop-shadow(0 5px 0 #3a1400) drop-shadow(0 12px 28px rgba(0,0,0,.8))}
.tag{font-family:BC;font-weight:800;letter-spacing:.3em;text-transform:uppercase;color:#ffd166;font-size:${v ? 40 : sq ? 32 : 26}px;margin-top:${v ? 18 : 10}px;text-shadow:0 3px 12px #000}
.bar{width:${v ? 760 : sq ? 700 : 620}px;height:8px;margin:${v ? 18 : 12}px auto 0;background:linear-gradient(90deg,transparent,#ff3d5a 20%,#ffb21a 80%,transparent);transform:skewX(-20deg)}
.bottom{position:absolute;left:0;right:0;bottom:${v ? H * 0.045 : sq ? H * 0.03 : H * 0.04}px;z-index:220;display:flex;flex-direction:column;align-items:center;gap:${v ? 22 : 12}px}
.pills{display:flex;gap:${v ? 14 : 10}px;flex-wrap:wrap;justify-content:center;max-width:${W * 0.92}px}
.pill{font-family:BC;font-weight:800;letter-spacing:.14em;color:#fff;font-size:${v ? 30 : sq ? 24 : 20}px;padding:${v ? '8px 18px' : '5px 13px'};border:2px solid rgba(255,255,255,.6);background:rgba(10,6,14,.72)}
.cta{font-family:BC;font-weight:900;font-style:italic;font-size:${v ? 70 : sq ? 52 : 40}px;color:#fff;text-transform:uppercase;text-shadow:0 4px 0 rgba(0,0,0,.5),0 10px 30px #000}
.url{font-family:PJ;font-weight:800;color:#ffd166;font-size:${v ? 40 : sq ? 30 : 24}px;text-shadow:0 3px 12px #000;background:rgba(10,6,14,.75);padding:${v ? '10px 26px' : '6px 18px'}}
</style></head><body>
<div class="bg"></div><div class="glow"></div>
<div class="top"><div class="logo">FAMÍLIA${v || sq ? '<br>' : ' '}FIGHTER</div><div class="bar"></div><div class="tag">A treta continua</div></div>
${figs}${kids}${layoutJs}
${layout === 'og' ? '' : `<div class="bottom"><div class="pills">${pills.map((p) => `<div class="pill">${p}</div>`).join('')}</div>${v ? '<div class="cta">Joga no celular!</div>' : ''}<div class="url">car0nene.github.io/Jogo-Teste</div></div>`}
</body></html>`;
}

const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const p = await b.newPage();
for (const [name, W, H] of [['og', 1200, 630], ['quadrado', 1080, 1080], ['status', 1080, 1920]]) {
  await p.setViewportSize({ width: W, height: H });
  const f = `/tmp/promo-${name}.html`;
  fs.writeFileSync(f, page(W, H, name));
  await p.goto(`file://${f}`);
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
  await p.evaluate(() => window.__layout());
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: name === 'og' ? 84 : 88 });
  console.log('ok', name);
}
await b.close();
