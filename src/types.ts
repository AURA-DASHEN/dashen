export type ThemeId = "gold" | "fire" | "ocean" | "void";
export type LangCode = "en" | "es" | "fr" | "pt";
export type ScreenMode = "loading" | "gate" | "onboarding" | "main";
export type MainTab = "chat" | "life" | "studio" | "lounge" | "warroom" | "sprint" | "pro" | "settings";
export type SettingsTab = "general" | "profile" | "customize" | "about" | "admin";
export type ChatMode = "coach" | "lounge";

export interface ThemePreset {
  id: ThemeId;
  name: string;
  e: string;
  p: string;
  d: string;
  bg: string;
  surface: string;
  card: string;
  border: string;
  ub1: string;
  ub2: string;
}

export interface ThemeTokens extends ThemePreset {
  red: string;
  gold: string;
  blue: string;
  neon: string;
  white: string;
  gray: string;
  muted: string;
  dim: string;
  deep: string;
  userBubble: string;
  userBubble2: string;
}

export interface LangStrings {
  flag: string;
  name: string;
  next: string;
  build: string;
  skip: string;
  newSession: string;
  noSessions: string;
  startOne: string;
  pastSessions: string;
  chat: string;
  life: string;
  studio: string;
  lounge: string;
  warroom: string;
  sprint: string;
  pro: string;
  settings: string;
  inputPh: string;
  loungePh: string;
  mentorIn: string;
  mentorSub: string;
}

export interface UserProfile {
  celebrity?: string;
  marryNow?: string;
  marryMoney?: string;
  idol?: string;
  athlete?: string;
  rapper?: string;
  superhero?: string;
  married?: string;
  [key: string]: string | undefined;
}

export interface VibeProfile {
  edgeLevel?: string;
  ballKnowledge?: string;
  nicheLevel?: string;
  songs?: string;
  shows?: string;
  worthNotes?: string;
  notes?: string;
  communicationStyle?: string;
  lifeFacts?: string;
  recentInterests?: string;
  chatMemorySummary?: string;
  worthScore?: number;
  levelLabel?: string;
  worthinessVerdict?: string;
  pushDuration?: string;
  pushIntensity?: string;
  dailyStandard?: string;
  strengths?: string;
  blindSpots?: string;
  lastAnalyzedAt?: string;
}

export type ActivityIntensity = "Rest / Recovery" | "Light" | "Moderate" | "High" | "Beast Mode";

export interface LifeCheckIn {
  sleepHours: number;
  nutritionScore: number; // 1-10
  nutritionNote: string;
  trainingMins: number;
  outputBlocks: number;
  waterLiters: number;
  energyLevel: number; // 1-10
  activityLevel: ActivityIntensity;
  focusGoal: string;
  updatedAt: string;
}

export interface WeatherSnapshot {
  locationName: string;
  tempC: number;
  feelsLikeC: number;
  condition: string;
  weatherCode: number;
  windKmh: number;
  isDay: boolean;
  precipitationMm: number;
  outdoorFriendly: boolean;
  fetchedAt: string;
}

export interface RoutineBlock {
  time: string;
  title: string;
  detail: string;
  category: "morning" | "training" | "deepwork" | "nutrition" | "recovery";
}

export interface DailyRoutinePlan {
  headline: string;
  readinessScore: number;
  weatherAdaptation: string;
  pushDirective: string;
  todaySessionTitle: string;
  todaySessionPlan: string;
  nutritionTarget: string;
  blocks: RoutineBlock[];
  generatedAt: string;
}

export interface QuestionItem {
  k: keyof UserProfile & string;
  q: string;
  e: string;
  ph: string;
  skippable: boolean;
  marriageQ?: boolean;
}

export interface SourceLink {
  title: string;
  uri: string;
}

export interface ChatAttachment {
  id: string;
  kind: "image" | "pdf";
  name: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes?: number;
}

export type AgentMode = "grape" | "thespian5";

export interface AgentEngineConfig {
  id: AgentMode;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  isProOnly: boolean;
  icon: string;
  accentColor: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  ts: string;
  err?: boolean;
  sources?: SourceLink[];
  attachments?: ChatAttachment[];
  agentMode?: AgentMode;
  thinking?: string;
  thinkingSeconds?: number;
}

export interface Conversation {
  id: string;
  title: string;
  pinned?: boolean;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface GoalMilestone {
  id: string;
  text: string;
  done: boolean;
}

export interface GoalItem {
  id: string;
  title: string;
  target: string;
  deadline: string;
  category: "Revenue" | "Content" | "Skill" | "Fitness" | "Other";
  milestones: GoalMilestone[];
  createdAt: string;
}

export interface SprintTask {
  id: string;
  text: string;
  done: boolean;
  source?: string;
  createdAt: string;
}
