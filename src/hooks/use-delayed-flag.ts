"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A wait under 300ms must not draw a loader, and once one is drawn it must stay
 * at least 500ms, or it reads as a flicker. One helper for both, so every
 * skeleton in the app follows the same rule.
 */
export function useDelayedFlag(active: boolean, delayMs = 300, minVisibleMs = 500) {
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);

  useEffect(() => {
    if (active) {
      if (visible) return;
      const timer = setTimeout(() => {
        shownAt.current = performance.now();
        setVisible(true);
      }, delayMs);
      return () => clearTimeout(timer);
    }

    if (!visible) return;
    const elapsed = performance.now() - shownAt.current;
    const remaining = Math.max(0, minVisibleMs - elapsed);
    const timer = setTimeout(() => setVisible(false), remaining);
    return () => clearTimeout(timer);
  }, [active, visible, delayMs, minVisibleMs]);

  return visible;
}
