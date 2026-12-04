#!/usr/bin/env python3
"""Kiểm thử end-to-end backend Forgetting Radar (chạy: python3 selftest.py). Dùng DB tạm, không đụng dữ liệu thật."""
import json, os, subprocess, sys, tempfile, importlib.util
from datetime import datetime, timedelta
from pathlib import Path

BACKEND = Path(__file__).with_name("forgetting_radar.py")
TMP = tempfile.mkdtemp(prefix="fr-test-")
os.environ["PI_LEARN_DATA_DIR"] = TMP
ENV = dict(os.environ, PI_LEARN_DATA_DIR=TMP)
SPEC = importlib.util.spec_from_file_location("forgetting_radar", BACKEND)
FR = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(FR)
PASS = FAIL = 0


def run(*args, now=None, expect_ok=True):
    env = dict(ENV)
    if now:
        env["PI_LEARN_NOW"] = now.isoformat()

    p = subprocess.run(
        [sys.executable, str(BACKEND), *map(str, args)],
        capture_output=True,
        text=True,
        env=env,
        encoding="utf-8",
        errors="replace",
    )

    output = p.stdout.strip()
    decoder = json.JSONDecoder()
    results = []
    pos = 0

    while pos < len(output):
        while pos < len(output) and output[pos].isspace():
            pos += 1

        if pos >= len(output):
            break

        try:
            obj, end = decoder.raw_decode(output, pos)
            results.append(obj)
            pos = end
        except json.JSONDecodeError as e:
            raise RuntimeError(
                f"Lệnh {' '.join(map(str, args))} có đầu ra JSON không hợp lệ.\n"
                f"STDOUT:\n{p.stdout}\nSTDERR:\n{p.stderr}"
            ) from e

    if not results:
        raise RuntimeError(
            f"Lệnh {' '.join(map(str, args))} không trả JSON.\n"
            f"STDOUT:\n{p.stdout}\nSTDERR:\n{p.stderr}"
        )

    return results[-1]


def check(name, cond, detail=""):
    global PASS, FAIL
    if cond:
        PASS += 1; print("  ✓", name)
    else:
        FAIL += 1; print("  ✗", name, detail)


def jf(name, obj):
    p = Path(TMP) / name
    p.write_text(json.dumps(obj, ensure_ascii=False), encoding="utf-8")
    return str(p)


print("== Lỗi cũ: lệnh due ==")
r = run("due"); check("due chạy được trên DB rỗng", r["ok"] and r["count"] == 0, r)

print("== Category ==")
r = run("category_add", "--name", "Khai phá dữ liệu"); check("tạo category", r["ok"], r); cat1 = r["category_id"]
check("trùng tên bị từ chối", not run("category_add", "--name", "khai phá dữ liệu")["ok"])
r = run("category_edit", "--id", cat1, "--name", "Data Mining"); check("đổi tên", r["ok"], r)

print("== Flashcard CRUD ==")
r = run("add", "--category", "Data Mining", "--prompt", "TF-IDF là gì?", "--answer", "Trọng số từ theo tần suất và độ hiếm"); check("thêm thẻ", r["ok"], r); i1 = r["item_id"]
check("thẻ trùng bị chặn", not run("add", "--category", "Data Mining", "--prompt", "tf-idf là gì?", "--answer", "x")["ok"])
r = run("edit", "--id", i1, "--explanation", "Term Frequency - Inverse Document Frequency"); check("sửa thẻ", r["ok"], r)
r = run("get", "--id", i1); check("đọc lại thẻ đã sửa", r["item"]["explanation"].startswith("Term"), r)
r = run("add", "--topic", "Tư duy phân tích", "--prompt", "MECE là gì?", "--answer", "Không chồng chéo, không bỏ sót"); check("--topic cũ vẫn dùng được", r["ok"], r); i2 = r["item_id"]
check("xóa thẻ cần xác nhận", not run("delete", "--id", i2)["ok"])
r = run("delete", "--id", i2, "--confirm"); check("xóa thẻ sau xác nhận", r["ok"], r)
check("category còn thẻ không xóa ngầm", not run("category_delete", "--id", cat1)["ok"])
r = run("category_list"); check("category_list có số thẻ", any(c["cards"] == 1 for c in r["categories"]), r)

print("== Tài liệu nguồn (TXT/DOCX/PPTX/PDF/PDF scan OCR) ==")
txt = Path(TMP) / "bai1.txt"
txt.write_text("\n".join(f"Đoạn {i}: Machine learning học từ dữ liệu. Overfitting xảy ra khi mô hình học thuộc." for i in range(1, 40)), encoding="utf-8")
r = run("ingest", "--path", txt, "--category", "Machine Learning"); check("ingest txt", r["ok"] and r["chunks"] >= 1, r); sid = r["source_id"]
try:
    from docx import Document
    d = Document(); d.add_paragraph("Silhouette đo chất lượng phân cụm."); dp = Path(TMP) / "a.docx"; d.save(dp)
    check("ingest docx", run("ingest", "--path", dp)["ok"])
    from pptx import Presentation
    pr = Presentation(); s = pr.slides.add_slide(pr.slide_layouts[1]); s.shapes.title.text = "Apriori"; s.placeholders[1].text = "Support và confidence"; pp = Path(TMP) / "a.pptx"; pr.save(pp)
    r = run("ingest", "--path", pp); check("ingest pptx", r["ok"], r)
    check("pptx có đánh dấu slide", "[Slide 1]" in run("source_read", "--source-id", r["source_id"], "--from", 1, "--to", 1)["chunks"][0]["content"])
except ImportError as e:
    print("  (bỏ qua docx/pptx:", e, ")")
try:
    from PIL import Image, ImageDraw, ImageFont
    img = Image.new("RGB", (1200, 400), "white"); dr = ImageDraw.Draw(img)
    try:
        f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 48)
    except Exception:
        f = ImageFont.load_default()
    dr.text((40, 100), "Gradient descent minimizes the loss function", fill="black", font=f)
    scan = Path(TMP) / "scan.pdf"; img.save(scan, "PDF", resolution=150)
    r = run("ingest", "--path", scan)
    check(
        "PDF scan bị từ chối đúng yêu cầu",
        not r["ok"] and "chỉ hỗ trợ PDF có văn bản" in r.get("error", ""),
        r,
    )
    
except Exception as e:
    print("  (bỏ qua OCR:", e, ")")
check("search nhiều từ khóa", run("search", "--query", "overfitting học thuộc")["matches"] != [])
r = run("sources"); check("liệt kê nguồn", len(r["sources"]) >= 1, r)
r = run("source_read", "--source-id", sid, "--from", 1, "--to", 1); check("đọc đoạn nguồn", r["ok"] and r["chunks"], r)

print("== AI đề xuất thẻ -> người học duyệt ==")
cards = [
    {"prompt": "Overfitting là gì?", "answer": "Mô hình học thuộc dữ liệu train, kém trên dữ liệu mới", "category": "Machine Learning", "source_id": sid, "chunk_ordinal": 1},
    {"prompt": "Machine learning học từ gì?", "answer": "Từ dữ liệu", "category": "Machine Learning", "source_id": sid, "chunk_ordinal": 1},
    {"prompt": "Bias-variance tradeoff?", "answer": "Đánh đổi giữa sai lệch và phương sai", "category": "Machine Learning", "source_id": sid, "chunk_ordinal": 1},
    {"prompt": "Thẻ lỗi thiếu answer"},
]
r = run("draft_add", "--cards-file", jf("cards.json", cards), "--batch", "b1"); check("lưu nháp (bỏ thẻ lỗi)", r["ok"] and len(r["draft_ids"]) == 3 and len(r["skipped"]) == 1, r)
d_ids = r["draft_ids"]
check("nháp chưa thành thẻ", run("list", "--category", "Machine Learning")["count"] == 0)
check("sửa nháp", run("draft_edit", "--draft-id", d_ids[2], "--answer", "Cân bằng sai lệch – phương sai")["ok"])
check("từ chối 1 nháp", run("draft_reject", "--ids", d_ids[1])["ok"])
r = run("draft_approve", "--ids", f"{d_ids[0]},{d_ids[2]}"); check("duyệt 2 nháp -> 2 thẻ", len(r["created_item_ids"]) == 2, r)
check("thẻ duyệt giữ liên kết nguồn", run("get", "--id", r["created_item_ids"][0])["item"]["source_id"] == sid)
check("không còn nháp chờ", run("draft_list")["drafts"] == [])
ml_ids = r["created_item_ids"]

print("== FSRS + Study History + điểm yếu ==")
extra = []
for k in range(5):
    extra.append(run("add", "--category", "Machine Learning", "--prompt", f"Khái niệm {k}?", "--answer", f"Đáp án {k}", "--source-id", sid, "--chunk-ordinal", 2)["item_id"])
base = datetime.now().astimezone().replace(hour=12, minute=0, second=0, microsecond=0)
r = run("review", "--item-id", i1, "--rating", 3, "--confidence", 80, "--correct", 1, now=base); check("review Good", r["ok"], r)
for _ in range(3):
    run("review", "--item-id", ml_ids[0], "--rating", 1, "--confidence", 20, "--correct", 0, now=base)
for k, iid in enumerate(extra):
    run("review", "--item-id", iid, "--rating", 3 if k % 2 else 2, "--confidence", 60, "--correct", 1, now=base)
dn = run("due", now=base)["items"]
check("thẻ vừa ôn (Good) không còn trong danh sách đến hạn", i1 not in [x["id"] for x in dn], dn)
check("thẻ Again vẫn đến hạn sớm (10 phút) chứ không biến mất", ml_ids[0] in [x["id"] for x in run("due", now=base + timedelta(minutes=30))["items"]])
h = run("history", "--days", 3650); check("history có log", len(h["reviews"]) >= 9, h)
w = run("weak"); check("thẻ hay quên xếp đầu điểm yếu", w["weak_items"] and w["weak_items"][0]["item_id"] == ml_ids[0], w)
st = run("stats"); check("stats", st["summary"]["total"] >= 8 and st["summary"]["lapses"] >= 3, st)
cnt = run("list", "--limit", 100)["items"]
check("reps/lapses lưu đúng", [x for x in cnt if x["id"] == ml_ids[0]][0]["lapses"] == 3)

