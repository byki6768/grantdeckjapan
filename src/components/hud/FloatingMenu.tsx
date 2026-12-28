"use client";

import { AnimatePresence, motion } from "framer-motion";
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
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useCardOrder } from "@/hooks/useCardOrder";
import { useI18n } from "@/hooks/useI18n";
import { layoutModesForViewport } from "@/hooks/useResolvedLayoutMode";
import { paperSpring } from "@/lib/motion/presets";
import { isAuthenticated } from "@/lib/session/persist";
import { useAppStore, type ScreenId } from "@/store/useAppStore";

const DRAG_THRESHOLD = 8;
const FAB_SIZE = 56;
const EDGE_GAP = 16;
const TOP_SAFE = 88;

type Side = "left" | "right";
type Pos = { left: number; top: number };

function readSafeInset(side: "bottom" | "right" | "left" | "top"): number {
  if (typeof window === "undefined") return 0;
  const probe = document.createElement("div");
  probe.style.cssText = `position:fixed;visibility:hidden;padding-${side}:env(safe-area-inset-${side},0px);`;
  document.body.appendChild(probe);
  const value =
    parseFloat(getComputedStyle(probe).getPropertyValue(`padding-${side}`)) || 0;
  probe.remove();
  return value;
}

function viewportSize() {
  const vv = window.visualViewport;
  return {
    width: Math.round(vv?.width ?? window.innerWidth),
    height: Math.round(vv?.height ?? window.innerHeight),
  };
}

function clampPos(left: number, top: number): Pos {
  const { width, height } = viewportSize();
  const safeLeft = readSafeInset("left");
  const safeRight = readSafeInset("right");
  const safeBottom = Math.max(readSafeInset("bottom"), 12);
  const minX = EDGE_GAP + safeLeft;
  const maxX = Math.max(minX, width - FAB_SIZE - EDGE_GAP - safeRight);
  const minY = TOP_SAFE + readSafeInset("top");
  const maxY = Math.max(minY, height - FAB_SIZE - EDGE_GAP - safeBottom);
  return {
    left: Math.min(Math.max(minX, left), maxX),
    top: Math.min(Math.max(minY, top), maxY),
  };
}

function snapToSide(pos: Pos): { pos: Pos; side: Side } {
  const { width } = viewportSize();
  const side: Side = pos.left + FAB_SIZE / 2 > width / 2 ? "right" : "left";
  const safeLeft = readSafeInset("left");
  const safeRight = readSafeInset("right");
  const minX = EDGE_GAP + safeLeft;
  const maxX = Math.max(minX, width - FAB_SIZE - EDGE_GAP - safeRight);
  return {
    side,
    pos: clampPos(side === "right" ? maxX : minX, pos.top),
  };
}

