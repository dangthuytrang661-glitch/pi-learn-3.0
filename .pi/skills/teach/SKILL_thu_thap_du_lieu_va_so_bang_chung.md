---
name: learning-evidence
description: Quy tắc thu thập và diễn giải dữ liệu học tập: sáu nhóm log, bộ nhãn lỗi (đặt trong value của quiz), cách tính tín hiệu từ log thô, cách đánh giá một lần đổi phương pháp có hiệu quả không, sổ bằng chứng, và quy tắc riêng tư. Dùng khi đặt nhãn lỗi cho đáp án nhiễu, đọc file log, hoặc ghi kết quả một phương pháp.
---

# Thu thập dữ liệu và sổ bằng chứng

## 1. Sáu nguyên tắc

1. **Thu để quyết định.** Mỗi trường dữ liệu phải phục vụ ít nhất một tín hiệu (skill adaptive-method), giống quy tắc giữ trường ở hồ sơ người học. Thu thừa thì thêm nhiễu và thêm rủi ro riêng tư.
2. **Ghi sự kiện thô, diễn giải sau.** Log chỉ chứa việc đã xảy ra (đáp án chọn, mốc giờ). Các kết luận như "ngộ nhận" tính từ log, để đổi cách diễn giải mà không mất dữ liệu.
3. **Mọi bản ghi gắn bối cảnh:** nút, loại câu, độ khó, phương pháp đang dùng, mức hỗ trợ. Thiếu bối cảnh thì không đánh giá được phương pháp, mà đó là mục tiêu của skill adaptive-method.
4. **Bộ nhãn lỗi đóng, cố định theo chủ đề.** Nếu mô hình đặt tên lỗi tự do mỗi lần thì không đếm được "cùng một dạng lỗi".
5. **So với mức nền của chính người học.** Bài báo về lỗi bất cẩn chuẩn hóa thời gian theo trung bình của nhiều học sinh trên cùng bước. Nhóm không có dữ liệu đó, nên chỉ so với người đó trên câu cùng độ khó.
6. **Thiếu dữ liệu thì ghi là thiếu.** Tín hiệu nào cần dữ liệu chưa có thì bỏ tạm, không suy đoán.

## 2. Sáu nhóm dữ liệu

| Nhóm | Trường cần ghi | Phục vụ tín hiệu | Hệ thống hiện có? |
|---|---|---|---|
| Answer Log | Nút, mã câu, loại câu (mẫu, biến đổi, chuyển giao, chọn lý do, tìm lỗi), độ khó (dưới, ngang, trên biên), nhãn lỗi của đáp án chọn, đúng/sai, "I don't know", độ chắc, ghi chú | Lỗi lặp lại, mẫu đúng biến đổi sai, đúng ngay lần đầu | Một phần: đúng/sai, "I don't know", ghi chú, đáp án chọn. Chưa có loại câu, độ khó, độ chắc |
| Time Log | Mốc hiện câu, mốc trả lời, khoảng nghỉ giữa các tin nhắn | Thời gian bất thường, đúng nhanh | Chưa có |
| Interaction Log | Bậc gợi ý đã dùng (1, 2, 3), số lần xin gợi ý, xem lời giải, sửa đáp án | Cần gợi ý liên tục, phụ thuộc hỗ trợ, thừa hỗ trợ | Xin gợi ý qua tin nhắn thì có. Xem lời giải và sửa đáp án thì không có tính năng (quiz chốt ngay khi bấm Enter) |
| Method Log (mới) | Phương pháp đang dùng (mã), chiều đã đổi (hỗ trợ, biểu diễn, độ khó, vai trò), lý do đổi, tiêu chí thành công đặt trước, số cơ hội đã dùng | Lỗi sau khi giải thích, không tiến bộ sau 2 phương pháp | Chưa có |
| Learning History | Trạng thái từng nút, sổ bằng chứng, kết quả kiểm tra trễ | Kiểm chứng và giữ hay đổi | Chưa có: mô hình không nhớ giữa các buổi |
| Ngữ cảnh cảm xúc | Trạng thái, độ tin cậy, mã dấu hiệu | Mệt hoặc chán (chỉnh nhịp) | Có nếu bật chế độ ghi nhận của affect-aware, nhưng chỉ trong buổi |

