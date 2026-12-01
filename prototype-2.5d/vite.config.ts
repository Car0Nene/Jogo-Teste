import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as { version: string };
const gitSha = (() => {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
})();

/** Lista os arquivos de mídia do build com o hash do conteúdo (o service worker só baixa de novo o que mudou). */
function mediaManifest(distDir: string): Record<string, string> {
  const out: Record<string, string> = {};
  const root = path.resolve(distDir, 'assets');
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const st = fs.statSync(full);
      if (st.isDirectory()) walk(full);
      else if (/\.(mp3|ogg|m4a|wav|webp|png|jpg|jpeg|gif|svg|mp4|webm|json|glb|ktx2)$/i.test(name)) {
        const rel = `assets/${path.relative(root, full).split(path.sep).join('/')}`;
        out[rel] = crypto.createHash('sha1').update(fs.readFileSync(full)).digest('hex').slice(0, 12);
      }
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out;
}

export default defineConfig(() => {
  return {
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_ID__: JSON.stringify(gitSha),
      __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    },
    // The production build is published at the repository Pages root.
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // carimba o service worker com a versão do build
      {
        name: 'stamp-service-worker',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          // cada build tem um cache próprio no service worker: publicar apaga a arte antiga dos aparelhos
          const sw = path.resolve(distDir, 'sw.js');
          if (fs.existsSync(sw)) {
            const buildId = (process.env.GITHUB_SHA || String(Date.now())).slice(0, 12);
            fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/__BUILD_ID__/g, buildId));
          }
          // configuração pública do Supabase junto do build: o jogo empacotado (app, Steam) também conecta
          const supaCfg = path.resolve(__dirname, '..', 'supabase-config.js');
          if (fs.existsSync(supaCfg)) fs.copyFileSync(supaCfg, path.resolve(distDir, 'supabase-config.js'));
          // hash de cada mídia: numa atualização o aparelho mantém o que não mudou (não baixa tudo de novo)
          fs.writeFileSync(path.resolve(distDir, 'media-manifest.json'), JSON.stringify(mediaManifest(distDir)));
        },
      },
    ],
    build: {
      // Bibliotecas em arquivos próprios: ficam no cache do navegador entre atualizações do jogo.
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-three', test: /node_modules[\\/]three/ },
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler|motion|framer-motion|lucide-react)/ },
            ],
          },
        },
      },
      chunkSizeWarningLimit: 800,
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
