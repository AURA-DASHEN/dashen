import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Check, ChevronDown, Lock, Sparkles, X, Zap } from "lucide-react";
import { AGENT_ENGINES } from "../constants";
import type { AgentEngineConfig, AgentMode, ThemeTokens } from "../types";

interface AgentEngineModalProps {
  open: boolean;
  onClose: () => void;
  selectedMode: AgentMode;
  onSelectMode: (mode: AgentMode) => void;
  isPro: boolean;
  onOpenProModal: () => void;
  showToast: (msg: string) => void;
  T: ThemeTokens;
  isDesktop?: boolean;
}

export function AgentEngineModal({
  open,
  onClose,
  selectedMode,
  onSelectMode,
  isPro,
  onOpenProModal,
  showToast,
  T,
  isDesktop = false,
}: AgentEngineModalProps) {
  if (!open) return null;

  const handleSelect = (engine: AgentEngineConfig) => {
    if (engine.isProOnly && !isPro) {
      showToast(`★ Pro Feature: ${engine.name} requires Blaze Pro.`);
      onOpenProModal();
      return;
    }
    onSelectMode(engine.id);
    onClose();
  };

  return (
    <AnimatePresence>
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 998,
          background: "rgba(3, 4, 12, 0.78)",
          backdropFilter: "blur(14px)",
          display: "flex",
          alignItems: isDesktop ? "center" : "flex-end",
          justifyContent: "center",
          padding: isDesktop ? 20 : 0,
        }}
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: isDesktop ? 18 : "100%", scale: isDesktop ? 0.96 : 1 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: isDesktop ? 14 : "100%", scale: isDesktop ? 0.96 : 1 }}
          transition={{ type: "spring", damping: 28, stiffness: 340 }}
          onClick={(e) => e.stopPropagation()}
          style={{
            width: "100%",
            maxWidth: isDesktop ? 480 : "100%",
            background: "#080914",
            border: `1px solid ${T.border}E0`,
            borderRadius: isDesktop ? 20 : "22px 22px 0 0",
            boxShadow: "0 24px 60px rgba(0,0,0,0.85), 0 0 35px rgba(255,102,0,0.12)",
            display: "flex",
            flexDirection: "column",
            maxHeight: isDesktop ? "86vh" : "85vh",
            overflow: "hidden",
          }}
        >
          {/* Grab Bar for Mobile */}
          {!isDesktop && (
            <div style={{ display: "flex", justifyContent: "center", paddingTop: 10, paddingBottom: 4 }}>
              <div style={{ width: 42, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.22)" }} />
            </div>
          )}

          {/* Grok-style Header: Premium Banner */}
          <div
            style={{
              padding: "16px 20px 14px",
              borderBottom: "1px solid rgba(255,255,255,0.07)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "linear-gradient(180deg, rgba(255,102,0,0.08) 0%, transparent 100%)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  background: "linear-gradient(135deg, #FF6600, #FFB020)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#000",
                  boxShadow: "0 0 16px rgba(255,102,0,0.4)",
                }}
              >
                <Zap size={18} />
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="font-display" style={{ fontSize: 16, fontWeight: 900, color: "#FFFFFF", letterSpacing: "0.02em" }}>
                    Blaze Intelligence
                  </span>
                  {isPro ? (
                    <span
                      style={{
                        fontSize: 9.5,
                        fontWeight: 900,
                        color: "#000",
                        background: "#22CC77",
                        padding: "2px 6px",
                        borderRadius: 5,
                        letterSpacing: "0.08em",
                      }}
                    >
                      PRO ACTIVE
                    </span>
                  ) : null}
                </div>
                <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.55)", marginTop: 1 }}>
                  {isPro ? "5-Agent orchestration unlocked" : "Choose your Blaze AI engine"}
                </div>
              </div>
            </div>

            {!isPro ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProModal();
                }}
                style={{
                  background: "#FFFFFF",
                  color: "#000000",
                  border: "none",
                  padding: "7px 14px",
                  borderRadius: 18,
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: "pointer",
                  letterSpacing: "0.02em",
                  boxShadow: "0 2px 10px rgba(255,255,255,0.25)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  flexShrink: 0,
                }}
              >
                <Sparkles size={13} />
                <span>Unlock Pro</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                style={{ background: "none", border: "none", color: "rgba(255,255,255,0.5)", padding: 6, cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            )}
          </div>

          {/* Engine Choice List */}
          <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
            {AGENT_ENGINES.map((engine) => {
              const isSelected = selectedMode === engine.id;
              const isLocked = engine.isProOnly && !isPro;

              return (
                <motion.div
                  key={engine.id}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => handleSelect(engine)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "12px 14px",
                    borderRadius: 14,
                    background: isSelected
                      ? "rgba(255,255,255,0.06)"
                      : "rgba(255,255,255,0.02)",
                    border: `1px solid ${
                      isSelected
                        ? `${engine.accentColor}77`
                        : "rgba(255,255,255,0.06)"
                    }`,
                    cursor: "pointer",
                    transition: "all 0.18s ease",
                    position: "relative",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 12, minWidth: 0, flex: 1, paddingRight: 8 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: `${engine.accentColor}1C`,
                        border: `1px solid ${engine.accentColor}44`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 18,
                        flexShrink: 0,
                        marginTop: 1,
                      }}
                    >
                      {engine.icon}
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                        <span className="font-display" style={{ fontSize: 14, fontWeight: 800, color: "#FFFFFF" }}>
                          {engine.name}
                        </span>
                        {engine.isProOnly && (
                          <span
                            style={{
                              fontSize: 9,
                              fontWeight: 900,
                              color: "#000",
                              background: "linear-gradient(135deg, #FFB020, #FF6600)",
                              padding: "1px 6px",
                              borderRadius: 4,
                              letterSpacing: "0.06em",
                            }}
                          >
                            PRO ONLY
                          </span>
                        )}
                        {!engine.isProOnly && engine.id === "grape" && (
                          <span
                            style={{
                              fontSize: 9,
                              fontWeight: 800,
                              color: "rgba(255,255,255,0.75)",
                              background: "rgba(255,255,255,0.12)",
                              padding: "1px 5px",
                              borderRadius: 4,
                            }}
                          >
                            SINGLE AGENT
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", marginTop: 2, fontWeight: 500 }}>
                        {engine.tagline}
                      </div>
                      <div style={{ fontSize: 11, color: "rgba(255,255,255,0.42)", marginTop: 3, lineHeight: 1.35 }}>
                        {engine.description}
                      </div>
                    </div>
                  </div>

                  <div style={{ flexShrink: 0, display: "flex", alignItems: "center", paddingLeft: 6 }}>
                    {isSelected ? (
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: "50%",
                          background: engine.accentColor,
                          color: "#000",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          boxShadow: `0 0 12px ${engine.accentColor}88`,
                        }}
                      >
                        <Check size={14} strokeWidth={3} />
                      </div>
                    ) : isLocked ? (
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: "50%",
                          background: "rgba(255,255,255,0.06)",
                          color: "rgba(255,255,255,0.45)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Lock size={12} />
                      </div>
                    ) : (
                      <div
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: "50%",
                          border: "2px solid rgba(255,255,255,0.18)",
                        }}
                      />
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Bottom Close chevron bar (Grok style) */}
          <div
            style={{
              padding: "10px 16px",
              borderTop: "1px solid rgba(255,255,255,0.06)",
              display: "flex",
              justifyContent: "flex-end",
              background: "rgba(0,0,0,0.35)",
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{
                width: 38,
                height: 38,
                borderRadius: "50%",
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <ChevronDown size={20} />
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
