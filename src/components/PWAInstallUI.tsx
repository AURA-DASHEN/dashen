import React, { useState } from "react";
import { Download, Smartphone, WifiOff, X } from "lucide-react";
import { useOnlineStatus, usePWAInstall } from "../hooks/usePWAInstall";
import type { ThemeTokens } from "../types";

export function PWAInstallButton({
  T,
  compact = false,
}: {
  T: ThemeTokens;
  compact?: boolean;
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={() => void install()}
        title="Install Blaze App on PC or Mobile"
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 7,
          padding: compact ? "6px 10px" : "9px 14px",
          minHeight: compact ? 34 : 38,
          borderRadius: 9,
          border: `1px solid ${T.p}66`,
          background: `${T.p}1D`,
          color: T.p,
          fontSize: 12,
          fontWeight: 700,
          whiteSpace: "nowrap",
        }}
      >
        <Download size={14} />
        <span>{compact ? "Install" : "Install PC / Mobile App"}</span>
      </button>
    );
  }

  return (
    <>
      <button
        onClick={() => setShowGuide(true)}
        title="Install Blaze on PC & Mobile"
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 7,
          padding: compact ? "6px 10px" : "9px 14px",
          minHeight: compact ? 34 : 38,
          borderRadius: 9,
          border: `1px solid ${T.border}`,
          background: T.surface,
          color: T.gray,
          fontSize: 12,
          fontWeight: 600,
          whiteSpace: "nowrap",
        }}
      >
        <Smartphone size={14} style={{ color: T.p }} />
        <span>{compact ? "App" : isIOS ? "Install on iOS" : "Install PC / Mobile"}</span>
      </button>

      {showGuide && (
        <div
          onClick={() => setShowGuide(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 95,
            background: "rgba(0,0,0,0.72)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 380,
              background: T.card,
              border: `1px solid ${T.border}`,
              borderRadius: 16,
              padding: 22,
              boxShadow: "0 20px 60px rgba(0,0,0,0.75)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <div className="font-display" style={{ fontSize: 16, fontWeight: 800, color: T.white }}>
                Install Blaze by Aura
              </div>
              <button
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                style={{ background: "none", border: "none", color: T.muted, padding: 4 }}
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ fontSize: 13, color: T.gray, lineHeight: 1.65 }}>
              {isIOS ? (
                <>
                  1. Tap the <strong style={{ color: T.white }}>Share</strong> icon in Safari.<br />
                  2. Scroll down and tap <strong style={{ color: T.white }}>Add to Home Screen</strong> to run Blaze like a native mobile app.
                </>
              ) : (
                <>
                  <strong style={{ color: T.white }}>On PC (Chrome / Edge):</strong> Click the install icon in the address bar (or Menu → Install Blaze by Aura).<br /><br />
                  <strong style={{ color: T.white }}>On Android:</strong> Open Chrome menu (⋮) → <strong style={{ color: T.white }}>Install app</strong> / Add to Home screen.
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export const OfflineIndicator: React.FC<{ T: ThemeTokens }> = ({ T }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      style={{
        position: "fixed",
        bottom: 72,
        left: 16,
        zIndex: 92,
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "7px 12px",
        borderRadius: 9,
        background: T.card,
        border: `1px solid ${T.p}88`,
        color: T.white,
        fontSize: 12,
        fontWeight: 600,
        boxShadow: "0 10px 28px rgba(0,0,0,0.65)",
      }}
    >
      <WifiOff size={14} style={{ color: T.p }} />
      <span>Offline Mode · Cached data active</span>
    </div>
  );
};
