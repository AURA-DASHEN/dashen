import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  Activity,
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Coffee,
  Command,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Flame,
  Image as ImageIcon,
  Layers,
  LogIn,
  Mail,
  MessageSquare,
  PanelLeft,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { BentoSurface, RadialGaugeRing, VelocitySparkline, computeSevenDaySeries } from "./components/BentoKit";
import { BlazeFlameHero } from "./components/BlazeFlameHero";
import { FlameEqualizer, KineticSendButton } from "./components/ChatMotion";
import { CommandPalette } from "./components/CommandPalette";
import { CurvedLoop } from "./components/CurvedLoop";
import { CursorFX } from "./components/CursorFX";
import { DesktopInstallerModal } from "./components/DesktopInstallerModal";
import { DesktopWindowFrame } from "./components/DesktopWindowFrame";
import { DesktopWorkbench, type WorkbenchTab } from "./components/DesktopWorkbench";
import { FocusModal } from "./components/FocusModal";
import { LegendCarousel } from "./components/LegendCarousel";
import { LifeDashboardPane } from "./components/LifeDashboardPane";
import { LoungePane } from "./components/LoungePane";
import { MediaStudioPane, type StudioMode } from "./components/MediaStudioPane";
import { MotionBackdrop } from "./components/MotionBackdrop";
import { OfflineIndicator, PWAInstallButton } from "./components/PWAInstallUI";
import { SparkBurstCanvas, triggerSparkFromEvent } from "./components/SparkBurstCanvas";
import { SprintPane } from "./components/SprintPane";
import { Tilt3DCard } from "./components/Tilt3DCard";
import { WarRoomPane } from "./components/WarRoomPane";
import { ProCheckoutModal } from "./components/ProCheckoutModal";
import { AgentEngineModal } from "./components/AgentEngineModal";
import { FormattedAssistantReply } from "./components/FormattedAssistantReply";
import { auth, signInWithGoogle, signOutGoogle, onAuthStateChanged } from "./firebase";
import {
  ADMIN_EMAIL,
  addAdminAccount,
  adminTogglePro,
  clearSeededUser,
  deleteCloudConversation,
  fetchAdminRoster,
  fetchAllCloudUsers,
  fetchAllPaymentRequests,
  fetchBillingConfig,
  isAdminUser,
  loadCloudWorkspace,
  resolveAdminAccess,
  reviewPaymentRequest,
  revokeAdminAccount,
  saveBillingConfig,
  saveCloudConversation,
  updateCloudConversationMeta,
  updateCloudUserFields,
  type AdminEntry,
  type BillingConfig,
  type PaymentRequestRecord,
} from "./services/cloudSync";
import type { User } from "firebase/auth";
import {
  BASE_COLORS,
  BLAZE_LOGO_SRC,
  LANGS,
  QS,
  SK_C,
  SK_GOALS,
  SK_LG,
  SK_LIFE,
  SK_LIMIT_RESET,
  SK_LOUNGE,
  SK_NOTES,
  SK_P,
  SK_ROUTINE,
  SK_SOUND,
  SK_SPRINT,
  SK_TH,
  SK_VIBE,
  SK_VISITS,
  SK_WEATHER,
  SK_AGENT_MODE,
  TAGLINES,
  THEMES,
  VERSION,
  getAccentInk,
  getDailyTagline,
} from "./constants";
import { storage } from "./storage";
import type {
  AgentEngineConfig,
  AgentMode,
  ChatAttachment,
  ChatMessage,
  Conversation,
  DailyRoutinePlan,
  GoalItem,
  LangCode,
  LangStrings,
  LifeCheckIn,
  MainTab,
  ScreenMode,
  SettingsTab,
  SourceLink,
  SprintTask,
  ThemeId,
  ThemeTokens,
  UserProfile,
  VibeProfile,
  WeatherSnapshot,
} from "./types";
import {
  BlazeRateLimitError,
  analyzeSevenAnswers,
  buildCompactRoutineContext,
  buildCrossSpaceContext,
  detectChatMediaAction,
  downloadDataUrl,
  editPhotoWithBlaze,
  exportConversationMarkdown,
  exportTextAsPdf,
  fileToChatAttachment,
  fmtCountdownTo,
  fmtDate,
  fmtTime,
  generateStudioArtwork,
  playSound,
  streamBlaze,
  syncVibeFromConversation,
  uid,
} from "./utils";

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(query).matches : false
  );
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    setMatches(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

function GlobalCSS({ T }: { T: ThemeTokens }) {
  return (
    <style>{`
      ::-webkit-scrollbar{width:5px;height:5px;}
      ::-webkit-scrollbar-track{background:transparent;}
      ::-webkit-scrollbar-thumb{background:${T.border};border-radius:4px;}
      ::-webkit-scrollbar-thumb:hover{background:${T.muted};}
      input,textarea,select{font-family:inherit;caret-color:${T.p};}
      input::placeholder,textarea::placeholder{color:${T.muted};}
      button{font-family:inherit;cursor:pointer;}
      button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{
        outline:2px solid ${T.p};
        outline-offset:2px;
      }
      @keyframes blink{0%,60%,100%{opacity:.2;transform:scale(.6);}30%{opacity:1;transform:scale(1);}}
      @keyframes typingDot{0%,80%,100%{transform:scale(.55);opacity:.3;}40%{transform:scale(1);opacity:1;}}
      @keyframes flameWave{0%,100%{transform:scaleY(0.38);opacity:.55;}50%{transform:scaleY(1.12);opacity:1;}}
      @keyframes barShimmer{0%{transform:translateX(-120%);}100%{transform:translateX(220%);}}
      @keyframes auroraFloat{0%,100%{transform:translate3d(0,0,0) scale(1);}50%{transform:translate3d(28px,-18px,0) scale(1.07);}}
      @keyframes ringPulse{0%,100%{box-shadow:0 0 18px rgba(255,150,0,0.2);}50%{box-shadow:0 0 34px rgba(255,150,0,0.48);}}
      @keyframes blazeGlow{0%,100%{text-shadow:0 0 20px #FF440077,0 0 40px #FF880044;}50%{text-shadow:0 0 30px #FF6600aa,0 0 60px #FFB02066,0 0 80px #FF440033;}}
      @keyframes orbitSpin3D{0%{transform:perspective(900px) rotateX(68deg) rotateZ(0deg);}100%{transform:perspective(900px) rotateX(68deg) rotateZ(360deg);}}
      @keyframes orbitCounter3D{0%{transform:perspective(900px) rotateX(72deg) rotateY(14deg) rotateZ(360deg);}100%{transform:perspective(900px) rotateX(72deg) rotateY(14deg) rotateZ(0deg);}}
      @keyframes float3D{0%,100%{transform:translate3d(0,0,0);}50%{transform:translate3d(0,-7px,0);}}
    `}</style>
  );
}

const LEGACY_MIGRATION_KEY = "blaze-legacy-migrated-v1";
const LAST_AUTH_UID_KEY = "blaze-last-auth-uid-v1";

function scopedKey(base: string, accountUid?: string | null): string {
  return `${base}::${accountUid || "guest"}`;
}

function defaultLifeCheckIn(): LifeCheckIn {
  return {
    sleepHours: 7.5,
    nutritionScore: 7,
    nutritionNote: "",
    trainingMins: 45,
    outputBlocks: 2,
    waterLiters: 2.5,
    energyLevel: 7,
    activityLevel: "Moderate",
    focusGoal: "",
    updatedAt: "",
  };
}

function buildLocalDataUrlMap(list: Conversation[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const lc of list) {
    for (const lm of lc.messages) {
      for (const la of lm.attachments || []) {
        if (la.id && la.dataUrl) {
          map.set(la.id, la.dataUrl);
        }
      }
    }
  }
  return map;
}

function mergeCloudConvsWithDataUrls(
  cloudConvs: Conversation[],
  localDataUrls: Map<string, string>
): Conversation[] {
  return cloudConvs.map((cc) => ({
    ...cc,
    messages: cc.messages.map((cm) =>
      cm.attachments?.length
        ? {
            ...cm,
            attachments: cm.attachments.map((ca) =>
              !ca.dataUrl && ca.id && localDataUrls.has(ca.id)
                ? { ...ca, dataUrl: localDataUrls.get(ca.id)! }
                : ca
            ),
          }
        : cm
    ),
  }));
}

function clearLegacyUnscopedKeys(): void {
  const legacyKeys = [
    SK_P,
    SK_C,
    SK_GOALS,
    SK_SPRINT,
    SK_TH,
    SK_LG,
    SK_SOUND,
    SK_LOUNGE,
    SK_VIBE,
    SK_LIMIT_RESET,
    SK_LIFE,
    SK_WEATHER,
    SK_ROUTINE,
    SK_NOTES,
    SK_AGENT_MODE,
  ];
  for (const k of legacyKeys) {
    try {
      localStorage.removeItem(k);
    } catch {
      // ignore
    }
  }
}

interface ScopedLocalWorkspace {
  profile: UserProfile | null;
  convs: Conversation[];
  goals: GoalItem[];
  sprintTasks: SprintTask[];
  themeId: ThemeId;
  lang: LangCode;
  soundEnabled: boolean;
  loungeMsgs: ChatMessage[];
  vibe: VibeProfile;
  limitResetAt: number | null;
  lifeCheckIn: LifeCheckIn;
  weather: WeatherSnapshot | null;
  routine: DailyRoutinePlan | null;
  desktopNotes: string;
  agentMode: AgentMode;
  hasAnyScopedData: boolean;
}

async function readScopedLocalWorkspace(targetUid: string | null): Promise<ScopedLocalWorkspace> {
  const out: ScopedLocalWorkspace = {
    profile: null,
    convs: [],
    goals: [],
    sprintTasks: [],
    themeId: "gold",
    lang: "en",
    soundEnabled: true,
    loungeMsgs: [],
    vibe: {},
    limitResetAt: null,
    lifeCheckIn: defaultLifeCheckIn(),
    weather: null,
    routine: null,
    desktopNotes: "",
    agentMode: "grape",
    hasAnyScopedData: false,
  };

  // One-time safe legacy migration only for pure guest users before any Google account ever signed in
  try {
    if (
      targetUid === null &&
      typeof window !== "undefined" &&
      !localStorage.getItem(LEGACY_MIGRATION_KEY) &&
      !localStorage.getItem(LAST_AUTH_UID_KEY)
    ) {
      const legacyMap: Array<[string, string]> = [
        [SK_P, scopedKey(SK_P, null)],
        [SK_C, scopedKey(SK_C, null)],
        [SK_GOALS, scopedKey(SK_GOALS, null)],
        [SK_SPRINT, scopedKey(SK_SPRINT, null)],
        [SK_TH, scopedKey(SK_TH, null)],
        [SK_LG, scopedKey(SK_LG, null)],
        [SK_SOUND, scopedKey(SK_SOUND, null)],
        [SK_LOUNGE, scopedKey(SK_LOUNGE, null)],
        [SK_VIBE, scopedKey(SK_VIBE, null)],
        [SK_LIMIT_RESET, scopedKey(SK_LIMIT_RESET, null)],
        [SK_LIFE, scopedKey(SK_LIFE, null)],
        [SK_WEATHER, scopedKey(SK_WEATHER, null)],
        [SK_ROUTINE, scopedKey(SK_ROUTINE, null)],
        [SK_NOTES, scopedKey(SK_NOTES, null)],
        [SK_AGENT_MODE, scopedKey(SK_AGENT_MODE, null)],
      ];
      for (const [oldK, newK] of legacyMap) {
        const val = localStorage.getItem(oldK);
        if (val !== null && localStorage.getItem(newK) === null) {
          localStorage.setItem(newK, val);
        }
      }
      localStorage.setItem(LEGACY_MIGRATION_KEY, "done");
      clearLegacyUnscopedKeys();
    } else if (targetUid !== null && typeof window !== "undefined") {
      localStorage.setItem(LAST_AUTH_UID_KEY, targetUid);
      localStorage.setItem(LEGACY_MIGRATION_KEY, "done");
      clearLegacyUnscopedKeys();
    }
  } catch {
    // ignore storage errors
  }

  const readJson = async <T,>(base: string): Promise<T | null> => {
    try {
      const r = await storage.get(scopedKey(base, targetUid));
      if (r?.value) {
        out.hasAnyScopedData = true;
        return JSON.parse(r.value) as T;
      }
    } catch {
      // ignore
    }
    return null;
  };

  const prof = await readJson<UserProfile>(SK_P);
  if (prof) out.profile = prof;

  const savedConvs = await readJson<Conversation[]>(SK_C);
  if (Array.isArray(savedConvs)) out.convs = savedConvs;

  const savedGoals = await readJson<GoalItem[]>(SK_GOALS);
  if (Array.isArray(savedGoals)) out.goals = savedGoals;

  const savedSprint = await readJson<SprintTask[]>(SK_SPRINT);
  if (Array.isArray(savedSprint)) out.sprintTasks = savedSprint;

  const savedLounge = await readJson<ChatMessage[]>(SK_LOUNGE);
  if (Array.isArray(savedLounge)) out.loungeMsgs = savedLounge;

  const savedVibe = await readJson<VibeProfile>(SK_VIBE);
  if (savedVibe && typeof savedVibe === "object") out.vibe = savedVibe;

  const savedLife = await readJson<Partial<LifeCheckIn>>(SK_LIFE);
  if (savedLife) out.lifeCheckIn = { ...defaultLifeCheckIn(), ...savedLife };

  const savedWeather = await readJson<WeatherSnapshot>(SK_WEATHER);
  if (savedWeather) out.weather = savedWeather;

  const savedRoutine = await readJson<DailyRoutinePlan>(SK_ROUTINE);
  if (savedRoutine) out.routine = savedRoutine;

  try {
    const th = await storage.get(scopedKey(SK_TH, targetUid));
    if (th?.value && th.value in THEMES) out.themeId = th.value as ThemeId;
  } catch {
    // ignore
  }
  try {
    const lg = await storage.get(scopedKey(SK_LG, targetUid));
    if (lg?.value && lg.value in LANGS) out.lang = lg.value as LangCode;
  } catch {
    // ignore
  }
  try {
    const snd = await storage.get(scopedKey(SK_SOUND, targetUid));
    if (snd?.value === "false") out.soundEnabled = false;
  } catch {
    // ignore
  }
  try {
    const rst = await storage.get(scopedKey(SK_LIMIT_RESET, targetUid));
    const parsed = rst?.value ? Number(rst.value) : 0;
    if (Number.isFinite(parsed) && parsed > Date.now()) out.limitResetAt = parsed;
  } catch {
    // ignore
  }
  try {
    const notesRes = await storage.get(scopedKey(SK_NOTES, targetUid));
    if (notesRes?.value) out.desktopNotes = notesRes.value;
  } catch {
    // ignore
  }
  try {
    const modeRes = await storage.get(scopedKey(SK_AGENT_MODE, targetUid));
    if (modeRes?.value === "thespian5") out.agentMode = "thespian5";
  } catch {
    // ignore
  }

  return out;
}

export default function App() {
  const isDesktop = useMediaQuery("(min-width: 960px)");
  const isWide = useMediaQuery("(min-width: 1120px)");

  const [screen, setScreen] = useState<ScreenMode>("loading");
  const [ageVerified, setAgeVerified] = useState(false);
  const [tcAccepted, setTcAccepted] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [tab, setTab] = useState<MainTab>("chat");
  const [stab, setStab] = useState<SettingsTab>("general");
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [sprintTasks, setSprintTasks] = useState<SprintTask[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sendingByConv, setSendingByConv] = useState<Record<string, boolean>>({});
  const [themeId, setThemeId] = useState<ThemeId>("gold");
  const [lang, setLang] = useState<LangCode>("en");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [workbenchOpen, setWorkbenchOpen] = useState(true);
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchTab>("timer");
  const [splitLounge, setSplitLounge] = useState(false);
  const [focusTriggerNonce, setFocusTriggerNonce] = useState(0);
  const [desktopNotes, setDesktopNotes] = useState<string>("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sessionSearch, setSessionSearch] = useState("");
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [editingTitleVal, setEditingTitleVal] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [showLegends, setShowLegends] = useState(false);
  const [loungeMsgs, setLoungeMsgs] = useState<ChatMessage[]>([]);
  const [loungeSending, setLoungeSending] = useState(false);
  const [vibe, setVibe] = useState<VibeProfile>({});
  const [limitResetAt, setLimitResetAt] = useState<number | null>(null);
  const [limitClock, setLimitClock] = useState<string>("");
  const [installerOpen, setInstallerOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [proReceiptToken, setProReceiptToken] = useState("");
  const [subscriptionStatus, setSubscriptionStatus] = useState("Free Tier");
  const [agentMode, setAgentModeState] = useState<AgentMode>("grape");
  const setAgentMode = (mode: AgentMode) => {
    setAgentModeState(mode);
    try {
      localStorage.setItem(scopedKey(SK_AGENT_MODE, activeScopeUidRef.current), mode);
    } catch {
      // ignore
    }
  };
  const [engineModalOpen, setEngineModalOpen] = useState(false);
  const [proModalOpen, setProModalOpen] = useState(false);
  const [adminUsers, setAdminUsers] = useState<Array<Record<string, unknown>>>([]);
  const [adminRoster, setAdminRoster] = useState<AdminEntry[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequestRecord[]>([]);
  const [billingCfg, setBillingCfg] = useState<BillingConfig>({
    stripePaymentLink: "",
    paypalLink: "",
    upiId: "",
    cashAppTag: "",
    bankInstructions: "",
  });
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([]);
  const [studioMode, setStudioMode] = useState<StudioMode>("image");
  const [studioIncoming, setStudioIncoming] = useState<ChatAttachment | null>(null);
  const [lightboxImg, setLightboxImg] = useState<{ src: string; title: string } | null>(null);
  const [lifeCheckIn, setLifeCheckIn] = useState<LifeCheckIn>(() => defaultLifeCheckIn());
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [routine, setRoutine] = useState<DailyRoutinePlan | null>(null);
  const [analyzingProfile, setAnalyzingProfile] = useState(false);
  const [focusModalOpen, setFocusModalOpen] = useState(false);
  const [focusModalMins, setFocusModalMins] = useState(25);
  const [focusModalLabel, setFocusModalLabel] = useState("Deep Execution Block");
  const cloudSyncReadyRef = useRef(false);
  const lastActivityRef = useRef("Active in Blaze workspace");
  const workspaceEpochRef = useRef(0);
  const activeScopeUidRef = useRef<string | null>(null);
  const isHydratingRef = useRef(true);
  const screenRef = useRef<ScreenMode>("loading");
  screenRef.current = screen;
  const cloudSyncDebounceRef = useRef<number | null>(null);
  const currentUserRef = useRef<User | null>(null);
  currentUserRef.current = currentUser;
  const workspaceStateRef = useRef({
    themeId,
    lang,
    soundEnabled,
    profile,
    vibe,
    goals,
    sprintTasks,
    loungeMsgs,
  });
  workspaceStateRef.current = {
    themeId,
    lang,
    soundEnabled,
    profile,
    vibe,
    goals,
    sprintTasks,
    loungeMsgs,
  };

  const flushCloudUserFields = async (targetUser: User | null) => {
    if (cloudSyncDebounceRef.current !== null) {
      window.clearTimeout(cloudSyncDebounceRef.current);
      cloudSyncDebounceRef.current = null;
    }
    if (!targetUser || !cloudSyncReadyRef.current || screenRef.current !== "main") return;
    const snap = workspaceStateRef.current;
    try {
      await updateCloudUserFields(targetUser.uid, {
        displayName: targetUser.displayName || undefined,
        photoURL: targetUser.photoURL || undefined,
        themeId: snap.themeId,
        lang: snap.lang,
        soundEnabled: snap.soundEnabled,
        profile: snap.profile,
        vibe: snap.vibe,
        goals: snap.goals,
        sprintTasks: snap.sprintTasks,
        loungeMessages: snap.loungeMsgs,
        lastActivity: lastActivityRef.current,
      });
    } catch {
      // ignore flush failure during sign-out
    }
  };

  useEffect(() => {
    let cancelled = false;
    let onlineHandler: (() => void) | null = null;
    let visitsTracked = false;

    const resetWorkspaceForAccountSwitch = () => {
      setConvs([]);
      setActiveId(null);
      setGoals([]);
      setSprintTasks([]);
      setLoungeMsgs([]);
      setVibe({});
      setProfile(null);
      setPendingAttachments([]);
      setEditingTitleId(null);
      setSessionSearch("");
      setWeather(null);
      setRoutine(null);
      setLifeCheckIn(defaultLifeCheckIn());
      setLimitResetAt(null);
      setDesktopNotes("");
      setSendingByConv({});
      sendingLockRef.current = {};
      loungeLockRef.current = false;
      setLoungeSending(false);
      setAgentModeState("grape");
      setIsAdmin(false);
      setIsPro(false);
      setProReceiptToken("");
      setSubscriptionStatus("Free Tier");
      setAdminUsers([]);
      setAdminRoster([]);
      setPaymentRequests([]);
    };

    const applyLocalWorkspaceState = (local: ScopedLocalWorkspace) => {
      setConvs(local.convs);
      setGoals(local.goals);
      setSprintTasks(local.sprintTasks);
      setLoungeMsgs(local.loungeMsgs);
      setVibe(local.vibe);
      setProfile(local.profile);
      setThemeId(local.themeId);
      setLang(local.lang);
      setSoundEnabled(local.soundEnabled);
      setLimitResetAt(local.limitResetAt);
      setLifeCheckIn(local.lifeCheckIn);
      setWeather(local.weather);
      setRoutine(local.routine);
      setDesktopNotes(local.desktopNotes);
      setAgentModeState(local.agentMode);
    };

    const trackVisitOnce = async () => {
      if (visitsTracked) return;
      visitsTracked = true;
      let visits = 0;
      try {
        const r = await storage.get(SK_VISITS);
        const parsed = r?.value ? parseInt(r.value, 10) : 0;
        visits = (Number.isFinite(parsed) && parsed >= 0 ? parsed : 0) + 1;
        await storage.set(SK_VISITS, String(visits));
      } catch {
        visits = 1;
      }
      if (!cancelled) {
        setShowLegends(visits % 10 === 2 || visits % 10 === 7);
      }
    };

    const syncUserWorkspace = async (u: User, myEpoch: number, hadPreviousAuth: boolean) => {
      const userLocal = await readScopedLocalWorkspace(u.uid);
      if (cancelled || workspaceEpochRef.current !== myEpoch || auth.currentUser?.uid !== u.uid) return;

      // Immediately render this Gmail UID's own local cache so zero prior-account data is visible
      applyLocalWorkspaceState(userLocal);
      const localDataUrls = buildLocalDataUrlMap(userLocal.convs);

      // Only seed guest workspace into a brand-new cloud user if this browser has never signed into Google before
      let seedPayload = {
        themeId: userLocal.themeId,
        lang: userLocal.lang,
        soundEnabled: userLocal.soundEnabled,
        profile: userLocal.profile,
        vibe: userLocal.vibe,
        goals: userLocal.goals,
        sprintTasks: userLocal.sprintTasks,
        loungeMessages: userLocal.loungeMsgs,
        convs: userLocal.convs,
      };
      if (!hadPreviousAuth && !userLocal.hasAnyScopedData) {
        try {
          const prevAuthUid = localStorage.getItem(LAST_AUTH_UID_KEY);
          if (!prevAuthUid || prevAuthUid === u.uid) {
            const guestLocal = await readScopedLocalWorkspace(null);
            if (guestLocal.hasAnyScopedData) {
              seedPayload = {
                themeId: guestLocal.themeId,
                lang: guestLocal.lang,
                soundEnabled: guestLocal.soundEnabled,
                profile: guestLocal.profile,
                vibe: guestLocal.vibe,
                goals: guestLocal.goals,
                sprintTasks: guestLocal.sprintTasks,
                loungeMessages: guestLocal.loungeMsgs,
                convs: guestLocal.convs,
              };
            }
          }
        } catch {
          // ignore
        }
      }

      try {
        const [payload, adminFlag] = await Promise.all([
          loadCloudWorkspace(u, seedPayload),
          resolveAdminAccess(u),
        ]);
        if (cancelled || workspaceEpochRef.current !== myEpoch || auth.currentUser?.uid !== u.uid) return;

        setIsAdmin(adminFlag);
        setIsPro(payload.isPro);
        setSubscriptionStatus(payload.subscriptionStatus);
        if (payload.isPro) {
          setLimitResetAt(null);
        }

        const params = new URLSearchParams(window.location.search);
        const sessionId = params.get("stripe_session_id");
        if (sessionId) {
          try {
            const idToken = await u.getIdToken();
            const verifyRes = await fetch("/api/billing/verify-session", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({ sessionId }),
            });
            const vData = (await verifyRes.json().catch(() => null)) as {
              paid?: boolean;
              receiptToken?: string;
            } | null;
            if (verifyRes.ok && vData?.paid && vData.receiptToken) {
              setProReceiptToken(vData.receiptToken);
              setIsPro(true);
              setSubscriptionStatus("Pro Access ($20/mo) · Stripe Paid");
              setLimitResetAt(null);
              showToast("★ Stripe payment verified! Pro Access is active.");
            }
          } catch {
            // ignore verification failure
          } finally {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }

        const resolvedProfile = payload.hasCloudProfile ? payload.profile : userLocal.profile;
        const resolvedVibe = payload.vibe || {};
        const mergedConvs = mergeCloudConvsWithDataUrls(payload.convs, localDataUrls);

        setThemeId(payload.themeId);
        setLang(payload.lang);
        setSoundEnabled(payload.soundEnabled);
        setAgentModeState(payload.isPro ? userLocal.agentMode : "grape");
        setProfile(resolvedProfile);
        setVibe(resolvedVibe);
        setGoals(payload.goals);
        setSprintTasks(payload.sprintTasks);
        setLoungeMsgs(payload.loungeMessages);
        setConvs(mergedConvs);
        setActiveId((curr) => (curr && mergedConvs.some((c) => c.id === curr) ? curr : null));

        if (screenRef.current === "loading") {
          setScreen(resolvedProfile || mergedConvs.length > 0 ? "main" : "gate");
        }

        isHydratingRef.current = false;
        cloudSyncReadyRef.current = true;

        if (resolvedProfile && !resolvedVibe.levelLabel) {
          void analyzeSevenAnswers(resolvedProfile, resolvedVibe).then((evalResult) => {
            if (evalResult && workspaceEpochRef.current === myEpoch) {
              setVibe((prev) => ({ ...prev, ...evalResult }));
            }
          });
        }
      } catch {
        if (cancelled || workspaceEpochRef.current !== myEpoch || auth.currentUser?.uid !== u.uid) return;
        setIsAdmin(isAdminUser(u.email));
        if (screenRef.current === "loading") {
          setScreen(userLocal.profile || userLocal.convs.length > 0 ? "main" : "gate");
        }
        isHydratingRef.current = false;
        cloudSyncReadyRef.current = false;
        if (!onlineHandler) {
          onlineHandler = () => {
            if (!cancelled && workspaceEpochRef.current === myEpoch && auth.currentUser?.uid === u.uid) {
              void syncUserWorkspace(u, myEpoch, hadPreviousAuth);
            }
          };
          window.addEventListener("online", onlineHandler, { once: true });
        }
      }
    };

    const hydrateGuestWorkspace = async (myEpoch: number) => {
      const guestLocal = await readScopedLocalWorkspace(null);
      if (cancelled || workspaceEpochRef.current !== myEpoch) return;
      applyLocalWorkspaceState(guestLocal);
      if (screenRef.current === "loading") {
        setScreen(guestLocal.profile || guestLocal.convs.length > 0 ? "main" : "gate");
      }
      isHydratingRef.current = false;
      if (guestLocal.profile && !guestLocal.vibe.levelLabel) {
        void analyzeSevenAnswers(guestLocal.profile, guestLocal.vibe).then((evalResult) => {
          if (evalResult && workspaceEpochRef.current === myEpoch) {
            setVibe((prev) => ({ ...prev, ...evalResult }));
          }
        });
      }
    };

    void trackVisitOnce();

    const unsub = onAuthStateChanged(auth, (u: User | null) => {
      const myEpoch = ++workspaceEpochRef.current;
      const prevScope = activeScopeUidRef.current;
      const nextScope = u ? u.uid : null;
      const hadPrevAuth = prevScope !== null;

      if (prevScope && prevScope !== nextScope) {
        clearSeededUser(prevScope);
      }
      activeScopeUidRef.current = nextScope;
      isHydratingRef.current = true;
      cloudSyncReadyRef.current = false;
      if (cloudSyncDebounceRef.current !== null) {
        window.clearTimeout(cloudSyncDebounceRef.current);
        cloudSyncDebounceRef.current = null;
      }

      if (onlineHandler) {
        window.removeEventListener("online", onlineHandler);
        onlineHandler = null;
      }

      resetWorkspaceForAccountSwitch();
      setCurrentUser(u);
      setAuthReady(true);

      if (u) {
        void syncUserWorkspace(u, myEpoch, hadPrevAuth);
      } else {
        void hydrateGuestWorkspace(myEpoch);
      }
    });

    return () => {
      cancelled = true;
      if (onlineHandler) window.removeEventListener("online", onlineHandler);
      if (cloudSyncDebounceRef.current !== null) {
        window.clearTimeout(cloudSyncDebounceRef.current);
        cloudSyncDebounceRef.current = null;
      }
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !currentUser || !cloudSyncReadyRef.current || isHydratingRef.current || screen !== "main") return;
    if (cloudSyncDebounceRef.current !== null) {
      window.clearTimeout(cloudSyncDebounceRef.current);
    }
    const targetUid = currentUser.uid;
    const displayName = currentUser.displayName || undefined;
    const photoURL = currentUser.photoURL || undefined;
    cloudSyncDebounceRef.current = window.setTimeout(() => {
      cloudSyncDebounceRef.current = null;
      if (auth.currentUser?.uid !== targetUid || isHydratingRef.current) return;
      void updateCloudUserFields(targetUid, {
        displayName,
        photoURL,
        themeId,
        lang,
        soundEnabled,
        profile,
        vibe,
        goals,
        sprintTasks,
        loungeMessages: loungeMsgs,
        lastActivity: lastActivityRef.current,
      }).catch(() => {});
    }, 1500);
    return () => {
      if (cloudSyncDebounceRef.current !== null) {
        window.clearTimeout(cloudSyncDebounceRef.current);
        cloudSyncDebounceRef.current = null;
      }
    };
  }, [authReady, currentUser, screen, themeId, lang, soundEnabled, profile, vibe, goals, sprintTasks, loungeMsgs]);

  useEffect(() => {
    if (stab === "admin" && currentUser && isAdmin) {
      (async () => {
        setAdminLoading(true);
        try {
          const [list, roster, reqs, cfg] = await Promise.all([
            fetchAllCloudUsers(),
            fetchAdminRoster(),
            fetchAllPaymentRequests(),
            fetchBillingConfig(),
          ]);
          setAdminUsers(list);
          setAdminRoster(roster);
          setPaymentRequests(reqs);
          setBillingCfg(cfg);
        } catch {
          setAdminUsers([]);
          setAdminRoster([]);
          setPaymentRequests([]);
        } finally {
          setAdminLoading(false);
        }
      })();
    }
  }, [stab, currentUser, isAdmin]);

  const convsRef = useRef<Conversation[]>([]);
  convsRef.current = convs;
  const loungeRef = useRef<ChatMessage[]>([]);
  loungeRef.current = loungeMsgs;
  const vibeRef = useRef<VibeProfile>({});
  vibeRef.current = vibe;
  const sendingLockRef = useRef<Record<string, boolean>>({});
  const lastSendGuardRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const loungeLockRef = useRef(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const taRef = useRef<HTMLTextAreaElement | null>(null);

  const TH = THEMES[themeId] || THEMES.gold;
  const L = LANGS[lang] || LANGS.en;
  const T: ThemeTokens = {
    ...BASE_COLORS,
    ...TH,
    white: "#FFFFFF",
    neon: "#00FFE0",
    userBubble: TH.ub1,
    userBubble2: TH.ub2,
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  useEffect(() => {
    if (!authReady || isHydratingRef.current) return;
    const scopeUid = currentUser?.uid || null;
    if (!limitResetAt || limitResetAt <= Date.now()) {
      setLimitClock("");
      storage.delete(scopedKey(SK_LIMIT_RESET, scopeUid)).catch(() => {});
      return;
    }
    storage.set(scopedKey(SK_LIMIT_RESET, scopeUid), String(limitResetAt)).catch(() => {});
    const tick = () => {
      if (Date.now() >= limitResetAt) {
        setLimitResetAt(null);
        setLimitClock("");
        return;
      }
      setLimitClock(fmtCountdownTo(limitResetAt));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [limitResetAt, authReady, currentUser?.uid]);

  useEffect(() => {
    if (!authReady || isHydratingRef.current || screen !== "main") return;
    const scopeUid = currentUser?.uid || null;
    const compactConvs = convs.map((c) => ({
      ...c,
      messages: c.messages.map((m) =>
        m.attachments?.length
          ? {
              ...m,
              attachments: m.attachments.map((a) =>
                a.dataUrl.length > 450_000 ? { ...a, dataUrl: "" } : a
              ),
            }
          : m
      ),
    }));
    storage.set(scopedKey(SK_C, scopeUid), JSON.stringify(compactConvs)).catch(() => {});
  }, [convs, screen, authReady, currentUser?.uid]);

  useEffect(() => {
    if (!authReady || isHydratingRef.current || screen !== "main") return;
    storage.set(scopedKey(SK_GOALS, currentUser?.uid), JSON.stringify(goals)).catch(() => {});
  }, [goals, screen, authReady, currentUser?.uid]);

  useEffect(() => {
    if (!authReady || isHydratingRef.current || screen !== "main") return;
    storage.set(scopedKey(SK_SPRINT, currentUser?.uid), JSON.stringify(sprintTasks)).catch(() => {});
  }, [sprintTasks, screen, authReady, currentUser?.uid]);

  useEffect(() => {
    if (!authReady || isHydratingRef.current || screen !== "main") return;
    storage.set(scopedKey(SK_LOUNGE, currentUser?.uid), JSON.stringify(loungeMsgs)).catch(() => {});
  }, [loungeMsgs, screen, authReady, currentUser?.uid]);

  useEffect(() => {
    if (!authReady || isHydratingRef.current || screen !== "main") return;
    storage.set(scopedKey(SK_VIBE, currentUser?.uid), JSON.stringify(vibe)).catch(() => {});
  }, [vibe, screen, authReady, currentUser?.uid]);

  useEffect(() => {
    if (!authReady || isHydratingRef.current || screen !== "main" || !profile) return;
    storage.set(scopedKey(SK_P, currentUser?.uid), JSON.stringify(profile)).catch(() => {});
  }, [profile, screen, authReady, currentUser?.uid]);

  useEffect(() => {
    if (!authReady || isHydratingRef.current || screen !== "main") return;
    storage.set(scopedKey(SK_LIFE, currentUser?.uid), JSON.stringify(lifeCheckIn)).catch(() => {});
  }, [lifeCheckIn, screen, authReady, currentUser?.uid]);

  useEffect(() => {
    if (!authReady || isHydratingRef.current || screen !== "main" || !weather) return;
    storage.set(scopedKey(SK_WEATHER, currentUser?.uid), JSON.stringify(weather)).catch(() => {});
  }, [weather, screen, authReady, currentUser?.uid]);

  useEffect(() => {
    if (!authReady || isHydratingRef.current || screen !== "main" || !routine) return;
    storage.set(scopedKey(SK_ROUTINE, currentUser?.uid), JSON.stringify(routine)).catch(() => {});
  }, [routine, screen, authReady, currentUser?.uid]);

  useEffect(() => {
    if (!authReady || isHydratingRef.current || screen !== "main") return;
    storage.set(scopedKey(SK_NOTES, currentUser?.uid), desktopNotes).catch(() => {});
  }, [desktopNotes, screen, authReady, currentUser?.uid]);

  const activeConv = convs.find((c) => c.id === activeId) ?? null;
  const activeSending = activeId ? Boolean(sendingByConv[activeId]) : false;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConv?.messages.length, activeConv?.messages[activeConv?.messages.length - 1]?.content, activeId, activeSending]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 140) + "px";
  }, [input]);

  useEffect(() => {
    if (screen !== "main") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        setSplitLounge(false);
        setWorkbenchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screen]);

  const saveTheme = async (id: ThemeId) => {
    playSound("switch", soundEnabled);
    setThemeId(id);
    try {
      await storage.set(scopedKey(SK_TH, activeScopeUidRef.current), id);
    } catch {
      // ignore
    }
  };

  const updateLang = async (l: LangCode) => {
    setLang(l);
    try {
      await storage.set(scopedKey(SK_LG, activeScopeUidRef.current), l);
    } catch {
      // ignore
    }
  };

  const toggleSound = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) playSound("switch", true);
    try {
      await storage.set(scopedKey(SK_SOUND, activeScopeUidRef.current), String(next));
    } catch {
      // ignore
    }
  };

  const sortedConvs = useMemo(() => {
    const q = sessionSearch.trim().toLowerCase();
    const list = q
      ? convs.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.messages.some((m) => m.content.toLowerCase().includes(q))
        )
      : convs;
    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [convs, sessionSearch]);

  const onGatePassed = () => {
    playSound("confirm", soundEnabled);
    setScreen("onboarding");
  };

  const runSevenAnalysis = async (targetProfile: UserProfile | null, targetVibe: VibeProfile) => {
    if (analyzingProfile) return;
    setAnalyzingProfile(true);
    try {
      const evaluated = await analyzeSevenAnswers(targetProfile, targetVibe);
      if (evaluated) {
        setVibe((prev) => ({ ...prev, ...evaluated }));
        showToast(`Level analyzed: ${evaluated.levelLabel || "Updated"} (${evaluated.worthScore ?? 70}/100)`);
      }
    } finally {
      setAnalyzingProfile(false);
    }
  };

  const onBoardDone = async (answers: UserProfile) => {
    playSound("confirm", soundEnabled);
    setProfile(answers);
    try {
      await storage.set(scopedKey(SK_P, activeScopeUidRef.current), JSON.stringify(answers));
    } catch {
      // ignore
    }
    setScreen("main");
    if (currentUserRef.current) {
      void updateCloudUserFields(currentUserRef.current.uid, { profile: answers }).catch(() => {});
    }
    void runSevenAnalysis(answers, vibeRef.current);
  };

  const startConv = (): string => {
    const id = uid();
    const c: Conversation = {
      id,
      title: "New Session",
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setConvs((p) => [c, ...p]);
    setActiveId(id);
    setTab("chat");
    return id;
  };

  const delConv = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setConvs((p) => p.filter((c) => c.id !== id));
    if (activeId === id) setActiveId(null);
    if (currentUser) {
      void deleteCloudConversation(currentUser.uid, id).catch(() => {});
    }
  };

  const togglePinConv = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    playSound("switch", soundEnabled);
    const target = convsRef.current.find((c) => c.id === id);
    const nextPinned = !target?.pinned;
    setConvs((p) => p.map((c) => (c.id === id ? { ...c, pinned: nextPinned } : c)));
    if (currentUser) {
      void updateCloudConversationMeta(currentUser.uid, id, { pinned: nextPinned }).catch(() => {});
    }
  };

  const commitRename = (id: string) => {
    const cleanTitle = editingTitleVal.trim();
    if (cleanTitle) {
      setConvs((p) => p.map((c) => (c.id === id ? { ...c, title: cleanTitle } : c)));
      if (currentUser) {
        void updateCloudConversationMeta(currentUser.uid, id, { title: cleanTitle }).catch(() => {});
      }
    }
    setEditingTitleId(null);
  };

  const launchFocusTimer = (mins = 25, label = "Deep Execution Block") => {
    playSound("switch", soundEnabled);
    setFocusModalMins(mins);
    setFocusModalLabel(label);
    setFocusModalOpen(true);
    if (isWide) {
      setSplitLounge(false);
      setWorkbenchOpen(true);
      setWorkbenchTab("timer");
      setFocusTriggerNonce((n) => n + 1);
    }
  };

  const pinToNotes = (content: string) => {
    const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const excerpt = content.trim().slice(0, 600);
    setDesktopNotes((prev) => (prev.trim() ? `${prev.trimEnd()}\n\n[${stamp}] ${excerpt}` : `[${stamp}] ${excerpt}`));
    setSplitLounge(false);
    setWorkbenchOpen(true);
    setWorkbenchTab("notes");
    playSound("confirm", soundEnabled);
    showToast("Pinned to Desktop Notes");
  };

  const runSlashCommand = (raw: string): boolean => {
    const trimmed = raw.trim();
    if (!trimmed.startsWith("/")) return false;
    const [cmdRaw, ...rest] = trimmed.split(/\s+/);
    const cmd = cmdRaw.toLowerCase();
    const arg = rest.join(" ").trim();

    if (cmd === "/focus") {
      setInput("");
      launchFocusTimer();
      return true;
    }
    if (cmd === "/sprint") {
      setInput("");
      if (arg) {
        setSprintTasks((prev) => [
          { id: uid(), text: arg.slice(0, 140), done: false, source: "Slash Cmd", createdAt: new Date().toISOString() },
          ...prev,
        ]);
        playSound("confirm", soundEnabled);
        showToast("Added to Daily Sprint");
      } else {
        setTab("sprint");
      }
      return true;
    }
    if (cmd === "/note") {
      setInput("");
      if (arg) {
        pinToNotes(arg);
      } else {
        setSplitLounge(false);
        setWorkbenchOpen(true);
        setWorkbenchTab("notes");
      }
      return true;
    }
    if (cmd === "/lounge") {
      setInput("");
      if (isWide) {
        setWorkbenchOpen(true);
        setSplitLounge(true);
      } else {
        setTab("lounge");
      }
      return true;
    }
    if (cmd === "/goal") {
      setInput("");
      setTab("warroom");
      return true;
    }
    if (cmd === "/export") {
      setInput("");
      if (activeConv && activeConv.messages.length > 0) {
        exportConversationMarkdown(activeConv);
        showToast("Transcript exported (.md)");
      } else {
        showToast("Open a session with messages to export");
      }
      return true;
    }
    if (cmd === "/studio" || cmd === "/image") {
      setInput("");
      setStudioMode("image");
      setTab("studio");
      return true;
    }
    if (cmd === "/pdf") {
      setInput("");
      if (arg === "export" && activeConv && activeConv.messages.length > 0) {
        const body = activeConv.messages
          .map((m) => `${m.role === "user" ? "You" : "Blaze"} (${fmtTime(m.ts)}):\n${m.content}`)
          .join("\n\n---\n\n");
        void exportTextAsPdf(activeConv.title, body, T.p);
        showToast("Session exported (.pdf)");
      } else {
        setStudioMode("pdf");
        setTab("studio");
      }
      return true;
    }
    if (cmd === "/clear") {
      setInput("");
      startConv();
      showToast("Started fresh session");
      return true;
    }
    return false;
  };

  const handleAddAttachments = async (files: FileList | File[]) => {
    const incoming = Array.from(files).slice(0, 3);
    for (const f of incoming) {
      try {
        const att = await fileToChatAttachment(f);
        setPendingAttachments((prev) => [...prev, att].slice(0, 3));
        showToast(`Attached ${att.name}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not attach file.");
      }
    }
  };

  const sendMessage = async (
    overrideText?: string,
    targetConvId?: string,
    overrideAttachments?: ChatAttachment[]
  ) => {
    const rawText = (overrideText ?? input).trim();
    const atts = overrideAttachments ?? (overrideText !== undefined ? [] : pendingAttachments);
    if (!rawText && atts.length === 0) return;
    if (!overrideText && atts.length === 0 && runSlashCommand(rawText)) return;

    const displayPrompt =
      rawText ||
      (atts[0]?.kind === "pdf"
        ? `Analyze attached PDF (${atts[0].name})`
        : `Analyze attached image (${atts[0]?.name || "image"})`);

    const nowMs = Date.now();
    if (
      atts.length === 0 &&
      lastSendGuardRef.current.text === displayPrompt &&
      nowMs - lastSendGuardRef.current.at < 1200
    ) {
      return;
    }

    const sendEpoch = workspaceEpochRef.current;
    const sendUser = currentUser;
    const resolvedAgentMode: AgentMode = isPro ? agentMode : "grape";
    const convId = targetConvId || activeId || startConv();
    if (sendingLockRef.current[convId] || sendingByConv[convId]) return;

    lastSendGuardRef.current = { text: displayPrompt, at: nowMs };
    sendingLockRef.current[convId] = true;

    const ts = new Date().toISOString();
    const currentConv = convsRef.current.find((c) => c.id === convId);
    const history = currentConv?.messages ?? [];

    if (overrideText === undefined) setInput("");
    if (!overrideAttachments && overrideText === undefined) setPendingAttachments([]);
    playSound("send", soundEnabled);

    const userMsg: ChatMessage = {
      role: "user",
      content: displayPrompt,
      ts,
      ...(atts.length > 0 ? { attachments: atts } : {}),
    };
    const assistantMsgTs = new Date(Date.now() + 1).toISOString();
    const resolvedTitle =
      currentConv && currentConv.messages.length > 0
        ? currentConv.title
        : displayPrompt.length > 44
        ? displayPrompt.slice(0, 44) + "…"
        : displayPrompt;

    let convSnapshot: Conversation = {
      id: convId,
      title: resolvedTitle,
      pinned: Boolean(currentConv?.pinned),
      messages: [...history, userMsg],
      createdAt: currentConv?.createdAt || ts,
      updatedAt: ts,
    };

    if (workspaceEpochRef.current === sendEpoch) {
      setConvs((p) => {
        const exists = p.some((c) => c.id === convId);
        if (!exists) {
          return [convSnapshot, ...p];
        }
        return p.map((c) => (c.id === convId ? { ...c, ...convSnapshot } : c));
      });
      setActiveId(convId);
      setTab("chat");
      setSendingByConv((prev) => ({ ...prev, [convId]: true }));
    }

    let assistantAdded = false;
    let latestSources: SourceLink[] = [];
    let latestContent = "";

    const upsertAssistant = (
      content: string,
      err = false,
      sources?: SourceLink[],
      outAttachments?: ChatAttachment[]
    ) => {
      latestContent = content;
      if (sources && sources.length > 0) {
        latestSources = sources;
      }
      const nowTs = new Date().toISOString();
      if (!assistantAdded) {
        assistantAdded = true;
        convSnapshot = {
          ...convSnapshot,
          messages: [
            ...convSnapshot.messages,
            {
              role: "assistant",
              content,
              err,
              ts: assistantMsgTs,
              agentMode: resolvedAgentMode,
              sources: latestSources.length > 0 ? latestSources : undefined,
              ...(outAttachments && outAttachments.length > 0 ? { attachments: outAttachments } : {}),
            },
          ],
          updatedAt: nowTs,
        };
      } else {
        const updatedMsgs = [...convSnapshot.messages];
        const lastIdx = updatedMsgs.length - 1;
        if (lastIdx >= 0 && updatedMsgs[lastIdx].role === "assistant") {
          updatedMsgs[lastIdx] = {
            ...updatedMsgs[lastIdx],
            content,
            err,
            sources: latestSources.length > 0 ? latestSources : updatedMsgs[lastIdx].sources,
            ...(outAttachments && outAttachments.length > 0 ? { attachments: outAttachments } : {}),
          };
        }
        convSnapshot = { ...convSnapshot, messages: updatedMsgs, updatedAt: nowTs };
      }

      if (workspaceEpochRef.current !== sendEpoch) return;
      const snapshotToRender = convSnapshot;
      setConvs((p) =>
        p.map((c) => (c.id === convId ? { ...c, ...snapshotToRender } : c))
      );
    };

    try {
      const currentImgAtt = atts.find((a) => a.kind === "image" && Boolean(a.dataUrl));
      const historyImgAtt = [...history]
        .reverse()
        .flatMap((m) => m.attachments || [])
        .find((a) => a.kind === "image" && Boolean(a.dataUrl));
      const targetImage = currentImgAtt || historyImgAtt || null;
      const mediaAction = detectChatMediaAction(displayPrompt, Boolean(targetImage));

      if (mediaAction === "photo-edit" && targetImage) {
        upsertAssistant("Editing your image now…", false);
        const edited = await editPhotoWithBlaze({
          prompt: displayPrompt,
          baseImage: {
            mimeType: targetImage.mimeType,
            dataUrl: targetImage.dataUrl,
            name: targetImage.name,
          },
          proReceiptToken,
        });
        const outAtt: ChatAttachment = {
          id: uid(),
          kind: "image",
          name: `edited-${targetImage.name.replace(/\.[^.]+$/, "") || "image"}.png`,
          mimeType: "image/png",
          dataUrl: edited.pngDataUrl,
          sizeBytes: Math.round(edited.pngDataUrl.length * 0.75),
        };
        upsertAssistant(
          `${edited.summary}\n\nTap the image to zoom, download it, or fine-tune colors further inside Media Studio.`,
          false,
          undefined,
          [outAtt]
        );
      } else if (mediaAction === "image-create") {
        upsertAssistant("Creating your image now…", false);
        const created = await generateStudioArtwork({
          prompt: displayPrompt,
          aspectRatio: "1:1",
          style: "Photorealistic",
          proReceiptToken,
        });
        const outAtt: ChatAttachment = {
          id: uid(),
          kind: "image",
          name: `${created.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32) || "blaze-image"}.png`,
          mimeType: "image/png",
          dataUrl: created.pngDataUrl,
          sizeBytes: Math.round(created.pngDataUrl.length * 0.75),
        };
        upsertAssistant(
          `${created.title} — ${created.summary}.\n\nTap the image to preview, download PNG, or refine it in Media Studio.`,
          false,
          undefined,
          [outAtt]
        );
      } else {
        const recentChat = [
          ...history
            .filter((m) => !m.err)
            .map((m) => ({ role: m.role, content: m.content, attachments: m.attachments })),
          { role: "user" as const, content: displayPrompt, attachments: atts },
        ];
        const crossContext = buildCrossSpaceContext({
          targetMode: "coach",
          convs: convsRef.current,
          activeConvId: convId,
          loungeMsgs: loungeRef.current,
          goals,
        });
        const reply = await streamBlaze(
          profile,
          recentChat,
          lang,
          (partialText) => {
            upsertAssistant(partialText, false);
          },
          {
            mode: "coach",
            vibe: vibeRef.current,
            routineContext: buildCompactRoutineContext(lifeCheckIn, weather, routine),
            crossContext,
            isPro,
            proReceiptToken,
            agentMode: resolvedAgentMode,
            onSources: (srcs) => {
              upsertAssistant(latestContent, false, srcs);
            },
          }
        );
        upsertAssistant(reply, false, latestSources);

        if (displayPrompt.trim().length >= 8) {
          void syncVibeFromConversation(
            [
              ...recentChat.slice(-8).map((m) => ({ role: m.role, content: m.content })),
              { role: "assistant", content: reply },
            ],
            vibeRef.current,
            { mode: "coach", profile }
          ).then((updated) => {
            if (updated && workspaceEpochRef.current === sendEpoch) {
              setVibe((prev) => ({
                ...prev,
                edgeLevel: updated.edgeLevel || prev.edgeLevel,
                ballKnowledge: updated.ballKnowledge || prev.ballKnowledge,
                nicheLevel: updated.nicheLevel || prev.nicheLevel,
                songs: updated.songs || prev.songs,
                shows: updated.shows || prev.shows,
                worthNotes: updated.worthNotes || prev.worthNotes,
                communicationStyle: updated.communicationStyle || prev.communicationStyle,
                lifeFacts: updated.lifeFacts || prev.lifeFacts,
                recentInterests: updated.recentInterests || prev.recentInterests,
                chatMemorySummary: updated.chatMemorySummary || prev.chatMemorySummary,
                notes: updated.notes || prev.notes,
              }));
            }
          });
        }
      }
      lastActivityRef.current = `Coach session: ${displayPrompt.slice(0, 80)}`;
      if (sendUser) {
        void saveCloudConversation(sendUser.uid, convSnapshot).catch(() => {});
        void updateCloudUserFields(sendUser.uid, {
          lastActivity: lastActivityRef.current,
          incrementActivity: true,
        }).catch(() => {});
      }
    } catch (err) {
      if (workspaceEpochRef.current === sendEpoch && err instanceof BlazeRateLimitError && err.resetAt && err.resetAt > Date.now()) {
        setLimitResetAt(err.resetAt);
      }
      const message = err instanceof Error ? err.message : "Try again.";
      upsertAssistant(`⚠️ ${message}`, true);
      if (sendUser) {
        void saveCloudConversation(sendUser.uid, convSnapshot).catch(() => {});
      }
    } finally {
      sendingLockRef.current[convId] = false;
      if (workspaceEpochRef.current === sendEpoch) {
        setSendingByConv((prev) => ({ ...prev, [convId]: false }));
      }
    }
  };

  const sendLoungeMessage = async (rawText: string) => {
    const cleanText = rawText.trim();
    if (!cleanText || loungeLockRef.current || loungeSending) return;
    const sendEpoch = workspaceEpochRef.current;
    const sendUser = currentUser;
    loungeLockRef.current = true;
    setLoungeSending(true);
    playSound("send", soundEnabled);

    const ts = new Date().toISOString();
    const assistantTs = new Date(Date.now() + 1).toISOString();
    const history = loungeRef.current.filter((m) => !m.err);
    const userMsg: ChatMessage = { role: "user", content: cleanText, ts };
    let loungeSnapshot: ChatMessage[] = [...loungeRef.current, userMsg];

    setLoungeMsgs(loungeSnapshot);
    let assistantAdded = false;

    const upsertLounge = (content: string, err = false) => {
      if (!assistantAdded) {
        assistantAdded = true;
        loungeSnapshot = [...loungeSnapshot, { role: "assistant", content, err, ts: assistantTs }];
      } else {
        const copy = [...loungeSnapshot];
        const idx = copy.length - 1;
        if (idx >= 0 && copy[idx].role === "assistant") {
          copy[idx] = { ...copy[idx], content, err };
        }
        loungeSnapshot = copy;
      }
      if (workspaceEpochRef.current === sendEpoch) {
        setLoungeMsgs(loungeSnapshot);
      }
    };

    try {
      const nextMsgs = [
        ...history.map((m) => ({ role: m.role, content: m.content })),
        { role: "user" as const, content: cleanText },
      ];
      const crossContext = buildCrossSpaceContext({
        targetMode: "lounge",
        convs: convsRef.current,
        goals,
      });
      const reply = await streamBlaze(
        profile,
        nextMsgs,
        lang,
        (partial) => upsertLounge(partial, false),
        { mode: "lounge", vibe: vibeRef.current, crossContext, isPro, proReceiptToken }
      );
      upsertLounge(reply, false);
      if (sendUser) {
        void updateCloudUserFields(sendUser.uid, { loungeMessages: loungeSnapshot }).catch(() => {});
      }

      const userTurnCount = nextMsgs.filter((m) => m.role === "user").length;
      if (userTurnCount >= 1) {
        void syncVibeFromConversation(
          [...nextMsgs, { role: "assistant", content: reply }],
          vibeRef.current,
          { mode: "lounge", profile }
        ).then((updated) => {
          if (updated && workspaceEpochRef.current === sendEpoch) {
            setVibe((prev) => ({
              ...prev,
              edgeLevel: updated.edgeLevel || prev.edgeLevel,
              ballKnowledge: updated.ballKnowledge || prev.ballKnowledge,
              nicheLevel: updated.nicheLevel || prev.nicheLevel,
              songs: updated.songs || prev.songs,
              shows: updated.shows || prev.shows,
              worthNotes: updated.worthNotes || prev.worthNotes,
              communicationStyle: updated.communicationStyle || prev.communicationStyle,
              lifeFacts: updated.lifeFacts || prev.lifeFacts,
              recentInterests: updated.recentInterests || prev.recentInterests,
              chatMemorySummary: updated.chatMemorySummary || prev.chatMemorySummary,
              notes: updated.notes || prev.notes,
            }));
          }
        });
      }
    } catch (err) {
      if (workspaceEpochRef.current === sendEpoch && err instanceof BlazeRateLimitError && err.resetAt && err.resetAt > Date.now()) {
        setLimitResetAt(err.resetAt);
      }
      const message = err instanceof Error ? err.message : "Try again.";
      upsertLounge(`⚠️ ${message}`, true);
    } finally {
      loungeLockRef.current = false;
      if (workspaceEpochRef.current === sendEpoch) {
        setLoungeSending(false);
      }
    }
  };

  const retryLoungeFailed = () => {
    if (loungeLockRef.current || loungeSending) return;
    const lastUser = [...loungeRef.current].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    setLoungeMsgs((p) => p.filter((m) => !m.err));
    void sendLoungeMessage(lastUser.content);
  };

  const retryLastFailed = () => {
    if (!activeConv || sendingByConv[activeConv.id]) return;
    const lastUser = [...activeConv.messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    setConvs((p) =>
      p.map((c) => (c.id === activeConv.id ? { ...c, messages: c.messages.filter((m) => !m.err) } : c))
    );
    void sendMessage(lastUser.content, activeConv.id, lastUser.attachments);
  };

  const pinToSprint = (content: string) => {
    const lines = content
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const moveLine =
      lines.find((l) => /today|move|action|step/i.test(l)) || lines[lines.length - 1] || content;
    const cleaned = moveLine.replace(/^(your move for today|today's move|action for today)\s*:?\s*/i, "").slice(0, 140);
    setSprintTasks((prev) => [
      { id: uid(), text: cleaned, done: false, source: "Blaze", createdAt: new Date().toISOString() },
      ...prev,
    ]);
    playSound("confirm", soundEnabled);
    showToast("Pinned to Daily Sprint");
  };

  const handleAttackGoal = (goal: GoalItem) => {
    const pending = goal.milestones.filter((m) => !m.done).map((m) => m.text);
    const prompt = `Lock in on my War Room goal: "${goal.title}" (Target: ${goal.target}, Deadline: ${goal.deadline}).${
      pending.length ? ` Next milestones: ${pending.join("; ")}.` : ""
    } Break down the fastest execution plan and give me today's concrete move.`;
    const newId = startConv();
    void sendMessage(prompt, newId);
  };

  const handleAskNextMove = () => {
    const openTasks = sprintTasks.filter((t) => !t.done).map((t) => t.text);
    const prompt = openTasks.length
      ? `Here is what's on my Daily Sprint right now: ${openTasks.join(", ")}. Tell me which single move creates the biggest leverage today and how to finish it fast.`
      : "My Daily Sprint is empty right now. Give me one sharp, high-impact action to execute today to move closer to my target.";
    const newId = startConv();
    void sendMessage(prompt, newId);
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const appContent = (
      <div
        style={{
          width: "100%",
          height: "100dvh",
          background: T.bg,
          color: T.white,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          position: "relative",
          transition: "background-color 0.35s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <GlobalCSS T={T} />
        <MotionBackdrop T={T} isDesktop={isDesktop} />
        <CursorFX T={T} />
        <SparkBurstCanvas T={T} isDesktop={isDesktop} />

        <CurvedLoop T={T} />

        <div style={{ position: "relative", zIndex: 1, flex: 1, display: "flex", overflow: "hidden" }}>
          <AnimatePresence mode="wait">
            {screen === "loading" && (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                style={{ flex: 1, display: "flex" }}
              >
                <LoadScreen T={T} />
              </motion.div>
            )}

            {screen === "gate" && (
              <motion.div
                key="gate"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                style={{ flex: 1, display: "flex", overflow: "hidden" }}
              >
                <GateScreen
                  T={T}
                  isDesktop={isDesktop}
                  onPass={onGatePassed}
                  ageVerified={ageVerified}
                  setAgeVerified={setAgeVerified}
                  tcAccepted={tcAccepted}
                  setTcAccepted={setTcAccepted}
                />
              </motion.div>
            )}

            {screen === "onboarding" && (
              <motion.div
                key="onboarding"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                style={{ flex: 1, display: "flex", overflow: "hidden" }}
              >
                <Onboarding onDone={onBoardDone} T={T} L={L} />
              </motion.div>
            )}

            {screen === "main" && (
              <motion.div
                key="main"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18 }}
                style={{ flex: 1, display: "flex", overflow: "hidden" }}
              >
                {isDesktop && (
                  <DesktopSidebar
                    tab={tab}
                    setTab={setTab}
                    convs={sortedConvs}
                    activeId={activeId}
                    setActiveId={setActiveId}
                    onNew={startConv}
                    onDelete={delConv}
                    onPin={togglePinConv}
                    sessionSearch={sessionSearch}
                    setSessionSearch={setSessionSearch}
                    themeId={themeId}
                    onTheme={saveTheme}
                    soundEnabled={soundEnabled}
                    onToggleSound={toggleSound}
                    currentUser={currentUser}
                    isPro={isPro}
                    onOpenAccount={() => {
                      setStab("admin");
                      setTab("settings");
                    }}
                    onOpenPalette={() => setPaletteOpen(true)}
                    T={T}
                    L={L}
                  />
                )}

                {!isDesktop && (
                  <MobileSideDrawer
                    open={drawerOpen}
                    onClose={() => setDrawerOpen(false)}
                    tab={tab}
                    setTab={setTab}
                    convs={sortedConvs}
                    activeId={activeId}
                    setActiveId={setActiveId}
                    onNew={startConv}
                    onDelete={delConv}
                    onPin={togglePinConv}
                    sessionSearch={sessionSearch}
                    setSessionSearch={setSessionSearch}
                    themeId={themeId}
                    onTheme={saveTheme}
                    soundEnabled={soundEnabled}
                    onToggleSound={toggleSound}
                    currentUser={currentUser}
                    isPro={isPro}
                    onOpenAccount={() => {
                      setStab("admin");
                      setTab("settings");
                    }}
                    onOpenPalette={() => setPaletteOpen(true)}
                    T={T}
                    L={L}
                  />
                )}

                <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, overflow: "hidden" }}>
                  <TopBar
                    isDesktop={isDesktop}
                    tab={tab}
                    conv={activeConv}
                    onBack={() => setActiveId(null)}
                    onNew={startConv}
                    onOpenDrawer={() => setDrawerOpen(true)}
                    editingTitleId={editingTitleId}
                    editingTitleVal={editingTitleVal}
                    setEditingTitleVal={setEditingTitleVal}
                    onStartEdit={() => {
                      if (activeConv) {
                        setEditingTitleId(activeConv.id);
                        setEditingTitleVal(activeConv.title);
                      }
                    }}
                    onCommitEdit={() => {
                      if (activeConv) commitRename(activeConv.id);
                    }}
                    currentUser={currentUser}
                    onOpenAccount={() => {
                      setStab("admin");
                      setTab("settings");
                    }}
                    T={T}
                    L={L}
                  />

                  {limitClock && (
                    <div
                      style={{
                        padding: "7px 16px",
                        background: `${T.p}18`,
                        borderBottom: `1px solid ${T.p}44`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 10,
                        fontSize: 12,
                        color: T.white,
                        flexShrink: 0,
                      }}
                    >
                      <span style={{ color: T.gray }}>4-Hour Limit Reached · Resets in</span>
                      <span className="font-mono-num" style={{ color: T.p, fontWeight: 800, letterSpacing: "0.08em" }}>
                        {limitClock}
                      </span>
                    </div>
                  )}

                  <div style={{ flex: 1, display: "flex", overflow: "hidden", minHeight: 0 }}>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, overflow: "hidden" }}>
                      <AnimatePresence mode="wait">
                        {tab === "chat" && (
                          <motion.div
                            key={`chat-${activeId || "home"}`}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}
                          >
                            {activeId && activeConv ? (
                              <ChatPane
                                conv={activeConv}
                                input={input}
                                setInput={setInput}
                                pendingAttachments={pendingAttachments}
                                onAddAttachments={(files) => void handleAddAttachments(files)}
                                onRemoveAttachment={(id) =>
                                  setPendingAttachments((prev) => prev.filter((a) => a.id !== id))
                                }
                                sending={activeSending}
                                onSend={() => void sendMessage()}
                                onRunSlash={(cmd) => runSlashCommand(cmd)}
                                onRetry={retryLastFailed}
                                onPinToSprint={pinToSprint}
                                onPinToNotes={pinToNotes}
                                onExportPdf={(txt) => {
                                  void exportTextAsPdf(activeConv.title || "Blaze Strategy", txt, T.p);
                                  showToast("Saved reply as PDF");
                                }}
                                onOpenInStudio={(att) => {
                                  setStudioIncoming(att);
                                  setStudioMode(att.kind === "pdf" ? "pdf" : "image");
                                  setTab("studio");
                                }}
                                onPreviewImage={(src, title) => setLightboxImg({ src, title })}
                                onCopy={(txt) => {
                                  void navigator.clipboard?.writeText(txt);
                                  showToast("Copied to clipboard");
                                }}
                                onKey={onKey}
                                bottomRef={bottomRef}
                                taRef={taRef}
                                T={T}
                                L={L}
                                isDesktop={isDesktop}
                                workbenchVisible={isWide && (workbenchOpen || splitLounge)}
                                isPro={isPro}
                                showToast={showToast}
                                onOpenProModal={() => setProModalOpen(true)}
                                agentMode={agentMode}
                                setAgentMode={setAgentMode}
                              />
                            ) : (
                              <HomePane
                                convs={sortedConvs}
                                goals={goals}
                                sprintTasks={sprintTasks}
                                notesCount={desktopNotes.trim() ? desktopNotes.trim().split(/\s+/).length : 0}
                                onNew={startConv}
                                onSelectConv={(id) => {
                                  setActiveId(id);
                                  setTab("chat");
                                }}
                                onToggleTask={(id, e) => {
                                  const task = sprintTasks.find((t) => t.id === id);
                                  playSound("switch", soundEnabled);
                                  if (task && !task.done && e) {
                                    triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 16 });
                                  }
                                  setSprintTasks((p) => p.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
                                }}
                                onStartFocus={launchFocusTimer}
                                onOpenNotes={() => {
                                  setSplitLounge(false);
                                  setWorkbenchOpen(true);
                                  setWorkbenchTab("notes");
                                }}
                                onOpenWarRoom={() => setTab("warroom")}
                                onOpenSprint={() => setTab("sprint")}
                                onOpenStudio={(m) => {
                                  setStudioMode(m);
                                  setTab("studio");
                                }}
                                onOpenDrawer={() => setDrawerOpen(true)}
                                onQuickStart={(prompt) => {
                                  const id = startConv();
                                  void sendMessage(prompt, id);
                                }}
                                showLegends={showLegends}
                                T={T}
                                L={L}
                                isDesktop={isDesktop}
                              />
                            )}
                          </motion.div>
                        )}

                        {tab === "studio" && (
                          <motion.div
                            key="studio"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            style={{ flex: 1, display: "flex", overflow: "hidden" }}
                          >
                            <MediaStudioPane
                              T={T}
                              isDesktop={isDesktop}
                              initialMode={studioMode}
                              incomingAttachment={studioIncoming}
                              onClearIncoming={() => setStudioIncoming(null)}
                              onSendAttachmentToChat={(att, prompt) => {
                                const newId = startConv();
                                void sendMessage(prompt || `Analyze ${att.name}`, newId, [att]);
                              }}
                              proReceiptToken={proReceiptToken}
                              isPro={isPro}
                              showToast={showToast}
                            />
                          </motion.div>
                        )}

                        {tab === "lounge" && (
                          <motion.div
                            key="lounge"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}
                          >
                            <LoungePane
                              messages={loungeMsgs}
                              sending={loungeSending}
                              onSend={(txt) => void sendLoungeMessage(txt)}
                              onRetry={retryLoungeFailed}
                              onClear={() => {
                                setLoungeMsgs([]);
                                showToast("Lounge cleared");
                              }}
                              onCopy={(txt) => {
                                void navigator.clipboard?.writeText(txt);
                                showToast("Copied to clipboard");
                              }}
                              T={T}
                              L={L}
                              isDesktop={isDesktop}
                            />
                          </motion.div>
                        )}

                        {tab === "warroom" && (
                          <motion.div
                            key="warroom"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            style={{ flex: 1, display: "flex", overflow: "hidden" }}
                          >
                            <WarRoomPane
                              goals={goals}
                              setGoals={setGoals}
                              onAttackGoal={handleAttackGoal}
                              T={T}
                              soundEnabled={soundEnabled}
                            />
                          </motion.div>
                        )}

                        {tab === "sprint" && (
                          <motion.div
                            key="sprint"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            style={{ flex: 1, display: "flex", overflow: "hidden" }}
                          >
                            <SprintPane
                              tasks={sprintTasks}
                              setTasks={setSprintTasks}
                              onAskNextMove={handleAskNextMove}
                              T={T}
                              soundEnabled={soundEnabled}
                            />
                          </motion.div>
                        )}

                        {tab === "life" && (
                          <motion.div
                            key="life"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            style={{ flex: 1, display: "flex", overflow: "hidden" }}
                          >
                            <LifeDashboardPane
                              T={T}
                              isDesktop={isDesktop}
                              profile={profile}
                              vibe={vibe}
                              analyzingProfile={analyzingProfile}
                              onAnalyzeProfile={() => void runSevenAnalysis(profile, vibe)}
                              lifeCheckIn={lifeCheckIn}
                              setLifeCheckIn={setLifeCheckIn}
                              weather={weather}
                              setWeather={setWeather}
                              routine={routine}
                              setRoutine={setRoutine}
                              goals={goals}
                              sprintTasks={sprintTasks}
                              lang={lang}
                              onAddRoutineToSprint={(items) => {
                                setSprintTasks((prev) => [
                                  ...items.map((text) => ({
                                    id: uid(),
                                    text: text.slice(0, 140),
                                    done: false,
                                    source: "Routine",
                                    createdAt: new Date().toISOString(),
                                  })),
                                  ...prev,
                                ]);
                                playSound("confirm", soundEnabled);
                                showToast(`Added ${items.length} routine blocks to Sprint`);
                              }}
                              onOpenFocus={(mins, lbl) => launchFocusTimer(mins, lbl)}
                              onDiscussRoutine={(plan) => {
                                const id = startConv();
                                void sendMessage(
                                  `Review my routine & session for today ("${plan.todaySessionTitle}") and push me harder where needed: ${plan.todaySessionPlan}`,
                                  id
                                );
                              }}
                              showToast={showToast}
                            />
                          </motion.div>
                        )}

                        {tab === "pro" && (
                          <motion.div
                            key="pro"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            style={{ flex: 1, display: "flex", overflow: "hidden" }}
                          >
                            <ProPane
                              T={T}
                              isPro={isPro}
                              subscriptionStatus={subscriptionStatus}
                              onNavigate={setTab}
                              onOpenProModal={() => setProModalOpen(true)}
                              onOpenFocus={() => launchFocusTimer(25, "Deep Execution Block")}
                              onOpenPalette={() => setPaletteOpen(true)}
                              onTestVoice={() => {
                                if (typeof window !== "undefined" && "speechSynthesis" in window) {
                                  window.speechSynthesis.cancel();
                                  const u = new SpeechSynthesisUtterance(
                                    "Blaze voice playback is active. Tap Listen inside any chat reply to hear your strategy aloud."
                                  );
                                  window.speechSynthesis.speak(u);
                                  showToast("Playing voice preview");
                                } else {
                                  showToast("Open any chat reply and tap Listen");
                                }
                              }}
                            />
                          </motion.div>
                        )}

                        {tab === "settings" && (
                          <motion.div
                            key="settings"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            style={{ flex: 1, display: "flex", overflow: "hidden" }}
                          >
                            <SettingsPane
                              convs={convs}
                              setConvs={setConvs}
                              setActiveId={setActiveId}
                              profile={profile}
                              setProfile={setProfile}
                              vibe={vibe}
                              setVibe={setVibe}
                              analyzingProfile={analyzingProfile}
                              onAnalyzeProfile={() => void runSevenAnalysis(profile, vibe)}
                              setScreen={setScreen}
                              onNavigate={setTab}
                              T={T}
                              themeId={themeId}
                              onTheme={saveTheme}
                              lang={lang}
                              updateLang={updateLang}
                              soundEnabled={soundEnabled}
                              onToggleSound={toggleSound}
                              stab={stab}
                              setStab={setStab}
                              onSaved={() => showToast("Profile & vibe saved")}
                              currentUser={currentUser}
                              isPro={isPro}
                              setIsPro={setIsPro}
                              subscriptionStatus={subscriptionStatus}
                              setSubscriptionStatus={setSubscriptionStatus}
                              isAdmin={isAdmin}
                              adminUsers={adminUsers}
                              setAdminUsers={setAdminUsers}
                              adminRoster={adminRoster}
                              setAdminRoster={setAdminRoster}
                              paymentRequests={paymentRequests}
                              setPaymentRequests={setPaymentRequests}
                              billingCfg={billingCfg}
                              setBillingCfg={setBillingCfg}
                              adminLoading={adminLoading}
                              setAdminLoading={setAdminLoading}
                              setProModalOpen={setProModalOpen}
                              onFlushBeforeSignOut={() => flushCloudUserFields(currentUser)}
                              showToast={showToast}
                            />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <AnimatePresence mode="popLayout">
                      {isWide && (workbenchOpen || splitLounge) && (tab === "chat" || splitLounge) && (
                        <motion.div
                          key="desktop-workbench"
                          initial={{ opacity: 0, x: 26 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 26 }}
                          transition={{ type: "spring", stiffness: 320, damping: 30 }}
                          style={{ display: "flex", height: "100%", flexShrink: 0 }}
                        >
                          <DesktopWorkbench
                            T={T}
                            L={L}
                            storageScope={currentUser?.uid || "guest"}
                            activeTab={workbenchTab}
                            setActiveTab={setWorkbenchTab}
                            splitLounge={splitLounge}
                            onSetSplitLounge={setSplitLounge}
                            goals={goals}
                            setGoals={setGoals}
                            tasks={sprintTasks}
                            setTasks={setSprintTasks}
                            notes={desktopNotes}
                            setNotes={setDesktopNotes}
                            focusTriggerNonce={focusTriggerNonce}
                            onSendToBlaze={(txt) => {
                              const id = activeId || startConv();
                              void sendMessage(txt, id);
                            }}
                            onAttackGoal={handleAttackGoal}
                            onOpenWarRoom={() => setTab("warroom")}
                            onOpenSprint={() => setTab("sprint")}
                            loungeMsgs={loungeMsgs}
                            loungeSending={loungeSending}
                            onSendLounge={(txt) => void sendLoungeMessage(txt)}
                            onRetryLounge={retryLoungeFailed}
                            onClearLounge={() => {
                              setLoungeMsgs([]);
                              showToast("Lounge cleared");
                            }}
                            onCopyText={(txt) => {
                              void navigator.clipboard?.writeText(txt);
                              showToast("Copied to clipboard");
                            }}
                            soundEnabled={soundEnabled}
                            showToast={showToast}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <OfflineIndicator T={T} />
        <DesktopInstallerModal open={installerOpen} onClose={() => setInstallerOpen(false)} T={T} />
        <FocusModal
          open={focusModalOpen}
          onClose={() => setFocusModalOpen(false)}
          T={T}
          soundEnabled={soundEnabled}
          initialMins={focusModalMins}
          initialLabel={focusModalLabel}
          onSessionComplete={(mins, lbl) => {
            showToast(`Completed ${mins}m focus: ${lbl}`);
          }}
        />
        <ProCheckoutModal
          open={proModalOpen}
          onClose={() => setProModalOpen(false)}
          userEmail={currentUser?.email}
          emailVerified={currentUser?.emailVerified}
          onSignInGoogle={async () => {
            const u = await signInWithGoogle();
            if (u) showToast(`Verified Gmail: ${u.email}`);
          }}
          onSubmittedToast={(msg) => showToast(msg)}
          T={T}
        />
        <AgentEngineModal
          open={engineModalOpen}
          onClose={() => setEngineModalOpen(false)}
          selectedMode={agentMode}
          onSelectMode={setAgentMode}
          isPro={isPro}
          onOpenProModal={() => setProModalOpen(true)}
          showToast={showToast}
          T={T}
          isDesktop={isDesktop}
        />
        <button
          id="blaze-engine-modal-trigger"
          type="button"
          style={{ display: "none" }}
          onClick={() => setEngineModalOpen(true)}
        />

        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          convs={sortedConvs}
          onNewSession={() => startConv()}
          onSelectConv={(id) => {
            setActiveId(id);
            setTab("chat");
          }}
          onNavigate={setTab}
          onTheme={saveTheme}
          onLang={updateLang}
          onToggleSound={toggleSound}
          soundEnabled={soundEnabled}
          onToggleWorkbench={
            isWide
              ? () => {
                  setSplitLounge(false);
                  setWorkbenchOpen((v) => !v);
                }
              : undefined
          }
          onToggleSplitLounge={
            isWide
              ? () => {
                  setWorkbenchOpen(true);
                  setSplitLounge((v) => !v);
                }
              : undefined
          }
          onStartFocus={() => launchFocusTimer(25, "Deep Execution Block")}
          T={T}
        />

        <AnimatePresence>
          {lightboxImg && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLightboxImg(null)}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 95,
                background: "rgba(3,5,14,0.88)",
                backdropFilter: "blur(10px)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: 20,
              }}
            >
              <img
                src={lightboxImg.src}
                alt={lightboxImg.title}
                onClick={(e) => e.stopPropagation()}
                style={{
                  maxWidth: "92vw",
                  maxHeight: "80vh",
                  borderRadius: 14,
                  border: `1px solid ${T.border}`,
                  boxShadow: "0 24px 70px rgba(0,0,0,0.8)",
                }}
              />
              <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 13, color: T.white, fontWeight: 700 }}>{lightboxImg.title}</span>
                <button
                  onClick={() => setLightboxImg(null)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 8,
                    background: T.card,
                    border: `1px solid ${T.border}`,
                    color: T.white,
                    fontSize: 12,
                  }}
                >
                  Close
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.14 }}
              style={{
                position: "fixed",
                bottom: isDesktop ? 24 : 22,
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 90,
                padding: "9px 16px",
                borderRadius: 10,
                background: T.card,
                border: `1px solid ${T.p}66`,
                color: T.white,
                fontSize: 13,
                fontWeight: 600,
                boxShadow: "0 10px 30px rgba(0,0,0,0.6)",
                whiteSpace: "nowrap",
              }}
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
  );

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
      {isDesktop ? (
        <DesktopWindowFrame
          T={T}
          onOpenInstaller={() => setInstallerOpen(true)}
          showWorkspaceControls={screen === "main" && isWide}
          workbenchOpen={workbenchOpen}
          onToggleWorkbench={() => {
            setSplitLounge(false);
            setWorkbenchOpen((v) => !v);
          }}
          splitLounge={splitLounge}
          onToggleSplitLounge={() => {
            setWorkbenchOpen(true);
            setSplitLounge((v) => !v);
          }}
          onOpenPalette={() => setPaletteOpen(true)}
        >
          {appContent}
        </DesktopWindowFrame>
      ) : (
        appContent
      )}
    </MotionConfig>
  );
}

