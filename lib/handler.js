// Vybeschool client dashboard — request handler (shared by the local server and Vercel).
//
// What it does
//  - Serves the dashboard (./public).
//  - Talks to the voice API with the client's key, server-side only (the API refuses browsers).
//  - READ-ONLY: no route here can place calls, change campaigns or edit anything.
//  - Keeps ONE shared snapshot of the account, refreshed at most every REFRESH_SECONDS,
//    so any number of open tabs costs the same few API requests (limit: 120 reads/min per key).
//  - Optionally receives signed webhooks; each event triggers an immediate refresh.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// ---------------------------------------------------------------- config
// Real environment variables win, then .env (your local overrides),
// then .env.development.local (what `vercel env pull` / v0 writes).
function loadEnvFile() {
  for (const file of [".env", ".env.development.local"]) {
    const envPath = path.join(__dirname, "..", file);
    if (!fs.existsSync(envPath)) continue;
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!m || m[1] in process.env) continue;
      process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
}
loadEnvFile();

const env = (k, d = "") => (process.env[k] ?? d).toString().trim();
const CFG = {
  apiKey: env("OUTPERO_API_KEY"),
  apiBase: env("OUTPERO_API_BASE", "https://api.outpero.com/v1").replace(/\/$/, ""),
  webhookSecret: env("WEBHOOK_SECRET") || env("OUTPERO_WEBHOOK_SECRET"),
  refreshSeconds: Math.max(15, Number(env("REFRESH_SECONDS", "30")) || 30),
  fullRefreshSeconds: Math.max(60, Number(env("FULL_REFRESH_SECONDS", "120")) || 120),
  maxLeadPages: Math.min(50, Math.max(1, Number(env("MAX_LEAD_PAGES", "10")) || 10)),
  clientMode: env("CLIENT_MODE").toLowerCase() === "true",
  brandName: env("BRAND_NAME", "Vybeschool"),
  brandTagline: env("BRAND_TAGLINE", "AI Voice Desk"),
  brandLogo: /^(https:\/\/|\/)[^"'<>\s]+$/.test(env("BRAND_LOGO")) ? env("BRAND_LOGO") : "/logo.svg",
  brandColor: /^#[0-9a-f]{6}$/i.test(env("BRAND_COLOR")) ? env("BRAND_COLOR") : "",
  poweredBy: env("POWERED_BY"),
  priceStandard: Number(env("PRICE_STANDARD_PER_MIN")) || null,
  pricePremium: Number(env("PRICE_PREMIUM_PER_MIN")) || null,
  managerName: env("MANAGER_NAME"),
  managerEmail: env("MANAGER_EMAIL"),
  managerPhone: env("MANAGER_PHONE"),
  agentRequestWebhook: env("AGENT_REQUEST_WEBHOOK"),
  onVercel: !!process.env.VERCEL,
  allowPublic: env("ALLOW_PUBLIC").toLowerCase() === "true",
};
const { createAuth } = require("./auth");
const AUTH = createAuth(env);
// Safety: a hosted dashboard without sign-in would show the client's calls to anyone with the link.
// On Vercel it stays locked until DASHBOARD_USERS / ADMIN_USERS are set (or ALLOW_PUBLIC=true).
const LOCKED = CFG.onVercel && !AUTH.enabled && !CFG.allowPublic;
const PUBLIC = path.join(__dirname, "..", "public");
const DATA_DIR = path.join(__dirname, "..", "data");
// Optional call scripts you write for clients to read: agents/<agent-id>.md or agents/<agent-name>.md
const AGENTS_DIR = path.join(__dirname, "..", "agents");

// ---------------------------------------------------------------- upstream client
const stats = { requests: [], errors: 0, rate: null, lastError: null };
function track(status, headers) {
  const now = Date.now();
  stats.requests.push(now);
  while (stats.requests.length && stats.requests[0] < now - 60000) stats.requests.shift();
  if (status >= 400) stats.errors++;
  const lim = headers?.get?.("x-ratelimit-limit");
  if (lim) stats.rate = { limit: +lim, remaining: +headers.get("x-ratelimit-remaining"), reset: +headers.get("x-ratelimit-reset") };
}

class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || `HTTP ${status}`);
    this.status = status;
    this.code = body?.error?.code;
  }
}

async function upstream(route) {
  if (!CFG.apiKey) throw new ApiError(500, { error: { message: "OUTPERO_API_KEY is not set", code: "missing_key" } });
  const res = await fetch(CFG.apiBase + route, { headers: { Authorization: `Bearer ${CFG.apiKey}`, Accept: "application/json" } });
  track(res.status, res.headers);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    stats.lastError = { at: new Date().toISOString(), status: res.status, message: body?.error?.message || "" };
    throw new ApiError(res.status, body);
  }
  return body;
}

