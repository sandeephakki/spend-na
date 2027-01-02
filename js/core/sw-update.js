    // v6.27: registers the offline copy and shows a Refresh button when a new version has downloaded.
    (function () {
      if (!('serviceWorker' in navigator)) return;
      let asked = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) location.reload(); });
      function bar(reg) {
        if (document.getElementById('updBar') || !reg.waiting) return;
        document.body.insertAdjacentHTML('beforeend', '<div id="updBar" role="status"><span>New version is ready</span><button type="button">Refresh</button></div>');
        document.querySelector('#updBar button').onclick = () => { asked = true; reg.waiting ? reg.waiting.postMessage({ type: 'SKIP_WAITING' }) : location.reload(); };
      }
      navigator.serviceWorker.register((window.ENV && window.ENV.swPath) || './sw.js').then(reg => {
        bar(reg);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) bar(reg); });
        });
        const check = () => { if (navigator.onLine && !document.hidden) reg.update().catch(() => {}); };
        check(); document.addEventListener('visibilitychange', check); window.addEventListener('online', check);
      }).catch(e => console.warn('[sw]', e.message));
    })();

    // Home swipe card is only as tall as the slide on screen.
    (function () {
      const c = document.getElementById('homeCarousel1'); if (!c) return;
      let t;
      const fit = () => {
        if (c.scrollWidth <= c.clientWidth + 4) { c.style.height = ''; return; }
        const s = c.children[Math.round(c.scrollLeft / c.clientWidth)];
        if (s && s.offsetHeight) c.style.height = (s.offsetHeight + 14) + 'px';
      };
      const later = () => { clearTimeout(t); t = setTimeout(fit, 80); };
      c.addEventListener('scroll', later, { passive: true }); window.addEventListener('resize', later);
      new MutationObserver(later).observe(c, { childList: true, subtree: true });
      new ResizeObserver(later).observe(c);
    })();
