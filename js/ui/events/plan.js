    // ════════════════════════════════════════════════════════════════
    //  UI — js/ui/events/plan.js  (v7.3)
    //  Plan tab on the event screen: day cards, day detail, add/edit, import,
    //  pay balance / record advance (creates real event spends), plan vs actual.
    //  Loads AFTER js/ui/events/events.js. Logic: js/bal/events/plan.js.
    // ════════════════════════════════════════════════════════════════

    const _plR = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN');
    const _plTel = p => String(p || '').replace(/[^\d+]/g, '');

    function _plChip(ev, d) {
      const s = d.stay;
      if (!s) return { t: 'travel', c: 'trav' };
      if (s.same) return { t: 'same hotel', c: 'trav' };
      if (s.status === 'tobook') return { t: 'to book', c: 'wait' };
      if (_planHasMoney(d) && _planDue(ev, d) === 0) return { t: 'paid', c: 'ok' };
      if (+s.advance > 0) return { t: _plR(s.advance) + ' paid', c: 'ok' };
      return { t: 'booked', c: 'ok' };
    }

    Object.assign(APP, {
      _evTabBar(ev) {
        const t = S.evTab || 'spends', n = ((ev.plan && ev.plan.days) || []).length;
        return `<div class="ev-chiprow" style="margin:0 0 12px"><div class="ev-chip${t === 'spends' ? ' on' : ''}" data-evtab="spends">Spends</div><div class="ev-chip${t === 'plan' ? ' on' : ''}" data-evtab="plan">Plan${n ? ' (' + n + ' days)' : ''}</div></div>`;
      },
      evTab(t) { S.evTab = t; this.r_event(); const sb = document.querySelector('#sEvent .scr-body'); if (sb) sb.scrollTop = 0; },
      _planBind(el) {
        el.querySelectorAll('[data-evtab]').forEach(c => { c.onclick = () => APP.evTab(c.dataset.evtab); });
      },

      // ───────── the Plan tab ─────────
      _planView(ev) {
        const closed = _evClosed(ev), days = _planDays(ev), id = esc(ev.id);
        if (!days.length) {
          return `<div class="ins-card"><div class="ins-card-title">TRIP PLAN</div><div class="ev-sub" style="margin-bottom:12px">Keep your day-by-day plan here: route, km, hotel with phone, advance and balance. Paying a balance adds a real spend to this event.</div>
            ${closed ? '' : `<button class="ev-btn" style="width:100%" onclick="APP.planEdit('${id}')">+ Add a day</button><button class="ev-btn ev-btn-ghost" style="width:100%;margin:0" onclick="APP.planImport('${id}')">Import from Excel or CSV</button>`}</div>`;
        }
        const st = _planStats(ev), pv = _planVsActual(ev), today = _plISO(new Date());
        const idx = days.findIndex(d => d.date === today);
        let todayHtml = '';
        if (idx >= 0) {
          const d = days[idx], s = d.stay && !d.stay.same ? d.stay : null;
          todayHtml = `<div class="ins-sharp" onclick="APP.planDay('${id}','${esc(d.id)}')" style="cursor:pointer"><div class="ins-sharp-label">◈ TODAY · DAY ${idx + 1} OF ${days.length}</div><div class="ins-sharp-text">${esc(d.route || 'Plan')}${d.km ? ' · ' + Math.round(d.km) + ' km' : ''}${s && s.name ? '<br>' + esc(s.name) : ''}</div></div>`;
        }
        const unrec = st.advUnrecorded.length ? `<div class="ev-note"><div>${_plR(st.advUnrecorded.reduce((x, d) => x + (+d.stay.advance || 0), 0))} of advance is in the plan but not in your spends yet, so your account balance does not show it.</div>${closed ? '' : `<button class="ev-btn ev-btn-sm" onclick="APP.planRecordAdvances('${id}')">Record</button>`}</div>` : '';
        const tile = (v, l, sub, col) => `<div class="ins-stat"><div class="ins-stat-val">${v}</div><div class="ins-stat-lbl">${l}</div><div class="ins-stat-sub" style="color:${col || 'var(--slate)'}">${sub}</div></div>`;
        const tiles = `<div class="ins-stat-row">${tile(st.n + ' days', 'Plan', Math.round(st.km).toLocaleString('en-IN') + ' km', 'var(--teal)')}${tile(_plR(st.booked), 'Stays booked', st.toBook ? st.toBook + ' to book' : 'all booked', st.toBook ? 'var(--warn)' : 'var(--teal)')}</div>
          <div class="ins-stat-row">${tile(_plR(st.advance), 'Advance paid', 'in the plan')}${tile(_plR(st.due), 'Due at hotels', st.due === 0 && st.booked > 0 ? 'all paid' : 'balance', st.due === 0 && st.booked > 0 ? 'var(--teal)' : 'var(--slate)')}</div>`;
        const kv = (k, v) => `<div class="ev-kv"><span>${k}</span><b>${v}</b></div>`;
        const km = Math.round;
        const pvRows = [
          kv('Stays', `${_plR(pv.staysPlanned)} planned · ${_plR(pv.staysPaid)} paid`),
          kv('Distance', `${km(pv.plannedKm).toLocaleString('en-IN')} km planned · ${pv.drivenKm > 0 ? km(pv.drivenKm).toLocaleString('en-IN') + ' km driven' : 'odometer not set'}`),
          kv('Fuel', `${pv.fuelEst > 0 ? 'about ' + _plR(pv.fuelEst) + ' est' : 'no estimate'} · ${_plR(pv.fuelActual)} actual`),
          pv.fuelEst > 0 ? `<div class="ev-sub" style="margin:-2px 0 4px">Estimate = ${km(pv.plannedKm).toLocaleString('en-IN')} km ÷ ${esc(pv.veh || 'your vehicle')} average ${pv.mileage.toFixed(1)} km/l × ₹${pv.price.toFixed(0)}/L</div>` : (pv.fuelActual === 0 && pv.plannedKm > 0 ? `<div class="ev-sub" style="margin:-2px 0 4px">Add vehicle, odometer and litres on fuel fills to get an estimate.</div>` : ''),
          kv('Other spends', `${_plR(pv.other)}`),
          kv('Whole trip', `${pv.planTotal > 0 ? _plR(pv.planTotal) + ' plan' : 'no plan total'} · ${_plR(pv.total)} actual`),
          pv.perKm > 0 ? kv('Cost per km', '₹' + pv.perKm.toFixed(2)) : '',
        ].join('');
        const rows = days.map((d, i) => {
          const s = d.stay, ch = _plChip(ev, d);
          const hotel = s ? (s.same ? 'Same hotel' : (s.name || 'Hotel to book')) : (d.notes ? d.notes.slice(0, 28) : '');
          const amt = _planHasMoney(d) ? _plR(s.cost) : '—';
          return `<div class="ev-day" onclick="APP.planDay('${id}','${esc(d.id)}')"><div class="ev-dn">${esc(_plWd(d.date))}<b>${esc(_plDM(d.date))}</b></div><div class="ev-dm"><div class="ev-dt">${esc(d.route || 'Day ' + (i + 1))}</div><div class="ev-ds">${d.km ? Math.round(d.km) + ' km · ' : ''}${esc(hotel)}</div></div><div class="ev-da">${amt}<br><span class="ev-st ${ch.c}">${esc(ch.t)}</span></div></div>`;
        }).join('');
        return `${todayHtml}${tiles}${unrec}
          <div class="ins-card"><div class="ins-card-title">PLAN VS ACTUAL</div>${pvRows}</div>
          <div class="ins-card" style="padding-bottom:4px"><div class="ins-card-title">DAY BY DAY${closed ? '' : ' · TAP A DAY'}</div>${rows}</div>
          ${closed ? '' : `<div class="ev-actions"><button class="ev-btn ev-btn-ghost" onclick="APP.planEdit('${id}')">+ Add day</button><button class="ev-btn ev-btn-ghost" onclick="APP.planImport('${id}')">Import</button></div>`}`;
      },

      // ───────── day detail ─────────
      planDay(evId, dayId) {
        const ev = _evById(evId); if (!ev) return;
        const days = _planDays(ev), i = days.findIndex(d => d.id === dayId), d = days[i]; if (!d) return;
        const closed = _evClosed(ev), s = d.stay, real = s && !s.same;
        const kv = (k, v) => v ? `<div class="ev-kv"><span>${k}</span><b>${v}</b></div>` : '';
        let stayHtml = '';
        if (s) {
          const due = _planDue(ev, d), advRec = _planSpend(ev, s.advanceSpendId), balRec = _planSpend(ev, s.balanceSpendId);
          const call = real && s.phone ? `<a class="ev-call" href="tel:${esc(_plTel(s.phone))}"><span aria-hidden="true">☎</span> Call${s.contact ? ' ' + esc(s.contact) : ''} · ${esc(s.phone)}</a>` : '';
          stayHtml = `<div class="s-lbl" style="margin-top:14px">STAY</div><div style="font-weight:800;font-size:14px;color:var(--ink)">${esc(s.same ? 'Same hotel as the day before' : (s.name || 'Hotel to be booked'))}</div>
            ${real && s.address ? `<div class="ev-sub" style="margin:2px 0 6px">${esc(s.address)}</div>` : ''}
            ${real ? kv('Check-in', esc(s.checkIn || '')) + kv('Check-out', esc(s.checkOut || '')) + (s.nights > 1 ? kv('Nights', String(s.nights)) : '') : ''}
            ${_planHasMoney(d) ? kv('Stay cost', _plR(s.cost)) + (+s.advance > 0 ? kv('Advance paid', _plR(s.advance) + (advRec ? '' : ' (not in spends)')) : '') + kv('Due at hotel', due > 0 ? _plR(due) : 'paid') : (real && s.status === 'tobook' ? '<div class="ev-sub">Still to be booked</div>' : '')}
            ${call}
            ${closed ? '' : (_planHasMoney(d) && s.status !== 'tobook' ? `<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">${+s.advance > 0 && !advRec ? `<button class="ev-btn ev-btn-ghost" style="margin:0;flex:1" onclick="APP.planPay('${esc(evId)}','${esc(dayId)}','advance')">Add advance ${_plR(s.advance)} as spend</button>` : ''}${due > 0 ? `<button class="ev-btn" style="margin:0;flex:1" onclick="APP.planPay('${esc(evId)}','${esc(dayId)}','balance')">Mark ${_plR(due)} paid, add as spend</button>` : ''}</div>` : '')}`;
        }
        safeModal(`Day ${i + 1} · ${_plWd(d.date)} ${_plDM(d.date)}`,
          `<div style="font-weight:800;font-size:15px;color:var(--ink)">${esc(d.route || '')}</div>
           <div class="ev-sub" style="margin-top:2px">${d.km ? Math.round(d.km) + ' km' : ''}${d.start ? ' · start ' + esc(d.start) : ''}${d.halt ? ' · halt ' + esc(d.halt) : ''}</div>
           ${stayHtml}
           ${d.notes ? `<div class="s-lbl" style="margin-top:14px">NOTES</div><div style="font-size:13px;color:var(--ink)">${esc(d.notes)}</div>` : ''}`,
          closed ? [{ l: 'Close', c: 'mb-nil', a: () => this.cm() }]
                 : [{ l: 'Close', c: 'mb-nil', a: () => this.cm() }, { l: 'Edit day', c: 'mb-ok', a: () => { this.cm(); setTimeout(() => this.planEdit(evId, dayId), 60); } }]);
      },

      // ───────── pay advance / balance ─────────
      planPay(evId, dayId, kind) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const d = _planDays(ev).find(x => x.id === dayId); if (!d || !d.stay) return;
        const amt = kind === 'advance' ? +d.stay.advance : _planDue(ev, d);
        this.cm();
        setTimeout(() => safeModal(kind === 'advance' ? 'Add advance as spend' : 'Mark balance paid',
          `<div class="ev-sub">${esc(d.stay.name || 'Stay')} · becomes a spend in "${esc(ev.name)}" and reduces your account balance.</div>
           <div style="display:flex;gap:8px"><div style="flex:1;min-width:0"><label class="s-lbl" for="plPa">AMOUNT (₹)</label><input class="s-in" id="plPa" type="text" inputmode="decimal" maxlength="10" value="${esc(String(Math.round(amt)))}"></div><div style="flex:1;min-width:0"><label class="s-lbl" for="plPd">DATE PAID</label><input class="s-in" id="plPd" type="date" value="${esc(_plISO(new Date()))}"></div></div>
           <label class="s-lbl" for="plPs">PAID VIA</label><select class="s-in" id="plPs">${SRCS.map(x => `<option value="${esc(x.k)}"${x.k === (D.lastSrc || 'upi') ? ' selected' : ''}>${esc(x.l)}</option>`).join('')}</select>`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() }, { l: 'Add spend', c: 'mb-ok', a: () => this._planPaySave(evId, dayId, kind) }]), 60);
      },
      _planMkSpend(ev, d, kind, amount, iso, src) {
        const now = new Date(), pk = _parseISODate(iso);
        const t = { id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, timestamp: now.toISOString(), date: pk.date, time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), month: pk.month,
          merchant: `${d.stay.name || 'Stay'} (${kind})`, amount, bucket: 'necessary', source: src, tags: ['stay'], planDay: d.id, planKind: kind };
        if (_evIsTrip(ev)) { t.paidBy = ev.lastPaidBy || ev.people[0].id; t.split = 'all'; }
        _evTagEnsure(ev, t); recordTagUsage('stay'); recordTagUsage(_evTagOf(ev));
        ev.spends = [t, ...(ev.spends || [])];
        return t;
      },
      _planPaySave(evId, dayId, kind) {
        const ev = _evById(evId); if (!ev) return;
        const d = (ev.plan.days || []).find(x => x.id === dayId); if (!d) return;
        const amt = parseINR(document.getElementById('plPa')?.value || '0');
        if (!(amt > 0) || amt > MAX_AMT) { toast('Enter a valid amount'); return; }
        const t = this._planMkSpend(ev, d, kind, amt, document.getElementById('plPd')?.value, document.getElementById('plPs')?.value || 'upi');
        if (kind === 'advance') d.stay.advanceSpendId = t.id; else d.stay.balanceSpendId = t.id;
        _commitSave('Added to spends'); this.cm(); this.r_event();
      },
      planRecordAdvances(evId) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const list = _planStats(ev).advUnrecorded;
        safeModal('Record advances',
          `<div class="ev-sub">Adds ${list.length} spend${list.length === 1 ? '' : 's'} for advances already in the plan: ${list.map(d => esc(d.stay.name || 'Stay') + ' ' + _plR(d.stay.advance)).join(', ')}.</div>
           <div style="display:flex;gap:8px"><div style="flex:1;min-width:0"><label class="s-lbl" for="plAd">DATE PAID</label><input class="s-in" id="plAd" type="date" value="${esc(_plISO(new Date()))}"></div></div>
           <label class="s-lbl" for="plAs">PAID VIA</label><select class="s-in" id="plAs">${SRCS.map(x => `<option value="${esc(x.k)}"${x.k === (D.lastSrc || 'upi') ? ' selected' : ''}>${esc(x.l)}</option>`).join('')}</select>`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() }, { l: 'Record', c: 'mb-ok', a: () => {
            const iso = document.getElementById('plAd')?.value, src = document.getElementById('plAs')?.value || 'upi';
            list.forEach(d => { const dd = ev.plan.days.find(x => x.id === d.id); const t = this._planMkSpend(ev, dd, 'advance', +dd.stay.advance, iso, src); dd.stay.advanceSpendId = t.id; });
            _commitSave(list.length + ' advance' + (list.length === 1 ? '' : 's') + ' recorded'); this.cm(); this.r_event();
          } }]);
      },

      // ───────── add / edit a day ─────────
      planEdit(evId, dayId) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const d = dayId ? (ev.plan.days || []).find(x => x.id === dayId) : null, s = (d && d.stay) || {};
        const last = _planDays(ev).slice(-1)[0];
        let nextDate = d ? d.date : ''; if (!d && last) { const t = _plDate(last.date); if (t) { t.setDate(t.getDate() + 1); nextDate = _plISO(t); } }
        if (!d && !nextDate) nextDate = ev.startDate || _plISO(new Date());
        const f = (lbl, id, val, extra) => `<label class="s-lbl" for="${id}">${lbl}</label><input class="s-in" id="${id}" type="text" maxlength="120" value="${esc(val == null ? '' : String(val))}" ${extra || ''}>`;
        const half = (a, b) => `<div style="display:flex;gap:8px"><div style="flex:1;min-width:0">${a}</div><div style="flex:1;min-width:0">${b}</div></div>`;
        safeModal(d ? 'Edit day' : 'Add day',
          `${half(`<label class="s-lbl" for="plDt">DATE</label><input class="s-in" id="plDt" type="date" value="${esc(nextDate)}">`, f('KM', 'plKm', d && d.km ? d.km : '', 'inputmode="decimal"'))}
           ${f('ROUTE', 'plRt', d ? d.route : '', 'placeholder="e.g. Bangalore to Hubballi"')}
           ${half(f('START', 'plSt', d ? d.start : '', 'placeholder="4:00 PM"'), f('HALT', 'plHl', d ? d.halt : '', 'placeholder="10:00 PM"'))}
           <div class="s-lbl" style="margin-top:14px">STAY (OPTIONAL)</div>
           <label class="ev-chk"><input type="checkbox" id="plSm"${s.same ? ' checked' : ''}> Same hotel as the day before (cost counted there)</label>
           ${f('HOTEL', 'plHn', s.name || '', 'placeholder="Hotel name"')}
           ${half(f('PHONE', 'plPh', s.phone || '', 'inputmode="tel"'), f('CONTACT PERSON', 'plCt', s.contact || ''))}
           ${f('ADDRESS', 'plAd2', s.address || '')}
           ${half(f('CHECK-IN', 'plCi', s.checkIn || '', 'placeholder="24 Dec, 10:00 PM"'), f('CHECK-OUT', 'plCo', s.checkOut || '', 'placeholder="25 Dec, 7:00 AM"'))}
           ${half(f('NIGHTS', 'plNg', s.nights || 1, 'inputmode="decimal"'), `<label class="s-lbl" for="plSs">STATUS</label><select class="s-in" id="plSs"><option value="booked"${s.status !== 'tobook' ? ' selected' : ''}>Booked</option><option value="tobook"${s.status === 'tobook' ? ' selected' : ''}>To be booked</option></select>`)}
           ${half(f('STAY COST (₹)', 'plCs', s.cost || '', 'inputmode="decimal"'), f('ADVANCE PAID (₹)', 'plAv', s.advance || '', 'inputmode="decimal"'))}
           <label class="s-lbl" for="plNt">NOTES</label><textarea class="s-in" id="plNt" rows="3" maxlength="400">${esc(d ? d.notes || '' : '')}</textarea>`,
          [{ l: d ? 'Delete' : 'Cancel', c: 'mb-nil', a: () => { if (d) this.planDelete(evId, dayId); else this.cm(); } },
           { l: 'Save day', c: 'mb-ok', a: () => this.planSave(evId, dayId) }]);
      },
      planSave(evId, dayId) {
        const ev = _evById(evId); if (!ev) return;
        const v = id => (document.getElementById(id)?.value || '').trim();
        const date = v('plDt');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('Pick a date'); return; }
        const same = !!document.getElementById('plSm')?.checked;
        const cost = _plNum(v('plCs')), adv = _plNum(v('plAv'));
        if (adv > cost && cost > 0) { toast('Advance is more than the stay cost'); return; }
        if (!ev.plan) ev.plan = { days: [] };
        const old = dayId ? ev.plan.days.find(x => x.id === dayId) : null;
        const hasStay = same || v('plHn') || cost > 0 || v('plPh') || v('plCi') || v('plSs') === 'tobook';
        const stay = hasStay ? { ...(old && old.stay ? old.stay : {}), name: same ? '' : v('plHn'), phone: v('plPh'), contact: v('plCt'), address: v('plAd2'), checkIn: v('plCi'), checkOut: v('plCo'),
          nights: Math.max(1, _plNum(v('plNg')) || 1), cost: same ? 0 : cost, advance: same ? 0 : adv, status: v('plSs') === 'tobook' ? 'tobook' : 'booked', same } : null;
        const day = { id: old ? old.id : _plMk(), date, route: v('plRt'), km: _plNum(v('plKm')), start: v('plSt'), halt: v('plHl'), notes: v('plNt'), stay };
        if (old) ev.plan.days[ev.plan.days.indexOf(old)] = day; else ev.plan.days.push(day);
        if (!ev.startDate || date < ev.startDate) { /* keep the user's event dates; plan dates are separate */ }
        _commitSave('Day saved'); this.cm(); this.r_event();
      },
      planDelete(evId, dayId) {
        const ev = _evById(evId); if (!ev) return;
        userModal('Delete this day?', 'The day leaves the plan. Spends already recorded for its stay stay in the event.',
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() }, { l: 'Delete', c: 'mb-ok', a: () => { ev.plan.days = ev.plan.days.filter(x => x.id !== dayId); _commitSave('Day deleted'); this.cm(); this.r_event(); } }]);
      },

      // ───────── import ─────────
      planImport(evId) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const has = ((ev.plan && ev.plan.days) || []).length > 0;
        safeModal('Import plan',
          `<div class="ev-sub">In Excel, select your plan including the header row, copy, and paste below. CSV also works. Headers it understands: Date, Route, Km, Start, Halt (or Timing), Hotel, Phone, Address, Check-in, Check-out, Nights, Cost, Advance, Status, Notes. A hotel like "Same hotel as Day 3" is counted once.</div>
           <textarea class="s-in" id="plTx" rows="7" maxlength="20000" placeholder="Paste here" style="margin-top:10px;font-size:12px"></textarea>
           ${has ? '<label class="ev-chk"><input type="checkbox" id="plRp"> Replace the current plan (otherwise days are added)</label>' : ''}
           <button class="sec-lnk" style="margin-top:8px" onclick="APP.planCopyTemplate()">Copy a template to fill in</button>`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() }, { l: 'Import', c: 'mb-ok', a: () => {
            const txt = document.getElementById('plTx')?.value || '';
            const yr = ev.startDate ? +ev.startDate.slice(0, 4) : new Date().getFullYear();
            const r = _planParse(txt, yr);
            if (!r.days.length) { toast(r.errors[0] || 'No days found'); return; }
            if (!ev.plan) ev.plan = { days: [] };
            if (document.getElementById('plRp')?.checked) ev.plan.days = [];
            ev.plan.days.push(...r.days);
            _commitSave(r.days.length + ' day' + (r.days.length === 1 ? '' : 's') + ' imported' + (r.errors.length ? ', ' + r.errors.length + ' row(s) skipped' : ''));
            this.cm(); S.evTab = 'plan'; this.r_event();
          } }]);
      },
      planCopyTemplate() { try { navigator.clipboard.writeText(_planTemplate()).then(() => toast('Template copied. Paste it into Excel')).catch(() => toast('Copy not available')); } catch (e) { toast('Copy not available'); } },
    });
