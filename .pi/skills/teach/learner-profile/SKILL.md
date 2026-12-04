---
name: learner-profile
description: Dùng hồ sơ người học đã lưu qua các buổi: chọn chủ đề bằng learner_topic ở đầu buổi, gắn metadata (node, itemId, itemType, difficulty, help, method) và nhãn lỗi vào mọi quiz, đọc dòng [Hồ sơ] trong kết quả, ghi phương pháp bằng learner_method, lưu mục tiêu bằng learner_context. Dùng mỗi khi dạy hoặc ôn một chủ đề có thể quay lại sau.
---

# Dùng hồ sơ người học

Hồ sơ, log và lịch sử được lưu trong thư mục `.pi` của dự án, tách theo chủ đề (môn và chủ đề, ví dụ `toan_phuong_trinh_bac_nhat`). Phần đếm và suy ra trạng thái nút do **code** của extension `learner-log` làm, không phải mô hình. Việc của mô hình là chọn chủ đề, gắn đúng metadata vào quiz, và đọc kết quả.

| Nơi lưu | Nội dung | Giữ bao lâu |
|---|---|---|
| `Hồ sơ người học/<key>.json` | Trạng thái từng nút, mục tiêu và bối cảnh | Lâu dài |
| `log_even/<key>/buoi_N.jsonl` | Sự kiện thô từng buổi: câu trả lời, mốc giờ, tin nhắn, phương pháp | 5 buổi gần nhất |
| `Learning History/<key>.json` | Tóm tắt từng buổi, sổ phương pháp, kiểm tra trễ | Lâu dài |

## 1. Đầu buổi

1. Yêu cầu học tự nhiên như “dạy tôi…”, “hướng dẫn…”, “tôi muốn học…” được extension nhận diện ở hook `input`; người học không cần gõ `/hoc`.
2. Khi Probe gate hoạt động, extension bổ sung chỉ dẫn hệ thống và chặn các tool không thuộc luồng Probe. Model phải gọi `learner_topic` trước, rồi hỏi quiz kiến thức tiên quyết.
3. Nếu đầu cuộc trò chuyện đã có tin nhắn bắt đầu bằng "HỒ SƠ NGƯỜI HỌC" (extension tự chèn khi người học quay lại chủ đề cũ hoặc dùng `/hoc`), dùng nó và không tạo hồ sơ trùng.
4. Nếu chưa có hồ sơ phù hợp, gọi `learner_topic` một lần với `subject` và `topic` suy ra từ yêu cầu; nếu mơ hồ thì hỏi một câu ngắn để xác định chủ đề.
5. Mục tiêu, thời gian, và điều người học tự nói về cách học: lưu bằng `learner_context`. Chỉ lưu điều người học thực sự nói.

### Probe gate mặc định

- Mặc định: 8 câu quiz đã được trả lời, mỗi câu một lần gọi tool, `phase: probe`.
- Câu hỏi phải kiểm tra các kiến thức tiên quyết, từ dễ đến khó; không hỏi bài toán tổng hợp của mục tiêu ngay từ đầu.
- Extension theo dõi số câu và yêu cầu tiếp tục Probe nếu model định kết thúc sớm. Sau 3 lượt không tạo được quiz hợp lệ, extension dừng mà không cho bài giảng xuất hiện, báo người dùng gửi lại yêu cầu.
- Người học có thể nói rõ muốn bỏ qua kiểm tra đầu vào; khi đó hồ sơ phải được coi là chưa được đánh giá.

## 2. Dùng hồ sơ trong pha Probe của skill teach

Hồ sơ là điểm xuất phát của bước 1a, không thay thế nó. Mục tiêu vẫn là tìm ranh giới (có sàn và trần), nhưng bắt đầu từ ranh giới đã lưu thay vì từ giữa:

- Nút **CHẮC**: là sàn. Một câu kiểm tra trễ (`late: true`) là đủ; đúng thì nhảy khó hơn, đừng dò lại câu dễ.
- Nút **NGỘ NHẬN, MỘT PHẦN, CHƯA BIẾT**: là chỗ cần dò và dạy.
- Nút độ chắc **thấp** (ít hơn 2 câu): chưa tin được, cần thêm câu độc lập.
- Nút chưa có trong hồ sơ: dò như bình thường.

## 3. Gắn metadata vào mọi quiz

Mỗi quiz thuộc chủ đề đang học phải có:

| Trường | Quy ước |
|---|---|
| `node` | Một nút kiến thức, snake_case không dấu, ngắn (`chuyen_ve`). Dùng lại đúng tên đã có trong hồ sơ. Mỗi câu một nút |
| `itemId` | Mã câu ổn định (`cv-03`). Hỏi lại đúng câu đó thì giữ mã. Câu mới cho cùng nút thì mã mới. Hai câu độc lập là hai mã khác nhau, đó là cách code đếm "câu độc lập" |
| `itemType` | `mau`, `bien_doi`, `chuyen_giao`, `chon_ly_do`, `tim_loi`, `cap_doi` |
| `difficulty` | `duoi`, `ngang`, `tren` so với mức người học đã chứng minh |
| `help` | Bậc gợi ý cao nhất đã cho **trước câu này**: 0 không có, 1 nhắc hướng, 2 gợi bước, 3 giải mẫu một bước |
| `method` | Mã chiến lược đang dùng cho nút này (`M-WEX`...) |
| `late` | `true` khi là kiểm tra trễ một nút đã dạy từ trước |
| `phase` | `probe`, `practice`, `check`; câu chẩn đoán đầu buổi phải dùng `probe` để extension đếm tự động |

