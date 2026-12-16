import type { Transition } from "framer-motion";

/** Poised tactile paper / stamp springs (Sunlit Editorial). */
export const paperSpring: Transition = {
  type: "spring",
  stiffness: 320,
  damping: 28,
};

export const stampSpring: Transition = {
  type: "spring",
  stiffness: 340,
  damping: 26,
};

export const revealSpring: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 24,
};

export const microFeedback: Transition = {
  duration: 0.18,
  ease: [0.22, 1, 0.36, 1],
};

export const rewardTiming = {
  minSeconds: 0.5,
  maxSeconds: 2.0,
} as const;

export const gachaDelayMs = (progress: number) => 45 + progress ** 3 * 260;

export const touchTargetMinPx = 44;
