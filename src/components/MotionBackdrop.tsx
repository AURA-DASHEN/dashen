import { useEffect, useRef } from "react";
import type { ThemeTokens } from "../types";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  depth: number;
  hueShift: boolean;
}

interface ShootingStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  color: string;
}

export function MotionBackdrop({ T, isDesktop }: { T: ThemeTokens; isDesktop: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const colorRef = useRef({ p: T.p, blue: T.blue, gold: T.gold });

  useEffect(() => {
    colorRef.current = { p: T.p, blue: T.blue, gold: T.gold };
  }, [T.p, T.blue, T.gold]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    let w = window.innerWidth;
    let h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = isDesktop ? 46 : 16;
    const particles: Particle[] = Array.from({ length: count }, (_, i) => {
      const depth = isDesktop ? (i % 3 === 0 ? 1.35 : 0.72) : 0.85;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.34 * depth,
        vy: (-0.16 - Math.random() * 0.42) * depth,
        r: (1.1 + Math.random() * 1.9) * (isDesktop ? depth : 1),
        alpha: 0.22 + Math.random() * 0.48,
        depth,
        hueShift: i % 4 === 0,
      };
    });

    const streaks: ShootingStreak[] = [];
    let mx = -9999;
    let my = -9999;
    let parX = 0;
    let parY = 0;
    let targetParX = 0;
    let targetParY = 0;
    let frame = 0;

    const onMove = (e: MouseEvent) => {
      mx = e.clientX;
      my = e.clientY;
      if (isDesktop && finePointer && !reduced) {
        targetParX = ((e.clientX / Math.max(1, w)) - 0.5) * -14;
        targetParY = ((e.clientY / Math.max(1, h)) - 0.5) * -10;
      }
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("resize", resize);

    let rafId = 0;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      frame += 1;

      const { p, blue, gold } = colorRef.current;

      if (isDesktop && finePointer && !reduced) {
        parX += (targetParX - parX) * 0.06;
        parY += (targetParY - parY) * 0.06;
        if (gridRef.current) {
          gridRef.current.style.transform = `translate3d(${parX.toFixed(2)}px, ${parY.toFixed(2)}px, 0) scale(1.04)`;
        }
        // Periodic subtle diagonal shooting spark streaks on desktop
        if (frame % 135 === 20 && streaks.length < 2) {
          const fromLeft = Math.random() > 0.35;
          streaks.push({
            x: fromLeft ? Math.random() * w * 0.7 : w * 0.3 + Math.random() * w * 0.65,
            y: Math.random() * h * 0.35,
            vx: (fromLeft ? 1 : -1) * (5.5 + Math.random() * 3.5),
            vy: 2.2 + Math.random() * 2.2,
            len: 46 + Math.random() * 38,
            life: 1,
            color: Math.random() > 0.4 ? p : gold,
          });
        }
      }

      for (let i = streaks.length - 1; i >= 0; i--) {
        const s = streaks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 0.024;
        if (s.life <= 0) {
          streaks.splice(i, 1);
          continue;
        }
        const angle = Math.atan2(s.vy, s.vx);
        const tx = s.x - Math.cos(angle) * s.len;
        const ty = s.y - Math.sin(angle) * s.len;
        const grad = ctx.createLinearGradient(tx, ty, s.x, s.y);
        grad.addColorStop(0, "transparent");
        grad.addColorStop(1, s.color);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(s.x, s.y);
        ctx.strokeStyle = grad;
        ctx.globalAlpha = Math.max(0, s.life * 0.65);
        ctx.lineWidth = 1.8;
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.globalAlpha = Math.max(0, s.life * 0.85);
        ctx.fill();
        ctx.restore();
      }

      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        if (!reduced) {
          pt.x += pt.vx;
          pt.y += pt.vy;

          if (isDesktop) {
            const dx = pt.x - mx;
            const dy = pt.y - my;
            const dist = Math.hypot(dx, dy);
            if (dist < 140 && dist > 1) {
              const push = (140 - dist) / 140;
              pt.x += (dx / dist) * push * 1.05;
              pt.y += (dy / dist) * push * 1.05;
            }
          }

          if (pt.y < -12) {
            pt.y = h + 12;
            pt.x = Math.random() * w;
          }
          if (pt.x < -12) pt.x = w + 12;
          if (pt.x > w + 12) pt.x = -12;
        }

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fillStyle = pt.hueShift ? blue : p;
        ctx.globalAlpha = pt.alpha;
        ctx.fill();

        if (isDesktop) {
          for (let j = i + 1; j < particles.length; j++) {
            const other = particles[j];
            const d = Math.hypot(pt.x - other.x, pt.y - other.y);
            if (d < 126) {
              ctx.beginPath();
              ctx.moveTo(pt.x, pt.y);
              ctx.lineTo(other.x, other.y);
              ctx.strokeStyle = p;
              ctx.globalAlpha = (1 - d / 126) * 0.13;
              ctx.lineWidth = 0.8;
              ctx.stroke();
            }
          }
        }
      }
      ctx.globalAlpha = 1;

      if (!reduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("resize", resize);
    };
  }, [isDesktop]);

  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0, overflow: "hidden" }}>
      {/* Ambient atmospheric sweeps */}
      <div
        style={{
          position: "absolute",
          top: "-22%",
          left: "-12%",
          width: "65vw",
          height: "65vw",
          maxWidth: 760,
          maxHeight: 760,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${T.p}22 0%, transparent 65%)`,
          filter: "blur(45px)",
          animation: isDesktop ? "auroraFloat 14s ease-in-out infinite" : undefined,
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: "-24%",
          right: "-10%",
          width: "55vw",
          height: "55vw",
          maxWidth: 680,
          maxHeight: 680,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${T.blue}1B 0%, transparent 68%)`,
          filter: "blur(55px)",
          animation: isDesktop ? "auroraFloat 18s ease-in-out infinite reverse" : undefined,
        }}
      />
      {isDesktop && (
        <div
          style={{
            position: "absolute",
            top: "28%",
            right: "18%",
            width: "34vw",
            height: "34vw",
            maxWidth: 420,
            maxHeight: 420,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${T.gold}12 0%, transparent 70%)`,
            filter: "blur(50px)",
            animation: "auroraFloat 11s ease-in-out 2s infinite",
          }}
        />
      )}
      {/* Subtle 3D perspective architectural floor grid */}
      <div
        ref={gridRef}
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `linear-gradient(${T.border}40 1px, transparent 1px), linear-gradient(90deg, ${T.border}40 1px, transparent 1px)`,
          backgroundSize: "52px 52px",
          maskImage: "radial-gradient(ellipse at 50% 35%, rgba(0,0,0,0.45) 0%, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse at 50% 35%, rgba(0,0,0,0.45) 0%, transparent 75%)",
          opacity: 0.45,
          willChange: isDesktop ? "transform" : undefined,
        }}
      />
      <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, display: "block" }} />
    </div>
  );
}
