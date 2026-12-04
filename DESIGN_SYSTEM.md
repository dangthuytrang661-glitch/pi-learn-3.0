# DESIGN SYSTEM — `my-learning-space` (Pi Web & Forgetting Radar)

> **Grounded in the Actual Product:** This design system is tailored exclusively for `my-learning-space`—a local, single-user Socratic AI learning workspace (`web/public/index.html`) and its companion FSRS spaced-repetition analytics view (`.pi/data/dashboard.html`). It introduces **zero** invented pages, fake SaaS navigation bars, or unbacked widgets.

---

## 1. Visual Identity & Design Direction

### 1.1 Design Persona: **"Editorial Study Desk" (AI-Native Editorial Workspace)**
Informed by the project's existing design DNA (serif teaching prose paired with a distraction-free workspace, tactile dot-grid canvas, and deep teal accents) and refined via `ui-ux-pro-max` guidelines (*AI-Native UI* + *Academic/Editorial Typography*):

- **Calm, High-Focus Reading Environment:** Teaching sessions in `my-learning-space` involve deep conceptual derivations (*Unconditional Truths → Motivated Discovery*), mathematical formulas (KaTeX), Mermaid dependency graphs, and 8-question diagnostic probes. The UI chrome must recede so the lesson prose and diagnostic cards command full attention.
- **Tactile & Structured Assessment:** Interactive `quiz` and `ask_user_question` cards act as structured "index cards" on the study desk—clearly delineated from conversational prose by subtle elevation, semantic left-border accents, and unambiguous selection affordances.
- **Evidence-First Feedback:** Diagnostic statuses (`CHẮC`, `MỘT PHẦN`, `NGỘ NHẬN`, `CHƯA BIẾT`, `CHƯA DÒ`) and FSRS retention metrics are presented as calm, objective signals rather than gamified arcade badges.
- **Unified Dual-Surface Identity:** Both `web/public/index.html` (live session) and `.pi/data/dashboard.html` (Forgetting Radar static report) share the exact same color tokens, border treatments, and typographic hierarchy.

### 1.2 Core Aesthetic Rules
1. **No Heavy Chrome:** Keep only the single top utility header and bottom composer bar in `index.html`. Do not add sidebars, multi-tab navbars, or floating action buttons.
2. **Prose vs. Control Contrast:** Lesson explanations use an editorial serif typeface (`68ch` measure) for comfortable long-form reading, while interactive cards, tool chips, headers, modals, and data tables use a crisp geometric/humanist sans-serif with `tabular-nums`.
3. **Vector Icons Only:** Replace all structural emojis (`🔧`, `✓`, `⚠`, `📡`) with clean, 1.75px-stroke inline SVGs (Phosphor / Lucide style) sized on a strict token scale (`14px`, `16px`, `20px`).

---

## 2. Color Palette & Semantic Color Tokens

The existing `web/public/index.html` already establishes compact CSS custom properties (`--bg`, `--sf`, `--tx`, `--mu`, `--bd`, `--dot`, `--ac`, `--acs`, `--ok`, `--oks`, `--er`, `--ers`, `--wn`, `--wns`). To maintain backward compatibility while unifying `dashboard.html` and supporting learner node states, the design system preserves and refines these tokens and adds semantic extensions.

### 2.1 Core Surface, Text & Brand Tokens

| Token | Role | Light Mode (Warm Study Paper) | Dark Mode (Deep Slate Ink) | Contrast / Usage Notes |
| :--- | :--- | :--- | :--- | :--- |
| `--bg` | App Canvas Background | `#F6F7F9` | `#0D1117` | Main viewport & modal panel backdrop |
| `--sf` | Elevated Surface / Card | `#FFFFFF` | `#151B23` | Header, footer, `.card`, `.note`, `.c` (dashboard cards) |
| `--sf-hover` | Interactive Surface Hover | `#F0F4F8` | `#1C2430` | Option buttons (`.opt:hover`), menu items |
| `--tx` | Primary Foreground Text | `#101826` | `#E6EDF3` | ≥ 13:1 contrast against `--sf` and `--bg` |
| `--mu` | Muted / Secondary Text | `#526071` | `#919EAB` | ≥ 4.6:1 contrast (WCAG AA compliant for 13–14px text) |
| `--bd` | Default Border & Divider | `#DDE2E9` | `#2A323D` | Card borders, table gridlines, input borders |
| `--dot` | Canvas Dot Grid | `#D5DCE4` | `#1F2731` | 1px radial dot grid on `#chat` (`22px × 22px`) |
| `--ac` | Primary Accent (Deep Teal) | `#0F766E` | `#5EEAD4` | Active focus ring, primary buttons (`.p`), card left accent |
| `--ac-fg` | Text on Primary Accent | `#FFFFFF` | `#082F2C` | High-contrast label text on `button.p` |
| `--acs` | Subtle Accent Surface | `#E0F2F1` | `#12302D` | Selected option background (`.opt.sel`), active topic chip |

