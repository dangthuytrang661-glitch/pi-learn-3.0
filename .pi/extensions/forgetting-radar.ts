import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Type } from "@sinclair/typebox";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BACKEND = path.join(HERE, "forgetting-radar-backend", "forgetting_radar.py");

function run(args: string[]): any {
  const py = process.env.PI_LEARN_PYTHON || (process.platform === "win32" ? "python" : "python3");
  try {
    const out = execFileSync(py, [BACKEND, ...args], { encoding: "utf8", timeout: 120000, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
    return JSON.parse(out);
  } catch (e: any) {
    const out = String(e?.stdout || "").trim();
    if (out) { try { return JSON.parse(out.split("\n").pop() as string); } catch {} }
    return { ok: false, error: String(e?.stderr || e?.message || e) };
  }
}

// Payload lớn (thẻ, câu hỏi, đáp án) đi qua file tạm để tránh giới hạn độ dài dòng lệnh.
function jsonFile(data: unknown, cleanupDirs: string[]): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fr-"));
  cleanupDirs.push(dir);
  const f = path.join(dir, "payload.json");
  fs.writeFileSync(f, JSON.stringify(data), "utf8");
  return f;
}

const ACTIONS = [
  // flashcards + category
  "add", "get", "edit", "delete", "list", "due", "review", "plan",
  "category_add", "category_list", "category_edit", "category_delete",
  // AI flashcards (nháp -> người học duyệt)
  "ingest", "sources", "source_read", "search",
  "draft_add", "draft_list", "draft_edit", "draft_approve", "draft_reject",
  // lịch sử, phân tích, dashboard
  "stats", "history", "weak", "dashboard",
  // AI test generator
  "test_context", "test_create", "test_submit", "test_list", "test_get",
  // thông báo, surprise quiz, cài đặt
  "settings", "settings_set", "notify_check", "notif_list", "notif_respond", "notif_sent", "surprise_check",
] as const;

const Card = Type.Object({
  prompt: Type.String(), answer: Type.String(), explanation: Type.Optional(Type.String()),
  category: Type.Optional(Type.String()), source_id: Type.Optional(Type.Integer()), chunk_ordinal: Type.Optional(Type.Integer()),
});
const Question = Type.Object({
  prompt: Type.String(), answer: Type.String(), type: Type.Optional(Type.String()),
  options: Type.Optional(Type.Array(Type.String())), explanation: Type.Optional(Type.String()),
  item_id: Type.Optional(Type.Integer()), chunk_id: Type.Optional(Type.Integer()),
});
const Answer = Type.Object({
  question_id: Type.Integer(), user_answer: Type.Optional(Type.String()), correct: Type.Optional(Type.Boolean()),
  confidence: Type.Optional(Type.Integer({ minimum: 0, maximum: 100 })), dont_know: Type.Optional(Type.Boolean()),
});

export default function forgettingRadar(pi: ExtensionAPI) {
  // ---- Trạng thái kiểm soát luồng theo từng lượt -----------------------
  let radarReviewTurn = false;
  let flashcardDraftTurn = false;
  let sourceReadThisTurn = false;
  let draftAddedThisTurn = false;

  pi.registerTool({
    name: "forgetting_radar",
    label: "Forgetting Radar",
    description:
      "Bộ nhớ học tập SQLite + FSRS. Flashcard CRUD + Category; AI đề xuất thẻ từ tài liệu BẮT BUỘC dùng draft_add (tuyệt đối không dùng add và không tự gọi draft_approve khi người học chưa duyệt); " +
      "ôn tập FSRS (due/review); Study History (history); điểm yếu (weak); Dashboard; AI Test Generator (test_context -> test_create -> test_submit); " +
      "Notifications + Surprise Quiz tùy chọn (settings, notify_check, notif_respond). Chỉ báo đã lưu khi tool trả ok:true.",
    parameters: Type.Object({
      action: Type.Union(ACTIONS.map((x) => Type.Literal(x))),
      id: Type.Optional(Type.Integer({ description: "id thẻ (get/edit/delete) hoặc id category (category_edit/delete)" })),
      itemId: Type.Optional(Type.Integer()), draftId: Type.Optional(Type.Integer()), testId: Type.Optional(Type.Integer()),
      notificationId: Type.Optional(Type.Integer()), sourceId: Type.Optional(Type.Integer()), chunkOrdinal: Type.Optional(Type.Integer()),
      category: Type.Optional(Type.String()), topic: Type.Optional(Type.String({ description: "bí danh cũ của category" })),
      name: Type.Optional(Type.String()), description: Type.Optional(Type.String()), moveTo: Type.Optional(Type.String()),
      prompt: Type.Optional(Type.String()), answer: Type.Optional(Type.String()), explanation: Type.Optional(Type.String()),
      kind: Type.Optional(Type.String()), source: Type.Optional(Type.String()), tags: Type.Optional(Type.String()),
      rating: Type.Optional(Type.Integer({ minimum: 1, maximum: 4 })), confidence: Type.Optional(Type.Integer({ minimum: 0, maximum: 100 })),
      response: Type.Optional(Type.String()), correct: Type.Optional(Type.Boolean()),
      path: Type.Optional(Type.String()), query: Type.Optional(Type.String()), limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200 })),
      batch: Type.Optional(Type.String()), ids: Type.Optional(Type.String({ description: "danh sách id nháp, ví dụ 1,2,3" })), all: Type.Optional(Type.Boolean()),
      status: Type.Optional(Type.String()), from: Type.Optional(Type.Integer()), to: Type.Optional(Type.Integer()),
      cards: Type.Optional(Type.Array(Card)), questions: Type.Optional(Type.Array(Question)), answers: Type.Optional(Type.Array(Answer)),
      title: Type.Optional(Type.String()), mode: Type.Optional(Type.String({ description: "manual | surprise" })),
      focus: Type.Optional(Type.String({ description: "weak | mixed | all" })), count: Type.Optional(Type.Integer({ minimum: 1, maximum: 30 })),
      days: Type.Optional(Type.Integer({ minimum: 1, maximum: 3650 })),
      key: Type.Optional(Type.String()), value: Type.Optional(Type.String()),
      choice: Type.Optional(Type.String({ description: "study_now | 30_minutes | tonight | later | reschedule | skip" })),
      minutes: Type.Optional(Type.Integer({ minimum: 1 })), confirm: Type.Optional(Type.Boolean()), force: Type.Optional(Type.Boolean()),
      out: Type.Optional(Type.String()),
    }),
    async execute(_id, p: any) {
      if (p.action === "sources" || p.action === "source_read" || p.action === "search" || p.action === "ingest") {
        sourceReadThisTurn = true;
      }
      if (p.action === "add" && (flashcardDraftTurn || sourceReadThisTurn || p.sourceId !== undefined || p.chunkOrdinal !== undefined)) {
        const err = {
          ok: false,
          error:
            "BỊ CHẶN: Không được dùng action 'add' khi tạo flashcard từ tài liệu hoặc AI đề xuất thẻ. " +
            "Hãy gom tất cả thẻ vào 1 lần gọi action 'draft_add' (tham số cards: [{ prompt, answer, explanation, category, source_id, chunk_ordinal }]) để tạo bản nháp chờ người học duyệt.",
        };
        return { content: [{ type: "text", text: JSON.stringify(err, null, 2) }], details: err };
      }
      if (p.action === "draft_approve" && draftAddedThisTurn) {
        const err = {
          ok: false,
          error:
            "BỊ CHẶN: Không được tự gọi 'draft_approve' ngay trong lượt vừa tạo bản nháp. " +
            "Hãy dừng lại, hiển thị danh sách bản nháp và để người học tự duyệt trong mục 'Flashcards → Nháp AI chờ duyệt' (hoặc xác nhận rõ ở lượt sau).",
        };
        return { content: [{ type: "text", text: JSON.stringify(err, null, 2) }], details: err };
      }

      const args: string[] = [p.action];
      const add = (k: string, v: any) => { if (v !== undefined && v !== null && String(v) !== "") args.push("--" + k, String(v)); };
      const flag = (k: string, v: any) => { if (v) args.push("--" + k); };
      add("id", p.id); add("item-id", p.itemId); add("draft-id", p.draftId); add("test-id", p.testId);
      add("notification-id", p.notificationId); add("source-id", p.sourceId); add("chunk-ordinal", p.chunkOrdinal);
      add("category", p.category); add("topic", p.topic); add("name", p.name); add("description", p.description); add("move-to", p.moveTo);
      add("prompt", p.prompt); add("answer", p.answer); add("explanation", p.explanation); add("kind", p.kind);
      add("source", p.source); add("tags", p.tags); add("rating", p.rating); add("confidence", p.confidence);
      add("response", p.response); if (p.correct !== undefined) add("correct", p.correct ? 1 : 0);
      add("path", p.path); add("query", p.query); add("limit", p.limit); add("batch", p.batch); add("ids", p.ids);
      add("status", p.status); add("from", p.from); add("to", p.to); add("title", p.title); add("mode", p.mode);
      add("focus", p.focus); add("count", p.count); add("days", p.days); add("key", p.key); add("value", p.value);
      add("choice", p.choice); add("minutes", p.minutes); add("out", p.out);
      flag("all", p.all); flag("confirm", p.confirm); flag("force", p.force);
      const cleanupDirs: string[] = [];
      let result: any;
      try {
        if (p.cards) add("cards-file", jsonFile(p.cards, cleanupDirs));
        if (p.questions) add("questions-file", jsonFile(p.questions, cleanupDirs));
        if (p.answers) add("answers-file", jsonFile(p.answers, cleanupDirs));
        result = run(args);
      } finally {
        for (const d of cleanupDirs) {
          try { fs.rmSync(d, { recursive: true, force: true }); } catch {}
        }
      }
      if (p.action === "draft_add" && result?.ok === true) {
        draftAddedThisTurn = true;
      }
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], details: result };
    },
  });

  // ---- Lệnh người dùng -------------------------------------------------
  pi.registerCommand("radar", {
    description: "Tạo Dashboard Forgetting Radar (HTML) và hiện tóm tắt",
    handler: async (_args: string, ctx: any) => {
      const r = run(["dashboard"]);
      if (!r.ok) { ctx.ui.notify("Dashboard lỗi: " + r.error, "error"); return; }
      const d = r.data;
      ctx.ui.notify(`Thẻ: ${d.total} · Đến hạn: ${d.due} · Đã ôn hôm nay: ${d.reviewed_today} · File: ${r.html_path}`, "info");
    },
  });

  pi.registerCommand("surprise", {
    description: "Surprise Quiz: /surprise on|off|status|mandatory|notify",
    handler: async (args: string, ctx: any) => {
      const a = args.trim().toLowerCase();
      if (a === "on" || a === "off") {
        const r = run(["settings_set", "--key", "surprise_quiz_enabled", "--value", a]);
        ctx.ui.notify(r.ok ? `Surprise Quiz: ${a === "on" ? "BẬT" : "TẮT"}` : "Lỗi: " + r.error, r.ok ? "success" : "error");
      } else if (a === "mandatory" || a === "notify") {
        const r = run(["settings_set", "--key", "surprise_mode", "--value", a]);
        ctx.ui.notify(r.ok ? `Chế độ: ${a === "mandatory" ? "bắt buộc (làm sau 30 phút)" : "thông báo trước"}` : "Lỗi: " + r.error, r.ok ? "success" : "error");
      } else {
        const s = run(["settings"]).settings || {};
        ctx.ui.notify(`Surprise Quiz: ${s.surprise_quiz_enabled === "1" ? "BẬT" : "TẮT"} · chế độ ${s.surprise_mode} · tối đa ${s.daily_max}/ngày`, "info");
      }
    },
  });

  // ---- Hướng dẫn model theo chế độ (Ôn tập FSRS / Tạo nháp Flashcard) --
  pi.on("input", async (event: any) => {
    const text = String(event?.text ?? "").trim();
    const norm = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase();
    sourceReadThisTurn = false;
    draftAddedThisTurn = false;
    radarReviewTurn =
      (/^\s*\[Forgetting Radar\]/i.test(text) && !/quiz dot xuat|surprise_quiz/i.test(norm)) ||
      /\b(on tap|on lai|on|review)\s+(cac\s+)?(the|flashcard)\b|\b(the fsrs|the den han|the sap den han|flashcard den han)\b/.test(norm);
    flashcardDraftTurn =
      !radarReviewTurn && (
        /\bai-flashcards\b/.test(norm) ||
        (/\b(tao|lam|sinh|de xuat|rut|trich|bien|soan)\b/.test(norm) && /\b(flashcard|flashcards|the ghi nho|the on|the hoc|the fsrs|the)\b/.test(norm))
      );
    return { action: "continue" };
  });

  pi.on("before_agent_start", async (event: any, ctx: any) => {
    if (!radarReviewTurn && !flashcardDraftTurn) return undefined;
    const isReview = radarReviewTurn;
    const isDraft = flashcardDraftTurn;
    radarReviewTurn = false;
    const basePrompt = event?.systemPrompt ?? ctx?.getSystemPrompt?.() ?? "";
    if (isReview) {
      const instruction = [
        "\n\n<FORGETTING_RADAR_REVIEW_MODE>",
        "The learner wants to review their due FSRS flashcards stored in Forgetting Radar.",
        "1. FIRST call `forgetting_radar` with `action: \"due\"` to fetch the actual due cards from SQLite.",
        "2. Review ONLY the actual content (`prompt` / `answer`) of those due cards, one card at a time. NEVER ask general/meta questions about what FSRS or Spaced Repetition is, and do NOT run a new-topic Probe or call `learner_topic`.",
        "3. If there are no due cards, say so clearly and optionally suggest checking `action: \"plan\"` or `action: \"list\"`.",
        "4. After the learner answers each card, compare with the stored answer and record the result using `forgetting_radar` with `action: \"review\"` (`itemId`, `rating` 1-4, `confidence`, `correct`).",
        "</FORGETTING_RADAR_REVIEW_MODE>",
      ].join("\n");
      return { systemPrompt: basePrompt.includes("<FORGETTING_RADAR_REVIEW_MODE>") ? basePrompt : `${basePrompt}${instruction}` };
    }
    if (isDraft) {
      const draftInstruction = [
        "\n\n<AI_FLASHCARD_DRAFT_ONLY_MODE>",
        "The learner is asking you to create flashcards (from a document or lesson).",
        "STRICT RULES (enforced by tool guards):",
        "1. You MUST save all proposed cards as DRAFTS in a single call to `forgetting_radar` with `action: \"draft_add\"` and the `cards` array (include `source_id` and `chunk_ordinal` when reading from a source).",
        "2. NEVER call `action: \"add\"` — it is blocked for AI-generated cards.",
        "3. NEVER call `action: \"draft_approve\"` in the same turn. Wait for the learner to review and approve drafts in 'Flashcards -> Nháp AI chờ duyệt' or in a subsequent reply.",
        "4. After `draft_add` succeeds, list the drafted cards and inform the learner they are waiting in 'Flashcards -> Nháp AI chờ duyệt' for approval. Do NOT say they are already saved into active FSRS memory.",
        "</AI_FLASHCARD_DRAFT_ONLY_MODE>",
      ].join("\n");
      return { systemPrompt: basePrompt.includes("<AI_FLASHCARD_DRAFT_ONLY_MODE>") ? basePrompt : `${basePrompt}${draftInstruction}` };
    }
    return undefined;
  });

  // ---- Kiểm tra nền trong lúc Pi đang mở -------------------------------
  // Lưu ý: Pi chỉ nhận được nhắc khi đang chạy. Để nhắc khi đóng Pi, chạy `forgetting_radar.py daemon` (xem INTEGRATION).
  const announced = new Set<number>();
  let timer: any = null;
  const tick = (ctx: any) => {
    const r = run(["notify_check"]);
    if (!r.ok) return;
    for (const n of r.actionable || []) {
      if (announced.has(n.id) && n.status !== "rescheduled") continue;
      announced.add(n.id);
      ctx.ui.notify(`${n.title}: ${n.message}`, "info");
      if (n.kind === "surprise_quiz" && typeof (pi as any).sendUserMessage === "function" && (typeof ctx.isIdle !== "function" || ctx.isIdle())) {
        (pi as any).sendUserMessage(
          `[Forgetting Radar] Quiz đột xuất #${n.id} (chế độ ${n.mode}) đang chờ. Hãy theo skill surprise-quiz: ` +
          (n.mode === "mandatory"
            ? "yêu cầu người học làm ngay hoặc chọn 'Làm sau 30 phút' (notif_respond)."
            : "hỏi người học chọn Làm ngay / Để sau / Bỏ qua / Dời lịch, rồi gọi notif_respond."));
      }
    }
  };
  pi.on("session_start", async (_event: any, ctx: any) => {
    tick(ctx);
    if (timer) clearInterval(timer);
    timer = setInterval(() => { try { tick(ctx); } catch {} }, 60_000);
    if (timer?.unref) timer.unref();
  });
  try { (pi as any).on("session_shutdown", async () => { if (timer) clearInterval(timer); }); } catch {}
}
