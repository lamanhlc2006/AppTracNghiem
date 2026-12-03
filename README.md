# App Ôn Trắc Nghiệm

Ứng dụng ôn tập trắc nghiệm cá nhân, chạy hoàn toàn offline trên máy tính (trình duyệt / PWA) và Android (APK qua Capacitor). Toàn bộ dữ liệu được lưu cục bộ trên thiết bị bằng IndexedDB, không gửi dữ liệu ra mạng.

## Tính năng chính

- **Nhập tài liệu offline:** đọc file Word (`.docx`) và PDF (`.pdf`, có văn bản) ngay trên thiết bị, tự nhận diện 6 dạng câu hỏi/đáp án phổ biến, giữ thông báo tiếng Việt khi file lỗi hoặc là PDF ảnh scan.
- **Xem trước & chỉnh sửa:** lọc câu cần kiểm tra, sửa nội dung câu hỏi/đáp án/giải thích, bật/tắt nhận đáp án theo định dạng hoặc câu đánh số rồi lưu thành bộ đề.
- **Nhiều chế độ học:**
  - **Luyện tập:** hiện đúng/sai và giải thích ngay, tuỳ chọn xáo câu/đáp án (`lockPosition`), lưu tiến độ làm dở để lần sau học tiếp.
  - **Thi thử:** đếm ngược theo thời gian thực (`startedAt`), bảng điều hướng câu và gắn cờ đánh dấu, tự nộp khi hết giờ.
  - **Ôn tập thông minh:** ôn câu hay sai, ôn theo lịch nhắc lại (Leitner 5 hộp / "Cần ôn hôm nay"), ôn câu đã đánh dấu.
- **Thống kê & Tuỳ biến:** theo dõi chuỗi ngày học, độ chính xác, phân bố hộp Leitner, lịch sử bài thi, top câu hay sai; giao diện Sáng / Tối / Theo hệ thống và chỉnh cỡ chữ.
- **Sao lưu & Khôi phục:** xuất/nhập toàn bộ dữ liệu hoặc chia sẻ riêng từng bộ đề dạng JSON (hỗ trợ Gộp / Thay thế, validate bằng `zod`).

## Yêu cầu môi trường