/* ══ LOADING SCREEN ══ */
function LoadScreen({ T }: { T: ThemeTokens }) {
  return (
    <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            width: 92,
            height: 92,
            borderRadius: "50%",
            overflow: "hidden",
            margin: "0 auto 14px",
            background: "#04040E",
            border: "1px solid rgba(255, 255, 255, 0.16)",
            boxShadow: "0 8px 26px rgba(0, 0, 0, 0.72)",
          }}
        >
          <img
            src={BLAZE_LOGO_SRC}
            alt="Blaze"
            referrerPolicy="no-referrer"
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        </div>
        <div style={{ fontSize: 11, letterSpacing: "0.35em", color: T.p, marginBottom: 10, textTransform: "uppercase" }}>AURA</div>
        <div className="font-display" style={{ fontWeight: 900, fontSize: 48, letterSpacing: "0.1em", lineHeight: 1, marginBottom: 8, color: "#FFFFFF", animation: "blazeGlow 1.5s ease-in-out infinite" }}>
          BLAZE
        </div>
        <div style={{ display: "flex", gap: 7, justifyContent: "center", marginTop: 16 }}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ width: 8, height: 8, borderRadius: "50%", background: T.p, animation: `blink 1.3s ease-in-out ${i * 0.22}s infinite` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ══ AGE + T&C GATE ══ */
