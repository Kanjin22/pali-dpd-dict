// Offline cache: app shell + DPD data. Bump VERSION when files change.
const VERSION = 'pali-v1.75.2';
const FILES = ['./', 'index.html', 'pali.js', 'decon.js', 'book.js', 'splits.js', 'spells.js', 'words.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png',
  'fonts/noto-serif-latin-ext-italic.woff2', 'fonts/noto-serif-latin-italic.woff2', 'fonts/noto-serif-latin-ext.woff2', 'fonts/noto-serif-latin.woff2', 'fonts/noto-serif-thai-thai.woff2', 'fonts/noto-serif-thai-latin-ext.woff2', 'fonts/noto-serif-thai-latin.woff2',
  'fonts/sarabun-thai-400.woff2', 'fonts/sarabun-latin-400.woff2', 'fonts/sarabun-latin-ext-400.woff2', 'fonts/sarabun-thai-600.woff2', 'fonts/sarabun-latin-600.woff2', 'fonts/sarabun-latin-ext-600.woff2',
  'data/dpd-core.json', 'data/dpd-examples.json', 'data/dpd-commentary.json', 'data/dpd-freqtab.json', 'data/th-insan14.json', 'data/th-insan58.json', 'data/th-general.json', 'data/th-bhumibalo.json', 'data/th-jina.json', 'data/th-savi.json', 'data/th-abh.json', 'data/abh-gatha.json', 'data/th-tp.json', 'data/tp-thai.json', 'data/th-sd.json', 'data/sd-thai.json', 'data/th-reverse.json', 'data/th-roots.json', 'data/th-roots-extra.json', 'data/dpd-root-gloss.json', 'data/dpd-tables.json', 'data/th-lemmas.json', 'data/dpd-decon.json', 'data/dpd-freq.json',
  'data/book-index.json', 'data/book-sp1.json', 'data/book-sp2.json', 'data/book-vism1.json', 'data/book-vism2.json', 'data/words.txt', 'data/spells-extra.json', 'data/tipi-index.json', 'data/chanda.json', 'data/chanda-vev.json', 'data/grammar-links.json', 'data/book-links.json', 'data/yoj-map.json'];
// The other books, the Tipiṭaka volumes (data/tipi/) and the PTS dictionary are kept when they are first opened. A new version fetches again those that were kept, so they still open offline.
const keptBooks = async () => {
  const urls = new Set();
  for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (/\/data\/(book-[a-z0-9]+|pts|tipi\/[a-z0-9]+)\.json$/.test(new URL(r.url).pathname)) urls.add(r.url);
  return [...urls];
};
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(VERSION); await c.addAll(FILES);
  for (const u of await keptBooks()) if (!(await c.match(u))) { try { await c.add(u); } catch (err) { /* fetched again when the book is opened */ } }
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok && new URL(e.request.url).origin === location.origin) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); }
    return r;
  })));
});