> **Critical Contrast Fix from Audit:** In the current `index.html` (line 21), `button.p` sets `color: var(--bg)` (`#f4f6f8` on `#0f766e` in light mode, `#0d1117` on `#5eead4` in dark mode). Explicitly defining `--ac-fg` ensures crisp, guaranteed contrast across themes.

### 2.2 Semantic Feedback & Pedagogical State Tokens

Used across Quiz grading (`.opt.ok`, `.opt.no`), System Notes (`.note.warning`, `.note.error`), Token Meter (`#tok.warn`, `#tok.hot`), Learner Profile node states (`learner-log.ts`), and Forgetting Radar charts (`dashboard.html`):

| Semantic State | Foreground (`--*`) | Surface (`--*s`) | Border (`--*b`) | Light Hex (`FG / Surface`) | Dark Hex (`FG / Surface`) | Applied To |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Success / Solid (`CHẮC`)** | `--ok` | `--oks` | `--okb` | `#15803D` / `#E7F5EC` | `#4ADE80` / `#10281A` | Correct quiz option (`.opt.ok`), node state `CHẮC`, high retention |
| **Warning / Partial (`MỘT PHẦN`)** | `--wn` | `--wns` | `--wnb` | `#A16207` / `#FDF3D7` | `#FACC15` / `#33290C` | Retry banner (`.note.retry`), token meter 70–89%, node `MỘT PHẦN`, due cards bar |
| **Danger / Misconception (`NGỘ NHẬN`)** | `--er` | `--ers` | `--erb` | `#BE123C` / `#FDE8EC` | `#FB7185` / `#35151C` | Wrong quiz option (`.opt.no`), `.note.error`, `Dừng` button (`.d`), token ≥90%, node `NGỘ NHẬN` |
| **Info / Gap (`CHƯA BIẾT`)** | `--in` | `--ins` | `--inb` | `#1D4ED8` / `#EFF6FF` | `#60A5FA` / `#172554` | Honest "I don't know" (`Tôi không biết`) feedback badge, node state `CHƯA BIẾT` |
| **Neutral / Unprobed (`CHƯA DÒ`)** | `--mu` | `--bg` | `--bd` | `#526071` / `#F6F7F9` | `#919EAB` / `#0D1117` | Idle status chip (`.chip.st`), unassessed node `CHƯA DÒ` |

### 2.3 Reference CSS Variable Block (Drop-in Compatible)

```css
:root {
  --bg: #f6f7f9;
  --sf: #ffffff;
  --sf-hover: #f0f4f8;
  --tx: #101826;
  --mu: #526071;
  --bd: #dde2e9;
  --dot: #d5dce4;
  --ac: #0f766e;
  --ac-fg: #ffffff;
  --acs: #e0f2f1;
  --ok: #15803d;
  --oks: #e7f5ec;
  --er: #be123c;
  --ers: #fde8ec;
  --wn: #a16207;
  --wns: #fdf3d7;
  --in: #1d4ed8;
  --ins: #eff6ff;
  --sh: 0 8px 24px rgba(16, 24, 38, 0.12);
  color-scheme: light;
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0d1117;
    --sf: #151b23;
    --sf-hover: #1c2430;
    --tx: #e6edf3;
    --mu: #919eab;
    --bd: #2a323d;
    --dot: #1f2731;
    --ac: #5eead4;
    --ac-fg: #082f2c;
    --acs: #12302d;
    --ok: #4ade80;
    --oks: #10281a;
    --er: #fb7185;
    --ers: #35151c;
    --wn: #facc15;
    --wns: #33290c;
    --in: #60a5fa;
    --ins: #172554;
    --sh: 0 8px 28px rgba(0, 0, 0, 0.45);
    color-scheme: dark;
  }
}
```

---

## 3. Typography System

All UI copy and learning content is primarily in **Vietnamese**, with mathematical notation (KaTeX) and technical identifiers. Every font stack is chosen for native Vietnamese diacritic clarity (`ă`, `â`, `đ`, `ê`, `ô`, `ơ`, `ư` + 5 tone marks) without requiring external font downloads that could fail offline, while allowing optional system/local font enhancements.

### 3.1 Font Stacks

