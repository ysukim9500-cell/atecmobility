/* ═══════════════════════════════════════════════════════════════════════════
   xlsx.js — 앱과 **같은 엑셀 파일**을 브라우저에서 만든다

   ★ 이 파일은 안드로이드 `app/.../export/ExcelExporter.kt` 를 옮긴 것이다.
     한쪽을 고치면 반드시 다른 쪽도 같이 고쳐야 한다. 두 파일이 갈라지면
     같은 달·같은 사람인데 앱과 웹이 서로 다른 문서를 내놓는다.

   왜 HTML 인쇄가 아니라 xlsx 인가
     제출 서류는 앱이 내보내는 엑셀이 기준이다. 직원이 받아서 계기판을 고치면
     운행거리(=H−G) → 유류비(=MAX(0,I)×단가) → 금액합계(=SUM(J:L)) → 하단 SUM
     까지 **수식으로 따라 바뀌어야** 한다. 값만 박힌 인쇄물로는 그게 안 된다.

   의존성이 없다. OOXML(zip + XML)을 직접 만든다 — 앱과 같은 방식이다.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  var NCOL = 13;                       // A..M

  // cellXfs 스타일 인덱스 — styles.xml 의 <cellXfs> 순서와 같아야 한다.
  var S_TITLE = 1, S_SUB = 2, S_LABEL = 3, S_VALUE = 4, S_HEAD = 5,
      S_DATA = 6, S_NUM = 7, S_TLABEL = 8, S_TNUM = 9,
      S_FUELV = 11, S_FUELL = 10, S_FUELN = 12,
      S_SLASH = 13,                    // 결재란 — 결재선에 없는 칸 빗금 「/」(웹 결재 문서만, 2026-10-14)
      S_PLAIN = 0;                     // 꾸밈 없는 기본 꼴(테두리 없음 · 왼쪽 맞춤 · 줄 안 바꿈) — 10행 기본지급액 글(웹 결재 문서만, 2026-11-30)

  /* ── 고정 부품 (ExcelExporter.kt 447~462행과 글자 그대로 같다) ───────────── */
  var CONTENT_TYPES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>';

  var RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';

  var WORKBOOK = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="운행기록" sheetId="1" r:id="rId1"/></sheets></workbook>';

  var WORKBOOK_RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';

  var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="3"><font><sz val="9"/><name val="맑은 고딕"/></font><font><b/><sz val="9"/><name val="맑은 고딕"/></font><font><b/><sz val="15"/><name val="맑은 고딕"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6E8EA"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color indexed="64"/></left><right style="thin"><color indexed="64"/></right><top style="thin"><color indexed="64"/></top><bottom style="thin"><color indexed="64"/></bottom><diagonal/></border><border diagonalUp="1"><left style="thin"><color indexed="64"/></left><right style="thin"><color indexed="64"/></right><top style="thin"><color indexed="64"/></top><bottom style="thin"><color indexed="64"/></bottom><diagonal style="thin"><color indexed="64"/></diagonal></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="14"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="1" fillId="2" borderId="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="3" borderId="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="3" borderId="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="1" fillId="3" borderId="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="2" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  var COLS = '<cols><col min="1" max="1" width="11"/><col min="2" max="3" width="15"/><col min="4" max="4" width="11"/><col min="5" max="5" width="9"/><col min="6" max="6" width="7"/><col min="7" max="8" width="9"/><col min="9" max="9" width="10"/><col min="10" max="10" width="11"/><col min="11" max="12" width="8"/><col min="13" max="13" width="9"/></cols>';

  /* ── 도우미 (ExcelExporter.kt 132~168행) ─────────────────────────────────── */
  function colName(i) {
    var s = '';
    while (i >= 0) { s = String.fromCharCode(65 + (i % 26)) + s; i = Math.floor(i / 26) - 1; }
    return s;
  }
  /** XML 1.0 이 금지하는 제어문자를 먼저 턴다. 주소·방문처에 한 글자라도 섞이면
   *  sheet1.xml 전체가 잘못된 XML 이 되어 엑셀이 파일을 통째로 거부한다. */
  var XML_NONCHAR = new RegExp('[' + String.fromCharCode(0xFFFE, 0xFFFF) + ']', 'g');   // U+FFFE/FFFF — XML 금지 글자
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(XML_NONCHAR, '')
      // 짝 없는 서로게이트(반쪽 이모지 등)도 XML 에 쓸 수 없다 — 짝이 맞는 것만 남긴다(lookbehind 없이: 옛 사파리도 읽게).
      .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, function (m) { return m.length === 2 ? m : ''; })
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  /** 한 셀. opt.f=수식, opt.n=숫자, 그 외 inlineStr. 값이 비면 빈 셀. */
  function cell(col, row, style, value, opt) {
    var ref = colName(col) + row;
    opt = opt || {};
    if (opt.f && value != null) return '<c r="' + ref + '" s="' + style + '"><f>' + esc(value) + '</f></c>';
    if (value == null || value === '') return '<c r="' + ref + '" s="' + style + '"/>';
    if (opt.n) return '<c r="' + ref + '" s="' + style + '"><v>' + value + '</v></c>';
    return '<c r="' + ref + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' +
      esc(value) + '</t></is></c>';
  }

  /* ── sheet1.xml (ExcelExporter.kt buildSheetXml) ─────────────────────────── */
  /**
   * @param o.dept        부서 (회사명 + 부서)
   * @param o.name        성명
   * @param o.plateNo     차량번호
   * @param o.vehicleType 차 종
   * @param o.periodLabel "(기간 : yyyy-MM-dd ~ yyyy-MM-dd)"
   * @param o.quarterLabel 유류 기준단가 문구
   * @param o.rows        [{date,start,end,visit,purpose,manual,odoS,odoE,rate,parking,toll}]
   *                      — 이미 정렬·영수증 합산이 끝난 상태로 넘긴다.
   * @param o.orphans     [{date,parking,toll}] 운행 없이 영수증만 있는 날
   * @param o.parts       [{region,rate,km,amount}] 지역별 분해(2종 이상일 때만)
   * @param o.boxLabels   결재란 칸 이름 5개(없으면 새 칸 v2 — driving-app.js boxLabels)
   * @param o.boxes       결재란 칸 값 { 칸 이름: { name, date } } (driving-app.js docBoxes — 법인카드·개인경비 엑셀과 같은 재료).
   *                      없으면(결재 건이 없는 상신 전 엑셀) 앱 엑셀처럼 빈칸. 있으면 칸마다 이름·날짜(MM.DD),
   *                      칸이 없으면 빗금, 이름이 비면(아직 결재 전·반려한 칸) 빈칸 — card-sheet.js 와 같은 규칙(2026-10-14).
   * @param o.bp          연말 기본지급액 표시 { amount, note, carryKm?, paid? }(driving-app.js bpOf, 2026-11-30) — 없으면 예전 그대로(G9 · 10행 아래 설명).
   */
  function buildSheetXml(o) {
    var merges = [], rows = '';
    var nData = Math.max(1, o.rows.length + o.orphans.length);
    var firstData = 12, lastData = firstData + nData - 1, totalRow = lastData + 1;
    var breakRow = totalRow + 1, grandRow = breakRow + o.parts.length;
    var c, i;

    // Row 1: 제목
    rows += '<row r="1" ht="30" customHeight="1">' + cell(0, 1, S_TITLE, '차량운행내역기록부');
    for (c = 1; c < NCOL; c++) rows += cell(c, 1, S_TITLE);
    rows += '</row>'; merges.push('A1:' + colName(NCOL - 1) + '1');

    // Row 2: 기간
    rows += '<row r="2">' + cell(0, 2, S_SUB, o.periodLabel);
    for (c = 1; c < NCOL; c++) rows += cell(c, 2, S_SUB);
    rows += '</row>'; merges.push('A2:' + colName(NCOL - 1) + '2');

    rows += '<row r="3" ht="6" customHeight="1"></row>';

    // Row 4~7: 좌측 정보 + 우측 결재란
    rows += '<row r="4" ht="18" customHeight="1">' +
      cell(0, 4, S_LABEL, '부 서') + cell(1, 4, S_LABEL) + cell(2, 4, S_VALUE, o.dept);
    for (c = 3; c <= 6; c++) rows += cell(c, 4, S_VALUE);
    // 결재란 칸 이름 — o.boxLabels(결재 건의 칸 모양: 예전 건 v1 담당·팀장·실장·사업부장·대표이사, 새 건·상신 전 v2, 2026-10-14)
    var BX = o.boxLabels || ['담당', '센터·파트장', '팀장', '사업부장', '대표이사'];
    rows += cell(7, 4, S_LABEL, '결 재') + BX.map(function (b, i) { return cell(8 + i, 4, S_LABEL, b); }).join('') + '</row>';
    merges.push('A4:B4', 'C4:G4', 'H4:H7');

    rows += '<row r="5" ht="24" customHeight="1">' +
      cell(0, 5, S_LABEL, '성 명') + cell(1, 5, S_LABEL) + cell(2, 5, S_VALUE, o.name);
    for (c = 3; c <= 6; c++) rows += cell(c, 5, S_VALUE);
    rows += cell(7, 5, S_LABEL);
    // 서명 자리(I5:M7 칸마다 세 줄 합침) — o.boxes 가 있으면 이름·날짜 / 빗금, 없으면 빈칸(앱 엑셀 그대로)
    var BV = o.boxes || null;
    var boxStyle = function (i) { return BV && !BV[BX[i]] ? S_SLASH : S_VALUE; };
    for (c = 8; c <= 12; c++) {
      var bv = BV && BV[BX[c - 8]];
      rows += cell(c, 5, boxStyle(c - 8), bv && bv.name ? bv.name + (bv.date ? '\n' + bv.date : '') : null);
    }
    rows += '</row>';
    merges.push('A5:B5', 'C5:G5', 'I5:I7', 'J5:J7', 'K5:K7', 'L5:L7', 'M5:M7');

    rows += '<row r="6" ht="18" customHeight="1">' +
      cell(0, 6, S_LABEL, '차량번호') + cell(1, 6, S_LABEL) + cell(2, 6, S_VALUE, o.plateNo);
    for (c = 3; c <= 6; c++) rows += cell(c, 6, S_VALUE);
    rows += cell(7, 6, S_LABEL);
    for (c = 8; c <= 12; c++) rows += cell(c, 6, boxStyle(c - 8));
    rows += '</row>'; merges.push('A6:B6', 'C6:G6');

    rows += '<row r="7" ht="18" customHeight="1">' +
      cell(0, 7, S_LABEL, '차 종') + cell(1, 7, S_LABEL) + cell(2, 7, S_VALUE, o.vehicleType);
    for (c = 3; c <= 6; c++) rows += cell(c, 7, S_VALUE);
    rows += cell(7, 7, S_LABEL);
    for (c = 8; c <= 12; c++) rows += cell(c, 7, boxStyle(c - 8));
    rows += '</row>'; merges.push('A7:B7', 'C7:G7');

    rows += '<row r="8" ht="6" customHeight="1"></row>';

    // Row 9: 총 운행거리 / 기본지급액 / 유류 기준단가
    var baseIf = 'IF(C9<=499,0,IF(C9<=999,70000,IF(C9<=1499,90000,IF(C9<=1999,110000,IF(C9<=2499,130000,150000)))))';
    // 연말 기본지급액 1월분 합산(2026-11-30 — 웹 결재 문서만, 앱 ExcelExporter.kt 에는 없다): o.bp(driving-app.js sheetDataFor)가 있으면 G9 · 10행만 바꾼다.
    //   넘긴 km(bp.carryKm — 1월분): 10행 「12월분 2차 km」 C10 · 「2차에서 받은 금액」 G10 · 글 I10:M10, G9 = MAX(0, 계단(C9 + C10) − G10)
    //     — C9(총 운행거리)는 그대로 합계 줄이라 사람이 1월 계기판을 고쳐도 수식이 따라간다.
    //   2차(1월분에 합산 — bp.kind 'dec'): G9 = 값 0(수식 아님), 10행 글 A10:M10 · 그 밖(2차에서 받기 'dec-self' · 상신 전 1월분 'jan-live'):
    //   G9 예전 수식, 10행 글 A10:M10 — 499km 이하라 0원이어도 수식(사람이 계기판을 고치면 따라가게 — 최종 검토 F9).
    //   bp 가 없으면 9 · 10행은 예전 그대로(바이트까지).
    var bp = o.bp && typeof o.bp === 'object' ? o.bp : null, carry = !!bp && bp.carryKm != null;
    var g9 = carry ? cell(6, 9, S_NUM, 'MAX(0,IF(C9+C10<=499,0,IF(C9+C10<=999,70000,IF(C9+C10<=1499,90000,IF(C9+C10<=1999,110000,IF(C9+C10<=2499,130000,150000)))))-G10)', { f: 1 })
      : bp && bp.kind === 'dec' ? cell(6, 9, S_NUM, '0', { n: 1 })
      : cell(6, 9, S_NUM, baseIf, { f: 1 });
    rows += '<row r="9" ht="20" customHeight="1">' +
      cell(0, 9, S_LABEL, '총 운행거리(Km)') + cell(1, 9, S_LABEL) +
      cell(2, 9, S_NUM, 'I' + totalRow, { f: 1 }) + cell(3, 9, S_NUM) +
      cell(4, 9, S_LABEL, '기본지급액(원)') + cell(5, 9, S_LABEL) +
      g9 + cell(7, 9, S_NUM) +
      cell(8, 9, S_LABEL, '■ 유류 기준단가') + cell(9, 9, S_LABEL) +
      cell(10, 9, S_FUELV, o.quarterLabel) + cell(11, 9, S_FUELV) + cell(12, 9, S_FUELV) + '</row>';
    merges.push('A9:B9', 'C9:D9', 'E9:F9', 'G9:H9', 'I9:J9', 'K9:M9');

    // Row 10: 비운 줄(높이 6) — bp 가 있으면 높이 16 의 기본지급액 줄. 글 칸은 꾸밈 없는 기본 꼴(S_PLAIN — 줄을 안 바꿔 높이 16 에 한 줄):
    //   글이 칸보다 길면 합친 칸 안에서 잘린다 — 1월분이면 잘리는 끝(받은 금액)은 G10 칸에 같은 값이 있다.
    var note = bp && bp.note != null ? String(bp.note) : '';
    if (carry) {
      rows += '<row r="10" ht="16" customHeight="1">' +
        cell(0, 10, S_LABEL, '12월분 2차 km') + cell(1, 10, S_LABEL) +
        cell(2, 10, S_NUM, String(Number(bp.carryKm) || 0), { n: 1 }) + cell(3, 10, S_NUM) +
        cell(4, 10, S_LABEL, '2차에서 받은 금액') + cell(5, 10, S_LABEL) +
        cell(6, 10, S_NUM, String(Number(bp.paid) || 0), { n: 1 }) + cell(7, 10, S_NUM);
      for (c = 8; c < NCOL; c++) rows += cell(c, 10, S_PLAIN, c === 8 ? note : null);
      rows += '</row>'; merges.push('A10:B10', 'C10:D10', 'E10:F10', 'G10:H10', 'I10:M10');
    } else if (note) {
      rows += '<row r="10" ht="16" customHeight="1">';
      for (c = 0; c < NCOL; c++) rows += cell(c, 10, S_PLAIN, c === 0 ? note : null);
      rows += '</row>'; merges.push('A10:M10');
    } else {
      rows += '<row r="10" ht="6" customHeight="1"></row>';
    }

    // Row 11: 표 헤더
    var headers = ['운행일자', '출발지역', '도착지역', '방문처', '업무\n구분', '입력\n구분',
      '출발시\n키로수', '도착시\n키로수', '운행거리\n(km)', '유류비', '주차비', '통행료', '금액합계'];
    rows += '<row r="11" ht="34" customHeight="1">';
    for (c = 0; c < NCOL; c++) rows += cell(c, 11, S_HEAD, headers[c]);
    rows += '</row>';

    // 데이터 행
    var r = firstData;
    if (!o.rows.length && !o.orphans.length) {
      rows += '<row r="' + r + '" ht="30" customHeight="1">';
      for (c = 0; c <= 5; c++) rows += cell(c, r, S_DATA);
      for (c = 6; c < NCOL; c++) rows += cell(c, r, S_NUM);
      rows += '</row>'; r++;
    }
    for (i = 0; i < o.rows.length; i++) {
      var t = o.rows[i];
      // 높이를 고정하지 않는다 — 주소가 2줄·3줄로 달라지므로 엑셀이 내용에 맞춰 잡게 둔다.
      rows += '<row r="' + r + '">' +
        cell(0, r, S_DATA, t.date) +
        cell(1, r, S_DATA, t.start) +
        cell(2, r, S_DATA, t.end) +
        cell(3, r, S_DATA, t.visit) +
        cell(4, r, S_DATA, t.purpose) +
        cell(5, r, S_DATA, t.manual ? '수기' : '자동') +
        cell(6, r, S_NUM, String(t.odoS), { n: 1 }) +
        cell(7, r, S_NUM, String(t.odoE), { n: 1 }) +
        cell(8, r, S_NUM, 'H' + r + '-G' + r, { f: 1 }) +
        // ★ 유류비는 값이 아니라 수식이다 — 직원이 계기판을 고치면 거리→유류비→합계가 따라간다.
        cell(9, r, S_NUM, 'MAX(0,I' + r + ')*' + Math.max(t.rate, 0), { f: 1 }) +
        cell(10, r, S_NUM, t.parking > 0 ? String(t.parking) : null, { n: t.parking > 0 }) +
        cell(11, r, S_NUM, t.toll == null ? null : String(t.toll), { n: t.toll != null }) +
        cell(12, r, S_NUM, 'SUM(J' + r + ':L' + r + ')', { f: 1 }) + '</row>';
      r++;
    }
    for (i = 0; i < o.orphans.length; i++) {
      var d = o.orphans[i];
      rows += '<row r="' + r + '" ht="18" customHeight="1">' + cell(0, r, S_DATA, d.date);
      for (c = 1; c <= 3; c++) rows += cell(c, r, S_DATA);
      rows += cell(4, r, S_DATA, '근거자료') + cell(5, r, S_DATA, '영수증');
      for (c = 6; c <= 9; c++) rows += cell(c, r, S_NUM);
      rows += cell(10, r, S_NUM, d.parking > 0 ? String(d.parking) : null, { n: d.parking > 0 }) +
        cell(11, r, S_NUM, d.toll > 0 ? String(d.toll) : null, { n: d.toll > 0 }) +
        cell(12, r, S_NUM, 'SUM(J' + r + ':L' + r + ')', { f: 1 }) + '</row>';
      r++;
    }

    // 합계 행
    rows += '<row r="' + totalRow + '" ht="20" customHeight="1">' +
      cell(0, totalRow, S_TLABEL, '운행 내역 합계');
    for (c = 1; c <= 7; c++) rows += cell(c, totalRow, S_TLABEL);
    ['I', 'J', 'K', 'L', 'M'].forEach(function (L, k) {
      rows += cell(8 + k, totalRow, S_TNUM, 'SUM(' + L + firstData + ':' + L + lastData + ')', { f: 1 });
    });
    rows += '</row>'; merges.push('A' + totalRow + ':H' + totalRow);

    // 지역별 분해 행
    var br = breakRow;
    for (i = 0; i < o.parts.length; i++) {
      var p = o.parts[i];
      rows += '<row r="' + br + '" ht="18" customHeight="1">' +
        cell(0, br, S_FUELL, '└  ' + p.region + ' 출발  ×  ' + p.rate + '원/km');
      for (c = 1; c <= 7; c++) rows += cell(c, br, S_FUELL);
      rows += cell(8, br, S_FUELN, String(p.km), { n: 1 }) +
        cell(9, br, S_FUELN, String(p.amount), { n: 1 });
      for (c = 10; c < NCOL; c++) rows += cell(c, br, S_FUELL);
      rows += '</row>'; merges.push('A' + br + ':H' + br);
      br++;
    }

    // 총계 행
    rows += '<row r="' + grandRow + '" ht="22" customHeight="1">' +
      cell(0, grandRow, S_TLABEL, '당월 차량운행비 총계');
    for (c = 1; c <= 11; c++) rows += cell(c, grandRow, S_TLABEL);
    rows += cell(12, grandRow, S_TNUM, 'M' + totalRow, { f: 1 }) + '</row>';
    merges.push('A' + grandRow + ':L' + grandRow);

    var mergeXml = '<mergeCells count="' + merges.length + '">' +
      merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>';

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      // ★ dimension·sheetViews·sheetFormatPr 가 없으면 데스크톱 엑셀이 <row> 의 ht 를 무시해
      //   주소 2줄이 기본 15pt 칸에 갇혀 잘린다(앱에서 실제로 겪은 문제).
      '<dimension ref="A1:' + colName(NCOL - 1) + grandRow + '"/>' +
      '<sheetViews><sheetView workbookViewId="0"/></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="16.9"/>' +
      COLS + '<sheetData>' + rows + '</sheetData>' + mergeXml +
      '<printOptions horizontalCentered="1"/>' +
      '<pageMargins left="0.2" right="0.2" top="0.3" bottom="0.3" header="0.2" footer="0.2"/>' +
      '<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>' +
      '</worksheet>';
  }

  /* ── 최소 ZIP (압축 없이 저장만) ─────────────────────────────────────────────
     xlsx 는 "압축 안 함(store)" 으로도 완전히 유효하다. 라이브러리를 들이지 않으려고
     직접 만든다. 파일이 커야 수백 KB 라 크기도 문제가 안 된다. */
  function crc32(buf) {
    var t = crc32.t;
    if (!t) {
      t = crc32.t = new Int32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        t[n] = c;
      }
    }
    var crc = -1;
    for (var i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ t[(crc ^ buf[i]) & 0xFF];
    return (crc ^ -1) >>> 0;
  }
  function zip(files) {
    var enc = new TextEncoder();
    var parts = [], central = [], offset = 0;
    function u16(n) { return [n & 255, (n >>> 8) & 255]; }
    function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }

    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.data), c = crc32(data);
      var local = [].concat([0x50, 0x4B, 0x03, 0x04], u16(20), u16(0), u16(0),
        u16(0), u16(0),                       // 시각(0 = 1980-01-01). 재현 가능하게 고정한다.
        u32(c), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(local), name, data);
      central.push({ name: name, crc: c, size: data.length, off: offset });
      offset += local.length + name.length + data.length;
    });

    var cdir = [];
    central.forEach(function (e) {
      var h = [].concat([0x50, 0x4B, 0x01, 0x02], u16(20), u16(20), u16(0), u16(0),
        u16(0), u16(0), u32(e.crc), u32(e.size), u32(e.size),
        u16(e.name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(e.off));
      cdir.push(new Uint8Array(h), e.name);
    });
    var cdirSize = cdir.reduce(function (a, x) { return a + x.length; }, 0);
    var end = new Uint8Array([].concat([0x50, 0x4B, 0x05, 0x06], u16(0), u16(0),
      u16(central.length), u16(central.length), u32(cdirSize), u32(offset), u16(0)));

    var all = parts.concat(cdir, [end]);
    var total = all.reduce(function (a, x) { return a + x.length; }, 0);
    var out = new Uint8Array(total), p = 0;
    all.forEach(function (x) { out.set(x, p); p += x.length; });
    return out;
  }

  /** 시트 하나짜리 xlsx 바이트를 만든다. */
  function build(o) {
    return zip([
      { name: '[Content_Types].xml', data: CONTENT_TYPES },
      { name: '_rels/.rels', data: RELS },
      { name: 'xl/workbook.xml', data: WORKBOOK },
      { name: 'xl/_rels/workbook.xml.rels', data: WORKBOOK_RELS },
      { name: 'xl/styles.xml', data: STYLES },
      { name: 'xl/worksheets/sheet1.xml', data: buildSheetXml(o) }
    ]);
  }

  /* ── 합계 표 한 장(Xlsx.table, 2026-12-04) — 한 사람 한 줄 합계 엑셀용. 문서 양식(build)과 따로, 기존 부품은 건드리지 않는다.
     12/4 다듬기(사용자 「뽑았을때 오와열도 정리가 안 되어 있다」): 열 폭은 내용에 맞춰 셈 · 글 앞 · 숫자 뒤 빈칸 하나(서식 " "@ · #,##0" " — 들여쓰기(indent)는 폭 한 장으로 줄여 인쇄하면 글이 가운데로 밀려 안 씀, 12/5 PDF 로 확인) · 짧은 칸(a:'c')은 가운데
     · 0 은 「-」 · 줄 높이 20(머리 30) · 줄무늬(조건부 서식 — 거름으로 줄을 바꿔도 따라감) · 합계 줄 「합계」는 앞 글 칸을 합쳐 가운데 · 거름 단추
     · 인쇄 = A4 가로 · 폭 한 장 · 머리 줄 쪽마다 · 위에 제목/받은 날 · 아래 쪽 번호 · 결재 번호 같은 숫자 글의 초록 세모 끔. ── */
  var T_LINE = '<color rgb="FFC3C8CF"/>', T_DARK = '<color rgb="FF4B5563"/>';
  var T_STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0&quot; &quot;;-#,##0&quot; &quot;;&quot;- &quot;"/><numFmt numFmtId="165" formatCode="#,##0.0&quot; &quot;;-#,##0.0&quot; &quot;;&quot;- &quot;"/><numFmt numFmtId="166" formatCode="&quot; &quot;@"/></numFmts>' +
    '<fonts count="3"><font><sz val="10"/><name val="맑은 고딕"/></font><font><b/><sz val="10"/><name val="맑은 고딕"/></font><font><sz val="9"/><color rgb="FF5B6470"/><name val="맑은 고딕"/></font></fonts>' +
    '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFDDE2E8"/><bgColor indexed="64"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFEEF1F4"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="4"><border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border><left style="thin">' + T_LINE + '</left><right style="thin">' + T_LINE + '</right><top style="thin">' + T_LINE + '</top><bottom style="thin">' + T_LINE + '</bottom><diagonal/></border>' +
    '<border><left style="thin">' + T_LINE + '</left><right style="thin">' + T_LINE + '</right><top style="thin">' + T_DARK + '</top><bottom style="medium">' + T_DARK + '</bottom><diagonal/></border>' +
    '<border><left style="thin">' + T_LINE + '</left><right style="thin">' + T_LINE + '</right><top style="medium">' + T_DARK + '</top><bottom style="medium">' + T_DARK + '</bottom><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="12">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +                                                                                                                              // 0 기본
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="2" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' + // 1 머리
    '<xf numFmtId="166" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>' +                                // 2 글자(왼쪽)
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +       // 3 숫자 #,##0
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +       // 4 숫자 #,##0.0
    '<xf numFmtId="0" fontId="1" fillId="3" borderId="3" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +             // 5 합계 글자
    '<xf numFmtId="164" fontId="1" fillId="3" borderId="3" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' + // 6 합계 #,##0
    '<xf numFmtId="165" fontId="1" fillId="3" borderId="3" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' + // 7 합계 #,##0.0
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +                                        // 8 글자(가운데)
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>' +                                  // 9 안내 글
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +                                                                           // 10 · 11 자리(안 씀)
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '<dxfs count="1"><dxf><fill><patternFill patternType="solid"><bgColor rgb="FFF5F7F9"/></patternFill></fill></dxf></dxfs></styleSheet>';

  /** 글자 칸 값 — 수식으로 읽히는 시작 글자(= + - @ 탭 CR)는 앞에 ' 를 붙여 실행을 막는다. */
  function safeText(v) {
    var s = String(v);
    return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  }
  function tableSheetName(s) {
    var t = String(s == null ? '' : s).replace(/[\[\]:*?\/\\]/g, '').replace(/^'+|'+$/g, '').slice(0, 31);
    return t || 'Sheet1';
  }
  /** 맑은 고딕 10pt 에서 글이 차지하는 폭(엑셀 열 폭 단위 ≈ 숫자 한 자). 한글 · 한자 ≈ 1.9, 빈칸 · 구두점 ≈ 0.6, 그 밖 ≈ 1.05. */
  function textW(s) {
    var w = 0, str = String(s == null ? '' : s);
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      w += c >= 0x1100 && (c <= 0x11ff || c >= 0x2e80) ? 1.9 : /[ .,:;·()\[\]'\-~\/|]/.test(str[i]) ? 0.6 : 1.05;
    }
    return w;
  }
  function numText(v, d1) {
    if (typeof v !== 'number' || !isFinite(v)) return '';
    if (v === 0) return '-';
    var s = Math.abs(v).toFixed(d1 ? 1 : 0).split('.');
    return (v < 0 ? '-' : '') + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (s[1] ? '.' + s[1] : '');
  }
  /** 머리 글 — 빈칸 없이 긴 「낱말(설명)」은 괄호 앞에서 줄을 바꾼다(엑셀이 「감가상각비(기본지 / 급액)」처럼 낱말 가운데서 꺾지 않게). */
  function headText(t) {
    var s = String(t == null ? '' : t);
    return textW(s) > 12 && /^[^\s(]+\([^)]+\)$/.test(s) ? s.replace('(', '\n(') : s;
  }
  /** 머리 · 바닥 글(인쇄) — & 는 엑셀 코드라 && 로. */
  function hfText(s) { return esc(String(s == null ? '' : s).replace(/&/g, '&&')); }
  /**
   * 표 한 장 xlsx. o = { sheet, cols:[{t, n?, d?, a?, min?}], rows:[[...]], total?:[...], note?:string, title?:string, sub?:string, fix?:number }
   *   t 머리 글 · n 숫자 칸 · d=1 소수 첫째 자리 · a:'c' 가운데(짧은 글 — 상태 · 아이디 · 일시 · 번호) · min 최소 폭(없으면 내용으로만)
   *   title/sub — 인쇄할 때 쪽 위 왼쪽(굵게)/오른쪽 · fix — 왼쪽에 고정할 칸 수(이름까지 — 옆으로 밀어도 보이게)
   * 1행 머리(고정 · 거름 단추) → 사람 줄 → 합계 줄 → 한 줄 띄고 안내 글(모든 칸을 합친 한 칸).
   */
  function table(o) {
    var cols = o.cols || [], rows = o.rows || [], r = 1, xml = '', last = Math.max(cols.length, 1), L = colName(last - 1);
    var firstNum = -1;
    cols.forEach(function (c, i) { if (c.n && firstNum < 0) firstNum = i; });
    var lab = o.total && firstNum > 1 ? firstNum : 1;                 // 합계 줄 「합계」가 차지할 칸 수(앞 글 칸 모두)
    // 열 폭 — 머리(두 줄까지 접힘) · 사람 줄 · 합계 줄 숫자 중 가장 긴 것 + 여백
    var widths = cols.map(function (c, i) {
      var ht = headText(c.t), hw = textW(c.t) * 1.08, w = ht !== c.t ? Math.max.apply(null, ht.split('\n').map(function (p) { return textW(p) * 1.08; }))
        : hw <= 9 ? hw : Math.max(hw / 2 + 1, 7);
      rows.concat(o.total ? [o.total] : []).forEach(function (row, k) {
        var v = row ? row[i] : null, isTot = o.total && k === rows.length;
        if (isTot && i < lab) return;
        var tw = c.n ? textW(numText(v, c.d === 1)) : (v == null ? 0 : textW(safeText(v)));
        if (isTot) tw *= 1.08;
        if (tw > w) w = tw;
      });
      // 여백(한 칸 띄움 + 테두리) + 15% — 엑셀 「자동 맞춤」만큼만 주면 폭 한 장으로 줄여 인쇄할 때 글이 잘리거나 #### 로 나옴(12/5 PDF 로 확인)
      w = w * 1.15 + (c.a === 'c' ? 2.4 : 3.2);
      return Math.round(Math.min(Math.max(w, c.min || 6, 6), 48) * 10) / 10;
    });
    function line(vals, head, tot) {
      var out = '<row r="' + r + '" ht="' + (head ? 30 : tot ? 22 : 20) + '" customHeight="1">';
      cols.forEach(function (c, i) {
        var v = vals ? vals[i] : null, st;
        if (head) st = 1;
        else if (tot && i < lab) st = 5;
        else if (c.n) st = (tot ? 6 : 3) + (c.d === 1 ? 1 : 0);
        else st = tot ? 5 : c.a === 'c' ? 8 : 2;
        if (head) out += cell(i, r, st, headText(c.t));
        else if (tot && i > 0 && i < lab) out += cell(i, r, st, null);
        else if (c.n && typeof v === 'number' && isFinite(v)) out += cell(i, r, st, v, { n: true });
        else if (v == null || v === '' || (c.n && typeof v === 'number')) out += cell(i, r, st, null);
        else out += cell(i, r, st, safeText(v));
      });
      xml += out + '</row>'; r++;
    }
    line(null, true);
    rows.forEach(function (row) { line(row, false, false); });
    var lastData = r - 1, merges = [];
    if (o.total) { if (lab > 1) merges.push('A' + r + ':' + colName(lab - 1) + r); line(o.total, false, true); }
    if (o.note != null && o.note !== '') {
      r++;                                                           // 한 줄 띄움
      var all = widths.reduce(function (s, w) { return s + w; }, 0), nl = Math.max(1, Math.ceil(textW(o.note) * 0.95 / Math.max(all - 2, 10)));
      xml += '<row r="' + r + '" ht="' + (nl * 15 + 5) + '" customHeight="1">' + cell(0, r, 9, o.note) + '</row>';
      if (last > 1) merges.push('A' + r + ':' + L + r);
      r++;
    }
    var colsXml = '<cols>' + widths.map(function (w, i) {
      return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>';
    }).join('') + '</cols>';
    var fix = o.fix > 0 && o.fix < last ? o.fix : 0;
    var pane = fix ? '<pane xSplit="' + fix + '" ySplit="1" topLeftCell="' + colName(fix) + '2" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight"/>'
      : '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/>';
    var fref = 'A1:' + L + Math.max(lastData, 1);
    var band = lastData >= 2 ? '<conditionalFormatting sqref="A2:' + L + lastData + '"><cfRule type="expression" dxfId="0" priority="1"><formula>MOD(ROW(),2)=1</formula></cfRule></conditionalFormatting>' : '';
    var hf = '<headerFooter><oddHeader>' + (o.title ? '&amp;L&amp;"-,Bold"&amp;11' + hfText(o.title) : '') + (o.sub ? '&amp;R&amp;9' + hfText(o.sub) : '') +
      '</oddHeader><oddFooter>&amp;C&amp;9&amp;P / &amp;N</oddFooter></headerFooter>';
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:' + L + (r - 1) + '"/>' +
      '<sheetViews><sheetView workbookViewId="0">' + pane + '</sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="20" customHeight="1"/>' + colsXml + '<sheetData>' + xml + '</sheetData>' +
      '<autoFilter ref="' + fref + '"/>' +
      (merges.length ? '<mergeCells count="' + merges.length + '">' + merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' : '') +
      band +
      '<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.7" bottom="0.6" header="0.3" footer="0.3"/>' +
      '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' + hf +
      '<ignoredErrors><ignoredError sqref="A1:' + L + (r - 1) + '" numberStoredAsText="1"/></ignoredErrors></worksheet>';
    var sn = tableSheetName(o.sheet), q = "'" + sn.replace(/'/g, "''") + "'";
    var wb = WORKBOOK.replace('name="운행기록"', 'name="' + esc(sn) + '"').replace('</sheets>', '</sheets><definedNames>' +
      '<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">' + esc(q + '!$A$1:$' + L + '$' + Math.max(lastData, 1)) + '</definedName>' +
      '<definedName name="_xlnm.Print_Titles" localSheetId="0">' + esc(q + '!$1:$1') + '</definedName></definedNames>');
    return zip([
      { name: '[Content_Types].xml', data: CONTENT_TYPES },
      { name: '_rels/.rels', data: RELS },
      { name: 'xl/workbook.xml', data: wb },
      { name: 'xl/_rels/workbook.xml.rels', data: WORKBOOK_RELS },
      { name: 'xl/styles.xml', data: T_STYLES },
      { name: 'xl/worksheets/sheet1.xml', data: sheet }
    ]);
  }

  /**
   * 문서 엑셀(build(o)) G9 「기본지급액(원)」 칸이 엑셀에서 낼 값(합계 엑셀 감가상각비, 2026-12-04). buildSheetXml 의 G9 갈래와 같은 셈:
   *   C9 = 운행 줄 I(= H − G, 역행이면 음수 그대로)의 합 · 넘긴 km(bp.carryKm)면 MAX(0, 계단(C9 + C10) − G10) · 2차 합산(bp.kind 'dec')이면 값 0 · 그 밖은 계단(C9).
   *   근거자료 줄(orphans)은 I 칸이 비어 km 에 안 든다. G9 수식을 바꾸면 여기도 같이 바꾼다(test/sum-xlsx.test.js 가 바이트의 수식 꼴과 함께 본다).
   */
  function g9(o) {
    var step = function (k) { return k <= 499 ? 0 : k <= 999 ? 70000 : k <= 1499 ? 90000 : k <= 1999 ? 110000 : k <= 2499 ? 130000 : 150000; };
    var km = ((o && o.rows) || []).reduce(function (s, t) { return s + ((Number(t.odoE) || 0) - (Number(t.odoS) || 0)); }, 0);
    var bp = o && o.bp && typeof o.bp === 'object' ? o.bp : null;
    if (bp && bp.carryKm != null) return Math.max(0, step(km + (Number(bp.carryKm) || 0)) - (Number(bp.paid) || 0));
    if (bp && bp.kind === 'dec') return 0;
    return step(km);
  }

  global.Xlsx = { build: build, buildSheetXml: buildSheetXml, zip: zip, colName: colName, esc: esc, table: table, g9: g9 };
})(window);
