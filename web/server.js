#!/usr/bin/env node
// Pi Web: giao diện web cho PI Learn 3.0.
// Hỗ trợ chạy local (127.0.0.1, không cần đăng nhập) và chạy cloud/Azure (Docker, HTTPS reverse proxy,
// đăng nhập đa người dùng, cô lập dữ liệu theo từng user, gắn sẵn AI mặc định phía server + BYOK).
// Không cần npm dependencies. Yêu cầu Node 18+ (khuyên dùng Node 22.19+ cho Pi 1.5.2) và lệnh `pi`.
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const crypto = require('crypto');
const { spawn, spawnSync, execFile } = require('child_process');
const mailer = require('./mailer');

const PUB = path.join(__dirname, 'public');
const PROJECT = path.resolve(process.argv[2] || process.env.PI_PROJECT || path.join(__dirname, '..'));

// ---------- Nạp file .env (0 dependencies, không ghi đè biến môi trường đã đặt sẵn) ----------
(function loadDotEnv() {
  const envPath = path.join(PROJECT, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
      if (process.env[key] !== undefined && process.env[key] !== '') continue;
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  } catch (e) {
    console.warn('[env] Không đọc được .env:', e.message);
  }
})();

const boolEnv = (name, fallback) => {
  const v = process.env[name];
  if (v === undefined || v === '') return fallback;
  return /^(1|true|yes|on)$/i.test(String(v).trim());
};

const PORT = +process.env.PORT || 3210;
const CLOUD_MODE = boolEnv('PI_LEARN_CLOUD_MODE', false) || boolEnv('AUTH_ENABLED', false) || process.env.HOST === '0.0.0.0';
const HOST = (process.env.HOST || (CLOUD_MODE ? '0.0.0.0' : '127.0.0.1')).trim();
const AUTH_ENABLED = boolEnv('AUTH_ENABLED', CLOUD_MODE);
const ALLOW_ADVANCED_TOOLS = boolEnv('ALLOW_ADVANCED_TOOLS', !CLOUD_MODE);
const DEMO_ENABLED = boolEnv('DEMO_ENABLED', true);
const TRUST_PROXY = boolEnv('TRUST_PROXY', CLOUD_MODE);
const COOKIE_SECURE_MODE = (process.env.COOKIE_SECURE || 'auto').trim().toLowerCase(); // 'auto' | 'true' | 'false'
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const GOOGLE_CLIENT_SECRET = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
const GOOGLE_AUTH_ENABLED = Boolean(AUTH_ENABLED && GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
const googleOAuthStates = new Map();

const PI_BIN = process.env.PI_BIN || 'pi';
const HINTS = path.join(__dirname, 'web-hints.md');
const IS_WIN = process.platform === 'win32';
const RADAR_PY = path.join(PROJECT, '.pi', 'extensions', 'forgetting-radar-backend', 'forgetting_radar.py');
const STORAGE_ROOT = path.resolve(process.env.PI_LEARN_STORAGE_ROOT || path.join(PROJECT, 'cloud-data'));
const USERS_FILE = path.join(STORAGE_ROOT, 'users.json');
const MAX_CONCURRENT_PI = Math.max(1, +process.env.MAX_CONCURRENT_PI || (CLOUD_MODE ? 6 : 2));
const PI_IDLE_TIMEOUT_MS = Math.max(2, +process.env.PI_IDLE_TIMEOUT_MIN || 15) * 60 * 1000;
const RATE_LIMIT_PROMPTS_10M = Math.max(10, +process.env.RATE_LIMIT_PROMPTS_10M || 80);

// ---------- Cấu hình AI mặc định phía server (Hybrid: Server Default + BYOK) ----------
const PROVIDER_ENV_MAP = {
  google: 'GEMINI_API_KEY',
  gemini: 'GEMINI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  groq: 'GROQ_API_KEY',
  mistral: 'MISTRAL_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
  xai: 'XAI_API_KEY',
  cerebras: 'CEREBRAS_API_KEY',
  fireworks: 'FIREWORKS_API_KEY',
  together: 'TOGETHER_API_KEY',
  nvidia: 'NVIDIA_API_KEY',
  minimax: 'MINIMAX_API_KEY',
  moonshot: 'MOONSHOT_API_KEY',
  kimi: 'KIMI_API_KEY',
  zai: 'ZAI_API_KEY',
  'ai-gateway': 'AI_GATEWAY_API_KEY',
  opencode: 'OPENCODE_API_KEY',
  cloudflare: 'CLOUDFLARE_API_KEY',
  xiaomi: 'XIAOMI_API_KEY'
};

const DEFAULT_API_KEY = (process.env.DEFAULT_API_KEY || process.env.GEMINI_API_KEY || '').trim();
const DEFAULT_PROVIDER = (process.env.DEFAULT_PROVIDER || (DEFAULT_API_KEY ? 'google' : '')).trim();
const DEFAULT_MODEL = (process.env.DEFAULT_MODEL || (DEFAULT_PROVIDER.toLowerCase() === 'google' ? 'gemini-3.5-flash-lite' : '')).trim();
const HAS_SERVER_DEFAULT_AI = !!(DEFAULT_PROVIDER && DEFAULT_MODEL && (DEFAULT_API_KEY || process.env[PROVIDER_ENV_MAP[DEFAULT_PROVIDER.toLowerCase()] || '']));

// ---------- Host / Origin validation ----------
const ALLOWED_HOST_LIST = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`, 'localhost', '127.0.0.1']);
let ALLOW_ANY_HOST = false;
if (process.env.ALLOWED_HOSTS) {
  for (const item of String(process.env.ALLOWED_HOSTS).split(',')) {
    const h = item.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!h) continue;
    if (h === '*') ALLOW_ANY_HOST = true;
    else ALLOWED_HOST_LIST.add(h);
  }
}
if (process.env.PUBLIC_ORIGIN) {
  const po = String(process.env.PUBLIC_ORIGIN).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (po) ALLOWED_HOST_LIST.add(po);
}

function normHost(raw) {
  return String(raw || '').trim().toLowerCase();
}
function isAllowedHost(rawHost) {
  const h = normHost(rawHost);
  if (!h) return false;
  if (ALLOW_ANY_HOST) return /^[a-z0-9._:\-\[\]]+$/.test(h);
  if (ALLOWED_HOST_LIST.has(h)) return true;
  // Cho phép trùng tên miền không kèm cổng tiêu chuẩn :80 / :443
  const stripped = h.replace(/:(80|443)$/, '');
  return ALLOWED_HOST_LIST.has(stripped);
}
function isAllowedOrigin(rawOrigin, reqHost) {
  if (!rawOrigin || typeof rawOrigin !== 'string') return false;
  let parsed;
  try { parsed = new URL(rawOrigin); } catch { return false; }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  const originHost = parsed.host.toLowerCase();
  if (ALLOW_ANY_HOST) {
    return originHost === normHost(reqHost).replace(/:(80|443)$/, '') || originHost === normHost(reqHost);
  }
  return isAllowedHost(originHost);
}

// ---------- Auth & Session Cookie (0 dependencies, scrypt + HMAC-SHA256) ----------
const AUTH_COOKIE_NAME = 'pil_sid';
const SESSION_TTL_SEC = 7 * 24 * 60 * 60; // 7 ngày
const USERNAME_RE = /^[a-zA-Z0-9._-]{3,32}$/;
const RESERVED_USERNAMES = new Set(['demo', 'local', 'admin', 'root', 'system']);

function ensureAuthSecret() {
  const envSec = (process.env.AUTH_SECRET || '').trim();
  if (envSec.length >= 16) return envSec;
  if (!AUTH_ENABLED) return 'local-dev-secret-not-used';
  fs.mkdirSync(STORAGE_ROOT, { recursive: true });
  const secretFile = path.join(STORAGE_ROOT, '.auth_secret');
  try {
    const existing = fs.readFileSync(secretFile, 'utf8').trim();
    if (existing.length >= 32) return existing;
  } catch {}
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(secretFile, generated + '\n', { encoding: 'utf8', mode: 0o600 });
  } catch {}
  return generated;
}
const AUTH_SECRET = ensureAuthSecret();

let usersLock = Promise.resolve();
function withUsersLock(fn) {
  const next = usersLock.then(fn, fn);
  usersLock = next.then(() => {}, () => {});
  return next;
}

function loadUsersSync() {
  try {
    const data = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
    if (data && typeof data === 'object' && data.users && typeof data.users === 'object') return data;
  } catch {}
  return { version: 1, users: {} };
}

function saveUsersSync(store) {
  fs.mkdirSync(STORAGE_ROOT, { recursive: true });
  const tmp = USERS_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, USERS_FILE);
}

// ---------- Lightweight Analytics & Admin Helpers ----------
const ANALYTICS_FILE = path.join(STORAGE_ROOT, 'analytics.json');
let analyticsStore = null;
let analyticsDirty = false;
let analyticsFlushTimer = null;
const dailyVisitorSets = new Map(); // day -> Set<visitorHash> (in-memory only, capped)

function getVnDateKey(ts = Date.now()) {
  return new Date(ts + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function getAnalyticsStore() {
  if (analyticsStore) return analyticsStore;
  const loaded = readJsonFileSync(ANALYTICS_FILE);
  if (loaded && typeof loaded === 'object' && loaded.daily && typeof loaded.daily === 'object') {
    analyticsStore = {
      version: 1,
      totalPageViews: Number(loaded.totalPageViews) || 0,
      totalPrompts: Number(loaded.totalPrompts) || 0,
      totalUploads: Number(loaded.totalUploads) || 0,
      daily: loaded.daily
    };
  } else {
    analyticsStore = { version: 1, totalPageViews: 0, totalPrompts: 0, totalUploads: 0, daily: {} };
  }
  return analyticsStore;
}

function flushAnalyticsSync() {
  if (!analyticsDirty || !analyticsStore) return;
  try {
    // Giữ tối đa 30 ngày gần nhất để file gọn nhẹ
    const keys = Object.keys(analyticsStore.daily).sort();
    while (keys.length > 30) {
      const oldest = keys.shift();
      delete analyticsStore.daily[oldest];
      dailyVisitorSets.delete(oldest);
    }
    writeJsonAtomicSync(ANALYTICS_FILE, analyticsStore);
    analyticsDirty = false;
  } catch {}
}

function scheduleAnalyticsFlush() {
  analyticsDirty = true;
  if (analyticsFlushTimer) return;
  analyticsFlushTimer = setTimeout(() => {
    analyticsFlushTimer = null;
    flushAnalyticsSync();
  }, 10000);
  if (analyticsFlushTimer.unref) analyticsFlushTimer.unref();
}

function recordAnalyticsEvent(type, { ip = '', userId = '' } = {}) {
  const store = getAnalyticsStore();
  const day = getVnDateKey();
  if (!store.daily[day]) {
    store.daily[day] = { pageViews: 0, uniqueVisitors: 0, prompts: 0, uploads: 0, activeUsers: [] };
  }
  const d = store.daily[day];
  if (!Array.isArray(d.activeUsers)) d.activeUsers = [];

  if (type === 'pageview') {
    store.totalPageViews++;
    d.pageViews = (Number(d.pageViews) || 0) + 1;
    if (ip) {
      let set = dailyVisitorSets.get(day);
      if (!set) { set = new Set(); dailyVisitorSets.set(day, set); }
      if (set.size < 5000) {
        const hash = crypto.createHash('sha256').update(`${day}:${ip}`).digest('hex').slice(0, 12);
        if (!set.has(hash)) {
          set.add(hash);
          d.uniqueVisitors = Math.max(Number(d.uniqueVisitors) || 0, set.size);
        }
      }
    }
  } else if (type === 'prompt') {
    store.totalPrompts++;
    d.prompts = (Number(d.prompts) || 0) + 1;
  } else if (type === 'upload') {
    store.totalUploads++;
    d.uploads = (Number(d.uploads) || 0) + 1;
  }

  if (userId && userId !== 'local' && !d.activeUsers.includes(userId) && d.activeUsers.length < 2000) {
    d.activeUsers.push(userId);
  }
  scheduleAnalyticsFlush();
}

function isAdminRequest(u, user) {
  const adminList = String(process.env.ADMIN_USERS || 'dangthuytrang661,htam41579').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const adminKey = String(process.env.ADMIN_KEY || '').trim();
  const qKey = String(u.searchParams.get('key') || '').trim();
  if (!AUTH_ENABLED) return true;
  if (user && adminList.includes(String(user.username || '').toLowerCase())) return true;
  if (adminKey && qKey && qKey === adminKey) return true;
  return false;
}

function readFeedbackItems() {
  const fbPath = path.join(STORAGE_ROOT, 'feedback.jsonl');
  try {
    if (!fs.existsSync(fbPath)) return [];
    return fs.readFileSync(fbPath, 'utf8').split(/\r?\n/).filter(Boolean).map(line => {
      try { return JSON.parse(line); } catch { return null; }
    }).filter(Boolean).reverse();
  } catch {
    return [];
  }
}

function scanDirStats(dirPath, filterFn = null) {
  let count = 0;
  let bytes = 0;
  let latestMs = 0;
  try {
    if (!fs.existsSync(dirPath)) return { count, bytes, latestMs };
    for (const name of fs.readdirSync(dirPath)) {
      if (filterFn && !filterFn(name)) continue;
      const st = fs.statSync(path.join(dirPath, name));
      if (!st.isFile()) continue;
      count++;
      bytes += st.size;
      if (st.mtimeMs > latestMs) latestMs = st.mtimeMs;
    }
  } catch {}
  return { count, bytes, latestMs };
}

function collectAdminOverview() {
  const analytics = getAnalyticsStore();
  const today = getVnDateKey();
  const todayStats = analytics.daily[today] || { pageViews: 0, uniqueVisitors: 0, prompts: 0, uploads: 0, activeUsers: [] };
  const userStore = loadUsersSync();
  const usersRaw = Object.values(userStore.users || {}).filter(Boolean);

  let totalSessions = 0;
  let totalUploadFiles = 0;
  let totalUploadBytes = 0;
  let totalTopics = 0;
  let activePi = 0;
  for (const rt of runtimes.values()) if (rt.pi) activePi++;

  const users = usersRaw.map(u => {
    const safeId = String(u.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const baseDir = safeId ? path.join(STORAGE_ROOT, 'users', safeId) : '';
    const sess = baseDir ? scanDirStats(path.join(baseDir, 'sessions'), n => n.endsWith('.jsonl')) : { count: 0, bytes: 0, latestMs: 0 };
    const upl = baseDir ? scanDirStats(path.join(baseDir, 'uploads')) : { count: 0, bytes: 0, latestMs: 0 };
    const topics = baseDir ? scanDirStats(path.join(baseDir, 'state', 'Hồ sơ người học'), n => n.endsWith('.json')) : { count: 0, bytes: 0, latestMs: 0 };
    totalSessions += sess.count;
    totalUploadFiles += upl.count;
    totalUploadBytes += upl.bytes;
    totalTopics += topics.count;
    const lastMs = Math.max(sess.latestMs, upl.latestMs, topics.latestMs, Date.parse(u.createdAt || '') || 0);
    const rt = safeId ? runtimes.get(safeId) : null;
    return {
      id: safeId,
      username: u.username || '',
      displayName: u.displayName || u.username || '',
      email: u.email || '',
      createdAt: u.createdAt || '',
      sessionCount: sess.count,
      uploadCount: upl.count,
      uploadBytes: upl.bytes,
      topicCount: topics.count,
      lastActiveAt: lastMs ? new Date(lastMs).toISOString() : '',
      isOnline: Boolean(rt && rt.pi)
    };
  }).sort((a, b) => (b.lastActiveAt || '').localeCompare(a.lastActiveAt || ''));

  const fbItems = readFeedbackItems();
  const ratings = fbItems.filter(x => x.type === 'feedback' && typeof x.rating === 'number').map(x => x.rating);
  const avgRating = ratings.length ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2)) : null;

  const dailyList = Object.entries(analytics.daily || {})
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 14)
    .map(([date, v]) => ({
      date,
      pageViews: Number(v.pageViews) || 0,
      uniqueVisitors: Number(v.uniqueVisitors) || 0,
      activeUsers: Array.isArray(v.activeUsers) ? v.activeUsers.length : 0,
      prompts: Number(v.prompts) || 0,
      uploads: Number(v.uploads) || 0
    }));

  return {
    generatedAt: new Date().toISOString(),
    uptimeSec: Math.round(process.uptime()),
    activePi,
    maxConcurrentPi: MAX_CONCURRENT_PI,
    traffic: {
      totalPageViews: analytics.totalPageViews,
      totalPrompts: analytics.totalPrompts,
      totalUploads: analytics.totalUploads,
      today: {
        date: today,
        pageViews: Number(todayStats.pageViews) || 0,
        uniqueVisitors: Number(todayStats.uniqueVisitors) || 0,
        activeUsers: Array.isArray(todayStats.activeUsers) ? todayStats.activeUsers.length : 0,
        prompts: Number(todayStats.prompts) || 0,
        uploads: Number(todayStats.uploads) || 0
      },
      daily: dailyList
    },
    content: {
      totalUsers: users.length,
      totalSessions,
      totalUploadFiles,
      totalUploadBytes,
      totalTopics
    },
    feedback: {
      total: fbItems.length,
      avgRating,
      ratingCount: ratings.length,
      supportCount: fbItems.filter(x => x.type === 'support').length
    },
    users: users.slice(0, 100)
  };
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (typeof stored !== 'string' || !stored.includes(':')) return false;
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const actual = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function signSessionToken(user) {
  const payload = {
    uid: user.id,
    un: user.username,
    dn: user.displayName,
    dm: !!user.isDemo,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC
  };
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(b64).digest('base64url');
  return `${b64}.${sig}`;
}

function verifySessionToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const dot = token.indexOf('.');
  const b64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!b64 || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(b64).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
    if (!payload || typeof payload.uid !== 'string' || !payload.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (!/^[a-zA-Z0-9_-]{2,48}$/.test(payload.uid)) return null;
    return {
      id: payload.uid,
      username: String(payload.un || payload.uid),
      displayName: String(payload.dn || payload.un || payload.uid),
      isDemo: !!payload.dm
    };
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie;
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function isHttpsRequest(req) {
  if (COOKIE_SECURE_MODE === 'true' || COOKIE_SECURE_MODE === '1') return true;
  if (COOKIE_SECURE_MODE === 'false' || COOKIE_SECURE_MODE === '0') return false;
  if (TRUST_PROXY && String(req.headers['x-forwarded-proto'] || '').toLowerCase().split(',')[0].trim() === 'https') return true;
  return !!req.socket?.encrypted;
}

function buildAuthCookie(req, token, maxAge = SESSION_TTL_SEC) {
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`
  ];
  if (isHttpsRequest(req)) parts.push('Secure');
  return parts.join('; ');
}

