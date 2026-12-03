# Danh sách Task — App Ôn Trắc Nghiệm

| Mục | Giá trị |
|---|---|
| Phiên bản | v1.0 · 02/12/2026 |
| Tài liệu gốc | [Spec_AppTracNghiem_v1.0.md](Spec_AppTracNghiem_v1.0.md) (gọi tắt là **Spec**) |
| Ghi tiến độ | [Progress_Log.md](Progress_Log.md) |
| Kết quả review | [Review_Log.md](Review_Log.md) |

---

## A. Quy trình bắt buộc cho mỗi task (đọc kỹ trước khi làm)

> **Thay đổi từ Phase 10 (03/12/2026): agent chỉ code, reviewer mới commit.**
> Agent **không** chạy `git add` / `commit` / `push` / `stash` / `reset` / `checkout` / `restore` / `rebase`. Chỉ được dùng các lệnh đọc (`git status`, `git diff`, `git log`). Mọi thay đổi để nguyên trong thư mục làm việc cho tới khi reviewer review xong. Reviewer sẽ sửa lỗi rồi commit và push. Dòng `Commit:` trong mỗi task là **message gợi ý cho reviewer**, agent không tự commit.

0. Trước khi bắt đầu một Phase mới: chạy `git status`. Nếu còn thay đổi chưa commit, tức là Phase trước chưa review xong → **dừng lại** và báo người dùng.
1. **Chỉ làm 1 task một lần**, theo đúng thứ tự từ trên xuống. Không làm trước task sau, không gộp task.
2. Trước khi bắt đầu: mở [Review_Log.md](Review_Log.md). Nếu có mục **"Cần sửa"** chưa đánh dấu xong → **sửa các mục đó trước**, rồi mới làm task mới.
3. Đọc phần Spec được trỏ tới trong task (cột "Đọc Spec").
4. Chỉ tạo/sửa các file nêu trong task. Cần sửa file khác → được phép nếu bắt buộc, nhưng phải ghi rõ lý do trong log.
5. Chạy **bộ kiểm tra** (từ T0.4 trở đi):
   ```powershell
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```
   Tất cả phải pass. Lỗi thì sửa, **không** được xoá/skip test, **không** thêm `// @ts-ignore`, `eslint-disable` để lách.
6. Ghi log vào [Progress_Log.md](Progress_Log.md) theo mẫu (mục C bên dưới). Mục "File thay đổi" phải **đầy đủ** (kể cả `package.json`, `package-lock.json`, file test) để reviewer tách commit theo task.
7. Đánh dấu `[x]` cho task trong file này.
8. **Không commit, không push.** Để nguyên thay đổi rồi chuyển sang task tiếp theo trong cùng Phase.
9. **Hết một Phase → DỪNG LẠI.** Ghi dòng `PHASE X XONG — CHỜ REVIEW` vào log rồi báo cho người dùng. Không làm Phase tiếp theo khi chưa có review.
10. (Reviewer) Review → sửa lỗi → commit theo task, message có mã task ở cuối (vd `feat(pdf): add PDF text extraction (T10.1)`), tuân thủ Spec mục 14 (**cấm mọi nhắc tới AI**) → push.

### Khi bị kẹt
- Thử tối đa 3 cách. Vẫn không được → ghi log trạng thái `BLOCKED`, mô tả lỗi (dán thông báo lỗi), những gì đã thử, rồi **dừng lại** báo người dùng. Không tự ý đổi kiến trúc/thư viện so với Spec.
- Nếu Spec mơ hồ: chọn cách đơn giản nhất phù hợp Spec, ghi vào mục "Quyết định riêng" trong log.

---

## B. Quy ước dùng chung

- Ngôn ngữ code: TypeScript strict. Tên biến/hàm tiếng Anh. Chuỗi hiển thị tiếng Việt, đặt trong `src/lib/strings.ts`.
- Test đặt cạnh file nguồn: `foo.ts` → `foo.test.ts`.
- Tên test bắt đầu bằng mã case trong Spec nếu có, ví dụ: `it('P7: splits 4 inline options', ...)`.
- Không thêm thư viện ngoài danh sách Spec mục 3. Cần thêm → ghi lý do vào log.
- Không gọi mạng (`fetch`, CDN) trong code ứng dụng.
- Lõi thuần (`src/import/**`, `src/study/**`) **không** import React, Dexie, Capacitor.

---

## C. Mẫu ghi log (copy vào cuối Progress_Log.md)

```markdown
### T1.3 — Regex patterns — DONE
- Ngày: 03/12/2026 14:20
- File thay đổi: src/import/parser/patterns.ts, src/import/parser/patterns.test.ts
- Đã làm: (2–5 gạch đầu dòng ngắn)
- Kiểm tra: lint ✅ · typecheck ✅ · test ✅ (45 passed) · build ✅
- Commit: chưa (chờ reviewer)
- Quyết định riêng / lệch so với Spec: (không có / mô tả)
- Còn tồn / cần reviewer xem: (không có / mô tả)
```
Trạng thái: `DONE` · `PARTIAL` (làm được một phần, ghi rõ phần thiếu) · `BLOCKED`.

---

## D. Danh sách task

Ký hiệu: **Đọc Spec** = mục cần đọc · **Xong khi** = tiêu chí chấp nhận.

---

### PHASE 0 — Khởi tạo dự án

