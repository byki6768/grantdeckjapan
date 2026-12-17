"use client";

import { AnimatePresence, motion, useMotionValue } from "framer-motion";
import {
  Award,
  Beaker,
  FolderKanban,
  Home,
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
const FAB_SIZE = 56;
const EDGE_GAP = 16;

function readSafeInset(side: "bottom" | "right" | "left"): number {
  if (typeof window === "undefined") return 0;
  const probe = document.createElement("div");
  probe.style.cssText = `position:fixed;visibility:hidden;padding-${side}:env(safe-area-inset-${side},0px);`;
  document.body.appendChild(probe);
  const value = parseFloat(getComputedStyle(probe).getPropertyValue(`padding-${side}`)) || 0;
  probe.remove();
  return value;
}

function snapX(side: "left" | "right", width: number): number {
  const safeLeft = readSafeInset("left");
  const safeRight = readSafeInset("right");
  return side === "right"
    ? width - FAB_SIZE - EDGE_GAP - safeRight
    : EDGE_GAP + safeLeft;
}

function snapY(rawY: number, height: number): number {
  const safeBottom = readSafeInset("bottom");
  const minY = 88;
  const maxY = height - FAB_SIZE - EDGE_GAP - Math.max(safeBottom, 12);
  return Math.min(maxY, Math.max(minY, rawY));
}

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
  const draggedRef = useRef(false);
  const originRef = useRef({ x: 0, y: 0 });

  const hidden = ["intro", "login", "signup", "guestGate"].includes(screen);

  useEffect(() => {
    const place = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      x.set(snapX(side, width));
      y.set(snapY(height - FAB_SIZE - 96, height));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("orientationchange", place);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("orientationchange", place);
    };
  }, [side, x, y]);

  useEffect(() => {
    setExpanded(false);
  }, [screen]);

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

  const toggleExpanded = () => {
    if (draggedRef.current) {
      draggedRef.current = false;
      return;
    }
    registerMenuTap();
    setExpanded((value) => !value);
  };

  const items = [
    {
      key: "lobby",
      label: t("nav.lobby"),
      icon: <Home size={16} />,
      onTap: () => go("lobby"),
    },
    {
      key: "lang",
      label: t("nav.language"),
      icon: <Languages size={16} />,
      onTap: () => cycleLang(),
    },
    {
      key: "layout",
      label: `${t("nav.layout")}: ${t(`layout.${layoutMode}`)}`,
      icon: <LayoutTemplate size={16} />,
      onTap: cycleLayout,
    },
    {
      key: "passport",
      label: t("nav.grantPassport"),
      icon: <FolderKanban size={16} />,
      onTap: () => go("grantPassport"),
    },
    {
      key: "badges",
      label: t("nav.badges"),
      icon: <Award size={16} />,
      onTap: () => go("badges"),
    },
    {
      key: "myInfo",
      label: t("nav.myInfo"),
      icon: <Lock size={16} />,
      onTap: openMyInfo,
    },
    {
      key: "myPage",
      label: t("nav.myPage"),
      icon: <UserRound size={16} />,
      onTap: () => go("myPage"),
    },
    {
      key: "status",
      label: t("nav.systemStatus"),
      icon: <Activity size={16} />,
      onTap: () => go("systemStatus"),
    },
    {
      key: "lab",
      label: t("nav.animationLab"),
      icon: <Beaker size={16} />,
      onTap: () => go("animationLab"),
    },
    {
      key: "reset",
      label: t("nav.resetOrder"),
      icon: <RotateCcw size={16} />,
      onTap: () => {
        resetOrder();
        setExpanded(false);
      },
    },
  ];

  return (
    <motion.div
      className="fixed left-0 top-0 z-50"
      style={{ x, y, touchAction: "none" }}
      drag
      dragMomentum={false}
      dragElastic={0.12}
      onDragStart={() => {
        draggedRef.current = false;
        originRef.current = { x: x.get(), y: y.get() };
      }}
      onDrag={() => {
        const dx = Math.abs(x.get() - originRef.current.x);
        const dy = Math.abs(y.get() - originRef.current.y);
        if (dx > DRAG_THRESHOLD || dy > DRAG_THRESHOLD) {
          draggedRef.current = true;
          if (expanded) setExpanded(false);
        }
      }}
      onDragEnd={() => {
        const width = window.innerWidth;
        const height = window.innerHeight;
        const nextSide = x.get() + FAB_SIZE / 2 > width / 2 ? "right" : "left";
        setSide(nextSide);
        x.set(snapX(nextSide, width));
        y.set(snapY(y.get(), height));
      }}
      data-testid="floating-menu"
    >
      <div
        className={`flex flex-col gap-2 ${side === "right" ? "items-end" : "items-start"}`}
      >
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
                  className="inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-2 rounded-full border border-black/5 bg-white px-3 text-xs font-semibold text-[var(--primary-ink)] shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
                  data-testid={`floating-menu-${item.key}`}
                  onTap={item.onTap}
                >
                  {item.icon}
                  <span className="max-w-[160px] truncate">{item.label}</span>
                </motion.button>
              ))}
            </motion.div>
          ) : null}
        </AnimatePresence>

        <motion.button
          type="button"
          className="inline-flex h-14 w-14 touch-manipulation items-center justify-center rounded-full bg-[var(--primary-ink)] text-white shadow-[0_10px_28px_rgba(30,41,59,0.16)]"
          aria-expanded={expanded}
          aria-label={expanded ? "Close menu" : "Open menu"}
          data-testid="floating-menu-toggle"
          whileTap={{ scale: 0.94 }}
          onTap={toggleExpanded}
        >
          {expanded ? <X size={20} /> : <Menu size={20} />}
        </motion.button>
      </div>
    </motion.div>
  );
}
