/* ═══════════════════════════════════════════════════════════════════════════
   drv-quote.js — 견적 결재(2026-12-07, 계획 docs/superpowers/plans/2026-12-05-quote-system.md Task 11 · 설계 §5.3 흐름 · §5.8 화면)
   ---------------------------------------------------------------------------
   네 번째 결재 문서. 기간이 없다 — 결재 건 번호 = 견적 id(3,000,000 부터). 결재 방식(결재란 · 결재선 · 결재함)은 driving-app.js 것을 kind:'quote' 로 부른다.
   화면: q_list(견적 목록 — 내 견적 / 우리 부서 견적 · 찾기) · q_doc/<번호>(한 건) · q_new(새 견적 창 — 빈 견적 또는 지난 견적 복사)
   ★ 읽기는 RLS(quote_docs · quote_approvals · quote_customers — 볼 권한은 서버 quote_can_see). 쓰기 · 파일 · 검토는 모두 서버 기능 quote-act.
     지적 글은 quote-act get/review 가 보는 사람마다 가려서 준다 — 가려진 글은 그대로 글로 보인다(웹은 가린 것을 풀지 않는다).
   ★ 올리기: upload_url → 서명 주소로 PUT(Content-Type xlsx) → register(서버가 파일을 읽어 판을 만든다). 진행 글은 판 머리 줄 안 고정 자리(#qUpSt)에만.
   ★ 검토: review → 지적 카드(확인 먼저 · 참고 뒤 — 처리해도 카드 자리가 바뀌지 않는다, QuoteView.ordered) · 카드마다 [고침] [그대로].
     그대로를 누른 순간에만 사유 칸을 펼친다(아래가 한 번 밀린다 — 펼친 칸은 높이 고정이라 적는 동안은 움직이지 않는다). 사유는 적는 대로 조금 뒤 저장(mark).
   ★ 적는 동안 화면이 움직이지 않게: 상태 줄 · 저장 글 · 단추 옆 이유 글은 높이 고정, 적는 동안에는 화면을 다시 그리지 않고 그 자리 글자만 바꾼다.
   ★ 상신: 아래 고정 줄 [검토 받기] [상신] [취소]. 상신은 QuoteView.canSubmit 이 될 때만 켜지고, 꺼지면 이유를 단추 옆 고정 자리(#qWhy)에.
     상신 창은 본체 openSubmit('quote') — 본문에 더할 칸(submitExtra) = { quote_id, ver, review_id }(서버 approval-act/quote.ts 가 다시 본다).
   숫자는 QuoteView.won(정규식 쉼표 — toLocaleString 금지) · 문자열 비교는 < > · 화면 글은 해요체.
   ── Task 12(2026-12-07) ──
   ★ 단가표 q_price: price_list → 분류별 표 · 값 없으면 — · 「확인 필요」 · 줄마다 [이력](펼치면 최근 5개 — 누른 순간에만 아래가 밀린다).
     [고치기]는 quote_price 권한(프로필 perms) 또는 최고 관리자에게만 보인다(서버 quote_price_set 이 다시 본다). 고치기 창 = 새 값 · 사유(2~300자), [저장][취소].
   ★ 질의 기록: q_doc 고객 질의 칸 [기록 추가] → 창(날짜 · 경로 · 요지 · 첨부) [기록 추가][취소]. 첨부는 upload_url(purpose log) → PUT → log_add 의 attach_path.
   ★ 결재 끝 줄(#qDone, 결재 끝일 때만): [고객 제출본 받기](download_url submit · 굳힌 판) [수주][실주][보류](만든 사람 — 창에서 메모 선택) [새 판 만들기](create copy_from).
     단추 자리는 수주 결과가 바뀌어도 그대로(눌림 표시는 글 굵기를 바꾸지 않는다 · 메모 줄 높이 고정).
   ★ 결재 끝난 견적 q_fin: 본체 결재 완료 문서 팀 카드(C.fin.board 'quote') — 줄마다 [제출본][열기] · 출력 딱지(C.prints 'quote' — 출력 = 제출본 엑셀 또는 결재 문서 PDF 받기 — 제출본은 서버가, PDF는 웹이 남긴다 · 화면 말은 본체와 같은 출력).
     PDF(2026-12-08 Task 13): 사내 결재 PDF(SheetPdf.buildQuote) — 고르기 · 묶어 받기 · 줄 ⋯ 「결재 문서 PDF 다운로드」. 줄 단추 [제출본][열기]는 그대로(제출본 = 고객용 엑셀).
   ── Task 12-2(2026-12-07) 나중에 찾아보기 ──
   ★ 견적 목록 줄은 서버 quote-act list(볼 권한 안 · 한 쪽 50줄 · KST 날짜)로 받는다 — 요청 본문은 QuoteView.filterQuery. 탭 수는 RLS 로 받은 전체(DOCS) 그대로.
     찾기 조건 칸(#qFBox)은 목록 위에 겹쳐 펼친다(목록 첫 줄 자리가 그대로 — 펴고 접어도 · 요약 줄 #qFSum 은 높이 고정). [목록 받기] = 지금 조건의 모든 쪽 → Xlsx.table.
   ★ q_customer/<고객 번호>: 고객별 모아 보기(customer_view — 만든 날 차례 · 앞 견적과 차이 · 그 고객 질의 기록). 목록 · 한 건 머리의 고객 이름(data-qcust)으로 들어간다.
   ★ q_doc 탭 [견적][이력] — 이력 = timeline(시간순 · 같은 날은 날짜 칸 한 번). 판 줄마다 [미리보기] = 본체 오른쪽 칸 C.pane(1280 이상 옆 400 · 그 아래 화면 전체)에 표지 표(preview).
   ── 추가 묶음 Task 8(2026-12-09, 계획 docs/superpowers/plans/2026-12-08-quote-addon.md · 설계 §5.3 · §6) 쟁점 ──
   ★ 자료는 quote-act 로만(get 의 issues · issue_checks · issues_fp · issue_check · issue_update · log_add 의 issue) — 쟁점 표를 웹이 직접 읽지 않는다(조정 E).
   ★ q_doc 판 칸 위 「확인할 쟁점」(#qIssSec): 그 고객의 열린 쟁점(QuoteView.issueRows 의 need 줄)마다 주제 · 상태 딱지 · [반영함][해당 없음](지적 처리와 같은 꼴).
     해당 없음을 누른 순간에만 사유 칸을 펼친다(적는 동안은 움직이지 않음) · 사유는 2자 이상일 때만 조금 뒤 저장(issue_check — 저장은 하나씩 차례로).
     고르기는 만든 사람 · 열린 견적 · 판이 있을 때만(결재자 · 같은 팀 · 상신 뒤는 보기만). 선택은 판마다 — 새 판을 올리면 다시 고른다.
     쟁점이 없으면 한 줄 「확인할 쟁점이 없어요」, 있으면 칸 아래 고정 한 줄 「쟁점이 바뀌면 검토를 다시 받아야 상신돼요」(만든 사람 · 열린 견적에게만 — 2026-12-10 검토 M4).
     서버가 쟁점을 못 읽었으면(issues: null 또는 extras_failed) 같은 자리 한 줄 「쟁점을 불러오지 못했어요」 + [다시 불러오기](get 다시) · 상신 꺼짐(검토 M7).
   ★ 상신 판정(QuoteView.canSubmit)의 issueState = { rows: 서버에 저장된 선택만(적는 중 · 저장 중 · 실패는 안 고른 것), fp: get · issue_check 답의 issues_fp } —
     지문은 견주기만 한다(조정 I — 화면이 만들지 않는다). 옛 서버(get 에 issues 없음)면 1단계 판정 그대로.
   ★ 질의 기록 창 「쟁점으로 남기기」(접혀 있음): 주제(그 고객 지난 주제에서 고르기 — 같은 글은 한 번 · 「•••」가 든 주제는 뺀다 — 또는 새로 40자까지) · 상태(기본 열림) · 설명(500자).
     log_add 의 issue 로 보낸다. 답에 issue_error 가 오면 기록은 남은 것 — 창을 닫지 않고 그 칸에 까닭을 적고, 다시 누르면 쟁점만 따로 더한다(issue_add · source_log_id).
   ★ 결재 끝(만든 사람만) 「이번 견적으로 풀린 쟁점이 있나요?」: 지금 판에서 반영함을 고른 열린 쟁점마다 [풀림으로 표시](고칠 수 있을 때만) —
     issue_update 에 { issue_id, status } 만 보낸다(주제 · 설명을 보내면 가려진 글이 진짜 글을 덮는다). 저절로 바꾸지 않는다. 바꾼 뒤 get 을 다시 받는다.
   ── 추가 묶음 Task 9(2026-12-09) 견준 견적 · 직접 고르기 · 결재자 요약 ──
   ★ 검토 칸 안(상태 줄 · 요약 아래, 지적 카드 위) 접힌 「이번에 견준 지난 견적 N건」(#qPastSec): review.compared(고른 차례 · 까닭 딱지) + get 의 refs(직접 더함 · 뺌).
     못 보는 견적은 번호 · 연결 없이 「다른 부서 견적」. [빼기] · [되돌리기] = ref_set skip · clear, [견줄 견적 더하기] 창 = board_list 찾기 → ref_set add(만든 사람 · 열린 견적만).
     검토가 본 것과 달라지면 칸 아래 고정 줄 「검토를 다시 받으면 반영돼요」(빼고 되돌려 같아지면 걷는다). 검토 전이면 직접 고른 것이 있을 때만 칸을 둔다.
     검토 밖 줄(뺐어요 · 다음 검토에 넣어요)을 [되돌리기]해도 그 줄은 다음 검토까지 자리에 남는다(PAST_GONE — [빼기] · [더하기]로 다시 되돌림). 올리는 중에도 바꿀 수 있다.
   ★ 「결재 전에 볼 것」(#qBrSec · 결재 칸 바로 위 · 결재함 문서 칸 · 결재 창 = K.extra): 클로드 요약(서버가 가린 그대로 · 세 줄까지) · 수 한 줄(상신 때 굳힌
     issues_n · issues_na · compared_n · findings · marks — 하나라도 없으면 그 줄을 숨긴다, 0 으로 안 보이게) · 그대로 둔 지적 사유 · 쟁점 선택 · [자세히].
   ── 추가 묶음 Task 10(2026-12-09) 견적 게시판 · 고객 카드 ──
   ★ 견적 게시판 q_board: 결재 끝난 견적을 훑어보는 곳(board_list · 한 쪽 50줄 · 찾기 글 · 찾기 조건). 줄 → 오른쪽 칸(굳힌 판 표지 · [제출본 받기] · [견적 열기] —
     get 404 면 미리보기만). 서버가 가린 견적가는 가린 그대로 · scope own 이면 첫 줄에 「내가 볼 수 있는 견적만 보여요」. 출력 챙기기는 q_fin 몫.
   ★ 고객 카드 q_customer: 요약 · 견적가 흐름(보이는 금액만 잇기 · 볼 수 없는 견적은 날짜 축 회색 눈금만 — 높이 · 금액 · 번호 없음) · 쟁점 점검표(issue_list ·
     issue_add · issue_update — 바꾼 칸만 · 가린 칸 읽기만 · 서버 글 그대로) · 질의 기록 주제 딱지.
   ═══════════════════════════════════════════════════════════════════════════ */
