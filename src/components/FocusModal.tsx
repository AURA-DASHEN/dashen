import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Pause, Play, RotateCcw, Timer, X } from "lucide-react";
import { getAccentInk, SK_FOCUS_STATS } from "../constants";
import type { ThemeTokens } from "../types";
import { playSound } from "../utils";
import { RadialGaugeRing } from "./BentoKit";
import { triggerSparkFromEvent } from "./SparkBurstCanvas";

const PRESETS = [15, 25, 45, 60];

export function FocusModal({
  open,
  onClose,
  T,
  soundEnabled,
  initialMins = 25,
  initialLabel = "Deep Execution Block",
  onSessionComplete,
}: {
  open: boolean;
  onClose: () => void;
  T: ThemeTokens;
  soundEnabled: boolean;
  initialMins?: number;
  initialLabel?: string;
  onSessionComplete?: (mins: number, label: string) => void;
}) {
  const [durationMins, setDurationMins] = useState(initialMins);
  const [secondsLeft, setSecondsLeft] = useState(initialMins * 60);
  const [running, setRunning] = useState(false);
  const [label, setLabel] = useState(initialLabel);
  const [completedMins, setCompletedMins] = useState<number>(() => {
    try {
      const raw = typeof window !== "undefined" ? localStorage.getItem(SK_FOCUS_STATS) : null;
      return raw ? Math.max(0, Number(raw) || 0) : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (open) {
      setDurationMins(initialMins);
      setSecondsLeft(initialMins * 60);
      setLabel(initialLabel);
      setRunning(false);
    }
  }, [open, initialMins, initialLabel]);

  useEffect(() => {
    if (!running || !open) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playSound("confirm", soundEnabled);
          const nextTotal = completedMins + durationMins;
          setCompletedMins(nextTotal);
          try {
            localStorage.setItem(SK_FOCUS_STATS, String(nextTotal));
          } catch {
            // ignore
          }
          onSessionComplete?.(durationMins, label);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, open, soundEnabled, durationMins, completedMins, label, onSessionComplete]);

  const totalSecs = Math.max(60, durationMins * 60);
  const pct = Math.round(((totalSecs - secondsLeft) / totalSecs) * 100);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const accentInk = getAccentInk(T);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 85,
            background: "rgba(4,6,14,0.78)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 420,
              background: T.card,
              border: `1px solid ${T.p}55`,
              borderRadius: 18,
              padding: 22,
              boxShadow: "0 24px 70px rgba(0,0,0,0.72)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Timer size={18} style={{ color: T.p }} />
                <span className="font-display" style={{ fontSize: 16, fontWeight: 900, color: T.white }}>
                  Focused Session
                </span>
              </div>
              <button
                onClick={onClose}
                aria-label="Close focus clock"
                style={{ width: 32, height: 32, borderRadius: 8, background: T.surface, border: `1px solid ${T.border}`, color: T.gray, display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <X size={15} />
              </button>
            </div>

            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="What are you locking in on?"
              style={{
                width: "100%",
                padding: "9px 12px",
                borderRadius: 10,
                background: T.surface,
                border: `1px solid ${T.border}`,
                color: T.white,
                fontSize: 13,
                marginBottom: 14,
                outline: "none",
              }}
            />

            <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 18 }}>
              {PRESETS.map((m) => {
                const active = durationMins === m;
                return (
                  <button
                    key={m}
                    onClick={() => {
                      setRunning(false);
                      setDurationMins(m);
                      setSecondsLeft(m * 60);
                    }}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: `1px solid ${active ? T.p : T.border}`,
                      background: active ? `${T.p}22` : T.surface,
                      color: active ? T.p : T.gray,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {m}m
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", justifyContent: "center", marginBottom: 18 }}>
              <RadialGaugeRing pct={pct} size={136} strokeWidth={9} T={T} centerText={`${mins}:${secs}`} />
            </div>

            <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
              <button
                onClick={(e) => {
                  if (!running) triggerSparkFromEvent(e, { color: T.p, count: 10 });
                  playSound("switch", soundEnabled);
                  setRunning((r) => !r);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 22px",
                  borderRadius: 11,
                  border: "none",
                  background: T.p,
                  color: accentInk,
                  fontSize: 13.5,
                  fontWeight: 800,
                }}
              >
                {running ? <Pause size={15} /> : <Play size={15} />}
                <span>{running ? "Pause" : secondsLeft === 0 ? "Restart" : "Start Focus"}</span>
              </button>

              <button
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(durationMins * 60);
                }}
                title="Reset timer"
                style={{
                  padding: "10px 14px",
                  borderRadius: 11,
                  background: T.surface,
                  border: `1px solid ${T.border}`,
                  color: T.gray,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 12.5,
                }}
              >
                <RotateCcw size={14} /> Reset
              </button>
            </div>

            <div style={{ marginTop: 16, paddingTop: 12, borderTop: `1px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: T.dim }}>
              <span>Logged deep work total</span>
              <span className="font-mono-num" style={{ color: T.p, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 4 }}>
                <Check size={12} /> {completedMins} mins
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