async function listAll(route, maxPages) {
  let out = [];
  let after = null;
  for (let i = 0; i < maxPages; i++) {
    const sep = route.includes("?") ? "&" : "?";
    const page = await upstream(`${route}${sep}limit=100${after ? "&starting_after=" + encodeURIComponent(after) : ""}`);
    out = out.concat(page.data || []);
    if (!page.has_more || !page.next_starting_after) break;
    after = page.next_starting_after;
  }
  return out;
}

// ---------------------------------------------------------------- shared snapshot
const snap = {
  data: null, // { me, balance, employees, numbers, campaigns, dnc, leads, calls, inbound }
  fetchedAt: 0,
  fullAt: 0,
  leadsById: new Map(),
  newestLeadAt: null,
  inflight: null,
  stale: false,
  error: null,
  version: 0,
  lastWebhook: null,
};

const byNewest = (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0);
// Request at most this far back when catching up on new leads (results can land a little late).
const LEAD_OVERLAP_MS = 15 * 60 * 1000;

async function refresh() {
  const now = Date.now();
  const full = !snap.data || now - snap.fullAt > CFG.fullRefreshSeconds * 1000;
  const d = snap.data ? { ...snap.data } : {};

  // Every refresh: newest leads (incremental), calls, incoming calls, balance.
  let leadRoute = "/leads";
  let leadPages = CFG.maxLeadPages;
  if (snap.newestLeadAt) {
    const since = new Date(new Date(snap.newestLeadAt).getTime() - LEAD_OVERLAP_MS).toISOString();
    leadRoute = `/leads?created_after=${encodeURIComponent(since)}`;
    leadPages = 3;
  }
  const tasks = {
    leads: listAll(leadRoute, leadPages),
    calls: listAll("/calls", 2),
    inbound: listAll("/inbound-calls", 2),
    balance: upstream("/balance"),
  };
  // Slower-changing things: every FULL_REFRESH_SECONDS.
  if (full) {
    Object.assign(tasks, {
      me: upstream("/me"),
      employees: listAll("/employees", 3),
      numbers: listAll("/phone-numbers", 2),
      campaigns: listAll("/campaigns", 3),
      dnc: listAll("/dnc", 5),
    });
  }
  const keys = Object.keys(tasks);
  const results = await Promise.allSettled(keys.map((k) => tasks[k]));
  const failed = [];
  results.forEach((r, i) => {
    const k = keys[i];
    if (r.status === "fulfilled") {
      if (k === "leads") for (const l of r.value) snap.leadsById.set(l.id, l);
      else d[k] = r.value;
    } else {
      failed.push(`${k}: ${r.reason?.message || r.reason}`);
      if (!(k in d)) d[k] = k === "balance" || k === "me" ? null : [];
    }
  });
  // /me failing usually means a bad key: surface it.
  if (results[keys.indexOf("me")]?.status === "rejected" && !snap.data) {
    throw results[keys.indexOf("me")].reason;
  }
  d.leads = [...snap.leadsById.values()].sort(byNewest);
  if (d.leads.length) snap.newestLeadAt = d.leads[0].created_at;
  snap.data = d;
  snap.fetchedAt = Date.now();
  if (full) snap.fullAt = snap.fetchedAt;
  snap.stale = false;
  snap.error = failed.length ? failed.join("; ") : null;
  snap.version++;
  notifyStreams();
}

async function getSnapshot(force) {
  const age = Date.now() - snap.fetchedAt;
  if (snap.data && !snap.stale && !force && age < CFG.refreshSeconds * 1000) return snap;
  if (!snap.inflight) {
    snap.inflight = refresh()
      .catch((e) => { snap.error = e.message; if (!snap.data) throw e; })
      .finally(() => { snap.inflight = null; });
  }
  try { await snap.inflight; } catch (e) { if (!snap.data) throw e; }
  return snap;
}

// Single-object reads (transcripts, recordings) — cached briefly; recording links last 1 hour.
const detailCache = new Map();
async function getDetail(route) {
  const hit = detailCache.get(route);
  if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.body;
  const body = await upstream(route);
  detailCache.set(route, { at: Date.now(), body });
  if (detailCache.size > 300) detailCache.delete(detailCache.keys().next().value);
  return body;
}

