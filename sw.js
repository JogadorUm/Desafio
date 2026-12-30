// Guarda só os arquivos do app; vídeos e listas sempre vêm da rede.
const CACHE = 'arara-v1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'parser.js', 'vendor/hls.min.js', 'icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))));
self.addEventListener('fetch', (e) => {
  const path = e.request.url.split('?')[0];
  if (!FILES.some((f) => new URL(f, self.location).href === path)) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