- [x] **T0.1 — Tạo project Vite React TS**
  - Đọc Spec: 3, 4
  - Làm:
    ```powershell
    npm create vite@latest app-tmp -- --template react-ts
    Get-ChildItem app-tmp -Force | Move-Item -Destination .
    Remove-Item app-tmp
    npm install
    ```
    Nếu bị hỏi thêm câu nào (dùng bản thử nghiệm, tự cài và chạy...) → chọn **No**. Giữ nguyên thư mục `docs/`.
  - Xong khi: `npm run dev` mở được trang mặc định của Vite.
  - Commit: `chore: scaffold vite react-ts project (T0.1)`

- [x] **T0.2 — Cấu hình TS, scripts, .gitignore**
  - Đọc Spec: 3, 3.1, 12 (dòng Phase 0)
  - Làm:
    - `tsconfig.app.json`: `"strict": true`, `"noUncheckedIndexedAccess": true`.
    - `package.json`: thêm đủ scripts ở Spec 3.1 (scripts android để đó, chưa chạy). Cài `tsx` (dev) cho script `fixtures`.
    - `.gitignore`: `node_modules`, `dist`, `coverage`, `android/app/build`, `android/.gradle`, `*.jks`, `*.keystore`, `keystore.properties`, `.env*`, `tests/fixtures/private/`.
    - Xoá file demo của Vite (`App.css`, logo, counter) — `App.tsx` chỉ còn tiêu đề "Ôn Trắc Nghiệm".
  - Xong khi: `npm run typecheck` và `npm run build` pass.
  - Commit: `chore: configure typescript strict mode and scripts (T0.2)`

- [x] **T0.3 — ESLint + Prettier**
  - Làm: giữ ESLint của template, thêm `prettier` + `eslint-config-prettier`, file `.prettierrc` (`singleQuote: true`, `semi: true`, `printWidth: 100`), `.editorconfig`. Chạy prettier format toàn bộ `src`.
  - Xong khi: `npm run lint` pass.
  - Commit: `chore: add prettier and lint config (T0.3)`

- [x] **T0.4 — Vitest**
  - Làm: cài `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `fake-indexeddb`. Cấu hình `test` trong `vite.config.ts` (environment mặc định `node`; file test UI dùng comment `// @vitest-environment jsdom`). Tạo `src/lib/format.ts` với hàm `formatPercent(value: number): string` (vd `0.756 → "76%"`) + test.
  - Xong khi: bộ kiểm tra 4 lệnh (mục A.5) pass.
  - Commit: `test: set up vitest (T0.4)`

- [x] **T0.5 — Tailwind CSS + theme tokens**
  - Làm: cài Tailwind theo hướng dẫn chính thức cho Vite. Dark mode bằng class `dark` trên `<html>`. Thêm CSS cho safe-area (`padding: env(safe-area-inset-*)`) ở layout gốc. Font hệ thống (không tải font từ mạng).
  - Xong khi: một nút mẫu có class Tailwind hiển thị đúng; thêm class `dark` vào `<html>` bằng DevTools thì đổi màu.
  - Commit: `feat(ui): add tailwind and theme base (T0.5)`

- [x] **T0.6 — Router + layout khung**
  - Đọc Spec: 9
  - Làm: `src/router.tsx` dùng **HashRouter**, tạo trang placeholder (chỉ có tiêu đề) cho mọi route trong bảng Spec 9, đặt ở `src/features/<tên>/<Tên>Page.tsx`. Layout: thanh trên (tên app) + điều hướng dưới trên mobile / bên trái trên desktop (Thư viện · Thống kê · Cài đặt). Trang 404 đơn giản. Tạo `src/lib/strings.ts`.
  - Xong khi: bấm điều hướng chuyển được giữa các trang; URL dạng `#/stats`.
  - Commit: `feat(ui): add router and app layout (T0.6)`

- [x] **T0.7 — Dexie schema + types**
  - Đọc Spec: 5.1, 5.2, 5.3
  - Làm: cài `dexie`, `dexie-react-hooks`. Tạo `src/db/types.ts` (copy nguyên types Spec 5.1), `src/db/db.ts` (schema Spec 5.2), `src/lib/id.ts` (`newId()` dùng `crypto.randomUUID()`). Test (dùng `fake-indexeddb/auto`): mở DB, thêm và đọc lại 1 deck.
  - Xong khi: test pass.
  - Commit: `feat(db): add dexie schema and types (T0.7)`

- [x] **T0.8 — README + start-app.bat**
  - Đọc Spec: 11.1
  - Làm: `README.md` (giới thiệu ngắn, yêu cầu Node, lệnh chạy dev/start, link tới docs). `start-app.bat`: `npm start` và mở `http://localhost:4173` bằng trình duyệt mặc định.
  - Xong khi: double-click `start-app.bat` chạy được app.
  - Commit: `docs: add readme and start script (T0.8)`
  - ⏸ **Hết Phase 0 → DỪNG, chờ review.**

---

### PHASE 1 — Parser lõi (chỉ logic thuần, chưa đọc file thật)