function GateScreen({
  T,
  isDesktop,
  onPass,
  ageVerified,
  setAgeVerified,
  tcAccepted,
  setTcAccepted,
}: {
  T: ThemeTokens;
  isDesktop: boolean;
  onPass: () => void;
  ageVerified: boolean;
  setAgeVerified: React.Dispatch<React.SetStateAction<boolean>>;
  tcAccepted: boolean;
  setTcAccepted: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const canPass = ageVerified && tcAccepted;

  const gateCard = (
    <Tilt3DCard
      T={T}
      maxTilt={4}
      style={{
        width: "100%",
        maxWidth: 440,
      }}
    >
      <BentoSurface
        T={T}
        spotlight
        hud
        style={{
          borderRadius: 20,
          padding: "28px 24px",
        }}
      >
        {!isDesktop && (
          <div style={{ textAlign: "center", marginBottom: 22 }}>
            <div style={{ animation: "float3D 4s ease-in-out infinite" }}>
              <BlazeFlameHero size="md" />
            </div>
            <p style={{ fontSize: 14, color: T.gray, lineHeight: 1.65, marginTop: 4 }}>
              I'm the person you wanna become.
            </p>
          </div>
        )}

        {isDesktop && (
          <div style={{ marginBottom: 18 }}>
            <div className="font-display" style={{ fontSize: 18, fontWeight: 800, color: T.white }}>
              Enter Workspace
            </div>
            <div style={{ fontSize: 12.5, color: T.dim, marginTop: 3 }}>
              Confirm age and terms to unlock your desktop session.
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setAgeVerified((v) => !v)}
          style={{
            width: "100%",
            textAlign: "left",
            display: "flex",
            alignItems: "center",
            gap: 14,
            marginBottom: 12,
            padding: "14px 16px",
            background: T.surface,
            border: `1px solid ${ageVerified ? T.gold : T.border}`,
            borderRadius: 14,
            color: T.white,
            transition: "border-color .15s",
          }}
        >
          <span style={{ width: 22, height: 22, borderRadius: 6, border: `2px solid ${ageVerified ? T.gold : T.muted}`, background: ageVerified ? T.gold : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "#000" }}>
            {ageVerified && <Check size={14} strokeWidth={3} />}
          </span>
          <span>
            <span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>I am 18 or older</span>
            <span style={{ display: "block", fontSize: 12, color: T.dim, marginTop: 2 }}>This experience is for adults only</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTcAccepted((v) => !v)}
          style={{
            width: "100%",
            textAlign: "left",
            display: "flex",
            alignItems: "center",
            gap: 14,
            marginBottom: 22,
            padding: "14px 16px",
            background: T.surface,
            border: `1px solid ${tcAccepted ? T.gold : T.border}`,
            borderRadius: 14,
            color: T.white,
            transition: "border-color .15s",
          }}
        >
          <span style={{ width: 22, height: 22, borderRadius: 6, border: `2px solid ${tcAccepted ? T.gold : T.muted}`, background: tcAccepted ? T.gold : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "#000" }}>
            {tcAccepted && <Check size={14} strokeWidth={3} />}
          </span>
          <span>
            <span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>I accept the Terms &amp; Conditions</span>
            <span style={{ display: "block", fontSize: 11, color: T.dim, marginTop: 2, lineHeight: 1.5 }}>
              You are entering Blaze by Aura — your personal workspace for clarity, focus, and daily execution.
            </span>
          </span>
        </button>

        <button
          onClick={() => {
            if (canPass) onPass();
          }}
          disabled={!canPass}
          style={{
            width: "100%",
            padding: "15px",
            minHeight: 50,
            borderRadius: 14,
            border: "none",
            color: canPass ? "#05070E" : T.muted,
            fontWeight: 800,
            fontSize: 14,
            letterSpacing: "0.06em",
            background: canPass ? "linear-gradient(135deg,#FF4400,#FF8800,#FFB020)" : T.surface,
            boxShadow: canPass ? "0 4px 28px #FF660055" : "none",
            transition: "all .18s",
          }}
        >
          {canPass ? "Let's Go →" : "Check Both Boxes to Continue"}
        </button>
      </BentoSurface>
    </Tilt3DCard>
  );

  return (
    <div style={{ flex: 1, overflowY: "auto", display: "flex", alignItems: "center", justifyContent: "center", padding: isDesktop ? "32px 40px" : "32px 24px" }}>
      {isDesktop ? (
        <div
          style={{
            width: "100%",
            maxWidth: 960,
            display: "grid",
            gridTemplateColumns: "1.1fr 0.9fr",
            gap: 40,
            alignItems: "center",
          }}
        >
          <div style={{ paddingRight: 12 }}>
            <div style={{ display: "inline-block", animation: "float3D 4s ease-in-out infinite", marginBottom: 8 }}>
              <BlazeFlameHero size="lg" />
            </div>
            <h1 className="font-display" style={{ fontSize: 32, fontWeight: 900, lineHeight: 1.15, color: T.white, marginBottom: 10 }}>
              I'm the person you wanna become.
            </h1>
            <p style={{ fontSize: 14.5, color: T.gray, lineHeight: 1.65, marginBottom: 24, maxWidth: 440 }}>
              A dedicated desktop workspace built for deep focus, clear answers, live notes, and daily execution without distractions.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                { icon: <Clock size={15} />, title: "Side-by-Side Workbench", desc: "Run a Deep Work clock, Scratchpad, or The Lounge beside Chat." },
                { icon: <Target size={15} />, title: "War Room & Daily Sprint", desc: "Turn any conversation step into tracked daily execution." },
                { icon: <Command size={15} />, title: "Keyboard Command Flow", desc: "Use / slash commands, Ctrl+K palette, and instant Markdown export." },
              ].map((feat) => (
                <div
                  key={feat.title}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 12,
                    padding: "11px 14px",
                    borderRadius: 12,
                    background: `${T.card}CC`,
                    border: `1px solid ${T.border}`,
                  }}
                >
                  <span style={{ color: T.p, marginTop: 2, flexShrink: 0 }}>{feat.icon}</span>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: T.white }}>{feat.title}</div>
                    <div style={{ fontSize: 12, color: T.dim, marginTop: 2 }}>{feat.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>{gateCard}</div>
        </div>
      ) : (
        gateCard
      )}
    </div>
  );
}

