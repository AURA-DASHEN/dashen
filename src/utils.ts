import { PDFDocument, StandardFonts, degrees, rgb, type PDFImage } from "pdf-lib";
import { SK_DEV } from "./constants";
import { auth } from "./firebase";
import { storage } from "./storage";
import type {
  AgentMode,
  ChatAttachment,
  ChatMode,
  Conversation,
  DailyRoutinePlan,
  GoalItem,
  LangCode,
  LifeCheckIn,
  SourceLink,
  SprintTask,
  UserProfile,
  VibeProfile,
  WeatherSnapshot,
} from "./types";

export const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });

export function fmtCountdownTo(targetMs: number): string {
  const diffSec = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
  const s = String(diffSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export class BlazeRateLimitError extends Error {
  resetAt?: number;
  constructor(message: string, resetAt?: number) {
    super(message);
    this.name = "BlazeRateLimitError";
    this.resetAt = resetAt;
  }
}

export async function getDeviceId(): Promise<string> {
  try {
    const r = await storage.get(SK_DEV);
    if (r?.value && /^[A-Za-z0-9-]{8,64}$/.test(r.value)) return r.value;
  } catch {
    // ignore
  }
  const id =
    typeof window !== "undefined" && window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : `${uid()}-${uid()}`;
  try {
    await storage.set(SK_DEV, id);
  } catch {
    // ignore
  }
  return id;
}

export async function streamBlaze(
  profile: UserProfile | null,
  messages: Array<{ role: "user" | "assistant"; content: string; attachments?: ChatAttachment[] }>,
  lang: LangCode,
  onDelta: (fullTextSoFar: string) => void,
  options?: {
    mode?: ChatMode;
    vibe?: VibeProfile | null;
    routineContext?: string;
    crossContext?: string;
    signal?: AbortSignal;
    onSources?: (sources: SourceLink[]) => void;
    isPro?: boolean;
    proReceiptToken?: string;
    agentMode?: AgentMode;
  }
): Promise<string> {
  const deviceId = await getDeviceId();
  const idToken = await auth.currentUser?.getIdToken().catch(() => "") || "";
  const reqHeaders: Record<string, string> = { "Content-Type": "application/json" };
  if (idToken) reqHeaders.Authorization = `Bearer ${idToken}`;
  if (options?.proReceiptToken) reqHeaders["x-blaze-pro-receipt"] = options.proReceiptToken;

  const sliced = messages.slice(-24);
  const mediaIndices: number[] = [];
  sliced.forEach((m, idx) => {
    if (Array.isArray(m.attachments) && m.attachments.some((a) => Boolean(a.dataUrl && a.dataUrl.startsWith("data:")))) {
      mediaIndices.push(idx);
    }
  });
  const keepMediaSet = new Set(mediaIndices.slice(-4));

  const compactMessages = sliced.map((m, idx) => {
    const rawAtts = Array.isArray(m.attachments)
      ? m.attachments.filter((a) => Boolean(a.dataUrl && a.dataUrl.startsWith("data:"))).slice(0, 3)
      : [];
    if (rawAtts.length > 0 && keepMediaSet.has(idx)) {
      return {
        role: m.role,
        content: m.content,
        attachments: rawAtts.map((a) => ({
          kind: a.kind,
          name: a.name,
          mimeType: a.mimeType,
          dataUrl: a.dataUrl,
        })),
      };
    }
    if (Array.isArray(m.attachments) && m.attachments.length > 0) {
      const names = m.attachments.map((a) => a.name).join(", ");
      return {
        role: m.role,
        content: `${m.content ? `${m.content}\n` : ""}[Earlier attachment: ${names}]`.trim(),
      };
    }
    return {
      role: m.role,
      content: m.content,
    };
  });

  const payload = JSON.stringify({
    deviceId,
    lang,
    mode: options?.mode || "coach",
    profile: profile || {},
    vibe: options?.vibe || {},
    ...(options?.routineContext ? { routineContext: options.routineContext } : {}),
    ...(options?.crossContext ? { crossContext: options.crossContext } : {}),
    agentMode: options?.agentMode || "grape",
    messages: compactMessages,
  });

  const ctrl = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const resetIdleTimeout = () => {
    if (timeoutId) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => ctrl.abort(), 60000);
  };
  resetIdleTimeout();

  if (options?.signal) {
    options.signal.addEventListener("abort", () => ctrl.abort(), { once: true });
  }

  try {
    const res = await fetch("/api/chat/stream", {
      method: "POST",
      signal: ctrl.signal,
      headers: reqHeaders,
      body: payload,
    });

    const ct = res.headers.get("content-type") || "";
    if (!res.ok) {
      if (ct.includes("application/json")) {
        const errBody = (await res.json().catch(() => null)) as { error?: string; resetAt?: number } | null;
        if (res.status === 429 && typeof errBody?.resetAt === "number") {
          throw new BlazeRateLimitError(
            errBody.error || "You've reached your 4-hour Blaze limit.",
            errBody.resetAt
          );
        }
        throw new Error(errBody?.error || "Something went wrong. Try again.");
      }
      throw new Error("Blaze can't be reached right now. Try again.");
    }

    if (!res.body || !ct.includes("text/event-stream")) {
      return await askBlazeFallback(payload, reqHeaders, ctrl.signal, onDelta, options?.onSources);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      resetIdleTimeout();
      buffer += decoder.decode(value, { stream: true });

      let sepIdx = buffer.indexOf("\n\n");
      while (sepIdx !== -1) {
        const rawEvent = buffer.slice(0, sepIdx);
        buffer = buffer.slice(sepIdx + 2);
        sepIdx = buffer.indexOf("\n\n");

        for (const line of rawEvent.split("\n")) {
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const parsed = JSON.parse(jsonStr) as {
              delta?: string;
              replace?: string;
              error?: string;
              sources?: SourceLink[];
              done?: boolean;
            };
            if (parsed.error) throw new Error(parsed.error);
            if (typeof parsed.replace === "string") {
              fullText = parsed.replace;
              onDelta(fullText);
            } else if (parsed.delta) {
              fullText += parsed.delta;
              onDelta(fullText);
            }
            if (Array.isArray(parsed.sources) && parsed.sources.length > 0) {
              options?.onSources?.(parsed.sources);
            }
          } catch (e) {
            if (e instanceof Error && e.message !== "Unexpected end of JSON input") {
              throw e;
            }
          }
        }
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      for (const line of buffer.split("\n")) {
        if (!line.startsWith("data:")) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const parsed = JSON.parse(jsonStr) as {
            delta?: string;
            replace?: string;
            error?: string;
            sources?: SourceLink[];
          };
          if (parsed.error) throw new Error(parsed.error);
          if (typeof parsed.replace === "string") {
            fullText = parsed.replace;
            onDelta(fullText);
          } else if (parsed.delta) {
            fullText += parsed.delta;
            onDelta(fullText);
          }
          if (Array.isArray(parsed.sources) && parsed.sources.length > 0) {
            options?.onSources?.(parsed.sources);
          }
        } catch {
          // ignore trailing incomplete frame
        }
      }
    }

    if (!fullText.trim()) {
      return await askBlazeFallback(payload, reqHeaders, ctrl.signal, onDelta, options?.onSources);
    }
    return fullText.trim();
  } catch (e) {
    if ((e as Error).name === "AbortError") {
      throw new Error("Timed out waiting for Blaze. Tap Retry.");
    }
    throw e;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function askBlazeFallback(
  payload: string,
  headers: Record<string, string>,
  signal: AbortSignal,
  onDelta: (fullTextSoFar: string) => void,
  onSources?: (sources: SourceLink[]) => void
): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    signal,
    headers,
    body: payload,
  });
  const data = (await res.json().catch(() => null)) as {
    reply?: string;
    error?: string;
    resetAt?: number;
    sources?: SourceLink[];
  } | null;
  if (!res.ok) {
    if (res.status === 429 && typeof data?.resetAt === "number") {
      throw new BlazeRateLimitError(
        data.error || "You've reached your 4-hour Blaze limit.",
        data.resetAt
      );
    }
    throw new Error(data?.error || "Something went wrong. Try again.");
  }
  if (!data?.reply) throw new Error("Blaze didn't finish replying. Tap Retry.");
  onDelta(data.reply);
  if (Array.isArray(data.sources) && data.sources.length > 0) {
    onSources?.(data.sources);
  }
  return data.reply;
}

