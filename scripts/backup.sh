#!/usr/bin/env bash
# Backup an toàn toàn bộ dữ liệu người dùng (SQLite .backup() + hồ sơ + uploads + sessions)
# Cài cron chạy mỗi ngày lúc 03:00 sáng:
#   0 3 * * * /opt/pilearn/scripts/backup.sh >> /var/log/pilearn-backup.log 2>&1
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/pilearn}"
CONTAINER="${CONTAINER:-pilearn-app}"
KEEP_DAYS="${KEEP_DAYS:-7}"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT_FILE="${BACKUP_DIR}/pilearn-data-${STAMP}.tar.gz"

mkdir -p "${BACKUP_DIR}"

echo "[$(date -Is)] Bắt đầu sao lưu dữ liệu PI Learn từ container ${CONTAINER}..."

# Tạo bản snapshot nhất quán cho mọi file SQLite trước khi đóng gói
docker exec "${CONTAINER}" /opt/venv/bin/python -c '
import glob, os, sqlite3
for db in glob.glob("/data/users/*/radar/forgetting-radar.sqlite3"):
    snap = db + ".bak"
    src = sqlite3.connect(db)
    dst = sqlite3.connect(snap)
    with dst:
        src.backup(dst)
    dst.close()
    src.close()
'

docker exec "${CONTAINER}" tar -czf - -C /data . > "${OUT_FILE}"

# Dọn các file .bak tạm trong container
docker exec "${CONTAINER}" find /data/users -name "*.sqlite3.bak" -delete || true

# Chỉ giữ bản sao lưu trong KEEP_DAYS ngày gần nhất
find "${BACKUP_DIR}" -name "pilearn-data-*.tar.gz" -mtime +"${KEEP_DAYS}" -delete || true

echo "[$(date -Is)] Hoàn tất sao lưu: ${OUT_FILE} ($(du -h "${OUT_FILE}" | cut -f1))"
