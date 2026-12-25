"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useScrollLock } from "@/lib/useScrollLock";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bell, CheckCheck, X, Clock, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNotifications, type Notification } from "@/hooks/useNotifications";
import { formatDistanceToNow } from "date-fns";

interface NotificationBellProps {
  userId: string | null;
  /** Header is transparent over a dark hero */
  onDark?: boolean;
}

const TYPE_ICONS: Record<string, string> = {
  message_received: "💬",
  new_message: "💬",
  vendor_complaint: "🚩",
  review_reply: "↩️",
  listing_approved: "✅",
  listing_rejected: "❌",
  listing_flagged: "🚩",
  badge_granted: "🏅",
  badge_revoked: "❌",
  trial_ending: "⏰",
  subscription_success: "💳",
  subscription_failed: "⚠️",
  vendor_approved: "🎉",
  vendor_rejected: "📋",
  new_review: "⭐",
  admin_alert: "🔔",
  system_alert: "⚡",
};

export function NotificationBell({ userId, onDark = false }: NotificationBellProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    refresh,
  } = useNotifications({ userId, enabled: !!userId });

  // Always show fresh data when opened, and re-check quietly while the tab is visible
  useEffect(() => {
    if (isOpen) refresh();
  }, [isOpen, refresh]);
  useEffect(() => {
    if (!userId) return;
    const t = setInterval(() => { if (!document.hidden) refresh(); }, 45000);
    return () => clearInterval(t);
  }, [userId, refresh]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleClickOutside);
    return () => document.removeEventListener("pointerdown", handleClickOutside);
  }, []);

  // Full-screen sheet on phones: lock page scroll while open
  const [isPhone, setIsPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsPhone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  useScrollLock(isOpen && isPhone);

  // Close dropdown on Escape
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      return () => document.removeEventListener("keydown", handleEscape);
    }
  }, [isOpen]);

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.read_at) {
      markAsRead(notification.id);
    }
    // Go to the screen the notification is about.
    const byType: Record<string, string> = {
      new_review: "/dashboard/vendor/reviews",
      review_reply: "/dashboard/buyer",
      vendor_approved: "/dashboard/vendor",
      vendor_rejected: "/dashboard/vendor/settings",
      subscription_activated: "/dashboard/vendor/subscription",
      new_message: "/dashboard/buyer/messages",
      vendor_complaint: "/dashboard/admin/reports",
      saved_search_match: "/dashboard/buyer/searches",
    };
    const target = (notification.payload?.url as string | undefined) || byType[notification.type];
    if (typeof target === "string" && target.startsWith("/") && !target.startsWith("//")) {
      router.push(target);
    }
    setIsOpen(false);
  };

  return (
    <div ref={dropdownRef} className="relative">
      {/* Bell Button */}
      <motion.button
        whileTap={prefersReducedMotion ? undefined : { scale: 0.93 }}
        onClick={() => setIsOpen(!isOpen)}
        className={cn("press relative grid h-10 w-10 place-items-center rounded-full transition-colors", onDark ? "text-white hover:bg-white/10" : "text-gray-500 hover:text-brand-navy hover:bg-gray-100")}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
      >
        <motion.span
          key={unreadCount}
          initial={prefersReducedMotion ? false : { rotate: 0 }}
          animate={{ rotate: unreadCount > 0 ? [0, -8, 8, -6, 6, 0] : 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.42, ease: "easeOut" }}
          className="inline-flex"
        >
          <Bell className="h-5 w-5" />
        </motion.span>
        {unreadCount > 0 && (
          <motion.span
            key={unreadCount}
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.55 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={prefersReducedMotion ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 24 }}
            className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-accent-error text-[10px] font-bold text-white"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </motion.span>
        )}
      </motion.button>

      {/* Dropdown Panel */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
        {isOpen && (
        <motion.div
          ref={panelRef}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.985 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: "top right" }}
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-0 z-[70] flex flex-col bg-white sm:inset-auto sm:right-4 sm:top-[4.5rem] sm:h-auto sm:max-h-[80vh] sm:w-[26rem] sm:rounded-2xl sm:border sm:border-gray-100 sm:shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="mr-auto">
              <h3 className="font-bold text-brand-navy text-sm">Notifications</h3>
              {unreadCount > 0 && (
                <p className="text-xs text-gray-400">{unreadCount} unread</p>
              )}
            </div>
            <button onClick={() => setIsOpen(false)} aria-label="Close notifications" className="sm:hidden grid h-10 w-10 place-items-center rounded-full text-gray-500 hover:bg-gray-100"><X className="h-5 w-5" /></button>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="flex items-center gap-1 px-2 py-2 text-xs font-semibold text-brand-navy hover:text-brand-gold transition-colors"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {/* Notification List */}
          <div className="min-h-0 flex-1 overflow-y-auto sm:max-h-96">
            {loading ? (
              <div className="p-8 text-center">
                <div className="animate-pulse-soft text-sm text-gray-400">
                  Loading notifications...
                </div>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center">
                <Bell className="h-8 w-8 text-gray-200 mx-auto mb-2" />
                <p className="text-sm text-gray-400">No notifications yet</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {notifications.slice(0, 20).map((notification, index) => (
                  <motion.button
                    key={notification.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18, delay: Math.min(index * 0.018, 0.18) }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.995 }}
                    onClick={() => handleNotificationClick(notification)}
                    className={cn(
                      "w-full text-left px-5 py-3.5 hover:bg-gray-50 transition-colors flex items-start gap-3",
                      !notification.read_at && "bg-brand-gold/[0.02]"
                    )}
                  >
                    {/* Icon */}
                    <span className="text-lg shrink-0 mt-0.5">
                      {TYPE_ICONS[notification.type] || "🔔"}
                    </span>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p
                        className={cn(
                          "text-sm leading-snug",
                          !notification.read_at
                            ? "font-semibold text-brand-navy"
                            : "text-gray-600"
                        )}
                      >
                        {notification.title}
                      </p>
                      {notification.body && (
                        <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">
                          {notification.body}
                        </p>
                      )}
                      <p className="text-[10px] text-gray-300 mt-1.5">
                        {formatDistanceToNow(new Date(notification.created_at), {
                          addSuffix: true,
                        })}
                      </p>
                    </div>

                    {/* Unread dot */}
                    {!notification.read_at && (
                      <span className="w-2 h-2 rounded-full bg-brand-gold shrink-0 mt-2" />
                    )}
                  </motion.button>
                ))}
              </div>
            )}
          </div>

        </motion.div>
        )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
