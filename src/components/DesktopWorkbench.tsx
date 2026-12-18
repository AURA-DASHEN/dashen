import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Clock,
  Coffee,
  Copy,
  Crosshair,
  Download,
  FileText,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { getAccentInk, SK_FOCUS_STATS } from "../constants";
import type { ChatMessage, GoalItem, LangStrings, SprintTask, ThemeTokens } from "../types";
import { playSound, uid } from "../utils";
import { LoungePane } from "./LoungePane";
import { triggerSparkAtElement, triggerSparkFromEvent } from "./SparkBurstCanvas";

export type WorkbenchTab = "timer" | "notes" | "deck";

interface FocusStats {
  date: string;
  blocks: number;
  minutes: number;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function DesktopWorkbench({
  T,
  L,
  activeTab,
  setActiveTab,
  splitLounge,
  onSetSplitLounge,
  goals,
  setGoals,
  tasks,
  setTasks,
  notes,
  setNotes,
  focusTriggerNonce,
  onSendToBlaze,
  onAttackGoal,
  onOpenWarRoom,
  onOpenSprint,
  loungeMsgs,
  loungeSending,
  onSendLounge,
  onRetryLounge,
  onClearLounge,
  onCopyText,
  soundEnabled,
  showToast,
  storageScope,
}: {
  T: ThemeTokens;
  L: LangStrings;
  storageScope?: string;
  activeTab: WorkbenchTab;
  setActiveTab: (t: WorkbenchTab) => void;
  splitLounge: boolean;
  onSetSplitLounge: (v: boolean) => void;
  goals: GoalItem[];
  setGoals: React.Dispatch<React.SetStateAction<GoalItem[]>>;
  tasks: SprintTask[];
  setTasks: React.Dispatch<React.SetStateAction<SprintTask[]>>;
  notes: string;
  setNotes: React.Dispatch<React.SetStateAction<string>>;
  focusTriggerNonce: number;
  onSendToBlaze: (text: string) => void;
  onAttackGoal: (goal: GoalItem) => void;
  onOpenWarRoom: () => void;
  onOpenSprint: () => void;
  loungeMsgs: ChatMessage[];
  loungeSending: boolean;
  onSendLounge: (txt: string) => void;
  onRetryLounge: () => void;
  onClearLounge: () => void;
  onCopyText: (txt: string) => void;
  soundEnabled: boolean;
  showToast: (msg: string) => void;
}) {
  const accentInk = getAccentInk(T);
  const ringRef = useRef<HTMLDivElement | null>(null);

  // Focus Timer state
  const [durationMin, setDurationMin] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [ringFlash, setRingFlash] = useState(false);
  const [linkedTaskId, setLinkedTaskId] = useState<string>("");
  const focusStorageKey = `${SK_FOCUS_STATS}::${storageScope || "guest"}`;
  const [stats, setStats] = useState<FocusStats>(() => {
    try {
      const raw = localStorage.getItem(focusStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as FocusStats;
        if (parsed.date === todayKey()) return parsed;
      }
    } catch {
      // ignore
    }
    return { date: todayKey(), blocks: 0, minutes: 0 };
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(focusStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as FocusStats;
        if (parsed.date === todayKey()) {
          setStats(parsed);
          return;
        }
      }
    } catch {
      // ignore
    }
    setStats({ date: todayKey(), blocks: 0, minutes: 0 });
  }, [focusStorageKey]);

