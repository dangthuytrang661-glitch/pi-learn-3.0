# learn

[![video](assets/thumbnail.png)](https://www.youtube.com/watch?v=kzcI5F4tGiU)

My AI learning system from this video: [How I Use AI to Learn Things](https://www.youtube.com/watch?v=kzcI5F4tGiU).

This is a personal system I built for myself, shared as-is. Built as a pi configuration: the teaching philosophy encoded in a skill, a few small extensions, and agent definitions.

## What's in it

- `skills/teach/` — the philosophy and the process
- `skills/knowledge-check/` — adaptive prior-knowledge checks and retention review (uses the existing `quiz` and `ask_user_question` tools)
- `skills/forgetting-radar/`, `ai-flashcards/`, `ai-test-generator/`, `surprise-quiz/` — Forgetting Radar: flashcard + FSRS, AI tạo thẻ từ tài liệu, bài kiểm tra cá nhân hóa, quiz đột xuất (xem `INTEGRATION_FORGETTING_RADAR.md`)
- `skills/visualize/` — adds a correct, minimal diagram to a lesson when an idea is clearer as a picture
- `extensions/ask-user-question/` — the agent asks you questions through a UI popup
- `extensions/quiz/` — graded questions with instant feedback (✓/✗, correct answer, explanation)
- `extensions/md-log/` — link a markdown file to the session
- `extensions/visual-tools/` — tools for visualization subagents
- `agents/` — `researcher`, `svg-maker`, `mermaid-maker`: the subagents the system delegates to

## Install

This repo **is** a `.pi` directory. From your learning project's root:

```bash
git clone https://github.com/amosblomqvist/learn .pi
```

Then open pi in that directory. (Or copy the pieces you want into your existing project config.)

## Requirements

- [pi](https://github.com/earendil-works/pi)
- A subagent implementation, so the system can spawn the researcher and the visual makers. Recommended: [pi-interactive-subagents](https://github.com/amosblomqvist/pi-interactive-subagents) (tmux only). With it, everything works out of the box. Any other implementation works too, but expect to adapt the agent definitions, e.g. `agents/researcher.md` lists `safe_bash` in its tools, which is specific to that extension.
- `ask-user-question` — use the copy bundled here. If your setup already has an `ask-user-question` extension, use **this** one in its place. Popups from different extensions serialize through a shared UI lock, which only works when it's the same implementation.

## Notes

You can run the system without subagents. The main session does the teaching. You just lose the researcher (truth verification) and the generated visuals.

The teaching skill is written for one learner (me). Edit the skill to fit how you learn best.


## Forgetting Radar integration
See `INTEGRATION_FORGETTING_RADAR.md` for the Pi-native SQLite/FSRS backend and document ingestion workflow.

## Learner tracking và AGENTS.md
- `extensions/learner-log.ts` ghi hồ sơ người học theo chủ đề (`Hồ sơ người học/`), log từng buổi (`log_even/`) và `Learning History/`. Các thư mục này tự tạo trong `.pi/` khi chạy Pi **từ thư mục gốc dự án** (thư mục cha của `.pi`). Dùng `/learner-status` để xem đường dẫn đang ghi.
- `skills/teach/learner-profile/` và `skills/teach/learning-evidence/` là hai skill đi kèm learner-log; `skills/researcher/` tóm tắt phiên học.
- `AGENTS.md` là chỉ dẫn luôn nạp của dự án (bắt đọc skill, theo quy trình Probe → Plan → Teach, chống báo cáo sai). Nếu Pi không nạp được file này từ trong `.pi/`, hãy copy nó ra thư mục gốc dự án.
- Ghi chú các đợt vá: `docs/PATCH_NOTES.md`.
