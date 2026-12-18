import type React from "react";
import { useEffect, useRef } from "react";
import type { ThemeTokens } from "../types";

export interface SparkBurstOptions {
  color?: string;
  secondary?: string;
  count?: number;
  ring?: boolean;
  spread?: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  size: number;
  life: number;
  decay: number;
  color: string;
}

interface ShockRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  color: string;
}

interface SparkPayload extends SparkBurstOptions {
  x: number;
  y: number;
}

const SPARK_EVENT = "blaze:spark-burst";

export function triggerSparkBurst(x: number, y: number, options?: SparkBurstOptions): void {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  window.dispatchEvent(
    new CustomEvent<SparkPayload>(SPARK_EVENT, {
      detail: { x, y, ...options },
    })
  );
}

export function triggerSparkAtElement(el: HTMLElement | null, options?: SparkBurstOptions): void {
  if (!el || typeof window === "undefined") return;
  const rect = el.getBoundingClientRect();
  triggerSparkBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, options);
}

export function triggerSparkFromEvent(
  e: React.SyntheticEvent<HTMLElement> | { currentTarget?: EventTarget | null; clientX?: number; clientY?: number },
  options?: SparkBurstOptions
): void {
  const target = e.currentTarget as HTMLElement | null;
  if (target && typeof target.getBoundingClientRect === "function") {
    const rect = target.getBoundingClientRect();
    triggerSparkBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, options);
    return;
  }
  if (typeof (e as { clientX?: number }).clientX === "number" && typeof (e as { clientY?: number }).clientY === "number") {
    triggerSparkBurst((e as { clientX: number }).clientX, (e as { clientY: number }).clientY, options);
  }
}

export function SparkBurstCanvas({ T, isDesktop }: { T: ThemeTokens; isDesktop: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef({ p: T.p, gold: T.gold, blue: T.blue });

  useEffect(() => {
    themeRef.current = { p: T.p, gold: T.gold, blue: T.blue };
  }, [T.p, T.gold, T.blue]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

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
    window.addEventListener("resize", resize);

    const particles: SparkParticle[] = [];
    const rings: ShockRing[] = [];
    let rafId = 0;

    const tick = () => {
      ctx.clearRect(0, 0, w, h);

      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.r += (ring.maxR - ring.r) * 0.22;
        ring.life -= 0.055;
        if (ring.life <= 0) {
          rings.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = Math.max(0, ring.life * 0.65);
        ctx.lineWidth = Math.max(1, ring.life * 2.4);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vx *= 0.92;
        pt.vy = pt.vy * 0.92 + 0.08;
        pt.life -= pt.decay;

        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        const speed = Math.hypot(pt.vx, pt.vy);
        const angle = Math.atan2(pt.vy, pt.vx);
        const tailLen = Math.max(3, Math.min(18, speed * pt.len));

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(-tailLen, 0);
        ctx.lineTo(0, 0);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = pt.size * Math.max(0.45, pt.life);
        ctx.lineCap = "round";
        ctx.globalAlpha = Math.min(1, pt.life * 1.15);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.6 * pt.life, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.globalAlpha = Math.min(0.95, pt.life * 0.9);
        ctx.fill();
        ctx.restore();
      }

      if (particles.length > 0 || rings.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onSpark = (ev: Event) => {
      const detail = (ev as CustomEvent<SparkPayload>).detail;
      if (!detail) return;
      const { p, gold, blue } = themeRef.current;
      const baseCount = detail.count ?? (isDesktop ? 18 : 11);
      const primary = detail.color || p;
      const secondary = detail.secondary || gold;
      const palette = [primary, secondary, "#FFFFFF", blue];
      const spread = detail.spread ?? 1;

      for (let i = 0; i < baseCount; i++) {
        const angle = (i / baseCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
        const speed = (2.8 + Math.random() * 5.2) * spread;
        particles.push({
          x: detail.x,
          y: detail.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.9,
          len: 2.2 + Math.random() * 1.8,
          size: 1.6 + Math.random() * 1.7,
          life: 1,
          decay: 0.036 + Math.random() * 0.022,
          color: palette[i % palette.length],
        });
      }

      if (detail.ring !== false) {
        rings.push({
          x: detail.x,
          y: detail.y,
          r: 4,
          maxR: (isDesktop ? 40 : 28) * spread,
          life: 1,
          color: primary,
        });
      }

      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener(SPARK_EVENT, onSpark);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener(SPARK_EVENT, onSpark);
      window.removeEventListener("resize", resize);
    };
  }, [isDesktop]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: 96,
      }}
    />
  );
}