## 3. Bộ nhãn lỗi

Quy tắc đặt nhãn: `chủ_đề.nút.lỗi`, nhãn đóng và có phiên bản. Mỗi đáp án nhiễu tối đa một nhãn. Đáp án đúng hoặc chưa có nhãn thì ghi khác.

| Nút | Nhãn | Hiểu lầm |
|---|---|---|
| bac2.chuyen_ve | quen_doi_dau | Chuyển vế không đổi dấu |
| bac2.chuyen_ve | quen_chia_he_so | Quên chia cho hệ số |
| bac2.cong_thuc_nghiem | nham_dau_b | Dùng b thay vì −b |
| bac2.cong_thuc_nghiem | mau_so_2 | Dùng mẫu 2 thay vì 2a |
| bac2.so_nghiem | bac2_luon_2_nghiem | Bậc hai luôn có hai nghiệm |

### Cách gắn nhãn (không cần sửa quiz.ts)

Công cụ quiz cho mỗi đáp án một trường `value` (người học chỉ thấy `label`), và kết quả trả về `value` của đáp án đã chọn trong `details.answers`. Đặt nhãn lỗi vào `value`, còn đáp án đúng đặt `value` riêng (và truyền đúng giá trị đó vào `correctAnswer`). Hai đáp án trùng `value` trong cùng một câu sẽ báo lỗi, nên mỗi nhãn phải khác nhau trong câu.

(Điều này được suy ra từ code quiz.ts, chưa chạy thử.)

## 4. Ba mức thu thập

| Mức | Cách làm | Thu được | Giới hạn |
|---|---|---|---|
| 0. Chỉ prompt | Mô hình đọc kết quả quiz và tin nhắn rồi giữ sổ trong ngữ cảnh | Đúng/sai, "I don't know", ghi chú, nhãn lỗi (qua value), xin gợi ý qua chat | Mô hình đếm từ lịch sử nên dễ lệch khi buổi dài; mất khi tắt pi; không có thời gian |
| 1. Extension nhỏ ghi log | Nghe sự kiện `tool_result` của quiz và `message_end` của người dùng (cùng cách md-log đang làm), ghi vào file `.jsonl` | Log có cấu trúc, đếm chính xác, giữ giữa các buổi, mốc giờ thô | Mốc giờ tính từ lúc hiện câu đến lúc thoát popup, nên lẫn cả thời gian đọc phản hồi |
| 2. Sửa quiz.ts | Ghi mốc lúc người học bấm chọn (chuyển sang pha phản hồi), thêm thang độ chắc | Thời gian trả lời chính xác, độ chắc | Phải sửa code có sẵn |

Một bản ghi mẫu ở mức 1:

```json
{"t":"2026-11-08T10:12:44","session":"s03","node":"bac2.chuyen_ve","item":"cv-03",
 "type":"bien_doi","difficulty":"ngang","method":"M1","help":0,
 "answer":"quen_doi_dau","correct":false,"dontKnow":false,"note":null}
```

Hai người dùng log, hai cách đưa tới:

- **Phân tích sau buổi (đánh giá hiệu quả):** đọc file, không cần mô hình.
- **Điều chỉnh ngay trong buổi:** log phải đến được mô hình. Cách chắc là dặn skill đọc file sổ bằng công cụ `read` ở đầu buổi hoặc khi cần quyết định. Chưa biết pi có móc để extension tự chèn nội dung vào ngữ cảnh của mô hình hay không, nên đừng hứa tính năng đó khi chưa kiểm.

## 5. Từ log thô sang tín hiệu

Mọi ngưỡng là giả thuyết khởi đầu của nhóm.