print("== AI Test Generator ==")
r = run("test_context", "--mode", "manual", "--category", "Machine Learning", "--count", 6)
check("context gồm thẻ + đoạn nguồn + điểm yếu", r["ok"] and r["items"] and r["source_chunks"] and r["weak_summary"], r)
check("thẻ yếu được ưu tiên đứng đầu", r["items"][0]["id"] == ml_ids[0])
qs = [
    {"item_id": ml_ids[0], "type": "mcq", "prompt": "Overfitting nghĩa là?", "options": ["Học thuộc train", "Thiếu dữ liệu", "Chạy chậm"], "answer": "Học thuộc train", "explanation": "..."},
    {"item_id": extra[0], "type": "short", "prompt": "Nêu khái niệm 0", "answer": "Đáp án 0"},
    {"chunk_id": r["source_chunks"][0]["chunk_id"], "type": "short", "prompt": "Từ đoạn tài liệu", "answer": "x"},
]
t = run("test_create", "--questions-file", jf("q.json", qs), "--title", "Test ML"); check("tạo bài kiểm tra", t["ok"] and len(t["questions"]) == 3, t)
tid, qids = t["test_id"], [q["question_id"] for q in t["questions"]]
check("câu hỏi trỏ tới item không tồn tại bị chặn", not run("test_create", "--questions-json", json.dumps([{"item_id": 99999, "prompt": "x", "answer": "y"}]))["ok"])
ans = [{"question_id": qids[0], "user_answer": "Thiếu dữ liệu", "correct": False, "confidence": 80},
       {"question_id": qids[1], "user_answer": "Đáp án 0", "correct": True, "confidence": 90},
       {"question_id": qids[2], "dont_know": True}]
s = run("test_submit", "--test-id", tid, "--answers-file", jf("a.json", ans)); check("nộp bài + chấm điểm", s["ok"] and s["score"] == 33.3 and len(s["missed"]) == 2, s)
check("kết quả test cập nhật FSRS cho thẻ liên quan", len(s["fsrs_updates"]) == 2)
h = run("history", "--item-id", ml_ids[0]); check("Study History ghi origin=test", any(x["origin"] == "test" for x in h["reviews"]), h)
check("không nộp hai lần", not run("test_submit", "--test-id", tid, "--answers-file", jf("a.json", ans))["ok"])
check("test_get / test_list", run("test_get", "--test-id", tid)["ok"] and run("test_list")["tests"][0]["status"] == "completed")
w2 = run("weak"); check("sai trong test làm tăng điểm yếu", w2["weak_items"][0]["item_id"] == ml_ids[0])

print("== Settings + Surprise Quiz ==")
check("mặc định TẮT", run("settings")["settings"]["surprise_quiz_enabled"] == "0")
r = run("notify_check", "--force", now=base + timedelta(minutes=30)); check("TẮT: không tạo quiz đột xuất", not any(n["kind"] == "surprise_quiz" for n in r["actionable"]) and any("TẮT" in s for s in r["skipped"]), r)
check("TẮT: vẫn tạo nhắc ôn FSRS", any(n["kind"] == "review" for n in r["actionable"]), r)
check("TẮT: vẫn tự yêu cầu test được", run("test_context", "--mode", "manual", "--count", 3)["ok"])
check("giá trị settings sai bị từ chối", not run("settings_set", "--key", "surprise_mode", "--value", "abc")["ok"])
run("settings_set", "--key", "surprise_quiz_enabled", "--value", "on")
run("settings_set", "--key", "surprise_mode", "--value", "mandatory")
night = base.replace(hour=23, minute=30)
r = run("surprise_check", "--force", now=night); check("giờ yên tĩnh: không quấy rầy", not any(n["kind"] == "surprise_quiz" for n in r["actionable"]), r)
later = base + timedelta(days=1)
r = run("surprise_check", "--force", now=later); sq = [n for n in r["actionable"] if n["kind"] == "surprise_quiz"]
check("BẬT + bắt buộc: tạo quiz đột xuất", len(sq) == 1 and sq[0]["mode"] == "mandatory", r); nid = sq[0]["id"]
check("không tạo trùng khi đang chờ", run("surprise_check", "--force", now=later)["created"] == [])
check("bắt buộc: không cho Bỏ qua", not run("notif_respond", "--notification-id", nid, "--choice", "skip", now=later)["ok"])
r = run("notif_respond", "--notification-id", nid, "--choice", "30_minutes", now=later); check("bắt buộc: làm sau 30 phút", r["ok"] and r["status"] == "rescheduled", r)
check("chưa nhắc lại trước 30 phút", not any(n["id"] == nid for n in run("notif_list", now=later + timedelta(minutes=10))["notifications"]))
check("nhắc lại sau 30 phút", any(n["id"] == nid for n in run("notif_list", now=later + timedelta(minutes=31))["notifications"]))
t1 = later + timedelta(minutes=31)
run("notif_respond", "--notification-id", nid, "--choice", "30_minutes", now=t1); t2 = t1 + timedelta(minutes=31)
run("notif_respond", "--notification-id", nid, "--choice", "30_minutes", now=t2); t3 = t2 + timedelta(minutes=31)
check("bắt buộc: hết lượt hoãn thì phải làm", not run("notif_respond", "--notification-id", nid, "--choice", "30_minutes", now=t3)["ok"])
r = run("notif_respond", "--notification-id", nid, "--choice", "study_now", now=t3); check("làm ngay", r["ok"] and r["status"] == "accepted", r)
sc = run("test_context", "--mode", "surprise", "--count", 3, now=t3); check("quiz đột xuất lấy ngữ cảnh từ kiến thức đã ôn", sc["ok"] and all(i["review_count"] > 0 for i in sc["items"]), sc)
fresh = run("add", "--category", "Machine Learning", "--prompt", "Chưa học bao giờ?", "--answer", "x")["item_id"]
bad = run("test_create", "--mode", "surprise", "--questions-json", json.dumps([{"item_id": fresh, "prompt": "p", "answer": "a"}]))
check("quiz đột xuất không được hỏi thẻ chưa ôn", not bad["ok"], bad)
qs2 = [{"item_id": i["id"], "prompt": f"Câu về {i['prompt']}", "answer": i["answer"]} for i in sc["items"]]
t = run("test_create", "--mode", "surprise", "--notification-id", nid, "--questions-json", json.dumps(qs2), now=t3)
s = run("test_submit", "--test-id", t["test_id"], "--answers-json", json.dumps([{"question_id": q["question_id"], "correct": True, "confidence": 85} for q in t["questions"]]), now=t3)
check("nộp quiz đột xuất thành công", s["ok"] and s["score"] == 100.0, s)
n = [x for x in run("notif_list", "--all")["notifications"] if x["id"] == nid][0]; check("trạng thái notification = completed", n["status"] == "completed", n)
run("settings_set", "--key", "surprise_mode", "--value", "notify")
d2 = later + timedelta(days=1)
r = run("surprise_check", "--force", now=d2); n2 = [n for n in r["actionable"] if n["kind"] == "surprise_quiz"]
check("chế độ thông báo trước", n2 and n2[0]["mode"] == "notify", r)
nid2 = n2[0]["id"]
r = run("notif_respond", "--notification-id", nid2, "--choice", "tonight", now=d2.replace(hour=10)); check("Tonight", r["ok"] and r["status"] == "rescheduled", r)
r = run("notif_respond", "--notification-id", nid2, "--choice", "reschedule", "--minutes", 90, now=d2); check("dời lịch tùy ý", r["ok"], r)
r = run("notif_respond", "--notification-id", nid2, "--choice", "skip", now=d2); check("chế độ thông báo: được Bỏ qua", r["ok"] and r["status"] == "skipped", r)
check("notif_sent đánh dấu đã gửi", run("notif_sent", "--notification-id", nid2)["ok"])
run("settings_set", "--key", "surprise_quiz_enabled", "--value", "off")
r = run("surprise_check", "--force", now=d2 + timedelta(days=2)); check("TẮT lại: không tạo thêm", not any(n["kind"] == "surprise_quiz" for n in r["actionable"]), r)
print("== Quiet Hours ==")

quiet_cfg = {
    "quiet_hours_enabled": "1",
    "quiet_start": "22:30",
    "quiet_end": "07:00",
}

# Test 1: Bật Quiet Hours, lúc 23:00
night = base.replace(hour=23, minute=0)
FR.local_now = lambda: night
check(
    "Quiet Hours bật: 23:00 bị giới hạn",
    FR.in_quiet_hours(quiet_cfg) is True
)

# Test 2: Bật Quiet Hours, lúc 10:00
morning = base.replace(hour=10, minute=0)
FR.local_now = lambda: morning
check(
    "Quiet Hours bật: 10:00 không bị giới hạn",
    FR.in_quiet_hours(quiet_cfg) is False
)

# Test 3: Tắt Quiet Hours, lúc 23:00
disabled_cfg = dict(quiet_cfg, quiet_hours_enabled="0")
FR.local_now = lambda: night
check(
    "Quiet Hours tắt: 23:00 không bị giới hạn",
    FR.in_quiet_hours(disabled_cfg) is False
)
print("== Dashboard + daemon ==")
r = run("dashboard"); check("dashboard ghi file HTML", r["ok"] and Path(r["html_path"]).exists(), r)
html = Path(r["html_path"]).read_text(encoding="utf-8")
check("HTML có số liệu", "Tổng flashcards" in html and "Kiến thức cần chú ý" in html and str(r["data"]["total"]) in html)
r = run("daemon", "--once"); check("daemon --once chạy được", r["ok"], r)

print("== Step 4.2.1: Schema Migration (archived_at) + Transaction Helper (_tx) ==")
import sqlite3 as _sq

# 1) Fresh DB contains archived_at and idx_items_active
fresh_dir = Path(TMP) / "step421_fresh"
FR.DATA = fresh_dir
FR.DB = fresh_dir / "forgetting-radar.sqlite3"
c_fresh = FR.conn()
try:
    has_col_fresh = "archived_at" in FR.cols(c_fresh, "items")
    has_idx_fresh = bool(c_fresh.execute("SELECT 1 FROM sqlite_master WHERE type='index' AND name='idx_items_active'").fetchone())
    check("fresh DB có cột archived_at và index idx_items_active", has_col_fresh and has_idx_fresh)
finally:
    c_fresh.close()

