import React, { useState } from "react";
import { Check, Copy, Terminal } from "lucide-react";
import type { ThemeTokens } from "../types";

interface FormattedAssistantReplyProps {
  content: string;
  T: ThemeTokens;
  isStreaming?: boolean;
}

function cleanAssistantOutput(raw: string): string {
  if (!raw) return "";
  let s = raw
    .replace(/<thespian_thinking>[\s\S]*?<\/thespian_thinking>/gi, "")
    .replace(/<thought>[\s\S]*?<\/thought>/gi, "")
    .replace(/<thinking>[\s\S]*?<\/thinking>/gi, "")
    .replace(/^[\s\S]*?<\/thespian_thinking>/i, "")
    .replace(/^[\s\S]*?<\/thought>/i, "")
    .replace(/^[\s\S]*?<\/thinking>/i, "")
    .replace(/<thespian_thinking>[\s\S]*$/i, "")
    .replace(/<thought>[\s\S]*$/i, "")
    .replace(/<thinking>[\s\S]*$/i, "")
    .replace(/\[⚡\s*Thespian 5[^\]]*\]/gi, "")
    .replace(/^(?:PHASE\s*[12]\s*[—\-:].*|\[(?:Agent|Sub-Agent)\s*\d[^\]]*\].*|[•\-\*]?\s*Sub-Agent\s*\d+\b.*)\n?/gim, "")
    .replace(/<\/?(?:thespian_thinking|thought|thinking)>/gi, "");
  return s.trim();
}

