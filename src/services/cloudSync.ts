import type { User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { OperationType, auth, db, enableNetwork, handleFirestoreError } from "../firebase";
import type {
  ChatMessage,
  Conversation,
  GoalItem,
  LangCode,
  SprintTask,
  ThemeId,
  UserProfile,
  VibeProfile,
} from "../types";

export const ADMIN_EMAIL = "hairunisha29@gmail.com";

export function isAdminUser(email?: string | null): boolean {
  return typeof email === "string" && email.trim().toLowerCase() === ADMIN_EMAIL;
}

export interface CloudWorkspacePayload {
  themeId: ThemeId;
  lang: LangCode;
  soundEnabled: boolean;
  profile: UserProfile | null;
  vibe: VibeProfile;
  goals: GoalItem[];
  sprintTasks: SprintTask[];
  loungeMessages: ChatMessage[];
  convs: Conversation[];
  hasCloudProfile: boolean;
  isPro: boolean;
  subscriptionStatus: string;
}

const VALID_THEMES = new Set<ThemeId>(["gold", "fire", "ocean", "void"]);
const VALID_LANGS = new Set<LangCode>(["en", "es", "fr", "pt"]);

const cleanText = (v: unknown, max: number): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

const sanitizeProfileMap = (p: UserProfile | null | undefined): Record<string, string> => {
  if (!p) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(p).slice(0, 14)) {
    if (typeof v === "string" && v.trim()) {
      out[k.slice(0, 32)] = v.trim().slice(0, 180);
    }
  }
  return out;
};

const VALID_VIBE_KEYS = new Set([
  "edgeLevel",
  "ballKnowledge",
  "nicheLevel",
  "songs",
  "shows",
  "worthNotes",
  "notes",
  "communicationStyle",
  "lifeFacts",
  "recentInterests",
  "chatMemorySummary",
  "worthScore",
  "levelLabel",
  "worthinessVerdict",
  "pushDuration",
  "pushIntensity",
  "dailyStandard",
  "strengths",
  "blindSpots",
  "lastAnalyzedAt",
]);

const sanitizeVibeMap = (v: VibeProfile | null | undefined): Record<string, string | number> => {
  if (!v) return {};
  const out: Record<string, string | number> = {};
  for (const [k, val] of Object.entries(v)) {
    if (!VALID_VIBE_KEYS.has(k)) continue;
    if (Object.keys(out).length >= 20) break;
    if (typeof val === "number" && Number.isFinite(val)) {
      out[k] = Math.max(0, Math.min(100, Math.round(val)));
    } else if (typeof val === "string" && val.trim()) {
      out[k] = val.trim().slice(0, 280);
    }
  }
  return out;
};

const sanitizeMessages = (msgs: ChatMessage[], maxMsgs = 120): Array<Record<string, unknown>> =>
  msgs.slice(-maxMsgs).map((m) => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: cleanText(m.content, 6000),
    ts: cleanText(m.ts, 40) || new Date().toISOString(),
    ...(m.err ? { err: true } : {}),
    ...(m.agentMode === "thespian5" || m.agentMode === "grape" ? { agentMode: m.agentMode } : {}),
    ...(Array.isArray(m.sources) && m.sources.length > 0
      ? {
          sources: m.sources.slice(0, 4).map((s) => ({
            title: cleanText(s.title, 90),
            uri: cleanText(s.uri, 400),
          })),
        }
      : {}),
    ...(Array.isArray(m.attachments) && m.attachments.length > 0
      ? {
          attachments: m.attachments.slice(0, 3).map((a) => ({
            id: cleanText(a.id, 64),
            kind: a.kind === "pdf" ? "pdf" : "image",
            name: cleanText(a.name, 120) || (a.kind === "pdf" ? "document.pdf" : "image.png"),
            mimeType: cleanText(a.mimeType, 60) || "application/octet-stream",
            dataUrl: "",
            ...(typeof a.sizeBytes === "number" ? { sizeBytes: Math.max(0, Math.round(a.sizeBytes)) } : {}),
          })),
        }
      : {}),
  }));

