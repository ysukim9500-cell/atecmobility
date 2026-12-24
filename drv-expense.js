/* ═══════════════════════════════════════════════════════════════════════════
   drv-expense.js — 개인경비 지출결의 (2026-10-07, docs/expense/SPEC.md §4)
   ---------------------------------------------------------------------------
   운행일지와 **별개의 결재 문서**다. 결재 방식(결재란·결재선·결재함·PDF 확인·검증)은 운행일지 것을
   그대로 쓴다 — 상신 창·결재함·결재 확인 창은 driving-app.js 의 것을 kind:'expense' 로 부른다.

   ★ 기간은 운행일지와 다르다: 전월 20일 00:00 ~ 당월 19일 24:00(KST), 끝나는 달 이름.
     2026-09-20 ~ 2026-10-19 = '2026-10' = 「2026년 10월분」. 헷갈리지 않게 모든 화면에 범위를 함께 적는다.
   ★ 금액 계산은 단순 합이다(소계 = 구분별 합, 합계 = 소계의 합). 서버 approval-act 가 상신 때 같은 합을 굳힌다.
   ★ 식비 13,000원(2026-11-02 docs/meal-note/SPEC.md)은 **알리기만** 한다. 식비 줄 금액이 13,000원을 넘으면 비고에 함께한 분 이름(혼자면 사유)을
     적어 달라고 안내한다. 인원으로 나누지 않고 「외 N명」으로 인원을 세지 않는다(예전 mealPeople 은 지웠다) —
     서버 _shared/expense-verify.ts X07 과 같은 판정(mealLine·mealOver·mealNoteOk·mealNeedsNote, 아래 「식비 13,000원」).

   화면: x_month(이번 달 경비) · x_verify(검증·상신) · 관리 xa_close(현황) · xa_list(전체 내역) · xa_final(결재 완료 출력)
   ═══════════════════════════════════════════════════════════════════════════ */
