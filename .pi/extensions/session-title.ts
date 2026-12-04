/**
 * session-title — cho phép AI tự đặt tên ngắn gọn, khái quát nội dung cho phiên học.
 *
 * Dùng `pi.setSessionName(...)` có sẵn của Pi (ghi `session_info` vào file .jsonl của phiên),
 * nên tên phiên hiện ngay trong "Lịch sử trò chuyện" và vẫn cho phép người học đổi tên thủ công.
 */

import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Type } from "@sinclair/typebox";

const MAX_TITLE_LEN = 80;

function sanitizeTitle(raw: string): string {
	let s = String(raw ?? "")
		.replace(/[\x00-\x1f\x7f]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
	// Bỏ dấu ngoặc kép/nháy đơn hoặc markdown thừa bọc ngoài tiêu đề
	s = s.replace(/^["'`*#:\-–—\s]+/, "").replace(/["'`*\s]+$/, "").trim();
	if (s.length > MAX_TITLE_LEN) {
		s = s.slice(0, MAX_TITLE_LEN).trim();
	}
	return s;
}

export default function (pi: ExtensionAPI) {
	pi.registerTool({
		name: "set_session_title",
		label: "set_session_title",
		description:
			"Set a concise, human-readable title summarizing the session's main topic (4–8 words in Vietnamese, e.g. 'Tạo slide: Data Mining', 'Học SQL cơ bản', 'Ôn tập FSRS: Đạo hàm'). Call ONCE near the start of a new session if the session does not already have a name. Do not overwrite an existing user-chosen name unless the user explicitly asks to rename the session.",
		promptSnippet:
			"Use set_session_title once on the first turn of a new session to give it a short, descriptive Vietnamese summary title (4–8 words).",
		parameters: Type.Object({
			title: Type.String({
				description:
					'Short descriptive title (4–8 words, max 80 chars), e.g. "Tạo slide: Data Mining" or "Ôn tập FSRS: Lượng giác".',
			}),
			force: Type.Optional(
				Type.Boolean({
					description: "Set true only if the user explicitly asked to rename an already-named session.",
				}),
			),
		}),
		async execute(_id: string, params: any) {
			const cleaned = sanitizeTitle(params?.title);
			if (!cleaned) {
				return {
					content: [{ type: "text" as const, text: "Tiêu đề trống, chưa đặt tên phiên." }],
					details: { ok: false, reason: "empty" },
				};
			}

			const existing = typeof pi.getSessionName === "function" ? (pi.getSessionName() ?? "").trim() : "";
			if (existing && !params?.force) {
				return {
					content: [
						{
							type: "text" as const,
							text: `Phiên đã có tên "${existing}", giữ nguyên (dùng force: true nếu người học yêu cầu đổi tên).`,
						},
					],
					details: { ok: true, skipped: true, name: existing },
				};
			}

			if (typeof pi.setSessionName === "function") {
				pi.setSessionName(cleaned);
			}
			return {
				content: [{ type: "text" as const, text: `Đã đặt tên phiên: "${cleaned}".` }],
				details: { ok: true, name: cleaned },
			};
		},
	});
}
