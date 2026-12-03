/* fin-dl.js — 결재 완료 문서 「각각 받기」 실행기 (2026-12-03 시안 B)
   ---------------------------------------------------------------------------
   관리자 결정: 고른 문서를 PDF 한 파일로 묶지 않고 문서마다 따로 받는다(팀을 고르면 팀 전체가 골라지지만 파일은 각각).
   화면·서버와 상관없는 순수 차례 실행기 — driving-app.js(finEach)가 쓰고, test/fin-dl.test.js 가 브라우저 없이 시험한다.

     FinDl.run({
       items:  [ … ],                         받을 차례 그대로(표에 보이는 차례 — 팀 → 파트·센터 → 이름)
       make:   function (item) → Promise<{ bytes, file, … }>   문서 하나를 만든다(줄 「PDF」 단추와 같은 길)
       save:   function (out, item)           파일 하나 저장(브라우저 내려받기)
       log:    function (item, out)           출력 기록 한 번(저장 뒤 — 줄 창의 「다운로드」와 같다)
       check:  function (item, out) → '' | 글  확인 필요(총계 다름 · 사진 못 불러옴) — 받기는 그대로
       stop:   function () → true 면 멈춤     파일 사이에서만 본다(만드는 중인 파일은 끝까지 받는다)
       gap:    파일 사이 쉼(ms, 기본 600)     브라우저가 여러 파일 받기를 한 번 묻고 이어 받게
       wait:   function (ms) → Promise        시험에서 바꿔 끼운다(기본 setTimeout)
       onStep: function (i, n, item)          i 번째(1부터)를 만들기 시작할 때
     }) → Promise<{ ok: [item], fail: [{ item, err }], warn: [{ item, why }], stopped: bool }>

   ★ 실패해도 다음 문서로 넘어간다(끝에 이름을 모아 알린다). 저장 · 기록에서 난 오류도 그 문서 실패로 센다(기록 실패는 화면 쪽이 삼킨다).
   ★ 결과 프로미스는 거부되지 않는다.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FinDl = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /** 한 번에 받는 상한 — 예전 묶음(사진 든 PDF 를 모두 메모리에 쌓아 합침)과 같은 20건. 각각 받기는 파일마다 비워 메모리는 쌓이지 않지만
   *  문서 하나에 몇 초(사진)라 20건이면 몇 분 걸린다 — 상한은 그대로 두고 나눠 받게 한다(2026-12-03). */
  var MAX = 20;
  var GAP = 600;
  function sleep(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function run(o) {
    o = o || {};
    var items = (o.items || []).slice(), n = items.length;
    var wait = typeof o.wait === 'function' ? o.wait : sleep;
    var gap = o.gap == null ? GAP : Math.max(0, Number(o.gap) || 0);
    var stop = typeof o.stop === 'function' ? o.stop : function () { return false; };
    var res = { ok: [], fail: [], warn: [], stopped: false };
    var i = 0;
    function next() {
      if (i >= n) return Promise.resolve(res);
      if (stop()) { res.stopped = true; return Promise.resolve(res); }
      var item = items[i++], first = i === 1;
      return (first || !gap ? Promise.resolve() : wait(gap)).then(function () {
        // 쉬는 동안 그만을 눌렀으면 여기서 멈춘다(쉼 뒤 첫 일)
        if (!first && stop()) { res.stopped = true; i = n; return null; }
        try { if (o.onStep) o.onStep(i, n, item); } catch (e) { }
        return Promise.resolve().then(function () { return o.make(item); }).then(function (out) {
          if (!out || !out.bytes) throw new Error('만든 문서가 없어요');
          o.save(out, item);
          res.ok.push(item);
          try { if (o.log) o.log(item, out); } catch (e) { }
          var why = '';
          try { why = o.check ? o.check(item, out) || '' : ''; } catch (e) { why = ''; }
          if (why) res.warn.push({ item: item, why: why });
        }).catch(function (err) { res.fail.push({ item: item, err: err }); });
      }).then(function () { return i >= n && res.stopped ? res : next(); });
    }
    return next().catch(function () { return res; });
  }
  return { run: run, MAX: MAX, GAP: GAP };
});