| Token | Stack Definition | Purpose |
| :--- | :--- | :--- |
| `--font-sans` | `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` | Application shell, buttons, chips, interactive quiz/ask cards, modals, tables, and `dashboard.html`. |
| `--font-serif` | `Charter, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif` | Assistant teaching prose (`.m.a .b`) and empty-state welcome heading (`.empty h2`). |
| `--font-mono` | `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace` | Code blocks (`.b code`, `.b pre`), tool execution logs (`pre.log`), extension widgets (`#widgets`), and tabular numbers. |

### 3.2 Type Scale & Hierarchy

| Element / Selector | Font Stack | Size | Line Height | Weight | Measure / Tracking |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Empty State Hero (`.empty h2`)** | `--font-serif` | `26px` (`1.625rem`) | `1.3` | `600` | `max-width: 48ch` |
| **Dashboard Title (`dashboard.html h1`)** | `--font-sans` | `22px` (`1.375rem`) | `1.3` | `700` | `letter-spacing: -0.015em` |
| **KPI Metric Value (`.c.k b`)** | `--font-sans` | `26px` (`1.625rem`) | `1.2` | `700` | `font-variant-numeric: tabular-nums` |
| **Modal Title (`.pn h2`)** | `--font-sans` | `18px` (`1.125rem`) | `1.35` | `700` | `letter-spacing: -0.01em` |
| **App Header Brand (`header h1`)** | `--font-sans` | `17px` (`1.0625rem`) | `1.2` | `700` | `letter-spacing: -0.01em` |
| **Assistant Lesson Prose (`.m.a .b`)** | `--font-serif` | `17px` (`1.0625rem`) | `1.7` | `400` | `max-width: 68ch` |
| **Lesson Heading H2 (`.b h2`)** | `--font-sans` | `19px` (`1.1875rem`) | `1.35` | `700` | `margin: 1.25em 0 0.4em` |
| **Lesson Heading H3 (`.b h3`)** | `--font-sans` | `17px` (`1.0625rem`) | `1.4` | `700` | `margin: 1em 0 0.35em` |
| **Lesson Heading H4 (`.b h4`)** | `--font-sans` | `15px` (`0.9375rem`) | `1.4` | `600` | `margin: 0.85em 0 0.3em` |
| **Interactive Card Question (`.card .q`)** | `--font-sans` | `15.5px` (`0.968rem`) | `1.5` | `600` | `max-width: 65ch` |
| **Standard UI & User Bubble (`body`, `.m.u .b`, `.opt`)** | `--font-sans` | `15px` (`0.9375rem`) | `1.5` | `400` / `500` | User bubble `max-width: 85%` |
| **System Notes & Popovers (`.note`, `.pop`, `table`)** | `--font-sans` | `14px` (`0.875rem`) | `1.5` | `400` | `.note` `max-width: 68ch` |
| **Chips, Metadata & Secondary Labels (`.chip`, `.tool`, `.mu`)** | `--font-sans` | `13px` (`0.8125rem`) | `1.4` | `500` / `600` | `white-space: nowrap` on chips |
| **Meter & Log Previews (`.meter`, `pre.log`)** | `--font-sans` / `--font-mono` | `12px` (`0.75rem`) | `1.4` | `400` | `tabular-nums` on meter |

---

## 4. Spacing, Sizing, and Layout Rules

### 4.1 4px/8px Spatial Rhythm
- **Base unit:** `4px`.
- **Inline control gaps:** `8px` (`gap: 8px` in `<header>`, `.row`, `footer .w`).
- **Component internal padding:**
  - Compact pills/chips (`.chip`, `.tool`): `3px 10px` (`border-radius: 999px`).
  - Standard buttons (`button`): `7px 12px` (`min-height: 36px` desktop, `40px` mobile; `border-radius: 6px`).
  - Interactive option buttons (`.opt`): `10px 14px` (`border-radius: 8px`, `margin: 6px 0`).
  - Interactive cards (`.card`) & Dashboard cards (`.c`): `16px 18px` (`border-radius: 10px`).
  - Modal panels (`.pn`): `22px 24px` (`border-radius: 12px`).
- **Vertical stream rhythm (`#log`):**
  - Message block spacing (`.m`): `margin-bottom: 20px`.
  - Card & Note vertical margin (`.card`, `.note`): `margin: 14px 0`.

