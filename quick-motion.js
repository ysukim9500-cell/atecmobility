/* ═══════════════════════════════════════════════════════════════════════════
   quick-motion.js — 퀵 사용내역의 움직임 부품 (2026-12-30, docs/quick/MOTION.md)
   ---------------------------------------------------------------------------
   · 자료도 화면 글도 만지지 않는다. 부르는 화면이 다 그린 뒤 그 위에서만 움직인다 — 이 파일이 없어도, 동작 줄이기여도 화면은 똑같이 돈다.
   · 규칙(10/28 · 12/21): 바뀐 순간에만 한 번 · 처음 열 때는 가만히 · 자리 · 크기 · 돌기 · 흐림만 · 끝나면 조각도 꾸밈도 남지 않는다 · 튕기지 않는다.
     저장이나 보내기는 움직임을 기다리지 않는다. 움직이는 동안에도 누를 수 있다(덧그림은 누름을 받지 않는다).
   · 붙들었다 놓기: 다시 그리는 무거운 한 장 안에서 시작하면 보일 때는 이미 끝나 있다 — 첫 모습으로 붙들어 두고 그림이 제 박자로 돌아온 장에서 놓는다(calm).
   브라우저(window.QuickMotion) · Node(require — 셈만) 양쪽.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QuickMotion = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var D = typeof document === 'object' ? document : null, W = typeof window === 'object' ? window : null;

  /* ── 시간(ms) · 빠르기 — 까닭과 본보기는 MOTION.md ── */
  var T = { move: 220, pick: 400, gap: 33, cap: 330, room: 60, out: 150, show: 200, scan: 640, glow: 1000, draw: 360, ring: 720, fly: 620, lag: 90, press: 240, stay: 900, step: 440, hold: 700 };
  var EASE = 'cubic-bezier(.2,.6,.35,1)';        // 본체 --ease 와 같은 값 — 다른 세 결재와 같은 결
  var LAND = 'cubic-bezier(.3,0,.15,1)';         // 옮겨 가는 것 — 눈이 따라갈 수 있게 천천히 떼고 천천히 앉는다
  var GLIDE = 'cubic-bezier(.4,.14,.3,1)';       // 큰 순간(비행기 · 봉투)
  var DROP = 'cubic-bezier(.55,0,.9,.45)';       // 내리찍기 — 갈수록 빨라진다
  var SAT = 0.6;                                 // LAND 는 이만큼 지나면 눈에는 이미 앉아 있다(간 길의 90%) — 숫자 · 밝아짐은 이때에 맞춘다

  /* ══════════════════ 셈(화면 없이) ══════════════════ */
  /** n 개를 차례로 띄울 때 사이 — 다 합쳐 cap 을 넘지 않게 */
  function gapOf(n, gap, cap) { return n > 1 ? Math.min(gap, cap / (n - 1)) : 0; }
  function onScreen(r, H) { return !!r && r.t + r.h > -60 && r.t < H + 60; }
  function byTop(a, b) { return a.t - b.t; }
  function setOf(L) { var o = {}; (L || []).forEach(function (id) { o[id] = 1; }); return o; }
  /** 떠나는 차례 — 위에서 아래로 놓인 L 에 delay 를 단다. 가는 쪽에 가까운 줄부터(위로 갈 때는 위 줄, 아래로 갈 때는 아래 줄) — 뒤 줄이 앞 줄을 덮고 지나가지 않게 */
  function queue(L, down) { var g = gapOf(L.length, T.gap, T.cap); L.forEach(function (x, i) { x.delay = (down ? L.length - 1 - i : i) * g; }); }

  /** 줄이 어디서 어디로 가나 — was · now { 번호: { l, t, w, h } }(화면 자리), o { H 화면 높이, pick 고른 줄, max }.
   *  [{ id, dx, dy(새 자리에서 본 옛 자리), delay, dur, pick, fade(먼 곳이라 흐리게 나타남), fresh(없던 줄) }] 위에서 아래로. 그대로인 줄 · 안 보이는 줄은 없다. */
  function moves(was, now, o) {
    var H = o.H, far = H * 0.6, pick = setOf(o.pick), max = o.max || 60, P = [], O = [];
    Object.keys(now).forEach(function (id) {
      var b = now[id], a = was[id], x = { id: id, t: b.t, dx: 0, dy: 0, delay: 0, dur: pick[id] ? T.pick : T.move, pick: !!pick[id], fade: false, fresh: false };
      if (!a) { if (!onScreen(b, H)) return; x.fresh = x.fade = true; x.dur = T.show; }
      else {
        if (!onScreen(a, H) && !onScreen(b, H)) return;
        x.dx = a.l - b.l; x.dy = a.t - b.t;
        if (Math.abs(x.dx) < 1 && Math.abs(x.dy) < 1) return;
        if (Math.abs(x.dy) > far && onScreen(b, H)) { x.dy = x.dy > 0 ? far : -far; x.fade = true; }
      }
      (x.pick ? P : O).push(x);
    });
    P.sort(byTop); O.sort(byTop);
    P = P.slice(0, max); O = O.slice(0, max - P.length);
    queue(P, P.reduce(function (s, x) { return s + x.dy; }, 0) < 0);
    return P.concat(O).sort(byTop);
  }
  /** 빛줄이 그 줄을 지나는 때(ms) — ids 위에서 아래로, rows 그 자리들, top ~ end 를 T.scan 동안 훑는다.
   *  화면 아래에 있던 줄은 훑은 다음 차례로 — 한꺼번에 들이닥치면 건수가 껑충 뛴다. */
  function sweep(ids, rows, top, end) {
    var o = {}, low = ids.filter(function (id) { return rows[id].t >= end; }), g = gapOf(low.length, T.gap, 200);
    ids.forEach(function (id) { var i = low.indexOf(id); o[id] = i < 0 ? (rows[id].t - top) / Math.max(1, end - top) * T.scan : T.scan + i * g; });
    return o;
  }
  /** 옛 자리를 목록과 함께 옮겨 본다 — 위쪽 글이 늘거나 줄어 목록이 통째로 밀린 것은 움직임이 아니다. at = 목록 상자의 왼쪽 위 */
  function along(was, now) {
    var x = now.at.l - was.at.l, y = now.at.t - was.at.t, go = function (L) { var o = {}; Object.keys(L).forEach(function (k) { var r = L[k]; o[k] = { l: r.l + x, t: r.t + y, w: r.w, h: r.h }; }); return o; };
    return { rows: go(was.rows), heads: go(was.heads) };
  }
  /** 화면에서 빠진 줄 — home { 번호: 접힌 묶음 머리의 자리 }가 있으면 그리로 들어가고, 없으면 그 자리에서 옅어진다. */
  function gone(was, now, o) {
    var home = o.home || {}, pick = setOf(o.pick), L = [], In;
    Object.keys(was).forEach(function (id) {
      var a = was[id], h = home[id]; if (now[id] || !onScreen(a, o.H)) return;
      L.push({ id: id, t: a.t, pick: !!pick[id], delay: 0, dur: h ? T.pick : T.out, to: h ? { dx: h.l - a.l, dy: h.t + h.h / 2 - a.t - a.h / 2 } : null });
    });
    L.sort(byTop); In = L.filter(function (x) { return x.to; });
    queue(In, In.reduce(function (s, x) { return s + x.to.dy; }, 0) > 0);
    return L;
  }
  /** 모이는 숫자 — L [{ at 닿는 때, v 금액 }], base 이미 있던 { n, v }. [{ at, n, v }] 끝은 꼭 다 더한 값.
   *  0부터 세지 않는다: 있던 것이 없으면 처음부터 첫 줄을 센다. 보이는 수는 늘 「그때까지 정말 모인 줄」의 수다. */
  function tally(L, base) {
    if (!L.length) return [];
    var n = base.n, v = base.v, out = n ? [{ at: 0, n: n, v: v }] : [], last = null;
    L.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (x) {
      n++; v += x.v;
      if (last === x.at) { out[out.length - 1].n = n; out[out.length - 1].v = v; }
      else out.push({ at: out.length ? x.at : 0, n: n, v: v });
      last = x.at;
    });
    return out;
  }
  /** 종이비행기의 빠르기 — 떼고 나서 붙었다가 부드럽게 닿는다. pace(지난 때 0~1) → 간 만큼 0~1, when 은 그 거꾸로. */
  function pace(t) { return (1 - Math.cos(Math.PI * Math.pow(t, 0.8))) / 2; }
  function when(u) { return Math.pow(Math.acos(1 - 2 * u) / Math.PI, 1.25); }
  /** 종이비행기 길 — 0,0 에서 dx,dy 까지 위로 살짝 휜 길의 점들 { x, y, a 코가 보는 각(도) }, f = 빠르기(없으면 고르게). 각은 끊김 없이 이어 간다(한 바퀴 돌지 않게). */
  function arc(dx, dy, f) {
    var N = 14, up = Math.max(14, Math.min(110, Math.sqrt(dx * dx + dy * dy) * 0.3)), cx = dx / 2, cy = dy / 2 - up, P = [], i, t, a, q;
    for (i = 0; i <= N; i++) {
      t = f ? f(i / N) : i / N; a = Math.atan2(2 * (1 - t) * cy + 2 * t * (dy - cy), 2 * (1 - t) * cx + 2 * t * (dx - cx)) * 180 / Math.PI;
      if (q != null) { while (a - q > 180) a -= 360; while (a - q < -180) a += 360; }
      q = a; P.push({ x: 2 * (1 - t) * t * cx + t * t * dx, y: 2 * (1 - t) * t * cy + t * t * dy, a: a });
    }
    P[0].x = P[0].y = 0; P[N].x = dx; P[N].y = dy;
    return P;
  }
  /** 마지막 줄이 채워진 바로 그때인가 — was · n 앞뒤로 찬 줄 수, of 모두 */
  function full(was, n, of) { return of > 0 && n === of && was < of; }
  function stampKey(a) { return a.id + '|' + a.closed_at; }
  /** 도장을 찍을 문서 — 끝난 지 두 주 안 · 아직 안 본 것 가운데 가장 늦게 끝난 하나. */
  function stampDue(L, seen, now) {
    var best = null, bt = 0;
    (L || []).forEach(function (a) {
      var t = Date.parse((a && a.closed_at) || '');
      if (!a || a.status !== 'approved' || !isFinite(t) || now - t > 14 * 864e5 || (seen || {})[stampKey(a)] || t <= bt) return;
      best = a; bt = t;
    });
    return best;
  }
  /** 이번에 끝난 문서 — 앞(was)에는 결재 중이었고 지금(now)은 결재 완료인 것들. */
  function closedNow(was, now) {
    var on = setOf((was || []).filter(function (a) { return a.status === 'submitted'; }).map(function (a) { return a.id; }));
    return (now || []).filter(function (a) { return a.status === 'approved' && on[a.id]; });
  }

  /* ══════════════════ 붙들었다 놓기 · 뒤처리 ══════════════════ */
  var RM = W && W.matchMedia ? W.matchMedia('(prefers-reduced-motion: reduce)') : null;
  /** 움직이지 않을 때 — 동작 줄이기 · 가려진 탭 · 옛 브라우저 */
  function less() { return !D || !D.body || typeof D.body.animate !== 'function' || D.hidden || !!(RM && RM.matches); }
  function el(x) { return !D || !x ? null : typeof x === 'string' ? D.querySelector(x) : x; }
  function each(L, f) { Array.prototype.forEach.call(L || [], f); }
  function rect(e) { var r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; }
  /** 보이는 요소들만(자리가 있고 화면 안) */
  function seen(x) { return Array.prototype.filter.call(!D ? [] : typeof x === 'string' ? D.querySelectorAll(x) : x || [], function (e) { return e && e.getClientRects().length && onScreen(rect(e), W.innerHeight); }); }
  function mk(cls, html, css) { var e = D.createElement('i'); e.className = cls; e.setAttribute('aria-hidden', 'true'); if (html) e.innerHTML = html; if (css) e.style.cssText = css; return e; }      // html = 이 파일의 정해진 그림뿐
  function drop(e) { if (e && e.parentNode) e.parentNode.removeChild(e); }
  function windowOn() { var p = D.getElementById('panel'); return !!p && p.classList.contains('open'); }
  function xy(x, y) { return 'translate(' + Math.round(x * 100) / 100 + 'px,' + Math.round(y * 100) / 100 + 'px)'; }

  function calm(fn) {
    var t0 = performance.now(), prev = 0, on = true, tm = setTimeout(go, T.hold + 200);
    function go() { if (!on) return; on = false; clearTimeout(tm); fn(); }
    function f(ts) { if (!on) return; if ((prev && ts - prev < 50) || performance.now() - t0 > T.hold) go(); else { prev = ts; requestAnimationFrame(f); } }
    requestAnimationFrame(f);
  }
  /** 첫 모습으로 붙든 움직임 하나(끝나면 스스로 걷힌다 — 요소에 꾸밈이 남지 않는다) */
  function hold(e, frames, dur, delay, ease, part) {
    var a = e.animate(frames, { duration: dur, delay: delay || 0, easing: ease || EASE, fill: 'backwards', pseudoElement: part || null });
    a.pause(); return a;
  }
  var RUN = [], SOON = 0;
  /** 한 번짜리가 움직이는 중인가(다음 장에 시작할 것도) — 뜸하게 온 자료로 다시 그리는 일은 이것이 거짓이 된 다음에 한다. 도중에 다시 그리면 그 움직임이 끊긴다. */
  function busy() { return !less() && (RUN.length > 0 || SOON > 0); }
  /** 그린 뒤 맞추는 일(접기 · 거르기)까지 끝난 다음, 아직 화면에 보이기 앞에 fn 을 */
  function next(fn) { SOON++; requestAnimationFrame(function () { SOON--; fn(); }); }
  /** 묶음 하나를 놓고, 다 끝나면(끊기거나 탭이 멈춰도) off 를 꼭 한 번. start 는 놓는 순간. R.end() = 지금 끝내기.
   *  at = 덧그림이 가리키는 요소 — 굴려서 그것이 떠나면 덧그림을 걷는다. */
  function run(A, off, start, at) {
    var on = true, ms = 0, tm, R = { at: at || null, r: at ? rect(at) : null, end: function () { if (!on) return; A.forEach(function (a) { try { a.cancel(); } catch (e) { } }); end(); } };
    function end() { if (!on) return; on = false; clearTimeout(tm); RUN = RUN.filter(function (x) { return x !== R; }); if (off) off(); }
    A.forEach(function (a) { ms = Math.max(ms, a.effect.getComputedTiming().endTime); });
    tm = setTimeout(R.end, ms + T.hold + 700); RUN.push(R);
    calm(function () {
      if (!on) return;
      A.forEach(function (a) { try { a.play(); } catch (e) { } });
      if (start) start();
      Promise.all(A.map(function (a) { return a.finished; })).then(end, end);
    });
    return R;
  }
  /** 지금 열린 창이 닫히면 fn 을 한 번 — 창 위에 떠 있던 덧그림을 걷는다. 돌려준 것을 부르면 그만 본다. */
  function onShut(fn) {
    var p = D.getElementById('panel'), o; if (!p || !windowOn() || !W.MutationObserver) return function () { };
    o = new W.MutationObserver(function () { if (!windowOn()) { o.disconnect(); fn(); } }); o.observe(p, { attributes: true, attributeFilter: ['class'] });
    return function () { o.disconnect(); };
  }
  /** 모두 지금 끝낸다(화면을 떠날 때) */
  function clear() { RUN.slice().concat(POST).forEach(function (R) { R.end(); }); }
  var LAY = null;
  /** 덧그림 판 — 화면 전체를 덮되 누름은 지나간다. 비면 없앤다. */
  function lay(e) { css(); if (!LAY || !LAY.isConnected) { LAY = mk('qm-l'); D.body.appendChild(LAY); } LAY.appendChild(e); return e; }
  function unlay(L) { L.forEach(drop); if (LAY && !LAY.firstChild) { drop(LAY); LAY = null; } }
  if (D && D.addEventListener) {
    D.addEventListener('scroll', function () {
      RUN.slice().forEach(function (R) { if (!R.at) return; var q = R.at.isConnected ? rect(R.at) : null; if (!q || Math.abs(q.l - R.r.l) + Math.abs(q.t - R.r.t) > 3) R.end(); });
    }, { capture: true, passive: true });
    if (W) W.addEventListener('hashchange', clear);
  }

  /* ══════════════════ 1 · 2 · 5. 목록 — 줄이 묶음을 옮겨 간다 · 새 딱지 ══════════════════ */
  function keyOf(s) { return s.getAttribute('data-g') || (s.getAttribute('data-k') || '') + '|' + ((s.querySelector('.kqa-tg b') || s).textContent || ''); }
  /** 지금 보이는 줄(rows)과 묶음 머리(heads)의 자리 · 그 요소(els · hels) · 줄마다 든 묶음(grp). 접힌 묶음의 줄은 자리가 없다. */
  function places(box) {
    var o = { box: box, at: rect(box), rows: {}, els: {}, grp: {}, heads: {}, hels: {} };
    each(box.querySelectorAll('.kqa-g'), function (s) {
      var k = keyOf(s), h = s.querySelector('.kqa-gh'), r = h && rect(h), nt = s.querySelector('.kqa-gn');
      if (r && r.h) { o.heads[k] = r; o.hels[k] = nt ? [h, nt] : [h]; }
      each(s.querySelectorAll('.kqa-r'), function (e) { var id = e.getAttribute('data-id'), q = rect(e); o.els[id] = e; o.grp[id] = k; if (q.h) o.rows[id] = q; });
    });
    return o;
  }
  /** 다시 그리기 바로 앞 — 줄과 묶음 머리가 어디 있는지 적어 둔다. 움직이지 않을 때 · 창이 덮고 있을 때는 null. */
  function take(root) {
    var box = less() ? null : el(root);
    return !box || !box.getClientRects().length || windowOn() ? null : places(box);
  }
  /** 다시 그린 바로 뒤 — 옮겨 간 줄은 옛 자리에서 새 자리로, 빠진 줄은 옅어지며, 처음 생긴 딱지([data-qmc])는 줄이 앉은 다음 차례로.
   *  o = { pick 고른 줄(위에 떠서 차례로 — 그 줄이 든 묶음 머리가 한 번 밝아지고 건수 · 금액이 닿는 만큼 바뀐다), order 명세서를 올린 바로 뒤면 올린 차례의 줄 번호들(빈 목록에 처음 채울 때만 빛줄이 훑는다 — sorted), done }.
   *  참을 돌려주면 done 을 꼭 한 번 부른다(움직일 것이 없어도). */
  function flow(was, o) {
    o = o || {};
    if (o.order && !(was && Object.keys(was.els).length)) return sorted('#kqaT', o);
    if (!was || less()) return false;
    next(function () {
      var box = el('#' + was.box.id), now = box && !windowOn() ? places(box) : null, w;
      if (!now) { if (o.done) o.done(); return; }
      w = along(was, now); was.rows = w.rows; was.heads = w.heads; act(was, now, o);
    });
    return true;
  }
  /** 명세서를 올린 바로 뒤 — 줄이 올린 차례(o.order)대로 한 줄로 서 있다가, 빛줄이 훑고 지나가면 맡을 줄(o.pick)은 위 묶음으로 모이고 나머지는 제 묶음으로 물러난다. */
  function sorted(root, o) {
    if (less() || !el(root)) return false;
    next(function () {
      var box = el(root), now = box && !windowOn() ? places(box) : null, was = { box: box, rows: {}, els: {}, grp: {}, heads: {}, hels: {} }, f = null, H = W.innerHeight, end, at;
      var L = now ? (o.order || []).map(String).filter(function (id) { return now.els[id]; }) : [];
      L.forEach(function (id) { var r = now.rows[id]; if (r && (!f || r.t < f.t)) f = r; });
      if (!f || !onScreen(f, H)) { if (o.done) o.done(); return; }
      L.forEach(function (id, i) { was.rows[id] = { l: f.l, t: f.t + i * f.h, w: f.w, h: f.h }; if (!now.rows[id]) was.els[id] = now.els[id]; });
      Object.keys(now.heads).forEach(function (k) { if (now.heads[k].t < f.t) was.heads[k] = now.heads[k]; });
      end = Math.min(H, f.t + L.length * f.h); at = sweep(L, was.rows, f.t, end);
      act(was, now, { pick: o.pick, done: o.done, line: { l: f.l, w: f.w, t: f.t, b: end },
        when: function (id) { return id in at ? at[id] : T.scan * 0.5; } });
    });
    return true;
  }
  function act(was, now, o) {
    css();
    var H = W.innerHeight, pick = (o.pick || []).map(String), A = [], tag = [], home = {}, hit = {}, bits = [], gh = null, host = now.box.parentNode, hr = rect(host), cnt = [], till = 0, got = {};
    var put = function (e, c) { e.classList.add(c); tag.push([e, c]); };
    var land = function (id, at) { var k = now.grp[id]; till = Math.max(till, at); got[id] = 1; if (k != null) (hit[k] = hit[k] || []).push({ id: id, at: at, in: was.grp[id] !== k }); };
    var over = function (e) { if (!bits.length) put(host, 'qm-host'); bits.push(e); host.appendChild(e); return e; };
    moves(was.rows, now.rows, { H: H, pick: pick }).forEach(function (m) {
      var e = now.els[m.id], at = o.when ? o.when(m.id) : m.delay, a = {}, b = {};
      if (!m.fresh) { a.transform = xy(m.dx, m.dy); b.transform = xy(0, 0); }
      if (m.fade) { a.opacity = 0; b.opacity = 1; }
      put(e, m.pick ? 'qm-up' : 'qm-mv');
      A.push(hold(e, [a, b], m.dur, at, m.pick ? LAND : EASE));
      if (m.pick && !m.fresh) A.push(hold(e, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], m.dur, at, 'linear', '::after'));
      if (m.pick) land(m.id, at + m.dur * SAT);
    });
    moves(was.heads, now.heads, { H: H }).forEach(function (m) {
      each(now.hels[m.id], function (e) {
        put(e, 'qm-hd');
        A.push(hold(e, m.fresh ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: xy(m.dx, m.dy) }, { transform: xy(0, 0) }], m.dur, m.fresh ? (o.when ? T.scan * 0.5 : 60) : 0));
      });
    });
    // 빠진 줄 — 옛 줄의 그림을 덧그림으로 쓴다(번호 · 누름은 떼고). 접힌 묶음으로 간 줄은 그 머리로 들어간다
    Object.keys(was.rows).forEach(function (id) { if (!now.rows[id] && now.els[id] && now.heads[now.grp[id]]) home[id] = now.heads[now.grp[id]]; });
    gone(was.rows, now.rows, { H: H, pick: pick, home: o.when ? {} : home }).forEach(function (g) {
      var e = was.els[g.id], r = was.rows[g.id], at = o.when ? o.when(g.id) : g.delay; if (!e) return;
      if (!gh) { gh = over(D.createElement('div')); gh.className = was.box.className + ' qm-gst'; gh.setAttribute('aria-hidden', 'true'); gh.setAttribute('inert', ''); }
      e = e.cloneNode(true); e.removeAttribute('data-id'); e.hidden = false;
      each(e.querySelectorAll('input,button'), function (x) { x.checked = false; x.tabIndex = -1; each(['id', 'data-kqas', 'data-kqao', 'aria-label'], function (n) { x.removeAttribute(n); }); });
      if (g.to) put(now.hels[now.grp[g.id]][0], 'qm-in');
      e.style.cssText = 'position:absolute;margin:0;left:' + (r.l - hr.l) + 'px;top:' + (r.t - hr.t) + 'px;width:' + r.w + 'px;height:' + r.h + 'px';
      gh.appendChild(e);
      // 머리 밑에 숨을 때까지 또렷하게 — 가는 길에 옅어지면 지나는 줄의 글과 겹쳐 읽힌다
      A.push(hold(e, g.to ? [{ transform: xy(0, 0), opacity: 1 }, { opacity: 1, offset: 0.93 }, { transform: xy(g.to.dx, g.to.dy) + ' scale(1,.6)', opacity: 0 }] : [{ transform: xy(0, 0), opacity: 1 }, { transform: xy(0, 6), opacity: 0 }], g.dur, at, g.to ? LAND : EASE));
      if (g.pick) land(g.id, at + g.dur * SAT);
    });
    if (o.line) A.push(hold(over(mk('qm-scan', '', 'left:' + (o.line.l - hr.l) + 'px;width:' + o.line.w + 'px;top:' + (o.line.t - hr.t) + 'px')),
      [{ transform: xy(0, -72), opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.86 }, { transform: xy(0, o.line.b - o.line.t - 40), opacity: 0 }], T.scan + 60, 0, 'cubic-bezier(.35,.1,.6,.95)'));
    // 움직이지 않은 줄도 센다 — 훑는 중이면 빛줄이 지날 때, 아니면 제자리 줄은 바로 · 화면 밖에서 모인 줄은 끝에
    pick.forEach(function (id) { if (!got[id] && now.els[id] && was.grp[id] !== now.grp[id]) land(id, o.when ? o.when(id) : onScreen(now.rows[id], H) ? 0 : till); });
    // 고른 줄이 든 묶음 머리 — 모이는 숫자 · 한 번 밝아짐
    Object.keys(hit).forEach(function (k) {
      var h = (now.hels[k] || [])[0], S, n = 0, v = 0, came = {}, L = hit[k];
      if (!h || !onScreen(now.heads[k], H)) return;
      cnt.push({ g: 1, at: Math.max.apply(null, L.map(function (x) { return x.at; })), f: function () { glow(h); } });
      L.forEach(function (x) { if (x.in) came[x.id] = x.at; });
      each(h.parentNode.querySelectorAll('.kqa-r'), function (e) { var id = e.getAttribute('data-id'); if (!e.hidden && !(id in came)) { n++; v += wonOf(e.querySelector('.kqa-a')); } });
      S = tally(Object.keys(came).map(function (id) { return { at: came[id], v: wonOf(now.els[id].querySelector('.kqa-a')) }; }), { n: n, v: v });
      if (S.length < 2) return;
      S.forEach(function (s, i) { var f = function () { sayN(h, i < S.length - 1 ? s : null); }; if (i) cnt.push({ at: s.at, f: f }); else f(); });
      tag.push([h, '', true]);
    });
    // 처음 생긴 딱지 — 앞 줄에 같은 글의 딱지가 없던 것만(다시 그릴 때마다 되풀이하지 않게)
    var C = [], g;
    Object.keys(now.rows).forEach(function (id) {
      if (!onScreen(now.rows[id], H) && !onScreen(was.rows[id], H)) return;                 // 화면 밖으로 밀려나는 줄도 — 나가는 동안 글이 먼저 보이지 않게
      var old = was.els[id] && was.grp[id] != null ? setOf(Array.prototype.map.call(was.els[id].querySelectorAll('[data-qmc]'), function (c) { return c.textContent; })) : {};
      each(now.els[id].querySelectorAll('[data-qmc]'), function (c) { if (!old[c.textContent]) C.push({ e: c, t: now.rows[id].t }); });
    });
    C.sort(byTop); g = gapOf(C.length, T.gap, T.cap); till = Math.max(till, A.length ? T.room : 0);      // 아래 줄이 비켜 자리가 벌어진 다음에
    C.forEach(function (c, i) { A.push(pop(c.e, till + i * g)); });
    var tms = [], say = function () { cnt.forEach(function (c) { tms.push(setTimeout(c.f, c.at)); }); };
    if (!A.length) { tag.forEach(untag); cnt.slice(0).forEach(function (c) { if (c.g) c.f(); }); if (o.done) o.done(); return; }      // 새 줄이 모두 화면 아래면 그 묶음 머리만 밝아진다
    run(A, function () { tms.forEach(clearTimeout); tag.forEach(untag); bits.forEach(drop); if (o.done) o.done(); }, say);
  }
  function untag(t) { if (t[2]) sayN(t[0], null); else t[0].classList.remove(t[1]); }
  /** 새 글 하나 — 제 줄에서 내려오듯. 아래에서 올라오게 하면 비켜 주느라 내려가는 다음 줄에 글 밑이 잘린다. */
  function pop(e, at) { return hold(e, [{ opacity: 0, transform: xy(0, -4) }, { opacity: 1, transform: xy(0, 0) }], T.show, at); }
  function wonOf(e) { return Number(String((e && e.textContent) || '').replace(/[^\d-]/g, '')) || 0; }
  /** 묶음 머리의 건수 · 금액 위에 그때까지 모인 값을 덧보인다 — 진짜 글은 처음부터 맞는 값 그대로 있고(화면 읽기도 그 값), 걷으면 그것이 보인다. */
  function sayN(h, s) {
    // 건수는 넓은 화면이면 이름 옆(.ct), 휴대폰이면 둘째 줄(.pp 「부른 분 6명 · 11건」)
    [['.ct', s && s.n, /[\d,]+(?=건$)/], ['.pp', s && s.n, /[\d,]+(?=건$)/], ['.kqa-a', s && s.v, /[\d,]+/]].forEach(function (p) {
      var e = h.querySelector(p[0]), x = e ? e.textContent.trim() : '';
      if (!e) return;
      if (!s || !p[2].test(x)) e.removeAttribute('data-qmn');
      else e.setAttribute('data-qmn', x.replace(p[2], String(p[1]).replace(/\B(?=(\d{3})+$)/g, ',')));
    });
  }
  /** 한 번 밝아짐 — 그 칸의 글 밑에 옅은 바탕이 들어왔다 빠진다. */
  function glow(x) {
    var e = el(x); if (!e || less()) return false;
    css(); e.classList.remove('qm-glow'); void e.offsetWidth; e.classList.add('qm-glow');
    clearTimeout(e._qmG); e._qmG = setTimeout(function () { e.classList.remove('qm-glow'); }, T.glow + 60);
    return true;
  }
  /** 딱지 여러 개를 차례로(목록 밖 — 창 안의 확인 결과 따위). 처음 붙은 바로 그때만 부른다. after = 앞 움직임을 기다릴 ms */
  function chips(x, after) {
    var L = less() ? [] : seen(x), g = gapOf(L.length, T.gap, T.cap); if (!L.length) return false;
    run(L.map(function (e, i) { return pop(e, (after || 0) + i * g); }));
    return true;
  }

  /* ══════════════════ 1. 클로드가 보는 동안 ══════════════════
     보고 있는 줄 위로 옅은 띠가 한 줄씩 내려간다(영수증 검증 판의 띠와 같은 결 · 같은 색). 접어 둔 묶음의 줄이면 그 묶음 머리 위로. 화면을 다시 그려도 스스로 다시 붙는다.
     o = { root '#kqaT', rows 고를 말 | 줄 번호들 | 함수(지금 줄 요소들), engine 'gemini' 면 파랑 } → { stop() }. 글과 지난 초는 부르는 화면이 C.ai 의 상태 줄로 보인다. */
  function look(o) {
    var on = !less(), band = null, at = -1, prev = null, tm = 0, till = Date.now() + 9e4;
    function list(box) {
      var q = o.rows, L = typeof q === 'function' ? q() : Array.isArray(q) ? q.map(function (id) { return box.querySelector('.kqa-r[data-id="' + id + '"]'); }) : box.querySelectorAll(q || '.kqa-r');
      return Array.prototype.map.call(L || [], function (e) { var g = e && !e.getClientRects().length && e.closest('.kqa-g'); return g ? g.querySelector('.kqa-gh') : e; }).filter(function (e, i, A) {
        if (!e || !e.getClientRects().length || A.indexOf(e) !== i) return false; var r = rect(e); return r.t > 40 && r.t + Math.min(r.h, 72) < W.innerHeight;      // 휴대폰의 긴 줄은 윗부분만 보여도
      }).sort(function (a, b) { return rect(a).t - rect(b).t; });
    }
    function tick() {
      if (!on) return;
      if (Date.now() > till) { stop(); return; }
      if (busy()) { tm = setTimeout(tick, 120); return; }                              // 줄이 옮겨 가는 동안은 기다린다 — 한꺼번에 둘이 움직이지 않게
      var box = el(o.root || '#kqaT'), L = box && !D.hidden && !windowOn() ? list(box) : [], r, y;
      if (!L.length) { hide(); tm = setTimeout(tick, 400); return; }
      if (!band || !band.isConnected) { css(); box.classList.add('qm-host'); band = box.appendChild(mk('qm-band' + (o.engine === 'gemini' ? ' gm' : ''))); at = -1; prev = null; }
      at = (at + 1) % L.length; r = rect(L[at]); y = r.t - rect(box).t - box.clientTop;
      band.style.height = r.h + 'px'; band.style.transform = xy(0, y);
      if (prev == null || y < prev) band.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T.show, easing: EASE });
      else if (y === prev) band.animate([{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: T.step * 3, easing: 'ease-in-out' });      // 볼 줄이 하나뿐 — 제자리에서 숨 쉬듯
      else band.animate([{ transform: xy(0, prev) }, { transform: xy(0, y) }], { duration: T.step - 90, easing: EASE });
      tm = setTimeout(tick, y === prev ? T.step * 3 : T.step); prev = y;
    }
    function hide() {
      if (!band) return; var x = band, box = x.parentNode, end = function () { drop(x); if (box && !box.querySelector('.qm-band')) box.classList.remove('qm-host'); }; band = null;
      if (!x.isConnected) return; x.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T.out, fill: 'forwards' }); setTimeout(end, T.out);
    }
    function stop() { on = false; clearTimeout(tm); hide(); }
    if (on) tick();
    return { stop: stop };
  }

  /* ══════════════════ 3. 작성 요청 — 종이비행기 ══════════════════ */
  // 접은 종이비행기 — 코는 오른쪽. 앞 날개 · 접힌 배(어둡게) · 뒷 날개(옅게)
  var PLANE = '<svg viewBox="0 0 32 24"><path d="M31 11 6 1l6 9.4z" fill="var(--red)"/><path d="M31 11 12 10.4 8.6 20.6l6.6-5.2z" fill="var(--red-700)"/><path d="M31 11 15.2 15.4 20 22z" fill="var(--red)" opacity=".72"/></svg>';
  var DOTS = [0.1, 0.19, 0.28, 0.37, 0.46, 0.55, 0.64, 0.73, 0.82];             // 지나간 자리에 남는 점 — 길의 어디쯤
  /** 누른 단추의 자리 — 답이 오면 그 단추가 없어지므로 누를 때 적어 둔다. */
  function from(x) { var e = less() ? null : el(x), r = e && e.getClientRects().length ? rect(e) : null; return r ? { x: r.l + r.w / 2, y: r.t + r.h / 2 } : null; }
  /** p(from 이 적어 둔 자리)에서 L 의 줄마다 한 대씩(보이는 줄 여섯까지) 날아가 닿고, 그때 그 줄의 상태 글(o.text)이 나타난다.
   *  글은 이미 새 글로 바뀌어 있어야 한다 — 닿을 때까지 가려 둘 뿐이다(화면 읽기는 바로 읽는다). 보내기가 된 뒤에만 부른다. */
  function plane(p, L, o) {
    var A = [], X = [], R = p && !less() ? seen(L).slice(0, 6) : [], fly, eye; o = o || {};
    if (!R.length) return false;
    R.forEach(function (e, i) {
      var t = o.text ? e.querySelector(o.text) : null, r = rect(t || e), dx = r.l + Math.min(16, r.w / 2) - p.x, dy = r.t + r.h / 2 - p.y, wait = i * T.lag, P = arc(dx, dy, pace), n = P.length - 1, flip = dx < 0 ? ' scale(1,-1)' : '', q;
      if (i < 3) DOTS.forEach(function (u) {                                                                        // 점은 앞의 세 대만(빽빽하지 않게)
        var c = arc(dx, dy, function () { return u; })[1], d = lay(mk('qm-dot', '', 'left:' + (p.x + c.x) + 'px;top:' + (p.y + c.y) + 'px')); X.push(d);
        A.push(hold(d, [{ opacity: 0 }, { opacity: 0.5, offset: 0.2 }, { opacity: 0 }], 420, wait + when(u) * T.fly + 40, 'linear'));
      });
      q = lay(mk('qm-pl', PLANE, 'left:' + p.x + 'px;top:' + p.y + 'px')); X.push(q);
      A.push(hold(q, P.map(function (c, j) {
        var u = j / n; return { transform: xy(c.x, c.y) + ' rotate(' + Math.round(c.a) + 'deg)' + flip + ' scale(' + (u < 0.25 ? 0.6 + u * 1.6 : u > 0.8 ? 1 - (u - 0.8) * 1.5 : 1) + ')', opacity: u < 0.05 || u > 0.95 ? 0 : 1 };
      }), T.fly, wait, 'linear'));
      if (t) A.push(hold(t, [{ opacity: 0, transform: xy(0, 3) }, { opacity: 1, transform: xy(0, 0) }], T.show, wait + T.fly * 0.95));      // 비행기가 스러진 다음에 — 겹치면 첫 글자가 뭉개져 보인다
    });
    fly = run(A, function () { if (eye) eye(); unlay(X); if (o.done) o.done(); }, null, R[0]);
    eye = onShut(function () { fly.end(); });
    return true;
  }

  /* ══════════════════ 4. 사용내역 적기 — 체크 · 막대 · 고리 ══════════════════
     자리는 처음 그릴 때부터 있다(ckHtml · barHtml) — 켜지고 꺼질 뿐 아무것도 밀지 않는다. 앞이 어땠는지는 화면이 안다(다시 그리면 이미 켜진 채라 되풀이하지 않는다).
     tone = 칸 아래 글과 같은 뜻 · 같은 색: 'look' 다시 봐 달라는 줄(노란 느낌표) · 'by' 남이 적은 글(회색 체크) — 초록 체크와 「다시 봐 달라」가 함께 보이지 않게. */
  var TONES = ['look', 'by'];
  function ckHtml(on, tone) { css(); return '<i class="qm-ck' + (on ? ' on' + (tone ? ' ' + tone : '') : '') + '" aria-hidden="true"><svg viewBox="0 0 18 18"><path d="M5 9.4l2.7 2.7L13 6.4"/><path class="w" d="M9 4.8v5M9 13v.1"/></svg></i>'; }
  function barHtml(n, of) { css(); return '<i class="qm-bar" aria-hidden="true"><b style="transform:scaleX(' + (of ? n / of : 0) + ')"></b></i>'; }
  /** 묶음 하나를 지금에 맞춘다 — rows [{ el 줄, ok 적고 저장까지 됨, keep 글은 있다(다시 고치는 중), tone }], btn 상신 단추.
   *  새로 저장된 줄은 체크가 그려지고 막대가 그만큼 찬다. 마지막 줄이면 상신 단추에 고리 한 번. 걸린 줄을 고치는 동안은 느낌표 그대로, 저장되면 초록 체크가 다시 그려진다. */
  function fill(g, rows, btn) {
    if (!g || !D) return;
    var was = 0, n = 0, b = g.querySelector('.qm-bar > b');
    rows.forEach(function (r) {
      var c = r.el.querySelector('.qm-ck'), L = c && c.classList, now = !!c && L.contains('on'), on = r.ok || (!!r.keep && now);
      var a = TONES.filter(function (k) { return now && L.contains(k); })[0] || '', b = !on ? '' : r.tone || (r.ok ? '' : a);
      if (now) was++; if (on) n++; if (!c || (on === now && a === b)) return;
      TONES.forEach(function (k) { L.toggle(k, b === k); }); L.toggle('on', on); L.toggle('draw', on && !b && !less());
    });
    if (b) b.style.transform = 'scaleX(' + (rows.length ? n / rows.length : 0) + ')';
    if (full(was, n, rows.length) && btn && !btn.disabled) setTimeout(function () { soon(btn, g); }, T.draw);
  }
  /** 단추가 화면에 들어와 멈추면 고리 — 폰에서는 마지막 줄을 적을 때 단추가 저 아래(또는 글자판 밑)에 있다. 그 사이 다시 비면 그만둔다(1분까지만 본다). */
  function soon(btn, g) {
    var till = Date.now() + 6e4, last = null;
    (function see() {
      if (less() || !btn.isConnected || btn.disabled || Date.now() > till || g.querySelector('.qm-ck:not(.on)')) return;
      var r = rect(btn), v = W.visualViewport, on = !windowOn() && r.t >= 0 && r.t + r.h <= (v ? v.offsetTop + v.height : W.innerHeight);
      if (on && (last === null || Math.abs(last - r.t) < 1)) { ring(btn); return; }
      last = r.t; setTimeout(see, 160);
    })();
  }
  /** 단추 둘레에 고리 한 번 — 여기를 누를 차례예요. */
  function ring(x) {
    var e = less() ? null : el(x), r = e && e.getClientRects().length ? rect(e) : null, q;
    if (!r || !onScreen(r, W.innerHeight)) return false;
    q = lay(mk('qm-ring', '', 'left:' + r.l + 'px;top:' + r.t + 'px;width:' + r.w + 'px;height:' + r.h + 'px;border-radius:' + W.getComputedStyle(e).borderRadius));
    run([hold(q, [{ transform: 'scale(1)', opacity: 0 }, { transform: 'scale(1)', opacity: 0.75, offset: 0.12 }, { transform: 'scale(' + (r.w + 20) / r.w + ',' + (r.h + 20) / r.h + ')', opacity: 0 }], T.ring, 0, 'cubic-bezier(.2,.5,.4,1)')], function () { unlay([q]); }, null, e);
    return true;
  }

  /* ══════════════════ 7. 결재 완료 도장 ══════════════════ */
  var STAMP = '<svg viewBox="0 0 72 72"><g fill="none" stroke="currentColor"><circle cx="36" cy="36" r="33" stroke-width="3"/><circle cx="36" cy="36" r="28.5" stroke-width="1"/></g><g fill="currentColor" text-anchor="middle" font-weight="800" font-size="17"><text x="36" y="33">결재</text><text x="36" y="52">완료</text></g></svg>';
  /** 도장 한 번 — 1초 뒤 스스로 걷힌다. x = 요소 | 함수(지금 찍을 요소, 또는 [요소, 그 자리의 o] · 아직 없으면 null — 1.2초까지 장마다 다시 묻는다: 다시 그리기를 기다리는 자리).
   *  o = { wait 찍기 전 숨 고르기 ms, x 가로 자리(0 왼쪽 끝 ~ 1 오른쪽 끝, 없으면 가운데), right 오른쪽 끝에서 안쪽으로 px, down 아래로 px, size 지름(72), done } */
  function stamp(x, o) {
    if (less() || !x) return false;
    var t0 = performance.now(); o = o || {};
    var hit = function () { var r = typeof x === 'function' ? x() : el(x), L = Array.isArray(r) ? r : [r, o]; return L[0] && L[0].getClientRects().length ? L : null; };
    (function find() {
      if (!hit()) { if (typeof x === 'function' && performance.now() - t0 < 1200) requestAnimationFrame(find); return; }
      setTimeout(function () { var L = less() ? null : hit(); if (L) press(L[0], L[1], o.done); }, o.wait || 0);
    })();
    return true;
  }
  function press(e, o, done) {
    var r = rect(e), z = (o.size || 72) / 72, cx = o.right != null ? r.l + r.w - o.right : r.l + r.w * (o.x == null ? 0.5 : o.x), cy = r.t + r.h / 2 + (o.down || 0), top, s, w, at, all = T.press + T.stay + 220, on, off;
    if (cx < 0 || cx > W.innerWidth || cy < 0 || cy > W.innerHeight) return;
    top = D.elementFromPoint(cx, r.t + r.h / 2); if (!top || !(e.contains(top) || top.contains(e))) return;                  // 다른 것에 덮여 안 보이는 자리
    at = 'left:' + cx + 'px;top:' + cy + 'px'; w = lay(mk('qm-wv', '', at)); s = lay(mk('qm-st', STAMP, at));
    on = 'rotate(-9deg) scale(' + z + ')'; off = 'rotate(-17deg) scale(' + z * 1.9 + ')';
    run([hold(s, [{ transform: off, opacity: 0, easing: DROP }, { transform: on, opacity: 1, offset: T.press / all, easing: 'linear' }, { transform: on, opacity: 1, offset: (T.press + T.stay) / all, easing: EASE }, { transform: on, opacity: 0 }], all, 0, 'linear'),
      hold(w, [{ transform: 'scale(' + z * 0.92 + ')', opacity: 0 }, { transform: 'scale(' + z + ')', opacity: 0.5, offset: 0.1 }, { transform: 'scale(' + z * 1.55 + ')', opacity: 0 }], 380, T.press, EASE)], function () { unlay([s, w]); if (done) done(); }, null, e);
  }
  var SEEN_K = 'qm.stamp';
  /** 올린 분이 끝난 문서를 처음 열 때 한 번 — docs 지금 화면에 있는 내 문서들, find(문서) → 도장을 찍을 요소.
   *  이 브라우저가 기억하고(번호와 끝난 때만), 기억할 수 없으면 찍지 않는다(열 때마다 되풀이하지 않게). */
  function stampMine(docs, find, o) {
    if (less()) return false;
    var old, a, L;
    try { old = JSON.parse(W.localStorage.getItem(SEEN_K) || '{}') || {}; } catch (e) { return false; }
    a = stampDue(docs, old, Date.now()); if (!a) return false;
    (docs || []).forEach(function (d) { if (d && d.status === 'approved') old[stampKey(d)] = 1; });
    L = Object.keys(old); L.slice(0, Math.max(0, L.length - 80)).forEach(function (k) { delete old[k]; });
    try { W.localStorage.setItem(SEEN_K, JSON.stringify(old)); } catch (e) { return false; }
    return stamp(function () { return find(a); }, o);
  }

  /* ══════════════════ 8. 메일 보내기 ══════════════════
     창 위에 뜨는 덧그림이라 자리를 차지하지 않는다. mail(창 안) — [보내기]를 누른 바로 그때(서버에는 이미 보내면서) 부르면 PDF · 엑셀이 봉투에 들어가 닫힌다.
     go(띠) 서버가 맡은 뒤, 창을 닫은 바로 뒤 — 그 띠의 그림표로 날아가 앉고 띠가 한 번 밝아진다 · back() 못 보냄 — 봉투가 도로 열리고 걷힌다 · end() 지금 치우기.
     부르는 쪽은 아무것도 기다리지 않는다. 창을 그냥 닫거나 화면을 떠나면 스스로 치운다. */
  var MAIL = '<div class="en"><i class="bk"></i><i class="sh p"><b>PDF</b></i><i class="sh x"><b>엑셀</b></i><i class="ft"><svg viewBox="0 0 104 66"><path d="M1 5v57a3 3 0 0 0 3 3h96a3 3 0 0 0 3-3V5L55 41a5 5 0 0 1-6 0z"/></svg></i><i class="fl"><svg viewBox="0 0 104 42"><path d="M3 1h98L56 38a6 6 0 0 1-8 0z"/></svg></i></div>';
  var VEIL = 0.85, SHEET = [['.p', -58, -9, -6], ['.x', 58, 9, 6]], POST = [];         // 고를 말 · 처음 가로 자리 · 기울기 · 봉투 속 자리 / 떠 있는 봉투들
  function mail(x) {
    var e = less() ? null : el(x), r = e && e.getClientRects().length ? rect(e) : null, at = Promise.resolve(), nop = function () { }, on = true, went = false, y0, y1, cx, cy, veil, box, eye, M;
    if (!r) return { go: nop, back: nop, end: nop };
    y0 = Math.max(r.t, 0); y1 = Math.min(r.t + r.h, W.innerHeight); cx = r.l + r.w / 2; cy = (y0 + y1) / 2;
    veil = lay(mk('qm-vl', '', 'left:' + r.l + 'px;top:' + y0 + 'px;width:' + r.w + 'px;height:' + (y1 - y0) + 'px'));          // 보내는 동안 창 안을 옅게 덮는다 — 지금은 고칠 때가 아니라는 뜻도 된다
    box = lay(mk('qm-ml', MAIL, 'left:' + cx + 'px;top:' + cy + 'px'));
    var q = function (s) { return box.querySelector(s); }, OPEN = 'scale(1,-1)', SHUT = 'scale(1,1)', out = function (s) { return xy(s[1], -30) + ' rotate(' + s[2] + 'deg)'; };
    /** 한 걸음 — 끝 모습(cls)을 먼저 정해 두고 거기까지 움직인다. 앞 걸음이 끝난 다음에 */
    function step(cls, make) {
      at = at.then(function () {
        if (!on || less()) { if (on) box.className = 'qm-ml ' + cls; return; }
        return new Promise(function (ok) { var A = make(); box.className = 'qm-ml ' + cls; run(A, ok); });
      });
      return at;
    }
    function end() { if (!on) return; on = false; eye(); POST = POST.filter(function (m) { return m !== M; }); unlay([veil, box]); }
    M = {
      go: function (to) {
        if (!on) return; went = true; drop(veil);                          // 창은 이미 닫혔다 — 덮개는 바로 걷는다
        step('in sent', function () {
          var t = el(to), k = t && (t.querySelector('svg') || t), z = k && k.getClientRects().length ? rect(k) : null, see = onScreen(z, W.innerHeight), P, n;
          P = see ? arc(z.l + z.w / 2 - cx, z.t + z.h / 2 - cy, pace) : arc(180, -140, pace); n = P.length - 1;
          return [hold(q('.en'), P.map(function (c, j) { var u = j / n; return { transform: xy(c.x, c.y) + ' rotate(' + Math.round(-80 * Math.sin(Math.PI * u)) / 10 + 'deg) scale(' + Math.round(1000 - (see ? 800 : 450) * u) / 1000 + ')', opacity: u < 0.75 ? 1 : (1 - u) * 4 }; }), T.fly, 60, 'linear')];
        }).then(function () { var was = on; end(); if (was) glow(to); });
      },
      back: function () {
        if (!on) return;                                                 // 막혀서 창이 닫히면 거두던 덮개도 그때 바로 걷힌다(went 를 세우지 않는다)
        step('sent', function () {
          return [hold(q('.fl'), [{ transform: SHUT }, { transform: OPEN }], 200, 0)].concat(SHEET.map(function (s) { return hold(q('.sh' + s[0]), [{ transform: xy(s[3], 8) }, { transform: out(s) }], 260, 120); }),
            [[q('.en'), 1], [veil, VEIL]].map(function (g) { return hold(g[0], [{ opacity: g[1] }, { opacity: g[1], offset: 0.7 }, { opacity: 0 }], 480, 0); }));
        }).then(end);
      },
      end: end
    };
    POST.push(M);
    eye = onShut(function () { if (!went) end(); });
    step('in', function () {
      return [hold(veil, [{ opacity: 0 }, { opacity: VEIL }], T.show, 0), hold(q('.en'), [{ opacity: 0 }, { opacity: 1 }], T.show, 0)].concat(SHEET.map(function (s, i) {
        return hold(q('.sh' + s[0]), [{ transform: out(s) }, { transform: xy(s[1] * 0.35, -44) + ' rotate(' + s[2] * 0.4 + 'deg)', offset: 0.45 }, { transform: xy(s[3], 8) }], 480, 120 + i * 100, GLIDE);
      }), [hold(q('.fl'), [{ transform: OPEN }, { transform: SHUT }], 240, 700)]);
    });
    return M;
  }

  /* ── 꾸밈 ── */
  var CSS_ON = false;
  var CSS = [
    '.qm-l{position:fixed;inset:0;z-index:85;overflow:clip;pointer-events:none;contain:strict}',
    '.qm-l>*{position:absolute;opacity:0;will-change:transform,opacity}.qm-l svg,.qm-ck svg,.qm-ml svg{display:block;width:100%;height:100%}',
    '.qm-host{position:relative}',
    // 옮겨 가는 줄 — 지나가는 글이 비치지 않게 제 바탕을 갖는다. 고른 줄이 맨 위(그림자는 따로 — 본체의 「방금 바뀐 줄」 칠이 줄의 그림자 칸을 쓴다)
    '.qm-mv,.qm-hd,.qm-up{position:relative;z-index:1}.qm-mv,.qm-up{background:var(--surface)}.qm-hd{z-index:2}.qm-up{z-index:3}.qm-up::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:0;box-shadow:0 -1px 0 var(--ink-100),0 1px 0 var(--ink-100),0 8px 18px -10px rgba(29,37,43,.3)}',
    '.qm-in{position:relative;z-index:4}.qm-gst.qm-gst{position:absolute;inset:0;z-index:3;margin:0;border:0;background:none;box-shadow:none;overflow:clip;pointer-events:none}.qm-gst>*{background:var(--surface);opacity:0}',
    '[data-qmn]{position:relative;color:transparent!important}[data-qmn]::after{content:attr(data-qmn);position:absolute;top:0;right:0;color:var(--ink-900)}.ct[data-qmn]::after,.ct[data-qmn]::before,.pp[data-qmn]::after{color:var(--ink-600)}.pp[data-qmn]::after{left:0;right:auto}',
    '.qm-glow{position:relative;isolation:isolate}.qm-glow::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--red-100);opacity:0;pointer-events:none;animation:qmglow 1s cubic-bezier(.2,.6,.35,1)}',
    '@keyframes qmglow{0%{opacity:0}16%{opacity:.55}40%{opacity:.55}100%{opacity:0}}',
    '.qm-scan{position:absolute;z-index:4;height:72px;opacity:0;pointer-events:none;background:linear-gradient(180deg,rgba(215,0,81,0) 0,rgba(215,0,81,.09) 88%,rgba(215,0,81,.5) 97%,rgba(215,0,81,0) 100%)}',
    '.qm-band{position:absolute;left:0;right:0;top:0;z-index:4;pointer-events:none;border-left:3px solid var(--cl);background:linear-gradient(90deg,rgba(185,84,47,.03),rgba(185,84,47,.13) 14%,rgba(185,84,47,.13) 86%,rgba(185,84,47,.03))}.qm-band.gm{border-color:var(--gm);background:linear-gradient(90deg,rgba(42,98,201,.03),rgba(42,98,201,.12) 14%,rgba(42,98,201,.12) 86%,rgba(42,98,201,.03))}',
    '.qm-pl{width:36px;height:27px;margin:-13.5px 0 0 -18px}.qm-dot{width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:50%;background:var(--red)}',
    // 적은 줄의 체크 — 칸 모서리에 걸친 작은 딱지(글 위에도 굴림 막대 위에도 얹히지 않게). 자리를 차지하지 않는다
    '.qm-ck{position:absolute;right:-8px;top:-8px;z-index:1;width:18px;height:18px;border:2px solid var(--surface);border-radius:50%;box-sizing:content-box;background:var(--ok);pointer-events:none;opacity:0;transition:opacity .15s}.qm-ck.on{opacity:1}.qm-ck.look{background:var(--warn)}.qm-ck.by{background:var(--ink-600)}.qm-ck .w,.qm-ck.look path{display:none}.qm-ck.look .w{display:inline}.qm-ck svg{fill:none;stroke:var(--surface);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '.qm-ck path{stroke-dasharray:12}.qm-ck.draw path{animation:qmdraw .36s .06s cubic-bezier(.2,.6,.35,1) backwards}@keyframes qmdraw{0%{stroke-dashoffset:12}100%{stroke-dashoffset:0}}',
    '.qm-bar{position:absolute;left:0;right:0;bottom:0;height:3px;overflow:hidden;background:var(--ink-100);pointer-events:none}.qm-bar>b{display:block;height:100%;background:var(--ok);transform-origin:0 50%;transition:transform .4s cubic-bezier(.2,.6,.35,1)}',
    '.qm-ring{border:2px solid var(--red)}',
    '.qm-st{width:72px;height:72px;margin:-36px 0 0 -36px;color:var(--red)}.qm-wv{width:66px;height:66px;margin:-33px 0 0 -33px;border:2px solid var(--red);border-radius:50%}',
    // 메일 — 창 위에 뜨는 봉투와 그 뒤의 옅은 덮개(VEIL 과 같은 값). 바탕 모습 = 열린 봉투와 두 장, .in 봉투에 든 모습, .sent 떠난 뒤
    '.qm-l>.qm-vl{opacity:.85;background:var(--surface)}.qm-l>.qm-ml{opacity:1;width:0;height:0}.qm-ml .en{position:absolute;left:0;top:0;width:104px;height:66px;margin:-20px 0 0 -52px}.qm-ml .en>i{position:absolute;font-style:normal}',
    '.qm-ml .bk{inset:0;border-radius:4px;background:var(--red-100)}.qm-ml .ft{inset:0}.qm-ml .ft svg{fill:var(--surface);stroke:var(--red);stroke-width:1.6;stroke-linejoin:round}',
    '.qm-ml .fl{left:0;top:0;width:104px;height:42px;transform-origin:50% 0;transform:scale(1,-1)}.qm-ml .fl svg{fill:var(--red-50);stroke:var(--red);stroke-width:1.6;stroke-linejoin:round}.qm-ml.in .fl{transform:none}',
    '.qm-ml .sh{left:29px;top:2px;width:46px;height:56px;display:grid;place-items:center;border:1px solid var(--ink-300);border-radius:4px;background:var(--surface);box-shadow:0 4px 10px -6px rgba(29,37,43,.4)}.qm-ml .sh b{padding:1px 6px;border-radius:4px;font-size:12px;line-height:1.5;font-weight:700;color:var(--surface);background:var(--red)}.qm-ml .sh.x b{background:var(--ok)}',
    '.qm-ml .sh.p{transform:translate(-58px,-30px) rotate(-9deg)}.qm-ml .sh.x{transform:translate(58px,-30px) rotate(9deg)}.qm-ml.in .sh.p{transform:translate(-6px,8px)}.qm-ml.in .sh.x{transform:translate(6px,8px)}.qm-ml.sent .en{opacity:0}',
    '@media (prefers-reduced-motion:reduce){.qm-glow::before,.qm-ck.draw path{animation:none}.qm-bar>b,.qm-ck{transition:none}}',
    '@media print{.qm-l,.qm-gst,.qm-band,.qm-scan{display:none!important}}'
  ].join('\n');
  function css() { if (CSS_ON || !D) return; CSS_ON = true; var s = D.createElement('style'); s.id = 'qmCss'; s.textContent = CSS; D.head.appendChild(s); }

  return {
    T: T, less: less, busy: busy, clear: clear, take: take, flow: flow, sorted: sorted, look: look, chips: chips, glow: glow, from: from, plane: plane,
    ckHtml: ckHtml, barHtml: barHtml, fill: fill, ring: ring, stamp: stamp, stampMine: stampMine, closedNow: closedNow, mail: mail,
    calc: { gapOf: gapOf, moves: moves, sweep: sweep, along: along, gone: gone, tally: tally, arc: arc, full: full, stampKey: stampKey, stampDue: stampDue }
  };
});
