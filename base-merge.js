/* base-merge.js — 연말 기본지급액 1월분 합산 도우미 (2026-11-30)
   · 이 파일은 서버 supabase/functions/_shared/base-merge.ts 와 같아야 한다 — 한쪽을 고치면 다른 쪽도 고친다(web/test/base-merge.test.mjs 가 같음을 시험).
   · 순수 계산만 한다(화면·서버를 만지지 않는다). 브라우저(window.BaseMerge)·Node(require) 양쪽. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BaseMerge = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DEC_NOTE = '기본지급액은 1월분에 합산해요';
  var DEC_SELF_NOTE = '1월 운행 없음 — 기본지급액을 이 문서에서 받아요';
  var JAN_LIVE_NOTE = '상신하면 12월분 2차 km를 더하고 이미 받은 금액을 빼서 다시 계산해요';

  /** 기본지급액 — 사내 양식 수식(sheetpdf.js basePay 와 같다). */
  function basePay(km) {
    if (km <= 499) return 0;
    if (km <= 999) return 70000;
    if (km <= 1499) return 90000;
    if (km <= 1999) return 110000;
    if (km <= 2499) return 130000;
    return 150000;
  }
  /** 계기판 값 정수 — 문서와 같은 규칙(driving-app.js odoInt: 숫자 아님 → 0, 아니면 반올림). */
  function odoInt(v) {
    var n = Number(v);
    return (!isFinite(n)) ? 0 : Math.round(n);
  }
  function plateOf(t) { return t.plate_no == null ? '' : String(t.plate_no); }
  function counts(t) { return t && !t.deleted_at && t.purpose === '일반업무'; }

  /** 시트 km — 그 차의 일반업무 · 안 지운 운행의 (끝 − 시작) 합(각각 반올림 뒤, 역행은 음수 그대로). */
  function sheetKm(trips, plate) {
    var sum = 0, p = String(plate == null ? '' : plate);
    (trips || []).forEach(function (t) {
      if (!counts(t) || plateOf(t) !== p) return;
      sum += odoInt(t.end_odometer) - odoInt(t.start_odometer);
    });
    return sum;
  }
  /** 차 번호마다 sheetKm (일반업무 · 안 지운 운행이 1건 이상인 차만). */
  function carryKm(trips) {
    var out = {};
    (trips || []).forEach(function (t) {
      if (!counts(t)) return;
      var p = plateOf(t);
      if (!Object.prototype.hasOwnProperty.call(out, p)) out[p] = sheetKm(trips, p);
    });
    return out;
  }
  /** self 면 차마다 basePay(km), 아니면 {}. */
  function paidOf(km, self) {
    var out = {};
    if (!self) return out;
    Object.keys(km || {}).forEach(function (k) { out[k] = basePay(km[k]); });
    return out;
  }
  function decAmount(km, self) { return self ? basePay(km) : 0; }
  function janAmount(km1, carry, paid) { return Math.max(0, basePay(km1 + carry) - paid); }

  function comma(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function md(s) { return String(s).slice(5, 7) + '.' + String(s).slice(8, 10); }
  /** 고정 문구 「12월분 2차(MM.DD~MM.DD) N km 포함 · 기준 M km」(+「 · 2차에서 받은 P원 뺌」) — km 앞 공백 없음. */
  function janNote(carry, lo, hi, km1, paid) {
    var s = '12월분 2차(' + md(lo) + '~' + md(hi) + ') ' + comma(carry) + 'km 포함 · 기준 ' + comma(km1 + carry) + 'km';
    if (paid > 0) s += ' · 2차에서 받은 ' + comma(paid) + '원 뺌';
    return s;
  }

  return { basePay: basePay, sheetKm: sheetKm, carryKm: carryKm, paidOf: paidOf, decAmount: decAmount, janAmount: janAmount,
    janNote: janNote, DEC_NOTE: DEC_NOTE, DEC_SELF_NOTE: DEC_SELF_NOTE, JAN_LIVE_NOTE: JAN_LIVE_NOTE };
});
