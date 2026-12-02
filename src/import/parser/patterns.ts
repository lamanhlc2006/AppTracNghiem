// Bắt đầu câu hỏi: "Câu 1:", "Câu 1.", "Câu 1)", "Cau 1 -", "Question 1:", "Q1."
export const QUESTION_START = /^\s*(?:câu|cau|question|q)\s*(\d{1,4})\s*[:.)\-–]?\s*(.*)$/iu;

// Câu hỏi chỉ có số: "1. ...", "1) ..." (chỉ dùng khi heuristic cho phép)
export const NUMBERED_START = /^\s*(\d{1,4})\s*[.)]\s+(.+)$/u;

// Đáp án: "A. ...", "a) ...", "*B. ...", "B: ..."; nhãn A–H
export const OPTION_START = /^\s*(\*)?\s*([A-Ha-h])\s*[.):]\s*(.*)$/u;

// Đáp án cùng dòng: tách tại các vị trí khớp ("A. Đỏ  B. Xanh", "*B. 4")
// Cho phép thiếu khoảng trắng sau dấu chấm ("A.Hà Nội B.Huế"); việc tách chỉ xảy ra khi có
// >= 2 nhãn liên tiếp đúng thứ tự nên ít rủi ro tách nhầm.
export const INLINE_OPTION = /(?:^|\s+)(\*)?([A-H])\s*[.)]\s*(?=\S)/gu;

// Dòng đáp án: "Đáp án: B", "ĐA: B", "Answer: A, C", "Chọn B", "Đáp án: A. Hà Nội",
// "Đáp án: (B)", "Đáp án đúng là B". Sau chữ cái đáp án không được là chữ/số
// (để "Đáp án: Hà Nội" hay "Đa dạng..." không bị nhận nhầm).
export const ANSWER_LINE =
  /^\s*(?:đáp\s*án(?:\s*đúng)?(?:\s*là)?|dap\s*an(?:\s*dung)?(?:\s*la)?|đa|answer(?:\s*is)?|ans|chọn|key)\s*[:：.-]?\s*[([]?\s*([A-H](?:\s*(?:[,;&/]|và|and)\s*[A-H])*)(?![\p{L}\d]).*$/iu;

// Dòng bắt đầu bằng "Đáp án"/"Answer" (đọc được chữ cái hay không) -> kết thúc phần đáp án,
// không được nối vào nội dung đáp án cuối.
export const ANSWER_PREFIX = /^\s*(?:đáp\s*án|dap\s*an|answer)(?=$|[\s:：.-])/iu;

// Dòng "Đáp án:" để trống -> đáp án nằm ở dòng kế tiếp
export const ANSWER_EMPTY = /^\s*(?:đáp\s*án(?:\s*đúng)?|dap\s*an|answer)\s*[:：]?\s*$/iu;

// Dòng chỉ có chữ cái đáp án: "B", "(B)", "A, C"
export const ANSWER_LETTERS_ONLY =
  /^\s*[([]?\s*([A-H](?:\s*(?:[,;&/]|và|and)\s*[A-H])*)\s*[)\]]?\s*\.?\s*$/iu;

// Tiêu đề phần/chương: "PHẦN II. TỰ LUẬN", "Part 2", "Chương 3" -> kết thúc câu hiện tại
export const SECTION_HEADING =
  /^\s*(?:phần|phan|part|section|chương|chuong|chapter|mục|muc)\s+(?:\d{1,3}|[IVXLC]{1,6})(?![\p{L}\d])/iu;

// Giải thích: "Giải thích: ...", "Lời giải: ...", "Explanation: ..."
export const EXPLANATION_LINE =
  /^\s*(?:giải\s*thích|lời\s*giải|hướng\s*dẫn(?:\s*giải)?|explanation|giai\s*thich)\s*[:：.-]?\s*(.*)$/iu;

// Tiêu đề bảng đáp án cuối tài liệu: "ĐÁP ÁN", "Bảng đáp án:", "Answer Key"
export const ANSWER_KEY_HEADER =
  /^\s*(?:bảng\s*)?(?:đáp\s*án|dap\s*an|answer\s*key|answers)\s*:?\s*$/iu;

// Cặp trong bảng đáp án: "1.A", "1-A", "1 A", "1A", "1:A", "1.a", "1A2B"
export const ANSWER_KEY_PAIR = /(\d{1,4})\s*[.\-:)]?\s*([A-Ha-h])(?!\p{L})/gu;

// Đánh dấu sao ở cuối: "... (*)" hoặc "... *"
export const STAR_SUFFIX = /\s*\(\*\)\s*$|\s+\*\s*$/u;

// Đáp án không được xáo vị trí: "Tất cả đều đúng", "Cả A và B", "None of the above"
export const LOCK_POSITION =
  /^(?:tất\s*cả|cả\s+[A-H]\s*(?:,\s*[A-H]\s*)*(?:và|,)\s*[A-H]|không\s*(?:có\s*)?(?:đáp\s*án|phương\s*án)\s*nào|all\s+of\s+the\s+above|none\s+of\s+the\s+above|both\s+[A-H]\s+and\s+[A-H])/iu;