### 4.2 Container Widths & Grid Architecture
1. **Main Learning Stream (`web/public/index.html`):**
   - Full-viewport flex column (`height: 100dvh; display: flex; flex-direction: column`).
   - Scrollable `#chat` flex child (`flex: 1; overflow-y: auto; scroll-padding-top: 16px; scroll-padding-bottom: 24px`).
   - Centered content wrapper `.w` (`max-width: 760px; width: 100%; margin: 0 auto`).
   - Within `.w`, assistant prose (`.m.a .b`) and notes (`.note`) are constrained to `max-width: 68ch` for optimal eye-tracking, while diagrams (`.mmd`), tables (`.b table`), and interactive cards (`.card`) can utilize up to the full `760px` container width.
2. **Forgetting Radar Dashboard (`.pi/data/dashboard.html`):**
   - Centered page container (`max-width: 1000px; margin: 0 auto; padding: 24px 16px`).
   - KPI summary grid (`.g`): `display: grid; grid-template-columns: repeat(auto-fit, minmax(155px, 1fr)); gap: 12px`.
   - Two-column responsive pairing for the 14-day Activity and 7-day Upcoming Due bar charts on screens `>= 768px`, stacking to 1 column on mobile.

---

## 5. Component Specifications (Actual Project Components Only)

### 5.1 Top Utility Header (`<header>`)
- **Structure:** Left group (`h1` "Learn", `#cs` connection status chip, `#chips` extension status chips) + flex spacer (`.sp`) + Right group (`#tok` context meter, `#bcmd` Lệnh menu button, `#bnew` Phiên mới button, `#bset` Cài đặt button).
- **Status Chip (`#cs`):**
  - `idle`: Neutral surface (`--bg`), muted text (`--mu`), border (`--bd`).
  - `starting`: Warning surface (`--wns`), amber text (`--wn`), subtle pulse dot.
  - `ready`: Subtle teal surface (`--acs`), deep teal text (`--ac`).
  - `exited` / `error`: Danger surface (`--ers`), crimson text (`--er`).
- **Token Context Meter (`#tok`):**
  - Displays `Ngữ cảnh X% · used/limit` with `font-variant-numeric: tabular-nums` and a `4px` progress track (`.bar > i`).
  - Color thresholds: `< 70%` (`--ac` teal), `70%–89%` (`.warn` → `--wn` amber), `>= 90%` (`.hot` → `--er` crimson).

### 5.2 Chat Stream Messages (`.m.u`, `.m.a`) & Markdown Elements
- **User Bubble (`.m.u .b`):** Right-aligned, `background: var(--tx); color: var(--bg)`, `padding: 9px 14px`, `border-radius: 12px 12px 3px 12px`, `max-width: 85%`.
- **Assistant Prose (`.m.a .b`):**
  - Distinct heading levels (`h2`, `h3`, `h4`) rendered in `--font-sans` to contrast with `--font-serif` paragraphs.
  - Code blocks (`.b pre`): `background: var(--sf)`, `border: 1px solid var(--bd)`, `border-radius: 8px`, `padding: 12px 14px`, horizontal scroll on overflow.
  - Blockquotes (`.b blockquote`): `border-left: 3px solid var(--ac)`, `background: var(--sf)`, `padding: 6px 14px`, `border-radius: 0 6px 6px 0`.
  - Mermaid containers (`.mmd`): `background: var(--sf)`, `border: 1px solid var(--bd)`, `border-radius: 8px`, `padding: 12px`, centered SVG with horizontal overflow protection.

### 5.3 Tool Execution Chips (`details.tool`)
- Compact inline disclosure pill (`border-radius: 99px` when closed; expands cleanly when opened).
- Uses inline SVG status icons instead of emojis:
  - Running: spinner/wrench SVG in `--ac`.
  - Completed: checkmark SVG in `--ok`.
  - Error (`.tool.bad`): alert triangle SVG in `--er`, border `--er`.

### 5.4 Interactive Graded Quiz Card (`quizCard` → `.card`)
- **Container:** `background: var(--sf)`, `border: 1px solid var(--bd)`, `border-left: 4px solid var(--ac)`, `border-radius: 10px`, `padding: 16px 18px`.
- **Header Row:** Question text (`.q`) + subtle mode badge (`Chọn 1 đáp án` for `single-select` or `Chọn nhiều đáp án` for `multi-select`).
- **Option Buttons (`.opt`):**
  - Left-aligned flex layout with an explicit visual indicator:
    - Single-select: circular radio indicator (`16px × 16px` ring) + `1-based` index number + label + optional `<small>` description.
    - Multi-select: rounded square checkbox indicator (`16px × 16px`) + `1-based` index number + label + optional `<small>` description.
  - **States:**
    - Default: `background: var(--sf)`, `border: 1px solid var(--bd)`.
    - Hover (`:not(:disabled):hover`): `background: var(--sf-hover)`, `border-color: var(--ac)`.
    - Selected (`.opt.sel`): `background: var(--acs)`, `border-color: var(--ac)`, filled indicator.
    - Correct after grading (`.opt.ok`): `background: var(--oks)`, `border-color: var(--ok)`, `color: var(--tx)` with `✓` icon in `--ok`.
    - Wrong after grading (`.opt.no`): `background: var(--ers)`, `border-color: var(--er)`, `color: var(--tx)` with `✗` icon in `--er`.
