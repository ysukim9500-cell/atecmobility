/* ═══════════════════════════════════════════════════════════════════════════
   comments.js — 결재 의견 순수 계산(2026-11-26 묶음 D · 2026-12-01 의견 멘션 칩)
   ---------------------------------------------------------------------------
   · rowsOf · sigAll · countOf   의견 줄 고르기 · 바뀜 판단 · 개수
   · srcLabel · canEdit          줄의 출처 글 · 고칠 수 있는가(본인 + 반려 사유 아님)
   · count · clean               글자 수(코드 포인트) · 1,000자 넘음 · 글 정리(서버 note.ts cleanText 와 같다)
   · atQuery · pickList · applyPick   「@」 로 사람 부르기(찾기 · 목록 · 끼우기)
   · keepMentions · marks        글에 남은 「@이름」 만 부른 사람으로 · 글을 조각으로(HTML 은 만들지 않는다 — 그리는 쪽이 esc)
   · pickName · plainMentions    보이는 이름 고르기(후보 가운데 글에 「@후보」가 있는 첫 것) · 부른 이름 앞 「@」만 뺀 글(title · 읽기용)
   · chipify · atQueryIn · mentionsOf   칩 칸 — 글을 칩 조각으로 · 칩(구멍)을 아는 「@」 찾기 · 칩의 부른 사람(아이디)
   멘션 찾기 규칙 = web/test/fixtures/mention-vectors.json(서버 comment-view.ts mentionParts 와 같은 약속 — 글자 그대로 견준다):
     부른 이름(앞뒤 빈칸 뺌 · 빈 것 버림 · 같은 것 한 번)을 긴 것부터 · 「@」 바로 뒤가 맞으면 「@이름」 한 조각 · 앞뒤 글자는 보지 않는다.
   브라우저 window.AtecComments · Node module.exports. ES5 꼴(빌드 없음). DOM 을 만지지 않는다.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.AtecComments = factory(root);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX = 1000, MENTION_MAX = 10, Q_MAX = 10, PICK_MAX = 8;

  function cpLen(s) { return Array.from(String(s == null ? '' : s)).length; }
  function isSpace(ch) { return /\s/.test(ch); }

  /** 그 문서(kind · id)의 줄 — 등록 시각 → id 차례. */
  function rowsOf(list, kind, id) {
    var out = [], i;
    list = list || [];
    for (i = 0; i < list.length; i++) {
      var r = list[i];
      if (r && r.kind === kind && Number(r.approval_id) === Number(id)) out.push(r);
    }
    out.sort(function (a, b) {
      var x = String(a.created_at || ''), y = String(b.created_at || '');
      if (x !== y) return x < y ? -1 : 1;
      return Number(a.id) - Number(b.id);
    });
    return out;
  }

  /** 바뀜 판단 글 — id@edited_at 을 id 차례로 이었다(받은 차례와 상관없다). */
  function sigAll(list) {
    var a = (list || []).slice().sort(function (p, q) { return Number(p.id) - Number(q.id); });
    return a.map(function (r) { return r.id + '@' + (r.edited_at || ''); }).join(',');
  }

  function countOf(list, kind, id) { return rowsOf(list, kind, id).length; }

  function srcLabel(row) {
    var s = row && row.src;
    return s === 'submit' ? '상신 의견' : s === 'approve' ? '승인 의견' : s === 'reject' ? '반려 사유' : '';
  }

  function canEdit(row, me) { return !!row && !!me && row.author === me && row.src !== 'reject'; }

  /* 서버 note.ts cleanText 와 같은 글 정리 — 글자 수를 서버가 세는 글과 맞춘다(NFC · 줄바꿈 · 보이지 않는 글자 · 줄 끝 빈칸 · 빈 줄 둘까지 · 앞뒤 빈칸) */
  var INVISIBLE = [[0x00, 0x09], [0x0B, 0x1F], [0x7F, 0x84], [0x86, 0x9F], [0x200B, 0x200F], [0x202A, 0x202E], [0x2060, 0x2064], [0xFEFF, 0xFEFF], [0xFFF9, 0xFFFC]];
  function cleanText(raw) {
    var s = String(raw == null ? '' : raw);
    s = (s.normalize ? s.normalize('NFC') : s).replace(/\r\n?/g, '\n');
    var out = '';
    Array.from(s).forEach(function (ch) {
      var cp = ch.codePointAt(0), i;
      if (cp === 0x85 || cp === 0x2028 || cp === 0x2029) { out += '\n'; return; }
      if (cp === 0x09) { out += ' '; return; }
      if (cp === 0x0A) { out += ch; return; }
      for (i = 0; i < INVISIBLE.length; i++) if (cp >= INVISIBLE[i][0] && cp <= INVISIBLE[i][1]) return;
      out += ch;
    });
    return out.split('\n').map(function (l) { return l.replace(/\s+$/, ''); }).join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '');
  }

  function count(text) {
    var n = cpLen(cleanText(text));
    return { n: n, over: n > MAX };
  }

  /** 커서 앞 가장 가까운 「@」 — 글 처음이거나 빈칸·줄바꿈 뒤, 사이에 빈칸이 없고 10자 이하일 때만. */
  function atQuery(text, caret) {
    text = String(text == null ? '' : text);
    var c = typeof caret === 'number' ? caret : text.length;
    if (c < 0 || c > text.length) c = text.length;
    var head = text.slice(0, c), at = head.lastIndexOf('@');
    if (at < 0) return null;
    if (at > 0 && !isSpace(head.charAt(at - 1))) return null;
    var q = head.slice(at + 1);
    if (/\s/.test(q) || cpLen(q) > Q_MAX) return null;
    return { from: at, q: q };
  }

  /** 목록 — 이름에 q 가 든 사람(본인 빼고) 8명까지 · 이름 → 소속 차례. sub 는 같은 이름을 가르는 둘째 줄. */
  function pickList(people, q, me) {
    var out = [], i;
    q = String(q == null ? '' : q);
    people = people || [];
    for (i = 0; i < people.length; i++) {
      var p = people[i];
      if (!p || !p.username || p.username === me || !p.name) continue;
      if (q && String(p.name).indexOf(q) < 0) continue;
      out.push({ username: p.username, name: p.name, sub: [p.dept, p.title].filter(Boolean).join(' · ') });
    }
    out.sort(function (a, b) {
      if (a.name !== b.name) return a.name < b.name ? -1 : 1;
      if (a.sub !== b.sub) return a.sub < b.sub ? -1 : 1;
      return a.username < b.username ? -1 : a.username > b.username ? 1 : 0;
    });
    return out.slice(0, PICK_MAX);
  }

  /** 「@q」 를 「@이름 」 으로 — 커서는 그 뒤. at = atQuery 의 결과. */
  function applyPick(text, caret, at, person) {
    text = String(text == null ? '' : text);
    var c = typeof caret === 'number' ? caret : text.length;
    var ins = '@' + person.name + ' ';
    return { text: text.slice(0, at.from) + ins + text.slice(c), caret: at.from + ins.length };
  }

  /** 글에 「@이름」 이 남은 사람만 · 중복 없이 · 10명. */
  function keepMentions(text, picked) {
    var out = [], seen = {}, i;
    text = String(text == null ? '' : text);
    picked = picked || [];
    for (i = 0; i < picked.length && out.length < MENTION_MAX; i++) {
      var p = picked[i];
      if (!p || !p.username || !p.name || seen[p.username]) continue;
      if (text.indexOf('@' + p.name) < 0) continue;
      seen[p.username] = 1;
      out.push(p.username);
    }
    return out;
  }

  /* 부른 이름 목록 — 앞뒤 빈칸 뺌 · 빈 것 버림 · 같은 것 한 번 · 긴 것 먼저(길이는 UTF-16). 모양(NFC 등)은 바꾸지 않는다 — 글자 그대로 견준다. */
  function nameList(names) {
    var out = [], i;
    names = names || [];
    for (i = 0; i < names.length; i++) {
      var n = String(names[i] == null ? '' : names[i]).trim();
      if (n && out.indexOf(n) < 0) out.push(n);
    }
    return out.sort(function (a, b) { return b.length - a.length; });
  }

  /** 글을 조각으로 — 불린 이름의 「@이름」 조각만 at:true(멘션 찾기 규칙 — 머리 주석). 긴 이름 먼저 · 앞뒤 글자는 보지 않는다. */
  function marks(text, names) {
    text = String(text == null ? '' : text);
    var toks = nameList(names).map(function (n) { return '@' + n; }), i;
    var out = [], buf = '', pos = 0;
    function flush() { if (buf) { out.push({ t: buf, at: false }); buf = ''; } }
    while (pos < text.length) {
      var hit = '';
      for (i = 0; i < toks.length; i++) if (text.substr(pos, toks[i].length) === toks[i]) { hit = toks[i]; break; }
      if (hit) { flush(); out.push({ t: hit, at: true }); pos += hit.length; }
      else { buf += text.charAt(pos); pos++; }
    }
    flush();
    return out;
  }

  /** 보이는 이름 — 후보(앞뒤 빈칸 뺌) 가운데 글에 「@후보」가 있는 첫 것 · 없으면 빈 글(그 사람은 글 모양으로 남는다). */
  function pickName(body, cands) {
    var i;
    body = String(body == null ? '' : body);
    cands = cands || [];
    for (i = 0; i < cands.length; i++) {
      var c = String(cands[i] == null ? '' : cands[i]).trim();
      if (c && body.indexOf('@' + c) >= 0) return c;
    }
    return '';
  }

  /** 부른 이름 앞 「@」만 뺀 글(title · 화면 읽기용) — 그 밖의 「@」는 그대로. */
  function plainMentions(text, names) {
    return marks(text, names).map(function (m) { return m.at ? m.t.slice(1) : m.t; }).join('');
  }

  /**
   * 칩 칸 조각 — 부른 이름의 「@이름」은 모두 칩(at:true · u 아이디 · n 이름 · s 소속 줄). 아이디 · 이름(앞뒤 빈칸 뺌)이 빈 사람은 뺀다.
   * 저장 글에는 어느 「@이름」이 누구였는지 없으므로 같은 이름은 나온 차례대로 그 이름 사람(picks 차례)에 붙이고, 모자라면 마지막 사람.
   */
  function chipify(text, picks) {
    var ppl = [], seen = [], nth = [], i;
    picks = picks || [];
    for (i = 0; i < picks.length; i++) {
      var p = picks[i], n = p ? String(p.name == null ? '' : p.name).trim() : '';
      if (p && p.username && n) ppl.push({ u: p.username, n: n, s: p.sub == null ? '' : String(p.sub) });
    }
    return marks(text, ppl.map(function (x) { return x.n; })).map(function (m) {
      if (!m.at) return m;
      var n = m.t.slice(1), same = ppl.filter(function (x) { return x.n === n; }), j = seen.indexOf(n);
      if (j < 0) { j = seen.length; seen.push(n); nth.push(0); }
      var who = same[Math.min(nth[j]++, same.length - 1)];
      return { t: m.t, at: true, u: who.u, n: who.n, s: who.s };
    });
  }

  /**
   * atQuery 와 같되 칩 자리(holes — 값 자리 [시작, 끝))의 글자는 보지 않는다: 커서 앞으로 가다 칩을 만나면 없음 ·
   * 「@」 바로 앞이 칩이거나 빈칸이 아니면 없음(칩 바로 뒤 「@」은 목록을 안 띄운다). 칩이 없으면 atQuery 와 같은 답.
   */
  function atQueryIn(text, caret, holes) {
    text = String(text == null ? '' : text);
    var c = typeof caret === 'number' ? caret : text.length, i;
    if (c < 0 || c > text.length) c = text.length;
    holes = holes || [];
    function inHole(k) {
      for (var h = 0; h < holes.length; h++) if (holes[h] && k >= holes[h][0] && k < holes[h][1]) return true;
      return false;
    }
    for (i = c - 1; i >= 0; i--) {
      if (inHole(i)) return null;
      if (text.charAt(i) !== '@') continue;
      if (i > 0 && (inHole(i - 1) || !isSpace(text.charAt(i - 1)))) return null;
      var q = text.slice(i + 1, c);
      if (/\s/.test(q) || cpLen(q) > Q_MAX) return null;
      return { from: i, q: q };
    }
    return null;
  }

  /** 칩 칸의 부른 사람(아이디) — 한 사람 한 번 · 먼저 prior 차례(칩에 남은 사람만 — 고치기의 처음 멘션) · 그다음 칩 차례 · 10명까지. */
  function mentionsOf(picks, prior) {
    var ids = [], out = [], i;
    picks = picks || [];
    prior = prior || [];
    for (i = 0; i < picks.length; i++) if (picks[i] && picks[i].username) ids.push(picks[i].username);
    for (i = 0; i < prior.length && out.length < MENTION_MAX; i++) if (ids.indexOf(prior[i]) >= 0 && out.indexOf(prior[i]) < 0) out.push(prior[i]);
    for (i = 0; i < ids.length && out.length < MENTION_MAX; i++) if (out.indexOf(ids[i]) < 0) out.push(ids[i]);
    return out;
  }

  return {
    MAX: MAX, MENTION_MAX: MENTION_MAX,
    rowsOf: rowsOf, sigAll: sigAll, countOf: countOf, srcLabel: srcLabel, canEdit: canEdit, count: count, clean: cleanText,
    atQuery: atQuery, pickList: pickList, applyPick: applyPick, keepMentions: keepMentions, marks: marks,
    pickName: pickName, plainMentions: plainMentions, chipify: chipify, atQueryIn: atQueryIn, mentionsOf: mentionsOf
  };
});
