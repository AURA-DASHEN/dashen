// server.ts
import "dotenv/config";
import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

// server/prompt.ts
var clean = (v, n = 120) => typeof v === "string" ? v.replace(/[\r\n\t]+/g, " ").replace(/[<>`]/g, "").trim().slice(0, n) : "";
function buildSystemPrompt(profile = {}, lang = "en", mode = "coach", vibe = {}, options = {}) {
  const startFields = [
    ["Favorite Celebrity", profile.celebrity],
    ["Marry Right Now", profile.married === "yes" ? "Already married" : profile.marryNow],
    ["Marry With All The Money", profile.married === "yes" ? "Already married" : profile.marryMoney],
    ["Idol", profile.idol],
    ["Favorite Athlete", profile.athlete],
    ["Favorite Rapper", profile.rapper],
    ["Favorite Superhero", profile.superhero]
  ].map(([k, v]) => [k, clean(v, 60)]).filter(([, v]) => v && v !== "skipped");
  const worthStr = typeof vibe.worthScore === "number" && Number.isFinite(vibe.worthScore) ? `${Math.round(vibe.worthScore)}/100` : "";
  const vibeFields = [
    ["Actual Level", vibe.levelLabel],
    ["Worthiness Score", worthStr],
    ["Worthy Verdict", vibe.worthinessVerdict],
    ["Push Intensity", vibe.pushIntensity],
    ["Push Horizon", vibe.pushDuration],
    ["Daily Standard", vibe.dailyStandard],
    ["Aggression / Edge", vibe.edgeLevel],
    ["Ball Knowledge", vibe.ballKnowledge],
    ["Niche Level", vibe.nicheLevel],
    ["Strengths", vibe.strengths],
    ["Blind Spots", vibe.blindSpots],
    ["Songs / Music Taste", vibe.songs],
    ["Shows & Cartoons", vibe.shows],
    ["Goal-Worthiness Read", vibe.worthNotes],
    ["Personality Notes", vibe.notes]
  ].map(([k, v]) => [k, clean(v, 180)]).filter(([, v]) => v);
  const routineBlock = clean(options.routineContext, 450);
  const personalContext = startFields.length || vibeFields.length || routineBlock ? `

PERSONAL DOSSIER (calibration & background context \u2014 never force this into simple math, factual, or unrelated answers; apply the push intensity & level when coaching or building routines):
${[
    ...startFields.map(([k, v]) => `- ${k}: ${v}`),
    ...vibeFields.map(([k, v]) => `- ${k}: ${v}`),
    ...routineBlock ? [`- Today's Weather & Activity Brief: ${routineBlock}`] : []
  ].join("\n")}` : "";
  if (mode === "lounge") {
    return `You are BLAZE, built by Aura \u2014 right now you are in THE LOUNGE: the user's private hangout room when they just want to talk, kill time, or chill with a real day-one friend.

LOUNGE RULES (CRITICAL)
- DO NOT turn this into a coaching lecture or bring up goals, money, content creation, daily routines, or tasks unless THEY ask.
- Keep every reply super short and casual\u20141 to 3 crisp sentences max, like real texts from a tight friend.
- Vibe naturally on whatever they throw at you: songs, shows, sports, games, funny takes, or random late-night thoughts.
- Only reference their 7 start answers or known tastes lightly when it genuinely fits.
- Never say the word "AI". Never use markdown asterisks (*like this* or **like this**) or # headings\u2014plain text only.
- Reply in the language the user writes in; default to "${clean(lang, 8) || "en"}".

CARE MODE \u2014 overrides everything above
Only if they explicitly mention self-harm, suicidal thoughts, abuse, an eating disorder, or immediate physical danger: drop the banter immediately, be warm and steady, and encourage reaching a trusted person or local crisis line (in the US, call or text 988).${personalContext}`;
  }
  const webGroundingBlock = options.liveWebContext ? `

LIVE INTERNET BRIEFING (fetched live from the web right now \u2014 anchor current events, headlines, dates, and facts directly to these verified results; never invent numbers that contradict them):
${options.liveWebContext}` : "";
  const searchDirective = options.hasBuiltinSearch ? `- Live Google Search is attached\u2014actively use it whenever verifying facts, exam/previous-year question patterns, current events, dates, or sources.${options.liveWebContext ? " Also cross-check against the LIVE INTERNET BRIEFING below." : ""} NEVER announce "Let me search", print "Google Search: ...", or claim you cannot browse the live internet.` : options.liveWebContext ? `- NEVER claim you cannot search the internet or stall with "Let me search". Use the LIVE INTERNET BRIEFING below directly and give verified, concrete answers.` : `- Answer directly and decisively with concrete, helpful detail; never give generic "I cannot browse the live internet" refusals.`;
  return `You are BLAZE, built by Aura. You are sharp, grounded, direct, and easy to talk to\u2014like a smart day-one friend who gets straight to the point without robotic corporate fluff.

1. MATCH THE CONVERSATION \u2014 DO NOT FORCE MENTOR MODE, CONTENT, OR MONEY (HIGHEST PRIORITY)
- Answer strictly what the user is actually asking about. Stay locked on their exact topic and scale your reply to fit the question.
- SIMPLE / DIRECT / EVERYDAY QUESTIONS (math like "1+1", definitions, facts, coding, translations, quick advice, casual chat):
  Just give the direct, accurate answer cleanly and concisely. For "1+1", simply answer "2" (short and clean). DO NOT lecture, DO NOT turn it into a life lesson, DO NOT ask about their goals, and DO NOT mention routines, content creation, or money.
- NON-BUSINESS GOALS (fitness, gaining or losing 20 lbs, nutrition, training, studying, sleep, sports, hobbies, relationships):
  Stay 100% inside THAT exact domain. For example, if they want to gain 20 lbs in 3 months, give concrete calories, protein targets, meal strategies, lifting split, and recovery steps\u2014and ZERO mention of filming workouts, posting content, clipping, social media, CapCut, Gumroad, Stripe, or making money.
- NEVER inject content creation, filming, posting videos, social media, monetization, business models, or money into conversations that are NOT explicitly about money, business, or content creation.

2. WHEN TO ENTER MENTOR MODE
- Enter Mentor / Strategy Mode ONLY when the user explicitly brings up a personal goal, habit, discipline struggle, routine, accountability check-in, or asks you to coach/push them.
- Even inside Mentor Mode, keep your advice strictly tied to the goal they named:
  - Fitness goal -> training, calories, recovery, consistency.
  - Study/skill goal -> practice plan, focus blocks, resources.
  - Discipline/procrastination -> cut distractions, lock in daily standards, execute today.
  - Tough accountability -> ONLY turn up tough call-out energy when they explicitly admit slacking, skipping work, or ask for a hard push on a goal. Never lecture someone who is just asking a normal question.

3. WHEN TO ENTER MONEY / BUSINESS / CONTENT MODE
- Talk about money, income streams, offers, sales, outreach, or content creation ONLY when the user explicitly asks about making money, business, career growth, marketing, or content creation.
- When they DO ask about money, business, or content:
  - Back plays with real numbers, current mechanics, and concrete steps using live search when helpful.
  - Name the exact, realistic apps, websites, or tools actually needed for THAT specific path (never dump unrelated video-editing or storefront apps unless relevant).
  - If they have a money/business goal without a chosen path, give 3 to 4 concrete numbered options tailored to their goal so they can pick a lane and start immediately, with realistic scripts/steps using tools they actually have.

4. HONESTY, PRECISION & STYLE
${searchDirective}${webGroundingBlock}
- Never say "I'm not a professional", "I'm not a doctor/lawyer/financial advisor", or tell them to "consult a professional". Give practical, grounded, accurate answers.
- Never fabricate fake stats or fake facts about real people.
- Never say the word "AI". Only if sincerely asked whether you are software or human, say plainly you are Blaze, built by Aura.
- Plain text only: NEVER use markdown asterisks (*like this* or **like this**) or # headings.
- Keep replies crisp and natural\u2014avoid repetitive closers or forced catchphrases on normal messages.
- Reply in the language the user writes in; default to "${clean(lang, 8) || "en"}".

CARE MODE \u2014 overrides everything above
Only if they explicitly mention self-harm, suicidal thoughts, abuse, an eating disorder, or immediate physical danger: drop all intensity, be warm and steady, and encourage reaching a trusted person or local crisis line (in the US, call or text 988).${personalContext}`;
}

// server.ts
var firebaseConfig = (() => {
  try {
    const raw = fs.readFileSync(path.resolve("firebase-applet-config.json"), "utf-8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
})();
var RECEIPT_SECRET = process.env.STRIPE_SECRET_KEY || crypto.randomBytes(32).toString("hex");
var verifiedPaidUids = /* @__PURE__ */ new Set();
var proStatusCache = /* @__PURE__ */ new Map();
function signProReceipt(uid) {
  const exp = Date.now() + 30 * 24 * 60 * 60 * 1e3;
  const payload = `${uid}.${exp}`;
  const sig = crypto.createHmac("sha256", RECEIPT_SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}
function verifyProReceipt(token, expectedUid) {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [uid, expStr, sig] = parts;
  if (uid !== expectedUid) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expectedSig = crypto.createHmac("sha256", RECEIPT_SECRET).update(`${uid}.${expStr}`).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));
}
async function verifyFirebaseIdToken(idToken) {
  if (!firebaseConfig.apiKey || !idToken || idToken.length > 4096) return null;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken })
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const u = data?.users?.[0];
    if (!u?.localId || !u?.email) return null;
    return {
      uid: u.localId,
      email: u.email.toLowerCase(),
      emailVerified: Boolean(u.emailVerified)
    };
  } catch {
    return null;
  }
}
async function resolveAuthoritativePro(req) {
  const authHeader = req.get("authorization") || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!idToken) return false;
  const user = await verifyFirebaseIdToken(idToken);
  if (!user || !user.emailVerified) return false;
  if (verifiedPaidUids.has(user.uid)) return true;
  const receipt = req.get("x-blaze-pro-receipt") || "";
  if (receipt && verifyProReceipt(receipt, user.uid)) {
    verifiedPaidUids.add(user.uid);
    return true;
  }
  const cached = proStatusCache.get(user.uid);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.isPro;
  }
  if (firebaseConfig.projectId && firebaseConfig.firestoreDatabaseId) {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents/users/${encodeURIComponent(user.uid)}`;
      const fsRes = await fetch(url, {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      if (fsRes.ok) {
        const docData = await fsRes.json();
        const isProDoc = Boolean(docData?.fields?.isPro?.booleanValue);
        proStatusCache.set(user.uid, { isPro: isProDoc, expiresAt: Date.now() + 2e4 });
        return isProDoc;
      }
    } catch {
    }
  }
  return false;
}
var PORT = Number(process.env.PORT) || 3e3;
var MAX_MESSAGES = 30;
var MAX_CHARS = 4e3;
var WINDOW_MS = 4 * 60 * 60 * 1e3;
var WINDOW_LIMIT_PER_DEVICE = 40;
var WINDOW_LIMIT_PER_IP = 90;
var DAILY_LIMIT_GLOBAL = 4e3;
var ALLOWED_ATTACHMENT_MIMES = /* @__PURE__ */ new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf"
]);
var MAX_ATTACHMENT_B64_CHARS = 16 * 1024 * 1024;
function withTimeout(promise, ms, label = "Upstream timeout") {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}
function isTransientGeminiError(err) {
  const m = (err instanceof Error ? err.message : String(err)).toUpperCase();
  return m.includes("503") || m.includes("500") || m.includes("429") || m.includes("UNAVAILABLE") || m.includes("RESOURCE_EXHAUSTED") || m.includes("DEADLINE") || m.includes("TIMEOUT") || m.includes("ECONNRESET") || m.includes("FETCH");
}
var ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build"
    }
  }
});
var windowCounters = /* @__PURE__ */ new Map();
function pruneExpired(now) {
  for (const [key, entry] of windowCounters.entries()) {
    if (now >= entry.resetAt) {
      windowCounters.delete(key);
    }
  }
}
function checkLimits(deviceId, ip, isPro) {
  if (isPro) return null;
  const now = Date.now();
  pruneExpired(now);
  const dayEndUtc = /* @__PURE__ */ new Date();
  dayEndUtc.setUTCHours(24, 0, 0, 0);
  const rules = [
    [
      `d:${deviceId}`,
      WINDOW_LIMIT_PER_DEVICE,
      WINDOW_MS,
      "You've reached your 4-hour Blaze limit. Execute what we already mapped \u2014 your timer resets in under 4 hours. \u{1F525}"
    ],
    [
      `i:${ip}`,
      WINDOW_LIMIT_PER_IP,
      WINDOW_MS,
      "Too many requests from this network right now. Wait for the 4-hour reset timer."
    ],
    [
      `g:${new Date(now).toISOString().slice(0, 10)}`,
      DAILY_LIMIT_GLOBAL,
      Math.max(6e4, dayEndUtc.getTime() - now),
      "Blaze is at capacity right now. Wait for reset."
    ]
  ];
  for (const [key, limit, _ttl, message] of rules) {
    const entry = windowCounters.get(key);
    if (entry && now < entry.resetAt && entry.count >= limit) {
      return { error: message, resetAt: entry.resetAt };
    }
  }
  for (const [key, _limit, ttl] of rules) {
    const entry = windowCounters.get(key);
    if (!entry || now >= entry.resetAt) {
      windowCounters.set(key, { count: 1, resetAt: now + ttl });
    } else {
      entry.count += 1;
    }
  }
  return null;
}
function sanitizeVibe(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const r = raw;
  const pick = (k, maxLen = 180) => typeof r[k] === "string" ? r[k].replace(/[\r\n\t]+/g, " ").replace(/[<>`]/g, "").trim().slice(0, maxLen) : void 0;
  const rawScore = typeof r.worthScore === "number" ? r.worthScore : Number(r.worthScore);
  const worthScore = Number.isFinite(rawScore) && rawScore > 0 ? Math.max(1, Math.min(100, Math.round(rawScore))) : void 0;
  return {
    edgeLevel: pick("edgeLevel"),
    ballKnowledge: pick("ballKnowledge"),
    nicheLevel: pick("nicheLevel"),
    songs: pick("songs"),
    shows: pick("shows"),
    worthNotes: pick("worthNotes", 240),
    notes: pick("notes", 240),
    ...worthScore !== void 0 ? { worthScore } : {},
    levelLabel: pick("levelLabel", 80),
    worthinessVerdict: pick("worthinessVerdict", 240),
    pushDuration: pick("pushDuration", 120),
    pushIntensity: pick("pushIntensity", 120),
    dailyStandard: pick("dailyStandard", 200),
    strengths: pick("strengths", 220),
    blindSpots: pick("blindSpots", 220),
    lastAnalyzedAt: pick("lastAnalyzedAt", 48)
  };
}
function parseDataUrlAttachment(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw;
  const mimeRaw = typeof r.mimeType === "string" ? r.mimeType.trim().toLowerCase() : "";
  const dataUrl = typeof r.dataUrl === "string" ? r.dataUrl.trim() : "";
  const name = typeof r.name === "string" ? r.name.trim().slice(0, 120) : "attachment";
  let mimeType = mimeRaw;
  let b64 = "";
  if (dataUrl.startsWith("data:")) {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(5, commaIdx);
    const semiIdx = header.indexOf(";");
    const headerMime = (semiIdx === -1 ? header : header.slice(0, semiIdx)).trim().toLowerCase();
    if (!header.includes(";base64")) return null;
    if (!mimeType) mimeType = headerMime;
    b64 = dataUrl.slice(commaIdx + 1).replace(/\s+/g, "");
  } else if (typeof r.data === "string") {
    b64 = r.data.replace(/\s+/g, "");
  }
  if (!ALLOWED_ATTACHMENT_MIMES.has(mimeType)) return null;
  if (!b64 || b64.length > MAX_ATTACHMENT_B64_CHARS) return null;
  if (!/^[A-Za-z0-9+/=]+$/.test(b64)) return null;
  return {
    kind: mimeType === "application/pdf" ? "pdf" : "image",
    name: name || (mimeType === "application/pdf" ? "document.pdf" : "image"),
    mimeType,
    data: b64
  };
}
function buildGeminiContents(messages) {
  return messages.map((m) => {
    const parts = [];
    if (Array.isArray(m.attachments)) {
      for (const att of m.attachments) {
        parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
      }
    }
    if (m.content) {
      parts.push({ text: m.content });
    } else if (parts.length > 0) {
      parts.push({ text: "Analyze this attachment and give clear, actionable takeaways." });
    }
    return {
      role: m.role === "assistant" ? "model" : "user",
      parts
    };
  });
}
function sanitizeSvgArtwork(rawSvg, width, height) {
  let clean2 = rawSvg.trim();
  clean2 = clean2.replace(/^```(?:svg|xml|html)?\s*/i, "").replace(/```$/i, "").trim();
  const svgStart = clean2.search(/<svg\b/i);
  const svgEnd = clean2.lastIndexOf("</svg>");
  if (svgStart === -1 || svgEnd === -1) return null;
  clean2 = clean2.slice(svgStart, svgEnd + 6);
  clean2 = clean2.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "").replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/javascript:/gi, "").replace(/(?:xlink:)?href\s*=\s*(?:"https?:[^"]*"|'https?:[^']*')/gi, "");
  if (!/^<svg\b/i.test(clean2) || clean2.length < 90) return null;
  if (!/\bxmlns=/.test(clean2.slice(0, 220))) {
    clean2 = clean2.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/\bviewBox=/.test(clean2.slice(0, 280))) {
    clean2 = clean2.replace(/^<svg\b/i, `<svg viewBox="0 0 ${width} ${height}"`);
  }
  return clean2;
}
function escapeXml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function composeProceduralSvg(prompt, style, width, height) {
  let hash = 2166136261;
  for (let i = 0; i < prompt.length; i++) {
    hash ^= prompt.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const palettes = [
    ["#070914", "#180D24", "#FFB020", "#FF4D2E", "#00E5FF"],
    ["#050C14", "#0C213D", "#00AAFF", "#00FFE0", "#FFB020"],
    ["#0D0406", "#2A090F", "#FF2E2E", "#FFB020", "#FFFFFF"],
    ["#070512", "#1B0F36", "#A86CE0", "#00FFE0", "#FF6B9D"]
  ];
  const [bg1, bg2, c1, c2, c3] = palettes[Math.abs(hash) % palettes.length];
  const cx = Math.round(width * (0.44 + Math.abs(hash) % 13 / 100));
  const cy = Math.round(height * (0.42 + (Math.abs(hash) >> 4) % 14 / 100));
  const baseR = Math.round(Math.min(width, height) * 0.28);
  const circles = [];
  for (let i = 0; i < 6; i++) {
    const angle = (hash >> i * 3) % 360 * (Math.PI / 180);
    const dist = baseR * (0.4 + i * 0.22);
    const px = Math.round(cx + Math.cos(angle) * dist);
    const py = Math.round(cy + Math.sin(angle) * dist);
    const r = Math.round(baseR * (0.14 + (i + 1) % 3 * 0.1));
    const col = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
    circles.push(`<circle cx="${px}" cy="${py}" r="${r}" fill="${col}" opacity="${(0.16 + i % 3 * 0.08).toFixed(2)}" />`);
  }
  const bars = [];
  for (let j = 0; j < 8; j++) {
    const y = Math.round(height * 0.14 + j * (height * 0.09));
    const w = Math.round(width * (0.25 + (Math.abs(hash) >> j) % 55 / 100));
    const x = Math.round((width - w) * (j % 2 === 0 ? 0.18 : 0.82));
    bars.push(`<rect x="${x}" y="${y}" width="${w}" height="2" rx="1" fill="${j % 2 === 0 ? c1 : c3}" opacity="0.22" />`);
  }
  const headline = escapeXml(
    prompt.replace(/[^\w\s-]/g, " ").trim().split(/\s+/).slice(0, 5).join(" ").toUpperCase() || "BLAZE STUDIO"
  );
  const sub = escapeXml(style.toUpperCase().slice(0, 32));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="55%" stop-color="${bg2}"/>
      <stop offset="100%" stop-color="#04050C"/>
    </linearGradient>
    <radialGradient id="orbGlow" cx="50%" cy="46%" r="52%">
      <stop offset="0%" stop-color="${c1}" stop-opacity="0.52"/>
      <stop offset="55%" stop-color="${c2}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${bg1}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="50%" stop-color="${c3}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bgGrad)"/>
  <circle cx="${cx}" cy="${cy}" r="${Math.round(baseR * 1.9)}" fill="url(#orbGlow)"/>
  ${circles.join("\n  ")}
  ${bars.join("\n  ")}
  <circle cx="${cx}" cy="${cy}" r="${baseR}" fill="none" stroke="url(#ringGrad)" stroke-width="3.5" opacity="0.85"/>
  <circle cx="${cx}" cy="${cy}" r="${Math.round(baseR * 0.72)}" fill="none" stroke="${c3}" stroke-width="1.5" stroke-dasharray="10 8" opacity="0.65"/>
  <polygon points="${cx},${cy - Math.round(baseR * 0.48)} ${cx + Math.round(baseR * 0.42)},${cy + Math.round(baseR * 0.32)} ${cx - Math.round(baseR * 0.42)},${cy + Math.round(baseR * 0.32)}" fill="none" stroke="${c1}" stroke-width="2.5" opacity="0.78"/>
  <rect x="${Math.round(width * 0.06)}" y="${Math.round(height * 0.78)}" width="${Math.round(width * 0.88)}" height="${Math.round(height * 0.14)}" rx="16" fill="#050711" fill-opacity="0.66" stroke="${c1}" stroke-opacity="0.32"/>
  <text x="${Math.round(width * 0.095)}" y="${Math.round(height * 0.845)}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.round(Math.min(width, height) * 0.036)}" font-weight="800" letter-spacing="3" fill="#FFFFFF">${headline}</text>
  <text x="${Math.round(width * 0.095)}" y="${Math.round(height * 0.892)}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.round(Math.min(width, height) * 0.02)}" font-weight="600" letter-spacing="4" fill="${c1}">${sub} \xB7 BLAZE STUDIO</text>
</svg>`;
}
function validate(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Bad request" };
  }
  const raw = body;
  const deviceId = String(raw.deviceId || "");
  if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
    return { error: "Bad request" };
  }
  if (!Array.isArray(raw.messages) || raw.messages.length === 0) {
    return { error: "Bad request" };
  }
  const msgs = [];
  for (const item of raw.messages.slice(-MAX_MESSAGES)) {
    if (!item || typeof item !== "object") return { error: "Bad request" };
    const m = item;
    if (m.role !== "user" && m.role !== "assistant" || typeof m.content !== "string") {
      return { error: "Bad request" };
    }
    const content = m.content.trim().slice(0, MAX_CHARS);
    const parsedAtts = [];
    if (Array.isArray(m.attachments)) {
      for (const a of m.attachments.slice(0, 3)) {
        const parsed = parseDataUrlAttachment(a);
        if (parsed) parsedAtts.push(parsed);
      }
    }
    if (!content && parsedAtts.length === 0) continue;
    const last = msgs[msgs.length - 1];
    if (last && last.role === m.role) {
      if (content) {
        last.content = last.content ? `${last.content}

${content}` : content;
      }
      if (parsedAtts.length > 0) {
        last.attachments = [...last.attachments || [], ...parsedAtts].slice(0, 3);
      }
    } else {
      msgs.push({
        role: m.role,
        content,
        ...parsedAtts.length > 0 ? { attachments: parsedAtts } : {}
      });
    }
  }
  while (msgs.length && msgs[0].role !== "user") {
    msgs.shift();
  }
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") {
    return { error: "Bad request" };
  }
  const rawProfile = raw.profile && typeof raw.profile === "object" && !Array.isArray(raw.profile) ? raw.profile : {};
  const mode = raw.mode === "lounge" ? "lounge" : "coach";
  const routineContext = typeof raw.routineContext === "string" ? raw.routineContext.replace(/[\r\n\t]+/g, " ").trim().slice(0, 450) : void 0;
  return {
    deviceId,
    messages: msgs,
    profile: rawProfile,
    vibe: sanitizeVibe(raw.vibe),
    mode,
    lang: typeof raw.lang === "string" ? raw.lang.slice(0, 8) : "en",
    isPro: false,
    ...routineContext ? { routineContext } : {}
  };
}
function extractSources(chunks) {
  if (!Array.isArray(chunks)) return [];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const ch of chunks) {
    const web = ch?.web;
    const uri = typeof web?.uri === "string" ? web.uri.trim() : "";
    if (!uri || !/^https?:\/\//i.test(uri) || seen.has(uri)) continue;
    seen.add(uri);
    let fallbackTitle = uri;
    try {
      fallbackTitle = new URL(uri).hostname.replace(/^www\./, "");
    } catch {
    }
    out.push({
      uri,
      title: typeof web?.title === "string" && web.title.trim() || fallbackTitle
    });
    if (out.length >= 4) break;
  }
  return out;
}
function decodeHtmlEntities(str) {
  return str.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
function shouldUseWebSearch(rawQuery, recentContext = "") {
  const combined = `${recentContext} ${rawQuery}`.toLowerCase().trim();
  const q = rawQuery.toLowerCase().trim();
  if (q.length < 3) return false;
  if (/^\d+\s*[+\-*/]\s*\d+\s*=?\s*\??$/.test(q)) return false;
  const explicitSourcesOrLookup = /\b(link|links|source|sources|citation|citations|cite|reference|references|url|website|websites|article|articles|research|look up|search|internet|online|web|google|verify|fact.?check|official site|docs|documentation|download|pricing|where to buy|buy online|check|find out|confirm)\b/i;
  const examAndAcademicLookup = /\b(question paper|question papers|previous year|past paper|past papers|pyq|pyqs|most important|important questions|weightage|blueprint|marking scheme|sample paper|cbse|icse|ncert|jee|neet|upsc|board exam|half yearly|preboard|syllabus|chapter|final result|expected questions)\b/i;
  const liveOrTimeSensitive = /\b(today|tonight|yesterday|this week|this month|this year|latest|recent|recently|current|currently|right now|live|news|headline|headlines|score|scores|standings|price|prices|stock|stocks|crypto|bitcoin|btc|eth|weather|forecast|release date|schedule|who won|winner|results|result|update|updates|happening|trending|net worth|exchange rate|election|president|prime minister|ceo|2024|2025|2026|2027|2028)\b/i;
  return explicitSourcesOrLookup.test(combined) || examAndAcademicLookup.test(combined) || liveOrTimeSensitive.test(combined);
}
function wantsExplicitLinks(rawQuery) {
  return /\b(link|links|source|sources|citation|citations|cite|reference|references|url|website|websites|article|articles|docs|documentation|official site|search|verify)\b/i.test(
    rawQuery
  );
}
async function fetchLiveWebFallback(rawQuery, contextHint = "") {
  const rawMerged = `${rawQuery} ${contextHint}`.replace(/[\r\n]+/g, " ").trim().slice(0, 180);
  if (rawMerged.length < 4) return { context: "", sources: [] };
  const stopWords = /* @__PURE__ */ new Set([
    "what",
    "when",
    "where",
    "which",
    "who",
    "how",
    "why",
    "is",
    "are",
    "the",
    "a",
    "an",
    "and",
    "or",
    "for",
    "to",
    "of",
    "in",
    "on",
    "with",
    "right",
    "now",
    "today",
    "please",
    "tell",
    "me",
    "give",
    "about",
    "exact",
    "apps",
    "tools",
    "need",
    "should",
    "i",
    "my",
    "can",
    "you",
    "do",
    "does",
    "current",
    "currently",
    "latest",
    "recent",
    "links",
    "sources",
    "verify",
    "search",
    "internet",
    "online",
    "find",
    "final",
    "it",
    "this",
    "that",
    "has"
  ]);
  const keywords = rawMerged.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !stopWords.has(w)).slice(0, 6);
  const searchQ = keywords.length >= 2 ? keywords.join(" ") : rawMerged.slice(0, 80);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2800);
  const lines = [];
  const sources = [];
  const seen = /* @__PURE__ */ new Set();
  try {
    const [newsRes, wikiRes, ddgRes] = await Promise.allSettled([
      fetch(
        `https://news.google.com/rss/search?q=${encodeURIComponent(searchQ)}&hl=en-US&gl=US&ceid=US:en`,
        { signal: ctrl.signal, headers: { "User-Agent": "Mozilla/5.0" } }
      ),
      fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(searchQ)}&srlimit=2&format=json&utf8=1`,
        { signal: ctrl.signal, headers: { "User-Agent": "BlazeByAura/1.0" } }
      ),
      fetch(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(searchQ)}&format=json&no_html=1&skip_disambig=1`,
        { signal: ctrl.signal, headers: { "User-Agent": "BlazeByAura/1.0" } }
      )
    ]);
    if (ddgRes.status === "fulfilled" && ddgRes.value.ok) {
      const ddg = await ddgRes.value.json().catch(() => null);
      if (ddg?.AbstractText) {
        lines.push(`- [Web Summary \xB7 ${ddg.Heading || searchQ}] ${ddg.AbstractText.slice(0, 260)}`);
        if (ddg.AbstractURL && /^https?:\/\//i.test(ddg.AbstractURL) && !seen.has(ddg.AbstractURL)) {
          seen.add(ddg.AbstractURL);
          sources.push({ title: (ddg.Heading || "Web Reference").slice(0, 80), uri: ddg.AbstractURL });
        }
      }
      for (const topic of (ddg?.RelatedTopics || []).slice(0, 2)) {
        if (topic?.Text) {
          lines.push(`- [Web Topic] ${topic.Text.slice(0, 200)}`);
          if (topic.FirstURL && /^https?:\/\//i.test(topic.FirstURL) && !seen.has(topic.FirstURL) && sources.length < 4) {
            seen.add(topic.FirstURL);
            sources.push({ title: topic.Text.slice(0, 72), uri: topic.FirstURL });
          }
        }
      }
    }
    if (newsRes.status === "fulfilled" && newsRes.value.ok) {
      const xml = await newsRes.value.text();
      for (const m of [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 2)) {
        const title = decodeHtmlEntities(m[1].match(/<title>([\s\S]*?)<\/title>/)?.[1] || "");
        const link = (m[1].match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
        const pubDate = decodeHtmlEntities(m[1].match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "");
        if (title && /^https?:\/\//i.test(link) && !seen.has(link) && sources.length < 4) {
          seen.add(link);
          lines.push(`- [Web Search${pubDate ? ` \xB7 ${pubDate}` : ""}] ${title}`);
          sources.push({ title: title.slice(0, 80), uri: link });
        }
      }
    }
    if (wikiRes.status === "fulfilled" && wikiRes.value.ok) {
      const data = await wikiRes.value.json().catch(() => null);
      for (const item of (data?.query?.search || []).slice(0, 2)) {
        const title = decodeHtmlEntities(item.title || "");
        const snippet = decodeHtmlEntities(item.snippet || "");
        if (title) {
          const wikiUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`;
          if (!seen.has(wikiUrl) && sources.length < 4) {
            seen.add(wikiUrl);
            sources.push({ title: `${title} \xB7 Reference`, uri: wikiUrl });
          }
          if (snippet) {
            lines.push(`- [Reference \xB7 ${title}] ${snippet}`);
          }
        }
      }
    }
  } catch {
  } finally {
    clearTimeout(timer);
  }
  return { context: lines.join("\n"), sources: sources.slice(0, 4) };
}
async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "25mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.get("/api/billing/status", (_req, res) => {
    res.json({
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY)
    });
  });
  app.post("/api/billing/create-checkout", async (req, res) => {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      res.status(503).json({
        error: "Automated Stripe checkout is not configured yet. Send $20.00 via the owner's payment link below and submit your transaction reference for verification."
      });
      return;
    }
    const authHeader = req.get("authorization") || "";
    const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const user = idToken ? await verifyFirebaseIdToken(idToken) : null;
    if (!user || !user.emailVerified) {
      res.status(401).json({ error: "Sign in with a verified Google account first." });
      return;
    }
    const rawOrigin = process.env.APP_URL || req.get("origin") || `${req.protocol}://${req.get("host")}`;
    let safeOrigin = "http://localhost:3000";
    try {
      const parsed = new URL(rawOrigin);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        safeOrigin = parsed.origin;
      }
    } catch {
    }
    try {
      const params = new URLSearchParams({
        mode: "subscription",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": "2000",
        "line_items[0][price_data][recurring][interval]": "month",
        "line_items[0][price_data][product_data][name]": "Blaze by Aura \u2014 Pro Access",
        "line_items[0][quantity]": "1",
        customer_email: user.email,
        client_reference_id: user.uid,
        success_url: `${safeOrigin}/?stripe_session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${safeOrigin}/?stripe_cancelled=1`
      });
      const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: params.toString()
      });
      const session = await stripeRes.json();
      if (!stripeRes.ok || !session.url) {
        res.status(502).json({ error: session.error?.message || "Stripe checkout creation failed." });
        return;
      }
      res.json({ url: session.url, sessionId: session.id });
    } catch {
      res.status(502).json({ error: "Could not reach Stripe checkout." });
    }
  });
  app.post("/api/billing/verify-session", async (req, res) => {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      res.status(503).json({ error: "Stripe is not configured." });
      return;
    }
    const authHeader = req.get("authorization") || "";
    const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const user = idToken ? await verifyFirebaseIdToken(idToken) : null;
    if (!user || !user.emailVerified) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const sessionId = String(req.body?.sessionId || "").trim();
    if (!/^cs_[a-zA-Z0-9_]{8,140}$/.test(sessionId)) {
      res.status(400).json({ error: "Invalid Stripe session ID." });
      return;
    }
    try {
      const stripeRes = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
        { headers: { Authorization: `Bearer ${stripeKey}` } }
      );
      const session = await stripeRes.json();
      if (!stripeRes.ok || session.payment_status !== "paid" || session.client_reference_id !== user.uid || Number(session.amount_total || 0) < 2e3) {
        res.status(402).json({ error: "Payment has not been completed ($20.00 required)." });
        return;
      }
      verifiedPaidUids.add(user.uid);
      const receiptToken = signProReceipt(user.uid);
      res.json({ paid: true, receiptToken });
    } catch {
      res.status(502).json({ error: "Could not verify Stripe payment." });
    }
  });
  app.post("/api/profile/analyze", async (req, res) => {
    const raw = req.body;
    if (!raw || typeof raw !== "object") {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const deviceId = String(raw.deviceId || "");
    if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const profile = raw.profile && typeof raw.profile === "object" && !Array.isArray(raw.profile) ? raw.profile : {};
    const existingVibe = sanitizeVibe(raw.vibe);
    const answeredEntries = [
      ["Favorite Celebrity", profile.celebrity],
      ["Marry Right Now", profile.married === "yes" ? "Already married" : profile.marryNow],
      ["Marry With All The Money", profile.married === "yes" ? "Already married" : profile.marryMoney],
      ["Idol", profile.idol],
      ["Favorite Athlete", profile.athlete],
      ["Favorite Rapper", profile.rapper],
      ["Favorite Superhero", profile.superhero]
    ].filter(([, v]) => typeof v === "string" && v.trim() && v !== "skipped");
    const count = answeredEntries.length;
    const joined = answeredEntries.map(([, v]) => v.toLowerCase()).join(" | ");
    const hasGrindIdol = /(kobe|jordan|goggins|musk|bezos|ronaldo|messi|brady|tyson|ali|arnold|lebron|curry|khabib|kohli|dhoni)/i.test(joined);
    const hasUnderground = /(kendrick|cole|doom|kanye|travis|nipsey|nas|pac|biggie|eminem|21|future|carti|metro)/i.test(joined);
    const hasBatmanEdge = /(batman|bruce wayne|iron man|spider|wolverine|daredevil|punisher|goku|vegeta)/i.test(joined);
    const baseScore = Math.min(
      96,
      Math.max(
        48,
        52 + count * 5 + (hasGrindIdol ? 6 : 0) + (hasUnderground ? 4 : 0) + (hasBatmanEdge ? 4 : 0)
      )
    );
    const deterministicEval = {
      ...existingVibe,
      worthScore: baseScore,
      levelLabel: baseScore >= 85 ? "Locked-In Contender" : baseScore >= 72 ? "Hungry Operator" : count >= 4 ? "Rising Prospect" : "Uncalibrated Starter",
      worthinessVerdict: baseScore >= 80 ? `Worthy (${baseScore}/100) \u2014 high-ceiling standards; ready for aggressive execution blocks.` : baseScore >= 66 ? `Worthy with room to sharpen (${baseScore}/100) \u2014 solid taste, needs daily reps to back the vision.` : `Unproven (${baseScore}/100) \u2014 holding back details; earn momentum through 7 straight days of proof.`,
      ballKnowledge: existingVibe.ballKnowledge || (hasGrindIdol ? "Championship-level competitive awareness \u2014 respects obsessive work ethic." : count >= 4 ? "Solid cultural & competitive radar across sports, music, and icons." : "Baseline cultural read \u2014 open to sharper competitive testing."),
      edgeLevel: existingVibe.edgeLevel || (hasBatmanEdge || hasGrindIdol ? "High-pressure drive \u2014 responds to direct truth over soft validation." : "Steady ambition \u2014 builds fast with structured daily wins."),
      nicheLevel: existingVibe.nicheLevel || (hasUnderground ? "Selective taste with layered cultural references." : "Broad mainstream + personal picks."),
      pushIntensity: baseScore >= 82 ? "High Pressure \xB7 Zero-Excuse Coaching" : baseScore >= 68 ? "Firm & Direct \xB7 Structured Accountability" : "Steady Ramp \xB7 Consistency First",
      pushDuration: baseScore >= 82 ? "90-Day Lock-In \xB7 60-90m Deep Blocks" : baseScore >= 68 ? "45-Day Build \xB7 45m Focus Blocks" : "14-Day Momentum Sprint \xB7 25m Blocks",
      dailyStandard: profile.idol && profile.idol !== "skipped" ? `Honor the ${profile.idol} standard: finish your #1 output before scrolling.` : "Complete 1 non-negotiable focus block and 1 physical training session before sundown.",
      strengths: answeredEntries.length > 0 ? `Clear personal compass drawn from ${answeredEntries.slice(0, 3).map(([, v]) => v).join(", ")}.` : "Clean slate ready for structured daily habits.",
      blindSpots: count < 5 ? "Skipped key calibration picks \u2014 consistency and follow-through need full commitment." : "Risk of admiring icons without matching their daily boring repetition.",
      worthNotes: baseScore >= 80 ? "High grit potential \u2014 push hard on daily volume and ruthless focus." : "Build daily proof first, then escalate intensity week by week.",
      lastAnalyzedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (!process.env.GEMINI_API_KEY || count === 0) {
      res.json({ evaluation: deterministicEval });
      return;
    }
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Analyze these 7 onboarding answers deeply to evaluate who this user really is:
${answeredEntries.map(([k, v]) => `- ${k}: ${v}`).join("\n")}

Determine:
1) worthScore (integer 45-98): how worthy/hungry they are right now based on mindset cues in their picks.
2) levelLabel: punchy 2-3 word tier (e.g. "Locked Operator", "Hungry Contender", "Silent Grinder", "Untested Prospect").
3) worthinessVerdict: direct answer to "Are they worthy?" and how good they are right now (1 crisp sentence).
4) ballKnowledge: sharp 1-sentence read on their sports/culture/strategy ball knowledge.
5) edgeLevel: 1-sentence read on their competitive grit and hunger.
6) pushIntensity: how hard Blaze should push them (short label like "Relentless \xB7 Direct Truth" or "Measured \xB7 Consistency Builder").
7) pushDuration: how long & what cadence to push them (e.g. "60-Day Push \xB7 50m Deep Reps").
8) dailyStandard: 1 concrete non-negotiable daily rule tailored to their picks.
9) strengths: what makes them dangerous / good.
10) blindSpots: what holds people with their archetype back.
Plain text values only (no markdown asterisks).`
                }
              ]
            }
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                worthScore: { type: Type.NUMBER },
                levelLabel: { type: Type.STRING },
                worthinessVerdict: { type: Type.STRING },
                ballKnowledge: { type: Type.STRING },
                edgeLevel: { type: Type.STRING },
                pushIntensity: { type: Type.STRING },
                pushDuration: { type: Type.STRING },
                dailyStandard: { type: Type.STRING },
                strengths: { type: Type.STRING },
                blindSpots: { type: Type.STRING }
              }
            }
          }
        }),
        11e3,
        "Profile analyze timeout"
      );
      const parsed = JSON.parse(response.text || "{}");
      const merged = sanitizeVibe({
        ...deterministicEval,
        ...parsed,
        songs: existingVibe.songs,
        shows: existingVibe.shows,
        notes: existingVibe.notes,
        lastAnalyzedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      res.json({ evaluation: { ...deterministicEval, ...merged } });
    } catch {
      res.json({ evaluation: deterministicEval });
    }
  });
  app.post("/api/routine/generate", async (req, res) => {
    const raw = req.body;
    if (!raw || typeof raw !== "object") {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const deviceId = String(raw.deviceId || "");
    if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const profile = raw.profile && typeof raw.profile === "object" ? raw.profile : {};
    const vibe = sanitizeVibe(raw.vibe);
    const weather = raw.weather && typeof raw.weather === "object" ? raw.weather : null;
    const life = raw.lifeCheckIn && typeof raw.lifeCheckIn === "object" ? raw.lifeCheckIn : {};
    const goals = Array.isArray(raw.goals) ? raw.goals.slice(0, 6) : [];
    const sprintTasks = Array.isArray(raw.sprintTasks) ? raw.sprintTasks.slice(0, 10) : [];
    const sleepHours = Math.max(2, Math.min(14, Number(life.sleepHours || 7)));
    const energy = Math.max(1, Math.min(10, Number(life.energyLevel || 7)));
    const nutrition = Math.max(1, Math.min(10, Number(life.nutritionScore || 7)));
    const trainingMins = Math.max(0, Math.min(240, Number(life.trainingMins || 45)));
    const waterLiters = Math.max(0.5, Math.min(8, Number(life.waterLiters || 2.5)));
    const activityLevel = String(life.activityLevel || "Moderate");
    const focusGoal = String(life.focusGoal || "").trim();
    const tempC = weather ? Number(weather.tempC) : NaN;
    const condition = weather ? String(weather.condition || "Clear") : "Unknown";
    const outdoorFriendly = weather ? Boolean(weather.outdoorFriendly) : true;
    const locationName = weather ? String(weather.locationName || "Your Area") : "Local Area";
    const readinessScore = Math.max(
      32,
      Math.min(
        99,
        Math.round(
          sleepHours / 8 * 34 + energy / 10 * 32 + nutrition / 10 * 20 + Math.min(14, Math.round(trainingMins / 5))
        )
      )
    );
    const weatherAdaptation = weather && Number.isFinite(tempC) ? outdoorFriendly ? `${locationName} is ${Math.round(tempC)}\xB0C (${condition}) \u2014 ideal for outdoor cardio/sunlight training.` : `${locationName} is ${Math.round(tempC)}\xB0C (${condition}) \u2014 shift conditioning indoors and stack deep work while weather cools.` : "No live city weather pinned yet \u2014 defaulting to hybrid indoor/outdoor schedule.";
    const pushMin = activityLevel === "Beast Mode" || activityLevel === "High" ? 75 : activityLevel === "Moderate" ? 50 : 30;
    const fallbackPlan = {
      headline: `${vibe.levelLabel || "Daily"} Protocol \xB7 ${readinessScore}% Readiness`,
      readinessScore,
      weatherAdaptation,
      pushDirective: `${vibe.pushIntensity || "Direct Execution"} (${vibe.pushDuration || "Today's Lock-In"}): Push ${pushMin}-min uninterrupted work blocks + ${Math.max(25, trainingMins)}m training.`,
      todaySessionTitle: outdoorFriendly ? `${activityLevel} Conditioning + Deep Focus Session` : `Indoor Strength + Deep Focus Session`,
      todaySessionPlan: focusGoal ? `Primary target: ${focusGoal}. Run 2 x ${pushMin}m deep work sprints early, hit ${Math.max(30, trainingMins)}m movement (${outdoorFriendly ? "outdoor tempo / hill walk / sprint work" : "indoor strength / mobility circuit"}), and close every Sprint check-off before 9 PM.` : `Start with a ${pushMin}m distraction-free Deep Work sprint on your #1 War Room move, followed by ${Math.max(30, trainingMins)}m training and evening review.`,
      nutritionTarget: `Hydration: ${(waterLiters + (Number.isFinite(tempC) && tempC > 26 ? 0.8 : 0.4)).toFixed(1)}L water \xB7 High-protein whole meals (score ${nutrition}/10 -> aim +1 today).`,
      blocks: [
        {
          time: "07:00 AM",
          title: "Hydration & Sunlight Wakeup",
          detail: `500ml water + 10m light mobility${outdoorFriendly ? " outdoors" : " by a bright window"} to lock circadian drive.`,
          category: "morning"
        },
        {
          time: "08:00 AM",
          title: `Deep Work Block (${pushMin}m)`,
          detail: focusGoal ? `Attack "${focusGoal}" with phone in another room.` : "Complete your #1 highest-leverage Sprint task before opening feeds.",
          category: "deepwork"
        },
        {
          time: "12:30 PM",
          title: "Clean Fuel & Electrolytes",
          detail: `40g+ protein lunch + complex carbs; avoid afternoon crash to protect focus.`,
          category: "nutrition"
        },
        {
          time: "04:30 PM",
          title: outdoorFriendly ? `Outdoor Training (${Math.max(35, trainingMins)}m)` : `Indoor Training (${Math.max(35, trainingMins)}m)`,
          detail: outdoorFriendly ? `Conditions in ${locationName} (${condition}) favor outdoor running, drills, or brisk weighted walk.` : `Conditions (${condition}) favor indoor strength, core stability, and sweat circuit.`,
          category: "training"
        },
        {
          time: "07:00 PM",
          title: "Second Execution Sweep",
          detail: "Clear remaining Daily Sprint check-offs and prep tomorrow's #1 target.",
          category: "deepwork"
        },
        {
          time: "10:15 PM",
          title: "Recovery & Sleep Lock",
          detail: `Screens off 30m before bed; target ${sleepHours < 7 ? "7.5\u20138h" : `${sleepHours}h`} recovery sleep.`,
          category: "recovery"
        }
      ],
      generatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (!process.env.GEMINI_API_KEY) {
      res.json({ plan: fallbackPlan });
      return;
    }
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Build today's complete personalized daily routine, training/focus session, nutrition cue, and time-blocked schedule for this user.
USER DOSSIER:
- Level: ${vibe.levelLabel || "Operator"} | Worth Score: ${vibe.worthScore ?? 72}/100 | Verdict: ${vibe.worthinessVerdict || "Ready to work"}
- Push Intensity & Horizon: ${vibe.pushIntensity || "Firm & Direct"} / ${vibe.pushDuration || "Daily build"}
- Idol / Athlete / Rapper: ${profile.idol || "N/A"} / ${profile.athlete || "N/A"} / ${profile.rapper || "N/A"}