export function buildCrossSpaceContext(params: {
  targetMode: ChatMode;
  convs?: Conversation[];
  activeConvId?: string | null;
  loungeMsgs?: Array<{ role: "user" | "assistant"; content: string; err?: boolean }>;
  goals?: GoalItem[];
}): string {
  const parts: string[] = [];
  if (params.targetMode === "coach") {
    const cleanLounge = (params.loungeMsgs || []).filter((m) => !m.err && m.content.trim()).slice(-4);
    if (cleanLounge.length > 0) {
      const loungeSnap = cleanLounge
        .map((m) => `${m.role === "assistant" ? "Blaze" : "User"}: ${m.content.replace(/\s+/g, " ").trim().slice(0, 75)}`)
        .join(" | ");
      parts.push(`Recent Lounge talk: ${loungeSnap}`);
    }
    const otherConvs = (params.convs || [])
      .filter((c) => c.id !== params.activeConvId && c.messages.length > 0)
      .slice(0, 2);
    if (otherConvs.length > 0) {
      const topics = otherConvs
        .map((c) => {
          const lastUser = [...c.messages].reverse().find((m) => m.role === "user" && !m.err);
          return lastUser ? `${c.title}: ${lastUser.content.replace(/\s+/g, " ").trim().slice(0, 55)}` : c.title;
        })
        .join("; ");
      parts.push(`Other recent chats: ${topics}`);
    }
    if (Array.isArray(params.goals) && params.goals.length > 0) {
      const goalTitles = params.goals.slice(0, 3).map((g) => g.title).filter(Boolean).join(", ");
      if (goalTitles) parts.push(`Active goals: ${goalTitles}`);
    }
  } else {
    const recentConvs = (params.convs || []).filter((c) => c.messages.length > 0).slice(0, 2);
    if (recentConvs.length > 0) {
      const chatSnap = recentConvs
        .map((c) => {
          const lastUser = [...c.messages].reverse().find((m) => m.role === "user" && !m.err);
          return lastUser ? `${c.title} (${lastUser.content.replace(/\s+/g, " ").trim().slice(0, 65)})` : c.title;
        })
        .join("; ");
      parts.push(`Recent main chats (silent background only, don't lecture): ${chatSnap}`);
    }
  }
  return parts.join(" · ").slice(0, 660);
}

export async function syncVibeFromConversation(
  messages: Array<{ role: "user" | "assistant"; content: string }>,
  currentVibe: VibeProfile,
  options?: { mode?: ChatMode; profile?: UserProfile | null }
): Promise<VibeProfile | null> {
  try {
    const deviceId = await getDeviceId();
    const res = await fetch("/api/vibe-sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId,
        mode: options?.mode || "lounge",
        profile: options?.profile || {},
        currentVibe,
        messages: messages.slice(-14),
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { vibe?: VibeProfile } | null;
    return data?.vibe || null;
  } catch {
    return null;
  }
}

export const syncVibeFromLounge = syncVibeFromConversation;

let _actx: AudioContext | null = null;
function getACtx(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!_actx || _actx.state === "closed") _actx = new AudioCtx();
    if (_actx.state === "suspended") void _actx.resume();
    return _actx;
  } catch {
    return null;
  }
}

