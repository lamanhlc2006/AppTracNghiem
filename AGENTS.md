# Hướng dẫn cho coding agent

Đọc theo thứ tự:
1. [docs/Tasks_AppTracNghiem_v1.0.md](docs/Tasks_AppTracNghiem_v1.0.md) — danh sách task và **quy trình bắt buộc** (mục A).
2. [docs/Review_Log.md](docs/Review_Log.md) — sửa hết mục "Cần sửa" còn mở trước khi làm task mới.
3. [docs/Progress_Log.md](docs/Progress_Log.md) — xem đã làm tới đâu.
4. [docs/Spec_AppTracNghiem_v1.0.md](docs/Spec_AppTracNghiem_v1.0.md) — đặc tả chi tiết, chỉ đọc phần mà task trỏ tới.

Quy tắc cốt lõi:
- Làm **1 task một lần**, đúng thứ tự. Xong task: chạy `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` → ghi log vào `docs/Progress_Log.md` → đánh dấu `[x]` → **1 commit cho 1 task** (có mã task, vd `(T1.3)`) → push.
- **Hết mỗi Phase phải DỪNG** và chờ review.
- Commit theo Conventional Commits, tiếng Anh. **Tuyệt đối không nhắc tới AI**: không `Co-Authored-By`, không "Generated with", không 🤖, không đổi `git config user.*`.
- Không commit bí mật (keystore, `.env`), không gọi mạng trong code app, không thêm thư viện ngoài Spec khi chưa ghi lý do.
- Kẹt sau 3 lần thử → ghi `BLOCKED` vào log và dừng.
