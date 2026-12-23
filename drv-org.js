/* ═══════════════════════════════════════════════════════════════════════════
   drv-org.js — 조직도 (운행일지 관리자)
   ---------------------------------------------------------------------------
   · 조직도(driving_org)는 **사람 명단**이다(이름·소속·직급·직책·앱 계정). 앱 계정이 없는 사람도 들어 있다.
   · 결재선은 상신 창을 열 때 **조직도의 직책으로 미리 채운다**(2026-10-14 사용자 결정 — driving-app.js autoLine,
     운행일지·개인경비·법인카드 세 상신 창이 같은 함수). 결재란 칸은 담당 · 센터·파트장 · 팀장 · 사업부장 · 대표이사.
       상신자와 같은 센터·파트의 센터장·파트장 → 「센터·파트장」 칸
       같은 팀의 팀장                         → 「팀장」 칸
       같은 사업부의 사업부장                 → 「사업부장」 칸,  「대표이사」 칸은 비운다(빗금 — 상신자가 넣을 수 있다)
     본인이 그 장이면 그 칸은 비운다. 다만 사업부장(조직도 직책 — 맨 위 장)이 올리는 문서는 「사업부장」 칸에 본인,
     「대표이사」 칸에 조직도의 대표이사를 미리 채운다(2026-12-01 대표이사 전자 결재 — driving-app.js lineAt 의 top). 장이 없거나 둘 이상이거나 앱 계정이 없으면 비우고 상신 창에 까닭을 적는다.
     미리 채운 칸도 상신자가 칸마다 바꾸거나 비운다 — 결재선의 정본은 여전히 상신자다(2026-10-02 결정은 그대로).
     그래서 관리자가 할 일은 사람마다 **직책**(센터장·파트장·팀장·사업부장)과 **앱 계정**을 맞춰 두는 것이다.
     사업부별 결재란(2026-12): 결재란 칸은 규칙 주인 사업부의 묶음(C.boxSetFor) — 기본은 위 칸 그대로 · 연구소 팀장 · 실장 · 연구소장 ·
     시스템운영실 · 플랫폼개발실 파트장 · 팀장 · 실장(대표이사 칸은 모두 다섯째). 미리 보기 칸 이름은 C.setLabels(묶음), 결재선 지정 칸은
     C.apprBoxesFor(묶음), 맨 위 장 글의 칸 이름은 C.topBoxFor(묶음). 미리 보기 · 주황 점은 전결로 자르지 않은 가장 긴 결재선이다.
     새 C 함수가 없으면(앞 판 본체) 예전 기본 묶음 그대로 돈다.
     이 화면은 부서를 고르면 그 부서 직원의 자동 결재선을 미리 보이고, 결재선을 다 못 채우는 부서·사람을 주황으로 표시한다.
     예전 부서별 결재선(driving_approval_lines) 2건은 지우지 않고 그대로 두었다(더 읽지 않는다).
   · 결재선 지정(2026-10-14 사용자 「결재라인을 일일이 수정할 수 있게」): 직책으로 안 맞는 사람은 관리자가 사람 표의
     「결재선 지정」으로 칸마다 자동 · 비움 · 사람을 정한다(driving_line_override). 한 사람씩, 또는 고른 부서 모두에.
     상신 창은 이 지정을 자동보다 먼저 채운다(이번 기간 넣다 만 것 · 반려·회수된 결재선 다음). 표·미리보기·주황 경고는
     지정 + 자동을 합친 실제 결재선으로 센다 — 지정으로 고치면 경고가 사라진다.
   · 결재를 누르려면 앱 계정이 있어야 하므로, 사람마다 '계정 연결'을 보여 준다.
   · 사람 칸(2026-12-07 사람·설정 A Task 3 — personPane): 계정(아이디 + 로그인 메일 · 회사 메일 넣기 · 권한 ⋯ · 보는 범위 · 팀즈 알림 · 목록 숨기기) ·
     결재선(칸마다 직책 → 사람 · 「지정」 · 이 부서 모두 지정) · 이번 기간(운행일지만 — 운행 · 거리 · 비용 · 차량 · 교육 · 없음 표시 · 운행 기록).
     권한 · 이번 기간 값은 본체 C.perm · C.period 가 준다(예전 권한 관리 화면 viewPerm 은 지움 — ⋯ 항목 data-* 는 예전 그대로라 본체 누름 처리기가 받는다).
   · 사람을 지우지 않는다. '내리기'는 active=false 로 감출 뿐이다(기록이 남는다).
   · 쓰기는 서버 정책이 운행일지 관리자에게만 허락한다(화면에서 막는 것은 안내일 뿐).
   · 숨김(2026-12-02 알림 3판): 「조직도에 연결되지 않은 계정」 · 「회사 메일 없는 사람」에서 관리자가 숨긴 줄은 타일 수에서 뺀다(driving_list_hide ·
     RPC driving_set_list_hide). 표 · 함수가 없는 옛 서버(404)면 단추 · 딱지 없이 예전 그대로.
   · 그 자리 넣기: 숨김 표는 조직도에 들어올 때 받고(60초), 받은 것 · 바꾼 것은 다시 그리지 않고 타일 · 딱지 · 단추 · 창 머리에 그 자리에서 넣는다
     (찾기 칸 · 한글 조합 · 부서 나무 스크롤이 그대로 — 자리는 미리 잡아 둔다).
   · 팀즈 상태(2026-12-02 알림 3판 웹 2차): 회사 메일마다 팀즈로 받는지(notify_teams_status)를 숨김 표와 함께 받아 사람 표 계정 딱지 뒤에 딱지로
     (자리는 늘 잡음) · 「수정」 창 「팀즈 알림」 칸에서 「팀즈 다시 시도」 · 「메일로만 보내기」(RPC notify_set_teams_status — 창의 「저장」과 따로 바로).
   ═══════════════════════════════════════════════════════════════════════════ */
