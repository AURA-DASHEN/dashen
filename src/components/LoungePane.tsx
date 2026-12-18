import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, Coffee, Copy, RotateCcw, Trash2, Volume2 } from "lucide-react";
import { BLAZE_LOGO_SRC, getAccentInk } from "../constants";
import type { ChatMessage, LangStrings, ThemeTokens } from "../types";
import { fmtTime } from "../utils";
import { FlameEqualizer, KineticSendButton } from "./ChatMotion";

const LOUNGE_STARTERS = [
  { label: "Songs on repeat", prompt: "Yo what kind of tracks and bars you been bumping lately? Put me on." },
  { label: "Shows & cartoons", prompt: "What shows, anime, or old-school cartoons are peak to you right now?" },
  { label: "Talk ball & lore", prompt: "Let's talk ball—WWE, Pokémon, Beyblade, sports, whatever. What's the sharpest take you got today?" },
  { label: "Just passing time", prompt: "Nothing heavy right now, just kicking it to pass time. How's the energy looking?" },
];

export function LoungePane({
  messages,
  sending,
  onSend,
  onRetry,
  onClear,
  onCopy,
  T,
  L,
  isDesktop,
  compact = false,
}: {
  messages: ChatMessage[];
  sending: boolean;
  onSend: (text: string) => void;
  onRetry: () => void;
  onClear: () => void;
  onCopy: (text: string) => void;
  T: ThemeTokens;
  L: LangStrings;
  isDesktop: boolean;
  compact?: boolean;
}) {
  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const taRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, messages[messages.length - 1]?.content, sending]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  }, [input]);

  const canSend = input.trim().length > 0 && !sending;
  const lastMsgIsAssistant = messages[messages.length - 1]?.role === "assistant";

  const submit = () => {
    const clean = input.trim();
    if (!clean || sending) return;
    setInput("");
    onSend(clean);
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const speak = (text: string, idx: number) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speakingIdx === idx) {
      window.speechSynthesis.cancel();
      setSpeakingIdx(null);
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.onend = () => setSpeakingIdx(null);
    u.onerror = () => setSpeakingIdx(null);
    setSpeakingIdx(idx);
    window.speechSynthesis.speak(u);
  };

  const handleCopy = (content: string, idx: number) => {
    onCopy(content);
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx((c) => (c === idx ? null : c)), 1400);
  };

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* Lounge subtle banner */}
      <div
        style={{
          padding: compact ? "8px 14px" : isDesktop ? "10px 28px" : "8px 14px",
          borderBottom: `1px solid ${T.border}88`,
          background: `${T.surface}88`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <Coffee size={15} style={{ color: T.p, flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <span className="font-display" style={{ fontSize: 13, fontWeight: 700, color: T.white }}>
              The Lounge
            </span>
            {!compact && (
              <span style={{ fontSize: 11.5, color: T.dim, marginLeft: 8 }}>
                Off the clock · Doesn&apos;t touch your goals
              </span>
            )}
          </div>
        </div>
        {messages.length > 0 && (
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={onClear}
            title="Clear Lounge chat"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "5px 10px",
              borderRadius: 8,
              background: T.card,
              border: `1px solid ${T.border}`,
              color: T.dim,
              fontSize: 11.5,
              flexShrink: 0,
            }}
          >
            <Trash2 size={12} />
            Clear
          </motion.button>
        )}
      </div>

      {/* Messages area */}
      <div style={{ flex: 1, overflowY: "auto", padding: compact ? "14px 14px 10px" : isDesktop ? "20px 28px 12px" : "12px 12px 8px" }}>
        <div style={{ maxWidth: 740, margin: "0 auto" }}>
          {messages.length === 0 && !sending && (
            <div style={{ padding: compact ? "14px 6px" : "24px 10px", textAlign: "center" }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>🎧</div>
              <div className="font-display" style={{ fontWeight: 800, fontSize: compact ? 16 : 18, marginBottom: 6 }}>
                No goals. Just kick it.
              </div>
              <div style={{ color: T.gray, fontSize: compact ? 12.5 : 13.5, lineHeight: 1.6, maxWidth: 440, margin: "0 auto 16px" }}>
                Talk songs, shows, cartoons, ball, WWE, Beyblade, or random thoughts. Blaze keeps replies short and learns your real vibe.
              </div>
              <div style={{ display: "grid", gridTemplateColumns: isDesktop && !compact ? "repeat(2, 1fr)" : "1fr", gap: 9, maxWidth: 580, margin: "0 auto", textAlign: "left" }}>
                {LOUNGE_STARTERS.map((s, idx) => (
                  <motion.button
                    key={s.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: idx * 0.04 }}
                    whileHover={{ y: -2, borderColor: `${T.p}88` }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => onSend(s.prompt)}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 12,
                      background: `${T.card}CC`,
                      border: `1px solid ${T.border}`,
                      color: T.white,
                      textAlign: "left",
                      transition: "border-color 0.2s ease",
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700, color: T.p, marginBottom: 2 }}>{s.label}</div>
                    <div style={{ fontSize: 12, color: T.gray, lineHeight: 1.4 }}>{s.prompt}</div>
                  </motion.button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => {
            const isU = m.role === "user";
            const userTextColor = "#FFFFFF";
            const userTimeColor = "rgba(255,255,255,.76)";

            if (isU) {
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 14, x: 10, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 360, damping: 28 }}
                  style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}
                >
                  <div
                    style={{
                      maxWidth: isDesktop ? "76%" : "82%",
                      background: `linear-gradient(135deg,${T.userBubble},${T.userBubble2})`,
                      border: `1px solid ${T.p}66`,
                      borderRadius: "16px 4px 16px 16px",
                      padding: "9px 13px",
                      fontSize: 13.5,
                      lineHeight: 1.5,
                      color: userTextColor,
                      boxShadow: `0 6px 20px rgba(0,0,0,0.28)`,
                    }}
                  >
                    <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{m.content}</div>
                    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
                      <span className="font-mono-num" style={{ fontSize: 10, color: userTimeColor, whiteSpace: "nowrap" }}>
                        {fmtTime(m.ts)}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            }

            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 12, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  marginBottom: 13,
                  padding: "10px 13px",
                  borderRadius: 12,
                  background: `${T.surface}8A`,
                  border: `1px solid ${T.border}66`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 5 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <motion.div
                      initial={{ scale: 0.8, rotate: -10 }}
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
                  </div>
                  <span className="font-mono-num" style={{ fontSize: 10, color: T.muted, whiteSpace: "nowrap" }}>
                    {fmtTime(m.ts)}
                  </span>
                </div>

                <div style={{ fontSize: 13.5, lineHeight: 1.54, color: T.white, whiteSpace: "pre-wrap", wordBreak: "break-word", paddingLeft: 27 }}>
                  {m.content}
                </div>

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.08, duration: 0.2 }}
                  style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 7, paddingLeft: 27, flexWrap: "nowrap" }}
                >
                  <button
                    onClick={() => handleCopy(m.content, i)}
                    style={{ background: "none", border: "none", color: copiedIdx === i ? T.p : T.dim, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, padding: "2px 0", whiteSpace: "nowrap" }}
                  >
                    {copiedIdx === i ? <Check size={11.5} /> : <Copy size={11.5} />} {copiedIdx === i ? "Copied" : "Copy"}
                  </button>
                  {!m.err && (
                    <button
                      onClick={() => speak(m.content, i)}
                      style={{ background: "none", border: "none", color: speakingIdx === i ? T.p : T.dim, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, padding: "2px 0", whiteSpace: "nowrap" }}
                    >
                      <Volume2 size={11.5} /> {speakingIdx === i ? "Stop" : "Listen"}
                    </button>
                  )}
                  {m.err && (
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
          })}

          {sending && !lastMsgIsAssistant && <FlameEqualizer T={T} />}
          <div ref={bottomRef} style={{ height: 6 }} />
        </div>
      </div>

      {/* Input */}
      <div style={{ padding: compact ? "10px 14px 12px" : isDesktop ? "10px 28px 16px" : "8px 12px 10px", borderTop: `1px solid ${T.border}AA`, background: `${T.bg}E0`, backdropFilter: "blur(12px)", flexShrink: 0 }}>
        <div style={{ maxWidth: 740, margin: "0 auto", display: "flex", gap: 8, alignItems: "flex-end" }}>
          <textarea
            ref={taRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={onKey}
            placeholder={L.loungePh}
            rows={1}
            style={{
              flex: 1,
              background: T.surface,
              border: `1px solid ${focused ? `${T.p}99` : T.border}`,
              boxShadow: focused ? `0 0 0 1px ${T.p}44, 0 0 18px ${T.p}1C` : "none",
              borderRadius: 12,
              color: T.white,
              padding: "10px 14px",
              fontSize: 14,
              resize: "none",
              outline: "none",
              lineHeight: 1.45,
              maxHeight: 120,
              transition: "border-color 0.2s ease, box-shadow 0.2s ease",
            }}
          />
          <KineticSendButton canSend={canSend} onSend={submit} T={T} />
        </div>
      </div>
    </div>
  );
}
