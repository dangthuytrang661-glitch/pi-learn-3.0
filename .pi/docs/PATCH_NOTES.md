# Pi learner tracking patch v2 — prerequisite-first mandatory Probe

## Files in this patch

- `learner-log.ts`
- `quiz.ts`
- `SKILL.md`
- `SKILL_Chuan_doan_nguoi_hoc.md`
- `skills/teach/learner-profile/SKILL.md`

## What changed

### 1. Default Probe gate in the extension

- Detects common Vietnamese learning requests in ordinary chat input (`dạy`, `học`, `ôn tập`, `hướng dẫn`, `giải thích`, `tìm hiểu`, etc.); `/hoc` is no longer required to activate the default diagnostic flow.
- Injects a per-run system instruction when a learning request is detected.
- Requires `learner_topic` before a tracked quiz.
- During the gate, blocks non-Probe tools, permits only one quiz call per model turn, and forces quiz calls to use `phase: "probe"`.
- Requires `node`, `itemId`, and `itemType` metadata on each diagnostic quiz.
- Includes a targeted first-question guard for two-vehicle meeting/chasing topics: it blocks an initial numeric integrated meeting/chasing exercise and asks the model to start from distance, speed, time, units, or the basic formula.
- Tracks answered Probe questions and defaults to 8 before teaching; stops early after two consecutive “I don't know” answers and instructs the model to teach from foundations.
- At the end of a model turn, detects when no valid Probe question was asked. It removes a premature plain-text lesson and requests a continuation. After three failed attempts to start a valid quiz, it stops without showing the lesson and tells the learner to retry.
- Stops early after two consecutive “I don't know” answers, marks the remaining prerequisite nodes as unassessed in the instruction returned with the quiz result, and directs the model to begin from foundations.
- The learner can explicitly stop or skip the gate; skip requests are logged when a topic profile is active.
- `/learner-status` now reports whether the Probe gate is active and the current count.

### 2. Prerequisite-first diagnostic design

- `SKILL.md`, `SKILL_Chuan_doan_nguoi_hoc.md`, and `quiz.ts` now explicitly forbid using the target-level integrated exercise as the initial diagnostic question.
- The diagnostic skill includes a concrete Vật lý 9 movement example: meanings of distance/speed/time, units, formula relationships and rearrangement, unit conversion, single-object motion, direction, and conceptual relative speed.
- A full two-vehicle meeting/chasing calculation is reserved for practice after Probe, planning, and teaching.

### 3. Persistence

- Existing profile/history/log storage remains in place.
- Probe quiz results continue to be counted in Learning History and recorded with their node metadata.

## Install

1. Back up the active Pi project or global extension directory.
2. Replace the matching files in the locations where the project currently loads them. Do not rename them.
3. Ensure `learner-log.ts` and `quiz.ts` are actually loaded as extensions and the three Markdown files are installed in the skill locations used by Pi.
4. Restart Pi or use `/reload` if supported by the active setup.
5. Run `/learner-status` and verify the displayed `.pi data root` is the intended project.
6. In a fresh chat, type a natural request such as: `Dạy anh dạng bài hai xe gặp nhau và đuổi kịp trong Vật lý 9`.
7. Expected behavior: first call `learner_topic`, then ask one simple prerequisite quiz. The first quiz must not ask the full “two vehicles 120 km apart” calculation. Continue until 8 answered Probe questions, then summarize the learner's gaps and plan before teaching.
8. Also test `/hoc Vật lý | Chuyển động cơ học`; after selecting the topic, the next learning turn should use the same Probe gate.

## Runtime behavior and limitations

- This is stronger than a skill-only instruction: it uses Pi's `input`, `before_agent_start`, `tool_call`, `tool_result`, and `turn_end` extension hooks. Pi documents input transformation, system-prompt modification, tool-call blocking, and turn-end continuation in its extension API: https://pi.dev/docs/latest/extensions
- The intent detector is keyword-based, not semantic. It covers common Vietnamese/English teaching phrases but can miss an unusual phrasing or activate on a phrase used in another context. `/hoc` remains the explicit fallback.
- The gate is enforced within a Pi run. It counts answered quiz results marked as Probe; cancelled/unavailable quiz attempts do not count.
- If the model fails to produce a valid Probe quiz for three consecutive turns, the extension stops and withholds the lesson rather than looping forever.
- An explicit request such as “không cần quiz, giải thích thẳng” skips the gate by design. In that case the learner profile remains unassessed; the user has intentionally overridden the default.
- Validation completed here: TypeScript syntax transpilation passed for both `.ts` files; a mocked extension-runtime test passed for ordinary-chat activation, system-prompt injection, blocking the integrated first motion problem, allowing a prerequisite quiz, suppressing premature text, counting 8 Probe answers, and the two-consecutive-unknown early stop.
- It has not been executed inside the user's installed Pi runtime, and a full type-check against that exact Pi version is still required. Hook contracts can vary by installed Pi version.
- `quiz.ts` remains multiple-choice / multi-select. It does not automatically grade free-text answers.
