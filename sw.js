// Offline cache: app shell + DPD data. Bump VERSION when files change.
const VERSION = 'pali-v1.10.0';
const FILES = ['./', 'index.html', 'pali.js', 'decon.js', 'book.js', 'splits.js', 'spells.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png',
  'fonts/noto-serif-latin-ext-italic.woff2', 'fonts/noto-serif-latin-italic.woff2', 'fonts/noto-serif-latin-ext.woff2', 'fonts/noto-serif-latin.woff2', 'fonts/noto-serif-thai-thai.woff2', 'fonts/noto-serif-thai-latin-ext.woff2', 'fonts/noto-serif-thai-latin.woff2',
  'fonts/sarabun-thai-400.woff2', 'fonts/sarabun-latin-400.woff2', 'fonts/sarabun-latin-ext-400.woff2', 'fonts/sarabun-thai-600.woff2', 'fonts/sarabun-latin-600.woff2', 'fonts/sarabun-latin-ext-600.woff2',
  'data/dpd-core.json', 'data/dpd-examples.json', 'data/th-insan14.json', 'data/th-insan58.json', 'data/th-general.json', 'data/th-bhumibalo.json', 'data/th-jina.json', 'data/th-reverse.json', 'data/th-roots.json', 'data/th-roots-extra.json', 'data/dpd-root-gloss.json', 'data/dpd-tables.json', 'data/dpd-decon.json', 'data/dpd-freq.json',
  'data/book-index.json', 'data/book-sp1.json', 'data/book-sp2.json', 'data/book-vism1.json', 'data/book-vism2.json', 'data/splits-extra.json', 'data/spells-extra.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok && new URL(e.request.url).origin === location.origin) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); }
    return r;
  })));
});
