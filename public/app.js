/* Vybeschool client dashboard — view-only.
   Data: GET /api/snapshot (one shared, cached copy of the account from the voice API).
   Agents are built by the account manager; they appear here automatically. */
(function () {
  "use strict";

  // ================================================================ helpers
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtInt = (n) => Math.round(n || 0).toLocaleString("en-IN");
  const fmtCred = (n) => (+n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "—");
  const dur = (s) => { s = Math.round(s || 0); if (!s) return "—"; const m = Math.floor(s / 60); return m ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`; };
  const initials = (n) => String(n || "?").split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "?";
  const fmtPhone = (p) => { const m = String(p || "").match(/^\+91(\d{5})(\d{5})$/); return m ? `+91 ${m[1]} ${m[2]}` : p || "Number withheld"; };
  const ago = (iso) => {
    if (!iso) return "—";
    const d = (Date.now() - new Date(iso)) / 1000;
    if (d < 0) return "in " + until(iso);
    if (d < 60) return "just now";
    if (d < 3600) return Math.floor(d / 60) + " min ago";
    if (d < 86400) return Math.floor(d / 3600) + " h ago";
    if (d < 172800) return "yesterday";
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  };
  const until = (iso) => { const m = Math.round((new Date(iso) - Date.now()) / 60000); return m < 60 ? `${Math.max(1, m)} min` : `${Math.round(m / 60)} h`; };
  const when = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—");
  const sameDay = (iso, d = new Date()) => iso && new Date(iso).toDateString() === d.toDateString();
  const within = (iso, days) => iso && Date.now() - new Date(iso) <= days * 86400000;
  const store = {
    get(k, d) { try { const v = localStorage.getItem("vy_" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("vy_" + k, JSON.stringify(v)); } catch {} },
  };
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 2800);
  }
  const LANG = { "te-IN": "Telugu", "hi-IN": "Hindi", "en-IN": "English", "ta-IN": "Tamil", "kn-IN": "Kannada", "ml-IN": "Malayalam", "mr-IN": "Marathi" };
  const langName = (l) => LANG[l] || l || "—";
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const daysText = (d) => (!d || !d.length || d.length === 7 ? "every day" : d.map((x) => DAYS[x]).join(", "));

  // ================================================================ icons
  const P = {
    home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    leads: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7.5 17.5a5 5 0 0 1 9 0"/>',
    chat: '<path d="M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M17 9h3a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1v3l-4-3h-3"/>',
    chart: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>',
    megaphone: '<path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1zM17 8a5 5 0 0 1 0 8"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    phoneIn: '<path d="M16 2v6h6M22 2l-6 6"/><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
    coins: '<circle cx="9" cy="9" r="6"/><path d="M15.5 9.5A6 6 0 1 1 9.5 15.5M9 6.5v5M7 8.5h4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 2-5 0 2 1 3 2 3 0-4 2-6 2-10z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    kanban: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  };
  const ic = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24">${P[n] || ""}</svg>`;

  // ================================================================ outcomes
  const OUT = {
    qualified: ["Qualified", "ok"], interested: ["Interested", "brand"], callback: ["Call back", "warn"],
    not_interested: ["Not interested", "bad"], missed: ["Missed", ""], no_answer: ["No answer", ""], busy: ["Busy", ""],
    call_failed: ["Failed", "bad"], voicemail: ["Voicemail", ""], completed: ["Spoke", "brand"],
    // call request statuses
    queued: ["Queued", "brand"], scheduled: ["Scheduled", "brand"], on_hold: ["On hold", "warn"], in_progress: ["On call", "live"],
    not_connected: ["Not reached", ""], failed: ["Failed", "bad"], canceled: ["Cancelled", ""], blocked: ["Do-not-call", "bad"],
    // incoming
    answered: ["Answered", "ok"], called_back: ["Called back", "brand"],
  };
  const badge = (k) => { const [l, c] = OUT[k] || [String(k || "—").replace(/_/g, " "), ""]; return `<span class="badge ${c}">${esc(l)}</span>`; };
  const NOT_REACHED = new Set(["missed", "no_answer", "busy", "call_failed", "voicemail"]);
  const chanLabel = (c) => ({ campaign: "Campaign", instant: "Instant lead", inbound: "Incoming" }[c] || "—");
  const modeLabel = (m) => ({ instant: "Calls new leads instantly", bulk: "Calls lists (campaigns)", inbound: "Answers incoming calls" }[m] || m || "—");
  const statusBadge = (e) => {
    if (!e.published) return `<span class="badge warn">Being set up</span>`;
    if (e.status === "working") return `<span class="badge ok">Working</span>`;
    if (e.status === "paused") return `<span class="badge warn">Paused</span>`;
    if (e.status === "archived") return `<span class="badge">Archived</span>`;
    return `<span class="badge warn">${esc(e.status === "inactive" ? "Not active" : e.status)}</span>`;
  };

  // ================================================================ state
  const S = {
    src: "live",
    cfg: { clientMode: false, admin: true, user: null, authEnabled: false, brandName: "Vybeschool", refreshSeconds: 30, prices: null, manager: null, webhooksEnabled: false },
    raw: null, // API-shaped data
    m: null, // normalized model
    live: { ok: null, error: null, warning: null, fetchedAt: null, version: 0 },
    details: new Map(), // lead id -> full lead (transcript, recording)
    ui: { range: 30, leadView: store.get("leadView", "pipeline"), q: "", emp: "all", ch: "all", out: "all", hot: false, tab: {}, billRange: 30 },
    timers: { poll: null, sim: null, es: null },
  };

  // ================================================================ model
  const EMP_COLORS = ["#22d3b6", "#3b82f6", "#a855f7", "#f97316", "#eab308", "#ec4899"];
  function normEmployee(e, i) {
    return {
      id: e.id, name: e.name || "Agent", role: e.role || "", mode: String(e.mode || "").toLowerCase(),
      status: String(e.status || "").toLowerCase(), published: e.is_published !== false,
      language: e.language, voice: e.voice_tier || "—", phone: e.phone_number || null,
      hours: e.calling_hours || null, capture: Array.isArray(e.capture_fields) ? e.capture_fields : [],
      incoming: e.incoming_calls || null, maxDuration: e.max_call_duration_seconds || null,
      vars: Array.isArray(e.call_variables) ? e.call_variables : [],
      created_at: e.created_at, color: EMP_COLORS[i % EMP_COLORS.length],
    };
  }
  function isHot(captured) {
    return Object.values(captured || {}).some((v) => typeof v === "string" && v.trim().toLowerCase() === "hot");
  }
  function normLead(l, empById) {
    const r = l.result || {};
    const dir = String(l.direction || "").toLowerCase() === "inbound" ? "inbound" : "outbound";
    const connected = r.connected === true;
    const outcome = r.outcome ? String(r.outcome).toLowerCase() : connected ? "completed" : "no_answer";
    return {
      id: l.id, call_id: l.call_id, campaign_id: l.campaign_id, employee_id: l.employee_id,
      employee: empById[l.employee_id]?.name || "Agent",
      direction: dir, channel: dir === "inbound" ? "inbound" : l.campaign_id ? "campaign" : "instant",
      name: l.name || null, phone: l.customer_number || null, business_number: l.business_number,
      caller_request: l.caller_request, message: l.message,
      at: l.created_at || r.started_at, connected, outcome,
      summary: r.summary || "", captured: r.captured && typeof r.captured === "object" ? r.captured : {},
      sentiment: r.sentiment ? String(r.sentiment).toLowerCase() : null,
      duration: +r.duration_seconds || 0, credits: +r.credits_charged || 0,
      callback_at: r.callback_at, ended_by: r.ended_by,
      transcript: Array.isArray(r.transcript) ? r.transcript : [], recording_url: r.recording_url || null,
      hot: isHot(r.captured),
    };
  }
  function normCall(c, empById) {
    return {
      id: c.id, employee_id: c.employee_id, employee: empById[c.employee_id]?.name || "Agent",
      name: c.name, phone: c.customer_number, source: c.source,
      status: String(c.status || "").toLowerCase(), detail: c.status_detail,
      attempts: c.attempts_made || 0, max: c.max_attempts || 0, next_at: c.next_attempt_at, at: c.created_at,
      lead_id: c.result?.lead_id || null,
    };
  }
  function buildModel(raw) {
    const employees = (raw.employees || []).map(normEmployee);
    const empById = Object.fromEntries(employees.map((e) => [e.id, e]));
    const convs = (raw.leads || []).map((l) => normLead(l, empById)).sort((a, b) => new Date(b.at) - new Date(a.at));
    const calls = (raw.calls || []).map((c) => normCall(c, empById));
    const inbound = (raw.inbound || []).map((x) => ({
      id: x.id, at: x.created_at, employee_id: x.employee_id, employee: empById[x.employee_id]?.name || "Agent",
      phone: x.customer_number, business_number: x.business_number, status: String(x.status || "").toLowerCase(),
      reason: x.reason_text || x.reason || "", returning: !!x.returning_lead, lead_id: x.lead_id,
    }));
    return {
      me: raw.me, account: raw.me?.account || null, balance: raw.balance || { available_credits: 0, held_credits: 0 },
      employees, empById, numbers: raw.numbers || [], dnc: raw.dnc || [],
      campaigns: (raw.campaigns || []).map((c) => ({
        id: c.id, name: c.name || "Campaign", employee_id: c.employee_id, employee: empById[c.employee_id]?.name || "Agent",
        status: String(c.display_status || c.status || "draft").toLowerCase(), progress: +c.progress_pct || 0,
        counts: c.counts || {}, window: c.calling_window, days: c.calling_days, paused_reason: c.paused_reason, ended_reason: c.ended_reason,
        launched_at: c.launched_at, completed_at: c.completed_at, scheduled_at: c.scheduled_at, next_retry_at: c.next_retry_at, created_at: c.created_at,
      })),
      convs, calls, inbound,
      live: calls.filter((c) => c.status === "in_progress"),
      waiting: calls.filter((c) => ["queued", "scheduled", "on_hold"].includes(c.status)),
      unreached: calls.filter((c) => ["not_connected", "failed", "canceled", "blocked"].includes(c.status)),
    };
  }
  // One row per person, for the Leads page.
  function people() {
    const map = new Map();
    for (const c of S.m.convs) {
      const k = c.phone || "lead:" + c.id;
      const P = map.get(k) || { key: k, name: null, phone: c.phone, convs: [] };
      P.convs.push(c);
      if (!P.name && c.name) P.name = c.name;
      map.set(k, P);
    }
    const out = [];
    for (const P of map.values()) {
      P.last = P.convs[0];
      P.qualified = P.convs.some((c) => c.outcome === "qualified");
      P.hot = P.convs.some((c) => c.hot);
      P.captured = Object.assign({}, ...P.convs.slice().reverse().map((c) => c.captured));
      const o = P.last.outcome;
      P.stage = P.qualified ? "qualified" : o === "callback" ? "callback" : o === "interested" || o === "completed" ? "interested" : o === "not_interested" ? "closed" : "unreached";
      out.push(P);
    }
    return out.sort((a, b) => new Date(b.last.at) - new Date(a.last.at));
  }
  const captureLabel = (empId, key) => S.m.empById[empId]?.capture.find((f) => f.key === key)?.label || key.replace(/_/g, " ");

  // ================================================================ data loading
  function signedOut() { location.href = "/login"; }
  async function loadLive() {
    try {
      const r = await fetch("/api/snapshot", { cache: "no-store" });
      if (r.status === 401) return signedOut();
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`);
      S.raw = j.data; S.live = { ok: true, error: null, warning: j.warning, fetchedAt: j.fetched_at, version: j.version };
    } catch (e) {
      S.live.ok = false; S.live.error = e.message;
      if (!S.raw) S.raw = {};
    }
  }
  async function refresh() {
    if (S.src === "live") await loadLive();
    else S.raw = window.SAMPLE.data;
    S.m = buildModel(S.raw || {});
    paintChrome();
    if (!$("#drawer").classList.contains("open") && !isTyping()) render();
  }
  const isTyping = () => ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName) && $("#view").contains(document.activeElement);

  function startUpdates() {
    clearInterval(S.timers.poll); clearInterval(S.timers.sim);
    try { S.timers.es?.close(); } catch {}
    S.timers.es = null;
    if (S.src === "live") {
      // The server pushes "update" when its shared copy changes; polling is the fallback.
      if (window.EventSource) {
        const es = new EventSource("/api/stream");
        es.addEventListener("update", (ev) => { if (+ev.data !== S.live.version) refresh(); });
        S.timers.es = es;
      }
      S.timers.poll = setInterval(refresh, Math.max(15, S.cfg.refreshSeconds) * 1000);
    } else {
      S.timers.sim = setInterval(() => { if (window.SAMPLE.tick()) refresh(); }, 5000);
    }
  }
  function setSource(src) {
    if (!S.cfg.admin) src = "live";
    S.src = src; store.set("src", src);
    $("#sampleBanner").hidden = src !== "sample";
    document.querySelectorAll("#sourceSwitch button").forEach((b) => b.classList.toggle("on", b.dataset.src === src));
    S.m = null; S.details.clear(); render(); refresh(); startUpdates();
  }

  // ================================================================ chrome
  const NAV = [
    { id: "home", label: "Home", icon: "home" },
    { section: "AI agents" },
    { id: "team", label: "Your agents", icon: "team" },
    { id: "request", label: "Request an agent", icon: "plus" },
    { section: "Results" },
    { id: "leads", label: "Leads", icon: "leads" },
    { id: "conversations", label: "Conversations", icon: "chat" },
    { id: "performance", label: "Performance", icon: "chart" },
    { section: "Calling" },
    { id: "campaigns", label: "Campaigns", icon: "megaphone" },
    { id: "instant", label: "Instant leads", icon: "zap" },
    { id: "inbound", label: "Incoming calls", icon: "phoneIn" },
    { section: "Workspace" },
    { id: "numbers", label: "Numbers", icon: "hash" },
    { id: "billing", label: "Balance & usage", icon: "coins" },
    { id: "settings", label: "Settings", icon: "gear" },
    { id: "status", label: "Connection", icon: "code", admin: true },
  ];
  const route = () => { const [page, sub] = location.hash.replace(/^#\/?/, "").split("/"); return { page: page || "home", sub }; };

  function renderNav() {
    const cur = route().page;
    $("#nav").innerHTML = NAV.filter((n) => !(n.admin && !S.cfg.admin)).map((n) => {
      if (n.section) return `<div class="nav-section">${n.section}</div>`;
      let count = "";
      if (S.m && n.id === "leads") count = fmtInt(people().length);
      if (S.m && n.id === "conversations") count = fmtInt(S.m.convs.length);
      if (S.m && n.id === "team") count = fmtInt(S.m.employees.length);
      return `<a class="nav-item ${cur === n.id ? "active" : ""}" href="#/${n.id}">${ic(n.icon)}<span>${n.label}</span>${count ? `<span class="count num">${count}</span>` : ""}</a>`;
    }).join("");
  }

  function paintChrome() {
    const name = S.m?.account?.business_name || S.cfg.brandName || "Vybeschool";
    $("#acctName").textContent = name;
    $("#crumb").textContent = name;
    const on = S.m ? S.m.live.length : 0;
    $("#liveText").textContent = `${on} on call${on === 1 ? "" : "s"}`;
    $("#livePill").classList.toggle("on", on > 0);
    const bal = S.m?.balance?.available_credits ?? 0;
    const price = S.cfg.prices?.Premium || S.cfg.prices?.Standard;
    $("#balanceCard").innerHTML = `
      <div class="lbl">Balance</div>
      <div class="val num ${bal <= 0 ? "bad" : ""}">${fmtCred(bal)} credits</div>
      <small>${bal <= 0 ? "No balance left: calls pause" : price ? `≈ ${fmtInt(bal / price)} minutes of talk time` : "1 credit = ₹1"}</small>`;
    $("#sourceSwitch").hidden = !S.cfg.admin;
    $("#acctInitial").textContent = initials(name).slice(0, 1);
    renderNav();
  }

  // ================================================================ building blocks
  const head = (icon, title, sub, actions = "") => `<div class="page-head"><div class="page-icon">${ic(icon)}</div><div><h1>${title}</h1><p>${sub}</p></div><div class="actions">${actions}</div></div>`;
  const stat = (k, v, s = "", cls = "") => `<div class="card stat"><div class="k">${k}</div><div class="v num ${cls}">${v}</div>${s ? `<div class="s">${s}</div>` : ""}</div>`;
  const empty = (icon, title, text, action = "") => `<div class="empty"><div class="ico">${ic(icon)}</div><h4>${title}</h4><p>${text}</p>${action}</div>`;
  const tabs = (key, list) => { const cur = S.ui.tab[key] || list[0]; return `<div class="tabs">${list.map((t) => `<button class="tab ${t === cur ? "on" : ""}" data-tab="${key}" data-val="${esc(t)}">${t}</button>`).join("")}</div>`; };
  const curTab = (key, def) => S.ui.tab[key] || def;
  const sampleHint = () => (S.src === "live" && S.cfg.admin ? `<button class="btn sm" data-src="sample">View sample data</button>` : "");
  const refreshBtn = () => `<button class="btn" data-refresh title="Refresh">${ic("refresh")}</button>`;
  const personCell = (name, phone) => `<div class="who"><span class="av">${esc(initials(name || "?"))}</span><div><strong>${esc(name || "Unknown caller")}</strong><small class="mono">${esc(fmtPhone(phone))}</small></div></div>`;
  const interest = (c) => { const k = Object.keys(c.captured || {}).find((x) => /course|interest|product|service|goal/i.test(x) && typeof c.captured[x] === "string" && !/^(hot|warm|cold)$/i.test(c.captured[x])); return k ? c.captured[k] : ""; };

  function convRow(c) {
    return `<tr class="click" data-lead="${esc(c.id)}">
      <td>${personCell(c.name, c.phone)}</td>
      <td>${esc(c.employee)}</td>
      <td>${chanLabel(c.channel)}</td>
      <td>${badge(c.outcome)} ${c.hot ? `<span class="badge hot" title="Marked hot">${ic("flame")} Hot</span>` : ""}</td>
      <td class="num">${c.connected ? dur(c.duration) : "—"}</td>
      <td class="num">${fmtCred(c.credits)}</td>
      <td style="color:var(--muted);white-space:nowrap">${ago(c.at)}</td></tr>`;
  }
  const convTable = (rows) => `<div class="table-wrap"><table class="table"><thead><tr><th>Person</th><th>Agent</th><th>Channel</th><th>Outcome</th><th>Talk time</th><th>Credits</th><th>When</th></tr></thead><tbody>${rows.map(convRow).join("")}</tbody></table></div>`;

  function callTable(rows, showNext) {
    return `<div class="table-wrap"><table class="table"><thead><tr><th>Person</th><th>Agent</th><th>Status</th><th>Why</th><th>Attempts</th><th>${showNext ? "Next try" : "When"}</th></tr></thead><tbody>${rows.map((c) => `
      <tr ${c.lead_id ? `class="click" data-lead="${esc(c.lead_id)}"` : ""}><td>${personCell(c.name, c.phone)}</td><td>${esc(c.employee)}</td><td>${badge(c.status)}</td>
      <td style="color:var(--muted);max-width:340px">${esc(c.detail || "—")}</td><td class="num">${c.attempts}/${c.max}</td>
      <td style="color:var(--muted);white-space:nowrap">${showNext ? (c.next_at ? when(c.next_at) : c.status === "queued" ? "Within seconds" : "—") : ago(c.at)}</td></tr>`).join("")}</tbody></table></div>`;
  }

  // ---------------- charts (inline SVG)
  function barChart(values, labels, h = 220) {
    const W = 720, H = h, pad = { l: 34, r: 8, t: 10, b: 24 };
    const max = Math.max(1, ...values);
    const step = (W - pad.l - pad.r) / values.length;
    const bw = Math.max(2, step * 0.62);
    const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
    const ticks = [...new Set([0, Math.ceil(max / 2), max])];
    const every = Math.ceil(values.length / 8);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      ${ticks.map((t) => `<line class="gridline" x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${pad.l - 6}" y="${y(t) + 3}" text-anchor="end">${t}</text>`).join("")}
      <g class="bars">${values.map((v, i) => `<rect x="${pad.l + i * step + (step - bw) / 2}" y="${y(v)}" width="${bw}" height="${Math.max(0, H - pad.b - y(v))}" rx="2"><title>${esc(labels[i])}: ${v}</title></rect>`).join("")}</g>
      ${labels.map((l, i) => (i % every === 0 ? `<text class="axis" x="${pad.l + i * step + step / 2}" y="${H - 6}" text-anchor="middle">${esc(l)}</text>` : "")).join("")}</svg>`;
  }
  function hbars(rows) {
    const max = Math.max(1, ...rows.map((r) => r[1]));
    return rows.map(([l, n, color]) => `<div class="hbar"><span class="lbl">${esc(l)}</span><span class="track"><span class="fill" style="width:${(n / max) * 100}%;${color ? `background:${color}` : ""}"></span></span><span class="n num">${fmtInt(n)}</span></div>`).join("");
  }

  // ================================================================ drawers
  function openDrawer(html, id) {
    const d = $("#drawer"); d.innerHTML = html; d.dataset.id = id || "";
    d.classList.add("open"); d.setAttribute("aria-hidden", "false"); $("#drawerBackdrop").hidden = false;
  }
  function closeDrawer() { const d = $("#drawer"); d.classList.remove("open"); d.dataset.id = ""; d.setAttribute("aria-hidden", "true"); $("#drawerBackdrop").hidden = true; }

  async function openLead(id) {
    let c = S.m.convs.find((x) => x.id === id);
    if (S.details.has(id)) c = S.details.get(id);
    if (!c && S.src !== "live") return;
    paintLead(c, id, !c || (S.src === "live" && !S.details.has(id)));
    if (S.src === "live" && !S.details.has(id)) {
      try {
        const r = await fetch(`/api/leads/${encodeURIComponent(id)}`);
        const j = await r.json();
        if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`);
        const full = normLead(j, S.m.empById);
        S.details.set(id, full);
        if ($("#drawer").dataset.id === "lead:" + id) paintLead(full, id, false);
      } catch (e) {
        if ($("#drawer").dataset.id === "lead:" + id) paintLead(c, id, false, e.message);
      }
    }
  }
  function paintLead(c, id, loading, error) {
    if (!c) { openDrawer(`<div class="drawer-b"><div class="skeleton"></div></div>`, "lead:" + id); return; }
    const cap = Object.entries(c.captured || {}).filter(([, v]) => v != null && v !== "" && typeof v !== "object");
    openDrawer(`
      <div class="drawer-h">${personCell(c.name, c.phone)}
        <div style="margin-left:auto;display:flex;gap:8px;align-items:center">${badge(c.outcome)}${c.hot ? `<span class="badge hot">${ic("flame")} Hot</span>` : ""}<button class="icon-btn" data-close>${ic("x")}</button></div></div>
      <div class="drawer-b">
        <div class="kv">
          <div><small>Agent</small><b>${esc(c.employee)}</b></div>
          <div><small>Channel</small><b>${chanLabel(c.channel)}</b></div>
          <div><small>When</small><b>${when(c.at)}</b></div>
          <div><small>Talk time · credits</small><b class="num">${c.connected ? dur(c.duration) : "Not reached"} · ${fmtCred(c.credits)}</b></div>
          ${c.sentiment ? `<div><small>Mood</small><b>${esc(c.sentiment[0].toUpperCase() + c.sentiment.slice(1))}</b></div>` : ""}
          ${c.callback_at ? `<div><small>Asked for a call back</small><b>${when(c.callback_at)}</b></div>` : ""}
        </div>
        ${c.message ? `<div><p class="section-t">${c.caller_request === "callback" ? "Call-back request" : "Message left"}</p><div class="summary">${esc(c.message)}</div></div>` : ""}
        ${c.summary ? `<div><p class="section-t">Summary</p><div class="summary">${esc(c.summary)}</div></div>` : ""}
        ${cap.length ? `<div><p class="section-t">What the agent collected</p><dl class="captured">${cap.map(([k, v]) => `<dt>${esc(captureLabel(c.employee_id, k))}</dt><dd>${esc(v)}</dd>`).join("")}</dl></div>` : ""}
        ${c.recording_url ? `<div><p class="section-t">Recording</p><div class="player"><audio controls preload="none" src="${esc(c.recording_url)}" style="width:100%"></audio></div><small style="color:var(--muted)">Recordings are kept for a limited time; the transcript stays.</small></div>` : ""}
        ${loading ? `<div><p class="section-t">Transcript</p><div class="skeleton" style="width:70%"></div><div class="skeleton" style="width:50%;margin-top:8px"></div></div>` : ""}
        ${!loading && c.transcript.length ? `<div><p class="section-t">Transcript</p><div class="transcript">${c.transcript.map((t) => { const agent = /agent/i.test(t.speaker || ""); return `<div class="bubble ${agent ? "agent" : "user"}"><span class="who-l">${agent ? esc(c.employee) : esc((c.name || "Caller").split(" ")[0])}</span>${esc(t.text)}</div>`; }).join("")}</div></div>` : ""}
        ${!loading && !c.transcript.length && !c.connected ? `<div class="empty" style="padding:20px"><p>The person wasn't reached on this attempt (${esc((OUT[c.outcome] || [c.outcome])[0])}).</p></div>` : ""}
        ${error ? `<div class="err">Couldn't load the transcript: ${esc(error)}</div>` : ""}
      </div>`, "lead:" + id);
  }

  // Agents open as a full page (#/team/<id>) instead of a drawer.
  function openAgent(id) { location.hash = "#/team/" + encodeURIComponent(id); }

  // ---------------- agent call scripts (optional agents/<id>.md files written by the account manager)
  S.scripts = new Map(); // id -> { loading } | { markdown, updated_at } | { none: true }
  function loadScript(id) {
    if (S.scripts.has(id)) return S.scripts.get(id);
    if (S.src === "sample") { const md = window.SAMPLE.scripts?.[id]; S.scripts.set(id, md ? { markdown: md } : { none: true }); return S.scripts.get(id); }
    S.scripts.set(id, { loading: true });
    fetch("/api/agents/" + encodeURIComponent(id) + "/script").then(async (r) => {
      S.scripts.set(id, r.ok ? await r.json() : { none: true });
    }).catch(() => S.scripts.set(id, { none: true })).finally(() => { if (route().page === "team" && decodeURIComponent(route().sub || "") === id) render(); });
    return S.scripts.get(id);
  }
  // Markdown subset: text before the first "## " is the opening line; each "## Title" is a section.
  function parseScript(md) {
    const lines = String(md || "").replace(/\r/g, "").split("\n");
    const out = { opening: [], sections: [] };
    let cur = null;
    for (const l of lines) {
      if (/^#\s/.test(l) && !cur) continue; // optional "# Agent name" title
      const h = l.match(/^##\s+(.*)/);
      if (h) { cur = { title: h[1].replace(/^\d+[.)]\s*/, "").trim(), body: [] }; out.sections.push(cur); continue; }
      (cur ? cur.body : out.opening).push(l);
    }
    out.opening = out.opening.join("\n").replace(/^\s*opens with:?\s*/i, "").trim();
    out.sections.forEach((x) => (x.body = x.body.join("\n").trim()));
    return out;
  }
  const chips = (t) => esc(t).replace(/\{\{?\s*([^{}]{1,40}?)\s*\}?\}/g, '<span class="var-chip">$1</span>');
  const paras = (t) => t.split(/\n\s*\n/).map((p) => "<p>" + chips(p).replace(/\n/g, "<br/>") + "</p>").join("");
  function scriptHtml(e, sc) {
    if (!sc || sc.loading) return '<div class="card"><div class="card-b"><div class="skeleton" style="width:60%"></div><div class="skeleton" style="width:90%;margin-top:10px"></div></div></div>';
    if (sc.none) return `<div class="card">${empty("chat", "Script not shared yet", `Your account manager hasn't shared ${esc(e.name)}'s call script here yet. Ask for a copy, or to change what ${esc(e.name)} says.`, '<a class="btn" href="#/request">Ask your account manager</a>')}</div>`;
    const p = parseScript(sc.markdown);
    const isFaq = (t) => /faq|question/i.test(t), isEnd = (t) => /call ends|end of call|hang ?up|ending/i.test(t);
    const steps = p.sections.filter((x) => !isFaq(x.title) && !isEnd(x.title));
    const faq = p.sections.find((x) => isFaq(x.title)), ends = p.sections.find((x) => isEnd(x.title));
    const qa = faq ? faq.body.split("\n").map((l) => l.match(/^\s*Q:\s*(.*?)\s+A:\s*(.*)$/i)).filter(Boolean) : [];
    return `<div class="card"><div class="card-h"><div><h3>${esc(e.name)}'s call script</h3><p>${steps.length} step${steps.length === 1 ? "" : "s"}${sc.updated_at ? " · updated " + ago(sc.updated_at) : ""}</p></div></div><div class="card-b script">
        ${p.opening ? `<div class="script-open"><span class="eyebrow">Opens with</span><div class="script-line">${chips(p.opening)}</div><small>Said word for word as soon as the call connects.</small></div>` : ""}
        ${steps.map((x, i) => `<div class="script-step"><h4><span>${i + 1}.</span> ${esc(x.title)}</h4>${paras(x.body)}</div>`).join("")}
        ${faq ? `<div class="script-step"><h4>Questions ${esc(e.name)} can answer</h4>${qa.length ? `<dl class="faq">${qa.map((m) => `<dt>${esc(m[1])}</dt><dd>${esc(m[2])}</dd>`).join("")}</dl>` : paras(faq.body)}</div>` : ""}
      </div></div>
      ${ends ? `<div class="card mt"><div class="card-h"><h3>When the call ends</h3></div><div class="card-b script">${paras(ends.body)}</div></div>` : ""}`;
  }

  function agentPage(id) {
    const m = S.m, e = m.empById[id];
    if (!e) return head("team", "Agent not found", "It may have been removed.", '<a class="btn" href="#/team">Back to your agents</a>');
    const cs = m.convs.filter((c) => c.employee_id === id && within(c.at, 30));
    const conn = cs.filter((c) => c.connected);
    const live = m.live.some((c) => c.employee_id === id);
    const t = curTab("agent", "Overview");
    let body = "";
    if (t === "Overview") {
      const inc = e.incoming;
      body = `<div class="grid g4">${stat("Conversations · 30d", fmtInt(cs.length))}${stat("Reached", pct(conn.length, cs.length))}${stat("Qualified", fmtInt(cs.filter((c) => c.outcome === "qualified").length), "", "ok")}${stat("Credits used · 30d", fmtCred(cs.reduce((a, c) => a + c.credits, 0)))}</div>
        <div class="grid g2 mt">
          <div class="card"><div class="card-h"><h3>How ${esc(e.name)} works</h3></div><div class="card-b"><div class="kv">
            <div><small>Job</small><b>${esc(modeLabel(e.mode))}</b></div>
            <div><small>Language</small><b>${esc(langName(e.language))}</b></div>
            <div><small>Voice</small><b>${esc(e.voice)}</b></div>
            <div><small>Number</small><b class="mono">${esc(e.phone ? fmtPhone(e.phone) : "Not assigned yet")}</b></div>
            <div><small>Calling hours</small><b>${e.hours ? `${esc(e.hours.start)}–${esc(e.hours.end)}, ${esc(daysText(e.hours.days))}` : "Any time"}</b></div>
            ${e.maxDuration ? `<div><small>Longest call</small><b>${Math.round(e.maxDuration / 60)} min</b></div>` : ""}
            <div><small>Added</small><b>${e.created_at ? new Date(e.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}</b></div>
          </div></div></div>
          <div class="card"><div class="card-h"><h3>Incoming calls</h3></div><div class="card-b"><div class="kv">
            <div><small>Answers people who call this number</small><b>${inc ? (inc.answers_calls ? "Yes" : "No") : "—"}</b></div>
            <div><small>Calls back missed callers</small><b>${inc?.missed_callback ? "Yes" : "No"}</b></div>
            <div><small>Open hours</small><b>${inc?.open_hours ? `${esc(inc.open_hours.start)}–${esc(inc.open_hours.end)}` : "Always"}</b></div>
            <div><small>Outside those hours</small><b>${esc({ take_message: "Takes a message", voicemail: "Voicemail", reject: "Doesn't answer" }[inc?.after_hours] || String(inc?.after_hours || "—").replace(/_/g, " "))}</b></div>
          </div></div></div>
        </div>
        ${e.vars.length ? `<div class="card mt"><div class="card-h"><div><h3>What ${esc(e.name)} knows before calling</h3><p>Filled in from your lead form or list for each person.</p></div></div><div class="card-b"><div class="emp-meta">${e.vars.map((v) => `<span class="var-chip">${esc(v.label || v.key)}${v.required ? " *" : ""}</span>`).join("")}</div></div></div>` : ""}`;
    } else if (t === "Call script") {
      body = scriptHtml(e, loadScript(id));
    } else if (t === "What it collects") {
      body = e.capture.length ? `<div class="grid g2">${e.capture.map((f) => {
        const vals = cs.map((c) => c.captured[f.key]).filter((v) => v != null && v !== "");
        let viz = "";
        if (f.choices?.length) viz = hbars(f.choices.map((ch) => [ch, vals.filter((v) => String(v).toLowerCase() === String(ch).toLowerCase()).length]));
        else if (vals.length) viz = `<ul class="clean" style="margin:0">${vals.slice(0, 4).map((v) => `<li style="padding:4px 0;color:var(--muted)">“${esc(String(v).slice(0, 120))}”</li>`).join("")}</ul>`;
        return `<div class="card"><div class="card-h"><div><h3>${esc(f.label || f.key)}</h3><p>${f.choices?.length ? "One of: " + esc(f.choices.join(", ")) : esc({ number: "A number", text: "Free text", boolean: "Yes or no", date: "A date" }[f.type] || f.type || "")}</p></div><div class="right"><span class="badge">${fmtInt(vals.length)} answers · 30d</span></div></div>
          <div class="card-b">${viz || `<p style="color:var(--muted);margin:0">No answers yet.</p>`}</div></div>`; }).join("")}</div>`
        : `<div class="card">${empty("list", "Nothing set up yet", esc(e.name) + " doesn't collect specific details yet. Ask your account manager to add some.")}</div>`;
    } else {
      const outs = Object.entries(cs.reduce((a, c) => ((a[c.outcome] = (a[c.outcome] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1]);
      body = `<div class="grid g-main"><div class="card">${cs.length ? convTable(cs.slice(0, 50)) : empty("chat", "No conversations yet", e.published ? esc(e.name) + "'s calls will appear here." : esc(e.name) + " starts calling once it's switched on.")}</div>
        <div class="card"><div class="card-h"><h3>Outcomes · 30 days</h3></div><div class="card-b">${outs.length ? hbars(outs.map(([k, n]) => [(OUT[k] || [k])[0], n])) : `<p style="color:var(--muted);margin:0">No calls yet.</p>`}</div></div></div>`;
    }
    return `<a class="link" href="#/team" style="display:inline-flex;gap:6px;align-items:center;margin-bottom:10px;font-size:13px">← Your agents</a>
      <div class="page-head"><div class="emp-av" style="background:${esc(e.color)};width:46px;height:46px;font-size:16px">${esc(initials(e.name))}</div>
        <div><h1>${esc(e.name)} ${live ? `<span class="badge live">On call</span>` : statusBadge(e)}</h1><p>${esc([e.role, modeLabel(e.mode), langName(e.language)].filter(Boolean).join(" · "))}</p></div>
        <div class="actions"><a class="btn" href="#/request">Request a change</a></div></div>
      ${!e.published ? `<div class="sample-banner" style="margin:0 0 14px">Your account manager is still setting up ${esc(e.name)}. It starts working once it's switched on.</div>` : ""}
      ${tabs("agent", ["Overview", "Call script", "What it collects", "Results"])}
      <div class="mt">${body}</div>`;
  }

  async function openCampaign(id) {
    const cp = S.m.campaigns.find((x) => x.id === id); if (!cp) return;
    const b = cp.counts.buckets || {};
    const head = `
      <div class="drawer-h"><div class="page-icon" style="width:36px;height:36px">${ic("megaphone")}</div><div><strong>${esc(cp.name)}</strong><div style="color:var(--muted);font-size:12.5px">${esc(cp.employee)}${cp.window ? ` · ${esc(cp.window)}, ${esc(daysText(cp.days))}` : ""}</div></div>
        <div style="margin-left:auto;display:flex;gap:8px;align-items:center">${campBadge(cp.status)}<button class="icon-btn" data-close>${ic("x")}</button></div></div>
      <div class="drawer-b">
        <div><div style="display:flex;justify-content:space-between;margin-bottom:6px"><strong>${cp.progress}% done</strong><span class="num" style="color:var(--muted)">${fmtInt(cp.counts.finished)} of ${fmtInt(cp.counts.total)} people</span></div><div class="progress"><span style="width:${cp.progress}%"></span></div></div>
        ${cp.paused_reason ? `<div class="sample-banner" style="margin:0">${esc(cp.paused_reason)}</div>` : ""}${cp.ended_reason ? `<div style="color:var(--muted)">${esc(cp.ended_reason)}</div>` : ""}
        ${Object.keys(b).length ? `<div><p class="section-t">Where everyone is</p>${hbars(Object.entries(b).map(([k, n]) => [k.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase()), n]))}</div>` : ""}
        <div><p class="section-t">People</p><div id="campContacts"><div class="skeleton" style="width:60%"></div></div></div>
      </div>`;
    openDrawer(head, "campaign:" + id);
    let rows = [];
    try {
      if (S.src === "live") {
        const r = await fetch(`/api/campaigns/${encodeURIComponent(id)}/contacts`);
        const j = await r.json();
        if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`);
        rows = (j.data || []).map((x) => ({ name: x.name, phone: x.phone, status: x.status, outcome: x.outcome, attempts: x.attempts, at: x.last_attempt_at, lead_id: x.lead_id }));
      } else {
        rows = S.m.convs.filter((c) => c.campaign_id === id).map((c) => ({ name: c.name, phone: c.phone, status: c.connected ? "connected" : "not reached", outcome: c.outcome, attempts: 1, at: c.at, lead_id: c.id }));
      }
      if ($("#drawer").dataset.id !== "campaign:" + id) return;
      $("#campContacts").innerHTML = rows.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Person</th><th>Result</th><th>Tries</th><th>Last try</th></tr></thead><tbody>${rows.slice(0, 300).map((x) => `<tr ${x.lead_id ? `class="click" data-lead="${esc(x.lead_id)}"` : ""}><td>${personCell(x.name, x.phone)}</td><td>${x.outcome ? badge(x.outcome) : `<span class="badge">${esc(String(x.status || "waiting").replace(/_/g, " "))}</span>`}</td><td class="num">${fmtInt(x.attempts)}</td><td style="color:var(--muted)">${ago(x.at)}</td></tr>`).join("")}</tbody></table></div>` : `<p style="color:var(--muted)">No one in this campaign yet.</p>`;
    } catch (e) {
      if ($("#campContacts")) $("#campContacts").innerHTML = `<div class="err">${esc(e.message)}</div>`;
    }
  }
  const campBadge = (s) => badge2(s, { live: ["Calling", "live"], queued: ["Queued", "brand"], scheduled: ["Scheduled", "brand"], paused: ["Paused", "warn"], completed: ["Finished", "ok"], stopped: ["Stopped", ""], draft: ["Draft", ""], retries_scheduled: ["Retries scheduled", "brand"] });
  const badge2 = (k, map) => { const [l, c] = map[k] || [String(k).replace(/_/g, " "), ""]; return `<span class="badge ${c}">${esc(l)}</span>`; };

  // ================================================================ pages
  const PAGES = {};

  PAGES.home = () => {
    const m = S.m;
    const today = m.convs.filter((c) => sameDay(c.at));
    const reached = today.filter((c) => c.connected);
    const hour = new Date().getHours();
    const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    const feed = [...m.live.map((c) => ({ kind: "live", at: c.at, c })), ...m.convs.slice(0, 10).map((c) => ({ kind: "conv", at: c.at, c }))].slice(0, 9);
    return `
      <div class="hero">
        <h2>${hello}, ${esc(m.account?.business_name || S.cfg.brandName)} <span class="accent">👋</span></h2>
        <p style="margin:-6px 0 14px;color:var(--muted)">${m.live.length ? `<span class="badge live">${m.live.length} on call now</span> ` : ""}${fmtInt(today.length)} conversations today · ${fmtInt(m.waiting.length)} waiting to be called · ${fmtInt(m.employees.filter((e) => e.published && e.status === "working").length)} agents working</p>
        <div class="hero-row" style="margin-top:0"><a class="btn primary" href="#/request">${ic("plus")} Request a new agent</a><a class="btn" href="#/leads">See leads</a></div>
      </div>
      <div class="grid g4 mt">
        ${stat("Conversations today", fmtInt(today.length), `${fmtInt(m.live.length)} live right now`)}
        ${stat("Reached", pct(reached.length, today.length), `${fmtInt(reached.length)} picked up`)}
        ${stat("Talk time today", dur(reached.reduce((a, c) => a + c.duration, 0)), `${fmtCred(today.reduce((a, c) => a + c.credits, 0))} credits`)}
        ${stat("Qualified today", fmtInt(today.filter((c) => c.outcome === "qualified").length), `${fmtInt(today.filter((c) => c.hot).length)} hot`, "ok")}
      </div>
      <div class="grid g-main mt">
        <div class="card">
          <div class="card-h"><div><h3>Live activity</h3><p>Every call your agents make or answer.</p></div><div class="right"><a class="btn sm" href="#/conversations">View all</a></div></div>
          ${feed.length ? `<div class="feed">${feed.map(({ kind, c }) => kind === "live" ? `
            <div class="feed-item"><div class="who"><span class="av">${esc(initials(c.name))}</span><div><strong>${esc(c.name || fmtPhone(c.phone))}</strong><small>${esc(c.employee)} · calling now</small></div></div><div class="t"><span class="badge live">On call</span><div style="margin-top:4px">${ago(c.at)}</div></div></div>` : `
            <div class="feed-item" data-lead="${esc(c.id)}"><div class="who"><span class="av">${esc(initials(c.name))}</span><div><strong>${esc(c.name || fmtPhone(c.phone))}</strong><small>${esc(c.employee)} · ${chanLabel(c.channel)}</small></div></div><div class="t">${badge(c.outcome)}<div style="margin-top:4px">${ago(c.at)}</div></div></div>`).join("")}</div>`
            : empty("phone", "No calls yet", "As soon as your agents start calling, every conversation appears here automatically.", sampleHint())}
        </div>
        <div style="display:grid;gap:14px;align-content:start">
          <div class="card"><div class="card-h"><div><h3>Your agents</h3></div><div class="right"><a class="btn sm" href="#/team">Open</a></div></div>
            <div class="card-b" style="display:grid;gap:10px">${m.employees.length ? m.employees.slice(0, 5).map((e) => `<div class="who click" data-agent="${esc(e.id)}" style="cursor:pointer"><span class="av" style="background:${esc(e.color)};color:#fff">${esc(initials(e.name))}</span><div><strong>${esc(e.name)}</strong><small>${esc(modeLabel(e.mode))}</small></div><span style="margin-left:auto">${statusBadge(e)}</span></div>`).join("") : `<p style="color:var(--muted);margin:0">No agents yet. <a class="link" href="#/request">Request your first agent</a>.</p>`}</div></div>
          <div class="card"><div class="card-h"><div><h3>Campaigns</h3></div><div class="right"><a class="btn sm" href="#/campaigns">Open</a></div></div>
            <div class="card-b">${m.campaigns.length ? m.campaigns.slice(0, 4).map((cp) => `<div style="margin-bottom:14px;cursor:pointer" data-campaign="${esc(cp.id)}"><div style="display:flex;justify-content:space-between;margin-bottom:6px;gap:8px"><strong style="font-size:13px">${esc(cp.name)}</strong>${campBadge(cp.status)}</div><div class="progress"><span style="width:${cp.progress}%"></span></div></div>`).join("") : `<p style="color:var(--muted);margin:0">No campaigns yet.</p>`}</div></div>
        </div>
      </div>`;
  };

  PAGES.team = () => {
    const sub = route().sub;
    if (sub) return agentPage(decodeURIComponent(sub));
    const m = S.m;
    const body = m.employees.length ? `<div class="grid g3">${m.employees.map((e) => {
      const cs = m.convs.filter((c) => c.employee_id === e.id && within(c.at, 30));
      const live = m.live.some((c) => c.employee_id === e.id);
      return `<div class="card emp" data-agent="${esc(e.id)}" style="cursor:pointer">
        <div class="emp-top"><div class="emp-av" style="background:${esc(e.color)}">${esc(initials(e.name))}</div>
          <div><strong style="font-size:15px">${esc(e.name)}</strong><div style="color:var(--muted);font-size:12.5px">${esc(e.role)}</div></div>
          <div style="margin-left:auto">${live ? `<span class="badge live">On call</span>` : statusBadge(e)}</div></div>
        <div class="emp-meta"><span class="badge">${esc(modeLabel(e.mode))}</span><span class="badge">${esc(langName(e.language))}</span><span class="badge brand">${esc(e.voice)} voice</span></div>
        <div class="emp-stats"><div><b class="num">${fmtInt(cs.length)}</b>calls · 30d</div><div><b class="num">${pct(cs.filter((c) => c.connected).length, cs.length)}</b>reached</div><div><b class="num">${fmtInt(cs.filter((c) => c.outcome === "qualified").length)}</b>qualified</div></div>
      </div>`; }).join("")}</div>` : `<div class="card">${empty("team", "No agents yet", "Tell us what you need and your account manager will build and set up your first agent.", `<a class="btn primary" href="#/request">Request an agent</a> ${sampleHint()}`)}</div>`;
    return head("team", "Your agents", m.employees.length ? `${m.employees.length} AI agent${m.employees.length > 1 ? "s" : ""} set up for you. Click one to see what it does.` : "The AI agents working for you.", `<a class="btn primary" href="#/request">${ic("plus")} Request an agent</a>`) + body;
  };

  PAGES.request = () => {
    const mgr = S.cfg.manager;
    return head("plus", "Request an agent", "Tell us what you need. Your account manager builds, tests and switches it on for you — it then appears under Your agents.") + `
      <div class="grid g-main">
        <form class="card" id="reqForm"><div class="card-b" style="display:grid;gap:16px">
          <div class="field"><label>What should the agent do?</label><select class="select" name="job">
            <option>Call new enquiries within a minute</option><option>Call a list of people (campaign)</option><option>Answer our incoming calls</option><option>Change an existing agent</option><option>Something else</option></select></div>
          <div class="grid g2">
            <div class="field"><label>Agent name (optional)</label><input class="input" name="agent_name" placeholder="e.g. Ananya" /></div>
            <div class="field"><label>Language</label><select class="select" name="language"><option>Telugu + English</option><option>English</option><option>Hindi + English</option><option>Telugu</option><option>Tamil</option><option>Kannada</option></select></div>
          </div>
          <div class="field"><label>Describe the job *</label><textarea class="input" name="instructions" required style="height:130px;padding:10px" placeholder="Call every new admission enquiry. Ask the student's class and preferred batch, answer fee questions, and book a campus visit."></textarea></div>
          <div class="field"><label>What should it find out on each call?</label><input class="input" name="capture" placeholder="e.g. Student class, course, budget, preferred visit time" /></div>
          <div class="grid g2">
            <div class="field"><label>Your name</label><input class="input" name="contact_name" /></div>
            <div class="field"><label>Your phone</label><input class="input" name="contact_phone" inputmode="tel" /></div>
          </div>
          <div><button class="btn primary" type="submit">${ic("send")} Send request</button></div>
        </div></form>
        <div style="display:grid;gap:14px;align-content:start">
          <div class="card"><div class="card-h"><h3>What happens next</h3></div><div class="card-b"><div class="steps" style="grid-template-columns:1fr">
            <div class="step"><div class="n">1</div><strong>We build it</strong><br/><small>Script, voice, language and the details to collect.</small></div>
            <div class="step"><div class="n">2</div><strong>We test it with you</strong><br/><small>You hear it on a real call before it goes live.</small></div>
            <div class="step"><div class="n">3</div><strong>It shows up here</strong><br/><small>Every call, lead and result appears in this dashboard automatically.</small></div></div></div></div>
          ${mgr ? `<div class="card"><div class="card-h"><h3>Your account manager</h3></div><div class="card-b" style="display:grid;gap:8px">${mgr.name ? `<strong>${esc(mgr.name)}</strong>` : ""}${mgr.phone ? `<a class="link" href="tel:${esc(mgr.phone)}">${ic("phone")} ${esc(mgr.phone)}</a>` : ""}${mgr.email ? `<a class="link" href="mailto:${esc(mgr.email)}">${ic("mail")} ${esc(mgr.email)}</a>` : ""}</div></div>` : ""}
        </div>
      </div>`;
  };

  PAGES.leads = () => {
    const m = S.m, u = S.ui;
    const all = people();
    let list = all;
    if (u.q) { const q = u.q.toLowerCase(); list = list.filter((p) => ((p.name || "") + (p.phone || "") + JSON.stringify(p.captured) + p.convs.map((c) => c.summary).join(" ")).toLowerCase().includes(q)); }
    if (u.emp !== "all") list = list.filter((p) => p.convs.some((c) => c.employee_id === u.emp));
    if (u.ch !== "all") list = list.filter((p) => p.last.channel === u.ch);
    if (u.out !== "all") list = list.filter((p) => p.stage === u.out);
    if (u.hot) list = list.filter((p) => p.hot);
    const stages = [["unreached", "Not reached yet"], ["interested", "Interested"], ["callback", "Call back"], ["qualified", "Qualified"], ["closed", "Not interested"]];
    const card = (p) => `<div class="lead-card" data-lead="${esc(p.last.id)}"><strong>${esc(p.name || fmtPhone(p.phone))} ${p.hot ? `<span class="badge hot">${ic("flame")}</span>` : ""}</strong><small>${esc(interest(p) || fmtPhone(p.phone))}</small><div class="row"><small>${esc(p.last.employee)}</small><small>${ago(p.last.at)}</small></div></div>`;
    let body;
    if (!all.length) body = `<div class="card">${empty("leads", "No leads yet", "Everyone your agents call or answer lands here — with the outcome, what they said, and a full transcript.", sampleHint())}</div>`;
    else if (u.leadView === "pipeline") body = `<div class="pipeline" style="grid-template-columns:repeat(5,minmax(200px,1fr))">${stages.map(([k, t]) => { const ls = list.filter((p) => p.stage === k); return `<div class="col"><h4><span>${t}</span><span class="num">${ls.length}</span></h4>${ls.slice(0, 50).map(card).join("")}</div>`; }).join("")}</div>`;
    else if (u.leadView === "cards") body = `<div class="grid g3">${list.slice(0, 90).map((p) => `<div class="card emp" data-lead="${esc(p.last.id)}" style="cursor:pointer"><div class="emp-top"><span class="av" style="width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--panel-2)">${esc(initials(p.name))}</span><div><strong>${esc(p.name || "Unknown")}</strong><div class="mono" style="color:var(--muted)">${esc(fmtPhone(p.phone))}</div></div><div style="margin-left:auto">${badge(p.last.outcome)}</div></div><div style="color:var(--muted);font-size:13px;line-height:1.45">${esc(p.last.summary || "No conversation yet.")}</div><div class="emp-meta">${Object.entries(p.captured).filter(([, x]) => x != null && typeof x !== "object").slice(0, 4).map(([, x]) => `<span class="badge">${esc(x)}</span>`).join("")}</div></div>`).join("")}</div>`;
    else {
      const rows = u.leadView === "priority" ? list.slice().sort((a, b) => (b.hot - a.hot) || (b.qualified - a.qualified) || ((b.stage === "callback") - (a.stage === "callback")) || (new Date(b.last.at) - new Date(a.last.at))) : list;
      body = `<div class="card table-wrap"><table class="table"><thead><tr><th>Lead</th><th>Interested in</th><th>Agent</th><th>Latest result</th><th>Calls</th><th>Last contact</th></tr></thead><tbody>${rows.slice(0, 300).map((p) => `<tr class="click" data-lead="${esc(p.last.id)}"><td>${personCell(p.name, p.phone)}</td><td>${esc(interest(p) || "—")}</td><td>${esc(p.last.employee)}</td><td>${badge(p.last.outcome)} ${p.hot ? `<span class="badge hot">${ic("flame")}</span>` : ""}</td><td class="num">${p.convs.length}</td><td style="color:var(--muted)">${ago(p.last.at)}</td></tr>`).join("")}</tbody></table></div>`;
    }
    return head("leads", "Leads & results", "Everyone your agents have spoken with, and where each person stands.", `${refreshBtn()}<button class="btn" data-export="leads">${ic("download")} Export</button>`) + `
      <div class="grid g4" style="margin-bottom:14px">
        ${stat("Total leads", fmtInt(all.length))}${stat("Qualified", fmtInt(all.filter((p) => p.qualified).length), "", "ok")}
        ${stat("Waiting for a call back", fmtInt(all.filter((p) => p.stage === "callback").length), "", "brand")}${stat("Hot", fmtInt(all.filter((p) => p.hot).length), "marked hot by your agent", "hot")}
      </div>
      <div class="filters"><input class="input grow" placeholder="Search name, phone, summary or answers…" id="fQ" value="${esc(u.q)}" />
        <div class="seg">${[["pipeline", "Pipeline"], ["list", "List"], ["cards", "Cards"], ["priority", "Priority"]].map(([k, t]) => `<button class="${u.leadView === k ? "on" : ""}" data-leadview="${k}">${t}</button>`).join("")}</div></div>
      <div class="filters">
        <select class="select" id="fCh"><option value="all">All channels</option>${["instant", "campaign", "inbound"].map((c) => `<option value="${c}" ${u.ch === c ? "selected" : ""}>${chanLabel(c)}</option>`).join("")}</select>
        <select class="select" id="fEmp"><option value="all">All agents</option>${m.employees.map((e) => `<option value="${esc(e.id)}" ${u.emp === e.id ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select>
        <select class="select" id="fOut"><option value="all">Every stage</option>${stages.map(([k, t]) => `<option value="${k}" ${u.out === k ? "selected" : ""}>${t}</option>`).join("")}</select>
        <button class="btn ${u.hot ? "primary" : ""}" data-hot>${ic("flame")} Hot only</button>
        <span style="color:var(--muted);margin-left:auto">Showing <b class="num">${fmtInt(list.length)}</b></span></div>
      ${body}`;
  };

  PAGES.conversations = () => {
    const m = S.m, u = S.ui, t = curTab("conv", "All conversations");
    let convs = m.convs;
    if (u.q) { const q = u.q.toLowerCase(); convs = convs.filter((c) => ((c.name || "") + (c.phone || "") + c.summary).toLowerCase().includes(q)); }
    if (u.emp !== "all") convs = convs.filter((c) => c.employee_id === u.emp);
    if (u.out !== "all") convs = convs.filter((c) => c.outcome === u.out);
    let body;
    if (t === "All conversations") body = m.convs.length ? `
      <div class="filters"><input class="input grow" id="fQ" placeholder="Search name, phone or summary…" value="${esc(u.q)}" />
        <select class="select" id="fEmp"><option value="all">All agents</option>${m.employees.map((e) => `<option value="${esc(e.id)}" ${u.emp === e.id ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select>
        <select class="select" id="fOut"><option value="all">All outcomes</option>${["qualified", "interested", "callback", "not_interested", "no_answer", "busy", "voicemail", "missed", "call_failed"].map((k) => `<option value="${k}" ${u.out === k ? "selected" : ""}>${OUT[k][0]}</option>`).join("")}</select></div>
      <div class="card">${convs.length ? convTable(convs.slice(0, 300)) : empty("chat", "No matches", "Try a different search or filter.")}</div>`
      : `<div class="card">${empty("chat", "No conversations yet", "Transcripts and recordings land here once your agents start talking to people.", sampleHint())}</div>`;
    else if (t === "Waiting to be called") body = `<div class="card">${m.waiting.length ? callTable(m.waiting, true) : empty("clock", "Nobody is waiting", "New leads are usually called within seconds. Leads that arrive outside calling hours wait here.")}</div>`;
    else body = `<div class="card">${m.unreached.length ? callTable(m.unreached.slice(0, 200), false) : empty("phone", "Nothing here", "Calls that ended without reaching the person — after every retry — are listed here.")}</div>`;
    return head("chat", "Conversations", "Every call your agents handled.", `${refreshBtn()}<button class="btn primary" data-export="convs">${ic("download")} Export CSV</button>`) + `
      <div class="grid g3" style="margin-bottom:14px">${stat("Conversations", fmtInt(m.convs.length), "loaded")}${stat("Qualified", fmtInt(m.convs.filter((c) => c.outcome === "qualified").length), "", "ok")}${stat("Credits used", fmtCred(m.convs.reduce((a, c) => a + c.credits, 0)), "on these conversations")}</div>
      ${tabs("conv", ["All conversations", "Waiting to be called", "Not reached"])}${body}
      <p style="color:var(--muted);font-size:12.5px;margin-top:12px">Recordings are kept for a limited time; transcripts and summaries stay while your account is active.</p>`;
  };

  PAGES.performance = () => {
    const m = S.m, r = S.ui.range;
    const cs = m.convs.filter((c) => within(c.at, r));
    const prev = m.convs.filter((c) => !within(c.at, r) && within(c.at, r * 2));
    const conn = cs.filter((c) => c.connected), qual = cs.filter((c) => c.outcome === "qualified");
    const days = Array.from({ length: r }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (r - 1 - i)); return d; });
    const perDay = days.map((d) => cs.filter((c) => sameDay(c.at, d)).length);
    const hours = Array.from({ length: 15 }, (_, i) => i + 7);
    const perHour = hours.map((h) => cs.filter((c) => new Date(c.at).getHours() === h).length);
    const outs = {}; cs.forEach((c) => (outs[c.outcome] = (outs[c.outcome] || 0) + 1));
    const chans = {}; cs.forEach((c) => (chans[c.channel] = (chans[c.channel] || 0) + 1));
    const moods = { positive: 0, neutral: 0, negative: 0 }; conn.forEach((c) => { if (c.sentiment in moods) moods[c.sentiment]++; });
    const delta = (a, b) => (b ? `${a >= b ? "▲" : "▼"} ${Math.abs(Math.round(((a - b) / b) * 100))}% vs previous ${r} days` : "no earlier data");
    const board = m.employees.map((e) => { const x = cs.filter((c) => c.employee_id === e.id); return { e, n: x.length, c: x.filter((c) => c.connected).length, q: x.filter((c) => c.outcome === "qualified").length, s: x.reduce((a, c) => a + c.duration, 0), cr: x.reduce((a, c) => a + c.credits, 0) }; }).sort((a, b) => b.q - a.q || b.n - a.n);
    const funnel = [["Calls", cs.length], ["Reached", conn.length], ["Interested+", cs.filter((c) => ["qualified", "interested", "callback"].includes(c.outcome)).length], ["Qualified", qual.length]];
    const none = (t) => empty("chart", t, "");
    return head("chart", "Performance", `Last ${r} days · ${fmtInt(cs.length)} calls`, refreshBtn()) + `
      <div class="filters"><div class="seg">${[7, 30, 90].map((n) => `<button class="${r === n ? "on" : ""}" data-range="${n}">Last ${n} days</button>`).join("")}</div></div>
      <div class="grid g4">
        ${stat("Calls", fmtInt(cs.length), delta(cs.length, prev.length))}
        ${stat("Reach rate", pct(conn.length, cs.length), `${fmtInt(conn.length)} people reached`)}
        ${stat("Qualified", pct(qual.length, conn.length), `${fmtInt(qual.length)} of those reached`, "ok")}
        ${stat("Average call", dur(conn.length ? conn.reduce((a, c) => a + c.duration, 0) / conn.length : 0), `${fmtInt(conn.reduce((a, c) => a + c.duration, 0) / 60)} min talk time`)}
      </div>
      <div class="grid g-main mt">
        <div class="card"><div class="card-h"><div><h3>Calls per day</h3><p>India time.</p></div></div><div class="card-b">${cs.length ? barChart(perDay, days.map((d) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }))) : none("No calls in this period")}</div></div>
        <div class="card"><div class="card-h"><h3>From call to qualified</h3></div><div class="card-b">${cs.length ? funnel.map(([l, n]) => `<div class="funnel-row"><span class="lbl">${l}</span><span class="bar" style="width:${(n / Math.max(1, cs.length)) * 70}%"></span><span class="n num">${fmtInt(n)}</span></div>`).join("") : none("No calls in this period")}</div></div>
      </div>
      <div class="grid g3 mt">
        <div class="card"><div class="card-h"><h3>Outcomes</h3></div><div class="card-b">${cs.length ? hbars(Object.entries(outs).sort((a, b) => b[1] - a[1]).map(([k, n]) => [(OUT[k] || [k])[0], n])) : none("No outcomes yet")}</div></div>
        <div class="card"><div class="card-h"><h3>By channel</h3></div><div class="card-b">${cs.length ? hbars(Object.entries(chans).map(([k, n]) => [chanLabel(k), n, "var(--brand-2)"])) : none("No calls yet")}</div></div>
        <div class="card"><div class="card-h"><h3>Mood of the people reached</h3></div><div class="card-b">${conn.length ? hbars([["Positive", moods.positive, "var(--ok)"], ["Neutral", moods.neutral, "var(--faint)"], ["Negative", moods.negative, "var(--bad)"]]) : none("Nobody reached yet")}</div></div>
      </div>
      <div class="card mt"><div class="card-h"><div><h3>Busiest hours</h3><p>India time. Each bar is the hour starting at the label.</p></div></div><div class="card-b">${cs.length ? barChart(perHour, hours.map((h) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`), 180) : none("No data yet")}</div></div>
      <div class="card mt"><div class="card-h"><h3>Agent leaderboard</h3><div class="right"><button class="btn sm" data-export="board">${ic("download")} Export</button></div></div>
        ${board.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Agent</th><th>Calls</th><th>Reached</th><th>Qualified</th><th>Talk time</th><th>Credits</th></tr></thead><tbody>${board.map((b, i) => `<tr class="click" data-agent="${esc(b.e.id)}"><td><div class="who"><span class="av">${i + 1}</span><div><strong>${esc(b.e.name)}</strong><small>${esc(b.e.role)}</small></div></div></td><td class="num">${fmtInt(b.n)}</td><td class="num">${pct(b.c, b.n)}</td><td class="num">${fmtInt(b.q)}</td><td class="num">${dur(b.s)}</td><td class="num">${fmtCred(b.cr)}</td></tr>`).join("")}</tbody></table></div>` : empty("team", "No agents yet", "")}</div>`;
  };

  PAGES.campaigns = () => {
    const m = S.m;
    return head("megaphone", "Campaigns", "Lists your agents are calling, and how far along they are.", refreshBtn()) + (m.campaigns.length ? `
      <div class="card table-wrap"><table class="table"><thead><tr><th>Campaign</th><th>Agent</th><th>Status</th><th>Progress</th><th>Reached</th><th>Qualified</th></tr></thead><tbody>${m.campaigns.map((cp) => {
        const q = m.convs.filter((c) => c.campaign_id === cp.id && c.outcome === "qualified").length;
        return `<tr class="click" data-campaign="${esc(cp.id)}"><td><strong>${esc(cp.name)}</strong><br/><small style="color:var(--muted)">${cp.launched_at ? "Started " + ago(cp.launched_at) : cp.scheduled_at ? "Starts " + when(cp.scheduled_at) : "Not started"}</small></td><td>${esc(cp.employee)}</td><td>${campBadge(cp.status)}</td>
          <td style="min-width:170px"><div class="progress"><span style="width:${cp.progress}%"></span></div><small class="num" style="color:var(--muted)">${cp.progress}% · ${fmtInt(cp.counts.finished)} / ${fmtInt(cp.counts.total)}</small></td>
          <td class="num">${pct(cp.counts.connected, cp.counts.attempted)}</td><td class="num">${fmtInt(q)}</td></tr>`; }).join("")}</tbody></table></div>`
      : `<div class="card">${empty("megaphone", "No campaigns yet", "When your account manager starts calling a list for you, its progress shows up here.", sampleHint())}</div>`);
  };

  PAGES.instant = () => {
    const m = S.m, t = curTab("instant", "Activity");
    const cs = m.convs.filter((c) => c.channel === "instant");
    const agents = m.employees.filter((e) => e.mode === "instant");
    let body;
    if (t === "Activity") body = cs.length || m.live.length ? `<div class="card">${m.live.length ? `<div class="card-h"><h3>On call now</h3></div>${callTable(m.live, false)}` : ""}${cs.length ? convTable(cs.slice(0, 200)) : ""}</div>` : `
      <div class="card" style="padding:20px"><p class="section-t" style="color:var(--brand-ink)">Instant leads</p><h2 style="margin:0 0 16px">A lead arrives, the call is already dialling.</h2>
        <div class="steps"><div class="step"><div class="n">1</div><strong>A lead arrives</strong><br/><small>From your ad, website form or CRM</small></div><div class="step"><div class="n">2</div><strong>Your agent calls</strong><br/><small>Within seconds, in calling hours</small></div><div class="step"><div class="n">3</div><strong>You see the result</strong><br/><small>Right here, with the transcript</small></div></div>
        <p style="color:var(--muted);margin:16px 0 0">${agents.length ? `${esc(agents.map((a) => a.name).join(", "))} ${agents.length > 1 ? "are" : "is"} set up for this. Your account manager connects your lead sources.` : `Your account manager connects your ads or forms to an instant agent.`} ${sampleHint()}</p></div>`;
    else if (t === "Waiting") body = `<div class="card">${m.waiting.length ? callTable(m.waiting, true) : empty("clock", "Nobody is waiting", "New leads are called within seconds. Leads that arrive outside calling hours wait here.")}</div>`;
    else {
      const conn = cs.filter((c) => c.connected);
      body = `<div class="grid g4">${stat("Leads called", fmtInt(cs.length))}${stat("Reached", pct(conn.length, cs.length))}${stat("Qualified", fmtInt(cs.filter((c) => c.outcome === "qualified").length), "", "ok")}${stat("Hot", fmtInt(cs.filter((c) => c.hot).length), "", "hot")}</div>`;
    }
    return head("zap", "Instant leads", "Every new lead, called while they still remember you.", refreshBtn()) + tabs("instant", ["Activity", "Waiting", "Results"]) + body;
  };

  PAGES.inbound = () => {
    const m = S.m, t = curTab("inbound", "Overview");
    const ins = m.inbound;
    const today = ins.filter((x) => sameDay(x.at));
    const answering = m.employees.filter((e) => e.mode === "inbound" && e.published);
    const leadsIn = m.convs.filter((c) => c.channel === "inbound");
    const msgs = leadsIn.filter((c) => c.caller_request || c.message);
    const missed = ins.filter((x) => x.status !== "answered");
    const inbRow = (x) => `<tr ${x.lead_id ? `class="click" data-lead="${esc(x.lead_id)}"` : ""}><td>${personCell(null, x.phone)}</td><td>${esc(x.employee)}</td><td>${badge(x.status)} ${x.returning ? `<span class="badge brand">Returning</span>` : ""}</td><td style="color:var(--muted);max-width:320px">${esc(x.reason || "—")}</td><td class="mono" style="color:var(--muted)">${esc(fmtPhone(x.business_number))}</td><td style="color:var(--muted);white-space:nowrap">${ago(x.at)}</td></tr>`;
    const inbTable = (rows) => `<div class="table-wrap"><table class="table"><thead><tr><th>Caller</th><th>Agent</th><th>Result</th><th>Why</th><th>Number they rang</th><th>When</th></tr></thead><tbody>${rows.map(inbRow).join("")}</tbody></table></div>`;
    let body;
    if (t === "Overview") body = `
      <div class="grid g4">${stat("Calls today", fmtInt(today.length))}${stat("Answered today", fmtInt(today.filter((x) => x.status === "answered").length), "", "ok")}${stat("Missed (30 days)", fmtInt(missed.filter((x) => x.status === "missed" && within(x.at, 30)).length))}${stat("Messages & call-backs", fmtInt(msgs.length), "", "brand")}</div>
      <div class="grid g-main mt">
        <div class="card"><div class="card-h"><h3>Recent incoming calls</h3></div>${ins.length ? inbTable(ins.slice(0, 10)) : empty("phoneIn", "No incoming calls yet", answering.length || m.numbers.length ? "When someone rings your number, it shows up here." : "Once your account manager sets up a number and a receptionist agent, calls show up here.", sampleHint())}</div>
        <div class="card"><div class="card-h"><h3>Who answers</h3></div><div class="card-b" style="display:grid;gap:10px">${answering.length ? answering.map((e) => `<div class="who click" data-agent="${esc(e.id)}" style="cursor:pointer"><span class="av" style="background:${esc(e.color)};color:#fff">${esc(initials(e.name))}</span><div><strong>${esc(e.name)}</strong><small>${esc(e.phone ? fmtPhone(e.phone) : "No number yet")}${e.incoming?.open_hours ? ` · ${esc(e.incoming.open_hours.start)}–${esc(e.incoming.open_hours.end)}` : " · 24/7"}</small></div><span style="margin-left:auto">${statusBadge(e)}</span></div>`).join("") : `<p style="color:var(--muted);margin:0">No receptionist agent yet. Your other agents still answer people who call them back.</p>`}</div></div>
      </div>`;
    else if (t === "Answered") { const a = ins.filter((x) => x.status === "answered"); body = `<div class="card">${a.length ? inbTable(a) : empty("phoneIn", "No answered calls yet", "")}</div>`; }
    else if (t === "Messages") body = `<div class="card">${msgs.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Caller</th><th>Request</th><th>Message</th><th>Agent</th><th>When</th></tr></thead><tbody>${msgs.map((c) => `<tr class="click" data-lead="${esc(c.id)}"><td>${personCell(c.name, c.phone)}</td><td>${c.caller_request === "callback" ? `<span class="badge warn">Call back</span>` : `<span class="badge brand">Message</span>`}</td><td style="max-width:360px">${esc(c.message || c.summary || "—")}</td><td>${esc(c.employee)}</td><td style="color:var(--muted)">${ago(c.at)}</td></tr>`).join("")}</tbody></table></div>` : empty("msg", "No messages", "Messages and call-back requests callers leave appear here.")}</div>`;
    else body = `<div class="card">${missed.length ? inbTable(missed) : empty("phoneIn", "No missed callers", "Callers who weren't answered are listed here with the reason, so you can call them back.")}</div>`;
    return head("phoneIn", "Incoming calls", "Calls to your numbers, and what happened.", refreshBtn()) + tabs("inbound", ["Overview", "Answered", "Messages", "Missed"]) + body;
  };

  PAGES.numbers = () => {
    const m = S.m;
    return head("hash", "Numbers", "The phone numbers your agents call from and answer on.") + `
      <div class="card">${m.numbers.length ? `<ul class="clean checklist">${m.numbers.map((n) => { const e = m.empById[n.employee_id]; const users = m.employees.filter((x) => x.phone === n.number); return `<li><span class="av" style="width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--panel-2)">${ic("phone")}</span><div><strong class="mono" style="font-size:14px">${esc(fmtPhone(n.number))}</strong><small>${users.length ? "Used by " + esc(users.map((x) => x.name).join(", ")) : e ? "Used by " + esc(e.name) : "Not in use yet"} · ${fmtInt(n.channels)} call${n.channels === 1 ? "" : "s"} at once</small></div><span class="badge ${String(n.status).toLowerCase() === "active" ? "ok" : "warn"}" style="margin-left:auto">${esc(n.status)}</span></li>`; }).join("")}</ul>`
        : empty("hash", "No number yet", "Your account manager adds a number for your agents. Until then, test calls use a shared line.")}</div>`;
  };

  PAGES.billing = () => {
    const m = S.m, r = S.ui.billRange;
    const bal = m.balance?.available_credits ?? 0, held = m.balance?.held_credits ?? 0;
    const cs = m.convs.filter((c) => within(c.at, r));
    const spent = cs.reduce((a, c) => a + c.credits, 0);
    const day = m.convs.filter((c) => within(c.at, 1)).reduce((a, c) => a + c.credits, 0);
    const byEmp = m.employees.map((e) => { const x = cs.filter((c) => c.employee_id === e.id); return { e, cr: x.reduce((a, c) => a + c.credits, 0), n: x.length, s: x.reduce((a, c) => a + c.duration, 0) }; }).filter((b) => b.n).sort((a, b) => b.cr - a.cr);
    const pr = S.cfg.prices, mgr = S.cfg.manager;
    return head("coins", "Balance & usage", "Your credits, what you've used, and what calls cost.") + `
      ${bal <= 0 ? `<div class="err">Your balance is empty, so calls are paused. ${mgr ? `Contact ${esc(mgr.name || "your account manager")} to top up.` : "Contact your account manager to top up."}</div>` : ""}
      <div class="grid g3">
        ${stat("Available credits", fmtCred(bal), held ? `${fmtCred(held)} held for calls in progress` : "1 credit = ₹1", bal <= 0 ? "" : "ok")}
        ${stat("Used in the last 24 hours", fmtCred(day), "credits")}
        ${stat(`Used in the last ${r} days`, fmtCred(spent), `${fmtInt(cs.length)} calls`)}
      </div>
      <div class="grid g-main mt">
        <div class="card"><div class="card-h"><div><h3>Spending by agent</h3><p>Where your credits went.</p></div><div class="right"><div class="seg">${[7, 30, 90].map((n) => `<button class="${r === n ? "on" : ""}" data-billrange="${n}">${n} days</button>`).join("")}</div></div></div>
          ${byEmp.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Agent</th><th>Credits</th><th>Share</th><th>Calls</th><th>Talk time</th><th>Per call</th></tr></thead><tbody>${byEmp.map((b) => `<tr><td><strong>${esc(b.e.name)}</strong></td><td class="num">${fmtCred(b.cr)}</td><td style="min-width:90px"><div class="progress"><span style="width:${spent ? (b.cr / spent) * 100 : 0}%"></span></div></td><td class="num">${fmtInt(b.n)}</td><td class="num">${dur(b.s)}</td><td class="num">${fmtCred(b.cr / b.n)}</td></tr>`).join("")}</tbody></table></div>` : empty("coins", `No calls in the last ${r} days`, "")}</div>
        <div class="card"><div class="card-h"><div><h3>What calls cost</h3><p>Charged per minute of talk time.</p></div></div><div class="card-b">
          ${pr ? `<div class="grid g2" style="margin-bottom:12px">${Object.entries(pr).filter(([, v]) => v).map(([k, v]) => `<div class="kv" style="grid-template-columns:1fr"><div><small>${esc(k)} voice</small><b class="num">₹${fmtCred(v)}/min</b></div></div>`).join("")}</div>` : `<p style="color:var(--muted);margin-top:0">Ask your account manager for your per-minute rate.</p>`}
          <ul class="clean" style="display:grid;gap:10px">
            <li>✅ <b>Nobody picks up? You pay nothing.</b> <span style="color:var(--muted)">Ringing, busy and unanswered calls are free.</span></li>
            <li>✅ <b>Billed in 30-second blocks.</b> <span style="color:var(--muted)">A call under 30 seconds costs half a minute.</span></li>
            <li>✅ <b>Credits never auto-charge.</b> <span style="color:var(--muted)">Your account manager tops you up.</span></li>
          </ul></div></div>
      </div>`;
  };

  PAGES.settings = () => {
    const m = S.m, mgr = S.cfg.manager;
    return head("gear", "Settings", "Your account, your account manager, and numbers that are never called.") + `
      <div class="grid g2">
        <div class="card"><div class="card-h"><h3>Business</h3></div><div class="card-b"><div class="kv" style="grid-template-columns:1fr">
          <div><small>Business name</small><b>${esc(m.account?.business_name || S.cfg.brandName)}</b></div>
          <div><small>Agents</small><b>${fmtInt(m.employees.length)}</b></div></div></div></div>
        <div class="card"><div class="card-h"><h3>Your account manager</h3></div><div class="card-b" style="display:grid;gap:8px">${mgr ? `${mgr.name ? `<strong>${esc(mgr.name)}</strong>` : ""}${mgr.phone ? `<a class="link" href="tel:${esc(mgr.phone)}">${ic("phone")} ${esc(mgr.phone)}</a>` : ""}${mgr.email ? `<a class="link" href="mailto:${esc(mgr.email)}">${ic("mail")} ${esc(mgr.email)}</a>` : ""}` : `<p style="color:var(--muted);margin:0">Your account manager handles agents, numbers, credits and changes.</p>`}<a class="btn sm" href="#/request" style="justify-self:start">Request a change</a></div></div>
      </div>
      <div class="card mt"><div class="card-h"><div><h3>Do-not-call list</h3><p>These numbers are never called by any agent or campaign.</p></div><div class="right"><span class="badge">${fmtInt(m.dnc.length)}</span></div></div>
        ${m.dnc.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Number</th><th>Reason</th><th>Added</th></tr></thead><tbody>${m.dnc.map((d) => `<tr><td class="mono">${esc(fmtPhone(d.phone))}</td><td>${esc(d.reason || "—")}</td><td style="color:var(--muted)">${ago(d.created_at)}</td></tr>`).join("")}</tbody></table></div>` : empty("ban", "The list is empty", "To stop calls to someone, ask your account manager to add their number.")}</div>
      <div class="card mt"><div class="setting-row"><div><strong>Dark mode</strong><small>Saved on this device.</small></div><div class="ctl"><button class="toggle ${document.documentElement.dataset.theme === "dark" ? "on" : ""}" data-theme-toggle></button></div></div></div>`;
  };

  PAGES.status = () => {
    if (!S.cfg.admin) return PAGES.home();
    const st = S.statusInfo;
    const hook = location.origin + "/api/webhooks/voice";
    return head("code", "Connection", "Only you can see this page. Clients don't.", `<button class="btn" data-refresh>${ic("refresh")} Check now</button>`) + `
      ${S.live.ok === false ? `<div class="err">${esc(S.live.error)}</div>` : ""}${S.live.warning ? `<div class="sample-banner" style="margin:0 0 14px">Partly loaded: ${esc(S.live.warning)}</div>` : ""}
      <div class="grid g4">
        ${stat("Voice backend", S.src === "sample" ? "Sample" : S.live.ok ? "Connected" : S.live.ok === false ? "Error" : "…", S.m.account ? esc(S.m.account.business_name) : "")}
        ${stat("API requests (last minute)", st ? fmtInt(st.requests_last_minute) : "—", st?.rate_limit ? `${fmtInt(st.rate_limit.remaining)} of ${fmtInt(st.rate_limit.limit)} left this minute` : "limit 120 a minute per key")}
        ${stat("Shared refresh", st ? `${st.refresh_seconds}s` : "—", `${st ? fmtInt(st.viewers_live) : 0} open views · last ${S.live.fetchedAt ? ago(S.live.fetchedAt) : "—"}`)}
        ${stat("Webhooks", st?.webhooks?.enabled ? "On" : "Off", st?.webhooks?.last ? `last: ${esc(st.webhooks.last.type)} ${ago(st.webhooks.last.at)}` : "no events yet")}
      </div>
      <div class="grid g2 mt">
        <div class="card"><div class="card-h"><div><h3>How data flows</h3><p>The key stays on the server. Read-only.</p></div></div><div class="card-b">
          <div class="code">Browser ──► /api/snapshot ──► server (shared copy, ${S.cfg.refreshSeconds}s)
                                   └──► voice API  GET /v1/…</div>
          <p style="color:var(--muted);font-size:13px">Each refresh reads new leads (only those since the last one), calls, incoming calls and balance; agents, numbers, campaigns and the do-not-call list every 2 minutes. One copy is shared by every open tab.</p></div></div>
        <div class="card"><div class="card-h"><div><h3>Instant updates (webhooks)</h3><p>Optional — needs a public https address.</p></div></div><div class="card-b" style="font-size:13px;line-height:1.55">
          <ol style="margin:0;padding-left:18px">
            <li>Deploy the dashboard (e.g. Vercel).</li>
            <li>In the voice platform: Developers → Webhooks → Add endpoint. URL: <span class="mono">${esc(hook)}</span></li>
            <li>Tick <b>All events</b> and keep <b>Include call transcripts</b> on.</li>
            <li>Copy the signing secret (<span class="mono">whsec_…</span>) into <span class="mono">WEBHOOK_SECRET</span> and restart.</li>
            <li>Use “Send a test event” — it should show here under Webhooks.</li>
          </ol></div></div>
      </div>
      <div class="card mt"><div class="card-h"><div><h3>Client requests</h3><p>Sent from “Request an agent”. ${S.requests?.webhook ? "Also forwarded to AGENT_REQUEST_WEBHOOK." : "Saved on this server in data/agent-requests.jsonl. Set AGENT_REQUEST_WEBHOOK to get them by email, WhatsApp or Slack."}</p></div><div class="right"><span class="badge">${fmtInt(S.requests?.data?.length || 0)}</span></div></div>
        ${S.requests?.data?.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>When</th><th>From</th><th>Wants</th><th>Details</th></tr></thead><tbody>${S.requests.data.slice(0, 50).map((q) => `<tr><td style="white-space:nowrap;color:var(--muted)">${ago(q.received_at)}</td><td><strong>${esc(q.contact_name || q.business || "—")}</strong><br/><small class="mono" style="color:var(--muted)">${esc(q.contact_phone || "")}</small></td><td>${esc(q.job || "—")}${q.agent_name ? `<br/><small style="color:var(--muted)">Name: ${esc(q.agent_name)} · ${esc(q.language || "")}</small>` : ""}</td><td style="max-width:420px">${esc(q.instructions)}${q.capture ? `<br/><small style="color:var(--muted)">Collect: ${esc(q.capture)}</small>` : ""}</td></tr>`).join("")}</tbody></table></div>` : empty("send", "No requests yet", "When a client sends “Request an agent”, it shows up here.")}</div>
      ${st?.last_error ? `<div class="card mt"><div class="card-b"><b>Last API error:</b> ${esc(st.last_error.status)} ${esc(st.last_error.message)} <span style="color:var(--muted)">(${ago(st.last_error.at)})</span></div></div>` : ""}`;
  };

  // ================================================================ render
  function render() {
    const { page } = route();
    const fn = PAGES[page] || PAGES.home;
    if (!S.m) {
      $("#view").innerHTML = `<div class="grid g4">${Array(4).fill('<div class="card stat"><div class="skeleton" style="width:50%"></div><div class="skeleton" style="width:70%;height:24px;margin-top:10px"></div></div>').join("")}</div>`;
      renderNav();
      return;
    }
    const y = window.scrollY;
    const fid = document.activeElement?.id, caret = document.activeElement?.selectionStart;
    $("#view").innerHTML = (S.src === "live" && S.live.ok === false && page !== "status" ? `<div class="err">Couldn't load your latest data: ${esc(S.live.error)}. Showing what was loaded before.</div>` : "") + fn();
    window.scrollTo(0, y);
    if (fid) { const el = document.getElementById(fid); if (el) { el.focus(); try { el.setSelectionRange(caret, caret); } catch {} } }
    renderNav();
    // Load admin status at most every 10s; re-rendering must not trigger another fetch (that looped forever).
    if (page === "status" && S.cfg.admin && S.src === "live" && !render._st && Date.now() - (S.statusAt || 0) > 10000) {
      render._st = true;
      Promise.all([fetch("/api/status").then((r) => r.json()), fetch("/api/agent-requests").then((r) => r.json()).catch(() => null)])
        .then(([j, rq]) => { S.statusInfo = j; S.requests = rq; S.statusAt = Date.now(); if (route().page === "status") render(); })
        .catch(() => { S.statusAt = Date.now(); })
        .finally(() => (render._st = false));
    }
  }

  // ================================================================ export
  function download(name, rows) {
    const csv = "﻿" + rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("Download started");
  }
  function doExport(kind) {
    const m = S.m;
    const keys = [...new Set(m.convs.flatMap((c) => Object.keys(c.captured)))];
    if (kind === "convs") download("conversations.csv", [["When", "Name", "Phone", "Agent", "Channel", "Outcome", "Hot", "Talk time (s)", "Credits", "Summary", ...keys], ...m.convs.map((c) => [c.at, c.name, c.phone, c.employee, chanLabel(c.channel), (OUT[c.outcome] || [c.outcome])[0], c.hot ? "yes" : "", c.duration, c.credits, c.summary, ...keys.map((k) => c.captured[k] ?? "")])]);
    else if (kind === "leads") download("leads.csv", [["Name", "Phone", "Stage", "Hot", "Agent", "Calls", "Last contact", "Latest summary", ...keys], ...people().map((p) => [p.name, p.phone, p.stage, p.hot ? "yes" : "", p.last.employee, p.convs.length, p.last.at, p.last.summary, ...keys.map((k) => p.captured[k] ?? "")])]);
    else download("agents.csv", [["Agent", "Calls", "Reached", "Qualified", "Credits"], ...m.employees.map((e) => { const x = m.convs.filter((c) => c.employee_id === e.id && within(c.at, S.ui.range)); return [e.name, x.length, x.filter((c) => c.connected).length, x.filter((c) => c.outcome === "qualified").length, x.reduce((a, c) => a + c.credits, 0)]; })]);
  }

  // ================================================================ events
  // Route links ("#/page") are handled here in the capture phase so anchor-scroll
  // scripts (e.g. embedded preview runtimes) don't treat them as CSS selectors.
  window.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.('a[href^="#/"]');
    if (!a) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const href = a.getAttribute("href");
    if (location.hash !== href) location.hash = href;
  }, true);

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-lead],[data-agent],[data-campaign],[data-close],[data-src],[data-tab],[data-range],[data-billrange],[data-leadview],[data-hot],[data-refresh],[data-export],[data-theme-toggle]");
    if (!t) return;
    const ds = t.dataset;
    if (ds.close != null) return closeDrawer();
    if (ds.lead) return openLead(ds.lead);
    if (ds.agent) return openAgent(ds.agent);
    if (ds.campaign) return openCampaign(ds.campaign);
    if (ds.src) return setSource(ds.src);
    if (ds.tab) { S.ui.tab[ds.tab] = ds.val; return render(); }
    if (ds.range) { S.ui.range = +ds.range; return render(); }
    if (ds.billrange) { S.ui.billRange = +ds.billrange; return render(); }
    if (ds.leadview) { S.ui.leadView = ds.leadview; store.set("leadView", ds.leadview); return render(); }
    if (ds.hot != null) { S.ui.hot = !S.ui.hot; return render(); }
    if (ds.refresh != null) { toast("Refreshing…"); S.statusAt = 0; return refresh(); }
    if (ds.export) return doExport(ds.export);
    if (ds.themeToggle != null) { $("#themeBtn").click(); t.classList.toggle("on"); }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "fQ") { S.ui.q = e.target.value; render(); }
    if (e.target.id === "globalSearch") { S.ui.q = e.target.value; if (route().page !== "conversations") location.hash = "#/conversations"; else render(); }
  });
  document.addEventListener("change", (e) => {
    const map = { fCh: "ch", fEmp: "emp", fOut: "out" };
    if (map[e.target.id]) { S.ui[map[e.target.id]] = e.target.value; render(); }
  });
  document.addEventListener("submit", async (e) => {
    if (e.target.id !== "reqForm") return;
    e.preventDefault();
    const btn = e.target.querySelector("button[type=submit]");
    const body = Object.fromEntries(new FormData(e.target).entries());
    if (S.src === "sample") { toast("Sample mode: request not sent"); return; }
    btn.disabled = true;
    try {
      const r = await fetch("/api/agent-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`);
      e.target.reset();
      toast("Request sent — your account manager will be in touch");
    } catch (err) { toast("Couldn't send: " + err.message); }
    btn.disabled = false;
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDrawer();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("#globalSearch").focus(); }
  });
  $("#drawerBackdrop").addEventListener("click", closeDrawer);
  $("#themeBtn").addEventListener("click", () => { const n = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = n; store.set("theme", n); });
  $("#toggleSidebar").addEventListener("click", () => { const sh = $(".shell"); if (window.innerWidth <= 760) sh.classList.toggle("open"); else sh.classList.toggle("collapsed"); });
  $("#bellBtn").addEventListener("click", () => {
    if (!S.m) return;
    const q = S.m.convs.filter((c) => c.outcome === "qualified" && within(c.at, 1)).length;
    const cb = S.m.convs.filter((c) => c.outcome === "callback" && within(c.at, 1)).length;
    toast(q || cb ? `Last 24 hours: ${q} qualified, ${cb} asked for a call back` : "Nothing new in the last 24 hours");
  });
  window.addEventListener("hashchange", () => { closeDrawer(); if (window.innerWidth <= 760) $(".shell").classList.remove("open"); window.scrollTo(0, 0); S.ui.q = ""; render(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && S.src === "live") refresh(); });

  // ================================================================ boot
  document.documentElement.dataset.theme = store.get("theme", "dark");
  (async () => {
    try {
      const r = await fetch("/api/config");
      if (r.status === 401) return signedOut();
      if (r.ok) S.cfg = Object.assign(S.cfg, await r.json());
    } catch {}
    const lo = $("#logoutBtn");
    if (S.cfg.user) { lo.hidden = false; lo.title = "Sign out (" + S.cfg.user.email + ")"; }
    lo.addEventListener("click", async () => { try { await fetch("/api/logout", { method: "POST" }); } catch {} location.href = "/login"; });
    setSource(S.cfg.admin ? store.get("src", "live") : "live");
  })();
})();
