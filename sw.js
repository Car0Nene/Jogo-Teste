/**
 * Service Worker - Família Fighter
 *
 * Dois caches:
 * - CÓDIGO (por publicação): páginas, scripts e estilos. Páginas e scripts sem hash vão sempre à
 *   rede primeiro (cache só offline); bundles com hash no nome são imutáveis.
 * - MÍDIA (permanente entre publicações): vozes, músicas, sprites, cenários, vídeo. Cache primeiro.
 *   A cada publicação o build gera media-manifest.json (caminho → hash do conteúdo); ao ativar, o
 *   service worker apaga só a mídia que mudou ou saiu do jogo. Assim uma atualização não obriga o
 *   celular a baixar de novo dezenas de MB de falas e músicas que continuam iguais — e nunca mostra
 *   arte, voz ou música de uma versão antiga.
 */

const BUILD = '9c8b39a502fc';
const CODE_CACHE = `ff-code-${BUILD}`;
const MEDIA_CACHE = 'ff-media-v1';
const MANIFEST_KEY = '__ff-media-manifest__';

const isBuildMedia = (url) =>
  /\/assets\/.+\.(mp3|ogg|m4a|wav|webp|png|jpg|jpeg|gif|svg|mp4|webm|json|glb|ktx2)$/i.test(url.pathname);

const isImmutable = (url) => /\/assets\/[^/]+-[A-Za-z0-9_-]{8,}\.(js|css)$/.test(url.pathname);

/** "assets/voice/x.mp3" a partir da URL, relativo à pasta do jogo */
const relPath = (url) => {
  const scope = new URL(self.registration.scope).pathname;
  const p = url.pathname.startsWith(scope) ? url.pathname.slice(scope.length) : url.pathname.replace(/^\//, '');
  return p;
};

self.addEventListener('install', () => {
  self.skipWaiting();
});

async function pruneMedia() {
  const media = await caches.open(MEDIA_CACHE);
  let next = null;
  try {
    const res = await fetch(new URL('media-manifest.json', self.registration.scope), { cache: 'no-store' });
    if (res.ok) next = await res.json();
  } catch {
    /* offline: mantém o que tem */
  }
  if (!next) return;
  const prevRes = await media.match(MANIFEST_KEY);
  const prev = prevRes ? await prevRes.json().catch(() => null) : null;
  const keys = await media.keys();
  await Promise.all(
    keys.map((req) => {
      const url = new URL(req.url);
      if (url.pathname.endsWith(MANIFEST_KEY)) return null;
      const rel = relPath(url);
      // sem manifesto anterior (vindo do service worker antigo) não dá para saber o que mudou: limpa
      const stale = !prev || !(rel in next) || prev[rel] !== next[rel];
      return stale ? media.delete(req) : null;
    })
  );
  await media.put(MANIFEST_KEY, new Response(JSON.stringify(next), { headers: { 'content-type': 'application/json' } }));
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      // apaga caches de código de publicações antigas e o formato antigo ("familia-fighter-<build>")
      await Promise.all(names.filter((n) => n !== CODE_CACHE && n !== MEDIA_CACHE).map((n) => caches.delete(n)));
      await pruneMedia();
      await self.clients.claim();
    })()
  );
});

const store = (cacheName, request, response) => {
  if (response && response.status === 200 && response.type !== 'opaque') {
    const copy = response.clone();
    caches.open(cacheName).then((cache) => cache.put(request, copy)).catch(() => {});
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // pedidos parciais (áudio/vídeo com Range) vão direto à rede
  if (request.headers.has('range')) return;
  if (url.pathname.endsWith('media-manifest.json')) return;

  if (isBuildMedia(url)) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then((cache) =>
        cache.match(request).then((hit) => hit || fetch(request).then((r) => store(MEDIA_CACHE, request, r)))
      )
    );
    return;
  }
  if (isImmutable(url)) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((r) => store(CODE_CACHE, request, r))));
    return;
  }

  event.respondWith(
    fetch(request, { cache: 'no-cache' })
      .then((r) => store(CODE_CACHE, request, r))
      .catch(() => caches.match(request).then((hit) => hit || new Response('Offline', { status: 503 })))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
