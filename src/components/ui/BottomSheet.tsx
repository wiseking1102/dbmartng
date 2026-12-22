"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useDragControls, type PanInfo } from "motion/react";
import { X } from "lucide-react";
import { useScrollLock } from "@/lib/useScrollLock";

/**
 * Bottom sheet with a grab bar. Drag the bar (or the title area) to move it between
 * a half-height and a tall position, and swipe down from the half position to close.
 * Also closes on backdrop tap, Esc and the X button. Content scrolls on its own, so
 * dragging the form never fights with scrolling. Hides the mobile tab bar while open.
 */
export default function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  useScrollLock(open);
  const [vh, setVh] = useState(800);
  const [tall, setTall] = useState(true);
  const closeRef = useRef<HTMLButtonElement>(null);
  const controls = useDragControls();

  useEffect(() => {
    const set = () => setVh(window.innerHeight);
    set();
    window.addEventListener("resize", set);
    return () => window.removeEventListener("resize", set);
  }, []);

  useEffect(() => {
    if (!open) return;
    setTall(true);
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);

  const fullH = Math.round(vh * 0.94);
  const halfH = Math.round(vh * 0.56);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const dy = info.offset.y;
    const v = info.velocity.y;
    if (tall) {
      if (dy > 90 || v > 600) setTall(false);
    } else {
      if (dy > 70 || v > 600) onClose();
      else if (dy < -60 || v < -500) setTall(true);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[9000]">
          <motion.div
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="absolute inset-x-0 bottom-0 mx-auto flex w-full max-w-xl flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl"
            initial={{ y: fullH, height: fullH }}
            animate={{ y: 0, height: tall ? fullH : halfH }}
            exit={{ y: fullH, transition: { duration: 0.25, ease: "easeIn" } }}
            transition={{ type: "spring", stiffness: 380, damping: 40 }}
            drag="y"
            dragListener={false}
            dragControls={controls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.12, bottom: 0.7 }}
            onDragEnd={onDragEnd}
          >
            {/* Grab bar + title: this is the draggable area */}
            <motion.div
              className="shrink-0 cursor-grab touch-none select-none border-b border-gray-100 px-5 pb-3 pt-2 active:cursor-grabbing"
              onPointerDown={(e) => controls.start(e)}
            >
              <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-gray-300" aria-hidden />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-display text-lg font-bold text-brand-navy">{title}</h3>
                  {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
                </div>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={onClose}
                  onPointerDown={(e) => e.stopPropagation()}
                  aria-label="Close"
                  className="shrink-0 rounded-full bg-gray-100 p-2 text-gray-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </motion.div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
              {children}
            </div>

            {footer && <div className="shrink-0 border-t border-gray-100 bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
