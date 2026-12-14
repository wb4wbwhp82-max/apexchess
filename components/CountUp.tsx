"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Counts a number up from zero when it first shows.
 * Skip the mount count with skipMount: the first value shows at once, later changes count.
 */
export function CountUp({
  value,
  duration = 800,
  className,
  skipMount = false,
}: {
  value: number;
  duration?: number;
  className?: string;
  skipMount?: boolean;
}) {
  const [display, setDisplay] = useState(skipMount ? value : 0);
  const fromRef = useRef(skipMount ? value : 0);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    const from = fromRef.current;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - Math.pow(1 - p, 3);
      const next = Math.round(from + (value - from) * eased);
      fromRef.current = next;
      setDisplay(next);
      if (p < 1) {
        frame.current = window.requestAnimationFrame(tick);
      }
    };
    frame.current = window.requestAnimationFrame(tick);
    return () => {
      if (frame.current) window.cancelAnimationFrame(frame.current);
    };
  }, [value, duration]);

  return <span className={className}>{display.toLocaleString("en-US")}</span>;
}
