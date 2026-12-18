import blazeCharacterLogo from "./assets/images/blaze_character_clean_1797432411814.jpg";
import type { AgentEngineConfig, AgentMode, LangCode, LangStrings, QuestionItem, ThemeId, ThemePreset } from "./types";

export const BLAZE_LOGO_SRC = blazeCharacterLogo;
export const SK_AGENT_MODE = "blaze_agent_mode";

export const AGENT_ENGINES: AgentEngineConfig[] = [
  {
    id: "thespian5",
    name: "Thespian 5",
    badge: "5 AGENTS · PRO",
    tagline: "Deep Reasoning & Precision Output",
    description:
      "Runs deep multi-angle reasoning behind the scenes to deliver sharper, cleaner, higher-signal answers without clutter.",
    isProOnly: true,
    icon: "⚡",
    accentColor: "#FF6600",
  },
  {
    id: "grape",
    name: "Grape",
    badge: "FAST · FREE",
    tagline: "Quick single-agent responses · Instant velocity",
    description:
      "Streamlined single-agent mode for fast everyday answers without multi-agent deliberation.",
    isProOnly: false,
    icon: "🍇",
    accentColor: "#A855F7",
  },
];

export const THEMES: Record<ThemeId, ThemePreset> = {
  gold: {
    id: "gold",
    name: "Honey",
    e: "🍯",
    p: "#FFB020",
    d: "#CC7000",
    bg: "#04040E",
    surface: "#0C0C1E",
    card: "#0F0F22",
    border: "#1A1A38",
    ub1: "#B86400",
    ub2: "#7D4000",
  },
  fire: {
    id: "fire",
    name: "Blaze",
    e: "🔥",
    p: "#FF2E2E",
    d: "#990000",
    bg: "#0D0405",
    surface: "#18080A",
    card: "#1E0A0C",
    border: "#321216",
    ub1: "#C41B1B",
    ub2: "#7F0D0D",
  },
  ocean: {
    id: "ocean",
    name: "Ocean",
    e: "🌊",
    p: "#00AAFF",
    d: "#0055CC",
    bg: "#040810",
    surface: "#08101E",
    card: "#0B1526",
    border: "#15233D",
    ub1: "#0069BF",
    ub2: "#00448A",
  },
  void: {
    id: "void",
    name: "Void",
    e: "🌌",
    p: "#A86CE0",
    d: "#633099",
    bg: "#06040B",
    surface: "#0E0918",
    card: "#130D20",
    border: "#23173A",
    ub1: "#7439AC",
    ub2: "#4C2178",
  },
};

export function getAccentInk(T: { id: ThemeId }): string {
  return T.id === "gold" || T.id === "ocean" ? "#05070E" : "#FFFFFF";
}

export const BASE_COLORS = {
  red: "#FF2E2E",
  gold: "#FFB020",
  blue: "#00AAFF",
  neon: "#00FFE0",
  white: "#FFFFFF",
  gray: "#A0A4C0",
  muted: "#4F5475",
  dim: "#74799B",
  deep: "#080818",
};

export const SK_P = "mentor-v10-profile";
export const SK_C = "mentor-v10-convs";
export const SK_TH = "mentor-v10-theme";
export const SK_LG = "mentor-v10-lang";
export const SK_DEV = "blaze-device-id";
export const SK_GOALS = "blaze-warroom-goals-v1";
export const SK_SPRINT = "blaze-sprint-tasks-v1";
export const SK_SOUND = "blaze-sound-enabled-v1";
export const SK_VISITS = "blaze-home-opens-v1";
export const SK_LOUNGE = "blaze-lounge-msgs-v1";
export const SK_VIBE = "blaze-vibe-profile-v1";
export const SK_LIMIT_RESET = "blaze-limit-reset-v1";
export const SK_NOTES = "blaze-desktop-notes-v1";
export const SK_FOCUS_STATS = "blaze-focus-stats-v1";
export const SK_LIFE = "blaze-life-checkin-v1";
export const SK_ROUTINE = "blaze-daily-routine-v1";
export const SK_WEATHER = "blaze-weather-snap-v1";
export const VERSION = "2.2.0";

