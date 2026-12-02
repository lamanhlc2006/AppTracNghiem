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