(window.DrvExtQ = window.DrvExtQ || []).push(function (C) {
  'use strict';
  var $ = C.$, esc = C.esc, ic = C.ic, n0 = C.n0;
  var RANKS = ['대표이사', '부사장', '전무', '상무', '이사', '수석', '책임', '선임', '사원', '대표', '차장'];

  var SEL = '';                                 // 고른 부서 키: '' = 전체, 'A' 사업부, 'A|B' 팀, 'A|B|C' 센터·파트
  var Q = '';                                   // 사람 찾기
  var OF = '';                                  // 정리할 것 걸러 보기: '' | 'noacct'(계정 없음) | 'nomail'(메일 없음)

  /** 조직도 · 결재란(결재선 지정)을 고칠 수 있나 — 최고 · 권한 관리자만(2026-12-03 scope1203 사용자 결정 3 · 서버 정책도 같음).
   *  본체 C.canCompany 가 좁은 범위 관리자(팀 · 사업부 · 소속 없음)면 거짓 — 단계 스위치 꺼짐 · 범위를 못 읽음이면 모든 관리자 참(지금 그대로).
   *  거짓이면 읽기 전용: 단추 자리만 · 위에 한 줄 · 숨김 표 · 팀즈 상태 표(전체 관리자 전용)를 읽지 않음. 앞 판 본체(손잡이 없음)면 관리자 그대로. */
  function canEdit() { var S = C.state(); return !!(S.ME && S.ME.is_admin) && (C.canCompany ? !!C.canCompany() : true); }
  /** 범위를 받았나(또는 못 읽음으로 끝났나) — 주소로 바로 들어오면 onGo 가 적재보다 먼저 돌아 범위가 아직 unknown 이다. 그때는 숨김 · 팀즈 상태 표를 기다린다
   *  (팀 관리자에게 서버가 거절하는 표를 부르고 알림을 띄우지 않게 — 적재 뒤 viewOrg 가 읽는다). 앞 판 본체(C.scope 없음)면 늘 참. */
  function scopeReady() { if (!C.scope) return true; var s = C.scope() || {}; return s.mode !== 'unknown' || !!s.err; }
  /** 읽기 전용 화면의 단추 자리 — 보이지 않는 같은 단추(같은 태그 · class · 글이라 상자 크기 · 줄 높이 · 칸 폭 그대로 — span 이면 1px 남짓 좁았다).
   *  data-* 가 없어 누름 처리기가 받지 않고, 보이지 않아 누르거나 초점이 갈 수 없다(tabindex -1 · aria-hidden 도). */
  function ghost(cls, t) { return '<button type="button" class="btn ' + cls + '" tabindex="-1" style="visibility:hidden" aria-hidden="true">' + t + '</button>'; }
  /** 아이디 · 메일 글 — 줄이 모자라면 「@」 앞에서만 끊는다(2026-12-03 표 가로 스크롤). 「@」 뒤(도메인)는 한 덩이 — 「example-」 붙임표에서 끊기지 않게.
   *  한 조각(.oid)으로 감싼다 — 상태 딱지(.st)는 inline-flex 라 조각이 갈리면 저마다 따로 놓여 줄을 못 바꾼다. */
  function atWrap(s) {
    s = String(s == null ? '' : s);
    var i = s.indexOf('@');
    return '<span class="oid">' + (i > 0 ? esc(s.slice(0, i)) + '<wbr><span class="onw">' + esc(s.slice(i)) + '</span>' : esc(s)) + '</span>';
  }
  var RO_NOTE = '조직도와 결재란은 권한 관리자만 고칠 수 있어요. 고칠 곳이 있으면 권한 관리자에게 말해 주세요.';
  /** 법인차(공용) 계정인가 — 본체의 법인차 표(C.isCar, 2026-12-01). 앞 판 본체면 없다 → 아무도 법인차가 아니다(예전 그대로). */
  function carAcct(u) { return !!(C.isCar && C.isCar(u)); }
  /** 조직도 어디에도 안 이어진 앱 계정(가입 대기·거절은 뺀다) — car 참이면 법인차 계정만, 거짓이면 법인차를 뺀 것. */
  function freeAccts(S, car) {
    var used = {};
    S.ORG.forEach(function (x) { if (x.username) used[x.username] = 1; });
    return Object.keys(S.PEOPLE).filter(function (u) {
      var pp = S.PEOPLE[u] || {};
      return !used[u] && (!pp.signup_status || pp.signup_status === 'active') && carAcct(u) === car;
    }).sort(function (a, b) { return C.nameOf(a).localeCompare(C.nameOf(b), 'ko'); });
  }
  /** 조직도에 이어 줘야 하는 계정 — 법인차는 뺀다(타일 수 · 주황, 2026-12-01). */
  function unlinkedAccts(S) { return freeAccts(S, false); }
  /** 법인차 계정 중 안 이어진 것 — 사람과 잇지 않아도 된다(문서는 상신 때 고른 제출자로 — 설계 §7-14). 연결 창 아래 묶음에만. */
  function carUnlinked(S) { return freeAccts(S, true); }
  /** 메일이 비었거나 회사 메일이 아닌가(팀즈 알림을 못 받는다). */
  function noMail(o) { return !/^[^@\s]+@atecmobility\.com$/i.test(String(o.email || '').trim()); }

  /* ══════════════════ 숨김 두 목록 (2026-12-02 알림 3판 — 계획 notify planB §2-10) ══════════════════
     acct = 안 이어진 계정(아이디) · nomail = 회사 메일 없는 조직도 줄(줄 번호). 숨긴 것은 타일 수에서만 빠지고 목록에는 그 자리에 남는다(풀 수 있게).
     EXTRA.who = 받은 관리자(다르면 비운다) · at = 받은 때(0 = 아직) · tried = 이 관리자로 받기를 시작했나(실패해도 — 다시 그릴 때마다 또 받지 않게) ·
     fail = 마지막 받기가 실패(다음에 들어올 때 다시) · hideOk = 받은 숨김이 있다 · miss = 표가 없는 옛 서버(404) · busy = 바꾸는 중인 줄('목록|ref' · 'ts|메일') ·
     tsOk = 팀즈 상태 표를 받았다(웹 2차) · ts = 소문자 메일 → 상태 줄(없으면 팀즈로 받는 중). */
  var EXTRA = { who: '', at: 0, loading: null, tried: false, fail: false, hideOk: false, miss: false, hide: { acct: {}, nomail: {} }, tsOk: false, ts: {}, busy: {} };
  var HIDE_RPC = '/rest/v1/rpc/driving_set_list_hide';
  /** 로그인한 관리자가 바뀌었으면(같은 탭에서 다시 로그인) 앞 관리자가 받은 것을 버린다. */
  function extraWho() {
    var me = C.myName();
    if (EXTRA.who === me) return;
    EXTRA = { who: me, at: 0, loading: null, tried: false, fail: false, hideOk: false, miss: false, hide: { acct: {}, nomail: {} }, tsOk: false, ts: {}, busy: {} };
  }
  /** 숨김 표 · 팀즈 상태 표를 함께 받는다 — 받은 뒤 다시 그리지 않고 paintExtra 로 그 자리에 넣는다. 404 = 옛 서버(조용히) · 그 밖 오류 = 알림 한 번
   *  (숨김이 실패하면 숨김 글, 팀즈 상태만 실패하면 팀즈 글), 받아 둔 것 그대로 · 다음에 들어올 때 다시. */
  function loadExtra() {
    extraWho();
    var who = EXTRA.who;
    if (!who) return Promise.resolve();
    if (EXTRA.loading) return EXTRA.loading;
    EXTRA.tried = true;
    var gone = function (e) { return e && /^HTTP 404 /.test(String(e.message || '')); };
    var p1 = C.fetchAll('/rest/v1/driving_list_hide?select=list,ref').then(function (rows) {
      if (EXTRA.who !== who) return null;
      var h = { acct: {}, nomail: {} };
      (rows || []).forEach(function (x) { if (x && h[x.list]) h[x.list][String(x.ref)] = 1; });
      EXTRA.hide = h; EXTRA.hideOk = true; EXTRA.miss = false; EXTRA.at = Date.now();
      return null;
    }, function (e) {
      if (EXTRA.who !== who) return null;
      if (gone(e)) { EXTRA.hide = { acct: {}, nomail: {} }; EXTRA.hideOk = false; EXTRA.miss = true; EXTRA.at = Date.now(); return null; }
      return e || {};
    });
    var p2 = C.fetchAll(TS_GET).then(function (rows) {
      if (EXTRA.who !== who) return null;
      var t = {};
      (rows || []).forEach(function (x) { if (x && x.email) t[tsKey(x.email)] = x; });
      EXTRA.ts = t; EXTRA.tsOk = true;
      return null;
    }, function (e) {
      if (EXTRA.who !== who) return null;
      if (gone(e)) { EXTRA.ts = {}; EXTRA.tsOk = false; return null; }
      return e || {};
    });
    var p = Promise.all([p1, p2]).then(function (er) {
      if (EXTRA.who !== who) return;
      EXTRA.fail = !!(er[0] || er[1]);
      var e = er[0] || er[1];
      if (!e) return;
      C.toast(e.authGone ? '로그인이 만료됐어요. 다시 로그인해 주세요.'
        : er[0] ? '숨김 표시를 불러오지 못했어요. 다시 열어 주세요.' : '팀즈 알림 상태를 불러오지 못했어요. 다시 열어 주세요.', true);
    }).then(function () {
      if (EXTRA.loading === p) EXTRA.loading = null;
      if (EXTRA.who === who) paintExtra();
    });
    EXTRA.loading = p;
    return p;
  }
  /** 'on' = 숨김을 켜고 끌 수 있음 · 'no' = 옛 서버(단추 · 딱지 없음) · 'wait' = 아직 못 받음(자리만 잡고 감춤). */
  // 읽기 전용(좁은 범위 관리자)은 숨김 표를 읽지 않는다 — 옛 서버(no)처럼 단추 · 딱지 없이 수는 지금 셈(2026-12-03 scope1203)
  function hideState() { return !canEdit() ? 'no' : EXTRA.hideOk ? 'on' : EXTRA.miss ? 'no' : 'wait'; }
  function hidOn(list, ref) { return !!(EXTRA.hideOk && EXTRA.hide[list] && EXTRA.hide[list][String(ref)]); }
  /** 안 이어진 계정(법인차 아님)을 보이는 것 · 숨긴 것으로, 법인차는 따로. */
  function unlinkedSplit(S) {
    var all = unlinkedAccts(S);
    return { vis: all.filter(function (u) { return !hidOn('acct', u); }), hid: all.filter(function (u) { return hidOn('acct', u); }), car: carUnlinked(S) };
  }
  /** 연결 창 머리 아래 글 — n 연결할 계정 · m 법인차 · k 숨긴 계정. */
  function unlinkedHead(n, m, k) {
    if (n) return n0(n) + '명';
    if (m) return '연결이 필요한 계정은 없어요 · 법인차 ' + n0(m) + '명';
    return k ? '연결이 필요한 계정은 없어요' : '0명';
  }
  /** 계정이 이어진 조직도 줄 중 회사 메일이 없는 줄(숨긴 것 포함). */
  function noMailRows(S) { return S.ORG.filter(function (o) { return o.username && S.PEOPLE[o.username] && noMail(o); }); }
  function unlDesc(n, k) { return n ? '눌러서 조직도의 누구인지 연결해 주세요.' : k ? '모두 연결됐어요. 숨긴 계정은 눌러서 볼 수 있어요.' : '모두 연결됐어요.'; }
  var NOMAIL_D = '팀즈와 메일 알림은 못 받아요. 앱을 쓰면 앱 알림만 가요.';
  /** 딱지 「숨김」 — 자리는 늘 잡고, 숨기지 않았으면 감춘다(글이 바뀌어도 줄이 안 움직이게). */
  function hidTag(list, ref) {
    var on = hidOn(list, ref);
    return '<span class="admtag ohid' + (on ? '' : ' off') + '" data-ohid="' + esc(list + '|' + ref) + '"' + (on ? '' : ' aria-hidden="true"') + '>숨김</span>';
  }
  /** 「숨기기 / 숨김 풀기」 한 단추(두 글을 겹쳐 폭이 늘 큰 글에 맞는다). 아직 못 받았으면 자리만 잡고 감춘다. */
  function hideBtn(list, ref, name) {
    var on = hidOn(list, ref), w = hideState() !== 'on', busy = !!EXTRA.busy[list + '|' + ref];
    return '<button class="btn sm ohide' + (w ? ' owait' : '') + '" data-ohide="' + list + '" data-ref="' + esc(String(ref)) + '" data-on="' + (on ? 1 : 0) + '"' +
      ' data-nm="' + esc(name) + '" aria-label="' + esc(name + ' ' + (on ? '숨김 풀기' : '숨기기')) + '"' + (w ? ' aria-hidden="true" tabindex="-1"' : '') +
      (busy ? ' aria-busy="true"' : '') + '><span class="ol" data-v="0">숨기기</span><span class="ol" data-v="1">숨김 풀기</span></button>';
  }
  /** 받은 숨김 · 바꾼 숨김을 다시 그리지 않고 넣는다 — 타일 두 개 · 딱지 · 단추 · 열린 연결 창 머리(요소는 data-* 로 다시 찾는다). */
  function paintExtra() {
    var S = C.state();
    if (S.VIEW !== 'org' || !S.LOADED) return;
    var sp = unlinkedSplit(S), w = hideState() !== 'on', nm = nomailN(S);
    // 사람 탭(2026-12-07) — 거름 칩 · 거르기 칸의 회사 메일 없음 수 · 「조직도에 연결 안 됨」 카드의 연결할 계정 수 · 설명(예전 타일 두 개 자리)
    Array.prototype.forEach.call(document.querySelectorAll('[data-ofn="nomail"]'), function (b) { b.textContent = n0(nm); });
    Array.prototype.forEach.call(document.querySelectorAll('option[data-ofo="nomail"]'), function (op) { op.textContent = '회사 메일 없음 ' + n0(nm); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-ounln]'), function (b) { b.textContent = n0(sp.vis.length); });
    var ud = canEdit() ? document.querySelector('[data-ounld]') : null;
    if (ud) ud.textContent = unlDesc(sp.vis.length, sp.hid.length);
    Array.prototype.forEach.call(document.querySelectorAll('[data-ohid]'), function (el) {
      var v = el.getAttribute('data-ohid'), i = v.indexOf('|'), on = hidOn(v.slice(0, i), v.slice(i + 1));
      el.classList.toggle('off', !on);
      if (on) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', 'true');
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-ohide]'), function (b) {
      var on = hidOn(b.dataset.ohide, b.dataset.ref);
      b.dataset.on = on ? '1' : '0';
      b.setAttribute('aria-label', (b.dataset.nm || '') + ' ' + (on ? '숨김 풀기' : '숨기기'));
      b.classList.toggle('owait', w);
      if (w) { b.setAttribute('aria-hidden', 'true'); b.setAttribute('tabindex', '-1'); } else { b.removeAttribute('aria-hidden'); b.removeAttribute('tabindex'); }
    });
    var sub = document.querySelector('#pSub .ounlsub');
    if (sub) sub.textContent = unlinkedHead(sp.vis.length, sp.car.length, sp.hid.length);
    // 팀즈 딱지(웹 2차) — data-s 만 바꾼다(네 글은 늘 겹쳐 있어 줄 높이 · 폭 그대로) · 열린 「수정」 창 「팀즈 알림」 칸도
    var now = Date.now();
    Array.prototype.forEach.call(document.querySelectorAll('[data-ots]'), function (el) { var s = tsView(tsOf(el.getAttribute('data-ots')), now).s; showOne(el, 'data-s', s, s); });
    // 사람 칸 「팀즈 알림」 줄(2026-12-07 Task 3) — 팀즈로 받는 중(ok) 글도 있다
    Array.prototype.forEach.call(document.querySelectorAll('[data-otsp]'), function (el) { var s = tsView(tsOf(el.getAttribute('data-otsp')), now).s; showOne(el, 'data-s', s, s || 'ok'); });
    paintTsWin();
  }
  function hideCopy() { var h = { acct: {}, nomail: {} }; ['acct', 'nomail'].forEach(function (l) { Object.keys(EXTRA.hide[l]).forEach(function (k) { h[l][k] = 1; }); }); return h; }
  function hideSaid(list, nm, ref, on) {
    if (list === 'acct') return on ? nm + ' 님의 계정(' + ref + ')을 숨겼어요. ‘연결되지 않은 계정’ 수에서 빠져요.' : nm + ' 님의 계정(' + ref + ') 숨김을 풀었어요.';
    return on ? nm + ' 님을 숨겼어요. ‘회사 메일 없는 사람’ 수에서 빠져요.' : nm + ' 님의 숨김을 풀었어요.';
  }
  function hideErr(list, v) {
    if (v === 'NOT_ALLOWED') return '운행일지 관리자만 바꿀 수 있어요.';
    if (v === 'BAD_TARGET') return list === 'acct' ? '그 계정을 찾지 못했어요.' : '그 사람을 조직도에서 찾지 못했어요.';
    if (v === 'AUTH') return '로그인이 만료됐어요. ' + C.retryHint('로그인이 만료됐어요.');
    return '바꾸지 못했어요. 잠시 후 다시 해 주세요.';
  }
  /** 숨김 RPC — 'ok' · 'NOT_ALLOWED' · 'BAD_TARGET' · 'BAD_INPUT' · 'AUTH'(401) · 'HTTP' · 'NET'. 던지지 않는다. */
  function hideCall(list, ref, on) {
    return C.apiRetry(HIDE_RPC, { method: 'POST', body: JSON.stringify({ p_actor: C.myName(), p_list: list, p_ref: String(ref), p_value: !!on }) })
      .then(function (r) {
        if (r.status === 401) return 'AUTH';
        if (!r.ok) return 'HTTP';
        return r.json().catch(function () { return 'HTTP'; });
      }, function () { return 'NET'; });
  }
  function busyMark(list, ref, on) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-ohide]'), function (b) {
      if (b.dataset.ohide !== list || b.dataset.ref !== String(ref)) return;
      if (on) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy');
    });
  }
  /** 「숨기기 / 숨김 풀기」 — 단추는 disabled 로 바꾸지 않고 aria-busy(초점 그대로) · 그동안 같은 줄 누름 무시 · 끝나면 그 자리에서 고친다. */
  function runHide(btn) {
    var list = btn.dataset.ohide, ref = btn.dataset.ref, key = list + '|' + ref;
    if (EXTRA.busy[key] || hideState() !== 'on') return;
    var on = btn.dataset.on !== '1', nm = btn.dataset.nm || '', who = EXTRA.who;
    EXTRA.busy[key] = 1;
    busyMark(list, ref, true);
    hideCall(list, ref, on).then(function (v) {
      if (EXTRA.who !== who) return;
      if (v === 'ok') {
        var h = hideCopy();
        if (on) h[list][ref] = 1; else delete h[list][ref];
        EXTRA.hide = h;
        paintExtra();
        C.toast(hideSaid(list, nm, ref, on));
        return;
      }
      C.toast(hideErr(list, v), true);
    }).then(function () { delete EXTRA.busy[key]; busyMark(list, ref, false); });
  }
  /** 숨긴 계정을 연결했으면 그 숨김 표시도 지운다(한 번 · 실패해도 연결은 그대로). */
  function unhideLinked(u) {
    var who = EXTRA.who;
    hideCall('acct', u, false).then(function (v) {
      if (v !== 'ok' || EXTRA.who !== who) return;
      var h = hideCopy(); delete h.acct[u]; EXTRA.hide = h;
    });
  }

  /* ══════════════════ 팀즈 상태 (2026-12-02 알림 3판 웹 2차 — 계획 notify planB §2-10 (마)(바)) ══════════════════
     상태 줄이 없거나 ok = 팀즈로 먼저 보냄(딱지 없음). failing 이면 메일도 안 감(mail_bad_at) → 메일로만(관리자가 정함) → 다시 시도 날 전(팀즈 안 됨) →
     날 지남(팀즈 다시 시도) 차례로 본다. 글이 바뀌는 자리는 모두 겹치기 칸 — 바꿀 때는 data-s · data-mode 만 고친다. */
  var TS_GET = '/rest/v1/notify_teams_status?select=email,state,mail_only,retry_at,failing_since,mail_bad_at';
  var TS_RPC = '/rest/v1/rpc/notify_set_teams_status';
  var TS_TAGS = [['fail', '팀즈 안 됨'], ['mail', '메일로만'], ['due', '팀즈 다시 시도'], ['bad', '메일도 안 감']];
  var TS_KEYS = ['', 'fail', 'mail', 'due', 'bad'];
  var TS_FREE = '이 단추는 ‘저장’과 따로 바로 바뀌어요.', TS_LOCK = '메일을 저장한 뒤에 바꿀 수 있어요.';
  function tsKey(email) { return String(email || '').trim().toLowerCase(); }
  /** 그 메일의 팀즈 상태 줄 — 표를 못 받았거나 줄이 없으면 null. */
  function tsOf(email) { return EXTRA.tsOk ? EXTRA.ts[tsKey(email)] || null : null; }
  /** 다시 시도 날을 「M월 D일」(한국 시간 · 월과 일 사이는 줄이 갈리지 않는 빈칸) — 날이 없으면 가장 긴 꼴(겹치기 칸 자리 잡기에만 쓴다). */
  function tsDay(st) {
    var t = st && st.retry_at ? Date.parse(st.retry_at) : NaN;
    if (!isFinite(t)) return '12월 31일';
    var d = new Date(t + 9 * 3600e3);
    return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일';
  }
  /** 다섯 상태 글 — 「팀즈 안 됨」 글에 그 줄의 날짜. */
  function tsTexts(st) {
    return { '': '팀즈로 먼저 보내요. 팀즈로 못 받으면 회사 메일로 다시 보내요.', fail: '팀즈로 받지 못해 회사 메일로 보내요. ' + tsDay(st) + '에 팀즈로 다시 보내 볼게요.',
      mail: '관리자가 정해 회사 메일로만 보내요.', due: '다음 알림은 팀즈로 다시 보내요. 못 받으면 회사 메일로 보내요.', bad: '팀즈와 회사 메일 모두 받지 못했어요. 메일 주소를 확인해 주세요.' };
  }
  /** 상태 줄 → { s: '' | 'fail' | 'mail' | 'due' | 'bad', text, btn: 'retry' | 'mail' }. */
  function tsView(st, now) {
    var s = '';
    if (st && st.state === 'failing') {
      var due = st.retry_at ? Date.parse(st.retry_at) : NaN;
      s = st.mail_bad_at ? 'bad' : st.mail_only ? 'mail' : isFinite(due) && due > now ? 'fail' : 'due';
    }
    return { s: s, text: tsTexts(st)[s], btn: s === '' || s === 'due' ? 'mail' : 'retry' };
  }
  /** 표 딱지 글(찾기 칸에 쓴다) — 숨김이면 ''. */
  function tsLabel(email) {
    var s = tsView(tsOf(email), Date.now()).s;
    return TS_TAGS.filter(function (x) { return x[0] === s; }).map(function (x) { return x[1]; })[0] || '';
  }
  /** 겹친 글 중 하나만 보이게 — 속성(data-s · data-mode)을 v 로 바꾸고, data-v 가 shown 인 글만 aria-hidden 을 뺀다(shown '' = 모두 숨김). */
  function showOne(box, attr, v, shown) {
    if (!box) return;
    box.setAttribute(attr, v);
    Array.prototype.forEach.call(box.children, function (k) {
      if (shown && k.getAttribute('data-v') === shown) k.removeAttribute('aria-hidden'); else k.setAttribute('aria-hidden', 'true');
    });
  }
  /** 사람 표 딱지 자리 — 회사 메일 줄에는 늘(받기 전 · 옛 서버면 모두 숨김). */
  function tsTag(email) {
    var s = tsView(tsOf(email), Date.now()).s;
    return '<span class="ots" data-ots="' + esc(tsKey(email)) + '" data-s="' + s + '">' + TS_TAGS.map(function (x) {
      return '<span data-v="' + x[0] + '"' + (x[0] === s ? '' : ' aria-hidden="true"') + '>' + x[1] + '</span>';
    }).join('') + '</span>';
  }
  /** 「수정」 창 「팀즈 알림」 칸 본문 — 상태 표를 읽었고 저장된 메일이 회사 메일일 때만(아니면 ''). */
  function tsField(o) {
    if (!o || !EXTRA.tsOk || noMail(o)) return '';
    var em = tsKey(o.email), st = tsOf(em), v = tsView(st, Date.now()), T = tsTexts(st);
    var co = C.state().ORG.filter(function (x) { return String(x.id) !== String(o.id) && tsKey(x.email) === em; }).map(function (x) { return x.name; });
    return '<div class="ots-f" data-tsmail="' + esc(em) + '" data-nm="' + esc(o.name) + '">' +
      '<div class="ots-t" aria-live="polite" data-s="' + v.s + '">' + TS_KEYS.map(function (k) {
        return '<span data-v="' + (k || 'ok') + '"' + (k === v.s ? '' : ' aria-hidden="true"') + '>' + esc(T[k]) + '</span>';
      }).join('') + '</div>' +
      '<button type="button" class="btn sm ots-b" id="oTsBtn" data-mode="' + v.btn + '"><span data-v="retry"' + (v.btn === 'retry' ? '' : ' aria-hidden="true"') + '>팀즈 다시 시도</span>' +
      '<span data-v="mail"' + (v.btn === 'mail' ? '' : ' aria-hidden="true"') + '>메일로만 보내기</span></button>' +
      '<div class="ots-h" data-s="free"><span data-v="free">' + TS_FREE + '</span><span data-v="lock" aria-hidden="true">' + TS_LOCK + '</span></div>' +
      (co.length ? '<div class="ots-co">같은 메일을 쓰는 ' + esc(co.join(', ')) + '도 함께 바뀌어요.</div>' : '') + '</div>';
  }
  /** 열린 창의 「팀즈 알림」 칸을 그 자리에서 — 상태 글 · 단추 글. */
  function paintTsWin() {
    var f = document.querySelector('#pBody .ots-f');
    if (!f) return;
    var v = tsView(tsOf(f.dataset.tsmail), Date.now());
    showOne(f.querySelector('.ots-t'), 'data-s', v.s, v.s || 'ok');
    showOne($('oTsBtn'), 'data-mode', v.btn, v.btn);
  }
  /** 회사 메일 칸을 고치는 중이면(저장된 메일과 다름) 단추를 잠그고 도움 줄을 바꾼다 — 겹치기라 높이 그대로. */
  function tsLock() {
    var f = document.querySelector('#pBody .ots-f'), b = $('oTsBtn'), inp = $('oEmail');
    if (!f || !b || !inp) return;
    var lock = tsKey(inp.value) !== f.dataset.tsmail;
    showOne(f.querySelector('.ots-h'), 'data-s', lock ? 'lock' : 'free', lock ? 'lock' : 'free');
    if (lock) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
  }
  function tsErr(v) {
    if (v === 'BAD_TARGET') return '그 메일을 조직도에서 찾지 못했어요.';
    return hideErr('', v);
  }
  /** 「팀즈 다시 시도」 · 「메일로만 보내기」 — 창의 「저장」과 따로 바로 RPC. 단추는 disabled 로 바꾸지 않고 aria-busy(초점 그대로) ·
   *  기다리는 동안 누름 무시 · 'ok' 면 EXTRA.ts 새 객체 · 창 글 · 단추 · 뒤 표 딱지를 그 자리에서. 「고친 것」 셈(personSig)에 들지 않는다. */
  function runTs(email, mode, name) {
    var key = 'ts|' + email, who = EXTRA.who, b = $('oTsBtn'), inp = $('oEmail');
    if (EXTRA.busy[key] || !EXTRA.tsOk || (mode !== 'retry' && mode !== 'mail')) return;
    if (inp && tsKey(inp.value) !== email) return;                 // 고치는 중인 메일 — 저장한 뒤에
    EXTRA.busy[key] = 1;
    if (b) b.setAttribute('aria-busy', 'true');
    C.apiRetry(TS_RPC, { method: 'POST', body: JSON.stringify({ p_actor: C.myName(), p_email: email, p_mode: mode }) })
      .then(function (r) {
        if (r.status === 401) return 'AUTH';
        if (!r.ok) return 'HTTP';
        return r.json().catch(function () { return 'HTTP'; });
      }, function () { return 'NET'; })
      .then(function (v) {
        if (EXTRA.who !== who) return;
        if (v !== 'ok') { C.toast(tsErr(v), true); return; }
        var t = {}, was = EXTRA.ts[email] || { email: email }, nx = {};
        Object.keys(EXTRA.ts).forEach(function (k) { t[k] = EXTRA.ts[k]; });
        Object.keys(was).forEach(function (k) { nx[k] = was[k]; });
        var set = mode === 'mail' ? { state: 'failing', mail_only: true, retry_at: null }
          : { state: 'ok', mail_only: false, fails: 0, retry_at: null, failing_since: null, mail_bad_at: null };
        Object.keys(set).forEach(function (k) { nx[k] = set[k]; });
        t[email] = nx; EXTRA.ts = t;
        paintTsWin();
        paintExtra();
        C.toast(mode === 'mail' ? name + ' 님에게는 알림을 회사 메일로만 보내요.' : name + ' 님에게 다음 알림부터 팀즈로 다시 보내 볼게요.');
      })
      .then(function () { delete EXTRA.busy[key]; var x = $('oTsBtn'); if (x) x.removeAttribute('aria-busy'); });
  }
  /** 숨김 · 연결 창 모양 — 처음 그릴 때 한 번(carTagCss 꼴 — driving-v2.html 은 고치지 않는다). 글이 바뀌는 자리는 겹치기 칸(고정 px 폭 없음). */
  function orgMarkCss() {
    if (document.getElementById('orgMarkCss')) return;
    var s = document.createElement('style');
    s.id = 'orgMarkCss';
    s.textContent =
      '.ohide{display:inline-grid;align-items:center;justify-items:center}' +
      '.ohide .ol{grid-area:1/1}' +
      '.ohide[data-on="0"] .ol[data-v="1"],.ohide[data-on="1"] .ol[data-v="0"]{visibility:hidden}' +
      '.ohide.owait{visibility:hidden}' +
      '.admtag.ohid{color:var(--ink-700);background:var(--ink-100);vertical-align:baseline}' +
      '.ohid.off{visibility:hidden}' +
      '.otile .d{min-height:3em}' +
      // 읽기 전용 타일(div — 2026-12-03 scope1203): 누를 수 없음을 손 모양 · 테두리로
      '.otile.ro{cursor:default}.otile.ro:not(.warn):hover{border-color:var(--ink-200)}' +
      '#panel .ph > div:has(.ounlsub){min-width:0}' +
      '#panel .ph .s .ounlsub{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.omain td .ohide{display:grid;width:max-content;margin-top:6px}' +
      '.ounl select{width:100%;min-width:0}' +
      '@media (min-width:821px){.ounl td.osel{min-width:240px}.ounl td.ract{white-space:nowrap}.ounl td.ract .ohide{margin-right:6px}}' +
      '@media (max-width:820px){.ounl td.osel{flex:1 1 100%}}' +
      // 팀즈 딱지 · 「팀즈 알림」 칸(웹 2차) — 겹치기 칸(글이 바뀌어도 상자 그대로 · 고정 px 폭 없음)
      '.ots,.ots-t,.ots-b,.ots-h{display:inline-grid}' +
      '.ots>span,.ots-t>span,.ots-b>span,.ots-h>span{grid-area:1/1;visibility:hidden}' +
      '.ots[data-s="fail"]>[data-v="fail"],.ots[data-s="mail"]>[data-v="mail"],.ots[data-s="due"]>[data-v="due"],.ots[data-s="bad"]>[data-v="bad"],' +
      '.ots-t[data-s=""]>[data-v="ok"],.ots-t[data-s="fail"]>[data-v="fail"],.ots-t[data-s="mail"]>[data-v="mail"],.ots-t[data-s="due"]>[data-v="due"],.ots-t[data-s="bad"]>[data-v="bad"],' +
      '.ots-b[data-mode="retry"]>[data-v="retry"],.ots-b[data-mode="mail"]>[data-v="mail"],.ots-h[data-s="free"]>[data-v="free"],.ots-h[data-s="lock"]>[data-v="lock"]{visibility:visible}' +
      '.ots{margin-left:6px;font-size:12px;color:var(--ink-500);white-space:nowrap;vertical-align:baseline;align-items:center}' +
      // 기준선 = 계정 딱지(.st — inline-flex · 가운데 맞춤 · 앞 점 5px) 글자 — 같은 높이의 빈 첫 칸을 두어 같은 방법으로 기준선을 잡는다(폭 0)
      '.ots::before{content:"";grid-area:1/1;width:0;height:5px}' +
      '.ots-f{display:grid;justify-items:start;row-gap:8px;min-width:0}' +
      '.ots-t{justify-self:stretch;font-size:14px;line-height:1.6;color:var(--ink-900)}' +
      '.ots-b{align-items:center;justify-items:center}' +
      '.ots-b[aria-disabled="true"]{opacity:.5;cursor:not-allowed}' +
      '.ots-h,.ots-co{font-size:13px;line-height:1.6;color:var(--ink-600)}' +
      '.frow:has(> .fbody > .ots-f:first-child){align-items:baseline}';
    document.head.appendChild(s);
  }

  function nodeKey(o, depth) { return [o.division, o.team, o.unit].slice(0, depth).join('|'); }
  function parts(k) { return k ? k.split('|') : []; }
  function inNode(o, k) {
    var p = parts(k);
    return (!p[0] || o.division === p[0]) && (p.length < 2 || o.team === p[1]) && (p.length < 3 || o.unit === p[2]);
  }
  function nodeName(k) { if (k === UNL) return '연결 안 됨'; var p = parts(k); return p.length ? (p[p.length - 1] || p[p.length - 2]) : '전체'; }
  /** 나무 마디 「조직도에 연결 안 됨」의 키 — 조직도 줄이 없는 계정(사람 탭 u: 줄)만 든다(2026-12-07 사람·설정 A). */
  var UNL = '-';
  /** 조직도 줄의 나무 마디 키 — 가장 아래 자리(팀 없이 파트만이면 「사업부||파트」 — 나무와 같은 꼴). */
  function rowNode(o) { return o.unit ? [o.division, o.team || '', o.unit].join('|') : o.team ? nodeKey(o, 2) : nodeKey(o, 1); }
  /** 부서 카드 직책 예시 — 묶음별(2026-12 사업부별 결재란, 기본은 지금 글). */
  var ROLE_HINT = { v2: '센터장, 파트장, 팀장, 사업부장', r1: '팀장, 실장, 사업부장', s1: '파트장, 팀장, 실장' };

  /* ══════════════════ 자동 결재선 미리보기 (2026-10-14) ══════════════════
     계산은 상신 창과 같은 함수(C.lineAt · C.autoLine — driving-app.js)로 한다. 여기서 따로 규칙을 만들지 않는다. */
  function posOf(o) { return { division: o.division || '', team: o.team || '', unit: o.unit || '' }; }
  function nodePos(k) { var p = parts(k); return { division: p[0] || '', team: p[1] || '', unit: p[2] || '' }; }
  /** 그 사람(조직도 행)의 실제 결재선 — 관리자 지정(있으면) + 자동. 상신 창이 그 사람에게 미리 채울 것과 같다(2026-10-14).
   *  over = 관리자 지정이 있는가. */
  function lineOf(o) {
    var al = C.lineAt(posOf(o), o), b = o.username ? C.lineOverride(o.username) : null;
    if (!b) { al.over = false; return al; }
    var m = C.applyOverride(al, b, o.username);
    m.over = true;
    return m;
  }
  /** 묶음의 관리자 지정 칸 셋(앞 판 본체면 C.APPR_BOXES — 기본 묶음). */
  function apprBoxesOf(set) { return C.apprBoxesFor ? C.apprBoxesFor(set || 'v2') : C.APPR_BOXES; }
  /** 지정 칸들을 견주는 글(같은 지정인지). 키 없음 = '*'. 묶음 밖 키(다른 묶음 칸)도 견준다(2026-12 사업부별 결재란). */
  function boxSig(b, set) {
    var AB = apprBoxesOf(set), own = Object.prototype.hasOwnProperty;
    var ks = AB.concat(Object.keys(b || {}).filter(function (k) { return AB.indexOf(k) < 0; }).sort());
    return ks.map(function (k) { return k + '=' + (own.call(b || {}, k) ? b[k] : '*'); }).join('|');
  }
  /** 부서(정확히 그 자리)에 있는 앱 계정 직원. */
  /** 직접 골라야 하는 칸 수 — 지정한 결재자가 결재할 수 없어 조직도로 채운 칸(keep)은 빼고 센다(2026-10-14 검증로봇). */
  function need(ln) { return ln.notes.filter(function (n) { return !n.keep; }).length; }
  function members(k) {
    var S = C.state(), p = parts(k);
    return S.ORG.filter(function (o) {
      return o.active !== false && o.username && S.PEOPLE[o.username] &&
        (o.division || '') === (p[0] || '') && (o.team || '') === (p[1] || '') && (o.unit || '') === (p[2] || '');
    });
  }
  /** 부서 미리보기 결재선 — 그 자리 직원이 모두 같은 지정이면 그 지정을 얹고(over), 아니면 자동. nOv = 지정된 직원 수. */
  function nodeLine(k) {
    var ch = C.lineAt(nodePos(k), null), mem = members(k);
    var ovs = mem.map(function (o) { return C.lineOverride(o.username); }), nOv = ovs.filter(Boolean).length;
    if (mem.length && nOv === mem.length && ovs.every(function (b) { return boxSig(b, ch.set) === boxSig(ovs[0], ch.set); })) {
      var m = C.applyOverride(ch, ovs[0], null);
      m.over = true; m.nOv = nOv; m.mem = mem.length;
      return m;
    }
    ch.over = false; ch.nOv = nOv; ch.mem = mem.length;
    return ch;
  }
  /** 결재선을 지정할 수 있는가 — 조직도를 고칠 수 있는 관리자(canEdit — 최고 · 권한 관리자, 2026-12-03)이고 서버에 표가 있을 때만. */
  function canLov() { var S = C.state(); return !!(S.ME && S.ME.is_admin && C.lineOvOk()) && canEdit(); }
  /** 결재선 한 줄(이름만) — 표 칸에 넣는다. */
  function lineText(steps) {
    return steps.map(function (s) { return C.nameOf(s.approver) + '(' + s.box + ')'; }).join(' → ');
  }
  /** 결재란 모양 그대로 — 담당 · 센터·파트장 · 팀장 · 사업부장 · 대표이사, 빈칸은 빗금 칸.
   *  set = 그 결재선의 묶음(부서는 그 노드 사업부, 사람은 그 줄 — lineAt 결과 set) — 칸 이름이 그 묶음(2026-12 사업부별 결재란). */
  function lineHtml(steps, set) {
    var labels = set && C.setLabels ? C.setLabels(set) : C.BOXES;
    return '<div class="oline">' + labels.map(function (b, i) {
      var s = i === 0 ? null : steps.filter(function (x) { return x.box === b; })[0];
      return (i ? '<span class="oarrow">→</span>' : '') + '<span class="ostep' + (i === 0 ? ' me' : '') + '" data-obox="' + esc(b) + '"><em>' + esc(b) + ' 칸</em>' +
        (i === 0 ? '<b>상신자</b>' : s ? '<b>' + esc(C.nameOf(s.approver)) + '</b>' : '<b><small>/ 비움</small></b>') + '</span>';
    }).join('') + '</div>';
  }
  function notesHtml(notes) {
    return notes.length ? '<div class="onotes">' + notes.map(function (n) {
      return '<div data-onote="' + esc(n.box) + '">' + ic('alert', 13) + '<span>' + esc(n.t) + '</span></div>';
    }).join('') + '</div>' : '';
  }

  /* ══════════════════ 사람 탭 줄 (2026-12-07 사람·설정 A Task 2) ══════════════════
     줄 = 조직도 줄(계정 없음 포함 · 같은 아이디가 두 줄이면 두 줄) + 조직도에 연결 안 된 계정(나무 「조직도에 연결 안 됨」 마디 '-').
     칸 키 = 'o:<조직도 id>' 또는 'u:<아이디>' — 정보 수정은 조직도 id, 결재선 지정 · 권한은 아이디에 건다(Task 3 사람 칸).
     운전 안 함 · 법인차 계정도 줄에 넣고 칩으로 보인다. 결재선 칩 글은 예전 조직도 표 글 그대로(다 채움 · N칸 직접 · 지정 무효 N칸 · 계정 없음). */
  /** 거름 — 운행일지(d)면 「이번 기간 기록 없음」을 더한다(지금 불러온 기간의 운행으로 센다). */
  var PF = [['', '모두'], ['short', '결재선 못 채움'], ['nomail', '회사 메일 없음'], ['nolmail', '로그인 메일 없음'], ['noacct', '앱 계정 없음'], ['admin', '관리자'], ['notrip', '이번 기간 기록 없음']];
  /** 로그인 메일(2026-12-07 Task 3 고침 — 예전 권한 표 「메일 없음」 거르기 · 메일 찾기를 사람 탭으로) — 본체 C.loginMail. 메일 로그인이 없는 서버면 거르기 줄도 없음. */
  function lmOn() { return !!(C.loginMail && C.loginMail.on()); }
  function lmOf(u) { return lmOn() && u ? C.loginMail.of(u) : null; }
  /** 로그인 메일 목록 상태 — 'wait' 받는 중 · 'fail' 못 받음 · 'ok' 받음(앞 판 본체는 st 가 없어 ok). 받기 전에는 거르기 수를 붙이지 않는다(0 으로 보이지 않게, 2026-12-07 Task 4). */
  function lmSt() { return lmOn() && C.loginMail.st ? C.loginMail.st() : 'ok'; }
  function peopleFilters(mode) { return PF.filter(function (x) { return (x[0] !== 'notrip' || mode === 'd') && (x[0] !== 'nolmail' || lmOn()); }); }
  /** 지금 메뉴 갈래(d · x · c) — 앞 판 본체(손잡이 없음)면 운행일지. */
  function navMode() { return C.navMode ? C.navMode() : 'd'; }
  /** 결재선 칩 { t, cls } — 계정이 있는 조직도 줄은 실제 결재선(관리자 지정 + 자동)으로, 계정 없음 · 연결 안 됨은 글만. */
  function lineChip(o, has) {
    if (!o) return { t: '연결 안 됨', cls: 'dim' };
    if (!has) return { t: '계정 없음', cls: 'dim' };
    var ln = lineOf(o);
    if (need(ln)) return { t: need(ln) + '칸 직접', cls: 'warn' };
    if (ln.notes.length) return { t: '지정 무효 ' + ln.notes.length + '칸', cls: 'neu' };
    return { t: '다 채움', cls: 'ok' };
  }
  /** 조직도 어디에도 안 이어진 계정 전부(법인차 포함) — 이름 차례. */
  function freeAll(S) {
    return freeAccts(S, false).concat(freeAccts(S, true)).sort(function (a, b) { return C.nameOf(a).localeCompare(C.nameOf(b), 'ko'); });
  }
  /** 사람 줄 전부 — { key, org, user, name, rank, unitPath, node, acct: 'ok'|'none', mail(회사 메일 · 없으면 ''), lineChip, isAdmin, flags }. */
  function peopleRows() {
    var S = C.state(), U = S.USERS || {}, rows = [];
    var adm = function (u) { return !!(u && U[u] && U[u].is_admin); }, nodrv = function (u) { return !!(u && U[u] && U[u].uses_driving === false); };
    S.ORG.forEach(function (o) {
      if (o.active === false) return;
      var u = o.username || '', has = !!(u && S.PEOPLE[u]), ln = has ? lineOf(o) : null;
      rows.push({ key: 'o:' + o.id, org: o, user: u, name: o.name || '', rank: o.rank || '', unitPath: [o.division, o.team, o.unit].filter(Boolean),
        node: rowNode(o), acct: has ? 'ok' : 'none', mail: noMail(o) ? '' : String(o.email || '').trim(), lineChip: lineChip(o, has), isAdmin: has && adm(u),
        flags: { car: has && carAcct(u), nodrv: has && nodrv(u), gone: !!(u && !has), out: !!o.outsourced, over: !!(ln && ln.over), need: ln ? need(ln) : 0 } });
    });
    freeAll(S).forEach(function (u) {
      var pp = S.PEOPLE[u] || {};
      rows.push({ key: 'u:' + u, org: null, user: u, name: C.nameOf(u), rank: pp.position || '', unitPath: [], node: UNL, acct: 'ok', mail: '',
        lineChip: lineChip(null, true), isAdmin: adm(u), flags: { car: carAcct(u), nodrv: nodrv(u), gone: false, out: false, over: false, need: 0 } });
    });
    return rows;
  }
  /** 이번 기간 운행 수(아이디별) — 같은 운행 목록이면 다시 세지 않는다. */
  var TRIP_N = { src: null, by: {} };
  function tripsBy(S) {
    if (TRIP_N.src !== S.TRIPS) {
      var by = {};
      (S.TRIPS || []).forEach(function (t) { if (t && t.username) by[t.username] = (by[t.username] || 0) + 1; });
      TRIP_N = { src: S.TRIPS, by: by };
    }
    return TRIP_N.by;
  }
  /** 이번 기간 기록 없음 — 운행일지를 쓰는 계정(운전 안 함 · 법인차 뺌)인데 지금 불러온 기간 운행이 0건이고 「없음 표시」도 없는 사람(직원 현황 「기록 없음」과 같은 셈). */
  function noTrip(r) {
    var S = C.state(), U = S.USERS || {}, u = r.user;
    if (r.acct !== 'ok' || !u || !U[u] || U[u].uses_driving === false || r.flags.car) return false;
    if (tripsBy(S)[u]) return false;
    var k = S.CYCKEY && String(S.CYCKEY).indexOf('~') < 0 ? S.CYCKEY : '';
    return !(k && C.noneEffective && C.noneEffective('driving', u, k, 0, ((C.apprOf && C.apprOf(u, k)) || {}).status || ''));
  }
  /** 거름 하나를 지나는가. */
  function rowPass(r, of) {
    if (!of) return true;
    if (of === 'short') return r.acct === 'ok' && !!r.org && r.flags.need > 0;
    if (of === 'nomail') return r.acct === 'ok' && !!r.org && noMail(r.org);
    if (of === 'nolmail') { var lm = r.acct === 'ok' ? lmOf(r.user) : null; return !!lm && lm.pm === '0'; }   // 계정은 있는데 로그인 메일 없음(예전 권한 표 data-pm 0)
    if (of === 'noacct') return !!r.org && r.acct === 'none';
    if (of === 'admin') return r.isAdmin;
    if (of === 'notrip') return noTrip(r);
    return true;
  }
  /** 고른 나무 마디 안인가 — '' 전체 · '-' 연결 안 됨 · 그 밖은 조직도 자리(아래 마디 포함). */
  function rowIn(r, k) {
    if (!k) return true;
    if (k === UNL) return r.node === UNL;
    return !!r.org && inNode(r.org, k);
  }
  /** 거름 칩 · 거르기 칸 수 — 회사 메일 없음은 숨긴 줄을 뺀다(예전 타일 그대로 · 2026-12-02). */
  function filterCounts(all) {
    var c = {};
    PF.forEach(function (x) { if (x[0]) c[x[0]] = 0; });
    all.forEach(function (r) {
      PF.forEach(function (x) {
        if (!x[0] || !rowPass(r, x[0])) return;
        if (x[0] === 'nomail' && hidOn('nomail', r.org.id)) return;
        c[x[0]]++;
      });
    });
    return c;
  }
  /** 회사 메일 없음 수(숨긴 줄 뺌) — 그 자리 넣기(paintExtra)가 쓴다. */
  function nomailN(S) { return noMailRows(S).filter(function (o) { return o.active !== false && !hidOn('nomail', o.id); }).length; }
  /** 사람 표에 보이는 줄 — 고른 마디 · 거름 · 찾는 말(화면과 엑셀이 같은 것을 쓴다). 숨긴 줄은 「숨김」 · 팀즈 딱지 글로도 찾는다(2026-12-02). */
  function shownRows(all) {
    var S = C.state(), q = Q.trim().toLowerCase();
    return (all || peopleRows()).filter(function (r) {
      if (!rowIn(r, SEL) || !rowPass(r, OF)) return false;
      if (!q) return true;
      var o = r.org || {}, ts = r.acct === 'ok' && r.org && !noMail(o) ? tsLabel(o.email) : '';
      var hid = r.org ? hidOn('nomail', o.id) : hidOn('acct', r.user), lm = r.acct === 'ok' ? lmOf(r.user) : null;
      return [r.name, r.rank, o.role || '', o.duty || '', o.division || '', o.team || '', o.unit || '', r.user, o.email || '', lm && lm.mail ? lm.mail : '', hid ? '숨김' : '', ts,
        r.isAdmin ? '관리자' : '', r.org ? '' : (S.PEOPLE[r.user] || {}).dept || ''].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }

  /* ══════════════════ 조직도 엑셀 내려받기 (2026-12-02 사용자가 고른 기능 15 ①) ══════════════════
     지금 보이는 사람(부서 · 걸러 보기 · 찾는 말 그대로)과 표의 열 그대로 + 「숨김」 열. 소속은 사업부 › 팀 › 센터·파트, 계정 · 메일은 두 열로.
     파일은 xlsx.js 의 zip 으로 만든다(라이브러리 없음 · 값만 — 수식 없음). */
  function orgXlsx() {
    var X = window.Xlsx;
    if (!X || !X.zip || !C.saveBlob) { C.toast('엑셀 모듈을 불러오지 못했어요. 새로고침해 주세요.', true); return; }
    // 사람 탭(2026-12-07) — 표에 보이는 줄 그대로(조직도에 연결 안 된 계정 줄은 소속 「조직도에 연결 안 됨」)
    var S = C.state(), people = shownRows();
    if (!people.length) { C.toast('내려받을 사람이 없어요.', true); return; }
    var head = ['이름', '직급', '직책', '소속', '담당 업무', '앱 계정', '회사 메일', '결재선', '숨김'];
    var rows = people.map(function (r) {
      var o = r.org;
      if (!o) return [r.name, r.rank, '', '조직도에 연결 안 됨', '', r.user, '', '', hidOn('acct', r.user) ? '숨김' : ''];
      var has = r.acct === 'ok', ln = has ? lineOf(o) : null;
      return [o.name + (o.outsourced ? ' (외주)' : ''), o.rank || '', o.role || '', [o.division, o.team, o.unit].filter(Boolean).join(' › '), o.duty || '',
        o.username ? o.username + (has ? '' : ' (없어진 계정)') : '없음',
        has ? (noMail(o) ? '메일 없음' : String(o.email || '').trim()) : '',
        ln ? (ln.steps.length ? lineText(ln.steps) : '비움') : '',
        has && noMail(o) && hidOn('nomail', o.id) ? '숨김' : ''];
    });
    var cell = function (c, r, v, s) {
      var ref = X.colName(c) + r;
      return v === '' || v == null ? '<c r="' + ref + '" s="' + s + '"/>' : '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + X.esc(v) + '</t></is></c>';
    };
    var data = [head].concat(rows).map(function (r, i) {
      return '<row r="' + (i + 1) + '">' + r.map(function (v, c) { return cell(c, i + 1, v, i ? 0 : 1); }).join('') + '</row>';
    }).join('');
    var W = [12, 8, 10, 30, 22, 14, 28, 44, 7];
    var X0 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/', REL = NS + 'officeDocument/2006/relationships';
    var sheet = X0 + '<worksheet xmlns="' + NS + 'spreadsheetml/2006/main"><dimension ref="A1:' + X.colName(head.length - 1) + (rows.length + 1) + '"/>' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="16.5"/><cols>' + W.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>' +
      '<sheetData>' + data + '</sheetData></worksheet>';
    var styles = X0 + '<styleSheet xmlns="' + NS + 'spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="맑은 고딕"/></font><font><b/><sz val="10"/><name val="맑은 고딕"/></font></fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6E8EA"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    var bytes = X.zip([
      { name: '[Content_Types].xml', data: X0 + '<Types xmlns="' + NS + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { name: '_rels/.rels', data: X0 + '<Relationships xmlns="' + NS + 'package/2006/relationships"><Relationship Id="rId1" Type="' + REL + '/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: X0 + '<workbook xmlns="' + NS + 'spreadsheetml/2006/main" xmlns:r="' + REL + '"><sheets><sheet name="조직도" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: X0 + '<Relationships xmlns="' + NS + 'package/2006/relationships"><Relationship Id="rId1" Type="' + REL + '/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="' + REL + '/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', data: styles },
      { name: 'xl/worksheets/sheet1.xml', data: sheet }
    ]);
    var d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var tail = (SEL ? '_' + nodeName(SEL) : '') + ({ short: '_결재선못채움', nomail: '_메일없음', nolmail: '_로그인메일없음', noacct: '_계정없음', admin: '_관리자', notrip: '_기록없음' }[OF] || '') + (Q.trim() ? '_찾기' : '');
    C.saveBlob(bytes, ('조직도_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + tail).replace(/[\\/:*?"<>|\s]+/g, '_') + '.xlsx');
    C.toast('조직도 ' + n0(people.length) + '명을 엑셀로 내려받았어요.');
  }

  /* ══════════════════ 화면 — 사람 탭 (2026-12-07 사람·설정 A Task 2) ══════════════════
     머리 「사람·설정」(오른쪽 엑셀 · 사람 추가) → 탭(본체 stepChrome) → [부서 나무 | 사람 표 카드 | 공용 오른쪽 칸(사람 칸)].
     1279 이하는 나무 대신 표 카드 위 「부서 전체 N ▾」 단추(누르면 옆 창 · 폰은 아래에서 올라오는 창에 나무) · 빠른 칩 · 카드 줄.
     예전 위 도움 카드 · 타일 셋 · 결재선 못 채우는 사람 글은 거름(결재선 못 채움 · 회사 메일 없음 · 앱 계정 없음)과 나무 「조직도에 연결 안 됨」 마디로 옮겼다.
     부서를 고르면 그 부서 결재선 카드(#oLine)는 그대로 표 위 — 사람 칸 「결재선 지정」 창의 「이 부서 사람 모두에 적용」이 그 부서에 쓴다. */
  /** 나무 마디 차례 · 수 — 사업부 → 팀 → 센터·파트(처음 나온 차례, 윗부서가 먼저). */
  function orgTree(org) {
    var cnt = {}, order = [], first = {};
    org.forEach(function (o) {
      if (o.active === false) return;
      [1, 2, 3].forEach(function (d) {
        if (d === 2 && !o.team) return;
        if (d === 3 && !o.unit) return;
        var k = d === 3 && !o.team ? [o.division, '', o.unit].join('|') : nodeKey(o, d);
        if (!cnt[k]) { cnt[k] = 0; first[k] = order.length; order.push(k); }
        cnt[k]++;
      });
    });
    // 사업부 → 팀 → 센터·파트로 묶는다. 처음 나온 순서대로만 늘어놓으면, 나중에 만든 팀이
    // 다른 사업부 아래에 그려진다(목록의 순번이 사업부별로 이어져 있지 않을 때).
    var rankOf = function (k) {
      var p = parts(k), r = [first[p[0]]];
      if (p.length >= 2) { var tk = p.slice(0, 2).join('|'); r.push(first[tk] != null ? first[tk] : first[k]); }
      if (p.length === 3) r.push(first[k]);
      return r;
    };
    order.sort(function (a, b) {
      var x = rankOf(a), y = rankOf(b);
      for (var i = 0; i < Math.max(x.length, y.length); i++) {
        if (x[i] == null) return -1;                 // 윗부서가 먼저
        if (y[i] == null) return 1;
        if (x[i] !== y[i]) return x[i] - y[i];
      }
      return 0;
    });
    return { cnt: cnt, order: order };
  }
  /** 나무 단추들 — 전체 · 부서 마디(결재선을 다 못 채우는 사람이 있으면 수가 주황) · 조직도에 연결 안 됨 · 아래 한 줄. PC 나무와 폰 창이 같은 것을 쓴다. */
  function treeBtns(S, all) {
    var T = orgTree(S.ORG), nU = all.filter(function (r) { return r.node === UNL; }).length;
    return '<button type="button" class="onode root' + (SEL === '' ? ' on' : '') + '" data-onode=""' + (SEL === '' ? ' aria-current="true"' : '') + '>' +
      '<span class="nm">전체</span><span class="c">' + n0(all.length) + '</span></button>' +
      T.order.map(function (k) {
        var d = parts(k).length;
        // 이 부서 직원의 결재선을 다 못 채우면(장이 없음·둘 이상·계정 없음) 수가 주황 — 부서 모두에 지정했으면 그 결재선으로 본다
        // 사람마다 다르게 지정했어도 맞게 — 계정 있는 직원이 있으면 그 사람들 결재선으로, 없으면 부서 결재선으로 본다(검증로봇)
        // 다만 직원이 모두 장이라 자기 결재선은 다 차도(예: 사업부장 둘), 지정 없는 직원이 있으면 그 부서 보통 직원 결재선도 본다
        var mem = members(k), anyAuto = !mem.length || mem.some(function (o) { return !C.lineOverride(o.username); }),
          warn = mem.some(function (o) { return need(lineOf(o)) > 0; }) || (anyAuto && need(nodeLine(k)) > 0);
        return '<button type="button" class="onode d' + d + (SEL === k ? ' on' : '') + '" data-onode="' + esc(k) + '"' + (warn ? ' data-owarn="1"' : '') +
          (SEL === k ? ' aria-current="true"' : '') + '>' +
          '<span class="nm">' + esc(nodeName(k)) + '</span>' +
          '<span class="c' + (warn ? ' w" title="결재선을 다 못 채우는 직원이 있어요' : '') + '">' + n0(T.cnt[k]) + '</span></button>';
      }).join('') +
      // 「조직도에 연결 안 됨」은 0명이어도 둔다 — 계정 연결 창으로 가는 길(예전 타일 「0명 · 모두 연결됐어요」 자리, 2026-12-07 Task 3)
      '<button type="button" class="onode root ounode' + (SEL === UNL ? ' on' : '') + '" data-onode="' + UNL + '"' + (SEL === UNL ? ' aria-current="true"' : '') + '>' +
        '<span class="nm">조직도에 연결 안 됨</span><span class="c">' + n0(nU) + '</span></button>' +
      '<p class="otnote">주황 숫자 = 결재선을 다 못 채우는 사람</p>';
  }
  /** 고른 부서 카드 — 그 부서 보통 직원이 상신할 때 미리 채워지는 결재선(상신 창과 같은 계산 · 그 자리 직원 모두에게 같은 지정이면 그것). */
  function nodeCard(k) {
    var ch = nodeLine(k);
    return '<div class="ocard" id="oLine" data-oover="' + (ch.over ? 1 : 0) + '"><div class="ohd"><b>' + esc(nodeName(k)) + ' 직원의 결재선' + (ch.over ? '(지정)' : '(자동)') + '</b>' +
      '<span class="st ' + (ch.notes.length ? 'warn' : 'ok') + '">' + (ch.notes.length ? '다 못 채움 ' + ch.notes.length + '칸' : ch.over ? '지정으로 다 채움' : '조직도로 다 채움') + '</span></div>' +
      lineHtml(ch.steps, ch.set) + notesHtml(ch.notes) +
      (!ch.over && ch.nOv ? '<div class="anote" id="oLineOv" style="margin-top:10px">이 부서 직원 ' + n0(ch.mem) + '명 중 <b>' + n0(ch.nOv) +
        '명</b>은 관리자가 결재선을 지정했어요. 표에 ‘지정’으로 표시돼요.</div>' : '') +
      '<div class="anote" style="margin-top:10px">장 본인이 상신하면 자기 칸은 빈칸이 돼요. 다만 맨 위 장은 자기 칸에 본인이, 대표이사 칸에 조직도의 대표이사가 들어가요. 사람의 <b>직책</b>(' + (ROLE_HINT[ch.set] || ROLE_HINT.v2) + '), ' +
      '<b>소속</b>, <b>앱 계정</b>을 고치면 결재선에 바로 반영돼요. 직책으로 맞지 않는 사람은 사람을 눌러 결재선 칸의 ‘지정’으로 한 사람씩 또는 이 부서 모두의 ' +
      '칸을 정하세요. 직원도 상신 창에서 칸마다 바꾸거나 비울 수 있어요.</div></div>';
  }
  /** 「조직도에 연결 안 됨」 마디 카드 — 연결할 계정 수(숨긴 것 뺌) · 계정 연결 창(예전 타일 그대로 — 수 · 설명은 paintExtra 가 그 자리에서). */
  function unlCard(S, ro) {
    var sp = unlinkedSplit(S);
    return '<div class="ocard ounlc" id="oUnl"><div class="ohd"><b>조직도에 연결 안 된 계정</b><span class="ounlh">연결할 계정 <b data-ounln>' + n0(sp.vis.length) + '</b>명</span></div>' +
      '<p class="ounld" data-ounld>' + esc(ro ? (sp.vis.length ? '권한 관리자가 조직도에 연결해요.' : unlDesc(0, 0)) : unlDesc(sp.vis.length, sp.hid.length)) + '</p>' +
      (sp.car.length ? '<p class="ounld">법인차 계정 ' + n0(sp.car.length) + '개는 사람과 잇지 않아도 돼요.</p>' : '') +
      (ro ? '' : '<div class="ounlb"><button type="button" class="btn" data-ounl>계정 연결하기</button></div>') + '</div>';
  }
  /** 사람 줄 하나 — 이름(직급 · 관리자 칩) | 소속 | 계정 · 메일(점 + 아이디 · 둘째 줄 회사 메일 또는 「회사 메일 없음」) | 결재선 칩. 줄 누름 = 사람 칸(data-pnkey). */
  function peopleRowHtml(r, st, sel, openBtn) {
    var o = r.org, u = r.user;
    var tags = (r.isAdmin ? '<span class="admtag">관리자</span>' : '') + (r.flags.out ? '<span class="ptag">외주</span>' : '') +
      (r.flags.car ? '<span class="ptag">법인차</span>' : '') + (r.flags.nodrv ? '<span class="ptag">운전 안 함</span>' : '');
    var nm = '<span class="pnl"><b class="pnb">' + esc(r.name) + '</b>' + (r.rank ? '<span class="prk">' + esc(r.rank) + '</span>' : '') + tags + '</span>';
    var full = o ? r.unitPath.join(' · ') : '';
    var place = o ? '<span class="ppn" title="' + esc(full) + '">' + esc(o.unit || o.team || o.division).replace(/(지원팀|사업부|연구[소실팀]|본부|센터|파트)$/, '<wbr>$1') + '</span>'
      : '<span class="ppn dim" title="' + esc((C.state().PEOPLE[u] || {}).dept || '') + '">연결 안 됨</span>';
    // 계정 줄 — 점(초록 있음 · 회색 없음 · 빨강 없어진 계정) + 아이디(「@」 앞에서만 끊음) + 팀즈 딱지 자리(회사 메일 줄) · 연결 안 된 계정은 「숨김」 딱지 자리
    var id = r.acct === 'ok' ? '<span class="pdot ok" aria-hidden="true"></span>' + atWrap(u)
      : u ? '<span class="pdot bad" aria-hidden="true"></span><span title="연결한 계정이 없어졌어요">' + atWrap(u) + '</span>'
        : '<span class="pdot" aria-hidden="true"></span><span class="dim">계정 없음</span>';
    if (o && r.acct === 'ok' && r.mail) id += tsTag(o.email);
    if (!o && !r.flags.car && st !== 'no') id += hidTag('acct', u);
    var mail = '';
    if (o && r.acct === 'ok') {
      mail = r.mail ? '<div class="pml" title="' + esc(r.mail) + '">' + atWrap(r.mail) + '</div>'
        : '<div class="pml miss">회사 메일 없음' + (st !== 'no' ? hidTag('nomail', o.id) : '') + '</div>' + (OF === 'nomail' && st !== 'no' ? hideBtn('nomail', o.id, o.name) : '');
    } else if (o && r.mail) mail = '<div class="pml" title="' + esc(r.mail) + '">' + atWrap(r.mail) + '</div>';
    var ch = r.lineChip, line = '<span class="d2chip ' + ch.cls + ' pchip">' + esc(ch.t) + '</span>' +
      (r.flags.over ? '<span class="kind olov-tag" data-oover="1" title="관리자가 지정한 결재선(지정 안 한 칸은 자동)">지정</span>' : '');
    var ttl = '';
    if (o && r.acct === 'ok') {
      var ln = lineOf(o);
      ttl = [lineText(ln.steps), ln.notes.map(function (x) { return x.t; }).join(' / ')].filter(Boolean).join(' · ');
    }
    return '<tr class="clk" data-pnkey="' + esc(r.key) + '">' +
      // 이름 단추 data-fk = 그 줄 열쇠 — 찾기 칸에서 Tab 으로 온 뒤 맡아 둔 다시 그리기가 와도 초점이 같은 사람 이름 단추에 남는다(navRepaint · keepRestore)
      '<td class="pnm">' + openBtn(nm, sel === r.key, 'pn:' + r.key) + '</td>' +
      '<td class="ppl">' + place + '</td>' +
      '<td class="pac"><div class="pid">' + id + '</div>' + mail + '</td>' +
      '<td class="pln"' + (o && r.acct === 'ok' ? ' data-oline="' + esc(u) + '"' : '') + (ttl ? ' title="' + esc(ttl) + '"' : '') + '>' + line + '</td></tr>';
  }
  /** 짧은 지문(칸 data-psig — 같은 글이면 같은 값). */
  function sig(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + s.length; }
  /* ══════════════════ 사람 칸 (2026-12-07 사람·설정 A Task 3) ══════════════════
     머리 = 이름(직급은 표에) · 부제 사업부 · 팀 · 센터 · 결재선 칩. 1280 이상은 본문 위 단추 줄(.ppacts), 1279 이하(화면 전체 칸)는 아래 단추 줄(.pnf) —
     같은 단추 둘(정보 고치기 · 비밀번호 초기화)이고 CSS 가 폭마다 하나만 보인다(data-fk 는 서로 다름 — 다시 그린 뒤 초점이 제자리로).
     「계정」 아이디(+로그인 메일) · 회사 메일(없으면 「넣기」 → 회사 메일 넣기 창) · 권한(+보는 범위 · 법인차 · 운전 안 함 · ⋯ 예전 권한 관리 여덟 가지) ·
     팀즈 알림 · 목록 숨기기 / 「결재선」 칸마다 직책 이름 → 사람 + 「지정」 · 이 부서 모두 지정 / 「이번 기간」(운행일지만) 운행 · 거리 · 비용 · 차량 · 교육 · 운행 기록.
     권한 · 이번 기간 값은 본체가 준다(C.perm · C.period — 권한 관리자가 아니거나 앞 판 본체면 없음). 칸 안 단추는 모두 예전 data-* 그대로라
     본체 · 이 모듈의 전역 누름 처리기가 그대로 받는다(새 서버 호출 없음 — 회사 메일 넣기도 수정 창과 같은 driving_org 고치기).
     칸은 표에서 빠져도(거름 · 찾기 · 다른 마디) 그 사람이 있으면 그대로 둔다 — 저장 뒤(회사 메일을 넣어 「회사 메일 없음」 거름에서 빠짐 등) 같은 칸이 남게. */
  /** 팀즈 알림 줄 글 — 상태마다(겹치기 칸 · paintExtra 가 data-s 만 바꾼다). */
  var PP_TS = [['ok', '팀즈로 받아요'], ['fail', '팀즈가 안 돼서 메일로 보내요'], ['mail', '메일로만 보내요'], ['due', '다음 알림은 팀즈로 다시 보내요'], ['bad', '팀즈와 메일 모두 못 받아요']];
  function ppTs(email) {
    var s = tsView(tsOf(email), Date.now()).s;
    return '<span class="ots-t ppts" data-otsp="' + esc(tsKey(email)) + '" data-s="' + s + '">' + PP_TS.map(function (x) {
      return '<span data-v="' + x[0] + '"' + (x[0] === (s || 'ok') ? '' : ' aria-hidden="true"') + '>' + x[1] + '</span>';
    }).join('') + '</span>';
  }
  /** 사람 칸 — 없어진 사람이면 null(칸을 조용히 닫는다). */
  function personPane(key) {
    var r = peopleRows().filter(function (x) { return x.key === key; })[0];
    if (!r) return null;
    var ro = !canEdit(), o = r.org, u = r.user, has = r.acct === 'ok', st = hideState();
    var P = has && C.perm ? C.perm(u) : null;
    var kv = function (l, v, cls) { return '<div class="pnkv pkv' + (cls ? ' ' + cls : '') + '"><span>' + esc(l) + '</span><b>' + v + '</b></div>'; };
    var sec = function (k, t, side, inner) {
      return '<section class="pnsec" data-sec="' + k + '"><div class="pph"><h3>' + esc(t) + '</h3>' + (side ? '<span class="pphs">' + side + '</span>' : '') + '</div>' + inner + '</section>';
    };
    // 단추 줄(위 · 아래 같은 단추) — 조직도 줄: 정보 고치기(수정 창) · 연결 안 된 계정: 조직도에 연결(계정 연결 창) · 바꿀 수 있는 계정: 비밀번호 초기화
    var acts = function (k) {
      var b = '';
      if (!ro) b += o ? '<button type="button" class="btn" data-fk="ppEdit' + k + '" data-oedit="' + esc(String(o.id)) + '" aria-label="' + esc(r.name) + ' 정보 고치기">정보 고치기</button>'
        : '<button type="button" class="btn" data-fk="ppUnl' + k + '" data-ounl aria-label="' + esc(r.name) + ' 조직도에 연결">조직도에 연결</button>';
      if (P && !P.fixed) b += '<button type="button" class="btn" data-fk="ppPw' + k + '" data-pwreset="' + esc(u) + '" aria-label="' + esc(r.name) + ' 비밀번호 초기화">비밀번호 초기화</button>';
      return b;
    };
    var top = acts('T'), body = top ? '<div class="ppacts">' + top + '</div>' : '';

    // 계정 — 아이디(+로그인 메일 둘째 줄) · 회사 메일 · 권한 · 보는 범위 · 팀즈 알림 · 목록 숨기기
    var idv = has ? atWrap(u) : u ? atWrap(u) + '<span class="ppsub">연결한 계정이 없어졌어요</span>' : '<span class="dim">없음</span>';
    if (P && P.mail) idv += '<span class="ppsub" data-pmail="' + esc(P.mail.pm) + '">' + esc(P.mail.t) + '</span>';
    var acc = kv('아이디', idv, 'ppw');
    if (o) {
      acc += kv('회사 메일', r.mail ? atWrap(r.mail) : '<span class="ppmiss">없음</span>' +
        (!ro ? '<button type="button" class="btn sm ppin" data-fk="ppMail" data-omail="' + esc(String(o.id)) + '" aria-label="' + esc(r.name) + ' 회사 메일 넣기">넣기</button>' : ''), 'ppw');
    }
    if (P) {
      var tags = (P.car ? '<span class="ptag">법인차</span>' : '') + (P.drives ? '' : '<span class="ptag">운전 안 함</span>');
      acc += kv('권한', '<span class="pprole">' + (P.role === 'usr' ? '<span class="dim">' + esc(P.label) + '</span>' : '<span class="st bad">' + esc(P.label) + '</span>') + tags + '</span>' +
        (P.fixed ? '<span class="dim kfix">바꿀 수 없어요</span>' : '') + (C.kmenu ? C.kmenu(r.name + ' 님 작업', P.items) : ''), 'ppperm');
      if (P.scope) acc += kv('보는 범위', P.scope, 'ppw');
    }
    if (o && has && r.mail) acc += kv('팀즈 알림', ppTs(o.email), 'ppw');
    if (st !== 'no' && has && (o ? !r.mail : !r.flags.car)) {
      var hl = o ? 'nomail' : 'acct', hr = o ? o.id : u;
      acc += kv('목록 숨기기', hidTag(hl, hr) + hideBtn(hl, hr, r.name), 'pphide');
    }
    body += sec('acct', '계정', '', acc);

    // 결재선 — 칸마다 직책 이름 → 사람(관리자 지정 + 자동 · 상신 창과 같은 계산) · 못 채운 칸 글 · 지정 · 이 부서 모두 지정
    if (o && has) {
      var ln = lineOf(o), labels = (ln.set && C.setLabels ? C.setLabels(ln.set) : C.BOXES).slice(1), lov = !ro && canLov();
      var rows = labels.map(function (b) {
        var s = ln.steps.filter(function (x) { return x.box === b; })[0];
        return '<div class="pnkv pkv" data-obox="' + esc(b) + '"><span>' + esc(b) + '</span><b>' + (s ? esc(C.nameOf(s.approver)) : '<span class="dim">/ 비움</span>') + '</b></div>';
      }).join('');
      var side = (ln.over ? '<span class="kind olov-tag" data-oover="1" title="관리자가 지정한 결재선(지정 안 한 칸은 자동)">지정됨</span>' : '') +
        (lov ? '<button type="button" class="btn sm" data-fk="ppLov" data-olov="' + esc(u) + '" data-oid="' + esc(String(o.id)) + '" aria-label="' + esc(r.name) + ' 결재선 지정">지정</button>' : '');
      // data-oid — 이 칸의 조직도 줄(같은 아이디가 두 줄이면 지정 창이 이 줄의 직책 · 결재란 묶음 · 자동 글로 열린다, 2026-12-09 F2)
      //   안내 글은 아래 부서도 함께 들어간다는 것까지(확인 줄의 「하위 부서 포함」과 같은 뜻, 2026-12-09 F3)
      var allv = lov ? '<div class="ppall"><button type="button" class="btn sm" data-fk="ppAll" data-olovall="' + esc(u) + '" data-oid="' + esc(String(o.id)) + '" data-node="' + esc(r.node) + '">이 부서 모두 지정</button>' +
        '<span class="ppnote">' + esc(nodeName(r.node)) + ' 사람 모두에 같은 결재선을 써요. 아래 부서 사람도 들어가요.</span></div>' : '';
      body += sec('line', '결재선', side, rows + notesHtml(ln.notes) + allv);
    } else if (o) body += sec('line', '결재선', '', '<p class="pnone">앱 계정이 없어서 결재선이 없어요. 가입하면 정보 고치기에서 계정을 이어 주세요.</p>');

    // 이번 기간(운행일지만 — 직원 현황 숫자 · 없음 표시 · 운행 기록으로 가기)
    var pd = has && navMode() === 'd' && C.period ? C.period(u) : null;
    if (pd) {
      var pin;
      if (!pd.drives) pin = '<p class="pnone">운전 안 함 계정이라 운행일지를 쓰지 않아요.</p>';
      else {
        var fact = function (l, v) { return '<div class="ppf"><span>' + esc(l) + '</span><b>' + v + '</b></div>'; };
        var e = pd.edu, ev = !e || !e.target ? '<span class="dim">대상 아님</span>' : !e.total ? '<span class="dim">영상 없음</span>'
          : '<span class="ppedu' + (e.done < e.total ? ' warn' : '') + '" title="' + esc(e.key) + ' 회차">' + n0(e.done) + ' / ' + n0(e.total) + '</span>';
        pin = '<div class="ppfacts">' + fact('운행', pd.none ? '<span class="st dim" data-nonechip>없음 표시</span>' : n0(pd.n) + '건') +
          fact('거리', pd.km ? C.km(pd.km) + 'km' : '—') + fact('비용', pd.cost ? n0(pd.cost) + '원' : '—') + '</div>' +
          kv('차량', esc(pd.plate || '—')) + kv('교육', ev) +
          '<div class="ppgo"><button type="button" class="btn sm" data-fk="ppTrips" data-person="' + esc(u) + '" title="' + esc(r.name + ' 님 운행 기록만 보기') + '">운행 기록</button></div>';
      }
      body += sec('period', '이번 기간 · ' + pd.name, '', pin);
    }

    var foot = acts('');
    var sub = o ? r.unitPath.join(' · ') : '조직도에 연결 안 됨';
    var chip = '<span class="d2chip ' + r.lineChip.cls + ' pchip">' + esc(r.lineChip.t) + '</span>';
    // 머리 = 이름 + 직급(작은 글 — 공용 칸 tsub) · 소속 줄
    return { title: r.name, tsub: r.rank || '', sub: sub, chip: chip, body: body, foot: foot, sig: sig(r.name + '|' + r.rank + '|' + sub + '|' + chip + body + foot) };
  }

  /* ── 회사 메일 넣기(사람 칸 「넣기」) — 그 사람 조직도 줄의 email 만 고친다(수정 창 savePerson 과 같은 길 · 연 때 updated_at 조건). 회사 도메인(C.coDomain —
     조직도 메일에서 가장 많은 도메인 · 가입 승인 창과 같은 검사) 밖이면 막는다. */
  var MAIL_ORIG = null;
  function mailDomain() { return C.coDomain ? C.coDomain() : 'atecmobility.com'; }
  function mailOk(v) {
    var s = String(v || '').trim().toLowerCase();
    return C.coMail ? !!C.coMail(s) : /^[a-z0-9._-]+@atecmobility\.com$/.test(s);
  }
  function openMailAdd(id) {
    var S = C.state(), o = S.ORG.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!o) return;
    MAIL_ORIG = { id: String(o.id), updated_at: o.updated_at || null };
    var dom = mailDomain();
    C.openPanel('회사 메일 넣기', o.name + ' · ' + ([o.team, o.unit].filter(Boolean).join(' › ') || o.division),
      '<div class="form" style="border-top:0;margin-top:0"><div class="frow"><label class="flab" for="oMailIn">회사 메일</label><div class="fbody">' +
      '<input class="inp" id="oMailIn" type="email" inputmode="email" autocomplete="off" spellcheck="false" placeholder="아이디@' + esc(dom) + '">' +
      '<div class="fhint">@' + esc(dom) + ' 메일만 넣을 수 있어요. 팀즈 아이디와 같은 메일이에요. 넣으면 알림을 팀즈와 메일로 받아요.</div></div></div></div>',
      '<span style="flex:1"></span><button class="btn" data-close>취소</button><button class="btn pri" id="oMailGo" data-id="' + esc(String(o.id)) + '">넣기</button>');
    var i = $('oMailIn'); if (i) try { i.focus(); } catch (e) { }
  }
  /** 넣기 — 회사 메일이 아니면 false(서버를 부르지 않음). 맞으면 고치기를 보내고 true. */
  function saveMail(id, v) {
    var m = String(v || '').trim().toLowerCase();
    if (!mailOk(m)) { C.toast('회사 메일(@' + mailDomain() + ')만 넣을 수 있어요.', true); var i = $('oMailIn'); if (i) try { i.focus(); } catch (e) { } return false; }
    var S = C.state(), o = S.ORG.filter(function (x) { return String(x.id) === String(id); })[0];
    var orig = MAIL_ORIG && MAIL_ORIG.id === String(id) ? MAIL_ORIG : { id: String(id), updated_at: o ? o.updated_at || null : null };
    var cond = orig.updated_at ? '&updated_at=eq.' + encodeURIComponent(orig.updated_at) : '&updated_at=is.null';
    var btn = $('oMailGo'); if (btn) btn.disabled = true;
    C.apiRetry('/rest/v1/driving_org?id=eq.' + encodeURIComponent(id) + cond, {
      method: 'PATCH', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ email: m, updated_by: C.myName(), updated_at: new Date().toISOString() })
    }).then(function (r) {
      if (!r.ok) return fail(r, '회사 메일을 넣지 못했어요');
      return r.json().then(function (rows) { return Array.isArray(rows) && rows.length > 0; }, function () { return true; });
    }).then(function (wrote) {
      return reloadOrg().then(function () {
        MAIL_ORIG = null;
        C.closePanel();
        if (wrote === false) C.toast('그사이 다른 분이 이 사람을 고쳤어요. 목록을 다시 불러왔으니 확인해 주세요.', true);
        else C.toast((o ? o.name + ' 님 ' : '') + '회사 메일을 넣었어요.');
        C.render();
      });
    }).catch(function (e) { if (btn) btn.disabled = false; C.toast((e && e.message) || '회사 메일을 넣지 못했어요. 잠시 후 다시 해 주세요.', true); });
    return true;
  }
  /** 「이 부서 모두 지정」 — 그 사람 부서 마디를 고르고(부서 결재선 카드 · 지정 창 「이 부서 사람 모두에 적용」이 그 부서에 쓴다) 지정 창을 연다. 나무 스크롤 그대로.
   *  oid — 사람 칸의 조직도 줄(openLov). 부서를 옮겨 열었으면 취소(취소 · 닫기 · Esc)할 때 고른 부서 · 찾기 글 · 쪽 스크롤 · 나무 스크롤을 열기 전으로
   *  되돌린다(열린 사람 칸은 그대로 — 2026-12-09 마지막 검토 F3). 저장 · 자동으로 되돌리기 · 모두 적용은 지금처럼 그 부서에 둔다. */
  function lovAll(u, node, oid) {
    var tr = document.querySelector('#inner .otree');
    var back = { sel: SEL, q: Q, ty: tr ? tr.scrollTop : 0, py: window.scrollY }, moved = false;
    if (node && node !== UNL && SEL !== node) {
      SEL = node; Q = ''; C.render(); moved = true;
      var nt = tr ? document.querySelector('#inner .otree') : null; if (nt) nt.scrollTop = back.ty;
      window.scrollTo(0, back.py);
    }
    if (!openLov(u, oid)) { if (moved) lovBack(back); return; }   // 열지 못했으면(알림만) 옮긴 부서도 되돌린다
    if (moved) { back.lov = LOV; lovBackWatch(back); }
  }
  /** 지정 창이 닫힐 때 — LOV 가 그대로면(취소) 되돌리고, lovDone 이 먼저 비웠으면(확정) 그대로 둔다. 창은 본체가 닫아서(closePanel) 「열림」을 지켜본다
   *  (창을 열 때 초점을 옮기는 본체 지킴이와 같은 꼴). 지켜볼 수 없는 브라우저는 지금처럼 옮긴 부서에 둔다. */
  var LOV_OBS = null;
  function lovBackWatch(back) {
    var p = $('panel');
    if (LOV_OBS) { LOV_OBS.disconnect(); LOV_OBS = null; }
    if (!p || !window.MutationObserver) return;
    LOV_OBS = new MutationObserver(function () {
      if (p.classList.contains('open')) return;
      LOV_OBS.disconnect(); LOV_OBS = null;
      if (LOV && LOV === back.lov) lovBack(back);
    });
    LOV_OBS.observe(p, { attributes: true, attributeFilter: ['class'] });
  }
  function lovBack(back) {
    SEL = back.sel; Q = back.q;
    if (C.state().VIEW !== 'org') return;      // 창을 연 채 다른 화면으로 갔으면 값만(돌아오면 열기 전 그대로)
    C.render();
    var nt = document.querySelector('#inner .otree'); if (nt) nt.scrollTop = back.ty;
    window.scrollTo(0, back.py);
  }
  /** 사람·설정 머리 부제(불러오는 중 머리와 다 받은 머리가 같은 글 — D1). */
  var ORG_SUB = '직원 현황 · 조직도 · 권한을 사람 한 명 칸으로 모았어요';
  function viewOrg() {
    var S = C.state();
    // 불러오는 중에도 같은 머리(부제까지 — 다 받으면 머리가 자라 탭 줄이 내려갔다, 2026-12-09 마지막 검토 D1)
    if (!S.LOADED) return C.head('사람·설정', ORG_SUB) + C.skeleton();
    orgMarkCss();
    // 읽기 전용(좁은 범위 관리자 — 2026-12-03 scope1203): 고치기 단추는 자리만 · 숨김 표 · 팀즈 상태 표는 읽지 않는다
    var ro = !canEdit();
    // 숨김 표는 처음 한 번만 여기서 받는다(그 뒤로는 들어올 때 onGo — 찾기 칸에 칠 때마다 다시 그려도 받지 않는다)
    extraWho();
    if (!ro && scopeReady() && !EXTRA.at && !EXTRA.loading && !EXTRA.tried) loadExtra();
    var st = hideState(), mode = navMode();
    if (OF === 'notrip' && mode !== 'd') OF = '';
    if (OF === 'nolmail' && !lmOn()) OF = '';
    var all = peopleRows();
    var people = shownRows(all), cnt = filterCounts(all), q = Q.trim(), lms = lmSt();
    var pane = C.pane || null, openBtn = pane && pane.openBtn ? pane.openBtn : function (inner) { return inner; };
    var sel = pane && pane.sel ? pane.sel('org') : '';

    // 조직도 엑셀(2026-12-02 사용자가 고른 기능 — 지금 보이는 사람 · 열 그대로, 숨김 열 포함)
    var xlsxBtn = '<button type="button" class="btn" data-oxlsx>엑셀로 내려받기</button>';
    var addBtn = ro ? '' : '<button type="button" class="btn pri" data-oadd>＋ 사람 추가</button>';
    // 머리 단추는 머리 줄 오른쪽. 폰(600 이하)은 머리를 한 줄 높이로 두려고 머리 단추를 숨기고 탭 줄 아래 줄(.ohm)에 한 벌 더 둔다
    //   (사람·설정 탭 다섯 머리 높이가 같아 탭을 옮겨도 탭 줄이 오르내리지 않게 — 2026-12-07 Task 4 후속, 탭 줄은 stepChrome 이 머리 바로 뒤에 끼운다)
    var h = '<div class="phead ohead"><div><h1>사람·설정</h1><p>' + ORG_SUB + '</p></div><div class="ohacts">' +
      xlsxBtn + (ro ? ghost('pri', '＋ 사람 추가') : addBtn) + '</div></div>' +
      '<div class="ohacts ohm">' + xlsxBtn + addBtn + '</div>';
    // 읽기 전용 한 줄 — 범위가 바뀔 때만 생기거나 없어진다(그때는 자료 전체를 다시 받는다)
    if (ro) h += '<div class="anote orro" role="note">' + RO_NOTE + '</div>';

    // 표 카드 머리 — 부서 단추(1279 이하) · 찾기 · 거르기 / 빠른 칩(1279 이하)
    var nSel = all.filter(function (r) { return rowIn(r, SEL); }).length;
    var tools = '<div class="ptools">' +
      '<button type="button" class="btn osheet" data-osheet aria-haspopup="dialog">부서 ' + esc(nodeName(SEL)) + ' <b>' + n0(nSel) + '</b><span class="ocar" aria-hidden="true">▾</span></button>' +
      '<label class="field ofq">' + ic('search', 14) + '<input id="orgQ" aria-label="사람 찾기" placeholder="이름 · 아이디 · 업무로 찾기" autocomplete="off" value="' + esc(Q) + '"></label>' +
      // ofd — 「이번 기간 기록 없음」 줄이 있는 갈래(운행일지). 1280 이상에서 그 줄 + 세 자리 수 고정 폭(CSS · 2026-12-09 D2)
      '<label class="ofsel' + (mode === 'd' ? ' ofd' : '') + '"><span>거르기</span><select id="orgF" aria-label="거르기">' + peopleFilters(mode).map(function (x) {
        return '<option value="' + x[0] + '"' + (OF === x[0] ? ' selected' : '') + (x[0] ? ' data-ofo="' + x[0] + '"' : '') + '>' + esc(x[1]) + (x[0] && (x[0] !== 'nolmail' || lms === 'ok') ? ' ' + n0(cnt[x[0]]) : '') + '</option>';
      }).join('') + '</select></label></div>' +
      '<div class="ochips" role="group" aria-label="빠른 거르기">' + [['short', '결재선 못 채움', ' warn', '결재선을 다 못 채워 상신 창에서 직접 골라야 하는 사람이에요.'], ['nomail', '회사 메일 없음', ' warn', NOMAIL_D], ['noacct', '앱 계정 없음', '', '결재자로 고를 수 없어요. 가입하면 연결해 주세요.']].map(function (x) {
        return '<button type="button" class="ochip' + x[2] + (OF === x[0] ? ' on' : '') + '" data-of="' + x[0] + '" aria-pressed="' + (OF === x[0] ? 'true' : 'false') + '" title="' + esc(x[3]) + '">' +
          x[1] + ' <b data-ofn="' + x[0] + '">' + n0(cnt[x[0]]) + '</b></button>';
      }).join('') + '</div>';
    var table = people.length ? '<div class="ptw" data-rows><table class="ptab"><caption class="sr">사람 목록</caption>' +
      '<thead><tr><th class="pnm">이름</th><th class="ppl">소속</th><th class="pac">계정 · 메일</th><th class="pln">결재선</th></tr></thead><tbody>' +
      people.map(function (r) { return peopleRowHtml(r, st, sel, openBtn); }).join('') + '</tbody></table></div>'
      // 로그인 메일 없음 거름인데 목록을 아직 못 받았으면 빈 표가 아니라 그 말(2026-12-07 Task 4)
      : '<div class="blank"><div class="t">' + (OF === 'nolmail' && lms !== 'ok' ? (lms === 'fail' ? '로그인 메일을 못 불러왔어요. 잠시 뒤 다시 열어 주세요.' : '로그인 메일을 불러오고 있어요.')
        : q ? '찾는 사람이 없어요.' : OF ? '이 거름에 맞는 사람이 없어요.' : '이 부서에 사람이 없어요.') + '</div></div>';

    var main = (SEL === UNL ? unlCard(S, ro) : SEL ? nodeCard(SEL) : '') +
      '<div class="panel pcard">' + tools + table + '</div>' +
      // 설명은 「?」 안에 접는다(2026-10-19 웹 사용성 1차) — 첫 문장만 늘 보인다.
      '<div class="anote ohelpn"><b>결재선은 상신 창을 열 때 조직도로 미리 채워져요.</b> ' +
      '<details class="ohelp"><summary aria-label="결재선이 채워지는 방법 자세히">?<span> 어떻게 채워지나요</span></summary><div>' +
      // 가운뎃점 낱말(「센터·파트장」·「센터장·파트장」)은 한 덩이 — 1024 에서 줄이 「·파트장, 같은 팀의…」로 시작했다(2026-11-03 화면 다듬기)
      // 사업부별 결재란(2026-12) — 묶음별 칸 · 층의 장 · 전결 · 대표이사 칸 · 맨 위 장(대표이사 전자 결재 2026-12-01 문단을 이 글로 — 맨 위 장은 lineAt top)
      '결재란은 사업부마다 달라요. 기본은 <span style="white-space:nowrap">센터·파트장</span>, 팀장, 사업부장 칸, 연구소는 팀장, 실장, 연구소장 칸, ' +
      '시스템운영실과 플랫폼개발실은 파트장, 팀장, 실장 칸이에요. 칸에는 상신자 자리에서 바로 위 장부터 차례로, 장의 직책에 맞는 칸으로 들어가요. ' +
      '전결은 기본은 사업부장, 실은 실장이에요. 연구소는 운행일지와 법인카드는 연구소장, 개인경비는 10만 원 미만이면 실장, 10만 원 이상이면 연구소장이에요. ' +
      '전결 뒤 칸은 비워 두지만 상신 창에서 넣을 수 있어요. ' +
      '대표이사 칸은 보통 비어 있어요(빗금). 대표이사 결재가 필요하면 상신 창에서 그 칸에 넣으면 돼요. ' +
      '<b>맨 위 장(사업부장, 연구소장, 실장)이 올리는 문서</b>는 맨 위 칸에 본인이, 대표이사 칸에 조직도의 대표이사가 미리 들어가요. 대표이사는 직책이 대표이사이고 앱 계정이 있는 분이에요. ' +
      '직책으로 맞지 않는 사람은 ‘결재선 지정’으로 칸마다 정해 두면 그 결재선이 먼저 채워져요. 직원도 상신 창에서 칸마다 바꾸거나 비울 수 있어요. ' +
      '여기서는 사람의 <b>직책</b>, <b>소속</b>, <b>앱 계정</b>을 맞춰 두세요. ' +
      '앱 계정이 있어야 결재자 목록에 나오고 결재도 할 수 있어요. 부서를 고르면 그 부서 직원의 결재선이 미리 보여요.</div></details></div>' +
      '<div class="anote">앱 계정이 없는 사람은 상신 창에서 결재자로 찾을 수 없어요. ' + (ro ? '가입한 뒤 권한 관리자가 조직도에 연결해요.</div>' :
        '먼저 앱에서 가입하게 한 뒤 사람을 눌러 ‘정보 고치기’에서 계정을 연결해 주세요. 퇴사하거나 이동한 사람은 직원 정보 수정 창의 ‘조직도에서 제외’로 감추세요. 기록은 남아요.</div>');

    // ★ <aside> 를 쓰지 않는다 — 좌측 메뉴(aside)의 폭·고정 위치·좁은 화면 감춤 규칙을 그대로 물려받는다.
    // data-keep — 찾기 칸 다시 그리기 등 같은 화면을 다시 그려도 부서 나무 스크롤이 그대로(2026-12-02)
    var list = '<div class="pgrid"><nav class="otree" aria-label="부서" data-keep="otree">' + treeBtns(S, all) + '</nav><div class="pmain">' + main + '</div></div>';
    h += pane ? pane.wrap('org', list, personPane, { t: '사람을 골라 주세요', d: '표에서 사람을 누르면 계정과 결재선이 여기에 보여요.' }) : list;
    return h;
  }
  /** 폰 · 태블릿(1279 이하) 부서 창 — PC 나무와 같은 단추(누르면 창을 닫고 그 부서로). */
  function openTreeSheet() {
    var S = C.state();
    C.openPanel('부서', '누르면 그 부서 사람만 보여요', '<nav class="otree osh" aria-label="부서">' + treeBtns(S, peopleRows()) + '</nav>',
      '<span style="flex:1"></span><button class="btn" data-close>닫기</button>');
  }

  /* ══════════════════ 사람 추가·고치기 ══════════════════ */
  function openPerson(id) {
    var S = C.state();
    var o = id ? S.ORG.filter(function (x) { return String(x.id) === String(id); })[0] : null;
    var p = SEL === UNL ? [] : parts(SEL);           // 「조직도에 연결 안 됨」 마디면 빈 소속(2026-12-07)
    var v = o || { division: p[0] || '', team: p[1] || '', unit: p[2] || '', name: '', rank: '', role: '', duty: '', username: '', email: '', outsourced: false };
    var uniq = function (f) {
      var s = {};
      S.ORG.forEach(function (x) { if (x[f]) s[x[f]] = 1; });
      return Object.keys(s).sort(function (a, b) { return a.localeCompare(b, 'ko'); });
    };
    var dl = function (idn, list) {
      return '<datalist id="' + idn + '">' + list.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>';
    };
    // 계정 고르기 — 아직 아무에게도 안 이어진 계정 + 이 사람의 지금 계정
    var used = {};
    S.ORG.forEach(function (x) { if (x.username && (!o || x.id !== o.id)) used[x.username] = 1; });
    var accts = Object.keys(S.PEOPLE).filter(function (u) { return !used[u]; })
      .sort(function (a, b) { return C.nameOf(a).localeCompare(C.nameOf(b), 'ko'); });
    // ★ 지금 이어진 계정이 목록에 없어도(지운 계정 · 다른 줄에도 이어진 계정) 그 값을 고른 채 보인다(2026-12-03 메일 로그인) —
    //   예전에는 「없음」이 골라진 채 열려, 다른 칸만 고쳐 저장해도 아이디가 지워졌다.
    var curGone = !!(v.username && accts.indexOf(v.username) < 0);
    var fld = function (label, body, hint, forId) {
      return '<div class="frow"><label class="flab"' + (forId ? ' for="' + forId + '"' : '') + '>' + label + '</label><div class="fbody">' + body +
        (hint ? '<div class="fhint">' + hint + '</div>' : '') + '</div></div>';
    };
    var tsb = tsField(o);
    C.openPanel(o ? '직원 정보 수정' : '사람 추가', o ? o.name : (!SEL || SEL === UNL ? '' : nodeName(SEL)),
      '<div class="form">' +
      fld('이름', '<input class="inp" id="oName" maxlength="30" value="' + esc(v.name) + '">', null, 'oName') +
      fld('사업부', '<input class="inp" id="oDiv" list="dlDiv" maxlength="40" value="' + esc(v.division) + '">' + dl('dlDiv', uniq('division')),
        '예) 고객지원사업부 · 용인공장', 'oDiv') +
      fld('팀', '<input class="inp" id="oTeam" list="dlTeam" maxlength="40" value="' + esc(v.team) + '">' + dl('dlTeam', uniq('team')),
        '사업부 직속이면 비워 두세요.', 'oTeam') +
      fld('센터·파트', '<input class="inp" id="oUnit" list="dlUnit" maxlength="40" value="' + esc(v.unit) + '">' + dl('dlUnit', uniq('unit')),
        '팀 직속이면 비워 두세요.', 'oUnit') +
      fld('직급', '<input class="inp" id="oRank" list="dlRank" maxlength="20" value="' + esc(v.rank) + '">' + dl('dlRank', RANKS), null, 'oRank') +
      fld('직책', '<input class="inp" id="oRole" list="dlRole" maxlength="20" value="' + esc(v.role) + '">' +
        dl('dlRole', ['사업부장', '팀장', '센터장', '파트장', '공장장', '실장']),
        '<b>그 부서의 장</b>일 때만 넣으세요. 센터장, 파트장, 팀장, 실장, 공장장, 사업부장이면 직원들의 결재선이 그 직책에 맞는 칸으로 미리 채워져요. 한 부서에 한 명만 넣고, 장이 아니면 비워 두세요.', 'oRole') +
      fld('담당 업무', '<input class="inp" id="oDuty" maxlength="80" value="' + esc(v.duty) + '">', null, 'oDuty') +
      fld('회사 메일', '<input class="inp" id="oEmail" type="email" maxlength="80" value="' + esc(v.email || '') + '">',
        '팀즈 아이디와 같은 메일을 넣으세요. 알림은 팀즈로 먼저 가고, 팀즈로 못 받으면 이 메일로 가요.', 'oEmail') +
      // 팀즈 알림(2026-12-02 웹 2차) — 저장된 메일이 회사 메일이고 상태 표를 읽었을 때만. 단추는 「저장」과 따로 바로 바뀐다.
      (tsb ? fld('팀즈 알림', tsb) : '') +
      fld('앱 계정', '<select class="inp" id="oUser"><option value="">없음 (아직 가입 전)</option>' +
        (curGone ? '<option value="' + esc(v.username) + '" selected>(지금 계정) ' + esc(v.username) + '</option>' : '') +
        accts.map(function (u) {
          var pp = S.PEOPLE[u] || {};
          return '<option value="' + esc(u) + '"' + (v.username === u ? ' selected' : '') + '>' +
            esc(C.nameOf(u)) + ' · ' + esc(pp.dept || '') + ' · ' + esc(u) + '</option>';
        }).join('') + '</select>', '계정이 있어야 결재할 수 있어요. 같은 이름이 둘이면 소속을 보고 고르세요.', 'oUser') +
      fld('외주', '<label class="radio"><input type="checkbox" id="oOut"' + (v.outsourced ? ' checked' : '') + '><span>외주·협력사 인원</span></label>') +
      '</div>',
      (o ? '<button class="btn" data-ooff="' + o.id + '">조직도에서 제외</button>' : '') +
      '<span style="flex:1"></span><button class="btn" data-close>취소</button>' +
      '<button class="btn pri" id="oSave" data-id="' + (o ? o.id : '') + '">' + (o ? '저장' : '추가') + '</button>');
    var nm = $('oName'); if (nm && !o) nm.focus();
    P_INIT = personSig();
    P_ORIG = o ? { id: String(o.id), updated_at: o.updated_at || null, row: personRow() } : null;
  }
  /** 사람 창에 지금 들어 있는 값(고친 것이 있는지 견주는 데 쓴다). */
  var P_INIT = '';
  /** 고치기 창을 연 때의 줄 — { id, updated_at(연 때 값 · 저장 조건), row(창 칸 값) }. 저장은 바뀐 칸만 보낸다(2026-12-03 메일 로그인 — 그사이 자동 연결된 아이디를 덮지 않게). */
  var P_ORIG = null;
  /** 창 칸 값을 저장할 줄 꼴로(savePerson 과 같은 규칙). */
  function personRow() {
    var val = function (i) { return String(($(i) || {}).value || '').trim(); };
    var row = {
      name: val('oName'), division: val('oDiv'), team: val('oTeam'), unit: val('oUnit'),
      rank: val('oRank'), role: val('oRole'), duty: val('oDuty'), email: val('oEmail').toLowerCase() || null,
      username: val('oUser') || null, outsourced: !!($('oOut') || {}).checked
    };
    // 팀 없이 파트만 있는 구조(예: 용인공장 › 자재파트)는 팀 자리에 적는다 — 나무가 두 갈래로 갈리지 않게.
    if (row.unit && !row.team && row.division) { row.team = row.unit; row.unit = ''; }
    return row;
  }
  function personSig() {
    return ['oName', 'oDiv', 'oTeam', 'oUnit', 'oRank', 'oRole', 'oDuty', 'oEmail', 'oUser'].map(function (i) {
      return String(($(i) || {}).value || '');
    }).join('\u0001') + '\u0001' + ((($('oOut') || {}).checked) ? 1 : 0);
  }
  /** 닫기 전에 되물어야 하는가 — 사람 창에서 실제로 바꾼 것이 있을 때만. */
  function dirty() {
    if ($('oSave')) return personSig() !== P_INIT;
    if ($('oMailGo')) return String(($('oMailIn') || {}).value || '').trim() !== '';     // 회사 메일 넣기 창(2026-12-07)
    if ($('lovSave') && LOV) return lovSig() !== LOV.init;      // 결재선 지정 창(2026-10-14)
    return false;
  }
  function reloadOrg() {
    return C.fetchAll('/rest/v1/driving_org?select=*&active=eq.true&order=sort.asc,id.asc')
      .then(function (rows) { C.setOrg(rows); });
  }
  function fail(r, what) {
    return r.text().then(function (t) {
      // 401 은 로그인이 끊긴 것이다 — 「권한이 없어요」라고 하면 권한 관리자가 자기 권한을 의심했다(2026-12-23)
      var msg = r.status === 401 ? '로그인이 만료됐어요. 다시 로그인해 주세요.'
        : r.status === 403 || /row-level security|permission/i.test(t)
          ? '권한이 없어요. 조직도는 권한 관리자만 고칠 수 있어요.' : what + '. 잠시 후 다시 해 주세요.';
      console.error(what, r.status, t);
      throw new Error(msg);
    });
  }
  function savePerson(id) {
    var row = personRow();
    if (!row.name) { C.toast('이름을 넣어 주세요.', true); $('oName').focus(); return; }
    if (row.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) { C.toast('메일 주소 형식이 맞지 않아요.', true); $('oEmail').focus(); return; }
    if (!row.division) { C.toast('사업부를 넣어 주세요.', true); $('oDiv').focus(); return; }
    // 고치기는 바뀐 칸만 보내고, 연 때의 updated_at 이 그대로일 때만 쓴다(2026-12-03 메일 로그인 — 창을 연 사이 메일 가입 · 등록이 이 줄에 계정을
    //   저절로 이었으면 그 아이디를 덮지 않는다). 0줄이면 그사이 누가 고친 것 — 목록을 다시 받아 보여 준다.
    var orig = id && P_ORIG && P_ORIG.id === String(id) ? P_ORIG : null, send = row;
    if (id && orig) {
      send = {};
      Object.keys(row).forEach(function (k) { if (row[k] !== orig.row[k]) send[k] = row[k]; });
      if (!Object.keys(send).length) { C.closePanel(); return; }          // 바꾼 칸이 없다
    }
    send.updated_by = C.myName(); send.updated_at = new Date().toISOString();
    var btn = $('oSave'); if (btn) btn.disabled = true;
    var S = C.state();
    if (!id) {
      var same = S.ORG.filter(function (x) { return x.division === row.division && x.team === row.team && x.unit === row.unit; });
      send.sort = same.reduce(function (m, x) { return Math.max(m, x.sort || 0); }, 0) + 1;
    }
    var cond = orig ? (orig.updated_at ? '&updated_at=eq.' + encodeURIComponent(orig.updated_at) : '&updated_at=is.null') : '';
    var req = id
      ? C.apiRetry('/rest/v1/driving_org?id=eq.' + encodeURIComponent(id) + cond, { method: 'PATCH', headers: { Prefer: orig ? 'return=representation' : 'return=minimal' }, body: JSON.stringify(send) })
      : C.apiRetry('/rest/v1/driving_org', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(send) });
    req.then(function (r) {
      if (!r.ok) return fail(r, '저장하지 못했어요');
      if (!orig) return true;
      return r.json().then(function (rows) { return Array.isArray(rows) && rows.length > 0; }, function () { return true; });
    }).then(function (wrote) {
      return reloadOrg().then(function () {
        C.closePanel();
        if (wrote === false) C.toast('그사이 다른 분이 이 사람을 고쳤어요. 목록을 다시 불러왔으니 확인해 주세요.', true);
        else C.toast(id ? '고쳤어요.' : row.name + ' 님을 추가했어요.');
        C.render();
      });
    }).catch(function (e) { if (btn) btn.disabled = false; C.toast((e && e.message) || '저장하지 못했어요. 잠시 후 다시 해 주세요.', true); });
  }
  function askOff(id) {
    var S = C.state(), o = S.ORG.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!o) return;
    C.openPanel('조직도에서 제외', o.name + ' · ' + [o.team, o.unit].filter(Boolean).join(' › '),
      '<div class="anote" style="margin-top:0"><b>' + esc(o.name) + '</b> 님을 조직도에서 제외할까요? ' +
      '기록은 지우지 않아요. 앱 계정, 운행 기록, 이미 올라간 결재 건도 그대로 남아요.</div>',
      '<span style="flex:1"></span><button class="btn" data-close>취소</button>' +
      '<button class="btn pri" id="oOffGo" data-id="' + o.id + '">제외</button>');
  }
  function runOff(id) {
    C.apiRetry('/rest/v1/driving_org?id=eq.' + encodeURIComponent(id), {
      method: 'PATCH', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ active: false, updated_by: C.myName(), updated_at: new Date().toISOString() })
    }).then(function (r) { if (!r.ok) return fail(r, '조직도에서 제외하지 못했어요'); })
      .then(reloadOrg)
      .then(function () { C.closePanel(); C.toast('조직도에서 제외했어요.'); C.render(); })
      .catch(function (e) { C.toast((e && e.message) || '제외하지 못했어요.', true); });
  }

  /* ══════════════════ 결재선 지정 (2026-10-14) ══════════════════
     한 사람의 세 칸(센터·파트장 · 팀장 · 사업부장)을 칸마다 「자동」(조직도 직책 — 지금 무엇이 들어가는지 흐리게) ·
     「비움」(빗금) · 「사람」(찾아서 고름)으로 정한다. 저장 = driving_line_override 한 줄(키 없음 = 자동, '' = 비움).
     「자동으로 되돌리기」 = 그 줄을 지운다. 「이 부서 사람 모두에 적용」 = 고른 부서(아래 부서 포함)의 앱 계정 직원 모두에
     같은 칸을 쓴다(몇 명인지 먼저 보이고 한 번 더 누른다). 쓰기는 서버 정책이 운행일지 관리자에게만 허락한다.
     대표이사 칸은 지정하지 않는다(DB 도 대표이사 키를 안 받는다). 사업부장의 지정은 C.applyOverride 가 끝에 맨 위 장 채우기를 얹어
     「사업부장」 칸이 자동 · 비움이면 본인, 「대표이사」 칸은 조직도의 대표이사로 미리 보인다(2026-12-01 대표이사 전자 결재).
     사업부별 결재란(2026-12): 칸 셋은 그 사람 묶음의 지정 칸(LOV.boxes = C.apprBoxesFor(LOV.set) — 연구소 팀장 · 실장 · 연구소장 등).
     저장된 지정 중 그 묶음 밖 키(LOV.foreign — 다른 사업부에서 옮겨 온 사람 등)는 한 줄로 알리고, 저장하면 빠진다(줄 · 키 · 미리 보기 모두 LOV.boxes 만).
     「이 부서 사람 모두에 적용」은 고른 부서 아래(한 사업부 = 한 묶음)라 그대로. */
  var LOV = null;     // { u, o, set, boxes: [칸], foreign: [묶음 밖 키], mode: {칸: 'auto'|'empty'|'pick'}, who: {칸: 아이디}, open: 고르는 칸, q, init, confirm: 부서 적용 확인 중 }
  function lovBoxes() {
    var b = {};
    LOV.boxes.forEach(function (k) {
      var m = LOV.mode[k];
      if (m === 'empty') b[k] = '';
      else if (m === 'pick' && LOV.who[k]) b[k] = LOV.who[k];
    });
    return b;
  }
  function lovSig() {
    return LOV.boxes.map(function (k) { return k + '=' + LOV.mode[k] + ':' + (LOV.who[k] || ''); }).join('|');
  }
  /** 결재선 지정 창. oid — 사람 칸이 연 그 조직도 줄(같은 아이디가 두 줄이면 창의 직책 · 결재란 묶음 · 자동 글이 그 줄 것, 2026-12-09 F2).
   *  oid 가 없거나 그 줄이 없으면 지금처럼 그 아이디의 첫 활성 줄. 저장은 아이디마다 하나 그대로(writeLov). 창을 열었으면 true. */
  function openLov(u, oid) {
    var S = C.state();
    if (!canLov()) { C.toast('운행일지 관리자만 결재선을 지정할 수 있어요.', true); return false; }
    var act = S.ORG.filter(function (x) { return x.username === u && x.active !== false; });
    var o = (oid ? act.filter(function (x) { return String(x.id) === String(oid); })[0] : null) || act[0];
    if (!o) return false;
    var b = C.lineOverride(u) || {};
    var set = C.boxSetFor ? C.boxSetFor(o) : 'v2', boxes = apprBoxesOf(set);
    LOV = { u: u, o: o, set: set, boxes: boxes, foreign: Object.keys(b).filter(function (k) { return boxes.indexOf(k) < 0; }),
      mode: {}, who: {}, open: '', q: '', confirm: false };
    boxes.forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(b, k)) LOV.mode[k] = 'auto';
      else if (!b[k]) LOV.mode[k] = 'empty';
      else { LOV.mode[k] = 'pick'; LOV.who[k] = b[k]; }
    });
    LOV.init = lovSig();
    C.openPanel('결재선 지정', o.name + ' · ' + ([o.team, o.unit].filter(Boolean).join(' › ') || o.division), '', '', true);
    paintLov();
    return true;
  }
  /** 이 칸에 자동이면 들어갈 것(흐리게 보인다). */
  function autoText(al, k) {
    var s = al.steps.filter(function (x) { return x.box === k; })[0];
    if (s) return C.nameOf(s.approver);
    var n = al.notes.filter(function (x) { return x.box === k; })[0];
    return n ? '비움: ' + n.why : '비움';
  }
  function lovCandHtml() {
    var S = C.state(), q = LOV.q.trim().toLowerCase(), pos = posOf(LOV.o);
    var list = Object.keys(S.PEOPLE).filter(function (u) { return C.canApprove(u); });
    if (q) {
      list = list.filter(function (u) {
        var p = S.PEOPLE[u] || {}, x = S.ORG.filter(function (r) { return r.username === u && r.active !== false; })[0] || {};
        return [C.nameOf(u), u, p.dept || '', p.position || '', x.division || '', x.team || '', x.unit || '', x.rank || '', x.role || '']
          .join(' ').toLowerCase().indexOf(q) >= 0;
      });
    }
    // 같은 사업부 사람을 먼저, 그다음 이름 순
    var inDiv = function (u) { return C.orgPath(u).div === pos.division ? 0 : 1; };
    list.sort(function (a, b) { return inDiv(a) - inDiv(b) || C.nameOf(a).localeCompare(C.nameOf(b), 'ko'); });
    var more = list.length > 40;
    list = list.slice(0, 40);
    if (!list.length) return '<div class="blank" style="padding:14px"><div class="t">찾는 분이 없어요.</div>' +
      '<div class="d">결재자는 조직도에 있고 앱 계정이 연결된 분만 고를 수 있어요.</div></div>';
    return list.map(function (u) {
      return '<button class="acand-i" data-lovpick="' + esc(u) + '"><b>' + esc(C.nameOf(u)) + '</b><span>' + esc(C.orgLabel(u)) + '</span>' +
        (u === LOV.u ? '<span class="st" style="flex:none;margin-left:6px">본인</span>' : '') + '</button>';
    }).join('') + (more ? '<div class="anote" style="margin:6px 12px">더 있어요. 이름을 입력해 좁혀 주세요.</div>' : '');
  }
  /** 고른 부서(아래 부서 포함)의 앱 계정 직원 — 「이 부서 사람 모두에 적용」 대상. */
  function lovTargets() {
    var S = C.state(), seen = {};
    return S.ORG.filter(function (o) {
      if (o.active === false || !o.username || !S.PEOPLE[o.username] || !inNode(o, SEL) || seen[o.username]) return false;
      seen[o.username] = 1; return true;
    });
  }
  function paintLov() {
    if (!LOV) return;
    var al = C.lineAt(posOf(LOV.o), LOV.o), had = !!C.lineOverride(LOV.u);
    var h = '<div class="anote" style="margin-top:0">칸마다 <b>자동</b>(조직도 직책으로 채움), <b>비움</b>(빗금, 건너뜀), <b>사람 지정</b> 중에서 고르세요. ' +
      '저장하면 ' + esc(LOV.o.name) + ' 님이 상신 창을 열 때 이 결재선이 먼저 채워져요. 이번 기간에 반려·회수된 결재선이 있으면 그것이 먼저예요. ' +
      // 대표이사 칸은 지정하지 않는다(칸은 그 묶음의 세 칸 LOV.boxes — DB 도 대표이사 키를 안 받음). 맨 위 장(lineAt 결과 top 이 있음)은
      // 본인 칸 · 대표이사가 자동으로 들어간다는 글, 옛 본체(top 없음)와 일반 직원은 일반 글(2026-12-01 대표이사 전자 결재)
      //   맨 위 장 글의 칸 이름은 그 사람 묶음의 맨 위 칸(2026-12 사업부별 결재란 — 연구소장 · 실장, 기본은 사업부장 그대로)
      (al.top ? esc(C.topBoxFor ? C.topBoxFor(LOV.set) : '사업부장') + ' 칸은 자동이나 비움으로 두면 ' + esc(LOV.o.name) + ' 님 본인이 들어가고, 대표이사 칸에는 조직도의 대표이사가 들어가요. 대표이사 칸은 여기서 정하지 않아요. '
        : '본인이 들어간 칸은 빈칸이 돼요. 대표이사 칸은 여기서 정하지 않아요. 상신 창에서 누구나 넣거나 바꾸거나 비울 수 있어요. ') + esc(LOV.o.name) + ' 님도 상신 창에서 칸마다 바꾸거나 비울 수 있어요.</div>' +
      // 그 묶음에 없는 칸 키(다른 묶음 칸)가 저장돼 있으면 한 줄 — 저장하면 빠진다
      (LOV.foreign.length ? '<div class="anote" id="lovForeign" style="margin-top:8px">지정에 ' + esc(C.setName ? C.setName(LOV.set) : '기본') + ' 결재란에 없는 칸(' +
        esc(LOV.foreign.join(', ')) + ')이 있어요. 저장하면 빠져요.</div>' : '');
    h += '<div class="olov">' + LOV.boxes.map(function (k, i) {
      var m = LOV.mode[k], who = LOV.who[k];
      var r = function (val, label, extra) {
        return '<label class="radio"><input type="radio" name="lov' + i + '" value="' + val + '" data-lovset="' + esc(k) + '"' + (m === val ? ' checked' : '') + '>' +
          '<span>' + label + '</span>' + (extra || '') + '</label>';
      };
      return '<div class="olov-row" data-lovrow="' + esc(k) + '"><div class="olov-h" id="lovh' + i + '"><b>' + esc(k) + '</b> 칸</div>' +
        '<div class="radios" role="radiogroup" aria-labelledby="lovh' + i + '">' +
        r('auto', '자동', ' <small class="olov-auto">' + esc(autoText(al, k)) + '</small>') +
        r('empty', '비움(/)') +
        r('pick', who ? esc(C.nameOf(who)) + (C.canApprove(who) ? '' : ' <small>(지금 결재 못 함)</small>') : '사람 지정') +
        '</div>' +
        (LOV.open === k ? '<div class="olov-pick"><input class="inp" id="lovQ" autocomplete="off" aria-label="' + esc(k) + ' 칸에 넣을 분 찾기" ' +
          'placeholder="이름, 부서, 직급으로 찾기" value="' + esc(LOV.q) + '">' +
          '<div class="olov-cand" id="lovCand">' + lovCandHtml() + '</div></div>' : '') +
        '</div>';
    }).join('') + '</div>';
    // 이대로 저장하면 — 상신 창에 채워질 결재선
    var m2 = C.applyOverride(C.lineAt(posOf(LOV.o), LOV.o), lovBoxes(), LOV.u);
    h += '<div class="olov-prev"><div class="olov-h"><b>저장하면 미리 채워질 결재선</b></div>' + lineHtml(m2.steps, m2.set || LOV.set) + notesHtml(m2.notes) + '</div>';
    if (LOV.confirm) {
      var tg = lovTargets();
      h += '<div class="awarn" id="lovConfirm" style="margin-top:12px">' + ic('alert', 15) + '<span><b>' + esc(nodeName(SEL)) + '</b>의 앱 계정 직원 <b>' + n0(tg.length) +
        '명</b>(하위 부서 포함)의 결재선을 모두 이것으로 바꿔요. 지금 지정이 있으면 덮어써요. 대상: ' +
        esc(tg.slice(0, 12).map(function (o) { return o.name; }).join(', ') + (tg.length > 12 ? ' 외 ' + (tg.length - 12) + '명' : '')) + '</span></div>' +
        // 본문 안 확인 줄도 [동작] [취소] 차례(2026-10-20 단추 차례 통일 — 창 아래 줄 규칙 footOrder 가 닿지 않는 곳이라 여기서)
        '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px">' +
        '<button class="btn sm pri" id="lovAllGo" data-n="' + tg.length + '">' + n0(tg.length) + '명에 적용</button><button class="btn sm" data-lovallno>취소</button></div>';
    }
    $('pBody').innerHTML = h;
    $('pFoot').innerHTML = (had ? '<button class="btn" id="lovClear">자동으로 되돌리기</button>' : '') +
      (SEL && SEL !== UNL ? '<button class="btn" data-lovall>이 부서 사람 모두에 적용</button>' : '') +
      '<span style="flex:1"></span><button class="btn" data-close>취소</button>' +
      '<button class="btn pri" id="lovSave">저장</button>';
    var qb = $('lovQ'); if (qb) qb.focus();
  }
  /** 칸 값이 다 정해졌는가 — 「사람 지정」인데 아직 안 고른 칸이 있으면 알리고 false. */
  function lovReady() {
    var miss = LOV.boxes.filter(function (k) { return LOV.mode[k] === 'pick' && !LOV.who[k]; })[0];
    if (miss) { C.toast('‘' + miss + '’ 칸에 넣을 분을 골라 주세요.', true); LOV.open = miss; paintLov(); return false; }
    return true;
  }
  function reloadLov() {
    return C.fetchLineOv().then(function (rows) {
      if (!rows) throw new Error('저장은 됐지만 목록을 다시 불러오지 못했어요. 새로고침해 주세요.');
      C.setLineOv(rows);
    });
  }
  /** 여러 사람에 같은 칸을 쓴다. 칸이 모두 자동이면 줄을 지운다(= 자동으로 되돌리기). */
  function writeLov(users, boxes) {
    var path = '/rest/v1/driving_line_override';
    var req = Object.keys(boxes).length
      ? C.apiRetry(path + '?on_conflict=username', {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(users.map(function (u) { return { username: u, boxes: boxes, updated_by: C.myName() }; }))
      })
      : C.apiRetry(path + '?username=in.' + encodeURIComponent('(' + users.map(function (u) { return '"' + String(u).replace(/["\\]/g, '') + '"'; }).join(',') + ')'), {
        method: 'DELETE', headers: { Prefer: 'return=minimal' }
      });
    return req.then(function (r) { if (!r.ok) return fail(r, '결재선을 저장하지 못했어요'); }).then(reloadLov);
  }
  function lovDone(msg) { LOV = null; C.closePanel(); C.toast(msg); C.render(); }
  function saveLov() {
    if (!LOV || !lovReady()) return;
    var b = lovBoxes(), nm = LOV.o.name, btn = $('lovSave'); if (btn) btn.disabled = true;
    writeLov([LOV.u], b)
      .then(function () { lovDone(Object.keys(b).length ? nm + ' 님의 결재선을 지정했어요.' : nm + ' 님의 결재선을 자동으로 되돌렸어요.'); })
      .catch(function (e) { if (btn) btn.disabled = false; C.toast((e && e.message) || '저장하지 못했어요. 잠시 후 다시 해 주세요.', true); });
  }
  function clearLov() {
    if (!LOV) return;
    var nm = LOV.o.name;
    writeLov([LOV.u], {})
      .then(function () { lovDone(nm + ' 님의 결재선을 자동으로 되돌렸어요.'); })
      .catch(function (e) { C.toast((e && e.message) || '되돌리지 못했어요.', true); });
  }
  function applyAllLov() {
    if (!LOV) return;
    var tg = lovTargets().map(function (o) { return o.username; });
    if (!tg.length) { C.toast('이 부서에 앱 계정이 있는 직원이 없어요.', true); return; }
    var b = lovBoxes(), btn = $('lovAllGo'); if (btn) btn.disabled = true;
    writeLov(tg, b)
      .then(function () { lovDone(nodeName(SEL) + ' 직원 ' + n0(tg.length) + '명의 결재선을 ' + (Object.keys(b).length ? '지정했어요.' : '자동으로 되돌렸어요.')); })
      .catch(function (e) { if (btn) btn.disabled = false; C.toast((e && e.message) || '저장하지 못했어요. 잠시 후 다시 해 주세요.', true); });
  }

  /* ══════════════════ 안 이어진 계정 잇기 ══════════════════
     웹·앱으로 가입했지만 조직도의 어느 사람과도 이어지지 않은 계정. 조직도에서 계정이 비어 있는 사람을 골라 잇는다.
     같은 이름이 있으면 맨 위에 「같은 이름」으로 먼저 보인다. 조직도에 없는 사람이면 「사람 추가」로 만든다. */
  function openUnlinked() {
    orgMarkCss();
    // unl = 법인차가 아닌 안 이어진 계정 전부(숨긴 것도 이름 차례 그 자리에 — 풀 수 있게, 2026-12-02) · 머리 수는 숨기지 않은 것만
    var S = C.state(), sp = unlinkedSplit(S), unl = unlinkedAccts(S), car = sp.car, st = hideState();
    var free = S.ORG.filter(function (o) { return !o.username || !S.PEOPLE[o.username]; });
    var lab = function (o) { return o.name + ' · ' + ([o.team, o.unit].filter(Boolean).join(' › ') || o.division) + (o.rank ? ' · ' + o.rank : ''); };
    // 줄: 계정(이름 / 아이디 + 딱지 「숨김」) · 부서 · 고르기 · [숨기기][연결](연결이 늘 오른쪽 끝 — 법인차 줄은 연결 하나라 같은 자리).
    //   폰 · 태블릿(≤820)은 사람 표와 같은 덩이(rcard) — 예전엔 옆으로 미는 표라 360 에서 「연결」이 밀어야 보였다
    var row = function (u, isCar) {
      var pp = S.PEOPLE[u] || {}, nm = C.nameOf(u);
      var same = free.filter(function (o) { return o.name === nm; });
      var rest = free.filter(function (o) { return o.name !== nm; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
      var opts = '<option value="">— 조직도에서 고르기 —</option>' +
        (same.length ? '<optgroup label="같은 이름">' + same.map(function (o) { return '<option value="' + o.id + '"' + (same.length === 1 ? ' selected' : '') + '>' + esc(lab(o)) + '</option>'; }).join('') + '</optgroup>' : '') +
        '<optgroup label="계정 없는 사람 전체">' + rest.map(function (o) { return '<option value="' + o.id + '">' + esc(lab(o)) + '</option>'; }).join('') + '</optgroup>';
      var hid = !isCar && st !== 'no';
      return '<tr><td><span class="lead">' + esc(nm) + '</span><div class="dim ouid" style="font-size:12px">' + esc(u) + (hid ? hidTag('acct', u) : '') + '</div></td>' +
        '<td class="dim" data-l="부서">' + esc([pp.dept, pp.position].filter(Boolean).join(' · ') || '—') + '</td>' +
        '<td class="osel" data-l="조직도의 누구"><select class="inp" data-olinksel="' + esc(u) + '" style="height:auto">' + opts + '</select></td>' +
        '<td class="n ract">' + (hid ? hideBtn('acct', u, nm) : '') + '<button class="btn sm pri" data-olink="' + esc(u) + '">연결</button></td></tr>';
    };
    var rows = unl.map(function (u) { return row(u, false); }).join('');
    // 법인차 계정은 같은 표 아래에 따로 묶는다(2026-12-01 — 설계 §7-14). 줄 꼴은 같다(이어 두고 싶으면 고르기 · 연결 그대로).
    //   한 표라 칸이 위 줄과 같은 자리에 선다. 법인차가 없으면 창 글자 그대로, 법인차만 있으면 잇기 안내 없이 묶음만.
    //   머리 글은 길어서 줄을 바꿀 수 있게 둔다(표 칸은 한 줄이 기본 — 폰에서 옆으로 미는 표 밖으로 잘려 끝까지 못 읽었다)
    var cars = car.length ? '<tr class="ogrp"><td colspan="4" style="white-space:normal"><div><b>법인차 — 사람과 잇지 않아도 돼요(문서는 상신 때 고른 제출자로)</b>' +
      '<span class="on">' + n0(car.length) + '명</span></div></td></tr>' + car.map(function (u) { return row(u, true); }).join('') : '';
    // 창 머리 = 연결할(숨기지 않은) 계정 수 — unlinkedHead(법인차만 남으면 한 줄로 풀어 씀 · 최종 검토 M5 · 모두 숨겼으면 「연결이 필요한 계정은 없어요」).
    //   한 줄 고정(넘치면 「…」) — 숨김을 바꿀 때 paintExtra 가 같은 함수로 그 자리에서 고친다
    var hd = unlinkedHead(sp.vis.length, car.length, sp.hid.length);
    C.openPanel('조직도에 연결되지 않은 계정', hd,
      unl.length || car.length
        ? (unl.length ? '<div class="anote" style="margin-top:0">웹이나 앱으로 가입했지만 조직도의 누구인지 정해지지 않은 계정이에요. ' +
          '<b>조직도의 그 사람</b>을 고르고 ‘연결’을 누르세요. 같은 이름이 한 명이면 미리 골라 뒀어요. ' +
          '조직도에 없는 사람이면 창을 닫고 ‘＋ 사람 추가’로 만든 뒤 앱 계정을 고르세요.<br>' +
          '연결하면 <b>결재자로 고를 수 있고</b>, 관리 화면의 <b>소속(사업부·팀·파트)</b>도 바르게 묶여요.' +
          (st !== 'no' ? ' 시험 계정처럼 연결하지 않을 계정은 ‘숨기기’를 누르면 수에서 빠져요. 숨김은 언제든 풀 수 있어요.' : '') + '</div>' : '') +
          '<div class="panel"' + (unl.length ? ' style="margin-top:12px"' : '') + '><div class="scroll"><table class="rcard ounl"><thead><tr><th>계정</th><th>가입 때 적은 부서</th><th>조직도의 누구?</th><th></th></tr></thead><tbody>' +
          rows + cars + '</tbody></table></div></div>'
        : C.blank('모든 계정이 조직도에 연결돼 있어요.', null, 'users'),
      '<span style="flex:1"></span><button class="btn" data-close>닫기</button>', true);
    $('pSub').innerHTML = '<span class="ounlsub">' + esc(hd) + '</span>';
  }
  function linkAcct(u) {
    if (EXTRA.busy['acct|' + u]) return;            // 그 줄 「숨기기」를 기다리는 동안은 누름 무시(2026-12-02)
    var wasHid = hidOn('acct', u);
    var sel = null;
    Array.prototype.forEach.call(document.querySelectorAll('[data-olinksel]'), function (x) { if (x.dataset.olinksel === u) sel = x; });
    var id = sel && sel.value;
    if (!id) { C.toast('조직도에서 누구인지 먼저 골라 주세요.', true); if (sel) sel.focus(); return; }
    var S = C.state(), o = S.ORG.filter(function (x) { return String(x.id) === String(id); })[0];
    // 고를 때 본 계정 칸 그대로일 때만 잇는다(2026-10-20 AU2 #16) — 그 사이 다른 관리자가 그 사람에게 다른 계정을 이었으면
    //   말없이 덮지 않는다. 비어 있던 사람이면 username=is.null, 없어진 계정이 남아 있던 사람이면 그 값 그대로.
    var was = o && o.username ? 'eq.' + encodeURIComponent(o.username) : 'is.null';
    C.apiRetry('/rest/v1/driving_org?id=eq.' + encodeURIComponent(id) + '&username=' + was, {
      method: 'PATCH', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ username: u, updated_by: C.myName(), updated_at: new Date().toISOString() })
    }).then(function (r) {
      if (!r.ok) return fail(r, '계정을 연결하지 못했어요');
      return r.json().catch(function () { return null; }).then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) { var er = new Error('그사이 다른 분이 이 사람에게 계정을 연결했어요. 목록을 다시 불러왔으니 확인해 주세요.'); er.raced = true; throw er; }
      });
    })
      .then(reloadOrg)
      .then(function () { C.toast(C.nameOf(u) + ' 계정을 ' + (o ? o.name + ' 님에게' : '조직도에') + ' 연결했어요.'); C.render(); openUnlinked(); if (wasHid) unhideLinked(u); })
      .catch(function (e) {
        C.toast((e && e.message) || '연결하지 못했어요. 잠시 후 다시 해 주세요.', true);
        if (e && e.raced) reloadOrg().then(function () { C.render(); openUnlinked(); }, function () { });
      });
  }

  /* ══════════════════ 이벤트 ══════════════════ */
  document.addEventListener('click', function (e) {
    var el;
    if ((el = e.target.closest('[data-onode]'))) {
      // 다시 그리면 부서 나무의 스크롤이 맨 위로 돌아갔다(2026-10-14 사용자) — 보던 자리를 지킨다.
      //   폰 · 태블릿 부서 창(#panel 안 나무)에서 골랐으면 창을 닫고 그린다(2026-12-07 사람 탭)
      var tr = el.closest('.otree'), st = tr ? tr.scrollTop : 0, py = window.scrollY;
      if (el.closest && el.closest('#panel')) { C.closePanel(); tr = null; st = 0; }
      SEL = el.dataset.onode; Q = ''; C.render();
      var nt = tr ? document.querySelector('#inner .otree') : null; if (nt) nt.scrollTop = st;
      window.scrollTo(0, py);
      return;
    }
    // 읽기 전용(좁은 범위 관리자 — 2026-12-03 scope1203)이면 고치기 누름은 모두 무시(단추는 자리만이지만 개발 도구 · 남은 창으로 눌러도). 걸러 보기 · 엑셀은 그대로
    if (!canEdit() && e.target.closest('[data-ounl],[data-ohide],[data-olink],[data-oadd],[data-oedit],#oTsBtn,#oSave,[data-ooff],#oOffGo,[data-olov],#lovSave,#lovClear,[data-lovall],#lovAllGo,[data-omail],#oMailGo,[data-olovall]')) return;
    if (e.target.closest('[data-ounl]')) { openUnlinked(); return; }
    // 숨기기 · 숨김 풀기(2026-12-02) — 아직 못 받았으면(owait) 감춘 단추라 무시
    if ((el = e.target.closest('[data-ohide]'))) { if (!el.classList.contains('owait')) runHide(el); return; }
    if (e.target.closest('[data-oxlsx]')) { orgXlsx(); return; }
    if (e.target.closest('[data-osheet]')) { openTreeSheet(); return; }
    if ((el = e.target.closest('[data-olink]'))) { linkAcct(el.dataset.olink); return; }
    if ((el = e.target.closest('[data-of]'))) { OF = OF === el.dataset.of ? '' : el.dataset.of; C.render(); return; }
    if (e.target.closest('[data-oadd]')) { openPerson(null); return; }
    if ((el = e.target.closest('[data-oedit]'))) { openPerson(el.dataset.oedit); return; }
    // 사람 칸(2026-12-07 Task 3) — 회사 메일 넣기 · 이 부서 모두 지정
    if ((el = e.target.closest('[data-omail]'))) { openMailAdd(el.dataset.omail); return; }
    if ((el = e.target.closest('#oMailGo'))) { if (!el.disabled) saveMail(el.dataset.id, ($('oMailIn') || {}).value); return; }
    if ((el = e.target.closest('[data-olovall]'))) { lovAll(el.dataset.olovall, el.dataset.node, el.dataset.oid); return; }
    // 팀즈 알림 단추(2026-12-02 웹 2차) — 잠겼거나(메일을 고치는 중) 기다리는 중이면 무시
    if ((el = e.target.closest('#oTsBtn'))) {
      var tf = el.closest('.ots-f');
      if (tf && el.getAttribute('aria-disabled') !== 'true' && el.getAttribute('aria-busy') !== 'true') runTs(tf.dataset.tsmail, el.dataset.mode, tf.dataset.nm || '');
      return;
    }
    if ((el = e.target.closest('#oSave'))) { savePerson(el.dataset.id); return; }
    if ((el = e.target.closest('[data-ooff]'))) { askOff(el.dataset.ooff); return; }
    if ((el = e.target.closest('#oOffGo'))) { runOff(el.dataset.id); return; }
    // 결재선 지정(2026-10-14)
    if ((el = e.target.closest('[data-olov]'))) { openLov(el.dataset.olov, el.dataset.oid); return; }
    if (!LOV) return;
    if (e.target.matches && e.target.matches('input[data-lovset]')) {
      var k = e.target.dataset.lovset, v = e.target.value;
      LOV.mode[k] = v; LOV.confirm = false;
      if (v === 'pick') { LOV.open = k; LOV.q = ''; } else if (LOV.open === k) LOV.open = '';
      paintLov();
      // 키보드(화살표·스페이스)로 골랐으면 다시 그린 뒤에도 그 칸의 고른 칩에 포커스를 둔다 — 안 그러면 포커스가 창 밖으로 빠졌다(2026-10-16 5차).
      //   「사람 지정」은 찾기 칸으로 간다(paintLov 가 옮긴다).
      if (v !== 'pick' && e.detail === 0) {
        var f = document.querySelector('input[data-lovset="' + CSS.escape(k) + '"]:checked'); if (f) f.focus();
      }
      return;
    }
    if ((el = e.target.closest('[data-lovpick]'))) {
      LOV.who[LOV.open] = el.dataset.lovpick; LOV.mode[LOV.open] = 'pick'; LOV.open = ''; LOV.q = ''; LOV.confirm = false;
      paintLov();
      return;
    }
    if (e.target.closest('#lovSave')) { saveLov(); return; }
    if (e.target.closest('#lovClear')) { clearLov(); return; }
    if (e.target.closest('[data-lovall]')) { if (lovReady()) { LOV.confirm = true; paintLov(); var g = $('lovAllGo'); if (g) g.focus(); } return; }
    if (e.target.closest('[data-lovallno]')) { LOV.confirm = false; paintLov(); return; }
    if (e.target.closest('#lovAllGo')) { applyAllLov(); return; }
  });
  // 사람 탭 거르기 칸(2026-12-07) — 고르면 다시 그리고 초점은 그 칸에(찾기 칸 글 · 나무 스크롤 그대로)
  document.addEventListener('change', function (e) {
    if (e.target.id !== 'orgF') return;
    OF = e.target.value || '';
    C.render();
    var f = $('orgF'); if (f) { try { f.focus({ preventScroll: true }); } catch (er) { f.focus(); } }
  });
  // 회사 메일을 고치면 팀즈 알림 단추를 잠근다(저장된 메일과 다를 때 — 2026-12-02 웹 2차)
  document.addEventListener('input', function (e) { if (e.target.id === 'oEmail') tsLock(); });
  // 결재자 찾기 — 목록만 다시 그린다(입력 칸은 그대로라 한글 조합이 깨지지 않는다)
  document.addEventListener('input', function (e) {
    if (e.target.id !== 'lovQ' || !LOV) return;
    LOV.q = e.target.value;
    var c = $('lovCand'); if (c) c.innerHTML = lovCandHtml();
  });
  // 회사 메일 넣기 칸 Enter = 넣기(한글 조합 중 Enter 는 건너뛴다)
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.isComposing || e.target.id !== 'oMailIn') return;
    e.preventDefault();
    var g = $('oMailGo'); if (g && !g.disabled) saveMail(g.dataset.id, e.target.value);
  });
  // Enter = 맨 위 후보 넣기(한글 조합 중 Enter 는 글자 확정이라 건너뛴다)
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.isComposing || e.target.id !== 'lovQ' || !LOV) return;
    e.preventDefault();
    var f = document.querySelector('#lovCand [data-lovpick]'); if (f) f.click();
  });
  var qT = 0, IME = false;
  // 조합이 시작되면 걸어 둔 다시 그리기도 지운다 — 음절 사이에 걸린 타이머가 다음 음절 조합 중에
  // 입력 칸을 갈아 끼우면 글자가 깨진다("김철수" 를 보통 속도로 칠 때).
  document.addEventListener('compositionstart', function (e) { if (e.target.id === 'orgQ') { IME = true; clearTimeout(qT); } });
  document.addEventListener('compositionend', function (e) { if (e.target.id === 'orgQ') { IME = false; search(e.target); } });
  document.addEventListener('input', function (e) { if (e.target.id === 'orgQ' && !IME) search(e.target); });
  /** 한글 조합 중에는 다시 그리지 않는다(글자가 깨진다).
   *  200ms 뒤 다시 그릴 때 — 초점이 찾기 칸을 떠났으면(표 줄을 누름 · Tab) 지금 그리지도 찾기 칸으로 초점을 끌어오지도 않고 본체에 맡긴다
   *  (C.repaintLater — 누르는 중이면 손을 뗀 뒤 · 다른 칸에 적는 중이면 그 칸을 뗄 때 · 아니면 곧 조용히(초점 · 자리 그대로)). 예전엔 누르는 도중
   *  (조합이 확정된 누름 순간에서 200ms 뒤) 줄을 갈아 끼워 그 클릭이 사라지고(사람 칸 안 열림) 초점이 찾기 칸으로 끌려 왔다(2026-12-09 M1).
   *  찾기 칸에 초점이 남은 채 누르는 중이면(글자 자리 옮김 · 터치는 뗀 뒤에 초점이 옮겨 감) 손을 뗄 때까지 기다리고 한 번 더 쉰 뒤 다시 본다(C.pressing).
   *  찾기 칸이 없으면(다른 화면) 그리지 않는다. 본체에 그 손잡이가 없으면(앞 판) 예전처럼 바로 그린다. */
  function search(box) {
    Q = box.value;
    clearTimeout(qT);
    var held = false;
    qT = setTimeout(function qRun() {
      var cur = $('orgQ');
      if (C.repaintLater) {
        if (!cur) return;          // 찾기 칸이 없다(다른 화면으로 옮김) — 그 화면이 이미 그렸고 돌아오면 Q 로 그린다
        if (document.activeElement !== cur) { C.repaintLater(); return; }
        if (C.pressing && C.pressing()) { held = true; qT = setTimeout(qRun, 100); return; }
        if (held) { held = false; qT = setTimeout(qRun, 150); return; }
      }
      var pos = (cur || box).selectionStart;
      C.render();
      var b = $('orgQ'); if (b) { b.focus(); try { b.setSelectionRange(pos, pos); } catch (er) { } }
    }, 200);
  }

  return { views: { org: viewOrg }, admin: ['org'], dirty: dirty, onCycle: function () { },
    // 사람 탭 줄 · 거름 · 칸(2026-12-07 사람·설정 A) — 시험(people-list.test.mjs)과 다음 작업이 읽는다. 본체는 쓰지 않는다
    people: { rows: peopleRows, filters: peopleFilters, pass: rowPass, shown: shownRows, pane: personPane, mailOk: mailOk, saveMail: saveMail },
    // 조직도에 들어올 때 숨김 표를 받는다 — 처음 · 60초 지남 · 지난번 실패 · 관리자가 바뀜(2026-12-02)
    onGo: function (v) {
      if (v !== 'org' || !canEdit() || !scopeReady()) return;      // 읽기 전용은 숨김 · 팀즈 상태 표를 읽지 않는다 · 범위를 받기 전이면 viewOrg 가 받은 뒤 읽는다(2026-12-03 scope1203)
      extraWho();
      if (!EXTRA.at || EXTRA.fail || Date.now() - EXTRA.at > 60000) loadExtra();
    } };
});
