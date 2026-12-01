import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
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
