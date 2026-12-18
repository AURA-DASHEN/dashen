import React, { useState } from "react";
import { motion } from "motion/react";
import {
  Activity,
  CheckCircle2,
  CloudRain,
  Compass,
  Droplets,
  Flame,
  Loader2,
  MapPin,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Timer,
  Utensils,
  Wind,
  Zap,
} from "lucide-react";
import { getAccentInk } from "../constants";
import type {
  ActivityIntensity,
  DailyRoutinePlan,
  GoalItem,
  LangCode,
  LifeCheckIn,
  ThemeTokens,
  UserProfile,
  VibeProfile,
  WeatherSnapshot,
} from "../types";
import { fetchLiveWeather, generateDailyRoutine, searchWeatherCity } from "../utils";
import { BentoSurface, RadialGaugeRing } from "./BentoKit";
import { triggerSparkFromEvent } from "./SparkBurstCanvas";

const ACTIVITY_LEVELS: ActivityIntensity[] = [
  "Rest / Recovery",
  "Light",
  "Moderate",
  "High",
  "Beast Mode",
];

export function LifeDashboardPane({
  T,
  isDesktop,
  profile,
  vibe,
  analyzingProfile,
  onAnalyzeProfile,
  lifeCheckIn,
  setLifeCheckIn,
  weather,
  setWeather,
  routine,
  setRoutine,
  goals,
  sprintTasks,
  lang,
  onAddRoutineToSprint,
  onOpenFocus,
  onDiscussRoutine,
  showToast,
}: {
  T: ThemeTokens;
  isDesktop: boolean;
  profile: UserProfile | null;
  vibe: VibeProfile;
  analyzingProfile: boolean;
  onAnalyzeProfile: () => void;
  lifeCheckIn: LifeCheckIn;
  setLifeCheckIn: React.Dispatch<React.SetStateAction<LifeCheckIn>>;
  weather: WeatherSnapshot | null;
  setWeather: React.Dispatch<React.SetStateAction<WeatherSnapshot | null>>;
  routine: DailyRoutinePlan | null;
  setRoutine: React.Dispatch<React.SetStateAction<DailyRoutinePlan | null>>;
  goals: GoalItem[];
  sprintTasks: Array<{ id: string; text: string; done: boolean }>;
  lang: LangCode;
  onAddRoutineToSprint: (items: string[]) => void;
  onOpenFocus: (mins?: number, label?: string) => void;
  onDiscussRoutine: (plan: DailyRoutinePlan) => void;
  showToast: (msg: string) => void;
}) {
  const [cityQuery, setCityQuery] = useState("");
  const [weatherBusy, setWeatherBusy] = useState(false);
  const [routineBusy, setRoutineBusy] = useState(false);
  const accentInk = getAccentInk(T);

  const worthScore = typeof vibe.worthScore === "number" ? vibe.worthScore : 70;

  const handleUseLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast("Location access unavailable — enter your city name.");
      return;
    }
    setWeatherBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const snap = await fetchLiveWeather(pos.coords.latitude, pos.coords.longitude, "Current Location");
          setWeather(snap);
          showToast(`Weather synced: ${Math.round(snap.tempC)}°C · ${snap.condition}`);
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Could not fetch weather.");
        } finally {
          setWeatherBusy(false);
        }
      },
      () => {
        setWeatherBusy(false);
        showToast("Location blocked — search your city name instead.");
      },
      { timeout: 8000 }
    );
  };

  const handleSearchCity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityQuery.trim() || weatherBusy) return;
    setWeatherBusy(true);
    try {
      const snap = await searchWeatherCity(cityQuery);
      setWeather(snap);
      setCityQuery("");
      showToast(`Weather updated for ${snap.locationName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "City not found.");
    } finally {
      setWeatherBusy(false);
    }
  };

  const handleBuildRoutine = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (routineBusy) return;
    triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 16 });
    setRoutineBusy(true);
    try {
      const plan = await generateDailyRoutine({
        profile,
        vibe,
        weather,
        lifeCheckIn,
        goals,
        sprintTasks: sprintTasks.map((t) => ({ ...t, createdAt: new Date().toISOString() })),
        lang,
      });
      setRoutine(plan);
      showToast("Today's routine & session ready");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not generate routine.");
    } finally {
      setRoutineBusy(false);
    }
  };

  const updateLife = <K extends keyof LifeCheckIn>(key: K, val: LifeCheckIn[K]) => {
    setLifeCheckIn((prev) => ({
      ...prev,
      [key]: val,
      updatedAt: new Date().toISOString(),
    }));
  };

  const catColor = (cat: string) => {
    if (cat === "training") return T.red;
    if (cat === "nutrition") return "#22CC77";
    if (cat === "recovery") return T.blue;
    if (cat === "morning") return T.gold;
    return T.p;
  };

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: isDesktop ? "24px 26px 40px" : "16px 14px 36px" }}>
      <div style={{ maxWidth: 940, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
        {/* 1. 7-ANSWER EVALUATION & WORTHINESS DOSSIER */}
        <BentoSurface T={T} spotlight hud accentBorder style={{ padding: isDesktop ? 22 : 16 }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, flex: 1, minWidth: 240 }}>
              <RadialGaugeRing pct={worthScore} size={80} strokeWidth={7} T={T} centerText={`${worthScore}`} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.18em", color: T.p, textTransform: "uppercase" }}>
                  7-Answer Evaluation · Actual Level
                </div>
                <div className="font-display" style={{ fontSize: isDesktop ? 22 : 19, fontWeight: 900, color: T.white, marginTop: 2 }}>
                  {vibe.levelLabel || "Uncalibrated Operator"}
                </div>
                <div style={{ fontSize: 13, color: T.gray, lineHeight: 1.45, marginTop: 4 }}>
                  {vibe.worthinessVerdict || "Run Blaze's 7-answer read to calibrate your worthiness, ball knowledge, and push cadence."}
                </div>
              </div>
            </div>

            <button
              onClick={onAnalyzeProfile}
              disabled={analyzingProfile}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "9px 14px",
                borderRadius: 10,
                background: `${T.p}1F`,
                border: `1px solid ${T.p}55`,
                color: T.p,
                fontSize: 12.5,
                fontWeight: 800,
                whiteSpace: "nowrap",
              }}
            >
              {analyzingProfile ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              <span>{analyzingProfile ? "Analyzing…" : "Analyze My 7"}</span>
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: 10,
              marginTop: 16,
            }}
          >
            <div style={{ padding: 12, borderRadius: 11, background: T.surface, border: `1px solid ${T.border}` }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Ball Knowledge
              </div>
              <div style={{ fontSize: 12.5, color: T.white, marginTop: 4, lineHeight: 1.45 }}>
                {vibe.ballKnowledge || "Sports, culture & competitive instinct analyzed from your picks."}
              </div>
            </div>

            <div style={{ padding: 12, borderRadius: 11, background: T.surface, border: `1px solid ${T.border}` }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                How Hard & How Long to Push
              </div>
              <div style={{ fontSize: 12.5, color: T.p, fontWeight: 700, marginTop: 4 }}>
                {vibe.pushIntensity || "Firm & Direct"}
              </div>
              <div style={{ fontSize: 12, color: T.gray, marginTop: 2 }}>
                {vibe.pushDuration || "45-Day Lock-In · 45m Deep Reps"}
              </div>
            </div>

            <div style={{ padding: 12, borderRadius: 11, background: T.surface, border: `1px solid ${T.border}` }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Daily Standard
              </div>
              <div style={{ fontSize: 12.5, color: T.white, marginTop: 4, lineHeight: 1.45 }}>
                {vibe.dailyStandard || "Finish your #1 output block and training before scrolling."}
              </div>
            </div>
          </div>

          {(vibe.strengths || vibe.blindSpots) && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, marginTop: 10 }}>
              {vibe.strengths && (
                <div style={{ padding: "9px 12px", borderRadius: 10, background: "#22CC7712", border: "1px solid #22CC7738", fontSize: 12, color: T.gray }}>
                  <strong style={{ color: "#22CC77" }}>Strengths:</strong> {vibe.strengths}
                </div>
              )}
              {vibe.blindSpots && (
                <div style={{ padding: "9px 12px", borderRadius: 10, background: `${T.red}12`, border: `1px solid ${T.red}38`, fontSize: 12, color: T.gray }}>
                  <strong style={{ color: T.red }}>Watch Out:</strong> {vibe.blindSpots}
                </div>
              )}
            </div>
          )}
        </BentoSurface>

        {/* 2. LIVE WEATHER + DAILY LIFE TRACKER */}
        <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "1fr 1.2fr" : "1fr", gap: 14 }}>
          {/* Live Weather Card */}
          <BentoSurface T={T} style={{ padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {weather && !weather.outdoorFriendly ? (
                  <CloudRain size={17} style={{ color: T.blue }} />
                ) : (
                  <Sun size={17} style={{ color: T.gold }} />
                )}
                <span className="font-display" style={{ fontSize: 14.5, fontWeight: 800, color: T.white }}>
                  Live Weather Sync
                </span>
              </div>
              <button
                onClick={handleUseLocation}
                disabled={weatherBusy}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "6px 10px",
                  borderRadius: 8,
                  background: `${T.p}1D`,
                  border: `1px solid ${T.p}44`,
                  color: T.p,
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              >
                <Compass size={12} />
                <span>Use GPS</span>
              </button>
            </div>

            <form onSubmit={handleSearchCity} style={{ display: "flex", gap: 6, marginBottom: 12 }}>
              <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 7, padding: "8px 10px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}` }}>
                <Search size={13} style={{ color: T.muted, flexShrink: 0 }} />
                <input
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Enter city (e.g. London, Mumbai, Austin)…"
                  style={{ width: "100%", background: "transparent", border: "none", color: T.white, fontSize: 12.5, outline: "none" }}
                />
              </div>
              <button
                type="submit"
                disabled={weatherBusy || !cityQuery.trim()}
                style={{
                  padding: "8px 12px",
                  borderRadius: 9,
                  border: "none",
                  background: T.p,
                  color: accentInk,
                  fontSize: 12,
                  fontWeight: 800,
                  opacity: weatherBusy || !cityQuery.trim() ? 0.5 : 1,
                }}
              >
                {weatherBusy ? "…" : "Sync"}
              </button>
            </form>

            {weather ? (
              <div style={{ padding: 12, borderRadius: 12, background: T.surface, border: `1px solid ${T.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: T.dim }}>
                    <MapPin size={12} style={{ color: T.p }} />
                    <span>{weather.locationName}</span>
                  </div>
                  <div className="font-mono-num" style={{ fontSize: 26, fontWeight: 900, color: T.white, marginTop: 2 }}>
                    {Math.round(weather.tempC)}°C
                  </div>
                  <div style={{ fontSize: 12.5, color: T.gray }}>{weather.condition} · Feels {Math.round(weather.feelsLikeC)}°C</div>
                </div>
                <div style={{ textAlign: "right", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                  <span
                    style={{
                      padding: "4px 9px",
                      borderRadius: 7,
                      fontSize: 11,
                      fontWeight: 800,
                      background: weather.outdoorFriendly ? "#22CC7722" : `${T.blue}22`,
                      color: weather.outdoorFriendly ? "#22CC77" : T.blue,
                    }}
                  >
                    {weather.outdoorFriendly ? "Outdoor Ready" : "Indoor Bias"}
                  </span>
                  <span className="font-mono-num" style={{ fontSize: 11, color: T.dim, display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Wind size={11} /> {weather.windKmh} km/h
                  </span>
                </div>
              </div>
            ) : (
              <div style={{ padding: 14, borderRadius: 11, background: T.surface, border: `1px dashed ${T.border}`, fontSize: 12.5, color: T.dim, textAlign: "center" }}>
                Sync GPS or enter a city so Blaze adapts today&apos;s outdoor/indoor workout & energy schedule.
              </div>
            )}
          </BentoSurface>

          {/* Daily Life & Activity Check-In */}
          <BentoSurface T={T} style={{ padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Activity size={17} style={{ color: T.p }} />
                <span className="font-display" style={{ fontSize: 14.5, fontWeight: 800, color: T.white }}>
                  Today&apos;s Life Metrics
                </span>
              </div>
              <span className="font-mono-num" style={{ fontSize: 11, color: T.dim }}>
                Sleep · Fuel · Output
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 11, color: T.gray, display: "flex", alignItems: "center", gap: 5 }}>
                  <Moon size={12} style={{ color: T.blue }} /> Sleep (hrs)
                </span>
                <input
                  type="number"
                  min={2}
                  max={14}
                  step={0.5}
                  value={lifeCheckIn.sleepHours}
                  onChange={(e) => updateLife("sleepHours", Math.max(2, Math.min(14, Number(e.target.value) || 7)))}
                  style={{ padding: "8px 10px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 13 }}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 11, color: T.gray, display: "flex", alignItems: "center", gap: 5 }}>
                  <Zap size={12} style={{ color: T.gold }} /> Energy (1-10)
                </span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={lifeCheckIn.energyLevel}
                  onChange={(e) => updateLife("energyLevel", Math.max(1, Math.min(10, Number(e.target.value) || 7)))}
                  style={{ padding: "8px 10px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 13 }}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 11, color: T.gray, display: "flex", alignItems: "center", gap: 5 }}>
                  <Flame size={12} style={{ color: T.red }} /> Training (mins)
                </span>
                <input
                  type="number"
                  min={0}
                  max={240}
                  step={5}
                  value={lifeCheckIn.trainingMins}
                  onChange={(e) => updateLife("trainingMins", Math.max(0, Math.min(240, Number(e.target.value) || 0)))}
                  style={{ padding: "8px 10px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 13 }}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 11, color: T.gray, display: "flex", alignItems: "center", gap: 5 }}>
                  <Droplets size={12} style={{ color: T.blue }} /> Water (L) & Fuel ({lifeCheckIn.nutritionScore}/10)
                </span>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    type="number"
                    min={0.5}
                    max={8}
                    step={0.5}
                    value={lifeCheckIn.waterLiters}
                    onChange={(e) => updateLife("waterLiters", Math.max(0.5, Math.min(8, Number(e.target.value) || 2)))}
                    style={{ width: "50%", padding: "8px 8px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 13 }}
                  />
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={lifeCheckIn.nutritionScore}
                    onChange={(e) => updateLife("nutritionScore", Math.max(1, Math.min(10, Number(e.target.value) || 7)))}
                    title="Nutrition score 1-10"
                    style={{ width: "50%", padding: "8px 8px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 13 }}
                  />
                </div>
              </label>
            </div>

            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: 11, color: T.gray, marginBottom: 6 }}>Activity Intensity</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {ACTIVITY_LEVELS.map((lvl) => {
                  const active = lifeCheckIn.activityLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updateLife("activityLevel", lvl)}
                      style={{
                        padding: "6px 10px",
                        borderRadius: 8,
                        border: `1px solid ${active ? T.p : T.border}`,
                        background: active ? `${T.p}22` : T.surface,
                        color: active ? T.p : T.gray,
                        fontSize: 11.5,
                        fontWeight: active ? 700 : 500,
                      }}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ marginTop: 10 }}>
              <input
                value={lifeCheckIn.focusGoal}
                onChange={(e) => updateLife("focusGoal", e.target.value)}
                placeholder="Main thing you want to conquer today…"
                style={{ width: "100%", padding: "9px 12px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 13, outline: "none" }}
              />
            </div>
          </BentoSurface>
        </div>

        {/* 3. GENERATE & DISPLAY TODAY'S ROUTINE + SESSION */}
        <BentoSurface T={T} spotlight style={{ padding: isDesktop ? 22 : 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: routine ? 16 : 0 }}>
            <div>
              <div className="font-display" style={{ fontSize: 17, fontWeight: 900, color: T.white }}>
                Today&apos;s Routine &amp; Training Session
              </div>
              <div style={{ fontSize: 12.5, color: T.dim, marginTop: 2 }}>
                Calibrated to your 7-answer level, weather, sleep, nutrition &amp; activity load.
              </div>
            </div>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={handleBuildRoutine}
              disabled={routineBusy}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 18px",
                borderRadius: 11,
                border: "none",
                background: T.p,
                color: accentInk,
                fontSize: 13,
                fontWeight: 900,
                boxShadow: `0 4px 20px ${T.p}44`,
              }}
            >
              {routineBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
              <span>{routineBusy ? "Building…" : routine ? "Rebuild Today's Plan" : "Build Today's Routine"}</span>
            </motion.button>
          </div>

          {routine && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14, padding: 14, borderRadius: 12, background: T.surface, border: `1px solid ${T.border}`, flexWrap: "wrap" }}>
                <RadialGaugeRing pct={routine.readinessScore} size={62} strokeWidth={6} T={T} />
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div className="font-display" style={{ fontSize: 15.5, fontWeight: 800, color: T.white }}>
                    {routine.headline}
                  </div>
                  <div style={{ fontSize: 12.5, color: T.p, marginTop: 3, fontWeight: 600 }}>
                    {routine.weatherAdaptation}
                  </div>
                  <div style={{ fontSize: 12, color: T.gray, marginTop: 3 }}>
                    {routine.pushDirective}
                  </div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "1fr 1fr" : "1fr", gap: 10 }}>
                <div style={{ padding: 14, borderRadius: 12, background: T.surface, border: `1px solid ${T.border}` }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: T.p, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>
                    Today&apos;s Key Session · {routine.todaySessionTitle}
                  </div>
                  <div style={{ fontSize: 13, color: T.white, lineHeight: 1.55 }}>{routine.todaySessionPlan}</div>
                </div>

                <div style={{ padding: 14, borderRadius: 12, background: T.surface, border: `1px solid ${T.border}` }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#22CC77", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4, display: "flex", alignItems: "center", gap: 5 }}>
                    <Utensils size={12} /> Nutrition &amp; Hydration Target
                  </div>
                  <div style={{ fontSize: 13, color: T.white, lineHeight: 1.55 }}>{routine.nutritionTarget}</div>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {routine.blocks.map((b, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 12,
                      padding: "11px 13px",
                      borderRadius: 11,
                      background: T.surface,
                      border: `1px solid ${T.border}`,
                    }}
                  >
                    <span
                      className="font-mono-num"
                      style={{
                        fontSize: 11.5,
                        fontWeight: 800,
                        color: catColor(b.category),
                        minWidth: 68,
                        paddingTop: 2,
                      }}
                    >
                      {b.time}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: T.white }}>{b.title}</div>
                      <div style={{ fontSize: 12.5, color: T.gray, marginTop: 2, lineHeight: 1.45 }}>{b.detail}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  onClick={() => {
                    onAddRoutineToSprint(routine.blocks.map((b) => `${b.time} — ${b.title}`));
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "9px 14px",
                    borderRadius: 9,
                    background: `${T.p}1E`,
                    border: `1px solid ${T.p}44`,
                    color: T.p,
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  <Plus size={14} /> Add Routine to Daily Sprint
                </button>
                <button
                  onClick={() => onOpenFocus(45, routine.todaySessionTitle)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "9px 14px",
                    borderRadius: 9,
                    background: T.surface,
                    border: `1px solid ${T.border}`,
                    color: T.white,
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  <Timer size={14} style={{ color: T.gold }} /> Launch Focus Session
                </button>
                <button
                  onClick={() => onDiscussRoutine(routine)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "9px 14px",
                    borderRadius: 9,
                    background: T.surface,
                    border: `1px solid ${T.border}`,
                    color: T.gray,
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  <CheckCircle2 size={14} style={{ color: "#22CC77" }} /> Refine in Chat
                </button>
              </div>
            </div>
          )}
        </BentoSurface>
      </div>
    </div>
  );
}
