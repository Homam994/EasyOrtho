// EasyOrtho Service Worker
// Build: 202605011148 — update this timestamp on every deploy to force cache refresh
const VERSION = '202612101700';
const CACHE    = 'easyortho-' + VERSION;

// ── Core files to cache (ALL files must be listed here) ───────────────
// ⚠️ If you add new files (e.g. admin.css, admin.js), add them here too
const CORE = [
  './index.html',
  './admin.html',
  './app.css?v=202612101700',   // keep ?v= identical to the one in index.html
  './app.js?v=202612101700',    // keep ?v= identical to the one in index.html
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './sw.js'
];

// ── Install: cache all core files ─────────────────────────────────────
self.addEventListener('install', e => {
  console.log('[SW] Installing version', VERSION);
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))).catch(err => console.warn('[SW] Cache addAll partial fail:', err)))
      .then(() => self.skipWaiting()) // activate immediately
  );
});

// ── Activate: delete ALL old caches ───────────────────────────────────
self.addEventListener('activate', e => {
  console.log('[SW] Activating version', VERSION, '— clearing old caches');
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(k => k !== CACHE)
          .map(k => {
            console.log('[SW] Deleting old cache:', k);
            return caches.delete(k);
          })
      ))
      .then(() => {
        console.log('[SW] Now controlling all clients');
        return self.clients.claim();
      })
      .then(() => {
        // Tell all open tabs to reload so they get the fresh version
        self.clients.matchAll({ type: 'window' }).then(clients => {
          clients.forEach(client => client.postMessage({ type: 'SW_UPDATED', version: VERSION }));
        });
      })
  );
});

// ── Fetch: NETWORK-FIRST (always fresh when online, cache when offline) ──
// The old stale-while-revalidate strategy + 1-year immutable HTTP caching made
// phones keep serving an outdated app.css/app.js (old blue theme).
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);

  // Skip non-same-origin requests (Google Fonts, etc.) — use network only
  if (url.origin !== self.location.origin) {
    e.respondWith(fetch(e.request).catch(() => new Response('', { status: 503 })));
    return;
  }

  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.open(CACHE).then(cache =>
          cache.match(e.request, { ignoreSearch: true })
            .then(cached => cached || cache.match('./index.html'))
        )
      )
  );
});

// ── Message handler: manual update check from app ─────────────────────
self.addEventListener('message', e => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data?.type === 'GET_VERSION')  e.ports[0]?.postMessage({ version: VERSION });
});
