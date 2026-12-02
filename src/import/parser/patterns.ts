// Bắt đầu câu hỏi: "Câu 1:", "Câu 1.", "Câu 1)", "Cau 1 -", "Question 1:", "Q1."
export const QUESTION_START = /^\s*(?:câu|cau|question|q)\s*(\d{1,4})\s*[:.)\-–]?\s*(.*)$/iu;

// Câu hỏi chỉ có số: "1. ...", "1) ..." (chỉ dùng khi heuristic cho phép)
export const NUMBERED_START = /^\s*(\d{1,4})\s*[.)]\s+(.+)$/u;

// Đáp án: "A. ...", "a) ...", "*B. ...", "B: ..."; nhãn A–H
export const OPTION_START = /^\s*(\*)?\s*([A-Ha-h])\s*[.):]\s*(.*)$/u;

// Đáp án cùng dòng: tách tại các vị trí khớp ("A. Đỏ  B. Xanh", "*B. 4")
export const INLINE_OPTION = /(?:^|\s{1,})(\*)?([A-H])\s*[.)]\s+/gu;

// Dòng đáp án: "Đáp án: B", "ĐA: B", "Answer: A, C", "Chọn B"
export const ANSWER_LINE =
  /^\s*(?:đáp\s*án(?:\s*đúng)?|dap\s*an|đa|answer|ans|chọn|key)\s*[:：.-]?\s*([A-H](?:\s*(?:[,;&/]|và|and)\s*[A-H])*)\s*\.?\s*$/iu;

// Giải thích: "Giải thích: ...", "Lời giải: ...", "Explanation: ..."
export const EXPLANATION_LINE =
  /^\s*(?:giải\s*thích|lời\s*giải|hướng\s*dẫn(?:\s*giải)?|explanation|giai\s*thich)\s*[:：.-]?\s*(.*)$/iu;

// Tiêu đề bảng đáp án cuối tài liệu: "ĐÁP ÁN", "Bảng đáp án:", "Answer Key"
export const ANSWER_KEY_HEADER =
  /^\s*(?:bảng\s*)?(?:đáp\s*án|dap\s*an|answer\s*key|answers)\s*:?\s*$/iu;

// Cặp trong bảng đáp án: "1.A", "1-A", "1 A", "1A", "1:A"
export const ANSWER_KEY_PAIR = /(\d{1,4})\s*[.\-:)]?\s*([A-H])\b/gu;

// Đánh dấu sao ở cuối: "... (*)" hoặc "... *"
export const STAR_SUFFIX = /\s*\(\*\)\s*$|\s+\*\s*$/u;

// Đáp án không được xáo vị trí: "Tất cả đều đúng", "Cả A và B", "None of the above"
export const LOCK_POSITION =
  /^(?:tất\s*cả|cả\s+[A-H]\s*(?:,\s*[A-H]\s*)*(?:và|,)\s*[A-H]|không\s*(?:có\s*)?(?:đáp\s*án|phương\s*án)\s*nào|all\s+of\s+the\s+above|none\s+of\s+the\s+above|both\s+[A-H]\s+and\s+[A-H])/iu;