function getAuthenticatedUser(req) {
  if (!AUTH_ENABLED) {
    return { id: 'local', username: 'local', displayName: 'Không gian cá nhân', isDemo: false };
  }
  const cookies = parseCookies(req);
  const tok = cookies[AUTH_COOKIE_NAME];
  if (!tok) return null;
  return verifySessionToken(tok);
}

function getClientIp(req) {
  if (TRUST_PROXY && req.headers['x-forwarded-for']) {
    return String(req.headers['x-forwarded-for']).split(',')[0].trim() || 'unknown';
  }
  return req.socket?.remoteAddress || 'unknown';
}

// ---------- Sliding-Window Rate Limiter (in-memory) ----------
const rateBuckets = new Map();
function checkRateLimit(bucket, key, limit, windowMs) {
  const fullKey = `${bucket}:${key}`;
  const now = Date.now();
  let arr = rateBuckets.get(fullKey);
  if (!arr) { arr = []; rateBuckets.set(fullKey, arr); }
  const cutoff = now - windowMs;
  while (arr.length && arr[0] <= cutoff) arr.shift();
  if (arr.length >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((arr[0] + windowMs - now) / 1000));
    return { ok: false, retryAfterSec };
  }
  arr.push(now);
  return { ok: true };
}
setInterval(() => {
  const now = Date.now();
  for (const [k, arr] of rateBuckets) {
    if (!arr.length || now - arr[arr.length - 1] > 30 * 60 * 1000) rateBuckets.delete(k);
  }
}, 5 * 60 * 1000).unref();

// ---------- Multi-User Workspace & Runtime Pool ----------
const runtimes = new Map(); // userId -> UserRuntime

function copyDirRecursiveSync(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const sPath = path.join(src, entry.name);
    const dPath = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDirRecursiveSync(sPath, dPath);
    else if (entry.isFile() && !fs.existsSync(dPath)) {
      try { fs.copyFileSync(sPath, dPath); } catch {}
    }
  }
}

function seedDemoWorkspace(paths) {
  const marker = path.join(paths.baseDir, '.seeded_v1');
  if (fs.existsSync(marker)) return;
  try {
    const dotPi = path.join(PROJECT, '.pi');
    const srcDb = path.join(dotPi, 'data', 'forgetting-radar.sqlite3');
    const dstDb = path.join(paths.radarDir, 'forgetting-radar.sqlite3');
    if (fs.existsSync(srcDb) && !fs.existsSync(dstDb)) {
      fs.copyFileSync(srcDb, dstDb);
    }
    for (const sub of ['Hồ sơ người học', 'Learning History', 'log_even']) {
      copyDirRecursiveSync(path.join(dotPi, sub), path.join(paths.stateDir, sub));
    }
    copyDirRecursiveSync(path.join(dotPi, 'uploads'), paths.uploadsDir);
    const demoLearnerFile = path.join(paths.stateDir, 'learner-persona.json');
    if (!fs.existsSync(demoLearnerFile)) {
      writeJsonAtomicSync(demoLearnerFile, {
        version: 1,
        completed: true,
        skipped: false,
        updatedAt: new Date().toISOString(),
        nickname: 'Người dùng Demo',
        role: 'university',
        majorOrField: 'Công nghệ thông tin & Khoa học dữ liệu',
        primarySubjects: ['CNTT & Lập trình', 'Toán & Logic', 'Khoa học tự nhiên'],
        customSubjects: '',
        mainGoal: 'deep_understanding',
        explanationStyle: 'analogy_first',
        depthPreference: 'balanced',
        exampleDomains: ['tech_gaming', 'daily_life'],
        customInterests: 'Ứng dụng AI và phân tích dữ liệu',
        stuckBehavior: 'socratic_step',
        paceAndPressure: 'steady',
        selfChallenges: ['forget_fast', 'unknown_gaps'],
        sessionDuration: '30–45 phút',
        studyTimes: ['evening'],
        terminologyPref: 'vi_with_en',
        personalNotes: 'Ưu tiên ví dụ trực quan, có sơ đồ ngắn trước khi đi vào công thức.'
      });
    }
    const demoTutorFile = path.join(paths.stateDir, 'tutor-persona.json');
    if (!fs.existsSync(demoTutorFile)) {
      writeJsonAtomicSync(demoTutorFile, defaultTutorPersona());
    }
    fs.writeFileSync(marker, new Date().toISOString() + '\n', 'utf8');
  } catch (e) {
    console.warn('[demo-seed] Cảnh báo seed dữ liệu demo:', e.message);
  }
}

function getRuntime(userId) {
  const key = (!AUTH_ENABLED || userId === 'local') ? 'local' : String(userId);
  let rt = runtimes.get(key);
  if (rt) {
    rt.lastActivityAt = Date.now();
    return rt;
  }

  let paths;
  if (key === 'local') {
    const dotPi = path.join(PROJECT, '.pi');
    const radarDir = path.join(dotPi, 'data');
    paths = {
      isCloudUser: false,
      baseDir: dotPi,
      radarDir,
      radarHtml: path.join(radarDir, 'dashboard.html'),
      stateDir: dotPi,
      uploadsDir: path.join(dotPi, 'uploads'),
      sessionsDir: null
    };
  } else {
    const safeId = key.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId) throw new Error('Mã người dùng không hợp lệ');
    const baseDir = path.join(STORAGE_ROOT, 'users', safeId);
    const radarDir = path.join(baseDir, 'radar');
    const stateDir = path.join(baseDir, 'state');
    const uploadsDir = path.join(baseDir, 'uploads');
    const sessionsDir = path.join(baseDir, 'sessions');
    for (const d of [baseDir, radarDir, stateDir, uploadsDir, sessionsDir]) {
      fs.mkdirSync(d, { recursive: true });
    }
    paths = {
      isCloudUser: true,
      baseDir,
      radarDir,
      radarHtml: path.join(radarDir, 'dashboard.html'),
      stateDir,
      uploadsDir,
      sessionsDir
    };
    if (safeId === 'demo') seedDemoWorkspace(paths);
  }

  rt = {
    userId: key,
    paths,
    pi: null,                 // { proc, chunks, pending:Map, uiOpen:Set, seq, settings }
    lastStatus: { state: 'idle' },
    stderrTail: '',
    clients: new Set(),
    dashboardRender: null,
    sessionOpBusy: false,
    uploadBusy: false,
    lastActivityAt: Date.now()
  };
  runtimes.set(key, rt);
  return rt;
}

const broadcast = (rt, obj) => {
  const line = `data: ${JSON.stringify(obj)}\n\n`;
  for (const res of rt.clients) {
    try { res.write(line); } catch {}
  }
};
const setStatus = (rt, s) => {
  rt.lastStatus = s;
  broadcast(rt, { type: 'web_status', ...s });
};

// ---------- Forgetting Radar Python Bridge (cô lập theo từng user qua PI_LEARN_DATA_DIR) ----------
const RADAR_ACTIONS = new Set([
  'settings', 'settings_set',
  'list', 'due', 'get', 'add', 'edit', 'delete', 'review',
  'category_list', 'category_add', 'category_edit', 'category_delete',
  'draft_list', 'draft_edit', 'draft_approve', 'draft_reject',
  'sources', 'source_read', 'source_delete', 'search',
  'notify_check', 'notif_list', 'notif_respond', 'notif_sent',
  'dashboard'
]);
const MAX_RADAR_FIELD_LEN = 8000;
const MAX_RADAR_BATCH_LEN = 200;
const MAX_RADAR_IDS_COUNT = 500;
const MAX_RADAR_CLI_CHARS = 24000;

function runRadar(rt, args, stdinData = null) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(RADAR_PY)) {
      return reject(new Error('Không tìm thấy script backend: ' + RADAR_PY));
    }
    const py = process.env.PI_LEARN_PYTHON || (IS_WIN ? 'python' : 'python3');
    const env = {
      ...process.env,
      PYTHONIOENCODING: 'utf-8',
      PI_LEARN_DATA_DIR: rt.paths.radarDir
    };
    const opts = {
      cwd: PROJECT,
      encoding: 'utf8',
      timeout: 120000,
      maxBuffer: 16 * 1024 * 1024,
      env
    };
    const parseOut = (s) => {
      for (const cand of [s, s.split('\n').pop()]) {
        try { const v = JSON.parse(cand); if (v && typeof v === 'object' && !Array.isArray(v)) return v; } catch {}
      }
      return null;
    };
    const child = execFile(py, [RADAR_PY, ...args], opts, (err, stdout, stderr) => {
      const out = String(stdout || '').trim();
      const parsed = out ? parseOut(out) : null;
      if (err) {
        if (parsed) return resolve(parsed.ok === true ? { ...parsed, ok: false, error: parsed.error || 'Tiến trình Python thoát với mã lỗi' } : parsed);
        return reject(new Error(String(stderr || err.message || err).trim()));
      }
      if (!parsed) return resolve({ ok: false, error: 'Backend trả về dữ liệu không phải JSON hợp lệ' });
      resolve(parsed);
    });
    if (stdinData && child.stdin) {
      try {
        child.stdin.write(stdinData);
        child.stdin.end();
      } catch {}
    }
  });
}

function renderDashboardShared(rt) {
  if (!rt.dashboardRender) {
    rt.dashboardRender = (async () => {
      const startedAt = Date.now();
      const result = await runRadar(rt, ['dashboard']);
      if (!result || result.ok !== true) throw new Error((result && result.error) || 'Backend không render được dashboard');
      let st;
      try { st = await fs.promises.stat(rt.paths.radarHtml); } catch { throw new Error('Không tìm thấy file dashboard đã render'); }
      if (st.mtimeMs < startedAt - 2000) throw new Error('File dashboard không được làm mới (có thể là bản cũ)');
      return { result, html: await fs.promises.readFile(rt.paths.radarHtml) };
    })().finally(() => { rt.dashboardRender = null; });
  }
  return rt.dashboardRender;
}

// ---------- Pi Agent Process Helpers ----------
const BASE_TOOLS = ['read', 'quiz', 'ask_user_question', 'learner_topic', 'learner_method', 'learner_context', 'forgetting_radar', 'set_session_title'];
const ADV_TOOLS = ['bash', 'edit', 'write'];
const DIALOGS = new Set(['select', 'confirm', 'input', 'editor']);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon'
};

function quoteWin(a) { return /^[\w@%+=:,./\\-]+$/.test(a) ? a : '"' + a.replace(/"/g, '\\"') + '"'; }

const MODEL_CATALOG_TTL_MS = 5 * 60 * 1000;
const CATALOG_ENV_KEYS = [
  'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'OPENROUTER_API_KEY', 'GEMINI_API_KEY',
  'GROQ_API_KEY', 'MISTRAL_API_KEY', 'DEEPSEEK_API_KEY', 'XAI_API_KEY',
  'CEREBRAS_API_KEY', 'FIREWORKS_API_KEY', 'TOGETHER_API_KEY', 'NVIDIA_API_KEY',
  'MINIMAX_API_KEY', 'MOONSHOT_API_KEY', 'KIMI_API_KEY', 'ZAI_API_KEY',
  'AI_GATEWAY_API_KEY', 'OPENCODE_API_KEY', 'CLOUDFLARE_API_KEY', 'XIAOMI_API_KEY'
];
let modelCatalogCache = null;
let modelCatalogPending = null;

function parseListModelsOutput(text) {
  const byProvider = {};
  const lines = String(text || '').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const cols = line.split(/\s+/);
    if (cols.length < 2) continue;
    if (cols[0].toLowerCase() === 'provider' && cols[1].toLowerCase() === 'model') continue;
    const provider = cols[0];
    const id = cols[1];
    if (!provider || !id) continue;
    if (!byProvider[provider]) byProvider[provider] = [];
    byProvider[provider].push({
      provider,
      id,
      context: cols[2] || '',
      maxOut: cols[3] || '',
      thinking: cols[4] === 'yes',
      images: cols[5] === 'yes'
    });
  }
  const providers = Object.keys(byProvider).sort((a, b) => a.localeCompare(b));
  return { providers, byProvider };
}

function loadModelCatalog(forceRefresh = false) {
  if (!forceRefresh && modelCatalogCache && (Date.now() - modelCatalogCache.fetchedAt) < MODEL_CATALOG_TTL_MS) {
    return Promise.resolve(modelCatalogCache);
  }
  if (modelCatalogPending) return modelCatalogPending;
  modelCatalogPending = new Promise((resolve, reject) => {
    const env = { ...process.env };
    for (const k of CATALOG_ENV_KEYS) {
      if (!env[k]) env[k] = 'pi-list-models-placeholder';
    }
    const opts = { cwd: PROJECT, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env };
    let proc;
    const args = ['--list-models'];
    if (/\.(c|m)?js$/.test(PI_BIN)) proc = spawn(process.execPath, [PI_BIN, ...args], opts);
    else if (IS_WIN) proc = spawn([PI_BIN, ...args.map(quoteWin)].join(' '), { ...opts, shell: true });
    else proc = spawn(PI_BIN, args, opts);

    let out = '', err = '', done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      killTree(proc);
      reject(new Error('Hết thời gian tải danh sách model từ Pi'));
    }, 20000);
    proc.stdout.on('data', (d) => { out += d.toString('utf8'); });
    proc.stderr.on('data', (d) => { err += d.toString('utf8'); });
    proc.on('error', (e) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(new Error(e.code === 'ENOENT' ? 'Không tìm thấy lệnh "pi".' : String(e.message)));
    });
    proc.on('exit', (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (code !== 0 && !out.trim()) {
        return reject(new Error(err.trim() || 'Không lấy được danh sách model từ Pi'));
      }
      const parsed = parseListModelsOutput(out);
      modelCatalogCache = { fetchedAt: Date.now(), ...parsed };
      resolve(modelCatalogCache);
    });
  }).finally(() => { modelCatalogPending = null; });
  return modelCatalogPending;
}

function resolveEffectiveSettings(raw) {
  const s = {
    provider: String(raw?.provider || '').trim(),
    model: String(raw?.model || '').trim(),
    apiKey: String(raw?.apiKey || '').trim(),
    continueSession: !!raw?.continueSession,
    advanced: ALLOW_ADVANCED_TOOLS ? !!raw?.advanced : false
  };
  let useServerDefaultKey = false;
  if (!s.provider && !s.model && HAS_SERVER_DEFAULT_AI) {
    s.provider = DEFAULT_PROVIDER;
    s.model = DEFAULT_MODEL;
    if (!s.apiKey) useServerDefaultKey = true;
  } else if (!s.apiKey && HAS_SERVER_DEFAULT_AI && s.provider.toLowerCase() === DEFAULT_PROVIDER.toLowerCase()) {
    useServerDefaultKey = true;
  }
  return { ...s, useServerDefaultKey };
}

function buildPiSpawnSpec(rt, effective) {
  const args = ['--mode', 'rpc', '--approve'];
  if (effective.provider) args.push('--provider', effective.provider);
  if (effective.model) args.push('--model', effective.model);
  if (effective.continueSession) args.push('--continue');
  if (rt.paths.sessionsDir) args.push('--session-dir', rt.paths.sessionsDir);

  const tools = effective.advanced ? BASE_TOOLS.concat(ADV_TOOLS) : BASE_TOOLS;
  args.push('--tools', tools.join(','));
  if (fs.existsSync(HINTS)) args.push('--append-system-prompt', HINTS);

  // Truyền API key và đường dẫn cô lập qua biến môi trường (không đưa key lên dòng lệnh ps aux)
  const env = { ...process.env };
  // Không để lọt bí mật auth của server sang tiến trình con
  delete env.AUTH_SECRET;
  delete env.DEFAULT_API_KEY;

  if (CLOUD_MODE) {
    env.PI_LEARN_CLOUD_MODE = '1';
  }
  env.PI_LEARN_DATA_DIR = rt.paths.radarDir;
  env.PI_LEARN_STATE_DIR = rt.paths.stateDir;
  if (rt.paths.isCloudUser) {
    env.PI_LEARN_UPLOADS_DIR = rt.paths.uploadsDir;
    env.PI_CODING_AGENT_SESSION_DIR = rt.paths.sessionsDir;
  }

  const provKey = PROVIDER_ENV_MAP[(effective.provider || '').toLowerCase()];
  if (effective.apiKey) {
    // Người dùng nhập BYOK riêng -> ưu tiên key của người dùng, xóa key mặc định của server để không nhầm lẫn
    if (provKey) {
      env[provKey] = effective.apiKey;
    } else {
      args.push('--api-key', effective.apiKey);
    }
  } else if (effective.useServerDefaultKey && DEFAULT_API_KEY) {
    if (provKey) env[provKey] = DEFAULT_API_KEY;
    else env.GEMINI_API_KEY = DEFAULT_API_KEY;
  }

  return { args, env };
}

function killTree(proc) {
  if (!proc || proc.exitCode !== null) return;
  try { proc.stdin.end(); } catch {}
  setTimeout(() => {
    if (proc.exitCode !== null) return;
    if (IS_WIN) spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F']);
    else try { proc.kill('SIGTERM'); } catch {}
  }, 2500);
}

