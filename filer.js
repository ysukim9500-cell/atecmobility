/* filer.js — 법인차 계정 문서의 실제 제출자 도우미 (2026-12-01, 설계 docs/superpowers/specs/2026-11-30-corpcar-filer-design.md §7)
   · 법인차(공용) 계정이 상신한 문서는 요약에 제출자가 굳어 있다 — snapshot.filer = { org_id, name, division, team, unit, position, username|null, car }.
     화면 어디서나 그 문서의 사람 = 「제출자 이름 · 법인차 이름」 · 자리(묶기 · 거르기) = 제출자의 조직도 자리. 제출자가 없는 문서(일반 계정 · 예전 문서)는
     부르는 쪽이 주는 계정 이름 · 자리 그대로(지금과 같다).
   · person · labelOf · fromOrg 는 서버 supabase/functions/approval-act/filer.ts 의 filerPerson · filerLabel · filerFromRow 와 같아야 한다 —
     한쪽을 고치면 다른 쪽도 고친다(web/test/filer.test.mjs 가 같음을 시험).
   · 운영 DB(jsonb)는 filer 의 키 차례를 바꿔 돌려준다 — 제출자끼리는 org_id 로 견준다(JSON 글로 견주지 않는다).
   · filer.username 은 상신 때 그 조직도 줄에 이어져 있던 계정 — 지금은 없거나 쉬는 계정일 수 있다(있다고 믿지 않는다).
   · 순수 계산만 한다(화면 · 서버를 만지지 않는다). 브라우저(window.Filer) · Node(require) 양쪽. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Filer = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** 서버 filer.ts 의 t 와 같다 — 무엇이든 글로 바꾸고 앞뒤 빈칸을 뺀다(null · undefined 는 ''). */
  function t(v) { return String(v == null ? '' : v).trim(); }
  /** 굳은 값 읽기 — 글일 때만 앞뒤 빈칸을 뺀 글, 아니면 ''(서버 notify.ts filerOfAp 와 같은 읽기). */
  function tx(v) { return typeof v === 'string' ? v.trim() : ''; }
  /** 찾는 말 · 견줄 글 — 빈칸을 모두 빼고 작은 글자로. */
  function norm(v) { return String(v == null ? '' : v).replace(/\s+/g, '').toLowerCase(); }
  function nameFn(nameOf) { return typeof nameOf === 'function' ? nameOf : function (u) { return u; }; }

  /** 문서(결재 줄) a 에 굳은 제출자 — 요약 filer 가 객체이고 org_id 가 양의 정수 · 이름(앞뒤 빈칸 뺀)이 있을 때만, 아니면 null.
   *  돌려주는 것은 굳힌 꼴의 키 차례로 맞춘 새 객체(글은 앞뒤 빈칸 뺌 · 이어진 계정이 비면 null). */
  function of(a) {
    var s = a && typeof a === 'object' ? a.snapshot : null;
    var f = s && typeof s === 'object' ? s.filer : null;
    if (!f || typeof f !== 'object' || Array.isArray(f)) return null;
    var id = f.org_id, name = tx(f.name);
    if (typeof id !== 'number' || !isFinite(id) || Math.floor(id) !== id || id <= 0 || !name) return null;
    return { org_id: id, name: name, division: tx(f.division), team: tx(f.team), unit: tx(f.unit), position: tx(f.position),
      username: tx(f.username) || null, car: tx(f.car) };
  }
  /** 서버 filerLabel 과 같다 — 「제출자 이름 · 법인차 이름」(법인차 이름이 비면 제출자 이름만). */
  function labelOf(f) {
    var name = t(f && f.name), car = t(f && f.car);
    return car ? name + ' · ' + car : name;
  }
  /** 문서 a 의 사람 이름 — 제출자가 있으면 제출자 이름, 없으면 nameOf(계정)(지금 그대로). */
  function name(a, nameOf) {
    var f = of(a);
    return f ? f.name : nameFn(nameOf)(a ? a.username : undefined);
  }
  /** 문서 a 의 사람(화면 글) — 제출자가 있으면 「제출자 · 법인차」, 없으면 nameOf(계정)(지금 그대로).
   *  법인차 이름이 비어 굳었으면 그 계정 이름으로 채운다(의견 줄 이름과 같은 차례 — filer.car → 계정 이름 → 아이디, 서버는 늘 채운다). */
  function label(a, nameOf) {
    var f = of(a), nm = nameFn(nameOf);
    if (!f) return nm(a ? a.username : undefined);
    return labelOf({ name: f.name, car: f.car || t(nm(a.username)) });
  }
  /** 문서 a 의 제출자 자리 { div, team, unit } — 제출자가 없으면 null(부르는 쪽이 계정 자리로). */
  function path(a) {
    var f = of(a);
    return f ? { div: f.division, team: f.team, unit: f.unit } : null;
  }
  /** 서버 filerPerson 과 같다 — 문서 머리의 사람 { name, dept, position }. dept = [팀, 센터·파트] 중 빈 것을 빼고 ' ' 로 이은 글 || 사업부. */
  function person(f) {
    return { name: t(f.name), dept: [t(f.team), t(f.unit)].filter(Boolean).join(' ') || t(f.division), position: t(f.position) };
  }
  /** 서버 filerFromRow 와 같다 — 조직도 줄 → 굳힐 제출자. isCar(아이디) = 그 계정이 법인차인가 · carName = 상신하는 법인차 계정 이름.
   *  이어진 계정(앞뒤 빈칸 뺀 글)이 있고 법인차가 아닐 때만 username, 아니면 null. position = 직책(role) → 없으면 직급(rank). */
  function fromOrg(row, isCar, carName) {
    var linked = t(row.username);
    var linkedIsCar = linked ? !!(typeof isCar === 'function' && isCar(linked)) : false;
    return {
      org_id: Number(row.id),
      name: t(row.name),
      division: t(row.division),
      team: t(row.team),
      unit: t(row.unit),
      position: t(row.role) || t(row.rank),
      username: linked && !linkedIsCar ? linked : null,
      car: t(carName),
    };
  }
  /** 제출자 고르기 목록 — 활성(active !== false) · 이름 있는 조직도 줄을 { row, carLinked }(carLinked = 법인차 계정에 이어진 줄)로.
   *  o = { isCar(아이디), home: 법인차 계정 자신의 조직도 자리 { division, team, unit } | null, q: 찾는 말 }.
   *  찾는 말은 빈칸 · 대소문자 무시로 이름 · 사업부 · 팀 · 센터·파트 · 직급 · 직책에서(아이디는 보지 않는다).
   *  차례 = 자리 [같은 센터·파트(home 에 센터·파트가 있고 사업부 · 팀 · 센터·파트가 같음) · 같은 팀 · 같은 사업부 · 그 밖] → 이름(가나다) →
   *  법인차에 이어진 줄은 같은 이름의 다른 줄 뒤 → 조직도 차례(sort) → 줄 번호. */
  function candidates(org, o) {
    o = o || {};
    var isCar = typeof o.isCar === 'function' ? o.isCar : function () { return false; };
    var home = o.home && typeof o.home === 'object' ? o.home : null;
    var hd = home ? t(home.division) : '', ht = home ? t(home.team) : '', hu = home ? t(home.unit) : '';
    var q = norm(o.q), out = [];
    (Array.isArray(org) ? org : []).forEach(function (row) {
      if (!row || typeof row !== 'object' || row.active === false || !t(row.name)) return;
      if (q && ![row.name, row.division, row.team, row.unit, row.rank, row.role].some(function (v) { return norm(v).indexOf(q) >= 0; })) return;
      var d = t(row.division), tm = t(row.team), u = t(row.unit), linked = t(row.username);
      var tier = hu && d === hd && tm === ht && u === hu ? 0 : ht && d === hd && tm === ht ? 1 : hd && d === hd ? 2 : 3;
      var so = Number(row.sort);
      out.push({ row: row, carLinked: !!(linked && isCar(linked)), tier: tier, name: t(row.name), sort: isFinite(so) && row.sort !== null && row.sort !== '' ? so : Infinity,
        id: Number(row.id) });
    });
    out.sort(function (x, y) {
      return x.tier - y.tier || x.name.localeCompare(y.name, 'ko') || (x.carLinked ? 1 : 0) - (y.carLinked ? 1 : 0) ||
        (x.sort === y.sort ? 0 : x.sort < y.sort ? -1 : 1) || (x.id === y.id ? 0 : x.id < y.id ? -1 : 1);
    });
    return out.map(function (x) { return { row: x.row, carLinked: x.carLinked }; });
  }
  /** 처음 값 — me(법인차 계정)의 문서 중 제출자가 든 가장 최근 상신(submitted_at)의 제출자 줄 번호. 없으면 null. */
  function lastOrgId(docs, me) {
    var best = null, bt = -Infinity;
    (Array.isArray(docs) ? docs : []).forEach(function (a) {
      if (!a || a.username !== me) return;
      var f = of(a);
      if (!f) return;
      var ms = Date.parse(a.submitted_at || '');
      if (!isFinite(ms)) ms = -Infinity;
      if (best === null || ms > bt) { best = f.org_id; bt = ms; }
    });
    return best;
  }

  return { of: of, labelOf: labelOf, name: name, label: label, path: path, person: person, fromOrg: fromOrg, candidates: candidates, lastOrgId: lastOrgId };
});
