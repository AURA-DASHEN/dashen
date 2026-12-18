import React from "react";
import type { ThemeTokens } from "../types";

export function CurvedLoop({ T }: { T: ThemeTokens }) {
  const items = [
    "BLAZE BY AURA",
    "CLARITY OVER NOISE",
    "SHARP FOCUS",
    "STEADY MOMENTUM",
    "REAL EXECUTION",
    "ZERO FLUFF",
  ];

  return (
    <div
      style={{
        width: "100%",
        overflow: "hidden",
        padding: "11px 0",
        background: `linear-gradient(90deg, ${T.bg}, ${T.surface}CC 15%, ${T.surface}CC 85%, ${T.bg})`,
        borderTop: `1px solid ${T.border}44`,
        borderBottom: `1px solid ${T.border}44`,
        position: "relative",
        userSelect: "none",
        pointerEvents: "none",
        WebkitMaskImage: "linear-gradient(90deg, transparent 0%, #000 8%, #000 92%, transparent 100%)",
        maskImage: "linear-gradient(90deg, transparent 0%, #000 8%, #000 92%, transparent 100%)",
      }}
    >
      <div
        style={{
          display: "flex",
          width: "max-content",
          whiteSpace: "nowrap",
          animation: "curvedMarquee 26s linear infinite",
        }}
      >
        {[...items, ...items].map((text, i) => (
          <div
            key={i}
            className="font-display"
            style={{
              fontSize: 11.5,
              fontWeight: 800,
              letterSpacing: "0.2em",
              color: i % 2 === 0 ? T.p : T.white,
              opacity: 0.85,
              textTransform: "uppercase",
              display: "inline-flex",
              alignItems: "center",
              gap: 28,
              paddingRight: 28,
            }}
          >
            <span>{text}</span>
            <span style={{ color: T.muted, fontSize: 10 }}>✦</span>
          </div>
        ))}
      </div>
      <style>{`
        @keyframes curvedMarquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}
