    // ════════════════════════════════════════════════════════════════
    //  BAL — js/bal/events/plan.js  (v7.3)
    //  Trip plan = day-by-day itinerary stored on an event: ev.plan = { days: Day[] }.
    //  Day: { id, date 'YYYY-MM-DD', route, km, start, halt, notes,
    //         stay: null | { name, contact, phone, address, checkIn, checkOut, nights, cost, advance,
    //                        status 'booked'|'tobook', same:boolean, advanceSpendId?, balanceSpendId? } }
    //  Money stays in the normal event spends. A plan stay only POINTS at the spends that paid it
    //  (advanceSpendId / balanceSpendId), so deleting a spend simply makes the stay unpaid again.
    //  Loads after js/bal/events/events.js (uses its helpers) and before app.js.
    // ════════════════════════════════════════════════════════════════

    const _PL_WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const _PL_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    function _plISO(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function _plDate(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
    function _plWd(iso) { const d = _plDate(iso); return d ? _PL_WD[d.getDay()] : ''; }
    function _plDM(iso) { const d = _plDate(iso); return d ? String(d.getDate()).padStart(2, '0') + ' ' + _PL_MON[d.getMonth()] : ''; }
    function _plMk() { return 'd_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
    function _plNum(v) { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; }

    function _planDays(ev) { return (((ev && ev.plan && ev.plan.days) || []).slice()).sort((a, b) => String(a.date).localeCompare(String(b.date))); }
    function _planSpend(ev, id) { return id ? ((ev && ev.spends) || []).find(t => t.id === id) || null : null; }
    function _planHasMoney(d) { return !!(d && d.stay && !d.stay.same && +d.stay.cost > 0); }
    // Amount still to pay at the hotel = cost - advance - balance spend recorded.
    function _planDue(ev, d) {
      if (!_planHasMoney(d)) return 0;
      const s = d.stay, bal = _planSpend(ev, s.balanceSpendId);
      return Math.max(0, (+s.cost || 0) - (+s.advance || 0) - (bal ? (+bal.amount || 0) : 0));
    }

    function _planStats(ev) {
      const days = _planDays(ev);
      const stays = days.filter(d => d.stay && !d.stay.same);
      const money = days.filter(_planHasMoney);
      const booked = money.filter(d => d.stay.status !== 'tobook');
      const adv = booked.reduce((s, d) => s + (+d.stay.advance || 0), 0);
      const advRec = booked.filter(d => +d.stay.advance > 0 && _planSpend(ev, d.stay.advanceSpendId));
      return {
        n: days.length,
        km: days.reduce((s, d) => s + (+d.km || 0), 0),
        booked: booked.reduce((s, d) => s + (+d.stay.cost || 0), 0),
        advance: adv,
        due: booked.reduce((s, d) => s + _planDue(ev, d), 0),
        toBook: stays.filter(d => d.stay.status === 'tobook').length,
        advUnrecorded: booked.filter(d => +d.stay.advance > 0 && !_planSpend(ev, d.stay.advanceSpendId)),
        first: days.length ? days[0].date : '', last: days.length ? days[days.length - 1].date : '',
      };
    }

    // Plan against what really happened.
    function _planVsActual(ev) {
      const st = _planStats(ev);
      const linked = ((ev && ev.spends) || []).filter(t => t.planDay);
      const staysPaid = ((ev && ev.spends) || []).filter(t => t.planDay || (t.tags || []).some(g => /^(hotel-room|lodging|room|stay)$/i.test(g))).reduce((s, t) => s + (+t.amount || 0), 0);
      const fills = _evFuelFills(ev);
      const fuelActual = fills.reduce((s, f) => s + f.amount, 0);
      const named = _fuelByVehicle(fills).filter(g => g.vehicle);
      const veh = named.length ? named[0].vehicle : (_fuelVehicles()[0] || '');
      let mileage = 0, price = 0;
      if (veh) { const s = _fuelStats(_fuelOfVehicle(_fuelAllFills(), veh)); mileage = s.mileage; price = s.pricePerL; }
      if (!price) price = _fuelStats(_fuelAllFills()).pricePerL;
      const fuelEst = (mileage > 0 && price > 0 && st.km > 0) ? st.km / mileage * price : 0;
      const fx = _evFuelCalc(ev);
      const driven = (+ev.startOdo > 0 && +ev.endOdo > +ev.startOdo) ? ev.endOdo - ev.startOdo : (fx ? fx.distance : 0);
      const total = _evAll(ev), other = Math.max(0, total - fuelActual - staysPaid);
      return { plannedKm: st.km, drivenKm: driven, staysPlanned: st.booked, staysPaid, fuelEst, fuelActual, veh, mileage, price, other, total,
        planTotal: st.booked + fuelEst, perKm: driven > 0 ? total / driven : 0 };
    }

    // ── import: paste cells from Excel (tab separated) or CSV ──
    function _plParseDate(str, defYear) {
      let s = String(str || '').trim(); if (!s) return '';
      s = s.replace(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?/ig, ' ').replace(/[·,]/g, ' ').replace(/\s+/g, ' ').trim();
      let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
      m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/.exec(s);
      if (m) { const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; return y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); }
      m = /(\d{1,2})\s*(?:st|nd|rd|th)?\s*([A-Za-z]{3})[a-z]*\.?\s*(\d{4})?/.exec(s) || null;
      let day, mon, yr;
      if (m) { day = +m[1]; mon = _PL_MON.findIndex(x => x.toLowerCase() === m[2].toLowerCase()); yr = m[3] ? +m[3] : defYear; }
      else { m = /([A-Za-z]{3})[a-z]*\.?\s*(\d{1,2})(?:st|nd|rd|th)?\s*(\d{4})?/.exec(s); if (!m) return ''; mon = _PL_MON.findIndex(x => x.toLowerCase() === m[1].toLowerCase()); day = +m[2]; yr = m[3] ? +m[3] : defYear; }
      if (mon < 0 || day < 1 || day > 31) return '';
      return yr + '-' + String(mon + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    }
    function _plSplitLine(line, delim) {
      if (delim === '\t') return line.split('\t').map(x => x.trim());
      const out = []; let cur = '', q = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
        else if (c === ',' && !q) { out.push(cur.trim()); cur = ''; }
        else cur += c;
      }
      out.push(cur.trim()); return out;
    }
    function _plCol(headers, keys) {
      for (const k of keys) { const i = headers.findIndex(h => h.includes(k)); if (i >= 0) return i; }
      return -1;
    }
    function _planParse(text, defYear) {
      const lines = String(text || '').replace(/\r/g, '').split('\n').filter(l => l.trim());
      if (lines.length < 2) return { days: [], errors: ['Paste a header row and at least one day.'] };
      const delim = lines[0].includes('\t') ? '\t' : ',';
      const H = _plSplitLine(lines[0], delim).map(h => h.toLowerCase().replace(/[^a-z]/g, ''));
      const c = {
        date: _plCol(H, ['date']), route: _plCol(H, ['route', 'journey']), km: _plCol(H, ['km', 'distance']),
        timing: _plCol(H, ['timing']), start: _plCol(H, ['start']), halt: _plCol(H, ['halt']),
        hotel: _plCol(H, ['hotel', 'stay']), contact: _plCol(H, ['contact', 'phone', 'mobile']), address: _plCol(H, ['address']),
        checkin: _plCol(H, ['checkin', 'in']), checkout: _plCol(H, ['checkout', 'out']), nights: _plCol(H, ['night']),
        cost: _plCol(H, ['cost', 'amount', 'rate', 'price']), advance: _plCol(H, ['advance']), status: _plCol(H, ['status']),
        notes: _plCol(H, ['notes', 'plan', 'activit', 'remark']),
      };
      const days = [], errors = [];
      lines.slice(1).forEach((ln, i) => {
        const r = _plSplitLine(ln, delim), g = k => (c[k] >= 0 ? (r[c[k]] || '') : '');
        const date = _plParseDate(g('date'), defYear);
        if (!date) { errors.push('Row ' + (i + 2) + ': date not understood ("' + g('date').slice(0, 20) + '")'); return; }
        let start = g('start'), halt = g('halt');
        if (!start && !halt && g('timing')) { const m = /start\s*([^\n]*?)\s*halt\s*(.*)/i.exec(g('timing')); if (m) { start = m[1]; halt = m[2]; } else start = g('timing'); }
        const hotel = g('hotel'), same = /^\s*same\b/i.test(hotel) || /same hotel/i.test(hotel);
        const tobook = /to be booked|tobook|tentative|pending/i.test(g('status') + ' ' + hotel);
        const cost = _plNum(g('cost')), adv = _plNum(g('advance'));
        let stay = null;
        if (hotel || cost > 0) {
          stay = { name: same ? '' : hotel.replace(/\s*\(?to be booked\)?/i, '').trim(), contact: '', phone: g('contact'), address: g('address'), checkIn: g('checkin'), checkOut: g('checkout'),
            nights: Math.max(1, _plNum(g('nights')) || 1), cost: same ? 0 : cost, advance: same ? 0 : adv, status: tobook ? 'tobook' : 'booked', same };
          const ph = /^(.*?\d[\d\s\-]{6,})\s*\(([^)]+)\)\s*$/.exec(stay.phone); if (ph) { stay.phone = ph[1].trim(); stay.contact = ph[2].trim(); }
        }
        days.push({ id: _plMk() + i, date, route: g('route'), km: _plNum(g('km')), start, halt, notes: g('notes'), stay });
      });
      return { days, errors };
    }
    function _planTemplate() {
      return ['Date', 'Route', 'Km', 'Start', 'Halt', 'Hotel', 'Phone', 'Address', 'Check-in', 'Check-out', 'Nights', 'Cost', 'Advance', 'Status', 'Notes'].join('\t') + '\n' +
        ['23 Dec 2026', 'Bangalore to Hubballi', '500', '4:00 PM', '10:00 PM', 'Hotel Siddarth Inn', '91870-10678', 'Hubballi', '23 Dec 11:00 PM', '24 Dec 5:00 AM', '1', '2000', '0', 'booked', 'Travelling'].join('\t');
    }