# 2) Simulated existing v2 database without archived_at
v2_dir = Path(TMP) / "step421_v2"
v2_dir.mkdir(parents=True, exist_ok=True)
v2_db_path = v2_dir / "forgetting-radar.sqlite3"
raw_v2 = _sq.connect(v2_db_path)
try:
    raw_v2.executescript("""
    CREATE TABLE categories(id INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE COLLATE NOCASE,description TEXT DEFAULT '',created_at TEXT NOT NULL);
    CREATE TABLE items(id INTEGER PRIMARY KEY,kind TEXT NOT NULL DEFAULT 'flashcard',topic TEXT NOT NULL,
      prompt TEXT NOT NULL,answer TEXT NOT NULL,explanation TEXT DEFAULT '',source TEXT DEFAULT '',
      tags TEXT DEFAULT '[]',created_at TEXT NOT NULL,category_id INTEGER REFERENCES categories(id),
      source_id INTEGER,chunk_ordinal INTEGER,updated_at TEXT);
    CREATE TABLE schedules(item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
      card_json TEXT NOT NULL,due TEXT NOT NULL,stability REAL,difficulty REAL,reps INTEGER DEFAULT 0,
      lapses INTEGER DEFAULT 0,state INTEGER DEFAULT 0,last_review TEXT);
    CREATE TABLE reviews(id INTEGER PRIMARY KEY,item_id INTEGER REFERENCES items(id) ON DELETE CASCADE,
      rating INTEGER,confidence INTEGER,response TEXT,correct INTEGER,reviewed_at TEXT,due_after TEXT,
      origin TEXT DEFAULT 'review',test_id INTEGER);
    CREATE TABLE sources(id INTEGER PRIMARY KEY,title TEXT,path TEXT,topic TEXT,content TEXT,created_at TEXT);
    CREATE TABLE chunks(id INTEGER PRIMARY KEY,source_id INTEGER REFERENCES sources(id) ON DELETE CASCADE,ordinal INTEGER,content TEXT);
    CREATE TABLE drafts(id INTEGER PRIMARY KEY,batch TEXT NOT NULL,category TEXT NOT NULL,
      prompt TEXT NOT NULL,answer TEXT NOT NULL,explanation TEXT DEFAULT '',source_id INTEGER,chunk_ordinal INTEGER,
      status TEXT NOT NULL DEFAULT 'pending',item_id INTEGER,created_at TEXT NOT NULL);
    CREATE TABLE tests(id INTEGER PRIMARY KEY,title TEXT,mode TEXT NOT NULL DEFAULT 'manual',
      status TEXT NOT NULL DEFAULT 'generated',notification_id INTEGER,scope TEXT DEFAULT '{}',
      created_at TEXT NOT NULL,completed_at TEXT,score REAL);
    CREATE TABLE test_questions(id INTEGER PRIMARY KEY,test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
      item_id INTEGER REFERENCES items(id) ON DELETE SET NULL,chunk_id INTEGER,qtype TEXT DEFAULT 'mcq',
      prompt TEXT NOT NULL,options TEXT DEFAULT '[]',answer TEXT NOT NULL,explanation TEXT DEFAULT '',
      user_answer TEXT,correct INTEGER,confidence INTEGER,dont_know INTEGER DEFAULT 0,answered_at TEXT);
    CREATE TABLE notifications(id INTEGER PRIMARY KEY,kind TEXT NOT NULL,mode TEXT DEFAULT '',
      title TEXT,message TEXT,status TEXT NOT NULL DEFAULT 'pending',scheduled_for TEXT NOT NULL,sent_at TEXT,
      snooze_count INTEGER DEFAULT 0,choice TEXT,created_at TEXT NOT NULL,resolved_at TEXT);
    CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
    INSERT INTO settings(key,value) VALUES('_migrated_v2','1');
    INSERT INTO categories(id,name,description,created_at) VALUES(1,'Toán rời rạc','Đồ thị','2026-11-17T00:00:00+00:00');
    INSERT INTO items(id,kind,topic,prompt,answer,explanation,created_at,category_id)
      VALUES(1,'flashcard','Toán rời rạc','Đồ thị Euler là gì?','Qua mọi cạnh đúng 1 lần','Lý thuyết đồ thị','2026-11-17T00:00:00+00:00',1),
            (2,'flashcard','Toán rời rạc','Cây khung là gì?','Đồ thị con liên thông không chu trình','','2026-11-17T00:00:00+00:00',1);
    INSERT INTO schedules(item_id,card_json,due,stability,difficulty,reps,lapses,state,last_review)
      VALUES(1,'{"state":2}','2026-11-20T00:00:00+00:00',4.5,5.1,2,0,2,'2026-11-17T00:00:00+00:00'),
            (2,'{"state":1}','2026-11-18T00:00:00+00:00',1.2,6.0,1,1,1,'2026-11-17T00:00:00+00:00');
    INSERT INTO reviews(id,item_id,rating,confidence,response,correct,reviewed_at,due_after,origin)
      VALUES(1,1,3,85,'ok',1,'2026-11-17T00:00:00+00:00','2026-11-20T00:00:00+00:00','review'),
            (2,2,1,40,'sai',0,'2026-11-17T00:00:00+00:00','2026-11-18T00:00:00+00:00','review');
    INSERT INTO drafts(id,batch,category,prompt,answer,status,created_at)
      VALUES(1,'batch-v2','Toán rời rạc','Định lý bắt tay?','Tổng bậc bằng 2 lần số cạnh','pending','2026-11-17T00:00:00+00:00');
    INSERT INTO tests(id,title,mode,status,created_at,score)
      VALUES(1,'Test đồ thị','manual','completed','2026-11-17T00:00:00+00:00',100.0);
    INSERT INTO test_questions(id,test_id,item_id,prompt,answer,correct)
      VALUES(1,1,1,'Câu hỏi Euler','Qua mọi cạnh đúng 1 lần',1);
    """)
    raw_v2.commit()
finally:
    raw_v2.close()

FR.DATA = v2_dir
FR.DB = v2_db_path
c_v2 = FR.conn()
try:
    check("DB v2 cũ tự động migrate thêm cột archived_at và idx_items_active",
          "archived_at" in FR.cols(c_v2, "items") and bool(c_v2.execute("SELECT 1 FROM sqlite_master WHERE type='index' AND name='idx_items_active'").fetchone()))
    counts = {t: c_v2.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
              for t in ("categories", "items", "schedules", "reviews", "drafts", "tests", "test_questions")}
    check("toàn bộ bản ghi cũ (cards, schedules, reviews, drafts, categories, tests) được bảo toàn",
          counts == {"categories": 1, "items": 2, "schedules": 2, "reviews": 2, "drafts": 1, "tests": 1, "test_questions": 1}, counts)
    arch_vals = [r["archived_at"] for r in c_v2.execute("SELECT archived_at FROM items ORDER BY id")]
    check("các thẻ hiện có giữ trạng thái active (archived_at IS NULL)", arch_vals == [None, None], arch_vals)
finally:
    c_v2.close()

# 5) Running migration repeatedly is safe and idempotent
for _ in range(3):
    c_rep = FR.conn()
    c_rep.close()
c_after = FR.conn()
try:
    counts_after = {t: c_after.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
                    for t in ("categories", "items", "schedules", "reviews", "drafts", "tests", "test_questions")}
    s_keys = [r["key"] for r in c_after.execute("SELECT key FROM settings")]
    cfg_exposed = FR.cfg_get(c_after)
    check("chạy conn() lặp lại nhiều lần an toàn, không làm hỏng dữ liệu hay tạo thêm sentinel",
          counts_after == {"categories": 1, "items": 2, "schedules": 2, "reviews": 2, "drafts": 1, "tests": 1, "test_questions": 1}
          and s_keys == ["_migrated_v2"], s_keys)
    check("không lộ cờ migration vào settings của người dùng",
          not any(k.startswith("_") for k in cfg_exposed) and set(cfg_exposed.keys()) == set(FR.SETTINGS_DEFAULTS.keys()), cfg_exposed)
finally:
    c_after.close()

# 7) Transaction helper (_tx) commits on success and rolls back on exception
tx_res = FR._tx(lambda c: c.execute("INSERT INTO categories(name,description,created_at) VALUES(?,?,?)",
                                    ("Tổ hợp", "Đã commit", "2026-11-19T00:00:00+00:00")).lastrowid)
c_chk = FR.conn()
try:
    has_committed = bool(c_chk.execute("SELECT 1 FROM categories WHERE id=? AND name='Tổ hợp'", (tx_res,)).fetchone())
    check("_tx commit thành công khi hàm hoàn tất", has_committed)
finally:
    c_chk.close()

rolled_back = False
try:
    def _fail_tx(c):
        c.execute("INSERT INTO categories(name,description,created_at) VALUES(?,?,?)",
                  ("Xác suất lỗi", "Phải rollback", "2026-11-19T00:00:00+00:00"))
        raise ValueError("Lỗi nghiệp vụ giả lập")
    FR._tx(_fail_tx)
except ValueError:
    rolled_back = True
c_chk = FR.conn()
try:
    not_persisted = c_chk.execute("SELECT 1 FROM categories WHERE name='Xác suất lỗi'").fetchone() is None
    check("_tx rollback toàn bộ thay đổi khi xảy ra ngoại lệ", rolled_back and not_persisted)
finally:
    c_chk.close()

# 8) Busy/locked retry behavior is bounded and does not retry unrelated exceptions
transient_calls = 0
def _transient_lock(c):
    global transient_calls
    transient_calls += 1
    if transient_calls < 3:
        raise _sq.OperationalError("database is locked")
    c.execute("INSERT INTO categories(name,description,created_at) VALUES(?,?,?)",
              ("Sau khi hết lock", "Thành công ở lần 3", "2026-11-19T00:00:00+00:00"))
    return transient_calls

res_transient = FR._tx(_transient_lock, retries=4, base_delay=0.001)
check("_tx tự động thử lại khi gặp lỗi SQLite busy/locked tạm thời và commit khi hết lock",
      res_transient == 3 and transient_calls == 3)

always_locked_calls = 0
exhausted_raised = False
def _always_locked(_c):
    global always_locked_calls
    always_locked_calls += 1
    raise _sq.OperationalError("database is busy")

try:
    FR._tx(_always_locked, retries=3, base_delay=0.001)
except _sq.OperationalError:
    exhausted_raised = True
check("_tx giới hạn số lần thử lại (bounded retry) và ném lỗi khi hết lượt",
      exhausted_raised and always_locked_calls == 3, always_locked_calls)

non_lock_calls = 0
non_lock_raised = False
def _non_lock_err(_c):
    global non_lock_calls
    non_lock_calls += 1
    raise _sq.OperationalError("near \"FROM\": syntax error")

try:
    FR._tx(_non_lock_err, retries=4, base_delay=0.001)
except _sq.OperationalError:
    non_lock_raised = True
