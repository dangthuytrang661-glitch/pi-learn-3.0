---
name: diagnose
description: Chẩn đoán người học trước khi dạy: dò thích nghi bằng quiz, xây hồ sơ người học theo từng nút kiến thức (không gắn nhãn kiểu người học), suy ra trạng thái nút và chọn giả thuyết phương pháp khởi đầu. Dùng ở pha Probe của skill teach.
---

# Chẩn đoán người học

Để biết phương pháp nào hợp với người nào thì phải đoán. Đoán cái gì: người học đang biết gì, yếu ở đâu, có đặc điểm học tập nào?

Để đoán được thì phải hỏi. Để đặt được câu hỏi thì phải biết mục tiêu mình cần làm gì. Từ đó lựa chọn câu hỏi để khai thác cho mục đích.

Không phân loại cứng vào các nhóm a, b, c cụ thể, ví dụ: tư duy tốt, học chậm,...

Mà xây **HỒ SƠ NGƯỜI HỌC theo từng nội dung cụ thể**, vì một người có thể giỏi phương trình bậc nhất nhưng kém bậc 2, hiểu lý thuyết nhưng chưa biết vận dụng vào bài tập. Vậy nên không thể kết luận học sinh đó thuộc một kiểu cố định.

Do đó AI không nên gắn nhãn một học sinh thuộc kiểu người học A, B hay C, mà phải theo dõi xem học sinh đó đang hiểu đến đâu ở từng kiến thức cụ thể.

## 1. Năm nhóm thông tin của hồ sơ

| Nhóm | Hệ thống cần biết gì? | Ví dụ | Quyết định dạy nó điều khiển |
|---|---|---|---|
| 1. Trạng thái kiến thức theo nút (gộp "Kiến thức nền" và "Lỗ hổng") | Với từng khái niệm: chưa biết, một phần, chắc, hay có ngộ nhận loại nào, kèm độ chắc chắn | Chắc phương trình bậc nhất, một phần ở công thức nghiệm, ngộ nhận "nghiệm luôn có dấu của −b" | Bắt đầu dạy từ nút nào, quay về nút nào |
| 2. Mức vận dụng (thay "Khả năng tư duy") | Làm được đến bậc nào: nhận biết, bài mẫu, bài biến đổi, chuyển giao hoặc giải thích | Làm đúng bài mẫu a = 1 nhưng sai khi a ≠ 1 | Khi nào tăng độ phức tạp, khi nào đi tiếp |
| 3. Mức hỗ trợ cần (thay "Khả năng tự học") | Cần bao nhiêu hỗ trợ ở từng nút; và độ tự tin có khớp kết quả không | Tự giải được bài mẫu, cần gợi ý ở bước tính biệt thức; tự tin cao nhưng sai | Mức hướng dẫn, khi nào giảm dần, có cần câu kiểm tra không |
| 4. Hiệu quả của từng phương pháp (thay "Phản ứng khi học") | Phương pháp nào có tác dụng với người này ở chủ đề này, kèm độ chắc | Với "công thức nghiệm": ví dụ giải sẵn có tiến bộ, giải thích lý thuyết thì không | Giữ hay đổi phương pháp |
| 5. Mục tiêu và bối cảnh | Học để làm gì, có bao nhiêu thời gian, trải nghiệm trước đây | Ôn thi vào lớp 10 trong 3 tuần | Phạm vi và nhịp kế hoạch |

## 2. Thang trạng thái của một nút

| Trạng thái | Tiêu chí đề xuất |
|---|---|
| Chưa biết | Chọn "I don't know", hoặc sai ở mức thấp nhất của nút mà không theo mẫu lỗi nhất quán |
| Một phần | Đúng ít nhất một dạng nhưng sai dạng khác cùng nút (ví dụ đúng bài mẫu, sai bài biến đổi) |
| Chắc | Đúng ít nhất hai câu độc lập, khác dạng, không cần gợi ý |
| Ngộ nhận | Chọn cùng một kiểu lỗi ở ít nhất hai câu khác nhau |

Vì sao cần hai câu độc lập cho "chắc": một câu trắc nghiệm 4 lựa chọn có thể đoán đúng 25%. Hai câu độc lập đoán đúng cả hai còn khoảng 1/16, tức 6%. Đây là con số lý thuyết khi đoán ngẫu nhiên hoàn toàn, thực tế người học thường loại được đáp án vô lý nên xác suất đoán cao hơn.

## 3. "Lỗ hổng" thật ra gồm ba loại, cách xử lý khác nhau

