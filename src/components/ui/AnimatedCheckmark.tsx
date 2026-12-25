"use client";

import { motion, useReducedMotion } from "motion/react";

interface AnimatedCheckmarkProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
}

/** A small, reusable success mark. The circle draws first, then the check. */
export function AnimatedCheckmark({
  size = 16,
  className,
  strokeWidth = 2.6,
}: AnimatedCheckmarkProps) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      className={className}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.72 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 22 }}
    >
      <motion.circle
        cx="12" cy="12" r="9.25"
        stroke="currentColor" strokeWidth={strokeWidth}
        initial={reduceMotion ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.28, ease: "easeOut" }}
      />
      <motion.path
        d="m7.8 12.2 2.75 2.75 5.75-6.1"
        stroke="currentColor" strokeWidth={strokeWidth}
        strokeLinecap="round" strokeLinejoin="round"
        initial={reduceMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.22, delay: 0.16, ease: "easeOut" }}
      />
    </motion.svg>
  );
}
