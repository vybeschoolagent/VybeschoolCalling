// Sign-in for the dashboard. No database: users and password hashes live in settings.
//
//   DASHBOARD_USERS=client@acme.com:scrypt$...,owner@acme.com:scrypt$...   (clients: view only)
//   ADMIN_USERS=you@vybeschool.com:scrypt$...                               (you: also sees Connection page)
//   SESSION_SECRET=<long random string>
//
// Make a hash with:  node scripts/hash-password.js
// Sessions are signed cookies, so they also work on serverless hosts (Vercel).
// Removing a user or changing their password signs them out everywhere.

const crypto = require("crypto");

const SESSION_DAYS = 7;
const COOKIE = "vy_session";

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 32);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

function checkPassword(password, stored) {
  const [kind, salt, hash] = String(stored || "").split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64");
  const got = crypto.scryptSync(String(password), Buffer.from(salt, "base64"), want.length);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

function parseUsers(value, role) {
  const out = new Map();
  for (const item of String(value || "").split(",")) {
    const i = item.indexOf(":");
    if (i < 1) continue;
    const email = item.slice(0, i).trim().toLowerCase();
    const hash = item.slice(i + 1).trim();
    if (email && hash.startsWith("scrypt$")) out.set(email, { email, hash, role });
  }
  return out;
}

const b64u = (buf) => Buffer.from(buf).toString("base64url");
const fingerprint = (hash) => crypto.createHash("sha256").update(hash).digest("base64url").slice(0, 10);
// Used when the email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY = hashPassword(crypto.randomBytes(8).toString("hex"));

function createAuth(env) {
  const users = new Map([...parseUsers(env("DASHBOARD_USERS"), "client"), ...parseUsers(env("ADMIN_USERS"), "admin")]);
  const enabled = users.size > 0;
  const secretFromEnv = env("SESSION_SECRET");
  // Without SESSION_SECRET sessions still work, but everyone is signed out on each restart.
  const secret = secretFromEnv || crypto.randomBytes(32).toString("hex");
  const failures = new Map(); // ip -> [timestamps]

  const sign = (data) => b64u(crypto.createHmac("sha256", secret).update(data).digest());

  function cookies(req) {
    const out = {};
    for (const part of String(req.headers.cookie || "").split(";")) {
      const i = part.indexOf("=");
      if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    }
    return out;
  }

  // Returns { email, role } or null.
  function userFrom(req) {
    if (!enabled) return null;
    const raw = cookies(req)[COOKIE];
    if (!raw || !raw.includes(".")) return null;
    const [data, sig] = raw.split(".");
    const expected = sign(data);
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    let p;
    try { p = JSON.parse(Buffer.from(data, "base64url").toString("utf8")); } catch { return null; }
    if (!p || p.x < Date.now()) return null;
    const u = users.get(p.e);
    if (!u || fingerprint(u.hash) !== p.h) return null; // user removed or password changed
    return { email: u.email, role: u.role };
  }

  const isHttps = (req) => String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https" || !!req.socket?.encrypted;

  function sessionCookie(req, user) {
    const data = b64u(JSON.stringify({ e: user.email, h: fingerprint(user.hash), x: Date.now() + SESSION_DAYS * 86400000 }));
    return `${COOKIE}=${data}.${sign(data)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${isHttps(req) ? "; Secure" : ""}`;
  }
  const clearCookie = (req) => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps(req) ? "; Secure" : ""}`;

  const ipOf = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "?";

  // Returns { ok, user, retryAfter }.
  function login(req, email, password) {
    const ip = ipOf(req);
    const now = Date.now();
    const recent = (failures.get(ip) || []).filter((t) => t > now - 15 * 60000);
    if (recent.length >= 10) return { ok: false, retryAfter: Math.ceil((recent[0] + 15 * 60000 - now) / 1000) };
    const u = users.get(String(email || "").trim().toLowerCase());
    const good = checkPassword(password, u ? u.hash : DUMMY) && !!u;
    if (!good) { recent.push(now); failures.set(ip, recent); return { ok: false }; }
    failures.delete(ip);
    return { ok: true, user: u };
  }

  return { enabled, hasSecret: !!secretFromEnv, userCount: users.size, userFrom, login, sessionCookie, clearCookie };
}

module.exports = { createAuth, hashPassword };
