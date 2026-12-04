FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    PYTHONIOENCODING=utf-8 \
    PI_LEARN_PYTHON=/opt/venv/bin/python \
    PI_LEARN_CLOUD_MODE=1 \
    PI_LEARN_STORAGE_ROOT=/data \
    HOST=0.0.0.0 \
    PORT=3210 \
    TZ=Asia/Ho_Chi_Minh

RUN apt-get update && apt-get install -y --no-install-recommends \
    bash \
    ca-certificates \
    curl \
    git \
    python3 \
    python3-pip \
    python3-venv \
    ripgrep \
    tzdata \
    && rm -rf /var/lib/apt/lists/*

# Cài Pi CLI (đúng package @earendil-works/pi-coding-agent dùng trong dự án)
RUN npm install -g --ignore-scripts @earendil-works/pi-coding-agent \
    && npm cache clean --force

# Cài Python dependencies cho Forgetting Radar + đọc PDF/DOCX/PPTX trong venv riêng
WORKDIR /app
COPY .pi/extensions/forgetting-radar-backend/requirements.txt /tmp/requirements.txt
RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir --upgrade pip \
    && /opt/venv/bin/pip install --no-cache-dir -r /tmp/requirements.txt \
    && rm -f /tmp/requirements.txt

# Copy mã nguồn ứng dụng (.pi, .agents, web)
COPY --chown=node:node .pi /app/.pi
COPY --chown=node:node .agents /app/.agents
COPY --chown=node:node web /app/web

# Tạo sẵn thư mục lưu trữ bền vững và cấp quyền cho user node (non-root)
RUN mkdir -p /data /home/node/.pi \
    && chown -R node:node /data /home/node/.pi /app

USER node

EXPOSE 3210

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://127.0.0.1:3210/healthz || exit 1

CMD ["node", "web/server.js"]
