/* ============================================================
   FINANCIAL FREEDOM — Service Worker
   Phase 13: PWA offline cache
   Phase 14: Background sync for offline transactions
   Phase 15: Push notification handling
   ============================================================ */
const CACHE_NAME = 'ff-cache-v2';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/assets/css/variables.css',
  '/assets/css/base.css',
  '/assets/css/components.css',
  '/assets/css/screens.css',
  '/assets/js/config.js',
  '/assets/js/store.js',
  '/assets/js/utils.js',
  '/assets/js/db.js',
  '/assets/js/render.js',
  '/assets/js/auth.js',
  '/assets/js/offline.js',
  '/assets/js/security.js',
  '/assets/js/widgets.js',
  '/assets/js/screens/analytics.js',
  '/assets/js/screens/tools.js',
  '/assets/js/screens/coach.js',
  '/assets/js/screens/ledger.js',
  '/assets/js/screens/settings.js',
  '/assets/img/logo.png'
];

/* ── INSTALL ── */
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

/* ── ACTIVATE ── */
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

/* ── FETCH — cache-first for app shell, network-first for API ── */
self.addEventListener('fetch', e => {
  const url = e.request.url;

  if (url.includes('supabase.co') || url.includes('/api/')) {
    /* Network first — never serve stale financial data from cache */
    e.respondWith(
      fetch(e.request).catch(() => {
        return new Response(JSON.stringify({ offline: true }), {
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
  } else {
    e.respondWith(
      caches.match(e.request).then(cached => cached || fetch(e.request).catch(() => caches.match('/index.html')))
    );
  }
});

/* ── BACKGROUND SYNC — Phase 14 ── */
self.addEventListener('sync', e => {
  if (e.tag === 'ff-sync-transactions') {
    e.waitUntil(notifyClientsToSync());
  }
});

function notifyClientsToSync() {
  return self.clients.matchAll().then(clients => {
    clients.forEach(client => client.postMessage({ type: 'SYNC_PENDING_TRANSACTIONS' }));
  });
}

/* ── PUSH NOTIFICATIONS — Phase 15 ── */
self.addEventListener('push', e => {
  let data = { title: 'Financial Freedom', body: 'Check your dashboard' };
  if (e.data) {
    try { data = e.data.json(); } catch { data.body = e.data.text(); }
  }
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: 'assets/img/logo.png',
      badge: 'assets/img/logo.png',
      vibrate: [200, 100, 200],
      data: data.url || '/'
    })
  );
});

/* ── NOTIFICATION CLICK — open/focus app ── */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(clients => {
      if (clients.length > 0) return clients[0].focus();
      return self.clients.openWindow(e.notification.data || '/');
    })
  );
});
