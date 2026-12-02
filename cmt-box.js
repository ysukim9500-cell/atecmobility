/* ═══════════════════════════════════════════════════════════════════════════
   cmt-box.js — 의견 칸 칩 칸 <atec-cmt>(2026-12-01 의견 멘션 칩)
   ---------------------------------------------------------------------------
   @ 목록으로 고른 사람을 「@이름」 글이 아니라 파란 굵은 이름 칩(@ 없음)으로 보이고 한 덩어리로 움직이는 글 칸.
   textarea 와 같은 이름의 값 · 커서 API(value · selectionStart/End · setSelectionRange · maxLength · placeholder)를 가져
   본체(driving-app.js)와 하네스가 거의 그대로 돈다.
   · 아이는 글 노드 · 칩 · <br> 셋만. 칩 = 이 파일이 DOM API 로 만들고 기억한(CHIP) span.cmt-chip[contenteditable=false]
     (첫 아이 span.cmt-at 「@」 + 이름 글). 모양만 같은 남의 span 은 글로 읽는다. 칸 안에 문자열 HTML 을 넣지 않는다.
   · 값 = 아이를 차례로 이은 글(칩 「@」+이름 · <br> "\n") — 끝 "\n" 하나는 뺀다(빈 끝 줄을 보이려 덧붙인 것). 값 = 저장 글 = 보내는 글.
   · 한글 조합 중(compositionstart~compositionend)에는 자식 DOM · 고르기 · 속성을 고치지 않는다 — 예외는 호스트 class is-empty(자리 글)와
     죽은 조합 끝내기(자판이 칩 글자까지 다시 조합해 크롬이 input · compositionend 를 안 내는 때)뿐.
   · 스위치(못 읽으면 없음): 주소 ?cmtchip= → 기기 localStorage['drv.cmtchip'] → 화면 판 <meta name="atec-cmtchip"> · <meta name="atec-cmtchip-why">.
   · 쓸 수 없는 브라우저(사용자 정의 요소 · 새 comments.js 함수 · contentEditable · 자체 시험)는 AtecCmtBox.ok 거짓 — 본체가 지금 textarea 로 돈다.
   · 복사 · 자르기 · 끌기는 text/plain 하나(칩은 「@이름」)만 싣고, 붙여넣기 · 놓기 · beforeinput insertFrom* 은 text/plain 만 읽는다(HTML · 그림 · 꾸밈 없음).
     칩은 같은 탭 복사 · 끌기 기억(AtecCmtBox.clip · drag)에서만 · canChip 이 허락한 사람만 · 칸의 사람과 합쳐 10명까지(넘는 사람은 「@이름」 글).
   · 브라우저 · 자판이 칸에 남긴 다른 요소 · 모양이 바뀌었거나 이 파일이 만들지 않은 칩은 input 때 글로 정리(조합 중엔 안 함).
   window.AtecCmtBox. ES5 꼴(빌드 없음 · 사용자 정의 요소는 Reflect.construct 꼴). 문서 capture 듣기를 본체보다 먼저 단다(스크립트 차례).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var TAG = 'atec-cmt', KEY = 'drv.cmtchip';
  var CM = window.AtecComments || null;
  var stat = { renders: 0, normalizes: 0, deadIme: 0, softDel: 0 };
  var M = { ok: false, TAG: TAG, mode: 'plaintext-only', stat: stat, clip: null, drag: null };
  window.AtecCmtBox = M;          // 먼저 내보낸다 — 아래가 던져도 본체는 ok 거짓을 본다
  var CHIP = typeof WeakMap === 'function' ? new WeakMap() : null;   // 이 파일이 만든 칩 → { u, n, s }
  var WARNED = {};
  var CLIP_MS = 600000;            // 같은 탭 복사 기록은 10분까지만 칩으로 붙인다
  var MAC = (function () { try { return /Mac|iP(hone|ad|od)/.test(navigator.platform || ''); } catch (e) { return false; } })();
  var ATTRS = { 'aria-multiline': 'true', spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off', translate: 'no',
    'data-gramm': 'false', 'data-gramm_editor': 'false', 'data-enable-grammarly': 'false' };

  function escAll(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;';
    });
  }
  function warnOnce(k, msg) {
    if (WARNED[k]) return;
    WARNED[k] = 1;
    try { console.warn(msg); } catch (e) { }
  }
  function px(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function clampN(x, L) { x = Math.floor(Number(x)); if (!(x >= 0)) x = 0; return x > L ? L : x; }

  /* ── 스위치 — 주소 값 0 · nowhy · desktop · ce 는 그 기기에 적고 1 은 지운다(화면 판을 따름). 뜻은 on() ── */
  var SW = (function () {
    var url = '', dev = '', box = 'on', why = 'on', m, el;
    try { m = /[?&]cmtchip=([^&#]*)/.exec(location.search || ''); if (m) url = decodeURIComponent(m[1]); } catch (e) { url = ''; }
    if (/^(0|nowhy|desktop|ce)$/.test(url)) { dev = url; try { localStorage.setItem(KEY, url); } catch (e) { } }
    else if (url === '1') { try { localStorage.removeItem(KEY); } catch (e) { } }
    else { try { dev = String(localStorage.getItem(KEY) || ''); } catch (e) { dev = ''; } }
    try { el = document.querySelector('meta[name="atec-cmtchip"]'); if (el) box = String(el.getAttribute('content') || 'on'); } catch (e) { }
    try { el = document.querySelector('meta[name="atec-cmtchip-why"]'); if (el) why = String(el.getAttribute('content') || 'on'); } catch (e) { }
    return { dev: dev, box: box, why: why };
  })();
  function coarse() { try { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } }
  /** 칩 칸을 써도 되는가(스위치만 — ok 와 따로). where = 'box'(새 의견 · 고치기 칸) | 'why'(승인 · 반려 창) */
  function on(where) {
    if (SW.dev === '0' || SW.box === 'off') return false;
    if ((SW.dev === 'desktop' || SW.box === 'desktop') && coarse()) return false;
    if (where === 'why' && (SW.dev === 'nowhy' || SW.why === 'off')) return false;
    return true;
  }

  /** beforeinput 의 inputType 가르기(설계 §2-4-4 표) */
  function inputKind(t) {
    t = String(t || '');
    if (t === 'insertCompositionText' || t === 'insertFromComposition' || t === 'deleteCompositionText') return 'ime';
    if (t === 'insertParagraph' || t === 'insertLineBreak') return 'line';
    if (/^delete/.test(t)) return 'del';
    if (t === 'insertText') return 'text';
    if (t === 'insertReplacementText') return 'replace';
    if (t === 'insertFromPaste' || t === 'insertFromDrop' || t === 'insertFromYank' || t === 'insertFromPasteAsQuotation') return 'paste';
    if (/^format/.test(t) || t === 'insertLink' || t === 'insertOrderedList' || t === 'insertUnorderedList' || t === 'insertHorizontalRule') return 'block';
    if (t === 'historyUndo' || t === 'historyRedo') return 'history';
    return 'other';
  }

  /* ── 칩 · 아이 읽기 ── */
  /** 이 파일이 만든 칩이고 모양이 그대로일 때만 그 사람 — 아니면 null(글로 읽는다) */
  function chipInfo(n) {
    var info = n && n.nodeType === 1 && CHIP ? CHIP.get(n) : null, c;
    if (!info || n.localName !== 'span' || !n.classList.contains('cmt-chip') || n.getAttribute('contenteditable') !== 'false' ||
      n.getAttribute('data-u') !== info.u || n.getAttribute('data-n') !== info.n) return null;
    c = n.childNodes;
    if (c.length !== 2 || c[0].nodeType !== 1 || c[0].localName !== 'span' || !c[0].classList.contains('cmt-at') || c[0].textContent !== '@' ||
      c[1].nodeType !== 3 || c[1].data !== info.n) return null;
    return info;
  }
  /** 칩 하나 — DOM API 로만(이름은 글 노드 · title 은 소속 줄을 알 때만) */
  function makeChip(g) {
    var c = document.createElement('span'), at = document.createElement('span');
    c.className = 'cmt-chip';
    c.setAttribute('contenteditable', 'false');
    c.setAttribute('data-u', g.u);
    c.setAttribute('data-n', g.n);
    if (g.s) c.setAttribute('title', g.n + ' · ' + g.s);
    at.className = 'cmt-at';
    at.appendChild(document.createTextNode('@'));
    c.appendChild(at);
    c.appendChild(document.createTextNode(g.n));
    CHIP.set(c, { u: g.u, n: g.n, s: g.s || '' });
    return c;
  }
  /** n 을 품은 이 칸의 칩 span(모양 검사 없이 — 크롬 조합 범위가 걸렸는가 볼 때) */
  function chipNode(n, host) {
    for (; n && n !== host; n = n.parentNode) if (n.nodeType === 1 && n.parentNode === host && n.classList && n.classList.contains('cmt-chip')) return n;
    return null;
  }
  /** host 의 아이 가운데 n 을 품은 것(n 이 host 거나 밖이면 null) */
  function topOf(n, host) {
    for (; n; n = n.parentNode) { if (n === host) return null; if (n.parentNode === host) return n; }
    return null;
  }
  /** 칩이 아닌 요소의 안 글(<br> "\n" · 안 블록 앞 "\n") */
  function textOf(n) {
    var s = '', k, ci;
    if (n.nodeType === 3) return n.data;
    if (n.nodeType !== 1) return '';
    ci = chipInfo(n);
    if (ci) return '@' + ci.n;
    if (n.localName === 'br') return '\n';
    for (k = n.firstChild; k; k = k.nextSibling) {
      if (k.nodeType === 1 && /^(div|p|li)$/.test(k.localName) && s && s.charAt(s.length - 1) !== '\n') s += '\n';
      s += textOf(k);
    }
    return s;
  }
  /** 아이마다 { n: 노드, t: 글, c: 칩 정보 | null } — 위쪽 블록(div · p)은 앞에 "\n" */
  function atomsOf(host) {
    var out = [], acc = '', k, c, t;
    for (k = host.firstChild; k; k = k.nextSibling) {
      c = chipInfo(k);
      if (c) t = '@' + c.n;
      else if (k.nodeType === 3) t = k.data;
      else if (k.nodeType === 1 && k.localName === 'br') t = '\n';
      else if (k.nodeType === 1) { t = textOf(k); if (/^(div|p)$/.test(k.localName) && acc && acc.charAt(acc.length - 1) !== '\n') t = '\n' + t; }
      else t = '';
      out.push({ n: k, t: t, c: c });
      acc += t;
    }
    return out;
  }
  /** 점 앞 글자 수(top 안에서) */
  function innerLen(top, node, off) {
    try { var r = document.createRange(); r.setStart(top, 0); r.setEnd(node, off); return r.toString().length; } catch (e) { return 0; }
  }
  function segText(S) { var s = '', i; for (i = 0; i < S.length; i++) s += S[i].t; return s; }
  function holesOf(S) { var out = [], p = 0, i; for (i = 0; i < S.length; i++) { if (S[i].at) out.push([p, p + S[i].t.length]); p += S[i].t.length; } return out; }
  function isChip(g) { return !!(g && g.at); }
  function sameSegs(a, b) {
    var i;
    if (!a || !b || a.length !== b.length) return false;
    for (i = 0; i < a.length; i++) if (a[i].t !== b[i].t || !!a[i].at !== !!b[i].at || (a[i].at && (a[i].u !== b[i].u || a[i].n !== b[i].n || (a[i].s || '') !== (b[i].s || '')))) return false;
    return true;
  }
  /** 값 [from, to) 를 ins 로 — 칩은 쪼개지 않는다(부르는 쪽이 칩 경계로 넓혔다) */
  function splice(S, from, to, ins) {
    var out = [], p = 0, done = false, i, g, q;
    for (i = 0; i < S.length; i++) {
      g = S[i]; q = p + g.t.length;
      if (q <= from) out.push(g);
      else if (p >= to) { if (!done) { out = out.concat(ins); done = true; } out.push(g); }
      else {
        if (!g.at && p < from) out.push({ t: g.t.slice(0, from - p), at: false });
        if (!done) { out = out.concat(ins); done = true; }
        if (!g.at && q > to) out.push({ t: g.t.slice(to - p), at: false });
      }
      p = q;
    }
    if (!done) out = out.concat(ins);
    return out;
  }
  /** 값 [a, b) 안 조각(칩은 통째 — 부르는 쪽이 칩 경계로 넓혔다) */
  function segSlice(S, a, b) {
    var out = [], p = 0, i, g, q;
    for (i = 0; i < S.length; i++) {
      g = S[i]; q = p + g.t.length;
      if (q > a && p < b) out.push(g.at ? g : { t: g.t.slice(Math.max(a, p) - p, Math.min(b, q) - p), at: false });
      p = q;
    }
    return out;
  }
  /** 들어갈 만큼만(UTF-16 — 짝 글자를 반으로 자르지 않는다) */
  function cutText(s, n) { var t = s.slice(0, n); return /[\uD800-\uDBFF]$/.test(t) ? t.slice(0, -1) : t; }
  /** 글 + 고른 사람 → 조각(CM.chipify — 부른 이름의 「@이름」은 모두 칩) */
  function toSegs(text, picks) {
    var P = (picks || []).filter(function (p) { return p && p.username && String(p.name == null ? '' : p.name).trim(); });
    if (P.length && CM && typeof CM.chipify === 'function') {
      return CM.chipify(text, P).map(function (x) { return x.at ? { t: x.t, at: true, u: String(x.u), n: String(x.n), s: x.s == null ? '' : String(x.s) } : { t: x.t, at: false }; });
    }
    return text ? [{ t: text, at: false }] : [];
  }
  function setAttr(el, n, v) {
    if (v == null) { if (el.hasAttribute(n)) el.removeAttribute(n); }
    else if (el.getAttribute(n) !== String(v)) el.setAttribute(n, String(v));
  }
  /** 커서 사각형 — 접힌 범위에 사각형이 없으면(빈 줄 · 칩 뒤 칸 끝) 다음 글자 → 앞 글자 → 다음 · 앞 노드 상자로 잰다 */
  function caretBox(n, o) {
    var r = document.createRange(), x, k, p, kb, pb;
    function pick(rg) { var bb = rg.getBoundingClientRect(); return bb.height > 0 ? { top: bb.top, bottom: bb.bottom } : null; }
    try {
      r.setStart(n, o); r.collapse(true); x = pick(r); if (x) return x;
      if (n.nodeType === 3) {
        if (o < n.data.length) { r.setStart(n, o); r.setEnd(n, o + 1); x = pick(r); if (x) return x; }
        if (o > 0) { r.setStart(n, o - 1); r.setEnd(n, o); x = pick(r); if (x) return x; }
        return null;
      }
      k = n.childNodes[o] || null; p = o > 0 ? n.childNodes[o - 1] : null;
      if (k && k.nodeType === 3 && k.data) { r.setStart(k, 0); r.setEnd(k, 1); x = pick(r); if (x) return x; }
      if (k && k.nodeType === 1) { kb = k.getBoundingClientRect(); if (kb.height > 0) return { top: kb.top, bottom: kb.bottom }; }
      if (p && p.nodeType === 3 && p.data) { r.setStart(p, p.data.length - 1); r.setEnd(p, p.data.length); x = pick(r); if (x) return x; }
      if (p && p.nodeType === 1) { pb = p.getBoundingClientRect(); if (pb.height > 0) return { top: pb.top, bottom: pb.bottom }; }
    } catch (e) { }
    return null;
  }

  /* ── 요소 메서드(원형에 붙인다 — 시험이 바꿔 끼울 수 있게 늘 this._segs() 처럼 원형을 거쳐 부른다) ── */
  var BOX = {
    connectedCallback: function () {
      var k, init, o, P;
      if (!this._on) {
        this._on = true; this._ime = false; this._sel = null; this._last = null; this._hist = null; this._hi = 0;
        this._edited = false; this._ptr = false; this._own = false; this._pre = null; this._ariaQ = null; this._softQ = null; this._took = false;
      }
      if (this.getAttribute('contenteditable') !== M.mode) this.setAttribute('contenteditable', M.mode);
      if (!this.hasAttribute('role')) this.setAttribute('role', 'textbox');
      for (k in ATTRS) if (Object.prototype.hasOwnProperty.call(ATTRS, k) && !this.hasAttribute(k)) this.setAttribute(k, ATTRS[k]);
      if (this.hasAttribute('data-ph') && !this.hasAttribute('aria-placeholder')) this.setAttribute('aria-placeholder', this.getAttribute('data-ph'));
      init = this.getAttribute('data-init');
      if (init != null) {
        // box() 껍데기 — 붙는 그 자리에서(innerHTML 이면 넣자마자) DOM API 로 그리고 지운다
        this.removeAttribute('data-init');
        try { o = JSON.parse(init); } catch (e) { o = null; }
        P = o && Array.isArray(o.p) ? o.p.map(function (x) { return x ? { username: x.u, name: x.n, sub: x.s } : null; }) : [];
        this._render(toSegs(o && typeof o.t === 'string' ? o.t.replace(/\r\n?/g, '\n') : '', P), null);
        this._hReset();
        this._edited = false;
      } else if (!this._hist) { this._hReset(); this._edited = false; }
      this._empty();
    },

    /** 조각 읽기 — [{ t, at:false } | { t, at:true, u, n, s }] · 이웃 글은 하나로 · 끝 "\n" 하나는 뺀다 */
    _segs: function () {
      var A = atomsOf(this), out = [], i, x, L;
      for (i = 0; i < A.length; i++) {
        x = A[i];
        if (x.c) out.push({ t: x.t, at: true, u: x.c.u, n: x.c.n, s: x.c.s });
        else if (x.t) { L = out[out.length - 1]; if (L && !L.at) L.t += x.t; else out.push({ t: x.t, at: false }); }
      }
      L = out[out.length - 1];
      if (L && !L.at && L.t.charAt(L.t.length - 1) === '\n') { L.t = L.t.slice(0, -1); if (!L.t) out.pop(); }
      return out;
    },
    picks: function () { return this._segs().filter(isChip).map(function (x) { return { username: x.u, name: x.n, sub: x.s || '' }; }); },
    holes: function () { return holesOf(this._segs()); },

    /** DOM 점 → { p: 값 자리(덧붙인 끝 "\n" 뒤면 값 길이보다 크다), c: 칩 안이면 [시작, 끝] } · 칸 밖이면 null */
    _pos: function (node, off) {
      var A = atomsOf(this), base = 0, i, x, top, pre;
      if (node === this) { for (i = 0; i < A.length && i < off; i++) base += A[i].t.length; return { p: base, c: null }; }
      top = topOf(node, this);
      if (!top) return null;
      for (i = 0; i < A.length; i++) {
        x = A[i];
        if (x.n === top) {
          if (top.nodeType === 3) return { p: base + Math.min(off, x.t.length), c: null };
          if (x.c) return { p: base + Math.min(innerLen(top, node, off), x.t.length), c: [base, base + x.t.length] };
          if (top.nodeType !== 1 || top.localName === 'br') return { p: base, c: null };
          pre = x.t.length - textOf(top).length;
          return { p: base + pre + Math.min(innerLen(top, node, off), x.t.length - pre), c: null };
        }
        base += x.t.length;
      }
      return null;
    },
    /** 값 자리 → DOM 점 — 칩 경계는 이웃 글 노드 안쪽(앞 글 끝 → 뒤 글 처음 → 칸 자리) · 칩 안 자리는 칩 끝 */
    _ptOf: function (off) {
      var A = atomsOf(this), base = 0, i, x, len;
      for (i = 0; i < A.length; i++) {
        x = A[i]; len = x.t.length;
        if (x.n.nodeType === 3) { if (off <= base + len) return { node: x.n, offset: Math.max(0, off - base) }; }
        else { if (off <= base) return { node: this, offset: i }; if (off < base + len) off = base + len; }
        base += len;
      }
      return { node: this, offset: A.length };
    },
    /** 값 자리를 칩에 맞춤 — 접힌 자리가 칩 안이면 칩 끝 · 범위 끝이 칩 안이면 칩 전체를 품게 */
    _snap: function (a, b) {
      var H = this.holes(), i;
      if (a === b) { for (i = 0; i < H.length; i++) if (a > H[i][0] && a < H[i][1]) return [H[i][1], H[i][1]]; return [a, b]; }
      for (i = 0; i < H.length; i++) { if (a > H[i][0] && a < H[i][1]) a = H[i][0]; if (b > H[i][0] && b < H[i][1]) b = H[i][1]; }
      return [a, b];
    },
    /** 지금 DOM 고르기(이 칸 안일 때) → { a, b, dir, fix } — fix = 점이 칩 안이거나 덧붙인 끝 "\n" 뒤라 DOM 을 맞춰야 함 */
    _domSel: function () {
      var s = window.getSelection ? window.getSelection() : null, pa, pf, L, back, lo, hi, a, b;
      if (!s || !s.rangeCount || !this.contains(s.anchorNode) || !this.contains(s.focusNode)) return null;
      pa = this._pos(s.anchorNode, s.anchorOffset); pf = this._pos(s.focusNode, s.focusOffset);
      if (!pa || !pf) return null;
      L = this.value.length; back = pf.p < pa.p; lo = back ? pf : pa; hi = back ? pa : pf; a = lo.p; b = hi.p;
      if (a === b) { if (lo.c && a > lo.c[0]) a = b = lo.c[1]; if (hi.c && hi !== lo && b > hi.c[0]) a = b = hi.c[1]; }
      else { if (lo.c && a > lo.c[0] && a < lo.c[1]) a = lo.c[0]; if (hi.c && b > hi.c[0] && b < hi.c[1]) b = hi.c[1]; }
      a = Math.min(a, L); b = Math.min(b, L);
      return { a: a, b: b, dir: a === b ? 'none' : back ? 'backward' : 'forward', fix: !!(pa.c || pf.c) || pa.p > L || pf.p > L };
    },
    _has: function () { return document.activeElement === this; },
    _selNow: function () {
      var d, L, s;
      if (this._has()) { d = this._domSel(); if (d) return d; }
      L = this.value.length; s = this._sel;
      if (!s) return { a: L, b: L, dir: 'none' };
      return { a: Math.min(s.a, L), b: Math.min(s.b, L), dir: s.dir || 'none' };
    },
    _selSafe: function () { try { return this._selNow(); } catch (e) { var L = this.value.length; return { a: L, b: L, dir: 'none' }; } },
    /** DOM 고르기를 값 자리로(같으면 그대로 — selectionchange 를 더 만들지 않게) */
    _setDom: function (a, b, dir) {
      var s = window.getSelection ? window.getSelection() : null, pa, pb, an, ao, fn, fo;
      if (!s) return;
      pa = this._ptOf(a); pb = a === b ? pa : this._ptOf(b);
      if (dir === 'backward') { an = pb.node; ao = pb.offset; fn = pa.node; fo = pa.offset; } else { an = pa.node; ao = pa.offset; fn = pb.node; fo = pb.offset; }
      if (s.rangeCount && s.anchorNode === an && s.anchorOffset === ao && s.focusNode === fn && s.focusOffset === fo) return;
      try { s.setBaseAndExtent(an, ao, fn, fo); } catch (e) { }
    },
    /** 고르기 놓기 — 늘 기억하고, 초점이 있고 조합 중이 아니면 DOM 고르기 + 커서 보이게(초점 없는 칸에 DOM 고르기를 하면 초점을 빼앗는다) */
    _place: function (a, b, dir) {
      this._sel = { a: a, b: b, dir: dir || 'none' };
      this._last = this._sel;
      if (this._has() && !this._ime) { this._setDom(a, b, dir); this.reveal(); }
    },
    setSelectionRange: function (a, b, dir) {
      var L = this.value.length, w;
      a = clampN(a, L); b = clampN(b, L);
      if (b < a) a = b;
      w = this._snap(a, b);
      this._place(w[0], w[1], dir === 'backward' || dir === 'forward' ? dir : 'none');
    },

    /** 조각대로 아이를 맞춘다 — 같은 사람 · 같은 차례의 칩 노드는 그대로 둔다 · 글 노드는 고쳐 쓰거나 새로. 값이 "\n" 으로 끝나면 "\n" 하나를 덧붙인다 */
    _apply: function (S) {
      var G = [], old = [], want = [], oi = 0, prev = false, i, j, k, g, L, node, ci, ref, nx, txt;
      for (i = 0; i < S.length; i++) {
        g = S[i];
        if (!g.at && !g.t) continue;
        L = G[G.length - 1];
        if (!g.at && L && !L.at) L.t += g.t; else G.push(g.at ? g : { t: g.t, at: false });
      }
      txt = segText(G);
      if (txt.charAt(txt.length - 1) === '\n') { L = G[G.length - 1]; if (L && !L.at) L.t += '\n'; else G.push({ t: '\n', at: false }); }
      for (k = this.firstChild; k; k = k.nextSibling) old.push(k);
      for (i = 0; i < G.length; i++) {
        g = G[i]; node = null;
        if (g.at) {
          for (j = oi; j < old.length; j++) { ci = chipInfo(old[j]); if (ci && ci.u === g.u && ci.n === g.n && ci.s === (g.s || '')) { node = old[j]; oi = j + 1; break; } }
          if (!node) node = makeChip(g);
          if (node.classList.contains('adj') !== prev) node.classList.toggle('adj', prev);
          prev = true;
        } else {
          if (oi < old.length && old[oi].nodeType === 3) { node = old[oi++]; if (node.data !== g.t) node.data = g.t; }
          else node = document.createTextNode(g.t);
          prev = false;
        }
        want.push(node);
      }
      ref = this.firstChild;
      for (i = 0; i < want.length; i++) { if (want[i] === ref) { ref = ref.nextSibling; continue; } this.insertBefore(want[i], ref); }
      while (ref) { nx = ref.nextSibling; this.removeChild(ref); ref = nx; }
      stat.renders++;
    },
    /** 브라우저가 바꾼 뒤 칩끼리 붙었나(adj — 사이 글 없음)만 다시 본다 */
    _adjSync: function () {
      var prev = false, k;
      for (k = this.firstChild; k; k = k.nextSibling) {
        if (chipInfo(k)) { if (k.classList.contains('adj') !== prev) k.classList.toggle('adj', prev); prev = true; }
        else if (k.nodeType === 3 && !k.data) continue;
        else prev = false;
      }
    },
    /** 그리기 + 자리 글 + 고르기(a 가 null 이면 고르기를 잊는다 — 다음 초점은 글 끝) */
    _render: function (S, a, b, dir) {
      this._apply(S);
      this._empty();
      if (a == null) { this._sel = null; this._last = null; }
      else { var L = segText(S).length; this._place(Math.min(a, L), Math.min(b == null ? a : b, L), dir); }
    },
    _empty: function () {
      var e = !this._ime && this.value === '';
      if (this.classList.contains('is-empty') !== e) this.classList.toggle('is-empty', e);
    },
    _fire: function (type) {
      var e;
      try { e = new InputEvent('input', { bubbles: true, inputType: type }); } catch (x) { e = document.createEvent('Event'); e.initEvent('input', true, false); }
      this._own = true;
      try { this.dispatchEvent(e); } finally { this._own = false; }
    },
    /**
     * 값 [from, to) 를 조각으로 — 칩 경계로 넓힘 · 한도 · 그리기 · 기록 · edited · input(inputType).
     * 한도는 넣는 것에만 본다 — 지우기는 늘 된다(한도를 넘은 칸에서도 · textarea maxlength 와 같다). 넣는 것이 자리를 넘으면
     * opt.cut 인 글은 들어갈 만큼만(자리가 없으면 고른 범위만 지움 — textarea 와 같다) · 칩 · 줄바꿈 · 그 밖은 아무것도 안 함(false).
     * 조합 중이면 아무것도 안 하고 false.
     */
    _edit: function (from, to, ins, kind, inputType, opt) {
      var S, L, H, i, t, len, max, room, pre, c;
      if (this._ime) return false;
      S = this._segs(); L = segText(S).length; H = holesOf(S);
      from = clampN(from, L); to = clampN(to, L);
      if (to < from) { t = from; from = to; to = t; }
      for (i = 0; i < H.length; i++) { if (from > H[i][0] && from < H[i][1]) from = H[i][0]; if (to > H[i][0] && to < H[i][1]) to = H[i][1]; }
      len = segText(ins).length; max = this.maxLength; room = max > 0 ? max - (L - (to - from)) : Infinity;
      if (len && len > room) {
        if (!(opt && opt.cut) || ins.some(isChip)) return false;
        t = room > 0 ? cutText(segText(ins), room) : '';
        ins = t ? [{ t: t, at: false }] : []; len = t.length;
      }
      if (from === to && !len) return false;
      pre = (opt && opt.pre) || this._selNow();
      c = from + len;
      return this._commit(splice(S, from, to, ins), c, kind, inputType, pre);
    },
    /** 새 조각으로 — 그리기 · 커서 c · edited · 기록 한 칸 · input(inputType) 한 번 */
    _commit: function (S, c, kind, inputType, pre) {
      this._render(S, c, c);
      this._edited = true;
      this._rec(kind, pre);
      this._fire(inputType);
      return true;
    },
    /**
     * 칩으로 붙여도 되는 사람만 — canChip(본체가 그 칸 문서의 사람 목록으로 답함) · 칸의 다른 사람([from, to) 밖 칩)과 합쳐 10명까지.
     * 이미 칸에 있는 사람은 늘 된다(사람 수가 늘지 않는다). 넘는 사람은 빼 「@이름」 글로 남는다.
     */
    _allow: function (picks, S, from, to) {
      var have = {}, n = 0, p = 0, out = [], max = (CM && CM.MENTION_MAX) || 10, i, g, u, ok;
      for (i = 0; i < S.length; i++) {
        g = S[i];
        if (g.at && (p + g.t.length <= from || p >= to) && !have[g.u]) { have[g.u] = 1; n++; }
        p += g.t.length;
      }
      for (i = 0; picks && i < picks.length; i++) {
        g = picks[i]; u = g && g.username ? String(g.username) : '';
        if (!u) continue;
        try { ok = !!M.canChip(this, u); } catch (e) { ok = false; }
        if (!ok) continue;
        if (!have[u]) { if (n >= max) continue; have[u] = 1; n++; }
        out.push(g);
      }
      return out;
    },
    /** 글을 [a, b) 에 — 들어갈 만큼만 · 칩은 picks 가운데 _allow 를 지난 사람만(CM.chipify) · 꾸밈 없음 */
    _insert: function (a, b, text, picks, kind, inputType, pre) {
      var S = this._segs(), L = segText(S).length, max = this.maxLength, room, w, t;
      a = clampN(a, L); b = clampN(b, L);
      if (b < a) { t = a; a = b; b = t; }
      w = this._snap(a, b);
      room = max > 0 ? max - (L - (w[1] - w[0])) : Infinity;
      if (text.length > room) text = room > 0 ? cutText(text, room) : '';
      if (!text && w[0] === w[1]) return false;
      return this._edit(w[0], w[1], toSegs(text, this._allow(picks, S, w[0], w[1])), kind, inputType, { pre: pre, cut: true });
    },
    /** 붙일 글(text/plain 만 — \r\n · \r → \n) — 같은 탭 복사 기록(10분) · 끌기 기억과 글이 같으면 그 사람들을 칩 후보로 */
    _pasteText: function (a, b, text, inputType, pre, kind) {
      var c = M.clip, g = M.drag, P = [];
      text = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
      if (!text) return false;
      if (c && c.text === text && Date.now() - c.at < CLIP_MS) P = c.picks || [];
      else if (g && g.text === text) P = g.picks || [];
      return this._insert(a, b, text, P, kind || 'paste', inputType, pre);
    },
    /** 값 [a, b) — 글(칩은 「@이름」) · 그 안 칩 사람 차례 · 조각 */
    _slice: function (a, b) {
      var part = segSlice(this._segs(), a, b);
      return { text: segText(part), segs: part, picks: part.filter(isChip).map(function (x) { return { username: x.u, name: x.n, sub: x.s || '' }; }) };
    },
    /** 붙여넣기 · 놓기를 이 틱에 이미 처리했음(뒤따르는 beforeinput insertFrom* 은 막기만) */
    _tookSet: function () {
      var self = this;
      this._took = true;
      setTimeout(function () { self._took = false; }, 0);
    },

    /** 되돌리기 기록 처음부터(지금 조각 한 칸) */
    _hReset: function () {
      var L = this.value.length, s = this._sel;
      this._hist = [{ S: this._segs(), a: s ? s.a : L, b: s ? s.b : L, pre: null, k: 'init', t: 0 }];
      this._hi = 0;
    },
    /** 기록 한 칸 — 글자 · 이어 지우기는 1초 안 · 이어진 자리면 한 칸으로 묶고 칩 넣기 · 칩 지우기 · Enter 등은 따로. 100칸까지 */
    _rec: function (kind, pre) {
      var S, sel, top, now;
      if (this._ime || !this._hist) return;
      S = this._segs(); sel = this._selNow(); top = this._hist[this._hi]; now = Date.now();
      if (top && sameSegs(top.S, S)) { top.a = sel.a; top.b = sel.b; return; }
      pre = pre || { a: top ? top.a : sel.a, b: top ? top.b : sel.b };
      if (top && (kind === 'type' || kind === 'del') && top.k === kind && now - top.t < 1000 && pre.a === top.a && pre.b === top.b && this._hi === this._hist.length - 1) {
        top.S = S; top.a = sel.a; top.b = sel.b; top.t = now;
        return;
      }
      this._hist.length = this._hi + 1;
      this._hist.push({ S: S, a: sel.a, b: sel.b, pre: { a: pre.a, b: pre.b }, k: kind, t: now });
      if (this._hist.length > 100) this._hist.shift();
      this._hi = this._hist.length - 1;
    },
    undo: function () {
      var cur, prev, p;
      if (this._ime || !this._hist || this._hi <= 0) return false;
      cur = this._hist[this._hi]; prev = this._hist[--this._hi]; p = cur.pre || prev;
      this._render(prev.S, p.a, p.b);
      this._edited = true;
      this._fire('historyUndo');
      return true;
    },
    redo: function () {
      var nx;
      if (this._ime || !this._hist || this._hi >= this._hist.length - 1) return false;
      nx = this._hist[++this._hi];
      this._render(nx.S, nx.a, nx.b);
      this._edited = true;
      this._fire('historyRedo');
      return true;
    },

    /** 칩 바꿔 넣기 — [from, to) 를 칩 + 「 」로(조합 중 · 한도 넘음이면 false · 아무것도 안 함) · 커서는 빈칸 다음 · 기록 한 칸 · input(insertReplacementText) */
    insertChip: function (from, to, p) {
      var n = p ? String(p.name == null ? '' : p.name).trim() : '';
      if (this._ime || !p || !p.username || !n) return false;
      return this._edit(from, to, [{ t: '@' + n, at: true, u: String(p.username), n: n, s: p.sub == null ? '' : String(p.sub) }, { t: ' ', at: false }], 'chip', 'insertReplacementText');
    },
    /** 글 + 고른 사람으로 다시 그림(CM.chipify) — 기록 비움 · input 없음 · edited 거짓 · 초점이 있으면 커서 끝 + 커서 보이게 */
    setValue: function (text, picks) {
      var S, L, f;
      text = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
      S = toSegs(text, picks); L = text.length; f = this._has();
      this._render(S, f ? L : null, f ? L : null);
      this._hReset();
      this._edited = false;
    },
    /** 커서 앞 「@」 찾기 — 칩(구멍) 안은 보지 않는다. 조합 중이면 커서 = selectionEnd, 아니면 접힌 고르기일 때만 */
    queryAt: function () {
      var s, v;
      if (!CM || typeof CM.atQueryIn !== 'function') return null;
      s = this._selSafe(); v = this.value;
      if (!this._ime && s.a !== s.b) return null;
      return CM.atQueryIn(v, this._ime ? s.b : s.a, this.holes());
    },
    /** 칸 속성 — 조합 중이면 맡겨 두었다가 끝날 때 한 번 · 같은 값이면 안 씀 · null 은 지움 */
    aria: function (name, value) {
      if (this._ime) { this._ariaQ = this._ariaQ || {}; this._ariaQ[name] = value; return; }
      if (this._ariaQ) delete this._ariaQ[name];
      setAttr(this, name, value);
    },
    _ariaFlush: function () {
      var q = this._ariaQ, k;
      this._ariaQ = null;
      if (q) for (k in q) if (Object.prototype.hasOwnProperty.call(q, k)) setAttr(this, k, q[k]);
    },
    /** 커서 보이게 — 칸의 scrollTop 만(창 · #pBody 는 안 움직인다 — scrollIntoView 를 쓰지 않는다). 조합 중엔 안 함(브라우저가 굴린다) */
    reveal: function () {
      var s, r, cs, eb, top, bot, d = 0;
      if (this._ime || !this._has()) return;
      s = window.getSelection ? window.getSelection() : null;
      if (!s || !s.rangeCount || !this.contains(s.focusNode)) return;
      r = caretBox(s.focusNode, s.focusOffset);
      if (!r) return;
      cs = getComputedStyle(this); eb = this.getBoundingClientRect();
      top = eb.top + px(cs.borderTopWidth) + px(cs.paddingTop);
      bot = eb.bottom - px(cs.borderBottomWidth) - px(cs.paddingBottom);
      if (r.bottom > bot) d = r.bottom - bot; else if (r.top < top) d = r.top - top;
      if (d > 0) this.scrollTop += Math.ceil(d); else if (d < 0) this.scrollTop += Math.floor(d);
    },

    /* ── 사건(문서 capture 듣기가 칸으로 넘긴다) ── */
    _onFocus: function () {
      var s = this._sel, L = this.value.length, a, b;
      if (this._ptr) return;                 // 칸을 눌러 온 초점 — 브라우저가 놓은 자리 그대로
      a = s ? Math.min(s.a, L) : L; b = s ? Math.min(s.b, L) : L;   // 기억한 고르기 · 없으면(첫 초점) 글 끝
      this._setDom(a, b, s ? s.dir : 'none');
      this._last = { a: a, b: b, dir: s ? s.dir : 'none' };
      this.reveal();
    },
    _onBlur: function () {
      var d = null;
      try { d = this._domSel(); } catch (e) { d = null; }
      if (d) this._sel = { a: d.a, b: d.b, dir: d.dir }; else if (this._last) this._sel = this._last;
      this._ptr = false;                     // 누름 표시가 남아 다음 코드 초점(기억한 자리 · 첫 초점 끝)을 가로막지 않게
      clearTimeout(this._selT);
      this._imeStop();
    },
    /** 조합 깃발 내림(끝 · blur · 조합이 아닌 키) — 맡긴 속성을 한 번에 · 자리 글 다시 */
    _imeStop: function () {
      var was = this._ime;
      this._ime = false; this._imeTok = null; this._imeChips = null;
      clearTimeout(this._deadT); clearTimeout(this._endT);
      if (was) { this._ariaFlush(); this._adjSync(); this._empty(); }
    },
    _onKey: function (e) {
      var k, mod;
      if (e.isComposing || e.keyCode === 229) return;     // 조합 키는 그대로(조합이 먼저)
      if (this._ime) this._imeStop();                      // 조합이 아닌 키 — 끝을 못 들었어도 조합은 끝났다
      k = String(e.key || '').toLowerCase(); mod = (e.ctrlKey || e.metaKey) && !e.altKey;
      if (!mod || (k !== 'z' && k !== 'y') || (k === 'y' && e.metaKey && !e.ctrlKey)) return;
      e.preventDefault();                                  // 브라우저 되돌리기는 칩을 모른다 — 칸마다 자체 기록
      if (k === 'y' || e.shiftKey) this.redo(); else this.undo();
    },
    _onBefore: function (e) {
      var kind = inputKind(e.inputType), r, q = this._softQ;
      if (q) q.no = true;                                  // 같은 틱에 따라온 beforeinput — 자판의 바꾸기 묶음이다(막을 수 없는 지우기를 우리가 하지 않는다)
      if (kind === 'ime' || this._ime || e.isComposing) { this._onImeBefore(e); return; }   // 조합 — 손대지 않고 막지 않는다
      this._pre = this._selSafe();
      if (e.inputType === 'deleteByDrag' && M.drag && M.drag.done) { if (e.cancelable) e.preventDefault(); return; }   // 우리가 이미 옮기거나 복사했다
      if (!e.cancelable) { if (kind === 'del') this._softArm(e); return; }   // 막을 수 없는 것은 맡긴다(브라우저가 바꾼 뒤 input 에서 기록)
      if (kind === 'block') { e.preventDefault(); return; }
      if (kind === 'history') { e.preventDefault(); if (e.inputType === 'historyRedo') this.redo(); else this.undo(); return; }
      if (kind === 'line') {
        e.preventDefault();
        r = this._tr(e) || this._pre;
        this._edit(r.a, r.b, [{ t: '\n', at: false }], 'line', 'insertLineBreak', { pre: this._pre });
        return;
      }
      if (kind === 'text') { this._onText(e); return; }
      if (kind === 'replace') { this._onReplace(e); return; }
      if (kind === 'paste') { this._onPasteIn(e); return; }
      if (kind === 'del') this._onDel(e);
    },
    /** 사건의 첫 대상 범위 → 값 자리(넓히지 않음 — 칩 「@」 바로 뒤 같은 칩 안 자리도 그대로) · 없으면 null */
    _trRaw: function (e) {
      var R = null, a, b, L;
      try { R = e && e.getTargetRanges ? e.getTargetRanges() : null; } catch (x) { R = null; }
      if (!R || !R.length) return null;
      a = this._pos(R[0].startContainer, R[0].startOffset); b = this._pos(R[0].endContainer, R[0].endOffset);
      if (!a || !b) return null;
      L = this.value.length;
      return { a: Math.min(a.p, b.p, L), b: Math.min(Math.max(a.p, b.p), L) };
    },
    /** 사건의 첫 대상 범위 → 값 자리(칩을 품게 넓힘) · 없으면 null */
    _tr: function (e) {
      var r = this._trRaw(e), w;
      if (!r) return null;
      w = this._snap(r.a, r.b);
      return { a: w[0], b: w[1] };
    },
    /** 글자 — 맡기되, 줄바꿈 든 글 · 칩 안이나 덧붙인 끝 "\n" 뒤 커서(브라우저가 넣으면 사라지거나 빈 줄이 생김) · 칩에 닿는 범위 위 글(칩 통째로 덮어 씀) ·
     *  한도 넘음은 막고 우리가 넣는다(들어갈 만큼만) */
    _onText: function (e) {
      var data = e.data == null ? '' : String(e.data), r = this._tr(e) || this._pre, raw = this._domSel(), L = this.value.length, max = this.maxLength, room, nl, H, i, hit = false;
      room = max > 0 ? max - (L - (r.b - r.a)) : Infinity;
      nl = /[\r\n]/.test(data);
      if (nl) data = data.replace(/\r\n?/g, '\n');
      if (r.a !== r.b) { H = this.holes(); for (i = 0; i < H.length; i++) if (r.a < H[i][1] && r.b > H[i][0]) hit = true; }
      if (!nl && !(raw && raw.fix) && !hit && data.length <= room) return;
      e.preventDefault();
      if (data) this._edit(r.a, r.b, [{ t: data, at: false }], nl ? 'line' : 'type', 'insertText', { cut: true, pre: this._pre });
    },
    /** 지우기 — 범위(대상 범위 → 고르기 → 접힌 커서 바로 앞/뒤 칩)가 칩에 닿으면 막고 칩 통째로(낱말 지우기도). 안 닿으면 맡긴다 */
    _onDel: function (e) {
      var s = this._pre, r = this._tr(e), H = this.holes(), back = /Backward/.test(e.inputType), fwd = /Forward/.test(e.inputType), a = -1, b = -1, i, hit = false;
      if (r) { a = r.a; b = r.b; }
      else if (s.a !== s.b) { a = s.a; b = s.b; }
      else for (i = 0; i < H.length; i++) if ((back && s.a === H[i][1]) || (fwd && s.a === H[i][0])) { a = H[i][0]; b = H[i][1]; }
      if (a < 0) return;
      if (a === b) {
        // 대상 범위가 접혀 왔다(크롬은 칩 앞뒤 지우기에서 빈 범위를 주기도 한다) — 커서 바로 앞/뒤 칩
        for (i = 0; i < H.length; i++) if ((back && a === H[i][1]) || (fwd && a === H[i][0])) { a = H[i][0]; b = H[i][1]; }
      }
      for (i = 0; i < H.length; i++) if (a < H[i][1] && b > H[i][0]) hit = true;
      if (!hit) return;
      e.preventDefault();
      this._edit(a, b, [], 'chipdel', e.inputType, { pre: s });
    },
    /**
     * 막을 수 없는 뒤로 지우기(안드로이드 자판) — 좁힌 조건이 모두 맞을 때만 우리가 칩을 지운다:
     * 접힌 커서가 칩 바로 뒤 · 조합이 시작되지 않음 · 같은 틱에 다른 beforeinput(자동 고침 · 추천의 바꾸기 묶음)이 따라오지 않음 · 다음 틱에 값이 그대로.
     */
    _softArm: function (e) {
      var s = this._pre, self = this, H, h = null, i, q;
      if (!/Backward$/.test(e.inputType || '') || !s || s.a !== s.b) return;
      H = this.holes();
      for (i = 0; i < H.length; i++) if (H[i][1] === s.a) h = H[i];
      if (!h) return;
      q = this._softQ = { v: this.value, h: h, pre: s, t: e.inputType, no: false };
      setTimeout(function () {
        if (self._softQ !== q) return;
        self._softQ = null;
        if (q.no || self._ime || self.value !== q.v) return;   // 브라우저가 지웠거나 · 바꾸기 묶음이거나 · 조합이 시작됨
        if (self._edit(q.h[0], q.h[1], [], 'chipdel', q.t, { pre: q.pre })) stat.softDel++;
      }, 0);
    },
    /**
     * 맞춤법 · 자동 고침 · 추천(insertReplacementText) — 범위가 칩에 안 닿으면 맡긴다. 닿으면 막고, 범위 안 칩 부분의 글
     * (범위가 칩 「@」에서 시작하면 「@이름」, 「@」 바로 뒤에서 시작하면 「이름」)이 data 앞(뒤 · 가운데)에 그대로 있을 때만 칩은 두고 칩 밖 범위만 나머지로 바꾼다.
     * 아니면 아무것도 안 바꾼다 — 칩이 글로 바뀌거나 「@」가 사라지는 일은 없다. 칩 둘 이상에 걸리면 안 바꾼다.
     */
    _onReplace: function (e) {
      var data = e.data == null ? '' : String(e.data), r = this._trRaw(e) || this._pre, S, T, L, H, hit = [], i, h, part, ra, rb, pre = '', post = '', preR, postR, max, n, S2, st;
      if (!data && e.dataTransfer) { try { data = e.dataTransfer.getData('text/plain') || ''; } catch (x) { data = ''; } }
      if (!r) return;
      S = this._segs(); T = segText(S); L = T.length; H = holesOf(S);
      ra = Math.min(r.a, r.b, L); rb = Math.min(Math.max(r.a, r.b), L);
      for (i = 0; i < H.length; i++) if (ra < H[i][1] && rb > H[i][0]) hit.push(H[i]);
      if (!hit.length) return;                             // 칩에 안 닿음 — 맡김
      e.preventDefault();
      if (hit.length > 1 || /[\r\n]/.test(data)) return;
      h = hit[0]; part = T.slice(Math.max(ra, h[0]), Math.min(rb, h[1]));
      preR = ra < h[0]; postR = rb > h[1];
      if (preR && postR) { i = data.indexOf(part); if (i < 0) return; pre = data.slice(0, i); post = data.slice(i + part.length); }
      else if (postR) { if (data.slice(0, part.length) !== part) return; post = data.slice(part.length); }
      else if (preR) { if (data.length < part.length || data.slice(data.length - part.length) !== part) return; pre = data.slice(0, data.length - part.length); }
      else return;                                         // 범위가 칩 안뿐 — 바꿀 칩 밖 글이 없다
      max = this.maxLength; n = L - (rb - ra) + pre.length + part.length + post.length;
      if (max > 0 && n > max && n > L) return;             // 한도를 넘기는 바꾸기는 안 함
      st = Math.min(ra, h[0]);
      S2 = splice(S, h[1], Math.max(rb, h[1]), post ? [{ t: post, at: false }] : []);
      S2 = splice(S2, st, h[0], pre ? [{ t: pre, at: false }] : []);
      this._commit(S2, st + pre.length + (h[1] - h[0]) + post.length, 'replace', 'insertReplacementText', this._pre);
    },
    /** beforeinput insertFrom*(paste · drop 이벤트 없이 보내는 자판도 있다) — 막고, 이미 처리한 것이 아니면 text/plain(없으면 data)만 붙여넣기와 같은 길로 */
    _onPasteIn: function (e) {
      var text = '', r;
      e.preventDefault();
      if (this._took) return;
      try { text = e.dataTransfer ? e.dataTransfer.getData('text/plain') || '' : ''; } catch (x) { text = ''; }
      if (!text && e.data != null) text = String(e.data);
      r = this._tr(e) || this._pre;
      this._pasteText(r.a, r.b, text, e.inputType, this._pre, e.inputType === 'insertFromDrop' ? 'drop' : 'paste');
    },
    /** 복사 · 자르기 — 칸 안 고르기면 막고 text/plain 하나(칩은 「@이름」) · 같은 탭 기억 clip · 자르기는 그 범위를 지움(기록 · input deleteByCut) */
    _onCopy: function (e, cut) {
      var cd = e.clipboardData, d = null, x;
      if (!cd || (cut && this._ime)) return;
      try { d = this._domSel(); } catch (y) { d = null; }
      if (!d || d.a === d.b) return;
      x = this._slice(d.a, d.b);
      e.preventDefault();
      try { cd.clearData(); cd.setData('text/plain', x.text); } catch (y) { }
      M.clip = { text: x.text, picks: x.picks, at: Date.now() };
      if (cut) this._edit(d.a, d.b, [], 'cut', 'deleteByCut', { pre: d });
    },
    /** 붙여넣기 — 막고 text/plain 만(HTML · 그림 · 꾸밈은 절대 안 들어간다). 조합 중이면 브라우저 몫(plaintext 칸 — 뒤 input 에서 정리) */
    _onPaste: function (e) {
      var cd = e.clipboardData, text = '', s;
      if (!cd || this._ime) return;
      e.preventDefault();
      this._tookSet();
      try { text = cd.getData('text/plain') || ''; } catch (x) { text = ''; }
      s = this._selSafe();
      this._pasteText(s.a, s.b, text, 'insertFromPaste', s, 'paste');
    },
    /** 끌기 시작 — 싣는 것은 값 글 text/plain 하나(밖으로 끌어도 칩 마크업 · 아이디가 안 나간다) · 같은 탭 기억 drag */
    _onDragStart: function (e) {
      var dt = e.dataTransfer, d = null, x;
      try { d = this._domSel(); } catch (y) { d = null; }
      if (!dt || !d || d.a === d.b) return;
      x = this._slice(d.a, d.b);
      try { dt.clearData(); dt.setData('text/plain', x.text); } catch (y) { }
      M.drag = { box: this, a: d.a, b: d.b, text: x.text, picks: x.picks, at: Date.now(), done: false };
    },
    /** 글이 없는 끌기(파일 · 그림)는 받지 않는다 — 글 끌기는 브라우저 그대로(놓을 자리 표시) */
    _onDragOver: function (e) {
      var dt = e.dataTransfer, T = [];
      try { T = dt && dt.types ? [].slice.call(dt.types) : []; } catch (x) { T = []; }
      if (T.length && T.indexOf('text/plain') < 0) { e.preventDefault(); try { dt.dropEffect = 'none'; } catch (x) { } }
    },
    /** 놓기 — 막고 text/plain 만 놓은 자리에. 같은 칸이면 옮기기(Ctrl · 맥 Alt 면 복사) · 다른 칩 칸에서 끈 것은 복사(canChip · 10명) · 바깥 글은 글 */
    _onDrop: function (e) {
      var dt = e.dataTransfer, text = '', g = M.drag, p, pre, S, part, S2, q, len;
      if (this._ime) return;
      e.preventDefault();
      this._tookSet();
      try { text = dt ? dt.getData('text/plain') || '' : ''; } catch (x) { text = ''; }
      text = text.replace(/\r\n?/g, '\n');
      if (!text) return;
      p = this._dropAt(e.clientX, e.clientY);
      pre = this._selSafe();
      if (!(g && g.text === text && g.box && g.box._on && g.box.isConnected)) g = null;
      if (g) g.done = true;
      if (!this._has()) { try { this.focus({ preventScroll: true }); } catch (x) { } }   // 브라우저 놓기처럼 놓은 칸에 초점
      if (g && g.box === this && !(e.ctrlKey || (MAC && e.altKey))) {
        S = this._segs(); part = segSlice(S, g.a, g.b); len = g.b - g.a;
        if (segText(part) === text) {
          if (p >= g.a && p <= g.b) return;                // 제자리
          S2 = splice(S, g.a, g.b, []); q = p > g.b ? p - len : p;
          this._commit(splice(S2, q, q, part), q + len, 'drop', 'insertFromDrop', pre);
          return;
        }
      }
      this._pasteText(p, p, text, 'insertFromDrop', pre, 'drop');
    },
    /** 화면 점 → 값 자리(칩 안이면 가까운 칩 경계) · 칸 밖이면 지금 커서 */
    _dropAt: function (x, y) {
      var n = null, o = 0, c, rg, q, L, p;
      try {
        if (document.caretPositionFromPoint) { c = document.caretPositionFromPoint(x, y); if (c && c.offsetNode) { n = c.offsetNode; o = c.offset; } }
        if (!n && document.caretRangeFromPoint) { rg = document.caretRangeFromPoint(x, y); if (rg) { n = rg.startContainer; o = rg.startOffset; } }
      } catch (e) { n = null; }
      q = n && (n === this || this.contains(n)) ? this._pos(n, o) : null;
      if (!q) return this._selSafe().b;
      L = this.value.length; p = Math.min(q.p, L);
      if (q.c && p > q.c[0] && p < q.c[1]) p = p - q.c[0] <= q.c[1] - p ? q.c[0] : q.c[1];
      return p;
    },
    /** 아이 규칙(글 노드 · <br> · 이 파일이 만든 모양 그대로의 칩)을 어겼나 */
    _bad: function () {
      for (var k = this.firstChild; k; k = k.nextSibling) {
        if (k.nodeType === 3 || (k.nodeType === 1 && k.localName === 'br') || chipInfo(k)) continue;
        return true;
      }
      return false;
    },
    /** 정리 — 값 그대로 다시 그림(그 밖의 요소 · 기억에 없거나 모양이 바뀐 칩은 그 글 그대로의 글 노드) · 커서는 값 자리로 */
    _normalize: function () {
      var d = null, S, L, a, b;
      try { d = this._domSel(); } catch (e) { d = null; }
      S = this._segs();
      this._apply(S);
      stat.normalizes++;
      if (!d) return;
      L = segText(S).length; a = Math.min(d.a, L); b = Math.min(d.b, L);
      this._last = { a: a, b: b, dir: d.dir };
      if (this._has()) this._setDom(a, b, d.dir);
    },

    /* 조합 — 죽은 조합 지킴. 크롬은 칩 글자까지 다시 조합하면 compositionstart 와 막을 수 없는 beforeinput 만 내고
       input · compositionend 를 안 낸다(그 뒤 글자는 칩 안 조합 범위로 들어가 사라진다 — 하네스 실측) →
       ① 조합 시작 · 첫 조합 글 때 고르기(대상 범위가 없으면)가 칩 안이면 바로 ② 조합 글(insertCompositionText) 뒤 300ms 안에 input 이 없으면 끝낸다 */
    _onCStart: function () {
      var d = null;
      if (this._softQ) this._softQ.no = true;              // 조합이 시작됨 — 막을 수 없는 지우기를 우리가 하지 않는다
      this._ime = true; this._imeFirst = true; this._imeTok = {}; this._imeChips = null;
      clearTimeout(this._deadT); clearTimeout(this._endT);
      try { d = this._domSel(); } catch (e) { d = null; }
      // 조합 시작 전 자리 — 바꿀 범위로 고르기가 옮겨졌으면(칩 안 · 범위) 마지막으로 안 자리
      this._imePre = d && d.a === d.b && !d.fix ? { a: d.a, b: d.b } : (this._last || d);
      this._empty();
      if (this._imeHits(null)) this._deadSoon();
    },
    _onCUpdate: function () {
      if (!this._ime) { this._ime = true; this._imeFirst = false; this._imeTok = {}; }   // 끝을 보낸 뒤에도 브라우저가 조합을 이어 가면 다시 조합 중
    },
    _onImeBefore: function (e) {
      if (e.inputType !== 'insertCompositionText') return;
      if (!this._ime) { this._ime = true; this._imeTok = {}; }
      if (this._imeFirst) { this._imeFirst = false; if (this._imeHits(e)) { this._deadSoon(); return; } }
      this._deadArm();
    },
    /** 조합 범위(대상 범위 — 없으면 지금 고르기)가 칩 안에 걸렸나 — 걸린 칩은 기억(끝낼 때 떼었다 붙인다) */
    _imeHits: function (e) {
      var R = null, pts = [], s, i, c, hit = false;
      try { R = e && e.getTargetRanges ? e.getTargetRanges() : null; } catch (x) { R = null; }
      if (R && R.length) for (i = 0; i < R.length; i++) pts.push(R[i].startContainer, R[i].endContainer);
      else { s = window.getSelection ? window.getSelection() : null; if (s && s.rangeCount) pts.push(s.anchorNode, s.focusNode); }
      for (i = 0; i < pts.length; i++) {
        c = chipNode(pts[i], this);
        if (c) { hit = true; this._imeChips = this._imeChips || []; if (this._imeChips.indexOf(c) < 0) this._imeChips.push(c); }
      }
      return hit;
    },
    _deadArm: function () {
      var self = this, tok = this._imeTok;
      clearTimeout(this._deadT);
      this._deadT = setTimeout(function () { if (self._ime && self._imeTok === tok) self._dead(); }, 300);
    },
    _deadSoon: function () {
      var self = this, tok = this._imeTok;
      clearTimeout(this._deadT);
      this._deadT = setTimeout(function () { if (self._ime && self._imeTok === tok) self._dead(); }, 0);
    },
    /**
     * 죽은 조합 끝내기 — 크롬 안 조합 범위가 걸린 칩을 같은 자리에 떼었다 붙여(같은 노드 — 범위가 지워진다) 조합을 풀고,
     * 고르기를 조합 전 자리로(칩 안이면 칩 바로 뒤) 다시 놓아 자판이 조합을 끝내게 한다. 100ms 안에 진짜 compositionend 가 없으면
     * 가짜 compositionend 한 번 — 본체의 지금 듣기가 CMT_IME · DLG_IME 를 내리고 POP_PEND 를 넣고 맡아 둔 그리기를 푼다.
     * (blur + focus 는 쓰지 않는다 — 아이폰은 코드로 준 초점에 자판을 다시 올리지 않는다)
     */
    _dead: function () {
      var self = this, tok = this._imeTok, s = window.getSelection ? window.getSelection() : null, C = (this._imeChips || []).slice(), i, c, nx, p, L, w;
      stat.deadIme++;
      if (s && s.rangeCount) [s.anchorNode, s.focusNode].forEach(function (n) { var x = chipNode(n, self); if (x && C.indexOf(x) < 0) C.push(x); });
      for (i = 0; i < C.length; i++) { c = C[i]; if (c.parentNode !== this) continue; nx = c.nextSibling; this.removeChild(c); this.insertBefore(c, nx); }
      p = this._imePre || this._last; L = this.value.length;
      if (p) { w = this._snap(Math.min(p.b, L), Math.min(p.b, L)); this._setDom(w[0], w[0], 'none'); this._last = { a: w[0], b: w[0], dir: 'none' }; }
      this._endT = setTimeout(function () {
        var ev;
        if (!self._ime || self._imeTok !== tok) return;
        try { ev = new CompositionEvent('compositionend', { bubbles: true, data: '' }); } catch (x) { self._imeStop(); return; }
        self.dispatchEvent(ev);
      }, 100);
    },
    _onInput: function (e) {
      if (this._own) return;                               // 우리가 보낸 input — 이미 기록했다
      this._edited = true;
      if (this._ime || e.isComposing) { clearTimeout(this._deadT); this._empty(); return; }   // 조합 글 — 자리 글만(기록은 compositionend 뒤)
      if (this._bad()) this._normalize();                  // 아이 규칙을 어긴 때만(이 듣기가 본체 capture input 보다 먼저 — 본체는 정리 뒤 값을 본다)
      this._adjSync();
      this._empty();
      this._rec(e.inputType === 'insertText' ? 'type' : /^delete/.test(e.inputType || '') ? 'del' : 'other', this._pre);
      this._pre = null;
    },
    _onCEnd: function () {
      var self = this, pre = this._imePre;
      this._imeStop();
      setTimeout(function () { if (!self._ime) self._rec('type', pre); }, 0);   // 되돌리기 기록은 조합 끝 다음 틱에 한 번
    },
    /** selectionchange — 자리를 기억하고, 150ms 조용하면(폰 고르기 손잡이 끌기는 pointerup · keyup 이 없다) 칩 안 · 끝 "\n" 뒤 고르기를 맞춘다 */
    _onSel: function () {
      var self = this, d = null;
      if (this._ime) return;
      try { d = this._domSel(); } catch (e) { d = null; }
      if (d && !d.fix) this._last = { a: d.a, b: d.b, dir: d.dir };
      if (this._ptr) return;
      clearTimeout(this._selT);
      this._selT = setTimeout(function () { if (!self._ime && !self._ptr && self._has()) self._fixSel(); }, 150);
    },
    _fixSel: function () {
      var d = null;
      if (this._ime) return;
      try { d = this._domSel(); } catch (e) { return; }
      if (!d) return;
      if (d.fix) this._setDom(d.a, d.b, d.dir);
      this._last = { a: d.a, b: d.b, dir: d.dir };
    }
  };
  /* 값 · 고르기 속성(textarea 와 같은 이름) */
  var PROPS = {
    value: {
      get: function () {
        try { return segText(this._segs()); } catch (e) {
          warnOnce('segs', '의견 칸 글을 칸에 보이는 글자 그대로 읽었어요(칩 칸 조각 읽기 실패)');
          return this.textContent;
        }
      },
      set: function (v) { this.setValue(v, []); }
    },
    selectionStart: { get: function () { return this._selSafe().a; }, set: function (v) { var s = this._selSafe(); this.setSelectionRange(v, Math.max(Number(v), s.b), s.dir); } },
    selectionEnd: { get: function () { return this._selSafe().b; }, set: function (v) { var s = this._selSafe(); this.setSelectionRange(Math.min(s.a, Number(v)), v, s.dir); } },
    selectionDirection: { get: function () { return this._selSafe().dir; }, set: function (v) { var s = this._selSafe(); this.setSelectionRange(s.a, s.b, v); } },
    maxLength: {
      get: function () { var m = parseInt(this.getAttribute('data-max'), 10); return m > 0 ? m : -1; },
      set: function (v) { v = parseInt(v, 10); if (v > 0) this.setAttribute('data-max', String(v)); else this.removeAttribute('data-max'); }
    },
    placeholder: {
      get: function () { return this.getAttribute('data-ph') || ''; },
      set: function (v) { v = String(v == null ? '' : v); this.setAttribute('data-ph', v); this.setAttribute('aria-placeholder', v); }
    },
    composing: { get: function () { return !!this._ime; } },
    edited: { get: function () { return !!this._edited; } }
  };

  function defineBox() {
    function Box() { return Reflect.construct(HTMLElement, [], Box); }
    Box.prototype = Object.create(HTMLElement.prototype, { constructor: { value: Box, writable: true, configurable: true } });
    Object.setPrototypeOf(Box, HTMLElement);
    Object.keys(BOX).forEach(function (k) { Box.prototype[k] = BOX[k]; });
    Object.keys(PROPS).forEach(function (k) {
      var d = PROPS[k];
      Object.defineProperty(Box.prototype, k, { get: d.get, set: d.set || undefined, configurable: true, enumerable: false });
    });
    customElements.define(TAG, Box);
  }

  /** 칩 칸 껍데기 문자열 하나 — 속성 · data-init 모두 escAll · data- 는 부르는 쪽 것(o.data) 먼저(navRepaint 가 초점 칸을 첫 data- 로 짝짓는다) · 자식 없음 · 같은 입력 = 같은 문자열 */
  function box(o, text, picks) {
    var at = [], cls, k, P;
    o = o || {};
    text = String(text == null ? '' : text);
    cls = String(o.cls || '').trim() + (text === '' ? ' is-empty' : '');
    at.push('class="' + escAll(cls.trim()) + '"');
    if (o.id) at.push('id="' + escAll(o.id) + '"');
    if (o.data) for (k in o.data) if (Object.prototype.hasOwnProperty.call(o.data, k) && /^[a-z0-9_-]+$/i.test(k)) at.push('data-' + k + '="' + escAll(o.data[k]) + '"');
    at.push('contenteditable="' + escAll(M.mode) + '"', 'role="textbox"', 'aria-multiline="true"');
    if (o.labelledby) at.push('aria-labelledby="' + escAll(o.labelledby) + '"');
    else if (o.label) at.push('aria-label="' + escAll(o.label) + '"');
    if (o.ph) at.push('aria-placeholder="' + escAll(o.ph) + '"');
    if (Number(o.max) > 0) at.push('data-max="' + Math.floor(Number(o.max)) + '"');
    if (o.ph) at.push('data-ph="' + escAll(o.ph) + '"');
    at.push('spellcheck="false"', 'autocorrect="off"', 'autocapitalize="off"', 'translate="no"', 'data-gramm="false"', 'data-gramm_editor="false"', 'data-enable-grammarly="false"');
    P = (picks || []).filter(function (p) { return p && p.username && p.name; }).map(function (p) { return { u: String(p.username), n: String(p.name), s: p.sub == null ? '' : String(p.sub) }; });
    at.push('data-init="' + escAll(JSON.stringify({ t: text, p: P })) + '"');
    return '<' + TAG + ' ' + at.join(' ') + '></' + TAG + '>';
  }

  /* ── 문서 capture 듣기(본체 듣기보다 먼저 — 이 파일이 driving-app.js 앞에 실린다) ── */
  var PTR = null;
  function boxOf(t) { return t && t.nodeType === 1 && t.localName === TAG && t._on ? t : null; }
  function boxUp(t) { for (; t && t.nodeType !== 9; t = t.parentNode) if (t.nodeType === 1 && t.localName === TAG) return t._on ? t : null; return null; }
  function wire() {
    var d = document;
    d.addEventListener('beforeinput', function (e) { var b = boxOf(e.target); if (b) b._onBefore(e); }, true);
    d.addEventListener('input', function (e) { var b = boxOf(e.target); if (b) b._onInput(e); }, true);
    d.addEventListener('compositionstart', function (e) { var b = boxOf(e.target); if (b) b._onCStart(e); }, true);
    d.addEventListener('compositionupdate', function (e) { var b = boxOf(e.target); if (b) b._onCUpdate(e); }, true);
    d.addEventListener('compositionend', function (e) { var b = boxOf(e.target); if (b) b._onCEnd(e); }, true);
    d.addEventListener('keydown', function (e) { var b = boxOf(e.target); if (b) b._onKey(e); }, true);
    d.addEventListener('keyup', function (e) { var b = boxOf(e.target); if (b && !b._ime && !e.isComposing) b._fixSel(); }, true);
    function down(e) { var b = boxUp(e.target); if (b) { b._ptr = true; PTR = b; } }
    function up() {
      var b = PTR;
      PTR = null;
      if (!b) return;
      b._ptr = false;
      setTimeout(function () { if (!b._ime && b._has()) b._fixSel(); }, 0);   // 누름이 끝난 뒤 — 칩 안 · 끝 "\n" 뒤 커서 맞춤
    }
    // 누르는 중(_ptr) — 이때 온 초점은 브라우저가 놓은 자리 그대로. 마우스는 pointerdown → mousedown → focus → pointerup 이지만
    // 손가락 탭은 pointerdown → pointerup → (호환) mousedown → focus → mouseup 이라 초점이 누름이 끝난 뒤에 온다(실측) — 호환 mousedown 에서 다시 켜고 mouseup 에서 끈다
    d.addEventListener('pointerdown', down, true);
    d.addEventListener('mousedown', down, true);
    d.addEventListener('pointerup', up, true);
    d.addEventListener('pointercancel', up, true);
    d.addEventListener('mouseup', up, true);
    d.addEventListener('focus', function (e) { var b = boxOf(e.target); if (b) b._onFocus(); }, true);
    d.addEventListener('blur', function (e) { var b = boxOf(e.target); if (b) b._onBlur(); }, true);
    d.addEventListener('selectionchange', function () { var b = boxOf(d.activeElement); if (b) b._onSel(); });
    // 복사 · 자르기 · 붙여넣기 · 끌기(대상은 칸 안 칩 · 글 노드일 수 있어 위로 찾는다)
    d.addEventListener('copy', function (e) { var b = boxUp(e.target); if (b) b._onCopy(e, false); }, true);
    d.addEventListener('cut', function (e) { var b = boxUp(e.target); if (b) b._onCopy(e, true); }, true);
    d.addEventListener('paste', function (e) { var b = boxUp(e.target); if (b) b._onPaste(e); }, true);
    d.addEventListener('dragstart', function (e) { var b = boxUp(e.target); if (b) b._onDragStart(e); }, true);
    d.addEventListener('dragover', function (e) { var b = boxUp(e.target); if (b) b._onDragOver(e); }, true);
    d.addEventListener('drop', function (e) { var b = boxUp(e.target); if (b) b._onDrop(e); }, true);
    // 끌기 끝 — 원본 노드가 옮겨져 떨어졌을 수 있어 칸을 찾지 않고 기억만 비운다(놓기 다음)
    d.addEventListener('dragend', function () { var g = M.drag; if (g) setTimeout(function () { if (M.drag === g) M.drag = null; }, 0); }, true);
    // <label for> 가 칩 칸을 가리키면 — 요소는 label 대상이 못 되어 대신 초점(커서 끝)
    d.addEventListener('click', function (e) {
      var t = e.target, lb = t && t.closest ? t.closest('label[for]') : null, b, L;
      if (!lb) return;
      b = boxOf(d.getElementById(lb.getAttribute('for')));
      if (!b) return;
      b._ptr = false;
      b.focus();
      L = b.value.length;
      b._place(L, L, 'none');
    }, true);
  }

  /** contentEditable 모드 — 'plaintext-only'(모르는 브라우저는 SyntaxError 를 던지거나 편집이 안 됨) → 'true' · 둘 다 안 되면 '' */
  function modeTest() {
    var host = document.body || document.documentElement, dv, m = '';
    try { dv = document.createElement('div'); dv.setAttribute('aria-hidden', 'true'); dv.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0'; host.appendChild(dv); } catch (e) { return ''; }
    if (SW.dev !== 'ce') { try { dv.contentEditable = 'plaintext-only'; if (dv.isContentEditable) m = 'plaintext-only'; } catch (e) { m = ''; } }
    if (!m) { try { dv.contentEditable = 'true'; if (dv.isContentEditable) m = 'true'; } catch (e) { m = ''; } }
    try { host.removeChild(dv); } catch (e) { }
    return m;
  }
  /** 자체 시험 — 화면 밖 칸 하나에 칩을 그려 값 · 고른 사람 · 구멍 · 초점 없는 고르기 · 칩 넣기 · 되돌리기를 견주고 뗀다(던지면 거짓) */
  function selfTest() {
    var el = null, ok = false, P = { username: 'self01', name: '시험', sub: '' }, ae, s0, s, h, pk;
    try {
      el = document.createElement(TAG);
      el.setAttribute('aria-hidden', 'true');
      el.setAttribute('inert', '');
      el.setAttribute('data-max', '50');
      el.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:200px;opacity:0;pointer-events:none';
      (document.body || document.documentElement).appendChild(el);
      el.setValue('가 @시험 나', [P]);
      h = el.holes(); pk = el.picks();
      ok = el.value === '가 @시험 나' && pk.length === 1 && pk[0].username === 'self01' && h.length === 1 && h[0][0] === 2 && h[0][1] === 5;
      ae = document.activeElement; s = window.getSelection ? window.getSelection() : null;
      s0 = s && s.rangeCount ? [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset] : null;
      el.setSelectionRange(3, 3);                      // 칩 안 → 칩 끝(초점 없이 — DOM 고르기 · 초점을 건드리지 않는다)
      ok = ok && el.selectionStart === 5 && el.selectionEnd === 5 && document.activeElement === ae &&
        (s0 ? !!s.rangeCount && s.anchorNode === s0[0] && s.anchorOffset === s0[1] && s.focusNode === s0[2] && s.focusOffset === s0[3] : !(s && s.rangeCount && el.contains(s.anchorNode)));
      el.setValue('@시', []);
      ok = ok && el.insertChip(0, 2, P) === true && el.value === '@시험 ' && el.picks().length === 1;
      ok = ok && el.undo() === true && el.value === '@시' && el.picks().length === 0;
    } catch (e) { ok = false; }
    try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) { }
    return !!ok;
  }

  M.on = on;
  M.box = box;
  M.inputKind = inputKind;
  M.selfTest = selfTest;
  M.canChip = function () { return false; };          // 본체가 바꿔 끼운다(그 칸 문서의 사람 목록으로 답함)
  try {
    var can = !!(window.customElements && window.Reflect && typeof Reflect.construct === 'function' && CHIP &&
      CM && typeof CM.chipify === 'function' && typeof CM.atQueryIn === 'function');
    var mode = can ? modeTest() : '';
    if (mode) M.mode = mode;
    if (can && mode) {
      if (!customElements.get(TAG)) { defineBox(); wire(); }   // 두 번 실려도 듣기는 한 벌
      if (selfTest()) M.ok = true;
      else console.warn('의견 칸을 보통 글 칸으로 써요(칩 칸 자체 시험 실패)');
    }
  } catch (e) { M.ok = false; }
})();