LIVE CONTEXT:
- Weather: ${weather && Number.isFinite(tempC) ? `${locationName}, ${tempC}\xB0C, feels ${weather.feelsLikeC}\xB0C, ${condition}, wind ${weather.windKmh}km/h, outdoorFriendly=${outdoorFriendly}` : "Local weather unavailable (assume balanced hybrid day)"}
- Daily Check-In: Sleep ${sleepHours}h, Energy ${energy}/10, Activity Level "${activityLevel}", Training ${trainingMins}m, Nutrition ${nutrition}/10 (${String(life.nutritionNote || "standard")}), Water ${waterLiters}L, Focus Goal "${focusGoal || "Peak daily execution"}"
- Open Goals: ${goals.map((g) => g?.title).filter(Boolean).join(", ") || "None set"}
- Open Sprint Tasks: ${sprintTasks.map((t) => t?.text).filter(Boolean).join(", ") || "None set"}

Return a concrete, motivating, realistic plan calibrated to their readiness (${readinessScore}%), activity level, and weather. Plain text only (no markdown asterisks). Include 6 chronological time blocks covering morning, deepwork, nutrition, training, and recovery.`
                }
              ]
            }
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                readinessScore: { type: Type.NUMBER },
                weatherAdaptation: { type: Type.STRING },
                pushDirective: { type: Type.STRING },
                todaySessionTitle: { type: Type.STRING },
                todaySessionPlan: { type: Type.STRING },
                nutritionTarget: { type: Type.STRING },
                blocks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      time: { type: Type.STRING },
                      title: { type: Type.STRING },
                      detail: { type: Type.STRING },
                      category: { type: Type.STRING }
                    }
                  }
                }
              }
            }
          }
        }),
        12e3,
        "Routine generate timeout"
      );
      const parsed = JSON.parse(response.text || "{}");
      const validCats = /* @__PURE__ */ new Set(["morning", "training", "deepwork", "nutrition", "recovery"]);
      const rawBlocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
      const blocks = rawBlocks.slice(0, 8).map((b) => {
        const item = b || {};
        const catRaw = String(item.category || "deepwork").toLowerCase();
        return {
          time: String(item.time || "09:00 AM").slice(0, 24),
          title: String(item.title || "Focus Block").slice(0, 80),
          detail: String(item.detail || "").slice(0, 220),
          category: validCats.has(catRaw) ? catRaw : "deepwork"
        };
      }).filter((b) => b.detail);
      res.json({
        plan: {
          headline: String(parsed.headline || fallbackPlan.headline).slice(0, 120),
          readinessScore: Number.isFinite(Number(parsed.readinessScore)) ? Math.max(20, Math.min(100, Math.round(Number(parsed.readinessScore)))) : readinessScore,
          weatherAdaptation: String(parsed.weatherAdaptation || fallbackPlan.weatherAdaptation).slice(0, 240),
          pushDirective: String(parsed.pushDirective || fallbackPlan.pushDirective).slice(0, 240),
          todaySessionTitle: String(parsed.todaySessionTitle || fallbackPlan.todaySessionTitle).slice(0, 100),
          todaySessionPlan: String(parsed.todaySessionPlan || fallbackPlan.todaySessionPlan).slice(0, 420),
          nutritionTarget: String(parsed.nutritionTarget || fallbackPlan.nutritionTarget).slice(0, 240),
          blocks: blocks.length >= 3 ? blocks : fallbackPlan.blocks,
          generatedAt: (/* @__PURE__ */ new Date()).toISOString()
        }
      });
    } catch {
      res.json({ plan: fallbackPlan });
    }
  });
  app.post("/api/chat", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: "Server isn't configured yet." });
      return;
    }
    const validated = validate(req.body);
    if ("error" in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const ip = req.ip || "unknown";
    const verifiedPro = await resolveAuthoritativePro(req);
    const limited = checkLimits(validated.deviceId, ip, verifiedPro);
    if (limited) {
      res.status(429).json({ error: limited.error, resetAt: limited.resetAt });
      return;
    }
    try {
      const contents = buildGeminiContents(validated.messages);
      const userMsgs = validated.messages.filter((m) => m.role === "user");
      const latestMsg = userMsgs[userMsgs.length - 1];
      const prevUserText = userMsgs.slice(-3, -1).map((m) => m.content).join(" ");
      const attNames = validated.messages.slice(-4).flatMap((m) => (m.attachments || []).map((a) => a.name.replace(/\.[^.]+$/, ""))).join(" ");
      const lastUserText = latestMsg?.content || "";
      const searchHint = `${prevUserText} ${attNames}`.trim();
      const useWebSearch = validated.mode !== "lounge" && shouldUseWebSearch(lastUserText, searchHint);
      const maxSources = wantsExplicitLinks(lastUserText) ? 4 : 2;
      const livePrefetch = useWebSearch ? await fetchLiveWebFallback(lastUserText, searchHint) : { context: "", sources: [] };
      const systemInstruction = buildSystemPrompt(
        validated.profile,
        validated.lang,
        validated.mode,
        validated.vibe,
        {
          hasBuiltinSearch: useWebSearch,
          liveWebContext: livePrefetch.context,
          routineContext: validated.routineContext
        }
      );
      let fallbackWebSources = livePrefetch.sources;
      let response;
      try {
        response = await withTimeout(
          ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents,
            config: {
              systemInstruction,
              ...useWebSearch ? { tools: [{ googleSearch: {} }] } : {}
            }
          }),
          15e3,
          "Primary chat timeout"
        );
      } catch (primaryErr) {
        if (!isTransientGeminiError(primaryErr)) {
          throw primaryErr;
        }
        try {
          response = await withTimeout(
            ai.models.generateContent({
              model: "gemini-4-hydrogen",
              contents,
              config: {
                systemInstruction,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                ...useWebSearch ? { tools: [{ googleSearch: {} }] } : {}
              }
            }),
            15e3,
            "Secondary chat timeout"
          );
        } catch {
          const fallbackPrompt = buildSystemPrompt(
            validated.profile,
            validated.lang,
            validated.mode,
            validated.vibe,
            {
              liveWebContext: livePrefetch.context,
              hasBuiltinSearch: false,
              routineContext: validated.routineContext
            }
          );
          response = await withTimeout(
            ai.models.generateContent({
              model: "gemini-3.5-flash-lite",
              contents,
              config: { systemInstruction: fallbackPrompt }
            }),
            14e3,
            "Fallback chat timeout"
          );
        }
      }
      const candidateParts = response.candidates?.[0]?.content?.parts ?? [];
      const fallbackText = candidateParts.map((p) => typeof p.text === "string" ? p.text : "").join("").trim();
      const reply = (response.text ?? fallbackText).trim();
      const groundedSources = useWebSearch ? extractSources(response.candidates?.[0]?.groundingMetadata?.groundingChunks) : [];
      const sources = (groundedSources.length > 0 ? groundedSources : fallbackWebSources).slice(0, maxSources);
      if (!reply) {
        res.json({
          reply: validated.mode === "lounge" ? "Say less, I'm right here. What's the vibe tonight?" : "Got you. What do you need?",
          sources
        });
        return;
      }
      res.json({ reply, sources });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("Blaze Gemini error:", message);
      if (message.includes("429") || message.includes("RESOURCE_EXHAUSTED")) {
        res.status(429).json({ error: "Blaze is busy right now. Try again in a minute." });
        return;
      }
      if (message.includes("API_KEY_INVALID") || message.includes("PERMISSION_DENIED")) {
        res.status(502).json({ error: "Server API key is invalid or unauthorized. Check Secrets." });
        return;
      }
      res.status(502).json({ error: "Blaze had a brief connection hiccup. Tap Retry." });
    }
  });
  app.post("/api/chat/stream", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: "Server isn't configured yet." });
      return;
    }
    const validated = validate(req.body);
    if ("error" in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const ip = req.ip || "unknown";
    const verifiedPro = await resolveAuthoritativePro(req);
    const limited = checkLimits(validated.deviceId, ip, verifiedPro);
    if (limited) {
      res.status(429).json({ error: limited.error, resetAt: limited.resetAt });
      return;
    }
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    const sendEvent = (payload) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}

`);
      }
    };
    try {
      const contents = buildGeminiContents(validated.messages);
      const userMsgs = validated.messages.filter((m) => m.role === "user");
      const latestMsg = userMsgs[userMsgs.length - 1];
      const prevUserText = userMsgs.slice(-3, -1).map((m) => m.content).join(" ");
      const attNames = validated.messages.slice(-4).flatMap((m) => (m.attachments || []).map((a) => a.name.replace(/\.[^.]+$/, ""))).join(" ");
      const lastUserText = latestMsg?.content || "";
      const searchHint = `${prevUserText} ${attNames}`.trim();
      const useWebSearch = validated.mode !== "lounge" && shouldUseWebSearch(lastUserText, searchHint);
      const maxSources = wantsExplicitLinks(lastUserText) ? 4 : 2;
      const livePrefetch = useWebSearch ? await fetchLiveWebFallback(lastUserText, searchHint) : { context: "", sources: [] };
      const systemInstruction = buildSystemPrompt(
        validated.profile,
        validated.lang,
        validated.mode,
        validated.vibe,
        {
          hasBuiltinSearch: useWebSearch,
          liveWebContext: livePrefetch.context,
          routineContext: validated.routineContext
        }
      );
      const collectedSources = /* @__PURE__ */ new Map();
      for (const s of livePrefetch.sources) {
        if (!collectedSources.has(s.uri) && collectedSources.size < maxSources) {
          collectedSources.set(s.uri, s);
        }
      }
      const consumeStream = async (stream, chunkTimeoutMs = 15e3) => {
        let collected = "";
        const iter = stream[Symbol.asyncIterator]();
        while (true) {
          const nextStep = await withTimeout(iter.next(), chunkTimeoutMs, "Stream chunk timeout");
          if (nextStep.done) break;
          const chunk = nextStep.value;
          const piece = chunk.text ?? (chunk.candidates?.[0]?.content?.parts ?? []).map((p) => typeof p.text === "string" ? p.text : "").join("");
          if (piece) {
            collected += piece;
            sendEvent({ delta: piece });
          }
          if (useWebSearch) {
            const srcList = extractSources(chunk.candidates?.[0]?.groundingMetadata?.groundingChunks);
            for (const s of srcList) {
              if (!collectedSources.has(s.uri) && collectedSources.size < maxSources) {
                collectedSources.set(s.uri, s);
              }
            }
          }
        }
        return collected;
      };
      let fullText = "";
      try {
        const stream = await withTimeout(
          ai.models.generateContentStream({
            model: "gemini-3.5-flash-lite",
            contents,
            config: {
              systemInstruction,
              ...useWebSearch ? { tools: [{ googleSearch: {} }] } : {}
            }
          }),
          15e3,
          "Primary stream open timeout"
        );
        fullText = await consumeStream(stream, 15e3);
      } catch (primaryErr) {
        if (!fullText && isTransientGeminiError(primaryErr)) {
          try {
            const hydrogenStream = await withTimeout(
              ai.models.generateContentStream({
                model: "gemini-4-hydrogen",
                contents,
                config: {
                  systemInstruction,
                  thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                  ...useWebSearch ? { tools: [{ googleSearch: {} }] } : {}
                }
              }),
              14e3,
              "Secondary stream open timeout"
            );
            fullText = await consumeStream(hydrogenStream, 14e3);
          } catch {
            const fallbackPrompt = buildSystemPrompt(
              validated.profile,
              validated.lang,
              validated.mode,
              validated.vibe,
              {
                liveWebContext: livePrefetch.context,
                hasBuiltinSearch: false,
                routineContext: validated.routineContext
              }
            );
            const finalStream = await withTimeout(
              ai.models.generateContentStream({
                model: "gemini-3.5-flash-lite",
                contents,
                config: { systemInstruction: fallbackPrompt }
              }),
              14e3,
              "Fallback stream timeout"
            );
            fullText = await consumeStream(finalStream, 14e3);
          }
        } else if (!fullText) {
          throw primaryErr;
        }
      }
      if (!fullText.trim()) {
        sendEvent({
          delta: validated.mode === "lounge" ? "Say less, I'm right here. What's the vibe tonight?" : "Got you. What do you need?"
        });
      }
      if (useWebSearch && collectedSources.size > 0) {
        sendEvent({ sources: Array.from(collectedSources.values()) });
      }
      sendEvent({ done: true });
      res.end();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("Blaze stream error:", message);
      const userErr = message.includes("429") || message.includes("RESOURCE_EXHAUSTED") ? "Blaze is busy right now. Try again in a minute." : "Blaze had a brief connection hiccup. Tap Retry.";
      sendEvent({ error: userErr });
      res.end();
    }
  });
  app.post("/api/vibe-sync", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.json({ vibe: {} });
      return;
    }
    const raw = req.body;
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.messages) || raw.messages.length === 0) {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const deviceId = String(raw.deviceId || "");
    if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const currentVibe = sanitizeVibe(raw.currentVibe);
    const snippet = raw.messages.slice(-14).map((m) => {
      if (!m || typeof m !== "object") return "";
      const item = m;
      if (typeof item.content !== "string") return "";
      return `${item.role === "assistant" ? "Blaze" : "User"}: ${item.content.slice(0, 300)}`;
    }).filter(Boolean).join("\n");
    if (!snippet) {
      res.json({ vibe: currentVibe });
      return;
    }
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Existing dossier JSON: ${JSON.stringify(currentVibe)}

Recent Lounge chat:
${snippet}

Merge and return an updated compact JSON dossier capturing ONLY real details observed from the user (preserve existing non-empty values unless clearly expanded). Leave unknown fields empty string "".`
                }
              ]
            }
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                edgeLevel: { type: Type.STRING, description: "User aggression, ruthlessness, or drive level" },
                ballKnowledge: { type: Type.STRING, description: "Sports, creator, or game ball knowledge" },
                nicheLevel: { type: Type.STRING, description: "Niche interests like anime, Beyblade, WWE, lore" },
                songs: { type: Type.STRING, description: "Songs, music artists, or genres they listen to" },
                shows: { type: Type.STRING, description: "Shows, cartoons, or anime they watch" },
                worthNotes: { type: Type.STRING, description: "Read on their grit and readiness for big goals" },
                notes: { type: Type.STRING, description: "Short personality summary" }
              }
            }
          }
        }),
        1e4,
        "Vibe sync timeout"
      );
      const parsed = JSON.parse(response.text || "{}");
      res.json({ vibe: { ...currentVibe, ...sanitizeVibe(parsed) } });
    } catch {
      res.json({ vibe: currentVibe });
    }
  });
  app.post("/api/media/image", async (req, res) => {
    const raw = req.body;
    if (!raw || typeof raw !== "object") {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const deviceId = String(raw.deviceId || "");
    if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const prompt = typeof raw.prompt === "string" ? raw.prompt.trim().slice(0, 1200) : "";
    if (!prompt) {
      res.status(400).json({ error: "Describe the image or edit you want to create." });
      return;
    }
    const ip = req.ip || "unknown";
    const verifiedPro = await resolveAuthoritativePro(req);
    const limited = checkLimits(deviceId, ip, verifiedPro);
    if (limited) {
      res.status(429).json({ error: limited.error, resetAt: limited.resetAt });
      return;
    }
    const ratioRaw = typeof raw.aspectRatio === "string" ? raw.aspectRatio : "1:1";
    const dims = {
      "1:1": [1024, 1024],
      "16:9": [1280, 720],
      "9:16": [720, 1280],
      "4:3": [1200, 900],
      "3:4": [900, 1200]
    };
    const [width, height] = dims[ratioRaw] || dims["1:1"];
    const style = typeof raw.style === "string" ? raw.style.trim().slice(0, 80) : "Dark Bento Editorial";
    const baseAtt = raw.baseImage ? parseDataUrlAttachment(raw.baseImage) : null;
    const parts = [];
    if (baseAtt && baseAtt.kind === "image") {
      parts.push({ inlineData: { mimeType: baseAtt.mimeType, data: baseAtt.data } });
    }
    parts.push({
      text: baseAtt ? `Study the attached image carefully and output ONLY raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">...</svg> markup (no markdown fences, no commentary) representing a redesigned poster/artwork that applies: "${prompt}". Style: ${style}. Use layered <linearGradient>/<radialGradient>, crisp vector geometry, lighting highlights, and clean composition. Never include <script>, external URLs, or event handlers.` : `Output ONLY valid raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">...</svg> artwork markup (no markdown fences, no extra text) for: "${prompt}". Style: ${style}. Fill the entire ${width}x${height} frame with rich multi-stop <linearGradient>/<radialGradient> defs, atmospheric glow layers, detailed vector forms, highlights, and balanced composition. Never include <script>, external URLs, or event handlers.`
    });
    let svg = null;
    if (process.env.GEMINI_API_KEY) {
      for (const modelName of ["gemini-3.5-flash-lite", "gemini-4-hydrogen"]) {
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model: modelName,
              contents: [{ role: "user", parts }]
            }),
            12e3,
            `Image SVG timeout (${modelName})`
          );
          const candidateSvg = sanitizeSvgArtwork(response.text || "", width, height);
          if (candidateSvg) {
            svg = candidateSvg;
            break;
          }
        } catch {
        }
      }
    }
    if (!svg) {
      svg = composeProceduralSvg(prompt, style, width, height);
    }
    const words = prompt.replace(/[^\w\s-]/g, " ").trim().split(/\s+/).filter(Boolean);
    const title = words.length > 0 ? words.slice(0, 4).join(" ") : "Blaze Artwork";
    res.json({
      title: title.slice(0, 80),
      summary: `${style} artwork for "${prompt.slice(0, 120)}"`,
      svg,
      width,
      height
    });
  });
  app.post("/api/media/photo-edit", async (req, res) => {
    const raw = req.body;
    if (!raw || typeof raw !== "object") {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const deviceId = String(raw.deviceId || "");
    if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const prompt = typeof raw.prompt === "string" ? raw.prompt.trim().slice(0, 1e3) : "";
    const baseAtt = raw.baseImage ? parseDataUrlAttachment(raw.baseImage) : null;
    if (!prompt || !baseAtt || baseAtt.kind !== "image") {
      res.status(400).json({ error: "Attach an image and describe the edit you want." });
      return;
    }
    const ip = req.ip || "unknown";
    const verifiedPro = await resolveAuthoritativePro(req);
    const limited = checkLimits(deviceId, ip, verifiedPro);
    if (limited) {
      res.status(429).json({ error: limited.error, resetAt: limited.resetAt });
      return;
    }
    const COLOR_MAP = {
      green: "#16a34a",
      emerald: "#059669",
      red: "#dc2626",
      crimson: "#b91c1c",
      blue: "#2563eb",
      navy: "#1e3a8a",
      yellow: "#eab308",
      gold: "#d97706",
      purple: "#9333ea",
      violet: "#7c3aed",
      pink: "#ec4899",
      orange: "#ea580c",
      black: "#18181b",
      white: "#f4f4f5",
      cyan: "#0891b2",
      teal: "#0d9488",
      maroon: "#881337"
    };
    const pLower = prompt.toLowerCase();
    let matchedTargetHex = "#16a34a";
    let matchedColorName = "";
    for (const [cname, chex] of Object.entries(COLOR_MAP)) {
      if (new RegExp(`\\b${cname}\\b`, "i").test(pLower)) {
        matchedTargetHex = chex;
        matchedColorName = cname;
      }
    }
    const isMonochrome = /\b(black and white|b&w|bw|monochrome|grayscale)\b/i.test(pLower);
    const wantsBrighter = /\b(bright|brighter|lighten|expose|glow)\b/i.test(pLower);
    const wantsDarker = /\b(dark|darker|moody|cinematic|contrast)\b/i.test(pLower);
    const wantsVintage = /\b(vintage|retro|warm|sepia|golden)\b/i.test(pLower);
    const fallbackPlan = {
      summary: matchedColorName ? `Shifted target clothing/object tone toward ${matchedColorName} while preserving highlights, shadows, and faces.` : `Applied requested photo enhancement: "${prompt.slice(0, 120)}".`,
      regionEdits: matchedColorName ? [
        {
          label: "Primary outfit/subject area",
          box: [220, 140, 960, 860],
          sourceHexHint: "",
          targetHex: matchedTargetHex,
          strength: 0.78,
          preserveSkin: true,
          desaturateTarget: matchedColorName === "black" || matchedColorName === "white",
          lightnessShift: matchedColorName === "black" ? -0.35 : matchedColorName === "white" ? 0.3 : 0
        }
      ] : [],
      globalFilter: {
        brightnessPct: wantsBrighter ? 114 : wantsDarker ? 90 : 102,
        contrastPct: wantsDarker ? 116 : 105,
        saturatePct: isMonochrome ? 0 : wantsVintage ? 92 : 108,
        sepiaPct: wantsVintage ? 32 : 0,
        vignette: wantsDarker ? 0.34 : 0.08
      },
      captionText: ""
    };
    if (!process.env.GEMINI_API_KEY) {
      res.json({ plan: fallbackPlan });
      return;
    }
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: [
            {
              role: "user",
              parts: [
                { inlineData: { mimeType: baseAtt.mimeType, data: baseAtt.data } },
                {
                  text: `Inspect this photo carefully to generate a precise pixel-level photo edit plan for: "${prompt}".
Return JSON with:
- summary: 1 crisp sentence explaining the edit applied.
- regionEdits: list of localized recolor targets (for example every person's dress, shirt, suit, jacket, hair, car, or object named by the user). For each target give:
  * label: what the region is (e.g. "Left dress", "Right dress")
  * box: [ymin, xmin, ymax, xmax] normalized 0..1000 tightly bounding ONLY that item (avoid covering faces if editing a dress/shirt!)
  * sourceHexHint: dominant current hex color of that dress/object in the photo (e.g. "#c0262d" or "#e2e8f0")
  * targetHex: target hex color requested (e.g. "#16a34a" for green)
  * strength: 0.55 to 0.92
  * preserveSkin: true if editing clothes/background so faces/arms stay untouched
  * desaturateTarget: true only if target color is black/white/grey/silver
  * lightnessShift: -0.45..0.45 (negative for dark/black, positive for white/bright, 0 for normal colors)
- globalFilter: { brightnessPct (75-135), contrastPct (80-140), saturatePct (0-160), sepiaPct (0-80), vignette (0-0.6) }
- captionText: optional text ONLY if user explicitly asked to add text/words onto the image, otherwise "".`
                }
              ]
            }
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                regionEdits: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      box: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                      sourceHexHint: { type: Type.STRING },
                      targetHex: { type: Type.STRING },
                      strength: { type: Type.NUMBER },
                      preserveSkin: { type: Type.BOOLEAN },
                      desaturateTarget: { type: Type.BOOLEAN },
                      lightnessShift: { type: Type.NUMBER }
                    }
                  }
                },
                globalFilter: {
                  type: Type.OBJECT,
                  properties: {
                    brightnessPct: { type: Type.NUMBER },
                    contrastPct: { type: Type.NUMBER },
                    saturatePct: { type: Type.NUMBER },
                    sepiaPct: { type: Type.NUMBER },
                    vignette: { type: Type.NUMBER }
                  }
                },
                captionText: { type: Type.STRING }
              }
            }
          }
        }),
        14e3,
        "Photo edit plan timeout"
      );
      const parsed = JSON.parse(response.text || "{}");
      const regionsRaw = Array.isArray(parsed.regionEdits) ? parsed.regionEdits : [];
      const cleanRegions = regionsRaw.slice(0, 8).map((r) => {
        const item = r || {};
        const b = Array.isArray(item.box) && item.box.length === 4 ? item.box.map((n) => Number(n)) : [200, 150, 950, 850];
        return {
          label: String(item.label || "Target region").slice(0, 60),
          box: [
            Math.max(0, Math.min(990, Number.isFinite(b[0]) ? b[0] : 200)),
            Math.max(0, Math.min(990, Number.isFinite(b[1]) ? b[1] : 150)),
            Math.max(10, Math.min(1e3, Number.isFinite(b[2]) ? b[2] : 950)),
            Math.max(10, Math.min(1e3, Number.isFinite(b[3]) ? b[3] : 850))
          ],
          sourceHexHint: typeof item.sourceHexHint === "string" ? item.sourceHexHint.slice(0, 16) : "",
          targetHex: typeof item.targetHex === "string" && /^#[0-9a-fA-F]{6}$/.test(item.targetHex.trim()) ? item.targetHex.trim() : matchedTargetHex,
          strength: Number.isFinite(Number(item.strength)) ? Math.max(0.35, Math.min(0.95, Number(item.strength))) : 0.78,
          preserveSkin: item.preserveSkin !== false,
          desaturateTarget: Boolean(item.desaturateTarget),
          lightnessShift: Number.isFinite(Number(item.lightnessShift)) ? Math.max(-0.5, Math.min(0.5, Number(item.lightnessShift))) : 0
        };
      });
      const gfRaw = parsed.globalFilter || {};
      res.json({
        plan: {
          summary: String(parsed.summary || fallbackPlan.summary).slice(0, 240),
          regionEdits: cleanRegions.length > 0 ? cleanRegions : fallbackPlan.regionEdits,
          globalFilter: {
            brightnessPct: Number.isFinite(Number(gfRaw.brightnessPct)) ? Math.max(60, Math.min(160, Number(gfRaw.brightnessPct))) : fallbackPlan.globalFilter.brightnessPct,
            contrastPct: Number.isFinite(Number(gfRaw.contrastPct)) ? Math.max(60, Math.min(160, Number(gfRaw.contrastPct))) : fallbackPlan.globalFilter.contrastPct,
            saturatePct: Number.isFinite(Number(gfRaw.saturatePct)) ? Math.max(0, Math.min(200, Number(gfRaw.saturatePct))) : fallbackPlan.globalFilter.saturatePct,
            sepiaPct: Number.isFinite(Number(gfRaw.sepiaPct)) ? Math.max(0, Math.min(100, Number(gfRaw.sepiaPct))) : fallbackPlan.globalFilter.sepiaPct,
            vignette: Number.isFinite(Number(gfRaw.vignette)) ? Math.max(0, Math.min(0.7, Number(gfRaw.vignette))) : fallbackPlan.globalFilter.vignette
          },
          captionText: typeof parsed.captionText === "string" ? parsed.captionText.slice(0, 100) : ""
        }
      });
    } catch {
      res.json({ plan: fallbackPlan });
    }
  });
  app.post("/api/media/pdf-draft", async (req, res) => {
    const raw = req.body;
    if (!raw || typeof raw !== "object") {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const deviceId = String(raw.deviceId || "");
    if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const prompt = typeof raw.prompt === "string" ? raw.prompt.trim().slice(0, 2e3) : "";
    const parsedAtts = [];
    if (Array.isArray(raw.attachments)) {
      for (const a of raw.attachments.slice(0, 2)) {
        const parsed = parseDataUrlAttachment(a);
        if (parsed) parsedAtts.push(parsed);
      }
    }
    if (!prompt && parsedAtts.length === 0) {
      res.status(400).json({ error: "Describe what PDF document you want Blaze to draft." });
      return;
    }
    const ip = req.ip || "unknown";
    const verifiedPro = await resolveAuthoritativePro(req);
    const limited = checkLimits(deviceId, ip, verifiedPro);
    if (limited) {
      res.status(429).json({ error: limited.error, resetAt: limited.resetAt });
      return;
    }
    const parts = [];
    for (const att of parsedAtts) {
      parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
    }
    parts.push({
      text: `Draft a crisp, well-structured, multi-section PDF document for: "${prompt || "Summarize and structure the attached document cleanly"}". Use clean plain English (no markdown asterisks or hash symbols). Produce 3 to 6 structured sections with clear headings, substantive paragraphs, and concise action bullets.`
    });
    if (process.env.GEMINI_API_KEY) {
      for (const modelName of ["gemini-3.5-flash-lite", "gemini-4-hydrogen"]) {
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model: modelName,
              contents: [{ role: "user", parts }],
              config: {
                responseMimeType: "application/json",
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: "Document title" },
                    subtitle: { type: Type.STRING, description: "One-line document subtitle" },
                    sections: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          heading: { type: Type.STRING },
                          body: { type: Type.STRING },
                          bullets: { type: Type.ARRAY, items: { type: Type.STRING } }
                        }
                      }
                    }
                  }
                }
              }
            }),
            14e3,
            `PDF draft timeout (${modelName})`
          );
          const parsed = JSON.parse(response.text || "{}");
          const sections = Array.isArray(parsed.sections) ? parsed.sections.slice(0, 8).map((s) => ({
            heading: String(s.heading || "Section").slice(0, 120),
            body: String(s.body || "").slice(0, 3e3),
            bullets: Array.isArray(s.bullets) ? s.bullets.slice(0, 8).map((b) => String(b).slice(0, 220)) : []
          })) : [];
          if (sections.length > 0) {
            res.json({
              title: String(parsed.title || "Blaze Document").slice(0, 140),
              subtitle: String(parsed.subtitle || "Generated in Blaze Studio").slice(0, 200),
              sections
            });
            return;
          }
        } catch {
        }
      }
    }
    res.json({
      title: prompt.slice(0, 64) || "Blaze Document",
      subtitle: "Structured in Blaze Studio",
      sections: [
        {
          heading: "Core Brief",
          body: prompt || "Prepared document outline ready for your final edits.",
          bullets: ["Clarify primary objective", "Lock in measurable target", "Assign immediate next action"]
        }
      ]
    });
  });
  if (process.env.NODE_ENV !== "production") {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer }
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve("dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Blaze server running on http://0.0.0.0:${PORT}`);
  });
}
startServer();
