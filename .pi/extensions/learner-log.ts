/**
 * learner-log — hồ sơ người học theo chủ đề + log theo buổi + Learning History.
 *
 * Ba thư mục dữ liệu, nằm trong thư mục .pi của dự án:
 *
 *   .pi/Hồ sơ người học/<môn>_<chủ_đề>.json   Hồ sơ: trạng thái từng nút kiến thức (code tự tính)
 *   .pi/log_even/<môn>_<chủ_đề>/buoi_N.jsonl  Log sự kiện từng buổi (Answer/Time/Interaction/Method). Chỉ giữ 5 buổi gần nhất.
 *   .pi/Learning History/<môn>_<chủ_đề>.json  Lịch sử: tóm tắt từng buổi, sổ phương pháp, kiểm tra trễ. Giữ lâu dài.
 *
 * Mỗi chủ đề có bộ file riêng (ví dụ toan_phuong_trinh_bac1, toan_hang_dang_thuc).
 *
 * Luồng:
 *   - Mô hình gọi tool `learner_topic` đầu buổi → nhận hồ sơ đã lưu (hoặc "chưa có hồ sơ").
 *   - Mỗi câu quiz có gắn metadata (node, itemId, itemType, difficulty, help, method) → tự cập nhật hồ sơ,
 *     kết quả quiz trả thêm trạng thái mới của nút cho mô hình.
 *   - Quay lại chat cũ (resume): buổi mới tự mở, hồ sơ được chèn vào ngữ cảnh ở tin nhắn kế tiếp.
 *
 * Trạng thái nút được TÍNH BẰNG CODE từ các lần trả lời (attempts), theo ngưỡng ở skill diagnose và
 * adaptive-method. Mọi ngưỡng là giả thuyết khởi đầu (xem hằng số T bên dưới). Muốn chỉnh tay một nút:
 * sửa trường "override" trong file hồ sơ (chac | mot_phan | ngo_nhan | chua_biet).
 *
 * TỰ ĐỘNG HOÁ (v2):
 *   - Người dùng nói "dạy tôi / chỉ tôi / hướng dẫn / nghiên cứu / tìm hiểu …" → tự động vào Probe gate,
 *     chặn mọi tool ngoài luồng chẩn đoán, buộc model hỏi quiz kiến thức TIÊN QUYẾT (không phải bài đích).
 *   - Kết thúc Probe (đủ 8 câu hoặc dừng sớm 2 "I don't know") → tự in HỒ SƠ ra màn hình + đưa vào context,
 *     chỉ dẫn model chuyển sang Plan.
 *   - Cuối buổi (người dùng nói "dừng", hoặc model nói "học đến đây thôi") → tự in HỒ SƠ CUỐI + xác nhận đã lưu.
 *
 * Commands:
 *   /hoc <môn> | <chủ đề>   Chọn chủ đề cho phiên này (không tham số: liệt kê hồ sơ đã có).
 *   /hoso                    Xem hồ sơ của chủ đề đang chọn.
 *   /learner-status          Xem extension đang ghi vào đâu + trạng thái Probe gate.
 */

import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Type } from "@sinclair/typebox";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

// ─── Cấu hình ───────────────────────────────────────────────────────────────

const DIR_PROFILE = "Hồ sơ người học";
const DIR_LOG = "log_even";
const DIR_HISTORY = "Learning History";
const DIR_DATA = "data";
const UNICODE_SPACES = /[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g;

const KEEP_BUOI = 5; // chỉ giữ log của 5 buổi gần nhất cho mỗi chủ đề
const MAX_ATTEMPTS_PER_NODE = 30;
const MAX_SESSIONS_IN_HISTORY = 100;
const MAX_LATE_CHECKS = 50;
const MAX_NOTES = 20;
const LOG_USER_TEXT = false; // mặc định không lưu nguyên văn tin nhắn để giảm dữ liệu cá nhân

// Ngưỡng — giả thuyết khởi đầu của nhóm, không phải kết luận khoa học.
const T = {
	SOLID_INDEPENDENT_CORRECT: 2, // "chắc": từ 2 câu độc lập đúng, không gợi ý
	MISCONCEPTION_ITEMS: 2, // "ngộ nhận": cùng nhãn lỗi ở từ 2 câu khác nhau
	MISCONCEPTION_WINDOW: 8, // chỉ xét 8 lần trả lời gần nhất
	MISCONCEPTION_CLEAR_CORRECT: 2, // gỡ ngộ nhận: sau lần chọn cuối có từ 2 câu độc lập đúng
	HELP_STREAK: 3, // cần gợi ý từ bậc HELP_LEVEL ở 3 câu liên tiếp
	HELP_LEVEL: 2,
	EASY_STREAK: 3, // dưới sức: 3 câu đúng liên tiếp, không gợi ý, không có câu "trên biên"
	SLOW_FACTOR: 2, // chậm bất thường: > 2 lần trung vị của chính người đó
	SLOW_BASELINE_MIN: 3,
	CONFIDENCE_MID_ITEMS: 2, // độ chắc ước lượng: theo số câu độc lập
	CONFIDENCE_HIGH_ITEMS: 4,
};

// ─── Kiểu dữ liệu ───────────────────────────────────────────────────────────

type NodeStateName = "chua_do" | "chua_biet" | "mot_phan" | "ngo_nhan" | "chac";
type Confidence = "thap" | "vua" | "cao";
type LearnerConfidence = "doan" | "hoi_nho" | "chac_chan";

interface Attempt {
	t: number; // epoch ms
	n: number | null; // số buổi
	item: string;
	type?: string;
	diff?: string;
	help: number;
	method?: string;
	ok: boolean;
	dk: boolean; // "I don't know"
	conf?: LearnerConfidence; // độ tự tin người học tự chọn trên thẻ quiz (Đoán / Hơi nhớ / Chắc chắn)
	wrong: string[]; // nhãn lỗi của các đáp án sai đã chọn ("khong_nhan" nếu không có nhãn)
	late?: boolean;
	ms?: number; // thời gian từ lúc hiện câu đến lúc chọn
}

interface NodeRecord {
	attempts: Attempt[];
	state: NodeStateName;
	misconception?: string;
	flags: string[];
	confidence: Confidence;
	applyLevel?: string;
	helpNeeded: number;
	override?: NodeStateName; // chỉnh tay
	updatedAt: number;
}

interface Profile {
	version: 1;
	key: string;
	subject: string;
	topic: string;
	createdAt: number;
	updatedAt: number;
	context: { goal?: string; timeBudget?: string; notes: string[] };
	nodes: Record<string, NodeRecord>;
}

interface SessionSummary {
	n: number;
	startedAt: number;
	endedAt?: number;
	quizzes: number;
	probeQuestions?: number;
	probeTypes?: string[];
	correct: number;
	dontKnow: number;
	luckyGuesses?: number; // số câu đúng nhưng tự chọn "Đoán"
	overconfidentErrors?: number; // số câu sai nhưng tự chọn "Chắc chắn"
	nodes: string[];
}

interface MethodEntry {
	node: string;
	method: string;
	tried: number;
	success: number;
	fail: number;
	last?: "start" | "success" | "fail";
	lastAt?: number;
	dimension?: string;
	quizN: number; // số câu quiz không gợi ý gắn với phương pháp này
	quizOk: number;
}

interface History {
	version: 1;
	key: string;
	subject: string;
	topic: string;
	sessions: SessionSummary[];
	methods: Record<string, MethodEntry>;
	lateChecks: { t: number; n: number | null; node: string; item: string; ok: boolean }[];
}

interface Current {
	key: string;
	subject: string;
	topic: string;
	buoi: number | null; // null: buổi chưa mở (mở lười khi có sự kiện đầu tiên)
}

const STATE_LABEL: Record<NodeStateName, string> = {
	chua_do: "CHƯA DÒ",
	chua_biet: "CHƯA BIẾT",
	mot_phan: "MỘT PHẦN",
	ngo_nhan: "NGỘ NHẬN",
	chac: "CHẮC",
};
const CONF_LABEL: Record<Confidence, string> = { thap: "thấp", vua: "vừa", cao: "cao" };
const LEARNER_CONF_LABEL: Record<LearnerConfidence, string> = { doan: "Đoán", hoi_nho: "Hơi nhớ", chac_chan: "Chắc chắn" };
const APPLY_RANK: Record<string, number> = { mau: 1, bien_doi: 2, chuyen_giao: 3 };
const NO_LABEL = "khong_nhan";

function normalizeLearnerConfidence(raw: unknown): LearnerConfidence | undefined {
	const v = String(raw ?? "").trim().toLowerCase();
	if (v === "doan" || v === "guess" || v === "low") return "doan";
	if (v === "hoi_nho" || v === "unsure" || v === "medium") return "hoi_nho";
	if (v === "chac_chan" || v === "sure" || v === "high" || v === "certain") return "chac_chan";
	return undefined;
}

function calibrationOf(ok: boolean, dk: boolean, conf?: LearnerConfidence): string | null {
	if (dk || !conf) return null;
	if (ok) return conf === "doan" ? "dung_do_doan" : conf === "chac_chan" ? "dung_chac_chan" : "dung_hoi_nho";
	return conf === "chac_chan" ? "sai_nhung_tu_tin" : conf === "doan" ? "sai_do_doan" : "sai_hoi_nho";
}

// ─── Tiện ích ───────────────────────────────────────────────────────────────

function slug(s: string): string {
	return s
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/đ/g, "d")
		.replace(/Đ/g, "d")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_")
		.replace(/^_+|_+$/g, "")
		.slice(0, 60);
}

function labelOf(value: unknown): string {
	const v = String(value ?? "");
	return /^[A-Za-z0-9_.\-]{1,60}$/.test(v) ? v : NO_LABEL;
}

