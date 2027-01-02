    // ════════════════════════════════════════════════════════════════
    //  BAL — js/bal/events/events.js  (v7.2)
    //  Events = containers for special, non-repeating spends (a function,
    //  a trip). Stored in D.events, SEPARATE from D.transactions, so they
    //  can never leak into month totals, limits, Insights, forecasts,
    //  streaks, History or Normalize. Spend objects inside an event keep
    //  the exact Transaction shape (frozen keys), so they can move in and
    //  out of D.transactions without conversion.
    //  Event: { id, name, type:'personal', budget:number|0, created, spends:Transaction[] }
    //  Always read D.events with _evList() — absent on pre-v7.2 data.
    // ════════════════════════════════════════════════════════════════

    function _evList() { return (D && Array.isArray(D.events)) ? D.events : []; }
    function _evById(id) { return _evList().find(e => e.id === id) || null; }
    function _evMkId() { return 'e_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6); }
    function _evSlug(name) { return String(name || '').trim().toLowerCase().replace(/\s+/g, '-'); }
    function _evIsPersonalSpend(t) { return t && t.split === 'personal'; }
    function _evTotal(ev) { return ((ev && ev.spends) || []).reduce((s, t) => s + (_evIsPersonalSpend(t) ? 0 : (t.amount || 0)), 0); }
    // Split mode = the event has 2 or more people. With 0 or 1 person it is a plain event (no payer/split fields).
    // Everything recorded in the event, including personal purchases (those are only left out of the SHARED cost/split).
    function _evAll(ev) { return ((ev && ev.spends) || []).reduce((s, t) => s + (+t.amount || 0), 0); }
    function _evIsTrip(ev) { return !!ev && Array.isArray(ev.people) && ev.people.length >= 2; }
    function _evSplitClear(ev) { (ev.spends || []).forEach(t => { delete t.paidBy; delete t.split; }); delete ev.lastPaidBy; }

    // Real calendar time of a spend: its picked date + year from its month key.
    // timestamp is entry time, which can differ (spend logged days later).
    function _evSpendTime(t) {
      const y = String(t.month || '').split(' ')[1];
      const p = y ? Date.parse(String(t.date || '') + ' ' + y) : NaN;
      return isNaN(p) ? (Date.parse(t.timestamp) || 0) : p;
    }
    function _evSorted(ev) { return [...((ev && ev.spends) || [])].sort((a, b) => _evSpendTime(b) - _evSpendTime(a)); }

    // Regular transactions tagged with the event's name (#upanayana for "Upanayana").
    function _evCandidates(ev) {
      const keys = _evOwnTags(ev);
      return (D.transactions || []).filter(t => (t.tags || []).some(g => keys.has(String(g).toLowerCase())));
    }

    function _evMoveIn(ev, txns) {
      txns.forEach(t => _evTagEnsure(ev, t));
      const ids = new Set(txns.map(t => t.id));
      D.transactions = (D.transactions || []).filter(t => !ids.has(t.id));
      ev.spends = [...txns, ...(ev.spends || [])];
      if (typeof _invalidateMerchantIndex === 'function') _invalidateMerchantIndex();
    }
    function _evMoveOut(ev, spendId) {
      const t = (ev.spends || []).find(s => s.id === spendId);
      if (!t) return false;
      ev.spends = ev.spends.filter(s => s.id !== spendId);
      const { paidBy, split, ...plain } = t; // split fields belong to events only; fuel fields (vehicle, litres, odo, full) travel with the spend
      D.transactions = [plain, ...(D.transactions || [])].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      if (typeof _invalidateMerchantIndex === 'function') _invalidateMerchantIndex();
      return true;
    }

    // Category of one spend for 'WHERE IT WENT' = one of its tags (derived, never stored).
    // Priority: the parent tag 'fuel'; else the MOST SPECIFIC tag, i.e. the one used on the
    // fewest spends of this event (generic tags like Travel lose to hall, innova, Food);
    // the event's own tag is ignored. Untagged -> 'Other'. Each spend lands in one row.
    function _evOwnTags(ev) { return new Set([_evSlug(ev.name), String(ev.name || '').trim().toLowerCase().replace(/\s+/g, ''), String(ev.tag || '').toLowerCase()].filter(Boolean)); }
    function _evHasFuelTag(t) { return (t.tags || []).some(g => String(g).toLowerCase() === 'fuel'); }
    // Tags are matched case-insensitively (Fuel = fuel); the first-seen casing is the label.
    function _evTagFreq(ev) {
      const own = _evOwnTags(ev), f = {}, label = {};
      (ev.spends || []).forEach(t => { if (_evIsPersonalSpend(t)) return; new Set((t.tags || []).map(g => String(g).toLowerCase())).forEach(k => { if (!own.has(k)) f[k] = (f[k] || 0) + 1; });
        (t.tags || []).forEach(g => { const k = String(g).toLowerCase(); if (!label[k]) label[k] = String(g); }); });
      f.__label = label;
      return f;
    }
    function _evCat(ev, t, freq) {
      const own = _evOwnTags(ev);
      const tags = (t.tags || []).filter(g => !own.has(String(g).toLowerCase()));
      if (!tags.length) return 'Other';
      const f = freq || _evTagFreq(ev), lab = f.__label || {};
      const keys = [...new Set(tags.map(g => String(g).toLowerCase()))];
      if (keys.includes('fuel')) return '#' + (lab.fuel || 'fuel');
      let best = keys[0];
      keys.forEach(k => { if ((f[k] || 0) < (f[best] || 0)) best = k; });
      return '#' + (lab[best] || best);
    }

    // Breakdown for the event screen. Rows of each group sum to the event total.
    function _evBreakdown(ev) {
      const byTag = {}, bySrc = {}, byMonth = {}, byDayMap = {}, freq = _evTagFreq(ev);
      (ev.spends || []).forEach(t => {
        if (_evIsPersonalSpend(t)) return;
        const a = t.amount || 0;
        const tag = _evCat(ev, t, freq);
        byTag[tag] = (byTag[tag] || 0) + a;
        const dk = _evSpendTime(t); byDayMap[dk] = (byDayMap[dk] || 0) + a;
        const s = t.source || '';
        bySrc[s] = (bySrc[s] || 0) + a;
        const m = t.month || '';
        byMonth[m] = (byMonth[m] || 0) + a;
      });
      const rank = o => Object.entries(o).sort((x, y) => y[1] - x[1]);
      const mm = Object.entries(byMonth).sort((x, y) => Date.parse('1 ' + x[0]) - Date.parse('1 ' + y[0]));
      const dk = Object.keys(byDayMap).map(Number).sort((x, y) => x - y);
      const spanDays = dk.length ? (dk[dk.length - 1] - dk[0]) / 86400000 : 0;
      const byDay = (dk.length >= 2 && spanDays <= 14) ? dk.map(k => [new Date(k).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), byDayMap[k]]) : [];
      return { byTag: rank(byTag), bySrc: rank(bySrc), byMonth: mm, byDay };
    }

    // Merge incoming events into current by id; spends merged by id too.
    function _mergeEvents(cur, inc) {
      const map = new Map();
      (cur || []).forEach(e => map.set(e.id, { ...e, spends: [...(e.spends || [])] }));
      (inc || []).forEach(e => {
        if (!e || !e.id) return;
        if (!map.has(e.id)) { map.set(e.id, { ...e, spends: [...(e.spends || [])] }); return; }
        const m = map.get(e.id), seen = new Set(m.spends.map(s => s.id));
        (e.spends || []).forEach(s => { if (!seen.has(s.id)) m.spends.push(s); });
      });
      return Array.from(map.values());
    }


    // ── v7.2 split (equal shares) ─────────────────────────────────
    // ev.people: [{id,name}]  (older data may also carry group/weight: ignored, everyone counts once)
    // spend.paidBy: person id.  spend.split: 'all' (or absent) | 'personal' | [personIds]
    // A spend's amount is divided EQUALLY among the people it is shared by.
    // 'personal' spends are recorded but excluded from totals and the split.
    function _evPeopleDefault() { return [{ id: 'p1', name: 'You' }]; }

    function _evSplitCalc(ev) {
      const people = (ev && ev.people) || [];
      const by = {};
      people.forEach(p => { by[p.id] = { id: p.id, name: p.name, paid: 0, share: 0, net: 0 }; });
      let shared = 0, personal = 0, count = 0;
      ((ev && ev.spends) || []).forEach(t => {
        const a = t.amount || 0;
        if (_evIsPersonalSpend(t)) { personal += a; return; }
        shared += a; count++;
        if (by[t.paidBy]) by[t.paidBy].paid += a;
        let part = Array.isArray(t.split) ? people.filter(p => t.split.includes(p.id)) : people;
        if (!part.length) part = people;
        part.forEach(p => { by[p.id].share += a / part.length; });
      });
      const plist = people.map(p => { const r = by[p.id]; r.net = r.paid - r.share; return r; });
      // settlement: debtors pay creditors, largest first
      const cr = plist.filter(r => r.net > 0.5).map(r => ({ r, left: r.net })).sort((x, y) => y.left - x.left);
      const db = plist.filter(r => r.net < -0.5).map(r => ({ r, left: -r.net })).sort((x, y) => y.left - x.left);
      const transfers = [];
      let i = 0, j = 0;
      while (i < db.length && j < cr.length) {
        const amt = Math.min(db[i].left, cr[j].left);
        if (amt > 0.5) transfers.push({ from: db[i].r.name, to: cr[j].r.name, amount: Math.round(amt) });
        db[i].left -= amt; cr[j].left -= amt;
        if (db[i].left <= 0.5) i++;
        if (cr[j].left <= 0.5) j++;
      }
      return { people: plist, shared, personal, count, transfers };
    }

    function _evSplitLabel(ev, t) {
      if (t.split === 'personal') return 'Personal';
      if (!Array.isArray(t.split) || t.split.length >= ((ev.people || []).length)) return 'Everyone';
      return (ev.people || []).filter(p => t.split.includes(p.id)).map(p => p.name).join(', ') || 'Everyone';
    }
    function _evPayerName(ev, t) { const p = (ev.people || []).find(x => x.id === t.paidBy); return p ? p.name : '?'; }

    function _evReportText(ev) {
      const R = n => '₹' + Math.round(n).toLocaleString('en-IN');
      const trip = _evIsTrip(ev), c = trip ? _evSplitCalc(ev) : null, fx = _evFuelCalc(ev), bd = _evBreakdown(ev), tot = _evTotal(ev);
      const dt = _evDatesText(ev) || (typeof _evRangeDerived === 'function' ? _evRangeDerived(ev) : '');
      const L = [`${ev.name} — ${trip ? 'trip cost report' : 'expense report'}`];
      if (dt) L.push(dt);
      L.push('', `Total${trip ? ' shared' : ''} cost: ${R(tot)} (${(ev.spends || []).filter(t => !_evIsPersonalSpend(t)).length} entries)` + (c && c.personal > 0 ? `\nPersonal spends excluded: ${R(c.personal)}` : ''));
      if (ev.budget > 0) L.push(`Budget: ${R(ev.budget)} · ${ev.budget >= tot ? R(ev.budget - tot) + ' left' : R(tot - ev.budget) + ' over'}`);
      if (fx) {
        L.push('', 'FUEL', `Spent ${R(fx.spent)}` + (fx.litres > 0 ? ` · ${fx.litres.toFixed(1)} L${fx.estLitres ? ' (some from names)' : ''} · ₹${fx.pricePerL.toFixed(1)}/L` : ''));
        if (fx.distance > 0) L.push(`Distance ${Math.round(fx.distance).toLocaleString('en-IN')} km` + (fx.mileage > 0 ? ` · ${fx.mileage.toFixed(1)} km/l` : '') + ` · fuel ₹${fx.fuelPerKm.toFixed(2)}/km · trip ₹${fx.tripPerKm.toFixed(2)}/km`);
      }
      if (c) {
        L.push('', 'SETTLEMENT');
        if (c.transfers.length) c.transfers.forEach(x => L.push(`${x.from} pays ${x.to} ${R(x.amount)}`)); else L.push('All settled');
        L.push('', 'PER PERSON (share · paid · balance)');
        c.people.forEach(p => L.push(`${p.name}: ${R(p.share)} · ${R(p.paid)} · ${p.net >= 0 ? '+' : '-'}${R(Math.abs(p.net))}`));
      } else {
        L.push('', 'WHERE IT WENT'); bd.byTag.forEach(([k, v]) => L.push(`${k}: ${R(v)}`));
      }
      const ps = _evPeriodSummary(ev);
      if (ps.rows.length) {
        L.push('', 'WITH YOUR MONTHLY SPENDING');
        ps.rows.forEach(r => L.push(`${r.month}: monthly ${R(r.regular)} + event ${R(r.event)} = ${R(r.together)}`));
        if (ps.rows.length > 1) L.push(`Total: monthly ${R(ps.regular)} + event ${R(ps.event)} = ${R(ps.together)}`);
      }
      L.push('', 'LEDGER');
      _evSorted(ev).slice().reverse().forEach(t => L.push(`${t.date} · ${t.merchant}` + (trip ? ` · paid by ${_evPayerName(ev, t)}` : '') + ` · ${R(t.amount)}` + (trip ? ` · ${_evSplitLabel(ev, t)}` : '')));
      L.push('', trip ? 'Everyone shares equally. Tracked with Spend-na.' : 'Tracked with Spend-na.');
      return L.join('\n');
    }

    // ── v7.2 event dates + fuel ───────────────────────────────────
    // Event: optional startDate/endDate ('YYYY-MM-DD'), startOdo/endOdo (km).
    // Fuel spend = spend tagged 'fuel' (parent tag). Optional fields on it: litres, odo (km reading
    // at fill), full (tank filled to full). Litres missing -> parsed from the name ("27.13 Diesel").
    function _evFmtISO(iso) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return '';
      return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    function _evDatesText(ev) {
      const a = _evFmtISO(ev.startDate), b = _evFmtISO(ev.endDate);
      if (a && b) return a === b ? a : a + ' – ' + b;
      return a ? 'From ' + a : (b ? 'Until ' + b : '');
    }
    function _evParseLitres(name) {
      const m = /^\s*(\d{1,3}(?:\.\d{1,3})?)\s*(?:l|ltr|ltrs|litres?|liters?)?\s+(?:of\s+)?(?:diesel|petrol|fuel|cng)/i.exec(String(name || ''));
      const v = m ? parseFloat(m[1]) : 0;
      return v > 0 && v < 500 ? v : 0;
    }

    // ── Fuel (v7.2): works for monthly AND event spends. A fuel spend = tagged 'fuel'.
    // Optional fields: vehicle (typed text), litres, odo (km reading at fill), full (tank filled to full).
    function _fuelFillOf(t, where) {
      const typed = +t.litres > 0, lit = typed ? +t.litres : _evParseLitres(t.merchant);
      return { id: t.id, spend: t, where: where || '', amount: t.amount || 0, litres: lit, estLitres: !typed && lit > 0, odo: +t.odo > 0 ? +t.odo : 0, full: t.full === true, vehicle: String(t.vehicle || '').trim(), time: _evSpendTime(t) };
    }
    function _fuelSort(fills) { return fills.sort((x, y) => (x.odo && y.odo) ? x.odo - y.odo : x.time - y.time); }
    function _evFuelFills(ev) {
      return _fuelSort(((ev && ev.spends) || []).filter(t => !_evIsPersonalSpend(t) && _evHasFuelTag(t)).map(t => _fuelFillOf(t, ev.name)));
    }
    function _fuelAllFills() {
      const out = [];
      (D.transactions || []).forEach(t => { if (_evHasFuelTag(t)) out.push(_fuelFillOf(t, '')); });
      _evList().forEach(ev => (ev.spends || []).forEach(t => { if (!_evIsPersonalSpend(t) && _evHasFuelTag(t)) out.push(_fuelFillOf(t, ev.name)); }));
      return out;
    }
    // vehicles, most recently used first; names match case-insensitively, first-seen casing wins
    function _fuelVehicles() {
      const seen = {}, order = [];
      _fuelAllFills().filter(f => f.vehicle).sort((x, y) => y.time - x.time).forEach(f => { const k = f.vehicle.toLowerCase(); if (!seen[k]) { seen[k] = f.vehicle; order.push(f.vehicle); } });
      return order;
    }
    function _fuelOfVehicle(fills, name) { const k = String(name || '').trim().toLowerCase(); return fills.filter(f => f.vehicle.toLowerCase() === k); }

    // Mileage of one vehicle's fills. Full-tank to full-tank legs (partial fills with a reading in between count);
    // else, if >= 2 readings, (highest - lowest odometer) / litres filled after the first reading ('approx').
    function _fuelMileage(fillsIn) {
      const fills = _fuelSort([...fillsIn]);
      const anchors = fills.filter(f => f.odo && f.full && f.litres > 0);
      const legs = [];
      for (let i = 1; i < anchors.length; i++) {
        const a = anchors[i - 1], b = anchors[i];
        const lit = fills.filter(f => f.odo && f.litres > 0 && f.odo > a.odo && f.odo <= b.odo).reduce((x, f) => x + f.litres, 0);
        const km = b.odo - a.odo;
        if (lit > 0 && km > 0) legs.push({ from: a.odo, to: b.odo, km, litres: lit, kmpl: km / lit, toId: b.id });
      }
      if (legs.length) {
        const km = legs.reduce((x, l) => x + l.km, 0), lit = legs.reduce((x, l) => x + l.litres, 0);
        return { legs, mileage: km / lit, src: 'full tank to full tank', km };
      }
      const rd = fills.filter(f => f.odo);
      if (rd.length >= 2 && rd[rd.length - 1].odo > rd[0].odo) {
        const km = rd[rd.length - 1].odo - rd[0].odo, lit = rd.slice(1).reduce((x, f) => x + f.litres, 0);
        if (lit > 0) return { legs: [], mileage: km / lit, src: 'approx: distance / litres', km };
      }
      return { legs: [], mileage: 0, src: '', km: 0 };
    }
    function _fuelStats(fills) {
      const spent = fills.reduce((s, f) => s + f.amount, 0);
      const withL = fills.filter(f => f.litres > 0);
      const litres = withL.reduce((s, f) => s + f.litres, 0), lc = withL.reduce((s, f) => s + f.amount, 0);
      const odos = fills.filter(f => f.odo).map(f => f.odo);
      const m = _fuelMileage(fills);
      return { count: fills.length, spent, litres, pricePerL: litres > 0 ? lc / litres : 0, estLitres: withL.some(f => f.estLitres), lastOdo: odos.length ? Math.max(...odos) : 0, legs: m.legs, mileage: m.mileage, mileageSrc: m.src, kmCovered: m.km };
    }
    // fills grouped by vehicle (blank vehicle last), each with stats
    function _fuelByVehicle(fills) {
      const g = {}, order = [];
      fills.forEach(f => { const k = f.vehicle.toLowerCase(); if (!g[k]) { g[k] = { vehicle: f.vehicle, fills: [] }; order.push(k); } g[k].fills.push(f); });
      return order.map(k => ({ ...g[k], stats: _fuelStats(g[k].fills) })).sort((a, b) => (a.vehicle ? 0 : 1) - (b.vehicle ? 0 : 1) || b.stats.spent - a.stats.spent);
    }

    function _evFuelCalc(ev) {
      const fills = _evFuelFills(ev);
      if (!fills.length) return null;
      const st = _fuelStats(fills);
      const r = { fills, count: st.count, spent: st.spent, litres: st.litres, pricePerL: st.pricePerL, estLitres: st.estLitres };
      r.vehicles = _fuelByVehicle(fills);
      const multi = r.vehicles.filter(v => v.vehicle).length > 1;
      let distance = 0, distSrc = '';
      if (!multi && +ev.startOdo > 0 && +ev.endOdo > +ev.startOdo) { distance = ev.endOdo - ev.startOdo; distSrc = 'trip odometer'; }
      else if (!multi) { const o = fills.filter(f => f.odo).map(f => f.odo); if (o.length >= 2 && Math.max(...o) > Math.min(...o)) { distance = Math.max(...o) - Math.min(...o); distSrc = 'fill readings'; } }
      r.distance = distance; r.distSrc = distSrc; r.multi = multi;
      r.legs = st.legs;
      if (!multi && st.legs.length) { r.mileage = st.mileage; r.mileageSrc = st.mileageSrc; }
      else if (!multi && distance > 0 && st.litres > 0) { r.mileage = distance / st.litres; r.mileageSrc = 'approx: distance / litres'; }
      else { r.mileage = 0; r.mileageSrc = ''; }
      r.fuelPerKm = distance > 0 ? st.spent / distance : 0;
      // full tank to full tank: the first fill replaces fuel burnt before the start, so leave it out
      const an = fills.filter(f => f.odo && f.full);
      if (!multi && an.length > 1) { const a = an[0].odo, z = an[an.length - 1].odo; if (z > a) r.fuelPerKm = fills.filter(f => f.odo > a && f.odo <= z).reduce((s, f) => s + f.amount, 0) / (z - a); }
      r.tripPerKm = distance > 0 ? _evTotal(ev) / distance : 0;
      return r;
    }

    function _evRangeDerived(ev) {
      const s = _evSorted(ev);
      if (!s.length) return 'No spends yet';
      const f = t => t.date + ' ' + String(t.month || '').split(' ')[1];
      const a = f(s[s.length - 1]), b = f(s[0]);
      return a === b ? a : a + ' – ' + b;
    }


    // ── v7.2 open / closed ────────────────────────────────────────
    // ev.status: 'open' (default, absent on older data) | 'closed'; ev.closedAt ISO.
    // Closed events are locked (no add/edit), vanish from the Add Spend chips, and appear in History as one record.
    function _evClosed(ev) { return !!ev && ev.status === 'closed'; }
    function _evOpenList() { return _evList().filter(e => !_evClosed(e)); }
    // Month key ("Dec 2026") where the closed event sits in History: end date, else last spend, else closing day.
    function _evCloseMonth(ev) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ev.endDate || '');
      if (m) return _parseISODate(ev.endDate).month;
      const s = _evSorted(ev);
      if (s.length && s[0].month) return s[0].month;
      return _parseISODate(String(ev.closedAt || new Date().toISOString()).slice(0, 10)).month;
    }


    // ── v7.2 event tag + account integration ──────────────────────
    // Every event owns ONE unique tag (ev.tag, defaults to the name slug). Event spends always carry it,
    // plus any other tags, so "event" and "event + other tag" are both filterable on the event screen.
    function _evTagOf(ev) { return (ev && ev.tag) || _evSlug(ev && ev.name); }
    function _evTagEnsure(ev, t) {
      const tg = _evTagOf(ev);
      if (!(t.tags || []).some(g => String(g).toLowerCase() === tg.toLowerCase())) t.tags = [...(t.tags || []), tg];
    }
    function _evUniqueTag(name, exceptId) {
      const base = _evSlug(name) || 'event', used = new Set(_evList().filter(e => e.id !== exceptId).map(e => _evTagOf(e).toLowerCase()));
      let tag = base, n = 2;
      while (used.has(tag.toLowerCase())) tag = base + '-' + (n++);
      return tag;
    }

    // MONTHLY TOTAL (summary(): limits, buckets, Insights) never includes events.
    // ACCOUNT AMOUNT (Sources balance, 'left this month', payday, carry-forward) DOES: it is real money out.
    // In split mode only what the first person (you) paid left your account; reimbursements are income you add yourself.
    function _evMeId(ev) { return ev && ev.people && ev.people.length ? ev.people[0].id : null; }
    function _evMyOutflow(ev, monthStr) {
      const split = _evIsTrip(ev), me = _evMeId(ev);
      return ((ev && ev.spends) || []).reduce((s, t) => s + (((!monthStr || t.month === monthStr) && (!split || t.paidBy === me)) ? (+t.amount || 0) : 0), 0);
    }
    function _evOutflow(monthStr) { return _evList().reduce((s, ev) => s + _evMyOutflow(ev, monthStr), 0); }
    function _acctSpent(monthStr) { return summary(monthStr).total + _evOutflow(monthStr); }

    // Monthly + event + together for the months an event touched.
    function _evPeriodSummary(ev) {
      const seen = {};
      ((ev && ev.spends) || []).forEach(t => { if (t.month) seen[t.month] = true; });
      const rows = Object.keys(seen).sort((a, b) => Date.parse('1 ' + a) - Date.parse('1 ' + b)).map(m => {
        const regular = summary(m).total, event = _evMyOutflow(ev, m);
        return { month: m, regular, event, together: regular + event };
      });
      const sum = k => rows.reduce((s, r) => s + r[k], 0);
      return { rows, regular: sum('regular'), event: sum('event'), together: sum('together'), cost: _evTotal(ev), split: _evIsTrip(ev) };
    }

    // Older events: freeze ev.tag and put it on every spend (idempotent). Returns true if anything changed.
    function _evBackfill() {
      let changed = false;
      _evList().forEach(ev => {
        if (!ev.tag) { ev.tag = _evUniqueTag(ev.name, ev.id); changed = true; }
        (ev.spends || []).forEach(t => { const n = (t.tags || []).length; _evTagEnsure(ev, t); if ((t.tags || []).length !== n) changed = true; });
      });
      return changed;
    }