// ---------------------------------------------------------------- live updates (server-sent events)
const streams = new Set();
function notifyStreams() {
  for (const res of streams) {
    try { res.write(`event: update\ndata: ${snap.version}\n\n`); } catch { streams.delete(res); }
  }
}

// ---------------------------------------------------------------- webhooks
function verifySignature(raw, ts, sig) {
  if (!CFG.webhookSecret || !ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", CFG.webhookSecret).update(ts + ".").update(raw).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(sig));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const seenEvents = new Set();
function onWebhookEvent(evt) {
  if (!evt?.id || seenEvents.has(evt.id)) return;
  seenEvents.add(evt.id);
  if (seenEvents.size > 2000) seenEvents.delete(seenEvents.values().next().value);
  snap.lastWebhook = { at: new Date().toISOString(), type: evt.type, test: !!evt.test };
  if (evt.test) return;
  // A lead in the event can be merged straight away; everything else triggers a refresh.
  const lead = evt.data?.lead;
  if (lead?.id && snap.data) {
    snap.leadsById.set(lead.id, lead);
    snap.data.leads = [...snap.leadsById.values()].sort(byNewest);
  }
  if (evt.type === "campaign.status_changed") snap.fullAt = 0;
  snap.stale = true;
  getSnapshot(true).catch(() => {});
}

// ---------------------------------------------------------------- agent requests
async function saveAgentRequest(body) {
  const clean = {};
  for (const k of ["job", "agent_name", "language", "instructions", "capture", "contact_name", "contact_phone", "notes"]) {
    if (body[k] != null) clean[k] = String(body[k]).slice(0, 4000);
  }
  if (!clean.instructions) throw new ApiError(400, { error: { message: "Please describe what the agent should do." } });
  const entry = { ...clean, business: snap.data?.me?.account?.business_name || CFG.brandName, received_at: new Date().toISOString() };
  let delivered = false;
  if (CFG.agentRequestWebhook) {
    try {
      const r = await fetch(CFG.agentRequestWebhook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(entry), signal: AbortSignal.timeout(8000) });
      delivered = r.ok;
    } catch {}
  }
  // Always keep a local copy too (shown on the Connection page). Hosts like Vercel can't write files,
  // so there it only works through AGENT_REQUEST_WEBHOOK.
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.appendFileSync(path.join(DATA_DIR, "agent-requests.jsonl"), JSON.stringify({ ...entry, forwarded: delivered }) + "\n");
  } catch (e) {
    if (!delivered) throw new ApiError(503, { error: { message: "Couldn't save the request. Please contact your account manager directly." } });
  }
  return { ok: true };
}

function readAgentRequests() {
  try {
    return fs.readFileSync(path.join(DATA_DIR, "agent-requests.jsonl"), "utf8").split("\n").filter(Boolean)
      .map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean).reverse();
  } catch { return []; }
}

// ---------------------------------------------------------------- agent scripts (optional files)
const slug = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function agentScript(id) {
  const emp = (snap.data?.employees || []).find((e) => e.id === id);
  for (const name of [id, emp && slug(emp.name)].filter(Boolean)) {
    const file = path.join(AGENTS_DIR, name + ".md");
    if (!file.startsWith(AGENTS_DIR)) continue;
    try { const st = fs.statSync(file); return { markdown: fs.readFileSync(file, "utf8").slice(0, 100000), updated_at: st.mtime.toISOString() }; } catch {}
  }
  return null;
}

// ---------------------------------------------------------------- http helpers
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json" };

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
const sendErr = (res, e) => send(res, e.status && e.status < 600 ? e.status : 502, { error: { message: e.message, code: e.code || null } });

