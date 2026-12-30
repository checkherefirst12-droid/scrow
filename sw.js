/* يحفظ التطبيق كله على الجهاز عند أول فتح، فيعمل بعدها من غير نت.
   عند وجود نت يُحدَّث في الخلفية، ويظهر الجديد في الفتحة التالية. */
const CACHE = 'scoreboard-v1';
const FILES = ['./', 'css/fonts.css', 'css/styles.css', 'js/core.js', 'js/store.js', 'js/theme.js', 'js/app.js', 'js/offline.js',
  'fonts/cairo-arabic.woff2', 'fonts/cairo-latin.woff2', 'fonts/lalezar-arabic.woff2', 'fonts/lalezar-latin.woff2',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const SCOPE = new URL('./', self.location).href;
const KNOWN = new Set(FILES.map(f => new URL(f, SCOPE).href));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('scoreboard-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  url.search = '';
  if (url.href === SCOPE + 'index.html') url.href = SCOPE;
  if (e.request.method !== 'GET' || !KNOWN.has(url.href)) return;
  const cached = caches.open(CACHE).then(c => c.match(url.href));
  const update = fetch(url.href, { cache: 'no-cache' }).then(async res => {
    // لو المستودع اتمسح يرجع 404، فلا نستبدل النسخة المحفوظة به
    if (res.ok && !res.redirected) await (await caches.open(CACHE)).put(url.href, res.clone());
    return res;
  });
  e.waitUntil(update.catch(() => {}));
  e.respondWith(cached.then(r => r || update));
});
