import React, { useId } from "react";
import { motion } from "motion/react";
import type { Conversation, SprintTask, ThemeTokens } from "../types";

export function BentoSurface({
  children,
  T,
  style,
  spotlight = false,
  hud = false,
  accentBorder = false,
  onClick,
}: {
  children: React.ReactNode;
  T: ThemeTokens;
  style?: React.CSSProperties;
  spotlight?: boolean;
  hud?: boolean;
  accentBorder?: boolean;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        position: "relative",
        borderRadius: 16,
        background: `linear-gradient(180deg, rgba(255,255,255,0.045) 0%, rgba(255,255,255,0.01) 42%, rgba(0,0,0,0.16) 100%), ${T.card}DC`,
        backdropFilter: "blur(18px)",
        border: `1px solid ${accentBorder ? `${T.p}66` : T.border}`,
        boxShadow: accentBorder
          ? `0 18px 42px rgba(0,0,0,0.48), 0 0 28px ${T.p}16, inset 0 1px 0 rgba(255,255,255,0.08)`
          : `0 14px 36px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.06)`,
        overflow: "hidden",
        cursor: onClick ? "pointer" : undefined,
        ...style,
      }}
    >
      {/* Top luminous 1px hairline highlight */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 1,
          background: `linear-gradient(90deg, transparent 6%, ${spotlight || accentBorder ? T.p : "rgba(255,255,255,0.28)"} 50%, transparent 94%)`,
          opacity: spotlight || accentBorder ? 0.9 : 0.65,
          pointerEvents: "none",
          zIndex: 2,
        }}
      />

      {/* Optional volumetric spotlight */}
      {spotlight && (
        <div
          style={{
            position: "absolute",
            top: "-38%",
            left: "50%",
            transform: "translateX(-50%)",
            width: "82%",
            height: "78%",
            background: `radial-gradient(ellipse at 50% 25%, ${T.p}28 0%, ${T.blue}12 45%, transparent 72%)`,
            filter: "blur(26px)",
            pointerEvents: "none",
            zIndex: 0,
          }}
        />
      )}

      {/* Optional subtle HUD corner brackets */}
      {hud && (
        <>
          <span
            style={{
              position: "absolute",
              top: 8,
              left: 8,
              width: 10,
              height: 10,
              borderTop: `1.5px solid ${T.p}88`,
              borderLeft: `1.5px solid ${T.p}88`,
              borderTopLeftRadius: 3,
              pointerEvents: "none",
              zIndex: 2,
            }}
          />
          <span
            style={{
              position: "absolute",
              top: 8,
              right: 8,
              width: 10,
              height: 10,
              borderTop: `1.5px solid ${T.p}88`,
              borderRight: `1.5px solid ${T.p}88`,
              borderTopRightRadius: 3,
              pointerEvents: "none",
              zIndex: 2,
            }}
          />
          <span
            style={{
              position: "absolute",
              bottom: 8,
              left: 8,
              width: 10,
              height: 10,
              borderBottom: `1.5px solid ${T.p}55`,
              borderLeft: `1.5px solid ${T.p}55`,
              borderBottomLeftRadius: 3,
              pointerEvents: "none",
              zIndex: 2,
            }}
          />
          <span
            style={{
              position: "absolute",
              bottom: 8,
              right: 8,
              width: 10,
              height: 10,
              borderBottom: `1.5px solid ${T.p}55`,
              borderRight: `1.5px solid ${T.p}55`,
              borderBottomRightRadius: 3,
              pointerEvents: "none",
              zIndex: 2,
            }}
          />
        </>
      )}

      <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
    </div>
  );
}

