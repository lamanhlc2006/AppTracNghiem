# Nhật ký tiến độ

> Coding agent ghi vào file này **sau mỗi task**, theo mẫu ở [Tasks_AppTracNghiem_v1.0.md](Tasks_AppTracNghiem_v1.0.md) mục C.
> Chỉ **thêm** mục mới vào cuối file, không sửa/xoá mục cũ. Hết mỗi Phase ghi dòng `PHASE X XONG — CHỜ REVIEW`.

## Tổng quan

| Phase | Trạng thái | Review |
|---|---|---|
| 0 — Khởi tạo | Xong — chờ review | ĐẠT (02/12/2026) |
| 1 — Parser lõi | Xong — chờ review | ĐẠT (02/12/2026) |
| 2 — Đọc DOCX | Xong — chờ review | ĐẠT (02/12/2026) |
| 3 — UI nhập tài liệu | Xong — chờ review | ĐẠT (02/12/2026) |
| 4 — Thư viện & bộ đề | Xong — chờ review | ĐẠT (02/12/2026) |
| 5 — Luyện tập | Xong — chờ review | ĐẠT (03/12/2026) |
| 6 — Thi thử | Xong — chờ review | ĐẠT (03/12/2026) |
| 7 — Chế độ ôn | Xong — chờ review | ĐẠT (03/12/2026) |
| 8 — Thống kê | Xong — chờ review | ĐẠT (03/12/2026) |
| 9 — Cài đặt & Sao lưu | Xong — chờ review | ĐẠT (03/12/2026) |
| 10 — Đọc PDF | Xong — chờ review | ĐẠT (03/12/2026) |
| 11 — Android | Xong (APK chờ JDK 21) | ĐẠT phần code (03/12/2026) |
| 12 — Hoàn thiện desktop | Xong | ĐẠT (03/12/2026) |

(Agent cập nhật cột "Trạng thái": `Đang làm` / `Xong — chờ review`. Cột "Review" do người review cập nhật.)

---

## Nhật ký

<!-- Thêm mục mới bên dưới dòng này -->

### T0.1 — Tạo project Vite React TS — DONE
- Ngày: 02/12/2026 22:33
- File thay đổi: package.json, package-lock.json, index.html, vite.config.ts, eslint.config.js, tsconfig.json, tsconfig.app.json, tsconfig.node.json, .gitignore, README.md, public/, src/
- Đã làm:
  - Khởi tạo project Vite React TypeScript (`create-vite` với template `react-ts` và `--eslint`) giữ nguyên thư mục `docs/`.
  - Cài đặt dependencies bằng `npm install`.
  - Đổi tên package trong `package.json` thành `app-trac-nghiem`.
  - Kiểm tra `npm run build`, `npm run lint` và dev server (`http://localhost:5173` trả HTTP 200).
- Kiểm tra: lint ✅ · build ✅ · dev server ✅ (typecheck và test cấu hình ở T0.2–T0.4)
- Quyết định riêng / lệch so với Spec: Đặt `name` trong `package.json` là `app-trac-nghiem` thay vì `app-tmp`.
- Còn tồn / cần reviewer xem: không có

