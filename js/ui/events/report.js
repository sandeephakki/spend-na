    // v6.28: colourful printable report for any trip or event. Print / PDF builds it into #rpt.
    (function () {
      const COL = ['#0284c7', '#7c3aed', '#16a34a', '#d97706', '#db2777', '#0d9488', '#dc2626', '#4f46e5', '#ea580c', '#64748b', '#a8a29e'];
      const R = v => '₹' + (Math.round(v * 100) / 100).toLocaleString('en-IN');
      const sum = a => a.reduce((x, t) => x + (+t.amount || 0), 0);
      const yr = t => String(t.month || '').split(' ')[1] || '';
      const when = t => Date.parse(t.date + ' ' + yr(t)) || 0;
      const P = (d, c) => `<path d="${d}" fill="${c}"/>`, O = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
      // [words to look for, drawing, caption]
      const ART = [
        [/temple|darshan|mandir|church|mosque|dargah/i, P('M30 66V44h60v22z', '#d97706') + P('M40 44q4-26 20-32q16 6 20 32z', '#f59e0b') + P('M60 2v12h-2V2l14 4-12 4z', '#dc2626') + P('M53 66V54q7-9 14 0v12z', '#7c2d12'), 'Darshan'],
        [/kutch|desert|camel/i, O(98, 16, 9, '#fbbf24') + P('M25 44q8-2 12-8q8-16 18 0q8-14 18 2l8-18q8-6 12 2l-8 2-6 24q-6 6-12 4v16h-4V52H45v16h-4V50q-8 0-12 8z', '#92400e'), 'Desert'],
        [/statue|fort\b|palace|monument|museum/i, P('M34 66l8-18h36l8 18z', '#94a3b8') + P('M52 48l4-28h8l4 28z', '#a16207') + O(60, 15, 5, '#a16207'), 'Landmark'],
        [/beach|\bsea\b|goa|island|boat|rameshwaram|kanyakumari/i, O(88, 20, 10, '#fbbf24') + P('M8 52q13-10 26 0t26 0t26 0t26 0v14H8z', '#0284c7'), 'By the sea'],
        [/safari|\bzoo\b|forest|\bhill|trek|falls/i, P('M20 66l28-44 28 44z', '#15803d') + P('M56 66l22-34 22 34z', '#22c55e'), 'Outdoors'],
        [/birthday|wedding|party|festival|pooja|puja|function/i, P('M32 66V42h56v24z', '#db2777') + P('M32 42h56v8H32z', '#fbcfe8') + P('M58 42V22h4v20z', '#7c3aed') + O(60, 16, 5, '#f59e0b'), 'Celebration'],
      ];
      const CAR = P('M22 58V46l8-2 12-14h34l14 14 10 3v11z', '#0284c7') + P('M46 34h13v10H37zM63 34h11l10 10H63z', '#e0f2fe') + O(40, 58, 8, '#1b2236') + O(82, 58, 8, '#1b2236');
      const CAL = P('M34 16h52v50H34z', '#7c3aed') + P('M38 30h44v32H38z', '#ede9fe') + P('M46 38h8v8h-8zM66 38h8v8h-8zM46 50h8v8h-8z', '#7c3aed');
      function art(ev, text) {
        const hit = ART.find(a => a[0].test(text)), trip = ev.type === 'trip';
        return `<figure><svg viewBox="0 0 120 74"><rect y="66" width="120" height="6" rx="3" fill="#cbd2dc"/>${hit ? hit[1] : trip ? CAR : CAL}</svg><figcaption>${hit ? hit[2] : trip ? 'On the road' : 'Event day'}</figcaption></figure>`;
      }
      const kpi = a => '<div class="rk">' + a.filter(Boolean).map(([l, v, s], i) => `<div style="background:${COL[i]}"><small>${l}</small><b>${v}</b><span>${s || ''}</span></div>`).join('') + '</div>';
      const row = (l, v, pct, bar) => `<div class="rb"><div><span>${l}</span><b>${v}</b></div><div class="rt" style="width:${Math.max(1, pct)}%">${bar}</div></div>`;

      // Stays in the order you stayed: plan dates first, and paid spends matched to each hotel by name.
      const ISSTAY = t => (t.tags || []).some(g => /^(hotel-room|lodging|room|stay)$/i.test(g));
      // spelling-tolerant words: Gandhidam = Gandhidham, Hubbali = Hubballi
      const words = s => String(s || '').toLowerCase().replace(/([bcdgjkpt])h/g, '$1').replace(/(.)\1+/g, '$1').split(/[^a-z]+/).filter(w => w.length > 3 && !/^(hotel|lodge|rent|days|stay|room|same)/.test(w));
      const day = d => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      function stays(ev, S) {
        const left = S.filter(t => ISSTAY(t) || t.planDay), list = [];
        let last = null;
        [...((ev.plan && ev.plan.days) || [])].sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(d => {
          const s = d.stay || {};
          if (s.same && last) { last.to = d.date; return; }
          if (!s.name && !(+s.cost > 0)) { last = null; return; }
          last = { from: d.date, to: d.date, id: d.id, name: s.name || d.route, cost: +s.cost || 0, paid: 0, key: words(s.name) };
          list.push(last);
        });
        const take = (x, test) => { for (let i = left.length - 1; i >= 0; i--) if (test(left[i])) { x.paid += +left[i].amount || 0; left.splice(i, 1); } };
        list.forEach(x => take(x, t => t.planDay === x.id));
        list.forEach(x => take(x, t => words(t.merchant).some(w => x.key.includes(w))));
        for (let i = list.length - 1; i >= 0; i--) if (!list[i].cost && !list[i].paid) list.splice(i, 1); // travel-only days
        if (!list.length && !left.length) return '';
        const amt = v => v ? R(v) : '–';
        const rows = list.map(x => `<tr><td>${day(x.from)}${x.to !== x.from ? ' – ' + day(x.to) : ''}</td><td>${esc(x.name)}</td><td class="n">${amt(x.cost)}</td><td class="n">${amt(x.paid)}</td></tr>`)
          .concat(left.map(t => `<tr><td>${esc(t.date)}<br><small>paid on</small></td><td>${esc(t.merchant || 'Stay')}</td><td class="n">–</td><td class="n">${R(+t.amount || 0)}</td></tr>`)).join('');
        const planned = list.reduce((a, x) => a + x.cost, 0), paid = list.reduce((a, x) => a + x.paid, 0) + sum(left);
        return `<h2>Stays</h2><table class="g"><tr><th>Stay date</th><th>Hotel</th><th class="n">Planned</th><th class="n">Paid</th></tr>${rows}<tr><th colspan="2">Total</th><th class="n">${amt(planned)}</th><th class="n">${amt(paid)}</th></tr></table>`;
      }

      function build(ev) {
        const S = (ev.spends || []).filter(t => !_evIsPersonalSpend(t)).sort((a, b) => when(a) - when(b));
        const total = sum(S), fx = _evFuelCalc(ev);
        const cat = t => _evHasFuelTag(t) ? 'Fuel' : ((t.tags || []).find(g => g !== ev.tag) || 'Others');
        const by = {}; S.forEach(t => { by[cat(t)] = (by[cat(t)] || 0) + (+t.amount || 0); });
        const cats = Object.keys(by).sort((a, b) => by[b] - by[a]), colour = c => COL[cats.indexOf(c) % COL.length];
        const days = {}; S.forEach(t => { const k = t.date + ' ' + yr(t); (days[k] = days[k] || []).push(t); });
        const keys = Object.keys(days), top = Math.max(1, ...keys.map(k => sum(days[k])));
        const planDays = (ev.plan && ev.plan.days) || [];
        let at = 0;
        const donut = cats.map(c => { const p = total ? by[c] / total * 100 : 0, s = `<circle r="60" cx="80" cy="80" fill="none" stroke="${colour(c)}" stroke-width="28" pathLength="100" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${-at}" transform="rotate(-90 80 80)"/>`; at += p; return s; }).join('');
        const range = keys.length ? keys[0] + (keys.length > 1 ? ' – ' + keys[keys.length - 1] : '') : '';
        let h = `<header><div>${ev.type === 'trip' ? 'TRIP' : 'EVENT'} EXPENSES REPORT</div><h1>${esc(ev.name)}</h1><div>${range}${fx && fx.distance ? ' · ' + fx.distance.toLocaleString('en-IN') + ' km' : ''}</div></header>`;
        h += kpi([['Total spent', R(total), S.length + ' spends'],
          +ev.budget > 0 && [total > ev.budget ? 'Over budget' : 'Budget left', R(Math.abs(ev.budget - total)), 'of ' + R(+ev.budget)],
          fx && fx.tripPerKm && ['Cost per km', '₹' + fx.tripPerKm.toFixed(2), 'all spends'],
          fx && fx.mileage ? ['Mileage', fx.mileage.toFixed(1) + ' km/l', fx.mileageSrc] : ['Per day', R(Math.round(total / (keys.length || 1))), keys.length + ' days with spends']]);
        const n = heads(ev);
        if (n) h += `<h2>Per person</h2><table class="g"><tr><th>Total cost</th><th>People</th><th>Cost per person</th></tr><tr><td>${R(total)}</td><td>${n}</td><td><b>${R(Math.round(total / n))}</b></td></tr></table>`;
        h += `<h2>Where the money went</h2><div class="rf"><svg viewBox="0 0 160 160">${donut}</svg><table>${cats.map(c => `<tr><td><i style="background:${colour(c)}"></i>${esc(c)}</td><td class="n">${R(by[c])}</td><td class="n">${total ? Math.round(by[c] / total * 100) : 0}%</td></tr>`).join('')}</table></div>`;
        h += '<h2>Day by day</h2>' + keys.map(k => row(k, R(sum(days[k])), sum(days[k]) / top * 100, cats.map(c => { const v = sum(days[k].filter(t => cat(t) === c)); return v ? `<i style="width:${v / sum(days[k]) * 100}%;background:${colour(c)}"></i>` : ''; }).join(''))).join('');
        if (window._rptCompare) h += window._rptCompare(ev);
        h += stays(ev, S);
        if (fx) {
          let prev = null;
          const fills = fx.fills.map((f, n) => {
            const leg = (fx.legs || []).find(l => l.toId === f.id), km = leg ? leg.km : (prev && f.odo ? f.odo - prev : 0);
            if (f.odo) prev = f.odo;
            return `<tr><td>${n + 1}</td><td>${esc(f.spend.date)}<br><small>${esc(f.spend.merchant || '')}</small></td><td>${f.odo ? f.odo.toLocaleString('en-IN') : '–'}</td><td>${km || '–'}</td><td>${f.litres ? f.litres.toFixed(2) : '–'}</td><td>${f.litres ? (f.amount / f.litres).toFixed(2) : '–'}</td><td class="n">${R(f.amount)}</td><td><b>${leg ? leg.kmpl.toFixed(1) : '–'}</b></td></tr>`;
          }).join('');
          h += '<section><h2>Fuel and driving</h2>' + kpi([['Fuel', R(fx.spent), fx.count + ' fills'], ['Litres', fx.litres.toFixed(1) + ' L', fx.pricePerL ? 'avg ₹' + fx.pricePerL.toFixed(1) + '/L' : ''], fx.fuelPerKm && ['Fuel cost per km', '₹' + fx.fuelPerKm.toFixed(2), '']]);
          if ((fx.legs || []).length) { const m = Math.max(...fx.legs.map(l => l.kmpl)); h += '<h2>Mileage by stretch</h2>' + fx.legs.map((l, i) => row('Stretch ' + (i + 1) + ' · ' + l.km + ' km', l.kmpl.toFixed(1) + ' km/l', l.kmpl / m * 100, `<i style="width:100%;background:${l.kmpl >= fx.mileage ? '#16a34a' : '#d97706'}"></i>`)).join(''); }
          h += `<h2>Every refuel</h2><table class="g"><tr><th>No.</th><th>Date, place</th><th>Odometer</th><th>km</th><th>Litres</th><th>₹/L</th><th>Paid</th><th>km/l</th></tr>${fills}</table></section>`;
        }
        h += '<section><h2>All spends</h2>' + keys.map(k => {
          const list = days[k], plan = planDays.find(d => d.date && Date.parse(d.date) && new Date(d.date).toDateString() === new Date(when(list[0])).toDateString());
          return `<div class="rd"><table class="g"><tr><th>${k}</th><th class="n">${R(sum(list))}</th></tr>${list.map(t => `<tr><td><i style="background:${colour(cat(t))}"></i>${esc(t.merchant || cat(t))}${t.source === 'cash' ? ' <small>cash</small>' : ''}</td><td class="n">${R(+t.amount || 0)}</td></tr>`).join('')}</table>${art(ev, (plan ? plan.route + ' ' : '') + list.map(t => t.merchant).join(' '))}</div>`;
        }).join('') + '</section>';
        const slug = s => String(s).trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
        const file = `Spendna_${ev.type === 'trip' ? 'Trip' : 'Event'}-Expenses_${slug(ev.name)}_${slug(keys[0] || '')}${keys.length > 1 ? '_to_' + slug(keys[keys.length - 1]) : ''}`;
        return { html: h, file: file.replace(/_+$/, '') };
      }

      // people the cost is for (you, family, friends): typed on the event screen, else the split members
      const heads = ev => (ev.people || []).length > 1 ? ev.people.reduce((s, p) => s + ((ev.covers || {})[p.id] || 1), 0) : +ev.travellers || 0;
      APP.evSetHeads = function (v) {
        const ev = _evList().find(e => e.id === S.eventId); if (!ev) return;
        const n = Math.min(500, Math.max(0, parseInt(v, 10) || 0));
        if (n) ev.travellers = n; else delete ev.travellers;
        _commitSave('Saved'); this.r_event();
      };
      const rv = APP.r_event;
      APP.r_event = function () {
        const r = rv.apply(this, arguments), el = document.getElementById('evBody');
        const ev = _evList().find(e => e.id === S.eventId);
        if (!el || !ev || (S.evTab && S.evTab !== 'spends') || el.querySelector('#evHeads')) return r;
        const n = heads(ev), total = sum((ev.spends || []).filter(t => !_evIsPersonalSpend(t)));
        const card = `<div class="ins-card"><label class="s-lbl" for="evHeads">PEOPLE THIS COST IS FOR (INCLUDE YOURSELF)</label><input class="s-in" id="evHeads" type="number" inputmode="numeric" min="1" max="500" value="${n || ''}" placeholder="e.g. 4" onchange="APP.evSetHeads(this.value)">${n ? `<div class="ev-tagtot"><span>Per person</span><b>${R(Math.round(total / n))}</b></div>` : ''}</div>`;
        if (el.firstElementChild) el.firstElementChild.insertAdjacentHTML('afterend', card); else el.innerHTML = card;
        return r;
      };

      window._rptPrint = function (html, file) {
        const title = document.title;
        let el = document.getElementById('rpt');
        if (!el) { el = document.createElement('div'); el.id = 'rpt'; document.body.appendChild(el); }
        el.innerHTML = html; document.title = file; document.body.classList.add('rp');
        // cleared on the next touch, not on a timer: phones build the preview after print() returns
        const done = () => { document.title = title; document.body.classList.remove('rp'); el.innerHTML = ''; };
        setTimeout(() => document.addEventListener('pointerdown', done, { once: true }), 500);
        try { window.print(); } catch (e) { toast('Print not available'); }
      };
      APP.evPrint = function () {
        const ev = _evList().find(e => e.id === S.eventId);
        if (!ev) { toast('Open an event first'); return; }
        const r = build(ev); window._rptPrint(r.html, r.file);
      };
    })();