(window.DrvExtQ = window.DrvExtQ || []).push(function (C) {
  'use strict';
  var $ = C.$, esc = C.esc, ic = C.ic, QV = window.QuoteView;
  if (!QV) { console.error('견적: 순수 계산 파일(quote-view.js)이 먼저 실려야 해요'); return {}; }
  var QVIEWS = ['q_list', 'q_doc', 'q_new', 'q_price', 'q_fin', 'q_customer', 'q_board'];
  var XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  var MAX_BYTES = 20 * 1024 * 1024;
  var OPEN = ['draft', 'rejected', 'withdrawn'];
  var QTYPE = { install: '설치', staff: '상주', incident: '건당', annual: '통합', etc: '기타' };
  var QTYPE_KEYS = ['install', 'staff', 'incident', 'annual', 'etc'];
  var OUTCOME = { won: '수주', lost: '실주', hold: '보류' };
  var CHANNEL = { mail: '메일', call: '전화', meeting: '미팅' };
  var ST_CLS = { '작성 중': 'dim', '결재 중': 'warn', '반려': 'bad', '결재 끝': 'ok', '수주': 'ok', '실주': 'dim', '보류': 'dim', '유효기간 지남': 'bad' };

  /* ══════════════════ 자료 ══════════════════ */
  var DOCS = null;        // 볼 수 있는 견적(RLS) — 최근 만든 순
  var QAPPR = null;       // 견적 결재 줄(RLS) — 줄마다 _kind = 'quote'(본체 결재함이 섞어 그린다)
  var CUST = {};          // 고객 id → 이름
  var LIST_ERR = '', LIST_P = null;
  var TAB = 'mine';
  var CUR = 0;            // 한 건 화면의 견적 번호(주소 #/q_doc/<번호>)
  var DOCD = {};          // 견적 번호 → { d: quote-act get 답 | null, err: '', p: 받는 중 약속 }
  var UPMSG = { id: 0, t: '', cls: '' }, UP_BUSY = 0;     // 올리기 진행 글(그 견적 화면의 고정 자리) · 올리는 견적
  var UP_GO = 0;          // 쟁점 저장 차례를 다 기다린 뒤 실제로 올리기 시작한 견적(새 판을 다시 받을 때까지) — 그 뒤에 차례가 온 옛 판 쟁점 선택은 보내지 않는다(고침 2)
  var UP_Q_MS = 15000;    // 올리기가 쟁점 저장 차례를 기다리는 상한(고침 3)
  var RV_BUSY = 0;        // 검토 받는 견적
  var ISS_RETRY = 0;      // 쟁점을 못 불러와 [다시 불러오기]로 다시 받는 견적(2026-12-10 검토 M7)
  var MKS = {};           // '견적:검토:fid' → { choice, reason, st: ''|'typing'|'saving'|'saved'|'bad', seq, msg, cls }
  var SAVE_T = {};
  var CMP = {};           // 비교로 고른 판 → true(지금 견적만)
  var NEW_BUSY = false, NEW_OPENED = false;
  // Task 12
  var CAT = { labor: '인건비', wage: '공임', expense: '경비', rate: '요율', swap: '대폐차', overtime: '시간외', rent: '임대', supply: '소모품' };   // 설계 §5.6 이름
  var CAT_KEYS = ['labor', 'wage', 'expense', 'rate', 'swap', 'overtime', 'rent', 'supply'];
  var LOG_MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
  var PRICE = null, PRICE_ERR = '', PRICE_P = null;   // 단가표 { items, history } · 실패 글 · 받는 중
  var PH_OPEN = {};       // 이력을 펼친 단가 줄
  var PE = null;          // 고치기 창 { id, busy, v0 }
  var LOG_BUSY = 0;       // 질의 기록을 남기는 견적
  var OC = null;          // 수주 결과 창 { id, o, busy }
  var COPY_BUSY = 0;      // 새 판 만들기 중인 견적
  var QFSEL = {};         // 결재 끝난 견적 — 본체 C.fin 이 고른 것(고르기는 그리지 않는다 — 비어 있다)
  // Task 12-2
  var F0 = { q: '', date_on: 'created', from: '', to: '', qtype: '', status: '', outcome: '', min: '', max: '' };
  var F = Object.assign({}, F0);                       // 찾기 조건(글자 칸 + 찾기 조건 칸)
  var PAGE = 1, FOPEN = false, FQ_T = 0, FA_T = 0;     // 쪽 · 찾기 조건 칸 펼침 · 글자 · 견적가 조금 뒤 찾기
  var LQ = { rows: null, total: 0, err: '', bad: '', seq: 0, busy: false };   // 목록 줄(list 답) · 서버 오류 글 · 거꾸로 된 조건 글(둘 다 요약 줄 고정 자리에)
  var DEPT_N = null, DEPT_P = null;                    // 우리 부서 탭 수(서버 list scope dept 의 total — 조직도 갈래라 화면이 셀 수 없다)
  var XLS_BUSY = false;
  var CUSTID = 0, CUSTD = {};   // 고객별 화면의 고객 번호 · 고객 번호 → { d: customer_view 답, err, p }
  var DTAB = 'doc';             // 한 건 화면 탭 — doc(견적) · hist(이력)
  var TL = {};                  // 견적 번호 → { ev: timeline events, err, p }
  var PV = {};                  // '견적:판' → { d: preview 답, err, p }
  var STATUS_OPT = [['draft', '작성 중'], ['submitted', '결재 중'], ['rejected', '반려'], ['withdrawn', '회수'], ['approved', '결재 끝']];
  // 추가 묶음 Task 8 — 쟁점
  var ICS = {};                 // '견적:판:쟁점' → { choice, reason, st: ''|'typing'|'saving'|'saved'|'bad', seq, msg, cls, lastToast } — 화면에서 고른 쟁점 선택
  var IC_T = {};                // 사유 조금 뒤 저장(열쇠 = ICS 열쇠)
  var IC_Q = Promise.resolve(); // 쟁점 선택 저장은 하나씩 차례로 — 답의 지문이 늘 마지막 저장 뒤의 것
  var ISGEN = {};               // 견적 번호 → 쟁점 선택을 보내고 받은 횟수 — 그 사이에 받은 get 답(낡았을 수 있음)은 한 번 더 받는다
  var RES_BUSY = {}, RES_DONE = {};   // 쟁점 번호 → 풀림으로 표시 보내는 중 · 이 화면에서 표시함(줄은 「풀림」으로 남는다)
  var LOGI = null;              // 질의 창 쟁점 칸 { id: 견적, open, logId: 기록만 남았을 때 그 기록 번호 }
  var ISSUE_ST = { open: ['열림', 'warn'], carry: ['다음 견적에도 확인', 'dim'], resolved: ['풀림', 'ok'] };
  // 추가 묶음 Task 9 — 견준 견적 · 직접 고르기 · 결재자 요약
  var WHY = { pin: '직접', customer: '같은 고객', type: '같은 종류', similar: '비슷한 건명' };
  var PAST_ST = { skip_next: '다음 검토에서 빼요', add_next: '다음 검토에 넣어요', skipped: '뺐어요' };
  var PAST_OPEN = {};           // 견적 번호 → 「이번에 견준 지난 견적」을 펼쳤나(접힌 채로 시작 — 다시 그려도 그대로)
  // 견적 번호 → { 견줄 견적: { visible, no, was: 'skip'|'add' } } — 이 화면에서 [되돌리기]로 refs 에서 빠진 검토 밖 줄(뺐어요 · 다음 검토에 넣어요).
  //   줄을 지우면 아래가 당겨지고 초점이 떨어진다 — 다음 검토까지(또는 새로 열 때까지) 그 자리에 두고 되돌린 것을 다시 되돌리는 단추를 둔다(Task 9 고침 1)
  var PAST_GONE = {};
  var PAST_ORD = {};            // 견적 번호 → 검토 밖 줄이 이 화면에 처음 보인 차례(서버 refs 는 고친 줄을 끝으로 보낸다 — 다시 빼거나 더해도 자리 그대로)
  var PAST_BASE = {};           // 견적 번호 → { 견줄 견적: 'skip'|'' } 검토 밖 줄이 처음 보일 때 뺀 표시였나(= 검토 때 빠져 있었나 — pastDirty)
  var PAST_BUSY = {};           // '견적:견줄 견적' → ref_set 보내는 중(그 줄 단추만 꺼진다)
  var PAST_Q = Promise.resolve(), PAST_N = 0;   // 보내는 중인 ref_set(줄 · 더하기 창) — 검토 받기는 이것이 끝난 뒤에 부른다(검토가 그 바꿈을 보게)
  var PAST_MSG = { id: 0, t: '', cls: '' };   // 견준 견적 칸 아래 고정 줄의 실패 글
  var RS = null;                // 견줄 견적 더하기 창 { id, q, rows, total, sel, busy, seq, t }
  var BRF = {};                 // 결재자 요약(결재함) — '결재 번호:상신 때' → { d: get 답 | null, err, at: 실패 때, p: 받는 중 }
  var BR_RUN = 0, BR_WAIT = [];  // 결재자 요약 받기는 셋까지 한꺼번에(결재함에 견적이 많아도 서버에 몰리지 않게)

  function me() { return C.myName(); }
  function today() { return C.ymd(Date.now()); }
  function str(v) { return String(v == null ? '' : v); }
  function cmpS(a, b) { a = str(a); b = str(b); return a < b ? -1 : a > b ? 1 : 0; }
  function onQ() { return QVIEWS.indexOf(C.state().VIEW) >= 0; }
  function onDoc(id) { var S = C.state(); return S.VIEW === 'q_doc' && CUR === id; }
  /** 칸에 적는 중 · 한글 조합 · 창 · 「⋯」 메뉴 — 지금 다시 그리면 안 된다(본체 navHold 와 같은 규칙). */
  function hold() { return !!(C.navHold && C.navHold()); }
  function repaint() { if (!onQ()) return; if (hold()) { (C.repaintKeep || C.render)(); return; } C.render(); }
  /** 보던 자리 그대로 다시 그리기 — 저장 · 기록 뒤(창을 닫은 뒤 화면이 맨 위로 튀지 않게, Task 12). 본체 C.repaintKeep(스크롤 · 초점 · 펼침 그대로) */
  function stay() { if (!onQ()) return; (C.repaintKeep || C.render)(); }
  function endDot(s) { s = str(s).replace(/\s+$/, ''); return !s || /[.!?…]$/.test(s) ? s : s + '.'; }
  function mdOf(ymd) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str(ymd)); return m ? m[2] + '.' + m[3] : ''; }
  function whenOf(iso) { var t = Date.parse(str(iso)); return isFinite(t) ? C.md(t) + ' ' + C.hm(t) : ''; }
  /** 단가 값 글 — 정수 부분만 정규식 쉼표, 소수는 그대로(5.5 · 1.5). 비면 '' */
  function numText(v) {
    if (v == null || v === '') return '';
    var n = Number(v);
    if (!isFinite(n)) return '';
    var s = String(Math.abs(n));
    if (/e/i.test(s)) s = Math.abs(n).toFixed(0);
    var p = s.split('.');
    return (n < 0 ? '-' : '') + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (p[1] ? '.' + p[1] : '');
  }
  function sizeOf(n) { n = Number(n) || 0; return n >= 1048576 ? (Math.round(n / 104857.6) / 10) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }

  /* ── 서버 ── */
  function act(body) {
    return C.apiRetry('/functions/v1/quote-act', { method: 'POST', body: JSON.stringify(body) }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (!r.ok || !j || j.ok === false) {
          var e = new Error(str((j && j.error) || ('HTTP ' + r.status))); e.status = r.status; e.say = j && typeof j.error === 'string' ? j.error : ''; throw e;
        }
        return j;
      });
    });
  }
  /** 서버 글(해요체)이 있으면 그것, 없으면 head + 다음 할 일. */
  function errSay(e, head) {
    var m = str(e && e.say).trim();
    if (m && /[가-힣]/.test(m)) return endDot(m);
    if (e && (e.status === 401 || e.status === 403)) return head + ' 로그인이 만료됐거나 권한이 없어요. 다시 로그인해 주세요.';
    if (e && e.message) console.warn('견적:', e.message);
    return head + ' 잠시 후 다시 해 주세요.';
  }
  function deco(a) { if (a) a._kind = 'quote'; return a; }
  /** 가져온 지난 견적인가(우리 시스템에서 결재한 게 아니다 — 서버 quote_import 가 snapshot.imported 를 둔다) */
  function imported(a) { var s = a && a.snapshot; return !!s && (s.imported === true || s.imported === 'true'); }
  var IB_OLD_MS = 30 * 86400000;
  /** 결재함에 섞을 견적 결재 줄인가 — 가져온 건은 빼고, 끝난 건(결재 끝 · 반려 · 회수)은 끝난 지 30일 안만(견적 목록 · 결재 끝난 견적에는 그대로 나온다).
   *  오래된 줄이 결재함 견적 갈래 단추를 늘 켜 두지 않게(2026-12-08 최종 검토). */
  function inboxRow(a) {
    if (!a || imported(a)) return false;
    if (a.status !== 'approved' && a.status !== 'rejected' && a.status !== 'withdrawn') return true;
    var t = Date.parse(a.closed_at || a.updated_at || '');
    return !isFinite(t) || Date.now() - t <= IB_OLD_MS;
  }
  /** 목록 · 결재 줄 · 고객을 받는다(못 받으면 받아 둔 것 그대로 · 처음이면 빈 목록 + 실패 글). */
  function loadList() {
    return Promise.all([
      C.fetchAll('/rest/v1/quote_docs?select=id,no,title,customer_id,qtype,owner,dept_team,cur_ver,amount,outcome,valid_until,created_at,source&order=created_at.desc,id.desc'),
      C.fetchAll('/rest/v1/quote_approvals?select=*&order=id.desc'),
      C.fetchAll('/rest/v1/quote_customers?select=id,name&order=id.asc')
    ]).then(function (x) {
      DOCS = x[0] || []; QAPPR = (x[1] || []).map(deco); CUST = {};
      (x[2] || []).forEach(function (c) { CUST[c.id] = c.name; });
      LIST_ERR = '';
    }, function (e) {
      LIST_ERR = e && e.authGone ? '로그인이 만료됐어요. 다시 로그인해 주세요.' : e && e.noPerm ? '견적을 볼 권한이 없어요. 관리자에게 문의해 주세요.' : '견적 목록을 불러오지 못했어요.';
      if (DOCS === null) DOCS = [];
      if (QAPPR === null) QAPPR = [];
    });
  }
  function wantList() {
    if (LIST_P) return LIST_P;
    LIST_P = loadList().then(function () { LIST_P = null; if (onQ()) repaint(); });
    return LIST_P;
  }
  /** 한 건 — quote-act get. 받아 둔 것이 있으면 그대로 보이며 새로 받는다. */
  function loadDoc(id) {
    var D = DOCD[id] || (DOCD[id] = { d: null, err: '', p: null });
    if (D.p) return D.p;
    var gen0 = ISGEN[id] || 0;
    D.p = act({ op: 'get', quote_id: id }).then(function (j) {
      D.p = null; D.err = '';
      // 받는 사이 쟁점 선택을 보내거나 받았다 — 그 선택 · 지문이 빠진 답일 수 있다. 받아 둔 것(저장 답을 넣은 것)을 그대로 두고 한 번 더 받는다(상신 판정이 낡은 선택을 보지 않게)
      if ((ISGEN[id] || 0) !== gen0 && D.d) return loadDoc(id);
      D.d = j;
      syncDoc(j);
    }, function (e) {
      D.p = null;
      D.err = e && e.status === 404 ? '견적을 찾을 수 없어요. 볼 권한이 없거나 지워진 견적이에요.' : errSay(e, '견적을 불러오지 못했어요.');
    });
    return D.p;
  }
  function wantDoc(id) { return loadDoc(id).then(function () { if (onDoc(id)) repaint(); }); }
  /** get 답으로 목록 · 결재 줄을 맞춘다(목록으로 돌아가도 같은 상태). */
  function syncDoc(j) {
    var d = j && j.doc;
    if (!d) return;
    if (DOCS) {
      var i = DOCS.findIndex(function (x) { return Number(x.id) === Number(d.id); });
      if (i >= 0) DOCS[i] = d; else DOCS.unshift(d);
    }
    if (d.customer_id && j.customer) CUST[d.customer_id] = j.customer;
    if (QAPPR) {
      var k = QAPPR.findIndex(function (a) { return Number(a.id) === Number(d.id); });
      if (j.approval) { var a = deco(j.approval); if (k >= 0) QAPPR[k] = a; else QAPPR.unshift(a); }
    }
  }
  function docRow(id) { return (DOCS || []).filter(function (d) { return Number(d.id) === Number(id); })[0] || null; }
  function apprRow(id) {
    var a = (QAPPR || []).filter(function (x) { return Number(x.id) === Number(id); })[0] || null;
    var D = DOCD[id], g = D && D.d;
    return a || (g && g.approval ? deco(g.approval) : null);
  }
  function curG() { var D = CUR ? DOCD[CUR] : null; return D && D.d ? D.d : null; }
  function custOf(d) { return d ? (CUST[d.customer_id] || '') : ''; }
  function labelOf(id) { var d = docRow(id); return d ? [d.no, d.title].filter(Boolean).join(' ') : '견적 ' + id; }
  function statusOf(d) {
    var a = d ? apprRow(d.id) : null;
    return QV.statusText({ status: a ? a.status : 'draft', outcome: d && d.outcome, valid_until: d && d.valid_until, today: today() });
  }
  function stHtml(t) { return '<span class="st ' + (ST_CLS[t] || 'dim') + '">' + esc(t) + '</span>'; }
  function validHtml(d) {
    if (!d || !d.valid_until) return '<span class="dim">—</span>';
    var dd = QV.dday(d.valid_until, today());
    return esc(mdOf(d.valid_until)) + (dd ? ' <span class="' + (/지남/.test(dd) ? 'st bad' : 'dim') + '">' + esc(dd) + '</span>' : '');
  }
  function curVer(g) { return g ? (g.versions || []).filter(function (v) { return Number(v.ver) === Number(g.doc.cur_ver); })[0] || null : null; }
  function isOpenDoc(id) { var a = apprRow(id); return !a || OPEN.indexOf(a.status) >= 0; }

  /* ══════════════════ 목록 q_list ══════════════════ */
  function listOf(tab) {
    var u = me();
    return (DOCS || []).filter(function (d) { return tab === 'mine' ? d.owner === u : true; });
  }
  /* ── 목록 줄 = 서버 list(Task 12-2) — 볼 권한 안에서만 · 한 쪽 50줄. 늦게 온 답(앞 요청)은 버린다(seq) ── */
  /** 탭 → 범위. 우리 부서 = 조직도 갈래(dept — 결재선으로만 보이는 견적은 빠진다) · 전체 = 볼 수 있는 전체(관리자에게만 탭이 있다) */
  function scopeOf() { return TAB === 'mine' ? 'mine' : TAB === 'all' && admTab() ? 'all_visible' : 'dept'; }
  /** 「전체」 탭을 보이나 — 운행일지 관리자 누구나(whoami is_admin · 범위가 좁은 관리자 포함) · 최고 관리자 · 권한 관리자(2026-12-08 Task 16b).
   *  보이는 줄은 서버 quote_can_see 가 다시 거른다(범위가 좁은 관리자는 자기 범위 안 견적만 — 관리자 범위 규칙 그대로). */
  function admTab() {
    var S = C.state(), A = S.ACCT || {}, M = S.ME || {};
    return !!(A.is_admin || A.is_master || A.can_manage_admin || M.is_admin);
  }
  /** 이 견적을 복사할 수 있나 — 주인 · 결재선에 든 사람 · 관리자(서버 quote-act create copy_from 이 다시 본다 · 2026-12-08) */
  function canCopy(d) {
    if (!d) return false;
    if (d.owner === me() || admTab()) return true;
    var a = apprRow(d.id);
    return !!a && (a.steps || []).some(function (s) { return s && s.approver === me(); });
  }
  function loadDeptN() {
    if (DEPT_P) return DEPT_P;
    DEPT_P = act({ op: 'list', scope: 'dept', page: 1 }).then(function (j) { DEPT_P = null; DEPT_N = Number(j.total) || 0; }, function () { DEPT_P = null; })
      .then(function () { var c = document.querySelector('[data-qtab="dept"] .c'); if (c && DEPT_N != null) c.textContent = DEPT_N; });
    return DEPT_P;
  }
  function listBody(page) { return QV.filterQuery(Object.assign({}, F, { scope: scopeOf(), page: page || PAGE })); }
  function loadRows() {
    var seq = ++LQ.seq;
    // 거꾸로 된 견적가 · 기간 — 보내지 않는다(서버가 400). 지난 줄을 지우고 요약 줄 고정 자리에 까닭을 적는다
    var bad = QV.rangeError(F);
    if (bad) { LQ.busy = false; LQ.bad = bad; LQ.err = ''; LQ.rows = []; LQ.total = 0; return Promise.resolve(); }
    LQ.bad = '';
    LQ.busy = true;
    return act(listBody()).then(function (j) {
      if (seq !== LQ.seq) return;
      LQ.busy = false; LQ.err = ''; LQ.rows = j.rows || []; LQ.total = Number(j.total) || 0;
      if (scopeOf() === 'dept' && !QV.filterCount(F) && !F.q.trim()) DEPT_N = LQ.total;
      // 지운 뒤 · 조건을 바꾼 뒤 지금 쪽이 비었으면 마지막 쪽으로
      if (!LQ.rows.length && PAGE > 1 && LQ.total > 0) { PAGE = Math.max(1, Math.ceil(LQ.total / 50)); return loadRows(); }
    }, function (e) {
      if (seq !== LQ.seq) return;
      // 어떤 오류든 지난 줄은 걷고(남은 줄이 새 조건의 결과처럼 보이지 않게) 까닭은 요약 줄 고정 자리에 — 목록 위 띠는 쓰지 않는다(화면이 밀린다)
      LQ.busy = false; LQ.err = errSay(e, '견적 목록을 불러오지 못했어요.'); LQ.rows = []; LQ.total = 0;
    });
  }
  function wantRows() { return loadRows().then(function () { if (C.state().VIEW === 'q_list') paintList(); }); }
  /** 고객 번호 — 목록 줄에는 이름만 오므로 RLS 로 받은 견적(DOCS) · 고객 표(CUST)에서 찾는다 */
  function custIdOf(r) {
    var d = docRow(r.id);
    if (d && d.customer_id) return Number(d.customer_id);
    var nm = str(r.customer);
    if (!nm) return 0;
    var k = Object.keys(CUST).filter(function (x) { return CUST[x] === nm; })[0];
    return k ? Number(k) : 0;
  }
  function custBtn(id, name) {
    // 좁은 칸에서 이름이 … 로 잘려도 손을 올리면 다 보이게 — title 에 이름부터
    return id && name ? '<button type="button" class="qcl" data-qcust="' + Number(id) + '" title="' + esc(name) + ' · 이 고객의 견적을 모아 봐요">' + esc(name) + '</button>' : esc(name || '—');
  }
  function rowsHtml() {
    var rows = LQ.rows || [];
    if (!rows.length) {
      if (LQ.bad) return '<tr class="qnone"><td colspan="7" class="dim">찾기 조건을 고치면 다시 찾아요.</td></tr>';
      if (LQ.err) return '<tr class="qnone"><td colspan="7" class="dim">목록을 보여 드리지 못했어요. <button type="button" class="btn sm" data-qreload>다시 불러오기</button></td></tr>';
      var qt = F.q.trim(), none = qt ? '‘' + esc(qt) + '’ 찾는 견적이 없어요.' + (QV.filterCount(F) ? ' 찾기 조건도 함께 걸려 있어요.' : '')
        : QV.filterCount(F) ? '조건에 맞는 견적이 없어요. 찾기 조건을 바꾸거나 지워 주세요.'
        : TAB === 'mine' ? '아직 만든 견적이 없어요. 새 견적을 눌러 시작해 주세요.' : TAB === 'dept' ? '우리 부서 견적이 없어요.' : '볼 수 있는 견적이 없어요.';
      return '<tr class="qnone"><td colspan="7" class="dim">' + none + '</td></tr>';
    }
    return rows.map(function (r) {
      var t = QV.statusText({ status: r.status, outcome: r.outcome, valid_until: r.valid_until, today: today() });
      return '<tr class="clk" tabindex="0" data-qopen="' + esc(r.id) + '">' +
        '<td class="lead qno">' + esc(r.no || '') + '</td><td class="qc">' + custBtn(custIdOf(r), r.customer) + '</td>' +
        '<td class="qt" title="' + esc(r.title || '') + '">' + esc(r.title || '') + '</td>' +
        '<td class="n qa">' + (r.amount != null ? esc(QV.won(r.amount)) : '<span class="dim">—</span>') + '</td>' +
        '<td class="qs">' + stHtml(t) + '</td><td class="qv">' + validHtml(r) + '</td>' +
        '<td class="qo">' + (r.outcome ? esc(OUTCOME[r.outcome] || '') : '<span class="dim">—</span>') + '</td></tr>';
    }).join('');
  }
  function pagesOf() { return Math.max(1, Math.ceil((LQ.total || 0) / 50)); }
  /** 요약 줄(높이 고정) — 조건 수 · 찾는 글 · 건수 · 쪽 */
  function sumText() {
    if (LQ.bad || LQ.err) return LQ.bad || LQ.err;
    var n = QV.filterCount(F), qt = F.q.trim(), p = pagesOf();
    return (n ? '찾기 조건 ' + n + '개 · ' : '') + (qt ? '‘' + qt + '’ · ' : '') + numText(LQ.total || 0) + '건' + (p > 1 ? ' · ' + PAGE + ' / ' + p + '쪽' : '');
  }
  function pagerHtml() {
    var p = pagesOf();
    if (p <= 1) return '';
    var a = (PAGE - 1) * 50 + 1, b = Math.min(PAGE * 50, LQ.total);
    return '<span class="dim">' + numText(a) + '–' + numText(b) + ' / ' + numText(LQ.total) + '건</span>' +
      '<button type="button" class="btn sm" data-qpage="-1"' + (PAGE > 1 ? '' : ' disabled') + '>이전</button>' +
      '<button type="button" class="btn sm" data-qpage="1"' + (PAGE < p ? '' : ' disabled') + '>다음</button>';
  }
  function optHtml(list, cur, all) {
    return '<option value="">' + esc(all) + '</option>' + list.map(function (o) { return '<option value="' + o[0] + '"' + (cur === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
  }
  /** 찾기 조건 칸 — 목록 위에 겹쳐 펼친다(목록 자리를 밀지 않는다). 고르면 바로 찾고, 견적가는 적는 대로 조금 뒤 찾는다. */
  function fboxHtml() {
    return '<div class="qfgrid">' +
      '<div class="qff qffw"><label class="qfl" for="qfFrom">기간</label><div class="qfrow">' +
        '<select class="inp qfon" id="qfOn" aria-label="기간 기준">' + [['created', '처음 저장일'], ['closed', '결재 끝난 날']].map(function (o) {
          return '<option value="' + o[0] + '"' + (F.date_on === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
        '<input class="inp" type="date" id="qfFrom" aria-label="기간 시작" value="' + esc(F.from) + '"><span class="qfsep">~</span>' +
        '<input class="inp" type="date" id="qfTo" aria-label="기간 끝" value="' + esc(F.to) + '"></div></div>' +
      '<div class="qff"><label class="qfl" for="qfType">종류</label><select class="inp" id="qfType">' + optHtml(QTYPE_KEYS.map(function (k) { return [k, QTYPE[k]]; }), F.qtype, '전체') + '</select></div>' +
      '<div class="qff"><label class="qfl" for="qfStatus">상태</label><select class="inp" id="qfStatus">' + optHtml(STATUS_OPT, F.status, '전체') + '</select></div>' +
      '<div class="qff"><label class="qfl" for="qfOutcome">수주</label><select class="inp" id="qfOutcome">' + optHtml([['won', '수주'], ['lost', '실주'], ['hold', '보류'], ['none', '아직 없음']], F.outcome, '전체') + '</select></div>' +
      '<div class="qff qffw"><label class="qfl" for="qfMin">견적가</label><div class="qfrow">' +
        '<input class="inp qfamt" id="qfMin" inputmode="numeric" autocomplete="off" maxlength="19" placeholder="최소" aria-label="견적가 최소(원)" value="' + esc(F.min) + '"><span class="qfsep">~</span>' +
        '<input class="inp qfamt" id="qfMax" inputmode="numeric" autocomplete="off" maxlength="19" placeholder="최대" aria-label="견적가 최대(원)" value="' + esc(F.max) + '"><span class="qfunit">원</span></div></div>' +
      '</div>' +
      '<div class="qffoot"><button type="button" class="btn sm" data-qfclear>조건 지우기</button><button type="button" class="btn sm" data-qfclose>닫기</button></div>';
  }
  function viewList() {
    var H = C.head('견적', '견적 엑셀을 올려 검토받고 결재해요.');
    if (DOCS === null || LQ.rows === null) { wantList(); if (LQ.rows === null && !LQ.busy) wantRows(); return H + C.skeleton(); }
    if (TAB === 'all' && !admTab()) TAB = 'dept';
    if (DEPT_N === null) loadDeptN();
    var nMine = listOf('mine').length, nAll = listOf('all').length, nf = QV.filterCount(F);
    var tab = function (k, t, n) {
      return '<button type="button" role="tab" data-qtab="' + k + '" aria-selected="' + (TAB === k) + '" class="' + (TAB === k ? 'on' : '') + '">' + esc(t) +
        ' <span class="c">' + (n == null ? '' : n) + '</span></button>';
    };
    var err = LIST_ERR;     // 받아 둔 견적(RLS)을 못 받았을 때만 띠 — 목록(list) 오류는 요약 줄 고정 자리에
    return H +
      (err ? '<div class="cycband"><span>' + ic('alert', 15) + esc(err) + '</span><button class="btn sm" data-qreload>다시 불러오기</button></div>' : '') +
      '<div class="bar qlbar"><div class="seg" role="tablist" aria-label="견적 범위">' + tab('mine', '내 견적', nMine) + tab('dept', '우리 부서 견적', DEPT_N) + (admTab() ? tab('all', '전체', nAll) : '') + '</div>' +
      '<label class="field">' + ic('search', 14) + '<input id="qQ" type="search" autocomplete="off" placeholder="번호 · 고객 · 건명" aria-label="견적 찾기 — 번호 · 고객 · 건명" value="' + esc(F.q) + '"></label>' +
      '<span class="sp"></span>' +
      '<button type="button" class="btn qfbtn" id="qFBtn" aria-expanded="' + FOPEN + '" aria-controls="qFBox">' + ic('list', 14) + '찾기 조건<span class="c">' + (nf || '') + '</span></button>' +
      '<button type="button" class="btn" id="qXls"' + (XLS_BUSY ? ' disabled' : '') + ' title="지금 조건에 맞는 견적을 엑셀로 받아요">' + ic('dl', 14) + '목록 받기</button>' +
      '<button type="button" class="btn pri" id="qNew">' + ic('edit', 14) + '새 견적</button></div>' +
      '<div class="qfwrap"><div class="qfbox" id="qFBox" role="group" aria-label="찾기 조건"' + (FOPEN ? '' : ' hidden') + '>' + fboxHtml() + '</div></div>' +
      '<div class="qfsum' + (LQ.bad || LQ.err ? ' bad' : '') + '" id="qFSum" role="status" aria-live="polite" title="' + esc(sumText()) + '">' + esc(sumText()) + '</div>' +
      '<div class="panel"><div class="scroll"><table id="qList"><thead><tr><th>견적번호</th><th>고객</th><th>건명</th><th class="n">견적가</th><th>상태</th><th>유효기간</th><th>수주</th></tr></thead>' +
      '<tbody>' + rowsHtml() + '</tbody></table></div></div>' +
      '<div class="qpager" id="qPager">' + pagerHtml() + '</div>';
  }
  /** 찾기 · 탭 · 조건 — 표 줄 · 요약 줄 · 쪽 · 조건 수만 바꾼다(위 줄 · 찾기 칸은 그대로 — 적는 동안 움직이지 않게). 화면이 아직 없으면 통째로. */
  function paintList() {
    var tb = $('qList') && $('qList').querySelector('tbody');
    if (!tb) { repaint(); return; }
    tb.innerHTML = rowsHtml();
    var s = $('qFSum'); if (s) { var t = sumText(); if (s.textContent !== t) { s.textContent = t; s.title = t; } s.classList.toggle('bad', !!(LQ.bad || LQ.err)); }
    var p = $('qPager'); if (p) p.innerHTML = pagerHtml();
    var c = document.querySelector('#qFBtn .c'); if (c) c.textContent = QV.filterCount(F) || '';
  }
  /** 찾기 조건 칸 값 → F (견적가는 숫자만 남겨 쉼표 글로) */
  function readFilter() {
    var v = function (id) { var e = $(id); return e ? str(e.value).trim() : ''; };
    if (!$('qFBox')) return;
    F.date_on = v('qfOn') === 'closed' ? 'closed' : 'created';
    F.from = v('qfFrom'); F.to = v('qfTo'); F.qtype = v('qfType'); F.status = v('qfStatus'); F.outcome = v('qfOutcome');
    F.min = v('qfMin'); F.max = v('qfMax');
  }
  function applyFilter() {
    clearTimeout(FA_T); clearTimeout(FQ_T);
    PAGE = 1;
    var c = document.querySelector('#qFBtn .c'); if (c) c.textContent = QV.filterCount(F) || '';
    wantRows();
  }
  function setFOpen(on, focusBtn) {
    FOPEN = !!on;
    var b = $('qFBox'), t = $('qFBtn');
    if (b) b.hidden = !FOPEN;
    if (t) t.setAttribute('aria-expanded', FOPEN ? 'true' : 'false');
    if (FOPEN) { var f = $('qfOn'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) { } } }
    else if (focusBtn && t) { try { t.focus({ preventScroll: true }); } catch (e) { } }
  }
  function clearFilter() {
    var q = F.q;
    F = Object.assign({}, F0, { q: q });
    var box = $('qFBox'); if (box) box.innerHTML = fboxHtml();
    applyFilter();
  }
  /** 견적가 칸 — 적는 대로 쉼표(정규식 · 글자 자리는 숫자 수로 되살림 — 앞에서 고쳐도 커서가 끝으로 튀지 않게) */
  function fmtAmount(el) {
    var raw = str(el.value), pos = el.selectionStart == null ? raw.length : el.selectionStart;
    var before = raw.slice(0, pos).replace(/\D/g, '').length, digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15);
    var out = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (out === raw) return;
    el.value = out;
    var k = 0, i = 0;
    for (; i < out.length && k < before; i++) if (/\d/.test(out[i])) k++;
    try { el.setSelectionRange(i, i); } catch (e) { }
  }
  /** [목록 받기] — 지금 조건의 모든 쪽(40쪽 = 2,000건까지) → Xlsx.table → C.saveBlob */
  function exportList() {
    if (XLS_BUSY || !window.Xlsx || !window.Xlsx.table) return;
    var rb = QV.rangeError(F); if (rb) { C.toast(rb + ' 찾기 조건을 고친 뒤 받아 주세요.', true); return; }
    XLS_BUSY = true;
    var btn = $('qXls'); if (btn) btn.disabled = true;
    var all = [], MAXP = 40;
    var next = function (p) {
      return act(listBody(p)).then(function (j) {
        all = all.concat(j.rows || []);
        var tot = Number(j.total) || 0, pages = Math.ceil(tot / 50);
        return p < pages && p < MAXP ? next(p + 1) : tot;
      });
    };
    var done = function () { XLS_BUSY = false; var b = $('qXls'); if (b) b.disabled = false; };
    next(1).then(function (tot) {
      done();
      if (!all.length) { C.toast('받을 견적이 없어요. 찾기 조건을 바꿔 주세요.', true); return; }
      var sh = QV.listSheet(all), now = Date.now();
      var bytes = window.Xlsx.table({ sheet: sh.sheet, cols: sh.cols, rows: sh.rows, fix: 1, title: '견적 목록', sub: '받은 날 ' + C.ymd(now) + ' ' + C.hm(now) });
      C.saveBlob(bytes, '견적목록_' + C.ymd(now) + '.xlsx');
      C.toast(numText(all.length) + '건의 목록 엑셀을 받아요.' + (tot > all.length ? ' 처음 ' + numText(all.length) + '건만 담았어요.' : ''));
    }, function (e) { done(); C.toast(errSay(e, '목록 엑셀을 받지 못했어요.'), true); });
  }

  /* ══════════════════ 고객별 모아 보기 q_customer/<고객 번호>(Task 12-2 · 추가 묶음 Task 10 고객 카드) ══════════════════
     맨 위 요약(견적 수 · 수주/실주/보류 · 마지막 견적가 · 열린 쟁점 수) → 견적가 흐름(QuoteView.trendPoints — 보이는 금액만 잇는다) → 쟁점 점검표 → 견적 표 → 질의 기록(주제 딱지).
     ★ 그래프: 금액이 없는 견적은 건너뛴다. 볼 수 없는 견적(visible:false · 금액이 숫자가 아닌 줄 — 진짜 customer_view 는 주지 않는다)은 날짜 축 회색 눈금으로만 —
       높이 · 금액 · 번호 · 건명을 그리지 않고, 눈금 줄에는 위치 말고 아무 칸(제목 · data · id)도 두지 않는다. 표에도 넣지 않는다.
       ※ 눈금 갈래는 지키는 코드다 — 진짜 서버는 볼 수 없는 견적을 보내지 않고, 금액을 가린(숫자가 아닌) 보이는 견적도 보내지 않는다(시험은 가짜 서버 손잡이 quoteCustHidden).
       그림 폭은 칸을 잰 값(TW)으로 그린다 — 칸 높이는 고정이라 처음 그린 뒤 다시 재서 그려도 · 창 크기가 바뀌어도 아래가 움직이지 않는다.
       폰(600 이하)은 칸을 낮게(150 → 116 — 설계 §5.5 「폰에서는 세로로 줄인다」) · 그림 높이도 그 칸에 맞춘다(tDim).
     ★ 쟁점: issue_list(그 고객의 볼 수 있는 쟁점 · can_edit) — 열린 것(open · carry) 먼저, 풀린 것은 접어 둔다. [고치기]는 can_edit 인 쟁점만.
       고치기 창은 바꾼 칸만 보낸다(issue_update) · 「•••」가 든 칸(가린 글)은 읽기만(상태만 바꿀 수 있다). 서버 글(403 · 400)은 창 안 고정 자리에 그대로.
       [쟁점 더하기] = issue_add(고객 이름) — 지난 주제 고르기는 같은 글 한 번 · 「•••」가 든 주제는 뺀다. */
  var CIDONE = {};               // 고객 번호 → 풀린 쟁점을 펼쳤나(다시 그려도 그대로)
  var CE = null, CA = null;      // 쟁점 고치기 창 { cid, id, busy, t0, b0, s0 } · 쟁점 더하기 창 { cid, busy }
  var TW = 0, TW_T = 0, TWH = 0;  // 견적가 흐름 그림 폭(잰 값 — 0 = 아직) · 창 크기 바뀜 뒤 다시 재기 · 그린 그림 높이
  /** 그림 치수 — 칸 높이(CSS .qtrend 150 · 폰 116)에서 날짜 글 18 을 뺀 그림 높이 h · 날짜 축 줄 ax · 위 여유 top · 점이 놓이는 높이 ph(축과 점이 겹치지 않게) */
  function tDim() {
    var phone = !!(window.matchMedia && window.matchMedia('(max-width:600px)').matches), h = phone ? 98 : 132;
    return { h: h, ax: h - 12, top: 12, ph: h - 36 };
  }
  var MASK_NOTE = '가려진 숫자가 있는 글은 고칠 수 없어요. 상태만 바꿀 수 있어요.';
  function loadCust(id) {
    var D = CUSTD[id] || (CUSTD[id] = { d: null, err: '', p: null, iss: null, ierr: '' });
    if (D.p) return D.p;
    // 쟁점은 따로 실패해도 된다(고객 카드는 그대로 · 쟁점 칸에만 까닭)
    var il = act({ op: 'issue_list', customer_id: id }).then(function (j) { return { ok: true, v: Array.isArray(j.issues) ? j.issues : [] }; },
      function (e) { return { ok: false, v: errSay(e, '쟁점을 불러오지 못했어요.') }; });
    D.p = Promise.all([act({ op: 'customer_view', customer_id: id }), il]).then(function (x) {
      var j = x[0];
      D.p = null; D.err = ''; D.d = j;
      if (x[1].ok) { D.iss = x[1].v; D.ierr = ''; } else if (!Array.isArray(D.iss)) D.ierr = x[1].v;
      if (j.customer && j.customer.name) CUST[id] = j.customer.name;
    }, function (e) {
      D.p = null;
      D.err = e && e.status === 404 ? '고객을 찾을 수 없어요. 합쳐졌거나 지워진 고객이에요.' : errSay(e, '고객 견적을 불러오지 못했어요.');
    });
    return D.p;
  }
  function wantCust(id) { return loadCust(id).then(function () { if (C.state().VIEW === 'q_customer' && CUSTID === id) repaint(); }); }
  function openCust(id) { if (!id) return; CUSTID = id; C.go('q_customer'); }
  /** 쟁점만 다시 받는다(고치기 403 · 404 뒤 · 다시 불러오기) — 받으면 화면은 보던 자리 그대로 */
  function loadIssues(cid) {
    var D = CUSTD[cid]; if (!D) return Promise.resolve();
    return act({ op: 'issue_list', customer_id: cid }).then(function (j) { D.iss = Array.isArray(j.issues) ? j.issues : []; D.ierr = ''; },
      function (e) { if (!Array.isArray(D.iss)) D.ierr = errSay(e, '쟁점을 불러오지 못했어요.'); })
      .then(function () { if (C.state().VIEW === 'q_customer' && CUSTID === cid) stay(); });
  }
  function deltaHtml(v) {
    if (v == null) return '<span class="dim">—</span>';
    var n = Number(v);
    return esc((n > 0 ? '+' : n < 0 ? '-' : '') + numText(Math.abs(n)) + '원');
  }
  function ymdOf(iso) { var t = Date.parse(str(iso)); return isFinite(t) && iso ? C.ymd(t) : ''; }
  /** 견적가 칸 — 숫자면 원 · 서버가 가린 글(•••)이면 그대로 · 없으면 — */
  function amtHtml(v) { return typeof v === 'number' && isFinite(v) ? esc(QV.won(v)) : v != null && v !== '' ? esc(str(v)) : '<span class="dim">—</span>'; }
  /** 질의 기록 한 줄 — chips = 이 기록에서 남긴 쟁점 주제(고객 카드 · 서버가 가린 글 그대로) */
  function logLiHtml(l, chips) {
    var who = l.by_user ? C.nameOf(l.by_user) : '', att = l.attach || l.attach_path;
    var qd = l.quote_id ? docRow(l.quote_id) : null;
    return '<li data-qlog="' + esc(l.id) + '"><span class="d">' + esc(mdOf(l.at)) + (l.channel ? ' · ' + esc(CHANNEL[l.channel] || '') : '') + '</span>' +
      '<span class="s">' + esc(l.summary || '') +
        (chips && chips.length ? '<span class="qlchips">' + chips.map(function (t) { return '<span class="kind" title="' + esc(t) + '">' + esc(t) + '</span>'; }).join('') + '</span>' : '') + '</span>' +
      '<span class="w">' + (qd && qd.no ? '<a class="qlq" href="#/q_doc/' + Number(l.quote_id) + '">' + esc(qd.no) + '</a>' + (who || att ? ' · ' : '') : '') + esc(who) +
        (att ? (who ? ' · ' : '') + '<button type="button" class="qlatt" data-qlatt="' + esc(l.id) + '" title="첨부 파일을 받아요" aria-label="' + esc(mdOf(l.at) + ' 기록 첨부 받기') + '">' + ic('link', 12) + '첨부</button>' : '') + '</span></li>';
  }
  /** 표 · 요약에 쓰는 견적 — 볼 수 있는 줄만(visible:false 는 그래프 눈금으로만) */
  function custQuotes(g) { return (g.quotes || []).filter(function (r) { return r && r.visible !== false; }); }
  /** 그래프 자료 — vis = 금액이 보이는 견적 { id, date, amount, outcome } · hid = 볼 수 없는 견적의 날짜만(번호 대신 h0 · h1 …) */
  function trendData(g) {
    var vis = [], hid = [], n = 0;
    (g.quotes || []).forEach(function (r) {
      if (!r) return;
      if (r.visible === false || (r.amount != null && typeof r.amount !== 'number')) { if (r.created_at) hid.push({ id: 'h' + (n++), date: r.created_at, amount: 0 }); return; }
      if (typeof r.amount === 'number' && isFinite(r.amount)) vis.push({ id: r.id, date: r.created_at, amount: r.amount, outcome: r.outcome || null });
    });
    var ys = vis.map(function (v) { return ymdOf(v.date).slice(0, 4); }).filter(Boolean);
    return { vis: vis, hid: hid, years: ys.length > 1 && ys[0] !== ys[ys.length - 1] };
  }
  /** 그림 안(svg + 날짜 글) — w = 잰 폭. 점 = 금액이 보이는 견적(수주 · 실주 · 그 밖 색) · 선 = 그 점만 날짜 차례로 · 회색 눈금 = 볼 수 없는 견적 */
  function trendInner(t, w) {
    if (!w || !t.vis.length) return '';
    var xs = {}, by = {}, dm = tDim(), TH = dm.h, TAX = dm.ax, TTOP = dm.top, TPH = dm.ph;
    QV.trendPoints(t.vis.concat(t.hid), w, TPH).forEach(function (p) { xs[String(p.id)] = p; });   // x 는 눈금까지 넣은 날짜 폭으로(같은 축)
    t.vis.forEach(function (v) { by[String(v.id)] = v; });
    var dOf = function (d) { var y = ymdOf(d); return y ? (t.years ? y.slice(2, 4) + '.' : '') + y.slice(5, 7) + '.' + y.slice(8, 10) : ''; };
    var pts = QV.trendPoints(t.vis, w, TPH).map(function (p) { var a = xs[String(p.id)]; return a ? { id: p.id, x: a.x, y: Math.round((TTOP + p.y) * 10) / 10, amount: p.amount, outcome: p.outcome } : null; }).filter(Boolean);
    var ticks = t.hid.map(function (h) { return xs[h.id]; }).filter(Boolean);
    var cls = function (o) { return o === 'won' ? 'won' : o === 'lost' ? 'lost' : 'etc'; };
    var svg = '<svg class="qtrsvg" width="' + w + '" height="' + TH + '" role="img" aria-label="' + esc('견적가 흐름 — 금액이 보이는 견적 ' + pts.length + '건') + '">' +
      '<line class="qtrb" x1="0" x2="' + w + '" y1="' + TAX + '" y2="' + TAX + '"></line>' +
      ticks.map(function (p) { return '<line class="qtrh" x1="' + p.x + '" x2="' + p.x + '" y1="' + (TAX - 6) + '" y2="' + (TAX + 6) + '"></line>'; }).join('') +
      (pts.length > 1 ? '<polyline class="qtrl" points="' + pts.map(function (p) { return p.x + ',' + p.y; }).join(' ') + '"></polyline>' : '') +
      pts.map(function (p) {
        var v = by[String(p.id)] || {};
        return '<circle class="qtrp ' + cls(p.outcome) + '" cx="' + p.x + '" cy="' + p.y + '" r="5"><title>' + esc([dOf(v.date), QV.won(p.amount), OUTCOME[p.outcome] || '결과 없음'].join(' · ')) + '</title></circle>';
      }).join('') + '</svg>';
    // 날짜 글 — 처음 · 마지막 점 아래(서로 가까우면 마지막만). 칸 끝에서 잘리지 않게 안쪽으로
    var lab = function (p) { return '<span class="qtrd" style="left:' + Math.max(30, Math.min(w - 30, p.x)) + 'px">' + esc(dOf((by[String(p.id)] || {}).date)) + '</span>'; };
    var a = pts[0], b = pts[pts.length - 1];
    var labs = pts.length > 1 && Math.abs(b.x - a.x) >= 64 ? lab(a) + lab(b) : lab(b);
    return svg + '<div class="qtrax" aria-hidden="true">' + labs + '</div>';
  }
  /** 칸 폭을 재 그림을 다시 그린다(처음 그린 뒤 · 창 크기 바뀜 뒤) — 칸 높이는 고정이라 아래가 움직이지 않는다 */
  function trendFit() {
    var el = $('qTrend'); if (!el || C.state().VIEW !== 'q_customer') return;
    var D = CUSTD[CUSTID]; if (!D || !D.d) return;
    var w = Math.floor(el.clientWidth), t = trendData(D.d), h = tDim().h;
    if (!w || !t.vis.length || (w === TW && h === TWH && el.querySelector('svg'))) return;
    TW = w; TWH = h; el.innerHTML = trendInner(t, w);
  }
  function trendHtml(g) {
    var t = trendData(g), n = t.vis.length;
    var lg = n ? '<div class="qtrlg"><span class="qtrk won">수주</span><span class="qtrk lost">실주</span><span class="qtrk etc">보류 · 결과 없음</span>' +
      (t.hid.length ? '<span class="qtrk hid">회색 눈금 = 다른 부서 견적(금액 가림)</span>' : '') + '</div>' : '';
    return '<section class="sect" id="qTrendSec"><div class="hd"><h2>견적가 흐름</h2><span class="cnt">금액이 보이는 견적 ' + n + '건</span><div class="sp"></div></div>' +
      '<div class="panel qtrw"><div class="qtrend" id="qTrend">' + (n ? (TW ? trendInner(t, TW) : '') : '<p class="qtrnone">금액이 보이는 견적이 없어 흐름을 그리지 않았어요.</p>') + '</div>' + lg + '</div></section>';
  }
  function ciOpen(i) { return !!i && (i.status === 'open' || i.status === 'carry'); }
  function ciCard(i) {
    var id = Number(i.id), who = i.created_by ? C.nameOf(i.created_by) : '', d = ymdOf(i.created_at);
    return '<div class="qf qci" data-ciid="' + id + '"><div class="qfh">' + issueChip(i.status) + '<span class="qfw">' + esc([who, d].filter(Boolean).join(' · ')) + '</span>' +
      (i.can_edit ? '<button type="button" class="btn sm qcied" id="qCiEd' + id + '" data-qciedit="' + id + '" data-fk="qci:' + id + '" data-pback="qCiAdd" aria-label="' + esc('쟁점 고치기 ' + str(i.topic)) + '">' + ic('edit', 13) + '고치기</button>' : '') +
      '</div><div class="qft">' + esc(i.topic || '') + '</div>' + (i.body ? '<div class="qfe">' + esc(i.body) + '</div>' : '') + '</div>';
  }
  /** 쟁점 점검표 — 열린 것(번호 차례) · 풀린 것은 접힌 칸 */
  function ciHtml(D) {
    var ok = Array.isArray(D.iss), byId = function (a, b) { return Number(a.id) - Number(b.id); };
    var open = ok ? D.iss.filter(ciOpen).sort(byId) : [], done = ok ? D.iss.filter(function (i) { return !ciOpen(i); }).sort(byId) : [], exp = !!CIDONE[CUSTID];
    var hd = '<div class="hd"><h2>쟁점</h2>' + (ok ? '<span class="cnt">열림 ' + open.length + '개</span>' : '') + '<div class="sp"></div>' +
      (ok ? '<button type="button" class="btn sm" id="qCiAdd" data-fk="qciadd">' + ic('edit', 13) + '쟁점 더하기</button>' : '') + '</div>';
    if (!ok) return '<section class="sect" id="qCiSec">' + hd + '<p class="qinone qcierr"><span>' + esc(D.ierr || '쟁점을 불러오지 못했어요.') + '</span>' +
      '<button type="button" class="btn sm" data-qciretry>다시 불러오기</button></p></section>';
    return '<section class="sect" id="qCiSec">' + hd +
      (open.length ? '<div class="qfinds" id="qCi">' + open.map(ciCard).join('') + '</div>' : '<p class="qinone" id="qCi">' + ic('check', 15) + '<span>열린 쟁점이 없어요</span></p>') +
      (done.length ? '<div class="qcidone"><button type="button" class="qpfold qcifold" id="qCiDoneBtn" data-fk="qcidone" aria-expanded="' + exp + '" aria-controls="qCiDone">풀린 쟁점' +
        '<span class="cnt">' + done.length + '개</span>' + ic('down', 14) + '</button><div class="qfinds" id="qCiDone"' + (exp ? '' : ' hidden') + '>' + done.map(ciCard).join('') + '</div></div>' : '') +
      '</section>';
  }
  function custTopHtml(g, D) {
    var qs = custQuotes(g), n = { won: 0, lost: 0, hold: 0 }, last = null;
    qs.forEach(function (r) { if (n[r.outcome] != null) n[r.outcome]++; if (typeof r.amount === 'number' && isFinite(r.amount)) last = r; });   // 만든 날 차례 — 마지막 = 금액이 있는 가장 늦은 견적
    var open = Array.isArray(D.iss) ? D.iss.filter(ciOpen).length : null;
    var item = function (k, v, cls) { return '<div><dt>' + esc(k) + '</dt><dd' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</dd></div>'; };
    return '<div class="panel qtop" id="qCustTop"><dl class="qhd">' + item('견적', esc(qs.length + '건')) + item('수주 · 실주 · 보류', esc(n.won + ' · ' + n.lost + ' · ' + n.hold)) +
      item('마지막 견적가', last ? esc(QV.won(last.amount)) : '<span class="dim">—</span>', 'qamt') + item('열린 쟁점', open == null ? '<span class="dim">—</span>' : esc(open + '개')) + '</dl></div>';
  }
  function viewCust() {
    if (!CUSTID) {
      return C.head('고객별 견적', '') + '<div class="panel"><div class="blank"><div class="ico">' + ic('users', 21) + '</div><div class="t">고른 고객이 없어요</div>' +
        '<div class="d">견적 목록에서 고객 이름을 눌러 주세요.</div><div class="bact" style="margin-top:12px"><button class="btn" data-v="q_list">견적 목록으로</button></div></div></div>';
    }
    var D = CUSTD[CUSTID];
    if (!D || (!D.d && !D.err)) { wantCust(CUSTID); return C.head(CUST[CUSTID] || '고객별 견적', '&nbsp;') + C.skeleton(); }
    if (!D.d) {
      return C.head('고객별 견적', '') + '<div class="panel"><div class="blank"><div class="ico">' + ic('alert', 21) + '</div><div class="t">' + esc(D.err) + '</div>' +
        '<div class="bact" style="margin-top:12px"><button class="btn" data-qcretry>다시 불러오기</button><button class="btn" data-v="q_list">견적 목록으로</button></div></div></div>';
    }
    var g = D.d, qs = custQuotes(g), ls = g.logs || [], iss = Array.isArray(D.iss) ? D.iss : [];
    var rows = qs.length ? qs.map(function (r) {
      var t = QV.statusText({ status: r.status, outcome: r.outcome, valid_until: r.valid_until, today: today() });
      return '<tr class="clk" tabindex="0" data-qopen="' + esc(r.id) + '"><td class="lead qno">' + esc(r.no || '') + '</td>' +
        '<td class="qt" title="' + esc(r.title || '') + '">' + esc(r.title || '') + '</td>' +
        '<td class="n qa">' + amtHtml(r.amount) + '</td>' +
        '<td class="n qcd"><span class="k">앞 견적과 차이</span>' + deltaHtml(r.delta) + '</td>' +
        '<td class="qs">' + stHtml(t) + '</td>' +
        '<td class="qo">' + (r.outcome ? esc(OUTCOME[r.outcome] || '') : '<span class="dim">—</span>') + '</td>' +
        '<td class="dim qw">' + esc(ymdOf(r.created_at)) + '</td></tr>';
    }).join('') : '<tr class="qnone"><td colspan="7" class="dim">볼 수 있는 이 고객 견적이 없어요.</td></tr>';
    var chipsOf = function (l) { return iss.filter(function (i) { return i.source_log_id != null && Number(i.source_log_id) === Number(l.id); }).map(function (i) { return str(i.topic); }); };
    setTimeout(trendFit, 0);       // 그린 뒤 칸 폭을 재 그래프를 그린다(높이 고정 — 아래가 안 움직인다)
    return C.head(g.customer.name || '고객별 견적', '<a href="#/q_list" class="dim">견적 목록</a>') +
      custTopHtml(g, D) + trendHtml(g) + ciHtml(D) +
      '<section class="sect" id="qCustSec"><div class="hd"><h2>견적</h2><span class="cnt">' + qs.length + '건 · 만든 날 차례</span><div class="sp"></div></div>' +
      '<div class="panel"><div class="scroll"><table id="qCustList" class="qct"><thead><tr><th>견적번호</th><th>건명</th><th class="n">견적가</th><th class="n">앞 견적과 차이</th><th>상태</th><th>수주</th><th>만든 날</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div></div></section>' +
      '<section class="sect" id="qCustLogSec"><div class="hd"><h2>고객 질의 · 회신</h2><span class="cnt">' + ls.length + '건</span><div class="sp"></div></div>' +
      '<div class="panel"><ul class="qlogs" id="qCustLogs">' + (ls.length ? ls.map(function (l) { return logLiHtml(l, chipsOf(l)); }).join('') : '<li class="dim">볼 수 있는 이 고객 질의 · 회신 기록이 없어요.</li>') + '</ul></div></section>' +
      '<div class="anote">볼 권한이 있는 견적과 기록만 보여요. 앞 견적과 차이는 바로 앞 줄 견적가와 견준 값이에요.</div>';
  }
  /* ── 쟁점 고치기 · 더하기 창(고객 카드) ── */
  function ciFind(id) { var D = CUSTD[CUSTID]; return D && Array.isArray(D.iss) ? D.iss.filter(function (i) { return Number(i.id) === Number(id); })[0] || null : null; }
  /** 답으로 받은 쟁점을 그 고객 목록에 넣는다(있으면 바꾸고 없으면 더한다) */
  function ciPut(cid, it) {
    var D = CUSTD[cid]; if (!D || !it || !Array.isArray(D.iss)) return;
    var k = D.iss.findIndex(function (i) { return Number(i.id) === Number(it.id); });
    if (k >= 0) D.iss[k] = it; else D.iss.push(it);
  }
  function masked(v) { return str(v).indexOf('•••') >= 0; }
  function stOpts(cur) { return ['open', 'carry', 'resolved'].map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(ISSUE_ST[k][0]) + '</option>'; }).join(''); }
  function custName(cid) { var D = CUSTD[cid]; return str(D && D.d && D.d.customer && D.d.customer.name) || str(CUST[cid]); }
  function openCiEdit(id) {
    var i = ciFind(id); if (!i || !i.can_edit || !$('panel')) return;
    var mt = masked(i.topic), mb = masked(i.body);
    CE = { cid: CUSTID, id: Number(i.id), busy: false, t0: str(i.topic), b0: str(i.body), s0: ISSUE_ST[i.status] ? i.status : 'open' };
    var body = '<div class="form qceform">' +
      '<div class="frow"><label class="flab" for="qceTopic">주제</label><div class="fbody">' +
        '<input class="inp" id="qceTopic" maxlength="40" autocomplete="off" value="' + esc(i.topic || '') + '"' + (mt ? ' readonly' : '') + '>' +
        '<div class="fhint">' + esc(mt ? MASK_NOTE : '40자까지 적을 수 있어요.') + '</div></div></div>' +
      '<div class="frow"><label class="flab" for="qceSt">상태</label><div class="fbody"><select class="inp" id="qceSt">' + stOpts(CE.s0) + '</select></div></div>' +
      '<div class="frow"><label class="flab" for="qceBody">설명</label><div class="fbody">' +
        '<textarea class="inp qlibody" id="qceBody" maxlength="500"' + (mb ? ' readonly' : '') + ' placeholder="필요하면 짧게 적어 주세요(500자까지)">' + esc(i.body || '') + '</textarea>' +
        (mb ? '<div class="fhint">' + esc(MASK_NOTE) + '</div>' : '') + '</div></div>' +
      '<div class="qnst" id="qceMsg" role="status" aria-live="polite"></div></div>';
    C.openPanel('쟁점 고치기', custName(CUSTID), body, '<button type="button" class="btn pri" id="qceGo">저장</button><button type="button" class="btn" data-close>취소</button>');
    var f = mt ? $('qceSt') : $('qceTopic'); if (f) { try { f.focus(); } catch (e) { } }
  }
  /** 저장 — 바꾼 칸만(가린 칸 · 그대로인 칸은 보내지 않는다 — 보내면 서버가 가린 글을 진짜 글로 덮거나 403) */
  function saveCiEdit() {
    if (!CE || CE.busy) return;
    var ce = CE, tp = $('qceTopic'), bd = $('qceBody'), st = $('qceSt');
    var live = function () { return CE === ce && !!$('qceGo'); };
    var b = { op: 'issue_update', issue_id: ce.id };
    if (tp && !tp.readOnly && str(tp.value).trim() !== ce.t0.trim()) b.topic = str(tp.value).trim();
    if (bd && !bd.readOnly && str(bd.value).trim() !== ce.b0.trim()) b.body = str(bd.value).trim();
    if (st && st.value !== ce.s0) b.status = st.value;
    if (b.topic === undefined && b.body === undefined && b.status === undefined) { slotSay('qceMsg', '바꾼 것이 없어요.', false); return; }
    if (b.topic !== undefined && !b.topic) { slotSay('qceMsg', '쟁점 주제를 적어 주세요.', true); try { tp.focus(); } catch (e) { } return; }
    ce.busy = true;
    var go = $('qceGo'); if (go) go.disabled = true;
    var slow = setTimeout(function () { if (ce.busy && live()) slotSay('qceMsg', '저장하는 중이에요…', false); }, 600);
    act(b).then(function (j) {
      clearTimeout(slow); ce.busy = false;
      ciPut(ce.cid, j.issue);
      var was = live();
      if (was) { CE = null; C.closePanel(); }
      C.toastOk('쟁점을 고쳤어요.');
      if (C.state().VIEW === 'q_customer' && CUSTID === ce.cid) {
        stay();
        // 풀림으로 고쳐 카드가 접힌 「풀린 쟁점」 칸으로 가면 [고치기]가 숨어 초점이 문서 밖으로 떨어진다 — 풀린 쟁점 단추로(없으면 쟁점 더하기 — 2026-12-10 검토 M5)
        var eb = $('qCiEd' + ce.id), fa = document.activeElement;
        if (was && (!eb || !eb.getClientRects().length) && (!fa || fa === document.body || fa === eb || !fa.getClientRects().length)) {
          var fb = $('qCiDoneBtn') || $('qCiAdd'); if (fb) { try { fb.focus(); } catch (x) { } }
        }
      }
    }, function (e) {
      clearTimeout(slow); ce.busy = false;
      var m = errSay(e, '쟁점을 고치지 못했어요.');
      if (live()) { var g2 = $('qceGo'); if (g2) g2.disabled = false; slotSay('qceMsg', m, true); } else C.toast(m, true);
      if (e && (e.status === 403 || e.status === 404)) loadIssues(ce.cid);     // 그 사이 권한 · 쟁점이 바뀌었다 — 지금 목록으로(창은 그대로)
    });
  }
  /** 고객 카드 지난 주제 — 같은 글은 한 번 · 「•••」가 든 주제는 뺀다(골라 보내면 가린 글이 새 주제가 된다) */
  function topicsFrom(list) {
    var seen = {}, out = [];
    (list || []).forEach(function (i) {
      var t = str(i && i.topic).trim();
      if (!t || t.indexOf('•••') >= 0 || seen[t]) return;
      seen[t] = true; out.push(t);
    });
    return out;
  }
  function openCiAdd() {
    var D = CUSTD[CUSTID]; if (!D || !D.d || !Array.isArray(D.iss) || !$('panel')) return;
    var tps = topicsFrom(D.iss);
    CA = { cid: CUSTID, busy: false };
    var body = '<div class="form qcaform">' +
      '<div class="frow"><label class="flab" for="qcaTopic">주제<em class="req">*</em></label><div class="fbody">' +
        '<input class="inp" id="qcaTopic" maxlength="40" autocomplete="off"' + (tps.length ? ' list="qcaTopics"' : '') + ' placeholder="' + (tps.length ? '지난 주제를 고르거나 새로 적어 주세요' : '주제를 짧게 적어 주세요') + '">' +
        (tps.length ? '<datalist id="qcaTopics">' + tps.map(function (t) { return '<option value="' + esc(t) + '"></option>'; }).join('') + '</datalist>' : '') +
        '<div class="fhint">40자까지 적을 수 있어요.</div></div></div>' +
      '<div class="frow"><label class="flab" for="qcaSt">상태</label><div class="fbody"><select class="inp" id="qcaSt">' + stOpts('open') + '</select></div></div>' +
      '<div class="frow"><label class="flab" for="qcaBody">설명</label><div class="fbody">' +
        '<textarea class="inp qlibody" id="qcaBody" maxlength="500" placeholder="필요하면 짧게 적어 주세요(500자까지)"></textarea></div></div>' +
      '<div class="qnst" id="qcaMsg" role="status" aria-live="polite"></div></div>';
    C.openPanel('쟁점 더하기', custName(CUSTID), body, '<button type="button" class="btn pri" id="qcaGo">더하기</button><button type="button" class="btn" data-close>취소</button>');
    var f = $('qcaTopic'); if (f) { try { f.focus(); } catch (e) { } }
  }
  function saveCiAdd() {
    if (!CA || CA.busy) return;
    var ca = CA, live = function () { return CA === ca && !!$('qcaGo'); };
    var tp = str(($('qcaTopic') || {}).value).trim(), bd = str(($('qcaBody') || {}).value).trim(), st = str(($('qcaSt') || {}).value);
    if (!tp) { slotSay('qcaMsg', '쟁점 주제를 적어 주세요.', true); var t0 = $('qcaTopic'); if (t0) { try { t0.focus(); } catch (e) { } } return; }
    var b = { op: 'issue_add', customer: custName(ca.cid), topic: tp, status: ISSUE_ST[st] ? st : 'open' };
    if (bd) b.body = bd;
    ca.busy = true;
    var go = $('qcaGo'); if (go) go.disabled = true;
    var slow = setTimeout(function () { if (ca.busy && live()) slotSay('qcaMsg', '저장하는 중이에요…', false); }, 600);
    act(b).then(function (j) {
      clearTimeout(slow); ca.busy = false;
      ciPut(ca.cid, j.issue);
      if (live()) { CA = null; C.closePanel(); }
      C.toastOk('쟁점을 남겼어요.');
      if (C.state().VIEW === 'q_customer' && CUSTID === ca.cid) stay();
    }, function (e) {
      clearTimeout(slow); ca.busy = false;
      var m = errSay(e, '쟁점을 남기지 못했어요.');
      if (live()) { var g2 = $('qcaGo'); if (g2) g2.disabled = false; slotSay('qcaMsg', m, true); } else C.toast(m, true);
    });
  }
  /** 확인할 쟁점 [다시 불러오기](검토 M7) — get 을 다시 받는다(받아 둔 견적 화면은 그대로). 받는 동안 단추는 잠금 표시만(끄면 초점이 떨어진다).
   *  다시 받아 쟁점이 오면 단추가 없어지므로 초점을 쟁점 칸 제목(또는 쟁점 없음 줄)으로 · 또 못 받으면 단추 그대로 + 알림 */
  function retryIssues() {
    var g = curG(); if (!g || ISS_RETRY) return;
    var id = g.doc.id, b = $('qIssRetry'), had = !!b && document.activeElement === b;
    ISS_RETRY = id;
    if (b) b.setAttribute('aria-disabled', 'true');
    loadDoc(id).then(function () {
      ISS_RETRY = 0;
      var D = DOCD[id];
      if (D && D.err) C.toast(D.err, true);
      else if (D && D.d && issuesFailed(D.d)) C.toast('쟁점을 불러오지 못했어요. 잠시 후 다시 해 주세요.', true);
      if (!onDoc(id)) return;
      stay();
      var r = $('qIssRetry');
      if (r) { r.removeAttribute('aria-disabled'); if (had && document.activeElement !== r) { try { r.focus(); } catch (x) { } } return; }
      if (had) { var f = $('qIssH') || $('qIssNone'); if (f) { try { f.focus(); } catch (x) { } } }
    });
  }
  function toggleCiDone() {
    var b = $('qCiDoneBtn'), box = $('qCiDone'); if (!b || !box) return;
    CIDONE[CUSTID] = !CIDONE[CUSTID];
    box.hidden = !CIDONE[CUSTID];
    b.setAttribute('aria-expanded', CIDONE[CUSTID] ? 'true' : 'false');
  }

  /* ── 새 견적 창 ── */
  function openNew() {
    if (!$('panel')) return;
    NEW_BUSY = false;
    var cs = Object.keys(CUST).map(function (k) { return CUST[k]; }).sort(cmpS);
    var copies = (DOCS || []).filter(function (d) { return Number(d.cur_ver) > 0 && canCopy(d); });
    var body = '<div class="form qnform">' +
      '<div class="frow"><label class="flab" for="qnTitle">건명<em class="req">*</em></label><div class="fbody">' +
        '<input class="inp" id="qnTitle" maxlength="200" autocomplete="off" placeholder="예: 정류장 안내기 유지보수"></div></div>' +
      '<div class="frow"><label class="flab" for="qnCust">고객</label><div class="fbody">' +
        '<input class="inp" id="qnCust" maxlength="100" autocomplete="off" list="qnCustL" placeholder="고객 이름">' +
        '<datalist id="qnCustL">' + cs.map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('') + '</datalist>' +
        '<div class="fhint">목록에 없는 이름을 적으면 새 고객으로 만들어요.</div></div></div>' +
      '<div class="frow"><label class="flab" for="qnType">종류</label><div class="fbody"><select class="inp" id="qnType"><option value="">고르지 않음</option>' +
        QTYPE_KEYS.map(function (k) { return '<option value="' + k + '">' + esc(QTYPE[k]) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="frow"><label class="flab" for="qnCopy">복사해서 시작</label><div class="fbody"><select class="inp" id="qnCopy"><option value="">빈 견적으로 시작</option>' +
        copies.map(function (d) { return '<option value="' + esc(d.id) + '">' + esc([d.no, custOf(d), d.title].filter(Boolean).join(' · ')) + '</option>'; }).join('') + '</select>' +
        '<div class="fhint">고른 견적의 마지막 판을 판 1로 가져와요. 비워 둔 칸은 그 견적에서 가져와요.</div></div></div>' +
      '<div class="qnst" id="qnSt" role="status" aria-live="polite"></div></div>';
    C.openPanel('새 견적', '만들면 견적번호를 바로 받아요.', body,
      '<button type="button" class="btn pri" id="qnGo">만들기</button><button type="button" class="btn" data-close>취소</button>');
    var t = $('qnTitle'); if (t) { try { t.focus(); } catch (e) { } }
  }
  function newSay(t, bad) { var s = $('qnSt'); if (s) { s.textContent = t; s.className = 'qnst' + (bad ? ' bad' : ''); } }
  function createNew() {
    if (NEW_BUSY) return;
    var title = str(($('qnTitle') || {}).value).trim(), cust = str(($('qnCust') || {}).value).trim();
    var qtype = str(($('qnType') || {}).value), copy = str(($('qnCopy') || {}).value);
    if (!title && !copy) { newSay('건명을 적어 주세요.', true); var ti = $('qnTitle'); if (ti) ti.focus(); return; }
    NEW_BUSY = true;
    var go = $('qnGo'); if (go) go.disabled = true;
    var slow = setTimeout(function () { if (NEW_BUSY) newSay('만드는 중이에요…', false); }, 600);
    var body = { op: 'create', title: title, customer: cust };
    if (qtype) body.qtype = qtype;
    if (copy) body.copy_from = Number(copy);
    act(body).then(function (j) {
      clearTimeout(slow); NEW_BUSY = false;
      var d = j.doc;
      if (DOCS) DOCS.unshift(d);
      if (cust && d.customer_id) CUST[d.customer_id] = cust;
      CUR = Number(d.id); CMP = {}; DOCD[CUR] = { d: null, err: '', p: null };
      C.closePanel();
      C.toastOk('견적을 만들었어요. 견적번호 ' + str(d.no));
      C.go('q_doc');
      wantList();
    }, function (e) {
      clearTimeout(slow); NEW_BUSY = false;
      var b = $('qnGo'); if (b) b.disabled = false;
      newSay(errSay(e, '견적을 만들지 못했어요.'), true);
    });
  }

  /* ══════════════════ 한 건 q_doc ══════════════════ */
  function canEdit(g) { return !!g && g.doc.owner === me() && isOpenDoc(g.doc.id); }
  function mkKey(g, fid) { return g.doc.id + ':' + (g.review ? g.review.id : 0) + ':' + fid; }
  function serverMark(g, fid) { return (g.marks || []).filter(function (m) { return m.fid === fid; })[0] || null; }
  /** 상신 판정에 쓰는 처리 표시 — 서버에 저장된 것만. 그 지적을 화면에서 바꾸는 중(적는 중 · 저장 중 · 실패)이면 빼고 센다(더 엄격하게). */
  function effMarks(g) {
    return (g.marks || []).filter(function (m) { var x = MKS[mkKey(g, m.fid)]; return !x || x.st === 'saved' || x.st === ''; });
  }
  function canMark(g) { return canEdit(g) && !!g.review && !!g.review.current && RV_BUSY !== g.doc.id; }
  /* ── 쟁점 판정 도우미(추가 묶음 Task 8) ── */
  /** 서버가 쟁점을 주는가 — 옛 서버면 get 에 issues 가 없다(그때는 1단계 화면 · 판정 그대로) */
  function hasIssues(g) { return !!g && Array.isArray(g.issues); }
  /** 서버가 쟁점을 읽다 실패했나 — issues: null(키는 있음 — 옛 서버는 키가 없다) 또는 extras_failed: true(2026-12-10 검토 M7).
   *  그때는 「확인할 쟁점이 없어요」라고 하지 않고(거짓) 못 불러왔다고 · [다시 불러오기] · 상신은 꺼 둔다 */
  function issuesFailed(g) { return !!g && (g.extras_failed === true || (Object.prototype.hasOwnProperty.call(g, 'issues') && g.issues === null)); }
  function icKey(g, iid) { return g.doc.id + ':' + (Number(g.doc.cur_ver) || 0) + ':' + iid; }
  /** 지금 판에 서버가 저장한 선택(get · issue_check 답) — 없으면 null */
  function serverCheck(g, iid) {
    return (g.issue_checks || []).filter(function (c) { return Number(c.issue_id) === Number(iid) && (c.ver == null || Number(c.ver) === Number(g.doc.cur_ver)); })[0] || null;
  }
  /** 상신 판정에 쓰는 쟁점 선택 — 서버에 저장된 것만. 화면에서 바꾸는 중(적는 중 · 저장 중 · 실패)인 쟁점은 빼고 센다(안 고른 것 — 더 엄격하게). */
  function effChecks(g) {
    return (g.issue_checks || []).filter(function (c) {
      if (c.ver != null && Number(c.ver) !== Number(g.doc.cur_ver)) return false;
      var x = ICS[icKey(g, c.issue_id)]; return !x || x.st === 'saved' || x.st === '';
    });
  }
  /** canSubmit 의 쟁점 몫 — { rows, fp }. 지문은 서버가 준 글 그대로(견주기만). 옛 서버면 null */
  function issueState(g) { return hasIssues(g) ? { rows: QV.issueRows(g.issues, effChecks(g)), fp: g.issues_fp == null ? null : g.issues_fp } : null; }
  /** 쟁점 단추 · 사유 칸을 켜 두나 — 만든 사람 · 열린 견적 · 판이 있고 검토 중이 아닐 때(선택은 판마다라 판이 없으면 고르지 않는다).
   *  올리는 중은 켜 둔 채 잠금 표시만 한다(aria-disabled · 읽기만 — 꺼 버리면 초점이 떨어진다 · 고침 3) */
  function canIssueBase(g) { return canEdit(g) && !!curVer(g) && RV_BUSY !== g.doc.id; }
  /** 쟁점을 고를 수 있나 — 위 + 올리는 중이 아닐 때 */
  function canIssue(g) { return canIssueBase(g) && UP_BUSY !== g.doc.id; }
  function issueOf(g, iid) { return (g.issues || []).filter(function (i) { return Number(i.id) === Number(iid); })[0] || null; }
  /** 해당 없음 사유가 넉넉한가 — 앞뒤 빈칸을 뺀 글자 수(이모지 하나 = 한 글자) 2 이상(QuoteView.issueChosen · 서버와 같은 셈) */
  function reasonOk(s) { return str(s).trim().replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '_').length >= 2; }
  /** 아래 고정 줄 상태 — { rv, sub, why } */
  function barState(g) {
    if (!g) return { rv: false, sub: false, why: '' };
    var d = g.doc, a = apprRow(d.id), own = d.owner === me(), open = isOpenDoc(d.id), cv = curVer(g);
    var busy = RV_BUSY === d.id || UP_BUSY === d.id;
    // 쟁점 몫은 만든 사람의 상신 판정에만(지문은 주인에게만 온다 — 다른 사람은 null · 조정 I 덧붙임)
    var cs = QV.canSubmit(g.review, effMarks(g), d.cur_ver, cv ? cv.sha256 : '', own ? issueState(g) : null);
    var why = '';
    if (myTurn(g)) why = '결재 차례예요. 결재함에서 승인하거나 반려해 주세요';
    else if (!own) why = '만든 사람만 검토를 받고 상신할 수 있어요';
    else if (a && a.status === 'submitted') why = '결재 중이에요. 고치려면 결재함에서 회수해 주세요';
    else if (a && a.status === 'approved') why = '결재가 끝난 견적이에요';
    else if (!cv) why = '먼저 엑셀 파일을 올려 주세요';
    else if (RV_BUSY === d.id) why = '검토하는 중이에요';
    else if (UP_BUSY === d.id) why = '파일을 올리는 중이에요';
    else if (issuesFailed(g)) why = '쟁점을 다시 불러와 주세요';
    else if (!g.review) why = '검토를 받아 주세요';
    else if (!cs.ok) why = cs.why;
    return { rv: own && open && !!cv && !busy, sub: own && open && !!cv && cs.ok && !busy && !issuesFailed(g), why: why };
  }
  function paintBar() {
    var g = curG(), s = barState(g), rv = $('qRvBtn'), sb = $('qSubmit'), w = $('qWhy');
    if (rv) rv.disabled = !s.rv;
    if (sb) sb.disabled = !s.sub;
    if (w && w.textContent !== s.why) { w.textContent = s.why; w.title = s.why; }
  }
  /** 검토 상태 줄 — { t, cls } (자리 고정 — 글만 바뀐다) */
  function rvState(g) {
    var cv = curVer(g), r = g.review, F = r ? QV.groupFindings(r.findings, effMarks(g)) : null;
    if (RV_BUSY === g.doc.id) return { t: '검토하는 중이에요. 규칙 검사와 AI 검토에 1분쯤 걸릴 수 있어요.', cls: '', busy: true };
    if (!cv) return { t: '엑셀 파일을 올린 뒤 검토를 받아 주세요.', cls: '' };
    if (!r) return { t: g.doc.owner === me() && isOpenDoc(g.doc.id) ? '아직 검토를 받지 않았어요. 아래 검토 받기를 눌러 주세요.' : '아직 검토를 받지 않았어요.', cls: '' };
    var tail = r.truncated ? ' 일부 시트는 요약만 봤어요.' : '';
    if (!r.current && isOpenDoc(g.doc.id)) return { t: '지금 판의 검토가 아니에요. 검토를 다시 받아 주세요.' + tail, cls: 'warn' };
    var st = str(r.ai_status);
    if (st === 'failed') return { t: 'AI 검토를 하지 못해 규칙으로만 검토했어요.' + tail, cls: 'warn' };
    if (st === 'off') return { t: 'AI 검토가 꺼져 있어 규칙으로만 검토했어요.' + tail, cls: 'warn' };
    if (st === 'limit') return { t: '오늘 AI 검토 횟수를 다 써서 규칙으로만 검토했어요.' + tail, cls: 'warn' };
    var nc = F.need.length + F.done.length, ni = F.info.length;
    return { t: (nc + ni ? '검토를 마쳤어요. 확인 ' + nc + '개 · 참고 ' + ni + '개' : '검토를 마쳤어요. 지적이 없어요') + '.' + tail, cls: tail ? 'warn' : nc + ni ? '' : 'ok' };
  }
  function rvStHtml(s) { return (s.busy ? ic('search', 15) : s.cls === 'warn' ? ic('alert', 15) : s.cls === 'ok' ? ic('check', 15) : ic('list', 15)) + '<span>' + esc(s.t) + '</span>'; }
  function paintRvSt() {
    var g = curG(), el = $('qRvSt'); if (!g || !el) return;
    var s = rvState(g);
    el.className = 'qrvst' + (s.cls ? ' ' + s.cls : '');
    el.innerHTML = rvStHtml(s);
    el.setAttribute('aria-busy', s.busy ? 'true' : 'false');
  }
  function headHtml(g) {
    var d = g.doc, t = statusOf(d), cu = g.customer || custOf(d);
    var item = function (k, v, cls, id) { return '<div><dt>' + esc(k) + '</dt><dd' + (cls ? ' class="' + cls + '"' : '') + (id ? ' id="' + id + '"' : '') + '>' + v + '</dd></div>'; };
    return '<div class="panel qtop" id="qHead"><dl class="qhd">' +
      item('견적번호', esc(d.no || '—')) + item('고객', d.customer_id && cu ? custBtn(d.customer_id, cu) : esc(cu || '—')) + item('건명', esc(d.title || '—')) +
      item('종류', d.qtype ? esc(QTYPE[d.qtype] || d.qtype) : '<span class="dim">—</span>') +
      item('견적가', d.amount != null ? esc(QV.won(d.amount)) : '<span class="dim">—</span>', 'qamt') +
      item('상태', stHtml(t), '', 'qStat') + item('유효기간', validHtml(d)) +
      item('수주 결과', d.outcome ? esc(OUTCOME[d.outcome] || '') : '<span class="dim">—</span>') +
      '</dl></div>';
  }
  function versHtml(g) {
    var d = g.doc, vs = g.versions || [], up = canEdit(g), id = d.id;
    var n = Object.keys(CMP).filter(function (k) { return CMP[k]; }).length;
    var right = '<button type="button" class="btn sm" id="qCmp"' + (n === 2 ? '' : ' disabled') + ' title="두 판을 골라 비교해요">비교</button>' +
      '<button type="button" class="btn sm" id="qUp"' + (up && UP_BUSY !== id && RV_BUSY !== id ? '' : ' disabled') + '>' + ic('upload', 13) + '올리기</button>' +
      '<input type="file" id="qUpFile" accept=".xlsx,' + XLSX_MIME + '" hidden' + (up ? '' : ' disabled') + '>';
    var msg = UPMSG.id === id ? UPMSG : { t: '', cls: '' };
    var rows = vs.length ? vs.map(function (v) {
      var cur = Number(v.ver) === Number(d.cur_ver);
      return '<tr data-qver="' + esc(v.ver) + '"><td class="lead qvn">판 ' + esc(v.ver) + (cur ? ' <span class="st ok">지금 판</span>' : '') + '</td>' +
        '<td class="qfn" title="' + esc(v.file_name || '') + '">' + esc(v.file_name || '') + ' <span class="dim">' + esc(sizeOf(v.size)) + '</span></td>' +
        '<td class="dim qvw">' + esc(whenOf(v.uploaded_at)) + '</td>' +
        '<td class="n qva">' + (v.cover_final != null ? esc(QV.won(v.cover_final)) : '<span class="dim">—</span>') + '</td>' +
        '<td class="qvd"><button type="button" class="btn sm" data-qdl="' + esc(v.ver) + '">' + ic('dl', 13) + '받기</button>' +
          '<button type="button" class="btn sm" data-qprev="' + esc(v.ver) + '" data-pnkey="' + esc(id + ':' + v.ver) + '" aria-controls="pnPane" title="파일을 받지 않고 표지를 화면에서 봐요">' + ic('eye', 13) + '미리보기</button></td>' +
        '<td class="qvc"><input type="checkbox" data-qcmp="' + esc(v.ver) + '" aria-label="판 ' + esc(v.ver) + ' 비교에 넣기"' + (CMP[v.ver] ? ' checked' : '') + (vs.length < 2 ? ' disabled' : '') + '></td></tr>';
    }).join('') : '<tr class="qnone"><td colspan="6" class="dim">아직 올린 판이 없어요. 엑셀 파일을 올려 주세요.</td></tr>';
    return '<section class="sect" id="qVerSec"><div class="hd"><h2>판</h2><span class="cnt">' + vs.length + '개</span>' +
      '<span class="qupst' + (msg.cls ? ' ' + msg.cls : '') + '" id="qUpSt" role="status" aria-live="polite" title="' + esc(msg.t) + '">' + esc(msg.t) + '</span>' + right + '</div>' +
      '<div class="panel"><div class="scroll"><table class="qvt"><thead><tr><th>판</th><th>파일</th><th>올린 때</th><th class="n">견적가</th><th>받기 · 미리보기</th><th>비교</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div></div></section>';
  }
  /** 저장 글 자리(한 줄 고정 — 높이 그대로). 폰에서 다 안 들어가는 긴 서버 글은 title 로 다 보이고, 그 줄의 단추 · 사유 칸이 aria-describedby 로 이 자리를 가리킨다(고침 1) */
  function svHtml(sid, sv) {
    var t = str(sv.msg);
    return '<span class="qsv' + (sv.cls ? ' ' + sv.cls : '') + '" id="' + sid + '" role="status"' + (t ? ' title="' + esc(t) + '"' : '') + '>' + esc(t) + '</span>';
  }
  /** 저장 글 자리 글자만 바꾼다(자리 그대로) — title 도 같은 글로 */
  function svPaint(el, t, cls) {
    el.textContent = t; el.className = 'qsv' + (cls ? ' ' + cls : '');
    if (t) el.title = t; else el.removeAttribute('title');
  }
  /** 저장 실패 알림(고침 2) — 그 줄 자리(el)에 글이 다 안 들어갈 때(폰 · 긴 서버 글)나 409(조용히 다시 받으면 그 줄 글이 사라진다)일 때만 띄운다.
   *  자리에 다 보이면 띄우지 않는다(같은 글을 두 번 — 화면낭독기도 두 번 읽고 · 폰에서는 아래 단추 줄을 가린다). 그 줄에서 방금 띄운 글과 같으면 다시 띄우지 않는다(m.lastToast · 저장되면 지운다) */
  function failToast(m, el, msg, e) {
    var cut = !!el && el.scrollWidth > el.clientWidth + 1;
    if (!(e && e.status === 409) && !cut) return;
    if (m.lastToast === msg) return;
    m.lastToast = msg;
    C.toast(msg, true);
  }
  /** 지적 번호(fid — 「rule:R2:표지!F20」 같은 글)를 id 에 쓸 수 있는 글로 — 영문 · 숫자 · - 만 남고 나머지는 _ + 16진(겹치지 않게 _ 도 바꾼다) */
  function fidKey(fid) {
    return encodeURIComponent(str(fid)).replace(/[^A-Za-z0-9-]/g, function (c) { return '_' + c.charCodeAt(0).toString(16); });
  }
  function cardHtml(g, f) {
    var sm = serverMark(g, f.fid), lm = MKS[mkKey(g, f.fid)], choice = lm ? lm.choice : sm ? sm.choice : '';
    var reason = lm ? lm.reason : sm && sm.reason ? sm.reason : '', ok = canMark(g), need = f.level === '확인';
    var sv = lm && lm.msg ? lm : sm ? { msg: need || choice ? '저장했어요' : '', cls: 'ok' } : { msg: '', cls: '' };
    // id 는 카드 차례가 아니라 지적(fid)마다 — 조용히 다시 그려도 본체가 id 로 같은 지적의 같은 단추 · 사유 칸에 초점을 되돌린다(고침 3)
    var fk = fidKey(f.fid), tid = 'qr-' + fk, sid = 'qfsv-' + fk, desc = ' aria-describedby="' + sid + '"';
    var btn = function (c, t) {
      return '<button type="button" id="qmk-' + fk + '-' + c + '" data-qmark="' + c + '" aria-pressed="' + (choice === c) + '"' + desc + (ok ? '' : ' disabled') + '>' + esc(t) + '</button>';
    };
    // 저장 글 자리를 가리키는 것(aria-describedby)은 초점이 가는 단추 · 사유 칸에만(카드 div 는 초점이 안 가 소용없다 — 고침 2)
    return '<div class="qf" data-fid="' + esc(f.fid) + '" data-lv="' + (need ? 'need' : 'info') + '">' +
      '<div class="qfh"><span class="kind qfsrc">' + (f.src === 'rule' ? '규칙' : 'AI') + '</span>' +
        '<span class="qflv st ' + (need ? 'warn' : 'dim') + '">' + (need ? '확인' : '참고') + '</span>' +
        '<span class="qfw">' + esc(f.where || '') + '</span></div>' +
      '<div class="qft">' + esc(f.what || '') + '</div>' +
      (f.evidence ? '<div class="qfe"><span class="k">근거</span>' + esc(f.evidence) + '</div>' : '') +
      (f.evidence_cross ? '<div class="qfe"><span class="k">다른 견적 근거</span>' + esc(f.evidence_cross) + '</div>' : '') +
      '<div class="qfa"><div class="seg" role="group" aria-label="처리">' + btn('fixed', '고침') + btn('keep', '그대로') + '</div>' +
        svHtml(sid, sv) + '</div>' +
      '<div class="qrs' + (choice === 'keep' ? ' on' : '') + '"><label class="sr" for="' + tid + '">그대로 두는 사유</label>' +
        '<textarea class="inp qreason" id="' + tid + '"' + desc + ' maxlength="500" placeholder="그대로 두는 사유를 적어 주세요(2자 이상)"' + (ok ? '' : ' disabled') + '>' + esc(reason) + '</textarea></div>' +
      '</div>';
  }
  function reviewHtml(g) {
    var r = g.review, fs = r ? QV.ordered(r.findings) : [], s = rvState(g);
    var F = r ? QV.groupFindings(r.findings, effMarks(g)) : { need: [], done: [], info: [] };
    var cnt = r ? '확인 ' + (F.need.length + F.done.length) + ' · 참고 ' + F.info.length : '';
    // 제목은 tabindex -1 — 「결재 전에 볼 것」의 [자세히]가 이리로 초점을 옮긴다(추가 묶음 Task 9)
    return '<section class="sect" id="qRvSec"><div class="hd"><h2 id="qRvH" tabindex="-1">검토 결과</h2>' + (cnt ? '<span class="cnt">' + esc(cnt) + '</span>' : '') + '<div class="sp"></div></div>' +
      '<div class="qrvst' + (s.cls ? ' ' + s.cls : '') + '" id="qRvSt" role="status" aria-live="polite" aria-busy="' + (s.busy ? 'true' : 'false') + '">' + rvStHtml(s) + '</div>' +
      (r && r.summary ? '<p class="qsum">' + esc(r.summary) + '</p>' : '') +
      // 견준 지난 견적은 상태 줄 · 요약 아래, 지적 카드 위 — 첫 검토가 끝나 칸이 생겨도 위쪽(상태 줄 · 판 목록)은 움직이지 않는다
      pastHtml(g) +
      '<div class="qfinds" id="qFinds">' + fs.map(function (f) { return cardHtml(g, f); }).join('') + '</div></section>';
  }
  function logsHtml(g) {
    var ls = (g.logs || []).slice().sort(function (a, b) { return cmpS(a.at, b.at) || (Number(a.id) || 0) - (Number(b.id) || 0); });
    return '<section class="sect" id="qLogSec"><div class="hd"><h2>고객 질의 · 회신</h2><span class="cnt">' + ls.length + '건</span><div class="sp"></div>' +
        '<button type="button" class="btn sm" id="qLogAdd"' + (LOG_BUSY === g.doc.id ? ' disabled' : '') + '>' + ic('edit', 13) + '기록 추가</button></div>' +
      '<div class="panel"><ul class="qlogs">' + (ls.length ? ls.map(function (l) {
        var who = l.by_user ? C.nameOf(l.by_user) : '';
        return '<li data-qlog="' + esc(l.id) + '"><span class="d">' + esc(mdOf(l.at)) + (l.channel ? ' · ' + esc(CHANNEL[l.channel] || '') : '') + '</span>' +
          '<span class="s">' + esc(l.summary || '') + '</span>' +
          '<span class="w">' + esc(who) + (l.attach_path ? (who ? ' · ' : '') + '<button type="button" class="qlatt" data-qlatt="' + esc(l.id) + '" title="첨부 파일을 받아요" aria-label="' + esc(mdOf(l.at) + ' 기록 첨부 받기') + '">' + ic('link', 12) + '첨부</button>' : '') + '</span></li>';
      }).join('') : '<li class="dim">아직 적은 질의 · 회신 기록이 없어요. 기록 추가를 눌러 남겨 주세요.</li>') + '</ul></div></section>';
  }
  /** 결재 끝 줄 — 결재가 끝난 견적만. 단추 다섯은 늘 같은 자리(수주 결과가 바뀌어도 · 만든 사람이 아니어도 꺼질 뿐) */
  function doneHtml(g) {
    var d = g.doc, a = apprRow(d.id);
    if (!a || a.status !== 'approved') return '';
    var own = d.owner === me(), fv = frozenVer(g);
    var ob = function (k) {
      return '<button type="button" data-qout="' + k + '" aria-pressed="' + (d.outcome === k) + '"' + (own && !(OC && OC.busy) ? '' : ' disabled') +
        (own ? '' : ' title="만든 사람만 수주 결과를 적을 수 있어요"') + '>' + esc(OUTCOME[k]) + '</button>';
    };
    var memo = d.outcome
      ? '결과 ' + OUTCOME[d.outcome] + (d.outcome_at ? ' · ' + whenOf(d.outcome_at) + ' 기록' : '') + (d.outcome_note ? ' · ' + d.outcome_note : '')
      : own ? '고객 결과가 나오면 수주 · 실주 · 보류 중에서 골라 주세요.' : '수주 결과는 만든 사람이 적어요.';
    return '<section class="sect" id="qDoneSec"><div class="hd"><h2>결재 끝</h2><span class="cnt">굳힌 판 ' + esc(fv) + '</span><div class="sp"></div></div>' +
      '<div class="panel qdone" id="qDone">' +
        '<button type="button" class="btn pri" id="qSubDl" title="결재가 끝난 판 그대로 받아요">' + ic('dl', 14) + '고객 제출본 받기</button>' +
        '<div class="seg qoseg" role="group" aria-label="수주 결과">' + ob('won') + ob('lost') + ob('hold') + '</div>' +
        '<button type="button" class="btn" id="qCopy"' + (COPY_BUSY || !canCopy(d) ? ' disabled' : '') + ' title="' + (canCopy(d) ? '이 견적을 복사해 새 견적으로 시작해요' : '만든 사람 · 결재선에 든 사람 · 관리자만 복사할 수 있어요') + '">' + ic('edit', 14) + '새 판 만들기</button>' +
        '<span class="qdmemo" title="' + esc(memo) + '">' + esc(memo) + '</span>' +
      '</div></section>';
  }
  /** 결재 끝에 굳힌 판(없으면 지금 판) */
  function frozenVer(g) { return g.frozen && g.frozen.ver ? Number(g.frozen.ver) : Number(g.doc.cur_ver); }
  /* ── 확인할 쟁점(추가 묶음 Task 8) — 판 칸 위. 줄 자리는 고르거나 저장해도 그대로(저장 글은 고정 자리 · 사유 칸은 누른 순간에만 펼침) ── */
  function issueChip(st) { var s = ISSUE_ST[st] || ['', 'dim']; return s[0] ? '<span class="st ' + s[1] + ' qist">' + esc(s[0]) + '</span>' : ''; }
  function issueRowHtml(g, row, idx, ok, lock) {
    var iss = issueOf(g, row.id) || {}, lc = ICS[icKey(g, row.id)], sc = serverCheck(g, row.id);
    var choice = lc ? lc.choice : sc ? sc.choice : '', reason = lc ? lc.reason : sc && sc.reason ? sc.reason : '';
    var sv = lc ? (lc.msg ? lc : { msg: '', cls: '' }) : sc ? { msg: '저장했어요', cls: 'ok' } : { msg: '', cls: '' };
    // id 는 줄 차례가 아니라 쟁점 번호로 — 다시 그릴 때(조용히 다시 받기 · 409 뒤) 본체가 id 로 초점을 되돌리므로 같은 쟁점의 같은 단추로 돌아온다(고침 2).
    //   저장 글 자리를 가리키는 것(aria-describedby)은 초점이 가는 단추 · 사유 칸에만.
    //   올리는 중(lock)이면 끄지 않고 잠금 표시만(aria-disabled · 사유 칸 읽기만 — 초점 그대로 · 고침 3)
    var n = Number(row.id), tid = 'qir-' + n, sid = 'qisv-' + n, desc = ' aria-describedby="' + sid + '"';
    var dis = ok ? (lock ? ' aria-disabled="true"' : '') : ' disabled';
    var btn = function (c, t) { return '<button type="button" id="qic-' + n + '-' + c + '" data-qic="' + c + '" aria-pressed="' + (choice === c) + '"' + desc + dis + '>' + esc(t) + '</button>'; };
    // 사유 칸 이름에도 주제를 넣는다 — 화면낭독기로 칸만 옮겨 다닐 때 어느 쟁점의 사유인지 들리게(고침 1)
    return '<div class="qf qi" data-iid="' + esc(row.id) + '">' +
      '<div class="qfh">' + issueChip(row.status) + '</div>' +
      '<div class="qft">' + esc(row.topic) + '</div>' +
      (iss.body ? '<div class="qfe">' + esc(iss.body) + '</div>' : '') +
      '<div class="qfa"><div class="seg" role="group" aria-label="' + esc(row.topic + ' 확인') + '">' + btn('reflected', '반영함') + btn('na', '해당 없음') + '</div>' +
        svHtml(sid, sv) + '</div>' +
      '<div class="qrs' + (choice === 'na' ? ' on' : '') + '"><label class="sr" for="' + tid + '">' + esc(row.topic + ' 해당 없음 사유') + '</label>' +
        '<textarea class="inp qireason" id="' + tid + '"' + desc + ' maxlength="500" placeholder="해당 없음으로 두는 사유를 적어 주세요(2자 이상)"' + (ok ? (lock ? ' readonly' : '') : ' disabled') + '>' + esc(reason) + '</textarea></div>' +
      '</div>';
  }
  /** 올리는 중 잠금 표시(고침 3) — 쟁점 단추는 aria-disabled · 사유 칸은 읽기만(끄지 않아 초점 그대로 · 자리 그대로). 실패하면 풀고, 마치면 새 판으로 다시 그린다 */
  function upLock(on) {
    Array.prototype.forEach.call(document.querySelectorAll('#qIss [data-qic]'), function (b) {
      if (b.disabled) return;
      if (on) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    });
    Array.prototype.forEach.call(document.querySelectorAll('#qIss textarea'), function (t) { if (!t.disabled) t.readOnly = !!on; });
  }
  function issuesHtml(g) {
    // 못 불러옴 — 쟁점 없음 줄과 같은 자리 · 같은 높이(다시 불러와 쟁점 없음이 돼도 아래 판 칸이 움직이지 않는다)
    if (issuesFailed(g)) return '<section class="sect" id="qIssSec"><p class="qinone qcierr" id="qIssFail"><span>쟁점을 불러오지 못했어요</span>' +
      '<button type="button" class="btn sm" id="qIssRetry" data-fk="qissretry"' + (ISS_RETRY === g.doc.id ? ' aria-disabled="true"' : '') + '>다시 불러오기</button></p></section>';
    if (!hasIssues(g)) return '';
    var rows = QV.issueRows(g.issues, g.issue_checks).filter(function (r) { return r.need; }), ok = canIssueBase(g), lock = UP_BUSY === g.doc.id;
    // 제목 · 없음 줄은 tabindex -1 — 409 뒤 다시 받아 초점이 있던 줄이 빠지고 남은 줄도 없으면 초점을 여기로(icRefocus · 고침 2)
    if (!rows.length) return '<section class="sect" id="qIssSec"><p class="qinone" id="qIssNone" tabindex="-1">' + ic('check', 15) + '<span>확인할 쟁점이 없어요</span></p></section>';
    return '<section class="sect" id="qIssSec"><div class="hd"><h2 id="qIssH" tabindex="-1">확인할 쟁점</h2><span class="cnt">' + rows.length + '개</span><div class="sp"></div></div>' +
      '<div class="qfinds" id="qIss">' + rows.map(function (r, i) { return issueRowHtml(g, r, i, ok, lock); }).join('') + '</div>' +
      // 안내 줄은 검토 · 상신을 하는 사람(만든 사람 · 열린 견적)에게만 — 결재자 · 같은 팀 · 결재 중에는 할 일이 없는 글이라 뺀다(검토 M4).
      //   판 없음 · 검토 중에도 그대로 둔다(canIssueBase 로 가르면 올리거나 검토할 때 줄이 생겼다 없어져 아래 판 칸이 움직인다)
      (canEdit(g) ? '<p class="qinote" id="qIssNote">쟁점이 바뀌면 검토를 다시 받아야 상신돼요</p>' : '') + '</section>';
  }
  /** 결재 끝 뒤(만든 사람만) — 지금 판에서 반영함을 고른 열린 쟁점. 이 화면에서 풀림으로 표시한 줄은 「풀림」으로 남는다(줄이 사라져 자리가 튀지 않게).
   *  줄 차례는 쟁점 번호 차례(서버는 열린 것 먼저라 풀림으로 표시하면 그 줄이 아래로 내려갔다 — 고침 1). */
  function resolvedRows(g) {
    if (!hasIssues(g)) return [];
    var ref = {};
    (g.issue_checks || []).forEach(function (c) { if (c.choice === 'reflected' && (c.ver == null || Number(c.ver) === Number(g.doc.cur_ver))) ref[c.issue_id] = true; });
    return g.issues.filter(function (i) { return ref[i.id] && (i.status === 'open' || i.status === 'carry' || RES_DONE[i.id]); })
      .sort(function (a, b) { return Number(a.id) - Number(b.id); });
  }
  /** 가장 긴 상태 딱지 글 — 풀린 쟁점 줄의 딱지 칸 폭을 늘 이만큼 잡는다(다음 견적에도 확인 → 풀림으로 바뀌어도 주제 칸 폭 · 줄 높이 그대로) */
  var ST_LONG = Object.keys(ISSUE_ST).map(function (k) { return ISSUE_ST[k][0]; }).sort(function (a, b) { return b.length - a.length; })[0];
  function resolvedHtml(g) {
    var d = g.doc, a = apprRow(d.id);
    if (!a || a.status !== 'approved' || d.owner !== me()) return '';
    var rows = resolvedRows(g);
    if (!rows.length) return '';
    // 칸 자리 고정 — 딱지 칸에는 가장 긴 딱지를, 단추 칸에는 그 줄에 없는 것(단추 · 「적은 팀만…」 글)을 보이지 않게 겹쳐 둔다(qrghost).
    //   그래서 단추 칸은 줄마다 폭 · 높이가 같다 — 딱지 칸이 줄마다 같은 세로줄에 선다(오와열 — 고침 2) · 꺾는 폭마다 단추 높이 그대로
    var G_BTN = '<span class="btn sm qrghost" aria-hidden="true">풀림으로 표시</span>', G_NO = '<span class="qrno qrghost" aria-hidden="true">적은 팀만 표시할 수 있어요</span>';
    return '<section class="sect" id="qResSec"><div class="hd"><h2>이번 견적으로 풀린 쟁점이 있나요?</h2><span class="cnt">' + rows.length + '개</span><div class="sp"></div></div>' +
      '<div class="panel"><ul class="qres" id="qRes">' + rows.map(function (i) {
        var done = i.status === 'resolved';
        var cell = done ? G_BTN + G_NO + '<span class="qrdone">표시했어요</span>'
          : i.can_edit ? G_NO + '<button type="button" class="btn sm" data-qres="' + esc(i.id) + '" aria-label="' + esc(i.topic + ' 풀림으로 표시') + '"' + (RES_BUSY[i.id] ? ' disabled' : '') + '>풀림으로 표시</button>'
          : G_BTN + '<span class="qrno">적은 팀만 표시할 수 있어요</span>';
        return '<li data-qresi="' + esc(i.id) + '"><span class="qrt">' + esc(i.topic) + '</span>' +
          '<span class="qrst">' + issueChip(i.status) + '<span class="st qrghost" aria-hidden="true">' + esc(ST_LONG) + '</span></span>' +
          '<span class="qra">' + cell + '</span></li>';
      }).join('') + '</ul></div>' +
      '<div class="anote">고객 질의가 이번 견적으로 풀렸으면 표시해 주세요. 표시하지 않으면 다음 견적에서도 확인할 쟁점으로 남아요.</div></section>';
  }
  function apprHtml(g) {
    var a = apprRow(g.doc.id);
    if (!a || !(a.steps || []).length) return '';
    var st = C.apprStatusText ? C.apprStatusText(a) : null;
    return '<section class="sect" id="qApprSec"><div class="hd"><h2>결재</h2>' + (st && st.t ? '<span class="cnt">' + esc(st.t) + '</span>' : '') + '<div class="sp"></div></div>' +
      '<div class="panel" style="padding:14px 16px">' + C.apprTrack(a) + (C.opinions ? C.opinions(a, { write: false }) : '') + '</div></section>';
  }

  /* ── 이번에 견준 지난 견적(추가 묶음 Task 9) — 검토 칸 안 지적 카드 위 접힌 목록 · 줄마다 [빼기] · [견줄 견적 더하기] 창 ──
     목록 = 지금 검토가 견준 견적(review.compared — 고른 차례) + 그 뒤 직접 고르거나 뺀 것(get 의 refs). 못 보는 견적은 번호 없이 「다른 부서 견적」(가렸다는 말은 안 붙인다).
     검토가 본 것과 달라지면(pastDirty) 칸 아래 고정 줄 「검토를 다시 받으면 반영돼요」. 보내는 중에는 그 줄 단추만 잠금 표시(aria-disabled — 초점 · 자리 · 글 그대로).
     되돌린 검토 밖 줄은 지우지 않고 그 자리에 둔다(PAST_GONE · 줄 차례 PAST_ORD — 다음 검토 · 페이지를 새로 읽을 때 버림). 올리는 중에도 빼기 · 더하기가 된다(ref_set 은 판과 상관없다).
     빼기 · 더하기는 만든 사람 · 열린 견적만(서버 ref_set 이 다시 본다). 검토 전이면 직접 고른 것이 있을 때만 칸을 둔다. */
  function pastRows(g) {
    var qid = g.doc.id, r = g.review, cmp = r && Array.isArray(r.compared) ? r.compared : [], refs = Array.isArray(g.refs) ? g.refs : [];
    var ref = {}, seen = {}, out = [], tail = [], G = canEdit(g) ? PAST_GONE[qid] || {} : {};
    refs.forEach(function (x) { ref[Number(x.id)] = x; });
    cmp.forEach(function (c) {
      var id = Number(c.id), x = ref[id], sk = !!x && x.mode === 'skip';
      seen[id] = true;
      // 뺀 것을 되돌리면 검토 때 그대로 — 직접 고른 줄(pin)은 다시 더하고(지우면 다음 검토가 안 고를 수 있다) 나머지는 뺀 표시를 지운다
      out.push({ id: id, why: c.why, visible: !!c.visible, no: c.no, st: sk ? 'skip_next' : '', act: sk ? (c.why === 'pin' ? 'add' : 'clear') : 'skip' });
    });
    refs.forEach(function (x) {
      var id = Number(x.id);
      if (seen[id]) return;
      seen[id] = true;
      tail.push({ id: id, why: x.mode === 'add' ? 'pin' : '', visible: !!x.visible, no: x.no, st: x.mode === 'add' ? 'add_next' : 'skipped', act: 'clear' });
    });
    // [되돌리기]로 refs 에서 빠진 검토 밖 줄 — 그 자리에 상태 글 없이 · 되돌린 것을 다시 되돌리는 단추(뺐던 줄은 [빼기] · 더했던 줄은 [더하기])
    Object.keys(G).forEach(function (k) {
      var id = Number(k), m = G[k];
      if (seen[id]) return;
      tail.push({ id: id, why: '', visible: !!m.visible, no: m.no, st: '', gone: m.was, act: m.was === 'add' ? 'add' : 'skip' });
    });
    // 처음 보인 차례 · 처음 보일 때의 뺀 표시(검토 밖 줄이 뺐어요로 보였으면 검토 때도 빠져 있었다 — 그 표시를 지운 채면 검토와 다르다)
    var ord = PAST_ORD[qid] || (PAST_ORD[qid] = []), base = PAST_BASE[qid] || (PAST_BASE[qid] = {});
    tail.forEach(function (p) {
      if (ord.indexOf(p.id) < 0) ord.push(p.id);
      if (!(p.id in base)) base[p.id] = p.st === 'skipped' ? 'skip' : '';
      if (p.gone) p.reopen = base[p.id] === 'skip';
    });
    tail.sort(function (a, b) { return ord.indexOf(a.id) - ord.indexOf(b.id); });
    return out.concat(tail);
  }
  /** 검토가 본 것과 달라졌나 — 다음 검토에서 빼거나 넣을 줄이 있거나, 검토 때 빠져 있던 견적의 뺀 표시를 지웠으면(다음 검토가 다시 고를 수 있다).
   *  빼고 되돌려 검토 때와 같아지면 아니다(더했다 되돌린 검토 밖 줄도) */
  function pastDirty(g) { return pastRows(g).some(function (p) { return p.st === 'skip_next' || p.st === 'add_next' || !!p.reopen; }); }
  function pastNote(g) {
    if (PAST_MSG.id === g.doc.id && PAST_MSG.t) return { t: PAST_MSG.t, cls: PAST_MSG.cls };
    if (pastDirty(g)) return { t: '검토를 다시 받으면 반영돼요', cls: 'warn' };
    return { t: canEdit(g) ? '빼거나 더한 견적은 다음 검토부터 반영돼요' : 'AI 검토가 함께 본 지난 견적이에요', cls: '' };
  }
  function pastNoteHtml(g) {
    var n = pastNote(g);
    return '<p class="qinote qpnote' + (n.cls ? ' ' + n.cls : '') + '" id="qPastNote" role="status" aria-live="polite" title="' + esc(n.t) + '">' + esc(n.t) + '</p>';
  }
  /** 칸 아래 고정 줄 글자만 바꾼다(자리 그대로) */
  function pastNotePaint() {
    var g = curG(), el = $('qPastNote'); if (!g || !el) return;
    var n = pastNote(g);
    el.textContent = n.t; el.title = n.t; el.className = 'qinote qpnote' + (n.cls ? ' ' + n.cls : '');
  }
  function pastLabel(p) { return p.visible ? str(p.no || '번호를 못 읽은 견적') : '다른 부서 견적'; }
  function pastRowHtml(g, p, ed) {
    // 그 줄을 보내는 중이면 잠금 표시만(aria-disabled — 끄면 초점이 떨어진다) · 검토 중이면 끈다(올리는 중에는 그대로 — ref_set 은 판과 상관없다)
    var id = g.doc.id, mine = !!PAST_BUSY[id + ':' + p.id], busy = RV_BUSY === id;
    // 번호 — 못 보는 견적은 번호 · 연결 없이 「다른 부서 견적」. 볼 수 있어도 목록(RLS)에 없는 견적(게시판으로만 보는 것)은 번호 글만
    var num = !p.visible ? '<span class="qpnn dim">다른 부서 견적</span>'
      : p.no && docRow(p.id) ? '<a class="qpnn" href="#/q_doc/' + p.id + '">' + esc(p.no) + '</a>'
      : '<span class="qpnn">' + esc(p.no || '—') + '</span>';
    // 칸 자리 고정 — 딱지 칸에는 가장 긴 딱지를, 상태 칸에는 두 상태 글을, 단추 칸에는 두 단추 글을 보이지 않게 겹쳐 둔다(.qpg — 바뀌어도 칸 폭 · 줄 높이 그대로)
    var chip = (p.why && WHY[p.why] ? '<span class="kind">' + esc(WHY[p.why]) + '</span>' : '') + '<span class="kind qpg" aria-hidden="true">' + WHY.similar + '</span>';
    var st = '<span class="qpst' + (p.st === 'skipped' ? ' done' : '') + '">' + esc(PAST_ST[p.st] || '') + '</span>' +
      '<span class="qpg" aria-hidden="true">' + PAST_ST.skip_next + '</span><span class="qpg" aria-hidden="true">' + PAST_ST.add_next + '</span>';
    // 상태 글이 있는 줄은 [되돌리기] · 없는 줄은 [빼기](검토가 견준 줄 · 뺐다 되돌린 줄) · 더했다 되돌린 줄은 [더하기]
    var lab = p.st ? '되돌리기' : p.act === 'add' ? '더하기' : '빼기';
    var btn = ed ? '<span class="qpa"><button type="button" class="btn sm" id="qpx-' + p.id + '" data-qpx="' + p.id + '" data-qpm="' + p.act + '"' +
        ' aria-label="' + esc(pastLabel(p) + ' ' + lab) + '"' + (busy ? ' disabled' : mine ? ' aria-disabled="true"' : '') + '>' + lab + '</button>' +
        '<span class="btn sm qpg" aria-hidden="true">빼기</span><span class="btn sm qpg" aria-hidden="true">더하기</span><span class="btn sm qpg" aria-hidden="true">되돌리기</span></span>' : '';
    return '<li data-qpast="' + p.id + '"><span class="qpn">' + num + '</span><span class="qpw">' + chip + '</span><span class="qps">' + st + '</span>' + btn + '</li>';
  }
  function pastHtml(g) {
    var r = g.review, has = !!r && Array.isArray(r.compared), rows = pastRows(g), id = g.doc.id;
    if (!has && !rows.length) return '';       // 검토 전(또는 옛 검토 줄)이고 직접 고른 것도 없으면 칸을 두지 않는다
    var ed = canEdit(g), open = !!PAST_OPEN[id], busy = RV_BUSY === id;
    // 수 = 검토가 견준 수(검토 전이면 다음 검토에 넣을 줄 수 — 더했다 되돌린 줄은 세지 않는다)
    var cnt = (has ? r.compared.length : rows.filter(function (p) { return p.st === 'add_next'; }).length) + '건';
    var body = rows.length ? rows.map(function (p) { return pastRowHtml(g, p, ed); }).join('') : '<li class="qpempty">견준 지난 견적이 없어요</li>';
    return '<div class="qpastw" id="qPastSec"><div class="qphd"><h3><button type="button" class="qpfold" id="qPastBtn" aria-expanded="' + open + '" aria-controls="qPastBody">' +
        (has ? '이번에 견준 지난 견적' : '다음 검토에서 견줄 견적') + '<span class="cnt">' + cnt + '</span>' + ic('down', 14) + '</button></h3>' +
        (ed ? '<button type="button" class="btn sm" id="qPastAdd" data-pback="qPastBtn"' + (busy ? ' disabled' : '') + ' title="결재가 끝난 견적 중에서 골라 다음 검토에 넣어요">' + ic('search', 13) + '견줄 견적 더하기</button>' : '') + '</div>' +
      '<div class="panel" id="qPastBody"' + (open ? '' : ' hidden') + '><ul class="qpast' + (ed ? '' : ' ro') + '" id="qPast">' + body + '</ul></div>' +
      pastNoteHtml(g) + '</div>';
  }
  function togglePast() {
    var g = curG(), b = $('qPastBtn'), box = $('qPastBody'); if (!g || !b || !box) return;
    var on = !PAST_OPEN[g.doc.id];
    PAST_OPEN[g.doc.id] = on;
    box.hidden = !on;
    b.setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  /** ref_set 답 넣기 — refs 를 주면 그것, null 이면(쓴 뒤 읽기만 실패) get 으로 다시 받는다.
   *  [되돌리기]로 검토 밖 줄을 refs 에서 뺐으면 그 줄을 PAST_GONE 에 적어 자리에 둔다(다시 빼거나 더하면 지운다) */
  function refsTake(id, j, rid, mode) {
    // 받는 중인 get(이 저장 전 답일 수 있다)은 한 번 더 받는다 — 낡은 refs 로 되돌아가지 않게(loadDoc 이 받는 중인 것을 돌려줘도 그것이 다시 받은 뒤에 끝난다)
    ISGEN[id] = (ISGEN[id] || 0) + 1;
    var gg = DOCD[id] && DOCD[id].d;
    if (gg && rid) {
      var G = PAST_GONE[id] || (PAST_GONE[id] = {});
      var p = mode === 'clear' ? pastRows(gg).filter(function (x) { return x.id === rid; })[0] : null;
      if (p && (p.st === 'skipped' || p.st === 'add_next')) G[rid] = { visible: p.visible, no: p.no, was: p.st === 'add_next' ? 'add' : 'skip' };
      else delete G[rid];
    }
    if (PAST_MSG.id === id) PAST_MSG = { id: 0, t: '', cls: '' };
    if (gg && Array.isArray(j && j.refs)) { gg.refs = j.refs; return Promise.resolve(); }
    return loadDoc(id);
  }
  /** 보내는 ref_set 을 차례에 얹는다(검토 받기가 기다린다 · 다시 읽기를 맡아 둔다) */
  function pastQ(p) {
    PAST_N++;
    var end = function () { PAST_N--; };
    p.then(end, end);
    PAST_Q = PAST_Q.then(function () { return p; }).then(null, function () {});
  }
  /** 줄 [빼기](skip) · [되돌리기](clear — 직접 고른 줄은 add) · [더하기](더했다 되돌린 줄 — add) — 보내는 동안 그 단추만 잠금 표시(aria-disabled — 초점 그대로 · 자리 · 글 그대로).
   *  마치면 보던 자리 그대로 다시 그린다(같은 id 단추에 초점 — 되돌린 검토 밖 줄도 자리에 남는다). 실패하면 칸 아래 고정 줄에 서버 글(자리에 다 안 들어가면 알림도 한 번).
   *  파일을 올리는 중에도 된다(ref_set 은 판과 상관없다) */
  function refSet(rid, mode, btn) {
    var g = curG(); if (!g || !canEdit(g) || RV_BUSY) return;
    var id = g.doc.id, k = id + ':' + rid;
    if (PAST_BUSY[k]) return;
    PAST_BUSY[k] = true;
    if (btn) btn.setAttribute('aria-disabled', 'true');
    pastQ(act({ op: 'ref_set', quote_id: id, ref_id: rid, mode: mode }).then(function (j) {
      delete PAST_BUSY[k];
      return refsTake(id, j, rid, mode).then(function () { if (onDoc(id)) stay(); });
    }, function (e) {
      delete PAST_BUSY[k];
      var msg = errSay(e, '견줄 견적을 저장하지 못했어요.');
      PAST_MSG = { id: id, t: msg, cls: 'bad', toast: PAST_MSG.id === id ? PAST_MSG.toast : '' };   // 알림은 같은 글이면 한 번만(앞 실패의 알림 글을 잇는다)
      if (!onDoc(id)) return;
      // 결재 중이 됐거나(409) · 주인이 아니거나(403) · 그 견적이 없어졌으면(404) 지금 상태를 다시 받는다 — 글은 고정 줄에 남는다
      if (e && (e.status === 409 || e.status === 403 || e.status === 404)) { loadDoc(id).then(function () { if (onDoc(id)) stay(); }); return; }
      var b = $('qpx-' + rid); if (b) b.removeAttribute('aria-disabled');
      pastNotePaint();
      var el = $('qPastNote');
      if (el && el.scrollWidth > el.clientWidth + 1 && PAST_MSG.toast !== msg) { PAST_MSG.toast = msg; C.toast(msg, true); }
    }));
  }
  /* ── [견줄 견적 더하기] 창 — 견적 게시판(board_list — 결재가 끝나고 볼 수 있는 견적만)에서 하나 골라 ref_set add ──
     목록 자리는 높이 고정(찾는 동안 · 답이 와도 창이 커지거나 줄지 않는다) · 이미 견준 · 더한 견적은 고를 수 없게 · 안내는 고정 한 줄(.qnst) */
  function rsTaken(g) {
    var t = {}, skip = {}, cmp = g.review && Array.isArray(g.review.compared) ? g.review.compared : [];
    (g.refs || []).forEach(function (x) { if (x.mode === 'skip') skip[Number(x.id)] = true; });
    cmp.forEach(function (c) { if (!skip[Number(c.id)]) t[Number(c.id)] = '이미 견줘요'; });
    (g.refs || []).forEach(function (x) { if (x.mode === 'add') t[Number(x.id)] = '더했어요'; });
    t[Number(g.doc.id)] = '이 견적';
    return t;
  }
  function rsRowsHtml(g) {
    if (!RS || !RS.rows) return '';
    var tk = rsTaken(g);
    return RS.rows.map(function (x) {
      var id = Number(x.id), why = tk[id] || '', on = RS.sel === id;
      var sub = [x.title, x.customer, x.source === 'import' ? '가져온 견적' : x.closed_at ? mdOf(ymdOf(x.closed_at)) + ' 결재 끝' : ''].filter(Boolean).join(' · ');
      return '<label class="qrsr' + (why ? ' off' : '') + '"><input type="radio" name="qrsPick" value="' + id + '"' + (on ? ' checked' : '') + (why ? ' disabled' : '') + '>' +
        '<span class="qrsb"><span class="qrs1"><b>' + esc(x.no || '—') + '</b>' + (why ? '<span class="st dim">' + esc(why) + '</span>' : '') + '</span>' +
        '<span class="qrs2" title="' + esc(sub) + '">' + esc(sub) + '</span></span></label>';
    }).join('');
  }
  function rsPaint() { var g = curG(), l = $('qrsList'), go = $('qrsGo'); if (!g || !l) return; l.innerHTML = rsRowsHtml(g); if (go) go.disabled = !RS.sel || RS.busy || RS.gone; }
  /** 더하기 창이 열려 있나 — 닫는 갈고리가 없어 쓸 때마다 본다. 닫혔으면 기다리던 찾기를 버리고 RS 를 놓는다(보내는 중인 더하기는 제 몫을 따로 쥔다) */
  function rsLive() {
    if (RS && $('qrsGo')) return true;
    if (RS) { clearTimeout(RS.t); RS = null; }
    return false;
  }
  function openRefAdd() {
    var g = curG(); if (!g || !canEdit(g) || RV_BUSY || !$('panel')) return;   // 올리는 중에도 연다(ref_set 은 판과 상관없다)
    if (RS) clearTimeout(RS.t);
    RS = { id: g.doc.id, q: '', rows: null, total: 0, sel: 0, busy: false, gone: false, seq: 0, t: 0 };
    var body = '<div class="form qrsform">' +
      '<div class="frow"><label class="flab" for="qrsQ">찾기</label><div class="fbody">' +
        '<input class="inp" type="search" id="qrsQ" maxlength="100" autocomplete="off" placeholder="번호 · 건명 · 고객 이름"></div></div>' +
      '<div class="qrsl" id="qrsList" role="radiogroup" aria-label="결재가 끝난 견적"></div>' +
      '<div class="qnst" id="qrsSt" role="status" aria-live="polite"></div></div>';
    C.openPanel('견줄 견적 더하기', [g.doc.no, '결재가 끝난 견적 중 하나를 골라 다음 검토에 넣어요'].filter(Boolean).join(' · '), body,
      '<button type="button" class="btn pri" id="qrsGo" disabled>더하기</button><button type="button" class="btn" data-close>취소</button>');
    rsFind();
  }
  /** keep = 창 안 글(서버가 준 까닭)을 그대로 두고 목록만 새로(잠긴 창이 풀린 뒤) */
  function rsFind(keep) {
    if (!rsLive() || RS.gone) return;          // 잠긴 창(409 · 403 뒤)은 더 찾지 않는다 — 서버 글이 그 자리에 남는다
    var seq = ++RS.seq, q = RS.q;
    // 「찾는 중…」은 0.6초 넘게 걸릴 때만(빠른 찾기는 적는 동안 안내 줄이 깜빡이지 않게 — 2026-12-10 검토 I2 · 10/28 움직임 규칙)
    var slow = keep ? 0 : setTimeout(function () { if (rsLive() && seq === RS.seq) slotSay('qrsSt', '찾는 중…', false); }, 600);
    act({ op: 'board_list', q: q, page: 1 }).then(function (j) {
      clearTimeout(slow);
      if (!rsLive() || seq !== RS.seq) return;
      RS.rows = Array.isArray(j.rows) ? j.rows : []; RS.total = Number(j.total) || RS.rows.length;
      if (RS.sel && !RS.rows.some(function (x) { return Number(x.id) === RS.sel; })) RS.sel = 0;
      rsPaint();
      if (keep) return;
      slotSay('qrsSt', !RS.rows.length ? (q ? '찾는 견적이 없어요.' : '더할 수 있는 결재 끝난 견적이 없어요.')
        : '결재가 끝난 견적 ' + RS.total + '건' + (RS.total > RS.rows.length ? ' · 앞 ' + RS.rows.length + '건만 보여요. 찾을 글을 더 적어 주세요.' : ''), false);
    }, function (e) {
      clearTimeout(slow);
      if (!rsLive() || seq !== RS.seq) return;
      slotSay('qrsSt', errSay(e, '견적 게시판을 불러오지 못했어요.'), true);
    });
  }
  /** [더하기] — 보내는 더하기는 제 창(rs)을 쥔다. 답이 올 때 그 창이 아직 열려 있으면 창 안 글 · 닫기, 닫혔으면(또는 새 창이면) 알림으로 */
  function rsAdd() {
    var g = curG(); if (!rsLive() || !g || RS.busy || RS.gone || !RS.sel || RS.id !== g.doc.id) return;
    var rs = RS, id = g.doc.id, rid = rs.sel, go = $('qrsGo');
    var mine = function () { return RS === rs && !!$('qrsGo'); };
    rs.busy = true;
    if (go) go.disabled = true;
    var slow = setTimeout(function () { if (rs.busy && mine()) slotSay('qrsSt', '더하는 중…', false); }, 600);   // 0.6초 넘을 때만(10/25 규칙 — 검토 m2)
    pastQ(act({ op: 'ref_set', quote_id: id, ref_id: rid, mode: 'add' }).then(function (j) {
      clearTimeout(slow);
      rs.busy = false;
      if (RS === rs) RS = null;
      PAST_OPEN[id] = true;          // 더한 줄이 보이게 펼친다(누른 결과 — 창을 닫으며 한 번)
      return refsTake(id, j, rid, 'add').then(function () {
        if (!RS && $('qrsGo')) C.closePanel();     // 그 창이 아직 열려 있으면 닫는다(그 사이 새로 연 더하기 창은 두고 목록만 새로)
        else if (rsLive()) rsPaint();
        C.toastOk('견줄 견적을 더했어요.');
        if (onDoc(id)) stay();
      });
    }, function (e) {
      clearTimeout(slow);
      rs.busy = false;
      var msg = errSay(e, '견줄 견적을 저장하지 못했어요.');
      var gone = !!e && (e.status === 409 || e.status === 403);   // 결재 중이 됐거나 주인이 아니다 — 이 창에서 다시 더할 수 없다
      if (mine()) {
        if (gone) rs.gone = true;                   // 이 창은 이제 보기만(고르기를 바꿔도 · 다시 찾아도 [더하기]는 꺼진 채 · 글 그대로)
        var b = $('qrsGo'); if (b) b.disabled = gone || !rs.sel;
        slotSay('qrsSt', msg, true);
      } else {
        if (RS === rs) RS = null;
        C.toast(msg, true);                         // 창을 닫은 뒤 실패 — 글 자리가 없다
      }
      // 결재 중이 됐거나(409) 주인이 아니다(403) — 지금 상태를 다시 받아 그린다(열린 창은 그대로 · 화면은 보던 자리 그대로)
      if (gone) loadDoc(id).then(function () {
        // 견적이 아직 열려 있으면(고른 견적 쪽 409 — 결재 끝이 아니었다) 다른 견적을 다시 고를 수 있게 푼다([더하기]는 새로 고를 때 켜진다)
        var g2 = DOCD[id] && DOCD[id].d;
        if (RS === rs && rs.gone && g2 && canEdit(g2)) { rs.gone = false; rsFind(true); }   // 잠긴 동안 건너뛴 찾기를 다시(그 사이 바뀐 결재 끝 목록 — 서버 글은 그 자리에 둔다)
        if (onDoc(id)) stay();
      });
    }));
  }

  /* ── 결재 전에 볼 것(추가 묶음 Task 9) — q_doc 결재 칸 위 · 결재함 문서 칸 견적 몫(K.extra) ──
     클로드 요약(서버가 가린 그대로 · 세 줄까지) · 지적 수 · 그대로 둔 사유 · 쟁점 선택 · 견준 견적 수 · [자세히].
     수는 상신 때 굳힌 요약(snapshot)에서 — 옛 줄이라 수 칸(issues_n · issues_na · compared_n)이 없으면 그 줄을 숨긴다(0 으로 보이지 않게).
     글(요약 · 사유 · 쟁점)은 get 답에서 — 결재 중(submitted) · 결재 끝(approved)일 때만(get 이 상신한 검토를 고른다). */
  function brOk(a) { return !!a && !imported(a) && (a.status === 'submitted' || a.status === 'approved') && (a.steps || []).length > 0; }
  function brKey(a) { return Number(a.id) + ':' + str(a.submitted_at); }
  /** 그 상신의 get 답 — 한 건 화면에서 받은 것(같은 상신)이 있으면 그것, 아니면 결재함에서 받은 것 */
  function brData(a) {
    var D = DOCD[a.id];
    if (D && D.d && D.d.approval && str(D.d.approval.submitted_at) === str(a.submitted_at)) return D.d;
    var B = BRF[brKey(a)];
    return B && B.d ? B.d : null;
  }
  /** 수 한 줄 조각 — 굳힌 요약에 수 칸이 다 있을 때만(없으면 빈 배열 — 0 으로 보이지 않게) */
  function brCounts(s) {
    s = s || {};
    var num = function (v) { return typeof v === 'number' && isFinite(v); }, f = s.findings, m = s.marks;
    if (!num(s.issues_n) || !num(s.issues_na) || !num(s.compared_n) || !f || !f.rule || !f.ai || !m || !num(m.keep)) return [];
    var lv = function (k) { return (Number(f.rule[k]) || 0) + (Number(f.ai[k]) || 0); };
    return ['확인 ' + lv('확인') + '개', '참고 ' + lv('참고') + '개', '그대로 ' + m.keep + '개', '쟁점 ' + s.issues_n + '개(해당 없음 ' + s.issues_na + '개)', '견준 견적 ' + s.compared_n + '건'];
  }
  /** 그대로 둔 지적 — 지적 차례(확인 먼저)대로 { what, reason } */
  function brKeeps(g) {
    var r = g && g.review; if (!r) return [];
    var mk = {};
    (g.marks || []).forEach(function (m) { if (m.choice === 'keep') mk[m.fid] = m; });
    return QV.ordered(r.findings || []).filter(function (f) { return mk[f.fid]; }).map(function (f) { return { what: str(f.what), reason: str(mk[f.fid].reason) }; });
  }
  /** 쟁점 선택 — 쟁점 번호 차례 { topic, choice, reason }(볼 수 있는 쟁점 것만 — 서버가 거른 그대로) */
  function brIssues(g) {
    if (!g || !Array.isArray(g.issues)) return [];
    var top = {};
    g.issues.forEach(function (i) { top[Number(i.id)] = i.topic; });
    return (g.issue_checks || []).filter(function (c) { return top[Number(c.issue_id)] != null && (c.ver == null || Number(c.ver) === Number(g.doc.cur_ver)); })
      .sort(function (x, y) { return Number(x.issue_id) - Number(y.issue_id); })
      .map(function (c) { return { topic: str(top[Number(c.issue_id)]), choice: c.choice, reason: str(c.reason) }; });
  }
  /** 요약 몸통 — g 가 없으면(결재함에서 못 받음) err 글 + 수 줄만 */
  function brBody(a, g, err) {
    var s = (a && a.snapshot) || {}, r = g && g.review, cnt = brCounts(s), sum = r ? str(r.summary).trim() : '';
    var h = g ? (sum ? '<p class="qbrsum" title="' + esc(sum) + '">' + esc(sum) + '</p>' : '<p class="qbrsum none">AI 요약이 없어요</p>')
      : '<p class="qbrsum bad">' + esc(err || '요약을 불러오지 못했어요.') + '</p>';
    // 조각마다 한 덩이(좁은 폭에서 「견준 / 견적 4건」처럼 갈라지지 않게 — 줄은 조각 사이에서만 바뀌고 줄 끝 · 처음에 「·」가 남지 않는다 — 본체 dnJoin, 2026-12-10 검토 I1)
    if (cnt.length) h += '<p class="qbrcnt">' + (C.dnJoin ? C.dnJoin(cnt.map(esc)) : esc(cnt.join(' · '))) + '</p>';
    var keeps = brKeeps(g), iss = brIssues(g);
    if (keeps.length) {
      h += '<div class="qbrh">그대로 둔 지적</div><ul class="qbrl">' + keeps.map(function (k) {
        return '<li><span class="qbrt">' + esc(k.what) + '</span>' + (k.reason ? '<span class="qbrr">' + esc(k.reason) + '</span>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    if (iss.length) {
      h += '<div class="qbrh">쟁점 선택</div><ul class="qbrl">' + iss.map(function (x) {
        var na = x.choice === 'na';
        return '<li><span class="qbrt">' + esc(x.topic) + '<span class="st ' + (na ? 'dim' : 'ok') + '">' + (na ? '해당 없음' : '반영함') + '</span></span>' +
          (x.reason ? '<span class="qbrr">' + esc(x.reason) + '</span>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    return h;
  }
  function briefHtml(g) {
    var a = apprRow(g.doc.id);
    if (!brOk(a)) return '';
    return '<section class="sect" id="qBrSec"><div class="hd"><h2>결재 전에 볼 것</h2><div class="sp"></div>' +
        (g.review ? '<button type="button" class="btn sm" id="qBrMore" title="검토 결과에서 지적을 모두 봐요">자세히</button>' : '') + '</div>' +
      '<div class="panel qbr">' + brBody(a, g) + '</div></section>';
  }
  /** 결재함 요약 받기 — get 하나씩(셋까지 한꺼번에). 방금 못 받았으면 30초 뒤에 다시 */
  function brRun() {
    while (BR_RUN < 3 && BR_WAIT.length) {
      var job = BR_WAIT.shift();
      BR_RUN++;
      job().then(brDone, brDone);
    }
  }
  function brDone() { BR_RUN--; brRun(); }
  function brFetch(a) {
    var k = brKey(a), B = BRF[k];
    if (B && B.p) return B.p;
    if (B && B.err && Date.now() - B.at < 30000) return null;
    B = BRF[k] = { d: null, err: '', at: 0, p: null, rv: {} };   // rv = 이 받기가 끝나면 다시 그릴 화면(VIEW) — 한 화면에 한 번만 건다
    B.p = new Promise(function (done) {
      BR_WAIT.push(function () {
        return act({ op: 'get', quote_id: Number(a.id) }).then(function (j) { B.d = j; }, function (e) { B.err = errSay(e, '요약을 불러오지 못했어요.'); B.at = Date.now(); })
          .then(function () { B.p = null; done(); });
      });
      brRun();
    });
    return B.p;
  }
  /** 본체 결재함 · 결재 창이 부른다(K.wantSummaries) — 여럿이면 결재 중인 건만(결재함 목록 — 끝난 건은 문서 칸을 열 때 하나씩), 하나면 상신한 건 무엇이든.
   *  받을 것이 없으면 done 을 부르지 않는다(다른 결재 모듈과 같다). 받으면(못 받아도) done · 부를 때 화면이 그대로면 보던 자리 그대로 다시 그린다(견적 화면은 제 자료로 그린다 — 빼고).
   *  다시 그리기는 받기 하나 · 화면 하나에 한 번만 건다 — 받는 동안 결재함이 그릴 때마다 또 부르면 다시 그리기가 겹겹이 쌓였다(drv-card FZASK 와 같은 뜻 · Task 9 고침 1) */
  function wantBriefs(ids, done) {
    ids = ids || [];
    var one = ids.length === 1, view = C.state().VIEW, ps = [], fresh = false;
    ids.map(apprRow).filter(function (a) { return brOk(a) && (one || a.status === 'submitted') && !brData(a); }).forEach(function (a) {
      var p = brFetch(a), B = BRF[brKey(a)];
      if (!p) return;
      ps.push(p);
      if (B && B.rv && !B.rv[view]) { B.rv[view] = true; fresh = true; }
    });
    if (!ps.length || (!fresh && !done)) return;
    Promise.all(ps).then(function () {
      if (done) done();
      if (fresh && C.state().VIEW === view && view !== 'q_doc') (C.repaintKeep || C.render)();
    });
  }
  /** 이 견적이 결재 중이고 지금 차례 칸이 나인가 — 알림(#/q_doc/<번호>)으로 온 결재자에게 결재함으로 가는 단추를 보인다 */
  function myTurn(g) {
    var a = g ? apprRow(g.doc.id) : null;
    if (!a || a.status !== 'submitted') return false;
    var cur = (a.steps || []).filter(function (s) { return Number(s.seq) === Number(a.cur_seq); })[0];
    return !!cur && cur.approver === me();
  }
  function barHtml(g) {
    var s = barState(g);
    // 내 결재 차례면 단추 줄 = [결재함에서 결재하기][취소] — 검토 받기 · 상신은 결재 중에는 어차피 못 쓴다(같은 자리 · 같은 높이)
    var btns = myTurn(g)
      ? '<button type="button" class="btn pri" id="qGoInbox" title="결재함에서 이 견적을 열어 승인하거나 반려해요">' + ic('check', 14) + '결재함에서 결재하기</button>'
      : '<button type="button" class="btn" id="qRvBtn"' + (s.rv ? '' : ' disabled') + '>' + ic('search', 14) + '검토 받기</button>' +
        '<button type="button" class="btn pri" id="qSubmit"' + (s.sub ? '' : ' disabled') + '>상신</button>';
    return '<div class="qbar" id="qBar"><span class="qwhy" id="qWhy" role="status" aria-live="polite" title="' + esc(s.why) + '">' + esc(s.why) + '</span>' +
      '<div class="qbtns">' + btns + '<button type="button" class="btn" id="qBack">취소</button></div></div>';
  }
  function viewDoc() {
    if (!CUR) {
      return C.head('견적', '') + '<div class="panel"><div class="blank"><div class="ico">' + ic('receipt', 21) + '</div><div class="t">고른 견적이 없어요</div>' +
        '<div class="d">견적 목록에서 견적을 골라 주세요.</div><div class="bact" style="margin-top:12px"><button class="btn" data-v="q_list">견적 목록으로</button></div></div></div>';
    }
    var D = DOCD[CUR];
    if (!D || (!D.d && !D.err)) { wantDoc(CUR); return C.head('견적', '&nbsp;') + C.skeleton(); }
    if (!D.d) {
      return C.head('견적', '') + '<div class="panel"><div class="blank"><div class="ico">' + ic('alert', 21) + '</div><div class="t">' + esc(D.err) + '</div>' +
        '<div class="bact" style="margin-top:12px"><button class="btn" data-qretry>다시 불러오기</button><button class="btn" data-v="q_list">견적 목록으로</button></div></div></div>';
    }
    var g = D.d;
    // 확인할 쟁점 = 판 칸 바로 위(결재 끝이면 결재 끝 줄 · 풀린 쟁점 아래)
    // 이번에 견준 지난 견적 = 검토 칸 안 지적 카드 바로 위(reviewHtml) · 결재 전에 볼 것 = 결재 칸 바로 위(추가 묶음 Task 9)
    var main = headHtml(g) + tabsHtml() + (DTAB === 'hist' ? histHtml(g) : doneHtml(g) + resolvedHtml(g) + issuesHtml(g) + versHtml(g) + reviewHtml(g) + logsHtml(g) + briefHtml(g) + apprHtml(g));
    // 미리보기 = 본체 오른쪽 칸(C.pane) — 한 덩이로 감싼다(칸 묶음 격자의 줄 사이가 견적 칸들 사이에 끼지 않게).
    //   아래 고정 단추 줄도 그 덩이 안 — 1280 이상에서 옆 칸을 열어도 단추 줄이 칸 아래쪽(받기 · 닫기)을 덮지 않는다.
    main += barHtml(g);
    var body = C.pane && C.pane.wrap ? C.pane.wrap('q_doc', '<div class="qdmain">' + main + '</div>', paneOf, { t: '', d: '' }) : main;
    return C.head(g.doc.title || '견적', '<a href="#/q_list" class="dim">견적 목록</a>') + body;
  }
  /* ── 탭 [견적][이력](Task 12-2) ── */
  function tabsHtml() {
    var t = function (k, n) { return '<button type="button" role="tab" data-qdtab="' + k + '" aria-selected="' + (DTAB === k) + '" class="' + (DTAB === k ? 'on' : '') + '">' + n + '</button>'; };
    return '<div class="qdtabs"><div class="seg" role="tablist" aria-label="견적 화면">' + t('doc', '견적') + t('hist', '이력') + '</div></div>';
  }
  function loadTl(id) {
    var T = TL[id] || (TL[id] = { ev: null, err: '', p: null });
    if (T.p) return T.p;
    T.p = act({ op: 'timeline', quote_id: id }).then(function (j) { T.p = null; T.err = ''; T.ev = j.events || []; }, function (e) { T.p = null; T.err = errSay(e, '이력을 불러오지 못했어요.'); });
    return T.p;
  }
  function wantTl(id) { return loadTl(id).then(function () { if (onDoc(id) && DTAB === 'hist') stay(); }); }
  function histHtml(g) {
    var id = g.doc.id, T = TL[id], rows = T && T.ev ? QV.timelineRows(T.ev, C.nameOf) : null;
    var body = rows ? (rows.length ? rows.map(function (r) {
      return '<li data-ty="' + esc(r.type) + '"><span class="d">' + esc(r.day) + '</span><span class="t">' + esc(r.time) + '</span>' +
        '<span class="w" title="' + esc(r.who) + '">' + esc(r.who) + '</span><span class="x">' + esc(r.text) + '</span></li>';
    }).join('') : '<li class="dim qtlnone">아직 기록된 일이 없어요.</li>')
      : T && T.err ? '<li class="qtlnone"><span>' + esc(T.err) + '</span> <button type="button" class="btn sm" data-qtlretry>다시 불러오기</button></li>'
      : '<li class="dim qtlnone">이력을 불러오는 중이에요…</li>';
    return '<section class="sect" id="qTlSec"><div class="hd"><h2>이력</h2>' + (rows ? '<span class="cnt">' + rows.length + '건</span>' : '') + '<div class="sp"></div></div>' +
      '<div class="panel"><ol class="qtl" id="qTl">' + body + '</ol></div>' +
      '<div class="anote">만들기 · 판 올림 · 검토 · 지적 처리 · 상신 · 승인 · 반려 · 회수 · 파일 받기 · 수주 결과 · 질의 기록을 시간 차례로 모았어요. 검토 줄에는 지적 수와 검토한 엔진만 적어요.</div></section>';
  }
  function setDTab(k) {
    DTAB = k === 'hist' ? 'hist' : 'doc';
    if (DTAB === 'hist' && CUR) loadTl(CUR).then(function () { if (onDoc(CUR) && DTAB === 'hist') stay(); });   // 열 때마다 새로(받은 기록 등이 막 생겼을 수 있다)
    repaint();
  }
  /* ── 미리보기(Task 12-2) — 판 parsed 의 표지만(파일을 다시 읽지 않음). 열쇠 '견적:판' ── */
  function loadPv(k) {
    var P = PV[k] || (PV[k] = { d: null, err: '', p: null });
    if (P.p || P.d) return P.p || Promise.resolve();
    var m = /^(\d+):(\d+)$/.exec(k);
    P.p = act({ op: 'preview', quote_id: Number(m[1]), ver: Number(m[2]) }).then(function (j) { P.p = null; P.err = ''; P.d = j; }, function (e) {
      P.p = null; P.err = e && e.status === 404 ? '그 판을 찾을 수 없어요.' : errSay(e, '표지를 불러오지 못했어요.');
    });
    // 받은 뒤 그 칸이 아직 열려 있으면 칸만 다시 — 견적 화면은 열쇠 '견적:판', 견적 게시판(추가 묶음 Task 10)은 열쇠 '견적'. 칸 안에 있던 초점은 칸 제목으로
    return P.p.then(function () {
      if (!C.pane || !C.pane.sel) return;
      var v = C.state().VIEW, mine = v === 'q_doc' ? C.pane.sel('q_doc') === k : v === 'q_board' ? C.pane.sel('q_board') === m[1] : false;
      if (!mine) return;
      var pn = $('pnPane'), ae = document.activeElement, had = !!pn && !!ae && pn.contains(ae), fid = had ? ae.id : '';
      C.pane.paint();
      // 같은 단추(id)가 다시 그려졌으면 그 단추로 · 아니면 칸 제목으로
      if (had) { var t = (fid && $(fid)) || $('pnT'); if (t) { try { t.focus({ preventScroll: true }); } catch (e) { } } }
    });
  }
  function kvHtml(k, v) { return '<div><dt>' + esc(k) + '</dt><dd>' + (v != null && v !== '' ? esc(v) : '<span class="dim">—</span>') + '</dd></div>'; }
  function coverHtml(d) {
    var c = d && d.cover, hint = '<p class="fhint qpvhint">원본 모양 그대로는 아니에요. 원본은 받기로 확인해 주세요.' + (d && d.truncated ? ' 이 판은 일부만 읽었어요.' : '') + '</p>';
    if (!c) return '<p class="qpvnone">이 판에서 표지를 찾지 못했어요.</p>' + hint;
    var items = Array.isArray(c.items) ? c.items : [], notes = Array.isArray(c.notes) ? c.notes : [];
    var w = function (v) { return v != null && v !== '' && isFinite(Number(v)) ? QV.won(v) : ''; };
    return '<dl class="qpvh">' + kvHtml('견적번호', c.no) + kvHtml('일자', c.date) + kvHtml('수신', c.to) + kvHtml('건명', c.title) + '</dl>' +
      (items.length ? '<table class="qpvt"><thead><tr><th>품목</th><th class="n">수량</th><th class="n">단가</th><th class="n">금액</th></tr></thead><tbody>' + items.map(function (it) {
        return '<tr><td class="qpvi">' + esc(it.name || '') + (it.spec ? '<span class="dim">' + esc(it.spec) + '</span>' : '') + '</td>' +
          '<td class="n">' + (it.qty != null ? esc(numText(it.qty)) + (it.unit ? esc(it.unit) : '') : '<span class="dim">—</span>') + '</td>' +
          '<td class="n">' + (it.price != null ? esc(numText(it.price)) : '<span class="dim">—</span>') + '</td>' +
          '<td class="n">' + (it.amount != null ? esc(numText(it.amount)) : '<span class="dim">—</span>') + '</td></tr>';
      }).join('') + '</tbody></table>' : '<p class="qpvnone">품목 표를 찾지 못했어요.</p>') +
      '<dl class="qpvs">' + kvHtml('합계', w(c.total)) + kvHtml('견적가', w(c.final)) + '</dl>' +
      (notes.length ? '<div class="qpvn"><div class="k">기타사항</div><ul>' + notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>' : '') + hint;
  }
  /** 오른쪽 칸 내용 — 지금 견적의 판만(다른 견적의 열쇠면 null = 칸을 닫는다) */
  function paneOf(k) {
    var m = /^(\d+):(\d+)$/.exec(str(k));
    if (!m || Number(m[1]) !== CUR) return null;
    var g = curG(), ver = Number(m[2]), P = PV[k];
    if (!P || (!P.d && !P.err)) loadPv(k);
    var st = P && P.d ? 'ok' : P && P.err ? 'err' : 'wait';
    var body = st === 'ok' ? coverHtml(P.d) : st === 'err' ? '<p class="qpvnone">' + esc(P.err) + '</p>' : '<p class="dim qpvnone">표지를 불러오는 중이에요…</p>';
    return { title: '판 ' + ver + ' 미리보기', sub: g ? str(g.doc.no) : '', body: body, sig: k + ':' + st,
      foot: '<button type="button" class="btn sm" data-qdl="' + ver + '">' + ic('dl', 13) + '받기</button><button type="button" class="btn sm" data-pnclose>닫기</button>' };
  }

  /* ── 올리기 ── */
  function upSay(id, t, cls) {
    UPMSG = { id: id, t: t, cls: cls || '' };
    var el = $('qUpSt');
    if (el && CUR === id) { el.textContent = t; el.title = t; el.className = 'qupst' + (cls ? ' ' + cls : ''); }
  }
  function upload(file) {
    var g = curG();
    if (!g || !file || UP_BUSY || !canEdit(g)) return;
    var id = g.doc.id;
    if (!/\.xlsx$/i.test(file.name || '')) { upSay(id, '엑셀(.xlsx) 파일만 올릴 수 있어요.', 'bad'); return; }
    if (!(file.size > 0)) { upSay(id, '빈 파일이에요. 다른 파일을 골라 주세요.', 'bad'); return; }
    if (file.size > MAX_BYTES) { upSay(id, '파일은 20MB까지 올릴 수 있어요.', 'bad'); return; }
    UP_BUSY = id;       // 이때부터 쟁점을 고를 수 없다(canIssue)
    upSay(id, '올리는 중이에요… ' + file.name, '');
    var b = $('qUp'); if (b) b.disabled = true;
    paintBar();
    upLock(true);       // 쟁점 단추 · 사유 칸 잠금 표시(끄지 않음 — 초점 그대로 · 고침 3)
    // 고침 2 — 기다리던 쟁점 사유를 먼저 보내고, 보내는 중이거나 차례를 기다리는 쟁점 선택이 다 끝난 뒤에 올린다.
    //   그 선택은 지금 판 것이라 지금 판에 저장된다(새 판이 먼저 들어와 새 판에 얹히지 않게). 그 뒤에 차례가 온 옛 판 선택은 보내지 않는다(UP_GO — icSave)
    //   기다림은 15초까지(고침 3) — 답이 안 오는 저장 하나가 올리기를 끝없이 붙잡지 않게. 그 뒤 차례가 온 옛 판 선택은 UP_GO 로 버린다(보내는 중이던 것은
    //   서버가 고른 판(ver)으로 다시 본다 — 새 판이 먼저 들어왔으면 409 issueStale)
    icFlush();
    Promise.race([IC_Q, new Promise(function (ok) { setTimeout(ok, UP_Q_MS); })]).then(function () {
      UP_GO = id;
      return act({ op: 'upload_url', quote_id: id, file_name: file.name, size: file.size });
    }).then(function (j) {
      return fetch(j.url, { method: 'PUT', headers: { 'Content-Type': XLSX_MIME, 'x-upsert': 'false' }, body: file }).then(function (r) {
        if (!r.ok) { var e = new Error('upload ' + r.status); e.status = r.status; throw e; }
        upSay(id, '파일을 읽는 중이에요… ' + file.name, '');
        return act({ op: 'register', quote_id: id, path: j.path, file_name: file.name });
      });
    }).then(function (j) {
      UP_BUSY = 0; CMP = {};
      upSay(id, '판 ' + j.ver + ' 올리기를 마쳤어요. 검토를 받아 주세요.', 'ok');
      // 새 판을 다시 받을 때까지는 옛 판 쟁점 선택을 보내지 않는다(화면은 아직 옛 판 — 그 사이 고른 것이 새 판에 얹히지 않게).
      //   이미 받는 중인 get(새 판 전 답일 수 있다)은 ISGEN 을 올려 한 번 더 받게 한다
      ISGEN[id] = (ISGEN[id] || 0) + 1;
      return loadDoc(id).then(function () { if (UP_GO === id) UP_GO = 0; if (onDoc(id)) repaint(); wantList(); });
    }).catch(function (e) {
      UP_BUSY = 0;
      if (UP_GO === id) UP_GO = 0;
      upSay(id, errSay(e, '파일을 올리지 못했어요.'), 'bad');
      var b2 = $('qUp'); if (b2 && onDoc(id)) b2.disabled = !canEdit(curG());
      if (onDoc(id)) upLock(false);
      paintBar();
    });
  }

  /* ── 검토 ── */
  function runReview() {
    var g = curG(); if (!g || RV_BUSY || !barState(g).rv) return;
    var id = g.doc.id;
    // 기다리던 쟁점 사유를 먼저 보내고 · 보내는 중인 쟁점 선택이 끝난 뒤에 검토를 부른다(검토가 그 선택의 지문을 적게 — 끝나자마자 「검토를 다시」가 되지 않게)
    icFlush();
    var before = Promise.all([IC_Q, PAST_Q]);   // 보내는 중인 견줄 견적 바꿈(ref_set)도 — 검토가 그 바꿈을 보게
    RV_BUSY = id;
    if (UPMSG.id === id) upSay(id, '', '');
    var ub = $('qUp'); if (ub) ub.disabled = true;      // 검토 중에는 새 판을 올리지 않는다(검토가 옛 판 것이 된다)
    paintRvSt(); paintBar();
    Array.prototype.forEach.call(document.querySelectorAll('#qFinds [data-qmark],#qFinds textarea,#qIss [data-qic],#qIss textarea,#qPast [data-qpx],#qPastAdd'), function (el) { el.disabled = true; });
    before.then(function () { return act({ op: 'review', quote_id: id }); }).then(function (j) {
      RV_BUSY = 0;
      delete PAST_GONE[id]; delete PAST_ORD[id]; delete PAST_BASE[id];   // 바꾼 견줄 견적이 이 검토에 들어갔다 — 되돌려 남겨 둔 줄 · 줄 차례 · 처음 표시는 새 목록으로
      if (PAST_MSG.id === id) PAST_MSG = { id: 0, t: '', cls: '' };
      var gg = DOCD[id] && DOCD[id].d;
      if (gg && j.review) { var same = gg.review && gg.review.id === j.review.id; gg.review = j.review; var cv0 = curVer(gg); gg.review.current = !!cv0 && cv0.sha256 === j.review.sha256; if (!same) gg.marks = []; }
      return loadDoc(id).then(function () { if (onDoc(id)) repaint(); });
    }, function (e) {
      RV_BUSY = 0;
      C.toast(errSay(e, '검토를 받지 못했어요.'), true);
      if (onDoc(id)) repaint();
    });
  }

  /* ── 지적 처리(고침 · 그대로) ── */
  function cardOf(fid) {
    var list = document.querySelectorAll('#qFinds .qf');
    for (var i = 0; i < list.length; i++) if (list[i].getAttribute('data-fid') === fid) return list[i];
    return null;
  }
  function svSay(fid, t, cls) {
    var g = curG(); if (!g) return;
    var m = MKS[mkKey(g, fid)]; if (m) { m.msg = t; m.cls = cls || ''; }
    var c = cardOf(fid), el = c && c.querySelector('.qsv');
    if (el) svPaint(el, t, cls);
  }
  function localMark(g, fid) {
    var k = mkKey(g, fid), sm = serverMark(g, fid);
    return MKS[k] || (MKS[k] = { choice: sm ? sm.choice : '', reason: sm && sm.reason ? sm.reason : '', st: '', seq: 0, msg: '', cls: '' });
  }
  function pick(fid, choice) {
    var g = curG(); if (!g || !canMark(g)) return;
    var m = localMark(g, fid), c = cardOf(fid);
    m.choice = choice;
    m.seq++;            // 보내는 중인 저장의 답이 늦게 와도 이 카드를 「저장했어요」로 두지 않는다(그 답은 바꾸기 전 것 — 고침 1)
    if (c) {
      Array.prototype.forEach.call(c.querySelectorAll('[data-qmark]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-qmark') === choice ? 'true' : 'false'); });
      var rs = c.querySelector('.qrs'); if (rs) rs.classList.toggle('on', choice === 'keep');
    }
    clearTimeout(SAVE_T[mkKey(g, fid)]);
    if (choice === 'fixed') save(fid);
    else {
      var ta = c && c.querySelector('textarea');
      if (str(m.reason).trim().length >= 2) save(fid);
      else { m.st = 'typing'; svSay(fid, '그대로 두는 사유를 적어 주세요', ''); }
      // 사유 칸이 화면 밖(또는 아래 고정 줄 뒤)이면 지금 한 번만 보이게 둔다 — 적기 시작한 뒤에 화면이 따라 움직이지 않게(scroll-margin-bottom 이 고정 줄 높이를 비운다)
      if (ta) { try { ta.focus(); } catch (e) { } }
    }
    paintBar();
  }
  function reasonInput(fid, val) {
    var g = curG(); if (!g || !canMark(g)) return;
    var k = mkKey(g, fid), m = localMark(g, fid);
    m.reason = val; m.st = 'typing'; m.seq++;      // 사유를 고쳤다 — 보내는 중인 옛 사유의 답은 저장 표시를 하지 않는다(고침 1)
    clearTimeout(SAVE_T[k]);
    if (str(val).trim().length < 2) svSay(fid, '사유를 2자 이상 적어 주세요', '');
    else { if (m.msg) svSay(fid, '', ''); SAVE_T[k] = setTimeout(function () { save(fid); }, 700); }
    paintBar();
  }
  function save(fid) {
    var g = curG(); if (!g || !g.review) return;
    var k = mkKey(g, fid), m = localMark(g, fid), seq = ++m.seq, rid = g.review.id;
    clearTimeout(SAVE_T[k]); delete SAVE_T[k];
    var reason = str(m.reason).trim();
    if (m.choice === 'keep' && reason.length < 2) { m.st = 'typing'; svSay(fid, '사유를 2자 이상 적어 주세요', ''); paintBar(); return; }
    var retry = m.st === 'bad', busyT = retry ? '다시 저장하는 중…' : '저장하는 중…';
    m.st = 'saving';
    // 빠른 저장은 「저장하는 중」을 띄우지 않는다(0.6초 넘을 때만 — 적는 동안 글이 깜빡이지 않게).
    //   실패한 줄을 다시 보내면 곧바로 「다시 저장하는 중…」 — 같은 글로 다시 실패해도 눌렀다는 것이 보이게(고침 3)
    if (retry) svSay(fid, busyT, '');
    var slow = setTimeout(function () { if (m.seq === seq && m.st === 'saving') svSay(fid, busyT, ''); }, 600);
    var body = { op: 'mark', review_id: rid, fid: fid, choice: m.choice };
    if (m.choice === 'keep') body.reason = reason;
    act(body).then(function () {
      clearTimeout(slow);
      // 그 사이 다시 고르거나 사유를 고쳤다(pick · reasonInput 이 seq 를 올린다) — 이 답은 버린다. 새 저장이 맡거나, 아직 저장 안 된 것으로 남는다(상신 판정에서 빠짐)
      if (m.seq !== seq) return;
      var gg = DOCD[g.doc.id] && DOCD[g.doc.id].d;
      if (gg && gg.review && gg.review.id === rid) {
        gg.marks = (gg.marks || []).filter(function (x) { return x.fid !== fid; });
        gg.marks.push({ review_id: rid, fid: fid, choice: body.choice, reason: body.reason || null, by_user: me() });
      }
      // 화면이 보낸 것과 같을 때만 저장했다고 한다(늦은 답이 바뀐 카드를 저장된 것으로 만들지 않게)
      if (m.choice !== body.choice || (body.choice === 'keep' && str(m.reason).trim() !== reason)) return;
      m.st = 'saved'; m.lastToast = '';
      svSay(fid, '저장했어요', 'ok');
      paintBar(); countPaint();
    }, function (e) {
      clearTimeout(slow);
      if (m.seq !== seq) return;
      var msg = errSay(e, '저장하지 못했어요.');
      m.st = 'bad';
      svSay(fid, msg, 'bad');
      // 한 줄 자리(폰)에 다 안 들어가는 긴 서버 글 · 409 — 알림으로 한 번 다 보인다(고침 1 · 2)
      if (onDoc(g.doc.id)) { var c = cardOf(fid); failToast(m, c && c.querySelector('.qsv'), msg, e); }
      paintBar();
    });
  }
  /** 검토 칸 머리의 수 · 상태 줄 — 처리한 뒤 글자만(자리 그대로). */
  function countPaint() { paintRvSt(); }
  function pendingSaves() {
    return Object.keys(MKS).some(function (k) { var m = MKS[k]; return m.st === 'saving' || (m.st === 'typing' && str(m.reason).trim().length >= 2 && m.choice === 'keep'); });
  }
  function flushSaves() {
    var g = curG(); if (!g) return;
    Object.keys(SAVE_T).forEach(function (k) {
      var fid = k.split(':').slice(2).join(':');
      if (k.indexOf(mkKey(g, '')) === 0) save(fid);
    });
  }

  /* ── 쟁점 선택(반영함 · 해당 없음 — 추가 묶음 Task 8). 지적 처리와 같은 규칙: 저장 글은 고정 자리 · 빠른 저장은 「저장하는 중」을 띄우지 않음 ── */
  function icRow(iid) {
    var list = document.querySelectorAll('#qIss .qi');
    for (var i = 0; i < list.length; i++) if (Number(list[i].getAttribute('data-iid')) === Number(iid)) return list[i];
    return null;
  }
  /** 저장 글 — 그 선택(m)에 적어 두고, 화면이 아직 그 견적 · 그 판이면 그 줄 자리 글자만 바꾼다 */
  function icSay(k, m, iid, t, cls) {
    m.msg = t; m.cls = cls || '';
    var g = curG(); if (!g || icKey(g, iid) !== k) return;
    var r = icRow(iid), el = r && r.querySelector('.qsv');
    if (el) svPaint(el, t, cls);
  }
  function icLocal(g, iid) {
    var k = icKey(g, iid), sc = serverCheck(g, iid);
    return ICS[k] || (ICS[k] = { choice: sc ? sc.choice : '', reason: sc && sc.reason ? sc.reason : '', st: '', seq: 0, msg: '', cls: '' });
  }
  function icPick(iid, choice) {
    var g = curG(); if (!g || !canIssue(g) || (choice !== 'reflected' && choice !== 'na')) return;
    var k = icKey(g, iid), m = icLocal(g, iid), r = icRow(iid);
    m.choice = choice;
    m.seq++;            // 보내는 중인 저장의 답이 늦게 와도 이 줄을 「저장했어요」로 두지 않는다(반영함 → 곧바로 해당 없음 — 고침 1)
    if (r) {
      Array.prototype.forEach.call(r.querySelectorAll('[data-qic]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-qic') === choice ? 'true' : 'false'); });
      var rs = r.querySelector('.qrs'); if (rs) rs.classList.toggle('on', choice === 'na');   // 해당 없음을 누른 순간에만 펼친다(한 번 — 적는 동안은 그대로)
    }
    clearTimeout(IC_T[k]); delete IC_T[k];
    if (choice === 'reflected') icSave(k);
    else {
      var ta = r && r.querySelector('textarea');
      if (reasonOk(m.reason)) icSave(k);
      else { m.st = 'typing'; icSay(k, m, iid, '해당 없음 사유를 적어 주세요', ''); }
      if (ta) { try { ta.focus(); } catch (e) { } }
    }
    paintBar();
  }
  function icReason(iid, val) {
    var g = curG(); if (!g || !canIssue(g)) return;
    var k = icKey(g, iid), m = icLocal(g, iid);
    m.reason = val;
    if (m.choice !== 'na') return;
    m.st = 'typing'; m.seq++;      // 사유를 고쳤다 — 보내는 중인 옛 사유의 답은 저장 표시를 하지 않는다(사유를 한 자로 줄이는 중 — 고침 1)
    clearTimeout(IC_T[k]); delete IC_T[k];
    if (!reasonOk(val)) icSay(k, m, iid, '사유를 2자 이상 적어 주세요', '');
    else { if (m.msg) icSay(k, m, iid, '', ''); IC_T[k] = setTimeout(function () { icSave(k); }, 700); }
    paintBar();
  }
  /** 쟁점 선택 저장(issue_check) — 열쇠(견적:판:쟁점)의 선택을 보낸다(그 사이 다른 견적으로 옮겨도 그 견적 것으로). 보내는 것은 하나씩 차례로(IC_Q).
   *  답의 선택 · 지문은 그 견적이 아직 그 판일 때만 넣는다(늦게 온 같은 줄 답은 저장 글만 버린다). 판이 바뀌었으면 옛 판 선택은 보내지 않는다. */
  function icSave(k) {
    var p = String(k).split(':'), id = Number(p[0]), ver = Number(p[1]), iid = Number(p[2]), m = ICS[k];
    clearTimeout(IC_T[k]); delete IC_T[k];
    var g0 = DOCD[id] && DOCD[id].d;
    if (!m) return;
    if (!g0 || Number(g0.doc.cur_ver) !== ver) { if (m.st !== 'saving') m.st = ''; return; }   // 옛 판 선택 — 버린다(기다리는 저장으로 남기지 않는다)
    var seq = ++m.seq, choice = m.choice, reason = str(m.reason).trim();
    if (choice !== 'reflected' && choice !== 'na') return;
    if (choice === 'na' && !reasonOk(reason)) { m.st = 'typing'; icSay(k, m, iid, '사유를 2자 이상 적어 주세요', ''); paintBar(); return; }
    var retry = m.st === 'bad', busyT = retry ? '다시 저장하는 중…' : '저장하는 중…';
    m.st = 'saving';
    // 빠른 저장은 「저장하는 중」을 띄우지 않는다(0.6초 넘을 때만 — 적는 동안 글이 깜빡이지 않게).
    //   실패한 줄을 다시 보내면 곧바로 「다시 저장하는 중…」 — 같은 글로 다시 실패해도 눌렀다는 것이 보이게(고침 3 · 알림은 같은 글이면 한 번만 그대로)
    if (retry) icSay(k, m, iid, busyT, '');
    var slow = setTimeout(function () { if (m.seq === seq && m.st === 'saving') icSay(k, m, iid, busyT, ''); }, 600);
    // ver — 이 선택을 고른 판. 서버는 지금 판과 다르면 409 issueStale 로 거절한다(새 판이 그 사이 들어온 경합 — 고침 2 · Task 6)
    var body = { op: 'issue_check', quote_id: id, issue_id: iid, choice: choice, ver: ver };
    if (choice === 'na') body.reason = reason;      // 사유는 해당 없음일 때만 · 2자 이상만
    ISGEN[id] = (ISGEN[id] || 0) + 1;
    var run = function () {
      // 보내기 바로 전에 다시 본다(고침 2) — 차례를 기다리는 사이 판이 바뀌었거나(다시 받음) 새 판을 올리기 시작했으면(UP_GO) 이 옛 판 선택은 보내지 않는다.
      //   그 줄은 서버에 저장된 그대로 다시 보인다(화면에 아직 그 판이 있으면 다시 그린다)
      var gd = DOCD[id] && DOCD[id].d, same = !!gd && Number(gd.doc.cur_ver) === ver;
      if (!same || UP_GO === id) {
        clearTimeout(slow);
        if (ICS[k] === m) delete ICS[k];
        if (same && onDoc(id)) stay();
        return Promise.resolve();
      }
      return act(body).then(function (j) {
        ISGEN[id] = (ISGEN[id] || 0) + 1;
        clearTimeout(slow);
        var gg = DOCD[id] && DOCD[id].d, c = j.check || { issue_id: iid, ver: ver, choice: choice, reason: body.reason || null, by_user: me() };
        if (gg && Number(gg.doc.cur_ver) === ver && (c.ver == null || Number(c.ver) === ver)) {
          gg.issue_checks = (gg.issue_checks || []).filter(function (x) { return Number(x.issue_id) !== iid; }).concat([c]);
          if (j.issues_fp !== undefined) gg.issues_fp = j.issues_fp;     // 하나씩 차례로 보내므로 늘 마지막 저장 뒤의 지문
        }
        // 저장했다고 하는 것은 그 뒤로 이 줄을 건드리지 않았고(seq — icPick · icReason 이 올린다) 화면이 보낸 것과 같을 때만.
        //   아니면 적는 중 · 저장 안 됨 그대로 — 상신 판정(effChecks)에서 빠진다(늦은 답이 바뀐 줄을 저장된 것으로 만들지 않게 — 고침 1)
        if (m.seq === seq && m.choice === choice && (choice !== 'na' || str(m.reason).trim() === reason)) { m.st = 'saved'; m.lastToast = ''; icSay(k, m, iid, '저장했어요', 'ok'); }
        if (onDoc(id)) paintBar();
      }, function (e) {
        ISGEN[id] = (ISGEN[id] || 0) + 1;
        clearTimeout(slow);
        // 409 = 그 사이 쟁점이 닫혔거나(issueClosed) · 판이 바뀌었거나(issueStale) · 상신됐다 — 조용히 다시 받아 지금 상태로 맞춘다(적는 중이면 다 적은 뒤에 그린다).
        //   초점이 있던 쟁점 줄이 빠지면 다음 줄(없으면 앞 줄 · 제목)로 옮긴다(고침 2 — 본체는 id 로만 초점을 되돌린다)
        if (e && e.status === 409) loadDoc(id).then(function () {
          if (!onDoc(id)) return;
          var was = icFocusAt();
          stay();
          icRefocus(was);
        });
        if (m.seq !== seq) return;
        var msg = errSay(e, '저장하지 못했어요.');
        m.st = 'bad';
        icSay(k, m, iid, msg, 'bad');
        if (onDoc(id)) {
          // 한 줄 자리(폰)에 다 안 들어가는 긴 서버 글 · 409 — 알림으로 한 번 다 보인다(고침 1 · 2)
          var r = icKey(curG(), iid) === k ? icRow(iid) : null;
          failToast(m, r && r.querySelector('.qsv'), msg, e);
          paintBar();
        }
      });
    };
    var job = IC_Q.then(run, run);
    IC_Q = job.then(null, function (e) { console.error('견적: 쟁점 저장 차례 오류', e); });
  }
  /** 기다리던 사유를 바로 저장(칸을 떠날 때 · 탭을 떠날 때 · 검토 받기 전) */
  function icFlush() { Object.keys(IC_T).forEach(icSave); }
  /** 초점이 쟁점 줄 안에 있으면 { iid: 그 줄 쟁점 번호, order: 지금 줄 차례 } — 다시 그리기 전에 적어 둔다(icRefocus) */
  function icFocusAt() {
    var a = document.activeElement, r = a && a.closest ? a.closest('#qIss .qi') : null;
    if (!r) return null;
    return { iid: Number(r.getAttribute('data-iid')), order: Array.prototype.map.call(document.querySelectorAll('#qIss .qi'), function (x) { return Number(x.getAttribute('data-iid')); }) };
  }
  /** 다시 그린 뒤 초점이 떨어졌으면(본체가 같은 id 를 못 찾음 — 그 줄이 빠졌거나 사유 칸이 접힘) 그 줄 → 다음 줄 → 앞 줄의 첫 단추, 없으면 쟁점 제목(없음 줄)으로(고침 2) */
  function icRefocus(was) {
    if (!was) return;
    var a = document.activeElement;
    if (a && a !== document.body && document.documentElement.contains(a)) return;   // 본체가 되돌렸다(같은 쟁점의 같은 단추) · 다른 곳에 있다
    var at = was.order.indexOf(was.iid), cand = [was.iid].concat(was.order.slice(at + 1), was.order.slice(0, Math.max(at, 0)).reverse()), t = null;
    cand.some(function (iid) { var r = icRow(iid); t = r && r.querySelector('[data-qic]:not([disabled])'); return !!t; });
    t = t || $('qIssH') || $('qIssNone');
    if (t) { try { t.focus({ preventScroll: true }); } catch (e) { } }
  }
  /** 기다리는 쟁점 저장 — 조금 뒤 보낼 사유(타이머) · 보내는 중. 짧은 사유(보낼 것 없음)는 세지 않는다 */
  function icPending() {
    return Object.keys(IC_T).length > 0 || Object.keys(ICS).some(function (k) { return ICS[k].st === 'saving'; });
  }
  /* ── 풀림으로 표시(결재 끝 뒤 · 만든 사람) — 보내는 칸은 issue_id · status 둘만 ── */
  function markResolved(iid, btn) {
    var g = curG(); if (!g || RES_BUSY[iid]) return;
    var id = g.doc.id;
    RES_BUSY[iid] = true;
    if (btn) btn.disabled = true;
    act({ op: 'issue_update', issue_id: Number(iid), status: 'resolved' }).then(function () {
      RES_BUSY[iid] = false; RES_DONE[iid] = true;
      var gg = DOCD[id] && DOCD[id].d;
      if (gg) gg.issues = (gg.issues || []).map(function (i) { return Number(i.id) === Number(iid) ? Object.assign({}, i, { status: 'resolved' }) : i; });
      C.toastOk('쟁점을 풀림으로 표시했어요.');
      if (onDoc(id)) stay();
      return loadDoc(id).then(function () { if (onDoc(id)) stay(); });
    }, function (e) {
      RES_BUSY[iid] = false;
      if (btn && btn.isConnected) btn.disabled = false;
      C.toast(errSay(e, '풀림으로 표시하지 못했어요.'), true);
    });
  }

  /* ── 받기 · 비교 ── */
  function download(ver) {
    var g = curG(); if (!g) return;
    act({ op: 'download_url', quote_id: g.doc.id, ver: Number(ver), purpose: 'review' }).then(function (j) {
      var a = document.createElement('a'); a.href = j.url; a.rel = 'noopener'; a.download = '';
      document.body.appendChild(a); a.click(); a.remove();
    }, function (e) { C.toast(errSay(e, '파일을 받지 못했어요.'), true); });
  }
  function compare() {
    var g = curG(); if (!g) return;
    var vs = Object.keys(CMP).filter(function (k) { return CMP[k]; }).map(Number).sort(function (a, b) { return a - b; });
    if (vs.length !== 2) return;
    act({ op: 'compare', quote_id: g.doc.id, a: vs[0], b: vs[1] }).then(function (j) {
      var df = j.diff || {}, rows = QV.diffRows(df), fb = df.finalBefore, fa = df.finalAfter;
      var line = fb != null || fa != null ? '견적가 ' + (fb != null ? QV.won(fb) : '—') + ' → ' + (fa != null ? QV.won(fa) : '—') : '';
      if (fb != null && fa != null) { var dv = Number(fa) - Number(fb); line += dv ? ' · ' + QV.won(Math.abs(dv)) + (dv < 0 ? ' 줄었어요' : ' 늘었어요') : ' · 같아요'; }
      // 숫자 칸은 쉼표(정규식) — 글 · 수식은 그대로
      var cv = function (v) { return /^-?\d+(\.\d+)?$/.test(v) ? numText(v) : v; };
      var body = (line ? '<p class="qsum qcline"><b>' + esc(line) + '</b></p>' : '') + (rows.length
        ? '<div class="panel qcmp"><div class="scroll"><table class="qdt"><thead><tr><th>자리</th><th>판 ' + vs[0] + '</th><th>판 ' + vs[1] + '</th><th>바뀐 것</th></tr></thead><tbody>' +
          rows.map(function (r) {
            return '<tr class="qdr"><td class="qdw">' + esc(r.where) + '</td><td class="qdb"><span class="k">판 ' + vs[0] + '</span>' + esc(cv(r.before)) + '</td>' +
              '<td class="qda"><span class="k">판 ' + vs[1] + '</span>' + esc(cv(r.after)) + '</td><td class="qdk"><span class="st ' + (r.tag === '수식' ? 'warn' : 'dim') + '">' + esc(r.tag) + '</span></td></tr>';
          }).join('') +
          '</tbody></table></div></div>' + (df.more ? '<div class="fhint">그 밖에 ' + Number(df.more) + '칸이 더 달라요.</div>' : '')
        : '<div class="fhint">두 판에서 달라진 칸이 없어요.</div>');
      C.openPanel('판 비교', '판 ' + vs[0] + ' → 판 ' + vs[1], body, '<button type="button" class="btn" data-close>닫기</button>', true);
    }, function (e) { C.toast(errSay(e, '판을 비교하지 못했어요.'), true); });
  }
  /** 고객 제출본 — 결재가 끝난 판 그대로(서버가 결재 끝 · 굳힌 판을 다시 보고 받은 기록을 남긴다) */
  function downloadSubmit(id, ver) {
    act({ op: 'download_url', quote_id: Number(id), ver: Number(ver), purpose: 'submit' }).then(function (j) {
      var a = document.createElement('a'); a.href = j.url; a.rel = 'noopener'; a.download = '';
      document.body.appendChild(a); a.click(); a.remove();
      if (C.prints && C.prints.drop) C.prints.drop('quote', Number(id));     // 받은 기록 딱지를 새로 묻는다(결재 끝난 견적 화면)
    }, function (e) { C.toast(errSay(e, '고객 제출본을 받지 못했어요.'), true); });
  }

  /** 질의 첨부 받기 — 서버가 그 기록을 볼 수 있는지 본 뒤 60초 서명 주소를 준다(받은 기록은 남기지 않음) */
  function downloadLogAttach(id, btn) {
    if (btn) btn.disabled = true;
    act({ op: 'log_attach_url', log_id: Number(id) }).then(function (j) {
      if (btn) btn.disabled = false;
      var a = document.createElement('a'); a.href = j.url; a.rel = 'noopener'; a.download = '';
      document.body.appendChild(a); a.click(); a.remove();
    }, function (e) { if (btn) btn.disabled = false; C.toast(errSay(e, '첨부 파일을 받지 못했어요.'), true); });
  }

  /* ══════════════════ 질의 기록 창 ══════════════════ */
  function slotSay(id, t, bad) { var s = $(id); if (s) { s.textContent = t; s.title = t; s.className = 'qnst' + (bad ? ' bad' : ''); } }
  /** 쟁점 주제 고르기 목록 — 그 고객의 볼 수 있는 쟁점 주제(같은 글은 한 번). 가려진 글(•••)이 든 주제는 뺀다(골라 보내면 가린 글이 새 쟁점 주제가 된다) */
  function topicsOf(g) { return topicsFrom(hasIssues(g) ? g.issues : []); }
  /** 질의 창 「쟁점으로 남기기」 칸 — 접혀 있다가 누르면 펼친다(창 안에서 그 아래만 한 번 밀린다) */
  function logIssueHtml(g) {
    var st = function (k) { return '<option value="' + k + '"' + (k === 'open' ? ' selected' : '') + '>' + esc(ISSUE_ST[k][0]) + '</option>'; };
    var tps = topicsOf(g);
    return '<div class="frow qlirow"><span class="flab">쟁점</span><div class="fbody">' +
        '<button type="button" class="btn sm qlibtn" id="qlIssBtn" aria-expanded="false" aria-controls="qlIss">' + ic('down', 13) + '쟁점으로 남기기</button>' +
        '<div class="fhint">이 기록에서 다음 견적에도 확인할 일이 나왔으면 남겨 주세요.</div></div></div>' +
      '<div class="qliss" id="qlIss" hidden>' +
        '<div class="frow"><label class="flab" for="qlTopic">주제</label><div class="fbody">' +
          '<input class="inp" id="qlTopic" maxlength="40" autocomplete="off"' + (tps.length ? ' list="qlTopics"' : '') + ' placeholder="' + (tps.length ? '지난 주제를 고르거나 새로 적어 주세요' : '주제를 짧게 적어 주세요') + '">' +
          (tps.length ? '<datalist id="qlTopics">' + tps.map(function (t) { return '<option value="' + esc(t) + '"></option>'; }).join('') + '</datalist>' : '') +
          '<div class="fhint">40자까지 적을 수 있어요.</div></div></div>' +
        '<div class="frow"><label class="flab" for="qlIst">상태</label><div class="fbody"><select class="inp" id="qlIst">' + st('open') + st('carry') + st('resolved') + '</select></div></div>' +
        '<div class="frow"><label class="flab" for="qlIbody">설명</label><div class="fbody">' +
          '<textarea class="inp qlibody" id="qlIbody" maxlength="500" placeholder="필요하면 짧게 적어 주세요(500자까지)"></textarea></div></div>' +
        '<div class="qnst" id="qlISt" role="status" aria-live="polite"></div>' +
      '</div>';
  }
  function toggleLogIssue() {
    var b = $('qlIssBtn'), box = $('qlIss'); if (!b || !box || !LOGI) return;
    if (LOGI.logId != null) return;            // 기록만 남은 뒤에는 접지 않는다(쟁점만 다시 남기는 중)
    LOGI.open = !LOGI.open;
    box.hidden = !LOGI.open;
    b.setAttribute('aria-expanded', LOGI.open ? 'true' : 'false');
    if (LOGI.open) { var t = $('qlTopic'); if (t) { try { t.focus(); } catch (e) { } } }
  }
  function openLog() {
    var g = curG(); if (!g || !$('panel')) return;
    var cu = g.customer || custOf(g.doc);
    LOGI = { id: g.doc.id, open: false, logId: null };
    var opt = function (k) { return '<option value="' + k + '">' + esc(CHANNEL[k]) + '</option>'; };
    var body = '<div class="form qlform">' +
      '<div class="frow"><label class="flab" for="qlAt">날짜<em class="req">*</em></label><div class="fbody"><input class="inp" type="date" id="qlAt" value="' + esc(today()) + '"></div></div>' +
      '<div class="frow"><label class="flab" for="qlCh">경로<em class="req">*</em></label><div class="fbody"><select class="inp" id="qlCh">' + opt('mail') + opt('call') + opt('meeting') + '</select></div></div>' +
      '<div class="frow"><label class="flab" for="qlSum">요지<em class="req">*</em></label><div class="fbody">' +
        '<textarea class="inp qltxt" id="qlSum" maxlength="2000" placeholder="고객이 묻거나 답한 내용을 짧게 적어 주세요"></textarea></div></div>' +
      '<div class="frow"><label class="flab" for="qlFile">첨부</label><div class="fbody"><input class="inp qlfile" type="file" id="qlFile" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg">' +
        '<div class="fhint">pdf · png · jpg 파일 하나, 20MB까지 붙일 수 있어요.</div></div></div>' +
      // 쟁점은 고객 단위 — 고객이 없는 견적이면 칸을 두지 않는다 · 옛 서버(get 에 issues 없음)도
      (cu && hasIssues(g) && !issuesFailed(g) ? logIssueHtml(g) : '') +
      '<div class="qnst" id="qlSt" role="status" aria-live="polite"></div></div>';
    C.openPanel('질의 기록 추가', [g.doc.no, cu].filter(Boolean).join(' · '), body,
      '<button type="button" class="btn pri" id="qlGo">기록 추가</button><button type="button" class="btn" data-close>취소</button>');
  }
  /** 쟁점 칸 값 — 펼쳐 두고 주제를 적었을 때만 { topic, status, body? } · 설명만 적었으면 { err } · 아니면 null */
  function logIssueVal() {
    if (!LOGI || !LOGI.open || !$('qlTopic')) return null;
    var tp = str($('qlTopic').value).trim(), ib = str(($('qlIbody') || {}).value).trim(), stv = str(($('qlIst') || {}).value);
    if (!tp) return ib ? { err: '쟁점 주제를 적어 주세요.' } : null;
    if (tp.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '_').length > 40) return { err: '쟁점 주제는 40자까지 적을 수 있어요.' };
    var v = { topic: tp, status: ISSUE_ST[stv] ? stv : 'open' };
    if (ib) v.body = ib;
    return v;
  }
  /** 기록은 남고 쟁점만 못 남겼을 때 — 기록 칸을 잠그고 단추는 쟁점만 다시 남기기(창은 그대로 · 까닭은 쟁점 칸 고정 자리에) */
  function logIssueOnly(logId, msg) {
    LOGI.logId = logId;
    ['qlAt', 'qlCh', 'qlSum', 'qlFile'].forEach(function (k) { var el = $(k); if (el) el.disabled = true; });
    var go = $('qlGo'); if (go) { go.textContent = '쟁점 다시 남기기'; go.disabled = false; }
    slotSay('qlSt', '', false);
    slotSay('qlISt', endDot(msg), true);
  }
  function saveLogIssue() {
    var g = curG(); if (!g || LOG_BUSY || !LOGI || LOGI.logId == null) return;
    var iv = logIssueVal();
    if (!iv) { slotSay('qlISt', '쟁점 주제를 적어 주세요.', true); var tt = $('qlTopic'); if (tt) tt.focus(); return; }
    if (iv.err) { slotSay('qlISt', iv.err, true); return; }
    var id = g.doc.id, body = { op: 'issue_add', customer: g.customer || custOf(g.doc) || '', topic: iv.topic, status: iv.status, source_log_id: Number(LOGI.logId) };
    if (iv.body) body.body = iv.body;
    LOG_BUSY = id;
    var go = $('qlGo'); if (go) go.disabled = true;
    var slow = setTimeout(function () { if (LOG_BUSY === id && $('qlGo')) slotSay('qlISt', '쟁점을 남기는 중이에요…', false); }, 600);   // 0.6초 넘을 때만(검토 M3)
    act(body).then(function () {
      clearTimeout(slow);
      LOG_BUSY = 0;
      if ($('qlGo')) C.closePanel();
      C.toastOk('쟁점을 남겼어요.');
      return loadDoc(id).then(function () { if (onDoc(id)) stay(); });
    }, function (e) {
      clearTimeout(slow);
      LOG_BUSY = 0;
      var b = $('qlGo'); if (b) b.disabled = false;
      slotSay('qlISt', errSay(e, '쟁점을 남기지 못했어요.'), true);
    });
  }
  function saveLog() {
    var g = curG(); if (!g || LOG_BUSY) return;
    if (LOGI && LOGI.logId != null) { saveLogIssue(); return; }
    var id = g.doc.id, at = str(($('qlAt') || {}).value).trim(), ch = str(($('qlCh') || {}).value), sum = str(($('qlSum') || {}).value).trim();
    var fi = $('qlFile'), f = fi && fi.files && fi.files[0] ? fi.files[0] : null, m = f ? /\.(pdf|png|jpg|jpeg)$/i.exec(f.name || '') : null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(at)) { slotSay('qlSt', '날짜를 골라 주세요.', true); return; }
    if (!sum) { slotSay('qlSt', '요지를 적어 주세요.', true); var t = $('qlSum'); if (t) t.focus(); return; }
    if (f && !m) { slotSay('qlSt', '첨부는 pdf · png · jpg 파일만 붙일 수 있어요.', true); return; }
    if (f && f.size > MAX_BYTES) { slotSay('qlSt', '첨부는 20MB까지 붙일 수 있어요.', true); return; }
    if (f && !(f.size > 0)) { slotSay('qlSt', '빈 파일이에요. 다른 파일을 골라 주세요.', true); return; }
    var iv = logIssueVal();      // 쟁점 칸(펼쳐 두고 주제를 적었을 때만 보낸다)
    if (iv && iv.err) { slotSay('qlISt', iv.err, true); var it = $('qlTopic'); if (it) it.focus(); return; }
    LOG_BUSY = id;
    var go = $('qlGo'); if (go) go.disabled = true;
    var up = f ? (slotSay('qlSt', '첨부를 올리는 중이에요… ' + f.name, false),
      act({ op: 'upload_url', purpose: 'log', file_name: f.name, size: f.size }).then(function (j) {
        var type = f.type || LOG_MIME[m[1].toLowerCase()];
        return fetch(j.url, { method: 'PUT', headers: { 'Content-Type': type, 'x-upsert': 'false' }, body: f }).then(function (r) {
          if (!r.ok) { var e = new Error('upload ' + r.status); e.status = r.status; throw e; }
          return j.path;
        });
      })) : Promise.resolve(null);
    var slow = 0;
    up.then(function (path) {
      // 첨부를 올렸으면 「올리는 중」 글을 바로 바꾸고, 아니면 0.6초 넘을 때만(빠른 기록은 「…중」이 깜빡이지 않게 — 10/25 규칙 · 검토 m2)
      if (f) slotSay('qlSt', '기록하는 중이에요…', false);
      else slow = setTimeout(function () { if (LOG_BUSY === id && $('qlGo')) slotSay('qlSt', '기록하는 중이에요…', false); }, 600);
      var lb ={ op: 'log_add', quote_id: id, customer: g.customer || custOf(g.doc) || '', at: at, channel: ch, summary: sum, attach_path: path };
      if (iv) lb.issue = iv;
      return act(lb);
    }).then(function (j) {
      clearTimeout(slow);
      LOG_BUSY = 0;
      var gg = DOCD[id] && DOCD[id].d;
      if (gg && j.log) gg.logs = (gg.logs || []).concat([j.log]);
      // 기록은 남았는데 쟁점만 못 남겼다 — 창을 닫지 않고 쟁점 칸에 까닭(서버 글 그대로) · 다시 누르면 쟁점만 더한다
      if (iv && j.issue_error) {
        if (onDoc(id)) stay();
        if (!$('qlGo')) { C.toast(endDot(String(j.issue_error)), true); return; }     // 그 사이 창을 닫았다 — 알림으로만
        logIssueOnly(j.log && j.log.id != null ? j.log.id : null, String(j.issue_error));
        if (LOGI.logId == null) { var b0 = $('qlGo'); if (b0) b0.disabled = true; }   // 기록 번호를 모르면 쟁점을 이을 수 없다(기록을 두 번 남기지 않게)
        return;
      }
      if ($('qlGo')) C.closePanel();
      C.toastOk(iv && j.issue ? '질의 기록과 쟁점을 남겼어요.' : '질의 기록을 남겼어요.');
      if (onDoc(id)) stay();
      // 쟁점을 함께 남겼으면 쟁점 · 선택 · 지문을 조용히 다시 받는다(확인할 쟁점 칸 · 상신 판정)
      if (iv) loadDoc(id).then(function () { if (onDoc(id)) stay(); });
    }).catch(function (e) {
      clearTimeout(slow);
      LOG_BUSY = 0;
      var b = $('qlGo'); if (b) b.disabled = false;
      // 가린 표시(•••)가 든 글이라 거절됐고 그 글이 쟁점 칸에만 있으면 까닭은 쟁점 칸 자리에(기록 칸 글이면 기록 칸 자리에 — 조정 H3)
      var inIss = !!iv && e && e.status === 400 && sum.indexOf('•••') < 0 && (str(iv.topic).indexOf('•••') >= 0 || str(iv.body).indexOf('•••') >= 0);
      if (inIss) { slotSay('qlSt', '', false); slotSay('qlISt', errSay(e, '쟁점을 남기지 못했어요.'), true); }
      else slotSay('qlSt', errSay(e, '질의 기록을 남기지 못했어요.'), true);
    });
  }

  /* ══════════════════ 수주 결과 · 새 판 만들기 ══════════════════ */
  function openOutcome(o) {
    var g = curG(); if (!g || !OUTCOME[o] || g.doc.owner !== me()) return;
    var d = g.doc;
    OC = { id: d.id, o: o, busy: false };
    var body = '<div class="form qoform">' +
      '<div class="frow"><span class="flab">결과</span><div class="fbody"><div class="qpnow"><b>' + esc(OUTCOME[o]) + '</b></div>' +
        '<div class="fhint">견적 목록과 결재 끝난 견적에 이 결과가 보여요. 나중에 다시 바꿀 수 있어요.</div></div></div>' +
      '<div class="frow"><label class="flab" for="qoNote">메모</label><div class="fbody">' +
        '<textarea class="inp qpwhy" id="qoNote" maxlength="500" placeholder="적지 않아도 돼요. 예: 3년 계약으로 수주">' + esc(d.outcome === o && d.outcome_note ? d.outcome_note : '') + '</textarea></div></div>' +
      '<div class="qnst" id="qoSt" role="status" aria-live="polite"></div></div>';
    C.openPanel('수주 결과 남기기', [d.no, d.title].filter(Boolean).join(' · '), body,
      '<button type="button" class="btn pri" id="qoGo">저장</button><button type="button" class="btn" data-close>취소</button>');
  }
  function saveOutcome() {
    if (!OC || OC.busy) return;
    var o = OC, note = str(($('qoNote') || {}).value).trim();
    o.busy = true;
    var go = $('qoGo'); if (go) go.disabled = true;
    var slow = setTimeout(function () { if (o.busy) slotSay('qoSt', '저장하는 중이에요…', false); }, 600);
    act({ op: 'outcome', quote_id: o.id, outcome: o.o, note: note }).then(function (j) {
      clearTimeout(slow); o.busy = false; OC = null;
      var gg = DOCD[o.id] && DOCD[o.id].d;
      if (gg && j.doc) { gg.doc = j.doc; syncDoc(gg); }
      if ($('qoGo')) C.closePanel();
      C.toastOk('수주 결과를 ' + OUTCOME[o.o] + '로 남겼어요.');
      if (onDoc(o.id)) stay();
    }, function (e) {
      clearTimeout(slow); o.busy = false;
      var b = $('qoGo'); if (b) b.disabled = false;
      slotSay('qoSt', errSay(e, '수주 결과를 남기지 못했어요.'), true);
    });
  }
  /** 새 판 만들기 — 먼저 묻는다(새 견적번호가 생기고 지울 수 없다) */
  function openCopy() {
    var g = curG(); if (!g || COPY_BUSY || !$('panel')) return;
    var fv = frozenVer(g), lv = Number(g.doc.cur_ver) || fv;
    C.openPanel('이 견적으로 새 견적 만들기', [g.doc.no, g.doc.title].filter(Boolean).join(' · '),
      '<div class="anote qcopyq" style="margin-top:0">새 견적번호가 생기고 이 견적의 마지막 판(판 ' + esc(lv) + ')이 새 견적의 판 1로 들어가요. 지금 견적은 그대로 잠겨 있어요.</div>' +
      '<div class="qnst" id="qcSt" role="status" aria-live="polite"></div>',
      '<button type="button" class="btn pri" id="qcGo">새 견적 만들기</button><button type="button" class="btn" data-close>취소</button>');
  }
  function copyNew() {
    var g = curG(); if (!g || COPY_BUSY) return;
    var src = g.doc.id;
    COPY_BUSY = src;
    var b = $('qCopy'); if (b) b.disabled = true;
    var go = $('qcGo'); if (go) go.disabled = true;
    var slow = setTimeout(function () { if (COPY_BUSY) slotSay('qcSt', '만드는 중이에요…', false); }, 600);
    act({ op: 'create', copy_from: src }).then(function (j) {
      clearTimeout(slow); COPY_BUSY = 0;
      if ($('qcGo')) C.closePanel();
      var d = j.doc;
      if (DOCS) DOCS.unshift(d);
      CUR = Number(d.id); CMP = {}; DOCD[CUR] = { d: null, err: '', p: null };
      C.toastOk('새 견적을 만들었어요. 견적번호 ' + str(d.no) + ' · 마지막 판을 판 1로 가져왔어요.');
      C.go('q_doc');
      wantList();
    }, function (e) {
      clearTimeout(slow); COPY_BUSY = 0;
      var b2 = $('qCopy'); if (b2) b2.disabled = false;
      var g2 = $('qcGo'); if (g2) { g2.disabled = false; slotSay('qcSt', errSay(e, '새 견적을 만들지 못했어요.'), true); }
      else C.toast(errSay(e, '새 견적을 만들지 못했어요.'), true);
    });
  }

  /* ══════════════════ 단가표 q_price ══════════════════ */
  /** 단가를 고칠 수 있나 — 프로필 권한 quote_price 또는 최고 관리자(서버 quote_price_set 이 다시 본다) */
  function canPrice() {
    var S = C.state(), p = (S.ME && S.ME.perms) || [];
    return (Array.isArray(p) && p.indexOf('quote_price') >= 0) || !!(S.ACCT && S.ACCT.is_master);
  }
  function loadPrice() {
    return act({ op: 'price_list' }).then(function (j) {
      PRICE = { items: j.items || [], history: j.history || [] }; PRICE_ERR = '';
    }, function (e) {
      PRICE_ERR = errSay(e, '단가표를 불러오지 못했어요.');
      if (!PRICE) PRICE = { items: [], history: [] };
    });
  }
  function wantPrice() {
    if (PRICE_P) return PRICE_P;
    PRICE_P = loadPrice().then(function () { PRICE_P = null; if (C.state().VIEW === 'q_price') stay(); });
    return PRICE_P;
  }
  function priceItem(id) { return ((PRICE && PRICE.items) || []).filter(function (x) { return Number(x.id) === Number(id); })[0] || null; }
  function priceHist(id) { return ((PRICE && PRICE.history) || []).filter(function (h) { return Number(h.item_id) === Number(id); }).slice(0, 5); }
  /** 비고 — 「확인」을 말하는 비고(처음 값 「값 확인 필요」 · 「확인 뒤 입력」)는 확인 필요일 때만 보인다. 그 밖의 비고는 늘 */
  function noteShown(it) { var n = str(it.note).trim(); return !!n && (!!it.needs_check || !/확인/.test(n)); }
  function valHtml(v) { var t = numText(v); return t ? esc(t) : '<span class="dim">—</span>'; }
  function priceRowHtml(it, can) {
    var id = Number(it.id), open = !!PH_OPEN[id], hs = priceHist(id);
    var who = it.updated_by ? C.nameOf(it.updated_by) : '', when = it.updated_at ? whenOf(it.updated_at) : '';
    var hist = hs.length ? hs.map(function (h) {
      return '<li><span class="d">' + esc(whenOf(h.at)) + (h.by_user ? ' · ' + esc(C.nameOf(h.by_user)) : '') + '</span>' +
        '<span class="v">' + (h.old_value != null ? esc(numText(h.old_value)) : '빈 값') + ' → ' + (h.new_value != null ? esc(numText(h.new_value)) : '빈 값') + '</span>' +
        '<span class="r">' + esc(h.reason || '') + '</span></li>';
    }).join('') : '<li class="dim">바꾼 기록이 없어요.</li>';
    return '<tr data-qpi="' + id + '"><td class="lead qpn"><span class="nm">' + esc(it.name || '') + '</span>' + (it.spec ? ' <span class="dim">' + esc(it.spec) + '</span>' : '') +
        (noteShown(it) ? '<span class="qpnote" title="' + esc(it.note) + '">' + esc(it.note) + '</span>' : '') + '</td>' +
      '<td class="qpu">' + esc(it.unit || '') + '</td>' +
      '<td class="n qpv">' + valHtml(it.value) + '</td>' +
      '<td class="qpc">' + (it.needs_check ? '<span class="st warn">확인 필요</span>' : '') + '</td>' +
      '<td class="dim qpw">' + esc([when, who].filter(Boolean).join(' · ')) + '</td>' +
      '<td class="qpa"><button type="button" class="btn sm ghost" data-qphist="' + id + '" aria-expanded="' + open + '" aria-controls="qph' + id + '">이력' + (hs.length ? ' ' + hs.length : '') + '</button>' +
        (can ? '<button type="button" class="btn sm" data-qpedit="' + id + '">고치기</button>' : '') + '</td></tr>' +
      '<tr class="qph" data-qph="' + id + '" id="qph' + id + '"' + (open ? '' : ' hidden') + '><td colspan="6"><ul class="qphl">' + hist + '</ul></td></tr>';
  }
  function viewPrice() {
    var H = C.head('단가표', canPrice() ? '단가를 고치면 이전 값과 사유가 이력에 남아요.' : '단가는 단가 관리자가 고쳐요. 줄마다 이력을 펼쳐 볼 수 있어요.');
    if (!PRICE) { wantPrice(); return H + C.skeleton(); }
    var can = canPrice(), by = {};
    (PRICE.items || []).forEach(function (it) { if (it.active === false) return; var k = CAT[it.cat] ? it.cat : 'etc'; (by[k] = by[k] || []).push(it); });
    var keys = CAT_KEYS.filter(function (k) { return by[k]; }).concat(by.etc ? ['etc'] : []);
    var nNeed = (PRICE.items || []).filter(function (it) { return it.active !== false && it.needs_check; }).length;
    return H +
      (PRICE_ERR ? '<div class="cycband"><span>' + ic('alert', 15) + esc(PRICE_ERR) + '</span><button class="btn sm" data-qpreload>다시 불러오기</button></div>' : '') +
      (nNeed ? '<div class="anote qpneed">' + ic('alert', 15) + '<span>확인이 필요한 단가가 ' + nNeed + '개 있어요. 값이 견적마다 달라 비워 두었거나 아직 정하지 않은 항목이에요.</span></div>' : '') +
      '<div id="qPrice">' + (keys.length ? keys.map(function (k) {
        var list = by[k];
        return '<section class="sect" data-cat="' + k + '"><div class="hd"><h2>' + esc(CAT[k] || '기타') + '</h2><span class="cnt">' + list.length + '개</span><div class="sp"></div></div>' +
          '<div class="panel"><div class="scroll"><table class="qpt"><thead><tr><th>항목</th><th>단위</th><th class="n">값</th><th>확인</th><th>바꾼 때</th><th><span class="sr">이력 · 고치기</span></th></tr></thead>' +
          '<tbody>' + list.map(function (it) { return priceRowHtml(it, can); }).join('') + '</tbody></table></div></div></section>';
      }).join('') : C.blank('단가가 아직 없어요.', '단가 마스터를 넣으면 여기에 보여요.', 'list')) + '</div>';
  }
  function togglePriceHist(id) {
    PH_OPEN[id] = !PH_OPEN[id];
    var tr = document.querySelector('#qPrice [data-qph="' + id + '"]'), b = document.querySelector('#qPrice [data-qphist="' + id + '"]');
    if (tr) tr.hidden = !PH_OPEN[id];
    if (b) b.setAttribute('aria-expanded', PH_OPEN[id] ? 'true' : 'false');
  }
  function openPriceEdit(id) {
    var it = priceItem(id); if (!it || !canPrice() || !$('panel')) return;
    PE = { id: Number(id), busy: false, v0: numText(it.value) };
    var body = '<div class="form qpform">' +
      '<div class="frow"><span class="flab">지금 값</span><div class="fbody"><div class="qpnow">' +
        (it.value != null && it.value !== '' ? '<b>' + esc(numText(it.value)) + '</b> ' + esc(it.unit || '') : '<span class="dim">비어 있어요</span>') +
        (it.needs_check ? ' <span class="st warn">확인 필요</span>' : '') + '</div></div></div>' +
      '<div class="frow"><label class="flab" for="qpVal">새 값<em class="req">*</em></label><div class="fbody"><div class="qpvin">' +
        '<input class="inp" id="qpVal" inputmode="decimal" autocomplete="off" maxlength="20" value="' + esc(PE.v0) + '"><span class="qpunit">' + esc(it.unit || '') + '</span></div>' +
        '<div class="fhint">숫자만 적어 주세요. 쉼표는 없어도 돼요.</div></div></div>' +
      '<div class="frow"><label class="flab" for="qpWhy">사유<em class="req">*</em></label><div class="fbody">' +
        '<textarea class="inp qpwhy" id="qpWhy" maxlength="300" placeholder="바꾸는 사유를 적어 주세요(2자 이상)"></textarea></div></div>' +
      '<div class="qnst" id="qpSt" role="status" aria-live="polite"></div></div>';
    C.openPanel('단가 고치기', [CAT[it.cat] || '', it.name, it.spec].filter(Boolean).join(' · '), body,
      '<button type="button" class="btn pri" id="qpGo">저장</button><button type="button" class="btn" data-close>취소</button>');
    var v = $('qpVal'); if (v) { try { v.focus(); } catch (e) { } }
  }
  function savePrice() {
    if (!PE || PE.busy) return;
    var p = PE, raw = str(($('qpVal') || {}).value).replace(/[,\s]/g, ''), why = str(($('qpWhy') || {}).value).trim();
    if (!raw && why.length < 2) { slotSay('qpSt', '새 값과 바꾸는 사유를 적어 주세요.', true); return; }
    if (!raw) { slotSay('qpSt', '새 값을 적어 주세요.', true); return; }
    if (!/^\d+(\.\d+)?$/.test(raw) || Number(raw) > 1e12) { slotSay('qpSt', '단가는 0 이상의 숫자로 적어 주세요.', true); return; }
    if (why.length < 2) { slotSay('qpSt', '바꾸는 사유를 2자 이상 적어 주세요.', true); var w = $('qpWhy'); if (w) w.focus(); return; }
    p.busy = true;
    var go = $('qpGo'); if (go) go.disabled = true;
    var slow = setTimeout(function () { if (p.busy) slotSay('qpSt', '저장하는 중이에요…', false); }, 600);
    act({ op: 'price_set', item_id: p.id, value: Number(raw), reason: why }).then(function (j) {
      clearTimeout(slow); p.busy = false; PE = null;
      if (PRICE && j.item) PRICE.items = PRICE.items.map(function (x) { return Number(x.id) === Number(j.item.id) ? j.item : x; });
      if ($('qpGo')) C.closePanel();
      C.toastOk('단가를 고쳤어요. 이전 값은 이력에 남아요.');
      if (C.state().VIEW === 'q_price') stay();
      wantPrice();                    // 이력을 새로 받는다(줄 값은 이미 바꿨다)
    }, function (e) {
      clearTimeout(slow); p.busy = false;
      var b = $('qpGo'); if (b) b.disabled = false;
      slotSay('qpSt', errSay(e, '단가를 저장하지 못했어요.'), true);
    });
  }

  /* ══════════════════ 결재 끝난 견적 q_fin — 본체 결재 완료 문서 팀 카드(C.fin.board) ══════════════════ */
  function amtOfA(a) { var s = (a && a.snapshot) || {}, d = docRow(a && a.id); return s.amount != null ? Number(s.amount) : d && d.amount != null ? Number(d.amount) : null; }
  function viewFin() {
    var H = C.head('결재 끝난 견적', '결재가 끝난 견적을 팀마다 모아 보고, 고객 제출본을 받아요.');
    if (DOCS === null || QAPPR === null) { wantList(); return H + C.skeleton(); }
    if (!C.fin || !C.fin.board) return H + C.blank('화면을 새로 고친 뒤 다시 열어 주세요.', '', 'stamp');
    // 가져온 지난 견적(source import)은 이 시스템에서 결재한 적이 없어 PDF 결재란이 비므로 이 판에서 뺀다 — 목록 · 고객별 · 타임라인에는 그대로 있다
    var all = QAPPR || [], done = all.filter(function (a) { var d = docRow(a.id); return a.status === 'approved' && !(d && d.source === 'import'); }), going = all.filter(function (a) { return a.status === 'submitted'; });
    var ok = {}; done.forEach(function (a) { ok[a.id] = 1; });
    Object.keys(QFSEL).forEach(function (k) { if (!ok[k]) delete QFSEL[k]; });
    var shown = C.prints ? done.filter(function (a) { return C.prints.keep('quote', a); }) : done;
    // 줄 이름 = 견적번호(폰에서도 견적끼리 가른다) · 둘째 글 = 만든 사람 · 건명 · 고객 · 찾기 = 넷 모두
    var noOf = function (a) { var d = docRow(a.id); return (d && d.no) || '견적 ' + a.id; };
    var subT = function (a) { var d = docRow(a.id) || {}; return [C.nameOf(a.username), d.title, custOf(d)].filter(Boolean).join(' · '); };
    var subOf = function (a) { var t = subT(a); return '<span title="' + esc(t) + '">' + esc(t) + '</span>'; };
    var findOf = function (a) { return noOf(a) + ' ' + subT(a); };
    var verOf = function (a) { var s = a.snapshot || {}, d = docRow(a.id); return s.ver != null ? Number(s.ver) : d ? Number(d.cur_ver) : 0; };
    var open = function (a) { return '<a class="btn sm" href="#/q_doc/' + Number(a.id) + '">열기</a>'; };
    var rows = [];
    shown.forEach(function (a) {
      rows.push({ id: String(a.id), doc: a, sel: true, x: a.username, st: 'ok', name: noOf(a), find: findOf(a), boxLabel: labelOf(a.id), amt: amtOfA(a), cnt: '판 ' + verOf(a), sub: subOf(a),
        acts: '<button type="button" class="btn sm" data-qsubdl="' + Number(a.id) + '" data-qsubver="' + verOf(a) + '" aria-label="' + esc(labelOf(a.id) + ' 고객 제출본 받기') + '">제출본</button>' + open(a),
        // 폰(1023 이하)은 줄 단추가 「⋯」 안으로(kph — 본체 결재 완료 문서와 같은 규칙)
        menuLabel: labelOf(a.id) + ' 견적', menu: [['data-qsubdl="' + Number(a.id) + '" data-qsubver="' + verOf(a) + '"', '고객 제출본 받기', false, 'kph'], ['data-qgo="' + Number(a.id) + '"', '견적 화면 열기', false, 'kph'],
          ['data-qzpdf="' + Number(a.id) + '"', '결재 문서 PDF 다운로드']] });
    });
    going.forEach(function (a) {
      var t0 = a.submitted_at ? Date.parse(a.submitted_at) : NaN;
      rows.push({ id: String(a.id), doc: a, x: a.username, st: 'going', name: noOf(a), find: findOf(a), boxLabel: labelOf(a.id), amt: amtOfA(a), cnt: '판 ' + verOf(a), sub: subOf(a),
        stTxt: '결재 중', stCls: 'warn', st2: isFinite(t0) ? C.md(t0) + ' ' + C.hm(t0) + ' 상신' : '', acts: open(a), menuLabel: labelOf(a.id) + ' 견적',
        menu: [['data-qgo="' + Number(a.id) + '"', '견적 화면 열기', false, 'kph']] });
    });
    return H + C.fin.board('quote', { rows: rows, unit: '건', tool: done.length > 0,
      empty: done.length && !shown.length
        ? C.blank('출력 안 한 견적이 없어요.', '모두 한 번 이상 제출본이나 결재 문서 PDF를 받았어요. 출력 안 한 것만을 다시 누르면 전체가 보여요.', 'stamp')
        : C.blank('아직 결재가 끝난 견적이 없어요.', '결재가 끝나면 여기에 모여요.', 'stamp') }) +
      '<div class="anote">출력은 제출본이나 결재 문서 PDF를 받은 횟수예요. 검토용으로 받은 것은 세지 않아요. 결재선과 출력 기록은 줄 끝 ‘⋯’에 있어요.</div>';
  }
  /** 사내 결재 PDF(2026-12-08) — 보는 사람의 get 답(가려진 글 그대로)으로만 만든다. 고객 제출본 엑셀과 별개. → { bytes, file, expect, res } */
  function pdfEach(id) {
    var a = apprRow(id);
    if (!a) return Promise.reject(new Error('결재 건을 찾지 못했어요'));
    return act({ op: 'get', quote_id: Number(id) }).then(function (g) {
      var d = g.doc || {}, fz = g.frozen || {}, ap = a.steps && a.steps.length ? a : g.approval ? deco(g.approval) : a, who = ap.username || a.username;
      var amt = amtOfA(a), boxes = C.docBoxes(ap, C.nameOf(who), null, who, true), labels = C.boxLabels(ap, true, who);
      var sh = { boxes: boxes, boxLabels: labels };
      var ver = fz.ver ? Number(fz.ver) : Number(d.cur_ver);
      var o = { quote: { no: d.no || '', customer: g.customer || custOf(d), title: d.title || '', qtype: d.qtype ? (QTYPE[d.qtype] || d.qtype) : '', amount: amt, ver: ver, sha256: fz.sha256 || '' },
        approval: { boxes: boxes, boxLabels: labels, docNo: '견적 결재 #' + Number(id) + (ap.status === 'approved' ? '' : ' · 결재 중') },
        review: g.review ? { findings: g.review.findings || [] } : null, marks: g.marks || [], logs: g.logs || [] };
      var done = ap.status === 'approved';
      return C.fillSigns({ sheets: [sh] }).then(C.vx.ensureLibs).then(function (lib) {
        return window.SheetPdf.buildQuote(o, { PDFLib: lib.PDFLib, fontkit: lib.fontkit, fontRegular: lib.fontRegular, fontBold: lib.fontBold });
      }).then(function (res) {
        return { bytes: res.bytes, file: '견적결재_' + C.vx.safeName(d.no || id) + '_판' + ver + (done ? '_결재완료' : '_결재중') + '.pdf', expect: amt, res: res };
      });
    });
  }
  function pdfOne(id, el) {
    if (el) el.disabled = true;
    pdfEach(id).then(function (o) { if (el) el.disabled = false; C.saveBlob(o.bytes, o.file, 'application/pdf'); if (C.prints && C.prints.log) C.prints.log('quote', id, 'pdf'); },
      function (e) { if (el) el.disabled = false; C.toast(errSay(e, '결재 문서 PDF를 만들지 못했어요.'), true); });
  }
  if (C.fin && C.fin.reg) C.fin.reg('quote', { sel: function () { return QFSEL; }, busy: function () { return false; }, unit: '건', each: true, pdf: function (id) { return pdfEach(id); },
    ok: function (id) { var a = apprRow(id); return !!a && a.status === 'approved'; },
    find: { ph: '번호 · 이름 · 건명으로 찾기', tip: '견적번호 · 만든 사람 · 건명 · 고객 일부만 써도 돼요. 여러 개는 띄어 쓰고, Esc로 지워요.', aria: '견적 찾기 — 번호 · 이름 · 건명 · 고객',
      hint: '번호 · 이름 · 건명 · 고객 일부만 써도 돼요.', none: '찾는 견적이 없어요.' } });

  /* ══════════════════ 견적 게시판 q_board(추가 묶음 Task 10 · 2026-12-09) ══════════════════
     결재 끝난 견적(가져온 지난 견적 포함)을 훑어보는 곳 — quote-act board_list(서버가 볼 권한 · 게시판 명단으로 거르고 한 쪽 50줄 · 결재 끝난 때 늦은 것부터).
     표 칸: 번호 · 결재 끝난 날 · 고객 · 건명 · 견적가 · 사업부장(마지막 결재자) · 수주. 1199 이하와 1280 이상에서 오른쪽 칸을 연 동안은 줄마다 카드.
     찾기 글(적는 대로 조금 뒤) · 찾기 조건 칸(결재 끝난 날 · 종류 · 수주 · 고객 — 목록 위에 겹쳐 펼친다). 표 줄 · 요약 줄 · 쪽만 바꿔 그린다(적는 동안 안 움직임).
     줄을 누르면 오른쪽 칸(C.pane): 결재 끝에 굳힌 판 표지 미리보기(preview) · [제출본 받기](download_url submit — 게시판으로만 보는 사람이면 서버가 xlsx_board 로 남긴다)
     · [견적 열기](get — 404 면 게시판으로만 볼 수 있는 견적: 미리보기는 그대로 두고 칸 안 고정 자리에 쉬운 말). 서버가 가린 견적가(•••)는 가린 그대로.
     첫 줄 안내는 서버 scope 가 own 이면 「내가 볼 수 있는 견적만 보여요」를 붙인다. 출력 챙기기(딱지 · PDF)는 결재 끝난 견적 화면(q_fin) 몫이다. */
  var QB0 = { q: '', from: '', to: '', qtype: '', outcome: '', cust: '' };
  var QB = { f: Object.assign({}, QB0), page: 1, rows: null, total: 0, scope: '', err: '', bad: '', seq: 0, busy: false, fopen: false, t: 0,
    byId: {}, cust: {}, only: {}, msg: {}, opening: 0, sub: 0 };
  function qbCount() { var f = QB.f, n = 0; if (f.from || f.to) n++; if (f.qtype) n++; if (f.outcome) n++; if (f.cust) n++; return n; }
  function qbBody() {
    var f = QB.f, b = { op: 'board_list', q: f.q.trim(), page: QB.page };
    if (f.from) b.from = f.from;
    if (f.to) b.to = f.to;
    if (f.qtype) b.qtype = f.qtype;
    if (f.outcome) b.outcome = f.outcome;
    if (f.cust) b.customer_id = Number(f.cust);
    return b;
  }
  function loadBoard() {
    var seq = ++QB.seq, f = QB.f;
    // 거꾸로 된 기간 — 보내지 않는다(서버가 400). 지난 줄을 걷고 요약 줄 고정 자리에 까닭
    if (f.from && f.to && f.from > f.to) { QB.busy = false; QB.bad = '시작일이 끝일보다 늦어요.'; QB.err = ''; QB.rows = []; QB.total = 0; return Promise.resolve(); }
    QB.bad = ''; QB.busy = true;
    return act(qbBody()).then(function (j) {
      if (seq !== QB.seq) return;
      QB.busy = false; QB.err = ''; QB.rows = Array.isArray(j.rows) ? j.rows : []; QB.total = Number(j.total) || 0;
      QB.scope = j.scope === 'board' ? 'board' : 'own';
      QB.rows.forEach(function (r) { QB.byId[String(r.id)] = r; if (r.customer_id && r.customer) QB.cust[r.customer_id] = r.customer; });
      if (!QB.rows.length && QB.page > 1 && QB.total > 0) { QB.page = Math.max(1, Math.ceil(QB.total / 50)); return loadBoard(); }
    }, function (e) {
      if (seq !== QB.seq) return;
      QB.busy = false; QB.err = errSay(e, '견적 게시판을 불러오지 못했어요.'); QB.rows = []; QB.total = 0;
    });
  }
  function wantBoard() { return loadBoard().then(function () { if (C.state().VIEW === 'q_board') paintBoard(); }); }
  function qbPages() { return Math.max(1, Math.ceil((QB.total || 0) / 50)); }
  function qbIntro() { return '결재 끝난 견적을 훑어보는 곳이에요. 출력 챙기기는 결재 끝난 견적에서 해요.' + (QB.scope === 'own' ? ' 내가 볼 수 있는 견적만 보여요.' : ''); }
  function qbSum() {
    if (QB.bad || QB.err) return QB.bad || QB.err;
    var n = qbCount(), qt = QB.f.q.trim(), p = qbPages();
    return (n ? '찾기 조건 ' + n + '개 · ' : '') + (qt ? '‘' + qt + '’ · ' : '') + numText(QB.total || 0) + '건' + (p > 1 ? ' · ' + QB.page + ' / ' + p + '쪽' : '');
  }
  function qbPagerHtml() {
    var p = qbPages();
    if (p <= 1) return '';
    var a = (QB.page - 1) * 50 + 1, b = Math.min(QB.page * 50, QB.total);
    return '<span class="dim">' + numText(a) + '–' + numText(b) + ' / ' + numText(QB.total) + '건</span>' +
      '<button type="button" class="btn sm" data-qbpage="-1"' + (QB.page > 1 ? '' : ' disabled') + '>이전</button>' +
      '<button type="button" class="btn sm" data-qbpage="1"' + (QB.page < p ? '' : ' disabled') + '>다음</button>';
  }
  function qbRowsHtml() {
    var rows = QB.rows || [], sel = C.pane && C.pane.sel ? C.pane.sel('q_board') : '';
    if (!rows.length) {
      if (QB.bad) return '<tr class="qnone"><td colspan="7" class="dim">찾기 조건을 고치면 다시 찾아요.</td></tr>';
      if (QB.err) return '<tr class="qnone"><td colspan="7" class="dim">게시판을 보여 드리지 못했어요. <button type="button" class="btn sm" data-qbreload>다시 불러오기</button></td></tr>';
      var qt = QB.f.q.trim(), nf = qbCount();
      return '<tr class="qnone"><td colspan="7" class="dim">' + (qt ? '‘' + esc(qt) + '’ 찾는 견적이 없어요.' + (nf ? ' 찾기 조건도 함께 걸려 있어요.' : '')
        : nf ? '조건에 맞는 견적이 없어요. 찾기 조건을 바꾸거나 지워 주세요.' : '아직 결재 끝난 견적이 없어요.') + '</td></tr>';
    }
    return rows.map(function (r) {
      var k = String(r.id), on = sel === k, d = ymdOf(r.closed_at);
      return '<tr class="clk' + (on ? ' on' : '') + '" data-pnkey="' + esc(k) + '">' +
        '<td class="lead qno"><button type="button" class="pnopen" aria-controls="pnPane" aria-expanded="' + on + '">' + esc(r.no || '번호 없는 견적') + '</button></td>' +
        '<td class="qbd"><span class="k">결재 끝</span>' + (d ? esc(d) : '<span class="dim">—</span>') + '</td>' +
        '<td class="qc">' + custBtn(Number(r.customer_id) || 0, r.customer) + '</td>' +
        '<td class="qt" title="' + esc(r.title || '') + '">' + esc(r.title || '') + '</td>' +
        '<td class="n qa">' + amtHtml(r.amount) + '</td>' +
        // 가져온 지난 견적은 결재 없이 끝난 것으로 본다(사업부장 없음) — 사업부장 칸에 「가져옴」(설계 §5.2). 카드에서는 「사업부장」 이름표를 빼고 표시만
        '<td class="qp"' + (r.source !== 'import' && r.last_approver ? ' title="' + esc(r.last_approver) + '"' : '') + '>' + (r.source === 'import' ? '<span class="st dim">가져옴</span>'
          : '<span class="k">사업부장</span>' + (r.last_approver ? esc(r.last_approver) : '<span class="dim">—</span>')) + '</td>' +
        '<td class="qo">' + (r.outcome && OUTCOME[r.outcome] ? esc(OUTCOME[r.outcome]) : '<span class="dim">—</span>') + '</td></tr>';
    }).join('');
  }
  function qbFboxHtml() {
    var f = QB.f, cs = {};
    Object.keys(CUST).forEach(function (k) { cs[k] = CUST[k]; });
    Object.keys(QB.cust).forEach(function (k) { if (!cs[k]) cs[k] = QB.cust[k]; });
    var copts = Object.keys(cs).filter(function (k) { return cs[k]; }).map(function (k) { return [String(Number(k)), cs[k]]; }).sort(function (a, b) { return cmpS(a[1], b[1]); });
    return '<div class="qfgrid">' +
      '<div class="qff qffw"><label class="qfl" for="qbFrom">결재 끝난 날</label><div class="qfrow">' +
        '<input class="inp" type="date" id="qbFrom" aria-label="결재 끝난 날 시작" value="' + esc(f.from) + '"><span class="qfsep">~</span>' +
        '<input class="inp" type="date" id="qbTo" aria-label="결재 끝난 날 끝" value="' + esc(f.to) + '"></div></div>' +
      '<div class="qff"><label class="qfl" for="qbType">종류</label><select class="inp" id="qbType">' + optHtml(QTYPE_KEYS.map(function (k) { return [k, QTYPE[k]]; }), f.qtype, '전체') + '</select></div>' +
      '<div class="qff"><label class="qfl" for="qbOutcome">수주</label><select class="inp" id="qbOutcome">' + optHtml([['won', '수주'], ['lost', '실주'], ['hold', '보류'], ['none', '아직 없음']], f.outcome, '전체') + '</select></div>' +
      '<div class="qff"><label class="qfl" for="qbCust">고객</label><select class="inp" id="qbCust">' + optHtml(copts, f.cust, '전체') + '</select></div>' +
      '</div>' +
      '<div class="qffoot"><button type="button" class="btn sm" data-qbclear>조건 지우기</button><button type="button" class="btn sm" data-qbclose>닫기</button></div>';
  }
  function viewBoard() {
    if (DOCS === null) wantList();            // 고객 고르기 칸 이름(quote_customers — 읽어도 되는 표)
    if (QB.rows === null) { if (!QB.busy) wantBoard(); return C.head('견적 게시판', esc(qbIntro())) + C.skeleton(); }
    var nf = qbCount();
    var list = '<div class="qbmain">' +
      '<div class="bar qlbar qbbar"><label class="field">' + ic('search', 14) + '<input id="qbQ" type="search" autocomplete="off" data-fk="qbq" placeholder="번호 · 고객 · 건명" aria-label="게시판 찾기 — 번호 · 고객 · 건명" value="' + esc(QB.f.q) + '"></label>' +
        '<span class="sp"></span>' +
        '<button type="button" class="btn qfbtn" id="qbFBtn" data-fk="qbfbtn" aria-expanded="' + QB.fopen + '" aria-controls="qbFBox">' + ic('list', 14) + '찾기 조건<span class="c">' + (nf || '') + '</span></button></div>' +
      '<div class="qfwrap"><div class="qfbox" id="qbFBox" role="group" aria-label="찾기 조건"' + (QB.fopen ? '' : ' hidden') + '>' + qbFboxHtml() + '</div></div>' +
      '<div class="qfsum' + (QB.bad || QB.err ? ' bad' : '') + '" id="qbSum" role="status" aria-live="polite" title="' + esc(qbSum()) + '">' + esc(qbSum()) + '</div>' +
      '<div class="panel"><div class="scroll"><table id="qbList" class="qbt"><thead><tr><th>번호</th><th>결재 끝난 날</th><th>고객</th><th>건명</th><th class="n">견적가</th><th>사업부장</th><th>수주</th></tr></thead>' +
      '<tbody>' + qbRowsHtml() + '</tbody></table></div></div>' +
      '<div class="qpager" id="qbPager">' + qbPagerHtml() + '</div></div>';
    var body = C.pane && C.pane.wrap ? C.pane.wrap('q_board', list, qbPane, { t: '견적을 고르면 미리보기가 보여요', d: '줄을 누르면 표지 미리보기와 제출본 받기가 여기에 열려요.' }) : list;
    return C.head('견적 게시판', esc(qbIntro())) + body;
  }
  /** 표 줄 · 요약 줄 · 쪽 · 조건 수 · 첫 줄 안내만 바꾼다(찾기 칸 · 조건 칸은 그대로 — 적는 동안 움직이지 않게). 화면이 아직 없으면 통째로. */
  function paintBoard() {
    var tb = $('qbList') && $('qbList').querySelector('tbody');
    if (!tb) { repaint(); return; }
    tb.innerHTML = qbRowsHtml();
    var s = $('qbSum'); if (s) { var t = qbSum(); if (s.textContent !== t) { s.textContent = t; s.title = t; } s.classList.toggle('bad', !!(QB.bad || QB.err)); }
    var p = $('qbPager');
    if (p) {
      var ae = document.activeElement, fp = ae && ae.closest && ae.closest('#qbPager') ? ae.getAttribute('data-qbpage') : null;
      p.innerHTML = qbPagerHtml();
      if (fp) {      // 쪽 단추를 누른 뒤 — 같은 단추(끝 쪽이라 꺼졌으면 켜진 다른 단추)에 초점
        var nb = p.querySelector('[data-qbpage="' + fp + '"]');
        if (!nb || nb.disabled) nb = p.querySelector('button:not([disabled])');
        if (nb) { try { nb.focus({ preventScroll: true }); } catch (e) { } }
      }
    }
    var c = document.querySelector('#qbFBtn .c'); if (c) c.textContent = qbCount() || '';
    var hp = document.querySelector('#inner .phead p'), it = qbIntro(); if (hp && hp.textContent !== it) hp.textContent = it;
  }
  function qbRead() {
    var v = function (id) { var e = $(id); return e ? str(e.value).trim() : ''; };
    if (!$('qbFBox')) return;
    QB.f.from = v('qbFrom'); QB.f.to = v('qbTo'); QB.f.qtype = v('qbType'); QB.f.outcome = v('qbOutcome'); QB.f.cust = v('qbCust');
  }
  function qbApply() {
    clearTimeout(QB.t);
    QB.page = 1;
    var c = document.querySelector('#qbFBtn .c'); if (c) c.textContent = qbCount() || '';
    wantBoard();
  }
  function qbFOpen(on, focusBtn) {
    QB.fopen = !!on;
    var b = $('qbFBox'), t = $('qbFBtn');
    if (b) b.hidden = !QB.fopen;
    if (t) t.setAttribute('aria-expanded', QB.fopen ? 'true' : 'false');
    if (QB.fopen) { var f = $('qbFrom'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) { } } }
    else if (focusBtn && t) { try { t.focus({ preventScroll: true }); } catch (e) { } }
  }
  function qbClear() {
    QB.f = Object.assign({}, QB0, { q: QB.f.q });
    var box = $('qbFBox');
    if (box) { box.innerHTML = qbFboxHtml(); var cb = box.querySelector('[data-qbclear]'); if (cb) { try { cb.focus({ preventScroll: true }); } catch (e) { } } }
    qbApply();
  }
  /** 오른쪽 칸 — 굳힌 판 표지 · [제출본 받기] · [견적 열기] · 칸 안 고정 글 자리(#qbPSt).
   *  가져온 지난 견적도 굳힌 판 1 이 있다(quote_import 가 quote_frozen 판 1 을 넣는다) — 서버 download_url 이 결재 끝 · 굳힌 판이면 제출용을 준다. 판이 없을 때만 단추를 뺀다. */
  function qbPane(k) {
    var r = QB.byId[str(k)];
    if (!r) return null;
    var id = Number(r.id), ver = Number(r.ver) || 0, pk = id + ':' + ver, P = ver ? PV[pk] : null;
    if (ver && (!P || (!P.d && !P.err))) loadPv(pk);
    var st = !ver ? 'nover' : P && P.d ? 'ok' : P && P.err ? 'err' : 'wait';
    var body = st === 'ok' ? coverHtml(P.d) : st === 'err' ? '<p class="qpvnone">' + esc(P.err) + '</p>'
      : st === 'nover' ? '<p class="qpvnone">올린 판이 없어 미리볼 표지가 없어요.</p>' : '<p class="dim qpvnone">표지를 불러오는 중이에요…</p>';
    // 목록 카드는 건명 · 고객을 한 줄로 자른다 — 칸 맨 위에 다 보이게(줄바꿈 · 손을 안 올려도 · 견적 열기가 안 되는 사람도). 표지(.qpvh)와 같은 칸 폭이라 이름표 · 값이 한 세로줄
    var cd = ymdOf(r.closed_at);
    var meta = '<dl class="qbpvmeta">' + kvHtml('건명', r.title) + kvHtml('고객', r.customer) +
      kvHtml('사업부장', r.source === 'import' ? '가져온 견적이라 없어요' : r.last_approver) + kvHtml('결재 끝', cd) + '</dl>';
    var m = QB.msg[id] || { t: '', bad: false }, only = !!QB.only[id], sub = !!ver;
    return { title: str(r.no || '견적 ' + id), sub: [r.title, r.customer].filter(Boolean).join(' · '), body: meta + body,
      sig: k + ':' + st + ':' + (only ? 1 : 0) + ':' + m.t + ':' + meta,
      foot: '<div class="qnst' + (m.bad ? ' bad' : '') + '" id="qbPSt" role="status" aria-live="polite" title="' + esc(m.t) + '">' + esc(m.t) + '</div>' +
        (sub ? '<button type="button" class="btn sm" id="qbSub" data-qbsub="' + id + '" data-qbver="' + ver + '">' + ic('dl', 13) + '제출본 받기</button>' : '') +
        '<button type="button" class="btn sm" id="qbOpen" data-qbopen="' + id + '"' + (only ? ' disabled' : '') + '>' + ic('eye', 13) + '견적 열기</button>' };
  }
  /** 칸이 아직 그 견적이면 칸 안 고정 자리에 글(높이 그대로) */
  function qbSay(id, t, bad) {
    QB.msg[id] = { t: t, bad: !!bad };
    var P = $('pnPane');
    if (P && P.getAttribute('data-pkey') === String(id)) slotSay('qbPSt', t, bad);
  }
  /** [제출본 받기] — 결재 끝에 굳힌 판(서버가 다시 본다). 받은 기록은 서버가 남긴다(게시판으로만 보는 사람이면 출력으로 세지 않는 xlsx_board) */
  function qbSubmit(id, ver) {
    if (QB.sub) return;
    QB.sub = id;
    if ((QB.msg[id] || {}).bad) qbSay(id, '', false);
    act({ op: 'download_url', quote_id: id, ver: ver, purpose: 'submit' }).then(function (j) {
      QB.sub = 0;
      var a = document.createElement('a'); a.href = j.url; a.rel = 'noopener'; a.download = '';
      document.body.appendChild(a); a.click(); a.remove();
      if (C.prints && C.prints.drop) C.prints.drop('quote', id);
    }, function (e) { QB.sub = 0; qbSay(id, errSay(e, '고객 제출본을 받지 못했어요.'), true); });
  }
  /** [견적 열기] — get 이 되면 견적 화면으로. 404 면 게시판으로만 볼 수 있는 견적: 단추를 끄고 미리보기는 그대로(초점은 칸 제목으로) */
  function qbOpen(id) {
    if (QB.opening || QB.only[id]) return;
    QB.opening = id;
    act({ op: 'get', quote_id: id }).then(function (j) {
      QB.opening = 0;
      DOCD[id] = { d: j, err: '', p: null }; syncDoc(j);
      if (C.state().VIEW === 'q_board') openDoc(id);
    }, function (e) {
      QB.opening = 0;
      var gone = !!e && e.status === 404;
      if (gone) QB.only[id] = true;
      var P = $('pnPane'), b = $('qbOpen'), here = !!P && P.getAttribute('data-pkey') === String(id), had = here && !!b && document.activeElement === b;
      if (here && b && gone) b.disabled = true;
      qbSay(id, gone ? '이 견적은 게시판에서 미리보기만 볼 수 있어요.' : errSay(e, '견적을 열지 못했어요.'), !gone);
      if (had && gone) { var t = $('pnT'); if (t) { try { t.focus({ preventScroll: true }); } catch (e2) { } } }
    });
  }

  /* ══════════════════ 사건 ══════════════════ */
  document.addEventListener('click', function (e) {
    if (!onQ() && !e.target.closest('#qnGo')) return;
    var el;
    // Task 12 — 창 단추(창은 #panel 안이라 화면과 상관없이) · 단가표 · 결재 끝 줄 · 질의 기록 · 결재 끝난 견적
    if (e.target.closest('#qpGo')) { savePrice(); return; }
    if (e.target.closest('#qlGo')) { saveLog(); return; }
    if (e.target.closest('#qoGo')) { saveOutcome(); return; }
    if ((el = e.target.closest('[data-qphist]'))) { togglePriceHist(+el.getAttribute('data-qphist')); return; }
    if ((el = e.target.closest('[data-qpedit]'))) { openPriceEdit(+el.getAttribute('data-qpedit')); return; }
    if (e.target.closest('[data-qpreload]')) { wantPrice(); return; }
    if (e.target.closest('#qLogAdd')) { openLog(); return; }
    if (e.target.closest('#qSubDl')) { var gs = curG(); if (gs) downloadSubmit(gs.doc.id, frozenVer(gs)); return; }
    if ((el = e.target.closest('[data-qout]'))) { if (!el.disabled) openOutcome(el.getAttribute('data-qout')); return; }
    if (e.target.closest('#qCopy')) { openCopy(); return; }
    if (e.target.closest('#qcGo')) { copyNew(); return; }
    if ((el = e.target.closest('[data-qlatt]'))) { downloadLogAttach(+el.getAttribute('data-qlatt'), el); return; }
    if ((el = e.target.closest('[data-qgo]'))) { var dm = el.closest('details.kmenu'); if (dm) dm.open = false; openDoc(+el.getAttribute('data-qgo')); return; }
    if ((el = e.target.closest('[data-qzpdf]'))) { var dm3 = el.closest('details.kmenu'); if (dm3) dm3.open = false; pdfOne(+el.getAttribute('data-qzpdf'), null); return; }
    if ((el = e.target.closest('[data-qsubdl]'))) { var dm2 = el.closest('details.kmenu'); if (dm2) dm2.open = false; downloadSubmit(+el.getAttribute('data-qsubdl'), +el.getAttribute('data-qsubver')); return; }
    if ((el = e.target.closest('[data-qtab]'))) {
      var tk = el.getAttribute('data-qtab'); TAB = tk === 'dept' || (tk === 'all' && admTab()) ? tk : 'mine';
      Array.prototype.forEach.call(document.querySelectorAll('[data-qtab]'), function (b) {
        var on = b.getAttribute('data-qtab') === TAB; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      PAGE = 1; wantRows(); return;
    }
    // Task 12-2 — 고객 이름(목록 · 한 건 머리) · 미리보기 · 탭 · 찾기 조건 · 목록 받기 · 쪽
    if ((el = e.target.closest('[data-qcust]'))) { openCust(+el.getAttribute('data-qcust')); return; }
    // 추가 묶음 Task 10 — 견적 게시판(찾기 조건 · 쪽 · 오른쪽 칸 단추) · 고객 카드 쟁점(고치기 · 더하기 · 풀린 쟁점 펼치기)
    if (e.target.closest('#qbFBtn')) { qbFOpen(!QB.fopen, false); return; }
    if (e.target.closest('[data-qbclose]')) { qbFOpen(false, true); return; }
    if (e.target.closest('[data-qbclear]')) { qbClear(); return; }
    if (e.target.closest('[data-qbreload]')) { wantBoard(); return; }
    if ((el = e.target.closest('[data-qbpage]'))) { var bp = QB.page + Number(el.getAttribute('data-qbpage')); if (!el.disabled && bp >= 1 && bp <= qbPages()) { QB.page = bp; wantBoard(); } return; }
    if ((el = e.target.closest('[data-qbsub]'))) { if (!el.disabled) qbSubmit(+el.getAttribute('data-qbsub'), +el.getAttribute('data-qbver')); return; }
    if ((el = e.target.closest('[data-qbopen]'))) { if (!el.disabled) qbOpen(+el.getAttribute('data-qbopen')); return; }
    if ((el = e.target.closest('[data-qciedit]'))) { openCiEdit(+el.getAttribute('data-qciedit')); return; }
    if (e.target.closest('#qCiAdd')) { openCiAdd(); return; }
    if (e.target.closest('#qCiDoneBtn')) { toggleCiDone(); return; }
    if (e.target.closest('[data-qciretry]')) { if (CUSTID) loadIssues(CUSTID); return; }
    if (e.target.closest('#qIssRetry')) { retryIssues(); return; }
    if (e.target.closest('#qceGo')) { saveCiEdit(); return; }
    if (e.target.closest('#qcaGo')) { saveCiAdd(); return; }
    if ((el = e.target.closest('[data-qprev]'))) { if (C.pane && C.pane.open) C.pane.open(el.getAttribute('data-pnkey'), e.detail === 0 ? 'key' : 'mouse'); return; }
    if ((el = e.target.closest('[data-qdtab]'))) { if (el.getAttribute('data-qdtab') !== DTAB) setDTab(el.getAttribute('data-qdtab')); return; }
    if (e.target.closest('[data-qtlretry]')) { if (CUR) wantTl(CUR); return; }
    if (e.target.closest('[data-qcretry]')) { if (CUSTID) { CUSTD[CUSTID] = null; repaint(); } return; }
    if (e.target.closest('#qFBtn')) { setFOpen(!FOPEN, false); return; }
    if (e.target.closest('[data-qfclose]')) { setFOpen(false, true); return; }
    if (e.target.closest('[data-qfclear]')) { clearFilter(); return; }
    if (e.target.closest('#qXls')) { exportList(); return; }
    if ((el = e.target.closest('[data-qpage]'))) { var np = PAGE + Number(el.getAttribute('data-qpage')); if (np >= 1 && np <= pagesOf()) { PAGE = np; wantRows(); } return; }
    if ((el = e.target.closest('tr[data-qopen]'))) { openDoc(+el.getAttribute('data-qopen')); return; }
    if (e.target.closest('#qNew')) { openNew(); return; }
    if (e.target.closest('#qnGo')) { createNew(); return; }
    if (e.target.closest('[data-qreload]')) { wantList(); wantRows(); return; }
    if (e.target.closest('[data-qretry]')) { if (CUR) { DOCD[CUR] = null; repaint(); } return; }
    if (e.target.closest('#qUp')) { var f = $('qUpFile'); if (f && !f.disabled) { f.value = ''; f.click(); } return; }
    if ((el = e.target.closest('[data-qdl]'))) { download(el.getAttribute('data-qdl')); return; }
    if (e.target.closest('#qCmp')) { compare(); return; }
    if ((el = e.target.closest('[data-qmark]'))) { var c = el.closest('.qf'); if (c && !el.disabled) pick(c.getAttribute('data-fid'), el.getAttribute('data-qmark')); return; }
    // 추가 묶음 Task 8 — 쟁점 선택 · 풀림으로 표시 · 질의 창 쟁점 칸 펼치기
    if ((el = e.target.closest('[data-qic]'))) { var qi = el.closest('.qi'); if (qi && !el.disabled && el.getAttribute('aria-disabled') !== 'true') icPick(+qi.getAttribute('data-iid'), el.getAttribute('data-qic')); return; }
    if ((el = e.target.closest('[data-qres]'))) { if (!el.disabled) markResolved(+el.getAttribute('data-qres'), el); return; }
    if (e.target.closest('#qlIssBtn')) { toggleLogIssue(); return; }
    // 추가 묶음 Task 9 — 견준 견적 펼치기 · 빼기 · 되돌리기 · 더하기 창 · 결재 전에 볼 것 [자세히]
    if (e.target.closest('#qPastBtn')) { togglePast(); return; }
    if ((el = e.target.closest('[data-qpx]'))) { if (!el.disabled && el.getAttribute('aria-disabled') !== 'true') refSet(+el.getAttribute('data-qpx'), el.getAttribute('data-qpm'), el); return; }
    if (e.target.closest('#qPastAdd')) { openRefAdd(); return; }
    if (e.target.closest('#qrsGo')) { rsAdd(); return; }
    if (e.target.closest('#qBrMore')) {
      var rh = $('qRvH'); if (rh) { rh.scrollIntoView({ block: 'start', behavior: 'auto' }); try { rh.focus({ preventScroll: true }); } catch (e2) { rh.focus(); } }
      return;
    }
    if (e.target.closest('#qRvBtn')) { runReview(); return; }
    if (e.target.closest('#qSubmit')) { if (!$('qSubmit').disabled) C.openSubmit('quote'); return; }
    if (e.target.closest('#qGoInbox')) { if (C.openInboxDoc) C.openInboxDoc('quote', CUR); else C.go('inbox'); return; }   // 알림으로 온 결재자 — 결재함에 이 견적을 열어 둔다
    if (e.target.closest('#qBack')) { C.go('q_list'); return; }
  });
  document.addEventListener('keydown', function (e) {
    // 찾기 조건 칸 — Esc 로 접고 초점은 찾기 조건 단추로
    if (e.key === 'Escape' && FOPEN && onQ() && e.target.closest && e.target.closest('#qFBox,#qFBtn')) { e.preventDefault(); setFOpen(false, true); return; }
    if (e.key === 'Escape' && QB.fopen && onQ() && e.target.closest && e.target.closest('#qbFBox,#qbFBtn')) { e.preventDefault(); qbFOpen(false, true); return; }
    if (!onQ() || (e.key !== 'Enter' && e.key !== ' ')) return;
    var tr = e.target.closest && e.target.closest('tr[data-qopen]');
    if (tr && e.target === tr) { e.preventDefault(); openDoc(+tr.getAttribute('data-qopen')); }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    // 글자 찾기 — 적는 대로 조금 뒤 서버 list(표 줄 · 요약 줄만 바뀐다)
    if (t.id === 'qQ') { F.q = t.value; clearTimeout(FQ_T); FQ_T = setTimeout(applyFilter, 250); return; }
    if (t.id === 'qbQ') { QB.f.q = t.value; clearTimeout(QB.t); QB.t = setTimeout(qbApply, 250); return; }     // 견적 게시판 찾기(표 줄 · 요약 줄만 바뀐다)
    // 견줄 견적 더하기 창 찾기 — 적는 대로 조금 뒤 board_list(목록 자리 높이 그대로)
    if (t.id === 'qrsQ') { if (RS) { RS.q = t.value.trim(); clearTimeout(RS.t); RS.t = setTimeout(function () { rsFind(); }, 250); } return; }
    if (t.id === 'qfMin' || t.id === 'qfMax') { fmtAmount(t); readFilter(); clearTimeout(FA_T); FA_T = setTimeout(applyFilter, 400); return; }
    if (t.classList && t.classList.contains('qreason')) { var c = t.closest('.qf'); if (c) reasonInput(c.getAttribute('data-fid'), t.value); return; }
    if (t.classList && t.classList.contains('qireason')) { var qi = t.closest('.qi'); if (qi) icReason(+qi.getAttribute('data-iid'), t.value); return; }
    // 창 칸을 고치면 지난 안내 글만 지운다(고정 자리 — 높이 그대로)
    var slot = t.id === 'qpVal' || t.id === 'qpWhy' ? 'qpSt' : t.id === 'qlSum' || t.id === 'qlAt' ? 'qlSt' : t.id === 'qoNote' ? 'qoSt' : t.id === 'qlTopic' || t.id === 'qlIbody' ? 'qlISt'
      : t.id === 'qceTopic' || t.id === 'qceBody' ? 'qceMsg' : t.id === 'qcaTopic' || t.id === 'qcaBody' ? 'qcaMsg' : '';
    if (slot) { var s = $(slot); if (s && /\bbad\b/.test(s.className) && s.textContent) slotSay(slot, '', false); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'qUpFile') { var f = t.files && t.files[0]; if (f) upload(f); return; }
    if (t.name === 'qrsPick') { if (RS && t.checked) { RS.sel = +t.value; var go = $('qrsGo'); if (go) go.disabled = RS.busy || RS.gone; if (!RS.gone) slotSay('qrsSt', '', false); } return; }
    if (/^qf(On|From|To|Type|Status|Outcome)$/.test(t.id || '')) { readFilter(); applyFilter(); return; }
    if (/^qb(From|To|Type|Outcome|Cust)$/.test(t.id || '')) { qbRead(); qbApply(); return; }
    if (t.hasAttribute && t.hasAttribute('data-qcmp')) {
      CMP[t.getAttribute('data-qcmp')] = !!t.checked;
      var n = Object.keys(CMP).filter(function (k) { return CMP[k]; }).length, b = $('qCmp'); if (b) b.disabled = n !== 2;
    }
  });
  // 칸을 떠나면 기다리던 사유를 바로 저장(조금 뒤 저장을 기다리지 않는다) · 탭을 떠날 때도
  document.addEventListener('focusout', function (e) {
    if (e.target.classList && e.target.classList.contains('qreason')) flushSaves();
    if (e.target.classList && e.target.classList.contains('qireason')) icFlush();
  });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { flushSaves(); icFlush(); } });
  if (C.holdReload) C.holdReload(function () { return !!UP_BUSY || !!RV_BUSY || NEW_BUSY || XLS_BUSY || pendingSaves() || icPending() || !!LOG_BUSY || !!COPY_BUSY || !!(PE && PE.busy) || !!(OC && OC.busy) || PAST_N > 0 || Object.keys(PAST_BUSY).length > 0 || !!(RS && RS.busy) || !!(CE && CE.busy) || !!(CA && CA.busy); });
  // 고객 카드 견적가 흐름 — 창 크기가 바뀌면 칸 폭을 다시 재 그린다(칸 높이는 고정)
  window.addEventListener('resize', function () { if (C.state().VIEW !== 'q_customer') return; clearTimeout(TW_T); TW_T = setTimeout(trendFit, 120); });
  // 견적 게시판 — 창 크기가 바뀌어도(1280 · 1200 을 넘나들어 오른쪽 칸이 옆 ↔ 위로 바뀌어도) 고른 줄이 화면 안에 있게.
  //   카드 꼴은 폭과 상관없이 같아 보통은 그대로다 — 벗어났을 때만 가장 가까운 자리로(위 고정 머리 줄 아래)
  //   높이만 바뀌는 것(폰 주소창 · 화면 자판 · 창 아래 끝 끌기)에는 안 움직인다 — 폭이 바뀔 때만. 찾기 칸 등에 적는 중(초점)이면 그대로 둔다
  var QB_RT = 0, QB_RW = window.innerWidth;
  window.addEventListener('resize', function () { var w = window.innerWidth; if (w === QB_RW) return; QB_RW = w; if (C.state().VIEW !== 'q_board') return; clearTimeout(QB_RT); QB_RT = setTimeout(qbKeepSel, 150); });
  function qbKeepSel() {
    var ae = document.activeElement; if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    var k = C.pane && C.pane.sel ? C.pane.sel('q_board') : ''; if (!k || C.state().VIEW !== 'q_board') return;
    var tr = document.querySelector('#qbList tbody tr[data-pnkey="' + String(k).replace(/"/g, '') + '"]'); if (!tr) return;
    var hd = document.querySelector('header.top'), top = hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0, r = tr.getBoundingClientRect();
    if (r.top < top || r.bottom > window.innerHeight) { try { tr.scrollIntoView({ block: 'nearest' }); } catch (e) { } }
  }
  /* 「시스템 선택」 — 견적 갈래(본체 paintNavMode 가 body 에 mode-q 를 둔다 · q_ 화면과 그 갈래에서 연 결재함 등)에서는 견적 카드가 있는 관제 포털(index.html)로,
     다른 갈래에서는 처음 글(업무 결재 포털 work.html) 그대로. body 의 갈래 이름이 바뀔 때마다 맞춘다(고침 1 — 작업 12 검토) */
  var NAVBACK0 = null;
  function paintNavBack() {
    var a = document.querySelector('#navSys .navback'); if (!a) return;
    if (NAVBACK0 === null) NAVBACK0 = a.getAttribute('href') || 'work.html';
    var want = document.body.classList.contains('mode-q') ? 'index.html' : NAVBACK0;
    if (a.getAttribute('href') !== want) a.setAttribute('href', want);
  }
  if (window.MutationObserver && document.body) new MutationObserver(paintNavBack).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  paintNavBack();

  function openDoc(id) {
    if (!id) return;
    if (id !== CUR) { CUR = id; CMP = {}; DTAB = 'doc'; }
    C.go('q_doc');
  }

  /* ══════════════════ 결재 종류 quote — 본체(상신 창 · 결재함)에 주는 것 ══════════════════ */
  var K = {
    tag: '견적', mode: 'q',
    noCycle: true,              // 기간이 없다 — 결재함 「그 밖의 건」을 보는 기간으로 거르지 않는다
    /** 결재함에 섞는 줄(inboxRow — 가져온 건 · 끝난 지 30일 지난 건은 뺀다) */
    rows: function () { return (QAPPR || []).filter(inboxRow); },
    /** 「지난번 결재선 불러오기」가 찾는 줄 — 오래된 결재 끝 견적의 결재선도 쓴다(가져온 건은 결재선이 없다) */
    lineRows: function () { return (QAPPR || []).filter(function (a) { return !imported(a); }); },
    /** 지금 상신할 견적(한 건 화면)의 결재 줄 — 없으면 null. 본체가 「이미 상신했어요」를 막고 반려 · 회수 결재선을 불러온다. */
    mine: function () { var g = curG(); return g ? apprRow(g.doc.id) : null; },
    /** 넣다 만 결재선 · 의견 열쇠 — 견적마다 따로 */
    draftTag: function () { return CUR ? 'q' + CUR : ''; },
    /** 상신 본문에 더할 칸 — 서버(approval-act/quote.ts)가 지금 판 · 검토 · 처리를 다시 본다 */
    submitExtra: function () {
      var g = curG();
      return g ? { quote_id: Number(g.doc.id), ver: Number(g.doc.cur_ver), review_id: g.review ? Number(g.review.id) : null } : null;
    },
    submitHead: function () {
      var g = curG(), d = g ? g.doc : null, warn = [];
      if (!d) return { title: '견적 상신', sub: '', warn: ['견적을 다시 열어 주세요.'] };
      var cs = barState(g);
      if (!cs.sub && cs.why) warn.push(cs.why);
      return { title: (d.no ? d.no + ' ' : '') + '견적 상신', sub: [g.customer || custOf(d), d.title, d.amount != null ? QV.won(d.amount) : '', '판 ' + d.cur_ver].filter(Boolean).join(' · '), warn: warn };
    },
    rangeHi: function () { return 0; },          // 기간이 없다 — 「기간이 끝나지 않았어요」를 묻지 않는다
    beforeSubmit: function () {
      var g = curG(), s = barState(g);
      if (!g || !s.sub) { C.closePanel(); C.toast(endDot(s.why || '견적을 다시 열어 주세요'), true); return Promise.resolve({ blocked: true }); }
      return Promise.resolve(null);
    },
    canFix: function () { return false; },      // 고치기는 견적 화면에서(결재함 「수정 후 다시 상신」은 없다)
    lockText: '상신한 뒤에 새 판을 올리거나 처리를 바꾸려면 먼저 회수해야 해요.',
    withdrawText: '새 판을 올리고 검토를 다시 받을 수 있게',
    cycName: function (a) { return labelOf(a && a.id) + ' · 견적'; },
    cycLabel: function (a) { return labelOf(a && a.id); },
    docShort: function (a) { return labelOf(a && a.id); },
    /** 결재함 기간 칸 — 번호 · 긴 이름 · 건명 */
    perText: function (a) { var d = docRow(a && a.id); return { t: d ? d.no : '견적', long: labelOf(a && a.id), sub: d ? d.title : '' }; },
    /** 결재함 금액 칸 · 문서 칸 이름 — 견적가(요약 amount, 없으면 목록의 견적가) */
    amountOf: function (a) { var s = (a && a.snapshot) || {}, d = docRow(a && a.id), v = s.amount != null ? s.amount : d ? d.amount : null; return v != null ? QV.won(v) : ''; },
    amountLabel: '견적가',
    sumLine: function (a) { var s = (a && a.snapshot) || {}, d = docRow(a && a.id), v = s.amount != null ? s.amount : d ? d.amount : null; return v != null ? QV.won(v) : ''; },
    /** 결재함 문서 칸 · 결재 창 몫 — 결재 중 · 결재 끝(상신한 건)이면 「결재 전에 볼 것」 상자(abrief — 본체가 문서 칸에서 briefHead 제목 아래에 둔다), 아니면 견적 화면 단추.
     *  받는 중이면 본체 약속 글 「검증 결과를 불러오는 중」(본체가 그 자리를 높이 고정 뼈대로 그린다 — 받으면 한 번에 바뀐다). [자세히] = 견적 화면 */
    extra: function (a) {
      if (!a) return '';
      var id = Number(a.id);
      if (!brOk(a)) return '<div class="aext"><span style="flex:1"></span><a class="btn sm" href="#/q_doc/' + id + '">' + ic('eye', 13) + '견적 화면 열기</a></div>';
      var g = brData(a), B = BRF[brKey(a)];
      if (!g && !(B && B.err && !B.p)) return '<div class="abrief qbrief"><p class="qbrsum none">검증 결과를 불러오는 중…</p></div>';
      return '<div class="abrief qbrief"><div class="qbr">' + brBody(a, g, B && B.err) + '</div>' +
        '<div class="qbrft"><a class="btn sm" href="#/q_doc/' + id + '" title="견적 화면에서 지적 · 판 · 질의 기록을 모두 봐요">' + ic('eye', 13) + '자세히</a></div></div>';
    },
    briefHead: '결재 전에 볼 것',
    wantSummaries: wantBriefs,
    reload: function () {
      if (UPMSG.id === CUR) UPMSG = { id: 0, t: '', cls: '' };     // 상신 · 결재 뒤 — 올리기 끝 안내(지난 일)는 걷는다
      return loadList().then(function () { if (CUR) return loadDoc(CUR); });
    },
    onSubmitFail: function () {
      if (CUR) loadDoc(CUR).then(function () { if (onDoc(CUR) && !$('panel').classList.contains('open')) repaint(); else paintBar(); });
    }
  };

  return {
    views: { q_list: viewList, q_doc: viewDoc, q_new: viewList, q_price: viewPrice, q_fin: viewFin, q_customer: viewCust, q_board: viewBoard },
    kinds: { quote: K },
    tails: {
      q_list: { get: function () { return ''; }, set: function () { } },
      q_new: { get: function () { return ''; }, set: function () { } },
      q_price: { get: function () { return ''; }, set: function () { } },
      q_fin: { get: function () { return ''; }, set: function () { } },
      q_board: { get: function () { return ''; }, set: function () { } },
      q_customer: { get: function () { return CUSTID ? String(CUSTID) : ''; }, set: function (t) { CUSTID = Number(t) || 0; } },
      q_doc: { get: function () { return CUR ? String(CUR) : ''; }, set: function (t) { var n = Number(t) || 0; if (n !== CUR) { CUR = n; CMP = {}; } } }
    },
    load: function (soft, opt) {
      if (opt && opt.silent) return null;
      var S = C.state();
      if (!S.ME) return null;
      return loadList().then(function () {
        if (CUR && S.VIEW === 'q_doc' && !hold()) return loadDoc(CUR);
        if (S.VIEW === 'q_price' && !hold()) return loadPrice();
        if (S.VIEW === 'q_list' && !hold() && LQ.rows !== null) return loadRows();
        if (S.VIEW === 'q_customer' && CUSTID && !hold()) return loadCust(CUSTID);
        if (S.VIEW === 'q_board' && !hold() && QB.rows !== null) return loadBoard();
      });
    },
    onGo: function (v) {
      if (v === 'q_list' || v === 'q_new') { wantList(); if (LQ.rows !== null) wantRows(); if (DEPT_N !== null) loadDeptN(); }   // 찾기 조건은 그대로 둔다(나중에 찾아보기)
      if (v === 'q_customer' && CUSTID && CUSTD[CUSTID] && CUSTD[CUSTID].d) wantCust(CUSTID);
      if (v === 'q_price' && PRICE) wantPrice();         // 처음이면 그리기가 받는다 · 받아 둔 것이 있으면 보이며 새로 받는다
      if (v === 'q_fin') wantList();
      if (v === 'q_board') { wantList(); if (QB.rows !== null) wantBoard(); }   // 찾기 조건 · 쪽은 그대로 두고 새로 받는다
      if (v === 'q_doc' && CUR) { if (DOCD[CUR] && DOCD[CUR].d) wantDoc(CUR); }
      if (v === 'q_new') { NEW_OPENED = false; setTimeout(function () { if (C.state().VIEW === 'q_new' && !NEW_OPENED) { NEW_OPENED = true; openNew(); } }, 0); }
    },
    dirty: function () {
      var t = $('qnTitle'), c = $('qnCust');
      // 단가 고치기 · 질의 기록 · 수주 결과 창 — 적어 둔 글이 있거나 보내는 중이면 묻는다
      if ($('qpWhy')) return !!(PE && PE.busy) || !!str($('qpWhy').value).trim() || (!!PE && str(($('qpVal') || {}).value).trim() !== PE.v0);
      if ($('qlSum')) {
        var lf = $('qlFile'), lt = $('qlTopic'), lb = $('qlIbody');
        // 기록만 남은 뒤(쟁점만 다시 남기는 중)는 쟁점 칸 글만 본다 — 남은 기록 글로 묻지 않는다
        if (LOGI && LOGI.logId != null) return !!LOG_BUSY || !!(lt && str(lt.value).trim()) || !!(lb && str(lb.value).trim());
        return !!LOG_BUSY || !!str($('qlSum').value).trim() || !!(lf && lf.files && lf.files.length) || !!(lt && str(lt.value).trim()) || !!(lb && str(lb.value).trim());
      }
      // 쟁점 고치기 · 더하기 창(고객 카드) — 바꾼 칸이 있거나 보내는 중이면 묻는다
      if ($('qceGo')) {
        if (CE && CE.busy) return true;
        var et = $('qceTopic'), eb = $('qceBody'), es = $('qceSt');
        return !!CE && ((!!et && !et.readOnly && str(et.value).trim() !== CE.t0.trim()) || (!!eb && !eb.readOnly && str(eb.value).trim() !== CE.b0.trim()) || (!!es && es.value !== CE.s0));
      }
      if ($('qcaGo')) return !!(CA && CA.busy) || !!str(($('qcaTopic') || {}).value).trim() || !!str(($('qcaBody') || {}).value).trim();
      if ($('qoNote')) return !!(OC && OC.busy) || (!!str($('qoNote').value).trim() && !!OC && str($('qoNote').value).trim() !== str((curG() || { doc: {} }).doc.outcome_note || ''));
      if (!t) return false;                     // 새 견적 창이 아니면 묻지 않는다(올리는 중이어도 다른 창은 그대로 닫힌다)
      if (NEW_BUSY) return true;
      return !!((t && str(t.value).trim()) || (c && str(c.value).trim()));
    }
  };
});
