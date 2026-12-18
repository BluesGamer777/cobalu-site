// Cobalu site Worker. Static assets (every page, _headers, _redirects, the 404 page) are served by Workers static
// assets before this script runs; wrangler.jsonc sets assets.run_worker_first to ["/api/*"], so this code only sees
// /api/* requests. It handles POST /api/consult (the consult form at /consult):
//   1. validates the fields and their lengths on the server,
//   2. optionally checks a Cloudflare Turnstile token (off unless TURNSTILE_ENABLED is "true" and TURNSTILE_SECRET is set),
//   3. stores the request in a SQLite-backed Durable Object (LeadStore; one instance named "leads"),
//   4. emails it to LEAD_TO through the Email Service send_email binding (EMAIL), if that is set up.
// It answers success only if the request was stored or emailed, so a lead is never silently dropped; otherwise the
// page shows the email address instead. A filled honeypot field is stored as spam and never emailed.

import { DurableObject } from "cloudflare:workers";

const TOPICS = {
  cybersecurity: "Cybersecurity",
  ai: "Artificial Intelligence",
  consulting: "Cybersecurity", // old name, still accepted
  api: "CyberData API", // retired service, still accepted from old links
  "sovereign-ai": "Artificial Intelligence", // old name, still accepted
  "private-ai": "Artificial Intelligence", // old name, still accepted
  renegade: "Early access: Renegade",
  sojourner: "Early access: Sojourner",
  savant: "Early access: Savant",
  other: "Other",
};
const SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"];
const LIMITS = { name: 100, email: 254, company: 120, message: 2000 };
const MAX_BODY = 16 * 1024;
const PER_IP_PER_HOUR = 5;
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[A-Za-z]{2,}$/;

const API_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: API_HEADERS });
}

// No-JS form posts get a 303 back to the form, where CSS shows the matching message (:target).
function back(origin, ok, code) {
  const loc = ok ? "/consult?sent=1#sent" : "/consult?error=" + encodeURIComponent(code || "failed") + "#failed";
  return new Response(null, { status: 303, headers: { Location: new URL(loc, origin).toString(), "Cache-Control": "no-store" } });
}

const clean = (v) => (typeof v === "string" ? v.replace(/\u0000/g, "").trim() : "");

async function readBody(request) {
  const len = Number(request.headers.get("content-length") || "0");
  if (len > MAX_BODY) return { error: "too_large" };
  const raw = await request.text();
  if (raw.length > MAX_BODY) return { error: "too_large" };
  const type = (request.headers.get("content-type") || "").toLowerCase();
  if (type.includes("application/json")) {
    try { const o = JSON.parse(raw); return { data: o && typeof o === "object" ? o : {}, isJson: true }; }
    catch { return { error: "bad_json" }; }
  }
  if (type.includes("application/x-www-form-urlencoded")) {
    return { data: Object.fromEntries(new URLSearchParams(raw)), isJson: false };
  }
  return { error: "bad_type" };
}

function validate(d) {
  const f = {
    name: clean(d.name),
    email: clean(d.email).toLowerCase(),
    company: clean(d.company),
    size: clean(d.size),
    topic: clean(d.topic),
    message: clean(d.message),
  };
  const errors = {};
  if (!f.name) errors.name = "required"; else if (f.name.length > LIMITS.name) errors.name = "too_long";
  if (!f.email) errors.email = "required"; else if (f.email.length > LIMITS.email || !EMAIL_RE.test(f.email)) errors.email = "invalid";
  if (f.company.length > LIMITS.company) errors.company = "too_long";
  if (f.size && !SIZES.includes(f.size)) errors.size = "invalid";
  if (!f.topic) f.topic = "other";
  if (!TOPICS[f.topic]) errors.topic = "invalid";
  if (!f.message) errors.message = "required"; else if (f.message.length > LIMITS.message) errors.message = "too_long";
  return { f, errors };
}

async function hashIp(ip) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("cobalu-consult:" + ip));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyTurnstile(env, token, ip) {
  if (env.TURNSTILE_ENABLED !== "true") return true;
  if (!env.TURNSTILE_SECRET) return false; // enabled but not configured: fail closed
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const allowed = new Set(String(env.TURNSTILE_HOSTNAMES || "").split(",").map((h) => h.trim()).filter(Boolean));
  if (!allowed.size) return false;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
    });
    if (!r.ok) return false;
    const out = await r.json();
    return !!out.success && out.action === "consult" && allowed.has(out.hostname);
  } catch { return false; }
}

function emailBody(lead) {
  const lines = [
    "New consult request from cobalu.com" + (lead.test ? " (TEST)" : ""),
    "",
    "Name: " + lead.name,
    "Email: " + lead.email,
    "Company: " + (lead.company || "-"),
    "Company size: " + (lead.size || "-"),
    "Topic: " + TOPICS[lead.topic],
    "",
    lead.message,
    "",
    "Reference: " + lead.id + " · " + lead.created + " · " + lead.host,
  ];
  return lines.join("\n");
}