- **Note Field (`details.n` — `Ghi chú (tùy chọn)`):**
  - Positioned clearly above the action row (or accessible before committing) so learners can jot down their thought process before answering.
- **Action Row (`.row`):**
  - `Gửi đáp án` (`.p` primary button, shown in `multi-select` mode or when note field is active).
  - `Tôi không biết` (secondary neutral button with subtle border): never styled as an error; when clicked, displays calm feedback (`Không sao, đây là chỗ cần học.`) and reveals only the correct option(s) (`.ok`) without marking anything `.no`.

### 5.5 Interactive Un-graded Ask Card (`askCard` → `.card`)
- Same `.card` container as Quiz Card, with a distinct left-border or header label (`Câu hỏi mở / Tuỳ chọn`) so the learner knows it is **not** a graded test.
- Includes option buttons (`.opt`), the custom text input (`input[type=text]` with placeholder `Khác (gõ câu trả lời của bạn)`), and `Gửi` button (`.p`).

### 5.6 System Notes & Learner Profile Summaries (`.note`)
- **Variants:**
  - `.note.sys`: Default neutral card (`background: var(--sf)`, `border: 1px solid var(--bd)`).
  - `.note.warning` / `.note.retry`: Amber surface (`--wns`), border (`--wn`).
  - `.note.error`: Crimson surface (`--ers`), border (`--er`), structured `.eh` title, collapsible `<details>` raw error trace, and `Gửi lại tin nhắn trước` button.
- **Learner Profile & Probe Summary Formatting:**
  - When `note()` receives a Learner Profile block (`HỒ SƠ NGƯỜI HỌC` / `[Hồ sơ]`), knowledge node state tags (`CHẮC`, `MỘT PHẦN`, `NGỘ NHẬN`, `CHƯA BIẾT`, `CHƯA DÒ`) are visually badged using their semantic state colors (Section 2.2) so the learner can scan their diagnostic graph at a glance.

### 5.7 Bottom Composer (`<footer>`)
- Contains `#widgets` (monospace status lines from extensions, hidden when empty so it adds zero dead space) and `.w` flex row (`textarea#in` + `button#go`).
- `#in`: `min-height: 40px`, `max-height: 150px`, `padding: 9px 12px`, `border-radius: 8px`, smooth focus ring (`outline: 2px solid var(--ac)`).
- `#go`: Primary `Gửi` (`button.p`) when idle; switches to destructive outline `Dừng` (`button.d`) when `running === true`.

### 5.8 Modals (`#ovs`, `#ovh`) & Popovers (`#menu`, `#tokpop`)
- **Modals (`.ov > .pn`):**
  - Backdrop `.ov`: `background: rgba(13, 17, 23, 0.55)`, `backdrop-filter: blur(2px)`.
  - Panel `.pn`: `background: var(--sf)`, `border: 1px solid var(--bd)`, `box-shadow: var(--sh)`, `max-width: 600px`, `border-radius: 12px`.
  - Form rows (`.f`): 2-column grid (`130px 1fr`) on desktop, stacking to 1-column (`grid-template-columns: 1fr`) on screens `< 520px`.
- **Popovers (`#menu`, `#tokpop`):**
  - `background: var(--sf)`, `border: 1px solid var(--bd)`, `box-shadow: var(--sh)`, `border-radius: 10px`.
  - Dynamically positioned relative to `#bcmd` / `#tok` (or anchored inside a relative header action wrapper) so they never overlap wrapped header rows.

### 5.9 Forgetting Radar Dashboard Components (`.pi/data/dashboard.html`)
- **KPI Cards (`.c.k`):** `background: var(--sf)`, `border: 1px solid var(--bd)`, `border-radius: 10px`, `padding: 14px 16px`. Large `tabular-nums` value (`26px` bold) above muted `13px` label.
- **Bar Charts (`.bars > .bar`):**
  - 14-day review activity bars use `var(--ac)` (Deep Teal).
  - 7-day upcoming due bars use `var(--wn)` (Amber) when due count > 0, or `var(--bd)` when 0.
