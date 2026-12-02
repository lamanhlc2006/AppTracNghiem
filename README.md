# App Ôn Trắc Nghiệm

Ứng dụng ôn tập trắc nghiệm cá nhân, chạy hoàn toàn offline trên máy tính (trình duyệt/PWA) và Android (APK qua Capacitor). Toàn bộ dữ liệu được lưu cục bộ trên thiết bị bằng IndexedDB.

## Yêu cầu môi trường

- [Node.js](https://nodejs.org/) phiên bản `>= 20` (khuyến nghị Node 22 LTS).

## Chạy ứng dụng trên máy tính

```powershell
npm install
```

- **Chạy chế độ phát triển** (`http://localhost:5173`):
  ```powershell
  npm run dev
  ```
- **Chạy bản build tối ưu** (`http://localhost:4173`):
  ```powershell
  npm start
  ```
  Hoặc nhấp đúp vào file `start-app.bat` ở thư mục gốc để build, chạy server tại `http://localhost:4173` và tự mở trình duyệt mặc định.

> **Lưu ý:** Dữ liệu học tập trên máy tính được lưu trong IndexedDB gắn với origin `http://localhost:4173`. Không xoá dữ liệu trình duyệt của origin này và nên sao lưu định kỳ khi sử dụng.

## Kiểm tra mã nguồn

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

## Tài liệu dự án

- [Đặc tả xây dựng (Spec)](docs/Spec_AppTracNghiem_v1.0.md)
- [Danh sách task](docs/Tasks_AppTracNghiem_v1.0.md)
- [Nhật ký tiến độ](docs/Progress_Log.md)
- [Nhật ký review](docs/Review_Log.md)