export function playSound(type: "switch" | "confirm" | "send" = "switch", enabled = true) {
  if (!enabled) return;
  try {
    const ctx = getACtx();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    if (type === "switch") {
      o.frequency.setValueAtTime(440, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
      o.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.15);
      g.gain.setValueAtTime(0.22, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      o.start(ctx.currentTime);
      o.stop(ctx.currentTime + 0.2);
    } else if (type === "confirm") {
      o.type = "sine";
      o.frequency.setValueAtTime(523, ctx.currentTime);
      o.frequency.setValueAtTime(659, ctx.currentTime + 0.1);
      o.frequency.setValueAtTime(784, ctx.currentTime + 0.2);
      g.gain.setValueAtTime(0.2, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      o.start(ctx.currentTime);
      o.stop(ctx.currentTime + 0.35);
    } else if (type === "send") {
      o.type = "sine";
      o.frequency.setValueAtTime(800, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.06);
      g.gain.setValueAtTime(0.12, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      o.start(ctx.currentTime);
      o.stop(ctx.currentTime + 0.12);
    }
  } catch {
    // ignore audio errors
  }
}

export function exportConversationMarkdown(conv: Conversation) {
  const lines = [
    `# ${conv.title}`,
    `Exported from Blaze by Aura · ${new Date().toLocaleString()}`,
    "",
    ...conv.messages.map(
      (m) => `### ${m.role === "user" ? "You" : "Blaze"} (${fmtTime(m.ts)})\n\n${m.content}\n`
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${conv.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "blaze-session"}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadBytes(bytes: Uint8Array, filename: string, mimeType: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

async function downscaleImageDataUrl(dataUrl: string, maxDim = 1400, quality = 0.84): Promise<{ dataUrl: string; mimeType: string; sizeBytes: number }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not read image."));
    el.src = dataUrl;
  });
  const srcW = img.naturalWidth || 1024;
  const srcH = img.naturalHeight || 1024;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { dataUrl, mimeType: "image/jpeg", sizeBytes: Math.round(dataUrl.length * 0.75) };
  ctx.drawImage(img, 0, 0, w, h);
  const outUrl = canvas.toDataURL("image/jpeg", quality);
  const comma = outUrl.indexOf(",");
  const b64Len = comma >= 0 ? outUrl.length - comma - 1 : outUrl.length;
  return {
    dataUrl: outUrl,
    mimeType: "image/jpeg",
    sizeBytes: Math.round(b64Len * 0.75),
  };
}

export async function fileToChatAttachment(file: File): Promise<ChatAttachment> {
  const mime = (file.type || "").toLowerCase();
  const lowerName = (file.name || "").toLowerCase();
  const isPdf = mime === "application/pdf" || lowerName.endsWith(".pdf");
  const isImgByExt = /\.(png|jpe?g|webp|gif|heic|heif|avif|bmp)$/i.test(lowerName);
  const isImg = mime.startsWith("image/") || isImgByExt;
  if (!isPdf && !isImg) {
    throw new Error("Upload a PNG, JPG, WEBP, GIF image or a PDF file.");
  }
  if (file.size > 11 * 1024 * 1024) {
    throw new Error("File must be under 11 MB.");
  }
  let dataUrl = await fileToDataUrl(file);
  const rawCanonicalMime = mime === "image/jpg" ? "image/jpeg" : mime;
  let normalizedMime = isPdf
    ? "application/pdf"
    : ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(rawCanonicalMime)
    ? rawCanonicalMime
    : "image/jpeg";
  let sizeBytes = file.size;

  const needsConversion =
    isImg &&
    normalizedMime !== "image/gif" &&
    (!["image/png", "image/jpeg", "image/webp"].includes(rawCanonicalMime) || file.size > 140 * 1024);

  if (needsConversion) {
    try {
      const scaled = await downscaleImageDataUrl(dataUrl, 1200, 0.8);
      dataUrl = scaled.dataUrl;
      normalizedMime = scaled.mimeType;
      sizeBytes = scaled.sizeBytes;
    } catch {
      // keep original if browser cannot decode via canvas
    }
  }

  return {
    id: uid(),
    kind: isPdf ? "pdf" : "image",
    name: file.name || (isPdf ? "document.pdf" : "image.jpg"),
    mimeType: normalizedMime,
    dataUrl,
    sizeBytes,
  };
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const idx = dataUrl.indexOf(",");
  const b64 = idx === -1 ? dataUrl : dataUrl.slice(idx + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function uint8ArrayToDataUrl(bytes: Uint8Array, mimeType: string): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mimeType};base64,${btoa(bin)}`;
}

export async function rasterizeSvgToPng(svg: string, width: number, height: number): Promise<string> {
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not render artwork preview."));
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function normalizeRasterToPng(
  dataUrl: string
): Promise<{ pngDataUrl: string; width: number; height: number }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode generated image."));
    el.src = dataUrl;
  });
  const width = Math.max(120, img.naturalWidth || 1024);
  const height = Math.max(120, img.naturalHeight || 1024);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");
  ctx.drawImage(img, 0, 0, width, height);
  return {
    pngDataUrl: canvas.toDataURL("image/png"),
    width,
    height,
  };
}

export async function generateStudioArtwork(params: {
  prompt: string;
  aspectRatio: "1:1" | "16:9" | "9:16" | "4:3" | "3:4";
  style?: string;
  baseImage?: { mimeType: string; dataUrl: string; name?: string } | null;
  proReceiptToken?: string;
}): Promise<{
  title: string;
  summary: string;
  svg: string | null;
  pngDataUrl: string;
  width: number;
  height: number;
}> {
  const deviceId = await getDeviceId();
  const idToken = (await auth.currentUser?.getIdToken().catch(() => "")) || "";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  if (params.proReceiptToken) headers["x-blaze-pro-receipt"] = params.proReceiptToken;

  const res = await fetch("/api/media/image", {
    method: "POST",
    headers,
    body: JSON.stringify({
      deviceId,
      prompt: params.prompt,
      aspectRatio: params.aspectRatio,
      style: params.style || "Photorealistic",
      baseImage: params.baseImage || undefined,
    }),
  });
  const data = (await res.json().catch(() => null)) as {
    title?: string;
    summary?: string;
    imageDataUrl?: string;
    svg?: string;
    width?: number;
    height?: number;
    error?: string;
  } | null;

  if (!res.ok || (!data?.imageDataUrl && !data?.svg)) {
    throw new Error(data?.error || "Could not create image right now.");
  }

  if (data.imageDataUrl) {
    const normalized = await normalizeRasterToPng(data.imageDataUrl);
    return {
      title: data.title || "Blaze Image",
      summary: data.summary || "Created in Blaze Studio.",
      svg: null,
      pngDataUrl: normalized.pngDataUrl,
      width: normalized.width,
      height: normalized.height,
    };
  }

  const width = data.width || 1024;
  const height = data.height || 1024;
  const pngDataUrl = await rasterizeSvgToPng(data.svg!, width, height);
  return {
    title: data.title || "Blaze Artwork",
    summary: data.summary || "Created in Blaze Studio.",
    svg: data.svg || null,
    pngDataUrl,
    width,
    height,
  };
}

export interface PdfSectionDraft {
  id: string;
  heading: string;
  body: string;
  bullets: string[];
}

export async function draftPdfWithBlaze(params: {
  prompt: string;
  attachments?: ChatAttachment[];
  proReceiptToken?: string;
}): Promise<{ title: string; subtitle: string; sections: PdfSectionDraft[] }> {
  const deviceId = await getDeviceId();
  const idToken = (await auth.currentUser?.getIdToken().catch(() => "")) || "";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  if (params.proReceiptToken) headers["x-blaze-pro-receipt"] = params.proReceiptToken;

  const res = await fetch("/api/media/pdf-draft", {
    method: "POST",
    headers,
    body: JSON.stringify({
      deviceId,
      prompt: params.prompt,
      attachments: (params.attachments || []).slice(0, 2).map((a) => ({
        mimeType: a.mimeType,
        dataUrl: a.dataUrl,
        name: a.name,
      })),
    }),
  });
  const data = (await res.json().catch(() => null)) as {
    title?: string;
    subtitle?: string;
    sections?: Array<{ heading?: string; body?: string; bullets?: string[] }>;
    error?: string;
  } | null;

  if (!res.ok || !data) {
    throw new Error(data?.error || "Could not draft PDF right now.");
  }

  return {
    title: data.title || "Blaze Brief",
    subtitle: data.subtitle || "Structured in Blaze Studio",
    sections: (data.sections || []).map((s) => ({
      id: uid(),
      heading: s.heading || "Section",
      body: s.body || "",
      bullets: Array.isArray(s.bullets) ? s.bullets : [],
    })),
  };
}

function toWinAnsiSafe(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2022\u25CF\u25AA]/g, "*")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "")
    .trim();
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return [r, g, b];
  }
  return [1, 0.69, 0.125];
}

function wrapLines(text: string, maxWidth: number, font: { widthOfTextAtSize: (t: string, s: number) => number }, size: number): string[] {
  const out: string[] = [];
  for (const para of toWinAnsiSafe(text).split(/\r?\n/)) {
    const trimmed = para.trim();
    if (!trimmed) {
      out.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let line = "";
    for (const w of words) {
      const candidate = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
      } else {
        if (line) out.push(line);
        if (font.widthOfTextAtSize(w, size) <= maxWidth) {
          line = w;
        } else {
          // Break very long tokens safely
          let part = "";
          for (const ch of w) {
            if (font.widthOfTextAtSize(part + ch, size) <= maxWidth) {
              part += ch;
            } else {
              if (part) out.push(part);
              part = ch;
            }
          }
          line = part;
        }
      }
    }
    if (line) out.push(line);
  }
  return out;
}

async function embedAnyImage(doc: PDFDocument, dataUrl: string): Promise<PDFImage | null> {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return null;
  try {
    if (dataUrl.startsWith("data:image/jpeg") || dataUrl.startsWith("data:image/jpg")) {
      return await doc.embedJpg(dataUrlToUint8Array(dataUrl));
    }
    if (dataUrl.startsWith("data:image/png")) {
      return await doc.embedPng(dataUrlToUint8Array(dataUrl));
    }
    // Convert WEBP / GIF via offscreen canvas to PNG before embedding
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Invalid image"));
      el.src = dataUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || 800;
    canvas.height = img.naturalHeight || 600;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const pngUrl = canvas.toDataURL("image/png");
    return await doc.embedPng(dataUrlToUint8Array(pngUrl));
  } catch {
    return null;
  }
}

export async function createStyledPdfBytes(params: {
  title: string;
  subtitle?: string;
  author?: string;
  sections: PdfSectionDraft[];
  embeddedImageDataUrl?: string | null;
  accentHex?: string;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const safeTitle = toWinAnsiSafe(params.title || "Blaze Document") || "Blaze Document";
  const safeAuthor = toWinAnsiSafe(params.author || "Blaze by Aura") || "Blaze by Aura";
  doc.setTitle(safeTitle);
  doc.setAuthor(safeAuthor);
  doc.setCreator("Blaze Studio");

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const [ar, ag, ab] = hexToRgbTuple(params.accentHex || "#FFB020");

  const pageW = 612;
  const pageH = 792;
  const margin = 52;
  const contentW = pageW - margin * 2;

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;

  // Header Accent Bar
  page.drawRectangle({ x: 0, y: pageH - 8, width: pageW, height: 8, color: rgb(ar, ag, ab) });
  page.drawText("BLAZE BY AURA", {
    x: margin,
    y,
    size: 9,
    font: fontBold,
    color: rgb(ar, ag, ab),
  });
  page.drawText(toWinAnsiSafe(new Date().toLocaleDateString()), {
    x: pageW - margin - 72,
    y,
    size: 9,
    font: fontRegular,
    color: rgb(0.45, 0.48, 0.56),
  });
  y -= 24;

  // Title
  const titleLines = wrapLines(safeTitle, contentW, fontBold, 22);
  for (const tl of titleLines) {
    page.drawText(tl, { x: margin, y, size: 22, font: fontBold, color: rgb(0.08, 0.09, 0.14) });
    y -= 27;
  }

  if (params.subtitle?.trim()) {
    const subLines = wrapLines(params.subtitle, contentW, fontRegular, 11.5);
    for (const sl of subLines) {
      page.drawText(sl, { x: margin, y, size: 11.5, font: fontRegular, color: rgb(0.36, 0.4, 0.48) });
      y -= 16;
    }
  }

  y -= 6;
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageW - margin, y },
    thickness: 1,
    color: rgb(0.84, 0.86, 0.9),
  });
  y -= 22;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 24) {
      page = doc.addPage([pageW, pageH]);
      page.drawRectangle({ x: 0, y: pageH - 5, width: pageW, height: 5, color: rgb(ar, ag, ab) });
      y = pageH - margin - 6;
    }
  };

  if (params.embeddedImageDataUrl) {
    const embedded = await embedAnyImage(doc, params.embeddedImageDataUrl);
    if (embedded) {
      const maxImgW = Math.min(contentW, 380);
      const scale = Math.min(maxImgW / embedded.width, 230 / embedded.height);
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      ensureSpace(drawH + 18);
      page.drawImage(embedded, {
        x: margin,
        y: y - drawH,
        width: drawW,
        height: drawH,
      });
      y -= drawH + 22;
    }
  }

  for (const sec of params.sections) {
    if (!sec.heading.trim() && !sec.body.trim() && sec.bullets.length === 0) continue;
    ensureSpace(44);
    if (sec.heading.trim()) {
      const hLines = wrapLines(sec.heading, contentW, fontBold, 13.5);
      for (const hl of hLines) {
        ensureSpace(20);
        page.drawText(hl, { x: margin, y, size: 13.5, font: fontBold, color: rgb(0.08, 0.09, 0.14) });
        y -= 18;
      }
      y -= 2;
    }
    if (sec.body.trim()) {
      const bLines = wrapLines(sec.body, contentW, fontRegular, 10.8);
      for (const bl of bLines) {
        ensureSpace(16);
        if (bl) {
          page.drawText(bl, { x: margin, y, size: 10.8, font: fontRegular, color: rgb(0.18, 0.2, 0.25) });
        }
        y -= 15;
      }
      y -= 6;
    }
    for (const bullet of sec.bullets) {
      if (!bullet.trim()) continue;
      const blLines = wrapLines(`* ${bullet}`, contentW - 14, fontRegular, 10.5);
      for (let i = 0; i < blLines.length; i++) {
        ensureSpace(15);
        page.drawText(blLines[i], {
          x: margin + (i === 0 ? 8 : 16),
          y,
          size: 10.5,
          font: fontRegular,
          color: rgb(0.16, 0.18, 0.24),
        });
        y -= 14.5;
      }
    }
    y -= 12;
  }

  const allPages = doc.getPages();
  allPages.forEach((p, idx) => {
    p.drawText(`Page ${idx + 1} of ${allPages.length}  |  ${safeTitle.slice(0, 48)}`, {
      x: margin,
      y: 26,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.5, 0.53, 0.6),
    });
  });

  return doc.save();
}

export interface InspectedPdfMeta {
  pageCount: number;
  title: string;
  author: string;
  pages: Array<{ index: number; width: number; height: number }>;
}

export async function inspectPdfBytes(bytes: Uint8Array): Promise<InspectedPdfMeta> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = doc.getPages().map((p, idx) => {
    const { width, height } = p.getSize();
    return { index: idx, width: Math.round(width), height: Math.round(height) };
  });
  return {
    pageCount: pages.length,
    title: doc.getTitle() || "",
    author: doc.getAuthor() || "",
    pages,
  };
}

export async function editExistingPdfBytes(params: {
  sourceBytes: Uint8Array;
  title?: string;
  author?: string;
  watermarkText?: string;
  overlayText?: string;
  overlayPageNumber?: number; // 1-based; 0 means all pages
  overlayPosition?: "top" | "center" | "bottom";
  overlayColorHex?: string;
  overlayFontSize?: number;
  deletePagesZeroBased?: number[];
  appendPageHeading?: string;
  appendPageBody?: string;
  embedImageDataUrl?: string | null;
  embedImagePageNumber?: number; // 1-based
  accentHex?: string;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.load(params.sourceBytes, { ignoreEncryption: true });
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  if (typeof params.title === "string" && params.title.trim()) {
    doc.setTitle(toWinAnsiSafe(params.title));
  }
  if (typeof params.author === "string" && params.author.trim()) {
    doc.setAuthor(toWinAnsiSafe(params.author));
  }

  // Delete selected pages in descending index order, ensuring >= 1 page remains
  if (Array.isArray(params.deletePagesZeroBased) && params.deletePagesZeroBased.length > 0) {
    const sorted = [...new Set(params.deletePagesZeroBased)]
      .filter((i) => i >= 0 && i < doc.getPageCount())
      .sort((a, b) => b - a);
    for (const idx of sorted) {
      if (doc.getPageCount() > 1) {
        doc.removePage(idx);
      }
    }
  }

  // Append an optional new page
  if (params.appendPageHeading?.trim() || params.appendPageBody?.trim()) {
    const [ar, ag, ab] = hexToRgbTuple(params.accentHex || "#FFB020");
    const added = doc.addPage([612, 792]);
    const { width, height } = added.getSize();
    added.drawRectangle({ x: 0, y: height - 6, width, height: 6, color: rgb(ar, ag, ab) });
    let y = height - 56;
    if (params.appendPageHeading?.trim()) {
      for (const hl of wrapLines(params.appendPageHeading, width - 104, fontBold, 16)) {
        added.drawText(hl, { x: 52, y, size: 16, font: fontBold, color: rgb(0.08, 0.09, 0.14) });
        y -= 22;
      }
      y -= 6;
    }
    if (params.appendPageBody?.trim()) {
      for (const bl of wrapLines(params.appendPageBody, width - 104, fontRegular, 11)) {
        if (y < 48) break;
        if (bl) added.drawText(bl, { x: 52, y, size: 11, font: fontRegular, color: rgb(0.18, 0.2, 0.25) });
        y -= 15.5;
      }
    }
  }

  const pages = doc.getPages();
  const [cr, cg, cb] = hexToRgbTuple(params.overlayColorHex || "#FF5500");

  // Diagonal Watermark across every page
  const wm = toWinAnsiSafe(params.watermarkText || "");
  if (wm) {
    for (const p of pages) {
      const { width, height } = p.getSize();
      p.drawText(wm, {
        x: width * 0.18,
        y: height * 0.42,
        size: 38,
        font: fontBold,
        color: rgb(cr, cg, cb),
        opacity: 0.16,
        rotate: degrees(32),
      });
    }
  }

  // Positioned Text Overlay
  const overlay = toWinAnsiSafe(params.overlayText || "");
  if (overlay) {
    const size = Math.max(9, Math.min(36, params.overlayFontSize || 13));
    const targetIndices =
      !params.overlayPageNumber || params.overlayPageNumber <= 0
        ? pages.map((_, i) => i)
        : [Math.min(pages.length - 1, Math.max(0, params.overlayPageNumber - 1))];

    for (const idx of targetIndices) {
      const p = pages[idx];
      const { width, height } = p.getSize();
      const posY =
        params.overlayPosition === "top"
          ? height - 34
          : params.overlayPosition === "center"
          ? height / 2
          : 28;
      const lines = wrapLines(overlay, width - 80, fontBold, size);
      lines.forEach((line, lIdx) => {
        p.drawText(line, {
          x: 40,
          y: posY - lIdx * (size + 4),
          size,
          font: fontBold,
          color: rgb(cr, cg, cb),
        });
      });
    }
  }

  // Embed Image onto chosen page
  if (params.embedImageDataUrl) {
    const embedded = await embedAnyImage(doc, params.embedImageDataUrl);
    if (embedded) {
      const targetIdx = Math.min(
        pages.length - 1,
        Math.max(0, (params.embedImagePageNumber || 1) - 1)
      );
      const p = pages[targetIdx];
      const { width, height } = p.getSize();
      const maxW = Math.min(width - 80, 260);
      const scale = Math.min(maxW / embedded.width, 200 / embedded.height);
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      p.drawImage(embedded, {
        x: width - drawW - 36,
        y: Math.max(36, height - drawH - 54),
        width: drawW,
        height: drawH,
      });
    }
  }

  return doc.save();
}

export async function exportTextAsPdf(title: string, content: string, accentHex = "#FFB020") {
  const bytes = await createStyledPdfBytes({
    title,
    subtitle: "Exported from Blaze by Aura",
    sections: [
      {
        id: "main",
        heading: "Blaze Notes & Strategy",
        body: content,
        bullets: [],
      },
    ],
    accentHex,
  });
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 42) || "blaze-export";
  downloadBytes(bytes, `${slug}.pdf`, "application/pdf");
}

export async function analyzeSevenAnswers(
  profile: UserProfile | null,
  vibe: VibeProfile
): Promise<VibeProfile | null> {
  try {
    const deviceId = await getDeviceId();
    const res = await fetch("/api/profile/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId,
        profile: profile || {},
        vibe: vibe || {},
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { evaluation?: VibeProfile } | null;
    return data?.evaluation || null;
  } catch {
    return null;
  }
}

export function decodeWmoWeather(code: number): { condition: string; outdoorFriendly: boolean } {
  if (code === 0) return { condition: "Clear Sky", outdoorFriendly: true };
  if (code === 1 || code === 2) return { condition: "Mostly Clear", outdoorFriendly: true };
  if (code === 3) return { condition: "Overcast", outdoorFriendly: true };
  if (code === 45 || code === 48) return { condition: "Foggy", outdoorFriendly: false };
  if (code >= 51 && code <= 57) return { condition: "Drizzle", outdoorFriendly: false };
  if (code >= 61 && code <= 67) return { condition: "Rain", outdoorFriendly: false };
  if (code >= 71 && code <= 77) return { condition: "Snow", outdoorFriendly: false };
  if (code >= 80 && code <= 82) return { condition: "Rain Showers", outdoorFriendly: false };
  if (code >= 95) return { condition: "Thunderstorm", outdoorFriendly: false };
  return { condition: "Mild Conditions", outdoorFriendly: true };
}

export async function fetchLiveWeather(
  lat: number,
  lon: number,
  locationLabel?: string
): Promise<WeatherSnapshot> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Weather service unavailable right now.");
  const data = (await res.json()) as {
    current?: {
      temperature_2m?: number;
      apparent_temperature?: number;
      precipitation?: number;
      weather_code?: number;
      wind_speed_10m?: number;
      is_day?: number;
    };
  };
  const cur = data.current || {};
  const tempC = Number(cur.temperature_2m ?? 22);
  const feelsLikeC = Number(cur.apparent_temperature ?? tempC);
  const code = Number(cur.weather_code ?? 0);
  const windKmh = Math.round(Number(cur.wind_speed_10m ?? 8));
  const precip = Number(cur.precipitation ?? 0);
  const decoded = decodeWmoWeather(code);
  const outdoorFriendly =
    decoded.outdoorFriendly && precip < 0.8 && windKmh < 38 && tempC > -2 && tempC < 38;

  return {
    locationName: locationLabel || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
    tempC: Math.round(tempC * 10) / 10,
    feelsLikeC: Math.round(feelsLikeC * 10) / 10,
    condition: decoded.condition,
    weatherCode: code,
    windKmh,
    isDay: cur.is_day !== 0,
    precipitationMm: precip,
    outdoorFriendly,
    fetchedAt: new Date().toISOString(),
  };
}

export async function searchWeatherCity(cityQuery: string): Promise<WeatherSnapshot> {
  const q = cityQuery.trim();
  if (!q) throw new Error("Enter a city name.");
  const geoRes = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=en&format=json`
  );
  if (!geoRes.ok) throw new Error("Could not look up that city.");
  const geo = (await geoRes.json()) as {
    results?: Array<{ name: string; country?: string; admin1?: string; latitude: number; longitude: number }>;
  };
  const hit = geo.results?.[0];
  if (!hit) throw new Error(`No city matched "${q}".`);
  const label = [hit.name, hit.admin1 || hit.country].filter(Boolean).join(", ");
  return fetchLiveWeather(hit.latitude, hit.longitude, label);
}

export async function generateDailyRoutine(params: {
  profile: UserProfile | null;
  vibe: VibeProfile;
  weather: WeatherSnapshot | null;
  lifeCheckIn: LifeCheckIn;
  goals: GoalItem[];
  sprintTasks: SprintTask[];
  lang: LangCode;
}): Promise<DailyRoutinePlan> {
  const deviceId = await getDeviceId();
  const res = await fetch("/api/routine/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      deviceId,
      ...params,
    }),
  });
  const data = (await res.json().catch(() => null)) as { plan?: DailyRoutinePlan; error?: string } | null;
  if (!res.ok || !data?.plan) {
    throw new Error(data?.error || "Could not generate routine right now.");
  }
  return data.plan;
}

