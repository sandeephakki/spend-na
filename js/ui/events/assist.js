    // ════════════════════════════════════════════════════════════════
    //  UI — js/ui/events/assist.js  (v7.4)  "less typing, more meaning"
    //  Rules on the phone only (nothing leaves the device). Five helpers:
    //   1  Match plan stays to spends you already entered (no double counting of advances/payments)
    //   2  Smart Add / voice understands a fuel sentence: "diesel 4300 at 98.80 odometer 192900"
    //   3  Trip mode: Add Spend preselects the event that is running today + one-tap repeat chips
    //   4  Tidy tags: finds near-duplicate tags (Food/food, rx100/rx-100) and merges them
    //   5  Trip summary: a few auto-written lines at the top of an event, in Share and Print
    //  Loads AFTER js/ui/events/plan.js (wraps functions defined there and in events.js / parsing.js).
    // ════════════════════════════════════════════════════════════════
    (function () {
      'use strict';
      const $ = id => document.getElementById(id);
      const R = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN');
      const lc = s => String(s == null ? '' : s).toLowerCase();

      // ── tiny helpers ──
      function lev(a, b) {
        if (a === b) return 0; if (Math.abs(a.length - b.length) > 2) return 3;
        const m = []; for (let i = 0; i <= a.length; i++) { m[i] = [i]; } for (let j = 1; j <= b.length; j++) m[0][j] = j;
        for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        return m[a.length][b.length];
      }
      const STOP = new Set(['hotel', 'hotels', 'inn', 'resort', 'lodge', 'stay', 'room', 'rooms', 'booking', 'adv', 'advance', 'payment', 'paid', 'road', 'opp', 'near', 'main', 'ward', 'floor', 'ground', 'station', 'taluka', 'gujarat', 'karnataka', 'maharashtra', 'india', 'bypass', 'highway', 'the', 'and', 'for', 'night', 'nights', 'balance', 'full']);
      function words(s) { return lc(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length >= 4 && !STOP.has(w)); }
      const sameWord = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && lev(a, b) <= 1);

      // ════════ 1  MATCH PLAN STAYS TO EXISTING SPENDS ════════
      function dayTokens(d) {
        const dest = String(d.route || '').split(/\bto\b|→|->/i).pop();
        return [...new Set([...words(d.stay && d.stay.name), ...words(dest), ...words(d.stay && d.stay.address)])];
      }
      function linkedIds(ev) {
        const s = new Set();
        ((ev.plan && ev.plan.days) || []).forEach(d => { if (d.stay) { if (d.stay.advanceSpendId) s.add(d.stay.advanceSpendId); if (d.stay.balanceSpendId) s.add(d.stay.balanceSpendId); } });
        return s;
      }
      // a spend can only be a hotel payment if it reads like one (not "Dinner at Vapi")
      function looksLikeStay(t) {
        const tg = (t.tags || []).map(lc);
        if (tg.some(g => g.includes('food'))) return false;
        return tg.some(g => /hotel|room|stay|lodg/.test(g)) || /hotel|lodg|room|stay|adv|booking|resort|\binn\b|\bfunn?\b/i.test(t.merchant || '');
      }
      // best existing, unlinked spends that look like a payment for this stay
      function candidates(ev, d, kind) {
        const s = d.stay; if (!s || s.same || s.status === 'tobook' || !(+s.cost > 0)) return [];
        const toks = dayTokens(d), taken = linkedIds(ev), cost = +s.cost, adv = +s.advance || 0;
        const out = [];
        (ev.spends || []).forEach(t => {
          if (taken.has(t.id) || t.planDay || (t.tags || []).some(g => lc(g) === 'fuel') || !looksLikeStay(t)) return;
          const txt = words(t.merchant + ' ' + (t.tags || []).join(' '));
          if (!toks.some(a => txt.some(b => sameWord(a, b)))) return;
          const amt = +t.amount || 0;
          if (amt <= 0 || amt > cost * 1.05) return;
          let score = 3;
          if (kind === 'advance') { if (amt === adv) score += 2; if (/adv/i.test(t.merchant)) score += 1; }
          else { const due = Math.max(0, cost - adv); if (amt <= due * 1.05 && amt >= due * 0.5) score += 2; }
          out.push({ t, score });
        });
        return out.sort((a, b) => b.score - a.score);
      }
      function matchRows(ev) {
        const rows = [];
        ((ev.plan && ev.plan.days) || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(d => {
          const s = d.stay; if (!s || s.same || s.status === 'tobook' || !(+s.cost > 0)) return;
          if (+s.advance > 0 && !_planSpend(ev, s.advanceSpendId)) rows.push({ d, kind: 'advance', c: candidates(ev, d, 'advance') });
          else if (!(+s.advance > 0) && !_planSpend(ev, s.balanceSpendId) && _planDue(ev, d) > 0) { const c = candidates(ev, d, 'balance'); if (c.length) rows.push({ d, kind: 'balance', c }); }
        });
        return rows;
      }

      const planRecordAdvances0 = APP.planRecordAdvances;
      APP.planMatch = function (evId) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const rows = matchRows(ev);
        if (!rows.length) { toast('Nothing to match'); return; }
        const opt = (v, l, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(l)}</option>`;
        const body = rows.map((r, i) => {
          const s = r.d.stay, best = r.c[0], isAdv = r.kind === 'advance';
          const opts = r.c.slice(0, 4).map((x, j) => opt('link:' + x.t.id, `Link: ${x.t.merchant} · ${R(x.t.amount)} · ${x.t.date}`, j === 0)).join('')
            + (isAdv ? opt('new', `Add a new spend of ${R(s.advance)}`, !best) : '') + opt('skip', 'Skip', !isAdv && !best);
          return `<div class="s-lbl" style="margin-top:12px">${esc((s.name || 'Stay').toUpperCase())} · ${isAdv ? 'ADVANCE ' + R(s.advance) : 'PAYMENT'}</div><select class="s-in" id="mt_${i}">${opts}</select>${best && isAdv && best.t.amount !== +s.advance ? `<div class="ev-sub">Linking sets the advance to what you paid (${R(best.t.amount)}). Plan said ${R(s.advance)}.</div>` : ''}`;
        }).join('');
        const anyNew = rows.some(r => r.kind === 'advance');
        safeModal('Match plan to your spends',
          `<div class="ev-sub">Some of these hotel payments may already be in your spends. Linking uses the spend you already entered, so nothing is counted twice.</div>${body}
           ${anyNew ? `<div style="display:flex;gap:8px;margin-top:6px"><div style="flex:1;min-width:0"><label class="s-lbl" for="mtD">DATE (NEW SPENDS)</label><input class="s-in" id="mtD" type="date" value="${esc(_plISO(new Date()))}"></div></div><label class="s-lbl" for="mtS">PAID VIA (NEW SPENDS)</label><select class="s-in" id="mtS">${SRCS.map(x => `<option value="${esc(x.k)}"${x.k === (D.lastSrc || 'upi') ? ' selected' : ''}>${esc(x.l)}</option>`).join('')}</select>` : ''}`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() }, { l: 'Apply', c: 'mb-ok', a: () => {
            let linked = 0, added = 0;
            rows.forEach((r, i) => {
              const v = ($('mt_' + i) || {}).value || 'skip', dd = ev.plan.days.find(x => x.id === r.d.id), isAdv = r.kind === 'advance';
              if (v.startsWith('link:')) {
                const t = (ev.spends || []).find(x => x.id === v.slice(5)); if (!t) return;
                t.planDay = dd.id; t.planKind = r.kind;
                if (isAdv) { dd.stay.advanceSpendId = t.id; dd.stay.advance = +t.amount; } else dd.stay.balanceSpendId = t.id;
                linked++;
              } else if (v === 'new' && isAdv) {
                const t = this._planMkSpend(ev, dd, 'advance', +dd.stay.advance, ($('mtD') || {}).value, ($('mtS') || {}).value || 'upi'); dd.stay.advanceSpendId = t.id; added++;
              }
            });
            _commitSave(linked + ' linked' + (added ? ', ' + added + ' added' : '')); this.cm(); this.r_event();
          } }]);
      };
      // the old "Record" button now goes through matching first
      APP.planRecordAdvances = function (evId) { const ev = _evById(evId); if (ev && matchRows(ev).length) return APP.planMatch(evId); return planRecordAdvances0.call(this, evId); };
      // day detail: "Add advance as spend" first checks for an existing spend
      const planPay0 = APP.planPay;
      APP.planPay = function (evId, dayId, kind) {
        const ev = _evById(evId), d = ev && ((ev.plan && ev.plan.days) || []).find(x => x.id === dayId);
        const c = (ev && d && kind === 'advance') ? candidates(ev, d, 'advance')[0] : null;
        if (!c) return planPay0.apply(this, arguments);
        const args = arguments; this.cm();
        setTimeout(() => userModal('Already in your spends?', `"${c.t.merchant}" (${R(c.t.amount)}, ${c.t.date}) looks like this advance. Link it instead of adding another spend?`,
          [{ l: 'Add new anyway', c: 'mb-sec', a: () => { this.cm(); setTimeout(() => planPay0.apply(this, args), 60); } },
           { l: 'Link it', c: 'mb-ok', a: () => { c.t.planDay = d.id; c.t.planKind = 'advance'; d.stay.advanceSpendId = c.t.id; d.stay.advance = +c.t.amount; _commitSave('Linked'); this.cm(); this.r_event(); } }]), 60);
      };
      // banner on the Plan tab
      const pv0 = APP._planView;
      APP._planView = function (ev) {
        let h = pv0.apply(this, arguments);
        try {
          if (_evClosed(ev)) return h;
          const rows = matchRows(ev), withC = rows.filter(r => r.c.length);
          if (!rows.length) return h;
          if (h.includes('APP.planRecordAdvances(')) {
            if (withC.length) h = h.replace(/is in the plan but not in your spends yet, so your account balance does not show it\./, 'is in the plan. Some of it may already be in your spends.').replace(/(APP\.planRecordAdvances\('[^']*'\)">)Record(<\/button>)/, '$1Match$2');
          } else if (withC.length) {
            const note = `<div class="ev-note"><div>${withC.length} spend${withC.length === 1 ? '' : 's'} you entered look${withC.length === 1 ? 's' : ''} like hotel payments from the plan. Link them so the plan shows what is paid.</div><button class="ev-btn ev-btn-sm" onclick="APP.planMatch('${esc(ev.id)}')">Match</button></div>`;
            h = h.replace('<div class="ins-card"><div class="ins-card-title">PLAN VS ACTUAL', note + '<div class="ins-card"><div class="ins-card-title">PLAN VS ACTUAL');
          }
        } catch (x) { /* keep the original view */ }
        return h;
      };

      // ════════ 2  FUEL SENTENCE IN SMART ADD / VOICE ════════
      function parseFuel(raw) {
        const text = String(raw || '').replace(/(\d),(\d)/g, '$1$2');
        const kw = /\b(diesel|petrol|fuel|cng)\b/i.exec(text); if (!kw) return null;
        let rest = text; const take = re => { const m = rest.match(re); if (m) rest = rest.replace(m[0], ' '); return m; };
        let m, odo = 0, price = 0, lit = 0, amt = 0;
        m = take(/(?:odo(?:meter)?|reading)\s*(?:is|at|:|=)?\s*(\d{4,7})/i) || take(/(\d{4,7})\s*km\b/i); if (m) odo = +m[1];
        m = take(/(\d{2,3}(?:\.\d{1,2})?)\s*(?:\/\s*l(?:itre|iter)?\b|per\s*l(?:itre|iter)?\b|a\s*litre\b)/i) || take(/(?:at|@|rate|price)\s*(?:rs\.?|₹)?\s*(\d{2,3}(?:\.\d{1,2})?)\b/i); if (m) price = +m[1];
        m = take(/(\d+(?:\.\d+)?)\s*(?:l\b|ltrs?\b|litres?\b|liters?\b)/i); if (m) lit = +m[1];
        m = take(/(?:rs\.?|₹|rupees?)\s*(\d+(?:\.\d{1,2})?)/i) || take(/(\d+(?:\.\d{1,2})?)\s*(?:rs\b\.?|₹|rupees?)/i);
        if (m) amt = +m[1];
        else { const n = (rest.match(/\d+(?:\.\d{1,2})?/g) || []).map(Number).filter(v => v >= 20)[0]; if (n) { if (lit > 0 && !price && n < 300) price = n; else amt = n; } }
        if (!amt && lit > 0 && price > 0) amt = Math.round(lit * price * 100) / 100;
        if (!(amt > 0)) return null;
        if (!lit && price > 0) lit = Math.round(amt / price * 100) / 100;
        if (!price && lit > 0) price = Math.round(amt / lit * 100) / 100;
        const veh = _fuelVehicles().find(v => new RegExp('(^|[^a-z0-9])' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)', 'i').test(text)) || '';
        const full = /\b(partial|half|top\s?-?up)\b/i.test(text) ? false : true;
        const word = kw[1].charAt(0).toUpperCase() + kw[1].slice(1).toLowerCase();
        return { amt, desc: word, bkt: 'necessary', src: (S && S.addSrc) || (D && D.lastSrc) || 'upi', suggestedTags: ['Fuel'], learnedFromHistory: false, historyInfo: null, fuel: { litres: lit, price, odo, full, vehicle: veh } };
      }
      window.VOICEFUEL = { parseFuel };
      const apt0 = window.aiParseText;
      window.aiParseText = function (raw) { const f = parseFuel(raw); return f || apt0(raw); };
      const asc0 = window.aiShowConfirm;
      window.aiShowConfirm = function (parsed) {
        const r = asc0.apply(this, arguments);
        const f = parsed && parsed.fuel;
        if (f) setTimeout(() => {
          const set = (id, v) => { const e = $(id); if (e && v) { e.value = String(v); e.dispatchEvent(new Event('input', { bubbles: true })); } };
          if (f.vehicle) set('addVeh', f.vehicle);
          set('addOdo', f.odo);
          if (f.price) set('addPrice', f.price.toFixed(2)); else set('addLitres', f.litres);
          const fl = $('addFull'); if (fl) fl.checked = f.full;
          const st = $('aiStatus'); if (st) st.textContent = 'Fuel: ' + f.litres + ' L at ₹' + f.price.toFixed(2) + '/L' + (f.odo ? ' · odometer ' + f.odo.toLocaleString('en-IN') + ' km' : '') + (f.vehicle ? ' · ' + f.vehicle : '');
        }, 80);
        return r;
      };

      // ════════ 3  TRIP MODE: preselect today's event + repeat chips ════════
      // The open event running today. If several overlap (a trip inside a long function event), the one with the
      // shortest date span wins; a tie means no guess.
      function activeEvent() {
        const today = _plISO(new Date()), span = e => {
          const pd = (e.plan && e.plan.days && e.plan.days.length) ? _planDays(e) : [];
          const a = e.startDate || (pd.length ? pd[0].date : ''), b = e.endDate || (pd.length ? pd[pd.length - 1].date : '');
          return a && b && a <= today && today <= b ? (_plDate(b) - _plDate(a)) : -1;
        };
        const list = _evOpenList().map(e => ({ e, s: span(e) })).filter(x => x.s >= 0).sort((x, y) => x.s - y.s);
        return list.length && (list.length === 1 || list[0].s < list[1].s) ? list[0].e : null;
      }
      const rAdd0 = APP.r_add;
      APP.r_add = function () {
        const r = rAdd0.apply(this, arguments);
        const ae = activeEvent(), today = _plISO(new Date());
        if (ae && !S.addEvent && S.tripOff !== today) { S.addEvent = ae.id; S._tripAuto = ae.id; this.renderAddEventChips(); }
        else S._tripAuto = null;
        return r;
      };
      const sel0 = APP.selAddEvent;
      APP.selAddEvent = function (id) { if (!id && S._tripAuto) S.tripOff = _plISO(new Date()); S._tripAuto = null; return sel0.apply(this, arguments); };
      const rec0 = APP.renderAddEventChips;
      APP.renderAddEventChips = function () {
        const r = rec0.apply(this, arguments);
        try {
          const note = $('addEventTagNote'), ev = S.addEvent ? _evById(S.addEvent) : null;
          if (note && ev && S._tripAuto === ev.id) note.textContent = 'Trip mode: adding to "' + ev.name + '". Tap None for a regular spend. ' + note.textContent;
          let q = $('addQuickRow');
          if (!q && note) { q = document.createElement('div'); q.id = 'addQuickRow'; note.parentNode.insertBefore(q, note.nextSibling); }
          if (q) q.innerHTML = '';
          if (q && ev) {
            const seen = new Set(), items = [];
            (ev.spends || []).slice().sort((a, b) => _evSpendTime(b) - _evSpendTime(a)).forEach(t => {
              const k = lc(t.merchant).replace(/\s+/g, ' ').trim();
              if (items.length >= 6 || seen.has(k) || t.planDay || (t.tags || []).some(g => lc(g) === 'fuel') || !(t.amount > 0)) return;
              seen.add(k); items.push(t);
            });
            if (items.length >= 2) {
              q.innerHTML = '<div class="s-lbl" style="margin-top:10px">REPEAT A RECENT ONE</div><div class="ev-chiprow" id="addQuickChips">' + items.map(t => `<div class="ev-chip" data-q="${esc(t.id)}">${esc(t.merchant.length > 22 ? t.merchant.slice(0, 21) + '…' : t.merchant)} ${esc(R(t.amount))}</div>`).join('') + '</div>';
              $('addQuickChips').onclick = e => { const c = e.target.closest('[data-q]'); if (c) APP.quickRepeat(c.dataset.q); };
            }
          }
        } catch (x) { console.warn('[trip mode]', x); }
        return r;
      };
      APP.quickRepeat = function (id) {
        const ev = S.addEvent ? _evById(S.addEvent) : null, t = ev && (ev.spends || []).find(x => x.id === id); if (!t) return;
        this.aiToggleManual(true);
        const own = _evOwnTags(ev);
        _addTags = (t.tags || []).filter(g => !own.has(lc(g))).slice(0, 6);
        const a = $('addAmt'), d = $('addDesc');
        if (d) d.value = t.merchant;
        if (a) { a.value = String(t.amount); a.dispatchEvent(new Event('input', { bubbles: true })); }
        if (this.renderAddTagChips) this.renderAddTagChips();
        if (t.source) this.selSrc(t.source);
        if (!(S.addBkt)) this.selBkt(t.bucket || 'necessary');
        this.valAdd && this.valAdd();
        setTimeout(() => { if (a) { a.focus(); a.select(); } }, 80);
      };

      // ════════ 4  TIDY TAGS ════════
      function allTagCounts() {
        const c = {};
        const add = t => (t.tags || []).forEach(g => { c[g] = (c[g] || 0) + 1; });
        (D.transactions || []).forEach(add); _evList().forEach(ev => (ev.spends || []).forEach(add));
        return c;
      }
      function tagGroups() {
        const counts = allTagCounts(), own = new Set(_evList().map(e => lc(_evTagOf(e))));
        const names = Object.keys(counts).filter(n => !own.has(lc(n)));
        const norm = n => lc(n).replace(/[^a-z0-9]/g, '');
        const groups = [], used = new Set();
        const byKey = {}; names.forEach(n => { (byKey[norm(n)] = byKey[norm(n)] || []).push(n); });
        Object.values(byKey).forEach(g => { if (g.length > 1) { groups.push(g); g.forEach(n => used.add(n)); } });
        const left = names.filter(n => !used.has(n));
        for (let i = 0; i < left.length; i++) for (let j = i + 1; j < left.length; j++) {
          const a = norm(left[i]), b = norm(left[j]); if (a.length < 5 || b.length < 5) continue;
          if (lev(a, b) <= (Math.min(a.length, b.length) >= 10 ? 2 : 1) && !used.has(left[i]) && !used.has(left[j])) { groups.push([left[i], left[j]]); used.add(left[i]); used.add(left[j]); }
        }
        return groups.map(g => g.sort((x, y) => (PRESET_TAGS.includes(y) - PRESET_TAGS.includes(x)) || counts[y] - counts[x]).map(n => ({ name: n, n: counts[n] }))).slice(0, 12);
      }
      APP.tagTidy = function () {
        const gs = tagGroups(); S._tagGroups = gs;
        if (!gs.length) { safeModal('Tidy tags', '<div class="ev-sub">No near-duplicate tags found. Your tags look clean.</div>', [{ l: 'Close', c: 'mb-nil', a: () => this.cm() }]); return; }
        safeModal('Tidy tags',
          `<div class="ev-sub">These look like the same tag written differently. Merging renames the tag everywhere (monthly spends and events). The first one is kept.</div>` +
          gs.map((g, i) => `<div class="ev-pick" style="cursor:default"><span class="ev-pick-t"><b>${g.map(m => esc('#' + m.name) + ' (' + m.n + ')').join('  +  ')}</b><small>keep</small><select class="s-in" id="tg_${i}" style="margin:4px 0 0">${g.map(m => `<option value="${esc(m.name)}">${esc(m.name)}</option>`).join('')}</select></span><button class="ev-btn ev-btn-sm" onclick="APP.tagMerge(${i})">Merge</button></div>`).join(''),
          [{ l: 'Close', c: 'mb-nil', a: () => this.cm() }]);
      };
      APP.tagMerge = function (i) {
        const g = (S._tagGroups || [])[i]; if (!g) return;
        const keep = ($('tg_' + i) || {}).value || g[0].name, drop = new Set(g.map(m => m.name).filter(n => n !== keep));
        const fix = t => { if (!(t.tags || []).some(x => drop.has(x))) return; const out = []; t.tags.forEach(x => { const y = drop.has(x) ? keep : x; if (!out.some(z => lc(z) === lc(y))) out.push(y); }); t.tags = out; };
        (D.transactions || []).forEach(fix); _evList().forEach(ev => (ev.spends || []).forEach(fix));
        const reg = _loadTagRegistry(); let useC = 0, last = 0;
        reg.tags = (reg.tags || []).filter(r => { if (drop.has(r.name)) { useC += r.useCount || 1; last = Math.max(last, r.lastUsed || 0); return false; } return true; });
        if (!PRESET_TAGS.includes(keep)) { const ex = reg.tags.find(r => r.name === keep); if (ex) { ex.useCount = (ex.useCount || 1) + useC; ex.lastUsed = Math.max(ex.lastUsed || 0, last); } else reg.tags.push({ name: keep, lastUsed: last || Date.now(), useCount: useC || 1 }); }
        _saveTagRegistry(reg);
        if (S.histF && String(S.histF).startsWith('tag:') && drop.has(String(S.histF).slice(4))) S.histF = null;
        if (typeof _invalidateMerchantIndex === 'function') _invalidateMerchantIndex();
        _commitSave('Merged into #' + keep); this.cm(); setTimeout(() => this.tagTidy(), 60);
      };
      const rSet0 = APP.r_settings;
      APP.r_settings = function () {
        const r = rSet0.apply(this, arguments);
        try {
          const ref = document.querySelector('#setBody .act[onclick*="\'events\'"]');
          if (ref && !document.getElementById('actTagTidy')) ref.insertAdjacentHTML('beforebegin', '<div class="act" id="actTagTidy" onclick="APP.tagTidy()" style="cursor:pointer"><div class="act-ic">🏷️</div><div class="act-inf"><div class="act-t">Tidy tags</div><div class="act-s">Merge near-duplicate tags like Food and food</div></div><div class="act-ar">›</div></div>');
        } catch (x) { console.warn('[tidy]', x); }
        return r;
      };

      // ════════ 5  TRIP SUMMARY ════════
      function story(ev) {
        const sp = (ev.spends || []), n = sp.length; if (n < 3) return [];
        const all = _evAll(ev), bd = _evBreakdown(ev), fx = _evFuelCalc(ev), L = [];
        const t0 = _evSorted(ev).slice(-1)[0], t1 = _evSorted(ev)[0];
        const days = Math.max(1, Math.round((_evSpendTime(t1) - _evSpendTime(t0)) / 86400000) + 1);
        let l1 = `${days} day${days === 1 ? '' : 's'}, ${n} spends, ${R(all)} in total`;
        if (ev.budget > 0) { const left = ev.budget - all; l1 += left >= 0 ? `, ${R(left)} under the ${R(ev.budget)} budget` : `, ${R(-left)} over the ${R(ev.budget)} budget`; }
        L.push(l1 + '.');
        if (fx && fx.distance > 0) L.push(`${Math.round(fx.distance).toLocaleString('en-IN')} km driven${fx.mileage > 0 ? ' at ' + fx.mileage.toFixed(1) + ' km/l' : ''}: fuel ${R(fx.spent)} (₹${fx.fuelPerKm.toFixed(2)}/km), ₹${fx.tripPerKm.toFixed(2)}/km all-in.`);
        else if (fx && fx.spent > 0) L.push(`Fuel ${R(fx.spent)}${fx.litres > 0 ? ' for ' + fx.litres.toFixed(0) + ' L at ₹' + fx.pricePerL.toFixed(1) + '/L' : ''}.`);
        const top = bd.byTag.filter(([k]) => k !== 'Other').slice(0, 3);
        if (top.length) L.push('Most went to ' + top.map(([k, v]) => `${k} ${R(v)} (${Math.round(v / (_evTotal(ev) || 1) * 100)}%)`).join(', ') + '.');
        const day = bd.byDay.slice().sort((a, b) => b[1] - a[1])[0];
        if (day) L.push(`Costliest day: ${day[0]}, ${R(day[1])}.`);
        const pl = _planStats(ev);
        if (pl.n && pl.booked > 0) L.push(`Stays: ${R(_planVsActual(ev).staysPaid)} paid of ${R(pl.booked)} planned.`);
        return L;
      }
      const rEv0 = APP.r_event;
      APP.r_event = function () {
        const r = rEv0.apply(this, arguments);
        try {
          const ev = _evById(S.eventId), el = $('evBody'); if (!ev || !el || S.evTab === 'plan') return r;
          const L = story(ev), hero = el.querySelector('.ev-hero');
          if (L.length && hero && (_evClosed(ev) || (ev.spends || []).length >= 5)) hero.insertAdjacentHTML('afterend', `<div class="ins-sharp"><div class="ins-sharp-label">◈ ${_evClosed(ev) ? 'TRIP SUMMARY' : 'SO FAR'}</div><div class="ins-sharp-text" style="font-size:13px;font-weight:600;line-height:1.5">${points(L)}</div></div>`);
        } catch (x) { console.warn('[story]', x); }
        return r;
      };
      function points(L) {
        const lab = x => /km driven/.test(x) ? 'Driving' : /^Most went/.test(x) ? 'Top tags' : /^Costliest/.test(x) ? 'Costliest day' : /^Stays/.test(x) ? 'Stays' : /spends/.test(x) ? 'Overview' : 'Note';
        const parts = x => x.replace(/^(Costliest day: |Stays: |Most went to )/, '').replace(/\.$/, '').split(/, (?=\S)|: /);
        return '<table class="ev-tbl ev-sofar">' + L.map(x => `<tr><th>${lab(x)}</th><td>${parts(x).map(esc).join('<br>')}</td></tr>`).join('') + '</table>';
      }
      const rt0 = window._evReportText;
      window._evReportText = function (ev) {
        const t = rt0(ev), L = story(ev); if (!L.length) return t;
        const i = t.indexOf('\n\n'); return i < 0 ? t : t.slice(0, i) + '\n\n' + L.join('\n') + t.slice(i);
      };

      // ════════ 6  MILEAGE: a part-fill with no odometer still counts ════════
      // Full tank to full tank: litres of EVERY fill between two full fills are added, including part-fills where
      // you did not note the odometer (placed by date, then entry time). Replaces _fuelMileage from js/bal/events.
      window._fuelMileage = function (fillsIn) {
        const fills = _fuelSort([...fillsIn]);
        const before = (x, y) => x.time !== y.time ? x.time < y.time : String(x.spend.timestamp) < String(y.spend.timestamp);
        const anchors = fills.filter(f => f.odo && f.full && f.litres > 0).sort((a, b) => a.odo - b.odo);
        const legs = [];
        for (let i = 1; i < anchors.length; i++) {
          const a = anchors[i - 1], b = anchors[i], km = b.odo - a.odo; if (!(km > 0)) continue;
          const lit = fills.filter(f => f.litres > 0 && f !== a && (f === b || (f.odo ? (f.odo > a.odo && f.odo <= b.odo) : (before(a, f) && before(f, b))))).reduce((x, f) => x + f.litres, 0);
          if (lit > 0) legs.push({ from: a.odo, to: b.odo, km, litres: lit, kmpl: km / lit, toId: b.id });
        }
        if (legs.length) { const km = legs.reduce((x, l) => x + l.km, 0), lit = legs.reduce((x, l) => x + l.litres, 0); return { legs, mileage: km / lit, src: 'full tank to full tank', km }; }
        const rd = fills.filter(f => f.odo);
        if (rd.length >= 2 && rd[rd.length - 1].odo > rd[0].odo) {
          const km = rd[rd.length - 1].odo - rd[0].odo, lit = rd.slice(1).reduce((x, f) => x + f.litres, 0);
          if (lit > 0) return { legs: [], mileage: km / lit, src: 'approx: distance / litres', km };
        }
        return { legs: [], mileage: 0, src: '', km: 0 };
      };
      window.ASSIST = { parseFuel, tagGroups, story, matchRows, activeEvent };
    })();
