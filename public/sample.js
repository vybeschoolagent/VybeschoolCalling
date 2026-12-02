// Sample dataset for walkthroughs. Shown only in "Sample" mode, with a visible banner.
// Deterministic (seeded) so the demo looks the same every time.
(function () {
  let seed = 42;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const between = (a, b) => Math.floor(a + rnd() * (b - a + 1));

  const employees = [
    { id: "emp_ananya", name: "Ananya", role: "Admissions counsellor", channel: "campaign", language: "Telugu + English", voice: "Premium", status: "active", color: "#22d3b6" },
    { id: "emp_rahul", name: "Rahul", role: "Demo-class booker", channel: "instant", language: "English", voice: "Premium", status: "active", color: "#3b82f6" },
    { id: "emp_meera", name: "Meera", role: "Front-desk receptionist", channel: "inbound", language: "Telugu + English", voice: "Premium", status: "active", color: "#a855f7" },
    { id: "emp_kiran", name: "Kiran", role: "Fee-reminder caller", channel: "campaign", language: "Telugu", voice: "Standard", status: "paused", color: "#f97316" },
  ];

  const campaigns = [
    { id: "cmp_jan", name: "January batch — enquiry follow-up", employee_id: "emp_ananya", status: "running", total: 420 },
    { id: "cmp_fee", name: "Term 2 fee reminders", employee_id: "emp_kiran", status: "paused", total: 180 },
    { id: "cmp_demo", name: "Weekend demo class invites", employee_id: "emp_ananya", status: "completed", total: 150 },
  ];

  const first = ["Ravi", "Sravani", "Teja", "Priya", "Karthik", "Divya", "Sai", "Harika", "Vamsi", "Lakshmi", "Arjun", "Keerthi", "Naveen", "Swathi", "Rohit", "Bhavana", "Manoj", "Anusha", "Srikanth", "Pooja", "Venkat", "Sneha", "Abhinav", "Mounika"];
  const last = ["Reddy", "Rao", "Kumar", "Sharma", "Naidu", "Varma", "Chowdary", "Goud", "Patel", "Yadav"];
  const courses = ["Class 6 admission", "Class 9 admission", "IIT foundation", "Spoken English", "NEET coaching", "Summer coding camp"];
  const sources = ["Instagram ad", "Website form", "Google ad", "Walk-in enquiry", "Facebook lead form"];
  const cities = ["Hyderabad", "Vijayawada", "Warangal", "Guntur", "Visakhapatnam"];

  const outcomes = [
    ["qualified", 0.22], ["interested", 0.2], ["callback", 0.16], ["not_interested", 0.12], ["no_answer", 0.2], ["busy", 0.06], ["wrong_number", 0.04],
  ];
  function outcome() {
    let r = rnd(), acc = 0;
    for (const [o, p] of outcomes) { acc += p; if (r <= acc) return o; }
    return "interested";
  }

  function transcriptFor(c) {
    const course = c.captured.course;
    if (c.channel === "inbound") {
      return [
        { role: "agent", text: "Namaskaram! Vybeschool, Meera speaking. How can I help you today?" },
        { role: "user", text: `Hi, I wanted to know about ${course} — what are the timings?` },
        { role: "agent", text: "Sure! We have morning and evening batches. May I know the student's current class?" },
        { role: "user", text: "He's finishing Class 8 this year." },
        { role: "agent", text: `Perfect, ${course} fits well. Would you like to visit the campus this Saturday at 11 AM?` },
        { role: "user", text: c.outcome === "qualified" ? "Yes, Saturday works. Please book it." : "Let me check with my wife and call back." },
        { role: "agent", text: c.outcome === "qualified" ? "Booked! You'll get a WhatsApp confirmation shortly. Thank you!" : "No problem, I'll send the details on WhatsApp. Have a nice day!" },
      ];
    }
    const lines = [
      { role: "agent", text: `Hello, am I speaking with ${c.name.split(" ")[0]}? This is ${c.employee_name} from Vybeschool.` },
      { role: "user", text: "Yes, tell me." },
      { role: "agent", text: `You had enquired about ${course} through our ${c.captured.source}. Is this a good time for two minutes?` },
    ];
    if (c.outcome === "qualified") {
      lines.push(
        { role: "user", text: "Yes, actually we were planning to visit. What's the fee?" },
        { role: "agent", text: "The annual fee starts at ₹48,000 with an early-bird discount till the 15th. Shall I book a campus visit?" },
        { role: "user", text: "Okay, book for Sunday morning." },
        { role: "agent", text: "Done — Sunday 10:30 AM. Our counsellor will meet you at the front desk. Thank you!" }
      );
    } else if (c.outcome === "callback") {
      lines.push(
        { role: "user", text: "I'm driving right now, can you call me after 6?" },
        { role: "agent", text: "Of course! I'll call you back today after 6 PM. Drive safe." }
      );
    } else if (c.outcome === "not_interested") {
      lines.push(
        { role: "user", text: "We already joined another school, thanks." },
        { role: "agent", text: "Understood, all the best! I won't call again about this." }
      );
    } else {
      lines.push(
        { role: "user", text: "Can you send the brochure on WhatsApp? I'll go through it." },
        { role: "agent", text: "Sending it now. I'll check in again later this week. Thank you!" }
      );
    }
    return lines;
  }

  function summaryFor(c) {
    const f = c.name.split(" ")[0];
    switch (c.outcome) {
      case "qualified": return `${f} is keen on ${c.captured.course}. Campus visit booked; asked about fees and the early-bird discount.`;
      case "interested": return `${f} wants the brochure on WhatsApp before deciding on ${c.captured.course}. Follow up in 2–3 days.`;
      case "callback": return `${f} was busy and asked for a call back after 6 PM.`;
      case "not_interested": return `${f} has already enrolled elsewhere. Marked as not interested.`;
      case "wrong_number": return "The number belongs to someone who never enquired. Removed from the list.";
      default: return "";
    }
  }

  const now = Date.now();
  const calls = [];
  for (let i = 0; i < 260; i++) {
    const emp = rnd() < 0.42 ? employees[0] : rnd() < 0.55 ? employees[1] : rnd() < 0.6 ? employees[2] : employees[3];
    const daysAgo = Math.floor(Math.pow(rnd(), 1.4) * 30);
    const hour = pick([9, 10, 10, 11, 11, 11, 12, 13, 15, 16, 17, 17, 18, 18, 19]);
    const d = new Date(now - daysAgo * 86400000);
    d.setHours(hour, between(0, 59), between(0, 59), 0);
    if (d.getTime() > now) d.setTime(now - between(5, 300) * 60000);
    const o = emp.channel === "inbound" ? (rnd() < 0.5 ? "qualified" : "interested") : outcome();
    const connected = !["no_answer", "busy"].includes(o);
    const name = `${pick(first)} ${pick(last)}`;
    const dur = connected ? between(o === "wrong_number" ? 15 : 45, o === "qualified" ? 260 : 150) : 0;
    const c = {
      id: "call_" + (100000 + i).toString(36),
      employee_id: emp.id,
      employee_name: emp.name,
      name,
      phone: "+91 " + between(70000, 99999) + " " + between(10000, 99999),
      direction: emp.channel === "inbound" ? "inbound" : "outbound",
      channel: emp.channel,
      campaign_id: emp.channel === "campaign" ? (emp.id === "emp_kiran" ? "cmp_fee" : pick(["cmp_jan", "cmp_jan", "cmp_demo"])) : null,
      status: connected ? "completed" : o,
      outcome: connected ? o : null,
      hot: o === "qualified" && rnd() < 0.6,
      sentiment: o === "qualified" ? "positive" : o === "not_interested" ? "negative" : "neutral",
      duration: dur,
      credits: +(Math.ceil(dur / 30) * 0.5 * 6.8).toFixed(2),
      started_at: d.toISOString(),
      captured: { course: pick(courses), source: pick(sources), city: pick(cities) },
    };
    if (c.outcome === "qualified") c.captured.visit = pick(["Sat 11:00 AM", "Sun 10:30 AM", "Mon 4:00 PM"]);
    if (c.outcome === "callback") c.captured.callback_at = "Today after 6 PM";
    c.summary = summaryFor(c);
    c.transcript = connected ? transcriptFor(c) : [];
    calls.push(c);
  }
  calls.sort((a, b) => new Date(b.started_at) - new Date(a.started_at));

  window.SAMPLE = {
    me: { account: { business_name: "Vybeschool" } },
    balance: { available_credits: 18450, held_credits: 120, currency: "INR" },
    employees,
    campaigns,
    calls,
    makeLiveCall() {
      const emp = pick(employees.filter((e) => e.status === "active"));
      const name = `${pick(first)} ${pick(last)}`;
      const c = {
        id: "call_live_" + Date.now().toString(36),
        employee_id: emp.id, employee_name: emp.name, name,
        phone: "+91 " + between(70000, 99999) + " " + between(10000, 99999),
        direction: emp.channel === "inbound" ? "inbound" : "outbound", channel: emp.channel,
        campaign_id: emp.channel === "campaign" ? "cmp_jan" : null,
        status: "in_progress", outcome: null, hot: false, sentiment: "neutral",
        duration: 0, credits: 0, started_at: new Date().toISOString(),
        captured: { course: pick(courses), source: pick(sources), city: pick(cities) },
        summary: "", transcript: [],
      };
      return c;
    },
    finishLiveCall(c) {
      const o = rnd() < 0.45 ? "qualified" : pick(["interested", "callback", "not_interested"]);
      c.status = "completed"; c.outcome = o; c.hot = o === "qualified" && rnd() < 0.6;
      c.sentiment = o === "qualified" ? "positive" : o === "not_interested" ? "negative" : "neutral";
      c.duration = Math.max(c.duration, between(60, 200));
      c.credits = +(Math.ceil(c.duration / 30) * 0.5 * 6.8).toFixed(2);
      if (o === "qualified") c.captured.visit = "Sat 11:00 AM";
      c.summary = summaryFor(c); c.transcript = transcriptFor(c);
    },
  };
})();
