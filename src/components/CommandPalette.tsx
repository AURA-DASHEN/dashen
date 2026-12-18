import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Coffee, Command, MessageSquare, Palette, Plus, Search, Settings, Target, Volume2, Zap } from "lucide-react";
import { LANGS, THEMES } from "../constants";
import type { Conversation, LangCode, MainTab, ThemeId, ThemeTokens } from "../types";

interface PaletteItem {
  id: string;
  label: string;
  hint: string;
  group: string;
  icon: "new" | "nav" | "theme" | "lang" | "chat" | "sound";
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  convs,
  onNewSession,
  onSelectConv,
  onNavigate,
  onTheme,
  onLang,
  onToggleSound,
  soundEnabled,
  onToggleWorkbench,
  onToggleSplitLounge,
  onStartFocus,
  T,
}: {
  open: boolean;
  onClose: () => void;
  convs: Conversation[];
  onNewSession: () => void;
  onSelectConv: (id: string) => void;
  onNavigate: (tab: MainTab) => void;
  onTheme: (id: ThemeId) => void;
  onLang: (lang: LangCode) => void;
  onToggleSound: () => void;
  soundEnabled: boolean;
  onToggleWorkbench?: () => void;
  onToggleSplitLounge?: () => void;
  onStartFocus?: () => void;
  T: ThemeTokens;
}) {
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIdx(0);
      const t = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [open]);

  const items: PaletteItem[] = useMemo(() => {
    const base: PaletteItem[] = [
      { id: "new", label: "Start New Coaching Session", hint: "Action", group: "Quick Actions", icon: "new", run: onNewSession },
      ...(onStartFocus
        ? [{ id: "focus-25", label: "Start 25-Minute Deep Work Timer", hint: "Focus", group: "Desktop", icon: "nav" as const, run: onStartFocus }]
        : []),
      ...(onToggleWorkbench
        ? [{ id: "workbench", label: "Toggle Desktop Workbench", hint: "Ctrl+\\", group: "Desktop", icon: "nav" as const, run: onToggleWorkbench }]
        : []),
      ...(onToggleSplitLounge
        ? [{ id: "split-lounge", label: "Toggle Split Lounge (Side-by-Side)", hint: "Desktop", group: "Desktop", icon: "chat" as const, run: onToggleSplitLounge }]
        : []),
      { id: "nav-chat", label: "Go to Chat", hint: "Workspace", group: "Navigation", icon: "chat", run: () => onNavigate("chat") },
      { id: "nav-life", label: "Open Life & Routine Dashboard", hint: "Weather & Routine", group: "Navigation", icon: "nav", run: () => onNavigate("life") },
      { id: "nav-studio", label: "Open Media & PDF Studio", hint: "Images & PDF", group: "Navigation", icon: "nav", run: () => onNavigate("studio") },
      { id: "nav-lounge", label: "Open The Lounge (Side Room)", hint: "Side Room", group: "Navigation", icon: "chat", run: () => onNavigate("lounge") },
      { id: "nav-warroom", label: "Open Goal War Room", hint: "Workspace", group: "Navigation", icon: "nav", run: () => onNavigate("warroom") },
      { id: "nav-sprint", label: "Open Daily Sprint", hint: "Workspace", group: "Navigation", icon: "nav", run: () => onNavigate("sprint") },
      { id: "nav-pro", label: "View Blaze Pro", hint: "Workspace", group: "Navigation", icon: "nav", run: () => onNavigate("pro") },
      { id: "nav-settings", label: "Open Settings", hint: "Workspace", group: "Navigation", icon: "nav", run: () => onNavigate("settings") },
      {
        id: "sound",
        label: soundEnabled ? "Mute Sound Effects" : "Enable Sound Effects",
        hint: "Preference",
        group: "Preferences",
        icon: "sound",
        run: onToggleSound,
      },
      ...Object.values(THEMES).map((th) => ({
        id: `th-${th.id}`,
        label: `Switch Theme: ${th.name}`,
        hint: "Theme",
        group: "Themes",
        icon: "theme" as const,
        run: () => onTheme(th.id),
      })),
      ...(Object.entries(LANGS) as Array<[LangCode, (typeof LANGS)[LangCode]]>).map(([code, l]) => ({
        id: `lg-${code}`,
        label: `Switch Language: ${l.name}`,
        hint: "Language",
        group: "Languages",
        icon: "lang" as const,
        run: () => onLang(code),
      })),
      ...convs.slice(0, 12).map((c) => ({
        id: `conv-${c.id}`,
        label: c.title,
        hint: `${c.messages.length} msgs`,
        group: "Sessions",
        icon: "chat" as const,
        run: () => onSelectConv(c.id),
      })),
    ];

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((it) => it.label.toLowerCase().includes(q) || it.group.toLowerCase().includes(q));
  }, [convs, onLang, onNavigate, onNewSession, onSelectConv, onStartFocus, onTheme, onToggleSound, onToggleSplitLounge, onToggleWorkbench, query, soundEnabled]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (e.key === "Enter" && items[selectedIdx]) {
      e.preventDefault();
      items[selectedIdx].run();
      onClose();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  const renderIcon = (icon: PaletteItem["icon"]) => {
    switch (icon) {
      case "new":
        return <Plus size={15} />;
      case "theme":
        return <Palette size={15} />;
      case "sound":
        return <Volume2 size={15} />;
      case "chat":
        return <MessageSquare size={15} />;
      case "lang":
        return <Command size={15} />;
      default:
        return icon === "nav" ? <Target size={15} /> : <Settings size={15} />;
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 80,
            background: "rgba(0,0,0,0.68)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            padding: "12vh 16px 16px",
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleKeyDown}
            style={{
              width: "100%",
              maxWidth: 540,
              background: T.card,
              border: `1px solid ${T.border}`,
              borderRadius: 16,
              overflow: "hidden",
              boxShadow: "0 24px 70px rgba(0,0,0,0.7)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderBottom: `1px solid ${T.border}` }}>
              <Search size={16} style={{ color: T.dim, flexShrink: 0 }} />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command, session, or theme…"
                style={{
                  flex: 1,
                  background: "transparent",
                  border: "none",
                  color: T.white,
                  fontSize: 14,
                  outline: "none",
                }}
              />
              <span className="font-mono-num" style={{ fontSize: 11, color: T.muted }}>
                ESC
              </span>
            </div>

            <div style={{ maxHeight: 360, overflowY: "auto", padding: 8 }}>
              {items.length === 0 ? (
                <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: T.dim }}>
                  No matching commands or sessions.
                </div>
              ) : (
                items.map((item, i) => {
                  const active = i === selectedIdx;
                  return (
                    <button
                      key={item.id}
                      onMouseEnter={() => setSelectedIdx(i)}
                      onClick={() => {
                        item.run();
                        onClose();
                      }}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: "10px 12px",
                        borderRadius: 10,
                        border: "none",
                        background: active ? `${T.p}22` : "transparent",
                        color: active ? T.white : T.gray,
                        textAlign: "left",
                        fontSize: 13,
                        transition: "background .1s ease",
                      }}
                    >
                      <span style={{ color: active ? T.p : T.dim, display: "flex", alignItems: "center" }}>
                        {item.id === "nav-pro" ? <Zap size={15} /> : renderIcon(item.icon)}
                      </span>
                      <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: active ? 600 : 400 }}>
                        {item.label}
                      </span>
                      <span style={{ fontSize: 11, color: T.muted, whiteSpace: "nowrap" }}>{item.hint}</span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
