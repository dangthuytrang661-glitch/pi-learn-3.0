---
name: adaptive-method
description: Trong lúc dạy, nhận biết phương pháp/cách học hiện tại không còn phù hợp (người đang kẹt hoặc người học giỏi bị dưới sức) và điều chỉnh từng chiều một (Teaching Strategy Adaptation). Dùng sau khi đã chẩn đoán và đã chọn phương pháp.
---

# Teaching Strategy Adaptation: khi nào phương pháp không còn phù hợp

Không chỉ riêng trường hợp học sinh học kém, hổng kiến thức nhiều. Mà còn tính đến trường hợp học giỏi: đôi khi dạng bài quá dễ, gợi ý quá nhiều cũng có thể dẫn đến sự chán nản của học sinh.

Cơ chế này gọi là Teaching Strategy Adaptation. Mục tiêu là giữ người học ở mức thử thách vừa đủ: không dưới sức (dễ chán), không quá sức (dễ bực bội).

Vì vậy nó phải xử lý cả hai hướng: người đang kẹt cần thêm hỗ trợ, người học giỏi cần bớt hỗ trợ. Các tên lý thuyết dưới đây nhớ từ kiến thức chung, chưa tra lại, nên trích dẫn thì kiểm tra nguồn.

## 1. Năm nguyên tắc

1. **Không kết luận từ một dấu hiệu.** Trả lời chậm hoặc sai một câu không nói lên gì. Cần nhiều tín hiệu cùng hướng, và mỗi tín hiệu có nhiều nguyên nhân, nên phải kiểm chứng trước khi đổi.

2. **Tách hai loại tín hiệu.** Tín hiệu trạng thái (người học đang ở đâu) dẫn tới chọn phương pháp. Tín hiệu thất bại (phương pháp đã dùng có hiệu quả không) dẫn tới giữ hoặc đổi. "Phương pháp không hợp" chỉ kết luận được sau khi đã dùng nó.

   Có hai câu hỏi mà AI phải trả lời:
   - Tín hiệu trạng thái: học sinh hiện tại đang ở trình độ nào, cần được hỗ trợ ra sao?
   - Tín hiệu thất bại: sau khi áp dụng một phương pháp dạy, phương pháp đó có thực sự hiệu quả không?

   Hai loại tín hiệu này khác nhau. Trạng thái quyết định nên dạy bằng cách nào. Kết quả sau khi dạy quyết định có nên tiếp tục cách đó không.

   Ví dụ:
   - Trước khi dạy: AI phát hiện học sinh chưa biết vận dụng Delta → chọn phương pháp Ví dụ mẫu.
   - Sau khi dạy: học sinh vẫn không tự giải được bài tương tự → AI xem xét đổi phương pháp sang Scaffolding (chia nhỏ bài tập và hướng dẫn từng bước).

3. **Hai chiều.** Thiếu hỗ trợ và thừa hỗ trợ đều là phương pháp không hợp. Với người đã có nền, hướng dẫn thừa có thể làm chậm và gây chán (hiệu ứng đảo ngược theo mức chuyên môn, Kalyuga). Hỗ trợ cần khớp với nhu cầu, không phải cho tối đa (còn gọi là "assistance dilemma").

4. **Đổi một chiều mỗi lần.** Đổi nhiều thứ cùng lúc thì không biết cái nào có tác dụng.

   Giả sử học sinh làm bài không tốt. AI đồng thời: đổi phương pháp giảng dạy; giảm độ khó; tăng số lượng gợi ý; đổi dạng bài tập. Sau đó học sinh làm đúng. Vậy điều gì đã giúp học sinh tiến bộ? Không thể xác định được vì AI đã thay đổi quá nhiều yếu tố.

   Vì vậy, nên thay đổi từng yếu tố một, chẳng hạn giữ nguyên độ khó nhưng chuyển từ giải thích lý thuyết sang ví dụ mẫu.

5. **Thành công đo bằng kết quả không hỗ trợ.** Làm tốt khi đang được gợi ý chưa chắc là đã học được.

   Giả sử AI hướng dẫn học sinh giải bài toán: AI chỉ cách tính Delta; AI nhắc công thức nghiệm; AI hướng dẫn thay số; học sinh làm theo và có đáp án đúng. Có thể kết luận học sinh đã nắm vững kiến thức chưa? Chưa chắc. Vì học sinh có thể chỉ làm đúng nhờ sự trợ giúp của AI.

## 2. Bốn chiều có thể điều chỉnh

