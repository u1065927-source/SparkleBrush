// SparkleBrush service worker — Build v19
const CACHE = 'sparklebrush-v19';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const NEVER_CACHE = ['firebasedatabase.app', 'identitytoolkit.googleapis.com', 'securetoken.googleapis.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || NEVER_CACHE.some(h => url.hostname.includes(h))) return;
  if (e.request.mode === 'navigate') {
    // Network first: a new build is picked up on reopen, cache only as offline fallback.
    e.respondWith(
      fetch(e.request)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  // Everything else (icons, CDN scripts/fonts): stale-while-revalidate.
  e.respondWith(
    caches.match(e.request).then(cached => {
      const network = fetch(e.request).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});

// Push reminders: Firebase Cloud Messaging background handler.
try {
  importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');
  firebase.initializeApp({
    apiKey: 'AIzaSyBgMz04BzFX4DERHsAGqKW0gcu9X3EvgfI',
    authDomain: 'kidchat-fc8ea.firebaseapp.com',
    databaseURL: 'https://kidchat-fc8ea-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'kidchat-fc8ea',
    messagingSenderId: '46220994377',
    appId: '1:46220994377:web:5ac331bb8e108cbf5edc98'
  });
  const messaging = firebase.messaging();
  messaging.onBackgroundMessage(payload => {
    const n = payload.notification || {};
    const d = payload.data || {};
    self.registration.showNotification(n.title || d.title || '🪥 SparkleBrush', {
      body: n.body || d.body || 'Time to brush!',
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      tag: d.tag || 'sparklebrush-reminder',
      data: { url: d.url || './' }
    });
  });
} catch (e) { /* push unavailable; caching still works */ }
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) { if ('focus' in c) return c.focus(); }
      return clients.openWindow(target);
    })
  );
});
