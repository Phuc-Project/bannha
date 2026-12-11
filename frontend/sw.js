const CACHE_NAME = 'homenest-pure-html-v19';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './logo-192.png',
  './logo-512.png',
  './styles/tokens.css',
  './styles/layout.css',
  './styles/components.css',
  './styles/motion.css',
  './styles/landing.css',
  './fonts/be-vietnam-pro-latin-400-normal.woff2',
  './fonts/be-vietnam-pro-latin-500-normal.woff2',
  './fonts/be-vietnam-pro-latin-600-normal.woff2',
  './fonts/be-vietnam-pro-latin-700-normal.woff2',
  './fonts/be-vietnam-pro-vietnamese-400-normal.woff2',
  './fonts/be-vietnam-pro-vietnamese-500-normal.woff2',
  './fonts/be-vietnam-pro-vietnamese-600-normal.woff2',
  './fonts/be-vietnam-pro-vietnamese-700-normal.woff2',
  './js/config.js',
  './js/core/utils.js',
  './js/core/domain.js',
  './js/core/seed.js',
  './js/services/auth-adapter.js',
  './js/services/ai-tutor-api.js',
  './js/services/grade-ocr.js',
  './js/services/server-sync.js',
  './js/core/store.js',
  './js/views/icons.js',
  './js/views/landing.js',
  './js/views/shell.js',
  './js/views/auth-views.js',
  './js/views/dashboards.js',
  './js/views/account-view.js',
  './js/views/modules-life.js',
  './js/views/modules-study-health.js',
  './js/views/modules-community-admin.js',
  './js/app.js',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Font & ảnh biểu trưng bất biến: ưu tiên đọc ngay từ cache (nhanh & không cần mạng)
  if (url.pathname.includes('/fonts/') || /\.(woff2|png|svg)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Mã nguồn HTML/CSS/JS: ưu tiên bản mới khi có mạng, tự lùi về cache khi mất sóng
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => cached || caches.match('./index.html')),
      ),
  );
});
