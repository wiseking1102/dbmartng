"use client";

// Native scrolling is used on purpose. The smooth-scroll library that lived here
// hijacked touch and wheel events, which broke scrolling inside dashboards,
// dialogs and lists on Android Chrome and desktop.
export function LenisProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
