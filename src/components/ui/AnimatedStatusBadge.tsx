"use client";

import { motion, useReducedMotion } from "motion/react";
import { Clock, Flag, LoaderCircle, XCircle } from "lucide-react";
import { AnimatedCheckmark } from "@/components/ui/AnimatedCheckmark";

type Status = "approved" | "verified" | "pending" | "rejected" | "flagged" | "processing";

interface AnimatedStatusBadgeProps {
  status: Status;
  label?: string;
  className?: string;
}

const STATUS_STYLES: Record<Status, string> = {
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  verified: "border-emerald-200 bg-emerald-50 text-emerald-700",
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  rejected: "border-rose-200 bg-rose-50 text-rose-700",
  flagged: "border-amber-200 bg-amber-50 text-amber-700",
  processing: "border-blue-200 bg-blue-50 text-blue-700",
};

const DEFAULT_LABELS: Record<Status, string> = {
  approved: "Approved", verified: "Verified", pending: "Pending review",
  rejected: "Rejected", flagged: "Flagged", processing: "Processing",
};

/** Consistent status feedback for verified, approved and review states. */
export function AnimatedStatusBadge({ status, label, className = "" }: AnimatedStatusBadgeProps) {
  const reduceMotion = useReducedMotion();
  const Icon = status === "pending" ? Clock : status === "rejected" ? XCircle : status === "flagged" ? Flag : LoaderCircle;

  return (
    <motion.span
      aria-label={label || DEFAULT_LABELS[status]}
      initial={reduceMotion ? false : { opacity: 0, y: 3, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${STATUS_STYLES[status]} ${className}`}
    >
      {status === "approved" || status === "verified" ? (
        <AnimatedCheckmark size={14} className="shrink-0" />
      ) : (
        <Icon className={`h-3.5 w-3.5 shrink-0 ${status === "processing" ? "animate-spin" : ""}`} />
      )}
      <span>{label || DEFAULT_LABELS[status]}</span>
    </motion.span>
  );
}
