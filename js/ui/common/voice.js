    // ════════════════════════════════════════════════════════════════
    //  UI — js/ui/common/voice.js  (v7.3)
    //  Voice-to-text for EVERY text field: one floating mic appears at the right edge of
    //  whichever text input / textarea has focus. Tap, speak, the words land in the field.
    //  - amount / number fields (inputmode decimal or numeric) get the spoken number
    //    ("two thousand five hundred", "1.5 lakh", "2500") as digits
    //  - phone fields (inputmode tel) get the spoken digits
    //  - tag fields (autocapitalize none) get lowercase text
    //  Opt out with data-nomic. Smart Add's own mic (#aiAddInput) is left alone. Password and lock
    //  screens are excluded. Respects AI Settings > Voice input. Uses the browser's speech engine
    //  (en-IN); nothing is recorded or stored by the app.
    //  Loads after js/app.js (reads getAIConfig, toast at call time, not at load).
    // ════════════════════════════════════════════════════════════════
    (function () {
      'use strict';
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

      const U = { zero: 0, oh: 0, one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
      // Spoken amount to a number. Digits ("2500", "2,500", "1.5 lakh", "5k") or words ("two thousand five hundred"). NaN if none.
      function parseNumber(text) {
        let t = String(text || '').toLowerCase().replace(/[₹,]/g, '').replace(/\b(rupees?|rs\.?|inr|only)\b/g, ' ').replace(/\s+/g, ' ').trim();
        const m = /(\d+(?:\.\d+)?)\s*(crore|cr|lakhs?|lacs?|lac|thousand|k|million|m)?\b/.exec(t);
        if (m) {
          const mult = { crore: 1e7, cr: 1e7, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, thousand: 1e3, k: 1e3, million: 1e6, m: 1e6 }[m[2]] || 1;
          return Math.round(parseFloat(m[1]) * mult * 100) / 100;
        }
        let total = 0, cur = 0, seen = false;
        t.replace(/-/g, ' ').split(' ').forEach(w => {
          if (w in U && w !== 'to' && w !== 'too' && w !== 'for' && w !== 'oh') { cur += U[w]; seen = true; }
          else if (w === 'hundred') { cur = (cur || 1) * 100; seen = true; }
          else if (w === 'thousand') { total += (cur || 1) * 1000; cur = 0; seen = true; }
          else if (/^lakhs?$|^lacs?$/.test(w)) { total += (cur || 1) * 100000; cur = 0; seen = true; }
          else if (w === 'crore') { total += (cur || 1) * 10000000; cur = 0; seen = true; }
        });
        return seen ? total + cur : NaN;
      }
      // Spoken digits for phone numbers: "nine one eight seven" or "91870 10678" -> "9187010678"
      function parseDigits(text) {
        const out = [];
        String(text || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).forEach(w => {
          if (/^\d+$/.test(w)) out.push(w);
          else if (w === 'oh' || w === 'zero') out.push('0');
          else if (w in U && U[w] < 10) out.push(String(U[w]));
        });
        return out.join('');
      }
      window.VOICE = { parseNumber, parseDigits, supported: !!SR };
      if (!SR) return;

      const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';
      let btn = null, target = null, rec = null, active = false, keep = false, hideT = 0, baseVal = '', basePos = 0, lastEnd = 0;

      function enabled() { try { return !(typeof getAIConfig === 'function' && getAIConfig().voice === false); } catch (e) { return true; } }
      function eligible(el) {
        if (!el || !el.tagName) return false;
        if (el.tagName === 'INPUT') { const t = (el.type || 'text').toLowerCase(); if (!['text', 'search', 'tel', ''].includes(t)) return false; }
        else if (el.tagName !== 'TEXTAREA') return false;
        if (el.readOnly || el.disabled || el.dataset.nomic !== undefined || el.id === 'aiAddInput') return false;
        if ((el.autocomplete || '').includes('password')) return false;
        if (el.closest('#pgLock,#pgForgot,#pgOb,#pgSplash,#pgTrust')) return false;
        if (!enabled()) return false;
        const r = el.getBoundingClientRect();
        return r.width >= 90 && r.height >= 28;
      }
      function mode(el) {
        const im = (el.inputMode || el.getAttribute('inputmode') || '').toLowerCase();
        if (im === 'tel') return 'digits';
        if (im === 'decimal' || im === 'numeric') return 'number';
        return 'text';
      }
      function ensureBtn() {
        if (btn) return btn;
        btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'vmic'; btn.setAttribute('aria-label', 'Dictate with your voice'); btn.innerHTML = MIC;
        btn.addEventListener('mousedown', e => e.preventDefault());
        btn.addEventListener('pointerdown', () => { keep = true; });
        btn.addEventListener('click', onTap);
        document.body.appendChild(btn);
        return btn;
      }
      function place() {
        if (!target || !document.contains(target)) { hide(true); return; }
        const r = target.getBoundingClientRect(), vh = (window.visualViewport ? window.visualViewport.height : window.innerHeight);
        if (r.bottom < 0 || r.top > vh) { ensureBtn().classList.remove('show'); return; }
        const b = ensureBtn(), isTA = target.tagName === 'TEXTAREA';
        b.style.left = Math.round(r.right - 38) + 'px';
        b.style.top = Math.round(isTA ? r.top + 8 : r.top + (r.height - 32) / 2) + 'px';
        b.classList.add('show');
        target.classList.add('vmic-pad');
      }
      function hide(force) {
        if (active && !force) return;
        if (btn) btn.classList.remove('show', 'rec');
        if (target) target.classList.remove('vmic-pad');
        target = null; keep = false;
      }
      function say(m) { try { toast(m); } catch (e) { /* no toast yet */ } }

      document.addEventListener('focusin', e => {
        clearTimeout(hideT);
        const el = e.target;
        if (el === btn) return;
        if (eligible(el)) { if (target && target !== el) target.classList.remove('vmic-pad'); target = el; place(); }
        else if (!active) hide();
      });
      document.addEventListener('focusout', () => {
        clearTimeout(hideT);
        hideT = setTimeout(() => { if (!keep && !active) hide(); keep = false; }, 260);
      });
      ['resize', 'scroll'].forEach(ev => window.addEventListener(ev, () => { if (target) place(); }, true));
      if (window.visualViewport) { window.visualViewport.addEventListener('resize', () => { if (target) place(); }); window.visualViewport.addEventListener('scroll', () => { if (target) place(); }); }

      function render(el, text, final) {
        const m = mode(el);
        let val;
        if (m === 'number') { if (!final) return; const n = parseNumber(text); if (isNaN(n)) { say("Didn't catch a number"); return; } val = String(n); el.value = val; }
        else if (m === 'digits') { if (!final) return; val = parseDigits(text); if (!val) { say("Didn't catch the digits"); return; } el.value = val; }
        else {
          let t = text.trim();
          if (el.getAttribute('autocapitalize') === 'none') t = t.toLowerCase();
          const before = baseVal.slice(0, basePos), after = baseVal.slice(basePos);
          if (el.getAttribute('autocapitalize') !== 'none' && (!before.trim() || /[.!?]\s*$/.test(before))) t = t.charAt(0).toUpperCase() + t.slice(1);
          const sep = before && !/\s$/.test(before) ? ' ' : '';
          val = before + sep + t + (after && !/^\s/.test(after) ? ' ' : '') + after;
          if (el.maxLength > 0) val = val.slice(0, el.maxLength);
          el.value = val;
          const caret = Math.min(val.length, (before + sep + t).length);
          try { el.setSelectionRange(caret, caret); } catch (e) { /* number-like types */ }
        }
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }

      function finish() {
        active = false; rec = null; lastEnd = Date.now();
        if (btn) btn.classList.remove('rec');
        if (btn) btn.setAttribute('aria-pressed', 'false');
      }
      function onTap() {
        keep = true;
        const el = target; if (!el) return;
        if (active) { try { rec.stop(); } catch (e) { finish(); } return; }
        if (typeof AI !== 'undefined' && AI.voiceActive) { say('Stop the other mic first'); return; }
        if (Date.now() - lastEnd < 350) { setTimeout(onTap, 350); return; }
        rec = new SR(); rec.lang = 'en-IN'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
        baseVal = el.value; basePos = (typeof el.selectionStart === 'number') ? el.selectionStart : baseVal.length;
        active = true; btn.classList.add('rec'); btn.setAttribute('aria-pressed', 'true');
        rec.onresult = e => {
          const text = Array.from(e.results).map(r => r[0].transcript).join('');
          const last = e.results[e.results.length - 1];
          render(el, text, !!(last && last.isFinal));
          if (last && last.isFinal) { try { rec.stop(); } catch (x) { finish(); } }
        };
        rec.onerror = e => {
          finish();
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') say('Microphone permission denied');
          else if (e.error === 'no-speech') say("Didn't hear anything");
          else if (e.error !== 'aborted') say('Voice input stopped');
        };
        rec.onend = () => { finish(); try { el.focus(); } catch (x) { /* gone */ } };
        try { rec.start(); } catch (e) { finish(); }
      }
    })();
