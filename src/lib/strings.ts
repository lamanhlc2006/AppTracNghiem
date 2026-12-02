export const STRINGS = {
  appName: 'Ôn Trắc Nghiệm',
  nav: {
    library: 'Thư viện',
    stats: 'Thống kê',
    settings: 'Cài đặt',
    mainAriaLabel: 'Điều hướng chính',
    mobileAriaLabel: 'Điều hướng di động',
  },
  pages: {
    library: 'Thư viện bộ đề',
    import: 'Nhập tài liệu',
    importPreview: 'Xem trước kết quả nhập',
    deckDetail: 'Chi tiết bộ đề',
    questionEdit: 'Sửa câu hỏi',
    study: 'Phiên học',
    result: 'Kết quả',
    stats: 'Thống kê',
    settings: 'Cài đặt',
    notFoundTitle: 'Không tìm thấy trang',
    notFoundDescription: 'Đường dẫn này không tồn tại.',
    backHome: 'Về trang chủ',
  },
  importErrors: {
    DOC_LEGACY:
      'File .doc (Word cũ) chưa được hỗ trợ. Hãy mở bằng Word → Lưu thành (Save As) → chọn định dạng .docx.',
    UNSUPPORTED_TYPE: 'Chỉ hỗ trợ file .docx và .pdf.',
    CORRUPTED: 'Không đọc được file. File có thể bị hỏng.',
    PDF_NO_TEXT: 'PDF này là ảnh scan, không có chữ để đọc.',
    PDF_ENCRYPTED: 'PDF có mật khẩu, hãy bỏ mật khẩu rồi thử lại.',
    NO_QUESTIONS: 'Không tìm thấy câu hỏi nào. Xem mục "Định dạng tài liệu được hỗ trợ".',
    FILE_TOO_LARGE: 'File lớn hơn 50 MB.',
  },
} as const;
