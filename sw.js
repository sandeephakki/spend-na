const C = 'sn-v48';
const APP_VER = '7.1';
// v6.27 offline first: the whole app is saved on install and always opens from the saved copy.
// The network is only used to look for a new sw.js. Add every new app file here and bump C on each release.
const FILES = ['./', 'index.html', 'manifest.json', 'css/styles.css', 'img/icon.png', 'img/icon-192.png', 'img/icon-512.png', 'js/env-config.js', 'js/utils/utils.js', 'js/core/state.js', 'js/dal/common/storage.js', 'js/dal/common/auth.js', 'js/bal/common/formatters.js', 'js/bal/common/merchant-matching.js', 'js/bal/common/duplicate-detection.js', 'js/bal/ai-insights/forecast.js', 'js/bal/ai-insights/insight-generation.js', 'js/bal/ai-insights/budget-suggestions.js', 'js/bal/ai-insights/digest-and-alerts.js', 'js/bal/ai-insights/parsing.js', 'js/ui/common/render.js', 'js/ui/common/swipe-actions.js', 'js/ui/common/voice.js', 'js/bal/events/events.js', 'js/bal/events/plan.js', 'js/app.js', 'js/ui/events/events.js', 'js/ui/events/plan.js', 'js/ui/events/fuel-price.js', 'js/ui/events/assist.js', 'js/ui/events/charts.js', 'js/ui/events/learn.js', 'js/ui/events/ui-polish.js', 'js/ui/events/report.js', 'js/ui/events/planner.js', 'js/core/app-init.js', 'js/core/sw-update.js'];
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
self.addEventListener('install', e => {
  // all files or nothing: if the download breaks, the old version keeps running
  e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))
    .then(() => c.add(CDN).catch(() => {}))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(C).then(async c => {
    const nav = e.request.mode === 'navigate';
    const hit = await c.match(e.request, { ignoreSearch: nav }) || (nav ? await c.match('index.html') : null);
    if (hit) return hit;
    return fetch(e.request).then(res => { if (res && res.status === 200) c.put(e.request, res.clone()); return res; })
      .catch(() => new Response('Offline', { status: 503 }));
  }));
});
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data && e.data.type === 'GET_VERSION') {
    e.ports[0].postMessage({ version: APP_VER, cache: C });
  }
});
self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : { title: 'Spend-na', body: 'Check your spends!' };
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, tag: 'sn' }));
});