- [x] **T1.1 — Types import + helper dựng DocLine cho test**
  - Đọc Spec: 6.1
  - Làm:
    - `src/import/types.ts`: copy types Spec 6.1.
    - `src/import/testing/docLines.ts`: hàm `lines(src: string): DocLine[]` — tách theo `\n`, mỗi dòng thành runs, hỗ trợ đánh dấu mini:
      - `**chữ**` → bold · `__chữ__` → underline · `[[red]]chữ[[/]]` → color `FF0000` · `[[hl]]chữ[[/]]` → highlight `yellow`.
    - Hàm `tableLines(rows: string[][], startIndex?: number): DocLine[]` → mỗi ô 1 DocLine có `inTable: { row, col }`.
    - Test cho chính 2 helper này.
  - Xong khi: `lines('**B.** 4')` trả về 1 DocLine, text `"B. 4"`, run đầu bold.
  - Commit: `feat(parser): add import types and test helpers (T1.1)`

- [x] **T1.2 — normalize.ts**
  - Đọc Spec: 6.2 bước 6, test P20
  - Làm: `normalizeText(s: string): string` — NFC, ` `/` `/` ` → space, gộp nhiều space, trim. `normalizeLines(lines: DocLine[]): DocLine[]` — chuẩn hoá text từng run, bỏ dòng rỗng, **giữ nguyên `index`**.
  - Xong khi: test P20 + test bỏ dòng rỗng giữ index.
  - Commit: `feat(parser): add text normalization (T1.2)`

- [x] **T1.3 — patterns.ts**
  - Đọc Spec: 7.2
  - Làm: copy toàn bộ regex Spec 7.2, mỗi regex có comment ví dụ. Test: mỗi regex ≥ 3 trường hợp khớp + 2 trường hợp không khớp. Lưu ý regex có flag `g` (`INLINE_OPTION`, `ANSWER_KEY_PAIR`) phải reset `lastIndex` hoặc dùng `matchAll`.
  - Xong khi: test pass.
  - Commit: `feat(parser): add regex patterns (T1.3)`

- [x] **T1.4 — splitInlineOptions.ts**
  - Đọc Spec: 7.1 Dạng 3, 7.3
  - Làm: `splitInlineOptions(text: string): { before: string; options: { label: string; text: string; star: boolean }[] } | null` — chỉ tách khi có ≥ 2 nhãn **liên tiếp đúng thứ tự** bắt đầu từ nhãn được chỉ định (mặc định `A`). Thêm tham số `startLabel` để xử lý dòng thứ 2 bắt đầu từ `C`.
  - Xong khi: test P7, P8 + case "A. Lincoln là ai?" không bị tách (chỉ 1 nhãn).
  - Commit: `feat(parser): split inline options (T1.4)`

- [x] **T1.5 — parseQuestions: khung máy trạng thái**
  - Đọc Spec: 7.3 (bước 2), 7.1 Dạng 1
  - Làm: `src/import/parser/parseQuestions.ts` — `parseQuestions(lines, opts?) => ParseResult`. Ở task này chỉ xử lý: `QUESTION_START`, `OPTION_START` (đúng thứ tự nhãn, nhận cả chữ thường → in hoa), dòng tiếp nối, `ANSWER_LINE` (1 đáp án), `EXPLANATION_LINE`, dòng rác trước câu 1, gọi `splitInlineOptions`.
  - Xong khi: test P1, P7, P12, P17, P18, P21, P23 pass.
  - Commit: `feat(parser): parse questions state machine (T1.5)`

- [x] **T1.6 — Dấu sao + lockPosition**
  - Đọc Spec: 7.3 bước 3, 5
  - Làm: nhận `*B.` và `B. ... (*)`, xoá dấu khỏi text, nguồn `star-marker`. Đặt `lockPosition` theo `LOCK_POSITION`.
  - Xong khi: test P2, P3, P19.
  - Commit: `feat(parser): support star markers and locked options (T1.6)`

- [x] **T1.7 — Câu đánh số không có chữ "Câu"**
  - Đọc Spec: 7.3 (điều kiện `NUMBERED_START`), 7.5
  - Làm: heuristic + option `allowNumberedQuestions` (`'auto' | true | false`). Cảnh báo `NUMBER_SEQUENCE_GAP`.
  - Xong khi: test P13, P14, P22.
  - Commit: `feat(parser): detect numbered questions (T1.7)`

- [x] **T1.8 — Bảng đáp án cuối tài liệu**
  - Đọc Spec: 7.1 Dạng 4, 7.3 bước 1 và 3
  - Làm: `answerKey.ts` — `extractAnswerKey(lines): { key: Map<number, string[]>; consumedIndexes: Set<number> }` hỗ trợ dạng chữ và dạng bảng (`inTable`: hàng số + hàng chữ, hoặc ô "1A"). Tích hợp vào parser theo thứ tự ưu tiên; cảnh báo `CONFLICTING_ANSWERS`, `ANSWER_LABEL_NOT_FOUND`.
  - Xong khi: test P9, P10, P15, P16.
  - Commit: `feat(parser): support answer key tables (T1.8)`

- [x] **T1.9 — Đáp án theo định dạng**
  - Đọc Spec: 7.4
  - Làm: `detectCorrect.ts` — `detectByFormatting(options: { labelRuns: TextRun[]; textRuns: TextRun[] }[]): { labels: string[]; feature?: string; ambiguous: boolean }` + bước kiểm tra toàn tài liệu (> 70%). Tích hợp vào parser (chỉ khi `useFormatting !== false`).
  - Xong khi: test P4, P5, P6 + 1 test "2 đáp án cùng tô đỏ trong tài liệu mà đa số câu chỉ 1" → needsReview.
  - Commit: `feat(parser): infer answers from formatting (T1.9)`