(window.DrvExtQ = window.DrvExtQ || []).push(function (C) {
  'use strict';
  var $ = C.$, esc = C.esc, ic = C.ic, n0 = C.n0, won = C.won, pad = C.pad;
  var KST = 9 * 3600e3;
  var CATS = ['소모품비', '식비', '기타비용'];
  var XVIEWS = ['x_month', 'x_verify', 'xa_close', 'xa_list', 'xa_final', 'xa_people'];
  var ADMIN_X = ['xa_close', 'xa_list', 'xa_final', 'xa_people'];

  /* ══════════════════ 기간 (20일 ~ 19일) ══════════════════
     ★ 2026-10-20 연말 마감 설정: 범위·이름은 엔진(cycle-rules.js 의 'expense')이 정한다 — 관리자가 정하지 않으면 늘 20일 ~ 19일(지금과 같다).
       기간 c = {y, m} · 12월 추가 기간은 {y, m:12, x:'b'}(키 '2026-12b'). xRange·xSpan 은 c 하나로도, 예전처럼 (y, m) 두 숫자로도 받는다. */
  var CR = C.CR || window.CycleRules;
  function cArg(y, m) { return y && typeof y === 'object' ? y : { y: +y, m: +m }; }
  function xRange(y, m) { var P = CR.byKey('expense', cArg(y, m)); return P ? { lo: P.loMs, hi: P.endMs } : { lo: NaN, hi: NaN }; }
  function parseKey(k) { return CR.parse(k) || { y: NaN, m: NaN }; }
  function xRangeKey(k) { return xRange(parseKey(k)); }
  function xSpan(y, m) { return msSpan(xRange(y, m)); }
  function xSpanKey(k) { return xSpan(parseKey(k)); }
  /** 범위 { lo, hi }(ms, hi 는 안 듦) → 「09.20~10.19」. */
  function msSpan(r) {
    var s = C.kd(r.lo), e = C.kd(r.hi - 1);
    return pad(s.getUTCMonth() + 1) + '.' + pad(s.getUTCDate()) + '~' + pad(e.getUTCMonth() + 1) + '.' + pad(e.getUTCDate());
  }
  /** 띠 글 — 그 기간 첫날 ~ 끝날(「10월 20일 ~ 11월 19일」). */
  function xDays(k) {
    var r = xRangeKey(k), s = C.kd(r.lo), e = C.kd(r.hi - 1);
    return (s.getUTCMonth() + 1) + '월 ' + s.getUTCDate() + '일 ~ ' + (e.getUTCMonth() + 1) + '월 ' + e.getUTCDate() + '일';
  }
  /** 오늘이 속한 개인경비 기간. 20일부터는 다음 달분(연말 설정이 있으면 그 범위). */
  function xCurrent() { var P = CR.current('expense'); return P.x ? { y: P.y, m: P.m, x: P.x } : { y: P.y, m: P.m }; }
  function cycName(k) { var c = CR.parse(k); return c ? CR.name(c) : String(k || '') + '분'; }
  function keyOf(c) { return CR.key(c); }
  /** 「전월 대비」의 앞 기간 키 — 이름 달의 앞 달('2027-01' → '2026-12'). 12월 추가 기간('2026-12b')은 견주지 않는다(null). */
  function prevMonthKey(k) { var c = CR.parse(k); return !c || c.x ? null : c.m > 1 ? c.y + '-' + pad(c.m - 1) : (c.y - 1) + '-12'; }
  /** 'YYYY-MM-DD' → 그날 KST 12:00(앱과 같은 값). */
  function dayMs(s) { var ms = Date.parse(s + 'T12:00:00+09:00'); return isFinite(ms) ? ms : NaN; }

  /* ══════════════════ 식비 13,000원 → 비고 안내 ══════════════════
     2026-11-02 사용자 결정(docs/meal-note/SPEC.md): 「외 N명으로 하는 건 안 돼. 이름을 쓰는 게 맞다」 — 사용내역으로 인원을 세던 예전 규칙
     (mealPeople · 1인 13,000원)을 지웠다. 식사 줄 = 구분 「식비」 && 사용내역에 회식·접대·협의·회의 낱말(회식·회의는 앞 글자가 「호」·숫자면 아님)도
     간식·숙식 낱말도 없음(2026-11-02 검토 L4 — NFKC 뒤 이어진 공백을 한 칸으로 줄인 글에서 찾는다, 공백을 모두 빼면 「야간 식사」·「합숙 식사」·「학회 식사」가
     낱말 경계를 넘어 간식·숙식·회식으로 걸렸다 — 재검토 N1·N2), 초과 = 줄 금액 > 13,000원(같으면 아님, 인원으로 나누지 않음).
     비고가 「됐다」 = NFKC 뒤 앞뒤 공백을 뺀 글이 비어 있지 않고 「외 N명·N인·N분」 꼴(자릿수 상관없이)이 없고 인원수만(「3명」·「４인」·「2분」) 적은 것도 아님 —
     이름인지 사유인지는 가리지 않는다(결재자가 본다).
     ★ 아래 MEAL_LIMIT ~ mealNeedsNote 는 서버 _shared/expense-verify.ts(mealLine·mealOver·mealNoteOk·mealNeedsNote)와 같은 판정이다 — 규칙을 고치면 둘 다
       (test/expense-meal-parity.test.mjs 가 서버·가짜 서버와 맞춰 본다). 앱(Android·iOS)은 다음 앱 판까지 예전 인원 규칙.
     mealOver = 이번 기간 「13,000원 넘는 식비」 수 · 관리 「식비 초과만」·전체 내역 딱지·CSV(비고가 됐어도 센다 — 참고라서 경고 색 없음).
     mealNeedsNote = 비고 안내(올리기 표의 줄 · 고치기 창 비고 칸 아래 · 이번 달 표 줄 딱지 — 칸에 적는 대로 바로 다시 판정). */
  var MEAL_LIMIT = 13000, MEAL_SKIP = /(?:^|[^호0-9])회(?:식|의)|접대|협의/, MEAL_NOT = /간식|숙식/;
  function mealText(v) { var s = String(v == null ? '' : v); return (s.normalize ? s.normalize('NFKC') : s).replace(/\s+/g, ' '); }
  function mealLine(it) { var t = mealText(it.usage); return it.category === '식비' && !MEAL_SKIP.test(t) && !MEAL_NOT.test(t); }
  function mealOver(it) { return mealLine(it) && (Number(it.amount) || 0) > MEAL_LIMIT; }
  function mealNoteOk(note) {
    var s = String(note == null ? '' : note); s = (s.normalize ? s.normalize('NFKC') : s).trim();
    return s !== '' && !/외\s*\d+\s*(?:명|인|분)/.test(s) && !/^\d+\s*(?:명|인|분)$/.test(s);
  }
  function mealNeedsNote(it) { return mealOver(it) && !mealNoteOk(it.note); }
  // 화면 안내 글(SPEC §4 — 법인카드 drv-card.js 비고 칸과 같은 글자) — 비고가 비었을 때 / 「외 N명」이나 인원수만 적었을 때
  var MEAL_HINT_EMPTY = '13,000원이 넘는 식사예요. 비고에 함께한 분 이름을 모두(혼자면 사유) 적어 주세요.';
  var MEAL_HINT_COUNT = '‘외 N명’이나 인원수 대신 함께한 분 이름을 모두 적어 주세요.';
  // 올리기 줄·고치기 창에서 13,000원 넘는 식비 줄의 비고를 다 적었을 때 같은 자리에 남기는 회색 글(2026-11-02 고침 2차 — 적는 순간 칸·창이 튀지 않게)
  var MEAL_HINT_OK = '비고에 이름·사유를 적었어요.';
  // 좁은 PC 표(901~1279)의 이번 달 표 줄 딱지 — 법인카드 표 비고 칸의 자리 글과 같은 말(전체 안내는 딱지 title, 2026-11-03 화면 다듬기 P1)
  var MEAL_TAG = '이름·사유';
  /** 비고 안내 글 — 안내가 필요 없는 줄이면 ''. it = { category, amount, usage, note }(올리기 줄은 cat·amt 를 바꿔 넣어 부른다). */
  function mealHint(it) {
    if (!it || !mealNeedsNote(it)) return '';
    var s = String(it.note == null ? '' : it.note);
    return (s.normalize ? s.normalize('NFKC') : s).trim() ? MEAL_HINT_COUNT : MEAL_HINT_EMPTY;
  }
  /** 안내 칸 상태 — ''(13,000원 넘는 식비 줄이 아님 → 칸 숨김) · 'e'(비고 빔) · 'c'(외 N명·인원수만) · 'o'(이름·사유를 적음). */
  function mealState(it) { var h = it && mealOver(it) ? mealHint(it) : null; return h === null ? '' : h === MEAL_HINT_EMPTY ? 'e' : h === MEAL_HINT_COUNT ? 'c' : 'o'; }
  /** 안내 글을 HTML 로 — 짝말·괄호를 한 덩이로(줄 끝에 「주세요.」만, 「(혼자면 / 사유)」로 갈리지 않게). 글은 위 상수뿐(사용자 글 아님). */
  function hintHtml(s) {
    return esc(s).replace('‘외 N명’', '‘외&nbsp;N명’').replace(' 주세요', '&nbsp;주세요')
      .replace('(혼자면 사유)', '<span style="white-space:nowrap">(혼자면 사유)</span>');
  }
  /** 안내 칸 — 세 글(빔·외 N명·다 적음)을 한 자리에 겹쳐 두고 지금 것만 보인다. 칸 높이 = 가장 긴 글이라 적는 동안 칸·창이 움직이지 않는다
   *  (2026-11-02 화면 검토 U-M1·U-M2 — 이름을 적는 순간 고치기 창이 41px, 올리기 창(768)이 59px 튀었다). 13,000원 넘는 식비 줄이 아니면 칸째 숨긴다. */
  function mealHintBox(id, it) {
    var st = mealState(it);
    return '<div class="evhint xmh" id="' + id + '" data-st="' + st + '"' + (st ? '' : ' hidden') + '>' +
      '<span data-k="e">' + hintHtml(MEAL_HINT_EMPTY) + '</span><span data-k="c">' + hintHtml(MEAL_HINT_COUNT) + '</span><span data-k="o">' + esc(MEAL_HINT_OK) + '</span></div>';
  }
  /** 안내 칸(올리기 줄 .xmh · 고치기 창 #xeMeal)을 지금 값으로 — 상태만 바꾸고 줄·창은 다시 그리지 않는다(커서가 튀지 않게). */
  function paintMealHint(el, it) { if (!el) return; var st = mealState(it); if (el.getAttribute('data-st') !== st) el.setAttribute('data-st', st); el.hidden = !st; }
  /** 관리 전체 내역의 금액 칸 딱지 — 13,000원 넘는 식비(비고는 옆 칸에 보인다). 참고라서 경고 색 없는 회색 딱지(2026-11-02 고침 1차) —
   *  비고가 안 된 줄은 그 줄의 옅은 바탕(xover)과 검증 X07 이 말한다. */
  function mealTag(it) {
    return mealOver(it) ? '<span class="st xmeal" title="13,000원이 넘는 식비예요. 비고에 함께한 분 이름이 있는지(혼자면 사유) 봐 주세요.">13,000원 초과</span>' : '';
  }

  /* ══════════════════ 서버 ══════════════════ */
  function rest(path, opt) {
    return C.apiRetry(path, opt).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
        if (!r.ok) {
          var msg = (j && (j.message || j.error || j.hint)) || ('HTTP ' + r.status);
          var e = new Error(String(msg)); e.status = r.status; throw e;
        }
        return j;
      });
    });
  }
  /** onEng(엔진, 때) — AI 를 부르는 op(scan · read)는 두 단계(C.ai.fetch: Claude 먼저 → 503 AI_FALLBACK 이면 Gemini + ticket, 2026-11-03).
   *  웹이 기다리는 시간이 지나도 끊고 Gemini — 올리기 scan 은 늘(20초), read 는 서버가 status abort_safe 목록에 넣어 줄 때만(늦은 판독이 더 새 판독을 덮지 않는 서버)
   *  (42초 · 원본 장 52초 — 2026-11-04, 까닭은 driving-app.js AI_CLAUDE_MS). aiOpt = { page } — 원본 장 판독(기다리는 시간이 더 길다).
   *  화면이 지금 읽는 엔진을 바꿔 보인다. 답 읽기·오류 글은 그대로. */
  function xai(body, onEng, aiOpt) {
    var ai = C.ai && body && (body.op === 'scan' || body.op === 'read');
    return (ai ? C.ai.fetch('expense-ai', body, onEng, aiOpt) : C.apiRetry('/functions/v1/expense-ai', { method: 'POST', body: JSON.stringify(body) }))
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j || j.error) { var e = new Error((j && j.error) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
          return j;
        });
      });
  }
  /** 서버 오류를 사람 말로. 잠금(EXPENSE_LOCKED)은 따로 말한다. */
  function why(e) {
    var m = String((e && e.message) || '');
    if (/EXPENSE_LOCKED/.test(m)) return C.lockSay ? C.lockSay(myX()) : '결재 중이거나 결재가 끝난 기간이라 고칠 수 없어요.';
    if (/413|too large/i.test(m)) return '파일이 너무 커요. 사진 크기를 줄여서 다시 올려 주세요.';
    if (/401|403|jwt|로그인/i.test(m)) return '로그인이 만료됐거나 권한이 없어요. 다시 로그인해 주세요.';
    if (/409|duplicate/i.test(m)) return '같은 경비가 이미 올라가 있어요. 목록을 다시 확인해 주세요.';
    console.error('개인경비:', m);
    return '잠시 후 다시 해 주세요.';
  }
  /** 「~하지 못했습니다」 알림 — 서버가 준 한국어 설명은 그대로 붙이고, HTTP 500·주소 같은 원문은 콘솔로만(2026-10-08 문구 점검). */
  function failMsg(head, e, tail) {
    var m = String((e && e.message) || '');
    if (m) console.warn(head, m);
    // 원인은 쌍점 대신 다음 문장으로(2026-10-24 검수 — 「저장하지 못했어요: …」는 문장 속 쌍점), 끝 마침표는 한 번만
    var mm = m.trim();
    return /[가-힣]/.test(mm) && !/https?:\/\/|HTTP \d/.test(mm) ? head + '. ' + mm + (/[.!?…]$/.test(mm) ? '' : '.') : head + '. ' + tail;
  }

  /* ══════════════════ 자료 ══════════════════ */
  var ITEMS = {};          // 'me|2026-10' · 'all|2026-10' → { rows } | { err } (받는 중이면 { wait })
  var XAPPR = null;        // 개인경비 결재 건 전부(RLS 가 거른 것). 행마다 _kind = 'expense'
  var XLOCK = {};          // 'user|cyc' → 서버 잠금(expense_cycle_locked)
  function me() { return C.myName(); }
  function isAdmin() { var S = C.state(); return !!(S.ME && S.ME.is_admin); }
  function itemKey(all, cyc) { return (all ? 'all' : 'me') + '|' + cyc; }
  function sortItems(rows) {
    return rows.sort(function (a, b) {
      return (CATS.indexOf(a.category) < 0 ? 9 : CATS.indexOf(a.category)) - (CATS.indexOf(b.category) < 0 ? 9 : CATS.indexOf(b.category)) ||
        Number(a.date_millis) - Number(b.date_millis) || (a.id || 0) - (b.id || 0);
    });
  }
  // 쪽 서명과 함께 받기(본체 C.fetchAllSig, 2026-11-02 nav-refresh 고침 1차 N3) — 조용히 새로 받기가 넣어 둔 것과 같은 글인지 본다(JSON 으로 견주지 않는다).
  //   memo — 넣어 둔 자료를 받을 때의 쪽 서명: 그대로면 { same: true }. 서명이 없는 본체(옛 driving-app.js)면 fetchAll 그대로(늘 넣는다)
  function sigAll(path, signal, memo) {
    if (C.fetchAllSig) return C.fetchAllSig(path, { signal: signal, memo: memo || null });
    return C.fetchAll(path).then(function (rows) { return { rows: rows }; });
  }
  function itemsUrl(cyc, all, u) {
    var r = xRangeKey(cyc);
    return '/rest/v1/expense_items?select=*&date_millis=gte.' + r.lo + '&date_millis=lt.' + r.hi +
      (all ? '' : '&username=eq.' + encodeURIComponent(u || me())) + '&order=date_millis.asc,id.asc';
  }
  var APPR_URL = '/rest/v1/expense_approvals?select=*&order=submitted_at.desc,id.desc';     // id 둘째 열쇠 — 나눠 받을 때 겹침·빠짐 없게(2026-10-20)
  function loadItems(cyc, all, force) {
    var k = itemKey(all, cyc);
    if (!force && ITEMS[k] && (ITEMS[k].rows || ITEMS[k].wait)) return ITEMS[k].wait || Promise.resolve(ITEMS[k].rows);
    var r = xRangeKey(cyc);
    // 개인경비에 없는 기간(운행일지 「12월분 2차」 '2026-12b' 를 보는 중)은 묻지 않는다 — 주소에 NaN 이 실려 서버가 400 으로 답했다(2026-12-23 웹 점검)
    if (!isFinite(r.lo)) { ITEMS[k] = { err: '개인경비에는 없는 기간이에요.' }; return Promise.resolve(null); }
    // pages — 받은 글의 쪽 서명(조용히 새로 받기가 견준다, N3). 줄을 고치면 늘 dropItems 로 새로 받으니 서명은 그 줄들과 같이 간다
    var p = sigAll(itemsUrl(cyc, all))
      .then(function (x) { ITEMS[k] = { rows: sortItems(x.rows || []), pages: x.pages }; return ITEMS[k].rows; })
      .catch(function (e) { ITEMS[k] = { err: (e && e.authGone) ? '로그인이 만료됐어요.' : (e && e.noPerm) ? '개인경비를 볼 권한이 없어요.' : '개인경비를 불러오지 못했어요.' }; return null; });
    ITEMS[k] = { wait: p };
    if (!all) {
      // 서버 잠금도 물어 둔다(결재 목록을 못 받았을 때의 대비). 실패하면 결재 목록만 본다.
      rest('/rest/v1/rpc/expense_cycle_locked', { method: 'POST', body: JSON.stringify({ p_username: me(), p_ms: r.lo }) })
        .then(function (v) { XLOCK[me() + '|' + cyc] = v === true; }, function () { });
    }
    return p;
  }
  // 늦게 출발한 받기가 이긴다 — 먼저 출발해 늦게 끝난 받기(결재함 새로 받기)가 결재 뒤 받은 새 목록을 덮지 않게(2026-11-02 검증 로봇 M3)
  //   loadAppr 는 출발할 때 표(LA_SEQ)를 올린다 · 조용히 새로 받기(loadQuiet)는 올리지 않고 출발 때의 표만 기억해 넣을 때 그대로면 올리고 넣는다
  //   (고침 1차 N1 — 예전엔 조용한 받기가 출발할 때 올려서, 결재·상신 뒤 다시 받은 새 목록이 버려지고 결재한 문서가 「내 차례」에 남았다).
  //   XAPPR_SIG — 지금 XAPPR 를 만든 받은 글의 쪽 서명(그 목록 객체와 함께 — 다른 길이 목록을 바꿨으면 무효)
  var LA_SEQ = 0, XAPPR_SIG = null;
  function loadAppr() {
    var seq = ++LA_SEQ;
    return sigAll(APPR_URL)
      .then(function (x) {
        if (seq !== LA_SEQ) return;
        XAPPR = (x.rows || []).map(function (a) { a._kind = 'expense'; return a; });
        XAPPR_SIG = { pages: x.pages, obj: XAPPR };
      }).catch(function () { if (!XAPPR) XAPPR = []; });
  }
  function dropItems(cyc) { delete ITEMS[itemKey(false, cyc)]; delete ITEMS[itemKey(true, cyc)]; }
  /** 조용히 다시 받기(2026-11-02 docs/nav-refresh/SPEC.md — 본체가 화면을 옮길 때·탭으로 돌아올 때 loadWith(true, { silent: true, signal, noAppr })).
   *  받는 동안 ITEMS·XAPPR 를 건드리지 않는다(화면이 뼈대로 바뀌지 않게) — 다 받으면 { busy, commit } 을 돌려주고, 넣을 때는 본체가 고른다(쓰는 중이면 끝난 뒤).
   *  결재 건은 출발 뒤 다른 받기가 출발하지도(LA_SEQ) 넣지도(XAPPR 객체) 않았을 때만 넣고 그때 표를 올린다 — 그 사이 따로 받기 시작했거나 넣었으면
   *  (결재·상신 뒤 다시 받기) 그것이 이긴다(N1). 그래서 「같은 글」(same)은 출발 때 목록과 같다는 뜻 그대로다.
   *  받은 글이 넣어 둔 것과 같으면(쪽 서명) 읽지도 넣지도 않는다(N3) · 받는 중인 칸은 받지 않는다(그것이 더 새것).
   *  opt.signal — 본체가 더 새 받기를 출발하면 멈춘다 · opt.noAppr — 같은 때 결재함 받기가 결재 건을 받는 중이라 빼고 받는다(N8).
   *  commit() 은 그 사이 다른 길(올리기·고치기·지우기·결재 뒤 다시 받기)로 그 칸을 다시 받았거나 받는 중이면 그 칸을 덮지 않는다 — 바뀐 것이 있으면 true. */
  function loadQuiet(S, opt) {
    opt = opt || {};
    var cyc = S.CYCKEY, u = me(), all = isAdmin() && ADMIN_X.indexOf(S.VIEW) >= 0, a0 = LA_SEQ, r = xRangeKey(cyc), sg = opt.signal;
    var km = itemKey(false, cyc), ka = itemKey(true, cyc), xm = ITEMS[km], xa = ITEMS[ka];
    var ap0 = XAPPR, am = XAPPR_SIG && XAPPR_SIG.obj === XAPPR ? XAPPR_SIG.pages : null;
    var no = !isFinite(r.lo);                                          // 개인경비에 없는 기간 — 줄·잠김을 묻지 않는다(loadItems 와 같다)
    var q = function (a, x0) { return no || (x0 && x0.wait) ? null : sigAll(itemsUrl(cyc, a, u), sg, x0 && x0.rows ? x0.pages : null); };
    return Promise.all([
      opt.noAppr ? null : sigAll(APPR_URL, sg, am),
      q(false, xm), all ? q(true, xa) : null,
      no ? null : rest('/rest/v1/rpc/expense_cycle_locked', { method: 'POST', body: JSON.stringify({ p_username: u, p_ms: r.lo }), signal: sg }).catch(function () { return null; })
    ]).then(function (o) {
      var put = function (k, x0, x) {
        if (!x || x.same || ITEMS[k] !== x0 || (x0 && x0.wait)) return false;   // 같은 글 · 그 사이 다시 받았거나 받는 중(그것이 더 새것)
        ITEMS[k] = { rows: sortItems(x.rows || []), pages: x.pages }; return true;
      };
      return {
        busy: function () { return false; },
        commit: function () {
          if (me() !== u || C.state().CYCKEY !== cyc) return false;
          var ch = false;
          if (o[0] && LA_SEQ === a0 && XAPPR === ap0) {                        // 출발 뒤 다른 받기가 출발하지도 넣지도 않았다 — 넣고 표를 올린다(M3 · N1)
            LA_SEQ++;
            if (!o[0].same) { XAPPR = (o[0].rows || []).map(function (a) { a._kind = 'expense'; return a; }); ch = true; }
            XAPPR_SIG = { pages: o[0].pages, obj: XAPPR };
          }
          if (put(km, xm, o[1])) ch = true;
          if (all && put(ka, xa, o[2])) ch = true;
          if (o[3] === true || o[3] === false) XLOCK[u + '|' + cyc] = o[3];
          return ch;
        }
      };
    });
  }
  /** 운행일지 적재(loadAll)와 같이 돈다 — 결재 건과 지금 기간의 내 경비. opt.silent = 조용히 다시 받기(loadQuiet — opt 를 그대로 넘긴다). */
  function loadWith(soft, opt) {
    var S = C.state();
    if (!S.ME) return null;
    if (opt && opt.silent) return loadQuiet(S, opt);
    if (!soft) ITEMS = {};
    var ps = [loadAppr(), loadItems(S.CYCKEY, false, !soft)];
    if (isAdmin() && ADMIN_X.indexOf(S.VIEW) >= 0) ps.push(loadItems(S.CYCKEY, true, !soft));
    return Promise.all(ps);
  }
  /** 화면이 쓸 줄들. 아직 없으면 받으러 가고 null(그동안 뼈대). */
  function itemsFor(all) {
    var S = C.state(), k = itemKey(all, S.CYCKEY), x = ITEMS[k];
    if (x && x.rows) return x.rows;
    if (x && x.err) return { err: x.err };
    // 이미 받으러 간 중이어도(화면 이동 훅·새로고침이 먼저 출발) 끝나면 다시 그린다 — 예전엔 !x 일 때만 다시 그려서
    // 관리 화면(개인경비 현황 등)이 뼈대(로딩)에 멈춰 있곤 했다(2026-10-08).
    var p = x ? x.wait : loadItems(S.CYCKEY, all);
    if (p && !(x && x.hooked)) {
      if (x) x.hooked = true; else if (ITEMS[k]) ITEMS[k].hooked = true;
      var want = S.CYCKEY;
      p.then(function () { var T = C.state(); if (XVIEWS.indexOf(T.VIEW) >= 0 && T.CYCKEY === want) (C.repaintKeep || C.render)(); });   // 적는 중이면 본체가 맡아 둔다(2026-12-01)
    }
    return null;
  }
  function xApprOf(u, cyc) {
    return (XAPPR || []).filter(function (a) { return a.username === u && a.cycle === cyc; })[0] || null;
  }
  function myX(cyc) { return xApprOf(me(), cyc || C.state().CYCKEY); }
  function lockedFor(u, cyc) {
    var a = xApprOf(u, cyc);
    if (a && (a.status === 'submitted' || a.status === 'approved')) return true;
    return u === me() && XLOCK[u + '|' + cyc] === true && !(a && (a.status === 'rejected' || a.status === 'withdrawn'));
  }
  function apprById(id) { return (XAPPR || []).filter(function (a) { return String(a.id) === String(id); })[0] || null; }
  /** 「이번 기간 내역 없음」 효력(2026-11-02 docs/none-mark/SPEC.md §5) — 내 그 기간: 표시 + 결재 중·완료 아님 + 그 기간 내 경비 0건.
   *  ★ 이 모듈은 보고 있는 기간의 줄만 받는다 — 줄(또는 결재 목록)을 아직 받지 않은 기간은 null = 모름(효력 없음으로 친다 — 0건으로 치면 가짜 「내역 없음」이 뜬다).
   *    포털 hint 는 null 이면 같은 기간에 알던 값을 그대로 둔다(검토 L6). 화면은 === true 로만 본다. */
  function noneOn(k) {
    var x = ITEMS[itemKey(false, k)];
    if (!C.noneEffective || XAPPR === null || !x || !x.rows) return null;
    var a = myX(k);
    return C.noneEffective('expense', me(), k, x.rows.length, a ? a.status : '');
  }

  /* ══════════════════ 공통 조각 ══════════════════ */
  /** 구분별 합 · meal = 13,000원 넘는 식비 줄 수(비고가 됐어도 센다 — 결재 요약 meal_over 와 같은 뜻) · need = 그중 비고 안내가 필요한 줄 수(X07 과 같은 줄). */
  function sums(rows) {
    var by = {}; CATS.forEach(function (c) { by[c] = { n: 0, sum: 0 }; });
    var all = 0, meal = 0, need = 0;
    rows.forEach(function (it) {
      var c = by[it.category] ? it.category : '기타비용';
      by[c].n++; by[c].sum += Number(it.amount) || 0; all += Number(it.amount) || 0;
      if (mealOver(it)) meal++;
      if (mealNeedsNote(it)) need++;
    });
    return { by: by, all: all, n: rows.length, meal: meal, need: need };
  }
  function photoLink(it, label) {
    if (!it.photo_path) return '<span class="dim" style="font-size:12px">사진 없음</span>';
    // 원본 장을 이 줄 사진으로 쓴 줄(photo_path = scan_path — 영수증 자리를 못 받아 오리지 않음, 2026-10-21)은 「원본」 하나만
    if (it.scan_path && it.photo_path === it.scan_path) {
      return '<a class="btn sm" target="_blank" rel="noopener" title="영수증 위치를 찾지 못해 원본 장 전체를 이 줄의 사진으로 써요." href="' + esc(C.photoUrl(it.scan_path)) + '">원본</a>';
    }
    return '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(C.photoUrl(it.photo_path)) + '">' + (label || '사진') + '</a>' +
      (it.scan_path ? ' <a class="btn sm" target="_blank" rel="noopener" title="스캔한 A4 원본" href="' + esc(C.photoUrl(it.scan_path)) + '">원본</a>' : '');
  }
  function stChip(a) {
    if (!a) return '<span class="dim">상신 전</span>';
    var m = { approved: ['결재 완료', 'ok'], submitted: ['결재 중', 'warn'], rejected: ['반려', 'bad'], withdrawn: ['회수', 'dim'] }[a.status] || [a.status, ''];
    return '<span class="st ' + m[1] + '">' + esc(m[0]) + '</span>';
  }
  function fact(k, v, sub, alert) {
    return '<div class="fact"><div class="k">' + esc(k) + '</div><div class="v' + (alert ? ' alert' : '') + '">' + v + '</div>' +
      '<div class="sub">' + esc(sub || '') + '</div></div>';
  }
  function head(title, extra) {
    var S = C.state();
    return C.head(title, esc(cycName(S.CYCKEY)) + ' · <b>' + esc(xSpanKey(S.CYCKEY)) + '</b>' + (extra ? ' · ' + extra : ''));
  }
  function notReady(title, x) {
    if (x && x.err) {
      return C.head(title) + '<section class="sect"><div class="panel" style="padding:34px 24px;text-align:center">' +
        '<div style="font-weight:700;margin-bottom:6px">' + esc(x.err) + '</div><div class="dim" style="margin-bottom:16px">' +
        (C.retryHint ? C.retryHint(x.err) : '잠시 후 다시 해 주세요.') + '</div>' +
        '<button class="btn pri" data-xreload>다시 불러오기</button></div></section>';
    }
    return C.head(title) + C.skeleton();
  }

  /** 기간 띠(운행일지의 cycleBand 자리) — 지난 기간을 볼 때, 또는 20일이라 기간이 이미 넘어갔을 때.
   *  그 기간의 날짜는 엔진 범위로 적는다(2026-12-21 — 연말 설정이면 「20일 ~ 다음 달 19일」이 아니다. 예: 12월분이 11월 20일 ~ 12월 31일). */
  function band() {
    var S = C.state(), cur = xCurrent();
    if (C.cmpCycle(S.CYC, cur) >= 0) return '';
    return '<div class="cycband"><span>' + ic('cal', 15) + '지난 기간인 <b>' + esc(cycName(S.CYCKEY)) +
      // 「이 기간은」 · 날짜는 한 덩이(360 에서 「이」만 윗줄 끝에 남았다)
      '</b> 내역을 보고 있어요. 이 기간은 <b style="white-space:nowrap">' + esc(xDays(S.CYCKEY)) + '</b>이에요.</span>' +
      '<button class="btn sm" data-cyc="' + cur.y + '-' + cur.m + (cur.x || '') + '">이번 기간(' + esc(CR.short(cur)) + ' ' + esc(xSpan(cur)) + ')으로 →</button></div>';
  }
  function tag(key) {
    // 「내역 없음」 효력이면 그 딱지(2026-11-02 — 결재 상태 딱지와 같은 꼴, 색 없음). 줄을 받지 않은 기간은 모름 = 딱지 없음
    if (noneOn(key) === true) return '<span class="st dim">내역 없음</span>';
    var a = myX(key);
    if (!a) return '';
    var m = { approved: ['결재 완료', 'ok'], submitted: ['결재 중', 'warn'], rejected: ['반려', 'bad'], withdrawn: ['회수', 'dim'] }[a.status];
    return m ? '<span class="st ' + m[1] + '">' + m[0] + '</span>' : '';
  }

  /** 결재 띠 — 상태 · 진행 막대 · 회수. 이번 달 경비·검증 화면 위에(상신한 본인 화면).
   *  ★ 2026-10-15 화면 정리: 본인 화면에서는 결재자용 요약 표(brief — 청구 금액·전월 대비·검증 딱지·불일치 목록)를 빼고
   *  검증 딱지 · PDF·엑셀 단추만 둔다(같은 불일치가 띠·표·검증 칸에 다섯 번 나오던 것). 결재함 카드는 그대로 요약 표를 보인다. */
  function apprStrip(a) {
    var st = C.apprStatusText(a);
    // 「이번 기간 내역 없음」 효력이면 회수·반려 건이어도 「다시 상신하세요」·「수정 후 다시 상신 →」을 두지 않는다 — 빈 상신은 서버가 막아
    //   따라갈 수도 없는 일이었다(2026-11-02 검토 M1). 상태 딱지·진행 줄·의견은 그대로(정정 중 글의 「고친 뒤 다시 상신하세요.」 꼬리만 뗀다).
    var nn = noneOn(C.state().CYCKEY) === true;
    if (nn && C.noResubmit) st = { t: C.noResubmit(st.t), cls: st.cls };
    var canWithdraw = a && a.status === 'submitted' && !(a.steps || []).some(function (x) { return x.result; });
    // 내 문서가 내 차례(사업부장 본인 칸 등)면 맨 앞에 「결재함에서 승인」(C.ownTurnBtn — 2026-12-01 대표이사 전자 결재, 앞 판 본체면 없음) — 그다음 회수.
    //   두 단추는 한 덩이(.aturn — 폰에서 줄이 바뀌어도 같은 줄). 단추가 없으면 예전 그대로
    var own = C.ownTurnBtn ? C.ownTurnBtn(a) : '', wd = canWithdraw ? '<button class="btn sm" data-appr="withdraw" data-kind="expense" data-id="' + a.id + '">회수</button>' : '';
    var btn = own ? '<span class="aturn">' + own + wd + '</span>' : wd;
    if (a && (a.status === 'submitted' || a.status === 'approved')) wantSums([a.id]);
    return '<section class="sect" style="margin:0 0 16px"><div class="astrip">' +
      '<div class="ahd"><span class="akind x">개인경비</span><span class="st ' + st.cls + '">' + (C.apprStatusHtml ? C.apprStatusHtml(a, st.t) : esc(st.t)) + '</span><span style="flex:1"></span>' + btn + '</div>' +
      // 의견(2026-10-21) — 진행 줄 바로 아래 차례대로(담당 상신 의견 → 결재자 승인 의견). 펼친 문서 자리에는 다시 넣지 않는다(ops:false)
      (a ? C.apprTrack(a) + (C.opinions ? C.opinions(a) : '') : '<div class="anote" style="margin-top:0">' + (C.apprHintFor ? C.apprHintFor('expense') : C.apprHint) + ' 지난번 결재선도 불러올 수 있어요.</div>') +
      (a && (a.status === 'submitted' || a.status === 'approved') ? extra(a, true) + (C.apvSlot ? C.apvSlot('expense', a, { ops: false }) : '') : '') +
      (a && a.status === 'submitted' ? '<div class="anote">결재 중에는 이 기간의 경비를 고칠 수 없어요. ' +
        // 바로 앞 칸이 내 칸이면 스스로 승인 취소·반려(C.recallHint — 2026-12-01)
        (canWithdraw ? '고치려면 회수한 뒤 다시 상신하세요.' : ((C.recallHint && C.recallHint(a)) || '이미 승인한 결재자가 있어 회수할 수 없어요. 고치려면 지금 차례인 결재자에게 반려를 요청하세요.')) + '</div>' : '') +
      // 반려·회수 뒤 — 어디서 다시 상신하는지(운행일지 띠와 같게, 2026-10-16 3차). 검증·상신 화면이 아니면 그리 가는 길도.
      (a && (a.status === 'rejected' || a.status === 'withdrawn') && !nn ? '<div class="anote afix">고친 뒤 ‘검증·상신’에서 다시 상신하세요.' +
        (C.state().VIEW !== 'x_verify' ? ' <button class="btn pri sm" data-v="x_verify">수정 후 다시 상신 →</button>' : '') + '</div>' : '') +
      '</div></section>';
  }

  /* ══════════════════ 이번 달 경비 ══════════════════ */
  var XDAY = '';            // 달력에서 고른 날('YYYY-MM-DD'), '' = 기간 전체
  /** 화면 제목 — 지금 기간이면 「이번 달 경비」, 지난(또는 다음) 기간을 볼 때는 「경비 내역」(기간은 제목 아래 줄에, 2026-10-15). */
  //   2026-10-24 4단계 이름표 통일 — 지금 기간도 「경비 내역」(메뉴 이름과 같게). 기간은 제목 아래 줄이 말한다.
  function monthTitle() { return '경비 내역'; }
  function viewMonth() {
    var S = C.state(), title = monthTitle();
    if (!S.LOADED) return C.head(title) + C.skeleton();
    if (C.isMulti()) return C.singleOnly(title, '개인경비');
    var rows = itemsFor(false);
    if (!rows || rows.err) return notReady(title, rows);
    var cyc = S.CYCKEY, r = xRangeKey(cyc), a = myX(cyc), locked = lockedFor(me(), cyc);
    var T = sums(rows);
    // ── 2026-10-20 D2 시안 P_Expense ──
    //   머리 오른쪽 「검증·상신으로 →」(빨간 단추 하나) · 맨 위 합계·구분별 칸 · 날짜 띠(예전 큰 달력) · 내역 표(「AI 확인」 칸) + 오른쪽 「영수증 올리기」 카드.
    //   동작은 그대로 — 올리기(data-xup)·날 고르기(data-xday)·고치기·여러 줄 지우기·검증·상신 길은 예전 것을 쓴다.
    // ★ 2026-10-15: 달력에서 날을 고르면 올리기 단추가 「MM.DD 영수증 올리기」로 바뀌고 그 날짜를 미리 채운다.
    var upLabel = XDAY ? XDAY.slice(5).replace('-', '.') + ' 영수증 올리기' : '영수증 올리기';
    var h = '<div class="xtop">' + head(title, '영수증 한 장이 한 줄이에요') +
      (!locked && rows.length ? '<div class="xtopact"><button class="btn pri" data-v="x_verify">검증·상신으로 ' + ic('chev', 13) + '</button></div>' : '') + '</div>';
    h += apprStrip(a);
    var tile = function (k, v, sub, big) {
      return '<div class="xst' + (big ? ' big' : '') + '"><span class="k">' + esc(k) + '</span><b>' + n0(v) + '<small>원</small></b><span class="sub">' + esc(sub) + '</span></div>';
    };
    h += '<section class="sect xsumw" aria-label="이번 기간 경비 합계"><div class="panel d2pad"><div class="xsum">' +
      tile('합계', T.all, '영수증 ' + n0(T.n) + '장', true) + CATS.map(function (c) { return tile(c, T.by[c].sum, n0(T.by[c].n) + '건'); }).join('') +
      // 식비 13,000원(2026-11-02 docs/meal-note/SPEC.md) — 넘는 줄 수(비고가 됐어도 센다)와 그중 비고에 아직 이름·사유가 없는 줄 수(표 줄 딱지와 같은 줄).
      //   잠긴 기간(결재 중·완료 — 고칠 수 없다)에는 「아직 이름이 없어요」 꼬리를 빼고 수만(2026-11-02 검토 M1) · 「(혼자면 사유)」는 한 덩이
      '</div><div class="xsumnote">식비가 13,000원을 넘으면 비고에 함께한 분 이름을 모두<span style="white-space:nowrap">(혼자면 사유)</span> 적어요. ' +
      '이번 기간 13,000원 넘는 식비는 <b>' + n0(T.meal) + '건</b>' +
      (T.need && !locked ? '이고, 그중 <b>' + n0(T.need) + '건</b>은 비고에 아직 이름이 없어요.' : '이에요.') + '</div></div></section>';
    // 결재 중 안내는 위 결재 띠에 이미 있다(회수 방법까지) — 여기서는 결재가 끝난 기간만 말한다(2026-10-15, 같은 안내 두 번)
    if (locked && a && a.status === 'approved') h += '<div class="hpnote">' + ic('check', 16) + '<span><b>결재가 끝난 기간이라 경비를 추가하거나 고칠 수 없어요.</b> ' +
      '고칠 게 있으면 관리자에게 정정을 요청하세요.</span></div>';

    h += C.sect('날짜', XDAY ? esc(XDAY.slice(5).replace('-', '.')) + ' 고름' : '',
      XDAY ? '<button class="btn sm" data-xday="">기간 전체 보기</button>' : '<span class="xstriphint">날을 누르면 그날 것만 · 점은 영수증 있는 날</span>', stripHtml(rows, r));

    var shown = XDAY ? rows.filter(function (it) { return C.ymd(it.date_millis) === XDAY; }) : rows;
    var AI = rows.length ? aiCol(rows, a) : null;
    // 「이번 기간 내역 없음」(2026-11-02 docs/none-mark/SPEC.md §5) — 빈 기간 자리에 보조 단추, 효력이 있으면 표시 블록 + 「되살리기」(운행일지 월 마감과 같은 글)
    var NM = C.noneUi ? C.noneUi('expense', cyc, rows.length, a ? a.status : '') : { on: false, can: false };
    var listSec = C.sect('내역', shown.length === rows.length ? n0(rows.length) + '건' : n0(shown.length) + ' / ' + n0(rows.length) + '건', '',
      rows.length ? listHtml(shown, { mine: true, locked: locked, ai: AI })
        : '<div class="panel"><div class="blank"' + (NM.on ? ' data-nonemark' : '') + '><div class="ico">' + ic('receipt', 21) + '</div>' + (NM.on
          ? '<div class="t">' + C.noneTitle(cyc) + '</div><div class="d">' + esc(C.noneSaid) + '</div>' + C.noneBtn('expense', cyc, true)
          : '<div class="t">이 기간에 올린 경비가 없어요.</div>' +
            // 「금액·사용처를」은 한 덩이 — 360 에서 줄 끝이 「금액·」로 끝났다(2026-11-02 화면 검토)
            (locked ? '' : '<div class="d">영수증 사진이나 스캔 PDF를 올리면 AI가 <span style="white-space:nowrap">금액·사용처를</span> 읽고 구분·사용내역을 추천해요.<br>앱에서 올린 경비도 여기에 모여요.' +
              // 따옴표 낱말 + 토씨는 한 덩이로(크롬이 「없음’ / 을」로 가를 수 있다 — drv-card 「‘추천 구분 채우기’로」와 같은 방법).
              //   두 문장 사이는 줄을 바꾸고(이 칸의 다른 문장처럼 <br>), 짝말(눌러 주세요 · 마감 안내)은 &nbsp; 로 붙인다(2026-11-02 화면 검토 L5)
              (NM.can ? '<br>올릴 경비가 없으면 <span style="white-space:nowrap">‘이번 기간 내역 없음’을</span> 눌러&nbsp;주세요.<br>마감&nbsp;안내가 멈춰요.' : '') + '</div>') +
            (NM.can ? C.noneBtn('expense', cyc, false) : '')) +
          '</div></div>');
    h += '<div class="xgrid">' + upCard(rows, locked, upLabel, AI) + '<div class="xlistw">' + listSec + '</div></div>';
    h += '<div class="anote">구분은 <b>소모품비, 식비, 기타비용</b>이에요. 식비가 <b>13,000원</b>을 넘으면 비고에 함께한 분 이름을 모두<span style="white-space:nowrap">(혼자면 사유)</span> 적어&nbsp;주세요. ' +
      // 가운뎃점으로 이은 낱말은 한 덩이로(줄 끝에 「·」가 남지 않게)
      '표시만 하고 상신은 막지 않아요. 사용내역에 <span style="white-space:nowrap">회식·접대·협의·회의가</span> 들어간 식비는 안내하지 않아요. 사진 없는 줄은 만들 수 없어요.</div>';
    return h;
  }
  /** 오른쪽 「영수증 올리기」 카드(2026-10-20 D2) — 끌어 놓기 자리 + 올리기 단추(예전 요약 칸의 단추 그대로 data-xup) + AI 확인 요약.
   *  내역이 없으면 올리기 단추가 그 화면의 빨간 단추다(있으면 머리 「검증·상신으로」가 빨강). 잠긴 기간은 AI 확인만. */
  function upCard(rows, locked, upLabel, AI) {
    var chips = '';
    if (AI) {
      var cnt = { ok: 0, diff: 0, wait: 0 };
      Object.keys(AI.by).forEach(function (id) { var c = AI.by[id]; if (c[0] === 'ok') cnt.ok++; else if (c[0] === 'neu' && c[1] !== '상호 다름') cnt.wait++; else cnt.diff++; });
      chips = (cnt.ok ? '<span class="d2chip ok">맞음 ' + n0(cnt.ok) + '</span>' : '') + (cnt.diff ? '<span class="d2chip warn">다름 ' + n0(cnt.diff) + '</span>' : '') +
        (cnt.wait ? '<span class="d2chip neu">확인 전 ' + n0(cnt.wait) + '</span>' : '');
    }
    var ai = rows.length ? '<div class="xaisum">' + (locked ? '' : '<b class="xait">AI 확인 ' + C.gemTag('AI') + '</b>') +
      (chips ? '<div class="xaichips">' + chips + '</div>' : '<div class="xaichips"><span class="d2chip neu">불러오는 중</span></div>') +
      '<span class="xaid">' + (locked ? '상신할 때의 검증 결과예요. AI가 읽은 값과 입력한 값이 다른 줄은 표에 표시돼요.'
        : 'AI가 읽은 값과 입력한 값이 다르면 표시만 해요. 맞게 고친 뒤 ‘검증·상신’에서 다시 검증하면 표시가 바뀌어요.') + '</span></div>' : '';
    return '<section class="sect xupw" aria-labelledby="xuph"><div class="panel d2pad xupcard"><div class="d2hd"><div class="d2t"><h2 id="xuph">' +
      (locked ? 'AI 확인</h2>' + C.gemTag('AI') : '영수증 올리기</h2>') + '</div></div>' +
      (locked ? '' : '<div class="xdropc" id="xDropCard">' +
        '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>' +
        '<b class="xdrag">사진을 끌어 놓거나 고르세요</b><b class="xtap">영수증 사진을 고르세요</b><span>' + C.gemTag('AI') + '가 날짜, 금액, 사용처를 읽어 채워요.</span>' +
        '<button class="btn' + (rows.length ? '' : ' pri') + '" data-xup="' + esc(XDAY) + '">' + ic('receipt', 14) + esc(upLabel) + '</button></div>') +
      (locked && !rows.length ? '<div class="d2empty">이 기간에 올린 경비가 없어요.</div>' : ai) + '</div></section>';
  }

  /** 날짜 띠(2026-10-20 D2 시안 P_Expense — 예전 큰 달력) — 기간(20일~19일) 날마다 한 칸: 요일 · 날짜 · 영수증 있는 날 점.
   *  누르면 그날 것만(예전 달력과 같은 거르기 data-xday, 다시 누르면 기간 전체). 그날 건수·금액·식비 13,000원 초과는 칸 이름(화면 읽기·마우스)에.
   *  .xcal 이름은 그대로 둔다(그날 고르기·초점 되돌리기가 .xcal [data-xday] 로 찾는다).
   *  2026-12-23: ① 31칸이 넘는 기간(올해 12월분 42칸)은 PC 에서 두 줄(.two — 한 줄 칸 수는 일곱의 배수라 요일이 위아래로 맞는다), 폰 · 태블릿은 한 줄을 옆으로 민다
   *  ② 띠 자리 — 다시 그려도 밀어 둔 자리 그대로(data-keep), 처음 그릴 때는 고른 날(없으면 오늘)이 가운데(data-mid — 본체 keepRestore). 예전엔 누를 때마다 맨 앞으로 튀었다
   *  ③ 달이 바뀌는 칸 — PC 는 「11월」 / 「20」 두 줄(.xdpc), 폰 · 태블릿은 예전처럼 요일 / 「11/20」(.xdph). */
  function stripHtml(rows, r) {
    var by = {};
    rows.forEach(function (it) { var d = C.ymd(it.date_millis); by[d] = by[d] || { n: 0, sum: 0, meal: 0 }; by[d].n++; by[d].sum += Number(it.amount) || 0; if (mealOver(it)) by[d].meal++; });
    var today = C.ymd(Date.now()), W = ['일', '월', '화', '수', '목', '금', '토'], cells = '', n = 0;
    for (var ms = r.lo; ms < r.hi; ms += 86400e3) {
      var d = C.kd(ms), k = C.ymd(ms), x = by[k], dow = d.getUTCDay(), first = d.getUTCDate() === 1 || ms === r.lo, mon = d.getUTCMonth() + 1;
      var wd = first ? '<span class="xdpc">' + mon + '월</span><span class="xdph">' + W[dow] + '</span>' : W[dow];
      var lab = (first ? '<span class="xdph">' + mon + '/</span>' : '') + d.getUTCDate();
      var say = mon + '월 ' + d.getUTCDate() + '일 ' + W[dow] + '요일, ' +
        (x ? '영수증 ' + n0(x.n) + '장 ' + n0(x.sum) + '원' + (x.meal ? ' · 식비 13,000원 초과 ' + n0(x.meal) + '건' : '') : '영수증 없음');
      cells += '<button type="button" class="xday' + (x ? ' has' : '') + (k === XDAY ? ' on' : '') + (k === today ? ' today' : '') + (dow === 0 ? ' sun' : dow === 6 ? ' sat' : '') +
        '" data-xday="' + k + '" aria-pressed="' + (k === XDAY) + '" aria-label="' + esc(say) + '" title="' + esc(say) + '">' +
        '<span class="xwd">' + wd + '</span><b class="xdn">' + lab + '</b><i class="xdot" aria-hidden="true"></i></button>';
      n++;
    }
    var fold = n > 31 ? Math.ceil(n / 14) * 7 : 0;
    return '<div class="panel d2pad xstripp"><div class="xstrip" data-keep="xstrip" data-mid><div class="xcal xdays' + (fold ? ' two' : '') + '" role="group" aria-label="날짜 — 누르면 그날 것만" style="--xn:' + n +
      (fold ? ';--xc:' + fold : '') + '">' + cells + '</div></div></div>';
  }

  /** 「AI 확인」 칸(2026-10-20 D2 시안 P_Expense) — 지금 있는 AI 결과 그대로(새로 읽거나 계산하지 않는다).
   *  결재 중·완료 기간은 상신 때 굳힌 검증(고정본), 아니면 마지막 검증(expense_verifications). 줄마다 그 검증 항목이 가리킨 것으로:
   *  사진 없음(X01) · 금액 다름(X02 — 「12,000원으로 읽음」) · 못 읽음·영수증 아님(X05) · 날짜 다름(X04 — 「10.02로 읽음」) · 아직 안 읽음(X00) ·
   *  상호 다름(X03, 참고) · 그 밖 = 맞음. 검증한 뒤 올리거나 고친 줄은 「다시 검증」, 검증한 적이 없으면 「검증 전」.
   *  2026-10-21 한 장에 여러 영수증을 올린 줄(원본 scan_path): 원본에 없음(X10 — 원본 장에서 그 날짜·금액 영수증을 찾지 못함) ·
   *  비교 못 함(X11 — 원본 장 파일이 없음, 2026-10-21 「대조 생략」에서 쉬운 말로). 서버 _shared/expense-verify.ts 원본 장 짝짓기.
   *  { by: { 줄id: [딱지 종류, 글, 풀이] } } — 결과를 받는 중이면 null(받으면 다시 그린다). */
  function aiCol(rows, a) {
    var u = me(), cyc = C.state().CYCKEY, v = null, at = 0;
    if (a && (a.status === 'submitted' || a.status === 'approved')) {
      var f = FZSUM[fzKey(a)];
      if (f === undefined) { wantSums([a.id]); return null; }
      v = f && f.verify ? (f.verify.items || (f.verify.result && f.verify.result.items) || []) : null;
      at = Infinity;                        // 굳힌 문서 — 결재 중·완료라 그 뒤로 줄을 고칠 수 없다
    } else {
      var k = vkey(u, cyc);
      if (VROWS[k] === undefined) { fetchLatest(u, cyc).then(function () { var S = C.state(); if (S.VIEW === 'x_month' && S.CYCKEY === cyc) (C.repaintKeep || C.render)(); }); return null; }
      var row = VROWS[k];
      v = row ? ((row.result && row.result.items) || []) : null;
      at = row ? (Date.parse(row.created_at || '') || 0) : 0;
    }
    var hit = {}, PRI = ['X01', 'X02', 'X10', 'X05', 'X04', 'X00', 'X11', 'X03'];
    (v || []).forEach(function (it) {
      var code = String(it.code || '').slice(0, 3);
      if (PRI.indexOf(code) < 0) return;
      ((it.ref && it.ref.items) || (it.refs && it.refs.items) || []).forEach(function (id) { (hit[String(id)] = hit[String(id)] || []).push({ code: code, it: it }); });
    });
    var out = { by: {} };
    rows.forEach(function (it) {
      var hs = (hit[String(it.id)] || []).sort(function (x, y) { return PRI.indexOf(x.code) - PRI.indexOf(y.code); });
      var changed = at !== Infinity && (Date.parse(it.updated_at || it.created_at || '') || 0) > at;
      var c, m;
      if (!v) c = ['neu', '검증 전', '검증하면 AI가 영수증 사진을 읽어 입력한 값과 비교해요.'];
      else if (changed) c = ['neu', '다시 검증', '검증한 뒤에 올리거나 고친 줄이에요. ‘검증·상신’에서 다시 검증해 주세요.'];
      else if (hs.length) {
        var x = hs[0], d = String(x.it.detail || '');
        if (x.code === 'X01') c = ['bad', '사진 없음', d];
        // 서버 문구 「입력 N원, 사진의 금액 M원」(2026-10-21 다듬기) · 그 전에 굳힌 「사진에서 읽은 금액 M원」도 같은 답
        else if (x.code === 'X02') c = ['bad', (m = /사진(?:에서 읽은 금액|의 금액)?\s*([\d,]+)원/.exec(d)) ? m[1] + '원으로 읽음' : '금액 다름', d];
        else if (x.code === 'X05') c = ['warn', /영수증으로 보이지/.test(String(x.it.title || '')) ? '영수증 아님' : '못 읽음', d];
        else if (x.code === 'X04') c = ['warn', (m = /사진의 날짜는\s*\d{4}-(\d{2})-(\d{2})/.exec(d)) ? m[1] + '.' + m[2] + '로 읽음' : '날짜 다름', d];
        else if (x.code === 'X00') c = ['neu', '아직 안 읽음', d];
        else if (x.code === 'X10') c = [x.it.level === 'bad' ? 'bad' : 'warn', '원본에 없음', d];
        else if (x.code === 'X11') c = ['neu', '비교 못 함', d];
        else c = ['neu', '상호 다름', d];
      } else if (!it.photo_path) c = ['bad', '사진 없음', '영수증 사진이 없는 줄이에요.'];
      else c = ['ok', '맞음', 'AI가 읽은 금액·날짜가 입력한 값과 같아요.'];
      out.by[String(it.id)] = c;
    });
    return out;
  }

  /** 구분별 표 — 구분 머리줄 하나에 건수·소계(예전 「〈소모품비〉 1건」 머리줄 + 「소모품비 소계」 줄이 겹쳤다 — 2026-10-20 D2), 끝에 합계.
   *  칸: 날짜 · 사용처 · 사용내역(비고는 그 아래 작게) · 금액(원) · AI 확인 · 사진·고치기·지우기(예전 단추 그대로).
   *  opt.mine = 내 것(고치기·고르기), opt.who = 이름 칸, opt.locked, opt.ai = aiCol 결과(없으면 「불러오는 중」) */
  function listHtml(rows, opt) {
    opt = opt || {};
    var cols = 6 + (opt.who ? 1 : 0), lead = opt.who ? 4 : 3;
    // 여러 줄 골라 지우기(2026-10-19) — 내 내역 표에만. 잠긴 기간·다른 분 줄은 고르기 칸을 막고 까닭을 단다.
    var sel = !!opt.mine && rows.length > 0 && !!C.mselBox;
    var aiCell = function (it) {
      var c = opt.ai && opt.ai.by[String(it.id)];
      if (!c) return '<span class="d2chip neu">불러오는 중</span>';
      return '<span class="d2chip ' + c[0] + '" title="' + esc(c[2] || '') + '">' + (c[0] === 'ok' ? ic('check', 12) : c[0] === 'neu' ? '' : ic('alert', 12)) + esc(c[1]) + '</span>';
    };
    var h = (sel ? C.mselAllLine('x', 'xtab') : '') + '<div class="panel"><div class="scroll" data-rows><table class="xtab xmon"><thead><tr>' +
      '<th' + (sel ? ' class="mselth">' + C.mselAll('x') : '>') + '날짜</th>' + (opt.who ? '<th>소속 · 이름</th>' : '') +
      '<th>사용처</th><th>사용내역</th><th class="n">금액(원)</th><th>AI 확인</th><th class="n"><span class="sr">사진 · 수정</span></th></tr></thead><tbody>';
    var total = 0;
    CATS.forEach(function (cat) {
      var list = rows.filter(function (it) { return (CATS.indexOf(it.category) < 0 ? '기타비용' : it.category) === cat; });
      if (!list.length) return;
      var sum = list.reduce(function (s, it) { return s + (Number(it.amount) || 0); }, 0);
      total += sum;
      h += '<tr class="ogrp xsec xgrp"><td colspan="' + lead + '"><div><b>' + esc(cat) + '</b><span class="xgn">' + n0(list.length) + '건</span></div></td>' +
        '<td class="n total" data-l="소계">' + n0(sum) + '</td><td colspan="2"></td></tr>';
      list.forEach(function (it) {
        var can = opt.mine && !opt.locked && it.username === me();
        var selBox = sel ? C.mselBox('x', { id: String(it.id), amt: it.amount,
          line: C.md(it.date_millis) + ' ' + (it.category || '기타비용') + ' ' + n0(it.amount) + '원' + (it.merchant ? ' ' + it.merchant : ''),
          why: can ? '' : it.username !== me() ? '다른 분의 경비는 지울 수 없어요' : '결재 중이거나 결재가 끝난 기간이라 지울 수 없어요' }) : '';
        // 식비 13,000원 비고 안내(2026-11-02) — 이름·사유를 적은 줄은 딱지·옅은 바탕 없음.
        //   잠긴 기간(결재 중·완료)은 고칠 수 없으니 안내·바탕도 없다(검토 M1 — 법인카드 표와 같게)
        var dd = C.kd(it.date_millis), mh = opt.locked ? '' : mealHint(it);
        h += '<tr' + (mh ? ' class="xover"' : '') + '><td>' + selBox + '<span class="lead">' + C.md(it.date_millis) + '</span><span class="xdw">(' + ['일', '월', '화', '수', '목', '금', '토'][dd.getUTCDay()] + ')</span></td>' +
          (opt.who ? C.orgCell(it.username) : '') +
          '<td class="el" title="' + esc(it.merchant || '') + '">' + esc(it.merchant || '—') + '</td>' +
          '<td class="el xuse" title="' + esc([it.usage || '', it.note ? '비고: ' + it.note : ''].filter(Boolean).join(' · ')) + '">' +
            (it.usage ? esc(it.usage) : '<span class="st warn">비어 있음</span>') + (it.note ? '<span class="xnote">비고: ' + esc(it.note) + '</span>' : '') +
            // 식비 13,000원 비고 안내는 사용내역·비고 아래 — 금액 칸에 두면 좁은 칸을 넘어 옆 「AI 확인」을 덮었다(2026-10-20)
            (mh ? '<span class="xmeal2">' + hintHtml(mh) + '</span>' : '') + '</td>' +
          // 좁은 PC 표(901~1279 — 사용내역 칸 글 자리가 44~140px 라 위 안내가 아홉 줄로 꺾이고 낱말이 갈렸다, 2026-11-03 화면 다듬기 P1)에서는 위 긴 안내 대신
          //   금액 아래 짧은 주황 점선 딱지 「이름·사유」(법인카드 PC 표 비고 칸과 같은 모양·말) — 전체 안내는 딱지 title. 어느 폭에 무엇을 보일지는 CSS(.xmeal3)
          '<td class="n total"><span class="xamt">' + n0(it.amount) + '</span>' + (mh ? '<span class="xmeal3" title="' + esc(mh) + '">' + MEAL_TAG + '</span>' : '') + '</td>' +
          '<td class="xai" data-l="AI 확인">' + aiCell(it) + '</td>' +
          // 줄 단추는 예전 그대로 사진(원본) · 고치기 · 지우기(2026-10-20 D2 — 시안은 사진만이지만 있던 단추는 없애지 않는다)
          '<td class="n xact">' + photoLink(it) + (can ? ' <button class="btn sm" data-xedit="' + it.id + '">수정</button> <button class="btn sm" data-xdel="' + it.id + '">삭제</button>' : '') + '</td></tr>';
      });
    });
    h += '</tbody><tfoot><tr><td colspan="' + lead + '">합계 <span class="xgn">' + n0(rows.length) + '건</span></td><td class="n total">' + n0(total) + '</td><td colspan="2"></td></tr></tfoot></table></div></div>' + (sel ? C.mselBar('x') : '');
    return h;
  }

  /* ══════════════════ 영수증 올리기 ══════════════════
     운행일지 「영수증 올리기」와 같은 흐름 — 사진·스캔 PDF(여러 장) → 장마다 Gemini 가 영수증을 찾아 줄을 만든다
     (A4 에 여러 장이면 영수증마다 오려 낸다) → 표에서 고친다 → 사진을 evidence/{나}/exp/{키}.jpg 로 올리고 expense_items 에 넣는다. */
  var XUP = { busy: false, items: [], pages: [], sent: false };
  var X_SENDING = false;
  // 올리는 중이면(창을 닫아도 뒤에서 이어 올린다) 새 판 띠(live.js)가 저절로 새로 고치지 않게 — 본체 verHold 가 묻는다(2026-11-25 묶음 E 고침 1)
  if (C.holdReload) C.holdReload(function () { return X_SENDING; });
  function freeUrls() {
    XUP.pages.forEach(function (p) { if (p.url) URL.revokeObjectURL(p.url); });
    XUP.items.forEach(function (it) { if (it.crop && it.crop.url) URL.revokeObjectURL(it.crop.url); });
    if (C.evCropReset) C.evCropReset();      // 오리느라 풀어 둔 마지막 장 그림도 놓는다(2026-10-21)
  }
  /** 창 아래 안내 줄 — 못 넣은 파일 글(XUP.bad — driving-app.js badFiles)이 있으면 늘 맨 앞에 둔다(운행일지 evNote 와 같다) */
  function xNote(m) { var el = $('xNote'); if (el) el.innerHTML = [XUP.bad, m].filter(Boolean).join('<br>'); }
  function openUpload(day) {
    var S = C.state();
    if (C.isMulti()) { C.toast('경비는 한 기간씩 올려요. 기간을 하나만 골라 주세요.', true); return; }
    if (lockedFor(me(), S.CYCKEY)) { C.toast('결재 중이거나 끝난 기간이라 올릴 수 없어요.', true); return; }
    if (X_SENDING) { C.toast('앞서 누른 경비를 아직 올리는 중이에요. 끝난 뒤 다시 열어 주세요.'); return; }
    freeUrls();
    var r = xRangeKey(S.CYCKEY);
    XUP = { busy: false, items: [], pages: [], sent: false, lo: r.lo, hi: r.hi, cyc: S.CYCKEY, defDate: day || '' };
    C.openPanel('영수증 올리기 — 개인경비', cycName(S.CYCKEY) + ' · ' + xSpanKey(S.CYCKEY),
      '<div class="drop gemdrop" id="xDrop" style="margin-bottom:14px">' +
      '<div class="gemorb">' + C.gemSvg(28) + '</div>' +
      '<div class="gemchip">' + C.gemSvg(12) + 'AI가 읽어 드려요</div>' +
      '<div class="dt">영수증을 올리면 <b class="gemtxt">AI</b>가 금액·사용처를 읽고 구분·사용내역을 추천해요.</div>' +
      '<div class="dd">JPG, PNG, PDF 여러 장을 한 번에 올리거나 PC에서 여기에 끌어다 놓아도 돼요.<br>' +
      '<b>A4에 여러 장 붙여 스캔한 파일</b>도 올리면 영수증마다 한 줄씩 나눠 적어요.</div>' +
      '<label class="btn" style="margin-top:14px">파일 고르기<input type="file" id="xFile" accept="image/jpeg,image/png,image/webp,application/pdf,.pdf" multiple class="sr"></label>' +
      '</div><div id="xList"></div><div id="xNote" class="fhint" style="margin-top:10px"></div>' +
      '<div class="fhint">' + C.gemTag('AI') + '가 채운 값은 틀릴 수 있어요. <b>올리기 전에 사진과 꼭 비교해 보세요.</b> 처음부터 직접 입력해도 돼요. ' +
      '날짜는 ' + esc(xSpanKey(S.CYCKEY)) + ' 안이어야 해요.</div>',
      '<span style="flex:1"></span><button class="btn" data-close>취소</button><button class="btn pri" id="btnXUpGo" disabled>올리기</button>', true);
    C.bindDrop($('xDrop'), addFiles);
    if (C.ai) C.ai.engine('expense-ai');      // 1순위 AI 엔진을 미리 물어 둔다(읽는 줄의 처음 글부터 Claude·Gemini 가 맞게, 2026-11-03)
  }
  /** 빈 줄 하나 — 날짜는 달력에서 고른 날, 아니면 오늘. 오늘이 보는 기간 밖이면 비워 두고 고르게 한다(2026-10-20 AU2 —
   *  예전엔 기간 끝날로 당겨 넣어, 마감 뒤 5일 동안 지난 기간 화면에서 올린 오늘 영수증이 10.19 로 조용히 들어갔다). */
  function blankItem(pi) {
    var now = Date.now(), inside = now >= XUP.lo && now < XUP.hi;
    var d = XUP.defDate || (inside ? C.ymd(now) : '');
    return { page: pi, cat: '', merchant: '', amt: '', usage: '', note: '', date: d, crop: null, ai: null,
      hint: d ? '' : '오늘이 이 기간(' + xSpanKey(XUP.cyc) + ') 밖이에요. 날짜를 골라 주세요.' };
  }
  function addFiles(files) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length || XUP.busy) return;
    readRows();
    XUP.busy = true;
    var session = XUP, live = function () { return XUP === session; }, fresh = [], bad = [], chain = Promise.resolve();
    session.bad = '';      // 못 넣은 파일 — 하나를 못 읽어도 나머지는 그대로 넣고 AI 도 읽는다(2026-12-23 — 운행일지 evAddFiles 와 같다)
    list.forEach(function (file) {
      chain = chain.then(function () {
        if (!live()) return;
        if (file.size > 30e6) throw new Error('big');
        xNote('<b>' + esc(file.name) + '</b> 읽는 중…');
        return C.fileToJpegs(file, function (n, total) { if (live()) xNote('<b>' + esc(file.name) + '</b> ' + n + ' / ' + total + '쪽 바꾸는 중…'); })
          .then(function (blobs) {
            if (!live()) return;
            blobs.forEach(function (b, i) {
              var pi = XUP.pages.length;
              XUP.pages.push({ blob: b, url: URL.createObjectURL(b), ai: '', name: file.name + (blobs.length > 1 ? ' (' + (i + 1) + '/' + blobs.length + '쪽)' : '') });
              XUP.items.push(blankItem(pi)); fresh.push(pi);
            });
          });
      }).catch(function (e) {
        var m = String((e && e.message) || '');
        bad.push({ name: file.name, why: m });
        if (m) console.warn('개인경비 파일 읽기:', m);   // 화면에는 원문(영어일 수 있음) 대신 할 일만(2026-10-24 검수)
      });
    });
    chain.then(function () {
      session.busy = false;
      if (!live()) return;
      var no = C.badFiles(bad, list.length > 1); session.bad = no.html;
      if (no.text) C.toast(no.text, true);
      xNote(''); paintList();
      if (fresh.length) scanPages(fresh);
    }).catch(function (e) {
      session.busy = false;
      if (!live()) return;
      paintList();
      xNote('<b style="color:var(--red)">파일을 읽지 못했어요. 다른 파일로 다시 올려 주세요.</b>');
      console.warn('개인경비 파일 읽기:', e && e.message);
    });
  }
  function blobToDataUrl(blob) {
    return new Promise(function (ok, no) { var fr = new FileReader(); fr.onload = function () { ok(String(fr.result || '')); }; fr.onerror = function () { no(new Error('read')); }; fr.readAsDataURL(blob); });
  }
  /** 새 장들을 Gemini 에게 한 장씩 — 찾은 영수증마다 줄. 못 읽으면 그 장은 손으로 넣는 줄로 남는다. */
  function scanPages(idxs) {
    var session = XUP, stop = false, A = C.ai;
    // AI 엔진 표시(2026-11-03 승인 샘플) — 창마다 한 벌(운행일지 올리기와 같은 모양): 지금 읽는 엔진·바뀌는 순간·누가 몇 초 읽었나
    if (A && !session.ai) session.ai = A.up('expense-ai', '영수증을 읽고', C.dnJoin ? C.dnJoin(['날짜', '금액', '사용처를 찾는 중']) : '날짜 · 금액 · 사용처를 찾는 중');
    var U = session.ai || null;
    if (U && U.es !== 'swap') U.eng = A.guess('expense-ai') || 'claude';
    var paintAi = function () { if (XUP === session && U) A.upPaint(U, $('xList'), $('btnXUpGo')); };
    idxs.forEach(function (pi) { if (XUP.pages[pi]) XUP.pages[pi].ai = 'run'; });
    readRows(); paintList();
    return idxs.reduce(function (chain, pi) {
      return chain.then(function () {
        var pg = session.pages[pi], swapped = false;
        if (XUP !== session || !pg || pg.ai !== 'run') return;
        if (stop) { pg.ai = ''; return; }
        var live = function () { return XUP === session && pg.ai === 'run'; };
        // 두 단계(Claude 먼저 → 503 AI_FALLBACK 이면 Gemini + ticket) — 답 읽기·오류 처리는 예전 그대로
        return blobToDataUrl(pg.blob).then(function (url) { return xai({ op: 'scan', image: url }, U ? A.upOn(U, live, paintAi) : null); })
          .then(function (j) {
            if (j.ai === false) { stop = true; pg.ai = 'off'; return; }
            if (U && live()) A.upRead(U, j);          // 누가 읽었나·몇 초(끝난 줄 「✓ Claude가 읽었어요 · 3.2초」)
            var recs = (j.receipts || []).filter(function (x, i, all) { return x && (x.kind !== 'unreadable' || all.length === 1); });
            if (XUP !== session || pg.ai !== 'run') return;
            if (!recs.length) { pg.ai = 'none'; return; }
            var many = recs.length > 1;
            return Promise.all(recs.map(function (x) { return many && x.box_2d ? C.evCrop(pg.url, x.box_2d) : Promise.resolve(null); }))
              .then(function (crops) {
                if (XUP !== session || pg.ai !== 'run') return;
                readRows();
                var rows = recs.map(function (x, k) {
                  var it = blankItem(pi), hint = [];
                  it.crop = crops[k]; it.ai = x;
                  it.cat = CATS.indexOf(x.category) >= 0 ? x.category : '';
                  if (x.merchant) it.merchant = String(x.merchant).slice(0, 60);
                  if (x.usage) it.usage = String(x.usage).slice(0, 200);
                  // ★ 음수(환불)는 칸을 비우고 알린다(2026-10-08) — 그대로 두면 칸이 숫자만 남겨 「-5,000」이 5,000원(양수)이 된다.
                  if (x.amount != null && isFinite(Number(x.amount)) && Number(x.amount) < 0) hint.push('금액이 음수(환불)로 읽혔어요. 확인해 주세요.');
                  // 0원으로 읽힌 줄은 칸을 비우고 까닭을 적는다(2026-10-20 AU2 #16) — 예전엔 「0」이 채워진 칸으로 보여(빈칸 표시도 없이)
                  //   「올리기」가 왜 막혔는지 몰랐다. 경비는 1원부터라 금액을 넣거나 「빼기」로 그 줄을 빼야 한다.
                  else if (x.amount != null && isFinite(Number(x.amount)) && Math.round(Number(x.amount)) === 0) hint.push('금액이 0원으로 읽혔어요. 금액을 입력하거나 이 줄을 빼 주세요.');
                  else if (x.amount != null && isFinite(Number(x.amount))) it.amt = String(Math.round(Number(x.amount)));
                  else hint.push('금액을 읽지 못했어요.');
                  if (x.date) {
                    var ms = dayMs(x.date);
                    if (isFinite(ms) && ms >= XUP.lo && ms < XUP.hi) it.date = x.date;
                    else { it.date = ''; hint.push('사진의 날짜(' + String(x.date).replace(/-/g, '.') + ')가 이 기간 밖이에요. 이 기간(' + xSpanKey(XUP.cyc) + ') 영수증이 아니면 이 줄을 빼 주세요.'); }
                  } else if (XUP.defDate) {
                    // 날짜를 못 읽었다 — 달력에서 고른 날로 두되 Gemini 가 채운 것처럼 보이지 않게 말한다(2026-10-20 AU2)
                    it.date = XUP.defDate; hint.push('날짜를 읽지 못해 고른 날(' + XUP.defDate.slice(5).replace('-', '.') + ')로 뒀어요. 맞는지 확인해 주세요.');
                  } else {
                    // 예전엔 오늘(기간 밖이면 기간 끝날)로 조용히 들어가고 「Gemini 가 채웠습니다」로 보였다 — 비우고 그렇게 말한다
                    it.date = ''; hint.push('날짜를 읽지 못했어요. 직접 넣어 주세요.');
                  }
                  if (x.legible === false || x.kind === 'unreadable') hint.push('글자가 흐려요. 직접 확인해 주세요.');
                  // 영수증 자리를 받지 못했으면 장 전체를 따로 올리지 않고 원본 장을 이 줄의 사진으로 쓴다(올리기 — 2026-10-21). 그렇다고 알린다.
                  if (many && !crops[k]) hint.push('영수증 위치를 찾지 못해 원본 장 전체를 이 줄의 사진으로 써요.');
                  it.hint = hint.join(' ');
                  return it;
                });
                var at = -1;
                session.items = session.items.filter(function (it, i) { if (it.page === pi) { if (at < 0) at = i; return false; } return true; });
                Array.prototype.splice.apply(session.items, [at < 0 ? session.items.length : at, 0].concat(rows));
                pg.ai = 'done'; swapped = true;
              });
          }).catch(function (e) {
            if (XUP !== session) return;
            pg.ai = 'fail';
            if (e && e.status === 429) stop = true;
            if (e && e.message) console.warn('Gemini 읽기 실패:', e.message);
            xNote('<span class="dim">AI가 읽지 못한 장이 있어요. 그 줄은 직접 넣어 주세요.</span>');
          }).then(function () {
            if (XUP !== session) return;
            if (!swapped) readRows();
            paintList();
          });
      });
    }, Promise.resolve()).then(function () { if (XUP === session) { readRows(); paintList(); } });
  }
  function readRows() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-xrow]'), function (tr) {
      var it = XUP.items[+tr.dataset.xrow];
      if (!it) return;
      var g = function (s) { var el = tr.querySelector(s); return el ? el.value : null; };
      var v;
      if ((v = g('[data-xucat]')) != null) it.cat = v;
      if ((v = g('[data-xdate]')) != null) it.date = v;
      if ((v = g('[data-xmer]')) != null) it.merchant = v;
      // 금액 — 숫자·쉼표만(2026-10-20 AU2 #9, 운행일지 numIn 과 같은 규칙). 못 읽는 글은 지우지 않고 그대로(amtBad) — 올리기에서 막는다.
      if ((v = g('[data-xamt]')) != null) { var na = C.numIn(v); it.amtBad = na !== null && isNaN(na); it.amt = it.amtBad ? String(v) : na === null ? '' : String(na); }
      if ((v = g('[data-xuse]')) != null) it.usage = v;
      if ((v = g('[data-xnote]')) != null) it.note = v;
    });
  }
  function paintList() {
    var box = $('xList'); if (!box) return;
    var n = XUP.items.length, running = XUP.pages.filter(function (p) { return p.ai === 'run'; }).length;
    var b = $('btnXUpGo');
    if (!n) {
      box.innerHTML = '';
      if (b) {
        b.disabled = true; b.classList.remove('gembtn', 'running', 'ai-busy', 'ai-claude', 'ai-gemini');
        if (C.ai && C.ai.busyOff) C.ai.busyOff(b);          // 짧은 꼴(ai-short)·전체 글(aria-label · title)까지(11/3 재검토 N1)
        b.textContent = '올리기';
      }
      return;
    }
    // 지금 AI 가 읽는 장 = 앞에서 첫 「읽는 중」 장 — 그 줄만 사진 위 빛·움직이는 상태 줄(2026-11-03)
    var U = C.ai ? XUP.ai : null, actPg = -1;
    XUP.pages.some(function (p, pi) { if (p.ai === 'run') { actPg = pi; return true; } return false; });
    var perPage = {}, pageNo = {}, seq = 0, prev = -1;
    XUP.items.forEach(function (it) { perPage[it.page] = (perPage[it.page] || 0) + 1; if (pageNo[it.page] == null) pageNo[it.page] = ++seq; });
    var opts = function (cur) { return '<option value="">구분 고르기</option>' + CATS.map(function (c) { return '<option value="' + c + '"' + (cur === c ? ' selected' : '') + '>' + c + '</option>'; }).join(''); };
    box.innerHTML = '<div class="panel"><div class="scroll" data-rows style="max-height:52vh"><table class="evup xup"><thead><tr><th style="width:64px">사진</th>' +
      '<th>구분 · 날짜</th><th>사용처 · 금액</th><th>사용내역 · 비고</th><th></th></tr></thead><tbody>' +
      XUP.items.map(function (it, i) {
        var pg = XUP.pages[it.page] || {}, first = it.page !== prev; prev = it.page;
        var src = (it.crop && it.crop.url) || pg.url;
        var thumb = '<a href="' + src + '" target="_blank" rel="noopener" aria-label="' + (i + 1) + '번째 줄 사진 크게"><img src="' + src + '" alt=""></a>' +
          (perPage[it.page] > 1 ? '<span class="pgno" title="같은 장에서 나온 영수증">' + pageNo[it.page] + '장</span>' : '');
        if (pg.ai === 'run') {
          // AI 엔진 표시(2026-11-03 승인 샘플) — 지금 읽는 장은 사진 위 훑는 빛 + 「Claude가 영수증을 읽고 있어요」, 뒤 장은 「Claude가 곧 읽어요」
          //   (.gemread 는 「AI 가 이 장을 읽는 중」 칸 표시로 그대로 — 모양은 상태 줄)
          var on = it.page === actPg;
          return '<tr data-xrow="' + i + '" class="evwait' + (first ? ' pgfirst' : '') + '"><td class="evth">' + (U ? thumb.replace('<a ', '<a' + C.ai.upSweep(U, on) + ' ') : thumb) + '</td>' +
            '<td colspan="3">' + (U ? '<div class="gemread ai-read">' + C.ai.upLine(U, on) + '</div>'
              : '<div class="gemread">' + C.gemSvg(16, 'spinning') + '<span><b class="gemtxt">AI</b>가 영수증을 읽는 중…</span>' +
                '<i class="gemshim"></i><i class="gemshim s2"></i></div>') + '</td>' +
            '<td class="n"><button class="btn sm" data-xskip="' + it.page + '">직접 입력</button></td></tr>';
        }
        var lab = function (t) { return ' aria-label="' + (i + 1) + '번째 ' + t + '"'; };
        return '<tr data-xrow="' + i + '" class="' + (first ? 'pgfirst' : '') + (it.ai ? ' evai' : '') + '"><td class="evth">' + thumb + '</td>' +
          '<td><select class="inp' + (it.cat ? '' : ' need') + '" data-xucat style="width:120px"' + lab('구분') + '>' + opts(it.cat) + '</select>' +
          '<input class="inp' + (it.date ? '' : ' need') + '" type="date" data-xdate style="width:150px;margin-top:6px" value="' + esc(it.date) + '" min="' + C.ymd(XUP.lo) + '" max="' + C.ymd(XUP.hi - 1) + '"' + lab('날짜') + '></td>' +
          '<td><input class="inp" data-xmer maxlength="60" style="width:100%" placeholder="사용처(상호)" value="' + esc(it.merchant) + '"' + lab('사용처') + '>' +
          '<input class="inp num' + (it.amt && !it.amtBad ? '' : ' need') + '"' + (it.amtBad ? ' aria-invalid="true" data-numbad="1"' : '') + ' data-xamt inputmode="numeric" style="width:120px;margin-top:6px" placeholder="금액(원)" value="' + esc(it.amtBad ? it.amt : it.amt ? n0(it.amt) : '') + '"' + lab('금액') + '></td>' +
          '<td><input class="inp" data-xuse maxlength="200" style="width:100%" placeholder="사용내역 예) 중식대, 주말 석식대, 장갑·청소용품 구입" value="' + esc(it.usage) + '"' + lab('사용내역') + '>' +
          '<input class="inp" data-xnote maxlength="200" style="width:100%;margin-top:6px" placeholder="비고(선택)" value="' + esc(it.note) + '"' + lab('비고') + ' aria-describedby="xmh' + i + '">' +
          (it.hint ? '<div class="evhint">' + (it.ai ? C.gemTag() + ' ' : '') + esc(it.hint) + '</div>'
            : it.ai ? '<div class="evhint ok">' + C.gemTag() + ' 자동으로 채웠어요. 사진과 맞는지 확인해 주세요.</div>' : '') +
          // 식비 13,000원 비고 안내(2026-11-02 SPEC §4) — 구분·금액·사용내역·비고를 적는 대로 바로 다시(아래 mealLive)
          mealHintBox('xmh' + i, { category: it.cat, amount: it.amt, usage: it.usage, note: it.note }) + '</td>' +
          '<td class="n" style="white-space:nowrap"><button class="btn sm" data-xaddrow="' + i + '" title="이 장에 영수증이 더 있으면 줄을 추가하세요." aria-label="같은 장에 줄 추가">＋</button> ' +
          '<button class="btn sm" data-xrm="' + i + '">제외</button></td></tr>';
      }).join('') + '</tbody></table></div>' + xFootHtml(U, Object.keys(perPage).length, n, running) + '</div>';
    if (b) {
      b.disabled = running > 0;
      b.classList.toggle('gembtn', running > 0); b.classList.toggle('running', running > 0);
      // AI 엔진 표시(2026-11-03) — 읽는 동안 단추 안 작은 표시 「Claude가 읽는 중…」
      if (running && U) C.ai.upBtn(U, b, true);
      else {
        if (U) C.ai.upBtn(U, b, false);
        b.innerHTML = running ? C.gemSvg(16) + '<span class="gl">AI가 읽는 중…</span>' : esc(n0(n) + '건 올리기');
      }
    }
  }
  /** 올리기 표 아랫줄 — 「N장 · 영수증 N건」. AI 가 읽었거나 읽는 중이면(2026-11-03) 오른쪽에 「Claude가 2장을 읽는 중」 → 「✓ Claude가 읽었어요 · 3.2초」
   *  (셈 글과 따로 한 덩이). AI 를 안 썼으면 예전 줄 그대로. */
  function xFootHtml(U, nPages, n, running) {
    var cnt = n0(nPages) + '장 · 영수증 ' + n0(n) + '건', aiF = U ? C.ai.upFoot(U, running) : '';
    if (aiF) return '<div class="ai-foot" style="padding:10px 14px;font-size:12px;color:var(--ink-3)"><span>' + cnt + '</span>' + aiF + '</div>';
    return '<div style="padding:10px 14px;font-size:12px;color:var(--ink-3)">' + cnt + (running ? ' · <b class="gemtxt">AI가 ' + n0(running) + '장을 읽는 중</b>' : '') + '</div>';
  }
  function runUpload() {
    if (XUP.busy) { C.toast('아직 파일을 읽는 중이에요. 잠시만 기다려 주세요.'); return; }
    if (XUP.pages.some(function (p) { return p.ai === 'run'; })) { C.toast('AI가 아직 읽는 중이에요. 기다리거나 ‘직접 입력’을 눌러 주세요.'); return; }
    if (!XUP.items.length) { C.toast('올릴 영수증 사진을 골라 주세요.', true); return; }
    readRows();
    var mine = me();
    for (var i = 0; i < XUP.items.length; i++) {
      var it = XUP.items[i];
      var bad = function (msg, sel) {
        C.toast((i + 1) + '번째 줄' + msg, true);
        var el = document.querySelector('[data-xrow="' + i + '"] ' + sel); if (el) { el.focus(); el.scrollIntoView({ block: 'nearest' }); }
      };
      if (CATS.indexOf(it.cat) < 0) { bad('의 구분을 골라 주세요.', '[data-xucat]'); return; }
      var ms = dayMs(it.date);
      if (!isFinite(ms)) { bad('의 날짜를 골라 주세요.', '[data-xdate]'); return; }
      if (ms < XUP.lo || ms >= XUP.hi) { bad(' 날짜가 ' + cycName(XUP.cyc) + '(' + xSpanKey(XUP.cyc) + ') 밖이에요.', '[data-xdate]'); return; }
      // 숫자 칸 엄격하게(2026-10-20 AU2 #9) — 숫자·쉼표 밖의 글자가 있으면 지우지 않고 막는다(「1,100.5」→11,005 · 「-5,000」→5,000 이던 것)
      if (it.amtBad) { bad(' 금액에는 ' + C.NUM_BAD + '.', '[data-xamt]'); return; }
      var amt = Number(it.amt || 0);
      if (!isFinite(amt) || amt <= 0 || amt > 5000000) { bad(amt === 0 && it.amt !== '' ? '의 금액이 0원이에요. 금액을 입력하거나 이 줄을 빼 주세요.' : '의 금액을 넣어 주세요(1원 ~ 500만 원).', '[data-xamt]'); return; }
      it.ms = ms; it.amtN = Math.round(amt);
    }
    XUP.busy = true; X_SENDING = true;
    var session = XUP;
    var btn = $('btnXUpGo'); if (btn) { btn.disabled = true; btn.textContent = '올리는 중…'; }
    var total = XUP.items.length, done = 0, base = Date.now();
    var perPage = {};
    XUP.items.forEach(function (x) { perPage[x.page] = (perPage[x.page] || 0) + 1; });
    XUP.pages.forEach(function (p, pi) { if (perPage[pi] > 1) p.multi = true; });
    var upload = function (path, blob) {
      return C.apiRetry('/storage/v1/object/evidence/' + path, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob })
        .then(function (up) { if (!up.ok) return up.text().then(function (t) { throw new Error(t || ('HTTP ' + up.status)); }); });
    };
    // 줄이 서버에 들어가 있는가 — 그 줄 또는 null. 묻지도 못했으면 reject(그때는 아무것도 지우지 않는다).
    var existing = function (key) {
      return rest('/rest/v1/expense_items?username=eq.' + encodeURIComponent(mine) + '&client_key=eq.' + encodeURIComponent(key) + '&select=id,photo_path,date_millis,category,merchant,amount,usage,note')
        .then(function (a) { return (Array.isArray(a) && a[0]) || null; });
    };
    session.items.reduce(function (chain, it, i) {
      return chain.then(function () {
        xNote((done + 1) + ' / ' + total + '건 올리는 중…');
        // ★ 2026-10-08: client_key 는 줄마다 한 번만 정하고 다시 올릴 때도 그대로 쓴다 — 응답만 잃고 실제로는
        //   들어간 줄이 있으면 다시 올려도 같은 줄로 알아본다(username+client_key 가 유일). 사진 이름은
        //   두 번째 시도부터 뒤에 -N 을 붙인다(먼저 올라간 사진이 남아 있으면 같은 이름으로는 못 올린다).
        if (it.key == null) it.key = base + i;
        var att = it.tries = (it.tries || 0) + 1;
        var pg = session.pages[it.page], key = it.key, sfx = att > 1 ? '-' + att : '';
        var path = mine + '/exp/' + key + sfx + '.jpg';
        // ★ 한 장에 여러 영수증인데 이 줄은 오린 그림이 없다(Gemini 가 자리를 안 줌·직접 더한 줄) — 장 전체를 따로 또 올리지 않고
        //   원본 장(scan_path)을 이 줄 사진으로 가리킨다(photo_path = scan_path, 2026-10-21 — 운행일지 올리기와 같은 규칙).
        var useScan = !!pg.multi && !(it.crop && it.crop.blob);
        var scanP = Promise.resolve();
        if (pg.multi && !pg.scanPath) {
          var sp = mine + '/exp/scan/' + key + sfx + '.jpg';
          scanP = upload(sp, pg.blob).then(function () { pg.scanPath = sp; });
        }
        return scanP.then(function () {
          if (useScan) { path = pg.scanPath; return; }
          return upload(path, (it.crop && it.crop.blob) || pg.blob);
        }).then(function () {
          var now = { date_millis: it.ms, category: it.cat, merchant: String(it.merchant || '').trim().slice(0, 60), amount: it.amtN,
            usage: String(it.usage || '').trim().slice(0, 200), note: String(it.note || '').trim().slice(0, 200) };
          return rest('/rest/v1/expense_items', {
            method: 'POST', headers: { Prefer: 'return=representation' },
            body: JSON.stringify(Object.assign({}, now, {
              username: mine, client_key: key,
              photo_path: path, scan_path: pg.multi ? (pg.scanPath || '') : '',
              ai: it.ai || null, captured_at: Date.now()
            }))
          }).catch(function (e) {
            // ★ 실패로 보여도 줄은 들어갔을 수 있다(응답만 잃음 · 앞 시도에서 이미 들어가 409). 사진을 지우기 전에
            //   서버에 그 줄이 있는지 먼저 묻는다(2026-10-08). 예전에는 바로 지워, 들어간 줄의 사진이 비었다.
            //   · 줄이 있다 → 올라간 것으로 친다. 그 줄이 이번 사진을 안 가리키면(앞 시도 사진) 이번 사진만 지운다.
            //     그 사이 값을 고쳐 다시 눌렀으면 그 줄을 지금 값으로 맞춘다(2026-12-23 — 예전엔 고친 금액이 버려지고 「올렸어요」라고 말했다).
            //   · 줄이 없다 → 사진만 남기지 않게 지우고 실패로.
            //   · 묻지도 못했다 → 아무것도 지우지 않고 실패로(남는 사진 한 장이 빈 증빙보다 낫다).
            //   · 원본 장을 가리킨 줄(useScan)은 어느 경우에도 지우지 않는다 — 같은 장의 다른 줄이 그 원본을 쓴다.
            return existing(key).then(function (row) {
              if (row) {
                if (row.photo_path !== path && !useScan) C.apiRetry('/storage/v1/object/evidence/' + path, { method: 'DELETE' }).catch(function () { });
                if (!Object.keys(now).some(function (k) { return String(row[k] == null ? '' : row[k]) !== String(now[k]); })) return;
                return rest('/rest/v1/expense_items?id=eq.' + row.id, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(now) })
                  .then(function (a) { if (!Array.isArray(a) || !a.length) throw new Error('EXPENSE_LOCKED'); });
              }
              return (useScan ? Promise.resolve() : C.apiRetry('/storage/v1/object/evidence/' + path, { method: 'DELETE' })).catch(function () { })
                .then(function () { throw e; });
            }, function () { throw e; });
          }).then(function () { done++; });
        });
      });
    }, Promise.resolve()).then(function () {
      session.busy = false; session.sent = true; X_SENDING = false;
      if (XUP === session) { freeUrls(); XUP.items = []; XUP.pages = []; }
      // 움직임 ② — 다시 받은 목록에서 올리기 전에 없던 줄
      var bk = ITEMS[itemKey(false, session.cyc)], before = {};
      ((bk && bk.rows) || []).forEach(function (r) { before[String(r.id)] = 1; });
      dropItems(session.cyc);
      if ($('xDrop')) C.closePanel();
      C.toastOk('경비 ' + n0(done) + '건을 올렸어요.');
      loadItems(session.cyc, false, true).then(function (rows) {
        if (C.markJust && bk && bk.rows) C.markJust((rows || []).filter(function (r) { return !before[String(r.id)]; }).map(function (r) { return '[data-xedit="' + r.id + '"]'; }));
        C.render();
      });
    }).catch(function (e) {
      session.busy = false; X_SENDING = false;
      session.items.splice(0, done);
      if (btn) btn.disabled = false;
      paintList();
      if (done) { dropItems(session.cyc); loadItems(session.cyc, false, true).then(function () { C.render(); }); }
      var failTxt = (done ? done + '건까지 올렸고 ' + (total - done) + '건이 남았어요. ' : '올리지 못했어요. ') + why(e);
      xNote('<b style="color:var(--red)">' + esc(failTxt) + '</b>');
      // 폰에서 안내 줄이 화면 밖이라 실패를 몰랐다(2026-10-20 AU6-M6, 운행일지와 같게) — 토스트로도 알리고 그 줄로 굴린다
      C.toast(failTxt, true);
      var xn = $('xNote'); if (xn) { try { xn.scrollIntoView({ block: 'center' }); } catch (er) { } }
    });
  }

  /* ── 한 줄 고치기 · 지우기 ── */
  var XEDIT = null;         // { id, before(문자열) , newPhoto:{blob,url} }
  function findItem(id) {
    var S = C.state(), lists = [ITEMS[itemKey(false, S.CYCKEY)], ITEMS[itemKey(true, S.CYCKEY)]];
    for (var i = 0; i < lists.length; i++) {
      var rows = lists[i] && lists[i].rows;
      if (rows) for (var j = 0; j < rows.length; j++) if (String(rows[j].id) === String(id)) return rows[j];
    }
    return null;
  }
  function editVals() {
    var v = function (id) { return String(($(id) || {}).value || ''); };
    // 금액은 쓴 글 그대로 담는다(되묻기 비교용) — 읽기는 saveEdit 이 C.numIn 으로(숫자·쉼표만, 2026-10-20 AU2 #9)
    return { cat: v('xeCat'), date: v('xeDate'), merchant: v('xeMer').trim(), amt: v('xeAmt').trim(), usage: v('xeUse').trim(), note: v('xeNote').trim() };
  }
  function openEdit(id) {
    var it = findItem(id);
    if (!it) { C.toast('그 줄을 찾지 못했어요. 새로고침해 주세요.', true); return; }
    if (lockedFor(it.username, C.state().CYCKEY)) { C.toast('결재 중이거나 끝난 기간이라 고칠 수 없어요.', true); return; }
    var r = xRangeKey(C.state().CYCKEY);
    var frow = function (lab, id2, body, hint) { return '<div class="frow"><label class="flab" for="' + id2 + '">' + lab + '</label><div class="fbody">' + body + (hint ? '<div class="fhint">' + hint + '</div>' : '') + '</div></div>'; };
    C.openPanel('경비 수정', C.md(it.date_millis) + ' · ' + (it.category || '') + ' · ' + won(it.amount),
      '<div class="xephoto">' + (it.photo_path ? '<a target="_blank" rel="noopener" aria-label="영수증 사진 크게(새 탭)" title="영수증 사진 크게(새 탭)" href="' + esc(C.photoUrl(it.photo_path)) + '"><img id="xePh" alt="영수증 사진" src="' + esc(C.photoUrl(it.photo_path)) + '"></a>' : '') +
      // 「사진 바꾸기」는 진짜 단추(화면 읽기·키보드에 단추로 잡힘) — 숨은 파일 칸을 대신 연다(2026-10-16 6차: label 안 1px 파일 칸이라 단추로 안 잡혔다)
      '<button type="button" class="btn sm" id="xePhBtn" style="margin-top:8px">사진 바꾸기</button>' +
      '<input type="file" id="xePhFile" accept="image/jpeg,image/png,image/webp,application/pdf,.pdf" hidden tabindex="-1" aria-hidden="true"></div>' +
      '<div class="form">' +
      frow('구분', 'xeCat', '<select class="inp" id="xeCat" style="max-width:200px">' + CATS.map(function (c) { return '<option' + (it.category === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select>') +
      frow('날짜', 'xeDate', '<input class="inp" type="date" id="xeDate" style="max-width:200px" value="' + C.ymd(it.date_millis) + '" min="' + C.ymd(r.lo) + '" max="' + C.ymd(r.hi - 1) + '">', '이 기간(' + esc(xSpanKey(C.state().CYCKEY)) + ') 안의 날짜만 골라 주세요.') +
      frow('사용처', 'xeMer', '<input class="inp" id="xeMer" maxlength="60" value="' + esc(it.merchant || '') + '">') +
      frow('금액', 'xeAmt', '<input class="inp num" id="xeAmt" inputmode="numeric" style="max-width:200px" value="' + n0(it.amount) + '">') +
      frow('사용내역', 'xeUse', '<input class="inp" id="xeUse" maxlength="200" value="' + esc(it.usage || '') + '">') +
      // 식비 13,000원 비고 안내(2026-11-02 SPEC §4) — 비고 칸 바로 아래, 칸을 고치는 대로 바로 다시(mealLive)
      frow('비고', 'xeNote', '<input class="inp" id="xeNote" maxlength="200" value="' + esc(it.note || '') + '" aria-describedby="xeMeal">' +
        mealHintBox('xeMeal', it)) +
      '</div>',
      '<button class="btn" data-xdel="' + it.id + '">삭제</button><span style="flex:1"></span><button class="btn" data-close>취소</button>' +
      '<button class="btn pri" id="btnXEditGo" data-id="' + it.id + '">저장</button>');
    XEDIT = { id: it.id, before: JSON.stringify(editVals()), photo: null };
  }
  function saveEdit(id) {
    var it = findItem(id); if (!it) return;
    var v = editVals(), S = C.state(), r = xRangeKey(S.CYCKEY);
    if (CATS.indexOf(v.cat) < 0) { C.toast('구분을 골라 주세요.', true); return; }
    var ms = dayMs(v.date);
    if (!isFinite(ms) || ms < r.lo || ms >= r.hi) { C.toast('날짜가 이 기간(' + xSpanKey(S.CYCKEY) + ') 밖이에요.', true); return; }
    if (C.numStop($('xeAmt'), '금액')) return;           // 숫자·쉼표 밖의 글자가 있으면 칸을 표시하고 멈춘다(2026-10-20 AU2 #9)
    var amt = Number(C.numIn(v.amt));
    if (!(amt > 0 && amt <= 5000000)) { C.toast('금액을 넣어 주세요(1원 ~ 500만 원).', true); return; }
    var btn = $('btnXEditGo'); if (btn) { btn.disabled = true; btn.textContent = '저장하는 중…'; }
    var body = { date_millis: ms, category: v.cat, merchant: v.merchant.slice(0, 60), amount: Math.round(amt), usage: v.usage.slice(0, 200), note: v.note.slice(0, 200) };
    // ★ 사진을 바꾸면 새 이름으로 올린다 — 한 번 상신에 굳은 사진 경로는 반려·회수 뒤에도 덮어쓸 수 없다(서버 약속).
    var ph = XEDIT && XEDIT.id === it.id ? XEDIT.photo : null, newPath = '';
    var up = ph ? (function () {
      newPath = it.username + '/exp/' + (it.client_key || it.id) + '-' + Date.now() + '.jpg';
      return C.apiRetry('/storage/v1/object/evidence/' + newPath, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: ph.blob })
        .then(function (r2) { if (!r2.ok) return r2.text().then(function (t) { throw new Error(t || ('HTTP ' + r2.status)); }); body.photo_path = newPath; body.scan_path = ''; });
    })() : Promise.resolve();
    var saved = function () {
      XEDIT = null; dropItems(S.CYCKEY); C.closePanel(); C.toast('고쳤어요.');
      // 움직임 ② — 고친 줄. 목록을 다시 받은 뒤에 칠한다(올리기와 같은 자리): 받기 전에 칠하면 옛 줄이 칠해지고, 서버 답이 칠 길이(1.5초)보다 늦으면
      //   새로 그린 줄은 「이미 칠이 끝난 줄」이 되어 안 칠해진다(2026-12-21)
      loadItems(S.CYCKEY, false, true).then(function () {
        if (C.markJust) C.markJust(['[data-xedit="' + it.id + '"]']);
        C.render();
      });
    };
    var failed = function (e) {
      if (btn) { btn.disabled = false; btn.textContent = '저장'; }
      C.toast('저장하지 못했어요. ' + why(e), true);
    };
    up.then(function () {
      return rest('/rest/v1/expense_items?id=eq.' + encodeURIComponent(it.id), { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) });
    }).then(function (rows) {
      if (!Array.isArray(rows) || !rows.length) throw new Error('EXPENSE_LOCKED');
      saved();
    }).catch(function (e) {
      if (!newPath) { failed(e); return; }
      // ★ 2026-10-08: 새 사진을 바로 지우지 않는다 — 응답만 잃고 실제로는 고쳐졌으면 그 줄이 새 사진을 가리킨다
      //   (지우면 증빙이 빈다). 줄을 다시 읽어 보고: 새 사진을 가리키면 저장된 것, 아니면 새 사진만 지운다.
      //   다시 읽지도 못했으면 지우지 않는다(남는 사진 한 장이 빈 증빙보다 낫다).
      rest('/rest/v1/expense_items?id=eq.' + encodeURIComponent(it.id) + '&select=id,photo_path').then(function (a) {
        var row = Array.isArray(a) && a[0];
        if (row && row.photo_path === newPath) { saved(); return; }
        C.apiRetry('/storage/v1/object/evidence/' + newPath, { method: 'DELETE' }).catch(function () { });
        failed(e);
      }, function () { failed(e); });
    });
  }
  function openDel(id) {
    var it = findItem(id); if (!it) return;
    C.openPanel('경비 삭제', C.md(it.date_millis) + ' · ' + (it.category || '') + ' · ' + won(it.amount),
      '<div class="anote" style="margin-top:0">이 줄을 삭제할까요? 삭제하면 되돌릴 수 없어요.</div>' +
      (it.photo_path ? '<div class="xephoto"><img alt="" src="' + esc(C.photoUrl(it.photo_path)) + '"></div>' : '') +
      '<div class="dim" style="font-size:13px;margin-top:8px">' + esc([it.merchant, it.usage].filter(Boolean).join(' · ')) + '</div>',
      '<span style="flex:1"></span><button class="btn" data-close>취소</button><button class="btn pri" id="btnXDelGo" data-id="' + it.id + '">삭제</button>');
  }
  /** 한 줄 지우기 — 한 건 지우기·여러 줄 지우기(C.msel)가 같은 길. */
  function delOne(it) {
    return rest('/rest/v1/expense_items?id=eq.' + encodeURIComponent(it.id), { method: 'DELETE', headers: { Prefer: 'return=representation' } })
      .then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) throw new Error('EXPENSE_LOCKED');
        // 사진은 지우지 않는다 — 예전에 상신했던 문서(고정본)가 그 사진을 가리킬 수 있다(지우면 그 문서의 증빙이 빈다).
      });
  }
  if (C.mselDef) C.mselDef('x', {
    noun: '경비', note: '',
    del: function (id) { var it = findItem(id); return it ? delOne(it) : Promise.reject(new Error('이미 없는 줄이에요')); },
    why: function (e) { return /이미 없는/.test(String((e && e.message) || '')) ? '이미 없는 줄이에요' : why(e); },
    done: function () { var S = C.state(); dropItems(S.CYCKEY); loadItems(S.CYCKEY, false, true).then(function () { C.render(); }); }
  });
  function runDel(id) {
    var it = findItem(id), S = C.state(); if (!it) return;
    var btn = $('btnXDelGo'); if (btn) { btn.disabled = true; btn.textContent = '지우는 중…'; }
    delOne(it)
      .then(function () {
        C.closePanel(); if (C.markGone) C.markGone(['[data-xdel="' + id + '"]', '[data-xedit="' + id + '"]']);   // 움직임 ③ — 지운 줄 흐리게
        dropItems(S.CYCKEY); C.toast('지웠어요.');
        loadItems(S.CYCKEY, false, true).then(function () { C.render(); });
      }).catch(function (e) {
        if (btn) { btn.disabled = false; btn.textContent = '삭제'; }
        C.toast('지우지 못했어요. ' + why(e), true);
      });
  }

  /* ══════════════════ 검증 · 상신 ══════════════════
     운행일지 검증 화면과 같은 세 칸: ① 검증하기 → ② PDF 미리보기(열어 봐야 확인) → ③ 결재 상신. 들어올 때마다 ①부터.
     검증 = expense-ai: 아직 안 읽은 사진을 한 장씩 read(「사진 읽는 중 3/12」) → run(규칙 + 읽은 값 대조, expense_verifications 에 저장). */
  var VROWS = {}, VASK = {}, VRUN = { busy: false, note: '', who: '' }, FRESH = {};
  var PREV = (function () { try { return JSON.parse(sessionStorage.getItem('drv.xpreviewed') || '{}'); } catch (e) { return {}; } })();
  function vkey(u, cyc) { return u + '|' + cyc; }
  function sig(u, cyc) {
    var x = ITEMS[itemKey(false, cyc)], rows = (x && x.rows) || [], h = 0;
    var add = function (v) { var s = String(v == null ? '' : v); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; };
    rows.forEach(function (it) { if (it.username !== u) return; add(it.id); add(it.amount); add(it.category); add(it.date_millis); add(it.merchant); add(it.usage); add(it.note); add(it.photo_path); });
    return rows.length + ':' + h;
  }
  /** 법인차 계정의 지금 제출자 번호(2026-12-01) — 일반 계정 · 앞 판 driving-app.js 면 ''. 미리 본 뒤 제출자를 바꾸면 미리 보기를 다시 받는다. */
  function filerIdNow() { return C.filerId ? C.filerId('expense') : ''; }
  function previewOk(k) {
    var v = PREV[k]; if (!v) return false;
    var p = k.split('|'); if (v.sig !== sig(p[0], p[1])) return false;
    if ((v.filer || '') !== filerIdNow()) return false;
    var a = xApprOf(p[0], p[1]);
    return !(a && a.submitted_at && Date.parse(a.submitted_at) > v.at);
  }
  function setPreviewed(k, on) {
    var p = k.split('|');
    if (on) {
      PREV[k] = { at: Date.now(), sig: sig(p[0], p[1]) };
      var f = filerIdNow(); if (f) PREV[k].filer = f;          // 법인차 계정 — 미리 본 제출자(일반 계정은 칸 없음 — 예전 그대로)
    } else delete PREV[k];
    try { sessionStorage.setItem('drv.xpreviewed', JSON.stringify(PREV)); } catch (e) { }
  }
  function fetchLatest(u, cyc) {
    var k = vkey(u, cyc);
    if (VASK[k]) return VASK[k];
    VASK[k] = rest('/rest/v1/expense_verifications?username=eq.' + encodeURIComponent(u) + '&cycle=eq.' + encodeURIComponent(cyc) + '&select=*&order=created_at.desc&limit=1')
      .then(function (a) { VROWS[k] = (a && a[0]) || null; }, function () { VROWS[k] = null; })
      .then(function () { delete VASK[k]; });
    return VASK[k];
  }
  /** 마지막 검증의 사진 판독 경고(사람|기간 → 글, 2026-10-20 V3 B6) — startRun 이 마지막 알림에 이어 붙이고 ① 카드 문구에 쓴다. */
  var XWARN = {};
  /** 한 번 검증 — 안 읽은 사진을 읽힌 뒤 규칙 검증. say(글) 로 진행을 알린다.
   *  onEng(엔진, 때) — 지금 읽는 엔진(2026-11-03): status 가 알려 준 1순위로 한 번, 사진 판독(read)마다 C.ai.fetch 가 다시(넘기면 'swap'). */
  function runVerify(u, cyc, say, quiet, onEng) {
    say = say || function () { };
    var admin = u !== me();
    XWARN[u + '|' + cyc] = '';
    // 두 번째 값(info)은 AI 검증 모션(2026-10-20, C.vx.aiMotion)이 쓴다 — 단계 · 몇 장째 · 지금 읽는 사진 · 방금 읽은 값
    say('사진을 살피는 중…', { phase: 'check' });
    var body = { cycle: cyc }; if (admin) body.username = u;
    return xai({ op: 'status', cycle: cyc, username: admin ? u : undefined }).catch(function () { return {}; }).then(function (st) {
      // 1순위 엔진을 기억하고 판에 알린다(크레딧 소진·차단기면 처음부터 Gemini — 2026-11-03)
      if (C.ai && st && 'engine' in st) { C.ai.keep('expense-ai', st); if (onEng) onEng(C.ai.guess('expense-ai'), 'start'); }
      var unread = Array.isArray(st.unread) ? st.unread : [];
      var total = unread.length, stop = '', last = null, byId = {};
      if (st.ai === false || !total) return { fail: 0 };
      ((ITEMS[itemKey(false, cyc)] || {}).rows || []).forEach(function (it) { byId[String(it.id)] = it; });
      var kindOf = function (id) { var it = byId[String(id)]; return it && it.category ? it.category + ' 영수증' : '영수증'; };
      var label = function (n) { return '사진 ' + Math.min(n + 1, total) + ' / ' + total + ' 읽는 중 · ' + kindOf(unread[Math.min(n, total - 1)]); };
      say(label(0), { phase: 'read', n: 0, N: total, cur: unread[0] });
      return C.vx.pool(unread, 2, function (id) {
        if (stop) return Promise.reject(new Error(stop));
        // 원본 장 줄(scan_path 있음)은 서버가 원본 장을 읽는다 — Claude 를 더 기다린다(page)
        var it0 = byId[String(id)];
        return xai({ op: 'read', item_id: id }, onEng, { page: !!(it0 && it0.scan_path) }).then(function (r) { last = { id: id, r: r }; return r; }, function (e) {
          if (/횟수|한도|429/.test(String(e && e.message)) || (e && e.status === 429)) stop = e.message;
          throw e;
        });
      }, function (n) {
        var rr = last && last.r && (last.r.result || last.r.read), v = rr && rr.amount != null && isFinite(Number(rr.amount)) ? n0(rr.amount) + '원' : '';
        say(n < total ? label(n) : '읽은 값을 비교하는 중…', { phase: 'read', n: n, N: total, cur: n < total ? unread[n] : null, pop: v ? { kind: kindOf(last.id), value: v } : null });
      }).then(function (res) { res.stop = stop; return res; });
    }).then(function (res) {
      say('읽은 값을 입력값과 비교하는 중…', { phase: 'match' });
      return xai({ op: 'run', cycle: cyc, username: admin ? u : undefined }).then(function (j) {
        // 판독 실패·하루 한도는 남겨 두고 마지막 알림(「검증했습니다 — …」)에 이어 붙인다 — 예전엔 곧바로 덮여 몰랐다(2026-10-20 V3 B6)
        XWARN[u + '|' + cyc] = res.stop ? String(res.stop) : res.fail ? '사진 ' + res.fail + '장은 읽지 못했어요. 다시 검증하면 이어서 읽어요.' : '';
        return j.row || null;
      });
    });
  }
  /** AI 검증 모션 재료(2026-10-20) — 이번 기간 경비 줄(날짜·사용처·금액, 여섯 줄)과 사진 있는 영수증. */
  function xMotion(cyc) {
    var rows = ((ITEMS[itemKey(false, cyc)] || {}).rows || []).slice().sort(function (a, b) { return a.date_millis - b.date_millis; });
    var ph = rows.filter(function (it) { return it.photo_path; });
    return { title: 'AI가 영수증을 읽고 있어요', cols: ['날짜', '사용처', '금액(원)', '비교'], N: ph.length, more: Math.max(0, rows.length - 6),
      // 지금 아는 처음 엔진(2026-11-03 — 상태 줄 「Claude가 영수증을 읽고 있어요」, status·사진 판독 때 정해지면 바뀐다)
      eng: C.ai ? C.ai.guess('expense-ai') : null, what: '영수증을 읽고',
      rows: rows.slice(0, 6).map(function (it) { return { id: it.id, date: C.md(it.date_millis), place: it.merchant || it.usage || it.category || '—', amt: n0(it.amount) }; }),
      photos: ph.map(function (it) { return { id: it.id, src: C.photoUrl(it.photo_path), kind: (it.category || '') + ' 영수증' }; }) };
  }
  /** 진행 글(「사진 1 / 3 읽는 중 · 주차 영수증」) — 「 · 」 조각 사이에서만 줄이 바뀌게(C.dn, 폰에서 줄 끝·처음 「·」 없음 — 2026-11-03 AI 상태 줄 작은 글). 글자는 그대로 */
  function xvNoteH(t) { return / · /.test(String(t)) && C.dn ? C.dn(t) : esc(t); }
  function startRun(u) {
    var S = C.state(), cyc = S.CYCKEY, k = vkey(u, cyc), mk = 'x:' + k, M = C.vx.aiMotion;
    if (VRUN.busy) return;
    VRUN = { busy: true, note: '사진을 살피는 중…', who: k };
    if (M) M.begin(mk, xMotion(cyc));
    C.render();
    var p = runVerify(u, cyc, function (t, info) {
      VRUN.note = t;
      if (M) M.step(mk, info);
      var st = C.state();
      if (st.VIEW === 'x_verify' && st.CYCKEY === cyc) {
        var v = document.querySelector('.hero .verdict .xvnote'); if (v) v.innerHTML = xvNoteH(t);
        // 단추에는 짧게 — 엔진 표시 단추(「Claude 검증 중」, 2026-11-03)는 그대로 둔다
        var gl = document.querySelector('[data-xvrun] .gl'); if (gl && !gl.closest('.ai-busy')) gl.textContent = (M && M.short(mk)) || t;
      }
    }, false, function (eng, w) { if (M && M.eng) M.eng(mk, eng, w); });
    VRUN.p = p;
    p.then(function (row) {
      VROWS[k] = row || null; FRESH[k] = sig(u, cyc); setPreviewed(k, false);
      var w = XWARN[u + '|' + cyc] || '';        // 사진 판독 실패·하루 한도는 이 마지막 알림에 이어 붙인다(V3 B6)
      C.toast((row ? '검증했어요(' + C.vx.sumText(row.summary) + ').' : '검증했어요.') + (w ? ' ' + C.endDot(w) : ''), !!w);
      // 응답이 왔다 — 실제 결과(항목이 가리키는 줄)로 경비 줄마다 딱지(80ms 간격) 뒤 결과 화면
      if (row && M) return M.finish(mk, M.chipsFrom((row.result && row.result.items) || [], 'items', function (it) {
        return it.level === 'bad' ? ['불일치', 'bad', 3] : it.level === 'warn' ? ['확인 필요', 'warn', 2] : null;
      }));
    }).catch(function (e) { C.toast(failMsg('검증하지 못했어요', e, '잠시 후 다시 눌러 주세요.'), true); })
      .then(function () { VRUN = { busy: false, note: '', who: '' }; if (M) M.end(mk); C.render(); });
  }
  var LV = { bad: ['불일치', 'bad'], warn: ['확인 필요', 'warn'], info: ['참고', ''] };
  var VITEMS = [];
  function isAiItem(it) { return /^X(0[2-5]|10)/.test(String(it && it.code || '')) || /^X06/.test(String(it && it.code || '')) && /승인번호/.test(String(it.detail || '')); }
  /** 가운뎃점으로 이은 한글 낱말(「이름·사유를」)은 한 덩이로 — 좁은 폭에서 줄 끝에 「·」가 남지 않게(2026-11-02 식비 X07 제목). esc 한 글에 쓴다. */
  function keepDots(h) { return String(h).replace(/[가-힣]{1,12}(?:·[가-힣]{1,12}){1,4}/g, function (m) { return '<span style="white-space:nowrap">' + m + '</span>'; }); }
  function itemsHtml(items, links) {
    if (!items || !items.length) return '<div class="panel"><div class="blank"><div class="ico">' + ic('check', 21) + '</div><div class="t">확인이 필요한 항목이 없어요.</div></div></div>';
    return '<div class="panel vlist">' + items.map(function (it) {
      var lv = LV[it.level] || LV.info, ref = (it.ref && it.ref.items) || (it.refs && it.refs.items) || [];
      var go = '';
      if (links && ref.length && it.level !== 'info') { VITEMS.push(it); go = '<button class="btn sm vgo vfix" data-xvfix="' + (VITEMS.length - 1) + '">바로 수정' + ic('chev', 12) + '</button>'; }
      return '<div class="vitem v-' + esc(it.level) + (isAiItem(it) ? ' v-ai' : '') + '"><span class="st ' + lv[1] + '">' + lv[0] + '</span>' +
        // 설명의 「항목 금액」은 한 덩이(C.keepPairs — 법인카드·운행일지 검증 항목과 같게, 2026-11-03 화면 다듬기)
        '<div class="vb"><div class="vt">' + keepDots(esc(it.title)) + (isAiItem(it) ? ' ' + C.vx.gemBadge() : '') + '</div><div class="vd">' + (C.keepPairs || String)(keepDots(esc(it.detail || ''))) + '</div></div>' + go + '</div>';
    }).join('') + '</div>';
  }
  function openFix(it) {
    var ref = ((it && it.ref && it.ref.items) || (it && it.refs && it.refs.items) || []).map(String);
    var S = C.state(), x = ITEMS[itemKey(false, S.CYCKEY)], rows = ((x && x.rows) || []).filter(function (r) { return ref.indexOf(String(r.id)) >= 0; });
    if (rows.length === 1) { openEdit(rows[0].id); return; }
    if (!rows.length) { C.toast('고칠 줄을 찾지 못했어요. 다시 검증해 주세요.', true); return; }
    C.openPanel('바로 수정 — ' + it.title, '고친 뒤 다시 검증해 주세요.',
      '<div class="anote">' + esc(it.detail || '') + '</div><div class="fixl">' + rows.map(function (r) {
        return '<div class="fixi">' + (r.photo_path ? '<a class="fixph" target="_blank" rel="noopener" aria-label="' + esc(C.md(r.date_millis) + ' ' + (r.category || '') + ' ' + n0(r.amount) + '원 영수증 사진 크게') + '" href="' + esc(C.photoUrl(r.photo_path)) + '"><img alt="" loading="lazy" src="' + esc(C.photoUrl(r.photo_path)) + '"></a>' : '<span class="fixph none">사진 없음</span>') +
          '<div class="fixt"><b>' + C.md(r.date_millis) + ' ' + esc(r.category) + ' ' + n0(r.amount) + '원</b><div class="dim">' + esc([r.merchant, r.usage].filter(Boolean).join(' · ')) + '</div></div>' +
          '<button class="btn sm" data-xedit="' + r.id + '">수정</button></div>';
      }).join('') + '</div>', '<span style="flex:1"></span><button class="btn" data-close>닫기</button>');
  }
  function viewVerify() {
    var S = C.state();
    if (!S.LOADED) return C.head('검증·상신') + C.skeleton();
    if (C.isMulti()) return C.singleOnly('검증·상신', '개인경비 검증');
    var rows = itemsFor(false);
    if (!rows || rows.err) return notReady('검증·상신', rows);
    var u = me(), cyc = S.CYCKEY, k = vkey(u, cyc), a = myX(cyc);
    var locked = a && (a.status === 'submitted' || a.status === 'approved');
    if (locked) return lockedVerify(rows, a);
    var h = head('검증·상신', '깜빡이는 버튼부터 순서대로 눌러 주세요');
    if (VROWS[k] === undefined) { fetchLatest(u, cyc).then(function () { if (C.state().VIEW === 'x_verify') C.render(); }); return h + C.skeleton(); }
    var row = VROWS[k], busy = VRUN.busy && VRUN.who === k;
    var s = (row && row.summary) || {}, items = (row && row.result && row.result.items) || [];
    VITEMS = [];
    // 1순위 AI 엔진을 미리 물어 둔다(1분 기억 — 「검증하기」를 누르면 처음 글부터 Claude·Gemini 가 맞게, 2026-11-03)
    if (C.ai && !VRUN.busy) C.ai.engine('expense-ai');
    var verdict, clean = '';
    if (busy) verdict = '<span class="gemrun">' + C.vx.gemBadge('AI') + '</span><span class="xvnote">' + xvNoteH(VRUN.note || '검증하는 중…') + '</span>';
    else if (!row) verdict = '아직 검증하지 않았어요';
    else if (s.bad) verdict = '맞지 않는 곳이 <em>' + n0(s.bad) + '건</em> 있어요';
    else if (s.warn) { verdict = '확인할 것이 <em>' + n0(s.warn) + '건</em> 있어요'; clean = ' wait'; }
    else { verdict = '<em>이상 없어요</em>'; clean = ' clean'; }
    var seen = previewOk(k), fresh = FRESH[k] != null && FRESH[k] === sig(u, cyc);   // 검증한 뒤 자료가 바뀌었으면(바로 고치기·지우기·올리기) ①부터 다시
    var stage = locked ? 0 : busy || !row || !fresh ? 1 : !seen ? 2 : 3;   // 도는 동안은 ① 도는 중 · ②③ 아직(2026-10-20 V3 B2)
    // 법인차 계정은 미리 보기 전에 제출자를 고른다(2026-12-01 — 단계 카드 위 「제출자」 띠, C.filerBand). 앞 판 driving-app.js 면 예전 그대로
    var fCar = !!(C.isCar && C.filerNow && C.isCar(u)), fNeed = fCar && !C.filerNow('expense');
    // ② 설명 — 법인차 계정은 「먼저 제출자를 골라 주세요.」와 고른 뒤 설명을 한 칸에 겹쳐 높이를 고정(고를 때 아래가 밀리지 않게, C.filerNeed)
    var d2 = row && fresh ? '결재자에게 갈 지출 명세와 영수증을 미리 확인하세요.' : '먼저 검증해 주세요.';
    var d2v = fCar && C.filerNeed ? C.filerNeed(d2, fNeed) : fNeed ? '먼저 제출자를 골라 주세요.' : d2;
    var canSubmit = !a || a.status === 'rejected' || a.status === 'withdrawn';
    // 2026-10-20 디자인 v2: 세 시스템 같은 단계 카드(C.vx.stepCard — 지금 할 단계 단추가 깜빡임, 도는 동안 진행 막대)
    var card = function (n, title, desc, button) { return C.vx.stepCard(n, stage, title, desc, button, { busy: busy && n === 1 }); };
    var mk = 'x:' + k, AM = C.vx.aiMotion;
    var none = !rows.length;
    var steps = locked ? '' : (C.filerBand ? C.filerBand('expense', stage === 2) : '') + '<ol class="vsteps" aria-label="상신 순서">' +
      card(1, '검증하기 ' + C.vx.gemBadge('AI'),
        none ? '먼저 ‘경비 내역’에서 영수증을 올려 주세요.'
          : busy ? 'AI가 영수증 사진을 읽고 입력값과 비교하는 중…'
          : row && fresh ? (C.vx.readDone ? C.vx.readDone(row, XWARN[u + '|' + cyc]) : 'AI가 사진을 읽어 비교했어요. 고친 게 있으면 다시 눌러 주세요.')
          : row ? '먼저 지금 자료로 검증해 주세요. 아래는 지난 검증(' + esc(C.vx.whenText(row.created_at)) + ') 결과예요.'
          : 'AI가 영수증 사진을 읽어 금액, 날짜, 사용처가 입력과 맞는지, 같은 영수증을 두 번 올리지 않았는지 확인해요.',
        C.vx.gemBtn('data-xvrun' + (VRUN.busy || none ? ' disabled' : ''),
          busy ? ((AM && AM.short(mk)) || VRUN.note || 'AI가 읽는 중…') : VRUN.busy ? '다른 검증이 도는 중…' : row && fresh ? '다시 검증하기' : '검증하기',
          busy, ' big' + (stage === 1 && !none ? ' pri' + (busy ? '' : ' cta') : ''), busy && AM && AM.engOf ? AM.engOf(mk) : null)) +
      card(2, 'PDF 미리보기', d2v,
        '<button class="btn big' + (stage === 2 && !fNeed ? ' pri cta' : '') + '" data-xpdf=""' + (row && fresh && !busy && !fNeed ? '' : ' disabled') + '>' + ic('dl', 16) + 'PDF 미리보기</button>') +
      card(3, '상신', !canSubmit ? '이미 상신했어요.' : stage === 3 ? '결재선을 고르고 상신하세요.' : 'PDF 미리보기를 먼저 확인해 주세요.',
        canSubmit ? '<button class="btn big' + (stage === 3 ? ' pri cta' : '') + '" id="btnOpenSubmit" data-kind="expense"' + (stage === 3 && !busy ? '' : ' disabled') + '>' +
          (a && (a.status === 'rejected' || a.status === 'withdrawn') ? '다시 상신' : '상신') + '</button>' : '') + '</ol>';
    h += apprStrip(a);
    // 단계 카드는 제목 바로 아래(P_Verifying) — 그 아래 결과 자리. 검증이 도는 동안은 결과 자리에 AI 검증 모션(응답 뒤 실제 결과로 딱지)
    var moving = busy && AM && AM.on(mk);
    h += steps;
    if (moving) h += AM.html(mk, verdict);
    else h += '<div class="hero fade"><div class="eyebrow"><span class="dot' + (row && !s.bad ? ' ok' : '') + '"></span>' +
      // 「마지막 검증 날짜」·「경비 N건 금액」은 한 덩이씩(법인카드 검증 머리와 같은 꼴 — 2026-11-03 화면 다듬기)
      '<span>' + dnLine([(row ? '마지막 검증 ' + C.vx.whenText(row.created_at) : '검증 전'), '경비 ' + n0(rows.length) + '건 ' + won(sums(rows).all)]) + '</span></div>' +
      '<p class="verdict' + clean + '">' + verdict + '</p>' +
      (row ? '<div class="facts">' + fact('불일치', n0(s.bad), '금액·영수증이 서로 다름', s.bad > 0) + fact('확인 필요', n0(s.warn), '사람이 한 번 봐야 함') +
        fact('참고', n0(s.info), '사용처 다름 등(알림만)') +       // 식비 13,000원(X07)은 2026-11-02 부터 「확인 필요」 — 참고(info)는 사용처 다름(X03)·아직 안 읽음(X00) 등
        '<div class="fact"><div class="k">사진 인식 ' + C.vx.gemBadge() + '</div><div class="v">' + (row.ai ? n0(s.read) + ' / ' + n0(s.receipts) + '<small>장</small>' : '—') + '</div><div class="sub">' + (row.ai ? 'AI가 읽은 영수증' : '규칙으로만 검증(AI 미설정)') + '</div></div></div>' : '') +
      '</div>';
    if (moving) { /* 결과는 응답 뒤에 — 지난 결과를 먼저 보이지 않는다 */ }
    else if (row) {
      var need = items.filter(function (i) { return i.level !== 'info'; }), info = items.filter(function (i) { return i.level === 'info'; });
      h += C.sect('봐야 할 것', need.length ? need.length + '건' : null, '', itemsHtml(need, true));
      if (info.length) h += C.sect('참고', info.length + '건', '', itemsHtml(info));
    } else if (!busy) {
      h += '<div class="panel"><div class="blank"><div class="ico">' + ic('scan', 21) + '</div><div class="t">‘검증하기’를 누르면 이번 기간 경비를 확인해요.</div>' +
        '<div class="d">사진의 금액, 날짜, 상호가 입력과 같은지, 같은 영수증이 두 번 올라가지 않았는지, 사용내역이 비어 있지 않은지 확인해요.<br>' +
        '맞지 않는 곳이 있어도 상신할 수 있고, 결재자에게도 보여요.</div></div></div>';
    }
    h += '<div class="anote">금액은 입력한 값으로만 더해요. AI는 <b>입력값과 다른 곳을 표시</b>만 하고 값을 바꾸지 않아요.</div>';
    return h;
  }
  /** 결재 중·결재 완료 기간의 검증·상신 화면(2026-10-15 화면 정리) — 다시 검증하지 않는다.
   *  상신 때 굳힌 검증 결과(expense_frozen.verify)만 보이고, 문서는 위 결재 띠의 PDF·엑셀 단추로 본다
   *  (예전: 「아직 검증하지 않았습니다」·없는 ① 단추 안내·한 번도 안 한 「다시 검증하기」·띠와 같은 PDF 단추가 또 하나). */
  function lockedVerify(rows, a) {
    var h = head('검증·상신', a.status === 'approved' ? '결재가 끝난 기간이에요' : '결재 중인 기간이에요');
    h += apprStrip(a);
    var f = FZSUM[fzKey(a)], v = f && f.verify, s = (v && v.summary) || {};
    // 잠긴 기간엔 다시 검증하지 않는다 — 굳힌 결과 글에 남은 「다시 검증하면 …」 안내는 떼고 보인다
    var items = ((v && (v.items || (v.result && v.result.items))) || []).map(function (i) {
      return /다시 검증하면/.test(i.detail || '') ? Object.assign({}, i, { detail: String(i.detail).replace(/\s*[—-]?\s*다시 검증하면[^.。]*[.。]?\s*$/, '') }) : i;
    });
    var verdict, clean = '';
    if (f === undefined) verdict = FZFAIL[fzKey(a)] ? '상신 때 검증 결과를 불러오지 못했어요. 잠시 후 다시 열어 주세요.' : '상신 때 검증 결과를 불러오는 중…';
    else if (!v) verdict = '상신 때 검증 결과가 없어요';
    else if (s.bad) verdict = '맞지 않는 곳이 <em>' + n0(s.bad) + '건</em> 있었어요';
    else if (s.warn) { verdict = '확인할 것이 <em>' + n0(s.warn) + '건</em> 있었어요'; clean = ' wait'; }
    else { verdict = '<em>이상 없었어요</em>'; clean = ' clean'; }
    var at = v && (v.ran_at || v.created_at || (f && f.frozen_at));
    h += '<div class="hero fade"><div class="eyebrow"><span class="dot' + (v && !s.bad ? ' ok' : '') + '"></span>' +
      // 날짜·「경비 N건 금액」은 한 덩이 · 두 줄이 되면 덩이 사이에서만(줄 끝 「·」 없음 — 2026-11-03 화면 다듬기, 법인카드 검증 머리와 같은 꼴)
      '<span>' + dnLine(['상신 때 검증 결과'].concat(at ? [C.vx.whenText(at)] : [], ['경비 ' + n0(rows.length) + '건 ' + won(sums(rows).all)])) + '</span></div>' +
      '<p class="verdict' + clean + '">' + verdict + '</p></div>';
    if (v) {
      var need = items.filter(function (i) { return i.level !== 'info'; }), info = items.filter(function (i) { return i.level === 'info'; });
      VITEMS = [];
      h += C.sect('봐야 할 것', need.length ? need.length + '건' : null, '', itemsHtml(need, false));
      if (info.length) h += C.sect('참고', info.length + '건', '', itemsHtml(info));
    }
    h += '<div class="anote">' + (a.status === 'approved' ? '결재가 끝난 기간이라' : '결재 중인 기간이라') + ' 다시 검증하지 않아요. ' +
      '결재 문서는 PDF로 확인하세요.</div>';
    return h;
  }
  /** 상신 창이 「상신」을 누른 직후 부른다 — 검증을 돌려 요약을 돌려준다(실패하면 null, 상신은 막지 않음). */
  function beforeSubmit(onNote) {
    var u = me(), cyc = C.state().CYCKEY, k = vkey(u, cyc);
    var say = function (t) { if (onNote) onNote(String(t).replace(/…\s*/g, ' ').trim()); };
    // ★ 2026-10-08: PDF 미리보기 뒤에 경비가 바뀌었으면(다른 탭·앱에서 올리기·고치기·지우기) 상신을 멈춘다 —
    //   결재자에게 가는 것(서버가 상신 순간의 줄을 굳힌다)이 사용자가 눈으로 본 PDF 와 달라진다.
    //   이 기간 내 경비를 서버에서 다시 받아 미리보기 때의 서명(건수·id·금액·내용)과 맞춰 본다.
    //   다시 받지 못했으면 막지 않는다(검증 실패와 같이 — 상신은 서버가 지킨다).
    var seen = PREV[k] ? PREV[k].sig : null;
    say('경비를 다시 확인하는 중');
    return loadItems(cyc, false, true).then(function (rows) {
      if (rows && seen != null && sig(u, cyc) !== seen) {
        setPreviewed(k, false);
        C.closePanel();
        if (C.state().VIEW !== 'x_verify') C.go('x_verify'); else C.render();
        C.toast('미리보기 후에 경비가 바뀌었어요. PDF를 다시 확인해 주세요.', true);
        return { blocked: true };          // driving-app 상신 흐름이 보내지 않고 멈춘다
      }
      if (VRUN.busy && VRUN.who === k && VRUN.p) { say('검증이 끝나기를 기다리는 중'); return VRUN.p.then(function (r) { return (r && r.summary) || null; }, function () { return null; }); }
      return runVerify(u, cyc, say, true).then(function (row) { VROWS[k] = row || null; return (row && row.summary) || null; }).catch(function () { return null; });
    });
  }

  /* ══════════════════ 문서(PDF · 엑셀) ══════════════════ */
  function docItems(rows) {
    return sortItems(rows.slice()).map(function (it) {
      return { id: it.id, date: C.ymd(it.date_millis), category: CATS.indexOf(it.category) < 0 ? '기타비용' : it.category, merchant: it.merchant || '', amount: Number(it.amount) || 0,
        usage: it.usage || '', note: it.note || '', path: it.photo_path || '' };
    });
  }
  /** fr = 상신 때 굳힌 범위(고정본 문서 — rangeOf). 없으면 지금 규칙. */
  function periodLabel(cyc, fr) { var r = fr || xRangeKey(cyc); return cycName(cyc) + '  (기간 : ' + C.ymd(r.lo) + ' ~ ' + C.ymd(r.hi - 1) + ')'; }
  /** 엑셀 제목 아래 줄 — 「2026년 10월분 (2026-09-20 ~ 2026-10-19)」. */
  function periodText(cyc, fr) { var r = fr || xRangeKey(cyc); return cycName(cyc) + ' (' + C.ymd(r.lo) + ' ~ ' + C.ymd(r.hi - 1) + ')'; }
  /** 상신 전 미리 보기(고정본 아님)의 내 문서면 법인차 계정의 지금 제출자(조직도 줄, 2026-12-01) — 그 밖은 null. */
  function filerOf(u, fz) { return !fz && u === me() && C.filerNow ? C.filerNow('expense') : null; }
  function personOf(u, fz) {
    var fr = filerOf(u, fz);
    if (fr && C.filerPerson) return C.filerPerson(fr);           // 서버가 상신 때 굳히는 사람과 같은 식(설계 §7-16)
    var p = (fz && fz.person) || {}, o = C.orgPath(u), q = C.personOf(u);
    return { name: p.name || q.name || C.nameOf(u), dept: p.dept || [C.orgName(o), o.unit].filter(Boolean).join(' ') || q.dept || '', position: p.position || q.position || '' };
  }
  /** PDF 재료 하나(사람 × 기간). */
  function xDoc(u, cyc, rows, a, fz, verify, mark, docNo) {
    var p = personOf(u, fz), fr = filerOf(u, fz);
    // 결재란 — 세 문서 공통(C.docBoxes · C.boxLabels): 칸 이름은 그 건의 칸 모양(예전 건 v1 · 새 건 v2, 2026-10-14)
    //   담당 칸 — 상신 전(·반려·회수 뒤) 본인 문서면 지금 내 서명(운행일지 boxesOf 와 같게, 2026-10-14). 법인차 계정은 서명 없이 제출자 이름 · 대표이사 칸은 제출자로
    var filed = !!fz, boxes = C.docBoxes(a, p.name, C.liveSign ? C.liveSign(u) : null, fr || u, filed);   // filed — 고정본이면 반려·회수 뒤에도 상신 때 결재란 그대로(2026-10-16 6차)
    var its = docItems(rows);
    // 기간 글 — 고정본이면 상신 때 범위(2026-12-21: 상신 뒤 기간 설정이 바뀌어도 문서 내용과 같은 날짜)
    var fr = fz ? rangeOf(fz.range) : null;
    return {
      meta: { name: p.name, cycleName: cycName(cyc) + ' 개인경비', mark: mark, docNo: docNo },
      person: p, periodLabel: periodLabel(cyc, fr), periodText: periodText(cyc, fr), boxes: boxes, boxLabels: C.boxLabels(a, filed, fr || u), items: its, verify: verify,
      sheets: [{ boxes: boxes, boxLabels: C.boxLabels(a, filed, fr || u) }]   // fillSigns 가 결재란 서명을 여기에 채운다(같은 객체)
    };
  }
  function vOf(v) { return v ? { ranAt: C.vx.whenText(v.ran_at || v.created_at), ai: !!v.ai, summary: v.summary || {}, items: v.items || (v.result && v.result.items) || [] } : null; }
  function showPdf(d, o) {
    return C.vx.makePdf(pdfOpts(d, o)).catch(function () { });
  }
  /** makePdf·buildPdf 재료 — 「결재 문서 PDF」와 결재 카드 미리보기(2026-10-12)가 같이 쓴다. */
  function pdfOpts(d, o) {
    var nImg = d.items.filter(function (i) { return i.path; }).length;
    return {
      doc: { sheets: d.sheets, scans: [], photos: [] }, nImg: nImg, verify: d.verify, title: o.title, sub: o.sub, file: o.file,
      note: o.note, expect: o.expect, expectName: o.expectName, okKey: o.okKey || '', again: !!o.again, okAttr: 'data-xpdfok', meta: d.meta,
      // 명세가 길면 2장 이상 — 실제로 그린 쪽 수(sheetpdf totals[0].pages)로 적는다.
      stat: function (res) { var t = (res && res.totals && res.totals[0]) || {}; return '지출 명세 ' + n0(t.pages || 1) + '장 · ' + n0(d.items.length) + '건'; },
      build: function (lib, loadImage) {
        return window.SheetPdf.buildExpense(d, { PDFLib: lib.PDFLib, fontkit: lib.fontkit, fontRegular: lib.fontRegular, fontBold: lib.fontBold, loadImage: loadImage });
      }
    };
  }
  /** 상신 전 미리보기(지금 자료). 결재 중·완료면 고정본으로. */
  function pdfMine() {
    var S = C.state(), u = me(), cyc = S.CYCKEY, a = myX(cyc);
    if (a && (a.status === 'submitted' || a.status === 'approved')) { pdfFrozen(a.id); return; }
    var x = ITEMS[itemKey(false, cyc)], rows = ((x && x.rows) || []).filter(function (it) { return it.username === u; });
    if (!rows.length) { C.toast('이 기간에 담을 경비가 없어요.', true); return; }
    var k = vkey(u, cyc), go = function () {
      var now = C.vx.whenText(new Date().toISOString());
      var d = xDoc(u, cyc, rows, null, null, vOf(VROWS[k]), 'preview', '상신 전 미리보기 · ' + now + ' 출력');
      showPdf(d, { title: 'PDF 미리보기 — 개인경비', sub: d.person.name + ' · ' + cycName(cyc) + ' (' + xSpanKey(cyc) + ')',
        file: '개인경비_지출명세_' + C.vx.safeName(d.person.name) + '_' + cyc + '_미리보기.pdf',
        expect: sums(rows).all, expectName: '화면 합계', okKey: k, again: !!(a && (a.status === 'rejected' || a.status === 'withdrawn')) });
    };
    if (VROWS[k] === undefined) fetchLatest(u, cyc).then(go); else go();
  }
  var FZ = {}, FZSUM = {}, FZFAIL = {}, FZASK = '';
  var FZWAIT = [];                      // 고정본 요약을 기다리는 쪽(결재 창 다시 그리기)
  function fzFlush() { var w = FZWAIT; FZWAIT = []; w.forEach(function (f) { try { f(); } catch (e) { } }); }
  function fzKey(a) { return a.id + '|' + (a.submitted_at || ''); }
  /** 상신 때 굳힌 기간 범위 { lo, hi }(ms, hi 는 안 듦 — 서버 고정본 data.range). 틀린 값 · 없으면 null. */
  function rangeOf(r) {
    return r && typeof r.lo === 'number' && typeof r.hi === 'number' && isFinite(r.lo) && isFinite(r.hi) && r.hi > r.lo ? { lo: r.lo, hi: r.hi } : null;
  }
  /** 그 결재 건이 상신 때 굳힌 범위 — 고정본(FZ 의 data.range)이나 결재 카드 요약(FZSUM 의 range)에서. 아직 못 받았으면 null. */
  function fzRange(a) { var k = fzKey(a), f = FZ[k] || FZSUM[k]; return f ? rangeOf(f.data ? f.data.range : f.range) : null; }
  /** 결재 문서의 기간 글 「11.20~12.19」 — 상신 때 범위가 있으면 그것(2026-12-21: 상신 뒤 기간 설정이 바뀌어도 문서 내용과 같은 날짜), 없으면 지금 규칙. */
  function docSpan(a) { var r = fzRange(a); return r ? msSpan(r) : xSpanKey(a.cycle); }
  function fetchFrozen(a) {
    var k = fzKey(a);
    if (FZ[k] !== undefined) return Promise.resolve(FZ[k]);
    return rest('/rest/v1/expense_frozen?approval_id=eq.' + encodeURIComponent(a.id) + '&select=*&limit=1')
      .then(function (rows) { FZ[k] = (rows && rows[0]) || null; return FZ[k]; });
  }
  function frozenDoc(a, fz) {
    var data = fz.data || {}, rows = (data.items || []).map(function (it) { return it; });
    var done = a.status === 'approved';
    var mark = done ? '' : a.status === 'submitted' ? 'pending' : a.status === 'rejected' ? 'rejected' : 'withdrawn';
    return xDoc(a.username, a.cycle, rows, a, data, vOf(fz.verify), mark,
      '개인경비 결재 #' + a.id + ' · 상신 ' + C.vx.whenText(fz.frozen_at || a.submitted_at) + (done && a.closed_at ? ' · 완료 ' + C.vx.whenText(a.closed_at) : ''));
  }
  function pdfFrozen(id) {
    var a = apprById(id);
    if (!a) { C.toast('결재 건을 찾지 못했어요.', true); return; }
    fetchFrozen(a).then(function (fz) {
      if (!fz) { C.toast('상신 때 저장한 자료를 찾지 못했어요. 관리자에게 알려 주세요.', true); return; }
      var o = frozenOpts(a, fz);
      if (a.status === 'approved') o.prints = { kind: 'expense', ids: [a.id] };   // 결재 완료본 — 내려받기·열기를 누르면 출력 기록(2026-10-14)
      C.vx.makePdf(o).catch(function () { });
    }).catch(function () { C.toast('결재 문서를 불러오지 못했어요. 잠시 후 다시 해 주세요.', true); });
  }
  function frozenOpts(a, fz) {
    var d = frozenDoc(a, fz), done = a.status === 'approved';
    // 결재 완료본에는 검증 결과 쪽을 붙이지 않는다(2026-10-14 사용자 — 출력물엔 필요 없다). 결재 중 문서에는 그대로 — 결재자가 본다.
    if (done) d = Object.assign({}, d, { verify: null });
    return pdfOpts(d, { title: done ? '결재 완료 문서 — 개인경비' : a.status === 'submitted' ? '결재 문서 — 개인경비' : '상신했던 문서 — 개인경비',
      sub: d.person.name + ' · ' + cycName(a.cycle) + ' (' + docSpan(a) + ')',
      file: '개인경비_지출명세_' + C.vx.safeName(d.person.name) + '_' + a.cycle + ({ '': '_결재완료', pending: '_결재중', rejected: '_반려', withdrawn: '_회수' }[d.meta.mark]) + '.pdf',
      expect: (a.snapshot || {}).cost, expectName: '상신 때 집계한 금액' });
  }
  /** 결재 카드 미리보기(2026-10-12) — 「결재 문서 PDF」와 같은 재료·같은 생성기로 바이트만. */
  function previewBytes(id) {
    var a = apprById(id);
    if (!a) return Promise.reject(new Error('noappr'));
    return fetchFrozen(a).then(function (fz) {
      if (!fz) throw new Error('nofrozen');
      return C.vx.buildPdf(frozenOpts(a, fz)).then(function (res) { return res.bytes; });
    });
  }

  /* ── 엑셀(사용자 양식) ──
     docs/expense/개인경비 지출명세서_양식.xlsx 와 같은 칸: 순번·날짜·사용처·금액·사용내역·비고,
     제목 · 기간 줄 · 결재란 5칸(담당·센터·파트장·팀장·사업부장·대표이사 — 예전 건은 담당·팀장·실장·사업부장·대표이사, 운행일지와 같은 규칙) · 부서·이름 띠,
     <소모품비>·<식비>·<기타비용> 묶음(가운데)마다 줄·소계(SUM), 합계(소계의 합), 별첨 문구. A4 세로, 폭에 맞춤.
     ★ 양식을 엑셀로 인쇄한 모습과 같게(2026-10-08): 열 폭은 양식 그대로(A 3.5 · B 5.75 · C 18.75 · D 20.25 · E 20.25 · F 31.125 · G 22.375 · H 9),
       행 높이 28.5, 띠·합계 파랑(#9BC2E6), 머리글 노랑(#FFFF99)·굴림 12 굵게, 제목 맑은 고딕 22 굵게·밑줄, 칸은 모두 가운데, 소계·묶음은 칠 없음.
     ★ 결재란은 양식 그림 자리(오른쪽 위, 표 오른쪽 끝을 조금 넘는다)에 칸으로 그린다 — 「결 재」 세로 칸 + 5칸(머리 22 · 서명 50, 바깥 굵은 선).
       칸 경계를 만들려고 양식의 F·G·H 열을 잘게 나눴다: F → F(9.5)·G(4.375 「결 재」)·H·I(8.625), G → J·K(8.625)·L(5.125), H → M(3.5)·N(5.5).
       그래서 표의 사용내역은 F:I, 비고는 J:L 를 합쳐 쓰고(폭은 양식과 같다), 결재 칸은 H·I·J·K·L:M 이다. sheetpdf.js 의 PDF 도 같은 자리·크기로 그린다.
     ★ 제목은 B:F 를 합쳐 오른쪽 맞춤 + 들여쓰기 3 — 결재란과 떨어져 끝나 양식처럼 표 가운데쯤에 온다.
     ★ 쪽 나눔은 PDF 와 같은 규칙으로 손수(rowBreaks) — 묶음 머리·소계·합계가 쪽 끝/첫머리에 홀로 남지 않게.
     ★ 소계·합계는 수식을 두고 계산한 값(<v>)도 같이 적는다 — 수식을 계산하지 않는 보기 프로그램에서도 숫자가 보인다.
     ★ 날짜는 진짜 엑셀 날짜(일련번호 + yyyy-mm-dd), 금액은 양식과 같은 회계 서식(0 은 「-」).
     ★ 긴 사용처·사용내역·비고는 줄을 바꿔 다 보이게 하고, 행 높이는 글자 수로 어림해 늘린다(2~6줄).
     ★ 인쇄: 양식과 같은 여백·가로 가운데·폭에 맞춤, 머리글 줄을 쪽마다 되풀이(Print_Titles), 인쇄 영역 A1:N끝. */
  var XL_BD = function (l, r, t, b, diag) {
    var s = function (tag, v) { return v ? '<' + tag + ' style="' + v + '"><color indexed="64"/></' + tag + '>' : '<' + tag + '/>'; };
    return '<border' + (diag ? ' diagonalUp="1"' : '') + '>' + s('left', l) + s('right', r) + s('top', t) + s('bottom', b) +
      (diag ? '<diagonal style="thin"><color indexed="64"/></diagonal>' : '<diagonal/>') + '</border>';
  };
  var XL_XF = function (numFmt, font, fill, border, align) {
    return '<xf numFmtId="' + numFmt + '" fontId="' + font + '" fillId="' + fill + '" borderId="' + border + '"' + (numFmt ? ' applyNumberFormat="1"' : '') +
      ' applyFont="1" applyFill="1" applyBorder="1"' + (align ? ' applyAlignment="1"><alignment ' + align + '/></xf>' : '/>');
  };
  var XL_C = 'horizontal="center" vertical="center"';
  var XL_STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0"/>' +
    '<numFmt numFmtId="165" formatCode="_-* #,##0_-;\\-* #,##0_-;_-* &quot;-&quot;_-;_-@_-"/><numFmt numFmtId="166" formatCode="yyyy\\-mm\\-dd"/></numFmts>' +
    '<fonts count="9"><font><sz val="11"/><name val="맑은 고딕"/></font>' +                    // 0 기본
    '<font><b/><u/><sz val="22"/><name val="맑은 고딕"/></font>' +                              // 1 제목
    '<font><b/><sz val="12"/><name val="맑은 고딕"/></font>' +                                  // 2 띠·합계
    '<font><sz val="12"/><name val="맑은 고딕"/></font>' +                                      // 3 묶음·순번·별첨
    '<font><b/><sz val="12"/><name val="굴림"/></font>' +                                       // 4 머리글
    '<font><sz val="12"/><name val="굴림"/></font>' +                                           // 5 내용
    '<font><sz val="11"/><name val="굴림"/></font>' +                                           // 6 날짜
    '<font><sz val="10"/><name val="맑은 고딕"/></font>' +                                      // 7 결재란
    '<font><sz val="10"/><color rgb="FF595959"/><name val="맑은 고딕"/></font></fonts>' +       // 8 기간 줄
    '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FF9BC2E6"/><bgColor indexed="64"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFFFFF99"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="13">' + [
      XL_BD(), XL_BD('thin', 'thin', 'thin', 'thin'),                                  // 0 없음 · 1 가는 선
      XL_BD('thin', 'thin', 'thin', 'thin', 1),                                        // 2 (예전 빗금 — 쓰지 않음)
      XL_BD('thin', '', 'thin', 'thin'), XL_BD('', '', 'thin', 'thin'), XL_BD('', 'thin', 'thin', 'thin'),   // 3·4·5 띠 왼쪽·가운데·오른쪽(칸 사이 세로줄 없음)
      XL_BD('medium', 'thin', 'medium', 'medium'),                                     // 6 「결 재」
      XL_BD('thin', 'thin', 'medium', 'thin'), XL_BD('thin', 'medium', 'medium', 'thin'),   // 7·8 결재 머리 · 마지막 칸
      XL_BD('thin', 'thin', 'thin', 'medium'), XL_BD('thin', 'medium', 'thin', 'medium'),   // 9·10 서명 자리 · 마지막 칸
      // 결재선에 없는 결재 칸 — 빗금 「/」(왼쪽 아래 → 오른쪽 위). PDF 결재란·사용자 결정(빈칸 빗금 /)과 같다.
      XL_BD('thin', 'thin', 'thin', 'medium', 1), XL_BD('thin', 'medium', 'thin', 'medium', 1)   // 11·12
    ].join('') + '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="28">' + [
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>',                                  // 0
      XL_XF(0, 1, 0, 0, 'horizontal="right" vertical="center" indent="3"'),                     // 1 제목(B:F 오른쪽 맞춤, 결재란과 띄움)
      XL_XF(0, 8, 0, 0, 'horizontal="left" vertical="bottom"'),                                 // 2 기간 줄
      XL_XF(0, 2, 2, 3, 'vertical="center"'),                                                   // 3 띠 왼쪽 끝
      XL_XF(0, 2, 2, 4, 'vertical="center"'),                                                   // 4 띠 가운데
      XL_XF(0, 2, 2, 4, XL_C + ' shrinkToFit="1"'),                                             // 5 띠 글자(F:L)
      XL_XF(0, 2, 2, 5, XL_C + ' shrinkToFit="1"'),                                             // 6 띠 오른쪽 끝
      XL_XF(0, 4, 3, 1, XL_C + ' wrapText="1"'),                                                // 7 머리글
      XL_XF(0, 3, 0, 1, XL_C + ' shrinkToFit="1"'),                                             // 8 묶음 <식비>
      XL_XF(0, 3, 0, 1, XL_C + ' shrinkToFit="1"'),                                             // 9 순번
      XL_XF(166, 6, 0, 1, XL_C + ' shrinkToFit="1"'),                                           // 10 날짜
      XL_XF(0, 6, 0, 1, XL_C + ' shrinkToFit="1"'),                                             // 11 날짜(글자)
      XL_XF(0, 5, 0, 1, XL_C + ' wrapText="1"'),                                                // 12 사용처·사용내역·비고
      XL_XF(165, 5, 0, 1, 'vertical="center" shrinkToFit="1"'),                                 // 13 금액(회계)
      XL_XF(0, 5, 0, 1, XL_C),                                                                  // 14 소계
      XL_XF(0, 5, 0, 1, ''),                                                                    // 15 빈 칸
      XL_XF(0, 2, 2, 1, XL_C),                                                                  // 16 합계
      XL_XF(165, 2, 2, 1, 'vertical="center" shrinkToFit="1"'),                                 // 17 합계 금액
      XL_XF(0, 3, 2, 1, 'vertical="center"'),                                                   // 18 합계 줄 빈 칸
      XL_XF(0, 3, 0, 0, 'vertical="center"'),                                                   // 19 별첨 문구
      XL_XF(0, 7, 0, 6, XL_C + ' wrapText="1"'),                                                // 20 「결 재」
      XL_XF(0, 7, 0, 7, XL_C + ' shrinkToFit="1"'),                                             // 21 결재 머리
      XL_XF(0, 7, 0, 8, XL_C + ' shrinkToFit="1"'),                                             // 22 결재 머리 — 마지막 칸
      XL_XF(0, 7, 0, 9, XL_C + ' wrapText="1"'),                                                // 23 서명 자리
      XL_XF(0, 7, 0, 10, XL_C + ' wrapText="1"'),                                               // 24 서명 자리 — 마지막 칸
      XL_XF(0, 7, 0, 11, XL_C),                                                                 // 25 서명 자리 — 빗금
      XL_XF(0, 7, 0, 12, XL_C),                                                                 // 26 서명 자리 — 빗금, 마지막 칸
      XL_XF(0, 2, 2, 3, 'horizontal="right" vertical="center" indent="1" shrinkToFit="1"')     // 27 띠 글자 — 부서가 길 때(B:L)
    ].join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  /** 'YYYY-MM-DD' → 엑셀 날짜 일련번호(1900 체계). 못 읽으면 null. */
  function xlDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86400e3);
  }
  /** 글자가 칸 폭(엑셀 폭 단위)에서 몇 줄이 될지 어림한다 — 12pt 맑은 고딕, 한글은 약 2.1, 나머지 약 1.1(엑셀로 열어 본 실측에 맞춤). */
  function xlLines(s, width) {
    var per = Math.max(1, width - 0.5);
    return String(s || '').split('\n').reduce(function (n, part) {
      var u = 0;
      Array.from(part).forEach(function (ch) {
        var cp = ch.codePointAt(0);
        u += (cp >= 0x1100 && cp <= 0x11FF) || (cp >= 0x2E80 && cp <= 0xA4CF) || (cp >= 0xAC00 && cp <= 0xD7A3) || (cp >= 0xF900 && cp <= 0xFAFF) || (cp >= 0xFF00 && cp <= 0xFF60) ? 2.1 : 1.1;
      });
      return n + Math.max(1, Math.ceil(u / per));
    }, 0);
  }
  // 양식 열 폭 그대로(F = F~I 31.125, G = J~L 22.375, H = M~N 9). 결재 칸 H·I·J·K·L+M 은 모두 69px(8.625 = 5.125 + 3.5)로 같다.
  var XL_W = { A: 3.5, B: 5.75, C: 18.75, D: 20.25, E: 20.25, F: 9.5, G: 4.375, H: 8.625, I: 8.625, J: 8.625, K: 8.625, L: 5.125, M: 3.5, N: 5.5 };
  var XL_USE = 31.125, XL_NOTE = 22.375;                // 사용내역(F:I) · 비고(J:L) 폭 — 줄 수 어림에 쓴다
  var XL_SHEET = '개인경비';
  /** 엑셀에 쓸 글자 정리 — PDF(sheetpdf clean)처럼: 풀어쓴 한글은 모아 쓰고, 탭·전각 공백·nbsp 는 공백,
   *  보이지 않는 글자(폭 없는 공백·BOM·개체 자리표 U+FFFC/FFFD)는 지운다(엑셀에서 □ 로 보인다). 줄바꿈은 남긴다(칸 안 줄 바꿈). */
  // 줄바꿈(CR·U+2028/2029) → \n, 탭·nbsp·전각 공백 → 공백, 폭 없는 공백 U+200B~200F·BOM·U+FFFC/FFFD → 지움.
  //   특수 글자는 소스에 직접 쓰지 않고 코드 번호로 만든다(편집기가 보이지 않는 글자로 바꾸거나 줄바꿈으로 깨뜨리지 않게).
  var XL_NL = new RegExp('\r\n?|[' + String.fromCharCode(0x2028, 0x2029) + ']', 'g');
  var XL_SP = new RegExp('[\t' + String.fromCharCode(0xA0, 0x3000) + ']', 'g');
  var XL_GONE = new RegExp('[' + String.fromCharCode(0x200B) + '-' + String.fromCharCode(0x200F) + String.fromCharCode(0xFEFF, 0xFFFC, 0xFFFD) + ']', 'g');
  function xlText(v) {
    var s = String(v == null ? '' : v);
    if (s.normalize) s = s.normalize('NFC');
    return s.replace(XL_NL, '\n').replace(XL_SP, ' ').replace(XL_GONE, '');
  }
  // 인쇄 한 쪽에 들어가는 시트 높이(pt) — A4 842pt − 위아래 여백 1cm×2 ≈ 785pt 를 폭 맞춤 배율(시트 폭 786pt → 약 0.74)로 나눈 값 ≈ 1060.
  // 엑셀 배율 반올림·글꼴 차이를 생각해 조금 줄여 잡는다. 이보다 앞에서 우리가 손수 쪽을 나눈다(rowBreaks).
  var XL_PAGE = 1010;
  function xlsxBytes(d) {
    var X = window.Xlsx, cell = function (col, row, s, v, o) {
      var ref = X.colName(col) + row; o = o || {};
      if (o.f) return '<c r="' + ref + '" s="' + s + '"><f>' + X.esc(v) + '</f>' + (o.v != null ? '<v>' + o.v + '</v>' : '') + '</c>';
      if (v == null || v === '') return '<c r="' + ref + '" s="' + s + '"/>';
      if (o.n) return '<c r="' + ref + '" s="' + s + '"><v>' + v + '</v></c>';
      return '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + X.esc(xlText(v)) + '</t></is></c>';
    };
    // 열 번호(0 = A): 순번 B · 날짜 C · 사용처 D · 금액 E · 사용내역 F:I · 비고 J:L · 「결 재」 G · 결재 칸 H·I·J·K·L:M
    var B = 1, C = 2, D = 3, E = 4, F = 5, G = 6, H = 7, I = 8, J = 9, K = 10, L = 11, M = 12, N = 13, rows = '', merges = [], r, c;
    var line = function (rr, ht, cells) { rows += '<row r="' + rr + '"' + (ht ? ' ht="' + ht + '" customHeight="1"' : '') + '>' + cells + '</row>'; };
    var fillRow = function (rr, s, from, to) { var h = ''; for (c = from; c <= to; c++) h += cell(c, rr, s); return h; };
    var ref = function (col, rr) { return X.colName(col) + rr; };
    // 사용내역(F:I) · 비고(J:L) 를 합친 칸
    var useNote = function (rr, s, use, note) { merges.push(ref(F, rr) + ':' + ref(I, rr), ref(J, rr) + ':' + ref(L, rr)); return cell(F, rr, s, use) + fillRow(rr, s, G, I) + cell(J, rr, s, note) + fillRow(rr, s, K, L); };
    // 1~3행: 제목(B2:F3, 오른쪽 맞춤) + 결재란(G2:M3). 4행: 기간 줄(양식에는 없는 줄 — 어느 기간 문서인지 밝힌다).
    // 결재란 칸 이름은 문서 모델이 정한다(d.boxLabels = C.boxLabels(결재 건) — 예전 건 v1 · 새 건 v2, 2026-10-14)
    var BX = d.boxLabels, BXC = [H, I, J, K, L];
    line(1, 6, '');
    line(2, 22, cell(B, 2, 1, '개인경비 지출 명세') + fillRow(2, 1, C, F) + cell(G, 2, 20, '결\n\n재') +
      BX.map(function (b, i) { return cell(BXC[i], 2, 21, b); }).join('') + cell(M, 2, 22));
    line(3, 50, fillRow(3, 1, B, F) + cell(G, 3, 20) + BX.map(function (b, i) {
      var v = d.boxes[b], last = i === 4, s = v ? (last ? 24 : 23) : (last ? 26 : 25);
      return cell(BXC[i], 3, s, !v ? '' : v.name ? v.name + (v.date ? '\n' + v.date : '') : '');
    }).join('') + cell(M, 3, d.boxes['대표이사'] ? 24 : 26));
    merges.push('B2:F3', 'G2:G3', 'L2:M2', 'L3:M3');
    line(4, 40.5, cell(B, 4, 2, d.periodText || '') + fillRow(4, 2, C, F)); merges.push('B4:F4');
    // 5행: 부서·이름 띠 — 파랑 한 줄, 칸 사이 세로줄 없음. 글자는 사용내역·비고(F:L) 위 가운데 굵게(길면 줄여 맞춘다).
    // 부서 이름이 길어 F:L 에 한 줄로 안 들어가면 띠 전체(B:L)를 합쳐 오른쪽 끝에 맞춘다(PDF 와 같다).
    var band = '부서 :  ' + (d.person.dept || '') + '          이름 :  ' + (d.person.name || '');
    if (xlLines(band, XL_USE + XL_NOTE) > 1) {
      line(5, 28.5, cell(B, 5, 27, band) + fillRow(5, 4, C, K) + cell(L, 5, 6));
      merges.push('B5:L5');
    } else {
      line(5, 28.5, cell(B, 5, 3) + fillRow(5, 4, C, E) + cell(F, 5, 5, band) + fillRow(5, 5, G, K) + cell(L, 5, 6));
      merges.push('F5:L5');
    }
    var HEADR = 6;
    line(HEADR, 28.5, cell(B, HEADR, 7, '순번') + cell(C, HEADR, 7, '날 짜') + cell(D, HEADR, 7, '사용처') + cell(E, HEADR, 7, '금액') +
      useNote(HEADR, 7, '사용내역', '비고'));
    r = HEADR + 1;
    // ── 쪽 나눔 — PDF(sheetpdf drawExpense)와 같은 규칙으로 우리가 손수 나눈다(엑셀 자동 나눔에 맡기면 마지막 쪽에 소계·합계만 남는다).
    //   묶음 머리는 첫 줄과 함께(줄이 0~1건이면 소계·합계까지), 묶음 마지막 줄은 소계와 함께, 마지막 소계는 합계·별첨과 함께.
    //   다음 쪽엔 머리글 줄(Print_Titles)이 되풀이되므로 그 높이부터 센다.
    var used = 6 + 22 + 50 + 40.5 + 28.5 + 28.5, brks = [];
    var fit = function (h) { if (used + h > XL_PAGE) { brks.push(r - 1); used = 28.5; } };
    var body = function (ht, cells) { fit(ht); line(r, ht, cells); used += ht; };
    var itemHt = function (it) {
      if (!it) return 28.5;
      // 긴 글은 다 보이게 — 줄 수만큼 늘린다(엑셀 행 높이 상한 409pt 안에서, 24줄).
      var n = Math.min(24, Math.max(xlLines(xlText(it.merchant), XL_W.D), xlLines(xlText(it.usage), XL_USE), xlLines(xlText(it.note), XL_NOTE)));
      return Math.max(28.5, n * 16.5 + 8);
    };
    var FOOT = 28.5 + 17.25;                               // 합계 줄 + 별첨 문구
    var gsx = window.SheetPdf.expenseGroups(d.items);
    var subs = [], total = 0;
    gsx.forEach(function (g, gi) {
      var rowsG = g.list.length ? g.list : [null], tail = 28.5 + (gi === gsx.length - 1 ? FOOT : 0);
      fit(28.5 + itemHt(rowsG[0]) + (rowsG.length <= 1 ? tail : 0));
      body(28.5, cell(B, r, 8, '<' + g.cat + '>') + fillRow(r, 8, C, L)); merges.push('B' + r + ':L' + r); r++;
      var first = r, sum = 0;
      rowsG.forEach(function (it, k) {
        var ht = itemHt(it);
        if (k === rowsG.length - 1) fit(ht + tail);
        if (!it) { body(ht, cell(B, r, 9) + cell(C, r, 10) + cell(D, r, 12) + cell(E, r, 13) + useNote(r, 12)); r++; return; }
        var amt = Math.round(Number(it.amount) || 0), ds = xlDate(it.date);
        sum += amt;
        body(ht, cell(B, r, 9, String(k + 1), { n: 1 }) +
          (ds != null ? cell(C, r, 10, String(ds), { n: 1 }) : cell(C, r, 11, it.date)) + cell(D, r, 12, it.merchant) +
          cell(E, r, 13, String(amt), { n: 1 }) + useNote(r, 12, it.usage, it.note));
        r++;
      });
      total += sum;
      fit(tail);
      body(28.5, cell(B, r, 15) + cell(C, r, 15) + cell(D, r, 14, '소계') + cell(E, r, 13, 'SUM(E' + first + ':E' + (r - 1) + ')', { f: 1, v: sum }) +
        useNote(r, 15));
      subs.push('E' + r); r++;
    });
    fit(FOOT);
    body(28.5, cell(B, r, 16, '합계') + cell(C, r, 16) + cell(D, r, 16) + cell(E, r, 17, subs.join('+'), { f: 1, v: total }) + useNote(r, 18));
    merges.push('B' + r + ':D' + r); r++;
    line(r, 0, cell(B, r, 19, '* 해당 증빙은 명세서 기재순으로 별첨'));
    var cols = Object.keys(XL_W).map(function (Lt, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + XL_W[Lt] + '" customWidth="1"/>'; }).join('');
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="B2:M' + r + '"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="17.25"/><cols>' + cols + '</cols>' +
      '<sheetData>' + rows + '</sheetData><mergeCells count="' + merges.length + '">' + merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' +
      // 양식과 같은 인쇄 설정 — 좌우 여백 0.2cm, 위아래 1cm, 가로 가운데, 폭 1쪽에 맞춤.
      '<printOptions horizontalCentered="1"/><pageMargins left="0.0787" right="0.0787" top="0.3937" bottom="0.3937" header="0.315" footer="0.315"/>' +
      '<pageSetup paperSize="9" fitToWidth="1" fitToHeight="0" orientation="portrait"/>' +
      (brks.length ? '<rowBreaks count="' + brks.length + '" manualBreakCount="' + brks.length + '">' +
        brks.map(function (b) { return '<brk id="' + b + '" max="16383" man="1"/>'; }).join('') + '</rowBreaks>' : '') + '</worksheet>';
    var book = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="' + XL_SHEET + '" sheetId="1" r:id="rId1"/></sheets>' +
      '<definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">\'' + XL_SHEET + '\'!$A$1:$N$' + r + '</definedName>' +
      '<definedName name="_xlnm.Print_Titles" localSheetId="0">\'' + XL_SHEET + '\'!$' + HEADR + ':$' + HEADR + '</definedName></definedNames>' +
      '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>';
    return X.zip([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: book },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', data: XL_STYLES },
      { name: 'xl/worksheets/sheet1.xml', data: sheet }
    ]);
  }
  function xlsxFrozen(id) {
    var a = apprById(id); if (!a) return;
    fetchFrozen(a).then(function (fz) {
      if (!fz) { C.toast('상신 때 저장한 자료를 찾지 못했어요. 관리자에게 알려 주세요.', true); return; }
      var d = frozenDoc(a, fz);
      var sum = d.items.reduce(function (s, it) { return s + it.amount; }, 0), exp = (a.snapshot || {}).cost;
      // 파일 이름 꼬리 — PDF·법인카드와 같은 짝(반려·회수된 건이 「_결재중」으로 나가지 않게, 2026-10-14)
      C.saveBlob(xlsxBytes(d), '개인경비_지출명세_' + C.vx.safeName(d.person.name) + '_' + a.cycle +
        ({ '': '_결재완료', pending: '_결재중', rejected: '_반려', withdrawn: '_회수' }[d.meta.mark]) + '.xlsx');
      if (a.status === 'approved' && C.prints) C.prints.log('expense', a.id, 'xlsx');     // 출력 기록(기다리지 않는다)
      if (exp != null && Math.round(sum) !== Math.round(Number(exp))) C.toast('엑셀 합계 ' + n0(sum) + '원이 상신 때 금액 ' + n0(exp) + '원과 달라요. 관리자에게 알려 주세요.', true);
      else C.toast('엑셀을 다운로드했어요.');
    }).catch(function () { C.toast('결재 문서를 불러오지 못했어요.', true); });
  }

  /* ══════════════════ 결재함 카드 · 결재 요약 ══════════════════ */
  function wantSums(ids, done) {
    var now = Date.now(), need = [];
    (ids || []).forEach(function (id) {
      var a = apprById(id); if (!a) return;
      var k = fzKey(a);
      if (FZSUM[k] !== undefined || (FZFAIL[k] && now - FZFAIL[k] < 30000)) return;
      need.push(a);
    });
    if (!need.length) return;
    if (done) FZWAIT.push(done);          // 다 받으면(실패해도) 알려 준다 — 결재 창(관리자 반려 등)이 「불러오는 중」에 멈추지 않게(2026-10-16 3차)
    var s = need.map(fzKey).join(',');
    if (FZASK === s) return;
    FZASK = s;
    var view = C.state().VIEW;
    // range — 상신 때 기간(data.range 만 · docSpan, 2026-12-21)
    rest('/rest/v1/expense_frozen?approval_id=in.(' + need.map(function (a) { return a.id; }).join(',') + ')&select=approval_id,verify,frozen_at,range:data->range')
      .then(function (rows) {
        var by = {}; (rows || []).forEach(function (x) { by[x.approval_id] = x; });
        need.forEach(function (a) { FZSUM[fzKey(a)] = by[a.id] || null; });
        FZASK = '';
        // 보던 자리 그대로 · 결재함이면 쓰는 중 · 누르는 중에는 맡아 둔다(본체 C.repaintKeep — 그냥 다시 그리면 새 내 차례 카드가 끼며 아래 카드가 밀렸다, 2026-11-25 F2)
        if (C.state().VIEW === view) (C.repaintKeep || C.render)();
        fzFlush();
      }).catch(function () {
        need.forEach(function (a) { FZFAIL[fzKey(a)] = Date.now(); }); FZASK = '';
        if (C.state().VIEW === view) (C.repaintKeep || C.render)();          // 못 받았어도 다시 그린다 — 결재함이 묶기 전에 기다린다(2026-10-20 V3 B7)
        fzFlush();
      });
  }
  /** 구분별 합계 조각 — 「소모품비 ₩X」·「식비 ₩X」·「기타 ₩X」(늘 이 차례). */
  function byParts(sn) {
    var by = sn.by || {};
    return CATS.map(function (c) { var x = by[c] || {}; return c.replace('비용', '') + ' ' + won(x.sum || 0); });
  }
  /** 구분별 합계 한 줄(HTML) — 「구분 금액」 쌍은 덩이째, 줄은 쌍 사이에서만 바뀌고 줄 끝·처음에 「·」가 남지 않는다(C.dnJoin 걸린 구분점 —
   *  법인카드 결재 창과 같은 방법, 2026-11-03 화면 다듬기: 「소모품비 23,000원 · 식비 / 11,000원 · 기타 3,000원」). 글(textContent)은 예전 「A · B」 그대로. 앞 판 본체면 글 그대로. */
  function byHtml(sn) { return dnLine(byParts(sn)); }
  /** 「 · 」로 잇는 짧은 조각(글 그대로 — 여기서 esc)을 한 줄로 — 조각은 덩이째, 줄은 조각 사이에서만 바뀌고 줄 끝·처음에 「·」가 남지 않는다(C.dnJoin). 앞 판 본체면 글 그대로. */
  function dnLine(parts) { return C.dnJoin ? C.dnJoin(parts.map(esc)) : esc(parts.join(' · ')); }
  /** 지금 내가 결재할 차례인 건인가(요약 문구용). */
  function myTurn(a) { var me = (C.state().ME || {}).username; return !!me && (a.steps || []).some(function (s) { return s.seq === a.cur_seq && s.approver === me; }); }
  /** 결재 요약(결재 중) + 검증 딱지 · 문서 단추. 운행일지 apprBrief 와 같은 모양. */
  /** own = 상신한 본인의 이번 달 경비·검증 화면(결재 띠) — 결재자용 요약 표(brief)는 결재함에서만(2026-10-15). */
  function extra(a, own) {
    if (!a) return '';
    var f = FZSUM[fzKey(a)], done = a.status === 'approved', live = a.status === 'submitted' || done;
    var chip = f && f.verify ? '<button class="vchip" data-xfzverify="' + a.id + '" title="상신할 때의 검증 결과 보기">' + C.vx.sumChip(f.verify.summary) + '</button>' : '';
    if (done && C.prints) chip += C.prints.badge('expense', a);         // 출력 딱지(2026-10-14)
    return (own ? '' : brief(a, f)) + '<div class="aext">' + chip + '<span style="flex:1"></span>' +
      '<button class="btn sm" data-xfzpdf="' + a.id + '">' + ic('dl', 13) + 'PDF 다운로드</button>' +
      (done ? '<button class="btn sm" data-xfzxlsx="' + a.id + '">' + ic('dl', 13) + '엑셀 다운로드</button>' : '') + '</div>';
  }
  function brief(a, f) {
    if (!a || a.status !== 'submitted') return '';
    var s = a.snapshot || {};
    if (s.cost == null) return '';
    // 전월 = 이름 달의 앞 달(1월분 → 12월분, 2026-10-20). 12월 추가 기간(12월분 2차)은 견주지 않는다 — 「—」.
    var cost = Number(s.cost) || 0, pkey = prevMonthKey(a.cycle), pm = pkey ? +pkey.slice(5, 7) + '월분' : '';
    var prev = pkey ? (XAPPR || []).filter(function (x) { return x.username === a.username && x.cycle === pkey && (x.status === 'approved' || x.status === 'submitted') && x.snapshot && x.snapshot.cost != null; })[0] : null;
    var cmp, bigJump = false;
    if (prev) {
      var p0 = Number(prev.snapshot.cost) || 0, d = cost - p0, pct = p0 ? Math.round(d / p0 * 100) : null;
      bigJump = p0 > 0 && d > 100000 && pct >= 50;
      cmp = '<div class="abf"><span class="k">전월(' + pm + ') 대비</span><b class="' + (d > 0 ? 'up' : d < 0 ? 'down' : '') + '">' + (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + won(Math.abs(d)) +
        (pct != null && d ? ' <small>(' + (d > 0 ? '+' : '−') + (Math.abs(pct) < 1 ? '1% 미만' : Math.abs(pct) + '%') + ')</small>' : '') + '</b><span class="sub">' + dnLine([pm + ' ' + won(p0), n0(prev.snapshot.n) + '건']) + '</span></div>';
    } else cmp = '<div class="abf"><span class="k">전월 대비</span><b class="dimv">—</b><span class="sub">' + (pkey ? '볼 수 있는 ' + pm + ' 개인경비 결재가 없어요' : '추가 기간은 전월과 비교하지 않아요') + '</span></div>';
    var v = f && f.verify, vs = (v && v.summary) || null;
    var items = ((v && (v.items || (v.result && v.result.items))) || []).filter(function (i) { return i.level === 'bad' || i.level === 'warn'; });
    var checks = [];
    if (vs) {
      // 2026-10-15 2차: 칩 「검증 불일치 N건」은 뺀다 — 띠(판정)와 검증 딱지(알약)에 이미 있다
      if (vs.receipts) checks.push(vs.read >= vs.receipts ? ['ok', 'AI 인식 ' + n0(vs.read) + '/' + n0(vs.receipts) + '장 완료'] : ['warn', 'AI 인식 ' + n0(vs.read) + '/' + n0(vs.receipts) + '장']);
    } else if (f === undefined) { if (!FZFAIL[fzKey(a)]) checks.push(['warn', '검증 결과를 불러오는 중…']); }   // 못 받았으면 그 줄은 없앤다(판정 띠가 말한다)
    else checks.push(['warn', '상신 때 검증 결과가 없어요']);
    // 식비 13,000원 초과(2026-11-02 docs/meal-note/SPEC.md · 고침 1차) — 13,000원 넘는 식비 줄 수(비고에 이름·사유를 적은 줄도 센다, 예전 결재본은 1인 기준으로 센 수).
    //   비고가 된 줄은 문제가 아니라서 경고(warn)가 아니라 참고 딱지(info — 회색, 판정 띠에 세지 않음). 확인 필요는 검증의 X07(비고가 안 된 줄만)이 말한다
    checks.push(s.meal_over ? ['info', '식비 13,000원 초과 ' + n0(s.meal_over) + '건'] : ['ok', '식비 13,000원 초과 없음']);
    if (bigJump) checks.push(['warn', '전월보다 크게 늘었어요']);
    var nBad = (vs && vs.bad ? 1 : 0) + checks.filter(function (c) { return c[0] === 'bad'; }).length,
      nWarn = (vs && vs.warn ? 1 : 0) + checks.filter(function (c) { return c[0] === 'warn'; }).length;
    var asApprover = a.username !== (C.state().ME || {}).username;   // 결재하는 분 — 상신자 할 일(고치세요)은 보이지 않는다
    var verdict = !vs ? ['warn', (f === undefined && FZFAIL[fzKey(a)] ? '상신 때 검증 결과를 불러오지 못했어요' : f === undefined ? '검증 결과를 불러오는 중이에요' : '검증 결과를 아직 받지 못했어요') + '. ‘PDF\u00a0다운로드’로 문서를 열어 확인해 주세요.']
      : nBad ? ['bad', asApprover ? '확인이 필요해요. 문서의 불일치 항목을 보고 결재해 주세요.' : '검증에서 맞지 않는 곳이 있어요. 결재자도 문서에서 같이 봐요.']   // 상신한 본인에게는 본인용 문구(2026-10-16 3차)
      : nWarn ? ['warn', '대체로 정상이에요. ' + C.vx.warnTail(items, vs, asApprover) + '.']
      : ['ok', '금액·검증 모두 이상 없어요.' + (myTurn(a) ? ' 문서를 열지 않고 승인해도 돼요.' : '')];   // 「열지 않고 승인」은 지금 결재할 분에게만
    return '<div class="abrief ' + verdict[0] + '"><div class="abv"><span class="abi">' + (verdict[0] === 'ok' ? '✓' : '!') + '</span><b>' + esc(verdict[1]) + '</b></div>' +
      '<div class="abgrid">' +
      '<div class="abf"><span class="k">청구 금액</span><b>' + won(cost) + '</b><span class="sub">' + byHtml(s) + '</span></div>' +
      '<div class="abf"><span class="k">영수증</span><b>' + n0(s.n) + '<small>장</small></b><span class="sub">' + esc(docSpan(a)) + '</span></div>' +
      cmp +
      '<div class="abf"><span class="k">식비 13,000원 초과</span><b>' + n0(s.meal_over || 0) + '<small>건</small></b><span class="sub">참고(알림만)</span></div>' +
      // 딱지 앞 표시 — ok ✓ · warn·bad ! · 참고(info)는 표시 없이 회색 딱지(.ck 기본 모양)
      '</div><div class="abchk">' + checks.map(function (c) { return '<span class="ck ' + c[0] + '">' + (c[0] === 'ok' ? '✓ ' : c[0] === 'info' ? '' : '! ') + esc(c[1]) + '</span>'; }).join('') + '</div>' +
      (items.length ? '<ul class="abitems">' + items.slice(0, 4).map(function (i) {
        return '<li class="' + i.level + '"><b>' + keepDots(esc(i.title || '')) + '</b>' + (i.detail && !asApprover ? ' — ' + esc(String(i.detail).slice(0, 110)) + (String(i.detail).length > 110 ? '…' : '') : '') + '</li>';
      }).join('') + (items.length > 4 ? '<li class="more">외 ' + n0(items.length - 4) + '건은 ‘검증’ 버튼을 누르면 모두 보여요.</li>' : '') +
        (asApprover ? '<li class="more">수정은 상신자가 해요. 고쳐야 하면 반려하고 사유에 적어 주세요.</li>' : '') + '</ul>' : '') + '</div>';
  }
  function sumHtml(a) {
    var s = a.snapshot || {};
    var kv = function (k, v) { return '<div class="kv"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; };
    if (s.cost == null) return '';
    return kv('기간', esc(cycName(a.cycle)) + ' <span class="dim">(' + esc(docSpan(a)) + ')</span>') +
      kv('구분별', byHtml(s)) +
      // 식비 13,000원 초과 수는 참고(경고 색 없음, 2026-11-02 고침 1차) — 비고가 안 된 줄은 검증의 X07 이 확인 필요로 말한다.
      //   이름 칸(86px)은 「식비」만, 「13,000원 초과」는 값 칸에 — 이름 칸이 두 줄로 갈렸다(고침 2차, 화면 검토 U-L7). 한 줄로 「식비 · 13,000원 초과 N건」
      kv('식비', s.meal_over ? '13,000원 초과 ' + n0(s.meal_over) + '건 <span class="dim">(참고)</span>' : '<span class="dim">13,000원 초과 없음</span>') +
      kv('합계', '<b style="font-size:15px">' + won(s.cost) + '</b> <span class="dim">' + n0(s.n) + '건</span>');
  }

  /* ══════════════════ 관리 — 개인경비 현황 · 전체 내역 · 결재 완료 출력 ══════════════════ */
  function cycAppr() { var k = C.state().CYCKEY; return (XAPPR || []).filter(function (a) { return a.cycle === k; }); }
  function peopleOf(rows) {
    var by = {};
    rows.forEach(function (it) { var x = by[it.username] = by[it.username] || { u: it.username, n: 0, sum: 0, meal: 0 }; x.n++; x.sum += Number(it.amount) || 0; if (mealOver(it)) x.meal++; });
    cycAppr().forEach(function (a) { if (!by[a.username]) by[a.username] = { u: a.username, n: 0, sum: 0, meal: 0 }; });
    return by;
  }
  /** 내 관리 범위 안 사람 · 문서(2026-12-03 scope1203 Task 10) — 결재자로 받은 남의 팀 문서의 사람 · 자리가 「보는 범위」 고를 값에 들지 않게. 앞 판 본체(손잡이 없음)면 거르지 않는다. */
  function inScopeU(u) { return !C.inScope || C.inScope(u); }
  function scopeDocA(a) { return !C.scopeDoc || C.scopeDoc(a); }
  function orgUsers(view) {
    if (ADMIN_X.indexOf(view) < 0) return null;
    var x = ITEMS[itemKey(true, C.state().CYCKEY)];
    var has = Object.keys(peopleOf((x && x.rows) || [])).filter(inScopeU);
    // 직원 현황은 경비가 없는 사람도 명단에 있으므로 「보는 범위」도 등록된 전 직원으로 고른다.
    if (view === 'xa_people') return { label: '등록 직원', list: Object.keys(C.state().USERS || {}).filter(inScopeU).concat(has) };
    // 결재 완료 문서는 그 기간 결재 줄의 제출자 자리도 고를 값에(법인차 문서 — 2026-12-01 설계 §7-17). 앞 판 driving-app.js 는 paths 를 보지 않는다
    if (view === 'xa_final' && C.ownerPaths) return { label: '경비가 있는 사람', list: has, paths: C.ownerPaths(cycAppr().filter(scopeDocA)) };
    return { label: '경비가 있는 사람', list: has };
  }
  function adminRows() {
    var rows = itemsFor(true);
    if (!rows || rows.err || XAPPR === null) return rows || null;
    return rows;
  }
  function viewAdminClose() {
    var S = C.state();
    if (!S.LOADED) return C.head('개인경비 현황') + C.skeleton();
    if (C.isMulti()) return C.singleOnly('개인경비 현황', '개인경비');
    var rows = adminRows();
    if (!rows || rows.err) return notReady('개인경비 현황', rows);
    rows = rows.filter(function (it) { return C.orgMatch(it.username); });
    var by = peopleOf(rows), list = Object.keys(by).filter(function (u) { return C.orgMatch(u); }).map(function (u) { var x = by[u]; x.a = xApprOf(u, S.CYCKEY); return x; });
    var T = sums(rows);
    // 2026-10-15 2차(관리자 메뉴 원칙): 현황은 금액·구분·팀만. 결재 상태 네 칸·챙겨야 할 사람·PDF·관리자 반려·정정 열기는 「결재 완료 출력」에만.
    //   (예전에는 두 화면이 같은 결재 상태 칸과 반려·정정 단추를 되풀이했다 — 군더더기 검토 상 9)
    var h = head('개인경비 현황', '직원별 금액·구분·팀');
    // 챙길 사람 + 팀즈 알림 보내기(2026-10-20 D2 — 운행일지 현황과 같은 조각 C.follow, 서버 approval-act op 'remind' 가 다시 확인).
    //   결재 완료 출력 「챙겨야 할 사람」과 같은 사람: 이번 기간 경비가 있는데 상신 전 · 회수 · 반려. 남은 일은 이 화면이 이미 센 것만(건수·금액·식비 13,000원 초과, 반려면 사유).
    if (C.follow) {
      var lastX = {};
      rows.forEach(function (it) { var ms = Date.parse(it.created_at || '') || Number(it.date_millis) || 0; if (ms > (lastX[it.username] || 0)) lastX[it.username] = ms; });
      h += '<div class="d2grid">' + C.follow('expense', S.CYCKEY, list.filter(function (x) {
        // 「이번 기간 내역 없음」 효력이 있는 사람은 회수·반려여도 뺀다(2026-11-02 SPEC §5 — 서버 remind 도 「이 기간 자료 없음」으로 건너뛴다)
        if (C.noneEffective && C.noneEffective('expense', x.u, S.CYCKEY, x.n, x.a ? x.a.status : '')) return false;
        return (!x.a && x.n > 0) || (x.a && (x.a.status === 'rejected' || x.a.status === 'withdrawn'));
      }).map(function (x) {
        var a = x.a, st = !a ? 'none' : a.status, rs = st === 'rejected' ? (a.steps || []).filter(function (s) { return s && s.result === 'rejected'; })[0] : null;
        // a = 그 문서(챙길 사람 「반려 사유:」 칸의 부른 이름 — 본체 C.follow, 2026-12-01)
        return { u: x.u, st: st, a: a, last: Math.max(lastX[x.u] || 0, a ? (Date.parse(a.closed_at || a.updated_at || '') || 0) : 0),
          left: st === 'rejected' ? '반려 사유: ' + (rs && rs.comment ? String(rs.comment).replace(/\s+/g, ' ') : '(사유 없음)')
            : (st === 'withdrawn' ? '회수됨 · ' : '') + '경비 ' + n0(x.n) + '건 · ' + won(x.sum) + (x.meal ? ' · 식비 13,000원 초과 ' + n0(x.meal) + '건' : '') };
      }), { wide: true, none: '이 기간 경비가 있는 사람은 모두 상신했어요' }) + '</div>';
    }
    h += '<div class="hero fade"><div class="eyebrow"><span class="dot ok"></span>경비가 있는 ' + n0(list.length) + '명 · ' + n0(T.n) + '건</div>' +
      '<p class="verdict">' + won(T.all) + '</p>' +
      '<div class="facts">' + CATS.map(function (c) { return fact(c, won(T.by[c].sum), n0(T.by[c].n) + '건'); }).join('') +
      fact('식비 13,000원 초과', n0(T.meal) + '<small>건</small>', '참고(알림만)') + '</div></div>';   // 참고 수 — 경고 색 없음(2026-11-02 고침 1차)
    // 팀별 합계 카드 — 누르면 그 팀으로 좁힌다(운행일지 관리와 같은 모양)
    var tb = {}, tl = [], byUnit = false;
    list.forEach(function (x) {
      var p = C.orgPath(x.u), k = p.div + '|' + p.team;
      if (!tb[k]) { tb[k] = { p: p, n: 0, sum: 0, cnt: 0 }; tl.push(tb[k]); }
      tb[k].n++; tb[k].sum += x.sum; tb[k].cnt += x.n;
    });
    if (tl.length > 1 && !byUnit) {
      var max = tl.reduce(function (m, g) { return Math.max(m, g.sum); }, 1);
      tl.sort(function (a, b) { return b.sum - a.sum; });
      // 팀이 셋 이하면 표 줄, 막대 = 전체의 N%(2026-10-19 사용성 2차 #13 — 운행일지 관리와 같은 C.teamBars)
      h += '<section class="sect">' + (C.teamBars ? C.teamBars(tl.map(function (g) {
        return { attr: ' data-orgteam="' + esc(g.p.div + '|' + g.p.team) + '"', label: C.orgName(g.p), sub: g.p.div || '', value: g.sum, meta: n0(g.n) + '명 · ' + n0(g.cnt) + '건' };
      })) : '<div class="tcards">' + tl.map(function (g) {
        return '<button class="tcard" data-orgteam="' + esc(g.p.div + '|' + g.p.team) + '"><span class="tl">' + esc(C.orgName(g.p)) + '</span><span class="ts">' + esc(g.p.div || '') + '</span>' +
          '<span class="tv">' + won(g.sum) + '</span><span class="tbar"><i style="width:' + Math.max(3, Math.round(g.sum / max * 100)) + '%"></i></span>' +
          '<span class="tm">' + n0(g.n) + '명 · ' + n0(g.cnt) + '건</span></button>';
      }).join('') + '</div>') + '</section>';
    }
    list.sort(function (x, y) { return y.sum - x.sum; });
    // 폰·태블릿(≤820)은 사람마다 한 덩이(rcard) — 가로 스크롤 표라 금액 칸이 화면 밖에 있었다(2026-10-28 로봇)
    h += C.sect('직원별', n0(list.length) + '명', '', list.length ? '<div class="panel"><div class="scroll" data-rows><table class="rcard"><thead><tr><th>파트·센터</th><th>이름</th>' +
      // 표 머리는 짧게 「식비 초과」(전체 이름은 title) — 긴 머리가 좁은 폭에서 다른 칸 너비를 눌렀다(2026-11-02 고침 1차)
      '<th class="n">건수</th><th class="n">금액</th><th class="n" title="식비 13,000원 초과">식비 초과</th><th></th></tr></thead><tbody>' +
      C.orgGroups(list, function (x) { return x.u; }, true).map(function (g) {
        return C.orgGroupRow(g, 6, '합계 <b>' + won(g.list.reduce(function (s, x) { return s + x.sum; }, 0)) + '</b>') + g.list.map(function (x) {
          return '<tr>' + C.orgCell(x.u, true) + '<td><span class="lead">' + esc(C.nameOf(x.u)) + '</span></td><td class="n" data-l="건수">' + n0(x.n) + '</td>' +
            // 식비 13,000원 초과 수는 참고 — 경고 색 없이 숫자만(2026-11-02 고침 1차), 다른 숫자 칸처럼 오른쪽 맞춤(고침 2차 — 「37,000 1건」처럼 붙어 읽혔다)
            '<td class="n total" data-l="금액">' + n0(x.sum) + '</td><td' + (x.meal ? ' class="n" data-l="식비 초과" data-xmealn>' + n0(x.meal) + '건' : ' class="n rnone"><span class="dim">—</span>') + '</td>' +
            '<td class="n rbtn" style="white-space:nowrap">' +
            (x.n ? '<button class="btn sm" data-xperson="' + esc(x.u) + '">내역</button>' : '') + '</td></tr>';
        }).join('');
      }).join('') + '</tbody></table></div></div>' : (C.scopeBlank || C.blank)('이 기간에 경비가 있는 사람이 없어요.', null, 'users'));
    h += '<div class="anote">결재 상태, 결재 완료 문서 다운로드, 관리자 반려, 정정 열기는 ‘결재 완료 문서’에 있어요.</div>';
    return h;
  }
  /** 직원 현황(개인경비) — 등록된 모든 직원의 이번 기간 경비. 운행일지 직원 현황(운행·거리·유지비)과 따로 둔다(2026-10-08).
   *  운전을 안 하는 직원도 개인경비는 쓰므로 uses_driving 으로 거르지 않는다. */
  function viewAdminPeople() {
    var S = C.state();
    if (!S.LOADED) return C.head('직원 현황') + C.skeleton();
    if (C.isMulti()) return C.singleOnly('직원 현황', '개인경비');
    var rows = adminRows();
    if (!rows || rows.err) return notReady('직원 현황', rows);
    var users = Object.keys(S.USERS || {}).filter(function (u) { return C.orgMatch(u); });
    var mine = {};
    rows.forEach(function (it) { if (C.orgMatch(it.username)) (mine[it.username] = mine[it.username] || []).push(it); });
    Object.keys(mine).forEach(function (u) { if (users.indexOf(u) < 0) users.push(u); });   // 명단에 없지만 경비가 있는 사람도 빠뜨리지 않는다
    var list = users.map(function (u) { var s = sums(mine[u] || []); s.u = u; s.a = xApprOf(u, S.CYCKEY); return s; });
    // 「이번 기간 내역 없음」(2026-11-02 SPEC §5 — 운행일지 직원 현황과 같은 나눔): 경비 0건이고 효력이 있는 사람은 「없음 표시」로 따로, 「경비 없음」은 표시도 없는 사람만
    var marked = function (x) { return !x.n && !!C.noneEffective && C.noneEffective('expense', x.u, S.CYCKEY, x.n, x.a ? x.a.status : ''); };
    var mk = list.filter(marked).length, has = list.filter(function (x) { return x.n; }).length, none = list.length - has - mk;
    var scope = C.orgScopeName ? C.orgScopeName() : '';
    var h = head('직원 현황', n0(list.length) + '명' + (scope ? ' · ' + esc(scope) : ''));
    h += '<div class="hero fade"><div class="eyebrow"><span class="dot"></span>이번 기간 개인경비</div>' +
      '<p class="verdict">' + (has ? '<em>' + n0(has) + '명</em>이 경비를 올렸어요' : '<em>아직 올린 경비가 없어요</em>') + '</p>' +
      // 칸 넷(f4) — 태블릿(601~900)에서도 한 줄(2026-11-02 화면 검토 L3, 운행일지 직원 현황과 같다)
      '<div class="facts f4">' + fact('등록 인원', n0(list.length) + '<small>명</small>') + fact('경비 있음', n0(has) + '<small>명</small>') +
      fact('경비 없음', n0(none) + '<small>명</small>') + fact('없음 표시', n0(mk) + '<small>명</small>') + '</div></div>';
    list.sort(function (x, y) { return y.all - x.all; });
    h += C.sect('명단', n0(list.length) + '명', '', list.length ? '<div class="panel"><div class="scroll" data-rows><table><thead><tr><th>파트·센터</th><th>이름</th><th>직급</th>' +
      // 건수 칸은 폭을 정해 둔다(nmcol) — 「없음 표시」 딱지가 생겨도 표 칸 너비가 다시 나뉘지 않게(2026-11-02 화면 검토 L5)
      // 「식비 초과」 머리는 짧게(전체 이름은 title) — 긴 머리가 390 에서 건수 칸(nmcol)을 눌러 「없음 표시」가 생기면 칸 너비가 다시 나뉘었다(2026-11-02 고침 1차)
      '<th class="n nmcol">건수</th><th class="n">합계</th>' + CATS.map(function (c) { return '<th class="n">' + c + '</th>'; }).join('') + '<th class="n" title="식비 13,000원 초과">식비 초과</th><th>결재</th></tr></thead><tbody>' +
      C.orgGroups(list, function (x) { return x.u; }, true).map(function (g) {
        var gn = g.list.filter(function (x) { return x.n; }).length, gm = g.list.filter(marked).length;
        return C.orgGroupRow(g, 10, '경비 있음 ' + n0(gn) + '명' + (gm ? ' · 없음 표시 ' + n0(gm) + '명' : '') + ' · 합계 <b>' + won(g.list.reduce(function (s, x) { return s + x.all; }, 0)) + '</b>') + g.list.map(function (x) {
          var u = S.USERS[x.u] || {}, nm = marked(x);                   // 건수 칸 — 효력이 있으면 0 대신 딱지
          return '<tr' + (x.n ? ' class="clk" tabindex="0" data-xperson="' + esc(x.u) + '"' : '') + '>' + C.orgCell(x.u, true) +
            '<td><span class="lead">' + esc(C.nameOf(x.u)) + '</span></td><td class="dim">' + esc(u.position || '—') + '</td>' +
            '<td class="n' + (x.n || nm ? '' : ' dim') + '">' + (nm ? '<span class="st dim" data-nonechip>없음 표시</span>' : n0(x.n)) + '</td>' +
            '<td class="n total">' + (x.all ? n0(x.all) : '—') + '</td>' +
            CATS.map(function (c) { return '<td class="n">' + (x.by[c].sum ? n0(x.by[c].sum) : '—') + '</td>'; }).join('') +
            // 식비 13,000원 초과 수는 참고 — 경고 색 없이 숫자만(2026-11-02 고침 1차), 다른 숫자 칸처럼 오른쪽 맞춤(고침 2차)
            '<td class="n"' + (x.meal ? ' data-xmealn>' + n0(x.meal) + '건' : '><span class="dim">—</span>') + '</td>' +
            '<td>' + (x.a ? stChip(x.a) : (x.n ? '<span class="st warn">상신 전</span>' : '<span class="dim">—</span>')) + '</td></tr>';
        }).join('');
      }).join('') + '</tbody></table></div></div>' : C.blank('보는 범위에 직원이 없어요.', null, 'users'));
    // 운행 · 거리 · 비용은 운행일지 현황(a_status) 오른쪽 칸 — 운행일지 관리자 누구나 연다(사람 탭은 권한 관리자만, 2026-12-09)
    h += '<div class="anote">줄을 누르면 전체 내역에서 그 사람의 경비 내역이 열려요. 운행, 거리, 차량 유지비는 운행일지 현황에서 그 사람을 누르면 보여요.</div>';
    return h;
  }
  var XL = { cat: 'all', who: '', meal: false };
  function listFiltered(rows) {
    return rows.filter(function (it) {
      if (!C.orgMatch(it.username)) return false;
      if (XL.cat !== 'all' && (CATS.indexOf(it.category) < 0 ? '기타비용' : it.category) !== XL.cat) return false;
      if (XL.who && it.username !== XL.who) return false;
      if (XL.meal && !mealOver(it)) return false;
      return true;
    });
  }
  /** 「전체 내역」의 긴 글 칸 — 자리가 모자랄 때만 표가 줄일 수 있는 한 줄(CSS .xln · 빈 글은 빈칸 그대로) */
  function xln(s) { return s ? '<span class="xln">' + esc(s) + '</span>' : ''; }
  function viewAdminList() {
    var S = C.state();
    if (!S.LOADED) return C.head('개인경비 전체 내역') + C.skeleton();
    if (C.isMulti()) return C.singleOnly('개인경비 전체 내역', '개인경비');
    var all = adminRows();
    if (!all || all.err) return notReady('개인경비 전체 내역', all);
    var scoped = all.filter(function (it) { return C.orgMatch(it.username); });
    var rows = listFiltered(all);
    var h = head('개인경비 전체 내역', '영수증 한 장이 한 줄');
    var cnt = function (c) { return scoped.filter(function (it) { return c === 'all' || (CATS.indexOf(it.category) < 0 ? '기타비용' : it.category) === c; }).length; };
    var who = {}; scoped.forEach(function (it) { who[it.username] = 1; });
    var whoOpts = Object.keys(who).sort(function (a, b) { return C.nameOf(a).localeCompare(C.nameOf(b), 'ko'); });
    if (XL.who && !who[XL.who]) XL.who = '';
    h += '<div class="fbar"><div class="seg">' + ['all'].concat(CATS).map(function (c) {
      return '<button class="' + (XL.cat === c ? 'on' : '') + '" aria-pressed="' + (XL.cat === c) + '" data-xcat="' + c + '">' + (c === 'all' ? '전체' : c) + ' <span class="c">' + n0(cnt(c)) + '</span></button>';
    }).join('') + '</div>' +
      '<label class="field"><select id="xWho" aria-label="사람"><option value="">사람 전체</option>' + whoOpts.map(function (u) { return '<option value="' + esc(u) + '"' + (XL.who === u ? ' selected' : '') + '>' + esc(C.nameOf(u)) + '</option>'; }).join('') + '</select></label>' +
      // 「식비 초과만」 = 13,000원 넘는 식비 줄(2026-11-02 — 예전 「식비 기준 초과만」은 1인 13,000원). 비고(이름·사유)는 표의 비고 칸에 보인다.
      //   단추 글은 표 머리와 같은 「식비 초과」(전체 뜻은 title) — 「식비 13,000원 초과만」은 390 에서 도구 줄을 한 줄 늘렸다(화면 검토 U-L6, 102 → 154px)
      '<button class="btn sm' + (XL.meal ? ' pri' : '') + '" data-xmeal aria-pressed="' + XL.meal + '" title="13,000원이 넘는 식비 줄만 봐요">식비 초과만 ' + n0(scoped.filter(mealOver).length) + '</button>' +
      '<span style="flex:1"></span><button class="btn sm" data-xcsv>' + ic('dl', 13) + '목록 CSV</button></div>';
    var total = rows.reduce(function (s, it) { return s + (Number(it.amount) || 0); }, 0);
    var sorted = rows.slice().sort(function (a, b) { return Number(a.date_millis) - Number(b.date_millis) || a.id - b.id; });
    var xall = C.listPhoneRow ? ' xall' : '';       // 휴대폰 · 태블릿 세 줄 — 배포 직후 앞 판 본체와 잠깐 섞이면 예전 꼴 그대로
    h += C.sect('내역', n0(rows.length) + '건 · ' + won(total), '', rows.length ? '<div class="panel rpin"><div class="scroll tall" data-rows><table class="xtab' + xall + '"><thead><tr>' +
      '<th>날짜</th><th>파트·센터</th><th>이름</th><th>구분</th><th>사용처</th><th class="n">금액</th><th>사용내역</th><th>비고</th><th>사진</th></tr></thead><tbody>' +
      C.orgGroups(sorted, function (it) { return it.username; }).map(function (g) {
        return C.orgGroupRow(g, 9, n0(g.list.length) + '건 · 합계 <b>' + won(g.list.reduce(function (s, it) { return s + (Number(it.amount) || 0); }, 0)) + '</b>').replace(/<span class="on">[^<]*<\/span>/, '') + g.list.map(function (it) {
          // 옅은 바탕은 비고(이름·사유)가 안 된 13,000원 넘는 식비 줄만(검증 X07 과 같은 줄) — 「13,000원 초과」 딱지는 회색 참고(2026-11-02 고침 1차)
          return '<tr' + (mealNeedsNote(it) ? ' class="xover"' : '') + '><td><span class="lead">' + C.md(it.date_millis) + '</span>' +
            // 휴대폰 · 태블릿(900 이하)은 첫 칸 안의 세 줄만 보인다 — 옆 칸들의 글을 하나도 빼지 않고 넘긴다(2026-12-24)
            (xall && C.listPhoneRow({ key: 'x' + it.id, user: it.username, amt: it.amount, day: C.md(it.date_millis), shop: it.merchant,
              tags: mealTag(it) + '<span class="kind">' + esc(it.category) + '</span>', use: it.usage, note: it.note, end: photoLink(it) })) + '</td>' + C.orgCell(it.username, true) +
            '<td class="xwho" title="' + esc(C.nameOf(it.username)) + '">' + esc(C.nameOf(it.username)) + '</td><td><span class="kind">' + esc(it.category) + '</span></td>' +
            '<td class="el" title="' + esc(it.merchant || '') + '">' + xln(it.merchant || '—') + '</td><td class="n total"><span class="xamt">' + n0(it.amount) + '</span>' + (mealOver(it) ? '<div class="xmealw">' + mealTag(it) + '</div>' : '') + '</td>' +
            '<td class="el xuse" title="' + esc(it.usage || '') + '">' + xln(it.usage) + '</td><td class="el dim xnote" title="' + esc(it.note || '') + '">' + xln(it.note) + '</td><td class="xph" style="white-space:nowrap">' + photoLink(it) + '</td></tr>';
        }).join('');
      }).join('') + '</tbody><tfoot><tr><td colspan="5">보이는 ' + n0(rows.length) + '건 합계</td><td class="n total">' + n0(total) + '</td><td colspan="3"></td></tr></tfoot></table></div></div>'
      : '<div class="panel"><div class="blank"><div class="t">조건에 맞는 경비가 없어요.</div><div style="margin-top:12px"><button class="btn sm" data-xclear>조건 초기화</button></div></div></div>');
    return h;
  }
  /** CSV — 엑셀에서 바로 열리게 BOM. 글자 칸이 = + - @ 탭·CR 로 시작하면 ' 를 붙여 수식으로 실행되지 않게 한다. */
  function csvText(rows) {
    var NL = String.fromCharCode(13, 10);
    var q = function (v) {
      if (typeof v === 'number') return String(v);
      var s = String(v == null ? '' : v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return String.fromCharCode(0xFEFF) + rows.map(function (r) { return r.map(q).join(','); }).join(NL) + NL;
  }
  function scopeSuffix() { var s = C.orgScopeName ? C.orgScopeName() : ''; return s ? '_' + s.replace(/[\\/:*?"<>|\s]+/g, '') : ''; }
  function listCsv() {
    var S = C.state(), x = ITEMS[itemKey(true, S.CYCKEY)], rows = listFiltered((x && x.rows) || []);
    // 「식비 1인 금액」 칸은 뺐다(2026-11-02 docs/meal-note/SPEC.md §4 — 인원을 세지 않는다). 「식비 13,000원 초과」 = 13,000원 넘는 식비 줄(mealOver)
    var out = [['날짜', '이름', '아이디', '소속', '구분', '사용처', '금액', '사용내역', '비고', '식비 13,000원 초과']];
    rows.slice().sort(function (a, b) { return a.date_millis - b.date_millis; }).forEach(function (it) {
      var op = C.orgPath(it.username), mo = mealOver(it);
      out.push([C.ymd(it.date_millis), C.nameOf(it.username), it.username, [C.orgName(op), op.unit].filter(Boolean).join(' · '), it.category, it.merchant || '',
        Number(it.amount) || 0, it.usage || '', it.note || '', mo ? '초과' : '']);
    });
    out.push(['합계', '', '', '', '', '', rows.reduce(function (s, it) { return s + (Number(it.amount) || 0); }, 0), '', '', '']);
    C.saveBlob(new TextEncoder().encode(csvText(out)), '개인경비_내역_' + S.CYCKEY + scopeSuffix() + '.csv');
    C.toast('경비 ' + n0(rows.length) + '건을 CSV로 다운로드했어요.');
  }
  var FINSEL = {}, FINJOB = null;
  // 고르기 · 이 팀 모두 고르기 · 이름으로 찾기는 다시 그리지 않고 그 자리에서(C.fin — 운행일지 결재 완료 출력과 같게, 2026-10-23).
  //   FINSEL 은 기간을 바꾸면 새 객체가 된다(onCycle) — 그래서 고른 것은 함수로 넘긴다.
  //   C.fin 이 없는 앞 판 driving-app.js 와 섞여 실려도(배포 직후 캐시) 죽지 않게 — 그때는 예전 그대로(finOld, 아래 change 처리기).
  var FIN = C.fin || finOld();
  // each · pdf — 시안 B 각각 받기(2026-12-03): 본체가 고른 문서를 하나씩 pdfEach 로 만들어 따로 받는다(앞 판 본체는 모르는 칸이라 무시)
  FIN.reg('expense', { sel: function () { return FINSEL; }, busy: function () { return !!FINJOB; }, each: true, pdf: function (id) { return pdfEach(id); }, ok: function (id) { var a = apprById(id); return !!a && a.status === 'approved'; }, });
  function finOld() {
    var nil = function () { return ''; };
    return { old: true, reg: nil, row: nil, box: nil, all: nil, grp: nil, bar: nil, none: nil, fileTag: nil, sync: nil, match: function () { return true; },
      order: function (l, gu) { return { list: l.slice().sort(function (x, y) { return C.nameOf(gu(x)).localeCompare(C.nameOf(gu(y)), 'ko'); }), team: '' }; } };
  }
  /** 결재 완료 출력 표의 날짜 — 「10.14 15:20」(한국시간, 2026-10-20 AU6-M3 — 「완료 2026-10-14 15:20」은 1280 에서 표를 넘쳤다). */
  function finWhen(iso) { var ms = Date.parse(iso); return isFinite(ms) ? C.md(ms) + ' ' + C.hm(ms) : ''; }
  /** 결재 중 표 「현재 결재자」 — 「이름 직책 (칸)」의 괄호 안은 한 덩이(줄은 칸 이름 앞에서만 — 법인카드 결재 중 표 curStepHtml 과 같다, 2026-11-03 화면 다듬기). */
  function curStepHtml(s) {
    if (!s || !s.approver) return '—';
    var w = C.stepText(s), i = w.lastIndexOf(' (');
    return i < 0 ? esc(w) : esc(w.slice(0, i)) + ' <span style="white-space:nowrap">' + esc(w.slice(i + 1)) + '</span>';
  }
  /* ── 개인경비 결재 완료 문서 — 시안 B 팀 카드(2026-12-03 관리자 선택, 운행일지 viewFinal 과 같은 모양) ──
     본체가 앞 판(C.fin.board 없음 — 배포 직후 캐시)이면 예전 화면(viewAdminFinalOld) 그대로. */
  function viewAdminFinal() { return C.fin && C.fin.board ? viewAdminFinalB() : viewAdminFinalOld(); }
  /** 각각 받기 한 건 — 줄 「PDF 다운로드」(pdfFrozen → C.vx.makePdf)와 같은 재료(frozenOpts)·같은 생성기(C.vx.buildPdf)·같은 파일 이름. */
  function pdfEach(id) {
    var a = apprById(id);
    if (!a) return Promise.reject(new Error('결재 건을 찾지 못했어요'));
    return fetchFrozen(a).then(function (fz) {
      if (!fz) throw new Error('상신 때 저장한 자료를 찾지 못했어요');
      var o = frozenOpts(a, fz);
      return C.vx.buildPdf(o).then(function (res) { return { bytes: res.bytes, file: o.file, expect: o.expect, res: res }; });
    });
  }
  function viewAdminFinalB() {
    var S = C.state();
    if (!S.LOADED) return C.head('개인경비 결재 완료 문서') + C.skeleton();
    if (C.isMulti()) return C.singleOnly('개인경비 결재 완료 문서', '결재 완료 문서');
    var all = adminRows();
    if (!all || all.err) return notReady('개인경비 결재 완료 문서', all);
    var P = finPeople(all), done = P.done, going = P.going, back = P.back, by = P.by, notYet = P.notYet;
    var total = done.reduce(function (s, a) { return s + (Number((a.snapshot || {}).cost) || 0); }, 0);
    var ok = {}; done.forEach(function (a) { ok[a.id] = 1; });
    Object.keys(FINSEL).forEach(function (k) { if (!ok[k]) delete FINSEL[k]; });
    var shown = C.prints ? done.filter(function (a) { return C.prints.keep('expense', a); }) : done;
    var nRej = back.filter(function (a) { return a.status === 'rejected'; }).length, nWd = back.length - nRej;
    var prt = C.fin.printed ? C.fin.printed('expense', done) : null;
    var h = head('개인경비 결재 완료 문서', '결재가 끝난 지출결의를 팀마다 모아 출력해요');
    h += '<div class="hero fade"><div class="eyebrow"><span class="dot' + (done.length && !going.length && !notYet.length ? ' ok' : '') + '"></span>' + esc(cycName(S.CYCKEY)) + ' · ' + esc(xSpanKey(S.CYCKEY)) + '</div>' +
      '<p class="verdict">결재 완료 <em>' + n0(done.length) + '명</em> · ' + won(total) + '</p><div class="facts">' +
      fact('결재 중', n0(going.length) + '<small>명</small>', '결재자 차례를 기다리는 중', going.length > 0) +
      fact('반려', n0(nRej) + '<small>명</small>', '고쳐서 다시 상신해야 함', nRej > 0) +
      fact('상신 전', n0(notYet.length + nWd) + '<small>명</small>', nWd ? '이번 기간 경비가 있는데 상신 전(회수 ' + n0(nWd) + '명 포함)' : '이번 기간 경비가 있는데 상신 전', notYet.length + nWd > 0) +
      (prt ? fact('출력', n0(prt.p) + '<small>/ ' + n0(prt.n) + '명</small>', prt.n - prt.p ? '미출력 ' + n0(prt.n - prt.p) + '명' : prt.n ? '모두 출력함' : '결재 완료 없음') : '') +
      '</div></div>';
    var unitOf = function (p) { return (p && p.unit) || '팀 직속'; };
    var at = function (iso, tail) { var w = iso ? finWhen(iso) : ''; return w ? w + ' ' + tail : ''; };
    var rows = [];
    shown.forEach(function (a) {
      var nm = ownLabel(a);
      rows.push({ id: String(a.id), doc: a, sel: true, x: ownArg(a), st: 'ok', name: nm, amt: (a.snapshot || {}).cost, box: 'xfinsel', sub: esc(unitOf(ownPath(a))),
        acts: '<button class="btn sm" data-xfzpdf="' + a.id + '">PDF</button><button class="btn sm fbxl" data-xfzxlsx="' + a.id + '">엑셀</button>',
        menuLabel: nm + ' 님 결재 완료 문서',
        menu: [['data-xfzpdf="' + a.id + '"', 'PDF 다운로드', false, 'kph'], ['data-xfzxlsx="' + a.id + '"', '엑셀 다운로드', false, 'kmd'],
          ['data-appr="reopen" data-kind="expense" data-id="' + a.id + '"', '정정 열기', true]] });
    });
    going.forEach(function (a) {
      rows.push({ id: String(a.id), doc: a, x: ownArg(a), st: 'going', name: ownLabel(a), amt: (a.snapshot || {}).cost, stTxt: '결재 중', stCls: 'warn',
        sub: esc(unitOf(ownPath(a))), st2: at(a.submitted_at, '상신'),
        acts: '<button class="btn sm" data-appr="force_reject" data-kind="expense" data-id="' + a.id + '">관리자 반려</button>',
        menuLabel: ownLabel(a) + ' 님 결재 중 문서', menu: [['data-appr="force_reject" data-kind="expense" data-id="' + a.id + '"', '관리자 반려', true, 'kph']] });
    });
    back.forEach(function (a) {
      var rej = a.status === 'rejected';
      rows.push({ id: String(a.id), doc: a, x: a.username, st: rej ? 'rej' : 'wd', name: C.nameOf(a.username), amt: (a.snapshot || {}).cost,
        stTxt: rej ? '반려' : '상신 전(회수됨)', stCls: rej ? 'bad' : 'warn', sub: esc(unitOf(C.orgPath(a.username))), st2: at(a.submitted_at, '상신'),
        menuLabel: C.nameOf(a.username) + ' 님 문서' });
    });
    notYet.forEach(function (u) {
      var p = by[u] || { n: 0, sum: 0 };
      rows.push({ id: 'u:' + u, x: u, st: 'pre', name: C.nameOf(u), amt: p.sum, cnt: '', stTxt: '상신 전', stCls: 'warn', sub: esc(unitOf(C.orgPath(u))),
        prog2: '이번 기간 경비 ' + n0(p.n) + '건', st2: '' });
    });
    // 합계 엑셀 — 이 화면 사람 모두(결재 상태 · 「출력 안 한 것만」 · 이름 찾기와 상관없이 보는 범위 안 모두)가 한 줄씩. 사람이 없으면 단추도 없다
    h += C.fin.board('expense', { rows: rows, unit: '명', allId: 'xFinAll', tool: done.length > 0,
      csv: rows.length || done.length ? finSumBtn() : '',
      empty: done.length && !shown.length
        ? C.blank('출력 안 한 결재 완료 문서가 없어요.', '모두 한 번 이상 출력됐어요. ‘출력 안 한 것만’을 다시 누르면 전체가 보여요.', 'stamp')
        : C.blank('아직 결재가 끝난 건이 없어요.', '결재가 끝나면 여기에 모여요.', 'stamp') });
    if (done.length && !shown.length && rows.length) h += '<div class="anote">출력 안 한 결재 완료 문서가 없어요. ‘출력 안 한 것만’을 다시 누르면 전체가 보여요.</div>';
    h += '<div class="anote"><b>PDF 받기</b>는 고른 문서를 한 파일로 묶지 않고 사람마다 따로 받아요(한 번에 ' + n0(window.FinDl ? window.FinDl.MAX : 20) + '명까지). ' +
      '처음 받을 때 브라우저가 여러 파일 받기를 물으면 허용해 주세요. 정정 열기는 줄 끝 ‘⋯’에 있어요.</div>';
    return h;
  }
  /** 예전 화면(세 표 · 묶음 받기) — 본체가 앞 판일 때만(C.fin.board 없음). */
  function viewAdminFinalOld() {
    var S = C.state();
    if (!S.LOADED) return C.head('개인경비 결재 완료 문서') + C.skeleton();
    if (C.isMulti()) return C.singleOnly('개인경비 결재 완료 문서', '결재 완료 문서');
    var all = adminRows();
    if (!all || all.err) return notReady('개인경비 결재 완료 문서', all);
    // 결재 완료 · 결재 중은 문서의 사람 자리(법인차 문서는 제출자 자리, 2026-12-01 설계 §7-17) · 반려 · 회수 · 상신 전(챙겨야 할 사람)은 지금처럼 계정 자리
    var list = cycAppr().filter(function (a) { return C.orgMatch(ownArg(a)); });
    var acct = cycAppr().filter(function (a) { return C.orgMatch(a.username); });
    var done = list.filter(function (a) { return a.status === 'approved'; }).sort(function (x, y) { return ownLabel(x).localeCompare(ownLabel(y), 'ko'); });
    var going = list.filter(function (a) { return a.status === 'submitted'; });
    var back = acct.filter(function (a) { return a.status === 'rejected' || a.status === 'withdrawn'; });
    var by = peopleOf(all.filter(function (it) { return C.orgMatch(it.username); }));
    var sent = {}; acct.forEach(function (a) { sent[a.username] = 1; });
    var notYet = Object.keys(by).filter(function (u) { return by[u].n > 0 && !sent[u] && C.orgMatch(u); });
    var total = done.reduce(function (s, a) { return s + (Number((a.snapshot || {}).cost) || 0); }, 0);
    var ok = {}; done.forEach(function (a) { ok[a.id] = 1; });
    Object.keys(FINSEL).forEach(function (k) { if (!ok[k]) delete FINSEL[k]; });
    // 「출력 안 한 것만」(2026-10-14) — 표에 보이는 줄만 거른다(위 숫자·합계는 그대로). 고른 수·전체 선택·묶어 받기도 보이는 줄만.
    var shown = C.prints ? done.filter(function (a) { return C.prints.keep('expense', a); }) : done;
    // 이름으로 찾기(2026-10-23) — 표에는 shown 을 다 그리고 안 맞는 줄은 C.fin 이 그 자리에서 숨긴다. 고른 수는 보이는 줄만.
    var vis = shown.filter(finVisible), nSel = vis.filter(function (a) { return FINSEL[a.id]; }).length;
    var nRej = back.filter(function (a) { return a.status === 'rejected'; }).length, nWd = back.length - nRej;
    var h = head('개인경비 결재 완료 문서', '결재가 끝난 지출결의를 모아 출력해요');
    h += '<div class="hero fade"><div class="eyebrow"><span class="dot' + (done.length && !going.length && !notYet.length ? ' ok' : '') + '"></span>' + esc(cycName(S.CYCKEY)) + ' · ' + esc(xSpanKey(S.CYCKEY)) + '</div>' +
      '<p class="verdict">결재 완료 <em>' + n0(done.length) + '명</em> · ' + won(total) + '</p><div class="facts">' +
      // 분류는 운행일지 결재 완료 출력과 같은 셋(결재 중·반려·미상신, 결재 완료는 위 큰 제목) — 회수는 다시 올리기 전까지 미상신(2026-10-19)
      fact('결재 중', n0(going.length) + '<small>명</small>', '결재자 차례를 기다리는 중', going.length > 0) +
      fact('반려', n0(nRej) + '<small>명</small>', '고쳐서 다시 상신해야 함', nRej > 0) +
      fact('상신 전', n0(notYet.length + nWd) + '<small>명</small>', nWd ? '이번 기간 경비가 있는데 상신 전(회수 ' + n0(nWd) + '명 포함)' : '이번 기간 경비가 있는데 상신 전', notYet.length + nWd > 0) + '</div></div>';
    var tools = done.length ? '<button class="btn sm' + (nSel ? ' pri' : '') + '" data-xfinpdf data-finbtn="expense"' + (nSel && !FINJOB ? '' : ' disabled') + '>' + ic('dl', 13) + (nSel ? '고른 ' + n0(nSel) + '명 PDF 한 파일로' : 'PDF 한 파일로 묶기') + '</button>' +
      finSumBtn() + (C.prints ? C.prints.onlyBtn('expense') : '') : '';
    h += C.sect('결재 완료', n0(done.length) + '명', tools, done.length && !shown.length
      ? C.blank('출력 안 한 결재 완료 문서가 없어요.', '모두 한 번 이상 출력됐어요. ‘출력 안 한 것만’을 다시 누르면 전체가 보여요.', 'stamp')
      // 2026-10-23: 표 위 이름 찾기 · 팀 머리 줄 「이 팀 모두 고르기」 · 고르기는 다시 그리지 않음(C.fin) · 다시 그려도 안쪽 스크롤 그대로(data-keep)
      : done.length ? FIN.bar('expense') + '<div class="panel"><div class="scroll" data-rows data-keep="fin"><table class="rcard ftab" data-fin="expense"><thead><tr>' +
      // 세 표 같은 열 순서(팀 묶음 + 파트·센터 · 이름 · 상태) · 「전체 선택」은 표 머리 첫 칸(2026-10-19 사용성 2차 #12, 운행일지와 같게)
      '<th class="fchk"><label class="finall"><input type="checkbox" id="xFinAll"' + FIN.all('expense') + (nSel && nSel === vis.length ? ' checked' : '') + '> 전체 선택</label></th>' +
      '<th>파트·센터</th><th>이름</th><th>상태</th><th>날짜</th><th class="n">건수</th><th class="n">금액</th><th>결재선</th><th></th></tr></thead><tbody>' +
      C.orgGroups(shown, ownArg, true).map(function (g) {
        return C.orgGroupRow(g, 9, '합계 <b>' + won(g.list.reduce(function (s, a) { return s + (Number((a.snapshot || {}).cost) || 0); }, 0)) + '</b>', FIN.grp('expense', g)) + g.list.map(function (a) {
          var line = (a.steps || []).map(function (s) { return C.stepText(s); }).join(' → ');
          // 화면 글 — 「(대표이사 칸)」 괄호 안에서는 줄을 바꾸지 않는다(「(대표이사 / 칸)」으로 갈렸다, 2026-10-28 로봇). title 은 위 line 그대로
          //   「이름 직책 (칸)」 한 덩이(inline-block)는 칸에 들어가는 한 끊지 않고 → 앞뒤에서만 줄을 바꾼다(2026-12-02 대표이사 전자 결재 — 1280 에서 「… → 이름 / 직책 (칸)」으로 갈렸다).
          //   nowrap 이 아니라 칸보다 긴 덩이는 안에서 줄을 바꾼다 — 표 최소 폭이 늘지 않게(출력 딱지가 긴 줄 · prints 06e)
          var lineH = (a.steps || []).map(function (s) { var w = C.stepText(s), i = w.lastIndexOf(' ('); return '<span style="display:inline-block;max-width:100%">' + (i < 0 ? esc(w) : esc(w.slice(0, i)) + ' <span style="white-space:nowrap">' + esc(w.slice(i + 1)) + '</span>') + '</span>'; }).join(' → ');   // 이름 직책 (칸) — 진행 줄·상신 창과 같은 직책(2026-10-16 5차)
          return '<tr' + FIN.row('expense', a.id, ownArg(a), (a.snapshot || {}).cost) + '><td><input type="checkbox" data-xfinsel="' + a.id + '"' + FIN.box('expense', a.id) +
            (FINSEL[a.id] ? ' checked' : '') + ' aria-label="' + esc(ownLabel(a)) + ' 고르기"></td>' +
            C.orgCell(ownArg(a), true) + '<td><span class="lead">' + esc(ownLabel(a)) + '</span></td>' +
            '<td><span class="st ok">결재 완료</span>' + (C.prints ? '<div class="prline">' + C.prints.badge('expense', a) + '</div>' : '') + '</td>' +
            // 1280 에서 표가 칸보다 넓어 「정정 열기」·팀 합계가 잘리던 것(2026-10-20 AU6-M3): 날짜는 「MM.DD HH:MM」(전체는 title) ·
            //   결재선은 두 줄에서 말줄임(전체는 title) · PDF·엑셀·정정 열기 단추 셋은 「⋯」 하나(같은 data-* — 처리기는 그대로)
            '<td class="dim" style="white-space:nowrap"' + (a.closed_at ? ' title="결재 완료 ' + esc(C.vx.whenText(a.closed_at)) + '">' + esc(finWhen(a.closed_at)) : '>—') + '</td>' +
            '<td class="n" data-l="건수">' + n0((a.snapshot || {}).n) + '</td><td class="n total" data-l="금액">' + n0((a.snapshot || {}).cost) + '</td>' +
            '<td class="el dim" data-l="결재선" title="' + esc(line) + '"><span style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden">' + lineH + '</span></td>' +
            '<td class="n ract" style="white-space:nowrap">' + C.kmenu(ownLabel(a) + ' 님 결재 완료 문서', [
              ['data-xfzpdf="' + a.id + '"', 'PDF 다운로드'], ['data-xfzxlsx="' + a.id + '"', '엑셀 다운로드'],
              ['data-appr="reopen" data-kind="expense" data-id="' + a.id + '"', '정정 열기', true]]) + '</td></tr>';
        }).join('');
      }).join('') + FIN.none(9) + '</tbody><tfoot><tr><td></td><td colspan="5">결재 완료 ' + n0(done.length) + '명 합계</td><td class="n total">' + n0(total) + '</td><td colspan="2"></td></tr></tfoot></table></div></div>'
      : C.blank('아직 결재가 끝난 건이 없어요.', '결재가 끝나면 여기에 모여요.', 'stamp'));
    if (going.length) {
      h += C.sect('결재 중', n0(going.length) + '명', '', '<div class="panel"><div class="scroll" data-rows data-keep="fin-going"><table class="rcard ftab"><thead><tr><th>파트·센터</th><th>이름</th><th>상태</th><th>날짜</th><th class="n">건수</th><th class="n">금액</th><th>현재 결재자</th><th></th></tr></thead><tbody>' +
        C.orgGroups(going, ownArg, true).map(function (g) { return C.orgGroupRow(g, 8, '') + g.list.map(function (a) {
          var cur = (a.steps || []).filter(function (s) { return s.seq === a.cur_seq; })[0] || {};
          // 날짜는 결재 완료 표처럼 「11.10 07:00」(전체 「상신 …」은 title) · 「현재 결재자」는 「(칸)」 앞에서만 두 줄(td.fcur — 법인카드 결재 중 표와 같게).
          //   1024 에서 표가 상자보다 76px 넓어 붙은 「관리자 반려」 칸이 「현재 결재자」 글 64px 를 덮었다(2026-11-03 화면 다듬기)
          return '<tr>' + C.orgCell(ownArg(a), true) + '<td><span class="lead">' + esc(ownLabel(a)) + '</span></td><td><span class="st warn">결재 중</span></td>' +
            '<td class="dim" style="white-space:nowrap"' + (a.submitted_at ? ' title="상신 ' + esc(C.vx.whenText(a.submitted_at)) + '">' + esc(finWhen(a.submitted_at)) : '>') + '</td>' +
            '<td class="n" data-l="건수">' + n0((a.snapshot || {}).n) + '</td><td class="n" data-l="금액">' + n0((a.snapshot || {}).cost) + '</td><td class="fcur" data-l="현재 결재자">' + curStepHtml(cur) + '</td>' +
            '<td class="n ract"><button class="btn sm" data-appr="force_reject" data-kind="expense" data-id="' + a.id + '">관리자 반려</button></td></tr>';
        }).join(''); }).join('') + '</tbody></table></div></div>');
    }
    if (back.length || notYet.length) {
      var todo = back.map(function (a) { return { u: a.username, st: a.status === 'rejected' ? '반려' : '상신 전(회수됨)' }; }).concat(notYet.map(function (u) { return { u: u, st: '상신 전' }; }));
      h += C.sect('챙겨야 할 사람', n0(todo.length) + '명', '', '<div class="panel"><div class="scroll" data-rows data-keep="fin-todo"><table class="rcard ftab"><thead><tr><th>파트·센터</th><th>이름</th><th>상태</th><th class="n">이번 기간 경비</th></tr></thead><tbody>' +
        C.orgGroups(todo, function (x) { return x.u; }, true).map(function (g) {
          return C.orgGroupRow(g, 4, '') + g.list.map(function (x) {
            var p = by[x.u] || { n: 0, sum: 0 };
            return '<tr>' + C.orgCell(x.u, true) + '<td><span class="lead">' + esc(C.nameOf(x.u)) + '</span></td><td><span class="st ' + (x.st === '반려' ? 'bad' : 'warn') + '">' + esc(x.st) + '</span></td>' +
              '<td class="n">' + n0(p.n) + '건 · ' + won(p.sum) + '</td></tr>';
          }).join('');
        }).join('') + '</tbody></table></div></div>');
    }
    return h;
  }
  /** 이 화면의 사람(시안 B 줄과 합계 엑셀이 같이 쓴다) — 사람을 가르는 규칙은 예전 그대로: 결재 완료 · 결재 중은 문서의 사람 자리(법인차 문서는 제출자 자리),
   *  반려 · 회수 · 상신 전은 계정 자리. 상신 전 = 이 기간 경비가 있는데 결재 건이 없는 사람. all = 이 기간 모든 경비 줄(adminRows). by = 보는 범위 안 사람마다 { n, sum, meal }. */
  function finPeople(all) {
    var list = cycAppr().filter(function (a) { return C.orgMatch(ownArg(a)); });
    var acct = cycAppr().filter(function (a) { return C.orgMatch(a.username); });
    var by = peopleOf(all.filter(function (it) { return C.orgMatch(it.username); }));
    var sent = {}; acct.forEach(function (a) { sent[a.username] = 1; });
    return {
      done: list.filter(function (a) { return a.status === 'approved'; }),
      going: list.filter(function (a) { return a.status === 'submitted'; }),
      back: acct.filter(function (a) { return a.status === 'rejected' || a.status === 'withdrawn'; }),
      notYet: Object.keys(by).filter(function (u) { return by[u].n > 0 && !sent[u] && C.orgMatch(u); }),
      by: by
    };
  }
  /* ── 합계 엑셀(2026-12-04 설계 docs/superpowers/specs/2026-12-04-fin-sum-xlsx-design.md — 예전 「금액 요약표(CSV)」 자리) ──
     이 화면 사람(finPeople — 결재 상태와 상관없이 보는 범위 안 모두)이 한 줄씩: 사업부 · 팀 · 파트/센터 · 이름 · 기간 · 상태 · 소모품비 · 식비 · 기타비용 · 총액
     + 총액 뒤에 예전 CSV 칸 아이디 · 결재 완료 일시 · 건수 · 식비 13,000원 초과 건수 · 결재 번호(최종 검토 R1 — 일시 = 결재 완료만 · 번호 = 문서가 있을 때만).
     결재 완료 · 결재 중 = 상신 때 굳힌 구분별 합(snapshot.by · n · meal_over — 결재하는 숫자, 최종 검토 R3. 세 구분 밖 이름이 굳어 있으면 기타비용에 더한다 — 현황 sums 와 같은 규칙) ·
     그 밖(반려 · 회수 · 상신 전) = 그 계정의 지금 줄 구분별 합 · 줄 수 · 13,000원 넘는 식비 줄 수(sums — 현황 · 이번 달 화면과 같은 셈).
     법인차 문서는 그 문서 한 줄(이름 「제출자 (법인차)」 · 소속 = 제출자 · 아이디 = 법인차 계정).
     자료가 이미 다 있어 바로 만든다(받는 동안 표시 없음). 단추 · 줄 차례 · 합계 줄 · 파일 이름 · 알림은 본체 C.fin.sum(세 화면 같게). */
  var XS_ST = { ok: '결재 완료', going: '결재 중', rej: '반려', wd: '회수', pre: '상신 전' };
  var XS_COLS = [{ t: '사업부' }, { t: '팀' }, { t: '파트/센터' }, { t: '이름' }, { t: '기간', a: 'c' }, { t: '상태', a: 'c' },
    { t: '소모품비', n: true }, { t: '식비', n: true }, { t: '기타비용', n: true }, { t: '총액', n: true },
    { t: '아이디', a: 'c' }, { t: '결재 완료 일시', a: 'c' }, { t: '건수', n: true }, { t: '식비 13,000원 초과 건수', n: true }, { t: '결재 번호', a: 'c' }];
  // 합계 줄에서 더하는 칸 — 금액 넷 · 건수 · 식비 초과(아이디 · 일시 · 결재 번호는 비움)
  var XS_SUM = [6, 7, 8, 9, 12, 13];
  /** 도구 줄 단추 — 앞 판 본체(C.fin.sum 없음)면 단추 없음. */
  function finSumBtn() { return C.fin && C.fin.sum ? C.fin.sum.btn('xfinsum', false) : ''; }
  /** 합계 엑셀의 사람 줄(머리 · 합계 줄 빼고) — 지금 보는 기간 · 보는 범위. 자료를 아직 못 받았으면 null. 숫자 칸은 숫자. */
  function finSumRows() {
    var S = C.state(), cyc = S.CYCKEY, all = adminRows();
    if (!all || all.err) return null;
    var P = finPeople(all), per = cycName(cyc) + ' · ' + xSpanKey(cyc), mine = {};
    all.forEach(function (it) { (mine[it.username] = mine[it.username] || []).push(it); });
    var items = [];
    P.done.forEach(function (a) { items.push({ a: a, st: 'ok', x: ownArg(a), name: ownLabel(a) }); });
    P.going.forEach(function (a) { items.push({ a: a, st: 'going', x: ownArg(a), name: ownLabel(a) }); });
    P.back.forEach(function (a) { items.push({ a: a, st: a.status === 'rejected' ? 'rej' : 'wd', x: a.username, name: C.nameOf(a.username) }); });
    P.notYet.forEach(function (u) { items.push({ a: null, st: 'pre', x: u, name: C.nameOf(u) }); });
    var r0 = function (v) { return Math.round(Number(v) || 0); };
    return C.fin.sum.order(items).map(function (it) {
      var a = it.a, u = a ? a.username : it.x, doc = it.st === 'ok' || it.st === 'going', v, n, meal;
      var sn = doc ? a.snapshot || {} : null;
      if (sn) {
        var by = sn.by && typeof sn.by === 'object' ? sn.by : {}, etc = 0;
        Object.keys(by).forEach(function (c) { if (c !== '소모품비' && c !== '식비') etc += r0((by[c] || {}).sum); });
        v = [r0((by['소모품비'] || {}).sum), r0((by['식비'] || {}).sum), etc]; n = r0(sn.n); meal = r0(sn.meal_over);
      } else {
        // 반려 · 회수 · 상신 전 — 그 계정의 지금 줄
        var T = sums(mine[u] || []);
        v = CATS.map(function (c) { return r0(T.by[c].sum); }); n = T.n; meal = T.meal;
      }
      // 이름 — 법인차 문서는 「제출자 (법인차 계정 이름)」(최종 검토 R2) · 아이디 = 문서 계정 · 번호 = 문서가 있으면(상신 전은 비움)
      return C.fin.sum.head(doc ? ownPath(a) : C.orgPath(u), doc ? C.fin.sum.name(a) : C.nameOf(u), per, XS_ST[it.st])
        .concat(v, [v[0] + v[1] + v[2], u, C.fin.sum.when(a), n, meal, a ? String(a.id) : '']);
    });
  }
  /** 합계 엑셀 받기 — 한 파일(개인경비_합계_<기간>[_<보는 범위>].xlsx). */
  function finSum() {
    if (!C.fin || !C.fin.sum) return;
    try {
      var rows = finSumRows();
      if (!rows) { C.toast('개인경비를 아직 불러오는 중이에요. 잠시 후 다시 해 주세요.', true); return; }
      C.fin.sum.save({ title: '개인경비', key: C.state().CYCKEY, sheet: '개인경비 합계', cols: XS_COLS, rows: rows, total: C.fin.sum.total(rows, XS_COLS.length, XS_SUM) });
    } catch (e) {
      console.warn('개인경비 합계 엑셀', e);
      C.toast('합계 엑셀을 만들지 못했어요. 잠시 후 다시 해 주세요.', true);
    }
  }
  // 시험이 줄을 바로 볼 수 있게(읽기만)
  C.finSum = C.finSum || {};
  C.finSum.expense = finSumRows;
  /** 고른 결재 완료 건들을 PDF 한 파일로 — 한 사람씩 고정본으로 만든 뒤 이어 붙인다(한 번에 20명까지). */
  function finBundle() {
    var S = C.state();
    // 보이는 줄만(출력 안 한 것만 2026-10-14 · 이름으로 찾기 2026-10-23) · 차례는 표에 보이는 차례 — 팀 → 파트·센터 → 이름(예전엔 이름 순만)
    //   법인차 문서는 제출자 자리 · 「제출자 · 법인차」 이름 차례(ownArg — 2026-12-01)
    var ord = FIN.order(Object.keys(FINSEL).map(apprById).filter(function (a) { return a && a.status === 'approved' && finVisible(a); }), ownArg);
    var list = ord.list;
    if (!list.length || FINJOB) return;
    if (list.length > 20) { C.toast('한 번에 20명까지 묶을 수 있어요. 지금 ' + list.length + '명을 골랐으니 나눠서 다운로드해 주세요.', true); return; }
    var job = FINJOB = {};
    C.openPanel('개인경비 결재 완료 문서 묶음 다운로드', cycName(S.CYCKEY) + ' · ' + (ord.team ? ord.team + ' · ' : '') + n0(list.length) + '명',
      '<div class="pdfwait"><div class="spin"></div><div id="xFinNote" role="status">준비하는 중…</div><div class="dim" style="margin-top:6px">사람마다 영수증 사진을 넣어 만들어요. 사람이 많으면 몇 분 걸릴 수 있어요.</div></div>',
      '<span style="flex:1"></span><button class="btn" data-close>닫기</button>');
    var note = function (t) { var el = $('xFinNote'); if (el) el.textContent = t; };
    // ★ 창을 닫으면(닫기·Esc·바깥 누르기·다른 창) 그 묶음은 끝난 것이다 — 남은 사람 문서를 계속 만들지 않는다.
    var alive = function () { if (FINJOB === job && !$('xFinNote')) { FINJOB = null; C.render(); } return FINJOB === job; };
    var parts = [], skipped = [], checks = [], partIds = [];   // partIds — 묶음에 실제로 들어간 결재 건(출력 기록용)
    var one = function (i) {
      if (i >= list.length || !alive()) return Promise.resolve();
      var a = list[i];
      note((i + 1) + ' / ' + list.length + ' · ' + ownLabel(a) + ' 님 문서를 만드는 중…');
      return fetchFrozen(a).then(function (fz) {
        if (!fz) { skipped.push(ownLabel(a)); return; }
        // 결재 완료본 묶음에는 검증 결과 쪽을 넣지 않는다(2026-10-23 사용자 — 2명 이상 묶으면 「검증 결과」 쪽이 끼어 나왔다).
        //   한 사람씩 받는 결재 완료본(frozenOpts)·운행일지 묶음(drv-verify.js finBundle)과 같은 규칙(2026-10-14).
        var d = Object.assign({}, frozenDoc(a, fz), { verify: null });
        return C.fillSigns(d).then(C.vx.ensureLibs).then(function (lib) {
          return window.SheetPdf.buildExpense(d, { PDFLib: lib.PDFLib, fontkit: lib.fontkit, fontRegular: lib.fontRegular, fontBold: lib.fontBold, loadImage: function (p) { return C.vx.loadPhoto(p, 1500); } });
        }).then(function (res) {
          parts.push(res.bytes); partIds.push(a.id);
          var sum = (res.totals[0] || {}).all || 0, exp = (a.snapshot || {}).cost, w = [];
          // 1원 차이도 알린다(2026-10-08, 예전 > 1 은 1원 차이를 숨겼다).
          if (exp != null && Math.round(sum) - Math.round(Number(exp)) !== 0) w.push('문서 합계 ' + n0(sum) + '원과 결재 금액 ' + n0(exp) + '원이 다름');
          var img = (res.issues || []).filter(function (x) { return x.kind === 'image'; }).length;
          if (img) w.push('불러오지 못한 사진 ' + img + '장');
          var cut = (res.issues || []).filter(function (x) { return x.kind === 'cut'; }).length;
          if (cut) w.push('말줄임(…)으로 줄인 증빙 설명 ' + cut + '곳');
          if (w.length) checks.push(d.person.name + ' 님: ' + w.join(', '));
        });
      }).catch(function () { skipped.push(ownLabel(a)); }).then(function () { if (alive()) return one(i + 1); });
    };
    one(0).then(function () {
      if (!alive()) return null;
      if (!parts.length) throw new Error('만든 문서가 없어요');
      note('한 파일로 묶는 중…');
      var P = window.PDFLib;
      return P.PDFDocument.create().then(function (out) {
        var chain = Promise.resolve();
        parts.forEach(function (b) {
          chain = chain.then(function () { return P.PDFDocument.load(b); }).then(function (src) { return out.copyPages(src, src.getPageIndices()); })
            .then(function (pages) { pages.forEach(function (pg) { out.addPage(pg); }); });
        });
        return chain.then(function () { out.setTitle('개인경비 지출결의 결재 완료 문서 ' + cycName(S.CYCKEY) + (ord.team ? ' ' + ord.team : '')); return out.save(); })
          .then(function (bytes) { return { bytes: bytes, pages: out.getPageCount() }; });
      });
    }).then(function (res) {
      if (FINJOB !== job) { C.render(); return; }   // 닫혀서 그만둔 묶음(새 묶음이 돌고 있을 수도 있다)
      FINJOB = null;
      if (!res || !$('xFinNote')) { C.render(); return; }
      var blob = new Blob([res.bytes], { type: 'application/pdf' }), url = URL.createObjectURL(blob);
      C.vx.setPdfUrls([url]);
      var file = '개인경비_결재완료_' + S.CYCKEY + FIN.fileTag(ord.team) + '_' + parts.length + '명.pdf';   // 한 팀만이면 팀 이름(2026-10-23)
      $('pBody').innerHTML = '<div class="pdfdone"><div class="big">' + n0(res.pages) + '<small>쪽</small></div><div class="dim">' + (blob.size / 1e6).toFixed(1) + ' MB · ' + n0(parts.length) + '명 결재 완료 문서</div>' +
        (skipped.length ? '<div class="awarn">' + ic('alert', 15) + '<span>' + esc(skipped.join(', ')) + ' 님 문서는 만들지 못했어요. 한 사람씩 ‘PDF\u00a0다운로드’를 다시 눌러 주세요.</span></div>' : '') +
        (checks.length ? '<div class="awarn">' + ic('alert', 15) + '<span>확인이 필요한 문서가 있어요. 한 사람씩 ‘PDF\u00a0다운로드’를 다시 눌러 확인해 주세요.<br>' + checks.map(function (x) { return esc(x); }).join('<br>') + '</span></div>' : '') +
        (!skipped.length && !checks.length ? '<div class="pdfok">' + ic('check', 15) + '<span>모두 묶었어요. 합계와 사진 점검도 이상 없어요.</span></div>' : '') + '</div>';
      $('pFoot').innerHTML = '<span style="flex:1"></span><button class="btn" data-close>닫기</button><a class="btn" href="' + url + '" download="' + esc(file) + '">' + ic('dl', 14) + '다운로드</a>' +
        '<a class="btn pri" href="' + url + '" target="_blank" rel="noopener">열기 · 인쇄</a>';
      if (C.prints) C.prints.bindOut($('pFoot'), 'expense', partIds, url);    // 묶은 사람마다 한 번씩 출력 기록
      C.render();
    }).catch(function (e) {
      if (FINJOB !== job) return;
      FINJOB = null;
      if ($('xFinNote')) $('pBody').innerHTML = '<div class="awarn">' + ic('alert', 15) + '<span>' + esc(failMsg('PDF 한 파일로 묶지 못했어요', e, '새로고침한 뒤 다시 해 주세요.')) + '</span></div>';
      C.render();
    });
    C.render();
  }

  /* ══════════════════ 이벤트 ══════════════════ */
  document.addEventListener('click', function (e) {
    var el;
    // 묶어 받기 창의 「닫기」 — 돌던 묶음을 바로 멈춘다(Esc·바깥 누르기는 다음 사람으로 넘어갈 때 alive() 가 멈춘다).
    if (FINJOB && e.target.closest('[data-close]') && $('xFinNote')) { FINJOB = null; setTimeout(function () { C.render(); }, 0); }
    if (e.target.closest('#xePhBtn')) { var pf = $('xePhFile'); if (pf) pf.click(); return; }
    if ((el = e.target.closest('[data-xup]'))) { openUpload(el.dataset.xup || ''); return; }
    if ((el = e.target.closest('[data-xday]'))) {
      // 다시 그리면 누른 단추가 새로 생긴다 — 키보드로 누르던 그 날로 포커스를 돌려준다(「기간 전체 보기」면 고르던 날로).
      var dv = el.dataset.xday, was = XDAY;
      XDAY = dv === XDAY ? '' : dv; C.render();
      var back = document.querySelector('.xcal [data-xday="' + (dv || was) + '"]');
      if (back) { try { back.focus({ preventScroll: true }); } catch (er) { } }
      return;
    }
    if (e.target.closest('#btnXUpGo')) { runUpload(); return; }
    if ((el = e.target.closest('[data-xrm]'))) {
      if (XUP.busy) return;
      readRows();
      var rm = XUP.items.splice(+el.dataset.xrm, 1)[0];
      if (rm && rm.crop && rm.crop.url) URL.revokeObjectURL(rm.crop.url);
      paintList(); return;
    }
    if ((el = e.target.closest('[data-xaddrow]'))) {
      if (XUP.busy) return;
      readRows();
      var i0 = +el.dataset.xaddrow, src = XUP.items[i0];
      if (src) { var nu = blankItem(src.page); nu.date = src.date; nu.cat = src.cat; XUP.items.splice(i0 + 1, 0, nu); paintList(); }
      return;
    }
    if ((el = e.target.closest('[data-xskip]'))) { var pg = XUP.pages[+el.dataset.xskip]; if (pg) pg.ai = ''; readRows(); paintList(); return; }
    if ((el = e.target.closest('[data-xedit]'))) { openEdit(el.dataset.xedit); return; }
    if ((el = e.target.closest('#btnXEditGo'))) { if (!el.disabled) saveEdit(el.dataset.id); return; }
    if ((el = e.target.closest('[data-xdel]'))) { openDel(el.dataset.xdel); return; }
    if ((el = e.target.closest('#btnXDelGo'))) { if (!el.disabled) runDel(el.dataset.id); return; }
    if (e.target.closest('[data-xreload]')) { ITEMS = {}; C.render(); return; }
    if (e.target.closest('[data-xvrun]')) { startRun(me()); return; }
    if ((el = e.target.closest('[data-xvfix]'))) { openFix(VITEMS[+el.dataset.xvfix]); return; }
    if (e.target.closest('[data-xpdf]')) { pdfMine(); return; }
    if ((el = e.target.closest('[data-xpdfok]'))) {
      setPreviewed(el.dataset.xpdfok, true);
      C.closePanel();
      if (C.state().VIEW !== 'x_verify') C.go('x_verify'); else C.render();
      // 이름대로 바로 상신 창을 연다(2026-10-15 매뉴얼 로봇: 창만 닫혀 한 번 더 눌러야 했다). 아직 못 누르는 상태면 그 단추로 데려간다.
      setTimeout(function () { var b = document.getElementById('btnOpenSubmit'); if (b) { try { if (!b.disabled) b.click(); else { b.focus(); b.scrollIntoView({ block: 'center', behavior: (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth') }); } } catch (er) { } } }, 60);
      return;
    }
    if ((el = e.target.closest('[data-xfzpdf]'))) { pdfFrozen(el.dataset.xfzpdf); return; }
    if ((el = e.target.closest('[data-xfzxlsx]'))) { xlsxFrozen(el.dataset.xfzxlsx); return; }
    if ((el = e.target.closest('[data-xfzverify]'))) {
      var a = apprById(el.dataset.xfzverify), f = a && FZSUM[fzKey(a)];
      if (f && f.verify) C.vx.showItems(ownLabel(a) + ' 개인경비 검증 결과', cycName(a.cycle) + ' · 상신 시점', f.verify, a.username !== C.myName(), true);   // 굳힌 결과 — 끝의 「다시 검증하면 …」은 뗀다
      return;
    }
    if ((el = e.target.closest('[data-xcat]'))) { XL.cat = el.dataset.xcat; C.render(); return; }
    if (e.target.closest('[data-xmeal]')) { XL.meal = !XL.meal; C.render(); return; }
    if (e.target.closest('[data-xclear]')) { XL = { cat: 'all', who: '', meal: false }; C.render(); return; }
    if (e.target.closest('[data-xcsv]')) { listCsv(); return; }
    if ((el = e.target.closest('[data-xperson]'))) { var who = el.dataset.xperson; C.go('xa_list'); XL = { cat: 'all', who: who, meal: false }; C.render(); return; }
    if (e.target.closest('[data-xfinpdf]')) { finBundle(); return; }
    if (e.target.closest('[data-xfinsum]')) { finSum(); return; }
  });
  /** 식비 13,000원 비고 안내를 칸에 적는 대로 바로 다시(2026-11-02 docs/meal-note/SPEC.md §4 — 예전 2026-10-15 「구분을 바꿔도 남아 있었다」 고침을 이어받음).
   *  올리기 창 줄(구분·금액·사용내역·비고) · 고치기 창(구분·금액·사용내역·비고). 안내 칸 글만 바꾼다 — 줄·창은 다시 그리지 않는다(커서가 튀지 않게). 다룬 칸이면 true. */
  function mealLive(t) {
    if (!t || !t.matches) return false;
    if (XUP && t.matches('[data-xrow] [data-xucat], [data-xrow] [data-xamt], [data-xrow] [data-xuse], [data-xrow] [data-xnote]')) {
      readRows();
      var tr = t.closest('[data-xrow]'), it0 = XUP.items[+tr.dataset.xrow];
      if (it0) paintMealHint(tr.querySelector('.xmh'), { category: it0.cat, amount: it0.amt, usage: it0.usage, note: it0.note });
      return true;
    }
    if (t.matches('#xeCat, #xeAmt, #xeUse, #xeNote') && $('xeMeal')) {
      var v = editVals();
      paintMealHint($('xeMeal'), { category: v.cat, amount: C.numIn(v.amt), usage: v.usage, note: v.note });
      return true;
    }
    return false;
  }
  document.addEventListener('input', function (e) { mealLive(e.target); });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'xFile') { addFiles(t.files); t.value = ''; return; }
    if (mealLive(t)) return;
    if (t.id === 'xWho') { XL.who = t.value; C.render(); var w = $('xWho'); if (w) w.focus(); return; }
    if (t.id === 'xePhFile') {
      var f = t.files && t.files[0]; t.value = '';
      if (!f) return;
      // 올리기 창과 같은 크기 상한(30MB, 2026-10-20 AU2 #16) — 예전엔 사진 바꾸기에는 상한이 없어 큰 PDF 를 고르면 브라우저가 한참 멈췄다
      if (f.size > 30e6) { C.toast('‘' + f.name + '’ 파일이 30MB를 넘어요. 더 작은 사진이나 PDF로 골라 주세요.', true); return; }
      C.fileToJpegs(f).then(function (bl) {
        if (!bl || !bl[0] || !XEDIT) return;
        if (XEDIT.photo && XEDIT.photo.url) URL.revokeObjectURL(XEDIT.photo.url);
        XEDIT.photo = { blob: bl[0], url: URL.createObjectURL(bl[0]) };
        var im = $('xePh'); if (im) im.src = XEDIT.photo.url;
        C.toast('새 사진을 골랐어요. ‘저장’을 누르면 바뀌어요.');
      }, function () { C.toast('사진을 읽지 못했어요.', true); });
      return;
    }
    // 결재 완료 출력 고르기 칸 · 전체 선택 · 이 팀 모두 고르기는 C.fin(driving-app.js)이 받는다 — 다시 그리지 않는다(2026-10-23).
    //   C.fin 이 없는 앞 판 driving-app.js 와 섞여 실렸을 때만 아래 예전 처리(고르면 다시 그림).
    if (!FIN.old) return;
    if (t.matches && t.matches('[data-xfinsel]')) { if (t.checked) FINSEL[t.dataset.xfinsel] = 1; else delete FINSEL[t.dataset.xfinsel]; C.render(); return; }
    if (t.id === 'xFinAll') {
      cycAppr().forEach(function (a) { if (a.status === 'approved' && C.orgMatch(a.username) && finVisible(a)) { if (t.checked) FINSEL[a.id] = 1; else delete FINSEL[a.id]; } });
      C.render();
    }
  });
  // 오른쪽 「영수증 올리기」 카드에 끌어 놓기(2026-10-20 D2 시안 P_Expense) — 올리기 창을 열고 그 파일을 넣는다(창 안 끌어 놓기와 같은 길 addFiles).
  //   잠긴 기간·보내는 중이면 openUpload 가 알리고 창을 열지 않는다 — 그때는 파일을 넣지 않는다.
  ['dragenter', 'dragover'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var z = e.target && e.target.closest && e.target.closest('#xDropCard');
      if (!z) return;
      e.preventDefault(); z.classList.add('over');
    });
  });
  document.addEventListener('dragleave', function (e) {
    var z = e.target && e.target.closest && e.target.closest('#xDropCard');
    if (z && !(e.relatedTarget && z.contains(e.relatedTarget))) z.classList.remove('over');
  });
  document.addEventListener('drop', function (e) {
    var z = e.target && e.target.closest && e.target.closest('#xDropCard');
    if (!z) return;
    e.preventDefault(); z.classList.remove('over');
    var files = e.dataTransfer && e.dataTransfer.files;
    if (!files || !files.length) return;
    openUpload(XDAY);
    if ($('xDrop')) addFiles(files);
  });
  /* 결재 줄(문서)의 사람(2026-12-01 법인차 제출자 — 설계 §7-10 · 7-17) — 새 driving-app.js(C.ownerLabel 있음)면 문서의 사람: 법인차 문서는
     「제출자 · 법인차」 · 제출자 자리, 그 밖은 계정 그대로. 앞 판 driving-app.js(배포 직후 캐시)면 예전처럼 계정 아이디 · 이름(C.x ? … : 예전).
     ownArg(a) = C.orgCell · orgGroups · orgMatch · FIN.row/match/order 에 넘길 것(새 판은 결재 줄을 받는다). 「챙겨야 할 사람」은 계정 그대로(§7-17). */
  function ownArg(a) { return C.ownerLabel ? a : a.username; }
  function ownLabel(a) { return C.ownerLabel ? C.ownerLabel(a) : C.nameOf(a.username); }
  function ownName(a) { return C.ownerName ? C.ownerName(a) : C.nameOf(a.username); }
  function ownPath(a) { return C.ownerPath ? C.ownerPath(a) : C.orgPath(a.username); }
  /** 보이는 줄인가 — 「출력 안 한 것만」(2026-10-14) + 이름으로 찾기(2026-10-23). 고른 수·묶어 받기가 화면과 같은 판정. */
  function finVisible(a) { return (!C.prints || C.prints.keep('expense', a)) && FIN.match('expense', ownArg(a)); }
  // 칸을 고칠 때 식비 13,000원 비고 안내는 안내 칸 글만 바꾼다(mealLive) — 줄을 다시 그리지 않는다(커서가 튄다).

  var S0 = {
    tag: '개인경비', mode: 'x',
    rows: function () { return XAPPR || []; },
    // 결재 목록을 한 번도 받지 못했다(받은 표식이 없는 빈 목록 — loadAppr 의 catch) — 결재함이 「없어요」 대신 「불러오지 못했어요」로 말한다(2026-12-23)
    lost: function () { return XAPPR !== null && !XAPPR_SIG; },
    mine: function (cyc) { return myX(cyc); },
    reload: function () { var S = C.state(); dropItems(S.CYCKEY); return Promise.all([loadAppr(), loadItems(S.CYCKEY, false, true)]); },
    sumLine: function (a) { var s = a.snapshot || {}; return s.cost != null ? n0(s.n) + '건 · ' + won(s.cost) : ''; },
    sumHtml: sumHtml,
    extra: extra,
    previewBytes: previewBytes,
    wantSummaries: wantSums,
    // 기간 날짜는 그 문서가 상신 때 굳힌 범위(docSpan — 고정본 요약을 받기 전 · {cycle} 만 받으면 지금 규칙, 2026-12-21)
    cycName: function (a) { return cycName(a.cycle) + ' (' + docSpan(a) + ') · 개인경비 지출결의'; },
    cycLabel: function (a) { return cycName(a.cycle) + ' (' + docSpan(a) + ')'; },
    docSpan: docSpan,
    submitHead: function () {
      var S = C.state(), x = ITEMS[itemKey(false, S.CYCKEY)], rows = ((x && x.rows) || []).filter(function (it) { return it.username === me(); });
      var T = sums(rows), warn = [];
      if (!rows.length) warn.push('이 기간에 올린 경비가 없어요. 먼저 영수증을 올려 주세요.');
      // 식비 13,000원(2026-11-02 SPEC §3) — 비고에 이름·사유가 아직 없는 줄만(X07 과 같은 줄). 이름을 적은 줄은 알리지 않는다
      //   괄호 없이(이 창 글은 HTML 이 아니라 「(혼자면 / 사유)」로 갈릴 수 있다 — 2026-11-02 화면 검토 L2)
      if (T.need) warn.push('13,000원 넘는 식비 ' + n0(T.need) + '건은 비고에 함께한 분 이름이나 사유를 적어 주세요. 상신은 할 수 있고 결재자도 같이 봐요.');
      var noUse = rows.filter(function (it) { return !String(it.usage || '').trim(); }).length;
      if (noUse) warn.push('사용내역이 빈 줄이 ' + n0(noUse) + '건 있어요.');
      return { title: cycName(S.CYCKEY) + ' 개인경비 상신', sub: xSpanKey(S.CYCKEY) + ' · ' + n0(T.n) + '건 · ' + won(T.all), warn: warn };
    },
    rangeHi: function () { var S = C.state(); return xRangeKey(S.CYCKEY).hi; },
    /** 문서 금액(2026-12 사업부별 결재란 — 연구소 개인경비 전결) — 그 기간 내 줄(submitHead 와 같은 줄)을 받았으면 ApprBoxes.docAmount(서버 expenseTotals cost 와 같은 셈), 못 받았으면 null */
    docAmount: function () {
      var S = C.state(), x = ITEMS[itemKey(false, S.CYCKEY)];
      if (!x || !x.rows || !window.ApprBoxes) return null;
      return window.ApprBoxes.docAmount(x.rows.filter(function (it) { return it.username === me(); }));
    },
    beforeSubmit: beforeSubmit,
    verifyView: 'x_verify'
  };
  return {
    views: { x_month: viewMonth, x_verify: viewVerify, xa_close: viewAdminClose, xa_list: viewAdminList, xa_final: viewAdminFinal, xa_people: viewAdminPeople },
    admin: ADMIN_X,
    orgbar: ADMIN_X,
    orgUsers: orgUsers,
    kinds: { expense: S0 },
    // range·status: 마감 뒤 며칠(GRACE_DAYS) 동안 처음 보일 기간·마감 띠(driving-app.js defCyc·graceBand, 2026-10-20)
    period: { mode: 'x', views: XVIEWS, current: xCurrent, span: xSpan, band: band, tag: tag, range: xRange,
      status: function (k) { var a = myX(k); return a ? a.status : ''; },
      row: function (k) { return myX(k) || null; },            // 포털 한 줄이 정정 열기를 「정정 중」으로 가른다(2026-10-21)
      // 「이번 기간 내역 없음」 효력(2026-11-02) — 마감 띠(graceBand)·포털 hint 가 쓴다. true·false = 안다 · null = 그 기간 줄을 받지 않아 모름(효력 없음으로 친다)
      none: function (k) { return noneOn(k); } },
    load: loadWith,
    onGo: function (v, prev) {
      if (v === 'x_verify') FRESH = {};
      if (v === 'xa_list' && prev !== 'xa_close') XL = { cat: 'all', who: '', meal: false };
      if (ADMIN_X.indexOf(v) >= 0 && isAdmin()) loadItems(C.state().CYCKEY, true);
    },
    onCycle: function () { XDAY = ''; FINSEL = {}; },
    dirty: function () {
      if (X_SENDING) return true;
      if ($('xDrop') && XUP.items.length && !XUP.sent) return true;
      if ($('btnXEditGo') && XEDIT && (XEDIT.photo || JSON.stringify(editVals()) !== XEDIT.before)) return true;
      return false;
    }
  };
});
