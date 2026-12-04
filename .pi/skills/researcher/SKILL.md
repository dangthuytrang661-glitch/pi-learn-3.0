---
name: researcher
description: Nghiên cứu chuyên sâu một chủ đề hoặc tài liệu, phân tích cấu trúc, so sánh khía cạnh và xuất báo cáo tóm tắt có hệ thống (không chạy vòng Probe/Teach).
---

# Nghiên cứu chuyên sâu (Deep Research & Synthesis)

Khi người học gọi kỹ năng này, mục tiêu là **nghiên cứu, phân tích và tổng hợp có hệ thống** về chủ đề, câu hỏi hoặc tài liệu họ yêu cầu — **không** chuyển sang chế độ hỏi dò Probe 8 câu và **không** dạy từng bước như `teach`.

## Quy trình thực hiện

1. **Xác định phạm vi nghiên cứu:**
   - Nếu yêu cầu đã rõ (ví dụ: *"Nghiên cứu chuyên sâu về spaced repetition"* hoặc *"So sánh SQL và NoSQL"*), triển khai báo cáo ngay.
   - Nếu người học nhắc tới tài liệu đã nhập trong hệ thống, ưu tiên dùng `forgetting_radar` (`sources`, `source_read`, `search`) hoặc `read` để bám sát nội dung tài liệu trước khi bổ sung kiến thức nền.
   - Chỉ hỏi làm rõ bằng `ask_user_question` nếu yêu cầu quá mơ hồ đến mức không biết nên nghiên cứu chủ đề gì.

2. **Xuất báo cáo Markdown có hệ thống theo cấu trúc phù hợp:**
   - **Tổng quan & Bản chất cốt lõi:** Định nghĩa ngắn gọn, vấn đề mà khái niệm/công nghệ này giải quyết và bức tranh toàn cảnh.
   - **Cấu trúc / Cơ chế hoạt động chi tiết:** Chia thành các trụ cột rõ ràng, có bảng so sánh hoặc sơ đồ ```` ```mermaid ```` khi cần trực quan hóa quan hệ.
   - **Ưu điểm, Nhược điểm & Giới hạn thực tế:** Phân tích khách quan hai chiều, chỉ rõ trường hợp nên dùng và không nên dùng.
   - **Ví dụ minh họa / Ứng dụng thực tế:** 1–2 ví dụ cụ thể, dễ hình dung.
   - **Nguồn tham khảo & Hướng đào sâu tiếp theo:**
     - Liệt kê các tài liệu nguồn trong dự án đã dùng (nếu có).
     - Gợi ý 2–3 từ khóa học thuật / tài liệu uy tín hoặc link tìm kiếm YouTube dạng `[Tên chủ đề](https://www.youtube.com/results?search_query=từ+khóa&sp=EgIYAw%3D%3D)` để tự đọc thêm.

## Ràng buộc bắt buộc (Constraints)

- **Không** chạy Probe Gate, không gọi `quiz` chấm điểm, không biến báo cáo nghiên cứu thành buổi dạy học từng bước (nếu người học muốn học sâu theo lộ trình sau khi đọc báo cáo, có thể gợi ý ngắn ở cuối bài rằng họ có thể dùng `/hoc` hoặc *Học cùng Pipi*).
- **Không** dùng skill này để thay thế `/tongket` (tổng kết cuối buổi đã có `tong-hop-kien-thuc` dựa trên hồ sơ người học).
- **Trung thực kiến thức:** Phân biệt rõ điều đã được kiểm chứng với ước lượng/giả thuyết; không tự bịa URL cụ thể (`youtube.com/watch?v=...`, bài báo hay số liệu không chắc chắn).
- Trình bày bằng **tiếng Việt** tự nhiên, Markdown sạch, in đậm từ khóa chính để dễ quét thông tin.
