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

async function settings() {
  const rows = (await db.query("SELECT key, value FROM settings")).rows;
  return Object.fromEntries(rows.map((row) => {
    const numericKeys = new Set(["marketRateNormal", "marketRatePeak", "marketRateLow"]);
    return [row.key, numericKeys.has(row.key) ? Number(row.value) : row.value];
  }));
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

async function clearUploadedImage(publicPath) {
  if (!publicPath || typeof publicPath !== "string" || !publicPath.startsWith("/uploads/")) return;
  const fileName = path.basename(publicPath);
  const fullPath = path.resolve(UPLOAD_DIR, fileName);
  if (!fullPath.startsWith(path.resolve(UPLOAD_DIR))) return;
  await rm(fullPath, { force: true });
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/settings") {
    return send(res, 200, await settings());
  }

  if (req.method === "POST" && url.pathname === "/api/calculate") {
    const body = await readJson(req);
    return send(res, 200, calculate(body, await settings()));
  }

  if (req.method === "POST" && url.pathname === "/api/consultations") {
    const body = await readJson(req);
    const isBlank = (value) => value === undefined || value === null || String(value).trim() === "";
    const isContactRequest = body.source === "contact";
    const isSolarRequest = body.source === "solar";

    if (isSolarRequest) {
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

    const normalized = {
      ...body,
      currentTotalRial: Number(body.currentTotalRial || 0),
      effectiveRate: Number(body.effectiveRate || 0),
      subscriberType: body.subscriberType || (isSolarRequest ? "solar" : isContactRequest ? "consultation" : "industrial"),
      voltage: body.voltage || (isContactRequest || isSolarRequest ? "unknown" : "med"),
    };
    const result = calculate(normalized, await settings());
    const billImagePath = await saveBase64Image(body.billImageDataUrl);
    const note = [
      isContactRequest ? "درخواست مشاوره از صفحه تماس با ما" : "",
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
