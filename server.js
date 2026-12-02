// Vybeschool Voice Dashboard — local server.
// Serves the dashboard from ./public and proxies a small set of READ-ONLY
// requests to the voice backend, so the API key never reaches the browser.
// No dependencies: Node 18+ (built-in fetch).

const http = require("http");
const fs = require("fs");
const path = require("path");

// --- tiny .env loader -------------------------------------------------------
// .env.development.local holds the project's Vercel/v0 environment variables;
// .env is an optional local override. Real process env always wins.
for (const file of [".env.development.local", ".env"]) {
  const envPath = path.join(__dirname, file);
  if (!fs.existsSync(envPath)) continue;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || m[1] in process.env) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

const API_KEY = process.env.OUTPERO_API_KEY || "";
const API_BASE = (process.env.OUTPERO_API_BASE || "https://api.outpero.com/v1").replace(/\/$/, "");
const PORT = Number(process.env.PORT || 5173);
const PUBLIC = path.join(__dirname, "public");

// Only these GET routes are forwarded. Nothing that places calls or spends credits.
const ALLOWED = [
  /^\/me$/,
  /^\/balance$/,
  /^\/calls$/,
  /^\/calls\/[A-Za-z0-9_-]+$/,
  /^\/employees$/,
  /^\/employees\/[A-Za-z0-9_-]+$/,
  /^\/leads$/,
  /^\/leads\/[A-Za-z0-9_-]+$/,
  /^\/campaigns$/,
  /^\/campaigns\/[A-Za-z0-9_-]+$/,
  /^\/events$/,
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function proxy(req, res, url) {
  const route = url.pathname.replace(/^\/api/, "") || "/";
  if (req.method !== "GET") return send(res, 405, { error: { message: "Read-only demo" } });
  if (!ALLOWED.some((r) => r.test(route))) return send(res, 404, { error: { message: "Route not exposed" } });
  if (!API_KEY) return send(res, 500, { error: { message: "OUTPERO_API_KEY missing in .env" } });
  try {
    const upstream = await fetch(API_BASE + route + url.search, {
      headers: { Authorization: `Bearer ${API_KEY}`, Accept: "application/json" },
    });
    const text = await upstream.text();
    send(res, upstream.status, text);
  } catch (e) {
    send(res, 502, { error: { message: "Voice backend unreachable: " + e.message } });
  }
}

function serveStatic(res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === "/") p = "/index.html";
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) return send(res, 403, "Forbidden", "text/plain");
  fs.readFile(file, (err, data) => {
    if (err) {
      // SPA fallback
      return fs.readFile(path.join(PUBLIC, "index.html"), (e2, html) =>
        e2 ? send(res, 404, "Not found", "text/plain") : send(res, 200, html, MIME[".html"])
      );
    }
    send(res, 200, data, MIME[path.extname(file)] || "application/octet-stream");
  });
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith("/api/")) return proxy(req, res, url);
    serveStatic(res, url);
  })
  .listen(PORT, () => {
    console.log(`Vybeschool dashboard running at http://localhost:${PORT}`);
    console.log(API_KEY ? "Voice API key loaded." : "WARNING: no API key in .env");
  });
