/* ═══════════════════════════════════════════════════════════════════════════
   drv-quick.js — 퀵 사용내역: 자료 받기 · 사용내역 저장 · 결재함에 주는 것 · 문서 · 받은 사람 화면 (2026-12-29, docs/quick/SPEC.md · WEB.md)
   ---------------------------------------------------------------------------
   · 퀵 회사 거래명세서의 한 줄 = quick_items 한 줄. 담당 사원이 줄마다 사람(조직도 줄)을 정해 요청하면, 받은 분이 「사용내역」(왜 불렀는지)을 적고 자기 결재선으로 상신한다.
   · 본체(driving-app.js)에 붙으면서 C.quick 을 내놓는다 — 담당자 화면(drv-quick-adm.js)과 이 파일의 화면이 같은 자료 · 같은 저장 · 같은 글을 쓴다.
   · 셈(기간 · 합계 · 날짜 글)은 quick-rules.js 하나 — 여기서 다시 세지 않는다. 기간은 'YYYY-MM'(전달 21일 ~ 그달 20일, 연말에도 그대로).
   · 서버에 퀵 표가 아직 없으면(404) 조용히 「퀵 없음」으로 돈다 — 결재함 · 다른 갈래는 그대로.
   ═══════════════════════════════════════════════════════════════════════════ */