export function buildCompactRoutineContext(
  life: LifeCheckIn,
  weather: WeatherSnapshot | null,
  plan: DailyRoutinePlan | null
): string {
  const parts: string[] = [];
  if (weather) {
    parts.push(`Weather in ${weather.locationName}: ${Math.round(weather.tempC)}°C (${weather.condition}, ${weather.outdoorFriendly ? "outdoor-ready" : "indoor-recommended"})`);
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  if (life.updatedAt && life.updatedAt.slice(0, 10) === todayStr) {
    parts.push(`User logged today: Activity ${life.activityLevel}, Sleep ${life.sleepHours}h, Energy ${life.energyLevel}/10, Training ${life.trainingMins}m, Water ${life.waterLiters}L`);
  }
  if (plan?.todaySessionTitle) {
    parts.push(`Today's Session: ${plan.todaySessionTitle} (${plan.readinessScore}% readiness)`);
  }
  return parts.join(" | ").slice(0, 440);
}

export interface PhotoEditRegion {
  label: string;
  box: [number, number, number, number]; // [ymin, xmin, ymax, xmax] 0..1000
  sourceHexHint?: string;
  targetHex: string;
  strength: number;
  preserveSkin: boolean;
  desaturateTarget?: boolean;
  lightnessShift?: number;
}

export interface PhotoEditPlan {
  summary: string;
  regionEdits: PhotoEditRegion[];
  globalFilter: {
    brightnessPct: number;
    contrastPct: number;
    saturatePct: number;
    sepiaPct: number;
    vignette: number;
  };
  captionText?: string;
}

export function detectChatMediaAction(
  prompt: string,
  hasImageAvailable: boolean
): "photo-edit" | "image-create" | null {
  const q = prompt.trim().toLowerCase();
  if (!q) return null;

  const isAnalysisQuestion =
    /^(what|why|how|which|who|where|when|is|are|does|do|can|could|describe|explain|analyze|analyse|research|identify|inspect|read|check|tell me)\b/i.test(
      q
    ) || /\b(what color|research|analyze|analyse|identify)\b/i.test(q);

  const isEditVerb =
    /\b(edit|change|turn|recolor|shift|swap|replace|tint|brighten|darken|blur|saturate|monochrome|black and white|b&w|bw|grayscale|vintage|retro|sepia|vignette|filter|remix|add text|caption)\b/i.test(
      q
    ) || /\bmake\s+(?:the|this|that|my|their|his|her|it)\b/i.test(q);
  const mentionsVisualSubject =
    /\b(image|photo|picture|pic|dress|dresses|shirt|outfit|clothes|clothing|suit|jacket|hair|background|sky|color|colours|colors|tint|it|this|that)\b/i.test(
      q
    );

  if (hasImageAvailable && isEditVerb && mentionsVisualSubject && !isAnalysisQuestion) {
    return "photo-edit";
  }

  const wantsImageCreation =
    /\b(create|generate|draw|make|design|render|paint|sketch|illustrate)\s+(?:me\s+)?(?:an?|the|some)?\s*(?:new\s+|cool\s+|custom\s+|dark\s+|minimal\s+|real\s+|realistic\s+)?(image|photo|picture|pic|artwork|poster|logo|emblem|banner|wallpaper|avatar|portrait|diagram|graphic|illustration)\b/i.test(
      q
    ) || /^(generate|create|draw)\s+(image|picture|photo|artwork|poster|logo)\b/i.test(q);

  if (wantsImageCreation) {
    return "image-create";
  }

  return null;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

function parseHexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function isLikelySkinTone(r: number, g: number, b: number): boolean {
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return r > 75 && g > 40 && b > 20 && r > g && r > b && Math.abs(r - g) > 12 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173;
}

export async function applyPhotoEditPlan(
  imageDataUrl: string,
  plan: PhotoEditPlan
): Promise<{ pngDataUrl: string; width: number; height: number }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not load photo for editing."));
    el.src = imageDataUrl;
  });

  const maxSide = 1200;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 900, img.naturalHeight || 900));
  const w = Math.max(120, Math.round((img.naturalWidth || 900) * scale));
  const h = Math.max(120, Math.round((img.naturalHeight || 900) * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");

  const gf = plan.globalFilter || {
    brightnessPct: 100,
    contrastPct: 100,
    saturatePct: 100,
    sepiaPct: 0,
    vignette: 0,
  };
  ctx.filter = `brightness(${gf.brightnessPct}%) contrast(${gf.contrastPct}%) saturate(${gf.saturatePct}%) sepia(${gf.sepiaPct}%)`;
  ctx.drawImage(img, 0, 0, w, h);
  ctx.filter = "none";

  if (Array.isArray(plan.regionEdits) && plan.regionEdits.length > 0) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    for (const region of plan.regionEdits) {
      const targetRgb = parseHexToRgb(region.targetHex);
      if (!targetRgb) continue;
      const [targetH, targetS] = rgbToHsl(targetRgb[0], targetRgb[1], targetRgb[2]);
      const sourceRgb = region.sourceHexHint ? parseHexToRgb(region.sourceHexHint) : null;
      const sourceHsl = sourceRgb ? rgbToHsl(sourceRgb[0], sourceRgb[1], sourceRgb[2]) : null;
      const sourceWasNeutral = sourceHsl ? sourceHsl[1] < 0.18 : false;

      const [yminN, xminN, ymaxN, xmaxN] = region.box;
      const y0 = Math.max(0, Math.floor((yminN / 1000) * h));
      const x0 = Math.max(0, Math.floor((xminN / 1000) * w));
      const y1 = Math.min(h - 1, Math.ceil((ymaxN / 1000) * h));
      const x1 = Math.min(w - 1, Math.ceil((xmaxN / 1000) * w));
      const boxW = Math.max(1, x1 - x0);
      const boxH = Math.max(1, y1 - y0);
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;

      for (let py = y0; py <= y1; py++) {
        const ny = (py - cy) / (boxH * 0.5);
        for (let px = x0; px <= x1; px++) {
          const nx = (px - cx) / (boxW * 0.5);
          // Elliptical soft feathering inside bounding box
          const distSq = nx * nx + ny * ny;
          if (distSq > 1.18) continue;
          const feather = distSq <= 0.65 ? 1 : Math.max(0, 1 - (distSq - 0.65) / 0.53);

          const idx = (py * w + px) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          if (region.preserveSkin && isLikelySkinTone(r, g, b) && !sourceHsl) {
            continue;
          }
          if (region.preserveSkin && sourceHsl && isLikelySkinTone(r, g, b)) {
            const [pixH] = rgbToHsl(r, g, b);
            const hueDistToSource = Math.min(Math.abs(pixH - sourceHsl[0]), 1 - Math.abs(pixH - sourceHsl[0]));
            if (hueDistToSource > 0.08) continue;
          }

          const [hOld, sOld, lOld] = rgbToHsl(r, g, b);

          let matchWeight = 1;
          if (sourceHsl) {
            if (sourceWasNeutral) {
              const lDist = Math.abs(lOld - sourceHsl[2]);
              matchWeight = sOld < 0.34 && lDist < 0.42 ? 1 - lDist * 0.75 : 0.08;
            } else {
              const hDiff = Math.min(Math.abs(hOld - sourceHsl[0]), 1 - Math.abs(hOld - sourceHsl[0]));
              if (hDiff > 0.16 && sOld > 0.18) {
                matchWeight = 0.05;
              } else {
                matchWeight = Math.max(0.18, 1 - hDiff * 4.2);
              }
            }
          } else {
            // Without source hint, focus on non-skin pixels with moderate luminance
            if (lOld < 0.06 || lOld > 0.94) matchWeight = 0.28;
          }

          const alpha = Math.min(1, feather * matchWeight * region.strength);
          if (alpha <= 0.03) continue;

          const newS = region.desaturateTarget
            ? sOld * 0.18
            : Math.max(0.24, Math.min(0.92, sOld * 0.45 + targetS * 0.62));
          const shift = region.lightnessShift ?? 0;
          const newL = Math.max(0.05, Math.min(0.95, lOld + shift * 0.45));
          const [nr, ng, nb] = hslToRgb(targetH, newS, newL);

          data[idx] = Math.round(r * (1 - alpha) + nr * alpha);
          data[idx + 1] = Math.round(g * (1 - alpha) + ng * alpha);
          data[idx + 2] = Math.round(b * (1 - alpha) + nb * alpha);
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  if (gf.vignette > 0.02) {
    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.68, gf.vignette)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  if (plan.captionText?.trim()) {
    const fontPx = Math.max(20, Math.round(w * 0.045));
    ctx.save();
    ctx.font = `800 ${fontPx}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,0.8)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(plan.captionText.trim(), w / 2, h - fontPx * 1.4, w - 48);
    ctx.restore();
  }

  return {
    pngDataUrl: canvas.toDataURL("image/png"),
    width: w,
    height: h,
  };
}

export async function editPhotoWithBlaze(params: {
  prompt: string;
  baseImage: { mimeType: string; dataUrl: string; name?: string };
  proReceiptToken?: string;
}): Promise<{ summary: string; pngDataUrl: string; width: number; height: number }> {
  const deviceId = await getDeviceId();
  const idToken = (await auth.currentUser?.getIdToken().catch(() => "")) || "";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  if (params.proReceiptToken) headers["x-blaze-pro-receipt"] = params.proReceiptToken;

  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 50000);
  try {
    const res = await fetch("/api/media/photo-edit", {
      method: "POST",
      signal: ctrl.signal,
      headers,
      body: JSON.stringify({
        deviceId,
        prompt: params.prompt,
        baseImage: params.baseImage,
      }),
    });
    const data = (await res.json().catch(() => null)) as {
      editedImageDataUrl?: string;
      summary?: string;
      plan?: PhotoEditPlan;
      error?: string;
    } | null;

    if (!res.ok || (!data?.editedImageDataUrl && !data?.plan)) {
      throw new Error(data?.error || "Could not edit image right now.");
    }

    if (data.editedImageDataUrl) {
      const normalized = await normalizeRasterToPng(data.editedImageDataUrl);
      return {
        summary: data.summary || `Applied photo edit: "${params.prompt.slice(0, 120)}".`,
        pngDataUrl: normalized.pngDataUrl,
        width: normalized.width,
        height: normalized.height,
      };
    }

    const rendered = await applyPhotoEditPlan(params.baseImage.dataUrl, data.plan!);
    return {
      summary: data.plan!.summary,
      pngDataUrl: rendered.pngDataUrl,
      width: rendered.width,
      height: rendered.height,
    };
  } finally {
    window.clearTimeout(timer);
  }
}