const sanitizeGoals = (goals: GoalItem[]): Array<Record<string, unknown>> =>
  goals.slice(0, 25).map((g) => ({
    id: cleanText(g.id, 64),
    title: cleanText(g.title, 140),
    target: cleanText(g.target, 100),
    deadline: cleanText(g.deadline, 60),
    category: g.category,
    createdAt: cleanText(g.createdAt, 40),
    milestones: (g.milestones || []).slice(0, 20).map((ms) => ({
      id: cleanText(ms.id, 64),
      text: cleanText(ms.text, 160),
      done: Boolean(ms.done),
    })),
  }));

const sanitizeSprint = (tasks: SprintTask[]): Array<Record<string, unknown>> =>
  tasks.slice(0, 60).map((t) => ({
    id: cleanText(t.id, 64),
    text: cleanText(t.text, 180),
    done: Boolean(t.done),
    ...(t.source ? { source: cleanText(t.source, 40) } : {}),
    createdAt: cleanText(t.createdAt, 40),
  }));

const seededUsers = new Set<string>();

export function clearSeededUser(uid?: string): void {
  if (uid) {
    seededUsers.delete(uid);
  } else {
    seededUsers.clear();
  }
}

async function ensureUserDocReadyForWrite(uid: string): Promise<boolean> {
  if (!uid) return false;
  if (seededUsers.has(uid)) return true;
  if (auth.currentUser && auth.currentUser.uid === uid) {
    try {
      await ensureCloudUserDoc(auth.currentUser, {
        themeId: "gold",
        lang: "en",
        soundEnabled: true,
        profile: null,
        vibe: {},
        goals: [],
        sprintTasks: [],
        loungeMessages: [],
      });
      return seededUsers.has(uid);
    } catch {
      return false;
    }
  }
  return false;
}

function isTransientOfflineError(err: unknown): boolean {
  const code = (err as { code?: string })?.code || "";
  const msg = err instanceof Error ? err.message : String(err);
  return (
    code === "unavailable" ||
    msg.includes("the client is offline") ||
    msg.includes("Could not reach Cloud Firestore")
  );
}