| Tín hiệu | Tính từ log thế nào | Cần dữ liệu | Dùng được ở mức |
|---|---|---|---|
| Lỗi lặp lại | Số item khác nhau cùng một nhãn lỗi trong cùng nút, từ 2 | Nhãn lỗi | 0, 1 |
| Lỗi sau khi giải thích | Như trên, nhưng chỉ tính các câu sau mốc đổi sang phương pháp M | Nhãn lỗi, Method Log | 1 |
| Mẫu đúng, biến đổi sai | Cặp câu cùng nút: câu mẫu đúng, câu biến đổi sai | Loại câu | 0, 1 |
| Cần gợi ý liên tục | Bậc gợi ý cao nhất từ 2 ở 3 câu liên tiếp | Bậc gợi ý | 0 (qua chat), 1 |
| Phụ thuộc hỗ trợ | Đúng khi help > 0, sai ở câu tương đương help = 0 | Bậc gợi ý, câu tương đương | 1 |
| Dưới sức | Từ 3 câu đúng liên tiếp, ngay lần đầu, help = 0, độ khó dưới hoặc ngang mức đã chứng minh | Độ khó, bậc gợi ý | 0, 1 |
| Sai vượt mức nền sau khi tăng độ khó | Tỷ lệ sai ở câu khó hơn so với câu ngang mức trước đó của chính người đó | Độ khó | 1 |
| Không tiến bộ sau 2 phương pháp | Số phương pháp đã thử cho nút và kết quả không hỗ trợ mỗi lần | Method Log | 1 |
| Thời gian bất thường | Lâu hơn khoảng 2 lần mức nền của người đó ở câu cùng độ khó | Time Log chính xác | Chỉ mức 2; tạm bỏ nếu chưa có |
| Mệt hoặc chán | Lấy từ affect-aware | Chế độ ghi nhận | 0 |

## 6. Đánh giá việc đổi phương pháp có hiệu quả không

| Bước | Việc |
|---|---|
| 1 | Đặt tiêu chí thành công trước khi đổi, ví dụ đúng từ 2 câu đồng dạng mới, không hỗ trợ, và chọn được lý do |
| 2 | Kiểm tra ngay: câu đồng dạng chưa từng thấy, không gợi ý |
| 3 | Kiểm tra trễ: sau vài câu chủ đề khác hoặc đầu buổi sau, một câu khác bề mặt. Tách "nhớ tạm" khỏi "đã học" |
| 4 | Chống đổi liên tục: quan sát từ 2 đến 3 cơ hội sau mỗi lần đổi; tối đa 3 phương pháp cho một nút |
| 5 | Ghi sổ bằng chứng có phạm vi, không gắn nhãn người |

### Mẫu sổ bằng chứng (số liệu minh họa)

| Nút | Ngộ nhận | Phương pháp | Thành công/lần thử | Độ chắc |
|---|---|---|---|---|
| bac2.chuyen_ve | quen_doi_dau | M1: giải thích lý thuyết | 0/2 | Thấp |
| bac2.chuyen_ve | quen_doi_dau | M2: ví dụ đối chiếu | 1/1, qua kiểm tra trễ | Thấp |

Không ghi "người này hợp ví dụ". Chỉ ghi cái gì có tác dụng, ở nút nào, với ngộ nhận nào, bao nhiêu lần.

Ví dụ năm bước vẫn đúng tinh thần, nhưng cần thêm ba chỗ: bước 1 chỉ là nghi (một câu sai chưa đủ), cần hai câu độc lập mới gọi là ngộ nhận; bước 4 mới là dấu hiệu tốt, chưa phải bằng chứng; bước 5 cần kiểm tra trễ trước khi cập nhật hồ sơ.

## 7. Riêng tư

- Chỉ thu đúng các trường ở bảng sáu nhóm dữ liệu và không thu thông tin nhận dạng (tên thật, lớp, trường) vào log.
- File log nằm trên máy người điều hành. md-log chép toàn bộ hội thoại vào file markdown, và gói Gemini miễn phí có thể dùng dữ liệu cải thiện sản phẩm của Google. Nếu người thử là học sinh thì phải thông báo và xin phép.
- Lệnh `/md-log` có thể ghi đè file đã có nội dung khi phiên đã có tin nhắn (suy ra từ code, chưa thử), nên chỉ liên kết vào file trống hoặc đã sao lưu.
