"use client";

import { useLayoutEffect, useRef } from "react";
import { animate } from "motion/react";

const oneDecimal = (value: number) => String(Math.round(value * 10) / 10);

/**
 * Smoothly interpolates to `value` with critically-damped spring physics.
 * Later changes animate immediately from the current displayed value, so live
 * refreshes redirect mid-flight without replaying from zero.
 */
export function CountUp({
  value,
  delay = 0,
  format = oneDecimal,
  fromInitial = "zero",
}: {
  value: number;
  /** Milliseconds before the first count from 0. */
  delay?: number;
  format?: (value: number) => string;
  /** Start at `0` on mount (`"zero"`) or show `value` right away and only animate later updates (`"value"`). */
  fromInitial?: "zero" | "value";
}) {
  const node = useRef<HTMLSpanElement>(null);
  const shown = useRef(fromInitial === "value" ? value : 0);
  const hasInitialized = useRef(false);

  useLayoutEffect(() => {
    const el = node.current;
    if (!el) return;
    const write = (next: number) => {
      shown.current = next;
      el.textContent = format(next);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      hasInitialized.current = true;
      write(value);
      return;
    }

    const isFirst = !hasInitialized.current;
    hasInitialized.current = true;

    if (isFirst && fromInitial === "value") {
      write(value);
      return;
    }

    const start = isFirst ? 0 : shown.current;
    write(start);
    if (Math.abs(value - start) < 1e-4) {
      write(value);
      return;
    }

    let controls: { stop: () => void } | undefined;
    const run = () => {
      controls = animate(start, value, {
        type: "spring",
        duration: isFirst ? 0.62 : 0.5,
        bounce: 0,
        onUpdate: write,
        onComplete: () => write(value),
      });
    };

    if (isFirst && delay > 0) {
      const timer = window.setTimeout(run, delay);
      return () => {
        window.clearTimeout(timer);
        controls?.stop();
      };
    }

    run();
    return () => {
      controls?.stop();
    };
  }, [value, delay, format, fromInitial]);

  return (
    <span ref={node} className="tabular-nums">
      {format(value)}
    </span>
  );
}
