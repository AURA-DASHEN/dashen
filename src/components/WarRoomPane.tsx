import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Check, Crosshair, Plus, Target, Trash2 } from "lucide-react";
import { getAccentInk } from "../constants";
import type { GoalItem, ThemeTokens } from "../types";
import { playSound, uid } from "../utils";
import { BentoSurface, RadialGaugeRing } from "./BentoKit";
import { triggerSparkFromEvent } from "./SparkBurstCanvas";

const CATEGORIES: GoalItem["category"][] = ["Revenue", "Content", "Skill", "Fitness", "Other"];

export function WarRoomPane({
  goals,
  setGoals,
  onAttackGoal,
  T,
  soundEnabled,
}: {
  goals: GoalItem[];
  setGoals: React.Dispatch<React.SetStateAction<GoalItem[]>>;
  onAttackGoal: (goal: GoalItem) => void;
  T: ThemeTokens;
  soundEnabled: boolean;
}) {
  const [creating, setCreating] = useState(goals.length === 0);
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState("2027-01-01");
  const [category, setCategory] = useState<GoalItem["category"]>("Revenue");
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});
  const [filterCat, setFilterCat] = useState<"All" | GoalItem["category"]>("All");

  const addGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    playSound("confirm", soundEnabled);
    triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 16 });
    const newGoal: GoalItem = {
      id: uid(),
      title: title.trim(),
      target: target.trim() || "100% Execution",
      deadline: deadline || "Ongoing",
      category,
      milestones: [
        { id: uid(), text: "Lock in daily 4-hour deep work block", done: false },
        { id: uid(), text: "Ship first version / outreach batch", done: false },
      ],
      createdAt: new Date().toISOString(),
    };
    setGoals((prev) => [newGoal, ...prev]);
    setTitle("");
    setTarget("");
    setCreating(false);
  };

  const toggleMilestone = (goalId: string, msId: string, e: React.MouseEvent<HTMLButtonElement>) => {
    const goal = goals.find((g) => g.id === goalId);
    const ms = goal?.milestones.find((m) => m.id === msId);
    playSound("switch", soundEnabled);
    if (ms && !ms.done) {
      triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 18 });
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

  const addMilestone = (goalId: string) => {
    const text = (milestoneInputs[goalId] || "").trim();
    if (!text) return;
    playSound("send", soundEnabled);
    setGoals((prev) =>
      prev.map((g) =>
        g.id !== goalId ? g : { ...g, milestones: [...g.milestones, { id: uid(), text, done: false }] }
      )
    );
    setMilestoneInputs((prev) => ({ ...prev, [goalId]: "" }));
  };

  const deleteGoal = (goalId: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== goalId));
  };

  const filtered = filterCat === "All" ? goals : goals.filter((g) => g.category === filterCat);
  const totalMilestones = goals.reduce((acc, g) => acc + g.milestones.length, 0);
  const doneMilestones = goals.reduce((acc, g) => acc + g.milestones.filter((m) => m.done).length, 0);
  const completionPct = totalMilestones ? Math.round((doneMilestones / totalMilestones) * 100) : 0;

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 20px 32px" }}>
      <div style={{ maxWidth: 940, margin: "0 auto" }}>
        {/* Header Row */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 22 }}>
          <div>
            <h1 className="font-display" style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", color: T.white }}>
              Goal War Room
            </h1>
            <p style={{ fontSize: 13, color: T.gray, marginTop: 4 }}>
              Set the target, break it into milestones, and launch Blaze directly onto any objective.
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.03, boxShadow: `0 6px 24px ${T.p}44` }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setCreating((v) => !v)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 18px",
              minHeight: 42,
              borderRadius: 10,
              border: "none",
              background: T.p,
              color: getAccentInk(T),
              fontWeight: 700,
              fontSize: 13,
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            <Plus size={16} />
            {creating ? "Close Form" : "New Goal"}
          </motion.button>
        </div>

        {/* Rich Bento Summary Strip */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
            gap: 12,
            marginBottom: 20,
          }}
        >
          <BentoSurface T={T} spotlight style={{ padding: "14px 16px" }}>
            <div style={{ fontSize: 11.5, color: T.dim, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
              Active Targets
            </div>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
              <div className="font-mono-num" style={{ fontSize: 28, fontWeight: 800, color: T.white }}>
                {goals.length}
              </div>
              <span style={{ fontSize: 11.5, color: T.p, fontWeight: 700 }}>Locked in</span>
            </div>
          </BentoSurface>

          <BentoSurface T={T} style={{ padding: "14px 16px" }}>
            <div style={{ fontSize: 11.5, color: T.dim, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
              Milestones Cleared
            </div>
            <div className="font-mono-num" style={{ fontSize: 24, fontWeight: 800, color: T.white, marginBottom: 8 }}>
              {doneMilestones} <span style={{ fontSize: 14, color: T.dim }}>/ {totalMilestones}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 3 }}>
              {Array.from({ length: 8 }).map((_, idx) => {
                const filled = completionPct >= ((idx + 1) / 8) * 100;
                return (
                  <div
                    key={idx}
                    style={{
                      height: 4,
                      borderRadius: 2,
                      background: filled ? T.p : T.surface,
                      transition: "background 0.25s ease",
                    }}
                  />
                );
              })}
            </div>
          </BentoSurface>

          <BentoSurface T={T} accentBorder={completionPct === 100 && totalMilestones > 0} style={{ padding: "12px 16px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <div>
                <div style={{ fontSize: 11.5, color: T.dim, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>
                  Execution Rate
                </div>
                <div style={{ fontSize: 12, color: T.gray }}>
                  {totalMilestones === 0 ? "Add milestones" : `${totalMilestones - doneMilestones} remaining`}
                </div>
              </div>
              <RadialGaugeRing pct={completionPct} size={58} strokeWidth={5.5} T={T} />
            </div>
          </BentoSurface>
        </div>

        {/* Filter Bar */}
        {goals.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 20 }}>
            {(["All", ...CATEGORIES] as const).map((cat) => {
              const active = filterCat === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setFilterCat(cat)}
                  style={{
                    position: "relative",
                    padding: "7px 14px",
                    minHeight: 36,
                    borderRadius: 8,
                    border: `1px solid ${active ? `${T.p}88` : T.border}`,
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
                      layoutId="warroom-filter-pill"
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
                  <span style={{ position: "relative", zIndex: 1 }}>{cat}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Create Goal Form */}
        <AnimatePresence initial={false}>
          {creating && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              style={{ marginBottom: 24 }}
            >
              <BentoSurface T={T} spotlight hud style={{ padding: 20 }}>
                <form onSubmit={addGoal}>
                  <div className="font-display" style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>
                    Lock In a New Target
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12, marginBottom: 14 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 12, color: T.dim, marginBottom: 6 }}>Goal Title</label>
                      <input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Build a $1M Stream Business"
                        style={{ width: "100%", padding: "11px 13px", borderRadius: 10, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 14, outline: "none" }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12, color: T.dim, marginBottom: 6 }}>Target Number</label>
                      <input
                        value={target}
                        onChange={(e) => setTarget(e.target.value)}
                        placeholder="e.g. $1,000,000 ARR or 1M Subs"
                        style={{ width: "100%", padding: "11px 13px", borderRadius: 10, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 14, outline: "none" }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12, color: T.dim, marginBottom: 6 }}>Deadline</label>
                      <input
                        type="date"
                        value={deadline}
                        onChange={(e) => setDeadline(e.target.value)}
                        style={{ width: "100%", padding: "11px 13px", borderRadius: 10, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 14, outline: "none" }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12, color: T.dim, marginBottom: 6 }}>Track</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as GoalItem["category"])}
                        style={{ width: "100%", padding: "11px 13px", borderRadius: 10, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 14, outline: "none" }}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                    <button
                      type="button"
                      onClick={() => setCreating(false)}
                      style={{ padding: "10px 16px", borderRadius: 10, background: "transparent", border: `1px solid ${T.border}`, color: T.gray, fontSize: 13 }}
                    >
                      Cancel
                    </button>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="submit"
                      disabled={!title.trim()}
                      style={{
                        padding: "10px 20px",
                        borderRadius: 10,
                        border: "none",
                        background: title.trim() ? T.p : T.surface,
                        color: title.trim() ? getAccentInk(T) : T.muted,
                        fontWeight: 700,
                        fontSize: 13,
                      }}
                    >
                      Save Goal
                    </motion.button>
                  </div>
                </form>
              </BentoSurface>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Goals List */}
        {filtered.length === 0 ? (
          <BentoSurface T={T} spotlight style={{ padding: "44px 24px", textAlign: "center" }}>
            <Target size={32} style={{ color: T.p, margin: "0 auto 12px" }} />
            <div className="font-display" style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>
              No targets locked yet
            </div>
            <p style={{ fontSize: 13, color: T.gray, maxWidth: 380, margin: "0 auto" }}>
              Add your primary objective above so Blaze can track milestones and build attack plans around it.
            </p>
          </BentoSurface>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <AnimatePresence>
              {filtered.map((goal, idx) => {
                const doneCount = goal.milestones.filter((m) => m.done).length;
                const pct = goal.milestones.length ? Math.round((doneCount / goal.milestones.length) * 100) : 0;
                const completed = pct === 100 && goal.milestones.length > 0;
                return (
                  <motion.div
                    key={goal.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    whileHover={{ y: -2 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    style={{ display: "flex" }}
                  >
                    <BentoSurface
                      T={T}
                      spotlight={idx === 0 || completed}
                      accentBorder={completed}
                      style={{ flex: 1, padding: 18 }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: 14, height: "100%" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 12, color: T.dim, marginBottom: 4 }}>
                              {goal.category} · {goal.target} · Due <span className="font-mono-num">{goal.deadline}</span>
                            </div>
                            <h3 className="font-display" style={{ fontSize: 17, fontWeight: 700, color: T.white, lineHeight: 1.35 }}>
                              {goal.title}
                            </h3>
                          </div>
                          <button
                            onClick={() => deleteGoal(goal.id)}
                            title="Delete goal"
                            style={{
                              minWidth: 36,
                              minHeight: 36,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              borderRadius: 8,
                              background: "transparent",
                              border: "none",
                              color: T.muted,
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        {/* Animated Shimmer Progress bar */}
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.gray, marginBottom: 6 }}>
                            <span>Milestones</span>
                            <span className="font-mono-num" style={{ color: T.p, fontWeight: 700 }}>
                              {doneCount}/{goal.milestones.length} ({pct}%)
                            </span>
                          </div>
                          <div style={{ height: 6, borderRadius: 4, background: T.surface, overflow: "hidden" }}>
                            <motion.div
                              initial={false}
                              animate={{ width: `${pct}%` }}
                              transition={{ type: "spring", stiffness: 250, damping: 28 }}
                              style={{ position: "relative", height: "100%", background: T.p, overflow: "hidden" }}
                            >
                              <div
                                style={{
                                  position: "absolute",
                                  inset: 0,
                                  background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)",
                                  animation: "barShimmer 2.4s ease-in-out infinite",
                                }}
                              />
                            </motion.div>
                          </div>
                        </div>

                        {/* Milestones */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          {goal.milestones.map((ms) => (
                            <motion.button
                              key={ms.id}
                              whileTap={{ scale: 0.985 }}
                              onClick={(e) => toggleMilestone(goal.id, ms.id, e)}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                padding: "8px 10px",
                                minHeight: 40,
                                borderRadius: 8,
                                background: T.surface,
                                border: `1px solid ${ms.done ? `${T.p}44` : T.border}`,
                                textAlign: "left",
                                color: ms.done ? T.dim : T.white,
                                fontSize: 13,
                                textDecoration: ms.done ? "line-through" : "none",
                                transition: "border-color .15s ease, color .15s ease",
                              }}
                            >
                              <motion.span
                                animate={{ scale: ms.done ? [1, 1.3, 1] : 1 }}
                                transition={{ duration: 0.25 }}
                                style={{
                                  width: 18,
                                  height: 18,
                                  borderRadius: 5,
                                  border: `1.5px solid ${ms.done ? T.p : T.muted}`,
                                  background: ms.done ? T.p : "transparent",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  flexShrink: 0,
                                  color: getAccentInk(T),
                                }}
                              >
                                {ms.done && <Check size={12} strokeWidth={3} />}
                              </motion.span>
                              <span style={{ flex: 1 }}>{ms.text}</span>
                            </motion.button>
                          ))}
                        </div>

                        {/* Add milestone */}
                        <div style={{ display: "flex", gap: 8 }}>
                          <input
                            value={milestoneInputs[goal.id] || ""}
                            onChange={(e) => setMilestoneInputs((p) => ({ ...p, [goal.id]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addMilestone(goal.id);
                              }
                            }}
                            placeholder="Add milestone…"
                            style={{
                              flex: 1,
                              padding: "8px 11px",
                              minHeight: 38,
                              borderRadius: 8,
                              background: T.surface,
                              border: `1px solid ${T.border}`,
                              color: T.white,
                              fontSize: 13,
                              outline: "none",
                            }}
                          />
                          <motion.button
                            whileTap={{ scale: 0.94 }}
                            type="button"
                            onClick={() => addMilestone(goal.id)}
                            style={{
                              padding: "0 12px",
                              minHeight: 38,
                              borderRadius: 8,
                              background: T.surface,
                              border: `1px solid ${T.border}`,
                              color: T.gray,
                              fontSize: 12,
                              fontWeight: 600,
                            }}
                          >
                            Add
                          </motion.button>
                        </div>

                        {/* Attack with Blaze CTA */}
                        <motion.button
                          whileHover={{ scale: 1.015 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => onAttackGoal(goal)}
                          style={{
                            marginTop: "auto",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 8,
                            width: "100%",
                            padding: "11px 16px",
                            minHeight: 42,
                            borderRadius: 10,
                            border: `1px solid ${T.p}55`,
                            background: `${T.p}16`,
                            color: T.p,
                            fontWeight: 700,
                            fontSize: 13,
                            whiteSpace: "nowrap",
                          }}
                        >
                          <Crosshair size={15} />
                          Attack Goal with Blaze
                        </motion.button>
                      </div>
                    </BentoSurface>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
