// Local server for the Vybeschool client dashboard. All logic lives in lib/handler.js.
const http = require("http");
const { handler, CFG, AUTH } = require("./lib/handler");

const PORT = Number(process.env.PORT || 5173);

http.createServer((req, res) => {
  handler(req, res).catch((e) => {
    console.error(e);
    if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { message: "Server error" } }));
  });
}).listen(PORT, () => {
  console.log(`Dashboard running at http://localhost:${PORT}`);
  console.log(CFG.apiKey ? "API key loaded." : "WARNING: OUTPERO_API_KEY is not set in .env");
  console.log(`Refresh: every ${CFG.refreshSeconds}s (shared by all viewers). Client mode: ${CFG.clientMode ? "on" : "off"}.`);
  if (AUTH.enabled) console.log(`Sign-in: on (${AUTH.userCount} user${AUTH.userCount === 1 ? "" : "s"}).${AUTH.hasSecret ? "" : " Set SESSION_SECRET so people stay signed in after a restart."}`);
  else console.log("Sign-in: OFF. Anyone with the link can see the data. Add DASHBOARD_USERS / ADMIN_USERS before sharing it.");
  console.log(CFG.webhookSecret ? "Webhooks: on (POST /api/webhooks/voice)" : "Webhooks: off (set WEBHOOK_SECRET to turn on)");
});
