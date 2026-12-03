/* login-mail.js — 메일 로그인 · 가입 · 비밀번호 찾기 화면 도우미 (2026-12-01 계획 email1201 Task 3)
   · 화면에서 먼저 막을 때(요청 0번) · 가린 메일을 그릴 때 쓴다. 최종 판정은 서버다 — 이 파일이 없어도 화면은 서버 검사만으로 돈다.
   · norm · ok · mask · cleanCode · codeOk · CODE_LEN · PW_MIN · PW_MAX 는 서버 supabase/functions/_shared/login-mail.ts 의
     normMail · mailOk · maskMail · cleanCode · codeOk · CODE_LEN · PW_MIN · PW_MAX 와 같은 답이어야 한다 —
     한쪽을 고치면 다른 쪽도 고친다(web/test/login-mail.test.mjs 가 같음을 시험).
   · PRIVACY_VER = 개인정보 수집 · 이용 안내 판(Task 15) — 서버 PRIVACY_VER · privacy.html 맨 위 판 이름과 같다. 가입 · 메일 등록 요청의 consent 칸 값.
   · 순수 계산만 한다(화면 · 서버를 만지지 않는다). 브라우저(window.LoginMail) · Node(require) 양쪽. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LoginMail = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAIL_MAX = 80, CODE_LEN = 8, PW_MIN = 4, PW_MAX = 64, PRIVACY_VER = '2026-12';
  var MAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/;

  /** 메일 맞춤 — NFKC(전각 ＠ · 전각 글자) → 앞뒤 빈칸 → 소문자. 글이 아니면 ''. */
  function norm(raw) {
    if (typeof raw !== 'string') return '';
    return raw.normalize('NFKC').trim().toLowerCase();
  }

  /** 맞춘 메일의 꼴 — 80자 · 앞부분 점 규칙 · 도메인 조각 하이픈 규칙 · .local 안 됨. */
  function ok(m) {
    if (typeof m !== 'string' || m.length > MAIL_MAX || !MAIL_RE.test(m)) return false;
    var at = m.indexOf('@');
    var local = m.slice(0, at), dom = m.slice(at + 1);
    if (local.charAt(0) === '.' || local.charAt(local.length - 1) === '.' || local.indexOf('..') >= 0) return false;
    var parts = dom.split('.');
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].charAt(0) === '-' || parts[i].charAt(parts[i].length - 1) === '-') return false;
    }
    return !/\.local$/.test(dom);
  }

  /** 가린 메일 — 앞부분 2글자(1~2글자면 1글자) + ***@ + 도메인(28자 넘으면 앞 12 + … + 뒤 14). @ 가 없으면 앞 2글자 + ***. */
  function mask(m) {
    var s = String(m == null ? '' : m);
    var at = s.lastIndexOf('@');
    if (at < 0) return s.slice(0, 2) + '***';
    var local = s.slice(0, at), dom = s.slice(at + 1);
    if (dom.length > 28) dom = dom.slice(0, 12) + '…' + dom.slice(-14);
    return local.slice(0, local.length <= 2 ? 1 : 2) + '***@' + dom;
  }

  /** 인증번호 정리 — NFKC(전각 숫자) → 빈칸 · - 뺌. 글이 아니면 ''. */
  function cleanCode(raw) {
    if (typeof raw !== 'string') return '';
    return raw.normalize('NFKC').replace(/[\s-]/g, '');
  }

  function codeOk(s) { return typeof s === 'string' && /^[0-9]{8}$/.test(s); }

  return { norm: norm, ok: ok, mask: mask, cleanCode: cleanCode, codeOk: codeOk, CODE_LEN: CODE_LEN, PW_MIN: PW_MIN, PW_MAX: PW_MAX, PRIVACY_VER: PRIVACY_VER };
});
