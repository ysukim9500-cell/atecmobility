/* ═══════════════════════════════════════════════════════════════════════════
   drv-quick-mail.js — 퀵 사용내역: 결재 완료 메일 (2026-12-30, 설계 docs/quick/MAIL.md)
     「결재 완료 문서」(ka_final)에 띠 하나 — 지금 어떤 상태인지 · [메일 설정] · [메일 보내기], 그리고 창 하나를 두 쓰임으로(설정만 저장 · 보내기).
   · 앞쪽 M 은 화면 없이 도는 셈 — node 시험(test/quick-mail.test.mjs)이 그대로 부른다. 뒤쪽이 화면.
   · 담당자 화면(drv-quick-adm.js)은 K.mail.strip(보기) 한 줄로 부른다. 이 파일이 없으면 띠만 없다.
   · 서버 함수 셋만 쓴다 — quickmail_state(읽기) · quickmail_prefs_set · quickmail_send_docs. 보낼 수 있는지는 서버가 다시 본다.
   · 진짜 메일이 나간다 — 창을 열 때 열쇠를 하나 만들어, 같은 창에서 몇 번을 누르든 · 답을 못 받아 다시 누르든 한 통만 간다.
     적다 만 주소가 누르는 순간 들어갔으면 그 번은 보내지 않는다 — 넣은 것을 보여 주고 한 번 더 눌러야 간다.
   · 받는 분 · 참조 · 제목 · 내용은 [저장]과 그 달 첫 보내기에서만 저장된다 — 다시 보내며 고친 것은 그 메일에만 쓰인다.
   · 첨부는 이 화면이 만든다 — 결재 완료 문서마다 PDF 하나씩(글꼴만 줄인다)과 엑셀 하나. 받는 분이 볼 파일 이름은 서버가 짓는다(하나씩 받을 때와 같은 이름).
   · 적는 동안 화면이 움직이지 않는다 — 찾은 사람은 떠 있는 목록에, 알림은 이름표 줄 오른쪽과 아래 줄의 정해진 자리에. 띠 높이가 바뀔 일이면 찾기 칸을 떠난 뒤에.
   줄 끝은 LF.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ══════════════════ 셈(화면 없이) ══════════════════ */
  // 주소 꼴 · 길이 · 사람 수(한쪽 MAX · 회사 밖이 섞이면 모두 합쳐 OUT) · 글 길이 · 첨부 크기(CAP)와 문서 수(DOCS) — 서버(quickmail_addrs · quickmail_text · quickmail_send_docs)와 같은 값(시험이 견준다)
  var ADDR = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/, LONG = 80, MAX = 10, OUT = 20, SUBJ = 100, BODY = 2000, CAP = 12582912, DOCS = 60;
  function trim(s) { return String(s == null ? '' : s).trim(); }
  function clean(v) { v = trim(v).replace(/^mailto:/i, '').replace(/\.+$/, '').toLowerCase(); return ADDR.test(v) && v.length <= LONG ? v : ''; }
  /** 적거나 붙여 넣은 글에서 주소만 — 쉼표 · 세미콜론 · 줄바꿈 · 「이름 <주소>」. 이름만 있으면 둘 다 빈 목록(찾는 글이다). */
  function split(text) {
    var out = { ok: [], bad: [] };
    (String(text == null ? '' : text).match(/[^\s<>,;"'()]*@[^\s<>,;"'()]*/g) || []).forEach(function (w) {
      var a = clean(w), L = a ? out.ok : out.bad;
      if (L.indexOf(a || w) < 0) L.push(a || w);
    });
    return out;
  }
  /** 적은 글(소문자)과 얼마나 맞는 분인가 — 0 이름이나 주소가 그대로 · 1 그 글로 시작 · 2 글이 들어 있을 뿐. 조직도에 없는 주소를 다 적은 것(typed)은 그 글로 시작하는 분 다음 — 「…@회사.co」 에서 엔터를 눌러도 그분이다. */
  function near(o, q) {
    var v = [o.a, trim(o.name).toLowerCase()].filter(Boolean);
    return o.typed ? 1.5 : v.indexOf(q) >= 0 ? 0 : v.some(function (x) { return x.indexOf(q) === 0; }) ? 1 : 2;
  }
  /** 지금 누르면 누구에게 가는가 — 넣은 분에 적다 만 주소까지(tx = 두 칸에 적힌 글). 틀린 주소가 섞였으면 누를 때 멈추니 세지 않는다. */
  function soon(o, tx) {
    var r = { to: o.to.slice(), cc: o.cc.slice() };
    ['to', 'cc'].forEach(function (k) {
      var sp = split(tx[k]);
      if (!sp.bad.length) sp.ok.forEach(function (a) { if (r.to.indexOf(a) < 0 && r.cc.indexOf(a) < 0 && r[k].length < MAX) r[k].push(a); });
    });
    return r;
  }
  function rank(r) { var n = r && r.sort != null && r.sort !== '' ? Number(r.sort) : NaN; return isFinite(n) ? n : 1e9; }
  /** 조직도 줄의 자리 — 「팀 파트 직책」 */
  function pathOf(r) { return [r.team || r.division, r.unit, r.role || r.rank].map(trim).filter(Boolean).join(' '); }
  /** 주소 → 누구인가 { addr, name, path, known 조직도에 있음, out 회사 밖 } */
  function who(a, org, domains) {
    var o = (org || []).filter(function (r) { return r && r.active !== false && trim(r.email).toLowerCase() === a; }).sort(function (x, y) { return rank(x) - rank(y) || x.id - y.id; })[0];
    return { addr: a, name: o ? trim(o.name) : '', path: o ? pathOf(o) : '', known: !!o, out: !o && (domains || []).indexOf(a.slice(a.indexOf('@') + 1)) < 0 };
  }
  /** 보낼 수 있는가 — 맡긴 퀵이 모두 결재 완료이고 안 정한 퀵이 없을 때. left = 남은 것(화면 위 숫자와 같은 셈: 회수한 분과 아직 안 올린 분은 한 번만). */
  function gate(o) {
    var n = {}, late = {}, left = [];
    (o.docs || []).forEach(function (a) {
      var k = a.status === 'rejected' && (a.steps || []).some(function (s) { return s.reopened_by; }) ? 'fix' : a.status;      // 「정정 열기」로 다시 연 문서
      n[k] = (n[k] || 0) + 1; if (k === 'withdrawn') late[a.username] = 1;
    });
    (o.pre || []).forEach(function (x) { late[(x.w && x.w.username) || 'o:' + (x.w && x.w.id)] = 1; });
    late = Object.keys(late).length;
    if (n.submitted) left.push('결재 중 ' + n.submitted + '건');
    if (n.rejected) left.push('반려 ' + n.rejected + '건');
    if (n.fix) left.push('정정 중 ' + n.fix + '건');
    if (late) left.push('상신 전 ' + late + '명');
    if (o.free) left.push('맡길 분을 정해야 할 퀵 ' + o.free + '건');
    return { ok: !!n.approved && !left.length, done: n.approved || 0, left: left };
  }
  function approved(docs) { return (docs || []).filter(function (a) { return a.status === 'approved'; }); }
  /** 붙일 문서 — 결재 완료만, 조직도 차례. 같은 분의 추가 문서는 앞 문서 바로 뒤. */
  function order(docs, org) {
    var at = {};
    (org || []).forEach(function (r) { if (r.active === false || !r.username) return; var s = rank(r); if (at[r.username] == null || s < at[r.username]) at[r.username] = s; });
    var k = function (a) { return at[a.username] == null ? 2e9 : at[a.username]; };
    return approved(docs).sort(function (x, y) {
      return k(x) - k(y) || (x.username === y.username ? (Number(x.seq) || 1) - (Number(y.seq) || 1) || x.id - y.id : String(x.username) < String(y.username) ? -1 : 1);
    });
  }
  /** 엑셀에 담을 줄 — 결재 완료 문서에 든 줄만. */
  function keep(items, docs) { var ok = {}; approved(docs).forEach(function (a) { ok[a.id] = 1; }); return (items || []).filter(function (it) { return it.approval_id != null && ok[it.approval_id] === 1; }); }
  function sum(L) { return { n: L.length, supply: L.reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0) }; }
  function corp(L) { var n = {}, best = ''; L.forEach(function (it) { var k = trim(it.corp).replace(/\s+/g, ' '); if (!k || k === '-') return; n[k] = (n[k] || 0) + 1; if (!best || n[k] > n[best]) best = k; }); return best; }
  /** 엑셀 — 담당자 화면의 한 달 엑셀과 같은 모양(quick-sheet.js). o = { cycle, d0, d1, rows, who(줄) → { name, div, path }, text(줄) } */
  function book(o, S, X) {
    return S.monthBytes({ cycle: o.cycle, d0: o.d0, d1: o.d1, corp: corp(o.rows), rows: o.rows.map(function (it) {
      var w = o.who(it) || {};
      return Object.assign({}, it, { owner: w.name || '', div: w.div || '', team: w.path || '', st: '결재 완료', purpose: o.text(it) });
    }) }, X);
  }
  /* 문서마다 글꼴 둘(1.5MB)이 통째로 들어 있어 그대로 하나씩 붙이면 여덟 분에 12MB 가 넘는다 — 그 문서가 쓴 글자만 남기고 나머지 글자의 모양을 비운다.
     글자 번호 · 폭 · 그리는 명령은 그대로라 화면과 종이에서 점 하나까지 같고 글자 복사도 된다. 모르는 꼴이 하나라도 있으면 손대지 않고 받은 그대로 돌려준다. */
  function thin(bytes, P) {
    return P.PDFDocument.load(bytes, { updateMetadata: false }).then(function (d) {
      var ctx = d.context, N = P.PDFName.of, fonts = new Map(), files = new Map(), is = function (o, k, v) { return o.get(N(k)) === N(v); };
      ctx.enumerateIndirectObjects().forEach(function (e) {
        var o = e[1], k, fd, file;
        if (o instanceof P.PDFStream) { if (is(o.dict, 'Subtype', 'Form')) odd(); return; }      // 쪽 말고 다른 데서도 글을 쓴다
        if (!(o instanceof P.PDFDict) || !is(o, 'Type', 'Font') || is(o, 'Subtype', 'CIDFontType2')) return;
        k = ctx.lookup(o.lookup(N('DescendantFonts'), P.PDFArray).get(0), P.PDFDict); fd = k.lookup(N('FontDescriptor'), P.PDFDict); file = fd.get(N('FontFile2'));
        if (!is(o, 'Subtype', 'Type0') || !is(o, 'Encoding', 'Identity-H') || !is(k, 'Subtype', 'CIDFontType2') || !is(k, 'CIDToGIDMap', 'Identity') || !(file instanceof P.PDFRef) || files.has(file)) odd();      // 글에 적힌 두 바이트가 곧 글자 번호이고, 글꼴마다 제 파일이 있는 꼴만
        files.set(file, 1);
        fonts.set(o, { dicts: [[o, 'BaseFont'], [k, 'BaseFont'], [fd, 'FontName']], file: file, uni: o.get(N('ToUnicode')), ids: { 0: 1 } });
      });
      if (!fonts.size) return null;
      d.getPages().forEach(function (p) {
        var c = p.node.Contents(), R = p.node.Resources(), now = null, back = [], arg = [];
        (c instanceof P.PDFArray ? c.asArray() : [c]).map(function (o) { return text(raw(ctx.lookup(o))); }).join('\n').replace(/\/[^\s\/<>[\]()%{}]*|<[0-9A-Fa-f\s]*>|[^\s\/<>[\]()%{}]+|\S/g, function (w) {
          if (/^([()<>%{}]|BI|'|")$/.test(w)) odd();
          if (/^[\/<[\]\d.+-]/.test(w)) { arg.push(w); return ''; }
          if (w === 'q') back.push(now);
          else if (w === 'Q') now = back.pop();
          else if (w === 'Tf') { now = fonts.get(R.lookup(N('Font'), P.PDFDict).lookup(N(arg[arg.length - 2].slice(1)))); if (!now) odd(); }
          else if (w === 'Tj' || w === 'TJ') arg.forEach(function (h) {
            if (h.charAt(0) !== '<') return;
            h = h.replace(/[<>\s]/g, ''); if (h.length % 4) odd();
            for (var i = 0; i < h.length; i += 4) now.ids[parseInt(h.substr(i, 4), 16)] = 1;
          });
          arg = []; return '';
        });
      });
      fonts.forEach(function (f) {
        var b = bare(raw(ctx.lookup(f.file)), f.ids);
        ctx.assign(f.file, ctx.flateStream(b.bytes, { Length1: b.bytes.length }));
        if (f.uni instanceof P.PDFRef) ctx.assign(f.uni, ctx.flateStream(chars(text(raw(ctx.lookup(f.uni))), f.ids)));
        f.dicts.forEach(function (x) { x[0].set(N(x[1]), N(b.tag + '+' + x[0].get(N(x[1])).asString().slice(1))); });      // 줄인 글꼴이라는 표시 — 받은 분이 문서를 합쳐도 이름이 같은 글꼴과 섞이지 않는다
      });
      return d.save();
    }).then(function (b) { return b && b.length < bytes.length ? b : bytes; }, function () { return bytes; });
    function odd() { throw new Error('모르는 꼴'); }
    function raw(o) { if (!(o instanceof P.PDFRawStream)) odd(); return P.decodePDFRawStream(o).decode(); }
    function text(b) { for (var s = '', i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return s; }
  }
  /** 글꼴 파일(트루타입)에서 쓴 글자의 모양만 남긴다 — 글자 수 · 번호 · 폭은 그대로이고 안 쓴 글자는 빈 글자. 합성 글자의 조각은 끝까지 따라가 남긴다. 답 { bytes, tag 여섯 글자 표시 } */
  function bare(f, ids) {
    var dv = function (b) { return new DataView(b.buffer, b.byteOffset, b.byteLength); }, up = function (n) { return (n + 3) & ~3; }, v = dv(f), T = {}, i, g, p, w, n;
    for (i = 0; i < v.getUint16(4); i++) { p = 12 + i * 16; T[String.fromCharCode(f[p], f[p + 1], f[p + 2], f[p + 3])] = f.subarray(v.getUint32(p + 8), v.getUint32(p + 8) + v.getUint32(p + 12)); }
    var big = dv(T.head).getInt16(50), all = dv(T.maxp).getUint16(4), L = dv(T.loca), G = dv(T.glyf), at = function (g) { return big ? L.getUint32(g * 4) : L.getUint16(g * 2) * 2; };
    var keep = {}, todo = Object.keys(ids).map(Number), size = 0;
    while (todo.length) {
      g = todo.pop(); if (keep[g]) continue;
      if (g >= all) throw new Error('없는 글자');
      keep[g] = 1; p = at(g); size += up(at(g + 1) - p);
      if (at(g + 1) > p && G.getInt16(p) < 0) for (p += 10, w = 32; w & 32;) { w = G.getUint16(p); todo.push(G.getUint16(p + 2)); p += 4 + (w & 1 ? 4 : 2) + (w & 8 ? 2 : w & 64 ? 4 : w & 128 ? 8 : 0); }
    }
    var glyf = new Uint8Array(size), loca = new Uint8Array(T.loca.length), l = dv(loca);
    for (g = p = 0; g <= all; g++) {
      if (big) l.setUint32(g * 4, p); else l.setUint16(g * 2, p / 2);
      if (keep[g]) { glyf.set(T.glyf.subarray(at(g), at(g + 1)), p); p += up(at(g + 1) - at(g)); }
    }
    T.glyf = glyf; T.loca = loca; T.head = T.head.slice(); dv(T.head).setUint32(8, 0);
    var K = ['cvt ', 'fpgm', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'prep'].filter(function (k) { return T[k]; }), out, o, head, sum = function (at, n) { for (var s = 0, i = 0; i < n; i += 4) s = (s + o.getUint32(at + i)) >>> 0; return s; };
    p = 12 + K.length * 16; out = new Uint8Array(K.reduce(function (s, k) { return s + up(T[k].length); }, p)); o = dv(out); n = Math.floor(Math.log2(K.length));
    o.setUint32(0, v.getUint32(0)); o.setUint16(4, K.length); o.setUint16(6, 16 << n); o.setUint16(8, n); o.setUint16(10, K.length * 16 - (16 << n));
    K.forEach(function (k, i) {
      var r = 12 + i * 16;
      for (var j = 0; j < 4; j++) out[r + j] = k.charCodeAt(j);
      out.set(T[k], p); o.setUint32(r + 4, sum(p, T[k].length)); o.setUint32(r + 8, p); o.setUint32(r + 12, T[k].length);
      if (k === 'head') head = p; p += up(T[k].length);
    });
    n = (0xB1B0AFBA - sum(0, out.length)) >>> 0; o.setUint32(head + 8, n);
    for (var tag = ''; tag.length < 6; n = Math.floor(n / 26)) tag += String.fromCharCode(65 + n % 26);
    return { bytes: out, tag: tag };
  }
  /** 글자표(글자 번호 → 글자, 복사할 때 쓴다)에서 쓴 글자의 줄만 — 한 묶음은 100줄까지. 아는 꼴이 아니면 그대로 */
  function chars(s, ids) {
    var a = s.indexOf(' beginbfchar\n'), z = s.lastIndexOf('endbfchar\n'), i, L, out = '';
    if (a < 0 || z < a || s.indexOf('beginbfrange') >= 0) return s;
    L = s.slice(a + 13, z).split('\n').filter(function (x) { return x.charAt(0) === '<' && ids[parseInt(x.slice(1, 5), 16)]; });
    for (i = 0; i < L.length; i += 100) out += Math.min(100, L.length - i) + ' beginbfchar\n' + L.slice(i, i + 100).join('\n') + '\nendbfchar\n';
    return s.slice(0, s.lastIndexOf('\n', a) + 1) + out + s.slice(z + 10);
  }
  function b64(b) { var s = []; for (var i = 0; i < b.length; i += 24576) s.push(btoa(String.fromCharCode.apply(null, b.subarray(i, i + 24576)))); return s.join(''); }      // 24576 = 3의 배수 — 끊은 자리에 채움 글자가 안 생긴다
  function key() { var a = new Uint8Array(16), s = 'm-'; globalThis.crypto.getRandomValues(a); for (var i = 0; i < a.length; i++) s += (a[i] + 256).toString(16).slice(1); return s; }
  function size(n) { return n < 1000 * 1024 ? Math.max(1, Math.round(n / 1024)) + 'KB' : (n / 1048576).toFixed(1).replace(/\.0$/, '') + 'MB'; }
  /** 서버 시각 → 한국 때 「12.30 (수) 09:05」 */
  function when(iso) {
    var v = Date.parse(iso || ''), d = new Date(v + 9 * 3600000), two = function (n) { return ('0' + n).slice(-2); };
    return isFinite(v) ? (d.getUTCMonth() + 1) + '.' + two(d.getUTCDate()) + ' (' + '일월화수목금토'.charAt(d.getUTCDay()) + ') ' + two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) : '';
  }
  function base(cyc) { return '퀵_사용내역_' + cyc + '_결재완료'; }      // 엑셀 이름 — 받는 분이 보는 이름은 서버가 같은 말로 붙인다
  /** 서버의 답을 믿을 수 있는 꼴로(빈 목록 · 숫자) */
  function tidy(j) {
    j = j || {};
    var p = j.prefs || {}, me = j.me || {}, L = j.last, n = function (v) { return Number(v) || 0; }, list = function (v) { return Array.isArray(v) ? v.filter(Boolean).map(String) : []; };
    return { docs: n(j.docs), n: n(j.n), supply: n(j.supply), claim: n(j.claim), left: n(j.left), fp: String(j.fp || ''), people: Array.isArray(j.people) ? j.people : [], me: { name: trim(me.name), email: trim(me.email) }, domains: list(j.domains),
      prefs: prefs(p), last: L ? Object.assign({}, L, { id: n(L.id), to: list(L.to), cc: list(L.cc), refused: list(L.refused), tries: n(L.tries), stale: n(L.stale) }) : null };
    function prefs(v) { return { to: list(v.to), cc: list(v.cc), subject: String(v.subject || ''), body: String(v.body || '') }; }
  }
  /** 오류 → 우리말 한 줄(끝 마침표 없음). 모르는 것은 other(본체의 K.say) */
  function say(e, other) {
    var m = String((e && e.message) || ''), d = String((e && e.detail) || '');
    var T = {
      NOT_ALLOWED: '퀵 담당자만 할 수 있어요', QUICK_BAD_CYCLE: '기간이 올바르지 않아요', MAIL_BAD_ADDR: '메일 주소를 확인해 주세요' + (d ? ': ' + d : ''),
      MAIL_TOO_MANY: d === 'out' ? '회사 밖 주소가 있으면 모두 합쳐 ' + OUT + '명까지 보낼 수 있어요' : (d === 'cc' ? '참조는 ' : '받는 분은 ') + MAX + '명까지 넣을 수 있어요', MAIL_TEXT: d === 'body' ? '내용은 2,000자까지 적을 수 있어요' : '제목은 1자부터 ' + SUBJ + '자까지 적어 주세요',
      MAIL_NO_TO: '받는 분을 한 명 이상 넣어 주세요', MAIL_NO_SENDER: '조직도에 보내는 분의 회사 메일이 없어요. 조직도에 넣은 뒤 다시 해 주세요',
      MAIL_NOT_DONE: '아직 결재가 끝나지 않은 퀵이 있어요' + (Number(d) > 0 ? '(' + d + '건)' : ''), STALE_DATA: '그 사이 바뀐 것이 있어요. 다시 확인해 주세요',
      MAIL_BUSY: '앞서 보낸 메일이 아직 가고 있어요. 끝난 뒤 다시 해 주세요', MAIL_SEEN: '그 사이 다른 창에서 메일을 보냈어요. 보낸 기록을 확인해 주세요', MAIL_BAD_KEY: '화면을 새로 고친 뒤 다시 해 주세요',
      MAIL_FILES: d === 'size' ? '첨부가 12MB를 넘어 보낼 수 없어요' : d === 'count' ? '문서가 ' + DOCS + '건을 넘어 한 번에 보낼 수 없어요. 문서를 직접 내려받아 나눠 보내 주세요' : d === 'docs' ? '첨부할 문서가 지금 결재 완료 문서와 맞지 않아요. 창을 닫고 다시 해 주세요' : '첨부할 ' + (d === 'xlsx' ? '엑셀이' : 'PDF가') + ' 온전하지 않아요. 창을 닫고 다시 해 주세요'
    };
    return T[m] || (other ? other(e) : '잠시 후 다시 해 주세요');
  }
  /* ── 띠의 글 ── */
  function call(a, org) { var w = who(a, org); return w.name ? w.name + ' 님' : a; }
  function some(L, org) { return call(L[0], org) + (L.length > 1 ? ' 외 ' + (L.length - 1) + '명' : ''); }
  /** 보내는 분(me)이 저절로 참조에 들어가는가 — 받는 분 · 참조에 없을 때. 넣는 것은 서버가 하고, 화면은 그대로 보여 준다. */
  function auto(o, me) { return !!me.email && o.to.indexOf(me.email) < 0 && o.cc.indexOf(me.email) < 0; }
  function pair(to, cc, org) { return (to.length ? '받는 분 ' + some(to, org) : '') + (cc.length ? (to.length ? ' · ' : '') + '참조 ' + some(cc, org) : ''); }
  /** 띠에 보일 것 — o = { gate, st(tidy 한 것 · 아직이면 null), err, org }. 답 { chip{t,cls}|null, text, sub, warn, tone, btn, pri, off, busy, retry }. pri = 지금 할 일이라 눈에 띄게(탈 없이 보낸 뒤의 「다시 보내기」는 아니다) */
  function view(o) {
    var g = o.gate, s = o.st, L = s && s.last, left = g.left.join(' · '), v = { chip: null, text: '', sub: '', warn: '', tone: '', btn: '메일 보내기', pri: true, off: !g.ok, busy: false, retry: false };
    if (!L) {
      v.text = g.ok ? '결재가 모두 끝나 보낼 수 있어요.' : '모두 결재 완료되면 보낼 수 있어요.';
      if (!g.ok) v.sub = left ? '남은 것은 ' + left + '이에요.' : '결재가 끝난 문서가 아직 없어요.';
      else if (s) v.sub = s.prefs.to.length ? pair(s.prefs.to, auto(s.prefs, s.me) ? s.prefs.cc.concat(s.me.email) : s.prefs.cc, o.org) : '받는 분을 아직 정하지 않았어요.';
      if (s) v.chip = { t: '보내기 전', cls: 'dim' };
      else { v.off = true; if (o.err) { v.retry = true; if (g.ok) v.text = '메일 상태를 불러오지 못했어요.'; } }
      return v;
    }
    var bad = L.state === 'failed', huh = bad && L.why === 'unsure', rem = '남은 것(' + (left || '결재 완료 문서') + ')이 ', again = (g.ok ? '' : rem + '끝나면 ') + '다시 보내 주세요.', tell = ' 계속 안 되면 시스템 관리자에게 알려 주세요.';
    v.busy = L.state === 'sending'; v.off = v.busy || !g.ok;
    v.chip = v.busy ? { t: '보내는 중', cls: 'warn' } : huh ? { t: '확인 필요', cls: 'warn' } : bad ? { t: '못 보냄', cls: 'bad' } : { t: '보냄', cls: 'ok' };
    v.text = when(L.at) + ' · ' + trim(L.name); v.sub = pair(L.to, L.cc, o.org);
    if (!v.busy) v.btn = '다시 보내기';
    if (v.busy) { v.warn = L.tries > 0 ? '한 번에 가지 않아 다시 보내고 있어요.' : ''; v.tone = v.warn ? 'warn' : ''; }
    else if (huh) { v.warn = '갔는지 알 수 없어요. 본인 메일함에 왔는지 보고, 안 왔으면 ' + (g.ok ? '' : rem + '끝난 뒤 ') + '다시 보내 주세요.'; v.tone = 'warn'; }
    else if (L.refused && L.refused.length) {                            // busy = 잠깐 받지 않음(주소 탓이 아니다) · mixed = 까닭이 여럿이거나 메일함이 참 · 그 밖은 없는 주소
      v.warn = (L.why === 'busy' ? '잠깐 ' : '') + '받지 못한 주소가 있어요: ' + L.refused.map(function (a) { var w = who(a, o.org); return w.name ? w.name + ' 님(' + a + ')' : a; }).join(', ') + '. ' +
        (L.why === 'busy' ? (g.ok ? '조금 뒤 ' : '') + again : L.why === 'mixed' ? '주소를 확인하고' + (g.ok ? ' ' : ', ') + again + tell : (g.ok ? '주소를 고쳐 ' : '주소를 고치고, ') + again + (s.prefs.to.concat(s.prefs.cc).some(function (a) { return L.refused.indexOf(a) >= 0; }) ? ' 메일 설정에서도 고쳐 주세요.' : ''));
      v.tone = 'bad';
    } else if (bad) {
      v.warn = L.why === 'size' ? '메일이 너무 커서 받는 쪽 메일 서버가 받지 않았어요. 문서를 직접 내려받아 나눠 보내 주세요.'
        : L.why === 'cap' ? '오늘 회사 밖으로 보낼 수 있는 수가 찼어요. ' + (g.ok ? '내일 ' : '') + again : L.why === 'files' ? '첨부가 없어져서 보내지 않았어요. ' + again
        : ({ late: '하루가 지나도록 보내지 못해 그만두었어요. ', net: '메일 서버에 연결하지 못했어요. ', no: '메일 서버가 받지 않았어요. ' }[L.why] || '메일을 보내지 못했어요. ') + again + tell;
      v.tone = 'bad';
    } else if (L.stale) { v.warn = '보낸 뒤 결재 완료 문서 ' + L.stale + '건이 바뀌었어요. ' + again; v.tone = 'warn'; }
    else if (!g.ok) v.warn = left ? '남은 것은 ' + left + '이에요. 모두 끝나면 다시 보낼 수 있어요.' : '결재가 끝난 문서가 지금은 없어요.';      // 탈 없이 보냈는데 새 일이 생겨 단추만 잠겼다 — 까닭만
    v.pri = v.busy || !!v.tone;
    return v;
  }
  var M = { ADDR: ADDR, LONG: LONG, MAX: MAX, OUT: OUT, SUBJ: SUBJ, BODY: BODY, CAP: CAP, DOCS: DOCS, clean: clean, split: split, near: near, soon: soon, who: who, pathOf: pathOf, gate: gate, order: order, keep: keep, sum: sum, corp: corp, book: book, thin: thin,
    b64: b64, key: key, size: size, when: when, base: base, tidy: tidy, say: say, view: view };
  if (typeof module === 'object' && module.exports) { module.exports = M; return; }

  /* ══════════════════ 화면 ══════════════════ */
  (window.DrvExtQ = window.DrvExtQ || []).push(function (C) {
    var K = C.quick;
    if (!K) return {};                                                   // 바탕이 없으면 붙이지 않는다(까닭은 담당자 화면이 적는다)
    var R = K.rules, QM = window.QuickMotion || null, $ = C.$, esc = C.esc, ic = C.ic, n0 = C.n0, won = C.won;
    function cyc() { return C.state().CYCKEY; }
    function here() { return C.state().VIEW === 'ka_final'; }
    function mgr() { return (K.mine() || {}).manager === true; }
    function org() { return C.state().ORG || []; }
    /** 문장마다 통째로 줄이 바뀌게 — 「한 번 / 더」처럼 문장 가운데가 꺾이지 않게 */
    function ln(t) { return String(t).split(/\. (?=\S)/).map(function (s, i, L) { return '<span class="kqm-ln">' + esc(s + (i < L.length - 1 ? '.' : '')) + '</span>'; }).join(' '); }
    function set(el, html) { if (el && el.__h !== html) { el.innerHTML = html; el.__h = html; } }       // 같은 글이면 건드리지 않는다

    /* ── 서버 ── */
    var OFF = false;                 // 서버에 이 기능이 없다(옛 서버) — 띠를 그리지 않는다
    var WHO = '', ST = {};           // 달마다 받아 둔 상태 { s, err, seq, at, sig, wait } · 받은 사람
    function box(c) {
      var u = C.myName();
      if (u !== WHO) { WHO = u; ST = {}; }                               // 다른 분으로 로그인하면 앞사람이 받은 것을 버린다
      return ST[c] || (ST[c] = { s: null, err: false, seq: 0, at: 0, sig: '', wait: null });
    }
    /** 부르기 — ms 안에 답이 없으면 끊는다(status 없음 = 답을 못 들음). 읽기는 GET 이라야 본체가 「저장하는 중」으로 세지 않는다. */
    function ask(path, opt, ms) {
      return new Promise(function (ok, no) {
        var ac = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { no({ message: 'TIMEOUT' }); if (ac) ac.abort(); }, ms);
        C.apiRetry(path, Object.assign({ cache: 'no-store' }, ac ? { signal: ac.signal } : {}, opt)).then(function (r) {
          return r.text().then(function (t) {
            var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { }
            if (r.ok) ok(j); else no({ status: r.status, message: String((j && (j.message || j.error)) || 'HTTP ' + r.status), detail: (j && (j.details || j.detail)) || '' });
          });
        }).then(function () { clearTimeout(tm); }, function (e) { clearTimeout(tm); no({ message: String((e && e.message) || e) }); });
      });
    }
    function post(fn, body, ms) { return ask('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(body) }, ms); }
    /** 그 달 상태를 받아 띠를 고친다. 늦게 떠난 받기가 이긴다. */
    function load(c) {
      var x = box(c), n = ++x.seq, u = WHO, was = x.s && x.s.last;
      x.at = Date.now();
      return (x.wait = ask('/rest/v1/rpc/quickmail_state?p_cycle=' + encodeURIComponent(c), null, 20000).then(function (j) {
        if (n !== x.seq || u !== WHO) return;
        x.s = tidy(j); x.err = false; told(was, x.s.last);
      }, function (e) {
        if (n !== x.seq || u !== WHO) return;
        if (e.status === 404) OFF = true; else x.err = true;
      }).then(function () { if (n === x.seq) { x.wait = null; paint(); } return x; }));
    }
    var MINE = {};                   // 이 창에서 보낸 것 — 다 가면 알려 준다
    function told(a, b) {
      if (!a || !b || a.id !== b.id || a.state !== 'sending' || b.state === 'sending' || !MINE[b.id]) return;
      delete MINE[b.id];
      if (b.state === 'sent' && !b.refused.length) C.toast('메일을 보냈어요.');
      else C.toast(b.state === 'sent' ? '메일을 보냈지만 받지 못한 주소가 있어요.' : b.why === 'unsure' ? '메일이 갔는지 알 수 없어요. 본인 메일함을 확인해 주세요.' : '메일을 보내지 못했어요. 까닭을 확인해 주세요.', true);
    }

    /* ── 띠 ── */
    var LOOK = null, PT = 0, PN = 0;      // LOOK() → { docs 그 달 문서 모두, pre 아직 문서에 안 든 분, free 맡길 분을 정해야 할 퀵, skip 안 맡겨도 되는 퀵(다른 부서 · 소속 모름), pdf(문서 번호) }
    function now(c) { var x = box(c); return view({ gate: gate(LOOK()), st: x.s, err: x.err, org: org() }); }
    function parts(v) {
      return { chip: v.chip ? '<span class="st ' + v.chip.cls + '">' + esc(v.chip.t) + '</span>' : '',
        tx: '<span>' + esc(v.text) + '</span>' + (v.sub ? ' <span' + (/\.$/.test(v.text) ? '' : ' class="d"') + '>' + esc(v.sub) + '</span>' : '') + (v.retry ? ' <button type="button" class="kqm-re" data-kqmre>다시 불러오기</button>' : ''),
        wn: v.warn ? '<div class="' + v.tone + '">' + ln(v.warn) + '</div>' : '' };
    }
    /** 담당자에게만. 상태는 그린 뒤에 받아 글만 바꾼다(다시 그리지 않는다). */
    function strip(look) {
      if (OFF || !mgr()) return '';
      css(); LOOK = look;
      var c = cyc(), x = box(c), v = now(c), p = parts(v), sig = look().docs.map(function (a) { return a.id + a.status + a.closed_at; }).sort().join();
      if (!x.wait && (x.sig !== sig || Date.now() - x.at > (v.busy ? 3000 : 60000))) { x.at = Date.now(); setTimeout(function () { load(c); }, 0); } else setTimeout(paint, 0);      // 때를 먼저 적는다 — 잇달아 두 번 그려도 한 번만 묻게
      x.sig = sig;
      return '<section class="kqm" id="kqm" aria-label="결재 완료 메일">' + ic('mail', 16) + '<div class="kqm-x" role="status"><div class="h"><b>결재 완료 메일</b><span class="c">' + p.chip + '</span></div><div class="t">' + p.tx + '</div><div class="w">' + p.wn + '</div></div>' +
        '<div class="kqm-g"><button type="button" class="btn sm" data-kqmset>메일 설정</button><button type="button" class="btn sm' + (v.pri ? ' pri' : '') + '" data-kqmgo' + (v.off ? ' disabled' : '') + '>' + v.btn + '</button></div></section>';
    }
    function paint() {
      var el = $('kqm'), c = cyc(), held = function () { return !!C.keepHold && C.keepHold(); };      // held = 아래 찾기 칸에 적는 중 — 띠의 높이가 바뀔 일은 칸을 떠난 뒤 본체가 다시 그리게 맡긴다
      if (!el || !here() || !LOOK) return;
      if (OFF) { if (held()) C.repaintKeep(); else el.remove(); return; }
      var v = now(c), p = parts(v), go = el.querySelector('[data-kqmgo]'), E = ['.c', '.t', '.w'].map(function (s) { return el.querySelector(s); }), was = E.map(function (e) { return e.innerHTML; }), high = function () { return el.getBoundingClientRect().height; }, h0 = high();
      set(E[0], p.chip); set(E[1], p.tx); set(E[2], p.wn);
      if (held() && Math.abs(high() - h0) > 0.5) {                       // 되돌려 둔다
        E.forEach(function (e, i) { set(e, was[i]); }); C.repaintKeep();
      } else { go.disabled = v.off; go.classList.toggle('pri', v.pri); if (go.textContent !== v.btn) go.textContent = v.btn; }
      clearTimeout(PT); if (!v.busy) { PN = 0; return; }
      PT = setTimeout(function again() {                                 // 보내는 중이면 다 갈 때까지 묻는다 — 화면을 떠나면 멈추고, 가려져 있으면 기다린다
        if (!here() || !$('kqm') || cyc() !== c) return;
        if (document.hidden) { PT = setTimeout(again, 4000); return; }
        PN++; load(c);
      }, PN < 45 ? 4000 : 20000);
    }

    /* ══════════════════ 창 — 메일 설정 · 보내기 ══════════════════ */
    var W = null, POP = null, SENDING = 0, HUSH = 0, SIDE = { to: '받는 분', cc: '참조' };
    if (C.holdReload) C.holdReload(function () { return SENDING > 0; });
    document.addEventListener('click', function (e) { if (e.detail && Date.now() < HUSH) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);      // 창을 닫은 바로 뒤의 둘째 누름은 버린다
    function live(w) { return !!w && w === W && $('panel').classList.contains('open') && !!$('pBody').querySelector('.kqm-b'); }
    function shut(w) { if (live(w)) { C.closePanel(); HUSH = Date.now() + 350; } if (W === w) { W = null; POP = null; } }
    function redraw() { if (here()) (C.repaintKeep || C.render)(); }
    function form(w) { return JSON.stringify([w.to, w.cc, $('kqmSub').value, $('kqmBody').value]); }
    function open(mode) {
      var c = cyc(), x = box(c);
      if (SENDING) { C.toast('앞서 누른 메일을 보내고 있어요. 잠시 후 다시 해 주세요.', true); return; }
      if (!x.s) {                                                        // 아직 상태를 못 받았으면 받고 나서 연다
        load(c).then(function () { if (here() && cyc() === c && !$('panel').classList.contains('open')) { if (x.s) open(mode); else if (!OFF) C.toast('메일 설정을 불러오지 못했어요. 잠시 후 다시 해 주세요.', true); } });
        return;
      }
      var s = x.s, w = W = { c: c, mode: mode, key: key(), to: s.prefs.to.slice(), cc: s.prefs.cc.slice(), me: s.me, domains: s.domains, seen: s.last ? s.last.id : 0, run: 0, files: null, ferr: '', fail: '', step: 0, all: 0, busy: false, fresh: [], hold: 0 };
      POP = null;
      C.openPanel(mode === 'send' ? '결재 완료 메일 보내기' : '메일 설정', R.label(c) + ' (' + K.spanOf(K.period(c), c) + ')', html(w, s),
        '<div class="kqm-m" id="kqmMsg" role="status"></div><span style="flex:1"></span><button type="button" class="btn pri" id="kqmDo">' + (mode === 'send' ? '보내기' : '저장') + '</button><button type="button" class="btn" data-close>취소</button>');
      $('kqmSub').value = s.prefs.subject; $('kqmBody').value = s.prefs.body;
      rows(w, 'to'); rows(w, 'cc'); w.base = form(w); tell(w);
      if (mode === 'send') ready(w);
    }
    function side(k) {
      return '<div class="kqm-s" data-side="' + k + '"><div class="kqm-l"><label for="kqmQ' + k + '">' + SIDE[k] + '</label><span class="n" id="kqmN' + k + '"></span><span class="h" id="kqmH' + k + '" role="status"></span></div>' +
        '<div class="kqm-f"><div class="field">' + ic('search', 15) + '<input id="kqmQ' + k + '" type="text" role="combobox" aria-expanded="false" aria-controls="kqmL' + k + '" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="이름을 찾거나 메일 주소를 적어 주세요"></div>' +
        '<div class="kqm-pop" id="kqmL' + k + '" role="listbox" aria-label="' + SIDE[k] + ' 찾기" hidden></div></div><div class="kqm-ps" id="kqmP' + k + '"></div></div>';
    }
    function html(w, s) {
      var send = w.mode === 'send', f = function (k, t) {
        return '<div class="kqm-fi"><span class="n"><b>' + t + '</b><small id="kqmZ' + k + '"></small></span><button type="button" class="btn sm" data-kqmdl="' + k + '" disabled>받아 보기</button></div>';
      };
      return '<div class="kqm-b">' + (send && s.last ? '<p class="kqm-p1 kqm-nt">' + (s.last.state === 'sent' ? '<span>' + ln(when(s.last.at) + '에 이미 보냈어요. 보내기를 누르면 한 번 더 가요.') + '</span> ' : '') + ln('여기서 고친 것은 이번 메일에만 쓰여요. 다음 달에도 쓰려면 메일 설정에서 고쳐 주세요.') + '</p>' : '') + side('to') + side('cc') +
        '<div class="kqm-s"><div class="kqm-l"><label for="kqmSub">제목</label></div><div class="kqm-sj"><span>' + esc(R.label(w.c)) + '</span><input class="inp" id="kqmSub" type="text" maxlength="' + SUBJ + '" autocomplete="off"></div></div>' +
        '<div class="kqm-s"><div class="kqm-l"><label for="kqmBody">내용</label></div><textarea class="inp" id="kqmBody" rows="5" maxlength="' + BODY + '"></textarea></div>' +
        '<div class="kqm-s"><div class="kqm-l"><b>저절로 붙는 것</b></div>' + (send ? '<div class="kqm-fs">' + sheet(s, w.c) + fold('결재 완료 문서', '<small id="kqmZpdf"></small>', '<div class="kqm-ds" id="kqmDs"></div>', true) + f('xlsx', '퀵 내역 엑셀') + '</div><div class="kqm-w" id="kqmWarn"></div>'
          : '<p class="kqm-p1">보낼 때 내용 아래에 기간 · 건수 · 금액 표가 붙고, 결재 완료 문서마다 PDF 하나씩과 엑셀 하나가 첨부돼요.</p>') + '</div>' +
        '<p class="kqm-p1">' + (w.me.name ? '받는 분에게는 ‘' + esc(w.me.name) + ' (ATEC 업무 결재)’ 이름으로 가고, 답장은 ' + esc(w.me.name) + ' 님의 회사 메일로 와요.' : '') + '</p></div>';
    }
    /** 접어 둔 한 줄 — 제목 · 작은 글 · [펼쳐 보기]. wait = 아직 보여 줄 것이 없다(눌러도 안 열린다 — tell 이 푼다) */
    function fold(t, small, inner, wait) {
      return '<details class="kqm-d"><summary' + (wait ? ' aria-disabled="true"' : '') + '><span class="n"><b>' + t + '</b>' + small + '</span><i class="btn sm"><span class="o">펼쳐 보기</span><span class="x">접기</span></i></summary>' + inner + '</details>';
    }
    /** 메일에 붙는 표를 미리 — 서버가 센 값 그대로 */
    function sheet(s, c) {
      var tr = function (k, v) { return '<tr><th scope="row">' + k + '</th><td>' + v + '</td></tr>'; };
      return fold('기간 · 건수 · 금액 표', '<small>문서 ' + n0(s.docs) + '건 · 퀵 ' + n0(s.n) + '건 · ' + won(s.supply) + '</small>', '<div><table><tbody>' +
        tr('기간', esc(K.spanOf(K.period(c), c))) + tr('결재 완료 문서', n0(s.docs) + '건') + tr('퀵', n0(s.n) + '건') + tr('금액', won(s.supply)) + tr('세액 포함 금액', '<b>' + won(s.claim) + '</b>') + '</tbody></table>' +
        '<table class="p"><thead><tr><th>이름</th><th class="r">건수</th><th class="r">금액</th></tr></thead><tbody>' +
        s.people.map(function (p) { return '<tr><td><b>' + esc(p.name) + '</b> <span>' + esc(p.dept) + '</span></td><td class="r">' + n0(p.n) + '건</td><td class="r">' + won(p.supply) + '</td></tr>'; }).join('') + '</tbody></table></div>');
    }
    /** 붙일 문서 목록 — 이름(자리 · 추가 몇 번째) · 쪽 · 크기 · [받아 보기]. 여덟이 넘으면 그 안에서만 굴린다(엑셀 줄이 멀리 밀려나지 않게). f 없음 = 접고 비운다. */
    function docs(f) {
      var el = $('kqmDs');
      if (!f) { el.parentNode.open = false; el.innerHTML = ''; return; }
      el.classList.toggle('many', f.docs.length > 8);
      el.innerHTML = '<table class="p"><tbody>' + f.docs.map(function (d, i) {
        return '<tr><td><b>' + esc(d.name) + '</b> <span>' + esc(d.path + d.sx) + '</span></td><td class="r">' + n0(d.pages) + '쪽</td><td class="r">' + size(d.bytes.length) + '</td><td><button type="button" class="btn sm" data-kqmdl="' + i + '" aria-label="' + esc(d.name + ' 님 문서' + d.sx) + ' 받아 보기">받아 보기</button></td></tr>';
      }).join('') + '</tbody></table>';
    }

    /* ── 받는 분 · 참조 ── */
    function rows(w, k) {
      var me = k === 'cc' && auto(w, w.me), n = w[k].length + (me ? 1 : 0);
      $('kqmP' + k).innerHTML = w[k].map(function (a, i) {
        var p = who(a, org(), w.domains), nm = p.name || a;
        return '<div class="kqm-p' + (w.fresh.indexOf(a) >= 0 ? ' new' : '') + '"><span class="n"><b>' + esc(nm) + '</b>' + (p.path ? '<span>' + esc(p.path) + '</span>' : '') + '</span>' + (p.known ? '<span class="a">' + esc(a) + '</span>' : '<span class="a' + (p.out ? ' out' : '') + '">' + (p.out ? '회사 밖 주소' : '조직도에 없는 회사 주소') + '</span>') +
          '<button type="button" class="iconbtn" data-kqmx="' + k + i + '" aria-label="' + esc(nm) + ' 빼기" title="빼기">' + ic('close', 13) + '</button></div>';
      }).join('') + (me ? '<div class="kqm-p me"><span class="n"><b>' + esc(w.me.name) + '</b><span>보내는 분</span></span><span class="a">저절로 함께 받아요</span></div>' : '');
      $('kqmN' + k).textContent = n ? n0(n) + '명' : '';
    }
    function hint(k, t) { $('kqmH' + k).textContent = t || ''; }
    function add(w, k, L) {
      var o = k === 'to' ? 'cc' : 'to', no = '', n = 0;
      L.forEach(function (a) {
        if (w[k].indexOf(a) >= 0) no = no || '이미 넣은 분이에요.';
        else if (w[o].indexOf(a) >= 0) no = no || '이미 ' + SIDE[o] + '에 있어요.';
        else if (w[k].length >= MAX) no = say({ message: 'MAIL_TOO_MANY', detail: k }) + '.';
        else { w[k].push(a); n++; }
      });
      if (n) { rows(w, k); if (k === 'to') rows(w, 'cc'); }              // 보내는 분을 받는 분에 넣으면 참조의 「저절로」 줄이 빠진다
      w.fail = ''; w.fresh = []; hint(k, no); tell(w);
      return n;
    }
    /** 찾은 사람 목록(적은 글과 가장 잘 맞는 분부터) — 떠 있어서 아래 칸을 밀지 않는다. comp = 한글을 짜는 중: 없으면 앞 목록을 그대로 둔다(「홍기」를 지나 「홍길」이 될 때 깜박이지 않게). */
    function find(w, k, comp) {
      var el = $('kqmQ' + k), q = trim(el.value), low = q.toLowerCase(), sp = split(q), L = [], seen = {}, note = '', used = w.to.concat(w.cc);
      if (!q) { pop(k, null); return; }
      var put = function (r) {
        var a = clean(r.email); if (seen[r.id]) return; seen[r.id] = 1;
        L.push({ a: a, name: trim(r.name), path: pathOf(r), sub: !a ? '조직도에 메일이 없어요' : a, off: !a || used.indexOf(a) >= 0, in: !!a && used.indexOf(a) >= 0 });
      };
      sp.ok.forEach(function (a) { if (!who(a, org()).known) { var p = who(a, org(), w.domains); L.push({ typed: true, a: a, name: a, path: '', sub: p.out ? '회사 밖 주소' : '조직도에 없는 회사 주소', off: used.indexOf(a) >= 0, in: used.indexOf(a) >= 0 }); } });
      if (/[a-z@]/.test(low)) org().filter(function (r) { return r.active !== false && trim(r.email).toLowerCase().indexOf(low) >= 0; }).forEach(put);
      (window.Filer ? window.Filer.candidates(org(), { isCar: C.isCar, q: q }) : []).forEach(function (x) { if (!x.carLinked) put(x.row); });
      L.forEach(function (o, i) { o.by = near(o, low); o.i = i; }); L.sort(function (x, y) { return x.by - y.by || x.i - y.i; });
      if (!L.length) { if (comp && POP && POP.k === k) return; note = q.indexOf('@') >= 0 ? '주소를 끝까지 적어 주세요.' : '조직도에 없는 이름이에요. 메일 주소를 그대로 적어도 돼요.'; }
      else if (L.length > 30) { L.length = 30; note = '사람이 많아요. 이름을 더 적어 주세요.'; }
      pop(k, L, note);
    }
    function pop(k, L, note) {
      var el = $('kqmL' + k), q = $('kqmQ' + k), at = -1;
      if (!el) { POP = null; return; }
      if (!L) { el.hidden = true; el.innerHTML = ''; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); if (POP && POP.k === k) POP = null; return; }
      L.some(function (o, i) { if (o.by !== L[0].by) return true; if (!o.off) at = i; return !o.off; });      // 저절로 짚는 분은 가장 잘 맞는 분 가운데서만 — 그분을 이미 넣었다고 다른 분이 대신 들어가지 않게
      if (el.hidden) { var b = $('pBody').getBoundingClientRect(), f = q.closest('.field').getBoundingClientRect(); el.classList.toggle('up', b.bottom - f.bottom < 230 && f.top - b.top > b.bottom - f.bottom); }      // 아래에 자리가 없으면 위로 — 열 때 한 번만 정한다
      el.innerHTML = L.map(function (o, i) {
        return '<button type="button" class="kqm-o" role="option" tabindex="-1" id="kqmO' + k + i + '" data-kqma="' + k + i + '"' + (o.off ? ' disabled' : '') + ' aria-selected="false"><span class="n"><b>' + esc(o.name) + '</b>' + (o.path ? '<span>' + esc(o.path) + '</span>' : '') + '</span><span class="a">' + esc(o.sub) + (o.in ? ' · 넣음' : '') + '</span></button>';
      }).join('') + (note ? '<p>' + esc(note) + '</p>' : '');
      el.hidden = false; el.scrollTop = 0; q.setAttribute('aria-expanded', 'true');
      POP = { k: k, L: L, at: at }; mark();
    }
    function mark() {
      var q = $('kqmQ' + POP.k), el = $('kqmL' + POP.k);
      Array.prototype.forEach.call(el.querySelectorAll('.kqm-o'), function (b, i) { b.setAttribute('aria-selected', i === POP.at ? 'true' : 'false'); if (i === POP.at) { if (b.offsetTop < el.scrollTop) el.scrollTop = b.offsetTop; else if (b.offsetTop + b.offsetHeight > el.scrollTop + el.clientHeight) el.scrollTop = b.offsetTop + b.offsetHeight - el.clientHeight; } });
      if (POP.at >= 0) q.setAttribute('aria-activedescendant', 'kqmO' + POP.k + POP.at); else q.removeAttribute('aria-activedescendant');
    }
    /** 엔터 — 목록에서 짚인 분을 넣는다. 짚인 분이 없으면(가장 잘 맞는 분을 이미 넣었거나 메일이 없거나 아무도 없음) 아무도 넣지 않고 까닭만. 목록이 닫혀 있으면 다시 연다.
     *  쉼표로 끝냈거나 붙여 넣은 것(all) · 여러 주소 · 「이름 <주소>」 는 적은 주소 그대로. */
    function take(w, k, all) {
      var el = $('kqmQ' + k), v = trim(el.value), sp = split(v), p = POP && POP.k === k ? POP : null, o = p && p.L[p.at], b = p && p.L[0];
      if (sp.ok.length && (all || sp.ok.length > 1 || !b)) { add(w, k, sp.ok); el.value = sp.bad.join(', '); }
      else if (o || (b && b.in)) { add(w, k, [(o || b).a]); el.value = ''; }
      else if (p && v) hint(k, b ? '조직도에 메일이 없는 분이에요.' : v.indexOf('@') >= 0 ? '메일 주소를 확인해 주세요.' : '목록에 없는 이름이에요.');
      find(w, k);
    }
    /** 저장 · 보내기 바로 앞 — 적다 만 주소가 있으면 넣고, 주소가 아니면 멈춘다(적은 분이 넣은 줄 아는 채로 빠지지 않게). */
    function rest(w) {
      return ['to', 'cc'].every(function (k) {
        var el = $('kqmQ' + k), v = trim(el.value), sp = split(v);
        if (!v) return true;
        if (sp.ok.length && !sp.bad.length) { add(w, k, sp.ok); if (sp.ok.every(function (a) { return w.to.concat(w.cc).indexOf(a) >= 0; })) { el.value = ''; pop(k, null); return true; } }
        else hint(k, v.indexOf('@') >= 0 ? '메일 주소를 확인해 주세요.' : '찾던 이름을 고르거나 지워 주세요.');
        el.focus(); return false;
      });
    }

    /* ── 첨부 만들기 ── */
    function oops(t, end) { var e = new Error(t); e.ko = t; e.end = !!end; return e; }                    // end = 다시 만들어도 똑같다
    /** 지금 것을 새로 받아 정말 보낼 수 있는지 다시 보고, 문서를 하나씩 만든다. */
    function ready(w) {
      var n = ++w.run, x = box(w.c), stop = function () { return n !== w.run || !live(w); };
      w.files = null; w.ferr = ''; w.fend = false; w.step = 0; w.all = 0; docs(null); warn(null); tell(w);
      return Promise.all([K.reload(w.c), load(w.c)]).then(function (o) {
        if (stop()) return null;
        if (x.err || !x.s || o[0][1] === null || !K.known()) throw oops('서버에 연결하지 못했어요.');
        var s = x.s, g = gate(LOOK()), last = s.last ? s.last.id : 0;
        if (last !== w.seen || (last && s.last.state === 'sending')) { shut(w); redraw(); C.toast(say({ message: s.last.state === 'sending' ? 'MAIL_BUSY' : 'MAIL_SEEN' }) + '.', true); return null; }
        if (!g.ok || s.left) { shut(w); redraw(); C.toast('그 사이 바뀐 것이 있어 아직 보낼 수 없어요.', true); return null; }
        return make(w, s, stop);
      }).then(function (f) { if (f && !stop()) { w.files = f; docs(f); warn(f); tell(w); } }).catch(function (e) {
        if (stop()) return;
        if (!e || !e.ko) console.error('퀵 결재 완료 메일:', e);
        w.ferr = (e && e.ko) || '첨부를 만들지 못했어요.'; w.fend = !!(e && e.end); tell(w);
      });
    }
    /** 문서의 분 — 이름과 자리(지금 조직도에 없으면 결재 문서의 이름으로) */
    function seat(a) { var q = C.ownerPath(a) || {}; return { name: C.ownerLabel(a), div: q.div || '', path: [q.team || q.div, q.unit].filter(Boolean).join(' ') }; }
    function make(w, s, stop) {
      var L = LOOK(), all = K.itemsOf(w.c) || [], D = order(L.docs, org()), by = {}, list = keep(all, D), t = sum(list), P = K.period(w.c), out = [], odd = [];
      var free = all.filter(function (it) { return it.org_id == null && it.approval_id == null; }).length;      // 화면이 본 안 맡긴 퀵(부서를 가리지 않고) — 보낼 때 서버가 지금 수와 견준다
      D.forEach(function (a) { by[a.id] = a; });
      if (D.length !== s.docs || t.n !== s.n || t.supply !== s.supply) throw oops('퀵 내역과 결재된 금액이 서로 달라요. 새로고침한 뒤 다시 해 주세요.');
      if (!window.QuickSheet || !window.Xlsx || !C.vx) throw oops('문서를 만드는 부품을 불러오지 못했어요. 새로고침한 뒤 다시 해 주세요.');
      if (D.length > DOCS) throw oops(say({ message: 'MAIL_FILES', detail: 'count' }) + '.', true);
      w.all = D.length; tell(w);
      return C.vx.ensureLibs().then(function (lib) { return D.reduce(function (p, a) {
        return p.then(function () { return stop() ? null : L.pdf(a.id); }).then(function (o) {
          if (!o || stop()) return;
          var me = seat(a), nm = me.name, T = ((o.res || {}).totals || []), I = (o.res || {}).issues || [];
          if (T.length && Math.round(T.reduce(function (v, x) { return v + (Number(x && x.all) || 0); }, 0)) !== Math.round(Number(o.expect))) throw oops(nm + ' 님 문서의 금액이 결재 금액과 달라요. 그 문서를 먼저 확인해 주세요.');
          if (I.some(function (x) { return x.kind === 'sign'; })) odd.push(nm);
          return thin(o.bytes, lib.PDFLib).then(function (b) { out.push({ id: a.id, file: o.file, bytes: b, pages: o.res.pages, name: nm, path: me.path, sx: K.seqText(a.seq) }); w.step++; tell(w); });
        });
      }, Promise.resolve()); }).then(function () {
        if (stop()) return null;
        var x = book({ cycle: w.c, d0: P.d0, d1: P.d1, rows: list, text: K.textOf, who: function (it) {
          var o = K.whoOf(it);
          return o && !o.gone ? o : seat(by[it.approval_id]);            // 그 사이 조직도에서 빠진 분
        } }, window.QuickSheet, window.Xlsx), sz = out.reduce(function (n, d) { return n + d.bytes.length; }, 0);
        if (sz + x.bytes.length > CAP) throw oops('첨부가 12MB를 넘어 보낼 수 없어요. 문서를 직접 내려받아 나눠 보내 주세요.', true);
        return { fp: s.fp, free: free, n: t.n, docs: out, size: sz, xlsx: x, skip: L.skip, odd: odd };
      });
    }
    /** 첨부 아래 한두 줄 — 들어가지 않은 퀵(다른 부서로 잘못 적힌 것이 빠진 채 나가지 않게) · 이름 도장으로 찍힌 문서 */
    function warn(f) {
      var p = function (cls, t) { return '<p class="kqm-p1' + cls + '">' + ln(t) + '</p>'; };
      set($('kqmWarn'), !f ? '' : (f.skip ? p('', '맡기지 않은 퀵 ' + n0(f.skip) + '건은 들어가지 않아요. ' + R.DIV + ' 퀵이 섞여 있지 않은지 퀵 관리에서 한 번 더 봐 주세요.') : '') +
        (f.odd.length ? p(' warn', '올린 서명을 불러오지 못해 이름 도장으로 찍은 문서가 있어요(' + f.odd.join(', ') + ' 님). 받아 보고 보내 주세요.') : ''));
    }

    /* ── 아래 줄 — 지금 누르면 어떻게 되는지 한 줄(자리는 늘 두 줄 높이) ── */
    function tell(w) {
      if (!live(w)) return;
      var f = w.files, z = function (k, t) { var el = $('kqmZ' + k), b = el && el.closest('summary'); if (!el) return; el.textContent = t; if (!b) el.closest('.kqm-fi').querySelector('.btn').disabled = !f; else if (f) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true'); };
      var o = soon(w, { to: $('kqmQto').value, cc: $('kqmQcc').value }), cc = o.cc.length + (auto(o, w.me) ? 1 : 0), out = o.to.concat(o.cc).filter(function (a) { return who(a, org(), w.domains).out; }).length, t = '', cls = '', btn = '', off = w.busy;
      z('pdf', f ? 'PDF ' + n0(f.docs.length) + '개 · ' + (f.docs.length > 1 ? '모두 ' : '') + size(f.size) : w.ferr ? 'PDF · 아직 없어요' : w.all ? 'PDF · ' + n0(w.all) + '개 중 ' + n0(w.step) + '개 만듦' : 'PDF · 만드는 중');
      z('xlsx', f ? '엑셀 · 퀵 ' + n0(f.n) + '건 · ' + size(f.xlsx.bytes.length) : w.ferr ? '엑셀 · 아직 없어요' : '엑셀 · 문서 다음에 만들어요');
      if (w.busy) t = w.mode === 'send' ? '보내고 있어요. 창을 닫아도 계속 보내요.' : '저장하고 있어요.';
      else if (w.fail) { t = w.fail; cls = 'bad'; }
      else if (w.mode === 'set') t = '저장해 두면 다음 달에도 그대로 나와요. 지금은 아무에게도 가지 않아요.';
      else if (!w.me.email) { t = say({ message: 'MAIL_NO_SENDER' }) + '.'; cls = 'bad'; }
      else if (w.ferr) { t = w.ferr; cls = 'bad'; btn = w.fend ? '' : '다시 만들기'; }
      else if (!o.to.length) t = '받는 분을 한 명 이상 넣어 주세요.';
      else if (!f) t = '첨부를 만들고 있어요. 다 되면 보낼 수 있어요.';
      else if (out) { t = '회사 밖 주소 ' + n0(out) + '곳에도 이름과 금액이 든 문서가 가요. ' + (w.fresh.length ? '맞으면 한 번 더 눌러 주세요.' : '주소를 한 번 더 봐 주세요.'); cls = 'warn'; }
      else if (w.fresh.length) { t = '적은 주소를 넣었어요. 맞으면 한 번 더 눌러 주세요.'; cls = 'warn'; }
      else t = '받는 분 ' + n0(o.to.length) + '명' + (cc ? ', 참조 ' + n0(cc) + '명' : '') + '에게 가요. 보낸 메일은 되돌릴 수 없어요.';
      if (w.mode === 'send' && (!f || !w.me.email || !o.to.length)) off = true;
      var m = $('kqmMsg'), go = $('kqmDo');
      if (!m || !go) return;                                             // 닫을지 묻는 줄이 떠 있는 동안
      set(m, '<div class="' + cls + '">' + ln(t) + '</div>' + (btn ? '<button type="button" class="btn sm" data-kqmmk>' + btn + '</button>' : ''));
      go.disabled = off;
      Array.prototype.forEach.call($('pFoot').querySelectorAll('[data-close]'), function (b) { b.disabled = w.busy; });
    }

    /* ── 저장 · 보내기 ── */
    function args(w) { return { p_to: w.to, p_cc: w.cc, p_subject: $('kqmSub').value, p_body: $('kqmBody').value }; }
    /** 적다 만 주소가 이 누름에 들어갔으면 — 보내지 않고 넣은 줄을 보여 준다. 한 번 더 눌러야 가고, 잇달아 누른 둘째는 치지 않는다. */
    function look(w, had) {
      var L = w.to.concat(w.cc).filter(function (a) { return had.indexOf(a) < 0; }), b = $('pBody'), B, r;
      if (!L.length) return false;
      w.fresh = L; w.hold = Date.now() + 700; rows(w, 'to'); rows(w, 'cc'); tell(w);
      B = b.getBoundingClientRect(); r = b.querySelector('.kqm-p.new').getBoundingClientRect();
      if (r.top < B.top + 40) b.scrollTop += r.top - B.top - 40; else if (r.bottom > B.bottom - 12) b.scrollTop += r.bottom - B.bottom + 12;
      return true;
    }
    function start(w) {
      if (w.busy || Date.now() < w.hold) return false;
      var had = w.to.concat(w.cc);
      w.fail = '';
      if (!rest(w) || (w.mode === 'send' && look(w, had))) return false;
      if (!trim($('kqmSub').value)) { w.fail = '제목을 적어 주세요.'; tell(w); $('kqmSub').focus(); return false; }
      w.busy = true; SENDING++; tell(w); return true;
    }
    function done(w) { w.busy = false; SENDING--; }
    function fail(w, e) {
      w.fail = C.endDot(e && e.status ? say(e, K.say) : '서버에 연결하지 못했어요. 다시 눌러 주세요.' + (w.mode === 'send' ? ' 메일이 두 번 가지는 않아요.' : ''));
      if (live(w)) tell(w); else C.toast(w.fail, true);
    }
    function save(w) {
      if (!start(w)) return;
      post('quickmail_prefs_set', args(w), 30000).then(function (p) {
        done(w); var x = box(w.c); if (x.s && p) x.s.prefs = tidy({ prefs: p }).prefs;
        ST = (function (o) { o[w.c] = x; return o; })({});                // 다른 달에서 받아 둔 설정은 옛것이다
        shut(w); paint(); C.toast('메일 설정을 저장했어요.');
      }, function (e) { done(w); fail(w, e); });
    }
    function send(w) {
      var f = w.files; if (!f || !w.me.email || !start(w)) return;
      if (!w.to.length) { done(w); w.fail = say({ message: 'MAIL_NO_TO' }) + '.'; tell(w); return; }
      var x = box(w.c), mo = QM && QM.mail('#pBody'), ok = function (id) {      // 서버가 맡았다 — 창을 닫고 띠가 이어서 알려 준다. mo = 봉투 움직임(부품이 없으면 그냥 지나간다)
        done(w); MINE[id] = 1; shut(w); if (mo) mo.go('#kqm'); paint(); C.toast('메일을 보내고 있어요. 다 가면 알려 드릴게요.'); load(w.c);      // 띠는 바로 「보내는 중」으로 — 다시 묻는 사이에 또 누르지 않게
      };
      post('quickmail_send_docs', Object.assign(args(w), { p_cycle: w.c, p_key: w.key, p_fp: f.fp, p_seen: w.seen, p_free: f.free, p_docs: f.docs.map(function (d) { return { id: d.id, pdf: b64(d.bytes) }; }), p_xlsx: b64(f.xlsx.bytes) }), 90000).then(function (r) {
        var t = tidy({ last: r }).last; if (x.s && t) x.s.last = t; ST = (function (o) { o[w.c] = x; return o; })({}); ok(t ? t.id : 0);
      }, function (e) {
        // 답을 못 들었으면(끊김 · 서버 오류) 정말 안 갔는지 물어본다 — 그 사이 내가 보낸 새 기록이 있으면 간 것이다
        if (!e || !e.status || e.status >= 500) return load(w.c).then(function (y) {
          var l = !y.err && y.s && y.s.last;
          if (l && l.id > w.seen && l.by === WHO) ok(l.id); else { if (mo) mo.back(); done(w); fail(w, e); }
        });
        if (mo) mo.back();
        done(w);
        if (e.message === 'STALE_DATA' && live(w)) { w.fail = ''; C.toast(C.endDot(say(e)), true); return ready(w); }
        if (/^(MAIL_SEEN|MAIL_BUSY|MAIL_NOT_DONE|NOT_ALLOWED)$/.test(e.message)) { shut(w); C.toast(C.endDot(say(e)), true); return Promise.all([K.reload(w.c), load(w.c)]).then(redraw); }
        fail(w, e);
      });
    }

    /* ══════════════════ 누르기 · 적기 ══════════════════ */
    function sideOf(t) { var m = /^kqmQ(to|cc)$/.exec((t && t.id) || ''); return m && live(W) ? m[1] : ''; }
    document.addEventListener('click', function (e) {
      var t = e.target, el, on = function (s) { el = t.closest(s); return !!el && !el.disabled; }, w = W, k;
      if (!t || !t.closest) return;
      if (here() && t.closest('#kqm')) {
        if (!mgr()) return;
        if (on('[data-kqmset]')) open('set');
        else if (on('[data-kqmgo]')) open('send');
        else if (on('[data-kqmre]')) load(cyc()).then(function (x) { if (x.err) C.toast('서버에 연결하지 못했어요. 잠시 후 다시 해 주세요.', true); });
        return;
      }
      if (w && t.closest('#btnKeep')) { setTimeout(function () { tell(w); }, 0); return; }      // 닫을지 묻는 사이 첨부가 다 됐을 수 있다 — 본체가 되돌려 놓은 옛 단추를 지금 것으로
      if (!live(w) || !t.closest('#panel')) return;
      if (t.closest('summary[aria-disabled="true"]')) { e.preventDefault(); return; }      // 문서를 다 만들기 전에는 펼칠 것이 없다
      if (on('[data-kqma]')) { k = el.dataset.kqma.slice(0, 2); add(w, k, [POP.L[Number(el.dataset.kqma.slice(2))].a]); $('kqmQ' + k).value = ''; pop(k, null); $('kqmQ' + k).focus(); }
      else if (w.busy) return;
      else if (on('[data-kqmx]')) { k = el.dataset.kqmx.slice(0, 2); w[k].splice(Number(el.dataset.kqmx.slice(2)), 1); w.fail = ''; w.fresh = []; hint(k, ''); rows(w, k); if (k === 'to') rows(w, 'cc'); tell(w); $('kqmQ' + k).focus({ preventScroll: true }); }
      else if (on('[data-kqmdl]')) { k = w.files && w.files.docs[el.dataset.kqmdl]; if (k) C.saveBlob(k.bytes, k.file, 'application/pdf'); else if (w.files) C.saveBlob(w.files.xlsx.bytes, base(w.c) + '.xlsx'); }
      else if (on('[data-kqmmk]')) ready(w);
      else if (on('#kqmDo')) { if (w.mode === 'send') send(w); else save(w); }
    });
    document.addEventListener('mousedown', function (e) { if (POP && e.target.closest && e.target.closest('.kqm-pop')) e.preventDefault(); });      // 목록을 눌러도 적던 칸의 초점은 그대로
    document.addEventListener('input', function (e) {
      var k = sideOf(e.target), v;
      if (!k) { if (live(W) && /^kqm(Sub|Body)$/.test(e.target.id) && W.fail) { W.fail = ''; tell(W); } return; }
      hint(k, ''); W.fresh = []; v = e.target.value;
      if (!e.isComposing && (split(v).ok.length > 1 || (/[,;\s]$/.test(v) && split(v).ok.length && !split(v).bad.length))) take(W, k, true); else find(W, k, e.isComposing);
      tell(W);
    });
    var COMP = false, ENTER = false;      // 한글을 짜는 중인가 · 그 사이 누른 엔터 — 글자가 다 정해진 이름으로 다시 찾은 뒤 고른다(두 번 누르지 않게, 앞서 떠 있던 분이 들어가지 않게)
    document.addEventListener('compositionstart', function (e) { if (sideOf(e.target)) { COMP = true; ENTER = false; } });
    document.addEventListener('compositionend', function (e) { var k = sideOf(e.target); if (!k) return; COMP = false; find(W, k); if (ENTER) take(W, k); ENTER = false; tell(W); });
    document.addEventListener('keydown', function (e) {
      var k = sideOf(e.target), n, i;
      if (e.repeat && e.key === 'Enter' && e.target && e.target.id === 'kqmDo') { e.preventDefault(); return; }      // 누르고 있는 것은 한 번 누른 것이다
      if (!k) return;
      n = e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter';
      if (e.isComposing || e.keyCode === 229) { if (COMP) ENTER = n; if (COMP || !n) return; }      // 사파리는 글자가 정해진 뒤에 그 엔터가 온다 — 그때는 보통 엔터와 같다
      ENTER = false;
      if (n) { e.preventDefault(); take(W, k); tell(W); }
      else if (e.key === 'Escape' && POP && POP.k === k) { e.preventDefault(); e.stopPropagation(); pop(k, null); }
      else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && POP && POP.k === k) {
        e.preventDefault(); n = POP.L.length; i = POP.at < 0 && e.key === 'ArrowUp' ? 0 : POP.at;
        for (var j = 0; j < n; j++) { i = (i + (e.key === 'ArrowDown' ? 1 : n - 1) + n) % n; if (!POP.L[i].off) { POP.at = i; break; } }
        mark();
      }
    }, true);
    document.addEventListener('focusin', function (e) {
      var k = sideOf(e.target), b;
      if (!k) return;
      if (window.innerWidth <= 900) { b = $('pBody'); b.scrollTop += e.target.closest('.kqm-s').getBoundingClientRect().top - b.getBoundingClientRect().top - 10; }      // 자판이 올라와도 찾은 사람이 보이게 그 칸을 위로
      if (trim(e.target.value)) find(W, k);
    });
    document.addEventListener('focusout', function (e) { var k = sideOf(e.target); if (k) { COMP = ENTER = false; pop(k, null); } });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && here() && $('kqm') && LOOK && now(cyc()).busy) load(cyc()); });

    /* ══════════════════ 꾸밈 ══════════════════ */
    function css() {
      if ($('kqmCss')) return;
      var s = document.createElement('style'); s.id = 'kqmCss';
      s.textContent = [
        '.kqm-ln{display:inline-block}',
        '.kqm{display:grid;grid-template-columns:16px minmax(0,1fr) auto;column-gap:10px;align-items:center;margin:0 0 12px;padding:12px 16px;min-height:72px;background:var(--surface);border:1px solid var(--ink-200);border-radius:var(--r)}',
        '.kqm>svg{align-self:start;margin-top:4px;color:var(--ink-400)}',
        '.kqm-x{min-width:0}.kqm-x .h{display:flex;align-items:baseline;gap:8px;min-height:24px}.kqm-x .h b{font-size:15px;font-weight:700;color:var(--ink-900)}',
        '.kqm-x .t{min-height:22px;font-size:13px;line-height:1.7;color:var(--ink-700);font-variant-numeric:tabular-nums}.kqm-x .t>span{display:inline-block}.kqm-x .t>.d::before{content:"· "}.kqm-x .t,.kqm-x .w,.kqm-p1,.kqm-m{word-break:keep-all;overflow-wrap:anywhere;text-wrap:pretty}',
        '.kqm-x .w{font-size:13px;line-height:1.7;color:var(--ink-700)}.kqm .warn,.kqm-m .warn{color:var(--warn)}.kqm .bad,.kqm-m .bad{color:var(--red-700)}.kqm .st.warn{color:var(--warn)}.kqm .st.bad{color:var(--red)}',
        '.kqm-re{padding:0;border:0;background:none;font:inherit;font-weight:600;color:var(--ink-900);text-decoration:underline;text-underline-offset:3px;cursor:pointer}',
        '.kqm-g{display:flex;gap:8px}.kqm-g .btn{min-width:92px;justify-content:center}',
        // 창
        '.kqm-b{padding-top:12px}.kqm-s{margin:0 0 18px}.kqm-p1.kqm-nt{margin:0 0 16px}.kqm-nt>span:first-child:not(.kqm-ln){display:block}',
        '.kqm-l{display:flex;align-items:baseline;gap:6px;height:20px;margin:0 0 6px;font-size:13px;line-height:20px;color:var(--ink-700)}.kqm-l label,.kqm-l b{font-weight:600}.kqm-l .n{color:var(--ink-600);font-variant-numeric:tabular-nums}.kqm-l .h{margin-left:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--red-700)}',
        '.kqm-f{position:relative}.kqm-f .field{display:flex;height:40px}.kqm-f input{flex:1;min-width:0;width:100%}',
        '.kqm-pop{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:5;max-height:226px;overflow-y:auto;overscroll-behavior:contain;background:var(--surface);border:1px solid var(--ink-300);border-radius:var(--r-sm);box-shadow:var(--pop)}.kqm-pop.up{top:auto;bottom:calc(100% + 4px)}.kqm-pop[hidden]{display:none}',
        '.kqm-o{display:block;width:100%;padding:8px 13px;border:0;border-top:1px solid var(--ink-100);background:none;font:inherit;text-align:left;cursor:pointer}.kqm-o:first-child{border-top:0}.kqm-o[aria-selected=true],.kqm-o:not(:disabled):hover{background:var(--ink-100)}.kqm-o:disabled{cursor:default;opacity:.55}',
        '.kqm-pop p{margin:0;padding:12px 13px;font-size:13px;color:var(--ink-600)}.kqm-o+p{border-top:1px solid var(--ink-100)}',
        // 사람 한 줄 — 이름 · 자리, 아래에 주소. 찾은 목록과 넣은 목록이 같은 모양
        '.kqm-b .n,.kqm-b .a{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.kqm-b .n{font-size:14px;line-height:21px;color:var(--ink-600)}.kqm-b .n b{font-weight:600;color:var(--ink-900)}.kqm-b .n b+span{margin-left:7px;font-size:13px}.kqm-b .a{font-size:13px;line-height:19px;color:var(--ink-600)}.kqm-b .a.out{color:var(--warn)}',
        '.kqm-l .n{display:inline;font-size:13px;line-height:20px}',
        '.kqm-ps:not(:empty){margin-top:8px;border:1px solid var(--ink-200);border-radius:var(--r-sm)}.kqm-p{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:8px;min-height:56px;padding:7px 8px 7px 13px;border-top:1px solid var(--ink-100)}.kqm-p:first-child{border-top:0;border-top-left-radius:var(--r-sm);border-top-right-radius:var(--r-sm)}.kqm-p:last-child{border-bottom-left-radius:var(--r-sm);border-bottom-right-radius:var(--r-sm)}',
        '.kqm-p .n{grid-area:1 / 1}.kqm-p .a{grid-area:2 / 1}.kqm-p .iconbtn{grid-area:1 / 2 / span 2;border-color:transparent;background:none}.kqm-p .iconbtn:hover{background:var(--ink-100)}.kqm-p.new{background:var(--ink-100)}.kqm-p.new .iconbtn:hover{background:var(--surface)}.kqm-p.me{background:var(--sunken)}',
        '.kqm-sj{display:flex;align-items:stretch}.kqm-sj>span{flex:none;display:flex;align-items:center;padding:0 11px;border:1px solid var(--ink-200);border-right:0;border-radius:var(--r-xs) 0 0 var(--r-xs);background:var(--sunken);font-size:14px;color:var(--ink-700)}.kqm-sj .inp{flex:1;min-width:0;width:100%;height:40px;padding-top:0;padding-bottom:0;border-radius:0 var(--r-xs) var(--r-xs) 0}',
        '.kqm-b textarea.inp{display:block;min-height:118px;line-height:1.6;resize:vertical}',
        '.kqm-p1{margin:0;font-size:13px;line-height:1.6;color:var(--ink-600)}',
        '.kqm-fs{border:1px solid var(--ink-200);border-radius:var(--r-sm);overflow:hidden}.kqm-fi,.kqm-d summary{display:flex;align-items:center;gap:8px;min-height:58px;padding:8px 10px 8px 13px}.kqm-fi,.kqm-d+.kqm-d{border-top:1px solid var(--ink-100)}.kqm-fs .n{flex:1}.kqm-fs small{display:block;font-size:13px;line-height:19px;color:var(--ink-600);font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis}.kqm-fs .btn{flex:none;min-width:80px;justify-content:center;font-style:normal}',
        '.kqm-d summary{cursor:pointer;list-style:none}.kqm-d summary::-webkit-details-marker{display:none}.kqm-d summary:focus-visible{outline:2px solid var(--red);outline-offset:-2px;border-radius:var(--r-xs)}.kqm-d>div{padding:2px 10px 13px 13px}.kqm-d .x,.kqm-d[open] .o{display:none}.kqm-d[open] .x{display:inline}.kqm-d summary[aria-disabled=true],.kqm-d summary[aria-disabled=true] .btn{cursor:default}.kqm-d summary[aria-disabled=true] .btn{opacity:.55}',
        '.kqm-d table{width:100%;border-collapse:collapse;font-size:13px;line-height:1.5}.kqm-d th,.kqm-d td{padding:7px 0;border:0;border-top:1px solid var(--ink-100);background:none;font-size:13px;font-weight:400;text-align:left;vertical-align:baseline;white-space:normal;overflow-wrap:anywhere;color:var(--ink-900)}.kqm-d th{color:var(--ink-600)}.kqm-d tbody th{width:112px}.kqm-d .p{margin-top:12px}.kqm-d .p b{font-weight:600}.kqm-d .p td span{color:var(--ink-600)}.kqm-d .r{padding-left:12px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}',
        // 문서 목록 — 위의 표와 같은 글 · 같은 줄, 단추는 위아래 단추와 같은 자리. 많으면 여섯 줄 반만 보이고 안에서 굴린다 — 막대(폭 10)는 단추 오른쪽 여백에 들어가 단추를 밀지 않는다(표 폭을 칸 바깥 폭 cqw 로 정해서)
        '.kqm-d>.kqm-ds{padding-bottom:6px}.kqm-ds.many{max-height:308px;overflow-y:auto;overscroll-behavior:contain}.kqm-ds .p{margin-top:0}.kqm-ds td{vertical-align:middle}.kqm-ds td:first-child{width:100%}.kqm-ds td:last-child{padding-left:12px;text-align:right}',
        '@supports (width:1cqw){.kqm-fs{container-type:inline-size}.kqm-d>.kqm-ds.many{padding-right:0;overflow-x:hidden}.kqm-ds.many .p{width:calc(100cqw - 23px)}}@supports not selector(::-webkit-scrollbar){.kqm-ds{scrollbar-width:thin}}',
        '@media (hover:hover) and (pointer:fine){.kqm-ds::-webkit-scrollbar{width:10px}.kqm-ds::-webkit-scrollbar-thumb{border:2px solid transparent;border-radius:5px;background:var(--ink-300);background-clip:padding-box}}',
        '.kqm-w .warn{color:var(--warn)}.kqm-w:not(:empty){margin-top:8px}',
        '.kqm-m{flex:1 1 100%;display:flex;align-items:center;gap:10px;min-height:42px;font-size:13px;line-height:21px;color:var(--ink-700)}.kqm-m>div{flex:1;min-width:0}.kqm-m .btn{flex:none}',
        '@media (max-width:900px){.kqm-f .field,.kqm-sj .inp{height:44px}.kqm-p .iconbtn{width:44px;height:44px}.kqm-p{padding-right:4px}.kqm-fs .btn{height:40px}.kqm-ds.many{max-height:318px}}',
        '@media (max-width:600px){.kqm{padding:14px 16px;row-gap:12px}.kqm-x .t{min-height:44px}.kqm-x .t>span{display:block}.kqm-x .t>.d::before{content:none}.kqm-g{grid-column:1 / -1;display:grid;grid-template-columns:1fr 1fr}.kqm-g .btn{height:44px}}'
      ].join('\n');
      document.head.appendChild(s);
    }

    K.mail = { strip: strip, calc: M };
    return { dirty: function () { return live(W) && !W.busy && !!$('kqmSub') && form(W) !== W.base; } };
  });
})();