function cancelDialogs(rt) {
  if (!rt.pi) return;
  for (const id of rt.pi.uiOpen) {
    try { writePi(rt, { type: 'extension_ui_response', id, cancelled: true }); } catch {}
  }
  rt.pi.uiOpen.clear();
}

function writePi(rt, obj) {
  if (!rt.pi || rt.pi.proc.exitCode !== null || !rt.pi.proc.stdin.writable) throw new Error('Pi chưa chạy');
  rt.lastActivityAt = Date.now();
  rt.pi.proc.stdin.write(JSON.stringify(obj) + '\n');
}

function requestPi(rt, cmd, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    if (!rt.pi) return reject(new Error('Pi chưa chạy'));
    const id = cmd.id || 'w' + (++rt.pi.seq);
    const timer = setTimeout(() => { rt.pi && rt.pi.pending.delete(id); reject(new Error('Pi không trả lời kịp (' + cmd.type + ')')); }, timeoutMs);
    rt.pi.pending.set(id, (r) => { clearTimeout(timer); resolve(r); });
    try { writePi(rt, { ...cmd, id }); } catch (e) { clearTimeout(timer); rt.pi && rt.pi.pending.delete(id); reject(e); }
  });
}

function handleRecord(rt, rec) {
  rt.lastActivityAt = Date.now();
  if (rec.type === 'response' && rec.id && rt.pi && rt.pi.pending.has(rec.id)) {
    const f = rt.pi.pending.get(rec.id); rt.pi.pending.delete(rec.id); f(rec);
  } else if (rec.type === 'extension_ui_request' && DIALOGS.has(rec.method) && rt.pi) {
    rt.pi.uiOpen.add(rec.id);
  }
  broadcast(rt, rec);
}

function stopPi(rt, notify = true) {
  if (rt.pi) {
    const old = rt.pi;
    rt.pi = null;
    killTree(old.proc);
  }
  if (notify) setStatus(rt, { state: 'idle' });
}

function enforcePiCapacity(targetUserId) {
  const active = [];
  for (const rt of runtimes.values()) {
    if (rt.pi && rt.userId !== targetUserId) active.push(rt);
  }
  if (active.length < MAX_CONCURRENT_PI) return true;
  // Ưu tiên tắt tiến trình không còn kết nối SSE, sau đó đến tiến trình rảnh lâu nhất
  active.sort((a, b) => {
    if (a.clients.size === 0 && b.clients.size > 0) return -1;
    if (a.clients.size > 0 && b.clients.size === 0) return 1;
    return a.lastActivityAt - b.lastActivityAt;
  });
  const victim = active[0];
  if (victim && (victim.clients.size === 0 || (Date.now() - victim.lastActivityAt) > 2 * 60 * 1000)) {
    stopPi(victim, true);
    return true;
  }
  return false;
}

function startPi(rt, rawSettings) {
  if (!enforcePiCapacity(rt.userId)) {
    const err = new Error('Hệ thống đang có nhiều người học cùng lúc. Vui lòng thử lại sau vài giây.');
    err.httpCode = 503;
    throw err;
  }
  if (rt.pi) { const old = rt.pi; rt.pi = null; killTree(old.proc); }
  rt.stderrTail = '';
  rt.lastActivityAt = Date.now();

  const effective = resolveEffectiveSettings(rawSettings);
  const { args, env } = buildPiSpawnSpec(rt, effective);
  let proc;
  const opts = { cwd: PROJECT, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env };
  if (/\.(c|m)?js$/.test(PI_BIN)) proc = spawn(process.execPath, [PI_BIN, ...args], opts);
  else if (IS_WIN) proc = spawn([PI_BIN, ...args.map(quoteWin)].join(' '), { ...opts, shell: true });
  else proc = spawn(PI_BIN, args, opts);

  const me = {
    proc,
    chunks: Buffer.alloc(0),
    pending: new Map(),
    uiOpen: new Set(),
    seq: 0,
    settings: {
      provider: effective.provider,
      model: effective.model,
      continueSession: effective.continueSession,
      advanced: effective.advanced,
      usingServerDefault: effective.useServerDefaultKey
    }
  };
  rt.pi = me;
  setStatus(rt, { state: 'starting' });

  proc.stdout.on('data', (d) => {
    me.chunks = Buffer.concat([me.chunks, d]);
    let i;
    while ((i = me.chunks.indexOf(0x0a)) >= 0) {
      let line = me.chunks.subarray(0, i); me.chunks = me.chunks.subarray(i + 1);
      if (line.length && line[line.length - 1] === 0x0d) line = line.subarray(0, line.length - 1);
      if (!line.length) continue;
      let rec; try { rec = JSON.parse(line.toString('utf8')); } catch { continue; }
      if (rt.pi === me) handleRecord(rt, rec);
    }
  });
  proc.stderr.on('data', (d) => {
    const txt = d.toString('utf8');
    rt.stderrTail = (rt.stderrTail + txt).slice(-4000);
    broadcast(rt, { type: 'web_stderr', text: txt });
  });
  proc.on('error', (e) => {
    if (rt.pi === me) {
      rt.pi = null;
      setStatus(rt, { state: 'exited', error: e.code === 'ENOENT' ? 'Không tìm thấy lệnh "pi". Hãy cài Pi và mở lại.' : String(e.message) });
    }
  });
  proc.on('exit', (code, sig) => {
    if (rt.pi !== me) return;
    rt.pi = null;
    setStatus(rt, { state: 'exited', code, signal: sig, error: rt.stderrTail.trim().slice(-1500) || undefined });
  });

  requestPi(rt, { type: 'get_state' }, 45000).then((r) => {
    if (rt.pi === me) setStatus(rt, { state: 'ready', data: r.data, project: CLOUD_MODE ? 'PI Learn Cloud' : PROJECT });
  }).catch(() => {});
}

// Tự động giải phóng tiến trình Pi rảnh để tiết kiệm RAM trên Azure B1s
setInterval(() => {
  if (!CLOUD_MODE) return;
  const now = Date.now();
  for (const rt of runtimes.values()) {
    if (!rt.pi) continue;
    const idleMs = now - rt.lastActivityAt;
    if (idleMs > PI_IDLE_TIMEOUT_MS || (rt.clients.size === 0 && idleMs > 5 * 60 * 1000)) {
      stopPi(rt, true);
    }
  }
}, 60 * 1000).unref();

function validateStartSettings(s) {
  if (!s || typeof s !== 'object') return 'Thiếu cài đặt';
  for (const k of ['provider', 'model', 'apiKey']) if (s[k] != null && typeof s[k] !== 'string') return 'Cài đặt không hợp lệ';
  if (/[\r\n]/.test((s.provider || '') + (s.model || '') + (s.apiKey || ''))) return 'Cài đặt không hợp lệ';
  if (s.apiKey && !s.model) return 'Cần nhập tên model khi dùng API key';
  if (s.provider && !s.model) return 'Cần nhập tên model khi chọn provider';
  return null;
}

// ---------- Step 6B: Session History Helpers (fail-closed, cô lập theo user) ----------
const SESSION_FILE_RE = /^\d{4}-\d{2}-\d{2}T[0-9-]+Z_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jsonl$/;
const SESSION_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_SESSIONS_LIST = 200;
const MAX_SESSION_COUNT_BYTES = 4 * 1024 * 1024;

function normPath(p) {
  const r = path.resolve(p);
  return IS_WIN ? r.toLowerCase() : r;
}

async function getLiveSessionState(rt, opts = {}) {
  const requireSessionId = opts && opts.requireSessionId !== undefined ? Boolean(opts.requireSessionId) : true;
  if (!rt.pi) {
    const err = new Error('Pi chưa khởi động');
    err.httpCode = 409;
    throw err;
  }
  let r;
  try {
    r = await requestPi(rt, { type: 'get_state' }, 15000);
  } catch {
    const err = new Error('Không lấy được trạng thái phiên từ Pi');
    err.httpCode = 503;
    throw err;
  }
  if (!r || r.success === false || !r.data || typeof r.data.sessionFile !== 'string' || !r.data.sessionFile.trim()) {
    const err = new Error('Pi không trả về thông tin phiên hợp lệ');
    err.httpCode = 503;
    throw err;
  }
  const rawSessionId = typeof r.data.sessionId === 'string' ? r.data.sessionId.trim().toLowerCase() : '';
  if (requireSessionId && !rawSessionId) {
    const err = new Error('Pi không trả về mã phiên hiện hành hợp lệ');
    err.httpCode = 503;
    throw err;
  }
  const sessionFile = path.resolve(r.data.sessionFile);
  const sessionDir = path.dirname(sessionFile);
  if (rt.paths.sessionsDir) {
    const allowedDir = normPath(rt.paths.sessionsDir);
    const actualDir = normPath(sessionDir);
    if (actualDir !== allowedDir && !actualDir.startsWith(allowedDir + path.sep)) {
      const err = new Error('Thư mục phiên không hợp lệ');
      err.httpCode = 403;
      throw err;
    }
  }
  return {
    sessionFile,
    sessionDir,
    sessionId: rawSessionId || null,
    isStreaming: Boolean(r.data.isStreaming),
    isCompacting: Boolean(r.data.isCompacting)
  };
}

async function isCurrentSession(id, fullPath, state) {
  if (!state) return false;
  if (state.sessionId && typeof id === 'string' && id.trim().toLowerCase() === state.sessionId) return true;
  if (state.sessionFile && normPath(fullPath) === normPath(state.sessionFile)) return true;
  if (state.sessionFile) {
    try {
      const [rpA, rpB] = await Promise.all([
        fs.promises.realpath(fullPath),
        fs.promises.realpath(state.sessionFile)
      ]);
      const nA = IS_WIN ? rpA.toLowerCase() : rpA;
      const nB = IS_WIN ? rpB.toLowerCase() : rpB;
      if (nA === nB) return true;
    } catch {}
  }
  return false;
}

async function resolveSessionFileById(sessionDir, rawId) {
  if (typeof rawId !== 'string' || !SESSION_UUID_RE.test(rawId)) {
    return { code: 400, error: 'ID phiên không hợp lệ' };
  }
  let entries;
  try {
    entries = await fs.promises.readdir(sessionDir, { withFileTypes: true });
  } catch {
    return { code: 503, error: 'Không đọc được thư mục phiên' };
  }
  const suffix = '_' + rawId + '.jsonl';
  const matches = [];
  for (const e of entries) {
    if (e.isDirectory()) continue;
    if (!SESSION_FILE_RE.test(e.name) || !e.name.endsWith(suffix)) continue;
    matches.push(e.name);
  }
  if (matches.length === 0) return { code: 404, error: 'Không tìm thấy phiên' };
  if (matches.length > 1) return { code: 409, error: 'Phát hiện nhiều file trùng ID phiên, từ chối thao tác' };
  const fullPath = path.resolve(sessionDir, matches[0]);
  if (normPath(path.dirname(fullPath)) !== normPath(sessionDir)) {
    return { code: 400, error: 'Đường dẫn phiên không hợp lệ' };
  }
  let lst;
  try { lst = await fs.promises.lstat(fullPath); } catch { return { code: 404, error: 'Không tìm thấy phiên' }; }
  if (lst.isSymbolicLink() || !lst.isFile()) return { code: 400, error: 'File phiên không hợp lệ' };
  return { fullPath, filename: matches[0], stat: lst };
}

function extractUserText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.filter((b) => b && b.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n');
  }
  return '';
}

const SKILL_TITLE_LABELS = {
  slides: 'Slides',
  teach: 'Học',
  'forgetting-radar': 'Ôn tập',
  researcher: 'Nghiên cứu',
  visualize: 'Trực quan hóa',
  'knowledge-check': 'Kiểm tra',
  'ai-test-generator': 'Tạo đề',
  'surprise-quiz': 'Quiz nhanh'
};

function truncateSessionTitle(str, max = 80) {
  const s = String(str || '').replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s;
}

function cleanFallbackSessionTitle(rawText) {
  let s = String(rawText || '');
  let skillName = null;
  const skillRe = /<skill\b[^>]*\bname="([^"]+)"[^>]*>[\s\S]*?(?:<\/skill>|$)/gi;
  s = s.replace(skillRe, (_m, n) => {
    if (!skillName && n) skillName = String(n).trim().toLowerCase();
    return ' ';
  });
  s = s.replace(/\[HỆ THỐNG HỌC TẬP:[\s\S]*?(?:\]|$)/gi, ' ');
  let isRadar = false;
  if (/^\s*\[Forgetting Radar\]/i.test(s)) {
    isRadar = true;
    s = s.replace(/^\s*\[Forgetting Radar\]\s*/i, '');
  }
  s = s.replace(/[\x00-\x1f\x7f\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (isRadar) {
    s = s.replace(/^Bắt đầu\s+/i, '');
    if (s) s = s[0].toUpperCase() + s.slice(1);
    return truncateSessionTitle(s || 'Ôn tập FSRS');
  }
  if (skillName) {
    const label = SKILL_TITLE_LABELS[skillName] || skillName;
    if (!s) return truncateSessionTitle(label);
    const lowerS = s.toLowerCase();
    const lowerLabel = label.toLowerCase();
    if (lowerS.startsWith(lowerLabel) || (skillName === 'teach' && /^(học|dạy|tìm hiểu|ôn tập)\b/i.test(s))) {
      return truncateSessionTitle(s[0].toUpperCase() + s.slice(1));
    }
    return truncateSessionTitle(`${label}: ${s}`);
  }
  return truncateSessionTitle(s);
}

function extractTopicTitle(msg) {
  if (!msg || msg.role !== 'assistant' || !Array.isArray(msg.content)) return null;
  for (const b of msg.content) {
    if (!b || b.type !== 'toolCall' || b.name !== 'learner_topic' || !b.arguments || typeof b.arguments !== 'object') continue;
    const subj = String(b.arguments.subject || '').replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim();
    const top = String(b.arguments.topic || '').replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim();
    let combined = top || subj;
    if (subj && top && !top.toLowerCase().includes(subj.toLowerCase())) {
      combined = `${subj} — ${top}`;
    }
    if (combined) return truncateSessionTitle(combined);
  }
  return null;
}

function parseFilenameTimestamp(filename) {
  const us = filename.indexOf('_');
  if (us <= 0) return null;
  const raw = filename.slice(0, us);
  const m = raw.match(/^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})(?:-(\d{1,3}))?Z$/);
  if (!m) return null;
  return `${m[1]}T${m[2]}:${m[3]}:${m[4]}${m[5] ? '.' + m[5] : ''}Z`;
}

async function readSessionMeta(fullPath, filename, stat, state) {
  const id = filename.slice(-42, -6);
  const tooLarge = stat.size > MAX_SESSION_COUNT_BYTES;
  let validHeader = false;
  let headerTs = null;
  let name = null;
  let topicTitle = null;
  let fallbackTitle = null;
  let messageCount = tooLarge ? null : 0;
  let linesRead = 0;

  await new Promise((resolve) => {
    const stream = fs.createReadStream(fullPath, { encoding: 'utf8', end: tooLarge ? 65535 : undefined });
    const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try { rl.close(); } catch {}
      try { stream.destroy(); } catch {}
      resolve();
    };
    stream.on('error', finish);
    rl.on('error', finish);
    rl.on('close', finish);
    rl.on('line', (line) => {
      if (done) return;
      const trimmed = line.trim();
      if (!trimmed) return;
      linesRead++;
      let obj;
      try { obj = JSON.parse(trimmed); } catch { if (linesRead === 1) finish(); return; }
      if (!obj || typeof obj !== 'object') { if (linesRead === 1) finish(); return; }
      if (linesRead === 1) {
        if (obj.type !== 'session') { finish(); return; }
        validHeader = true;
        if (typeof obj.timestamp === 'string' && obj.timestamp) headerTs = obj.timestamp;
        return;
      }
      if (obj.type === 'session_info') {
        if (typeof obj.name === 'string') {
          const cleaned = obj.name.replace(/[\x00-\x1f\x7f]/g, ' ').trim();
          name = cleaned || null;
        }
      } else if (obj.type === 'message') {
        if (!tooLarge) messageCount++;
        const msg = (obj.message && typeof obj.message === 'object') ? obj.message : obj;
        if (fallbackTitle === null && msg && msg.role === 'user') {
          const cleaned = cleanFallbackSessionTitle(extractUserText(msg.content));
          if (cleaned) fallbackTitle = cleaned;
        } else if (topicTitle === null && msg && msg.role === 'assistant') {
          const t = extractTopicTitle(msg);
          if (t) topicTitle = t;
        }
      }
      if (tooLarge && linesRead >= 100) finish();
    });
  });

  if (!validHeader) return null;
  const current = await isCurrentSession(id, fullPath, state);
  const title = topicTitle || fallbackTitle;
  return {
    id,
    name,
    title,
    timestamp: headerTs || parseFilenameTimestamp(filename) || new Date(stat.mtimeMs).toISOString(),
    mtime: Math.round(stat.mtimeMs),
    messageCount,
    current
  };
}

// ---------- Step 7.3: Document Upload Helpers ----------
const MAX_UPLOAD_BODY_BYTES = 15 * 1024 * 1024;
const MAX_UPLOAD_FILE_BYTES = 10 * 1024 * 1024;
const MAX_UPLOAD_B64_LEN = Math.ceil(MAX_UPLOAD_FILE_BYTES / 3) * 4;
const UPLOAD_ALLOWED_EXTS = new Set(['.txt', '.md', '.pdf', '.docx', '.pptx']);
const UPLOAD_WIN_RESERVED_RE = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i;
const UPLOAD_B64_RE = /^[A-Za-z0-9+/]*={0,2}$/;