function defaultPos(side: Side): Pos {
  const { height } = viewportSize();
  const safeBottom = Math.max(readSafeInset("bottom"), 12);
  const top = height - FAB_SIZE - EDGE_GAP - safeBottom - 24;
  return snapToSide({ left: side === "right" ? 9999 : 0, top }).pos;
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
  const [side, setSide] = useState<Side>("right");
  const [pos, setPos] = useState<Pos>({ left: 0, top: 0 });
  const [dragging, setDragging] = useState(false);
  const [ready, setReady] = useState(false);

  const posRef = useRef<Pos>({ left: 0, top: 0 });
  const pointerIdRef = useRef<number | null>(null);
  const dragOriginRef = useRef({ x: 0, y: 0, left: 0, top: 0 });
  const movedRef = useRef(false);
  const suppressClickRef = useRef(false);

  // Intro / auth only — keep FAB on guestGate so navigation never dead-ends.
  const hidden = ["intro", "login", "signup"].includes(screen);

  useEffect(() => {
    if (hidden) {
      setReady(false);
      return;
    }
    const next = defaultPos("right");
    posRef.current = next;
    setPos(next);
    setSide("right");
    setReady(true);

    const onResize = () => {
      const snapped = snapToSide(clampPos(posRef.current.left, posRef.current.top));
      posRef.current = snapped.pos;
      setPos(snapped.pos);
      setSide(snapped.side);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
    };
  }, [hidden]);

  useEffect(() => {
    setExpanded(false);
  }, [screen]);

  if (hidden || !ready) return null;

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
    const { width, height } = viewportSize();
    const order = layoutModesForViewport(width, height);
    const idx = order.indexOf(layoutMode);
    const next = order[(idx >= 0 ? idx + 1 : 0) % order.length];
    setLayoutMode(next);
  };

  const toggleExpanded = () => {
    registerMenuTap();
    setExpanded((value) => !value);
  };

  const onFabPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointerIdRef.current = event.pointerId;
    movedRef.current = false;
    suppressClickRef.current = false;
    dragOriginRef.current = {
      x: event.clientX,
      y: event.clientY,
      left: posRef.current.left,
      top: posRef.current.top,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* optional */
    }
  };

  const onFabPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    const dx = event.clientX - dragOriginRef.current.x;
    const dy = event.clientY - dragOriginRef.current.y;
    if (!movedRef.current && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;

    if (!movedRef.current) {
      movedRef.current = true;
      suppressClickRef.current = true;
      setDragging(true);
      setExpanded(false);
    }

    const next = clampPos(
      dragOriginRef.current.left + dx,
      dragOriginRef.current.top + dy,
    );
    posRef.current = next;
    setPos(next);
  };

  const onFabPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* optional */
    }
    pointerIdRef.current = null;

    if (movedRef.current) {
      const snapped = snapToSide(posRef.current);
      posRef.current = snapped.pos;
      setPos(snapped.pos);
      setSide(snapped.side);
      setDragging(false);
      movedRef.current = false;
      return;
    }

    setDragging(false);
  };

  const onFabClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    toggleExpanded();
  };

  const items = [
    {
      key: "lobby",
      label: t("nav.lobby"),
      icon: <Home size={16} aria-hidden className="pointer-events-none" />,
      onClick: () => go("lobby"),
    },
    {
      key: "lang",
      label: t("nav.language"),
      icon: <Languages size={16} aria-hidden className="pointer-events-none" />,
      onClick: () => cycleLang(),
    },
    {
      key: "layout",
      label: `${t("nav.layout")}: ${t(`layout.${layoutMode}`)}`,
      icon: <LayoutTemplate size={16} aria-hidden className="pointer-events-none" />,
      onClick: cycleLayout,
    },
    {
      key: "passport",
      label: t("nav.grantPassport"),
      icon: <FolderKanban size={16} aria-hidden className="pointer-events-none" />,
      onClick: () => go("grantPassport"),
    },
    {
      key: "badges",
      label: t("nav.badges"),
      icon: <Award size={16} aria-hidden className="pointer-events-none" />,
      onClick: () => go("badges"),
    },
    {
      key: "myInfo",
      label: t("nav.myInfo"),
      icon: <Lock size={16} aria-hidden className="pointer-events-none" />,
      onClick: openMyInfo,
    },
    {
      key: "myPage",
      label: t("nav.myPage"),
      icon: <UserRound size={16} aria-hidden className="pointer-events-none" />,
      onClick: () => go(isAuthenticated(user.authKind) ? "myPage" : "guestGate"),
    },
    {
      key: "status",
      label: t("nav.systemStatus"),
      icon: <Activity size={16} aria-hidden className="pointer-events-none" />,
      onClick: () => go("systemStatus"),
    },
    {
      key: "lab",
      label: t("nav.animationLab"),
      icon: <Beaker size={16} aria-hidden className="pointer-events-none" />,
      onClick: () => go("animationLab"),
    },
    {
      key: "reset",
      label: t("nav.resetOrder"),
      icon: <RotateCcw size={16} aria-hidden className="pointer-events-none" />,
      onClick: () => {
        resetOrder();
        setExpanded(false);
      },
    },
  ];

  return (
    <>
      <AnimatePresence>
        {expanded ? (
          <motion.button
            key="fab-backdrop"
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-[60] cursor-default bg-black/20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            data-testid="floating-menu-backdrop"
            onClick={() => setExpanded(false)}
          />
        ) : null}
      </AnimatePresence>

      <div
        className="fixed z-[70]"
        style={{
          left: pos.left,
          top: pos.top,
          width: FAB_SIZE,
          height: FAB_SIZE,
        }}
        data-testid="floating-menu"
        data-side={side}
        data-expanded={expanded ? "true" : "false"}
      >
        <AnimatePresence>
          {expanded ? (
            <motion.div
              key="menu-stack"
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={paperSpring}
              className={`absolute bottom-[calc(100%+10px)] flex max-h-[min(52dvh,360px)] w-max flex-col gap-2 overflow-y-auto overscroll-contain ${
                side === "right" ? "right-0 items-end" : "left-0 items-start"
              }`}
              data-testid="floating-menu-stack"
            >
              {items.map((item, index) => (
                <motion.button
                  key={item.key}
                  type="button"
                  initial={{ opacity: 0, x: side === "right" ? 12 : -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: side === "right" ? 12 : -12 }}
                  transition={{ ...paperSpring, delay: index * 0.02 }}
                  className="inline-flex min-h-11 max-w-[min(78vw,240px)] shrink-0 touch-manipulation items-center gap-2 rounded-full border border-black/5 bg-white px-3.5 text-xs font-semibold text-[var(--primary-ink)] shadow-[0_10px_28px_rgba(30,41,59,0.12)]"
                  data-testid={`floating-menu-${item.key}`}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    item.onClick();
                  }}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </motion.button>
              ))}
            </motion.div>
          ) : null}
        </AnimatePresence>

        <button
          type="button"
          className={`relative z-[1] inline-flex h-14 w-14 touch-manipulation items-center justify-center rounded-full bg-[var(--primary-ink)] text-white shadow-[0_12px_32px_rgba(15,23,42,0.28)] transition-transform active:scale-95 ${
            dragging ? "cursor-grabbing" : "cursor-grab"
          }`}
          style={{ touchAction: "none", WebkitTapHighlightColor: "transparent" }}
          aria-expanded={expanded}
          aria-label={expanded ? "Close menu" : "Open menu"}
          data-testid="floating-menu-toggle"
          onPointerDown={onFabPointerDown}
          onPointerMove={onFabPointerMove}
          onPointerUp={onFabPointerUp}
          onPointerCancel={onFabPointerUp}
          onClick={onFabClick}
        >
          {expanded ? (
            <X size={20} aria-hidden className="pointer-events-none" />
          ) : (
            <Menu size={20} aria-hidden className="pointer-events-none" />
          )}
        </button>
      </div>
    </>
  );
}
