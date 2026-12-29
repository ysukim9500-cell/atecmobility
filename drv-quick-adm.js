/* ═══════════════════════════════════════════════════════════════════════════
   drv-quick-adm.js — 퀵 사용내역: 담당자 화면 둘 (2026-12-29, 설계 docs/quick/SPEC.md · WEB.md 「사」)
     ka_items  퀵 관리(담당자 — 명세서 올리기 · 사람 정하기 · 작성 요청 · 진행) · 퀵 현황(그 밖의 관리자 — 보기만)
     ka_final  결재 완료 문서
   · 자료 · 저장 · 글은 바탕(drv-quick.js)의 C.quick 에서만 — 서버는 바탕의 rpc · act 로 부른다.
   · 고르기 · 찾기 · 거르기 · 펼치기는 다시 그리지 않는다(sync) — 누를 때마다 표가 움직이지 않게. 다시 그려도 이 값들은 남는다.
   · 고치는 단추는 담당자(C.quick.mine().manager)에게만 — 아직 모르면 없다. 결재 중 · 결재 완료 줄은 어떤 길로도 고르지 못한다(서버도 막는다).
   · 작성 요청은 진짜 알림이 나간다 — 미리 보기(dry) 답을 받은 뒤에만 보낼 수 있고, 한 번 누르면 끝날 때까지 막는다.
   줄 끝은 LF.
   ═══════════════════════════════════════════════════════════════════════════ */