function readRaw(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > limit) { reject(new Error("Body too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  return !origin || origin === `http://${req.headers.host}` || origin === `https://${req.headers.host}`;
}

// Admin = you. With sign-in on, only ADMIN_USERS; without it, anyone unless CLIENT_MODE=true.
function isAdmin(user) { return AUTH.enabled ? user?.role === "admin" : !CFG.clientMode; }

function publicConfig(user) {
  return {
    clientMode: CFG.clientMode,
    admin: isAdmin(user),
    user: user ? { email: user.email, role: user.role } : null,
    authEnabled: AUTH.enabled,
    brandName: CFG.brandName,
    refreshSeconds: CFG.refreshSeconds,
    prices: CFG.priceStandard || CFG.pricePremium ? { Standard: CFG.priceStandard, Premium: CFG.pricePremium } : null,
    manager: CFG.managerName || CFG.managerEmail || CFG.managerPhone ? { name: CFG.managerName, email: CFG.managerEmail, phone: CFG.managerPhone } : null,
    webhooksEnabled: !!CFG.webhookSecret,
  };
}

const ID = /^[A-Za-z0-9_-]{1,100}$/;

// ---------------------------------------------------------------- router
async function handleApi(req, res, url) {
  const p = url.pathname.replace(/^\/api/, "");
  const parts = p.split("/").filter(Boolean);

  if (req.method === "POST" && p === "/login") {
    if (!sameOrigin(req)) return send(res, 403, { error: { message: "Cross-site request refused" } });
    if (!AUTH.enabled) return send(res, 200, { ok: true });
    let body = {};
    try { body = JSON.parse((await readRaw(req, 8 * 1024)).toString("utf8") || "{}"); } catch {}
    const r = AUTH.login(req, body.email, body.password);
    if (r.retryAfter) return send(res, 429, { error: { message: `Too many tries. Please wait ${Math.ceil(r.retryAfter / 60)} min.` } });
    if (!r.ok) return send(res, 401, { error: { message: "Wrong email or password." } });
    res.setHeader("Set-Cookie", AUTH.sessionCookie(req, r.user));
    return send(res, 200, { ok: true });
  }
  if (req.method === "POST" && p === "/logout") {
    res.setHeader("Set-Cookie", AUTH.clearCookie(req));
    return send(res, 200, { ok: true });
  }

  // Webhooks are signed by the voice platform; everything else needs a signed-in user (when sign-in is on).
  const user = AUTH.userFrom(req);
  const isWebhook = req.method === "POST" && p === "/webhooks/voice";
  if (AUTH.enabled && !user && !isWebhook) return send(res, 401, { error: { message: "Please sign in", code: "signed_out" } });
  const admin = isAdmin(user);

  if (req.method === "GET" && p === "/config") return send(res, 200, publicConfig(user));

  if (req.method === "GET" && p === "/snapshot") {
    try {
      const s = await getSnapshot(url.searchParams.get("force") === "1" && admin);
      return send(res, 200, { version: s.version, fetched_at: new Date(s.fetchedAt).toISOString(), warning: s.error, data: s.data });
    } catch (e) { return sendErr(res, e); }
  }

  if (req.method === "GET" && p === "/stream") {
    // Serverless functions can't hold connections open cheaply; 204 tells the browser to stop and just poll.
    if (CFG.onVercel) { res.writeHead(204); return res.end(); }
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
    res.write(`event: hello\ndata: ${snap.version}\n\n`);
    streams.add(res);
    const ping = setInterval(() => { try { res.write(": ping\n\n"); } catch {} }, 25000);
    req.on("close", () => { clearInterval(ping); streams.delete(res); });
    return;
  }

  // Detail reads: /leads/:id, /calls/:id, /campaigns/:id/contacts
  if (req.method === "GET" && ["leads", "calls", "inbound-calls"].includes(parts[0]) && parts.length === 2 && ID.test(parts[1])) {
    try { return send(res, 200, await getDetail(`/${parts[0]}/${parts[1]}`)); } catch (e) { return sendErr(res, e); }
  }
  if (req.method === "GET" && parts[0] === "campaigns" && parts.length === 3 && ID.test(parts[1]) && parts[2] === "contacts") {
    try { return send(res, 200, { data: await listAll(`/campaigns/${parts[1]}/contacts`, 5) }); } catch (e) { return sendErr(res, e); }
  }

  if (req.method === "GET" && parts[0] === "agents" && parts.length === 3 && ID.test(parts[1]) && parts[2] === "script") {
    const sc = agentScript(parts[1]);
    return sc ? send(res, 200, sc) : send(res, 404, { error: { message: "No script shared for this agent" } });
  }

  if (req.method === "GET" && p === "/agent-requests") {
    if (!admin) return send(res, 404, { error: { message: "Not found" } });
    return send(res, 200, { data: readAgentRequests(), webhook: !!CFG.agentRequestWebhook });
  }

  if (req.method === "GET" && p === "/status") {
    if (!admin) return send(res, 404, { error: { message: "Not found" } });
    return send(res, 200, {
      key_loaded: !!CFG.apiKey,
      requests_last_minute: stats.requests.length,
      errors_since_start: stats.errors,
      rate_limit: stats.rate,
      last_error: stats.lastError,
      snapshot: { version: snap.version, fetched_at: snap.fetchedAt ? new Date(snap.fetchedAt).toISOString() : null, warning: snap.error, leads_cached: snap.leadsById.size },
      refresh_seconds: CFG.refreshSeconds,
      webhooks: { enabled: !!CFG.webhookSecret, last: snap.lastWebhook },
      viewers_live: streams.size,
    });
  }

  if (req.method === "POST" && p === "/webhooks/voice") {
    const raw = await readRaw(req).catch(() => null);
    if (!raw) return send(res, 400, { error: { message: "Bad body" } });
    if (!verifySignature(raw, req.headers["x-outpero-timestamp"], req.headers["x-outpero-signature"])) {
      return send(res, 400, { error: { message: "Invalid signature" } });
    }
    let evt = null;
    try { evt = JSON.parse(raw.toString("utf8")); } catch { return send(res, 400, { error: { message: "Bad JSON" } }); }
    send(res, 200, { received: true }); // answer fast, then work
    onWebhookEvent(evt);
    return;
  }

  if (req.method === "POST" && p === "/agent-requests") {
    if (!sameOrigin(req)) return send(res, 403, { error: { message: "Cross-site request refused" } });
    try {
      const raw = await readRaw(req, 32 * 1024);
      return send(res, 201, await saveAgentRequest(JSON.parse(raw.toString("utf8") || "{}")));
    } catch (e) { return sendErr(res, e.status ? e : Object.assign(e, { status: 400 })); }
  }

  return send(res, 404, { error: { message: "Not found" } });
}

const escHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function brandCss() {
  const c = CFG.brandColor;
  if (!c) return "";
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6;
  return `:root,[data-theme="dark"]{--brand:${c};--brand-2:${c};--brand-soft:color-mix(in srgb,${c} 14%,transparent)}
:root{--brand-ink:color-mix(in srgb,${c} 70%,black)}[data-theme="dark"]{--brand-ink:color-mix(in srgb,${c} 65%,white)}
.btn.primary{background:${c};color:${light ? "#111" : "#fff"}}`;
}

// index.html and login.html carry {{BRAND_*}} placeholders, filled here so the name and logo show without a flash.
function renderPage(file) {
  const html = fs.readFileSync(path.join(PUBLIC, file), "utf8");
  const name = CFG.brandName;
  const nameHtml = name.toLowerCase() === "vybeschool" ? "Vybe<span>school</span>" : escHtml(name);
  const vals = {
    BRAND_TITLE: escHtml(`${name} — ${CFG.brandTagline}`), BRAND_NAME: escHtml(name), BRAND_NAME_HTML: nameHtml,
    BRAND_TAGLINE: escHtml(CFG.brandTagline), BRAND_LOGO: escHtml(CFG.brandLogo), BRAND_INITIAL: escHtml(name.trim()[0]?.toUpperCase() || "?"),
    BRAND_CSS: brandCss(), POWERED_BY: CFG.poweredBy ? `Powered by ${escHtml(CFG.poweredBy)}` : "",
  };
  return html.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vals ? vals[k] : m));
}