async function sendEmail(env, lead) {
  if (!env.EMAIL || !env.LEAD_TO || !env.LEAD_FROM) return { sent: false, error: "not_configured" };
  try {
    await env.EMAIL.send({
      to: env.LEAD_TO,
      from: { email: env.LEAD_FROM, name: "Cobalu website" },
      replyTo: lead.email,
      subject: (lead.test ? "[TEST] " : "") + "Consult request: " + TOPICS[lead.topic] + " from " + lead.name.slice(0, 60),
      text: emailBody(lead),
    });
    return { sent: true };
  } catch (e) {
    const code = e && typeof e === "object" && "code" in e ? String(e.code) : "error";
    console.error("consult email failed", code, e && e.message ? String(e.message).slice(0, 200) : "");
    return { sent: false, error: code };
  }
}

async function handleConsult(request, env) {
  const url = new URL(request.url);
  if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);

  // Same-origin only: browsers send Origin on POST; reject anything from another site.
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return json({ ok: false, error: "forbidden" }, 403);

  const body = await readBody(request);
  const wantsJson = body.isJson === true || (request.headers.get("accept") || "").includes("application/json");
  if (body.error) return wantsJson ? json({ ok: false, error: body.error }, 400) : back(url.origin, false, body.error);
  const d = body.data;

  const { f, errors } = validate(d);
  if (Object.keys(errors).length) return wantsJson ? json({ ok: false, error: "invalid", fields: errors }, 400) : back(url.origin, false, "invalid");

  const ip = request.headers.get("cf-connecting-ip") || "";
  if (!(await verifyTurnstile(env, d["cf-turnstile-response"], ip))) {
    return wantsJson ? json({ ok: false, error: "challenge" }, 403) : back(url.origin, false, "challenge");
  }

  const spam = clean(d.website) !== ""; // honeypot: people never see or fill this field
  const lead = {
    id: crypto.randomUUID(),
    created: new Date().toISOString(),
    ...f,
    test: /\bTEST\b/.test(f.name) || /^\s*\[?TEST\]?/i.test(f.message),
    spam,
    host: url.hostname,
    ipHash: ip ? await hashIp(ip) : "",
    ua: (request.headers.get("user-agent") || "").slice(0, 200),
  };

  let stored = false, limited = false;
  if (env.LEADS) {
    try {
      const stub = env.LEADS.get(env.LEADS.idFromName("leads"));
      const r = await stub.add(lead, PER_IP_PER_HOUR);
      stored = r.stored; limited = r.limited;
    } catch (e) {
      console.error("consult store failed", e && e.message ? String(e.message).slice(0, 200) : "");
    }
  }
  if (limited) return wantsJson ? json({ ok: false, error: "rate_limited" }, 429) : back(url.origin, false, "rate_limited");

  if (spam) {
    // Looks like success to the bot; the row is kept (flagged) so nothing is lost if a person tripped it.
    return wantsJson ? json({ ok: true }) : back(url.origin, true);
  }

  const mail = await sendEmail(env, lead);
  if (stored && env.LEADS) {
    try { await env.LEADS.get(env.LEADS.idFromName("leads")).markEmailed(lead.id, mail.sent, mail.error || ""); } catch {}
  }
  console.log("consult", JSON.stringify({ id: lead.id, topic: lead.topic, stored, emailed: mail.sent, emailError: mail.error || null, test: lead.test }));

  if (!stored && !mail.sent) {
    return wantsJson ? json({ ok: false, error: "unavailable" }, 503) : back(url.origin, false, "unavailable");
  }
  return wantsJson ? json({ ok: true, id: lead.id, stored, emailed: mail.sent }) : back(url.origin, true);
}

export class LeadStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS leads (" +
        "id TEXT PRIMARY KEY, created TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, company TEXT, " +
        "size TEXT, topic TEXT NOT NULL, message TEXT NOT NULL, host TEXT, ip_hash TEXT, user_agent TEXT, " +
        "spam INTEGER NOT NULL DEFAULT 0, test INTEGER NOT NULL DEFAULT 0, emailed INTEGER NOT NULL DEFAULT 0, email_error TEXT)"
    );
    this.sql.exec("CREATE INDEX IF NOT EXISTS leads_ip_created ON leads (ip_hash, created)");
  }

  add(lead, perHour) {
    if (lead.ipHash && !lead.spam) {
      const since = new Date(Date.now() - 3600 * 1000).toISOString();
      const row = this.sql.exec("SELECT COUNT(*) AS n FROM leads WHERE ip_hash = ? AND created > ? AND spam = 0", lead.ipHash, since).one();
      if (row.n >= perHour) return { stored: false, limited: true };
    }
    this.sql.exec(
      "INSERT INTO leads (id, created, name, email, company, size, topic, message, host, ip_hash, user_agent, spam, test) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      lead.id, lead.created, lead.name, lead.email, lead.company, lead.size, lead.topic, lead.message, lead.host,
      lead.ipHash, lead.ua, lead.spam ? 1 : 0, lead.test ? 1 : 0
    );
    return { stored: true, limited: false };
  }

  markEmailed(id, sent, error) {
    this.sql.exec("UPDATE leads SET emailed = ?, email_error = ? WHERE id = ?", sent ? 1 : 0, error || null, id);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/consult") return handleConsult(request, env);
    if (url.pathname.startsWith("/api/")) return json({ ok: false, error: "not_found" }, 404);
    return env.ASSETS.fetch(request);
  },
};