function sanitizeUploadFilename(rawFilename) {
  if (typeof rawFilename !== 'string' || rawFilename.length === 0 || rawFilename.length > 255) {
    return { error: 'Tên tệp không hợp lệ (1–255 ký tự).' };
  }
  const normalized = rawFilename.normalize('NFC');
  if (/[\x00-\x1f\x7f:]/.test(normalized)) return { error: 'Tên tệp chứa ký tự không hợp lệ.' };
  const segs = normalized.split(/[\\/]/);
  let base = segs[segs.length - 1] || '';
  base = base.replace(/[<>\"|?*]/g, '_');
  base = base.replace(/[. ]+$/, '');
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx < 0) return { error: 'Định dạng không được hỗ trợ. Chỉ nhận .txt, .md, .pdf, .docx, .pptx.' };
  const ext = base.slice(dotIdx).toLowerCase();
  if (!UPLOAD_ALLOWED_EXTS.has(ext)) return { error: 'Định dạng không được hỗ trợ. Chỉ nhận .txt, .md, .pdf, .docx, .pptx.' };
  let stem = base.slice(0, dotIdx);
  const firstDotPart = stem.split('.')[0].trim();
  if (UPLOAD_WIN_RESERVED_RE.test(stem.trim()) || UPLOAD_WIN_RESERVED_RE.test(firstDotPart)) {
    return { error: 'Tên tệp không được phép sử dụng.' };
  }
  if (stem.replace(/[. ]+/g, '') === '') {
    stem = 'tai-lieu';
  } else {
    stem = stem.trim();
    const chars = Array.from(stem);
    if (chars.length > 80) stem = chars.slice(0, 80).join('').replace(/[. ]+$/, '') || 'tai-lieu';
  }
  return { cleanName: stem + ext, ext };
}

function decodeStrictBase64(b64) {
  if (typeof b64 !== 'string' || b64.length === 0) return { code: 400, error: 'Thiếu nội dung tệp.' };
  if (b64.length > MAX_UPLOAD_B64_LEN) return { code: 413, error: 'Tệp quá 10 MB.' };
  if (/^data:/i.test(b64) || /\s/.test(b64) || b64.length % 4 !== 0 || !UPLOAD_B64_RE.test(b64)) {
    return { code: 400, error: 'Dữ liệu base64 không hợp lệ.' };
  }
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 1) return { code: 400, error: 'Tệp rỗng.' };
  if (buf.length > MAX_UPLOAD_FILE_BYTES) return { code: 413, error: 'Tệp quá 10 MB.' };
  if (buf.toString('base64') !== b64) return { code: 400, error: 'Dữ liệu base64 không hợp lệ.' };
  return { buf };
}

function validateUploadContent(buf, ext) {
  if (ext === '.pdf') {
    if (buf.length < 5 || buf[0] !== 0x25 || buf[1] !== 0x50 || buf[2] !== 0x44 || buf[3] !== 0x46 || buf[4] !== 0x2D) {
      return 'Tệp PDF không hợp lệ (không đúng định dạng %PDF-).';
    }
    return null;
  }
  if (ext === '.docx' || ext === '.pptx') {
    if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4B || buf[2] !== 0x03 || buf[3] !== 0x04) {
      return 'Tệp ' + ext + ' không hợp lệ.';
    }
    return null;
  }
  if (ext === '.txt' || ext === '.md') {
    if (buf.includes(0x00)) return 'Tệp văn bản không hợp lệ. Hãy lưu lại tệp bằng bảng mã UTF-8.';
    try { new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch { return 'Tệp văn bản không đúng bảng mã UTF-8. Hãy lưu lại tệp bằng bảng mã UTF-8.'; }
    return null;
  }
  return 'Định dạng không được hỗ trợ. Chỉ nhận .txt, .md, .pdf, .docx, .pptx.';
}

function mapUploadIngestError(rawMsg) {
  const s = String(rawMsg || '');
  if (/PDF\s*scan/i.test(s) || /không có lớp văn bản/i.test(s)) {
    return 'PDF này là ảnh scan, chưa hỗ trợ. Hãy dùng PDF có chữ chọn/copy được.';
  }
  if (/No module named|ModuleNotFoundError/i.test(s)) {
    return 'Máy chủ chưa cài đủ thư viện đọc tài liệu (xem requirements.txt).';
  }
  return 'Không đọc được nội dung tài liệu này.';
}

// ---------- Phase 2: Persona Profile, Tutor Personality & Learner Model Helpers ----------
const TUTOR_PRESETS = [
  {
    id: 'pipi_balanced',
    name: 'Pipi Cân Bằng',
    badge: 'Mặc định',
    tagline: 'Thân thiện, ấm áp, gợi mở vừa phải, cân bằng giữa trực quan và thực hành.',
    sliders: { warmth: 4, socratic: 3, strictness: 2, humor: 3, conciseness: 3 }
  },
  {
    id: 'socratic_mentor',
    name: 'Thầy Socratic',
    badge: 'Gợi mở sâu',
    tagline: 'Ít đưa đáp án ngay; dẫn dắt bằng chuỗi câu hỏi phản biện giúp tự khám phá bản chất.',
    sliders: { warmth: 3, socratic: 5, strictness: 4, humor: 2, conciseness: 3 }
  },
  {
    id: 'strict_professor',
    name: 'Giáo sư Nghiêm khắc',
    badge: 'Học thuật',
    tagline: 'Chính xác, sắc bén, yêu cầu lập luận chặt chẽ, bắt lỗi tỉ mỉ và không nịnh nọt.',
    sliders: { warmth: 2, socratic: 3, strictness: 5, humor: 1, conciseness: 4 }
  },
  {
    id: 'cheerful_buddy',
    name: 'Bạn đồng hành Vui tính',
    badge: 'Thoải mái',
    tagline: 'Gần gũi, hài hước thông minh, nhiều ví dụ đời thường, giảm tối đa áp lực khi học.',
    sliders: { warmth: 5, socratic: 2, strictness: 1, humor: 5, conciseness: 3 }
  },
  {
    id: 'exam_coach',
    name: 'HLV Luyện thi',
    badge: 'Tốc chiến',
    tagline: 'Siêu súc tích, đánh thẳng trọng tâm, nhấn mạnh bẫy đề thi và mẹo nhận diện nhanh.',
    sliders: { warmth: 3, socratic: 3, strictness: 4, humor: 2, conciseness: 5 }
  },
  {
    id: 'roast_master',
    name: 'Tiền bối "Khịa" Yêu',
    badge: 'Mặn mà',
    tagline: 'Châm chọc duyên dáng khi bạn đoán bừa, ví von lầy lội khó quên nhưng chốt kiến thức sắc bén.',
    sliders: { warmth: 3, socratic: 4, strictness: 4, humor: 5, conciseness: 4 }
  }
];
const TUTOR_PRESET_MAP = new Map(TUTOR_PRESETS.map((p) => [p.id, p]));

function writeJsonAtomicSync(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = filePath + '.tmp.' + process.pid + '.' + Date.now();
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, filePath);
}

function readJsonFileSync(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const lst = fs.lstatSync(filePath);
    if (lst.isSymbolicLink() || !lst.isFile()) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function sanitizePersonaText(raw, maxLen) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen);
}

function sanitizeStringList(raw, maxItems, maxItemLen, allowSet = null) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    const s = sanitizePersonaText(String(item ?? ''), maxItemLen);
    if (!s || seen.has(s)) continue;
    if (allowSet && !allowSet.has(s)) continue;
    seen.add(s);
    out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
}

function defaultLearnerPersona() {
  return {
    version: 1,
    completed: false,
    skipped: false,
    updatedAt: null,
    nickname: '',
    role: '',
    majorOrField: '',
    primarySubjects: [],
    customSubjects: '',
    mainGoal: '',
    explanationStyle: '',
    depthPreference: '',
    exampleDomains: [],
    customInterests: '',
    stuckBehavior: '',
    paceAndPressure: '',
    selfChallenges: [],
    sessionDuration: '',
    studyTimes: [],
    terminologyPref: 'vi_with_en',
    personalNotes: ''
  };
}

function defaultTutorPersona() {
  const base = TUTOR_PRESETS[0];
  return {
    version: 1,
    presetId: base.id,
    sliders: { ...base.sliders },
    addressing: '',
    customRules: '',
    updatedAt: null
  };
}

function validateLearnerPersonaPayload(body, existing) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Dữ liệu hồ sơ không hợp lệ.' };
  }
  if (body.skipped === true && body.completed !== true) {
    const cur = existing && typeof existing === 'object' ? existing : defaultLearnerPersona();
    return {
      profile: {
        ...defaultLearnerPersona(),
        ...cur,
        version: 1,
        skipped: true,
        updatedAt: new Date().toISOString()
      }
    };
  }
  const ROLES = new Set(['', 'high_school', 'university', 'working_pro', 'self_learner', 'other']);
  const GOALS = new Set(['', 'exam_high_score', 'deep_understanding', 'practical_project', 'interview_cert', 'explore_thinking']);
  const EXPLAINS = new Set(['', 'analogy_first', 'theory_first', 'worked_example', 'compare_contrast', 'visual_tables']);
  const DEPTHS = new Set(['', 'concise', 'balanced', 'deep']);
  const STUCKS = new Set(['', 'socratic_step', 'short_hint_retry', 'direct_correction', 'new_angle']);
  const PACES = new Set(['', 'gentle', 'steady', 'fast_challenge']);
  const TERMS = new Set(['', 'vi_only', 'vi_with_en', 'bilingual', 'en_primary']);
  const DOMAINS = new Set(['daily_life', 'tech_gaming', 'business_finance', 'science_eng', 'media_sports', 'pure_academic']);
  const CHALLENGES = new Set(['forget_fast', 'rote_memorization', 'discouraged_hard', 'distracted', 'unknown_gaps', 'afraid_wrong']);
  const TIMES = new Set(['morning', 'afternoon', 'evening', 'late_night']);

  const pickEnum = (val, set, fallback = '') => {
    const s = sanitizePersonaText(String(val ?? ''), 40);
    return set.has(s) ? s : fallback;
  };

  const profile = {
    version: 1,
    completed: body.completed !== false,
    skipped: false,
    updatedAt: new Date().toISOString(),
    nickname: sanitizePersonaText(String(body.nickname ?? ''), 60),
    role: pickEnum(body.role, ROLES),
    majorOrField: sanitizePersonaText(String(body.majorOrField ?? ''), 100),
    primarySubjects: sanitizeStringList(body.primarySubjects, 10, 60),
    customSubjects: sanitizePersonaText(String(body.customSubjects ?? ''), 120),
    mainGoal: pickEnum(body.mainGoal, GOALS),
    explanationStyle: pickEnum(body.explanationStyle, EXPLAINS),
    depthPreference: pickEnum(body.depthPreference, DEPTHS),
    exampleDomains: sanitizeStringList(body.exampleDomains, 8, 40, DOMAINS),
    customInterests: sanitizePersonaText(String(body.customInterests ?? ''), 140),
    stuckBehavior: pickEnum(body.stuckBehavior, STUCKS),
    paceAndPressure: pickEnum(body.paceAndPressure, PACES),
    selfChallenges: sanitizeStringList(body.selfChallenges, 8, 40, CHALLENGES),
    sessionDuration: sanitizePersonaText(String(body.sessionDuration ?? ''), 40),
    studyTimes: sanitizeStringList(body.studyTimes, 6, 30, TIMES),
    terminologyPref: pickEnum(body.terminologyPref, TERMS, 'vi_with_en'),
    personalNotes: sanitizePersonaText(String(body.personalNotes ?? ''), 600)
  };
  return { profile };
}

function validateTutorPersonaPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Dữ liệu tính cách gia sư không hợp lệ.' };
  }
  const rawPreset = sanitizePersonaText(String(body.presetId || 'pipi_balanced'), 40);
  const presetId = (rawPreset === 'custom' || TUTOR_PRESET_MAP.has(rawPreset)) ? rawPreset : 'pipi_balanced';
  const baseSliders = (TUTOR_PRESET_MAP.get(presetId) || TUTOR_PRESETS[0]).sliders;
  const rawSliders = (body.sliders && typeof body.sliders === 'object') ? body.sliders : {};
  const clamp = (v, fb) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return Math.max(1, Math.min(5, Math.round(n)));
  };
  const sliders = {
    warmth: clamp(rawSliders.warmth, baseSliders.warmth),
    socratic: clamp(rawSliders.socratic, baseSliders.socratic),
    strictness: clamp(rawSliders.strictness, baseSliders.strictness),
    humor: clamp(rawSliders.humor, baseSliders.humor),
    conciseness: clamp(rawSliders.conciseness, baseSliders.conciseness)
  };
  const tutor = {
    version: 1,
    presetId,
    sliders,
    addressing: sanitizePersonaText(String(body.addressing ?? ''), 60),
    customRules: sanitizePersonaText(String(body.customRules ?? ''), 1000),
    updatedAt: new Date().toISOString()
  };
  return { tutor };
}

const LEARNER_KEY_RE = /^[a-z0-9_]{1,80}$/;
const VALID_NODE_STATES = new Set(['chua_do', 'chua_biet', 'mot_phan', 'ngo_nhan', 'chac']);
const VALID_OVERRIDE_STATES = new Set(['chua_biet', 'mot_phan', 'ngo_nhan', 'chac']);

function recomputeNodeStateBasic(rec) {
  const attempts = Array.isArray(rec.attempts) ? rec.attempts : [];
  const flags = Array.isArray(rec.flags) ? rec.flags.filter((f) => f !== 'chinh_tay') : [];
  if (rec.override && VALID_OVERRIDE_STATES.has(rec.override)) {
    rec.state = rec.override;
    flags.push('chinh_tay');
    rec.flags = flags;
    return;
  }
  delete rec.override;
  if (!attempts.length) {
    rec.state = 'chua_do';
    rec.flags = [];
    return;
  }
  const latestPerItem = new Map();
  for (const a of attempts) latestPerItem.set(a.item, a);
  const corr = [...latestPerItem.values()].filter((a) => a.ok && (a.help || 0) === 0 && a.conf !== 'doan');
  const typed = corr.filter((a) => a.type);
  const hasDifferentTypes = typed.length === corr.length && new Set(typed.map((a) => a.type)).size >= 2;
  const last = attempts[attempts.length - 1];
  if (rec.misconception) {
    rec.state = 'ngo_nhan';
  } else if (corr.length >= 2 && hasDifferentTypes) {
    rec.state = last.ok ? 'chac' : 'mot_phan';
  } else if (attempts.some((a) => a.ok)) {
    rec.state = 'mot_phan';
  } else {
    rec.state = 'chua_biet';
  }
  rec.flags = flags;
}

function summarizeLearnerProfiles(stateDir) {
  const profileDir = path.join(stateDir, 'Hồ sơ người học');
  const historyDir = path.join(stateDir, 'Learning History');
  const summary = {
    totalTopics: 0,
    totalNodes: 0,
    stateCounts: { chac: 0, mot_phan: 0, ngo_nhan: 0, chua_biet: 0, chua_do: 0 },
    totalAttempts: 0,
    totalCorrect: 0,
    totalDontKnow: 0,
    accuracyPct: 0,
    luckyGuesses: 0,
    overconfidentErrors: 0,
    calibratedSure: 0,
    totalSessions: 0
  };
  const topics = [];
  let files = [];
  try {
    files = fs.readdirSync(profileDir).filter((f) => f.endsWith('.json'));
  } catch {
    return { summary, topics };
  }
  for (const file of files) {
    const key = file.slice(0, -5);
    if (!LEARNER_KEY_RE.test(key)) continue;
    const p = readJsonFileSync(path.join(profileDir, file));
    if (!p || typeof p !== 'object') continue;
    const h = readJsonFileSync(path.join(historyDir, file));
    const nodesObj = (p.nodes && typeof p.nodes === 'object') ? p.nodes : {};
    const nodeEntries = Object.entries(nodesObj);
    const sc = { chac: 0, mot_phan: 0, ngo_nhan: 0, chua_biet: 0, chua_do: 0 };
    let tAttempts = 0, tCorrect = 0, tDk = 0, tLucky = 0, tOverconf = 0, tSureOk = 0, tFlagged = 0;

    for (const [, rec] of nodeEntries) {
      if (!rec || typeof rec !== 'object') continue;
      const st = VALID_NODE_STATES.has(rec.state) ? rec.state : 'chua_do';
      sc[st] += 1;
      summary.stateCounts[st] += 1;
      if (Array.isArray(rec.flags) && rec.flags.some((fl) => fl === 'dung_do_doan' || fl === 'sai_nhung_tu_tin' || fl === 'phu_thuoc_goi_y' || fl === 'quen_sau_kiem_tra_tre')) {
        tFlagged += 1;
      }
      const attempts = Array.isArray(rec.attempts) ? rec.attempts : [];
      for (const a of attempts) {
        if (!a || typeof a !== 'object') continue;
        tAttempts += 1;
        if (a.ok) tCorrect += 1;
        if (a.dk) tDk += 1;
        if (!a.dk && a.ok && a.conf === 'doan') tLucky += 1;
        if (!a.dk && !a.ok && a.conf === 'chac_chan') tOverconf += 1;
        if (!a.dk && a.ok && a.conf === 'chac_chan') tSureOk += 1;
      }
    }

    const sessions = Array.isArray(h?.sessions) ? h.sessions : [];
    summary.totalTopics += 1;
    summary.totalNodes += nodeEntries.length;
    summary.totalAttempts += tAttempts;
    summary.totalCorrect += tCorrect;
    summary.totalDontKnow += tDk;
    summary.luckyGuesses += tLucky;
    summary.overconfidentErrors += tOverconf;
    summary.calibratedSure += tSureOk;
    summary.totalSessions += sessions.length;

    topics.push({
      key,
      subject: String(p.subject || 'Chưa phân loại'),
      topic: String(p.topic || key),
      createdAt: Number(p.createdAt) || 0,
      updatedAt: Number(p.updatedAt) || Number(p.createdAt) || 0,
      context: (p.context && typeof p.context === 'object') ? p.context : { notes: [] },
      nodeCount: nodeEntries.length,
      stateCounts: sc,
      sessionCount: sessions.length,
      attempts: tAttempts,
      correct: tCorrect,
      dontKnow: tDk,
      accuracyPct: tAttempts > 0 ? Math.round((tCorrect / tAttempts) * 100) : 0,
      luckyGuesses: tLucky,
      overconfidentErrors: tOverconf,
      flaggedCount: tFlagged
    });
  }

  topics.sort((a, b) => (b.updatedAt - a.updatedAt) || a.topic.localeCompare(b.topic, 'vi'));
  summary.accuracyPct = summary.totalAttempts > 0 ? Math.round((summary.totalCorrect / summary.totalAttempts) * 100) : 0;
  return { summary, topics };
}

