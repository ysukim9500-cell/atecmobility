/* appr-boxes.js — 사업부별 결재란 · 전결 도우미 (2026-12 사업부별 결재란)
   · 결재란 묶음(칸 왼쪽부터 — 서버 supabase/functions/approval-act/kinds.ts BOX_SETS 와 글자 같음, web/test/appr-boxes.test.mjs 가 시험):
       v1 담당 · 팀장 · 실장 · 사업부장 · 대표이사(예전 문서) / v2 담당 · 센터·파트장 · 팀장 · 사업부장 · 대표이사(기본)
       r1 담당 · 팀장 · 실장 · 연구소장 · 대표이사(연구소) / s1 담당 · 파트장 · 팀장 · 실장 · 대표이사(시스템운영실 · 플랫폼개발실)
     넷째 칸 = 맨 위 칸(topBoxOf) · 다섯째 칸 = 대표이사. 묶음은 규칙 주인 조직도 줄의 사업부 이름으로 정한다(setOfDivision).
   · 자리의 층(2026-11-30 결재선 — 직책 이름 대신 자리의 층): 층 = unit(센터·파트 · 연구소의 팀) → team(팀 · 실 · 실 바로 아래 파트) → division.
     그 층 자리 = 사업부 같음 + (사업부 층: 팀 · 센터 칸이 빈 줄 | 팀 층: 팀 같음 · 센터 칸 빔 | 센터 층: 팀 · 센터 같음).
     장 = 직책이 HEAD_ROLES 중 하나. 칸은 층이 아니라 장의 직책으로(ROLE_BOX) — 층의 기본 칸(LEVEL_BOX)은 그 층에 맞는 장이 없을 때 까닭을 붙일 자리.
   · lineAt 은 맨 위 장 채우기를 하지 않는 결재선이다 — 본체(driving-app.js) lineAt 이 그 위에 topFill 을 얹는다.
     selfBox = 규칙 주인이 그 층의 장이라 건너뛴 칸(전결을 한 칸 올릴 때만 쓴다) — 맨 위 장 판정(isTopHead)과 섞지 않는다.
   · 전결(finalBox · finalFor) · 자르기(cutBoxes · cutLine — 대표이사 칸은 어떤 전결이든 자르지 않는다) · 안내 창 판정(askOf) · 문서 금액(docAmount)
     — web/test/appr-cut.test.mjs 가 시험(금액 셈은 서버 expenseTotals(items).cost 와 같음).
   · 순수 계산만 한다(화면 · 서버를 만지지 않는다). 브라우저(window.ApprBoxes) · Node(require) 양쪽. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ApprBoxes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CEO = '대표이사';
  var SETS = {
    v1: ['담당', '팀장', '실장', '사업부장', CEO],
    v2: ['담당', '센터·파트장', '팀장', '사업부장', CEO],
    r1: ['담당', '팀장', '실장', '연구소장', CEO],
    s1: ['담당', '파트장', '팀장', '실장', CEO]
  };
  var SET_NAME = { v2: '기본', r1: '연구소', s1: '실' };
  /** 장의 직책 — 그 층 자리에 이 직책인 분이 그 층의 장이다(대표이사는 들지 않는다). */
  var HEAD_ROLES = ['센터장', '파트장', '팀장', '실장', '공장장', '사업부장', '소장', '연구소장', '지사장', '본부장'];
  /** 직책 → 칸(묶음마다). 표에 없는 직책은 그 묶음 칸에 없다(''). v1 은 예전 문서 묶음이라 결재선을 만들지 않고 맨 위 장 판정에만 쓴다. */
  var ROLE_BOX = {
    v1: { '팀장': '팀장', '실장': '실장', '사업부장': '사업부장', '공장장': '사업부장' },
    v2: { '센터장': '센터·파트장', '파트장': '센터·파트장', '팀장': '팀장', '사업부장': '사업부장', '공장장': '사업부장' },
    r1: { '팀장': '팀장', '실장': '실장', '사업부장': '연구소장', '연구소장': '연구소장', '소장': '연구소장' },
    s1: { '파트장': '파트장', '센터장': '파트장', '팀장': '팀장', '실장': '실장' }
  };
  /** 층의 기본 칸 — 그 층에 칸에 맞는 장이 없을 때 까닭을 붙일 자리. */
  var LEVEL_BOX = {
    v2: { unit: '센터·파트장', team: '팀장', division: '사업부장' },
    r1: { unit: '팀장', team: '실장', division: '연구소장' },
    s1: { unit: '파트장', team: '팀장', division: '실장' }
  };
  var LEVELS = ['unit', 'team', 'division'];

  function t(v) { return String(v == null ? '' : v).trim(); }
  function known(set) { return Object.prototype.hasOwnProperty.call(SETS, set) ? set : 'v2'; }

  /** 맨 위 장 직책 — 그 묶음에서 ROLE_BOX 가 맨 위 칸(넷째 칸)인 직책. */
  var TOP_ROLES = {};
  Object.keys(SETS).forEach(function (s) {
    TOP_ROLES[s] = Object.keys(ROLE_BOX[s]).filter(function (r) { return ROLE_BOX[s][r] === SETS[s][3]; });
  });

  /** 사업부 이름(앞뒤 빈칸 뺀 글) → 묶음. 연구소 r1 · 시스템운영실 · 플랫폼개발실 s1 · 그 밖 · 빈 글 v2. */
  function setOfDivision(d) {
    var s = t(d);
    if (s === '연구소') return 'r1';
    if (s === '시스템운영실' || s === '플랫폼개발실') return 's1';
    return 'v2';
  }
  /** 묶음의 칸 이름(담당 · 대표이사 포함 다섯 칸 — 사본). 모르는 값이면 v2. */
  function labelsOf(set) { return SETS[known(set)].slice(); }
  /** 상신 창 칸 — 담당 밖 넷. */
  function lineBoxes(set) { return labelsOf(set).slice(1, 5); }
  /** 관리자 지정 칸 — 담당 · 대표이사 밖 셋. */
  function apprBoxes(set) { return labelsOf(set).slice(1, 4); }
  /** 맨 위 칸(넷째 칸). */
  function topBoxOf(set) { return labelsOf(set)[3]; }
  /** 직책 → 그 묶음 칸 이름, 없으면 ''. */
  function roleBox(set, role) {
    var m = ROLE_BOX[known(set)], r = t(role);
    return Object.prototype.hasOwnProperty.call(m, r) ? m[r] : '';
  }
  /** 맨 위 장인가 — 직책(조직도 줄 role, 굳은 제출자는 position)이 그 묶음의 TOP_ROLES 에 있음. set 을 안 주면 그 줄 사업부의 묶음. */
  function isTopHead(row, set) {
    if (!row || typeof row !== 'object') return false;
    var role = t(row.role != null ? row.role : row.position);
    var s = set ? known(set) : setOfDivision(row.division);
    return !!role && TOP_ROLES[s].indexOf(role) >= 0;
  }

  /**
   * 조직도(org — 줄 목록) 자리 pos = { division, team, unit } 에 있는 사람(self = 그 사람의 조직도 줄, 부서 미리보기면 null)의 자동 결재선.
   * can(아이디) = 그 아이디가 결재할 수 있는가(앱 계정 · 활성 조직도 줄). 맨 위 장 채우기는 하지 않는다.
   * 돌려주는 값 { set, steps: [{ approver, box }](묶음 칸 차례), notes: [{ box, why, t, keep? }](비운 까닭 — t 는 화면 글), selfBox }
   */
  function lineAt(org, pos, self, can) {
    pos = pos || {};
    var set = setOfDivision(pos.division), labels = SETS[set];
    var steps = [], notes = [], taken = {}, selfBox = '', selfUp = false;
    var rows = Array.isArray(org) ? org : [];
    var ok = typeof can === 'function' ? can : function () { return false; };
    // 그 층의 자리에 있는 분인가 — 사업부 층은 팀 · 센터 칸이 빈 줄, 팀 층은 센터 칸이 빈 줄, 센터 층은 셋이 다 같은 줄
    var same = function (o, key) {
      if ((o.division || '') !== (pos.division || '')) return false;
      if (key === 'division') return !(o.team || '') && !(o.unit || '');
      if ((o.team || '') !== (pos.team || '')) return false;
      if (key === 'team') return !(o.unit || '');
      return (o.unit || '') === (pos.unit || '');
    };
    var isSelf = function (o) { return !!self && (o === self || (o.id != null && o.id === self.id) || (!!self.username && o.username === self.username)); };
    var names = function (l) { return l.map(function (o) { return o.name; }).join('·'); };
    LEVELS.forEach(function (key) {
      if (!pos[key]) return;                                      // 그 층이 없는 자리(팀 직속 등) — 말없이 건너뜀
      var heads = rows.filter(function (o) { return HEAD_ROLES.indexOf(t(o.role)) >= 0 && same(o, key); });
      var mapped = heads.filter(function (o) { return !!roleBox(set, o.role); });
      var lb = LEVEL_BOX[set][key];
      // 그 층 장들의 칸이 갈리면 그 층 칸(LEVEL_BOX) 직책인 장만 본다 — 팀이 적힌 사업부장 줄은 팀 층에서 빼고 사업부 층에서 본다(예전 웹과 같게, 「팀장: 2명」 까닭 없음).
      //   그 층 칸 직책인 장이 없으면 지금 그대로
      if (mapped.some(function (o) { return roleBox(set, o.role) !== roleBox(set, mapped[0].role); })) {
        var own = mapped.filter(function (o) { return roleBox(set, o.role) === lb; });
        if (own.length) mapped = own;
      }
      // 사업부 층에 칸에 맞는 장(팀 · 센터 칸이 빈 줄)이 없으면 — 사업부 안 어느 줄이든 그 층 칸 직책(사업부장 · 연구소장 · 실장 칸)인 분을 본다(예전 웹 「같은 사업부에서 직책이 사업부장인 분」)
      if (key === 'division' && !mapped.length) {
        var up = rows.filter(function (o) { return (o.division || '') === (pos.division || '') && HEAD_ROLES.indexOf(t(o.role)) >= 0 && roleBox(set, o.role) === lb; });
        if (up.length) { heads = up; mapped = up; }
      }
      // 직책이 칸에 없는 장은 칸에 맞는 장이 없을 때만 본다(기본 묶음에 「2명」 까닭이 새로 생기지 않게)
      var cand = mapped.length ? mapped : heads;
      var me = cand.filter(isSelf)[0];
      if (me) {
        // 본인이 그 층의 장 — 같은 칸 장만 있거나 혼자면 그 층을 건너뛴다(지금 그대로).
        // 본인 직책 칸과 다른 칸의 장이 같은 자리에 있으면(팀이 적힌 사업부장 줄의 그 팀 팀장 — 예전 웹과 같게) 그 장은 채우고 본인 칸만 기억한다(selfUp — 위 층의 그 칸은 본인 몫)
        var mb = roleBox(set, me.role), oth = cand.filter(function (o) { return !isSelf(o); });
        selfBox = mb;
        if (!mb || !oth.length || oth.some(function (o) { return roleBox(set, o.role) === mb; })) return;
        selfUp = true; cand = oth; mapped = oth;
      }
      var nb = mapped.length ? roleBox(set, mapped[0].role) : LEVEL_BOX[set][key];
      if (selfUp && nb === selfBox) return;                      // 본인 칸(위 층) — 말없이 건너뜀
      var note = function (why, tail, keep) {
        var n = { box: nb, why: why, t: nb + ': ' + why + (tail || '. 직접 골라 주세요.') };
        if (keep) n.keep = true;
        notes.push(n);
      };
      if (!cand.length) { note('조직도에 직책이 없어요'); return; }
      var on = cand.filter(function (o) { return o.active !== false; });
      if (!on.length) { note('조직도에서 제외된 분뿐이에요(' + names(cand) + ')'); return; }
      if (!mapped.length) {
        var roles = [];
        on.forEach(function (o) { var r = t(o.role); if (roles.indexOf(r) < 0) roles.push(r); });
        note(names(on) + ' 님의 직책(' + roles.join('·') + ')이 이 결재란에 없어요');
        return;
      }
      if (on.length > 1) { note('직책이 ' + on.length + '명이에요(' + names(on) + ')'); taken[nb] = true; return; }
      var h = on[0];
      if (taken[nb]) { note(h.name + ' 님(' + t(h.role) + ')도 이 칸 직책이에요', '. 아래 자리의 장을 넣었어요.', true); return; }
      taken[nb] = true;
      if (!h.username || !ok(h.username)) { note(h.name + ' 님은 앱 계정이 없어요'); return; }
      steps.push({ approver: h.username, box: nb });
    });
    steps.sort(function (x, y) { return labels.indexOf(x.box) - labels.indexOf(y.box); });
    return { set: set, steps: steps, notes: notes, selfBox: selfBox };
  }

  /** 연구소 개인경비 전결 금액 경계 — 이 금액 미만이면 실장, 이상이면 연구소장. */
  var LIMIT = 100000;
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  /**
   * 전결 칸(마지막 칸). kind = '' | 'driving' | 'expense' | 'card'.
   * v1 · v2 사업부장 / r1 운행일지 · 법인카드 연구소장, 개인경비는 금액이 수이고 LIMIT 미만이면 실장(이상 · 모름이면 연구소장) / s1 실장.
   */
  function finalBox(set, kind, amount) {
    var s = known(set);
    if (s === 'r1') return kind === 'expense' && isNum(amount) && amount < LIMIT ? '실장' : '연구소장';
    if (s === 's1') return '실장';
    return '사업부장';
  }
  /** 한 칸 올리기 — selfBox(규칙 주인이 장이라 건너뛴 칸)가 전결 칸과 같거나 위면 selfBox 한 칸 위(맨 위 칸 위 = 대표이사), 아니면 전결 칸. */
  function finalFor(set, kind, amount, selfBox) {
    var fin0 = finalBox(set, kind, amount), b = lineBoxes(set), i = b.indexOf(t(selfBox));
    if (i >= 0 && i >= b.indexOf(fin0)) return b[i + 1] || CEO;
    return fin0;
  }
  /** 자를 칸 — 전결 칸 뒤 칸 가운데 대표이사 밖(전결이 대표이사거나 모르는 칸이면 없음). */
  function cutBoxes(set, fin) {
    var b = lineBoxes(set), i = b.indexOf(t(fin));
    if (i < 0) return [];
    return b.slice(i + 1).filter(function (x) { return x !== CEO; });
  }
  /**
   * 결재선 자르기 — cutBoxes 칸 가운데 keep(손으로 넣은 칸) 밖의 결재자 · 까닭을 뺀다. 대표이사 칸 · 칸 없는 까닭은 늘 둔다.
   * 받은 결재선은 고치지 않는다. cut = 결재자나 까닭이 빠진 칸(묶음 차례, 중복 없음).
   */
  function cutLine(line, set, fin, keep) {
    line = line || {};
    var kp = Array.isArray(keep) ? keep : [];
    var drop = cutBoxes(set, fin).filter(function (x) { return kp.indexOf(x) < 0; });
    var hit = {};
    var stay = function (o) {
      var bx = o && o.box ? o.box : '';
      if (bx && drop.indexOf(bx) >= 0) { hit[bx] = true; return false; }
      return true;
    };
    var steps = (Array.isArray(line.steps) ? line.steps : []).filter(stay);
    var notes = (Array.isArray(line.notes) ? line.notes : []).filter(stay);
    return { steps: steps, notes: notes, cut: drop.filter(function (x) { return hit[x]; }) };
  }
  /**
   * 안내 창 판정 — 전결 뒤 칸(대표이사 밖)에 상신자가 손으로(hand[칸]) 사람을 넣은 첫 칸이면 { box, t }, 없으면 null.
   * 글 머리 = 연구소 개인경비 금액 전결이면 「10만 원 미만은 」, 그 밖이면 「전결이라 」.
   */
  function askOf(set, kind, amount, fin, steps, hand) {
    var h = hand || {}, list = Array.isArray(steps) ? steps : [];
    var bx = cutBoxes(set, fin).filter(function (x) {
      return !!h[x] && list.some(function (s) { return s && s.box === x && !!s.approver; });
    })[0];
    if (!bx) return null;
    var why = known(set) === 'r1' && kind === 'expense' && isNum(amount) && amount < LIMIT ? '10만 원 미만은 ' : '전결이라 ';
    return { box: bx, t: why + t(fin) + '님 결재로 끝나요. ' + bx + '님 칸을 그대로 둘까요?' };
  }
  /** 개인경비 문서 금액 — 서버 expenseTotals(items).cost 와 같은 셈(줄마다 반올림해 더함). */
  function docAmount(items) {
    var sum = 0;
    (Array.isArray(items) ? items : []).forEach(function (it) { sum += Math.round(Number(it && it.amount) || 0); });
    return sum;
  }

  return {
    CEO: CEO, SETS: SETS, SET_NAME: SET_NAME, HEAD_ROLES: HEAD_ROLES, ROLE_BOX: ROLE_BOX, LEVEL_BOX: LEVEL_BOX, TOP_ROLES: TOP_ROLES,
    setOfDivision: setOfDivision, labelsOf: labelsOf, lineBoxes: lineBoxes, apprBoxes: apprBoxes, topBoxOf: topBoxOf, roleBox: roleBox,
    isTopHead: isTopHead, lineAt: lineAt,
    LIMIT: LIMIT, finalBox: finalBox, finalFor: finalFor, cutBoxes: cutBoxes, cutLine: cutLine, askOf: askOf, docAmount: docAmount
  };
});