| Loại | Ví dụ | Dấu hiệu | Cách xử lý |
|---|---|---|---|
| Thiếu kiến thức | Chưa biết cách chuyển vế | "I don't know", sai không theo mẫu | Dạy từ đầu |
| Ngộ nhận (biết sai) | Tin chuyển vế thì không đổi dấu | Cùng một lỗi lặp lại ở nhiều câu, thường tự tin cao | Phá niềm tin cũ trước khi dạy cái mới |
| Bất cẩn (biết nhưng lỡ tay) | Nhầm dấu khi tính vội | Sai một lần, các câu cùng nút đều đúng | Không giảng lại, mời tự soát, cho câu tương đương |

Ví dụ "nhầm dấu" có thể thuộc cả ba loại. Muốn phân biệt phải nhìn kiểu lỗi lặp lại hay không.

## 4. Đặt câu hỏi như thế nào để nhận diện trình độ và đặc điểm người học

**Nguyên tắc: dò thích nghi.** Skill teach đã làm ở pha Probe: bắt đầu ở mức giữa, đúng thì tăng độ khó mạnh, sai thì thu hẹp. Với mỗi nhánh kiến thức cần có cả "sàn" (đúng ở mức này) lẫn "trần" (sai ở mức này), vì đúng hết nghĩa là câu hỏi quá dễ. Người đã vững thì bỏ qua nhóm câu dễ, người yếu thì không bị đẩy vào câu quá khó.

### Quy trình

| Bước | Việc | Công cụ |
|---|---|---|
| A | Hỏi nhanh: lớp, môn, bộ SGK, hôm nay học gì (cần biết trước để chọn câu dò) | ask_user_question |
| B | Dò kiến thức thích nghi bằng **mục tiêu 8 câu chẩn đoán** | quiz (gắn `phase: probe`) |
| C | 2 đến 3 câu cảm nhận và bối cảnh, có thể bỏ qua | ask_user_question |
| D | Lập hồ sơ theo nút | Mô hình tóm tắt |
| E | Chọn giả thuyết phương pháp theo từng nút | Quy tắc trong skill |

**Quy tắc số lượng:** mặc định phải hoàn thành **8 câu Probe** trước khi chuyển sang Plan. Không được tự kết thúc ở 1–3 câu chỉ vì đã thấy một vài câu đúng/sai. Mỗi câu phải được gắn `phase: probe`, `node`, `itemId` và `itemType` để extension đếm và lưu.

**Phân bổ 8 câu mặc định:**
- 2 câu kiến thức nền / nhận biết (ít nhất 2 nút nếu chủ đề có nhiều nhánh).
- 2 câu hiểu khái niệm / chọn lý do.
- 2 câu vận dụng mức thấp / biến đổi đơn giản hoặc tìm lỗi trong lời giải ngắn.
- 2 câu chuyển giao / câu cặp / suy luận ở mức tiền đề; chưa phải bài tổng hợp của mục tiêu.

**Quy tắc tiên quyết — bắt buộc:** Trước khi viết quiz, hãy tự lập chuỗi kiến thức cần có để giải được dạng bài đích. Bắt đầu từ kiến thức nền dễ nhất rồi mới tăng dần. Không dùng chính bài toán đích làm câu đầu vào, vì người học có thể chưa biết cả cách tiếp cận lẫn công thức cần dùng. Câu đầu tiên phải kiểm tra một mảnh kiến thức nhỏ mà người học có thể biết độc lập với dạng bài tổng hợp.

**Ví dụ: Vật lý 9 — chuyển động, tính quãng đường/vận tốc/thời gian; hai xe gặp nhau hoặc đuổi kịp.** Không hỏi ngay “hai xe cách nhau 120 km, chạy 30 và 50 km/h, bao lâu gặp nhau?”. Trước tiên phân rã các nút kiến thức và chẩn đoán theo thứ tự thích hợp:

| Thứ tự | Nút kiến thức tiên quyết | Ví dụ dạng câu hỏi đầu vào (không phải bài tổng hợp) |
|---|---|---|
| 1 | Ý nghĩa đại lượng | Đại lượng nào cho biết vật đi được bao xa? Đại lượng nào cho biết nhanh/chậm? |
| 2 | Đơn vị | Đơn vị thường dùng của vận tốc là gì? km/h có nghĩa là gì? |
| 3 | Quan hệ quãng đường – vận tốc – thời gian | Với vận tốc không đổi, quãng đường tăng thế nào khi thời gian tăng gấp đôi? |
| 4 | Biến đổi công thức | Từ công thức vận tốc bằng quãng đường chia thời gian, suy ra công thức tính thời gian như thế nào? |
| 5 | Đổi đơn vị | 30 phút bằng bao nhiêu giờ? Khi nào cần đổi phút sang giờ? |
| 6 | Chuyển động của một vật | Một vật đi đều 20 km/h trong 2 giờ thì chọn phép tính nào để tìm quãng đường? |
| 7 | Vị trí và chiều chuyển động | Nếu chọn chiều từ A đến B là chiều dương, vật đi từ B về A có dấu vận tốc thế nào? |
| 8 | Khoảng cách/vận tốc tương đối ở mức khái niệm | Hai vật đi ngược chiều thì khoảng cách giữa chúng thay đổi theo tổng hay hiệu tốc độ? Cùng chiều đuổi nhau thì khoảng cách phụ thuộc vào hiệu nào? |

