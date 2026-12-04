---
name: knowledge-check
description: Check, diagnose, and reinforce the learner's prior knowledge using the Pi quiz tool. Use when beginning a new learning session, reviewing previously studied material, checking retention, or diagnosing weak concepts.
---

# Knowledge Check — Forgetting Radar workflow

Use this skill to turn the existing Pi `quiz` extension into a structured retrieval-practice and diagnostic workflow. Do not create a separate quiz application. Work inside the current Pi teaching session and use the existing `quiz` tool for every question with a definite correct answer.

## Goals

1. Check only material the learner has already encountered.
2. Find both what the learner knows and where their understanding breaks down.
3. Distinguish a misconception from a careless error or an honest "I don't know".
4. Give immediate, accurate feedback and a useful explanation.
5. Leave a concise record that can inform the next session.

## Before asking questions

- Establish the scope from the current conversation, supplied notes, linked lesson log, or materials the learner explicitly says they studied.
- Do not assume that a topic was studied merely because it appears in a file or general knowledge.
- If the studied scope is unclear, use `ask_user_question` to ask what lesson or topic should be reviewed.
- Identify the main concepts and prerequisite strands. Start with a small diagnostic set, then adapt based on answers.
- Prefer questions that test understanding and application, not trivia or wording recall.

## Adaptive diagnostic loop

For each relevant concept strand:

1. Ask one gradable question with `quiz`.
2. Include a correct answer and an explanation. Keep answer choices parallel in length and structure; use plausible misconceptions as distractors.
3. Interpret the result:
   - Correct: this is evidence of a knowledge floor. Increase difficulty or test transfer/application.
   - Incorrect: this is evidence of a possible gap. Ask a nearby follow-up to determine whether it is a systematic misconception or an isolated slip.
   - "I don't know": record an explicit knowledge gap; do not treat it as a guessed wrong answer.
   - Cancelled/unavailable: do not infer anything about the learner's knowledge.
4. Do not conclude mastery from one correct answer. Seek evidence at more than one level when practical.
5. Do not teach the full answer immediately after every miss if a short diagnostic follow-up can clarify the learner's mental model. Then explain and correct the misconception.
6. Stop when the important strands have a reasonable evidence-based picture, or when the learner asks to stop.

## Feedback

After each answer:
- State whether it was correct, incorrect, or "I don't know".
- Explain why the correct answer follows from the underlying idea.
- For an incorrect answer, identify the likely misconception without shaming the learner.
- Ask the learner to explain or apply the corrected idea when that would verify understanding.
- Never present a wrong user answer as factual source material.

## End-of-check report

Summarize:
- Topics checked.
- Concepts with evidence of understanding.
- Concepts that need review.
- Misconceptions observed (separate confirmed from tentative).
- Questions skipped or cancelled.
- Recommended next review.

Be explicit about uncertainty: a short quiz is a sample, not proof of complete mastery.

## Persistence

- Use `forgetting_radar` to persist verified learning items and FSRS review outcomes.
  Before reviewing, use `list` or `due` to obtain real item IDs.
- After a quiz response, only update a matching saved concept. Use ratings:
  1 Again (failed recall / "I don't know"), 2 Hard (hesitant), 3 Good
  (confidently correct), 4 Easy (fluent). Set `correct` separately and use
  confidence 0–100. Do not infer an FSRS rating from correctness alone.
- Use `add` only for new concepts with verified answer keys. Never save an
  unverified learner response as the correct answer.
- Use `stats` and `plan` for the learner's recorded review data. Treat these
  as evidence from recorded sessions, not a complete measurement of memory.
- If `/md-log <existing-file.md>` is enabled, retain the readable Markdown
  transcript as well. SQLite is the structured store; Markdown is the session log.
- Never claim a save or schedule update unless the corresponding tool call
  returns `ok: true`.

## Kết nối với Forgetting Radar
- Khi cần lưu hoặc kiểm tra theo lịch, dùng skill `forgetting-radar`; muốn bài kiểm tra có lưu và chấm điểm, dùng `ai-test-generator`.
- Với khái niệm đã có trong database, ghi kết quả bằng `review` (không bịa id).
