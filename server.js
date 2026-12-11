import http from "node:http";
import { readFile, mkdir, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(48).toString("hex");
const COOKIE_SECURE = process.env.COOKIE_SECURE === "true";
const DATABASE_URL = process.env.DATABASE_URL || "postgres://safba:safba@127.0.0.1:5432/safba";
const UPLOAD_DIR = path.join(__dirname, "data", "uploads");
const DOWNLOAD_DIR = path.join(__dirname, "download");
const FRONTEND_DIR = path.join(__dirname, "frontend", "dist", "public");
const ADMIN_DIR = path.join(__dirname, "admin-public");
const ACCOUNT_DIR = path.join(__dirname, "account-public");

await mkdir(UPLOAD_DIR, { recursive: true });
await mkdir(DOWNLOAD_DIR, { recursive: true });

const db = new Pool({
  connectionString: DATABASE_URL,
  max: Number(process.env.DB_POOL_SIZE || 10),
  idleTimeoutMillis: 30_000,
});

await db.query(`
  CREATE TABLE IF NOT EXISTS admins (
    id BIGSERIAL PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS consultations (
    id BIGSERIAL PRIMARY KEY,
    contact_name TEXT,
    source TEXT DEFAULT 'calculator',
    bill_id TEXT,
    phone TEXT NOT NULL,
    subscriber_type TEXT NOT NULL,
    voltage TEXT NOT NULL,
    consumption_kwh NUMERIC NOT NULL,
    current_total_rial NUMERIC NOT NULL,
    effective_rate NUMERIC NOT NULL,
    peak_kwh NUMERIC DEFAULT 0,
    mid_kwh NUMERIC DEFAULT 0,
    low_kwh NUMERIC DEFAULT 0,
    demand_kw NUMERIC DEFAULT 0,
    period TEXT,
    article16_enabled BOOLEAN DEFAULT false,
    article16_kwh NUMERIC DEFAULT 0,
    article16_rials NUMERIC DEFAULT 0,
    bill_image_path TEXT,
    calculation_json JSONB NOT NULL,
    note TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS chat_sessions (
    id BIGSERIAL PRIMARY KEY,
    public_id TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id BIGSERIAL PRIMARY KEY,
    session_id BIGINT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    bill_id TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS otp_challenges (
    id BIGSERIAL PRIMARY KEY,
    public_id TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL,
    purpose TEXT NOT NULL CHECK (purpose IN ('login', 'register')),
    code_hash TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE INDEX IF NOT EXISTS otp_challenges_phone_created_idx
    ON otp_challenges (phone, created_at DESC);

  CREATE TABLE IF NOT EXISTS regulations (
    id BIGSERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    original_name TEXT NOT NULL,
    stored_name TEXT UNIQUE NOT NULL,
    mime_type TEXT NOT NULL,
    file_size BIGINT NOT NULL CHECK (file_size > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
`);

async function ensureColumn(table, column, definition) {
  const result = await db.query(
    `SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
    [table, column],
  );
  if (!result.rowCount) {
    await db.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

await ensureColumn("consultations", "contact_name", "TEXT");
await ensureColumn("consultations", "source", "TEXT DEFAULT 'calculator'");

const defaultSettings = {
  marketRateNormal: 4300,
  marketRatePeak: 4300,
  marketRateLow: 4300,
  companyName: "گیتی‌فاز",
  directPhone: "021-88385634",
  licenseNumber: "۴۲۱-۱۴۰۴-۱۸۶۱",
  licenseDescription: "پروانه خرده‌فروشی برق صادره از وزارت نیرو جمهوری اسلامی ایران برای شرکت خدمات فنی و مهندسی گیتی‌فاز. فعالیت‌های سامانه سافبا در چارچوب این مجوز و با پشتوانه قانونی شرکت گیتی‌فاز انجام می‌شود.",
  licenseImagePath: "/uploads/license-retail-default.jpg",
  knowledgeBaseText: "",
  knowledgeBaseFileName: "",
};

for (const [key, value] of Object.entries(defaultSettings)) {
  await db.query("INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING", [key, String(value)]);
}

const adminCount = Number((await db.query("SELECT COUNT(*) AS count FROM admins")).rows[0].count);
if (!adminCount) {
  const username = process.env.ADMIN_USERNAME || "admin";
  const password = process.env.ADMIN_PASSWORD || "admin12345";
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword(password, salt);
  await db.query("INSERT INTO admins (username, password_hash, salt) VALUES ($1, $2, $3)", [username, hash, salt]);
  console.log(`Default admin created: ${username}`);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function sign(value) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(value).digest("hex");
}

function createSession(username) {
  const payload = Buffer.from(JSON.stringify({ username, exp: Date.now() + 1000 * 60 * 60 * 8 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function getSession(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|; )safba_session=([^;]+)/);
  if (!match) return null;
  const [payload, signature] = decodeURIComponent(match[1]).split(".");
  if (!payload || signature !== sign(payload)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

function normalizeDigits(value) {
  return String(value || "")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function normalizeIranMobile(value) {
  let phone = normalizeDigits(value).replace(/[^0-9+]/g, "");
  if (phone.startsWith("+98")) phone = `0${phone.slice(3)}`;
  if (phone.startsWith("0098")) phone = `0${phone.slice(4)}`;
  if (/^9\d{9}$/.test(phone)) phone = `0${phone}`;
  return /^09\d{9}$/.test(phone) ? phone : null;
}

function createUserSession(userId) {
  const payload = Buffer.from(JSON.stringify({ type: "user", userId: Number(userId), exp: Date.now() + 1000 * 60 * 60 * 24 * 30 })).toString("base64url");
  return `${payload}.${sign(`user:${payload}`)}`;
}

function getUserSession(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|; )safba_user_session=([^;]+)/);
  if (!match) return null;
  const [payload, signature] = decodeURIComponent(match[1]).split(".");
  if (!payload || !signature || signature !== sign(`user:${payload}`)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return data.type === "user" && data.exp > Date.now() && Number.isSafeInteger(Number(data.userId)) ? data : null;
  } catch {
    return null;
  }
}

function userSessionCookie(userId) {
  const secure = COOKIE_SECURE ? "; Secure" : "";
  return `safba_user_session=${encodeURIComponent(createUserSession(userId))}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${secure}`;
}

function clearUserSessionCookie() {
  const secure = COOKIE_SECURE ? "; Secure" : "";
  return `safba_user_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
}

function publicUser(row) {
  return {
    id: Number(row.id),
    firstName: row.first_name,
    lastName: row.last_name,
    fullName: `${row.first_name} ${row.last_name}`.trim(),
    billId: row.bill_id,
    phone: row.phone,
    isActive: row.is_active,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
}

function otpHash(publicId, phone, code) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(`${publicId}:${phone}:${code}`).digest("hex");
}

function otpMatches(expectedHash, publicId, phone, code) {
  const actualHash = otpHash(publicId, phone, code);
  const expected = Buffer.from(expectedHash, "hex");
  const actual = Buffer.from(actualHash, "hex");
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function sendSoapSms(phone, message) {
  const endpoint = String(process.env.SMS_SOAP_URL || "").trim();
  const username = String(process.env.SMS_SOAP_USERNAME || "").trim();
  const password = String(process.env.SMS_SOAP_PASSWORD || "").trim();
  const from = String(process.env.SMS_SOAP_FROM || "").trim();
  const action = String(process.env.SMS_SOAP_ACTION || "send").trim();
  const namespace = String(process.env.SMS_SOAP_NAMESPACE || "http://www.mihansmscenter.com/webservice/").trim();
  const soapAction = String(process.env.SMS_SOAP_ACTION_HEADER || `${namespace}#${action}`).trim();
  const timeoutMs = Math.min(Math.max(Number(process.env.SMS_SOAP_TIMEOUT_MS || 15_000), 1_000), 30_000);

  if (!endpoint || !username || !password || !from || !/^[A-Za-z_][\w.-]*$/.test(action)) {
    throw Object.assign(new Error("تنظیمات سرویس پیامک کامل نیست"), { status: 503 });
  }

  const xml = `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <soapenv:Body soapenv:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
    <ns1:${action} xmlns:ns1="${escapeXml(namespace)}">
      <username xsi:type="xsd:string">${escapeXml(username)}</username>
      <password xsi:type="xsd:string">${escapeXml(password)}</password>
      <to xsi:type="xsd:string">${escapeXml(phone)}</to>
      <from xsi:type="xsd:string">${escapeXml(from)}</from>
      <message xsi:type="xsd:string">${escapeXml(message)}</message>
      <send_time xsi:type="xsd:int">0</send_time>
      <check_duplicate xsi:type="xsd:boolean">true</check_duplicate>
      <udh xsi:type="xsd:string"></udh>
    </ns1:${action}>
  </soapenv:Body>
</soapenv:Envelope>`;

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        SOAPAction: `"${soapAction}"`,
        Accept: "text/xml",
      },
      body: xml,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    console.error("SOAP SMS network error:", error?.message || error);
    throw Object.assign(new Error("ارتباط با سرویس پیامک برقرار نشد"), { status: 502 });
  }

  const responseText = await response.text();
  const hasFault = /<(?:\w+:)?Fault\b/i.test(responseText);
  const statusMatch = /<(?:\w+:)?status[^>]*>\s*(-?\d+)\s*<\/(?:\w+:)?status>/i.exec(responseText);
  const identifierMatch = /<(?:\w+:)?identifier[^>]*>\s*([^<]+?)\s*<\/(?:\w+:)?identifier>/i.exec(responseText);
  const accepted = response.ok && !hasFault && statusMatch?.[1] === "0";
  if (!accepted) {
    console.error("SOAP SMS rejected:", {
      httpStatus: response.status,
      providerStatus: statusMatch?.[1] || null,
      fault: hasFault,
    });
    throw Object.assign(new Error("ارسال پیامک توسط سرویس‌دهنده پذیرفته نشد"), { status: 502 });
  }

  return { providerMessageId: identifierMatch?.[1] || null };
}

async function sendOtpMessage(phone, code) {
  const provider = String(process.env.SMS_PROVIDER || "webhook").trim().toLowerCase();
  const smsApiUrl = String(process.env.SMS_API_URL || "").trim();
  const smsApiKey = String(process.env.SMS_API_KEY || "").trim();
  const testMode = process.env.OTP_TEST_MODE === "true" && process.env.NODE_ENV !== "production";
  if (testMode) {
    console.log(`[OTP TEST] ${phone}: ${code}`);
    return { testCode: code };
  }
  const message = `کد ورود به سامانه سافبا: ${code}`;
  if (provider === "soap") {
    await sendSoapSms(phone, message);
    return {};
  }
  if (!smsApiUrl) {
    throw Object.assign(new Error("سرویس پیامک هنوز پیکربندی نشده است"), { status: 503 });
  }

  const response = await fetch(smsApiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(smsApiKey ? { Authorization: `Bearer ${smsApiKey}` } : {}),
    },
    body: JSON.stringify({
      phone,
      code,
      template: "safba-otp",
      message,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw Object.assign(new Error("ارسال پیامک با خطا روبه‌رو شد"), { status: 502 });
  }
  return {};
}

async function createOtpChallenge(phone, purpose, payload = {}) {
  await db.query("DELETE FROM otp_challenges WHERE created_at < now() - interval '1 day'");
  const latest = (await db.query(
    "SELECT created_at FROM otp_challenges WHERE phone = $1 ORDER BY created_at DESC LIMIT 1",
    [phone],
  )).rows[0];
  if (latest && Date.now() - new Date(latest.created_at).getTime() < 60_000) {
    throw Object.assign(new Error("برای ارسال مجدد کد، یک دقیقه صبر کنید"), { status: 429 });
  }
  const recentCount = Number((await db.query(
    "SELECT COUNT(*) AS count FROM otp_challenges WHERE phone = $1 AND created_at > now() - interval '10 minutes'",
    [phone],
  )).rows[0].count);
  if (recentCount >= 3) {
    throw Object.assign(new Error("تعداد درخواست‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید"), { status: 429 });
  }

  await db.query("UPDATE otp_challenges SET consumed_at = now() WHERE phone = $1 AND purpose = $2 AND consumed_at IS NULL", [phone, purpose]);
  const publicId = crypto.randomBytes(18).toString("hex");
  const code = String(crypto.randomInt(10_000, 100_000));
  await db.query(`
    INSERT INTO otp_challenges (public_id, phone, purpose, code_hash, payload, expires_at)
    VALUES ($1, $2, $3, $4, $5, now() + interval '5 minutes')
  `, [publicId, phone, purpose, otpHash(publicId, phone, code), JSON.stringify(payload)]);
  try {
    const delivery = await sendOtpMessage(phone, code);
    return { challengeId: publicId, expiresIn: 300, ...delivery };
  } catch (error) {
    await db.query("DELETE FROM otp_challenges WHERE public_id = $1", [publicId]);
    throw error;
  }
}

async function settings() {
  const rows = (await db.query("SELECT key, value FROM settings")).rows;
  return Object.fromEntries(rows.map((row) => {
    const numericKeys = new Set(["marketRateNormal", "marketRatePeak", "marketRateLow"]);
    return [row.key, numericKeys.has(row.key) ? Number(row.value) : row.value];
  }));
}

async function publicSettings() {
  const allSettings = await settings();
  const { knowledgeBaseText, ...safeSettings } = allSettings;
  return safeSettings;
}

function calculate(input, rates) {
  const cons = Number(input.consumptionKwh || 0);
  const total = Number(input.currentTotalRial || 0);
  const peak = Number(input.peakKwh || 0);
  const mid = Number(input.midKwh || 0);
  const low = Number(input.lowKwh || 0);
  const splitTotal = peak + mid + low;
  const currentRate = Number(input.effectiveRate || total / cons || 0);
  const marketRate = splitTotal > 0
    ? ((peak * rates.marketRatePeak) + (mid * rates.marketRateNormal) + (low * rates.marketRateLow)) / splitTotal
    : Number(rates.marketRateNormal || 0);
  const marketCost = cons * marketRate;
  const saving = total - marketCost;
  const savingPercent = total > 0 ? (saving / total) * 100 : 0;

  return {
    currentRate,
    marketRate,
    currentCost: total,
    marketCost,
    saving,
    savingPercent,
    projections: {
      oneMonth: saving,
      threeMonths: saving * 3,
      sixMonths: saving * 6,
      twelveMonths: saving * 12,
    },
  };
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const stopWords = new Set(["از", "به", "با", "در", "را", "و", "یا", "که", "این", "آن", "برای", "های", "است", "چیست", "چیه", "می", "شود", "کنید", "کردن"]);

function tokenize(value) {
  return normalizeText(value).split(" ").filter((word) => word.length > 2 && !stopWords.has(word));
}

function retrieveKnowledge(question, knowledgeText) {
  const chunks = String(knowledgeText || "")
    .split(/\n{2,}|(?<=[.؟!])\s+/u)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length >= 24)
    .slice(0, 400);
  if (!chunks.length) return { relevant: false, chunks: [] };

  const questionTerms = tokenize(question);
  if (!questionTerms.length) return { relevant: false, chunks: [] };
  const scored = chunks.map((chunk) => {
    const normalizedChunk = normalizeText(chunk);
    let score = 0;
    for (const term of questionTerms) {
      if (normalizedChunk.includes(term)) score += term.length > 4 ? 2 : 1;
    }
    return { chunk, score };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);

  return {
    relevant: scored.length > 0 && scored[0].score >= Math.min(3, Math.max(1, Math.ceil(questionTerms.length / 3))),
    chunks: scored.slice(0, 5).map((item) => item.chunk),
  };
}

async function callArvanAi(question, context) {
  const apiUrl = process.env.ARVAN_AI_API_URL || process.env.ARVAN_AI_ENDPOINT_URL;
  const apiKey = process.env.ARVAN_AI_API_KEY;
  const model = process.env.ARVAN_AI_MODEL || "default";
  if (!apiUrl || !apiKey) return null;

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 450,
      messages: [
        {
          role: "system",
          content: "شما ربات پاسخ‌گوی سایت سافبا هستید. فقط بر اساس متن پایگاه دانش پاسخ بده. اگر پاسخ در متن نیست دقیقاً بگو: این پیام خارج از حیطه پاسخگویی تعیین شده من است. پاسخ کوتاه، دقیق، فارسی و محترمانه باشد.",
        },
        {
          role: "user",
          content: `پایگاه دانش:\n${context}\n\nپرسش کاربر:\n${question}`,
        },
      ],
    }),
  });
  if (!response.ok) throw new Error(`arvan_ai_${response.status}`);
  const data = await response.json();
  return data?.choices?.[0]?.message?.content || data?.result?.content || data?.content || null;
}

