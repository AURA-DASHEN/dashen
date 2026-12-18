import React, { useState } from "react";
import { Check, Download, Monitor, ShieldCheck, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";
import type { ThemeTokens } from "../types";

export function DesktopInstallerModal({
  open,
  onClose,
  T,
}: {
  open: boolean;
  onClose: () => void;
  T: ThemeTokens;
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [hint, setHint] = useState<string | null>(null);

  if (!open) return null;

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) onClose();
      return;
    }
    setHint(
      isIOS
        ? "In Safari, tap Share then Add to Home Screen."
        : "Use Chrome or Edge's address-bar Install icon (or browser menu ⋮ → Install Blaze by Aura)."
    );
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 999,
        background: "rgba(0,0,0,0.8)",
        backdropFilter: "blur(10px)",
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
          maxWidth: 440,
          background: T.card,
          border: `1px solid ${T.p}66`,
          borderRadius: 20,
          padding: 24,
          boxShadow: "0 25px 80px rgba(0,0,0,0.9)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: `linear-gradient(135deg, ${T.p}, ${T.red})`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: T.id === "gold" ? "#000" : "#fff",
              }}
            >
              <Monitor size={18} />
            </div>
            <div>
              <div className="font-display" style={{ fontSize: 17, fontWeight: 900, color: T.white }}>
                Install Blaze App
              </div>
              <div style={{ fontSize: 11, color: T.dim }}>Desktop (Windows / Mac) &amp; Mobile</div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            style={{ background: "none", border: "none", color: T.muted, padding: 4 }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 18 }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 12, borderRadius: 10, background: T.surface, border: `1px solid ${T.border}` }}>
            <Monitor size={17} style={{ color: T.p, flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 12.5, color: T.gray, lineHeight: 1.5 }}>
              <strong style={{ color: T.white }}>Desktop App:</strong> Click Install below or use Chrome/Edge address bar → <strong style={{ color: T.white }}>Install Blaze by Aura</strong>.
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 12, borderRadius: 10, background: T.surface, border: `1px solid ${T.border}` }}>
            <Smartphone size={17} style={{ color: T.blue, flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 12.5, color: T.gray, lineHeight: 1.5 }}>
              <strong style={{ color: T.white }}>Android / Mobile:</strong> Open Chrome menu <code style={{ color: T.p }}>⋮</code> → <strong style={{ color: T.white }}>Install app</strong>, or package the published URL via PWABuilder for an APK.
            </div>
          </div>
        </div>

        {hint && (
          <div style={{ fontSize: 12, color: T.p, background: `${T.p}14`, border: `1px solid ${T.p}44`, borderRadius: 10, padding: "9px 11px", marginBottom: 14, lineHeight: 1.5 }}>
            {hint}
          </div>
        )}

        {isInstalled ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 7, padding: "12px", borderRadius: 12, background: "#22CC7720", border: "1px solid #22CC7755", color: "#22CC77", fontWeight: 800, fontSize: 13 }}>
            <Check size={15} /> Installed &amp; Running Standalone
          </div>
        ) : (
          <button
            onClick={() => void handleInstallClick()}
            style={{
              width: "100%",
              padding: "13px",
              borderRadius: 12,
              border: "none",
              background: "linear-gradient(135deg,#FF4400,#FF8800,#FFB020)",
              color: "#000",
              fontWeight: 800,
              fontSize: 13.5,
              boxShadow: "0 6px 28px #FF660055",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Download size={16} /> {isInstallable ? "Install Blaze App Now" : "How to Install"}
          </button>
        )}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 11, color: T.dim, marginTop: 12 }}>
          <ShieldCheck size={13} style={{ color: T.p }} />
          Syncs across Desktop, Web, and Mobile with Google Sign-In.
        </div>
      </div>
    </div>
  );
}
