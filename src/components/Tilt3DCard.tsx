import React, { useEffect, useRef, useState } from "react";
import type { ThemeTokens } from "../types";

export function Tilt3DCard({
  children,
  onClick,
  T,
  style,
  maxTilt = 8,
  disabled = false,
}: {
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  T: ThemeTokens;
  style?: React.CSSProperties;
  maxTilt?: number;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [canTilt, setCanTilt] = useState(false);
  const [transform, setTransform] = useState("perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)");
  const [sheen, setSheen] = useState({ x: 50, y: 50, active: false });

  useEffect(() => {
    if (typeof window === "undefined" || disabled) {
      setCanTilt(false);
      return;
    }
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setCanTilt(fine && !reduced);
  }, [disabled]);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canTilt) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const rx = (0.5 - py) * (maxTilt * 2);
    const ry = (px - 0.5) * (maxTilt * 2);
    setTransform(`perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale3d(1.016,1.016,1.016)`);
    setSheen({ x: px * 100, y: py * 100, active: true });
  };

  const handleLeave = () => {
    if (!canTilt) return;
    setTransform("perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)");
    setSheen((s) => ({ ...s, active: false }));
  };

  return (
    <div
      ref={ref}
      data-tilt={canTilt ? "true" : undefined}
      onClick={onClick}
      onMouseMove={canTilt ? handleMove : undefined}
      onMouseLeave={canTilt ? handleLeave : undefined}
      style={{
        position: "relative",
        transform: canTilt ? transform : undefined,
        transition: canTilt
          ? sheen.active
            ? "transform 0.08s ease-out, border-color 0.2s ease, box-shadow 0.2s ease"
            : "transform 0.32s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.2s ease, box-shadow 0.25s ease"
          : "border-color 0.2s ease",
        transformStyle: canTilt ? "preserve-3d" : undefined,
        boxShadow: canTilt && sheen.active ? `0 16px 36px rgba(0,0,0,0.42), 0 0 20px ${T.p}18` : style?.boxShadow,
        overflow: "hidden",
        cursor: onClick ? "pointer" : "default",
        ...style,
      }}
    >
      {/* Dynamic desktop cursor specular sheen & top rim highlight */}
      {canTilt && (
        <>
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              opacity: sheen.active ? 1 : 0,
              transition: "opacity 0.2s ease",
              background: `radial-gradient(260px circle at ${sheen.x}% ${sheen.y}%, ${T.p}28, transparent 68%)`,
              zIndex: 0,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 1,
              pointerEvents: "none",
              opacity: sheen.active ? 0.9 : 0,
              transition: "opacity 0.2s ease",
              background: `linear-gradient(90deg, transparent, ${T.p}88 ${sheen.x}%, transparent)`,
              zIndex: 2,
            }}
          />
        </>
      )}
      <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
    </div>
  );
}