async function withOfflineRetry<T>(op: () => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await op();
    } catch (err) {
      lastErr = err;
      if (!isTransientOfflineError(err) || attempt === 2) {
        throw err;
      }
      await enableNetwork(db).catch(() => {});
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export async function ensureCloudUserDoc(
  user: User,
  localSeed: {
    themeId: ThemeId;
    lang: LangCode;
    soundEnabled: boolean;
    profile: UserProfile | null;
    vibe: VibeProfile;
    goals: GoalItem[];
    sprintTasks: SprintTask[];
    loungeMessages: ChatMessage[];
  }
): Promise<boolean> {
  const path = `users/${user.uid}`;
  const ref = doc(db, "users", user.uid);
  try {
    const snap = await withOfflineRetry(() => getDoc(ref));
    if (snap.exists()) {
      seededUsers.add(user.uid);
      return true;
    }
    const emailStr = cleanText(user.email, 160);
    await withOfflineRetry(() =>
      setDoc(ref, {
        uid: user.uid,
        displayName: cleanText(user.displayName, 120) || "Aura Member",
        email: emailStr,
        gmail: emailStr,
        photoURL: cleanText(user.photoURL, 400),
        themeId: VALID_THEMES.has(localSeed.themeId) ? localSeed.themeId : "gold",
        lang: VALID_LANGS.has(localSeed.lang) ? localSeed.lang : "en",
        soundEnabled: Boolean(localSeed.soundEnabled),
        isPro: false,
        subscriptionStatus: "Free Tier",
        lastActivity: "Signed in via Google",
        activityCount: 1,
        profile: sanitizeProfileMap(localSeed.profile),
        vibe: sanitizeVibeMap(localSeed.vibe),
        goals: sanitizeGoals(localSeed.goals),
        sprintTasks: sanitizeSprint(localSeed.sprintTasks),
        loungeMessages: sanitizeMessages(localSeed.loungeMessages, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    seededUsers.add(user.uid);
    return false;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudWorkspace(
  user: User,
  localSeed: {
    themeId: ThemeId;
    lang: LangCode;
    soundEnabled: boolean;
    profile: UserProfile | null;
    vibe: VibeProfile;
    goals: GoalItem[];
    sprintTasks: SprintTask[];
    loungeMessages: ChatMessage[];
    convs: Conversation[];
  }
): Promise<CloudWorkspacePayload> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, "users", user.uid);

  const existed = await ensureCloudUserDoc(user, localSeed);

  let userData: Record<string, unknown> | null = null;
  try {
    const snap = await withOfflineRetry(() => getDoc(userRef));
    userData = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  // If this is a brand-new cloud user, push any local conversations safely
  if (!existed && localSeed.convs.length > 0) {
    for (const c of localSeed.convs.slice(0, 25)) {
      await saveCloudConversation(user.uid, c, true);
    }
  }

  const convsPath = `users/${user.uid}/conversations`;
  let convs: Conversation[] = [];
  try {
    const q = query(
      collection(db, "users", user.uid, "conversations"),
      where("ownerId", "==", user.uid),
      limit(100)
    );
    const snap = await withOfflineRetry(() => getDocs(q));
    convs = snap.docs
      .map((d: { id: string; data: () => unknown }) => {
        const raw = d.data() as Record<string, unknown>;
        const updatedIso =
          typeof (raw.updatedAt as { toDate?: () => Date })?.toDate === "function"
            ? (raw.updatedAt as { toDate: () => Date }).toDate().toISOString()
            : new Date().toISOString();
        const createdIso =
          typeof (raw.createdAt as { toDate?: () => Date })?.toDate === "function"
            ? (raw.createdAt as { toDate: () => Date }).toDate().toISOString()
            : updatedIso;
        return {
          id: d.id,
          title: typeof raw.title === "string" ? raw.title : "Session",
          pinned: Boolean(raw.pinned),
          messages: Array.isArray(raw.messages) ? (raw.messages as ChatMessage[]) : [],
          createdAt: createdIso,
          updatedAt: updatedIso,
        };
      })
      .sort((a: Conversation, b: Conversation) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, convsPath);
  }

  const rawProfile =
    userData?.profile && typeof userData.profile === "object"
      ? (userData.profile as UserProfile)
      : {};
  const hasProfileKeys = Object.keys(rawProfile).length > 0;

  return {
    themeId: VALID_THEMES.has(userData?.themeId as ThemeId)
      ? (userData?.themeId as ThemeId)
      : localSeed.themeId,
    lang: VALID_LANGS.has(userData?.lang as LangCode)
      ? (userData?.lang as LangCode)
      : localSeed.lang,
    soundEnabled:
      typeof userData?.soundEnabled === "boolean"
        ? userData.soundEnabled
        : localSeed.soundEnabled,
    profile: hasProfileKeys ? rawProfile : existed ? null : localSeed.profile,
    vibe:
      userData?.vibe && typeof userData.vibe === "object"
        ? (userData.vibe as VibeProfile)
        : existed
        ? {}
        : localSeed.vibe,
    goals: Array.isArray(userData?.goals)
      ? (userData.goals as GoalItem[])
      : existed
      ? []
      : localSeed.goals,
    sprintTasks: Array.isArray(userData?.sprintTasks)
      ? (userData.sprintTasks as SprintTask[])
      : existed
      ? []
      : localSeed.sprintTasks,
    loungeMessages: Array.isArray(userData?.loungeMessages)
      ? (userData.loungeMessages as ChatMessage[])
      : existed
      ? []
      : localSeed.loungeMessages,
    convs: convs.length > 0 || existed ? convs : localSeed.convs,
    hasCloudProfile: hasProfileKeys,
    isPro: Boolean(userData?.isPro),
    subscriptionStatus: typeof userData?.subscriptionStatus === "string" ? userData.subscriptionStatus : "Free Tier",
  };
}

export async function updateCloudUserFields(
  uid: string,
  patch: Partial<{
    displayName: string;
    photoURL: string;
    themeId: ThemeId;
    lang: LangCode;
    soundEnabled: boolean;
    profile: UserProfile | null;
    vibe: VibeProfile;
    goals: GoalItem[];
    sprintTasks: SprintTask[];
    loungeMessages: ChatMessage[];
    lastActivity: string;
    incrementActivity: boolean;
  }>
): Promise<void> {
  if (!(await ensureUserDocReadyForWrite(uid))) return;
  const path = `users/${uid}`;
  const ref = doc(db, "users", uid);
  const body: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (typeof patch.displayName === "string" && patch.displayName.trim()) {
    body.displayName = cleanText(patch.displayName, 120);
  }
  if (typeof patch.photoURL === "string") body.photoURL = cleanText(patch.photoURL, 400);
  if (patch.themeId && VALID_THEMES.has(patch.themeId)) body.themeId = patch.themeId;
  if (patch.lang && VALID_LANGS.has(patch.lang)) body.lang = patch.lang;
  if (typeof patch.soundEnabled === "boolean") body.soundEnabled = patch.soundEnabled;
  if (typeof patch.lastActivity === "string" && patch.lastActivity.trim()) {
    body.lastActivity = cleanText(patch.lastActivity, 180);
  }
  if (patch.incrementActivity) body.activityCount = increment(1);
  if ("profile" in patch) body.profile = sanitizeProfileMap(patch.profile);
  if (patch.vibe) body.vibe = sanitizeVibeMap(patch.vibe);
  if (patch.goals) body.goals = sanitizeGoals(patch.goals);
  if (patch.sprintTasks) body.sprintTasks = sanitizeSprint(patch.sprintTasks);
  if (patch.loungeMessages) body.loungeMessages = sanitizeMessages(patch.loungeMessages, 40);

  try {
    await withOfflineRetry(() => updateDoc(ref, body));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export type PaymentMethod =
  | "stripe_link"
  | "paypal"
  | "upi"
  | "cashapp"
  | "bank_transfer";

export interface BillingConfig {
  stripePaymentLink: string;
  paypalLink: string;
  upiId: string;
  cashAppTag: string;
  bankInstructions: string;
}

export interface PaymentRequestRecord {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  amountUsd: number;
  method: PaymentMethod;
  reference: string;
  note?: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: string;
  createdAtIso: string;
}

const VALID_METHODS = new Set<PaymentMethod>([
  "stripe_link",
  "paypal",
  "upi",
  "cashapp",
  "bank_transfer",
]);

function mapPaymentDoc(id: string, raw: Record<string, unknown>): PaymentRequestRecord {
  const ts = raw.createdAt as { toDate?: () => Date } | undefined;
  return {
    id,
    uid: cleanText(raw.uid, 128),
    email: cleanText(raw.email, 160),
    displayName: cleanText(raw.displayName, 120) || "Member",
    amountUsd: Number(raw.amountUsd || 20),
    method: VALID_METHODS.has(raw.method as PaymentMethod)
      ? (raw.method as PaymentMethod)
      : "stripe_link",
    reference: cleanText(raw.reference, 160),
    note: typeof raw.note === "string" ? cleanText(raw.note, 240) : undefined,
    status:
      raw.status === "approved" || raw.status === "rejected"
        ? raw.status
        : "pending",
    reviewedBy:
      typeof raw.reviewedBy === "string" ? cleanText(raw.reviewedBy, 160) : undefined,
    createdAtIso:
      typeof ts?.toDate === "function" ? ts.toDate().toISOString() : new Date().toISOString(),
  };
}

export async function fetchBillingConfig(): Promise<BillingConfig> {
  try {
    const snap = await getDoc(doc(db, "appConfig", "billing"));
    if (!snap.exists()) {
      return {
        stripePaymentLink: "",
        paypalLink: "",
        upiId: "",
        cashAppTag: "",
        bankInstructions: "",
      };
    }
    const raw = snap.data() as Record<string, unknown>;
    return {
      stripePaymentLink: cleanText(raw.stripePaymentLink, 400),
      paypalLink: cleanText(raw.paypalLink, 240),
      upiId: cleanText(raw.upiId, 120),
      cashAppTag: cleanText(raw.cashAppTag, 80),
      bankInstructions: cleanText(raw.bankInstructions, 400),
    };
  } catch {
    return {
      stripePaymentLink: "",
      paypalLink: "",
      upiId: "",
      cashAppTag: "",
      bankInstructions: "",
    };
  }
}

export async function saveBillingConfig(
  adminUser: User,
  cfg: BillingConfig
): Promise<void> {
  const ref = doc(db, "appConfig", "billing");
  const path = "appConfig/billing";
  const body = {
    stripePaymentLink: cleanText(cfg.stripePaymentLink, 400),
    paypalLink: cleanText(cfg.paypalLink, 240),
    upiId: cleanText(cfg.upiId, 120),
    cashAppTag: cleanText(cfg.cashAppTag, 80),
    bankInstructions: cleanText(cfg.bankInstructions, 400),
    updatedBy: cleanText(adminUser.email, 160) || ADMIN_EMAIL,
    updatedAt: serverTimestamp(),
  };
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, body);
    } else {
      await updateDoc(ref, body);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitPaymentRequest(params: {
  user: User;
  method: PaymentMethod;
  reference: string;
  note?: string;
}): Promise<void> {
  const email = cleanText(params.user.email, 160).toLowerCase();
  const refCode = cleanText(params.reference, 160);
  if (!params.user.emailVerified || !email) {
    throw new Error("Verify your Google account before submitting payment.");
  }
  if (refCode.length < 4) {
    throw new Error("Enter your real Transaction ID or Payment Reference (at least 4 characters).");
  }
  const reqId = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `paymentRequests/${reqId}`;
  const body: Record<string, unknown> = {
    uid: params.user.uid,
    email,
    displayName: cleanText(params.user.displayName, 120) || email.split("@")[0] || "Member",
    amountUsd: 20,
    method: VALID_METHODS.has(params.method) ? params.method : "stripe_link",
    reference: refCode,
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const cleanNote = cleanText(params.note, 240);
  if (cleanNote) body.note = cleanNote;

  try {
    await setDoc(doc(db, "paymentRequests", reqId), body);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchMyPaymentRequests(uid: string): Promise<PaymentRequestRecord[]> {
  if (!uid) return [];
  try {
    const q = query(
      collection(db, "paymentRequests"),
      where("uid", "==", uid),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPaymentDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
  } catch {
    return [];
  }
}

export async function fetchAllPaymentRequests(): Promise<PaymentRequestRecord[]> {
  try {
    const q = query(collection(db, "paymentRequests"), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPaymentDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "paymentRequests");
    return [];
  }
}

export async function reviewPaymentRequest(params: {
  reqId: string;
  targetUid: string;
  approve: boolean;
  adminUser: User;
}): Promise<void> {
  const reqRef = doc(db, "paymentRequests", params.reqId);
  const reqPath = `paymentRequests/${params.reqId}`;
  try {
    await updateDoc(reqRef, {
      status: params.approve ? "approved" : "rejected",
      reviewedBy: cleanText(params.adminUser.email, 160) || ADMIN_EMAIL,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, reqPath);
  }

  if (params.approve) {
    await adminTogglePro(params.targetUid, true, "Pro Access ($20/mo) · Verified");
  }
}

export async function saveCloudConversation(
  uid: string,
  conv: Conversation,
  forceCreate = false
): Promise<void> {
  if (!(await ensureUserDocReadyForWrite(uid))) return;
  const safeId = conv.id.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 128);
  const path = `users/${uid}/conversations/${safeId}`;
  const ref = doc(db, "users", uid, "conversations", safeId);

  try {
    let existsNow = false;
    if (!forceCreate) {
      const snap = await withOfflineRetry(() => getDoc(ref)).catch(() => null);
      existsNow = Boolean(snap?.exists());
    }
    if (!existsNow) {
      await withOfflineRetry(() =>
        setDoc(ref, {
          ownerId: uid,
          title: cleanText(conv.title, 120) || "Session",
          pinned: Boolean(conv.pinned),
          messages: sanitizeMessages(conv.messages, 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await withOfflineRetry(() =>
        updateDoc(ref, {
          title: cleanText(conv.title, 120) || "Session",
          pinned: Boolean(conv.pinned),
          messages: sanitizeMessages(conv.messages, 120),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudConversationMeta(
  uid: string,
  convId: string,
  patch: { title?: string; pinned?: boolean }
): Promise<void> {
  if (!(await ensureUserDocReadyForWrite(uid))) return;
  const safeId = convId.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 128);
  const path = `users/${uid}/conversations/${safeId}`;
  const ref = doc(db, "users", uid, "conversations", safeId);
  const body: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (typeof patch.title === "string" && patch.title.trim()) {
    body.title = cleanText(patch.title, 120);
  }
  if (typeof patch.pinned === "boolean") {
    body.pinned = patch.pinned;
  }
  try {
    const snap = await withOfflineRetry(() => getDoc(ref)).catch(() => null);
    if (!snap?.exists()) {
      await withOfflineRetry(() =>
        setDoc(ref, {
          ownerId: uid,
          title: typeof patch.title === "string" && patch.title.trim() ? cleanText(patch.title, 120) : "New Session",
          pinned: Boolean(patch.pinned),
          messages: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await withOfflineRetry(() => updateDoc(ref, body));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudConversation(uid: string, convId: string): Promise<void> {
  if (!(await ensureUserDocReadyForWrite(uid))) return;
  const safeId = convId.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 128);
  const path = `users/${uid}/conversations/${safeId}`;
  try {
    await withOfflineRetry(() => deleteDoc(doc(db, "users", uid, "conversations", safeId)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface AdminEntry {
  id: string;
  uid?: string;
  email: string;
  displayName: string;
  status: "owner" | "active" | "pending";
}

export async function sha256Hex(input: string): Promise<string> {
  const normalized = input.trim().toLowerCase();
  const data = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function resolveAdminAccess(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isAdminUser(user.email)) return true;

  try {
    const adminSnap = await getDoc(doc(db, "admins", user.uid));
    if (adminSnap.exists()) return true;
  } catch {
    // ignore and check invite hash
  }

  if (!user.email) return false;
  try {
    const emailLower = user.email.trim().toLowerCase();
    const inviteId = await sha256Hex(emailLower);
    const inviteSnap = await getDoc(doc(db, "adminInvites", inviteId));
    if (inviteSnap.exists()) {
      const invData = inviteSnap.data() as Record<string, unknown>;
      await setDoc(doc(db, "admins", user.uid), {
        uid: user.uid,
        email: emailLower.slice(0, 160),
        displayName: cleanText(user.displayName, 120) || emailLower.split("@")[0] || "Admin",
        role: "admin",
        addedBy: cleanText(invData.addedBy, 128) || user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    }
  } catch {
    // non-admin or offline
  }

  return false;
}

export async function fetchAllCloudUsers(): Promise<Array<Record<string, unknown>>> {
  try {
    const q = query(collection(db, "users"), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "users");
    return [];
  }
}

export async function fetchAdminRoster(): Promise<AdminEntry[]> {
  const list: AdminEntry[] = [
    {
      id: "master-owner",
      email: ADMIN_EMAIL,
      displayName: "Master Owner",
      status: "owner",
    },
  ];
  const seenEmails = new Set<string>([ADMIN_EMAIL]);

  try {
    const adminsSnap = await getDocs(query(collection(db, "admins"), limit(50)));
    for (const d of adminsSnap.docs) {
      const data = d.data() as Record<string, unknown>;
      const email = cleanText(data.email, 160).toLowerCase();
      if (!email || seenEmails.has(email)) continue;
      seenEmails.add(email);
      list.push({
        id: d.id,
        uid: cleanText(data.uid, 128) || d.id,
        email,
        displayName: cleanText(data.displayName, 120) || email.split("@")[0] || "Admin",
        status: "active",
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "admins");
  }

  try {
    const invitesSnap = await getDocs(query(collection(db, "adminInvites"), limit(50)));
    for (const d of invitesSnap.docs) {
      const data = d.data() as Record<string, unknown>;
      const email = cleanText(data.email, 160).toLowerCase();
      if (!email || seenEmails.has(email)) continue;
      seenEmails.add(email);
      list.push({
        id: d.id,
        email,
        displayName: email.split("@")[0] || "Invited Admin",
        status: "pending",
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "adminInvites");
  }

  return list;
}

export async function addAdminAccount(params: {
  email: string;
  displayName?: string;
  targetUid?: string;
  addedByUser: User;
  knownUsers?: Array<Record<string, unknown>>;
}): Promise<void> {
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Enter a valid Gmail / email address.");
  }
  if (cleanEmail === ADMIN_EMAIL) {
    throw new Error("Master Owner already has permanent admin access.");
  }

  const inviteId = await sha256Hex(cleanEmail);
  const inviteRef = doc(db, "adminInvites", inviteId);
  const invitePath = `adminInvites/${inviteId}`;

  try {
    const invSnap = await getDoc(inviteRef);
    const invokerEmail = cleanText(params.addedByUser.email, 160) || ADMIN_EMAIL;
    if (!invSnap.exists()) {
      await setDoc(inviteRef, {
        email: cleanEmail,
        role: "admin",
        addedBy: params.addedByUser.uid,
        addedByEmail: invokerEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(inviteRef, {
        addedBy: params.addedByUser.uid,
        addedByEmail: invokerEmail,
        role: "admin",
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, invitePath);
  }

  const matchedUser = (params.knownUsers || []).find(
    (u) => String(u.email || u.gmail || "").trim().toLowerCase() === cleanEmail
  );
  const resolvedUid = cleanText(
    params.targetUid || matchedUser?.uid || matchedUser?.id,
    128
  );
  if (resolvedUid && /^[a-zA-Z0-9_-]{1,128}$/.test(resolvedUid)) {
    const adminRef = doc(db, "admins", resolvedUid);
    const adminPath = `admins/${resolvedUid}`;
    try {
      const admSnap = await getDoc(adminRef);
      const name =
        cleanText(params.displayName || matchedUser?.displayName, 120) ||
        cleanEmail.split("@")[0] ||
        "Admin";
      if (!admSnap.exists()) {
        await setDoc(adminRef, {
          uid: resolvedUid,
          email: cleanEmail,
          displayName: name,
          role: "admin",
          addedBy: params.addedByUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, adminPath);
    }
  }
}

export async function revokeAdminAccount(params: {
  email: string;
  uid?: string;
  knownUsers?: Array<Record<string, unknown>>;
}): Promise<void> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail || cleanEmail === ADMIN_EMAIL) {
    throw new Error("Master Owner cannot be removed from admin.");
  }

  const inviteId = await sha256Hex(cleanEmail);
  try {
    await deleteDoc(doc(db, "adminInvites", inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `adminInvites/${inviteId}`);
  }

  const matchedUser = (params.knownUsers || []).find(
    (u) => String(u.email || u.gmail || "").trim().toLowerCase() === cleanEmail
  );
  const resolvedUid = cleanText(params.uid || matchedUser?.uid || matchedUser?.id, 128);
  if (resolvedUid && /^[a-zA-Z0-9_-]{1,128}$/.test(resolvedUid)) {
    try {
      await deleteDoc(doc(db, "admins", resolvedUid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `admins/${resolvedUid}`);
    }
  }
}

export async function adminTogglePro(uid: string, isPro: boolean, status: string): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, "users", uid);
  try {
    await updateDoc(ref, {
      isPro,
      subscriptionStatus: cleanText(status, 60),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

