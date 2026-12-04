# Pi learn + Forgetting Radar v2

Vòng lặp học khép kín: **tiếp nhận kiến thức → tạo tài liệu ôn → ôn thông minh (FSRS) → kiểm tra → phát hiện điểm yếu → cá nhân hóa lần học sau.**
Giữ nguyên toàn bộ Pi gốc: `teach`, `visualize`, `quiz.ts`, `md-log.ts`, `ask-user-question.ts`, `agents/`, `visual-tools`.

## Cài đặt
Đặt nội dung thư mục `learn-main` làm thư mục `.pi` của project học tập, rồi:

```bash
python3 -m pip install -r .pi/extensions/forgetting-radar-backend/requirements.txt
python3 .pi/extensions/forgetting-radar-backend/selftest.py     # phải báo 0 lỗi
```

Dùng virtualenv thì đặt `PI_LEARN_PYTHON` trỏ tới Python đó. Khởi động lại Pi. Database: `.pi/data/forgetting-radar.sqlite3` (đổi bằng `PI_LEARN_DATA_DIR`).
DB của bản ZIP trước tự được nâng cấp (giữ dữ liệu, `topic` → Category).

Tự động đọc tài liệu (DOCX, PDF, PPTX): Module sử dụng các script Python (`doc_reader.py`, `pdf_reader.py`, `pptx_reader.py`) cùng thư viện `PyPDF2`, `python-docx`, `python-pptx` (đã bao gồm trong `requirements.txt`) kết hợp với tự động hóa của `.cursor/rules` để trích xuất text nhẹ nhàng, mượt mà và tránh lỗi giới hạn token.

## Tính năng theo đặc tả

| Hạng mục | Cách dùng |
| --- | --- |
| Tự tạo thẻ, sửa, xóa, xem lại | `add / edit / get / list / delete` (xóa cần xác nhận) |
| Category riêng + quản lý | `category_add / list / edit / delete` (xóa category còn thẻ phải chọn nơi chuyển) |
| AI đọc tài liệu → tạo thẻ → người học duyệt | Gửi file (.docx, .pdf, .pptx) → `.cursor/rules` tự chạy script trích xuất `.txt` → AI đọc `.txt` → `draft_add` → `draft_edit/reject` → `draft_approve` |
| FSRS Again/Hard/Good/Easy | `due`, `review`; lưu stability, difficulty, reps, lapses, ngày đến hạn |
| Study History | `history` (log ôn + log kiểm tra, có `origin`), `stats` |
| AI Test Generator đa nguồn | skill `ai-test-generator`: `test_context → test_create → test_submit` |
| Phân tích điểm yếu | `weak` (theo thẻ và category, kèm lý do); kết quả test nối vào FSRS + history |
| Dashboard | `/radar` hoặc action `dashboard` → `data/dashboard.html` (mở file này bằng trình duyệt) |
| Notifications (Pending/Sent/Rescheduled; Study Now, 30 Minutes, Tonight) | `notify_check`, `notif_list`, `notif_respond`, `notif_sent` |
| Surprise Quiz tùy chọn | `/surprise on, off, mandatory, notify`; skill `surprise-quiz` |

### Surprise Quiz

* **TẮT (mặc định):** không tạo/đẩy quiz đột xuất; mọi tính năng khác chạy bình thường (kể cả tự yêu cầu bài kiểm tra).
* **BẬT – bắt buộc:** quiz phải hoàn thành; chỉ có "Làm ngay" hoặc "Làm sau 30 phút" (tối đa `max_snooze` lần, sau đó phải làm).
* **BẬT – thông báo trước:** Làm ngay / Để sau / Bỏ qua / Dời lịch.
* Quiz đột xuất chỉ hỏi thẻ **đã từng ôn**; backend từ chối câu hỏi về thẻ chưa học.
* Tự chọn thời điểm: xác suất mỗi lần kiểm tra, khoảng cách tối thiểu giữa hai quiz, tối đa mỗi ngày, giờ yên tĩnh (mặc định 22:30–07:00), cần ≥5 thẻ đã ôn. Tất cả chỉnh được bằng `settings_set`.

### Nhắc khi Pi đã đóng

Pi tự kiểm tra mỗi 60 giây **khi đang mở**. Để nhận thông báo hệ điều hành khi Pi đóng, chạy daemon:

```bash
python3 .pi/extensions/forgetting-radar-backend/forgetting_radar.py daemon          # vòng lặp, mặc định 5 phút
python3 .pi/extensions/forgetting-radar-backend/forgetting_radar.py daemon --once   # dùng với cron / Task Scheduler
```

Thông báo hệ điều hành chỉ nhắc; việc làm quiz vẫn diễn ra trong Pi.

## Trạng thái kiểm thử (trung thực)

* **Đã kiểm thử tự động (73 phép kiểm tra, `selftest.py`):** toàn bộ backend — CRUD, category, nháp AI + duyệt, FSRS thật (fsrs 6.3.2), history, điểm yếu, test generator + chấm + nối FSRS, settings, notification/snooze, Surprise Quiz bật/tắt/bắt buộc/thông báo/giờ yên tĩnh, dashboard, tự động trích xuất TXT/DOCX/PPTX/PDF qua script Python và `.cursor/rules`, migration DB cũ.
* **Typecheck:** `forgetting-radar.ts` biên dịch sạch với `@mariozechner/pi-coding-agent` thật.
* **Chưa chạy được:** extension trong một phiên Pi thật (poller 60 giây, `/radar`, `/surprise`, tự gửi tin nhắn khi có quiz) và Raspberry Pi thật; thông báo hệ điều hành của daemon (notify-send/osascript/PowerShell/termux) chỉ mới kiểm tra là không gây lỗi.
* Việc "AI" tạo thẻ/câu hỏi do agent của Pi thực hiện theo skill; backend lưu, kiểm tra ràng buộc và chấm — không tự gọi model riêng.

## Giới hạn

* Giao diện là hội thoại + công cụ của Pi và Dashboard HTML; chưa có form CRUD đồ họa.
* Tìm kiếm tài liệu là từ khóa (không phải vector/semantic).
* Database cục bộ, một người dùng, không đồng bộ đám mây.