/* ══ ONBOARDING ══ */
function Onboarding({ onDone, T, L }: { onDone: (answers: UserProfile) => void; T: ThemeTokens; L: LangStrings }) {
  const [step, setStep] = useState(-1);
  const [answers, setAnswers] = useState<UserProfile>({});
  const [val, setVal] = useState("");
  const [married, setMarried] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (step >= 0) {
      const timer = setTimeout(() => inputRef.current?.focus(), 180);
      return () => clearTimeout(timer);
    }
  }, [step]);

  const skipStep = () => {
    const updated: UserProfile = { ...answers, [QS[step].k]: "skipped" };
    setAnswers(updated);
    setVal("");
    if (step < QS.length - 1) setStep((s) => s + 1);
    else onDone({ ...updated, married: married ? "yes" : "no" });
  };

  const next = () => {
    if (step === -1) {
      setStep(0);
      return;
    }
    if (!val.trim() && !married) return;
    const updated: UserProfile = { ...answers, [QS[step].k]: val.trim() || "skipped" };
    setAnswers(updated);
    setVal("");
    if (step < QS.length - 1) setStep((s) => s + 1);
    else onDone({ ...updated, married: married ? "yes" : "no" });
  };

  const back = () => {
    if (step <= 0) return;
    const p = step - 1;
    setStep(p);
    const prev = answers[QS[p].k];
    setVal(prev === "skipped" ? "" : prev || "");
  };

  const isMarriageQ = step >= 0 && Boolean(QS[step]?.marriageQ);
  const showInput = !(isMarriageQ && married);
  const canNext = isMarriageQ ? married || val.trim().length > 0 : val.trim().length > 0;

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", position: "relative" }}>
      {step >= 0 && (
        <div style={{ height: 3, background: T.border, flexShrink: 0 }}>
          <div style={{ height: "100%", width: `${((step + 1) / QS.length) * 100}%`, background: `linear-gradient(90deg,${T.red},${T.gold},${T.blue})`, transition: "width .25s cubic-bezier(.16,1,.3,1)" }} />
        </div>
      )}

      {step >= 0 && (
        <div style={{ position: "absolute", top: 16, right: 20, zIndex: 10 }}>
          <button onClick={skipStep} style={{ background: "none", border: "none", color: T.gray, fontSize: 13, padding: "8px 12px" }}>
            {L.skip} →
          </button>
        </div>
      )}

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px 28px" }}>
        <AnimatePresence mode="wait">
          {step === -1 ? (
            <motion.div
              key="intro"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              style={{ textAlign: "center", maxWidth: 420 }}
            >
              <div style={{ animation: "float3D 4s ease-in-out infinite" }}>
                <BlazeFlameHero size="md" />
              </div>
              <div style={{ color: T.gray, fontSize: 14, lineHeight: 1.85, marginTop: 8, marginBottom: 8 }}>
                I'm not any random person.<br />
                I'm your mentor. I'm your idol.<br />
                <span style={{ color: T.white, fontWeight: 600 }}>I'm the person you wanna become.</span>
              </div>
              <div style={{ color: T.dim, fontSize: 12, marginBottom: 26 }}>7 quick questions — skip any at any time</div>
              <button
                onClick={() => setStep(0)}
                style={{ background: "linear-gradient(135deg,#FF4400,#FF8800,#FFB020)", border: "none", borderRadius: 14, color: "#000", padding: "14px 44px", fontWeight: 800, fontSize: 14, boxShadow: "0 4px 28px #FF660055", marginBottom: 12 }}
              >
                I'm Ready →
              </button>
              <div>
                <button onClick={() => onDone({ married: "no" })} style={{ background: "none", border: "none", color: T.muted, fontSize: 13, padding: "8px 14px" }}>
                  Skip all questions →
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={`q-${step}`}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              style={{ width: "100%", maxWidth: 400 }}
            >
              <div style={{ display: "flex", gap: 6, marginBottom: 24, justifyContent: "center" }}>
                {QS.map((_, i) => (
                  <div key={i} style={{ height: 4, borderRadius: 2, width: i === step ? 24 : 6, background: i < step ? T.gold : i === step ? T.p : T.muted, transition: "all .2s" }} />
                ))}
              </div>
              <div style={{ textAlign: "center", marginBottom: 22 }}>
                <div style={{ fontSize: 34, marginBottom: 10 }}>{QS[step].e}</div>
                <div style={{ fontSize: 12, color: T.dim, marginBottom: 8 }}>
                  Question {step + 1} of {QS.length}
                </div>
                <div className="font-display" style={{ fontWeight: 700, fontSize: 19, lineHeight: 1.4 }}>{QS[step].q}</div>
              </div>

              {isMarriageQ && (
                <button
                  type="button"
                  onClick={() => setMarried((v) => !v)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    marginBottom: 12,
                    padding: "12px 14px",
                    background: married ? `${T.gold}18` : T.surface,
                    border: `1px solid ${married ? T.gold : T.border}`,
                    borderRadius: 12,
                    color: married ? T.gold : T.gray,
                    fontSize: 13,
                    fontWeight: married ? 700 : 400,
                  }}
                >
                  <span style={{ width: 20, height: 20, borderRadius: 5, border: `2px solid ${married ? T.gold : T.muted}`, background: married ? T.gold : "transparent", display: "flex", alignItems: "center", justifyContent: "center", color: "#000" }}>
                    {married && <Check size={12} strokeWidth={3} />}
                  </span>
                  I'm already married 💍
                </button>
              )}

              {showInput && (
                <input
                  ref={inputRef}
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") next();
                  }}
                  placeholder={QS[step].ph}
                  style={{ width: "100%", padding: "14px 16px", background: T.surface, border: `1px solid ${T.border}`, borderRadius: 12, color: T.white, fontSize: 15, outline: "none", marginBottom: 14 }}
                />
              )}

              <button
                onClick={next}
                disabled={!canNext}
                style={{
                  width: "100%",
                  padding: "14px",
                  minHeight: 48,
                  borderRadius: 12,
                  border: "none",
                  color: canNext ? getAccentInk(T) : T.muted,
                  fontWeight: 800,
                  fontSize: 14,
                  background: canNext ? T.p : T.surface,
                  marginBottom: 8,
                }}
              >
                {step === QS.length - 1 ? L.build : L.next}
              </button>
              {step > 0 && (
                <button onClick={back} style={{ width: "100%", padding: "10px", background: "none", border: "none", color: T.muted, fontSize: 13 }}>
                  ← Back
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ══ DESKTOP SIDEBAR ══ */
function DesktopSidebar({
  tab,
  setTab,
  convs,
  activeId,
  setActiveId,
  onNew,
  onDelete,
  onPin,
  sessionSearch,
  setSessionSearch,
  themeId,
  onTheme,
  soundEnabled,
  onToggleSound,
  currentUser,
  isPro,
  onOpenAccount,
  onOpenPalette,
  T,
  L,
}: {
  tab: MainTab;
  setTab: (t: MainTab) => void;
  convs: Conversation[];
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  onNew: () => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
  onPin: (id: string, e: React.MouseEvent) => void;
  sessionSearch: string;
  setSessionSearch: (s: string) => void;
  themeId: ThemeId;
  onTheme: (id: ThemeId) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  currentUser: User | null;
  isPro: boolean;
  onOpenAccount: () => void;
  onOpenPalette: () => void;
  T: ThemeTokens;
  L: LangStrings;
}) {
  const navItems: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
    { id: "chat", label: L.chat, icon: <MessageSquare size={16} /> },
    { id: "life", label: L.life, icon: <Activity size={16} /> },
    { id: "warroom", label: L.warroom, icon: <Target size={16} /> },
    { id: "sprint", label: L.sprint, icon: <Flame size={16} /> },
    { id: "studio", label: L.studio, icon: <Layers size={16} /> },
    { id: "lounge", label: `The ${L.lounge}`, icon: <Coffee size={16} /> },
  ];

  return (
    <aside
      style={{
        width: 272,
        flexShrink: 0,
        background: `${T.surface}DF`,
        backdropFilter: "blur(16px)",
        borderRight: `1px solid ${T.border}`,
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
      }}
    >
      <div style={{ padding: "16px 16px 12px", borderBottom: `1px solid ${T.border}` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                overflow: "hidden",
                background: "#04040E",
                border: "1px solid rgba(255, 255, 255, 0.16)",
                boxShadow: "0 2px 10px rgba(0, 0, 0, 0.55)",
                flexShrink: 0,
              }}
            >
              <img
                src={BLAZE_LOGO_SRC}
                alt="Blaze"
                referrerPolicy="no-referrer"
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 7 }}>
              <span
                className="font-display"
                style={{
                  fontWeight: 900,
                  fontSize: 20,
                  letterSpacing: "0.1em",
                  backgroundImage: `linear-gradient(135deg,${T.p},${T.white} 65%,${T.p})`,
                  backgroundClip: "text",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  display: "inline-block",
                  whiteSpace: "nowrap",
                }}
              >
                BLAZE
              </span>
              <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: "0.18em", color: T.dim, textTransform: "uppercase" }}>
                BY AURA
              </span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              onClick={onOpenPalette}
              title="Command Palette (Ctrl/Cmd + K)"
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: T.card,
                border: `1px solid ${T.border}`,
                color: T.gray,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Command size={14} />
            </button>
            <button
              onClick={onToggleSound}
              title={soundEnabled ? "Mute sounds" : "Enable sounds"}
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: T.card,
                border: `1px solid ${T.border}`,
                color: soundEnabled ? T.p : T.muted,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
          </div>
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={onNew}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            padding: "10px 14px",
            minHeight: 40,
            borderRadius: 10,
            border: "none",
            background: T.p,
            color: getAccentInk(T),
            fontWeight: 800,
            fontSize: 13,
            whiteSpace: "nowrap",
            boxShadow: `0 4px 18px ${T.p}33`,
          }}
        >
          <Plus size={16} />
          {L.newSession}
        </motion.button>
      </div>

      <nav style={{ padding: "10px 10px 8px", display: "flex", flexDirection: "column", gap: 3, borderBottom: `1px solid ${T.border}` }}>
        {navItems.map((item) => {
          const active = tab === item.id;
          return (
            <motion.button
              key={item.id}
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setTab(item.id)}
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "9px 12px",
                minHeight: 38,
                borderRadius: 9,
                border: "none",
                background: "transparent",
                color: active ? T.p : T.gray,
                fontWeight: active ? 700 : 500,
                fontSize: 13,
                textAlign: "left",
                whiteSpace: "nowrap",
                overflow: "hidden",
                transition: "color .12s",
              }}
            >
              {active && (
                <motion.div
                  layoutId="desktop-nav-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: 9,
                    background: `${T.p}1D`,
                    border: `1px solid ${T.p}44`,
                    zIndex: 0,
                  }}
                />
              )}
              <span style={{ position: "relative", zIndex: 1, display: "inline-flex", alignItems: "center", gap: 10 }}>
                {item.icon}
                <span>{item.label}</span>
              </span>
            </motion.button>
          );
        })}
      </nav>

      <div style={{ padding: "8px 12px 6px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderRadius: 8, background: T.card, border: `1px solid ${T.border}` }}>
          <Search size={14} style={{ color: T.muted, flexShrink: 0 }} />
          <input
            value={sessionSearch}
            onChange={(e) => setSessionSearch(e.target.value)}
            placeholder="Search chats…"
            style={{ width: "100%", background: "transparent", border: "none", color: T.white, fontSize: 12, outline: "none" }}
          />
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "6px 10px 12px" }}>
        {convs.length === 0 ? (
          <div style={{ padding: "20px 10px", fontSize: 12, color: T.dim, textAlign: "center" }}>
            {L.noSessions}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {convs.map((c) => {
              const isSelected = tab === "chat" && activeId === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => {
                    setActiveId(c.id);
                    setTab("chat");
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "9px 10px",
                    borderRadius: 9,
                    background: isSelected ? T.card : "transparent",
                    border: `1px solid ${isSelected ? T.border : "transparent"}`,
                    cursor: "pointer",
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: isSelected ? 600 : 400, color: isSelected ? T.white : T.gray, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {c.title}
                    </div>
                    <div className="font-mono-num" style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>
                      {c.messages.length} msg · {fmtDate(c.updatedAt)}
                    </div>
                  </div>
                  <button
                    onClick={(e) => onPin(c.id, e)}
                    title={c.pinned ? "Unpin" : "Pin session"}
                    style={{ background: "none", border: "none", color: c.pinned ? T.p : T.muted, padding: 4, display: "flex", alignItems: "center" }}
                  >
                    <Pin size={13} />
                  </button>
                  <button
                    onClick={(e) => onDelete(c.id, e)}
                    title="Delete session"
                    style={{ background: "none", border: "none", color: T.muted, padding: 4, display: "flex", alignItems: "center" }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ChatGPT-Style Left Footer Column: Pro + Settings + Theme + Account */}
      <div style={{ padding: "10px 12px", borderTop: `1px solid ${T.border}`, display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          <button
            onClick={() => setTab("settings")}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              padding: "8px 10px",
              borderRadius: 9,
              border: `1px solid ${tab === "settings" ? T.p : T.border}`,
              background: tab === "settings" ? `${T.p}1D` : T.card,
              color: tab === "settings" ? T.p : T.gray,
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            <Settings size={14} />
            <span>{L.settings}</span>
          </button>

          <button
            onClick={() => setTab("pro")}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              padding: "8px 10px",
              borderRadius: 9,
              border: `1px solid ${tab === "pro" ? T.p : isPro ? "#22CC7755" : T.border}`,
              background: tab === "pro" ? `${T.p}1D` : isPro ? "#22CC7714" : T.card,
              color: isPro ? "#22CC77" : T.p,
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            <Zap size={14} />
            <span>{isPro ? "★ PRO" : L.pro}</span>
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 2 }}>
          <div style={{ display: "flex", gap: 6 }}>
            {Object.values(THEMES).map((th) => {
              const active = themeId === th.id;
              return (
                <button
                  key={th.id}
                  onClick={() => onTheme(th.id)}
                  title={th.name}
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: "50%",
                    background: th.p,
                    border: active ? "2px solid #fff" : "2px solid transparent",
                  }}
                />
              );
            })}
          </div>
          <button
            onClick={onOpenAccount}
            style={{ background: "none", border: "none", color: T.dim, fontSize: 11.5, fontWeight: 600, maxWidth: 128, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          >
            {currentUser ? currentUser.displayName || currentUser.email : "Sign in"}
          </button>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <PWAInstallButton T={T} compact />
        </div>
      </div>
    </aside>
  );
}

/* ══ MOBILE SLIDE-OUT SIDE COLUMN (CHATGPT-STYLE NAV + SETTINGS + PRO + CHATS) ══ */
function MobileSideDrawer({
  open,
  onClose,
  tab,
  setTab,
  convs,
  activeId,
  setActiveId,
  onNew,
  onDelete,
  onPin,
  sessionSearch,
  setSessionSearch,
  themeId,
  onTheme,
  soundEnabled,
  onToggleSound,
  currentUser,
  isPro,
  onOpenAccount,
  onOpenPalette,
  T,
  L,
}: {
  open: boolean;
  onClose: () => void;
  tab: MainTab;
  setTab: (t: MainTab) => void;
  convs: Conversation[];
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  onNew: () => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
  onPin: (id: string, e: React.MouseEvent) => void;
  sessionSearch: string;
  setSessionSearch: (s: string) => void;
  themeId: ThemeId;
  onTheme: (id: ThemeId) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  currentUser: User | null;
  isPro: boolean;
  onOpenAccount: () => void;
  onOpenPalette: () => void;
  T: ThemeTokens;
  L: LangStrings;
}) {
  const navItems: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
    { id: "chat", label: L.chat, icon: <MessageSquare size={15} /> },
    { id: "life", label: L.life, icon: <Activity size={15} /> },
    { id: "warroom", label: L.warroom, icon: <Target size={15} /> },
    { id: "sprint", label: L.sprint, icon: <Flame size={15} /> },
    { id: "studio", label: L.studio, icon: <Layers size={15} /> },
    { id: "lounge", label: `The ${L.lounge}`, icon: <Coffee size={15} /> },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 75,
            background: "rgba(0,0,0,0.65)",
            backdropFilter: "blur(5px)",
            display: "flex",
          }}
        >
          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(308px, 84vw)",
              height: "100%",
              background: T.surface,
              borderRight: `1px solid ${T.border}`,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              boxShadow: "14px 0 44px rgba(0,0,0,0.65)",
            }}
          >
            <div style={{ padding: "14px 14px 12px", borderBottom: `1px solid ${T.border}` }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: "50%",
                      overflow: "hidden",
                      background: "#04040E",
                      border: "1px solid rgba(255, 255, 255, 0.16)",
                      boxShadow: "0 2px 8px rgba(0, 0, 0, 0.5)",
                      flexShrink: 0,
                    }}
                  >
                    <img
                      src={BLAZE_LOGO_SRC}
                      alt="Blaze"
                      referrerPolicy="no-referrer"
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  </div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 7 }}>
                    <span
                      className="font-display"
                      style={{
                        fontWeight: 900,
                        fontSize: 19,
                        letterSpacing: "0.1em",
                        backgroundImage: `linear-gradient(135deg,${T.p},${T.white} 65%,${T.p})`,
                        backgroundClip: "text",
                        WebkitBackgroundClip: "text",
                        WebkitTextFillColor: "transparent",
                        display: "inline-block",
                      }}
                    >
                      BLAZE
                    </span>
                    <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: "0.16em", color: T.dim, textTransform: "uppercase" }}>
                      BY AURA
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button
                    onClick={() => {
                      onClose();
                      onOpenPalette();
                    }}
                    aria-label="Command palette"
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 8,
                      background: T.card,
                      border: `1px solid ${T.border}`,
                      color: T.gray,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Command size={14} />
                  </button>
                  <button
                    onClick={onToggleSound}
                    aria-label="Toggle sound"
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 8,
                      background: T.card,
                      border: `1px solid ${T.border}`,
                      color: soundEnabled ? T.p : T.muted,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  </button>
                  <button
                    onClick={onClose}
                    aria-label="Close side menu"
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 8,
                      background: T.card,
                      border: `1px solid ${T.border}`,
                      color: T.gray,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              <button
                onClick={() => {
                  onNew();
                  onClose();
                }}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "10px 14px",
                  minHeight: 40,
                  borderRadius: 10,
                  border: "none",
                  background: T.p,
                  color: getAccentInk(T),
                  fontWeight: 800,
                  fontSize: 13.5,
                }}
              >
                <Plus size={16} />
                {L.newSession}
              </button>
            </div>

            {/* Clean Left Navigation Grid */}
            <div style={{ padding: "10px 10px 6px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5, borderBottom: `1px solid ${T.border}` }}>
              {navItems.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setTab(item.id);
                      onClose();
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 7,
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: `1px solid ${active ? T.p : T.border}`,
                      background: active ? `${T.p}1D` : T.card,
                      color: active ? T.p : T.gray,
                      fontSize: 12,
                      fontWeight: active ? 700 : 500,
                      textAlign: "left",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                    }}
                  >
                    {item.icon}
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Search & All Chats */}
            <div style={{ padding: "10px 12px 6px" }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: T.muted, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6, paddingLeft: 2 }}>
                Chats ({convs.length})
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 9, background: T.card, border: `1px solid ${T.border}` }}>
                <Search size={14} style={{ color: T.muted, flexShrink: 0 }} />
                <input
                  value={sessionSearch}
                  onChange={(e) => setSessionSearch(e.target.value)}
                  placeholder="Search chats…"
                  style={{ width: "100%", background: "transparent", border: "none", color: T.white, fontSize: 12.5, outline: "none" }}
                />
              </div>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: "6px 10px 12px" }}>
              {convs.length === 0 ? (
                <div style={{ padding: "24px 12px", fontSize: 12.5, color: T.dim, textAlign: "center" }}>
                  {L.noSessions}
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {convs.map((c) => {
                    const isSelected = tab === "chat" && activeId === c.id;
                    return (
                      <div
                        key={c.id}
                        onClick={() => {
                          setActiveId(c.id);
                          setTab("chat");
                          onClose();
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "10px 10px",
                          borderRadius: 10,
                          background: isSelected ? T.card : "transparent",
                          border: `1px solid ${isSelected ? T.border : "transparent"}`,
                          cursor: "pointer",
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: isSelected ? 600 : 400, color: isSelected ? T.white : T.gray, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {c.title}
                          </div>
                          <div className="font-mono-num" style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>
                            {c.messages.length} msg · {fmtDate(c.updatedAt)}
                          </div>
                        </div>
                        <button
                          onClick={(e) => onPin(c.id, e)}
                          title={c.pinned ? "Unpin" : "Pin session"}
                          style={{ background: "none", border: "none", color: c.pinned ? T.p : T.muted, padding: 5, display: "flex", alignItems: "center" }}
                        >
                          <Pin size={14} />
                        </button>
                        <button
                          onClick={(e) => onDelete(c.id, e)}
                          title="Delete session"
                          style={{ background: "none", border: "none", color: T.muted, padding: 5, display: "flex", alignItems: "center" }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom Left Column: Settings + Pro + Account + Theme (ChatGPT style) */}
            <div style={{ padding: "10px 12px", borderTop: `1px solid ${T.border}`, display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                <button
                  onClick={() => {
                    setTab("settings");
                    onClose();
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    padding: "9px 10px",
                    borderRadius: 9,
                    border: `1px solid ${tab === "settings" ? T.p : T.border}`,
                    background: tab === "settings" ? `${T.p}1D` : T.card,
                    color: tab === "settings" ? T.p : T.white,
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  <Settings size={14} />
                  <span>{L.settings}</span>
                </button>
                <button
                  onClick={() => {
                    setTab("pro");
                    onClose();
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    padding: "9px 10px",
                    borderRadius: 9,
                    border: `1px solid ${tab === "pro" ? T.p : isPro ? "#22CC7755" : T.border}`,
                    background: tab === "pro" ? `${T.p}1D` : isPro ? "#22CC7714" : T.card,
                    color: isPro ? "#22CC77" : T.p,
                    fontSize: 12.5,
                    fontWeight: 800,
                  }}
                >
                  <Zap size={14} />
                  <span>{isPro ? "★ PRO" : L.pro}</span>
                </button>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", gap: 7 }}>
                  {Object.values(THEMES).map((th) => {
                    const active = themeId === th.id;
                    return (
                      <button
                        key={th.id}
                        onClick={() => onTheme(th.id)}
                        title={th.name}
                        style={{
                          width: 21,
                          height: 21,
                          borderRadius: "50%",
                          background: th.p,
                          border: active ? "2px solid #fff" : "2px solid transparent",
                        }}
                      />
                    );
                  })}
                </div>
                <button
                  onClick={() => {
                    onOpenAccount();
                    onClose();
                  }}
                  style={{ background: "none", border: "none", color: T.dim, fontSize: 12, fontWeight: 600, maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                >
                  {currentUser ? currentUser.displayName || currentUser.email : "Sign In"}
                </button>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.14em", color: T.muted, textTransform: "uppercase" }}>
                  Aura Studio
                </span>
                <PWAInstallButton T={T} compact />
              </div>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ══ CLEAN MINIMAL TOP BAR (CHATGPT-STYLE) ══ */
function TopBar({
  isDesktop,
  tab,
  conv,
  onBack,
  onNew,
  onOpenDrawer,
  editingTitleId,
  editingTitleVal,
  setEditingTitleVal,
  onStartEdit,
  onCommitEdit,
  currentUser,
  onOpenAccount,
  T,
  L,
}: {
  isDesktop: boolean;
  tab: MainTab;
  conv: Conversation | null;
  onBack: () => void;
  onNew: () => void;
  onOpenDrawer: () => void;
  editingTitleId: string | null;
  editingTitleVal: string;
  setEditingTitleVal: (v: string) => void;
  onStartEdit: () => void;
  onCommitEdit: () => void;
  currentUser: User | null;
  onOpenAccount: () => void;
  T: ThemeTokens;
  L: LangStrings;
}) {
  const inConv = tab === "chat" && conv;
  const sectionLabel =
    tab === "life"
      ? L.life
      : tab === "studio"
      ? "Media & PDF Studio"
      : tab === "lounge"
      ? `The ${L.lounge}`
      : tab === "warroom"
      ? L.warroom
      : tab === "sprint"
      ? L.sprint
      : tab === "pro"
      ? "Blaze Features & Pro"
      : tab === "settings"
      ? L.settings
      : "Blaze";

  return (
    <header
      style={{
        height: 50,
        minHeight: 50,
        padding: "0 14px",
        background: `${T.bg}CC`,
        backdropFilter: "blur(12px)",
        borderBottom: `1px solid ${T.border}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        flexShrink: 0,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, flex: 1 }}>
        {!isDesktop && (
          <button
            onClick={onOpenDrawer}
            aria-label="Open menu"
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              background: T.surface,
              border: `1px solid ${T.border}`,
              color: T.white,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <PanelLeft size={16} />
          </button>
        )}

        {!isDesktop && inConv && (
          <button
            onClick={onBack}
            aria-label="Back to home"
            style={{ background: "none", border: "none", color: T.p, fontSize: 22, lineHeight: 1, minWidth: 26, minHeight: 34, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
          >
            ‹
          </button>
        )}

        {inConv ? (
          editingTitleId === conv.id ? (
            <input
              autoFocus
              value={editingTitleVal}
              onChange={(e) => setEditingTitleVal(e.target.value)}
              onBlur={onCommitEdit}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "Escape") onCommitEdit();
              }}
              style={{
                background: T.surface,
                border: `1px solid ${T.p}`,
                borderRadius: 8,
                color: T.white,
                padding: "4px 10px",
                fontSize: 14,
                fontWeight: 600,
                maxWidth: 340,
                width: "100%",
              }}
            />
          ) : (
            <button
              onClick={onStartEdit}
              title="Tap to rename session"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                background: "none",
                border: "none",
                color: T.white,
                fontWeight: 700,
                fontSize: 14,
                minWidth: 0,
                maxWidth: "100%",
              }}
            >
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{conv.title}</span>
              <Edit3 size={12} style={{ color: T.muted, flexShrink: 0 }} />
            </button>
          )
        ) : !isDesktop ? (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <div
              style={{
                width: 26,
                height: 26,
                borderRadius: "50%",
                overflow: "hidden",
                background: "#04040E",
                border: "1px solid rgba(255, 255, 255, 0.16)",
                flexShrink: 0,
              }}
            >
              <img
                src={BLAZE_LOGO_SRC}
                alt="Blaze"
                referrerPolicy="no-referrer"
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
            <span
              className="font-display"
              style={{
                fontWeight: 900,
                fontSize: 17,
                letterSpacing: "0.08em",
                backgroundImage: `linear-gradient(135deg,${T.p},${T.white} 65%,${T.p})`,
                backgroundClip: "text",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                display: "inline-block",
                whiteSpace: "nowrap",
              }}
            >
              {tab === "chat" ? "BLAZE" : sectionLabel}
            </span>
          </div>
        ) : (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            {tab === "chat" && (
              <div
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  overflow: "hidden",
                  background: "#04040E",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                  flexShrink: 0,
                }}
              >
                <img
                  src={BLAZE_LOGO_SRC}
                  alt="Blaze"
                  referrerPolicy="no-referrer"
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
              </div>
            )}
            <span style={{ fontSize: 14, fontWeight: 600, color: T.gray, whiteSpace: "nowrap" }}>{sectionLabel}</span>
          </div>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        {inConv && (
          <button
            onClick={onNew}
            title="New Chat"
            aria-label="New chat"
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              background: T.surface,
              border: `1px solid ${T.border}`,
              color: T.p,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Plus size={16} />
          </button>
        )}

        <button
          onClick={onOpenAccount}
          title={currentUser ? `Signed in: ${currentUser.email}` : "Account & Sign In"}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: currentUser && !isDesktop ? "0 7px" : "5px 9px",
            minHeight: 34,
            borderRadius: 9,
            background: T.surface,
            border: `1px solid ${currentUser ? T.p + "55" : T.border}`,
            color: currentUser ? T.white : T.gray,
            fontSize: 12,
            fontWeight: 600,
            whiteSpace: "nowrap",
          }}
        >
          {currentUser ? (
            <>
              <span
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: "50%",
                  background: T.p,
                  color: "#000",
                  fontSize: 10.5,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {(currentUser.email || "U")[0].toUpperCase()}
              </span>
              {isDesktop && (
                <span style={{ maxWidth: 110, overflow: "hidden", textOverflow: "ellipsis" }}>
                  {currentUser.displayName || currentUser.email}
                </span>
              )}
            </>
          ) : (
            <>
              <LogIn size={13} style={{ color: T.p }} />
              {isDesktop && <span>Sign In</span>}
            </>
          )}
        </button>
      </div>
    </header>
  );
}

/* ══ HOME / HERO PANE ══ */
function HomePane({
  convs,
  goals,
  sprintTasks,
  notesCount,
  onNew,
  onSelectConv,
  onToggleTask,
  onStartFocus,
  onOpenNotes,
  onOpenWarRoom,
  onOpenSprint,
  onOpenStudio,
  onOpenDrawer,
  onQuickStart,
  showLegends,
  T,
  L,
  isDesktop,
}: {
  convs: Conversation[];
  goals: GoalItem[];
  sprintTasks: SprintTask[];
  notesCount: number;
  onNew: () => void;
  onSelectConv: (id: string) => void;
  onToggleTask: (id: string, e?: React.MouseEvent<HTMLElement>) => void;
  onStartFocus: () => void;
  onOpenNotes: () => void;
  onOpenWarRoom: () => void;
  onOpenSprint: () => void;
  onOpenStudio: (mode: StudioMode) => void;
  onOpenDrawer: () => void;
  onQuickStart: (prompt: string) => void;
  showLegends: boolean;
  T: ThemeTokens;
  L: LangStrings;
  isDesktop: boolean;
}) {
  const initialPair = getDailyTagline();
  const initialIdx = Math.max(0, TAGLINES.findIndex(([a]) => a === initialPair[0]));
  const [phraseIdx, setPhraseIdx] = useState(initialIdx);
  const [heroHover, setHeroHover] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPhraseIdx((i) => (i + 1) % TAGLINES.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, []);

  const [l1, l2] = TAGLINES[phraseIdx] || initialPair;
  const recentConvs = convs.slice(0, 4);
  const topGoal = goals[0];
  const topPct = topGoal?.milestones.length
    ? Math.round((topGoal.milestones.filter((m) => m.done).length / topGoal.milestones.length) * 100)
    : 0;
  const openTasks = sprintTasks.filter((t) => !t.done);
  const sprintDone = sprintTasks.filter((t) => t.done).length;
  const sprintPct = sprintTasks.length ? Math.round((sprintDone / sprintTasks.length) * 100) : 0;
  const sevenDay = useMemo(() => computeSevenDaySeries(convs, sprintTasks), [convs, sprintTasks]);
  const accentInk = getAccentInk(T);

  if (isDesktop) {
    return (
      <div style={{ flex: 1, overflowY: "auto", padding: "24px 28px 40px" }}>
        <div style={{ maxWidth: 1040, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.15fr 0.85fr",
              gap: 20,
              alignItems: "stretch",
            }}
          >
            {/* Left Column: Launchpad + Recent Sessions */}
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <Tilt3DCard T={T} maxTilt={3}>
                <BentoSurface
                  T={T}
                  spotlight
                  hud
                  style={{
                    borderRadius: 16,
                    padding: "24px 24px 26px",
                  }}
                >
                  <div
                    onMouseEnter={() => setHeroHover(true)}
                    onMouseLeave={() => setHeroHover(false)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 24,
                    }}
                  >
                    <div
                      style={{
                        position: "relative",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        width: 196,
                        height: 176,
                        animation: "float3D 4.5s ease-in-out infinite",
                      }}
                    >
                      {/* Triple-ring 3D Orbital Gyroscope Stage (Desktop) */}
                      <div
                        style={{
                          position: "absolute",
                          width: 224,
                          height: 224,
                          borderRadius: "50%",
                          border: `1.5px solid ${T.p}44`,
                          boxShadow: `0 0 36px ${T.p}24, inset 0 0 24px ${T.p}16`,
                          animation: `orbitSpin3D ${heroHover ? "7s" : "13s"} linear infinite`,
                          pointerEvents: "none",
                        }}
                      />
                      <div
                        style={{
                          position: "absolute",
                          width: 182,
                          height: 182,
                          borderRadius: "50%",
                          border: `1.5px dashed ${T.blue}4C`,
                          animation: `orbitCounter3D ${heroHover ? "9s" : "17s"} linear infinite`,
                          pointerEvents: "none",
                        }}
                      />
                      <div
                        style={{
                          position: "absolute",
                          width: 148,
                          height: 148,
                          borderRadius: "50%",
                          border: `1px solid ${T.gold}33`,
                          animation: `orbitSpin3D ${heroHover ? "6s" : "11s"} linear infinite reverse`,
                          pointerEvents: "none",
                        }}
                      />
                      <BlazeFlameHero size="md" />
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        onClick={() => setPhraseIdx((i) => (i + 1) % TAGLINES.length)}
                        title="Click for next line"
                        style={{ marginBottom: 14, minHeight: 48, cursor: "pointer" }}
                      >
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={phraseIdx}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          >
                            <div style={{ fontSize: 12.5, color: T.dim }}>{l1}</div>
                            <div className="font-display" style={{ fontSize: 20, fontWeight: 800, color: T.white, marginTop: 2 }}>
                              {l2}
                            </div>
                          </motion.div>
                        </AnimatePresence>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <motion.button
                          whileHover={{ scale: 1.03, boxShadow: `0 6px 24px ${T.p}55` }}
                          whileTap={{ scale: 0.96 }}
                          onClick={onNew}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8,
                            background: T.p,
                            border: "none",
                            borderRadius: 10,
                            color: accentInk,
                            fontWeight: 800,
                            fontSize: 13.5,
                            padding: "11px 20px",
                          }}
                        >
                          <Plus size={16} />
                          {L.newSession}
                        </motion.button>

                        <motion.button
                          whileHover={{ scale: 1.03, borderColor: `${T.p}77` }}
                          whileTap={{ scale: 0.96 }}
                          onClick={onStartFocus}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            background: T.surface,
                            border: `1px solid ${T.border}`,
                            borderRadius: 10,
                            color: T.white,
                            fontWeight: 600,
                            fontSize: 12.5,
                            padding: "11px 14px",
                          }}
                        >
                          <Clock size={14} style={{ color: T.p }} />
                          <span>25m Focus</span>
                        </motion.button>

                        <motion.button
                          whileHover={{ scale: 1.03, borderColor: `${T.p}77` }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => onOpenStudio("image")}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            background: T.surface,
                            border: `1px solid ${T.border}`,
                            borderRadius: 10,
                            color: T.white,
                            fontWeight: 600,
                            fontSize: 12.5,
                            padding: "11px 13px",
                          }}
                        >
                          <Wand2 size={14} style={{ color: T.p }} />
                          <span>Image</span>
                        </motion.button>

                        <motion.button
                          whileHover={{ scale: 1.03, borderColor: `${T.p}77` }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => onOpenStudio("pdf")}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            background: T.surface,
                            border: `1px solid ${T.border}`,
                            borderRadius: 10,
                            color: T.white,
                            fontWeight: 600,
                            fontSize: 12.5,
                            padding: "11px 13px",
                          }}
                        >
                          <FileText size={14} style={{ color: T.gold }} />
                          <span>PDF</span>
                        </motion.button>
                      </div>
                    </div>
                  </div>
                </BentoSurface>
              </Tilt3DCard>

              {/* Recent Conversations Quick Resume */}
              <BentoSurface
                T={T}
                style={{
                  borderRadius: 16,
                  padding: 18,
                  flex: 1,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: T.gray, letterSpacing: "0.04em", textTransform: "uppercase" }}>
                    Resume Session ({convs.length})
                  </span>
                  <span className="font-mono-num" style={{ fontSize: 11, color: T.dim }}>
                    Type / in chat for commands
                  </span>
                </div>

                {recentConvs.length === 0 ? (
                  <div style={{ padding: "22px 14px", borderRadius: 12, background: T.surface, border: `1px dashed ${T.border}`, textAlign: "center", color: T.dim, fontSize: 13 }}>
                    Start your first session above to build your workspace history.
                  </div>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}>
                    {recentConvs.map((c, idx) => (
                      <motion.div
                        key={c.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, delay: idx * 0.045 }}
                      >
                        <Tilt3DCard
                          T={T}
                          maxTilt={5}
                          onClick={() => onSelectConv(c.id)}
                          style={{
                            padding: "12px 13px",
                            borderRadius: 11,
                            background: T.surface,
                            border: `1px solid ${T.border}`,
                          }}
                        >
                          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                              <span style={{ fontSize: 13, fontWeight: 700, color: T.white, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {c.title}
                              </span>
                              <ArrowRight size={13} style={{ color: T.p, flexShrink: 0 }} />
                            </div>
                            <div className="font-mono-num" style={{ fontSize: 11, color: T.dim }}>
                              {c.messages.length} msgs · {fmtDate(c.updatedAt)}
                            </div>
                          </div>
                        </Tilt3DCard>
                      </motion.div>
                    ))}
                  </div>
                )}
              </BentoSurface>
            </div>

            {/* Right Column: Today's Execution Brief */}
            <BentoSurface
              T={T}
              spotlight
              style={{
                borderRadius: 16,
                padding: 18,
                display: "flex",
                flexDirection: "column",
                gap: 16,
                height: "100%",
              }}
            >
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: T.gray, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    Primary Target
                  </span>
                  <button onClick={onOpenWarRoom} style={{ background: "none", border: "none", color: T.p, fontSize: 12, fontWeight: 600 }}>
                    War Room →
                  </button>
                </div>
                {topGoal ? (
                  <div style={{ padding: 13, borderRadius: 12, background: T.surface, border: `1px solid ${T.border}` }}>
                    <div style={{ fontSize: 11, color: T.dim, marginBottom: 3 }}>
                      {topGoal.target} · {topGoal.deadline}
                    </div>
                    <div className="font-display" style={{ fontSize: 15, fontWeight: 700, color: T.white, marginBottom: 8 }}>
                      {topGoal.title}
                    </div>
                    <div style={{ height: 5, borderRadius: 3, background: T.bg, overflow: "hidden", marginBottom: 5 }}>
                      <motion.div
                        initial={false}
                        animate={{ width: `${topPct}%` }}
                        transition={{ type: "spring", stiffness: 260, damping: 28 }}
                        style={{ position: "relative", height: "100%", background: T.p, overflow: "hidden" }}
                      >
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)",
                            animation: "barShimmer 2.2s ease-in-out infinite",
                          }}
                        />
                      </motion.div>
                    </div>
                    <div className="font-mono-num" style={{ fontSize: 11.5, color: T.p, fontWeight: 700 }}>
                      {topPct}% cleared
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={onOpenWarRoom}
                    style={{
                      width: "100%",
                      padding: 13,
                      borderRadius: 12,
                      background: T.surface,
                      border: `1px dashed ${T.border}`,
                      color: T.gray,
                      fontSize: 12.5,
                      textAlign: "left",
                    }}
                  >
                    + Set your #1 target in War Room
                  </button>
                )}
              </div>

              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: T.gray, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    Open Sprint ({openTasks.length})
                  </span>
                  <button onClick={onOpenSprint} style={{ background: "none", border: "none", color: T.p, fontSize: 12, fontWeight: 600 }}>
                    Manage →
                  </button>
                </div>

                {sprintTasks.length === 0 ? (
                  <div style={{ padding: 13, borderRadius: 12, background: T.surface, border: `1px solid ${T.border}`, fontSize: 12, color: T.dim, lineHeight: 1.55 }}>
                    No sprint moves yet. Add moves in the Workbench Deck or pin any Blaze action step.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {sprintTasks.slice(0, 4).map((t) => (
                      <motion.button
                        key={t.id}
                        whileTap={{ scale: 0.98 }}
                        onClick={(e) => onToggleTask(t.id, e)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 9,
                          padding: "8px 10px",
                          borderRadius: 9,
                          background: T.surface,
                          border: `1px solid ${t.done ? `${T.p}44` : T.border}`,
                          color: t.done ? T.dim : T.white,
                          fontSize: 12.5,
                          textAlign: "left",
                          textDecoration: t.done ? "line-through" : "none",
                        }}
                      >
                        <motion.span
                          animate={{ scale: t.done ? [1, 1.28, 1] : 1 }}
                          transition={{ duration: 0.24 }}
                          style={{
                            width: 15,
                            height: 15,
                            borderRadius: 4,
                            border: `1.5px solid ${t.done ? T.p : T.muted}`,
                            background: t.done ? T.p : "transparent",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                            color: accentInk,
                          }}
                        >
                          {t.done && <Check size={10} strokeWidth={3} />}
                        </motion.span>
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.text}</span>
                      </motion.button>
                    ))}
                  </div>
                )}
              </div>

              <motion.button
                whileHover={{ y: -1, borderColor: `${T.p}77` }}
                whileTap={{ scale: 0.98 }}
                onClick={onOpenNotes}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 13px",
                  borderRadius: 10,
                  background: T.surface,
                  border: `1px solid ${T.border}`,
                  color: T.white,
                  fontSize: 12.5,
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                  <FileText size={14} style={{ color: T.p }} />
                  Workspace Scratchpad
                </span>
                <span className="font-mono-num" style={{ fontSize: 11.5, color: T.dim }}>
                  {notesCount} words →
                </span>
              </motion.button>
            </BentoSurface>
          </div>

          {/* 3-Column Real-Data Dark Bento Telemetry Row (Desktop) */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
            <BentoSurface T={T} hud onClick={onOpenSprint} style={{ padding: "14px 16px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: T.dim }}>
                    Daily Sprint
                  </div>
                  <div className="font-display" style={{ fontSize: 17, fontWeight: 800, color: T.white, marginTop: 3 }}>
                    {sprintDone}/{sprintTasks.length} Done
                  </div>
                  <div style={{ fontSize: 11.5, color: T.gray, marginTop: 2 }}>
                    {openTasks.length} remaining moves
                  </div>
                </div>
                <RadialGaugeRing pct={sprintPct} size={62} strokeWidth={6} T={T} />
              </div>
            </BentoSurface>

            <BentoSurface T={T} hud onClick={onOpenWarRoom} style={{ padding: "14px 16px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: T.dim }}>
                    War Room Target
                  </div>
                  <div className="font-display" style={{ fontSize: 16, fontWeight: 800, color: T.white, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {topGoal ? topGoal.title : "Set Primary Target"}
                  </div>
                  <div style={{ fontSize: 11.5, color: T.gray, marginTop: 2 }}>
                    {goals.length} active {goals.length === 1 ? "goal" : "goals"}
                  </div>
                </div>
                <RadialGaugeRing pct={topPct} size={62} strokeWidth={6} T={T} />
              </div>
            </BentoSurface>

            <BentoSurface T={T} spotlight style={{ padding: "14px 16px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: T.dim }}>
                  7-Day Momentum
                </span>
                <span className="font-mono-num" style={{ fontSize: 11.5, fontWeight: 700, color: T.p }}>
                  {sevenDay.total} pts
                </span>
              </div>
              <VelocitySparkline values={sevenDay.values} labels={sevenDay.labels} T={T} height={42} />
            </BentoSurface>
          </div>

          {showLegends && <LegendCarousel onRunPlaybook={onQuickStart} T={T} isDesktop={isDesktop} />}
        </div>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "16px 14px 32px" }}>
      <div style={{ maxWidth: 880, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
        {/* 3D Majestic Hero Stage */}
        <BentoSurface
          T={T}
          spotlight
          hud
          style={{
            borderRadius: 18,
            textAlign: "center",
            padding: "16px 12px 22px",
          }}
        >
          <div
            style={{
              position: "relative",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              animation: "float3D 4.5s ease-in-out infinite",
            }}
          >
            <div
              style={{
                position: "absolute",
                width: 240,
                height: 240,
                borderRadius: "50%",
                border: `1.5px solid ${T.p}44`,
                boxShadow: `0 0 34px ${T.p}22, inset 0 0 24px ${T.p}15`,
                animation: "orbitSpin3D 14s linear infinite",
                pointerEvents: "none",
              }}
            />
            <div
              style={{
                position: "absolute",
                width: 196,
                height: 196,
                borderRadius: "50%",
                border: `1px dashed ${T.blue}44`,
                animation: "orbitCounter3D 18s linear infinite",
                pointerEvents: "none",
              }}
            />
            <BlazeFlameHero size="md" />
          </div>

          <div
            onClick={() => setPhraseIdx((i) => (i + 1) % TAGLINES.length)}
            title="Tap for next line"
            style={{ marginTop: 4, marginBottom: 16, minHeight: 46, cursor: "pointer" }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={phraseIdx}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              >
                <div style={{ fontSize: 13, color: T.dim }}>{l1}</div>
                <div className="font-display" style={{ fontSize: 17, fontWeight: 800, color: T.white, marginTop: 3 }}>
                  {l2}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            onClick={onNew}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "linear-gradient(135deg,#FF4400,#FF8800,#FFB020)",
              border: "none",
              borderRadius: 12,
              color: "#05070E",
              fontWeight: 800,
              fontSize: 14,
              padding: "13px 28px",
              minHeight: 46,
              boxShadow: "0 6px 32px #FF660055",
            }}
          >
            <Plus size={17} />
            {L.newSession}
          </motion.button>

          <div style={{ marginTop: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
            <button
              onClick={onOpenDrawer}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 12px",
                borderRadius: 9,
                background: T.surface,
                border: `1px solid ${T.border}`,
                color: T.gray,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <PanelLeft size={14} style={{ color: T.p }} />
              <span>Chats ({convs.length}) &amp; {L.lounge}</span>
            </button>

            <button
              onClick={() => onOpenStudio("image")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "8px 11px",
                borderRadius: 9,
                background: T.surface,
                border: `1px solid ${T.border}`,
                color: T.white,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <Wand2 size={13} style={{ color: T.p }} />
              <span>Image</span>
            </button>

            <button
              onClick={() => onOpenStudio("pdf")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "8px 11px",
                borderRadius: 9,
                background: T.surface,
                border: `1px solid ${T.border}`,
                color: T.white,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <FileText size={13} style={{ color: T.gold }} />
              <span>PDF</span>
            </button>
          </div>
        </BentoSurface>

        {/* Mobile 2-Column Bento Telemetry Strip */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <BentoSurface T={T} hud onClick={onOpenSprint} style={{ padding: "12px 12px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", color: T.dim }}>
                  Sprint
                </div>
                <div className="font-display" style={{ fontSize: 14, fontWeight: 800, color: T.white, marginTop: 2 }}>
                  {sprintDone}/{sprintTasks.length} Done
                </div>
              </div>
              <RadialGaugeRing pct={sprintPct} size={48} strokeWidth={5} T={T} />
            </div>
          </BentoSurface>

          <BentoSurface T={T} spotlight style={{ padding: "12px 12px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", color: T.dim }}>
                7-Day Flow
              </span>
              <span className="font-mono-num" style={{ fontSize: 10.5, fontWeight: 700, color: T.p }}>
                {sevenDay.total}
              </span>
            </div>
            <VelocitySparkline values={sevenDay.values} T={T} height={34} />
          </BentoSurface>
        </div>

        {/* Pace Setters Carousel */}
        {showLegends && <LegendCarousel onRunPlaybook={onQuickStart} T={T} isDesktop={isDesktop} />}
      </div>
    </div>
  );
}

const SLASH_COMMANDS = [
  { cmd: "/studio", desc: "Open Image & PDF Studio", fill: "/studio" },
  { cmd: "/image", desc: "Generate or edit an image in Studio", fill: "/image" },
  { cmd: "/pdf", desc: "Create, inspect, or edit PDFs", fill: "/pdf" },
  { cmd: "/focus", desc: "Start a 25-minute Deep Work clock block", fill: "/focus" },
  { cmd: "/sprint", desc: "Add a task to Daily Sprint (/sprint <task>)", fill: "/sprint " },
  { cmd: "/note", desc: "Save a quick note to Desktop Scratchpad (/note <text>)", fill: "/note " },
  { cmd: "/lounge", desc: "Open The Lounge side-by-side", fill: "/lounge" },
  { cmd: "/goal", desc: "Open Goal War Room", fill: "/goal" },
  { cmd: "/export", desc: "Export this session as Markdown", fill: "/export" },
  { cmd: "/clear", desc: "Start a brand new session", fill: "/clear" },
];

/* ══ CHAT PANE ══ */
function ChatPane({
  conv,
  input,
  setInput,
  pendingAttachments,
  onAddAttachments,
  onRemoveAttachment,
  sending,
  onSend,
  onRunSlash,
  onRetry,
  onPinToSprint,
  onPinToNotes,
  onExportPdf,
  onOpenInStudio,
  onPreviewImage,
  onCopy,
  onKey,
  bottomRef,
  taRef,
  T,
  L,
  isDesktop,
  workbenchVisible,
  isPro,
  showToast,
  onOpenProModal,
  agentMode,
  setAgentMode,
}: {
  conv: Conversation;
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  pendingAttachments: ChatAttachment[];
  onAddAttachments: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  sending: boolean;
  onSend: () => void;
  onRunSlash: (cmd: string) => boolean;
  onRetry: () => void;
  onPinToSprint: (text: string) => void;
  onPinToNotes: (text: string) => void;
  onExportPdf: (text: string) => void;
  onOpenInStudio: (att: ChatAttachment) => void;
  onPreviewImage: (src: string, title: string) => void;
  onCopy: (text: string) => void;
  onKey: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  bottomRef: React.RefObject<HTMLDivElement | null>;
  taRef: React.RefObject<HTMLTextAreaElement | null>;
  T: ThemeTokens;
  L: LangStrings;
  isDesktop: boolean;
  workbenchVisible: boolean;
  isPro: boolean;
  showToast: (msg: string) => void;
  onOpenProModal: () => void;
  agentMode: AgentMode;
  setAgentMode: (mode: AgentMode) => void;
}) {
  const [focused, setFocused] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const canSend = (input.trim().length > 0 || pendingAttachments.length > 0) && !sending;
  const lastMsgIsAssistant = conv.messages[conv.messages.length - 1]?.role === "assistant";
  const maxLane = isDesktop ? (workbenchVisible ? 780 : 880) : 740;

  const trimmedSlash = input.trimStart();
  const showSlashMenu = trimmedSlash.startsWith("/") && !trimmedSlash.includes("\n") && !trimmedSlash.includes(" ");
  const filteredSlash = useMemo(() => {
    if (!showSlashMenu) return [];
    const q = trimmedSlash.toLowerCase();
    return SLASH_COMMANDS.filter((c) => c.cmd.startsWith(q));
  }, [showSlashMenu, trimmedSlash]);

  const applySlash = (item: (typeof SLASH_COMMANDS)[number]) => {
    if (item.fill.endsWith(" ")) {
      setInput(item.fill);
      taRef.current?.focus();
    } else {
      onRunSlash(item.cmd);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          e.preventDefault();
          setDragOver(false);
          onAddAttachments(e.dataTransfer.files);
        }
      }}
      style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", position: "relative" }}
    >
      {dragOver && (
        <div
          style={{
            position: "absolute",
            inset: 12,
            zIndex: 30,
            borderRadius: 16,
            background: `${T.card}EA`,
            border: `2px dashed ${T.p}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            pointerEvents: "none",
          }}
        >
          <Layers size={28} style={{ color: T.p }} />
          <div className="font-display" style={{ fontSize: 16, fontWeight: 800, color: T.white }}>
            Drop images or PDFs to analyze with Blaze
          </div>
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: isDesktop ? "20px 28px 12px" : "12px 12px 8px" }}>
        <div style={{ maxWidth: maxLane, margin: "0 auto" }}>
          {conv.messages.length === 0 && !sending && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28 }}
              style={{ padding: "48px 10px 24px", textAlign: "center" }}
            >
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: "50%",
                    overflow: "hidden",
                    background: "#04040E",
                    border: "1.5px solid rgba(255, 255, 255, 0.16)",
                    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.55)",
                  }}
                >
                  <img
                    src={BLAZE_LOGO_SRC}
                    alt="Blaze"
                    referrerPolicy="no-referrer"
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                </div>
              </div>
              <div className="font-display" style={{ fontWeight: 800, fontSize: 18, marginBottom: 6 }}>{L.mentorIn}</div>
              <div style={{ color: T.gray, fontSize: 13.5, lineHeight: 1.6 }}>
                {L.mentorSub}
              </div>
              {isDesktop && (
                <div style={{ marginTop: 12, fontSize: 12, color: T.dim }}>
                  Tip: Drop images or PDFs directly here, or type <span className="font-mono-num" style={{ color: T.p }}>/</span> (<span className="font-mono-num">/studio</span>, <span className="font-mono-num">/focus</span>, <span className="font-mono-num">/sprint</span>)
                </div>
              )}
            </motion.div>
          )}

          {conv.messages.map((m, i) => (
            <Bubble
              key={i}
              msg={m}
              T={T}
              isDesktop={isDesktop}
              isStreaming={sending && i === conv.messages.length - 1 && m.role === "assistant"}
              onCopy={() => onCopy(m.content)}
              onPin={() => onPinToSprint(m.content)}
              onPinToNotes={() => onPinToNotes(m.content)}
              onExportPdf={() => onExportPdf(m.content)}
              onOpenInStudio={onOpenInStudio}
              onPreviewImage={onPreviewImage}
              onRetry={m.err ? onRetry : undefined}
            />
          ))}
          {sending && !lastMsgIsAssistant && <TypingDots T={T} />}
          <div ref={bottomRef} style={{ height: 6 }} />
        </div>
      </div>

      <div style={{ position: "relative", padding: isDesktop ? "10px 28px 12px" : "8px 12px 10px", borderTop: `1px solid ${T.border}AA`, background: `${T.bg}E0`, backdropFilter: "blur(12px)", flexShrink: 0 }}>
        <input
          ref={imgInputRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: "none" }}
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onAddAttachments(e.target.files);
              e.target.value = "";
            }
          }}
        />
        <input
          ref={pdfInputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          style={{ display: "none" }}
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onAddAttachments(e.target.files);
              e.target.value = "";
            }
          }}
        />

        <AnimatePresence>
          {filteredSlash.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              style={{
                maxWidth: maxLane,
                margin: "0 auto 8px",
                background: T.card,
                border: `1px solid ${T.p}55`,
                borderRadius: 12,
                padding: 6,
                display: "flex",
                flexDirection: "column",
                gap: 3,
                boxShadow: `0 14px 36px rgba(0,0,0,0.55), 0 0 22px ${T.p}18`,
              }}
            >
              {filteredSlash.map((item, idx) => (
                <motion.button
                  key={item.cmd}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.025 }}
                  whileHover={{ x: 4, backgroundColor: `${T.p}18` }}
                  type="button"
                  onClick={() => applySlash(item)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    padding: "7px 10px",
                    borderRadius: 8,
                    border: "none",
                    background: "transparent",
                    color: T.white,
                    fontSize: 12.5,
                    textAlign: "left",
                  }}
                >
                  <span className="font-mono-num" style={{ fontWeight: 700, color: T.p }}>
                    {item.cmd}
                  </span>
                  <span style={{ color: T.gray, flex: 1 }}>{item.desc}</span>
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {pendingAttachments.length > 0 && (
          <div style={{ maxWidth: maxLane, margin: "0 auto 8px", display: "flex", flexWrap: "wrap", gap: 8 }}>
            {pendingAttachments.map((att) => (
              <div
                key={att.id}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "5px 8px",
                  borderRadius: 10,
                  background: T.card,
                  border: `1px solid ${T.p}55`,
                  maxWidth: 230,
                }}
              >
                {att.kind === "image" && att.dataUrl ? (
                  <img
                    src={att.dataUrl}
                    alt={att.name}
                    style={{ width: 28, height: 28, borderRadius: 6, objectFit: "cover", flexShrink: 0 }}
                  />
                ) : (
                  <FileText size={16} style={{ color: T.gold, flexShrink: 0 }} />
                )}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: T.white, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {att.name}
                  </div>
                  <div className="font-mono-num" style={{ fontSize: 10, color: T.dim }}>
                    {att.kind.toUpperCase()} · {Math.max(1, Math.round((att.sizeBytes ?? 0) / 1024))} KB
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenInStudio(att)}
                  title="Edit in Studio"
                  style={{ background: "none", border: "none", color: T.p, fontSize: 10.5, fontWeight: 700, padding: "2px 4px" }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  title="Remove attachment"
                  style={{ background: "none", border: "none", color: T.muted, display: "inline-flex", padding: 2 }}
                >
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div style={{ maxWidth: maxLane, margin: "0 auto 8px", display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 11, padding: "0 2px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <motion.button
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={() => {
                const el = document.getElementById("blaze-engine-modal-trigger");
                el?.click();
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "5px 12px",
                borderRadius: 14,
                background: agentMode === "thespian5" && isPro ? "rgba(255, 102, 0, 0.14)" : "rgba(255, 255, 255, 0.06)",
                border: `1px solid ${agentMode === "thespian5" && isPro ? "rgba(255, 102, 0, 0.45)" : "rgba(255, 255, 255, 0.12)"}`,
                color: "#FFFFFF",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
              }}
            >
              <span style={{ fontSize: 13 }}>{agentMode === "thespian5" && isPro ? "⚡" : "🍇"}</span>
              <span>{agentMode === "thespian5" && isPro ? "Thespian 5" : "Grape"}</span>
              <ChevronDown size={13} style={{ opacity: 0.65 }} />
            </motion.button>
          </div>
          {agentMode === "thespian5" && isPro && (
            <span className="font-mono-num" style={{ fontSize: 10, color: "#FF6600", fontWeight: 700 }}>
              ★ 1 Boss AI + 4 Sub-Agents Active
            </span>
          )}
        </div>

        <div style={{ maxWidth: maxLane, margin: "0 auto", display: "flex", gap: 6, alignItems: "flex-end" }}>
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() => imgInputRef.current?.click()}
            title="Upload image (PNG, JPG, WEBP)"
            style={{
              width: 38,
              height: 40,
              borderRadius: 10,
              background: T.surface,
              border: `1px solid ${T.border}`,
              color: T.p,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <ImageIcon size={16} />
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() => pdfInputRef.current?.click()}
            title="Upload PDF document"
            style={{
              width: 38,
              height: 40,
              borderRadius: 10,
              background: T.surface,
              border: `1px solid ${T.border}`,
              color: T.gold,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <FileText size={16} />
          </motion.button>

          <textarea
            ref={taRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={onKey}
            placeholder={isDesktop ? `${L.inputPh} (Drop image/PDF or type /)` : L.inputPh}
            rows={1}
            style={{
              flex: 1,
              background: T.surface,
              border: `1px solid ${focused ? `${T.p}99` : T.border}`,
              boxShadow: focused ? `0 0 0 1px ${T.p}44, 0 0 22px ${T.p}1E` : "none",
              borderRadius: 12,
              color: T.white,
              padding: "10px 14px",
              fontSize: 14,
              resize: "none",
              outline: "none",
              lineHeight: 1.45,
              maxHeight: 132,
              transition: "border-color 0.2s ease, box-shadow 0.2s ease",
            }}
          />
          <KineticSendButton canSend={canSend} onSend={onSend} T={T} />
        </div>

        {isDesktop && (
          <div style={{ maxWidth: maxLane, margin: "6px auto 0", display: "flex", justifyContent: "space-between", fontSize: 11, color: T.muted }}>
            <span>Enter Send · Shift+Enter New line · Attach Image / PDF · / Commands</span>
            <span className="font-mono-num">Ctrl+\ Workbench · Ctrl+K Palette</span>
          </div>
        )}
      </div>
    </div>
  );
}

function Bubble({
  msg,
  T,
  isDesktop,
  isStreaming = false,
  onCopy,
  onPin,
  onPinToNotes,
  onExportPdf,
  onOpenInStudio,
  onPreviewImage,
  onRetry,
}: {
  msg: ChatMessage;
  T: ThemeTokens;
  isDesktop: boolean;
  isStreaming?: boolean;
  onCopy: () => void;
  onPin: () => void;
  onPinToNotes: () => void;
  onExportPdf: () => void;
  onOpenInStudio: (att: ChatAttachment) => void;
  onPreviewImage: (src: string, title: string) => void;
  onRetry?: () => void;
}) {
  const isU = msg.role === "user";
  const userTextColor = "#FFFFFF";
  const userTimeColor = "rgba(255,255,255,.76)";
  const accentInk = getAccentInk(T);
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);

  const speak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(msg.content);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  };

  const handleCopy = () => {
    onCopy();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const renderAttachments = (atts?: ChatAttachment[], padLeft = 0) => {
    if (!atts || atts.length === 0) return null;
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8, paddingLeft: padLeft }}>
        {atts.map((att) =>
          att.kind === "image" ? (
            <div
              key={att.id}
              style={{
                borderRadius: 10,
                background: T.card,
                border: `1px solid ${T.border}`,
                padding: 6,
                maxWidth: 210,
                display: "flex",
                flexDirection: "column",
                gap: 5,
              }}
            >
              {att.dataUrl ? (
                <img
                  src={att.dataUrl}
                  alt={att.name}
                  onClick={() => onPreviewImage(att.dataUrl, att.name)}
                  style={{
                    width: "100%",
                    maxHeight: 130,
                    objectFit: "cover",
                    borderRadius: 7,
                    cursor: "pointer",
                  }}
                />
              ) : (
                <div style={{ fontSize: 11, color: T.dim, display: "flex", alignItems: "center", gap: 5 }}>
                  <ImageIcon size={13} style={{ color: T.p }} />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{att.name}</span>
                </div>
              )}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <span style={{ fontSize: 10.5, color: T.dim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {att.name}
                </span>
                {att.dataUrl && (
                  <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <button
                      type="button"
                      onClick={() => downloadDataUrl(att.dataUrl, att.name || "blaze-image.png")}
                      title="Download image"
                      style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 6, color: T.white, fontSize: 10, fontWeight: 700, padding: "2px 6px", display: "inline-flex", alignItems: "center", gap: 3 }}
                    >
                      <Download size={10} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenInStudio(att)}
                      style={{ background: `${T.p}1A`, border: `1px solid ${T.p}44`, borderRadius: 6, color: T.p, fontSize: 10, fontWeight: 700, padding: "2px 7px", whiteSpace: "nowrap" }}
                    >
                      Edit
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div
              key={att.id}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "7px 10px",
                borderRadius: 9,
                background: T.card,
                border: `1px solid ${T.border}`,
                maxWidth: 240,
              }}
            >
              <FileText size={15} style={{ color: T.gold, flexShrink: 0 }} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: T.white, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {att.name}
                </div>
                <div className="font-mono-num" style={{ fontSize: 10, color: T.dim }}>
                  PDF · {Math.max(1, Math.round((att.sizeBytes ?? 0) / 1024))} KB
                </div>
              </div>
              {att.dataUrl && (
                <button
                  type="button"
                  onClick={() => onOpenInStudio(att)}
                  style={{ background: `${T.p}1A`, border: `1px solid ${T.p}44`, borderRadius: 6, color: T.p, fontSize: 10, fontWeight: 700, padding: "3px 7px", whiteSpace: "nowrap" }}
                >
                  Edit PDF
                </button>
              )}
            </div>
          )
        )}
      </div>
    );
  };

  if (isU) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 14, x: 10, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
        style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}
      >
        <div
          style={{
            maxWidth: isDesktop ? "66%" : "82%",
            background: `linear-gradient(135deg,${T.userBubble},${T.userBubble2})`,
            border: `1px solid ${T.p}66`,
            borderRadius: "16px 4px 16px 16px",
            padding: "9px 13px",
            fontSize: 13.5,
            lineHeight: 1.5,
            color: userTextColor,
            boxShadow: "0 6px 20px rgba(0,0,0,0.28)",
          }}
        >
          {msg.content && <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{msg.content}</div>}
          {renderAttachments(msg.attachments, 0)}
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
            <span className="font-mono-num" style={{ fontSize: 10, color: userTimeColor, whiteSpace: "nowrap" }}>
              {fmtTime(msg.ts)}
            </span>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      style={{
        marginBottom: 14,
        padding: "11px 13px",
        borderRadius: 12,
        background: `${T.surface}8A`,
        border: `1px solid ${T.border}66`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <motion.div
            initial={{ scale: 0.78, rotate: -10 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
            style={{
              width: 22,
              height: 22,
              borderRadius: "50%",
              flexShrink: 0,
              overflow: "hidden",
              background: "#04040E",
              border: "1px solid rgba(255, 255, 255, 0.16)",
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.45)",
            }}
          >
            <img
              src={BLAZE_LOGO_SRC}
              alt="Blaze"
              referrerPolicy="no-referrer"
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          </motion.div>
          <span className="font-display" style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: "0.05em", color: T.p }}>
            BLAZE
          </span>
          {msg.agentMode === "thespian5" && (
            <span
              style={{
                fontSize: 9,
                fontWeight: 800,
                padding: "1px 6px",
                borderRadius: 5,
                background: "rgba(255, 102, 0, 0.16)",
                border: "1px solid rgba(255, 102, 0, 0.45)",
                color: "#FF8833",
                letterSpacing: "0.04em",
                whiteSpace: "nowrap",
              }}
            >
              ⚡ THESPIAN 5
            </span>
          )}
          {msg.agentMode === "grape" && (
            <span
              style={{
                fontSize: 9,
                fontWeight: 700,
                padding: "1px 6px",
                borderRadius: 5,
                background: "rgba(168, 85, 247, 0.14)",
                border: "1px solid rgba(168, 85, 247, 0.35)",
                color: "#C084FC",
                whiteSpace: "nowrap",
              }}
            >
              🍇 GRAPE
            </span>
          )}
        </div>
        <span className="font-mono-num" style={{ fontSize: 10, color: T.muted, whiteSpace: "nowrap" }}>
          {fmtTime(msg.ts)}
        </span>
      </div>

      <div style={{ paddingLeft: 27 }}>
        {msg.err ? (
          <div style={{ fontSize: 13.5, lineHeight: 1.56, color: T.white, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
            {msg.content}
          </div>
        ) : (
          <FormattedAssistantReply content={msg.content} T={T} isStreaming={isStreaming} />
        )}
      </div>

      {renderAttachments(msg.attachments, 27)}

      {!msg.err && msg.sources && msg.sources.length > 0 && (
        <div
          style={{
            marginTop: 10,
            paddingLeft: 27,
            display: "flex",
            flexDirection: "column",
            gap: 5,
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: T.muted }}>
            Sources
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {msg.sources.map((src) => (
              <a
                key={src.uri}
                href={src.uri}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "4px 9px",
                  borderRadius: 7,
                  background: T.card,
                  border: `1px solid ${T.border}`,
                  color: T.p,
                  fontSize: 11,
                  fontWeight: 600,
                  textDecoration: "none",
                  maxWidth: 230,
                }}
              >
                <ExternalLink size={10.5} style={{ flexShrink: 0 }} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {src.title}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.08, duration: 0.2 }}
        style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8, paddingLeft: 27, flexWrap: "nowrap", overflowX: "auto" }}
      >
        <button
          onClick={handleCopy}
          title="Copy reply"
          style={{ background: "none", border: "none", color: copied ? T.p : T.dim, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, padding: "2px 0", whiteSpace: "nowrap" }}
        >
          {copied ? <Check size={11.5} /> : <Copy size={11.5} />} {copied ? "Copied" : "Copy"}
        </button>
        {!msg.err && (
          <>
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={(e) => {
                triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 16 });
                onPin();
              }}
              title="Pin action to Daily Sprint"
              style={{ background: "none", border: "none", color: T.p, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, padding: "2px 0", whiteSpace: "nowrap" }}
            >
              <Sparkles size={11.5} /> Pin to Sprint
            </motion.button>
            {isDesktop && (
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={(e) => {
                  triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 14 });
                  onPinToNotes();
                }}
                title="Save excerpt to Desktop Scratchpad"
                style={{ background: "none", border: "none", color: T.gray, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, padding: "2px 0", whiteSpace: "nowrap" }}
              >
                <FileText size={11.5} /> Pin to Notes
              </motion.button>
            )}
            <button
              onClick={onExportPdf}
              title="Download this reply as a styled PDF"
              style={{ background: "none", border: "none", color: T.gold, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, padding: "2px 0", whiteSpace: "nowrap" }}
            >
              <Download size={11.5} /> Save PDF
            </button>
            <button
              onClick={speak}
              title={speaking ? "Stop reading" : "Listen"}
              style={{ background: "none", border: "none", color: speaking ? T.p : T.dim, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, padding: "2px 0", whiteSpace: "nowrap" }}
            >
              <Volume2 size={11.5} /> {speaking ? "Stop" : "Listen"}
            </button>
          </>
        )}
        {msg.err && onRetry && (
          <button
            onClick={onRetry}
            style={{ background: "none", border: "none", color: T.p, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, padding: "2px 0", whiteSpace: "nowrap" }}
          >
            <RotateCcw size={11.5} /> Retry
          </button>
        )}
      </motion.div>
    </motion.div>
  );
}

