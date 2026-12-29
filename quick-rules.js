/* ═══════════════════════════════════════════════════════════════════════════
   quick-rules.js — 퀵 사용내역 셈 (2026-12-29, docs/quick/WEB.md 「나」)
   ---------------------------------------------------------------------------
   · 셈만 한다(화면 · 서버를 만지지 않는다): 기간 · 합계 · 이름 제안 · 부른 분 묶음 · 엑셀 읽기 · 같은 줄 맞추기. SheetJS(XLSX)는 부르는 쪽이 넘긴다.
   · 줄(Row)은 DB quick_items 의 칸 이름 그대로. used_at 은 한국 시각 글자 — 'YYYY-MM-DD HH:MM:SS'(엑셀에서 읽은 것) · 'YYYY-MM-DDTHH:MM:SS'(DB 에서 온 것) 둘 다 받는다.
   · 기간은 늘 전달 21일 ~ 그달 20일(연말에도 그대로 — cycle-rules.js 의 설정과 상관없다). 열쇠 'YYYY-MM'.
   · 날짜는 모두 글자와 UTC 셈으로만 다룬다 — 컴퓨터 시간대를 타면 20일 밤 줄이 다음 달로 넘어간다.
   브라우저(window.QuickRules) · Node(require) 양쪽.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QuickRules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function str(v) { return String(v == null ? '' : v); }
  function cmpS(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

  /* ── 글 ── */
  var CTRL = /[\x00-\x1F\x7F]/g;                                              // 줄바꿈 · 탭 · 제어문자 → 빈칸
  var GONE = new RegExp('[' + String.fromCharCode(0x200B, 0x2060, 0xFEFF) + ']', 'g');   // 폭 없는 글자
  /** 빈칸(줄바꿈 · 전각 포함)을 한 칸으로 접고 양끝을 자른 글. 풀어쓴 한글(맥에서 온 글)은 모아 쓴다. */
  function norm(v) {
    var s = str(v);
    if (s.normalize) s = s.normalize('NFC');
    return s.replace(GONE, '').replace(CTRL, ' ').replace(/\s+/g, ' ').trim();
  }
  /** 빈칸을 모두 뺀 글 — 이름 · 회사명을 견줄 때. */
  function tight(v) { return norm(v).replace(/ /g, ''); }
  /** 「-」 하나만 적힌 칸은 빈 칸으로 본다(퀵 회사 명세서가 빈 칸을 「-」 로 채운다). */
  function dash(v) { var s = norm(v); return /^[-–—]+$/.test(s) ? '' : s; }

  /* ── 날짜 ── */
  function realDay(y, m, d) {
    if (!(y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return '';
    var t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? y + '-' + pad(m) + '-' + pad(d) : '';
  }
  /** 'YYYY-MM-DD'(뒤에 시각이 있어도 된다) → { y, m, d, s } · 없는 날이면 null. */
  function dayOf(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?=$|[ T])/.exec(str(v)), s = m ? realDay(+m[1], +m[2], +m[3]) : '';
    return s ? { y: +m[1], m: +m[2], d: +m[3], s: s } : null;
  }
  function addDays(s, n) {
    var p = dayOf(s), t = new Date(Date.UTC(p.y, p.m - 1, p.d + n));
    return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate());
  }
  /** 지금(밀리초) → 한국 날짜. 안 주면 지금. */
  function kstDay(ms) {
    var t = new Date((ms == null ? Date.now() : Number(ms)) + 9 * 3600e3);
    return isNaN(t.getTime()) ? '' : t.toISOString().slice(0, 10);
  }
  function kstMs(day) { return Date.parse(day + 'T00:00:00+09:00'); }

  /* ── 기간 — 「2026년 11월분」 = 2026-10-21 ~ 2026-11-20 ── */
  var KEY = /^(\d{4})-(0[1-9]|1[0-2])$/;
  function key(y, m) { return m < 1 ? (y - 1) + '-12' : m > 12 ? (y + 1) + '-01' : y + '-' + pad(m); }
  /** { key, y, m, lo, hi, loMs, endMs } — loMs = 첫날 0시, endMs = 끝날 **다음 날** 0시(모두 한국 시각). 꼴이 틀리면 null. */
  function period(cycle) {
    var g = KEY.exec(str(cycle));
    if (!g) return null;
    var y = +g[1], m = +g[2], lo = key(y, m - 1) + '-21', hi = g[0] + '-20';
    return { key: g[0], y: y, m: m, lo: lo, hi: hi, loMs: kstMs(lo), endMs: kstMs(addDays(hi, 1)) };
  }
  /** 그 날이 든 달 — 21일부터는 다음 달 몫. 못 읽으면 ''. */
  function cycleOf(day) { var p = dayOf(day); return p ? key(p.y, p.d >= 21 ? p.m + 1 : p.m) : ''; }
  /** 처음 보일 달 — 한국 날짜가 20일부터면 그달, 그 앞이면 앞달. */
  function current(nowMs) { var p = dayOf(kstDay(nowMs)); return p ? key(p.y, p.d >= 20 ? p.m : p.m - 1) : ''; }
  function prev(cycle) { var P = period(cycle); return P ? key(P.y, P.m - 1) : ''; }
  function next(cycle) { var P = period(cycle); return P ? key(P.y, P.m + 1) : ''; }
  /** 「2026년 11월분」 */
  function label(cycle) { var P = period(cycle); return P ? P.y + '년 ' + P.m + '월분' : ''; }
  /** 「11월분」 */
  function short(cycle) { var P = period(cycle); return P ? P.m + '월분' : ''; }
  function md(s) { return s.slice(5, 7) + '.' + s.slice(8, 10); }
  /** 「10.21~11.20」 */
  function span(cycle) { var P = period(cycle); return P ? md(P.lo) + '~' + md(P.hi) : ''; }
  /** 「2026년 11월분 (10.21~11.20)」 */
  function long(cycle) { var P = period(cycle); return P ? label(cycle) + ' (' + span(cycle) + ')' : ''; }
  /** 작성 마감일 처음 값 — 그달 27일 · 지났으면 그달 말일 · 그것도 지났으면 오늘 + 3일. */
  function dueDefault(cycle, nowMs) {
    var P = period(cycle), today = kstDay(nowMs);
    if (!P || !today) return '';
    var d27 = P.key + '-27', last = P.key + '-' + pad(new Date(Date.UTC(P.y, P.m, 0)).getUTCDate());
    return today <= d27 ? d27 : today <= last ? last : addDays(today, 3);
  }

  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  /** 「10.21 (수)」 */
  function day(usedAt) { var p = dayOf(usedAt); return p ? md(p.s) + ' (' + WD[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()] + ')' : ''; }
  /** 「09:34」 — 시각이 없는 글이면 ''. */
  function time(usedAt) { var m = /^\d{4}-\d{2}-\d{2}[ T](\d{2}:\d{2})/.exec(str(usedAt)); return m ? m[1] : ''; }

  /* ── 셈 ── */
  function amt(v) { return Math.round(Number(v) || 0); }
  /** { n 건수, supply 공급가액(합계의 합), vat 세액(10% 반올림), claim 청구금액 } — 서버 요약(approval-act quick.ts)과 같은 식. */
  function totals(rows) {
    var list = rows || [], supply = list.reduce(function (s, r) { return s + amt(r && r.amount); }, 0), vat = Math.round(supply * 0.1);
    return { n: list.length, supply: supply, vat: vat, claim: supply + vat };
  }
  /** 사용내역이 비었는가. */
  function blank(row) { return norm(row && row.purpose) === ''; }
  /** { name, company, addr } → { who: 「회사명 · 고객명」, addr } — 같은 글이면 한 번만, 「-」 와 빈 칸은 뺀다. */
  function place(p) {
    var c = dash(p && p.company), nm = dash(p && p.name);
    return { who: c && nm && tight(c) !== tight(nm) ? c + ' · ' + nm : c || nm, addr: dash(p && p.addr) };
  }

  /* ── 이름 제안 — 부른 분(명세서 회원명) → 조직도 줄 ──
     적힌 그대로를 먼저 맞춰 보고, 없을 때만 끝(또는 앞)의 「님」 · 직급을 하나씩 뗀다. 그래서 직급과 닮은 이름(「윤사원」)이나 외자 이름이 망가지지 않는다.
     떼고 남은 글이 한 글자면(「김과장」 → 「김」) 견주지 않는다 — 성만으로는 누구인지 모른다. */
  var TITLES = ['대표이사', '부회장', '회장', '부사장', '사장', '대표', '전무이사', '상무이사', '전무', '상무', '이사', '감사', '고문', '자문',
    '사업본부장', '사업부장', '본부장', '연구소장', '부소장', '소장', '공장장', '지사장', '지점장', '센터장', '파트장', '그룹장', '부서장', '실장', '팀장', '부팀장', '반장', '조장', '원장',
    '수석연구원', '책임연구원', '선임연구원', '전임연구원', '주임연구원', '연구위원', '전문위원', '연구원', '위원', '수석', '책임', '선임', '전임',
    '부장', '차장', '과장', '대리', '주임', '계장', '사원', '인턴', '기사', '기장', '매니저', '프로', '담당자', '담당', '팀원', '파트원', '엔지니어', '씨']
    .sort(function (a, b) { return b.length - a.length; });
  function nameKey(v) { return tight(v).toLowerCase(); }
  /** 견줄 이름들 — 적힌 그대로 → 괄호 뺀 것 → 「님」 · 직급을 하나씩 뗀 것(차례대로). */
  function nameForms(v) {
    var s = nameKey(v), out = [], cut = true, i, T;
    var push = function (x) { if (x.length >= 2 && out.indexOf(x) < 0) out.push(x); };
    push(s);
    s = s.replace(/[(\[（［][^)\]）］]*[)\]）］]/g, ''); push(s);
    while (cut) {
      cut = false;
      if (s.length > 2 && s.slice(-1) === '님') { s = s.slice(0, -1); cut = true; }
      for (i = 0; !cut && i < TITLES.length; i++) {
        T = TITLES[i];
        if (s.slice(-T.length) === T) { s = s.slice(0, -T.length); cut = true; }
        else if (s.slice(0, T.length) === T) { s = s.slice(T.length); cut = true; }
      }
      if (cut) push(s);
    }
    return out;
  }
  /**
   * 이름 → 조직도 줄. orgRows = 조직도 줄 [{ id, name, active, … }](내린 사람 active=false 는 뺀다).
   * { sure: 한 분뿐이면 그 줄 · 아니면 null, list: 이름이 같은 줄 모두(동명이인이면 둘 이상 — 사람이 고른다) }.
   */
  function suggest(name, orgRows) {
    var live = (orgRows || []).filter(function (o) { return !!o && o.active !== false && norm(o.name) !== ''; });
    var forms = nameForms(name), list = [];
    for (var i = 0; i < forms.length && !list.length; i++) list = live.filter(function (o) { return nameKey(o.name) === forms[i]; });
    return { sure: list.length === 1 ? list[0] : null, list: list };
  }

  /** 부른 분별 묶음 [{ key, member, dept, rows, n, amount }] — 건수 많은 차례, 같으면 이름 차례. dept = 그분 줄에 가장 많이 적힌 부서명(「-」 는 뺀다). */
  function groups(rows) {
    var by = Object.create(null), out = [];
    (rows || []).forEach(function (r) {
      var nm = dash(r && r.member), k = tight(nm), g = by[k];
      if (!g) { g = by[k] = { key: k, member: nm || '부른 분 없음', dept: '', rows: [], n: 0, amount: 0 }; g._d = Object.create(null); out.push(g); }
      g.rows.push(r); g.n++; g.amount += amt(r && r.amount);
      var d = dash(r && r.dept);
      if (d) { g._d[d] = (g._d[d] || 0) + 1; if (!g.dept || g._d[d] > g._d[g.dept]) g.dept = d; }
    });
    out.forEach(function (g) { delete g._d; });
    return out.sort(function (a, b) { return b.n - a.n || cmpS(a.member, b.member); });
  }

  /* ═══ 엑셀 읽기 — 퀵 회사 명세서(「전체」) · 담당 사원 양식(「Sheet1」) · 우리가 만든 엑셀 ═══
     · 칸은 늘 머리글 이름으로 찾는다(차례가 바뀌거나 모르는 칸이 끼어도 된다). 연락처 칸은 읽지 않는다.
     · 칸을 (줄, 칸) 번호로 바로 읽는다 — 표가 5번째 줄에서 시작하는 시트도 「15번째 줄」 이 엑셀에 보이는 줄 번호와 같게.
     · 못 읽은 줄은 조용히 버리지 않고 bad 에 까닭과 함께 담는다. */
  var MAX_ROWS = 1000;                                       // 한 번에 올리는 줄 상한(서버 QUICK_TOO_MANY) — 여기서 막지는 않는다(화면이 말한다)
  var MAX_MB = 10, HEAD_LINES = 40, MAX_COLS = 120, MAX_WON = 100000000;
  var E_FILE = '엑셀 파일(.xlsx · .xls)만 올릴 수 있어요';
  var E_LOCK = '비밀번호가 걸린 엑셀은 열 수 없어요. 비밀번호를 없앤 파일로 올려 주세요';
  var E_NONE = '퀵 내역 표를 찾지 못했어요. 일자 · 합계 · 출발지 · 도착지 칸이 있는 시트가 있어야 해요';
  var E_ZERO = '표는 찾았는데 읽은 줄이 없어요. 일자와 합계가 적힌 줄이 있는지 확인해 주세요';

  /** DB 칸 ← 머리글 이름(빈칸은 빼고 견준다). 앞에 적은 이름이 먼저다. */
  var COLS = {
    order_no: ['주문번호'], used_at: ['일자'], corp: ['법인명'], dept: ['부서명'], member: ['회원명', '신청자', '이용자'],
    from_name: ['출발지고객명'], from_company: ['출발지회사명'], from_addr: ['출발지(동)', '출발지주소', '출발지'],
    to_name: ['도착지고객명'], to_company: ['도착지회사명'], to_addr: ['도착지(동)', '도착지주소', '도착지'],
    fare: ['고객요금'], actual: ['실비'], amount: ['합계', '금액', '고객요금'],
    pay: ['결제'], vehicle: ['배송수단'], cargo: ['화물옵션'], delivery: ['배송옵션'], memo: ['전달내용'], purpose: ['사용내역', '사용내용', '사유']
  };
  var TEXTS = ['corp', 'dept', 'member', 'from_name', 'from_company', 'from_addr', 'to_name', 'to_company', 'to_addr', 'pay', 'vehicle', 'cargo', 'delivery', 'memo', 'purpose'];
  var MAX_LEN = { order_no: 100, purpose: 300 }, LEN = 500;                                               // DB 가 받는 글자 수(그 밖의 글 칸은 500)
  var SUBS = { '고객명': 'name', '회사명': 'company', '주소(동)': 'addr', '주소': 'addr', '동': 'addr' };
  var CNT = '(:?\\(?\\d+건\\)?)?:?$';                                                                   // 「합계 3건」 · 「합계(3건)」 의 뒤쪽
  var TOTAL = new RegExp('^(총합계|합계|총계|소계|누계|계)' + CNT);                                       // 날짜까지 다 찬 줄은 이 글이 앞 칸에 있을 때만 합계 줄로 본다
  var TOTAL2 = new RegExp('((합계|총계|소계|누계)|^(계|공급가액|세액|부가세|청구금액))' + CNT);           // 날짜가 없는 줄은 「11월 합계」 · 「세액」 도

  function wide(v) { var s = norm(v); return s.normalize ? s.normalize('NFKC') : s; }                    // 전각 숫자 · 괄호 → 보통 글자
  function headName(v) { return wide(v).replace(/ /g, ''); }
  /** 칸에 보이는 글 — 숫자 칸은 엑셀에 보이는 꼴(지수 꼴이면 숫자 그대로), 오류 칸은 ''. */
  function textOf(x) {
    if (!x || x.v == null || x.t === 'e') return '';
    return typeof x.v === 'number' ? (x.w && !/\dE[+-]?\d/i.test(x.w) ? x.w : String(x.v)) : String(x.v);
  }
  function empty(x) { return !x || x.v == null || (x.t !== 'e' && dash(x.v) === ''); }

  /** 휴대폰 번호 꼴 → 「(번호 가림)」. 앞뒤가 숫자로 이어지면(송장 번호 등) 그대로 둔다. */
  var DG = '[0-9０-９]', GAP = '[\\s\\-‐-―−－.．·)）]{0,3}';
  var PHONE = new RegExp('(^|[^0-9０-９])(?:[+＋]?[8８][2２]' + GAP + '[(（]?[0０]?|[(（]?[0０])[1１][016789０１６７８９]' + GAP + DG + '{3,4}' + GAP + DG + '{4}(?!' + DG + ')', 'g');
  function maskPhone(s) { return str(s).replace(PHONE, '$1(번호 가림)'); }

  /** 엑셀 일자 칸 → 'YYYY-MM-DD HH:MM:SS' · 못 읽으면 ''. 날짜 숫자는 초까지 반올림한 뒤 UTC 셈으로만 푼다(컴퓨터 시간대와 상관없다). */
  function whenOf(x, d1904) {
    if (!x || x.t === 'e' || x.t === 'b') return '';
    var m, d = '', rest = '';
    if (typeof x.v === 'number') {
      if (x.v >= 20000101 && x.v <= 21001231) { m = /^(\d{4})(\d\d)(\d\d)$/.exec(String(x.v)); d = m ? realDay(+m[1], +m[2], +m[3]) : ''; return d ? d + ' 00:00:00' : ''; }
      var sec = Math.round((x.v + (d1904 ? 1462 : 0)) * 86400);
      if (!(sec >= 36526 * 86400 && sec < 73051 * 86400)) return '';                                     // 2000-01-01 ~ 2099-12-31
      return new Date(Date.UTC(1899, 11, 30) + sec * 1000).toISOString().slice(0, 19).replace('T', ' ');
    }
    var s = wide(x.v).replace(/\(?[일월화수목금토]요일\)?|\([일월화수목금토]\)/g, ' ').trim();
    if ((m = /^(\d{4}) ?[-./년] ?(\d{1,2}) ?[-./월] ?(\d{1,2})(?!\d)[일.]?/.exec(s)) || (m = /^(\d{4})(\d\d)(\d\d)(?!\d)/.exec(s))) d = realDay(+m[1], +m[2], +m[3]);
    else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d\d)(?!\d)/.exec(s))) d = +m[1] > 12 ? realDay(2000 + +m[1], +m[2], +m[3]) : realDay(m[3].length === 4 ? +m[3] : 2000 + +m[3], +m[1], +m[2]);   // 10/21/26 · 26/10/21
    else if ((m = /^(\d\d)[-.] ?(\d{1,2})[-.] ?(\d{1,2})(?!\d)\.?/.exec(s))) d = realDay(2000 + +m[1], +m[2], +m[3]);
    if (!d) return '';
    rest = s.slice(m[0].length).replace(/^[T ]+/, '');
    if (!rest) return d + ' 00:00:00';
    m = /^(오전|오후|AM|PM)? ?(\d{1,2}):(\d\d)(?::(\d\d)(?:\.\d+)?)? ?(AM|PM)?$/i.exec(rest);
    if (!m) return '';
    var ap = str(m[1] || m[5]).toUpperCase(), h = +m[2];
    if (ap) { if (h < 1 || h > 12) return ''; h = h % 12 + (ap === '오후' || ap === 'PM' ? 12 : 0); }
    return h < 24 && +m[3] < 60 && +(m[4] || 0) < 60 ? d + ' ' + pad(h) + ':' + m[3] + ':' + (m[4] || '00') : '';
  }
  /** 엑셀 돈 칸 → 정수 · 못 읽으면 NaN. 「1,234원」 · 「₩1,234」 · 빼기 「-1,234」 「(1,234)」 「△1,234」. */
  function moneyOf(x) {
    if (!x || x.t === 'e' || x.t === 'b') return NaN;
    if (typeof x.v === 'number') return isFinite(x.v) ? Math.round(x.v) : NaN;
    var s = wide(x.v).replace(/[ ,원₩\\]/g, ''), minus = /^\(.*\)$/.test(s) || /^[-−△▲]/.test(s);
    s = s.replace(/^[(\-−△▲]+|\)$/g, '');
    return /^\d+(\.\d+)?$/.test(s) ? Math.round(Number(s)) * (minus ? -1 : 1) : NaN;
  }
  /** 주문번호 — 글로. 엑셀이 이미 지수 꼴 글로 망가뜨린 것(1.23457E+11)은 버린다(다른 건과 같은 번호가 되면 안 된다). */
  function orderNo(x) {
    if (!x || x.v == null || x.t === 'e' || x.t === 'b') return '';
    var s = typeof x.v === 'number' ? (Math.floor(x.v) === x.v ? String(x.v) : '') : dash(x.v);
    return /^\d(\.\d+)?E\+?\d+$/i.test(s) ? '' : s;
  }
  /** 「2026.10.21~2026.11.20」 → { d0, d1 } · 아니면 null. 뒤에 해가 없으면 앞의 해를 잇는다(12월 → 1월이면 이듬해). */
  function rangeOf(s) {
    var D = '(\\d{1,2}) ?[-./월] ?(\\d{1,2})(?!\\d) ?[일.]?', m = new RegExp('(\\d{4}) ?[-./년] ?' + D + ' ?[~∼〜–—-] ?(?:(\\d{4}) ?[-./년] ?)?' + D).exec(wide(s));
    if (!m) return null;
    var a = realDay(+m[1], +m[2], +m[3]), b = realDay(m[4] ? +m[4] : +m[1] + (+m[5] < +m[2] ? 1 : 0), +m[5], +m[6]);
    return a && b && a <= b ? { d0: a, d1: b } : null;
  }

  /** 머리글 이름 줄 → { DB 칸: 칸 번호 } · 표의 머리 줄이 아니면 null(일자 + 합계 + 출발지… 가 있어야 한다). */
  function headMap(names) {
    var map = {};
    Object.keys(COLS).forEach(function (k) { COLS[k].forEach(function (nm) { var c = names.indexOf(nm); if (map[k] == null && c >= 0) map[k] = c; }); });
    return map.used_at != null && map.amount != null && names.some(function (nm) { return /^출발지/.test(nm); }) ? map : null;
  }
  /** 두 줄 머리글 — 「출발지」 · 「도착지」 가 아랫줄의 고객명 · 회사명 · 주소(동)를 덮은 꼴(우리 결재 문서). 있으면 map 을 고치고 true. */
  function subHead(map, top, low) {
    var side = '', found = false;
    low.forEach(function (nm, c) {
      if (top[c]) { side = top[c] === '출발지' ? 'from_' : top[c] === '도착지' ? 'to_' : ''; if (side && SUBS[nm]) delete map[side + 'addr']; }
      if (side && SUBS[nm]) { map[side + SUBS[nm]] = c; found = true; }
    });
    return found;
  }

  function readSheet(ws, name, U, d1904) {
    var S = { name: name, kind: 'none', rows: [], at: [], sum: 0, d0: '', d1: '', dFrom: 'rows', stated: null, bad: [], cycle: '' };
    if (!ws || !ws['!ref']) return S;
    var R = U.decode_range(ws['!ref']), c0 = R.s.c, c1 = Math.min(R.e.c, c0 + MAX_COLS), h, r, c, map = null, top;
    var cell = function (row, col) { return col == null ? null : ws[U.encode_cell({ r: row, c: col })]; };
    var names = function (row) { var out = []; for (var i = 0; i <= c1; i++) out.push(i < c0 ? '' : headName(textOf(cell(row, i)))); return out; };
    for (h = R.s.r; h <= Math.min(R.e.r, HEAD_LINES - 1); h++) { top = names(h); if ((map = headMap(top))) break; }
    if (!map) return S;
    S.kind = 'list';

    // 머리 줄 위 — 기간 · 건수 · 공급가액
    var span0 = null, said = {};
    for (r = R.s.r; r < h; r++) {
      for (c = c0; c <= c1; c++) {
        var tx = textOf(cell(r, c)), k = headName(tx).replace(/:$/, '');
        if (!span0) span0 = rangeOf(tx);
        if ((k === '건수' || k === '공급가액') && said[k] == null) {
          for (var q = c + 1; q <= Math.min(c1, c + 4); q++) if (!empty(cell(r, q))) { said[k] = moneyOf(cell(r, q)); break; }
        }
      }
    }
    if (said['건수'] >= 0 && said['공급가액'] >= 0) S.stated = { n: said['건수'], supply: said['공급가액'] };

    // 내역 줄
    var isData = {}, count = {}, seen = {}, all = 0;                                                      // seen = 주문번호 → 엑셀 줄 · all = 넣지 못한 줄까지 더한 합
    Object.keys(map).forEach(function (key) { if (key !== 'order_no') isData[map[key]] = 1; });
    for (r = h + (h < R.e.r && subHead(map, top, names(h + 1)) ? 2 : 1); r <= R.e.r; r++) {
      var xd = cell(r, map.used_at), xa = cell(r, map.amount), noD = empty(xd), noA = empty(xa);
      if ((noD && noA) || headName(textOf(xd)) === '일자') continue;                                        // 빈 줄 · 꼬리 글 · 되풀이된 머리 줄
      var when = whenOf(xd, d1904), won = moneyOf(xa), fine = won >= 0 && won <= MAX_WON, filled = 0, total = false;
      for (c = c0; c <= c1; c++) {
        if (empty(cell(r, c))) continue;
        filled++;
        if (c === map.amount || c === map.memo || c === map.purpose) continue;                             // 손으로 적는 글은 「합계」 로 끝나도 합계 줄이 아니다
        var w = headName(textOf(cell(r, c)));
        if (when && fine ? !isData[c] && TOTAL.test(w) : TOTAL2.test(w)) total = true;
      }
      if (total || (filled === 1 && (won === S.sum || won === all) && S.rows.length)) continue;            // 합계 줄(글 없이 숫자만 적힌 합도)
      if (when && won === won) all += won;
      if (when && fine) {
        var one = rowOf(cell, r, map, when, won), no = '#' + one.order_no, why = tooMuch(one) || (one.order_no && seen[no] ? '은 주문번호가 ' + seen[no] + '번째 줄과 같아요' : '');
        if (why) { S.bad.push({ row: r + 1, say: (r + 1) + '번째 줄' + why }); continue; }
        seen[no] = r + 1; S.rows.push(one); S.at.push(r + 1); S.sum += won; continue;
      }
      if (!when && !fine && (noD || noA) && filled < 3) continue;                                          // 표 아래 한두 칸짜리 글
      S.bad.push({ row: r + 1, say: (r + 1) + '번째 줄' + (
        !when ? (!fine ? '의 일자와 합계를 읽지 못했어요' : noD ? '의 일자가 비어 있어요' : '의 일자를 읽지 못했어요')
          : noA ? '의 합계가 비어 있어요' : won < 0 ? '은 합계가 음수(취소)라 넣지 않았어요' : won > MAX_WON ? '의 합계가 1억 원을 넘어요' : '의 합계 숫자를 읽지 못했어요') });
    }

    var days = S.rows.map(function (x) { return x.used_at.slice(0, 10); }).sort();
    S.d0 = span0 ? span0.d0 : days[0] || ''; S.d1 = span0 ? span0.d1 : days[days.length - 1] || '';
    S.dFrom = span0 ? 'head' : 'rows';
    days.forEach(function (d) { var y = cycleOf(d); count[y] = (count[y] || 0) + 1; if (!S.cycle || count[y] >= count[S.cycle]) S.cycle = y; });
    if (span0) S.cycle = cycleOf(span0.d1);
    return S;
  }
  /** 엑셀 한 줄 → DB quick_items 칸 이름의 줄. 글 칸의 휴대폰 번호는 가린다. */
  function rowOf(cell, r, map, when, won) {
    var o = { order_no: orderNo(cell(r, map.order_no)), used_at: when, fare: moneyOf(cell(r, map.fare)) || 0, actual: moneyOf(cell(r, map.actual)) || 0, amount: won };
    TEXTS.forEach(function (k) { o[k] = maskPhone(norm(textOf(cell(r, map[k])))); });
    o.purpose = dash(o.purpose);
    return o;
  }

  /** DB 가 받지 않을 줄(글이 너무 길거나 요금이 1억 넘음) → 까닭 · 괜찮으면 ''. 서버는 한 줄이라도 이러면 파일 전체를 막는다(QUICK_BAD_ROWS). */
  function tooMuch(o) {
    if (Math.abs(o.fare) > MAX_WON || Math.abs(o.actual) > MAX_WON) return '은 고객요금이나 실비가 1억 원을 넘어요';
    var k = ['order_no'].concat(TEXTS).filter(function (c) { return Array.from(o[c]).length > (MAX_LEN[c] || LEN); })[0];
    return k ? '은 글이 너무 길어요(' + COLS[k][0].replace(/^(출발지|도착지)(?=[^(])/, '$1 ') + ' · ' + (MAX_LEN[k] || LEN) + '자까지)' : '';
  }

  function latin(b, max) { var s = ''; for (var i = 0; i < Math.min(b.length, max); i++) s += String.fromCharCode(b[i]); return s; }
  /** 파일 내용으로 알아본다(이름은 안 믿는다) — 'bin' 엑셀(.xlsx zip · .xls OLE) · 'web' 엑셀 이름으로 내보낸 웹 표 · '' 그 밖. */
  function fileKind(b) {
    var h = latin(b, 512);
    return /^(PK\x03\x04|\xD0\xCF\x11\xE0)/.test(h) ? 'bin' : /^\s*<(!doctype|html|table|\?xml|meta|head|body)/i.test(h.replace(/^\xEF\xBB\xBF/, '')) ? 'web' : '';
  }
  /**
   * 엑셀 바이트(Uint8Array · ArrayBuffer) → { sheets: [Sheet], pick: 줄이 가장 많은 시트 번호 | -1, error: '' | 글 }. 던지지 않는다. XLSX = SheetJS.
   * Sheet = { name, kind 'list'|'none', rows, at: 줄마다 엑셀 줄 번호, sum, d0, d1, dFrom 'head'|'rows', stated { n, supply }|null, bad [{ row, say }], cycle, hidden? }
   * 숨긴 시트는 다른 시트에 표가 하나도 없을 때만 고른다.
   */
  function readBook(bytes, XLSX) {
    var fail = function (e) { return { sheets: [], pick: -1, error: e }; };
    var b = bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes, sheets, pick = -1;
    if (!b || !b.length) return fail(E_FILE);
    if (b.length > MAX_MB * 1048576) return fail('파일이 너무 커요(' + (b.length / 1048576).toFixed(1) + 'MB). ' + MAX_MB + 'MB까지 올릴 수 있어요');
    var kind = fileKind(b), opt = { type: 'array', cellFormula: false, cellHTML: false, cellStyles: false, cellDates: false, sheetRows: 5000 }, cs;
    if (!kind) return fail(E_FILE);
    try {
      if (kind === 'web') {                                                                              // 글자 그대로(raw) 읽는다 — 앞자리 0 주문번호를 지키려고
        cs = /charset\s*=\s*["']?\s*([\w-]+)/i.exec(latin(b, 4096));
        opt.type = 'string'; opt.raw = true;
        b = new TextDecoder(cs && /euc-?kr|ks_c_5601|949/i.test(cs[1]) ? 'euc-kr' : 'utf-8').decode(b);
      }
      var wb = XLSX.read(b, opt), W = wb.Workbook || {};
      sheets = wb.SheetNames.map(function (nm, i) {
        var s = readSheet(wb.Sheets[nm], nm, XLSX.utils, !!(W.WBProps && W.WBProps.date1904));
        if (W.Sheets && W.Sheets[i] && W.Sheets[i].Hidden) s.hidden = true;
        return s;
      });
    } catch (e) { return fail(/password/i.test(str(e && e.message)) ? E_LOCK : E_FILE); }
    [false, true].forEach(function (hid) {
      if (pick < 0) sheets.forEach(function (s, i) { if (!!s.hidden === hid && s.rows.length && (pick < 0 || s.rows.length > sheets[pick].rows.length)) pick = i; });
    });
    return { sheets: sheets, pick: pick, error: pick >= 0 ? '' : sheets.some(function (s) { return s.kind === 'list'; }) ? E_ZERO : E_NONE };
  }

  /* ── 같은 줄 맞추기 — 고른 시트의 빈 사용내역을 다른 시트에 적힌 것으로 ── */
  /** 주문번호 없이 같은 줄을 알아보는 열쇠 — 때(초까지) · 금액 · 출발지 · 도착지 · 부른 분(DB nkey 와 같은 재료). */
  function lineKey(r) { return [norm(r.used_at).replace('T', ' '), amt(r.amount), norm(r.from_addr), norm(r.to_addr), norm(r.member)].join('|'); }
  /** 시트 안에서 같은 열쇠가 몇 번째인지까지 붙인다(똑같은 줄이 둘이면 첫째는 첫째끼리). */
  function keyed(rows) {
    var seen = Object.create(null);
    return (rows || []).map(function (r) { var k = lineKey(r); seen[k] = (seen[k] || 0) + 1; return { r: r, no: norm(r.order_no), k: k + '#' + seen[k] }; });
  }
  /**
   * 고른 시트(sheets[pick])의 줄에서 사용내역이 빈 것을, 다른 시트의 같은 줄에 적힌 사용내역으로 채운 새 줄 목록.
   * 같은 줄 = 주문번호가 같음 · 어느 한쪽에 주문번호가 없으면 위 열쇠가 같음(둘 다 있는데 다르면 다른 줄). { rows, filled 채운 수 }. 원본은 그대로.
   */
  function mergePurposes(sheets, pick) {
    var home = sheets && sheets[pick];
    if (!home) return { rows: [], filled: 0 };
    var byNo = Object.create(null), byKey = Object.create(null), filled = 0;
    sheets.forEach(function (s, i) {
      if (i === pick || !s) return;
      keyed(s.rows).forEach(function (x) {
        if (blank(x.r)) return;
        if (x.no && byNo[x.no] == null) byNo[x.no] = x.r.purpose;
        (byKey[x.k] = byKey[x.k] || []).push(x);
      });
    });
    var rows = keyed(home.rows).map(function (x) {
      var r = Object.assign({}, x.r);
      if (!blank(r)) return r;
      var got = x.no && byNo[x.no] != null ? byNo[x.no] : null;
      if (got == null) {
        var hit = (byKey[x.k] || []).filter(function (y) { return !(x.no && y.no); })[0];
        if (hit) got = hit.r.purpose;
      }
      if (got != null) { r.purpose = got; filled++; }
      return r;
    });
    return { rows: rows, filled: filled };
  }

  return {
    period: period, cycleOf: cycleOf, current: current, prev: prev, next: next, label: label, short: short, span: span, long: long, dueDefault: dueDefault,
    norm: norm, totals: totals, blank: blank, day: day, time: time, place: place,
    suggest: suggest, groups: groups, readBook: readBook, mergePurposes: mergePurposes, maskPhone: maskPhone, MAX_ROWS: MAX_ROWS
  };
});