Bảng trên là khung gợi ý, không phải đề cố định: điều chỉnh theo chương trình và câu trả lời trước đó. Nếu người học chưa nắm công thức ở câu 4, các câu sau phải hạ mức và làm rõ nền tảng thay vì tiếp tục hỏi vận tốc tương đối. Chỉ sau Probe mới đưa bài toán hai xe gặp nhau/đuổi kịp để luyện vận dụng tổng hợp.

Đây là phân bổ khởi đầu, được điều chỉnh theo chủ đề nhưng vẫn giữ tổng 8 câu. Mỗi câu chỉ đo một nút kiến thức. Dùng ít nhất 4 cấu trúc câu khác nhau khi nội dung cho phép: trắc nghiệm chẩn đoán, chọn lý do, tìm lỗi, câu cặp, chuyển giao. Với câu trả lời mở ngắn hoặc tự khai hành vi gần đây, dùng `ask_user_question`; sau đó chỉ ghi nhận bằng chứng liên quan bằng `learner_context`, không tự coi tự khai là bằng chứng đã nắm kiến thức.

**Chỉ được dừng sớm trong 2 trường hợp:** (1) người học yêu cầu dừng hoặc bỏ qua; (2) người học chọn "I don't know" hai câu liên tiếp. Ở trường hợp thứ hai, xem các nút chưa hỏi là CHƯA DÒ và bắt đầu dạy từ nền tảng, không suy diễn rằng người học đã biết. Nếu dừng sớm, ghi rõ `probeQuestions` đã hoàn thành và phần nào chưa được kiểm tra. Đạt 8 câu không có nghĩa tự động chuyển sang dạy: vẫn phải xác định sàn/trần cho các nhánh liên quan.

### Bốn loại câu chẩn đoán

- Loại 1: kiến thức nền
- Loại 2: hiểu khái niệm
- Loại 3: vận dụng
- Loại 4: tự suy luận, chuyển giao

### Trường hồ sơ, loại câu hỏi đo, quan sát được gì

| Trường hồ sơ | Loại câu hỏi đo | Quan sát được gì |
|---|---|---|
| Trạng thái từng nút | Trắc nghiệm có đáp án nhiễu chẩn đoán, và câu cặp | Chọn đáp án nào, có lặp lại không |
| Ngộ nhận | Đáp án nhiễu gắn nhãn, câu tìm lỗi trong lời giải | Cùng một nhãn lỗi xuất hiện ở nhiều câu |
| Mức vận dụng | Thang bậc: nhận biết, bài mẫu, bài biến đổi, chuyển giao | Bậc cao nhất làm đúng |
| Mức hỗ trợ cần | Gợi ý theo bậc, rồi câu tương đương | Cần gợi ý bậc mấy mới làm đúng |
| Độ tự tin so với kết quả | Hỏi mức chắc chắn sau mỗi câu then chốt | Độ lệch giữa tin và đúng |
| Mục tiêu, bối cảnh | Câu hỏi mở ngắn | Trả lời trực tiếp |

## 5. Tám nguyên tắc viết câu chẩn đoán

