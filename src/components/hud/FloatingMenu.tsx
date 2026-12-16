"use client";

import { AnimatePresence, motion, useMotionValue } from "framer-motion";
import {
  Award,
  Beaker,
  FolderKanban,
  Languages,
  LayoutTemplate,
  Lock,
  Menu,
  RotateCcw,
  UserRound,
  Activity,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCardOrder } from "@/hooks/useCardOrder";
import { useI18n } from "@/hooks/useI18n";
import { paperSpring } from "@/lib/motion/presets";
import { useAppStore, type LayoutMode, type ScreenId } from "@/store/useAppStore";

const DRAG_THRESHOLD = 6;

export function FloatingMenu() {
  const { t, cycleLang } = useI18n();
  const screen = useAppStore((s) => s.screen);
  const layoutMode = useAppStore((s) => s.layoutMode);
  const setLayoutMode = useAppStore((s) => s.setLayoutMode);
  const setScreen = useAppStore((s) => s.setScreen);
  const user = useAppStore((s) => s.user);
  const setMemberLockOpen = useAppStore((s) => s.setMemberLockOpen);
  const registerMenuTap = useAppStore((s) => s.registerMenuTap);
  const { resetOrder } = useCardOrder();

  const [expanded, setExpanded] = useState(false);
  const [side, setSide] = useState<"left" | "right">("right");
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const startRef = useRef({ x: 0, y: 0, dragged: false });

  const hidden = ["intro", "login", "signup"].includes(screen);

  useEffect(() => {
    const width = typeof window !== "undefined" ? window.innerWidth : 390;
    const height = typeof window !== "undefined" ? window.innerHeight : 780;
    x.set(side === "right" ? width - 72 : 16);
    // Keep FAB near the bottom so the upward item stack stays in-viewport.
    y.set(Math.min(height - 88, Math.max(160, height - 96)));
  }, [side, x, y]);

  if (hidden) return null;

  const openMyInfo = () => {
    setExpanded(false);
    if (user.authKind !== "member") {
      setMemberLockOpen(true);
      return;
    }
    setScreen("myInfoGate");
  };

  const go = (next: ScreenId) => {
    setExpanded(false);
    setScreen(next);
  };

  const cycleLayout = () => {
    const order: LayoutMode[] = ["auto", "portrait", "landscape", "desktop"];
    const next = order[(order.indexOf(layoutMode) + 1) % order.length];
    setLayoutMode(next);
  };

  const items = [
    {
      key: "lang",
      label: t("nav.language"),
      icon: <Languages size={16} />,
      onClick: () => cycleLang(),
    },
    {
      key: "layout",
      label: `${t("nav.layout")}: ${t(`layout.${layoutMode}`)}`,
      icon: <LayoutTemplate size={16} />,
      onClick: cycleLayout,
    },
    {
      key: "passport",
      label: t("nav.grantPassport"),
      icon: <FolderKanban size={16} />,
      onClick: () => go("grantPassport"),
    },
    {
      key: "badges",
      label: t("nav.badges"),
      icon: <Award size={16} />,
      onClick: () => go("badges"),
    },
    {
      key: "myInfo",
      label: t("nav.myInfo"),
      icon: user.authKind === "member" ? <Lock size={16} /> : <Lock size={16} />,
      onClick: openMyInfo,
    },
    {
      key: "myPage",
      label: t("nav.myPage"),
      icon: <UserRound size={16} />,
      onClick: () => go("myPage"),
    },
    {
      key: "status",
      label: t("nav.systemStatus"),
      icon: <Activity size={16} />,
      onClick: () => go("systemStatus"),
    },
    {
      key: "lab",
      label: t("nav.animationLab"),
      icon: <Beaker size={16} />,
      onClick: () => go("animationLab"),
    },
    {
      key: "reset",
      label: t("nav.resetOrder"),
      icon: <RotateCcw size={16} />,
      onClick: () => {
        resetOrder();
        setExpanded(false);
      },
    },
  ];

  return (
    <motion.div
      className="fixed left-0 top-0 z-40"
      style={{ x, y }}
      drag
      dragMomentum={false}
      onDragStart={() => {
        startRef.current = { x: x.get(), y: y.get(), dragged: false };
      }}
      onDrag={() => {
        const dx = Math.abs(x.get() - startRef.current.x);
        const dy = Math.abs(y.get() - startRef.current.y);
        if (dx > DRAG_THRESHOLD || dy > DRAG_THRESHOLD) {
          startRef.current.dragged = true;
        }
      }}
      onDragEnd={() => {
        const width = window.innerWidth;
        const nextSide = x.get() > width / 2 ? "right" : "left";
        setSide(nextSide);
        x.set(nextSide === "right" ? width - 72 : 16);
        y.set(Math.min(window.innerHeight - 88, Math.max(88, y.get())));
      }}
      data-testid="floating-menu"
    >
      <div className={`flex flex-col gap-2 ${side === "right" ? "items-end" : "items-start"}`}>
        <AnimatePresence>
          {expanded ? (
            <motion.div
              key="menu-stack"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className={`flex max-h-[min(58vh,360px)] flex-col gap-2 overflow-y-auto overscroll-contain pr-1 ${
                side === "right" ? "items-end" : "items-start"
              }`}
            >
              {items.map((item, index) => (
                <motion.button
                  key={item.key}
                  type="button"
                  initial={{ opacity: 0, x: side === "right" ? 12 : -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: side === "right" ? 12 : -12 }}
                  transition={{ ...paperSpring, delay: index * 0.03 }}
                  className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-black/5 bg-white px-3 text-xs font-semibold text-[var(--primary-ink)] shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
                  data-testid={`floating-menu-${item.key}`}
                  onClick={item.onClick}
                >
                  {item.icon}
                  <span className="max-w-[160px] truncate">{item.label}</span>
                </motion.button>
              ))}
            </motion.div>
          ) : null}
        </AnimatePresence>

        <button
          type="button"
          className="inline-flex min-h-14 min-w-14 items-center justify-center rounded-full bg-[var(--primary-ink)] text-white shadow-[0_10px_28px_rgba(30,41,59,0.16)]"
          aria-expanded={expanded}
          data-testid="floating-menu-toggle"
          onClick={() => {
            if (startRef.current.dragged) {
              startRef.current.dragged = false;
              return;
            }
            registerMenuTap();
            setExpanded((value) => !value);
          }}
        >
          {expanded ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
    </motion.div>
  );
}
