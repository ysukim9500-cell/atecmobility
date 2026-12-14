/* ═══════════════════════════════════════════════════════════════════════════
   quote-view.js — 견적서 화면 순수 계산 (2026-12-07)
   · 상태 글자·유효기간 D-day·검토 지적 묶기·상신 가능 판정·금액 글·비교 표 줄. DOM·네트워크 없음.
   · 추가 묶음(2026-12-09): 쟁점 점검표 줄 · 상신 가능 판정의 쟁점 조건 · 고객 카드 견적가 흐름 그래프 점.
   · 날짜는 'YYYY-MM-DD' 글(KST 기준) — 하루 차이는 연·월·일 숫자로 센다(Date 로 읽지 않는다).
   · 문자열 비교는 < > 로만, 천 단위 쉼표는 정규식으로(toLocaleString 금지).
   브라우저(window.QuoteView)·Node(require) 양쪽.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QuoteView = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function str(v) { return String(v == null ? '' : v); }
  function cmpS(a, b) { a = str(a); b = str(b); return a < b ? -1 : a > b ? 1 : 0; }
  // 번호 차례 — 둘 다 숫자로 읽히면 숫자로(9 가 10 앞), 아니면 글로
  function cmpId(a, b) {
    var x = Number(a), y = Number(b);
    return a != null && b != null && isFinite(x) && isFinite(y) ? x - y : cmpS(a, b);
  }
  function n0(v) {
    var x = Math.round(Number(v) || 0), neg = x < 0;
    return (neg ? '-' : '') + String(Math.abs(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  // 'YYYY-MM-DD' → 달력 일련번호(1970-01-01 = 0). 형식이 틀리면 null.
  function dayNo(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str(s));
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    // 민 알고리즘(civil → days)
    y -= mo <= 2 ? 1 : 0;
    var era = Math.floor(y / 400), yoe = y - era * 400;
    var doy = Math.floor((153 * (mo + (mo > 2 ? -3 : 9)) + 2) / 5) + d - 1;
    var doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
    return era * 146097 + doe - 719468;
  }

  function dday(validUntil, today) {
    var a = dayNo(validUntil), b = dayNo(today);
    if (a == null || b == null) return '';
    var diff = a - b;
    if (diff === 0) return 'D-day';
    return diff > 0 ? 'D-' + diff : '지남 ' + (-diff) + '일';
  }

  // 작성 중 · 결재 중 · 반려 · (결재 끝 → 수주/실주/보류/유효기간 지남/결재 끝). 회수(withdrawn)는 다시 고칠 수 있으니 「작성 중」.
  function statusText(row) {
    var r = row || {}, s = r.status;
    if (s === 'submitted') return '결재 중';
    if (s === 'rejected') return '반려';
    if (s === 'approved') {
      if (r.outcome === 'won') return '수주';
      if (r.outcome === 'lost') return '실주';
      if (r.outcome === 'hold') return '보류';
      if (r.valid_until && r.today && str(r.valid_until) < str(r.today)) return '유효기간 지남';
      return '결재 끝';
    }
    return '작성 중';
  }

  function markedSet(marks) {
    var o = {};
    (marks || []).forEach(function (m) { if (m && m.fid != null) o[m.fid] = true; });
    return o;
  }

  // 자리 글 → [시트, 열 순번, 행]. 「시트!C10」·「시트 C10」 꼴. 셀이 없으면(시트 이름만) 열·행 0 — 그 시트 맨 앞.
  //   열 글자는 A=1 … Z=26, AA=27(엑셀 차례) · 행은 숫자로 견준다(C5 가 C10 앞).
  function whereKey(w) {
    var s = str(w), m = /^(.*?)(?:!|\s+)\$?([A-Za-z]{1,3})\$?(\d{1,7})$/.exec(s);
    if (!m) return [s, 0, 0];
    var col = 0, L = m[2].toUpperCase();
    for (var i = 0; i < L.length; i++) col = col * 26 + (L.charCodeAt(i) - 64);
    return [m[1], col, +m[3]];
  }
  // 화면 차례: 규칙(rule) 먼저, 그 안에서 시트 이름 차례 → 열 → 행(자연 차례), 같으면 fid.
  function orderFindings(a, b) {
    var ra = a.src === 'rule' ? 0 : 1, rb = b.src === 'rule' ? 0 : 1;
    if (ra !== rb) return ra - rb;
    var ka = whereKey(a.where), kb = whereKey(b.where);
    return cmpS(ka[0], kb[0]) || (ka[1] - kb[1]) || (ka[2] - kb[2]) || cmpS(a.where, b.where) || cmpS(a.fid, b.fid);
  }

  // 등급은 「확인」만 처리할 것 — 그 밖(참고 · 모르는 값 · 빈 값)은 모두 참고(info).
  function groupFindings(findings, marks) {
    var done = markedSet(marks), out = { need: [], done: [], info: [] };
    (findings || []).filter(Boolean).slice().sort(orderFindings).forEach(function (f) {
      if (f.level === '확인') (done[f.fid] ? out.done : out.need).push(f);
      else out.info.push(f);
    });
    return out;
  }

  // 화면에 그릴 차례 — 처리 표시와 상관없이 확인(규칙 → AI, 자연 차례) 먼저, 참고 뒤. 처리해도 카드 자리가 바뀌지 않는다.
  function ordered(findings) {
    var g = groupFindings(findings, []);
    return g.need.concat(g.info);
  }

  /* ── 쟁점 점검표(추가 묶음) ── */
  // 고른 쟁점인가 — 반영함, 또는 해당 없음 + 사유가 앞뒤 빈칸 빼고 2자 이상(서버가 1자는 거절한다).
  //   글자 수는 서버 char_length 처럼 센다(짝 글자 하나도 한 글자).
  function issueChosen(r) {
    if (r.choice === 'reflected') return true;
    return r.choice === 'na' && str(r.reason).trim().replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '_').length >= 2;
  }
  // 점검표 줄 — issues = 서버가 준 쟁점 [{id, topic, status, …}], checks = 이 판의 선택 [{issue_id, choice, reason}].
  //   need = 열린(open · carry) 쟁점 — 상신 전에 골라야 한다. 차례: need 먼저 번호 차례, 그다음 나머지 번호 차례.
  //   선택은 reflected · na 만(모르는 값은 null) · 사유가 없으면 ''. issues 가 목록이 아니면 [].
  function issueRows(issues, checks) {
    if (!Array.isArray(issues)) return [];
    var by = {};
    (Array.isArray(checks) ? checks : []).forEach(function (c) { if (c && c.issue_id != null) by[c.issue_id] = c; });
    return issues.filter(function (i) { return i && i.id != null; }).map(function (i) {
      var c = by[i.id], st = str(i.status);
      return { id: i.id, topic: str(i.topic), status: st, choice: c && (c.choice === 'reflected' || c.choice === 'na') ? c.choice : null,
        reason: c ? str(c.reason) : '', need: st === 'open' || st === 'carry' };
    }).sort(function (a, b) { return (a.need === b.need ? 0 : a.need ? -1 : 1) || cmpId(a.id, b.id); });
  }

  // 상신 가능 판정 — 서버 quote_submit 과 같은 차례로 첫 걸림을 알린다.
  //   ① 판 · sha 가 검토와 다름 ② 안 고른 열린 쟁점(issueState.rows 의 need 줄) ③ 검토의 쟁점 지문(review.issues_fp)이 지금 지문과 다름
  //   ④ 처리 안 한 확인 지적.
  //   issueState = { rows: issueRows(…), fp: 서버가 준 지금 지문(get · issue_check 응답의 issues_fp) } — 화면은 지문을 만들지 않고 견주기만 한다.
  //   검토에 지문이 없으면(옛 검토) 다른 것으로 본다(서버와 같다). issueState 를 안 넘기면(undefined · null) ② · ③ 없이 1단계 판정 그대로.
  function canSubmit(review, marks, curVer, curSha, issueState) {
    var stale = { ok: false, why: '검토를 다시 받아 주세요' };
    if (!review || !review.sha256 || str(review.ver) !== str(curVer) || str(review.sha256) !== str(curSha)) return stale;
    if (issueState != null) {
      var left = (Array.isArray(issueState.rows) ? issueState.rows : []).filter(function (r) { return r && r.need && !issueChosen(r); }).length;
      if (left > 0) return { ok: false, why: '쟁점 ' + left + '개를 골라 주세요' };
      if (!review.issues_fp || review.issues_fp !== issueState.fp) return stale;
    }
    var n = groupFindings(review.findings, marks).need.length;
    if (n > 0) return { ok: false, why: '확인할 지적이 ' + n + '개 남았어요' };
    return { ok: true, why: '' };
  }

  function won(n) { return n0(n) + '원'; }

  function diffRows(diff) {
    return ((diff && diff.cells) || []).map(function (c) {
      return { where: str(c.sheet) + ' ' + str(c.cell), before: str(c.before), after: str(c.after), tag: c.formulaOnly ? '수식' : '값' };
    });
  }

  /* ── 나중에 찾아보기(Task 12-2) ── */
  var QTYPE = { install: '설치', staff: '상주', incident: '건당', annual: '통합', etc: '기타' };
  var OUTCOME = { won: '수주', lost: '실주', hold: '보류' };
  var SCOPES = ['mine', 'dept', 'all_visible'];
  // ISO 시각 → 한국 시각 { day:'MM.DD', ymd:'YYYY-MM-DD', time:'HH:MM' }. 못 읽으면 null.
  function kst(iso) {
    var t = Date.parse(str(iso));
    if (!isFinite(t) || !str(iso)) return null;
    var s = new Date(t + 9 * 3600e3).toISOString();
    return { ymd: s.slice(0, 10), day: s.slice(5, 7) + '.' + s.slice(8, 10), time: s.slice(11, 16) };
  }
  // 금액 칸 글 → 원 단위 0 이상 정수(쉼표 · 빈칸 허용) · 아니면 undefined
  function amountOf(v) {
    if (typeof v === 'number') return isFinite(v) && v >= 0 && Math.floor(v) === v ? v : undefined;
    var s = str(v).replace(/[,\s]/g, '');
    return /^\d{1,15}$/.test(s) ? Number(s) : undefined;
  }
  // 찾기 칸 → list 요청 본문. 빈 칸은 넣지 않는다 · 기간 기준은 처음 저장일(created)이 기본 · 범위는 볼 수 있는 전체가 기본 · 쪽은 1부터.
  function filterQuery(form) {
    var f = form || {}, b = { op: 'list' };
    var q = str(f.q).trim();
    if (q) b.q = q;
    if (/^\d{4}-\d{2}-\d{2}$/.test(str(f.from))) b.from = str(f.from);
    if (/^\d{4}-\d{2}-\d{2}$/.test(str(f.to))) b.to = str(f.to);
    b.date_on = f.date_on === 'closed' ? 'closed' : 'created';
    ['qtype', 'status', 'outcome'].forEach(function (k) { if (str(f[k])) b[k] = str(f[k]); });
    var mn = amountOf(f.min), mx = amountOf(f.max);
    if (mn !== undefined && str(f.min) !== '') b.min = mn;
    if (mx !== undefined && str(f.max) !== '') b.max = mx;
    b.scope = SCOPES.indexOf(f.scope) >= 0 ? f.scope : 'all_visible';
    var p = Math.floor(Number(f.page) || 0);
    b.page = p >= 1 ? p : 1;
    return b;
  }
  // 거꾸로 된 범위 — 서버가 400 으로 거절할 조건은 보내지 않는다(12-2 고침 1). 맞으면 ''.
  function rangeError(form) {
    var b = filterQuery(form);
    if (b.min !== undefined && b.max !== undefined && b.min > b.max) return '최소 금액이 최대보다 커요.';
    if (b.from && b.to && b.from > b.to) return '시작일이 끝일보다 늦어요.';
    return '';
  }
  // 걸린 찾기 조건 수(찾기 줄 단추의 숫자) — 기간(시작 · 끝 어느 하나라도) · 종류 · 상태 · 수주 · 견적가(어느 쪽이라도). 글자 · 범위 · 쪽은 세지 않는다.
  function filterCount(form) {
    var b = filterQuery(form), n = 0;
    if (b.from || b.to) n++;
    if (b.qtype) n++;
    if (b.status) n++;
    if (b.outcome) n++;
    if (b.min !== undefined || b.max !== undefined) n++;
    return n;
  }
  // 이력 한 줄들 — 서버가 시각 차례로 준 것 그대로. 날짜 칸은 그날 첫 줄에만(같은 날은 ''). nameOf 가 있으면 누가(아이디)를 이름으로.
  function timelineRows(events, nameOf) {
    var last = '';
    return (events || []).filter(Boolean).map(function (e) {
      var k = kst(e.at), who = str(e.who);
      if (who && typeof nameOf === 'function') who = str(nameOf(who)) || who;
      var day = k && k.ymd !== last ? k.day : '';
      if (k) last = k.ymd;
      return { day: day, time: k ? k.time : '', who: who, type: str(e.type), text: str(e.text) };
    });
  }
  // 목록 엑셀 — Xlsx.table 입력 { sheet, cols, rows }. 칸: 견적번호 · 고객 · 건명 · 종류 · 견적가(숫자) · 상태 · 수주 · 결재 끝난 날(한국 날짜)
  function listSheet(rows) {
    return {
      sheet: '견적 목록',
      cols: [{ t: '견적번호', a: 'c' }, { t: '고객' }, { t: '건명' }, { t: '종류', a: 'c' }, { t: '견적가', n: true }, { t: '상태', a: 'c' }, { t: '수주', a: 'c' }, { t: '결재 끝난 날', a: 'c' }],
      rows: (rows || []).filter(Boolean).map(function (r) {
        var k = r.status === 'approved' ? kst(r.closed_at) : null;
        var amt = typeof r.amount === 'number' && isFinite(r.amount) ? r.amount : null;
        return [str(r.no), str(r.customer), str(r.title), QTYPE[r.qtype] || '', amt, statusText({ status: r.status }), OUTCOME[r.outcome] || '', k ? k.ymd : ''];
      })
    };
  }

  /* ── 고객 카드 견적가 흐름 그래프(추가 묶음) ── */
  // 날짜 글 → 그날 0시 한국 시각(ms) — 그래프는 한국 날짜 단위라 같은 날이면 시각이 달라도 같은 값.
  //   시각이 붙은 ISO('YYYY-MM-DDT…')는 먼저 한국 날짜로 바꾼다(kst) · 'YYYY-MM-DD' 는 그대로(Date 로 읽지 않는다). 못 읽으면 null.
  function timeOf(v) {
    var s = str(v), k = /^\d{4}-\d{2}-\d{2}T/.test(s) ? kst(s) : null;
    if (k) s = k.ymd;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { var d = dayNo(s); return d == null ? null : d * 864e5 - 9 * 3600e3; }
    return null;
  }
  function r1(v) { return Math.round(v * 10) / 10; }
  var TREND_PAD = 8;   // 좌우 여유(px)
  // 그래프 점 — quotes = [{id, date, amount, outcome}], w · h = 그림 폭 · 높이 → [{id, x, y, amount, outcome}].
  //   견적가가 숫자가 아니면(null 포함) · 날짜를 못 읽으면 건너뛴다. 날짜(같으면 번호) 차례.
  //   x = 날짜 비례로 좌우 8px 안쪽 · 점 하나이거나 모두 같은 날이면 가운데(w/2). 폭이 16px 이하면 쓸 폭이 0 이라 모든 점이 가운데(w/2).
  //   y = 큰 값이 위. 축은 0 기준이 아니라 최소~최대에 그 폭의 10% 여유 — 모두 같으면 그 값의 ±10%(0 원이면 ±1)라 가운데 높이(h/2).
  //   좌표는 소수 한 자리. 폭 · 높이가 0 이하(또는 숫자 아님)이면 [].
  function trendPoints(quotes, w, h) {
    w = Number(w); h = Number(h);
    if (!Array.isArray(quotes) || !(isFinite(w) && w > 0 && isFinite(h) && h > 0)) return [];
    var pts = [];
    quotes.forEach(function (q) {
      if (!q || typeof q.amount !== 'number' || !isFinite(q.amount)) return;
      var t = timeOf(q.date);
      if (t != null) pts.push({ q: q, t: t });
    });
    if (!pts.length) return [];
    pts.sort(function (a, b) { return (a.t - b.t) || cmpId(a.q.id, b.q.id); });
    var t0 = pts[0].t, t1 = pts[pts.length - 1].t, lo = Infinity, hi = -Infinity;
    pts.forEach(function (p) { lo = Math.min(lo, p.q.amount); hi = Math.max(hi, p.q.amount); });
    var m = hi > lo ? (hi - lo) * 0.1 : (Math.abs(lo) * 0.1 || 1);
    lo -= m; hi += m;
    var px = Math.min(TREND_PAD, w / 2);
    return pts.map(function (p) {
      var x = t1 > t0 ? px + (p.t - t0) / (t1 - t0) * (w - 2 * px) : w / 2;
      return { id: p.q.id, x: r1(x), y: r1((hi - p.q.amount) / (hi - lo) * h), amount: p.q.amount, outcome: p.q.outcome == null ? null : str(p.q.outcome) };
    });
  }

  return { statusText: statusText, dday: dday, groupFindings: groupFindings, ordered: ordered, canSubmit: canSubmit, won: won, diffRows: diffRows,
    filterQuery: filterQuery, filterCount: filterCount, rangeError: rangeError, timelineRows: timelineRows, listSheet: listSheet,
    issueRows: issueRows, trendPoints: trendPoints };
});