- [x] **T1.10 — Nhiều đáp án, hậu kiểm, thống kê, hiệu năng**
  - Đọc Spec: 7.3 bước 4, 6; test P11, P24
  - Làm: `type: 'multi'` khi > 1 đáp án; các cảnh báo `TOO_FEW_OPTIONS`, `DUPLICATE_LABEL`, `NO_CORRECT_ANSWER`; tính `needsReview`; `stats`. Test hiệu năng 500 câu sinh tự động < 1 giây.
  - Xong khi: **toàn bộ P1–P24** pass. Ghi vào log danh sách P-case đã có test.
  - Commit: `feat(parser): multi-answer support and validation (T1.10)`
  - ⏸ **Hết Phase 1 → DỪNG, chờ review.**

---

### PHASE 2 — Đọc file Word (.docx)

- [x] **T2.1 — Script sinh fixture docx (cơ bản)**
  - Đọc Spec: 13.3
  - Làm: cài `docx` (devDependency). `tests/fixtures/generate.ts` sinh vào `tests/fixtures/`: `d1-basic.docx`, `d2-bold.docx`, `d3-underline.docx`, `d4-red.docx`, `d5-highlight.docx`, `d7-answer-table.docx`, `d8-image.docx` (ảnh PNG nhỏ tạo từ buffer trong script), mỗi file 3–5 câu tiếng Việt có dấu. Ghi kèm file `tests/fixtures/expected.json`: số câu + đáp án đúng mong đợi của từng file. Commit cả file .docx đã sinh.
  - Xong khi: `npm run fixtures` chạy được, mở file bằng Word thấy đúng nội dung.
  - Commit: `test(docx): add fixture generator (T2.1)`

- [x] **T2.2 — Extractor docx: đoạn văn + định dạng**
  - Đọc Spec: 6.2 bước 1–4, 6
  - Làm: `src/import/extractors/docx.ts` — `extractDocx(data: ArrayBuffer): Promise<{ lines: DocLine[]; flags: { hasImage: number[]; hasEquation: number[] } }>`. Xử lý `w:p`, `w:r`, `w:t`, `w:tab`, `w:br`, `w:rPr` (b, u, i, color, highlight, shd), bỏ `w:delText`. Test môi trường cần `DOMParser` → dùng `// @vitest-environment jsdom`.
  - Xong khi: test đọc d1–d5 → chạy parser ra đúng `expected.json`.
  - Commit: `feat(docx): extract paragraphs and run formatting (T2.2)`

- [x] **T2.3 — Extractor docx: bảng, ảnh, content control**
  - Đọc Spec: 6.2 bước 3–4
  - Làm: `w:tbl` → DocLine có `inTable`; `w:sdt`; `w:drawing`/`w:pict` → flag `HAS_IMAGE`; `m:oMath` → `HAS_EQUATION` + chèn `[công thức]`. Parser gắn cảnh báo tương ứng vào câu chứa dòng đó.
  - Xong khi: test d7, d8 đúng expected; d8 có cảnh báo `HAS_IMAGE`.
  - Commit: `feat(docx): support tables, images and content controls (T2.3)`

- [x] **T2.4 — Auto-numbering của Word**
  - Đọc Spec: 6.2 bước 5
  - Làm: thêm vào generator `d6-numbering.docx` (câu hỏi dùng numbering `"Câu %1:"` decimal; đáp án dùng numbering upperLetter `"%1."`, mỗi câu bắt đầu lại từ A). `src/import/extractors/docxNumbering.ts`: `buildNumbering(numberingXml: Document | null)` + `nextLabel(numId, ilvl): string | null`. Tích hợp vào `extractDocx`.
  - Xong khi: test đơn vị cho `docxNumbering` (decimal, upperLetter, lowerLetter, restart level con, startOverride) + d6 parse đúng.
  - Commit: `feat(docx): resolve word auto-numbering (T2.4)`

- [x] **T2.5 — importFile.ts (điều phối + lỗi)**
  - Đọc Spec: 6, 6.4
  - Làm: `src/import/importFile.ts` — `importFile(file: File, opts?): Promise<{ ok: true; result: ParseResult; lines: DocLine[] } | { ok: false; code: ImportErrorCode }>`. Kiểm tra magic bytes, đuôi `.doc` → `DOC_LEGACY`, > 50 MB → `FILE_TOO_LARGE`, không có câu → `NO_QUESTIONS`. PDF chưa làm → tạm trả `UNSUPPORTED_TYPE` (sẽ nối ở T10.2). Thêm `d9-fake.docx` (file text đổi đuôi) vào fixture. Đưa thông báo tiếng Việt Spec 6.4 vào `strings.ts`.
  - Xong khi: test D9 → `CORRUPTED`; file `.doc` → `DOC_LEGACY`; d1 → ok.
  - Commit: `feat(import): add import orchestrator and error codes (T2.5)`
  - ⏸ **Hết Phase 2 → DỪNG, chờ review.**

---

### PHASE 3 — Giao diện nhập tài liệu

- [x] **T3.1 — Repository deck/question**
  - Đọc Spec: 5, 2.2
  - Làm: `src/db/repositories/deckRepo.ts`, `questionRepo.ts`. Hàm `createDeckFromParsed(name, sourceType, sourceFileName, parsed: ParsedQuestion[]): Promise<ID>` — chuyển `ParsedQuestion` → `Question` (UUID cho option, `correctLabels` → `correctOptionIds`, `needsReview`), chạy trong 1 transaction, cập nhật `questionCount`. Test bằng `fake-indexeddb`.
  - Xong khi: test tạo deck 3 câu, đọc lại đúng đáp án đúng.
  - Commit: `feat(db): add deck and question repositories (T3.1)`

