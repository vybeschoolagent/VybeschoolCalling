// Sample account for sales walkthroughs. Same shape as the live API, so the
// dashboard treats both identically. Shown only in "Sample" mode, with a banner.
(function () {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const between = (a, b) => Math.floor(a + rnd() * (b - a + 1));
  const iso = (t) => new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z");
  let n = 0;
  const id = (p) => `${p}_${(++n).toString(36).padStart(6, "0")}`;

  const capture = [
    { key: "course", label: "Course", type: "choice", choices: ["Class 6 admission", "Class 9 admission", "IIT foundation", "Spoken English", "NEET coaching"] },
    { key: "interest_level", label: "Interest Level", type: "choice", choices: ["Hot", "Warm", "Cold"] },
    { key: "preferred_time", label: "Preferred time for a visit", type: "text", choices: null },
    { key: "budget", label: "Budget", type: "number", choices: null },
  ];
  const employees = [
    { id: "emp_ananya", name: "Ananya", role: "Admissions counsellor", mode: "bulk", status: "working", is_published: true, language: "te-IN", voice_tier: "Premium", phone_number: "+919440031000", phone_number_id: "num_1", calling_hours: { timezone: "Asia/Kolkata", start: "10:00", end: "19:00", days: [0, 1, 2, 3, 4, 5], outside_hours: "call_next_window" }, capture_fields: capture, call_variables: [], incoming_calls: { answers_calls: true, missed_callback: true, open_hours: null, after_hours: "take_message" }, created_at: "2026-11-02T06:00:00Z" },
    { id: "emp_rahul", name: "Rahul", role: "Demo-class booker", mode: "instant", status: "working", is_published: true, language: "en-IN", voice_tier: "Premium", phone_number: "+919440031000", phone_number_id: "num_1", calling_hours: { timezone: "Asia/Kolkata", start: "09:00", end: "20:00", days: null, outside_hours: "call_next_window" }, capture_fields: capture, call_variables: [{ key: "phone", label: "Phone number", required: true, role: "phone" }, { key: "lead_name", label: "Lead name", required: false, role: "name" }], incoming_calls: { answers_calls: true, missed_callback: false, open_hours: null, after_hours: "take_message" }, created_at: "2026-11-05T06:00:00Z" },
    { id: "emp_meera", name: "Meera", role: "Front-desk receptionist", mode: "inbound", status: "working", is_published: true, language: "te-IN", voice_tier: "Premium", phone_number: "+919440031137", phone_number_id: "num_2", calling_hours: null, capture_fields: capture.slice(0, 3), call_variables: [], incoming_calls: { answers_calls: true, missed_callback: true, open_hours: { start: "08:00", end: "21:00", days: null }, after_hours: "take_message" }, created_at: "2026-11-08T06:00:00Z" },
    { id: "emp_kiran", name: "Kiran", role: "Fee-reminder caller", mode: "bulk", status: "paused", is_published: true, language: "te-IN", voice_tier: "Standard", phone_number: "+919440031000", phone_number_id: "num_1", calling_hours: { timezone: "Asia/Kolkata", start: "10:00", end: "18:00", days: [0, 1, 2, 3, 4], outside_hours: "skip" }, capture_fields: [], call_variables: [], incoming_calls: { answers_calls: true, missed_callback: false, open_hours: null, after_hours: "take_message" }, created_at: "2026-11-10T06:00:00Z" },
  ];
  const numbers = [
    { object: "phone_number", id: "num_1", number: "+919440031000", status: "active", employee_id: "emp_ananya", channels: 4 },
    { object: "phone_number", id: "num_2", number: "+919440031137", status: "active", employee_id: "emp_meera", channels: 2 },
  ];

  const first = ["Ravi", "Sravani", "Teja", "Priya", "Karthik", "Divya", "Sai", "Harika", "Vamsi", "Lakshmi", "Arjun", "Keerthi", "Naveen", "Swathi", "Rohit", "Bhavana", "Manoj", "Anusha", "Srikanth", "Pooja", "Venkat", "Sneha"];
  const last = ["Reddy", "Rao", "Kumar", "Sharma", "Naidu", "Varma", "Chowdary", "Goud", "Patel", "Yadav"];
  const phone = () => "+91" + pick(["9", "8", "7", "6"]) + String(between(100000000, 999999999));

  const now = Date.now();
  const leads = [];
  const calls = [];
  const inbound = [];
  const camp = { cmp_jan: 0, cmp_fee: 0, cmp_demo: 0 };

  function outcomeFor(mode) {
    const r = rnd();
    if (mode === "inbound") return r < 0.45 ? "qualified" : r < 0.8 ? "interested" : "callback";
    return r < 0.2 ? "qualified" : r < 0.4 ? "interested" : r < 0.55 ? "callback" : r < 0.66 ? "not_interested" : r < 0.86 ? "no_answer" : r < 0.93 ? "busy" : "voicemail";
  }
  function transcript(name, agent, course, outcome, inboundCall) {
    const f = name.split(" ")[0];
    if (inboundCall) return [
      { speaker: "agent", text: `Namaskaram! Vybeschool, ${agent} speaking. How can I help?` },
      { speaker: "customer", text: `Hi, I wanted to know about ${course}. What are the timings?` },
      { speaker: "agent", text: "We have morning and evening batches. May I know the student's class?" },
      { speaker: "customer", text: "She is in Class 8 now." },
      { speaker: "agent", text: "Would you like to visit the campus this Saturday at 11 AM?" },
      { speaker: "customer", text: outcome === "qualified" ? "Yes, please book it." : "Please call me back in the evening." },
    ];
    const t = [
      { speaker: "agent", text: `Hello, am I speaking with ${f}? This is ${agent} from Vybeschool.` },
      { speaker: "customer", text: "Yes, tell me." },
      { speaker: "agent", text: `You had enquired about ${course}. Is this a good time for two minutes?` },
    ];
    if (outcome === "qualified") t.push({ speaker: "customer", text: "Yes. What's the fee? We'd like to visit." }, { speaker: "agent", text: "Fees start at ₹48,000 a year with an early-bird discount. Shall I book Sunday 10:30 AM?" }, { speaker: "customer", text: "Okay, book it." });
    else if (outcome === "callback") t.push({ speaker: "customer", text: "I'm driving, call me after 6." }, { speaker: "agent", text: "Sure, I'll call you after 6 PM today." });
    else if (outcome === "not_interested") t.push({ speaker: "customer", text: "We already joined another school." }, { speaker: "agent", text: "Understood, all the best!" });
    else t.push({ speaker: "customer", text: "Send the brochure on WhatsApp, I'll check." }, { speaker: "agent", text: "Sending it now. Thank you!" });
    return t;
  }
  const summaries = {
    qualified: (f, c) => `${f} is keen on ${c}. Campus visit booked; asked about fees and the early-bird discount.`,
    interested: (f, c) => `${f} wants the brochure on WhatsApp before deciding on ${c}.`,
    callback: (f) => `${f} was busy and asked for a call back after 6 PM.`,
    not_interested: (f) => `${f} has already enrolled elsewhere.`,
  };

  for (let i = 0; i < 240; i++) {
    const r = rnd();
    const emp = r < 0.45 ? employees[0] : r < 0.72 ? employees[1] : r < 0.9 ? employees[2] : employees[3];
    const daysAgo = Math.floor(Math.pow(rnd(), 1.4) * 30);
    const d = new Date(now - daysAgo * 86400000);
    d.setHours(pick([10, 10, 11, 11, 12, 15, 16, 17, 17, 18, 19]), between(0, 59), between(0, 59), 0);
    if (d.getTime() > now) d.setTime(now - between(5, 240) * 60000);
    const isIn = emp.mode === "inbound";
    const outcome = outcomeFor(emp.mode);
    const connected = !["no_answer", "busy", "voicemail", "missed"].includes(outcome);
    const name = `${pick(first)} ${pick(last)}`;
    const course = pick(capture[0].choices);
    const dur = connected ? between(40, outcome === "qualified" ? 260 : 150) : 0;
    const level = outcome === "qualified" ? pick(["Hot", "Hot", "Warm"]) : outcome === "interested" ? pick(["Warm", "Warm", "Cold"]) : outcome === "callback" ? "Warm" : "Cold";
    const leadId = id("lead");
    const campaignId = emp.mode === "bulk" ? (emp.id === "emp_kiran" ? "cmp_fee" : pick(["cmp_jan", "cmp_jan", "cmp_demo"])) : null;
    if (campaignId) camp[campaignId]++;
    let callId = null;
    if (emp.mode === "instant") {
      callId = id("call");
      calls.push({ object: "call", id: callId, employee_id: emp.id, customer_number: null, name, variables: {}, source: pick(["lead_webhook", "lead_webhook", "api", "dashboard"]), external_id: null, metadata: null, status: connected ? "completed" : "not_connected", status_detail: connected ? null : "No answer after 3 attempts.", attempts_made: connected ? 1 : 3, max_attempts: 3, next_attempt_at: null, created_at: iso(d), attempts: [], result: { lead_id: leadId, connected, outcome } });
    }
    const custNumber = phone();
    if (callId) calls[calls.length - 1].customer_number = custNumber;
    const lead = {
      object: "lead", id: leadId, call_id: callId, campaign_id: campaignId, employee_id: emp.id,
      direction: isIn ? "inbound" : "outbound", customer_number: custNumber, business_number: emp.phone_number,
      name: isIn && rnd() < 0.3 ? null : name, source: isIn ? "inbound" : campaignId ? "campaign" : calls[calls.length - 1]?.source || "api",
      attempt: connected ? 1 : 3,
      caller_request: isIn && outcome === "callback" ? "callback" : isIn && rnd() < 0.25 ? "message" : null,
      message: null, created_at: iso(d),
      result: {
        lead_id: leadId, connected, outcome, sentiment: outcome === "qualified" ? "positive" : outcome === "not_interested" ? "negative" : connected ? "neutral" : null,
        summary: connected ? (summaries[outcome] || summaries.interested)(name.split(" ")[0], course) : null,
        captured: connected ? { course, interest_level: level, ...(outcome === "qualified" ? { preferred_time: pick(["Sat 11 AM", "Sun 10:30 AM", "Mon 4 PM"]) } : {}) } : null,
        duration_seconds: dur, ended_by: connected ? pick(["customer", "agent"]) : null,
        credits_charged: +(Math.ceil(dur / 30) * 0.5 * (emp.voice_tier === "Premium" ? 6.8 : 5)).toFixed(2),
        started_at: iso(d), ended_at: iso(d.getTime() + dur * 1000),
        callback_at: outcome === "callback" ? iso(d.getTime() + 6 * 3600000) : null,
        transcript: connected ? transcript(name, emp.name, course, outcome, isIn) : [],
        recording_url: null,
      },
    };
    if (lead.caller_request === "message") lead.message = `Wants to know if transport is available from ${pick(["Kukatpally", "Miyapur", "Ameerpet"])}.`;
    if (lead.caller_request === "callback") lead.message = "Asked to be called back in the evening about admissions.";
    leads.push(lead);
    if (isIn) inbound.push({ object: "inbound_call", id: id("in"), created_at: iso(d), employee_id: emp.id, customer_number: custNumber, business_number: emp.phone_number, status: "answered", reason: null, reason_text: null, returning_lead: rnd() < 0.2, lead_id: leadId });
  }
  // Missed incoming calls
  for (let i = 0; i < 14; i++) {
    const d = new Date(now - between(1, 20 * 24) * 3600000);
    const called = rnd() < 0.4;
    inbound.push({ object: "inbound_call", id: id("in"), created_at: iso(d), employee_id: "emp_meera", customer_number: rnd() < 0.15 ? null : phone(), business_number: "+919440031137", status: called ? "called_back" : "missed", reason: called ? "recent_lead" : pick(["all_lines_busy", "hung_up_early", "after_hours"]), reason_text: called ? "A recent lead — Rahul is calling them back instead." : pick(["All lines were busy.", "The caller hung up before the employee answered.", "Called outside opening hours."]), returning_lead: called, lead_id: null });
  }
  // Calls waiting to be made
  for (let i = 0; i < 4; i++) {
    const st = pick(["queued", "scheduled", "scheduled", "on_hold"]);
    calls.push({ object: "call", id: id("call"), employee_id: "emp_rahul", customer_number: phone(), name: `${pick(first)} ${pick(last)}`, variables: {}, source: "lead_webhook", external_id: null, metadata: null, status: st, status_detail: st === "queued" ? "Dials within seconds." : st === "on_hold" ? "Arrived outside calling hours — waiting for you to release it." : "No answer — next try in 2 hours.", attempts_made: st === "scheduled" ? 1 : 0, max_attempts: 3, next_attempt_at: st === "scheduled" ? iso(now + 2 * 3600000) : null, created_at: iso(now - between(2, 90) * 60000), attempts: [], result: null });
  }
  leads.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  calls.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  inbound.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const counts = (total, done, conn) => ({ total, attempted: done, connected: conn, finished: done, in_flight: total > done ? 1 : 0, buckets: { waiting_first_call: Math.max(0, total - done), calling_now: total > done ? 1 : 0, connected: conn, retry_scheduled: Math.round((done - conn) / 3), not_reached: done - conn - Math.round((done - conn) / 3) } });
  const cj = camp.cmp_jan, cf = camp.cmp_fee, cd = camp.cmp_demo;
  const campaigns = [
    { object: "campaign", id: "cmp_jan", name: "January batch — enquiry follow-up", employee_id: "emp_ananya", status: "live", display_status: "live", paused_reason: null, ended_reason: null, calling_window: "10:00-19:00", timezone: "Asia/Kolkata", calling_days: [0, 1, 2, 3, 4, 5], counts: counts(420, cj, Math.round(cj * 0.7)), progress_pct: Math.round((cj / 420) * 100), next_retry_at: null, scheduled_at: null, launched_at: iso(now - 20 * 86400000), completed_at: null, created_at: iso(now - 21 * 86400000) },
    { object: "campaign", id: "cmp_fee", name: "Term 2 fee reminders", employee_id: "emp_kiran", status: "paused", display_status: "paused", paused_reason: "Paused by Vybeschool", ended_reason: null, calling_window: "10:00-18:00", timezone: "Asia/Kolkata", calling_days: [0, 1, 2, 3, 4], counts: counts(180, cf, Math.round(cf * 0.65)), progress_pct: Math.round((cf / 180) * 100), next_retry_at: null, scheduled_at: null, launched_at: iso(now - 14 * 86400000), completed_at: null, created_at: iso(now - 15 * 86400000) },
    { object: "campaign", id: "cmp_demo", name: "Weekend demo class invites", employee_id: "emp_ananya", status: "completed", display_status: "completed", paused_reason: null, ended_reason: "All contacts called", calling_window: "10:00-19:00", timezone: "Asia/Kolkata", calling_days: [5, 6], counts: counts(cd, cd, Math.round(cd * 0.72)), progress_pct: 100, next_retry_at: null, scheduled_at: null, launched_at: iso(now - 28 * 86400000), completed_at: iso(now - 9 * 86400000), created_at: iso(now - 29 * 86400000) },
  ];

  const dnc = [
    { object: "dnc_entry", id: "dnc_1", phone: "+919000000101", reason: "Asked not to be called", created_at: iso(now - 12 * 86400000) },
    { object: "dnc_entry", id: "dnc_2", phone: "+919000000202", reason: "Wrong number", created_at: iso(now - 4 * 86400000) },
  ];

  const scripts = {
    "emp_ananya": "# Ananya\nOpens with: Hello, am I speaking with {Lead Name}? This is Ananya calling from Vybeschool.\n\n## Orient & context\nThank them for their interest in Vybeschool and remind them they enquired about admissions. Mention the new batch starts on the 15th and seats are limited.\n\n## Find out what they need\nAsk which course they are interested in, then how soon they want to start. Ask one question at a time and wait for the answer.\n\n## Answer and handle concerns\nIf they ask about fees, say the course is ₹20,000 with an instalment option. If they are unsure, offer to send the brochure on WhatsApp.\n\n## Book the next step\nOffer a free campus visit or demo class. Confirm the day and time they prefer.\n\n## Close\nThank them warmly, confirm what happens next, and tell them they can call this number any time.\n\n## FAQs\nQ: What are your timings?  A: We're open 9am to 6pm, Monday to Saturday.\nQ: Is there an online option?  A: Yes, every course has live online classes.\n\n## When the call ends\nIf they clearly say they're not interested, thank them and end the call politely.\nIf it's a wrong number or they ask not to be called, apologise and end.\n",
    "emp_rahul": "Opens with: Hi {Lead Name}, this is Rahul from Vybeschool. You just asked about a demo class — is now a good time?\n\n## Confirm the enquiry\nConfirm which course they asked about and whether the demo is for them or their child.\n\n## Book the demo\nOffer the next two demo slots and book the one they choose.\n\n## When the call ends\nEnd once the demo is booked and they have no more questions.\n"
  };

  window.SAMPLE = {
    scripts,
    data: {
      me: { object: "api_key_context", account: { id: "acct_sample", business_name: "Vybeschool" }, key: { scope: "read" } },
      balance: { object: "balance", available_credits: 18450, held_credits: 34, currency: "INR" },
      employees, numbers, campaigns, dnc, leads, calls, inbound,
    },
    // Simulated activity for the walkthrough: a call starts, then finishes as a new lead.
    tick() {
      const d = this.data;
      const live = d.calls.filter((c) => c.status === "in_progress");
      if (live.length && rnd() < 0.4) {
        const c = live[0];
        const outcome = pick(["qualified", "interested", "callback"]);
        const name = c.name;
        const course = pick(capture[0].choices);
        const leadId = id("lead");
        const dur = between(60, 200);
        c.status = "completed";
        c.result = { lead_id: leadId, connected: true, outcome };
        d.leads.unshift({ object: "lead", id: leadId, call_id: c.id, campaign_id: null, employee_id: c.employee_id, direction: "outbound", customer_number: c.customer_number, business_number: "+919440031000", name, source: "lead_webhook", attempt: 1, caller_request: null, message: null, created_at: iso(Date.now()), result: { lead_id: leadId, connected: true, outcome, sentiment: outcome === "qualified" ? "positive" : "neutral", summary: (summaries[outcome] || summaries.interested)(name.split(" ")[0], course), captured: { course, interest_level: outcome === "qualified" ? "Hot" : "Warm" }, duration_seconds: dur, ended_by: "customer", credits_charged: +(Math.ceil(dur / 30) * 3.4).toFixed(2), started_at: iso(Date.now() - dur * 1000), ended_at: iso(Date.now()), callback_at: null, transcript: transcript(name, "Rahul", course, outcome, false), recording_url: null } });
        return true;
      }
      if (live.length < 2 && rnd() < 0.5) {
        d.calls.unshift({ object: "call", id: id("call"), employee_id: "emp_rahul", customer_number: phone(), name: `${pick(first)} ${pick(last)}`, variables: {}, source: "lead_webhook", external_id: null, metadata: null, status: "in_progress", status_detail: null, attempts_made: 1, max_attempts: 3, next_attempt_at: null, created_at: iso(Date.now()), attempts: [], result: null });
        return true;
      }
      return false;
    },
  };
})();
