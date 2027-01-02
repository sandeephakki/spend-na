    // v7.0 trip planner: hotel link, copy/call, vehicle, who pays, plan report, planned vs actual.
    (function () {
      const ev0 = id => _evList().find(e => e.id === (id || S.eventId));
      const R = v => '₹' + Math.round(v).toLocaleString('en-IN');
      const num = v => +String(v || '').replace(/,/g, '') || 0;
      const days = ev => [...((ev.plan && ev.plan.days) || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
      const nice = d => d ? new Date(d).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }) : '';
      const web = u => /^https?:\/\//i.test(u || '') ? u : '';
      const heads = ev => (ev.people || []).length > 1 ? ev.people.reduce((s, p) => s + ((ev.covers || {})[p.id] || 1), 0) : +ev.travellers || 0;
      // [key, label, type]
      const V = [['name', 'Vehicle'], ['number', 'Vehicle number'], ['mileage', 'Mileage km/l', 'decimal'], ['price', 'Fuel price ₹/L', 'decimal'], ['driver', 'Driver name'], ['phone', 'Driver phone', 'tel'], ['fee', 'Driver fee ₹ (total)', 'decimal'], ['tolls', 'Tolls / FASTag ₹', 'decimal'], ['perDay', 'Food and other ₹ per day', 'decimal'], ['insurance', 'Insurance valid till', 'date'], ['puc', 'PUC valid till', 'date']];
      function estimate(ev) {
        const v = ev.vehicle || {}, st = _planStats(ev), pv = _planVsActual(ev);
        const mil = num(v.mileage) || pv.mileage, price = num(v.price) || pv.price;
        const fuel = mil && price ? st.km / mil * price : 0;
        const items = [['Stays', st.booked], ['Fuel', fuel], ['Driver', num(v.fee)], ['Tolls', num(v.tolls)], ['Food and other', num(v.perDay) * st.n]];
        return { items, total: items.reduce((s, i) => s + i[1], 0), km: st.km, n: st.n, mil, price, fuel, stays: st.booked };
      }
      const table = (h, rows) => `<table class="g">${h ? '<tr>' + h.map(x => `<th>${x}</th>`).join('') + '</tr>' : ''}${rows.map(r => '<tr>' + r.map(x => `<td>${x}</td>`).join('') + '</tr>').join('')}</table>`;
      const payers = (ev, total) => { const n = heads(ev); return (ev.people || []).length > 1 && n ? table(['Who pays', 'For people', 'Share'], ev.people.map(p => { const c = (ev.covers || {})[p.id] || 1; return [esc(p.name), c, R(total / n * c)]; })) : ''; };

      APP.evSaveVehicle = function () {
        const ev = ev0(); if (!ev) return;
        ev.vehicle = {}; V.forEach(([k]) => { const x = document.getElementById('pv_' + k).value.trim(); if (x) ev.vehicle[k] = x; });
        ev.covers = ev.covers || {}; document.querySelectorAll('[data-cover]').forEach(i => { ev.covers[i.dataset.cover] = Math.max(1, parseInt(i.value, 10) || 1); });
        _commitSave('Saved'); this.r_event();
      };
      APP.evCopyStay = function (dayId) {
        const d = days(ev0()).find(x => x.id === dayId), s = d.stay;
        const text = [s.name, s.address, s.contact && 'Contact: ' + s.contact, s.phone, web(s.link)].filter(Boolean).join('\n');
        navigator.clipboard.writeText(text).then(() => toast('Copied'), () => toast('Copy not available'));
      };
      const edit = APP.planEdit;
      APP.planEdit = function (evId, dayId) {
        const r = edit.apply(this, arguments), note = document.getElementById('plNt');
        const d = dayId && days(ev0(evId)).find(x => x.id === dayId);
        if (note) note.insertAdjacentHTML('beforebegin', `<label class="s-lbl" for="plLink">HOTEL LINK (PASTE)</label><input class="s-in" id="plLink" type="url" maxlength="500" value="${esc((d && d.stay && d.stay.link) || '')}">`);
        return r;
      };
      const save = APP.planSave;
      APP.planSave = function (evId, dayId) {
        const link = (document.getElementById('plLink') || {}).value, before = days(ev0(evId)).map(d => d.id);
        const r = save.apply(this, arguments);
        const d = days(ev0(evId)).find(x => dayId ? x.id === dayId : !before.includes(x.id));
        if (d && d.stay && link !== undefined && (d.stay.link || '') !== link.trim()) { d.stay.link = link.trim(); _commitSave('Day saved'); this.r_event(); }
        return r;
      };
      const rv = APP.r_event;
      APP.r_event = function () {
        const r = rv.apply(this, arguments), el = document.getElementById('evBody'), ev = ev0();
        if (!el || !ev || S.evTab !== 'plan' || el.querySelector('#plnBox')) return r;
        const v = ev.vehicle || {}, e = estimate(ev), n = heads(ev);
        const book = days(ev).filter(d => d.stay && !d.stay.same && d.stay.name).map(d => {
          const s = d.stay, tel = String(s.phone || '').replace(/[^\d+]/g, '');
          return `<div class="pl-bk"><b>${esc(s.name)}</b><small>${nice(d.date)}${s.address ? ' · ' + esc(s.address) : ''}</small><div><button class="ev-btn ev-btn-ghost" onclick="APP.evCopyStay('${esc(d.id)}')">Copy</button>${tel ? `<a class="ev-btn ev-btn-ghost" href="tel:${tel}">Call</a>` : ''}${web(s.link) ? `<a class="ev-btn ev-btn-ghost" target="_blank" rel="noopener" href="${esc(s.link)}">Open link</a>` : ''}</div></div>`;
        }).join('');
        const inp = ([k, l, t]) => `<div><label class="s-lbl" for="pv_${k}">${l}</label><input class="s-in" id="pv_${k}" type="${t === 'date' || t === 'tel' ? t : 'text'}" inputmode="${t === 'decimal' ? 'decimal' : 'text'}" value="${esc(v[k] || '')}"></div>`;
        const cover = (ev.people || []).length > 1 ? ev.people.map(p => `<div><label class="s-lbl">${esc(p.name)} pays for (people)</label><input class="s-in" data-cover="${esc(p.id)}" type="number" min="1" value="${(ev.covers || {})[p.id] || 1}"></div>`).join('') : '';
        el.insertAdjacentHTML('beforeend', `<div id="plnBox">
          <div class="ins-card"><div class="ins-card-title">COST ESTIMATE</div>${e.items.filter(i => i[1]).map(i => `<div class="ev-kv"><span>${i[0]}</span><b>${R(i[1])}</b></div>`).join('')}<div class="ev-tagtot"><span>Trip estimate${n ? ' · ' + R(e.total / n) + ' per person' : ''}</span><b>${R(e.total)}</b></div>${payers(ev, e.total)}
            <div class="ev-actions"><button class="ev-btn ev-btn-ghost" onclick="APP.planPdf(true)">Trip Plan report</button><button class="ev-btn ev-btn-ghost" onclick="APP.planPdf(false)">Trip Plan without costs</button></div></div>
          <div class="ins-card"><div class="ins-card-title">VEHICLE, DRIVER AND PAYERS</div><div class="pl-grid">${V.map(inp).join('')}${cover}</div><button class="ev-btn ev-btn-ghost" onclick="APP.evSaveVehicle()">Save details</button></div>
          ${book ? `<div class="ins-card"><div class="ins-card-title">BOOKINGS</div>${book}</div>` : ''}</div>`);
        return r;
      };
      // new event: plan first, or skip
      const form = APP.evSaveForm;
      APP.evSaveForm = function (id) {
        const before = _evList().map(e => e.id), r = form.apply(this, arguments);
        const ev = !id && _evList().find(e => !before.includes(e.id));
        if (ev) setTimeout(() => this.om('Plan it first?', 'Add days, stays and vehicle to see the cost before you go.', [{ l: 'Skip', c: 'mb-nil', a: () => this.cm() }, { l: 'Plan', c: 'mb-ok', a: () => { this.cm(); ev.type = 'trip'; S.eventId = ev.id; S.evTab = 'plan'; _commitSave('Planning'); this.evOpen(ev.id); this.evTab('plan'); } }]), 300);
        return r;
      };

      APP.planPdf = function (full) {
        const ev = ev0(), e = estimate(ev), n = heads(ev), v = ev.vehicle || {}, list = days(ev);
        if (!list.length) { toast('Add the days first'); return; }
        const lessons = _evList().flatMap(x => ((x.learn && x.learn.lessons) || []).map(l => l.title)).filter(Boolean);
        let h = `<header><div>TRIP PLAN</div><h1>${esc(ev.name)}</h1><div>${nice(list[0].date)} – ${nice(list[list.length - 1].date)} · ${e.n} days · ${e.km.toLocaleString('en-IN')} km</div></header>`;
        if (full) h += `<h2>What it will cost</h2>${table(['Item', 'Estimate'], [...e.items.map(i => [i[0], i[1] ? R(i[1]) : 'not entered']), ['<b>Total</b>', `<b>${R(e.total)}</b>`], ...(n ? [['<b>Per person</b> (' + n + ')', `<b>${R(e.total / n)}</b>`]] : [])])}${e.fuel ? `<p>Fuel: ${e.km} km at ${e.mil.toFixed(1)} km/l and ₹${e.price.toFixed(1)}/L.</p>` : ''}${payers(ev, e.total)}`;
        if (v.name || v.driver) h += `<h2>Vehicle and driver</h2>${table(['Vehicle', 'Number', 'Driver'], [[esc(v.name || '–'), esc(v.number || '–'), esc(v.driver || '–') + (full && v.phone ? ' · ' + esc(v.phone) : '')]])}`;
        h += '<h2>Day by day</h2>' + list.map((d, i) => {
          const s = d.stay && !d.stay.same ? d.stay : null;
          const stay = s && s.name ? `<b>${esc(s.name)}</b>${s.status === 'tobook' ? ' <small>(to book)</small>' : ''}${s.address ? '<br>' + esc(s.address) : ''}${full && s.phone ? `<br><a href="tel:${esc(String(s.phone).replace(/[^\d+]/g, ''))}">Call ${esc(s.contact || '')} ${esc(s.phone)}</a>` : ''}${full && web(s.link) ? `<br><a href="${esc(s.link)}">Hotel link</a>` : ''}${full && +s.cost ? `<br>${R(+s.cost)} · paid ${R(+s.advance || 0)} · due ${R(s.cost - (+s.advance || 0))}` : ''}` : d.stay && d.stay.same ? 'Same hotel' : '–';
          return `<div class="rd">${table(['Day ' + (i + 1) + ' · ' + nice(d.date), esc(d.route || '')], [[`${d.km ? d.km + ' km<br>' : ''}${esc(d.start || '')}${d.halt ? ' – ' + esc(d.halt) : ''}`, stay], ...(d.notes ? [['Plan', esc(d.notes)]] : [])])}</div>`;
        }).join('');
        if (lessons.length) h += `<h2>Remember from past trips</h2>${table(null, [...new Set(lessons)].map(t => ['☐', esc(t)]))}`;
        window._rptPrint(h, `Spendna_Trip-Plan${full ? '' : '-No-Costs'}_${ev.name.trim().replace(/[^\p{L}\p{N}]+/gu, '-')}_${list[0].date}`);
      };

      // second report: how it went against the plan, and what to do next time
      window._rptCompare = function (ev) {
        if (!days(ev).length) return '';
        const e = estimate(ev), pv = _planVsActual(ev), fx = _evFuelCalc(ev), total = sum(ev), other = total - pv.fuelActual - pv.staysPaid;
        const planOther = e.total - e.stays - e.fuel, drive = pv.drivenKm, mil = fx && fx.mileage;
        const rows = [['Distance (km)', e.km, drive], ['Mileage (km/l)', e.mil, mil], ['Stays ₹', e.stays, pv.staysPaid], ['Fuel ₹', e.fuel, pv.fuelActual], ['Other ₹', planOther, other], ['Total ₹', e.total, total]];
        const f = x => x ? (Math.round(x * (Math.abs(x) < 100 ? 10 : 1)) / (Math.abs(x) < 100 ? 10 : 1)).toLocaleString('en-IN') : '–';
        const first = fx && fx.fills.find(x => x.full && x.odo);
        const tips = [];
        if (e.km && drive > e.km * 1.05) tips.push(`You drove ${f(drive - e.km)} km more than planned. Add about ${Math.round((drive / e.km - 1) * 100)}% extra distance next time.`);
        if (e.mil && mil && mil < e.mil * 0.97) tips.push(`Plan fuel at ${mil.toFixed(1)} km/l, and check tyres and service before leaving.`);
        if (e.stays && pv.staysPaid > e.stays * 1.03) tips.push(`Stays cost ${R(pv.staysPaid - e.stays)} extra. Confirm final rates in writing when booking.`);
        if (!planOther && other > 0) tips.push(`Food and other spends were not planned. Keep about ${R(other / (e.n || 1))} per day next time.`);
        else if (planOther && other > planOther * 1.1) tips.push(`Other spends crossed the plan by ${R(other - planOther)}. Set a daily limit.`);
        const open = days(ev).filter(d => d.stay && d.stay.status === 'tobook' && !d.stay.same).length;
        if (open) tips.push(`${open} stay(s) were still marked to book. Book all stays before leaving.`);
        if (e.total && total > e.total) tips.push(`Keep a buffer of about ${Math.round((total / e.total - 1) * 100)}% over the estimate.`);
        const lessons = ((ev.learn && ev.learn.lessons) || []).map(l => [esc(l.title || ''), esc(l.note || '')]);
        return `<h2>Planned vs actual</h2>${table(['', 'Planned', 'Actual', 'Difference'], rows.map(([l, p, a]) => [l, f(p), f(a), p && a ? (a > p ? '+' : '') + f(a - p) : '–']))}${first ? `<p>Actual fuel includes the first full tank (${R(first.amount)}), filled before the trip distance started.</p>` : ''}${tips.length ? `<h2>Suggestions for next trip</h2>${table(null, tips.map(t => [t]))}` : ''}${lessons.length ? `<h2>Your lessons</h2>${table(null, lessons)}` : ''}`;
      };
      function sum(ev) { return (ev.spends || []).filter(t => !_evIsPersonalSpend(t)).reduce((s, t) => s + (+t.amount || 0), 0); }
    })();
