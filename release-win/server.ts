import "dotenv/config";
import express, { type Request, type Response } from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import {
  buildSystemPrompt,
  type ChatMode,
  type UserProfile,
  type VibeProfile,
} from "./server/prompt.ts";

interface FirebaseAppletConfig {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

const firebaseConfig: FirebaseAppletConfig = (() => {
  try {
    const raw = fs.readFileSync(path.resolve("firebase-applet-config.json"), "utf-8");
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return {};
  }
})();

const RECEIPT_SECRET =
  process.env.STRIPE_SECRET_KEY || crypto.randomBytes(32).toString("hex");
const verifiedPaidUids = new Set<string>();
const proStatusCache = new Map<string, { isPro: boolean; expiresAt: number }>();

function signProReceipt(uid: string): string {
  const exp = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const payload = `${uid}.${exp}`;
  const sig = crypto.createHmac("sha256", RECEIPT_SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function verifyProReceipt(token: string, expectedUid: string): boolean {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [uid, expStr, sig] = parts;
  if (uid !== expectedUid) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expectedSig = crypto
    .createHmac("sha256", RECEIPT_SECRET)
    .update(`${uid}.${expStr}`)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));
}

async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  if (!firebaseConfig.apiKey || !idToken || idToken.length > 4096) return null;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const u = data?.users?.[0];
    if (!u?.localId || !u?.email) return null;
    return {
      uid: u.localId,
      email: u.email.toLowerCase(),
      emailVerified: Boolean(u.emailVerified),
    };
  } catch {
    return null;
  }
}

async function resolveAuthoritativePro(req: Request): Promise<boolean> {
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
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (fsRes.ok) {
        const docData = (await fsRes.json()) as {
          fields?: { isPro?: { booleanValue?: boolean } };
        };
        const isProDoc = Boolean(docData?.fields?.isPro?.booleanValue);
        proStatusCache.set(user.uid, { isPro: isProDoc, expiresAt: Date.now() + 20_000 });
        return isProDoc;
      }
    } catch {
      // fall through to non-pro
    }
  }

  return false;
}

const PORT = Number(process.env.PORT) || 3000;
const MAX_MESSAGES = 30;
const MAX_CHARS = 4000;
const WINDOW_MS = 4 * 60 * 60 * 1000; // 4-hour rolling reset window
const WINDOW_LIMIT_PER_DEVICE = 40;
const WINDOW_LIMIT_PER_IP = 90;
const DAILY_LIMIT_GLOBAL = 4000;

const ALLOWED_ATTACHMENT_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
]);
const MAX_ATTACHMENT_B64_CHARS = 16 * 1024 * 1024;

interface ServerAttachment {
  kind: "image" | "pdf";
  name: string;
  mimeType: string;
  data: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  attachments?: ServerAttachment[];
}