function TypingDots({ T }: { T: ThemeTokens }) {
  return <FlameEqualizer T={T} />;
}

/* ══ PRO PANE (ALL 6 FEATURES WORKING) ══ */
function ProPane({
  T,
  isPro,
  subscriptionStatus,
  onNavigate,
  onOpenProModal,
  onOpenFocus,
  onOpenPalette,
  onTestVoice,
}: {
  T: ThemeTokens;
  isPro: boolean;
  subscriptionStatus: string;
  onNavigate: (tab: MainTab) => void;
  onOpenProModal: () => void;
  onOpenFocus: () => void;
  onOpenPalette: () => void;
  onTestVoice: () => void;
}) {
  const items = [
    { e: "⚡", t: "Thespian 5 Multi-Agent Engine", d: "Agent 5 (Boss AI) commands 4 specialist Sub-Agents (Investigator, Critic, Strategist, Polisher) for deeply verified, superior answers.", action: () => onNavigate("chat"), cta: "Use in Chat" },
    { e: "🧠", t: "Live Agent Thinking & Reasoning Drawer", d: "Inspect the step-by-step deliberation between the Boss AI and all 4 sub-agents between every reply.", action: () => onNavigate("chat"), cta: "Open Chat" },
    { e: "🎨", t: "Color-Coded Sub-Topic Blueprints", d: "Ordered numbered steps, sub-topic collection cards, callout verdicts, and priority tags on every Thespian 5 response.", action: () => onNavigate("chat"), cta: "Try Now" },
    { e: "🖼️", t: "Unlimited HD Art & Dark Fantasy Studio", d: "Generate and edit custom artwork across Dark Fantasy, Cyberpunk, Anime, and Photorealistic styles with zero limits.", action: () => onNavigate("studio"), cta: "Open Studio" },
    { e: "🚀", t: "Zero Cooldowns & Unlimited Tokens", d: "Bypass daily free limits, run priority inference, and sync your full history across every device.", action: () => onNavigate("chat"), cta: "Chat Unlimited" },
    { e: "🎯", t: "Goal War Room", d: "Break major goals into milestones, track completion streaks, and review execution blockers.", action: () => onNavigate("warroom"), cta: "Open War Room" },
    { e: "🔥", t: "Daily Sprint", d: "Pin daily actions straight from AI replies and lock in streaks with spark rewards.", action: () => onNavigate("sprint"), cta: "Open Daily Sprint" },
    { e: "⏱️", t: "Focused Deep-Work Timer", d: "Interactive 15–60m focus sessions with ambient audio and milestone tracking.", action: onOpenFocus, cta: "Start Focus Session" },
    { e: "📊", t: "Life & Routine Dashboard", d: "Weather-adaptive daily plans, sleep, nutrition, training, and readiness scoring in one place.", action: () => onNavigate("life"), cta: "Open Life Dashboard" },
    { e: "🎙️", t: "Voice Playback & Command Palette", d: "Listen to Blaze's replies aloud and jump anywhere instantly with Cmd/Ctrl + K.", action: onTestVoice, cta: "Play Voice Preview" },
  ];

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 20px 32px" }}>
      <div style={{ maxWidth: 840, margin: "0 auto" }}>
        <Tilt3DCard T={T} maxTilt={4} style={{ marginBottom: 20 }}>
          <BentoSurface
            T={T}
            spotlight
            hud
            accentBorder
            style={{
              background: "linear-gradient(145deg,#1E0508,#060A28)",
              borderRadius: 16,
              padding: 28,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.24em", color: isPro ? "#22CC77" : T.p, textTransform: "uppercase", marginBottom: 6 }}>
              {isPro ? `★ ACTIVE · ${subscriptionStatus}` : "$20 / Month · Zero Limits"}
            </div>
            <div className="font-display" style={{ fontWeight: 900, fontSize: 30, letterSpacing: "0.12em", marginBottom: 8, backgroundImage: `linear-gradient(135deg,${T.p},#fff 55%,${T.p})`, backgroundClip: "text", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", display: "inline-block" }}>
              BLAZE PRO ACCESS
            </div>
            <div style={{ color: T.gray, fontSize: 14, lineHeight: 1.6, marginBottom: 16 }}>
              No token limits, no cooldowns, and cross-device cloud sync.
            </div>
            {isPro ? (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 22px",
                  borderRadius: 12,
                  background: "#22CC7722",
                  border: "1px solid #22CC7788",
                  color: "#22CC77",
                  fontWeight: 900,
                  fontSize: 13.5,
                }}
              >
                <ShieldCheck size={16} /> ★ Pro Subscription Badge Active
              </div>
            ) : (
              <button
                onClick={onOpenProModal}
                style={{
                  padding: "12px 28px",
                  borderRadius: 12,
                  background: "linear-gradient(135deg,#FF4400,#FF8800,#FFB020)",
                  color: "#000",
                  fontWeight: 900,
                  fontSize: 14,
                  border: "none",
                  boxShadow: "0 6px 28px #FF660055",
                }}
              >
                ★ Upgrade to Pro ($20/mo)
              </button>
            )}
          </BentoSurface>
        </Tilt3DCard>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 12 }}>
          {items.map((f, i) => (
            <Tilt3DCard key={i} T={T} maxTilt={5}>
              <BentoSurface
                T={T}
                spotlight={i === 0}
                onClick={f.action}
                style={{
                  borderRadius: 14,
                  padding: 18,
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 20 }}>{f.e}</span>
                    <div className="font-display" style={{ fontWeight: 700, fontSize: 14, color: T.white }}>{f.t}</div>
                  </div>
                  <div style={{ color: T.gray, fontSize: 13, lineHeight: 1.55 }}>{f.d}</div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      f.action();
                    }}
                    style={{ alignSelf: "flex-start", marginTop: 4, padding: "7px 12px", borderRadius: 8, background: `${T.p}1A`, border: `1px solid ${T.p}44`, color: T.p, fontSize: 12, fontWeight: 700 }}
                  >
                    {f.cta} →
                  </button>
                </div>
              </BentoSurface>
            </Tilt3DCard>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ══ SETTINGS PANE ══ */
function SettingsPane({
  convs,
  setConvs,
  setActiveId,
  profile,
  setProfile,
  vibe,
  setVibe,
  analyzingProfile,
  onAnalyzeProfile,
  setScreen,
  onNavigate,
  T,
  themeId,
  onTheme,
  lang,
  updateLang,
  soundEnabled,
  onToggleSound,
  stab,
  setStab,
  onSaved,
  currentUser,
  isAdmin,
  isPro,
  setIsPro,
  subscriptionStatus,
  setSubscriptionStatus,
  adminUsers,
  setAdminUsers,
  adminRoster,
  setAdminRoster,
  paymentRequests,
  setPaymentRequests,
  billingCfg,
  setBillingCfg,
  adminLoading,
  setAdminLoading,
  setProModalOpen,
  onFlushBeforeSignOut,
  showToast,
}: {
  convs: Conversation[];
  setConvs: React.Dispatch<React.SetStateAction<Conversation[]>>;
  setActiveId: React.Dispatch<React.SetStateAction<string | null>>;
  profile: UserProfile | null;
  setProfile: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  vibe: VibeProfile;
  setVibe: React.Dispatch<React.SetStateAction<VibeProfile>>;
  analyzingProfile: boolean;
  onAnalyzeProfile: () => void;
  setScreen: React.Dispatch<React.SetStateAction<ScreenMode>>;
  onNavigate: (tab: MainTab) => void;
  T: ThemeTokens;
  themeId: ThemeId;
  onTheme: (id: ThemeId) => void;
  lang: LangCode;
  updateLang: (l: LangCode) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  stab: SettingsTab;
  setStab: React.Dispatch<React.SetStateAction<SettingsTab>>;
  onSaved: () => void;
  currentUser: User | null;
  isAdmin: boolean;
  isPro: boolean;
  setIsPro: (v: boolean) => void;
  subscriptionStatus: string;
  setSubscriptionStatus: (v: string) => void;
  adminUsers: Array<Record<string, unknown>>;
  setAdminUsers: React.Dispatch<React.SetStateAction<Array<Record<string, unknown>>>>;
  adminRoster: AdminEntry[];
  setAdminRoster: React.Dispatch<React.SetStateAction<AdminEntry[]>>;
  paymentRequests: PaymentRequestRecord[];
  setPaymentRequests: React.Dispatch<React.SetStateAction<PaymentRequestRecord[]>>;
  billingCfg: BillingConfig;
  setBillingCfg: React.Dispatch<React.SetStateAction<BillingConfig>>;
  adminLoading: boolean;
  setAdminLoading: (v: boolean) => void;
  setProModalOpen: (v: boolean) => void;
  onFlushBeforeSignOut: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [cleared, setCleared] = useState(false);
  const [userFilter, setUserFilter] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);
  const [savingBilling, setSavingBilling] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const isMasterAdmin = isAdmin || isAdminUser(currentUser?.email);

  const clearSessions = async () => {
    const existingIds = convs.map((c) => c.id);
    setConvs([]);
    setActiveId(null);
    try {
      await storage.delete(scopedKey(SK_C, currentUser?.uid));
    } catch {
      // ignore
    }
    if (currentUser && existingIds.length > 0) {
      await Promise.all(
        existingIds.map((cid) => deleteCloudConversation(currentUser.uid, cid).catch(() => {}))
      );
    }
    setCleared(true);
    setTimeout(() => setCleared(false), 2500);
  };

  const resetAll = async () => {
    const existingIds = convs.map((c) => c.id);
    setConvs([]);
    setActiveId(null);
    setProfile(null);
    setVibe({});
    try {
      const uidScope = currentUser?.uid;
      await storage.delete(scopedKey(SK_C, uidScope));
      await storage.delete(scopedKey(SK_P, uidScope));
      await storage.delete(scopedKey(SK_LOUNGE, uidScope));
      await storage.delete(scopedKey(SK_VIBE, uidScope));
      await storage.delete(scopedKey(SK_GOALS, uidScope));
      await storage.delete(scopedKey(SK_SPRINT, uidScope));
      await storage.delete(scopedKey(SK_LIFE, uidScope));
      await storage.delete(scopedKey(SK_WEATHER, uidScope));
      await storage.delete(scopedKey(SK_ROUTINE, uidScope));
    } catch {
      // ignore
    }
    if (currentUser) {
      await Promise.all([
        ...existingIds.map((cid) => deleteCloudConversation(currentUser.uid, cid).catch(() => {})),
        updateCloudUserFields(currentUser.uid, {
          profile: null,
          vibe: {},
          loungeMessages: [],
        }).catch(() => {}),
      ]);
    }
    setScreen("gate");
  };

  const updateStartField = (key: string, value: string) => {
    setProfile((prev) => ({ ...(prev || {}), [key]: value }));
  };

  const updateVibeField = (key: keyof VibeProfile, value: string) => {
    setVibe((prev) => ({ ...prev, [key]: value }));
  };

  const STABS: Array<{ id: SettingsTab; l: string }> = [
    { id: "general", l: "General" },
    { id: "profile", l: "My 7 & Vibe" },
    { id: "customize", l: "Customize" },
    { id: "admin", l: isMasterAdmin ? "Admin & Users" : "Account" },
    { id: "about", l: "About" },
  ];

  const vibeFields: Array<{ k: keyof VibeProfile; label: string; ph: string }> = [
    { k: "communicationStyle", label: "How You Talk & Vibe", ph: "e.g. Short punches, casual slang, direct with zero fluff…" },
    { k: "lifeFacts", label: "Real-Life Context & Routine", ph: "Blaze remembers key facts from your Chats & Lounge…" },
    { k: "recentInterests", label: "Current Obsessions & Topics", ph: "e.g. Editing, gym splits, cricket stats, coding projects…" },
    { k: "chatMemorySummary", label: "Cross-Chat & Lounge Memory", ph: "Auto-synced summary of what you and Blaze talked about…" },
    { k: "songs", label: "Songs & Artists You Bump", ph: "e.g. Drake, Kendrick, Travis, phonk, old-school bangers…" },
    { k: "shows", label: "Shows, Anime & Cartoons", ph: "e.g. Pokémon, Beyblade, Ben 10, Breaking Bad, DBZ…" },
    { k: "ballKnowledge", label: "Ball Knowledge Level", ph: "e.g. Deep cricket/NBA stats, WWE lore, gaming meta…" },
    { k: "nicheLevel", label: "Niche Culture & Obsessions", ph: "e.g. Faceless editing, crypto/Wall St, underground rap…" },
    { k: "edgeLevel", label: "Aggression & Mindset Edge", ph: "e.g. Ruthless, high-pressure, zero-excuse killer…" },
    { k: "worthNotes", label: "Personality & Worth Read", ph: "Blaze updates this automatically from Chats & The Lounge…" },
  ];

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div style={{ display: "flex", borderBottom: `1px solid ${T.border}`, background: T.surface, flexShrink: 0 }}>
        <div style={{ display: "flex", width: "100%", maxWidth: 680, margin: "0 auto" }}>
          {STABS.map((s) => {
            const active = stab === s.id;
            return (
              <button
                key={s.id}
                onClick={() => setStab(s.id)}
                style={{
                  position: "relative",
                  flex: 1,
                  padding: "13px 0",
                  minHeight: 44,
                  background: "none",
                  border: "none",
                  color: active ? T.p : T.muted,
                  fontWeight: active ? 700 : 500,
                  fontSize: 12.5,
                  whiteSpace: "nowrap",
                }}
              >
                {s.l}
                {active && (
                  <motion.div
                    layoutId="settings-tab-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    style={{
                      position: "absolute",
                      left: 8,
                      right: 8,
                      bottom: 0,
                      height: 2,
                      borderRadius: 2,
                      background: T.p,
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ flex: 1, padding: "24px 20px", overflowY: "auto" }}>
        <div style={{ maxWidth: 680, margin: "0 auto" }}>
          {stab === "general" && (
            <>
              <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, overflow: "hidden", marginBottom: 16 }}>
                <button
                  onClick={() => setStab("profile")}
                  style={{ width: "100%", padding: "14px 16px", background: "none", border: "none", display: "flex", justifyContent: "space-between", alignItems: "center", color: T.white, fontSize: 14, textAlign: "left" }}
                >
                  <span>My 7 Start Answers &amp; Vibe Dossier</span>
                  <span style={{ color: T.p, fontSize: 12, fontWeight: 700 }}>Edit →</span>
                </button>
                <div style={{ height: 1, background: T.border }} />
                <button
                  onClick={() => onNavigate("pro")}
                  style={{ width: "100%", padding: "14px 16px", background: "none", border: "none", display: "flex", justifyContent: "space-between", alignItems: "center", color: T.white, fontSize: 14, textAlign: "left" }}
                >
                  <span>Blaze Pro Command Suite</span>
                  <span style={{ color: T.p, fontSize: 12, fontWeight: 700 }}>Open →</span>
                </button>
              </div>

              <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, overflow: "hidden" }}>
                <div style={{ padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 14, color: T.white, fontWeight: 600 }}>Install Blaze App</div>
                    <div style={{ fontSize: 12, color: T.dim, marginTop: 2 }}>Run standalone on Windows, Mac, Android &amp; iOS</div>
                  </div>
                  <PWAInstallButton T={T} />
                </div>
                <div style={{ height: 1, background: T.border }} />
                <div style={{ padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 14, color: T.gray }}>Sound effects</span>
                  <button
                    onClick={onToggleSound}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: `1px solid ${soundEnabled ? T.p : T.border}`,
                      background: soundEnabled ? `${T.p}1F` : T.surface,
                      color: soundEnabled ? T.p : T.gray,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {soundEnabled ? "On" : "Muted"}
                  </button>
                </div>
                <div style={{ height: 1, background: T.border }} />
                <div style={{ padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 14, color: T.gray }}>Sessions saved</span>
                  <span className="font-mono-num" style={{ fontWeight: 700, color: T.p }}>{convs.length}</span>
                </div>
                <div style={{ height: 1, background: T.border }} />
                <button onClick={clearSessions} style={{ width: "100%", padding: "14px 16px", background: "none", border: "none", color: cleared ? "#22CC77" : T.red, textAlign: "left", fontSize: 14 }}>
                  {cleared ? "✓ Sessions cleared" : "Clear all sessions"}
                </button>
                <div style={{ height: 1, background: T.border }} />
                <button onClick={resetAll} style={{ width: "100%", padding: "14px 16px", background: "none", border: "none", color: T.gray, textAlign: "left", fontSize: 14 }}>
                  Reset profile &amp; restart
                </button>
              </div>
            </>
          )}

          {stab === "profile" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ background: T.card, border: `1px solid ${T.p}44`, borderRadius: 14, padding: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.14em", color: T.p, textTransform: "uppercase" }}>
                      7-Answer Evaluation
                    </div>
                    <div className="font-display" style={{ fontSize: 17, fontWeight: 900, color: T.white, marginTop: 2 }}>
                      {vibe.levelLabel || "Ready to Analyze"} {typeof vibe.worthScore === "number" ? `· ${vibe.worthScore}/100` : ""}
                    </div>
                    <div style={{ fontSize: 12.5, color: T.gray, marginTop: 4 }}>
                      {vibe.worthinessVerdict || "Run Analyze My 7 so Blaze grades your level, ball knowledge, and push cadence."}
                    </div>
                  </div>
                  <button
                    onClick={onAnalyzeProfile}
                    disabled={analyzingProfile}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "8px 13px",
                      borderRadius: 9,
                      border: `1px solid ${T.p}55`,
                      background: `${T.p}1D`,
                      color: T.p,
                      fontSize: 12,
                      fontWeight: 800,
                      whiteSpace: "nowrap",
                    }}
                  >
                    <RefreshCw size={13} />
                    <span>{analyzingProfile ? "Analyzing…" : "Analyze My 7"}</span>
                  </button>
                </div>
              </div>

              <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <div>
                    <div className="font-display" style={{ fontSize: 15, fontWeight: 800, color: T.white }}>
                      The 7 Start Answers
                    </div>
                    <div style={{ fontSize: 12, color: T.dim, marginTop: 2 }}>
                      Blaze analyzes these to measure your level, grit &amp; how hard to push you.
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onSaved();
                      onAnalyzeProfile();
                    }}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: "none",
                      background: T.p,
                      color: getAccentInk(T),
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    Save &amp; Re-Analyze
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {QS.map(({ k, q, e, ph }) => {
                    const currentVal = profile?.[k] === "skipped" ? "" : profile?.[k] || "";
                    return (
                      <div key={k}>
                        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: T.gray, marginBottom: 5 }}>
                          <span>{e}</span>
                          <span>{q.replace("?", "")}</span>
                        </label>
                        <input
                          value={currentVal}
                          onChange={(ev) => updateStartField(k, ev.target.value)}
                          placeholder={ph}
                          style={{
                            width: "100%",
                            padding: "10px 12px",
                            borderRadius: 10,
                            background: T.surface,
                            border: `1px solid ${T.border}`,
                            color: T.white,
                            fontSize: 13.5,
                            outline: "none",
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 18 }}>
                <div className="font-display" style={{ fontSize: 15, fontWeight: 800, color: T.white, marginBottom: 2 }}>
                  Personality &amp; Interests Dossier
                </div>
                <div style={{ fontSize: 12, color: T.dim, marginBottom: 14 }}>
                  Learned automatically from your Chats, The Lounge &amp; your 7 answers — or dial it in yourself so Blaze knows your exact style and world.
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {vibeFields.map(({ k, label, ph }) => (
                    <div key={k}>
                      <label style={{ display: "block", fontSize: 12, color: T.gray, marginBottom: 5 }}>
                        {label}
                      </label>
                      <input
                        value={vibe[k] || ""}
                        onChange={(ev) => updateVibeField(k, ev.target.value)}
                        placeholder={ph}
                        style={{
                          width: "100%",
                          padding: "10px 12px",
                          borderRadius: 10,
                          background: T.surface,
                          border: `1px solid ${T.border}`,
                          color: T.white,
                          fontSize: 13.5,
                          outline: "none",
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {stab === "customize" && (
            <>

              <div style={{ marginBottom: 24 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: T.dim, marginBottom: 12 }}>Theme</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                  {Object.values(THEMES).map((th) => {
                    const active = themeId === th.id;
                    return (
                      <button
                        key={th.id}
                        onClick={() => onTheme(th.id)}
                        style={{
                          padding: "14px",
                          borderRadius: 12,
                          border: `2px solid ${active ? th.p : T.border}`,
                          background: active ? `${th.p}18` : T.card,
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <div style={{ width: 32, height: 32, borderRadius: "50%", flexShrink: 0, background: `linear-gradient(135deg,${th.p},${th.d})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>
                          {th.e}
                        </div>
                        <div style={{ textAlign: "left" }}>
                          <div style={{ fontWeight: 700, fontSize: 14, color: active ? th.p : T.white }}>{th.name}</div>
                          <div style={{ fontSize: 11, color: T.dim }}>{active ? "Active" : "Tap to apply"}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: T.dim, marginBottom: 12 }}>Language</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {(Object.entries(LANGS) as Array<[LangCode, LangStrings]>).map(([code, l]) => {
                    const active = lang === code;
                    return (
                      <button
                        key={code}
                        onClick={() => updateLang(code)}
                        style={{
                          padding: "13px 16px",
                          borderRadius: 12,
                          border: `1px solid ${active ? T.p : T.border}`,
                          background: active ? `${T.p}18` : T.card,
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                        }}
                      >
                        <span style={{ fontSize: 20 }}>{l.flag}</span>
                        <span style={{ fontSize: 14, fontWeight: active ? 700 : 400, color: active ? T.p : T.gray }}>{l.name}</span>
                        {active && <span style={{ marginLeft: "auto", fontSize: 13, color: T.p }}>✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {stab === "admin" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 20 }}>
                <div className="font-display" style={{ fontSize: 16, fontWeight: 800, color: T.white, marginBottom: 6 }}>
                  {isMasterAdmin ? "Admin Master Control & Account" : "Google Account & Subscription"}
                </div>
                <div style={{ fontSize: 13, color: T.dim, marginBottom: 16 }}>
                  {isMasterAdmin
                    ? "Manage secure Google sign-ins, Gmail records, user activity logs, and Pro plan overrides."
                    : "Sign in with Google to verify your Gmail, sync your workspace across devices, and manage your Pro plan."}
                </div>

                {currentUser ? (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: T.surface, padding: 14, borderRadius: 12, border: `1px solid ${T.border}`, marginBottom: 16, gap: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                      {currentUser.photoURL ? (
                        <img src={currentUser.photoURL} alt="" style={{ width: 40, height: 40, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
                      ) : (
                        <div style={{ width: 40, height: 40, borderRadius: "50%", background: T.p, color: "#000", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          {(currentUser.email || "U")[0].toUpperCase()}
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: T.white, display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentUser.displayName || "Member"}</span>
                          {isMasterAdmin && (
                            <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 7px", borderRadius: 6, background: `${T.p}25`, color: T.p }}>
                              ADMIN
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: T.p, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {currentUser.email} {currentUser.emailVerified ? "· Verified" : ""}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        await onFlushBeforeSignOut();
                        await signOutGoogle();
                        showToast("Signed out successfully");
                      }}
                      style={{ padding: "8px 14px", borderRadius: 8, background: `${T.red}22`, border: `1px solid ${T.red}44`, color: T.red, fontSize: 12, fontWeight: 700, flexShrink: 0 }}
                    >
                      Sign Out
                    </button>
                  </div>
                ) : (
                  <div style={{ marginBottom: 16 }}>
                    <button
                      disabled={signingIn}
                      onClick={async () => {
                        setSigningIn(true);
                        setAuthError(null);
                        try {
                          const u = await signInWithGoogle();
                          if (u) showToast(`Signed in as ${u.email}`);
                        } catch (e: unknown) {
                          const msg = e instanceof Error ? e.message : "Google sign-in cancelled";
                          setAuthError(msg);
                          showToast(msg);
                        } finally {
                          setSigningIn(false);
                        }
                      }}
                      style={{
                        width: "100%",
                        padding: "12px",
                        borderRadius: 12,
                        background: "linear-gradient(135deg,#FF4400,#FF8800)",
                        color: "#000",
                        fontWeight: 800,
                        fontSize: 14,
                        border: "none",
                        opacity: signingIn ? 0.65 : 1,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                      }}
                    >
                      <LogIn size={16} /> {signingIn ? "Opening Google Sign-In…" : "Sign In with Google Account"}
                    </button>
                    {authError && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: "10px 12px",
                          borderRadius: 10,
                          background: "rgba(255, 59, 48, 0.12)",
                          border: "1px solid rgba(255, 59, 48, 0.35)",
                          color: "#FFB4AE",
                          fontSize: 12,
                          lineHeight: 1.5,
                        }}
                      >
                        <div>{authError}</div>
                        {authError.includes("Authorized domains") && typeof window !== "undefined" && (
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(window.location.hostname);
                              showToast(`Copied domain: ${window.location.hostname}`);
                            }}
                            style={{
                              marginTop: 8,
                              padding: "5px 10px",
                              borderRadius: 7,
                              background: "rgba(255,255,255,0.1)",
                              border: "1px solid rgba(255,255,255,0.2)",
                              color: "#FFFFFF",
                              fontSize: 11.5,
                              fontWeight: 700,
                            }}
                          >
                            Copy Domain ({window.location.hostname})
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: T.surface, padding: 14, borderRadius: 12, border: `1px solid ${T.border}`, gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: T.white }}>Current Subscription Tier</div>
                    <div style={{ fontSize: 12, color: isPro ? "#22CC77" : T.p }}>
                      {isPro ? `★ ${subscriptionStatus} · Zero Limits` : "Free Tier (4-Hour Rolling Limits)"}
                    </div>
                  </div>
                  {!isPro ? (
                    <button
                      onClick={() => setProModalOpen(true)}
                      style={{ padding: "8px 14px", borderRadius: 8, background: T.p, color: "#000", fontSize: 12, fontWeight: 800, border: "none", flexShrink: 0 }}
                    >
                      Upgrade $20/mo Pro
                    </button>
                  ) : isMasterAdmin && currentUser ? (
                    <button
                      onClick={async () => {
                        setIsPro(false);
                        setSubscriptionStatus("Free Tier");
                        await adminTogglePro(currentUser.uid, false, "Free Tier");
                        showToast("Pro subscription toggled off");
                      }}
                      style={{ padding: "8px 14px", borderRadius: 8, background: T.border, color: T.gray, fontSize: 12, fontWeight: 700, border: "none", flexShrink: 0 }}
                    >
                      Disable Pro
                    </button>
                  ) : (
                    <span style={{ padding: "6px 12px", borderRadius: 8, background: "#22CC7722", color: "#22CC77", fontSize: 11.5, fontWeight: 800, flexShrink: 0 }}>
                      ★ Active
                    </span>
                  )}
                </div>
              </div>

              {isMasterAdmin && currentUser && (
                <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 20 }}>
                  <div className="font-display" style={{ fontSize: 15, fontWeight: 800, color: T.white, marginBottom: 4 }}>
                    Admin Accounts ({adminRoster.length || 1})
                  </div>
                  <div style={{ fontSize: 12, color: T.dim, marginBottom: 14 }}>
                    Add any Gmail address as an Admin. Added accounts gain access to user records, Gmail compose tools, Pro overrides, and admin controls as soon as they sign in with Google.
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newAdminEmail.trim() || adminBusy) return;
                      setAdminBusy(true);
                      try {
                        await addAdminAccount({
                          email: newAdminEmail,
                          addedByUser: currentUser,
                          knownUsers: adminUsers,
                        });
                        const roster = await fetchAdminRoster();
                        setAdminRoster(roster);
                        showToast(`Admin access granted to ${newAdminEmail.trim().toLowerCase()}`);
                        setNewAdminEmail("");
                      } catch (err: unknown) {
                        showToast(err instanceof Error ? err.message : "Could not add admin account");
                      } finally {
                        setAdminBusy(false);
                      }
                    }}
                    style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}
                  >
                    <input
                      type="email"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="Enter Gmail address to make Admin…"
                      style={{
                        flex: 1,
                        minWidth: 200,
                        padding: "10px 12px",
                        borderRadius: 10,
                        background: T.surface,
                        border: `1px solid ${T.border}`,
                        color: T.white,
                        fontSize: 13,
                        outline: "none",
                      }}
                    />
                    <button
                      type="submit"
                      disabled={adminBusy || !newAdminEmail.trim()}
                      style={{
                        padding: "10px 16px",
                        borderRadius: 10,
                        border: "none",
                        background: T.p,
                        color: getAccentInk(T),
                        fontSize: 12.5,
                        fontWeight: 800,
                        opacity: adminBusy || !newAdminEmail.trim() ? 0.5 : 1,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {adminBusy ? "Adding…" : "+ Add Admin"}
                    </button>
                  </form>

                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {(adminRoster.length > 0
                      ? adminRoster
                      : [{ id: "master-owner", email: ADMIN_EMAIL, displayName: "Master Owner", status: "owner" as const }]
                    ).map((adm) => {
                      const isOwnerEntry = adm.status === "owner" || adm.email.toLowerCase() === ADMIN_EMAIL;
                      return (
                        <div
                          key={adm.id + adm.email}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                            padding: "10px 12px",
                            borderRadius: 10,
                            background: T.surface,
                            border: `1px solid ${T.border}`,
                            flexWrap: "wrap",
                          }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: T.white, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <span>{adm.displayName}</span>
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 800,
                                  padding: "2px 7px",
                                  borderRadius: 6,
                                  background: isOwnerEntry
                                    ? `${T.p}25`
                                    : adm.status === "active"
                                    ? "#22CC7722"
                                    : "#00AAFF22",
                                  color: isOwnerEntry ? T.p : adm.status === "active" ? "#22CC77" : "#00AAFF",
                                }}
                              >
                                {isOwnerEntry ? "MASTER OWNER" : adm.status === "active" ? "ACTIVE ADMIN" : "INVITED · PENDING SIGN-IN"}
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: T.gray, wordBreak: "break-all" }}>{adm.email}</div>
                          </div>

                          {!isOwnerEntry && (
                            <button
                              disabled={adminBusy}
                              onClick={async () => {
                                setAdminBusy(true);
                                try {
                                  await revokeAdminAccount({
                                    email: adm.email,
                                    uid: adm.uid,
                                    knownUsers: adminUsers,
                                  });
                                  const roster = await fetchAdminRoster();
                                  setAdminRoster(roster);
                                  showToast(`Removed admin access for ${adm.email}`);
                                } catch (err: unknown) {
                                  showToast(err instanceof Error ? err.message : "Could not remove admin");
                                } finally {
                                  setAdminBusy(false);
                                }
                              }}
                              style={{
                                padding: "6px 11px",
                                borderRadius: 8,
                                background: `${T.red}1E`,
                                border: `1px solid ${T.red}44`,
                                color: T.red,
                                fontSize: 11,
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                              }}
                            >
                              Remove Admin
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {isMasterAdmin && currentUser && (
                <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 20 }}>
                  <div className="font-display" style={{ fontSize: 15, fontWeight: 800, color: T.white, marginBottom: 4 }}>
                    Receiving Payment Setup ($20/mo)
                  </div>
                  <div style={{ fontSize: 12, color: T.dim, marginBottom: 14 }}>
                    Optional: add whichever payment method you use (UPI, PayPal, CashApp, or payment link). You don't need Stripe to collect or approve payments.
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (savingBilling) return;
                      setSavingBilling(true);
                      try {
                        await saveBillingConfig(currentUser, billingCfg);
                        showToast("Saved payment destination details");
                      } catch (err: unknown) {
                        showToast(err instanceof Error ? err.message : "Could not save payment setup");
                      } finally {
                        setSavingBilling(false);
                      }
                    }}
                    style={{ display: "flex", flexDirection: "column", gap: 9 }}
                  >
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      <input
                        value={billingCfg.upiId}
                        onChange={(e) => setBillingCfg((p) => ({ ...p, upiId: e.target.value }))}
                        placeholder="UPI ID (optional)"
                        style={{ width: "100%", padding: "9px 12px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 12.5, outline: "none" }}
                      />
                      <input
                        value={billingCfg.cashAppTag}
                        onChange={(e) => setBillingCfg((p) => ({ ...p, cashAppTag: e.target.value }))}
                        placeholder="CashApp $tag (optional)"
                        style={{ width: "100%", padding: "9px 12px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 12.5, outline: "none" }}
                      />
                    </div>
                    <input
                      value={billingCfg.paypalLink}
                      onChange={(e) => setBillingCfg((p) => ({ ...p, paypalLink: e.target.value }))}
                      placeholder="PayPal.me Link (optional, e.g. https://paypal.me/yourname/20)"
                      style={{ width: "100%", padding: "9px 12px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 12.5, outline: "none" }}
                    />
                    <input
                      value={billingCfg.bankInstructions}
                      onChange={(e) => setBillingCfg((p) => ({ ...p, bankInstructions: e.target.value }))}
                      placeholder="Payment note / bank details for payers (optional)"
                      style={{ width: "100%", padding: "9px 12px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 12.5, outline: "none" }}
                    />
                    <input
                      value={billingCfg.stripePaymentLink}
                      onChange={(e) => setBillingCfg((p) => ({ ...p, stripePaymentLink: e.target.value }))}
                      placeholder="Stripe Payment Link URL (optional)"
                      style={{ width: "100%", padding: "9px 12px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 12.5, outline: "none" }}
                    />
                    <button
                      type="submit"
                      disabled={savingBilling}
                      style={{
                        alignSelf: "flex-start",
                        padding: "9px 16px",
                        borderRadius: 9,
                        border: "none",
                        background: T.p,
                        color: getAccentInk(T),
                        fontSize: 12,
                        fontWeight: 800,
                      }}
                    >
                      {savingBilling ? "Saving…" : "Save Payment Methods"}
                    </button>
                  </form>
                </div>
              )}

              {isMasterAdmin && currentUser && (
                <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 20 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, gap: 10, flexWrap: "wrap" }}>
                    <div className="font-display" style={{ fontSize: 15, fontWeight: 800, color: T.white }}>
                      $20 Payment Verifications ({paymentRequests.filter((r) => r.status === "pending").length} pending)
                    </div>
                    <button
                      onClick={async () => {
                        const reqs = await fetchAllPaymentRequests();
                        setPaymentRequests(reqs);
                        showToast("Refreshed payment requests");
                      }}
                      style={{ background: "none", border: `1px solid ${T.border}`, color: T.p, padding: "5px 10px", borderRadius: 8, fontSize: 11.5, fontWeight: 700 }}
                    >
                      Refresh
                    </button>
                  </div>
                  <div style={{ fontSize: 12, color: T.dim, marginBottom: 12 }}>
                    Verify that $20.00 actually arrived in your account before clicking Approve. Rejected requests keep the user on Free Tier.
                  </div>
                  {paymentRequests.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: T.muted, padding: "12px 0" }}>
                      No payment verification requests submitted yet.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {paymentRequests.map((req) => (
                        <div key={req.id} style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 10, padding: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: T.white, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <span>{req.displayName}</span>
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 800,
                                  padding: "2px 6px",
                                  borderRadius: 5,
                                  background:
                                    req.status === "approved"
                                      ? "#22CC7722"
                                      : req.status === "rejected"
                                      ? `${T.red}22`
                                      : `${T.p}25`,
                                  color:
                                    req.status === "approved"
                                      ? "#22CC77"
                                      : req.status === "rejected"
                                      ? T.red
                                      : T.p,
                                }}
                              >
                                {req.status.toUpperCase()}
                              </span>
                            </div>
                            <div style={{ fontSize: 11.5, color: T.p, wordBreak: "break-all" }}>{req.email}</div>
                            <div style={{ fontSize: 11.5, color: T.gray, marginTop: 3 }}>
                              Method: <strong style={{ color: T.white }}>{req.method}</strong> · Ref: <strong style={{ color: T.white }}>{req.reference}</strong>
                            </div>
                            {req.note && <div style={{ fontSize: 11, color: T.dim, marginTop: 2 }}>Note: {req.note}</div>}
                          </div>

                          {req.status === "pending" && (
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button
                                disabled={adminBusy}
                                onClick={async () => {
                                  setAdminBusy(true);
                                  try {
                                    await reviewPaymentRequest({
                                      reqId: req.id,
                                      targetUid: req.uid,
                                      approve: true,
                                      adminUser: currentUser,
                                    });
                                    const [reqs, usersList] = await Promise.all([
                                      fetchAllPaymentRequests(),
                                      fetchAllCloudUsers(),
                                    ]);
                                    setPaymentRequests(reqs);
                                    setAdminUsers(usersList);
                                    showToast(`Verified $20 & unlocked Pro for ${req.email}`);
                                  } catch (err: unknown) {
                                    showToast(err instanceof Error ? err.message : "Approval failed");
                                  } finally {
                                    setAdminBusy(false);
                                  }
                                }}
                                style={{ padding: "6px 10px", borderRadius: 8, border: "none", background: "#22CC77", color: "#000", fontSize: 11, fontWeight: 800 }}
                              >
                                Verify $20 &amp; Grant Pro
                              </button>
                              <button
                                disabled={adminBusy}
                                onClick={async () => {
                                  setAdminBusy(true);
                                  try {
                                    await reviewPaymentRequest({
                                      reqId: req.id,
                                      targetUid: req.uid,
                                      approve: false,
                                      adminUser: currentUser,
                                    });
                                    const reqs = await fetchAllPaymentRequests();
                                    setPaymentRequests(reqs);
                                    showToast(`Rejected payment request from ${req.email}`);
                                  } catch (err: unknown) {
                                    showToast(err instanceof Error ? err.message : "Reject failed");
                                  } finally {
                                    setAdminBusy(false);
                                  }
                                }}
                                style={{ padding: "6px 10px", borderRadius: 8, border: `1px solid ${T.red}44`, background: `${T.red}18`, color: T.red, fontSize: 11, fontWeight: 700 }}
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {isMasterAdmin && (
                <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 20 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 10, flexWrap: "wrap" }}>
                    <div className="font-display" style={{ fontSize: 15, fontWeight: 800, color: T.white }}>
                      Registered Users, Gmail &amp; Activity Control ({adminUsers.length})
                    </div>
                    <button
                      onClick={async () => {
                        setAdminLoading(true);
                        try {
                          const [list, roster] = await Promise.all([fetchAllCloudUsers(), fetchAdminRoster()]);
                          setAdminUsers(list);
                          setAdminRoster(roster);
                          showToast("Refreshed user & admin lists");
                        } catch {
                          showToast("Failed to refresh user list");
                        } finally {
                          setAdminLoading(false);
                        }
                      }}
                      style={{ background: "none", border: `1px solid ${T.border}`, color: T.p, padding: "6px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700 }}
                    >
                      {adminLoading ? "Loading..." : "Refresh List"}
                    </button>
                  </div>
                  <div style={{ fontSize: 12, color: T.dim, marginBottom: 12 }}>
                    Master control: inspect every user&apos;s Gmail, activity logs, grant or revoke Pro access regardless of payment, and promote or revoke admin accounts.
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 10, background: T.surface, border: `1px solid ${T.border}`, marginBottom: 14 }}>
                    <Search size={14} style={{ color: T.muted, flexShrink: 0 }} />
                    <input
                      value={userFilter}
                      onChange={(e) => setUserFilter(e.target.value)}
                      placeholder="Filter by Gmail or name…"
                      style={{ width: "100%", background: "transparent", border: "none", color: T.white, fontSize: 12.5, outline: "none" }}
                    />
                  </div>

                  {adminUsers.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "24px 0", color: T.muted, fontSize: 13 }}>
                      {adminLoading ? "Fetching registered users..." : "No registered cloud users found yet."}
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {adminUsers
                        .filter((u) => {
                          const q = userFilter.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            String(u.displayName || "").toLowerCase().includes(q) ||
                            String(u.email || u.gmail || "").toLowerCase().includes(q)
                          );
                        })
                        .map((u, i) => {
                          const uId = String(u.id || u.uid || i);
                          const uEmail = String(u.email || u.gmail || "No email");
                          const uEmailLower = uEmail.trim().toLowerCase();
                          const uName = String(u.displayName || "User");
                          const uIsPro = Boolean(u.isPro);
                          const uSub = String(u.subscriptionStatus || (uIsPro ? "Pro" : "Free Tier"));
                          const uActivity = String(u.lastActivity || "Account active");
                          const uCount = Number(u.activityCount || 0);
                          const goalsCount = Array.isArray(u.goals) ? u.goals.length : 0;
                          const sprintCount = Array.isArray(u.sprintTasks) ? u.sprintTasks.length : 0;
                          const uIsOwner = uEmailLower === ADMIN_EMAIL;
                          const uIsAdmin = uIsOwner || adminRoster.some((a) => a.uid === uId || a.email.toLowerCase() === uEmailLower);
                          const gmailComposeUrl = `https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(uEmail)}&su=${encodeURIComponent("Blaze by Aura — Account Update")}`;
                          return (
                            <div key={uId} style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div style={{ fontSize: 13.5, fontWeight: 700, color: T.white, display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                                    <span>{uName}</span>
                                    {uIsAdmin && (
                                      <span style={{ fontSize: 9.5, fontWeight: 800, padding: "2px 6px", borderRadius: 5, background: `${T.p}25`, color: T.p }}>
                                        {uIsOwner ? "OWNER" : "ADMIN"}
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ fontSize: 12, color: T.p, wordBreak: "break-all" }}>Gmail: {uEmail}</div>
                                  <div style={{ fontSize: 11, color: T.gray, marginTop: 4 }}>
                                    Last action: <span style={{ color: T.white }}>{uActivity}</span>
                                  </div>
                                  <div className="font-mono-num" style={{ fontSize: 10.5, color: T.dim, marginTop: 3 }}>
                                    Plan: {uSub} · Actions: {uCount} · Goals: {goalsCount} · Sprint: {sprintCount}
                                  </div>
                                </div>

                                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                  {uEmail.includes("@") && (
                                    <>
                                      <a
                                        href={gmailComposeUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        style={{
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: 5,
                                          padding: "6px 10px",
                                          borderRadius: 8,
                                          background: T.card,
                                          border: `1px solid ${T.border}`,
                                          color: T.white,
                                          fontSize: 11,
                                          fontWeight: 700,
                                          textDecoration: "none",
                                        }}
                                      >
                                        <Mail size={12} style={{ color: T.p }} />
                                        <span>Send Gmail</span>
                                      </a>
                                      <button
                                        onClick={() => {
                                          void navigator.clipboard?.writeText(uEmail);
                                          showToast(`Copied ${uEmail}`);
                                        }}
                                        title="Copy Gmail address"
                                        style={{
                                          padding: "6px 8px",
                                          borderRadius: 8,
                                          background: T.card,
                                          border: `1px solid ${T.border}`,
                                          color: T.gray,
                                          display: "inline-flex",
                                          alignItems: "center",
                                        }}
                                      >
                                        <Copy size={12} />
                                      </button>
                                    </>
                                  )}

                                  {currentUser && uEmail.includes("@") && !uIsOwner && (
                                    <button
                                      disabled={adminBusy}
                                      onClick={async () => {
                                        setAdminBusy(true);
                                        try {
                                          if (uIsAdmin) {
                                            await revokeAdminAccount({ email: uEmail, uid: uId, knownUsers: adminUsers });
                                            showToast(`Removed admin access for ${uEmail}`);
                                          } else {
                                            await addAdminAccount({
                                              email: uEmail,
                                              displayName: uName,
                                              targetUid: uId,
                                              addedByUser: currentUser,
                                              knownUsers: adminUsers,
                                            });
                                            showToast(`${uEmail} is now an Admin`);
                                          }
                                          const roster = await fetchAdminRoster();
                                          setAdminRoster(roster);
                                        } catch (err: unknown) {
                                          showToast(err instanceof Error ? err.message : "Could not update admin role");
                                        } finally {
                                          setAdminBusy(false);
                                        }
                                      }}
                                      style={{
                                        padding: "6px 10px",
                                        borderRadius: 8,
                                        border: `1px solid ${uIsAdmin ? T.red + "44" : T.border}`,
                                        background: uIsAdmin ? `${T.red}18` : T.card,
                                        color: uIsAdmin ? T.red : T.white,
                                        fontSize: 11,
                                        fontWeight: 700,
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {uIsAdmin ? "Remove Admin" : "Make Admin"}
                                    </button>
                                  )}

                                  <button
                                    onClick={async () => {
                                      const nextPro = !uIsPro;
                                      const nextStatus = nextPro ? "Admin Granted Pro" : "Free Tier";
                                      await adminTogglePro(uId, nextPro, nextStatus);
                                      const updated = await fetchAllCloudUsers();
                                      setAdminUsers(updated);
                                      if (currentUser && currentUser.uid === uId) {
                                        setIsPro(nextPro);
                                        setSubscriptionStatus(nextStatus);
                                      }
                                      showToast(`Updated ${uEmail}: ${nextPro ? "PRO ACTIVE" : "FREE TIER"}`);
                                    }}
                                    style={{
                                      padding: "6px 12px",
                                      borderRadius: 8,
                                      border: "none",
                                      background: uIsPro ? "#22CC77" : `${T.p}22`,
                                      color: uIsPro ? "#000" : T.p,
                                      fontSize: 11,
                                      fontWeight: 800,
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {uIsPro ? "★ Pro (Revoke)" : "Grant Pro (Free)"}
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {stab === "about" && (
            <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 22 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    overflow: "hidden",
                    background: "#04040E",
                    border: "1px solid rgba(255, 255, 255, 0.16)",
                    boxShadow: "0 4px 14px rgba(0, 0, 0, 0.55)",
                    flexShrink: 0,
                  }}
                >
                  <img
                    src={BLAZE_LOGO_SRC}
                    alt="Blaze"
                    referrerPolicy="no-referrer"
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                </div>
                <div>
                  <div className="font-display" style={{ fontWeight: 900, fontSize: 22, letterSpacing: "0.14em", marginBottom: 2, backgroundImage: `linear-gradient(90deg,${T.red},${T.gold},${T.blue})`, backgroundClip: "text", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", display: "inline-block" }}>
                    BLAZE BY AURA
                  </div>
                  <div style={{ fontSize: 12, color: T.dim }}>Engineered by Aura · Version {VERSION}</div>
                </div>
              </div>
              <div style={{ color: T.gray, fontSize: 14, lineHeight: 1.75, marginBottom: 16 }}>
                I&apos;m not any random person.<br />
                I&apos;m your mentor. I&apos;m your idol.<br />
                I&apos;m the person you wanna become.<br />
                <span style={{ color: T.white, fontWeight: 600 }}>You signed the contract. Welcome to Aura.</span>
              </div>
              <div style={{ borderTop: `1px solid ${T.border}`, paddingTop: 14, display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
                {[
                  "Built by Aura — Wall Street conviction, zero excuses",
                  "Live internet-grounded strategy + exact apps & tools for every move",
                  "The Lounge — off-the-clock hangout room that learns your vibe",
                  "Goal War Room, Daily Sprint & installable PC/mobile app",
                ].map((t) => (
                  <div key={t} style={{ fontSize: 13, color: T.gray }}>
                    · {t}
                  </div>
                ))}
              </div>
              <button
                onClick={() => setStab("profile")}
                style={{
                  padding: "10px 16px",
                  borderRadius: 10,
                  background: `${T.p}1D`,
                  border: `1px solid ${T.p}44`,
                  color: T.p,
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                Open My 7 Answers &amp; Vibe Dossier →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