- [Node.js](https://nodejs.org/) phiên bản `>= 20` (khuyến nghị Node 22 LTS).

## Chạy ứng dụng trên máy tính

```powershell
npm install
```

- **Chạy chế độ phát triển** (`http://localhost:5173`, không bật Service Worker):
  ```powershell
  npm run dev
  ```
- **Chạy bản build tối ưu / PWA** (`http://localhost:4173`):
  ```powershell
  npm start
  ```
  Hoặc nhấp đúp vào file `start-app.bat` ở thư mục gốc để build, chạy server tại `http://localhost:4173` và tự mở trình duyệt mặc định.

### Cài đặt PWA dùng offline trên máy tính

1. Khởi động bản build bằng `npm start` (hoặc `start-app.bat`) và mở `http://localhost:4173` trong Chrome hoặc Edge.
2. Bấm biểu tượng **Cài đặt ứng dụng (Install)** ở thanh địa chỉ trình duyệt để cài thành ứng dụng cửa sổ riêng (`standalone`).
3. Service Worker (`vite-plugin-pwa`) đã precache toàn bộ giao diện, mã nguồn và worker `pdf.js` nên khi tắt mạng vẫn mở, nhập `.docx`/`.pdf` và học bình thường. (Trên Android Capacitor, Service Worker được tắt tự động để tránh xung đột bộ nhớ đệm.)

### Phím tắt trên máy tính

- `1`–`8` hoặc `A`–`H`: chọn đáp án theo thứ tự hiển thị (ở câu nhiều đáp án giúp bật/tắt phương án)
- `Enter`: sang câu tiếp theo (hoặc xác nhận câu nhiều đáp án)
- `S`: đánh dấu / bỏ đánh dấu câu hỏi hiện tại
- `←` / `→`: chuyển câu trước / sau trong chế độ thi thử
- `Esc`: đóng hộp thoại đang mở hoặc mở xác nhận thoát phiên học/thi

> **Lưu ý dữ liệu:** Dữ liệu học tập trên máy tính được lưu trong IndexedDB gắn với origin `http://localhost:4173`. Không xoá dữ liệu trình duyệt của origin này và nên xuất file sao lưu định kỳ.

## Kiểm tra mã nguồn & dữ liệu mẫu

```powershell
npm run lint        # Kiểm tra ESLint
npm run typecheck   # Kiểm tra TypeScript (tsc -b --noEmit)
npm test            # Chạy unit & component test (Vitest)
npm run build       # Build bản production (tạo dist/ và Service Worker PWA)
npm run fixtures    # Sinh lại bộ file .docx và .pdf mẫu trong tests/fixtures/
```

## Build APK Android (Debug & Release)

Yêu cầu môi trường:

- [Android Studio](https://developer.android.com/studio) (kèm Android SDK & Build-Tools).
- **JDK 21** được đặt làm `JAVA_HOME` (Gradle toolchain của Capacitor Android 8 yêu cầu Java 21) và `ANDROID_HOME` trỏ tới thư mục Android SDK (ví dụ `%LOCALAPPDATA%\Android\Sdk` trên Windows).

### 1. Đồng bộ & build APK Debug

```powershell
npm run android:sync
npm run android:apk
```

File APK debug sẽ được tạo tại: `android/app/build/outputs/apk/debug/app-debug.apk`. Copy sang điện thoại Android và bật tuỳ chọn cho phép cài ứng dụng từ nguồn không xác định để cài thử.

Mỗi lần nâng phiên bản phát hành: cập nhật `"version"` trong `package.json` (`versionName` trong `android/app/build.gradle` tự đọc theo `package.json`) và tăng `versionCode` trong `android/app/build.gradle`.

Nếu thay đổi icon/splash gốc trong `assets/`:

```powershell
npx @capacitor/assets generate --android --iconBackgroundColor '#2563EB' --iconBackgroundColorDark '#1E3A8A' --splashBackgroundColor '#2563EB' --splashBackgroundColorDark '#0F172A'
```

### 2. Build APK Release (ký số)

1. Tạo keystore **1 lần duy nhất** và lưu giữ cẩn thận ở nơi an toàn (không commit):
   ```powershell
   keytool -genkey -v -keystore android/tracnghiem.jks -keyalg RSA -keysize 2048 -validity 10000 -alias tracnghiem
   ```
2. Tạo file `android/keystore.properties` (không commit):
   ```properties
   storeFile=tracnghiem.jks
   storePassword=MAT_KHAU_KEYSTORE
   keyAlias=tracnghiem
   keyPassword=MAT_KHAU_KEY
   ```
3. Đồng bộ và build bản release:
   ```powershell
   npm run android:sync
   cd android
   .\gradlew.bat assembleRelease
   ```
   File đầu ra: `android/app/build/outputs/apk/release/app-release.apk`.

> **Cảnh báo bảo mật:** Các file `*.jks`, `*.keystore` và `keystore.properties` đã được liệt kê trong `.gitignore` — **tuyệt đối không bao giờ commit** lên git. Mất keystore sẽ không thể cập nhật đè lên phiên bản đã cài trên thiết bị (người dùng phải gỡ app và mất dữ liệu nếu chưa sao lưu).

## Cấu trúc thư mục chính

- `src/import/`: lõi đọc `.docx`/`.pdf` và bộ tách câu hỏi/đáp án (pure TypeScript)
- `src/study/`: logic chấm điểm, xáo trộn, Leitner SRS, phiên học và thống kê (pure TypeScript)
- `src/db/`: schema IndexedDB (`Dexie`), repositories và module sao lưu/khôi phục (`zod`)
- `src/features/`: các màn hình UI theo tính năng (`library`, `import`, `deck`, `practice`, `exam`, `stats`, `settings`)
- `src/lib/platform/`: lớp trừu tượng nền tảng Web / Android (tải & chia sẻ file, nút Back, nhắc sao lưu)
- `android/` & `assets/`: project Capacitor Android và bộ icon/splash gốc
- `tests/fixtures/`: script sinh và các file `.docx` / `.pdf` mẫu phục vụ kiểm thử

## Tài liệu dự án

- [Đặc tả xây dựng (Spec)](docs/Spec_AppTracNghiem_v1.0.md)
- [Danh sách task](docs/Tasks_AppTracNghiem_v1.0.md)
- [Nhật ký tiến độ](docs/Progress_Log.md)
- [Nhật ký review](docs/Review_Log.md)
