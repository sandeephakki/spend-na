    // ════════════════════════════════════════════════════════════════
    //  UI — js/ui/events/events.js  (v7.2)
    //  Events list (sEvents), event detail (sEvent), Add Spend event
    //  chips (+ trip payer/split), people modal, Home line. Loads AFTER
    //  app.js (needs APP) and BEFORE core/app-init.js (calls APP.boot()).
    //  Logic: js/bal/events/events.js. Every user string goes through esc().
    // ════════════════════════════════════════════════════════════════

    function _evSrcLabel(k) { const s = SRCS.find(x => x.k === k); return s ? s.l : 'Not set'; }
    const _evR = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN');

    function _evRange(ev) { return _evDatesText(ev) || _evRangeDerived(ev); }

    const _evKm = n => Math.round(+n || 0).toLocaleString('en-IN') + ' km';

    function _evBars(rows, total, label) {
      if (!rows.length) return '';
      return rows.map(([k, v]) => {
        const pct = total > 0 ? Math.round((v / total) * 100) : 0;
        return `<div class="ev-bar-row"><div class="ev-bar-top"><span>${esc(label(k))}</span><span>${fmtF(v)} · ${pct}%</span></div><div class="ev-bar-track"><div class="ev-bar-fill" style="width:${pct}%"></div></div></div>`;
      }).join('');
    }

    function _eventsHomeLine() {
      const evs = _evOpenList();
      const head = `<div class="sec-row" style="margin-top:4px"><span class="sec-lbl">EVENTS</span><button class="sec-lnk" onclick="APP.go('events')">All events ›</button></div>`;
      const cm = offsetMonthStr(0), eo = _evOutflow(cm);
      const mline = eo > 0 ? `<div class="ev-sub" style="margin:-2px 4px 8px">${esc(cm)}: regular ${fmtF(summary(cm).total)} + events ${fmtF(eo)} = ${fmtF(summary(cm).total + eo)} out</div>` : '';
      if (!evs.length) {
        return head + mline + `<div class="act" onclick="APP.go('events')" style="cursor:pointer"><div class="act-ic">🎉</div><div class="act-inf"><div class="act-t">Track a special event</div><div class="act-s">Functions and trips, kept out of monthly totals</div></div><div class="act-ar">›</div></div>`;
      }
      return head + mline + evs.slice(0, 3).map(ev =>
        `<div class="act" onclick="APP.evOpen('${esc(ev.id)}')" style="cursor:pointer"><div class="act-ic">${_evIsTrip(ev) ? '🧳' : '🎉'}</div><div class="act-inf"><div class="act-t">${esc(ev.name)}</div><div class="act-s">${fmtF(_evAll(ev))} · ${(ev.spends || []).length} spend${(ev.spends || []).length === 1 ? '' : 's'} · not in monthly totals</div></div><div class="act-ar">›</div></div>`
      ).join('');
    }

    // Closed events as History records (called from r_history in app.js). month = where the row sits.
    function _evClosedRecords(q) {
      const t = String(q || '').trim().toLowerCase();
      return _evList().filter(ev => _evClosed(ev) && (!t || ev.name.toLowerCase().includes(t)))
        .map(ev => ({ id: ev.id, name: ev.name, month: _evCloseMonth(ev), total: _evTotal(ev), count: (ev.spends || []).length, range: _evRange(ev), split: _evIsTrip(ev) }));
    }
    function _evRecordCard(r) {
      return `<div class="ev-rec" onclick="APP.evOpen('${esc(r.id)}')"><div class="ev-rec-ic">${r.split ? '🧳' : '🎉'}</div><div class="ev-rec-l"><div class="ev-rec-t">${esc(r.name)}</div><div class="ev-rec-s">Event · ${esc(r.range)} · ${r.count} spend${r.count === 1 ? '' : 's'}</div></div><div class="ev-rec-r"><div class="ev-rec-a">${fmtF(r.total)}</div><div class="ev-rec-n">not in totals</div></div></div>`;
    }
    function _evLocked(ev) { if (_evClosed(ev)) { toast('This event is closed. Reopen it to make changes'); return true; } return false; }

    Object.assign(APP, {
      evSetFilter(f) { S.evFilter = f; this.r_events(); },
      r_events() {
        if (_evBackfill()) _commitSave();
        const all = _evList();
        const el = document.getElementById('evListBody');
        if (!all.length) {
          el.innerHTML = `<div class="empty-state"><div style="font-size:40px">🎉</div><div class="empty-t">No events yet</div><div class="empty-s">Create one for a function or a trip. Its spends stay out of your monthly reports.</div><button class="ev-btn" onclick="APP.evNew()">Create event</button></div>`;
          return;
        }
        const nOpen = all.filter(e => !_evClosed(e)).length, nClosed = all.length - nOpen;
        const f = S.evFilter || 'open';
        const evs = all.filter(e => f === 'all' ? true : (f === 'closed' ? _evClosed(e) : !_evClosed(e)))
          .sort((a, b) => f === 'closed' ? String(b.closedAt || '').localeCompare(String(a.closedAt || '')) : 0);
        const chip = (k, label) => `<div class="ev-chip${f === k ? ' on' : ''}" onclick="APP.evSetFilter('${k}')">${label}</div>`;
        const bar = `<div class="ev-chiprow" style="margin:0 0 12px">${chip('open', 'Open (' + nOpen + ')')}${chip('closed', 'Closed (' + nClosed + ')')}${chip('all', 'All (' + all.length + ')')}</div>`;
        const items = evs.length ? evs.map(ev => {
          const n = (ev.spends || []).length;
          const bud = ev.budget > 0 ? ` · budget ${fmtF(ev.budget)}` : '';
          const badge = _evClosed(ev) ? ` <span class="ev-badge">Closed</span>` : '';
          return `<div class="ins-card ev-item" onclick="APP.evOpen('${esc(ev.id)}')"><div class="ev-item-t">${_evIsTrip(ev) ? '🧳 ' : ''}${esc(ev.name)}${badge}</div><div class="ev-item-amt">${fmtF(_evAll(ev))}</div><div class="ev-item-s">${n} spend${n === 1 ? '' : 's'} · ${esc(_evRange(ev))}${bud}</div></div>`;
        }).join('') : `<div class="ev-sub" style="padding:14px 4px">${f === 'closed' ? 'No closed events yet. Close an event from its screen when it is finished.' : 'No open events. Tap + New to start one.'}</div>`;
        el.innerHTML = bar + items;
      },

      evOpen(id) { S.eventId = id; this.go('event'); },

      r_event() {
        if (_evBackfill()) _commitSave();
        const ev = _evById(S.eventId);
        const el = document.getElementById('evBody');
        if (!ev) { this.go('events'); return; }
        document.getElementById('evTitle').textContent = ev.name;
        const trip = _evIsTrip(ev), closed = _evClosed(ev);
        const hb = document.querySelector('#sEvent .shdr-action'); if (hb) hb.style.visibility = closed ? 'hidden' : '';
        // v7.3: Spends | Plan tabs
        if (S.evTabFor !== ev.id) { S.evTabFor = ev.id; S.evTab = 'spends'; }
        const tabBar = this._evTabBar(ev);
        if (S.evTab === 'plan') { el.innerHTML = tabBar + this._planView(ev); this._planBind(el); return; }
        const tot = _evTotal(ev), spends = _evSorted(ev), bd = _evBreakdown(ev);
        const cands = closed ? [] : _evCandidates(ev);
        const card = (title, body) => body ? `<div class="ins-card"><div class="ins-card-title">${title}</div>${body}</div>` : '';
        const sharp = (label, text) => `<div class="ins-sharp"><div class="ins-sharp-label">◈ ${label}</div><div class="ins-sharp-text">${text}</div></div>`;
        const counted = spends.filter(t => !_evIsPersonalSpend(t)), persN = spends.length - counted.length;
        const allTot = _evAll(ev), persTot = allTot - tot;
        const biggest = spends.reduce((m, t) => Math.max(m, t.amount || 0), 0);
        let budgetBar = '', tile2;
        if (ev.budget > 0) {
          const left = ev.budget - allTot, pct = Math.min(Math.round((allTot / ev.budget) * 100), 100);
          budgetBar = `<div class="ev-bar-track" style="margin-top:12px"><div class="ev-bar-fill${left < 0 ? ' over' : ''}" style="width:${pct}%"></div></div>`;
          tile2 = `<div class="ins-stat"><div class="ins-stat-val" style="color:${left < 0 ? 'var(--err)' : 'var(--ink)'}">${fmtF(Math.abs(left))}</div><div class="ins-stat-lbl">${left >= 0 ? 'Budget left' : 'Over budget'}</div><div class="ins-stat-sub" style="color:var(--slate)">of ${fmtF(ev.budget)}</div></div>`;
        } else {
          tile2 = `<div class="ins-stat"><div class="ins-stat-val">${fmtF(biggest)}</div><div class="ins-stat-lbl">Largest spend</div><div class="ins-stat-sub" style="color:var(--slate)">${spends.length ? 'avg ' + fmtF(Math.round(allTot / spends.length)) : 'none yet'}</div></div>`;
        }
        const candHtml = cands.length ? `<div class="ev-note"><div>${cands.length} regular spend${cands.length === 1 ? '' : 's'} tagged #${esc(_evSlug(ev.name))} (${fmtF(cands.reduce((s, t) => s + (t.amount || 0), 0))}) still count in monthly reports.</div><button class="ev-btn ev-btn-sm" onclick="APP.evMoveTagged('${esc(ev.id)}')">Move here</button></div>` : '';
        const rowSub = t => `${esc(t.date)} · ` + (trip ? `paid by ${esc(_evPayerName(ev, t))} · ${esc(_evSplitLabel(ev, t))}` : esc(_evSrcLabel(t.source))) + ((t.tags || []).length ? ' · ' + (t.tags || []).map(g => '#' + esc(g)).join(' ') : '');
        // event + other tag filter (the event's own tag is on every spend, so it is not offered as a filter)
        if (S.evTagFor !== ev.id) { S.evTagFor = ev.id; S.evTagF = null; }
        const own = _evOwnTags(ev), tc = {}, tl = {};
        spends.forEach(t => new Set((t.tags || []).map(g => String(g).toLowerCase())).forEach(k => { if (!own.has(k)) tc[k] = (tc[k] || 0) + 1; }));
        spends.forEach(t => (t.tags || []).forEach(g => { const k = String(g).toLowerCase(); if (!tl[k]) tl[k] = String(g); }));
        const tagKeys = Object.keys(tc).sort((a, b) => tc[b] - tc[a]);
        if (S.evTagF && !tagKeys.includes(S.evTagF)) S.evTagF = null;
        const shown = S.evTagF ? spends.filter(t => (t.tags || []).some(g => String(g).toLowerCase() === S.evTagF)) : spends;
        const shownTot = shown.reduce((x, t) => x + (_evIsPersonalSpend(t) ? 0 : (t.amount || 0)), 0);
        const tagBar = tagKeys.length ? `<div class="ev-chiprow ev-tags"><div class="ev-chip${S.evTagF ? '' : ' on'}" data-tf="">All (${spends.length})</div>${tagKeys.map(k => `<div class="ev-chip${S.evTagF === k ? ' on' : ''}" data-tf="${esc(k)}">#${esc(tl[k])} (${tc[k]})</div>`).join('')}</div>` : '';
        const list = shown.length ? shown.map(t =>
          `<div class="ev-row${_evIsPersonalSpend(t) ? ' ev-personal' : ''}" onclick="APP.evSpendMenu('${esc(ev.id)}','${esc(t.id)}')"><div class="ev-row-l"><div class="ev-row-t">${esc(t.merchant)}</div><div class="ev-row-s">${rowSub(t)}</div></div><div class="ev-row-a">${fmtF(t.amount)}</div>${closed ? '' : '<div class="ev-row-ed" aria-hidden="true">✎</div>'}</div>`
        ).join('') : `<div class="ev-sub" style="padding:8px 0">${S.evTagF ? 'No spends with this tag.' : 'No spends yet. Tap Add spend.'}</div>`;
        const where = tot > 0 ? card('WHERE IT WENT', _evBars(bd.byTag, tot, k => k) + `<div class="ev-sub" style="margin-top:10px">Grouped by tag: fuel first, then the most specific tag on each spend.</div>`) : '';
        const byDay = bd.byDay.length ? card('BY DAY', _evBars(bd.byDay, tot, k => k)) : '';

        let tripHtml = '', paidVia = card('PAID VIA', _evBars(bd.bySrc, tot, _evSrcLabel));
        if (trip) {
          const c = _evSplitCalc(ev);
          paidVia = '';
          const sign = n => Math.abs(n) < 0.5 ? '<span class="ev-sub">settled</span>' : (n >= 0 ? `<span class="ev-pos">gets ${_evR(n)}</span>` : `<span class="ev-neg">pays ${_evR(-n)}</span>`);
          const settle = c.transfers.length
            ? c.transfers.map(x => sharp('SETTLEMENT', `${esc(x.from)} pays ${esc(x.to)} ${_evR(x.amount)}`)).join('')
            : sharp('SETTLEMENT', c.shared > 0 ? 'All settled' : 'No shared spends yet');
          tripHtml = `
            ${settle}
            ${card('WHO OWES WHAT', `<table class="ev-tbl"><tr><th>Person</th><th>Share</th><th>Paid</th><th>Balance</th></tr>${c.people.map(p => `<tr><td>${esc(p.name)}</td><td>${_evR(p.share)}</td><td>${_evR(p.paid)}</td><td>${sign(p.net)}</td></tr>`).join('')}</table><div class="ev-sub" style="margin-top:10px">Everyone shares equally.${c.personal > 0 ? ' Personal spends of ' + _evR(c.personal) + ' are recorded but not shared.' : ''}</div>`)}`;
        }
        el.innerHTML = tabBar + `
          <div class="ins-card ev-hero">
            <div class="ins-card-title">TOTAL SPENT</div>
            <div class="ev-total">${fmtF(allTot)}</div>
            <div class="ev-sub">${esc(_evRange(ev))} · tag #${esc(_evTagOf(ev))}</div>
            ${budgetBar}
            ${trip && persN ? `<div class="ev-sub" style="margin-top:8px">Shared ${fmtF(tot)} · Personal ${fmtF(persTot)} (not split)</div>` : ''}
            <div class="ev-sub" style="margin-top:10px">Not in monthly totals, limits or Insights. It does reduce your account balance.</div>
          </div>
          <div class="ins-stat-row">
            <div class="ins-stat"><div class="ins-stat-val">${spends.length}</div><div class="ins-stat-lbl">Spends</div><div class="ins-stat-sub" style="color:var(--teal)">${persN ? persN + ' personal' : (trip ? 'all shared' : 'all counted')}</div></div>
            ${tile2}
          </div>
          ${closed ? `<div class="ins-sharp"><div class="ins-sharp-label">◈ CLOSED</div><div class="ins-sharp-text">Closed ${esc(_evFmtISO(String(ev.closedAt || '').slice(0, 10)))}. It sits in History as an event record.</div></div><button class="ev-btn" style="width:100%" onclick="APP.evReopen('${esc(ev.id)}')">Reopen event</button>` : `<button class="ev-btn" style="width:100%" onclick="APP.evAddSpend('${esc(ev.id)}')">+ Add spend</button>
          <div class="ev-actions"><button class="ev-btn ev-btn-ghost" onclick="APP.evPickRegular('${esc(ev.id)}')">From monthly spends</button><button class="ev-btn ev-btn-ghost" onclick="APP.evPeople('${esc(ev.id)}')">${trip ? 'People (' + ev.people.length + ')' : 'Split with others'}</button></div>`}
          <div class="ev-actions"><button class="ev-btn ev-btn-ghost" onclick="APP.evShare('${esc(ev.id)}')">Share report</button><button class="ev-btn ev-btn-ghost" onclick="APP.evPrint()">${ev.type === 'trip' ? 'Trip' : 'Event'} Expenses report</button></div>
          ${candHtml}
          ${trip && !closed && tot === 0 && persN > 0 ? `<div class="ev-note"><div>All spends here are marked Personal, so nothing is being split. If you are paying for everything yourself, turn the split off.</div><button class="ev-btn ev-btn-sm" onclick="APP.evTrackAlone('${esc(ev.id)}')">Track alone</button></div>` : ''}
          ${tripHtml}
          ${this._evFuelCard(ev)}
          ${this._evPeriodCard(ev)}
          ${where}
          ${byDay}
          ${paidVia}
          ${!trip && !bd.byDay.length && bd.byMonth.length > 1 ? card('BY MONTH', _evBars(bd.byMonth, tot, k => k)) : ''}
          <div class="ins-card" style="padding-top:14px;padding-bottom:6px"><div class="ins-card-title">${trip ? 'LEDGER' : 'ALL SPENDS'}${closed ? '' : ' · TAP TO EDIT'}</div>${tagBar}${S.evTagF ? `<div class="ev-tagtot"><span>#${esc(tl[S.evTagF])} total · ${shown.length} spend${shown.length === 1 ? '' : 's'}</span><b>${fmtF(shownTot)}</b></div>` : ''}${list}</div>
          ${closed ? '' : `<button class="ev-btn ev-btn-ghost ev-noprint" style="width:100%;margin:6px 0 0" onclick="APP.evClose('${esc(ev.id)}')">Close event</button>`}
          <button class="ev-btn ev-btn-danger ev-noprint" onclick="APP.evDelete('${esc(ev.id)}')">Delete event</button>`;
        el.querySelectorAll('[data-tf]').forEach(c => { c.onclick = () => APP.evTagFilter(c.dataset.tf); });
        this._planBind(el);
      },

      evAddSpend(id) { const ev = _evById(id); if (!ev || _evLocked(ev)) return; S._addEventPre = id; this.go('add'); },

      // ── create / edit ──
      _evForm(ev) {
        const bud = ev && ev.budget > 0 ? fmtINR(ev.budget) : '';
        safeModal(ev ? 'Edit event' : 'New event',
          `<label class="s-lbl" for="evNm">NAME</label><input class="s-in" id="evNm" type="text" inputmode="text" maxlength="60" placeholder="e.g. Gujarat road trip" value="${esc(ev ? ev.name : '')}">
           <label class="s-lbl" for="evBud">BUDGET (OPTIONAL)</label><input class="s-in" id="evBud" type="text" inputmode="decimal" placeholder="e.g. 5,00,000" value="${esc(bud)}">
           <div style="display:flex;gap:8px"><div style="flex:1;min-width:0"><label class="s-lbl" for="evSd">START DATE</label><input class="s-in" id="evSd" type="date" value="${esc(ev && ev.startDate || '')}"></div><div style="flex:1;min-width:0"><label class="s-lbl" for="evEd">END DATE</label><input class="s-in" id="evEd" type="date" value="${esc(ev && ev.endDate || '')}"></div></div>
           <div style="display:flex;gap:8px"><div style="flex:1;min-width:0"><label class="s-lbl" for="evO1">START ODOMETER (KM)</label><input class="s-in" id="evO1" type="text" inputmode="decimal" maxlength="8" value="${esc(ev && ev.startOdo > 0 ? String(ev.startOdo) : '')}"></div><div style="flex:1;min-width:0"><label class="s-lbl" for="evO2">END ODOMETER (KM)</label><input class="s-in" id="evO2" type="text" inputmode="decimal" maxlength="8" value="${esc(ev && ev.endOdo > 0 ? String(ev.endOdo) : '')}"></div></div>
           ${ev ? '' : '<div class="ev-sub" style="margin-top:10px">Need to split the cost with others? Open the event and tap Split with others.</div>'}`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() },
           { l: 'Save', c: 'mb-ok', a: () => this.evSaveForm(ev ? ev.id : null) }]);
      },
      evNew() { this._evForm(null); },
      evEdit(id) { const ev = _evById(id); if (ev && !_evLocked(ev)) this._evForm(ev); },

      evSaveForm(id) {
        const name = (document.getElementById('evNm')?.value || '').trim();
        const budget = parseINR(document.getElementById('evBud')?.value || '0') || 0;
        if (!name) { toast('Enter an event name'); return; }
        if (budget < 0 || budget > 99999999) { toast('Check the budget amount'); return; }
        if (!Array.isArray(D.events)) D.events = [];
        if (D.events.some(e => e.id !== id && e.name.trim().toLowerCase() === name.toLowerCase())) { toast('An event with this name exists'); return; }
        const sd = document.getElementById('evSd')?.value || '', ed = document.getElementById('evEd')?.value || '';
        if (sd && ed && ed < sd) { toast('End date is before start date'); return; }
        const o1 = parseFloat(document.getElementById('evO1')?.value) || 0, o2 = parseFloat(document.getElementById('evO2')?.value) || 0;
        if (o1 < 0 || o2 < 0 || (o1 > 0 && o2 > 0 && o2 <= o1)) { toast('End odometer must be above start'); return; }
        let ev;
        if (id) {
          ev = _evById(id); if (!ev.tag) ev.tag = _evTagOf(ev); /* freeze the tag before a rename */ ev.name = name; ev.budget = budget; ev.startDate = sd; ev.endDate = ed; ev.startOdo = o1; ev.endOdo = o2;
        } else {
          ev = { id: _evMkId(), name, type: 'personal', budget, created: new Date().toISOString(), spends: [], startDate: sd, endDate: ed, startOdo: o1, endOdo: o2, tag: _evUniqueTag(name) };
          recordTagUsage(ev.tag);
          D.events.unshift(ev);
        }
        _commitSave();
        this.cm();
        S.eventId = ev.id;
        if (!id && _evCandidates(ev).length) { this.evMoveTagged(ev.id); return; }
        this.go('event');
      },

      // ── people (equal split) ──
      _evReadPeople() {
        S._evDraft = [...document.querySelectorAll('#evPeopleBox .ev-prow')].map(r => ({ id: r.dataset.id, name: r.querySelector('[data-pn]').value }));
      },
      evPeople(id) {
        const ev = _evById(id); if (!ev || _evLocked(ev)) return;
        S._evDraft = (ev.people && ev.people.length) ? ev.people.map(p => ({ id: p.id, name: p.name })) : _evPeopleDefault();
        this._evPeopleModal(ev);
      },
      _evPeopleModal(ev) {
        const d = S._evDraft;
        safeModal(d.length >= 2 ? 'People' : 'Split with others',
          `<div class="ev-sub">Add everyone who shares the cost, including you. Everyone pays an equal share. Fewer than 2 people means no split.</div>
           <div id="evPeopleBox" style="margin-top:12px">${d.map(p => `<div class="ev-prow" data-id="${esc(p.id)}"><input class="s-in" data-pn type="text" maxlength="30" value="${esc(p.name)}" aria-label="Name"><button class="ev-x" onclick="APP._evDelPerson('${esc(ev.id)}','${esc(p.id)}')" aria-label="Remove">✕</button></div>`).join('')}</div>
           <button class="sec-lnk" style="margin:4px 0 0" onclick="APP._evAddPerson('${esc(ev.id)}')">+ Add person</button>
           ${(ev.people && ev.people.length) ? `<div style="margin-top:14px"><button class="sec-lnk" style="color:var(--err)" onclick="APP.evTrackAlone('${esc(ev.id)}')">Track alone (turn split off)</button></div>` : ''}`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() }, { l: 'Save', c: 'mb-ok', a: () => this._evSavePeople(ev.id) }]);
      },
      _evAddPerson(id) {
        const ev = _evById(id); this._evReadPeople();
        S._evDraft.push({ id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), name: 'Person ' + (S._evDraft.length + 1) });
        this._evPeopleModal(ev);
      },
      _evDelPerson(id, pid) {
        const ev = _evById(id); this._evReadPeople();
        if (S._evDraft.length <= 1) { toast('Keep at least yourself'); return; }
        S._evDraft = S._evDraft.filter(p => p.id !== pid);
        this._evPeopleModal(ev);
      },
      _evSavePeople(id) {
        const ev = _evById(id); this._evReadPeople();
        const out = [];
        for (const p of S._evDraft) {
          const name = String(p.name || '').trim();
          if (!name) { toast('Every person needs a name'); return; }
          out.push({ id: p.id, name });
        }
        const names = out.map(p => p.name.toLowerCase());
        if (new Set(names).size !== names.length) { toast('Two people have the same name'); return; }
        const keep = new Set(out.map(p => p.id));
        if (out.length < 2) { ev.people = out; _evSplitClear(ev); delete ev.groups; _commitSave('Split turned off'); this.cm(); this.r_event(); return; }
        // spends that referenced someone who was removed: payer becomes the first person, share list drops them
        let moved = 0;
        (ev.spends || []).forEach(t => {
          if (!keep.has(t.paidBy)) { t.paidBy = out[0].id; moved++; }
          if (Array.isArray(t.split)) { const f = t.split.filter(x => keep.has(x)); t.split = f.length ? f : 'all'; }
          if (t.split === undefined) t.split = 'all';
        });
        if (ev.lastPaidBy && !keep.has(ev.lastPaidBy)) delete ev.lastPaidBy;
        ev.people = out; delete ev.groups;
        _commitSave(moved ? `People saved. ${moved} spend${moved === 1 ? '' : 's'} paid by a removed person now show ${out[0].name} as payer` : 'People saved'); this.cm(); this.r_event();
      },
      evTrackAlone(id) {
        const ev = _evById(id); if (!ev) return;
        userModal('Turn split off?', `"${ev.name}" will be tracked as one person. Who-paid and shared-by details on its spends are cleared, and personal spends count in the total again. Amounts stay.`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() },
           { l: 'Track alone', c: 'mb-ok', a: () => { ev.people = []; delete ev.groups; _evSplitClear(ev); _commitSave('Split turned off'); this.cm(); this.r_event(); } }]);
      },

      // ── report share / print ──
      evShare(id) {
        const ev = _evById(id); if (!ev) return;
        const text = _evReportText(ev);
        if (navigator.share) { navigator.share({ title: ev.name, text }).catch(() => { }); }
        else { navigator.clipboard.writeText(text).then(() => toast('Report copied')).catch(() => toast('Share not available')); }
      },
      evPrint() { try { window.print(); } catch (e) { toast('Print not available'); } },

      // ── move regular spends tagged with the event name into it ──
      evMoveTagged(id) {
        const ev = _evById(id); if (!ev) return;
        const c = _evCandidates(ev);
        if (!c.length) { toast('No tagged spends found'); this.go('event'); return; }
        const tot = c.reduce((s, t) => s + (t.amount || 0), 0);
        userModal('Move tagged spends?',
          `Found ${c.length} spend${c.length === 1 ? '' : 's'} tagged #${_evSlug(ev.name)} totalling ${fmtF(tot)}. Moving them into "${ev.name}" removes them from monthly reports, History and Insights. You can move each one back later.`,
          [{ l: 'Keep as regular', c: 'mb-nil', a: () => { this.cm(); this.go('event'); } },
           { l: `Move ${c.length} here`, c: 'mb-ok', a: () => {
              if (_evIsTrip(ev)) c.forEach(t => { t.paidBy = ev.people[0].id; t.split = 'all'; });
              _evMoveIn(ev, c); _commitSave(); this.cm(); S.eventId = ev.id; this.go('event');
              toast(`${c.length} spend${c.length === 1 ? '' : 's'} moved to ${ev.name}`);
            } }]);
      },

      evSpendMenu(evId, spendId) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const t = (ev.spends || []).find(s => s.id === spendId); if (!t) return;
        const trip = _evIsTrip(ev);
        const d = new Date(_evSpendTime(t)), iso = isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        let tripUi = '';
        if (trip) {
          const inSplit = p => Array.isArray(t.split) ? t.split.includes(p.id) : t.split !== 'personal';
          tripUi = `<label class="s-lbl" for="evPb">PAID BY</label><select class="s-in" id="evPb">${ev.people.map(p => `<option value="${esc(p.id)}"${p.id === t.paidBy ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
            <span class="s-lbl">SHARED BY</span><div id="evSplitBox">${ev.people.map(p => `<label class="ev-chk"><input type="checkbox" data-pid="${esc(p.id)}"${inSplit(p) ? ' checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>
            <label class="ev-chk"><input type="checkbox" id="evPers"${t.split === 'personal' ? ' checked' : ''}> Personal purchase (not shared)</label>`;
        }
        const fuelUi = _evHasFuelTag(t) ? `<span class="s-lbl">FUEL FILL</span><input class="s-in" id="evFv" type="text" inputmode="text" maxlength="24" list="evVehList" placeholder="Vehicle, e.g. Innova" aria-label="Vehicle" value="${esc(t.vehicle || '')}"><datalist id="evVehList">${_fuelVehicles().map(v => `<option value="${esc(v)}">`).join('')}</datalist><div style="display:flex;gap:8px;margin-top:8px"><input class="s-in" id="evFo" type="text" inputmode="decimal" maxlength="8" placeholder="Odometer km" aria-label="Odometer km" value="${esc(+t.odo > 0 ? String(t.odo) : '')}" style="flex:1;min-width:0;margin:0"><input class="s-in" id="evFl" type="text" inputmode="decimal" maxlength="7" placeholder="${_evParseLitres(t.merchant) ? 'Litres (' + _evParseLitres(t.merchant) + ' from name)' : 'Litres'}" aria-label="Litres" value="${esc(+t.litres > 0 ? String(t.litres) : '')}" style="flex:1;min-width:0;margin:0"></div><label class="ev-chk"><input type="checkbox" id="evFf"${t.full === true ? ' checked' : ''}> Tank filled to full</label>` : '';
        safeModal('Edit spend',
          `<label class="s-lbl" for="evDs">WHAT WAS IT FOR?</label><input class="s-in" id="evDs" type="text" inputmode="text" maxlength="100" value="${esc(t.merchant || '')}">
           <div style="display:flex;gap:8px"><div style="flex:1;min-width:0"><label class="s-lbl" for="evAm">AMOUNT (₹)</label><input class="s-in" id="evAm" type="text" inputmode="decimal" maxlength="12" value="${esc(String(t.amount || ''))}"></div><div style="flex:1;min-width:0"><label class="s-lbl" for="evDt">DATE</label><input class="s-in" id="evDt" type="date" value="${esc(iso)}"></div></div>
           <label class="s-lbl" for="evSr">PAID VIA</label><select class="s-in" id="evSr">${SRCS.map(x => `<option value="${esc(x.k)}"${x.k === t.source ? ' selected' : ''}>${esc(x.l)}</option>`).join('')}</select>
           <label class="s-lbl" for="evTg">TAGS (COMMA SEPARATED)</label><input class="s-in" id="evTg" type="text" inputmode="text" maxlength="80" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc((t.tags || []).join(', '))}">
           <div class="ev-sub" style="margin-top:4px">#${esc(_evTagOf(ev))} is the event tag and stays on every spend. Tag it fuel to add litres and odometer.</div>
           ${fuelUi}
           ${tripUi}`,
          [{ l: 'Delete', c: 'mb-nil', a: () => { ev.spends = ev.spends.filter(s => s.id !== spendId); _commitSave('Spend deleted'); this.cm(); this.r_event(); } },
           { l: 'Move to monthly', c: 'mb-sec', a: () => { _evMoveOut(ev, spendId); _commitSave('Moved back to monthly spends'); this.cm(); this.r_event(); } },
           { l: 'Save', c: 'mb-ok', a: () => {
              const amt = parseINR(document.getElementById('evAm')?.value || '0');
              if (!(amt > 0) || amt > MAX_AMT) { toast('Enter a valid amount'); return; }
              const desc = (document.getElementById('evDs')?.value || '').trim() || 'Spend';
              const dv = document.getElementById('evDt')?.value;
              if (/^\d{4}-\d{2}-\d{2}$/.test(dv || '')) { const pk = _parseISODate(dv); t.date = pk.date; t.month = pk.month; } // native date input = exact ISO
              t.amount = amt; t.merchant = desc; t.source = document.getElementById('evSr')?.value || t.source;
              const tags = [...new Set((document.getElementById('evTg')?.value || '').split(',').map(x => x.trim().replace(/^#/, '')).filter(Boolean))].slice(0, 8);
              t.tags = tags; _evTagEnsure(ev, t); t.tags.forEach(g => recordTagUsage(g));
              if (document.getElementById('evFo')) {
                const od = parseFloat(document.getElementById('evFo').value), lt = parseFloat(document.getElementById('evFl').value);
                if (od > 0) t.odo = Math.round(od); else delete t.odo;
                if (lt > 0) t.litres = Math.round(lt * 100) / 100; else delete t.litres;
                t.full = !!document.getElementById('evFf')?.checked;
                const vv = this._fuelCanon(document.getElementById('evFv')?.value); if (vv) t.vehicle = vv; else delete t.vehicle;
              }
              if (trip) {
                t.paidBy = document.getElementById('evPb')?.value || t.paidBy;
                if (document.getElementById('evPers')?.checked) t.split = 'personal';
                else {
                  const ids = [...document.querySelectorAll('#evSplitBox input:checked')].map(i => i.dataset.pid);
                  if (!ids.length) { toast('Pick who shares this, or mark personal'); return; }
                  t.split = ids.length === ev.people.length ? 'all' : ids;
                }
              }
              _commitSave('Spend updated'); this.cm(); this.r_event();
            } }]);
      },

      // ── move regular (monthly) spends INTO an event ──
      _evAdopt(ev, txns) {
        if (_evIsTrip(ev)) txns.forEach(t => { t.paidBy = ev.lastPaidBy || ev.people[0].id; t.split = 'all'; });
        _evMoveIn(ev, txns);
        _commitSave();
      },
      hMoveToEvent(txId, evId) {
        const ev = _evById(evId), t = (D.transactions || []).find(x => x.id === txId); if (!ev || !t || _evLocked(ev)) return;
        userModal('Move to event?', `"${t.merchant}" (${fmtF(t.amount)}) will leave monthly reports, History and Insights and live only in "${ev.name}". You can move it back from the event.`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() },
           { l: 'Move', c: 'mb-ok', a: () => {
              this._evAdopt(ev, [t]); this.cm();
              const fb = document.getElementById('fBar'); if (fb) fb.innerHTML = '';
              this.r_history(); toast(`Moved to ${ev.name}`);
            } }]);
      },
      evPickRegular(evId) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const list = (D.transactions || []).slice(0, 120);
        if (!list.length) { toast('No monthly spends to move'); return; }
        safeModal('Move from monthly spends',
          `<input class="s-in" id="evPq" type="text" inputmode="text" placeholder="Search spends" aria-label="Search spends" oninput="APP._evPickFilter()">
           <div class="ev-picklist" id="evPickList">${list.map(t => `<label class="ev-pick" data-q="${esc((t.merchant + ' ' + (t.tags || []).join(' ') + ' ' + t.date + ' ' + t.month).toLowerCase())}"><input type="checkbox" data-id="${esc(t.id)}"><span class="ev-pick-t"><b>${esc(t.merchant)}</b><small>${esc(t.date)} ${esc(String(t.month || '').split(' ')[1] || '')} · ${fmtF(t.amount)}</small></span></label>`).join('')}</div>
           <div class="ev-sub" style="margin-top:6px">Showing your latest ${list.length}. Moved spends leave monthly reports.</div>`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() },
           { l: 'Move selected', c: 'mb-ok', a: () => {
              const ids = new Set([...document.querySelectorAll('#evPickList input:checked')].map(i => i.dataset.id));
              const picked = (D.transactions || []).filter(t => ids.has(t.id));
              if (!picked.length) { toast('Select at least one spend'); return; }
              this._evAdopt(ev, picked); this.cm(); S.eventId = ev.id; this.r_event();
              toast(`${picked.length} spend${picked.length === 1 ? '' : 's'} moved to ${ev.name}`);
            } }]);
      },
      _evPickFilter() {
        const q = (document.getElementById('evPq')?.value || '').trim().toLowerCase();
        document.querySelectorAll('#evPickList .ev-pick').forEach(r => { r.style.display = !q || r.dataset.q.includes(q) ? '' : 'none'; });
      },

      evTagFilter(k) { S.evTagF = (S.evTagF === k || !k) ? null : k; this.r_event(); },
      _evPeriodCard(ev) {
        const ps = _evPeriodSummary(ev); if (!ps.rows.length) return '';
        const rows = ps.rows.map(r => `<tr><td>${esc(r.month)}</td><td>${_evR(r.regular)}</td><td>${_evR(r.event)}</td><td>${_evR(r.together)}</td></tr>`).join('');
        const tot = ps.rows.length > 1 ? `<tr class="ev-tot"><td>Total</td><td>${_evR(ps.regular)}</td><td>${_evR(ps.event)}</td><td>${_evR(ps.together)}</td></tr>` : '';
        return `<div class="ins-card"><div class="ins-card-title">WITH YOUR MONTHLY SPENDING</div><table class="ev-tbl"><tr><th>Month</th><th>Monthly</th><th>Event</th><th>Together</th></tr>${rows}${tot}</table><div class="ev-sub" style="margin-top:10px">Monthly = your regular spends in those months (what limits and Insights use). Event = ${ps.split ? 'what you paid' : 'this event'}. Together is what left your account.${ps.split && Math.abs(ps.cost - ps.event) > 0.5 ? ' Whole event cost: ' + _evR(ps.cost) + '.' : ''}</div></div>`;
      },
      evClose(id) {
        const ev = _evById(id); if (!ev || _evClosed(ev)) return;
        const ps = _evPeriodSummary(ev);
        userModal('Close event?', `"${ev.name}" (${(ev.spends || []).length} spends): event ${_evR(ps.event)}, monthly ${_evR(ps.regular)}, together ${_evR(ps.together)}. It will be locked and shown in History as an event record. Nothing is deleted, and you can reopen it any time. It will no longer appear when adding spends.`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() },
           { l: 'Close event', c: 'mb-ok', a: () => { ev.status = 'closed'; ev.closedAt = new Date().toISOString(); _commitSave('Event closed'); this._evHistRefresh(); this.cm(); this.r_event(); const sb = document.querySelector('#sEvent .scr-body'); if (sb) sb.scrollTop = 0; } }]);
      },
      evReopen(id) {
        const ev = _evById(id); if (!ev) return;
        ev.status = 'open'; delete ev.closedAt; _commitSave('Event reopened'); this._evHistRefresh(); this.r_event(); const sb = document.querySelector('#sEvent .scr-body'); if (sb) sb.scrollTop = 0;
      },
      // History keeps its filter bar between visits: rebuild it so the Events pill appears / goes away
      _evHistRefresh() {
        const fb = document.getElementById('fBar'); if (fb) fb.innerHTML = '';
        if (S.histF === 'events' && !_evList().some(_evClosed)) S.histF = null;
      },
      evDelete(id) {
        const ev = _evById(id); if (!ev) return;
        const n = (ev.spends || []).length;
        const finish = (keep) => {
          if (keep) { [...(ev.spends || [])].forEach(s => _evMoveOut(ev, s.id)); }
          D.events = D.events.filter(e => e.id !== id);
          _commitSave('Event deleted'); this.cm(); S.eventId = null; this.go('events');
        };
        if (!n) { userModal('Delete event?', `"${ev.name}" has no spends.`, [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() }, { l: 'Delete', c: 'mb-ok', a: () => finish(false) }]); return; }
        userModal('Delete event?', `"${ev.name}" has ${n} spend${n === 1 ? '' : 's'} (${fmtF(_evTotal(ev))}). Keep them by moving back to regular spends, or delete everything.`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() },
           { l: 'Keep spends', c: 'mb-sec', a: () => finish(true) },
           { l: 'Delete all', c: 'mb-ok', a: () => finish(false) }]);
      },

      // ── Add Spend: event chips (+ trip payer / split) ──
      renderAddEventChips() {
        const row = document.getElementById('addEventSec'), el = document.getElementById('addEventChips');
        if (!row || !el) return;
        const evs = _evOpenList();
        row.style.display = evs.length ? '' : 'none';
        const chip = (id, label) => {
          const on = (S.addEvent || null) === id;
          return `<div data-ev="${esc(id || '')}" class="ev-chip${on ? ' on' : ''}">${esc(label)}</div>`;
        };
        el.innerHTML = chip(null, 'None') + evs.map(e => chip(e.id, e.name)).join('');
        const selEv = S.addEvent ? _evById(S.addEvent) : null;
        let note = document.getElementById('addEventTagNote');
        if (!note) { note = document.createElement('div'); note.id = 'addEventTagNote'; note.className = 'ev-sub'; el.parentNode.insertBefore(note, el.nextSibling); }
        note.textContent = selEv ? 'This spend gets the tag #' + _evTagOf(selEv) + ' automatically.' : '';
        el.onclick = (e) => { const c = e.target.closest('[data-ev]'); if (c) APP.selAddEvent(c.dataset.ev || null); };
        this._renderTripOpts();
        this._renderFuelOpts();
      },
      _renderTripOpts() {
        const box = document.getElementById('addTripOpts'); if (!box) return;
        const ev = S.addEvent ? _evById(S.addEvent) : null;
        if (!ev || !_evIsTrip(ev)) { box.innerHTML = ''; S.addPaidBy = null; S.addSplit = 'all'; return; }
        if (!S.addPaidBy || !ev.people.some(p => p.id === S.addPaidBy)) S.addPaidBy = ev.lastPaidBy && ev.people.some(p => p.id === ev.lastPaidBy) ? ev.lastPaidBy : ev.people[0].id;
        const sp = S.addSplit || 'all';
        const ch = (cls, attr, label) => `<div class="ev-chip${cls ? ' on' : ''}" ${attr}>${esc(label)}</div>`;
        box.innerHTML = `<div class="s-lbl" style="margin-top:12px">PAID BY</div><div id="evPayChips" class="ev-chiprow">${ev.people.map(p => ch(p.id === S.addPaidBy, `data-pay="${esc(p.id)}"`, p.name)).join('')}</div>
          <div class="s-lbl" style="margin-top:12px">SPLIT</div><div id="evSplitChips" class="ev-chiprow">${ch(sp === 'all', 'data-sp="all"', 'Everyone')}${ch(sp === 'personal', 'data-sp="personal"', 'Personal')}${ch(Array.isArray(sp), 'data-sp="pick"', 'Pick people')}</div>
          ${Array.isArray(sp) ? `<div id="evPickChips" class="ev-chiprow" style="margin-top:6px">${ev.people.map(p => ch(sp.includes(p.id), `data-pk="${esc(p.id)}"`, p.name)).join('')}</div>` : ''}`;
        box.onclick = (e) => {
          const pay = e.target.closest('[data-pay]'), spl = e.target.closest('[data-sp]'), pk = e.target.closest('[data-pk]');
          if (pay) { S.addPaidBy = pay.dataset.pay; }
          else if (spl) { const v = spl.dataset.sp; S.addSplit = v === 'pick' ? (Array.isArray(S.addSplit) ? S.addSplit : ev.people.map(p => p.id)) : v; }
          else if (pk) { const a = Array.isArray(S.addSplit) ? [...S.addSplit] : []; const i = a.indexOf(pk.dataset.pk); if (i >= 0) a.splice(i, 1); else a.push(pk.dataset.pk); S.addSplit = a; }
          else return;
          APP._renderTripOpts();
        };
      },
      // ── place a new spend into the selected event (shared by manual + Smart Add) ──
      _evPlace(txn) {
        { const e0 = S.addEvent ? _evById(S.addEvent) : null; if (e0) { _evTagEnsure(e0, txn); recordTagUsage(_evTagOf(e0)); } }
        this._fuelApply(txn); // vehicle / odometer / litres apply to monthly AND event spends
        const ev = S.addEvent ? _evById(S.addEvent) : null;
        if (!ev) return null;
        if (_evIsTrip(ev)) {
          txn.paidBy = S.addPaidBy || ev.people[0].id;
          txn.split = S.addSplit === 'personal' ? 'personal' : (Array.isArray(S.addSplit) && S.addSplit.length ? S.addSplit : 'all');
          ev.lastPaidBy = txn.paidBy;
        }
        ev.spends = [txn, ...(ev.spends || [])];
        S.eventId = ev.id;
        return ev;
      },

      // ── fuel block on Add Spend: shown whenever tag 'fuel' is on (monthly or event spend) ──
      _fuelCanon(name) {
        const n = String(name || '').trim().slice(0, 24); if (!n) return '';
        const hit = _fuelVehicles().find(v => v.toLowerCase() === n.toLowerCase());
        return hit || n;
      },
      _fuelApply(txn) {
        if (!_evHasFuelTag(txn)) return;
        const veh = this._fuelCanon(document.getElementById('addVeh')?.value);
        const lit = parseFloat(document.getElementById('addLitres')?.value), odo = parseFloat(document.getElementById('addOdo')?.value);
        if (veh) txn.vehicle = veh;
        if (lit > 0) txn.litres = Math.round(lit * 100) / 100;
        if (odo > 0) txn.odo = Math.round(odo);
        const fl = document.getElementById('addFull'); if (fl) txn.full = !!fl.checked;
      },
      _renderFuelOpts() {
        const box = document.getElementById('addFuelOpts'); if (!box) return;
        const on = (typeof _addTags !== 'undefined') && _addTags.some(g => String(g).toLowerCase() === 'fuel');
        if (!on) { if (box.innerHTML) box.innerHTML = ''; return; }
        if (box.innerHTML) { this._evFuelPreview(); return; } // keep what was typed
        const vs = _fuelVehicles(), def = vs[0] || '';
        box.innerHTML = `<div class="s-lbl" style="margin-top:12px">FUEL FILL</div>
          ${vs.length ? `<div class="ev-chiprow" id="addVehChips">${vs.map(v => `<div class="ev-chip${v === def ? ' on' : ''}" data-veh="${esc(v)}">${esc(v)}</div>`).join('')}</div>` : ''}
          <input class="s-in" id="addVeh" type="text" inputmode="text" maxlength="24" placeholder="Vehicle, e.g. Innova, RX-100, Dio" aria-label="Vehicle" autocapitalize="words" autocorrect="off" spellcheck="false" value="${esc(def)}" oninput="APP._fuelVehInput()" style="margin:8px 0 0">
          <div style="display:flex;gap:8px;margin-top:8px"><input class="s-in" id="addOdo" type="text" inputmode="decimal" maxlength="8" placeholder="Odometer km" aria-label="Odometer reading in km" oninput="APP._evFuelPreview()" style="flex:1;min-width:0;margin:0"><input class="s-in" id="addLitres" type="text" inputmode="decimal" maxlength="7" placeholder="Litres" aria-label="Litres filled" oninput="APP._evFuelPreview()" style="flex:1;min-width:0;margin:0"></div>
          <label class="ev-chk"><input type="checkbox" id="addFull" checked onchange="APP._evFuelPreview()"> Tank filled to full</label>
          <div class="ev-prev" id="addFuelPrev"></div>`;
        box.onclick = (e) => { const c = e.target.closest('[data-veh]'); if (c) { document.getElementById('addVeh').value = c.dataset.veh; APP._fuelVehInput(); } };
        this._evFuelPreview();
      },
      _fuelVehInput() {
        const v = (document.getElementById('addVeh')?.value || '').trim().toLowerCase();
        document.querySelectorAll('#addVehChips .ev-chip').forEach(c => c.classList.toggle('on', c.dataset.veh.toLowerCase() === v));
        this._evFuelPreview();
      },
      _evFuelPreview() {
        const el = document.getElementById('addFuelPrev'); if (!el) return;
        const veh = (document.getElementById('addVeh')?.value || '').trim();
        const amt = parseINR(document.getElementById('addAmt')?.value || '0') || 0;
        const lit = parseFloat(document.getElementById('addLitres')?.value) || 0, odo = parseFloat(document.getElementById('addOdo')?.value) || 0;
        const full = !!document.getElementById('addFull')?.checked;
        const vf = veh ? _fuelOfVehicle(_fuelAllFills(), veh) : [];
        const bits = [];
        if (amt > 0 && lit > 0) bits.push('₹' + (amt / lit).toFixed(1) + '/L');
        const rd = _fuelSort(vf.filter(f => f.odo));
        if (!odo && rd.length) bits.push('last reading ' + Math.round(rd[rd.length - 1].odo).toLocaleString('en-IN') + ' km');
        const prevs = rd.filter(f => f.odo < odo);
        if (odo > 0 && prevs.length) {
          const pv = prevs[prevs.length - 1], km = odo - pv.odo;
          bits.push(km + ' km since last fill');
          if (full && pv.full && lit > 0) bits.push((km / lit).toFixed(1) + ' km/l');
        }
        const st = vf.length ? _fuelStats(vf) : null;
        if (st && st.mileage > 0) bits.push(veh + ' avg ' + st.mileage.toFixed(1) + ' km/l');
        el.textContent = bits.length ? bits.join(' · ') : 'Add vehicle, odometer and litres to track mileage.';
      },

      // ── fuel card on the event screen ──
      _evFuelCard(ev) {
        const f = _evFuelCalc(ev); if (!f) return '';
        const kv = (k, v) => `<div class="ev-kv"><span>${k}</span><b>${v}</b></div>`;
        const rows = [kv('Fuel spent', fmtF(f.spent) + ` · ${f.count} fill${f.count === 1 ? '' : 's'}`)];
        const named = f.vehicles.filter(v => v.vehicle);
        if (named.length === 1) rows.push(kv('Vehicle', esc(named[0].vehicle)));
        if (f.multi) named.forEach(v => rows.push(kv(esc(v.vehicle), fmtF(v.stats.spent) + (v.stats.mileage > 0 ? ` · ${v.stats.mileage.toFixed(1)} km/l` : ''))));
        if (f.litres > 0) rows.push(kv('Litres', f.litres.toFixed(1) + ' L' + (f.estLitres ? ' (some read from names)' : '')), kv('Average price', '₹' + f.pricePerL.toFixed(1) + '/L'));
        if (f.distance > 0) rows.push(kv('Distance', _evKm(f.distance) + ` <span class="ev-sub">${esc(f.distSrc)}</span>`));
        if (f.mileage > 0) rows.push(kv('Mileage', f.mileage.toFixed(1) + ' km/l' + ` <span class="ev-sub">${esc(f.mileageSrc)}</span>`));
        if (f.distance > 0) rows.push(kv('Fuel cost per km', '₹' + f.fuelPerKm.toFixed(2)), kv('Total trip cost per km', '₹' + f.tripPerKm.toFixed(2)));
        const legs = f.legs.length > 1 ? `<div class="ev-sub" style="margin:10px 0 4px">PER FILL</div>` + f.legs.map(l => `<div class="ev-kv"><span>${Math.round(l.from).toLocaleString('en-IN')} → ${Math.round(l.to).toLocaleString('en-IN')} km</span><b>${l.kmpl.toFixed(1)} km/l</b></div>`).join('') : '';
        const hint = f.distance > 0 ? '' : `<div class="ev-sub" style="margin-top:10px">Add start and end odometer (Edit) or odometer on each fill to get mileage and cost per km.</div>`;
        return `<div class="ins-card"><div class="ins-card-title">FUEL</div>${rows.join('')}${legs}${hint}</div>`;
      },
      // ── history edit panel: fuel details for a monthly spend tagged fuel ──
      hSaveFuel(id) {
        const v = this._fuelCanon(document.getElementById('hfv_' + id)?.value);
        const od = parseFloat(document.getElementById('hfo_' + id)?.value), lt = parseFloat(document.getElementById('hfl_' + id)?.value);
        _txnUpdate(id, t => {
          const n = { ...t };
          if (v) n.vehicle = v; else delete n.vehicle;
          if (od > 0) n.odo = Math.round(od); else delete n.odo;
          if (lt > 0) n.litres = Math.round(lt * 100) / 100; else delete n.litres;
          n.full = !!document.getElementById('hff_' + id)?.checked;
          return n;
        });
        _commitSave(); const fb = document.getElementById('fBar'); if (fb) fb.innerHTML = '';
        this.r_history(); toast('Fuel details saved');
      },

      // ── Fuel & vehicles screen ──
      fuelToggle(i) { const el = document.getElementById('fuelFills_' + i); if (el) el.style.display = el.style.display === 'none' ? '' : 'none'; },
      r_fuel() {
        const el = document.getElementById('fuelBody');
        const fills = _fuelAllFills();
        if (!fills.length) {
          el.innerHTML = `<div class="empty-state"><div style="font-size:40px">⛽</div><div class="empty-t">No fuel spends yet</div><div class="empty-s">Tag a spend Fuel, then add the vehicle, odometer and litres. Mileage per vehicle shows up here.</div></div>`;
          return;
        }
        const tot = _fuelStats(fills), groups = _fuelByVehicle(fills);
        const kv = (k, v) => `<div class="ev-kv"><span>${k}</span><b>${v}</b></div>`;
        const yr = t => String(t.month || '').split(' ')[1] || '';
        const cards = groups.map((g, i) => {
          const st = g.stats, legMap = {}; st.legs.forEach(l => { legMap[l.toId] = l; });
          const last = st.legs.length ? st.legs[st.legs.length - 1] : null;
          const rows = [kv('Spent', fmtF(st.spent))];
          if (st.litres > 0) rows.push(kv('Litres', st.litres.toFixed(1) + ' L' + (st.estLitres ? ' (some read from names)' : '')), kv('Average price', '₹' + st.pricePerL.toFixed(1) + '/L'));
          if (st.mileage > 0) rows.push(kv('Average mileage', st.mileage.toFixed(1) + ' km/l <span class="ev-sub">' + esc(st.mileageSrc) + '</span>'));
          if (last) rows.push(kv('Last fill', last.kmpl.toFixed(1) + ' km/l'));
          if (st.kmCovered > 0) rows.push(kv('Distance tracked', Math.round(st.kmCovered).toLocaleString('en-IN') + ' km'));
          if (st.mileage === 0) rows.push(`<div class="ev-sub" style="margin-top:8px">Need odometer and litres on at least two fills (mark full tanks) to get mileage.</div>`);
          const list = [...g.fills].sort((a, b) => b.time - a.time).map(f => {
            const lg = legMap[f.id];
            return `<div class="ev-row" style="cursor:default"><div class="ev-row-l"><div class="ev-row-t">${esc(f.spend.date)} ${esc(yr(f.spend))} · ${fmtF(f.amount)}</div><div class="ev-row-s">${f.odo ? Math.round(f.odo).toLocaleString('en-IN') + ' km · ' : ''}${f.litres > 0 ? f.litres.toFixed(1) + ' L · ' : ''}${esc(f.where || 'Monthly')}</div></div><div class="ev-row-a">${lg ? lg.kmpl.toFixed(1) + ' km/l' : ''}</div></div>`;
          }).join('');
          return `<div class="ins-card"><div class="ins-card-title">${esc((g.vehicle || 'NO VEHICLE').toUpperCase())}</div><div class="ev-sub" style="margin:-6px 0 8px">${st.count} fill${st.count === 1 ? '' : 's'}${st.lastOdo ? ' · last reading ' + Math.round(st.lastOdo).toLocaleString('en-IN') + ' km' : ''}</div>${rows.join('')}<button class="ev-btn ev-btn-ghost" style="margin:12px 0 0;width:100%" onclick="APP.fuelToggle(${i})">Show fills</button><div id="fuelFills_${i}" style="display:none;margin-top:6px">${list}</div>${g.vehicle ? '' : `<div class="ev-sub" style="margin-top:8px">Add the vehicle: History, swipe the spend, tap Move, then Fuel fill.</div>`}</div>`;
        }).join('');
        el.innerHTML = `<div class="ins-stat-row"><div class="ins-stat"><div class="ins-stat-val">${fmtF(tot.spent)}</div><div class="ins-stat-lbl">Fuel spent, all time</div><div class="ins-stat-sub" style="color:var(--teal)">${tot.count} fills</div></div><div class="ins-stat"><div class="ins-stat-val">${tot.litres > 0 ? tot.litres.toFixed(0) + ' L' : '–'}</div><div class="ins-stat-lbl">Litres</div><div class="ins-stat-sub" style="color:var(--slate)">${tot.pricePerL > 0 ? '₹' + tot.pricePerL.toFixed(1) + '/L avg' : 'add litres'}</div></div></div>${cards}<div class="ev-sub" style="margin:4px 4px 12px">Counts fuel spends from monthly records and from events.</div>`;
      },

      selAddEvent(id) { S.addEvent = id; S.addPaidBy = null; S.addSplit = 'all'; this.renderAddEventChips(); this.valAdd(); },
    });

    // Tag chips changed -> show/hide the fuel block (tag 'fuel' is the switch).
    (function () {
      const orig = APP.renderAddTagChips;
      if (typeof orig !== 'function') return;
      APP.renderAddTagChips = function () { const r = orig.apply(this, arguments); try { this._renderFuelOpts(); } catch (e) { console.warn('[fuel]', e); } return r; };
    })();

    // Fuel panel for the History edit row (called from the row template in app.js).
    function _fuelPanelHTML(t) {
      if (!_evHasFuelTag(t)) return '';
      const id = esc(t.id);
      return `<span class="ie-lbl" style="margin-top:12px;display:block">FUEL FILL</span>
        <input class="s-in" style="font-size:13px;padding:8px 10px;margin-bottom:6px" type="text" id="hfv_${id}" list="hfd_${id}" maxlength="24" placeholder="Vehicle, e.g. Innova" aria-label="Vehicle" value="${esc(t.vehicle || '')}"><datalist id="hfd_${id}">${_fuelVehicles().map(v => `<option value="${esc(v)}">`).join('')}</datalist>
        <div style="display:flex;gap:8px"><input class="s-in" style="font-size:13px;padding:8px 10px;flex:1;min-width:0;margin:0" type="text" inputmode="decimal" id="hfo_${id}" maxlength="8" placeholder="Odometer km" aria-label="Odometer km" value="${esc(+t.odo > 0 ? String(t.odo) : '')}"><input class="s-in" style="font-size:13px;padding:8px 10px;flex:1;min-width:0;margin:0" type="text" inputmode="decimal" id="hfl_${id}" maxlength="7" placeholder="Litres" aria-label="Litres" value="${esc(+t.litres > 0 ? String(t.litres) : '')}"></div>
        <label class="ev-chk"><input type="checkbox" id="hff_${id}"${t.full === true ? ' checked' : ''}> Tank filled to full</label>
        <button onclick="APP.hSaveFuel('${id}')" class="btn-teal-sm" style="margin-bottom:10px">Save fuel details</button>`;
    }

    function _fuelHomeLine() {
      const fills = _fuelAllFills(); if (!fills.length) return '';
      const st = _fuelStats(fills), nv = _fuelByVehicle(fills).filter(g => g.vehicle).length;
      return `<div class="sec-row" style="margin-top:4px"><span class="sec-lbl">FUEL</span><button class="sec-lnk" onclick="APP.go('fuel')">Details ›</button></div><div class="act" onclick="APP.go('fuel')" style="cursor:pointer"><div class="act-ic">⛽</div><div class="act-inf"><div class="act-t">Fuel & vehicles</div><div class="act-s">${fmtF(st.spent)} · ${st.count} fill${st.count === 1 ? '' : 's'}${nv ? ' · ' + nv + ' vehicle' + (nv === 1 ? '' : 's') : ''}${st.mileage > 0 ? ' · ' + st.mileage.toFixed(1) + ' km/l' : ''}</div></div><div class="act-ar">›</div></div>`;
    }
