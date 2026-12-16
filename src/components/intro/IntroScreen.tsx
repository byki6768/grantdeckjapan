"use client";

import { motion } from "framer-motion";
import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { microFeedback } from "@/lib/motion/presets";
import { useAppStore } from "@/store/useAppStore";

const INTRO_MS = 6000;
const VIDEO_SRC = "/intro/intro.mp4";

export function IntroScreen() {
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  const setSoundEnabled = useAppStore((s) => s.setSoundEnabled);
  const setScreen = useAppStore((s) => s.setScreen);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const finishedRef = useRef(false);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setScreen("lobby");
  };

  useEffect(() => {
    const timer = window.setTimeout(finish, INTRO_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !soundEnabled;
    if (soundEnabled) {
      void video.play().catch(() => undefined);
    }
  }, [soundEnabled]);

  return (
    <div
      className="relative flex min-h-[100dvh] w-full flex-col overflow-hidden bg-[var(--canvas)]"
      data-testid="intro-screen"
    >
      <div className="absolute inset-0 z-0">
        {!videoFailed ? (
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            src={VIDEO_SRC}
            autoPlay
            muted={!soundEnabled}
            playsInline
            preload="auto"
            onError={() => setVideoFailed(true)}
            data-testid="intro-video"
          />
        ) : (
          <motion.div
            className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,#FFF6E8,transparent_45%),radial-gradient(circle_at_80%_10%,#ECFDF5,transparent_40%),#FAF7F2]"
            initial={reducedMotion ? false : { opacity: 0.4, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={microFeedback}
          >
            <div className="rounded-3xl bg-white/80 px-8 py-10 text-center shadow-[0_10px_28px_rgba(30,41,59,0.06)] backdrop-blur">
              <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted-ink)]">
                {t("intro.fallbackTitle")}
              </p>
              <p className="mt-3 text-2xl font-semibold text-[var(--primary-ink)]">
                {t("app.name")}
              </p>
            </div>
          </motion.div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/25" />
      </div>

      <div className="relative z-30 flex min-h-[100dvh] flex-col justify-between p-4">
        <div className="flex justify-start">
          <button
            type="button"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/90 text-[var(--primary-ink)] shadow-[0_10px_28px_rgba(30,41,59,0.06)] backdrop-blur"
            aria-label={soundEnabled ? t("intro.soundOn") : t("intro.soundOff")}
            data-testid="intro-sound-toggle"
            onClick={() => setSoundEnabled(!soundEnabled)}
          >
            {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-[var(--primary-ink)] shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
            data-testid="intro-skip"
            onClick={finish}
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
