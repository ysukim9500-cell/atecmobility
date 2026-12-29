/* ═══════════════════════════════════════════════════════════════════════════
   drv-prints.js — 결재 완료 문서 출력 기록 (2026-10-14 사용자: 「출력했는지 체크 · 출력 횟수」)
   ---------------------------------------------------------------------------
   운행일지(drv-verify.js) · 개인경비(drv-expense.js) · 법인카드(drv-card.js) · 퀵(drv-quick.js)이 같이 쓴다 — C.prints.
     · log(kind, ids, fmt)  출력 한 번 남기기. ★ 기다리지 않는다(보내 놓고 잊는다). 실패해도 콘솔에만 — 출력은 이미 끝났다.
     · badge(kind, a)       결재 완료 문서 딱지: 「미출력」 / 「출력 N회 · 마지막 MM.DD HH:MM 이름」(한국시간). 누르면 전체 기록 창.
     · bindOut(foot, kind, ids, url)  PDF 결과 창의 「내려받기」(pdf) · 「열기 · 인쇄」(print) 링크를 누를 때 남긴다.
     · onlyBtn(kind) / keep(kind, a)  관리 화면 「출력 안 한 것만」 단추 · 거르기.
   kind = 'driving' · 'expense' · 'card' · 'quote'(견적 — 2026-12-07) · 'quick'(퀵 — 2026-12-29) (서버 approval_prints.kind · approval-act 의 kind 와 같은 이름).
   서버: approval_print_log · approval_print_stats(여러 건 한 번에) · approval_print_history (20261014110000_approval_prints.sql).
   함수가 아직 없거나(적용 전) 실패하면 딱지·단추를 숨긴다 — 「미출력」으로 잘못 말하지 않는다.
   ═══════════════════════════════════════════════════════════════════════════ */
