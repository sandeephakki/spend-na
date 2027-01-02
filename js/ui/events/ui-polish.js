    // v8.6: event screen cards open one at a time. First card is open by default.
    (function () {
      const open = {}; // view -> open card title ('' = all closed)
      const rv = APP.r_event;
      APP.r_event = function () {
        const r = rv.apply(this, arguments), el = document.getElementById('evBody');
        if (!el) return r;
        const view = S.eventId + '|' + (S.evTab || '');
        const cards = [...el.querySelectorAll('.ins-card, .ins-sharp')].map(c => {
          const h = c.querySelector(':scope > .ins-card-title, :scope > .ins-sharp-label');
          return h && { c, h, k: h.textContent.replace('◈', '').split('·')[0].trim() };
        }).filter(Boolean);
        if (!cards.length) return r;
        if (open[view] === undefined || (open[view] && !cards.some(x => x.k === open[view]))) open[view] = cards[0].k;
        const paint = () => cards.forEach(x => { const on = x.k === open[view]; x.c.classList.toggle('ev-shut', !on); x.h.setAttribute('aria-expanded', on); });
        cards.forEach(x => {
          x.c.classList.add('ev-acc'); x.h.setAttribute('role', 'button'); x.h.tabIndex = 0;
          x.h.onclick = () => { open[view] = open[view] === x.k ? '' : x.k; paint(); if (open[view]) x.h.scrollIntoView({ block: 'nearest' }); };
          x.h.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); x.h.onclick(); } };
        });
        paint();
        return r;
      };
    })();
