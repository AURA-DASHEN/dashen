import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Check, Flame, Plus, Trash2 } from "lucide-react";
import { getAccentInk } from "../constants";
import type { SprintTask, ThemeTokens } from "../types";
import { fmtTime, playSound, uid } from "../utils";
import { BentoSurface, RadialGaugeRing } from "./BentoKit";
import { triggerSparkFromEvent } from "./SparkBurstCanvas";

export function SprintPane({
  tasks,
  setTasks,
  onAskNextMove,
  T,
  soundEnabled,
}: {
  tasks: SprintTask[];
  setTasks: React.Dispatch<React.SetStateAction<SprintTask[]>>;
  onAskNextMove: () => void;
  T: ThemeTokens;
  soundEnabled: boolean;
}) {
  const [text, setText] = useState("");

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    playSound("send", soundEnabled);
    setTasks((prev) => [
      { id: uid(), text: text.trim(), done: false, source: "Manual", createdAt: new Date().toISOString() },
      ...prev,
    ]);
    setText("");
  };

  const toggle = (id: string, e: React.MouseEvent<HTMLElement>) => {
    const task = tasks.find((t) => t.id === id);
    playSound("switch", soundEnabled);
    if (task && !task.done) {
      triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 18 });
    }
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const remove = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const clearCompleted = () => {
    setTasks((prev) => prev.filter((t) => !t.done));
  };

  const doneCount = tasks.filter((t) => t.done).length;
  const remaining = tasks.length - doneCount;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 20px 32px" }}>
      <div style={{ maxWidth: 780, margin: "0 auto" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 22 }}>
          <div>
            <h1 className="font-display" style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", color: T.white }}>
              Daily Sprint
            </h1>
            <p style={{ fontSize: 13, color: T.gray, marginTop: 4 }}>
              Execute today's non-negotiables. Pin any Blaze action step directly from chat.
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={onAskNextMove}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 16px",
              minHeight: 42,
              borderRadius: 10,
              border: `1px solid ${T.p}55`,
              background: `${T.p}18`,
              color: T.p,
              fontWeight: 700,
              fontSize: 13,
              whiteSpace: "nowrap",
            }}
          >
            <Flame size={15} />
            Get Next Move
          </motion.button>
        </div>

        {/* Rich Bento Command Progress Panel */}
        <BentoSurface
          T={T}
          spotlight
          hud
          accentBorder={pct === 100 && tasks.length > 0}
          style={{ padding: "18px 20px", marginBottom: 18 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <RadialGaugeRing pct={pct} size={74} strokeWidth={6.5} T={T} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: T.dim, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  Today&apos;s Execution
                </span>
                <span className="font-mono-num" style={{ fontSize: 14, fontWeight: 800, color: T.p }}>
                  {doneCount} / {tasks.length} cleared
                </span>
              </div>
              <div style={{ height: 8, borderRadius: 4, background: T.surface, overflow: "hidden", marginBottom: 10 }}>
                <motion.div
                  initial={false}
                  animate={{ width: `${pct}%` }}
                  transition={{ type: "spring", stiffness: 250, damping: 28 }}
                  style={{ position: "relative", height: "100%", background: `linear-gradient(90deg, ${T.p}, ${T.gold})`, overflow: "hidden" }}
                >
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.48), transparent)",
                      animation: "barShimmer 2.2s ease-in-out infinite",
                    }}
                  />
                </motion.div>
              </div>
              <div style={{ display: "flex", gap: 12, fontSize: 11.5, color: T.gray }}>
                <span><strong className="font-mono-num" style={{ color: T.white }}>{doneCount}</strong> done</span>
                <span><strong className="font-mono-num" style={{ color: T.p }}>{remaining}</strong> remaining</span>
              </div>
            </div>
          </div>
        </BentoSurface>

        {/* Add Task Form */}
        <form onSubmit={addTask} style={{ display: "flex", gap: 10, marginBottom: 20 }}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add a concrete action for today…"
            style={{
              flex: 1,
              padding: "12px 14px",
              minHeight: 46,
              borderRadius: 12,
              background: T.surface,
              border: `1px solid ${T.border}`,
              color: T.white,
              fontSize: 14,
              outline: "none",
            }}
          />
          <motion.button
            whileHover={text.trim() ? { scale: 1.02 } : undefined}
            whileTap={text.trim() ? { scale: 0.96 } : undefined}
            type="submit"
            disabled={!text.trim()}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "0 18px",
              minHeight: 46,
              borderRadius: 12,
              border: "none",
              background: text.trim() ? T.p : T.surface,
              color: text.trim() ? getAccentInk(T) : T.muted,
              fontWeight: 700,
              fontSize: 13,
              whiteSpace: "nowrap",
            }}
          >
            <Plus size={16} />
            Add Move
          </motion.button>
        </form>

        {/* Task List */}
        {tasks.length === 0 ? (
          <BentoSurface T={T} spotlight style={{ padding: "40px 24px", textAlign: "center" }}>
            <div className="font-display" style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>
              Sprint board is clear
            </div>
            <p style={{ fontSize: 13, color: T.gray }}>
              Add your own daily move above or tap "Pin to Sprint" on any Blaze response.
            </p>
          </BentoSurface>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <AnimatePresence>
              {tasks.map((task) => (
                <motion.div
                  key={task.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -18 }}
                  whileHover={{ y: -1 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 14px",
                    minHeight: 54,
                    background: `linear-gradient(180deg, rgba(255,255,255,0.035) 0%, transparent 100%), ${T.card}E0`,
                    border: `1px solid ${task.done ? `${T.p}44` : T.border}`,
                    borderRadius: 12,
                  }}
                >
                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    onClick={(e) => toggle(task.id, e)}
                    style={{
                      width: 24,
                      height: 24,
                      minWidth: 24,
                      borderRadius: 7,
                      border: `2px solid ${task.done ? T.p : T.muted}`,
                      background: task.done ? T.p : "transparent",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: getAccentInk(T),
                    }}
                  >
                    <motion.span
                      animate={{ scale: task.done ? [1, 1.28, 1] : 1 }}
                      transition={{ duration: 0.25 }}
                      style={{ display: "flex", alignItems: "center", justifyContent: "center" }}
                    >
                      {task.done && <Check size={14} strokeWidth={3} />}
                    </motion.span>
                  </motion.button>
                  <div onClick={(e) => toggle(task.id, e)} style={{ flex: 1, cursor: "pointer", minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 500,
                        color: task.done ? T.dim : T.white,
                        textDecoration: task.done ? "line-through" : "none",
                        lineHeight: 1.45,
                      }}
                    >
                      {task.text}
                    </div>
                    <div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>
                      {task.source || "Sprint"} · <span className="font-mono-num">{fmtTime(task.createdAt)}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => remove(task.id)}
                    title="Delete task"
                    style={{
                      minWidth: 36,
                      minHeight: 36,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "transparent",
                      border: "none",
                      color: T.muted,
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
            {doneCount > 0 && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={clearCompleted}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 8,
                    background: "transparent",
                    border: `1px solid ${T.border}`,
                    color: T.gray,
                    fontSize: 12,
                  }}
                >
                  Clear completed ({doneCount})
                </motion.button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