export const LANGS: Record<LangCode, LangStrings> = {
  en: {
    flag: "🇬🇧",
    name: "English",
    next: "Next →",
    build: "Build My Space ✓",
    skip: "Skip for now",
    newSession: "New Session",
    noSessions: "No sessions yet.",
    startOne: "Start a chat whenever you're ready.",
    pastSessions: "Sessions",
    chat: "Chat",
    life: "Life & Routine",
    studio: "Studio",
    lounge: "Lounge",
    warroom: "War Room",
    sprint: "Sprint",
    pro: "Pro",
    settings: "Settings",
    inputPh: "Message Blaze…",
    loungePh: "Just kick it…",
    mentorIn: "BLAZE IS READY.",
    mentorSub: "Ask anything, drop images or PDFs, or lock in a goal.",
  },
  es: {
    flag: "🇪🇸",
    name: "Español",
    next: "Siguiente →",
    build: "Construir Mi Espacio ✓",
    skip: "Omitir por ahora",
    newSession: "Nueva Sesión",
    noSessions: "Sin sesiones aún.",
    startOne: "Empieza una cuando quieras.",
    pastSessions: "Sesiones",
    chat: "Chat",
    life: "Vida y Rutina",
    studio: "Estudio",
    lounge: "Sala",
    warroom: "Sala de Guerra",
    sprint: "Sprint",
    pro: "Pro",
    settings: "Ajustes",
    inputPh: "Escribe a Blaze…",
    loungePh: "Pasa el rato…",
    mentorIn: "BLAZE LISTO.",
    mentorSub: "Pregunta lo que sea, sube imágenes o PDFs, o fija una meta.",
  },
  fr: {
    flag: "🇫🇷",
    name: "Français",
    next: "Suivant →",
    build: "Créer Mon Espace ✓",
    skip: "Passer pour l'instant",
    newSession: "Nouvelle Session",
    noSessions: "Aucune session encore.",
    startOne: "Lance une conversation quand tu veux.",
    pastSessions: "Sessions",
    chat: "Chat",
    life: "Vie & Routine",
    studio: "Studio",
    lounge: "Salon",
    warroom: "QG Stratégie",
    sprint: "Sprint",
    pro: "Pro",
    settings: "Réglages",
    inputPh: "Parle à Blaze…",
    loungePh: "Discute tranquille…",
    mentorIn: "BLAZE EST PRÊT.",
    mentorSub: "Pose une question, importe images ou PDF, ou fixe un objectif.",
  },
  pt: {
    flag: "🇧🇷",
    name: "Português",
    next: "Próximo →",
    build: "Criar Meu Espaço ✓",
    skip: "Pular por agora",
    newSession: "Nova Sessão",
    noSessions: "Nenhuma sessão ainda.",
    startOne: "Comece uma conversa quando quiser.",
    pastSessions: "Sessões",
    chat: "Chat",
    life: "Vida e Rotina",
    studio: "Estúdio",
    lounge: "Lounge",
    warroom: "Sala de Guerra",
    sprint: "Sprint",
    pro: "Pro",
    settings: "Configurações",
    inputPh: "Fale com Blaze…",
    loungePh: "Troca uma ideia…",
    mentorIn: "BLAZE PRONTO.",
    mentorSub: "Pergunte qualquer coisa, envie imagens ou PDFs, ou defina uma meta.",
  },
};

export const QS: QuestionItem[] = [
  { k: "celebrity", q: "Who's your favorite celebrity?", e: "⭐", ph: "Zendaya, Drake, MrBeast…", skippable: true },
  { k: "marryNow", q: "Who would you marry right now if you had to?", e: "💍", ph: "Be honest…", skippable: true, marriageQ: true },
  { k: "marryMoney", q: "If you had all the money in the world, who would you marry?", e: "👑", ph: "Dream big…", skippable: true, marriageQ: true },
  { k: "idol", q: "Who's your idol?", e: "🔥", ph: "Who you actually study…", skippable: true },
  { k: "athlete", q: "Who's your favorite athlete?", e: "⚡", ph: "LeBron, Messi, Ronaldo…", skippable: true },
  { k: "rapper", q: "Who's your favorite rap artist?", e: "🎤", ph: "Drake, Kendrick, J. Cole…", skippable: true },
  { k: "superhero", q: "Who's your favorite superhero?", e: "🦸", ph: "Spider-Man, Batman…", skippable: true },
];

export const TAGLINES: Array<[string, string]> = [
  ["Clarity first.", "Ask anything or map your next goal."],
  ["Fewer distractions.", "Sharper execution every day."],
  ["Built for momentum.", "Start where you are."],
  ["Keep it simple.", "Win today, stack tomorrow."],
  ["No noise, no fluff.", "Just clean answers and clear steps."],
  ["Stay consistent.", "Small daily reps compound fast."],
  ["Guard your focus.", "Put energy where it counts."],
  ["Ready when you are.", "Open a session and get moving."],
];

export function getDailyTagline(): [string, string] {
  const d = new Date();
  const idx = (d.getDay() * 7 + d.getDate()) % TAGLINES.length;
  return TAGLINES[idx];
}

export const QUICK_STRIKES: Array<{ title: string; subtitle: string; prompt: string }> = [];