- [x] **T3.2 — Trang chọn file**
  - Đọc Spec: 9 (`#/import`), 9.1, 6.4
  - Làm: `src/features/import/ImportPage.tsx` — nút chọn file (accept như Spec 9.1), kéo-thả trên desktop, spinner khi đang xử lý, hiện lỗi tiếng Việt. Thành công → lưu kết quả vào store `zustand` (`src/features/import/importStore.ts`: file, lines, result, options) → chuyển `#/import/preview`.
  - Lưu ý (sau review Phase 2): gọi `importFile` trên luồng chính, **không** dùng Web Worker (`DOMParser` không có trong worker). Trước khi gọi, `await new Promise((r) => setTimeout(r, 0))` để spinner kịp hiện. Cài `zustand` ở task này.
  - Xong khi: chọn `d1-basic.docx` trên trình duyệt chuyển sang trang preview; chọn file .doc hiện đúng thông báo.
  - Commit: `feat(import): add file picker page (T3.2)`

- [x] **T3.3 — Trang xem trước (chỉ xem)**
  - Đọc Spec: 9 (`#/import/preview`), 7.5
  - Làm: ô tên deck (mặc định tên file bỏ đuôi), thống kê (tổng câu / có đáp án / cần kiểm tra), bộ lọc "Chỉ câu cần kiểm tra", danh sách câu (nội dung, đáp án, đáp án đúng tô xanh, cảnh báo tiếng Việt), 2 công tắc `useFormatting` và `allowNumberedQuestions` + nút "Phân tích lại" (parse lại từ `lines` trong store, không đọc file lại). Vào thẳng trang khi store rỗng → quay về `#/import`.
  - Xong khi: bật/tắt công tắc thấy kết quả thay đổi.
  - Commit: `feat(import): add parse preview page (T3.3)`

- [x] **T3.4 — Sửa trong trang xem trước + Lưu**
  - Làm: mỗi câu có nút Sửa (sửa nội dung, sửa/thêm/xoá đáp án, chọn đáp án đúng — checkbox để cho phép nhiều đáp án, sửa giải thích) và nút Loại bỏ/Khôi phục. Sửa xong câu được bỏ cờ cần kiểm tra nếu hợp lệ (≥ 2 đáp án, ≥ 1 đáp án đúng). "Phân tích lại" khi đã có chỉnh sửa → hỏi xác nhận (sẽ mất chỉnh sửa). Nút **Lưu** → `createDeckFromParsed` → chuyển `#/deck/:id`. Modal xác nhận dùng component `src/components/ConfirmDialog.tsx` (không dùng `window.confirm`).
  - Xong khi: import d1, sửa 1 câu, lưu, F5 trang deck vẫn thấy câu đã sửa.
  - Commit: `feat(import): edit parsed questions and save deck (T3.4)`

- [x] **T3.5 — Lưu file gốc**
  - Đọc Spec: 5.1 (`SourceFile`), 5.3 (`keepSourceFile`)
  - Làm: khi lưu deck và setting `keepSourceFile` (mặc định true) → lưu Blob vào `sourceFiles`. Tạo `src/db/repositories/settingsRepo.ts` (`getSetting`, `setSetting` với giá trị mặc định Spec 5.3).
  - Xong khi: test repo: lưu deck kèm file → có bản ghi `sourceFiles`.
  - Commit: `feat(import): keep original source file (T3.5)`
  - ⏸ **Hết Phase 3 → DỪNG, chờ review.**

---

### PHASE 4 — Thư viện & bộ đề

- [x] **T4.1 — Trang chủ: danh sách deck**
  - Đọc Spec: 9 (`#/`)
  - Làm: dùng `useLiveQuery`. Thẻ deck: tên, số câu, lần học gần nhất (DD/MM/YYYY). Trạng thái rỗng có hướng dẫn + nút "Nhập tài liệu". (% thành thạo để 0% tạm, làm thật ở T8.)
  - Commit: `feat(library): list decks on home page (T4.1)`

- [x] **T4.2 — Trang chi tiết deck**
  - Làm: thông tin deck, các nút chế độ học (tạm disable, ghi "Sắp có"), danh sách câu: tìm kiếm theo nội dung (bỏ dấu khi so sánh), lọc Tất cả / Đánh dấu / Cần kiểm tra, nút đánh dấu sao từng câu. Danh sách > 200 câu phải cuộn mượt (phân trang 50 câu hoặc virtual list tự viết đơn giản).
  - Commit: `feat(deck): add deck detail page (T4.2)`

- [x] **T4.3 — Trang sửa câu hỏi**
  - Đọc Spec: 9 (`#/deck/:id/question/:qid`)
  - Làm: tái sử dụng form sửa ở T3.4 (tách thành `src/features/deck/QuestionForm.tsx` dùng chung). Lưu → cập nhật `updatedAt`, tính lại `needsReview`.
  - Commit: `feat(deck): edit single question (T4.3)`

