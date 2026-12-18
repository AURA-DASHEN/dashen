import { useState } from "react";
import { BLAZE_LOGO_SRC } from "../constants";

export function BlazeFlameHero({ size = "lg" }: { size?: "lg" | "md" | "sm" }) {
  const [hovered, setHovered] = useState(false);
  const emblemSize = size === "lg" ? 132 : size === "md" ? 106 : 84;
  const titleSize = size === "lg" ? 54 : size === "md" ? 42 : 32;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: "relative",
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: size === "lg" ? "6px 18px 8px" : "4px 12px 6px",
        userSelect: "none",
        transform: hovered ? "scale(1.03)" : "scale(1)",
        transition: "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <div
        style={{
          width: emblemSize,
          height: emblemSize,
          borderRadius: "50%",
          overflow: "hidden",
          background: "#04040E",
          border: "1px solid rgba(255, 255, 255, 0.16)",
          boxShadow: hovered
            ? "0 0 28px rgba(255, 176, 32, 0.28), 0 10px 26px rgba(0, 0, 0, 0.78)"
            : "0 0 18px rgba(0, 0, 0, 0.75), 0 6px 18px rgba(0, 0, 0, 0.65)",
          transition: "box-shadow 0.28s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: size === "lg" ? 8 : 6,
        }}
      >
        <img
          src={BLAZE_LOGO_SRC}
          alt="Blaze Logo"
          referrerPolicy="no-referrer"
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
            pointerEvents: "none",
          }}
        />
      </div>

      {/* Clean non-overlapping BLAZE wordmark */}
      <div
        className="font-display"
        style={{
          fontWeight: 900,
          fontSize: titleSize,
          letterSpacing: "0.08em",
          color: "#FFFFFF",
          lineHeight: 0.96,
          marginTop: size === "lg" ? 4 : 2,
          animation: "blazeGlow 3s ease-in-out infinite",
        }}
      >
        BLAZE
      </div>

      {/* Distinct Aura studio signature with breathing room */}
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          marginTop: 8,
        }}
      >
        <span
          style={{
            width: hovered ? 28 : 22,
            height: 1,
            background: "linear-gradient(90deg, transparent, rgba(255,176,32,0.85))",
            transition: "width 0.25s ease",
          }}
        />
        <span
          style={{
            fontSize: size === "lg" ? 10.5 : 9.5,
            letterSpacing: "0.3em",
            color: "rgba(255,255,255,0.68)",
            textTransform: "uppercase",
            fontWeight: 700,
          }}
        >
          BY <span style={{ color: "#FFB020", fontWeight: 800 }}>AURA</span>
        </span>
        <span
          style={{
            width: hovered ? 28 : 22,
            height: 1,
            background: "linear-gradient(90deg, rgba(255,176,32,0.85), transparent)",
            transition: "width 0.25s ease",
          }}
        />
      </div>
    </div>
  );
}
