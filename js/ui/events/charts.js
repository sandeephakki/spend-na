    // ════════════════════════════════════════════════════════════════
    //  UI — js/ui/events/charts.js  (v7.5)  Charts tab on the event screen
    //  Three flat, colourful charts built only from data you already enter (no new typing):
    //   1 donut      where the money went (tag colours are shared by all three charts)
    //   2 day by day stacked columns (trip day numbers when the event has a plan)
    //   3 spend vs budget running total, with an "at your pace" projection while a trip runs
    //  Tap a legend row to jump to the Spends tab filtered to that tag.
    //  Loads AFTER js/ui/events/assist.js (wraps r_event and _evTabBar). Pure SVG, theme aware.
    // ════════════════════════════════════════════════════════════════
    (function () {
      'use strict';
      const PAL = ['#6366f1', '#10b981', '#ec4899', '#06b6d4', '#8b5cf6', '#ef4444', '#84cc16', '#f97316'];
      const FUEL = '#f59e0b', MORE = '#94a3b8';
      const R = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN');
      const K = v => v >= 100000 ? (v / 100000).toFixed(1).replace(/\.0$/, '') + 'L' : v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(Math.round(v));
      const tx = (x, y, s, o) => `<text x="${(+x).toFixed(1)}" y="${(+y).toFixed(1)}" text-anchor="${(o && o.a) || 'middle'}" style="font-size:${(o && o.s) || 11}px;fill:${(o && o.c) || 'var(--slate)'}${o && o.w ? ';font-weight:' + o.w : ''}">${esc(s)}</text>`;

      // categories: ranked by money, top 6 keep their own colour, the rest fold into "more"
      function model(ev) {
        const freq = _evTagFreq(ev), sp = (ev.spends || []).filter(t => !_evIsPersonalSpend(t));
        const totals = {}; sp.forEach(t => { const c = _evCat(ev, t, freq); totals[c] = (totals[c] || 0) + (+t.amount || 0); });
        const ranked = Object.entries(totals).sort((a, b) => b[1] - a[1]);
        const shown = ranked.slice(0, 6).map(r => r[0]), colors = {}; let i = 0;
        shown.forEach(c => { colors[c] = c.toLowerCase() === '#fuel' ? FUEL : (c === 'Other' ? MORE : PAL[i++ % PAL.length]); });
        colors.more = MORE;
        const key = t => { const c = _evCat(ev, t, freq); return shown.includes(c) ? c : 'more'; };
        const rows = shown.map(c => [c, totals[c]]);
        const rest = ranked.slice(6); if (rest.length) rows.push(['+ ' + rest.length + ' more', rest.reduce((s, r) => s + r[1], 0), 'more']);
        return { sp, rows, colors, key, total: sp.reduce((s, t) => s + (+t.amount || 0), 0), order: [...shown, 'more'] };
      }

      function donut(ev, m) {
        const r = 60, C = 2 * Math.PI * r; let off = 0, arcs = '';
        m.rows.forEach(([name, v, k]) => { const L = v / m.total * C; arcs += `<circle cx="80" cy="80" r="${r}" fill="none" stroke="${m.colors[k || name]}" stroke-width="22" stroke-dasharray="${Math.max(0.5, L - 1.2).toFixed(2)} ${(C - L + 1.2).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`; off += L; });
        const aria = 'Donut of ' + R(m.total) + ' by tag: ' + m.rows.map(([n, v]) => n + ' ' + Math.round(v / m.total * 100) + '%').join(', ');
        const legend = m.rows.map(([n, v, k]) => `<div ${k ? '' : `data-ck="${esc(n.replace(/^#/, '').toLowerCase())}"`} style="display:flex;align-items:center;gap:6px;padding:3px 0;font-size:12px;${k ? '' : 'cursor:pointer'}"><span style="width:10px;height:10px;border-radius:2px;flex-shrink:0;background:${m.colors[k || n]}"></span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink)">${esc(n)}</span><span style="color:var(--ink);font-weight:700">${R(v)}</span><span style="color:var(--slate);min-width:30px;text-align:right">${Math.round(v / m.total * 100)}%</span></div>`).join('');
        return `<div class="ins-card"><div class="ins-card-title">WHERE IT WENT</div><div style="display:flex;gap:10px;align-items:center"><svg width="122" height="122" viewBox="0 0 160 160" role="img" aria-label="${esc(aria)}" style="flex-shrink:0"><g transform="rotate(-90 80 80)">${arcs}</g>${tx(80, 78, '₹' + K(m.total), { s: 20, c: 'var(--ink)', w: 800 })}${tx(80, 98, m.sp.length + ' spends')}</svg><div style="flex:1;min-width:0">${legend}</div></div></div>`;
      }

      function dayBars(ev, m) {
        const byDay = {};
        m.sp.forEach(t => { const iso = _plISO(new Date(_evSpendTime(t))); const d = byDay[iso] = byDay[iso] || { total: 0, parts: {} }; const k = m.key(t); d.parts[k] = (d.parts[k] || 0) + (+t.amount || 0); d.total += (+t.amount || 0); });
        let keys = Object.keys(byDay).sort(), month = false;
        if (keys.length > 45) { month = true; const bm = {}; keys.forEach(k => { const mk = k.slice(0, 7), d = bm[mk] = bm[mk] || { total: 0, parts: {} }; d.total += byDay[k].total; Object.entries(byDay[k].parts).forEach(([c, v]) => { d.parts[c] = (d.parts[c] || 0) + v; }); }); Object.keys(byDay).forEach(k => delete byDay[k]); Object.assign(byDay, bm); keys = Object.keys(byDay).sort(); }
        if (keys.length < 2) return '';
        const pl = _planDays(ev), pf = pl.length ? pl[0].date : '', pe = pl.length ? pl[pl.length - 1].date : '';
        const label2 = k => { if (month || !pl.length) return month ? '' : _plWd(k); const i = pl.findIndex(d => d.date === k); return i >= 0 ? 'Day ' + (i + 1) : (k < pf ? 'before' : (k > pe ? 'after' : '')); };
        const mx = Math.max(...keys.map(k => byDay[k].total)), H = 100, base = 118, n = keys.length, slot = Math.max(46, 304 / n), W = Math.max(320, Math.round(slot * n + 16)), bw = Math.min(34, slot * 0.62);
        let svg = `<line x1="8" y1="${base}" x2="${W - 8}" y2="${base}" style="stroke:var(--fog);stroke-width:1.5"/>`;
        keys.forEach((k, i) => {
          const d = byDay[k], x = 8 + slot * i + (slot - bw) / 2; let y = base;
          m.order.forEach(c => { const v = d.parts[c]; if (!v) return; const h = Math.max(1.5, v / mx * H); y -= h; svg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${(h - 0.8).toFixed(1)}" rx="2" fill="${m.colors[c]}"/>`; });
          const cx = x + bw / 2, l2 = label2(k);
          svg += tx(cx, y - 5, K(d.total), { c: 'var(--slate)' }) + tx(cx, 133, month ? _PL_MON[+k.slice(5, 7) - 1] + ' ' + k.slice(2, 4) : _plDM(k).slice(0, 6), { c: 'var(--ink)' }) + (l2 ? tx(cx, 147, l2, { c: /^Day/.test(l2) ? 'var(--teal)' : 'var(--slate)' }) : '');
        });
        const big = keys.slice().sort((a, b) => byDay[b].total - byDay[a].total)[0];
        const aria = 'Spend per ' + (month ? 'month' : 'day') + ': ' + keys.map(k => (month ? k : _plDM(k)) + ' ' + R(byDay[k].total)).join(', ');
        return `<div class="ins-card"><div class="ins-card-title">${month ? 'MONTH BY MONTH' : 'DAY BY DAY'}</div><div class="ev-scroll"><svg width="${W}" viewBox="0 0 ${W} 154" style="display:block;${W > 320 ? '' : 'width:100%;height:auto'}" role="img" aria-label="${esc(aria)}">${svg}</svg></div><div class="ev-sub" style="margin-top:4px">Biggest ${month ? 'month' : 'day'}: ${esc(month ? _PL_MON[+big.slice(5, 7) - 1] + ' ' + big.slice(0, 4) : _plDM(big))}, ${R(byDay[big].total)}. Same colours as the donut.</div></div>`;
      }

      function burn(ev, m) {
        const byDay = {}; m.sp.forEach(t => { const iso = _plISO(new Date(_evSpendTime(t))); byDay[iso] = (byDay[iso] || 0) + (+t.amount || 0); });
        const keys = Object.keys(byDay).sort(); if (keys.length < 2) return '';
        const pl = _planDays(ev), today = _plISO(new Date()), closed = _evClosed(ev);
        const start = ev.startDate || (pl.length ? pl[0].date : ''), end = (pl.length ? pl[pl.length - 1].date : '') || ev.endDate || '';
        let cum = 0; const pts = keys.map(k => { cum += byDay[k]; return { k, v: cum }; });
        const cur = pts[pts.length - 1];
        // pace so far on trip days, carried to the last planned day
        let proj = null;
        if (!closed && start && end && today >= start && today < end) {
          const el = Math.round((_plDate(today) - _plDate(start)) / 86400000) + 1, rem = Math.round((_plDate(end) - _plDate(today)) / 86400000);
          const onTrip = m.sp.filter(t => _plISO(new Date(_evSpendTime(t))) >= start).reduce((s, t) => s + (+t.amount || 0), 0);
          if (el >= 2 && rem > 0 && onTrip > 0) { const per = onTrip / el; proj = { per, v: cur.v + per * rem, k: end }; }
        }
        const lastK = proj ? proj.k : cur.k, d0 = _plDate(keys[0]), span = Math.max(1, Math.round((_plDate(lastK) - d0) / 86400000));
        const ymax = Math.max(ev.budget > 0 ? ev.budget : 0, proj ? proj.v : 0, cur.v) * 1.08;
        const X = k => 14 + Math.round((_plDate(k) - d0) / 86400000) / span * 292, Y = v => 110 - v / ymax * 100;
        let svg = '';
        if (ev.budget > 0) svg += `<line x1="14" y1="${Y(ev.budget).toFixed(1)}" x2="306" y2="${Y(ev.budget).toFixed(1)}" style="stroke:var(--slate);stroke-width:1.5;stroke-dasharray:6 4"/>` + tx(14, Y(ev.budget) - 5, 'Budget ' + R(ev.budget), { a: 'start' });
        svg += `<line x1="14" y1="110" x2="306" y2="110" style="stroke:var(--fog);stroke-width:1.5"/>`;
        if (start && start > keys[0] && start <= lastK) { svg += `<line x1="${X(start).toFixed(1)}" y1="14" x2="${X(start).toFixed(1)}" y2="110" style="stroke:var(--fog);stroke-width:1.5;stroke-dasharray:2 3"/>` + tx(X(start) + 3, 26, 'Trip starts', { a: 'start' }); }
        const line = pts.map(p => X(p.k).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ');
        svg += `<polygon points="${X(pts[0].k).toFixed(1)},110 ${line} ${X(cur.k).toFixed(1)},110" fill="#0284c7" fill-opacity="0.12"/><polyline points="${line}" fill="none" stroke="#0284c7" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
        if (proj) svg += `<polyline points="${X(cur.k).toFixed(1)},${Y(cur.v).toFixed(1)} ${X(proj.k).toFixed(1)},${Y(proj.v).toFixed(1)}" fill="none" stroke="${FUEL}" stroke-width="2.5" stroke-dasharray="3 5" stroke-linecap="round"/><circle cx="${X(proj.k).toFixed(1)}" cy="${Y(proj.v).toFixed(1)}" r="5" fill="${FUEL}" style="stroke:var(--card);stroke-width:2"/>` + tx(Math.min(X(proj.k), 306), Y(proj.v) - 9, 'about ₹' + K(proj.v), { a: 'end', c: 'var(--ink)' });
        svg += `<circle cx="${X(cur.k).toFixed(1)}" cy="${Y(cur.v).toFixed(1)}" r="5" fill="#0284c7" style="stroke:var(--card);stroke-width:2"/>` + tx(X(cur.k), Y(cur.v) - 9, '₹' + K(cur.v) + (proj ? ' now' : ''), { c: 'var(--ink)' });
        svg += tx(14, 128, _plDM(keys[0]), { a: 'start' }) + tx(X(lastK) > 280 ? 306 : X(lastK), 128, _plDM(lastK), { a: X(lastK) > 280 ? 'end' : 'middle' });
        let chip = '';
        const cmp = (v) => ev.budget > 0 ? (ev.budget >= v ? `${R(ev.budget - v)} under the ${R(ev.budget)} budget` : `${R(v - ev.budget)} over the ${R(ev.budget)} budget`) : '';
        if (proj) { const over = ev.budget > 0 && proj.v > ev.budget; chip = `On pace for about ${R(proj.v)}${ev.budget > 0 ? ', ' + cmp(proj.v) : ''}`; var bad = over; }
        else if (ev.budget > 0) { const over = cur.v > ev.budget; chip = `${R(cur.v)} spent, ${cmp(cur.v)}`; var bad = over; }
        const aria = 'Running total from ' + _plDM(keys[0]) + ' to ' + _plDM(cur.k) + ' reaches ' + R(cur.v) + (proj ? ', projected ' + R(proj.v) + ' by ' + _plDM(proj.k) : '') + (ev.budget > 0 ? ', budget ' + R(ev.budget) : '');
        return `<div class="ins-card"><div class="ins-card-title">${ev.budget > 0 ? 'SPEND VS BUDGET' : 'RUNNING TOTAL'}</div><svg width="100%" viewBox="0 0 320 136" role="img" aria-label="${esc(aria)}">${svg}</svg>${chip ? `<div style="margin-top:6px;padding:7px 10px;border-radius:10px;font-size:12px;font-weight:700;background:${bad ? 'rgba(220,38,38,.10)' : 'var(--tealL)'};color:${bad ? 'var(--err)' : 'var(--tealD)'}">${esc(chip)}</div>` : ''}${proj ? `<div class="ev-sub" style="margin-top:6px">Projection = your pace on trip days so far (${R(proj.per)} a day) carried to ${esc(_plDM(proj.k))}.</div>` : ''}</div>`;
      }

      function chartsHTML(ev) {
        const m = model(ev);
        if (m.sp.length < 2 || !(m.total > 0)) return '<div class="ins-card"><div class="ins-card-title">CHARTS</div><div class="ev-sub">Add a few spends and the charts appear here.</div></div>';
        return donut(ev, m) + dayBars(ev, m) + burn(ev, m);
      }

      // tab chip
      const tb0 = APP._evTabBar;
      APP._evTabBar = function (ev) {
        const h = tb0.apply(this, arguments);
        return h.replace(/<\/div>$/, `<div class="ev-chip${S.evTab === 'charts' ? ' on' : ''}" data-evtab="charts">Charts</div></div>`);
      };
      const rEv0 = APP.r_event;
      APP.r_event = function () {
        const r = rEv0.apply(this, arguments);
        try {
          const ev = _evById(S.eventId), el = document.getElementById('evBody');
          if (ev && el && S.evTab === 'charts') {
            el.innerHTML = this._evTabBar(ev) + chartsHTML(ev);
            this._planBind(el);
            el.querySelectorAll('[data-ck]').forEach(c => { c.onclick = () => APP.chartTag(c.dataset.ck); });
          }
        } catch (x) { console.warn('[charts]', x); }
        return r;
      };
      APP.chartTag = function (k) { S.evTab = 'spends'; S.evTagFor = S.eventId; S.evTagF = k; this.r_event(); const sb = document.querySelector('#sEvent .scr-body'); if (sb) sb.scrollTop = 0; };
      window.EVCHARTS = { model, chartsHTML };
    })();