function pad(n: number): string {
	return String(n).padStart(2, "0");
}
function fmt(ms: number): string {
	const d = new Date(ms);
	return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function median(xs: number[]): number {
	const s = [...xs].sort((a, b) => a - b);
	const m = Math.floor(s.length / 2);
	return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function findPiDir(cwd: string): string {
	const envStateDir = process.env.PI_LEARN_STATE_DIR?.trim();
	if (envStateDir) {
		return path.resolve(envStateDir);
	}
	const start = path.resolve(cwd);
	if (path.basename(start).toLowerCase() === ".pi") return start;

	// Ưu tiên .pi ngay tại working directory để không vô tình ghi dữ liệu
	// của project vào .pi cá nhân ở thư mục home (một ancestor xa hơn).
	const localPi = path.join(start, ".pi");
	try {
		if (fs.statSync(localPi).isDirectory()) return localPi;
	} catch { /* chưa có .pi tại cwd */ }

	// Nếu cwd nằm trong Git project, dùng .pi ở project root (kể cả khi
	// thư mục đó chưa tồn tại); không lấy .pi toàn cục của user làm nơi lưu.
	let dir = start;
	for (;;) {
		try {
			if (fs.statSync(path.join(dir, ".git")).isDirectory() || fs.existsSync(path.join(dir, ".git"))) {
				return path.join(dir, ".pi");
			}
		} catch { /* tiếp tục đi lên */ }
		const parent = path.dirname(dir);
		if (parent === dir) break;
		dir = parent;
	}

	// Fallback tương thích: tìm .pi gần nhất ở ancestor; nếu không có thì
	// tạo .pi trong cwd. /learner-status cho biết chính xác đường dẫn đang dùng.
	dir = start;
	for (;;) {
		const candidate = path.join(dir, ".pi");
		try {
			if (fs.statSync(candidate).isDirectory()) return candidate;
		} catch { /* chưa có */ }
		const parent = path.dirname(dir);
		if (parent === dir) break;
		dir = parent;
	}
	return localPi;
}

function readJson<T>(file: string): T | null {
	try {
		return JSON.parse(fs.readFileSync(file, "utf-8")) as T;
	} catch {
		return null;
	}
}

function writeJson(file: string, data: unknown): void {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	const tmp = `${file}.tmp`;
	fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", "utf-8");
	fs.renameSync(tmp, file);
}

// ─── Tính trạng thái nút từ các lần trả lời ─────────────────────────────────

function derive(rec: NodeRecord): void {
	const A = rec.attempts;
	const flags: string[] = [];
	rec.misconception = undefined;
	rec.updatedAt = A.length ? A[A.length - 1].t : rec.updatedAt;

	if (A.length === 0) {
		rec.state = "chua_do";
		rec.flags = [];
		rec.confidence = "thap";
		rec.helpNeeded = 0;
		rec.applyLevel = undefined;
		return;
	}

	// Độ chắc của ước lượng: số câu độc lập đã gặp.
	const itemSet = new Set(A.map((a) => a.item));
	rec.confidence =
		itemSet.size >= T.CONFIDENCE_HIGH_ITEMS ? "cao" : itemSet.size >= T.CONFIDENCE_MID_ITEMS ? "vua" : "thap";

	// Ngộ nhận: cùng một nhãn lỗi ở từ 2 câu khác nhau (trong cửa sổ gần nhất),
	// trừ khi sau lần chọn cuối đã có từ 2 câu độc lập đúng.
	const base = Math.max(0, A.length - T.MISCONCEPTION_WINDOW);
	const byLabel = new Map<string, { items: Set<string>; lastIdx: number }>();
	for (let i = base; i < A.length; i++) {
		for (const l of A[i].wrong) {
			if (l === NO_LABEL) continue;
			const e = byLabel.get(l) ?? { items: new Set<string>(), lastIdx: -1 };
			e.items.add(A[i].item);
			e.lastIdx = i;
			byLabel.set(l, e);
		}
	}
	let active: { label: string; items: number; lastIdx: number } | null = null;
	for (const [label, e] of byLabel) {
		if (e.items.size < T.MISCONCEPTION_ITEMS) continue;
		// Đúng do đoán (conf === "doan") không đủ làm bằng chứng gỡ ngộ nhận.
		const after = A.slice(e.lastIdx + 1).filter((a) => a.ok && a.help === 0 && a.conf !== "doan");
		if (new Set(after.map((a) => a.item)).size >= T.MISCONCEPTION_CLEAR_CORRECT) continue;
		if (!active || e.items.size > active.items || (e.items.size === active.items && e.lastIdx > active.lastIdx)) {
			active = { label, items: e.items.size, lastIdx: e.lastIdx };
		}
	}

	// Câu đúng độc lập (không gợi ý, không phải đoán), mỗi câu tính một lần (lần gần nhất).
	const latestPerItem = new Map<string, Attempt>();
	for (const a of A) latestPerItem.set(a.item, a);
	const corr = [...latestPerItem.values()].filter((a) => a.ok && a.help === 0 && a.conf !== "doan");
	const typed = corr.filter((a) => a.type);
	// Chỉ công nhận CHẮC khi mọi câu đúng độc lập đều có metadata dạng câu
	// và có ít nhất hai dạng khác nhau. Thiếu metadata không được xem là đa dạng.
	const hasDifferentTypes =
		typed.length === corr.length && new Set(typed.map((a) => a.type)).size >= 2;
	const solidEnough = corr.length >= T.SOLID_INDEPENDENT_CORRECT && hasDifferentTypes;
	const sameTypeOnly = corr.length >= T.SOLID_INDEPENDENT_CORRECT && !hasDifferentTypes;

	const last = A[A.length - 1];
	if (active) {
		rec.state = "ngo_nhan";
		rec.misconception = active.label;
	} else if (solidEnough) {
		if (last.ok) {
			rec.state = "chac";
		} else if (
			!last.dk &&
			last.conf !== "chac_chan" &&
			last.wrong.every((l) => l === NO_LABEL || A.slice(0, -1).every((a) => !a.wrong.includes(l)))
		) {
			// Sai một lần (không phải sai tự tin cao), nhãn lỗi không lặp, các câu trước đều đúng → nghi bất cẩn, chờ câu tương đương.
			rec.state = "chac";
			flags.push("nghi_bat_can");
		} else {
			rec.state = "mot_phan";
		}
	} else if (A.some((a) => a.ok)) {
		rec.state = "mot_phan";
		if (corr.length >= T.SOLID_INDEPENDENT_CORRECT && sameTypeOnly) flags.push("can_cau_khac_dang");
	} else {
		rec.state = "chua_biet";
	}

	// Cờ tín hiệu (xem skill adaptive-method) + tín hiệu Thang độ tự tin (Confidence Meter).
	const lastN = (k: number) => A.slice(-k);
	if (
		(last.ok && last.conf === "doan") ||
		(rec.state !== "chac" && [...latestPerItem.values()].some((a) => a.ok && a.conf === "doan"))
	) {
		flags.push("dung_do_doan");
	}
	let lastOverconfIdx = -1;
	for (let i = base; i < A.length; i++) {
		if (!A[i].dk && !A[i].ok && A[i].conf === "chac_chan") lastOverconfIdx = i;
	}
	if (lastOverconfIdx >= 0) {
		const clearedAfter = A.slice(lastOverconfIdx + 1).filter((a) => a.ok && a.help === 0 && a.conf !== "doan");
		if (new Set(clearedAfter.map((a) => a.item)).size < T.MISCONCEPTION_CLEAR_CORRECT) {
			flags.push("sai_nhung_tu_tin");
		}
	}
	if (A.length >= T.HELP_STREAK && lastN(T.HELP_STREAK).every((a) => a.help >= T.HELP_LEVEL)) flags.push("can_goi_y_lien_tuc");
	const recent = lastN(6);
	for (let i = 0; i < recent.length; i++) {
		if (recent[i].ok && recent[i].help > 0 && recent.slice(i + 1).some((a) => !a.ok && a.help === 0)) {
			flags.push("phu_thuoc_goi_y");
			break;
		}
	}
	if (
		A.length >= T.EASY_STREAK &&
		lastN(T.EASY_STREAK).every((a) => a.ok && a.help === 0 && a.diff !== "tren" && a.conf !== "doan")
	) {
		flags.push("duoi_suc");
	}
	if (last.late && !last.ok) flags.push("quen_sau_kiem_tra_tre");
	if (A.length >= 2 && lastN(2).every((a) => a.dk)) flags.push("khong_biet_lien_tiep");
	if (last.ms !== undefined) {
		const baseline = A.slice(0, -1)
			.filter((a) => a.ms !== undefined && (last.diff === undefined || a.diff === last.diff))
			.map((a) => a.ms as number);
		if (baseline.length >= T.SLOW_BASELINE_MIN && last.ms > T.SLOW_FACTOR * median(baseline)) flags.push("cham_bat_thuong");
	}

	rec.helpNeeded = Math.max(...lastN(3).map((a) => a.help));
	const ranks = corr.map((a) => (a.type ? APPLY_RANK[a.type] ?? 0 : 0)).filter((r) => r > 0);
	rec.applyLevel = ranks.length ? Object.keys(APPLY_RANK).find((k) => APPLY_RANK[k] === Math.max(...ranks)) : undefined;

	if (rec.override) {
		rec.state = rec.override;
		flags.push("chinh_tay");
	}
	rec.flags = flags;
}

function emptyNode(): NodeRecord {
	return { attempts: [], state: "chua_do", flags: [], confidence: "thap", helpNeeded: 0, updatedAt: 0 };
}

// ─── Hiển thị hồ sơ ─────────────────────────────────────────────────────────

function nodeLine(name: string, r: NodeRecord): string {
	let s = `- ${name}: ${STATE_LABEL[r.state]}`;
	if (r.misconception) s += ` "${r.misconception}"`;
	s += ` (độ chắc ${CONF_LABEL[r.confidence]}, ${new Set(r.attempts.map((a) => a.item)).size} câu)`;
	if (r.applyLevel) s += ` · vận dụng: ${r.applyLevel}`;
	s += ` · hỗ trợ cần: ${r.helpNeeded}`;
	if (r.flags.length) s += ` · cờ: ${r.flags.join(", ")}`;
	return s;
}

function methodLine(m: MethodEntry): string {
	const used =
		m.tried || m.success || m.fail
			? `dùng ${m.tried} lần, thành công ${m.success}, thất bại ${m.fail}`
			: "chưa ghi Method Log";
	const quiz = m.quizN ? `quiz không gợi ý đúng ${m.quizOk}/${m.quizN}` : "";
	return `${m.method}: ${[used, quiz].filter(Boolean).join("; ")}`;
}

function renderSummary(
	cur: Current,
	profile: Profile | null,
	history: History | null,
	nextBuoi: number,
	similarKeys: string[],
): string {
	const L: string[] = [];
	const title = `${cur.subject} / ${cur.topic}`;
	if (!profile && (!history || history.sessions.length === 0)) {
		L.push(`CHƯA CÓ HỒ SƠ cho "${title}" (key: ${cur.key}).`);
		L.push("Đây là lần đầu với chủ đề này: chẩn đoán từ đầu (skill diagnose). Mỗi câu quiz có gắn node sẽ tự lưu vào hồ sơ.");
		if (similarKeys.length) {
			L.push(`Hồ sơ đã có cùng môn: ${similarKeys.join(", ")}. Nếu đúng là cùng chủ đề với một trong số này, gọi lại learner_topic với key tương ứng.`);
		}
		return L.join("\n");
	}

	L.push(`HỒ SƠ NGƯỜI HỌC — ${title} (key: ${cur.key})`);
	const sessions = history?.sessions ?? [];
	const cutoff = cur.buoi ?? nextBuoi;
	L.push(
		`Đã học ${sessions.filter((s) => s.n < cutoff).length} buổi trước · buổi này: buổi ${cutoff}` +
			(profile ? ` · cập nhật hồ sơ: ${fmt(profile.updatedAt)}` : ""),
	);

	const ctx = profile?.context;
	if (ctx && (ctx.goal || ctx.timeBudget || ctx.notes.length)) {
		L.push("");
		L.push("Mục tiêu và bối cảnh:");
		if (ctx.goal) L.push(`- Mục tiêu: ${ctx.goal}`);
		if (ctx.timeBudget) L.push(`- Thời gian: ${ctx.timeBudget}`);
		for (const n of ctx.notes.slice(-5)) L.push(`- Ghi chú: ${n}`);
	}

	const nodes = Object.entries(profile?.nodes ?? {});
	if (nodes.length) {
		L.push("");
		L.push("Trạng thái từng nút (code tự tính từ kết quả quiz; ngưỡng là giả thuyết khởi đầu):");
		for (const [name, r] of nodes) L.push(nodeLine(name, r));
	}

	const methods = Object.values(history?.methods ?? {});
	if (methods.length) {
		L.push("");
		L.push("Phương pháp đã thử (Learning History):");
		for (const m of methods) L.push(`- ${m.node} · ${methodLine(m)}`);
	}

	const recent = sessions.filter((s) => s.n < cutoff).slice(-3);
	if (recent.length) {
		L.push("");
		L.push("Các buổi gần đây:");
		for (const s of recent) {
			L.push(`- Buổi ${s.n} (${fmt(s.startedAt)}): ${s.quizzes} câu, đúng ${s.correct}, "không biết" ${s.dontKnow}; nút: ${s.nodes.join(", ") || "—"}`);
		}
	}

	const due = nodes
		.filter(([, r]) => (r.state === "chac" || r.state === "mot_phan") && r.attempts.length)
		.filter(([, r]) => {
			const lastAt = r.attempts[r.attempts.length - 1];
			return (lastAt.n ?? 0) < cutoff && !lastAt.late;
		})
		.map(([name]) => name);

	L.push("");
	L.push("Cách dùng hồ sơ này:");
	L.push("- Bắt đầu dò từ ranh giới đã lưu: nút CHẮC làm sàn, nút NGỘ NHẬN / MỘT PHẦN / CHƯA BIẾT là nơi cần dò và dạy; không dò lại từ giữa.");
	if (due.length) L.push(`- Nút cách buổi trước, nên kiểm tra trễ (quiz với late: true): ${due.join(", ")}.`);
	L.push("- Hồ sơ chỉ là ước lượng từ các câu đã có. Nút độ chắc thấp cần thêm câu độc lập trước khi tin.");
	return L.join("\n");
}

// ─── Extension ──────────────────────────────────────────────────────────────

export default function learnerLog(pi: ExtensionAPI) {
	let root: string | null = null; // thư mục .pi
	let cur: Current | null = null;
	let pendingInject = false;
	let preBuffer: Record<string, unknown>[] = []; // sự kiện trước khi buổi được mở
	let uiCtx: any = null;

	// TỰ ĐỘNG HOÁ: hai cờ để in hồ sơ ra màn hình mà người dùng không cần nhắc.
	let probeJustCompleted = false; // Probe vừa xong (8/8 hoặc dừng sớm) → in hồ sơ ở turn_end
	let endRequested = false; // Người học / model báo kết thúc → in hồ sơ cuối ở turn_end
	// Step 2: người học yêu cầu tổng kết (/tongket hoặc câu kết thúc) → lượt kế tiếp nhận bằng chứng thật của buổi học.
	let summaryPending = false;
	let lastFinalSig: string | null = null; // chữ ký hồ sơ cuối buổi đã in, để không in lặp cùng một sự kiện
	let lastProbeSig: string | null = null; // chữ ký hồ sơ sau Probe đã in, để không in lặp cùng một sự kiện Probe

	// Probe gate: mọi yêu cầu học mới mặc định phải hoàn thành 8 câu chẩn đoán
	// kiến thức tiên quyết trước khi được chuyển sang giảng bài.
	let probeGate: { active: boolean; count: number; countAtTurnStart: number; misses: number; dontKnowStreak: number; source: string } | null = null;
	let probeQuizCallsThisTurn = 0;
	// Step 2: tra cứu chỉ-đọc trong Probe (không phải câu Probe, không tính là "trượt lượt").
	let probeReadsThisTurn = 0;
	const probeReadTotals = new WeakMap<object, number>();
	const PROBE_READ_ONLY_RADAR_ACTIONS = new Set(["sources", "source_read", "search"]); // KHÔNG gồm ingest (ghi dữ liệu)
	const PROBE_MAX_READS = 12;
	const PROBE_TARGET = 8;
	const PROBE_MAX_MISSES = 3;

	// Plan & Teach stage guard: ép cả model nhẹ (như flash-lite) đi đúng luồng
	// Probe -> Plan (chờ duyệt) -> Teach (bắt buộc viết bài giảng ra text trước khi gọi quiz) -> Tổng kết.
	type LearningStage = "idle" | "probe" | "plan_pending" | "plan_awaiting_approval" | "teach";
	let learningStage: LearningStage = "idle";
	let teachTextChars = 0;
	let lastPracticeNode: string | null = null;
	let lastPracticeOk: boolean | null = null;
	let teachGuardBlocks = 0;
	const PLAN_MIN_TEXT_CHARS = 100;
	const TEACH_MIN_TEXT_CHARS = 120;
	const TEACH_GUARD_MAX_BLOCKS = 3;

	function resetTeachState(stage: LearningStage = "idle"): void {
		learningStage = stage;
		teachTextChars = 0;
		lastPracticeNode = null;
		lastPracticeOk = null;
		teachGuardBlocks = 0;
	}

	function extractPlainText(content: unknown): string {
		if (typeof content === "string") return content;
		if (Array.isArray(content)) {
			return content
				.filter((c: any) => c && c.type === "text" && typeof c.text === "string")
				.map((c: any) => c.text)
				.join("\n");
		}
		return "";
	}

	function restoreTeachStateFromEntries(entries: any[]): void {
		resetTeachState("teach");
		let stage: LearningStage = "teach";
		let chars = 0;
		let lastNode: string | null = null;
		let lastOk: boolean | null = null;
		for (const entry of entries) {
			if (!entry || typeof entry !== "object") continue;
			if (entry.type === "custom_message" && entry.customType === "learner-profile-after-probe") {
				stage = "plan_pending";
				chars = 0;
				lastNode = null;
				lastOk = null;
				continue;
			}
			if (entry.type !== "message" || !entry.message) continue;
			const msg = entry.message;
			if (msg.role === "user") {
				const text = extractPlainText(msg.content);
				if (!text.trim()) continue;
				if (stage === "plan_awaiting_approval" || stage === "plan_pending") {
					stage = "teach";
					chars = 0;
				}
			} else if (msg.role === "assistant") {
				const text = extractPlainText(msg.content);
				const cleanLen = text.replace(/\s+/g, " ").trim().length;
				const contentArr = Array.isArray(msg.content) ? msg.content : [];
				const hasToolCalls = contentArr.some((c: any) => c?.type === "toolCall");
				const hasMethodCall = contentArr.some((c: any) => c?.type === "toolCall" && c?.name === "learner_method");
				if (hasMethodCall && (stage === "plan_pending" || stage === "plan_awaiting_approval")) {
					stage = "teach";
					chars = 0;
				}
				if (stage === "plan_pending" && !hasToolCalls && cleanLen >= PLAN_MIN_TEXT_CHARS) {
					stage = "plan_awaiting_approval";
				} else if (stage === "teach" && cleanLen > 0) {
					chars += cleanLen;
				}
				if (text && isTeachConcluded(normalizeIntentText(text))) {
					stage = "idle";
					chars = 0;
					lastNode = null;
					lastOk = null;
				}
			} else if (msg.role === "toolResult" && msg.toolName === "quiz" && !msg.isError) {
				const d = msg.details;
				if (!d || d.status !== "answered") continue;
				const phase = String(d.meta?.phase ?? "").trim();
				if (phase === "probe") continue;
				stage = "teach";
				const rawNode = String(d.meta?.node ?? "").trim();
				if (rawNode) lastNode = slug(rawNode);
				lastOk = d.dontKnow !== true && d.correct === true;
				chars = 0;
			}
		}
		learningStage = stage;
		teachTextChars = chars;
		lastPracticeNode = lastNode;
		lastPracticeOk = lastOk;
		teachGuardBlocks = 0;
	}

	function normalizeIntentText(value: string): string {
		return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase();
	}

	// Không bật Probe gate cho luồng ôn thẻ Forgetting Radar, quiz đột xuất, nghiên cứu/trực quan hóa hoặc các skill kiểm tra/thẻ nhớ.
	function isNonProbeWorkflow(raw: string, norm: string): boolean {
		if (/^\s*\[Forgetting Radar\]/i.test(raw)) return true;
		if (/^\s*\/(?:radar|surprise|tongket)\b/i.test(raw)) return true;
		if (/^\s*\/skill:(?:forgetting-radar|surprise-quiz|ai-flashcards|ai-test-generator|knowledge-check|researcher|visualize|tong-hop-kien-thuc)\b/i.test(raw)) return true;
		if (/<skill\b[^>]*\bname="(?:forgetting-radar|surprise-quiz|ai-flashcards|ai-test-generator|knowledge-check|researcher|visualize|tong-hop-kien-thuc)"/i.test(raw)) return true;
		return /\b(on tap|on lai|on|review)\s+(cac\s+)?(the|flashcard)\b|\b(the fsrs|the den han|the sap den han|flashcard den han|quiz dot xuat|surprise quiz)\b/.test(norm);
	}

	// SỬA: mở rộng regex để bắt "chỉ tôi", "chỉ giúp", "nghiên cứu", "explain"…
	function isLearningRequest(value: string): boolean {
		const t = normalizeIntentText(value);
		return /\b(day|hoc|on tap|on thi|on lai|giang|huong dan|giai thich|chi minh|chi anh|chi em|chi toi|chi giup|chi dum|hoc cach|tim hieu|nghien cuu|muon hoc|can hoc|teach me|learn about|explain|help me understand)\b/.test(t);
	}

	// NEW: nhận diện người dùng muốn chủ đề MỚI (để không Probe lại giữa bài).
	function isNewTopicRequest(t: string): boolean {
		return /(hoc ve|day.*ve|tim hieu ve|nghien cuu ve|hoc moi|chu de khac|bai moi|muon hoc|can hoc|teach me about|learn about)/.test(t);
	}

	// NEW: người dùng yêu cầu kết thúc buổi.
	function isEndRequest(t: string): boolean {
		return /(ket thuc buoi|ket thuc phien|dung hoc|dung buoi|tam dung|stop session|end session|stop learning|xong roi nghi|hoc den day|hoc xong|thoi hoc roi|tong ket (buoi|bai hoc|phien))/.test(t);
	}

	// NEW: model nói kết thúc bài.
	function isTeachConcluded(t: string): boolean {
		return /(hoc den day thoi|ket thuc buoi|tam dung buoi|bai hoc den day|chung ta dung o day|hoc xong roi|ket thuc phien|bai hoc hom nay den day|hoan thanh toan bo lo trinh|hoan thanh lo trinh|hoan thanh buoi hoc)/.test(t);
	}

	// NEW: kiểm tra chủ đề đã từng Probe chưa.
	function hasBeenProbed(key: string): boolean {
		const h = readJson<History>(historyPath(key));
		if (!h) return false;
		return h.sessions.some((s) => (s.probeQuestions ?? 0) > 0);
	}

	function explicitlySkipProbe(value: string): boolean {
		const t = normalizeIntentText(value);
		return /(khong can quiz|bo qua quiz|khong can kiem tra dau vao|giai thich thang|tra loi truc tiep|dung quiz|dung hoi nua|dung lai|tam dung|stop quiz|stop probing)/.test(t);
	}

	function probeInstructions(): string {
		return [
			"\n\n<MANDATORY_LEARNER_PROBE_GATE>",
			"This is a learning request. Do NOT teach, explain the target method, show formulas/solutions, or give a worked example yet.",
			"First call learner_topic for the inferred subject and exact topic (reuse the existing profile if appropriate). Then run an initial diagnostic Probe using the quiz tool, one question per call.",
			`Complete ${PROBE_TARGET} answered Probe questions by default before planning or teaching. Every quiz must have phase=probe and valid node, itemId, itemType metadata.`,
			"CRITICAL QUESTION DESIGN: diagnose the prerequisite knowledge needed to solve the target problem, not the target problem itself. Start from simple definitions, meanings, units, formula recognition/rearrangement, basic arithmetic or algebra, then single-object applications, then conceptual relationships between objects. Do not ask a full two-vehicle meeting/chasing calculation as an initial diagnostic question.",
			"Ask exactly ONE question at a time. Explain that this is a no-grade starting-point check and that 'I don't know' is acceptable. Adapt later prerequisite questions to earlier answers, but retain the 8-question target and cover distinct prerequisite nodes and question formats.",
			"Only after the Probe gate ends (8/8 or explicit early stop) may you summarize gaps, ask about the learner's goal, plan, and teach.",
			"READ-ONLY LOOKUP IS ALLOWED during the Probe: you may call `read` (a learner-provided file) and `forgetting_radar` with action sources/source_read/search to look up material the learner already imported, so your diagnostic questions fit it. These lookups are not Probe questions and do not count toward 8. Do NOT use forgetting_radar ingest/add/edit/delete/draft_* or any write action, and do not read the learner profile, history or log folders.",
			"GOAL QUESTION TIMING: do NOT call ask_user_question for the learner's goal DURING the Probe gate — it is blocked. After the extension reports Probe complete (or you receive a profile summary in the tool result), you may ask ONE ask_user_question about the goal if it is still unclear, then save it with learner_context, then present the Plan.",
			"Early stop is allowed if the learner explicitly asks to stop, or selects 'I don't know' on two consecutive Probe questions; in the latter case, record the remaining prerequisites as unassessed and begin teaching from the foundations. If the learner explicitly asks to skip the diagnostic, honor that request and record that the profile is unassessed.",
			"</MANDATORY_LEARNER_PROBE_GATE>",
		].join("\n");
	}

	function planInstructions(): string {
		return [
			"\n\n<MANDATORY_PLAN_STAGE>",
			"Probe is complete. You are now in the PLAN stage.",
			"1. If the learner's goal is still unclear, ask ONE question with ask_user_question, then save ONLY what the learner actually stated via learner_context (NEVER invent timeBudget or details the learner did not say).",
			"2. Present a clear learning Plan in visible Vietnamese Markdown text, including a small ```mermaid dependency graph.",
			"3. STOP and wait for the learner's approval (e.g. 'ok') before starting Phase 3 (Teach).",
			"Do NOT call quiz or learner_method yet during the Plan stage.",
			"</MANDATORY_PLAN_STAGE>",
		].join("\n");
	}

	function teachInstructions(): string {
		return [
			"\n\n<MANDATORY_TEACH_STAGE>",
			"You are now in the TEACH stage. Follow this exact loop for EVERY node in the Plan:",
			"1. Start the teaching strategy with learner_method (status: 'start').",
			"2. TEACH IN VISIBLE CHAT TEXT FIRST: Write the full explanation directly in your visible Vietnamese reply (1. Động cơ/vấn đề -> 2. Giải thích khái niệm & ví dụ cụ thể -> 3. Kết nối với kiến thức đã biết). NEVER put the explanation or analogy only inside hidden thinking and call quiz with empty text — the system will block quiz if no visible teaching text was written.",
			"3. Check understanding with quiz (phase: 'practice', with node, itemId, itemType, difficulty, help, method).",
			"4. After each quiz result: if wrong or 'I don't know', log learner_method (status: 'fail'), WRITE a new explanation/example in visible chat text (changing 1 dimension if switching strategy), THEN call quiz again. If correct and criterion met, log learner_method (status: 'success') and move to the next node.",
			"5. When all Plan nodes are complete, conclude clearly and write the 3-part summary grounded ONLY in real profile evidence (or invite /tongket).",
			"</MANDATORY_TEACH_STAGE>",
		].join("\n");
	}

	const profilePath = (k: string) => path.join(root!, DIR_PROFILE, `${k}.json`);
	const historyPath = (k: string) => path.join(root!, DIR_HISTORY, `${k}.json`);
	const logDir = (k: string) => path.join(root!, DIR_LOG, k);
	const buoiFile = (k: string, n: number) => path.join(logDir(k), `buoi_${n}.jsonl`);

	function setCtx(ctx: any): void {
		uiCtx = ctx;
		if (ctx?.cwd) root = findPiDir(ctx.cwd);
	}

	function updateStatus(): void {
		try {
			const ui = uiCtx?.ui;
			if (!ui?.setStatus) return;
			if (!cur) {
				ui.setStatus("learner-log", undefined);
				return;
			}
			const th = ui.theme;
			const label = `${cur.subject}/${cur.topic}${cur.buoi != null ? ` · buổi ${cur.buoi}` : ""}`;
			ui.setStatus("learner-log", th ? th.fg("accent", "📚 ") + th.fg("dim", label) : label);
		} catch {
			// UI không sẵn sàng
		}
	}

	function persistCur(): void {
		pi.appendEntry("learner-topic", cur ? { ...cur } : null);
	}

	function listBuoi(k: string): number[] {
		try {
			return fs
				.readdirSync(logDir(k))
				.map((f) => /^buoi_(\d+)\.jsonl$/.exec(f)?.[1])
				.filter((x): x is string => !!x)
				.map(Number)
				.sort((a, b) => a - b);
		} catch {
			return [];
		}
	}

	function loadHistory(c: Current): History {
		return (
			readJson<History>(historyPath(c.key)) ?? {
				version: 1,
				key: c.key,
				subject: c.subject,
				topic: c.topic,
				sessions: [],
				methods: {},
				lateChecks: [],
			}
		);
	}

	function saveHistory(h: History): void {
		if (h.sessions.length > MAX_SESSIONS_IN_HISTORY) h.sessions = h.sessions.slice(-MAX_SESSIONS_IN_HISTORY);
		if (h.lateChecks.length > MAX_LATE_CHECKS) h.lateChecks = h.lateChecks.slice(-MAX_LATE_CHECKS);
		writeJson(historyPath(h.key), h);
	}

	function loadProfile(c: Current): Profile {
		return (
			readJson<Profile>(profilePath(c.key)) ?? {
				version: 1,
				key: c.key,
				subject: c.subject,
				topic: c.topic,
				createdAt: Date.now(),
				updatedAt: Date.now(),
				context: { notes: [] },
				nodes: {},
			}
		);
	}

	function saveProfile(p: Profile): void {
		p.updatedAt = Date.now();
		writeJson(profilePath(p.key), p);
	}

	function nextBuoiNumber(c: Current): number {
		const fromHistory = (readJson<History>(historyPath(c.key))?.sessions ?? []).map((s) => s.n);
		return Math.max(0, ...fromHistory, ...listBuoi(c.key)) + 1;
	}

	let lastStorageError = "";
	function reportStorageError(error: unknown): void {
		const message = String((error as Error)?.message ?? error);
		if (message === lastStorageError) return;
		lastStorageError = message;
		try { uiCtx?.ui?.notify?.(`learner-log: lỗi lưu dữ liệu: ${message}`, "error"); } catch { /* UI chưa sẵn sàng */ }
	}

	function appendLog(obj: Record<string, unknown>): boolean {
		if (!cur || cur.buoi == null || !root) return false;
		try {
			const file = buoiFile(cur.key, cur.buoi);
			fs.mkdirSync(path.dirname(file), { recursive: true });
			fs.appendFileSync(file, JSON.stringify(obj) + "\n", "utf-8");
			lastStorageError = "";
			return true;
		} catch (e) {
			reportStorageError(e);
			return false;
		}
	}

	// Mở buổi mới: tạo file log, xóa log quá 5 buổi, ghi mục buổi vào Learning History.
	function ensureBuoi(): number | null {
		if (!cur || !root) return null;
		if (cur.buoi != null) return cur.buoi;
		const n = nextBuoiNumber(cur);
		const existing = listBuoi(cur.key);
		while (existing.length >= KEEP_BUOI) {
			const old = existing.shift() as number;
			try {
				fs.unlinkSync(buoiFile(cur.key, old));
			} catch {
				// bỏ qua
			}
		}
		fs.mkdirSync(logDir(cur.key), { recursive: true });
		const startedAt = Date.now();
		fs.writeFileSync(buoiFile(cur.key, n), "", "utf-8");
		cur.buoi = n;
		appendLog({ event: "buoi_start", n, t: startedAt, key: cur.key });
		for (const e of preBuffer) appendLog(e);
		preBuffer = [];

		const h = loadHistory(cur);
		h.sessions.push({ n, startedAt, quizzes: 0, correct: 0, dontKnow: 0, nodes: [] });
		saveHistory(h);
		persistCur();
		updateStatus();
		return n;
	}

	function logOrBuffer(obj: Record<string, unknown>): void {
		if (!cur) return;
		if (cur.buoi != null) appendLog(obj);
		else if (preBuffer.length < 50) preBuffer.push(obj);
	}

	function similarKeys(c: Current): string[] {
		try {
			const prefix = `${c.key.split("_")[0]}_`;
			return fs
				.readdirSync(path.join(root!, DIR_PROFILE))
				.filter((f) => f.endsWith(".json"))
				.map((f) => f.slice(0, -5))
				.filter((k) => k.startsWith(prefix) && k !== c.key);
		} catch {
			return [];
		}
	}

	function allKeys(): string[] {
		try {
			return fs
				.readdirSync(path.join(root!, DIR_PROFILE))
				.filter((f) => f.endsWith(".json"))
				.map((f) => f.slice(0, -5));
		} catch {
			return [];
		}
	}

	function summaryFor(c: Current): string {
		const profile = readJson<Profile>(profilePath(c.key));
		const history = readJson<History>(historyPath(c.key));
		return renderSummary(c, profile, history, nextBuoiNumber(c), similarKeys(c));
	}

	// Step 2: bằng chứng THẬT của buổi học (chỉ từ hồ sơ/lịch sử đã ghi) để model tổng kết, không bịa.
	function summaryEvidence(c: Current): string {
		const profile = readJson<Profile>(profilePath(c.key));
		const history = readJson<History>(historyPath(c.key));
		const assessed = Object.entries(profile?.nodes ?? {}).filter(([, r]) => r.attempts.length > 0);
		const ses = c.buoi != null ? history?.sessions.find((s) => s.n === c.buoi) : undefined;
		const L: string[] = ["", "<LESSON_SUMMARY_EVIDENCE>"];
		L.push(`Chủ đề: ${c.subject} / ${c.topic} · buổi ${c.buoi ?? "—"}`);
		if (ses) L.push(`Buổi này: ${ses.quizzes} câu quiz, đúng ${ses.correct}, "không biết" ${ses.dontKnow}; nút đã chạm: ${ses.nodes.join(", ") || "—"}`);
		L.push(assessed.length
			? `Số nút kiến thức ĐÃ có kết quả quiz trong hồ sơ: ${assessed.length}.`
			: "KHÔNG CÓ kết quả quiz nào được ghi cho chủ đề này: chưa có kiến thức nào được kiểm chứng.");
		L.push("", summaryFor(c), "");
		L.push("Người học vừa yêu cầu kết thúc/tổng kết buổi học. Hãy viết bài tổng kết gồm đúng 3 phần, bằng tiếng Việt:");
		L.push("1. **Kiến thức đã khóa chặt** — CHỈ liệt kê nút/khái niệm có trong bằng chứng ở trên và nêu đúng trạng thái đã ghi (CHẮC / MỘT PHẦN / NGỘ NHẬN / CHƯA BIẾT). Tuyệt đối không nói một khái niệm đã nắm nếu bằng chứng không có; nếu không có dữ liệu, nói thẳng là chưa có.");
		L.push("2. **Lộ trình đã đi qua** — chỉ những gì thực sự đã diễn ra trong buổi (câu quiz, phương pháp đã thử trong hồ sơ).");
		L.push("3. **Kiến thức mở rộng liên quan & Gợi ý đào sâu** — gắn nhãn rõ đây là gợi ý cho buổi sau, KHÔNG phải điều đã học hay đã kiểm chứng. Liệt kê nguồn/tài liệu đã dùng trong buổi (nếu có) và đề xuất 2–3 hướng đào sâu kèm link tìm kiếm YouTube dạng Markdown `[Tên bài giảng/chủ đề](https://www.youtube.com/results?search_query=bài+giảng+từ+khóa&sp=EgIYAw%3D%3D)` (dùng dấu `+` thay khoảng trắng, ưu tiên từ khóa học thuật có dấu kèm `bài+giảng` hoặc tên kênh uy tín phù hợp môn như `3Blue1Brown`, `Khan+Academy`, `Tuyensinh247`, `VietJack`..., luôn giữ đuôi `&sp=EgIYAw%3D%3D` để lọc video bài giảng 4–20 phút và bỏ Shorts; giải thích ngắn lý do nên xem; KHÔNG tự bịa link `youtube.com/watch?v=...` hay `youtu.be/...`).");
		L.push("Không tạo flashcard, không giảng thêm bài mới trong lượt này.", "</LESSON_SUMMARY_EVIDENCE>");
		return L.join("\n");
	}

	// Step 2: người học muốn kết thúc/tổng kết → in hồ sơ cuối, đóng Probe (nếu đang chạy) để không chặn bài tổng kết.
	function requestSummary(): void {
		endRequested = true;
		summaryPending = true;
		resetTeachState("idle");
		if (probeGate?.active) {
			if (cur) {
				try { appendLog({ event: "probe_skipped", t: Date.now(), n: ensureBuoi(), reason: "session_end" }); } catch { /* ignore */ }
			}
			probeGate = null;
			try { uiCtx?.ui?.setStatus?.("learner-log", "Probe đóng vì kết thúc buổi học"); } catch { /* UI tùy chọn */ }
		}
	}

	// Step 2 (M1 + H1 + M1-NEW fix): chuẩn hóa đường dẫn đồng nhất với resolveReadPathAsync của Pi, chặn UNC/network shares và đồng bộ ctx.cwd.
	function stripWinExtendedDrivePrefix(p: string): string {
		if (process.platform === "win32") {
			const m = p.match(/^(?:\\\\|\/\/)\?[\\/]([a-z]:[\\/].*)$/i);
			if (m) return m[1];
		}
		return p;
	}

	function isUncOrDevicePath(p: string): boolean {
		const s = stripWinExtendedDrivePrefix(p.trim());
		return /^(?:\\\\|\/\/)/.test(s);
	}

	function canonicalizeProbePath(p: string): string {
		let curPath = path.resolve(stripWinExtendedDrivePrefix(p));
		const tail: string[] = [];
		while (true) {
			try {
				const real = stripWinExtendedDrivePrefix((fs.realpathSync.native ?? fs.realpathSync)(curPath));
				return path.join(real, ...tail);
			} catch {
				const parent = path.dirname(curPath);
				if (parent === curPath) return path.join(curPath, ...tail);
				tail.unshift(path.basename(curPath));
				curPath = parent;
			}
		}
	}

	function normalizeCompareKey(p: string): string {
		const norm = canonicalizeProbePath(p)
			.normalize("NFC")
			.replace(UNICODE_SPACES, " ")
			.split(path.sep)
			.map((seg) => (process.platform === "win32" ? seg.replace(/[. ]+$/, "") : seg))
			.join(path.sep)
			.replace(/[\\/]+$/, "");
		return process.platform === "win32" ? norm.toLowerCase() : norm;
	}

	function expandProbeReadInput(rawInput: string, baseDir: string): string | null {
		let s = rawInput.replace(UNICODE_SPACES, " ");
		if (s.startsWith("@")) s = s.slice(1);
		if (isUncOrDevicePath(s)) return null;
		s = stripWinExtendedDrivePrefix(s);
		if (process.platform === "win32") {
			const m = s.match(/^\/(?:mnt\/|cygdrive\/)?([a-z])(?:[\\/](.*))?$/i);
			if (m && !s.startsWith("//")) {
				s = `${m[1].toUpperCase()}:\\${(m[2] ?? "").replaceAll("/", "\\")}`;
			}
		}
		if (s === "~") s = os.homedir();
		else if (s.startsWith("~/") || (process.platform === "win32" && s.startsWith("~\\"))) {
			s = path.join(os.homedir(), s.slice(2));
		}
		if (/^file:/i.test(s)) {
			if (!/^file:\/\//i.test(s)) return null;
			try {
				s = fileURLToPath(s);
			} catch {
				return null;
			}
			if (isUncOrDevicePath(s)) return null;
			s = stripWinExtendedDrivePrefix(s);
		}
		if (isUncOrDevicePath(s)) return null;
		return path.isAbsolute(s) ? path.resolve(s) : path.resolve(baseDir, s);
	}

	// Step 2: trong Probe chỉ cho tra cứu chỉ-đọc. Trả về lý do chặn, hoặc null nếu được phép.
	function probeLookupBlockReason(name: string, input: any, toolCwd?: string): string | null {
		const reads = probeReadTotals.get(probeGate as object) ?? 0;
		if (reads >= PROBE_MAX_READS) return `Probe gate: reached the lookup limit (${PROBE_MAX_READS}). Ask the next diagnostic question with quiz.`;
		if (name === "forgetting_radar") {
			const action = String(input?.action ?? "");
			if (!PROBE_READ_ONLY_RADAR_ACTIONS.has(action)) return `Probe gate: forgetting_radar action "${action}" is not allowed during the Probe. Only read-only lookups (sources, source_read, search) are allowed.`;
			return null;
		}
		// name === "read": không cho đọc dữ liệu riêng của người học (hồ sơ, lịch sử, log, .pi/data), đường dẫn UNC/mạng hay file SQLite (-wal, -shm, -journal).
		const rawPath = String(input?.path ?? "");
		const trimmed = rawPath.replace(UNICODE_SPACES, " ").trim();
		if (!trimmed) return "Probe gate: read requires a path.";
		const activeCwd = toolCwd || uiCtx?.cwd || process.cwd();
		const piRoot = root ?? findPiDir(activeCwd) ?? findPiDir(process.cwd());
		const baseDirs = new Set<string>([activeCwd]);
		if (piRoot) baseDirs.add(path.dirname(piRoot));
		const strippedAt = trimmed.replace(/^(?:@+\s*)+/, "");
		const rawForms = new Set<string>([rawPath, trimmed, strippedAt]);
		const resolvedCandidates = new Set<string>();
		for (const baseDir of baseDirs) {
			for (const form of rawForms) {
				if (!form) continue;
				const resolved = expandProbeReadInput(form, baseDir);
				if (!resolved) {
					return "Probe gate: reading learner profile/history/log data, network/UNC shares, or databases is not allowed during the Probe.";
				}
				resolvedCandidates.add(resolved);
				resolvedCandidates.add(resolved.normalize("NFC"));
				resolvedCandidates.add(resolved.normalize("NFD"));
			}
		}
		const blockedDirs = piRoot
			? [DIR_PROFILE, DIR_HISTORY, DIR_LOG, DIR_DATA].map((d) => normalizeCompareKey(path.join(piRoot, d)))
			: [];
		if (process.env.PI_LEARN_STATE_DIR?.trim()) {
			blockedDirs.push(normalizeCompareKey(path.resolve(process.env.PI_LEARN_STATE_DIR.trim())));
		}
		if (process.env.PI_LEARN_DATA_DIR?.trim()) {
			blockedDirs.push(normalizeCompareKey(path.resolve(process.env.PI_LEARN_DATA_DIR.trim())));
		}
		for (const cand of resolvedCandidates) {
			const canon = canonicalizeProbePath(cand);
			if (isUncOrDevicePath(canon)) {
				return "Probe gate: reading learner profile/history/log data, network/UNC shares, or databases is not allowed during the Probe.";
			}
			const key = normalizeCompareKey(cand);
			const baseName = path.basename(key).split(":")[0].replace(/[. ]+$/, "");
			if (
				/\.(sqlite3?|db)(?:-(?:wal|shm|journal))?$/i.test(baseName) ||
				baseName === "learner-persona.json" ||
				baseName === "tutor-persona.json" ||
				blockedDirs.some((b) => key === b || key.startsWith(b + path.sep))
			) {
				return "Probe gate: reading learner profile/history/log data, network/UNC shares, or databases is not allowed during the Probe.";
			}
		}
		return null;
	}

	// Chọn chủ đề. Cùng key và buổi đang mở → giữ buổi. Khác → mở buổi mới ngay.
	function selectTopic(subject: string, topic: string, explicitKey?: string): Current {
		const key = explicitKey ? slug(explicitKey) : `${slug(subject)}_${slug(topic)}`;
		if (!key || key === "_") throw new Error("Cần môn và chủ đề (không rỗng).");
		const existing = readJson<Profile>(profilePath(key));
		const subj = existing?.subject ?? subject;
		const top = existing?.topic ?? topic;
		if (cur && cur.key === key) {
			cur = { ...cur, subject: subj, topic: top };
		} else {
			cur = { key, subject: subj, topic: top, buoi: null };
			preBuffer = [];
		}
		// TỰ ĐỘNG HOÁ: reset cờ in hồ sơ khi đổi chủ đề.
		probeJustCompleted = false;
		endRequested = false;
		summaryPending = false;
		lastFinalSig = null;
		lastProbeSig = null;
		resetTeachState(probeGate?.active ? "probe" : hasBeenProbed(key) ? "teach" : "idle");
		// Khởi tạo bền vững NGAY khi chọn chủ đề, không đợi quiz/context/method.
		// Nhờ vậy ba nơi lưu luôn tồn tại và buổi học có số thứ tự ngay từ đầu.
		fs.mkdirSync(path.join(root!, DIR_PROFILE), { recursive: true });
		fs.mkdirSync(path.join(root!, DIR_HISTORY), { recursive: true });
		fs.mkdirSync(logDir(key), { recursive: true });
		if (!fs.existsSync(profilePath(key))) saveProfile(loadProfile(cur));
		if (!fs.existsSync(historyPath(key))) saveHistory(loadHistory(cur));
		persistCur();
		ensureBuoi();
		updateStatus();
		return cur;
	}

	// ── Tự nhận diện yêu cầu học trong chat thường, không bắt buộc /hoc ──
	pi.on("input", async (event: any, ctx: any) => {
		setCtx(ctx);
		if (event?.source === "extension") return { action: "continue" };
		const raw = String(event?.text ?? "").trim();
		if (!raw) return { action: "continue" };
		const norm = normalizeIntentText(raw);

		// TỰ ĐỘNG HOÁ: bắt tín hiệu kết thúc buổi (user nói). Trả về ngay để chữ "học" trong câu kết thúc không kích hoạt lại Probe gate.
		if (isEndRequest(norm)) {
			if (cur) requestSummary();
			return { action: "continue" };
		}

		// Nếu đang Probe mà user xin skip → bỏ gate và chuyển sang Plan.
		if (probeGate?.active && explicitlySkipProbe(raw)) {
			if (cur) {
				const n = ensureBuoi();
				appendLog({ event: "probe_skipped", t: Date.now(), n, reason: "user_requested" });
			}
			probeGate = null;
			resetTeachState("plan_pending");
			try { ctx?.ui?.setStatus?.("learner-log", "Probe được bỏ qua theo yêu cầu"); } catch { /* UI tùy chọn */ }
			return { action: "continue" };
		}

		// Nếu đang chờ duyệt Plan (hoặc ở cuối pha Plan) và người học gửi tin nhắn mới → chuyển sang pha Teach.
		if (!probeGate?.active && (learningStage === "plan_awaiting_approval" || learningStage === "plan_pending")) {
			learningStage = "teach";
			teachTextChars = 0;
			teachGuardBlocks = 0;
		}

		// Không kích hoạt (và tạm gỡ nếu đang bật) Probe gate cho luồng ôn thẻ FSRS / Forgetting Radar / Quiz đột xuất.
		if (isNonProbeWorkflow(raw, norm)) {
			if (probeGate?.active) {
				probeGate = null;
				updateStatus();
			}
			return { action: "continue" };
		}

		if (!isLearningRequest(raw)) return { action: "continue" };
		if (explicitlySkipProbe(raw)) { probeGate = null; resetTeachState("teach"); return { action: "continue" }; }

		// SỬA: không Probe lại nếu chủ đề hiện tại đã Probe rồi và user không nói chủ đề mới.
		// (Tránh model bị chặn tool lung tung khi người dùng chỉ đang hỏi tiếp bài đang dạy.)
		const needProbe = !cur || isNewTopicRequest(norm) || !hasBeenProbed(cur.key);
		if (!needProbe) {
			if (learningStage === "idle") {
				learningStage = "teach";
				teachTextChars = 0;
				teachGuardBlocks = 0;
			}
			return { action: "continue" };
		}

		probeGate = { active: true, count: 0, countAtTurnStart: 0, misses: 0, dontKnowStreak: 0, source: raw };
		resetTeachState("probe");
		try { ctx?.ui?.setStatus?.("learner-log", "Probe đầu vào: 0/8"); } catch { /* UI tùy chọn */ }
		return {
			action: "transform",
			text: `${raw}\n\n[HỆ THỐNG HỌC TẬP: Đây là yêu cầu học. Hãy bắt đầu bằng quiz chẩn đoán kiến thức tiên quyết; tuyệt đối chưa giảng nội dung mục tiêu.]`,
		};
	});

	// ── Phục hồi trạng thái khi mở lại phiên ──
	pi.on("session_start", async (event: any, ctx: any) => {
		setCtx(ctx);
		let last: Current | null | undefined;
		let seen = false;
		const entries = ctx.sessionManager.getEntries();
		for (const entry of entries) {
			if (entry.type === "custom" && entry.customType === "learner-topic") {
				last = entry.data as Current | null;
				seen = true;
			}
		}
		cur = null;
		pendingInject = false;
		preBuffer = [];
		probeGate = null;
		probeJustCompleted = false;
		endRequested = false;
		summaryPending = false;
		lastFinalSig = null;
		lastProbeSig = null;
		resetTeachState("idle");
		if (seen && last?.key) {
			if (event?.reason === "reload") {
				cur = { ...last }; // cùng một buổi
			} else {
				// resume / fork / startup có lịch sử: một lần ngồi học mới → buổi mới, chèn hồ sơ ở tin nhắn kế tiếp
				cur = { key: last.key, subject: last.subject, topic: last.topic, buoi: null };
				pendingInject = true;
			}
			if (root && hasBeenProbed(last.key)) {
				restoreTeachStateFromEntries(entries);
			}
		}
		updateStatus();
	});

	// ── Chèn hồ sơ vào ngữ cảnh khi quay lại chủ đề ──
	pi.on("before_agent_start", async (event: any, ctx: any) => {
		setCtx(ctx);
		let message: any = undefined;
		if (pendingInject && cur) {
			pendingInject = false;
			try {
				ensureBuoi();
				message = {
					customType: "learner-profile",
					content: summaryFor(cur),
					display: true,
				};
			} catch { /* tiếp tục với Probe gate nếu có */ }
		}
		let sys: string | undefined;
		if (probeGate?.active) {
			const basePrompt = event?.systemPrompt ?? ctx.getSystemPrompt?.() ?? "";
			sys = basePrompt.includes("<MANDATORY_LEARNER_PROBE_GATE>") ? basePrompt : `${basePrompt}${probeInstructions()}`;
		} else if (cur && !summaryPending) {
			const basePrompt = event?.systemPrompt ?? ctx.getSystemPrompt?.() ?? "";
			if (learningStage === "plan_pending") {
				sys = basePrompt.includes("<MANDATORY_PLAN_STAGE>") ? basePrompt : `${basePrompt}${planInstructions()}`;
			} else if (learningStage === "teach") {
				sys = basePrompt.includes("<MANDATORY_TEACH_STAGE>") ? basePrompt : `${basePrompt}${teachInstructions()}`;
			}
		}
		// Step 2: lượt tổng kết nhận bằng chứng thật của buổi học (một lần, chỉ lượt này, không lưu vào session).
		if (summaryPending && cur) {
			summaryPending = false;
			try {
				const basePrompt = sys ?? event?.systemPrompt ?? ctx.getSystemPrompt?.() ?? "";
				sys = `${basePrompt}${summaryEvidence(cur)}`;
			} catch { /* không có bằng chứng thì không chèn */ }
		}
		if (sys !== undefined) return { ...(message ? { message } : {}), systemPrompt: sys };
		return message ? { message } : undefined;
	});

	// Ghi nhận số câu Probe tại đầu mỗi lượt để turn_end phát hiện model định giảng
	// hoặc kết thúc sớm mà chưa hỏi quiz.
	pi.on("turn_start", async () => {
		probeQuizCallsThisTurn = 0;
		probeReadsThisTurn = 0;
		if (probeGate?.active) probeGate.countAtTurnStart = probeGate.count;
	});

	// Chặn công cụ ngoài luồng Probe và buộc model quay lại quiz nếu nó trả lời bằng bài giảng.
	// Ngoài pha Probe: giữ đúng luồng Plan (chờ duyệt) -> Teach (bắt buộc viết bài giảng ra text trước khi gọi quiz).
	pi.on("tool_call", async (event: any, ctx: any) => {
		setCtx(ctx);
		const name = String(event?.toolName ?? "");
		if (!probeGate?.active) {
			if (!cur) return;
			// Pha Plan: chưa được nhảy thẳng sang Teach (quiz/learner_method) trước khi trình bày Plan và chờ duyệt.
			if (learningStage === "plan_pending") {
				const phase = String(event?.input?.phase ?? "").trim();
				if ((name === "quiz" && phase !== "probe") || name === "learner_method") {
					return {
						block: true,
						reason:
							"Bạn đang ở pha Plan (sau khi hoàn tất Probe). Chưa được gọi quiz hay learner_method. Hãy hỏi mục tiêu (nếu chưa rõ) bằng ask_user_question, lưu bằng learner_context (chỉ lưu đúng điều người học nói), rồi trình bày Kế hoạch học (kèm sơ đồ Mermaid) ra khung chat và DỪNG LẠI chờ người học duyệt ('ok').",
					};
				}
				return;
			}
			// Pha Teach: bắt buộc viết bài giảng / giải thích ra văn bản hiển thị trước khi gọi quiz cho nút mới hoặc khi giảng lại sau câu sai/"I don't know".
			if (learningStage === "teach" && name === "quiz") {
				const input = event?.input ?? {};
				const phase = String(input.phase ?? "").trim();
				const isProbe = phase === "probe";
				const isLate = input.late === true;
				const isRetrieval = String(input.method ?? "").trim().toUpperCase() === "M-RET";
				const rawNode = String(input.node ?? "").trim();
				const nodeKey = rawNode ? slug(rawNode) : "";
				if (isProbe || isLate || isRetrieval || !nodeKey) return;

				const isNewNode = lastPracticeNode === null || nodeKey !== lastPracticeNode;
				const needsReteach = lastPracticeOk === false;
				if ((isNewNode || needsReteach) && teachTextChars < TEACH_MIN_TEXT_CHARS && teachGuardBlocks < TEACH_GUARD_MAX_BLOCKS) {
					teachGuardBlocks += 1;
					const reason = needsReteach
						? `BẮT BUỘC GIẢI THÍCH LẠI TRƯỚC KHI HỎI QUIZ: Người học vừa trả lời sai hoặc chọn "I don't know" ở nút "${nodeKey}", nhưng bạn chưa viết lời giải thích/ví dụ lại ra khung chat (hiện mới có ${teachTextChars} ký tự văn bản hiển thị). Đừng chỉ nghĩ ví dụ trong phần suy nghĩ ẩn (thinking) rồi gọi quiz với text rỗng. Hãy VIẾT RÕ bài giải thích / ví dụ minh họa mới vào phần văn bản trả lời cho người học đọc trước, sau đó mới gọi quiz kiểm tra lại.`
						: `BẮT BUỘC GIẢNG BÀI TRƯỚC KHI HỎI QUIZ: Bạn chưa viết bài giảng cho nút "${nodeKey}" ra khung chat (hiện mới có ${teachTextChars} ký tự văn bản hiển thị). Đừng chỉ nghĩ trong phần suy nghĩ ẩn (thinking) rồi gọi quiz với text rỗng. Hãy VIẾT ĐẦY ĐỦ bài giảng vào phần văn bản trả lời cho người học đọc trước (1. Động cơ/vấn đề cần giải quyết → 2. Giải thích khái niệm & ví dụ cụ thể → 3. Kết nối với kiến thức đã biết), sau đó mới gọi quiz để kiểm tra.`;
					return { block: true, reason };
				}
				teachGuardBlocks = 0;
			}
			return;
		}
		if (name === "learner_topic" || name === "learner_context" || name === "set_session_title") return;
		// Step 2: tra cứu chỉ-đọc (read / forgetting_radar sources|source_read|search) được phép trong Probe.
		if (name === "read" || name === "forgetting_radar") {
			const why = probeLookupBlockReason(name, event?.input, ctx?.cwd);
			if (why) return { block: true, reason: why };
			probeReadsThisTurn += 1;
			probeReadTotals.set(probeGate as object, (probeReadTotals.get(probeGate as object) ?? 0) + 1);
			return;
		}
		if (name === "quiz") {
			if (!cur) return { block: true, reason: "Probe gate: call learner_topic first to select the topic and load the learner profile." };
			if (probeQuizCallsThisTurn >= 1) return { block: true, reason: "Ask exactly one diagnostic quiz per model turn. Wait for the learner's answer and adapt the next question." };
			const input = event.input ?? (event.input = {});
			input.phase = "probe";
			const missing = ["node", "itemId", "itemType"].filter((key) => !String(input[key] ?? "").trim());
			if (missing.length) return { block: true, reason: `Probe quiz requires metadata: ${missing.join(", ")}. Retry with one prerequisite knowledge node, a unique itemId, and itemType.` };
			const source = normalizeIntentText(probeGate.source);
			const question = normalizeIntentText(String(input.question ?? ""));
			const isMotionMeetingTopic = /(hai xe|gap nhau|duoi kip|chuyen dong)/.test(source);
			const isIntegratedMotionExercise = /(gap nhau|duoi kip)/.test(question) && /(bao lau|tinh thoi gian|km\/h|km)/.test(question) && /\d/.test(question);
			if (probeGate.count === 0 && isMotionMeetingTopic && isIntegratedMotionExercise) {
				return { block: true, reason: "This is the target integrated motion problem, not a prerequisite diagnostic. Start with a simple question about distance, speed, time, units, or the basic formula. Do not ask when the two vehicles meet or catch up yet." };
			}
			probeQuizCallsThisTurn += 1;
			return;
		}
		return { block: true, reason: `Probe gate active (${probeGate.count}/${PROBE_TARGET}). Do not use ${name} or teach yet. Ask the next prerequisite diagnostic question with quiz.` };
	});

	// ── Kết thúc lượt: ưu tiên in hồ sơ (Probe xong / kết thúc buổi), sau đó mới xử lý Probe retry ──
	pi.on("turn_end", async (event: any) => {
		const entries: any[] = [];

		// TỰ ĐỘNG HOÁ 1: in hồ sơ ngay sau khi Probe xong (8/8 hoặc dừng sớm), không in lặp cho cùng một đợt Probe.
		if (probeJustCompleted && cur) {
			probeJustCompleted = false;
			endRequested = false;
			try { ensureBuoi(); } catch { /* ignore */ }
			const sig = `${cur.key}|${cur.buoi ?? ""}`;
			if (sig !== lastProbeSig) {
				lastProbeSig = sig;
				entries.push({
					type: "custom_message",
					customType: "learner-profile-after-probe",
					content:
						`📋 HỒ SƠ NGƯỜI HỌC sau Probe — ${cur.subject} / ${cur.topic}\n\n` +
						`${summaryFor(cur)}\n\n` +
						`👉 Pha Plan: model hãy dựa trên hồ sơ này để lập kế hoạch dạy chi tiết (dependency graph + visual theo skill visualize). Nếu cần biết mục tiêu, hỏi bằng ask_user_question; nếu đã rõ, gọi learner_context để lưu, rồi trình bày Plan và chờ duyệt.`,
					display: true,
				});
				return { entries }; // model đã có hồ sơ trong context từ tool_result
			}
		}

		// TỰ ĐỘNG HOÁ 2: in hồ sơ cuối khi kết thúc buổi.
		if (endRequested && cur) {
			endRequested = false;
			try { ensureBuoi(); } catch { /* ignore */ }
			// Step 2: không in lặp hồ sơ cuối cho cùng một sự kiện (cùng buổi, cùng nội dung hồ sơ).
			const sig = `${cur.key}|${cur.buoi ?? ""}|${summaryFor(cur)}`;
			if (sig !== lastFinalSig) {
				lastFinalSig = sig;
				entries.push({
					type: "custom_message",
					customType: "learner-profile-final",
					content:
						`📋 HỒ SƠ CUỐI BUỔI — ${cur.subject} / ${cur.topic}\n\n` +
						`${summaryFor(cur)}\n\n` +
						`✅ Đã tự động lưu: Hồ sơ người học, log_even/buoi_${cur.buoi ?? "—"}.jsonl, Learning History.`,
					display: true,
				});
				return { entries };
			}
		}

		// Step 2: lượt chỉ tra cứu chỉ-đọc hợp lệ (không phải vi phạm) thì không tính là "trượt Probe".
		if (probeGate?.active && probeReadsThisTurn > 0 && probeQuizCallsThisTurn === 0 && probeGate.count <= probeGate.countAtTurnStart) return;

		// Probe retry (giữ nguyên logic cũ).
		if (!probeGate?.active || probeGate.count >= PROBE_TARGET || probeGate.count > probeGate.countAtTurnStart) return;
		probeGate.misses += 1;
		const hasToolResults = Array.isArray(event?.toolResults) && event.toolResults.length > 0;
		if (!hasToolResults && event?.messageEntryId) {
			entries.push({ type: "context_edit", targetId: event.messageEntryId, replacement: null });
		}
		if (probeGate.misses >= PROBE_MAX_MISSES) {
			probeGate.active = false;
			try { uiCtx?.ui?.setStatus?.("learner-log", "Probe chưa khởi động"); } catch { /* ignore */ }
			entries.push({ type: "custom_message", customType: "learner-probe-blocked", content: "Chưa thể bắt đầu buổi học: hệ thống chưa nhận được câu hỏi Probe hợp lệ. Chưa có bài giảng nào được đưa ra. Anh hãy gửi lại yêu cầu học hoặc dùng /hoc <môn> | <chủ đề>.", display: true });
			return { entries, continue: false };
		}
		entries.push({
			type: "custom_message",
			customType: "learner-probe-retry",
			content: `BẮT BUỘC: chưa có câu Probe hợp lệ trong lượt vừa rồi. Hãy gọi learner_topic nếu chưa chọn chủ đề, sau đó dùng quiz hỏi đúng MỘT kiến thức tiên quyết đơn giản. Không được giảng, đưa công thức, ví dụ hoặc bài tập tổng hợp. Đã có ${probeGate.count}/${PROBE_TARGET} câu.`,
			display: false,
		});
		return { entries, continue: true };
	});

	// ── Tin nhắn: Time Log + Interaction Log + bắt tín hiệu model kết thúc ──
	pi.on("message_end", async (event: any, ctx: any) => {
		setCtx(ctx);
		if (!cur) return;
		const msg = event?.message;
		if (!msg) return;
		const t = Date.now();
		if (msg.role === "user") {
			const text =
				typeof msg.content === "string"
					? msg.content
					: Array.isArray(msg.content)
						? msg.content.filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n")
						: "";
			if (!text.trim()) return;
			// Chỉ reset bộ đếm text giảng bài khi chưa vào pha Teach (ví dụ lúc duyệt Plan).
			// Khi đang ở pha Teach, việc người học gõ 'ok' sau khi đọc bài giảng không được xóa bộ đếm bài giảng vừa viết.
			if (learningStage !== "teach") teachTextChars = 0;
			teachGuardBlocks = 0;
			logOrBuffer({ event: "user_message", t, n: cur.buoi, ...(LOG_USER_TEXT ? { text: text.trim() } : {}) });
		} else if (msg.role === "assistant") {
			const text =
				typeof msg.content === "string"
					? msg.content
					: Array.isArray(msg.content)
						? msg.content.filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n")
						: "";
			const hasToolCalls = Array.isArray(msg.content) && msg.content.some((c: any) => c?.type === "toolCall");
			const cleanLen = text.replace(/\s+/g, " ").trim().length;
			logOrBuffer({ event: "assistant_message", t, n: cur.buoi });

			if (!probeGate?.active) {
				if (learningStage === "plan_pending" && !hasToolCalls && cleanLen >= PLAN_MIN_TEXT_CHARS) {
					learningStage = "plan_awaiting_approval";
				} else if (learningStage === "teach" && cleanLen > 0) {
					teachTextChars += cleanLen;
				}
			}

			// TỰ ĐỘNG HOÁ: bắt model nói "học đến đây thôi" / hoàn thành lộ trình → chuẩn bị in hồ sơ cuối ở turn_end.
			if (!probeGate?.active && text && isTeachConcluded(normalizeIntentText(text))) {
				endRequested = true;
				resetTeachState("idle");
			}
		}
	});

	// ── Kết quả quiz → cập nhật hồ sơ, log, history; trả trạng thái nút cho mô hình ──
	pi.on("tool_result", async (event: any, ctx: any) => {
		if (event?.toolName !== "quiz") return;
		setCtx(ctx);
		const d = event.details;
		if (!d) return;
		let probeStoppedByDontKnow = false;
		let probeCompletedNow = false;
		if (probeGate?.active && d.status === "answered" && d.meta?.phase === "probe") {
			probeGate.count += 1;
			probeGate.misses = 0;
			probeGate.dontKnowStreak = d.dontKnow === true ? probeGate.dontKnowStreak + 1 : 0;
			try { uiCtx?.ui?.setStatus?.("learner-log", `Probe đầu vào: ${probeGate.count}/${PROBE_TARGET}`); } catch { /* UI tùy chọn */ }
			if (probeGate.dontKnowStreak >= 2) {
				probeGate.active = false;
				probeStoppedByDontKnow = true;
				resetTeachState("plan_pending");
				try { uiCtx?.ui?.setStatus?.("learner-log", "Probe dừng sớm · cần dạy từ nền tảng"); } catch { /* ignore */ }
			} else if (probeGate.count >= PROBE_TARGET) {
				probeGate.active = false;
				probeCompletedNow = true;
				resetTeachState("plan_pending");
				try { uiCtx?.ui?.setStatus?.("learner-log", "Probe hoàn tất · có thể lập kế hoạch"); } catch { /* ignore */ }
			}
		}
		if (!cur) return;
		try {
			const n = ensureBuoi();
			if (d.status !== "answered") {
				appendLog({ event: "quiz", status: d.status, t: Date.now(), n, question: d.question ?? null });
				return;
			}
			const input = event.input ?? {};
			const meta = d.meta ?? {};
			const pick = (k: string) => input[k] ?? meta[k];
			const rawNode = String(pick("node") ?? "").trim();
			const rawItemId = String(pick("itemId") ?? "").trim();
			const rawType = String(pick("itemType") ?? "").trim();
			if (!rawNode || !rawItemId || !rawType) {
				const missing = [!rawNode && "node", !rawItemId && "itemId", !rawType && "itemType"].filter(Boolean);
				appendLog({ event: "quiz_untracked", status: "missing_metadata", t: Date.now(), n, missing, question: d.question ?? null });
				try { uiCtx?.ui?.notify?.(`Quiz chưa cập nhật hồ sơ: thiếu metadata ${missing.join(", ")}.`, "warning"); } catch { /* ignore */ }
				return { content: [...(event.content ?? []), { type: "text", text: `[Hồ sơ] Chưa ghi nhận câu này vì thiếu metadata: ${missing.join(", ")}. Hãy gắn đủ node, itemId và itemType ở quiz tiếp theo.` }] };
			}
			const node = slug(rawNode);
			const item = rawItemId;
			const correctIdx = new Set<number>(d.correctIndices ?? []);
			const dk = d.dontKnow === true;
			const ok = !dk && d.correct === true;
			const conf = dk ? undefined : normalizeLearnerConfidence(d.confidence);
			const calibration = calibrationOf(ok, dk, conf);
			let wrong: string[] = [];
			if (!dk && !ok) {
				wrong = (d.answers ?? []).filter((a: any) => !correctIdx.has(a.index)).map((a: any) => labelOf(a.value));
				if (wrong.length === 0) wrong = [NO_LABEL]; // thiếu đáp án đúng ở câu nhiều lựa chọn
			}
			const ms = d.pickedAt && d.shownAt ? Math.max(0, d.pickedAt - d.shownAt) : undefined;
			const attempt: Attempt = {
				t: d.pickedAt ?? d.doneAt ?? Date.now(),
				n,
				item,
				type: pick("itemType") || undefined,
				diff: pick("difficulty") || undefined,
				help: Math.max(0, Math.min(3, Number(pick("help") ?? 0) || 0)),
				method: pick("method") || undefined,
				ok,
				dk,
				...(conf ? { conf } : {}),
				wrong,
				late: pick("late") === true || undefined,
				ms,
			};

			const profile = loadProfile(cur);
			const rec = (profile.nodes[node] ??= emptyNode());
			rec.attempts.push(attempt);
			if (rec.attempts.length > MAX_ATTEMPTS_PER_NODE) rec.attempts = rec.attempts.slice(-MAX_ATTEMPTS_PER_NODE);
			derive(rec);
			saveProfile(profile);

			const h = loadHistory(cur);
			let s = h.sessions.find((x) => x.n === n);
			if (!s) {
				s = { n: n as number, startedAt: Date.now(), quizzes: 0, correct: 0, dontKnow: 0, nodes: [] };
				h.sessions.push(s);
			}
			s.quizzes += 1;
			if (pick("phase") === "probe") {
				s.probeQuestions = (s.probeQuestions ?? 0) + 1;
				s.probeTypes = [...new Set([...(s.probeTypes ?? []), String(attempt.type)])];
			}
			if (ok) s.correct += 1;
			if (dk) s.dontKnow += 1;
			if (calibration === "dung_do_doan") s.luckyGuesses = (s.luckyGuesses ?? 0) + 1;
			if (calibration === "sai_nhung_tu_tin") s.overconfidentErrors = (s.overconfidentErrors ?? 0) + 1;
			if (!s.nodes.includes(node)) s.nodes.push(node);
			s.endedAt = Date.now();
			if (attempt.method && attempt.help === 0) {
				const mk = `${node}|${attempt.method}`;
				const me = (h.methods[mk] ??= { node, method: attempt.method, tried: 0, success: 0, fail: 0, quizN: 0, quizOk: 0 });
				me.quizN += 1;
				if (ok) me.quizOk += 1;
			}
			if (attempt.late) h.lateChecks.push({ t: attempt.t, n, node, item, ok });
			saveHistory(h);

			appendLog({
				event: "quiz",
				status: "answered",
				t: Date.now(),
				n,
				node,
				item,
				type: attempt.type ?? null,
				phase: pick("phase") ?? null,
				difficulty: attempt.diff ?? null,
				help: attempt.help,
				method: attempt.method ?? null,
				late: attempt.late ?? false,
				question: d.question ?? null,
				answer: (d.answers ?? []).map((a: any) => a.value),
				ok,
				dontKnow: dk,
				confidence: conf ?? null,
				calibration,
				wrong,
				note: d.note ?? null,
				shownAt: d.shownAt ?? null,
				pickedAt: d.pickedAt ?? null,
				doneAt: d.doneAt ?? null,
				answerMs: ms ?? null,
				stateAfter: rec.state,
				misconception: rec.misconception ?? null,
				flags: rec.flags,
			});

			let line = `[Hồ sơ] ${nodeLine(node, rec).slice(2)}`;
			if (conf) {
				line += `\n[Độ tự tin] ${LEARNER_CONF_LABEL[conf]}`;
				if (calibration === "dung_do_doan") {
					line += ` — ⚠️ ĐÚNG DO ĐOÁN: chưa tính là nắm chắc, hãy kiểm tra lại bằng câu hỏi giải thích/biến đổi hoặc củng cố nhanh.`;
				} else if (calibration === "sai_nhung_tu_tin") {
					line += ` — 🚨 SAI NHƯNG RẤT TỰ TIN: dấu hiệu ngộ nhận mạnh, hãy ưu tiên chỉ rõ và tháo gỡ hiểu lầm này trước khi đi tiếp.`;
				}
			}

			if (pick("phase") !== "probe" && learningStage === "teach") {
				lastPracticeNode = node;
				lastPracticeOk = ok;
				teachTextChars = 0;
				teachGuardBlocks = 0;
			}

			if (pick("phase") === "probe") {
				const probeCount = s.probeQuestions ?? 0;
				line += `\n[Chẩn đoán] Đã lưu ${probeCount}/${PROBE_TARGET} câu Probe trong buổi này.`;

				// TỰ ĐỘNG HOÁ: tự in hồ sơ đúng một lần khi Probe vừa chạm 8 câu (turn_end sẽ in ra màn hình).
				if (probeCompletedNow || (!probeGate && probeCount === PROBE_TARGET)) {
					probeJustCompleted = true;
					endRequested = false; // ưu tiên in hồ sơ Probe
					resetTeachState("plan_pending");
					line +=
						`\n\n📋 PHASE PROBE HOÀN TẤT. HỒ SƠ NGƯỜI HỌC:\n\n${summaryFor(cur)}` +
						`\n\n[Chuyển sang pha Plan ngay: dựa trên hồ sơ trên, lập kế hoạch dạy chi tiết (dependency graph + visual theo skill visualize). Nếu cần biết mục tiêu, hỏi bằng ask_user_question; nếu người học đã nói, lưu bằng learner_context (chỉ lưu đúng điều người học nói). Sau đó trình bày Plan và chờ duyệt.]`;
				}
			}

			if (probeStoppedByDontKnow) {
				probeJustCompleted = true;
				line +=
					`\n\n📋 PHASE PROBE DỪNG SỚM (2 câu "I don't know" liên tiếp). HỒ SƠ:\n\n${summaryFor(cur)}` +
					`\n\n[Các nút chưa hỏi = CHƯA DÒ. Bắt đầu dạy từ nền tảng, không giả định đã biết. Sau đó Plan dựa trên hồ sơ.]`;
			}

			if (wrong.length && !wrong.includes(NO_LABEL)) line += `\nNhãn lỗi đã chọn: ${wrong.join(", ")}`;
			return { content: [...(event.content ?? []), { type: "text", text: line }] };
		} catch (e) {
			// Không bao giờ làm hỏng câu quiz vì lỗi ghi file.
			try {
				uiCtx?.ui?.notify?.(`learner-log: không ghi được (${String((e as Error).message ?? e)})`, "warning");
			} catch {
				// bỏ qua
			}
		}
	});

	// ── Tools cho mô hình ──

	pi.registerTool({
		name: "learner_topic",
		label: "learner_topic",
		description:
			"Select the subject + topic being taught and load the learner's saved profile for it. Call it ONCE at the start of a teaching session on a topic (the subject and topic names in Vietnamese are fine). The result is the stored learner profile (per-node state computed from past quiz results, methods tried, recent sessions) or says there is none yet. After this call, every quiz carrying node metadata updates the profile automatically. If a similar profile already exists for the same subject, call again with `key` set to it instead of creating a fragment.",
		promptSnippet:
			"Use learner_topic at the start of a topic to load the saved learner profile and initialize persistent files/session; then pass node/itemId/itemType/phase/difficulty/help/method on every quiz.",
		parameters: Type.Object({
			subject: Type.String({ description: 'Subject, e.g. "Toán".' }),
			topic: Type.String({ description: 'Topic within the subject, e.g. "Phương trình bậc nhất".' }),
			key: Type.Optional(
				Type.String({ description: "Exact key of an existing profile to reuse (as listed by a previous learner_topic result)." }),
			),
		}),
		async execute(_id: string, params: any, _signal: any, _onUpdate: any, ctx: any) {
			setCtx(ctx);
			const c = selectTopic(String(params.subject ?? ""), String(params.topic ?? ""), params.key);
			pendingInject = false; // mô hình đã nhận hồ sơ qua kết quả tool này
			// Tự đặt tên phiên theo chủ đề nếu phiên chưa có tên
			try {
				const existingName = typeof pi.getSessionName === "function" ? (pi.getSessionName() ?? "").trim() : "";
				if (!existingName && typeof pi.setSessionName === "function") {
					const subj = String(c.profile.subject ?? "").replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim();
					const top = String(c.profile.topic ?? "").replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim();
					let autoName = top || subj;
					if (subj && top && !top.toLowerCase().includes(subj.toLowerCase())) {
						autoName = `${subj} — ${top}`;
					}
					if (autoName) {
						pi.setSessionName(autoName.length > 80 ? autoName.slice(0, 80).trim() : autoName);
					}
				}
			} catch { /* không để lỗi đặt tên ảnh hưởng luồng học */ }
			const text = summaryFor(c);
			return {
				content: [{ type: "text" as const, text }],
				details: { key: c.key, buoi: c.buoi, nextBuoi: nextBuoiNumber(c) },
			};
		},
	});

	pi.registerTool({
		name: "learner_method",
		label: "learner_method",
		description:
			"Record the teaching strategy (Method Log) used for a node: when you START a strategy on a node, and when its pre-set success criterion is met (success) or the strategy failed (fail). Changing one dimension at a time (support level, representation, difficulty/pace, speaker role) is the rule. The result shows the strategies already tried on that node and their counts, so the 'at most 3 strategies per node' rule can be checked.",
		promptSnippet: "Use learner_method to log starting a teaching strategy on a node and its success/fail outcome.",
		parameters: Type.Object({
			node: Type.String({ description: 'Knowledge node id, same snake_case id used in quiz, e.g. "chuyen_ve".' }),
			method: Type.String({ description: 'Strategy code from the teaching-strategies skill, e.g. "M-WEX".' }),
			status: Type.Union([Type.Literal("start"), Type.Literal("success"), Type.Literal("fail")], {
				description: "start = begin using it; success/fail = outcome against the criterion set at start.",
			}),
			dimension: Type.Optional(
				Type.Union(
					[Type.Literal("ho_tro"), Type.Literal("bieu_dien"), Type.Literal("do_kho"), Type.Literal("vai_tro")],
					{ description: "The one dimension changed relative to the previous strategy: support, representation, difficulty/pace, speaker role." },
				),
			),
			reason: Type.Optional(Type.String({ description: "Why this strategy / why it changed (one sentence)." })),
			criterion: Type.Optional(Type.String({ description: "Success criterion set BEFORE using it, e.g. 'đúng 2 câu đồng dạng, không gợi ý'." })),
		}),
		async execute(_id: string, params: any, _signal: any, _onUpdate: any, ctx: any) {
			setCtx(ctx);
			if (!cur) throw new Error("Chưa chọn chủ đề: gọi learner_topic trước.");
			const n = ensureBuoi();
			const node = slug(String(params.node ?? "")) || "chung";
			const method = String(params.method ?? "").trim();
			if (!method) throw new Error("Thiếu method.");
			const status = params.status as "start" | "success" | "fail";
			const h = loadHistory(cur);
			const mk = `${node}|${method}`;
			const me = (h.methods[mk] ??= { node, method, tried: 0, success: 0, fail: 0, quizN: 0, quizOk: 0 });
			if (status === "start") me.tried += 1;
			else if (status === "success") me.success += 1;
			else me.fail += 1;
			me.last = status;
			me.lastAt = Date.now();
			if (params.dimension) me.dimension = params.dimension;
			saveHistory(h);
			appendLog({
				event: "method",
				t: Date.now(),
				n,
				node,
				method,
				status,
				dimension: params.dimension ?? null,
				reason: params.reason ?? null,
				criterion: params.criterion ?? null,
			});
			const onNode = Object.values(h.methods).filter((m) => m.node === node);
			const lines = onNode.map((m) => `- ${methodLine(m)}`);
			let text = `Đã ghi Method Log: nút ${node}, ${method}, ${status}.\nPhương pháp đã thử ở nút này:\n${lines.join("\n")}`;
			const distinctTried = onNode.filter((m) => m.tried > 0).length;
			if (distinctTried >= 3) {
				text += "\nĐã thử từ 3 phương pháp ở nút này: theo adaptive-method, không đổi thêm; quay lại chẩn đoán hoặc gợi ý hỏi thầy cô.";
			}
			return { content: [{ type: "text" as const, text }], details: { node, method, status, n } };
		},
	});

	pi.registerTool({
		name: "learner_context",
		label: "learner_context",
		description:
			"Save the learner's goal and context for this topic (goal, time budget, a short note about how they study or what they said about themselves). Only record what the learner actually said. Saved in the learner profile and shown at the start of the next session.",
		promptSnippet: "Use learner_context to save the learner's stated goal / time budget / note for this topic.",
		parameters: Type.Object({
			goal: Type.Optional(Type.String({ description: "What the learner wants (their words)." })),
			timeBudget: Type.Optional(Type.String({ description: 'e.g. "3 tuần, 45 phút mỗi buổi".' })),
			note: Type.Optional(Type.String({ description: "One short note, e.g. a self-report from a behavioural question." })),
		}),
		async execute(_id: string, params: any, _signal: any, _onUpdate: any, ctx: any) {
			setCtx(ctx);
			if (!cur) throw new Error("Chưa chọn chủ đề: gọi learner_topic trước.");
			const n = ensureBuoi();
			const p = loadProfile(cur);
			if (params.goal) p.context.goal = String(params.goal);
			if (params.timeBudget) p.context.timeBudget = String(params.timeBudget);
			if (params.note) {
				p.context.notes.push(String(params.note));
				if (p.context.notes.length > MAX_NOTES) p.context.notes = p.context.notes.slice(-MAX_NOTES);
			}
			saveProfile(p);
			appendLog({ event: "context", t: Date.now(), n, goal: params.goal ?? null, timeBudget: params.timeBudget ?? null, note: params.note ?? null });
			return { content: [{ type: "text" as const, text: "Đã lưu mục tiêu và bối cảnh vào hồ sơ." }], details: { n } };
		},
	});

	// ── Commands ──

	pi.registerCommand("hoc", {
		description: "Chọn chủ đề học: /hoc <môn> | <chủ đề> (không tham số: liệt kê hồ sơ đã có)",
		handler: async (args: string, ctx: any) => {
			setCtx(ctx);
			const text = (args ?? "").trim();
			if (!text) {
				const keys = allKeys();
				ctx.ui.notify(
					keys.length ? `Hồ sơ đã có: ${keys.join(", ")}\nDùng: /hoc <môn> | <chủ đề>` : "Chưa có hồ sơ nào. Dùng: /hoc <môn> | <chủ đề>",
					"info",
				);
				return;
			}
			const asKey = allKeys().includes(slug(text)) ? slug(text) : undefined;
			let subject: string;
			let topic: string;
			if (asKey) {
				const p = readJson<Profile>(profilePath(asKey));
				subject = p?.subject ?? asKey;
				topic = p?.topic ?? asKey;
			} else {
				const parts = text.split("|").map((s) => s.trim());
				if (parts.length < 2 || !parts[0] || !parts[1]) {
					ctx.ui.notify("Dùng: /hoc <môn> | <chủ đề>   (ví dụ: /hoc Toán | Phương trình bậc nhất)", "warning");
					return;
				}
				[subject, topic] = parts;
			}
			try {
				const c = selectTopic(subject, topic, asKey);
				pendingInject = true; // chèn hồ sơ ở tin nhắn kế tiếp
				probeGate = { active: true, count: 0, countAtTurnStart: 0, misses: 0, dontKnowStreak: 0, source: `/hoc ${subject} | ${topic}` };
				resetTeachState("probe");
				ctx.ui.notify(`Đã chọn: ${c.subject} / ${c.topic} (key: ${c.key}). Buổi học bắt đầu bằng 8 câu Probe kiến thức tiên quyết trước khi giảng.`, "info");
			} catch (e) {
				ctx.ui.notify(String((e as Error).message ?? e), "error");
			}
		},
	});

	pi.registerCommand("learner-status", {
		description: "Kiểm tra extension learner-log đang ghi vào thư mục nào",
		handler: async (_args: string, ctx: any) => {
			setCtx(ctx);
			const lines = [
				`cwd: ${ctx.cwd ?? "(không rõ)"}`,
				`.pi data root: ${root ?? "(chưa xác định)"}`,
				`Chủ đề: ${cur ? `${cur.subject} / ${cur.topic} (${cur.key})` : "chưa chọn"}`,
				`Buổi: ${cur?.buoi ?? "chưa mở"}`,
				`Probe gate: ${probeGate?.active ? `${probeGate.count}/${PROBE_TARGET} (đang bắt buộc)` : "không hoạt động"}`,
				`Giai đoạn học: ${learningStage}`,
				`Profile: ${cur ? profilePath(cur.key) : "—"}`,
				`History: ${cur ? historyPath(cur.key) : "—"}`,
				`Log: ${cur && cur.buoi != null ? buoiFile(cur.key, cur.buoi) : "—"}`,
			];
			ctx.ui.notify(lines.join("\n"), "info");
		},
	});

	pi.registerCommand("tongket", {
		description: "Kết thúc & tổng kết buổi học (chỉ dựa trên dữ liệu thật đã ghi trong hồ sơ)",
		handler: async (_args: string, ctx: any) => {
			setCtx(ctx);
			if (!cur) {
				ctx.ui.notify("Chưa có buổi học nào để tổng kết. Dùng /hoc <môn> | <chủ đề> trước.", "warning");
				return;
			}
			requestSummary();
			pi.sendUserMessage("Hãy kết thúc và tổng kết buổi học này (/tongket).", { deliverAs: "followUp" });
		},
	});

	pi.registerCommand("hoso", {
		description: "Xem hồ sơ người học của chủ đề đang chọn",
		handler: async (_args: string, ctx: any) => {
			setCtx(ctx);
			if (!cur) {
				ctx.ui.notify("Chưa chọn chủ đề. Dùng /hoc <môn> | <chủ đề>.", "warning");
				return;
			}
			ctx.ui.notify(`${summaryFor(cur)}\n\nFile: ${profilePath(cur.key)}`, "info");
		},
	});
}