check("_tx không thử lại đối với lỗi OperationalError không phải busy/locked",
      non_lock_raised and non_lock_calls == 1, non_lock_calls)

print("== Step 4.2.2: Core Item (create_item) & FSRS Helpers (apply_review) ==")
step422_dir = Path(TMP) / "step422"
FR.DATA = step422_dir
FR.DB = step422_dir / "forgetting-radar.sqlite3"

def run422(*args, now=None):
    env = dict(ENV, PI_LEARN_DATA_DIR=str(step422_dir))
    if now:
        env["PI_LEARN_NOW"] = now.isoformat()
    p = subprocess.run(
        [sys.executable, str(BACKEND), *map(str, args)],
        capture_output=True,
        text=True,
        env=env,
        encoding="utf-8",
        errors="replace",
    )
    return json.loads(p.stdout.strip())

# 1) Creating an active card with valid prompt and answer succeeds
r_valid = run422("add", "--category", "Cấu trúc dữ liệu", "--prompt", "  AVL Tree là gì?  ", "--answer", "  Cây nhị phân tìm kiếm tự cân bằng  ")
check("tạo thẻ active với prompt và answer hợp lệ thành công", r_valid["ok"] is True and isinstance(r_valid.get("item_id"), int), r_valid)
card1_id = r_valid["item_id"]

# 2) Empty and whitespace-only prompts are rejected (both CLI and direct create_item)
r_empty_p = run422("add", "--category", "Cấu trúc dữ liệu", "--prompt", "", "--answer", "Đáp án hợp lệ")
r_ws_p = run422("add", "--category", "Cấu trúc dữ liệu", "--prompt", "   \t\n  ", "--answer", "Đáp án hợp lệ")
direct_ws_p_err = False
try:
    FR._tx(lambda c: FR.create_item(c, "Cấu trúc dữ liệu", "   ", "Đáp án hợp lệ"))
except ValueError:
    direct_ws_p_err = True
check("prompt rỗng hoặc chỉ chứa khoảng trắng bị từ chối",
      not r_empty_p["ok"] and not r_ws_p["ok"] and direct_ws_p_err, (r_empty_p, r_ws_p))

# 3) Empty and whitespace-only answers are rejected (both CLI and direct create_item)
r_empty_a = run422("add", "--category", "Cấu trúc dữ liệu", "--prompt", "Câu hỏi hợp lệ?", "--answer", "")
r_ws_a = run422("add", "--category", "Cấu trúc dữ liệu", "--prompt", "Câu hỏi hợp lệ?", "--answer", "  \t\n ")
direct_ws_a_err = False
try:
    FR._tx(lambda c: FR.create_item(c, "Cấu trúc dữ liệu", "Câu hỏi hợp lệ?", "   "))
except ValueError:
    direct_ws_a_err = True
check("answer rỗng hoặc chỉ chứa khoảng trắng bị từ chối",
      not r_empty_a["ok"] and not r_ws_a["ok"] and direct_ws_a_err, (r_empty_a, r_ws_a))

# 4) Creating an active duplicate is rejected
r_dup_active = run422("add", "--category", "Cấu trúc dữ liệu", "--prompt", "avl tree là gì?", "--answer", "Bản trùng")
check("tạo thẻ trùng câu hỏi với thẻ active bị từ chối kèm existing_item_id",
      not r_dup_active["ok"] and r_dup_active.get("existing_item_id") == card1_id, r_dup_active)

# 5) Reviewing an active card updates FSRS state and creates expected review record
r_rev1 = run422("review", "--item-id", card1_id, "--rating", 3, "--confidence", 85, "--correct", 1)
c_422 = FR.conn()
try:
    sch_before = dict(c_422.execute("SELECT * FROM schedules WHERE item_id=?", (card1_id,)).fetchone())
    revs_before = [dict(x) for x in c_422.execute("SELECT * FROM reviews WHERE item_id=?", (card1_id,)).fetchall()]
finally:
    c_422.close()
check("review thẻ active cập nhật FSRS schedule và tạo bản ghi review",
      r_rev1["ok"] is True and sch_before["reps"] == 1 and sch_before["last_review"] is not None and len(revs_before) == 1,
      (r_rev1, sch_before))

# 6) Simulate archiving card1_id directly in isolated test DB; archived card does NOT block new active card with same prompt/category
FR._tx(lambda c: c.execute("UPDATE items SET archived_at=? WHERE id=?", ("2026-11-21T15:00:00+00:00", card1_id)))
r_recreate = run422("add", "--category", "Cấu trúc dữ liệu", "--prompt", "AVL Tree là gì?", "--answer", "Định nghĩa mới sau khi thẻ cũ đã archive")
card2_id = r_recreate.get("item_id")
c_422 = FR.conn()
try:
    old_arch = c_422.execute("SELECT archived_at FROM items WHERE id=?", (card1_id,)).fetchone()["archived_at"]
    new_arch = c_422.execute("SELECT archived_at FROM items WHERE id=?", (card2_id,)).fetchone()["archived_at"] if card2_id else "missing"
finally:
    c_422.close()
check("thẻ đã archive không chặn tạo thẻ active mới cùng prompt và category (thẻ cũ vẫn giữ archived_at)",
      r_recreate["ok"] is True and card2_id != card1_id and old_arch == "2026-11-21T15:00:00+00:00" and new_arch is None,
      r_recreate)

# 7) Reviewing an archived card is rejected and leaves its schedule and review history unchanged
r_rev_arch = run422("review", "--item-id", card1_id, "--rating", 1, "--confidence", 20, "--correct", 0)
c_422 = FR.conn()
try:
    sch_after = dict(c_422.execute("SELECT * FROM schedules WHERE item_id=?", (card1_id,)).fetchone())
    revs_after = [dict(x) for x in c_422.execute("SELECT * FROM reviews WHERE item_id=?", (card1_id,)).fetchall()]
finally:
    c_422.close()
check("review thẻ đã archive bị từ chối và giữ nguyên 100% schedule + lịch sử review của thẻ đó",
      not r_rev_arch["ok"] and "archived" in r_rev_arch.get("error", "").lower()
      and sch_after == sch_before and revs_after == revs_before,
      (r_rev_arch, sch_after, revs_after))

# 8) Reviewing a nonexistent card is rejected
r_rev_missing = run422("review", "--item-id", 999999, "--rating", 3)
check("review thẻ không tồn tại bị từ chối",
      not r_rev_missing["ok"] and "999999" in r_rev_missing.get("error", ""), r_rev_missing)

# 9) Failed review operations (e.g. invalid rating or mid-transaction error) leave no partial writes
c_422 = FR.conn()
try:
    sch2_before = dict(c_422.execute("SELECT * FROM schedules WHERE item_id=?", (card2_id,)).fetchone())
    rev_total_before = c_422.execute("SELECT COUNT(*) FROM reviews").fetchone()[0]
    items_total_before = c_422.execute("SELECT COUNT(*) FROM items").fetchone()[0]
finally:
    c_422.close()

r_rev_bad_rating = run422("review", "--item-id", card2_id, "--rating", 99)
mid_tx_failed = False
try:
    def _mid_fail(c):
        FR.apply_review(c, card2_id, 3, 90, "ok", 1)
        raise RuntimeError("Lỗi giả lập sau apply_review")
    FR._tx(_mid_fail)
except RuntimeError:
    mid_tx_failed = True

c_422 = FR.conn()
try:
    sch2_after = dict(c_422.execute("SELECT * FROM schedules WHERE item_id=?", (card2_id,)).fetchone())
    rev_total_after = c_422.execute("SELECT COUNT(*) FROM reviews").fetchone()[0]
    items_total_after = c_422.execute("SELECT COUNT(*) FROM items").fetchone()[0]
finally:
    c_422.close()
check("thao tác review thất bại không để lại bất kỳ dữ liệu ghi dở dang (partial writes) nào",
      not r_rev_bad_rating["ok"] and mid_tx_failed
      and sch2_after == sch2_before and rev_total_after == rev_total_before and items_total_after == items_total_before,
      (r_rev_bad_rating, sch2_after, rev_total_after))

print("== Step 4.2.3: Flashcard & Category CRUD (Archive-aware) ==")
step423_dir = Path(TMP) / "step423"
FR.DATA = step423_dir
FR.DB = step423_dir / "forgetting-radar.sqlite3"

def run423(*args, now=None):
    env = dict(ENV, PI_LEARN_DATA_DIR=str(step423_dir))
    if now:
        env["PI_LEARN_NOW"] = now.isoformat()
    p = subprocess.run(
        [sys.executable, str(BACKEND), *map(str, args)],
        capture_output=True,
        text=True,
        env=env,
        encoding="utf-8",
        errors="replace",
    )
    return json.loads(p.stdout.strip())

# Setup categories and cards
c_alg = run423("category_add", "--name", "Thuật toán", "--description", "Cấu trúc & giải thuật")["category_id"]
c_net = run423("category_add", "--name", "Mạng máy tính", "--description", "TCP/IP")["category_id"]
id_a = run423("add", "--category", "Thuật toán", "--prompt", "Dijkstra tìm gì?", "--answer", "Đường đi ngắn nhất từ 1 đỉnh", "--tags", "graph,shortest")["item_id"]
id_b = run423("add", "--category", "Thuật toán", "--prompt", "Bellman-Ford khác Dijkstra điểm nào?", "--answer", "Xử lý được cạnh trọng số âm")["item_id"]
id_c = run423("add", "--category", "Mạng máy tính", "--prompt", "TCP 3-way handshake gồm?", "--answer", "SYN, SYN-ACK, ACK")["item_id"]

# Review id_a and create a test_question referencing id_a so we can verify full preservation after archive
run423("review", "--item-id", id_a, "--rating", 3, "--confidence", 90, "--correct", 1)
t_423 = run423("test_create", "--questions-json", json.dumps([
    {"item_id": id_a, "prompt": "Hỏi về Dijkstra", "answer": "Đường đi ngắn nhất"}
]))
tq_id = t_423["questions"][0]["question_id"]

# 1) get_card() returns active cards
r_get_active = run423("get", "--id", id_a)
check("get_card trả về thẻ active bình thường",
      r_get_active["ok"] is True and r_get_active["item"]["id"] == id_a and r_get_active["item"]["prompt"] == "Dijkstra tìm gì?",
      r_get_active)

# 2) edit_card() edits active cards successfully and preserves FSRS schedule & reviews
c_423 = FR.conn()
try:
    sch_a_pre_edit = dict(c_423.execute("SELECT * FROM schedules WHERE item_id=?", (id_a,)).fetchone())
    rev_a_pre_edit = [dict(r) for r in c_423.execute("SELECT * FROM reviews WHERE item_id=?", (id_a,)).fetchall()]