- **Category Progress & Weakness Tables (`.c.t table`):**
  - Clean horizontal borders (`border-bottom: 1px solid var(--bd)`), `padding: 8px 10px`, right-aligned numeric columns (`tabular-nums`), and `8px`-tall rounded progress track (`.pb > i` with `background: var(--ac)`).

### 5.10 Document Import & Reader Modal (`#ovd` — Requirement 1)
- **Purpose:** Provides a graphical interface for `forgetting_radar` document actions (`ingest`, `sources`, `source_read`, `search`) without requiring terminal paths or raw JSON inspection.
- **Layout (`max-width: 760px` modal panel `.pn.lg`):**
  - **Import Bar:** File picker (`accept=".pdf,.doc,.docx,.pptx,.txt,.md"`) + optional Category input + `Nhập tài liệu` primary button (`.p`). Displays clear inline error alerts (`.note.error`) if a scanned PDF cannot be extracted or if an unsupported format is selected.
  - **Two-Pane Reader Body (stacking on `< 640px`):**
    - **Left Sidebar (`220px`):** List of imported documents (`sources`), showing title, category badge, chunk count, and created cards count.
    - **Right Reader Pane (`1fr`):** Paginated chunk viewer (`source_read` by `from`/`to` ordinals) rendered in readable typography (`15.5px/1.65`, `max-width: 65ch`), with chunk navigation (`← Đoạn trước` / `Đoạn tiếp →`), keyword search input (`search`), and a `Tạo nháp Flashcard từ tài liệu này` action button that sends a targeted prompt to the agent.

### 5.11 Flashcard Manager & AI Draft Preview/Approval (`#ovf` & `.card.draft` — Requirement 4)
- **Purpose:** Exposes SQLite flashcard CRUD (`add`, `edit`, `delete`, `list`, `category_*`) and the mandatory AI draft confirmation step (`draft_list`, `draft_edit`, `draft_approve`, `draft_reject`).
- **Modal Structure (`#ovf`, `max-width: 760px`):**
  - **Segmented Header Tabs:**
    1. `Thẻ ghi nhớ (N)` — Filter by Category (`category_list`) and search query; "+ Tạo thẻ mới" form (`prompt`, `answer`, `explanation`, `category`, `tags`); card list with inline `Sửa` (`edit`) and two-step `Xóa` (`delete` with explicit `Xác nhận xóa` button setting `confirm: true`).
    2. `Nháp AI chờ duyệt (M)` — Badge counter highlighted in `--wn` when `pending > 0`.
- **AI Draft Preview & Confirmation Card (`.draft-item` inside `#ovf` and inline in `#log` when `draft_add` completes):**
  - Displays each proposed draft (`id`, `category` pill, source chunk reference, editable `prompt`, `answer`, and `explanation`).
  - **Batch & Per-Card Controls:** Checkbox selection, inline `Lưu chỉnh sửa` (`draft_edit`), `Duyệt đã chọn` / `Duyệt tất cả` (`draft_approve` → `.p` primary button), and `Từ chối` (`draft_reject` → `.d` danger outline).
  - Never saves AI-generated cards to active FSRS `items` without explicit user click on `Duyệt`.

### 5.12 Surprise Quiz Control & Actionable Notification Banner (Requirements 2 & 6)
- **Surprise Quiz Settings Section (in `#ovs` Settings Modal & `Lệnh ▾ → Surprise Quiz`):**
  - **Enable/Disable Switch:** Clear checkbox/toggle `Bật kiểm tra đột xuất (Surprise Quiz)` mapped to `settings_set(key="surprise_quiz_enabled", value="on"|"off")`.
  - **Mode Selector (visible/enabled when active):** Radio/select between:
    - `Bắt buộc (mandatory)` — *"Chỉ được Làm ngay hoặc Hoãn 30 phút (tối đa 3 lần)"*.
    - `Thông báo trước (notify)` — *"Cho phép Làm ngay, Để sau, Tối nay, Dời lịch hoặc Bỏ qua"*.
  - **Review Reminders Toggle:** Checkbox `Nhắc khi có thẻ FSRS đến hạn ôn` (`review_reminders_enabled`).
- **Actionable Notification Banner / Card (`.note.notif` in `#chat` / header bar):**
  - Triggered when the 60s poller (`notify_check`) or page load detects an actionable `review` or `surprise_quiz` notification in SQLite.
  - Styled with `--acs` / `--ac` border for `review` and `--wns` / `--wn` border for `surprise_quiz`.
  - **Interactive Response Buttons (wired to `notif_respond`):**
    - If `kind === "surprise_quiz"` and `mode === "mandatory"`: renders **only** `Làm ngay` (`.p`) and `Làm sau 30 phút (còn X lượt)` (disabled if `snooze_count >= max_snooze`).
    - If `mode === "notify"` or `kind === "review"`: renders `Làm ngay` (`.p`), `30 phút nữa`, `Tối nay (20:00)`, `Để sau (+2h)`, and `Bỏ qua`.
    - Clicking `Làm ngay` calls `notif_respond(choice="study_now")` and immediately dispatches the corresponding study/surprise-quiz prompt to the agent.