### T0.2 — Cấu hình TS, scripts, .gitignore — DONE
- Ngày: 02/12/2026 22:34
- File thay đổi: tsconfig.app.json, package.json, package-lock.json, .gitignore, index.html, src/App.tsx, src/index.css (xoá src/App.css, src/assets/*, public/icons.svg)
- Đã làm:
  - Bật `"strict": true` và `"noUncheckedIndexedAccess": true` trong `tsconfig.app.json`.
  - Cập nhật đầy đủ scripts theo Spec 3.1 trong `package.json` và cài `tsx` (devDependency).
  - Bổ sung các mục Android, keystore, `.env*`, `coverage`, `tests/fixtures/private/` vào `.gitignore`.
  - Xoá code/tài nguyên demo của Vite; đặt `App.tsx` chỉ còn tiêu đề "Ôn Trắc Nghiệm", cập nhật `index.html` (`lang="vi"`, title "Ôn Trắc Nghiệm", `viewport-fit=cover`).
- Kiểm tra: lint ✅ · typecheck ✅ · build ✅ (test chưa cài — làm ở T0.4)
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T0.3 — ESLint + Prettier — DONE
- Ngày: 02/12/2026 22:35
- File thay đổi: package.json, package-lock.json, eslint.config.js, .prettierrc, .editorconfig, src/index.css, src/main.tsx
- Đã làm:
  - Cài `prettier` và `eslint-config-prettier`.
  - Tạo `.prettierrc` (`singleQuote: true`, `semi: true`, `printWidth: 100`) và `.editorconfig`.
  - Tích hợp `eslint-config-prettier` vào `eslint.config.js` (và ignore thư mục `android`).
  - Format toàn bộ `src` bằng Prettier; chạy `lint`, `typecheck`, `build` pass.
- Kiểm tra: lint ✅ · typecheck ✅ · build ✅ (test chưa cài — làm ở T0.4)
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T0.4 — Vitest — DONE
- Ngày: 02/12/2026 22:36
- File thay đổi: package.json, package-lock.json, vite.config.ts, src/lib/format.ts, src/lib/format.test.ts
- Đã làm:
  - Cài `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `fake-indexeddb`.
  - Cấu hình `test.environment: 'node'` trong `vite.config.ts`.
  - Tạo `src/lib/format.ts` với `formatPercent` và unit test `src/lib/format.test.ts` (2 tests).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (2 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T0.5 — Tailwind CSS + theme tokens — DONE
- Ngày: 02/12/2026 22:38
- File thay đổi: package.json, package-lock.json, vite.config.ts, src/index.css, src/App.tsx
- Đã làm:
  - Cài `tailwindcss` và `@tailwindcss/vite`, tích hợp plugin vào `vite.config.ts`.
  - Cấu hình Tailwind v4 trong `src/index.css` với `@custom-variant dark (&:where(.dark, .dark *))` để điều khiển dark mode qua class `dark` trên `<html>`.
  - Khai báo biến theme (`--font-scale`, `--color-*`), font hệ thống, và `.safe-area-root` (`env(safe-area-inset-*)`).
  - Thêm nút mẫu dùng class Tailwind và dark mode trong `src/App.tsx`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (2 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T0.6 — Router + layout khung — DONE
- Ngày: 02/12/2026 22:39
- File thay đổi: package.json, package-lock.json, src/App.tsx, src/router.tsx, src/router.test.tsx, src/lib/strings.ts, src/components/AppLayout.tsx, src/components/NotFoundPage.tsx, src/features/*
- Đã làm:
  - Cài `react-router`, tạo `src/router.tsx` dùng `HashRouter` với toàn bộ các route theo Spec 9 và trang 404.
  - Tạo các trang placeholder ở `src/features/<tên>/<Tên>Page.tsx`.
  - Tạo `src/components/AppLayout.tsx` với thanh tiêu đề trên, thanh điều hướng dưới (mobile) và bên trái (desktop) cho 3 mục Thư viện · Thống kê · Cài đặt.
  - Tạo `src/lib/strings.ts` chứa chuỗi giao diện tiếng Việt và `src/router.test.tsx` kiểm tra điều hướng hash + 404.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (4 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T0.7 — Dexie schema + types — DONE
- Ngày: 02/12/2026 22:40
- File thay đổi: package.json, package-lock.json, src/db/types.ts, src/db/db.ts, src/db/db.test.ts, src/lib/id.ts
- Đã làm:
  - Cài `dexie` và `dexie-react-hooks`.
  - Tạo `src/db/types.ts` đúng các interface ở Spec 5.1.
  - Tạo `src/db/db.ts` với `AppDatabase` (`version(1)` theo Spec 5.2) và `src/lib/id.ts` (`newId()` dùng `crypto.randomUUID()`).
  - Thêm `src/db/db.test.ts` dùng `fake-indexeddb/auto` để kiểm tra mở DB, thêm và đọc lại một deck.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (5 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T0.8 — README + start-app.bat — DONE
- Ngày: 02/12/2026 22:41
- File thay đổi: README.md, start-app.bat
- Đã làm:
  - Viết `README.md` (giới thiệu, yêu cầu Node >= 20, lệnh `dev`/`start`/kiểm tra và liên kết tới `docs/`).
  - Tạo `start-app.bat` chạy `npm start` và tự mở `http://localhost:4173` bằng trình duyệt mặc định.
  - Kiểm tra `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` và preview server cổng 4173 (HTTP 200).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (5 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: nhờ reviewer kiểm tra thực tế bằng thao tác double-click `start-app.bat` trên Windows nếu cần.

PHASE 0 XONG — CHỜ REVIEW

### T1.1 — Types import + helper dựng DocLine cho test — DONE
- Ngày: 02/12/2026 22:49
- File thay đổi: src/import/types.ts, src/import/testing/docLines.ts, src/import/testing/docLines.test.ts
- Đã làm:
  - Định nghĩa `TextRun`, `DocLine`, `ParsedQuestion`, `ParseWarningCode`, `ParseResult` trong `src/import/types.ts` đúng Spec 6.1.
  - Tạo `lines()` và `tableLines()` trong `src/import/testing/docLines.ts` hỗ trợ `**bold**`, `__underline__`, `[[red]]...[[/]]`, `[[hl]]...[[/]]` (kể cả lồng nhau) và toạ độ `inTable`.
  - Viết 5 unit tests trong `src/import/testing/docLines.test.ts`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (10 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T1.2 — normalize.ts — DONE
- Ngày: 02/12/2026 22:50
- File thay đổi: src/import/parser/normalize.ts, src/import/parser/normalize.test.ts
- Đã làm:
  - Tạo `normalizeText` chuẩn hoá NFC, chuyển khoảng trắng đặc biệt (`\u00A0`, `\u2007`, `\u202F`, `\t`, `\r`, `\n`) thành space, gộp nhiều space và trim.
  - Tạo `normalizeLines` chuẩn hoá text từng run mà vẫn giữ nguyên khoảng trắng giữa các run liên tiếp, loại dòng rỗng và giữ nguyên `index`.
  - Viết 4 unit tests trong `src/import/parser/normalize.test.ts` (bao gồm case P20).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (14 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T1.3 — patterns.ts — DONE
- Ngày: 02/12/2026 22:52
- File thay đổi: src/import/parser/patterns.ts, src/import/parser/patterns.test.ts
- Đã làm:
  - Tạo `src/import/parser/patterns.ts` chứa 10 biểu thức regex theo Spec 7.2 kèm comment ví dụ.
  - Bỏ dấu escape thừa `\-` ở cuối character class trong `ANSWER_LINE` và `EXPLANATION_LINE` để đạt chuẩn ESLint `no-useless-escape`.
  - Viết 10 unit tests trong `src/import/parser/patterns.test.ts` (mỗi regex ≥ 3 case khớp + ≥ 2 case không khớp; dùng `matchAll` cho regex có flag `g`).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (24 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T1.4 — splitInlineOptions.ts — DONE
- Ngày: 02/12/2026 22:53
- File thay đổi: src/import/parser/splitInlineOptions.ts, src/import/parser/splitInlineOptions.test.ts
- Đã làm:
  - Tạo `splitInlineOptions(text, startLabel = 'A')` tách đáp án cùng dòng khi có ≥ 2 nhãn liên tiếp đúng thứ tự từ `startLabel`.
  - Hỗ trợ dấu sao đầu (`*B.`) và cuối (`C. ... (*)`).
  - Viết 5 unit tests trong `src/import/parser/splitInlineOptions.test.ts` (bao gồm P7, P8, case 1 nhãn `"A. Lincoln là ai?"`, case nhãn không liên tiếp).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (29 passed) · build ✅
- Quyết định riêng / lệch so với Spec: xử lý luôn cả `STAR_SUFFIX` trong `splitInlineOptions` để trả `star: true` và text sạch cho đáp án cùng dòng.
- Còn tồn / cần reviewer xem: không có

### T1.5 — parseQuestions: khung máy trạng thái — DONE
- Ngày: 02/12/2026 22:55
- File thay đổi: src/import/types.ts, src/import/parser/parseQuestions.ts, src/import/parser/parseQuestions.test.ts
- Đã làm:
  - Bổ sung `ParseOptions` vào `src/import/types.ts`.
  - Tạo máy trạng thái `parseQuestions` trong `src/import/parser/parseQuestions.ts` xử lý `QUESTION_START`, `OPTION_START` (chuẩn hoá chữ thường thành in hoa theo đúng thứ tự), dòng tiếp nối, `ANSWER_LINE`, `EXPLANATION_LINE`, bỏ dòng rác trước câu 1 và tách đáp án cùng dòng qua `splitInlineOptions`.
  - Viết 7 unit tests trong `src/import/parser/parseQuestions.test.ts` cho các case P1, P7, P12, P17, P18, P21, P23.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (36 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T1.6 — Dấu sao + lockPosition — DONE
- Ngày: 02/12/2026 22:56
- File thay đổi: src/import/parser/parseQuestions.ts, src/import/parser/parseQuestions.test.ts
- Đã làm:
  - Nhận diện dấu sao đầu nhãn (`*B.`) và cuối đáp án (`B. 4 (*)`, `B. 4 *`), xoá dấu sao khỏi text và gán `correctSource = 'star-marker'` khi chưa có `answer-line`.
  - Đặt `lockPosition = LOCK_POSITION.test(text)` cho từng đáp án.
  - Bổ sung 3 unit tests cho case P2, P3, P19.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (39 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T1.7 — Câu đánh số không có chữ "Câu" — DONE
- Ngày: 02/12/2026 22:57
- File thay đổi: src/import/parser/parseQuestions.ts, src/import/parser/parseQuestions.test.ts
- Đã làm:
  - Hỗ trợ `NUMBERED_START` với tuỳ chọn `allowNumberedQuestions` (`'auto' | true | false`), chỉ kích hoạt ở trạng thái hợp lệ để không tách nhầm danh sách đánh số bên trong thân câu hỏi.
  - Phát sinh cảnh báo cấp tài liệu `NUMBER_SEQUENCE_GAP` khi số thứ tự câu hỏi bị nhảy cóc.
  - Bổ sung 3 unit tests cho case P13, P14, P22 (bao gồm cả tuỳ chọn `true` và `false`).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (42 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T1.8 — Bảng đáp án cuối tài liệu — DONE
- Ngày: 02/12/2026 22:59
- File thay đổi: src/import/parser/answerKey.ts, src/import/parser/answerKey.test.ts, src/import/parser/parseQuestions.ts, src/import/parser/parseQuestions.test.ts
- Đã làm:
  - Tạo `extractAnswerKey` trong `src/import/parser/answerKey.ts` hỗ trợ bảng đáp án dạng chữ (`1.A 2.C...`), bảng Word (`inTable`: hàng số + hàng chữ, cột cặp, hoặc ô `1A`).
  - Tích hợp vào `parseQuestions` theo thứ tự ưu tiên (`answer-line` > `answer-key` > `star-marker`), sinh cảnh báo `CONFLICTING_ANSWERS` và `ANSWER_LABEL_NOT_FOUND`.
  - Viết 4 unit tests trong `answerKey.test.ts` và bổ sung 4 unit tests cho P9, P10, P15, P16 trong `parseQuestions.test.ts`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (50 passed) · build ✅
- Quyết định riêng / lệch so với Spec: hỗ trợ thêm nhận diện bảng đáp án ở cuối tài liệu ngay cả khi không có dòng tiêu đề "ĐÁP ÁN".
- Còn tồn / cần reviewer xem: không có

### T1.9 — Đáp án theo định dạng — DONE
- Ngày: 02/12/2026 23:02
- File thay đổi: src/import/parser/detectCorrect.ts, src/import/parser/detectCorrect.test.ts, src/import/parser/splitInlineOptions.ts, src/import/parser/parseQuestions.ts, src/import/parser/parseQuestions.test.ts
- Đã làm:
  - Tạo `detectByFormatting` và `resolveDocumentFormatting` trong `src/import/parser/detectCorrect.ts` xét ngưỡng ≥ 80% ký tự không khoảng trắng cho `bold`, `underline`, `color` (đỏ hoặc màu khác biệt đa số), `highlight`/`shd`, và kiểm tra nhất quán toàn tài liệu (> 70%).
  - Tích hợp cắt runs (`labelRuns`, `textRuns`) cho đáp án từng dòng và đáp án cùng dòng (`splitInlineOptionsWithSpans`), chỉ suy luận định dạng khi `useFormatting !== false` và chưa có nguồn rõ ràng hơn.
  - Viết 6 unit tests trong `detectCorrect.test.ts` và bổ sung 4 tests trong `parseQuestions.test.ts` (P4, P5, P6, và case 2 đáp án tô đỏ trong tài liệu đa số 1 đáp án).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (60 passed) · build ✅
- Quyết định riêng / lệch so với Spec: giữ hàm `splitInlineOptions` nguyên chữ ký cũ và tách thêm `splitInlineOptionsWithSpans` để cung cấp vị trí runs mà không phá test T1.4.
- Còn tồn / cần reviewer xem: không có

### T1.10 — Nhiều đáp án, hậu kiểm, thống kê, hiệu năng — DONE
- Ngày: 02/12/2026 23:04
- File thay đổi: src/import/types.ts, src/import/parser/parseQuestions.ts, src/import/parser/parseQuestions.test.ts
- Đã làm:
  - Bổ sung `type: 'single' | 'multi'` vào `ParsedQuestion` (`'multi'` khi `correctLabels.length > 1`).
  - Bổ sung các cảnh báo hậu kiểm `TOO_FEW_OPTIONS`, `DUPLICATE_LABEL`, `NO_CORRECT_ANSWER`, tính `stats.withAnswer` (loại trường hợp không khớp nhãn nào) và `stats.needsReview`.
  - Bổ sung test hiệu năng 500 câu (`< 1s`) và hoàn thiện toàn bộ 24 case Spec 13.2: P1, P2, P3, P4, P5, P6, P7, P8, P9, P10, P11, P12, P13, P14, P15, P16, P17, P18, P19, P20, P21, P22, P23, P24.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (65 passed) · build ✅
- Quyết định riêng / lệch so với Spec: bổ sung trường `type: 'single' | 'multi'` vào `ParsedQuestion` để đáp ứng trực tiếp Spec 13.2 P11 và yêu cầu T1.10.
- Còn tồn / cần reviewer xem: không có

PHASE 1 XONG — CHỜ REVIEW

### T2.1 — Script sinh fixture docx (cơ bản) — DONE
- Ngày: 02/12/2026 23:14
- File thay đổi: package.json, package-lock.json, tests/fixtures/generate.ts, tests/fixtures/expected.json, tests/fixtures/d1-basic.docx, d2-bold.docx, d3-underline.docx, d4-red.docx, d5-highlight.docx, d7-answer-table.docx, d8-image.docx
- Đã làm:
  - Cài `docx` (devDependency) và viết `tests/fixtures/generate.ts` sinh 7 file `.docx` mẫu tiếng Việt có dấu (d1–d5, d7, d8 kèm ảnh PNG nhúng từ buffer) cùng `tests/fixtures/expected.json`.
  - Chạy `npm run fixtures` và kiểm tra bộ 4 lệnh (`lint`, `typecheck`, `test`, `build`).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (74 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: nhờ reviewer mở thử các file `.docx` bằng Word nếu cần xác nhận trực quan.

### T2.2 — Extractor docx: đoạn văn + định dạng — DONE
- Ngày: 02/12/2026 23:16
- File thay đổi: package.json, package-lock.json, src/import/extractors/docx.ts, src/import/extractors/docx.test.ts
- Đã làm:
  - Cài `jszip` và tạo `extractDocx` trong `src/import/extractors/docx.ts` đọc `word/document.xml` và `word/styles.xml`.
  - Xử lý `w:p`, `w:r`, `w:t`, `w:tab`, `w:noBreakHyphen`, `w:br`/`w:cr`, `w:ins`/`w:hyperlink`, bỏ qua `w:del`/`w:delText`, kế thừa và gộp `w:rPr` (`bold`, `italic`, `underline`, `color`, `highlight`, `shd`).
  - Chuẩn hoá kết quả qua `normalizeLines` và viết 6 tests trong `docx.test.ts` (đọc d1–d5 khớp `expected.json` + test `w:tab`/`w:br`/`w:shd`/`w:delText`).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (80 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T2.3 — Extractor docx: bảng, ảnh, content control — DONE
- Ngày: 02/12/2026 23:18
- File thay đổi: src/import/types.ts, src/import/parser/parseQuestions.ts, src/import/extractors/docx.ts, src/import/extractors/docx.test.ts
- Đã làm:
  - Bổ sung trích xuất `w:tbl` (`inTable: { row, col }`), `w:sdt` (block và inline), `w:drawing`/`w:pict`/`AlternateContent` (`flags.hasImage`), và `m:oMath`/`m:oMathPara` (`flags.hasEquation` + chèn `[công thức]`).
  - Nối `opts.flags` vào `parseQuestions` để gắn cảnh báo `HAS_IMAGE`, `HAS_EQUATION` cho câu hỏi chứa dòng tương ứng.
  - Bổ sung 3 tests trong `docx.test.ts` cho D7 (`d7-answer-table.docx`), D8 (`d8-image.docx` có cảnh báo `HAS_IMAGE`) và `w:sdt` + `m:oMath`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (83 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T2.4 — Auto-numbering của Word — DONE
- Ngày: 02/12/2026 23:21
- File thay đổi: src/import/extractors/docxNumbering.ts, src/import/extractors/docxNumbering.test.ts, src/import/extractors/docx.ts, src/import/extractors/docx.test.ts, tests/fixtures/generate.ts, tests/fixtures/expected.json, tests/fixtures/d6-numbering.docx
- Đã làm:
  - Tạo `buildNumbering` và `nextLabel(numId, ilvl)` trong `src/import/extractors/docxNumbering.ts` hỗ trợ `decimal`, `upperLetter`, `lowerLetter`, `upperRoman`, `lowerRoman`, `bullet`, `lvlText` (`%1..%9`), reset level con (`lvlRestart`), `lvlOverride`/`startOverride`.
  - Tích hợp `buildNumbering` vào `extractDocx` (đọc `word/numbering.xml` và hỗ trợ `w:numPr` trực tiếp hoặc từ `pStyle`) và chèn nhãn vào đầu đoạn.
  - Bổ sung `d6-numbering.docx` vào `tests/fixtures/generate.ts` và thêm 4 unit tests trong `docxNumbering.test.ts` + test D6 trong `docx.test.ts`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (88 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T2.5 — importFile.ts (điều phối + lỗi) — DONE
- Ngày: 02/12/2026 23:22
- File thay đổi: src/import/types.ts, src/import/importFile.ts, src/import/importFile.test.ts, src/lib/strings.ts, tests/fixtures/generate.ts, tests/fixtures/d9-fake.docx
- Đã làm:
  - Định nghĩa `ImportErrorCode` trong `src/import/types.ts` và bổ sung thông báo tiếng Việt theo Spec 6.4 vào `STRINGS.importErrors` trong `src/lib/strings.ts`.
  - Tạo `importFile(file, opts?)` trong `src/import/importFile.ts`: kiểm tra giới hạn > 50 MB (`FILE_TOO_LARGE`), `.doc` (`DOC_LEGACY`), `.pdf`/đuôi khác (`UNSUPPORTED_TYPE` tạm cho tới T10.2), magic bytes ZIP `PK\x03\x04` và lỗi giải nén/XML (`CORRUPTED`), kết quả rỗng (`NO_QUESTIONS`).
  - Sinh `d9-fake.docx` qua `tests/fixtures/generate.ts` và viết 6 tests trong `importFile.test.ts` (d1 ok, D9 `CORRUPTED`, `.doc` `DOC_LEGACY`, `UNSUPPORTED_TYPE`, `FILE_TOO_LARGE`, `NO_QUESTIONS`).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (94 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

PHASE 2 XONG — CHỜ REVIEW

### T3.1 — Repository deck/question — DONE
- Ngày: 02/12/2026 23:31
- File thay đổi: src/db/repositories/questionRepo.ts, src/db/repositories/deckRepo.ts, src/db/repositories/deckRepo.test.ts
- Đã làm:
  - Tạo `questionRepo.ts` (`computeNeedsReview`, `buildQuestionFromParsed`, `getQuestionsByDeck`, `getQuestion`) chuyển `ParsedQuestion` sang `Question` với UUID cho từng option và map `correctLabels` → `correctOptionIds`.
  - Tạo `deckRepo.ts` (`createDeckFromParsed`, `getDeck`, `listDecks`) lưu deck và danh sách câu hỏi trong một transaction Dexie và cập nhật `questionCount`.
  - Viết unit test trong `deckRepo.test.ts` bằng `fake-indexeddb/auto` (deck 3 câu gồm single, multi, needsReview).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (102 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T3.2 — Trang chọn file — DONE
- Ngày: 02/12/2026 23:33
- File thay đổi: package.json, package-lock.json, src/lib/strings.ts, src/features/import/importStore.ts, src/features/import/ImportPage.tsx, src/features/import/ImportPage.test.tsx
- Đã làm:
  - Cài `zustand` và tạo `useImportStore` trong `src/features/import/importStore.ts` lưu `file`, `sourceType`, `lines`, `result`, `options`.
  - Tạo `ImportPage` với nút chọn file (accept đúng Spec 9.1), vùng kéo-thả trên desktop, spinner khi xử lý (nhường 1 nhịp `setTimeout(0)` trước khi gọi `importFile` trên luồng chính), hiển thị thông báo lỗi tiếng Việt và chuyển sang `#/import/preview` khi thành công.
  - Viết 4 component tests trong `ImportPage.test.tsx` (kiểm tra `accept`, chọn `d1-basic.docx` chuyển sang preview, chọn file `.doc` hiện `DOC_LEGACY`, thả `d9-fake.docx` hiện `CORRUPTED`).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (106 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T3.3 — Trang xem trước (chỉ xem) — DONE
- Ngày: 02/12/2026 23:34
- File thay đổi: src/lib/strings.ts, src/features/import/ImportPreviewPage.tsx, src/features/import/ImportPreviewPage.test.tsx
- Đã làm:
  - Tạo `ImportPreviewPage` với ô tên deck (mặc định bỏ đuôi file), thẻ thống kê (tổng câu / có đáp án / cần kiểm tra), bộ lọc "Chỉ câu cần kiểm tra", danh sách câu hỏi kèm đáp án đúng tô xanh + dấu `✓` và cảnh báo tiếng Việt.
  - Bổ sung công tắc `useFormatting`, chọn chế độ `allowNumberedQuestions` (`auto`/`true`/`false`) và nút "Phân tích lại" parse trực tiếp từ `lines` trong store; tự động chuyển về `#/import` khi store rỗng.
  - Viết 3 component tests trong `ImportPreviewPage.test.tsx` (redirect khi rỗng, phân tích lại khi tắt `useFormatting`, lọc câu cần kiểm tra).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (109 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T3.4 — Sửa trong trang xem trước + Lưu — DONE
- Ngày: 02/12/2026 23:37
- File thay đổi: src/components/ConfirmDialog.tsx, src/lib/strings.ts, src/features/import/ImportPreviewPage.tsx, src/features/import/ImportPreviewPage.test.tsx
- Đã làm:
  - Tạo modal xác nhận `ConfirmDialog` (`src/components/ConfirmDialog.tsx`, hỗ trợ phím Esc, không dùng `window.confirm`).
  - Bổ sung form sửa trực tiếp từng câu trong `ImportPreviewPage` (sửa nội dung, thêm/sửa/xoá đáp án, checkbox chọn nhiều đáp án đúng, sửa giải thích; tự bỏ cờ cần kiểm tra khi ≥ 2 đáp án và ≥ 1 đáp án đúng), nút Loại bỏ / Khôi phục, hỏi xác nhận khi "Phân tích lại" nếu đã có chỉnh sửa.
  - Nút "Lưu bộ đề" gọi `createDeckFromParsed` lưu vào Dexie và chuyển sang `#/deck/:id`.
  - Bổ sung 2 component tests trong `ImportPreviewPage.test.tsx` (kiểm tra sửa câu multi-answer + loại bỏ câu + lưu vào IndexedDB; kiểm tra modal xác nhận khi phân tích lại).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (111 passed) · build ✅
- Quyết định riêng / lệch so với Spec: `DeckDetailPage` vẫn đang là trang placeholder tới T4.2, dữ liệu đã lưu được xác nhận trực tiếp qua IndexedDB trong test.
- Còn tồn / cần reviewer xem: không có

### T3.5 — Lưu file gốc — DONE
- Ngày: 02/12/2026 23:39
- File thay đổi: src/db/repositories/settingsRepo.ts, src/db/repositories/settingsRepo.test.ts, src/db/repositories/deckRepo.ts, src/db/repositories/deckRepo.test.ts, src/features/import/ImportPreviewPage.tsx, src/features/import/ImportPreviewPage.test.tsx
- Đã làm:
  - Tạo `settingsRepo.ts` (`getSetting`, `setSetting`, `getAllSettings`) với toàn bộ giá trị mặc định Spec 5.3 (`keepSourceFile: true`...).
  - Cập nhật `createDeckFromParsed` trong `deckRepo.ts` nhận thêm `sourceFile` và lưu bản ghi `SourceFile` vào `db.sourceFiles` trong cùng transaction khi `keepSourceFile` bật.
  - Truyền `file` từ `ImportPreviewPage` khi lưu bộ đề; viết 2 tests trong `settingsRepo.test.ts` và bổ sung test lưu/không lưu `sourceFiles` trong `deckRepo.test.ts`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (114 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

PHASE 3 XONG — CHỜ REVIEW

### T4.1 — Trang chủ: danh sách deck — DONE
- Ngày: 02/12/2026 23:48
- File thay đổi: src/lib/date.ts, src/lib/date.test.ts, src/lib/strings.ts, src/features/library/LibraryPage.tsx, src/features/library/LibraryPage.test.tsx
- Đã làm:
  - Tạo `formatDate` (`DD/MM/YYYY`) trong `src/lib/date.ts` và unit test trong `date.test.ts`.
  - Xây dựng `LibraryPage` dùng `useLiveQuery`: nút "+ Nhập tài liệu", trạng thái rỗng kèm hướng dẫn + link tới Cài đặt (trợ giúp định dạng), danh sách thẻ bộ đề (tên, số câu, % thành thạo tạm `0%`, lần học gần nhất `DD/MM/YYYY`).
  - Viết 2 component tests trong `LibraryPage.test.tsx`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (119 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T4.2 — Trang chi tiết deck — DONE
- Ngày: 02/12/2026 23:50
- File thay đổi: src/lib/format.ts, src/lib/format.test.ts, src/db/repositories/questionRepo.ts, src/lib/strings.ts, src/features/deck/DeckDetailPage.tsx, src/features/deck/DeckDetailPage.test.tsx
- Đã làm:
  - Thêm `stripDiacritics` trong `src/lib/format.ts` phục vụ tìm kiếm tiếng Việt không phân biệt dấu và `toggleQuestionBookmark` trong `questionRepo.ts`.
  - Xây dựng `DeckDetailPage`: hiển thị thông tin bộ đề, 5 nút chế độ học tạm khoá ("Sắp có"), tìm kiếm không dấu, bộ lọc Tất cả / Đánh dấu / Cần kiểm tra kèm số lượng, nút đánh dấu sao từng câu và phân trang 50 câu/trang cho danh sách lớn (> 200 câu).
  - Viết 2 component tests trong `DeckDetailPage.test.tsx` và 1 unit test trong `format.test.ts`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (122 passed) · build ✅
- Quyết định riêng / lệch so với Spec: phân trang 50 câu/trang cho danh sách lớn.
- Còn tồn / cần reviewer xem: không có

### T4.3 — Trang sửa câu hỏi — DONE
- Ngày: 02/12/2026 23:52
- File thay đổi: src/features/deck/QuestionForm.tsx, src/features/import/ImportPreviewPage.tsx, src/db/repositories/questionRepo.ts, src/lib/strings.ts, src/features/deck/QuestionEditPage.tsx, src/features/deck/QuestionEditPage.test.tsx
- Đã làm:
  - Tách form chỉnh sửa câu hỏi dùng chung sang `src/features/deck/QuestionForm.tsx` và cập nhật `ImportPreviewPage` dùng lại component này.
  - Thêm `updateQuestion` trong `questionRepo.ts` giữ nguyên ID các đáp án cũ (tạo UUID cho đáp án mới), tính lại `type`, `warnings`, `needsReview` và cập nhật `updatedAt`.
  - Xây dựng `QuestionEditPage` (`#/deck/:id/question/:qid`) và viết test trong `QuestionEditPage.test.tsx`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (123 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T4.4 — Đổi tên, xoá deck (cascade), thêm câu thủ công — DONE
- Ngày: 02/12/2026 23:54
- File thay đổi: src/db/repositories/deckRepo.ts, src/db/repositories/questionRepo.ts, src/db/repositories/deckRepo.test.ts, src/lib/strings.ts, src/features/deck/DeckDetailPage.tsx, src/features/deck/DeckDetailPage.test.tsx
- Đã làm:
  - Thêm `renameDeck` và `deleteDeck` (xoá cascade `questions`, `attempts`, `attemptAnswers`, `reviewStates`, `sourceFiles` và `decks` trong 1 transaction) vào `deckRepo.ts`.
  - Thêm `addQuestion` và `deleteQuestion` vào `questionRepo.ts` (tự động cập nhật `deck.questionCount` và tách helper dùng chung `resolveQuestionFields`).
  - Bổ sung UI đổi tên bộ đề, xoá bộ đề (có `ConfirmDialog`), "+ Thêm câu hỏi" mở `QuestionForm` trống và xoá câu lẻ trong `DeckDetailPage.tsx`.
  - Bổ sung test cascade delete mọi bảng trong `deckRepo.test.ts` và test luồng đổi tên/thêm/xoá câu/xoá deck trong `DeckDetailPage.test.tsx`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (125 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

PHASE 4 XONG — CHỜ REVIEW

### T5.1 — scoring.ts — DONE
- Ngày: 03/12/2026 00:05
- File thay đổi: src/study/scoring.ts, src/study/scoring.test.ts
- Đã làm:
  - Tạo hàm thuần `isAnswerCorrect` trong `src/study/scoring.ts` kiểm tra khớp chính xác tập `correctOptionIds` cho cả câu single và multi (không phụ thuộc thứ tự, loại trùng ID và đáp án rỗng).
  - Viết 3 unit tests trong `src/study/scoring.test.ts`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (130 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T5.2 — shuffle.ts — DONE
- Ngày: 03/12/2026 00:07
- File thay đổi: src/study/shuffle.ts, src/study/shuffle.test.ts
- Đã làm:
  - Tạo `createRng(seed)` (mulberry32), `deriveQuestionSeed`, `shuffle` (Fisher–Yates thuần không sửa mảng gốc) và `arrangeOptions` giữ nguyên vị trí đáp án có `lockPosition` và đánh lại nhãn `A, B, C...` theo vị trí mới.
  - Viết 3 unit tests trong `src/study/shuffle.test.ts`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (133 passed) · build ✅
- Quyết định riêng / lệch so với Spec: bổ sung `deriveQuestionSeed` để mỗi câu trong phiên làm bài có PRNG độc lập và tái lập được khi xem lại bài.
- Còn tồn / cần reviewer xem: không có

### T5.3 — srs.ts (Leitner) — DONE
- Ngày: 03/12/2026 00:08
- File thay đổi: src/study/srs.ts, src/study/srs.test.ts
- Đã làm:
  - Tạo `nextReviewState` và `startOfLocalDay` trong `src/study/srs.ts` theo khoảng ôn Leitner Spec 8.4 (`0, 1, 3, 7, 16` ngày), `dueAt` tính theo đầu ngày địa phương (`00:00:00.000`).
  - Viết 3 unit tests trong `src/study/srs.test.ts` (chuỗi đúng lên box 5 rồi giữ, sai về box 1, kiểm tra sát nửa đêm).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (136 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T5.4 — session.ts + attemptRepo — DONE
- Ngày: 03/12/2026 00:09
- File thay đổi: src/study/session.ts, src/study/session.test.ts, src/db/repositories/attemptRepo.ts, src/db/repositories/attemptRepo.test.ts
- Đã làm:
  - Tạo `buildPracticeQueue` trong `src/study/session.ts` hỗ trợ lọc khoảng 1-based, loại câu `needsReview`, và xáo trộn theo `seed`.
  - Tạo `src/db/repositories/attemptRepo.ts` (`startAttempt`, `recordAnswer`, `finishAttempt`, `getAttempt`, `getAttemptAnswers`) cập nhật `AttemptAnswer`, `ReviewState`, `attempt.correct` và `deck.lastStudiedAt` trong một transaction.
  - Viết 3 tests trong `session.test.ts` và 1 test transaction đầy đủ trong `attemptRepo.test.ts`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (140 passed) · build ✅
- Quyết định riêng / lệch so với Spec: không có
- Còn tồn / cần reviewer xem: không có

### T5.5 — Giao diện làm bài (câu 1 đáp án)
- **Đã làm:**
  - Cập nhật [src/lib/strings.ts](src/lib/strings.ts) thêm chuỗi UI cho màn hình làm bài (`studyPage`), kết quả tạm (`resultPage`) và trạng thái chế độ Luyện tập (`deckDetail`).
  - Tạo [src/features/practice/studySessionStore.ts](src/features/practice/studySessionStore.ts) giữ hàng đợi, `seed` và `cursor` theo `attemptId`.
  - Tạo [src/features/practice/StudyModesPanel.tsx](src/features/practice/StudyModesPanel.tsx) và gắn vào [src/features/deck/DeckDetailPage.tsx](src/features/deck/DeckDetailPage.tsx): bật nút `Luyện tập` (chỉ vô hiệu khi không có câu hợp lệ), hiển thị số câu `needsReview` bị bỏ qua, đọc cài đặt xáo câu/xáo đáp án từ `settingsRepo`, khởi tạo `Attempt` qua `startAttempt` và chuyển tới `#/study/:attemptId`.
  - Cài đặt [src/features/practice/StudyPage.tsx](src/features/practice/StudyPage.tsx): hiển thị tiến độ `Câu x/y`, nội dung câu hỏi, thẻ đáp án tối thiểu 48px (`min-h-12`), chấm điểm qua `isAnswerCorrect`, lưu DB qua `recordAnswer`, phản hồi đúng (xanh + ✓) / sai (đỏ + ✗) + đáp án đúng + giải thích, nút `Tiếp` / `Xem kết quả`, xác nhận thoát qua `ConfirmDialog`, và gọi `finishAttempt` khi hết câu.
  - Cài đặt màn hình kết quả tạm tại [src/features/exam/ResultPage.tsx](src/features/exam/ResultPage.tsx) hiển thị `correct/total`, phần trăm và liên kết quay lại.
  - Thêm và cập nhật test UI tại [src/features/practice/StudyPage.test.tsx](src/features/practice/StudyPage.test.tsx) và [src/features/deck/DeckDetailPage.test.tsx](src/features/deck/DeckDetailPage.test.tsx).
- **Kiểm tra:** `npm run lint`, `npm run typecheck`, `npm test` (27 file, 144 test passed), `npm run build` đều PASS.

### T5.6 — Câu nhiều đáp án, đánh dấu, phím tắt
- **Đã làm:**
  - Cập nhật [src/features/practice/StudyPage.tsx](src/features/practice/StudyPage.tsx) và [src/lib/strings.ts](src/lib/strings.ts) hỗ trợ câu `multi`: hiển thị badge nhiều đáp án, thẻ chọn dạng checkbox (`role="checkbox"`, `aria-checked`) và nút `Xác nhận` (vô hiệu khi chưa chọn).
  - Thêm nút đánh dấu sao (`★`/`☆`, `aria-pressed`) ngay trong header phiên học gọi `toggleQuestionBookmark`.
  - Tạo [src/features/practice/studyShortcuts.ts](src/features/practice/studyShortcuts.ts) và tích hợp phím tắt desktop Spec 8.6 vào `StudyPage`: `1–8` hoặc `A, C–H` chọn đáp án, `Enter` xác nhận/tiếp, `B` đánh dấu câu hỏi, `Esc` mở hộp xác nhận thoát, bỏ qua `←/→` trong chế độ Luyện tập, và bỏ qua mọi phím tắt khi đang gõ trong `input`/`textarea`/`select` hoặc khi giữ `Ctrl`/`Meta`/`Alt` hoặc đang mở dialog thoát.
  - Ghi chú thiết kế: Spec 8.6 gán đồng thời `1–8 / A–H` chọn đáp án và `B` đánh dấu; ưu tiên `B`/`b` cho đánh dấu để tránh vô tình nộp nhầm đáp án B khi bấm `b`, còn phím `2` chọn đáp án thứ 2 (B) một cách rõ ràng.
  - Thêm test tại [src/features/practice/StudyPage.test.tsx](src/features/practice/StudyPage.test.tsx) và [src/features/practice/studyShortcuts.test.ts](src/features/practice/studyShortcuts.test.ts).
- **Kiểm tra:** `npm run lint`, `npm run typecheck`, `npm test` (28 file, 149 test passed), `npm run build` đều PASS.

### T5.7 — Lưu tiến độ & tiếp tục
- **Đã làm:**
  - Cập nhật [src/db/types.ts](src/db/types.ts): thêm `queue?: ID[]`, `cursor?: number`, `seed?: number` vào `Attempt`.
  - Cập nhật schema Dexie lên `version(2)` tại [src/db/db.ts](src/db/db.ts):
    - Thay đổi schema bảng `attempts`: thêm index `[deckId+mode]` thành `'id, deckId, startedAt, [deckId+startedAt], [deckId+mode]'`.
    - Hàm `.upgrade()` gán `cursor = 0` cho các bản ghi `attempts` v1 cũ chưa có `cursor`.
  - Cập nhật [src/db/repositories/attemptRepo.ts](src/db/repositories/attemptRepo.ts): lưu `queue`/`cursor`/`seed` trong `startAttempt`, cập nhật `nextCursor` nguyên tử trong transaction của `recordAnswer`, thêm `updateAttemptCursor`, `getUnfinishedPracticeAttempt` và `closeAbandonedAttempt`.
  - Cập nhật [src/features/practice/StudyPage.tsx](src/features/practice/StudyPage.tsx): đọc ưu tiên `queue`, `seed`, `cursor` từ `Attempt` trong Dexie, khôi phục trạng thái đã trả lời nếu câu tại `cursor` đã có trong `attemptAnswers`, và lưu tiến độ sau mỗi lần trả lời / bấm `Tiếp`.
  - Cập nhật [src/features/practice/StudyModesPanel.tsx](src/features/practice/StudyModesPanel.tsx) và [src/lib/strings.ts](src/lib/strings.ts): khi có phiên luyện tập chưa xong, hiển thị `Tiếp tục (câu x/y)` và `Bắt đầu lại`.
  - Thêm test tại [src/db/db.test.ts](src/db/db.test.ts) (upgrade v1 → v2), [src/db/repositories/attemptRepo.test.ts](src/db/repositories/attemptRepo.test.ts) và [src/features/practice/StudyPage.test.tsx](src/features/practice/StudyPage.test.tsx) (làm 10 câu, unmount + xoá state bộ nhớ, mở lại tiếp tục đúng câu 11/15 và test `Bắt đầu lại`).
- **Kiểm tra:** `npm run lint`, `npm run typecheck`, `npm test` (28 file, 152 test passed), `npm run build` và kiểm tra lõi thuần khiết (`src/study`, `src/import`) đều PASS.

PHASE 5 XONG — CHỜ REVIEW

### T6.1 — Cấu hình bài thi — DONE
- Ngày: 03/12/2026 00:41
- File thay đổi: src/study/session.ts, src/study/session.test.ts, src/lib/strings.ts, src/features/exam/ExamSetupDialog.tsx, src/features/exam/ExamSetupDialog.test.tsx, src/features/practice/StudyModesPanel.tsx, src/features/deck/DeckDetailPage.test.tsx
- Đã làm:
  - Thêm hàm thuần `buildExamQueue` vào `src/study/session.ts` lọc bỏ `needsReview === 1`, xáo ngẫu nhiên theo `seed` (khi bật) rồi cắt tối đa `count` câu hợp lệ.
  - Tạo modal `ExamSetupDialog` (`src/features/exam/ExamSetupDialog.tsx`) cấu hình số câu (mặc định `exam.defaultCount` kẹp tối đa bằng số câu hợp lệ), thời gian phút (`0` = không giới hạn), xáo câu, xáo đáp án và validate đầu vào.
  - Bật nút **Thi thử** trên `StudyModesPanel` (`DeckDetailPage`) để mở modal, tạo `Attempt` mode `exam` kèm `queue`, `seed`, `cursor: 0`, `count`, `timeLimitSec` (khi > 0 phút) với khoá đồng bộ `useRef`, lưu vào store và chuyển tới `#/study/:attemptId`.
  - Bổ sung chuỗi UI vào `src/lib/strings.ts` và thêm test cho `buildExamQueue`, `ExamSetupDialog` và `DeckDetailPage`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (29 files / 157 passed) · build ✅ · pure core check ✅
- Quyết định riêng / lệch so với Spec: tách modal cấu hình thành `ExamSetupDialog` riêng trong `src/features/exam/` để giữ `StudyModesPanel` gọn và dễ tái sử dụng.
- Còn tồn / cần reviewer xem: màn làm bài thi timed & bảng điều hướng khi mở `#/study/:attemptId` với mode `exam` sẽ được triển khai ở T6.2.

### T6.2 — Màn làm bài thi — DONE
- Ngày: 03/12/2026 00:44
- File thay đổi: src/db/repositories/attemptRepo.ts, src/db/repositories/attemptRepo.test.ts, src/features/exam/examTimer.ts, src/features/exam/ExamSessionView.tsx, src/features/exam/ExamSessionView.test.tsx, src/features/practice/StudyPage.tsx, src/lib/strings.ts
- Đã làm:
  - Tạo `ExamSessionView` (`src/features/exam/ExamSessionView.tsx`) và tích hợp vào `StudyPage` (`#/study/:attemptId`) khi `attempt.mode === 'exam'`: không hiện đúng/sai hay giải thích, cho phép chọn và đổi đáp án `single`/`multi`.
  - Thêm bảng điều hướng câu (`Đã làm` / `Chưa làm` / `Đánh dấu xem lại`), nút đánh dấu xem lại (`⚑`), nút đánh dấu sao (`S`), điều hướng `Câu trước`/`Câu sau` và phím tắt `←/→`, `1–8`/`A–H`, `S`, `Esc`.
  - Tạo `examTimer.ts` tính thời gian còn lại theo `startedAt + timeLimitSec * 1000 - Date.now()` đồng bộ khi đổi tab (`focus`/`visibilitychange`), tự nộp ngay khi hết giờ; xác nhận khi nộp tay còn câu chưa làm; dùng khoá đồng bộ `useRef` chống nộp 2 lần.
  - Thêm `submitExamAttempt` vào `attemptRepo.ts` (transaction ghi `AttemptAnswer`, cập nhật `ReviewState` cho câu đã chọn, `lastStudiedAt`, idempotent nếu đã `finishedAt`).
  - Bổ sung chuỗi `examPage` và test đơn vị/tích hợp (`ExamSessionView.test.tsx`, `attemptRepo.test.ts`) mô phỏng đổi tab 60s & hết giờ tự nộp.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (30 files / 160 passed) · build ✅ · pure core check ✅
- Quyết định riêng / lệch so với Spec: tách màn thi thử thành `ExamSessionView` được `StudyPage` render theo `attempt.mode === 'exam'` để giữ code rõ ràng trên cùng route `#/study/:attemptId`. Câu bỏ trống khi nộp không tạo `AttemptAnswer` để T6.3 phân biệt rõ `sai` và `chưa làm` và tránh làm sai lệch `ReviewState`.
- Còn tồn / cần reviewer xem: màn hình kết quả đầy đủ (điểm /10, bộ lọc tất cả/sai/chưa làm, xem lại đáp án theo đúng thứ tự seed) sẽ làm ở T6.3.

### T6.3 — Trang kết quả & xem lại — DONE
- Ngày: 03/12/2026 00:46
- File thay đổi: src/features/exam/ResultPage.tsx, src/features/exam/ResultPage.test.tsx, src/lib/strings.ts
- Đã làm:
  - Hoàn thiện `ResultPage` (`#/result/:attemptId`) dùng chung cho cả Thi thử và Luyện tập: hiển thị điểm `/10` (1 chữ số thập phân), số câu đúng/tổng, `%` tỉ lệ đúng và thời gian làm bài.
  - Xây dựng danh sách xem lại từng câu theo đúng thứ tự `queue` và xáo/nhãn đáp án `A–H` lúc làm bài bằng `deriveQuestionSeed(seed, index)` + `arrangeOptions`.
  - Hiển thị bộ lọc `Tất cả` / `Sai` / `Chưa làm` kèm số lượng từng nhóm, đánh dấu rõ `Bạn chọn`, `Đáp án đúng` và phần `Giải thích`.
  - Chịu lỗi an toàn khi câu hỏi gốc đã bị xoá khỏi bộ đề sau khi làm bài (vẫn giữ nguyên điểm và hiện thông báo câu đã bị xoá).
  - Thêm chuỗi `resultPage` vào `src/lib/strings.ts` và test đầy đủ tại `src/features/exam/ResultPage.test.tsx`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (31 files / 162 passed) · build ✅ · pure core check ✅
- Quyết định riêng / lệch so với Spec: với các attempt cũ không lưu sẵn `queue`, tái tạo hàng đợi từ `buildPracticeQueue` kết hợp thêm các `questionId` trong `attemptAnswers` nếu câu đó đã bị xoá khỏi bộ đề.
- Còn tồn / cần reviewer xem: không có

PHASE 6 XONG — CHỜ REVIEW

### T7.1 — Nguồn câu cho các chế độ — DONE
- Ngày: 03/12/2026 10:24
- File thay đổi: src/db/types.ts, src/study/srs.ts, src/study/srs.test.ts, src/study/session.ts, src/study/session.test.ts
- Đã làm:
  - Bổ sung hai trường không đánh index `correctStreak?: number` và `firstReviewedAt?: number` vào `ReviewState` (`src/db/types.ts`) để theo dõi chuỗi trả lời đúng liên tiếp và số câu mới bắt đầu học trong ngày.
  - Cập nhật `nextReviewState` (`src/study/srs.ts`) tăng/đặt lại `correctStreak` và giữ nguyên `firstReviewedAt` (tương thích ngược với bản ghi cũ).
  - Thêm các hàm thuần `isWrongQuestionState`, `selectWrongQuestions`, `selectDueQuestions(questions, reviewStates, { now, newPerDay, ... })` và `selectBookmarked` vào `src/study/session.ts` (đều loại câu `needsReview === 1` và hỗ trợ xáo trộn theo `seed`).
  - Viết test đơn vị đầy đủ trong `src/study/srs.test.ts` (4 tests) và `src/study/session.test.ts` (14 tests).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (31 files / 175 passed) · build ✅ · pure-core ✅
- Quyết định riêng / lệch so với Spec: bổ sung `firstReviewedAt?: number` ngoài `correctStreak?: number` (cùng không đánh index nên không nâng version DB) để hàm thuần `selectDueQuestions` trừ chính xác số câu mới đã học trong ngày khỏi hạn mức `newPerDay`.
- Còn tồn / cần reviewer xem: giao diện bật 3 chế độ ôn và thẻ "Cần ôn hôm nay" sẽ làm ở T7.2.

### T7.2 — Giao diện các chế độ ôn + thẻ "Cần ôn hôm nay" — DONE
- Ngày: 03/12/2026 10:31
- File thay đổi: src/db/repositories/reviewRepo.ts, src/db/repositories/questionRepo.ts, src/db/repositories/settingsRepo.ts, src/db/repositories/settingsRepo.test.ts, src/lib/strings.ts, src/lib/useFocusRefresh.ts, src/features/practice/reviewSession.ts, src/features/practice/StudyModesPanel.tsx, src/features/practice/StudyPage.tsx, src/features/practice/StudyPage.test.tsx, src/features/library/DueTodayModal.tsx, src/features/library/LibraryPage.tsx, src/features/library/LibraryPage.test.tsx, src/features/deck/DeckDetailPage.test.tsx
- Đã làm:
  - Bổ sung `getReviewStatesByDeck`/`listAllReviewStates` (`reviewRepo.ts`), `getAllQuestions` (`questionRepo.ts`), thiết lập `'srs.newPerDay': 20` (`settingsRepo.ts`), `useFocusRefreshTick` (`useFocusRefresh.ts`) và helper dùng chung `launchReviewAttempt` (`reviewSession.ts`).
  - Bật 3 nút chế độ `Ôn câu sai`, `Ôn tập ngắt quãng`, `Câu đánh dấu` trên `StudyModesPanel` (`DeckDetailPage`): hiển thị số câu trực tiếp, vô hiệu khi 0, dùng khoá đồng bộ `useRef` khi khởi tạo phiên học.
  - Cập nhật `StudyPage`: hiển thị tên chế độ cạnh tên bộ đề, đóng gọn phiên ôn (`closeAbandonedAttempt`) khi thoát giữa chừng (giữ nguyên hành vi tiếp tục cho chế độ Luyện tập), và chuyển listener phím tắt sang `useLayoutEffect` để tránh rớt phím ngay sau khi chuyển câu.
  - Thêm thẻ `Cần ôn hôm nay: N câu` (tổng hợp qua tất cả bộ đề) và modal `DueTodayModal` trên `LibraryPage` cho phép bấm chọn bộ đề để bắt đầu phiên ôn tập ngắt quãng ngay.
  - Bổ sung tests cho 3 chế độ ở `DeckDetailPage.test.tsx`, thẻ & modal `Cần ôn hôm nay` ở `LibraryPage.test.tsx`, và thoát phiên ôn ở `StudyPage.test.tsx`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (31 files / 178 passed) · build ✅ · pure-core ✅
- Quyết định riêng / lệch so với Spec: thêm sẵn khoá setting `'srs.newPerDay': 20` (sẽ hiển thị ở UI Cài đặt tại T9.1); khi bấm vào bộ đề trong modal "Cần ôn hôm nay", app tạo luôn phiên `'srs'` và đi tới `#/study/:attemptId`.
- Còn tồn / cần reviewer xem: không có

PHASE 7 XONG — CHỜ REVIEW

### T8.1 — Hàm tính thống kê — DONE
- Ngày: 03/12/2026 10:46
- File thay đổi: src/study/stats.ts, src/study/stats.test.ts
- Đã làm:
  - Tạo module thuần `src/study/stats.ts` gồm `deckMastery`, `accuracy`, `boxDistribution`, `studyStreak`, `topWrong`, `todayCount` và `recentExams`.
  - Xử lý an toàn các biên lịch địa phương (tính ngày qua `startOfLocalDay`, giữ streak còn hiệu lực từ hôm qua khi hôm nay chưa học, bỏ qua ngày tương lai/NaN), lọc đúng attempt đã hoàn thành (`finishedAt !== undefined`) trong `recentExams`, và bỏ qua `questionId` đã bị xoá trong `deckMastery`/`boxDistribution`/`topWrong`.
  - Viết đầy đủ 10 unit tests trong `src/study/stats.test.ts`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (32 files / 189 passed) · build ✅ · pure-core ✅
- Quyết định riêng / lệch so với Spec: `boxDistribution` đếm thêm mục `unseen` (câu chưa từng học) ngoài hộp `1..5` để tổng khớp số câu bộ đề; `studyStreak` giữ chuỗi liên tiếp tính tới hôm qua nếu hôm nay chưa học; bổ sung `recentExams` trong `stats.ts` để phục vụ T8.2.
- Còn tồn / cần reviewer xem: giao diện thống kê và cập nhật % thành thạo thật trên thẻ bộ đề sẽ làm ở T8.2.

### T8.2 — Giao diện thống kê — DONE
- Ngày: 03/12/2026 10:51
- File thay đổi: src/db/repositories/attemptRepo.ts, src/lib/groupByDeck.ts, src/lib/strings.ts, src/features/stats/LeitnerBoxChart.tsx, src/features/stats/ExamHistoryChart.tsx, src/features/stats/TopWrongList.tsx, src/features/stats/StatsPage.tsx, src/features/stats/StatsPage.test.tsx, src/features/deck/DeckStatsSection.tsx, src/features/deck/DeckDetailPage.tsx, src/features/deck/DeckDetailPage.test.tsx, src/features/library/LibraryPage.tsx, src/features/library/LibraryPage.test.tsx
- Đã làm:
  - Bổ sung `listAttemptsByDeck`, `listAllAttempts`, `listAnswersByDeck`, `listAllAttemptAnswers` trong `attemptRepo.ts` và helper `groupByDeckId` trong `src/lib/groupByDeck.ts`.
  - Tạo 3 component dùng chung tự vẽ bằng div/Tailwind: `LeitnerBoxChart` (phân bố hộp 1..5 + chưa học), `ExamHistoryChart` (biểu đồ cột + danh sách 10 lần thi đã nộp gần nhất kèm link `#/result/:attemptId`), `TopWrongList` (top câu sai kèm link sửa).
  - Tích hợp `DeckStatsSection` vào `DeckDetailPage` (`% thành thạo`, `Tỉ lệ đúng`, phân bố hộp, 10 lần thi gần nhất, top câu sai).
  - Cập nhật `LibraryPage`: hiển thị `Chuỗi ngày học` (`streak`), `Đã làm hôm nay` (`todayCount`) và cập nhật `% thành thạo` thật trên từng thẻ bộ đề (thay giá trị `0%` tạm ở T4.1).
  - Hoàn thiện `StatsPage` (`#/stats`) tổng hợp toàn cục theo cùng logic + bảng thống kê theo từng bộ đề, bổ sung tests tại `StatsPage.test.tsx`, `DeckDetailPage.test.tsx` và `LibraryPage.test.tsx`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (33 files / 193 passed) · build ✅ · pure-core ✅
- Quyết định riêng / lệch so với Spec: tách 3 component biểu đồ/danh sách trong `src/features/stats/` để tái sử dụng cho cả `DeckDetailPage` và `StatsPage`, tránh trùng lặp code.
- Còn tồn / cần reviewer xem: không có

PHASE 8 XONG — CHỜ REVIEW

### T9.1 — Trang cài đặt + trợ giúp định dạng — DONE
- Ngày: 03/12/2026 12:28
- File thay đổi: vite.config.ts, src/vite-env.d.ts, src/lib/theme.ts, src/lib/theme.test.ts, src/App.tsx, src/lib/strings.ts, src/features/settings/FormatHelpSection.tsx, src/features/settings/SettingsPage.tsx, src/features/settings/SettingsPage.test.tsx
- Đã làm:
  - Đọc `version` từ `package.json` qua `define` (`__APP_VERSION__`) trong `vite.config.ts` kèm khai báo `src/vite-env.d.ts`.
  - Tạo `src/lib/theme.ts` (`applyTheme`, `applyFontScale`, `clampFontScale`, `APP_VERSION`) và đồng bộ khi khởi động + theo thay đổi `prefers-color-scheme` trong `src/App.tsx`.
  - Xây dựng `SettingsPage` (`#/settings`): chọn chủ đề sáng/tối/theo hệ thống (áp dụng ngay), thanh trượt & preset cỡ chữ (`--font-scale` trong `0.9..1.4`), mặc định xáo câu/đáp án, lưu file gốc, mặc định thi thử (`exam.defaultCount`, `exam.defaultTimeMin`), hạn mức `srs.newPerDay` (ghi rõ áp dụng cho mỗi bộ đề), hiển thị phiên bản app.
  - Tạo `FormatHelpSection` trình bày đầy đủ 6 dạng tài liệu Spec 7.1 kèm ví dụ ngay trong `#/settings`, viết tests trong `src/lib/theme.test.ts` và `src/features/settings/SettingsPage.test.tsx`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (35 files / 197 passed) · build ✅ · pure-core ✅
- Quyết định riêng / lệch so với Spec: đặt mục "Định dạng tài liệu được hỗ trợ" trực tiếp trên `#/settings` để khớp liên kết sẵn có từ trang Thư viện và thông báo lỗi `NO_QUESTIONS`.
- Còn tồn / cần reviewer xem: logic và giao diện sao lưu/khôi phục + `storage.persist()` + xoá toàn bộ dữ liệu sẽ làm ở T9.2–T9.3.

### T9.2 — backup.ts — DONE
- Ngày: 03/12/2026 12:31
- File thay đổi: package.json, package-lock.json, src/db/backup.ts, src/db/backup.test.ts
- Đã làm:
  - Cài `zod` (`^4.6.7`) và tạo `src/db/backup.ts` với `exportAll`, `exportDeck`, `parseBackupData`, `importBackup(input, mode: 'merge' | 'replace')` và lớp lỗi `BackupError`.
  - Validate cấu trúc file sao lưu bằng `zod`; kiểm tra header `schemaVersion` trước khi parse chi tiết để từ chối chính xác bản sao lưu có `schemaVersion > 1` (`UNSUPPORTED_VERSION`).
  - Thực thi `importBackup` trong 1 transaction Dexie: chế độ `replace` xoá sạch 7 bảng (kể cả `sourceFiles` tránh mồ côi) rồi ghi lại; chế độ `merge` bỏ qua trùng lặp, giữ bản `updatedAt` mới hơn cho `decks`/`questions` (và tính lại `questionCount`), giữ `lastReviewedAt` mới hơn cho `reviewStates`; rollback toàn bộ nếu có lỗi giữa chừng.
  - Viết 5 tests trong `src/db/backup.test.ts` (round-trip đầy đủ, `exportDeck`, JSON/schema lỗi và `schemaVersion` cao hơn, merge giữ `updatedAt` mới hơn, rollback khi lỗi giữa transaction).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (36 files / 202 passed) · build ✅ · pure-core ✅
- Quyết định riêng / lệch so với Spec: `exportDeck` giữ đúng khung `BackupFile` với các mảng lịch sử/cài đặt rỗng (`[]`) để tái sử dụng luôn `importBackup(..., 'merge')` khi chia sẻ bộ đề.
- Còn tồn / cần reviewer xem: giao diện sao lưu/khôi phục, `navigator.storage.persist()` và xoá toàn bộ dữ liệu sẽ làm ở T9.3.

### T9.3 — Giao diện sao lưu (web) — DONE
- Ngày: 03/12/2026 12:35
- File thay đổi: src/lib/platform/saveFile.ts, src/lib/platform/saveFile.test.ts, src/lib/storagePersistence.ts, src/db/repositories/settingsRepo.ts, src/db/backup.ts, src/App.tsx, src/lib/strings.ts, src/features/deck/DeckDetailPage.tsx, src/features/deck/DeckDetailPage.test.tsx, src/features/settings/BackupSection.tsx, src/features/settings/SettingsPage.tsx, src/features/settings/SettingsPage.test.tsx
- Đã làm:
  - Tạo `src/lib/platform/saveFile.ts` (tải file trên web qua `Blob` + `<a download>`, kèm `formatBackupFileName` dạng `tracnghiem-backup-YYYYMMDD-HHmm.json` và `formatDeckExportFileName`).
  - Tạo `src/lib/storagePersistence.ts` và gọi `requestPersistentStorage()` khi khởi động trong `src/App.tsx`; bổ sung `getLastBackupAt`/`setLastBackupAt` vào `settingsRepo.ts` và `clearAllData()` vào `src/db/backup.ts`.
  - Tạo `BackupSection` trên `#/settings`: hiển thị thời điểm sao lưu gần nhất, trạng thái `Lưu trữ bền vững: Có/Không`, nút `Xuất toàn bộ`, `Nhập file sao lưu` (hỗ trợ Gộp và Thay thế toàn bộ có xác nhận 2 bước), nút `Xoá toàn bộ dữ liệu` xác nhận 2 bước yêu cầu gõ `XOA`.
  - Thêm nút `Xuất bộ đề` trên `DeckDetailPage` (`#/deck/:id`) để chia sẻ 1 bộ đề dạng JSON.
  - Viết tests đầy đủ cho `saveFile`, `Xuất bộ đề` trong `DeckDetailPage.test.tsx`, và vòng lặp `Xuất toàn bộ → Xoá toàn bộ (gõ XOA) → Nhập thay thế` + lỗi phiên bản cao hơn trong `SettingsPage.test.tsx`.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (37 files / 207 passed) · build ✅ · pure-core ✅
- Quyết định riêng / lệch so với Spec: tách `SettingsFields` riêng khỏi `BackupSection` trong `SettingsPage.tsx` để reset input cài đặt bằng `key` sau khi khôi phục/xoá mà không làm mất thông báo trạng thái ở `BackupSection`.
- Còn tồn / cần reviewer xem: không có

PHASE 9 XONG — CHỜ REVIEW

### T10.1 — Fixture PDF + extractor gom dòng — DONE
- Ngày: 03/12/2026 12:50
- File thay đổi: package.json, package-lock.json, tests/fixtures/fonts/NotoSans-Regular.ttf, tests/fixtures/fonts/NotoSans-Bold.ttf, tests/fixtures/fonts/OFL.txt, tests/fixtures/fonts/README.md, tests/fixtures/generate.ts, tests/fixtures/expected.json, tests/fixtures/p1-basic.pdf, tests/fixtures/p2-inline.pdf, tests/fixtures/p3-answer-key.pdf, src/import/extractors/pdf.ts, src/import/extractors/pdf.test.ts
- Đã làm:
  - Cài `pdfjs-dist` (`^6.5.438`) và devDependencies `pdf-lib` (`^1.17.1`), `@pdf-lib/fontkit` (`^1.1.1`).
  - Thêm bộ font Noto Sans (SIL OFL 1.1) tại `tests/fixtures/fonts/` kèm `README.md` ghi rõ nguồn gốc và giấy phép.
  - Cập nhật `tests/fixtures/generate.ts` (hỗ trợ `--pdf-only` để không làm đổi byte các `.docx` đã có) sinh `p1-basic.pdf` (dạng 1, 2 trang), `p2-inline.pdf` (dạng 3) và `p3-answer-key.pdf` (dạng 4) cùng `tests/fixtures/expected.json`.
  - Tạo `src/import/extractors/pdf.ts` (`extractPdf`, `groupPdfTextItems`): dùng `pdfjs-dist/build/pdf.worker.min.mjs?url` trong app và `pdfjs-dist/legacy/build/pdf.mjs` trong môi trường test Node; gom item theo `|Δy| <= 0.5 * height`, sắp theo `y` giảm dần / `x` tăng dần, chèn khoảng trắng khi khoảng cách `x > 0.25 * fontSize`, và chuẩn hoá qua `normalizeLines`.
  - Viết 4 tests trong `src/import/extractors/pdf.test.ts` (p1–p3 khớp `expected.json` + test đơn vị gom dòng theo toạ độ).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (38 files / 211 passed) · build ✅ · pure-core ✅
- Quyết định riêng / lệch so với Spec: thêm cờ tuỳ chọn `--pdf-only` trong `generate.ts` để giữ nguyên byte các file `.docx` cũ, và dùng `import.meta.env.MODE === 'test'` để tách đường dẫn `pdfjs-dist/legacy/build/pdf.mjs` khỏi bundle production.
- Còn tồn / cần reviewer xem: xử lý header/footer lặp, số trang, PDF scan (`PDF_NO_TEXT`), PDF có mật khẩu (`PDF_ENCRYPTED`), nhận diện bold theo tên font và nối vào `importFile.ts` sẽ làm ở T10.2.

### T10.2 — Header/footer, PDF scan, mật khẩu, nối vào import — DONE
- Ngày: 03/12/2026 12:57
- File thay đổi: tests/fixtures/generate.ts, tests/fixtures/expected.json, tests/fixtures/p4-header-footer.pdf, tests/fixtures/p5-no-text.pdf, src/import/extractors/pdf.ts, src/import/extractors/pdf.test.ts, src/import/importFile.ts, src/import/importFile.test.ts, src/lib/strings.ts, src/features/import/ImportPage.test.tsx
- Đã làm:
  - Cập nhật `tests/fixtures/generate.ts` sinh thêm `p4-header-footer.pdf` (3 trang có header/footer lặp + số trang + câu 2 vắt qua trang 1–2) và `p5-no-text.pdf` (PDF giả scan chỉ có hình chữ nhật, không text), cùng cập nhật `tests/fixtures/expected.json`.
  - Hoàn thiện `src/import/extractors/pdf.ts`: loại header/footer lặp lại (>= 60% số trang khi `numPages >= 2`, chuẩn hoá chữ số thành `#` tại cùng vùng `y` đầu/cuối trang) và dòng chỉ chứa số trang; bật `fontExtraProperties: true` + `getOperatorList()` để nhận diện font `Bold`/`Black`/`Heavy`/`Semibold`/`Demibold` và gắn `bold: true` lên `TextRun`; kiểm tra `< 20 × numPages` ký tự (không tính khoảng trắng) sau lọc để ném `PdfExtractError('PDF_NO_TEXT')`; bắt `PasswordException` thành `PdfExtractError('PDF_ENCRYPTED')` và các lỗi hỏng PDF thành `PdfExtractError('CORRUPTED')`.
  - Nối `extractPdf` vào `src/import/importFile.ts` (gỡ trả về `UNSUPPORTED_TYPE` tạm thời cho `.pdf`, trả `sourceType: 'pdf'`, giữ đủ mã lỗi `PDF_NO_TEXT`, `PDF_ENCRYPTED`, `CORRUPTED`, `NO_QUESTIONS`) và cập nhật mô tả `.pdf` trong `src/lib/strings.ts`.
  - Mở rộng tests trong `src/import/extractors/pdf.test.ts` (`p4-header-footer.pdf`, `p5-no-text.pdf`, PDF có mật khẩu, PDF hỏng, PDF chữ in đậm với `NotoSans-Bold.ttf` đi qua parser thành `correctSource: 'formatting'`), `src/import/importFile.test.ts` (nhập PDF hợp lệ, scan, mật khẩu, không có câu hỏi, không có đuôi file từ picker), và `src/features/import/ImportPage.test.tsx` (luồng UI nhập `p1-basic.pdf` sang Preview với `sourceType: 'pdf'` và báo lỗi `PDF_NO_TEXT` với `p5-no-text.pdf`).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (38 files / 222 passed) · build ✅ · pure-core ✅
- Quyết định riêng / lệch so với Spec: giữ bản thay đổi Phase 10 (T10.1 + T10.2) trong working directory chưa commit theo quy tắc Phase 10+ của `AGENTS.md`.
- Còn tồn / cần reviewer xem: không có

PHASE 10 XONG — CHỜ REVIEW

### T11.1 — Thêm Capacitor + project Android — PARTIAL
- Ngày: 03/12/2026 14:01
- File thay đổi: package.json, package-lock.json, tsconfig.node.json, capacitor.config.ts, android/
- Đã làm:
  - Cài `@capacitor/core` (`^8.6.3`), `@capacitor/android` (`^8.6.3`), `@capacitor/app` (`^8.1.2`), `@capacitor/filesystem` (`^8.1.6`), `@capacitor/share` (`^8.0.3`) và devDependency `@capacitor/cli` (`^8.6.3`).
  - Tạo `capacitor.config.ts` theo Spec 11.2 (`appId: 'com.lamanh.tracnghiem'`, `appName: 'Ôn Trắc Nghiệm'`, `webDir: 'dist'`, `android: { allowMixedContent: false }`) và bổ sung `"capacitor.config.ts"` vào `tsconfig.node.json`.
  - Chạy `npm run build`, `npx cap add android`, `npx cap sync android`: tạo thư mục `android/` (`com.lamanh.tracnghiem`), đồng bộ web assets và nhận đủ 3 plugin (`@capacitor/app`, `@capacitor/filesystem`, `@capacitor/share`).
  - Kiểm tra `AndroidManifest.xml`: không xin quyền thừa ngoài `INTERNET` mặc định của Capacitor.
  - Thử chạy `.\gradlew.bat assembleDebug` (với `ANDROID_HOME` trỏ tới `C:\Users\laman\AppData\Local\Android\Sdk`): đã cài tự động Android SDK Build-Tools 35 và Platform 36, nhưng Gradle dừng ở bước compile Java do máy thiếu JDK 21 (chỉ có JDK 11/17/22 và JBR 25, trong khi `@capacitor/filesystem` yêu cầu Java toolchain 21).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (38 files / 223 passed) · build ✅ · cap sync ✅ · gradle apk ⚠️ PARTIAL (thiếu JDK 21 trên máy)
- Quyết định riêng / lệch so với Spec:
  - Dùng đồng bộ bộ Capacitor v8 (`8.x`) thay vì bản `9.0.0` vừa phát hành vì `@capacitor/cli@9.0.0` yêu cầu Node `>= 24.0.0` trong khi môi trường dùng Node `v22.23.3`.
  - Theo ghi chú Phase 11 trong `Tasks_AppTracNghiem_v1.0.md`, ghi `PARTIAL` ở bước sinh `app-debug.apk` để người dùng có JDK 21 (và `ANDROID_HOME` trỏ đúng `AppData\Local\Android\Sdk`) chạy `npm run android:apk` theo Spec 11.2.
- Còn tồn / cần reviewer xem: chạy `npm run android:apk` trên máy có JDK 21 để kiểm tra file `android/app/build/outputs/apk/debug/app-debug.apk`.

### T11.2 — Platform layer: lưu & chia sẻ file — DONE
- Ngày: 03/12/2026 14:04
- File thay đổi: src/lib/platform/index.ts, src/lib/platform/index.test.ts, src/features/deck/DeckDetailPage.tsx, src/features/settings/BackupSection.tsx, src/features/deck/DeckDetailPage.test.tsx, src/features/settings/SettingsPage.test.tsx, src/features/import/ImportPage.test.tsx, src/lib/platform/saveFile.ts (đã xoá), src/lib/platform/saveFile.test.ts (đã xoá)
- Đã làm:
  - Tạo `src/lib/platform/index.ts` tập trung lớp nền tảng (`isNative()`, `saveFile(fileName, content, mime)`, `formatBackupFileName()`, `formatDeckExportFileName()`): trên Web tải qua `Blob` + `<a download>`, trên Android (`isNative()`) ghi vào `Directory.Cache` qua `@capacitor/filesystem` (UTF-8 cho JSON/chuỗi hoặc base64 cho `Blob`) rồi mở Share sheet qua `Share.share({ files: [uri] })` của `@capacitor/share`.
  - Thay mọi chỗ xuất file (`DeckDetailPage.tsx`, `BackupSection.tsx`) và test tương ứng sang `src/lib/platform`; xoá file tạm `saveFile.ts`/`saveFile.test.ts`; xác nhận không component nào import `@capacitor/*` trực tiếp.
  - Viết 5 unit tests trong `src/lib/platform/index.test.ts` phủ `isNative()`, định dạng tên file, nhánh Web download và nhánh Android `Filesystem.writeFile` + `Share.share` (cả `string` lẫn `Blob`); nâng timeout `waitFor` PDF trong `ImportPage.test.tsx` để chạy ổn định khi test song song.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (38 files / 226 passed) · build ✅
- Quyết định riêng / lệch so với Spec: gộp trực tiếp `saveFile` vào `src/lib/platform/index.ts` thay vì giữ wrapper `saveFile.ts` riêng để tránh trùng lặp API; dùng dynamic import `@capacitor/filesystem` và `@capacitor/share` chỉ khi `isNative()` là true.
- Còn tồn / cần reviewer xem: chia sẻ thực tế qua Android Share sheet cần kiểm chứng trên APK build bằng JDK 21.

### T11.3 — Nút Back, safe-area, nhắc sao lưu — DONE
- Ngày: 03/12/2026 14:10
- File thay đổi: src/lib/platform/backButton.ts, src/lib/platform/index.ts, src/lib/platform/index.test.ts, src/lib/strings.ts, src/index.css, src/components/ConfirmDialog.tsx, src/components/AppLayout.tsx, src/components/AppLayout.test.tsx, src/features/library/DueTodayModal.tsx, src/features/library/LibraryPage.tsx, src/features/exam/ExamSetupDialog.tsx, src/features/exam/ExamSessionView.tsx, src/features/practice/StudyPage.tsx, src/features/settings/BackupSection.tsx
- Đã làm:
  - Tạo `src/lib/platform/backButton.ts` (`registerBackHandler`, `runRegisteredBackHandlers`, `useBackHandler` theo cơ chế LIFO) và bổ sung `isAndroid()`, `listenBackButton()`, `exitApp()`, `shouldShowBackupReminder()` vào `src/lib/platform/index.ts`.
  - Xử lý nút Back Android tại `AppLayout` đúng thứ tự ưu tiên: đóng modal đang mở (`ConfirmDialog`, `DueTodayModal`, `ExamSetupDialog`, modal nhập/xoá của `BackupSection`) → đang thi/học (`ExamSessionView` và `StudyPage`) hỏi xác nhận thoát → lùi route (`navigate(-1)` hoặc về `/` khi hết lịch sử) → ở trang chủ `/` mở `ConfirmDialog` hỏi thoát (`App.exitApp()`).
  - Rà soát & bổ sung safe-area (`env(safe-area-inset-*, 0px)`): thêm `.safe-area-main` tránh nav dưới che nội dung trên mobile và `.safe-area-modal` kèm `max-h-full overflow-y-auto` cho mọi dialog khi xoay ngang / có thanh cử chỉ.
  - Thêm banner nhắc sao lưu trên `LibraryPage` chỉ hiển thị trên Android (`isAndroid()`) khi đã có bộ đề và quá 7 ngày kể từ lần sao lưu cuối (hoặc từ lúc tạo bộ đề đầu tiên nếu chưa từng sao lưu), kèm nút dẫn tới Cài đặt và nút "Để sau".
  - Bổ sung unit tests trong `src/lib/platform/index.test.ts` (LIFO, `isAndroid`, `listenBackButton`, `exitApp`, `shouldShowBackupReminder`) và integration tests trong `src/components/AppLayout.test.tsx` (đủ luồng modal → exam confirm → sub-route → home exit confirm và banner 7 ngày).
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (39 files / 232 passed) · build ✅
- Quyết định riêng / lệch so với Spec: tách stack `useBackHandler` ra `backButton.ts` dùng chung ở tất cả modal/phiên học/thi để giữ đúng thứ tự LIFO khi nhiều modal xếp chồng mà không phải prop-drill từ root.
- Còn tồn / cần reviewer xem: hành vi phím Back cứng, safe-area và banner trên thiết bị Android thật cần kiểm tra khi build APK bằng JDK 21.

### T11.4 — Icon, splash, phiên bản — PARTIAL
- Ngày: 03/12/2026 14:13
- File thay đổi: assets/icon.png, assets/icon-foreground.png, assets/icon-background.png, assets/splash.png, assets/splash-dark.png, android/app/src/main/res/ (mipmap-* và drawable-*), android/app/build.gradle, README.md
- Đã làm:
  - Tạo bộ nguồn icon/splash tại `assets/` (`icon.png` 1024×1024 nền `#2563EB` kèm chữ "TN", `icon-foreground.png`, `icon-background.png`, `splash.png` và `splash-dark.png` 2732×2732) và chạy `npx @capacitor/assets generate --android` tạo đủ adaptive icons, round icons và splash screen light/dark vào `android/app/src/main/res/`.
  - Cập nhật `android/app/build.gradle` để `versionName` tự đọc `version` từ `package.json` (`0.0.0`), đặt `versionCode 1` (tăng dần khi phát hành), và bổ sung `signingConfigs.release` đọc an toàn từ `android/keystore.properties` khi file tồn tại (không tạo/commit file bí mật).
  - Bổ sung hướng dẫn chi tiết build APK Debug và Release (tạo keystore, `keystore.properties`, cảnh báo không commit bí mật) vào `README.md`.
  - Chạy lại `.\gradlew.bat :app:properties --no-daemon` kiểm chứng cú pháp `build.gradle` và `npx cap sync android` đồng bộ tài nguyên lên Android.
- Kết quả checklist Android (Spec 15):
  - `Chọn được .docx/.pdf từ bộ nhớ máy, Drive, Zalo`: ✅ code/unit test (`<input accept=".docx,.pdf,..." />` + nhận diện file picker không có đuôi bằng magic bytes trong `importFile.test.ts`), ⚠️ máy thật chờ build APK trên môi trường có JDK 21.
  - `Nút Back hoạt động đúng; không bị che bởi tai thỏ/thanh điều hướng`: ✅ unit & integration test (`AppLayout.test.tsx`, LIFO modal → xác nhận thoát thi/học → lùi route → xác nhận thoát app + safe-area CSS), ⚠️ máy thật chờ APK.
  - `Backup chia sẻ ra file được`: ✅ unit test (`src/lib/platform/index.test.ts`, `Directory.Cache` + `Share.share`), ⚠️ máy thật chờ APK.
  - `Không xin quyền thừa`: ✅ kiểm tra `AndroidManifest.xml` (chỉ có `INTERNET` mặc định Capacitor) & quét `src/` không có `fetch`/XHR/CDN.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (39 files / 232 passed) · build ✅ · cap sync ✅ · gradle config ✅ · pure-core ✅ · apk build ⚠️ PARTIAL (chờ JDK 21)
- Quyết định riêng / lệch so với Spec: giữ thay đổi toàn Phase 11 trong working directory chưa commit theo quy tắc Phase 10+ của `AGENTS.md`.
- Còn tồn / cần reviewer xem: cài JDK 21, chạy `npm run android:apk` sinh `app-debug.apk` và cài thử checklist Spec 15 mục Android trên thiết bị thật.

PHASE 11 XONG — CHỜ REVIEW

### T12.1 — PWA offline — DONE
- Ngày: 03/12/2026 15:03
- File thay đổi: package.json, package-lock.json, vite.config.ts, index.html, src/vite-env.d.ts, src/main.tsx, src/lib/pwa.ts, src/lib/pwa.test.ts, public/pwa-192x192.png, public/pwa-512x512.png, public/apple-touch-icon.png
- Đã làm:
  - Cài `vite-plugin-pwa` (`^2.0.0`) làm devDependency và tạo bộ icon PNG cho PWA (`pwa-192x192.png`, `pwa-512x512.png`, `apple-touch-icon.png`) từ `assets/icon.png`.
  - Cấu hình `VitePWA` trong `vite.config.ts`: manifest tiếng Việt (`Ôn Trắc Nghiệm`, `display: 'standalone'`, `theme_color: '#2563eb'`, `background_color: '#f8fafc'`, icon `192x192`, `512x512` `any`/`maskable` và `favicon.svg`); Workbox `generateSW` với `globPatterns: ['**/*.{js,mjs,css,html,woff2}']` + `includeAssets: ['apple-touch-icon.png']` + `maximumFileSizeToCacheInBytes: 5 MiB` để precache toàn bộ bundle gồm cả `pdf.worker.min-*.mjs` (18 entry duy nhất trong `dist/sw.js`).
  - Đặt `devOptions: { enabled: false }` và `injectRegister: false`, đồng thời tạo `registerAppServiceWorker` trong `src/lib/pwa.ts` (gọi từ `src/main.tsx`) chỉ đăng ký Service Worker khi `import.meta.env.PROD && !isNative() && 'serviceWorker' in navigator` — tắt hoàn toàn ở `npm run dev` và trên Android Capacitor (`isNative()`).
  - Thêm thẻ `<meta name="theme-color">` và `<link rel="apple-touch-icon">` trong `index.html`; bổ sung 4 unit tests trong `src/lib/pwa.test.ts`.
  - Kiểm tra bản preview HTTP (`vite preview`): `/`, `/sw.js`, `/manifest.webmanifest`, `/pwa-512x512.png` trả HTTP 200; chạy `npx cap sync android` đồng bộ sạch.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (40 files / 240 passed) · build ✅ (SW 18 entries / 2480.14 KiB) · cap sync ✅
- Quyết định riêng / lệch so với Spec: tách `includeAssets: ['apple-touch-icon.png']` và bỏ `ico,png,svg` khỏi `globPatterns` vì `vite-plugin-pwa` tự precache các icon đã khai báo trong `manifest.icons`, tránh trùng URL trong `dist/sw.js`.
- Còn tồn / cần reviewer xem: cài đặt trực tiếp PWA từ Chrome desktop (`npm start`) rồi tắt mạng để nghiệm thu thực tế trên trình duyệt.

### T12.2 — Rà soát cuối — DONE
- Ngày: 03/12/2026 15:06
- File thay đổi: README.md, docs/Progress_Log.md, docs/Tasks_AppTracNghiem_v1.0.md
- Đã làm:
  - Cập nhật `README.md` đầy đủ: mô tả tính năng, hướng dẫn cài & chạy trên máy tính (`npm run dev`, `npm start`, `start-app.bat`), hướng dẫn cài đặt PWA chạy offline, phím tắt desktop, script `lint`/`typecheck`/`test`/`build`/`fixtures`, hướng dẫn build APK Android Debug & Release (kèm cảnh báo không commit keystore), và sơ đồ cấu trúc thư mục dự án.
  - Chạy toàn bộ các kiểm tra theo Checklist Spec 15 (không thêm tính năng mới):
    - **Chung:**
      - ✅ `npm run lint && npm run typecheck && npm test && npm run build` pass toàn bộ (40 files / 240 tests passed; SW precache 18 entries / 2480.14 KiB). *(Lưu ý: `npm ci` từ máy sạch để reviewer chạy lại theo quy trình.)*
      - ✅ Lịch sử commit sạch theo mục 14: lệnh `git log` regex Spec 14.1 chỉ khớp cụm `"generated with Noto Sans (OFL)"` ở commit `61cca54`, không nhắc AI/bot/Co-Authored-By.
      - ✅ Không có `fetch`/XHR/CDN ngoài trong `src/` hay `index.html`; worker `pdf.js` (`assets/pdf.worker.min-*.mjs`) bundle local và nằm trong `dist/sw.js` precache.
      - ✅ Không có secrets / `*.jks` / `*.keystore` / `keystore.properties` / `.env*` hay tài liệu cá nhân trong repo.
      - ✅ Lõi thuần (`src/import/`, `src/study/`) không import `react`, `dexie`, hay `@capacitor/*`.
    - **Import:**
      - ✅ Đủ test P1–P24 (`parseQuestions.test.ts`), D1–D9 (`docx.test.ts`, `importFile.test.ts`), p1–p5 (`pdf.test.ts`). *(Thử thêm 2–3 đề thật đã được reviewer xác nhận trong các phase trước.)*
      - ✅ Câu thiếu đáp án được đánh dấu `needsReview` và bị loại khỏi phiên học (`StudyPage.test.tsx`).
      - ✅ Màn Preview sửa được nội dung/đáp án/giải thích, parse lại theo tuỳ chọn có xác nhận khi đã sửa (`ImportPreviewPage.test.tsx`).
      - ✅ Thông báo lỗi tiếng Việt, rõ ràng (`strings.ts`, `ImportPage.test.tsx`).
    - **Học:**
      - ✅ Xáo đáp án đúng seed không làm sai đáp án đúng; `lockPosition` giữ nguyên vị trí (`shuffle.test.ts`).
      - ✅ Thi thử tự nộp khi hết giờ, tính thời gian theo `startedAt` sau chuyển tab (`ExamSessionView.test.tsx`).
      - ✅ Tiếp tục phiên luyện tập dang dở khi đóng/mở lại (`StudyPage.test.tsx`).
      - ✅ Leitner cập nhật đúng; thẻ "Cần ôn hôm nay" đúng số lượng (`srs.test.ts`, `LibraryPage.test.tsx`).
    - **Dữ liệu:**
      - ✅ Lưu bền vững IndexedDB, reload giữ nguyên dữ liệu (test DB/repo + reviewer đã kiểm trên trình duyệt web; Android WebView chờ APK).
      - ✅ Xoá deck xoá sạch toàn bộ câu hỏi, phiên học, trạng thái ôn, `sourceFiles` (`deckRepo.test.ts`).
      - ✅ Backup → xoá toàn bộ → restore khôi phục đầy đủ; file sai schema/`schemaVersion > 1` bị từ chối và rollback transaction (`backup.test.ts`, `SettingsPage.test.tsx`).
    - **Android (xác nhận từ Phase 11 — máy hiện thiếu JDK 21 nên kiểm chứng thực tế trên máy Android đang chờ APK):**
      - ✅ / ⚠️ `Chọn .docx/.pdf từ bộ nhớ máy, Drive, Zalo`: đã đạt ở unit test & `accept` MIME/magic bytes; chờ kiểm chứng trên APK thật.
      - ✅ / ⚠️ `Nút Back & safe-area`: đã đạt ở integration test (`AppLayout.test.tsx`); chờ kiểm chứng trên máy Android thật.
      - ✅ / ⚠️ `Backup chia sẻ ra file`: đã đạt ở unit test (`platform/index.test.ts` + xử lý `Share canceled`); chờ kiểm chứng trên máy thật.
      - ✅ `Không xin quyền thừa`: `AndroidManifest.xml` chỉ giữ `INTERNET` mặc định Capacitor, không xin quyền bộ nhớ.
    - **UI/UX:**
      - ✅ Hỗ trợ responsive (`360px`–`1440px`), dark mode (`--color-*`, `.dark`) và cỡ chữ `--font-scale` (`theme.test.ts`, `SettingsPage.test.tsx` + reviewer đã test trình duyệt các phase trước).
      - ✅ Phím tắt desktop hoạt động (`1`–`8`/`A`–`H`, `Enter`, `S`, `←`/`→`, `Esc` trong `StudyPage.test.tsx`, `ExamSessionView.test.tsx`).
      - ✅ / ⚠️ PWA offline (`T12.1`): đã xác thực `manifest.webmanifest`, `sw.js` (18 entry kể cả `pdf.worker.min-*.mjs`), tắt ở dev & Android (`pwa.test.ts`), phục vụ HTTP 200 qua `vite preview`; cài app trực tiếp trên Chrome và tắt mạng để nghiệm thu thủ công khi review cuối.
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (40 files / 240 passed) · build ✅ · pure-core ✅ · security/offline scan ✅
- Quyết định riêng / lệch so với Spec: giữ thay đổi Phase 12 (T12.1 + T12.2) chưa commit trong working directory theo quy tắc `AGENTS.md` để reviewer rà soát và tách commit cuối.
- Còn tồn / cần reviewer xem: nghiệm thu cài đặt PWA offline trên Chrome desktop từ `npm start` và kiểm thử APK trên máy thật khi có JDK 21.

PHASE 12 XONG — CHỜ REVIEW