finally:
    c_423.close()

r_edit_ok = run423("edit", "--id", id_a, "--answer", "Đường đi ngắn nhất từ nguồn đơn (trọng số không âm)", "--explanation", "Dùng hàng đợi ưu tiên")
c_423 = FR.conn()
try:
    sch_a_post_edit = dict(c_423.execute("SELECT * FROM schedules WHERE item_id=?", (id_a,)).fetchone())
    rev_a_post_edit = [dict(r) for r in c_423.execute("SELECT * FROM reviews WHERE item_id=?", (id_a,)).fetchall()]
finally:
    c_423.close()
check("edit_card cập nhật thẻ active và giữ nguyên FSRS schedule + review history",
      r_edit_ok["ok"] is True and sch_a_post_edit == sch_a_pre_edit and rev_a_post_edit == rev_a_pre_edit
      and not run423("edit", "--id", id_a, "--prompt", "   ")["ok"],
      r_edit_ok)

# 5) delete_card() archives an active card (sets archived_at timestamp)
r_del_a = run423("delete", "--id", id_a, "--confirm")
check("delete_card thực hiện soft-archive thẻ active và gán archived_at hợp lệ",
      r_del_a["ok"] is True and r_del_a.get("deleted_item_id") == id_a and r_del_a.get("archived") is True and bool(r_del_a.get("archived_at")),
      r_del_a)
arch_ts_a = r_del_a["archived_at"]

# 6, 7, 8, 9) Archiving preserves item row/ID, FSRS schedule, review history, and test_questions references
c_423 = FR.conn()
try:
    item_a_row = c_423.execute("SELECT * FROM items WHERE id=?", (id_a,)).fetchone()
    sch_a_row = c_423.execute("SELECT * FROM schedules WHERE item_id=?", (id_a,)).fetchone()
    rev_a_rows = [dict(r) for r in c_423.execute("SELECT * FROM reviews WHERE item_id=?", (id_a,)).fetchall()]
    tq_row = c_423.execute("SELECT * FROM test_questions WHERE id=?", (tq_id,)).fetchone()
finally:
    c_423.close()
check("archive giữ nguyên bản ghi và ID trong bảng items kèm archived_at",
      item_a_row is not None and item_a_row["id"] == id_a and item_a_row["archived_at"] == arch_ts_a,
      dict(item_a_row) if item_a_row else None)
check("archive giữ nguyên 100% trạng thái FSRS trong bảng schedules",
      sch_a_row is not None and dict(sch_a_row) == sch_a_post_edit,
      dict(sch_a_row) if sch_a_row else None)
check("archive giữ nguyên 100% lịch sử ôn tập trong bảng reviews",
      rev_a_rows == rev_a_post_edit and len(rev_a_rows) == 1,
      rev_a_rows)
check("archive giữ nguyên liên kết item_id trong bảng test_questions (không bị SET NULL)",
      tq_row is not None and tq_row["item_id"] == id_a,
      dict(tq_row) if tq_row else None)

# 1b) get_card() rejects archived cards
r_get_arch = run423("get", "--id", id_a)
check("get_card từ chối trả về thẻ đã archive",
      not r_get_arch["ok"], r_get_arch)

# 3) edit_card() rejects archived cards and does not reactivate or mutate them
r_edit_arch = run423("edit", "--id", id_a, "--prompt", "Cố tình sửa thẻ đã archive")
c_423 = FR.conn()
try:
    item_a_after_edit = dict(c_423.execute("SELECT * FROM items WHERE id=?", (id_a,)).fetchone())
finally:
    c_423.close()
check("edit_card từ chối sửa thẻ đã archive và không làm mất archived_at",
      not r_edit_arch["ok"] and item_a_after_edit["archived_at"] == arch_ts_a and item_a_after_edit["prompt"] == "Dijkstra tìm gì?",
      (r_edit_arch, item_a_after_edit))

# 4) Duplicate detection in edit_card() checks active cards and ignores archived cards
r_edit_dup_active = run423("edit", "--id", id_c, "--category", "Thuật toán", "--prompt", "bellman-ford khác dijkstra điểm nào?")
r_edit_to_archived_prompt = run423("edit", "--id", id_b, "--prompt", "Dijkstra tìm gì?")
check("edit_card chặn trùng câu hỏi với thẻ active khác nhưng bỏ qua thẻ đã archive",
      not r_edit_dup_active["ok"] and r_edit_to_archived_prompt["ok"] is True,
      (r_edit_dup_active, r_edit_to_archived_prompt))
# Restore id_b prompt for clarity
run423("edit", "--id", id_b, "--prompt", "Bellman-Ford khác Dijkstra điểm nào?")

# 10) Re-archiving an already archived card is rejected safely without altering archived_at
r_redel_a = run423("delete", "--id", id_a, "--confirm")
c_423 = FR.conn()
try:
    arch_ts_after_redel = c_423.execute("SELECT archived_at FROM items WHERE id=?", (id_a,)).fetchone()["archived_at"]
finally:
    c_423.close()
check("gọi delete_card lần nữa trên thẻ đã archive bị từ chối an toàn và giữ nguyên archived_at ban đầu",
      not r_redel_a["ok"] and arch_ts_after_redel == arch_ts_a,
      (r_redel_a, arch_ts_after_redel))

# 11) list_items() excludes archived cards while retaining filters and ordering
r_list_all = run423("list")
r_list_alg = run423("list", "--category", "Thuật toán")
r_list_q = run423("list", "--query", "Dijkstra")
check("list_items loại bỏ thẻ đã archive trên mọi bộ lọc (all, category, query) và giữ đúng thứ tự",
      r_list_all["ok"] and [x["id"] for x in r_list_all["items"]] == [id_b, id_c]
      and [x["id"] for x in r_list_alg["items"]] == [id_b]
      and [x["id"] for x in r_list_q["items"]] == [id_b],
      (r_list_all, r_list_alg, r_list_q))

# 12) Category counts exclude archived cards
r_cats = run423("category_list")
cat_map = {x["name"]: x for x in r_cats["categories"]}
check("category_list chỉ đếm thẻ active (không đếm thẻ đã archive trong cards và due)",
      cat_map["Thuật toán"]["cards"] == 1 and cat_map["Mạng máy tính"]["cards"] == 1,
      cat_map)

# 13) Deleting a category that has 0 active cards and 1 archived card detaches the archived card safely and preserves its metadata
c_only_arch = run423("category_add", "--name", "Lịch sử AI")["category_id"]
id_hist = run423("add", "--category", "Lịch sử AI", "--prompt", "Perceptron ra đời năm nào?", "--answer", "1957")["item_id"]
run423("delete", "--id", id_hist, "--confirm")
r_cats_hist = {x["name"]: x for x in run423("category_list")["categories"]}
r_del_cat_arch = run423("category_delete", "--id", c_only_arch)
c_423 = FR.conn()
try:
    hist_row = dict(c_423.execute("SELECT * FROM items WHERE id=?", (id_hist,)).fetchone())
    hist_sch = c_423.execute("SELECT * FROM schedules WHERE item_id=?", (id_hist,)).fetchone()
finally:
    c_423.close()
check("xóa category chỉ còn thẻ đã archive thành công, tách category_id=NULL và bảo toàn thẻ archived cùng topic/schedule",
      r_cats_hist["Lịch sử AI"]["cards"] == 0 and r_del_cat_arch["ok"] is True
      and hist_row["category_id"] is None and hist_row["topic"] == "Lịch sử AI"
      and hist_row["prompt"] == "Perceptron ra đời năm nào?" and hist_row["archived_at"] is not None
      and hist_sch is not None,
      (r_del_cat_arch, hist_row))

# 14 & 15) Moving cards between categories (--move-to) moves both active and archived cards safely, while blocking delete without --move-to when active cards exist
r_block_active_cat = run423("category_delete", "--id", c_alg)
r_move_cat = run423("category_delete", "--id", c_alg, "--move-to", "Mạng máy tính")
r_cats_after_move = {x["name"]: x for x in run423("category_list")["categories"]}
c_423 = FR.conn()
try:
    moved_arch_a = dict(c_423.execute("SELECT category_id, topic, archived_at FROM items WHERE id=?", (id_a,)).fetchone())
    moved_act_b = dict(c_423.execute("SELECT category_id, topic, archived_at FROM items WHERE id=?", (id_b,)).fetchone())
finally:
    c_423.close()
check("category_delete chặn xóa khi còn thẻ active nếu thiếu --move-to, và khi có --move-to chuyển cả thẻ active lẫn archived sang category đích đúng chuẩn",
      not r_block_active_cat["ok"] and r_move_cat["ok"] is True and r_move_cat["cards_moved"] == 1
      and "Thuật toán" not in r_cats_after_move and r_cats_after_move["Mạng máy tính"]["cards"] == 2
      and moved_arch_a["category_id"] == c_net and moved_arch_a["topic"] == "Mạng máy tính" and moved_arch_a["archived_at"] == arch_ts_a
      and moved_act_b["category_id"] == c_net and moved_act_b["topic"] == "Mạng máy tính" and moved_act_b["archived_at"] is None,
      (r_move_cat, r_cats_after_move, moved_arch_a, moved_act_b))

print("== Step 4.2.4: AI Draft Lifecycle Hardening ==")
step424_dir = Path(TMP) / "step424"
FR.DATA = step424_dir
FR.DB = step424_dir / "forgetting-radar.sqlite3"

def run424(*args, now=None):
    env = dict(ENV, PI_LEARN_DATA_DIR=str(step424_dir))
    if now:
        env["PI_LEARN_NOW"] = now.isoformat()
    p = subprocess.run(
        [sys.executable, str(BACKEND), *map(str, args)],
        capture_output=True,
        text=True,
        env=env,
        encoding="utf-8",
        errors="replace",
    )
    return json.loads(p.stdout.strip())

