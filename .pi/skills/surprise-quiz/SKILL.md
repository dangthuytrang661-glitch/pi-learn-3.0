---
name: surprise-quiz
description: Kiểm tra đột xuất tùy chọn của Forgetting Radar — bật/tắt trong Settings; bật thì có hai chế độ (bắt buộc, làm sau 30 phút / thông báo trước). Dùng khi có thông báo quiz đột xuất hoặc người học muốn cấu hình.
---

# Surprise Quiz

Tính năng **tùy chọn**, mặc định **TẮT**. Kiểm tra tình trạng bằng `settings`.

## Khi TẮT
Không tự tạo hoặc đẩy quiz đột xuất. Mọi thứ khác vẫn như thường: tự tạo thẻ, ôn FSRS, tự yêu cầu bài kiểm tra (`ai-test-generator`), xem lịch sử.

## Cài đặt (`settings_set`, hoặc người học gõ `/surprise on|off|mandatory|notify`)
`surprise_quiz_enabled` on/off · `surprise_mode` mandatory/notify · `snooze_minutes` (30) · `max_snooze` (3) · `min_gap_hours` · `daily_max` · `quiz_size` · `quiet_start`/`quiet_end` · `min_studied_items`. Chỉ đổi khi người học yêu cầu.

## Khi BẬT và có thông báo (`notif_list` / tin nhắn [Forgetting Radar])
Hệ thống tự chọn thời điểm (ngẫu nhiên trong giới hạn: khoảng cách tối thiểu, tối đa mỗi ngày, ngoài giờ yên tĩnh, đủ thẻ đã ôn).

**A. Bắt buộc** (`mode: mandatory`): quiz phải được hoàn thành. Người học chỉ có `study_now` hoặc `30_minutes`; sau `max_snooze` lần hoãn thì phải làm ngay. Không đề nghị Bỏ qua.

**B. Thông báo trước** (`mode: notify`): hỏi người học chọn **Làm ngay** (`study_now`) / **Để sau** (`later`, +2 giờ, hoặc `tonight`, `30_minutes`) / **Bỏ qua** (`skip`) / **Dời lịch** (`reschedule` + minutes). Gọi `notif_respond` đúng theo lựa chọn.

## Làm quiz
1. `test_context` với `mode=surprise` — chỉ lấy thẻ **đã từng ôn**; nếu chưa đủ, báo và dừng, không kiểm tra nội dung chưa học.
2. `test_create` (mode=surprise, notificationId) → hỏi bằng `quiz` → `test_submit`. Làm theo `ai-test-generator`.
3. Kết quả vào Study History và cập nhật phân tích điểm yếu; thông báo tự đóng khi nộp bài.

Giọng điệu: ngắn gọn, không trách móc. Người học đang bận thì tôn trọng lựa chọn hoãn hợp lệ.
