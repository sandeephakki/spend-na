    // ════════════════════════════════════════════════════════════════
    //  v7.3.1  FUEL PRICE PER LITRE IS EDITABLE  (hotfix, appended to the end of plan.js)
    //  Price changes by state, so a fuel fill now has a "price per litre" box next to litres
    //  (Add Spend, event Edit spend, History fuel panel). Type the price and litres is worked
    //  out from the amount; type litres and the price is worked out. The Plan tab estimate uses
    //  a fuel price and mileage you can set (Edit price and mileage). Wraps older functions.
    // ════════════════════════════════════════════════════════════════
    (function () {
      const $ = id => document.getElementById(id);
      const r2 = n => Math.round(n * 100) / 100;
      const amtOf = id => parseINR(($(id) || {}).value || '0') || 0;
      function ctx(id) {
        if (id === 'addPrice' || id === 'addLitres' || id === 'addAmt') return { k: 'add', lit: 'addLitres', pri: 'addPrice', amt: () => amtOf('addAmt') };
        if (id === 'evFp' || id === 'evFl' || id === 'evAm') return { k: 'ev', lit: 'evFl', pri: 'evFp', amt: () => amtOf('evAm') };
        const m = /^(hfp|hfl)_(.+)$/.exec(id || '');
        if (m) return { k: 'h' + m[2], lit: 'hfl_' + m[2], pri: 'hfp_' + m[2], amt: () => { const t = (D.transactions || []).find(x => x.id === m[2]); return t ? +t.amount || 0 : 0; } };
        return null;
      }
      // v8.6: a box you typed in is never rewritten. The other box is worked out when you leave the field
      // (not on every keystroke), so decimals stay exactly as typed.
      function fill(el) {
        const c = ctx(el && el.id); if (!c) return;
        const lit = $(c.lit), pri = $(c.pri), a = c.amt(); if (!lit || !pri || !(a > 0)) return;
        const free = x => !x.value || !x.dataset.typed, l = parseFloat(lit.value), p = parseFloat(pri.value);
        const toLit = () => { if (p > 0 && free(lit)) { lit.value = String(r2(a / p)); if (c.k === 'add') APP._evFuelPreview(); } };
        const toPri = () => { if (l > 0 && free(pri)) pri.value = (a / l).toFixed(2); };
        if (el === pri) toLit(); else if (el === lit) toPri(); else if (pri.dataset.typed && free(lit)) toLit(); else toPri();
      }
      document.addEventListener('input', e => {
        const t = e.target; if (!ctx(t && t.id)) return;
        t.dataset.typed = t.value ? '1' : '';
        if (!e.isTrusted) fill(t); // voice / Smart Add set values from code
      });
      document.addEventListener('change', e => fill(e.target));
      const priceBox = (id, ph) => `<input class="s-in" id="${id}" type="text" inputmode="decimal" maxlength="7" placeholder="${ph}" aria-label="Price per litre" style="flex:1;min-width:0;margin:0">`;
      const caps = lit => lit.parentElement.insertAdjacentHTML('beforebegin', '<div class="ev-sub" style="display:flex;gap:8px;margin-top:8px"><span style="flex:1">Odometer km</span><span style="flex:1">Litres</span><span style="flex:1">Price ₹/L</span></div>');
      function lastPrice() {
        const f = _fuelAllFills().filter(x => x.litres > 0 && x.amount > 0).sort((a, b) => b.time - a.time)[0];
        return f ? (f.amount / f.litres).toFixed(2) : '';
      }

      // 1) Add Spend fuel block
      const rfo = APP._renderFuelOpts;
      APP._renderFuelOpts = function () {
        const r = rfo.apply(this, arguments), lit = $('addLitres');
        if (lit && !$('addPrice')) { const lp = lastPrice(); lit.insertAdjacentHTML('afterend', priceBox('addPrice', lp ? 'last ' + lp : '₹/L')); caps(lit); }
        return r;
      };
      // 2) event Edit spend screen
      const esm = APP.evSpendMenu;
      APP.evSpendMenu = function () {
        const r = esm.apply(this, arguments), lit = $('evFl');
        if (lit && !$('evFp')) {
          lit.insertAdjacentHTML('afterend', priceBox('evFp', '₹/L')); caps(lit);
          const a = amtOf('evAm'), l = parseFloat(lit.value) || _evParseLitres(($('evDs') || {}).value);
          if (a > 0 && l > 0) $('evFp').value = (a / l).toFixed(2);
        }
        return r;
      };
      // 3) History edit panel for a monthly fuel spend
      const fph = window._fuelPanelHTML;
      window._fuelPanelHTML = function (t) {
        let h = fph(t); if (!h) return h;
        const l = +t.litres > 0 ? +t.litres : _evParseLitres(t.merchant), p = (l > 0 && +t.amount > 0) ? (t.amount / l).toFixed(2) : '';
        const row = `<input class="s-in" style="font-size:13px;padding:8px 10px;margin:6px 0 0" type="text" inputmode="decimal" maxlength="7" id="hfp_${esc(t.id)}" placeholder="Price per litre (₹/L)" aria-label="Price per litre" value="${esc(p)}">`;
        return h.replace('<label class="ev-chk"><input type="checkbox" id="hff_', row + '<label class="ev-chk"><input type="checkbox" id="hff_');
      };

      // 4) Plan tab: fuel price and mileage used for the estimate are editable
      window._planVsActual = function (ev) {
        const st = _planStats(ev);
        const staysPaid = ((ev && ev.spends) || []).filter(t => t.planDay || (t.tags || []).some(g => /^(hotel-room|lodging|room|stay)$/i.test(g))).reduce((s, t) => s + (+t.amount || 0), 0);
        const fills = _evFuelFills(ev), fuelActual = fills.reduce((s, f) => s + f.amount, 0);
        const named = _fuelByVehicle(fills).filter(g => g.vehicle), veh = named.length ? named[0].vehicle : (_fuelVehicles()[0] || '');
        let mileage = 0, price = 0;
        if (veh) { const s = _fuelStats(_fuelOfVehicle(_fuelAllFills(), veh)); mileage = s.mileage; price = s.pricePerL; }
        if (!price) price = _fuelStats(_fuelAllFills()).pricePerL;
        const priceManual = +ev.fuelPrice > 0, mileageManual = +ev.fuelMileage > 0;
        if (priceManual) price = +ev.fuelPrice; if (mileageManual) mileage = +ev.fuelMileage;
        const fuelEst = (mileage > 0 && price > 0 && st.km > 0) ? st.km / mileage * price : 0;
        const fx = _evFuelCalc(ev), driven = (+ev.startOdo > 0 && +ev.endOdo > +ev.startOdo) ? ev.endOdo - ev.startOdo : (fx ? fx.distance : 0);
        const total = _evAll(ev), other = Math.max(0, total - fuelActual - staysPaid);
        return { plannedKm: st.km, drivenKm: driven, staysPlanned: st.booked, staysPaid, fuelEst, fuelActual, veh, mileage, price, priceManual, mileageManual, other, total,
          planTotal: st.booked + fuelEst, perKm: driven > 0 ? total / driven : 0 };
      };
      const pv0 = APP._planView;
      APP._planView = function (ev) {
        let h = pv0.apply(this, arguments);
        try {
          const a = _planVsActual(ev), txt = (a.price > 0 ? '₹' + a.price.toFixed(2) + '/L' : 'no price') + ' · ' + (a.mileage > 0 ? a.mileage.toFixed(1) + ' km/l' : 'no mileage') + ((a.priceManual || a.mileageManual) ? ' (set by you)' : '');
          const row = `<div class="ev-kv"><span>Fuel price and mileage used</span><b>${txt}</b></div>` + (_evClosed(ev) ? '' : `<button class="sec-lnk" style="margin:2px 0 8px" onclick="APP.planFuelAssump('${esc(ev.id)}')">Edit price and mileage</button>`);
          h = h.replace('PLAN VS ACTUAL</div>', 'PLAN VS ACTUAL</div>' + row);
        } catch (x) { /* keep the original view */ }
        return h;
      };
      APP.planFuelAssump = function (evId) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const a = _planVsActual(ev);
        safeModal('Fuel price and mileage',
          `<div class="ev-sub">Used for the fuel estimate on the Plan tab. Fuel price changes by state, so enter an average for the trip. Leave a box empty to use your own fuel history.</div>
           <div style="display:flex;gap:8px"><div style="flex:1;min-width:0"><label class="s-lbl" for="plFp">PRICE PER LITRE (₹)</label><input class="s-in" id="plFp" type="text" inputmode="decimal" maxlength="7" placeholder="${a.price > 0 && !a.priceManual ? a.price.toFixed(2) : 'e.g. 98.80'}" value="${ev.fuelPrice > 0 ? esc(String(ev.fuelPrice)) : ''}"></div>
           <div style="flex:1;min-width:0"><label class="s-lbl" for="plFm">MILEAGE (KM/L)</label><input class="s-in" id="plFm" type="text" inputmode="decimal" maxlength="6" placeholder="${a.mileage > 0 && !a.mileageManual ? a.mileage.toFixed(1) : 'e.g. 13.5'}" value="${ev.fuelMileage > 0 ? esc(String(ev.fuelMileage)) : ''}"></div></div>`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() },
           { l: 'Use history', c: 'mb-sec', a: () => { delete ev.fuelPrice; delete ev.fuelMileage; _commitSave('Using your fuel history'); this.cm(); this.r_event(); } },
           { l: 'Save', c: 'mb-ok', a: () => {
              const p = parseFloat($('plFp').value), m = parseFloat($('plFm').value);
              if (p > 0 && p < 1000) ev.fuelPrice = r2(p); else delete ev.fuelPrice;
              if (m > 0 && m < 200) ev.fuelMileage = r2(m); else delete ev.fuelMileage;
              _commitSave('Saved'); this.cm(); this.r_event();
            } }]);
      };
    })();
