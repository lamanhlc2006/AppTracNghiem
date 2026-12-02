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
