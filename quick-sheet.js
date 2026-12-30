/* ═══════════════════════════════════════════════════════════════════════════
   quick-sheet.js — 퀵 사용내역 엑셀 (2026-12-29, docs/quick/WEB.md 「라」)
   ---------------------------------------------------------------------------
   docBytes(d, X)   결재 문서 하나 — 담당 사원이 쓰던 양식의 칸 차례 · 칸 폭 · 줄 높이(54) + 제목 + 결재란. 가로 A4, 폭 한 쪽에 맞춤. d = SheetPdf.buildQuick 과 같은 모델.
   monthBytes(o, X) 한 달 전체 — 「전체」(퀵 회사 거래명세서와 같은 자리 + 담당자 · 사용내역 · 결재) + 사업부마다 한 시트.
     o = { cycle, d0, d1, corp, rows: [quick_items 칸 이름의 줄 + { owner 담당자 이름, div 사업부(담당자가 없는 줄도 주면 그 사업부 시트로), team 팀, st 결재 상태 글 }] }
   둘 다 { bytes, meta } 를 돌려준다(card-sheet.js 와 같게). X = window.Xlsx(zip · esc · colName).
   ★ 글은 모두 inlineStr — 「=」 으로 시작해도 수식이 되지 않는다. 주문번호도 글(긴 번호가 지수 꼴로 바뀌지 않게).
   ★ 수식 칸에는 셈한 값(<v>)도 넣는다 — 수식을 셈하지 않는 보기 프로그램(휴대폰)에서도 숫자가 보인다.
   ★ 두 엑셀 모두 QuickRules.readBook 이 그대로 다시 읽는다(시험이 지킨다).
   브라우저(window.QuickSheet) · Node(require) 양쪽.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QuickSheet = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  var NS = 'http://schemas.openxmlformats.org/', MAIN = NS + 'spreadsheetml/2006/main', ODR = NS + 'officeDocument/2006/relationships', PKG = NS + 'package/2006/', CT = 'application/vnd.openxmlformats-';

  /* ── 글 · 날짜 · 줄 수 ── */
  var NL = new RegExp('\r\n?|[' + String.fromCharCode(0x2028, 0x2029) + ']', 'g');
  var SP = new RegExp('[\t' + String.fromCharCode(0xA0, 0x3000) + ']', 'g');
  var GONE = new RegExp('[' + String.fromCharCode(0x200B) + '-' + String.fromCharCode(0x200F) + String.fromCharCode(0xFEFF, 0xFFFC, 0xFFFD) + ']', 'g');
  /** 엑셀 글자 정리(card-sheet.js xlText 와 같은 규칙). */
  function text(v) {
    var s = String(v == null ? '' : v);
    if (s.normalize) s = s.normalize('NFC');
    return s.replace(NL, '\n').replace(SP, ' ').replace(GONE, '');
  }
  function n0(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function won(v) { return Math.round(Number(v) || 0); }
  function sums(rows) { var s = rows.reduce(function (a, r) { return a + won(r.amount); }, 0), v = Math.round(s * 0.1); return { n: rows.length, supply: s, vat: v, claim: s + v }; }
  /** 'YYYY-MM-DD HH:MM:SS'(T 로 이은 꼴도) → { v: 엑셀 날짜 숫자, clock: 시각이 있는가 } · 못 읽으면 null. UTC 셈이라 컴퓨터 시간대와 상관없다. */
  function when(s) {
    var m = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?/.exec(String(s == null ? '' : s));
    if (!m) return null;
    var day = Date.UTC(+m[1], +m[2] - 1, +m[3]), sec = +(m[4] || 0) * 3600 + +(m[5] || 0) * 60 + +(m[6] || 0);
    if (new Date(day).getUTCDate() !== +m[3] || sec >= 86400) return null;
    return { v: Math.round((day - Date.UTC(1899, 11, 30)) / 864e5) + sec / 86400, clock: sec > 0 };
  }
  /** 글의 폭 어림(12pt 일 때 엑셀 폭 단위) — 한글 2.05 · 영어 대문자 1.7 · 그 밖 1.1 */
  function wide(t) { return Array.from(t).reduce(function (a, ch) { return a + (ch.charCodeAt(0) >= 0x1100 ? 2.05 : /[A-Z@%&]/.test(ch) ? 1.7 : 1.1); }, 0); }
  /** 폭이 width 인 칸에서 몇 줄이 될지 — Excel 이 재는 것보다 적지 않게 넉넉히(무작위 글로 견주어 봤다). 낱말째 넘기고,
      한 줄보다 긴 낱말은 새 줄에서 시작해 한글은 글자마다 · 영어와 숫자는 붙은 토막째(그것도 길면 글자마다) 넘긴다. */
  function lines(s, width, pt) {
    var per = Math.max(2.05, (width - 0.8) * 12 / pt);
    return text(s).split('\n').reduce(function (n, part) {
      var cur = 0;
      var next = function () { if (cur) { n++; cur = 0; } };
      var put = function (t, gap) { var u = wide(t); if (cur + gap + u > per) next(); cur += (cur ? gap : 0) + u; };
      part.split(' ').forEach(function (word) {
        if (wide(word) <= per) { put(word, 0.7); return; }
        next();
        word.match(/[^\u1100-\uffff-]+-?|[\s\S]/g).forEach(function (bit) {
          if (wide(bit) <= per) { put(bit, 0); return; }
          next();
          Array.from(bit).forEach(function (ch) { put(ch, 0); });
        });
      });
      return n + 1;
    }, 0);
  }

  /* ── 꾸밈 — 같은 꾸밈은 한 번만 넣고 번호를 준다 ──
     { z 글자 크기, b 굵게, u 밑줄 두 줄, c 글자색, bg 칠, bd 선(왼 · 오른 · 위 · 아래 차례 — t 가는 선 · m 굵은 선), x 빗금 「/」, nf 숫자 꼴, h 가로 자리, w 줄 바꿈, s 칸에 맞게 글자 줄이기 } */
  function looks(X) {
    var fonts = [], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], borders = [], nums = [], xfs = [];
    var at = function (list, x) { var i = list.indexOf(x); return i < 0 ? list.push(x) - 1 : i; };
    var get = function (o) {
      var font = at(fonts, '<font>' + (o.b ? '<b/>' : '') + (o.u ? '<u val="double"/>' : '') + '<sz val="' + (o.z || 11) + '"/>' + (o.c ? '<color rgb="FF' + o.c + '"/>' : '') + '<name val="맑은 고딕"/></font>');
      var fill = o.bg ? at(fills, '<fill><patternFill patternType="solid"><fgColor rgb="FF' + o.bg + '"/><bgColor indexed="64"/></patternFill></fill>') : 0;
      var border = at(borders, '<border' + (o.x ? ' diagonalUp="1"' : '') + '>' + ['left', 'right', 'top', 'bottom'].map(function (tag, i) {
        var v = { t: 'thin', m: 'medium' }[String(o.bd || '').charAt(i)];
        return v ? '<' + tag + ' style="' + v + '"><color indexed="64"/></' + tag + '>' : '<' + tag + '/>';
      }).join('') + (o.x ? '<diagonal style="thin"><color indexed="64"/></diagonal>' : '<diagonal/>') + '</border>');
      return at(xfs, '<xf numFmtId="' + (o.nf ? 164 + at(nums, o.nf) : 0) + '" fontId="' + font + '" fillId="' + fill + '" borderId="' + border + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">' +
        '<alignment' + (o.h ? ' horizontal="' + o.h + '"' : '') + ' vertical="center"' + (o.w ? ' wrapText="1"' : '') + (o.s ? ' shrinkToFit="1"' : '') + '/></xf>');
    };
    get({});                                                                    // 0번 = 기본(맑은 고딕 11 — 칸 폭의 잣대)
    var list = function (tag, items) { return '<' + tag + ' count="' + items.length + '">' + items.join('') + '</' + tag + '>'; };
    return { get: get, xml: function () {
      return XML + '<styleSheet xmlns="' + MAIN + '">' + (nums.length ? list('numFmts', nums.map(function (f, i) { return '<numFmt numFmtId="' + (164 + i) + '" formatCode="' + X.esc(f) + '"/>'; })) : '') +
        list('fonts', fonts) + list('fills', fills) + list('borders', borders) + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        list('cellXfs', xfs) + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    } };
  }

  /* ── 시트 하나 ── */
  function sheet(X) {
    var rows = '', S = { merges: [] };
    /** 칸 하나 — o.f 수식(o.v = 셈한 값) · o.n 숫자 · 그 밖은 글. 빈 값은 꾸밈만. */
    S.cell = function (col, row, s, v, o) {
      var at = '<c r="' + X.colName(col) + row + '" s="' + s + '"'; o = o || {};
      if (v == null || v === '') return at + '/>';
      if (o.f) return at + '><f>' + X.esc(v) + '</f><v>' + o.v + '</v></c>';
      if (o.n) return at + '><v>' + v + '</v></c>';
      return at + ' t="inlineStr"><is><t xml:space="preserve">' + X.esc(text(v)) + '</t></is></c>';
    };
    S.fill = function (row, s, from, to) { var h = ''; for (var c = from; c <= to; c++) h += S.cell(c, row, s); return h; };
    S.line = function (r, ht, cells) { rows += '<row r="' + r + '" ht="' + ht + '" customHeight="1">' + cells + '</row>'; };
    S.merge = function (c1, r1, c2, r2) { S.merges.push(X.colName(c1) + r1 + ':' + X.colName(c2) + r2); };
    /** p = { cols 칸 폭들, ref, first 처음 보일 시트, head 고정할 줄 수, filter, foot 쪽 아래 왼쪽 글, mid 쪽 아래 가운데 글, brks 쪽 나눔, textNo 글로 적은 숫자 칸 범위 } */
    S.xml = function (p) {
      // 바닥글에서 글자 & 는 && 로 쓴다. 통틀어 255자를 넘으면 Excel 이 파일을 열지 못하므로 한 토막을 100자까지만 담는다
      var hf = function (t) { return Array.from(text(t).replace(/\n/g, ' ')).reduce(function (s, ch) { var c = ch === '&' ? '&&' : ch; return s.length + c.length > 100 ? s : s + c; }, ''); };
      return XML + '<worksheet xmlns="' + MAIN + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="' + p.ref + '"/>' +
        '<sheetViews><sheetView showGridLines="0"' + (p.first ? ' tabSelected="1"' : '') + ' zoomScale="90" zoomScaleNormal="90" workbookViewId="0">' +
        (p.head ? '<pane ySplit="' + p.head + '" topLeftCell="A' + (p.head + 1) + '" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/>' : '') + '</sheetView></sheetViews>' +
        '<sheetFormatPr defaultRowHeight="16.5"/><cols>' + p.cols.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>' +
        '<sheetData>' + rows + '</sheetData>' + (p.filter ? '<autoFilter ref="' + p.filter + '"/>' : '') +
        (S.merges.length ? '<mergeCells count="' + S.merges.length + '">' + S.merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' : '') +
        '<printOptions horizontalCentered="1"/><pageMargins left="0.0787" right="0.0787" top="0.3937" bottom="0.5" header="0.2" footer="0.2"/>' +
        '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
        '<headerFooter scaleWithDoc="0"><oddFooter>' + X.esc('&L&7 ' + hf(p.foot) + (p.mid ? '&C&7 ' + hf(p.mid) : '') + '&R&7 &P / &N ') + '</oddFooter></headerFooter>' +
        (p.brks && p.brks.length ? '<rowBreaks count="' + p.brks.length + '" manualBreakCount="' + p.brks.length + '">' + p.brks.map(function (b) { return '<brk id="' + b + '" max="16383" man="1"/>'; }).join('') + '</rowBreaks>' : '') +
        (p.textNo ? '<ignoredErrors><ignoredError sqref="' + p.textNo + '" numberStoredAsText="1"/></ignoredErrors>' : '') + '</worksheet>';
    };
    return S;
  }
  /** 시트들을 한 파일로 — list = [{ name, xml, defs: [[이름, 범위]] }] */
  function pack(X, L, list) {
    var rel = function (i, kind, to) { return '<Relationship Id="rId' + i + '" Type="' + ODR + '/' + kind + '" Target="' + to + '"/>'; };
    var over = function (part, type) { return '<Override PartName="' + part + '" ContentType="' + CT + type + '+xml"/>'; };
    var defs = [];
    list.forEach(function (s, i) {
      (s.defs || []).forEach(function (d) {
        defs.push('<definedName name="_xlnm.' + d[0] + '" localSheetId="' + i + '"' + (d[0] === '_FilterDatabase' ? ' hidden="1"' : '') + '>' + X.esc("'" + s.name.replace(/'/g, "''") + "'!" + d[1]) + '</definedName>');
      });
    });
    return X.zip([
      { name: '[Content_Types].xml', data: XML + '<Types xmlns="' + PKG + 'content-types"><Default Extension="rels" ContentType="' + CT + 'package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        over('/xl/workbook.xml', 'officedocument.spreadsheetml.sheet.main') + over('/xl/styles.xml', 'officedocument.spreadsheetml.styles') +
        list.map(function (s, i) { return over('/xl/worksheets/sheet' + (i + 1) + '.xml', 'officedocument.spreadsheetml.worksheet'); }).join('') + '</Types>' },
      { name: '_rels/.rels', data: XML + '<Relationships xmlns="' + PKG + 'relationships">' + rel(1, 'officeDocument', 'xl/workbook.xml') + '</Relationships>' },
      { name: 'xl/workbook.xml', data: XML + '<workbook xmlns="' + MAIN + '" xmlns:r="' + ODR + '"><sheets>' +
        list.map(function (s, i) { return '<sheet name="' + X.esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets>' +
        '<definedNames>' + defs.join('') + '</definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: XML + '<Relationships xmlns="' + PKG + 'relationships">' +
        list.map(function (s, i) { return rel(i + 1, 'worksheet', 'worksheets/sheet' + (i + 1) + '.xml'); }).join('') + rel(list.length + 1, 'styles', 'styles.xml') + '</Relationships>' },
      { name: 'xl/styles.xml', data: L.xml() }
    ].concat(list.map(function (s, i) { return { name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: s.xml }; })));
  }

  /* ═══ 결재 문서 하나 ═══
     양식 칸 A~M(번호 · 일자 · 법인 · 부서 · 회원 · 출발 셋 · 도착 셋 · 합계 · 사용내역). 오른쪽 위 결재란 칸(「결 재」 4.5 + 12.3 × 5)을 만들려고
     도착지 주소(32.125 → K 27.625 + L 4.5)와 사용내역(N 1.8 + O~R 12.3)을 잘게 나누고 표에서는 합친다. 첫 결재 칸 = 합계(M) + N.
     합계는 양식의 9 로는 굵은 「1,234,000」 이 줄어들어 1.5 넓히고 사용내역(양식 52.5)을 그만큼 줄였다. */
  var DOC = '퀵 사용내역서';
  var DW = [5.75, 16.875, 15, 13, 9, 9.125, 12.75, 35.25, 12.75, 12.5, 27.625, 4.5, 10.5, 1.8, 12.3, 12.3, 12.3, 12.3];
  // 인쇄 한 쪽에 들어가는 시트 높이(pt) — 가로 A4 에서 위아래 여백을 뺀 531pt ÷ 폭 맞춤 배율(약 0.587) = 904. 넉넉히 줄여 잡는다(Excel 로 확인).
  var PAGE = 865;
  function docBytes(d, X) {
    var L = looks(X), S = sheet(X), cell = S.cell, fill = S.fill, items = d.items || [], p = d.person || {}, boxes = d.boxes || {}, brks = [], r = 7, T = sums(items);
    var box = function (o) { o.bd = 'tttt'; o.z = 12; return L.get(o); };
    var ST = {
      title: L.get({ z: 36, b: 1, u: 1, h: 'center' }), line: L.get({ z: 12, c: '595959', h: 'left' }), th: box({ b: 1, bg: 'DDEBF7', h: 'center', w: 1 }),
      no: box({ h: 'center', s: 1 }), at: box({ h: 'center', s: 1, nf: 'yyyy\\-mm\\-dd\\ hh:mm' }), day: box({ h: 'center', s: 1, nf: 'yyyy\\-mm\\-dd' }),
      mid: box({ h: 'center', w: 1 }), left: box({ h: 'left', w: 1 }), won: box({ h: 'right', s: 1, nf: '#,##0_-' }),
      tot: box({ b: 1, h: 'center' }), totWon: box({ b: 1, h: 'right', s: 1, nf: '#,##0_-' }), totLine: box({ h: 'left', s: 1 }), seal: L.get({ z: 11, bd: 'mtmm', h: 'center', w: 1 })
    };
    // 결재란 — 그리는 법은 card-sheet.js 와 같다(결재선에 없는 칸 = 빗금 · 이름이 비면 빈칸)
    var BX = d.boxLabels || ['담당', '센터·파트장', '팀장', '사업부장', '대표이사'], BC = [[12, 13], [14, 14], [15, 15], [16, 16], [17, 17]];
    var boxRow = function (row, one) {
      return BC.map(function (c, i) {
        var o = one(BX[i], i === 4), s = L.get(Object.assign({ z: row === 2 ? 11 : 12, h: 'center' }, o.look));
        if (c[1] > c[0]) S.merge(c[0], row, c[1], row);
        return cell(c[0], row, s, o.t) + fill(row, s, c[0] + 1, c[1]);
      }).join('');
    };
    S.line(1, 6, '');
    S.line(2, 24, cell(6, 2, ST.title, '퀵 사 용 내 역 서') + fill(2, ST.title, 7, 10) + cell(11, 2, ST.seal, '결\n\n재') +
      boxRow(2, function (b, last) { return { t: b, look: { bd: last ? 'tmmt' : 'ttmt', s: 1 } }; }));
    S.line(3, 66, fill(3, ST.title, 6, 10) + cell(11, 3, ST.seal) + boxRow(3, function (b, last) {
      var v = boxes[b];
      return { t: v && v.name ? v.name + (v.date ? '\n' + v.date : '') : '', look: { bd: last ? 'tmtm' : 'tttm', w: 1, x: v ? 0 : 1 } };
    }));
    S.merge(6, 2, 10, 3); S.merge(11, 2, 11, 3);                       // 제목은 쪽 한가운데(G~K 의 가운데 = 표 폭의 가운데)
    S.line(4, 24, cell(0, 4, ST.line, [d.periodLabel, [p.dept, p.name].filter(Boolean).join(' ')].filter(Boolean).join(' · ')) + fill(4, ST.line, 1, 17));
    S.merge(0, 4, 17, 4);
    // 두 줄 머리글 — 출발지 · 도착지가 세 칸을 덮는다
    var top = { 0: '번호', 1: '일자', 2: '법인명', 3: '부서명', 4: '회원명', 5: '출발지', 8: '도착지', 12: '합계', 13: '사용내역' }, low = { 5: '고객명', 6: '회사명', 7: '주소(동)', 8: '고객명', 9: '회사명', 10: '주소(동)' };
    [[5, top], [6, low]].forEach(function (x) { S.line(x[0], 24, DW.map(function (w, c) { return cell(c, x[0], ST.th, x[1][c]); }).join('')); });
    [0, 1, 2, 3, 4, 12].forEach(function (c) { S.merge(c, 5, c, 6); });
    S.merge(5, 5, 7, 5); S.merge(8, 5, 11, 5); S.merge(10, 6, 11, 6); S.merge(13, 5, 17, 6);
    // 쪽 나눔 — 다음 쪽에는 머리글(5 · 6번째 줄)이 되풀이되므로 그 높이부터 센다. 마지막 줄은 합계와 같은 쪽에 둔다.
    var TOT = 34, HEADS = 48, used = 6 + 24 + 66 + 24 + HEADS;
    var fit = function (h) { if (used + h > PAGE) { brks.push(r - 1); used = HEADS; } };
    (items.length ? items : [null]).forEach(function (it, k, all) {
      var x = it || {}, a = x.from || {}, b = x.to || {}, w = when(x.at);
      var tight = !/\s/.test(text(x.corp).trim()) && lines(x.corp, DW[2], 12) > 1;      // 붙여 쓴 긴 법인명은 갈라지지 않게 글자를 줄여 한 줄에(줄 바꿈을 켜 두면 줄지 않는다)
      var body = [[2, x.corp, tight ? 'no' : 'mid'], [3, x.dept, 'mid'], [4, x.member, 'mid'], [5, a.name, 'left'], [6, a.company, 'left'], [7, a.addr, 'left'], [8, b.name, 'left'], [9, b.company, 'left'], [10, b.addr, 'left', 32.125], [13, x.purpose, 'left', 51]];
      var most = body.reduce(function (m, c) { return Math.max(m, c[2] === 'no' ? 1 : lines(c[1], c[3] || DW[c[0]], 12)); }, 1), ht = most <= 3 ? 54 : Math.min(409, most * 17.5 + 6);
      var put = {}; body.forEach(function (c) { put[c[0]] = cell(c[0], r, ST[c[2]], c[1]); });
      put[0] = it ? cell(0, r, ST.no, isFinite(Number(x.no)) && x.no != null && x.no !== '' ? Number(x.no) : k + 1, { n: 1 }) : cell(0, r, ST.no);
      put[1] = w ? cell(1, r, w.clock ? ST.at : ST.day, w.v, { n: 1 }) : cell(1, r, ST.no, x.at);
      put[12] = it ? cell(12, r, ST.won, won(x.amount), { n: 1 }) : cell(12, r, ST.won);
      fit(k === all.length - 1 ? ht + TOT : ht);
      S.line(r, ht, DW.map(function (_, c) { return put[c] || cell(c, r, ST.left); }).join(''));
      S.merge(10, r, 11, r); S.merge(13, r, 17, r);
      used += ht; r++;
    });
    S.line(r, TOT, cell(0, r, ST.tot, '합계 ' + n0(T.n) + '건') + fill(r, ST.tot, 1, 11) + cell(12, r, ST.totWon, 'SUM(M7:M' + (r - 1) + ')', { f: 1, v: T.supply }) +
      cell(13, r, ST.totLine, '세액 ' + n0(T.vat) + ' · 청구금액 ' + n0(T.claim)) + fill(r, ST.totLine, 14, 17));
    S.merge(0, r, 11, r); S.merge(13, r, 17, r);
    var foot = [p.name, (d.meta && d.meta.cycleName) || (d.periodLabel ? String(d.periodLabel).replace(/\s*\(.*$/, '') + ' 퀵 사용내역' : '')].filter(Boolean).join(' · ');
    var xml = S.xml({ cols: DW, ref: 'A2:R' + r, first: true, foot: foot, mid: d.meta && d.meta.docNo, brks: brks });
    return { bytes: pack(X, L, [{ name: DOC, xml: xml, defs: [['Print_Area', '$A$1:$R$' + r], ['Print_Titles', '$5:$6']] }]), meta: { headRow: 6, firstItemRow: 7, totalRow: r, breaks: brks } };
  }

  /* ═══ 한 달 전체 ═══ */
  // [머리글, 줄의 칸, 폭, 꼴(t 글 가운데 · l 글 왼쪽 · n 돈 · d 일자), 1 = 「전체」 시트에만]
  var COLS = [['주문번호', 'order_no', 13, 't'], ['일자', 'used_at', 18, 'd'], ['법인명', 'corp', 17, 't'], ['부서명', 'dept', 12, 't'], ['회원명', 'member', 9.5, 't'],
    ['출발지 고객명', 'from_name', 13, 'l'], ['출발지 회사명', 'from_company', 16, 'l'], ['출발지(동)', 'from_addr', 22, 'l'], ['도착지 고객명', 'to_name', 13, 'l'], ['도착지 회사명', 'to_company', 16, 'l'], ['도착지(동)', 'to_addr', 22, 'l'],
    ['고객요금', 'fare', 11, 'n'], ['실비', 'actual', 9, 'n'], ['합계', 'amount', 11, 'n'],
    ['결제', 'pay', 7.5, 't', 1], ['배송수단', 'vehicle', 9, 't', 1], ['화물옵션', 'cargo', 9, 't', 1], ['배송옵션', 'delivery', 9, 't', 1], ['전달내용', 'memo', 22, 'l', 1],
    ['담당자', '_owner', 13, 't'], ['사용내역', 'purpose', 40, 'l'], ['결재', 'st', 10, 't']];
  var NO_DIV = '사업부 없음', NO_OWNER = '사람 정하기 전', TAIL = [NO_DIV, '확인이 필요한 퀵', NO_OWNER];      // 맨 뒤에 이 차례로(가운데 것은 퀵 관리의 묶음 이름 — 줄의 div 로 온다)
  /** 시트 이름 — 엑셀이 못 쓰는 글자를 빼고 31자까지. 이미 있으면 (2), (3)… 을 붙인다(엑셀은 대소문자를 가리지 않는다). */
  function sheetName(v, used) {
    var trim = function (s) { return s.replace(/^[' ]+|[' ]+$/g, ''); };
    var base = trim(trim(text(v).replace(/[\[\]:*?\/\\\n]/g, '')).slice(0, 31)) || '이름 없음', s = base;
    for (var k = 2; used.indexOf(s.toLowerCase()) >= 0; k++) s = base.slice(0, 31 - String(k).length - 3) + ' (' + k + ')';
    used.push(s.toLowerCase());
    return s;
  }
  function monthBytes(o, X) {
    var L = looks(X), used = [], by = {}, teams = {}, m = /^(\d{4})-(\d\d)$/.exec(String(o.cycle || ''));
    var span = [o.d0, o.d1].filter(Boolean).map(function (s) { return String(s).slice(0, 10).replace(/-/g, '.'); }).join('~');
    var box = function (s) { s.bd = 'tttt'; s.z = s.z || 10; return L.get(s); }, ACC = '_-* #,##0_-;\\-* #,##0_-;_-* "-"_-;_-@_-';
    var ST = {
      title: L.get({ z: 20, b: 1, h: 'left' }), corp: L.get({ z: 14, h: 'left' }), span: L.get({ z: 11, bg: 'FCE4D6', h: 'left' }),
      name: box({ z: 11, h: 'center' }), sum: box({ z: 11, bg: 'FFF2CC', nf: ACC, s: 1 }), nameB: box({ z: 11, b: 1, bg: 'FFFF00', h: 'center' }), sumB: box({ z: 11, b: 1, bg: 'FFFF00', nf: ACC, s: 1 }),
      th: box({ b: 1, bg: 'DDEBF7', h: 'center', w: 1 }), t: box({ h: 'center', w: 1 }), l: box({ h: 'left', w: 1 }), n: box({ nf: ACC, s: 1 }), d: box({ h: 'center', s: 1, nf: 'yyyy\\-mm\\-dd\\ hh:mm:ss' })
    };
    // 이름이 같은 분이 둘이면 팀까지 적는다
    var key = function (r) { return [r.div, r.team].map(text).join('|'); };
    (o.rows || []).forEach(function (r) { if (text(r.owner).trim()) { var t = teams[r.owner] = teams[r.owner] || []; if (t.indexOf(key(r)) < 0) t.push(key(r)); } });
    var rows = (o.rows || []).map(function (r) {
      var who = text(r.owner).trim(), div = text(r.div).replace(/\s+/g, ' ').trim();
      return Object.assign({}, r, { _owner: who && teams[r.owner].length > 1 && text(r.team).trim() ? who + ' (' + text(r.team).trim() + ')' : who, _div: div || (who ? NO_DIV : NO_OWNER) });
    });

    var make = function (title, list, cols, first) {
      var S = sheet(X), cell = S.cell, name = sheetName(title, used), T = sums(list), end = X.colName(cols.length), last = 10 + list.length, amt = X.colName(cols.map(function (c) { return c[1]; }).indexOf('amount') + 1);
      S.line(1, 30, cell(1, 1, ST.title, '거래명세서'));
      S.line(2, 24, cell(1, 2, ST.corp, o.corp));
      S.line(3, 20, cell(1, 3, ST.span, span) + cell(2, 3, ST.span));
      [['건수', 'COUNTA(A:A)', T.n], ['공급가액', 'SUM(' + amt + ':' + amt + ')', T.supply], ['세액', 'ROUND(C6*0.1,0)', T.vat], ['청구금액', 'C6+C7', T.claim]].forEach(function (h, i) {
        S.line(5 + i, 18, cell(1, 5 + i, i === 3 ? ST.nameB : ST.name, h[0]) + cell(2, 5 + i, i === 3 ? ST.sumB : ST.sum, h[1], { f: 1, v: h[2] }));
      });
      S.line(10, 24, cols.map(function (c, i) { return cell(i + 1, 10, ST.th, c[0]); }).join(''));        // A10 은 비워 둔다 — 건수 수식이 A 칸의 순번을 센다
      list.forEach(function (r, k) {
        var row = 11 + k, most = 1;
        var cells = cols.map(function (c, i) {
          var v = r[c[1]], w = c[3] === 'd' ? when(v) : null;
          if (c[3] === 'n') return v == null || v === '' ? cell(i + 1, row, ST.n) : cell(i + 1, row, ST.n, won(v), { n: 1 });
          if (w) return cell(i + 1, row, ST.d, w.v, { n: 1 });
          most = Math.max(most, lines(v, c[2], 10));
          return cell(i + 1, row, c[3] === 'l' ? ST.l : ST.t, v);
        }).join('');
        S.line(row, Math.min(409, Math.max(18, most * 14.5 + 4)), cell(0, row, ST.t, k + 1, { n: 1 }) + cells);
      });
      var foot = [o.corp, m ? m[1] + '년 ' + Number(m[2]) + '월분 퀵 사용내역' : '퀵 사용내역', title].filter(Boolean).join(' · ');
      return { name: name, defs: [['_FilterDatabase', '$A$10:$' + end + '$' + last], ['Print_Titles', '$10:$10']],
        xml: S.xml({ cols: [5].concat(cols.map(function (c) { return c[2]; })), ref: 'A1:' + end + last, first: first, head: 10, filter: 'A10:' + end + last, foot: foot, textNo: list.length ? 'B11:B' + last : '' }) };
    };
    rows.forEach(function (r) { (by[r._div] = by[r._div] || []).push(r); });
    var rank = function (s) { return TAIL.indexOf(s) + 1; }, small = COLS.filter(function (c) { return !c[4]; });
    var list = [make('전체', rows, COLS, true)].concat(Object.keys(by).sort(function (a, b) { return rank(a) - rank(b) || (a < b ? -1 : 1); }).map(function (k) { return make(k, by[k], small); }));
    return { bytes: pack(X, L, list), meta: { sheets: list.map(function (s) { return s.name; }) } };
  }

  return { docBytes: docBytes, monthBytes: monthBytes, PAGE: PAGE };
});
