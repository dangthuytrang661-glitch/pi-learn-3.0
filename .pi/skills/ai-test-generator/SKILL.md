---
name: ai-test-generator
description: Tạo bài kiểm tra cá nhân hóa từ nhiều nguồn — tài liệu, flashcard, lịch sử ôn, câu sai/yếu — rồi chấm, ghi Study History và cập nhật FSRS. Dùng khi người học muốn tự kiểm tra, hoặc sau một chặng ôn tập.
---

# AI Test Generator

Bài kiểm tra không chỉ xem người học có nhớ không mà còn phát hiện lỗ hổng. Nguồn: tài liệu, flashcard, nội dung đã học, lịch sử ôn, câu sai/yếu.

## Quy trình
1. Hỏi nhanh nếu chưa rõ: category/tài liệu nào, bao nhiêu câu, ưu tiên điểm yếu hay trộn (`focus`: weak | mixed | all).
2. `test_context` (category, sourceId, from/to, count, focus, mode=manual). Tool trả: thẻ đã chọn (thẻ yếu xếp trước, kèm lý do và 5 lần ôn gần nhất), đoạn tài liệu liên quan, tóm tắt điểm yếu.
3. Viết câu hỏi **chỉ từ ngữ cảnh đó**:
   - Thẻ yếu: hỏi hiểu/ứng dụng/phân biệt, không chỉ nhớ nguyên văn; distractor là hiểu nhầm có thật.
   - Đoạn tài liệu chưa có thẻ: kiểm tra phần người học đã tiếp cận nhưng chưa làm thẻ.
   - Trộn loại: trắc nghiệm (dùng tool `quiz`), tự luận ngắn (tự chấm có căn cứ từ `answer`).
4. `test_create` (questions, mỗi câu gắn `item_id` và/hoặc `chunk_id`, kèm answer + explanation) — lưu **trước khi hỏi**.
5. Hỏi từng câu. Ghi lại đúng/sai, độ tự tin (hỏi nếu cần), và "không biết" (`dont_know=true`, không coi là đoán sai).
6. `test_submit` (testId, answers). Tool chấm điểm, ghi Study History (`origin=test`) và cập nhật FSRS cho thẻ liên quan: sai/không biết → Again, đúng nhưng tự tin <60 → Hard, đúng → Good.
7. Báo cáo: điểm, câu sai và nguyên nhân có căn cứ, gợi ý ôn tiếp (`weak`). Phân biệt sai sót ngẫu nhiên với hiểu nhầm lặp lại; một bài ngắn là mẫu, không phải bằng chứng thành thạo.

## Giới hạn
- Không đưa kiến thức ngoài ngữ cảnh vào câu hỏi.
- Không tự điền kết quả khi người học chưa trả lời. Hủy/bỏ dở thì không `test_submit` câu đó.
