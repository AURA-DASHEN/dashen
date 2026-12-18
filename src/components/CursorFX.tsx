import { useEffect, useRef, useState } from "react";
import type { ThemeTokens } from "../types";

interface SplashParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  color: string;
}

interface TrailPoint {
  x: number;
  y: number;
  life: number;
}

interface ClickWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  color: string;
}

export function CursorFX({ T }: { T: ThemeTokens }) {
  const [enabled, setEnabled] = useState(false);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef({ p: T.p, gold: T.gold, blue: T.blue });

  useEffect(() => {
    themeRef.current = { p: T.p, gold: T.gold, blue: T.blue };
  }, [T.p, T.gold, T.blue]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return;
    setEnabled(true);

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let prevTargetX = targetX;
    let prevTargetY = targetY;
    let curX = targetX;
    let curY = targetY;
    let glowX = targetX;
    let glowY = targetY;
    let ringScale = 1;
    let hovering = false;
    let pressed = false;
    let visible = false;
    let rafId = 0;

    const particles: SplashParticle[] = [];
    const trail: TrailPoint[] = [];
    const waves: ClickWave[] = [];

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      if (!canvas || !ctx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const onMove = (e: MouseEvent) => {
      prevTargetX = targetX;
      prevTargetY = targetY;
      targetX = e.clientX;
      targetY = e.clientY;
      visible = true;

      const el = e.target as HTMLElement | null;
      hovering = Boolean(el?.closest("button, a, input, textarea, select, [data-tilt='true'], [role='button']"));

      const speed = Math.hypot(targetX - prevTargetX, targetY - prevTargetY);
      trail.push({ x: targetX, y: targetY, life: 1 });
      if (trail.length > 22) trail.shift();

      if (speed > 4 && canvas) {
        const { p, gold, blue } = themeRef.current;
        const count = speed > 22 ? 2 : 1;
        for (let k = 0; k < count; k++) {
          const colors = [p, gold, blue];
          particles.push({
            x: targetX + (Math.random() - 0.5) * 4,
            y: targetY + (Math.random() - 0.5) * 4,
            vx: (targetX - prevTargetX) * 0.08 + (Math.random() - 0.5) * 1.4,
            vy: (targetY - prevTargetY) * 0.08 + (Math.random() - 0.5) * 1.4 - 0.35,
            size: 1.8 + Math.random() * 2,
            life: 1,
            color: colors[Math.floor(Math.random() * colors.length)],
          });
        }
      }
    };

    const onClick = (e: MouseEvent) => {
      const { p, gold, blue } = themeRef.current;
      waves.push(
        { x: e.clientX, y: e.clientY, r: 5, maxR: 38, life: 1, color: p },
        { x: e.clientX, y: e.clientY, r: 2, maxR: 22, life: 0.9, color: gold }
      );
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2 + Math.random() * 0.25;
        const speed = 1.8 + Math.random() * 3.8;
        particles.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2 + Math.random() * 1.6,
          life: 1,
          color: i % 3 === 0 ? gold : i % 3 === 1 ? p : blue,
        });
      }
    };

    const onDown = () => {
      pressed = true;
    };
    const onUp = () => {
      pressed = false;
    };
    const onLeave = () => {
      visible = false;
    };

    const tick = () => {
      curX += (targetX - curX) * 0.26;
      curY += (targetY - curY) * 0.26;
      glowX += (targetX - glowX) * 0.11;
      glowY += (targetY - glowY) * 0.11;

      const targetScale = pressed ? 0.78 : hovering ? 1.58 : 1;
      ringScale += (targetScale - ringScale) * 0.22;

      if (dotRef.current) {
        dotRef.current.style.opacity = visible ? "1" : "0";
        dotRef.current.style.transform = `translate3d(${targetX - 4}px, ${targetY - 4}px, 0) scale(${pressed ? 0.65 : hovering ? 1.25 : 1})`;
      }
      if (ringRef.current) {
        ringRef.current.style.opacity = visible ? (hovering ? "0.95" : "0.52") : "0";
        ringRef.current.style.transform = `translate3d(${curX - 20}px, ${curY - 20}px, 0) scale(${ringScale.toFixed(3)})`;
      }
      if (glowRef.current) {
        glowRef.current.style.opacity = visible ? (hovering ? "0.34" : "0.24") : "0";
        glowRef.current.style.transform = `translate3d(${glowX - 190}px, ${glowY - 190}px, 0)`;
      }

      if (ctx && canvas) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        ctx.clearRect(0, 0, w, h);

        // Ember ribbon trail
        if (trail.length > 1) {
          for (let i = trail.length - 1; i >= 0; i--) {
            trail[i].life -= 0.06;
            if (trail[i].life <= 0) trail.splice(i, 1);
          }
          for (let i = 1; i < trail.length; i++) {
            const a = trail[i - 1];
            const b = trail[i];
            const ratio = i / trail.length;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = themeRef.current.p;
            ctx.globalAlpha = Math.max(0, b.life * ratio * 0.42);
            ctx.lineWidth = Math.max(0.8, ratio * 3.2);
            ctx.lineCap = "round";
            ctx.stroke();
          }
        }

        // Click shockwaves
        for (let i = waves.length - 1; i >= 0; i--) {
          const wv = waves[i];
          wv.r += (wv.maxR - wv.r) * 0.22;
          wv.life -= 0.055;
          if (wv.life <= 0) {
            waves.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(wv.x, wv.y, wv.r, 0, Math.PI * 2);
          ctx.strokeStyle = wv.color;
          ctx.globalAlpha = Math.max(0, wv.life * 0.6);
          ctx.lineWidth = Math.max(1, wv.life * 2);
          ctx.stroke();
        }

        // Ember splash motes
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.94;
          p.vy *= 0.94;
          p.life -= 0.036;
          if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.life * 0.8;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    window.addEventListener("mousedown", onDown, { passive: true });
    window.addEventListener("mouseup", onUp, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("click", onClick);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 95, overflow: "hidden" }}>
      <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />
      <div
        ref={glowRef}
        style={{
          position: "absolute",
          width: 380,
          height: 380,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${T.p}66 0%, ${T.p}18 45%, transparent 70%)`,
          filter: "blur(22px)",
          opacity: 0,
          willChange: "transform, opacity",
        }}
      />
      <div
        ref={ringRef}
        style={{
          position: "absolute",
          width: 40,
          height: 40,
          borderRadius: "50%",
          border: `1.5px solid ${T.p}`,
          boxShadow: `0 0 18px ${T.p}55`,
          opacity: 0,
          transition: "border-color 0.2s ease",
          willChange: "transform, opacity",
        }}
      />
      <div
        ref={dotRef}
        style={{
          position: "absolute",
          width: 8,
          height: 8,
          borderRadius: "50%",
          background: T.p,
          boxShadow: `0 0 12px ${T.p}, 0 0 4px #FFFFFF`,
          opacity: 0,
          willChange: "transform, opacity",
        }}
      />
    </div>
  );
}