function cleanBotAnswer(value) {
  return String(value || "")
    .replace(/^بر اساس پایگاه دانش سافبا:\s*/u, "")
    .replace(/سوال خود را بنویسید/g, "")
    .trim();
}

function fallbackKnowledgeAnswer(chunks) {
  if (!chunks.length) return "پایگاه دانش ربات هنوز در پنل مدیریت بارگذاری نشده است.";
  for (const chunk of chunks) {
    const answerMatch = String(chunk).match(/(?:^|\s|[-–—])پ[:：]\s*([\s\S]+)/u);
    if (answerMatch?.[1]) return cleanBotAnswer(answerMatch[1]);
  }
  return cleanBotAnswer(chunks[0]);
}

async function sendText(res, status, body, headers = {}) {
  const text = String(body || "");
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Length": Buffer.byteLength(text, "utf8"),
    ...headers,
  });
  res.end(text);
}

async function readJson(req, maxBytes = 4_000_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw Object.assign(new Error("payload_too_large"), { status: 413 });
    chunks.push(chunk);
  }
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
}

function send(res, status, data, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...headers });
  res.end(JSON.stringify(data));
}

async function saveBase64Image(dataUrl) {
  if (!dataUrl || typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) return null;
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/);
  if (!match) return null;
  const ext = match[1].includes("png") ? "png" : match[1].includes("webp") ? "webp" : "jpg";
  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  await writeFile(path.join(UPLOAD_DIR, fileName), Buffer.from(match[2], "base64"));
  return `/uploads/${fileName}`;
}