| # | Nguyên tắc | Vì sao | Ví dụ không tốt, rồi tốt |
|---|---|---|---|
| 1 | Mỗi câu đo một thứ. Một câu hỏi chỉ nên kiểm tra một kiến thức hoặc kỹ năng cụ thể. | Câu đo hai thứ thì sai không biết do đâu | "Một xe đi 60 km/h trong 2,5 giờ rồi giải phương trình..." (lẫn đọc hiểu, tính toán, đại số). Tốt: tách riêng, mỗi câu một nút |
| 2 | Những đáp án sai không được tạo ngẫu nhiên. Chúng phải đại diện cho những lỗi mà học sinh thực sự có thể mắc phải. | Chọn sai đáp án nào cho biết sai ở đâu. Cách này giống các bộ kiểm tra khái niệm (concept inventory) | Nhiễu "x = 100" vô nghĩa. Tốt: "x = 7" ứng với quên đổi dấu khi chuyển vế |
| 3 | Mỗi đáp án nhiễu gắn đúng một nhãn ngộ nhận | Không có nhãn thì không rút được kết luận | Bảng nhãn đi kèm câu hỏi (xem skill learning-evidence) |
| 4 | Đáp án nhiễu phải sai rõ ràng. Không được tạo câu hỏi có hai đáp án đều có thể được xem là đúng. | Nhiễu "cũng có lý" làm người học đúng bị coi là sai | Tránh câu mà hai đáp án đều chấp nhận được |
| 5 | Đáp án giống nhau về hình thức. Không để đáp án đúng nổi bật hơn các đáp án sai, khiến học sinh đoán được mà không cần hiểu bài. | Đáp án đúng nổi bật (dài hơn, kèm lý do) thì đoán được mà không cần biết | Đáp án đúng kèm "vì Δ > 0" còn nhiễu thì trần. Tốt: tất cả là phát biểu trần, độ dài tương đương |
| 6 | Có câu cặp: mẫu và biến đổi. Hỏi hai câu có cùng kiến thức nhưng thay đổi dữ kiện để kiểm tra học sinh có thực sự hiểu hay chỉ nhớ cách làm của một ví dụ. | Phân biệt ngộ nhận (lỗi lặp), bất cẩn (lỗi một lần), chưa chuyển giao | Cặp x² − 5x + 6 = 0 (a = 1) và 2x² − 4x − 6 = 0 (a ≠ 1) |
| 7 | Tránh cản trở không liên quan. Nếu muốn kiểm tra kiến thức đại số thì đừng để học sinh phải xử lý thêm những yếu tố không cần thiết. | Số xấu, câu chữ rối làm người học sai vì lý do khác | Dùng số đẹp và ngôn ngữ đơn giản khi chưa cần thử độ chịu đựng |
| 8 | Nói rõ mục đích trước khi hỏi | Người học lo bị chấm điểm thì đoán bừa thay vì chọn "I don't know" thật | "Mấy câu này để mình biết nên bắt đầu từ đâu, không tính điểm. Chưa biết thì cứ chọn 'I don't know' nhé." |

## 6. Sáu loại câu và khi nào dùng

| Loại | Dùng để | Chấm bằng | Ghi chú |
|---|---|---|---|
| 1. Trắc nghiệm có nhiễu chẩn đoán | Trạng thái nút, ngộ nhận | quiz (code chấm) | Loại chủ lực |
| 2. Chọn lý do | Hiểu bản chất, không chỉ ra đáp án | quiz | Thay cho tự luận: mỗi lý do sai ứng với một hiểu lầm |
| 3. Tìm lỗi trong lời giải mẫu | Ngộ nhận, khả năng tự soát | quiz | |
| 4. Câu cặp | Phân biệt ngộ nhận, bất cẩn, chuyển giao | quiz | Cùng nút, khác bề mặt |
| 5. Tự luận ngắn | Giải thích, cách giải khác | Mô hình chấm theo thang | Ít dùng, độ tin cậy thấp hơn |
| 6. Tự khai | Bối cảnh, độ tự tin | Không chấm | Trọng số thấp |

### Câu tự khai: hỏi hành vi, không hỏi tính cách

| Không tốt | Tốt hơn | Vì sao |
|---|---|---|
| "Bạn là người học bằng hình ảnh hay nghe?" | "Lần gần nhất bị kẹt một bài, bạn làm gì đầu tiên?" (xem ví dụ, hỏi người khác, thử lại, bỏ qua) | Hành vi cụ thể gần đây đáng tin hơn nhãn tự gán |
| "Bạn thấy mình học Toán thế nào?" | "Phần nào trong mấy câu vừa rồi làm bạn lấn cấn nhất?" | Chỉ thẳng vào ngộ nhận cần phá |
| "Bạn thích học thế nào?" | "Gặp dạng mới bạn thích xem ví dụ trước hay tự thử?" | Chỉ làm giả thuyết khởi đầu |

## 7. Checklist chất lượng trước khi đưa một câu chẩn đoán vào ngân hàng câu hỏi

