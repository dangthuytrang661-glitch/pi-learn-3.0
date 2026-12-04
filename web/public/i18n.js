/* PI Learn 3.0 — Bilingual UI + Pipi AI Language Switcher (VI / EN) */
(function(){
'use strict';

const KEY = 'pil.lang';
let curLang = 'vi';
try {
  const saved = localStorage.getItem(KEY);
  if (saved === 'en' || saved === 'vi') curLang = saved;
} catch (_) {}

// Exact Vietnamese -> English dictionary (normalized trimmed whitespace)
const DICT = {
  // Brand & Auth
  'Không gian học tập cùng gia sư AI Pipi': 'Smart learning space with AI tutor Pipi',
  'Không gian học tập thông minh cùng gia sư AI Pipi': 'Smart learning space with AI tutor Pipi',
  'Không gian học tập thông minh': 'Smart Learning Space',
  'Đăng nhập': 'Sign In',
  'Đăng ký tài khoản': 'Sign Up',
  'Đăng ký': 'Sign Up',
  'Tên hiển thị': 'Display name',
  'vd: Nguyễn Văn A': 'e.g., Alex Nguyen',
  'Tên đăng nhập': 'Username',
  'vd: sinhvien01': 'e.g., student01',
  'Mật khẩu': 'Password',
  'Ít nhất 6 ký tự': 'At least 6 characters',
  'Tiếp tục với Google': 'Continue with Google',
  'hoặc trải nghiệm ngay': 'or try it right away',
  'Dùng thử ngay (Tài khoản Demo)': 'Try Now (Demo Account)',
  'Vào ngay không cần đăng ký — có sẵn hồ sơ học, flashcard & Forgetting Radar mẫu.': 'Jump right in with no sign-up — includes sample profile, flashcards & Forgetting Radar.',
  'Đang xử lý…': 'Processing…',
  'Tài khoản Demo · Dữ liệu mẫu': 'Demo Account · Sample Data',
  'Tài khoản Demo': 'Demo Account',
  'Không gian của bạn': 'Your Space',
  'Học cá nhân': 'Personal Study',
  'Đã đăng xuất.': 'Signed out.',
  'Vui lòng đăng nhập để tiếp tục.': 'Please sign in to continue.',

  // Sidebar
  'KHÔNG GIAN HỌC TẬP': 'LEARNING SPACE',
  'Không gian học tập': 'Learning Space',
  'Trang chủ': 'Home',
  'Trò chuyện với Pipi': 'Chat with Pipi',
  'Trò chuyện': 'Chat',
  'Chủ đề học': 'Study Topics',
  'Chủ đề': 'Topics',
  'CÔNG CỤ HỌC TẬP': 'LEARNING TOOLS',
  'Công cụ học tập': 'Learning Tools',
  'Ôn thẻ': 'Review Cards',
  'Thư viện tài liệu': 'Document Library',
  'Thư viện': 'Library',
  'Hồ sơ năng lực': 'Learner Model',
  'Năng lực': 'Skills',
  'MỚI': 'NEW',
  'CÁ NHÂN': 'PERSONAL',
  'Cá nhân': 'Personal',
  'Khảo sát hồ sơ': 'Learning Survey',
  'Hồ sơ': 'Profile',
  'Tính cách Gia sư': 'Tutor Persona',
  'Tính cách': 'Persona',
  'Lịch sử trò chuyện': 'Chat History',
  'Lịch sử': 'History',
  'Cài đặt': 'Settings',
  'Đăng xuất': 'Sign Out',
  'Thu gọn thanh bên': 'Collapse sidebar',
  'Mở rộng thanh bên': 'Expand sidebar',
  'Hướng dẫn dùng Pipi': 'Pipi Quick Guide',
  'Xem thứ tự học chuẩn 4 bước': 'See the 4-step learning flow',
  'Mở cẩm nang nhanh →': 'Open quick guide →',

  // Header & Status
  'Đang kết nối…': 'Connecting…',
  'Đang khởi động…': 'Starting…',
  'Đang dừng…': 'Stopping…',
  'Đã dừng': 'Stopped',
  'Sẵn sàng': 'Ready',
  'Đang trả lời…': 'Responding…',
  'Đang suy nghĩ…': 'Thinking…',
  'Chưa cấu hình': 'Not configured',
  'Mất kết nối': 'Disconnected',
  'Ngữ cảnh —': 'Context —',
  '+ Phiên mới': '+ New Session',
  'Hướng dẫn': 'Guide',
  'Lệnh ▾': 'Commands ▾',
  'Gửi': 'Send',
  'Dừng': 'Stop',
  'Đóng': 'Close',
  '✕ Đóng': '✕ Close',
  'Hủy': 'Cancel',
  'Bắt đầu': 'Start',
  'Thử lại': 'Retry',
  'Lưu': 'Save',
  'Xóa': 'Delete',
  'Làm mới': 'Refresh',
  '↻ Làm mới': '↻ Refresh',
  'Đồng ý': 'Confirm',
  'Không': 'No',
  'Bỏ qua': 'Skip',
  'Tải tài liệu': 'Upload document',
  'Bạn muốn học gì? Gõ / để chạy lệnh.': 'What would you like to learn? Type / for commands.',
  'Enter để gửi · Shift+Enter xuống dòng': 'Enter to send · Shift+Enter for new line',
  'Bấm để xem chi tiết token': 'Click to view token details',
  'Bắt đầu phiên mới': 'Start a new session',
  'Cẩm nang hướng dẫn sử dụng nhanh (1 phút)': 'Quick 1-minute user guide',
  'Lệnh nâng cao và skills': 'Advanced commands & skills',
  'Tính cách Gia sư hiện hành — bấm để đổi ngay ở câu tiếp theo': 'Active Tutor Persona — click to switch immediately on the next reply',
  'Mở Cẩm nang hướng dẫn sử dụng nhanh': 'Open Quick Guide',

  // Home View
  'Chào mừng trở lại.': 'Welcome back.',
  'Hôm nay hãy bước một bước thật ý nghĩa trong hành trình học của bạn. Gõ chủ đề, Pipi sẽ dò chỗ hổng trước rồi mới dạy.': 'Take a meaningful step in your learning journey today. Enter a topic and Pipi will diagnose gaps before teaching.',
  'Hỏi Pipi': 'Ask Pipi',
  'Hồ sơ năng lực →': 'Learner Model →',
  'Chọn chủ đề học': 'Choose Study Topic',
  'Học từ gốc với 8 câu dò nền (Probe) → lộ trình → bài giảng.': 'Learn from first principles: 8-question Probe → roadmap → lesson.',
  'Chọn chủ đề →': 'Choose topic →',
  'Ôn tập': 'Review',
  'Quản lý thẻ nhớ và duyệt nháp do AI tạo.': 'Manage flashcards and review AI-generated drafts.',
  'Mở Flashcards →': 'Open Flashcards →',
  'Tài liệu': 'Documents',
  'Tải lên, đọc cuộn liên tục và tìm kiếm toàn văn.': 'Upload, read continuously, and full-text search your materials.',
  'Mở thư viện →': 'Open Library →',
  '15 công cụ học tập, kiểm tra và sáng tạo — bấm là dùng, không cần gõ lệnh.': '15 learning, testing & creative AI tools — click and go, no commands needed.',
  'Khám phá công cụ →': 'Explore tools →',
  'Dùng gần đây': 'Recently Used',

  // 4-Step Start Guide
  'Lộ trình bắt đầu cùng PI Learn (4 bước)': 'Getting Started with PI Learn (4 Steps)',
  'Làm theo thứ tự dưới đây nếu bạn mới dùng lần đầu — hệ thống tự đánh dấu khi bạn hoàn thành.': 'Follow these steps if you are new — progress is tracked automatically.',
  'Cẩm nang nhanh': 'Quick Guide',
  'Ẩn': 'Hide',
  'Thu gọn lộ trình này': 'Collapse this checklist',
  'Hiện lại lộ trình': 'Show checklist',
  'Mở Cẩm nang nhanh': 'Open Quick Guide',
  '✓ Tuyệt vời!': '✓ Awesome!',
  'Bạn đã làm quen xong cả 4 bước sử dụng PI Learn 3.0.': 'You have completed all 4 getting-started steps of PI Learn 3.0.',
  'Bước 1: Cho Pipi biết gu học của bạn': 'Step 1: Tell Pipi your learning style',
  'Trả lời 11 câu nhanh (1 phút) và chọn tính cách Gia sư để Pipi giảng đúng tốc độ & phong cách bạn thích.': 'Answer 11 quick questions (1 min) and pick a Tutor Persona so Pipi matches your pace & style.',
  'Làm khảo sát (1 phút)': 'Take Survey (1 min)',
  'Xem lại khảo sát': 'Review Survey',
  'Đổi tính cách Pipi': 'Change Pipi Persona',
  'Bước 2: Chọn chủ đề hoặc tải tài liệu của bạn': 'Step 2: Pick a topic or upload materials',
  'Nhập môn & chủ đề muốn học, hoặc tải file PDF/Word/Slide vào Thư viện để Pipi đọc và dạy theo đúng giáo trình.': 'Enter a subject & topic, or upload PDF/Word/Slides so Pipi teaches directly from your syllabus.',
  'Mở Thư viện tài liệu': 'Open Document Library',
  'Bước 3: Học buổi đầu (Dò nền → Lộ trình → Giảng bài)': 'Step 3: First lesson (Probe → Plan → Teach)',
  'Pipi hỏi 8 câu dò kiến thức nền kèm Thang độ tự tin (Đoán / Hơi nhớ / Chắc chắn) rồi mới giảng đúng chỗ hổng.': 'Pipi asks 8 diagnostic questions with a Confidence Meter (Guess / Somewhat / Certain) to target exact gaps.',
  'Vào trò chuyện học ngay': 'Start Learning in Chat',
  'Bước 4: Khóa trí nhớ & theo dõi điểm yếu': 'Step 4: Lock in memory & track weak spots',
  'Duyệt nháp Flashcard AI, ôn lật thẻ 3D chống quên (FSRS) và kiểm tra điểm mạnh/ngộ nhận trong Hồ sơ năng lực.': 'Approve AI flashcard drafts, review 3D FSRS cards, and inspect strengths & misconceptions in Learner Model.',
  'Ôn thẻ / Flashcards': 'Review / Flashcards',
  'Đã làm quen xong 4/4 bước': 'All 4/4 steps completed',

  // Empty Chat Starters
  'Bạn muốn hiểu điều gì hôm nay?': 'What do you want to understand today?',
  'Gõ thẳng câu hỏi bên dưới, hoặc chọn nhanh một lối bắt đầu gợi ý:': 'Type your question below, or pick a quick starter:',
  'Bước 1 · Học từ gốc': 'Step 1 · Learn from scratch',
  'Học một chủ đề mới': 'Learn a new topic',
  'Pipi dò 8 câu nền tảng kèm độ tự tin, lập lộ trình rồi giảng đúng chỗ hổng.': 'Pipi runs an 8-question diagnostic with confidence tracking, plans a roadmap, and teaches your gaps.',
  'Tài liệu của bạn': 'Your materials',
  'Học từ PDF, Word hoặc Slide': 'Study from PDF, Word, or Slides',
  'Tải file lên Thư viện để đọc cuộn liên tục, tìm kiếm hoặc tạo nháp Flashcard.': 'Upload files to the Library for continuous reading, search, or AI flashcard drafting.',
  'Chống quên FSRS': 'FSRS Spaced Repetition',
  'Ôn các thẻ sắp quên hôm nay': 'Review cards due today',
  'Lật thẻ 3D và tự chấm 4 mức để hệ thống tự tính lịch ôn tối ưu.': 'Flip 3D cards and rate recall on 4 levels for optimal spaced repetition.',
  'Người mới?': 'New here?',
  'Xem hướng dẫn nhanh (1 phút)': 'Quick 1-minute guide',
  'Xem thứ tự học chuẩn 4 bước và bản đồ “muốn làm gì thì bấm đâu”.': 'See the 4-step workflow and the quick feature map.',

  // Quiz & Confidence Meter
  'Câu hỏi': 'Question',
  'Chọn 1 đáp án': 'Single choice',
  'Chọn nhiều đáp án': 'Multiple choice',
  'Ghi chú (tùy chọn — nhập trước khi chọn đáp án)': 'Notes (optional — enter before selecting)',
  'Ghi nhanh suy luận hoặc chỗ bạn còn băn khoăn…': 'Jot down your reasoning or any doubts…',
  'Thang độ tự tin': 'Confidence Meter',
  'Chọn đáp án + độ tự tin để nộp ngay': 'Pick an answer + confidence to submit',
  'Chọn đáp án & độ tự tin rồi bấm Gửi': 'Pick answer(s) & confidence, then click Submit',
  'Mức độ tự tin của bạn': 'Your confidence level',
  'Đoán': 'Guess',
  'Chưa chắc, chọn thử': 'Unsure, taking a guess',
  'Hơi nhớ': 'Somewhat sure',
  'Mơ hồ / còn phân vân': 'Vague / still hesitant',
  'Chắc chắn': 'Certain',
  'Tự tin hiểu rõ': 'Confident I know this',
  'Đã chọn đáp án — bấm mức tự tin bên dưới để nộp ngay!': 'Answer selected — pick your confidence below to submit!',
  'Hãy chọn mức độ tự tin trước khi gửi đáp án!': 'Please select your confidence level before submitting!',
  'Gửi đáp án': 'Submit Answer',
  'Tôi không biết': "I don't know",
  'Đúng.': 'Correct.',
  'Chưa đúng.': 'Not quite.',
  'Không sao, đây là chỗ cần học.': "No worries — that's what we'll learn next.",
  'Đúng do đoán': 'Lucky Guess',
  'Sai nhưng rất tự tin': 'Overconfident Error',
  'Tự tin khớp kết quả': 'Well-Calibrated Confidence',
  '· Độ tự tin: Đoán — Kết quả đúng nhưng chưa tính là nắm chắc. Pipi sẽ củng cố lại để bạn thật sự hiểu bản chất.': '· Confidence: Guess — Right answer, but not counted as mastered yet. Pipi will reinforce the core concept.',
  '· Độ tự tin: Chắc chắn — Dấu hiệu ngộ nhận tiềm ẩn! Hãy đọc kỹ giải thích và kiểm tra lại chỗ dễ nhầm.': '· Confidence: Certain — Possible misconception! Read the explanation carefully and review the tricky point.',
  '· Độ tự tin: Chắc chắn — Bạn đang nắm tốt ý này.': '· Confidence: Certain — You have a solid grasp of this concept.',
  'Độ tự tin đã chọn:': 'Selected confidence:',
  'Hỏi bạn': 'Question for you',
  'Đã trả lời.': 'Answered.',
  'Chọn ít nhất một đáp án, hoặc bấm “Tôi không biết”.': 'Select at least one option, or click "I don\'t know".',
  'Chọn mức độ tự tin (Đoán / Hơi nhớ / Chắc chắn).': 'Select a confidence level (Guess / Somewhat sure / Certain).',
  'Chọn một đáp án hoặc gõ câu trả lời.': 'Select an option or type your answer.',
  'Hồ sơ người học sau Probe': 'Learner Profile after Probe',
  'Hồ sơ cuối buổi': 'End-of-Session Profile',
  'Probe chưa khởi động': 'Probe Not Started',
  'Hồ sơ người học': 'Learner Profile',
  'Thông báo': 'Notice',
  'Chi tiết lỗi': 'Error details',
  'Gửi lại tin nhắn trước': 'Resend previous message',
  'Hủy thử lại': 'Cancel retry',

  // AI Tools Center
  'Công cụ học tập AI': 'AI Learning Tools',
  'Chọn một công cụ, Pipi sẽ lo phần còn lại. Không cần nhớ lệnh.': 'Pick a tool and Pipi handles the rest. No commands to memorize.',
  'Tìm công cụ…': 'Search tools…',
  'Tìm công cụ': 'Search tools',
  'Tất cả': 'All',
  'Học tập': 'Learning',
  'Sáng tạo & Thiết kế': 'Create & Design',
  'Sáng tạo và Thiết kế': 'Create & Design',
  'Quiz & Kiểm tra': 'Quiz & Testing',
  'Dùng ngay →': 'Launch →',
  'Chưa sẵn sàng': 'Not ready',
  'Cần quyền nâng cao': 'Needs advanced tools',
  'Không tìm thấy công cụ phù hợp.': 'No matching tools found.',
  'Cách dùng': 'How to use',
  'Gợi ý:': 'Suggestion:',
  'Bạn muốn làm gì? (có thể để trống)': 'What would you like to do? (optional)',
  'Mở Cài đặt': 'Open Settings',
  'Tạo Flashcards': 'Generate Flashcards',
  'Biến bài học thành thẻ ghi nhớ để ôn theo lịch.': 'Turn lessons into scheduled spaced-repetition flashcards.',
  'Tạo đề kiểm tra': 'Test Generator',
  'Soạn đề trắc nghiệm theo chủ đề và độ khó.': 'Create multiple-choice tests by topic and difficulty.',
  'Kiểm tra kiến thức': 'Knowledge Check',
  'Hỏi nhanh để biết bạn đã hiểu đến đâu.': 'Quick check to measure your current understanding.',
  'Theo dõi trí nhớ': 'Memory Tracker',
  'Xem chủ đề nào sắp quên và nên ôn gì trước.': 'See what is fading and what to review first.',
  'Quiz thử thách': 'Surprise Quiz',
  'Câu hỏi đột xuất để luyện nhớ lại.': 'Pop quiz to strengthen active recall.',
  'Học cùng Pipi': 'Learn with Pipi',
  'Dò chỗ hổng, lập lộ trình rồi dạy từng bước.': 'Diagnose gaps, build a roadmap, and teach step-by-step.',
  'Nghiên cứu chuyên sâu': 'Deep Research',
  'Tìm hiểu một chủ đề kỹ và tóm tắt có hệ thống.': 'Investigate a topic thoroughly with structured summaries.',
  'Trực quan hóa kiến thức': 'Visualize Concepts',
  'Vẽ sơ đồ hoặc hình minh họa cho khái niệm.': 'Draw Mermaid diagrams and visual models of concepts.',
  'Thiết kế Banner': 'Banner Design',
  'Banner cho mạng xã hội, web và quảng cáo.': 'Banners for social media, web, and campaigns.',
  'Xây dựng thương hiệu': 'Brand Builder',
  'Giọng điệu, màu sắc và bộ nhận diện thương hiệu.': 'Voice, palette, and brand identity guidelines.',
  'Thiết kế sáng tạo': 'Creative Design',
  'Logo, icon và ý tưởng hình ảnh.': 'Logos, icons, and visual concepts.',
  'Thiết kế hệ thống': 'Design System',
  'Token, thành phần và quy tắc thiết kế nhất quán.': 'Tokens, components, and consistent design rules.',
  'Tạo bài thuyết trình': 'Slide Deck Creator',
  'Dựng cấu trúc và nội dung slide.': 'Build presentation structure and slide content.',
  'Thiết kế giao diện': 'UI Styling',
  'Tailwind và shadcn/ui cho giao diện web.': 'Tailwind and shadcn/ui for modern web interfaces.',
  'Thiết kế UI/UX chuyên sâu': 'UI/UX Pro Max',
  'Gợi ý phong cách, bố cục, màu sắc và font.': 'Style, layout, color, and typography recommendations.',
  'Trên bản web trực tuyến, Pipi sẽ trả kết quả trực tiếp bằng Markdown, bảng, sơ đồ Mermaid hoặc mã HTML ngay trong khung trò chuyện để bạn sao chép sử dụng (không ghi trực tiếp vào máy chủ).': 'On the web version, Pipi outputs Markdown, tables, Mermaid diagrams, or HTML directly in chat for easy copying (no server file writes).',

  // Tutor Persona Modal
  'Tính cách Gia sư Pipi': 'Pipi Tutor Persona',
  'Chọn 1 trong 6 Preset hoặc kéo thanh trượt tùy chỉnh + đặt quy tắc riêng.': 'Pick 1 of 6 presets or fine-tune sliders + add custom rules.',
  '⚡ Thay đổi được áp dụng NGAY ở câu trả lời tiếp theo — không cần khởi động lại phiên học.': '⚡ Changes take effect IMMEDIATELY on the next reply — no session restart needed.',
  '6 Preset nhanh': '6 Quick Presets',
  'Thanh trượt tùy chỉnh (1–5)': 'Custom Sliders (1–5)',
  'Xưng hô & Quy tắc riêng': 'Addressing & Custom Rules',
  'Xưng hô mong muốn': 'Preferred addressing',
  'vd: Pipi – bạn, Thầy – em, Mentor – mình…': 'e.g., Pipi – you, Coach – learner, Mentor – me…',
  'Quy tắc riêng cho Gia sư (tối đa 1.000 ký tự)': 'Custom Tutor Rules (max 1,000 chars)',
  'vd: Luôn cho 1 ví dụ đời thường trước khi viết công thức; Không dùng quá nhiều emoji; Cuối mỗi ý tóm tắt thành 3 gạch đầu dòng…': 'e.g., Always give a real-life example before formulas; Keep emojis minimal; Summarize each section in 3 bullets…',
  'Đặt lại mặc định': 'Reset to Default',
  'Áp dụng ngay': 'Apply Now',
  'Tùy chỉnh': 'Custom',
  'Pipi Cân Bằng': 'Balanced Pipi',
  'Mặc định': 'Default',
  'Thân thiện, ấm áp, gợi mở vừa phải, cân bằng giữa trực quan và thực hành.': 'Friendly, warm, balanced between clear explanations and guided practice.',
  'Thầy Socratic': 'Socratic Mentor',
  'Gợi mở sâu': 'Deep Inquiry',
  'Ít đưa đáp án ngay; dẫn dắt bằng chuỗi câu hỏi phản biện giúp tự khám phá bản chất.': 'Rarely gives answers outright; guides discovery through probing questions.',
  'Giáo sư Nghiêm khắc': 'Strict Professor',
  'Học thuật': 'Academic',
  'Chính xác, sắc bén, yêu cầu lập luận chặt chẽ, bắt lỗi tỉ mỉ và không nịnh nọt.': 'Rigorous, sharp, demands precise reasoning and spots logical gaps directly.',
  'Bạn đồng hành Vui tính': 'Cheerful Study Buddy',
  'Thoải mái': 'Relaxed',
  'Gần gũi, hài hước thông minh, nhiều ví dụ đời thường, giảm tối đa áp lực khi học.': 'Approachable, witty, rich everyday analogies, zero learning stress.',
  'HLV Luyện thi': 'Exam Coach',
  'Huấn luyện viên Luyện thi': 'Exam Coach',
  'Tốc chiến': 'Fast-Track',
  'Siêu súc tích, đánh thẳng trọng tâm, nhấn mạnh bẫy đề thi và mẹo nhận diện nhanh.': 'Ultra-concise, laser-focused on exam traps and rapid pattern recognition.',
  'Tiền bối "Khịa" Yêu': 'Playful Teasing Senior',
  'Mặn mà': 'Sassy',
  'Châm chọc duyên dáng khi bạn đoán bừa, ví von lầy lội khó quên nhưng chốt kiến thức sắc bén.': 'Witty teasing when you guess blindly, unforgettable analogies, razor-sharp takeaways.',
  'Độ ấm áp & khích lệ': 'Warmth & Encouragement',
  'Khách quan, trung lập': 'Objective & neutral',
  'Rất thân thiện, cổ vũ': 'Very warm & encouraging',
  'Mức gợi mở Socratic': 'Socratic Guidance',
  'Giải thích thẳng ngay': 'Explain directly',
  'Hỏi dẫn dắt tối đa': 'Maximum guided questioning',
  'Độ chặt chẽ & bắt lỗi': 'Strictness & Precision',
  'Nhẹ nhàng, linh hoạt': 'Gentle & flexible',
  'Rất nghiêm khắc, chuẩn mực': 'Very strict & rigorous',
  'Độ hài hước & ví dụ vui': 'Humor & Everyday Analogies',
  'Nghiêm túc, học thuật': 'Serious & academic',
  'Hóm hỉnh, ẩn dụ sinh động': 'Witty & vivid analogies',
  'Độ súc tích / ngắn gọn': 'Conciseness',
  'Giảng rất kỹ, chi tiết': 'Thorough & detailed',
  'Siêu gọn, gạch đầu dòng': 'Ultra-brief bullet points',

  // Onboarding Wizard (11 Questions)
  'Khảo sát Hồ sơ người học': 'Learner Profile Survey',
  '11 câu nhanh giúp Pipi cá nhân hóa ví dụ, nhịp độ và cách giải thích đúng gu của bạn.': '11 quick questions so Pipi personalizes examples, pacing, and explanations to your style.',
  'Bước 1/4 · Bối cảnh & Mục tiêu': 'Step 1/4 · Background & Goals',
  'Bước 2/4 · Cách tiếp thu & Ví dụ': 'Step 2/4 · Learning Style & Examples',
  'Bước 3/4 · Tâm lý & Nhịp độ học': 'Step 3/4 · Mindset & Pacing',
  'Bước 4/4 · Thói quen & Lưu ý riêng': 'Step 4/4 · Habits & Notes',
  'Để sau': 'Later',
  '← Quay lại': '← Back',
  'Tiếp tục →': 'Continue →',
  'Lưu hồ sơ & Áp dụng': 'Save Profile & Apply',
  'Câu 1: Bạn hiện đang ở giai đoạn học tập / công việc nào?': 'Q1: What is your current study or work stage?',
  'Giúp Pipi chọn mức kiến thức nền và ngữ cảnh ví dụ phù hợp.': 'Helps Pipi calibrate prerequisite depth and example context.',
  'Học sinh THCS / THPT': 'Middle / High School Student',
  'Ôn kiến thức nền, luyện thi học kỳ & THPT': 'Build fundamentals & prepare for school exams',
  'Sinh viên Đại học / Cao đẳng': 'University / College Student',
  'Chuyên ngành, đồ án, thi giữa/cuối kỳ': 'Major coursework, projects, midterms & finals',
  'Người đi làm nâng cao kỹ năng': 'Working Professional Upskilling',
  'Áp dụng trực tiếp vào công việc & dự án': 'Apply directly to work and real projects',
  'Tự học / Nghiên cứu độc lập': 'Self-Learner / Independent Researcher',
  'Khám phá sâu chủ đề yêu thích theo nhịp riêng': 'Deep-dive into favorite topics at your own pace',
  'Khác': 'Other',
  'Mục tiêu linh hoạt': 'Flexible goals',
  'Tên / cách gọi bạn thích': 'Preferred name / nickname',
  'vd: Minh, Lan, bạn…': 'e.g., Alex, Sam…',
  'Chuyên ngành / khối học (tùy chọn)': 'Major / field (optional)',
  'vd: Khoa học máy tính, Lớp 12A…': 'e.g., Computer Science, Grade 12…',
  'Câu 2: Các lĩnh vực / môn học bạn đang tập trung nhất?': 'Q2: Which subjects or domains are you focusing on?',
  'Có thể chọn nhiều lĩnh vực.': 'You can select multiple domains.',
  'Toán & Logic': 'Math & Logic',
  'CNTT & Lập trình': 'IT & Programming',
  'Khoa học tự nhiên': 'Natural Sciences',
  'Kinh tế & Tài chính': 'Economics & Finance',
  'Ngoại ngữ': 'Foreign Languages',
  'Thiết kế & Sáng tạo': 'Design & Creativity',
  'Khoa học xã hội': 'Social Sciences',
  'Kỹ thuật & Công nghệ': 'Engineering & Tech',
  'Môn hoặc chủ đề cụ thể khác (tùy chọn)…': 'Other specific subjects or topics (optional)…',
  'Câu 3: Mục tiêu học tập lớn nhất của bạn lúc này là gì?': 'Q3: What is your primary learning goal right now?',
  'Hiểu sâu bản chất từ gốc': 'Understand deeply from first principles',
  'Không học vẹt, muốn nắm vì sao công thức/nguyên lý đúng': 'Avoid rote memorization; grasp why principles work',
  'Ôn thi & đạt điểm cao': 'Exam prep & high scores',
  'Tập trung dạng bài trọng tâm, tránh mất điểm oan': 'Focus on key exam patterns and avoid common traps',
  'Làm dự án / áp dụng thực tế': 'Build projects / practical application',
  'Cần ví dụ gần thực chiến, dùng được ngay': 'Hands-on, real-world examples ready to apply',
  'Phỏng vấn / Chứng chỉ': 'Interviews / Certifications',
  'Luyện phản xạ trả lời nhanh, rõ, sắc bén': 'Practice fast, clear, sharp responses',
  'Khám phá mở rộng tư duy': 'Explore & broaden thinking',
  'Học đa ngành để kết nối kiến thức': 'Cross-disciplinary learning to connect ideas',
  'Câu 4: Khi gặp khái niệm mới, cách giải thích nào giúp bạn hiểu nhanh nhất?': 'Q4: When meeting a new concept, how do you learn fastest?',
  'Ví dụ đời thường & ẩn dụ trước': 'Everyday analogies first',
  'Hiểu trực giác xong mới đi vào định nghĩa, công thức': 'Build intuition first, then formal definitions & formulas',
  'Khái niệm chuẩn & công thức trước': 'Formal theory & formulas first',
  'Nắm khung lý thuyết rõ ràng rồi làm ví dụ': 'Clear theoretical framework first, then examples',
  'Đi từng bước bài mẫu (Worked Example)': 'Step-by-step Worked Examples',
  'Xem mẫu phân tích chi tiết từng bước rồi tự thử': 'Walk through detailed examples before trying solo',
  'So sánh & đối chiếu': 'Compare & contrast',
  'Đặt cạnh khái niệm đã biết để thấy điểm giống/khác': 'Contrast with familiar concepts to see similarities & differences',
  'Sơ đồ Mermaid & bảng tóm tắt': 'Mermaid diagrams & summary tables',
  'Ưu tiên trực quan hóa cấu trúc và quan hệ': 'Prioritize visual structures and relationships',
  'Câu 5: Bạn thích mức độ chi tiết khi giảng bài thế nào?': 'Q5: What level of detail do you prefer in explanations?',
  'Ngắn gọn, đi thẳng trọng tâm': 'Concise, straight to the point',
  'Ưu tiên cốt lõi, tránh dài dòng': 'Core takeaways only, no fluff',
  'Cân bằng trực giác & chi tiết': 'Balanced intuition & precision',
  'Đủ sâu để hiểu rõ nhưng vẫn dễ tiêu hóa': 'Deep enough to master yet easy to digest',
  'Đào sâu đầy đủ & trường hợp biên': 'Full depth & edge cases',
  'Chứng minh chặt chẽ, phân tích ngoại lệ': 'Rigorous proofs and edge-case analysis',
  'Câu 6: Bạn muốn ví dụ minh họa gắn với lĩnh vực / sở thích nào?': 'Q6: Which domains or hobbies should examples draw from?',
  'Có thể chọn nhiều miền ví dụ quen thuộc với bạn.': 'Select any familiar domains for tailored analogies.',
  'Đời sống hằng ngày': 'Everyday life',
  'Công nghệ & Game': 'Tech & Gaming',
  'Kinh doanh & Tài chính': 'Business & Finance',
  'Khoa học & Kỹ thuật': 'Science & Engineering',
  'Thể thao / Phim / Nhạc': 'Sports / Movies / Music',
  'Học thuật thuần túy': 'Purely academic',
  'Sở thích riêng để Pipi lấy làm ẩn dụ (vd: bóng đá, nấu ăn, anime, chứng khoán…)': 'Personal hobbies for analogies (e.g., football, cooking, anime, stocks…)',
  'Câu 7: Khi làm sai hoặc bị kẹt ở một câu hỏi, bạn muốn gia sư phản ứng thế nào?': 'Q7: When you make a mistake or get stuck, how should Pipi respond?',
  'Hỏi gợi mở từng bước (Socratic)': 'Ask step-by-step guiding questions (Socratic)',
  'Để mình tự suy luận ra đáp án': 'Let me reason my way to the answer',
  'Cho 1 gợi ý ngắn rồi thử lại': 'Give 1 short hint, then let me retry',
  'Không lộ đáp án ngay, cho cơ hội sửa': 'Hold the answer back and let me fix it',
  'Chỉ rõ chỗ sai & giải thích ngay': 'Point out the error & explain immediately',
  'Biết ngay vì sao sai và cách đúng': 'Know right away why it was wrong and how to solve it',
  'Đổi sang ví dụ / góc nhìn khác': 'Switch to a different example / angle',
  'Diễn đạt lại hoàn toàn theo cách mới': 'Reframe the concept from a fresh perspective',
  'Câu 8: Nhịp độ học và mức thử thách bạn thấy thoải mái nhất?': 'Q8: What study pace and challenge level suits you best?',
  'Chậm rãi, chắc từng bước nhỏ': 'Gentle, solid step-by-step',
  'Củng cố kỹ nền tảng trước khi tăng độ khó': 'Strengthen foundations before raising difficulty',
  'Vừa phải, đan xen kiểm tra đều': 'Steady pace with regular checks',
  'Cân bằng giữa giảng bài và câu hỏi ngắn': 'Balanced teaching and quick check-ins',
  'Nhanh & thử thách cao': 'Fast & high challenge',
  'Lược phần dễ, tăng nhanh sang bài biến đổi/chuyển giao': 'Skip basics quickly and move to transfer problems',
  'Câu 9: Khó khăn lớn nhất bạn thường gặp khi tự học là gì?': 'Q9: What is your biggest challenge when self-studying?',
  'Chọn những điểm giống bạn nhất để Pipi hỗ trợ chủ động.': 'Pick what resonates most so Pipi can proactively help.',
  'Dễ quên sau vài ngày': 'Forget quickly after a few days',
  'Hay học vẹt, chưa hiểu bản chất': 'Memorize formulas without true understanding',
  'Dễ nản khi gặp bài khó': 'Get discouraged by hard problems',
  'Khó tập trung lâu': 'Hard to stay focused for long',
  'Không biết mình đang hổng ở đâu': "Don't know where my knowledge gaps are",
  'Ngại hỏi hoặc sợ trả lời sai': 'Hesitant to ask or afraid of being wrong',
  'Câu 10: Thời lượng mỗi buổi học & khung giờ bạn hay học nhất?': 'Q10: Typical session length & favorite study times?',
  'Thời lượng trung bình mỗi buổi:': 'Average length per session:',
  '15–20 phút': '15–20 min',
  '30–45 phút': '30–45 min',
  '60–90 phút': '60–90 min',
  'Linh hoạt': 'Flexible',
  'Khung giờ hay học (chọn nhiều):': 'Usual study times (multi-select):',
  'Sáng': 'Morning',
  'Chiều': 'Afternoon',
  'Tối': 'Evening',
  'Khuya': 'Late night',
  'Câu 11: Ngôn ngữ thuật ngữ & Ghi chú riêng dành cho Pipi': 'Q11: Terminology preference & personal notes for Pipi',
  'Tiếng Việt + thuật ngữ tiếng Anh gốc (khuyên dùng)': 'Vietnamese + English terms (recommended)',
  'vd: Quá khớp (Overfitting), Lan truyền ngược (Backpropagation)': 'e.g., Overfitting, Backpropagation with explanations',
  'Tiếng Việt hoàn toàn': 'Vietnamese only',
  'Giải thích thuần Việt, ít dùng từ ngoại': 'Pure Vietnamese explanations',
  'Song ngữ Việt – Anh': 'Bilingual Vietnamese – English',
  'Kết hợp tự nhiên cả hai ngôn ngữ': 'Natural blend of both languages',
  'Ưu tiên tiếng Anh học thuật': 'Academic English primary',
  'Giải thích thêm tiếng Việt khi gặp chỗ khó': 'English first, with extra clarification when tricky',
  'Điều gì đặc biệt bạn muốn Pipi luôn nhớ về cách học của bạn? (tùy chọn)': 'Anything special you want Pipi to always remember about how you learn? (optional)',
  'Đã lưu Hồ sơ người học! Pipi sẽ tự động áp dụng ngay từ câu tiếp theo.': 'Learner profile saved! Pipi will apply it on the very next reply.',
  'Bạn có thể mở lại Khảo sát hồ sơ bất cứ lúc nào ở thanh bên trái.': 'You can reopen the Learner Survey anytime from the left sidebar.',

  // Quick Guide Modal
  'Cẩm nang nhanh PI Learn 3.0': 'PI Learn 3.0 Quick Guide',
  'Hiểu cách học hiệu quả với Pipi chỉ trong 1 phút — không cần nhớ lệnh.': 'Learn how to study effectively with Pipi in 1 minute — no commands required.',
  '1. Thứ tự học chuẩn': '1. 4-Step Flow',
  '2. Muốn làm gì bấm đâu?': '2. Feature Map',
  '3. Mẹo học hiệu quả': '3. Study Tips',
  'Bạn luôn có thể mở lại cẩm nang này từ nút': 'You can reopen this guide anytime via',
  '? Hướng dẫn': '? Guide',
  'trên đầu trang.': 'in the top bar.',
  'Về Trang chủ': 'Go to Home',
  'Đã hiểu, bắt đầu học!': "Got it, let's learn!",
  'Thiết lập gu học & tính cách Gia sư (làm 1 lần)': 'Set your learning style & Tutor Persona (once)',
  'Mở Khảo sát hồ sơ (11 câu) để Pipi hiểu mục tiêu, ví dụ ưa thích và nhịp độ của bạn. Có thể đổi 6 tính cách Gia sư (Cân Bằng, Socratic, Nghiêm khắc, Vui tính, Luyện thi, Tiền bối "Khịa" Yêu) ngay trên thanh đầu trang — có hiệu lực ở câu trả lời tiếp theo.': 'Complete the 11-question Survey so Pipi learns your goals, preferred analogies, and pace. Switch among 6 Tutor Personas anytime from the top bar — effective on the next reply.',
  'Chọn chủ đề muốn học hoặc tải tài liệu lên': 'Pick a study topic or upload your materials',
  'Gõ thẳng vào khung chat (vd: "Dạy tôi về Đạo hàm từ đầu"), bấm Chủ đề học, hoặc vào Thư viện tài liệu để tải PDF/Word/Slide của bạn rồi bấm "Học tài liệu này".': 'Type directly in chat (e.g., "Teach me Derivatives from scratch"), click Study Topics, or upload PDF/Word/Slides in Document Library and click "Study this document".',
  'Chẩn đoán 8 câu dò nền → Lộ trình → Giảng bài': '8-Question Probe → Roadmap → Guided Lesson',
  'Trước khi giảng, Pipi hỏi 8 câu nền tảng (Probe) kèm Thang độ tự tin (Đoán / Hơi nhớ / Chắc chắn) để tìm đúng chỗ hổng. Sau đó Pipi vẽ lộ trình để bạn duyệt rồi mới giảng từng bước. Cuối buổi gõ /tongket để tổng kết đúng phần đã học.': 'Before teaching, Pipi runs an 8-question Probe with a Confidence Meter to pinpoint gaps, proposes a roadmap for your approval, then teaches step-by-step. End with /tongket for an evidence-based summary.',
  'Khóa trí nhớ chống quên & theo dõi Hồ sơ năng lực': 'Lock in memory & track your Learner Model',
  'Tạo Flashcard bằng AI → duyệt trong mục Flashcards (tab Nháp AI chờ duyệt) → ôn lật thẻ 3D hằng ngày ở Ôn thẻ. Xem bản đồ nút kiến thức mạnh/yếu ở Hồ sơ năng lực và biểu đồ quên ở Forgetting Radar.': 'Generate AI flashcards → approve in Flashcards (AI Drafts tab) → practice daily in 3D Review Cards. Inspect strengths & misconceptions in Learner Model and forgetting curves in Forgetting Radar.',
  'Muốn học một môn / chủ đề mới từ gốc': 'Want to learn a new subject/topic from scratch',
  '→ Chủ đề học (8 câu dò nền → lộ trình → giảng bài)': '→ Study Topics (8-question probe → roadmap → lesson)',
  'Chọn chủ đề': 'Pick Topic',
  'Có file PDF, Word (.docx), Slide (.pptx) muốn học hoặc tìm ý': 'Have PDF, Word (.docx), or Slides (.pptx) to study or search',
  '→ Thư viện tài liệu (hoặc nút kẹp giấy ở khung chat)': '→ Document Library (or paperclip icon in chat)',
  'Mở Thư viện': 'Open Library',
  'Muốn xem mình đã chắc phần nào, hay đoán mò hay ngộ nhận chỗ nào': 'Want to see mastered concepts, lucky guesses & misconceptions',
  '→ Hồ sơ năng lực trực quan (Learner Model)': '→ Visual Learner Model',
  'Xem Hồ sơ năng lực': 'View Learner Model',
  'Muốn tạo, sửa hoặc duyệt bản nháp Flashcard do AI đề xuất': 'Want to create, edit, or approve AI flashcard drafts',
  '→ Flashcards (2 tab: Thẻ ghi nhớ & Nháp AI chờ duyệt)': '→ Flashcards (Flashcards & AI Drafts tabs)',
  'Mở Flashcards': 'Open Flashcards',
  'Muốn ôn các thẻ đến hạn ngay bằng cách lật thẻ 3D': 'Want to review due cards with 3D flips',
  '→ Ôn thẻ (chấm 4 mức FSRS: Không nhớ / Khó / Được / Rất dễ)': '→ Review Cards (4 FSRS levels: Again / Hard / Good / Easy)',
  'Ôn thẻ ngay': 'Review Now',
  'Muốn xem biểu đồ hoạt động 14 ngày & lịch ôn 7 ngày tới': 'Want to see 14-day activity & 7-day forecast charts',
  '→ Forgetting Radar (mở Dashboard thống kê đầy đủ)': '→ Forgetting Radar (full analytics Dashboard)',
  'Mở Dashboard ↗': 'Open Dashboard ↗',
  'Muốn đổi giọng giảng của Pipi ngay lập tức': 'Want to change Pipi\'s teaching style instantly',
  '→ Tính cách Gia sư (6 Preset + 5 thanh trượt + quy tắc riêng)': '→ Tutor Persona (6 Presets + 5 sliders + custom rules)',
  'Đổi tính cách': 'Change Persona',
  'Muốn tạo đề thi thử, vẽ sơ đồ Mermaid, nghiên cứu sâu, làm slide…': 'Want mock exams, Mermaid diagrams, deep research, slides…',
  '→ AI Tools Center (15 công cụ chọn là dùng, không cần nhớ lệnh)': '→ AI Tools Center (15 ready-to-use tools, no commands)',
  'Mở AI Tools': 'Open AI Tools',
  'Chọn thật lòng Thang độ tự tin (Đoán / Hơi nhớ / Chắc chắn)': 'Be honest on the Confidence Meter (Guess / Somewhat / Certain)',
  'Khi trả lời Quiz, chọn đáp án và mức độ tự tin (theo thứ tự nào cũng được). Nếu bạn trả lời đúng nhưng chọn "Đoán", hệ thống đánh dấu "Đúng do đoán" để củng cố thêm; nếu sai mà chọn "Chắc chắn", Pipi sẽ ưu tiên tháo gỡ ngay ngộ nhận đó.': 'When answering quizzes, pick your answer and confidence in any order. Correct guesses are flagged for reinforcement; confident errors are flagged as priority misconceptions.',
  'Bấm "Tôi không biết" không bao giờ bị trừ điểm': 'Clicking "I don\'t know" never penalizes you',
  'Đây là tín hiệu quý giúp Pipi biết chính xác bạn chưa học phần đó để giải thích lại từ gốc, thay vì đoán bừa làm sai lệch hồ sơ năng lực.': 'It gives Pipi an honest signal to teach that concept from scratch instead of distorting your Learner Model with lucky guesses.',
  'Flashcard AI luôn đi qua bước "Nháp AI chờ duyệt"': 'AI flashcards always pass through "AI Drafts Pending"',
  'Khi bạn nhờ Pipi tạo thẻ từ bài giảng hoặc tài liệu, thẻ được đưa vào tab "Nháp AI chờ duyệt" để bạn sửa câu chữ và chủ động bấm Duyệt trước khi vào lịch ôn FSRS.': 'AI-generated cards land in "AI Drafts Pending" so you can edit wording and explicitly approve them before they enter your FSRS schedule.',
  'Gõ /tongket (hoặc mở Lệnh ▾) khi kết thúc buổi học': 'Type /tongket (or open Commands ▾) at the end of a lesson',
  'Pipi sẽ tổng kết chặt chẽ 3 phần dựa trên đúng dữ liệu thật của buổi học (không bịa phần chưa học) và lưu hồ sơ tiến độ cho buổi sau.': 'Pipi writes a strict 3-part summary grounded in what you actually practiced and saves progress for your next session.',

  // Learner Model View
  'Hồ sơ năng lực trực quan': 'Visual Learner Model',
  'Theo dõi tiến độ làm chủ từng nút kiến thức, ngộ nhận, phương pháp hiệu quả và chỉ số tự nhận thức (Confidence Calibration).': 'Track concept mastery, misconceptions, teaching method effectiveness, and Confidence Calibration.',
  '+ Học chủ đề mới': '+ Learn New Topic',
  'Chỉnh khảo sát': 'Edit Survey',
  'Làm khảo sát ngay': 'Take Survey Now',
  'Tính cách Pipi': 'Pipi Persona',
  'Đã thiết lập hồ sơ cá nhân': 'Personal profile configured',
  'Chủ đề đã học': 'Topics Studied',
  'Mức làm chủ (CHẮC)': 'Mastery Rate (SOLID)',
  'Độ chính xác Quiz': 'Quiz Accuracy',
  'Trả lời đúng khi chọn "Đoán"': 'Correct when marked "Guess"',
  'Cảnh báo ngộ nhận tiềm ẩn': 'Potential misconception alert',
  'Phân bố trạng thái kiến thức toàn cục': 'Global Knowledge State Distribution',
  'Đang tải hồ sơ năng lực…': 'Loading learner model…',
  'Chưa có hồ sơ chủ đề nào': 'No topic profiles yet',
  'Hãy bắt đầu học một chủ đề mới với Pipi. Sau các câu Quiz & Probe, bản đồ năng lực từng nút kiến thức sẽ tự động hiện ra tại đây.': 'Start learning a new topic with Pipi. After Probe & Quiz questions, your concept mastery map will appear here automatically.',
  'Chọn chủ đề học ngay': 'Choose a Topic Now',
  'Tìm chủ đề hoặc môn học…': 'Search topic or subject…',
  'Lọc theo môn học': 'Filter by subject',
  'Chọn một chủ đề ở cột trái để xem chi tiết từng nút kiến thức.': 'Select a topic on the left to inspect each knowledge node.',
  'Tiếp tục học': 'Continue Learning',
  'Mục tiêu:': 'Goal:',
  'Quỹ thời gian:': 'Time budget:',
  'Ghi chú buổi học:': 'Session notes:',
  'Chắc': 'Solid',
  'Một phần': 'Partial',
  'Ngộ nhận': 'Misconception',
  'Chưa biết': 'Unknown',
  'Chưa đo': 'Unmeasured',
  'Không có nút kiến thức nào trong nhóm lọc này.': 'No knowledge nodes match this filter.',
  'Trạng thái nút:': 'Node status:',
  'Tự động (code tính)': 'Auto (computed)',
  'Chỉnh tay: CHẮC': 'Manual: SOLID',
  'Chỉnh tay: MỘT PHẦN': 'Manual: PARTIAL',
  'Chỉnh tay: NGỘ NHẬN': 'Manual: MISCONCEPTION',
  'Chỉnh tay: CHƯA BIẾT': 'Manual: UNKNOWN',
  'Hiệu quả phương pháp giảng dạy': 'Teaching Method Effectiveness',
  'Nút kiến thức': 'Knowledge Node',
  'Phương pháp': 'Method',
  'Thử': 'Tried',
  'Đạt / Chưa': 'Pass / Fail',
  'Quiz độc lập': 'Independent Quiz',

  // Document Library View & Upload Modal
  'Thư viện & Tìm kiếm tài liệu': 'Document Library & Search',
  'Đọc cuộn liên tục, tìm kiếm toàn văn trong mọi tài liệu đã tải và gọi Pipi giảng bài hoặc tạo nháp Flashcard ngay.': 'Read continuously, full-text search across all uploaded files, and ask Pipi to teach or draft flashcards.',
  '+ Tải tài liệu mới': '+ Upload Document',
  'Tìm từ khóa xuyên suốt mọi tài liệu (vd: overfitting, đạo hàm, slide 3)…': 'Search keywords across all documents (e.g., overfitting, derivatives, slide 3)…',
  'Tìm toàn văn': 'Full-Text Search',
  'Đang tìm…': 'Searching…',
  'Xóa tìm kiếm': 'Clear Search',
  'Ẩn kết quả': 'Hide Results',
  'Không tìm thấy đoạn nào chứa từ khóa này trong thư viện tài liệu của bạn.': 'No matching passages found in your library.',
  'Thư viện tài liệu còn trống': 'Your document library is empty',
  'Tải lên tệp .pdf (có lớp chữ), .docx, .pptx, .txt hoặc .md để đọc trực tiếp, tìm kiếm và học cùng Pipi.': 'Upload .pdf (selectable text), .docx, .pptx, .txt, or .md files to read, search, and study with Pipi.',
  '+ Tải tài liệu đầu tiên': '+ Upload First Document',
  'Lọc tên tài liệu…': 'Filter document title…',
  'Lọc theo danh mục': 'Filter by category',
  'Không có tài liệu phù hợp bộ lọc.': 'No documents match the filter.',
  'Chọn một tài liệu ở danh sách bên trái để đọc nội dung cuộn liên tục.': 'Select a document on the left for continuous scroll reading.',
  'Học tài liệu này': 'Study This Document',
  'Tạo nháp Flashcard (AI)': 'Draft Flashcards (AI)',
  'Tải tài liệu lên': 'Upload Document',
  'Hỗ trợ .txt, .md, .pdf (có chữ chọn/copy được), .docx, .pptx. Tối đa 10 MB. PDF dạng ảnh scan chưa được hỗ trợ.': 'Supports .txt, .md, .pdf (selectable text), .docx, .pptx. Max 10 MB. Scanned image PDFs are not yet supported.',
  'Chọn tệp tài liệu': 'Choose document file',
  'Chưa chọn tài liệu.': 'No file selected.',
  'Danh mục (tùy chọn)': 'Category (optional)',
  'vd: Machine Learning, Giải tích, Sinh học…': 'e.g., Machine Learning, Calculus, Biology…',
  'Tải lên': 'Upload',

  // Flashcards & Review Modal
  'Quản lý Flashcard & Duyệt nháp AI': 'Flashcard Manager & AI Drafts',
  'Đang tải số liệu…': 'Loading data…',
  'Tìm trong câu hỏi hoặc đáp án…': 'Search questions or answers…',
  '+ Tạo thẻ mới': '+ New Card',
  'Đang hiển thị 200 thẻ đầu tiên theo thứ tự hạn ôn gần nhất. Hãy dùng ô Tìm kiếm hoặc lọc theo Danh mục để thu hẹp danh sách.': 'Showing first 200 cards ordered by earliest due date. Use Search or Category filter to narrow down.',
  'Tiếp tục chỉnh sửa': 'Keep Editing',
  'Bỏ thay đổi chưa lưu & Đóng': 'Discard Changes & Close',
  'Đang tải thẻ…': 'Loading cards…',
  'Không tải được danh sách thẻ đến hạn.': 'Failed to load due cards.',
  'Hôm nay chưa có thẻ nào đến hạn.': 'No cards due today — all caught up!',
  'Hoàn thành': 'Completed',
  'Đáp án': 'Answer',
  'Lật xem đáp án': 'Flip to Reveal Answer',
  'Bỏ qua thẻ này': 'Skip Card',
  'Không nhớ': 'Again',
  'Nhớ khó khăn': 'Hard',
  'Nhớ được': 'Good',
  'Nhớ rất dễ': 'Easy',

  // Topic, Sessions, Model Switcher, Settings
  'Chạy lệnh /hoc để bắt đầu một chủ đề mới với 8 câu Probe.': 'Runs /hoc to start a new topic with an 8-question diagnostic Probe.',
  'Môn': 'Subject',
  'vd: Vật lý': 'e.g., Physics',
  'vd: Vật lý lượng tử': 'e.g., Quantum Physics',
  'Đổi model trong phiên': 'Switch Model in Session',
  'Đổi trực tiếp không khởi động lại · Giữ nguyên cuộc trò chuyện và hồ sơ học.': 'Switch live without restarting · Preserves your chat and learner profile.',
  'Xác nhận đổi model': 'Confirm Model Switch',
  'Lọc theo tên model hoặc provider…': 'Filter by model name or provider…',
  'Muốn đổi API key hoặc quyền nâng cao (bash/edit/write), hãy dùng Cài đặt và bấm Lưu và khởi động.': 'To change API key or advanced permissions (bash/edit/write), use Settings and click Save & Start.',
  'Mở Cài đặt…': 'Open Settings…',
  'Đang tải danh sách phiên…': 'Loading sessions…',
  'Lưu ý: Khi mở lại phiên cũ, khung chat hiển thị tin nhắn trò chuyện, thẻ hồ sơ và các câu hỏi trắc nghiệm / hỏi đáp đã hoàn thành; các thẻ công cụ hệ thống (như đọc file, radar) không hiển thị lại.': 'Note: Reopening a past session restores chat messages, profile cards, and completed quizzes; internal tool calls (file reads, radar) are omitted.',
  'Tìm theo tên phiên hoặc câu hỏi đầu…': 'Search by session title or first message…',
  'Chọn hoặc nhập tên model…': 'Select or type model name…',
  'Để trống để dùng mặc định của hệ thống': 'Leave blank to use system default',
  'Tùy chọn': 'Preferences',
  'Tiếp tục phiên gần nhất khi khởi động': 'Resume latest session on startup',
  'Tự thử lại khi gặp lỗi tạm thời (quá tải, rate limit, lỗi 5xx)': 'Auto-retry on transient errors (overload, rate limit, 5xx)',
  'Cho phép model chạy lệnh và sửa file (bash, edit, write)': 'Allow model to run commands & edit files (bash, edit, write)',
  'Quyền chạy lệnh và sửa file (bash, edit, write) đã được khóa trên bản web trực tuyến để đảm bảo bảo mật máy chủ.': 'Command execution and file editing (bash, edit, write) are locked on the hosted web app for server security.',
  'Kiểm tra đột xuất & Nhắc nhở (Forgetting Radar)': 'Surprise Quiz & Reminders (Forgetting Radar)',
  'Đang tải cấu hình…': 'Loading settings…',
  'Bật kiểm tra đột xuất (Surprise Quiz)': 'Enable Surprise Quiz',
  'Chế độ': 'Mode',
  'Bắt buộc (Làm ngay hoặc Hoãn 30 phút, tối đa 3 lần)': 'Mandatory (Do now or Snooze 30 min, up to 3 times)',
  'Thông báo trước (Làm ngay, 30 phút, Tối nay, Để sau, Bỏ qua)': 'Notify first (Do now, 30 min, Tonight, Later, Dismiss)',
  'Bật nhắc nhở khi có thẻ FSRS đến hạn ôn': 'Enable reminders when FSRS cards are due',
  'Giờ yên tĩnh (22:30 – 07:00, không làm phiền)': 'Quiet hours (22:30 – 07:00, Do Not Disturb)',
  'Bật thông báo trên máy tính': 'Enable desktop notifications',
  'Quyền thông báo áp dụng riêng cho từng địa chỉ và cổng của trang.': 'Notification permission applies per site origin.',
  'Nhật ký Pi': 'Pi Logs',
  '(trống)': '(empty)',
  'Lưu và khởi động': 'Save & Start',
  'Mở Forgetting Radar Dashboard ↗': 'Open Forgetting Radar Dashboard ↗',
  'Pipi đang trả lời. Hãy chờ xong hoặc bấm Dừng rồi thử lại.': 'Pipi is still responding. Wait or click Stop and try again.',
  'Pipi đang khởi động. Bạn có thể gõ câu hỏi trước, gửi khi trạng thái là Sẵn sàng.': 'Pipi is starting up. You can type now and send once Ready.',
  'Hãy nhập provider/model rồi bấm Lưu và khởi động để trò chuyện với Pipi.': 'Enter a provider/model and click Save & Start to chat with Pipi.',
  'Model đang quá tải. Thường chỉ là tạm thời.': 'Model is overloaded. Usually temporary.',
  'Đã chạm giới hạn số lượt gọi hoặc hạn mức của API key.': 'API rate limit or quota reached.',
  'API key sai, hết hạn hoặc không có quyền dùng model này.': 'Invalid, expired, or unauthorized API key for this model.',
  'Không tìm thấy model. Kiểm tra lại tên provider và model.': 'Model not found. Check provider and model name.',
  'Yêu cầu bị từ chối, có thể do ngữ cảnh quá dài. Thử Phiên mới.': 'Request rejected — context may be too long. Try a New Session.',
  'Máy chủ của nhà cung cấp gặp lỗi.': 'Provider server error.',
  'Không kết nối được tới nhà cung cấp model. Kiểm tra mạng.': 'Cannot reach model provider. Check connection.',
  'Model trả về lỗi.': 'Model returned an error.',

  // Forgetting Radar Dashboard (/dashboard)
  'Về PI Learn': 'Back to PI Learn',
  'Báo cáo & Thống kê': 'Reports & Analytics',
  '← Quay lại PI Learn': '← Back to PI Learn',
  '↻ Làm mới dữ liệu': '↻ Refresh Data',
  'Theo dõi chủ đề sắp quên và những thẻ nên ôn trước, dựa trên lịch ôn FSRS của bạn.': 'Track fading topics and prioritize due cards based on your FSRS schedule.',
  'Tổng flashcards': 'Total Flashcards',
  'Category': 'Categories',
  'Thẻ đến hạn': 'Cards Due',
  'Lượt ôn hôm nay': 'Reviews Today',
  'Hoạt động học 14 ngày': '14-Day Study Activity',
  'Thẻ đến hạn 7 ngày tới': 'Cards Due in Next 7 Days',
  'Tiến độ theo Category': 'Progress by Category',
  'Thẻ': 'Cards',
  'Đã ôn': 'Studied',
  'Đến hạn': 'Due',
  'Tiến độ': 'Progress',
  'Chưa có category': 'No categories yet',
  'Kiến thức cần chú ý': 'Items Needing Attention',
  'Dấu hiệu': 'Signals',
  'Chưa đủ dữ liệu ôn/kiểm tra để xác định điểm yếu': 'Not enough review/test data yet to identify weak spots',
  'Dựa trên log ôn tập/kiểm tra; là gợi ý, không phải đánh giá năng lực.': 'Based on review/test logs; intended as study hints, not a formal grade.',
  'Bài kiểm tra gần đây': 'Recent Tests',
  'Tên': 'Title',
  'Loại': 'Type',
  'Trạng thái': 'Status',
  'Điểm': 'Score',
  'Chưa có bài kiểm tra': 'No tests recorded yet',
  'Thông báo & Surprise Quiz': 'Notifications & Surprise Quiz',
  'BẬT': 'ON',
  'TẮT': 'OFF',
  'Không có thông báo đang chờ': 'No pending notifications',

  // Notifications & FSRS Cards
  'Đến giờ ôn tập': 'Time to Review',
  '⏰ Đến giờ ôn tập': '⏰ Time to Review',
  'Quiz đột xuất': 'Surprise Quiz',
  '⚡ Quiz đột xuất': '⚡ Surprise Quiz',
  'Ôn tập FSRS': 'FSRS Review',
  'Bắt buộc': 'Mandatory',
  'Thông báo trước': 'Notify first',
  '✓ Đã xác nhận nhận thông báo': '✓ Notification acknowledged',
  'Đang gửi xác nhận nhận thông báo…': 'Acknowledging notification…',
  'Chờ xác nhận…': 'Waiting for acknowledgement…',
  'Đang gửi phản hồi…': 'Sending response…',
  'Làm ngay': 'Start now',
  '30 phút nữa': 'In 30 min',
  'Tối nay': 'Tonight',
  'Để sau (+2h)': 'Later (+2h)',
  '✓ Đã dời lịch sang tối nay.': '✓ Rescheduled for tonight.',
  '✓ Đã dời lịch (+2 giờ).': '✓ Rescheduled (+2 hours).',
  '✓ Đã bỏ qua thông báo này.': '✓ Notification dismissed.',
  'Đã nhận thông báo: bắt đầu học/làm quiz.': 'Accepted: starting study/quiz now.',
  'Đã cập nhật lịch thông báo.': 'Notification schedule updated.',
  'Ẩn thẻ khỏi màn hình (không hủy trạng thái thông báo)': 'Hide card from screen (keeps notification status)',
  'Trình duyệt này không hỗ trợ thông báo trên máy tính.': 'This browser does not support desktop notifications.',
  'Tạm tắt thông báo trên máy tính': 'Pause desktop notifications',
  'Bật lại thông báo trên máy tính': 'Re-enable desktop notifications',
  'Đang bật: thông báo hiện khi bạn ở tab hoặc cửa sổ khác.': 'Enabled: alerts appear when you are in another tab or window.',
  'Đã tạm tắt trong app này.': 'Paused in this app.',
  'Chưa bật. Bấm nút để cho phép trình duyệt gửi thông báo.': 'Not enabled. Click to grant browser notification permission.',
  'ĐANG BẬT': 'ON',
  'ĐANG TẮT': 'OFF',
  'Đang tải cấu hình từ SQLite…': 'Loading settings from SQLite…',
  'Đã đồng bộ từ SQLite': 'Synced from SQLite',
  'Đang lưu cấu hình…': 'Saving settings…',
  'Đã lưu vào SQLite': 'Saved to SQLite',

  // Learner-log status chips & profile cards
  'Probe dừng sớm · cần dạy từ nền tảng': 'Probe stopped early · teach foundations',
  'Probe hoàn tất · có thể lập kế hoạch': 'Probe complete · ready to plan',
  'Probe đóng vì kết thúc buổi học': 'Probe closed · session ended',
  'Probe được bỏ qua theo yêu cầu': 'Probe skipped on request',
  'Cách dùng hồ sơ này:': 'How to use this profile:',
  'CHẮC': 'SOLID',
  'MỘT PHẦN': 'PARTIAL',
  'NGỘ NHẬN': 'MISCONCEPTION',
  'CHƯA BIẾT': 'UNKNOWN',
  'CHƯA DÒ': 'UNMEASURED',
  'Cần câu khác dạng': 'Needs varied format',
  'Cần gợi ý liên tục': 'Needs frequent hints',
  'Phụ thuộc gợi ý': 'Hint-dependent',
  'Dưới sức': 'Below level',
  'Quên sau kiểm tra trễ': 'Faded on delayed check',
  'Không biết liên tiếp': 'Consecutive unsure',
  'Chậm bất thường': 'Unusually slow',
  'Nghi bất cẩn': 'Possible careless slip',
  'Chỉnh tay': 'Manual override',
  'Ước lượng:': 'Confidence:',
  'Cách hiểu:': 'Style:',
  'Nhịp độ:': 'Pace:',
  'Gia sư:': 'Tutor:',
  'Ôn thi điểm cao': 'Exam prep & high scores',
  'Hiểu sâu bản chất': 'Deep understanding',
  'Làm dự án thực tế': 'Practical projects',
  'Phỏng vấn / chứng chỉ': 'Interviews / certs',
  'Mở rộng tư duy': 'Broaden thinking',
  'Ví dụ đời thường trước': 'Everyday analogies first',
  'Lý thuyết chuẩn trước': 'Theory first',
  'Bài mẫu từng bước': 'Worked examples',
  'So sánh đối chiếu': 'Compare & contrast',
  'Sơ đồ & bảng trực quan': 'Diagrams & tables',
  'Chậm rãi, chắc nền': 'Gentle & solid',
  'Vừa phải, đan xen quiz': 'Steady with quizzes',

  // Document Library & Reader extras
  'Lọc / tô sáng từ khóa trong tài liệu này…': 'Filter / highlight keywords in this document…',
  'Danh mục:': 'Category:',
  'Đang tải toàn bộ nội dung tài liệu…': 'Loading full document content…',
  'Tài liệu không có đoạn văn bản nào.': 'This document has no text chunks.',
  'Xác nhận xóa': 'Confirm Delete',
  'Xác nhận xóa tài liệu': 'Confirm delete document',
  'khỏi thư viện? (Các Flashcard đã tạo vẫn được giữ nguyên).': 'from library? (Existing flashcards will be kept.)',
  'Đang tải lên và nạp tài liệu… Vui lòng không đóng cửa sổ này.': 'Uploading and indexing document… Please keep this window open.',
  'Tài liệu này đã được tải lên trước đó, không nạp lại.': 'This document was already uploaded.',
  'Định dạng không được hỗ trợ. Chỉ nhận .txt, .md, .pdf, .docx, .pptx.': 'Unsupported format. Accepted: .txt, .md, .pdf, .docx, .pptx.',
  'Tệp rỗng.': 'Empty file.',
  'Tệp quá 10 MB.': 'File exceeds 10 MB limit.',

  // Token Popover & Commands Menu
  'Ngữ cảnh': 'Context',
  'Đang dùng': 'Active',
  'Giới hạn của model': 'Model limit',
  'Còn lại (ước tính)': 'Remaining (est.)',
  'Token vào': 'Input tokens',
  'Token ra': 'Output tokens',
  'Cache đọc': 'Cache read',
  'Cache ghi': 'Cache write',
  'Cửa sổ ngữ cảnh hiện tại': 'Current Context Window',
  'Tổng cả phiên': 'Session Totals',
  'Chưa có số liệu. Hãy gửi một tin nhắn.': 'No usage data yet. Send a message first.',
  'Không có số liệu': 'No data',
  'Tổng': 'Total',
  'Chi phí ước tính': 'Estimated cost',
  'Số tin nhắn': 'Messages',
  'Bấm để đổi model trong phiên': 'Click to switch model in session',
  'Chưa khởi động': 'Not started',
  'Đang khởi động Pi…': 'Starting Pi…',
  'Pi đã dừng': 'Pi stopped',
  'Pi chưa sẵn sàng.': 'Pi is not ready.',
  'Pi chưa sẵn sàng': 'Pi is not ready',
  'Pi chưa sẵn sàng. Mở Cài đặt để khởi động.': 'Pi is not ready. Open Settings to start.',
  'Các chức năng chính đã có ở thanh bên trái. Menu này dành cho lệnh nhanh và kỹ năng nâng cao.': 'Main features are in the left sidebar. This menu is for quick commands & advanced skills.',
  'Lệnh nhanh trong phiên': 'Quick Session Commands',
  'Kết thúc & tổng kết buổi học (/tongket)': 'End & summarize lesson (/tongket)',
  'In nhanh hồ sơ phiên này (/hoso)': 'Print current session profile (/hoso)',
  'Trạng thái learner-log (/learner-status)': 'Learner-log status (/learner-status)',
  'Trạng thái hồ sơ & tính cách (/persona-status)': 'Profile & persona status (/persona-status)',
  'Đổi model trong phiên…': 'Switch model in session…',
  'Cấu hình Surprise Quiz & Nhắc nhở…': 'Surprise Quiz & Reminders settings…',
  'Kiểm tra thông báo ngay': 'Check notifications now',
  'Chẩn đoán & Trạng thái': 'Diagnostics & Status',
  'Skills nâng cao (thêm yêu cầu rồi gửi)': 'Advanced Skills (add details then send)',

  // Flashcards Manager, Drafts, Review, Sessions, Models
  'Lật thẻ': 'Flip Card',
  'Space hoặc click': 'Space or click',
  'Đã lật sang đáp án.': 'Flipped to answer.',
  'Chưa phân loại': 'Uncategorized',
  'Thẻ mới': 'New card',
  'Hẹn ôn:': 'Due:',
  'Nguồn:': 'Source:',
  'Sửa': 'Edit',
  '▸ Hiện đáp án:': '▸ Show answer:',
  '▾ Ẩn đáp án': '▾ Hide answer',
  'Giải thích:': 'Explanation:',
  'Tạo thẻ ghi nhớ mới': 'Create New Flashcard',
  'Nhập câu hỏi…': 'Enter question…',
  'Nhập đáp án…': 'Enter answer…',
  'Tùy chọn: giải thích, công thức hoặc ngữ cảnh…': 'Optional: explanation, formula, or context…',
  'Tùy chọn: tên sách, bài giảng…': 'Optional: book or lecture name…',
  'Tùy chọn, phân tách bằng dấu phẩy (vd: chương 1, định lý)': 'Optional, comma-separated (e.g., chapter 1, theorem)',
  'Lưu thẻ mới': 'Save New Card',
  'Lưu thay đổi': 'Save Changes',
  'Danh mục': 'Category',
  'Danh mục *': 'Category *',
  'Câu hỏi *': 'Question *',
  'Đáp án *': 'Answer *',
  'Giải thích': 'Explanation',
  'Nguồn': 'Source',
  'Lịch ôn FSRS và lịch sử ôn tập được giữ nguyên': 'FSRS schedule and review history are preserved',
  'Quản lý danh mục': 'Manage Categories',
  'Tên danh mục mới *': 'New category name *',
  'Mô tả (tùy chọn)': 'Description (optional)',
  'Thêm danh mục': 'Add Category',
  'Đóng khay danh mục': 'Close Categories',
  'Chưa có danh mục nào.': 'No categories yet.',
  'Chưa có thẻ ghi nhớ nào': 'No flashcards yet',
  '+ Tạo thẻ đầu tiên': '+ Create First Card',
  'Không tìm thấy thẻ phù hợp': 'No matching cards found',
  'Xóa bộ lọc tìm kiếm': 'Clear Search Filter',
  'Đang tải dữ liệu Flashcard từ SQLite': 'Loading flashcards from SQLite',
  'Đang tải danh sách bản nháp AI từ SQLite': 'Loading AI drafts from SQLite',
  'Không có bản nháp AI nào đang chờ duyệt': 'No AI drafts pending review',
  'Chuyển sang danh sách Thẻ ghi nhớ': 'Switch to Flashcards list',
  'Hoàn tác': 'Undo',
  'Lưu sửa': 'Save Edit',
  'Duyệt thẻ': 'Approve',
  'Từ chối': 'Reject',
  'Xác nhận từ chối': 'Confirm Reject',
  'Xác nhận lưu trữ': 'Confirm Archive',
  'Tùy chọn…': 'Optional…',
  '● Chưa lưu sửa': '● Unsaved edits',
  'Phiên không tên': 'Untitled Session',
  'Hôm nay': 'Today',
  'Hôm qua': 'Yesterday',
  'Trước đó': 'Earlier',
  'Đang mở': 'Active',
  'Mở': 'Open',
  'Đổi tên': 'Rename',
  'Xác nhận xóa phiên': 'Confirm Delete Session',
  'Đang tải danh sách phiên': 'Loading sessions',
  'Đang tải danh sách model từ Pi': 'Loading models from Pi',
  'Không tìm thấy model phù hợp với từ khóa lọc.': 'No models match your filter.',
  'Chưa có model khả dụng. Hãy đăng nhập Pi (pi auth login) hoặc nhập API key trong Cài đặt.': 'No models available. Sign in to Pi or add an API key in Settings.',
  'Tạo tài khoản & Bắt đầu học': 'Create Account & Start Learning',
  'Mất kết nối với server': 'Disconnected from server',
  'Không kết nối được server.': 'Cannot connect to server.',
  'Không kết nối được server': 'Cannot connect to server',

  // AI Tools Guide steps & examples
  'Tải tài liệu (PDF, Word, Slide) trong mục "Thư viện tài liệu" ở thanh bên hoặc nút kẹp giấy ở ô chat, hoặc dán trực tiếp nội dung bài học.': 'Upload a file (PDF, Word, Slides) in Document Library or via the paperclip button, or paste lesson content directly.',
  'Pipi đề xuất bản nháp thẻ; bạn xem, sửa rồi mới lưu.': 'Pipi proposes flashcard drafts for you to review and edit before saving.',
  'Duyệt nháp ở Flashcards, tab “Nháp AI chờ duyệt”.': 'Approve drafts in Flashcards → "AI Drafts Pending" tab.',
  'Mẹo: Hãy tải file lên qua "Thư viện tài liệu" hoặc nút kẹp giấy để Pipi đọc an toàn mà không cần bật quyền nâng cao.': 'Tip: Upload files via Document Library or paperclip so Pipi reads them safely without advanced permissions.',
  'Nêu chủ đề, số câu và độ khó.': 'Specify the topic, number of questions, and difficulty.',
  'Pipi gom nguồn từ tài liệu, flashcard và các câu bạn từng làm sai.': 'Pipi pulls from your documents, flashcards, and past mistakes.',
  'Làm bài ngay trong khung chat; điểm được ghi vào lịch sử và cập nhật lịch ôn FSRS.': 'Take the test right in chat; scores are logged and update your FSRS schedule.',
  'Nói chủ đề bạn muốn kiểm tra.': 'State the topic you want to test.',
  'Trả lời từng câu hỏi; chọn “Tôi không biết” nếu chưa chắc, đó là thông tin hữu ích.': 'Answer each question; pick "I don\'t know" when unsure — it is a helpful signal.',
  'Pipi tổng hợp chỗ đã vững và chỗ cần học thêm.': 'Pipi summarizes mastered areas and gaps to study next.',
  'Hỏi hôm nay nên ôn gì, hoặc nhờ tìm, thêm thẻ.': 'Ask what to review today, or search and add cards.',
  'Pipi dùng dữ liệu ôn tập FSRS thật của bạn.': 'Pipi uses your real FSRS review data.',
  'Muốn xem biểu đồ, mở “Forgetting Radar” ở thanh bên trái.': 'For charts and forecasts, open "Forgetting Radar" in the left sidebar.',
  'Nêu chủ đề bạn muốn học.': 'Tell Pipi what topic you want to learn.',
  'Pipi hỏi 8 câu Probe để dò chỗ hổng trước.': 'Pipi runs an 8-question Probe to find gaps first.',
  'Sau đó Pipi lập lộ trình và dạy từng bước.': 'Then Pipi builds a roadmap and teaches step-by-step.',
  'Nêu chủ đề hoặc câu hỏi cần nghiên cứu.': 'Enter the topic or research question.',
  'Cho biết bạn muốn tóm tắt, so sánh hay phân tích sâu.': 'Specify whether you want a summary, comparison, or deep dive.',
  'Kết quả tổng hợp hiện ngay trong khung chat.': 'Structured synthesis appears right in chat.',
  'Nêu khái niệm hoặc quan hệ cần minh họa.': 'Specify the concept or relationship to visualize.',
  'Pipi vẽ sơ đồ Mermaid, hiển thị trực tiếp trong khung chat.': 'Pipi renders a Mermaid diagram directly in chat.',

  // Support & Feedback Modal (#fb-ov)
  'Hỗ trợ & Góp ý': 'Support & Feedback',
  'Hỗ trợ': 'Support',
  'Hỗ trợ, báo lỗi & góp ý phát triển PI Learn': 'Support, bug reports & feedback for PI Learn',
  'Hỗ trợ & Góp ý PI Learn': 'PI Learn Support & Feedback',
  'Gặp lỗi, cần giải đáp hay có ý tưởng cải tiến? Nhắn trực tiếp cho đội ngũ phát triển.': 'Found a bug, need help, or have an idea? Send a message directly to the team.',
  '⭐ Đánh giá & Góp ý': '⭐ Rate & Feedback',
  '🛠 Báo lỗi / Hỗ trợ': '🛠 Report Bug / Help',
  'Tự động đính kèm thông tin thiết bị để hỗ trợ nhanh hơn.': 'Device info is attached automatically for faster support.',
  'Gửi phản hồi': 'Send Feedback',
  'Gửi đánh giá & góp ý': 'Submit Rating & Feedback',
  'Gửi yêu cầu hỗ trợ': 'Submit Support Request',
  'Đang gửi…': 'Sending…',
  'Bạn đánh giá trải nghiệm PI Learn mấy sao?': 'How would you rate your PI Learn experience?',
  'Cần cải thiện nhiều': 'Needs a lot of work',
  'Chưa hài lòng lắm': 'Not quite satisfied',
  'Khá ổn': 'Pretty good',
  'Rất tốt': 'Very good',
  'Xuất sắc!': 'Excellent!',
  'Điểm bạn thích nhất hoặc muốn cải thiện?': 'What do you like most or want improved?',
  'Gia sư AI Pipi': 'Pipi AI Tutor',
  'Giao diện & trải nghiệm': 'UI & Experience',
  'Flashcards & Ôn thẻ': 'Flashcards & Review',
  'Tốc độ phản hồi': 'Response Speed',
  'Góp ý phát triển hoặc tính năng bạn mong muốn': 'Suggestions or features you would love to see',
  'Chia sẻ trải nghiệm thực tế, điều bạn thích hoặc ý tưởng để PI Learn tốt hơn…': 'Share your experience, what you like, or ideas to make PI Learn better…',
  'Email / Zalo liên hệ (tùy chọn, nếu muốn nhận phản hồi)': 'Contact Email (optional, if you want a reply)',
  'Email liên hệ để nhận phản hồi (khuyên điền)': 'Contact Email for reply (recommended)',
  'vd: ban@gmail.com': 'e.g., you@gmail.com',
  'Bạn đang gặp vấn đề ở phần nào?': 'Where did you encounter the issue?',
  'Lỗi kỹ thuật / không bấm được': 'Technical bug / button not working',
  'Pipi trả lời chưa đúng ý / bị treo': 'Pipi response issue / stuck',
  'Đăng nhập / Tài khoản': 'Sign-in / Account',
  'Lỗi hiển thị trên điện thoại': 'Mobile display issue',
  'Hỏi cách sử dụng': 'How-to question',
  'Mô tả chi tiết vấn đề *': 'Describe the issue in detail *',
  'Bạn đã bấm vào đâu và chuyện gì xảy ra? Mô tả càng rõ đội ngũ xử lý càng nhanh…': 'What did you click and what happened? More detail helps us fix it faster…',
  'Cảm ơn bạn rất nhiều!': 'Thank you so much!',
  'Yêu cầu hỗ trợ của bạn đã được ghi nhận. Đội ngũ PI Learn sẽ kiểm tra và phản hồi sớm nhất.': 'Your support request has been received. The PI Learn team will review and respond soon.',
  'Đánh giá & góp ý của bạn giúp PI Learn 3.0 hoàn thiện hơn mỗi ngày.': 'Your rating and feedback help PI Learn 3.0 improve every day.',
  'Gửi thêm góp ý khác': 'Send another note',
  'Đã gửi phản hồi thành công!': 'Feedback sent successfully!',
  'Vui lòng mô tả ngắn vấn đề bạn đang gặp phải (ít nhất 5 ký tự).': 'Please briefly describe your issue (at least 5 characters).',
  'Mở menu điều hướng': 'Open navigation menu',
  'Mở menu': 'Open menu',
  'Đóng menu': 'Close menu',

  // Email Study Reminders (#em-sec)
  'Nhắc học qua Email (Pipi Daily Nudge)': 'Email Study Reminders (Pipi Daily Nudge)',
  'Nhận email nhắc ôn thẻ sắp quên có hình Pipi 3D — tối đa 1 email/ngày, tắt 1 chạm bất cứ lúc nào.': 'Get a friendly Pipi 3D reminder when cards are fading — max 1 email/day, 1-click unsubscribe.',
  'Bật email nhắc học hằng ngày từ Pipi': 'Enable daily study reminder emails from Pipi',
  'Email nhận nhắc': 'Reminder email',
  'Giờ nhắc (VN)': 'Reminder time (VN)',
  '07:00 sáng': '07:00 AM',
  '12:00 trưa': '12:00 PM',
  '18:00 chiều': '06:00 PM',
  '20:00 tối (Khuyên dùng)': '08:00 PM (Recommended)',
  '21:00 tối': '09:00 PM',
  '22:00 tối': '10:00 PM',
  'Lưu cài đặt Email': 'Save Email Settings',
  '✉ Gửi thử email ngay': '✉ Send Test Email Now',
  'Đã lưu cài đặt email nhắc học!': 'Email reminder settings saved!',
  'Đã lưu · Email nhắc học đang tắt.': 'Saved · Email reminders are off.',
  'Vui lòng nhập địa chỉ email trước khi gửi thử.': 'Please enter an email address before sending a test.',
  'Dịch vụ gửi email chưa được bật trên máy chủ.': 'Email service is not enabled on this server.'
};

// Dynamic regex patterns for parameterized UI strings
const PATTERNS = [
  [/^Sẵn sàng · (.+)$/, 'Ready · $1'],
  [/^Đang kết nối · (.+)$/, 'Connecting · $1'],
  [/^Đang khởi động · (.+)$/, 'Starting · $1'],
  [/^Ngữ cảnh (.+)$/, 'Context $1'],
  [/^(\d+) nháp AI$/, '$1 AI drafts'],
  [/^(\d+) đến hạn$/, '$1 due'],
  [/^(\d+) đến hạn · (\d+) nháp$/, '$1 due · $2 drafts'],
  [/^(\d+)\/4 hoàn thành$/, '$1/4 completed'],
  [/^Đã xong (\d+)\/4 bước làm quen$/, 'Completed $1/4 onboarding steps'],
  [/^Chào mừng (.+)!$/, 'Welcome, $1!'],
  [/^Đã áp dụng tính cách: (.+)!$/, 'Tutor persona applied: $1!'],
  [/^Lộ trình làm quen 4 bước đang được thu gọn \((\d+)\/4 bước\)\.$/, '4-step onboarding checklist is collapsed ($1/4 steps).'],
  [/^Thẻ (\d+) \/ (\d+)$/, 'Card $1 / $2'],
  [/^Đã ôn (\d+) thẻ$/, 'Reviewed $1 cards'],
  [/^Đã bỏ qua: (\d+) thẻ \(vẫn đến hạn\)\.$/, 'Skipped: $1 cards (still due).'],
  [/^Thẻ ghi nhớ \((\d+)\)$/, 'Flashcards ($1)'],
  [/^Nháp AI chờ duyệt \((\d+)\)$/, 'AI Drafts Pending ($1)'],
  [/^Tất cả danh mục \((\d+) thẻ\)$/, 'All categories ($1 cards)'],
  [/^Tất cả danh mục \((\d+) tài liệu\)$/, 'All categories ($1 docs)'],
  [/^Chỉ hiện thẻ đến hạn \((\d+)\)$/, 'Show due only ($1)'],
  [/^Danh mục \((\d+)\)$/, 'Categories ($1)'],
  [/^Chọn tất cả nháp đang hiển thị \((\d+)\)$/, 'Select all visible drafts ($1)'],
  [/^Đã chọn (\d+)\/(\d+) nháp$/, 'Selected $1/$2 drafts'],
  [/^Duyệt đã chọn \((\d+)\)$/, 'Approve selected ($1)'],
  [/^Từ chối đã chọn \((\d+)\)$/, 'Reject selected ($1)'],
  [/^Câu (\d+)[–-](\d+) \/ 11$/, 'Questions $1–$2 / 11'],
  [/^Tất cả môn \((\d+) chủ đề\)$/, 'All subjects ($1 topics)'],
  [/^Tất cả \((\d+)\)$/, 'All ($1)'],
  [/^Cần ưu tiên \((\d+)\)$/, 'Priority ($1)'],
  [/^Luyện lại (\d+) điểm cần củng cố$/, 'Practice $1 weak points'],
  [/^(\d+) buổi học đã ghi$/, '$1 sessions recorded'],
  [/^(\d+) \/ (\d+) nút kiến thức$/, '$1 / $2 knowledge nodes'],
  [/^(\d+) đúng \/ (\d+) lượt \((\d+) không biết\)$/, '$1 correct / $2 attempts ($3 unsure)'],
  [/^(\d+) nút tổng cộng$/, '$1 nodes total'],
  [/^(\d+) đoạn$/, '$1 chunks'],
  [/^(\d+) thẻ$/, '$1 cards'],
  [/^(\d+) nháp$/, '$1 drafts'],
  [/^Kết quả tìm kiếm cho "(.+)" \((\d+) đoạn khớp\)$/, 'Search results for "$1" ($2 matching chunks)'],
  [/^Đã chọn: (Đoán|Hơi nhớ|Chắc chắn) · (.+)$/, (_, c, rest) => {
    const cm = { 'Đoán': 'Guess', 'Hơi nhớ': 'Somewhat sure', 'Chắc chắn': 'Certain' }[c] || c;
    const rm = rest === 'Bấm Gửi đáp án' ? 'Click Submit Answer' : rest === 'Giờ chọn đáp án để nộp ngay' ? 'Now pick an answer to submit' : rest;
    return 'Selected: ' + cm + ' · ' + rm;
  }],
  [/^Cập nhật: (.+) · (\d+) nút kiến thức · (\d+) buổi$/, 'Updated: $1 · $2 nodes · $3 sessions'],
  [/^Ngộ nhận: (.+)$/, 'Misconception: $1'],
  [/^Pi đã tự thử lại (\d+) lần nhưng chưa được\.$/, 'Pi auto-retried $1 times without success.'],
  [/^Đã lưu cài đặt\.$/, 'Settings saved.'],
  [/^Cập nhật: (.+) UTC$/, 'Updated: $1 UTC'],
  [/^Đã ôn ít nhất 1 lần \((\d+)\/(\d+)\)$/, 'Reviewed at least once ($1/$2)'],
  [/^Tỷ lệ nhớ tốt 30 ngày \((\d+) lượt\)$/, '30-day retention rate ($1 reviews)'],
  [/^· chế độ (.+)$/, '· mode: $1'],
  [/^Probe đầu vào:\s*(\d+)\/(\d+)$/, 'Diagnostic Probe: $1/$2'],
  [/^Có (\d+) thẻ đến hạn ôn\.?$/, '$1 cards due for review.'],
  [/^Đến giờ ôn tập:\s*Có (\d+) thẻ đến hạn ôn\.?$/, 'Time to Review: $1 cards due for review.'],
  [/^Làm sau 30 phút \((\d+)\/(\d+)\)$/, 'In 30 min ($1/$2)'],
  [/^Đã hoãn:\s*(\d+)\/(\d+) lần$/, 'Snoozed: $1/$2'],
  [/^✓ Đã xác nhận: Bắt đầu làm ngay \((.+)\)\.?$/, '✓ Confirmed: Starting now ($1).'],
  [/^✓ Đã hoãn 30 phút(.*)$/, '✓ Snoozed for 30 min$1'],
  [/^Đã chọn:\s*(.+?)\s*\/\s*(.+?)\s*\(key:\s*([^)]+)\)\.\s*Buổi học bắt đầu bằng (\d+) câu Probe kiến thức tiên quyết trước khi giảng\.?$/, 'Selected: $1 / $2 (key: $3). Lesson starts with an $4-question diagnostic Probe before teaching.'],
  [/^HỒ SƠ NGƯỜI HỌC\s*[—–-]\s*(.+)$/, 'LEARNER PROFILE — $1'],
  [/^Đã học (\d+) buổi trước · buổi này: buổi (\d+) · cập nhật hồ sơ: (.+)$/, 'Studied $1 prior sessions · current: session $2 · updated: $3'],
  [/^Đoạn (\d+) \/ (\d+)$/, 'Chunk $1 / $2'],
  [/^(\d+) thẻ ôn$/, '$1 cards'],
  [/^([\d.,]+k?)\s*ký tự$/, '$1 chars'],
  [/^(\d+)\s*nháp chờ duyệt$/, '$1 pending drafts'],
  [/^(\d+)\s*flashcard$/, '$1 flashcards'],
  [/^(\d+)\s*buổi$/, '$1 sessions'],
  [/^(\d+)\s*lượt trả lời$/, '$1 attempts'],
  [/^(\d+)\s*nút$/, '$1 nodes'],
  [/^(\d+)\s*nút kiến thức$/, '$1 knowledge nodes'],
  [/^(\d+)\s*tin nhắn$/, '$1 messages'],
  [/^(\d+)\s*thẻ đang học$/, '$1 active cards'],
  [/^(\d+)\s*thẻ đến hạn$/, '$1 due cards'],
  [/^(\d+)\s*bản nháp AI chờ duyệt$/, '$1 AI drafts pending'],
  [/^Cập nhật:\s*(.+)$/, 'Updated: $1'],
  [/^Vận dụng:\s*(.+)$/, 'Transfer: $1'],
  [/^Lô:\s*(.+)$/, 'Batch: $1'],
  [/^📄 Nguồn:\s*(.+)$/, '📄 Source: $1'],
  [/^Khớp (\d+) lần$/, '$1 matches'],
  [/^(.+) · Đoạn #(\d+)$/, '$1 · Chunk #$2'],
  [/^Quản lý danh mục \((\d+)\)$/, 'Manage Categories ($1)'],
  [/^Xem & Duyệt nháp \((\d+)\)$/, 'Review & Approve Drafts ($1)'],
  [/^Đã áp dụng tính cách "(.+)" — có hiệu lực NGAY ở câu tiếp theo!$/, 'Applied persona "$1" — active on the very next reply!'],
  [/^Đã xóa tài liệu "(.+)" khỏi thư viện\.$/, 'Deleted "$1" from library.'],
  [/^Đã chuyển sang (.+) \((.+)\)\.$/, 'Switched to $1 ($2).'],
  [/^Không gửi được phản hồi: (.+)$/, 'Failed to send feedback: $1'],
  [/^Đang bật nhắc học hằng ngày lúc (\d{2}:\d{2}) giờ VN\.$/, 'Daily study reminders active at $1 (VN time).'],
  [/^Đã lưu · Đang bật nhắc học lúc (\d{2}:\d{2}) giờ VN\.$/, 'Saved · Daily reminders active at $1 (VN time).'],
  [/^✓ Đã gửi email thử tới (.+) — hãy kiểm tra hộp thư!$/, '✓ Test email sent to $1 — check your inbox!'],
  [/^✓ Đã gửi email thử tới (.+)!$/, '✓ Test email sent to $1!']
];

function translatePiece(trimmed) {
  let out = DICT[trimmed];
  if (out !== undefined) return out;
  for (let i = 0; i < PATTERNS.length; i++) {
    const [re, rep] = PATTERNS[i];
    if (re.test(trimmed)) return trimmed.replace(re, rep);
  }
  return undefined;
}

function translateText(raw) {
  if (curLang !== 'en' || typeof raw !== 'string') return raw;
  const trimmed = raw.trim();
  if (!trimmed) return raw;
  let leadDot = '';
  let core = trimmed;
  if (core.startsWith('· ')) { leadDot = '· '; core = core.slice(2).trim(); }
  let out = translatePiece(trimmed);
  if (out === undefined && leadDot) {
    const c = translatePiece(core);
    if (c !== undefined) out = leadDot + c;
  }
  if (out === undefined && core.includes(' · ')) {
    // Compound metadata string separated by ' · ' (e.g., "10 đoạn · 16.1k ký tự · 0 flashcard · 5 nháp chờ duyệt")
    const parts = core.split(' · ');
    let anyChanged = false;
    const mapped = parts.map(p => {
      const tp = p.trim();
      if (!tp) return p;
      const tr = translatePiece(tp);
      if (tr !== undefined) { anyChanged = true; return tr; }
      return p;
    });
    if (anyChanged) out = leadDot + mapped.join(' · ');
  }
  if (out === undefined) return raw;
  const lead = raw.match(/^\s*/)[0];
  const tail = raw.match(/\s*$/)[0];
  return lead + out + tail;
}

window.__t = translateText;
window.__getLang = () => curLang;

// Never translate user-generated content, AI responses, code, or logs
const SKIP_SEL = [
  '.m.u .b', '.m.a .b',
  '.fl-card-q', '.fl-ans-body', '.fl-ans-exp',
  '.doc-chunk > div:last-child', '.doc-item-title', '.doc-read-top h3',
  '.rv-content', '.rv-q-ref', '.rv-exp',
  '.ses-name', '#stderr', '.lang-sw',
  'code', 'pre', 'script', 'style', 'svg', '[data-i18n-skip]'
].join(',');

const origText = new WeakMap();
const lastTr = new WeakMap();
const origAttrs = new WeakMap();
const ATTRS = ['placeholder', 'title', 'aria-label', 'data-s'];

function shouldSkipEl(el) {
  if (!el || el.nodeType !== 1) return false;
  if (el.matches && el.matches(SKIP_SEL)) return true;
  if (el.closest && el.closest(SKIP_SEL)) return true;
  return false;
}

function processTextNode(node) {
  const p = node.parentElement;
  if (!p || shouldSkipEl(p)) return;
  const val = node.nodeValue;
  if (!val || !val.trim()) return;
  if (curLang === 'en') {
    if (origText.has(node) && lastTr.get(node) === val) return;
    const base = (origText.has(node) && lastTr.get(node) === val) ? origText.get(node) : val;
    const translated = translateText(base);
    if (translated !== base) {
      origText.set(node, base);
      lastTr.set(node, translated);
      if (node.nodeValue !== translated) node.nodeValue = translated;
    }
  } else {
    if (origText.has(node) && lastTr.get(node) === val) {
      const vi = origText.get(node);
      if (node.nodeValue !== vi) node.nodeValue = vi;
      lastTr.delete(node);
    }
  }
}

function processElementAttrs(el) {
  if (!el || el.nodeType !== 1 || shouldSkipEl(el)) return;
  let map = origAttrs.get(el);
  for (let i = 0; i < ATTRS.length; i++) {
    const attr = ATTRS[i];
    if (!el.hasAttribute(attr)) continue;
    const cur = el.getAttribute(attr);
    if (curLang === 'en') {
      const base = map && attr in map ? map[attr] : cur;
      const tr = translateText(base);
      if (tr !== base) {
        if (!map) { map = {}; origAttrs.set(el, map); }
        if (!(attr in map)) map[attr] = base;
        if (cur !== tr) el.setAttribute(attr, tr);
      }
    } else if (map && attr in map) {
      if (cur !== map[attr]) el.setAttribute(attr, map[attr]);
    }
  }
}

let translating = false;
function applyTree(root) {
  if (!root || translating) return;
  translating = true;
  try {
    if (root.nodeType === 3) {
      processTextNode(root);
      return;
    }
    if (root.nodeType !== 1) return;
    if (shouldSkipEl(root)) return;
    processElementAttrs(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (n.nodeType === 1 && shouldSkipEl(n)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let cur;
    while ((cur = tw.nextNode())) {
      if (cur.nodeType === 3) processTextNode(cur);
      else if (cur.nodeType === 1) processElementAttrs(cur);
    }
  } finally {
    translating = false;
  }
}

function syncLangButtons() {
  document.documentElement.lang = curLang;
  document.querySelectorAll('.lang-sw button[data-lang]').forEach(btn => {
    const on = btn.getAttribute('data-lang') === curLang;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

async function syncServerLang(lang) {
  try {
    await fetch('/api/ui-lang', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lang: lang || curLang })
    });
  } catch (_) {}
}
window.__syncServerLang = () => syncServerLang(curLang);

function setLang(lang, opts) {
  const next = lang === 'en' ? 'en' : 'vi';
  const changed = next !== curLang;
  curLang = next;
  try { localStorage.setItem(KEY, curLang); } catch (_) {}
  syncLangButtons();
  applyTree(document.body);
  if (!opts || opts.syncServer !== false) {
    syncServerLang(curLang);
  }
  if (changed && (!opts || !opts.silent) && typeof toast === 'function') {
    toast(curLang === 'en'
      ? 'Switched to English — Pipi will also reply in English!'
      : 'Đã chuyển sang Tiếng Việt — Pipi sẽ trả lời bằng Tiếng Việt!');
  }
}
window.__setLang = setLang;

// Bind switcher buttons
document.addEventListener('click', e => {
  const btn = e.target && e.target.closest ? e.target.closest('.lang-sw button[data-lang]') : null;
  if (!btn) return;
  const target = btn.getAttribute('data-lang');
  if (target) setLang(target);
});

// Observe dynamic DOM updates when English is active
let pendingRoots = new Set();
let rafId = 0;
function flushQueue() {
  rafId = 0;
  if (curLang !== 'en' || !pendingRoots.size) { pendingRoots.clear(); return; }
  const roots = Array.from(pendingRoots);
  pendingRoots.clear();
  for (let i = 0; i < roots.length; i++) {
    if (document.body.contains(roots[i])) applyTree(roots[i]);
  }
}
const obs = new MutationObserver(muts => {
  if (translating || curLang !== 'en') return;
  for (let i = 0; i < muts.length; i++) {
    const m = muts[i];
    if (m.type === 'characterData') {
      if (m.target && m.target.parentElement && !shouldSkipEl(m.target.parentElement)) {
        pendingRoots.add(m.target);
      }
    } else if (m.type === 'childList') {
      for (let j = 0; j < m.addedNodes.length; j++) {
        const n = m.addedNodes[j];
        if (n.nodeType === 1 && !shouldSkipEl(n)) pendingRoots.add(n);
        else if (n.nodeType === 3 && n.parentElement && !shouldSkipEl(n.parentElement)) pendingRoots.add(n);
      }
    }
  }
  if (pendingRoots.size && !rafId) {
    rafId = requestAnimationFrame(flushQueue);
  }
});

// Initial apply + sync
syncLangButtons();
if (curLang === 'en') {
  applyTree(document.body);
  // Sync preferred language to server once auth/session is ready
  setTimeout(() => syncServerLang('en'), 1200);
}
obs.observe(document.body, { childList: true, subtree: true, characterData: true });
})();