function redirect(res, to) { res.writeHead(302, { Location: to, "Cache-Control": "no-store" }); res.end(); }

function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  const signedIn = !AUTH.enabled || !!AUTH.userFrom(req);
  if (p === "/login" || p === "/login.html") {
    if (!AUTH.enabled || signedIn) return redirect(res, "/");
    return send(res, 200, renderPage("login.html"), MIME[".html"]);
  }
  const isPage = p === "/" || p === "/index.html" || !path.extname(p);
  if (isPage) {
    if (!signedIn) return redirect(res, "/login");
    return send(res, 200, renderPage("index.html"), MIME[".html"]);
  }
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) return send(res, 403, "Forbidden", "text/plain");
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, "Not found", "text/plain");
    send(res, 200, data, MIME[path.extname(file)] || "application/octet-stream");
  });
}

async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (LOCKED && !(req.method === "POST" && url.pathname === "/api/webhooks/voice")) {
    const msg = "This dashboard isn't set up yet: sign-in users haven't been added.";
    if (url.pathname.startsWith("/api/")) return send(res, 503, { error: { message: msg, code: "signin_not_set_up" } });
    if (path.extname(url.pathname)) return send(res, 404, "Not found", "text/plain");
    return send(res, 503, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(CFG.brandName)}</title><body style="font-family:system-ui,sans-serif;background:#0f1115;color:#e6e8eb;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px"><div style="max-width:420px;text-align:center"><h1 style="font-size:20px">${escHtml(CFG.brandName)}</h1><p style="color:#9aa3ad">${msg}</p></div></body>`, MIME[".html"]);
  }
  if (url.pathname.startsWith("/api/")) return handleApi(req, res, url);
  return serveStatic(req, res, url);
}

module.exports = { handler, CFG, AUTH };
