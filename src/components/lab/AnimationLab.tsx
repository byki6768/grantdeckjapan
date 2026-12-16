"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import { gachaDelayMs, paperSpring, revealSpring } from "@/lib/motion/presets";

const LAB_ITEMS = [
  "M01",
  "M02",
  "M03",
  "M04",
  "M05",
  "M06",
  "M07",
  "M08",
  "M09",
  "M10",
  "M11",
  "M12",
  "M13",
  "M14",
  "M15",
  "M16",
  "M17",
  "M18",
  "M19",
  "M20",
] as const;

export function AnimationLab() {
  const { t } = useI18n();
  const [active, setActive] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const replay = (id: string) => {
    setActive(id);
    setTick((value) => value + 1);
  };

  return (
    <section className="space-y-4" data-testid="screen-animationLab">
      <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">
        {t("nav.animationLab")}
      </h2>
      <p className="text-sm text-[var(--muted-ink)]">{t("lab.subtitle")}</p>

      <div className="grid gap-3 sm:grid-cols-2">
        {LAB_ITEMS.map((id) => (
          <button
            key={id}
            type="button"
            className="min-h-11 rounded-2xl bg-white px-3 text-left text-sm font-semibold shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
            data-testid={`lab-${id}`}
            onClick={() => replay(id)}
          >
            {id} · {t(`lab.${id}`)}
          </button>
        ))}
      </div>

      <div
        className="relative flex min-h-40 items-center justify-center overflow-hidden rounded-3xl bg-[var(--canvas)]"
        data-testid="lab-stage"
      >
        <ReplayStage key={`${active}-${tick}`} id={active} />
      </div>
    </section>
  );
}

function ReplayStage({ id }: { id: string | null }) {
  if (!id) {
    return <p className="text-sm text-[var(--muted-ink)]">Select a motion</p>;
  }

  if (id === "M08" || id === "M18") {
    return (
      <motion.div
        className="rounded-xl bg-white px-4 py-3"
        animate={{ x: [0, -8, 8, -6, 6, 0] }}
        transition={{ duration: 0.4 }}
      >
        Shake replay
      </motion.div>
    );
  }

  if (id === "M10") {
    return (
      <motion.div
        className="h-24 w-24 rounded-full bg-[var(--trust-emerald)]"
        animate={{ scale: [0.9, 1.05, 1] }}
        transition={paperSpring}
      />
    );
  }

  if (id === "M12") {
    return (
      <div className="relative h-16 w-56 overflow-hidden rounded-xl bg-white">
        <motion.div
          className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#FFE8C8] to-transparent"
          animate={{ x: ["-100%", "200%"] }}
          transition={{ duration: 1.2, repeat: 1 }}
        />
      </div>
    );
  }

  if (id === "M16") {
    return (
      <motion.div
        className="rounded-lg border-4 border-[#DC2626] px-3 py-2 text-sm font-black text-[#DC2626]"
        initial={{ scale: 2.4, rotate: -22 }}
        animate={{ scale: 1, rotate: -6 }}
        transition={{ type: "spring", stiffness: 380, damping: 16 }}
      >
        APPLIED
      </motion.div>
    );
  }

  if (id === "M07") {
    return (
      <motion.div
        className="h-16 w-16 rounded-full bg-[#D97706]"
        animate={{ rotate: 360 }}
        transition={{ duration: gachaDelayMs(0.5) / 1000 }}
      />
    );
  }

  if (id === "M19") {
    return (
      <motion.div
        className="h-20 w-20 rounded-2xl bg-[var(--stamp-gold)]"
        initial={{ scale: 0.6, rotate: -8 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={revealSpring}
      />
    );
  }

  return (
    <motion.div
      className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={paperSpring}
    >
      {id} replay
    </motion.div>
  );
}
