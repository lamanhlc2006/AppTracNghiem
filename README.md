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

## Tài liệu dự án

- [Đặc tả xây dựng (Spec)](docs/Spec_AppTracNghiem_v1.0.md)
- [Danh sách task](docs/Tasks_AppTracNghiem_v1.0.md)
- [Nhật ký tiến độ](docs/Progress_Log.md)
- [Nhật ký review](docs/Review_Log.md)