(window.DrvExtQ = window.DrvExtQ || []).push(function (C) {
  'use strict';
  var R = window.QuickRules, CR = C.CR || window.CycleRules;
  if (!R || !CR) { console.error('퀵 사용내역: quick-rules.js를 읽지 못해 화면을 붙이지 않아요'); return {}; }
  var $ = C.$, esc = C.esc, ic = C.ic, n0 = C.n0, won = C.won;
  var MY = ['k_month'], ADM = ['ka_items', 'ka_final'], KV = MY.concat(ADM);
  function me() { return C.myName(); }
  function same(a, b) { return a != null && b != null && String(a) === String(b); }
  function cmpS(a, b) { a = String(a == null ? '' : a); b = String(b == null ? '' : b); return a < b ? -1 : a > b ? 1 : 0; }
  function byTime(a, b) { return cmpS(a.used_at, b.used_at) || (Number(a.id) || 0) - (Number(b.id) || 0); }
  function isLive(st) { return st === 'submitted' || st === 'approved'; }
  function here(views) { return (views || KV).indexOf(C.state().VIEW) >= 0; }
  /** 늦게 온 자료로 다시 그리기 — 칸에 쓰는 중이면 본체가 맡아 두었다가 칸을 뗄 때 그린다(버리지 않는다 — 지워진 줄이 화면에 남지 않게). */
  function repaint() { (C.repaintKeep || C.render)(); }

  /* ══════════════════ 서버 ══════════════════ */
  function ask(path, opt) {
    return C.apiRetry(path, opt).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (r.ok) return j;
        var er = new Error(String((j && (j.message || j.error)) || 'HTTP ' + r.status));
        er.status = r.status; er.code = String((j && j.code) || ''); er.detail = String((j && j.details) || '');
        er.server = j && typeof j.error === 'string' && /[가-힣]/.test(j.error) ? j.error : '';      // 서버 함수가 준 우리말 글
        throw er;
      });
    });
  }
  /** DB 함수(quick_upload · quick_assign · quick_delete · quick_fill · quick_mine). 실패면 { status, code, message, detail, server } 를 던진다. */
  function rpc(name, args, opt) { return ask('/rest/v1/rpc/' + name, Object.assign({ method: 'POST', body: JSON.stringify(args || {}) }, opt || {})); }
  /** 결재 서버(approval-act)의 퀵 동작 — quick_request · quick_return. */
  function act(body) { return ask('/functions/v1/approval-act', { method: 'POST', body: JSON.stringify(Object.assign({ kind: 'quick' }, body)) }); }
  var SAY = {
    QUICK_BAD_CYCLE: '기간이 올바르지 않아요', QUICK_BAD_RANGE: '명세서 기간이 올바르지 않아요. 첫날과 끝날을 확인해 주세요',
    QUICK_BAD_ROWS: '올릴 수 없는 줄이 있어요', QUICK_TOO_MANY: '한 번에 ' + n0(R.MAX_ROWS || 1000) + '줄까지 올릴 수 있어요. 파일을 나눠 주세요',
    QUICK_GONE: '그 사이 지워진 내역이에요', QUICK_LOCKED: '결재 중이거나 결재가 끝난 내역이라 바꿀 수 없어요',
    QUICK_NO_PERSON: '조직도에 없는 분이에요. 다시 골라 주세요', QUICK_NOT_MINE: '그 사이 담당이 바뀐 내역이에요',
    QUICK_LONG: '사용내역은 300자까지 적을 수 있어요', NOT_ALLOWED: '퀵 담당자만 할 수 있어요'
  };
  var OUT_SAY = '로그인이 만료됐어요. 다시 로그인해 주세요.';              // 다른 화면들이 쓰는 말 그대로
  /** 오류 → 우리말 한 줄(끝 마침표 없음 — 붙일 때는 C.endDot). */
  function say(e) {
    var m = String((e && e.message) || ''), st = e && e.status;
    if (SAY[m]) return SAY[m] + (m === 'QUICK_BAD_ROWS' && e.detail ? '(' + e.detail + ')' : '');
    if (e && e.server) return e.server.replace(/[.\s]+$/, '');
    if (st === 401 || (e && e.authGone)) return OUT_SAY.slice(0, -1);
    if (st === 403 || (e && e.noPerm)) return '볼 권한이 없어요';
    if (!st || st >= 500) return '서버에 연결하지 못했어요. 잠시 후 다시 해 주세요';
    console.error('퀵 사용내역:', m);
    return '잠시 후 다시 해 주세요';
  }
  function noTable(e) { return !!e && (e.status === 404 || /^HTTP 404\b/.test(String(e.message || ''))); }
  /** 쪽 지문과 함께 받기 — 조용히 새로 받기가 같은 글이면 { same:true }(본체 C.fetchAllSig). */
  function sigAll(path, signal, memo) {
    if (C.fetchAllSig) return C.fetchAllSig(path, { signal: signal, memo: memo || null });
    return C.fetchAll(path).then(function (rows) { return { rows: rows }; });
  }

  /* ══════════════════ 자료 ══════════════════ */
  var OFF = false;                                   // 서버에 퀵 표가 없다(옛 서버) — 다시 묻지 않는다
  var OWNER = '';                                    // 아래 자료의 주인(로그인한 사람)
  //   결재 목록 — 늦게 떠난 받기가 이긴다(LA_SEQ). 조용히 새로 받기는 표를 올리지 않고 떠나, 그 사이 다른 받기가 없었을 때만 넣는다(drv-card.js 와 같은 규칙)
  var DOCS = null, DOCS_SIG = null, DOCS_ERR = false, DOCS_OUT = false, LA_SEQ = 0, LA_DONE = 0, LA_P = null;      // DOCS_OUT = 못 받은 까닭이 로그인이 풀린 것
  var DOC_URL = '/rest/v1/quick_approvals?select=*&order=submitted_at.desc,id.desc';
  //   달마다 — { rows, per(그 달 설정 줄) , pages, pp } · 받는 중 { wait } · 못 받음 { err }. 볼 수 있는 줄은 서버가 거른다(담당자 = 모두 · 받은 분 = 요청된 자기 줄 · 결재자 = 자기 결재선 문서의 줄)
  var MONTH = {}, MO_SEQ = {};
  var MINE = null, MINE_P = null;                    // quick_mine 답 — 이 사람이 퀵과 상관있는가
  function itemsUrl(cyc) { return '/rest/v1/quick_items?select=*&cycle=eq.' + encodeURIComponent(cyc) + '&order=used_at.asc,id.asc'; }
  function perUrl(cyc) { return '/rest/v1/quick_periods?select=*&cycle=eq.' + encodeURIComponent(cyc); }
  function asDocs(rows) { return (rows || []).map(function (a) { a._kind = 'quick'; return a; }); }
  /** 로그인한 사람이 바뀌었으면 앞사람 자료를 비운다. */
  function ownerCheck() {
    if (OWNER === me()) return;
    OWNER = me(); DOCS = null; DOCS_SIG = null; DOCS_ERR = false; LA_SEQ++; LA_DONE = LA_SEQ; LA_P = null;
    MONTH = {}; MINE = null; MINE_P = null; PEND = {}; BAD = {}; LAST = 0; PICK = {}; PIN = null; FZ = {}; FZBAD = {}; SEEN = {}; WROTE = {}; OLD_ASK = {};
  }
  function loadDocs() {
    if (OFF) { DOCS = DOCS || []; return Promise.resolve(); }
    var seq = ++LA_SEQ;
    LA_P = sigAll(DOC_URL).then(function (x) {
      if (seq !== LA_SEQ) return;
      LA_DONE = seq; DOCS = asDocs(x.rows); DOCS_SIG = { pages: x.pages, obj: DOCS }; DOCS_ERR = false;
    }, function (e) {
      if (seq !== LA_SEQ) return;
      LA_DONE = seq; DOCS = DOCS || [];
      if (noTable(e)) OFF = true; else { DOCS_ERR = true; DOCS_OUT = !!(e && e.authGone); }
    });
    return LA_P;
  }
  /** 결재 목록을 안다 — 받았고 마지막 받기가 실패하지 않았다. 모르면 묶인 줄은 잠긴 것으로 본다. */
  function known() { return OFF || (DOCS !== null && !DOCS_ERR && !!DOCS_SIG); }
  /** 그 달 줄 받기. force = 다시 · keep = 받는 동안 지금 줄을 그대로 둔다(화면이 뼈대로 바뀌지 않게 · 못 받으면 지금 줄 그대로). */
  function loadMonth(cyc, force, keep) {
    var old = MONTH[cyc];
    if (OFF) { MONTH[cyc] = { rows: [], per: null }; return Promise.resolve([]); }
    if (!force && old && (old.rows || old.wait)) return old.wait || Promise.resolve(old.rows);
    var seq = MO_SEQ[cyc] = (MO_SEQ[cyc] || 0) + 1, kept = keep && old && old.rows ? old : null;
    var p = Promise.all([sigAll(itemsUrl(cyc)), sigAll(perUrl(cyc))]).then(function (o) {
      var rows = (o[0].rows || []).slice().sort(byTime);
      if (MO_SEQ[cyc] !== seq) return rows;
      MONTH[cyc] = { rows: rows, per: (o[1].rows || [])[0] || null, pages: o[0].pages, pp: o[1].pages };
      prune(cyc);
      return rows;
    }, function (e) {
      if (MO_SEQ[cyc] !== seq) return null;
      if (noTable(e)) { OFF = true; MONTH[cyc] = { rows: [], per: null }; return []; }
      MONTH[cyc] = kept ? { rows: kept.rows, per: kept.per, pages: kept.pages, pp: kept.pp }
        : { err: e && e.authGone ? '로그인이 만료됐어요.' : e && e.noPerm ? '퀵 내역을 볼 권한이 없어요.' : '퀵 내역을 불러오지 못했어요.' };
      return null;
    });
    MONTH[cyc] = kept ? { rows: kept.rows, per: kept.per, pages: kept.pages, pp: kept.pp, wait: p } : { wait: p };
    return p;
  }
  function count(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
  function loadMine(force) {
    if (OFF) return Promise.resolve(null);
    if (MINE_P) return MINE_P;
    if (!force && MINE) return Promise.resolve(MINE);
    var p = MINE_P = rpc('quick_mine').then(function (j) {
      if (MINE_P !== p) return MINE;
      MINE_P = null; MINE = cleanMine(j);
      return MINE;
    }, function (e) {
      if (MINE_P !== p) return MINE;
      MINE_P = null; if (noTable(e)) OFF = true;
      return MINE;                                   // 못 받으면 지난 답 그대로(없으면 null = 모름)
    });
    return p;
  }
  function cleanMine(j) {
    j = j || {};
    var c = function (v) { return R.period(v) ? String(v) : ''; };
    return { manager: j.manager === true, admin: j.admin === true, todo: count(j.todo), todo_cycle: c(j.todo_cycle), due: j.due ? String(j.due).slice(0, 10) : '', asked_at: j.asked_at ? String(j.asked_at) : '',
      mine: count(j.mine), approver: count(j.approver), turn: count(j.turn), unassigned: count(j.unassigned), latest: c(j.latest),
      org_ids: Array.isArray(j.org_ids) ? j.org_ids.map(String) : null };          // 내 조직도 줄(내린 줄도) — 없는 옛 서버면 null
  }
  /** 본체가 전체를 받을 때(loadAll) 같이 — 결재 목록과 「상관있는가」는 늘, 줄은 퀵 화면에 있을 때만. opt.silent = 조용히 다시 받기. */
  function load(soft, opt) {
    var S = C.state();
    if (!S.ME) return null;
    ownerCheck();
    if (opt && opt.silent) return loadQuiet(S, opt);
    if (!soft) { OFF = false; MONTH = {}; }
    var ps = [loadDocs(), loadMine(true)], cyc = S.CYCKEY;
    if (KV.indexOf(S.VIEW) >= 0) ps.push(loadMonth(cyc, !soft));
    return Promise.all(ps).then(function (o) { prune(cyc, true); return o; });
  }
  /** 조용히 다시 받기(본체 navRefresh — 화면을 옮길 때 · 탭으로 돌아올 때). 받는 동안 아무것도 바꾸지 않고, 넣을 때 바뀐 것이 있으면 true. */
  function loadQuiet(S, opt) {
    var cyc = S.CYCKEY, u = me(), sg = opt.signal, x0 = MONTH[cyc], a0 = LA_SEQ, d0 = DOCS, want = KV.indexOf(S.VIEW) >= 0 && !(x0 && x0.wait);
    var am = DOCS_SIG && DOCS_SIG.obj === DOCS ? DOCS_SIG.pages : null;
    if (OFF) return Promise.resolve({ busy: function () { return false; }, commit: function () { return false; } });
    return Promise.all([
      opt.noAppr ? null : sigAll(DOC_URL, sg, am),
      want ? sigAll(itemsUrl(cyc), sg, x0 && x0.rows ? x0.pages : null) : null,
      want ? sigAll(perUrl(cyc), sg, x0 && x0.rows ? x0.pp : null) : null,
      rpc('quick_mine', {}, sg ? { signal: sg } : null).then(cleanMine, function () { return null; })
    ]).then(function (o) {
      return {
        busy: function () { return saving(); },
        commit: function () {
          if (me() !== u || C.state().CYCKEY !== cyc || saving()) return false;
          var ch = false;
          if (o[0] && LA_SEQ === a0 && DOCS === d0) {
            LA_SEQ++; LA_DONE = LA_SEQ;
            if (DOCS_ERR) { DOCS_ERR = false; ch = true; }
            if (!o[0].same) { DOCS = asDocs(o[0].rows); ch = true; }
            DOCS_SIG = { pages: o[0].pages, obj: DOCS };
          }
          if (o[1] && MONTH[cyc] === x0 && !(o[1].same && o[2].same)) {
            MONTH[cyc] = { rows: o[1].same ? x0.rows : (o[1].rows || []).slice().sort(byTime), pages: o[1].pages,
              per: o[2].same ? x0.per : (o[2].rows || [])[0] || null, pp: o[2].pages };
            ch = true;
          }
          if (o[3] && JSON.stringify(o[3]) !== JSON.stringify(MINE)) { MINE = o[3]; ch = true; }
          if (ch) prune(cyc, !!o[0]);
          return ch;
        }
      };
    });
  }
  /** 바꾼 뒤(정하기 · 요청 · 돌려보내기 · 결재) 다시 받기 — 지금 줄은 그대로 둔 채. 다른 달은 다음에 들어갈 때 새로 받는다. */
  function reload(cyc) {
    cyc = cyc || C.state().CYCKEY;
    Object.keys(MONTH).forEach(function (k) { if (k !== cyc && !MONTH[k].wait) delete MONTH[k]; });
    return Promise.all([loadDocs(), loadMonth(cyc, true, true), loadMine(true)]).then(function (o) { prune(cyc, true); return o; });
  }
  /** 받는 중인 것이 모두 끝날 때까지. */
  function settled(cyc, n) {
    var x = MONTH[cyc], w = [];
    if (LA_DONE !== LA_SEQ && LA_P) w.push(LA_P);
    if (x && x.wait) w.push(x.wait);
    if (!w.length || (n || 0) >= 5) return Promise.resolve();
    var again = function () { return settled(cyc, (n || 0) + 1); };
    return Promise.all(w).then(again, again);
  }
  /** 그 달 줄이 있으면 '' · 없으면 그 자리에 보일 화면(뼈대 · 다시 불러오기)을 돌려주고 받으러 간다 — 받으면 그 화면이면 다시 그린다. */
  function waitView(title) {
    var cyc = C.state().CYCKEY, x = MONTH[cyc];
    if (x && x.rows) return '';
    if (x && x.err) {
      return C.head(title) + '<section class="sect"><div class="panel" style="padding:34px 24px;text-align:center">' +
        '<div style="font-weight:700;margin-bottom:6px">' + esc(x.err) + '</div><div class="dim" style="margin-bottom:16px">' + (C.retryHint ? C.retryHint(x.err) : '잠시 후 다시 해 주세요.') + '</div>' +
        '<button class="btn pri" data-kreload>다시 불러오기</button></div></section>';
    }
    if (!(x && x.hooked)) {
      var p = loadMonth(cyc);
      if (MONTH[cyc]) MONTH[cyc].hooked = true;
      p.then(function () { var S = C.state(); if (here() && S.CYCKEY === cyc && S.LOADED) C.render(); });
    }
    return C.head(title) + C.skeleton();
  }

  /* ── 읽는 손잡이 ── */
  function docs() { return DOCS || []; }
  function docById(id) { return id == null ? null : docs().filter(function (a) { return same(a.id, id); })[0] || null; }
  function docsOf(cyc) { return docs().filter(function (a) { return a.cycle === cyc; }); }
  function bySeq(a, b) { return (Number(a.seq) || 1) - (Number(b.seq) || 1) || (Number(a.id) || 0) - (Number(b.id) || 0); }
  function myDocs(cyc) { return docsOf(cyc).filter(function (a) { return a.username === me(); }).sort(bySeq); }
  /** 그 달 받은 줄 모두 — 아직 안 받았으면 null. */
  function itemsOf(cyc) { var x = MONTH[cyc]; return x && x.rows ? x.rows : null; }
  function itemById(id) {
    var ks = Object.keys(MONTH), i, r;
    for (i = 0; i < ks.length; i++) { r = (MONTH[ks[i]].rows || []).filter(function (x) { return same(x.id, id); })[0]; if (r) return r; }
    return null;
  }
  /** { cycle, d0, d1, due } — 그 달 설정 줄. 없으면 21일~20일 · 마감일 없음(''). */
  function period(cyc) {
    var x = MONTH[cyc], p = (x && x.per) || {}, P = R.period(cyc) || {};
    return { cycle: cyc, d0: p.d0 || P.lo || '', d1: p.d1 || P.hi || '', due: p.due || '' };
  }
  function orgRow(id) { return id == null ? null : (C.state().ORG || []).filter(function (o) { return same(o.id, id); })[0] || null; }
  /** 줄을 맡은 분 — { id, name, path 「팀 파트」, div, team, unit, rank, username, joined(가입했는가), gone(조직도에서 빠짐) } · 안 정했으면 null. */
  function whoOf(it) {
    if (!it || it.org_id == null) return null;
    var o = orgRow(it.org_id);
    if (!o) return { id: it.org_id, name: '조직도에서 빠진 분', path: '', div: '', team: '', unit: '', rank: '', username: '', joined: false, gone: true };
    return { id: o.id, name: o.name || '', path: [o.team || o.division, o.unit].filter(Boolean).join(' '), div: o.division || '', team: o.team || '', unit: o.unit || '',
      rank: o.role || o.rank || '', username: o.username || '', joined: !!o.username, gone: false };
  }
  /** 내 조직도 줄 번호 — 서버가 알려 준 것 그대로. 화면이 받는 조직도(ORG)에는 내린 줄이 없어, 팀을 옮긴 분은 옛 줄로 받은 퀵이 안 보이는데 상신에는 들어갔다.
   *  답을 못 받았거나 옛 서버면 조직도에서 찾는다. */
  function myOrgIds() {
    var u = me();
    if (MINE && MINE.org_ids && OWNER === u) return MINE.org_ids;
    return (C.state().ORG || []).filter(function (o) { return !!u && o.username === u; }).map(function (o) { return String(o.id); });
  }
  /** 내 줄(요청받은 줄 + 내 문서에 든 줄, 때 차례) — 아직 안 받았으면 null. */
  function mineOf(cyc) {
    var L = itemsOf(cyc); if (!L) return null;
    var ids = myOrgIds(), u = me();
    return L.filter(function (it) {
      if (it.requested_at && it.org_id != null && ids.indexOf(String(it.org_id)) >= 0) return true;
      var d = docById(it.approval_id); return !!d && d.username === u;
    });
  }
  /** 결재 중 · 결재 완료 문서에 든 줄인가(고칠 수 없다). 결재 목록을 모르거나 볼 수 없는 문서에 묶인 줄도 잠긴 것으로 — 서버가 마지막에 다시 본다. */
  function locked(it) {
    if (!it || it.approval_id == null) return false;
    var d = docById(it.approval_id);
    return d ? isLive(d.status) : true;
  }
  var ST = {
    none: ['사람 정하기 전', 'dim'], back: ['돌려받음', 'bad'], set: ['요청 전', 'dim'], ask: ['작성 전', 'warn'], fill: ['작성함', ''],
    ing: ['결재 중', 'warn'], done: ['결재 완료', 'ok'], rej: ['반려', 'bad'], wd: ['회수', 'dim']
  };
  /** 줄 하나의 지금 — { k, t 글, cls 딱지 색 }. k: none · back · set · ask · fill · ing · done · rej · wd. */
  function stateOf(it) {
    var d = docById(it.approval_id), k;
    if (it.approval_id != null) k = !d || d.status === 'submitted' ? 'ing' : d.status === 'approved' ? 'done' : d.status === 'rejected' ? 'rej' : 'wd';
    else if (it.org_id == null) k = it.returned_at ? 'back' : 'none';
    else k = !it.requested_at ? 'set' : R.blank({ purpose: textOf(it) }) ? 'ask' : 'fill';
    return { k: k, t: ST[k][0], cls: ST[k][1] };
  }
  /** 「 · 추가 N」 — 한 달에 두 번째 문서부터. */
  function seqText(seq) { seq = Number(seq) || 1; return seq > 1 ? ' · 추가 ' + (seq - 1) : ''; }

  /* ── 상신 대상 — 반려 · 회수된 문서(줄이 남은 것)마다 하나, 없으면 새 문서 하나 ──
     아직 문서에 들지 않은 내 줄은 고른 대상에 함께 들어간다(서버 quick.ts 와 같은 규칙). 되살릴 문서가 둘 이상일 때만 고른다(PICK). */
  var PICK = {};
  /** [{ doc 문서 | null, items 줄, own 그 문서에 이미 든 줄 수, seq }] — 줄 · 결재 목록을 모르면 []. */
  function targetsOf(cyc) {
    var L = mineOf(cyc); if (!L || !known()) return [];
    var free = L.filter(function (it) { return it.approval_id == null; }), all = myDocs(cyc);
    var dead = all.filter(function (a) { return !isLive(a.status); }).map(function (a) { return { doc: a, own: L.filter(function (it) { return same(it.approval_id, a.id); }) }; })
      .filter(function (x) { return x.own.length; });
    if (!dead.length) return free.length ? [{ doc: null, items: free, own: 0, seq: all.reduce(function (m, a) { return Math.max(m, Number(a.seq) || 1); }, 0) + 1 }] : [];
    var on = dead.filter(function (x) { return same(x.doc.id, PICK[cyc]); })[0] || dead[0];
    return dead.map(function (x) { return { doc: x.doc, items: (x === on ? x.own.concat(free) : x.own).sort(byTime), own: x.own.length, seq: Number(x.doc.seq) || 1 }; });
  }
  /** 지금 고른 상신 대상 — 없으면 null. */
  function target(cyc) { var T = targetsOf(cyc); return T.filter(function (t) { return t.doc && same(t.doc.id, PICK[cyc]); })[0] || T[0] || null; }
  function pick(cyc, id) { PICK[cyc] = id == null ? '' : String(id); }

  /* ══════════════════ 사용내역 저장 ══════════════════
     적으면 0.8초 뒤 모아서 한 번에 보낸다(quick_fill). 같은 줄을 또 적으면 맨 나중 글만. 보내는 중에 적은 것은 그다음 차례에.
     실패하면 적은 글을 그대로 들고 있다가(BAD) 「다시 저장」으로 보낸다. 한 줄 때문에 묶음이 막히면(지워짐 · 잠김 · 담당 바뀜) 나머지는 따로 보낸다.
     화면은 onSave 로 듣고 자기 표시만 바꾼다 — 다시 그리지 않는다(적는 동안 화면이 움직이지 않게). */
  var PEND = {}, SENT = {}, BAD = {}, BUSY = null, TMR = 0, SENT_AT = 0, LAST = 0, EARS = [];
  var WAIT_MS = 800, SLOW_MS = 600, MAX_LEN = 300, MAX_LINES = 200;
  var LINE_ERR = /^QUICK_(GONE|NOT_MINE|LOCKED|LONG)$/;
  function tell(ids) { var s = saveState(); EARS.slice().forEach(function (f) { try { f(s, ids || []); } catch (e) { console.error('퀵 저장 표시:', e); } }); }
  /** 저장 상태가 바뀔 때 부를 함수 — fn(saveState(), 바뀐 줄 번호들). 돌려주는 함수를 부르면 그만 듣는다. */
  function onSave(fn) { EARS.push(fn); return function () { var i = EARS.indexOf(fn); if (i >= 0) EARS.splice(i, 1); }; }
  function saving() { return !!BUSY || Object.keys(PEND).length > 0; }
  /** { pending 저장 전 · 보내는 중, slow 0.6초 넘게 보내는 중, bad 저장 못 한 줄 수, last 마지막 저장 때(ms) }. */
  function saveState() { return { pending: saving(), slow: !!BUSY && Date.now() - SENT_AT >= SLOW_MS, bad: Object.keys(BAD).length, last: LAST }; }
  /** 화면에 보일 글 — 저장 전 · 보내는 중 · 저장 못 한 글이 있으면 그것, 아니면 서버 글. */
  function textOf(it) {
    var id = String(it && it.id), x = PEND[id] || SENT[id] || BAD[id];
    return x ? x.v : String((it && it.purpose) || '');
  }
  function badOf(id) { var x = BAD[String(id)]; return x ? x.why : ''; }
  /** 사용내역 적기. now = 기다리지 않고 바로(칸을 떠날 때). */
  function edit(id, text, now) {
    id = String(id);
    var it = itemById(id);
    delete BAD[id];
    PEND[id] = { v: String(text == null ? '' : text).slice(0, MAX_LEN), cyc: it ? it.cycle : C.state().CYCKEY };
    clearTimeout(TMR); TMR = setTimeout(flush, now ? 0 : WAIT_MS);
    tell([id]);
  }
  function take() {
    var out = [];
    Object.keys(PEND).slice(0, MAX_LINES).forEach(function (id) { out.push({ id: id, v: PEND[id].v, cyc: PEND[id].cyc }); delete PEND[id]; });
    return out;
  }
  function putFill(list) {
    var body = JSON.stringify({ p_lines: list.map(function (x) { return { id: Number(x.id), purpose: x.v }; }) });
    // keepalive — 페이지를 떠나는 중에 보낸 것도 끝까지 간다(브라우저가 64KB 까지만 받아 준다)
    return ask('/rest/v1/rpc/quick_fill', { method: 'POST', body: body, keepalive: body.length < 15000 });
  }
  function done(list, out) {
    var by = {}; (Array.isArray(out) ? out : []).forEach(function (r) { by[String(r.id)] = r; });
    list.forEach(function (x) {
      var it = itemById(x.id), r = by[x.id];
      if (SENT[x.id] !== x) {                                             // 떠날 때 더 새로 적은 글이 따로 갔다 — 앞 답은 화면에 넣지 않는다
        // 새 글의 답이 벌써 왔으면 앞 글이 서버에 더 늦게 닿아 새 글을 덮었을 수 있다 — 새 글을 한 번 더 보낸다
        if (it && r && !SENT[x.id] && !PEND[x.id] && !BAD[x.id] && r.purpose !== it.purpose) { PEND[x.id] = { v: String(it.purpose || ''), cyc: x.cyc }; it.purpose = r.purpose; }
        return;
      }
      if (it) { it.purpose = r ? r.purpose : R.norm(x.v) || null; it.purpose_at = r ? r.purpose_at : it.purpose_at; it.purpose_by = me(); }
      delete SENT[x.id]; WROTE[x.id] = 1;
    });
    LAST = Date.now();
  }
  function fail(list, e) {
    var why = say(e), out = !!e && (e.status === 401 || !!e.authGone), back = {};
    list.forEach(function (x) {
      if (SENT[x.id] !== x) return;
      delete SENT[x.id];
      if (!PEND[x.id]) BAD[x.id] = { v: x.v, cyc: x.cyc, why: why, out: out };       // 그 사이 더 새로 적은 글이 있으면 그것이 곧 간다 · out = 로그인이 풀렸다
      if (LINE_ERR.test(String((e && e.message) || ''))) back[x.cyc] = 1;
    });
    Object.keys(back).forEach(refreshSoon);
  }
  /** 줄이 지워졌거나 잠겼거나 담당이 바뀌었다 — 그 달 줄과 결재 목록을 조용히 다시 받는다. */
  var RT = {};
  function refreshSoon(cyc) {
    clearTimeout(RT[cyc]);
    RT[cyc] = setTimeout(function () {
      var was = (mineOf(cyc) || []).filter(function (it) { return !locked(it); }).map(function (it) { return String(it.id); });
      reload(cyc).then(function () {
        var left = mineOf(cyc); tell([]);
        if (!here() || C.state().CYCKEY !== cyc) return;
        // 적던 줄이 말없이 사라지지 않게 — 왜 없어졌는지 한 줄로 알린다(받은 사람 화면만)
        if (here(MY) && left && was.some(function (id) { return !left.some(function (it) { return same(it.id, id) && !locked(it); }); })) C.toast('그 사이 바뀐 퀵이 있어 목록을 새로 받았어요.', true);
        repaint();
      });
    }, 150);
  }
  function sendAll(list) {
    return putFill(list).then(function (out) { done(list, out); }, function (e) {
      if (list.length > 1 && LINE_ERR.test(String((e && e.message) || ''))) {
        return list.reduce(function (p, x) {
          return p.then(function () {
            if (SENT[x.id] !== x) return;                                  // 그 사이 더 새 글이 떠났다 — 앞 글을 뒤늦게 다시 보내면 새 글을 덮는다
            return putFill([x]).then(function (out) { done([x], out); }, function (e1) { fail([x], e1); });
          });
        }, Promise.resolve());
      }
      fail(list, e);
    });
  }
  /** 기다리는 글 가운데 보낼 것 — 서버 글과 같으면 보낼 것이 없다(다른 글이 가는 중이면 그래도 보낸다). */
  function due() {
    return take().filter(function (x) { var it = itemById(x.id); return !it || !!SENT[x.id] || String(it.purpose || '') !== x.v; });
  }
  /** 한 묶음을 보낸다. BUSY 는 떠난 것이 모두 끝나야 풀린다 — 상신은 떠날 때 보낸 저장까지 기다린다(기다리지 않으면 옛 글이 문서에 실린다). */
  function launch(list) {
    var ids = list.map(function (x) { SENT[x.id] = x; return x.id; }), slow = setTimeout(function () { tell(ids); }, SLOW_MS + 20);
    SENT_AT = Date.now();
    var p = BUSY = Promise.all([BUSY, sendAll(list)]).then(function () {
      clearTimeout(slow); if (BUSY === p) BUSY = null;
      tell(ids);
      if (!BUSY && !TMR && Object.keys(PEND).length) return flush();           // 뒤에 또 떠난 것이 있으면(BUSY) 그것이 끝날 때
    });
    return p;
  }
  /** 기다리는 글을 지금 보낸다. 보내는 중이면 그것이 끝난 뒤 이어서. */
  function flush() {
    clearTimeout(TMR); TMR = 0;
    if (BUSY) return BUSY;
    var list = due();
    if (!list.length) { tell([]); return Promise.resolve(); }
    return launch(list);
  }
  /** 적은 것이 모두 끝날 때까지 — 저장하지 못한 줄 수. */
  function settle(n) {
    if (BUSY) return BUSY.then(function () { return settle(n); });
    if (!Object.keys(PEND).length || (n || 0) > 50) return Promise.resolve(Object.keys(BAD).length);
    return flush().then(function () { return settle((n || 0) + 1); });
  }
  /** 저장하지 못한 글을 다시 보낸다. */
  function retry() {
    Object.keys(BAD).forEach(function (id) { if (!PEND[id]) PEND[id] = { v: BAD[id].v, cyc: BAD[id].cyc }; delete BAD[id]; });
    tell([]);
    return flush();
  }
  /** 다시 보내도 저장할 수 없는 「저장 못 함」은 지운다 — 다시 받은 달에 없는 줄(지워졌거나 다른 분에게 간 줄) · 결재 중이거나 결재가 끝난 줄(both — 줄과 결재 목록을 둘 다 새로 받은 뒤에만 가린다). */
  function prune(cyc, both) {
    var L = itemsOf(cyc), ch = false; if (!L) return;
    Object.keys(BAD).forEach(function (id) {
      var it = BAD[id].cyc === cyc ? L.filter(function (x) { return same(x.id, id); })[0] : null;
      if (BAD[id].cyc === cyc && (!it || (both && known() && locked(it)))) { delete BAD[id]; ch = true; }
    });
    if (ch) setTimeout(function () { tell([]); }, 0);
  }
  /** 저장하지 못한 줄(ids) 때문에 멈출 때의 글 — 로그인이 풀린 것이면 다른 화면과 같은 말로. */
  function badSay(ids, next) {
    return ids.some(function (id) { return BAD[id] && BAD[id].out; }) ? OUT_SAY : '저장하지 못한 사용내역이 ' + n0(ids.length) + '건 있어요. ' + next;
  }
  // 떠날 때 — 기다리던 글은 바로 보낸다(보내는 중인 것이 있어도). 저장하지 못한 글이 남았어도 떠나기 전에 묻고, 새 판으로 저절로 새로 고치기는 그동안 미룬다
  function leaveSend() {
    clearTimeout(TMR); TMR = 0;
    if (!Object.keys(PEND).length) return;
    var list = due(); if (list.length) launch(list); else tell([]);
  }
  function unsaved() { return saving() || Object.keys(BAD).length > 0; }
  if (C.holdReload) C.holdReload(unsaved);
  window.addEventListener('beforeunload', function (e) { if (unsaved()) { leaveSend(); e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') leaveSend(); });
  window.addEventListener('pagehide', leaveSend);

  /* ══════════════════ 문서(PDF · 엑셀) ══════════════════ */
  /** DB 줄 → 굳힌 줄 꼴(서버 quick.ts frozenItem 과 같게). */
  function frozenItem(it) {
    return { id: it.id, order_no: it.order_no, at: it.used_at, corp: it.corp, dept: it.dept, member: it.member,
      from: { name: it.from_name, company: it.from_company, addr: it.from_addr }, to: { name: it.to_name, company: it.to_company, addr: it.to_addr },
      amount: Number(it.amount) || 0, purpose: textOf(it) };
  }
  var DAY = /^\d{4}-(\d{2})-(\d{2})/;
  /** 상신 때 굳은 명세서 기간 「10.21~11.20」 — 없으면 그 달 기본. */
  function spanOf(d, cyc) {
    var a = DAY.exec(String((d && d.d0) || '')), b = DAY.exec(String((d && d.d1) || ''));
    return a && b ? a[1] + '.' + a[2] + '~' + b[1] + '.' + b[2] : R.span(cyc);
  }
  function docSpan(a) { return spanOf(a.snapshot, a.cycle); }
  function docLong(a) { return R.label(a.cycle) + ' (' + docSpan(a) + ')' + seqText(a.seq); }
  /** 상신 전 내 문서면 법인차 계정이 고른 제출자(조직도 줄) — 그 밖은 null. */
  function filerOf(u, fz) { return !fz && u === me() && C.filerNow ? C.filerNow('quick') : null; }
  function person(u, fz, fr) {
    if (fr && C.filerPerson) return C.filerPerson(fr);
    var p = (fz && fz.person) || {}, o = C.orgPath(u), q = C.personOf(u);
    return { name: p.name || q.name || C.nameOf(u), dept: p.dept || [C.orgName(o), o.unit].filter(Boolean).join(' ') || q.dept || '', position: p.position || q.position || '' };
  }
  /** 문서 모델 — SheetPdf.buildQuick · QuickSheet.docBytes 가 함께 쓴다(WEB.md 「다」). fz = 굳힌 자료(없으면 상신 전 미리보기). */
  function model(u, cyc, items, a, fz, mark, docNo, seq) {
    var fr = filerOf(u, fz), p = person(u, fz, fr), sx = seqText(seq);
    var boxes = C.docBoxes(a, p.name, C.liveSign ? C.liveSign(u) : null, fr || u, !!fz), labels = C.boxLabels(a, !!fz, fr || u);
    return {
      meta: { name: p.name, cycleName: R.label(cyc) + ' 퀵 사용내역' + sx, mark: mark, docNo: docNo }, person: p,
      periodLabel: R.label(cyc) + ' (' + spanOf(fz || period(cyc), cyc) + ')' + sx, boxes: boxes, boxLabels: labels,
      items: items.map(function (x, i) { return Object.assign({ no: i + 1 }, x); }), total: (fz && fz.total) || R.totals(items),
      sheets: [{ boxes: boxes, boxLabels: labels }]        // 본체 fillSigns 가 결재란 서명을 여기에 채운다(같은 객체)
    };
  }
  function pdfOpts(d, o) {
    return Object.assign({
      doc: { sheets: d.sheets, scans: [], photos: [] }, nImg: 0, verify: null, meta: d.meta, expect: d.total.supply, expectName: '화면 합계',
      stat: function (res) { var t = (res && res.totals && res.totals[0]) || {}; return '퀵 사용내역서 ' + n0(t.pages || res.pages || 1) + '장 · ' + n0(d.items.length) + '건'; },
      build: function (lib) {
        if (!window.SheetPdf || !window.SheetPdf.buildQuick) throw new Error('문서를 만드는 부품을 불러오지 못했어요. 새로고침한 뒤 다시 해 주세요.');
        return window.SheetPdf.buildQuick(d, { PDFLib: lib.PDFLib, fontkit: lib.fontkit, fontRegular: lib.fontRegular, fontBold: lib.fontBold });
      }
    }, o);
  }
  /** 상신 전 미리보기 — 지금 줄로. 올릴 것이 없고 문서가 있으면 그 문서(맨 나중 것)로. */
  function pdfMine(cyc) {
    cyc = cyc || C.state().CYCKEY;
    var t = target(cyc), L = myDocs(cyc);
    if (!t) { if (L.length) pdfFrozen(L[L.length - 1].id); else C.toast('이 기간에 담을 퀵 내역이 없어요.', true); return; }
    var d = model(me(), cyc, t.items.map(frozenItem), null, null, 'preview', '상신 전 미리보기 · ' + C.vx.whenText(new Date().toISOString()) + ' 출력', t.seq);
    C.vx.makePdf(pdfOpts(d, { title: 'PDF 미리보기 — 퀵 사용내역', sub: d.person.name + ' · ' + d.periodLabel, file: fileName(d.person.name, cyc, t.seq, '_미리보기', '.pdf') })).catch(function () { });
  }
  function fileName(name, cyc, seq, tail, ext) { return '퀵_사용내역_' + C.vx.safeName(name) + '_' + cyc + (Number(seq) > 1 ? '_추가' + (seq - 1) : '') + tail + ext; }
  var TAIL = { '': '_결재완료', pending: '_결재중', rejected: '_반려', withdrawn: '_회수' };
  //   굳힌 자료(quick_frozen) — 열쇠 = 문서 번호 | 상신 때(다시 상신하면 새로 받는다). 값: 줄 · null(없음). 받는 중 = FZGO · 못 받음 = FZBAD(그때 — 30초 뒤 다시)
  var FZ = {}, FZBAD = {}, FZGO = {};
  function fzKey(a) { return a.id + '|' + (a.submitted_at || ''); }
  function fzData(a) { var f = FZ[fzKey(a)]; return f && f.data && Array.isArray(f.data.items) ? f.data : null; }
  function getFrozen(list) {
    var p = ask('/rest/v1/quick_frozen?select=*&approval_id=in.(' + list.map(function (a) { return a.id; }).join(',') + ')').then(function (rows) {
      var by = {}; (rows || []).forEach(function (x) { by[x.approval_id] = x; });
      list.forEach(function (a) { var k = fzKey(a); FZ[k] = by[a.id] || null; delete FZBAD[k]; delete FZGO[k]; });
      return true;
    }, function () { list.forEach(function (a) { var k = fzKey(a); FZBAD[k] = Date.now(); delete FZGO[k]; }); return false; });
    list.forEach(function (a) { FZGO[fzKey(a)] = p; });
    return p;
  }
  /** 결재함 · 결재 창이 보일 문서들의 줄 — 없는 것만 받고, 다 오면(못 받아도) 다시 그린 뒤 done 을 부른다. */
  function wantFrozen(ids, fin) {
    var now = Date.now(), need = [], wait = [];
    (ids || []).forEach(function (id) {
      var a = docById(id), k = a && fzKey(a);
      if (!a || FZ[k] !== undefined || (FZBAD[k] && now - FZBAD[k] < 30000)) return;
      if (FZGO[k]) { if (wait.indexOf(FZGO[k]) < 0) wait.push(FZGO[k]); } else need.push(a);
    });
    if (need.length) {
      var view = C.state().VIEW;
      wait.push(getFrozen(need).then(function () { if (C.state().VIEW === view) repaint(); }));
    }
    if (fin && wait.length) Promise.all(wait).then(function () { try { fin(); } catch (e) { } });
  }
  function frozenOf(a) {
    var k = fzKey(a);
    if (FZ[k]) return Promise.resolve(FZ[k]);
    return (FZGO[k] || getFrozen([a])).then(function () {
      if (FZBAD[k]) throw new Error('결재 문서를 불러오지 못했어요. 잠시 후 다시 해 주세요.');
      if (!FZ[k]) throw new Error('상신 때 저장한 자료를 찾지 못했어요. 관리자에게 알려 주세요.');
      return FZ[k];
    });
  }
  function frozenModel(a, f) {
    var ok = a.status === 'approved', mark = ok ? '' : a.status === 'submitted' ? 'pending' : a.status === 'rejected' ? 'rejected' : 'withdrawn', d = f.data || {};
    return model(a.username, a.cycle, d.items || [], a, d, mark,
      '퀵 결재 #' + a.id + ' · 상신 ' + C.vx.whenText(f.frozen_at || a.submitted_at) + (ok && a.closed_at ? ' · 완료 ' + C.vx.whenText(a.closed_at) : ''), a.seq);
  }
  function frozenOpts(a, f) {
    var d = frozenModel(a, f), ok = a.status === 'approved';
    return pdfOpts(d, { title: (ok ? '결재 완료 문서' : a.status === 'submitted' ? '결재 문서' : '상신했던 문서') + ' — 퀵 사용내역', sub: d.person.name + ' · ' + docLong(a),
      file: fileName(d.person.name, a.cycle, a.seq, TAIL[d.meta.mark], '.pdf'), expect: (a.snapshot || {}).supply, expectName: '상신 때 집계한 금액',
      prints: ok ? { kind: 'quick', ids: [a.id] } : null });          // 결재 완료본 — 다운로드 · 열기를 누르면 출력 기록
  }
  function oops(e) { C.toast(/[가-힣]/.test(String((e && e.message) || '')) ? e.message : '결재 문서를 불러오지 못했어요. 잠시 후 다시 해 주세요.', true); }
  function pdfFrozen(id) {
    var a = docById(id);
    if (!a) { C.toast('결재 문서를 찾지 못했어요. 새로고침해 주세요.', true); return; }
    frozenOf(a).then(function (f) { C.vx.makePdf(frozenOpts(a, f)).catch(function () { }); }, oops);
  }
  /** 결재함 「문서 보기」 — 같은 재료로 바이트만. */
  function previewBytes(id) {
    var a = docById(id);
    if (!a) return Promise.reject(new Error('noappr'));
    return frozenOf(a).then(function (f) { return C.vx.buildPdf(frozenOpts(a, f)); }).then(function (res) { return res.bytes; });
  }
  function xlsxFrozen(id) {
    var a = docById(id); if (!a) return;
    if (!window.QuickSheet || !window.Xlsx) { C.toast('엑셀을 만드는 부품을 불러오지 못했어요. 새로고침한 뒤 다시 해 주세요.', true); return; }
    frozenOf(a).then(function (f) {
      var d = frozenModel(a, f), x = window.QuickSheet.docBytes(d, window.Xlsx), sum = R.totals(d.items).supply, exp = (a.snapshot || {}).supply;
      C.saveBlob(x.bytes || x, fileName(d.person.name, a.cycle, a.seq, TAIL[d.meta.mark], '.xlsx'));
      if (a.status === 'approved' && C.prints) C.prints.log('quick', a.id, 'xlsx');
      if (exp != null && sum !== Math.round(Number(exp))) C.toast('엑셀 합계 ' + n0(sum) + '원이 상신 때 금액 ' + n0(exp) + '원과 달라요. 관리자에게 알려 주세요.', true);
      else C.toast('엑셀을 다운로드해요.');
    }).catch(oops);
  }

  /* ══════════════════ 결재함 · 결재 창 ══════════════════ */
  /** 어디서 어디로 — 회사 이름이 없으면 주소로. */
  function route(x) { var a = R.place(x.from), b = R.place(x.to); return (a.who || a.addr || '출발지 없음') + ' → ' + (b.who || b.addr || '도착지 없음'); }
  function routeFull(x) {
    var one = function (p) { var q = R.place(p); return [q.who, q.addr].filter(Boolean).join(', '); };
    return '출발: ' + (one(x.from) || '없음') + '\n도착: ' + (one(x.to) || '없음');
  }
  function lineLi(x) {
    return '<li><div class="kbp">' + esc(R.norm(x.purpose) || '사용내역 없음') + '</div><b class="kba">' + won(x.amount) + '</b>' +
      '<div class="kbr" title="' + esc(routeFull(x)) + '">' + esc(route(x)) + '</div>' +
      '<div class="kbm">' + C.dnJoin([R.day(x.at) + ' ' + R.time(x.at), '부른 분 ' + (R.norm(x.member) || '없음')].map(esc)) + '</div></li>';
  }
  /** 결재자가 볼 줄 목록(상신 때 굳힌 것). */
  function brief(a) {
    var k = fzKey(a), d = fzData(a), none = FZ[k] === undefined && !FZBAD[k];
    if (!d) {
      return '<div class="abrief kbrief"><p class="kbw">' + (none ? '퀵 내역을 불러오는 중이에요.'
        : FZBAD[k] ? '퀵 내역을 불러오지 못했어요. ‘PDF 다운로드’로 문서를 열어 확인해 주세요.' : '상신 때 저장한 퀵 내역이 없어요. 관리자에게 알려 주세요.') + '</p></div>';
    }
    var t = d.total || R.totals(d.items);
    return '<div class="abrief kbrief"><ul class="kbl">' + d.items.map(lineLi).join('') + '</ul>' +
      '<div class="kbt"><span>세액 포함 청구금액</span><b>' + won(t.claim) + '</b></div></div>';
  }
  /** 문서 조각 — 줄 목록(own = 상신한 분의 화면이면 빼고) + 출력 딱지 · PDF · 엑셀. */
  function extra(a, own) {
    if (!a) return '';
    css();
    var ok = a.status === 'approved';
    return (own ? '' : brief(a)) + '<div class="aext">' + (ok && C.prints ? C.prints.badge('quick', a) : '') + '<span style="flex:1"></span>' +
      '<button class="btn sm" data-kfzpdf="' + a.id + '">' + ic('dl', 13) + 'PDF 다운로드</button>' +
      (ok ? '<button class="btn sm" data-kfzxlsx="' + a.id + '">' + ic('dl', 13) + '엑셀 다운로드</button>' : '') + '</div>';
  }
  function sumHtml(a) {
    var s = a.snapshot || {}, kv = function (k, v) { return '<div class="kv"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; };
    if (s.supply == null) return '';
    return kv('기간', C.dnJoin([esc(R.label(a.cycle)) + ' <span class="dim">(' + esc(docSpan(a)) + ')</span>'].concat(seqText(a.seq) ? [esc(seqText(a.seq).slice(3))] : []))) +
      kv('합계', '<b style="font-size:15px">' + won(s.supply) + '</b> <span class="dim">' + n0(s.n) + '건</span>') + kv('세액 포함', won(s.claim));
  }
  /** 결재함 표 맨 오른쪽 칸 — 첫 줄 사용내역 · 「외 N건」. */
  function vfText(a) {
    var d = fzData(a), L = d ? d.items : [];
    if (!L.length) return { t: FZ[fzKey(a)] === undefined && !FZBAD[fzKey(a)] ? '' : '—', sub: '' };
    return { t: R.norm(L[0].purpose) || '—', sub: L.length > 1 ? '외 ' + n0(L.length - 1) + '건' : '', title: L.map(function (x) { return R.norm(x.purpose); }).join('\n') };
  }
  var CSS_ON = false;
  function css() {
    if (CSS_ON) return; CSS_ON = true;
    var s = document.createElement('style'); s.id = 'kqCss';
    s.textContent = [
      '.kbl{margin:0;padding:0;list-style:none}',
      '.kbl > li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 16px;padding:10px 14px;border-bottom:1px solid var(--ink-100)}',
      '.kbp{font-size:14px;line-height:1.5;font-weight:600;color:var(--ink-900);overflow-wrap:anywhere}',
      '.kba{font-size:14px;line-height:1.5;font-weight:700;color:var(--ink-900);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}',
      '.kbr,.kbm{grid-column:1 / -1;font-size:13px;line-height:1.5;color:var(--ink-600);overflow-wrap:anywhere}',
      '.kbm{font-variant-numeric:tabular-nums}',
      '.kbt{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:10px 14px;font-size:13px;line-height:1.5;color:var(--ink-600);background:var(--ink-50)}',
      '.kbt b{font-size:14px;line-height:1.5;font-weight:600;color:var(--ink-800);white-space:nowrap;font-variant-numeric:tabular-nums}',
      '.kbw{margin:0;padding:12px 14px;font-size:13px;line-height:1.6;color:var(--ink-600)}',
      /* ── 받은 사람 화면(k_month) — 표 한 벌: 넓은 폭(1200 이상) 여섯 칸 · 가운데(901~1199) 두 층 · 900 이하 줄마다 카드 ──
         적는 칸 68 = 단추 32 + 4 + 32 · 까닭 줄 20 은 늘 비워 둔 자리(적는 동안 · 저장하는 동안 0px) */
      '.kq-grp,.kq-doc{margin:0 0 24px}',
      '.kq-grp > .astrip + .kq-form{margin-top:12px}',
      '.kq-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 16px;padding:16px 20px}',
      '.kq-head h2{margin:0;font-size:17px;line-height:1.5;font-weight:800;letter-spacing:-.02em;color:var(--ink-900)}',
      '.kq-sum,.kq-due{margin:0;font-size:14px;line-height:1.5;color:var(--ink-600);font-variant-numeric:tabular-nums}',
      '.kq-sum{min-width:0}',
      '.kq-due{margin-left:auto;white-space:nowrap}',
      '.kq-due b{font-weight:700;color:var(--ink-900)}',
      '.kq-due span{margin-left:6px;font-weight:700;color:var(--warn)}',
      '.kq-due .bad,.kq-save .bad{color:var(--red)}',
      '.kq-list{margin:0;padding:0;list-style:none}',
      '.kq-th,.kq-row,.kq-tot{display:grid;grid-template-columns:92px minmax(0,1fr) 72px 92px minmax(0,1.35fr) 124px;column-gap:16px;padding:0 20px}',
      '.kq-th{padding-top:9px;padding-bottom:9px;font-size:13px;line-height:1.5;font-weight:700;color:var(--ink-800);background:var(--sunken);border-top:1px solid var(--ink-200);border-bottom:1px solid var(--ink-200)}',
      '.kq-th > :nth-child(4){text-align:right}',
      '.kq-row{padding-top:14px;padding-bottom:2px;border-bottom:1px solid var(--ink-100)}',
      '.kq-list > .kq-row:last-child{border-bottom:0}',
      '.kq-day,.kq-way,.kq-who,.kq-amt{min-width:0;font-size:14px;line-height:1.5;color:var(--ink-800)}',
      '.kq-row > .kq-day,.kq-row > .kq-way,.kq-row > .kq-who,.kq-row > .kq-amt{padding-top:11px}',
      '@media (min-width:1200px){.kq-form .kq-row > .kq-way{padding-bottom:12px}}',          // 이름이 길어 넉 줄이 되어도 줄 금에 붙지 않게
      '.kq-day b,.kq-way b,.kq-who b{font-weight:600;color:var(--ink-900)}',
      '.kq-day,.kq-amt{font-variant-numeric:tabular-nums}',
      '.kq-day b{white-space:nowrap}',
      '.kq-day > span,.kq-way > div{display:block;font-size:13px;color:var(--ink-600)}',
      '.kq-way b{display:block}',
      '.kq-way b > span,.kq-way > div > span{display:inline-block;max-width:100%;vertical-align:top}',
      '.kq-tie{white-space:nowrap}',
      '.kq-who > span{display:none;color:var(--ink-600)}',
      '.kq-who b{font-weight:500;color:var(--ink-800)}',
      '.kq-amt{text-align:right;white-space:nowrap}',
      '.kq-amt b{font-weight:700;color:var(--ink-900)}',
      '.kq-txt{min-width:0}',
      '.kq-txt textarea{display:block;height:68px;line-height:1.7;resize:none;overflow-y:auto}',
      '.kq-txt textarea.need{border-color:var(--red);box-shadow:inset 0 0 0 1px var(--red)}',
      '.kq-txt textarea.need:focus{box-shadow:inset 0 0 0 1px var(--red),0 0 0 3px var(--red-50)}',
      '.kq-txt p{margin:0;font-size:14px;line-height:1.5;color:var(--ink-900);overflow-wrap:anywhere}',
      '.kq-txt .kq-err{height:20px;padding:2px 2px 0;font-size:13px;line-height:1.4;color:var(--red);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.kq-txt .kq-err.by{color:var(--ink-600)}',
      '.kq-act{display:grid;gap:4px;align-content:start}',
      '.kq-act .btn{width:100%;padding:0 6px;justify-content:center}',
      '.kq-off{visibility:hidden;transition:none}',
      '.kq-tot{padding-top:12px;padding-bottom:12px;background:var(--sunken);border-top:1px solid var(--ink-200);font-size:14px;line-height:1.5;color:var(--ink-800)}',
      '.kq-tl{grid-column:1 / span 3;font-weight:600}',
      '.kq-tx{grid-column:5 / -1;color:var(--ink-600);font-variant-numeric:tabular-nums}',
      '.kq-tx b{margin-left:4px;font-weight:600;color:var(--ink-800)}',
      '.kq-foot{display:flex;align-items:center;gap:8px;padding:14px 20px;border-top:1px solid var(--ink-200)}',
      '.kq-save{flex:1;min-width:0;display:flex;align-items:center;justify-content:flex-end;gap:12px;margin-right:8px;font-size:14px;line-height:1.5;color:var(--ink-600)}',
      '.kq-save .ok{display:inline-flex;align-items:center;gap:5px;font-weight:600;color:var(--ok)}',
      '.kq-save .bad{font-weight:600}',
      /* 상신한 문서의 줄 목록(읽기만) */
      '.kq-read{margin-top:14px;border:1px solid var(--ink-200);border-radius:var(--r-sm);overflow:hidden}',
      '.kq-read .kq-th,.kq-read .kq-row,.kq-read .kq-tot{grid-template-columns:92px minmax(0,1fr) 72px 92px minmax(0,1.35fr);padding-left:16px;padding-right:16px}',
      '.kq-read .kq-th{border-top:0}',
      '.kq-read .kq-row{padding-top:11px;padding-bottom:11px}',
      '.kq-read .kq-row > *{padding-top:0}',
      '@media (min-width:901px) and (max-width:1199px){',
      '.kq-th{display:none}',
      '.kq-list{border-top:1px solid var(--ink-200)} .kq-read .kq-list{border-top:0}',
      '.kq-row,.kq-tot,.kq-read .kq-row,.kq-read .kq-tot{grid-template-columns:92px minmax(0,1fr) 124px}',
      '.kq-row > .kq-day,.kq-row > .kq-way,.kq-row > .kq-who,.kq-row > .kq-amt{padding-top:0}',
      '.kq-row > .kq-day{grid-row:1 / span 2} .kq-row > .kq-way{grid-column:2} .kq-row > .kq-who{grid-column:2;grid-row:2;font-size:13px} .kq-row > .kq-amt{grid-column:3;grid-row:1}',
      '.kq-who > span{display:inline}',
      '.kq-row > .kq-txt{grid-column:1 / span 2;margin-top:10px} .kq-row > .kq-act{grid-column:3;margin-top:10px}',
      '.kq-read .kq-row > .kq-txt{grid-column:2 / -1;margin-top:6px}',
      '.kq-tl{grid-column:1 / span 2} .kq-tx{grid-column:1 / -1;display:flex;justify-content:space-between}',
      '}',
      '@media (max-width:900px){',
      '.kq-form{background:none;border:0;border-radius:0;overflow:visible}',
      '.kq-head{padding:0 0 12px}',
      '.kq-due{margin-left:0;flex-basis:100%}',
      '.kq-th{display:none}',
      '.kq-row,.kq-read .kq-row{grid-template-columns:minmax(0,1fr) auto;column-gap:12px;padding:12px}',
      '.kq-form .kq-row,.kq-list > .kq-row:last-child{border:1px solid var(--ink-200)}',
      '.kq-form .kq-row{border-radius:var(--r-sm);background:var(--surface);margin-bottom:12px}',
      '.kq-read .kq-list > .kq-row{border:0;border-bottom:1px solid var(--ink-100)} .kq-read .kq-list > .kq-row:last-child{border-bottom:0}',
      '.kq-row > .kq-day,.kq-row > .kq-way,.kq-row > .kq-who,.kq-row > .kq-amt{padding-top:0}',
      '.kq-day > span{display:inline;margin-left:2px}',
      '.kq-row > .kq-way,.kq-row > .kq-who,.kq-row > .kq-txt,.kq-row > .kq-act{grid-column:1 / -1}',
      '.kq-row > .kq-amt{grid-column:2;grid-row:1} .kq-row > .kq-way{grid-row:2} .kq-row > .kq-who{grid-row:3} .kq-row > .kq-txt{grid-row:4} .kq-row > .kq-act{grid-row:5}',
      '.kq-row > .kq-way{margin-top:4px} .kq-row > .kq-who{margin-top:2px;font-size:13px}',
      '.kq-who > span{display:inline}',
      '.kq-row > .kq-txt{margin-top:10px} .kq-txt textarea{line-height:1.5}',
      '.kq-read .kq-row > .kq-txt{margin-top:6px}',
      '.kq-row > .kq-act{grid-template-columns:1fr 1fr;gap:8px;margin-top:4px}',
      '.kq-end{border:1px solid var(--ink-200);border-radius:var(--r-sm);background:var(--surface);overflow:hidden}',
      '.kq-tot,.kq-read .kq-tot{grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;padding:12px;border-top:0} .kq-read .kq-tot{border-top:1px solid var(--ink-200)}',
      '.kq-tl{grid-column:1} .kq-tx{grid-column:1 / -1;display:flex;justify-content:space-between}',
      '.kq-foot{flex-wrap:wrap;padding:8px 12px 12px;border-top:1px solid var(--ink-200)}',
      '.kq-save{flex:1 1 100%;min-height:44px;margin-right:0;justify-content:space-between}',
      '.kq-foot > .btn{flex:1 1 100%;justify-content:center}',
      '}',
      /* 돌려보내기 창 */
      '.kq-picks{margin:8px 0 0;padding:0;list-style:none;border:1px solid var(--ink-200);border-radius:var(--r-sm);overflow:hidden}',
      '.kq-picks > li + li{border-top:1px solid var(--ink-100)}',
      '.kq-pick{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:2px 12px;align-items:start;padding:12px 14px;cursor:pointer}',
      '.kq-pick:hover{background:var(--sunken)}',
      '.kq-pick > input{grid-row:1 / span 2;width:18px;height:18px;margin:2px 0 0;accent-color:var(--red)}',
      '.kq-pick .kq-day > span{display:inline;margin-left:2px}',
      '.kq-pick > .kq-way{grid-column:2 / -1}',
      '.kq-nl{display:block;margin:20px 0 6px;font-size:14px;line-height:1.5;font-weight:600;color:var(--ink-900)}',
      '.kq-nl span{font-weight:400;color:var(--ink-600)}',
      '#kqNote{display:block;height:88px;line-height:1.5;resize:none}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ══════════════════ 상신 ══════════════════
     창을 열 때의 대상(문서 · 줄마다 보이는 값)을 붙잡는다(PIN) — 창이 열린 사이 줄이 더 오거나 빠지거나 값이 바뀌었으면 말없이 올리지 않고 멈춘다.
     담당자가 고친 명세서를 다시 올리면 줄 번호는 그대로인 채 금액 · 일시가 바뀐다 — 번호만 견주면 못 본 금액이 올라간다. */
  var PIN = null, SEEN_COLS = ['used_at', 'from_name', 'from_company', 'from_addr', 'to_name', 'to_company', 'to_addr', 'member'];
  /** 줄마다 번호 · 합계 · 일시 · 구간 · 부른 분 — 적는 화면에 보이는 값(담당자의 명세서에서 온다). 배송수단처럼 화면에 없는 칸은 견주지 않는다(문서에는 새 값이 들어간다). 번호 차례. */
  function lineKey(items) {
    return items.slice().sort(function (a, b) { return Number(a.id) - Number(b.id); }).map(function (it) {
      return [Number(it.id), Number(it.amount) || 0].concat(SEEN_COLS.map(function (k) { return R.norm(it[k]); })).join('\t');
    }).join('\n');
  }
  /** 위 + 사용내역(다른 기기에서 고쳤어도 본 글과 다르면 멈춘다). */
  function idsKey(items) {
    return lineKey(items) + '\n\n' + items.map(function (it) { return Number(it.id) + '\t' + R.norm(textOf(it)); }).sort().join('\n');
  }
  function pinNow() {
    if (!PIN || PIN.cyc !== C.state().CYCKEY) return null;
    if (PIN.live && !($('panel').classList.contains('open') && ($('btnSubmitAppr') || $('btnSubmitAnyway')))) PIN = null;
    return PIN;
  }
  /** 상신 창 열기(공용 창) — 빈칸 · 잠김 확인은 부르는 화면이 먼저 말하고, 창에서 「상신」을 누르면 여기서 한 번 더 본다. */
  function submit(cyc) {
    var t = target(cyc || C.state().CYCKEY);
    PIN = t ? { cyc: cyc || C.state().CYCKEY, doc: t.doc ? t.doc.id : null, seq: t.seq, ids: idsKey(t.items), rows: t.items.map(function (it) { return String(it.id); }), live: false } : null;
    C.openSubmit('quick');
    if (PIN) { PIN.live = true; pinNow(); }
  }
  /** 붙잡은 대상의 지금 모습 — 없어졌으면 null · 모르면 undefined. */
  function pinned(P) {
    if (!known() || !itemsOf(P.cyc)) return undefined;
    return targetsOf(P.cyc).filter(function (t) { return P.doc == null ? !t.doc : t.doc && same(t.doc.id, P.doc); })[0] || null;
  }
  /** 붙잡은 줄이 모두 들어 있는 내 문서(결재 중 · 결재 완료) — 상신은 됐는데 답만 끊겼거나, 다른 창에서 먼저 올렸다. 아니면 null. */
  function landed(P) {
    var L = itemsOf(P.cyc) || [], d = null;
    return known() && P.rows.every(function (id) {
      var it = L.filter(function (x) { return same(x.id, id); })[0], a = it ? docById(it.approval_id) : null;
      if (!a || !isLive(a.status) || a.username !== me() || (d && d !== a)) return false;
      d = a; return true;
    }) ? d : null;
  }
  /** 상신 창을 닫고 까닭을 말한다. fine = 잘못된 것이 아니다(이미 올라가 있다). */
  function stop(msg, fine) {
    PIN = null; C.closePanel(); C.toast(msg, !fine);
    if (C.state().VIEW !== 'k_month') C.go('k_month'); else C.render();
    return { blocked: true };
  }
  var CHANGED = '그 사이 퀵 내역이 바뀌어 상신하지 않았어요. 내역을 확인한 뒤 다시 상신해 주세요.';
  /** 붙잡은 것과 지금이 다르다 — 이미 올라가 있으면 그렇게(본체가 막을 때와 같은 말), 아니면 바뀌었다고. */
  function stopChanged(P) {
    var d = landed(P);
    return d ? stop(d.status === 'approved' ? '이미 결재가 끝났어요.' : '이미 상신했어요.', true) : stop(CHANGED);
  }
  function lostSay() { return DOCS_ERR && DOCS_OUT ? OUT_SAY : '퀵 내역을 다시 불러오지 못해 상신하지 않았어요. 잠시 후 다시 상신해 주세요.'; }
  function beforeSubmit(note) {
    var P = pinNow(), cyc = C.state().CYCKEY;
    if (!P) return Promise.resolve(stop(CHANGED));
    if (note) note(saving() ? '적은 내용을 저장하는 중' : '퀵 내역을 확인하는 중');
    return settle().then(function () {
      var bad = P.rows.filter(function (id) { return !!BAD[id]; });                 // 올릴 줄만 — 다른 달에 저장하지 못한 글이 남았어도 이 달은 올린다
      if (bad.length) return { stop: badSay(bad, '‘다시 저장’을 누른 뒤 상신해 주세요.') };
      if (note) note('퀵 내역을 확인하는 중');
      return Promise.all([loadDocs(), loadMonth(cyc, true, true), loadMine(true)])                 // 「내 줄」 번호(org_ids)도 지금 것으로
        .then(function (o) { return o[1] ? settled(cyc) : { stop: lostSay() }; });                 // 줄을 새로 못 받았으면 멈춘다 — 옛 줄을 믿으면 그 사이 바뀐 금액이 올라간다
    }).then(function (x) {
      if (pinNow() !== P) return { blocked: true };                     // 그 사이 창이 닫혔다
      if (x && x.stop) return stop(x.stop);
      var t = pinned(P);
      if (t === undefined) return stop(lostSay());
      if (!t || idsKey(t.items) !== P.ids) return stopChanged(P);
      var nb = t.items.filter(R.blank).length;
      if (nb) return stop('사용내역이 빈 줄이 ' + n0(nb) + '건 있어요. 모두 적은 뒤 상신해 주세요.');
      return { bad: 0, warn: 0, info: 0 };
    }).catch(function (e) {
      console.error('퀵 상신 확인:', e);
      return pinNow() === P ? stop('퀵 내역을 다시 확인하지 못해 상신하지 않았어요. 잠시 후 다시 상신해 주세요.') : { blocked: true };
    });
  }
  var K0 = {
    tag: '퀵', mode: 'k',
    rows: docs,
    lost: function () { return !OFF && DOCS !== null && !DOCS_SIG; },      // 결재 목록을 한 번도 못 받았다 — 결재함이 그렇다고 말한다
    /** 이번 상신이 되살릴 문서(반려 · 회수) · 새 문서면 null. 올릴 것이 없으면 살아 있는 문서 — 본체가 「이미 상신했어요」로 막는다. */
    mine: function (cyc) {
      var P = pinNow();
      if (P && P.cyc === cyc) return P.doc == null ? null : docById(P.doc);
      var t = target(cyc); if (t) return t.doc;
      var L = myDocs(cyc).filter(function (a) { return isLive(a.status); });
      return L.filter(function (a) { return a.status === 'submitted'; })[0] || L[0] || null;
    },
    draftTag: function () { var P = pinNow(), t = P ? null : target(C.state().CYCKEY), d = P ? P.doc : t && t.doc ? t.doc.id : null; return d == null ? 'new' : 'd' + d; },
    submitExtra: function () { var P = pinNow(), t = P ? null : target(C.state().CYCKEY), d = P ? P.doc : t && t.doc ? t.doc.id : null; return d == null ? null : { approval_id: d }; },
    /** 같은 기간에 먼저 올린 내 문서의 결재선으로 미리 채운다. */
    lineFrom: function (cyc) {
      return myDocs(cyc).filter(function (a) { return (a.steps || []).length && (!C.boxSetOf || C.boxSetOf(a) !== 'v1'); })
        .sort(function (x, y) { return cmpS(y.submitted_at, x.submitted_at) || (Number(y.id) || 0) - (Number(x.id) || 0); })[0] || null;
    },
    /** 「수정 후 다시 상신 →」 — 내 반려 · 회수 문서에 줄이 남아 있을 때만(그 달을 아직 안 받았으면 보인다). */
    canFix: function (a) {
      if (!a || a.username !== me() || isLive(a.status)) return false;
      return !itemsOf(a.cycle) || targetsOf(a.cycle).some(function (t) { return t.doc && same(t.doc.id, a.id); });
    },
    lockText: '상신한 뒤에 사용내역을 고치려면 먼저 회수해야 해요.', lockNoun: '사용내역을',
    submitSay: '상신을 누르면 빈 사용내역이 없는지 먼저 확인해요.', checkWord: '확인하는 중…', noteEx: '10.21 건은 급하게 보낸 퀵이에요',
    docShort: function (a) { return a ? R.short(a.cycle) + seqText(a.seq) : ''; },
    /** 서버가 상신을 막았다(그 사이 바뀜) — 다시 받고, 대상이 바뀌었으면 창을 닫는다. 글은 본체가 이미 띄웠다. */
    onSubmitFail: function (ej, st) {
      if (st !== 409 && st !== 404 && !(st === 400 && /^QUICK_/.test(String((ej && ej.code) || '')))) return;
      var P = pinNow(), cyc = C.state().CYCKEY;
      reload(cyc).then(function () { return settled(cyc); }).then(function () {
        if (P && pinNow() === P) { var t = pinned(P); if (!t || idsKey(t.items) !== P.ids || t.items.some(R.blank)) stopChanged(P); }
        else if (here(MY)) repaint();
      });
    },
    reload: function () { return reload(C.state().CYCKEY); },
    /** 종 알림 — 아직 상신하지 않은 줄이 있는 동안 한 줄(새 요청이 오면 새 알림). */
    bell: function () {
      var m = OWNER === me() ? MINE : null;
      if (!m || !m.todo || !m.todo_cycle) return [];
      return [{ k: 'quick:ask:' + m.todo_cycle + ':' + m.asked_at, ms: Date.parse(m.asked_at), doc: '작성 요청',
        txt: R.short(m.todo_cycle) + ' 퀵 ' + n0(m.todo) + '건의 사용내역을 적고 상신해 주세요', go: '#/quick/' + m.todo_cycle }];
    },
    noVerify: true, vfHead: '사용내역', vfText: vfText, briefHead: '퀵 내역',
    amountOf: function (a) { var s = (a && a.snapshot) || {}; return s.supply == null ? '' : won(s.supply); }, amountLabel: '합계',
    sumLine: function (a) { var s = a.snapshot || {}; return s.supply != null ? n0(s.n) + '건 · ' + won(s.supply) : ''; },
    sumHtml: sumHtml, extra: extra, previewBytes: previewBytes, wantSummaries: wantFrozen,
    cycName: function (a) { return docLong(a) + ' · 퀵 사용내역'; }, cycLabel: docLong, docSpan: docSpan,
    submitHead: function () {
      var cyc = C.state().CYCKEY, P = pinNow(), now = P ? pinned(P) : null, t = P ? now || null : target(cyc), T = R.totals(t ? t.items : []), warn = [];
      var nb = t ? t.items.filter(function (it) { return R.blank({ purpose: textOf(it) }); }).length : 0;
      if (P && now && idsKey(now.items) !== P.ids) warn.push('그 사이 퀵 내역이 바뀌었어요. 창을 닫고 내역을 확인해 주세요.');
      else if (!t) warn.push('상신할 퀵 내역이 없어요.');
      if (nb) warn.push('사용내역이 빈 줄이 ' + n0(nb) + '건 있어요. 적어야 상신할 수 있어요.');
      return { title: R.label(cyc) + ' 퀵 사용내역 상신' + seqText(P ? P.seq : t && t.seq), sub: spanOf(period(cyc), cyc) + ' · ' + n0(T.n) + '건 · ' + won(T.supply), warn: warn };
    },
    rangeHi: function () { return 0; },                 // 명세서가 온 뒤에 올린다 — 「기간이 끝나지 않았어요」는 묻지 않는다
    beforeSubmit: beforeSubmit, verifyView: 'k_month',
    withdrawText: '이 문서에 든 퀵 사용내역을 다시 고칠 수 있게'
  };

  /* ══════════════════ 기간 ══════════════════ */
  function toC(k) { var P = R.period(k); return P ? { y: P.y, m: P.m } : { y: NaN, m: NaN }; }
  /** 지금 다루는 달 — 명세서는 달이 끝난 뒤(20일쯤) 오므로 19일까지는 앞달. 더 새 달 줄이 이미 있거나(quick_mine) 알림 주소가 그 달이면 거기까지. */
  function now() {
    var k = R.current(Date.now()), l = MINE && OWNER === me() ? MINE.latest : '', h = /^#\/(?:quick|k_month|ka_items|ka_final)\/(\d{4}-\d{2})(?:$|\/)/.exec(location.hash || '');
    if (l > k) k = l;
    if (h && R.period(h[1]) && h[1] > k && h[1] <= C.cycKey(CR.current('quick'))) k = h[1];
    return toC(k);
  }
  /** 그 달 내 문서들의 상태 하나 — 반려 > 회수 > 상신 전 줄('') > 결재 중 > 결재 완료. */
  function statusOf(cyc) {
    var L = myDocs(cyc), mineL = mineOf(cyc), has = function (st) { return L.some(function (a) { return a.status === st && (isLive(st) || !mineL || mineL.some(function (it) { return same(it.approval_id, a.id); })); }); };
    if (has('rejected')) return 'rejected';
    if (has('withdrawn')) return 'withdrawn';
    if (mineL && mineL.some(function (it) { return !locked(it); })) return '';
    return has('submitted') ? 'submitted' : has('approved') ? 'approved' : '';
  }
  var DOC_ST = { approved: ['결재 완료', 'ok'], submitted: ['결재 중', 'warn'], rejected: ['반려', 'bad'], withdrawn: ['회수', 'dim'] };
  function docChip(a) { var m = DOC_ST[a && a.status] || ['상신 전', 'dim']; return '<span class="st ' + m[1] + '">' + m[0] + '</span>'; }
  function tag(cyc) { var m = DOC_ST[statusOf(cyc)]; return m ? '<span class="st ' + m[1] + '">' + m[0] + '</span>' : ''; }
  /** 지난 달을 볼 때의 띠. */
  function band() {
    var S = C.state(), cur = now(), k = C.cycKey(cur);
    if (C.cmpCycle(S.CYC, cur) >= 0) return '';
    return '<div class="cycband"><span>' + ic('cal', 15) + '지금 <b>' + esc(R.label(S.CYCKEY)) + ' </b><span style="white-space:nowrap"><b>(' + esc(R.span(S.CYCKEY)) + ') · 지난 기간</b>을</span> 보고 있어요. ' +
      '퀵은 <b>21일 ~ 20일</b>이 한 기간이에요.</span><button class="btn sm" data-cyc="' + k + '">이번 기간(' + esc(R.short(k)) + ' ' + esc(R.span(k)) + ')으로 →</button></div>';
  }

  /* ══════════════════ 받은 사람 화면 — 퀵 내역(k_month) ══════════════════
     상신할 묶음(targetsOf)마다 적는 표 하나 — 넓은 폭은 표, 900 이하는 줄마다 카드. 같은 요소 한 벌을 CSS 로만 바꾼다(적는 칸이 둘이 되지 않게).
     적는 동안 · 저장하는 동안은 다시 그리지 않고 글만 바꾼다(sync) — 까닭 줄 · 저장 글 · 「위와 같게」는 자리를 미리 비워 둬 아무것도 움직이지 않는다. */
  var MISS = '사용내역을 적어 주세요';
  var SEEN = {};                                     // 「상신하기」를 눌렀을 때 비어 있던 줄 — 적으면 지운다
  var WROTE = {};                                    // 이 창에서 저장한 줄(「저장했어요」)
  function each(list, f) { Array.prototype.forEach.call(list, f); }

  /* ── 줄 하나 ── */
  /** 「·」 「→」를 앞 두 글자와 한 덩이로 — 띄어쓰기 없이 아주 긴 이름이 꺾일 때 기호만 줄 첫머리에 홀로 서지 않게. */
  function tie(s) { return String(s).split(/([^\s·→]{1,2}\s?[·→])/u).map(function (x, i) { return i % 2 ? '<span class="kq-tie">' + esc(x) + '</span>' : esc(x); }).join(''); }
  /** 보낸 곳 → 받은 곳 — 한 줄에 안 들어가면 화살표 뒤에서 줄이 바뀐다. */
  function arrow(a, b) { return '<span>' + tie(a + ' →') + '</span> <span>' + tie(b) + '</span>'; }
  function wayHtml(x) {
    var a = R.place(x.from), b = R.place(x.to);
    return '<div class="kq-way" title="' + esc(routeFull(x)) + '"><b>' + arrow(a.who || a.addr || '출발지 없음', b.who || b.addr || '도착지 없음') + '</b>' +
      ((a.who || b.who) && (a.addr || b.addr) ? '<div>' + arrow(a.addr || '주소 없음', b.addr || '주소 없음') + '</div>' : '') + '</div>';
  }
  function dayHtml(it) { return '<div class="kq-day"><b>' + esc(R.day(it.used_at) || '날짜 없음') + '</b> <span>' + esc(R.time(it.used_at)) + '</span></div>'; }
  function amtHtml(v) { return '<div class="kq-amt"><b>' + won(v) + '</b></div>'; }
  /** 칸의 지금 — 비었는가 · 칸 아래 글(저장 못 한 까닭 > 빈칸 알림 > 남이 적은 글) · 빨간 테두리. */
  function mark(id, v) {
    var b = R.norm(v) === '', why = badOf(id), need = b && !!SEEN[id], who = why || b ? '' : byOther(id, v);
    return { blank: b, need: need, by: !!who, full: why || (who ? '맞는지 보고, 다르면 고쳐 주세요.' : ''), say: why ? why.split(/\.\s+/)[0] : need ? MISS : who ? '앞서 ' + who + '이 적은 글이에요' : '' };
  }
  /** 칸의 글이 남이 적은 그대로면 그분(「서무원님」) — 사람을 바꾸거나 돌려받아 다시 맡긴 줄, 명세서에 적혀 온 줄, 담당자가 대신 적은 줄. 안 읽고 상신하지 않게 말해 준다. 내가 고치면 사라진다. */
  function byOther(id, v) {
    var it = itemById(id), u = it && it.purpose_by, n;
    if (!u || u === me() || R.norm(v) !== R.norm(it.purpose)) return '';
    n = C.nameOf(u); return n && n !== u && n !== '—' ? n + '님' : '다른 분';
  }
  function rowHtml(it, i, up) {
    var id = String(it.id), v = textOf(it), m = mark(id, v), x = frozenItem(it), name = R.day(it.used_at) + ' ' + route(x);
    return '<li class="kq-row" data-kqr="' + esc(id) + '">' + dayHtml(it) + wayHtml(x) + '<div class="kq-who"><span>부른 분</span> <b>' + esc(R.norm(it.member) || '없음') + '</b></div>' + amtHtml(it.amount) +
      '<div class="kq-txt"><textarea class="inp kin' + (m.need ? ' need' : '') + '" id="kq' + esc(id) + '" data-fk="kq' + esc(id) + '" rows="2" maxlength="' + MAX_LEN + '" enterkeyhint="next" autocomplete="off"' +
        (m.need ? ' aria-invalid="true"' : '') + ' aria-label="' + esc(name) + ' 사용내역" aria-describedby="kqe' + esc(id) + '" placeholder="예) 시험교통공사에 단말기 예비품을 급히 보냄">' + esc(v) + '</textarea>' +
        '<p class="kq-err' + (m.by ? ' by' : '') + '" id="kqe' + esc(id) + '" title="' + esc(m.full) + '">' + esc(m.say) + '</p></div>' +
      '<div class="kq-act"><button type="button" class="btn sm" id="kqb' + esc(id) + '" data-kqback="' + esc(id) + '" aria-label="' + esc(name) + ', 모르는 퀵이에요, 돌려보내기" title="내가 적을 퀵이 아니면 퀵 담당자에게 돌려보내요">모르는 퀵이에요</button>' +
        (i ? '<button type="button" class="btn sm' + (m.blank && up ? '' : ' kq-off') + '" data-kqsame="' + esc(id) + '">위와 같게</button>' : '') + '</div></li>';
  }
  /** 읽기만 하는 줄(상신한 문서) — 사용내역은 서버 글만. 저장되지 않은 글(textOf)을 보이면 문서와 다른 글이 문서에 든 것처럼 읽힌다. */
  function readHtml(it) {
    return '<li class="kq-row" data-kqr="' + esc(it.id) + '">' + dayHtml(it) + wayHtml(frozenItem(it)) + '<div class="kq-who"><span>부른 분</span> <b>' + esc(R.norm(it.member) || '없음') + '</b></div>' + amtHtml(it.amount) +
      '<div class="kq-txt"><p>' + esc(R.norm(it.purpose) || '사용내역 없음') + '</p></div></li>';
  }
  var TH = '<div class="kq-th" aria-hidden="true"><span>일자</span><span>보낸 곳 → 받은 곳</span><span>부른 분</span><span>합계</span><span>사용내역</span></div>';
  function totHtml(L) {
    var T = R.totals(L);
    return '<div class="kq-tot"><div class="kq-tl">합계 ' + n0(T.n) + '건</div>' + amtHtml(T.supply) + '<div class="kq-tx"><span>세액 포함</span> <b>' + won(T.claim) + '</b></div></div>';
  }

  /* ── 묶음의 머리 · 아래줄 ── */
  function countText(L) { var n = L.filter(function (it) { return R.norm(textOf(it)) !== ''; }).length; return '적음 ' + n0(n) + '/' + n0(L.length); }
  function dueHtml(cyc) {
    var d = String(period(cyc).due).slice(0, 10), m = DAY.exec(d); if (!m) return '';
    var t = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);            // 한국 날짜
    return '<p class="kq-due">마감 <b>' + Number(m[1]) + '월 ' + Number(m[2]) + '일 ' + esc(R.day(d).slice(-3)) + '</b>' +
      (d === t ? ' <span>오늘까지예요</span>' : d < t ? ' <span class="bad">마감이 지났어요</span>' : '') + '</p>';
  }
  /** 저장 글 — 단추 왼쪽 한 자리. 짧게 보내는 동안은 null(지금 글 그대로 — 깜빡이지 않게). */
  function saveHtml(ids) {
    var nb = ids.filter(function (id) { return !!BAD[id]; }).length;
    if (nb) return '<span class="bad">' + n0(nb) + '건을 저장하지 못했어요</span><button type="button" class="btn" data-kqretry>다시 저장</button>';
    if (ids.some(function (id) { return !!(SENT[id] || PEND[id]); })) return saveState().slow && ids.some(function (id) { return !!SENT[id]; }) ? '<span>저장하는 중</span>' : null;
    return ids.some(function (id) { return !!WROTE[id]; }) ? '<span class="ok">' + ic('check', 14) + '저장했어요</span>' : '<span>적으면 바로 저장돼요</span>';
  }
  function setSave(el, h) { if (el && h != null && el._kq !== h) { el._kq = h; el.innerHTML = h; } }          // h = saveHtml 이 만든 정해진 글뿐(사람이 적은 글 없음)
  /** 화면에 있는 묶음들의 글을 지금에 맞춘다 — 적음 n/m · 저장 글 · 칸 아래 까닭 · 빨간 테두리 · 「위와 같게」. 줄은 건드리지 않는다. */
  function sync() {
    if (C.state().VIEW !== 'k_month') return;
    each(document.querySelectorAll('#inner [data-kq]'), function (g) {
      var ids = [], fill = 0, up = false;
      each(g.querySelectorAll('.kq-form .kq-row'), function (row) {
        var id = row.getAttribute('data-kqr'), ta = row.querySelector('textarea'), it = itemById(id), er = row.querySelector('.kq-err'), sm = row.querySelector('[data-kqsame]');
        ids.push(id);
        // 서버가 다듬은 글(앞뒤 빈칸 · 줄 바꿈)로 — 쓰고 있지 않고 저장까지 끝난 칸만
        if (it && ta !== document.activeElement && !PEND[id] && !SENT[id] && !BAD[id] && ta.value !== String(it.purpose || '')) ta.value = String(it.purpose || '');
        var m = mark(id, ta.value);
        if (!m.blank) { fill++; delete SEEN[id]; }
        if (er.textContent !== m.say) er.textContent = m.say;
        if (er.title !== m.full) er.title = m.full;
        er.classList.toggle('by', m.by);
        ta.classList.toggle('need', m.need);
        if (m.need) ta.setAttribute('aria-invalid', 'true'); else ta.removeAttribute('aria-invalid');
        if (sm) sm.classList.toggle('kq-off', !(m.blank && up));
        up = !m.blank;
      });
      var n = g.querySelector('.kq-n'), t = '적음 ' + n0(fill) + '/' + n0(ids.length);
      if (n && n.textContent !== t) n.textContent = t;
      setSave(g.querySelector('.kq-save'), saveHtml(ids));
    });
  }
  onSave(function () { sync(); });
  function formHtml(t, cyc) {
    var k = t.doc ? String(t.doc.id) : 'new', L = t.items, T = R.totals(L), more = t.doc ? '' : seqText(t.seq).slice(3), up = false, off = known() ? '' : ' disabled';
    SHOWN[cyc + '|' + k] = lineKey(L);
    return '<div class="panel kq-form"><div class="kq-head"><h2>' + (t.doc ? '사용내역을 고친 뒤 다시 상신해 주세요' : '사용내역을 적고 상신해 주세요') + '</h2>' +
        '<p class="kq-sum">' + C.dnJoin((more ? [esc(more)] : []).concat([n0(T.n) + '건', won(T.supply), '<span class="kq-n">' + countText(L) + '</span>'])) + '</p>' + dueHtml(cyc) + '</div>' + TH +
      '<ul class="kq-list">' + L.map(function (it, i) { var h = rowHtml(it, i, up); up = R.norm(textOf(it)) !== ''; return h; }).join('') + '</ul>' +
      '<div class="kq-end">' + totHtml(L) + '<div class="kq-foot"><div class="kq-save" role="status">' + (saveHtml(L.map(function (it) { return String(it.id); })) || '<span>저장하는 중</span>') + '</div>' +
        '<button type="button" class="btn" data-kqpdf="' + k + '"' + off + '>PDF 미리보기</button>' +
        '<button type="button" class="btn pri" id="kqgo-' + k + '" data-kqgo="' + k + '"' + off + '>' + (t.doc ? '다시 상신하기' : '상신하기') + '</button></div></div></div>';
  }

  /* ── 결재 띠(내 문서) — 법인카드 띠와 같은 부품 · 같은 차례(drv-card.js apprStrip) ── */
  /** o.form 바로 아래에 적는 표가 있다(반려 · 회수) · o.items 줄 목록(읽기만). */
  function stripHtml(a, o) {
    var st = C.apprStatusText(a), live = isLive(a.status), can = a.status === 'submitted' && !(a.steps || []).some(function (x) { return x.result; });
    var own = C.ownTurnBtn ? C.ownTurnBtn(a) : '', wd = can ? '<button class="btn sm" data-appr="withdraw" data-kind="quick" data-id="' + a.id + '">회수</button>' : '';
    return '<div class="astrip"><div class="ahd"><span class="akind k">퀵</span><b>' + C.dn(K0.docShort(a)) + '</b><span class="st ' + st.cls + '">' + (C.apprStatusHtml ? C.apprStatusHtml(a, st.t) : esc(st.t)) + '</span>' +
        '<span style="flex:1"></span>' + (own ? '<span class="aturn">' + own + wd + '</span>' : wd) + '</div>' +
      C.apprTrack(a) + (C.opinions ? C.opinions(a) : '') +
      (live ? extra(a, true) + (C.apvSlot ? C.apvSlot('quick', a, { ops: false }) : '') : '') +
      (o.items && o.items.length ? '<div class="kq-read">' + TH + '<ul class="kq-list">' + o.items.map(readHtml).join('') + '</ul>' + totHtml(o.items) + '</div>' : '') +
      (a.status === 'submitted' ? '<div class="anote">결재 중에는 이 문서에 든 퀵 내역을 고칠 수 없어요. ' +
        (can ? '고치려면 회수한 뒤 다시 상신하세요.' : ((C.recallHint && C.recallHint(a)) || '이미 승인한 결재자가 있어 회수할 수 없어요. 고치려면 지금 차례인 결재자에게 반려를 요청하세요.')) + '</div>' : '') +
      (o.form ? '<div class="anote afix">아래에서 고친 뒤 ‘다시 상신하기’를 눌러 주세요.</div>' : !live ? '<div class="anote">이 문서에 남은 퀵이 없어요. 다시 상신하지 않아도 돼요.</div>' : '') + '</div>';
  }

  /* ── 위쪽 안내 띠 ── */
  var OLD_ASK = {};
  /** 다른 달에 아직 상신하지 않은 퀵 — quick_mine 이 알려 준 가장 이른 달. 건수는 그 달 줄을 받아 세고, 받기 전에는 전체에서 이 달 것을 뺀 수. */
  function oldHtml(cyc, L) {
    var k = MINE && MINE.todo_cycle; if (!k || k === cyc) return '';
    var open = function (x) { return (x || []).filter(function (it) { return !locked(it); }).length; }, O = mineOf(k), n = O ? open(O) : MINE.todo - open(L);
    if (!O && !OLD_ASK[k]) {                          // 못 받으면 다시 묻지 않는다(그릴 때마다 되풀이하지 않게) — 건수는 뺀 수 그대로
      OLD_ASK[k] = true;
      loadMonth(k).then(function (r) { if (!r) return; delete OLD_ASK[k]; if (here(MY) && C.state().CYCKEY === cyc) repaint(); });
    }
    return n > 0 ? '<div class="cycband multi kq-old"><span>' + esc(R.short(k)) + '에 아직 상신하지 않은 퀵이 ' + n0(n) + '건 있어요.</span><button type="button" class="btn sm" data-cyc="' + esc(k) + '">' + esc(R.short(k)) + ' 보기</button></div>' : '';
  }
  function viewMonth() {
    if (C.isMulti()) return C.singleOnly('퀵 내역', '퀵');
    var w = waitView('퀵 내역'); if (w) return w;
    css();
    var cyc = C.state().CYCKEY, L = mineOf(cyc) || [], D = myDocs(cyc), T = known() ? targetsOf(cyc) : [], h;
    // 결재 목록을 모르면 상신은 막히지만, 문서에 들지 않은 줄은 그대로 적을 수 있게
    if (!known() && L.some(function (it) { return it.approval_id == null; })) T = [{ doc: null, items: L.filter(function (it) { return it.approval_id == null; }), own: 0, seq: 1 }];
    var form = function (a) { return T.some(function (t) { return t.doc && same(t.doc.id, a.id); }); };
    h = C.head('퀵 내역', esc(R.label(cyc)) + ' · <b>' + esc(spanOf(period(cyc), cyc)) + '</b>') + oldHtml(cyc, L) +
      (known() ? '' : '<div class="cycband kq-lost"><span><b>결재 목록을 불러오지 못했어요.</b> 이미 상신했는지 몰라 상신을 잠시 막아 뒀어요. 적는 글은 그대로 저장돼요.</span><button type="button" class="btn sm" data-kreload>다시 불러오기</button></div>');
    if (!L.length && !D.length) return h + C.blank('이 기간에 받은 퀵 내역이 없어요.', '퀵 담당자가 사용내역을 부탁하면 팀즈로 알려 드리고 여기에 보여요.', 'truck');
    return h + (T.length && C.filerBand ? C.filerBand('quick', true) : '') +
      T.map(function (t) { return '<section class="kq-grp" data-kq="' + (t.doc ? esc(t.doc.id) : 'new') + '">' + (t.doc ? stripHtml(t.doc, { form: true }) : '') + formHtml(t, cyc) + '</section>'; }).join('') +
      D.filter(function (a) { return !form(a); }).map(function (a) {
        return '<section class="kq-doc">' + stripHtml(a, { items: isLive(a.status) ? L.filter(function (it) { return same(it.approval_id, a.id); }) : null }) + '</section>';
      }).join('');
  }

  /* ── 적기 ── */
  function kinOf(e) { var t = e.target; return t && t.classList && t.classList.contains('kin') && t.closest('.kq-form') ? t : null; }
  function rowId(el) { var r = el.closest('.kq-row'); return r ? r.getAttribute('data-kqr') : ''; }
  document.addEventListener('input', function (e) { var t = kinOf(e); if (t) edit(rowId(t), t.value); });
  document.addEventListener('focusout', function (e) {
    var t = kinOf(e), id = t && rowId(t), it = t && itemById(id);
    if (!it) return;
    if (PEND[id] || BAD[id]) edit(id, t.value, true);               // 실제로 적은 칸만(적을 때마다 PEND) — 초점만 둔 칸의 옛 글이 다른 기기에서 적은 글을 지우지 않게
    else if (t.value !== textOf(it)) setTimeout(sync, 0);           // 칸을 쥔 사이 서버 글이 바뀌었다 — 그 글로 맞춘다
  });
  /** 다음 칸으로 — 마지막 칸이면 상신 단추로. */
  function nextKin(t) {
    var g = t.closest('[data-kq]'), L = Array.prototype.slice.call(g.querySelectorAll('textarea.kin')), n = L[L.indexOf(t) + 1], b = g.querySelector('[data-kqgo]');
    if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } else if (b && !b.disabled) b.focus(); else t.blur();
  }
  document.addEventListener('keydown', function (e) {
    var t = e.key === 'Enter' && kinOf(e);
    if (!t || e.isComposing || e.keyCode === 229) return;                 // 한글을 짓는 중 — 글자부터 끝낸다
    e.preventDefault(); nextKin(t);
  });
  // 휴대폰 자판은 줄 바꿈을 눌러도 keydown 이 Enter 로 오지 않는 것이 있다 — 줄을 바꾸지 않고 다음 칸으로
  document.addEventListener('beforeinput', function (e) {
    var t = (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') && kinOf(e);
    if (t && e.cancelable) { e.preventDefault(); setTimeout(function () { if (document.contains(t)) nextKin(t); }, 0); }
  });
  function sameAsUp(b, e) {
    var row = b.closest('.kq-row'), up = row && row.previousElementSibling, t = row && row.querySelector('textarea'), u = up && up.querySelector('textarea');
    if (!t || !u || R.norm(t.value) !== '' || R.norm(u.value) === '') return;
    t.value = u.value; edit(rowId(t), t.value, true);
    // 누른 단추가 숨으니 초점은 칸으로 — 손가락이면 그대로 둔다(휴대폰 자판이 저절로 올라오지 않게)
    if (e.detail === 0 || !(window.matchMedia && window.matchMedia('(pointer:coarse)').matches)) { t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); }
  }

  /* ── 상신 · 미리보기 ── */
  /** 누른 묶음을 상신 대상으로. 되살릴 문서가 둘 이상이면 문서에 들지 않은 줄이 그 묶음으로 옮겨 온다 — 화면도 그렇게 다시 그린다. */
  function choose(cyc, k) {
    var a = target(cyc), t;
    pick(cyc, k === 'new' ? null : k); t = target(cyc);
    if (a && t && a.doc && t.doc && !same(a.doc.id, t.doc.id)) C.render();
    return t;
  }
  var SHOWN = {};                                    // 화면에 그린 묶음의 줄 값(달|묶음) — 적는 동안에는 새로 받은 값이 화면에 늦게 보인다(repaint)
  function go(k) {
    var cyc = C.state().CYCKEY, t, miss, el;
    if (!known()) return;
    t = choose(cyc, k);
    if (!t) { C.toast(CHANGED, true); C.render(); return; }
    if (SHOWN[cyc + '|' + k] !== lineKey(t.items)) { C.toast('그 사이 퀵 내역이 바뀌었어요. 새 내역을 확인한 뒤 상신해 주세요.', true); C.render(); return; }
    miss = t.items.filter(function (it) { return R.norm(textOf(it)) === ''; });
    if (miss.length) {
      miss.forEach(function (it) { SEEN[it.id] = 1; }); sync();
      C.toast('사용내역이 빈 줄이 ' + n0(miss.length) + '건 있어요. 적은 뒤 상신해 주세요.', true);
      el = $('kq' + miss[0].id);
    } else if (C.isCar && C.filerNow && C.isCar(me()) && !C.filerNow('quick')) {        // 법인차 계정 — 실제로 상신하는 분부터
      C.toast('먼저 제출자를 골라 주세요.', true);
      el = document.querySelector('#inner [data-filerband="quick"] [data-filerfind]');
    } else if (t.items.some(function (it) { return !!badOf(it.id); })) { saveFirst(cyc, k); return; }
    else { submit(cyc); return; }
    if (el) { el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); }
  }
  /** 「다시 저장」 — 또 안 되면 까닭을 말한다(화면은 그대로라 말이 없으면 눌리지 않은 것처럼 보인다). */
  function retryHere(g) {
    var ids = []; each(g.querySelectorAll('.kq-form .kq-row'), function (row) { ids.push(row.getAttribute('data-kqr')); });
    retry().then(function () {
      ids = ids.filter(function (id) { return !!BAD[id]; });
      if (ids.length && here(MY)) C.toast(badSay(ids, '잠시 후 다시 해 주세요.'), true);
    });
  }
  /** 저장하지 못한 글이 있는 채 「상신하기」 — 다시 저장해 보고, 되면 이어서 상신 창을 연다(창에서 결재선까지 고른 뒤에 멈추지 않게). */
  var GOING = false;
  function saveFirst(cyc, k) {
    if (GOING) return;
    GOING = true; retry();
    settle().then(function () {
      GOING = false;
      if (C.state().VIEW !== 'k_month' || C.state().CYCKEY !== cyc || $('panel').classList.contains('open')) return;
      var t = target(cyc), bad = (t ? t.items : []).map(function (it) { return String(it.id); }).filter(function (id) { return !!BAD[id]; });
      if (bad.length) C.toast(badSay(bad, '잠시 후 다시 해 주세요.'), true); else go(k);
    });
  }

  /* ── 돌려보내기 — 내가 적을 퀵이 아니면 담당자에게(부른 분은 다른 분이어도 된다. 누가 적을지는 담당자가 정한다) ── */
  var BACK = null;                                   // { cyc, busy } — 열린 창
  function askBack(id) {
    var cyc = C.state().CYCKEY, L = (mineOf(cyc) || []).filter(function (it) { return !locked(it); });
    if (!L.some(function (it) { return same(it.id, id); })) { C.toast('그 사이 바뀐 퀵이에요. 새로고침해 주세요.', true); return; }
    BACK = { cyc: cyc, busy: false };
    C.openPanel('돌려보낼 퀵을 골라 주세요', '돌려보내면 내 목록에서 빠지고, 퀵 담당자가 맞는 분을 다시 정해요.',
      '<ul class="kq-picks">' + L.map(function (it) {
        return '<li><label class="kq-pick"><input type="checkbox" data-kqck="' + esc(it.id) + '"' + (same(it.id, id) ? ' checked' : '') + '>' + dayHtml(it) + amtHtml(it.amount) + wayHtml(frozenItem(it)) + '</label></li>';
      }).join('') + '</ul><label class="kq-nl" for="kqNote">퀵 담당자에게 남길 말 <span>(선택)</span></label><textarea class="inp" id="kqNote" rows="3" maxlength="200" placeholder="예) 옆 팀 일이라 내용을 몰라요"></textarea>',
      '<span style="flex:1"></span><button type="button" class="btn pri" id="kqBackGo">1건 돌려보내기</button><button type="button" class="btn" data-close>취소</button>');
    showPick();
  }
  /** 줄이 많으면 누른 줄이 창 아래에 가려 있다 — 그 줄이 가운데 오게 창 안만 굴린다(뒤 목록은 그대로). */
  function showPick() {
    var b = $('pBody'), c = b && b.querySelector('[data-kqck]:checked'), r, p;
    if (!c) return;
    b.scrollTop = 0; r = c.closest('li').getBoundingClientRect(); p = b.getBoundingClientRect();
    if (r.bottom > p.bottom) b.scrollTop = r.top - p.top - (p.height - r.height) / 2;
  }
  function picked() { return Array.prototype.filter.call(document.querySelectorAll('#pBody [data-kqck]'), function (c) { return c.checked; }).map(function (c) { return Number(c.getAttribute('data-kqck')); }); }
  function backBtn() { var b = $('kqBackGo'), n = picked().length; if (b && BACK && !BACK.busy) { b.textContent = n0(n) + '건 돌려보내기'; b.disabled = !n; } }
  function sendBack() {
    var P = BACK, ids = picked(), b = $('kqBackGo'), note = R.norm(($('kqNote') || {}).value), open = function () { return BACK === P && !!$('kqBackGo') && $('panel').classList.contains('open'); };
    if (!P || P.busy || !ids.length) return;
    P.busy = true; b.disabled = true; b.textContent = '돌려보내는 중…';
    // 적던 글이 먼저 끝나게 — 돌려보낸 줄에 뒤늦게 저장이 가면 막힌다
    settle().then(function () { return act({ action: 'quick_return', ids: ids, note: note }); }).then(function (j) {
      if (open()) C.closePanel();
      BACK = null; C.toast(C.endDot((j && j.message) || n0(ids.length) + '건을 돌려보냈어요'));
      return true;
    }, function (e) {
      var gone = e && (e.status === 409 || e.status === 403 || e.status === 404);      // 지워짐 · 담당 바뀜 · 결재 중 — 다시 받아야 맞는다
      P.busy = false;
      if (gone && open()) C.closePanel();
      C.toast(C.endDot(say(e)), true);
      if (!gone) backBtn();
      return gone;
    }).then(function (ch) { if (ch) return reload(P.cyc).then(function () { if (here(MY) && C.state().CYCKEY === P.cyc) repaint(); }); });
  }
  document.addEventListener('change', function (e) { if (e.target && e.target.matches && e.target.matches('[data-kqck]')) backBtn(); });

  /* ── 누르기 ── */
  document.addEventListener('click', function (e) {
    var t = e.target, el, cyc;
    if (!t || !t.closest) return;
    if ((el = t.closest('[data-kfzpdf]'))) { pdfFrozen(el.dataset.kfzpdf); return; }
    if ((el = t.closest('[data-kfzxlsx]'))) { xlsxFrozen(el.dataset.kfzxlsx); return; }
    if ((el = t.closest('[data-kqsame]'))) { sameAsUp(el, e); return; }
    if ((el = t.closest('[data-kqback]'))) { askBack(el.dataset.kqback); return; }
    if ((el = t.closest('[data-kqgo]'))) { go(el.dataset.kqgo); return; }
    if ((el = t.closest('[data-kqpdf]'))) { cyc = C.state().CYCKEY; choose(cyc, el.dataset.kqpdf); pdfMine(cyc); return; }
    if ((el = t.closest('[data-kqretry]'))) { retryHere(el.closest('[data-kq]')); return; }
    if (t.closest('#kqBackGo')) { sendBack(); return; }
    if ((el = t.closest('[data-kreload]'))) {
      cyc = C.state().CYCKEY;
      if (kinOf({ target: document.activeElement })) document.activeElement.blur();     // 적던 칸에 초점이 남아 있으면(휴대폰) 받은 뒤에도 그리기를 미룬다
      var again = function () { if (here() && C.state().CYCKEY === cyc) repaint(); };
      if (itemsOf(cyc)) { el.disabled = true; reload(cyc).then(again); }                // 결재 목록만 모르던 화면 — 적던 표는 그대로 두고 받는다
      else { delete MONTH[cyc]; loadDocs().then(again); C.render(); }
    }
  });

  C.quick = {
    rules: R, off: function () { return OFF; }, known: known, mine: function () { return MINE; }, loadMine: loadMine,
    docs: docs, docById: docById, docsOf: docsOf, myDocs: myDocs, docChip: docChip, docLong: docLong, docSpan: docSpan, seqText: seqText,
    itemsOf: itemsOf, itemById: itemById, mineOf: mineOf, period: period, loadMonth: loadMonth, reload: reload, waitView: waitView,
    orgRow: orgRow, whoOf: whoOf, stateOf: stateOf, stateText: ST, locked: locked,
    targetsOf: targetsOf, target: target, pick: pick, submit: submit,
    rpc: rpc, act: act, say: say,
    edit: edit, onSave: onSave, saveState: saveState, settle: settle, retry: retry, textOf: textOf, badOf: badOf, MAX_LEN: MAX_LEN,
    pdfMine: pdfMine, pdfFrozen: pdfFrozen, xlsxFrozen: xlsxFrozen, extra: extra, asItem: frozenItem, route: route, routeFull: routeFull, spanOf: spanOf, now: now
  };
  return {
    views: { k_month: viewMonth },
    admin: ADM,                          // 관리 화면(그리기는 drv-quick-adm.js) — 함께 받을 자료의 범위를 본체가 이것으로 안다
    kinds: { quick: K0 },
    period: { mode: 'k', views: KV, now: now, current: now, span: function (y, m) { return R.span(C.cycKey(y && typeof y === 'object' ? y : { y: y, m: m })); },
      range: function (y, m) { var P = R.period(C.cycKey(y && typeof y === 'object' ? y : { y: y, m: m })); return P ? { lo: P.loMs, hi: P.endMs } : { lo: NaN, hi: NaN }; },
      band: band, tag: tag, status: statusOf, row: function (cyc) { var L = myDocs(cyc); return L[L.length - 1] || null; } },
    load: load,
    // dirty(창을 닫을 때 「입력한 내용이 사라져요」)는 두지 않는다 — 저장은 창과 상관없이 이어서 끝난다. 떠날 때 묻기 · 새 판 미루기는 위 unsaved 가 한다
    onCycle: function () { PIN = null; }
  };
});