# 1) draft_add hardening: non-dict, non-string, whitespace-only prompt/answer skipped; null explanation -> ""; whitespace category falls back; 0 items/schedules created
mixed_cards = [
    "not-a-dict",
    12345,
    {"prompt": 123, "answer": "Đáp án"},
    {"prompt": "Câu hỏi", "answer": ["not-a-string"]},
    {"prompt": "   \t\n  ", "answer": "Đáp án hợp lệ"},
    {"prompt": "Câu hỏi hợp lệ", "answer": "   \t\n  "},
    {"prompt": "  CAP Theorem là gì?  ", "answer": "  Consistency, Availability, Partition tolerance  ", "explanation": None, "category": "   "},
    {"prompt": "  RAFT là gì?  ", "answer": "  Thuật toán đồng thuận phân tán  ", "explanation": 999, "category": None},
]
r_dadd1 = run424("draft_add", "--cards-json", json.dumps(mixed_cards, ensure_ascii=False), "--category", "Hệ phân tán", "--batch", "  b-424-1  ")
c_424 = FR.conn()
try:
    d_rows1 = [dict(r) for r in c_424.execute("SELECT * FROM drafts ORDER BY id").fetchall()]
    n_items_after_dadd = c_424.execute("SELECT COUNT(*) FROM items").fetchone()[0]
    n_sch_after_dadd = c_424.execute("SELECT COUNT(*) FROM schedules").fetchone()[0]
finally:
    c_424.close()
check("draft_add bỏ qua mục không phải dict / không phải string / chỉ chứa khoảng trắng mà không crash",
      r_dadd1["ok"] is True and len(r_dadd1["draft_ids"]) == 2 and len(r_dadd1["skipped"]) == 6,
      r_dadd1)
check("draft_add chuẩn hóa explanation null/non-string thành '' và category khoảng trắng fallback đúng về category tham số",
      len(d_rows1) == 2 and d_rows1[0]["explanation"] == "" and d_rows1[1]["explanation"] == ""
      and d_rows1[0]["category"] == "Hệ phân tán" and d_rows1[1]["category"] == "Hệ phân tán"
      and d_rows1[0]["batch"] == "b-424-1",
      d_rows1)
check("draft_add chỉ tạo bản ghi trong drafts (pending), tuyệt đối không tạo items hay schedules",
      n_items_after_dadd == 0 and n_sch_after_dadd == 0 and all(r["status"] == "pending" for r in d_rows1),
      (n_items_after_dadd, n_sch_after_dadd))

d1_id, d2_id = r_dadd1["draft_ids"]

# 2) draft_edit hardening: empty/whitespace prompt, answer, category rejected; invalid field types handled safely; pending draft edited ok
r_dedit_ws_p = run424("draft_edit", "--draft-id", d1_id, "--prompt", "   ")
r_dedit_ws_a = run424("draft_edit", "--draft-id", d1_id, "--answer", " \t\n ")
r_dedit_ws_c = run424("draft_edit", "--draft-id", d1_id, "--category", "   ")
bad_type_rejected = False
try:
    FR.draft_edit(FR.argparse.Namespace(draft_id=d1_id, prompt=12345, answer=None, explanation=None, category=None, topic=None))
except ValueError:
    bad_type_rejected = True
r_dedit_ok = run424("draft_edit", "--draft-id", d1_id, "--answer", "Consistency, Availability, Partition Tolerance (chọn 2/3)", "--explanation", "Brewer 2000")
check("draft_edit từ chối prompt/answer/category rỗng hoặc sai kiểu và cho phép sửa bản nháp pending hợp lệ",
      not r_dedit_ws_p["ok"] and not r_dedit_ws_a["ok"] and not r_dedit_ws_c["ok"]
      and bad_type_rejected and r_dedit_ok["ok"] is True,
      (r_dedit_ws_p, r_dedit_ws_a, r_dedit_ws_c, r_dedit_ok))

# 3) _draft_selection validation & deterministic ordering
r_sel_empty = run424("draft_approve", "--ids", "   ")
r_sel_comma = run424("draft_approve", "--ids", ",,,")
r_sel_trail = run424("draft_approve", "--ids", f"{d1_id},")
r_sel_zero = run424("draft_approve", "--ids", "0")
r_sel_neg = run424("draft_approve", "--ids", "-5")
r_sel_mal = run424("draft_approve", "--ids", f"{d1_id},abc")
check("_draft_selection từ chối --ids rỗng, chỉ có dấu phẩy, số <= 0 hoặc không phải số nguyên dương",
      not r_sel_empty["ok"] and not r_sel_comma["ok"] and not r_sel_trail["ok"]
      and not r_sel_zero["ok"] and not r_sel_neg["ok"] and not r_sel_mal["ok"],
      (r_sel_empty, r_sel_comma, r_sel_zero, r_sel_neg, r_sel_mal))

c_424 = FR.conn()
try:
    sel_ids_order = [r["id"] for r in FR._draft_selection(c_424, FR.argparse.Namespace(ids=f"{d2_id},{d1_id}", batch=None, all=False))]
    sel_batch_order = [r["id"] for r in FR._draft_selection(c_424, FR.argparse.Namespace(ids=None, batch="  b-424-1  ", all=False))]
    sel_all_order = [r["id"] for r in FR._draft_selection(c_424, FR.argparse.Namespace(ids=None, batch=None, all=True))]
finally:
    c_424.close()
check("_draft_selection trả kết quả theo thứ tự ID tăng dần (ORDER BY id) cho cả --ids, --batch và --all",
      sel_ids_order == [d1_id, d2_id] and sel_batch_order == [d1_id, d2_id] and sel_all_order == [d1_id, d2_id],
      (sel_ids_order, sel_batch_order, sel_all_order))

# 4) draft_approve: active duplicate -> status='duplicate'; archived duplicate -> creates new active card; intra-batch duplicates -> ascending ID order; whitespace category override falls back
r_app_d1 = run424("draft_approve", "--ids", str(d1_id), "--category", "   ")
item1_id = r_app_d1["created_item_ids"][0]
c_424 = FR.conn()
try:
    item1_cat = c_424.execute("SELECT topic FROM items WHERE id=?", (item1_id,)).fetchone()["topic"]
finally:
    c_424.close()
check("draft_approve duyệt nháp tạo đúng 1 thẻ chính thức và giữ nguyên category của nháp khi category override chỉ là khoảng trắng",
      r_app_d1["ok"] is True and len(r_app_d1["created_item_ids"]) == 1 and item1_cat == "Hệ phân tán",
      (r_app_d1, item1_cat))

# Repeat approval on already-approved d1_id does not change terminal status or create a second card
r_reapp_d1 = run424("draft_approve", "--ids", str(d1_id))
c_424 = FR.conn()
try:
    d1_after_reapp = dict(c_424.execute("SELECT status, item_id FROM drafts WHERE id=?", (d1_id,)).fetchone())
    total_items_after_reapp = c_424.execute("SELECT COUNT(*) FROM items").fetchone()[0]
finally:
    c_424.close()
check("gọi draft_approve lặp lại trên nháp đã approved là idempotent (không tạo thẻ thứ 2, không đổi status sang duplicate)",
      r_reapp_d1["ok"] is True and r_reapp_d1["created_item_ids"] == [] and r_reapp_d1["duplicate_draft_ids"] == []
      and d1_after_reapp["status"] == "approved" and d1_after_reapp["item_id"] == item1_id and total_items_after_reapp == 1,
      (r_reapp_d1, d1_after_reapp))

# Active duplicate draft -> marked status='duplicate' pointing to active item1_id
r_dadd_dup = run424("draft_add", "--cards-json", json.dumps([
    {"prompt": "cap theorem là gì?", "answer": "Bản nháp trùng với thẻ active", "category": "Hệ phân tán"}
], ensure_ascii=False), "--batch", "b-424-dup")
d_dup_id = r_dadd_dup["draft_ids"][0]
r_app_dup = run424("draft_approve", "--ids", str(d_dup_id))
c_424 = FR.conn()
try:
    d_dup_row = dict(c_424.execute("SELECT status, item_id FROM drafts WHERE id=?", (d_dup_id,)).fetchone())
finally:
    c_424.close()
check("draft_approve phát hiện trùng với thẻ active hiện có -> đánh dấu status='duplicate' và trỏ item_id tới thẻ active",
      r_app_dup["ok"] is True and r_app_dup["created_item_ids"] == [] and r_app_dup["duplicate_draft_ids"] == [d_dup_id]
      and d_dup_row["status"] == "duplicate" and d_dup_row["item_id"] == item1_id,
      (r_app_dup, d_dup_row))

# Archive item1_id, then approve a new draft with the same prompt/category -> creates a new active card
run424("delete", "--id", item1_id, "--confirm")
r_dadd_after_arch = run424("draft_add", "--cards-json", json.dumps([
    {"prompt": "CAP Theorem là gì?", "answer": "Định nghĩa mới sau khi thẻ cũ archive", "category": "Hệ phân tán"}
], ensure_ascii=False), "--batch", "b-424-arch")
d_arch_id = r_dadd_after_arch["draft_ids"][0]
r_app_after_arch = run424("draft_approve", "--ids", str(d_arch_id))
c_424 = FR.conn()
try:
    d_arch_row = dict(c_424.execute("SELECT status, item_id FROM drafts WHERE id=?", (d_arch_id,)).fetchone())
    old_item_arch = c_424.execute("SELECT archived_at FROM items WHERE id=?", (item1_id,)).fetchone()["archived_at"]
finally:
    c_424.close()
check("thẻ đã archive không chặn draft_approve tạo thẻ active mới cùng prompt và category",
      r_app_after_arch["ok"] is True and len(r_app_after_arch["created_item_ids"]) == 1
      and d_arch_row["status"] == "approved" and d_arch_row["item_id"] != item1_id and old_item_arch is not None,
      (r_app_after_arch, d_arch_row))

# Intra-batch duplicate drafts: two pending drafts with same prompt in one batch process in ascending ID order
r_dadd_same_batch = run424("draft_add", "--cards-json", json.dumps([
    {"prompt": "Paxos là gì?", "answer": "Giao thức đồng thuận 1", "category": "Hệ phân tán"},
    {"prompt": "paxos là gì?", "answer": "Giao thức đồng thuận 2 (trùng trong cùng batch)", "category": "Hệ phân tán"}
], ensure_ascii=False), "--batch", "b-424-intrabatch")
db1_id, db2_id = r_dadd_same_batch["draft_ids"]
r_app_same_batch = run424("draft_approve", "--batch", "b-424-intrabatch")
c_424 = FR.conn()
try:
    db1_row = dict(c_424.execute("SELECT status, item_id FROM drafts WHERE id=?", (db1_id,)).fetchone())
    db2_row = dict(c_424.execute("SELECT status, item_id FROM drafts WHERE id=?", (db2_id,)).fetchone())
finally:
    c_424.close()
