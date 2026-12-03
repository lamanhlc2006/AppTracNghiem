# Nhật ký review

> File này do **người review** viết. Coding agent **chỉ được** đánh dấu `[x]` vào các mục "Cần sửa" sau khi sửa xong và ghi mã commit bên cạnh, ví dụ: `- [x] ... — đã sửa ở abc1234`.
> Trước khi làm task mới, agent phải sửa hết mục "Cần sửa" còn mở.

Mẫu một lần review:

```markdown
## Review Phase X — DD/MM/YYYY
- Kết quả: ĐẠT / ĐẠT CÓ ĐIỀU KIỆN / CHƯA ĐẠT
- Đã kiểm tra: ...

### Cần sửa (bắt buộc trước khi làm tiếp)
- [ ] R-X.1 — mô tả — file:dòng

### Nên cải thiện (không bắt buộc)
- ...
```

---

<!-- Các lần review thêm bên dưới -->

## Review Phase 0 — 02/12/2026
- Kết quả: **ĐẠT** (reviewer đã tự sửa các lỗi nhỏ bên dưới)
- Đã kiểm tra:
  - 8 commit T0.1–T0.8: đúng 1 task/commit, đúng Conventional Commits, có mã task, tác giả đúng, **không có nội dung nhắc tới AI**.
  - `npm ci` → lint ✅ · typecheck ✅ · test ✅ (5/5) · build ✅.
  - `tsconfig` strict + `noUncheckedIndexedAccess` ✅; scripts đủ theo Spec 3.1 ✅; `.gitignore` đủ mục bí mật ✅.
  - HashRouter, đủ route Spec 9, layout mobile/desktop, trang 404 ✅; types + schema Dexie khớp Spec 5.1/5.2 ✅.

### Cần sửa (reviewer đã sửa ở 7f3a478)
- [x] R-0.1 — `start-app.bat` mở trình duyệt sau 3 giây cố định, trong khi `npm start` còn phải build nên dễ mở trúng trang lỗi; chưa tự `npm install` lần đầu. → Đổi sang `npm run preview -- --open` (Vite tự mở khi server sẵn sàng), tự cài thư viện nếu thiếu, dừng lại báo lỗi nếu build hỏng — đã sửa ở 7f3a478
- [x] R-0.2 — File `.bat` bị lưu với xuống dòng LF (cmd.exe có thể chạy sai `goto`/nhãn), không có `.gitattributes`. → Thêm `.gitattributes` (LF cho mọi file, CRLF cho `.bat/.cmd`, binary cho docx/pdf/png/jks) và mục `[*.{bat,cmd}]` trong `.editorconfig` — đã sửa ở 7f3a478
- [x] R-0.3 — Safe-area: padding-top đặt trên khung gốc nên header `sticky top-0` khi cuộn sẽ chui dưới thanh trạng thái Android; padding-bottom bị cộng trùng với thanh điều hướng dưới. → Chuyển inset trên vào header, inset dưới do thanh điều hướng lo; thêm `color-scheme` cho light/dark để thanh cuộn/ô nhập theo theme — đã sửa ở 7f3a478
- [x] R-0.4 — `aria-label` của 2 thanh điều hướng viết cứng trong component (trái quy ước B: chuỗi hiển thị nằm trong `strings.ts`); ESLint chưa ignore `coverage/`. → Đã chuyển vào `STRINGS.nav`, thêm `coverage` vào ignore — đã sửa ở 7f3a478

### Nên cải thiện (không bắt buộc)
- Lưu ý: dữ liệu ở `npm run dev` (cổng 5173) và `npm start` (cổng 4173) là **hai kho riêng**; khi thử import thật hãy dùng một cổng cố định.
- Các biến màu `--color-*` trong `index.css` hiện chưa dùng tới; hoặc dùng thống nhất ở các phase sau, hoặc bỏ đi để tránh hai hệ màu song song.

**→ Được phép bắt đầu Phase 1 (T1.1).**

## Review Phase 1 — 02/12/2026
- Kết quả: **ĐẠT** (reviewer đã tự sửa 5 lỗi bên dưới)
- Đã kiểm tra:
  - 10 commit T1.1–T1.10: đúng 1 task/commit, có mã task, không nhắc tới AI.
  - `npm ci` → lint ✅ · typecheck ✅ · test ✅ (65/65) · build ✅; đủ test P1–P24, có test hiệu năng 500 câu.
  - Đọc toàn bộ `parseQuestions.ts`, `answerKey.ts`, `detectCorrect.ts`, `splitInlineOptions.ts`, `patterns.ts`: cấu trúc rõ ràng, đúng máy trạng thái và thứ tự ưu tiên nguồn đáp án ở Spec 7.3.
  - Chạy thêm 18 tình huống đề thực tế ngoài bộ P-case để dò lỗi.