(window.DrvExtQ = window.DrvExtQ || []).push(function (C) {
  'use strict';
  var K = C.quick;
  if (!K) { console.error('퀵 사용내역: drv-quick.js를 읽지 못해 담당자 화면을 붙이지 않아요'); return {}; }
  var R = K.rules, $ = C.$, esc = C.esc, ic = C.ic, n0 = C.n0, won = C.won;

  /* ══════════════════ 작은 손잡이 ══════════════════ */
  function cyc() { return C.state().CYCKEY; }
  function onView(v) { return C.state().VIEW === v; }
  function mgr() { return (K.mine() || {}).manager === true; }
  function org() { return C.state().ORG || []; }
  function same(a, b) { return a != null && b != null && String(a) === String(b); }
  function sum(L) { return L.reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0); }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function idOf(it) { return Number(it.id); }
  function ms(t) { var v = typeof t === 'number' ? t : Date.parse(t || ''); return isFinite(v) ? v : NaN; }
  function kday(t) { var v = ms(t); return isFinite(v) ? new Date(v + 9 * 3600000).toISOString().slice(0, 10) : ''; }      // 한국 날짜 2026-12-29
  function today() { return kday(Date.now()); }
  function md(t) { var d = kday(t); return d ? Number(d.slice(5, 7)) + '.' + d.slice(8, 10) : ''; }                          // 12.21
  /** 명세서에 적힌 때(2026-11-29T10:48:00) → 「2026.11.29 (일) 10:48」 · 서버 시각은 한국 때로 바꿔 같은 모양으로 */
  function full(s) { s = String(s || ''); return s ? s.slice(0, 4) + '.' + R.day(s) + ' ' + R.time(s) : ''; }
  function stamp(t) { var v = ms(t); return isFinite(v) ? full(new Date(v + 9 * 3600000).toISOString().slice(0, 19)) : ''; }
  /** 2026-12-27 → 「12월 27일 (일)」 */
  function dueText(d) { var t = /^\d{4}-\d\d-\d\d$/.test(String(d || '')) ? new Date(d + 'T00:00:00Z') : null; return t && !isNaN(t) ? Number(d.slice(5, 7)) + '월 ' + Number(d.slice(8, 10)) + '일 (' + '일월화수목금토'.charAt(t.getUTCDay()) + ')' : ''; }
  function tight(s) { return R.norm(s).toLowerCase().replace(/\s+/g, ''); }
  function dash(v) { v = R.norm(v || ''); return v === '-' ? '' : v; }                                                        // 명세서의 빈칸은 「-」
  function nim(name) { return name ? name + '님' : '담당자'; }
  var NB = String.fromCharCode(160);      // 줄이 바뀌지 않는 빈칸
  /** 구간 — 목록에서는 회사 이름만(그쪽 담당 이름까지 적으면 정작 도착지가 잘린다). 이름 · 주소는 풍선 글과 자세히 창에. 두 곳의 회사가 같으면 이름까지 적어 가른다.
   *  화살표는 도착지에 붙여 둔다 — 두 줄이 될 때 줄 끝에 홀로 남지 않게. */
  function way(x) {
    var one = function (p, none) { var c = R.norm((p && p.company) || ''), z = R.place(p); return (c !== '-' && c) || z.who || z.addr || none; }, a = one(x.from, '출발지 없음'), b = one(x.to, '도착지 없음');
    return (tight(a) === tight(b) ? K.route(x) : a + ' → ' + b).replace(' → ', ' →' + NB);
  }
  function kind(t, cls) { return '<i class="kind' + (cls ? ' ' + cls : '') + '">' + esc(t) + '</i>'; }
  function chip(s) { return '<span class="st' + (s.cls ? ' ' + s.cls : '') + '">' + esc(s.t) + '</span>'; }
  /** 문장마다 통째로 줄이 바뀌게 — 줄 끝에서 「되돌릴 / 수 없어요」처럼 문장 가운데가 꺾이지 않게. L = 문장들(이미 HTML) 또는 글 하나(마침표에서 나눈다).
   *  「이 명세서」 「그 가운데」 「한 번」 「할 수 있어요」는 붙여 둔다 — 줄 끝에 「이」만 홀로 남지 않게 */
  function ln(L) { return (typeof L === 'string' ? esc(L).replace(/\. (?=\S)/g, '.\n').replace(/(^|\s)([이그새두한]) (?=\S)/g, '$1$2&nbsp;').replace(/ 수 (?=있|없)/g, '&nbsp;수&nbsp;').split('\n') : L).filter(Boolean).map(function (s) { return '<span class="kqa-ln">' + s + '</span>'; }).join(' '); }
  function note(cls, icon, html, id) { return '<div class="kqa-no' + (cls ? ' ' + cls : '') + '"' + (id ? ' id="' + id + '"' : '') + '>' + ic(icon, 16) + '<span>' + html + '</span></div>'; }
  /** 다시 그리기 — 보던 자리와 초점을 지킨다. 바뀐 줄은 한 번 연하게. */
  function repaint(ids) {
    if (!onView('ka_items') && !onView('ka_final')) return;
    (C.repaintKeep || C.render)();
    if (ids && ids.length && ids.length <= 60 && C.markJust) C.markJust(ids.map(function (id) { return '.kqa-r[data-id="' + id + '"]'; }));
  }
  var STALE = null;         // 고친 뒤 새 목록을 못 받았을 때 화면에 남은 옛 줄(바탕이 들고 있는 바로 그 배열) — 그것을 보이는 동안 위에 알린다
  /** 고친 뒤 새로 받아 다시 그린다. n = 그린 뒤 누름을 버리는 동안 — 한 번 더 누른 것이 그 자리에 올라온 다음 묶음의 단추로 떨어지지 않게(열린 창의 단추는 막지 않는다). */
  function refresh(ids, n) {
    var c = cyc();
    return Promise.all([K.reload(c), mgr() ? loadLog(true) : null]).then(function (o) {
      STALE = o[0] && o[0][1] === null ? K.itemsOf(c) : null;
      repaint(ids);
      if (!$('panel').classList.contains('open')) hush(n || 350);
      if (STALE && c === cyc() && onView('ka_items')) C.toast('새 목록을 받지 못했어요. 위에서 다시 불러와 주세요.', true);
    });
  }
  // 보내는 중 · 읽은 명세서를 아직 안 올림 — 새 판으로 저절로 새로 고치지 않게
  var SENDING = 0;
  function sending(p) { var off = function () { SENDING--; }; SENDING++; p.then(off, off); return p; }
  if (C.holdReload) C.holdReload(function () { return SENDING > 0 || !!(UP && UP.book && live(UP.w)); });
  /** 앞서 누른 일이 아직 안 끝났으면 그렇게 말한다(창을 닫고 다른 일을 누른 때) — 참이면 하지 않는다. */
  function busy() { if (SENDING) C.toast('앞서 누른 일을 하고 있어요. 잠시 후 다시 해 주세요.', true); return SENDING > 0; }
  /** 창 아랫줄 — 다른 창들처럼 단추는 오른쪽 끝에. l = 왼쪽에 둘 단추(지우기) */
  function foot(b, l) { return (l || '') + '<span style="flex:1"></span>' + b; }
  /** 창을 열고 닫은 바로 뒤의 누름은 버린다 — 두 번 누른 둘째 누름이 그 자리에 새로 드러난 단추(목록의 [이분으로 정하기] · 창 밖)로 떨어지지 않게. */
  var HUSH = 0;
  function hush(n) { HUSH = Date.now() + n; }
  document.addEventListener('click', function (e) { if (e.detail && Date.now() < HUSH) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  // 연 창마다 표(WIN)를 하나씩 — 일이 늦게 끝났을 때 그 사이 닫힌 창을 다시 채우거나, 새로 연 다른 창을 닫지 않게(live)
  var WIN = null;
  function show(t, s, b, f) { C.openPanel(t, s, b, f); hush(300); return (WIN = {}); }
  function live(w) { return !!w && w === WIN && $('panel').classList.contains('open') && !!$('pBody').querySelector('.kqa-w'); }
  function shut(w) { if (live(w)) { C.closePanel(); hush(350); } }
  /** 창 아랫줄을 막는다 · 푼다(보내는 동안 두 번 누르지 못하게). */
  function lock(on) {
    all('#pFoot button').forEach(function (b) {
      if (on) { b.dataset.was = b.disabled ? '1' : ''; b.disabled = true; } else if (b.dataset.was != null) { b.disabled = b.dataset.was === '1'; delete b.dataset.was; }
    });
  }
  /** 고치지 못함 → 까닭. 그 사이 바뀐 것(지워짐 · 결재 중 · 조직도에서 빠짐)이면 창을 닫고 새로 받는다. w = 그 일을 한 창(목록에서 바로 한 일이면 없음) */
  function fail(e, w) {
    C.toast(C.endDot(K.say(e)), true);
    if (/^QUICK_(GONE|LOCKED|NO_PERSON|NOT_MINE)$/.test(String((e && e.message) || ''))) { shut(w); refresh(); } else if (live(w)) lock(false);
  }

  /* ══════════════════ 셈 ══════════════════ */
  // 줄 상태(바탕 stateOf) → 다섯 걸음. 반려 · 회수는 다시 상신해야 하니 「작성 중」
  var STAGE = { none: 'none', back: 'back', set: 'set', ask: 'wait', fill: 'wait', rej: 'wait', wd: 'wait', ing: 'ing', done: 'done' };
  var SEQ = { back: 0, none: 1, set: 2, wait: 3, ing: 4, done: 5 };
  var FIL = [['all', '전체'], ['need', '사람 정하기 전'], ['set', '요청 전'], ['ask', '작성 중'], ['ing', '결재 중'], ['done', '결재 완료']];
  function stage(it) { return STAGE[K.stateOf(it).k]; }
  function inFil(f, st) { return f === 'all' || (f === 'need' ? st === 'none' || st === 'back' : f === 'ask' ? st === 'wait' : st === f); }
  function orgSort(id) { var o = K.orgRow(id), n = o && o.sort != null && o.sort !== '' ? Number(o.sort) : NaN; return isFinite(n) ? n : 1e9; }
  /** 이 이름으로 조직도에서 찾은 분들 { sure, list } — 돌려보낸 본인(not = 아이디)은 다시 권하지 않는다. 이름이 없으면 빈 것. */
  function suggest(member, not) {
    if (!tight(member || '') || member === '부른 분 없음') return { sure: null, list: [] };
    var L = R.suggest(member, org()).list.filter(function (o) { return !(not && o.username === not); });
    return { sure: L.length === 1 && !not ? L[0] : null, list: L };
  }
  /** 줄들에 적힌 부서 [{ t 이름(안 적혔으면 빈 글), n 건수 }] — 적힌 차례 */
  function depts(rows) {
    var by = {}, out = [];
    rows.forEach(function (it) { var t = dash(it.dept), k = tight(t); if (!by[k]) out.push(by[k] = { t: t, n: 0 }); by[k].n++; });
    return out;
  }
  function named(D) { return D.filter(function (d) { return d.t; }); }
  /** 줄들 → 묶음. 안 정한 줄은 부른 분마다(돌려받은 줄은 따로 — 돌려보낸 분 · 말마다), 정한 줄은 담당자마다.
   *  { k 열쇠, st 걸음(가장 이른 것), name, path, rows, sug(안 정한 묶음), who(담당자), by · note(돌려받음), mix(이름은 같은데 부서가 여럿 — 다른 분일 수 있다) · tip(그 부서들) }.
   *  차례 = 돌려받음 · 안 정함 · 요청 전 · 작성 중 · 결재 중 · 완료 */
  function groupsOf(rows) {
    var free = [], by = {}, out = [];
    rows.forEach(function (it) {
      var k = K.stateOf(it).k, back = k === 'back', key;
      if (k === 'none') { free.push(it); return; }
      key = back ? 'b:' + [tight(it.member || ''), it.returned_by || '', it.return_note || ''].join('|') : 'p:' + it.org_id;
      var g = by[key];
      if (!g) {
        g = by[key] = { k: key, st: STAGE[k], rows: [], i: out.length };
        if (back) { g.name = dash(it.member) || '부른 분 없음'; g.path = dash(it.dept); g.by = it.returned_by || ''; g.at = it.returned_at; g.note = it.return_note || ''; g.sug = suggest(it.member, g.by); }
        else { g.who = K.whoOf(it); g.name = g.who.name; g.path = g.who.path; }
        out.push(g);
      }
      g.rows.push(it);
      if (SEQ[STAGE[k]] < SEQ[g.st]) g.st = STAGE[k];
    });
    R.groups(free).forEach(function (x) { out.push({ k: 'n:' + x.key, st: 'none', name: x.member, path: x.dept, rows: x.rows, sug: suggest(x.key ? x.member : ''), blank: !x.key, i: out.length }); });
    out.forEach(function (g) {
      var D = g.who ? [] : named(depts(g.rows));
      if (D.length > 1) { g.mix = true; g.path = '부서가 ' + n0(D.length) + '곳이에요'; g.tip = D.map(function (d) { return d.t; }).join(', '); }
    });
    var ease = function (g) { return g.st !== 'none' ? 0 : g.sug.sure ? 0 : g.sug.list.length ? 1 : g.blank ? 3 : 2; };      // 쉬운 것(한 번에 정할 수 있는 것)부터
    return out.sort(function (a, b) {
      return SEQ[a.st] - SEQ[b.st] || ease(a) - ease(b) || (a.who && b.who ? orgSort(a.who.id) - orgSort(b.who.id) || String(a.name).localeCompare(String(b.name), 'ko') : 0) || a.i - b.i;
    });
  }
  /** 걸음마다 줄 수 — { all, need, set, ask, ing, done } */
  function counts(rows) { var n = {}; FIL.forEach(function (f) { n[f[0]] = rows.filter(function (it) { return inFil(f[0], stage(it)); }).length; }); return n; }
  function rowsAt(g, st) { return g.rows.filter(function (it) { return stage(it) === st; }); }
  function people(G, st) { return G.filter(function (g) { return g.who && rowsAt(g, st).length; }); }
  /* 오늘 알린 분 — 다시 알리기는 한 분에게 하루 한 번(어느 달 것이든). 서버의 작성 요청 기록(quick_request_log, 담당자만 읽는다)으로 안다:
     서버가 「오늘 이미」로 치는 것과 같게 간 것(sent · push_only)과 보내기 시작한 지 10분이 안 된 것(pending)만 센다. 줄의 요청한 때만 보면 못 간 분(실패 · 길이 없음)까지
     알린 것으로 보여 다시 알릴 길이 없어진다. 기록을 못 받으면 단추를 그대로 둔다 — 같은 날 두 번은 서버가 막는다. */
  var TOLD = {};            // 이 화면에서 보낸 답 · 미리 보기 답으로 안 것 { 조직도 번호: 날짜 }
  var LOG = { day: '', at: 0, seq: 0, by: null, ask: null };      // 오늘 기록 — by { 조직도 번호: 언제까지 센다 } · 아직 모르면 null · at 받은 때
  function told(g) {
    var t = today(), id = g.who && g.who.id;
    if (!mgr() || id == null) return false;
    if (TOLD[id] === t) return true;
    if (LOG.day === t && LOG.by) return Date.now() < (LOG.by[id] || 0);
    return LOG.day === t && g.rows.some(function (it) { return it.requested_at && kday(it.requested_at) === t; });      // 처음 받는 동안만 줄의 요청한 때로 미루어 본다
  }
  /** 오늘 기록 받기 — now = 지금 다시(보낸 뒤), 아니면 1분 안에 받은 것은 그대로. 답은 늘 옴(못 받아도). */
  function loadLog(now) {
    var t = today(), n;
    if (LOG.day !== t) LOG = { day: t, at: 0, seq: LOG.seq, by: null, ask: null };
    if (!now && (LOG.ask || Date.now() - LOG.at < 60000)) return LOG.ask || Promise.resolve();
    n = ++LOG.seq;
    return (LOG.ask = C.fetchAll('/rest/v1/quick_request_log?select=org_id,result,created_at&day=eq.' + t + '&kind=in.(request,again)&result=in.(pending,sent,push_only)&order=id.asc').then(function (L) {
      var by = {};
      (L || []).forEach(function (x) { var v = x.result === 'pending' ? ms(x.created_at) + 600000 : NaN; by[x.org_id] = Math.max(by[x.org_id] || 0, isFinite(v) ? v : Infinity); });
      return by;
    }, function () { return null; }).then(function (by) {
      if (LOG.seq !== n) return;
      LOG.by = by || LOG.by || {}; LOG.at = Date.now(); LOG.ask = null;
    }));
  }
  function toldSig() { return GR.map(function (g) { return told(g) ? 1 : 0; }).join(''); }
  /** 알릴 길 — 조직도로 미루어 본 것(보낼 때는 서버가 다시 정한다): 회사 메일 → 팀즈 · 계정만 → 앱 · 둘 다 없음 → 직접 */
  function wayOf(id) { var o = K.orgRow(id) || {}; return o.email || !('email' in o) ? 'teams' : o.username ? 'app' : 'none'; }
  /** 다음 할 일 하나 — { k, t 글, b 단추 글(없으면 단추 없음) }. ed = 담당자 */
  function nextOf(G, ed, due) {
    var at = function (st) { return G.filter(function (g) { return g.st === st; }); }, cnt = function (L) { return L.reduce(function (s, g) { return s + g.rows.length; }, 0); };
    var back = at('back'), none = at('none'), sure = none.filter(function (g) { return g.sug.sure; }), set = people(G, 'set'), wait = people(G, 'wait');
    if (ed && back.length) return { k: 'back', t: '돌려받은 퀵이 ' + n0(cnt(back)) + '건 있어요. 맞는 분을 다시 정해 주세요.', b: '사람 정하기' };
    if (ed && sure.length) return { k: 'sure', t: '이름이 조직도와 맞는 퀵 ' + n0(cnt(sure)) + '건은 한 번에 정할 수 있어요.', b: '한 번에 정하기' };
    if (ed && none.length) return { k: 'none', t: '사람을 정하지 않은 퀵이 ' + n0(cnt(none)) + '건 있어요. 줄을 고른 뒤 ‘사람 정하기’를 눌러 주세요.', b: '그 줄만 보기' };
    if (set.length) return ed ? { k: 'set', t: '작성 요청을 보낼 분이 ' + n0(set.length) + '명 있어요.', b: '작성 요청 보내기' } : { k: 'set', t: '퀵 담당자가 아직 작성 요청을 보내지 않은 분이 ' + n0(set.length) + '명 있어요.', b: '' };
    if (wait.length) {
      var can = ed && wait.some(function (g) { return !told(g) && wayOf(g.who.id) !== 'none'; }), late = due && due < today();
      return { k: 'wait', b: can ? '다시 알리기' : '', t: n0(wait.length) + '명이 아직 상신하지 않았어요.' + (due ? ' 마감은 ' + dueText(due) + (late ? '이었어요.' : '이에요.') : '') + (!ed || can ? '' : wait.some(told) ? ' 오늘 알려서 내일부터 다시 알릴 수 있어요.' : ' 알릴 길이 없어 직접 알려 주셔야 해요.') };
    }
    if (at('ing').length) return { k: 'ing', t: '모두 상신했어요. 결재가 끝나기를 기다리고 있어요.', b: '' };
    return at('done').length ? { k: 'done', t: '모두 결재가 끝났어요.', b: '결재 완료 문서 보기' } : null;
  }

  /* ══════════════════ 퀵 관리 · 퀵 현황(ka_items) ══════════════════ */
  var F = 'all', Q = '', SEL = {}, OPEN = {}, AT = '', LIST = [], GR = [], EL = null, HOLD = '', SIG = '';      // 거르기 · 찾는 말 · 고른 줄 · 펼친 묶음 · 이 값들의 달 · 지금 줄 · 지금 묶음 · 화면 조각 · 비워 둔 높이(steady) · 그릴 때 알린 분(toldSig)
  var ASKED_MINE = false;
  /** 달이 바뀌면 비운다. 지워졌거나 그 사이 결재에 올라간 줄은 고른 것에서 뺀다. */
  function tidy() {
    if (AT !== cyc()) { AT = cyc(); F = 'all'; Q = ''; SEL = {}; }
    if (F === 'all' && !Q) HOLD = '';
    var ok = {}; LIST.forEach(function (it) { if (!K.locked(it)) ok[it.id] = 1; });
    Object.keys(SEL).forEach(function (id) { if (!ok[id]) delete SEL[id]; });
    if (!mgr()) SEL = {};
  }
  /** 계정이 없는 분도 사람 자리로 견주게 — 본체의 문서 모양(제출자가 든 문서)으로 감싼다. */
  function asFiler(w) { return { username: w.username || '', snapshot: { filer: { org_id: Number(w.id), name: w.name, division: w.div, team: w.team, unit: w.unit, position: w.rank, username: w.username || null, car: '' } } }; }
  /** 이 화면에 보일 줄 — 담당자는 모두, 그 밖의 관리자는 자기 범위 사람 것만(결재자로 받은 남의 팀 줄은 빼고). */
  function seen(rows) {
    if (mgr() || !C.scopeDoc) return rows;
    return rows.filter(function (it) { var w = K.whoOf(it); return !!w && C.scopeDoc(w.gone ? { username: '' } : asFiler(w)); });
  }
  function words() { return Q.split(/\s+/).map(tight).filter(Boolean); }
  function hayOf(it) {
    var w = K.whoOf(it) || {};
    return tight([it.member, it.dept, w.name, w.path, w.div, K.routeFull(K.asItem(it)), it.order_no, K.textOf(it), R.day(it.used_at)].join(' '));
  }
  function hit(hay, fw) { return fw.every(function (w) { return hay.indexOf(w) >= 0; }); }
  function wide() { return window.innerWidth >= 1200; }
  /** 처음 펼침 — 손볼 것(안 정함 · 돌려받음)은 늘, 요청 전 · 작성 중은 넓은 화면만, 결재에 올라간 것은 접어 둔다. */
  function isOpen(g) { var v = OPEN[cyc() + '|' + g.k]; return v != null ? v : g.st === 'back' || g.st === 'none' || (wide() && (g.st === 'set' || g.st === 'wait')); }

  function viewItems() {
    var title = mgr() ? '퀵 관리' : '퀵 현황';
    if (C.isMulti()) return C.singleOnly(title, '퀵');
    if (mgr()) loadLog().then(function () { if (onView('ka_items') && $('kqaT') && toldSig() !== SIG) repaint(); });      // 그 달 줄과 나란히 받는다 — 알고 나서 달라진 것이 있을 때만 다시 그린다
    var w = K.waitView(title); if (w) return w;
    css();
    if (K.mine() === null && !K.off() && !ASKED_MINE) { ASKED_MINE = true; K.loadMine().then(function () { repaint(); }); }
    LIST = seen(K.itemsOf(cyc()) || []); tidy(); GR = groupsOf(LIST); EL = null; SIG = toldSig();
    var c = cyc(), ed = mgr(), T = R.totals(LIST), n = counts(LIST), P = K.period(c), nx = nextOf(GR, ed, P.due);
    Promise.resolve().then(settle);
    var acts = (LIST.length ? '<button type="button" class="btn" data-kqax>' + ic('dl', 15) + '한 달 엑셀</button>' : '') + (ed && LIST.length ? '<button type="button" class="btn pri" data-kqaup>' + ic('upload', 15) + '거래명세서 올리기</button>' : '');
    var line = [esc(R.label(c)), '<b>' + esc(K.spanOf(P, c)) + '</b>'].concat(LIST.length ? [n0(T.n) + '건', esc(won(T.supply)) + ' (세액 포함 ' + esc(won(T.claim)) + ')'] : []);
    var h = '<div class="kqa"><div class="phead ohead"><div><h1>' + title + '</h1><p>' + C.dnJoin(line) + '</p></div>' + (acts ? '<div class="ohacts">' + acts + '</div>' : '') + '</div>' + (acts ? '<div class="ohacts ohm">' + acts + '</div>' : '');
    if (K.mine() === null && !K.off()) h += '<div class="hpnote kqa-next">' + ic('alert', 16) + '<span>퀵 담당자인지 확인하지 못해 보기만 할 수 있어요.</span><button type="button" class="btn sm" data-kqamine>다시 확인</button></div>';
    var old = !!STALE && STALE === K.itemsOf(c);      // 옛 목록이면 「다음 할 일」도 옛것이라 그 자리에 이것을
    if (old) h += '<div class="hpnote kqa-next warn" id="kqaOld">' + ic('alert', 16) + '<span>' + ln('새 목록을 받지 못했어요. 아래는 바뀌기 전 목록이에요.') + '</span><button type="button" class="btn sm pri" data-kqare>다시 불러오기</button></div>';
    if (!LIST.length) return h + (ed ? firstUp() : C.blank('이 기간에 우리 팀이 쓴 퀵이 없어요.', '퀵 담당자가 명세서를 올리고 쓴 사람을 정하면 여기에 보여요.', 'truck')) + '</div>';
    if (nx && !old) h += '<div class="hpnote kqa-next' + (nx.k === 'done' ? ' ok' : nx.k === 'back' ? ' warn' : '') + '" id="kqaNext" data-k="' + nx.k + '">' + ic({ back: 'alert', wait: 'bell', ing: 'stamp', done: 'check', sure: 'users', none: 'users', set: 'users' }[nx.k], 16) +
      '<span>' + ln(nx.t) + '</span>' + (nx.b ? '<button type="button" class="btn sm' + (nx.k === 'done' ? '' : ' pri') + '" data-kqanb="' + nx.k + '">' + nx.b + '</button>' : '') + '</div>';
    h += '<div class="kqa-bar"><div class="seg" role="group" aria-label="단계로 거르기">' + FIL.map(function (f) {
      return '<button type="button" data-kqaf="' + f[0] + '" class="' + (F === f[0] ? 'on' : '') + '" aria-pressed="' + (F === f[0]) + '">' + f[1] + ' <span class="c">' + n0(n[f[0]]) + '</span></button>';
    }).join('') + '</div>' + (ed && n.set && !(nx && nx.k === 'set') ? '<button type="button" class="btn" data-kqareq>작성 요청 보내기</button>' : '') +
      '<label class="field kqa-q">' + ic('search', 15) + '<input id="kqaQ" type="search" autocomplete="off" enterkeyhint="search" placeholder="부른 분, 담당자, 구간 찾기" aria-label="부른 분, 담당자, 구간으로 찾기" value="' + esc(Q) + '"></label></div>';
    h += '<div id="kqaWrap"' + (HOLD ? ' style="min-height:' + HOLD + '"' : '') + '><div class="panel kqa-t' + (ed ? '' : ' ro') + '" id="kqaT">' + headHtml(ed) + GR.map(function (g, i) { return groupHtml(g, i, ed); }).join('') + '</div>' +
      '<div class="panel" id="kqaNone" hidden><div class="blank" style="padding:36px 20px"><div class="t">찾는 퀵이 없어요.</div><div class="d">찾는 말이나 단계를 바꿔 보세요.</div><button type="button" class="btn" style="margin-top:14px" data-kqareset>조건 지우기</button></div></div></div>';
    return h + (ed ? barHtml() : '') + '</div>';
  }
  function headHtml(ed) {
    return '<div class="kqa-h">' + (ed ? '<label class="kqa-c" title="고를 수 있는 줄 모두 고르기"><input type="checkbox" id="kqaAll" aria-label="고를 수 있는 줄 모두 고르기"><span class="n">모두 고르기</span></label>' : '') +
      '<button type="button" class="kqa-ta" id="kqaTa" aria-pressed="false">' + ic('down', 16) + '<span class="w">일시</span><span class="n" data-lb>모두 펼치기</span></button>' +
      '<span class="w">구간</span><span class="w">부른 분</span><span class="w kqa-ra">합계</span><span class="w p">사용내역</span><span class="w">상태</span></div>';
  }
  function lockWhy(it) { return stage(it) === 'done' ? '결재가 끝난 내역이라 바꿀 수 없어요' : '결재 중인 내역이라 바꿀 수 없어요'; }
  /** mix = 부서가 섞인 묶음 — 이름은 묶음 머리에 있으니 부른 분 칸에 부서를 적어 줄마다 가른다 */
  function rowHtml(it, ed, mix) {
    var s = K.stateOf(it), lk = K.locked(it), tx = K.textOf(it), no = R.blank({ purpose: tx }), rt = K.route(K.asItem(it)), when = R.day(it.used_at) + ' ' + R.time(it.used_at);
    var nm = dash(it.member) || '이름 없음', dp = mix ? dash(it.dept) || '부서 없음' : '';
    return '<div class="kqa-r" data-id="' + esc(it.id) + '">' +
      (ed ? '<label class="kqa-c"' + (lk ? ' title="' + esc(lockWhy(it)) + '"' : '') + '><input type="checkbox" data-kqas="' + esc(it.id) + '"' + (lk ? ' disabled' : '') + ' aria-label="' + esc(when + ' ' + rt + ' 고르기') + '"></label>' : '') +
      '<button type="button" class="kqa-o" data-kqao="' + esc(it.id) + '" title="' + esc(K.routeFull(K.asItem(it)) + (dp ? '\n부른 분: ' + nm + ', ' + dp : '') + (no ? '' : '\n사용내역: ' + tx)) + '" aria-label="' + esc([when, rt, dp, won(it.amount), s.t].filter(Boolean).join(', ') + ' 자세히 보기') + '"></button>' +
      '<span class="d">' + esc(R.day(it.used_at)) + ' <i>' + esc(R.time(it.used_at)) + '</i></span><span class="r">' + esc(way(K.asItem(it))) + '</span><span class="m">' + esc(dp || nm) + '</span>' +
      '<span class="a kqa-a">' + esc(won(it.amount)) + '</span><span class="p' + (no ? ' no' : '') + '">' + esc(no ? '사용내역 없음' : tx) + '</span><span class="s">' + chip(s) + '</span></div>';
  }
  /** 묶음 머리 오른쪽 — 어디까지 왔는지 + 그 묶음에서 할 일 하나 */
  function progress(g, ed) {
    var t = '', tip = '', b = '', i = GR.indexOf(g), btn = function (a, s) { return '<button type="button" class="btn sm" ' + a + '="' + i + '">' + s + '</button>'; };
    if (g.st === 'none' || g.st === 'back') {
      var o = g.sug.sure, L = g.sug.list;
      if (o) { t = '조직도 <b>' + esc(o.name) + '</b> ' + esc(o.unit || o.team || o.division || ''); tip = [o.name, o.division, o.team, o.unit].filter(Boolean).join(' '); b = btn('data-kqasure', '이분으로 정하기'); }
      else { t = L.length > 1 ? '같은 이름이 ' + n0(L.length) + '명이에요' : L.length ? '' : g.blank ? '부른 분이 적혀 있지 않아요' : g.st === 'back' ? '' : '조직도에 없는 이름이에요'; b = btn('data-kqapick', L.length > 1 ? '고르기' : '사람 정하기'); }
    } else if (g.st === 'set') {
      var ns = rowsAt(g, 'set').length;
      t = '요청 전' + (ns < g.rows.length ? ' ' + n0(ns) + '건' : ''); b = btn('data-kqaask', '작성 요청');
    } else if (g.st === 'wait') {
      var W = rowsAt(g, 'wait'), f = W.filter(function (it) { return !R.blank({ purpose: K.textOf(it) }); }).length, ks = W.map(function (it) { return K.stateOf(it).k; });
      var ask = W.map(function (it) { return it.requested_at || ''; }).sort().pop(), now = told(g);
      t = C.dnJoin([ks.indexOf('rej') >= 0 ? '반려' : ks.indexOf('wd') >= 0 ? '회수' : '', '적음 ' + n0(f) + '/' + n0(W.length), now ? '오늘 알림' : ask ? md(ask) + ' 요청' : '']);
      if (!now && wayOf(g.who.id) !== 'none') b = btn('data-kqaagain', '다시 알리기');      // 알릴 길이 없는 분은 눌러도 보낼 수 없다(위 「다음 할 일」도 이분은 뺀다)
    } else {
      var d = K.docById(g.rows[0].approval_id), at = d ? (g.st === 'done' ? d.closed_at || d.submitted_at : d.submitted_at) : '';
      t = C.dnJoin([g.st === 'done' ? '결재 완료' : '결재 중', at ? md(at) + (g.st === 'done' ? '' : ' 상신') : '']);
    }
    // 휴대폰은 이름 줄이 좁아 소속을 여기(둘째 줄)에 — 담당자는 센터 · 파트만(팀까지 적으면 잘린다)
    return '<div class="kqa-gp"><span class="tx"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><span class="pp">' + esc((g.who && (g.who.unit || g.who.team || g.who.div)) || g.path || '') + '</span><span class="pr">' + t + '</span></span>' + (ed ? b : '') + '</div>';
  }
  /** 그 묶음에서 지금 보이는 줄 — 거르기 · 찾기로 일부만 보이면 묶음의 [이분으로 정하기] · [고르기]도 이 줄들만. (작성 요청은 서버가 그분의 그 달 줄 모두에 보낸다 — 창이 그 수를 말한다) */
  function inView(g) { var fw = words(); return g.rows.filter(function (it) { return inFil(F, stage(it)) && hit(hayOf(it), fw); }); }
  function groupHtml(g, i, ed) {
    var vis = inView(g), on = isOpen(g) || words().length > 0, free = g.st === 'none' || g.st === 'back';
    return '<section class="kqa-g' + (on ? ' open' : '') + '" data-i="' + i + '" data-k="' + g.st + '"' + (vis.length ? '' : ' hidden') + '><div class="kqa-gh">' +
      (ed ? '<label class="kqa-c"><input type="checkbox" data-kqag="' + i + '" aria-label="' + esc(g.name + ' 묶음 고르기') + '"></label>' : '') +
      '<button type="button" class="kqa-tg" data-kqatog="' + i + '" aria-expanded="' + on + '" aria-controls="kqaB' + i + '">' + ic('down', 16) +
        (free ? kind(g.st === 'back' ? '돌려받음' : '부른 분', g.st === 'back' ? 'bad' : '') : '') + '<b>' + esc(g.name) + '</b>' + (g.who && !g.who.joined && !g.who.gone ? kind('가입 전') : '') + '<span class="pt" title="' + esc(g.tip || g.path || '') + '">' + esc(g.path || (g.who && g.who.div) || '') + '</span><span class="ct">' + n0(vis.length) + '건</span></button>' +
      '<b class="kqa-a">' + esc(won(sum(vis))) + '</b>' + progress(g, ed) + '</div>' +
      (g.st === 'back' ? '<div class="kqa-gn">' + ln([esc(nim(C.nameOf(g.by))) + '이 ' + esc(md(g.at)) + '에 돌려보냈어요.', g.note ? '<q>' + esc(g.note) + '</q>' : '']) + '</div>' : '') +
      '<div class="kqa-gb" id="kqaB' + i + '">' + g.rows.map(function (it) { return rowHtml(it, ed, g.mix); }).join('') + '</div></section>';
  }
  function barHtml() {
    return '<div class="kqa-sel" id="kqaSel" role="region" aria-label="고른 줄"><span class="kqa-sn" id="kqaSn" aria-live="polite"></span>' +
      '<button type="button" class="btn sm pri" data-kqaput>사람 정하기</button><button type="button" class="btn sm" data-kqaoff>사람 빼기</button><button type="button" class="btn sm" data-kqadel>지우기</button><button type="button" class="kqa-clr" data-kqaclr>고르기 풀기</button></div>';
  }
  /** 그린 뒤 — 올리는 자리에 끌어 놓기를 붙이고, 보이는 것 · 고른 것을 맞춘다. */
  function settle() {
    if (!onView('ka_items')) return;
    var z = $('kqaDrop'); if (z) C.bindDrop(z, function (fs) { upOpen(fs); });
    sync();
  }
  function grab() {
    var T = $('kqaT'); if (!T) return null;
    if (EL && EL.T === T) return EL;
    var by = {}; LIST.forEach(function (it) { by[it.id] = it; });
    EL = { T: T, by: by, all: $('kqaAll'), ta: $('kqaTa'), none: $('kqaNone'), bar: $('kqaSel'), g: all('.kqa-g', T).map(function (e) {
      return { el: e, g: GR[Number(e.dataset.i)], tg: e.querySelector('.kqa-tg'), ct: e.querySelector('.ct'), am: e.querySelector('.kqa-gh .kqa-a'), cb: e.querySelector('[data-kqag]'), rows: all('.kqa-r', e).map(function (r) {
        var it = by[r.dataset.id]; return { el: r, it: it, cb: r.querySelector('[data-kqas]'), st: stage(it), hay: hayOf(it) };
      }) };
    }) };
    return EL;
  }
  function tick(cb, n, of) { if (!cb) return; cb.checked = of > 0 && n === of; cb.indeterminate = n > 0 && n < of; cb.disabled = !of; }
  /** 거르기 · 찾기 · 고르기 · 펼치기를 화면에 맞춘다(다시 그리지 않고). */
  function sync() {
    var E = grab(); if (!E) return;
    var fw = words(), nv = 0, can = 0, got = 0, open = 0, shown = 0, vis = {};
    E.g.forEach(function (x) {
      var n = 0, w = 0, c = 0, s = 0;
      x.rows.forEach(function (r) {
        var ok = inFil(F, r.st) && hit(r.hay, fw), on = !!SEL[r.it.id];
        r.el.hidden = !ok; r.el.classList.toggle('on', on);
        if (r.cb) r.cb.checked = on;
        if (!ok) return;
        n++; w += Number(r.it.amount) || 0; vis[r.it.id] = 1;
        if (r.cb && !r.cb.disabled) { c++; if (on) s++; }
      });
      x.el.hidden = !n; nv += n; can += c; got += s;
      x.ct.textContent = n0(n) + '건'; x.am.textContent = won(w);
      tick(x.cb, s, c);
      var o = isOpen(x.g) || fw.length > 0;
      x.el.classList.toggle('open', o); x.tg.setAttribute('aria-expanded', String(o));
      if (n) { shown++; if (o) open++; }
    });
    tick(E.all, got, can);
    if (E.ta) { var full = shown > 0 && open === shown; E.ta.setAttribute('aria-pressed', String(full)); E.ta.title = full ? '모두 접기' : '모두 펼치기'; E.ta.setAttribute('aria-label', E.ta.title); E.ta.querySelector('[data-lb]').textContent = E.ta.title; }
    E.T.hidden = !nv; E.none.hidden = nv > 0;
    all('[data-kqaf]').forEach(function (b) { var on = b.dataset.kqaf === F; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    if (!E.bar) return;
    var L = picked(), hid = L.filter(function (it) { return !vis[it.id]; }).length;
    E.bar.classList.toggle('on', L.length > 0);
    if (L.length) {
      $('kqaSn').innerHTML = '<b>' + n0(L.length) + '건 고름</b> · ' + esc(won(sum(L))) + (hid ? ' <span class="dim">(안 보이는 줄 ' + n0(hid) + '건 포함)</span>' : '');
      E.bar.querySelector('[data-kqaoff]').disabled = !L.some(function (it) { return it.org_id != null; });
    }
  }
  /** 목록이 짧아져도 보던 자리가 튀지 않게 — 모자란 만큼만 아래를 비워 둔다. 스크롤 막대가 자리를 먹는 PC 에서는 막대가 사라져 화면이 옆으로 밀리지 않게 1px 더.
   *  화면보다 짧아진 뒤에는 쪽 높이가 화면 높이로만 보이므로, 목록 말고 나머지의 높이(rest)를 먼저 재 두고 셈한다. */
  function steady(fn) {
    var se = document.scrollingElement || document.documentElement, y = se.scrollTop, w = $('kqaWrap');
    var long = se.scrollHeight > se.clientHeight, rest = w ? se.scrollHeight - w.offsetHeight : 0, bar = window.innerWidth > document.documentElement.clientWidth;
    if (w) w.style.minHeight = '';
    fn();
    if (!w) return;
    var lack = long ? y + window.innerHeight + (bar ? 1 : 0) - rest - w.offsetHeight : 0;
    HOLD = lack > 0 ? Math.ceil(w.offsetHeight + lack) + 'px' : '';
    if (HOLD) w.style.minHeight = HOLD;
    if (se.scrollTop !== y) se.scrollTop = y;
  }
  function picked() { return LIST.filter(function (it) { return SEL[it.id] && !K.locked(it); }); }
  function unpick(ids) { ids.forEach(function (id) { delete SEL[id]; }); }

  /* ══════════════════ 사람 정하기 ══════════════════ */
  var PK = null;            // 사람 정하기 창 { ids, on 고른 조직도 번호, q }
  function openable(ids) { var by = {}; ids.forEach(function (id) { by[id] = 1; }); return LIST.filter(function (it) { return by[it.id] && !K.locked(it); }); }
  function openPick(L) {
    if (!mgr()) return;
    L = openable(L.map(idOf));
    if (!L.length) { C.toast('결재 중이거나 결재가 끝난 내역이라 바꿀 수 없어요.', true); return; }
    var names = L.map(function (it) { return dash(it.member); }).filter(function (v, i, a) { return a.indexOf(v) === i; }), asked = L.filter(function (it) { return it.requested_at; }).length;
    var back = L.filter(function (it) { return it.org_id == null && it.returned_at; })[0], one = names.length === 1 ? suggest(names[0], back && back.returned_by).list : [];
    var D = names.length === 1 ? depts(L) : [], mix = named(D).length > 1;      // 이름은 하나인데 부서가 여럿이면 다른 분일 수 있다
    PK = { ids: L.map(idOf), on: null, q: '' };
    show('사람 정하기', '',
      '<div class="kqa-w">' + (back ? note('', 'left', ln([esc(nim(C.nameOf(back.returned_by))) + '이 돌려보냈어요.', back.return_note ? '<q>' + esc(back.return_note) + '</q>' : ''])) : '') +
      (mix ? note('warn', 'users', ln('부서가 ' + n0(named(D).length) + '곳이에요. ' + D.map(function (d) { return (d.t || '부서 없음') + ' ' + n0(d.n) + '건'; }).join(', ') + '이에요. 다른 분이면 줄을 나눠 정해 주세요.')) : '') +
      (asked ? note('warn', 'alert', ln('이미 요청을 보낸 퀵이 ' + n0(asked) + '건 있어요. 사람을 바꾸면 다시 요청해야 해요.')) : '') +
      (one.length ? '<div class="kqa-lb">이 퀵을 부른 분</div><div class="kqa-cand" id="kqaSug" role="radiogroup" aria-label="이 퀵을 부른 분">' + one.map(candHtml).join('') + '</div>' : '') +
      '<label class="kqa-lb" for="kqaPq">조직도에서 찾기</label><label class="field kqa-pq">' + ic('search', 15) + '<input id="kqaPq" type="search" autocomplete="off" placeholder="이름이나 팀"></label>' +
      '<div class="kqa-cand big" id="kqaCand" role="radiogroup" aria-label="조직도"></div><div class="kqa-hint" id="kqaHint" role="status"></div></div>',
      foot('<button type="button" class="btn pri" id="kqaPut" disabled>이분으로 정하기</button><button type="button" class="btn" data-close>취소</button>'));
    $('pSub').innerHTML = C.dnJoin([n0(L.length) + '건', won(sum(L)), '부른 분 ' + (names.length > 1 ? n0(names.length) + '명' : names[0] || '없음'), mix || !named(D).length ? '' : named(D)[0].t].filter(Boolean).map(esc));      // 좁은 화면에서 줄이 바뀌어도 「·」가 끝에 홀로 남지 않게
    candPaint(); pickPaint();
    if (window.innerWidth > 900) setTimeout(function () { var i = $('kqaPq'); if (i && PK) i.focus({ preventScroll: true }); }, 60);
  }
  function candHtml(o) {
    var on = PK && same(PK.on, o.id), pos = o.role || o.rank || '', at = [o.division, o.team, o.unit].filter(Boolean).join(' ');
    return '<button type="button" class="acand-i" role="radio" aria-checked="' + on + '" data-kqap="' + esc(o.id) + '"><b>' + esc(o.name) + '</b><span title="' + esc(at) + '">' + esc([pos, [o.team || o.division, o.unit].filter(Boolean).join(' ')].filter(Boolean).join(' · ')) + '</span>' +
      (o.username ? '' : kind('가입 전')) + '<em aria-hidden="true">' + ic('check', 16) + '</em></button>';
  }
  var CAND_MAX = 40;
  function candPaint() {
    var box = $('kqaCand'); if (!box || !PK) return;
    var L = window.Filer.candidates(org(), { isCar: C.isCar, q: PK.q }).map(function (x) { return x.row; });
    box.innerHTML = L.length ? L.slice(0, CAND_MAX).map(candHtml).join('') + (L.length > CAND_MAX ? '<div class="kqa-more" id="kqaMore">더 찾으려면 이름을 적어 주세요.</div>' : '') : '<div class="kqa-more" id="kqaMore">조직도에서 찾지 못했어요. 이름이나 팀을 다시 확인해 주세요.</div>';
    box.scrollTop = 0;
  }
  function pickPaint() {
    var o = PK && K.orgRow(PK.on), h = $('kqaHint'), b = $('kqaPut'); if (!h) return;
    all('#pBody [data-kqap]').forEach(function (e) { e.setAttribute('aria-checked', String(!!o && same(e.dataset.kqap, o.id))); });
    h.innerHTML = o ? '<b>' + esc(o.name) + '</b>' + esc([o.role || o.rank || '', [o.team || o.division, o.unit].filter(Boolean).join(' ')].filter(Boolean).map(function (s) { return ' · ' + s; }).join('')) +
      (o.username ? '' : '<p>' + ln('아직 포털에 가입하지 않은 분이에요. ' + (o.email || !('email' in o) ? '요청을 보내면 회사 메일로 가입하는 길을 함께 알려 드려요.' : '회사 메일도 없어서 직접 알려 주셔야 해요.')) + '</p>') : '<span class="dim">정할 분을 골라 주세요.</span>';
    if (b) b.disabled = !o || b.dataset.was != null;      // was = 정하는 중이라 막아 둠(lock)
  }
  /** 줄들을 그분으로 — 끝나면 창을 닫고 새로 받는다. b = 목록에서 바로 누른 단추(창이 없다 — 못 했으면 다시 누를 수 있게). */
  function put(ids, o, b) {
    var w = b ? null : WIN;
    if (b) b.disabled = true; else lock(true);
    sending(K.rpc('quick_assign', { p_ids: ids, p_org_id: Number(o.id) })).then(function (n) {
      unpick(ids);
      if (live(w)) { PK = null; shut(w); }
      C.toast(nim(o.name) + '으로 ' + n0(Number(n) || ids.length) + '건을 정했어요.');
      return refresh(ids, b ? 700 : 0);      // 목록에서 바로 정하면 다음 묶음의 같은 단추가 그 자리로 올라온다
    }, function (e) { if (b) b.disabled = false; fail(e, w); });
  }

  /* ── 한 번에 정하기 — 이름이 조직도의 한 분과만 맞는 줄 ── */
  var BK = null;            // { list:[{ g, o, ids, amount, off }], n 정한 줄 수, bad:[…] }
  function openBulk() {
    var L = GR.filter(function (g) { return g.st === 'none' && g.sug.sure; });
    if (!mgr() || !L.length) return;
    BK = { list: L.map(function (g) { return { g: g, o: g.sug.sure, ids: g.rows.map(idOf), amount: sum(g.rows), off: false }; }) };
    show('한 번에 정하기', '이름이 조직도의 한 분과만 맞는 퀵이에요', '<div class="kqa-w"><p class="kqa-p">' + ln('부른 분과 정할 분을 확인해 주세요. 다른 분이면 체크를 빼 주세요.') + '</p><div class="kqa-list">' + BK.list.map(function (x, i) {
      return '<label class="kqa-br"><input type="checkbox" data-kqab="' + i + '" checked><span class="t"><b>' + esc(x.g.name) + '</b>' + (x.g.path ? ' <span class="dim" title="' + esc(x.g.tip || x.g.path) + '">' + esc(x.g.path) + '</span>' : '') + '</span><span class="kqa-bm">' + esc(won(x.amount)) + '</span>' +
        '<span class="u"><i aria-hidden="true">→</i> <span class="x" title="' + esc(whoLine(x.o)) + '">' + C.dn(whoLine(x.o)) + '</span>' + (x.o.username ? '' : ' ' + kind('가입 전')) + '</span><span class="v">' + n0(x.ids.length) + '건</span></label>';
    }).join('') + '</div></div>', foot('<button type="button" class="btn pri" id="kqaBulk"></button><button type="button" class="btn" data-close>취소</button>'));
    bulkPaint();
  }
  function whoLine(o) { return [o.name + (o.role || o.rank ? ' ' + (o.role || o.rank) : ''), [o.team || o.division, o.unit].filter(Boolean).join(' ')].filter(Boolean).join(' · '); }
  function bulkPaint() {
    var b = $('kqaBulk'), n = BK ? BK.list.reduce(function (s, x) { return s + (x.off ? 0 : x.ids.length); }, 0) : 0; if (!b) return;
    b.textContent = n0(n) + '건 정하기'; b.disabled = !n;
  }
  /** 사람마다 하나씩 — 하나가 막혀도 나머지는 간다. 끝에 몇 건 됐는지와 못 한 까닭을 보인다. */
  function runBulk() {
    var J = BK, w = WIN; if (!J || J.busy || busy()) return;
    var go = J.list.filter(function (x) { return !x.off; }), done = [], bad = [], ids = [];
    J.busy = true; lock(true);
    all('#pBody input').forEach(function (e) { e.disabled = true; });
    sending(go.reduce(function (p, x) {
      return p.then(function () { return K.rpc('quick_assign', { p_ids: x.ids, p_org_id: Number(x.o.id) }).then(function () { done.push(x); ids = ids.concat(x.ids); }, function (e) { bad.push({ x: x, why: K.say(e) }); }); });
    }, Promise.resolve())).then(function () {
      if (BK === J) BK = null;
      unpick(ids);
      var mine = live(w), say = done.length ? n0(ids.length) + '건을 정했어요.' : '정하지 못했어요.';
      if (!bad.length) { shut(w); C.toast(say); }
      else if (mine) {
        $('pBody').innerHTML = '<div class="kqa-w">' + note(done.length ? 'warn' : 'bad', 'alert', '<b>' + say + '</b>' + (done.length ? ' ' + n0(bad.reduce(function (s, b) { return s + b.x.ids.length; }, 0)) + '건은 정하지 못했어요.' : '')) +
          '<div class="kqa-list">' + bad.map(function (b) { return '<div class="kqa-br no"><span class="t"><b>' + esc(b.x.g.name) + '</b></span><span class="kqa-bm">' + n0(b.x.ids.length) + '건</span><span class="u">' + esc(C.endDot(b.why)) + '</span></div>'; }).join('') + '</div></div>';
        $('pFoot').innerHTML = foot('<button type="button" class="btn" data-close>닫기</button>');
      } else C.toast(say + ' 정하지 못한 퀵이 있어요.', true);
      return refresh(ids);
    });
  }

  /* ── 사람 빼기 · 지우기 — 확인 창 ── */
  function mini(L) {
    return '<div class="kqa-list mini">' + L.slice(0, 6).map(function (it) {
      return '<div class="kqa-mi"><span class="d">' + esc(R.day(it.used_at)) + '</span><span class="r" title="' + esc(K.routeFull(K.asItem(it))) + '">' + esc(way(K.asItem(it))) + '</span><span class="a">' + esc(won(it.amount)) + '</span></div>';
    }).join('') + (L.length > 6 ? '<div class="kqa-more">그 밖에 ' + n0(L.length - 6) + '건</div>' : '') + '</div>';
  }
  var CF = null;            // 확인 창에서 할 일 { ids }
  function openOff(L) {
    L = openable(L.map(idOf)).filter(function (it) { return it.org_id != null; });
    if (!mgr() || !L.length) return;
    var asked = L.filter(function (it) { return it.requested_at; }).length;
    CF = { ids: L.map(idOf) };
    show('사람 빼기', n0(L.length) + '건 · ' + won(sum(L)), '<div class="kqa-w"><p class="kqa-p">' + ln('퀵 ' + n0(L.length) + '건에서 정해 둔 분을 빼요. 적은 사용내역은 그대로 남아요.' + (asked ? ' 요청을 보낸 ' + n0(asked) + '건은 그분 화면에서 없어져요.' : '')) + '</p>' + mini(L) + '</div>',
      foot('<button type="button" class="btn pri" id="kqaOffGo">사람 빼기</button><button type="button" class="btn" data-close>취소</button>'));
  }
  function openDel(L) {
    L = openable(L.map(idOf));
    if (!mgr() || !L.length) return;
    var asked = L.filter(function (it) { return it.requested_at; }).length;
    CF = { ids: L.map(idOf) };
    show('퀵 지우기', n0(L.length) + '건 · ' + won(sum(L)), '<div class="kqa-w"><p class="kqa-p">' + ln(['퀵 <b>' + n0(L.length) + '건 · ' + esc(won(sum(L))) + '</b>을 지워요.', '지우면 되돌릴 수 없어요.', '명세서를 다시 올리면 다시 들어와요.']) + '</p>' +
      (asked ? note('warn', 'alert', ln('요청을 보낸 퀵이 ' + n0(asked) + '건 있어요. 지우면 적은 사용내역도 함께 없어져요.')) : '') + mini(L) + '</div>',
      foot('<button type="button" class="btn pri" id="kqaDelGo">' + n0(L.length) + '건 지우기</button><button type="button" class="btn" data-close>취소</button>'));
  }
  function confirmGo(name, args, say) {
    var ids = CF && CF.ids, w = WIN; if (!ids || busy()) return;
    lock(true);
    sending(K.rpc(name, args(ids))).then(function (n) {
      if (live(w)) { CF = null; shut(w); }
      unpick(ids); C.toast(say(Number(n) || 0));
      return refresh(name === 'quick_delete' ? null : ids);
    }, function (e) { fail(e, w); });
  }

  /* ══════════════════ 작성 요청 · 다시 알리기 ══════════════════
     창을 열면 먼저 미리 보기(dry)로 누구에게 어떤 길로 가는지 받는다 — 그 답이 오기 전(마감일을 바꿔 다시 받는 동안도)에는 보낼 수 없다.
     보낸 뒤 답이 끊기면 갔는지 알 수 없다 — 다시 보내지 못하게 막고 새로고침을 권한다. */
  var AK = null;            // { again, c 달, list:[{ id, g, n, amount, off, way 미루어 본 길, how, r, text, gone 조직도에 없음 }], due, due0, seq, st:'dry'|'bad'|'ready'|'send'|'done'|'lost', slow, err, msg, hand 직접 알림 }
  var ASK_MAX = 100, ASK_WAIT = 45000;
  function openAsk(gs, again) {
    if (!mgr() || busy()) return;                                                                              // 앞의 알림이 아직 가는 중이면 — 같은 분에게 두 번 가지 않게
    var c = cyc(), old = K.period(c).due, st = again ? 'wait' : 'set';
    var L = gs.filter(function (g) { return g.who && rowsAt(g, st).length; }).map(function (g) { var x = rowsAt(g, st); return { id: Number(g.who.id), g: g, n: x.length, amount: sum(x), off: false, way: wayOf(g.who.id), how: '', r: '', text: '' }; });
    if (!L.length) return;
    var over = Math.max(0, L.length - ASK_MAX); L = L.slice(0, ASK_MAX);
    var A = AK = { again: !!again, c: c, list: L, due0: old, due: again ? old : old && old >= today() ? old : R.dueDefault(c, Date.now()), seq: 0, st: 'dry' };
    A.w = show(again ? '다시 알리기' : '작성 요청 보내기', R.label(c) + ' · ' + n0(L.length) + '명 · ' + n0(L.reduce(function (s, x) { return s + x.n; }, 0)) + '건',
      '<div class="kqa-w"><div class="kqa-due"><label class="kqa-lb" for="kqaDue">마감일</label><input type="date" class="inp" id="kqaDue" min="' + today() + '" value="' + esc(A.due) + '"><span id="kqaDueT"></span>' +
      (old ? '<p class="kqa-due1">' + ln('마감일은 이 달 모두에게 하나예요. 바꾸면 먼저 받은 분도 함께 바뀌어요.') + '</p>' : '') + '</div>' +
      (over ? note('', 'users', ln('한 번에 ' + ASK_MAX + '명까지 보낼 수 있어요. 남은 ' + n0(over) + '명은 보낸 뒤 다시 열어 보내 주세요.')) : '') +
      '<div class="kqa-lh"><label><input type="checkbox" id="kqaAskAll" checked><span>받는 분</span></label><span id="kqaAskN"></span></div><div class="kqa-list" id="kqaAskL">' + L.map(function (x, i) {
        return '<label class="kqa-br" data-i="' + i + '"><input type="checkbox" data-kqak="' + i + '" checked><span class="t"><b>' + esc(x.g.name) + '</b> ' + kind('가입 전') + ' <span class="dim" title="' + esc(x.g.path) + '">' + esc(x.g.path) + '</span></span><span class="v">' + n0(x.n) + '건 · ' + esc(won(x.amount)) + '</span><span class="u how"></span></label>';
      }).join('') + '</div><div class="kqa-no" id="kqaAskMsg" role="status"></div><details class="kqa-pv" id="kqaAskPv"><summary>보낼 글 미리 보기</summary><div></div></details></div>', '');
    delete $('pFoot').dataset.kq;
    // 답이 오면 늘어날 자리를 먼저 잡는다 — 조직도로 미루어 본 답으로 한 번 그려 높이를 재고 되돌린다(같은 순간이라 보이지 않는다). 휴대폰은 창 높이가 내용만큼이라 안 그러면 창이 자란다
    L.forEach(function (x) { x.r = again && told(x.g) ? 'today' : 'ready'; x.how = x.way; x.acct = !!(K.orgRow(x.id) || {}).username; });
    A.st = 'ready'; askPaint();
    var H = all('#kqaAskL .how'); H.map(function (e) { return e.offsetHeight; }).forEach(function (h, i) { H[i].style.minHeight = h + 'px'; });
    L.forEach(function (x) { x.r = x.how = ''; x.acct = false; });
    askDry();
  }
  function askBody(A, ids, dry) {
    var b = { action: 'quick_request', cycle: A.c, org_ids: ids };
    if (A.again) { b.again = true; if (A.due && A.due !== A.due0) b.due = A.due; } else b.due = A.due;      // 다시 알리기는 마감일을 바꿨을 때만 함께 보낸다(안 주면 적어 둔 것 그대로)
    if (dry) b.dry = true;
    return b;
  }
  function dueOk(A) { return A.due ? A.due >= today() || (A.again && A.due === A.due0) : A.again && !A.due0; }
  function askDry() {
    var A = AK, n = ++A.seq;
    clearTimeout(A.tm); A.st = 'dry'; A.slow = false; A.err = '';
    if (dueOk(A)) {
      A.tm = setTimeout(function () { A.slow = true; if (AK === A && A.seq === n) askPaint(); }, 600);
      K.act(askBody(A, A.list.map(function (x) { return x.id; }), true)).then(function (j) {
        if (AK !== A || A.seq !== n) return;
        A.list.forEach(function (x) { x.r = 'error'; });                                                       // 답에 없는 분은 보낼 수 없는 분
        askTake(A, j); A.st = 'ready';
        A.list.forEach(function (x) { x.gone = x.r === 'error'; });                                            // 보낸 뒤에도 같은 까닭을 보인다 — 보낼 수 없는 분인데 「다시 보내 주세요」가 되지 않게
      }, function (e) { if (AK === A && A.seq === n) { A.st = 'bad'; A.err = K.say(e); } }).then(function () { if (AK === A && A.seq === n) { clearTimeout(A.tm); askPaint(); } });
    }
    askPaint();
  }
  function askTake(A, j) {
    var by = {}; ((j && j.people) || []).forEach(function (p) { by[p.org_id] = p; });
    A.list.forEach(function (x) { var p = by[x.id]; if (!p) return; x.how = p.how || ''; x.r = p.r || ''; x.text = p.text || x.text; x.acct = p.account === true; if (/^(today|sent|push_only)$/.test(x.r)) TOLD[x.id] = today(); });
  }
  function askHere(A) { return AK === A && live(A.w); }
  function askOn(A) { return A.list.filter(function (x) { return !x.off && x.r === 'ready'; }); }
  function went(x) { return !x.off && (/^(sent|push_only)$/.test(x.r) || (!!AK.hand && x.r === 'none')); }
  /** 알릴 길이 없는 분만 골랐나 — 보낼 것이 없으니 [직접 알렸어요]로 요청한 것으로만 적는다(서버는 길이 없는 분도 요청한 때를 적는다). 안 그러면 그분만 「요청 전」으로 남아 끝낼 길이 없다.
   *  다시 알리기는 이미 요청한 분이라 적을 것이 없다. */
  function byHand(A, L) { return !A.again && L.length > 0 && L.every(function (x) { return (x.how || x.way) === 'none'; }); }
  var HOW = { teams: '팀즈로 보내요.', app: '회사 메일이 없어 앱 알림만 가요.', none: '알릴 길이 없어 직접 알려 주셔야 해요.' }, JOIN = ' 가입하는 방법도 함께 알려요.';
  /** 가입 전인가 — 답이 오기 전에는 조직도로, 온 뒤에는 서버가 본 계정으로(가입 승인을 기다리는 분도 가입 안내가 간다). */
  function fresh(x) { return x.r ? !x.acct && x.r !== 'error' : !x.g.who.joined && !x.g.who.gone; }
  var WHAT = { sent: ['알림을 보냈어요.', 'ok'], push_only: ['앱 알림만 보냈어요.', 'ok'], none: ['알릴 길이 없어 직접 알려 주셔야 해요.', 'warn'], today: ['오늘 이미 알려서 내일부터 다시 알릴 수 있어요.', ''],
    limit: ['시간당 알림 상한에 걸려 못 보냈어요. 한 시간 뒤 다시 보내 주세요.', 'bad'], error: ['보내지 못했어요. 다시 보내 주세요.', 'bad'], nolines: ['보낼 내역이 없어요.', ''] };
  function howText(A, x) {
    if (x.gone) return ['조직도에 없는 분이라 보낼 수 없어요.', 'bad'];
    if (!x.r) return [A.st === 'dry' && A.slow ? '알릴 길을 확인하고 있어요.' : A.st === 'done' || A.st === 'lost' ? '이번에는 보내지 않았어요.' : '', ''];
    if (x.r === 'ready') return [(HOW[x.how] || HOW.none) + (x.how === 'teams' && fresh(x) ? JOIN : ''), x.how === 'none' ? 'warn' : ''];
    return x.r === 'none' && A.hand ? ['직접 알린 것으로 적었어요.', 'ok'] : WHAT[x.r] || WHAT.error;
  }
  function askSay(A) {
    var on = askOn(A), go = on.filter(function (x) { return x.how !== 'none'; }).length, app = on.filter(function (x) { return x.how === 'app'; }).length, no = on.length - go;
    if (byHand(A, on)) return n0(no) + '명은 알릴 길이 없어요. 직접 알린 뒤 ‘직접 알렸어요’를 누르면 요청한 것으로 적어요. 알림은 가지 않아요.';
    return (go ? n0(go) + '명에게 보내요.' : '보낼 수 있는 분이 없어요.') + (app ? ' ' + n0(app) + '명은 앱 알림만 가요.' : '') + (no ? ' ' + n0(no) + '명은 직접 알려 주셔야 해요.' : '') + (go ? ' 아래 단추를 누르기 전에는 아무에게도 가지 않아요.' : '');
  }
  function askPaint() {
    var A = AK, L = $('kqaAskL'); if (!A || !L) return;
    var done = A.st === 'done', hold = A.st === 'send' || A.st === 'lost' || done, due = $('kqaDue'), on = askOn(A), go = on.filter(function (x) { return x.how !== 'none'; }).length, okDue = dueOk(A);
    all('.kqa-br', L).forEach(function (e) {
      var x = A.list[Number(e.dataset.i)], t = howText(A, x), cb = e.querySelector('input'), u = e.querySelector('.how'), stop = !!x.r && x.r !== 'ready';
      u.textContent = t[0]; u.className = 'u how' + (t[1] ? ' ' + t[1] : ''); cb.checked = done ? went(x) : !x.off && !stop; cb.disabled = stop || hold;
      e.querySelector('.kind').hidden = !fresh(x);
    });
    // 보낸 뒤에는 「보낸 분」 — 정말 간 분만 체크된 채 잠기고 수도 그분들. 뺀 분 · 오늘 이미 알린 분 · 직접 알려야 하는 분은 체크 없이 까닭만
    var can = done ? A.list : A.list.filter(function (x) { return !x.r || x.r === 'ready'; }), sel = can.filter(done ? went : function (x) { return !x.off; }), box = $('kqaAskAll');
    tick(box, sel.length, can.length); if (hold) box.disabled = true;
    box.nextElementSibling.textContent = !done ? '받는 분' : A.hand ? '직접 알린 분' : '보낸 분';
    $('kqaAskN').textContent = n0(sel.length) + '명 · ' + n0(sel.reduce(function (s, x) { return s + x.n; }, 0)) + '건';
    due.disabled = hold;
    $('kqaDueT').innerHTML = '<span>' + ln(!okDue ? '오늘이나 그 뒤로 골라 주세요.' : A.due && A.due < today() ? dueText(A.due) + ', 이미 지났어요. 새로 정하면 함께 알려요.' : !done && !A.again && A.due0 && A.due0 !== A.due ? dueText(A.due) + '까지. ' + dueText(A.due0) + '에서 바꿔요.' : A.due ? dueText(A.due) + '까지' : '정해 둔 마감일이 없어요.') + '</span>';
    $('kqaDueT').className = okDue ? '' : 'bad';
    var hand = byHand(A, on), m = $('kqaAskMsg'), say = A.st === 'ready' ? [askSay(A), go || hand ? '' : 'warn', go ? 'bell' : hand ? 'edit' : 'alert'] : done ? [C.endDot(A.msg || '보냈어요'), A.list.some(function (x) { return !x.off && !x.gone && /^(limit|error)$/.test(x.r); }) ? 'warn' : 'ok', 'check']
      : A.st === 'lost' ? ['보냈는지 알 수 없어요. 새로고침해 확인해 주세요.', 'bad', 'alert'] : A.st === 'bad' ? [C.endDot(A.err), 'bad', 'alert'] : [A.st === 'send' ? (A.slow ? (hand ? '적고 있어요.' : '보내는 중이에요.') + ' 창을 닫지 말고 기다려 주세요.' : ' ') : okDue && A.slow ? '누구에게 어떻게 가는지 확인하고 있어요.' : ' ', '', 'bell'];
    m.className = 'kqa-no kqa-msg' + (say[1] ? ' ' + say[1] : '') + (/\S/.test(say[0]) ? '' : ' wait'); m.innerHTML = ic(say[2], 16) + '<span>' + ln(say[0]) + '</span>' + (A.st === 'bad' ? '<button type="button" class="btn sm" data-kqadry>다시 확인</button>' : '');
    A.mh = Math.max(A.mh || 0, m.getBoundingClientRect().height); m.style.minHeight = A.mh + 'px';                                 // 한 분을 빼거나 마감일을 바꿀 때 아래가 오르내리지 않게
    // 갈 글 — 길이 다른 분마다 하나씩(가입한 분 · 가입 전 · 앱만 · 직접 전할 글). 보낸 뒤에는 보낸 글과 직접 전할 글을 그대로 둔다 — 직접 전할 글은 그때부터 쓰이고, 창도 줄어들지 않는다
    var seenK = {}, pv = (done ? A.list.filter(function (x) { return !x.off && /^(sent|push_only|none)$/.test(x.r); }) : on).filter(function (x) { var k = x.how + (x.acct ? 1 : 0); if (!x.text || seenK[k]) return false; seenK[k] = 1; return true; });
    var P = $('kqaAskPv'); P.hidden = !pv.length && (done || A.st === 'lost'); P.style.visibility = pv.length ? '' : 'hidden';      // 답을 기다리는 동안은 자리만 비워 둔다
    P.firstChild.textContent = byHand(A, done ? pv : on.length ? on : sel) ? '전할 글 보기' : done ? '보낸 글 보기' : '보낼 글 미리 보기';
    P.lastChild.innerHTML = pv.map(function (x) { return '<div class="kqa-lb">' + esc(nim(x.g.name)) + '에게 ' + (x.how === 'none' ? '직접 전할' : (x.how === 'app' ? '앱으로 ' : done ? '' : '팀즈로 ') + (done ? '보낸' : '가는')) + ' 글</div><pre>' + esc(x.text) + '</pre>'; }).join('');
    var key = done ? 'done' : A.st === 'lost' ? 'lost' : 'go', f = $('pFoot');
    if (f.dataset.kq !== key || !f.firstChild) {
      f.dataset.kq = key; if (key !== 'go') hush(350);                                                        // [보내기] 자리에 [닫기]가 온다 — 둘째 누름이 결과를 닫아 버리지 않게
      f.innerHTML = foot(key === 'done' ? '<button type="button" class="btn" data-close>닫기</button>' : key === 'lost' ? '<button type="button" class="btn pri" data-kqareload>새로고침</button><button type="button" class="btn" data-close>닫기</button>'
        : '<button type="button" class="btn pri" id="kqaAskGo" disabled></button><button type="button" class="btn" data-close>취소</button>');
    }
    var b = $('kqaAskGo');
    // 단추의 수 = 정말 가는 분 — 위 안내 글 · 보낸 뒤의 「보낸 분」과 같은 수. 답이 오기 전에는 조직도로 미루어 본 길로 센다(답이 와도 단추 글이 바뀌지 않게)
    var pk = A.st === 'ready' || A.st === 'send' ? on : sel;
    if (b) { b.textContent = byHand(A, pk) ? '직접 알렸어요' : n0(pk.filter(function (x) { return (x.how || x.way) !== 'none'; }).length) + '명에게 보내기'; b.disabled = A.st !== 'ready' || !(go || hand) || !okDue; f.querySelector('[data-close]').disabled = A.st === 'send'; }
  }
  function askGo() {
    var A = AK; if (!A || A.st !== 'ready' || !dueOk(A)) return;
    var on = askOn(A), hand = byHand(A, on); if (!hand && !on.some(function (x) { return x.how !== 'none'; })) return;
    A.st = 'send'; A.slow = false; askPaint();
    var t1 = setTimeout(function () { A.slow = true; if (AK === A) askPaint(); }, 600);
    var drop = function (r) { A.list.forEach(function (x) { if (x.r === 'ready') x.r = x.off ? '' : r; }); };      // 끝난 뒤 — 뺀 분은 결과 칸을 비운다(막혀서 다시 보낼 때는 그대로 두어 다시 고를 수 있다)
    var lost = function () { if (A.st !== 'send') return; A.st = 'lost'; drop('ready'); if (askHere(A)) askPaint(); else C.toast('보냈는지 알 수 없어요. 새로고침해 확인해 주세요.', true); };
    var t2 = setTimeout(lost, ASK_WAIT), end = function () { clearTimeout(t1); clearTimeout(t2); };
    sending(K.act(askBody(A, on.map(function (x) { return x.id; }), false))).then(function (j) {
      end(); askTake(A, j); drop('error'); A.st = 'done';
      A.hand = hand && on.every(function (x) { return x.r === 'none'; });                                          // 그 사이 메일이나 계정이 생겨 정말 갔으면 서버의 말 그대로
      A.msg = A.hand ? n0(on.length) + '명에게 직접 알린 것으로 적었어요' : (j && j.message) || '';
      if (askHere(A)) askPaint(); else C.toast(C.endDot(A.msg || '작성 요청을 보냈어요'));
      return refresh();
    }, function (e) {
      end();
      if (e && e.status && (e.status < 500 || e.server)) {                                                       // 서버가 까닭을 말함 = 보내지 않았다
        A.st = 'ready'; C.toast(C.endDot(K.say(e)), true); if (AK === A) askPaint();
      } else { lost(); return refresh(); }
    });
  }

  /* ══════════════════ 줄 하나 자세히 ══════════════════ */
  var DT = null;            // { id, v0 처음 사용내역 }
  function openRow(id) {
    var it = LIST.filter(function (x) { return same(x.id, id); })[0]; if (!it) return;
    var s = K.stateOf(it), lk = K.locked(it), ed = mgr() && !lk, w = K.whoOf(it), d = K.docById(it.approval_id), x = K.asItem(it), tx = K.textOf(it), a = R.place(x.from), b = R.place(x.to);
    var kv = function (k, v) { return v ? '<div class="kv"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>' : ''; };
    var at = function (p) { return p.who || p.addr ? '<b>' + esc(p.who || p.addr) + '</b>' + (p.who && p.addr ? '<br><span class="dim">' + esc(p.addr) + '</span>' : '') : ''; };
    var opts = [dash(it.cargo), dash(it.delivery)].filter(Boolean).map(esc), extra = Number(it.actual) ? ' <span class="dim">고객요금 ' + esc(won(it.fare)) + ', 실비 ' + esc(won(it.actual)) + '</span>' : '';
    DT = { id: Number(it.id), v0: tx };
    show('퀵 자세히', [R.label(it.cycle), it.order_no ? '주문번호 ' + it.order_no : ''].filter(Boolean).join(' · '),
      '<div class="kqa-w"><div class="kqa-dt">' + chip(s) + '<b>' + esc(won(it.amount)) + '</b></div>' +
      (lk ? note('', 'stamp', esc(lockWhy(it)) + '.') : '') +
      (ed ? '<label class="kqa-lb" for="kqaPu">사용내역</label><textarea class="inp kin" id="kqaPu" rows="3" maxlength="' + K.MAX_LEN + '" placeholder="무엇을 왜 보냈는지 적어 주세요">' + esc(tx) + '</textarea><div class="kqa-cnt"><span>받은 분 대신 적을 수 있어요.</span><span id="kqaPuN">' + n0(tx.length) + '/' + K.MAX_LEN + '</span></div>'
        : '<div class="kqa-lb">사용내역</div><div class="kqa-tx' + (R.blank({ purpose: tx }) ? ' no' : '') + '">' + esc(R.blank({ purpose: tx }) ? '아직 적지 않았어요.' : tx) + '</div>') +
      kv('담당자', (w ? '<b>' + esc(w.name) + '</b>' + (w.rank ? ' ' + esc(w.rank) : '') + (w.joined || w.gone ? '' : ' ' + kind('가입 전')) + (w.path ? '<br><span class="dim">' + esc(w.path) + '</span>' : '') : '<span class="dim">아직 정하지 않았어요.</span>') +
        (ed ? '<button type="button" class="btn sm kqa-chg" data-kqachg>' + (w ? '사람 바꾸기' : '사람 정하기') + '</button>' : '')) +
      kv('돌려보냄', it.returned_at ? ln([esc(nim(C.nameOf(it.returned_by || ''))) + '이 ' + esc(md(it.returned_at)) + '에 돌려보냈어요.', it.return_note ? '<q>' + esc(it.return_note) + '</q>' : '']) : '') +
      kv('작성 요청', it.requested_at ? esc(stamp(it.requested_at)) + (it.requested_by ? ' <span class="dim">' + esc(nim(C.nameOf(it.requested_by))) + '</span>' : '') : w ? '<span class="dim">아직 보내지 않았어요.</span>' : '') +
      kv('결재', d ? K.docChip(d) + ' <span class="dim">' + C.dnJoin(['퀵 결재 #' + esc(d.id), d.submitted_at ? esc(md(d.submitted_at)) + ' 상신' : '', d.status === 'approved' && d.closed_at ? esc(md(d.closed_at)) + ' 완료' : ''].filter(Boolean)) + '</span>' : '') +
      kv('일시', esc(full(it.used_at))) + kv('출발', at(a)) + kv('도착', at(b)) +
      kv('부른 분', esc([dash(it.member), dash(it.dept)].filter(Boolean).join(' · ')) || '<span class="dim">적혀 있지 않아요.</span>') + kv('요금', '<b>' + esc(won(it.amount)) + '</b>' + extra) +
      kv('배송수단', esc(dash(it.vehicle))) + kv('옵션', opts.join(', ')) + kv('전달내용', esc(dash(it.memo))) + '</div>',
      ed ? foot('<button type="button" class="btn pri" id="kqaPuGo" disabled>저장</button><button type="button" class="btn" data-close>닫기</button>', '<button type="button" class="btn" data-kqadel1>지우기</button>') : foot('<button type="button" class="btn" data-close>닫기</button>'));
  }
  function rowNow() { return DT ? LIST.filter(function (x) { return same(x.id, DT.id); }) : []; }
  function changed() { var t = $('kqaPu'); return !!(DT && t && t.value !== DT.v0 && $('panel').classList.contains('open')); }
  /** 대신 적기 — 창을 열어 둔 사이 본인이 적은 글을 말없이 덮어쓰지 않게, 저장하기 바로 전에 그 달 줄을 새로 받아 견준다(바뀌었으면 저장하지 않고 적힌 글을 보인다). */
  function putPurpose() {
    var t = $('kqaPu'), D = DT, w = WIN, moved = false; if (!t || !changed() || busy()) return;
    var id = D.id, v = t.value;
    lock(true); t.disabled = true;
    sending(K.loadMonth(cyc(), true, true).then(function (L) {
      var it = (L || []).filter(function (x) { return same(x.id, id); })[0];
      moved = !!it && K.textOf(it) !== D.v0;
      return moved ? null : K.rpc('quick_fill', { p_lines: [{ id: id, purpose: v }] });
    })).then(function () {
      if (live(w)) { DT = null; if (!moved) shut(w); }
      C.toast(moved ? '그 사이 사용내역이 바뀌어 저장하지 않았어요. 내용을 확인한 뒤 다시 저장해 주세요.' : '사용내역을 저장했어요.', moved);
      return refresh([id]).then(function () { if (moved && live(w)) openRow(id); });
    }, function (e) { t.disabled = false; fail(e, w); });
  }
  /** 자세히 창에서 다른 창으로 — 적던 글이 있으면 먼저 저장하게(말없이 사라지지 않게). */
  function leaveRow(fn) {
    if (changed()) { C.toast('적은 사용내역을 먼저 저장해 주세요.', true); $('kqaPu').focus(); return; }
    fn(rowNow());
  }

  /* ══════════════════ 거래명세서 올리기 ══════════════════
     고르기 → 읽기(이 컴퓨터 안에서) → 미리 셈(서버, 쓰지 않음) → [n건 올리기]. 못 읽은 줄은 까닭과 함께 늘 보인다. */
  var UP = null;            // { seq, step:'pick'|'read'|'bad'|'view', name, book, s 시트, c 달, rows, filled, dry, st:'dry'|'ok'|'bad', err }
  var XL_P = null;
  /** SheetJS 는 올리기 창에서만 싣는다. 못 받으면 다음에 다시(세션 동안 막히지 않게). */
  function ensureXlsx() {
    if (window.XLSX && window.XLSX.read) return Promise.resolve(window.XLSX);
    if (!XL_P) {
      XL_P = new Promise(function (ok, no) {
        var s = document.createElement('script'), bad = function () { XL_P = null; no(new Error('엑셀을 읽는 부품을 불러오지 못했어요. 잠시 후 다시 해 주세요.')); };
        s.src = new URL('vendor/xlsx.full.min.js', document.baseURI).href;
        s.onload = function () { if (window.XLSX && window.XLSX.read) ok(window.XLSX); else bad(); };
        s.onerror = bad;
        document.head.appendChild(s);
      });
    }
    return XL_P;
  }
  function fileBtn(t, cls) { return '<label class="btn' + (cls ? ' ' + cls : '') + '">' + t + '<input type="file" class="sr" data-kqafile accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"></label>'; }
  function dropHtml(id) {
    return '<div class="drop" id="' + id + '"><div class="dico">' + ic('upload', 22) + '</div><div class="dt">퀵 거래명세서를 올려 주세요</div><div class="dd">' + (window.innerWidth <= 900 ? '퀵 회사에서 받은 엑셀 파일을 골라 주세요.' : '퀵 회사에서 받은 엑셀을 여기에 끌어 놓거나 파일을 골라 주세요.') + '</div>' + fileBtn('파일 고르기', 'pri') + '</div>';
  }
  function firstUp() {
    return '<div class="kqa-first">' + dropHtml('kqaDrop') + '<ol class="kqa-steps">' + [['명세서 올리기', '언제, 어디로, 얼마인지 줄마다 저절로 읽어요.'], ['사람 정하기', '이름이 조직도와 맞으면 한 번에 정할 수 있어요.'], ['작성 요청 보내기', '쓴 분에게 사용내역을 적어 달라고 알려요.']].map(function (s, i) {
      return '<li><i>' + (i + 1) + '</i><div><b>' + s[0] + '</b><span>' + s[1] + '</span></div></li>';
    }).join('') + '</ol></div>';
  }
  function upOpen(files) {
    if (!mgr()) return;
    UP = { seq: 1, step: 'pick' };
    UP.w = show('거래명세서 올리기', '퀵 회사에서 받은 엑셀을 읽어서 줄마다 넣어요', '', ''); upShow();
    if (files && files.length) upRead(files);
  }
  /** 이 읽기 · 셈이 아직 쓸모 있나 — 다른 파일로 바꿨거나 창을 닫았으면 버린다. */
  function upLive(U, n) { return UP === U && U.seq === n && live(U.w); }
  function upShow() {
    var U = UP; if (!U) return;
    if (U.step === 'view') { upView(); return; }
    $('pBody').innerHTML = '<div class="kqa-w">' + (U.step === 'read' ? '<div class="pdfwait"><div class="spin"></div><div role="status">엑셀을 읽고 있어요.</div></div>'
      : (U.step === 'bad' ? note('bad', 'alert', '<b>' + esc(U.name) + '</b><br>' + esc(C.endDot(U.err))) : '') + dropHtml('kqaDrop2')) + '</div>';
    $('pFoot').innerHTML = foot('<button type="button" class="btn" data-close>취소</button>');
    var z = $('kqaDrop2'); if (z) C.bindDrop(z, upRead);
  }
  function upRead(files) {
    var U = UP, f = files && files[0]; if (!U || !f) return;
    if (files.length > 1) C.toast('한 번에 파일 하나씩 올려 주세요. 첫 파일만 읽어요.', true);
    var n = ++U.seq; U.step = 'read'; U.name = f.name || '명세서'; U.book = null; U.dry = null; upShow();
    var bytes = f.arrayBuffer ? f.arrayBuffer() : new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsArrayBuffer(f); });
    Promise.all([ensureXlsx(), bytes, new Promise(function (ok) { setTimeout(ok, 30); })]).then(function (o) {
      if (!upLive(U, n)) return;
      var b = R.readBook(new Uint8Array(o[1]), o[0]);
      if (b.error || !b.sheets || !b.sheets[b.pick]) { U.step = 'bad'; U.err = b.error || '퀵 내역을 찾지 못했어요. 파일을 다시 확인해 주세요'; upShow(); return; }
      U.book = b; upSheet(b.pick);
    }).catch(function (e) {
      if (!upLive(U, n)) return;
      U.step = 'bad'; U.err = /[가-힣]/.test(String((e && e.message) || '')) ? e.message : '파일을 읽지 못했어요. 파일이 열려 있으면 닫고 다시 해 주세요'; upShow();
    });
  }
  /** 시트를 고름 — 다른 시트에 적힌 사용내역을 얹고, 그 시트의 달로 맞춘 뒤 미리 센다. */
  function upSheet(i) {
    var U = UP, s = U.book.sheets[i], m = R.mergePurposes(U.book.sheets, i);
    U.s = i; U.rows = m.rows; U.filled = m.filled; U.c = s.cycle || cyc();
    if (U.step === 'view') upView();      // 다른 시트로 바꿈 — 처음이면 셈이 올 때까지 「읽고 있어요」를 둔다(upReady)
    upDry();
  }
  /** 읽은 것을 처음 보인다 — 셈이 온 때 함께. 먼저 보이면 셈이 오면서 알림이 붙어 휴대폰에서 창이 자란다. 셈이 늦으면(UP_WAIT) 먼저 보인다. */
  var UP_WAIT = 1500;
  function upReady(U) { if (U.step === 'view') return; U.step = 'view'; upView(); }
  /** 명세서 머리에 적힌 기간은 그 달에 넣을 때만 쓴다 — 다른 달을 고르면 그 달의 21일~20일. */
  function upSpan(U) {
    var s = U.book.sheets[U.s], P = R.period(U.c) || {};
    return s.dFrom === 'head' && s.cycle === U.c && s.d0 && s.d1 ? { lo: s.d0, hi: s.d1 } : { lo: P.lo, hi: P.hi };
  }
  function upArgs(U, dry) { var p = upSpan(U); return { p_cycle: U.c, p_d0: p.lo, p_d1: p.hi, p_file: U.name, p_rows: U.rows, p_dry: dry }; }
  function upDry() {
    var U = UP, n = ++U.seq; U.dry = null; U.st = 'dry'; U.err = '';
    if (U.rows.length > (R.MAX_ROWS || 1000)) { U.st = 'bad'; U.stop = true; U.err = '한 번에 ' + n0(R.MAX_ROWS || 1000) + '줄까지 올릴 수 있어요. 파일을 나눠 주세요'; upReady(U); upPaint(); return; }
    if (U.step === 'view') upPaint(); else setTimeout(function () { if (upLive(U, n) && U.step !== 'view') { upReady(U); upPaint(); } }, UP_WAIT);
    // 그 달 줄은 늘 새로 받아 그 답으로만 센다 — 「이 명세서에 없는 줄」을 옛 자료로 세면 두 번 들어간 퀵을 놓친다. 못 받으면(null) 바탕에는 옛 줄이 남아 있으므로 itemsOf 로 세지 않는다
    Promise.all([K.rpc('quick_upload', upArgs(U, true)), K.loadMonth(U.c, true, true)]).then(function (o) {
      if (!upLive(U, n)) return;
      upReady(U);
      var have = o[1], by = {};
      if (!have) { U.st = 'bad'; U.stop = false; U.err = R.short(U.c) + '에 이미 있는 퀵을 확인하지 못했어요. 잠시 후 다시 해 주세요'; upPaint(); return; }
      have.forEach(function (it) { by[it.id] = it; });
      U.dry = o[0]; U.st = 'ok'; U.gone = upGone(U, have); U.out = upOut(U);
      // 이미 있는 줄 가운데 사용내역이 비어 있어 이 파일로 채울 수 있는 것
      U.fill = (o[0].rows || []).filter(function (r) { var it = r.r === 'same' && by[r.id], x = U.rows[r.i]; return it && x && !K.locked(it) && R.blank(it) && !R.blank(x); }).length;
      upPaint();
    }, function (e) { if (!upLive(U, n)) return; upReady(U); U.st = 'bad'; U.stop = false; U.err = upSay(U, e); upPaint(); });
  }
  /** 그 달에 이미 있는데 이 명세서에는 없는 줄 — 취소돼 빠졌거나, 주문번호 없는 명세서에서 값만 고쳐 와 새 줄로 하나 더 들어오는 것(그대로 두면 두 번 센다).
   *  have = 방금 받은 그 달 줄. [{ it 있던 줄, twin 같은 분이 같은 때 부른 새 줄 | null }] — 값만 고친 것으로 보이는 줄부터. */
  function upGone(U, have) {
    var has = {}, fresh = {}, key = function (x) { return String(x.used_at || '').replace('T', ' ').slice(0, 16) + '|' + tight(x.member || ''); };
    (U.dry.rows || []).forEach(function (r) {
      var x = U.rows[r.i], k;
      if (r.id != null) has[r.id] = 1; else if (x) { k = key(x); (fresh[k] = fresh[k] || []).push(x); }
    });
    return have.filter(function (it) { return !has[it.id]; }).map(function (it) { return { it: it, twin: (fresh[key(it)] || []).shift() || null }; })
      .sort(function (a, b) { return (a.twin ? 0 : 1) - (b.twin ? 0 : 1); });
  }
  /** 고른 달(21일~20일) 밖 날짜인 줄의 차례 — 이미 다른 달에 들어 있어 넣지 않을 줄은 뺀다. 모두 달 밖이면 달을 잘못 고른 것이라 다 센다. */
  function upOut(U) {
    var P = R.period(U.c) || {}, r = {}, L = [];
    (U.dry.rows || []).forEach(function (x) { r[x.i] = x.r; });
    U.rows.forEach(function (x, i) { var d = String(x.used_at || '').slice(0, 10); if (d < P.lo || d > P.hi) L.push(i); });
    return L.length === U.rows.length ? L : L.filter(function (i) { return r[i] !== 'other'; });
  }
  /** 창 안의 줄 하나 — 읽은 줄도, 이 명세서에 없는 줄도 같은 모양. out = 달 밖 날짜 · x = 아래에 한 줄 더 */
  function upLi(it, tag, out, x) {
    var p = K.asItem(it);
    return '<div class="kqa-ui"><span class="d' + (out ? ' out' : '') + '">' + esc(R.day(it.used_at)) + '</span><span class="r" title="' + esc(K.routeFull(p)) + '">' + esc(way(p)) + '</span><span class="a">' + esc(won(it.amount)) + '</span>' +
      '<span class="m">' + esc(dash(it.member) || '이름 없음') + '</span><span class="p">' + esc(R.norm(p.purpose || '')) + '</span><span class="s">' + tag + '</span>' + (x ? '<span class="x">' + esc(x) + '</span>' : '') + '</div>';
  }
  /** 서버가 준 「3번째 줄」은 보낸 차례 — 엑셀에 보이는 줄 번호로 바꿔 말한다. */
  function upSay(U, e) {
    var m = /^(\d+)번째 줄/.exec(String((e && e.detail) || '')), at = m && (U.book.sheets[U.s].at || [])[Number(m[1]) - 1];
    if (at) e.detail = e.detail.replace(m[0], '엑셀 ' + at + '번째 줄');
    return K.say(e);
  }
  function upMonths(c) {
    var now = R.current(Date.now()), L = [now], k = now, i;
    for (i = 0; i < 12; i++) { k = R.prev(k); L.push(k); }
    if (L.indexOf(c) < 0) L.push(c);
    return L.sort().reverse();
  }
  function upView() {
    var U = UP, S = U.book.sheets, s = S[U.s], lists = S.map(function (x, i) { return { x: x, i: i }; }).filter(function (o) { return o.x.kind === 'list' && o.x.rows.length; });
    var bad = s.bad || [], st = s.stated, off = st && (st.n !== s.rows.length || Math.round(st.supply) !== Math.round(s.sum));
    $('pBody').innerHTML = '<div class="kqa-w"><div class="kqa-file">' + ic('scan', 18) + '<b title="' + esc(U.name) + '">' + esc(U.name) + '</b>' + fileBtn('다른 파일', 'sm') + '</div>' +
      (lists.length > 1 ? '<div class="kqa-lb">읽을 시트</div><div class="kqa-sh" role="radiogroup" aria-label="읽을 시트">' + lists.map(function (o) {
        return '<label><input type="radio" name="kqaSh" value="' + o.i + '"' + (o.i === U.s ? ' checked' : '') + '><b>' + esc(o.x.name) + '</b>' + (o.x.hidden ? kind('숨긴 시트') : '') + '<span>' + n0(o.x.rows.length) + '줄 · ' + esc(won(o.x.sum)) + '</span></label>';
      }).join('') + '</div>' : '') +
      '<label class="kqa-lb" for="kqaUpC">넣을 달</label><select class="inp kqa-sel1" id="kqaUpC">' + upMonths(U.c).map(function (c) { return '<option value="' + c + '"' + (c === U.c ? ' selected' : '') + '>' + esc(R.label(c) + ' (' + R.span(c) + ')') + '</option>'; }).join('') + '</select>' +
      '<div class="kqa-rd"><div>읽은 줄 <b>' + n0(s.rows.length) + '</b>' + (bad.length ? ', 못 읽은 줄 <b class="bad">' + n0(bad.length) + '</b>' : '') + '</div><span>' + esc(won(s.sum)) + '</span></div>' +
      '<div class="kqa-fx">' + [['add', '새 줄'], ['chg', '바뀐 줄'], ['same', '이미 있는 줄']].map(function (f) { return '<div><span>' + f[1] + '</span><b id="kqaU_' + f[0] + '">–</b></div>'; }).join('') + '</div><div class="kqa-no kqa-msg" id="kqaUpMsg" role="status"></div>' +
      (bad.length ? '<div class="kqa-no warn kqa-bad">' + ic('alert', 16) + '<span>' + ln(['<b>못 읽은 줄 ' + n0(bad.length) + '개는 빠져요.</b>', '엑셀을 고쳐 다시 올리면 들어가요.']) + '<ul>' + bad.slice(0, 5).map(function (b) { return '<li>' + esc(b.say) + '</li>'; }).join('') + '</ul>' +
        (bad.length > 5 ? '<details><summary>나머지 ' + n0(bad.length - 5) + '개 보기</summary><ul>' + bad.slice(5).map(function (b) { return '<li>' + esc(b.say) + '</li>'; }).join('') + '</ul></details>' : '') + '</span></div>' : '') +
      (off ? note('warn', 'alert', ln('명세서 위쪽에 적힌 것과 달라요. 적힌 것은 ' + n0(st.n) + '건 ' + won(st.supply) + ', 읽은 것은 ' + n0(s.rows.length) + '건 ' + won(s.sum) + '이에요.')) : '') +
      (U.filled ? note('', 'edit', '다른 시트에 적힌 사용내역 ' + n0(U.filled) + '건을 함께 넣어요.') : '') +
      '<div id="kqaUpMore"></div><details class="kqa-pv" id="kqaUpPv"><summary>읽은 줄 ' + n0(s.rows.length) + '건 보기</summary><div class="kqa-list" id="kqaUpL"></div></details></div>';
    $('pFoot').innerHTML = foot('<button type="button" class="btn pri" id="kqaUpGo" disabled>올리기</button><button type="button" class="btn" data-close>취소</button>');
  }
  function upCount(d) { return d ? { add: Number(d.added) || 0, chg: Number(d.changed) || 0, same: Number(d.same) || 0, lock: Number(d.locked) || 0, other: Number(d.other) || 0 } : null; }
  function upLock(c) { return '결재에 올라간 ' + n0(c.lock) + '건은 이 명세서와 값이 달라요. 고치지 않고 그대로 둬요.'; }
  var UTAG = { 'new': ['새 줄', 'ok'], changed: ['바뀐 줄', 'warn'], same: ['이미 있음', 'dim'], locked: ['결재에 올라감', 'warn'], other: ['다른 달에 있음', 'dim'] };
  function upPaint() {
    var U = UP, m = $('kqaUpMsg'), b = $('kqaUpGo'); if (!U || !m || !b) return;
    var c = upCount(U.dry), put1 = function (k) { $('kqaU_' + k).textContent = c ? n0(c[k]) : '–'; }, fill = (c && U.fill) || 0, n = c ? c.add + c.chg : 0;
    ['add', 'chg', 'same'].forEach(put1);
    var say = U.st === 'dry' ? [' ', '', 'check'] : U.st === 'bad' ? [C.endDot(U.err), 'bad', 'alert']
      : n ? [(c.add ? n0(c.add) + '건을 새로 넣어요.' : '') + (c.chg ? (c.add ? ' ' : '') + '바뀐 ' + n0(c.chg) + '건은 이 명세서 값으로 고쳐요.' : ''), 'ok', 'check'] : fill ? ['새 줄은 없고, 비어 있던 사용내역 ' + n0(fill) + '건을 채워요.', 'ok', 'check']
      : c.lock ? [upLock(c) + (c.same || c.other ? ' 나머지는 이미 올린 내역이에요.' : ''), 'warn', 'stamp'] : ['모두 이미 올린 내역이에요.', 'warn', 'alert'];      // 올릴 것이 없는 진짜 까닭부터
    m.className = 'kqa-no kqa-msg' + (say[1] ? ' ' + say[1] : '') + (U.st === 'dry' ? ' wait' : ''); m.innerHTML = ic(say[2], 16) + '<span>' + ln(say[0]) + '</span>' + (U.st === 'bad' && !U.stop ? '<button type="button" class="btn sm" data-kqaupre>다시 확인</button>' : '');
    var by = {}; ((U.dry && U.dry.rows) || []).forEach(function (r) { by[r.i] = r; });
    var cs = ((U.dry && U.dry.rows) || []).filter(function (r) { return r.r === 'other' && r.cycle; }).map(function (r) { return r.cycle; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
    var more = $('kqaUpMore'), gone = (c && U.gone) || [], out = (c && U.out) || [], far = {}, tw = gone.filter(function (g) { return g.twin; }).length;
    out.forEach(function (i) { far[i] = 1; });
    more.style.minHeight = U.st === 'dry' ? more.offsetHeight + 'px' : '';      // 다시 세는 동안 자리를 남긴다 — 아래 「읽은 줄 보기」가 올라갔다 내려오지 않게
    more.innerHTML = !c ? '' : (out.length ? note('warn', 'cal', ln('고른 달(' + R.span(U.c) + ')이 아닌 날짜가 ' + n0(out.length) + '건 있어요. 넣을 달이 맞는지 확인해 주세요.'), 'kqaUpOut') : '') +
      (gone.length ? '<div class="kqa-no warn kqa-gone" id="kqaUpGone">' + ic('alert', 16) + '<span>' + ln(R.short(U.c) + '에 이미 있는 ' + n0(gone.length) + '건(' + won(sum(gone.map(function (g) { return g.it; }))) + ')은 이 명세서에 없어요. 나눠 올린 것이면 그대로 두고, 취소된 퀵이면 ' + (n || fill ? '올린 뒤 ' : '') + '목록에서 지워 주세요.' +
        (tw ? ' 그 가운데 ' + n0(tw) + '건은 같은 분이 같은 때 부른 새 줄이 있어요. 요금만 고친 같은 퀵이면 두 번 들어가니 하나만 남겨 주세요.' : '')) + '</span><details class="kqa-pv"><summary>그 ' + n0(gone.length) + '건 보기</summary><div class="kqa-list">' +
        gone.map(function (g) { return upLi(g.it, chip(K.stateOf(g.it)), false, g.twin ? '같은 때 새로 들어올 줄은 ' + won(g.twin.amount) + '이에요.' : ''); }).join('') + '</div></details></div>' : '') +
      (c.lock && (n || fill) ? note('warn', 'stamp', ln(upLock(c))) : '') + (c.other ? note('', 'cal', n0(c.other) + '건은 이미 ' + (cs.length ? esc(cs.map(R.label).join(', ')) : '다른 달') + '에 들어 있어 그대로 둬요.') : '');
    $('kqaUpL').innerHTML = U.rows.map(function (x, i) { var t = by[i] && UTAG[by[i].r]; return upLi(x, t ? '<span class="st ' + t[1] + '">' + t[0] + '</span>' : '', far[i]); }).join('');
    b.textContent = c && c.add ? n0(n) + '건 올리기' : c && c.chg ? '바뀐 ' + n0(c.chg) + '건 올리기' : fill ? '사용내역 ' + n0(fill) + '건 채우기' : '올리기';
    b.disabled = U.st !== 'ok' || !(n || fill);
  }
  function upGo() {
    var U = UP; if (!U || U.st !== 'ok' || $('kqaUpGo').disabled || busy()) return;
    var c = U.c, fill = U.fill || 0;
    lock(true); all('#pBody input,#pBody select').forEach(function (e) { e.disabled = true; });
    sending(K.rpc('quick_upload', upArgs(U, false))).then(function (j) {
      var x = upCount(j), ids = (j.rows || []).filter(function (r) { return r.id != null && (r.r === 'new' || r.r === 'changed'); }).map(function (r) { return r.id; });
      if (UP === U) UP = null;
      var here = live(U.w); shut(U.w);
      C.toast((x.add || x.chg ? [x.add ? n0(x.add) + '건을 올렸어요.' : '', x.chg ? '바뀐 ' + n0(x.chg) + '건을 고쳤어요.' : ''].filter(Boolean).join(' ') : fill ? '사용내역 ' + n0(fill) + '건을 채웠어요.' : (x.same ? n0(x.same) + '건이 ' : '') + '이미 들어 있어요.'));      // 앞서 누른 것이 들어갔는데 답만 끊긴 때
      if (c === cyc() || !here || !onView('ka_items')) return refresh(c === cyc() ? ids : null);
      return K.loadMonth(c, true).then(function () { location.hash = '#/ka_items/' + c; });      // 다른 달에 넣었으면 그 달로 — 그 사이 창을 닫고 딴 일을 하면 데려가지 않는다
    }, function (e) {
      C.toast(C.endDot(upSay(U, e)), true);
      if (live(U.w)) { all('#pBody input,#pBody select').forEach(function (x) { x.disabled = false; }); lock(false); }
    });
  }

  /* ══════════════════ 한 달 엑셀 ══════════════════ */
  function monthXlsx() {
    if (!window.QuickSheet || !window.QuickSheet.monthBytes || !window.Xlsx) { C.toast('엑셀을 만드는 부품을 불러오지 못했어요. 새로고침한 뒤 다시 해 주세요.', true); return; }
    var c = cyc(), P = K.period(c), L = seen(K.itemsOf(c) || []), n = {}, corp = '';
    if (!L.length) { C.toast('이 기간에 담을 퀵 내역이 없어요.', true); return; }
    L.forEach(function (it) { var k = R.norm(it.corp || ''); if (!k || k === '-') return; n[k] = (n[k] || 0) + 1; if (!corp || n[k] > n[corp]) corp = k; });
    try {
      var x = window.QuickSheet.monthBytes({ cycle: c, d0: P.d0, d1: P.d1, corp: corp, rows: L.map(function (it) {
        var w = K.whoOf(it); return Object.assign({}, it, { owner: w ? w.name : '', div: w ? w.div : '', team: w ? w.path : '', st: K.stateOf(it).t, purpose: K.textOf(it) });
      }) }, window.Xlsx);
      C.saveBlob(x.bytes, '퀵_사용내역_' + c + (mgr() ? '_전체' : '') + '.xlsx');
      C.toast('엑셀을 다운로드해요.');
    } catch (e) { console.error('퀵 한 달 엑셀:', e); C.toast('엑셀을 만들지 못했어요. 새로고침한 뒤 다시 해 주세요.', true); }
  }

  /* ══════════════════ 결재 완료 문서(ka_final) — 법인카드 결재 완료 화면과 같은 부품 · 같은 모양 ══════════════════ */
  var FSEL = {};
  /** 받는 문서 한 개 { bytes, file, expect, res } — 바탕이 내놓으면(C.quick.pdfEach) 그것, 아니면 같은 재료로 여기서 만든다. */
  function pdfEach(id) {
    if (K.pdfEach) return K.pdfEach(id);
    var a = K.docById(id);
    if (!a) return Promise.reject(new Error('결재 문서를 찾지 못했어요'));
    return C.fetchAll('/rest/v1/quick_frozen?select=*&approval_id=in.(' + Number(id) + ')').then(function (rows) {
      var f = (rows || [])[0], z = f && f.data;
      if (!z || !Array.isArray(z.items)) throw new Error('상신 때 저장한 자료를 찾지 못했어요');
      var u = a.username, o = C.orgPath(u), q = C.personOf(u), p0 = z.person || {}, sx = K.seqText(a.seq);
      var p = { name: p0.name || q.name || C.nameOf(u), dept: p0.dept || [C.orgName(o), o.unit].filter(Boolean).join(' ') || q.dept || '', position: p0.position || q.position || '' };
      var boxes = C.docBoxes(a, p.name, C.liveSign ? C.liveSign(u) : null, u, true), labels = C.boxLabels(a, true, u);
      var d = { meta: { name: p.name, cycleName: R.label(a.cycle) + ' 퀵 사용내역' + sx, mark: '', docNo: '퀵 결재 #' + a.id + ' · 상신 ' + C.vx.whenText(f.frozen_at || a.submitted_at) + (a.closed_at ? ' · 완료 ' + C.vx.whenText(a.closed_at) : '') },
        person: p, periodLabel: R.label(a.cycle) + ' (' + K.spanOf(z, a.cycle) + ')' + sx, boxes: boxes, boxLabels: labels, items: z.items.map(function (x, i) { return Object.assign({ no: i + 1 }, x); }), total: z.total || R.totals(z.items), sheets: [{ boxes: boxes, boxLabels: labels }] };
      var opt = { doc: { sheets: d.sheets, scans: [], photos: [] }, nImg: 0, verify: null, meta: d.meta, expect: (a.snapshot || {}).supply, expectName: '상신 때 집계한 금액', stat: function () { return ''; },
        file: '퀵_사용내역_' + C.vx.safeName(p.name) + '_' + a.cycle + (Number(a.seq) > 1 ? '_추가' + (a.seq - 1) : '') + '_결재완료.pdf',
        build: function (lib) {
          if (!window.SheetPdf || !window.SheetPdf.buildQuick) throw new Error('문서를 만드는 부품을 불러오지 못했어요. 새로고침한 뒤 다시 해 주세요');
          return window.SheetPdf.buildQuick(d, { PDFLib: lib.PDFLib, fontkit: lib.fontkit, fontRegular: lib.fontRegular, fontBold: lib.fontBold });
        } };
      return C.vx.buildPdf(opt).then(function (res) { return { bytes: res.bytes, file: opt.file, expect: opt.expect, res: res }; });
    });
  }
  if (C.fin && C.fin.reg) C.fin.reg('quick', { sel: function () { return FSEL; }, busy: function () { return false; }, unit: '건', each: true, pdf: pdfEach, ok: function (id) { var a = K.docById(id); return !!a && a.status === 'approved'; } });
  function fact(k, v, sub, hot) { return '<div class="fact"><div class="k">' + k + '</div><div class="v' + (hot ? ' alert' : '') + '">' + v + '</div><div class="sub">' + esc(sub) + '</div></div>'; }
  /** 아직 문서에 들지 않은 줄이 있는 분 [{ w, n, amount, k 'set'|'ask', f 적은 수, rows }] — 다시 상신할 문서(반려 · 회수)는 문서 줄이 말한다. */
  function notYet(rows) {
    var by = {}, out = [];
    rows.forEach(function (it) {
      if (it.org_id == null || it.approval_id != null) return;
      var x = by[it.org_id];
      if (!x) out.push(x = by[it.org_id] = { w: K.whoOf(it), n: 0, amount: 0, f: 0, asked: 0 });
      x.n++; x.amount += Number(it.amount) || 0; if (it.requested_at) x.asked++; if (!R.blank({ purpose: K.textOf(it) })) x.f++;
    });
    return out;
  }
  /** 그 달 결재 문서 — 반려 · 회수 문서는 담긴 줄이 남아 있을 때만. 줄을 모두 지우거나 다른 분으로 바꿨으면 다시 상신할 것이 없다(서버의 quick_doc_plan 도 그런 문서는 치지 않는다). */
  function finDocs() {
    var c = cyc(), held = {};
    (K.itemsOf(c) || []).forEach(function (it) { if (it.approval_id != null) held[it.approval_id] = 1; });
    return K.docsOf(c).filter(function (a) { return held[a.id] || (a.status !== 'rejected' && a.status !== 'withdrawn'); });
  }
  function viewFinal() {
    var title = '결재 완료 문서';
    if (C.isMulti()) return C.singleOnly(title, '퀵');
    var w = K.waitView(title); if (w) return w;
    css();
    var c = cyc(), items = seen(K.itemsOf(c) || []), P = K.period(c), byName = function (x, y) { return C.ownerLabel(x).localeCompare(C.ownerLabel(y), 'ko') || (Number(x.seq) || 1) - (Number(y.seq) || 1) || x.id - y.id; };
    var docs = finDocs().filter(function (a) { return C.orgMatch(a); }).sort(byName), at = function (st) { return docs.filter(function (a) { return a.status === st; }); };
    var done = at('approved'), going = at('submitted'), rej = at('rejected'), wd = at('withdrawn');
    var pre = notYet(items).filter(function (x) { return C.orgMatch(x.w.gone ? '' : asFiler(x.w)); }), free = mgr() ? items.filter(function (it) { return it.org_id == null; }).length : 0;
    // 「상신 전」은 사람 수 — 회수한 문서와 아직 안 올린 줄이 함께 있는 분을 두 번 세지 않는다
    var late = {}, back = {}; wd.forEach(function (a) { late[a.username] = back[a.username] = 1; }); pre.forEach(function (x) { late[x.w.username || 'o:' + x.w.id] = 1; });
    var nLate = Object.keys(late).length, nWd = Object.keys(back).length;
    var who = {}, ok = {}, total = 0; done.forEach(function (a) { who[C.ownerLabel(a)] = 1; ok[a.id] = 1; total += Number((a.snapshot || {}).supply) || 0; });
    Object.keys(FSEL).forEach(function (k) { if (!ok[k]) delete FSEL[k]; });
    var shown = C.prints ? done.filter(function (a) { return C.prints.keep('quick', a); }) : done, prt = C.fin.printed ? C.fin.printed('quick', done) : null;
    var h = C.head(title, C.dnJoin([esc(R.label(c)), '<b>' + esc(K.spanOf(P, c)) + '</b>', '결재가 끝난 퀵 사용내역서를 팀마다 모아 출력해요.']));
    h += '<div class="hero fade"><div class="eyebrow"><span class="dot' + (done.length && !going.length && !rej.length && !wd.length && !pre.length && !free ? ' ok' : '') + '"></span>' + C.dnJoin([esc(R.label(c)), esc(K.spanOf(P, c))].concat(done.length ? [n0(Object.keys(who).length) + '명'] : [])) + '</div>' +
      '<p class="verdict">결재 완료 <em>' + n0(done.length) + '건</em> · ' + esc(won(total)) + '</p><div class="facts">' +
      fact('결재 중', n0(going.length) + '<small>건</small>', '결재자 차례를 기다리는 중', going.length > 0) + fact('반려', n0(rej.length) + '<small>건</small>', '고쳐서 다시 상신해야 함', rej.length > 0) +
      fact('상신 전', n0(nLate) + '<small>명</small>', '받은 퀵이 있는데 상신 전' + (nWd ? '(회수 ' + n0(nWd) + '명 포함)' : ''), nLate > 0) +
      (prt ? fact('출력', n0(prt.p) + '<small>/ ' + n0(prt.n) + '건</small>', prt.n - prt.p ? '미출력 ' + n0(prt.n - prt.p) + '건' : prt.n ? '모두 출력함' : '결재 완료 없음') : '') + '</div></div>';
    if (free) h += '<div class="hpnote kqa-next">' + ic('users', 16) + '<span>사람을 정하지 않은 퀵이 ' + n0(free) + '건 있어요.</span><button type="button" class="btn sm" data-kqago>퀵 관리로 가기</button></div>';
    var unit = function (p) { return (p && (p.unit || p.team)) || '팀 직속'; }, when = function (iso, tail) { var v = ms(iso); return isFinite(v) ? C.md(v) + ' ' + C.hm(v) + ' ' + tail : ''; };
    var sub = function (a) { var u = esc(unit(C.ownerPath(a))), s = K.seqText(a.seq).replace(/^\s*·\s*/, ''); return s ? '<span class="fsub"><span class="fun" title="' + u + '">' + u + '</span><span class="ftl"><i class="dsep" aria-hidden="true"> · </i>' + esc(s) + '</span></span>' : u; };
    var rows = [], base = function (a, o) { var nm = C.ownerLabel(a), sx = K.seqText(a.seq).replace(/^\s*·\s*/, ''); return Object.assign({ id: String(a.id), doc: a, x: a, name: nm, boxLabel: nm + (sx ? ' ' + sx : ''), amt: (a.snapshot || {}).supply, sub: sub(a), menuLabel: nm + ' 님 ' + (sx ? sx + ' ' : '') + '퀵 결재 문서' }, o); };
    shown.forEach(function (a) {
      rows.push(base(a, { sel: true, st: 'ok', acts: '<button type="button" class="btn sm" data-kfzpdf="' + a.id + '">PDF</button><button type="button" class="btn sm fbxl" data-kfzxlsx="' + a.id + '">엑셀</button>',
        menu: [['data-kfzpdf="' + a.id + '"', 'PDF 다운로드', false, 'kph'], ['data-kfzxlsx="' + a.id + '"', '엑셀 다운로드', false, 'kmd'], ['data-appr="reopen" data-kind="quick" data-id="' + a.id + '"', '정정 열기', true]] }));
    });
    going.forEach(function (a) {
      var act = 'data-appr="force_reject" data-kind="quick" data-id="' + a.id + '"';
      rows.push(base(a, { st: 'going', stTxt: '결재 중', stCls: 'warn', st2: when(a.submitted_at, '상신'), acts: '<button type="button" class="btn sm" ' + act + '>관리자 반려</button>', menu: [[act, '관리자 반려', true, 'kph']] }));
    });
    rej.concat(wd).forEach(function (a) { var r = a.status === 'rejected'; rows.push(base(a, { st: r ? 'rej' : 'wd', stTxt: r ? '반려' : '회수', stCls: r ? 'bad' : 'dim', st2: when(a.closed_at || a.submitted_at, r ? '반려' : '회수') })); });
    pre.forEach(function (x) {
      rows.push({ id: 'o:' + x.w.id, x: x.w.gone ? '' : asFiler(x.w), st: 'pre', name: x.w.name, amt: null, cnt: '', stTxt: x.asked ? '상신 전' : '요청 전', stCls: x.asked ? 'warn' : 'dim', sub: esc(unit(x.w)), st2: '', prog2: n0(x.n) + '건 · ' + won(x.amount) + ' · 적음 ' + n0(x.f) + '/' + n0(x.n) });
    });
    h += C.fin.board('quick', { rows: rows, unit: '건', allId: 'kFinAll', tool: done.length > 0, csv: items.length ? '<button type="button" class="btn sm" data-kqax>' + ic('dl', 13) + '한 달 엑셀</button>' : '',
      empty: done.length && !shown.length ? C.blank('출력 안 한 결재 완료 문서가 없어요.', '모두 한 번 이상 출력됐어요. ‘출력 안 한 것만’을 다시 누르면 전체가 보여요.', 'stamp') : C.blank('아직 결재가 끝난 건이 없어요.', '결재가 끝나면 여기에 모여요.', 'stamp') });
    if (done.length && !shown.length && rows.length) h += '<div class="anote">출력 안 한 결재 완료 문서가 없어요. ‘출력 안 한 것만’을 다시 누르면 전체가 보여요.</div>';
    return h + '<div class="anote"><b>PDF 받기</b>는 고른 문서를 한 파일로 묶지 않고 문서마다 따로 받아요(한 번에 ' + n0(window.FinDl ? window.FinDl.MAX : 20) + '건까지). ' +
      '처음 받을 때 브라우저가 여러 파일 받기를 물으면 허용해 주세요. 정정 열기는 줄 끝 ‘⋯’에 있어요.</div>';
  }
  /** 「보는 범위」에서 고를 값 — 그 달 문서와 퀵을 쓴 분들의 자리(계정이 없는 분도). */
  function orgUsers(view) {
    if (view !== 'ka_final') return null;
    var docs = finDocs().filter(function (a) { return !C.scopeDoc || C.scopeDoc(a); }), us = {};
    docs.forEach(function (a) { if (a.username && (!C.inScope || C.inScope(a.username))) us[a.username] = 1; });
    return { label: '퀵을 쓴 사람', list: Object.keys(us), paths: (C.ownerPaths ? C.ownerPaths(docs) : []).concat(notYet(seen(K.itemsOf(cyc()) || [])).filter(function (x) { return !x.w.gone; }).map(function (x) { return { div: x.w.div, team: x.w.team, unit: x.w.unit }; })) };
  }

  /* ══════════════════ 꾸밈 ══════════════════ */
  function css() {
    if ($('kqaCss')) return;
    var s = document.createElement('style'); s.id = 'kqaCss';
    s.textContent = [
      '.kqa-next{align-items:center;margin:0 0 12px;min-height:58px;padding-top:9px;padding-bottom:9px}',
      '.kqa-next svg{margin-top:0}',
      '.kqa-bar{display:flex;align-items:center;gap:8px;margin:0 0 12px}',
      '.kqa-bar .seg{flex:none}',
      '.kqa-q{flex:1 1 200px;min-width:0;max-width:300px;margin-left:auto;height:40px}',
      '.kqa-q input,.kqa-pq input{flex:1;min-width:0;width:100%}',
      '.kqa-t{overflow:clip}',
      '.kqa [hidden],.kqa-w [hidden]{display:none!important}',
      // 줄 · 묶음 머리 · 표 머리 — 같은 칸
      '.kqa-h,.kqa-gh,.kqa-r{display:grid;align-items:center;column-gap:12px;padding-right:16px;grid-template-columns:44px 132px minmax(0,1.2fr) 80px 96px minmax(0,1fr) 104px}',
      '.kqa-t.ro .kqa-h,.kqa-t.ro .kqa-gh,.kqa-t.ro .kqa-r{padding-left:14px;grid-template-columns:132px minmax(0,1.2fr) 80px 96px minmax(0,1fr) 104px}',
      '.kqa-c{display:flex;align-items:center;justify-content:center;align-self:stretch;cursor:pointer;position:relative;z-index:1;margin-right:-12px}',
      '.kqa-c input{width:17px;height:17px;margin:0;cursor:pointer;accent-color:var(--red)}',
      '.kqa-c:has(input:disabled){cursor:default}.kqa-c input:disabled{cursor:default;opacity:.4}',
      '.kqa-c:has(input:focus-visible){outline:2px solid var(--red);outline-offset:-4px;border-radius:var(--r-sm)}.kqa-c input:focus-visible{outline:none}',
      '.kqa-h{min-height:40px;font-size:13px;font-weight:600;color:var(--ink-600);background:var(--surface)}',
      '.kqa-h .n{display:none}',
      '.kqa-ra{text-align:right}',
      '.kqa-ta{display:flex;align-items:center;gap:6px;height:40px;padding:0;border:0;background:none;font:inherit;color:inherit;cursor:pointer;justify-self:start}',
      '.kqa-ta svg,.kqa-tg svg{flex:none;color:var(--ink-500);transition:transform var(--t);transform:rotate(-90deg)}',
      '.kqa-ta[aria-pressed=true] svg,.kqa-g.open .kqa-tg svg{transform:none}',
      '.kqa-g{border-top:1px solid var(--ink-200)}',
      '.kqa-gh{min-height:52px;background:var(--ink-50)}',
      '.kqa-tg{grid-column:span 3;display:flex;align-items:center;gap:6px;min-width:0;align-self:stretch;padding:0;border:0;background:none;font:inherit;text-align:left;cursor:pointer;color:var(--ink-900)}',
      '.kqa-tg .kind{flex:none;font-style:normal;margin-right:2px}',
      '.kqa-tg b{flex:none;max-width:12em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px;font-weight:700}',
      '.kqa-tg .pt{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;color:var(--ink-600)}',
      '.kqa-tg .ct{flex:none;font-size:13px;color:var(--ink-600);font-variant-numeric:tabular-nums}',
      '.kqa-tg:focus-visible,.kqa-ta:focus-visible,.kqa-clr:focus-visible{outline:2px solid var(--red);outline-offset:-2px;border-radius:var(--r-xs)}',
      '.kqa-a{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;font-size:14px;color:var(--ink-900)}',
      '.kqa-gh .kqa-a{font-weight:700}',
      '.kqa-gp{grid-column:span 2;display:flex;align-items:center;justify-content:flex-end;gap:12px;min-width:0;padding-left:12px}',
      '.kqa-gp .tx{flex:1;min-width:0;overflow:hidden;word-break:keep-all;font-size:13px;line-height:1.5;color:var(--ink-600);font-variant-numeric:tabular-nums}',
      '.kqa-gp .tx b{font-weight:600;color:var(--ink-900)}.kqa-gp .pp{display:none}',
      '.kqa-gp .btn{flex:none;min-width:114px;justify-content:center;background:var(--surface)}',
      '.kqa-gn{padding:0 16px 12px 78px;background:var(--ink-50);font-size:13px;line-height:1.5;color:var(--ink-700)}',
      '.kqa-t.ro .kqa-gn{padding-left:36px}',
      '.kqa q,.kqa-w q{quotes:"“" "”";color:var(--ink-900)}',
      '.kqa .kind.bad{color:var(--red-700);border-color:var(--red-100);background:var(--red-50)}',
      '.kqa-gb{display:none}.kqa-g.open .kqa-gb{display:block}',
      '.kqa-r{position:relative;min-height:44px;border-top:1px solid var(--ink-100);font-size:14px;color:var(--ink-900)}',
      '.kqa-r:hover{background:var(--sunken)}.kqa-r.on{background:var(--red-50)}',
      '.kqa-o{position:absolute;inset:0;border:0;background:none;cursor:pointer;padding:0}',
      '.kqa-o:focus-visible{outline:2px solid var(--red);outline-offset:-2px}',
      '.kqa-r>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.kqa-r .d{padding-left:22px;font-variant-numeric:tabular-nums}.kqa-r .d i{font-style:normal;color:var(--ink-600)}',
      '.kqa-r .p,.kqa-h .p{padding-left:12px}.kqa-r .p{color:var(--ink-700)}.kqa-r .p.no{color:var(--ink-500)}',
      // 고른 줄 막대 — 자리를 늘 비워 두어 고를 때 아무것도 움직이지 않는다
      '.kqa-sel{position:sticky;bottom:calc(12px + var(--sab));z-index:5;display:flex;align-items:center;gap:8px;margin-top:12px;padding:10px 12px 10px 16px;background:var(--surface);border:1px solid var(--ink-200);border-radius:var(--r);box-shadow:var(--pop);visibility:hidden}',
      '.kqa-sel.on{visibility:visible}.kqa-sel:not(.on) *{transition:none}',      // 단추만 0.13초 늦게 사라지지 않게(본체 .btn 은 모든 꾸밈을 천천히 바꾼다)
      '.kqa-sn{flex:1;min-width:0;font-size:14px;color:var(--ink-900);font-variant-numeric:tabular-nums}.kqa-sn b{font-weight:700}',
      '.kqa-clr{height:32px;padding:0 6px;border:0;background:none;font:inherit;font-size:13px;font-weight:600;color:var(--ink-600);cursor:pointer;white-space:nowrap}.kqa-clr:hover{color:var(--ink-900)}',
      // 창 안
      '.kqa-w{padding-top:12px}',
      '.kqa-p,.kqa-no>span,.kqa-hint,.kqa-gn,.kqa-next>span,.kqa-w .kv .v{word-break:keep-all;overflow-wrap:anywhere;text-wrap:pretty}.kqa-ln{display:inline-block}.kqa-p{margin:0 0 12px;font-size:14px;line-height:1.6;color:var(--ink-700)}.kqa-p b{color:var(--ink-900);font-weight:600}',
      '.kqa-no{display:flex;gap:8px;align-items:flex-start;margin:0 0 12px;padding:10px 12px;border-radius:var(--r-sm);background:var(--sunken);font-size:13px;line-height:1.6;color:var(--ink-700)}',
      '.kqa-no svg{flex:none;margin-top:2px}.kqa-no b{font-weight:600;color:inherit}',
      '.kqa-no.warn{background:var(--warn-50);color:var(--warn)}.kqa-no.bad{background:var(--red-50);color:var(--red-700)}.kqa-no.ok{background:var(--ok-50);color:var(--ok)}',
      '.kqa-lb{display:block;margin:0 0 6px;font-size:13px;font-weight:600;color:var(--ink-700)}',
      '.kqa-pq{display:flex;height:40px;margin-bottom:8px}',
      '.kqa-cand{border:1px solid var(--ink-200);border-radius:var(--r-sm);overflow:hidden;margin-bottom:16px}',
      '.kqa-cand.big{height:clamp(200px,calc(100dvh - 470px),440px);overflow-y:auto;overscroll-behavior:contain;margin-bottom:12px}',
      '.kqa-cand .acand-i{min-height:44px}.kqa-cand .acand-i[aria-checked=true]{background:var(--red-50)}.kqa-cand .acand-i[aria-checked=true] b{font-weight:700}',
      '.kqa-cand .acand-i span{font-size:13px;color:var(--ink-600)}',
      '.kqa-cand .acand-i .kind{flex:none;font-style:normal}',
      '.kqa-cand .acand-i em{flex:none;display:flex;color:var(--red);visibility:hidden}.kqa-cand .acand-i[aria-checked=true] em{visibility:visible}',
      '.kqa-cand .acand-i:focus-visible{outline:2px solid var(--red);outline-offset:-2px}',
      '.kqa-more{padding:12px;font-size:13px;color:var(--ink-600);text-align:center}',
      '.kqa-hint{min-height:64px;font-size:13px;line-height:1.6;color:var(--ink-700)}.kqa-hint b{color:var(--ink-900);font-weight:700}.kqa-hint p{margin:0;color:var(--ink-600)}',
      '.kqa-list{border:1px solid var(--ink-200);border-radius:var(--r-sm);overflow:hidden}',
      '.kqa-br{display:grid;grid-template-columns:20px minmax(0,1fr) auto;column-gap:10px;row-gap:2px;align-items:center;padding:10px 12px;border-top:1px solid var(--ink-100);font-size:14px;cursor:pointer}',
      '.kqa-br:first-child{border-top:0}.kqa-br.no{grid-template-columns:minmax(0,1fr) auto;cursor:default}',
      '.kqa-br input{grid-row:1 / span 2;width:17px;height:17px;margin:0;accent-color:var(--red)}',
      // 소속만 줄어들고 이름 · 「가입 전」 표시는 늘 보인다
      '.kqa-br .t,.kqa-br .u{display:flex;align-items:center;gap:6px;min-width:0;white-space:nowrap}.kqa-br .t b{flex:none;font-weight:600;color:var(--ink-900)}.kqa-br .t .dim,.kqa-br .u .x{min-width:0;overflow:hidden;text-overflow:ellipsis}.kqa-br .kind{flex:none}',
      '.kqa-br .u,.kqa-br .v{font-size:13px;color:var(--ink-600)}.kqa-br i{font-style:normal}.kqa-br.no .u{display:block;grid-column:1 / -1;white-space:normal}',
      '.kqa-bm{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--ink-900);font-weight:600}.kqa-br .v{text-align:right;font-variant-numeric:tabular-nums}',
      '.kqa-mi{display:grid;grid-template-columns:76px minmax(0,1fr) auto;gap:10px;align-items:center;min-height:38px;padding:0 12px;border-top:1px solid var(--ink-100);font-size:13px;color:var(--ink-700)}.kqa-mi:first-child{border-top:0}',
      '.kqa-mi .r{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink-900)}.kqa-mi .a{text-align:right;font-variant-numeric:tabular-nums;color:var(--ink-900)}',
      // 작성 요청 창
      '.kqa-due{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;column-gap:12px;margin-bottom:14px}.kqa-due .kqa-lb,.kqa-due1{grid-column:1 / -1}.kqa-due1{margin:4px 0 0;font-size:13px;line-height:1.5;color:var(--ink-600);word-break:keep-all}.kqa-due .inp{width:164px;height:40px;padding:0 11px}',
      '#kqaDueT{display:flex;align-items:center;min-height:42px;font-size:13px;line-height:1.5;color:var(--ink-600);word-break:keep-all}#kqaDueT.bad{color:var(--red-700)}',
      '.kqa-lh{display:flex;align-items:center;justify-content:space-between;min-height:36px;padding:0 13px;font-size:13px;color:var(--ink-600);font-variant-numeric:tabular-nums}.kqa-lh label{display:inline-flex;align-items:center;gap:13px;font-weight:600;color:var(--ink-700);cursor:pointer}.kqa-lh input{width:17px;height:17px;margin:0;accent-color:var(--red)}',
      '.kqa-br .how{display:block;grid-column:2 / -1;white-space:normal;word-break:keep-all;line-height:1.6;min-height:1.6em}.kqa-br .how.ok{color:var(--ok)}.kqa-br .how.warn{color:var(--warn)}.kqa-br .how.bad{color:var(--red-700)}.kqa-br:has(input:disabled){cursor:default}.kqa-br:has(input:disabled) .t{opacity:.75}',
      '.kqa-list+.kqa-msg{margin-top:12px}.kqa-msg{min-height:62px;align-items:center}.kqa-msg svg{margin-top:0}.kqa-msg>span{flex:1;min-width:0;white-space:pre-line}.kqa-msg .btn{flex:none}.kqa-msg.wait svg{visibility:hidden}',
      '.kqa-pv summary{display:flex;align-items:center;gap:9px;min-height:40px;font-size:13px;font-weight:600;color:var(--ink-700);cursor:pointer;list-style:none}.kqa-pv summary::-webkit-details-marker{display:none}.kqa-pv summary::before{content:"";width:6px;height:6px;margin:0 3px;border-right:1.5px solid;border-bottom:1.5px solid;transform:rotate(-45deg);transition:transform var(--t)}.kqa-pv[open] summary::before{transform:rotate(45deg) translate(-1px,-1px)}',
      '.kqa-pv summary:focus-visible{outline:2px solid var(--red);outline-offset:-2px;border-radius:var(--r-xs)}',
      '.kqa-pv pre{margin:0 0 14px;padding:12px;border-radius:var(--r-sm);background:var(--sunken);font:inherit;font-size:13px;line-height:1.6;color:var(--ink-900);white-space:pre-wrap;overflow-wrap:anywhere}.kqa-pv .kqa-list{margin-bottom:12px}',
      // 줄 자세히
      '.kqa-dt{display:flex;align-items:center;justify-content:space-between;margin:0 0 14px}.kqa-dt b{font-size:20px;font-weight:800;color:var(--ink-900);font-variant-numeric:tabular-nums}.kqa-dt .st{font-size:14px}',
      '.kqa-w textarea.inp{display:block;resize:vertical;min-height:84px;line-height:1.6}.kqa-cnt{display:flex;justify-content:space-between;margin:6px 0 6px;font-size:12px;color:var(--ink-600);font-variant-numeric:tabular-nums}',
      '.kqa-tx{margin:0 0 8px;padding:11px 12px;border-radius:var(--r-sm);background:var(--sunken);font-size:14px;line-height:1.6;color:var(--ink-900);white-space:pre-wrap;overflow-wrap:anywhere}.kqa-tx.no{color:var(--ink-600)}',
      '.kqa-w .kv .st{align-items:baseline}.kqa-w .kv .st::before{align-self:center}.kqa-w .kv{align-items:baseline;font-size:14px;line-height:1.5}.kqa-w .kv .v{position:relative;color:var(--ink-900)}.kqa-w .kv .v b{font-weight:600}.kqa-w .kv .kind{font-style:normal}.kqa-w .kv .v:has(.kqa-chg){padding-right:116px}.kqa-w .kv .kqa-chg{position:absolute;right:0;top:50%;transform:translateY(-50%)}',
      // 올리기
      '.kqa-first .drop{padding-top:44px;padding-bottom:44px}.kqa-first .drop .btn,.kqa-w .drop .btn{margin-top:16px}',
      '.kqa-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:12px 0 0;padding:0;list-style:none}.kqa-steps li{display:flex;gap:12px;padding:16px;border:1px solid var(--ink-200);border-radius:var(--r);background:var(--surface)}',
      '.kqa-steps i{flex:none;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--ink-100);font-style:normal;font-size:13px;font-weight:700;color:var(--ink-700)}.kqa-steps b{display:block;font-size:14px;font-weight:700;line-height:1.7;color:var(--ink-900)}.kqa-steps span{display:block;font-size:13px;line-height:1.6;color:var(--ink-600);word-break:keep-all}',
      '.kqa-file{display:flex;align-items:center;gap:8px;margin:0 0 16px;padding:6px 6px 6px 12px;border:1px solid var(--ink-200);border-radius:var(--r-sm)}.kqa-file>svg{flex:none;color:var(--ink-500)}.kqa-file b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;font-weight:600;color:var(--ink-900)}.kqa-file .btn{flex:none}',
      '.kqa-sh{margin:0 0 16px;border:1px solid var(--ink-200);border-radius:var(--r-sm);overflow:hidden}.kqa-sh label{display:flex;align-items:center;gap:9px;min-height:44px;padding:0 12px;border-top:1px solid var(--ink-100);font-size:14px;cursor:pointer}.kqa-sh label:first-child{border-top:0}.kqa-sh input{flex:none;width:17px;height:17px;margin:0;accent-color:var(--red)}.kqa-sh b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;color:var(--ink-900)}.kqa-sh .kind{flex:none;font-style:normal}.kqa-sh span{flex:none;margin-left:auto;font-size:13px;color:var(--ink-600);font-variant-numeric:tabular-nums}',
      '.kqa-sel1{height:42px;padding:0 11px}',
      '.kqa-rd{display:flex;align-items:baseline;justify-content:space-between;margin:18px 0 8px;font-size:14px;color:var(--ink-700);font-variant-numeric:tabular-nums}.kqa-rd b{font-weight:700;color:var(--ink-900)}.kqa-rd .bad{color:var(--red-700)}.kqa-rd span{font-weight:700;color:var(--ink-900)}',
      '.kqa-fx{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:0 0 12px;border:1px solid var(--ink-200);border-radius:var(--r-sm)}.kqa-fx div{padding:10px 12px;border-left:1px solid var(--ink-100)}.kqa-fx div:first-child{border-left:0}.kqa-fx span{display:block;font-size:13px;color:var(--ink-600)}.kqa-fx b{font-size:20px;font-weight:800;line-height:1.4;color:var(--ink-900);font-variant-numeric:tabular-nums}',
      '.kqa-bad ul{margin:6px 0 0;padding:0 0 0 16px}.kqa-bad summary{margin-top:6px;font-weight:600;cursor:pointer}',
      '.kqa-ui{display:grid;grid-template-columns:76px minmax(0,1fr) auto;column-gap:10px;row-gap:2px;align-items:center;padding:9px 12px;border-top:1px solid var(--ink-100);font-size:13px;color:var(--ink-700);font-variant-numeric:tabular-nums}.kqa-ui:first-child{border-top:0}.kqa-ui>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.kqa-ui .r,.kqa-ui .a{color:var(--ink-900)}.kqa-ui .a,.kqa-ui .s{text-align:right}.kqa-ui .m,.kqa-ui .p{color:var(--ink-600)}.kqa-ui .d.out,.kqa-ui .x{color:var(--warn)}.kqa-ui .x{grid-column:1 / -1;white-space:normal;word-break:keep-all}',
      // 이 명세서에 없는 줄 — 노란 상자 안에서 펼친다(「그 n건 보기」의 글이 위 글과 같은 자리에서 시작)
      '#kqaUpMore{display:flow-root}.kqa-gone{display:grid;grid-template-columns:16px minmax(0,1fr);padding-bottom:2px}.kqa-gone .kqa-pv{grid-column:1 / -1;margin-top:-8px}.kqa-gone summary{gap:8px;color:inherit}.kqa-gone summary::before{margin:0 5px}.kqa-gone .kqa-list{margin:0 0 10px;background:var(--surface)}',
      // 좁은 PC · 태블릿 — 줄마다 두 줄
      '@media (max-width:1199px){',
      '.kqa-bar{flex-wrap:wrap}.kqa-bar .seg{flex:1 1 100%}.kqa-bar .seg button{flex:1 1 auto;justify-content:center;text-align:center}.kqa-q{flex:1 1 240px;max-width:none}',
      '.kqa-h{grid-template-columns:44px minmax(0,1fr) auto}.kqa-h .w{display:none}.kqa-h .n{display:inline}.kqa-h .kqa-c{grid-column:1 / span 2;justify-self:start;justify-content:flex-start;margin-right:0;padding:0 8px 0 19.5px;gap:19.5px}.kqa-h .kqa-ta{grid-column:-2;justify-self:end}',
      '.kqa-gh{grid-template-columns:44px minmax(0,1fr) minmax(0,auto) 92px}.kqa-tg{grid-column:auto}.kqa-gp{grid-column:auto;padding-left:0}.kqa-gp .tx{text-align:right}.kqa-gp .dnl{justify-content:flex-end}.kqa-gh .kqa-a{order:1}',
      '.kqa-r{grid-template-columns:44px 118px 84px minmax(0,1fr) auto;row-gap:2px;padding-top:9px;padding-bottom:9px}.kqa-r .kqa-c{grid-row:1 / span 2}',
      '.kqa-t.ro .kqa-h{grid-template-columns:minmax(0,1fr)}.kqa-t.ro .kqa-ta{grid-column:1;justify-self:start}.kqa-t.ro .kqa-gh{grid-template-columns:minmax(0,1fr) minmax(0,auto) 92px}.kqa-t.ro .kqa-r{grid-template-columns:118px 84px minmax(0,1fr) auto}',
      '.kqa-r .r{order:1;grid-column:span 3;font-weight:500;padding-left:22px}.kqa-r .a{order:2}.kqa-r .d{order:3;padding-left:22px;margin-right:-22px}.kqa-r .m{order:4;padding-left:22px;margin-right:-22px}.kqa-r .p{order:5;padding-left:22px}.kqa-r .s{order:6;justify-self:end}',
      '.kqa-r .d,.kqa-r .m,.kqa-r .p{font-size:13px}',
      '}',
      // 더 좁은 태블릿 · 휴대폰 — 묶음 머리도 두 줄
      '@media (max-width:760px){',
      '.kqa-gh{grid-template-columns:44px minmax(0,1fr) auto;row-gap:4px;padding-top:10px;padding-bottom:10px}.kqa-gh .kqa-c{grid-row:1 / span 2}.kqa-tg{position:relative;min-height:28px}.kqa-tg::after{content:"";position:absolute;inset:-10px 0 -6px}.kqa-gp .btn{position:relative}.kqa-tg b{flex:0 1 auto;min-width:0}.kqa-tg .pt{flex-shrink:20}.kqa-gh .kqa-a{order:0}.kqa-gp{grid-column:2 / -1;padding-left:22px}.kqa-gp .tx{text-align:left}.kqa-gp .dnl{justify-content:flex-start}',
      '.kqa-t:not(.ro) .kqa-g[data-k=wait] .kqa-gp{min-height:38px}',      // 오늘 알려서 단추가 없는 분도 같은 높이(단추 높이) — 알림 기록이 늦게 와 단추가 바뀌어도 아래가 움직이지 않는다
      '.kqa-t.ro .kqa-gh{grid-template-columns:minmax(0,1fr) auto}.kqa-t.ro .kqa-gp{grid-column:1 / -1}',
      '}',
      '@media (max-width:900px){.kqa-pv summary{min-height:44px}.kqa-steps{grid-template-columns:minmax(0,1fr)}.kqa-lh input,.kqa-sh input{width:20px;height:20px}.kqa-br{grid-template-columns:22px minmax(0,1fr) auto}.kqa-lh label{gap:12px}.kqa-h .kqa-c{padding-left:18px;gap:18px}.kqa-c input{width:20px;height:20px}.kqa-cand.big{height:clamp(176px,calc(92dvh - 430px),400px)}.kqa-br input{width:20px;height:20px}}',
      '@media (min-width:601px){.kqa-br .x .dnl,.kqa-br .x .dn,.kqa-br .x .dn>span{display:inline;margin:0;white-space:nowrap}.kqa-br .x .dsep{position:static;margin:0}}',
      // 휴대폰 — 줄마다 세 줄, 글이 자르지 않고 두 줄까지
      '@media (max-width:600px){',
      '.kqa-next{flex-wrap:wrap}.kqa-next>span{flex:1 1 calc(100% - 30px)}.kqa-next>.btn{flex:1 1 100%;margin-left:0;justify-content:center}',
      '.kqa-bar .seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.kqa-bar .seg button{padding:7px 2px}.kqa-q{flex:1 1 100%;height:44px}.kqa-bar>.btn{flex:1 1 100%;justify-content:center}',
      '.kqa-h,.kqa-gh,.kqa-r{column-gap:8px;padding-right:12px}.kqa-c{margin-right:-8px}.kqa-h .kqa-c{padding-left:16px;gap:16px}',
      '.kqa-t:not(.ro) .kqa-g[data-k=wait] .kqa-gp{min-height:44px}.kqa-gp{padding-left:0;gap:8px}.kqa-gp .btn{min-width:110px;padding-left:0;padding-right:0}.kqa-gn{padding-left:52px;padding-right:12px}.kqa-t.ro .kqa-gn{padding-left:14px}',
      '.kqa-tg .pt{display:none}.kqa-gp .tx>span{display:block}.kqa-gp .pp{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.kqa-gp .tx>span:empty{display:none}',
      '.kqa-r{grid-template-columns:44px auto minmax(0,1fr) auto;padding-top:11px;padding-bottom:11px;row-gap:3px}.kqa-r .kqa-c{grid-row:1 / span 3}',
      '.kqa-t.ro .kqa-r{grid-template-columns:auto minmax(0,1fr) auto}',
      '.kqa-r .d{order:1;padding-left:0;margin-right:0}.kqa-r .m{order:2;padding-left:0;margin-right:0;color:var(--ink-600)}.kqa-r .a{order:3;font-weight:600}.kqa-r .r{order:4;grid-column:span 3;padding-left:0;font-size:15px;line-height:1.5;white-space:normal;word-break:keep-all}.kqa-r .p{order:5;grid-column:span 2;padding-left:0}.kqa-r .s{order:6}',
      '.kqa-sel{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 8px;padding:6px 12px 10px}.kqa-sn{grid-column:1 / span 2;line-height:1.4}.kqa-clr{order:1;height:44px;justify-self:end;padding:0}.kqa-sel .btn{order:2;padding:0;justify-content:center}',
      '.kqa-pq{height:44px}.kqa-br{padding:11px 12px}',
      // 한 번에 정하기 — 누구로 정하는지가 가려지지 않게 이름(과 「가입 전」) 아래 줄에 소속을 다 적는다(넓은 화면은 한 줄 · 「…」)
      '.kqa-br .u:has(.x){flex-wrap:wrap;align-items:baseline}.kqa-br .u>i{flex:0 0 13px}.kqa-br .x,.kqa-br .x .dnl{display:contents}.kqa-br .x .dsep{display:none}.kqa-br .x .dn{order:1;margin:0;min-width:0;white-space:normal;word-break:keep-all;overflow-wrap:anywhere}.kqa-br .u .kind{order:2}.kqa-br .x .dn+.dn{order:3;flex:0 0 100%;padding-left:19px}.kqa-br .u:has(.x),.kqa-br .u+.v{align-self:baseline}',
      // 창 안의 줄도 목록처럼 세 줄 — 도착지가 잘리지 않게
      '.kqa-ui{grid-template-columns:auto minmax(0,1fr) auto;column-gap:8px;row-gap:3px;padding:10px 12px}.kqa-ui .d{order:1}.kqa-ui .m{order:2}.kqa-ui .a{order:3}.kqa-ui .r{order:4;grid-column:1 / -1;white-space:normal;word-break:keep-all;font-size:14px}.kqa-ui .p{order:5;grid-column:span 2}.kqa-ui .s{order:6}.kqa-ui .x{order:7}',
      '.kqa-mi .r{padding:8px 0;white-space:normal;word-break:keep-all}',
      '}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ══════════════════ 누르기 ══════════════════ */
  document.addEventListener('click', function (e) {
    var t = e.target, el, i;
    if (!t || !t.closest) return;
    var on = function (s) { el = t.closest(s); return !!el && !el.disabled; };
    if (onView('ka_items') && t.closest('.kqa')) {
      if (on('[data-kqaf]')) { F = el.dataset.kqaf; steady(sync); return; }
      if (on('[data-kqareset]')) { F = 'all'; Q = ''; $('kqaQ').value = ''; steady(sync); return; }
      if (on('[data-kqatog]')) { i = GR[Number(el.dataset.kqatog)]; OPEN[cyc() + '|' + i.k] = !el.closest('.kqa-g').classList.contains('open'); steady(sync); return; }
      if (on('#kqaTa')) { i = el.getAttribute('aria-pressed') !== 'true'; GR.forEach(function (g) { OPEN[cyc() + '|' + g.k] = i; }); steady(sync); return; }
      if (on('[data-kqamine]')) { K.loadMine(true).then(function () { repaint(); if (K.mine() === null) C.toast('서버에 연결하지 못했어요. 잠시 후 다시 해 주세요.', true); }); return; }
      if (on('[data-kqanb]')) { nextGo(el.dataset.kqanb); return; }
      if (on('[data-kqax]')) { monthXlsx(); return; }
      if (on('[data-kqao]')) { openRow(el.dataset.kqao); return; }
      if (!mgr()) return;
      if (on('[data-kqaup]')) { upOpen(); return; }
      if (on('[data-kqareq]')) { openAsk(people(GR, 'set')); return; }
      if (on('[data-kqaask]')) { openAsk([GR[Number(el.dataset.kqaask)]]); return; }
      if (on('[data-kqaagain]')) { openAsk([GR[Number(el.dataset.kqaagain)]], true); return; }
      if (on('[data-kqaclr]')) { SEL = {}; sync(); return; }
      if (on('[data-kqaput]')) { openPick(picked()); return; }
      if (on('[data-kqaoff]')) { openOff(picked()); return; }
      if (on('[data-kqadel]')) { openDel(picked()); return; }
      if (on('[data-kqare]')) { el.disabled = true; refresh(); return; }
      if (on('[data-kqasure]')) { i = GR[Number(el.dataset.kqasure)]; if (i) put(inView(i).map(idOf), i.sug.sure, el); return; }
      if (on('[data-kqapick]')) { openPick(inView(GR[Number(el.dataset.kqapick)])); return; }
      return;
    }
    if (onView('ka_final')) { if (on('[data-kqax]')) { monthXlsx(); return; } if (on('[data-kqago]')) { location.hash = '#/ka_items/' + cyc(); return; } }
    if (!t.closest('#panel')) return;
    if (on('[data-kqareload]')) { location.reload(); return; }
    if (!mgr()) return;
    if (AK && on('[data-kqadry]')) { askDry(); return; }
    if (AK && on('#kqaAskGo')) { askGo(); return; }
    if (UP && on('[data-kqaupre]')) { upDry(); return; }
    if (UP && on('#kqaUpGo')) { upGo(); return; }
    if (DT && on('#kqaPuGo')) { putPurpose(); return; }
    if (DT && on('[data-kqachg]')) { leaveRow(openPick); return; }
    if (DT && on('[data-kqadel1]')) { leaveRow(openDel); return; }
    if (PK && on('[data-kqap]')) { PK.on = el.dataset.kqap; pickPaint(); return; }
    if (PK && on('#kqaPut')) { i = K.orgRow(PK.on); if (i && !busy()) put(PK.ids, i); return; }
    if (on('#kqaBulk')) { runBulk(); return; }
    if (on('#kqaOffGo')) { confirmGo('quick_assign', function (ids) { return { p_ids: ids, p_org_id: null }; }, function (n) { return n0(n) + '건에서 사람을 뺐어요.'; }); return; }
    if (on('#kqaDelGo')) { confirmGo('quick_delete', function (ids) { return { p_ids: ids }; }, function (n) { return n0(n) + '건을 지웠어요.'; }); return; }
  });
  function nextGo(k) {
    var g;
    if (k === 'done') { location.hash = '#/ka_final/' + cyc(); return; }
    if (!mgr()) return;
    if (k === 'back') { g = GR.filter(function (x) { return x.st === 'back'; })[0]; if (g) openPick(g.rows); }
    else if (k === 'sure') openBulk();
    else if (k === 'none') { F = 'need'; steady(sync); }
    else if (k === 'set') openAsk(people(GR, 'set'));
    else if (k === 'wait') openAsk(people(GR, 'wait'), true);
  }
  document.addEventListener('change', function (e) {
    var t = e.target, d = t && t.dataset;
    if (!d) return;
    if (t.id === 'kqaAll' || d.kqag != null || d.kqas != null) {
      if (!mgr() || !EL) return;
      var put1 = function (r) { if (!r.cb || r.cb.disabled || r.el.hidden) return; if (t.checked) SEL[r.it.id] = 1; else delete SEL[r.it.id]; };
      if (d.kqas != null) { if (t.checked) SEL[d.kqas] = 1; else delete SEL[d.kqas]; }
      else EL.g.forEach(function (x) { if (t.id === 'kqaAll' || x.cb === t) x.rows.forEach(put1); });
      sync(); return;
    }
    if (d.kqab != null && BK) { BK.list[Number(d.kqab)].off = !t.checked; bulkPaint(); return; }
    if (d.kqak != null && AK) { AK.list[Number(d.kqak)].off = !t.checked; askPaint(); return; }
    if (t.id === 'kqaAskAll' && AK) { AK.list.forEach(function (x) { if (!x.r || x.r === 'ready') x.off = !t.checked; }); askPaint(); return; }
    if (t.id === 'kqaDue' && AK) { dueSet(t.value, 0); return; }
    if (d.kqafile != null) { var fs = t.files; if (fs && fs.length) { if (t.closest('#panel')) upRead(fs); else upOpen(fs); } setTimeout(function () { t.value = ''; }, 0); return; }      // 비워 두어야 같은 파일을 다시 고를 수 있다
    if (t.name === 'kqaSh' && UP) { upSheet(Number(t.value)); return; }
    if (t.id === 'kqaUpC' && UP) { UP.c = t.value; upDry(); return; }
  });
  /** 마감일을 바꾸면 갈 글이 달라져 미리 보기를 다시 받는다(적는 동안은 잠깐 모았다가). */
  function dueSet(v, wait) {
    var A = AK; if (!A || A.due === v) return;
    A.due = v; A.st = 'dry'; A.slow = false; A.seq++; clearTimeout(A.dm); clearTimeout(A.tm); askPaint();
    A.dm = setTimeout(function () { if (AK === A) askDry(); }, wait);
  }
  document.addEventListener('input', function (e) {
    var t = e.target; if (!t) return;
    if (t.id === 'kqaQ') { Q = t.value; steady(sync); }
    else if (t.id === 'kqaPq' && PK && !e.isComposing) { PK.q = t.value; candPaint(); }
    else if (t.id === 'kqaDue' && AK) dueSet(t.value, 350);
    else if (t.id === 'kqaPu' && DT) { $('kqaPuN').textContent = n0(t.value.length) + '/' + K.MAX_LEN; $('kqaPuGo').disabled = !changed(); }
  });
  document.addEventListener('compositionend', function (e) { if (e.target && e.target.id === 'kqaPq' && PK) { PK.q = e.target.value; candPaint(); } });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.isComposing || !e.target) return;
    if (e.target.id === 'kqaQ') { e.preventDefault(); e.target.blur(); }
    if (e.target.id === 'kqaPq' && PK) { e.preventDefault(); var f = $('kqaCand').querySelector('[data-kqap]'); if (f && R.norm(PK.q)) { PK.on = f.dataset.kqap; pickPaint(); } }
  });

  C.quickAdm = { groupsOf: groupsOf, nextOf: nextOf, counts: counts, stage: stage, dueText: dueText, notYet: notYet };      // 시험용 손잡이
  return { views: { ka_items: viewItems, ka_final: viewFinal }, admin: ['ka_items', 'ka_final'], orgbar: ['ka_final'], orgUsers: orgUsers, dirty: changed };
});