| Chiều | Các mức |
|---|---|
| Mức hỗ trợ | Ví dụ giải sẵn, bài điền chỗ trống, bài có gợi ý khi cần, bài tự làm |
| Cách biểu diễn | Ví dụ số, hình, phép so sánh, ví dụ đối chiếu đúng với sai |
| Độ khó và nhịp | Bước nhỏ hay lớn, nén hay giãn, có nghỉ không |
| Vai trò người nói | Mô hình giảng, hay người học dự đoán, giải thích, tìm lỗi |

**Bậc gợi ý dùng thống nhất:** bậc 1 nhắc hướng, bậc 2 gợi bước, bậc 3 giải mẫu một bước hoặc xem lời giải.

## 3. Bảng tín hiệu hai chiều

Mọi ngưỡng là giả thuyết khởi đầu của nhóm, không phải kết luận khoa học.

### A. Người đang kẹt: thiếu hỗ trợ hoặc phương pháp chưa hiệu quả

| Tín hiệu (đo được) | Nguyên nhân giả thuyết | Kiểm chứng trước khi đổi | Điều chỉnh |
|---|---|---|---|
| Từ 2 câu độc lập cùng nhãn lỗi (chưa giải thích) | Ngộ nhận | Loại bất cẩn bằng câu tương đương; hỏi lý do | Cách biểu diễn: ví dụ đối chiếu |
| Cùng lỗi đó sau khi giải thích bằng M1, từ 2 câu độc lập | M1 chưa hiệu quả (tín hiệu thất bại thật) | Đã kiểm tra tiên quyết và độ hợp lệ câu hỏi chưa? | Một chiều: cách biểu diễn, giữ nguyên mức hỗ trợ |
| Đúng câu mẫu, sai câu biến đổi (câu cặp) | Chưa chuyển giao, học theo mẫu bề mặt | Câu biến đổi thứ hai khác bề mặt | Độ khó: bài biến đổi có hướng dẫn |
| Cần gợi ý từ bậc 2 ở 3 câu liên tiếp | Quá khó, thiếu nền, hoặc lạm dụng gợi ý | (a) 1 đến 2 câu tiên quyết; (b) có thử trước khi xin không; (c) gợi ý có dẫn tới đúng không | Thiếu nền: về nút tiên quyết. Quá khó: hạ một nấc, chia nhỏ. Lạm dụng: yêu cầu thử trước |
| Đúng khi có gợi ý, sai khi bỏ (câu tương đương) | Phụ thuộc hỗ trợ | Thử câu tương đương không gợi ý | Mức hỗ trợ: giảm một bậc mỗi lần; sai tăng thì quay lại bậc cũ |
| Nghe lời giải nhưng không chọn đúng lý do | Nhớ thao tác, chưa hiểu bản chất | Câu "chọn lý do" và "dự đoán bước kế" | Vai trò: để người học giải thích hoặc dự đoán trước |
| Sai tăng vọt sau khi tăng độ khó, vượt xa mức nền | Vượt biên, hoặc thiếu tiên quyết | Hỏi tiên quyết; lần sau chỉ tăng một chiều | Lùi một nấc, hoặc về nút |
| Không tiến bộ sau 2 phương pháp | Chẩn đoán sai, hoặc thiếu nền sâu hơn | Quay lại chẩn đoán (skill diagnose) | Dừng đổi; nếu vẫn kẹt thì nói thẳng và gợi ý hỏi thầy cô |

### B. Người học giỏi: thừa hỗ trợ hoặc dưới sức

| Tín hiệu (đo được) | Nguyên nhân giả thuyết | Kiểm chứng trước khi đổi | Điều chỉnh |
|---|---|---|---|
| Từ 3 câu đúng liên tiếp, ngay lần đầu, không gợi ý, trên câu dưới hoặc ngang mức đã chứng minh | Câu dưới sức | Thử một câu cao hơn rõ rệt (không tăng từng chút) | Nén: bỏ bước lặp, nhảy tới bài khó hơn |
| Được cho gợi ý khi chưa xin, vẫn đúng | Hỗ trợ thừa | Bỏ gợi ý ở câu kế, xem kết quả | Giảm hỗ trợ một bậc (fading) |
| Đúng nhanh, tin nhắn ngắn dần, không hỏi gì | Quá dễ, hoặc chán (kết hợp affect-aware) | Hỏi "đi nhanh hơn nhé?" | Tăng thử thách, hoặc giao vai trò: dự đoán bước kế, tìm lỗi, giải thích |
| Sai nhỏ ở câu dễ, người học đang tự tin và làm nhanh | Bất cẩn do tự tin quá | Câu tương đương cùng khái niệm | Không giảng lại. Cho bài chuyển giao hoặc "tìm lỗi trong lời giải" để buộc kiểm tra |
| Giải thích được và chuyển giao tốt nhưng vẫn bị dạy tuần tự từng bước | Phương pháp chậm hơn mức cần | Cho câu chuyển giao xa hơn | Nén lộ trình, bỏ các nút đã chắc |

