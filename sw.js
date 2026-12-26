const CACHE_NAME = 'ezwash-cache-v8';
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
  './images/karim.png',
  './images/usd.png',
  './images/icon-192.png',
  './images/icon-512.png',
  './images/apple-touch-icon.png',
  './manifest.json'
];

// خطوة التثبيت (Installation): يتم فيها تخزين جميع الملفات المذكورة
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
  );
});

// خطوة جلب البيانات (Fetch): يتم فيها اعتراض طلبات الشبكة
// وتقديم الملفات المخزنة مؤقتًا إذا كان المستخدم غير متصل بالإنترنت
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => {
        // إذا تم العثور على الملف في الذاكرة المؤقتة، يتم تقديمه
        if (response) {
          return response;
        }
        // وإلا، يتم محاولة جلب الملف من الشبكة
        return fetch(event.request);
      })
  );
});

// خطوة التفعيل (Activation): لإدارة إصدارات التخزين المؤقت القديمة
self.addEventListener('activate', event => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName); // حذف الإصدارات القديمة
          }
        })
      );
    })
  );
});
