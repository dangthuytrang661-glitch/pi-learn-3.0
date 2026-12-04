# PI Learn 3.0 — Không Gian Học Tập Thông Minh cùng Gia Sư AI Pipi

> **Live Demo:** https://pilearn.me  
> **Forgetting Radar Dashboard:** https://pilearn.me/dashboard  
> *(Bấm **"Dùng thử ngay (Tài khoản Demo)"** trên trang đăng nhập để trải nghiệm đầy đủ mà không cần đăng ký, hoặc đăng nhập nhanh bằng Google.)*

## Giới thiệu
**PI Learn 3.0** là nền tảng học tập cá nhân hóa ứng dụng AI Tutor (**Pipi**) kết hợp khoa học ghi nhớ (**FSRS Spaced Repetition**), mô hình chẩn đoán năng lực người học (**Learner Model + Confidence Calibration**) và thư viện tài liệu tích hợp.

## Các tính năng chính
- **Chẩn đoán đầu vào (8-Question Probe) & Lộ trình cá nhân hóa:** Dò lỗ hổng kiến thức kèm **Thang độ tự tin** (*Đoán / Hơi nhớ / Chắc chắn*) để phân biệt hiểu thật, đoán may (*Lucky Guess*) và ngộ nhận (*Overconfident Error*).
- **Khảo sát Hồ sơ người học (11 câu) & 6 Tính cách Gia sư Pipi:** Tùy biến 6 Preset + 5 thanh trượt hành vi + quy tắc riêng, áp dụng ngay ở câu trả lời tiếp theo.
- **Hồ sơ năng lực trực quan (Learner Model UI):** Theo dõi mức độ làm chủ từng nút kiến thức, cờ cảnh báo ngộ nhận và hiệu quả phương pháp giảng dạy.
- **Thư viện tài liệu & Đọc cuộn liên tục:** Tải lên `.pdf`, `.docx`, `.pptx`, `.txt`, `.md`, tìm kiếm toàn văn và gọi Pipi giảng bài / tạo đề / sinh nháp Flashcard trực tiếp từ tài liệu.
- **Flashcards 3D & Forgetting Radar (FSRS):** Duyệt nháp Flashcard do AI đề xuất, ôn lật thẻ 3D theo thuật toán FSRS, biểu đồ hoạt động 14 ngày & dự báo lịch ôn 7 ngày tới.
- **AI Tools Center:** 15 công cụ học tập, luyện thi, nghiên cứu và trực quan hóa bằng sơ đồ Mermaid / công thức KaTeX.
- **Song ngữ Việt – Anh (`VI | EN`):** Chuyển đổi tức thì toàn bộ giao diện lẫn ngôn ngữ giao tiếp của gia sư AI Pipi.
- **Hỗ trợ Đa thiết bị (Desktop & Mobile Drawer), Hỗ trợ & Đánh giá, và Email nhắc học hằng ngày (Resend).**

## Kiến trúc hệ thống
- **Backend & Web App:** Node.js 22 (zero external npm dependencies, `web/server.js`, `web/mailer.js`), cô lập dữ liệu từng người dùng (`/data`), xác thực Session HMAC-SHA256 + Google OAuth 2.0.
- **AI Extensions:** TypeScript extensions (`.pi/extensions/learner-log.ts`, `persona-profile.ts`, `forgetting-radar.ts`, `cloud-guard.ts`).
- **Forgetting Radar Engine:** Python 3 + SQLite + FSRS (`.pi/extensions/forgetting-radar-backend/forgetting_radar.py`).
- **Triển khai Production:** Docker Compose + Caddy HTTPS tự động trên Azure VM (Ubuntu 24.04).

## Chạy nhanh bằng Docker
```bash
cp .env.example .env
# Điền GEMINI_API_KEY (và GOOGLE_CLIENT_ID / RESEND_API_KEY nếu cần) vào .env
docker compose up -d --build
```
Truy cập `http://localhost:3210` (hoặc tên miền đã cấu hình qua `APP_DOMAIN`).