- [x] **T4.4 — Đổi tên, xoá deck (cascade), thêm câu thủ công**
  - Đọc Spec: 5.2
  - Làm: `deleteDeck(id)` xoá trong 1 transaction: questions, attempts, attemptAnswers, reviewStates, sourceFiles. Đổi tên deck. Nút "Thêm câu hỏi" mở form trống. Xoá câu lẻ (cập nhật `questionCount`).
  - Xong khi: test repo: xoá deck → không còn bản ghi nào có `deckId` đó ở mọi bảng.
  - Commit: `feat(deck): rename, delete and add questions (T4.4)`
  - ⏸ **Hết Phase 4 → DỪNG, chờ review.**

---

### PHASE 5 — Chế độ Luyện tập

- [x] **T5.1 — scoring.ts**
  - Đọc Spec: 8.1
  - Làm: `isAnswerCorrect(q: Pick<Question,'correctOptionIds'>, selected: ID[]): boolean`. Test: single đúng/sai, multi đủ/thiếu/thừa, rỗng.
  - Commit: `feat(study): add answer scoring (T5.1)`

- [x] **T5.2 — shuffle.ts**
  - Đọc Spec: 8.2
  - Làm: `createRng(seed: number)` (mulberry32), `shuffle<T>(arr, rng)`, `arrangeOptions(options, rng, enabled): { option: QuestionOption; displayLabel: string }[]` (giữ `lockPosition` tại chỗ). Test: cùng seed cùng kết quả; lock giữ vị trí; nhãn A,B,C... theo vị trí mới.
  - Commit: `feat(study): add seeded shuffle (T5.2)`

- [x] **T5.3 — srs.ts (Leitner)**
  - Đọc Spec: 8.4
  - Làm: `nextReviewState(prev: ReviewState | undefined, ctx: { questionId; deckId }, isCorrect: boolean, now: number): ReviewState`. Test: chuỗi đúng lên tới box 5 rồi giữ; sai về box 1; dueAt theo đầu ngày địa phương; trường hợp gần nửa đêm.
  - Commit: `feat(study): add leitner scheduling (T5.3)`

- [x] **T5.4 — session.ts + attemptRepo**
  - Đọc Spec: 8.3 (dòng Luyện tập)
  - Làm: `buildPracticeQueue(questions, { range?, shuffle, seed }): ID[]` (loại câu `needsReview`). `src/db/repositories/attemptRepo.ts`: `startAttempt`, `recordAnswer` (ghi AttemptAnswer + cập nhật ReviewState + `deck.lastStudiedAt` trong 1 transaction), `finishAttempt`. Test cả hai.
  - Commit: `feat(study): add practice session and attempt repository (T5.4)`

- [x] **T5.5 — Giao diện làm bài (câu 1 đáp án)**
  - Đọc Spec: 8.3, 9 (`#/study/:attemptId`), 9 yêu cầu UI
  - Làm: `src/features/practice/StudyPage.tsx` + nút "Luyện tập" ở trang deck (bỏ disable). Hiển thị: tiến độ (câu x/y), nội dung, đáp án dạng thẻ lớn ≥ 44px. Chọn → hiện đúng (xanh + ✓) / sai (đỏ + ✗) + đáp án đúng + giải thích → nút "Tiếp". Hết câu → `finishAttempt` → `#/result/:attemptId` (trang kết quả tạm: số đúng/tổng).
  - Commit: `feat(practice): add practice study screen (T5.5)`

- [x] **T5.6 — Câu nhiều đáp án, đánh dấu, phím tắt**
  - Đọc Spec: 8.1, 8.6
  - Làm: câu `multi` → checkbox + nút "Xác nhận". Nút đánh dấu sao trong lúc học. Phím tắt Spec 8.6 (chỉ desktop, không bắt phím khi đang gõ trong input).
  - Commit: `feat(practice): multi-answer, bookmark and shortcuts (T5.6)`

- [x] **T5.7 — Lưu tiến độ & tiếp tục**
  - Làm: lưu thứ tự câu + seed + vị trí hiện tại vào Attempt (thêm trường `queue: ID[]`, `cursor: number`, `seed: number` vào type `Attempt`; nâng `db.version(2)` nếu cần index mới). Trang deck: nếu có attempt luyện tập chưa xong → nút "Tiếp tục (câu x/y)" + "Bắt đầu lại". Ghi rõ thay đổi schema vào log.
  - Xong khi: làm 10 câu, đóng tab, mở lại → tiếp tục đúng câu 11.
  - Commit: `feat(practice): resume unfinished practice (T5.7)`
  - ⏸ **Hết Phase 5 → DỪNG, chờ review.**

---

### PHASE 6 — Chế độ Thi thử

- [x] **T6.1 — Cấu hình bài thi**
  - Làm: modal từ trang deck: số câu (mặc định `exam.defaultCount`, tối đa = số câu hợp lệ), thời gian phút (0 = không giới hạn), xáo câu/xáo đáp án. Tạo attempt mode `exam` với queue ngẫu nhiên N câu.
  - Commit: `feat(exam): add exam setup dialog (T6.1)`

- [x] **T6.2 — Màn làm bài thi**
  - Đọc Spec: 8.3 (dòng Thi thử)
  - Làm: không hiện đúng/sai. Lưu lựa chọn từng câu (cho phép đổi). Bảng điều hướng (đã làm / chưa làm / đánh dấu xem lại). Đồng hồ tính bằng `startedAt + timeLimit - Date.now()` (không đếm tick). Hết giờ → tự nộp. Nộp khi còn câu chưa làm → xác nhận. Nộp → chấm và ghi AttemptAnswer + ReviewState.
  - Xong khi: đổi tab 1 phút quay lại đồng hồ vẫn đúng.
  - Commit: `feat(exam): add timed exam screen (T6.2)`

