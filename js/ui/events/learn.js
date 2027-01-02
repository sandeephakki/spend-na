    // ════════════════════════════════════════════════════════════════
    //  UI — js/ui/events/learn.js  (v7.6)  Learn tab: lessons + reusable checklists
    //  ev.learn = { lessons:[{id,kind 'bad'|'good'|'remember',title,note,cat,cost,spendId?,listId?}],
    //               checklist:{ groups:[{id,name,items:[{id,t,done,from?}]}] } }
    //  Saved checklists live in D.checklistTemplates = [{id,name,groups:[{name,items:[text]}]}].
    //  "Similar events" = plain word / vehicle / tag matching on this phone. Nothing leaves the device.
    //  Loads AFTER js/ui/events/charts.js. Injects its own CSS so styles.css stays untouched.
    // ════════════════════════════════════════════════════════════════
    (function () {
      'use strict';
      const $ = id => document.getElementById(id);
      const R = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN');
      const lc = s => String(s == null ? '' : s).toLowerCase();
      const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const KINDS = { bad: { l: 'Went wrong', c: '#ef4444' }, good: { l: 'Went well', c: '#10b981' }, remember: { l: 'Remember', c: '#f59e0b' } };
      const CATS = ['Documents', 'Driving', 'Vehicle', 'Health', 'Bookings', 'Money', 'Food', 'Other'];
      const CAT_GROUP = { Documents: 'Documents', Driving: 'Driving', Vehicle: 'Vehicle prep', Health: 'Medicines', Bookings: 'Bookings and tickets', Money: 'Money', Food: 'Food and water', Other: 'Other' };
      const TPL = {
        road: { name: 'Road trip', groups: [
          ['Documents', ['RC book, insurance and PUC', 'Original driving licence of every driver', "DigiLocker installed on every driver's phone", 'Vehicle tint certificate and car papers in one folder', 'ID proofs and Aadhaar copies for hotel check-in', 'Fastag working and recharged', 'Printouts or screenshots of all bookings']],
          ['Medicines', ['Fever medicine (adults)', 'Kids fever syrup', 'ORS sachets', 'Anti-allergy tablets', 'Motion sickness tablets', 'Antacid and stomach medicine', 'Pain relief and balm', 'Bandages and antiseptic', "Everyone's regular medicines"]],
          ['Vehicle prep', ['Service done before the trip', 'Tyre pressure and spare tyre checked', 'Jack and toolkit', 'Wipers, lights and horn checked', 'Coolant, engine oil and washer fluid', 'Phone holder and chargers', 'First-aid kit in the car']],
          ['Food and water', ['Dry fruits and snacks', 'Biscuits and kids snacks', 'Water bottles', 'Fruits and tea or coffee items']],
          ['Bookings and tickets', ['Hotels booked in advance', 'Sightseeing and safari tickets booked', 'Permits and entry passes', 'Advance paid and confirmations saved']],
          ['Money', ['Cash for tolls and small shops', 'UPI and card working', 'Emergency amount kept separate']],
          ['Clothes and comfort', ['Clothes for the weather', 'Kids comfort items and toys', 'Power bank', 'Pillows and blankets']],
        ] },
        function: { name: 'Function', groups: [
          ['Venue and dates', ['Venue booked and advance paid', 'Dates and timings confirmed', 'Decoration and seating planned']],
          ['People', ['Guest list ready', 'Invitations sent', 'Priest or officiant booked', 'Photographer booked']],
          ['Food', ['Caterer finalised with menu', 'Water and beverages', 'Return gifts or prasad packets']],
          ['Clothes and things', ['Clothes ready for the family', 'Pooja items and flowers', 'Gifts packed']],
          ['Money', ['Payment schedule written down', 'Cash for small payments', 'Contact list of all vendors']],
        ] },
      };

      // ── own CSS (kept here so the whole feature is one file) ──
      const st = document.createElement('style');
      st.textContent = `
        .ln-les{margin:0 0 10px;background:var(--card);border:1px solid var(--fog);border-left:4px solid var(--fog);border-radius:var(--r);padding:11px 12px}
        .ln-t{font-size:14px;font-weight:700;color:var(--ink);word-break:break-word}
        .ln-n{font-size:12px;color:var(--slate);margin-top:4px;word-break:break-word}
        .ln-m{display:flex;gap:6px;flex-wrap:wrap;margin-top:5px}
        .ln-tag{padding:1px 8px;border-radius:9px;font-size:10px;font-weight:700;background:rgba(var(--ink-rgb),.08);color:var(--slate)}
        .ln-tag.cost{background:rgba(220,38,38,.12);color:var(--err)}.ln-tag.lsn{background:var(--tealL);color:var(--tealD)}.ln-tag.ok{background:rgba(16,185,129,.14);color:#047857}
        .ln-act{font-size:12px;font-weight:700;color:var(--teal);margin-top:7px;cursor:pointer;display:inline-block;margin-right:14px}
        .ln-item{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--fog);cursor:pointer}
        .ln-item:first-of-type{border-top:none}
        .ln-cb{width:22px;height:22px;border-radius:6px;border:2px solid var(--slate);flex-shrink:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;font-weight:800}
        .ln-cb.on{background:var(--teal);border-color:var(--teal)}
        .ln-x{flex:1;min-width:0;font-size:13px;color:var(--ink);word-break:break-word}.ln-x.done{color:var(--slate);text-decoration:line-through}
        .ln-grp{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--fog);cursor:pointer}
        .ln-grp:first-child{border-top:none}.ln-grp b{flex:1;font-size:13px;color:var(--ink)}.ln-grp small{color:var(--slate);font-size:11px}
        .ln-bar{height:8px;border-radius:4px;background:rgba(var(--ink-rgb),.10);overflow:hidden}.ln-bar i{display:block;height:100%;background:var(--teal)}
        .ln-sim{margin:8px 0;padding:10px;border:1.5px solid var(--teal);background:var(--tealL);border-radius:var(--r)}
        .ln-sim.sel{box-shadow:0 0 0 2px var(--teal)}
        .ln-rem{margin:0 0 10px;padding:12px;border-radius:var(--r);border:1px solid #f59e0b;background:rgba(245,158,11,.12);cursor:pointer}
      `;
      document.head.appendChild(st);

      // ── data helpers (read never mutates, write creates) ──
      const Lr = ev => ev.learn || { lessons: [], checklist: { groups: [] } };
      function Lw(ev) { if (!ev.learn) ev.learn = {}; if (!ev.learn.lessons) ev.learn.lessons = []; if (!ev.learn.checklist) ev.learn.checklist = { groups: [] }; if (!ev.learn.checklist.groups) ev.learn.checklist.groups = []; return ev.learn; }
      const groupsOf = ev => (Lr(ev).checklist && Lr(ev).checklist.groups) || [];
      const prog = ev => { let t = 0, d = 0; groupsOf(ev).forEach(g => (g.items || []).forEach(i => { t++; if (i.done) d++; })); return { t, d }; };
      const hasLearn = e => ((Lr(e).lessons || []).length + prog(e).t) > 0;
      function mistakeCost(ev) {
        return (Lr(ev).lessons || []).filter(l => l.kind === 'bad').reduce((s, l) => { const sp = l.spendId && (ev.spends || []).find(t => t.id === l.spendId); return s + (sp ? +sp.amount : (+l.cost || 0)); }, 0);
      }
      function addGroupsTo(ev, defs) { // defs: [[name,[texts]]] ; merges by group name and item text
        const w = Lw(ev).checklist; let n = 0;
        defs.forEach(([name, items]) => {
          let g = w.groups.find(x => lc(x.name) === lc(name)); if (!g) { g = { id: uid('g'), name, items: [] }; w.groups.push(g); }
          items.forEach(t => { if (!g.items.some(i => lc(i.t) === lc(t))) { g.items.push({ id: uid('i'), t, done: false }); n++; } });
        });
        return n;
      }
      const defsFromEvent = src => groupsOf(src).map(g => [g.name, (g.items || []).map(i => i.t)]);

      // ── similar events ──
      const STOP = new Set(['the', 'and', 'for', 'new', 'event']);
      const nameWords = s => [...new Set(lc(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !STOP.has(w)))];
      function similar(probe, exceptId) {
        const w = new Set(nameWords(probe.name)), veh = new Set(probe.vehicles || []), tg = new Set(probe.tags || []);
        return _evList().filter(e => e.id !== exceptId && hasLearn(e)).map(e => {
          const ew = nameWords(e.name).filter(x => w.has(x)), ev = [...new Set(_evFuelFills(e).map(f => lc(f.vehicle)).filter(Boolean))].filter(x => veh.has(x));
          const et = Object.keys(_evTagFreq(e)).filter(k => k !== '__label' && tg.has(k));
          const score = ew.length * 3 + ev.length * 2 + Math.min(3, et.length);
          return { e, score, why: [ew.length ? 'same words in the name' : '', ev.length ? 'same vehicle' : '', et.length ? 'similar tags' : ''].filter(Boolean) };
        }).filter(x => x.score >= 3).sort((a, b) => b.score - a.score).slice(0, 3);
      }
      const probeOf = ev => ({ name: ev.name, vehicles: [...new Set(_evFuelFills(ev).map(f => lc(f.vehicle)).filter(Boolean))], tags: Object.keys(_evTagFreq(ev)).filter(k => k !== '__label') });
      const topLessons = (e, n) => (Lr(e).lessons || []).filter(l => l.kind !== 'good').slice(0, n);

      // ── quick sentence -> lesson (rules only) ──
      function parseLesson(text) {
        let t = String(text || '').trim().replace(/\s+/g, ' '); if (!t) return null;
        let cost = 0; const m = /(?:fine|penalty|challan|paid|cost|₹|rs\.?|rupees?)\s*(?:of|was|is)?\s*(\d[\d,]*(?:\.\d+)?)/i.exec(t) || /(\d[\d,]*)\s*(?:rs\b|rupees?|₹)/i.exec(t);
        if (m) { cost = +String(m[1]).replace(/,/g, ''); t = t.replace(m[0], ' ').replace(/[,;]\s*$/, '').replace(/\s+/g, ' ').trim(); }
        const l = lc(text);
        const kind = /(went well|worked|smooth|great|good idea|saved us|no trouble|no issue|repeat)/.test(l) ? 'good'
          : /(forgot|missed|fine|penalty|challan|late|lost|wrong|mistake|without|didn't|did not|no original|not carr|overspe|over speed|stopped|trouble|problem|sick|puncture)/.test(l) || cost > 0 ? 'bad' : 'remember';
        const cat = /(licen[cs]e|digilocker|\brc\b|insurance|puc|aadhaar|document|permit|papers|certificate)/.test(l) ? 'Documents'
          : /(speed|km\/h|kmph|overspe|driving|drive|lane|night driv)/.test(l) ? 'Driving'
          : /(tyre|tire|tint|glass|engine|vehicle|car |puncture|battery|brake)/.test(l) ? 'Vehicle'
          : /(medicine|fever|sick|vomit|doctor|health|ors|allerg)/.test(l) ? 'Health'
          : /(hotel|booking|ticket|safari|room|advance)/.test(l) ? 'Bookings'
          : /(cash|upi|toll|fastag|money|atm)/.test(l) ? 'Money'
          : /(food|water|snack|hungry)/.test(l) ? 'Food' : 'Other';
        return { kind, cat, cost, title: t.charAt(0).toUpperCase() + t.slice(1) };
      }

      // ════════ views ════════
      function simCard(ev) {
        if (_evClosed(ev)) return '';
        const sims = similar(probeOf(ev), ev.id); if (!sims.length) return '';
        return `<div class="ins-card"><div class="ins-card-title">FROM SIMILAR EVENTS</div>${sims.map(({ e, why }) => `<div class="ln-sim"><div class="ln-t">${esc(e.name)}</div><div class="ln-n">${(Lr(e).lessons || []).length} lessons · ${prog(e).t}-item checklist · ${esc(why.join(', '))}</div>${topLessons(e, 3).map(l => `<div class="ln-n" style="color:var(--ink)">• ${esc(l.title)}</div>`).join('')}<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="ev-btn ev-btn-sm" style="margin:0" onclick="APP.lnReuse('${esc(ev.id)}','${esc(e.id)}')">Reuse checklist</button>${topLessons(e, 9).length ? `<button class="ev-btn ev-btn-ghost ev-btn-sm" style="margin:0" onclick="APP.lnCopyLessons('${esc(ev.id)}','${esc(e.id)}')">Remember these lessons</button>` : ''}</div></div>`).join('')}</div>`;
      }
      function startCard(ev, closed) {
        const saved = D.checklistTemplates || [];
        return `<div class="ins-card"><div class="ins-card-title">START YOUR CHECKLIST</div><div class="ev-sub" style="margin-bottom:10px">Documents, medicines, vehicle prep, food, bookings. Pick a starting list, then tick items off before you leave.</div>
          <div class="ev-chiprow"><div class="ev-chip" onclick="APP.lnTemplate('${esc(ev.id)}','road')">Road trip</div><div class="ev-chip" onclick="APP.lnTemplate('${esc(ev.id)}','function')">Function</div>${saved.map(t => `<div class="ev-chip" onclick="APP.lnTemplate('${esc(ev.id)}','${esc(t.id)}')">${esc(t.name)}</div>`).join('')}<div class="ev-chip" onclick="APP.lnItem('${esc(ev.id)}')">+ My own items</div></div></div>`;
      }
      function checklistView(ev, closed) {
        const gs = groupsOf(ev), p = prog(ev), id = esc(ev.id);
        if (!gs.length) return simCard(ev) + startCard(ev, closed);
        const open = (S.lnOpen && S.lnOpen[ev.id]) || {}, firstOpen = gs.find(g => (g.items || []).some(i => !i.done));
        const bar = `<div class="ins-card"><div class="ins-card-title">PACKED AND READY</div><div style="display:flex;justify-content:space-between;margin-bottom:6px"><b style="font-size:19px;color:var(--ink)">${p.d} of ${p.t}</b><span class="ev-sub">${p.t ? Math.round(p.d / p.t * 100) : 0}%</span></div><div class="ln-bar"><i style="width:${p.t ? p.d / p.t * 100 : 0}%"></i></div></div>`;
        const isOpen = g => open[g.id] !== undefined ? open[g.id] : (firstOpen && firstOpen.id === g.id);
        const cards = gs.map(g => {
          const its = g.items || [], d = its.filter(i => i.done).length;
          const head = `<div class="ln-grp" onclick="APP.lnToggleGroup('${id}','${esc(g.id)}')"><b>${esc(g.name)}</b><small>${d} of ${its.length}</small><div class="ln-bar" style="width:54px"><i style="width:${its.length ? d / its.length * 100 : 0}%${d === its.length && its.length ? ';background:#10b981' : ''}"></i></div></div>`;
          const body = isOpen(g) ? its.map(i => `<div class="ln-item" onclick="APP.lnTick('${id}','${esc(i.id)}')"><span class="ln-cb${i.done ? ' on' : ''}">${i.done ? '✓' : ''}</span><span class="ln-x${i.done ? ' done' : ''}">${esc(i.t)}</span>${i.from ? '<span class="ln-tag lsn">lesson</span>' : ''}${closed ? '' : `<span class="ln-act" style="margin:0" onclick="event.stopPropagation();APP.lnItem('${id}','${esc(i.id)}')">Edit</span>`}</div>`).join('') + (closed ? '' : `<div class="ln-act" onclick="APP.lnItem('${id}',null,'${esc(g.id)}')">+ Add to ${esc(g.name)}</div>`) : '';
          return head + body;
        }).join('');
        return `${bar}<div class="ins-card" style="padding-top:4px;padding-bottom:10px">${cards}</div>
          ${closed ? '' : `<div class="ev-actions"><button class="ev-btn ev-btn-ghost" onclick="APP.lnItem('${id}')">+ Add item</button><button class="ev-btn ev-btn-ghost" onclick="APP.lnSaveTpl('${id}')">Save as template</button></div>`}
          ${simCard(ev)}`;
      }
      function lessonsView(ev, closed) {
        const ls = Lr(ev).lessons || [], id = esc(ev.id);
        const nb = ls.filter(l => l.kind === 'bad').length, ng = ls.filter(l => l.kind === 'good').length, nr = ls.filter(l => l.kind === 'remember').length, mc = mistakeCost(ev);
        const tiles = `<div class="ins-stat-row"><div class="ins-stat"><div class="ins-stat-val">${nb} went wrong</div><div class="ins-stat-lbl">${ng} went well · ${nr} to remember</div></div><div class="ins-stat"><div class="ins-stat-val">${R(mc)}</div><div class="ins-stat-lbl">mistakes cost</div></div></div>`;
        const cards = ls.map(l => {
          const sp = l.spendId && (ev.spends || []).find(t => t.id === l.spendId), k = KINDS[l.kind] || KINDS.remember;
          return `<div class="ln-les" style="border-left-color:${k.c}"><div class="ln-t">${esc(l.title)}</div><div class="ln-m"><span class="ln-tag">${esc(l.cat || 'Other')}</span>${l.kind === 'bad' && (sp || l.cost) ? `<span class="ln-tag cost">${sp ? 'Spend ' + R(sp.amount) : 'Cost ' + R(l.cost)}</span>` : ''}${l.kind === 'good' ? '<span class="ln-tag ok">went well</span>' : ''}${l.listId ? '<span class="ln-tag lsn">on checklist</span>' : ''}</div>${l.note ? `<div class="ln-n">Next time: ${esc(l.note)}</div>` : ''}${closed ? '' : `<div>${l.listId ? '' : `<span class="ln-act" onclick="APP.lnToList('${id}','${esc(l.id)}')">+ Add to checklist</span>`}<span class="ln-act" onclick="APP.lnLesson('${id}','${esc(l.id)}')">Edit</span></div>`}</div>`;
        }).join('');
        const quick = closed ? '' : `<div class="ins-card"><div class="ins-card-title">ADD A LESSON</div><input class="s-in" id="lnQ" type="text" maxlength="200" placeholder='Say it: "driver forgot licence, fine 1000"' style="margin:0 0 8px"><div style="display:flex;gap:8px"><button class="ev-btn ev-btn-sm" style="margin:0;flex:1" onclick="APP.lnQuick('${id}')">Make a lesson</button><button class="ev-btn ev-btn-ghost ev-btn-sm" style="margin:0;flex:1" onclick="APP.lnLesson('${id}')">Write it myself</button></div></div>`;
        return `${ls.length ? tiles : ''}${cards || '<div class="ev-sub" style="padding:6px 4px 12px">No lessons yet. After the trip, note what went wrong, what went well and what to remember. Next similar event will show them.</div>'}${quick}${ls.length ? (closed ? '' : '') : ''}${simCard(ev).replace('FROM SIMILAR EVENTS', 'WORTH REMEMBERING FROM SIMILAR EVENTS')}`;
      }
      function learnView(ev) {
        const closed = _evClosed(ev), p = prog(ev), n = (Lr(ev).lessons || []).length, sub = S.lnSub || 'checklist';
        const chips = `<div class="ev-chiprow" style="margin:0 0 12px"><div class="ev-chip${sub === 'checklist' ? ' on' : ''}" data-lsub="checklist">Checklist${p.t ? ' (' + p.d + '/' + p.t + ')' : ''}</div><div class="ev-chip${sub === 'lessons' ? ' on' : ''}" data-lsub="lessons">Lessons${n ? ' (' + n + ')' : ''}</div>${hasLearn(ev) ? `<div class="ev-chip" onclick="APP.lnBriefing('${esc(ev.id)}')">Copy briefing</div>` : ''}</div>`;
        return chips + (sub === 'lessons' ? lessonsView(ev, closed) : checklistView(ev, closed));
      }

      // ════════ wiring into the event screen ════════
      const tb0 = APP._evTabBar;
      APP._evTabBar = function (ev) {
        const h = tb0.apply(this, arguments);
        return h.replace(/<\/div>$/, `<div class="ev-chip${S.evTab === 'learn' ? ' on' : ''}" data-evtab="learn">Learn</div></div>`);
      };
      const rEv0 = APP.r_event;
      APP.r_event = function () {
        const r = rEv0.apply(this, arguments);
        try {
          const ev = _evById(S.eventId), el = $('evBody');
          if (ev && el && S.evTab === 'learn') {
            el.innerHTML = this._evTabBar(ev) + learnView(ev);
            this._planBind(el);
            el.querySelectorAll('[data-lsub]').forEach(c => { c.onclick = () => { S.lnSub = c.dataset.lsub; APP.r_event(); }; });
          }
        } catch (x) { console.warn('[learn]', x); }
        return r;
      };
      APP.learnOpen = function (id, sub) { S.eventId = id; S.evTabFor = id; S.evTab = 'learn'; if (sub) S.lnSub = sub; this.go('event'); };
      const save = (msg) => { _commitSave(msg); APP.r_event(); };

      // ── checklist actions ──
      APP.lnToggleGroup = function (evId, gid) { const ev = _evById(evId); if (!ev) return; const gs = groupsOf(ev), g = gs.find(x => x.id === gid); const fo = gs.find(x => (x.items || []).some(i => !i.done)); const cur = (S.lnOpen && S.lnOpen[evId] && S.lnOpen[evId][gid] !== undefined) ? S.lnOpen[evId][gid] : (fo && fo.id === gid); S.lnOpen = S.lnOpen || {}; S.lnOpen[evId] = S.lnOpen[evId] || {}; S.lnOpen[evId][gid] = !cur; this.r_event(); };
      APP.lnTick = function (evId, iid) { const ev = _evById(evId); if (!ev || _evLocked(ev)) return; groupsOf(ev).forEach(g => (g.items || []).forEach(i => { if (i.id === iid) i.done = !i.done; })); _commitSave(); this.r_event(); };
      APP.lnTemplate = function (evId, key) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const t = TPL[key] ? TPL[key].groups : ((D.checklistTemplates || []).find(x => x.id === key) || {}).groups && (D.checklistTemplates.find(x => x.id === key).groups.map(g => [g.name, g.items]));
        if (!t) return; const n = addGroupsTo(ev, t); save(n + ' items added');
      };
      APP.lnReuse = function (evId, srcId) { const ev = _evById(evId), src = _evById(srcId); if (!ev || !src || _evLocked(ev)) return; const n = addGroupsTo(ev, defsFromEvent(src)); S.lnSub = 'checklist'; save(n + ' items added from ' + src.name); };
      APP.lnCopyLessons = function (evId, srcId) {
        const ev = _evById(evId), src = _evById(srcId); if (!ev || !src || _evLocked(ev)) return;
        const w = Lw(ev).lessons; let n = 0;
        (Lr(src).lessons || []).filter(l => l.kind !== 'good').forEach(l => { if (!w.some(x => lc(x.title) === lc(l.title))) { w.push({ id: uid('l'), kind: 'remember', title: l.title, note: l.note || '', cat: l.cat || 'Other', cost: 0, fromEvent: src.name }); n++; } });
        S.lnSub = 'lessons'; save(n + ' lessons added to remember');
      };
      APP.lnItem = function (evId, iid, gid) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        let item = null, grp = null; groupsOf(ev).forEach(g => (g.items || []).forEach(i => { if (i.id === iid) { item = i; grp = g; } }));
        if (!grp && gid) grp = groupsOf(ev).find(g => g.id === gid);
        const names = groupsOf(ev).map(g => g.name);
        safeModal(item ? 'Edit item' : 'Add item',
          `<label class="s-lbl" for="lnIt">ITEM</label><input class="s-in" id="lnIt" type="text" maxlength="120" value="${esc(item ? item.t : '')}" placeholder="e.g. Kids fever syrup">
           <label class="s-lbl" for="lnIg">GROUP</label><select class="s-in" id="lnIg">${names.map(n => `<option value="${esc(n)}"${grp && grp.name === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}<option value="__new">+ New group</option></select>
           <input class="s-in" id="lnIgN" type="text" maxlength="40" placeholder="New group name" style="display:${names.length ? 'none' : ''}">`,
          [{ l: item ? 'Delete' : 'Cancel', c: 'mb-nil', a: () => { if (item) { groupsOf(ev).forEach(g => { g.items = (g.items || []).filter(i => i.id !== iid); }); save('Item deleted'); this.cm(); } else this.cm(); } },
           { l: 'Save', c: 'mb-ok', a: () => {
              const t = ($('lnIt').value || '').trim(); if (!t) { toast('Type the item'); return; }
              let gname = $('lnIg').value; if (gname === '__new' || !names.length) gname = ($('lnIgN').value || '').trim() || 'Other';
              if (item) groupsOf(ev).forEach(g => { g.items = (g.items || []).filter(i => i.id !== iid); });
              const w = Lw(ev).checklist; let g = w.groups.find(x => lc(x.name) === lc(gname)); if (!g) { g = { id: uid('g'), name: gname, items: [] }; w.groups.push(g); }
              g.items.push(item ? { ...item, t } : { id: uid('i'), t, done: false });
              this.cm(); save('Saved');
            } }]);
        const sel = $('lnIg'); if (sel) sel.onchange = () => { $('lnIgN').style.display = sel.value === '__new' ? '' : 'none'; };
      };
      APP.lnSaveTpl = function (evId) {
        const ev = _evById(evId); if (!ev) return;
        safeModal('Save as template', `<div class="ev-sub">Saves this list (unticked) so any new event can start from it.</div><label class="s-lbl" for="lnTn">TEMPLATE NAME</label><input class="s-in" id="lnTn" type="text" maxlength="40" value="${esc(ev.name)}">`,
          [{ l: 'Cancel', c: 'mb-nil', a: () => this.cm() }, { l: 'Save', c: 'mb-ok', a: () => {
            const name = ($('lnTn').value || '').trim(); if (!name) { toast('Give it a name'); return; }
            D.checklistTemplates = (D.checklistTemplates || []).filter(t => lc(t.name) !== lc(name));
            D.checklistTemplates.push({ id: uid('tp'), name, groups: groupsOf(ev).map(g => ({ name: g.name, items: (g.items || []).map(i => i.t) })) });
            _commitSave('Template saved'); this.cm();
          } }]);
      };

      // ── lessons actions ──
      APP.lnQuick = function (evId) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const p = parseLesson(($('lnQ') || {}).value); if (!p) { toast('Type or say the lesson first'); return; }
        this.lnLesson(evId, null, p);
      };
      APP.lnLesson = function (evId, lid, draft) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const l = lid ? (Lr(ev).lessons || []).find(x => x.id === lid) : null, d = l || draft || { kind: 'remember', title: '', cat: 'Other', cost: 0, note: '' };
        // a fine or penalty spend of the same amount is the likely link
        let linkId = d.spendId || ''; if (!linkId && d.kind === 'bad' && d.cost > 0) { const m = (ev.spends || []).find(t => +t.amount === +d.cost && /fine|penalt|challan|e-?challan/i.test((t.merchant || '') + ' ' + (t.tags || []).join(' '))); if (m) linkId = m.id; }
        const kindChip = k => `<div class="ev-chip${d.kind === k ? ' on' : ''}" data-k="${k}">${KINDS[k].l}</div>`;
        S._lnKind = d.kind;
        safeModal(l ? 'Edit lesson' : 'New lesson',
          `<div class="ev-chiprow" id="lnKinds" style="margin-bottom:6px">${kindChip('bad')}${kindChip('good')}${kindChip('remember')}</div>
           <label class="s-lbl" for="lnT">WHAT HAPPENED</label><input class="s-in" id="lnT" type="text" maxlength="140" value="${esc(d.title)}">
           <label class="s-lbl" for="lnN">NEXT TIME</label><textarea class="s-in" id="lnN" rows="3" maxlength="300" placeholder="What should we do differently or repeat?">${esc(d.note || '')}</textarea>
           <div style="display:flex;gap:8px"><div style="flex:1;min-width:0"><label class="s-lbl" for="lnC">CATEGORY</label><select class="s-in" id="lnC">${CATS.map(c => `<option${c === d.cat ? ' selected' : ''}>${c}</option>`).join('')}</select></div><div style="flex:1;min-width:0"><label class="s-lbl" for="lnCost">COST (₹, OPTIONAL)</label><input class="s-in" id="lnCost" type="text" inputmode="decimal" maxlength="9" value="${d.cost > 0 ? esc(String(d.cost)) : ''}"></div></div>
           <label class="s-lbl" for="lnSp">LINK TO A SPEND (OPTIONAL)</label><select class="s-in" id="lnSp"><option value="">None</option>${(ev.spends || []).slice().sort((a, b) => _evSpendTime(b) - _evSpendTime(a)).slice(0, 60).map(t => `<option value="${esc(t.id)}"${t.id === linkId ? ' selected' : ''}>${esc(t.merchant)} · ${esc(R(t.amount))} · ${esc(t.date)}</option>`).join('')}</select>`,
          [{ l: l ? 'Delete' : 'Cancel', c: 'mb-nil', a: () => { if (l) { Lw(ev).lessons = Lr(ev).lessons.filter(x => x.id !== lid); this.cm(); save('Lesson deleted'); } else this.cm(); } },
           { l: 'Save', c: 'mb-ok', a: () => {
              const title = ($('lnT').value || '').trim(); if (!title) { toast('Describe what happened'); return; }
              const rec = { id: l ? l.id : uid('l'), kind: S._lnKind || 'remember', title, note: ($('lnN').value || '').trim(), cat: $('lnC').value, cost: parseINR($('lnCost').value || '0') || 0, spendId: $('lnSp').value || '', listId: l ? l.listId : undefined };
              if (rec.spendId) { const sp = (ev.spends || []).find(t => t.id === rec.spendId); if (sp) rec.cost = +sp.amount; }
              const w = Lw(ev).lessons; if (l) w[w.indexOf(l)] = rec; else w.unshift(rec);
              S.lnSub = 'lessons'; this.cm(); save('Lesson saved');
            } }]);
        const row = $('lnKinds'); if (row) row.onclick = e => { const c = e.target.closest('[data-k]'); if (!c) return; S._lnKind = c.dataset.k; row.querySelectorAll('.ev-chip').forEach(x => x.classList.toggle('on', x === c)); };
      };
      APP.lnToList = function (evId, lid) {
        const ev = _evById(evId); if (!ev || _evLocked(ev)) return;
        const l = (Lr(ev).lessons || []).find(x => x.id === lid); if (!l) return;
        const text = l.note || l.title, gname = CAT_GROUP[l.cat] || 'Other';
        addGroupsTo(ev, [[gname, [text]]]);
        const g = groupsOf(ev).find(x => lc(x.name) === lc(gname)), it = g && g.items.find(i => lc(i.t) === lc(text)); if (it) { it.from = l.id; l.listId = it.id; }
        S.lnOpen = S.lnOpen || {}; S.lnOpen[evId] = S.lnOpen[evId] || {}; if (g) S.lnOpen[evId][g.id] = true;
        save('Added to checklist: ' + gname);
      };
      APP.lnBriefing = function (evId) {
        const ev = _evById(evId); if (!ev) return;
        const L = [`${ev.name}: lessons and checklist`, ''], ls = Lr(ev).lessons || [];
        if (ls.length) { L.push('LESSONS'); ls.forEach(l => L.push(`- [${KINDS[l.kind].l}] ${l.title}${l.note ? ' | next time: ' + l.note : ''}${l.cost > 0 ? ' | cost ' + R(l.cost) : ''}`)); L.push(''); }
        const gs = groupsOf(ev); if (gs.length) { L.push('CHECKLIST (not done yet)'); gs.forEach(g => { const left = (g.items || []).filter(i => !i.done); if (left.length) L.push(`${g.name}: ${left.map(i => i.t).join('; ')}`); }); }
        const txt = L.join('\n');
        try { navigator.clipboard.writeText(txt).then(() => toast('Briefing copied. Paste it anywhere')).catch(() => toast('Copy not available')); } catch (x) { toast('Copy not available'); }
        return txt;
      };

      // ── New event form: similar events + templates ──
      const form0 = APP._evForm;
      APP._evForm = function (ev) {
        const r = form0.apply(this, arguments);
        if (!ev) {
          S._lnReuse = null; S._lnTpl = null;
          const mb = $('mB'); if (mb) { const box = document.createElement('div'); box.id = 'lnSim'; mb.appendChild(box); }
          const upd = () => {
            const box = $('lnSim'); if (!box) return;
            const sims = similar({ name: ($('evNm') || {}).value || '', vehicles: [], tags: [] }, null);
            const tp = (D.checklistTemplates || []).map(t => [t.id, t.name]);
            box.innerHTML = `<div class="s-lbl" style="margin-top:14px">START WITH (OPTIONAL)</div>`
              + sims.map(({ e }) => `<div class="ln-sim${S._lnReuse === e.id ? ' sel' : ''}" data-reuse="${esc(e.id)}"><div class="ln-t">${esc(e.name)}</div><div class="ln-n">${(Lr(e).lessons || []).length} lessons · ${prog(e).t}-item checklist. Tap to reuse the checklist.</div>${topLessons(e, 3).map(l => `<div class="ln-n" style="color:var(--ink)">• ${esc(l.title)}</div>`).join('')}</div>`).join('')
              + `<div class="ev-chiprow" style="margin-top:8px">${[['road', 'Road trip template'], ['function', 'Function template'], ...tp.map(t => [t[0], t[1] + ' (saved)'])].map(([k, n]) => `<div class="ev-chip${S._lnTpl === k ? ' on' : ''}" data-tpl="${esc(k)}">${esc(n)}</div>`).join('')}</div>`;
            box.querySelectorAll('[data-reuse]').forEach(c => { c.onclick = () => { S._lnReuse = S._lnReuse === c.dataset.reuse ? null : c.dataset.reuse; S._lnTpl = null; upd(); }; });
            box.querySelectorAll('[data-tpl]').forEach(c => { c.onclick = () => { S._lnTpl = S._lnTpl === c.dataset.tpl ? null : c.dataset.tpl; S._lnReuse = null; upd(); }; });
          };
          const nm = $('evNm'); if (nm) nm.addEventListener('input', upd); upd();
        }
        return r;
      };
      const save0 = APP.evSaveForm;
      APP.evSaveForm = function (id) {
        const n0 = _evList().length, reuse = S._lnReuse, tpl = S._lnTpl;
        const r = save0.apply(this, arguments);
        if (!id && _evList().length > n0 && (reuse || tpl)) {
          const ev = _evList()[0];
          if (reuse && _evById(reuse)) addGroupsTo(ev, defsFromEvent(_evById(reuse)));
          else if (tpl) { const t = TPL[tpl] ? TPL[tpl].groups : (((D.checklistTemplates || []).find(x => x.id === tpl) || {}).groups || []).map(g => [g.name, g.items]); addGroupsTo(ev, t); }
          S._lnReuse = null; S._lnTpl = null; S.lnSub = 'checklist'; S.evTabFor = ev.id; S.evTab = 'learn'; _commitSave(); this.r_event();
        }
        return r;
      };

      // ── lessons in the shared report ──
      const rt0 = window._evReportText;
      window._evReportText = function (ev) {
        const t = rt0(ev), ls = Lr(ev).lessons || []; if (!ls.length) return t;
        return t + '\n\nLESSONS\n' + ls.map(l => `- [${KINDS[l.kind].l}] ${l.title}${l.note ? '. Next time: ' + l.note : ''}`).join('\n');
      };

      // ── Home reminder (before and during a trip) ──
      function reminders() {
        const today = _plISO(new Date()), out = [];
        _evOpenList().forEach(ev => {
          const pd = (ev.plan && ev.plan.days && ev.plan.days.length) ? _planDays(ev) : [];
          const a = ev.startDate || (pd.length ? pd[0].date : ''), b = ev.endDate || (pd.length ? pd[pd.length - 1].date : '');
          if (!a || !hasLearn(ev)) return;
          const days = Math.round((_plDate(a) - _plDate(today)) / 86400000), on = b && a <= today && today <= b;
          if (days < 0 && !on) return; if (days > 7) return;
          out.push({ ev, days, on });
        });
        return out;
      }
      const home0 = window._eventsHomeLine;
      window._eventsHomeLine = function () {
        let extra = '';
        try {
          extra = reminders().map(({ ev, days, on }) => {
            const p = prog(ev), pl = _planStats(ev), recall = (Lr(ev).lessons || []).filter(l => l.kind !== 'good').slice(0, 3).map(l => l.title);
            const when = on ? 'is on now' : (days === 0 ? 'starts today' : 'starts in ' + days + ' day' + (days === 1 ? '' : 's'));
            return `<div class="ln-rem" onclick="APP.learnOpen('${esc(ev.id)}')"><div style="font-size:10px;font-weight:800;letter-spacing:.08em;color:#92400e;margin-bottom:3px">${on ? 'TRIP REMINDER' : 'GET READY'}</div><div class="ln-t">${esc(ev.name)} ${when}</div><div class="ln-n">${p.t ? 'Checklist ' + p.d + ' of ' + p.t : 'No checklist yet'}${pl.toBook ? ' · ' + pl.toBook + ' hotel' + (pl.toBook === 1 ? '' : 's') + ' still to book' : ''}${recall.length ? ' · Remember: ' + esc(recall.join('; ')) : ''}</div></div>`;
          }).join('');
        } catch (x) { console.warn('[reminder]', x); }
        return extra + home0();
      };
      window.LEARN = { parseLesson, similar, reminders, TPL, hasLearn };
    })();