async function saveBillFile(dataUrl) {
  if (!dataUrl) return null;
  const match = String(dataUrl).match(/^data:(image\/(?:jpeg|jpg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/=\r\n]+)$/);
  if (!match) throw Object.assign(new Error("فقط تصویر JPG، PNG، WebP یا فایل PDF قابل بارگذاری است"), { status: 422 });
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > 10 * 1024 * 1024) {
    throw Object.assign(new Error("فایل باید غیرخالی و حداکثر ۱۰ مگابایت باشد"), { status: 413 });
  }
  const signatures = {
    "application/pdf": buffer.subarray(0, 5).toString() === "%PDF-",
    "image/png": buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])),
    "image/jpeg": buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255,
    "image/jpg": buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255,
    "image/webp": buffer.subarray(0,4).toString() === "RIFF" && buffer.subarray(8,12).toString() === "WEBP",
  };
  if (!signatures[match[1]]) throw Object.assign(new Error("محتوای فایل با فرمت اعلام‌شده مطابقت ندارد"), { status: 422 });
  const extension = match[1] === "application/pdf" ? "pdf" : match[1].includes("png") ? "png" : match[1].includes("webp") ? "webp" : "jpg";
  const filename = `bill-${Date.now()}-${crypto.randomBytes(12).toString("hex")}.${extension}`;
  await writeFile(path.join(UPLOAD_DIR, filename), buffer);
  return `/uploads/${filename}`;
}