- [x] **T6.3 — Trang kết quả & xem lại**
  - Đọc Spec: 9 (`#/result/:attemptId`)
  - Làm: điểm /10 (1 chữ số thập phân), %, thời gian làm, danh sách câu (lọc: tất cả / sai / chưa làm) có hiện đáp án đã chọn + đáp án đúng + giải thích, đúng thứ tự & nhãn như lúc làm (dùng seed). Dùng chung cho kết quả luyện tập.
  - Commit: `feat(exam): add result and review page (T6.3)`
  - ⏸ **Hết Phase 6 → DỪNG, chờ review.**

---

### PHASE 7 — Ôn câu sai / Ôn ngắt quãng / Câu đánh dấu

- [x] **T7.1 — Nguồn câu cho các chế độ**
  - Đọc Spec: 8.3, 8.4
  - Làm: trong `session.ts`: `selectWrongQuestions`, `selectDueQuestions(now, newPerDay)`, `selectBookmarked` (hàm thuần nhận dữ liệu đã đọc sẵn). Quy tắc "trả lời đúng 2 lần liên tiếp thì rời danh sách câu sai" (thêm trường `correctStreak` vào `ReviewState` nếu cần, ghi log). Test đầy đủ.
  - Commit: `feat(study): select questions for review modes (T7.1)`

- [x] **T7.2 — Giao diện các chế độ ôn + thẻ "Cần ôn hôm nay"**
  - Làm: bật 3 nút chế độ ở trang deck (hiện số câu, disable khi 0). Trang chủ: thẻ "Cần ôn hôm nay: N câu" (tổng mọi deck) → bấm vào chọn deck để ôn.
  - Commit: `feat(review): add review modes and due card (T7.2)`
  - ⏸ **Hết Phase 7 → DỪNG, chờ review.**

---

### PHASE 8 — Thống kê

- [x] **T8.1 — Hàm tính thống kê**
  - Đọc Spec: 8.5
  - Làm: `src/study/stats.ts` (thuần): `deckMastery`, `accuracy`, `boxDistribution`, `studyStreak(dates, today)`, `topWrong(n)`, `todayCount`. Test đầy đủ.
  - Commit: `feat(stats): add statistics calculations (T8.1)`

- [x] **T8.2 — Giao diện thống kê**
  - Làm: thống kê trên trang chủ (streak, câu hôm nay), trang deck (% thành thạo, tỉ lệ đúng, phân bố hộp, 10 lần thi gần nhất, top câu sai), trang `#/stats` tổng. Biểu đồ cột tự vẽ bằng div/SVG. Cập nhật % thành thạo thật trên thẻ deck (thay giá trị tạm ở T4.1).
  - Commit: `feat(stats): add statistics screens (T8.2)`
  - ⏸ **Hết Phase 8 → DỪNG, chờ review.**

---

### PHASE 9 — Cài đặt & Sao lưu

- [x] **T9.1 — Trang cài đặt + trợ giúp định dạng**
  - Đọc Spec: 5.3, 9 (`#/settings`), 7.1
  - Làm: theme (sáng/tối/theo hệ thống, áp dụng ngay), cỡ chữ (áp dụng qua CSS variable), mặc định xáo trộn & thi thử, số câu mới/ngày. Trang "Định dạng tài liệu được hỗ trợ" trình bày 6 dạng ở Spec 7.1 kèm ví dụ. Hiển thị phiên bản app (đọc từ `package.json` qua `import.meta.env` / define trong Vite).
  - Commit: `feat(settings): add settings and format help (T9.1)`

- [x] **T9.2 — backup.ts**
  - Đọc Spec: 10
  - Làm: cài `zod`. `exportAll(): Promise<BackupFile>`, `exportDeck(id)`, `importBackup(json, mode: 'merge' | 'replace')` trong 1 transaction; từ chối `schemaVersion` cao hơn; validate bằng zod. Test: round-trip, file sai schema, merge giữ bản `updatedAt` mới hơn, lỗi giữa chừng không làm mất dữ liệu cũ.
  - Commit: `feat(backup): add export and import logic (T9.2)`

- [x] **T9.3 — Giao diện sao lưu (web)**
  - Làm: nút Xuất toàn bộ (tải file `tracnghiem-backup-YYYYMMDD-HHmm.json`), Xuất 1 bộ đề (ở trang deck), Nhập file (chọn Gộp/Thay thế, thay thế xác nhận 2 bước). Lưu `lastBackupAt`. Gọi `navigator.storage.persist()` lúc khởi động, hiển thị trạng thái. Nút "Xoá toàn bộ dữ liệu" xác nhận 2 bước (gõ chữ XOA). Tạo `src/lib/platform/saveFile.ts` (bản web: Blob + `<a download>`) để T11.2 bổ sung bản Android.
  - Xong khi: Xuất → Xoá toàn bộ → Nhập → dữ liệu như cũ.
  - Commit: `feat(backup): add backup and restore screens (T9.3)`
  - ⏸ **Hết Phase 9 → DỪNG, chờ review.**

---

### PHASE 10 — Đọc file PDF