### Cần sửa (reviewer đã sửa ở d1b5fd9)
- [x] R-1.1 — Dòng đáp án quá chặt: `Đáp án: A. Hà Nội`, `Đáp án: (B)`, `Đáp án đúng là B`, `Đáp án:` (đáp án ở dòng sau) đều không nhận, **và dòng đó bị nối vào nội dung đáp án cuối** (vd đáp án B thành "Huế
Đáp án: A. Hà Nội"). → Nới `ANSWER_LINE`; thêm `ANSWER_PREFIX` (dòng bắt đầu "Đáp án" luôn kết thúc phần đáp án, không bao giờ nối vào option), `ANSWER_EMPTY` + `ANSWER_LETTERS_ONLY` (đọc đáp án ở dòng kế) — đã sửa ở d1b5fd9
- [x] R-1.2 — Đề có phần hướng dẫn đánh số trước câu 1 (`1. Thời gian 45 phút`) sinh ra một "câu hỏi" rác không có đáp án. → Ở chế độ `auto`, câu bắt đầu bằng số trần mà không có đáp án nào sẽ bị bỏ — đã sửa ở d1b5fd9
- [x] R-1.3 — Đáp án cùng dòng không có khoảng trắng sau dấu chấm (`A.Hà Nội B.Huế C.Vinh D.Hội An`) bị gộp hết vào đáp án A. → `INLINE_OPTION` không bắt buộc khoảng trắng (vẫn cần ≥ 2 nhãn liên tiếp mới tách) — đã sửa ở d1b5fd9
- [x] R-1.4 — Bảng đáp án chữ thường (`1.a 2.b`) hoặc viết liền (`1A2B`) không nhận; khi đó cả dòng "ĐÁP ÁN" + bảng bị nối vào đáp án cuối của câu cuối. → Sửa `ANSWER_KEY_PAIR`; dòng "ĐÁP ÁN" không đọc được giờ cũng không bị nối vào option (nhờ R-1.1) — đã sửa ở d1b5fd9
- [x] R-1.5 — Tiêu đề phần (`PHẦN II. TỰ LUẬN`) bị nối vào đáp án cuối của câu trước. → Thêm `SECTION_HEADING`, gặp là kết thúc câu hiện tại — đã sửa ở d1b5fd9

Mỗi mục có test hồi quy trong `parseQuestions.test.ts` (nhóm "review fixes") và `patterns.test.ts`. Tổng test: 74/74. Spec 7.2 đã ghi chú `patterns.ts` là nguồn chuẩn.

### Nên cải thiện (không bắt buộc)
- Đáp án cùng dòng dạng chữ thường (`a) x   b) y`) chưa tách được — chỉ nhận chữ in hoa. Có thể bổ sung khi gặp đề thật như vậy.
- Câu tự luận (không có đáp án) vẫn được giữ với cảnh báo `TOO_FEW_OPTIONS` — hợp lý, người dùng loại ở màn Preview (T3.4).
- Ở Phase 2, nhớ thử parser với **file Word thật** của người dùng, không chỉ fixture tự sinh.

**→ Được phép bắt đầu Phase 2 (T2.1).**

## Review Phase 2 — 02/12/2026
- Kết quả: **ĐẠT** (reviewer đã tự sửa 4 lỗi bên dưới)
- Đã kiểm tra:
  - 5 commit T2.1–T2.5: đúng 1 task/commit, có mã task, không nhắc tới AI.
  - `npm ci` → lint ✅ · typecheck ✅ · test ✅ (94/94) · build ✅; đủ D1–D9.
  - Đọc toàn bộ `docx.ts`, `docxNumbering.ts`, `importFile.ts`: đúng Spec 6.2 (namespace, run formatting, bảng, sdt, ảnh, công thức, auto-numbering có reset level con và startOverride).
  - **Thử với file Word thật do chính Microsoft Word tạo** (không phải thư viện `docx`), lưu ở `tests/fixtures/private/` (không commit):
    - Câu hỏi đánh số tự động `Câu %1:` + đáp án đánh số tự động A–D cấp 2, đáp án đúng in đậm → 3/3 câu đúng nội dung và đáp án ✅
    - Đáp án cùng dòng cách bằng Tab, đáp án đúng chữ đỏ, công thức Equation, bảng đáp án cuối → đúng, có cảnh báo `HAS_EQUATION` ✅

### Cần sửa (reviewer đã sửa ở ad76123)
- [x] R-2.1 — Chữ bị ẩn trong Word (`w:vanish`, Font → Hidden) vẫn bị đọc ra và **dính vào đáp án D** (vd "Con mèo\nGhi chú ẩn: ĐÁP ÁN BÍ MẬT"). → Bỏ qua run ẩn, kể cả ẩn qua character style / paragraph style — đã sửa ở ad76123
- [x] R-2.2 — Nhận dạng loại file chỉ dựa vào đuôi: file `.doc` đổi tên thành `.docx` báo "file hỏng" thay vì hướng dẫn Save As; file **không có đuôi** (thường gặp khi chọn từ Google Drive/Zalo trên Android) bị từ chối. → `importFile` nhận dạng bằng magic bytes trước (ZIP / OLE Word 97-2003 / `%PDF`), đuôi chỉ là phương án phụ; ZIP không phải Word (.xlsx...) → `UNSUPPORTED_TYPE` — đã sửa ở ad76123
- [x] R-2.3 — Công thức MathType (`w:object`, rất phổ biến trong đề Toán/Lý Việt Nam) bị bỏ qua im lặng → câu hỏi mất công thức mà không có cảnh báo. → Chèn `[công thức]` + cảnh báo `HAS_EQUATION`. Đọc thêm chữ trong `w:fldSimple`, `w:customXml`, `w:moveTo`, `w:dir`, `w:bdo` — đã sửa ở ad76123
- [x] R-2.4 — Nhãn đánh số tự động ("A. ") không mang định dạng của đoạn, trong khi Word vẽ số theo định dạng dấu đoạn (in đậm cả đoạn thì nhãn cũng đậm). → Nhãn lấy định dạng `pPr/rPr` — đã sửa ở ad76123

Test hồi quy: nhóm "review fixes (Phase 2)" trong `docx.test.ts` và `importFile.test.ts`. Tổng test: 101/101.

### Cập nhật tài liệu
- Spec 6.4 + task **T3.2**: **không** dùng Web Worker để đọc DOCX vì `DOMParser` không tồn tại trong worker — chạy trên luồng chính, nhường 1 nhịp để spinner hiện.

### Nên cải thiện (không bắt buộc)
- `npm run fixtures` mỗi lần chạy sinh ra file .docx khác byte (thư viện ghi ngày giờ tạo) → git báo thay đổi dù nội dung y hệt. Chỉ chạy lại khi thật sự sửa fixture.
- Style kế thừa qua `w:basedOn` và `docDefaults` chưa được đọc — hiếm khi ảnh hưởng tới việc nhận đáp án đúng.

**→ Được phép bắt đầu Phase 3 (T3.1).**

## Review Phase 3 — 02/12/2026
- Kết quả: **ĐẠT** (reviewer đã tự sửa 3 lỗi bên dưới)
- Đã kiểm tra:
  - 5 commit T3.1–T3.5: đúng 1 task/commit, có mã task, không nhắc tới AI.
  - `npm ci` → lint ✅ · typecheck ✅ · test ✅ (114/114) · build ✅.
  - Đọc toàn bộ repository (deck/question/settings), `importStore`, `ImportPage`, `ImportPreviewPage`, `ConfirmDialog`: lưu deck + câu hỏi + file gốc trong 1 transaction ✅, map nhãn → UUID đúng ✅, sửa câu tự bỏ cờ "cần kiểm tra" ✅, không dùng `window.confirm` ✅.
  - **Chạy app thật trên trình duyệt** (dev server), nạp file Word do Microsoft Word tạo: chọn file → xem trước → sửa → lưu → kiểm tra trực tiếp IndexedDB (3 câu + 1 file gốc 12 KB) ✅. Giao diện 375px (điện thoại) không tràn ngang, nút ≥ 44px ✅. Console không có lỗi ✅.

### Cần sửa (reviewer đã sửa ở 7277c4d)
- [x] R-3.1 — Bấm **"Phân tích lại"** làm **mất cảnh báo ảnh/công thức** (`HAS_IMAGE`, `HAS_EQUATION`) vì store không giữ `flags` của extractor. Đã tái hiện trên trình duyệt. → `importFile` trả thêm `flags` + `sourceType`; store lưu `flags`; phân tích lại truyền `flags` — đã sửa ở 7277c4d
- [x] R-3.2 — Lưu bộ đề lỗi (vd bộ nhớ đầy) không có `catch` → nút trở lại bình thường, không báo gì cho người dùng. → Hiện thông báo lỗi tiếng Việt — đã sửa ở 7277c4d
- [x] R-3.3 — Đang mở form sửa một câu mà bấm **"Lưu bộ đề"** thì nội dung đang gõ **bị mất im lặng** (đã tái hiện: sửa nội dung câu 1 rồi lưu → DB vẫn là nội dung cũ). → Khoá nút "Lưu bộ đề" khi đang sửa và hiện nhắc "Bấm Xong hoặc Huỷ…" — đã sửa ở 7277c4d

Test hồi quy R-3.1, R-3.3 trong `ImportPreviewPage.test.tsx`. Tổng test: 116/116.

### Nên cải thiện (không bắt buộc)
- Rời trang xem trước (bấm "Chọn file khác"/Back) thì các chỉnh sửa trên từng câu mất vì nằm trong state cục bộ của component. Có thể chuyển `questions` + `excludedIndexes` vào `importStore` ở bản sau.
- Bundle JS đã vượt 500 KB (cảnh báo của Vite) do `jszip`. Không ảnh hưởng app offline, nhưng có thể `React.lazy` trang nhập tài liệu ở Phase 12.
- Trang Thư viện chưa có nút đi tới "Nhập tài liệu" — sẽ có ở T4.1 (nhớ thêm nút **"+ Nhập tài liệu"** theo Spec 9).

**→ Được phép bắt đầu Phase 4 (T4.1).**

## Review Phase 4 — 02/12/2026
- Kết quả: **ĐẠT** (reviewer đã tự sửa 3 lỗi bên dưới)
- Đã kiểm tra:
  - 4 commit T4.1–T4.4: đúng 1 task/commit, có mã task, không nhắc tới AI.
  - `npm ci` → lint ✅ · typecheck ✅ · test ✅ (125/125) · build ✅.
  - Đọc `deckRepo`/`questionRepo` (đổi tên, xoá cascade 6 bảng trong 1 transaction, thêm/sửa/xoá câu giữ nguyên ID đáp án cũ), `LibraryPage`, `DeckDetailPage`, `QuestionForm` (tách dùng chung với màn xem trước — tốt), `QuestionEditPage`.
  - **Chạy app thật**: thư viện có nút "+ Nhập tài liệu" ✅, vào bộ đề, tìm kiếm, đánh dấu, xoá câu, thêm câu ✅.

### Cần sửa (reviewer đã sửa ở 3fe27aa)
- [x] R-4.1 — Số thứ tự câu hiển thị theo trường `order` nên **xoá một câu thì bị nhảy số** (đã tái hiện: "Câu 1, Câu 3"; thêm câu mới thành "Câu 4"). → Hiển thị theo vị trí 1..n trong bộ đề; `order` chỉ dùng để sắp xếp. Màn sửa câu cũng hiện đúng vị trí và chỉ nhận câu thuộc đúng bộ đề trên URL — đã sửa ở 3fe27aa
- [x] R-4.2 — **Lưu được câu hỏi có nội dung trống** (đã tái hiện: thêm câu không nhập nội dung → lưu thành công, không bị gắn "cần kiểm tra"). → `QuestionForm` chặn và báo "Nội dung câu hỏi không được để trống." (áp dụng cho cả màn xem trước, thêm câu và sửa câu) — đã sửa ở 3fe27aa
- [x] R-4.3 — Xoá bộ đề / thêm câu bị lỗi thì không có `catch`: xoá lỗi để lại **trang trắng** (cờ chuyển trang đã bật). → Bắt lỗi, khôi phục trang và hiện thông báo tiếng Việt — đã sửa ở 3fe27aa

Test hồi quy R-4.1, R-4.2 trong `DeckDetailPage.test.tsx`. Tổng test: 127/127.

### Lưu ý cho Phase 5 trở đi
- Xoá một câu hỏi **không** xoá `attemptAnswers` cũ của câu đó (để giữ đúng điểm các lần làm bài trước). Khi làm thống kê (T8) và trang kết quả (T6.3), code phải chịu được `questionId` không còn tồn tại.
- Sửa đáp án của câu đã học rồi thì `ReviewState` vẫn giữ nguyên hộp Leitner — chấp nhận được.

**→ Được phép bắt đầu Phase 5 (T5.1).**

## Review Phase 5 — 03/12/2026
- Kết quả: **ĐẠT** (reviewer đã tự sửa 2 lỗi bên dưới)
- Đã kiểm tra:
  - 7 commit T5.1–T5.7: đúng 1 task/commit, có mã task, không nhắc tới AI.
  - `npm ci` → lint ✅ · typecheck ✅ · test ✅ (152/152) · build ✅.
  - Lõi thuần `src/study/*` (chấm điểm so khớp tập, mulberry32 + Fisher–Yates có seed, giữ chỗ `lockPosition`, Leitner theo đầu ngày địa phương, hàng đợi bỏ câu `needsReview`) — đúng Spec 8.1–8.4, không import React/Dexie ✅.
  - `attemptRepo`: ghi câu trả lời + Leitner + con trỏ + `lastStudiedAt` trong 1 transaction ✅; `finishAttempt` đếm lại số câu đúng từ dữ liệu ✅; nâng schema `version(2)` có `.upgrade()` và test nâng cấp v1 → v2 ✅.
  - `StudyPage`: tiếp tục phiên dở đúng câu, khôi phục câu đã trả lời tại con trỏ, câu bị xoá giữa chừng được bỏ qua có thông báo ✅.
  - **Chạy app thật**: luyện tập, xáo đáp án, phản hồi đúng/sai, phím tắt, "Tiếp tục / Bắt đầu lại" ✅.

### Cần sửa (reviewer đã sửa ở 96e7ee8)
- [x] R-5.1 — **Bấm đúp vào đáp án ghi câu trả lời 2 lần** (đã tái hiện trên trình duyệt: 2 bản ghi `attemptAnswers`, `timesSeen = 2`). Nếu bấm đúp vào đáp án đúng, Leitner nhảy cóc 2 hộp (1 → 3) và thống kê bị sai. Nguyên nhân: kiểm tra `submitting` dựa vào state React, cập nhật bất đồng bộ nên 2 lần bấm trong cùng một nhịp đều lọt qua. → Thêm khoá đồng bộ `useRef` cho cả gửi đáp án và chuyển câu — đã sửa ở 96e7ee8
- [x] R-5.2 — Phím **B** dùng để đánh dấu nên bấm "B" không chọn được đáp án B, trong khi A, C, D… thì được — dễ gây nhầm. (Lỗi do Spec 8.6 gán trùng phím.) → Mọi chữ A–H đều chọn đáp án; đánh dấu đổi sang phím **S** (star). Đã cập nhật Spec 8.6 và dòng gợi ý phím tắt — đã sửa ở 96e7ee8

Test hồi quy R-5.1 trong `StudyPage.test.tsx`; test phím tắt cập nhật sang `S`. Tổng test: 153/153.

### Nên cải thiện (không bắt buộc)
- Nhật ký T5.5–T5.7 không theo mẫu (thiếu dòng `Ngày`, trạng thái `— DONE`, `Quyết định riêng`, `Còn tồn`). Từ Phase 6 nhớ dùng đúng mẫu ở mục C file Tasks.
- Phase 6 (thi thử) sẽ dùng lại `StudyPage`/`attemptRepo`: nhớ dùng cùng kiểu khoá `useRef` khi nộp bài để không nộp 2 lần.

**→ Được phép bắt đầu Phase 6 (T6.1).**

## Review Phase 6 — 03/12/2026
- Kết quả: **ĐẠT** (reviewer đã tự sửa 2 lỗi bên dưới)
- Đã kiểm tra:
  - 3 commit T6.1–T6.3: đúng 1 task/commit, có mã task, không nhắc tới AI.
  - `npm ci` → lint ✅ · typecheck ✅ · test ✅ (162/162) · build ✅.
  - Hộp thoại cấu hình: kiểm tra số câu (1..tối đa), thời gian (số nguyên ≥ 0), lấy mặc định từ Settings ✅.
  - Màn thi: không hiện đúng/sai, đổi đáp án được, bảng điều hướng (đã làm / chưa làm / xem lại), phím ←/→ ✅.
  - Đồng hồ tính theo `startedAt + timeLimit - Date.now()`, đồng bộ lại khi quay về tab, hết giờ tự nộp với `finishedAt = deadline` ✅.
  - Khoá `useRef` chống nộp 2 lần (đã làm theo nhắc nhở Phase 5) ✅.
  - `submitExamAttempt`: ghi AttemptAnswer + Leitner + `finishedAt` trong 1 transaction, nộp lại không ghi trùng ✅.
  - Trang kết quả: điểm /10, %, thời gian, lọc tất cả / sai / chưa làm, nhãn đáp án đúng như lúc làm (dùng seed), câu bị xoá không làm vỡ trang ✅.
  - **Chạy app thật**: thi 2 câu, tải lại trang giữa chừng, nộp, xem lại ✅ (sau khi sửa).

### Cần sửa (reviewer đã sửa ở 081deae)
- [x] R-6.1 — **Lựa chọn khi thi chỉ nằm trong state React**: tải lại trang (F5), hoặc Android tắt app khi chạy nền, là mất hết bài làm. Attempt thì bị bỏ lại ở trạng thái chưa xong mãi mãi (thoát bài thi cũng vậy), làm bẩn dữ liệu cho thống kê Phase 8. → Thêm `Attempt.examDraft` (lựa chọn + cờ xem lại) cùng `cursor`, lưu qua `saveExamDraft` mỗi khi thay đổi và khôi phục khi mở lại. Nộp bài thì xoá bản nháp. Thoát (đã xác nhận) thì xoá attempt qua `discardUnfinishedAttempt`. Trường mới không đánh index nên không cần nâng version DB — đã sửa ở 081deae
- [x] R-6.2 — Bỏ "Xáo câu hỏi" thì `buildExamQueue` luôn lấy **N câu đầu tiên** của bộ đề, trái Spec 8.3 ("N câu ngẫu nhiên"): đề 200 câu thi 40 câu thì lần nào cũng là câu 1–40. → Luôn chọn ngẫu nhiên N câu theo seed; tắt xáo chỉ có nghĩa là giữ thứ tự gốc của bộ đề — đã sửa ở 081deae

Test hồi quy: `session.test.ts` (R-6.2), `ExamSessionView.test.tsx` (khôi phục sau tải lại, thoát thì xoá attempt). Tổng test: 165/165.

### Ghi chú cho các phase sau
- Câu bỏ trống khi thi **không** ghi AttemptAnswer/ReviewState (trang kết quả coi là "chưa làm"). Phase 7 (Ôn câu sai) chỉ dựa vào câu đã trả lời sai.
- Phase 8 (lịch sử thi): chỉ lấy attempt có `finishedAt`.
- Phase 11 (Android): mở lại app sau khi bị hệ điều hành tắt thì về trang chủ. Bài thi dở vẫn nằm trong DB nhưng chưa có lối vào. Khi làm nút Back/khôi phục, cân nhắc thêm "Tiếp tục bài thi" ở trang bộ đề (giống Luyện tập).

**→ Được phép bắt đầu Phase 7 (T7.1).**

## Review Phase 7 — 03/12/2026
- Kết quả: **ĐẠT** (reviewer đã sửa 2 điểm nhỏ bên dưới)
- Đã kiểm tra:
  - 2 commit T7.1–T7.2: đúng 1 task/commit, có mã task, không nhắc tới AI. Nhật ký đã theo đúng mẫu 👍.
  - `npm ci` → lint ✅ · typecheck ✅ · test ✅ (178/178) · build ✅.
  - `selectWrongQuestions`: điều kiện Spec 8.3, rời danh sách sau 2 lần đúng liên tiếp (`correctStreak`), sai lại thì quay về; bản ghi cũ không có `correctStreak` vẫn tính đúng ✅.
  - `selectDueQuestions`: câu đến hạn (`dueAt ≤ now`, sớm nhất trước) cộng câu mới, trừ số câu mới đã học hôm nay qua `firstReviewedAt` ✅. `selectBookmarked` ✅. Đều loại `needsReview`, là hàm thuần ✅.
  - Trang deck: 3 nút hiện số câu, tắt khi bằng 0, số tự cập nhật (liveQuery + khi quay lại tab) ✅. Thoát giữa chừng ở chế độ ôn: có câu đã trả lời thì đóng attempt, chưa có thì xoá ✅.
  - Trang chủ: thẻ "Cần ôn hôm nay" cộng theo từng deck, bấm vào chọn deck rồi vào ôn ngắt quãng ✅.
  - **Chạy app thật**: nhập d1-basic, thẻ hiện 4 câu, ôn ngắt quãng, trả lời sai 1 câu rồi thoát. Kết quả "Ôn câu sai 1 câu", "Ôn ngắt quãng 4 câu" (1 câu đến hạn + 3 câu mới) ✅.

### Cần sửa (reviewer đã sửa ở bbeb9ed)
- [x] R-7.1 — Bản ghi `ReviewState` cũ (trước Phase 7, chưa có `firstReviewedAt`) đã gặp nhiều lần: khi ôn lại, `firstReviewedAt` lấy theo `lastReviewedAt`. Nếu lần ôn gần nhất là hôm nay thì câu cũ bị tính là "câu mới hôm nay" và ăn mất hạn mức `srs.newPerDay`. → Câu cũ đã gặp > 1 lần thì đặt `firstReviewedAt = 0` (không rõ ngày, chắc chắn đã lâu). Câu gặp 1 lần thì giữ `lastReviewedAt` như cũ — đã sửa ở bbeb9ed
- [x] R-7.2 — Hộp thoại thoát ở chế độ Ôn câu sai / Ôn ngắt quãng / Câu đánh dấu vẫn ghi "Thoát phiên luyện tập?". → Đổi thành "Thoát phiên học?" — đã sửa ở bbeb9ed

Test hồi quy trong `srs.test.ts`. Tổng test: 179/179.

### Ghi chú cho các phase sau
- Hạn mức câu mới (`srs.newPerDay`) tính **riêng từng deck**, và câu mới học ở bất kỳ chế độ nào (kể cả Luyện tập) đều trừ vào hạn mức. Phase 9 làm ô cài đặt `srs.newPerDay` thì ghi rõ "mỗi bộ đề".
- Chuỗi đúng liên tiếp tính cả câu trả lời ở Luyện tập/Thi thử, không chỉ trong chế độ Ôn câu sai.
- Attempt của các chế độ ôn bị bỏ dở do tắt app vẫn ở trạng thái chưa xong. Phase 8 chỉ thống kê attempt có `finishedAt`.

**→ Được phép bắt đầu Phase 8 (T8.1).**

## Review Phase 8 — 03/12/2026
- Kết quả: **ĐẠT** (không có lỗi cần sửa)
- Đã kiểm tra:
  - 2 commit T8.1–T8.2: đúng 1 task/commit, có mã task, không nhắc tới AI. Nhật ký đúng mẫu.
  - `npm ci` → lint ✅ · typecheck ✅ · test ✅ (193/193) · build ✅.
  - `src/study/stats.ts` là hàm thuần. `deckMastery` (hộp ≥ 4 / tổng), `accuracy`, `boxDistribution` (thêm `unseen` để tổng khớp số câu), `studyStreak` theo ngày địa phương (chưa học hôm nay vẫn giữ chuỗi tới hôm qua), `topWrong` bỏ qua câu đã xoá, `todayCount`, `recentExams` chỉ lấy bài thi đã nộp (`finishedAt`) — đúng các ghi chú review Phase 6–7 ✅.
  - Biểu đồ tự vẽ bằng div, không chia cho 0 khi chưa có dữ liệu ✅.
  - Trang chủ (chuỗi ngày, câu hôm nay, % thành thạo thật trên thẻ deck), trang deck, trang `#/stats` ✅.
  - **Chạy app thật**: làm 1 bài thi 4 câu, đối chiếu số liệu: 5 câu đã làm, 40% đúng, hộp 1 = 2 / hộp 2 = 2, lịch sử thi 5.0/10, top câu sai đúng số lần ✅. Khổ điện thoại 375px không bị tràn ngang ✅.

### Cần sửa
- (không có)

### Nên cải thiện (không bắt buộc)
- `ExamHistoryChart`: bài thi 0 điểm vẫn vẽ cột cao tối thiểu 8%, nhìn như có điểm. Có thể vẽ cột 0 điểm bằng một vạch mỏng khác màu.
- Trang chủ và trang Thống kê đọc toàn bộ `attemptAnswers` mỗi lần dữ liệu đổi. Hiện chưa sao, nhưng nếu sau này chậm thì chuyển sang đếm theo index `answeredAt`.

**→ Được phép bắt đầu Phase 9 (T9.1).**

## Review Phase 9 — 03/12/2026
- Kết quả: **ĐẠT** (reviewer đã sửa 1 lỗi bên dưới)
- Đã kiểm tra:
  - 3 commit T9.1–T9.3: đúng 1 task/commit, có mã task, không nhắc tới AI. Nhật ký đúng mẫu.
  - `npm ci` → lint ✅ · typecheck ✅ · test ✅ (207/207) · build ✅. Thêm `zod` đúng Spec.
  - Cài đặt: theme sáng/tối/hệ thống áp dụng ngay (theo dõi cả khi hệ thống đổi), cỡ chữ qua `--font-scale`, mặc định xáo trộn/thi thử, số câu mới/ngày (có ghi "riêng từng bộ đề"), phiên bản đọc từ `package.json` ✅.
  - `backup.ts`: validate zod, từ chối `schemaVersion` cao hơn, Gộp (giữ `updatedAt` mới hơn) / Thay thế, tất cả trong 1 transaction, lỗi giữa chừng thì rollback ✅. Không kèm `sourceFiles` ✅.
  - Giao diện: Xuất toàn bộ (`tracnghiem-backup-YYYYMMDD-HHmm.json`), Xuất bộ đề (chỉ deck + câu hỏi), Nhập có tóm tắt, Thay thế xác nhận 2 bước, Xoá toàn bộ phải gõ `XOA`, `persist()` lúc khởi động ✅. `saveFile.ts` tách riêng để T11.2 bổ sung bản Android ✅.
  - **Chạy app thật**: Xuất → Xoá toàn bộ → Nhập (Thay thế) → bộ đề, lịch sử thi, thống kê và cài đặt về đúng như cũ ✅. Xuất bộ đề ra file `tracnghiem-deck-d1-basic-YYYYMMDD.json` không kèm lịch sử ✅.

### Cần sửa (reviewer đã sửa ở 0cabd2b)
- [x] R-9.1 — **Sau khi Khôi phục hoặc Xoá toàn bộ, các ô số trong Cài đặt hiện giá trị cũ** (đã tái hiện trên trình duyệt: DB `exam.defaultCount = 25` nhưng ô hiện 30). Form được dựng lại ngay khi nhập xong, lúc liveQuery chưa kịp đọc lại cài đặt, nên ô nhập lấy giá trị cũ. Người dùng thấy sai, và nếu chạm vào ô thì giá trị cũ bị ghi đè trở lại. → Đọc lại cài đặt trực tiếp từ DB rồi mới dựng lại form — đã sửa ở 0cabd2b. Đã kiểm tra lại trên trình duyệt: sau Xoá ô về 40, sau Khôi phục ô về 25. Test `SettingsPage.test.tsx` có thêm kiểm tra giá trị ô (trong jsdom không tái hiện được thứ tự lỗi, nên chủ yếu kiểm chứng bằng trình duyệt).

Tổng test: 207/207.

### Nên cải thiện (không bắt buộc)
- Chọn "Thay thế" với file **Xuất bộ đề** (chỉ có 1 bộ đề, không có lịch sử) sẽ xoá sạch mọi bộ đề và lịch sử khác. Hộp thoại nên báo rõ khi file không có lịch sử học, hoặc chỉ cho phép "Gộp" với loại file này.
- Bundle đã 740 KB (jszip + zod). Phase 12 nên tách lazy-load trang Nhập/Cài đặt.

### Thay đổi quy trình (từ Phase 10)
Theo yêu cầu người dùng: **agent chỉ code, không commit/push. Reviewer review xong mới commit.** Đã cập nhật `AGENTS.md`, mục A file Tasks, Spec mục 13–14.

**→ Được phép bắt đầu Phase 10 (T10.1).**

## Review Phase 10 — 03/12/2026
- Kết quả: **ĐẠT** (reviewer đã sửa 1 lỗi nghiêm trọng bên dưới)
- Đã kiểm tra:
  - **Quy trình mới**: agent không commit, để nguyên thay đổi trong thư mục làm việc ✅. Reviewer commit ở 61cca54. Vì T10.1 và T10.2 cùng sửa `pdf.ts`, `pdf.test.ts`, `generate.ts`, `expected.json`, nếu tách thì commit giữa sẽ không build/test được, nên gộp 1 commit mang cả 2 mã task.
  - lint ✅ · typecheck ✅ · test ✅ (222/222) · build ✅. Đã thêm `pdfjs-dist` vào dependencies; `pdf-lib`, `@pdf-lib/fontkit` vào devDependencies. Font Noto Sans có kèm OFL và README ghi nguồn ✅.
  - `extractPdf`: gom dòng theo Spec 6.3 bước 2–3, bold theo tên font, `PDF_NO_TEXT` (< 20 ký tự/trang), `PDF_ENCRYPTED` (PasswordException), `CORRUPTED` ✅. Worker nạp qua `?url`, test Node dùng bản legacy ✅. pdf.js tách thành chunk riêng, chỉ tải khi nhập PDF ✅.
  - **Chạy app thật**: p4 → 4 câu, không lẫn header/footer; p5 → "PDF này là ảnh scan…" ✅. PDF 500 câu / 84 trang → đủ 500 câu trong ~0,5 giây ✅. Bản production (`npm start`) nạp worker từ `assets/`, không dùng CDN ✅.

### Cần sửa (reviewer đã sửa ở 61cca54)
- [x] R-10.1 — **Mất câu hỏi/đáp án vì bị nhận nhầm là header/footer.** Bộ lọc header/footer coi mọi dòng trong 15% trên/dưới trang là ứng viên, và đổi số thành `#` trước khi so. Văn bản dàn trang theo lưới dòng cố định, nên các dòng ngắn lặp lại ("A. Đúng", "B. Sai", "Đáp án: A", cả "Câu #: …") dễ rơi đúng cùng vị trí ở ≥ 60% số trang và bị xoá. Tái hiện: PDF 30 câu Đúng/Sai chỉ còn **26 câu**, mất trọn 4 câu mà không báo gì. → Chỉ xét 3 dòng ngoài cùng ở đầu/cuối mỗi trang, và **không bao giờ** coi dòng có dạng câu hỏi / đáp án / dòng "Đáp án" / giải thích / bảng đáp án là header/footer. Header thật vẫn bị loại. Test hồi quy: `pdf.test.ts` "R-10.1" (30/30 câu, header vẫn bị bỏ). Tổng test: 223/223.

### Nên cải thiện (không bắt buộc)
- Mỗi fixture PDF ~300 KB vì nhúng cả font. Có thể dùng `embedFont(..., { subset: true })` cho nhẹ repo.
- Trang PDF xoay 90° hoặc chia nhiều cột chưa được xử lý (ngoài phạm vi MVP). Khi gặp tài liệu thật như vậy thì ghi vào backlog.

**→ Được phép bắt đầu Phase 11 (T11.1).** Nhắc lại quy trình: agent **không commit**.

## Review Phase 11 — 03/12/2026
- Kết quả: **ĐẠT phần code** (reviewer đã sửa 3 lỗi bên dưới). **Chưa kiểm chứng APK trên máy thật** vì máy chưa có JDK 21 (xem mục "Còn tồn").
- Đã kiểm tra:
  - **Quy trình**: agent không commit, để nguyên thay đổi ✅.
  - lint ✅ · typecheck ✅ · test ✅ (232/232 khi nhận, 236/236 sau khi sửa) · build ✅.
  - Capacitor 8 (không dùng 9 vì `@capacitor/cli@9` cần Node 24, máy đang dùng Node 22) — lý do đã ghi trong log ✅. `capacitor.config.ts` đúng Spec 11.2 ✅.
  - `android/`: `build/`, `local.properties`, `app/src/main/assets/public`, `capacitor-cordova-android-plugins` đã nằm trong `.gitignore`. Không có keystore hay `keystore.properties` ✅. `signingConfigs.release` chỉ đọc `keystore.properties` khi file tồn tại ✅. `versionName` đọc từ `package.json` ✅.
  - Manifest chỉ có quyền `INTERNET` mặc định của Capacitor (Spec cho phép), không có quyền đọc bộ nhớ ✅.
  - Platform layer: không component nào import `@capacitor/*` trực tiếp ✅. Web dùng `<a download>`, Android dùng `Filesystem.writeFile(Directory.Cache)` rồi `Share.share` ✅. Plugin được nạp động, chỉ khi chạy native ✅.
  - Nút Back: stack LIFO `useBackHandler` dùng chung cho mọi modal và phiên học/thi; ở trang chủ thì hỏi thoát app ✅.
  - Safe-area: Capacitor 8 tự xử lý — WebView ≥ 140 cùng `viewport-fit=cover` thì truyền inset cho `env()`, WebView cũ thì Capacitor tự đệm WebView. Cách dùng `env(safe-area-inset-*, 0px)` là đúng ✅.
  - Banner nhắc sao lưu chỉ hiện trên Android ✅. Chạy app web: xuất backup vẫn tải file, không hiện banner, không lỗi console ✅.
  - Thử `gradlew assembleDebug` với JDK 22: dừng vì `@capacitor/filesystem` yêu cầu Java toolchain 21 (giống log của agent).

### Cần sửa (reviewer đã sửa)
- [x] R-11.1 — **Nút Back đưa người dùng quay lại phiên học vừa thoát.** Thoát luyện tập/thi dùng `navigate('/deck/..')` kiểu push, nên lịch sử thành `deck → study → deck`. Trên Android, bấm Back ở trang bộ đề sẽ quay lại `/study/..`: phiên luyện tập mở lại (bấm Back tiếp lại hỏi thoát, bị kẹt vòng lặp); bài thi đã huỷ thì mở trang lỗi. → Dùng `{ replace: true }` khi thoát (`StudyPage`, `ExamSessionView`). Test hồi quy: `StudyPage.test.tsx` "R-11.1" (Back từ bộ đề về thư viện, không vào lại phiên).
- [x] R-11.2 — **Bấm Back trong lúc đang nộp bài thi sẽ rời trang.** Handler Back của bài thi bị tắt khi `submitting`, nên sự kiện rơi xuống `AppLayout` và chạy `navigate(-1)` giữa lúc đang lưu. → Handler vẫn bật và nuốt sự kiện khi đang nộp.
- [x] R-11.3 — **Đóng bảng Share báo "xuất thất bại".** `@capacitor/share` reject `"Share canceled"` khi người dùng đóng bảng chia sẻ, nên app hiện lỗi đỏ. → `saveFile` trả về `'saved' | 'cancelled'`. Khi huỷ thì không báo lỗi và **không** cập nhật "lần sao lưu cuối" (tránh banner nhắc sao lưu bị tắt sai). Test: `platform/index.test.ts` (cancelled / lỗi khác vẫn throw), `SettingsPage.test.tsx` "R-11.3".

### Còn tồn — người dùng cần làm
- Cài **JDK 21** (ví dụ Microsoft Build of OpenJDK 21 hoặc Temurin 21), đặt `JAVA_HOME` về JDK 21, rồi chạy `npm run android:apk`.
- Cài `app-debug.apk` lên máy thật và chạy checklist Android ở Spec 15: chọn .docx/.pdf từ bộ nhớ/Drive/Zalo; nút Back (modal → phiên học/thi → lùi trang → hỏi thoát); tai thỏ/thanh điều hướng không che nội dung; backup chia sẻ ra file; icon đúng.
- Phase 11 chỉ coi là xong hẳn khi checklist này qua. Nếu có lỗi trên máy thật, ghi vào đây dạng R-11.n.

### Nên cải thiện (không bắt buộc)
- Banner nhắc sao lưu bấm "Để sau" chỉ ẩn tới khi rời trang Thư viện. Có thể lưu thời điểm bấm để ẩn 1 ngày.
- Commit: T11.1 và T11.4 cùng sửa `android/` (icon ghi đè `res/`, `build.gradle`), T11.2 và T11.3 cùng sửa `platform/index.ts` và `BackupSection.tsx`, nên gộp thành 2 commit, mỗi commit mang 2 mã task.

**→ Được phép bắt đầu Phase 12 (T12.1)** song song với việc người dùng kiểm thử APK. Nhắc lại: agent **không commit**.

## Review Phase 12 — 03/12/2026
- Kết quả: **ĐẠT**, không có mục "Cần sửa". Reviewer commit T12.1 ở d363fa2, T12.2 ở 6998a56.
- Đã kiểm tra:
  - **Quy trình**: agent không commit ✅.
  - `npm ci` từ đầu ✅ · lint ✅ · typecheck ✅ · test ✅ (240/240) · build ✅.
  - `package-lock.json`: chỉ thêm 292 gói của `vite-plugin-pwa`/workbox, không xoá gói nào; vài gói `@babel/*` lên bản vá ✅.
  - Service worker: chỉ đăng ký ở bản build, không ở dev, không trên Android (`isNative()`) ✅. Precache 18 file, gồm cả `pdf.worker` và chunk `pdf` ✅. Manifest đủ tên, icon 192/512, `standalone`, màu chủ đề ✅. Icon maskable có chữ nằm trong vùng an toàn ✅.
  - **Chạy thật** (`npm start`, cổng 4173): service worker kích hoạt và cache đủ 18 file → **tắt hẳn server** → tải lại trang vẫn mở; nhập một file PDF tạo ngay trên trình duyệt ra đủ 2 câu, đáp án đúng ✅. Lần đầu mở, app không tự tải lại trang ✅.
  - README: các lệnh, `start-app.bat`, phím tắt (`1–8`/`A–H`, `Enter`, `S`, `←/→`, `Esc`) khớp với code ✅.
  - Checklist Spec 15 (T12.2): khớp kết quả các lần review trước. Các mục Android vẫn chờ chạy APK trên máy thật (xem "Còn tồn" của Phase 11) ✅.

### Nên cải thiện (không bắt buộc)
- `registerType: 'autoUpdate'` **tự tải lại trang** khi có bản build mới (ví dụ chạy lại `npm start` sau khi cập nhật code mà vẫn mở app). Bài thi và luyện tập khôi phục được, nhưng màn xem trước khi nhập và màn sửa câu hỏi sẽ mất phần chưa lưu. Có thể đổi sang `registerType: 'prompt'` kèm thông báo "Có phiên bản mới — Tải lại". Không nên chỉ tắt việc tải lại: bản cũ sẽ không còn tải được chunk `pdf` đã bị xoá khỏi cache.
- `npm audit` báo 5 lỗ hổng, đều ở công cụ build, không vào app: `glob`/`minimatch` qua workbox-build, `tar` qua `@capacitor/cli`. Riêng `tar` sửa được bằng `npm audit fix` (không đổi bản chính).
- Bundle chính khoảng 758 KB (gzip 220 KB). Có thể lazy-load các trang Thống kê và Cài đặt nếu muốn mở app nhanh hơn.

**→ Hoàn tất 13 phase.** Việc còn lại: người dùng cài JDK 21, build APK và chạy checklist Android trên máy thật.