async function clearUploadedImage(publicPath) {
  if (!publicPath || typeof publicPath !== "string" || !publicPath.startsWith("/uploads/")) return;
  const fileName = path.basename(publicPath);
  const fullPath = path.resolve(UPLOAD_DIR, fileName);
  if (!fullPath.startsWith(path.resolve(UPLOAD_DIR))) return;
  await rm(fullPath, { force: true });
}

const REGULATION_MAX_FILE_SIZE = 20 * 1024 * 1024;
const regulationFileTypes = new Map([
  [".pdf", "application/pdf"],
  [".doc", "application/msword"],
  [".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  [".xls", "application/vnd.ms-excel"],
  [".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".zip", "application/zip"],
]);

function publicRegulation(row) {
  return {
    id: Number(row.id),
    title: row.title,
    description: row.description,
    originalName: row.original_name,
    mimeType: row.mime_type,
    fileSize: Number(row.file_size),
    createdAt: row.created_at,
    downloadUrl: `/api/regulations/${row.id}/download`,
  };
}

async function saveRegulationFile(dataUrl, originalName) {
  const safeOriginalName = path.basename(String(originalName || "").trim()).replace(/[\r\n]/g, "");
  const extension = path.extname(safeOriginalName).toLowerCase();
  const mimeType = regulationFileTypes.get(extension);
  if (!safeOriginalName || !mimeType) {
    throw Object.assign(new Error("فرمت فایل مجاز نیست"), { status: 422 });
  }

  const match = String(dataUrl || "").match(/^data:[^;,]+;base64,([A-Za-z0-9+/=\r\n]+)$/);
  if (!match) throw Object.assign(new Error("محتوای فایل معتبر نیست"), { status: 422 });

  const buffer = Buffer.from(match[1], "base64");
  if (!buffer.length) throw Object.assign(new Error("فایل خالی است"), { status: 422 });
  if (buffer.length > REGULATION_MAX_FILE_SIZE) {
    throw Object.assign(new Error("حجم فایل نباید بیشتر از ۲۰ مگابایت باشد"), { status: 413 });
  }

  const storedName = `regulation-${Date.now()}-${crypto.randomBytes(12).toString("hex")}${extension}`;
  await writeFile(path.join(UPLOAD_DIR, storedName), buffer, { flag: "wx" });
  return { originalName: safeOriginalName, storedName, mimeType, fileSize: buffer.length };
}

async function clearRegulationFile(storedName) {
  const fileName = path.basename(String(storedName || ""));
  if (!fileName.startsWith("regulation-")) return;
  const fullPath = path.resolve(UPLOAD_DIR, fileName);
  if (!fullPath.startsWith(`${path.resolve(UPLOAD_DIR)}${path.sep}`)) return;
  await rm(fullPath, { force: true });
}

function contentDisposition(originalName, id) {
  const extension = path.extname(originalName).toLowerCase();
  const fallback = `safba-regulation-${id}${regulationFileTypes.has(extension) ? extension : ""}`;
  const encoded = encodeURIComponent(originalName).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/settings") {
    return send(res, 200, await publicSettings());
  }

  if (req.method === "GET" && url.pathname === "/api/regulations") {
    const rows = (await db.query("SELECT id, title, description, original_name, mime_type, file_size, created_at FROM regulations ORDER BY created_at DESC, id DESC")).rows;
    return send(res, 200, rows.map(publicRegulation), { "Cache-Control": "no-store" });
  }

  if (req.method === "GET" && /^\/api\/regulations\/\d+\/download$/.test(url.pathname)) {
    const id = Number(url.pathname.match(/\/regulations\/(\d+)\/download$/)?.[1]);
    const row = (await db.query("SELECT id, original_name, stored_name, mime_type FROM regulations WHERE id = $1", [id])).rows[0];
    if (!row) return send(res, 404, { error: "فایل مورد نظر پیدا نشد" });
    const fullPath = path.resolve(UPLOAD_DIR, path.basename(row.stored_name));
    if (!fullPath.startsWith(`${path.resolve(UPLOAD_DIR)}${path.sep}`) || !existsSync(fullPath)) {
      return send(res, 404, { error: "فایل مورد نظر پیدا نشد" });
    }
    return serveFile(res, fullPath, {
      "Content-Type": row.mime_type,
      "Content-Disposition": contentDisposition(row.original_name, row.id),
      "Cache-Control": "private, no-store",
    });
  }

  if (req.method === "POST" && url.pathname === "/api/calculate") {
    const body = await readJson(req);
    return send(res, 200, calculate(body, await settings()));
  }

  if (req.method === "POST" && url.pathname === "/api/consultations") {
    let body = await readJson(req, 15 * 1024 * 1024);
    const isBlank = (value) => value === undefined || value === null || String(value).trim() === "";
    const isContactRequest = body.source === "contact";
    const isSolarRequest = body.source === "solar";
    const isLandingRequest = body.source === "landing";

    if (isLandingRequest) {
      const { contactName, company = "", note = "" } = body;
      const phone = typeof body.phone === "string" && normalizeIranMobile(body.phone);
      if (!phone || typeof contactName !== "string" || contactName.trim().length < 2 || contactName.length > 160 ||
          typeof company !== "string" || company.length > 160 || typeof note !== "string" || note.length > 2000) {
        return send(res, 422, { error: "نام و شماره موبایل معتبر و توضیحات کوتاه وارد کنید" });
      }
      body = { source: "landing", contactName: contactName.trim(), phone, company: company.trim(), note: note.trim() };
    } else if (isSolarRequest) {
      if (isBlank(body.contactName) || isBlank(body.phone)) {
        return send(res, 422, { error: "نام و شماره تماس برای درخواست نیروگاه خورشیدی الزامی است" });
      }
    } else if (isContactRequest) {
      if (isBlank(body.phone) || isBlank(body.billId) || isBlank(body.demandKw) || isBlank(body.consumptionKwh)) {
        return send(res, 422, { error: "شماره تماس، شناسه قبض، قدرت قراردادی و مصرف انرژی ماهانه الزامی هستند" });
      }
    } else if (isBlank(body.phone) || isBlank(body.consumptionKwh) || isBlank(body.currentTotalRial) || isBlank(body.effectiveRate)) {
      return send(res, 422, { error: "phone, consumptionKwh, currentTotalRial and effectiveRate are required" });
    }

    if (!isContactRequest && !isSolarRequest && !/^\d+$/.test(String(body.phone).trim())) {
      return send(res, 422, { error: "شماره تماس باید فقط شامل عدد باشد" });
    }

    const normalized = {
      ...body,
      currentTotalRial: Number(body.currentTotalRial || 0),
      effectiveRate: Number(body.effectiveRate || 0),
      subscriberType: body.subscriberType || (isSolarRequest ? "solar" : isContactRequest || isLandingRequest ? "consultation" : "industrial"),
      voltage: body.voltage || (isContactRequest || isSolarRequest || isLandingRequest ? "unknown" : "med"),
    };
    const result = calculate(normalized, await settings());
    const billImagePath = await saveBillFile(body.billImageDataUrl);
    const note = [
      isContactRequest ? "درخواست مشاوره از صفحه تماس با ما" : "",
      isLandingRequest ? "درخواست مشاوره از صفحه جدید سافبا" : "",
      isLandingRequest && body.company ? `نام کسب‌وکار: ${body.company}` : "",
      isSolarRequest ? "درخواست احداث نیروگاه خورشیدی" : "",
      isSolarRequest && body.city ? `شهر/استان: ${body.city}` : "",
      isSolarRequest && body.requestedCapacityKwp ? `ظرفیت درخواستی: ${body.requestedCapacityKwp} kWp` : "",
      isSolarRequest && body.locations ? `مشخصات محل احداث: ${JSON.stringify(body.locations)}` : "",
      body.note || "",
    ].filter(Boolean).join("\n");
    const insert = await db.query(`
      INSERT INTO consultations (
        contact_name, source, bill_id, phone, subscriber_type, voltage, consumption_kwh, current_total_rial, effective_rate,
        peak_kwh, mid_kwh, low_kwh, demand_kw, period, article16_enabled, article16_kwh, article16_rials,
        bill_image_path, calculation_json, note
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9,
        $10, $11, $12, $13, $14, $15, $16, $17,
        $18, $19, $20
      ) RETURNING id
    `, [
      body.contactName || "", body.source || "calculator", body.billId || "", body.phone, normalized.subscriberType, normalized.voltage,
      Number(body.consumptionKwh || 0), normalized.currentTotalRial, normalized.effectiveRate,
      Number(body.peakKwh || 0), Number(body.midKwh || 0), Number(body.lowKwh || 0), Number(body.demandKw || 0),
      body.period || "", body.article16Enabled ? true : false, Number(body.article16Kwh || 0), Number(body.article16Rials || 0),
      billImagePath, JSON.stringify(result), note,
    ]);
    return send(res, 201, { id: insert.rows[0].id, result });
  }

  if (req.method === "POST" && url.pathname === "/api/chat/start") {
    const body = await readJson(req, 64_000);
    const phone = String(body.phone || "").trim();
    if (!/^09\d{9}$/.test(phone)) {
      return send(res, 422, { error: "شماره موبایل را به صورت 09xxxxxxxxx وارد کنید." });
    }
    const publicId = crypto.randomBytes(18).toString("hex");
    const insert = await db.query("INSERT INTO chat_sessions (public_id, phone) VALUES ($1, $2) RETURNING public_id", [publicId, phone]);
    const greeting = "سلام، من دستیار آنلاین سافبا هستم. سوال خود را درباره خدمات و اطلاعات سافبا بپرسید.";
    await db.query("INSERT INTO chat_messages (session_id, role, content) SELECT id, 'assistant', $2 FROM chat_sessions WHERE public_id = $1", [publicId, greeting]);
    return send(res, 201, { sessionId: insert.rows[0].public_id, message: greeting });
  }

  if (req.method === "POST" && url.pathname === "/api/chat/message") {
    const body = await readJson(req, 128_000);
    const sessionId = String(body.sessionId || "");
    const message = String(body.message || "").trim();
    if (!sessionId || !message) return send(res, 422, { error: "پیام نامعتبر است." });

    const session = (await db.query("SELECT id FROM chat_sessions WHERE public_id = $1", [sessionId])).rows[0];
    if (!session) return send(res, 404, { error: "نشست چت پیدا نشد." });

    await db.query("INSERT INTO chat_messages (session_id, role, content) VALUES ($1, 'user', $2)", [session.id, message]);
    const appSettings = await settings();
    const retrieved = retrieveKnowledge(message, appSettings.knowledgeBaseText || "");
    const outOfScope = "این پیام خارج از حیطه پاسخگویی تعیین شده من است.";
    let answer = outOfScope;

    if (retrieved.relevant) {
      try {
        answer = (await callArvanAi(message, retrieved.chunks.join("\n\n---\n\n"))) || fallbackKnowledgeAnswer(retrieved.chunks);
      } catch (error) {
        console.error("Arvan AI error:", error.message);
        answer = fallbackKnowledgeAnswer(retrieved.chunks);
      }
      if (!answer || /خارج از حیطه/.test(answer) && retrieved.chunks.length) {
        answer = fallbackKnowledgeAnswer(retrieved.chunks);
      }
      answer = cleanBotAnswer(answer);
    }

    await db.query("INSERT INTO chat_messages (session_id, role, content) VALUES ($1, 'assistant', $2)", [session.id, answer]);
    return send(res, 200, { answer });
  }

  if (req.method === "GET" && url.pathname === "/api/auth/me") {
    const session = getUserSession(req);
    if (!session) return send(res, 200, { authenticated: false }, { "Cache-Control": "no-store" });
    const user = (await db.query(
      "SELECT id, first_name, last_name, bill_id, phone, is_active, created_at, last_login_at FROM users WHERE id = $1",
      [session.userId],
    )).rows[0];
    if (!user || !user.is_active) {
      return send(res, 200, { authenticated: false }, {
        "Cache-Control": "no-store",
        "Set-Cookie": clearUserSessionCookie(),
      });
    }
    return send(res, 200, { authenticated: true, user: publicUser(user) }, { "Cache-Control": "no-store" });
  }

  if (req.method === "POST" && url.pathname === "/api/auth/request-login") {
    const body = await readJson(req, 32_000);
    const phone = normalizeIranMobile(body.phone);
    if (!phone) return send(res, 422, { error: "شماره موبایل را به صورت 09xxxxxxxxx وارد کنید" });
    const user = (await db.query("SELECT id, is_active FROM users WHERE phone = $1", [phone])).rows[0];
    if (!user) return send(res, 404, { error: "حسابی با این شماره پیدا نشد؛ ابتدا عضو شوید" });
    if (!user.is_active) return send(res, 403, { error: "حساب کاربری شما غیرفعال است" });
    return send(res, 201, await createOtpChallenge(phone, "login"));
  }

  if (req.method === "POST" && url.pathname === "/api/auth/request-registration") {
    const body = await readJson(req, 32_000);
    const phone = normalizeIranMobile(body.phone);
    const firstName = String(body.firstName || "").trim().replace(/\s+/g, " ");
    const lastName = String(body.lastName || "").trim().replace(/\s+/g, " ");
    const billId = normalizeDigits(body.billId).replace(/\D/g, "");
    if (!phone) return send(res, 422, { error: "شماره موبایل را به صورت 09xxxxxxxxx وارد کنید" });
    if (firstName.length < 2 || firstName.length > 80 || lastName.length < 2 || lastName.length > 80) {
      return send(res, 422, { error: "نام و نام خانوادگی معتبر را وارد کنید" });
    }
    if (!/^\d{6,20}$/.test(billId)) {
      return send(res, 422, { error: "شماره قبض برق باید بین ۶ تا ۲۰ رقم باشد" });
    }
    const existing = (await db.query("SELECT is_active FROM users WHERE phone = $1", [phone])).rows[0];
    if (existing) {
      return send(res, existing.is_active ? 409 : 403, {
        error: existing.is_active ? "این شماره قبلاً عضو شده است؛ از بخش ورود استفاده کنید" : "حساب مرتبط با این شماره غیرفعال است",
      });
    }
    return send(res, 201, await createOtpChallenge(phone, "register", { firstName, lastName, billId }));
  }

  if (req.method === "POST" && url.pathname === "/api/auth/verify") {
    const body = await readJson(req, 32_000);
    const challengeId = String(body.challengeId || "").trim();
    const code = normalizeDigits(body.code).replace(/\D/g, "");
    if (!/^[a-f0-9]{36}$/.test(challengeId) || !/^\d{5}$/.test(code)) {
      return send(res, 422, { error: "کد پنج‌رقمی معتبر را وارد کنید" });
    }
    const challenge = (await db.query("SELECT * FROM otp_challenges WHERE public_id = $1", [challengeId])).rows[0];
    if (!challenge || challenge.consumed_at || new Date(challenge.expires_at).getTime() <= Date.now()) {
      return send(res, 410, { error: "کد منقضی شده است؛ کد جدیدی دریافت کنید" });
    }
    if (challenge.attempts >= challenge.max_attempts) {
      return send(res, 429, { error: "تعداد تلاش‌ها بیش از حد مجاز است؛ کد جدیدی دریافت کنید" });
    }
    if (!otpMatches(challenge.code_hash, challenge.public_id, challenge.phone, code)) {
      const attempts = Number(challenge.attempts) + 1;
      await db.query(
        "UPDATE otp_challenges SET attempts = $1, consumed_at = CASE WHEN $1 >= max_attempts THEN now() ELSE consumed_at END WHERE id = $2",
        [attempts, challenge.id],
      );
      return send(res, 422, { error: attempts >= challenge.max_attempts ? "کد غیرفعال شد؛ کد جدیدی دریافت کنید" : "کد واردشده صحیح نیست" });
    }

    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const consumed = await client.query(
        "UPDATE otp_challenges SET consumed_at = now(), payload = '{}'::jsonb WHERE id = $1 AND consumed_at IS NULL RETURNING id",
        [challenge.id],
      );
      if (!consumed.rowCount) throw Object.assign(new Error("این کد قبلاً استفاده شده است"), { status: 409 });

      let user;
      if (challenge.purpose === "register") {
        const payload = typeof challenge.payload === "string" ? JSON.parse(challenge.payload) : challenge.payload;
        user = (await client.query(`
          INSERT INTO users (first_name, last_name, bill_id, phone, last_login_at)
          VALUES ($1, $2, $3, $4, now())
          RETURNING id, first_name, last_name, bill_id, phone, is_active, created_at, last_login_at
        `, [payload.firstName, payload.lastName, payload.billId, challenge.phone])).rows[0];
      } else {
        user = (await client.query(`
          UPDATE users SET last_login_at = now(), updated_at = now()
          WHERE phone = $1 AND is_active = true
          RETURNING id, first_name, last_name, bill_id, phone, is_active, created_at, last_login_at
        `, [challenge.phone])).rows[0];
        if (!user) throw Object.assign(new Error("حساب کاربری فعال پیدا نشد"), { status: 403 });
      }
      await client.query("COMMIT");
      return send(res, 200, {
        authenticated: true,
        registered: challenge.purpose === "register",
        message: challenge.purpose === "register" ? "ثبت‌نام شما با موفقیت انجام شد" : "با موفقیت وارد شدید",
        user: publicUser(user),
      }, { "Set-Cookie": userSessionCookie(user.id) });
    } catch (error) {
      await client.query("ROLLBACK");
      if (error.code === "23505") throw Object.assign(new Error("این شماره قبلاً عضو شده است"), { status: 409 });
      throw error;
    } finally {
      client.release();
    }
  }

  if (req.method === "POST" && url.pathname === "/api/auth/logout") {
    return send(res, 200, { ok: true }, { "Set-Cookie": clearUserSessionCookie() });
  }

  if (req.method === "POST" && url.pathname === "/api/admin/login") {
    const body = await readJson(req);
    const admin = (await db.query("SELECT * FROM admins WHERE username = $1", [body.username || ""])).rows[0];
    if (!admin || hashPassword(body.password || "", admin.salt) !== admin.password_hash) {
      return send(res, 401, { error: "نام کاربری یا رمز عبور اشتباه است" });
    }
    const secure = COOKIE_SECURE ? "; Secure" : "";
    return send(res, 200, { ok: true }, {
      "Set-Cookie": `safba_session=${encodeURIComponent(createSession(admin.username))}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800${secure}`,
    });
  }

  if (req.method === "POST" && url.pathname === "/api/admin/logout") {
    const secure = COOKIE_SECURE ? "; Secure" : "";
    return send(res, 200, { ok: true }, { "Set-Cookie": `safba_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}` });
  }

  if (url.pathname.startsWith("/api/admin/")) {
    if (!getSession(req)) return send(res, 401, { error: "unauthorized" });

    if (req.method === "GET" && url.pathname === "/api/admin/consultations") {
      const rows = (await db.query("SELECT *, calculation_json::text AS calculation_json FROM consultations ORDER BY created_at DESC")).rows;
      return send(res, 200, rows.map((row) => ({ ...row, calculation: JSON.parse(row.calculation_json) })));
    }

    if (req.method === "GET" && url.pathname === "/api/admin/users") {
      const rows = (await db.query(`
        SELECT id, first_name, last_name, bill_id, phone, is_active, created_at, last_login_at
        FROM users
        ORDER BY created_at DESC, id DESC
      `)).rows;
      return send(res, 200, rows.map(publicUser), { "Cache-Control": "no-store" });
    }

    if (req.method === "PATCH" && /^\/api\/admin\/users\/\d+$/.test(url.pathname)) {
      const id = Number(url.pathname.split("/").pop());
      const body = await readJson(req, 16_000);
      if (typeof body.isActive !== "boolean") return send(res, 422, { error: "وضعیت کاربر نامعتبر است" });
      const row = (await db.query(`
        UPDATE users SET is_active = $1, updated_at = now()
        WHERE id = $2
        RETURNING id, first_name, last_name, bill_id, phone, is_active, created_at, last_login_at
      `, [body.isActive, id])).rows[0];
      if (!row) return send(res, 404, { error: "کاربر پیدا نشد" });
      return send(res, 200, publicUser(row));
    }

    if (req.method === "DELETE" && /^\/api\/admin\/users\/\d+$/.test(url.pathname)) {
      const id = Number(url.pathname.split("/").pop());
      const row = (await db.query("DELETE FROM users WHERE id = $1 RETURNING id", [id])).rows[0];
      if (!row) return send(res, 404, { error: "کاربر پیدا نشد" });
      return send(res, 200, { ok: true });
    }

    if (req.method === "GET" && url.pathname === "/api/admin/regulations") {
      const rows = (await db.query("SELECT id, title, description, original_name, mime_type, file_size, created_at FROM regulations ORDER BY created_at DESC, id DESC")).rows;
      return send(res, 200, rows.map(publicRegulation));
    }

    if (req.method === "POST" && url.pathname === "/api/admin/regulations") {
      const body = await readJson(req, 32_000_000);
      const title = String(body.title || "").trim();
      const description = String(body.description || "").trim();
      if (!title || !description || !body.fileName || !body.fileDataUrl) {
        return send(res, 422, { error: "نام، توضیحات و فایل الزامی هستند" });
      }
      if (title.length > 200 || description.length > 4000) {
        return send(res, 422, { error: "نام یا توضیحات طولانی‌تر از حد مجاز است" });
      }

      const file = await saveRegulationFile(body.fileDataUrl, body.fileName);
      try {
        const row = (await db.query(`
          INSERT INTO regulations (title, description, original_name, stored_name, mime_type, file_size)
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING id, title, description, original_name, mime_type, file_size, created_at
        `, [title, description, file.originalName, file.storedName, file.mimeType, file.fileSize])).rows[0];
        return send(res, 201, publicRegulation(row));
      } catch (error) {
        await clearRegulationFile(file.storedName);
        throw error;
      }
    }

    if (req.method === "DELETE" && /^\/api\/admin\/regulations\/\d+$/.test(url.pathname)) {
      const id = Number(url.pathname.split("/").pop());
      const row = (await db.query("DELETE FROM regulations WHERE id = $1 RETURNING stored_name", [id])).rows[0];
      if (!row) return send(res, 404, { error: "رکورد مورد نظر پیدا نشد" });
      await clearRegulationFile(row.stored_name);
      return send(res, 200, { ok: true });
    }

    if (req.method === "GET" && url.pathname === "/api/admin/chat-sessions") {
      const rows = (await db.query(`
        SELECT
          s.id,
          s.phone,
          s.created_at,
          COUNT(m.id) AS message_count,
          MAX(m.created_at) AS last_message_at
        FROM chat_sessions s
        LEFT JOIN chat_messages m ON m.session_id = s.id
        GROUP BY s.id
        ORDER BY COALESCE(MAX(m.created_at), s.created_at) DESC
      `)).rows;
      return send(res, 200, rows);
    }

    if (req.method === "GET" && /^\/api\/admin\/chat-sessions\/\d+\.txt$/.test(url.pathname)) {
      const id = Number(url.pathname.match(/(\d+)\.txt$/)?.[1]);
      const session = (await db.query("SELECT id, phone, created_at FROM chat_sessions WHERE id = $1", [id])).rows[0];
      if (!session) return sendText(res, 404, "not found");
      const messages = (await db.query("SELECT role, content, created_at FROM chat_messages WHERE session_id = $1 ORDER BY created_at ASC", [id])).rows;
      const lines = [
        `شماره موبایل: ${session.phone}`,
        `زمان شروع: ${new Date(session.created_at).toLocaleString("fa-IR")}`,
        "",
        ...messages.map((message) => {
          const role = message.role === "user" ? "کاربر" : "ربات";
          return `[${new Date(message.created_at).toLocaleString("fa-IR")}] ${role}:\n${message.content}`;
        }),
        "",
      ];
      return sendText(res, 200, lines.join("\n\n"), {
        "Content-Disposition": `attachment; filename="safba-chat-${session.phone}-${id}.txt"`,
      });
    }

    if (req.method === "PATCH" && url.pathname.startsWith("/api/admin/consultations/")) {
      const id = Number(url.pathname.split("/").pop());
      const body = await readJson(req);
      await db.query("UPDATE consultations SET status = COALESCE($1, status), note = COALESCE($2, note) WHERE id = $3", [body.status || null, body.note ?? null, id]);
      return send(res, 200, { ok: true });
    }

    if (req.method === "GET" && url.pathname === "/api/admin/settings") {
      return send(res, 200, await settings());
    }

    if (req.method === "PUT" && url.pathname === "/api/admin/settings") {
      const body = await readJson(req, 12_000_000);
      for (const key of Object.keys(defaultSettings)) {
        if (body[key] !== undefined) {
          await db.query("UPDATE settings SET value = $1, updated_at = now() WHERE key = $2", [String(body[key]), key]);
        }
      }
      const current = await settings();
      if (body.licenseImageDelete) {
        await clearUploadedImage(current.licenseImagePath);
        await db.query("UPDATE settings SET value = '', updated_at = now() WHERE key = 'licenseImagePath'");
      }
      if (body.licenseImageDataUrl) {
        await clearUploadedImage(current.licenseImagePath);
        const licenseImagePath = await saveBase64Image(body.licenseImageDataUrl);
        if (licenseImagePath) {
          await db.query("UPDATE settings SET value = $1, updated_at = now() WHERE key = 'licenseImagePath'", [licenseImagePath]);
        }
      }
      return send(res, 200, await settings());
    }
  }

  return send(res, 404, { error: "not_found" });
}

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".apk": "application/vnd.android.package-archive",
};