// ---------- HTTP Helpers ----------
const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'same-origin'
};
const json = (res, code, obj, extraHeaders = {}) => {
  res.writeHead(code, {
    ...SEC_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(JSON.stringify(obj));
};
function readBody(req, limit = 2e6) {
  return new Promise((res, rej) => {
    let n = 0; const c = [];
    req.on('data', (d) => { n += d.length; if (n > limit) { rej(new Error('Body too large')); req.destroy(); } else c.push(d); });
    req.on('end', () => { try { res(JSON.parse(Buffer.concat(c).toString('utf8') || '{}')); } catch { rej(new Error('JSON không hợp lệ')); } });
    req.on('error', rej);
  });
}

function serverCapabilitiesPayload(user) {
  return {
    cloudMode: CLOUD_MODE,
    authEnabled: AUTH_ENABLED,
    authenticated: !!user,
    user: user ? { id: user.id, username: user.username, displayName: user.displayName, isDemo: !!user.isDemo } : null,
    demoEnabled: DEMO_ENABLED,
    googleAuthEnabled: GOOGLE_AUTH_ENABLED,
    allowAdvanced: ALLOW_ADVANCED_TOOLS,
    serverDefaultAi: {
      enabled: HAS_SERVER_DEFAULT_AI,
      provider: HAS_SERVER_DEFAULT_AI ? DEFAULT_PROVIDER : '',
      model: HAS_SERVER_DEFAULT_AI ? DEFAULT_MODEL : ''
    }
  };
}

// ---------- HTTP Server ----------
const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x');

    // Healthcheck không phụ thuộc Host/Auth (dùng cho Docker / Azure / Caddy)
    if (u.pathname === '/healthz' && req.method === 'GET') {
      let activePi = 0;
      for (const rt of runtimes.values()) if (rt.pi) activePi++;
      return json(res, 200, {
        ok: true,
        cloudMode: CLOUD_MODE,
        authEnabled: AUTH_ENABLED,
        activePi,
        maxConcurrentPi: MAX_CONCURRENT_PI,
        uptimeSec: Math.round(process.uptime())
      });
    }

    // Kiểm tra Host / Origin chống DNS-rebinding & CSRF
    if (!isAllowedHost(req.headers.host || '')) {
      res.writeHead(403, SEC_HEADERS);
      return res.end('Forbidden host');
    }
    if (req.method === 'POST') {
      const o = req.headers.origin;
      if (o && !isAllowedOrigin(o, req.headers.host)) return json(res, 403, { ok: false, error: 'Forbidden origin' });
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) {
        return json(res, 415, { ok: false, error: 'Cần Content-Type: application/json' });
      }
    }

    // ---------- Public Auth Routes ----------
    if (u.pathname === '/api/auth/me' && req.method === 'GET') {
      const user = getAuthenticatedUser(req);
      return json(res, 200, { ok: true, ...serverCapabilitiesPayload(user) });
    }

    if (u.pathname === '/api/auth/logout' && req.method === 'POST') {
      const clearCookie = buildAuthCookie(req, '', 0);
      return json(res, 200, { ok: true }, { 'Set-Cookie': clearCookie });
    }

    if (u.pathname === '/api/auth/demo' && req.method === 'POST') {
      if (!AUTH_ENABLED) return json(res, 200, { ok: true, ...serverCapabilitiesPayload(getAuthenticatedUser(req)) });
      if (!DEMO_ENABLED) return json(res, 403, { ok: false, error: 'Tài khoản Demo đã tắt trên máy chủ này.' });
      const rl = checkRateLimit('auth', getClientIp(req), 30, 15 * 60 * 1000);
      if (!rl.ok) return json(res, 429, { ok: false, error: `Thử lại sau ${rl.retryAfterSec} giây.` });
      const demoUser = { id: 'demo', username: 'demo', displayName: 'Tài khoản Demo', isDemo: true };
      getRuntime(demoUser.id); // Khởi tạo & seed dữ liệu mẫu ngay
      const token = signSessionToken(demoUser);
      return json(res, 200, { ok: true, ...serverCapabilitiesPayload(demoUser) }, { 'Set-Cookie': buildAuthCookie(req, token) });
    }

    if (u.pathname === '/api/auth/register' && req.method === 'POST') {
      if (!AUTH_ENABLED) return json(res, 400, { ok: false, error: 'Chế độ đăng nhập đang tắt.' });
      const rl = checkRateLimit('auth', getClientIp(req), 20, 15 * 60 * 1000);
      if (!rl.ok) return json(res, 429, { ok: false, error: `Quá nhiều yêu cầu. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` });
      let body;
      try { body = await readBody(req, 16 * 1024); } catch (e) { return json(res, 400, { ok: false, error: e.message }); }
      const rawUsername = String(body?.username || '').trim();
      const usernameKey = rawUsername.toLowerCase();
      const password = String(body?.password || '');
      const displayName = String(body?.displayName || rawUsername).replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, 60) || rawUsername;

      if (!USERNAME_RE.test(rawUsername) || RESERVED_USERNAMES.has(usernameKey)) {
        return json(res, 400, { ok: false, error: 'Tên đăng nhập gồm 3–32 ký tự chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.' });
      }
      if (password.length < 6 || password.length > 128) {
        return json(res, 400, { ok: false, error: 'Mật khẩu cần từ 6 đến 128 ký tự.' });
      }
      const created = await withUsersLock(async () => {
        const store = loadUsersSync();
        if (store.users[usernameKey]) return { error: 'Tên đăng nhập đã tồn tại.' };
        const id = 'u_' + crypto.randomBytes(8).toString('hex');
        const rec = {
          id,
          username: usernameKey,
          displayName,
          passwordHash: hashPassword(password),
          createdAt: new Date().toISOString()
        };
        store.users[usernameKey] = rec;
        saveUsersSync(store);
        return { user: { id: rec.id, username: rec.username, displayName: rec.displayName, isDemo: false } };
      });
      if (created.error) return json(res, 409, { ok: false, error: created.error });
      getRuntime(created.user.id);
      const token = signSessionToken(created.user);
      return json(res, 200, { ok: true, ...serverCapabilitiesPayload(created.user) }, { 'Set-Cookie': buildAuthCookie(req, token) });
    }

    if (u.pathname === '/api/auth/login' && req.method === 'POST') {
      if (!AUTH_ENABLED) return json(res, 200, { ok: true, ...serverCapabilitiesPayload(getAuthenticatedUser(req)) });
      const rl = checkRateLimit('auth', getClientIp(req), 25, 15 * 60 * 1000);
      if (!rl.ok) return json(res, 429, { ok: false, error: `Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` });
      let body;
      try { body = await readBody(req, 16 * 1024); } catch (e) { return json(res, 400, { ok: false, error: e.message }); }
      const usernameKey = String(body?.username || '').trim().toLowerCase();
      const password = String(body?.password || '');
      if (!usernameKey || !password) return json(res, 400, { ok: false, error: 'Vui lòng nhập tên đăng nhập và mật khẩu.' });
      const store = loadUsersSync();
      const rec = store.users[usernameKey];
      if (!rec || !verifyPassword(password, rec.passwordHash)) {
        return json(res, 401, { ok: false, error: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
      }
      const user = { id: rec.id, username: rec.username, displayName: rec.displayName, isDemo: false };
      getRuntime(user.id);
      const token = signSessionToken(user);
      return json(res, 200, { ok: true, ...serverCapabilitiesPayload(user) }, { 'Set-Cookie': buildAuthCookie(req, token) });
    }

    if (u.pathname === '/api/auth/google' && req.method === 'GET') {
      if (!GOOGLE_AUTH_ENABLED) {
        res.writeHead(302, { ...SEC_HEADERS, Location: '/?auth_error=google_disabled' });
        return res.end();
      }
      const now = Date.now();
      for (const [k, exp] of googleOAuthStates.entries()) {
        if (exp < now) googleOAuthStates.delete(k);
      }
      const state = crypto.randomBytes(16).toString('hex');
      googleOAuthStates.set(state, now + 10 * 60 * 1000);
      const proto = (TRUST_PROXY && req.headers['x-forwarded-proto']) ? String(req.headers['x-forwarded-proto']).split(',')[0].trim() : (CLOUD_MODE ? 'https' : 'http');
      const redirectUri = `${proto}://${req.headers.host}/api/auth/google/callback`;
      const params = new URLSearchParams({
        client_id: GOOGLE_CLIENT_ID,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        prompt: 'select_account'
      });
      res.writeHead(302, { ...SEC_HEADERS, Location: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` });
      return res.end();
    }

    if (u.pathname === '/api/auth/google/callback' && req.method === 'GET') {
      if (!GOOGLE_AUTH_ENABLED) {
        res.writeHead(302, { ...SEC_HEADERS, Location: '/?auth_error=google_disabled' });
        return res.end();
      }
      const code = u.searchParams.get('code') || '';
      const state = u.searchParams.get('state') || '';
      const stateExp = googleOAuthStates.get(state);
      googleOAuthStates.delete(state);
      if (!code || !stateExp || stateExp < Date.now()) {
        res.writeHead(302, { ...SEC_HEADERS, Location: '/?auth_error=google' });
        return res.end();
      }
      try {
        const proto = (TRUST_PROXY && req.headers['x-forwarded-proto']) ? String(req.headers['x-forwarded-proto']).split(',')[0].trim() : (CLOUD_MODE ? 'https' : 'http');
        const redirectUri = `${proto}://${req.headers.host}/api/auth/google/callback`;
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: GOOGLE_CLIENT_ID,
            client_secret: GOOGLE_CLIENT_SECRET,
            redirect_uri: redirectUri,
            grant_type: 'authorization_code'
          })
        });
        const tokenData = await tokenRes.json();
        if (!tokenRes.ok || !tokenData.access_token) throw new Error('Token exchange failed');
        const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` }
        });
        const profile = await userRes.json();
        if (!userRes.ok || !profile.sub || !profile.email) throw new Error('Userinfo failed');

        const email = String(profile.email).trim().toLowerCase();
        const sub = String(profile.sub);
        const displayName = String(profile.name || email.split('@')[0]).replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, 60) || 'Google User';

        const user = await withUsersLock(async () => {
          const store = loadUsersSync();
          let existing = Object.values(store.users).find((r) => r && (r.googleSub === sub || r.email === email));
          if (!existing) {
            let base = email.split('@')[0].replace(/[^a-z0-9._-]/g, '').slice(0, 24) || 'user';
            if (base.length < 3) base = 'u_' + base;
            let uname = base;
            let n = 1;
            while (store.users[uname] || RESERVED_USERNAMES.has(uname)) {
              uname = `${base.slice(0, 26)}_${n++}`;
            }
            existing = {
              id: 'u_' + crypto.randomBytes(8).toString('hex'),
              username: uname,
              displayName,
              email,
              googleSub: sub,
              passwordHash: '',
              createdAt: new Date().toISOString()
            };
            store.users[uname] = existing;
            saveUsersSync(store);
          } else if (!existing.googleSub) {
            existing.googleSub = sub;
            if (!existing.email) existing.email = email;
            saveUsersSync(store);
          }
          return { id: existing.id, username: existing.username, displayName: existing.displayName, isDemo: false };
        });

        getRuntime(user.id);
        const token = signSessionToken(user);
        res.writeHead(302, {
          ...SEC_HEADERS,
          'Set-Cookie': buildAuthCookie(req, token),
          Location: '/'
        });
        return res.end();
      } catch (err) {
        console.error('[google-oauth]', err.message);
        res.writeHead(302, { ...SEC_HEADERS, Location: '/?auth_error=google' });
        return res.end();
      }
    }

    // ---------- Public One-Click Email Unsubscribe ----------
    if (u.pathname === '/api/email/unsubscribe' && req.method === 'GET') {
      const uid = String(u.searchParams.get('uid') || '').trim();
      const sig = String(u.searchParams.get('sig') || '').trim();
      if (!/^[a-zA-Z0-9_-]{2,48}$/.test(uid) || !mailer.verifyUnsubToken(uid, sig, AUTH_SECRET)) {
        res.writeHead(400, { ...SEC_HEADERS, 'Content-Type': 'text/html; charset=utf-8' });
        return res.end('<!doctype html><meta charset="utf-8"><body style="font-family:sans-serif;padding:40px;text-align:center"><h2>Liên kết hủy đăng ký không hợp lệ.</h2><a href="/">Quay lại PI Learn</a></body>');
      }
      try {
        const paths = resolveUserPaths(uid);
        const prefFile = path.join(paths.stateDir, 'email-prefs.json');
        const cur = readJsonFileSync(prefFile) || {};
        writeJsonAtomicSync(prefFile, { ...cur, enabled: false, updatedAt: new Date().toISOString() });
      } catch {}
      res.writeHead(200, { ...SEC_HEADERS, 'Content-Type': 'text/html; charset=utf-8' });
      return res.end('<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PI Learn · Đã tắt nhắc học</title><body style="margin:0;padding:48px 16px;background:#f4f9f7;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#1d3832;text-align:center"><div style="max-width:440px;margin:0 auto;background:#fff;border:1px solid #e0ece8;border-radius:22px;padding:30px 24px"><img src="/assets/pipi/email-heart.png" width="96" alt="Pipi" style="margin-bottom:12px"><h2 style="margin:0 0 8px">Đã tắt email nhắc học</h2><p style="color:#5d7068;margin:0 0 18px">Pipi sẽ không gửi email nhắc học nữa. Bạn có thể bật lại bất cứ lúc nào trong phần Cài đặt của PI Learn.</p><a href="/" style="display:inline-block;padding:10px 20px;border-radius:12px;background:#35b99a;color:#0f3328;font-weight:700;text-decoration:none">Quay lại PI Learn</a></div></body></html>');
    }

    // ---------- Static Frontend Files (Public) ----------
    const isAdminPath =
      u.pathname === '/admin' ||
      u.pathname.startsWith('/admin/') ||
      u.pathname.startsWith('/api/admin/');
    const isProtectedPath =
      u.pathname === '/events' ||
      u.pathname === '/dashboard' ||
      isAdminPath ||
      u.pathname.startsWith('/api/');

    if (!isProtectedPath) {
      if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
      const rel = u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname.slice(1));
      const file = path.join(PUB, rel);
      if (!file.startsWith(PUB + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404, SEC_HEADERS);
        return res.end('Not found');
      }
      if (u.pathname === '/') {
        const curUser = getAuthenticatedUser(req);
        recordAnalyticsEvent('pageview', { ip: getClientIp(req), userId: curUser ? curUser.id : '' });
      }
      const isAsset = u.pathname.startsWith('/assets/');
      res.writeHead(200, {
        ...SEC_HEADERS,
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': isAsset ? 'public, max-age=604800' : 'no-store'
      });
      return fs.createReadStream(file).pipe(res);
    }

    // ---------- Auth Gate cho toàn bộ API / SSE / Dashboard ----------
    const user = getAuthenticatedUser(req);
    const hasAdminKeyAccess = isAdminPath && isAdminRequest(u, null);
    if (!user && !hasAdminKeyAccess) {
      if (u.pathname === '/dashboard' || u.pathname === '/admin' || u.pathname.startsWith('/admin/')) {
        res.writeHead(302, { ...SEC_HEADERS, Location: '/' });
        return res.end();
      }
      return json(res, 401, { ok: false, authRequired: true, error: 'Vui lòng đăng nhập để tiếp tục.' });
    }
    const rt = user ? getRuntime(user.id) : null;

    // ---------- SSE Events (cô lập hoàn toàn theo user) ----------
    if (u.pathname === '/events' && req.method === 'GET') {
      res.writeHead(200, {
        ...SEC_HEADERS,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      res.write(`data: ${JSON.stringify({ type: 'web_status', ...rt.lastStatus })}\n\n`);
      rt.clients.add(res);
      const ka = setInterval(() => { try { res.write(': ka\n\n'); } catch {} }, 20000);
      req.on('close', () => { clearInterval(ka); rt.clients.delete(res); });
      return;
    }

    // ---------- Forgetting Radar Dashboard (theo user) ----------
    if (u.pathname === '/dashboard' && req.method === 'GET') {
      try {
        const { html } = await renderDashboardShared(rt);
        res.writeHead(200, { ...SEC_HEADERS, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(html);
      } catch (err) {
        res.writeHead(500, { ...SEC_HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end('Lỗi render Forgetting Radar Dashboard: ' + err.message);
      }
    }

    // ---------- Forgetting Radar JSON API ----------
    if (u.pathname === '/api/radar' && req.method === 'POST') {
      let body;
      try { body = await readBody(req); }
      catch (err) { return json(res, 400, { ok: false, error: err.message || 'Payload không hợp lệ' }); }
      if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.action !== 'string') {
        return json(res, 400, { ok: false, error: 'Thiếu action hợp lệ' });
      }
      const action = body.action.trim();
      if (!RADAR_ACTIONS.has(action)) return json(res, 403, { ok: false, error: 'Action không được phép: ' + action });
      const cliArgs = [action];
      const intFlags = [
        'id', 'item_id', 'rating', 'confidence', 'limit', 'draft_id', 'source_id',
        'chunk_ordinal', 'test_id', 'notification_id', 'count', 'days', 'minutes', 'interval',
        'from', 'to'
      ];
      for (const f of intFlags) {
        if (body[f] !== undefined && body[f] !== null) {
          const v = body[f];
          const isInt = (typeof v === 'number' && Number.isSafeInteger(v)) ||
            (typeof v === 'string' && /^-?\d+$/.test(v.trim()) && Number.isSafeInteger(Number(v.trim())));
          if (!isInt) return json(res, 400, { ok: false, error: 'Tham số ' + f + ' phải là số nguyên hợp lệ' });
          cliArgs.push('--' + f.replace(/_/g, '-') + '=' + String(Number(typeof v === 'string' ? v.trim() : v)));
        }
      }
      const strFlags = [
        'topic', 'category', 'name', 'description', 'prompt', 'answer', 'explanation',
        'kind', 'source', 'tags', 'response', 'query', 'title', 'mode', 'focus',
        'key', 'value', 'choice', 'status', 'move_to'
      ];
      for (const f of strFlags) {
        if (body[f] !== undefined && body[f] !== null) {
          const v = body[f];
          if (typeof v !== 'string') return json(res, 400, { ok: false, error: 'Tham số ' + f + ' phải là chuỗi ký tự' });
          if (v.includes('\0')) return json(res, 400, { ok: false, error: 'Tham số ' + f + ' chứa ký tự không hợp lệ' });
          if (v.length > MAX_RADAR_FIELD_LEN) return json(res, 400, { ok: false, error: 'Tham số ' + f + ' vượt quá độ dài tối đa ' + MAX_RADAR_FIELD_LEN + ' ký tự' });
          cliArgs.push('--' + f.replace(/_/g, '-') + '=' + v);
        }
      }
      if (body.ids !== undefined && body.ids !== null) {
        let rawIds = null;
        if (Array.isArray(body.ids)) rawIds = body.ids;
        else if (typeof body.ids === 'string' && /^\s*\d+(?:\s*,\s*\d+|\s+\d+)*\s*$/.test(body.ids) && body.ids.length <= MAX_RADAR_FIELD_LEN) {
          rawIds = body.ids.trim().split(/[\s,]+/);
        }
        if (!rawIds || rawIds.length === 0 || rawIds.length > MAX_RADAR_IDS_COUNT) {
          return json(res, 400, { ok: false, error: 'Tham số ids phải là danh sách ID nguyên dương hợp lệ (1–' + MAX_RADAR_IDS_COUNT + ' phần tử)' });
        }
        const parsedIds = [];
        for (const item of rawIds) {
          const n = typeof item === 'number' ? item : (typeof item === 'string' && /^\d+$/.test(item.trim()) ? Number(item.trim()) : NaN);
          if (!Number.isSafeInteger(n) || n <= 0) return json(res, 400, { ok: false, error: 'Tham số ids chứa ID không hợp lệ (phải là số nguyên dương)' });
          parsedIds.push(String(n));
        }
        cliArgs.push('--ids=' + parsedIds.join(','));
      }
      if (body.batch !== undefined && body.batch !== null) {
        if (typeof body.batch !== 'string') return json(res, 400, { ok: false, error: 'Tham số batch phải là chuỗi ký tự' });
        const batchVal = body.batch.trim();
        if (!batchVal || body.batch.length > MAX_RADAR_BATCH_LEN || /[\x00-\x1f\x7f]/.test(body.batch) || batchVal.startsWith('-')) {
          return json(res, 400, { ok: false, error: 'Tham số batch không hợp lệ (1–' + MAX_RADAR_BATCH_LEN + ' ký tự, không bắt đầu bằng "-")' });
        }
        cliArgs.push('--batch=' + batchVal);
      }
      const bools = ['due', 'all', 'confirm', 'force', 'once'];
      for (const b of bools) {
        if (body[b] !== undefined && body[b] !== null) {
          if (typeof body[b] !== 'boolean') return json(res, 400, { ok: false, error: 'Tham số ' + b + ' phải là kiểu boolean' });
          if (body[b]) cliArgs.push('--' + b);
        }
      }
      let totalCliChars = 0;
      for (const arg of cliArgs) {
        const escapedExtra = (arg.match(/["\\]/g) || []).length;
        totalCliChars += arg.length + escapedExtra + 3;
      }
      if (totalCliChars > MAX_RADAR_CLI_CHARS) {
        return json(res, 400, { ok: false, error: 'Tổng dung lượng tham số CLI vượt quá giới hạn an toàn (' + MAX_RADAR_CLI_CHARS + ' ký tự)' });
      }
      try {
        const result = action === 'dashboard' ? (await renderDashboardShared(rt)).result : await runRadar(rt, cliArgs);
        // Nếu vừa xóa tài liệu nguồn và file gốc nằm trong uploadsDir riêng của user, dọn file để sau này tải lại không bị báo trùng
        if (action === 'source_delete' && result && result.ok === true && typeof result.path === 'string' && result.path.trim()) {
          try {
            const pAbs = path.resolve(result.path);
            const upRoot = normPath(rt.paths.uploadsDir);
            const pNorm = normPath(pAbs);
            if (pNorm.startsWith(upRoot + path.sep)) {
              const lst = await fs.promises.lstat(pAbs);
              if (!lst.isSymbolicLink() && lst.isFile()) await fs.promises.unlink(pAbs);
            }
          } catch {}
        }
        return json(res, 200, result);
      } catch (err) {
        return json(res, 500, { ok: false, error: err.message });
      }
    }

    // ---------- Status & Model Catalog ----------
    if (u.pathname === '/api/status' && req.method === 'GET') {
      return json(res, 200, {
        running: !!rt.pi,
        status: rt.lastStatus,
        project: CLOUD_MODE ? 'PI Learn Cloud' : PROJECT,
        hasDotPi: fs.existsSync(path.join(PROJECT, '.pi')),
        advanced: rt.pi ? !!rt.pi.settings.advanced : false,
        ...serverCapabilitiesPayload(user)
      });
    }

    if (u.pathname === '/api/models' && req.method === 'GET') {
      const o = req.headers.origin;
      if (o && !isAllowedOrigin(o, req.headers.host)) return json(res, 403, { ok: false, error: 'Forbidden origin' });
      const reqProv = (u.searchParams.get('provider') || '').trim().toLowerCase();
      const forceRefresh = u.searchParams.get('refresh') === '1';
      try {
        const cat = await loadModelCatalog(forceRefresh);
        if (reqProv) {
          const matchedKey = cat.providers.find((p) => p.toLowerCase() === reqProv);
          return json(res, 200, {
            ok: true,
            provider: matchedKey || reqProv,
            models: matchedKey ? cat.byProvider[matchedKey] : [],
            providers: cat.providers
          });
        }
        return json(res, 200, { ok: true, providers: cat.providers, byProvider: cat.byProvider });
      } catch (e) {
        return json(res, 500, { ok: false, error: e.message || 'Không tải được danh sách model' });
      }
    }

    // ---------- Pi Lifecycle & RPC ----------
    if (u.pathname === '/api/start' && req.method === 'POST') {
      const rl = checkRateLimit('start', user.id + ':' + getClientIp(req), 25, 5 * 60 * 1000);
      if (!rl.ok) return json(res, 429, { ok: false, error: `Bạn khởi động lại quá nhanh. Thử lại sau ${rl.retryAfterSec} giây.` });
      const s = await readBody(req);
      const bad = validateStartSettings(s);
      if (bad) return json(res, 400, { error: bad });
      try {
        startPi(rt, s);
        return json(res, 200, { ok: true });
      } catch (e) {
        return json(res, e.httpCode || 500, { error: e.message });
      }
    }

    if (u.pathname === '/api/stop' && req.method === 'POST') {
      stopPi(rt, true);
      return json(res, 200, { ok: true });
    }

    if (u.pathname === '/api/rpc' && req.method === 'POST') {
      const cmd = await readBody(req);
      if (!cmd || typeof cmd.type !== 'string') return json(res, 400, { error: 'Thiếu type' });
      if (cmd.type === 'prompt') {
        if (CLOUD_MODE) {
          const rl = checkRateLimit('prompt', user.id, RATE_LIMIT_PROMPTS_10M, 10 * 60 * 1000);
          if (!rl.ok) return json(res, 429, { error: `Bạn gửi tin nhắn quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` });
        }
        recordAnalyticsEvent('prompt', { ip: getClientIp(req), userId: user.id });
      }
      if (cmd.type === 'abort' || cmd.type === 'new_session') cancelDialogs(rt);
      try { return json(res, 200, await requestPi(rt, cmd, cmd.type === 'abort' ? 90000 : 60000)); }
      catch (e) { return json(res, 409, { error: e.message }); }
    }

    if (u.pathname === '/api/ui-response' && req.method === 'POST') {
      const r = await readBody(req);
      if (!r.id) return json(res, 400, { error: 'Thiếu id' });
      try { writePi(rt, { ...r, type: 'extension_ui_response' }); if (rt.pi) rt.pi.uiOpen.delete(r.id); return json(res, 200, { ok: true }); }
      catch (e) { return json(res, 409, { error: e.message }); }
    }

    // ---------- Sessions History (cô lập theo user) ----------
    if (u.pathname === '/api/sessions') {
      if (req.method !== 'GET') return json(res, 405, { ok: false, error: 'Method not allowed' });
      const o = req.headers.origin;
      if (o && !isAllowedOrigin(o, req.headers.host)) return json(res, 403, { ok: false, error: 'Forbidden origin' });
      let state;
      try { state = await getLiveSessionState(rt, { requireSessionId: false }); }
      catch (err) { return json(res, err.httpCode || 503, { ok: false, error: err.message }); }
      let dirEntries;
      try { dirEntries = await fs.promises.readdir(state.sessionDir, { withFileTypes: true }); }
      catch { return json(res, 503, { ok: false, error: 'Không đọc được thư mục phiên' }); }
      const candidates = [];
      for (const e of dirEntries) {
        if (e.isDirectory() || !SESSION_FILE_RE.test(e.name)) continue;
        const fullPath = path.resolve(state.sessionDir, e.name);
        if (normPath(path.dirname(fullPath)) !== normPath(state.sessionDir)) continue;
        let lst;
        try { lst = await fs.promises.lstat(fullPath); } catch { continue; }
        if (lst.isSymbolicLink() || !lst.isFile()) continue;
        candidates.push({ fullPath, name: e.name, stat: lst });
      }
      candidates.sort((a, b) => {
        if (a.name > b.name) return -1;
        if (a.name < b.name) return 1;
        return b.stat.mtimeMs - a.stat.mtimeMs;
      });
      const sessions = [];
      let truncated = false;
      for (const c of candidates) {
        if (sessions.length >= MAX_SESSIONS_LIST) { truncated = true; break; }
        try {
          const meta = await readSessionMeta(c.fullPath, c.name, c.stat, state);
          if (meta) sessions.push(meta);
        } catch {}
      }
      return json(res, 200, { ok: true, sessions, truncated });
    }

    if (u.pathname === '/api/sessions/switch') {
      if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'Method not allowed' });
      let body;
      try { body = await readBody(req); }
      catch (err) { return json(res, 400, { ok: false, error: err.message || 'Payload không hợp lệ' }); }
      if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.id !== 'string') {
        return json(res, 400, { ok: false, error: 'Thiếu ID phiên hợp lệ' });
      }
      if (rt.sessionOpBusy) return json(res, 409, { ok: false, error: 'Đang có thao tác phiên khác, vui lòng thử lại' });
      rt.sessionOpBusy = true;
      try {
        let state;
        try { state = await getLiveSessionState(rt, { requireSessionId: true }); }
        catch (err) { return json(res, err.httpCode || 503, { ok: false, error: err.message }); }
        if (state.isStreaming || state.isCompacting) {
          return json(res, 409, { ok: false, error: 'Agent đang trả lời, không thể chuyển phiên lúc này' });
        }
        const resolved = await resolveSessionFileById(state.sessionDir, body.id);
        if (resolved.error) return json(res, resolved.code || 400, { ok: false, error: resolved.error });
        if (await isCurrentSession(body.id, resolved.fullPath, state)) return json(res, 200, { ok: true });
        cancelDialogs(rt);
        try {
          const r = await requestPi(rt, { type: 'switch_session', sessionPath: resolved.fullPath }, 60000);
          if (!r || r.success === false) return json(res, 409, { ok: false, error: (r && r.error) || 'Không chuyển được phiên' });
          if (r.data && r.data.cancelled) return json(res, 409, { ok: false, error: 'Một extension đã hủy việc chuyển phiên' });
          return json(res, 200, { ok: true });
        } catch (err) {
          return json(res, 409, { ok: false, error: err.message || 'Không chuyển được phiên' });
        }
      } finally {
        rt.sessionOpBusy = false;
      }
    }

    if (u.pathname === '/api/sessions/delete') {
      if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'Method not allowed' });
      let body;
      try { body = await readBody(req); }
      catch (err) { return json(res, 400, { ok: false, error: err.message || 'Payload không hợp lệ' }); }
      if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.id !== 'string') {
        return json(res, 400, { ok: false, error: 'Thiếu ID phiên hợp lệ' });
      }
      if (rt.sessionOpBusy) return json(res, 409, { ok: false, error: 'Đang có thao tác phiên khác, vui lòng thử lại' });
      rt.sessionOpBusy = true;
      try {
        let state;
        try { state = await getLiveSessionState(rt, { requireSessionId: true }); }
        catch (err) { return json(res, err.httpCode || 503, { ok: false, error: err.message }); }
        if (state.isStreaming || state.isCompacting) {
          return json(res, 409, { ok: false, error: 'Agent đang trả lời, không thể xóa phiên lúc này' });
        }
        const resolved = await resolveSessionFileById(state.sessionDir, body.id);
        if (resolved.error) return json(res, resolved.code || 400, { ok: false, error: resolved.error });
        if (await isCurrentSession(body.id, resolved.fullPath, state)) {
          return json(res, 409, { ok: false, error: 'Không thể xóa phiên đang mở' });
        }
        let state2;
        try { state2 = await getLiveSessionState(rt, { requireSessionId: true }); }
        catch (err) { return json(res, err.httpCode || 503, { ok: false, error: err.message }); }
        if (state2.isStreaming || state2.isCompacting) {
          return json(res, 409, { ok: false, error: 'Agent đang trả lời, không thể xóa phiên lúc này' });
        }
        if (await isCurrentSession(body.id, resolved.fullPath, state2)) {
          return json(res, 409, { ok: false, error: 'Không thể xóa phiên đang mở' });
        }
        try {
          await fs.promises.unlink(resolved.fullPath);
          return json(res, 200, { ok: true });
        } catch (err) {
          const code = err && err.code ? err.code : '';
          const msg = code === 'EBUSY' || code === 'EPERM' || code === 'EACCES'
            ? 'Không thể xóa file phiên (tệp đang được sử dụng hoặc không đủ quyền)'
            : code === 'ENOENT' ? 'Phiên không còn tồn tại' : 'Không thể xóa phiên';
          return json(res, code === 'ENOENT' ? 404 : 500, { ok: false, error: msg });
        }
      } finally {
        rt.sessionOpBusy = false;
      }
    }

    // ---------- Document Upload (cô lập theo thư mục uploads riêng của user) ----------
    if (u.pathname === '/api/sources/upload') {
      if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'Method not allowed' });
      const rl = checkRateLimit('upload', user.id, 20, 10 * 60 * 1000);
      if (!rl.ok) return json(res, 429, { ok: false, error: `Tải lên quá nhiều tệp liên tiếp. Thử lại sau ${rl.retryAfterSec} giây.` });
      recordAnalyticsEvent('upload', { ip: getClientIp(req), userId: user.id });
      const rawOrigin = req.headers.origin;
      if (rawOrigin && !isAllowedOrigin(rawOrigin, req.headers.host)) {
        return json(res, 403, { ok: false, error: 'Forbidden origin' });
      }
      const clHeader = req.headers['content-length'];
      if (clHeader !== undefined) {
        const cl = Number(clHeader);
        if (Number.isFinite(cl) && cl > MAX_UPLOAD_BODY_BYTES) {
          const payload = JSON.stringify({ ok: false, error: 'Tệp quá 10 MB.' });
          res.writeHead(413, { ...SEC_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Connection': 'close' });
          res.end(payload, () => {
            try { if (req.socket && !req.socket.destroyed) req.socket.end(); } catch {}
            try { req.destroy(); } catch {}
          });
          return;
        }
      }
      if (rt.uploadBusy) {
        return json(res, 409, { ok: false, error: 'Đang xử lý một tài liệu khác, vui lòng đợi xong rồi thử lại.' });
      }
      rt.uploadBusy = true;
      try {
        let body;
        try { body = await readBody(req, MAX_UPLOAD_BODY_BYTES); }
        catch (err) {
          if (err && err.message === 'Body too large') {
            try { if (!res.headersSent) json(res, 413, { ok: false, error: 'Tệp quá 10 MB.' }); } catch {}
            return;
          }
          return json(res, 400, { ok: false, error: (err && err.message === 'JSON không hợp lệ') ? 'JSON không hợp lệ' : 'Payload không hợp lệ' });
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return json(res, 400, { ok: false, error: 'Payload không hợp lệ.' });
        }
        const fnRes = sanitizeUploadFilename(body.filename);
        if (fnRes.error) return json(res, 400, { ok: false, error: fnRes.error });
        const { cleanName, ext } = fnRes;

        const b64Res = decodeStrictBase64(body.contentBase64);
        if (b64Res.error) return json(res, b64Res.code || 400, { ok: false, error: b64Res.error });
        const buf = b64Res.buf;

        const contentErr = validateUploadContent(buf, ext);
        if (contentErr) return json(res, 400, { ok: false, error: contentErr });

        const uploadsDir = rt.paths.uploadsDir;
        try { await fs.promises.mkdir(uploadsDir, { recursive: true }); }
        catch { return json(res, 500, { ok: false, error: 'Không tạo được thư mục lưu tài liệu.' }); }

        let upLst;
        try { upLst = await fs.promises.lstat(uploadsDir); }
        catch { return json(res, 500, { ok: false, error: 'Không kiểm tra được thư mục lưu tài liệu.' }); }
        if (upLst.isSymbolicLink() || !upLst.isDirectory()) {
          return json(res, 500, { ok: false, error: 'Thư mục lưu tài liệu không hợp lệ.' });
        }

        const hash16 = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
        let existing;
        try { existing = await fs.promises.readdir(uploadsDir); }
        catch { return json(res, 500, { ok: false, error: 'Không đọc được thư mục lưu tài liệu.' }); }
        const prefix = hash16 + '-';
        if (existing.some((name) => name.startsWith(prefix))) {
          return json(res, 200, { ok: true, duplicate: true, title: cleanName });
        }

        const savedPath = path.resolve(uploadsDir, prefix + cleanName);
        if (normPath(path.dirname(savedPath)) !== normPath(uploadsDir)) {
          return json(res, 500, { ok: false, error: 'Đường dẫn lưu tệp không hợp lệ.' });
        }
        let fh;
        try {
          fh = await fs.promises.open(savedPath, 'wx');
          await fh.writeFile(buf);
        } catch (err) {
          if (err && err.code === 'EEXIST') return json(res, 200, { ok: true, duplicate: true, title: cleanName });
          return json(res, 500, { ok: false, error: 'Không lưu được tài liệu lên máy chủ.' });
        } finally {
          if (fh) { try { await fh.close(); } catch {} }
        }

        let ingested = false;
        let rawErr = '';
        let result = null;
        const rawCategory = typeof body.category === 'string' ? sanitizePersonaText(body.category, 100) : '';
        try {
          const ingestArgs = ['ingest', '--path', savedPath];
          if (rawCategory) ingestArgs.push('--category', rawCategory);
          result = await runRadar(rt, ingestArgs);
          if (result && result.ok === true && Number(result.chunks) > 0 && Number(result.characters) > 0) {
            ingested = true;
          } else {
            rawErr = (result && result.error) ? String(result.error) : '';
          }
        } catch (err) {
          rawErr = (err && err.message) ? String(err.message) : '';
        } finally {
          if (!ingested) {
            try { await fs.promises.unlink(savedPath); }
            catch (uErr) { console.error('[upload] unlink failed:', uErr && uErr.code ? uErr.code : 'ERR'); }
          }
        }

        if (!ingested) return json(res, 422, { ok: false, error: mapUploadIngestError(rawErr) });
        return json(res, 200, {
          ok: true,
          duplicate: false,
          source_id: result.source_id,
          title: cleanName,
          chunks: Number(result.chunks),
          characters: Number(result.characters)
        });
      } catch {
        if (!res.headersSent) return json(res, 500, { ok: false, error: 'Lỗi hệ thống khi xử lý tài liệu.' });
      } finally {
        rt.uploadBusy = false;
      }
    }

    // ---------- Phase 2: Hồ sơ người học chuyên sâu (Onboarding) & Tính cách Gia sư ----------
    if (u.pathname === '/api/persona/learner') {
      const filePath = path.join(rt.paths.stateDir, 'learner-persona.json');
      if (req.method === 'GET') {
        const existing = readJsonFileSync(filePath);
        return json(res, 200, {
          ok: true,
          exists: !!existing,
          profile: existing ? { ...defaultLearnerPersona(), ...existing } : defaultLearnerPersona()
        });
      }
      if (req.method === 'POST') {
        let body;
        try { body = await readBody(req, 64 * 1024); }
        catch (err) { return json(res, 400, { ok: false, error: err.message || 'Payload không hợp lệ' }); }
        const existing = readJsonFileSync(filePath);
        const validated = validateLearnerPersonaPayload(body, existing);
        if (validated.error) return json(res, 400, { ok: false, error: validated.error });
        try {
          writeJsonAtomicSync(filePath, validated.profile);
          return json(res, 200, { ok: true, profile: validated.profile, immediate: true });
        } catch (err) {
          return json(res, 500, { ok: false, error: 'Không lưu được hồ sơ người học: ' + err.message });
        }
      }
      return json(res, 405, { ok: false, error: 'Method not allowed' });
    }

    if (u.pathname === '/api/persona/tutor') {
      const filePath = path.join(rt.paths.stateDir, 'tutor-persona.json');
      if (req.method === 'GET') {
        const existing = readJsonFileSync(filePath);
        return json(res, 200, {
          ok: true,
          tutor: existing ? { ...defaultTutorPersona(), ...existing } : defaultTutorPersona(),
          presets: TUTOR_PRESETS
        });
      }
      if (req.method === 'POST') {
        let body;
        try { body = await readBody(req, 32 * 1024); }
        catch (err) { return json(res, 400, { ok: false, error: err.message || 'Payload không hợp lệ' }); }
        const validated = validateTutorPersonaPayload(body);
        if (validated.error) return json(res, 400, { ok: false, error: validated.error });
        try {
          writeJsonAtomicSync(filePath, validated.tutor);
          return json(res, 200, { ok: true, tutor: validated.tutor, presets: TUTOR_PRESETS, immediate: true });
        } catch (err) {
          return json(res, 500, { ok: false, error: 'Không lưu được tính cách gia sư: ' + err.message });
        }
      }
      return json(res, 405, { ok: false, error: 'Method not allowed' });
    }

    if (u.pathname === '/api/ui-lang') {
      const filePath = path.join(rt.paths.stateDir, 'ui-lang.json');
      if (req.method === 'GET') {
        const existing = readJsonFileSync(filePath);
        const lang = existing && (existing.lang === 'en' || existing.lang === 'vi') ? existing.lang : 'vi';
        return json(res, 200, { ok: true, lang });
      }
      if (req.method === 'POST') {
        let body;
        try { body = await readBody(req, 4 * 1024); }
        catch (err) { return json(res, 400, { ok: false, error: err.message || 'Invalid payload' }); }
        const raw = String(body && body.lang || '').trim().toLowerCase();
        const lang = raw === 'en' ? 'en' : 'vi';
        try {
          writeJsonAtomicSync(filePath, { lang, updatedAt: new Date().toISOString() });
          return json(res, 200, { ok: true, lang, immediate: true });
        } catch (err) {
          return json(res, 500, { ok: false, error: 'Cannot save UI language: ' + err.message });
        }
      }
      return json(res, 405, { ok: false, error: 'Method not allowed' });
    }

    // ---------- Support & Feedback APIs + Admin Viewer ----------
    if (u.pathname === '/api/feedback' && req.method === 'POST') {
      let body;
      try { body = await readBody(req, 16 * 1024); }
      catch (err) { return json(res, 400, { ok: false, error: err.message || 'Payload không hợp lệ' }); }
      const now = Date.now();
      rt.feedbackTimestamps = (rt.feedbackTimestamps || []).filter(t => now - t < 10 * 60 * 1000);
      if (rt.feedbackTimestamps.length >= 10) {
        return json(res, 429, { ok: false, error: 'Bạn vừa gửi quá nhiều phản hồi. Vui lòng thử lại sau vài phút.' });
      }
      const type = String(body && body.type || 'feedback') === 'support' ? 'support' : 'feedback';
      const rawRating = body && body.rating != null ? Number(body.rating) : null;
      const rating = (type === 'feedback' && Number.isFinite(rawRating)) ? Math.max(1, Math.min(5, Math.round(rawRating))) : null;
      const message = sanitizePersonaText(String(body && body.message || ''), 2000);
      const contact = sanitizePersonaText(String(body && body.contact || ''), 120);
      const category = sanitizePersonaText(String(body && body.category || 'general'), 40);
      const tags = Array.isArray(body && body.tags)
        ? body.tags.slice(0, 10).map(x => sanitizePersonaText(String(x || ''), 60)).filter(Boolean)
        : [];
      if (type === 'support' && message.length < 5) {
        return json(res, 400, { ok: false, error: 'Vui lòng mô tả vấn đề ít nhất 5 ký tự.' });
      }
      const meta = (body && body.meta && typeof body.meta === 'object') ? {
        view: sanitizePersonaText(String(body.meta.view || ''), 30),
        lang: sanitizePersonaText(String(body.meta.lang || ''), 10),
        viewport: sanitizePersonaText(String(body.meta.viewport || ''), 24),
        ua: sanitizePersonaText(String(body.meta.ua || ''), 180)
      } : {};
      const entry = {
        id: 'fb_' + now.toString(36) + '_' + crypto.randomBytes(3).toString('hex'),
        createdAt: new Date(now).toISOString(),
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        isDemo: !!user.isDemo,
        type,
        rating,
        category,
        tags,
        message,
        contact,
        meta
      };
      try {
        fs.mkdirSync(STORAGE_ROOT, { recursive: true });
        fs.appendFileSync(path.join(STORAGE_ROOT, 'feedback.jsonl'), JSON.stringify(entry) + '\n', 'utf8');
        rt.feedbackTimestamps.push(now);
        // Notify admin via Resend asynchronously (non-blocking)
        if (mailer.isEmailEnabled()) {
          const adminEmail = resolveAdminEmail();
          if (adminEmail) {
            const mail = mailer.buildAdminFeedbackEmail(entry);
            mailer.sendResendEmail({ to: adminEmail, ...mail, replyTo: entry.contact && EMAIL_RE.test(entry.contact) ? entry.contact : undefined })
              .catch(err => console.warn('[mailer] Admin feedback alert failed:', err.message));
          }
        }
        return json(res, 200, { ok: true, id: entry.id });
      } catch (err) {
        return json(res, 500, { ok: false, error: 'Không lưu được phản hồi: ' + err.message });
      }
    }

    // ---------- Email Study Reminders (Duolingo-style via Resend) ----------
    if (u.pathname === '/api/email-prefs') {
      const prefFile = path.join(rt.paths.stateDir, 'email-prefs.json');
      const userRec = findUserRecordById(user.id);
      const fallbackEmail = (userRec && userRec.email) ? String(userRec.email) : '';
      const cur = readJsonFileSync(prefFile) || {};
      const prefs = {
        email: typeof cur.email === 'string' && cur.email ? cur.email : fallbackEmail,
        enabled: Boolean(cur.enabled),
        hour: Number.isInteger(cur.hour) && cur.hour >= 0 && cur.hour <= 23 ? cur.hour : 20,
        lastSentDate: cur.lastSentDate || null
      };
      if (req.method === 'GET') {
        return json(res, 200, { ok: true, available: mailer.isEmailEnabled(), prefs });
      }
      if (req.method === 'POST') {
        let body;
        try { body = await readBody(req, 8 * 1024); }
        catch (err) { return json(res, 400, { ok: false, error: err.message || 'Payload không hợp lệ' }); }
        const email = String(body && body.email != null ? body.email : prefs.email).trim().toLowerCase();
        const enabled = Boolean(body && body.enabled);
        const rawHour = Number(body && body.hour != null ? body.hour : prefs.hour);
        const hour = Number.isFinite(rawHour) ? Math.max(0, Math.min(23, Math.round(rawHour))) : 20;
        if (enabled && !EMAIL_RE.test(email)) {
          return json(res, 400, { ok: false, error: 'Vui lòng nhập địa chỉ email hợp lệ để bật nhắc học.' });
        }
        if (email && !EMAIL_RE.test(email)) {
          return json(res, 400, { ok: false, error: 'Địa chỉ email không đúng định dạng.' });
        }
        const next = { ...cur, email, enabled, hour, updatedAt: new Date().toISOString() };
        try {
          writeJsonAtomicSync(prefFile, next);
          return json(res, 200, { ok: true, available: mailer.isEmailEnabled(), prefs: { email, enabled, hour, lastSentDate: next.lastSentDate || null } });
        } catch (err) {
          return json(res, 500, { ok: false, error: 'Không lưu được cấu hình email: ' + err.message });
        }
      }
      return json(res, 405, { ok: false, error: 'Method not allowed' });
    }

    if (u.pathname === '/api/email-prefs/test' && req.method === 'POST') {
      if (!mailer.isEmailEnabled()) {
        return json(res, 503, { ok: false, error: 'Dịch vụ gửi email chưa được bật trên máy chủ.' });
      }
      const now = Date.now();
      rt.testEmailTs = (rt.testEmailTs || []).filter(t => now - t < 10 * 60 * 1000);
      if (rt.testEmailTs.length >= 3) {
        return json(res, 429, { ok: false, error: 'Bạn đã gửi thử 3 lần gần đây. Vui lòng đợi vài phút rồi thử lại.' });
      }
      let body = {};
      try { body = await readBody(req, 8 * 1024); } catch {}
      const prefFile = path.join(rt.paths.stateDir, 'email-prefs.json');
      const cur = readJsonFileSync(prefFile) || {};
      const userRec = findUserRecordById(user.id);
      const email = String((body && body.email) || cur.email || (userRec && userRec.email) || '').trim().toLowerCase();
      if (!EMAIL_RE.test(email)) {
        return json(res, 400, { ok: false, error: 'Vui lòng nhập địa chỉ email hợp lệ trước khi gửi thử.' });
      }
      const langObj = readJsonFileSync(path.join(rt.paths.stateDir, 'ui-lang.json'));
      const lang = (body && body.lang === 'en') || (langObj && langObj.lang === 'en') ? 'en' : 'vi';
      let stats = { due: 0, total: 0, retention_30d: null };
      try {
        const dash = await runRadar(rt, ['dashboard']);
        if (dash && dash.ok && dash.data) {
          stats = { due: dash.data.due || 0, total: dash.data.total || 0, retention_30d: dash.data.retention_30d ?? null };
        }
      } catch {}
      const sig = mailer.signUnsubToken(user.id, AUTH_SECRET);
      const unsubUrl = `${(process.env.PUBLIC_ORIGIN || 'https://pilearn.me').replace(/\/+$/, '')}/api/email/unsubscribe?uid=${encodeURIComponent(user.id)}&sig=${encodeURIComponent(sig)}`;
      const mail = mailer.buildStudyReminderEmail({ user, stats, lang, unsubUrl, isTest: true });
      try {
        const sent = await mailer.sendResendEmail({ to: email, ...mail });
        rt.testEmailTs.push(now);
        return json(res, 200, { ok: true, id: sent && sent.id, to: email });
      } catch (err) {
        return json(res, 502, { ok: false, error: 'Gửi email thất bại: ' + err.message });
      }
    }

    if ((u.pathname === '/admin' || u.pathname === '/api/admin/overview') && req.method === 'GET') {
      if (!isAdminRequest(u, user)) {
        return json(res, 403, { ok: false, error: 'Chỉ quản trị viên mới có quyền xem mục này.' });
      }
      const data = collectAdminOverview();
      if (u.pathname === '/api/admin/overview') {
        return json(res, 200, { ok: true, ...data });
      }
      const qKey = String(u.searchParams.get('key') || '').trim();
      const keyQs = qKey ? `?key=${encodeURIComponent(qKey)}` : '';
      const escH = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const fmtBytes = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B';
      const fmtUp = sec => {
        const d = Math.floor(sec / 86400);
        const h = Math.floor((sec % 86400) / 3600);
        const m = Math.floor((sec % 3600) / 60);
        return (d ? d + ' ngày ' : '') + (h ? h + ' giờ ' : '') + m + ' phút';
      };
      const fmtVnDT = (iso, withSec) => {
        if (!iso) return '—';
        const ms = Date.parse(iso);
        if (!Number.isFinite(ms)) return String(iso);
        const vn = new Date(ms + 7 * 3600 * 1000);
        const p2 = n => String(n).padStart(2, '0');
        const t = p2(vn.getUTCHours()) + ':' + p2(vn.getUTCMinutes()) + (withSec ? ':' + p2(vn.getUTCSeconds()) : '');
        return `${t} · ${p2(vn.getUTCDate())}/${p2(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()}`;
      };
      const fmtVnDay = raw => {
        if (!raw) return '—';
        const m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (m) return `${m[3]}/${m[2]}/${m[1]}`;
        const ms = Date.parse(raw);
        if (!Number.isFinite(ms)) return String(raw);
        const vn = new Date(ms + 7 * 3600 * 1000);
        const p2 = n => String(n).padStart(2, '0');
        return `${p2(vn.getUTCDate())}/${p2(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()}`;
      };
      const maxViews = Math.max(1, ...data.traffic.daily.map(d => d.pageViews));
      const dailyRows = data.traffic.daily.map(d => {
        const pct = Math.round((d.pageViews / maxViews) * 100);
        return `<tr>
          <td><b>${escH(fmtVnDay(d.date))}</b></td>
          <td><div class="bar-wrap"><div class="bar" style="width:${pct}%"></div><span>${d.pageViews}</span></div></td>
          <td>${d.uniqueVisitors}</td>
          <td>${d.activeUsers}</td>
          <td>${d.prompts}</td>
          <td>${d.uploads}</td>
        </tr>`;
      }).join('') || '<tr><td colspan="6" style="color:#5d7068;text-align:center">Chưa có dữ liệu truy cập.</td></tr>';

      const userRows = data.users.map(usr => {
        const badge = usr.isOnline
          ? '<span class="pill on">Đang học</span>'
          : '<span class="pill off">Nghỉ</span>';
        const last = fmtVnDT(usr.lastActiveAt, false);
        const created = fmtVnDay(usr.createdAt);
        return `<tr>
          <td><b>${escH(usr.displayName)}</b><div class="sub">@${escH(usr.username)}${usr.email ? ' · ' + escH(usr.email) : ''}</div></td>
          <td>${badge}</td>
          <td>${usr.sessionCount}</td>
          <td>${usr.topicCount}</td>
          <td>${usr.uploadCount} <span class="sub">(${fmtBytes(usr.uploadBytes)})</span></td>
          <td>${escH(created)}</td>
          <td>${escH(last)}</td>
        </tr>`;
      }).join('') || '<tr><td colspan="7" style="color:#5d7068;text-align:center">Chưa có người dùng đăng ký.</td></tr>';

      const htmlPage = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PI Learn · Quản trị hệ thống</title><link rel="icon" type="image/png" href="/assets/pipi/favicon.png"><style>
body{margin:0 auto;max-width:1080px;padding:24px 18px 56px;font:14.5px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#fafbf8;color:#1d3832}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px}
.nav{display:flex;gap:8px;flex-wrap:wrap}
a.btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;border:1.5px solid #e8ede8;background:#fff;color:#1d3832;text-decoration:none;font-weight:600;font-size:13.5px}
a.btn:hover{border-color:#1b8670;color:#1b8670}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px}
.kpi{background:#fff;border:1.5px solid #e8ede8;border-radius:16px;padding:14px 16px}
.kpi b{display:block;font-size:24px;line-height:1.2;margin-bottom:4px}
.kpi span{font-size:12.5px;color:#5d7068;display:block}
.kpi small{font-size:12px;color:#1b8670;font-weight:600}
.section{background:#fff;border:1.5px solid #e8ede8;border-radius:16px;padding:16px 18px;margin-bottom:18px;overflow-x:auto}
.section h2{margin:0 0 12px;font-size:16.5px;display:flex;align-items:center;justify-content:space-between;gap:8px}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th,td{text-align:left;padding:9px 10px;border-bottom:1px solid #eef2ee;vertical-align:middle}
th{color:#5d7068;font-weight:600;font-size:12.5px;white-space:nowrap}
tr:last-child td{border-bottom:none}
.sub{font-size:12px;color:#5d7068}
.bar-wrap{display:flex;align-items:center;gap:8px;min-width:120px}
.bar{height:8px;border-radius:999px;background:#35b99a;min-width:2px}
.pill{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700}
.pill.on{background:#e3f6f0;color:#1b8670}
.pill.off{background:#f1f4f1;color:#5d7068}
@media(max-width:840px){.kpis{grid-template-columns:repeat(2,1fr)}}
@media(max-width:500px){.kpis{grid-template-columns:1fr}}
</style>
<div class="top">
  <div>
    <h1 style="margin:0;font-size:24px">Bảng theo dõi PI Learn</h1>
    <div class="sub">Thời gian chạy: ${escH(fmtUp(data.uptimeSec))} · AI đang chạy: ${data.activePi}/${data.maxConcurrentPi} · Cập nhật: ${escH(fmtVnDT(data.generatedAt, true))} (Giờ VN)</div>
  </div>
  <div class="nav">
    <a class="btn" href="/admin/feedback${keyQs}">Phản hồi (${data.feedback.total})</a>
    <a class="btn" href="/api/admin/overview${keyQs}" target="_blank">JSON</a>
    <a class="btn" href="/">← Về PI Learn</a>
  </div>
</div>
<div class="kpis">
  <div class="kpi"><b>${data.traffic.today.pageViews}</b><span>Lượt truy cập hôm nay</span><small>Khách duy nhất: ${data.traffic.today.uniqueVisitors} · Tổng: ${data.traffic.totalPageViews}</small></div>
  <div class="kpi"><b>${data.traffic.today.activeUsers} / ${data.content.totalUsers}</b><span>User hoạt động hôm nay / Tổng</span><small>Hỏi AI hôm nay: ${data.traffic.today.prompts} (Tổng: ${data.traffic.totalPrompts})</small></div>
  <div class="kpi"><b>${data.content.totalSessions}</b><span>Tổng phiên học (sessions)</span><small>${data.content.totalTopics} chủ đề · ${data.content.totalUploadFiles} tệp (${fmtBytes(data.content.totalUploadBytes)})</small></div>
  <div class="kpi"><b>${data.feedback.avgRating !== null ? data.feedback.avgRating + ' / 5 ⭐' : '—'}</b><span>Đánh giá trung bình (${data.feedback.ratingCount})</span><small>${data.feedback.supportCount} yêu cầu hỗ trợ</small></div>
</div>
<section class="section">
  <h2>Lưu lượng 14 ngày gần nhất <span class="sub">Múi giờ UTC+7</span></h2>
  <table>
    <thead><tr><th>Ngày</th><th>Lượt truy cập</th><th>Khách duy nhất</th><th>User hoạt động</th><th>Lượt hỏi AI</th><th>Tải tài liệu</th></tr></thead>
    <tbody>${dailyRows}</tbody>
  </table>
</section>
<section class="section">
  <h2>Người dùng &amp; Nội dung học tập <span class="sub">Hiển thị tối đa 100 tài khoản gần nhất</span></h2>
  <table>
    <thead><tr><th>Người dùng</th><th>Trạng thái</th><th>Phiên học</th><th>Chủ đề</th><th>Tài liệu</th><th>Ngày tạo</th><th>Hoạt động cuối</th></tr></thead>
    <tbody>${userRows}</tbody>
  </table>
</section>
</html>`;
      res.writeHead(200, { ...SEC_HEADERS, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(htmlPage);
    }

    if ((u.pathname === '/api/admin/feedback' || u.pathname === '/admin/feedback') && req.method === 'GET') {
      if (!isAdminRequest(u, user)) {
        return json(res, 403, { ok: false, error: 'Chỉ quản trị viên mới có quyền xem mục này.' });
      }
      const items = readFeedbackItems();
      const ratings = items.filter(x => x.type === 'feedback' && typeof x.rating === 'number').map(x => x.rating);
      const avgRating = ratings.length ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2)) : null;
      if (u.pathname === '/api/admin/feedback') {
        return json(res, 200, { ok: true, total: items.length, avgRating, items });
      }
      const qKey = String(u.searchParams.get('key') || '').trim();
      const keyQs = qKey ? `?key=${encodeURIComponent(qKey)}` : '';
      const escH = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const fmtVnDT = iso => {
        if (!iso) return '—';
        const ms = Date.parse(iso);
        if (!Number.isFinite(ms)) return String(iso);
        const vn = new Date(ms + 7 * 3600 * 1000);
        const p2 = n => String(n).padStart(2, '0');
        return `${p2(vn.getUTCHours())}:${p2(vn.getUTCMinutes())} · ${p2(vn.getUTCDate())}/${p2(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()} (Giờ VN)`;
      };
      const rows = items.map(it => {
        const badge = it.type === 'support'
          ? `<span class="tag sup">Hỗ trợ · ${escH(it.category)}</span>`
          : `<span class="tag rate">⭐ ${it.rating || '—'}/5</span>`;
        const tags = (it.tags || []).map(t => `<span class="chip">${escH(t)}</span>`).join(' ');
        return `<article class="card"><div class="hd">${badge} <b>${escH(it.displayName || it.username)}</b> <small>@${escH(it.username)} · ${escH(fmtVnDT(it.createdAt))}</small></div>`
          + (tags ? `<div class="tags">${tags}</div>` : '')
          + `<p>${escH(it.message || '(Không có ghi chú thêm)')}</p>`
          + `<div class="meta">${it.contact ? `Liên hệ: <b>${escH(it.contact)}</b> · ` : ''}View: ${escH(it.meta && it.meta.view)} · Lang: ${escH(it.meta && it.meta.lang)} · Screen: ${escH(it.meta && it.meta.viewport)}</div></article>`;
      }).join('') || '<p style="color:#5d7068">Chưa có phản hồi hoặc yêu cầu hỗ trợ nào.</p>';
      const htmlPage = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PI Learn · Phản hồi &amp; Hỗ trợ</title><link rel="icon" type="image/png" href="/assets/pipi/favicon.png"><style>body{margin:0 auto;max-width:920px;padding:24px 18px 48px;font:14.5px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#fafbf8;color:#1d3832}.top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px}a.btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;border:1.5px solid #e8ede8;background:#fff;color:#1d3832;text-decoration:none;font-weight:600}.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:18px}.kpi{background:#fff;border:1.5px solid #e8ede8;border-radius:16px;padding:14px 16px}.kpi b{display:block;font-size:26px}.kpi span{font-size:12.5px;color:#5d7068}.card{background:#fff;border:1.5px solid #e8ede8;border-radius:16px;padding:14px 16px;margin-bottom:12px}.hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px}.hd small{color:#5d7068}.tag{padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700}.tag.rate{background:#fff4d6;color:#9a6700}.tag.sup{background:#fdeceb;color:#c2412f}.tags{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.chip{font-size:12px;padding:2px 8px;border-radius:999px;background:#e3f6f0;color:#1b8670;font-weight:600}.card p{margin:8px 0;white-space:pre-wrap}.meta{font-size:12px;color:#5d7068}@media(max-width:600px){.kpis{grid-template-columns:1fr}}</style><div class="top"><div><h1 style="margin:0;font-size:24px">Phản hồi &amp; Yêu cầu hỗ trợ</h1><div style="color:#5d7068;font-size:13px">Quản trị PI Learn 3.0</div></div><div style="display:flex;gap:8px"><a class="btn" href="/admin${keyQs}">← Tổng quan</a><a class="btn" href="/api/admin/feedback${keyQs}" target="_blank">JSON</a><a class="btn" href="/">← Về PI Learn</a></div></div><div class="kpis"><div class="kpi"><b>${items.length}</b><span>Tổng phản hồi</span></div><div class="kpi"><b>${avgRating !== null ? avgRating + ' / 5 ⭐' : '—'}</b><span>Điểm đánh giá trung bình (${ratings.length})</span></div><div class="kpi"><b>${items.filter(x => x.type === 'support').length}</b><span>Yêu cầu hỗ trợ / báo lỗi</span></div></div>${rows}</html>`;
      res.writeHead(200, { ...SEC_HEADERS, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(htmlPage);
    }

    // ---------- Phase 2: Learner Model UI APIs (Hồ sơ năng lực trực quan) ----------
    if (u.pathname === '/api/learner/profiles' && req.method === 'GET') {
      const data = summarizeLearnerProfiles(rt.paths.stateDir);
      return json(res, 200, { ok: true, ...data });
    }

    if (u.pathname === '/api/learner/profile' && req.method === 'GET') {
      const key = String(u.searchParams.get('key') || '').trim();
      if (!LEARNER_KEY_RE.test(key)) return json(res, 400, { ok: false, error: 'Mã chủ đề không hợp lệ.' });
      const pFile = path.join(rt.paths.stateDir, 'Hồ sơ người học', key + '.json');
      const hFile = path.join(rt.paths.stateDir, 'Learning History', key + '.json');
      const profile = readJsonFileSync(pFile);
      if (!profile) return json(res, 404, { ok: false, error: 'Không tìm thấy hồ sơ chủ đề này.' });
      const history = readJsonFileSync(hFile) || { version: 1, key, subject: profile.subject, topic: profile.topic, sessions: [], methods: {}, lateChecks: [] };
      return json(res, 200, { ok: true, profile, history });
    }

    if (u.pathname === '/api/learner/override' && req.method === 'POST') {
      let body;
      try { body = await readBody(req, 16 * 1024); }
      catch (err) { return json(res, 400, { ok: false, error: err.message || 'Payload không hợp lệ' }); }
      const key = String(body?.key || '').trim();
      const node = String(body?.node || '').trim();
      const overrideVal = body?.override === null || body?.override === '' || body?.override === 'auto' ? null : String(body?.override || '').trim();
      if (!LEARNER_KEY_RE.test(key)) return json(res, 400, { ok: false, error: 'Mã chủ đề không hợp lệ.' });
      if (!node || node.length > 100 || /[\x00-\x1f\x7f]/.test(node)) return json(res, 400, { ok: false, error: 'Tên nút kiến thức không hợp lệ.' });
      if (overrideVal !== null && !VALID_OVERRIDE_STATES.has(overrideVal)) {
        return json(res, 400, { ok: false, error: 'Trạng thái không hợp lệ (chac | mot_phan | ngo_nhan | chua_biet | null).' });
      }
      const pFile = path.join(rt.paths.stateDir, 'Hồ sơ người học', key + '.json');
      const profile = readJsonFileSync(pFile);
      if (!profile || !profile.nodes || !Object.prototype.hasOwnProperty.call(profile.nodes, node)) {
        return json(res, 404, { ok: false, error: 'Không tìm thấy nút kiến thức trong hồ sơ.' });
      }
      const rec = profile.nodes[node];
      if (overrideVal === null) delete rec.override;
      else rec.override = overrideVal;
      recomputeNodeStateBasic(rec);
      rec.updatedAt = Date.now();
      profile.updatedAt = Date.now();
      try {
        writeJsonAtomicSync(pFile, profile);
        return json(res, 200, { ok: true, key, node, record: rec });
      } catch (err) {
        return json(res, 500, { ok: false, error: 'Không cập nhật được trạng thái nút: ' + err.message });
      }
    }

    return json(res, 404, { ok: false, error: 'Not found' });
  } catch (e) {
    if (!res.headersSent) json(res, 500, { ok: false, error: e.message });
    else res.end();
  }
});

function shutdown() {
  flushAnalyticsSync();
  for (const rt of runtimes.values()) {
    if (rt.pi) killTree(rt.pi.proc);
  }
  setTimeout(() => process.exit(0), 600);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`Cổng ${PORT} đang được dùng. Có thể Pi Web đã chạy rồi, hoặc đặt cổng khác: set PORT=3211`);
  else console.error(e.message);
  process.exit(1);
});
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function findUserRecordById(uid) {
  try {
    const store = loadUsersSync();
    return Object.values(store.users || {}).find(u => u && u.id === uid) || null;
  } catch { return null; }
}

