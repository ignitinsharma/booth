import type { Variants } from "motion/react";

// DESIGN.md §8: functional motion only. Lists and pages appear with one quick fade (no stagger, no slide).

/** Use on a container with initial="hidden" animate="show"; its children use `fadeUp`. */
export const stagger: Variants = {
  hidden: {},
  show: {},
};

export const fadeUp: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.15, ease: "easeOut" } },
};

export const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: 0.15 },
};
