/* Vybeschool AI Voice Desk — front end.
   Data comes from the local server (/api/*), which forwards read-only requests
   to the voice backend. "Sample" mode uses window.SAMPLE instead. */
(function () {
  "use strict";

  // ---------------------------------------------------------------- helpers
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtInt = (n) => (n ?? 0).toLocaleString("en-IN");
  const fmtCred = (n) => (+n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "—");
  const dur = (s) => { s = Math.round(s || 0); if (!s) return "—"; const m = Math.floor(s / 60); return m ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`; };
  const initials = (n) => String(n || "?").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const ago = (iso) => {
    const d = (Date.now() - new Date(iso)) / 1000;
    if (d < 60) return "just now";
    if (d < 3600) return Math.floor(d / 60) + " min ago";
    if (d < 86400) return Math.floor(d / 3600) + " h ago";
    if (d < 172800) return "yesterday";
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  };
  const when = (iso) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const store = {
    get(k, d) { try { const v = localStorage.getItem("vy_" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("vy_" + k, JSON.stringify(v)); } catch {} },
  };
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 2600);
  }

  // ---------------------------------------------------------------- icons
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
    play: '<path d="M7 4v16l13-8z"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    kanban: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    plug: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
  };
  const ic = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24">${P[n] || ""}</svg>`;

  // ---------------------------------------------------------------- navigation
  const NAV = [
    { id: "home", label: "Home", icon: "home" },
    { section: "AI employees" },
    { id: "team", label: "Your team", icon: "team" },
    { id: "hire", label: "Hire an employee", icon: "plus" },
    { section: "Results" },
    { id: "leads", label: "Leads", icon: "leads" },
    { id: "conversations", label: "Conversations", icon: "chat" },
    { id: "performance", label: "Performance", icon: "chart" },
    { section: "Calling" },
    { id: "campaigns", label: "Campaigns", icon: "megaphone" },
    { id: "instant", label: "Instant leads", icon: "zap" },
    { id: "inbound", label: "Incoming calls", icon: "phoneIn" },
    { section: "Workspace" },
    { id: "numbers", label: "Numbers & channels", icon: "hash" },
    { id: "billing", label: "Balance & usage", icon: "coins" },
    { id: "settings", label: "Settings", icon: "gear" },
    { gap: true },
    { id: "developers", label: "Integrations", icon: "code" },
  ];

  function renderNav() {
    const cur = route().page;
    $("#nav").innerHTML = NAV.map((n) => {
      if (n.section) return `<div class="nav-section">${n.section}</div>`;
      if (n.gap) return `<div class="nav-gap"></div>`;
      let count = "";
      if (n.id === "leads" && S.data) count = `<span class="count num">${fmtInt(leadsOf().length)}</span>`;
      if (n.id === "conversations" && S.data) count = `<span class="count num">${fmtInt(S.data.calls.filter((c) => c.status === "completed").length)}</span>`;
      return `<a class="nav-item ${cur === n.id ? "active" : ""}" href="#/${n.id}">${ic(n.icon)}<span>${n.label}</span>${count}</a>`;
    }).join("");
  }

  const route = () => {
    const h = location.hash.replace(/^#\/?/, "");
    const [page, sub] = h.split("/");
    return { page: page || "home", sub };
  };

  // ---------------------------------------------------------------- state & data
  const S = {
    src: store.get("src", "live"),
    data: null,
    live: { ok: null, error: null, lastSync: null, account: null, requests: [] },
    liveTimer: null,
    simTimer: null,
    ui: { range: 30, leadView: store.get("leadView", "pipeline"), leadQ: "", leadCh: "all", leadEmp: "all", leadOut: "all", hotOnly: false, convQ: "", convEmp: "all", convOut: "all", tab: {} },
  };

  async function api(path) {
    const t0 = performance.now();
    let status = 0;
    try {
      const r = await fetch("/api" + path);
      status = r.status;
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`);
      return j;
    } finally {
      S.live.requests.unshift({ path, status, ms: Math.round(performance.now() - t0), at: new Date().toISOString() });
      S.live.requests.length = Math.min(S.live.requests.length, 40);
    }
  }
  async function listAll(path, max = 5) {
    let out = [], after = null;
    for (let i = 0; i < max; i++) {
      const q = `${path}${path.includes("?") ? "&" : "?"}limit=100${after ? "&starting_after=" + encodeURIComponent(after) : ""}`;
      const j = await api(q);
      const data = Array.isArray(j) ? j : j.data || [];
      out = out.concat(data);
      if (!j.has_more) break;
      after = j.next_starting_after || data[data.length - 1]?.id;
      if (!after) break;
    }
    return out;
  }

  // Normalise whatever shape the backend returns into one call model.
  const first = (o, ...keys) => { for (const k of keys) { const v = k.split(".").reduce((a, p) => (a == null ? a : a[p]), o); if (v != null && v !== "") return v; } return null; };
  function normEmployee(e) {
    return {
      id: e.id, name: first(e, "name", "display_name") || "Employee",
      role: first(e, "role", "job", "job_title", "description", "type") || "AI employee",
      channel: String(first(e, "channel", "mode", "job_type", "kind") || "").toLowerCase().includes("inbound") ? "inbound" : String(first(e, "channel", "mode", "job_type", "kind") || "").toLowerCase().includes("instant") ? "instant" : "campaign",
      language: first(e, "language", "languages") || "—",
      voice: first(e, "voice.tier", "voice_tier", "tier", "voice.name", "voice") || "—",
      status: first(e, "status", "state") || "active",
      color: "#22d3b6",
    };
  }
  function normCall(c, empById) {
    const status = String(first(c, "status", "state") || "completed").toLowerCase();
    const rawOutcome = first(c, "outcome", "result", "disposition", "outcome.type");
    const outcome = rawOutcome ? String(typeof rawOutcome === "object" ? rawOutcome.type || rawOutcome.name : rawOutcome).toLowerCase() : null;
    const empId = first(c, "employee_id", "employee.id", "agent_id");
    const tr = first(c, "transcript", "messages", "turns");
    let transcript = [];
    if (Array.isArray(tr)) transcript = tr.map((t) => ({ role: /agent|assistant|bot|employee/i.test(t.role || t.speaker || "") ? "agent" : "user", text: t.text || t.content || t.message || "" }));
    else if (typeof tr === "string") transcript = tr.split(/\n+/).filter(Boolean).map((l) => ({ role: /^(agent|assistant|bot|ai)\s*:/i.test(l) ? "agent" : "user", text: l.replace(/^[^:]{1,20}:\s*/, "") }));
    const direction = String(first(c, "direction") || "outbound").toLowerCase();
    const captured = first(c, "captured", "extracted", "variables", "data", "lead.captured") || {};
    const inprog = ["in_progress", "ringing", "active", "ongoing", "dialing", "queued", "in-progress", "live"].includes(status);
    return {
      id: c.id,
      employee_id: empId,
      employee_name: first(c, "employee_name", "employee.name") || empById[empId]?.name || "Employee",
      name: first(c, "name", "contact.name", "lead.name", "customer_name", "to_name") || "Unknown",
      phone: first(c, "phone", "to", "contact.phone", "lead.phone", "from", "number") || "",
      direction: direction.startsWith("in") ? "inbound" : "outbound",
      channel: direction.startsWith("in") ? "inbound" : first(c, "campaign_id") ? "campaign" : String(first(c, "source", "channel") || "").toLowerCase().includes("instant") ? "instant" : "api",
      campaign_id: first(c, "campaign_id", "campaign.id"),
      status: inprog ? "in_progress" : ["no_answer", "no-answer", "unanswered", "missed"].includes(status) ? "no_answer" : status === "busy" ? "busy" : status === "failed" ? "failed" : "completed",
      outcome: outcome && !["completed"].includes(outcome) ? outcome.replace(/[- ]/g, "_") : null,
      hot: !!first(c, "hot", "is_hot", "lead.hot"),
      sentiment: first(c, "sentiment", "analysis.sentiment") || null,
      duration: +first(c, "duration_seconds", "duration_sec", "duration", "billed_seconds") || 0,
      credits: +first(c, "credits", "credits_used", "cost", "cost_credits", "charged_credits") || 0,
      started_at: first(c, "started_at", "created_at", "created", "start_time") || new Date().toISOString(),
      summary: first(c, "summary", "analysis.summary") || "",
      transcript,
      recording_url: first(c, "recording_url", "recording.url"),
      captured: typeof captured === "object" ? captured : {},
    };
  }

  async function loadLive() {
    try {
      const [me, balance, employees, calls, campaigns, leads] = await Promise.all([
        api("/me"),
        api("/balance").catch(() => null),
        listAll("/employees", 2).catch(() => []),
        listAll("/calls", 5).catch((e) => { throw e; }),
        listAll("/campaigns", 2).catch(() => []),
        listAll("/leads", 3).catch(() => []),
      ]);
      const emps = employees.map(normEmployee);
      const byId = Object.fromEntries(emps.map((e) => [e.id, e]));
      const normCalls = calls.map((c) => normCall(c, byId)).sort((a, b) => new Date(b.started_at) - new Date(a.started_at));
      S.live.ok = true; S.live.error = null; S.live.lastSync = new Date().toISOString();
      S.live.account = me?.account || null;
      return {
        me, balance: balance || { available_credits: 0, held_credits: 0 },
        employees: emps,
        calls: normCalls,
        campaigns: campaigns.map((c) => ({ id: c.id, name: c.name || "Campaign", employee_id: c.employee_id, status: (c.status || "draft").toLowerCase(), total: +(c.total_contacts || c.contacts_count || c.total || 0) })),
        rawLeads: leads,
      };
    } catch (e) {
      S.live.ok = false; S.live.error = e.message;
      return { me: null, balance: { available_credits: 0 }, employees: [], calls: [], campaigns: [], rawLeads: [] };
    }
  }

  function loadSample() {
    const s = window.SAMPLE;
    return { me: s.me, balance: s.balance, employees: s.employees, calls: s.calls, campaigns: s.campaigns, rawLeads: [] };
  }

  async function refresh(silent) {
    if (S.src === "live") S.data = await loadLive();
    else S.data = loadSample();
    paintChrome();
    if (!silent || !document.querySelector(".drawer.open")) render();
  }

  function startTimers() {
    clearInterval(S.liveTimer); clearInterval(S.simTimer);
    if (S.src === "live") {
      S.liveTimer = setInterval(() => refresh(true), 10000);
    } else {
      // Simulated activity so the walkthrough feels alive.
      S.simTimer = setInterval(() => {
        const calls = window.SAMPLE.calls;
        const live = calls.filter((c) => c.status === "in_progress");
        live.forEach((c) => (c.duration += 4));
        if (live.length && Math.random() < 0.35) window.SAMPLE.finishLiveCall(live[Math.floor(Math.random() * live.length)]);
        if (live.length < 3 && Math.random() < 0.45) calls.unshift(window.SAMPLE.makeLiveCall());
        paintChrome();
        const p = route().page;
        if (["home", "conversations", "instant", "inbound"].includes(p) && !document.querySelector(".drawer.open") && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") render();
      }, 4000);
    }
  }

  function setSource(src) {
    S.src = src; store.set("src", src);
    $("#sampleBanner").hidden = src !== "sample";
    document.querySelectorAll("#sourceSwitch button").forEach((b) => b.classList.toggle("on", b.dataset.src === src));
    S.data = null; render(); refresh(); startTimers();
  }

  // ---------------------------------------------------------------- derived data
  function inRange(c, days = S.ui.range) { return Date.now() - new Date(c.started_at) <= days * 86400000; }
  const isConnected = (c) => c.status === "completed" && c.duration > 0;
  const isQualified = (c) => ["qualified", "booked", "converted", "appointment_booked", "success"].includes(c.outcome);
  function leadsOf() {
    if (!S.data) return [];
    const map = new Map();
    for (const c of S.data.calls) {
      if (!c.phone) continue;
      const k = c.phone;
      const L = map.get(k) || { id: k, name: c.name, phone: c.phone, calls: [], employee_name: c.employee_name, employee_id: c.employee_id, channel: c.channel, captured: {} };
      L.calls.push(c);
      map.set(k, L);
    }
    for (const L of map.values()) {
      L.calls.sort((a, b) => new Date(b.started_at) - new Date(a.started_at));
      const last = L.calls[0];
      L.last = last; L.last_at = last.started_at; L.outcome = last.outcome || (last.status === "in_progress" ? "in_call" : last.status);
      L.hot = L.calls.some((c) => c.hot); L.qualified = L.calls.some(isQualified);
      L.captured = Object.assign({}, ...L.calls.slice().reverse().map((c) => c.captured));
      L.stage = L.qualified ? "qualified" : L.outcome === "callback" ? "callback" : ["interested", "in_call"].includes(L.outcome) ? "talking" : ["not_interested", "wrong_number", "do_not_call"].includes(L.outcome) ? "closed" : "new";
    }
    return [...map.values()].sort((a, b) => new Date(b.last_at) - new Date(a.last_at));
  }

  const OUT = {
    qualified: ["Qualified", "ok"], booked: ["Booked", "ok"], interested: ["Interested", "brand"], callback: ["Call back", "warn"],
    not_interested: ["Not interested", "bad"], wrong_number: ["Wrong number", "bad"], no_answer: ["No answer", ""], busy: ["Busy", ""],
    failed: ["Failed", "bad"], in_progress: ["On call", "live"], in_call: ["On call", "live"], new: ["New", ""],
  };
  function outcomeBadge(c) {
    const k = c.status === "in_progress" ? "in_progress" : c.outcome || c.status;
    const [label, cls] = OUT[k] || [String(k || "—").replace(/_/g, " "), ""];
    return `<span class="badge ${cls}">${esc(label)}</span>`;
  }
  const chanLabel = (ch) => ({ campaign: "Campaign", instant: "Instant lead", inbound: "Incoming", api: "API" }[ch] || ch || "—");

  // ---------------------------------------------------------------- chrome
  function paintChrome() {
    const d = S.data;
    const name = (S.src === "live" ? S.live.account?.business_name : null) || "Vybeschool";
    $("#acctName").textContent = name;
    $("#crumb").textContent = name;
    const onCalls = d ? d.calls.filter((c) => c.status === "in_progress").length : 0;
    $("#liveText").textContent = `${onCalls} on call${onCalls === 1 ? "" : "s"}`;
    $("#livePill").classList.toggle("on", onCalls > 0);
    const bal = d?.balance?.available_credits ?? 0;
    $("#balanceCard").innerHTML = `
      <div class="lbl">Balance</div>
      <div class="val num ${bal <= 0 ? "bad" : ""}">${fmtCred(bal)} credits</div>
      <small>${bal <= 0 ? "No balance left: calls pause" : `≈ ${fmtInt(Math.floor(bal / 6.8))} premium minutes`}</small>`;
    renderNav();
  }

  // ---------------------------------------------------------------- drawer
  function openCall(id) {
    const c = S.data.calls.find((x) => x.id === id);
    if (!c) return;
    const cap = Object.entries(c.captured || {}).filter(([, v]) => v != null && v !== "" && typeof v !== "object");
    const bars = Array.from({ length: 60 }, (_, i) => `<i style="height:${20 + Math.abs(Math.sin(i * 1.7 + c.duration)) * 80}%"></i>`).join("");
    $("#drawer").innerHTML = `
      <div class="drawer-h">
        <div class="who"><span class="av">${esc(initials(c.name))}</span><div><strong>${esc(c.name)}</strong><small class="mono">${esc(c.phone)}</small></div></div>
        <div style="margin-left:auto;display:flex;gap:8px;align-items:center">${outcomeBadge(c)}${c.hot ? `<span class="badge hot">${ic("flame")} Hot</span>` : ""}
        <button class="icon-btn" data-close>${ic("x")}</button></div>
      </div>
      <div class="drawer-b">
        <div class="kv">
          <div><small>Employee</small><b>${esc(c.employee_name)}</b></div>
          <div><small>Channel</small><b>${chanLabel(c.channel)}</b></div>
          <div><small>When</small><b>${when(c.started_at)}</b></div>
          <div><small>Duration · credits</small><b class="num">${c.status === "in_progress" ? "Live" : dur(c.duration)} · ${fmtCred(c.credits)}</b></div>
        </div>
        ${c.status === "in_progress" ? `<div class="summary"><span class="badge live">On call now</span> ${esc(c.employee_name)} is talking to ${esc(c.name)}. The summary and transcript appear here when the call ends.</div>` : ""}
        ${c.summary ? `<div><p class="section-t">Summary</p><div class="summary">${esc(c.summary)}</div></div>` : ""}
        ${c.duration > 0 && c.status !== "in_progress" ? `<div><p class="section-t">Recording</p><div class="player">
          ${c.recording_url ? `<audio controls src="${esc(c.recording_url)}" style="width:100%"></audio>` : `<button class="icon-btn" data-norec>${ic("play")}</button><div class="wave">${bars}</div><span class="mono">${dur(c.duration)}</span>`}
        </div></div>` : ""}
        ${cap.length ? `<div><p class="section-t">Captured details</p><dl class="captured">${cap.map(([k, v]) => `<dt>${esc(k.replace(/_/g, " "))}</dt><dd>${esc(v)}</dd>`).join("")}</dl></div>` : ""}
        ${c.transcript.length ? `<div><p class="section-t">Transcript</p><div class="transcript">${c.transcript.map((t) => `<div class="bubble ${t.role}"><span class="who-l">${t.role === "agent" ? esc(c.employee_name) : esc(c.name.split(" ")[0])}</span>${esc(t.text)}</div>`).join("")}</div></div>` : ""}
        ${!c.summary && !c.transcript.length && c.status !== "in_progress" ? `<div class="empty"><p>No conversation on this call (${esc((OUT[c.outcome || c.status] || [c.status])[0])}).</p></div>` : ""}
      </div>`;
    $("#drawer").classList.add("open"); $("#drawer").setAttribute("aria-hidden", "false"); $("#drawerBackdrop").hidden = false;
  }
  function closeDrawer() { $("#drawer").classList.remove("open"); $("#drawer").setAttribute("aria-hidden", "true"); $("#drawerBackdrop").hidden = true; }

  // ---------------------------------------------------------------- building blocks
  const head = (icon, title, sub, actions = "") => `
    <div class="page-head"><div class="page-icon">${ic(icon)}</div><div><h1>${title}</h1><p>${sub}</p></div><div class="actions">${actions}</div></div>`;
  const stat = (k, v, s = "", cls = "") => `<div class="card stat"><div class="k">${k}</div><div class="v num ${cls}">${v}</div>${s ? `<div class="s">${s}</div>` : ""}</div>`;
  const empty = (icon, title, text, action = "") => `<div class="empty"><div class="ico">${ic(icon)}</div><h4>${title}</h4><p>${text}</p>${action}</div>`;
  const tabs = (key, list) => {
    const cur = S.ui.tab[key] || list[0];
    return `<div class="tabs">${list.map((t) => `<button class="tab ${t === cur ? "on" : ""}" data-tab="${key}" data-val="${t}">${t}</button>`).join("")}</div>`;
  };
  const curTab = (key, def) => S.ui.tab[key] || def;
  const liveEmptyHint = () => S.src === "live" ? `<button class="btn sm" data-src="sample">View sample data</button>` : "";

  function callRow(c) {
    return `<tr class="click" data-call="${esc(c.id)}">
      <td><div class="who"><span class="av">${esc(initials(c.name))}</span><div><strong>${esc(c.name)}</strong><small class="mono">${esc(c.phone)}</small></div></div></td>
      <td>${esc(c.employee_name)}</td>
      <td>${chanLabel(c.channel)}</td>
      <td>${outcomeBadge(c)} ${c.hot ? `<span class="badge hot">${ic("flame")}</span>` : ""}</td>
      <td class="num">${c.status === "in_progress" ? `<span class="badge live">Live</span>` : dur(c.duration)}</td>
      <td class="num">${fmtCred(c.credits)}</td>
      <td style="color:var(--muted);white-space:nowrap">${ago(c.started_at)}</td>
    </tr>`;
  }
  const callTable = (rows) => `<div class="table-wrap"><table class="table"><thead><tr><th>Person</th><th>Employee</th><th>Channel</th><th>Outcome</th><th>Duration</th><th>Credits</th><th>When</th></tr></thead><tbody>${rows.map(callRow).join("")}</tbody></table></div>`;

  // ---------------- charts (inline SVG, no libraries)
  function barChart(values, labels, h = 220) {
    const W = 720, H = h, pad = { l: 34, r: 8, t: 10, b: 24 };
    const max = Math.max(1, ...values);
    const step = (W - pad.l - pad.r) / values.length;
    const bw = Math.max(2, step * 0.62);
    const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
    const ticks = [0, Math.ceil(max / 2), max];
    const every = Math.ceil(values.length / 8);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      ${ticks.map((t) => `<line class="gridline" x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${pad.l - 6}" y="${y(t) + 3}" text-anchor="end">${t}</text>`).join("")}
      <g class="bars">${values.map((v, i) => `<rect x="${pad.l + i * step + (step - bw) / 2}" y="${y(v)}" width="${bw}" height="${Math.max(0, H - pad.b - y(v))}" rx="2"><title>${esc(labels[i])}: ${v}</title></rect>`).join("")}</g>
      ${labels.map((l, i) => (i % every === 0 ? `<text class="axis" x="${pad.l + i * step + step / 2}" y="${H - 6}" text-anchor="middle">${esc(l)}</text>` : "")).join("")}
    </svg>`;
  }
  function hbars(rows) {
    const max = Math.max(1, ...rows.map((r) => r[1]));
    return rows.map(([l, n, color]) => `<div class="hbar"><span class="lbl">${esc(l)}</span><span class="track"><span class="fill" style="width:${(n / max) * 100}%;${color ? `background:${color}` : ""}"></span></span><span class="n num">${fmtInt(n)}</span></div>`).join("");
  }

  // ---------------------------------------------------------------- pages
  const PAGES = {};

  PAGES.home = () => {
    const d = S.data, calls = d.calls;
    const today = calls.filter((c) => new Date(c.started_at).toDateString() === new Date().toDateString());
    const live = calls.filter((c) => c.status === "in_progress");
    const recent = calls.slice(0, 8);
    const mode = S.ui.homeMode || "instant";
    return `
      <div class="hero">
        <h2>What should your next AI employee do? <span class="accent">in English ▾</span></h2>
        <textarea id="heroText" placeholder="Call every new enquiry from our Instagram ad, ask which class they're interested in, and book a campus visit…"></textarea>
        <div class="hero-row">
          <button class="btn sm" data-go="hire">${ic("grid")} Templates</button>
          <span style="margin-left:auto"></span>
          <button class="icon-btn" title="Speak">${ic("mic")}</button>
          <button class="btn primary" data-hire>Continue ${ic("arrow")}</button>
        </div>
        <div class="modes">
          ${[["instant", "zap", "Instant", "Calls new leads in seconds"], ["bulk", "megaphone", "Bulk", "Works through a list"], ["inbound", "phoneIn", "Inbound", "Answers your incoming calls"]].map(([k, i, t, s]) => `
            <button class="mode ${mode === k ? "on" : ""}" data-mode="${k}"><span class="mi">${ic(i)}</span><span><strong>${t}</strong><small>${s}</small></span></button>`).join("")}
        </div>
      </div>

      <div class="grid g4 mt">
        ${stat("Calls today", fmtInt(today.length), `${fmtInt(live.length)} live right now`)}
        ${stat("Connected", pct(today.filter(isConnected).length, today.length), `${fmtInt(today.filter(isConnected).length)} picked up`)}
        ${stat("Minutes today", fmtInt(Math.round(today.reduce((a, c) => a + c.duration, 0) / 60)), `${fmtCred(today.reduce((a, c) => a + c.credits, 0))} credits`)}
        ${stat("Qualified today", fmtInt(today.filter(isQualified).length), `${fmtInt(today.filter((c) => c.hot).length)} hot`, "ok")}
      </div>

      <div class="grid g-main mt">
        <div class="card">
          <div class="card-h"><div><h3>Live activity</h3><p>Every call your employees make or answer, as it happens.</p></div>
            <div class="right">${live.length ? `<span class="badge live">${live.length} live</span>` : ""}<a class="btn sm" href="#/conversations">View all</a></div></div>
          ${recent.length ? `<div class="feed">${recent.map((c) => `
            <div class="feed-item" data-call="${esc(c.id)}">
              <div class="who"><span class="av">${esc(initials(c.name))}</span><div><strong>${esc(c.name)}</strong><small>${esc(c.employee_name)} · ${chanLabel(c.channel)}</small></div></div>
              <div class="t">${outcomeBadge(c)}<div style="margin-top:4px">${c.status === "in_progress" ? dur(c.duration) || "Dialling…" : ago(c.started_at)}</div></div>
            </div>`).join("")}</div>` : empty("phone", "No calls yet", S.src === "live" ? "Calls placed through your AI employees will stream in here automatically (checked every 10 seconds)." : "No sample calls.", liveEmptyHint())}
        </div>
        <div class="card">
          <div class="card-h"><div><h3>Campaigns</h3><p>Progress through each list.</p></div><div class="right"><a class="btn sm" href="#/campaigns">Open</a></div></div>
          <div class="card-b">${d.campaigns.length ? d.campaigns.map((cp) => {
            const done = calls.filter((c) => c.campaign_id === cp.id).length;
            const total = Math.max(cp.total, done);
            return `<div style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;margin-bottom:6px"><strong style="font-size:13px">${esc(cp.name)}</strong><span class="num" style="color:var(--muted);font-size:12px">${fmtInt(done)}/${fmtInt(total)}</span></div><div class="progress"><span style="width:${total ? (done / total) * 100 : 0}%"></span></div></div>`;
          }).join("") : empty("megaphone", "No campaigns yet", "Upload a list and an employee works through it in your calling hours.")}</div>
        </div>
      </div>

      <h3 style="margin:26px 0 12px">Templates</h3>
      <div class="tpl-grid">
        ${[["🎓", "Admission enquiries", "Call every enquiry, answer fee & timing questions, book a campus visit."], ["🧪", "Demo class booking", "Invite interested parents to a free demo class and confirm the slot."], ["💳", "Fee reminders", "Polite reminders before the due date, with payment-link follow-up on WhatsApp."], ["📞", "Front-desk receptionist", "Answer incoming calls 24×7, take messages and book visits."], ["🔁", "Re-engage old leads", "Reach last year's enquiries about the new batch."], ["⭐", "Feedback calls", "Ask parents for feedback after the first month and flag concerns."]]
          .map(([e, t, s]) => `<button class="tpl" data-hire><span class="ti">${e}</span><strong>${t}</strong><small>${s}</small></button>`).join("")}
      </div>`;
  };

  PAGES.team = () => {
    const d = S.data;
    if (!d.employees.length) return head("team", "Your team", "The AI employees working for you.", `<a class="btn primary" href="#/hire">${ic("plus")} Hire an employee</a>`) +
      `<div class="card">${empty("team", "No employees yet", "Hire your first AI employee — building and testing is free; you only pay for real call minutes.", `<a class="btn primary" href="#/hire">Hire your first</a> ${liveEmptyHint()}`)}</div>`;
    return head("team", "Your team", `${d.employees.length} AI employees working for you.`, `<a class="btn primary" href="#/hire">${ic("plus")} Hire an employee</a>`) + `
      <div class="grid g3">${d.employees.map((e) => {
        const cs = d.calls.filter((c) => c.employee_id === e.id && inRange(c, 30));
        const live = d.calls.some((c) => c.employee_id === e.id && c.status === "in_progress");
        return `<div class="card emp">
          <div class="emp-top"><div class="emp-av" style="background:${esc(e.color)}">${esc(initials(e.name))}</div>
            <div><strong style="font-size:15px">${esc(e.name)}</strong><div style="color:var(--muted);font-size:12.5px">${esc(e.role)}</div></div>
            <div style="margin-left:auto">${live ? `<span class="badge live">On call</span>` : e.status === "active" ? `<span class="badge ok">Active</span>` : `<span class="badge warn">${esc(e.status)}</span>`}</div></div>
          <div class="emp-meta"><span class="badge">${chanLabel(e.channel)}</span><span class="badge">${esc(e.language)}</span><span class="badge brand">${esc(e.voice)} voice</span></div>
          <div class="emp-stats"><div><b class="num">${fmtInt(cs.length)}</b>calls · 30d</div><div><b class="num">${pct(cs.filter(isConnected).length, cs.length)}</b>connected</div><div><b class="num">${fmtInt(cs.filter(isQualified).length)}</b>qualified</div></div>
        </div>`;
      }).join("")}</div>`;
  };

  PAGES.hire = () => head("plus", "Hire an employee", "Describe the job in plain words — your employee is ready to test in minutes.") + `
    <div class="grid g-main">
      <div class="card"><div class="card-b" style="display:grid;gap:16px">
        <div class="field"><label>What's the job?</label><select class="select" id="hireJob"><option>Call new enquiries instantly</option><option>Work through a calling list</option><option>Answer incoming calls</option></select></div>
        <div class="grid g2"><div class="field"><label>Employee name</label><input class="input" value="Ananya" /></div>
        <div class="field"><label>Language</label><select class="select"><option>Telugu + English</option><option>English</option><option>Hindi + English</option><option>Telugu</option></select></div></div>
        <div class="field"><label>Instructions</label><textarea class="input" style="height:120px;padding:10px">${esc(S.ui.heroText || "Call every new admission enquiry within a minute. Ask the student's class and preferred batch, answer fee questions from our fee sheet, and book a campus visit. Send the brochure on WhatsApp if they want to think about it.")}</textarea></div>
        <div class="field"><label>Details to capture</label><div class="emp-meta">${["Student name", "Class", "Course", "Preferred batch", "Visit slot", "City"].map((x) => `<span class="badge brand">${x}</span>`).join("")}</div></div>
        <div style="display:flex;gap:8px"><button class="btn primary" data-demo="Employee creation is switched off in this preview.">Create employee</button><button class="btn" data-demo="Test calls are switched off in this preview.">${ic("phone")} Test call</button></div>
      </div></div>
      <div class="card"><div class="card-h"><h3>How it works</h3></div><div class="card-b"><div class="steps" style="grid-template-columns:1fr">
        <div class="step"><div class="n">1</div><strong>Describe the job</strong><br/><small>Plain language, any of 3 languages.</small></div>
        <div class="step"><div class="n">2</div><strong>Test it yourself</strong><br/><small>Ring your own phone or test in the browser — free.</small></div>
        <div class="step"><div class="n">3</div><strong>Go live</strong><br/><small>Connect a lead source, upload a list or attach your number.</small></div>
      </div></div></div>
    </div>`;

  PAGES.leads = () => {
    const d = S.data, u = S.ui;
    let leads = leadsOf();
    const all = leads;
    if (u.leadQ) { const q = u.leadQ.toLowerCase(); leads = leads.filter((l) => (l.name + l.phone + JSON.stringify(l.captured)).toLowerCase().includes(q)); }
    if (u.leadCh !== "all") leads = leads.filter((l) => l.channel === u.leadCh);
    if (u.leadEmp !== "all") leads = leads.filter((l) => l.employee_id === u.leadEmp);
    if (u.leadOut !== "all") leads = leads.filter((l) => l.stage === u.leadOut);
    if (u.hotOnly) leads = leads.filter((l) => l.hot);
    const v = u.leadView;
    const stages = [["new", "New / not reached"], ["talking", "Talking"], ["callback", "Call back"], ["qualified", "Qualified"]];
    const card = (l) => `<div class="lead-card" data-call="${esc(l.last.id)}"><strong>${esc(l.name)} ${l.hot ? `<span class="badge hot">${ic("flame")}</span>` : ""}</strong><small>${esc(l.captured.course || l.captured.interest || l.phone)}</small><div class="row"><small>${esc(l.employee_name)}</small><small>${ago(l.last_at)}</small></div></div>`;
    let body;
    if (!all.length) body = `<div class="card">${empty("leads", "No leads yet", "Everyone your employees call or answer lands here — with the outcome, the details they captured, and a full transcript.", `<a class="btn" href="#/team">Go to my employees</a> ${liveEmptyHint()}`)}</div>`;
    else if (v === "pipeline") body = `<div class="pipeline">${stages.map(([k, t]) => { const ls = leads.filter((l) => l.stage === k); return `<div class="col"><h4><span>${t}</span><span class="num">${ls.length}</span></h4>${ls.slice(0, 40).map(card).join("")}</div>`; }).join("")}</div>`;
    else if (v === "cards") body = `<div class="grid g3">${leads.slice(0, 60).map((l) => `<div class="card emp click" data-call="${esc(l.last.id)}" style="cursor:pointer"><div class="emp-top"><span class="who"><span class="av">${esc(initials(l.name))}</span></span><div><strong>${esc(l.name)}</strong><div class="mono" style="color:var(--muted)">${esc(l.phone)}</div></div><div style="margin-left:auto">${outcomeBadge(l.last)}</div></div><div style="color:var(--muted);font-size:13px;line-height:1.45">${esc(l.last.summary || "No conversation yet.")}</div><div class="emp-meta">${Object.entries(l.captured).filter(([, x]) => typeof x !== "object").slice(0, 3).map(([, x]) => `<span class="badge">${esc(x)}</span>`).join("")}</div></div>`).join("")}</div>`;
    else {
      const list = v === "priority" ? leads.slice().sort((a, b) => (b.hot - a.hot) || (b.qualified - a.qualified) || ((b.stage === "callback") - (a.stage === "callback"))) : leads;
      body = `<div class="card table-wrap"><table class="table"><thead><tr><th>Lead</th><th>Interest</th><th>Employee</th><th>Status</th><th>Calls</th><th>Last contact</th></tr></thead><tbody>${list.slice(0, 200).map((l) => `<tr class="click" data-call="${esc(l.last.id)}"><td><div class="who"><span class="av">${esc(initials(l.name))}</span><div><strong>${esc(l.name)} ${l.hot ? `<span class="badge hot">${ic("flame")}</span>` : ""}</strong><small class="mono">${esc(l.phone)}</small></div></div></td><td>${esc(l.captured.course || "—")}</td><td>${esc(l.employee_name)}</td><td>${outcomeBadge(l.last)}</td><td class="num">${l.calls.length}</td><td style="color:var(--muted)">${ago(l.last_at)}</td></tr>`).join("")}</tbody></table></div>`;
    }
    return head("leads", "Leads & results", "Everyone your employees have spoken with.", `<button class="btn" data-refresh>${ic("refresh")}</button><button class="btn" data-export="leads">${ic("download")} Export</button>`) + `
      <div class="grid g4" style="margin-bottom:14px">
        ${stat("Total leads", fmtInt(all.length))}${stat("Qualified", fmtInt(all.filter((l) => l.qualified).length), "", "ok")}
        ${stat("Pending call-back", fmtInt(all.filter((l) => l.stage === "callback").length), "", "brand")}${stat("Hot leads", fmtInt(all.filter((l) => l.hot).length), "", "hot")}
      </div>
      <div class="filters">
        <input class="input grow" placeholder="Search name, phone or captured info…" id="leadQ" value="${esc(u.leadQ)}" />
        <div class="seg">${[["pipeline", "kanban", "Pipeline"], ["list", "list", "List"], ["cards", "grid", "Cards"], ["priority", "flame", "Priority"]].map(([k, i, t]) => `<button class="${v === k ? "on" : ""}" data-leadview="${k}">${t}</button>`).join("")}</div>
      </div>
      <div class="filters">
        <select class="select" id="leadCh"><option value="all">All channels</option>${["campaign", "instant", "inbound", "api"].map((c) => `<option value="${c}" ${u.leadCh === c ? "selected" : ""}>${chanLabel(c)}</option>`).join("")}</select>
        <select class="select" id="leadEmp"><option value="all">All employees</option>${d.employees.map((e) => `<option value="${esc(e.id)}" ${u.leadEmp === e.id ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select>
        <select class="select" id="leadOut"><option value="all">All outcomes</option>${stages.concat([["closed", "Closed"]]).map(([k, t]) => `<option value="${k}" ${u.leadOut === k ? "selected" : ""}>${t}</option>`).join("")}</select>
        <button class="btn ${u.hotOnly ? "primary" : ""}" data-hotonly>${ic("flame")} Hot only</button>
        <span style="color:var(--muted);margin-left:auto">Showing <b class="num">${fmtInt(leads.length)}</b> leads</span>
      </div>
      ${body}`;
  };

  PAGES.conversations = () => {
    const d = S.data, u = S.ui;
    let calls = d.calls;
    if (u.convQ) { const q = u.convQ.toLowerCase(); calls = calls.filter((c) => (c.name + c.phone + c.summary).toLowerCase().includes(q)); }
    if (u.convEmp !== "all") calls = calls.filter((c) => c.employee_id === u.convEmp);
    if (u.convOut !== "all") calls = calls.filter((c) => (c.outcome || c.status) === u.convOut);
    return head("chat", "Conversations", "Every call your employees handled.", `<button class="btn" data-refresh>${ic("refresh")} Refresh</button><button class="btn primary" data-export="calls">${ic("download")} Export CSV</button>`) + `
      <p style="color:var(--muted);margin:-8px 0 14px">Call recordings are deleted automatically after a while; the transcript and summary stay for as long as your account is active.</p>
      <div class="grid g3" style="margin-bottom:14px">
        ${stat("Calls", fmtInt(d.calls.length), "All time")}${stat("Qualified people", fmtInt(d.calls.filter(isQualified).length), "All time", "ok")}${stat("Spent", fmtCred(d.calls.reduce((a, c) => a + c.credits, 0)) + " credits", "All time")}
      </div>
      ${d.calls.length ? `
      <div class="filters">
        <input class="input grow" id="convQ" placeholder="Search name, phone or summary…" value="${esc(u.convQ)}" />
        <select class="select" id="convEmp"><option value="all">All employees</option>${d.employees.map((e) => `<option value="${esc(e.id)}" ${u.convEmp === e.id ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select>
        <select class="select" id="convOut"><option value="all">All outcomes</option>${Object.keys(OUT).filter((k) => !["in_call", "new"].includes(k)).map((k) => `<option value="${k}" ${u.convOut === k ? "selected" : ""}>${OUT[k][0]}</option>`).join("")}</select>
      </div>
      <div class="card">${calls.length ? callTable(calls.slice(0, 200)) : empty("chat", "No matches", "Try a different search or filter.")}</div>` :
      `<div class="card">${empty("chat", "No conversations yet", "Your call transcripts and recordings land here once your employees start talking to real people.", `<a class="btn primary" href="#/team">Go to my employees</a> ${liveEmptyHint()}`)}</div>`}`;
  };

  PAGES.performance = () => {
    const d = S.data, r = S.ui.range;
    const cs = d.calls.filter((c) => inRange(c, r) && c.status !== "in_progress");
    const prev = d.calls.filter((c) => !inRange(c, r) && inRange(c, r * 2));
    const conn = cs.filter(isConnected), qual = cs.filter(isQualified);
    const days = Array.from({ length: r }, (_, i) => { const dt = new Date(); dt.setHours(0, 0, 0, 0); dt.setDate(dt.getDate() - (r - 1 - i)); return dt; });
    const perDay = days.map((dt) => cs.filter((c) => new Date(c.started_at).toDateString() === dt.toDateString()).length);
    const dayLbl = days.map((dt) => dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" }));
    const hours = Array.from({ length: 13 }, (_, i) => i + 8);
    const perHour = hours.map((h) => cs.filter((c) => new Date(c.started_at).getHours() === h).length);
    const outs = {}; cs.forEach((c) => { const k = c.outcome || c.status; outs[k] = (outs[k] || 0) + 1; });
    const chans = {}; cs.forEach((c) => (chans[c.channel] = (chans[c.channel] || 0) + 1));
    const delta = (a, b) => (b ? `${a >= b ? "▲" : "▼"} ${Math.abs(Math.round(((a - b) / b) * 100))}% vs prior period` : "no prior period");
    const board = d.employees.map((e) => { const x = cs.filter((c) => c.employee_id === e.id); return { e, n: x.length, q: x.filter(isQualified).length, c: x.filter(isConnected).length, m: x.reduce((a, c) => a + c.duration, 0), cr: x.reduce((a, c) => a + c.credits, 0) }; }).sort((a, b) => b.q - a.q);
    const funnel = [["Called", cs.length], ["Connected", conn.length], ["Conversations", conn.filter((c) => c.duration >= 30).length], ["Qualified", qual.length]];
    return head("chart", "Performance", `Last ${r} days · ${fmtInt(cs.length)} calls`, `<button class="btn" data-refresh>${ic("refresh")}</button>`) + `
      <div class="filters"><div class="seg">${[7, 30, 90].map((n) => `<button class="${r === n ? "on" : ""}" data-range="${n}">Last ${n} days</button>`).join("")}</div></div>
      <div class="grid g4">
        ${stat("Calls", fmtInt(cs.length), delta(cs.length, prev.length))}
        ${stat("Connect rate", pct(conn.length, cs.length), `${fmtInt(conn.length)} connected`)}
        ${stat("Conversion", pct(qual.length, conn.length), `${fmtInt(qual.length)} qualified`, "ok")}
        ${stat("Avg call length", dur(conn.length ? conn.reduce((a, c) => a + c.duration, 0) / conn.length : 0), `${fmtInt(Math.round(conn.reduce((a, c) => a + c.duration, 0) / 60))} min total`)}
      </div>
      <div class="grid g3 mt">
        ${stat("Leads", fmtInt(new Set(cs.map((c) => c.phone)).size), `${fmtInt(qual.length)} qualified`)}
        ${stat("Success rate", pct(cs.filter((c) => c.status !== "failed").length, cs.length), "clean calls")}
        ${stat("Spent", fmtCred(cs.reduce((a, c) => a + c.credits, 0)) + " credits", delta(cs.reduce((a, c) => a + c.credits, 0), prev.reduce((a, c) => a + c.credits, 0)))}
      </div>
      <div class="grid g-main mt">
        <div class="card"><div class="card-h"><div><h3>Calls over time</h3><p>India time, per day.</p></div></div><div class="card-b">${cs.length ? barChart(perDay, dayLbl) : empty("chart", "No call activity in this range", "")}</div></div>
        <div class="card"><div class="card-h"><h3>Conversion funnel</h3></div><div class="card-b">${cs.length ? funnel.map(([l, n]) => `<div class="funnel-row"><span class="lbl">${l}</span><span class="bar" style="width:${(n / Math.max(1, cs.length)) * 70}%"></span><span class="n num">${fmtInt(n)}</span></div>`).join("") : empty("chart", "No calls in this range", "")}</div></div>
      </div>
      <div class="grid g2 mt">
        <div class="card"><div class="card-h"><h3>Outcomes</h3></div><div class="card-b">${Object.keys(outs).length ? hbars(Object.entries(outs).sort((a, b) => b[1] - a[1]).map(([k, n]) => [(OUT[k] || [k])[0], n])) : empty("chart", "No outcomes in this range", "")}</div></div>
        <div class="card"><div class="card-h"><h3>By channel</h3></div><div class="card-b">${Object.keys(chans).length ? hbars(Object.entries(chans).map(([k, n]) => [chanLabel(k), n, "var(--brand-2)"])) : empty("chart", "No calls in this range", "")}</div></div>
      </div>
      <div class="card mt"><div class="card-h"><div><h3>Busiest hours</h3><p>India time. Each bar is the hour starting at the label.</p></div></div><div class="card-b">${cs.length ? barChart(perHour, hours.map((h) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`), 180) : empty("chart", "No data yet", "")}</div></div>
      <div class="card mt"><div class="card-h"><h3>Employee leaderboard</h3><div class="right"><button class="btn sm" data-export="leaderboard">${ic("download")} Export leaderboard</button></div></div>
        ${board.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Employee</th><th>Calls</th><th>Connected</th><th>Qualified</th><th>Minutes</th><th>Credits</th></tr></thead><tbody>${board.map((b, i) => `<tr><td><div class="who"><span class="av">${i + 1}</span><div><strong>${esc(b.e.name)}</strong><small>${esc(b.e.role)}</small></div></div></td><td class="num">${fmtInt(b.n)}</td><td class="num">${pct(b.c, b.n)}</td><td class="num">${fmtInt(b.q)}</td><td class="num">${fmtInt(Math.round(b.m / 60))}</td><td class="num">${fmtCred(b.cr)}</td></tr>`).join("")}</tbody></table></div>` : empty("team", "No employees yet", "", liveEmptyHint())}</div>`;
  };

  PAGES.campaigns = () => {
    const d = S.data;
    if (curTab("campaigns", "Campaigns") === "Lists") return head("megaphone", "Campaigns", "Call a list in your calling hours, with retries.", `<button class="btn" data-tab="campaigns" data-val="Campaigns">Back to campaigns</button>`) +
      `<div class="card">${empty("list", "Contact lists", "Upload a CSV or Excel sheet with names and numbers. Duplicates and do-not-call numbers are removed automatically.", `<button class="btn primary" data-demo="Uploads are switched off in this preview.">Upload a list</button>`)}</div>`;
    return head("megaphone", "Campaigns", "Call a list in your calling hours, with retries.", `<button class="btn" data-tab="campaigns" data-val="Lists">${ic("list")} Lists</button><button class="btn primary" data-demo="Creating campaigns is switched off in this preview.">${ic("plus")} New campaign</button>`) +
      (d.campaigns.length ? `<div class="card table-wrap"><table class="table"><thead><tr><th>Campaign</th><th>Employee</th><th>Status</th><th>Progress</th><th>Connected</th><th>Qualified</th></tr></thead><tbody>${d.campaigns.map((cp) => {
        const cs = d.calls.filter((c) => c.campaign_id === cp.id); const total = Math.max(cp.total, cs.length);
        const emp = d.employees.find((e) => e.id === cp.employee_id);
        const st = { running: "ok", active: "ok", paused: "warn", completed: "brand" }[cp.status] || "";
        return `<tr><td><strong>${esc(cp.name)}</strong></td><td>${esc(emp?.name || "—")}</td><td><span class="badge ${st}">${esc(cp.status)}</span></td><td style="min-width:160px"><div class="progress"><span style="width:${total ? (cs.length / total) * 100 : 0}%"></span></div><small class="num" style="color:var(--muted)">${fmtInt(cs.length)} / ${fmtInt(total)}</small></td><td class="num">${pct(cs.filter(isConnected).length, cs.length)}</td><td class="num">${fmtInt(cs.filter(isQualified).length)}</td></tr>`;
      }).join("")}</tbody></table></div>` :
      `<div class="card">${empty("megaphone", "No campaigns yet", "Campaigns are run by an employee whose job is calling a list. Hire one first — building is free.", `<a class="btn primary" href="#/hire">${ic("plus")} Hire a list-calling employee</a> ${liveEmptyHint()}`)}</div>`);
  };

  PAGES.instant = () => {
    const d = S.data, t = curTab("instant", "Activity");
    const cs = d.calls.filter((c) => c.channel === "instant" || c.channel === "api");
    const hasEmp = d.employees.some((e) => e.channel === "instant");
    let body = "";
    if (t === "Activity") body = cs.length ? `<div class="card">${callTable(cs.slice(0, 100))}</div>` : `
      <div class="card" style="padding:20px"><p class="section-t" style="color:var(--brand-ink)">Instant leads</p><h2 style="margin:0 0 16px">A lead lands, the call is already dialling.</h2>
      <div class="steps"><div class="step"><div class="n">1</div><strong>A lead arrives</strong><br/><small>From your ad, form or CRM</small></div><div class="step"><div class="n">2</div><strong>Your employee calls</strong><br/><small>Right away</small></div><div class="step"><div class="n">3</div><strong>You see the result</strong><br/><small>Right here</small></div></div>
      <div style="margin-top:16px;display:flex;gap:8px"><button class="btn primary" data-demo="Connecting sources is switched off in this preview.">${ic("plug")} Connect a source</button>${liveEmptyHint()}</div></div>`;
    else if (t === "Analytics") {
      const conn = cs.filter(isConnected);
      body = `<div class="grid g4">${stat("Leads called", fmtInt(cs.length))}${stat("Avg time to call", cs.length ? "38s" : "—", "from lead arriving")}${stat("Connected", pct(conn.length, cs.length))}${stat("Qualified", fmtInt(cs.filter(isQualified).length), "", "ok")}</div>`;
    } else if (t === "Queue") {
      const q = cs.filter((c) => c.status === "in_progress");
      body = `<div class="card">${q.length ? callTable(q) : empty("clock", "Queue is empty", "New leads are called within seconds, so the queue is usually empty. Leads that arrive outside calling hours wait here.")}</div>`;
    } else {
      body = `<div class="grid g3">${[["Facebook / Instagram lead ads", "Meta"], ["Website form (webhook)", "Any form"], ["Google Sheets", "New row = new lead"], ["Zoho / LeadSquared CRM", "CRM"], ["Zapier / Make / n8n", "Automation"], ["API", "POST /calls"]].map(([n, s]) => `<div class="card emp"><strong>${n}</strong><small style="color:var(--muted)">${s}</small><button class="btn sm" data-demo="Connecting sources is switched off in this preview.">Connect</button></div>`).join("")}</div>`;
    }
    return head("zap", "Instant leads", "Every new lead, called while they still remember you.", `<button class="btn" data-refresh>${ic("refresh")}</button><button class="btn primary" data-demo="Connecting sources is switched off in this preview.">${ic("plug")} Connect a source</button>`) +
      tabs("instant", ["Activity", "Analytics", "Queue", "Sources"]) +
      (!hasEmp && S.data.employees.length === 0 ? `<div class="sample-banner" style="margin:0 0 14px">Add an instant-lead employee first. <a class="link" href="#/hire">Add one</a></div>` : "") + body;
  };

  PAGES.inbound = () => {
    const d = S.data, t = curTab("inbound", "Overview");
    const cs = d.calls.filter((c) => c.direction === "inbound");
    const rec = d.employees.filter((e) => e.channel === "inbound");
    const today = cs.filter((c) => new Date(c.started_at).toDateString() === new Date().toDateString());
    const ready = rec.length > 0;
    let body = "";
    if (t === "Overview") body = `
      <div class="grid g-main">
        <div class="card"><div class="card-h"><h3>Who answers</h3></div>${rec.length ? `<div class="card-b">${rec.map((e) => `<div class="who" style="margin-bottom:10px"><span class="av" style="background:${esc(e.color)};color:#fff">${esc(initials(e.name))}</span><div><strong>${esc(e.name)}</strong><small>${esc(e.role)} · ${esc(e.language)}</small></div><span class="badge ok" style="margin-left:auto">Answering</span></div>`).join("")}</div>` : empty("phoneIn", "Nobody is answering your calls yet", "Hire a receptionist, then attach your number.", `<a class="btn primary" href="#/hire">Hire a receptionist</a>`)}</div>
        <div class="card"><div class="card-h"><div><h3>Hear it yourself</h3><p>Ring your number, or test in the browser.</p></div></div><div class="card-b"><button class="btn" data-demo="Test calls are switched off in this preview.">${ic("phone")} Test call</button></div></div>
      </div>
      <div class="card mt"><div class="card-h"><h3>Recent incoming calls</h3></div>${cs.length ? callTable(cs.slice(0, 10)) : empty("phoneIn", "No incoming calls yet", "")}</div>`;
    else if (t === "Calls") body = `<div class="card">${cs.length ? callTable(cs) : empty("phoneIn", "No incoming calls yet", "")}</div>`;
    else if (t === "Messages") { const m = cs.filter((c) => c.outcome === "callback" || c.outcome === "interested"); body = `<div class="card">${m.length ? callTable(m) : empty("chat", "No messages", "Messages your receptionist takes for you appear here.")}</div>`; }
    else { const m = cs.filter((c) => c.status === "no_answer"); body = `<div class="card">${m.length ? callTable(m) : empty("phoneIn", "No missed callers", "Callers who hung up before anyone answered appear here, so you can call them back.")}</div>`; }
    return head("phoneIn", "Incoming calls", "Calls to your number, answered.", `<button class="btn" data-refresh>${ic("refresh")}</button>`) + `
      <div style="margin:-8px 0 16px"><span class="badge ${ready ? "ok" : "bad"}">${ready ? "Answering" : "Not answering"}</span> <span style="color:var(--muted)">· <b class="num">${fmtInt(today.length)}</b> answered today</span></div>
      ${ready ? "" : `<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Not answering yet</h3><div class="right"><small class="num" style="color:var(--muted)">0/3 done</small></div></div><ul class="clean checklist">
        <li><span class="circ"></span><div><strong>Get a phone number</strong><small>So people can call you.</small></div><a class="btn sm" href="#/numbers">Get a number</a></li>
        <li><span class="circ"></span><div><strong>Hire a receptionist</strong><small>Answers calls, books and takes messages.</small></div><a class="btn sm" href="#/hire">Hire a receptionist</a></li>
        <li><span class="circ"></span><div><strong>Attach it to your number</strong><small>Pair a working receptionist with an active number.</small></div></li></ul></div>`}
      ${tabs("inbound", ["Overview", "Calls", "Messages", "Missed callers"])}${body}`;
  };

  PAGES.numbers = () => {
    const sel = S.ui.numPick;
    const nums = Array.from({ length: 10 }, (_, i) => `+91 94400 ${String(31000 + i * 137).slice(0, 5)}`);
    return head("hash", "Numbers & channels", "Your number is who customers see.") + `
      <div class="card" style="margin-bottom:14px">${S.src === "sample" ? `<div class="card-b"><div class="who"><span class="av">${ic("phone")}</span><div><strong class="mono" style="font-size:14px">+91 94400 31000</strong><small>Mobile · attached to Meera (receptionist) and Ananya (campaigns)</small></div><span class="badge ok" style="margin-left:auto">Active</span></div></div>` : empty("hash", "No number yet", "You need one to go live. Until then, test calls use a shared line.")}</div>
      <div class="grid g-main">
        <div class="card"><div class="card-h"><h3>Choose a number</h3><div class="right"><div class="seg"><button class="on">Mobile</button><button>Landline</button></div></div></div>
          <div class="card-b" style="padding-bottom:0"><input class="input" style="width:100%" placeholder="Search digits, e.g. 786" /></div>
          <ul class="clean checklist">${nums.map((n) => `<li><span class="circ ${sel === n ? "done" : ""}" data-pick="${n}" style="cursor:pointer"></span><strong class="mono" style="font-size:13.5px">${n}</strong><small style="margin-left:auto">Mobile · 649 credits/mo</small></li>`).join("")}</ul>
          <div class="card-b"><button class="btn primary" ${sel ? "" : "disabled"} data-demo="Buying numbers is switched off in this preview.">Get this number</button></div>
        </div>
        <div class="card"><div class="card-h"><div><h3>Calls at once</h3><p>${S.src === "sample" ? 3 : 0} of 8 calls at once</p></div></div><div class="card-b"><div class="progress"><span style="width:${S.src === "sample" ? 37 : 0}%"></span></div><p style="color:var(--muted);font-size:12.5px">How many calls your employees can be on at the same time across all numbers.</p></div></div>
      </div>`;
  };

  PAGES.billing = () => {
    const d = S.data, r = S.ui.billRange || 30;
    const cs = d.calls.filter((c) => inRange(c, r));
    const bal = d.balance?.available_credits ?? 0;
    const day = d.calls.filter((c) => inRange(c, 1));
    const byEmp = d.employees.map((e) => { const x = cs.filter((c) => c.employee_id === e.id); return { e, cr: x.reduce((a, c) => a + c.credits, 0), n: x.length, m: x.reduce((a, c) => a + c.duration, 0) }; }).sort((a, b) => b.cr - a.cr);
    const spent = cs.reduce((a, c) => a + c.credits, 0);
    return `
      <div class="card" style="margin-bottom:20px"><div class="card-b" style="display:flex;gap:14px;align-items:center"><div class="page-icon">${ic("coins")}</div><div><strong>Vybeschool manages your credits and rate</strong><div style="color:var(--muted);margin-top:2px">To top up or ask about your rate, contact your Vybeschool account manager.</div></div></div></div>
      ${head("coins", "Credits & usage", "Your credits, what you've used and what calls cost.")}
      <div class="card" style="margin-bottom:14px;border-color:var(--brand)"><div class="card-b"><p class="section-t" style="color:var(--brand-ink)">Your price a minute</p>
        <div style="display:flex;align-items:baseline;gap:6px"><span style="font-size:30px;font-weight:700" class="num">₹6.80</span><span style="color:var(--muted)">/min · Premium voice</span></div>
        <p style="color:var(--muted);margin:8px 0 0">Your ${fmtCred(bal)} credits ≈ <b class="num">${fmtInt(Math.floor(bal / 6.8))}</b> premium minutes.</p></div></div>
      <div class="grid g3">
        ${stat("Your credits", fmtCred(bal), bal <= 0 ? `<span class="badge bad">Out of credits</span>` : `${fmtCred(d.balance?.held_credits || 0)} held for live calls`, bal <= 0 ? "" : "ok")}
        ${stat("Used · 24 hours", fmtCred(day.reduce((a, c) => a + c.credits, 0)), "Credits taken for calls and more")}
        ${stat(`Calls · ${r} days`, fmtCred(spent), `${fmtInt(cs.length)} calls · credits used`)}
      </div>
      <div class="grid g-main mt">
        <div class="card"><div class="card-h"><div><h3>Spending by employee</h3><p>Where your credits went.</p></div><div class="right"><div class="seg">${[7, 30, 90].map((n) => `<button class="${r === n ? "on" : ""}" data-billrange="${n}">${n} days</button>`).join("")}</div></div></div>
          ${byEmp.some((b) => b.n) ? `<div class="table-wrap"><table class="table"><thead><tr><th>Employee</th><th>Spent</th><th>Share</th><th>Calls</th><th>Minutes</th><th>Per call</th></tr></thead><tbody>${byEmp.map((b) => `<tr><td><strong>${esc(b.e.name)}</strong></td><td class="num">${fmtCred(b.cr)}</td><td style="min-width:90px"><div class="progress"><span style="width:${spent ? (b.cr / spent) * 100 : 0}%"></span></div></td><td class="num">${fmtInt(b.n)}</td><td class="num">${fmtInt(Math.round(b.m / 60))}</td><td class="num">${b.n ? fmtCred(b.cr / b.n) : "—"}</td></tr>`).join("")}</tbody></table></div>` : empty("coins", `No calls in the last ${r} days`, "")}
        </div>
        <div class="card"><div class="card-h"><div><h3>What calls cost</h3><p>Talk time is charged per minute, by the voice each employee uses.</p></div></div><div class="card-b">
          <ul class="clean" style="display:grid;gap:10px">
            <li>✅ <b>Nobody picks up? You pay ₹0.</b> <span style="color:var(--muted)">Ringing, busy and unanswered calls cost nothing.</span></li>
            <li>✅ <b>Billed in 30-second blocks.</b> <span style="color:var(--muted)">A call under 30 seconds costs half a minute.</span></li>
            <li>✅ <b>Building and testing is free.</b> <span style="color:var(--muted)">Only real calls to real people use credits.</span></li>
          </ul></div></div>
      </div>`;
  };

  PAGES.settings = () => {
    const t = curTab("settings", "General");
    const tg = store.get("toggles", { followups: false, n_res_b: true, n_res_p: true, n_rem_b: true, n_rem_p: true, n_brief_b: true, n_brief_p: true, n_mile_b: true, n_mile_p: false });
    const T = (k) => `<button class="toggle ${tg[k] ? "on" : ""}" data-toggle="${k}"></button>`;
    let body = "";
    if (t === "General") body = `
      <div class="card"><div class="card-h"><h3>Business</h3></div><div class="card-b"><div class="grid g2">
        <div class="field"><label>Business name</label><input class="input" value="${esc(S.data.me?.account?.business_name || "Vybeschool")}" /><small>Your employees introduce themselves with it.</small></div>
        <div class="field"><label>Default language</label><select class="select"><option>Telugu + English (default)</option><option>English</option><option>Hindi + English</option></select><small>Used for new employees and setup screens.</small></div>
      </div><div style="text-align:right;margin-top:12px"><button class="btn primary" data-demo="Saved for this preview only.">Save changes</button></div></div></div>
      <div class="card mt"><div class="setting-row"><div><strong>Smart follow-ups</strong><small>Employees remember callers they've spoken to and book call-backs at the time a lead asks for.</small></div><div class="ctl">${T("followups")}</div></div></div>
      <div class="card mt"><div class="card-h"><div><h3>In the app</h3><p>What appears in the bell, and what also pops up on screen.</p></div><div class="right"><small style="color:var(--muted);width:44px;text-align:center">Bell</small><small style="color:var(--muted);width:44px;text-align:center">Pop-up</small></div></div>
        ${[["res", "New results", "Someone qualified, is interested or asked for a call back."], ["rem", "Reminders to call people", "Someone has waited an hour or more for a call."], ["brief", "Morning brief", "Yesterday's numbers and who is waiting, each morning."], ["mile", "Milestones", "First call, 100th lead and other moments worth celebrating."]].map(([k, a, b]) => `<div class="setting-row"><div><strong>${a}</strong><small>${b}</small></div><div class="ctl">${T("n_" + k + "_b")}${T("n_" + k + "_p")}</div></div>`).join("")}
      </div>`;
    else body = `<div class="card">${empty("gear", t, "This section is available in the full workspace.")}</div>`;
    return head("gear", "Settings", "Your business, account and callers' privacy.") + tabs("settings", ["General", "Account & security", "Remembered callers", "Do-not-call list", "Privacy & data"]) + body;
  };

  PAGES.developers = () => {
    const L = S.live;
    const status = S.src === "sample" ? `<span class="badge warn">Sample mode</span>` : L.ok ? `<span class="badge ok">Connected</span>` : L.ok === false ? `<span class="badge bad">Not connected</span>` : `<span class="badge">Checking…</span>`;
    return head("code", "Integrations", "Live connection between this dashboard and your AI voice backend.", `<button class="btn" data-refresh>${ic("refresh")} Sync now</button>`) + `
      <div class="grid g3">
        <div class="card stat"><div class="k">Voice backend</div><div style="margin-top:10px">${status}</div><div class="s">${L.account ? "Account: " + esc(L.account.business_name) : ""}</div></div>
        ${stat("Last sync", L.lastSync ? ago(L.lastSync) : "—", S.src === "live" ? "Refreshes every 10 seconds" : "Live sync paused in sample mode")}
        ${stat("Calls loaded", fmtInt(S.data.calls.length), `${fmtInt(S.data.employees.length)} employees · ${fmtInt(S.data.campaigns.length)} campaigns`)}
      </div>
      ${L.error ? `<div class="err mt">${esc(L.error)}</div>` : ""}
      <div class="grid g2 mt">
        <div class="card"><div class="card-h"><div><h3>How this works</h3><p>The access key stays on the server; the browser never sees it.</p></div></div><div class="card-b">
          <div class="code">Browser ──► /api/calls ──► local server ──► voice API
                       (read-only)    adds key     GET /v1/calls</div>
          <p style="color:var(--muted);font-size:13px">Exposed routes (GET only): <span class="mono">/me, /balance, /calls, /calls/:id, /employees, /leads, /campaigns, /events</span>. Nothing in this dashboard can place calls or spend credits.</p></div></div>
        <div class="card"><div class="card-h"><h3>Request log</h3></div>
          ${L.requests.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Route</th><th>Status</th><th>Time</th><th>When</th></tr></thead><tbody>${L.requests.slice(0, 12).map((r) => `<tr><td class="mono">GET ${esc(r.path.split("?")[0])}</td><td><span class="badge ${r.status < 300 ? "ok" : "bad"}">${r.status || "ERR"}</span></td><td class="num">${r.ms} ms</td><td style="color:var(--muted)">${ago(r.at)}</td></tr>`).join("")}</tbody></table></div>` : empty("code", "No requests yet", "Switch to Live to see requests.")}</div>
      </div>`;
  };

  // ---------------------------------------------------------------- render
  function render() {
    const { page } = route();
    const fn = PAGES[page] || PAGES.home;
    if (!S.data) {
      $("#view").innerHTML = `<div class="grid g4">${Array(4).fill('<div class="card stat"><div class="skeleton" style="width:50%"></div><div class="skeleton" style="width:70%;height:24px;margin-top:10px"></div></div>').join("")}</div>`;
      renderNav();
      return;
    }
    const y = window.scrollY;
    const focusId = document.activeElement?.id, caret = document.activeElement?.selectionStart;
    $("#view").innerHTML = (S.src === "live" && S.live.ok === false && page !== "developers" ? `<div class="err">Couldn't reach the voice backend: ${esc(S.live.error)}. <a class="link" href="#/developers">Details</a></div>` : "") + fn();
    window.scrollTo(0, y);
    if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); try { el.setSelectionRange(caret, caret); } catch {} } }
    renderNav();
  }

  // ---------------------------------------------------------------- export
  function download(name, rows) {
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function doExport(kind) {
    const d = S.data;
    if (kind === "calls") download("vybeschool-conversations.csv", [["When", "Name", "Phone", "Employee", "Channel", "Outcome", "Duration (s)", "Credits", "Summary"], ...d.calls.map((c) => [c.started_at, c.name, c.phone, c.employee_name, chanLabel(c.channel), c.outcome || c.status, c.duration, c.credits, c.summary])]);
    else if (kind === "leads") download("vybeschool-leads.csv", [["Name", "Phone", "Stage", "Hot", "Employee", "Calls", "Last contact", "Captured"], ...leadsOf().map((l) => [l.name, l.phone, l.stage, l.hot ? "yes" : "", l.employee_name, l.calls.length, l.last_at, JSON.stringify(l.captured)])]);
    else download("vybeschool-leaderboard.csv", [["Employee", "Calls", "Qualified"], ...d.employees.map((e) => { const x = d.calls.filter((c) => c.employee_id === e.id); return [e.name, x.length, x.filter(isQualified).length]; })]);
    toast("Export downloaded");
  }

  // ---------------------------------------------------------------- events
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
    const t = e.target.closest("[data-call],[data-close],[data-src],[data-tab],[data-range],[data-billrange],[data-leadview],[data-hotonly],[data-refresh],[data-export],[data-demo],[data-hire],[data-mode],[data-go],[data-toggle],[data-pick],[data-norec]");
    if (!t) return;
    const ds = t.dataset;
    if (ds.close != null) return closeDrawer();
    if (ds.call) return openCall(ds.call);
    if (ds.src) return setSource(ds.src);
    if (ds.tab) { S.ui.tab[ds.tab] = ds.val; return render(); }
    if (ds.range) { S.ui.range = +ds.range; return render(); }
    if (ds.billrange) { S.ui.billRange = +ds.billrange; return render(); }
    if (ds.leadview) { S.ui.leadView = ds.leadview; store.set("leadView", ds.leadview); return render(); }
    if (ds.hotonly != null) { S.ui.hotOnly = !S.ui.hotOnly; return render(); }
    if (ds.refresh != null) { toast("Refreshing…"); return refresh(); }
    if (ds.export) return doExport(ds.export);
    if (ds.demo) return toast(ds.demo);
    if (ds.norec != null) return toast("Recording playback is available on real calls.");
    if (ds.hire != null) { S.ui.heroText = $("#heroText")?.value || ""; location.hash = "#/hire"; return; }
    if (ds.go) { location.hash = "#/" + ds.go; return; }
    if (ds.mode) { S.ui.homeMode = ds.mode; return render(); }
    if (ds.pick) { S.ui.numPick = ds.pick; return render(); }
    if (ds.toggle) { const tg = store.get("toggles", {}); const cur = t.classList.contains("on"); tg[ds.toggle] = !cur; store.set("toggles", tg); t.classList.toggle("on"); }
  });
  document.addEventListener("input", (e) => {
    const id = e.target.id;
    if (id === "leadQ") { S.ui.leadQ = e.target.value; render(); }
    if (id === "convQ") { S.ui.convQ = e.target.value; render(); }
    if (id === "globalSearch") { S.ui.convQ = e.target.value; if (route().page !== "conversations") location.hash = "#/conversations"; else render(); }
  });
  document.addEventListener("change", (e) => {
    const id = e.target.id, v = e.target.value;
    const map = { leadCh: "leadCh", leadEmp: "leadEmp", leadOut: "leadOut", convEmp: "convEmp", convOut: "convOut" };
    if (map[id]) { S.ui[map[id]] = v; render(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDrawer();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("#globalSearch").focus(); }
  });
  $("#drawerBackdrop").addEventListener("click", closeDrawer);
  $("#themeBtn").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next; store.set("theme", next);
  });
  $("#toggleSidebar").addEventListener("click", () => {
    const sh = $(".shell");
    if (window.innerWidth <= 760) sh.classList.toggle("open"); else sh.classList.toggle("collapsed");
  });
  $("#bellBtn").addEventListener("click", () => {
    const n = S.data ? S.data.calls.filter((c) => isQualified(c) && inRange(c, 1)).length : 0;
    toast(n ? `${n} new qualified lead${n > 1 ? "s" : ""} in the last 24 hours` : "No new notifications");
  });
  window.addEventListener("hashchange", () => { closeDrawer(); if (window.innerWidth <= 760) $(".shell").classList.remove("open"); window.scrollTo(0, 0); render(); });

  // ---------------------------------------------------------------- boot
  document.documentElement.dataset.theme = store.get("theme", "dark");
  setSource(S.src);
})();
