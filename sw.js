const C = 'sn-v41';
const APP_VER = '6.25';
self.addEventListener('install', e => {
  // v5.8: was caches.open(C).then(c => c.add('/')) — an absolute '/' resolves
  // to the origin root, which is wrong under a GitHub Pages project subpath
  // (e.g. /repo-name/). './' resolves relative to this script's own scope,
  // which is correct in both a root deployment and a subpath one.
  e.waitUntil(caches.open(C).then(c => c.add('./').catch(() => {})));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks =>
    Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const same = new URL(e.request.url).origin === self.location.origin;
  if (same) {
    // v7.6: the app's own files are fetched fresh (revalidated) whenever online and cached for offline.
    // Before this, an old cached index.html or script could be served forever after a deploy.
    e.respondWith(
      fetch(e.request, { cache: 'no-cache' }).then(res => {
        if (res && res.status === 200) { const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); }
        return res;
      }).catch(() => caches.match(e.request).then(r => r || caches.match('./') || new Response('Offline', { status: 503 })))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(r =>
      r || fetch(e.request).then(res => {
        if (res && res.status === 200) {
          caches.open(C).then(c => c.put(e.request, res.clone()));
        }
        return res;
      }).catch(() => r || new Response('Offline', { status: 503 }))
    )
  );
});
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'GET_VERSION') {
    e.ports[0].postMessage({ version: APP_VER, cache: C });
  }
});
self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : { title: 'Spend-na', body: 'Check your spends!' };
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, tag: 'sn' }));
});
