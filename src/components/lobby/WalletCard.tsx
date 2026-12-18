"use client";

import { motion } from "framer-motion";
import { useRef, type PointerEvent } from "react";
import { useI18n } from "@/hooks/useI18n";
import type { WalletCardDef } from "@/lib/lobby/walletCards";
import { paperSpring } from "@/lib/motion/presets";

interface WalletCardProps {
  card: WalletCardDef;
  stacked?: boolean;
  index?: number;
  onOpen: () => void;
  dragHandleProps?: Record<string, unknown>;
}

export function WalletCard({
  card,
  stacked = false,
  index = 0,
  onOpen,
  dragHandleProps,
}: WalletCardProps) {
  const { t, lang } = useI18n();
  const ref = useRef<HTMLButtonElement>(null);
  const subtitle =
    lang === "en"
      ? card.subtitleEn
      : lang === "ko"
        ? card.subtitleKo
        : card.subtitleJa;

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * 100;
    const py = ((event.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty("--sheen-x", `${px}%`);
    el.style.setProperty("--sheen-y", `${py}%`);
  };

  return (
    <motion.button
      ref={ref}
      type="button"
      layout
      transition={paperSpring}
      whileTap={{ scale: 0.97 }}
      onClick={onOpen}
      onPointerMove={onPointerMove}
      data-testid={`wallet-card-${card.id}`}
      className="relative w-full min-w-0 overflow-hidden rounded-2xl p-4 text-left text-white shadow-[0_14px_32px_rgba(15,23,42,0.22)]"
      style={{
        backgroundImage: `linear-gradient(135deg, ${card.gradientFrom}, ${card.gradientTo})`,
        marginTop: stacked && index > 0 ? -52 : 0,
        minHeight: 108,
      }}
      {...dragHandleProps}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(420px circle at var(--sheen-x, 30%) var(--sheen-y, 20%), rgba(255,246,232,0.35), transparent 45%)",
        }}
      />
      <div className="relative z-10 flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/70">
            {String(card.order).padStart(2, "0")} · {card.seal}
          </p>
          <h3 className="mt-2 text-lg font-semibold leading-tight break-words">
            {t(card.titleKey)}
          </h3>
          <p className="mt-1 text-sm break-words text-white/80">{subtitle}</p>
        </div>
        <div className="rounded-xl border border-[#D4AF37]/55 bg-[#D4AF37]/20 px-2 py-1 text-[10px] font-semibold tracking-wide text-[#F8E7B0]">
          EMV
        </div>
      </div>
    </motion.button>
  );
}
