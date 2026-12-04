/**
 * cloud-guard — lớp bảo vệ bổ sung khi chạy PI Learn trên server cloud (PI_LEARN_CLOUD_MODE=1).
 *
 * - Chặn tuyệt đối các công cụ chạy lệnh/ghi file (bash, powershell, edit, write).
 * - Giới hạn công cụ `read` chỉ được đọc thư mục skills (chỉ đọc) và thư mục uploads riêng
 *   của đúng người dùng hiện tại (PI_LEARN_UPLOADS_DIR), ngăn đọc `.env`, `users.json`,
 *   dữ liệu của người dùng khác hoặc file hệ thống (`/etc`, `/proc`, ...).
 * - Khi chạy local (không đặt PI_LEARN_CLOUD_MODE=1), extension không can thiệp bất kỳ lệnh nào.
 */

import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const FORBIDDEN_TOOLS = new Set(["bash", "powershell", "edit", "write"]);

function normKey(p: string): string {
	let resolved = path.resolve(p);
	try {
		resolved = fs.realpathSync(resolved);
	} catch {
		// File chưa tồn tại hoặc không truy cập được -> dùng đường dẫn đã resolve
	}
	return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function isInside(target: string, parent: string): boolean {
	return target === parent || target.startsWith(parent + path.sep);
}

export default function cloudGuard(pi: ExtensionAPI) {
	if (process.env.PI_LEARN_CLOUD_MODE !== "1") return;

	pi.on("tool_call", async (event: any, ctx: any) => {
		const name = String(event?.toolName ?? "");
		if (FORBIDDEN_TOOLS.has(name)) {
			return {
				block: true,
				reason: `Công cụ "${name}" đã bị khóa trên bản web trực tuyến vì lý do bảo mật. Hãy trả lời trực tiếp bằng Markdown/HTML/Mermaid trong khung trò chuyện.`,
			};
		}

		if (name !== "read") return undefined;

		const rawPath = String(event?.input?.path ?? "").trim();
		if (!rawPath) {
			return { block: true, reason: "Thiếu đường dẫn tệp cần đọc." };
		}

		let expanded = rawPath.replace(/^@+/, "").trim();
		if (expanded === "~") expanded = os.homedir();
		else if (expanded.startsWith("~/") || (process.platform === "win32" && expanded.startsWith("~\\"))) {
			expanded = path.join(os.homedir(), expanded.slice(2));
		}

		const cwd = path.resolve(ctx?.cwd || process.cwd());
		const target = path.isAbsolute(expanded) ? expanded : path.resolve(cwd, expanded);
		const targetKey = normKey(target);

		const allowedRoots: string[] = [
			normKey(path.join(cwd, ".pi", "skills")),
			normKey(path.join(cwd, ".agents", "skills")),
		];
		const userUploads = process.env.PI_LEARN_UPLOADS_DIR?.trim();
		if (userUploads) {
			allowedRoots.push(normKey(userUploads));
		}

		const allowed = allowedRoots.some((root) => isInside(targetKey, root));
		if (!allowed) {
			return {
				block: true,
				reason:
					"Trên bản web trực tuyến, công cụ đọc tệp chỉ được phép truy cập tài liệu người học đã tải lên hoặc hướng dẫn kỹ năng. Hãy dùng forgetting_radar (sources/source_read/search) để đọc tài liệu người học đã tải.",
			};
		}

		return undefined;
	});
}
