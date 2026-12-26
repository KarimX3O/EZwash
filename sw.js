const CACHE_NAME = 'ezwash-cache-v9';
// قائمة بجميع الملفات الأساسية التي يجب تخزينها مؤقتًا
const urlsToCache = [
  './',
  './index.html',
  './items.html',
  './pickup.html',
  './receipts.html',
  './scanner.html',
  './phone-scanner.html',
  './income.html',
  './stats.html',
  './ezwash-db.js',
  './script.js',
  './qr-receipt.js',
  './lib/qrcode.min.js',
  './lib/jsQR.min.js',
  './lib/peerjs.min.js',
  './style.css',
  './images/clock.png',
  './images/cog.png',
  './images/file.png',
  './images/usd.png',
  './images/icon-192.png',
  './images/icon-512.png',
  './images/apple-touch-icon.png',
  './manifest.json'
];

// خطوة التثبيت: تخزين الملفات وتفعيل النسخة الجديدة فوراً دون انتظار
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
      .then(() => self.skipWaiting())
  );
});

// خطوة التفعيل: حذف الإصدارات القديمة والسيطرة على الصفحات المفتوحة فوراً
self.addEventListener('activate', event => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys()
      .then(cacheNames => Promise.all(
        cacheNames.map(cacheName => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      ))
      .then(() => self.clients.claim())
  );
});

// خطوة جلب البيانات:
// - Network-First لملفات الصفحات والسكربتات (تظهر التحديثات مباشرة عند توفر الإنترنت، ويعمل أوفلاين عند انقطاعه)
// - Cache-First للصور والأيقونات الثابتة لسرعة الأداء
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isCodeOrPage =
    req.mode === 'navigate' ||
    /\.(html|js|css|json)$/i.test(url.pathname) ||
    url.pathname.endsWith('/');

  if (isCodeOrPage) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req))
  );
});