  // Inline Sprint input inside Deck
  const [quickTask, setQuickTask] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(focusStorageKey, JSON.stringify(stats));
    } catch {
      // ignore
    }
  }, [stats, focusStorageKey]);

  // Trigger from slash command `/focus` or Home card
  useEffect(() => {
    if (focusTriggerNonce > 0) {
      setDurationMin(25);
      setSecondsLeft(25 * 60);
      setRunning(true);
      onSetSplitLounge(false);
      setActiveTab("timer");
    }
  }, [focusTriggerNonce, onSetSplitLounge, setActiveTab]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playSound("confirm", soundEnabled);
          setRingFlash(true);
          window.setTimeout(() => setRingFlash(false), 900);
          triggerSparkAtElement(ringRef.current, { color: T.p, secondary: T.gold, count: 28, spread: 1.35 });
          setStats((s) => {
            const d = todayKey();
            const base = s.date === d ? s : { date: d, blocks: 0, minutes: 0 };
            return { date: d, blocks: base.blocks + 1, minutes: base.minutes + durationMin };
          });
          showToast(`${durationMin}-minute Focus Block completed!`);
          return durationMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, durationMin, soundEnabled, showToast, T.p, T.gold]);

  const applyPreset = (mins: number) => {
    playSound("switch", soundEnabled);
    setRunning(false);
    setDurationMin(mins);
    setSecondsLeft(mins * 60);
  };

  const adjustMinutes = (delta: number) => {
    const next = Math.min(120, Math.max(5, durationMin + delta));
    setRunning(false);
    setDurationMin(next);
    setSecondsLeft(next * 60);
  };

  const toggleTask = (id: string, e: React.MouseEvent<HTMLButtonElement>) => {
    const target = tasks.find((t) => t.id === id);
    playSound("switch", soundEnabled);
    if (target && !target.done) {
      triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 16 });
    }
    setTasks((p) => p.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const addQuickTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTask.trim()) return;
    playSound("send", soundEnabled);
    setTasks((p) => [
      { id: uid(), text: quickTask.trim(), done: false, source: "Workbench", createdAt: new Date().toISOString() },
      ...p,
    ]);
    setQuickTask("");
  };

  const toggleMilestone = (goalId: string, msId: string, e: React.MouseEvent<HTMLButtonElement>) => {
    const goal = goals.find((g) => g.id === goalId);
    const ms = goal?.milestones.find((m) => m.id === msId);
    playSound("switch", soundEnabled);
    if (ms && !ms.done) {
      triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 16 });
    }
    setGoals((prev) =>
      prev.map((g) =>
        g.id !== goalId
          ? g
          : {
              ...g,
              milestones: g.milestones.map((m) => (m.id === msId ? { ...m, done: !m.done } : m)),
            }
      )
    );
  };

  const exportNotes = () => {
    const blob = new Blob([`# Blaze Workspace Notes\n\n${notes}`], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `blaze-notes-${todayKey()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Notes exported (.md)");
  };

  const insertTimestamp = () => {
    const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setNotes((prev) => (prev.trim() ? `${prev.trimEnd()}\n\n[${stamp}] ` : `[${stamp}] `));
  };

  const topGoal = goals[0];
  const topPct = topGoal?.milestones.length
    ? Math.round((topGoal.milestones.filter((m) => m.done).length / topGoal.milestones.length) * 100)
    : 0;

  const totalSeconds = durationMin * 60;
  const progressRatio = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;
  const ringRadius = 62;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);
  const tipAngle = -Math.PI / 2 + progressRatio * Math.PI * 2;
  const tipX = 76 + Math.cos(tipAngle) * ringRadius;
  const tipY = 76 + Math.sin(tipAngle) * ringRadius;

  const wordCount = notes.trim() ? notes.trim().split(/\s+/).length : 0;
  const openTasks = tasks.filter((t) => !t.done);
  const currentModeKey = splitLounge ? "lounge" : activeTab;

  return (
    <aside
      style={{
        width: splitLounge ? 410 : 352,
        flexShrink: 0,
        borderLeft: `1px solid ${T.border}`,
        background: `${T.surface}E6`,
        backdropFilter: "blur(14px)",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
        transition: "width 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      {/* Workbench Mode Header */}
      <div
        style={{
          padding: "10px 12px",
          borderBottom: `1px solid ${T.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 4, flex: 1 }}>
          {(
            [
              { id: "timer" as const, label: "Focus", icon: <Clock size={13} /> },
              { id: "notes" as const, label: "Notes", icon: <FileText size={13} /> },
              { id: "deck" as const, label: "Deck", icon: <Target size={13} /> },
            ]
          ).map((item) => {
            const active = !splitLounge && activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSetSplitLounge(false);
                  setActiveTab(item.id);
                }}
                style={{
                  position: "relative",
                  flex: 1,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  padding: "7px 8px",
                  borderRadius: 8,
                  border: `1px solid ${active ? `${T.p}88` : "transparent"}`,
                  background: "transparent",
                  color: active ? T.p : T.gray,
                  fontSize: 12,
                  fontWeight: active ? 700 : 500,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                }}
              >
                {active && (
                  <motion.div
                    layoutId="workbench-tab-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: 7,
                      background: `${T.p}1F`,
                      zIndex: 0,
                    }}
                  />
                )}
                <span style={{ position: "relative", zIndex: 1, display: "inline-flex", alignItems: "center", gap: 5 }}>
                  {item.icon}
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>

        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={() => onSetSplitLounge(!splitLounge)}
          title="Dock The Lounge side-by-side"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            padding: "7px 9px",
            borderRadius: 8,
            border: `1px solid ${splitLounge ? T.p : T.border}`,
            background: splitLounge ? `${T.p}24` : T.card,
            color: splitLounge ? T.p : T.gray,
            fontSize: 12,
            fontWeight: splitLounge ? 700 : 500,
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          <Coffee size={13} />
          <span>Lounge</span>
        </motion.button>
      </div>

      {/* Animated Mode Body */}
      <AnimatePresence mode="wait">
        {currentModeKey === "lounge" && (
          <motion.div
            key="wb-lounge"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}
          >
            <LoungePane
              messages={loungeMsgs}
              sending={loungeSending}
              onSend={onSendLounge}
              onRetry={onRetryLounge}
              onClear={onClearLounge}
              onCopy={onCopyText}
              T={T}
              L={L}
              isDesktop={true}
              compact={true}
            />
          </motion.div>
        )}

        {currentModeKey === "timer" && (
          <motion.div
            key="wb-timer"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 16 }}
          >
            {/* Focus Clock Card */}
            <div
              style={{
                background: T.card,
                border: `1px solid ${ringFlash ? T.p : T.border}`,
                borderRadius: 14,
                padding: "18px 16px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 14,
                boxShadow: ringFlash ? `0 0 28px ${T.p}44` : undefined,
                transition: "border-color 0.25s ease, box-shadow 0.25s ease",
              }}
            >
              <div style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: T.dim, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  Deep Work Clock
                </span>
                <span className="font-mono-num" style={{ fontSize: 11.5, color: T.p, fontWeight: 700 }}>
                  {stats.blocks} blocks · {stats.minutes}m today
                </span>
              </div>

              {/* Animated SVG Progress Ring */}
              <motion.div
                ref={ringRef}
                animate={{ scale: ringFlash ? [1, 1.07, 1] : running ? 1.025 : 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 22 }}
                style={{
                  position: "relative",
                  width: 152,
                  height: 152,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "50%",
                  boxShadow: running ? `0 0 26px ${T.p}28` : undefined,
                  transition: "box-shadow 0.3s ease",
                }}
              >
                <svg width="152" height="152" style={{ overflow: "visible" }}>
                  <circle
                    cx="76"
                    cy="76"
                    r={ringRadius}
                    fill="none"
                    stroke={T.surface}
                    strokeWidth="8"
                  />
                  <circle
                    cx="76"
                    cy="76"
                    r={ringRadius}
                    fill="none"
                    stroke={T.p}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 76 76)"
                    style={{ transition: "stroke-dashoffset 0.5s linear" }}
                  />
                  {running && (
                    <circle
                      cx={tipX}
                      cy={tipY}
                      r="5"
                      fill="#FFFFFF"
                      stroke={T.p}
                      strokeWidth="2.5"
                      style={{
                        filter: `drop-shadow(0 0 8px ${T.p})`,
                        transition: "cx 0.5s linear, cy 0.5s linear",
                      }}
                    />
                  )}
                </svg>
                <div style={{ position: "absolute", textAlign: "center" }}>
                  <div
                    className="font-mono-num"
                    style={{ fontSize: 32, fontWeight: 800, color: T.white, letterSpacing: "0.02em", lineHeight: 1 }}
                  >
                    {formatClock(secondsLeft)}
                  </div>
                  <div style={{ fontSize: 11, color: running ? T.p : T.dim, fontWeight: running ? 700 : 500, marginTop: 5 }}>
                    {running ? "Locked in" : "Ready"}
                  </div>
                </div>
              </motion.div>

              {/* Duration Presets */}
              <div style={{ display: "flex", alignItems: "center", gap: 6, width: "100%" }}>
                {[25, 50, 90].map((m) => {
                  const active = durationMin === m;
                  return (
                    <motion.button
                      key={m}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => applyPreset(m)}
                      className="font-mono-num"
                      style={{
                        flex: 1,
                        padding: "6px 0",
                        borderRadius: 8,
                        border: `1px solid ${active ? T.p : T.border}`,
                        background: active ? `${T.p}22` : T.surface,
                        color: active ? T.p : T.gray,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {m}m
                    </motion.button>
                  );
                })}
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  onClick={() => adjustMinutes(-5)}
                  title="-5 minutes"
                  className="font-mono-num"
                  style={{
                    padding: "6px 9px",
                    borderRadius: 8,
                    border: `1px solid ${T.border}`,
                    background: T.surface,
                    color: T.gray,
                    fontSize: 12,
                  }}
                >
                  -5
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  onClick={() => adjustMinutes(5)}
                  title="+5 minutes"
                  className="font-mono-num"
                  style={{
                    padding: "6px 9px",
                    borderRadius: 8,
                    border: `1px solid ${T.border}`,
                    background: T.surface,
                    color: T.gray,
                    fontSize: 12,
                  }}
                >
                  +5
                </motion.button>
              </div>

              {/* Transport Controls */}
              <div style={{ display: "flex", gap: 8, width: "100%" }}>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={(e) => {
                    playSound("switch", soundEnabled);
                    if (!running) {
                      triggerSparkFromEvent(e, { color: T.p, count: 12, spread: 0.85 });
                    }
                    setRunning((r) => !r);
                  }}
                  style={{
                    flex: 1,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 7,
                    padding: "10px 14px",
                    borderRadius: 10,
                    border: "none",
                    background: T.p,
                    color: accentInk,
                    fontSize: 13,
                    fontWeight: 800,
                    boxShadow: running ? `0 4px 20px ${T.p}44` : undefined,
                  }}
                >
                  {running ? <Pause size={15} /> : <Play size={15} />}
                  <span>{running ? "Pause" : "Start Focus"}</span>
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.92, rotate: -45 }}
                  onClick={() => {
                    setRunning(false);
                    setSecondsLeft(durationMin * 60);
                  }}
                  title="Reset timer"
                  style={{
                    width: 42,
                    borderRadius: 10,
                    border: `1px solid ${T.border}`,
                    background: T.surface,
                    color: T.gray,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <RotateCcw size={15} />
                </motion.button>
              </div>
            </div>

            {/* Link Active Sprint Task */}
            <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 12, padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: T.gray }}>Active Focus Target</span>
                <button onClick={onOpenSprint} style={{ background: "none", border: "none", color: T.p, fontSize: 11.5, fontWeight: 600 }}>
                  Sprint →
                </button>
              </div>
              {openTasks.length === 0 ? (
                <div style={{ fontSize: 12, color: T.dim, lineHeight: 1.5 }}>
                  No open Sprint tasks yet. Switch to <strong style={{ color: T.white }}>Deck</strong> or type{" "}
                  <span className="font-mono-num" style={{ color: T.p }}>/sprint</span> in chat to add one.
                </div>
              ) : (
                <select
                  value={linkedTaskId || openTasks[0]?.id || ""}
                  onChange={(e) => setLinkedTaskId(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 10px",
                    borderRadius: 8,
                    background: T.surface,
                    border: `1px solid ${T.border}`,
                    color: T.white,
                    fontSize: 12.5,
                    outline: "none",
                  }}
                >
                  {openTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.text}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </motion.div>
        )}

        {currentModeKey === "notes" && (
          <motion.div
            key="wb-notes"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            style={{ flex: 1, display: "flex", flexDirection: "column", padding: 14, gap: 10, overflow: "hidden" }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <span className="font-mono-num" style={{ fontSize: 11.5, color: T.dim }}>
                {wordCount} words · Auto-saved
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  onClick={insertTimestamp}
                  title="Insert timestamp"
                  style={{
                    padding: "4px 8px",
                    borderRadius: 6,
                    background: T.card,
                    border: `1px solid ${T.border}`,
                    color: T.gray,
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                >
                  + Time
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    if (!notes.trim()) return;
                    void navigator.clipboard?.writeText(notes);
                    showToast("Notes copied");
                  }}
                  title="Copy notes"
                  style={{
                    padding: "4px 7px",
                    borderRadius: 6,
                    background: T.card,
                    border: `1px solid ${T.border}`,
                    color: T.gray,
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <Copy size={12} />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.92 }}
                  onClick={exportNotes}
                  title="Export notes as Markdown"
                  style={{
                    padding: "4px 7px",
                    borderRadius: 6,
                    background: T.card,
                    border: `1px solid ${T.border}`,
                    color: T.gray,
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <Download size={12} />
                </motion.button>
                {notes.trim() && (
                  <motion.button
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setNotes("")}
                    title="Clear notes"
                    style={{
                      padding: "4px 7px",
                      borderRadius: 6,
                      background: T.card,
                      border: `1px solid ${T.border}`,
                      color: T.muted,
                      display: "flex",
                      alignItems: "center",
                    }}
                  >
                    <Trash2 size={12} />
                  </motion.button>
                )}
              </div>
            </div>

            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Jot down ideas, session takeaways, drafts, or numbers while chatting with Blaze…&#10;&#10;Tip: Click 'Pin to Notes' on any Blaze reply to save it here."
              style={{
                flex: 1,
                width: "100%",
                padding: "12px 13px",
                borderRadius: 12,
                background: T.card,
                border: `1px solid ${T.border}`,
                color: T.white,
                fontSize: 13,
                lineHeight: 1.6,
                resize: "none",
                outline: "none",
              }}
            />

            <motion.button
              whileHover={notes.trim() ? { scale: 1.015 } : undefined}
              whileTap={notes.trim() ? { scale: 0.97 } : undefined}
              onClick={(e) => {
                if (!notes.trim()) return;
                triggerSparkFromEvent(e, { color: T.p, count: 14 });
                onSendToBlaze(
                  `Review and organize these workspace notes into clean next actions:\n\n${notes.trim()}`
                );
              }}
              disabled={!notes.trim()}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                padding: "10px 14px",
                borderRadius: 10,
                border: "none",
                background: notes.trim() ? T.p : T.card,
                color: notes.trim() ? accentInk : T.muted,
                fontSize: 12.5,
                fontWeight: 800,
              }}
            >
              <Send size={14} />
              <span>Send Notes to Blaze</span>
            </motion.button>
          </motion.div>
        )}

        {currentModeKey === "deck" && (
          <motion.div
            key="wb-deck"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            style={{ flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 16 }}
          >
            {/* Primary Target Card */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: T.gray }}>Primary Target</span>
                <button onClick={onOpenWarRoom} style={{ background: "none", border: "none", color: T.p, fontSize: 12, fontWeight: 600 }}>
                  War Room →
                </button>
              </div>
              {topGoal ? (
                <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 12, padding: 13 }}>
                  <div style={{ fontSize: 11, color: T.dim, marginBottom: 4 }}>
                    {topGoal.target} · {topGoal.deadline}
                  </div>
                  <div className="font-display" style={{ fontSize: 14, fontWeight: 700, color: T.white, marginBottom: 8 }}>
                    {topGoal.title}
                  </div>
                  <div style={{ height: 5, borderRadius: 3, background: T.surface, overflow: "hidden", marginBottom: 8 }}>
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
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: topGoal.milestones.length ? 8 : 0 }}>
                    <span className="font-mono-num" style={{ fontSize: 11, color: T.p, fontWeight: 700 }}>
                      {topPct}% cleared
                    </span>
                    <motion.button
                      whileTap={{ scale: 0.94 }}
                      onClick={() => onAttackGoal(topGoal)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "4px 8px",
                        borderRadius: 6,
                        background: `${T.p}1F`,
                        border: `1px solid ${T.p}55`,
                        color: T.p,
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    >
                      <Crosshair size={11} /> Attack
                    </motion.button>
                  </div>
                  {topGoal.milestones.slice(0, 3).map((ms) => (
                    <motion.button
                      key={ms.id}
                      whileTap={{ scale: 0.98 }}
                      onClick={(e) => toggleMilestone(topGoal.id, ms.id, e)}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "6px 8px",
                        marginTop: 4,
                        borderRadius: 7,
                        background: T.surface,
                        border: `1px solid ${ms.done ? `${T.p}44` : T.border}`,
                        color: ms.done ? T.dim : T.gray,
                        textDecoration: ms.done ? "line-through" : "none",
                        fontSize: 11.5,
                        textAlign: "left",
                      }}
                    >
                      <motion.span
                        animate={{ scale: ms.done ? [1, 1.28, 1] : 1 }}
                        transition={{ duration: 0.24 }}
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 4,
                          border: `1.5px solid ${ms.done ? T.p : T.muted}`,
                          background: ms.done ? T.p : "transparent",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                          color: accentInk,
                        }}
                      >
                        {ms.done && <Check size={10} strokeWidth={3} />}
                      </motion.span>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ms.text}</span>
                    </motion.button>
                  ))}
                </div>
              ) : (
                <button
                  onClick={onOpenWarRoom}
                  style={{
                    width: "100%",
                    padding: 13,
                    borderRadius: 12,
                    background: T.card,
                    border: `1px dashed ${T.border}`,
                    color: T.gray,
                    fontSize: 12,
                    textAlign: "left",
                  }}
                >
                  + Lock in your #1 goal in War Room
                </button>
              )}
            </div>

            {/* Inline Sprint Deck */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: T.gray, display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Flame size={13} style={{ color: T.p }} /> Daily Sprint ({openTasks.length} open)
                </span>
                <button onClick={onOpenSprint} style={{ background: "none", border: "none", color: T.p, fontSize: 12, fontWeight: 600 }}>
                  Full View →
                </button>
              </div>

              <form onSubmit={addQuickTask} style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                <input
                  value={quickTask}
                  onChange={(e) => setQuickTask(e.target.value)}
                  placeholder="Quick add move…"
                  style={{
                    flex: 1,
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: T.card,
                    border: `1px solid ${T.border}`,
                    color: T.white,
                    fontSize: 12.5,
                    outline: "none",
                  }}
                />
                <motion.button
                  whileTap={{ scale: 0.92 }}
                  type="submit"
                  disabled={!quickTask.trim()}
                  aria-label="Add sprint move"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 8,
                    border: "none",
                    background: quickTask.trim() ? T.p : T.card,
                    color: quickTask.trim() ? accentInk : T.muted,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Plus size={15} />
                </motion.button>
              </form>

              {tasks.length === 0 ? (
                <div style={{ padding: 14, borderRadius: 12, background: T.card, border: `1px solid ${T.border}`, fontSize: 12, color: T.dim, lineHeight: 1.55 }}>
                  Add a move above or click <Sparkles size={11} style={{ display: "inline", color: T.p }} /> Pin to Sprint on any reply.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <AnimatePresence>
                    {tasks.slice(0, 8).map((t) => (
                      <motion.button
                        key={t.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={(e) => toggleTask(t.id, e)}
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: 9,
                          padding: "9px 10px",
                          borderRadius: 9,
                          background: T.card,
                          border: `1px solid ${t.done ? `${T.p}44` : T.border}`,
                          textAlign: "left",
                          color: t.done ? T.dim : T.white,
                          fontSize: 12,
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
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                            marginTop: 1,
                            color: accentInk,
                          }}
                        >
                          {t.done && <Check size={10} strokeWidth={3} />}
                        </motion.span>
                        <span style={{ lineHeight: 1.4 }}>{t.text}</span>
                      </motion.button>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}
