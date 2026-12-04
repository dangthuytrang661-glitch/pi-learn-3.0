---
name: ai-flashcards
description: Tạo flashcard từ tài liệu của người học (PDF, slide, giáo trình) — AI đề xuất bản nháp, người học xem/sửa/xác nhận rồi mới lưu. Dùng khi người học đưa tài liệu và muốn có thẻ ôn.
---

# AI tạo flashcard từ tài liệu

Nguyên tắc: **thẻ lấy từ nội dung tài liệu của người học, không tự sinh kiến thức.** Không lưu thẻ nào khi chưa được người học xác nhận — **tuyệt đối không gọi `add` và không tự gọi `draft_approve` trong cùng lượt tạo nháp.**

## Quy trình
1. `ingest` tài liệu (hỏi category nếu chưa rõ). Nếu tool báo PDF scan không OCR được, nói rõ và dừng.
2. `source_read` từng cụm đoạn (khoảng 5 đoạn mỗi lần, dùng `from`/`to`). Không đọc hết một tài liệu dài trong một lượt; xong cụm nào thì xử lý cụm đó.
3. Xác định kiến thức quan trọng: định nghĩa, khái niệm, quan hệ nguyên nhân, công thức/quy trình, phân biệt các khái niệm dễ nhầm. Bỏ qua chi tiết phụ.
4. Với mỗi ý, viết một thẻ: câu hỏi rõ nghĩa tự đứng được, đáp án ngắn đúng theo tài liệu, `explanation` nếu cần. Một thẻ = một ý. Đặt `source_id` và `chunk_ordinal` để truy ngược nguồn. Gợi ý `category` (ưu tiên category đã có: `category_list`).
5. `draft_add` với `cards` (đây mới là bản nháp, chưa thành thẻ).
6. Hiển thị bản nháp cho người học (số thứ tự, câu hỏi, đáp án, category) và hỏi: duyệt tất cả / bỏ vài thẻ / sửa.
7. Theo lựa chọn: `draft_edit` (sửa), `draft_reject` (bỏ), `draft_approve` (ids hoặc batch) → mới tạo thẻ có lịch FSRS. Thẻ trùng câu hỏi trong cùng category tự được bỏ qua và báo lại.
8. Báo kết quả theo số liệu tool trả về: bao nhiêu thẻ tạo, bao nhiêu trùng/bỏ.

## Chất lượng
- Nếu đoạn nguồn mơ hồ hoặc mâu thuẫn, không đoán; hỏi người học hoặc bỏ qua ý đó.
- Không tạo thẻ từ kiến thức ngoài tài liệu, kể cả khi bạn biết.
- Người học luôn có thể tự tạo thẻ bằng `add`; không ép dùng AI.