### 5.13 Lesson Completion & Structured Knowledge Summary (Requirement 3)
- **Trigger Control:**
  - `Lệnh ▾ → Kết thúc & Tổng kết buổi học` (and natural-language end phrases in chat).
- **Visual Presentation in `#log`:**
  1. **AI Structured Knowledge Summary (`.m.a .b`):** Rendered with distinct `h2`/`h3` hierarchy covering strictly verified session content: (1) *Kiến thức đã khóa chặt (Dependency Graph)*, (2) *Lộ trình đã đi qua*, and (3) *Nguồn tài liệu & Gợi ý đào sâu*.
  2. **Final Learner Profile Card (`.note.profile-final`):** Renders the `custom_message` (`learner-profile-final` / `learner-profile-after-probe`) with semantic node badges (`CHẮC`, `MỘT PHẦN`, `NGỘ NHẬN`, `CHƯA BIẾT`, `CHƯA DÒ`) and persistence confirmation (`✅ Đã tự động lưu: Hồ sơ người học, log_even, Learning History`).

### 5.14 Reliable Dashboard Access (Requirement 5)
- **Server Route (`GET /dashboard`):** `web/server.js` regenerates and serves `.pi/data/dashboard.html` directly at `http://localhost:3210/dashboard`.
- **UI Entry Points:**
  - Top header / `Lệnh ▾` menu item `Forgetting Radar (Dashboard)` opens `/dashboard` reliably in a new tab (or modal iframe) and any `/radar` notification in `#log` includes an interactive `Mở Dashboard ↗` button/link.

---

## 6. Navigation, Responsive Behavior, and Accessibility Standards

### 6.1 Responsive Breakpoints
| Breakpoint | Target Viewports | Layout Rules |
| :--- | :--- | :--- |
| **`< 520px` (Small Mobile)** | `375px–519px` | Header wraps cleanly into 2 structured rows (Row 1: Brand + Status chip; Row 2: Token meter + Action buttons). Modal form grid `.f` stacks to 1 column (`1fr`). Chat padding reduces to `16px 12px`. |
| **`520px–767px` (Large Mobile / Small Tablet)** | `520px–767px` | Single-row or graceful wrap header; popovers constrained to `max-width: calc(100vw - 24px)`. Dashboard KPI grid shows 2–3 columns. |
| **`>= 768px` (Desktop / Tablet Landscape)** | `768px–1440px+` | Single-row header; `#chat` centered column (`760px`); Dashboard (`1000px`) displays 6 KPI cards in one row and side-by-side activity/due charts. |

### 6.2 Interaction States & Keyboard Accessibility (WCAG 2.2 AA)
1. **Visible Focus Indicator:** Every interactive element (`button`, `input`, `textarea`, `summary`, `.opt`) MUST display `outline: 2px solid var(--ac); outline-offset: 2px` on `:focus-visible`. Never suppress focus outlines without replacement.
2. **Modal & Popover Keyboard Contract:**
   - Pressing `Escape` closes whichever overlay is active (`#menu`, `#tokpop`, `#ovs`, `#ovh`).
   - Clicking the `.ov` backdrop outside `.pn` closes `#ovs` and `#ovh`.
   - Opening `#ovs` or `#ovh` moves keyboard focus to the first input (`#prov` or `#hs`); closing returns focus to the trigger button (`#bset` or `#bcmd`).
   - `#ovs` and `#ovh` carry `role="dialog"`, `aria-modal="true"`, and `aria-labelledby`.
3. **Touch & Click Targets:**
   - Option buttons (`.opt`) have a minimum height of `44px`.
   - Header and modal buttons have a minimum height of `36px` on desktop and `40px` on coarse pointers (`@media (pointer: coarse)`).
4. **Reduced Motion (`prefers-reduced-motion: reduce`):**
   - Disable smooth width/transform animations on `.meter .bar i` and pulsing indicators when reduced motion is requested.
5. **Non-Color State Identification:**
   - Quiz grading never relies on green/red background color alone: correct options prepend a `✓` symbol and bold status label (`Đúng.`), wrong options prepend `✗` (`Chưa đúng.`), and `Tôi không biết` uses a distinct neutral message (`Không sao, đây là chỗ cần học.`).