check("duyệt batch có 2 nháp trùng câu hỏi xử lý theo thứ tự ID tăng dần: nháp đầu approved, nháp sau duplicate trỏ cùng item_id",
      r_app_same_batch["ok"] is True and len(r_app_same_batch["created_item_ids"]) == 1
      and r_app_same_batch["duplicate_draft_ids"] == [db2_id]
      and db1_row["status"] == "approved" and db2_row["status"] == "duplicate" and db1_row["item_id"] == db2_row["item_id"],
      (r_app_same_batch, db1_row, db2_row))

# 5) draft_reject & terminal status protection (approved/duplicate/rejected cannot be edited or flipped)
r_rej_d2 = run424("draft_reject", "--ids", str(d2_id))
r_rerej_d2 = run424("draft_reject", "--ids", str(d2_id))
r_rej_approved = run424("draft_reject", "--ids", str(d1_id))
r_rej_duplicate = run424("draft_reject", "--ids", str(d_dup_id))
r_app_rejected = run424("draft_approve", "--ids", str(d2_id))
r_edit_approved = run424("draft_edit", "--draft-id", d1_id, "--prompt", "Sửa nháp đã duyệt")
r_edit_rejected = run424("draft_edit", "--draft-id", d2_id, "--prompt", "Sửa nháp đã từ chối")
r_edit_duplicate = run424("draft_edit", "--draft-id", d_dup_id, "--prompt", "Sửa nháp trùng")
c_424 = FR.conn()
try:
    st_d1 = c_424.execute("SELECT status FROM drafts WHERE id=?", (d1_id,)).fetchone()["status"]
    st_d2 = c_424.execute("SELECT status FROM drafts WHERE id=?", (d2_id,)).fetchone()["status"]
    st_dup = c_424.execute("SELECT status FROM drafts WHERE id=?", (d_dup_id,)).fetchone()["status"]
finally:
    c_424.close()
check("draft_reject từ chối nháp pending, idempotent khi gọi lặp lại, và bảo vệ tuyệt đối các trạng thái kết thúc (approved/rejected/duplicate)",
      r_rej_d2["ok"] is True and r_rej_d2["rejected"] == [d2_id]
      and r_rerej_d2["ok"] is True and r_rerej_d2["rejected"] == []
      and r_rej_approved["rejected"] == [] and r_rej_duplicate["rejected"] == []
      and r_app_rejected["created_item_ids"] == []
      and not r_edit_approved["ok"] and not r_edit_rejected["ok"] and not r_edit_duplicate["ok"]
      and st_d1 == "approved" and st_d2 == "rejected" and st_dup == "duplicate",
      (st_d1, st_d2, st_dup))

# Failed transaction rollback in draft_approve: simulate corrupted pending draft in batch so second draft fails inside create_item()
r_dadd_fail = run424("draft_add", "--cards-json", json.dumps([
    {"prompt": "Nháp hợp lệ trước khi lỗi?", "answer": "Đáp án 1", "category": "Hệ phân tán"},
    {"prompt": "Nháp sẽ bị lỗi giữa chừng?", "answer": "Đáp án 2", "category": "Hệ phân tán"}
], ensure_ascii=False), "--batch", "b-424-rollback")
df1_id, df2_id = r_dadd_fail["draft_ids"]
FR._tx(lambda c: c.execute("UPDATE drafts SET answer='   ' WHERE id=?", (df2_id,)))
c_424 = FR.conn()
try:
    items_pre_fail = c_424.execute("SELECT COUNT(*) FROM items").fetchone()[0]
    sch_pre_fail = c_424.execute("SELECT COUNT(*) FROM schedules").fetchone()[0]
finally:
    c_424.close()
r_app_fail = run424("draft_approve", "--batch", "b-424-rollback")
c_424 = FR.conn()
try:
    items_post_fail = c_424.execute("SELECT COUNT(*) FROM items").fetchone()[0]
    sch_post_fail = c_424.execute("SELECT COUNT(*) FROM schedules").fetchone()[0]
    df1_st = c_424.execute("SELECT status, item_id FROM drafts WHERE id=?", (df1_id,)).fetchone()
finally:
    c_424.close()
check("draft_approve rollback toàn bộ items, schedules và draft status nếu xảy ra lỗi giữa giao dịch",
      not r_app_fail["ok"] and items_post_fail == items_pre_fail and sch_post_fail == sch_pre_fail
      and df1_st["status"] == "pending" and df1_st["item_id"] is None,
      (r_app_fail, dict(df1_st)))
# Clean up the rollback test batch
run424("draft_reject", "--batch", "b-424-rollback")

# 6) Concurrency: parallel subprocesses approving the same pending batch simultaneously
r_dadd_conc = run424("draft_add", "--cards-json", json.dumps([
    {"prompt": f"Câu hỏi đồng thời #{k}?", "answer": f"Đáp án đồng thời #{k}", "category": "Hệ phân tán"}
    for k in range(1, 5)
], ensure_ascii=False), "--batch", "b-424-concurrent")
conc_draft_ids = r_dadd_conc["draft_ids"]
c_424 = FR.conn()
try:
    items_before_conc = c_424.execute("SELECT COUNT(*) FROM items").fetchone()[0]
    sch_before_conc = c_424.execute("SELECT COUNT(*) FROM schedules").fetchone()[0]
finally:
    c_424.close()

env_conc = dict(ENV, PI_LEARN_DATA_DIR=str(step424_dir))
procs = [
    subprocess.Popen(
        [sys.executable, str(BACKEND), "draft_approve", "--batch", "b-424-concurrent"],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, env=env_conc, encoding="utf-8", errors="replace"
    )
    for _ in range(3)
]
conc_results = [json.loads(p.communicate(timeout=30)[0].strip()) for p in procs]
c_424 = FR.conn()
try:
    items_after_conc = c_424.execute("SELECT COUNT(*) FROM items").fetchone()[0]
    sch_after_conc = c_424.execute("SELECT COUNT(*) FROM schedules").fetchone()[0]
    conc_draft_rows = [dict(r) for r in c_424.execute(
        f"SELECT id, status, item_id FROM drafts WHERE id IN ({','.join('?' * len(conc_draft_ids))}) ORDER BY id",
        conc_draft_ids
    ).fetchall()]
finally:
    c_424.close()
total_created_reported = sum(len(r.get("created_item_ids", [])) for r in conc_results)
total_dups_reported = sum(len(r.get("duplicate_draft_ids", [])) for r in conc_results)
check("3 tiến trình gọi draft_approve đồng thời trên cùng batch: mỗi nháp chỉ tạo đúng 1 item + 1 schedule, tất cả giữ status='approved' (không bị biến thành duplicate)",
      all(r.get("ok") is True for r in conc_results)
      and total_created_reported == 4 and total_dups_reported == 0
      and items_after_conc - items_before_conc == 4 and sch_after_conc - sch_before_conc == 4
      and all(r["status"] == "approved" and r["item_id"] is not None for r in conc_draft_rows),
      (conc_results, conc_draft_rows))

print("== Step 4.2.5: Archive-Aware Analytics, Tests, Notifications & Dashboard ==")
step425_dir = Path(TMP) / "step425"
FR.DATA = step425_dir
FR.DB = step425_dir / "forgetting-radar.sqlite3"

def run425(*args, now=None):
    env = dict(ENV, PI_LEARN_DATA_DIR=str(step425_dir))
    if now:
        env["PI_LEARN_NOW"] = now.isoformat()
    p = subprocess.run(
        [sys.executable, str(BACKEND), *map(str, args)],
        capture_output=True,
        text=True,
        env=env,
        encoding="utf-8",
        errors="replace",
    )
    return json.loads(p.stdout.strip())

t0_425 = datetime.now().astimezone().replace(hour=10, minute=0, second=0, microsecond=0)

# 1) Sources & source_read active card counts
src_txt_425 = Path(TMP) / "doc_step425.txt"
src_txt_425.write_text("\n".join(f"Đoạn {i}: Kiến trúc hệ thống phân tán và cơ sở dữ liệu." for i in range(1, 20)), encoding="utf-8")
r_ing_425 = run425("ingest", "--path", src_txt_425, "--category", "Hệ thống", now=t0_425)
sid_425 = r_ing_425["source_id"]

id_w1 = run425("add", "--category", "Hệ thống", "--prompt", "Thẻ yếu sẽ archive?", "--answer", "Đáp án yếu", "--source-id", sid_425, "--chunk-ordinal", 1, now=t0_425)["item_id"]
id_s2 = run425("add", "--category", "Hệ thống", "--prompt", "Thẻ mạnh giữ active?", "--answer", "Đáp án mạnh", "--source-id", sid_425, "--chunk-ordinal", 1, now=t0_425)["item_id"]

# Review id_w1 twice with Again (rating=1) so it is weak and due soon (10m); review id_s2 with Easy (rating=4) so it is due days later
run425("review", "--item-id", id_w1, "--rating", 1, "--confidence", 20, "--correct", 0, now=t0_425)
run425("review", "--item-id", id_w1, "--rating", 1, "--confidence", 25, "--correct", 0, now=t0_425)
run425("review", "--item-id", id_s2, "--rating", 4, "--confidence", 95, "--correct", 1, now=t0_425)

# Archive id_w1
run425("delete", "--id", id_w1, "--confirm", now=t0_425)

r_sources_425 = run425("sources", now=t0_425)["sources"][0]
r_sread_425 = run425("source_read", "--source-id", sid_425, "--from", 1, "--to", 1, now=t0_425)["chunks"][0]
check("sources và source_read chỉ đếm thẻ active (loại trừ thẻ đã archive khỏi cards và cards_from_chunk)",
      r_sources_425["cards"] == 1 and r_sread_425["cards_from_chunk"] == 1,
      (r_sources_425, r_sread_425))

# 2) Analytics: weak, stats, history & detached category label survival
r_weak_425 = run425("weak", now=t0_425 + timedelta(minutes=20))
r_stats_425 = run425("stats", now=t0_425 + timedelta(minutes=20))
ratings_map_425 = {x["rating"]: x["count"] for x in r_stats_425["ratings"]}
check("weak loại trừ hoàn toàn thẻ đã archive khỏi weak_items và categories",
      r_weak_425["ok"] is True and all(x["item_id"] != id_w1 for x in r_weak_425["weak_items"]),
      r_weak_425)
check("stats.summary và stats.topics chỉ tính thẻ active nhưng stats.ratings vẫn bảo toàn lịch sử review của thẻ đã archive",
      r_stats_425["summary"]["total"] == 1 and r_stats_425["summary"]["due"] == 0 and r_stats_425["summary"]["lapses"] == 0
      and len(r_stats_425["topics"]) == 1 and r_stats_425["topics"][0]["items"] == 1
      and ratings_map_425.get(1) == 2 and ratings_map_425.get(4) == 1,
      r_stats_425)