| Hỏi | Đạt khi |
|---|---|
| Câu này đo nút nào? (Câu hỏi đang kiểm tra chính xác kiến thức nào?) | Đúng một nút |
| Đáp án đúng là duy nhất và đúng kiến thức? (Có đúng chuyên môn không, có đúng một đáp án không?) | Đối chiếu SGK hoặc giáo viên |
| Mỗi nhiễu ứng với hiểu lầm nào? (Mỗi đáp án sai có đại diện cho một lỗi cụ thể không?) | Mỗi nhiễu có nhãn và là lỗi có thật |
| Có đáp án nào cũng đúng được không? (Có trường hợp nào khiến hai đáp án đều hợp lý không?) | Không |
| Đọc lướt có đoán được đáp án không? (Học sinh có thể đoán đúng mà không cần hiểu bài không?) | Không |
| Có cản trở không liên quan? (Có yếu tố nào khiến học sinh sai dù thực sự hiểu kiến thức cần kiểm tra không?) | Không |
| Có câu cặp hoặc câu tương đương cho nút này chưa? (Có câu khác kiểm tra cùng kiến thức để xác minh kết quả không?) | Có |

## 8. Suy ra trạng thái nút

| Quan sát | Kết luận |
|---|---|
| Đúng ở cả loại khái niệm và loại vận dụng, rất chắc | Chắc |
| Đúng câu mẫu, sai câu biến đổi | Một phần: biết thao tác, chưa vận dụng |
| Cùng một nhãn lỗi ở hai câu khác nhau | Ngộ nhận, ghi tên ngộ nhận |
| Một nhãn lỗi duy nhất, các câu cùng nút còn lại đúng | Nghi bất cẩn, kiểm chứng bằng câu tương đương |
| "I don't know" | Chưa biết (không phải sai) |
| Sai nhưng rất chắc | Nghi ngộ nhận hơn thiếu kiến thức |
| Đúng nhưng đoán | Chưa chắc, thêm câu độc lập |

Độ chắc của ước lượng phụ thuộc số câu độc lập. Một câu bốn lựa chọn đoán đúng 25% nếu đoán ngẫu nhiên hoàn toàn. Hai câu độc lập cùng đúng khi đoán còn khoảng 6% (thực tế cao hơn vì người học loại được đáp án vô lý). Vì vậy "chắc" cần từ hai câu độc lập trở lên, ngưỡng này là đề xuất của nhóm.

### Hồ sơ ban đầu (ví dụ minh họa)

| Nút | Trạng thái | Độ chắc | Ngộ nhận | Mức vận dụng | Hỗ trợ cần |
|---|---|---|---|---|---|
| Chuyển vế, bậc nhất | Chắc | Cao | Không | Biến đổi | Không |
| Nhận diện dạng, hệ số | Chắc | Vừa | Không | Mẫu | Không |
| Điều kiện a ≠ 0 | Một phần | Thấp | Quên a ≠ 0 | Nhận biết | Gợi ý |
| Biệt thức, công thức nghiệm | Ngộ nhận | Vừa | Nhầm dấu của −b (cả hai câu) | Mẫu đúng, biến đổi sai | Ví dụ đối chiếu |
| Số nghiệm theo Δ | Một phần | Thấp | "Bậc hai luôn có hai nghiệm" | Nhận biết | Giải thích có động cơ |

Mục tiêu và bối cảnh: ôn thi trong 3 tuần, 45 phút mỗi buổi. Tự khai: "hơi lấn cấn ở dấu".

## 9. Giả thuyết phương pháp, theo từng nút

| Trạng thái nút | Phương pháp khởi đầu | Hỗ trợ |
|---|---|---|
| Chưa biết | Giải thích ngắn có động cơ, ví dụ giải sẵn, rồi bài điền chỗ trống | Cao |
| Ngộ nhận | Ví dụ đối chiếu: lời giải đúng cạnh lời giải mang ngộ nhận, mời chỉ ra khác biệt | Vừa |
| Một phần (mẫu đúng, biến đổi sai) | Bài chuyển giao có hướng dẫn | Vừa, giảm dần |
| Chắc | Bài tự làm, giải thích bằng lời mình, cách giải khác | Thấp |
| Nghi bất cẩn | Không giảng lại, mời tự soát, cho câu tương đương | Không |

Hướng chung (người mới học tốt với ví dụ giải sẵn, người có nền thì giảm dần hỗ trợ) dựa trên lý thuyết tải nhận thức (hiệu ứng đảo ngược theo mức chuyên môn của Kalyuga), nhớ từ kiến thức chung, chưa tra lại. Đây là giả thuyết cần thử, kiểm chứng sau 2 đến 3 lượt bằng kết quả không có hỗ trợ.

## 10. Kiểm chứng

Chừa 3 đến 4 câu ngoài các câu dò, dùng hồ sơ dự đoán đúng hay sai, rồi tính tỷ lệ dự đoán đúng so với mốc "luôn đoán đúng". Cỡ mẫu nhỏ nên chỉ là bước đầu.
