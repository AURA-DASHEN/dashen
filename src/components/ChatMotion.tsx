import type React from "react";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Send } from "lucide-react";
import { getAccentInk } from "../constants";
import type { ThemeTokens } from "../types";
import { triggerSparkFromEvent } from "./SparkBurstCanvas";

export function FlameEqualizer({ T }: { T: ThemeTokens }) {
  const accentInk = getAccentInk(T);
  const bars = [
    { h: 10, delay: "0s", color: T.p },
    { h: 16, delay: "0.12s", color: T.gold },
    { h: 20, delay: "0.24s", color: T.p },
    { h: 14, delay: "0.36s", color: T.gold },
    { h: 9, delay: "0.48s", color: T.p },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.18 }}
      style={{
        marginBottom: 14,
        padding: "10px 14px",
        borderRadius: 12,
        background: `${T.surface}80`,
        border: `1px solid ${T.p}44`,
        boxShadow: `0 6px 20px ${T.p}14`,
        display: "inline-flex",
        alignItems: "center",
        gap: 11,
      }}
    >
      <motion.div
        animate={{ scale: [1, 1.08, 1], boxShadow: [`0 0 8px ${T.p}44`, `0 0 16px ${T.p}88`, `0 0 8px ${T.p}44`] }}
        transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          flexShrink: 0,
          background: `linear-gradient(135deg,${T.p},${T.d})`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: 900,
          fontSize: 10,
          color: accentInk,
        }}
      >
        B
      </motion.div>
      <div style={{ display: "flex", gap: 4, alignItems: "center", height: 20 }}>
        {bars.map((bar, idx) => (
          <div
            key={idx}
            style={{
              width: 3.5,
              height: bar.h,
              borderRadius: 3,
              background: bar.color,
              transformOrigin: "center bottom",
              animation: `flameWave 0.9s ease-in-out ${bar.delay} infinite`,
            }}
          />
        ))}
      </div>
    </motion.div>
  );
}

export function KineticSendButton({
  canSend,
  onSend,
  T,
  ariaLabel = "Send message",
}: {
  canSend: boolean;
  onSend: () => void;
  T: ThemeTokens;
  ariaLabel?: string;
}) {
  const [launchCount, setLaunchCount] = useState(0);
  const accentInk = getAccentInk(T);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!canSend) return;
    setLaunchCount((c) => c + 1);
    triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 14, spread: 0.9 });
    onSend();
  };

  return (
    <motion.button
      type="button"
      whileHover={canSend ? { scale: 1.06 } : undefined}
      whileTap={canSend ? { scale: 0.91 } : undefined}
      animate={{ scale: canSend ? 1 : 0.98 }}
      transition={{ type: "spring", stiffness: 460, damping: 24 }}
      onClick={handleClick}
      disabled={!canSend}
      aria-label={ariaLabel}
      style={{
        position: "relative",
        width: 42,
        height: 42,
        minWidth: 42,
        borderRadius: 12,
        border: "none",
        background: canSend ? T.p : T.surface,
        color: canSend ? accentInk : T.muted,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "visible",
        boxShadow: canSend ? `0 4px 18px ${T.p}44` : "none",
        transition: "background 0.18s ease, color 0.18s ease, box-shadow 0.2s ease",
      }}
    >
      <AnimatePresence>
        {launchCount > 0 && (
          <motion.span
            key={launchCount}
            initial={{ scale: 0.7, opacity: 0.85 }}
            animate={{ scale: 1.75, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.42, ease: "easeOut" }}
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 12,
              border: `2px solid ${T.p}`,
              pointerEvents: "none",
            }}
          />
        )}
      </AnimatePresence>
      <motion.span
        key={launchCount}
        initial={launchCount > 0 ? { x: -8, y: 8, opacity: 0, scale: 0.75 } : false}
        animate={{ x: 0, y: 0, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 20 }}
        style={{ display: "flex", alignItems: "center", justifyContent: "center" }}
      >
        <Send size={17} />
      </motion.span>
    </motion.button>
  );
}