# Detached archived card category label survival in history via COALESCE(c.name, i.topic)
cat_det_id = run425("category_add", "--name", "Chuyên đề Tạm", now=t0_425)["category_id"]
id_det = run425("add", "--category", "Chuyên đề Tạm", "--prompt", "Câu hỏi chuyên đề tạm?", "--answer", "Đáp án tạm", now=t0_425)["item_id"]
run425("review", "--item-id", id_det, "--rating", 3, "--confidence", 80, "--correct", 1, now=t0_425)
run425("delete", "--id", id_det, "--confirm", now=t0_425)
run425("category_delete", "--id", cat_det_id, now=t0_425)
r_hist_det = run425("history", "--category", "Chuyên đề Tạm", now=t0_425 + timedelta(minutes=20))
check("history bảo toàn lịch sử ôn tập của thẻ đã archive và giữ đúng nhãn category qua COALESCE(c.name, i.topic) kể cả khi category đã xóa",
      r_hist_det["ok"] is True and len(r_hist_det["reviews"]) == 1
      and r_hist_det["reviews"][0]["item_id"] == id_det and r_hist_det["reviews"][0]["category"] == "Chuyên đề Tạm",
      r_hist_det)

# 3) Test Generator: test_context, test_create, and archive-after-test-create before test_submit
r_tctx_425 = run425("test_context", "--mode", "manual", "--count", 5, now=t0_425 + timedelta(minutes=20))
r_tcreate_arch = run425("test_create", "--questions-json", json.dumps([
    {"item_id": id_w1, "prompt": "Hỏi thẻ đã archive?", "answer": "Đáp án yếu"}
], ensure_ascii=False), now=t0_425 + timedelta(minutes=20))
check("test_context không lấy thẻ đã archive và test_create từ chối tạo câu hỏi trỏ tới thẻ đã archive",
      r_tctx_425["ok"] is True and all(x["id"] not in (id_w1, id_det) for x in r_tctx_425["items"])
      and not r_tcreate_arch["ok"],
      (r_tctx_425, r_tcreate_arch))

# Archive-after-test-create: create test with 2 active cards (id_mid and id_s2), archive id_mid before test_submit
id_mid = run425("add", "--category", "Hệ thống", "--prompt", "Thẻ archive giữa lúc làm bài?", "--answer", "Đáp án giữa bài", now=t0_425)["item_id"]
run425("review", "--item-id", id_mid, "--rating", 3, "--confidence", 80, "--correct", 1, now=t0_425)
r_tcreate_mid = run425("test_create", "--title", "Test Archive Mid-Flight", "--questions-json", json.dumps([
    {"item_id": id_mid, "prompt": "Câu 1 (sẽ archive trước khi nộp)", "answer": "Đáp án giữa bài"},
    {"item_id": id_s2, "prompt": "Câu 2 (vẫn active)", "answer": "Đáp án mạnh"}
], ensure_ascii=False), now=t0_425 + timedelta(minutes=25))
tid_mid = r_tcreate_mid["test_id"]
q_mid_id, q_s2_id = [q["question_id"] for q in r_tcreate_mid["questions"]]

# Archive id_mid while test is in_progress
run425("delete", "--id", id_mid, "--confirm", now=t0_425 + timedelta(minutes=26))
c_425 = FR.conn()
try:
    sch_mid_before_sub = dict(c_425.execute("SELECT * FROM schedules WHERE item_id=?", (id_mid,)).fetchone())
    revs_mid_before_sub = [dict(r) for r in c_425.execute("SELECT * FROM reviews WHERE item_id=?", (id_mid,)).fetchall()]
finally:
    c_425.close()

r_tsub_mid = run425("test_submit", "--test-id", tid_mid, "--answers-json", json.dumps([
    {"question_id": q_mid_id, "user_answer": "Sai", "correct": False, "confidence": 50},
    {"question_id": q_s2_id, "user_answer": "Đáp án mạnh", "correct": True, "confidence": 90}
], ensure_ascii=False), now=t0_425 + timedelta(minutes=27))
c_425 = FR.conn()
try:
    sch_mid_after_sub = dict(c_425.execute("SELECT * FROM schedules WHERE item_id=?", (id_mid,)).fetchone())
    revs_mid_after_sub = [dict(r) for r in c_425.execute("SELECT * FROM reviews WHERE item_id=?", (id_mid,)).fetchall()]
finally:
    c_425.close()
r_tget_mid = run425("test_get", "--test-id", tid_mid, now=t0_425 + timedelta(minutes=27))
check("nếu thẻ bị archive sau test_create nhưng trước test_submit: vẫn chấm điểm và hoàn tất bài test nhưng bỏ qua apply_review cho thẻ đã archive",
      r_tsub_mid["ok"] is True and r_tsub_mid["score"] == 50.0 and r_tsub_mid["answered"] == 2
      and len(r_tsub_mid["fsrs_updates"]) == 1 and r_tsub_mid["fsrs_updates"][0]["item_id"] == id_s2
      and sch_mid_after_sub == sch_mid_before_sub and revs_mid_after_sub == revs_mid_before_sub
      and r_tget_mid["test"]["status"] == "completed" and len(r_tget_mid["questions"]) == 2,
      (r_tsub_mid, r_tget_mid))

# 4) Notifications (notify_check): archived due cards do not trigger review notification; archived studied cards do not count toward surprise_quiz min_studied_items
# At t0_425 + 30m: id_w1 is due (10m after Again) but archived! id_s2 is active and due days in the future (Easy/Good).
# Also 3 cards have been studied in total (id_w1, id_det, id_mid archived; only id_s2 is active). Let's add 3 more active studied cards (so 4 active studied, 7 total studied in DB)
for k in range(3):
    iid_k = run425("add", "--category", "Hệ thống", "--prompt", f"Thẻ active đã học #{k}?", "--answer", f"Đáp án #{k}", now=t0_425)["item_id"]
    run425("review", "--item-id", iid_k, "--rating", 4, "--confidence", 90, "--correct", 1, now=t0_425)

run425("settings_set", "--key", "surprise_quiz_enabled", "--value", "on")
r_nchk_425 = run425("notify_check", "--force", now=t0_425 + timedelta(minutes=30))
check("notify_check không tạo nhắc ôn cho thẻ đến hạn đã archive và không đếm thẻ đã archive vào số thẻ đã ôn của Surprise Quiz",
      r_nchk_425["ok"] is True and r_nchk_425["created"] == [] and r_nchk_425["actionable"] == []
      and any("mới ôn 4 thẻ (<5)" in s for s in r_nchk_425["skipped"])
      and not any("Mới có" in r_tctx["error"] for r_tctx in [run425("test_context", "--mode", "surprise", now=t0_425 + timedelta(minutes=30))] if not r_tctx["ok"] and "Mới có 4 thẻ" not in r_tctx["error"]),
      r_nchk_425)

# 5) Dashboard: active metrics exclude archived cards while historical metrics preserve review/test history
r_dash_425 = run425("dashboard", now=t0_425 + timedelta(minutes=30))["data"]
cat_dash_map = {c["name"]: c for c in r_dash_425["categories"]}
check("dashboard_data chỉ tính thẻ active cho total/due/reviewed_items/progress_pct/categories/upcoming/weak_items và giữ nguyên lịch sử reviewed_today/reviews_30d/tests",
      r_dash_425["total"] == 4 and r_dash_425["due"] == 0
      and r_dash_425["reviewed_items"] == 4 and r_dash_425["progress_pct"] == 100
      and cat_dash_map["Hệ thống"]["cards"] == 4 and cat_dash_map["Hệ thống"]["due"] == 0 and cat_dash_map["Hệ thống"]["studied"] == 4
      and r_dash_425["upcoming"][0]["due"] == 0 and r_dash_425["weak_items"] == []
      and r_dash_425["reviewed_today"] >= 9 and r_dash_425["reviews_30d"] >= 9
      and any(t["id"] == tid_mid for t in r_dash_425["tests"]),
      r_dash_425)

FR.DATA = Path(TMP)
FR.DB = Path(TMP) / "forgetting-radar.sqlite3"

print("== Phase 2: Document Library (sources characters + source_delete) ==")
txt_p2 = Path(TMP) / "doc_p2.txt"
txt_p2.write_text("Nội dung tài liệu Phase 2 về hồi quy tuyến tính và hàm mất mát MSE.", encoding="utf-8")
r_ing_p2 = run("ingest", "--path", txt_p2, "--category", "ML Phase 2")
check("ingest tài liệu Phase 2 thành công", r_ing_p2["ok"] and r_ing_p2["source_id"] > 0, r_ing_p2)
sid_p2 = r_ing_p2["source_id"]
r_srcs_p2 = run("sources")
src_p2 = next((s for s in r_srcs_p2.get("sources", []) if s["id"] == sid_p2), None)
check("sources trả về trường characters > 0", src_p2 is not None and src_p2.get("characters", 0) > 10, src_p2)
r_dr_p2 = run("draft_add", "--category", "ML Phase 2", "--cards-json", json.dumps([
    {"prompt": "Hàm mất mát MSE là gì?", "answer": "Trung bình bình phương sai số", "source_id": sid_p2, "chunk_ordinal": 1}
], ensure_ascii=False))
r_ap_p2 = run("draft_approve", "--ids", str(r_dr_p2["draft_ids"][0]))
card_p2_id = r_ap_p2["created_item_ids"][0]
r_del_no_confirm = run("source_delete", "--source-id", sid_p2)
check("source_delete thiếu --confirm bị chặn", not r_del_no_confirm["ok"], r_del_no_confirm)
r_del_ok = run("source_delete", "--source-id", sid_p2, "--confirm")
check("source_delete có --confirm xóa nguồn thành công", r_del_ok["ok"] and r_del_ok.get("deleted_source_id") == sid_p2, r_del_ok)
r_read_after = run("source_read", "--source-id", sid_p2)
check("source_read sau khi xóa báo không tìm thấy", not r_read_after["ok"], r_read_after)
r_card_after = run("get", "--id", card_p2_id)
check("flashcard tạo từ tài liệu vẫn được bảo toàn sau source_delete", r_card_after["ok"] and r_card_after["item"]["id"] == card_p2_id, r_card_after)

print(f"\nKẾT QUẢ: {PASS} đạt, {FAIL} lỗi  (DB tạm: {TMP})")
sys.exit(1 if FAIL else 0)