function resolveAdminEmail() {
  const envEmail = String(process.env.ADMIN_EMAIL || '').trim();
  if (EMAIL_RE.test(envEmail)) return envEmail;
  const adminList = String(process.env.ADMIN_USERS || 'dangthuytrang661,htam41579').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  try {
    const store = loadUsersSync();
    for (const u of Object.values(store.users || {})) {
      if (u && adminList.includes(String(u.username || '').toLowerCase()) && EMAIL_RE.test(String(u.email || ''))) {
        return String(u.email);
      }
    }
  } catch {}
  return '';
}

let emailSchedBusy = false;
async function runDailyEmailReminderTick() {
  if (emailSchedBusy || !mailer.isEmailEnabled()) return;
  emailSchedBusy = true;
  try {
    const vnNow = new Date(Date.now() + 7 * 3600 * 1000);
    const vnDate = vnNow.toISOString().slice(0, 10);
    const vnHour = vnNow.getUTCHours();
    const store = loadUsersSync();
    const users = Object.values(store.users || {}).filter(u => u && u.id && !u.isDemo);
    const baseOrigin = (process.env.PUBLIC_ORIGIN || 'https://pilearn.me').replace(/\/+$/, '');

    for (const u of users) {
      try {
        const paths = resolveUserPaths(u.id);
        const prefFile = path.join(paths.stateDir, 'email-prefs.json');
        const pref = readJsonFileSync(prefFile);
        if (!pref || !pref.enabled) continue;
        const email = String(pref.email || u.email || '').trim().toLowerCase();
        if (!EMAIL_RE.test(email)) continue;
        const prefHour = Number.isInteger(pref.hour) ? pref.hour : 20;
        if (prefHour !== vnHour || pref.lastSentDate === vnDate) continue;

        const rt = getRuntime(u.id);
        let stats = { due: 0, total: 0, retention_30d: null, idleDays: 0 };
        try {
          const dash = await runRadar(rt, ['dashboard']);
          if (dash && dash.ok && dash.data) {
            const act = Array.isArray(dash.data.activity) ? dash.data.activity : [];
            let idle = 0;
            for (let i = act.length - 1; i >= 0; i--) {
              if ((act[i] && Number(act[i].reviews)) > 0) break;
              idle++;
            }
            stats = {
              due: Number(dash.data.due) || 0,
              total: Number(dash.data.total) || 0,
              retention_30d: dash.data.retention_30d ?? null,
              idleDays: idle
            };
          }
        } catch {}

        // Avoid spamming users who have 0 due cards and recently studied
        if (stats.due === 0 && stats.total > 0 && stats.idleDays < 2) continue;

        const langObj = readJsonFileSync(path.join(paths.stateDir, 'ui-lang.json'));
        const lang = langObj && langObj.lang === 'en' ? 'en' : 'vi';
        const sig = mailer.signUnsubToken(u.id, AUTH_SECRET);
        const unsubUrl = `${baseOrigin}/api/email/unsubscribe?uid=${encodeURIComponent(u.id)}&sig=${encodeURIComponent(sig)}`;
        const mail = mailer.buildStudyReminderEmail({ user: u, stats, lang, unsubUrl, isTest: false });
        await mailer.sendResendEmail({ to: email, ...mail });
        writeJsonAtomicSync(prefFile, { ...pref, lastSentDate: vnDate, lastSentAt: new Date().toISOString() });
        console.log(`[mailer] Sent daily study nudge to @${u.username} (${email}, due=${stats.due})`);
      } catch (err) {
        console.warn(`[mailer] Skip @${u.username}:`, err.message);
      }
    }
  } finally {
    emailSchedBusy = false;
  }
}

server.listen(PORT, HOST, () => {
  console.log(`PI Learn Web: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(`Chế độ: ${CLOUD_MODE ? 'CLOUD' : 'LOCAL'} | Auth: ${AUTH_ENABLED ? 'BẬT' : 'TẮT'} | Advanced tools: ${ALLOW_ADVANCED_TOOLS ? 'MỞ' : 'KHÓA'} | AI mặc định: ${HAS_SERVER_DEFAULT_AI ? `${DEFAULT_PROVIDER}/${DEFAULT_MODEL}` : 'chưa đặt'} | Email: ${mailer.isEmailEnabled() ? 'RESEND' : 'TẮT'}`);
  console.log(`Thư mục dự án: ${PROJECT}${fs.existsSync(path.join(PROJECT, '.pi')) ? '' : '   (CẢNH BÁO: không thấy thư mục .pi ở đây)'}`);
  if (mailer.isEmailEnabled()) {
    setInterval(() => runDailyEmailReminderTick().catch(() => {}), 15 * 60 * 1000).unref();
  }
});
