# Hướng dẫn cho coding agent

Đọc theo thứ tự:
1. [docs/Tasks_AppTracNghiem_v1.0.md](docs/Tasks_AppTracNghiem_v1.0.md) — danh sách task và **quy trình bắt buộc** (mục A).
2. [docs/Review_Log.md](docs/Review_Log.md) — sửa hết mục "Cần sửa" còn mở trước khi làm task mới.
3. [docs/Progress_Log.md](docs/Progress_Log.md) — xem đã làm tới đâu.
4. [docs/Spec_AppTracNghiem_v1.0.md](docs/Spec_AppTracNghiem_v1.0.md) — đặc tả chi tiết, chỉ đọc phần mà task trỏ tới.

Quy tắc cốt lõi:
- **Agent chỉ code, KHÔNG commit, KHÔNG push.** Từ Phase 10 trở đi, reviewer mới là người commit sau khi review xong. Agent **không** được chạy `git add`, `git commit`, `git push`, `git stash`, `git reset`, `git checkout`, `git restore`, `git rebase`. Chỉ được dùng các lệnh đọc như `git status`, `git diff`, `git log`.
- Trước khi bắt đầu Phase mới: chạy `git status`. Nếu còn thay đổi chưa commit, tức là Phase trước chưa review xong → **DỪNG** và báo người dùng.
- Làm **1 task một lần**, đúng thứ tự. Xong task: chạy `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` → ghi log vào `docs/Progress_Log.md` (liệt kê **đủ file đã đổi** để reviewer tách commit) → đánh dấu `[x]` → để nguyên thay đổi trong thư mục làm việc rồi làm task tiếp theo.
- **Hết mỗi Phase phải DỪNG** và chờ review. Reviewer sẽ review, sửa lỗi rồi commit và push.
- Commit (do reviewer làm) theo Conventional Commits, tiếng Anh. **Tuyệt đối không nhắc tới AI**: không `Co-Authored-By`, không "Generated with", không 🤖, không đổi `git config user.*`.
- Không tạo file bí mật trong repo (keystore, `.env`), không gọi mạng trong code app, không thêm thư viện ngoài Spec khi chưa ghi lý do.
- Kẹt sau 3 lần thử → ghi `BLOCKED` vào log và dừng.
