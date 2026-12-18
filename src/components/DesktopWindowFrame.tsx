import React, { useState } from "react";
import { Columns2, Command, Download, Maximize2, Minimize2, PanelRightClose, PanelRightOpen } from "lucide-react";
import { BLAZE_LOGO_SRC } from "../constants";
import type { ThemeTokens } from "../types";

export function DesktopWindowFrame({
  T,
  children,
  onOpenInstaller,
  showWorkspaceControls = false,
  workbenchOpen = true,
  onToggleWorkbench,
  splitLounge = false,
  onToggleSplitLounge,
  onOpenPalette,
}: {
  T: ThemeTokens;
  children: React.ReactNode;
  onOpenInstaller: () => void;
  showWorkspaceControls?: boolean;
  workbenchOpen?: boolean;
  onToggleWorkbench?: () => void;
  splitLounge?: boolean;
  onToggleSplitLounge?: () => void;
  onOpenPalette?: () => void;
}) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div
      style={{
        width: "100%",
        height: "100dvh",
        display: "flex",
        flexDirection: "column",
        background: T.bg,
        overflow: "hidden",
        position: "relative",
      }}
    >
      {/* Desktop Command Bar */}
      <div
        style={{
          height: 40,
          minHeight: 40,
          background: T.surface,
          borderBottom: `1px solid ${T.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 14px",
          userSelect: "none",
          flexShrink: 0,
          zIndex: 50,
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <img
            src={BLAZE_LOGO_SRC}
            alt="Blaze"
            referrerPolicy="no-referrer"
            style={{
              width: 20,
              height: 20,
              borderRadius: "50%",
              objectFit: "cover",
              border: "1px solid rgba(255, 255, 255, 0.16)",
              flexShrink: 0,
            }}
          />
          <span
            className="font-display"
            style={{
              fontWeight: 800,
              fontSize: 12,
              letterSpacing: "0.14em",
              color: T.white,
              whiteSpace: "nowrap",
            }}
          >
            BLAZE BY AURA <span style={{ color: T.dim, fontWeight: 600 }}>· DESKTOP</span>
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
          {showWorkspaceControls && onToggleSplitLounge && (
            <button
              onClick={onToggleSplitLounge}
              title="Open Chat & The Lounge side by side"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 10px",
                height: 28,
                borderRadius: 6,
                background: splitLounge ? `${T.p}22` : T.card,
                border: `1px solid ${splitLounge ? T.p : T.border}`,
                color: splitLounge ? T.p : T.gray,
                fontSize: 11.5,
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              <Columns2 size={13} />
              <span>Split Lounge</span>
            </button>
          )}

          {showWorkspaceControls && onToggleWorkbench && (
            <button
              onClick={onToggleWorkbench}
              title="Toggle Desktop Workbench (Ctrl/Cmd + \)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 10px",
                height: 28,
                borderRadius: 6,
                background: workbenchOpen && !splitLounge ? `${T.p}22` : T.card,
                border: `1px solid ${workbenchOpen && !splitLounge ? T.p : T.border}`,
                color: workbenchOpen && !splitLounge ? T.p : T.gray,
                fontSize: 11.5,
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              {workbenchOpen ? <PanelRightClose size={13} /> : <PanelRightOpen size={13} />}
              <span>Workbench</span>
            </button>
          )}

          {showWorkspaceControls && onOpenPalette && (
            <button
              onClick={onOpenPalette}
              title="Command Palette (Ctrl/Cmd + K)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 9px",
                height: 28,
                borderRadius: 6,
                background: T.card,
                border: `1px solid ${T.border}`,
                color: T.gray,
                fontSize: 11.5,
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              <Command size={12} />
              <span className="font-mono-num" style={{ color: T.dim }}>
                Ctrl+K
              </span>
            </button>
          )}

          <button
            onClick={onOpenInstaller}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "4px 10px",
              height: 28,
              borderRadius: 6,
              background: T.card,
              border: `1px solid ${T.border}`,
              color: T.p,
              fontSize: 11.5,
              fontWeight: 700,
              whiteSpace: "nowrap",
            }}
          >
            <Download size={12} />
            <span>Desktop App</span>
          </button>

          <button
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? "Framed workspace" : "Full-bleed workspace"}
            style={{
              width: 28,
              height: 28,
              background: T.card,
              border: `1px solid ${T.border}`,
              color: T.dim,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 6,
            }}
          >
            {expanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </button>
        </div>
      </div>

      {/* Main Container Workspace */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
          overflow: "hidden",
          borderRadius: expanded ? 0 : 10,
          border: expanded ? "none" : `1px solid ${T.border}`,
          margin: expanded ? 0 : 6,
        }}
      >
        {children}
      </div>
    </div>
  );
}