---

## 7. Consistent Design Rules Across Existing Pages

| Rule Area | `web/public/index.html` (Main Workspace) | `.pi/data/dashboard.html` (Forgetting Radar) |
| :--- | :--- | :--- |
| **Theme Switching** | Automatic via `@media (prefers-color-scheme: dark)` using shared `:root` tokens. | Automatic via `@media (prefers-color-scheme: dark)` using the exact same `:root` tokens. |
| **Primary Brand Accent** | `--ac` (`#0F766E` light / `#5EEAD4` dark) for primary buttons, focus rings, and card borders. | `--ac` (`#0F766E` light / `#5EEAD4` dark) for activity bars and category progress bars (replaces `#4F6EF7`). |
| **Warning / Due Accent** | `--wn` (`#A16207` light / `#FACC15` dark) for retry notices and context meter ≥70%. | `--wn` for 7-day upcoming due bars (replaces hardcoded `#F79009`). |
| **Card Geometry** | `background: var(--sf)`, `border: 1px solid var(--bd)`, `border-radius: 10px`. | `background: var(--sf)`, `border: 1px solid var(--bd)`, `border-radius: 10px`. |
| **Numeric Alignment** | `font-variant-numeric: tabular-nums` on `#tok`, `#tokpop` tables, and retry countdowns. | `font-variant-numeric: tabular-nums` on `.c.k b` KPI numbers, bar labels, and table counts. |
| **Cross-Navigation** | When `/radar` finishes generating `dashboard.html`, display a direct clickable action/hint in the notification card. | Include a subtle header link back to `http://localhost:3210` (`← Quay lại Pi Web`). |


---

## 10. Cập nhật v3.2 (light theme, điều hướng sidebar, AI Tools Center)

Giao diện luôn sáng (nền #FAFBF8, viền #E8EDE8, chữ #1D3832; mint #35B99A, lime #C6F36B, lavender #E8E5FA, coral #F4A477). Sidebar có 3 nhóm: Không gian học tập, Công cụ học tập, Cá nhân. Có 3 màn hình trong cùng một trang: chat (mặc định), Dashboard và AI Tools Center. Các nút `#bnew`, `#bfl`, `#bdash`, `#bses`, `#bset` là phần tử gốc nên handler cũ không đổi. AI Tools gọi `send('/<skill> <yêu cầu>')` với tên lệnh lấy từ danh sách `commands` mà Pi trả về, nên chỉ chạy skill thật đã được nạp. Quy tắc 1.2 mục 1 ("không sidebar") được thay bằng mục này.


---

## 11. Cập nhật v3.3 (Step 7 trong giao diện Pipi)

Step 7.1 đến 7.4 đã được đưa vào giao diện v3.2/v3.3 (sidebar + Pipi), dùng lại các biến màu và bo góc của hệ thiết kế (`--r-md/--r-lg/--r-xl`, `--acs/--lavs/--mint`). Khối CSS riêng nằm trong `<style id="step7">`, tiền tố giữ nguyên: `rv-`, `dn-`, `up-`, `att-`.

- **Ôn thẻ (`#rv-ov`)**: mở từ sidebar (`#brv`), menu Lệnh, hoặc thẻ nhắc ôn. Thẻ lật 3D, mặt trước vạch mint, mặt sau vạch lavender; 4 nút chấm là nút “tactile” (viền 2px + bóng 3px) cùng họ với `.opt`: Again = `--er`, Hard = `--wn`, Good = `--ok`, Easy = `--in`.
- **Tải tài liệu (`#up-ov`)**: mở từ sidebar (`#bup`), menu Lệnh, hoặc nút kẹp giấy `#att-btn`. Vùng chọn tệp viền nét đứt màu mint. Trạng thái dùng `.up-info / .up-ok / .up-err`.
- **Nút kẹp giấy (`#att-btn`)**: nằm bên trái ô nhập, dạng tròn 40px (44px trên màn cảm ứng) trong viên thuốc `footer .w`. Ẩn cùng ô nhập ở Trang chủ và AI Tools.
- **Thông báo máy tính (`#dn-row`)**: hàng trong Cài đặt, nhóm “Kiểm tra đột xuất & Nhắc nhở”, đường kẻ đứt phía trên.
- Khi một modal Step 7 mở, `#side`, `#homeview`, `#toolsview` cũng bị vô hiệu hóa (inert) cùng header, chat, footer.
- Phím Esc đóng được Ôn thẻ và Tải tài liệu kể cả khi focus đã rơi ra ngoài hộp thoại.