Hai lưu ý cho hướng B. Đúng liên tục chưa chắc là chán: luyện cho trôi chảy và ghi nhớ cũng có ích, nên chỉ coi là "dư" khi có thêm tín hiệu khác (đúng ngay lần đầu, không gợi ý, tin cộc dần, không hỏi). Và cũng đừng đẩy khó quá nhanh, vì tăng nhiều chiều một lúc thì không rõ sai do đâu.

## 4. Phân biệt nguyên nhân bằng phép thử

| Nguyên nhân | Phép thử phân biệt |
|---|---|
| Thiếu nền | Sai ở câu tiên quyết dễ hơn |
| Quá khó | Tiên quyết đúng, bản hạ một nấc thì đúng |
| Ngộ nhận | Cùng nhãn lỗi lặp lại, chọn lý do sai nhất quán |
| Chỉ nhớ thao tác | Đúng bài mẫu, sai biến đổi, không chọn đúng lý do |
| Phụ thuộc hướng dẫn | Đúng khi có gợi ý, sai khi bỏ |
| Lạm dụng gợi ý hoặc đoán bừa | Xin gợi ý ngay không thử, sai rải rác, tin cộc |
| Bất cẩn | Sai một lần, câu tương đương đúng |
| Dưới sức | Đúng ngay lần đầu, không gợi ý; câu cao hơn rõ rệt cũng đúng |
| Mệt hoặc mất tập trung | Dấu hiệu từ affect-aware; chỉnh nhịp, không đổi phương pháp |
| Câu hỏi hoặc hệ thống lỗi | Kiểm lại đáp án đúng, xem có mơ hồ không |

## 5. Thủ tục trước khi kết luận "phương pháp không hợp"

Đi từ rẻ đến đắt:

1. Câu hỏi có hợp lệ không (đáp án đúng, không mơ hồ)?
2. Có phải bất cẩn không?
3. Có phải mệt hoặc chán không? (chỉnh nhịp, không đổi phương pháp)
4. Có thiếu tiên quyết không? (hướng A) Có dưới sức không? (hướng B)
5. Mức hỗ trợ và độ khó có khớp không?

Chỉ khi năm bước trên không giải thích được mới kết luận phương pháp không hiệu quả, và đổi một chiều.

## 6. Định nghĩa thất bại, thành công, chống đổi liên tục

- **Tiêu chí thành công đặt trước khi đổi.** Ví dụ: đúng từ 2 câu đồng dạng mới, không hỗ trợ, và chọn được lý do.
- **Thất bại:** phương pháp đã dùng từ 3 cơ hội trên cùng một nút, và kết quả không hỗ trợ không khá hơn trước khi dùng. Có tiến bộ, dù chậm, thì giữ.
- **Chống đổi liên tục:** sau khi đổi, quan sát từ 2 đến 3 cơ hội. Tối đa 3 phương pháp cho một nút, rồi quay lại chẩn đoán hoặc gợi ý hỏi người thật.
- **Với hướng B:** coi là thành công khi người học vẫn đúng ở mức khó hơn và hỗ trợ ít hơn, không cần thêm bước.

## 7. Hai ví dụ ngắn (số liệu minh họa)

**Người đang kẹt (nút chuyển vế).** Sai hai câu độc lập cùng nhãn quên_đổi_dấu (ngộ nhận). Giải thích lý thuyết (M1), hai câu sau vẫn lỗi cũ (0/2). Kiểm tra tiên quyết và câu hỏi đều ổn, đổi một chiều sang ví dụ đối chiếu (M2). Hai câu đồng dạng mới đều đúng không gợi ý, và chọn được lý do. Kiểm tra trễ bằng câu khác bề mặt đúng. Ghi: M2 thành công 1/1, M1 thất bại 0/2, độ chắc thấp.

**Người học giỏi (nút nhận diện hệ số).** Ba câu đúng liên tiếp, ngay lần đầu, không gợi ý, tin nhắn ngắn dần. Thử một câu cao hơn rõ rệt (biệt thức với a ≠ 1): đúng. Nén nút này, bỏ phần giải thích lặp, chuyển sang vai trò "tìm lỗi trong lời giải". Kiểm tra: người học vẫn đúng ở mức khó hơn với ít hỗ trợ hơn. Ghi lại cho nút này, độ chắc thấp.

## 8. Dặn mô hình

Đừng giải thích hoặc gợi ý thừa (mô hình hay làm quá): hỗ trợ khớp nhu cầu, không hơn.

Bậc gợi ý đã dùng phải được ghi nhận (xin gợi ý qua tin nhắn thì mô hình thấy được).
