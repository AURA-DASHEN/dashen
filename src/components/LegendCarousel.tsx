import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Flame } from "lucide-react";
import type { ThemeTokens } from "../types";
import { Tilt3DCard } from "./Tilt3DCard";

export interface LegendItem {
  name: string;
  timeframe: string;
  milestone: string;
  edge: string;
  prompt: string;
}

const LEGENDS: LegendItem[] = [
  {
    name: "Kobe Bryant",
    timeframe: "4:00 AM Standard",
    milestone: "Built an unmatched skill edge by outworking the league before most players woke up.",
    edge: "Obsessive fundamentals and zero shortcuts.",
    prompt: "Help me build a disciplined daily training and mastery routine inspired by Kobe Bryant's work ethic.",
  },
  {
    name: "Michael Phelps",
    timeframe: "5 Years · Zero Missed Days",
    milestone: "Trained every single day—including holidays—to sweep 8 gold medals in one Olympics.",
    edge: "Consistency over intensity, every single week.",
    prompt: "Design a consistent, zero-missed-days habit schedule for my main goal.",
  },
  {
    name: "Cristiano Ronaldo",
    timeframe: "Peak Longevity",
    milestone: "Maintained elite speed, strength, and scoring output into his late 30s through strict recovery.",
    edge: "Daily nutrition, sleep, and measurable standards.",
    prompt: "Map out a clean training, nutrition, and sleep routine I can sustain every day.",
  },
  {
    name: "Je'Von Evans",
    timeframe: "WWE NXT at 19",
    milestone: "Earned a national TV spotlight at 19 by stacking fearless live reps as a teenager.",
    edge: "Prepared early so he was ready when opportunity called.",
    prompt: "Help me create a focused skill-building plan to level up fast in my craft.",
  },
  {
    name: "Vaibhav Suryavanshi",
    timeframe: "IPL Century at 14",
    milestone: "Scored a 35-ball IPL century at age 14 after years of disciplined early preparation.",
    edge: "High-level preparation long before the stage arrived.",
    prompt: "Build a structured daily practice plan to accelerate my skill level.",
  },
];

export function LegendCarousel({
  onRunPlaybook,
  T,
  isDesktop,
}: {
  onRunPlaybook: (prompt: string) => void;
  T: ThemeTokens;
  isDesktop: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % LEGENDS.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [paused]);

  const current = LEGENDS[index];
  const prev = () => setIndex((i) => (i - 1 + LEGENDS.length) % LEGENDS.length);
  const next = () => setIndex((i) => (i + 1) % LEGENDS.length);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      style={{ marginBottom: 24 }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <Flame size={14} style={{ color: T.p }} />
          <span className="font-display" style={{ fontSize: 12.5, fontWeight: 700, color: T.white }}>
            Pace Setters
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            onClick={prev}
            aria-label="Previous profile"
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: T.card,
              border: `1px solid ${T.border}`,
              color: T.gray,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            onClick={next}
            aria-label="Next profile"
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: T.card,
              border: `1px solid ${T.border}`,
              color: T.gray,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <Tilt3DCard
        T={T}
        maxTilt={4}
        style={{
          background: `linear-gradient(135deg, ${T.card}, ${T.surface})`,
          border: `1px solid ${T.border}`,
          borderRadius: 16,
          padding: isDesktop ? "20px 22px" : "16px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: isDesktop ? "row" : "column",
            alignItems: isDesktop ? "center" : "flex-start",
            justifyContent: "space-between",
            gap: 14,
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="font-mono-num" style={{ fontSize: 11, color: T.p, fontWeight: 700, marginBottom: 4 }}>
              {current.timeframe} · 0{index + 1} / 0{LEGENDS.length}
            </div>
            <h3 className="font-display" style={{ fontSize: isDesktop ? 20 : 17, fontWeight: 800, color: T.white, marginBottom: 5 }}>
              {current.name}
            </h3>
            <p style={{ fontSize: 12.5, color: T.gray, lineHeight: 1.5, marginBottom: 3 }}>{current.milestone}</p>
            <p style={{ fontSize: 11.5, color: T.dim, lineHeight: 1.4 }}>{current.edge}</p>
          </div>

          <button
            onClick={() => onRunPlaybook(current.prompt)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "10px 16px",
              minHeight: 40,
              borderRadius: 10,
              border: "none",
              background: T.p,
              color: T.id === "gold" ? "#000" : "#fff",
              fontWeight: 800,
              fontSize: 12.5,
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            Start Plan
            <ArrowRight size={14} />
          </button>
        </div>

        <div style={{ display: "flex", gap: 6, marginTop: 14 }}>
          {LEGENDS.map((l, i) => (
            <button
              key={l.name}
              onClick={() => setIndex(i)}
              aria-label={`Select ${l.name}`}
              style={{
                height: 4,
                flex: i === index ? 2 : 1,
                borderRadius: 2,
                border: "none",
                background: i === index ? T.p : T.border,
                transition: "all .22s ease",
              }}
            />
          ))}
        </div>
      </Tilt3DCard>
    </div>
  );
}
