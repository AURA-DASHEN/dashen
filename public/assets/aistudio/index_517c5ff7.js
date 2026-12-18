import { buildSystemPrompt } from "./prompt.js";

const MAX_MESSAGES = 30;
const MAX_CHARS = 4000;
const DAY = () => new Date().toISOString().slice(0, 10);

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, x-blaze-key",
      "Access-Control-Max-Age": "86400",
    };
    const json = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", ...cors } });

    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (url.pathname === "/health") return json({ ok: true });
    if (url.pathname !== "/chat" || request.method !== "POST") return json({ error: "Not found" }, 404);

    if (env.APP_KEY && request.headers.get("x-blaze-key") !== env.APP_KEY) return json({ error: "Unauthorized" }, 401);
    if (!env.ANTHROPIC_API_KEY) return json({ error: "Server isn't configured yet." }, 500);

    let body;
    try { body = await request.json(); } catch { return json({ error: "Bad request" }, 400); }

    const v = validate(body);
    if (v.error) return json({ error: v.error }, 400);

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const limited = await checkLimits(env, v.deviceId, ip);
    if (limited) return json({ error: limited }, 429);

    let r;
    try {
      r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: env.MODEL || "claude-sonnet-5-5",
          max_tokens: 1200,
          system: buildSystemPrompt(v.profile, v.lang),
          messages: v.messages,
        }),
      });
    } catch (e) {
      console.error("upstream fetch failed", e);
      return json({ error: "Blaze can't be reached right now. Try again." }, 502);
    }

    if (!r.ok) {
      console.error("upstream error", r.status, await r.text().catch(() => ""));
      return json({ error: r.status === 429 || r.status === 529 ? "Blaze is busy right now. Try again in a minute." : "Something went wrong on our side. Try again." }, 502);
    }

    const data = await r.json();
    const reply = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    if (!reply) return json({ reply: "I can't help with that one. Try asking it a different way." });
    return json({ reply });
  },
};

export function validate(body) {
  if (!body || typeof body !== "object") return { error: "Bad request" };
  const deviceId = String(body.deviceId || "");
  if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) return { error: "Bad request" };
  if (!Array.isArray(body.messages) || body.messages.length === 0) return { error: "Bad request" };

  const msgs = [];
  for (const m of body.messages.slice(-MAX_MESSAGES)) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") return { error: "Bad request" };
    const content = m.content.trim().slice(0, MAX_CHARS);
    if (!content) continue;
    const last = msgs[msgs.length - 1];
    if (last && last.role === m.role) last.content += "\n\n" + content; // keep roles alternating
    else msgs.push({ role: m.role, content });
  }
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return { error: "Bad request" };

  return {
    deviceId,
    messages: msgs,
    profile: body.profile && typeof body.profile === "object" ? body.profile : {},
    lang: typeof body.lang === "string" ? body.lang.slice(0, 8) : "en",
  };
}

async function checkLimits(env, deviceId, ip) {
  if (!env.LIMITS) return null; // no KV bound → no limits (add KV before going public!)
  const day = DAY();
  const rules = [
    [`d:${deviceId}:${day}`, +env.DAILY_LIMIT_PER_DEVICE || 40, "You've hit today's message limit. Come back tomorrow — and use what we already built. 🔥"],
    [`i:${ip}:${day}`, +env.DAILY_LIMIT_PER_IP || 80, "Too many messages from this network today. Try again tomorrow."],
    [`g:${day}`, +env.DAILY_LIMIT_GLOBAL || 3000, "Blaze is at capacity today. Try again tomorrow."],
  ];
  const counts = await Promise.all(rules.map(([k]) => env.LIMITS.get(k)));
  for (let i = 0; i < rules.length; i++) if ((+counts[i] || 0) >= rules[i][1]) return rules[i][2];
  await Promise.all(rules.map(([k], i) => env.LIMITS.put(k, String((+counts[i] || 0) + 1), { expirationTtl: 172800 })));
  return null;
}
