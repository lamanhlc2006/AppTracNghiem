# App Ôn Trắc Nghiệm — Đặc tả xây dựng (Build Spec)

| Mục | Giá trị |
|---|---|
| Phiên bản tài liệu | v1.0 · 02/12/2026 |
| Repo | https://github.com/lamanhlc2006/AppTracNghiem |
| Đối tượng đọc | Coding agent thực hiện code + người review |
| Trạng thái | Sẵn sàng triển khai |

> **Dành cho coding agent:** Tài liệu này là **đặc tả tham chiếu**. Việc cần làm được chia thành task nhỏ trong [Tasks_AppTracNghiem_v1.0.md](Tasks_AppTracNghiem_v1.0.md) — làm theo file đó, mỗi task chỉ cần đọc các mục Spec được trỏ tới. Sau mỗi task ghi log vào [Progress_Log.md](Progress_Log.md). Tuân thủ tuyệt đối **Quy tắc Git (mục 14)** — đặc biệt: **không được nhắc tới AI dưới bất kỳ hình thức nào trong commit**.

---

## Mục lục

1. [Mục tiêu & phạm vi](#1-mục-tiêu--phạm-vi)
2. [Quyết định kiến trúc](#2-quyết-định-kiến-trúc)
3. [Tech stack](#3-tech-stack)
4. [Cấu trúc thư mục](#4-cấu-trúc-thư-mục)
5. [Mô hình dữ liệu (IndexedDB)](#5-mô-hình-dữ-liệu-indexeddb)
6. [Pipeline import tài liệu](#6-pipeline-import-tài-liệu)
7. [Đặc tả parser câu hỏi](#7-đặc-tả-parser-câu-hỏi)
8. [Chức năng học](#8-chức-năng-học)
9. [Màn hình & luồng UI](#9-màn-hình--luồng-ui)
10. [Sao lưu / khôi phục](#10-sao-lưu--khôi-phục)
11. [Build: chạy local & xuất APK](#11-build-chạy-local--xuất-apk)
12. [Lộ trình theo Phase](#12-lộ-trình-theo-phase)
13. [Kiểm thử](#13-kiểm-thử)
14. [Quy tắc Git & commit](#14-quy-tắc-git--commit)
15. [Checklist review](#15-checklist-review)
16. [Ngoài phạm vi / mở rộng sau](#16-ngoài-phạm-vi--mở-rộng-sau)

---

## 1. Mục tiêu & phạm vi

### 1.1 Mục tiêu
Một app ôn tập trắc nghiệm **cá nhân, offline 100%**:

- Chạy được **local trên máy tính** (Windows) và **xuất file APK** cài trên Android.
- Người dùng **chọn file tài liệu** (`.docx`, `.pdf`) chứa câu hỏi trắc nghiệm → app tự tách thành bộ câu hỏi → người dùng xem lại/sửa → lưu và học.
- **Toàn bộ dữ liệu lưu trên thiết bị**. Không có server, không tài khoản, không gửi dữ liệu ra ngoài, không analytics, không quảng cáo.

### 1.2 Phạm vi MVP (bắt buộc)
- Import `.docx` (ưu tiên số 1) và `.pdf` có lớp text.
- Màn xem trước & chỉnh sửa kết quả parse trước khi lưu.
- Thư viện bộ đề (CRUD, đổi tên, xoá).
- Chế độ: Luyện tập, Thi thử, Ôn câu sai, Ôn tập ngắt quãng (Leitner), Câu đánh dấu.
- Thống kê cơ bản, lịch sử làm bài.
- Sao lưu/khôi phục ra file JSON.
- Giao diện responsive (desktop + điện thoại), dark mode.

### 1.3 Không hỗ trợ ở MVP
- File `.doc` (Word 97-2003, dạng nhị phân) → hiển thị hướng dẫn "Mở bằng Word → Save As → .docx".
- PDF dạng ảnh scan (không có text) → báo lỗi rõ ràng, gợi ý OCR ở bản sau.
- Hình ảnh, công thức toán (OMML/MathType) trong câu hỏi → bỏ qua, gắn cảnh báo cho câu đó (xem mục 16 để mở rộng).
- Đồng bộ nhiều thiết bị qua cloud (chỉ đồng bộ thủ công bằng file backup).

---

## 2. Quyết định kiến trúc

### 2.1 Lựa chọn: Web app (React + TypeScript) đóng gói bằng Capacitor

| Phương án | Desktop | APK | Parse docx/pdf | Kết luận |
|---|---|---|---|---|
| **React + Vite + Capacitor** | Chạy bằng trình duyệt/PWA (tuỳ chọn Tauri .exe) | Capacitor build APK | JSZip + pdf.js rất mạnh | ✅ **Chọn** |
| Flutter | Có | Có | Thư viện docx yếu, pdf text hạn chế | ❌ |
| React Native | Kém trên desktop | Có | Phải tự bridge | ❌ |
| Electron + Capacitor | Có | Có | Tốt | ⚠️ Nặng, 2 lớp vỏ — chỉ cân nhắc nếu cần |

**Lý do:** một codebase duy nhất; hệ sinh thái parse tài liệu trên JS là tốt nhất; IndexedDB chạy được cả trong trình duyệt lẫn Android WebView; Capacitor sinh project Android chuẩn để build APK bằng Gradle.

### 2.2 Nguyên tắc kiến trúc
1. **Tách lõi thuần (pure core) khỏi UI.** Parser, logic chấm điểm, SRS, xáo trộn là các hàm TypeScript thuần, không phụ thuộc React/DOM/Dexie → unit test dễ.
2. **Một nguồn sự thật: IndexedDB (Dexie).** UI đọc qua `useLiveQuery`, không nhân bản dữ liệu vào global state.
3. **Lớp nền tảng (platform layer)** `src/lib/platform/` gom mọi chỗ khác nhau giữa web và Android (lưu file, chia sẻ, nút Back). Không gọi Capacitor trực tiếp ở component.
4. **Offline-first, không network.** Không có `fetch` ra ngoài trong code ứng dụng. Mọi asset (font, worker pdf.js) phải bundle local, **không dùng CDN**.
5. **Định danh bằng UUID** (`crypto.randomUUID()`), không dùng auto-increment → backup/merge giữa máy tính và điện thoại không đụng ID.

---

## 3. Tech stack

Dùng bản stable mới nhất tại thời điểm cài đặt; ghi rõ version vào `package.json` (không dùng `*`/`latest`).

| Nhóm | Thư viện | Ghi chú |
|---|---|---|
| Build | `vite`, `typescript` (strict) | `"strict": true`, `noUncheckedIndexedAccess: true` |
| UI | `react`, `react-dom`, `react-router` | Dùng **HashRouter** (an toàn cho file tĩnh + Capacitor) |
| Style | `tailwindcss` | Dark mode theo class `dark` trên `<html>` |
| State UI | `zustand` | Chỉ cho state phiên làm bài/tạm thời; dữ liệu bền vững nằm trong Dexie |
| DB | `dexie`, `dexie-react-hooks` | IndexedDB |
| DOCX | `jszip` | Tự đọc `word/document.xml` + `numbering.xml` (KHÔNG dùng mammoth vì mất màu chữ/highlight & auto-numbering) |
| PDF | `pdfjs-dist` | Worker bundle local qua `?url` của Vite |
| Validate | `zod` | Validate file backup khi import |
| Android | `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/filesystem`, `@capacitor/share`, `@capacitor/app` | |
| PWA (desktop) | `vite-plugin-pwa` | Cài như app, chạy offline |
| Test | `vitest`, `@testing-library/react`, `jsdom`, `docx` (chỉ devDependency để sinh fixture) | |
| Lint | `eslint`, `prettier` | |

**Môi trường dev:** Node ≥ 20 (máy hiện có Node 22 ✅). Build Android cần **Android Studio** + **JDK 21** (dùng JBR đi kèm Android Studio; máy đang có JDK 22 — Gradle/AGP có thể không tương thích, hãy trỏ `JAVA_HOME` về JDK 21).

### 3.1 Scripts `package.json` bắt buộc
```json
{
  "scripts": {
    "dev": "vite --port 5173 --strictPort",
    "build": "tsc -b && vite build",
    "preview": "vite preview --port 4173 --strictPort",
    "start": "npm run build && npm run preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint .",
    "typecheck": "tsc -b --noEmit",
    "fixtures": "tsx tests/fixtures/generate.ts",
    "android:sync": "npm run build && npx cap sync android",
    "android:open": "npx cap open android",
    "android:apk": "npm run android:sync && cd android && gradlew.bat assembleDebug"
  }
}
```

> ⚠️ **Port cố định là bắt buộc.** IndexedDB gắn với origin (`http://localhost:4173`). Đổi port = mất "nhìn thấy" dữ liệu cũ. Luôn dùng `--strictPort`.

---

## 4. Cấu trúc thư mục

```
AppTracNghiem/
├─ docs/
│  ├─ Spec_AppTracNghiem_v1.0.md        # tài liệu này
│  ├─ Tasks_AppTracNghiem_v1.0.md       # danh sách task nhỏ cho agent
│  ├─ Progress_Log.md                   # agent ghi sau mỗi task
│  └─ Review_Log.md                     # người review ghi kết quả + mục cần sửa
├─ public/                               # icon, manifest PWA
├─ src/
│  ├─ main.tsx
│  ├─ App.tsx
│  ├─ router.tsx
│  ├─ db/
│  │  ├─ db.ts                           # khai báo Dexie + versions/migrations
│  │  ├─ types.ts                        # Deck, Question, Attempt, ...
│  │  ├─ repositories/                   # deckRepo.ts, questionRepo.ts, attemptRepo.ts, reviewRepo.ts
│  │  └─ backup.ts                       # export/import JSON + zod schema
│  ├─ import/
│  │  ├─ types.ts                        # DocLine, TextRun, ParsedQuestion, ParseResult, ParseWarning
│  │  ├─ extractors/
│  │  │  ├─ docx.ts                      # .docx -> DocLine[]
│  │  │  ├─ docxNumbering.ts             # giả lập auto-numbering của Word
│  │  │  └─ pdf.ts                       # .pdf -> DocLine[]
│  │  ├─ parser/
│  │  │  ├─ patterns.ts                  # toàn bộ regex, có comment ví dụ
│  │  │  ├─ normalize.ts
│  │  │  ├─ splitInlineOptions.ts
│  │  │  ├─ answerKey.ts                 # bảng đáp án cuối tài liệu
│  │  │  ├─ detectCorrect.ts             # suy ra đáp án đúng từ định dạng
│  │  │  └─ parseQuestions.ts            # DocLine[] -> ParseResult (hàm thuần)
│  │  └─ importFile.ts                   # điều phối: File -> extractor -> parser
│  ├─ study/
│  │  ├─ scoring.ts                      # chấm đúng/sai (single & multi)
│  │  ├─ shuffle.ts                      # xáo câu/đáp án có seed
│  │  ├─ srs.ts                          # Leitner
│  │  └─ session.ts                      # tạo danh sách câu cho mỗi chế độ
│  ├─ features/
│  │  ├─ library/   import/   deck/   practice/   exam/
│  │  ├─ review/    stats/    settings/
│  ├─ components/                        # UI dùng chung (Button, Modal, ProgressBar, ...)
│  └─ lib/
│     ├─ platform/                       # isNative(), saveFile(), shareFile(), onBackButton()
│     ├─ id.ts   date.ts   format.ts
├─ tests/
│  ├─ fixtures/
│  │  ├─ generate.ts                     # sinh .docx fixture bằng thư viện `docx`
│  │  └─ *.docx  *.pdf  *.txt
│  └─ ...                                # test đặt cạnh file nguồn: *.test.ts
├─ android/                              # do Capacitor sinh ra (commit vào repo)
├─ capacitor.config.ts
├─ vite.config.ts
├─ AGENTS.md                             # tóm tắt quy tắc cho agent (trỏ về docs/)
├─ CLAUDE.md                             # trỏ tới AGENTS.md
└─ README.md                             # hướng dẫn chạy cho người dùng
```

---

## 5. Mô hình dữ liệu (IndexedDB)

### 5.1 Types (`src/db/types.ts`)
```ts
export type ID = string; // crypto.randomUUID()

export interface Deck {
  id: ID;
  name: string;
  description?: string;
  sourceFileName?: string;
  sourceType: 'docx' | 'pdf' | 'manual' | 'backup';
  questionCount: number;          // cache, cập nhật khi thêm/xoá câu
  createdAt: number;              // epoch ms
  updatedAt: number;
  lastStudiedAt?: number;
}

export interface QuestionOption {
  id: ID;
  text: string;
  lockPosition?: boolean;         // "Tất cả đều đúng", "Cả A và B"... -> không xáo vị trí
}

export interface Question {
  id: ID;
  deckId: ID;
  order: number;                  // thứ tự gốc trong tài liệu
  sourceNumber?: number;          // số "Câu 12" gốc
  text: string;
  options: QuestionOption[];      // 2..8 đáp án
  correctOptionIds: ID[];         // >=1 phần tử; >1 => multi
  type: 'single' | 'multi';
  explanation?: string;
  bookmarked: 0 | 1;              // number để index được
  needsReview: 0 | 1;             // parse không chắc chắn / thiếu đáp án
  warnings?: string[];            // mã cảnh báo từ parser
  createdAt: number;
  updatedAt: number;
}

export interface Attempt {
  id: ID;
  deckId: ID;
  mode: 'practice' | 'exam' | 'wrong' | 'srs' | 'bookmark';
  startedAt: number;
  finishedAt?: number;
  durationSec?: number;
  total: number;
  correct: number;
  settings: { shuffleQuestions: boolean; shuffleOptions: boolean; timeLimitSec?: number; count?: number };
}

export interface AttemptAnswer {
  id: ID;
  attemptId: ID;
  questionId: ID;
  deckId: ID;
  selectedOptionIds: ID[];
  isCorrect: boolean;
  answeredAt: number;
  timeMs: number;
}

export interface ReviewState {
  questionId: ID;                 // primary key
  deckId: ID;
  box: 1 | 2 | 3 | 4 | 5;         // Leitner
  dueAt: number;
  lastReviewedAt?: number;
  timesSeen: number;
  timesCorrect: number;
  timesWrong: number;
  lastResult?: 'correct' | 'wrong';
}

export interface SourceFile {     // tuỳ chọn: lưu file gốc để parse lại khi parser được cải tiến
  id: ID; deckId: ID; fileName: string; mime: string; size: number; blob: Blob; createdAt: number;
}

export interface Setting { key: string; value: unknown; }
```

### 5.2 Schema Dexie (`src/db/db.ts`)
```ts
db.version(1).stores({
  decks:          'id, name, updatedAt, lastStudiedAt',
  questions:      'id, deckId, [deckId+order], [deckId+bookmarked], [deckId+needsReview]',
  attempts:       'id, deckId, startedAt, [deckId+startedAt]',
  attemptAnswers: 'id, attemptId, questionId, deckId, answeredAt',
  reviewStates:   'questionId, deckId, dueAt, [deckId+dueAt]',
  sourceFiles:    'id, deckId',
  settings:       'key',
});
```
- Mọi thay đổi schema sau này: tăng `db.version(n)` + `.upgrade()`; **không sửa version cũ**.
- Xoá deck phải xoá theo transaction: questions, attempts, attemptAnswers, reviewStates, sourceFiles của deck đó.
- Khi app khởi động trên desktop: gọi `navigator.storage.persist()` để trình duyệt không tự xoá dữ liệu khi thiếu dung lượng. Hiển thị trạng thái "Lưu trữ bền vững: Có/Không" ở Cài đặt.

### 5.3 Settings mặc định
| key | Mặc định |
|---|---|
| `theme` | `'system'` (`light`/`dark`/`system`) |
| `fontScale` | `1` (0.9 – 1.4) |
| `shuffleQuestions` | `true` |
| `shuffleOptions` | `true` |
| `practice.autoNext` | `false` |
| `exam.defaultCount` | `40` |
| `exam.defaultTimeMin` | `45` |
| `keepSourceFile` | `true` |

---

## 6. Pipeline import tài liệu

```
File (input[type=file])
  └─ importFile.ts
       ├─ kiểm tra loại file (đuôi + magic bytes): docx = ZIP "PK\x03\x04", pdf = "%PDF"
       ├─ .doc  -> lỗi DOC_LEGACY (hướng dẫn Save As .docx)
       ├─ extractors/docx.ts -> DocLine[]
       ├─ extractors/pdf.ts  -> DocLine[]
       └─ parser/parseQuestions.ts(DocLine[], options) -> ParseResult
  └─ Màn Preview: người dùng sửa / loại bỏ câu -> Lưu thành Deck
```

### 6.1 Kiểu dữ liệu trung gian (`src/import/types.ts`)
```ts
export interface TextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;        // hex 'FF0000', đã chuẩn hoá in hoa, không '#'
  highlight?: string;    // 'yellow' | hex shading ...
}

export interface DocLine {
  text: string;          // = runs.map(r => r.text).join('')
  runs: TextRun[];
  source: 'docx' | 'pdf' | 'text';
  page?: number;         // pdf
  index: number;         // số thứ tự dòng, dùng cho thông báo lỗi
  inTable?: { row: number; col: number };
}

export interface ParsedQuestion {
  sourceNumber?: number;
  text: string;
  options: { label: string; text: string; lockPosition: boolean }[];
  correctLabels: string[];               // ['B'] hoặc ['A','C']
  correctSource?: 'answer-line' | 'answer-key' | 'star-marker' | 'formatting';
  explanation?: string;
  warnings: ParseWarningCode[];
  lineRange: [number, number];
}

export type ParseWarningCode =
  | 'NO_CORRECT_ANSWER' | 'TOO_FEW_OPTIONS' | 'DUPLICATE_LABEL' | 'LABEL_GAP'
  | 'CONFLICTING_ANSWERS' | 'ANSWER_LABEL_NOT_FOUND' | 'HAS_IMAGE' | 'HAS_EQUATION'
  | 'AMBIGUOUS_FORMATTING' | 'NUMBER_SEQUENCE_GAP';

export interface ParseResult {
  questions: ParsedQuestion[];
  warnings: { code: string; message: string; lineIndex?: number }[]; // cảnh báo cấp tài liệu
  stats: { lines: number; questions: number; withAnswer: number; needsReview: number };
}
```

### 6.2 Extractor DOCX (`extractors/docx.ts`)
1. `JSZip.loadAsync(arrayBuffer)` → đọc `word/document.xml`, `word/numbering.xml` (nếu có), `word/styles.xml` (nếu có).
2. Parse XML bằng `DOMParser` (`application/xml`). Lưu ý namespace `w:` → dùng `getElementsByTagNameNS(W_NS, 'p')` với `W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'`.
3. Duyệt **theo thứ tự** các con của `w:body`:
   - `w:p` → 1 DocLine (tách thêm dòng khi gặp `w:br`).
   - `w:tbl` → mỗi ô (`w:tc`) mỗi đoạn là 1 DocLine, gắn `inTable`. (Dùng cho bảng đáp án dạng bảng.)
   - `w:sdt` (content control) → đi vào `w:sdtContent` và xử lý như trên.
4. Trong mỗi `w:r`:
   - `w:t` → text (giữ khoảng trắng nếu `xml:space="preserve"`); `w:tab` → `' '`; `w:br` → xuống dòng; `w:noBreakHyphen` → `-`.
   - `w:rPr`: `w:b` (bold nếu không có `w:val` hoặc `w:val` ∉ {`0`,`false`}), `w:u` (`w:val` ≠ `none`), `w:i`, `w:color@w:val`, `w:highlight@w:val`, `w:shd@w:fill` (≠ `auto`/`FFFFFF`).
   - Kế thừa bold/màu từ style ký tự (`w:rStyle`) và style đoạn (`w:pStyle`) qua `styles.xml` — **mức "nên có"**, làm sau khi direct formatting chạy ổn.
   - `w:drawing` / `w:pict` → đánh dấu dòng có `HAS_IMAGE`. `m:oMath` → `HAS_EQUATION` và chèn `[công thức]`.
   - Bỏ qua `w:delText` (track changes đã xoá), lấy `w:ins`.
5. **Auto-numbering (rất quan trọng):** Nhiều đề dùng danh sách tự động của Word — chữ "Câu 1." hay "A." **không có trong `w:t`**. Nếu đoạn có `w:pPr/w:numPr` (`w:numId`, `w:ilvl`):
   - Từ `numbering.xml`: `w:num[@w:numId]` → `w:abstractNumId` → `w:abstractNum/w:lvl[@w:ilvl]` lấy `w:start`, `w:numFmt` (`decimal`, `upperLetter`, `lowerLetter`, `upperRoman`, `lowerRoman`, `bullet`), `w:lvlText` (vd `"Câu %1:"`, `"%1."`, `"%2)"`), và `w:lvlOverride/w:startOverride`.
   - Giả lập bộ đếm theo `(abstractNumId, ilvl)`: tăng ở mỗi đoạn; khi một level tăng thì **reset các level sâu hơn** (theo `w:lvlRestart` nếu có).
   - Sinh tiền tố bằng cách thay `%1..%9` theo định dạng và **chèn vào đầu `text` + một run đầu tiên** (để parser coi như văn bản thường). `bullet` → bỏ qua.
   - Viết riêng ở `docxNumbering.ts` + test riêng.
6. Chuẩn hoá: NFC, ` `→space, gộp nhiều space, bỏ dòng rỗng (nhưng vẫn giữ `index` liên tục theo dòng gốc).

### 6.3 Extractor PDF (`extractors/pdf.ts`)
1. Worker: `import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'; GlobalWorkerOptions.workerSrc = workerUrl;` (không dùng CDN).
2. Mỗi trang: `page.getTextContent()` → các item có `str`, `transform[4]` (x), `transform[5]` (y), `height`, `hasEOL`.
3. Gom dòng: nhóm item có |Δy| ≤ `0.5 × height`, sắp theo y giảm dần, trong dòng sắp theo x tăng dần; chèn space khi khoảng cách x > ~0.25 × fontSize.
4. Bỏ header/footer lặp: dòng (sau khi chuẩn hoá số) xuất hiện ở ≥ 60% số trang tại cùng vị trí y gần đầu/cuối trang → loại. Bỏ dòng chỉ chứa số trang.
5. Bold: nếu tên font (`page.commonObjs`/`styles[fontName].fontFamily`) chứa `Bold`/`Black`/`Heavy` → `bold: true`. Không tin cậy tuyệt đối → parser chỉ dùng như tín hiệu phụ.
6. Nếu tổng số ký tự text < 20 × số trang → lỗi `PDF_NO_TEXT` ("PDF dạng ảnh scan, chưa hỗ trợ").
7. PDF có mật khẩu → bắt `PasswordException` → lỗi `PDF_ENCRYPTED`.

### 6.4 Xử lý lỗi import (thông báo tiếng Việt)
| Mã | Thông báo hiển thị |
|---|---|
| `DOC_LEGACY` | File .doc (Word cũ) chưa được hỗ trợ. Hãy mở bằng Word → Lưu thành (Save As) → chọn định dạng .docx. |
| `UNSUPPORTED_TYPE` | Chỉ hỗ trợ file .docx và .pdf. |
| `CORRUPTED` | Không đọc được file. File có thể bị hỏng. |
| `PDF_NO_TEXT` | PDF này là ảnh scan, không có chữ để đọc. |
| `PDF_ENCRYPTED` | PDF có mật khẩu, hãy bỏ mật khẩu rồi thử lại. |
| `NO_QUESTIONS` | Không tìm thấy câu hỏi nào. Xem mục "Định dạng tài liệu được hỗ trợ". |
| `FILE_TOO_LARGE` | File lớn hơn 50 MB. |

Luôn có thanh tiến trình/spinner khi đang đọc file. **Không** chạy extractor DOCX trong Web Worker: `DOMParser` không tồn tại trong worker (cập nhật sau review Phase 2). Chạy trên luồng chính, `await` một nhịp (`setTimeout 0`) trước khi bắt đầu để spinner kịp hiện.

---

## 7. Đặc tả parser câu hỏi

`parseQuestions(lines: DocLine[], opts?: ParseOptions): ParseResult` — **hàm thuần**, không I/O.

### 7.1 Định dạng đầu vào được hỗ trợ (đưa vào màn Trợ giúp của app)

**Dạng 1 — Dòng "Đáp án" sau mỗi câu**
```
Câu 1: Thủ đô của Việt Nam là?
A. Hà Nội
B. Huế
C. Đà Nẵng
D. TP.HCM
Đáp án: A
Giải thích: Hà Nội là thủ đô từ năm 1976.
```

**Dạng 2 — Đánh dấu đáp án đúng bằng định dạng** (in đậm / gạch chân / chữ đỏ / highlight) hoặc dấu `*`
```
Câu 2. 2 + 2 = ?
A. 3
*B. 4            <- hoặc "B. 4 (*)", hoặc chữ B in đậm/đỏ
C. 5
D. 6
```

**Dạng 3 — Đáp án nằm cùng một dòng**
```
Câu 3: Màu của lá cây?   A. Đỏ    B. Xanh    C. Vàng    D. Tím
```

**Dạng 4 — Bảng đáp án ở cuối tài liệu**
```
ĐÁP ÁN
1.A  2.C  3.B  4.D  5-A  6 B ...
```
(hoặc dạng bảng Word: một hàng số câu, một hàng chữ cái; hoặc mỗi ô "1A")

**Dạng 5 — Nhiều đáp án đúng**: `Đáp án: A, C` hoặc nhiều đáp án cùng được đánh dấu.

**Dạng 6 — Câu đánh số không có chữ "Câu"**: `1. Nội dung...` / `1) Nội dung...` (bật bằng heuristic, xem 7.3).

### 7.2 Regex (đặt trong `patterns.ts`, tất cả case-insensitive, flag `u`)
```ts
// Bắt đầu câu hỏi: "Câu 1:", "Câu 1.", "Câu 1)", "Cau 1 -", "Question 1:", "Q1."
QUESTION_START   = /^\s*(?:câu|cau|question|q)\s*(\d{1,4})\s*[:.)\-–]?\s*(.*)$/iu
// Câu hỏi chỉ có số: "1. ...", "1) ..." (chỉ dùng khi heuristic cho phép)
NUMBERED_START   = /^\s*(\d{1,4})\s*[.)]\s+(.+)$/u
// Đáp án: "A. ...", "a) ...", "*B. ...", "B: ..."; nhãn A–H
OPTION_START     = /^\s*(\*)?\s*([A-Ha-h])\s*[.):]\s*(.*)$/u
// Đáp án cùng dòng: tách tại các vị trí khớp
INLINE_OPTION    = /(?:^|\s{1,})(\*)?([A-H])\s*[.)]\s+/gu
// Dòng đáp án: "Đáp án: B", "ĐA: B", "Answer: A, C", "Chọn B"
ANSWER_LINE      = /^\s*(?:đáp\s*án(?:\s*đúng)?|dap\s*an|đa|answer|ans|chọn|key)\s*[:：.\-]?\s*([A-H](?:\s*(?:[,;&/]|và|and)\s*[A-H])*)\s*\.?\s*$/iu
// Giải thích
EXPLANATION_LINE = /^\s*(?:giải\s*thích|lời\s*giải|hướng\s*dẫn(?:\s*giải)?|explanation|giai\s*thich)\s*[:：.\-]?\s*(.*)$/iu
// Tiêu đề bảng đáp án cuối tài liệu
ANSWER_KEY_HEADER = /^\s*(?:bảng\s*)?(?:đáp\s*án|dap\s*an|answer\s*key|answers)\s*:?\s*$/iu
// Cặp trong bảng đáp án: "1.A", "1-A", "1 A", "1A", "1:A"
ANSWER_KEY_PAIR  = /(\d{1,4})\s*[.\-:)]?\s*([A-H])\b/gu
// Đánh dấu sao ở cuối: "... (*)" hoặc "... *"
STAR_SUFFIX      = /\s*\(\*\)\s*$|\s+\*\s*$/u
// Đáp án không được xáo vị trí
LOCK_POSITION    = /^(?:tất\s*cả|cả\s+[A-H]\s*(?:,\s*[A-H]\s*)*(?:và|,)\s*[A-H]|không\s*(?:có\s*)?(?:đáp\s*án|phương\s*án)\s*nào|all\s+of\s+the\s+above|none\s+of\s+the\s+above|both\s+[A-H]\s+and\s+[A-H])/iu
```
> Agent được phép tinh chỉnh regex, nhưng **mỗi thay đổi phải kèm test case** trong `patterns.test.ts`.
>
> **Cập nhật sau review Phase 1 (02/12/2026):** `src/import/parser/patterns.ts` là nguồn chuẩn. Đã nới `ANSWER_LINE` (cho phép chữ phía sau, ngoặc, "là"), `INLINE_OPTION` (không cần khoảng trắng sau dấu chấm), `ANSWER_KEY_PAIR` (chữ thường, dạng liền "1A2B") và thêm `ANSWER_PREFIX`, `ANSWER_EMPTY`, `ANSWER_LETTERS_ONLY`, `SECTION_HEADING`.

### 7.3 Thuật toán (máy trạng thái)
Trạng thái: `SEEK_QUESTION` → `IN_QUESTION_TEXT` → `IN_OPTIONS` → `AFTER_OPTIONS` (đáp án / giải thích) → quay lại.

1. **Tiền xử lý:** chuẩn hoá từng dòng; nhận diện vùng **bảng đáp án cuối tài liệu**: tìm `ANSWER_KEY_HEADER` mà phía sau (trong ≤ 50 dòng, hoặc trong bảng) chủ yếu là `ANSWER_KEY_PAIR` → cắt vùng này ra, parse thành `Map<number, string[]>`.
2. Duyệt từng dòng:
   - Khớp `QUESTION_START` → kết thúc câu hiện tại (nếu có), mở câu mới với `sourceNumber`, phần text còn lại là dòng đầu nội dung.
   - Khớp `NUMBERED_START` **chỉ khi**: đang ở `SEEK_QUESTION` hoặc `AFTER_OPTIONS`/`IN_OPTIONS` với ≥ 2 đáp án, **và** số = số câu trước + 1 (hoặc là câu đầu tiên). Tránh nhầm với "1. ý thứ nhất" trong nội dung câu hỏi.
   - Ở `IN_QUESTION_TEXT`: nếu dòng chứa ≥ 2 nhãn inline liên tiếp theo thứ tự A, B, (C, D...) → tách bằng `splitInlineOptions`; phần trước nhãn A là phần cuối nội dung câu hỏi.
   - Khớp `OPTION_START` với nhãn **đúng thứ tự kế tiếp** (A rồi B rồi C...) → thêm đáp án. Nhãn sai thứ tự → coi là dòng tiếp nối (nối vào text trước) + cảnh báo `LABEL_GAP` nếu hợp lý.
   - Dòng không khớp gì: nếu `IN_QUESTION_TEXT` → nối vào nội dung câu hỏi (xuống dòng); nếu `IN_OPTIONS` → nối vào đáp án cuối; nếu `AFTER_OPTIONS` và đang trong giải thích → nối vào giải thích; nếu `SEEK_QUESTION` → bỏ qua (tiêu đề, lời dẫn).
   - Khớp `ANSWER_LINE` → ghi `correctLabels` nguồn `answer-line`.
   - Khớp `EXPLANATION_LINE` → bắt đầu giải thích (có thể nhiều dòng tới câu tiếp theo).
3. **Xác định đáp án đúng** — thứ tự ưu tiên (cao → thấp):
   1. `answer-line` (dòng "Đáp án" của chính câu đó)
   2. `answer-key` (bảng đáp án cuối, khớp theo `sourceNumber`; nếu câu không có số → theo thứ tự xuất hiện)
   3. `star-marker` (`*` đầu nhãn hoặc `(*)` cuối)
   4. `formatting` (xem 7.4)
   - Nếu ≥ 2 nguồn cho kết quả khác nhau → dùng nguồn ưu tiên cao hơn + cảnh báo `CONFLICTING_ANSWERS`.
   - Nhãn trong đáp án không tồn tại trong options → `ANSWER_LABEL_NOT_FOUND`.
4. **Hậu kiểm mỗi câu:** < 2 đáp án → `TOO_FEW_OPTIONS`; không có đáp án đúng → `NO_CORRECT_ANSWER`; trùng nhãn → `DUPLICATE_LABEL`. Bất kỳ cảnh báo nào trong nhóm {NO_CORRECT_ANSWER, TOO_FEW_OPTIONS, CONFLICTING_ANSWERS, ANSWER_LABEL_NOT_FOUND, AMBIGUOUS_FORMATTING} → `needsReview = 1`.
5. Xoá dấu `*`/`(*)` khỏi text đáp án; trim nhãn; đặt `lockPosition` theo `LOCK_POSITION`.
6. Số câu nhảy cóc (vd 5 → 7) → cảnh báo cấp tài liệu `NUMBER_SEQUENCE_GAP` (có thể mất câu khi parse).

### 7.4 Suy ra đáp án từ định dạng (`detectCorrect.ts`)
Với mỗi đáp án, tính "đặc trưng nhấn mạnh" trên **phần nhãn** (vd "B.") và **phần nội dung** (≥ 80% ký tự không phải khoảng trắng có thuộc tính):
- `bold`, `underline`, `color` đỏ (R ≥ 0xB0, G ≤ 0x60, B ≤ 0x60 — vd `FF0000`, `C00000`, `E60000`), hoặc màu khác hẳn màu đa số các đáp án còn lại, `highlight`/`shd` có màu.

Quy tắc:
- Nếu một đặc trưng xuất hiện ở **một tập con thực sự** (không phải tất cả, không phải không có) các đáp án của câu → các đáp án đó là đúng.
- Nếu **tất cả** đáp án cùng đặc trưng (vd cả đề in đậm nhãn) → bỏ qua đặc trưng đó.
- Nếu nhiều đặc trưng cho kết quả mâu thuẫn → `AMBIGUOUS_FORMATTING`, không chọn.
- **Kiểm tra toàn tài liệu:** nếu > 70% số câu có đúng 1 đáp án được đánh dấu bằng cùng một đặc trưng → tin đặc trưng đó; ngược lại câu nào có ≥ 2 đáp án đánh dấu bằng định dạng thì đánh `needsReview` (dễ là do người soạn tô màu lung tung).

### 7.5 ParseOptions
```ts
interface ParseOptions {
  allowNumberedQuestions?: boolean;   // mặc định 'auto' (heuristic 7.3)
  useFormatting?: boolean;            // mặc định true
  maxOptions?: number;                // mặc định 8 (A–H)
}
```
Màn Preview cho phép người dùng bật/tắt các tuỳ chọn này và **parse lại ngay**.

---

## 8. Chức năng học

### 8.1 Chấm điểm (`scoring.ts`)
- `single`: đúng khi chọn đúng 1 đáp án đúng.
- `multi`: đúng khi tập đã chọn **bằng đúng** tập đáp án đúng (không chấm điểm từng phần ở MVP). UI multi hiện checkbox + nút "Xác nhận".
- Câu `needsReview = 1` **không được đưa vào phiên học** cho tới khi người dùng sửa (hiển thị số câu bị loại).

### 8.2 Xáo trộn (`shuffle.ts`)
- Fisher–Yates với PRNG có seed (vd mulberry32), seed lưu trong Attempt → xem lại bài thi đúng thứ tự cũ.
- Xáo đáp án: các option `lockPosition` giữ nguyên vị trí cuối/vị trí gốc; khi hiển thị **đánh lại nhãn A, B, C, D theo vị trí mới**. Lưu đáp án theo `option.id`, không theo nhãn.

### 8.3 Các chế độ (`session.ts`)
| Chế độ | Nguồn câu | Hành vi |
|---|---|---|
| **Luyện tập** | Toàn bộ deck (hoặc khoảng câu "từ … đến …") | Chọn xong hiện đúng/sai ngay + giải thích; nút "Tiếp"; có thể thoát giữa chừng và **tiếp tục** lần sau (lưu tiến độ) |
| **Thi thử** | N câu ngẫu nhiên (mặc định 40), giới hạn thời gian tuỳ chọn | Không hiện đáp án tới khi nộp; bảng điều hướng câu (đã làm/chưa làm/đánh dấu xem lại); hết giờ tự nộp; màn kết quả: điểm /10, %, thời gian, danh sách câu sai |
| **Ôn câu sai** | Câu có `lastResult = 'wrong'` hoặc `timesWrong > timesCorrect` | Như Luyện tập; trả lời đúng 2 lần liên tiếp thì rời danh sách |
| **Ôn tập ngắt quãng** | `reviewStates.dueAt ≤ now` + câu mới chưa học (tối đa 20 câu mới/ngày, cấu hình được) | Như Luyện tập, cập nhật Leitner |
| **Câu đánh dấu** | `bookmarked = 1` | Như Luyện tập |

Mọi chế độ đều ghi `Attempt` + `AttemptAnswer` và cập nhật `ReviewState`.

### 8.4 Leitner (`srs.ts`)
- Khoảng ôn theo hộp: `box1 = 0 ngày (ngay trong phiên/hôm nay)`, `box2 = 1`, `box3 = 3`, `box4 = 7`, `box5 = 16` ngày.
- Đúng → `box = min(box+1, 5)`; Sai → `box = 1`.
- `dueAt = startOfDay(now) + interval` (theo giờ địa phương thiết bị).
- Hàm thuần: `nextReviewState(prev | undefined, isCorrect, now) => ReviewState`. Có test.

### 8.5 Thống kê
- Trang chủ: số câu cần ôn hôm nay, streak số ngày học liên tiếp, tổng câu đã làm hôm nay.
- Mỗi deck: % thành thạo (câu ở box ≥ 4 / tổng), tỉ lệ đúng, phân bố theo hộp Leitner, lịch sử 10 lần thi gần nhất (điểm), top câu sai nhiều nhất.
- Biểu đồ đơn giản bằng SVG/CSS tự vẽ (không cần thư viện chart).

### 8.6 Phím tắt (desktop)
`1–8` hoặc `A–H`: chọn đáp án · `Enter`: xác nhận/tiếp · `←/→`: câu trước/sau (thi thử) · `S`: đánh dấu (star) · `Esc`: thoát (có xác nhận).

> Cập nhật sau review Phase 5: đổi phím đánh dấu từ `B` sang `S` vì `B` trùng với chọn đáp án B.

---

## 9. Màn hình & luồng UI

| Route | Màn | Nội dung chính |
|---|---|---|
| `#/` | Trang chủ / Thư viện | Danh sách deck (tên, số câu, % thành thạo, lần học gần nhất), nút **"+ Nhập tài liệu"**, thẻ "Cần ôn hôm nay" |
| `#/import` | Nhập tài liệu | Vùng chọn/kéo-thả file; hiển thị tiến trình; lỗi theo bảng 6.4 |
| `#/import/preview` | Xem trước | Tên deck (mặc định = tên file), thống kê parse, bộ lọc "Chỉ câu cần kiểm tra", danh sách câu có thể **sửa nội dung, sửa đáp án, chọn đáp án đúng, thêm/xoá đáp án, loại câu**, toggle ParseOptions + "Parse lại", nút **Lưu** |
| `#/deck/:id` | Chi tiết bộ đề | Thống kê, các nút chế độ học, danh sách câu (tìm kiếm, lọc: sai nhiều / đánh dấu / cần kiểm tra), đổi tên, xoá, xuất deck |
| `#/deck/:id/question/:qid` | Sửa câu hỏi | Form sửa đầy đủ |
| `#/study/:attemptId` | Phiên học | UI làm bài dùng chung cho mọi chế độ |
| `#/result/:attemptId` | Kết quả | Điểm, xem lại từng câu |
| `#/stats` | Thống kê tổng |  |
| `#/settings` | Cài đặt | Giao diện, cỡ chữ, mặc định xáo trộn/thi thử, **Sao lưu / Khôi phục**, trạng thái lưu trữ, xoá toàn bộ dữ liệu (xác nhận 2 bước), trợ giúp định dạng tài liệu, phiên bản app |

Yêu cầu UI:
- **Mobile-first**, vùng chạm ≥ 44px, hỗ trợ safe-area (`env(safe-area-inset-*)`) trên Android.
- Đáp án hiển thị dạng thẻ lớn, chữ rõ; đúng = xanh lá, sai = đỏ, kèm icon (không chỉ dựa vào màu).
- Toàn bộ chữ trong UI tiếng Việt; tập trung chuỗi vào `src/lib/strings.ts` để dễ sửa.
- Mọi thao tác xoá có hộp xác nhận. Không dùng `window.alert/confirm` (xấu trên Android) → Modal riêng.
- Trạng thái rỗng (chưa có deck) có hướng dẫn + link tới trợ giúp định dạng.
- Nút Back Android (`@capacitor/app` `backButton`): đóng modal → quay lại route trước → ở trang chủ thì hỏi thoát app. Đang làm bài thi → hỏi xác nhận.

### 9.1 Chọn file
```tsx
<input type="file"
  accept=".docx,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf" />
```
Phải có **cả đuôi lẫn MIME** vì trình chọn file Android thường bỏ qua đuôi. Capacitor tự xử lý file chooser của WebView, không cần plugin. Desktop hỗ trợ thêm kéo-thả.

---

## 10. Sao lưu / khôi phục

- **Xuất**: file `tracnghiem-backup-YYYYMMDD-HHmm.json`:
  ```json
  { "app": "AppTracNghiem", "schemaVersion": 1, "exportedAt": 0,
    "decks": [], "questions": [], "attempts": [], "attemptAnswers": [], "reviewStates": [], "settings": [] }
  ```
  (không kèm `sourceFiles` để file nhẹ; có tuỳ chọn "Xuất 1 bộ đề" chỉ gồm deck + questions để chia sẻ đề.)
- **Desktop/web**: tạo Blob + `<a download>`.
- **Android**: `Filesystem.writeFile({ directory: Directory.Cache, ... })` rồi `Share.share({ files: [uri] })` để người dùng lưu vào Drive/Zalo/Downloads. (Thẻ `<a download>` **không hoạt động** trong WebView.)
- **Nhập**: validate bằng zod; 2 chế độ: **Gộp** (bỏ qua ID đã tồn tại, giữ bản `updatedAt` mới hơn) hoặc **Thay thế toàn bộ** (xác nhận 2 bước). Chạy trong 1 transaction Dexie; lỗi → rollback, không mất dữ liệu cũ.
- `schemaVersion` cao hơn app hiện tại → từ chối và báo cần cập nhật app.

---

## 11. Build: chạy local & xuất APK

### 11.1 Chạy local trên máy tính
```powershell
npm install
npm run dev          # phát triển: http://localhost:5173
npm start            # bản build tối ưu: http://localhost:4173
```
- Mở `http://localhost:4173` bằng Chrome/Edge → menu → **"Cài đặt ứng dụng"** (PWA) để có icon trên desktop, chạy offline.
- Tạo sẵn `start-app.bat` ở thư mục gốc (double-click để chạy `npm start` và mở trình duyệt) cho người dùng không quen terminal.
- **Tuỳ chọn (Phase 12):** đóng gói `.exe` bằng Tauri v2 nếu muốn không phụ thuộc trình duyệt.

> Dữ liệu desktop nằm trong IndexedDB của trình duyệt theo origin `localhost:4173` — **không xoá dữ liệu duyệt web của localhost**, và nên sao lưu định kỳ.

### 11.2 Xuất APK Android
Yêu cầu: Android Studio (kèm Android SDK), `JAVA_HOME` = JDK 21.

```powershell
npx cap init "On Trac Nghiem" "com.lamanh.tracnghiem" --web-dir dist   # chỉ làm 1 lần
npx cap add android                                                   # chỉ làm 1 lần
npm run android:sync
cd android; .\gradlew.bat assembleDebug
```
APK debug: `android/app/build/outputs/apk/debug/app-debug.apk` → copy sang điện thoại, cho phép "Cài ứng dụng không rõ nguồn gốc".

`capacitor.config.ts`:
```ts
const config: CapacitorConfig = {
  appId: 'com.lamanh.tracnghiem',
  appName: 'Ôn Trắc Nghiệm',
  webDir: 'dist',
  android: { allowMixedContent: false },
};
```

**APK release (ký):**
1. Tạo keystore 1 lần: `keytool -genkey -v -keystore tracnghiem.jks -keyalg RSA -keysize 2048 -validity 10000 -alias tracnghiem`.
2. Cấu hình `signingConfigs` trong `android/app/build.gradle` đọc từ `android/keystore.properties`.
3. `.\gradlew.bat assembleRelease`.
4. **`*.jks`, `keystore.properties` phải nằm trong `.gitignore`. Không bao giờ commit.** Mất keystore = không cập nhật đè được bản đã cài (phải gỡ ra cài lại → mất dữ liệu nếu chưa backup).

Android cần thêm:
- Icon + splash: dùng `@capacitor/assets` sinh từ `assets/icon.png` (1024×1024).
- `versionCode`/`versionName` tăng mỗi lần phát hành; đồng bộ với `package.json` version.
- Không xin quyền thừa: **không cần** `INTERNET` cho chức năng app (có thể giữ mặc định của Capacitor nhưng code không gọi mạng), không cần quyền đọc bộ nhớ (file chooser trả về file đã được cấp quyền).
- Dữ liệu IndexedDB trong WebView bị xoá khi **gỡ app** hoặc "Xoá dữ liệu" → hiển thị nhắc sao lưu nếu đã > 7 ngày chưa backup.

---

## 12. Lộ trình theo Phase

> Bảng dưới là tổng quan. **Chi tiết từng bước nằm ở [Tasks_AppTracNghiem_v1.0.md](Tasks_AppTracNghiem_v1.0.md)** (mỗi Phase chia 2–10 task nhỏ, mỗi task 1 commit).

Mỗi task: code → test → `npm run lint && npm run typecheck && npm test && npm run build` đều pass → ghi log (không commit, từ Phase 10 reviewer mới commit). Hết mỗi Phase dừng lại chờ review → reviewer sửa lỗi và commit theo mục 14. **Definition of Done (DoD)** chung: không lỗi TS, không `any` thừa, không `console.log` sót, có test cho logic thuần.

| Phase | Nội dung | Tiêu chí chấp nhận (Acceptance) |
|---|---|---|
| **0. Khởi tạo** | Vite React TS, Tailwind, router (HashRouter), ESLint/Prettier, Vitest, Dexie schema rỗng, layout khung, `AGENTS.md`, `README.md`, `.gitignore` (node_modules, dist, android/app/build, *.jks, keystore.properties, .env) | `npm run dev` mở được trang trống có thanh điều hướng; `npm test` chạy 1 test mẫu pass |
| **1. Parser lõi** | `types.ts`, `patterns.ts`, `normalize.ts`, `splitInlineOptions.ts`, `answerKey.ts`, `detectCorrect.ts`, `parseQuestions.ts` — làm việc trên `DocLine[]` dựng tay trong test | Pass toàn bộ test ở mục 13.2 (không cần file thật) |
| **2. Extractor DOCX** | `docx.ts` + `docxNumbering.ts`; script `npm run fixtures` sinh các file .docx mẫu | Mỗi fixture docx parse ra đúng số câu + đúng đáp án |
| **3. Import UI** | Màn chọn file → parse → Preview/sửa → lưu Deck (+ SourceFile) | Import fixture từ UI, sửa 1 câu, lưu, reload trang vẫn còn |
| **4. Thư viện & bộ đề** | Trang chủ, chi tiết deck, sửa câu, xoá deck (cascade), tìm kiếm/lọc, đánh dấu | CRUD đầy đủ; xoá deck không để lại bản ghi mồ côi (có test repo) |
| **5. Luyện tập** | `scoring`, `shuffle`, `srs`, `session`; UI phiên học; lưu tiến độ & tiếp tục | Làm 10 câu, thoát, mở lại tiếp tục đúng câu 11; ReviewState được cập nhật |
| **6. Thi thử** | Cấu hình số câu/thời gian, điều hướng, tự nộp khi hết giờ, kết quả & xem lại | Thời gian chạy đúng cả khi chuyển tab (tính theo `startedAt`, không đếm tick) |
| **7. Ôn câu sai / SRS / Đánh dấu** | Các chế độ còn lại + thẻ "Cần ôn hôm nay" | Logic chọn câu có unit test |
| **8. Thống kê** | Trang thống kê tổng + theo deck | Số liệu khớp với dữ liệu Attempt |
| **9. Sao lưu & Cài đặt** | Export/import JSON (web), cài đặt, theme, cỡ chữ, `storage.persist()` | Export → xoá dữ liệu → import → dữ liệu như cũ |
| **10. Extractor PDF** | `pdf.ts` + fixture PDF | PDF fixture parse đúng; PDF ảnh scan báo `PDF_NO_TEXT` |
| **11. Android** | Capacitor, platform layer (save/share/back button), safe-area, icon/splash, build APK debug | APK cài trên máy Android thật: import docx từ bộ nhớ máy, học, backup qua Share, nút Back đúng |
| **12. Hoàn thiện desktop** | PWA (manifest, service worker, offline), `start-app.bat`, (tuỳ chọn) Tauri | Tắt mạng vẫn mở và học được |

Sau mỗi task, agent ghi vào [Progress_Log.md](Progress_Log.md); người review ghi kết quả và các mục cần sửa vào [Review_Log.md](Review_Log.md).

---

## 13. Kiểm thử

### 13.1 Chiến lược
- **Unit (Vitest, môi trường `node` hoặc `jsdom`)**: toàn bộ `src/import/**`, `src/study/**`, `src/db/backup.ts`. Mục tiêu coverage ≥ 85% cho 2 thư mục này.
- **DB**: dùng `fake-indexeddb` để test repository (cascade delete, backup gộp/thay thế).
- **Component**: test vài luồng chính bằng Testing Library (chọn đáp án → hiện đúng/sai).
- **Thủ công**: checklist mục 15 trên Chrome desktop + 1 máy Android thật.

### 13.2 Test case bắt buộc cho parser
| # | Đầu vào | Kỳ vọng |
|---|---|---|
| P1 | Dạng 1, 3 câu, có "Đáp án:" | 3 câu, đáp án đúng, nguồn `answer-line` |
| P2 | Dạng 2, `*B.` | B đúng, text đáp án không còn `*` |
| P3 | Dạng 2, `B. 4 (*)` | B đúng |
| P4 | Dạng 2, nhãn "B." in đậm, các nhãn khác thường | B đúng, nguồn `formatting` |
| P5 | Tất cả nhãn in đậm, đáp án đúng chữ đỏ | Chọn theo màu đỏ, bỏ qua bold |
| P6 | Tất cả nhãn in đậm, không tín hiệu khác | `NO_CORRECT_ANSWER`, needsReview |
| P7 | Dạng 3 (4 đáp án trên 1 dòng) | Tách đủ 4 đáp án, nội dung câu hỏi đúng |
| P8 | Dạng 3, 2 đáp án/dòng × 2 dòng | 4 đáp án |
| P9 | Dạng 4, bảng đáp án "1.A 2.C 3-B 4 D" | Đáp án khớp theo số câu |
| P10 | Dạng 4 dạng bảng Word (DocLine có `inTable`) | Như P9 |
| P11 | "Đáp án: A, C" | type `multi`, 2 đáp án đúng |
| P12 | Câu hỏi nhiều dòng, đáp án nhiều dòng | Nối đúng chỗ |
| P13 | Nội dung câu chứa "1. ý thứ nhất 2. ý thứ hai" trước các đáp án | Không bị tách thành câu mới |
| P14 | Dạng 6 đánh số "1." "2." liên tiếp | Nhận đúng câu |
| P15 | Dòng "Đáp án: B" và bảng đáp án cuối ghi C | Lấy B, cảnh báo `CONFLICTING_ANSWERS` |
| P16 | "Đáp án: E" nhưng chỉ có A–D | `ANSWER_LABEL_NOT_FOUND` |
| P17 | Giải thích nhiều dòng | `explanation` đầy đủ, không lẫn sang câu sau |
| P18 | Tiêu đề, lời dẫn trước câu 1 | Bị bỏ qua |
| P19 | "Cả A và B đều đúng", "Tất cả các đáp án trên" | `lockPosition = true` |
| P20 | Có ` `, chữ có dấu tổ hợp (NFD) | Chuẩn hoá đúng, regex vẫn khớp |
| P21 | Chữ thường `a) b) c) d)` | Nhận như A–D |
| P22 | Câu 1, 2, 4 (thiếu 3) | Cảnh báo `NUMBER_SEQUENCE_GAP` |
| P23 | "Question 1: … Answer: B" (tiếng Anh) | Nhận đúng |
| P24 | 500 câu | Parse < 1 giây |

### 13.3 Test case bắt buộc cho DOCX extractor (fixture sinh bằng thư viện `docx`)
- D1: Văn bản thường dạng 1.
- D2: Đáp án đúng **in đậm**; D3: **gạch chân**; D4: **chữ đỏ**; D5: **highlight vàng**.
- D6: "Câu %1:" bằng **auto-numbering** + đáp án "A." bằng auto-numbering (upperLetter), mỗi câu reset A–D.
- D7: Bảng đáp án dạng bảng Word ở cuối.
- D8: Có ảnh trong câu → cảnh báo `HAS_IMAGE`, câu vẫn được parse.
- D9: File không phải docx đổi đuôi thành .docx → `CORRUPTED`.

### 13.4 Test khác
- `srs.ts`: chuỗi đúng/sai → box & dueAt đúng; qua nửa đêm.
- `shuffle.ts`: cùng seed → cùng kết quả; `lockPosition` giữ chỗ; mapping nhãn ↔ option.id đúng.
- `scoring.ts`: single/multi, chọn thiếu/thừa.
- `backup.ts`: round-trip export→import bằng nhau; file sai schema bị từ chối; `schemaVersion` cao hơn bị từ chối.

---

## 14. Quy tắc Git & commit

### 14.1 Cấm tuyệt đối (BẮT BUỘC)
Trong **commit message, tên/email tác giả, tên nhánh, tag, mô tả PR, comment code, README/CHANGELOG**:
- ❌ Không có dòng `Co-Authored-By:` nào trỏ tới AI/bot (Claude, Anthropic, Copilot, OpenAI, GPT, Gemini, Cursor, ...).
- ❌ Không có "Generated with …", "🤖", "AI-generated", "written by AI", "assisted by …" hoặc bất kỳ nhắc tới AI/agent/công cụ sinh code.
- ❌ Không đổi `git config user.name` / `user.email` — commit dùng đúng danh tính git đã cấu hình sẵn trên máy chủ repo.
- ❌ Không commit bí mật: keystore (`*.jks`, `*.keystore`), `keystore.properties`, `.env*`, file dữ liệu cá nhân/tài liệu học thật của người dùng.
- ❌ Không `git push --force` lên `main`; không sửa lịch sử đã push.

Tự kiểm tra trước khi push (kết quả phải **rỗng**):
```powershell
git log --format="%an %ae%n%B" | Select-String -Pattern "claude|anthropic|openai|gpt|copilot|gemini|cursor|co-authored|generated with|\bAI\b|🤖"
```
(Nếu có kết quả khớp do từ thông thường, vd `fix cursor position`, hãy đọc lại để chắc chắn đó không phải nội dung nhắc tới AI.)

### 14.2 Định dạng commit — Conventional Commits, tiếng Anh, ngắn gọn
```
<type>(<scope>): <mô tả ngắn, thì hiện tại, ≤ 72 ký tự>

[thân bài tuỳ chọn: lý do / chi tiết]
```
- `type`: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `build`, `style`, `perf`.
- `scope` gợi ý: `parser`, `docx`, `pdf`, `db`, `import`, `practice`, `exam`, `srs`, `stats`, `backup`, `android`, `ui`, `settings`.
- Cuối message ghi mã task trong ngoặc: `(T1.3)`. Sửa theo review ghi mã review: `fix(parser): handle empty option text (R-1.2)`.
- Ví dụ: `feat(parser): detect correct answer from red text (T1.9)`, `test(docx): add auto-numbering fixtures (T2.4)`, `build(android): add capacitor android project (T11.1)`.
- Mỗi commit là một thay đổi có nghĩa và **build/test pass** tại commit đó. Không commit kiểu "update", "fix bug", "wip".

### 14.3 Nhánh
- Làm trực tiếp trên `main`, **1 task = 1 commit**. Từ Phase 10: **coding agent không commit/push**, để nguyên thay đổi. Reviewer review xong mới commit (tách theo task khi được) và push.
- `main` luôn build và test pass.

---

## 15. Checklist review

Người review sẽ kiểm tra theo danh sách này sau mỗi Phase:

**Chung**
- [ ] `npm ci && npm run lint && npm run typecheck && npm test && npm run build` pass trên máy sạch.
- [ ] Lịch sử commit sạch theo mục 14 (lệnh kiểm tra trả về rỗng).
- [ ] Không có `fetch`/XHR/CDN ra ngoài; không analytics; worker pdf.js bundle local.
- [ ] Không có secrets / keystore / tài liệu cá nhân trong repo.
- [ ] Lõi (`src/import`, `src/study`) không import React/Dexie.

**Import**
- [ ] Đủ test P1–P24, D1–D9; tự thử thêm 2–3 file đề thật.
- [ ] Câu thiếu đáp án được đánh dấu "cần kiểm tra" và bị loại khỏi phiên học.
- [ ] Màn Preview sửa được mọi thứ, parse lại theo tuỳ chọn không mất chỉnh sửa đã lưu.
- [ ] Thông báo lỗi tiếng Việt, dễ hiểu.

**Học**
- [ ] Xáo đáp án không làm sai đáp án đúng; `lockPosition` hoạt động.
- [ ] Thi thử tự nộp khi hết giờ, thời gian đúng sau khi chuyển tab/khoá màn hình.
- [ ] Tiếp tục phiên luyện tập dang dở được.
- [ ] Leitner cập nhật đúng; "Cần ôn hôm nay" đúng số.

**Dữ liệu**
- [ ] Reload/đóng mở app dữ liệu vẫn còn (desktop + Android).
- [ ] Xoá deck xoá sạch dữ liệu liên quan.
- [ ] Backup → xoá → restore khôi phục đầy đủ; file hỏng không làm mất dữ liệu hiện có.

**Android**
- [ ] Chọn được .docx/.pdf từ bộ nhớ máy, Drive, Zalo.
- [ ] Nút Back hoạt động đúng; không bị che bởi tai thỏ/thanh điều hướng.
- [ ] Backup chia sẻ ra file được.
- [ ] Không xin quyền thừa.

**UI/UX**
- [ ] Dùng tốt ở 360px và 1440px; dark mode không lỗi màu.
- [ ] Phím tắt desktop hoạt động.

---

## 16. Ngoài phạm vi / mở rộng sau

Ưu tiên gợi ý cho các bản sau (không làm trong MVP trừ khi được yêu cầu):
1. **Hình ảnh trong câu hỏi (docx):** đọc `word/_rels/document.xml.rels` + `word/media/*`, lưu Blob vào bảng `media`, tham chiếu bằng id trong `Question.images`.
2. **Công thức toán:** chuyển OMML → MathML/LaTeX, render bằng KaTeX (bundle local).
3. **OCR cho PDF scan:** `tesseract.js` với dữ liệu ngôn ngữ `vie` bundle local (dung lượng lớn → tuỳ chọn tải riêng).
4. Import `.txt`, `.xlsx` (cột: câu hỏi, A, B, C, D, đáp án, giải thích), dán trực tiếp văn bản.
5. Câu Đúng/Sai, câu điền khuyết, flashcard.
6. Đồng bộ desktop ↔ Android qua mạng LAN (QR code) thay vì file backup.
7. Đóng gói desktop `.exe` bằng Tauri v2.
8. Chấm điểm từng phần cho câu nhiều đáp án.
