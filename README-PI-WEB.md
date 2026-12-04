# Pi Web: giao diện web chạy trực tiếp trên Pi

Giao diện này không thay Pi, nó chỉ là "màn hình" cho Pi. Phía sau là một tiến trình `pi --mode rpc` thật, chạy trong thư mục dự án của bạn, nên skill, `learner-log`, Probe gate, Forgetting Radar và dữ liệu trong `.pi/` hoạt động y như ở terminal.

## Cài đặt (làm một lần)

1. **Sao lưu** ba file trong `.pi/extensions/` của bạn: `quiz.ts`, `ask-user-question.ts`, `md-log.ts`.
2. Giải nén zip này **vào thư mục dự án**, tức là thư mục chứa `.pi`. Khi Windows hỏi ghi đè thì chọn Replace cho ba file trên. Sau khi xong, cạnh thư mục `.pi` phải có `web\` và `start.bat`.
3. Cần có Node.js 18 trở lên (kiểm tra bằng `node -v`) và lệnh `pi` chạy được (kiểm tra bằng `pi --version`).

Cấu trúc sau khi giải nén:

```
thư-mục-dự-án\
  start.bat
  web\            (server.js, web-hints.md, public\index.html)
  .pi\            (extensions\quiz.ts, ask-user-question.ts, md-log.ts đã sửa)
```

## Dùng hằng ngày

1. Bấm đúp `start.bat`. Cửa sổ đen hiện ra, trình duyệt tự mở `http://localhost:3210`. **Để cửa sổ đen mở** trong lúc học.
2. Lần đầu, trang tự mở Cài đặt: nhập provider, model, API key rồi bấm "Lưu và khởi động". Tên provider và model lấy từ lệnh `pi --list-models`. Nếu bạn đã đăng nhập Pi (`pi auth login`) hoặc đặt biến môi trường cho key, để trống ô API key. Lần sau trang tự khởi động.
3. Gõ chủ đề muốn học, hoặc bấm **Lệnh → Chọn chủ đề học** để chạy `/hoc` (bắt đầu 8 câu Probe).
4. Học xong, đóng cửa sổ đen để tắt.

## Những gì giao diện làm được

- Chat streaming, Markdown, LaTeX (`$...$`), sơ đồ ```mermaid, bảng.
- Thẻ **quiz** (chọn một hoặc nhiều đáp án, "Tôi không biết", ghi chú, giải thích) và thẻ **ask** (có ô "Khác"). Metadata `phase`, `node`, `itemId`... vẫn đi nguyên vẹn vào `learner-log`.
- Các thông báo của extension (hồ sơ sau Probe, `/learner-status`...) hiện thành khung ghi chú trong chat; trạng thái chủ đề hiện trên thanh đầu trang.
- Menu **Lệnh**: `/hoc`, `/hoso`, `/learner-status`, `/radar`, `/surprise` và các skill.
- Nút **Dừng** (abort), **Phiên mới**. Tải lại trang thì lịch sử của phiên đang chạy được dựng lại.
- **Đồng hồ token** ở đầu trang: phần trăm cửa sổ ngữ cảnh đã dùng, số token đang dùng so với giới hạn của model. Bấm vào để xem số còn lại (ước tính), tổng token vào/ra/cache của cả phiên và chi phí ước tính. Số liệu lấy từ Pi (`get_session_stats`), giống thanh trạng thái của bản terminal. Đây là cửa sổ ngữ cảnh, không phải số dư tài khoản API.
- **Lỗi tạm thời tự thử lại.** Khi model quá tải, bị rate limit hoặc lỗi 5xx, Pi tự thử lại (tối đa 3 lần). Trang hiện dòng "Thử lại lần 1/3 sau 2 giây…" kèm nút **Hủy thử lại**, và chỉ hiện khung lỗi đỏ khi hết lần thử. Lỗi được tóm tắt bằng tiếng Việt, JSON gốc nằm trong "Chi tiết lỗi", có nút "Gửi lại tin nhắn trước". Công tắc bật/tắt tự thử lại nằm trong Cài đặt.

## Lưu ý và giới hạn

- **Quyền của model.** Mặc định model chỉ được dùng: `read`, `quiz`, `ask_user_question`, `learner_*`, `forgetting_radar`. `bash`, `edit`, `write` tắt. Muốn model đọc PDF/Word qua script Python thì bật ô "Cho phép model chạy lệnh và sửa file" trong Cài đặt, khi đó nó có thể đổi file trong thư mục dự án.
- **`--approve`.** Chế độ RPC không hỏi được nên server chạy Pi với cờ này để nạp extension/skill trong `.pi/`. Đây là code của bạn, nhưng đừng trỏ server vào thư mục lạ.
- **Chỉ nghe ở 127.0.0.1**, từ chối request có Host hoặc Origin lạ. API key lưu trong localStorage của trình duyệt, server giữ trong bộ nhớ và truyền cho Pi qua `--api-key`, không ghi ra file.
- **Đáp án đúng nằm trong trang.** Để hiện phản hồi ngay, thẻ quiz nhận kèm đáp án đúng, nên ai mở công cụ dev của trình duyệt sẽ thấy trước.
- **Không có** subagent và các tool vẽ hình thành file (`write_mermaid`, `render_svg`...). Mermaid vẫn hiển thị nếu model viết khối ```mermaid trong câu trả lời. Mermaid và KaTeX tải từ CDN nên cần mạng.
- Bản cập nhật Pi có thể đổi giao thức. Server này viết theo tài liệu Pi 1.5.2.
- Đổi cổng: đặt biến `PORT` trước khi chạy `node web\server.js`.

## Xử lý lỗi

- `Khong tim thay lenh "pi"`: Pi chưa cài, hoặc cần mở lại cửa sổ sau khi cài.
- Chip đỏ "Pi đã dừng" kèm lỗi: thường là sai provider, model hoặc API key. Mở Cài đặt xem "Nhật ký Pi".
- Cổng 3210 đang được dùng: Pi Web đã chạy ở một cửa sổ khác, hoặc đổi `PORT`.
- Quiz không hiện thẻ mà Pi báo lỗi: kiểm tra ba file extension đã được thay đúng bản trong zip.