export function RadialGaugeRing({
  pct,
  size = 64,
  strokeWidth = 6,
  T,
  centerText,
}: {
  pct: number;
  size?: number;
  strokeWidth?: number;
  T: ThemeTokens;
  centerText?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const clamped = Math.max(0, Math.min(100, pct));
  const r = (size - strokeWidth * 2) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);

  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
      <svg width={size} height={size} style={{ overflow: "visible" }}>
        <defs>
          <linearGradient id={`gauge-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={T.p} />
            <stop offset="100%" stopColor={T.gold} />
          </linearGradient>
        </defs>
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={T.surface}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={cx}
          cy={cy}
          r={r - strokeWidth * 0.9}
          fill="none"
          stroke={`${T.border}88`}
          strokeWidth="1"
          strokeDasharray="2 3"
        />
        <motion.circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={`url(#gauge-${uid})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={false}
          animate={{ strokeDashoffset: offset }}
          transition={{ type: "spring", stiffness: 210, damping: 26 }}
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{ filter: clamped > 0 ? `drop-shadow(0 0 6px ${T.p}66)` : undefined }}
        />
      </svg>
      <span
        className="font-mono-num"
        style={{
          position: "absolute",
          fontSize: size >= 76 ? 15 : 12,
          fontWeight: 800,
          color: T.white,
          letterSpacing: "-0.02em",
        }}
      >
        {centerText ?? `${clamped}%`}
      </span>
    </div>
  );
}

export function computeSevenDaySeries(convs: Conversation[], tasks: SprintTask[]): { labels: string[]; values: number[]; total: number } {
  const days: Array<{ key: string; label: string; count: number }> = [];
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.push({
      key: d.toISOString().slice(0, 10),
      label: dayNames[d.getDay()],
      count: 0,
    });
  }

  const indexByKey = new Map(days.map((d, idx) => [d.key, idx]));

  for (const c of convs) {
    const k = (c.updatedAt || c.createdAt || "").slice(0, 10);
    const idx = indexByKey.get(k);
    if (idx !== undefined) {
      days[idx].count += Math.max(1, Math.min(8, Math.ceil(c.messages.length / 2)));
    }
  }

  for (const t of tasks) {
    const k = (t.createdAt || "").slice(0, 10);
    const idx = indexByKey.get(k);
    if (idx !== undefined) {
      days[idx].count += t.done ? 2 : 1;
    }
  }

  const values = days.map((d) => d.count);
  return {
    labels: days.map((d) => d.label),
    values,
    total: values.reduce((a, b) => a + b, 0),
  };
}

export function VelocitySparkline({
  values,
  labels,
  T,
  height = 46,
}: {
  values: number[];
  labels?: string[];
  T: ThemeTokens;
  height?: number;
}) {
  const uid = useId().replace(/:/g, "");
  const w = 180;
  const padX = 6;
  const padY = 6;
  const maxVal = Math.max(2, ...values);

  const pts = values.map((v, i) => {
    const x = padX + (i / Math.max(1, values.length - 1)) * (w - padX * 2);
    const y = height - padY - (v / maxVal) * (height - padY * 2);
    return { x, y, v };
  });

  // Smooth quadratic spline path
  let linePath = "";
  if (pts.length > 0) {
    linePath = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const midX = (prev.x + curr.x) / 2;
      const midY = (prev.y + curr.y) / 2;
      linePath += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    linePath += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  }

  const areaPath = pts.length > 0
    ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`
    : "";

  return (
    <div style={{ width: "100%" }}>
      <svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height} style={{ display: "block", overflow: "visible" }}>
        <defs>
          <linearGradient id={`spark-fill-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={T.p} stopOpacity="0.34" />
            <stop offset="100%" stopColor={T.p} stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id={`spark-line-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={T.blue} />
            <stop offset="55%" stopColor={T.p} />
            <stop offset="100%" stopColor={T.gold} />
          </linearGradient>
        </defs>

        {areaPath && <path d={areaPath} fill={`url(#spark-fill-${uid})`} />}
        {linePath && (
          <motion.path
            d={linePath}
            fill="none"
            stroke={`url(#spark-line-${uid})`}
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={{ pathLength: 0.2, opacity: 0.5 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            style={{ filter: `drop-shadow(0 0 6px ${T.p}55)` }}
          />
        )}
        {pts.map((pt, idx) =>
          pt.v > 0 || idx === pts.length - 1 ? (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={idx === pts.length - 1 ? 3 : 2}
              fill={idx === pts.length - 1 ? "#FFFFFF" : T.p}
              stroke={T.p}
              strokeWidth={idx === pts.length - 1 ? 1.5 : 0}
            />
          ) : null
        )}
      </svg>
      {labels && labels.length > 0 && (
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, padding: "0 2px" }}>
          {labels.map((lbl, idx) => (
            <span key={idx} className="font-mono-num" style={{ fontSize: 9.5, color: idx === labels.length - 1 ? T.p : T.muted }}>
              {lbl[0]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