(window.DrvExtQ = window.DrvExtQ || []).push(function (C) {
  'use strict';
  var esc = C.esc, n0 = C.n0;
  var KINDS = { driving: 1, expense: 1, card: 1, quote: 1, quick: 1 };      // 견적(2026-12-07) — 받은 기록은 서버 quote-act 가 고객 제출본을 줄 때 남긴다(검토용은 세지 않음)
  var FMT = { pdf: 'PDF 다운로드', xlsx: '엑셀', print: 'PDF 열기·인쇄' };
  // ST[kind][id] = undefined(아직 모름) · null(볼 수 없음·결재 완료 아님) · {n, last_at, last_by, last_name, last_format, n_pdf, n_xlsx, n_print}
  var ST = { driving: {}, expense: {}, card: {}, quote: {}, quick: {} };
  var PEND = { driving: {}, expense: {}, card: {}, quote: {}, quick: {} }, ASKING = { driving: {}, expense: {}, card: {}, quote: {}, quick: {} };
  var FAIL = { driving: 0, expense: 0, card: 0, quote: 0, quick: 0 };          // 요약을 못 받은 때 — 1분 동안 다시 묻지 않고 딱지를 숨긴다
  var ONLY = { driving: false, expense: false, card: false, quote: false, quick: false };
  // VER[kind][id] = 요약을 받을 때의 결재 완료 시각(closed_at). 정정 열기 → 다시 결재 완료되면 closed_at 이 바뀐다 —
  //   그때는 받은 요약(옛 판의 출력 횟수)을 버리고 다시 묻는다(2026-10-14 검증로봇: 같은 세션에서 옛 횟수가 남던 것).
  var VER = { driving: {}, expense: {}, card: {}, quote: {}, quick: {} };
  var TIMER = null;

  function rpc(name, body) {
    return C.apiRetry('/rest/v1/rpc/' + name, { method: 'POST', body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) throw new Error((j && (j.message || j.error)) || ('HTTP ' + r.status));
        return j;
      });
    });
  }
  /** 한국시간 MM.DD HH:MM */
  function kst(iso, withYear) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return '';
    var d = new Date(t + 9 * 3600e3), p = function (v) { return (v < 10 ? '0' : '') + v; };
    return (withYear ? d.getUTCFullYear() + '.' : '') + p(d.getUTCMonth() + 1) + '.' + p(d.getUTCDate()) + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes());
  }
  function down(kind) { return FAIL[kind] && Date.now() - FAIL[kind] < 60000; }
  /** 이 결재 건의 받아 둔 요약 — 결재 완료 시각이 바뀌었으면(정정 뒤 재결재) 버리고 undefined(아직 모름). */
  function cur(kind, a) {
    var v = String(a.closed_at || '');
    if (VER[kind][a.id] !== v) { VER[kind][a.id] = v; delete ST[kind][a.id]; }
    return ST[kind][a.id];
  }

  /* ── 요약 받기 — 화면을 그리는 동안 모았다가 종류마다 한 번에 ── */
  function want(kind, ids) {
    if (!KINDS[kind] || down(kind)) return;
    var any = false;
    (ids || []).forEach(function (id) {
      if (id == null || ST[kind][id] !== undefined || ASKING[kind][id]) return;
      PEND[kind][id] = 1; any = true;
    });
    if (any && !TIMER) TIMER = setTimeout(flush, 0);
  }
  // 서버 approval_print_stats 는 한 번에 앞 500개만 본다((p_ids)[1:500]) — 그보다 많으면 나눠 묻는다(2026-10-20 AU2 #16:
  //   예전엔 한 번에 보내 501번째부터는 답이 없어 딱지가 「볼 수 없음」으로 숨었다).
  var STATS_MAX = 500;
  function flush() {
    TIMER = null;
    Object.keys(PEND).forEach(function (kind) {
      var all = Object.keys(PEND[kind]).map(Number).filter(isFinite);
      PEND[kind] = {};
      for (var i = 0; i < all.length; i += STATS_MAX) ask(kind, all.slice(i, i + STATS_MAX));
    });
  }
  function ask(kind, ids) {
    ids.forEach(function (id) { ASKING[kind][id] = 1; });
    rpc('approval_print_stats', { p_kind: kind, p_ids: ids }).then(function (rows) {
      var by = {};
      (Array.isArray(rows) ? rows : []).forEach(function (r) { by[r.approval_id] = r; });
      ids.forEach(function (id) { ST[kind][id] = by[id] || null; delete ASKING[kind][id]; });
      FAIL[kind] = 0;
      repaint();
    }).catch(function (e) {
      ids.forEach(function (id) { delete ASKING[kind][id]; });
      if (!FAIL[kind]) console.warn('출력 기록 요약을 받지 못했습니다(딱지를 숨깁니다):', (e && e.message) || e);
      FAIL[kind] = Date.now();
      repaint();
    });
  }
  /** 받은 요약을 화면에 — 칸에 글을 치는 중이면 다시 그리지 않는다(커서가 튄다). 다음에 그릴 때 붙는다.
   *  보던 자리 그대로 다시 그린다(본체 조용히 다시 그리기 C.repaintKeep — 2026-11-25 묶음 E 고침 1). 그냥 다시 그리면 바뀜 표식으로 결재 완료가 들어온 뒤
   *  이 요약이 늦게(수십 ms) 와 붙는 「미출력」 딱지가 좁은 폭(360)에서 결재 띠를 한 줄 키워 그 아래 운행 줄이 56px 밀렸다. 그 길이 없는 판이면 예전처럼 */
  //   본체가 맡아 주는 판(C.keepHold 있음 — 2026-12-01)이면 늘 C.repaintKeep: 칸에 적는 중이면 본체가 맡아 두었다가 칸을 뗄 때 그린다(그때 요약이 붙는다).
  //   앞 판 본체면 지금처럼 적는 중엔 건너뛴다(칩 칸 · contenteditable 도 적는 칸으로 본다)
  function repaint() {
    var a = document.activeElement;
    if (typeof C.keepHold === 'function') { C.repaintKeep(); return; }
    if (a && ((/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox') || a.isContentEditable)) return;
    if (typeof C.repaintKeep === 'function') C.repaintKeep(); else C.render();
  }

  /* ── 남기기 ── */
  function log(kind, ids, fmt) {
    if (!KINDS[kind] || !FMT[fmt]) return;
    (Array.isArray(ids) ? ids : [ids]).forEach(function (id) {
      if (id == null) return;
      // ★ 기다리지 않는다 — 출력은 이미 끝났다. 실패하면 콘솔에만.
      rpc('approval_print_log', { p_kind: kind, p_id: Number(id), p_format: fmt }).then(function () {
        delete ST[kind][id];
        want(kind, [id]);
      }).catch(function (e) {
        console.warn('출력 기록을 남기지 못했습니다(출력은 됐습니다):', kind, id, fmt, (e && e.message) || e);
      });
    });
  }
  /** PDF 결과 창의 링크 — 「내려받기」(download 속성) = pdf, 「열기 · 인쇄」 = print. 누를 때마다 한 번. */
  function bindOut(foot, kind, ids, url) {
    if (!foot || !KINDS[kind] || !ids || !ids.length) return;
    Array.prototype.forEach.call(foot.querySelectorAll('a[href]'), function (a) {
      if (url && a.getAttribute('href') !== url) return;
      var fmt = a.hasAttribute('download') ? 'pdf' : 'print';
      var hit = function (e) { if (e.type === 'auxclick' && e.button !== 1) return; log(kind, ids, fmt); };
      a.addEventListener('click', hit); a.addEventListener('auxclick', hit);
    });
  }

  /* ── 딱지 ── */
  function badge(kind, a) {
    if (!a || a.status !== 'approved' || !KINDS[kind]) return '';
    var s = cur(kind, a);
    if (s === undefined) { want(kind, [a.id]); return ''; }
    if (!s || down(kind)) return '';
    // 문서 주인 — 법인차 문서는 「제출자 · 법인차」(C.ownerLabel, 2026-12-01 — 앞 판 driving-app.js 면 계정 이름 그대로)
    var key = esc(kind + ':' + a.id), CR = C.CR || window.CycleRules, cy = CR.parse(a.cycle),
      who = esc([C.ownerLabel ? C.ownerLabel(a) : C.nameOf(a.username), cy ? CR.name(cy) : String(a.cycle || '')].filter(Boolean).join(' · '));   // 기간 없는 견적은 이름만(2026-12-07)   // 다른 창과 같은 「2026년 9월분」(2026-10-15) · 「2026년 12월분 2차」(연말 추가 기간, 2026-10-20)
    if (!s.n) {
      return '<button type="button" class="prb none" data-prhist="' + key + '" data-prwho="' + who + '" title="아직 아무도 출력하지 않았어요. 누르면 출력 기록이 열려요.">미출력</button>';
    }
    var tip = [s.n_pdf ? FMT.pdf + ' ' + n0(s.n_pdf) + '회' : '', s.n_print ? FMT.print + ' ' + n0(s.n_print) + '회' : '',
      s.n_xlsx ? FMT.xlsx + ' ' + n0(s.n_xlsx) + '회' : ''].filter(Boolean).join(' · ');
    // 두 덩어리(「출력 N회 ·」 · 「마지막 MM.DD HH:MM 이름」) — 칸이 좁으면 그 사이에서 줄을 바꾼다(2026-10-21 매뉴얼 로봇:
    //   한 줄로만 늘어나 1280 결재 완료 출력 표가 칸보다 넓어지고 「정정 열기」가 밀려났다). 글자는 예전과 같다.
    return '<button type="button" class="prb done" data-prhist="' + key + '" data-prwho="' + who + '" title="' + esc(tip + '. 누르면 전체 출력 기록이 열려요.') + '">' +
      '<span>출력 ' + n0(s.n) + '회 ·</span> <span>마지막 ' + esc(kst(s.last_at)) + ' ' + esc(s.last_name || s.last_by || '') + '</span></button>';
  }
  function stat(kind, id) { return KINDS[kind] ? ST[kind][id] : undefined; }

  /* ── 「출력 안 한 것만」 ── */
  function onlyBtn(kind) {
    if (!KINDS[kind] || down(kind)) return '';
    return '<button type="button" class="btn sm' + (ONLY[kind] ? ' pri' : '') + '" data-pronly="' + kind + '" aria-pressed="' + ONLY[kind] + '">출력 안 한 것만</button>';
  }
  /** 거른 뒤에도 남길 문서인가 — 아직 요약을 모르면(받는 중·실패) 남긴다. */
  function keep(kind, a) {
    if (!ONLY[kind] || down(kind)) return true;
    var s = cur(kind, a);
    return !s || !s.n;
  }
  function only(kind) { return !!ONLY[kind] && !down(kind); }

  /* ── 전체 기록 창 ── */
  function openHist(kind, id, who) {
    C.openPanel('출력 기록', who || '',
      '<div class="pdfwait"><div class="spin"></div><div role="status">출력 기록을 불러오는 중…</div></div>',
      '<span style="flex:1"></span><button class="btn" data-close>닫기</button>');
    var body = C.$('pBody'), mine = function () { return C.$('pBody') === body && C.$('panel').classList.contains('open') && body.querySelector('.pdfwait'); };
    rpc('approval_print_history', { p_kind: kind, p_id: Number(id) }).then(function (rows) {
      if (!mine()) return;
      rows = Array.isArray(rows) ? rows : [];
      var cur = rows.filter(function (r) { return r.cur !== false; }).length;
      body.innerHTML = !rows.length
        ? C.blank('아직 아무도 출력하지 않았어요.', '결재 완료 문서를 PDF·엑셀로 다운로드하거나 ‘열기 · 인쇄’로 열면 여기에 기록돼요.', 'stamp')
        : '<div class="anote" style="margin-top:0">이번 결재 완료 후 <b>' + n0(cur) + '회</b> 출력됐어요. 시각은 한국시간이에요.' +
          (rows.length > cur ? ' 정정 전 판의 출력 ' + n0(rows.length - cur) + '회는 흐리게 보이고 횟수에 넣지 않아요.' : '') + '</div>' +
          '<div class="panel" style="margin-top:12px"><div class="scroll"><table class="prhist"><thead><tr><th>날짜·시각</th><th>이름</th><th>형식</th></tr></thead><tbody>' +
          rows.map(function (r) {
            return '<tr' + (r.cur === false ? ' class="old"' : '') + '><td>' + esc(kst(r.at, true)) + '</td><td>' + esc(r.name || r.username || '') +
              (r.cur === false ? ' <span class="dim">(정정 전 판)</span>' : '') + '</td><td>' + esc(FMT[r.format] || r.format || '') + '</td></tr>';
          }).join('') + '</tbody></table></div></div>';
    }).catch(function (e) {
      if (!mine()) return;
      console.warn('출력 기록을 받지 못했습니다:', (e && e.message) || e);
      body.innerHTML = '<div class="awarn">' + C.ic('alert', 15) + '<span>출력 기록을 불러오지 못했어요. 잠시 후 다시 해 주세요.</span></div>';
    });
  }

  document.addEventListener('click', function (e) {
    var el;
    if ((el = e.target.closest('[data-prhist]'))) {
      var p = el.dataset.prhist.split(':');
      openHist(p[0], p[1], el.dataset.prwho);
      return;
    }
    if ((el = e.target.closest('[data-pronly]'))) {
      var k = el.dataset.pronly;
      // 거르기를 바꾸면 목록 자체가 달라진다 — 표 안쪽 스크롤은 맨 위에서(다른 다시 그리기는 그 자리 그대로, 2026-10-23)
      if (KINDS[k]) { ONLY[k] = !ONLY[k]; if (C.keepDrop) C.keepDrop(); C.render(); }
    }
  });

  /** 받아 둔 요약을 버리고 다시 묻는다 — 서버가 기록을 남기는 받기(견적 고객 제출본, 2026-12-07) 뒤에 */
  function drop(kind, id) { if (!KINDS[kind] || id == null) return; delete ST[kind][id]; want(kind, [id]); }
  C.prints = { log: log, bindOut: bindOut, badge: badge, want: want, stat: stat, onlyBtn: onlyBtn, keep: keep, only: only, kst: kst, drop: drop };
  return {};
});
