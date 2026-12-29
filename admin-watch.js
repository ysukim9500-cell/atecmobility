/* ═══════════════════════════════════════════════════════════════════════════
   admin-watch.js — 관리자 「챙길 것」 칸의 줄 글 (2026-12-02)
   ---------------------------------------------------------------------------
   · view(panel, signups, o) — 서버 approval-act admin_watch 답(숫자 · 기간 키 · 날짜만) + 가입 신청 수 → 칸에 그릴 줄.
       답의 scope 가 team · division · self 면 basis(칸 제목 옆 작은 글 「우리 팀 기준」 …) — 전체 · 옛 답이면 basis 없음(2026-12-03 scope1203).
       차례 = 가입 승인 → 서버 줄 차례(운행일지 · 개인경비 · 법인카드 · 결재 대기 · 아침 알림 · 상한에 걸린 결재 알림 · 안전교육 · 유류단가).
       답이 없거나(null) · ok 가 참이 아니거나 · 판(v)이 1 이 아니면 서버 줄은 없는 것으로. 모르는 줄(k)은 건너뛴다(앞으로 늘어날 때).
   · 작은 도구 short · md · dd · ddc — 포털(work.html)의 기간 이름 · 날짜 · D-day 글자와 같은 글자.
   · 의존 없음. 브라우저 window.AdminWatch · Node module.exports. ES5 꼴(빌드 없음). DOM 을 만지지 않는다.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AdminWatch = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SYS = { driving: '운행일지', expense: '개인경비', card: '법인카드', quick: '퀵 사용내역' };   // 퀵(2026-12-29)은 멈춘 문서 · 못 간 알림에만(마감 줄 period 는 서버가 만들지 않는다)
  var CLOSE = { driving: 'a_status', expense: 'xa_close', card: 'ca_close', quick: 'ka_items' };
  var FINAL = { driving: 'a_final', expense: 'xa_final', card: 'ca_final', quick: 'ka_final' };
  // 서버 답 scope(관리자 보는 범위 · 2026-12-03 scope1203) → 칸 제목 옆 작은 글. all 은 글 없음
  var BASIS = { team: '우리 팀 기준', division: '우리 사업부 기준', self: '내 자료 기준' };
  var KEY_RE = /^(\d{4})-(\d{2})(b?)$/;
  var YMD_RE = /^\d{4}-(\d{2})-(\d{2})$/;

  /** 기간 키 → '12월분' · '12월분 2차'(cycle-rules.js short 와 같은 글자). 못 읽으면 그대로. */
  function short(key) {
    var m = KEY_RE.exec(String(key == null ? '' : key));
    return m ? (+m[2]) + '월분' + (m[3] ? ' 2차' : '') : String(key == null ? '' : key);
  }
  /** 'YYYY-MM-DD' → 'MM.DD'(포털 mdOf 와 같은 글자). 못 읽으면 ''. */
  function md(ymd) {
    var m = YMD_RE.exec(String(ymd == null ? '' : ymd));
    return m ? m[1] + '.' + m[2] : '';
  }
  /** D-day 짧은 글자 — 3 → 'D-3' · 0 → '오늘 마감' · -1 → '1일 지남'(포털 ddWord 짧은 꼴). */
  function dd(n) { return n === 0 ? '오늘 마감' : n < 0 ? (-n) + '일 지남' : 'D-' + n; }
  /** D-day 색 — 지남 warn · 3일 이하 bad · 그 밖 ''(포털 ddCls). */
  function ddc(n) { return n < 0 ? 'warn' : n <= 3 ? 'bad' : ''; }
  /** ISO 시각 → 한국 시각 'HH:MM'. 못 읽으면 ''. */
  function kstHm(iso) {
    var ms = typeof iso === 'string' ? Date.parse(iso) : NaN;
    if (!isFinite(ms)) return '';
    var k = new Date(ms + 9 * 3600e3), h = k.getUTCHours(), mi = k.getUTCMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (mi < 10 ? '0' : '') + mi;
  }
  function num(x) { return typeof x === 'number' && isFinite(x) ? x : 0; }
  function row(id, sys, t, s, due, note, b) { return { id: id, sys: sys, t: t, s: s, due: due, note: note, b: b }; }

  /** 서버 줄 하나 → 칸 줄(모르는 줄 · 셀 것 없는 줄은 null). drv = 관리 화면 주소(work.html 이 넘기는 'driving.html'). */
  function lineRow(x, drv) {
    if (!x || typeof x !== 'object') return null;
    if (x.k === 'period') {
      if (!SYS[x.kind]) return null;
      var a = num(x.none), r = num(x.rejected), parts = [];
      if (a > 0) parts.push('상신 전 ' + a + '명');
      if (r > 0) parts.push('반려 ' + r + '명');
      if (!parts.length) return null;
      // 운행일지 현황은 2026-12-04 현황 A안에서 챙길 사람 카드를 걷었다(알림은 사람 칸 아래 줄). 개인경비 · 법인카드 현황은 챙길 사람 카드 그대로
      var drvK = x.kind === 'driving';
      return row('period-' + x.kind, SYS[x.kind], short(x.key) + ' ' + parts.join(' · '),
        drvK ? '현황에서 사람을 누르면 바로 알림을 보낼 수 있어요.' : '현황 화면의 챙길 사람에서 바로 알림을 보낼 수 있어요.',
        [a > 0 ? ddc(num(x.dday)) : '', dd(num(x.dday))], md(x.hi) + ' 마감',
        { text: drvK ? '현황 보기' : '챙길 사람 보기', href: drv + '#/' + CLOSE[x.kind] + '/' + x.key });
    }
    if (x.k === 'waiting') {
      if (!(num(x.n) > 0)) return null;
      var d = num(x.days), qt = x.kind === 'quote', k = FINAL[x.kind] ? x.kind : 'driving';
      // 여러 건이면(2026-12-23) 종류 · 기간이 섞여 있어도 단추가 여는 곳은 가장 오래된 문서가 있는 화면 하나다 — 어느 문서인지 글과 단추가 말한다
      //   (「멈춘 문서 6건」의 「결재 중 문서 보기」를 눌러 한 건만 보였다)
      var many = num(x.n) > 1;
      return row('waiting', '결재', '결재가 2일 넘게 멈춘 문서 ' + num(x.n) + '건',
        (many ? '가장 오래된 문서는 ' + (qt ? '견적' : SYS[k] + ' ' + short(x.cycle)) + '이고 ' : '가장 오래된 문서가 ') +
          d + '일째예요. 결재자에게는 평일 아침마다 안내가 가요.',
        ['warn', d + '일째'], '',
        // 견적(2026-12-07)은 기간이 없다 — 가장 오래된 문서가 견적이면 견적 목록(#/q_list)
        { text: many ? '오래된 문서 보기' : '결재 중 문서 보기', href: qt ? drv + '#/q_list' : drv + '#/' + FINAL[k] + '/' + x.cycle });
    }
    // 한 시간 상한에 걸려 보내지 못한 결재 알림(2026-12-23) — 지난 24시간 수. 주소는 가장 많이 빠진 종류의 결재 중 문서(기간을 모르면 기간 없이).
    //   여러 건이면 종류 · 기간이 섞여 있어도 단추가 여는 곳은 그 화면 하나라, 어디부터인지 글이 말한다
    if (x.k === 'capped') {
      if (!(num(x.n) > 0)) return null;
      var cq = x.kind === 'quote', ck = FINAL[x.kind] ? x.kind : 'driving';
      return row('capped', '알림', '지난 하루 결재 알림 ' + num(x.n) + '건이 가지 않았어요',
        '한 시간에 보낼 수 있는 수를 넘어서 빠졌고 다시 가지 않아요. ' +
          (num(x.n) > 1 ? (cq ? '견적' : SYS[ck] + (x.cycle ? ' ' + short(x.cycle) : '')) + '부터' : '결재 중 문서를') + ' 보고 결재자에게 알려 주세요.',
        ['bad', '확인 필요'], '',
        { text: '결재 중 문서 보기', href: cq ? drv + '#/q_list' : drv + '#/' + FINAL[ck] + (x.cycle ? '/' + x.cycle : '') });
    }
    if (x.k === 'morning') {
      var t = x.state === 'missing' ? '오늘 아침 자동 알림이 돌지 않았어요'
        : x.state === 'error' ? '오늘 아침 자동 알림이 끝까지 돌지 않았어요'
        : x.state === 'failed' ? '오늘 아침 자동 알림 ' + num(x.failed) + '건이 가지 않았어요' : '';
      if (!t) return null;
      return row('morning', '알림', t,
        x.state === 'failed' ? '팀즈, 메일, 앱 어디로도 가지 않은 알림이에요. 마감 안내는 관리 현황에서 다시 보낼 수 있어요.'
          : '09:00에 돌았어야 해요. 마감 안내는 관리 현황에서 직접 보낼 수 있어요.',
        ['bad', '확인 필요'], '', { text: '관리 현황 열기', href: drv + '#/a_status' });
    }
    if (x.k === 'edu') {
      var km = KEY_RE.exec(String(x.key || '')), e = num(x.days), S = md(x.start);
      if (!km) return null;
      // 회차가 시작된 뒤(days 음수)에도 영상이 없으면 칸에는 남는다(알림은 3일째까지 — 조정자 결정) — 서버 알림 글과 같은 「시작 N일째」
      var lead = e > 0 ? S + '에 회차가 시작돼요.' : e === 0 ? '오늘 회차가 시작됐어요.' : S + '에 회차가 시작됐어요.';
      return row('edu', '안전교육', (+km[2]) + '월 회차 안전교육 영상이 아직 없어요',
        lead + ' 교육 관리에서 대상 회차를 ' + x.key + '로 적어 올려 주세요.',
        ['bad', e > 0 ? 'D-' + e : e === 0 ? '오늘 시작' : '시작 ' + (1 - e) + '일째'], S + ' 시작',
        { text: '영상 올리기', href: drv + '#/eduadm' });
    }
    if (x.k === 'fuel') {
      var miss = Array.isArray(x.missing) ? x.missing.join('·') : '', f = num(x.days);
      if (!miss) return null;
      return row('fuel', '유류단가', num(x.y) + '년 ' + num(x.q) + '분기 유류단가가 아직 없어요',
        (x.current ? '지금 분기라 기본 단가로 계산되고 있어요.' : md(x.start) + '부터 쓰는 단가예요.') +
          ' 앱의 유류단가 단추에서 ' + miss + ' 단가를 넣어 주세요.',
        x.current ? ['bad', '지금 분기'] : [f <= 3 ? 'bad' : 'warn', 'D-' + f], md(x.start) + ' 시작',
        null);   // 웹에는 넣는 화면이 없다(앱에서 넣는다) — 단추 칸은 빈 채 자리만
    }
    return null;
  }

  /** 칸 전체 — { n: 줄 수, at: 'HH:MM'(한국 시각, 답 없으면 ''), partial: 못 받은 부분이 있음, rows }. */
  function view(panel, signups, o) {
    var drv = (o && typeof o.drv === 'string' && o.drv) || 'driving.html';
    var rows = [], sg = num(signups), good = !!panel && panel.ok === true && panel.v === 1;
    if (sg > 0) rows.push(row('signup', '계정', '가입 승인을 기다리는 신청 ' + sg + '건', '사람·설정의 가입 신청에서 승인하거나 거절해 주세요.',
      ['', '승인 대기'], '', { text: '가입 승인하기', href: drv + '#/signup' }));
    var lines = good && Array.isArray(panel.lines) ? panel.lines : [];
    for (var i = 0; i < lines.length; i++) { var r = lineRow(lines[i], drv); if (r) rows.push(r); }
    var ok = good && Array.isArray(panel.lines);
    var out = { n: rows.length, at: ok ? kstHm(panel.at) : '', partial: ok && panel.partial === true, rows: rows };
    // 센 범위(2026-12-03 scope1203 — 서버 답 scope) — 좁은 범위 관리자면 칸 제목 옆 작은 글. 전체 · 옛 답(scope 없음) · 모르는 값이면 basis 칸 없음
    var b = ok && Object.prototype.hasOwnProperty.call(BASIS, panel.scope) ? BASIS[panel.scope] : '';
    if (b) out.basis = b;
    return out;
  }

  return { view: view, short: short, md: md, dd: dd, ddc: ddc };
});
