# vendor/

여기 있는 것은 우리가 쓴 코드가 아니다. **바꾸지 말 것.**

## pdf.js 4.10.38 (Mozilla · Apache-2.0)

- `pdf.min.mjs` · `pdf.worker.min.mjs` (ESM — `import()` 로 부른다) — **legacy 판**(2026-12-23 부터). 라이선스 글은 두 파일 맨 위에 있다(안에 든 core-js 3.39.0 은 MIT)
- 받은 곳: npm `pdfjs-dist@4.10.38` 꾸러미의 `legacy/build/`(꾸러미 sha1 `3ee698003790dc266cc8b55c0e662ccb9ae18f53`)
  - `pdf.min.mjs` 398,237 바이트 · sha256 `44ec6f011027ee77791386b66c14876a5fc29e20bf0433c07c6726fff7212b72`
  - `pdf.worker.min.mjs` 1,417,586 바이트 · sha256 `bd88805178a26c729db8c0107a5b630cb900ec070f4d8c7529a3e45530afd41d`
- 왜 legacy 인가: 보통 판은 `Promise.withResolvers`(iOS 17.4 부터 있음)를 써서, 그보다 옛 아이폰에서는 PDF 영수증이 하나도 안 올라가고 결재 문서 미리보기도 안 보였다.
  legacy 판은 iOS 16.4 부터 된다(그 아래는 문법이 달라 안 된다). 그린 결과는 점 하나까지 같고, 파일을 열 때 0.03초쯤 더 걸린다. **판을 올릴 때도 legacy 파일을 받을 것** — 시험 `test/harness/plans/old-iphone.mjs`
- 그 전 파일(보통 판)을 받은 곳: https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/
- 받은 날: 2026-09-16 (3.11.174 → 4.10.38: CVE-2024-4367 — 악성 PDF 의 폰트로 JS 가 실행되는 취약점, 4.2.67 에서 수정. 그와 별개로 getDocument 에 isEvalSupported:false 를 늘 준다)

### 왜 CDN 을 안 쓰고 여기에 두나

증빙 스캔본(PDF)을 브라우저에서 이미지로 바꾸는 데 쓴다. 처음에는 cdnjs 에서
바로 불렀는데, **워커가 교차출처라 브라우저가 Worker 생성을 막고** pdf.js 가
메인 스레드 폴백으로 넘어가면서 화면이 통째로 멈췄다(타이머도 안 돌았다).
워커를 같은 출처에서 주면 그 문제가 없다.

영수증은 결재 서류에 <img> 로 그대로 박히므로, PDF 를 그대로 두면 그 자리가
빈다. 그래서 올리는 시점에 장마다 JPEG 로 바꿔서 저장한다.

### 올릴 때 같이 가야 하는 것

driving.html 은 `vendor/pdf.min.mjs` 를 필요할 때만 `import()` 한다. 배포 저장소
(atecmobility)에도 `vendor/` 를 통째로 올려야 한다.

## SheetJS CE 0.20.3 (SheetJS LLC · Apache-2.0)

- `xlsx.full.min.js` (UMD — 브라우저는 `window.XLSX`, Node 는 `require`) · 라이선스 원문 `LICENSE-SheetJS.txt`
- 받은 곳: https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js
- 받은 날: 2026-10-08 · sha256 `cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41`
- 쓰는 곳: 법인카드 지출결의 「ERP 엑셀 올리기」(drv-card.js 가 창을 열 때만 싣는다 — 약 1MB) · 웹 시험(web/test).
- 왜 cdnjs 판(0.18.5)이 아닌가: 0.18.5 에는 엑셀 파일을 읽을 때의 프로토타입 오염(CVE-2023-30533)과
  ReDoS(CVE-2024-22363)가 남아 있다. 직원이 올리는 파일을 읽는 데 쓰므로 고친 판을 둔다.
- 우리 `xlsx.js`(`window.Xlsx`, 소문자 lsx)와 이름이 다르다 — 둘이 함께 있어도 부딪히지 않는다.

## Pretendard 1.3.9 (길형진 · SIL Open Font License 1.1)

- `pretendard-1.3.9/` — 가변 글꼴을 글자 묶음 92조각으로 나눈 판(`woff2-dynamic-subset/`)과 모양 파일 `pretendardvariable-dynamic-subset.css` · 사용 허락 원문 `LICENSE.txt`.
  브라우저는 화면에 나온 글자가 든 조각만 받는다(처음 열 때 보통 20조각 안팎).
- 받은 곳: npm `pretendard@1.3.9` 꾸러미의 `dist/web/variable/`(꾸러미 sha1 `b1f86d5a7a729f518974098fcf85f34fff3526b7`) — cdn.jsdelivr.net 에서 파일마다 지문(sha256)을 목록과 대 봄
- 받은 날: 2026-12-23 · 파일 94개 3,017,903 바이트 · 묶음 지문은 `web/test/font-local.test.mjs` 의 `SUM`
- 왜 여기에 두나: 그 전에는 화면을 열 때마다 cdn.jsdelivr.net 에서 받았다. 그곳이 느리거나 회사 망에서 막히면 글자 모양과 줄 바뀜이 달라진다. 조각 92개는 그때 쓰던 것과 바이트까지 같다.
- 오래 담아 두기: 폴더 이름에 판 번호가 있어 내용이 바뀌지 않는다 → 서버(`atec-site` nginx)가 이 폴더만 1년 동안 다시 묻지 않게 보낸다. **판을 올릴 때는 폴더를 새로 만들 것**(같은 폴더의 내용을 바꾸면 옛 조각이 1년 남는다).
- 매뉴얼 · 교육 자료 만드는 도구(`docs/manual`)는 아직 바깥 주소를 쓴다 — 만들 때만 쓰고 직원 화면에는 나가지 않는다.