export function FormattedAssistantReply({
  content,
  T,
  isStreaming = false,
}: FormattedAssistantReplyProps) {
  const mainContent = cleanAssistantOutput(content);

  if (!mainContent && isStreaming) {
    return (
      <div
        style={{
          fontSize: 12,
          color: T.dim,
          fontStyle: "italic",
          padding: "4px 0",
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        <span>Thinking…</span>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {mainContent ? <StructuredTextRenderer text={mainContent} T={T} /> : null}
    </div>
  );
}

function StructuredTextRenderer({ text, T }: { text: string; T: ThemeTokens }) {
  const rawBlocks = text.split(/\n{2,}/);

  const colors = [
    { border: "#00D2FF", bg: "rgba(0, 210, 255, 0.06)", badge: "#00D2FF" },
    { border: "#FFB020", bg: "rgba(255, 176, 32, 0.06)", badge: "#FFB020" },
    { border: "#10B981", bg: "rgba(16, 185, 129, 0.06)", badge: "#10B981" },
    { border: "#A855F7", bg: "rgba(168, 85, 247, 0.06)", badge: "#A855F7" },
    { border: "#FF4B4B", bg: "rgba(255, 75, 75, 0.06)", badge: "#FF4B4B" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {rawBlocks.map((block, idx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        if (trimmed.startsWith("```")) {
          return <CodeBlockCard key={idx} raw={trimmed} T={T} />;
        }

        if (/^#{1,4}\s+/.test(trimmed)) {
          const colorCfg = colors[idx % colors.length];
          const lines = trimmed.split("\n");
          const headerText = lines[0].replace(/^#{1,4}\s+/, "");
          const bodyLines = lines.slice(1).join("\n").trim();

          return (
            <div
              key={idx}
              style={{
                borderRadius: 12,
                background: colorCfg.bg,
                border: `1px solid ${colorCfg.border}33`,
                borderLeft: `4px solid ${colorCfg.border}`,
                padding: "10px 14px",
                display: "flex",
                flexDirection: "column",
                gap: 6,
                boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
              }}
            >
              <div
                className="font-display"
                style={{
                  fontSize: 14,
                  fontWeight: 800,
                  color: colorCfg.badge,
                  letterSpacing: "0.02em",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span>{headerText}</span>
              </div>
              {bodyLines && (
                <div style={{ fontSize: 13, lineHeight: 1.55, color: T.white }}>
                  <FormattedLineGroup text={bodyLines} T={T} />
                </div>
              )}
            </div>
          );
        }

        if (trimmed.startsWith(">")) {
          const quoteText = trimmed.replace(/^>\s*/gm, "");
          return (
            <div
              key={idx}
              style={{
                borderRadius: 10,
                background: "rgba(255, 176, 32, 0.08)",
                border: "1px solid rgba(255, 176, 32, 0.35)",
                borderLeft: "3px solid #FFB020",
                padding: "9px 13px",
                fontSize: 13,
                lineHeight: 1.5,
                color: "#FFE8B3",
              }}
            >
              <FormattedLineGroup text={quoteText} T={T} />
            </div>
          );
        }

        const isNumbered = /^\d+[\.\)]\s+/.test(trimmed);
        if (isNumbered) {
          const items = trimmed.split(/\n(?=\d+[\.\)]\s+)/);
          return (
            <div
              key={idx}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 7,
                background: "rgba(255,255,255,0.025)",
                padding: "10px 12px",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.07)",
              }}
            >
              {items.map((it, itemIdx) => {
                const match = it.match(/^(\d+)[\.\)]\s+([\s\S]*)/);
                const num = match ? match[1] : String(itemIdx + 1);
                const body = match ? match[2] : it;

                return (
                  <div key={itemIdx} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                    <span
                      className="font-mono-num"
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: "50%",
                        background: `${T.p}22`,
                        color: T.p,
                        border: `1px solid ${T.p}55`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 10.5,
                        fontWeight: 900,
                        flexShrink: 0,
                        marginTop: 1,
                      }}
                    >
                      {num.padStart(2, "0")}
                    </span>
                    <div style={{ fontSize: 13, lineHeight: 1.5, color: T.white, flex: 1 }}>
                      <FormattedLineGroup text={body} T={T} />
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }

        return (
          <div key={idx} style={{ fontSize: 13.5, lineHeight: 1.56, color: T.white }}>
            <FormattedLineGroup text={trimmed} T={T} />
          </div>
        );
      })}
    </div>
  );
}

function FormattedLineGroup({ text, T }: { text: string; T: ThemeTokens }) {
  const lines = text.split("\n");
  const bulletColors = ["#00D2FF", "#FFB020", "#10B981", "#C084FC", "#FB7185"];

  return (
    <>
      {lines.map((line, li) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={li} style={{ height: 4 }} />;

        const isBullet = /^[\-\*•›]\s+/.test(trimmed);
        const content = isBullet ? trimmed.replace(/^[\-\*•›]\s+/, "") : line;
        const bulletColor = bulletColors[li % bulletColors.length];

        return (
          <div
            key={li}
            style={{
              display: isBullet ? "flex" : "block",
              alignItems: "flex-start",
              gap: isBullet ? 7 : 0,
              paddingLeft: isBullet ? 4 : 0,
              marginBottom: 4,
            }}
          >
            {isBullet && (
              <span style={{ color: bulletColor, fontSize: 13, lineHeight: 1.4, flexShrink: 0, fontWeight: 900 }}>
                •
              </span>
            )}
            <span style={{ wordBreak: "break-word", flex: isBullet ? 1 : undefined }}>
              <InlineTextFormatter raw={content} T={T} seed={li} />
            </span>
          </div>
        );
      })}
    </>
  );
}

const HIGHLIGHT_PALETTE = ["#38BDF8", "#FBBF24", "#34D399", "#C084FC", "#FB7185"];

function InlineTextFormatter({ raw, T, seed = 0 }: { raw: string; T: ThemeTokens; seed?: number }) {
  const parts: React.ReactNode[] = [];
  let remaining = raw;
  let keyIdx = 0;

  // Colorize leading "Label:" patterns at the start of a line when not already wrapped in **
  const leadingLabel = remaining.match(/^([A-Z][A-Za-z0-9 &/+_-]{1,36}:)(\s+)/);
  if (leadingLabel && !remaining.startsWith("**")) {
    const labelColor = HIGHLIGHT_PALETTE[seed % HIGHLIGHT_PALETTE.length];
    parts.push(
      <span key={keyIdx++} style={{ fontWeight: 800, color: labelColor }}>
        {leadingLabel[1]}
      </span>
    );
    parts.push(leadingLabel[2]);
    remaining = remaining.slice(leadingLabel[0].length);
  }

  while (remaining) {
    const badgeMatch = remaining.match(
      /^(\[(?:Priority|Status|Verdict|Impact|Stage|Action|Style|Camera|Lens|Mode|Tier)[:\s]+([^\]]+)\])/i
    );
    if (badgeMatch) {
      const full = badgeMatch[1];
      remaining = remaining.slice(full.length);
      parts.push(
        <span
          key={keyIdx++}
          style={{
            fontSize: 10,
            fontWeight: 800,
            padding: "1px 6px",
            borderRadius: 5,
            background: "linear-gradient(135deg, rgba(255,102,0,0.22), rgba(255,176,32,0.22))",
            color: "#FFB020",
            border: "1px solid rgba(255,176,32,0.45)",
            margin: "0 3px",
            letterSpacing: "0.04em",
            display: "inline-block",
          }}
        >
          {full.replace(/[\[\]]/g, "")}
        </span>
      );
      continue;
    }

    const boldMatch = remaining.match(/^(\*\*(.+?)\*\*)/);
    if (boldMatch) {
      const full = boldMatch[1];
      const inner = boldMatch[2];
      const accentColor = HIGHLIGHT_PALETTE[(seed + keyIdx) % HIGHLIGHT_PALETTE.length];
      remaining = remaining.slice(full.length);
      parts.push(
        <strong key={keyIdx++} style={{ fontWeight: 800, color: accentColor }}>
          {inner}
        </strong>
      );
      continue;
    }

    const codeMatch = remaining.match(/^(`([^`]+)`)/);
    if (codeMatch) {
      const full = codeMatch[1];
      const inner = codeMatch[2];
      remaining = remaining.slice(full.length);
      parts.push(
        <code
          key={keyIdx++}
          className="font-mono-num"
          style={{
            background: "rgba(56, 189, 248, 0.1)",
            color: T.gold,
            padding: "2px 5px",
            borderRadius: 4,
            fontSize: 11.5,
            border: "1px solid rgba(56, 189, 248, 0.24)",
          }}
        >
          {inner}
        </code>
      );
      continue;
    }

    const nextSpecial = remaining.search(/(\[|\*\*|`)/);
    if (nextSpecial === -1) {
      parts.push(remaining);
      break;
    } else if (nextSpecial === 0) {
      parts.push(remaining[0]);
      remaining = remaining.slice(1);
    } else {
      parts.push(remaining.slice(0, nextSpecial));
      remaining = remaining.slice(nextSpecial);
    }
  }

  return <>{parts}</>;
}