**Nhãn lỗi:** `value` của mỗi đáp án nhiễu là nhãn hiểu lầm, snake_case ngắn, mỗi nhiễu một nhãn, và nhãn nào cũng phải khác nhau trong cùng một câu (ví dụ `quen_doi_dau`, `nham_dau_b`). Đáp án đúng có `value` riêng (ví dụ `dung`). Dùng lại cùng một nhãn cho cùng một hiểu lầm ở các câu khác nhau, vì code đếm "cùng nhãn ở từ 2 câu" để kết luận ngộ nhận. Nhãn không giống mẫu chữ không dấu ngắn (ví dụ cả câu) không được đếm. Cách viết đáp án vẫn theo phần "Writing quiz options" của skill teach.

## 4. Đọc kết quả quiz

Cuối kết quả có dòng `[Hồ sơ] nút: TRẠNG THÁI (độ chắc, số câu) · vận dụng · hỗ trợ cần · cờ`, và `Nhãn lỗi đã chọn` khi sai. **Đừng tự đếm lại**, dùng dòng này.

Trạng thái: CHẮC (từ 2 câu độc lập đúng, không gợi ý, không cùng một dạng duy nhất), NGỘ NHẬN (cùng nhãn lỗi ở từ 2 câu khác nhau, đến khi có 2 câu độc lập đúng sau đó), MỘT PHẦN, CHƯA BIẾT. Mọi ngưỡng là giả thuyết khởi đầu.

| Cờ | Nghĩa | Hướng xử lý (xem adaptive-method) |
|---|---|---|
| `nghi_bat_can` | Sai một lần, nhãn không lặp, các câu trước đều đúng | Không giảng lại. Cho câu tương đương |
| `can_goi_y_lien_tuc` | Từ 3 câu liên tiếp phải gợi ý từ bậc 2 | Kiểm tiên quyết, hạ một nấc, hoặc yêu cầu thử trước khi xin gợi ý |
| `phu_thuoc_goi_y` | Đúng khi có gợi ý, sai khi bỏ | Giảm gợi ý một bậc |
| `duoi_suc` | 3 câu liên tiếp đúng ngay, không gợi ý, không có câu `tren` | Thử một câu `tren` rõ rệt, rồi M-CMP |
| `cham_bat_thuong` | Lâu hơn 2 lần mức nền của chính người đó | Chỉnh nhịp (affect-aware), không đổi phương pháp |
| `quen_sau_kiem_tra_tre` | Sai ở câu `late` | Học lại bằng chiến lược khác |
| `khong_biet_lien_tiep` | "I don't know" hai câu liên tiếp | Ngừng đẩy khó |
| `can_cau_khac_dang` | Đủ câu đúng nhưng cùng một dạng | Thêm một câu khác dạng |
| `chinh_tay` | Nút này bị chỉnh tay trong file hồ sơ | Tin trạng thái đã chỉnh |

Hai tín hiệu của adaptive-method code **chưa** tính: "sai tăng vọt sau khi tăng độ khó" và "nghe lời giải nhưng không chọn đúng lý do". Với "đúng nhưng đoán" và "sai nhưng rất chắc" cũng chưa có dữ liệu vì quiz chưa có thang độ chắc.

## 5. Ghi phương pháp

Gọi `learner_method` khi **bắt đầu** một chiến lược trên một nút (`status: start`, kèm `criterion` đặt trước và `dimension` là chiều duy nhất đã đổi), và khi tiêu chí đạt hoặc thất bại (`success` hoặc `fail`). Kết quả liệt kê các chiến lược đã thử ở nút đó. Từ 3 chiến lược trở lên thì dừng đổi và làm theo adaptive-method (chẩn đoán lại, hoặc gợi ý hỏi thầy cô). Số câu quiz đúng không gợi ý theo từng chiến lược (gắn qua `method`) code tự cộng.

## 6. Không làm

- Không ghi hay sửa file hồ sơ, log, lịch sử bằng write, edit hoặc bash. Code sở hữu chúng. Muốn chỉnh tay một nút thì người dùng sửa trường `override` trong file hồ sơ.
- Không bịa nút, nhãn hay mã câu cho hợp. Không gắn nhãn người ("học sinh kiểu thị giác"): hồ sơ chỉ nói về nút và về phương pháp nào có tác dụng ở nút nào.
- Không báo "đã lưu hồ sơ" sau mỗi câu. Dữ liệu được lưu sau từng câu, không cần bước kết thúc buổi.
- Quiz không thuộc chủ đề đang học (hỏi ngoài lề) thì không cần metadata.
- Khi chọn chủ đề, extension tạo ngay ba nơi lưu và mở buổi; dùng `/learner-status` để kiểm tra `cwd`, thư mục `.pi`, đường dẫn Profile/History/Log và trạng thái Probe gate.
- Mặc định không lưu nguyên văn tin nhắn người học; chỉ lưu sự kiện quiz, nhãn lỗi, metadata và mốc thời gian.
- `quiz` hiện vẫn là câu hỏi có lựa chọn để chấm tự động. Với câu trả lời mở ngắn/tự khai, dùng `ask_user_question`; sau đó chỉ lưu phần bối cảnh cần thiết bằng `learner_context`. Câu trả lời mở chưa được extension tự chấm thành trạng thái kiến thức.