- [ ] **T10.1 — Fixture PDF + extractor gom dòng**
  - Đọc Spec: 6.3 bước 1–3
  - Làm: cài `pdfjs-dist`; devDependency `pdf-lib`, `@pdf-lib/fontkit`. Thêm font Noto Sans (giấy phép OFL, ghi nguồn trong `tests/fixtures/fonts/README.md`) để sinh PDF tiếng Việt: `p1-basic.pdf` (dạng 1, 2 trang), `p2-inline.pdf` (dạng 3), `p3-answer-key.pdf` (dạng 4). `src/import/extractors/pdf.ts` — `extractPdf(data: ArrayBuffer): Promise<DocLine[]>`. Trong app: worker qua `?url` (Spec 6.3). Trong test Node: dùng bản `pdfjs-dist/legacy/build/pdf.mjs`.
  - Xong khi: p1–p3 parse đúng expected.
  - Commit: `feat(pdf): extract text lines from pdf (T10.1)`

- [ ] **T10.2 — Header/footer, PDF scan, mật khẩu, nối vào import**
  - Đọc Spec: 6.3 bước 4–7
  - Làm: loại header/footer lặp và số trang; `PDF_NO_TEXT`; `PDF_ENCRYPTED`; bold theo tên font (tín hiệu phụ). Sinh thêm `p4-header-footer.pdf`, `p5-no-text.pdf` (chỉ có hình chữ nhật, không chữ). Nối PDF vào `importFile.ts` (bỏ `UNSUPPORTED_TYPE` tạm ở T2.5).
  - Xong khi: p4 không lẫn header vào câu hỏi; p5 → `PDF_NO_TEXT`; import PDF từ UI chạy được.
  - Commit: `feat(pdf): handle headers, scanned and encrypted pdf (T10.2)`
  - ⏸ **Hết Phase 10 → DỪNG, chờ review.**

---

### PHASE 11 — Android (APK)

> Các bước cần Android Studio/JDK 21. Nếu máy agent không có → làm phần code, ghi `PARTIAL` và để người dùng tự chạy lệnh build theo Spec 11.2.

- [ ] **T11.1 — Thêm Capacitor + project Android**
  - Đọc Spec: 11.2
  - Làm: cài `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/app`, `@capacitor/filesystem`, `@capacitor/share`. `capacitor.config.ts` theo Spec. `npx cap add android`, `npm run android:sync`. Commit thư mục `android/` (trừ phần đã ignore).
  - Xong khi: `npm run android:apk` sinh `app-debug.apk` (hoặc ghi PARTIAL).
  - Commit: `build(android): add capacitor android project (T11.1)`

- [ ] **T11.2 — Platform layer: lưu & chia sẻ file**
  - Đọc Spec: 2.2 ý 3, 10
  - Làm: `src/lib/platform/index.ts`: `isNative()`, `saveFile(name, content, mime)` → web: Blob download; Android: `Filesystem.writeFile` vào `Directory.Cache` rồi `Share.share({ files: [uri] })`. Thay mọi chỗ xuất file bằng hàm này. Không component nào import `@capacitor/*` trực tiếp.
  - Commit: `feat(android): add platform file save and share (T11.2)`

- [ ] **T11.3 — Nút Back, safe-area, nhắc sao lưu**
  - Đọc Spec: 9 (yêu cầu UI), 11.2 cuối
  - Làm: `onBackButton` theo thứ tự: đóng modal → lùi route → ở trang chủ hỏi thoát (`App.exitApp()`); đang thi → hỏi xác nhận. Kiểm tra safe-area. Banner nhắc sao lưu nếu > 7 ngày chưa backup (chỉ trên Android).
  - Commit: `feat(android): handle back button and safe area (T11.3)`

- [ ] **T11.4 — Icon, splash, phiên bản**
  - Làm: `assets/icon.png` 1024×1024 (tự thiết kế đơn giản: chữ "TN" trên nền màu), `npx @capacitor/assets generate --android`. Đặt `versionName` = version `package.json`, `versionCode` tăng dần. Bổ sung hướng dẫn build APK debug + release vào README (keystore **không** commit).
  - Xong khi: APK cài lên máy thật có icon đúng; chạy checklist Android ở Spec 15 và ghi kết quả từng mục vào log.
  - Commit: `build(android): add icons, splash and versioning (T11.4)`
  - ⏸ **Hết Phase 11 → DỪNG, chờ review.**

---

### PHASE 12 — Hoàn thiện desktop

- [ ] **T12.1 — PWA offline**
  - Làm: cài `vite-plugin-pwa`, manifest (tên, icon, `display: standalone`, theme màu), precache toàn bộ asset kể cả worker pdf.js. Chỉ bật service worker ở bản build (không ở dev). Đảm bảo bản Android không bị ảnh hưởng (tắt đăng ký SW khi `isNative()`).
  - Xong khi: `npm start`, cài app từ Chrome, tắt mạng → vẫn mở, import và học được.
  - Commit: `feat(pwa): make desktop app installable offline (T12.1)`

- [ ] **T12.2 — Rà soát cuối**
  - Làm: chạy toàn bộ checklist Spec 15, ghi kết quả từng mục (✅/❌ + ghi chú) vào log. Cập nhật README đầy đủ. Không thêm tính năng mới.
  - Commit: `docs: final checklist and readme update (T12.2)`
  - ⏸ **Hết Phase 12 → DỪNG, chờ review cuối.**