function CodeBlockCard({ raw, T }: { raw: string; T: ThemeTokens }) {
  const [copied, setCopied] = useState(false);
  const lines = raw.split("\n");
  const langMatch = lines[0].replace(/^```/, "").trim();
  const endsWithFence = lines.length > 1 && lines[lines.length - 1].trim() === "```";
  const codeBody = (endsWithFence ? lines.slice(1, -1) : lines.slice(1)).join("\n");
  const isPromptBlock = /^(prompt|image|art|negative|midjourney|flux|text)?$/i.test(langMatch);

  const handleCopy = () => {
    void navigator.clipboard.writeText(codeBody);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      style={{
        borderRadius: 10,
        background: isPromptBlock ? "linear-gradient(160deg, #090B1A 0%, #110A1E 100%)" : "#05060E",
        border: isPromptBlock ? "1px solid rgba(192, 132, 252, 0.38)" : "1px solid rgba(255,255,255,0.12)",
        overflow: "hidden",
        boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "6px 12px",
          background: isPromptBlock ? "rgba(168, 85, 247, 0.12)" : "rgba(255,255,255,0.04)",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Terminal size={12} style={{ color: isPromptBlock ? "#C084FC" : T.p }} />
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 800,
              color: isPromptBlock ? "#E9D5FF" : "rgba(255,255,255,0.68)",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            {langMatch || "prompt"}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          style={{
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 6,
            color: copied ? "#22CC77" : "#F8FAFC",
            fontSize: 10.5,
            fontWeight: 700,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "2px 8px",
          }}
        >
          {copied ? <Check size={11} /> : <Copy size={11} />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre
        className={isPromptBlock ? undefined : "font-mono-num"}
        style={{
          margin: 0,
          padding: "11px 13px",
          fontSize: isPromptBlock ? 12.5 : 12,
          lineHeight: 1.58,
          color: isPromptBlock ? "#F5E8FF" : "#E2E8F0",
          overflowX: isPromptBlock ? "visible" : "auto",
          whiteSpace: isPromptBlock ? "pre-wrap" : "pre",
          wordBreak: isPromptBlock ? "break-word" : "normal",
        }}
      >
        <code>{codeBody}</code>
      </pre>
    </div>
  );
}