interface ValidatedPayload {
  deviceId: string;
  messages: ChatMessage[];
  profile: UserProfile;
  vibe: VibeProfile;
  mode: ChatMode;
  lang: string;
  isPro: boolean;
  routineContext?: string;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label = "Upstream timeout"): Promise<T> {
  return new Promise<T>((resolve, reject) => {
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

function isTransientGeminiError(err: unknown): boolean {
  const m = (err instanceof Error ? err.message : String(err)).toUpperCase();
  return (
    m.includes("503") ||
    m.includes("500") ||
    m.includes("429") ||
    m.includes("UNAVAILABLE") ||
    m.includes("RESOURCE_EXHAUSTED") ||
    m.includes("DEADLINE") ||
    m.includes("TIMEOUT") ||
    m.includes("ECONNRESET") ||
    m.includes("FETCH")
  );
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

interface WindowCounter {
  count: number;
  resetAt: number;
}

const windowCounters = new Map<string, WindowCounter>();

function pruneExpired(now: number) {
  for (const [key, entry] of windowCounters.entries()) {
    if (now >= entry.resetAt) {
      windowCounters.delete(key);
    }
  }
}

function checkLimits(deviceId: string, ip: string, isPro?: boolean): { error: string; resetAt: number } | null {
  if (isPro) return null;
  const now = Date.now();
  pruneExpired(now);

  const dayEndUtc = new Date();
  dayEndUtc.setUTCHours(24, 0, 0, 0);

  const rules: Array<[string, number, number, string]> = [
    [
      `d:${deviceId}`,
      WINDOW_LIMIT_PER_DEVICE,
      WINDOW_MS,
      "You've reached your 4-hour Blaze limit. Execute what we already mapped — your timer resets in under 4 hours. 🔥",
    ],
    [
      `i:${ip}`,
      WINDOW_LIMIT_PER_IP,
      WINDOW_MS,
      "Too many requests from this network right now. Wait for the 4-hour reset timer.",
    ],
    [
      `g:${new Date(now).toISOString().slice(0, 10)}`,
      DAILY_LIMIT_GLOBAL,
      Math.max(60000, dayEndUtc.getTime() - now),
      "Blaze is at capacity right now. Wait for reset.",
    ],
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

function sanitizeVibe(raw: unknown): VibeProfile {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const r = raw as Record<string, unknown>;
  const pick = (k: keyof VibeProfile, maxLen = 180) =>
    typeof r[k] === "string"
      ? (r[k] as string).replace(/[\r\n\t]+/g, " ").replace(/[<>`]/g, "").trim().slice(0, maxLen)
      : undefined;
  const rawScore = typeof r.worthScore === "number" ? r.worthScore : Number(r.worthScore);
  const worthScore =
    Number.isFinite(rawScore) && rawScore > 0
      ? Math.max(1, Math.min(100, Math.round(rawScore)))
      : undefined;
  return {
    edgeLevel: pick("edgeLevel"),
    ballKnowledge: pick("ballKnowledge"),
    nicheLevel: pick("nicheLevel"),
    songs: pick("songs"),
    shows: pick("shows"),
    worthNotes: pick("worthNotes", 240),
    notes: pick("notes", 240),
    ...(worthScore !== undefined ? { worthScore } : {}),
    levelLabel: pick("levelLabel", 80),
    worthinessVerdict: pick("worthinessVerdict", 240),
    pushDuration: pick("pushDuration", 120),
    pushIntensity: pick("pushIntensity", 120),
    dailyStandard: pick("dailyStandard", 200),
    strengths: pick("strengths", 220),
    blindSpots: pick("blindSpots", 220),
    lastAnalyzedAt: pick("lastAnalyzedAt", 48),
  };
}

function parseDataUrlAttachment(raw: unknown): ServerAttachment | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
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
    data: b64,
  };
}

function buildGeminiContents(messages: ChatMessage[]) {
  return messages.map((m) => {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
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
      parts,
    };
  });
}

function sanitizeSvgArtwork(rawSvg: string, width: number, height: number): string | null {
  let clean = rawSvg.trim();
  clean = clean.replace(/^```(?:svg|xml|html)?\s*/i, "").replace(/```$/i, "").trim();
  const svgStart = clean.search(/<svg\b/i);
  const svgEnd = clean.lastIndexOf("</svg>");
  if (svgStart === -1 || svgEnd === -1) return null;
  clean = clean.slice(svgStart, svgEnd + 6);
  clean = clean
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/(?:xlink:)?href\s*=\s*(?:"https?:[^"]*"|'https?:[^']*')/gi, "");

  if (!/^<svg\b/i.test(clean) || clean.length < 90) return null;

  if (!/\bxmlns=/.test(clean.slice(0, 220))) {
    clean = clean.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/\bviewBox=/.test(clean.slice(0, 280))) {
    clean = clean.replace(/^<svg\b/i, `<svg viewBox="0 0 ${width} ${height}"`);
  }
  return clean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function composeProceduralSvg(prompt: string, style: string, width: number, height: number): string {
  let hash = 2166136261;
  for (let i = 0; i < prompt.length; i++) {
    hash ^= prompt.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const palettes = [
    ["#070914", "#180D24", "#FFB020", "#FF4D2E", "#00E5FF"],
    ["#050C14", "#0C213D", "#00AAFF", "#00FFE0", "#FFB020"],
    ["#0D0406", "#2A090F", "#FF2E2E", "#FFB020", "#FFFFFF"],
    ["#070512", "#1B0F36", "#A86CE0", "#00FFE0", "#FF6B9D"],
  ];
  const [bg1, bg2, c1, c2, c3] = palettes[Math.abs(hash) % palettes.length];
  const cx = Math.round(width * (0.44 + ((Math.abs(hash) % 13) / 100)));
  const cy = Math.round(height * (0.42 + (((Math.abs(hash) >> 4) % 14) / 100)));
  const baseR = Math.round(Math.min(width, height) * 0.28);

  const circles: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((hash >> (i * 3)) % 360) * (Math.PI / 180);
    const dist = baseR * (0.4 + i * 0.22);
    const px = Math.round(cx + Math.cos(angle) * dist);
    const py = Math.round(cy + Math.sin(angle) * dist);
    const r = Math.round(baseR * (0.14 + ((i + 1) % 3) * 0.1));
    const col = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
    circles.push(`<circle cx="${px}" cy="${py}" r="${r}" fill="${col}" opacity="${(0.16 + (i % 3) * 0.08).toFixed(2)}" />`);
  }

  const bars: string[] = [];
  for (let j = 0; j < 8; j++) {
    const y = Math.round(height * 0.14 + j * (height * 0.09));
    const w = Math.round(width * (0.25 + (((Math.abs(hash) >> j) % 55) / 100)));
    const x = Math.round((width - w) * (j % 2 === 0 ? 0.18 : 0.82));
    bars.push(`<rect x="${x}" y="${y}" width="${w}" height="2" rx="1" fill="${j % 2 === 0 ? c1 : c3}" opacity="0.22" />`);
  }

  const headline = escapeXml(
    prompt
      .replace(/[^\w\s-]/g, " ")
      .trim()
      .split(/\s+/)
      .slice(0, 5)
      .join(" ")
      .toUpperCase() || "BLAZE STUDIO"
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
  <text x="${Math.round(width * 0.095)}" y="${Math.round(height * 0.892)}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.round(Math.min(width, height) * 0.02)}" font-weight="600" letter-spacing="4" fill="${c1}">${sub} · BLAZE STUDIO</text>
</svg>`;
}

function validate(body: unknown): { error: string } | ValidatedPayload {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Bad request" };
  }
  const raw = body as Record<string, unknown>;
  const deviceId = String(raw.deviceId || "");
  if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
    return { error: "Bad request" };
  }
  if (!Array.isArray(raw.messages) || raw.messages.length === 0) {
    return { error: "Bad request" };
  }

  const msgs: ChatMessage[] = [];
  for (const item of raw.messages.slice(-MAX_MESSAGES)) {
    if (!item || typeof item !== "object") return { error: "Bad request" };
    const m = item as Record<string, unknown>;
    if ((m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") {
      return { error: "Bad request" };
    }
    const content = m.content.trim().slice(0, MAX_CHARS);
    const parsedAtts: ServerAttachment[] = [];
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
        last.content = last.content ? `${last.content}\n\n${content}` : content;
      }
      if (parsedAtts.length > 0) {
        last.attachments = [...(last.attachments || []), ...parsedAtts].slice(0, 3);
      }
    } else {
      msgs.push({
        role: m.role,
        content,
        ...(parsedAtts.length > 0 ? { attachments: parsedAtts } : {}),
      });
    }
  }

  while (msgs.length && msgs[0].role !== "user") {
    msgs.shift();
  }
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") {
    return { error: "Bad request" };
  }

  const rawProfile =
    raw.profile && typeof raw.profile === "object" && !Array.isArray(raw.profile)
      ? (raw.profile as UserProfile)
      : {};

  const mode: ChatMode = raw.mode === "lounge" ? "lounge" : "coach";

  const routineContext =
    typeof raw.routineContext === "string"
      ? raw.routineContext.replace(/[\r\n\t]+/g, " ").trim().slice(0, 450)
      : undefined;

  return {
    deviceId,
    messages: msgs,
    profile: rawProfile,
    vibe: sanitizeVibe(raw.vibe),
    mode,
    lang: typeof raw.lang === "string" ? raw.lang.slice(0, 8) : "en",
    isPro: false,
    ...(routineContext ? { routineContext } : {}),
  };
}

interface SourceLink {
  title: string;
  uri: string;
}

function extractSources(chunks: unknown): SourceLink[] {
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const out: SourceLink[] = [];
  for (const ch of chunks) {
    const web = (ch as { web?: { uri?: string; title?: string } })?.web;
    const uri = typeof web?.uri === "string" ? web.uri.trim() : "";
    if (!uri || !/^https?:\/\//i.test(uri) || seen.has(uri)) continue;
    seen.add(uri);
    let fallbackTitle = uri;
    try {
      fallbackTitle = new URL(uri).hostname.replace(/^www\./, "");
    } catch {
      // keep uri
    }
    out.push({
      uri,
      title: (typeof web?.title === "string" && web.title.trim()) || fallbackTitle,
    });
    if (out.length >= 4) break;
  }
  return out;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function shouldUseWebSearch(rawQuery: string, recentContext = ""): boolean {
  const combined = `${recentContext} ${rawQuery}`.toLowerCase().trim();
  const q = rawQuery.toLowerCase().trim();
  if (q.length < 3) return false;

  // Skip obvious trivial math or single-word greetings
  if (/^\d+\s*[+\-*/]\s*\d+\s*=?\s*\??$/.test(q)) return false;

  const explicitSourcesOrLookup =
    /\b(link|links|source|sources|citation|citations|cite|reference|references|url|website|websites|article|articles|research|look up|search|internet|online|web|google|verify|fact.?check|official site|docs|documentation|download|pricing|where to buy|buy online|check|find out|confirm)\b/i;

  const examAndAcademicLookup =
    /\b(question paper|question papers|previous year|past paper|past papers|pyq|pyqs|most important|important questions|weightage|blueprint|marking scheme|sample paper|cbse|icse|ncert|jee|neet|upsc|board exam|half yearly|preboard|syllabus|chapter|final result|expected questions)\b/i;

  const liveOrTimeSensitive =
    /\b(today|tonight|yesterday|this week|this month|this year|latest|recent|recently|current|currently|right now|live|news|headline|headlines|score|scores|standings|price|prices|stock|stocks|crypto|bitcoin|btc|eth|weather|forecast|release date|schedule|who won|winner|results|result|update|updates|happening|trending|net worth|exchange rate|election|president|prime minister|ceo|2024|2025|2026|2027|2028)\b/i;

  return (
    explicitSourcesOrLookup.test(combined) ||
    examAndAcademicLookup.test(combined) ||
    liveOrTimeSensitive.test(combined)
  );
}

function wantsExplicitLinks(rawQuery: string): boolean {
  return /\b(link|links|source|sources|citation|citations|cite|reference|references|url|website|websites|article|articles|docs|documentation|official site|search|verify)\b/i.test(
    rawQuery
  );
}

async function fetchLiveWebFallback(rawQuery: string, contextHint = ""): Promise<{ context: string; sources: SourceLink[] }> {
  const rawMerged = `${rawQuery} ${contextHint}`.replace(/[\r\n]+/g, " ").trim().slice(0, 180);
  if (rawMerged.length < 4) return { context: "", sources: [] };

  const stopWords = new Set([
    "what", "when", "where", "which", "who", "how", "why", "is", "are", "the", "a", "an",
    "and", "or", "for", "to", "of", "in", "on", "with", "right", "now", "today", "please",
    "tell", "me", "give", "about", "exact", "apps", "tools", "need", "should", "i", "my",
    "can", "you", "do", "does", "current", "currently", "latest", "recent", "links", "sources",
    "verify", "search", "internet", "online", "find", "final", "it", "this", "that", "has",
  ]);
  const keywords = rawMerged
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w))
    .slice(0, 6);
  const searchQ = keywords.length >= 2 ? keywords.join(" ") : rawMerged.slice(0, 80);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2800);

  const lines: string[] = [];
  const sources: SourceLink[] = [];
  const seen = new Set<string>();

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
      ),
    ]);

    if (ddgRes.status === "fulfilled" && ddgRes.value.ok) {
      const ddg = (await ddgRes.value.json().catch(() => null)) as {
        AbstractText?: string;
        AbstractURL?: string;
        Heading?: string;
        RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
      } | null;
      if (ddg?.AbstractText) {
        lines.push(`- [Web Summary · ${ddg.Heading || searchQ}] ${ddg.AbstractText.slice(0, 260)}`);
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
          lines.push(`- [Web Search${pubDate ? ` · ${pubDate}` : ""}] ${title}`);
          sources.push({ title: title.slice(0, 80), uri: link });
        }
      }
    }

    if (wikiRes.status === "fulfilled" && wikiRes.value.ok) {
      const data = (await wikiRes.value.json().catch(() => null)) as {
        query?: { search?: Array<{ title?: string; snippet?: string }> };
      } | null;
      for (const item of (data?.query?.search || []).slice(0, 2)) {
        const title = decodeHtmlEntities(item.title || "");
        const snippet = decodeHtmlEntities(item.snippet || "");
        if (title) {
          const wikiUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`;
          if (!seen.has(wikiUrl) && sources.length < 4) {
            seen.add(wikiUrl);
            sources.push({ title: `${title} · Reference`, uri: wikiUrl });
          }
          if (snippet) {
            lines.push(`- [Reference · ${title}] ${snippet}`);
          }
        }
      }
    }
  } catch {
    // non-fatal timeout or network skip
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

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get("/api/billing/status", (_req: Request, res: Response) => {
    res.json({
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
    });
  });

  app.post("/api/billing/create-checkout", async (req: Request, res: Response) => {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      res.status(503).json({
        error:
          "Automated Stripe checkout is not configured yet. Send $20.00 via the owner's payment link below and submit your transaction reference for verification.",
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
      // keep default
    }

    try {
      const params = new URLSearchParams({
        mode: "subscription",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": "2000",
        "line_items[0][price_data][recurring][interval]": "month",
        "line_items[0][price_data][product_data][name]": "Blaze by Aura — Pro Access",
        "line_items[0][quantity]": "1",
        customer_email: user.email,
        client_reference_id: user.uid,
        success_url: `${safeOrigin}/?stripe_session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${safeOrigin}/?stripe_cancelled=1`,
      });

      const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      });
      const session = (await stripeRes.json()) as { id?: string; url?: string; error?: { message?: string } };
      if (!stripeRes.ok || !session.url) {
        res.status(502).json({ error: session.error?.message || "Stripe checkout creation failed." });
        return;
      }
      res.json({ url: session.url, sessionId: session.id });
    } catch {
      res.status(502).json({ error: "Could not reach Stripe checkout." });
    }
  });

  app.post("/api/billing/verify-session", async (req: Request, res: Response) => {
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

    const sessionId = String((req.body as { sessionId?: string } | null)?.sessionId || "").trim();
    if (!/^cs_[a-zA-Z0-9_]{8,140}$/.test(sessionId)) {
      res.status(400).json({ error: "Invalid Stripe session ID." });
      return;
    }

    try {
      const stripeRes = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
        { headers: { Authorization: `Bearer ${stripeKey}` } }
      );
      const session = (await stripeRes.json()) as {
        payment_status?: string;
        client_reference_id?: string;
        amount_total?: number;
      };
      if (
        !stripeRes.ok ||
        session.payment_status !== "paid" ||
        session.client_reference_id !== user.uid ||
        Number(session.amount_total || 0) < 2000
      ) {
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

  app.post("/api/profile/analyze", async (req: Request, res: Response) => {
    const raw = req.body as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const deviceId = String(raw.deviceId || "");
    if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
      res.status(400).json({ error: "Bad request" });
      return;
    }

    const profile =
      raw.profile && typeof raw.profile === "object" && !Array.isArray(raw.profile)
        ? (raw.profile as UserProfile)
        : {};
    const existingVibe = sanitizeVibe(raw.vibe);

    const answeredEntries = [
      ["Favorite Celebrity", profile.celebrity],
      ["Marry Right Now", profile.married === "yes" ? "Already married" : profile.marryNow],
      ["Marry With All The Money", profile.married === "yes" ? "Already married" : profile.marryMoney],
      ["Idol", profile.idol],
      ["Favorite Athlete", profile.athlete],
      ["Favorite Rapper", profile.rapper],
      ["Favorite Superhero", profile.superhero],
    ].filter(([, v]) => typeof v === "string" && v.trim() && v !== "skipped") as Array<[string, string]>;

    const count = answeredEntries.length;
    const joined = answeredEntries.map(([, v]) => v.toLowerCase()).join(" | ");
    const hasGrindIdol = /(kobe|jordan|goggins|musk|bezos|ronaldo|messi|brady|tyson|ali|arnold|lebron|curry|khabib|kohli|dhoni)/i.test(joined);
    const hasUnderground = /(kendrick|cole|doom|kanye|travis|nipsey|nas|pac|biggie|eminem|21|future|carti|metro)/i.test(joined);
    const hasBatmanEdge = /(batman|bruce wayne|iron man|spider|wolverine|daredevil|punisher|goku|vegeta)/i.test(joined);

    const baseScore = Math.min(
      96,
      Math.max(
        48,
        52 +
          count * 5 +
          (hasGrindIdol ? 6 : 0) +
          (hasUnderground ? 4 : 0) +
          (hasBatmanEdge ? 4 : 0)
      )
    );

    const deterministicEval: VibeProfile = {
      ...existingVibe,
      worthScore: baseScore,
      levelLabel:
        baseScore >= 85
          ? "Locked-In Contender"
          : baseScore >= 72
          ? "Hungry Operator"
          : count >= 4
          ? "Rising Prospect"
          : "Uncalibrated Starter",
      worthinessVerdict:
        baseScore >= 80
          ? `Worthy (${baseScore}/100) — high-ceiling standards; ready for aggressive execution blocks.`
          : baseScore >= 66
          ? `Worthy with room to sharpen (${baseScore}/100) — solid taste, needs daily reps to back the vision.`
          : `Unproven (${baseScore}/100) — holding back details; earn momentum through 7 straight days of proof.`,
      ballKnowledge:
        existingVibe.ballKnowledge ||
        (hasGrindIdol
          ? "Championship-level competitive awareness — respects obsessive work ethic."
          : count >= 4
          ? "Solid cultural & competitive radar across sports, music, and icons."
          : "Baseline cultural read — open to sharper competitive testing."),
      edgeLevel:
        existingVibe.edgeLevel ||
        (hasBatmanEdge || hasGrindIdol
          ? "High-pressure drive — responds to direct truth over soft validation."
          : "Steady ambition — builds fast with structured daily wins."),
      nicheLevel:
        existingVibe.nicheLevel ||
        (hasUnderground ? "Selective taste with layered cultural references." : "Broad mainstream + personal picks."),
      pushIntensity:
        baseScore >= 82
          ? "High Pressure · Zero-Excuse Coaching"
          : baseScore >= 68
          ? "Firm & Direct · Structured Accountability"
          : "Steady Ramp · Consistency First",
      pushDuration:
        baseScore >= 82
          ? "90-Day Lock-In · 60-90m Deep Blocks"
          : baseScore >= 68
          ? "45-Day Build · 45m Focus Blocks"
          : "14-Day Momentum Sprint · 25m Blocks",
      dailyStandard:
        profile.idol && profile.idol !== "skipped"
          ? `Honor the ${profile.idol} standard: finish your #1 output before scrolling.`
          : "Complete 1 non-negotiable focus block and 1 physical training session before sundown.",
      strengths:
        answeredEntries.length > 0
          ? `Clear personal compass drawn from ${answeredEntries.slice(0, 3).map(([, v]) => v).join(", ")}.`
          : "Clean slate ready for structured daily habits.",
      blindSpots:
        count < 5
          ? "Skipped key calibration picks — consistency and follow-through need full commitment."
          : "Risk of admiring icons without matching their daily boring repetition.",
      worthNotes:
        baseScore >= 80
          ? "High grit potential — push hard on daily volume and ruthless focus."
          : "Build daily proof first, then escalate intensity week by week.",
      lastAnalyzedAt: new Date().toISOString(),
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
                  text: `Analyze these 7 onboarding answers deeply to evaluate who this user really is:\n${answeredEntries.map(([k, v]) => `- ${k}: ${v}`).join("\n")}\n\nDetermine:
1) worthScore (integer 45-98): how worthy/hungry they are right now based on mindset cues in their picks.
2) levelLabel: punchy 2-3 word tier (e.g. "Locked Operator", "Hungry Contender", "Silent Grinder", "Untested Prospect").
3) worthinessVerdict: direct answer to "Are they worthy?" and how good they are right now (1 crisp sentence).
4) ballKnowledge: sharp 1-sentence read on their sports/culture/strategy ball knowledge.
5) edgeLevel: 1-sentence read on their competitive grit and hunger.
6) pushIntensity: how hard Blaze should push them (short label like "Relentless · Direct Truth" or "Measured · Consistency Builder").
7) pushDuration: how long & what cadence to push them (e.g. "60-Day Push · 50m Deep Reps").
8) dailyStandard: 1 concrete non-negotiable daily rule tailored to their picks.
9) strengths: what makes them dangerous / good.
10) blindSpots: what holds people with their archetype back.
Plain text values only (no markdown asterisks).`,
                },
              ],
            },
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
                blindSpots: { type: Type.STRING },
              },
            },
          },
        }),
        11000,
        "Profile analyze timeout"
      );

      const parsed = JSON.parse(response.text || "{}") as Record<string, unknown>;
      const merged = sanitizeVibe({
        ...deterministicEval,
        ...parsed,
        songs: existingVibe.songs,
        shows: existingVibe.shows,
        notes: existingVibe.notes,
        lastAnalyzedAt: new Date().toISOString(),
      });
      res.json({ evaluation: { ...deterministicEval, ...merged } });
    } catch {
      res.json({ evaluation: deterministicEval });
    }
  });

  app.post("/api/routine/generate", async (req: Request, res: Response) => {
    const raw = req.body as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const deviceId = String(raw.deviceId || "");
    if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
      res.status(400).json({ error: "Bad request" });
      return;
    }

    const profile =
      raw.profile && typeof raw.profile === "object" ? (raw.profile as UserProfile) : {};
    const vibe = sanitizeVibe(raw.vibe);
    const weather =
      raw.weather && typeof raw.weather === "object"
        ? (raw.weather as Record<string, unknown>)
        : null;
    const life =
      raw.lifeCheckIn && typeof raw.lifeCheckIn === "object"
        ? (raw.lifeCheckIn as Record<string, unknown>)
        : {};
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
          (sleepHours / 8) * 34 +
            (energy / 10) * 32 +
            (nutrition / 10) * 20 +
            Math.min(14, Math.round(trainingMins / 5))
        )
      )
    );

    const weatherAdaptation = weather && Number.isFinite(tempC)
      ? outdoorFriendly
        ? `${locationName} is ${Math.round(tempC)}°C (${condition}) — ideal for outdoor cardio/sunlight training.`
        : `${locationName} is ${Math.round(tempC)}°C (${condition}) — shift conditioning indoors and stack deep work while weather cools.`
      : "No live city weather pinned yet — defaulting to hybrid indoor/outdoor schedule.";

    const pushMin =
      activityLevel === "Beast Mode" || activityLevel === "High"
        ? 75
        : activityLevel === "Moderate"
        ? 50
        : 30;

    const fallbackPlan = {
      headline: `${vibe.levelLabel || "Daily"} Protocol · ${readinessScore}% Readiness`,
      readinessScore,
      weatherAdaptation,
      pushDirective: `${vibe.pushIntensity || "Direct Execution"} (${vibe.pushDuration || "Today's Lock-In"}): Push ${pushMin}-min uninterrupted work blocks + ${Math.max(25, trainingMins)}m training.`,
      todaySessionTitle: outdoorFriendly
        ? `${activityLevel} Conditioning + Deep Focus Session`
        : `Indoor Strength + Deep Focus Session`,
      todaySessionPlan: focusGoal
        ? `Primary target: ${focusGoal}. Run 2 x ${pushMin}m deep work sprints early, hit ${Math.max(30, trainingMins)}m movement (${outdoorFriendly ? "outdoor tempo / hill walk / sprint work" : "indoor strength / mobility circuit"}), and close every Sprint check-off before 9 PM.`
        : `Start with a ${pushMin}m distraction-free Deep Work sprint on your #1 War Room move, followed by ${Math.max(30, trainingMins)}m training and evening review.`,
      nutritionTarget: `Hydration: ${(waterLiters + (Number.isFinite(tempC) && tempC > 26 ? 0.8 : 0.4)).toFixed(1)}L water · High-protein whole meals (score ${nutrition}/10 -> aim +1 today).`,
      blocks: [
        {
          time: "07:00 AM",
          title: "Hydration & Sunlight Wakeup",
          detail: `500ml water + 10m light mobility${outdoorFriendly ? " outdoors" : " by a bright window"} to lock circadian drive.`,
          category: "morning",
        },
        {
          time: "08:00 AM",
          title: `Deep Work Block (${pushMin}m)`,
          detail: focusGoal ? `Attack "${focusGoal}" with phone in another room.` : "Complete your #1 highest-leverage Sprint task before opening feeds.",
          category: "deepwork",
        },
        {
          time: "12:30 PM",
          title: "Clean Fuel & Electrolytes",
          detail: `40g+ protein lunch + complex carbs; avoid afternoon crash to protect focus.`,
          category: "nutrition",
        },
        {
          time: "04:30 PM",
          title: outdoorFriendly ? `Outdoor Training (${Math.max(35, trainingMins)}m)` : `Indoor Training (${Math.max(35, trainingMins)}m)`,
          detail: outdoorFriendly
            ? `Conditions in ${locationName} (${condition}) favor outdoor running, drills, or brisk weighted walk.`
            : `Conditions (${condition}) favor indoor strength, core stability, and sweat circuit.`,
          category: "training",
        },
        {
          time: "07:00 PM",
          title: "Second Execution Sweep",
          detail: "Clear remaining Daily Sprint check-offs and prep tomorrow's #1 target.",
          category: "deepwork",
        },
        {
          time: "10:15 PM",
          title: "Recovery & Sleep Lock",
          detail: `Screens off 30m before bed; target ${sleepHours < 7 ? "7.5–8h" : `${sleepHours}h`} recovery sleep.`,
          category: "recovery",
        },
      ],
      generatedAt: new Date().toISOString(),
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
- Weather: ${weather && Number.isFinite(tempC) ? `${locationName}, ${tempC}°C, feels ${weather.feelsLikeC}°C, ${condition}, wind ${weather.windKmh}km/h, outdoorFriendly=${outdoorFriendly}` : "Local weather unavailable (assume balanced hybrid day)"}
- Daily Check-In: Sleep ${sleepHours}h, Energy ${energy}/10, Activity Level "${activityLevel}", Training ${trainingMins}m, Nutrition ${nutrition}/10 (${String(life.nutritionNote || "standard")}), Water ${waterLiters}L, Focus Goal "${focusGoal || "Peak daily execution"}"
- Open Goals: ${goals.map((g: unknown) => (g as { title?: string })?.title).filter(Boolean).join(", ") || "None set"}
- Open Sprint Tasks: ${sprintTasks.map((t: unknown) => (t as { text?: string })?.text).filter(Boolean).join(", ") || "None set"}

Return a concrete, motivating, realistic plan calibrated to their readiness (${readinessScore}%), activity level, and weather. Plain text only (no markdown asterisks). Include 6 chronological time blocks covering morning, deepwork, nutrition, training, and recovery.`,
                },
              ],
            },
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
                      category: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          },
        }),
        12000,
        "Routine generate timeout"
      );

      const parsed = JSON.parse(response.text || "{}") as Record<string, unknown>;
      const validCats = new Set(["morning", "training", "deepwork", "nutrition", "recovery"]);
      const rawBlocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
      const blocks = rawBlocks
        .slice(0, 8)
        .map((b) => {
          const item = (b || {}) as Record<string, unknown>;
          const catRaw = String(item.category || "deepwork").toLowerCase();
          return {
            time: String(item.time || "09:00 AM").slice(0, 24),
            title: String(item.title || "Focus Block").slice(0, 80),
            detail: String(item.detail || "").slice(0, 220),
            category: (validCats.has(catRaw) ? catRaw : "deepwork") as
              | "morning"
              | "training"
              | "deepwork"
              | "nutrition"
              | "recovery",
          };
        })
        .filter((b) => b.detail);

      res.json({
        plan: {
          headline: String(parsed.headline || fallbackPlan.headline).slice(0, 120),
          readinessScore: Number.isFinite(Number(parsed.readinessScore))
            ? Math.max(20, Math.min(100, Math.round(Number(parsed.readinessScore))))
            : readinessScore,
          weatherAdaptation: String(parsed.weatherAdaptation || fallbackPlan.weatherAdaptation).slice(0, 240),
          pushDirective: String(parsed.pushDirective || fallbackPlan.pushDirective).slice(0, 240),
          todaySessionTitle: String(parsed.todaySessionTitle || fallbackPlan.todaySessionTitle).slice(0, 100),
          todaySessionPlan: String(parsed.todaySessionPlan || fallbackPlan.todaySessionPlan).slice(0, 420),
          nutritionTarget: String(parsed.nutritionTarget || fallbackPlan.nutritionTarget).slice(0, 240),
          blocks: blocks.length >= 3 ? blocks : fallbackPlan.blocks,
          generatedAt: new Date().toISOString(),
        },
      });
    } catch {
      res.json({ plan: fallbackPlan });
    }
  });

  app.post("/api/chat", async (req: Request, res: Response) => {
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
      const attNames = validated.messages
        .slice(-4)
        .flatMap((m) => (m.attachments || []).map((a) => a.name.replace(/\.[^.]+$/, "")))
        .join(" ");
      const lastUserText = latestMsg?.content || "";
      const searchHint = `${prevUserText} ${attNames}`.trim();
      const useWebSearch = validated.mode !== "lounge" && shouldUseWebSearch(lastUserText, searchHint);
      const maxSources = wantsExplicitLinks(lastUserText) ? 4 : 2;
      const livePrefetch = useWebSearch
        ? await fetchLiveWebFallback(lastUserText, searchHint)
        : { context: "", sources: [] };
      const systemInstruction = buildSystemPrompt(
        validated.profile,
        validated.lang,
        validated.mode,
        validated.vibe,
        {
          hasBuiltinSearch: useWebSearch,
          liveWebContext: livePrefetch.context,
          routineContext: validated.routineContext,
        }
      );
      let fallbackWebSources: SourceLink[] = livePrefetch.sources;

      let response;
      try {
        response = await withTimeout(
          ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents,
            config: {
              systemInstruction,
              ...(useWebSearch ? { tools: [{ googleSearch: {} }] } : {}),
            },
          }),
          15000,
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
                ...(useWebSearch ? { tools: [{ googleSearch: {} }] } : {}),
              },
            }),
            15000,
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
              routineContext: validated.routineContext,
            }
          );
          response = await withTimeout(
            ai.models.generateContent({
              model: "gemini-3.5-flash-lite",
              contents,
              config: { systemInstruction: fallbackPrompt },
            }),
            14000,
            "Fallback chat timeout"
          );
        }
      }

      const candidateParts = response.candidates?.[0]?.content?.parts ?? [];
      const fallbackText = candidateParts
        .map((p) => (typeof p.text === "string" ? p.text : ""))
        .join("")
        .trim();
      const reply = (response.text ?? fallbackText).trim();
      const groundedSources = useWebSearch
        ? extractSources(response.candidates?.[0]?.groundingMetadata?.groundingChunks)
        : [];
      const sources = (groundedSources.length > 0 ? groundedSources : fallbackWebSources).slice(0, maxSources);
      if (!reply) {
        res.json({
          reply:
            validated.mode === "lounge"
              ? "Say less, I'm right here. What's the vibe tonight?"
              : "Got you. What do you need?",
          sources,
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

  app.post("/api/chat/stream", async (req: Request, res: Response) => {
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

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const contents = buildGeminiContents(validated.messages);
      const userMsgs = validated.messages.filter((m) => m.role === "user");
      const latestMsg = userMsgs[userMsgs.length - 1];
      const prevUserText = userMsgs.slice(-3, -1).map((m) => m.content).join(" ");
      const attNames = validated.messages
        .slice(-4)
        .flatMap((m) => (m.attachments || []).map((a) => a.name.replace(/\.[^.]+$/, "")))
        .join(" ");
      const lastUserText = latestMsg?.content || "";
      const searchHint = `${prevUserText} ${attNames}`.trim();
      const useWebSearch = validated.mode !== "lounge" && shouldUseWebSearch(lastUserText, searchHint);
      const maxSources = wantsExplicitLinks(lastUserText) ? 4 : 2;
      const livePrefetch = useWebSearch
        ? await fetchLiveWebFallback(lastUserText, searchHint)
        : { context: "", sources: [] };

      const systemInstruction = buildSystemPrompt(
        validated.profile,
        validated.lang,
        validated.mode,
        validated.vibe,
        {
          hasBuiltinSearch: useWebSearch,
          liveWebContext: livePrefetch.context,
          routineContext: validated.routineContext,
        }
      );

      const collectedSources = new Map<string, SourceLink>();
      for (const s of livePrefetch.sources) {
        if (!collectedSources.has(s.uri) && collectedSources.size < maxSources) {
          collectedSources.set(s.uri, s);
        }
      }

      const consumeStream = async (
        stream: AsyncIterable<{
          text?: string;
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
            groundingMetadata?: { groundingChunks?: unknown };
          }>;
        }>,
        chunkTimeoutMs = 15000
      ) => {
        let collected = "";
        const iter = stream[Symbol.asyncIterator]();
        while (true) {
          const nextStep = await withTimeout(iter.next(), chunkTimeoutMs, "Stream chunk timeout");
          if (nextStep.done) break;
          const chunk = nextStep.value;
          const piece =
            chunk.text ??
            (chunk.candidates?.[0]?.content?.parts ?? [])
              .map((p) => (typeof p.text === "string" ? p.text : ""))
              .join("");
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
              ...(useWebSearch ? { tools: [{ googleSearch: {} }] } : {}),
            },
          }),
          15000,
          "Primary stream open timeout"
        );
        fullText = await consumeStream(stream, 15000);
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
                  ...(useWebSearch ? { tools: [{ googleSearch: {} }] } : {}),
                },
              }),
              14000,
              "Secondary stream open timeout"
            );
            fullText = await consumeStream(hydrogenStream, 14000);
          } catch {
            const fallbackPrompt = buildSystemPrompt(
              validated.profile,
              validated.lang,
              validated.mode,
              validated.vibe,
              {
                liveWebContext: livePrefetch.context,
                hasBuiltinSearch: false,
                routineContext: validated.routineContext,
              }
            );
            const finalStream = await withTimeout(
              ai.models.generateContentStream({
                model: "gemini-3.5-flash-lite",
                contents,
                config: { systemInstruction: fallbackPrompt },
              }),
              14000,
              "Fallback stream timeout"
            );
            fullText = await consumeStream(finalStream, 14000);
          }
        } else if (!fullText) {
          throw primaryErr;
        }
      }

      if (!fullText.trim()) {
        sendEvent({
          delta:
            validated.mode === "lounge"
              ? "Say less, I'm right here. What's the vibe tonight?"
              : "Got you. What do you need?",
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
      const userErr =
        message.includes("429") || message.includes("RESOURCE_EXHAUSTED")
          ? "Blaze is busy right now. Try again in a minute."
          : "Blaze had a brief connection hiccup. Tap Retry.";
      sendEvent({ error: userErr });
      res.end();
    }
  });

  app.post("/api/vibe-sync", async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.json({ vibe: {} });
      return;
    }

    const raw = req.body as Record<string, unknown> | null;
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
    const snippet = raw.messages
      .slice(-14)
      .map((m) => {
        if (!m || typeof m !== "object") return "";
        const item = m as Record<string, unknown>;
        if (typeof item.content !== "string") return "";
        return `${item.role === "assistant" ? "Blaze" : "User"}: ${item.content.slice(0, 300)}`;
      })
      .filter(Boolean)
      .join("\n");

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
                  text: `Existing dossier JSON: ${JSON.stringify(currentVibe)}\n\nRecent Lounge chat:\n${snippet}\n\nMerge and return an updated compact JSON dossier capturing ONLY real details observed from the user (preserve existing non-empty values unless clearly expanded). Leave unknown fields empty string "".`,
                },
              ],
            },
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
                notes: { type: Type.STRING, description: "Short personality summary" },
              },
            },
          },
        }),
        10000,
        "Vibe sync timeout"
      );

      const parsed = JSON.parse(response.text || "{}") as Record<string, unknown>;
      res.json({ vibe: { ...currentVibe, ...sanitizeVibe(parsed) } });
    } catch {
      res.json({ vibe: currentVibe });
    }
  });

  app.post("/api/media/image", async (req: Request, res: Response) => {
    const raw = req.body as Record<string, unknown> | null;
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
    const dims: Record<string, [number, number]> = {
      "1:1": [1024, 1024],
      "16:9": [1280, 720],
      "9:16": [720, 1280],
      "4:3": [1200, 900],
      "3:4": [900, 1200],
    };
    const [width, height] = dims[ratioRaw] || dims["1:1"];
    const style = typeof raw.style === "string" ? raw.style.trim().slice(0, 80) : "Dark Bento Editorial";

    const baseAtt = raw.baseImage ? parseDataUrlAttachment(raw.baseImage) : null;
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (baseAtt && baseAtt.kind === "image") {
      parts.push({ inlineData: { mimeType: baseAtt.mimeType, data: baseAtt.data } });
    }

    parts.push({
      text: baseAtt
        ? `Study the attached image carefully and output ONLY raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">...</svg> markup (no markdown fences, no commentary) representing a redesigned poster/artwork that applies: "${prompt}". Style: ${style}. Use layered <linearGradient>/<radialGradient>, crisp vector geometry, lighting highlights, and clean composition. Never include <script>, external URLs, or event handlers.`
        : `Output ONLY valid raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">...</svg> artwork markup (no markdown fences, no extra text) for: "${prompt}". Style: ${style}. Fill the entire ${width}x${height} frame with rich multi-stop <linearGradient>/<radialGradient> defs, atmospheric glow layers, detailed vector forms, highlights, and balanced composition. Never include <script>, external URLs, or event handlers.`,
    });

    let svg: string | null = null;
    if (process.env.GEMINI_API_KEY) {
      for (const modelName of ["gemini-3.5-flash-lite", "gemini-4-hydrogen"] as const) {
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model: modelName,
              contents: [{ role: "user", parts }],
            }),
            12000,
            `Image SVG timeout (${modelName})`
          );
          const candidateSvg = sanitizeSvgArtwork(response.text || "", width, height);
          if (candidateSvg) {
            svg = candidateSvg;
            break;
          }
        } catch {
          // Try next model or procedural fallback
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
      height,
    });
  });

  app.post("/api/media/photo-edit", async (req: Request, res: Response) => {
    const raw = req.body as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const deviceId = String(raw.deviceId || "");
    if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
      res.status(400).json({ error: "Bad request" });
      return;
    }
    const prompt = typeof raw.prompt === "string" ? raw.prompt.trim().slice(0, 1000) : "";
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

    const COLOR_MAP: Record<string, string> = {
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
      maroon: "#881337",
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
      summary: matchedColorName
        ? `Shifted target clothing/object tone toward ${matchedColorName} while preserving highlights, shadows, and faces.`
        : `Applied requested photo enhancement: "${prompt.slice(0, 120)}".`,
      regionEdits: matchedColorName
        ? [
            {
              label: "Primary outfit/subject area",
              box: [220, 140, 960, 860] as [number, number, number, number],
              sourceHexHint: "",
              targetHex: matchedTargetHex,
              strength: 0.78,
              preserveSkin: true,
              desaturateTarget: matchedColorName === "black" || matchedColorName === "white",
              lightnessShift: matchedColorName === "black" ? -0.35 : matchedColorName === "white" ? 0.3 : 0,
            },
          ]
        : [],
      globalFilter: {
        brightnessPct: wantsBrighter ? 114 : wantsDarker ? 90 : 102,
        contrastPct: wantsDarker ? 116 : 105,
        saturatePct: isMonochrome ? 0 : wantsVintage ? 92 : 108,
        sepiaPct: wantsVintage ? 32 : 0,
        vignette: wantsDarker ? 0.34 : 0.08,
      },
      captionText: "",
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
- captionText: optional text ONLY if user explicitly asked to add text/words onto the image, otherwise "".`,
                },
              ],
            },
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
                      lightnessShift: { type: Type.NUMBER },
                    },
                  },
                },
                globalFilter: {
                  type: Type.OBJECT,
                  properties: {
                    brightnessPct: { type: Type.NUMBER },
                    contrastPct: { type: Type.NUMBER },
                    saturatePct: { type: Type.NUMBER },
                    sepiaPct: { type: Type.NUMBER },
                    vignette: { type: Type.NUMBER },
                  },
                },
                captionText: { type: Type.STRING },
              },
            },
          },
        }),
        14000,
        "Photo edit plan timeout"
      );

      const parsed = JSON.parse(response.text || "{}") as Record<string, unknown>;
      const regionsRaw = Array.isArray(parsed.regionEdits) ? parsed.regionEdits : [];
      const cleanRegions = regionsRaw
        .slice(0, 8)
        .map((r) => {
          const item = (r || {}) as Record<string, unknown>;
          const b = Array.isArray(item.box) && item.box.length === 4 ? item.box.map((n) => Number(n)) : [200, 150, 950, 850];
          return {
            label: String(item.label || "Target region").slice(0, 60),
            box: [
              Math.max(0, Math.min(990, Number.isFinite(b[0]) ? b[0] : 200)),
              Math.max(0, Math.min(990, Number.isFinite(b[1]) ? b[1] : 150)),
              Math.max(10, Math.min(1000, Number.isFinite(b[2]) ? b[2] : 950)),
              Math.max(10, Math.min(1000, Number.isFinite(b[3]) ? b[3] : 850)),
            ] as [number, number, number, number],
            sourceHexHint: typeof item.sourceHexHint === "string" ? item.sourceHexHint.slice(0, 16) : "",
            targetHex:
              typeof item.targetHex === "string" && /^#[0-9a-fA-F]{6}$/.test(item.targetHex.trim())
                ? item.targetHex.trim()
                : matchedTargetHex,
            strength: Number.isFinite(Number(item.strength))
              ? Math.max(0.35, Math.min(0.95, Number(item.strength)))
              : 0.78,
            preserveSkin: item.preserveSkin !== false,
            desaturateTarget: Boolean(item.desaturateTarget),
            lightnessShift: Number.isFinite(Number(item.lightnessShift))
              ? Math.max(-0.5, Math.min(0.5, Number(item.lightnessShift)))
              : 0,
          };
        });

      const gfRaw = (parsed.globalFilter || {}) as Record<string, unknown>;
      res.json({
        plan: {
          summary: String(parsed.summary || fallbackPlan.summary).slice(0, 240),
          regionEdits: cleanRegions.length > 0 ? cleanRegions : fallbackPlan.regionEdits,
          globalFilter: {
            brightnessPct: Number.isFinite(Number(gfRaw.brightnessPct)) ? Math.max(60, Math.min(160, Number(gfRaw.brightnessPct))) : fallbackPlan.globalFilter.brightnessPct,
            contrastPct: Number.isFinite(Number(gfRaw.contrastPct)) ? Math.max(60, Math.min(160, Number(gfRaw.contrastPct))) : fallbackPlan.globalFilter.contrastPct,
            saturatePct: Number.isFinite(Number(gfRaw.saturatePct)) ? Math.max(0, Math.min(200, Number(gfRaw.saturatePct))) : fallbackPlan.globalFilter.saturatePct,
            sepiaPct: Number.isFinite(Number(gfRaw.sepiaPct)) ? Math.max(0, Math.min(100, Number(gfRaw.sepiaPct))) : fallbackPlan.globalFilter.sepiaPct,
            vignette: Number.isFinite(Number(gfRaw.vignette)) ? Math.max(0, Math.min(0.7, Number(gfRaw.vignette))) : fallbackPlan.globalFilter.vignette,
          },
          captionText: typeof parsed.captionText === "string" ? parsed.captionText.slice(0, 100) : "",
        },
      });
    } catch {
      res.json({ plan: fallbackPlan });
    }
  });

  app.post("/api/media/pdf-draft", async (req: Request, res: Response) => {
    const raw = req.body as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      res.status(400).json({ error: "Bad request" });
      return;
    }

    const deviceId = String(raw.deviceId || "");
    if (!/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
      res.status(400).json({ error: "Bad request" });
      return;
    }

    const prompt = typeof raw.prompt === "string" ? raw.prompt.trim().slice(0, 2000) : "";
    const parsedAtts: ServerAttachment[] = [];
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

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    for (const att of parsedAtts) {
      parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
    }
    parts.push({
      text: `Draft a crisp, well-structured, multi-section PDF document for: "${prompt || "Summarize and structure the attached document cleanly"}". Use clean plain English (no markdown asterisks or hash symbols). Produce 3 to 6 structured sections with clear headings, substantive paragraphs, and concise action bullets.`,
    });

    if (process.env.GEMINI_API_KEY) {
      for (const modelName of ["gemini-3.5-flash-lite", "gemini-4-hydrogen"] as const) {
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
                          bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                        },
                      },
                    },
                  },
                },
              },
            }),
            14000,
            `PDF draft timeout (${modelName})`
          );

          const parsed = JSON.parse(response.text || "{}") as {
            title?: string;
            subtitle?: string;
            sections?: Array<{ heading?: string; body?: string; bullets?: string[] }>;
          };
          const sections = Array.isArray(parsed.sections)
            ? parsed.sections.slice(0, 8).map((s) => ({
                heading: String(s.heading || "Section").slice(0, 120),
                body: String(s.body || "").slice(0, 3000),
                bullets: Array.isArray(s.bullets)
                  ? s.bullets.slice(0, 8).map((b) => String(b).slice(0, 220))
                  : [],
              }))
            : [];
          if (sections.length > 0) {
            res.json({
              title: String(parsed.title || "Blaze Document").slice(0, 140),
              subtitle: String(parsed.subtitle || "Generated in Blaze Studio").slice(0, 200),
              sections,
            });
            return;
          }
        } catch {
          // Try next model or fallback sections
        }
      }
    }

    res.json({
      title: (prompt.slice(0, 64) || "Blaze Document"),
      subtitle: "Structured in Blaze Studio",
      sections: [
        {
          heading: "Core Brief",
          body: prompt || "Prepared document outline ready for your final edits.",
          bullets: ["Clarify primary objective", "Lock in measurable target", "Assign immediate next action"],
        },
      ],
    });
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve("dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Blaze server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