function safeStaticPath(root, requestPath) {
  const normalizedRoot = path.resolve(root);
  const fullPath = path.resolve(normalizedRoot, `.${decodeURIComponent(requestPath)}`);
  return fullPath.startsWith(normalizedRoot) ? fullPath : null;
}

async function serveFile(res, fullPath, extraHeaders = {}) {
  const body = await readFile(fullPath);
  res.writeHead(200, {
    "Content-Type": mime[path.extname(fullPath)] || "application/octet-stream",
    "Content-Length": body.length,
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  res.end(body);
}

async function serveStatic(req, res, url) {
  if (url.pathname.startsWith("/download/")) {
    const fullPath = safeStaticPath(__dirname, url.pathname);
    if (!fullPath) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    if (!existsSync(fullPath)) {
      res.writeHead(404);
      return res.end("Not found");
    }
    const filename = path.basename(fullPath);
    return await serveFile(res, fullPath, {
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    });
  }

  if (url.pathname.startsWith("/uploads/")) {
    const fullPath = safeStaticPath(path.join(__dirname, "data"), url.pathname);
    if (!fullPath) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    if (!existsSync(fullPath)) {
      res.writeHead(404);
      return res.end("Not found");
    }
    return await serveFile(res, fullPath);
  }

  if (url.pathname === "/admin") {
    res.writeHead(302, { Location: "/admin.html" });
    return res.end();
  }

  if (url.pathname === "/account") {
    res.writeHead(302, { Location: "/account.html" });
    return res.end();
  }

  if (["/account.html", "/account.js", "/account-styles.css"].includes(url.pathname)) {
    const fullPath = safeStaticPath(ACCOUNT_DIR, url.pathname);
    if (!fullPath) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    if (!existsSync(fullPath)) {
      res.writeHead(404);
      return res.end("Not found");
    }
    return await serveFile(res, fullPath, path.extname(fullPath) === ".html" ? { "Cache-Control": "no-store" } : {});
  }

  if (["/admin.html", "/admin.js", "/admin-styles.css"].includes(url.pathname)) {
    const fullPath = safeStaticPath(ADMIN_DIR, url.pathname);
    if (!fullPath) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    if (!existsSync(fullPath)) {
      res.writeHead(404);
      return res.end("Not found");
    }
    return await serveFile(res, fullPath);
  }

  if (url.pathname === "/new" || url.pathname === "/new/") {
    res.writeHead(302, { Location: "/new/index.html" });
    return res.end();
  }

  const requested = url.pathname === "/" ? "/index.html" : url.pathname;
  const fullPath = safeStaticPath(FRONTEND_DIR, requested);
  if (!fullPath) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  if (existsSync(fullPath)) {
    const isHtml = path.extname(fullPath) === ".html";
    return await serveFile(res, fullPath, isHtml ? { "Cache-Control": "no-store" } : {});
  }

  const spaIndex = path.join(FRONTEND_DIR, "index.html");
  if (!existsSync(spaIndex)) {
    res.writeHead(404);
    return res.end("Frontend build not found.");
  }
  return await serveFile(res, spaIndex, { "Cache-Control": "no-store" });
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);
    return await serveStatic(req, res, url);
  } catch (error) {
    console.error(error);
    return send(res, error.status || 500, { error: error.message || "server_error" });
  }
}).listen(PORT, HOST, () => {
  console.log(`Safba platform is running on http://${HOST}:${PORT}`);
});
